/** All positive source-use decisions/grants here are SYNTHETIC TEST DOUBLES. */
import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager } from 'typeorm';
import type { TransactionContext } from '../../src/common/application/security-context';
import {
  AuthenticationService,
  SessionIssuer,
} from '../../src/modules/identity/application/authentication';
import { PolicyDecision } from '../../src/modules/identity/application/policy';
import {
  IDENTITY_ENTITIES,
  AuthorityEntity,
} from '../../src/modules/identity/infrastructure/entities';
import { IdentityStore } from '../../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../../src/modules/identity/infrastructure/unit-of-work';
import { IdentityAccess1794740000000 } from '../../src/modules/identity/infrastructure/identity.migration';
import { ProtectedSources1795110000000 } from '../../src/modules/sources/infrastructure/persistence/protected-source.migration';
import { CitationIdentityPolicy } from '../../src/modules/sources/infrastructure/citation-identity-policy';
import { TransactionalCitationSourceUse } from '../../src/modules/sources/infrastructure/citation-source-use';
import {
  CitationSourceUseBinding,
  CitationSourceUseDecision,
  CitationSourceUseDecisionProvider,
} from '../../src/modules/sources/application/citation-source-use.ports';
import type { EvidenceTarget } from '../../src/modules/sources/application/citation-evidence.ports';
import { KnowledgeClaimId } from '../../src/modules/knowledge/domain';
import { PopulationObservationId } from '../../src/modules/population/domain';
import { VillageId } from '../../src/modules/village/domain';
import { SourceId } from '../../src/modules/sources/domain';
import { authority, identityFixture } from './identity-fixture';
import type { PolicyRequest } from '../../src/modules/identity/domain/authorization';

