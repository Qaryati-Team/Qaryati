/** Test infrastructure and synthetic doubles only; never production authority. */
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { IdentityAccess1794740000000 } from '../../src/modules/identity/infrastructure/identity.migration';
import {
  IDENTITY_ENTITIES,
  AuthorityEntity,
} from '../../src/modules/identity/infrastructure/entities';
import { IdentityUnitOfWork } from '../../src/modules/identity/infrastructure/unit-of-work';
import { IdentityStore } from '../../src/modules/identity/infrastructure/identity-store';
import {
  AuthenticationService,
  SessionIssuer,
} from '../../src/modules/identity/application/authentication';
import { PolicyDecision } from '../../src/modules/identity/application/policy';
import type { PolicyRequest } from '../../src/modules/identity/domain/authorization';
import {
  KnowledgeClaimId,
  KnowledgeRevision,
  KnowledgeStatement,
} from '../../src/modules/knowledge/domain';
import { VillageId } from '../../src/modules/village/domain';
import { SourceId } from '../../src/modules/sources/domain';
import { KnowledgeAdmission } from '../../src/modules/knowledge/application/knowledge-admission';
import { KnowledgeAuthorization } from '../../src/modules/knowledge/infrastructure/knowledge-authorization';
import type {
  CreateKnowledgeCommand,
  KnowledgeAdmissionDependencies,
  KnowledgeMeaningSnapshot,
  KnowledgeAdmissionReview,
} from '../../src/modules/knowledge/application/knowledge-admission.ports';
import { authority, identityFixture } from './identity-fixture';

export const village = VillageId.from('synthetic:village');
export const claim = KnowledgeClaimId.from('synthetic:claim');
export function requestFor(revising = false): PolicyRequest {
  return {
    operation: 'Maintain Historical Knowledge',
    permission: 'W',
    informationType: 'Historical Knowledge',
    scope: revising
      ? {
          kind: 'object',
          villageId: village.value,
          objectType: 'knowledge-claim',
          objectId: claim.value,
        }
      : { kind: 'village', villageId: village.value },
  };
}
export function command(): CreateKnowledgeCommand {
  return {
    villageId: village,
    statement: KnowledgeStatement.from('Synthetic new important meaning'),
    origins: [
      {
        sourceId: SourceId.from('synthetic:source'),
        locator: 'Synthetic locator',
      },
    ],
    reason: 'Synthetic reason',
  };
}
export function previous(): KnowledgeMeaningSnapshot {
  return {
    revision: KnowledgeRevision.create({
      claimId: claim,
      meaningRevision: 2,
      statement: KnowledgeStatement.from('Synthetic old meaning'),
    }),
    villages: [village],
    evidenceVersion: 3,
    authorId: 'synthetic:original-author',
    materialEditorIds: ['synthetic:prior-editor'],
  };
}
export async function admissionFixture(revising = false) {
  const identity = await identityFixture();
  identity.data.grants = [authority(requestFor(revising))];
  const authorization = new KnowledgeAuthorization(
    identity.auth,
    identity.policy,
    identity.work,
  );
  const content = {
    prepare: jest.fn(async () =>
      revising
        ? { status: 'current' as const, snapshot: previous() }
        : { status: 'new' as const, villageId: village },
    ),
    create: jest.fn(async () => undefined),
    revise: jest.fn(async () => true),
  };
  const review = Object.freeze({});
  const admission = {
    evaluate: jest.fn(
      async (): ReturnType<KnowledgeAdmissionReview['evaluate']> => ({
        status: 'sufficient',
        review,
      }),
    ),
    recheck: jest.fn(async () => true),
  };
  const evidence = { attach: jest.fn(async () => undefined) };
  const audit = { append: jest.fn(async () => undefined) };
  const participation = { verify: jest.fn(async () => true) };
  const deps: KnowledgeAdmissionDependencies = {
    authorization,
    work: identity.work,
    claimIds: { next: () => claim },
    content,
    admission,
    evidence,
    audit,
    participation,
  };
  return {
    ...identity,
    authorization,
    content,
    admission,
    evidence,
    audit,
    participation,
    deps,
    handler: new KnowledgeAdmission(deps),
  };
}
export function admissionDatabaseEnabled(env: NodeJS.ProcessEnv): boolean {
  if (
    env.KNOWLEDGE_TEST_ALLOW_SCHEMA !== 'true' ||
    !env.CITATION_TEST_DB_USER ||
    !env.CITATION_TEST_DB_PASSWORD
  )
    return false;
  if (env.CITATION_TEST_DB_USER !== 'qaryati_test_user')
    throw new Error('Unsupported test role.');
  return true;
}
export class AdmissionDatabase {
  readonly schema = `knowledge_admission_test_${randomUUID().replaceAll('-', '')}`;
  readonly source: DataSource;
  private created = false;
  constructor(env: NodeJS.ProcessEnv) {
    if (!admissionDatabaseEnabled(env))
      throw new Error('Local test opt-in/credentials missing.');
    this.source = new DataSource({
      type: 'postgres',
      host: '127.0.0.1',
      port: 5432,
      database: 'qaryati_src02_test',
      username: env.CITATION_TEST_DB_USER,
      password: env.CITATION_TEST_DB_PASSWORD,
      schema: this.schema,
      entities: [...IDENTITY_ENTITIES],
      migrations: [IdentityAccess1794740000000],
      synchronize: false,
      migrationsRun: false,
      logging: false,
      connectTimeoutMS: 3000,
      extra: {
        max: 5,
        statement_timeout: 5000,
        options: `-c search_path=${this.schema}`,
      },
    });
  }
  private identifier() {
    if (!/^knowledge_admission_test_[a-f0-9]{32}$/.test(this.schema))
      throw new Error('Unsafe schema');
    return `"${this.schema}"`;
  }
  async start() {
    await this.source.initialize();
    await this.source.query(`CREATE SCHEMA ${this.identifier()}`);
    this.created = true;
    await this.source.runMigrations();
    await this.source.query(
      'CREATE TABLE synthetic_transaction_marker (id text PRIMARY KEY, phase text NOT NULL)',
    );
  }
  async close() {
    try {
      if (this.created)
        await this.source.query(`DROP SCHEMA ${this.identifier()} CASCADE`);
    } finally {
      if (this.source.isInitialized) await this.source.destroy();
    }
  }
}
/** Actual Identity adapters and UnitOfWork; only admission/content/evidence/Audit
 * participants below are marker doubles. No Knowledge persistence is simulated.
 */
