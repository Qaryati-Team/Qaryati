/** Real isolated PostgreSQL, migrations, IAM, Citation and D11 Audit. Source-use
 * decisions below are synthetic test fixtures, not operational U04 authority. */
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { TransactionContext } from '../src/common/application/security-context';
import { configureApp } from '../src/config/configure-app';
import {
  AuthenticationService,
  SessionIssuer,
} from '../src/modules/identity/application/authentication';
import { PolicyDecision } from '../src/modules/identity/application/policy';
import { AuthenticationGuard } from '../src/modules/identity/interface/authentication.guard';
import { IdentityStore } from '../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import {
  AuthorityEntity,
  IDENTITY_ENTITIES,
} from '../src/modules/identity/infrastructure/entities';
import {
  KnowledgeClaimId,
  KnowledgeRevision,
  KnowledgeStatement,
} from '../src/modules/knowledge/domain';
import { TypeOrmKnowledgeRepository } from '../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge.repository';
import { KnowledgeCurrentMeaning1795700000000 } from '../src/modules/knowledge/infrastructure/persistence/current-meaning.migration';
import { KnowledgeRetirement1795530000000 } from '../src/modules/retirement/infrastructure/persistence/retirement.migration';
import { KnowledgeD11Audit1795830000000 } from '../src/modules/audit/infrastructure/knowledge-d11-audit.migration';
import {
  citationPolicyRequest,
  CitationIdentityPolicy,
} from '../src/modules/sources/infrastructure/citation-identity-policy';
import { KnowledgeCitationIntegration } from '../src/modules/sources/infrastructure/knowledge-citation-integration';
import { KnowledgeCitationAuthorization } from '../src/modules/sources/infrastructure/knowledge-citation-integration';
import { createKnowledgeMaterialRevisionIntegration } from '../src/modules/knowledge/infrastructure/knowledge-material-revision-integration';
import type { KnowledgeMaterialRevisionBinding } from '../src/modules/knowledge/application/knowledge-material-revision-policy.ports';
import { SourceId } from '../src/modules/sources/domain';
import type { CitationSourceUseDecisionProvider } from '../src/modules/sources/application/citation-source-use.ports';
import { AttachKnowledgeCitationHandler } from '../src/modules/sources/application/attach-knowledge-citation';
import {
  KNOWLEDGE_CITATION_APPLICATION,
  KnowledgeCitationController,
} from '../src/modules/sources/interface/http/knowledge-citation.controller';
import { VillageId } from '../src/modules/village/domain';
import {
  CitationProductionDatabase,
  citationDatabaseEnabled,
} from './support/citation-production-database';
import { SYNTHETIC_AUTHOR } from './support/knowledge-production-database';
import { authority } from './support/identity-fixture';

const postgres = citationDatabaseEnabled(process.env)
  ? describe
  : describe.skip;