export const securitySource = SourceId.from('synthetic:source');
export function securityTarget(population = false): EvidenceTarget {
  return population
    ? {
        kind: 'population-observation',
        villageId: VillageId.from('synthetic:village'),
        observationId: PopulationObservationId.from('synthetic:observation'),
      }
    : {
        kind: 'knowledge-claim',
        villageId: VillageId.from('synthetic:village'),
        claimId: KnowledgeClaimId.from('synthetic:claim'),
      };
}
export function securityRequest(population = false): PolicyRequest {
  return {
    operation: 'Maintain Source Attribution',
    permission: 'W',
    informationType: 'Source Attribution',
    scope: {
      kind: 'object',
      villageId: 'synthetic:village',
      objectType: population ? 'population-observation' : 'knowledge-claim',
      objectId: population ? 'synthetic:observation' : 'synthetic:claim',
    },
  };
}
export function decisionFixture() {
  const state = { allowed: true, valid: true, expiresAt: Date.now() + 60000 };
  const decisions = new WeakMap<object, CitationSourceUseBinding>();
  const evaluate = jest.fn<
    Promise<CitationSourceUseDecision>,
    [CitationSourceUseBinding, TransactionContext]
  >(async (binding) => {
    if (!state.allowed) return { status: 'denied' };
    const decision = Object.freeze({});
    decisions.set(decision, binding);
    return { status: 'allowed', binding, decision, expiresAt: state.expiresAt };
  });
  const recheck = jest.fn<
    Promise<boolean>,
    [object, CitationSourceUseBinding, TransactionContext]
  >(
    async (decision, binding) =>
      state.valid && decisions.get(decision) === binding,
  );
  const provider: CitationSourceUseDecisionProvider = { evaluate, recheck };
  return { state, provider, evaluate, recheck };
}
export async function unitSecurityFixture(population = false) {
  const identity = await identityFixture();
  identity.data.grants = [authority(securityRequest(population))];
  const decision = decisionFixture();
  const state = { exists: true };
  const query = jest.fn<Promise<unknown>, [string, unknown[]?]>(async (sql) =>
    sql.includes('clock_timestamp')
      ? [{ checked_at: new Date(identity.data.now ?? Date.now()) }]
      : sql.startsWith('SELECT id')
        ? state.exists
          ? [{ id: securitySource.value }]
          : []
        : [{ ok: 1 }],
  );
  const manager = (tx: TransactionContext): EntityManager => {
    const m = identity.work.manager(tx);
    if (!m.queryRunner)
      Object.assign(m, { query, queryRunner: { isTransactionActive: true } });
    return m;
  };
  const bridge = {
    manager,
    registerAuthorization: identity.work.registerAuthorization.bind(
      identity.work,
    ),
    deny: identity.work.deny.bind(identity.work),
  };
  const sourceUse = new TransactionalCitationSourceUse(
    identity.auth,
    identity.policy,
    bridge,
    decision.provider,
  );
  const adapter = new CitationIdentityPolicy(
    identity.auth,
    identity.policy,
    identity.work,
    sourceUse,
  );
  return { ...identity, decision, state, query, bridge, sourceUse, adapter };
}
export function securityDatabaseEnabled(env: NodeJS.ProcessEnv): boolean {
  if (
    env.CITATION_TEST_ALLOW_SCHEMA !== 'true' ||
    !env.CITATION_TEST_DB_USER ||
    !env.CITATION_TEST_DB_PASSWORD
  )
    return false;
  if (env.CITATION_TEST_DB_USER !== 'qaryati_test_user')
    throw new Error('Unsupported test role.');
  return true;
}
export class CitationSecurityDatabase {
  readonly schema = `citation_security_test_${randomUUID().replaceAll('-', '')}`;
  readonly source: DataSource;
  private created = false;
  constructor(env: NodeJS.ProcessEnv) {
    if (!securityDatabaseEnabled(env))
      throw new Error('Missing local test opt-in/credentials.');
    this.source = new DataSource({
      type: 'postgres',
      host: '127.0.0.1',
      port: 5432,
      database: 'qaryati_src02_test',
      username: env.CITATION_TEST_DB_USER,
      password: env.CITATION_TEST_DB_PASSWORD,
      schema: this.schema,
      entities: [...IDENTITY_ENTITIES],
      migrations: [IdentityAccess1794740000000, ProtectedSources1795110000000],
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
    if (!/^citation_security_test_[a-f0-9]{32}$/.test(this.schema))
      throw new Error('Unsafe schema.');
    return `"${this.schema}"`;
  }
  async start() {
    await this.source.initialize();
    await this.source.query(`CREATE SCHEMA ${this.identifier()}`);
    this.created = true;
    await this.source.runMigrations();
    await this.source.query(
      "INSERT INTO information_source(id,origin_type,origin_context,title) VALUES('synthetic:source','archive','SYNTHETIC PRIVATE ORIGIN','SYNTHETIC PRIVATE TITLE')",
    );
    await this.source.query(
      'CREATE TABLE synthetic_security_marker(id text PRIMARY KEY)',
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
export async function databaseSecurityFixture(
  db: CitationSecurityDatabase,
  population = false,
) {
  const work = new IdentityUnitOfWork(db.source),
    store = new IdentityStore(db.source, work),
    auth = new AuthenticationService(store),
    policy = new PolicyDecision(auth, store, work);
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
    throw new Error('Synthetic auth failed.');
  const grant = authority(securityRequest(population)),
    grantId = randomUUID();
  await db.source.getRepository(AuthorityEntity).insert({
    ...grant,
    id: grantId,
    principalId: actorId,
    validFrom: new Date(grant.validFrom),
    expiresAt: new Date(grant.expiresAt),
  });
  const decision = decisionFixture();
  const sourceUse = new TransactionalCitationSourceUse(
    auth,
    policy,
    work,
    decision.provider,
  );
  const adapter = new CitationIdentityPolicy(auth, policy, work, sourceUse);
  return {
    work,
    store,
    auth,
    policy,
    actorId,
    issued,
    resolved,
    grantId,
    decision,
    sourceUse,
    adapter,
  };
}