export async function postgresAdmissionFixture(db: AdmissionDatabase) {
  const work = new IdentityUnitOfWork(db.source);
  const store = new IdentityStore(db.source, work);
  const auth = new AuthenticationService(store);
  const policy = new PolicyDecision(auth, store, work);
  const authorization = new KnowledgeAuthorization(auth, policy, work);
  const actorId = randomUUID();
  await db.source.query(
    "INSERT INTO iam_principal(id,kind) VALUES($1,'human')",
    [actorId],
  );
  const issued = await new SessionIssuer(store, () => true).issue(
    actorId,
    60000,
  );
  const resolved = await auth.authenticate(`Bearer ${issued.token}`);
  if (resolved.status !== 'authenticated')
    throw new Error('Synthetic authentication failed.');
  const grant = authority(requestFor());
  await db.source.getRepository(AuthorityEntity).insert({
    ...grant,
    id: randomUUID(),
    principalId: actorId,
    validFrom: new Date(grant.validFrom),
    expiresAt: new Date(grant.expiresAt),
    scope: requestFor().scope,
  });
  const managers = new Set<unknown>();
  const mark = async (
    tx: Parameters<typeof work.manager>[0],
    phase: string,
  ) => {
    const manager = work.manager(tx);
    managers.add(manager);
    await manager.query(
      'INSERT INTO synthetic_transaction_marker VALUES($1,$2)',
      [phase, phase],
    );
  };
  const review = Object.freeze({});
  const deps: KnowledgeAdmissionDependencies = {
    authorization,
    work,
    claimIds: { next: () => claim },
    content: {
      prepare: async () => ({ status: 'new', villageId: village }),
      create: async (_t, _r, _a, _why, tx) => {
        await mark(tx, 'content');
      },
      revise: async () => false,
    },
    admission: {
      evaluate: async () => ({ status: 'sufficient', review }),
      recheck: async () => true,
    },
    evidence: {
      attach: async (_t, _r, _c, _a, _why, tx) => {
        await mark(tx, 'evidence');
      },
    },
    audit: {
      append: async (_t, _r, _a, _why, tx) => {
        await mark(tx, 'audit');
      },
    },
    participation: {
      verify: async (tx) => {
        const manager = work.manager(tx);
        return (
          manager.queryRunner?.isTransactionActive === true &&
          [...managers].every((m) => m === manager)
        );
      },
    },
  };
  return {
    work,
    store,
    auth,
    policy,
    authorization,
    issued,
    resolved,
    actorId,
    managers,
    deps,
    handler: new KnowledgeAdmission(deps),
  };
}