async function bounded<T>(promise: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(
          () => reject(new Error('Coordination timed out')),
          8000,
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
postgres('Knowledge Citation HTTP isolated PostgreSQL', () => {
  let db: CitationProductionDatabase;
  beforeAll(async () => {
    db = new CitationProductionDatabase(process.env);
    db.source.setOptions({
      entities: [...(db.source.options.entities as []), ...IDENTITY_ENTITIES],
      migrations: [
        ...(db.source.options.migrations as []),
        KnowledgeRetirement1795530000000,
        KnowledgeCurrentMeaning1795700000000,
        KnowledgeD11Audit1795830000000,
      ],
    });
    await db.start();
    await db.seed();
    await db.source.query(
      "ALTER TABLE knowledge_d11_audit_event ADD CONSTRAINT synthetic_reject_reason CHECK (reason <> 'synthetic audit failure')",
    );
    await db.source.query(
      'CREATE TABLE synthetic_citation_owner_marker (id text PRIMARY KEY)',
    );
    expect(
      await db.source.query(
        "SELECT current_database() db,current_user role,(rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls OR has_schema_privilege('public','CREATE')) elevated FROM pg_roles WHERE rolname=current_user",
      ),
    ).toEqual([
      { db: 'qaryati_src02_test', role: 'qaryati_test_user', elevated: false },
    ]);
  }, 30000);
  afterAll(async () => {
    if (db) await db.close();
  });

  async function fixture(
    mode:
      | 'success'
      | 'source-denied'
      | 'source-expired'
      | 'source-revoked'
      | 'grant-revoked'
      | 'grant-expired'
      | 'retired'
      | 'race'
      | 'revision-race'
      | 'commit-barrier'
      | 'audit-failure' = 'success',
  ) {
    const claim = KnowledgeClaimId.from(`synthetic:${randomUUID()}`),
      village = VillageId.from('synthetic:v1'),
      actor = randomUUID(),
      eventId = `synthetic:event:${randomUUID()}`;
    const grantId = randomUUID();
    const seed = new IdentityUnitOfWork(db.source),
      repo = new TypeOrmKnowledgeRepository(seed);
    await seed.run(async (tx) => {
      await repo.insertClaim(
        {
          revision: KnowledgeRevision.create({
            claimId: claim,
            meaningRevision: 7,
            statement: KnowledgeStatement.from('Synthetic retained meaning'),
          }),
          editorPrincipalId: SYNTHETIC_AUTHOR,
          reason: 'Synthetic',
          villages: [village],
        },
        tx,
      );
      await seed
        .manager(tx)
        .query(
          'INSERT INTO knowledge_current_meaning(claim_id,meaning_revision) VALUES($1,7)',
          [claim.value],
        );
      await seed
        .manager(tx)
        .query(
          'INSERT INTO knowledge_citation_head(claim_id,evidence_version) VALUES($1,0)',
          [claim.value],
        );
      if (mode === 'retired')
        await seed
          .manager(tx)
          .query(
            'INSERT INTO knowledge_retirement(claim_id,village_id,meaning_revision,retired_by,reason) VALUES($1,$2,7,$3,$4)',
            [
              claim.value,
              village.value,
              SYNTHETIC_AUTHOR,
              'Synthetic retirement',
            ],
          );
    });
    let valid = true,
      finalReached = false,
      stagedAtFinal = false,
      auditAttempted = false,
      auditRejected = false;
    const pids = new Set<number>();
    let signalWaiter!: (pid: number) => void;
    const waiterPid = new Promise<number>((resolve) => {
      signalWaiter = resolve;
    });
    let enteredBarrier!: (value: boolean) => void, releaseCommit!: () => void;
    const barrierEntered = new Promise<boolean>((resolve) => {
      enteredBarrier = resolve;
    });
    const commitReleased = new Promise<void>((resolve) => {
      releaseCommit = resolve;
    });
    let arrived = 0,
      releaseRace!: () => void;
    const raceReady = new Promise<void>((resolve) => {
      releaseRace = resolve;
    });
    class Owner extends IdentityUnitOfWork {
      run<T>(fn: (tx: TransactionContext) => Promise<T>): Promise<T> {
        return super.run(async (tx) => {
          if (mode === 'audit-failure') {
            const manager = this.manager(tx),
              originalQuery = manager.query.bind(manager);
            manager.query = async (sql: string, parameters?: unknown[]) => {
              if (sql.includes('INSERT INTO knowledge_d11_audit_event'))
                auditAttempted = true;
              try {
                return await originalQuery(sql, parameters);
              } catch (error) {
                if (sql.includes('INSERT INTO knowledge_d11_audit_event'))
                  auditRejected = true;
                throw error;
              }
            };
          }
          if (mode === 'race') {
            const [{ pid }] = await this.manager(tx).query(
              'SELECT pg_backend_pid() pid',
            );
            pids.add(pid);
            if (++arrived === 2) releaseRace();
            let timer: ReturnType<typeof setTimeout> | undefined;
            try {
              await Promise.race([
                raceReady,
                new Promise<never>((_resolve, reject) => {
                  timer = setTimeout(
                    () => reject(new Error('Race coordination timed out')),
                    6000,
                  );
                }),
              ]);
            } finally {
              if (timer) clearTimeout(timer);
            }
          }
          if (mode === 'revision-race') {
            const [{ pid }] = await this.manager(tx).query(
              'SELECT pg_backend_pid() pid',
            );
            signalWaiter(pid);
          }
          this.registerAuthorization(tx, async () => {
            if (
              mode === 'source-revoked' ||
              mode === 'grant-revoked' ||
              mode === 'grant-expired'
            ) {
              finalReached = true;
              const rows = await this.manager(tx).query(
                'SELECT event_id FROM knowledge_citation_event WHERE event_id=$1',
                [eventId],
              );
              stagedAtFinal = rows.length === 1;
              if (mode === 'source-revoked') valid = false;
              if (mode === 'grant-revoked')
                await this.manager(tx).query(
                  'UPDATE iam_authority SET revoked=true WHERE id=$1',
                  [grantId],
                );
              if (mode === 'grant-expired')
                await this.manager(tx).query(
                  'UPDATE iam_authority SET "validFrom"=clock_timestamp()-interval \'2 seconds\', "expiresAt"=clock_timestamp()-interval \'1 second\' WHERE id=$1',
                  [grantId],
                );
            }
          });
          const result = await fn(tx);
          if (mode === 'commit-barrier') {
            const rows = await this.manager(tx).query(
              'SELECT event_id FROM knowledge_citation_event WHERE event_id=$1',
              [eventId],
            );
            enteredBarrier(rows.length === 1);
            let timer: ReturnType<typeof setTimeout> | undefined;
            try {
              await Promise.race([
                commitReleased,
                new Promise<never>((_resolve, reject) => {
                  timer = setTimeout(
                    () => reject(new Error('Commit barrier timed out')),
                    6000,
                  );
                }),
              ]);
            } finally {
              if (timer) clearTimeout(timer);
            }
          }
          return result;
        });
      }
    }
    const work = new Owner(db.source),
      store = new IdentityStore(db.source, work),
      auth = new AuthenticationService(store),
      policy = new PolicyDecision(auth, store, work);
    await db.source.query(
      "INSERT INTO iam_principal(id,kind) VALUES($1,'human')",
      [actor],
    );
    const session = await new SessionIssuer(store, () => true).issue(
      actor,
      60000,
    );
    const grant = authority(
      citationPolicyRequest({
        kind: 'knowledge-claim',
        villageId: village,
        claimId: claim,
      }),
    );
    await db.source.getRepository(AuthorityEntity).insert({
      ...grant,
      id: grantId,
      principalId: actor,
      validFrom: new Date(grant.validFrom),
      expiresAt: new Date(grant.expiresAt),
    });
    const decisions = new WeakMap<object, object>();
    let evaluations = 0;
    const sourceUse: CitationSourceUseDecisionProvider = {
      evaluate: async (binding, tx: TransactionContext) => {
        evaluations++;
        work.manager(tx);
        if (mode === 'source-denied') return { status: 'denied' as const };
        const decision = Object.freeze({});
        decisions.set(decision, binding);
        const [{ now }] = await work
          .manager(tx)
          .query('SELECT clock_timestamp() now');
        return {
          status: 'allowed' as const,
          binding,
          decision,
          expiresAt: now.getTime() + (mode === 'source-expired' ? -1 : 60000),
        };
      },
      recheck: async (decision, binding, tx: TransactionContext) => {
        work.manager(tx);
        return valid && decisions.get(decision) === binding;
      },
    };
    const application = new AttachKnowledgeCitationHandler({
      work,
      identity: new CitationIdentityPolicy(auth, policy, work),
      participant: new KnowledgeCitationIntegration(
        work,
        auth,
        policy,
        sourceUse,
      ),
      eventIds: { next: () => eventId },
    });
    const module = await Test.createTestingModule({
      controllers: [KnowledgeCitationController],
      providers: [
        { provide: KNOWLEDGE_CITATION_APPLICATION, useValue: application },
        { provide: AuthenticationService, useValue: auth },
        { provide: APP_GUARD, useClass: AuthenticationGuard },
      ],
    }).compile();
    const app = module.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
    const url = `/api/v1/villages/${village.value}/knowledge-claims/${claim.value}/citations`;
    const body = {
      expectedRevision: 7,
      expectedEvidenceVersion: 0,
      citation: { sourceRef: 'synthetic:source/a' },
      changeReason:
        mode === 'audit-failure'
          ? 'synthetic audit failure'
          : 'synthetic citation',
    };
    const snapshot = async () => ({
      pointer: await db.source.query(
        'SELECT meaning_revision FROM knowledge_current_meaning WHERE claim_id=$1',
        [claim.value],
      ),
      head: await db.source.query(
        'SELECT evidence_version FROM knowledge_citation_head WHERE claim_id=$1',
        [claim.value],
      ),
      events: await db.source.query(
        'SELECT event_id,meaning_revision,source_id,evidence_version FROM knowledge_citation_event WHERE claim_id=$1',
        [claim.value],
      ),
      audit: await db.source.query(
        'SELECT action,citation_event_id FROM knowledge_d11_audit_event WHERE claim_id=$1',
        [claim.value],
      ),
      grant: await db.source.query(
        'SELECT revoked,"validFrom","expiresAt" FROM iam_authority WHERE id=$1',
        [grantId],
      ),
    });
    return {
      app,
      token: session.token,
      url,
      body,
      eventId,
      snapshot,
      evaluations: () => evaluations,
      finalEvidence: () => ({ finalReached, stagedAtFinal }),
      auditEvidence: () => ({ auditAttempted, auditRejected }),
      pids,
      barrierEntered,
      releaseCommit,
      waiterPid,
      claim,
      village,
      actor,
      auth,
      policy,
      work,
      sourceUse,
    };
  }

  it('commits current Citation and exactly one real typed Audit with exact persisted SourceId', async () => {
    const f = await fixture();
    try {
      const r = await request(f.app.getHttpServer())
        .post(f.url)
        .auth(f.token, { type: 'bearer' })
        .send(f.body)
        .expect(201);
      expect(r.body).toEqual({
        eventId: f.eventId,
        subjectRevision: 7,
        evidenceVersion: 1,
      });
      expect(r.headers['cache-control']).toBe('no-store');
      const state = await f.snapshot();
      expect(state.pointer).toEqual([{ meaning_revision: '7' }]);
      expect(state.head).toEqual([{ evidence_version: '1' }]);
      expect(state.events).toEqual([
        {
          event_id: f.eventId,
          meaning_revision: '7',
          source_id: 'synthetic:source/a',
          evidence_version: '1',
        },
      ]);
      expect(state.audit).toEqual([
        {
          action: 'KnowledgeCitationEvidenceAppended',
          citation_event_id: f.eventId,
        },
      ]);
      expect(f.evaluations()).toBe(1);
    } finally {
      await f.app.close();
    }
  });
  it.each([
    'source-denied',
    'source-expired',
    'source-revoked',
    'retired',
    'audit-failure',
  ] as const)('rejects %s and preserves durable state', async (mode) => {
    const f = await fixture(mode);
    try {
      const before = await f.snapshot();
      const r = await request(f.app.getHttpServer())
        .post(f.url)
        .auth(f.token, { type: 'bearer' })
        .send(f.body);
      expect([404, 503]).toContain(r.status);
      expect(JSON.stringify(r.body)).not.toContain('synthetic audit failure');
      expect(await f.snapshot()).toEqual(before);
      if (mode === 'audit-failure')
        expect(f.auditEvidence()).toEqual({
          auditAttempted: true,
          auditRejected: true,
        });
      if (
        mode === 'source-denied' ||
        mode === 'source-expired' ||
        mode === 'source-revoked'
      )
        expect(f.evaluations()).toBe(1);
      if (mode === 'source-revoked')
        expect(f.finalEvidence()).toEqual({
          finalReached: true,
          stagedAtFinal: true,
        });
    } finally {
      await f.app.close();
    }
  });
  it.each(['grant-revoked', 'grant-expired'] as const)(
    'rolls back staged Citation, Audit and original IAM %s mutation at finalization',
    async (mode) => {
      const f = await fixture(mode);
      try {
        const before = await f.snapshot();
        const response = await request(f.app.getHttpServer())
          .post(f.url)
          .auth(f.token, { type: 'bearer' })
          .send(f.body);
        expect(response.status).toBe(503);
        expect(f.finalEvidence()).toEqual({
          finalReached: true,
          stagedAtFinal: true,
        });
        expect(await f.snapshot()).toEqual(before);
      } finally {
        await f.app.close();
      }
    },
  );
  it.each(['revision', 'evidence'] as const)(
    'rejects stale %s without durable writes',
    async (stale) => {
      const f = await fixture();
      try {
        const before = await f.snapshot();
        const body =
          stale === 'revision'
            ? { ...f.body, expectedRevision: 6 }
            : { ...f.body, expectedEvidenceVersion: 1 };
        await request(f.app.getHttpServer())
          .post(f.url)
          .auth(f.token, { type: 'bearer' })
          .send(body)
          .expect(409);
        expect(await f.snapshot()).toEqual(before);
      } finally {
        await f.app.close();
      }
    },
  );
  it('rejects wrong Village before returning protected Citation data', async () => {
    const f = await fixture();
    try {
      const before = await f.snapshot();
      const response = await request(f.app.getHttpServer())
        .post(f.url.replace('synthetic:v1', 'synthetic:wrong'))
        .auth(f.token, { type: 'bearer' })
        .send(f.body);
      expect([404, 503]).toContain(response.status);
      expect(JSON.stringify(response.body)).not.toContain('synthetic:source/a');
      expect(await f.snapshot()).toEqual(before);
    } finally {
      await f.app.close();
    }
  });
  it('serializes same-head Citation writers on two independent PostgreSQL connections', async () => {
    const f = await fixture('race');
    try {
      const send = () =>
        request(f.app.getHttpServer())
          .post(f.url)
          .auth(f.token, { type: 'bearer' })
          .send(f.body);
      const results = await Promise.all([send(), send()]);
      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
      expect(f.pids.size).toBe(2);
      const state = await f.snapshot();
      expect(state.head).toEqual([{ evidence_version: '1' }]);
      expect(state.events).toHaveLength(1);
      expect(state.audit).toHaveLength(1);
    } finally {
      await f.app.close();
    }
  });
  it('withholds the HTTP receipt until the real transaction commits', async () => {
    const f = await fixture('commit-barrier');
    try {
      let completed = false;
      const response = request(f.app.getHttpServer())
        .post(f.url)
        .auth(f.token, { type: 'bearer' })
        .send(f.body)
        .then((r) => {
          completed = true;
          return r;
        });
      expect(await bounded(f.barrierEntered)).toBe(true);
      expect(completed).toBe(false);
      const before = await f.snapshot();
      expect(before.events).toEqual([]);
      expect(before.audit).toEqual([]);
      expect(before.head).toEqual([{ evidence_version: '0' }]);
      f.releaseCommit();
      const result = await response;
      expect(result.status).toBe(201);
      expect(result.body).toEqual({
        eventId: f.eventId,
        subjectRevision: 7,
        evidenceVersion: 1,
      });
      expect((await f.snapshot()).events).toHaveLength(1);
    } finally {
      f.releaseCommit();
      await f.app.close();
    }
  });
  it('rejects foreign transaction recognition without rolling back the original owner', async () => {
    const f = await fixture();
    const resolved = await f.auth.authenticate(`Bearer ${f.token}`);
    if (resolved.status !== 'authenticated')
      throw new Error('Synthetic authentication');
    const security = new KnowledgeCitationAuthorization(
      f.work,
      f.auth,
      f.policy,
      f.sourceUse,
    );
    let rejected = false;
    try {
      await f.work.run(async (owner) => {
        await f.work
          .manager(owner)
          .query(
            "INSERT INTO synthetic_citation_owner_marker(id) VALUES('owner')",
          );
        const established = await security.establish(
          f.village,
          f.claim,
          SourceId.from('synthetic:source/a'),
          resolved.principal,
          owner,
        );
        expect(established).toBeDefined();
        await expect(
          f.work.run(async (foreign) => {
            await f.work
              .manager(foreign)
              .query(
                "INSERT INTO synthetic_citation_owner_marker(id) VALUES('foreign')",
              );
            expect(
              await established!.authority.authorize(
                {
                  operation: 'resolve',
                  villageId: f.village,
                  claimId: f.claim,
                },
                foreign,
              ),
            ).toBe(false);
            rejected = true;
          }),
        ).rejects.toThrow();
        expect(
          await established!.authority.recheck(
            { operation: 'resolve', villageId: f.village, claimId: f.claim },
            owner,
          ),
        ).toBe(true);
      });
      expect(rejected).toBe(true);
      expect(
        await db.source.query(
          'SELECT id FROM synthetic_citation_owner_marker ORDER BY id',
        ),
      ).toEqual([{ id: 'owner' }]);
    } finally {
      await f.app.close();
    }
  });
  it('rejects a substituted transaction runner while preserving independent committed state', async () => {
    const f = await fixture();
    const resolved = await f.auth.authenticate(`Bearer ${f.token}`);
    if (resolved.status !== 'authenticated')
      throw new Error('Synthetic authentication');
    const security = new KnowledgeCitationAuthorization(
      f.work,
      f.auth,
      f.policy,
      f.sourceUse,
    );
    const independent = `independent:${randomUUID()}`,
      staged = `staged:${randomUUID()}`;
    await db.source.query(
      'INSERT INTO synthetic_citation_owner_marker(id) VALUES($1)',
      [independent],
    );
    let checked = false;
    try {
      await expect(
        f.work.run(async (owner) => {
          const manager = f.work.manager(owner);
          await manager.query(
            'INSERT INTO synthetic_citation_owner_marker(id) VALUES($1)',
            [staged],
          );
          const established = await security.establish(
            f.village,
            f.claim,
            SourceId.from('synthetic:source/a'),
            resolved.principal,
            owner,
          );
          expect(established).toBeDefined();
          const runner = manager.queryRunner;
          try {
            Object.assign(manager, { queryRunner: { ...runner } });
            expect(
              await established!.authority.recheck(
                {
                  operation: 'resolve',
                  villageId: f.village,
                  claimId: f.claim,
                },
                owner,
              ),
            ).toBe(false);
            checked = true;
          } finally {
            Object.assign(manager, { queryRunner: runner });
          }
        }),
      ).rejects.toThrow();
      expect(checked).toBe(true);
      expect(
        await db.source.query(
          'SELECT id FROM synthetic_citation_owner_marker WHERE id IN ($1,$2) ORDER BY id',
          [independent, staged],
        ),
      ).toEqual([{ id: independent }]);
    } finally {
      await f.app.close();
    }
  });
  it('observes a material revision writer blocking Citation before rejecting the stale revision', async () => {
    const f = await fixture('revision-race');
    let release!: () => void, reportHolder!: (pid: number) => void;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    const holder = new Promise<number>((resolve) => {
      reportHolder = resolve;
    });
    class RevisionOwner extends IdentityUnitOfWork {
      run<T>(fn: (tx: TransactionContext) => Promise<T>): Promise<T> {
        return super.run(async (tx) => {
          const manager = this.manager(tx),
            original = manager.query.bind(manager);
          let held = false;
          manager.query = async (sql: string, params?: unknown[]) => {
            const result = await original(sql, params);
            if (
              !held &&
              sql.startsWith('SELECT id FROM knowledge_claim WHERE') &&
              sql.includes('FOR UPDATE')
            ) {
              held = true;
              const [{ pid }] = await original('SELECT pg_backend_pid() pid');
              reportHolder(pid);
              await bounded(released);
            }
            return result;
          };
          return fn(tx);
        });
      }
    }
    const writerWork = new RevisionOwner(db.source),
      writerStore = new IdentityStore(db.source, writerWork),
      writerAuth = new AuthenticationService(writerStore),
      writerPolicy = new PolicyDecision(writerAuth, writerStore, writerWork);
    const issued = await writerAuth.authenticate(`Bearer ${f.token}`);
    if (issued.status !== 'authenticated')
      throw new Error('Synthetic authentication');
    const grant = authority({
      operation: 'Maintain Historical Knowledge',
      permission: 'W',
      informationType: 'Historical Knowledge',
      scope: {
        kind: 'object',
        villageId: f.village.value,
        objectType: 'knowledge-claim',
        objectId: f.claim.value,
      },
    });
    await db.source.getRepository(AuthorityEntity).insert({
      ...grant,
      id: randomUUID(),
      principalId: f.actor,
      validFrom: new Date(grant.validFrom),
      expiresAt: new Date(grant.expiresAt),
    });
    const decisions = new WeakMap<object, object>(),
      sourceDecisions = new WeakMap<object, object>(),
      reviews = new WeakSet<object>();
    const syntheticPolicy = () => ({
      manager: (tx: TransactionContext) => writerWork.manager(tx),
      evaluate: async (
        binding: KnowledgeMaterialRevisionBinding,
        tx: TransactionContext,
      ) => {
        writerWork.manager(tx);
        const decision = Object.freeze({});
        decisions.set(decision, binding);
        const [{ now }] = await writerWork
          .manager(tx)
          .query('SELECT clock_timestamp() now');
        return {
          status: 'allowed' as const,
          binding,
          decision,
          expiresAt: now.getTime() + 60000,
        };
      },
      recheck: async (
        decision: object,
        binding: KnowledgeMaterialRevisionBinding,
        tx: TransactionContext,
      ) => {
        writerWork.manager(tx);
        return decisions.get(decision) === binding;
      },
    });
    const writer = createKnowledgeMaterialRevisionIntegration({
      work: writerWork,
      authentication: writerAuth,
      policy: writerPolicy,
      eventIds: { next: () => `synthetic:revision:${randomUUID()}` },
      currentAuthority: {
        manager: (tx) => writerWork.manager(tx),
        authorize: async () => true,
        recheck: async () => true,
      },
      transition: syntheticPolicy(),
      lifecycle: syntheticPolicy(),
      sourceUse: {
        manager: (tx) => writerWork.manager(tx),
        evaluate: async (binding, tx) => {
          const decision = Object.freeze({});
          sourceDecisions.set(decision, binding);
          const [{ now }] = await writerWork
            .manager(tx)
            .query('SELECT clock_timestamp() now');
          return {
            status: 'allowed',
            binding,
            decision,
            expiresAt: now.getTime() + 60000,
          };
        },
        recheck: async (decision, binding, tx) => {
          writerWork.manager(tx);
          return sourceDecisions.get(decision) === binding;
        },
      },
      admission: {
        manager: (tx) => writerWork.manager(tx),
        evaluate: async () => {
          const review = Object.freeze({});
          reviews.add(review);
          return { status: 'sufficient', review };
        },
        recheck: async (review, tx) => {
          writerWork.manager(tx);
          return reviews.has(review);
        },
      },
    });
    let pending: Promise<unknown> | undefined;
    try {
      const revision = writer.reviseMaterialMeaning(
        {
          claimId: f.claim,
          villageId: f.village,
          expectedRevision: 7,
          statement: KnowledgeStatement.from('Synthetic later meaning'),
          origins: [{ sourceId: SourceId.from('synthetic:source/b') }],
          reason: 'Synthetic revision',
        },
        issued.context,
      );
      pending = revision;
      const holderPid = await bounded(holder);
      const response = request(f.app.getHttpServer())
        .post(f.url)
        .auth(f.token, { type: 'bearer' })
        .send(f.body)
        .then((r) => r);
      const waiter = await bounded(f.waiterPid);
      expect(waiter).not.toBe(holderPid);
      let observed = false;
      for (let i = 0; i < 100 && !observed; i++) {
        const [{ blocked }] = await db.source.query(
          'SELECT $1::int=ANY(pg_blocking_pids($2::int)) blocked',
          [holderPid, waiter],
        );
        observed = blocked;
        if (!observed) await new Promise((resolve) => setTimeout(resolve, 20));
      }
      expect(observed).toBe(true);
      release();
      expect((await bounded(revision)).status).toBe('admitted');
      expect((await bounded(response)).status).toBe(409);
      const state = await f.snapshot();
      expect(state.pointer).toEqual([{ meaning_revision: '8' }]);
      expect(state.events).toHaveLength(1);
      expect(state.events[0].source_id).toBe('synthetic:source/b');
      expect(
        state.events.some(
          (event: { event_id: string }) => event.event_id === f.eventId,
        ),
      ).toBe(false);
    } finally {
      release();
      if (pending) await bounded(pending).catch(() => undefined);
      await f.app.close();
    }
  });
});
