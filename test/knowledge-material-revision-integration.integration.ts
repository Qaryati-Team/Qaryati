import { TypeOrmKnowledgeRead } from '../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge-read';
import {
  knowledgeReadApp,
  knowledgeReadToken,
} from './support/knowledge-read-http';
import request from 'supertest';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { configureApp } from '../src/config/configure-app';
import { AuthenticationGuard } from '../src/modules/identity/interface/authentication.guard';
import {
  KNOWLEDGE_REVISION_APPLICATION,
  KnowledgeRevisionController,
} from '../src/modules/knowledge/interface/http/knowledge-revision.controller';
/** Actual merged repositories, migrations, IAM and typed D11 Audit. Transition,
 * lifecycle authority, D16 adequacy and U04 decisions are SYNTHETIC TEST ONLY. */
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { QueryFailedError } from 'typeorm';
import { setTimeout as delay } from 'node:timers/promises';
import type { TransactionContext } from '../src/common/application/security-context';
import {
  AuthenticationService,
  SessionIssuer,
} from '../src/modules/identity/application/authentication';
import { PolicyDecision } from '../src/modules/identity/application/policy';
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
import { VillageId } from '../src/modules/village/domain';
import { SourceId } from '../src/modules/sources/domain';
import { TypeOrmKnowledgeRepository } from '../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge.repository';
import { KnowledgeCurrentMeaning1795700000000 } from '../src/modules/knowledge/infrastructure/persistence/current-meaning.migration';
import { TypeOrmKnowledgeCurrentMeaning } from '../src/modules/knowledge/infrastructure/persistence/typeorm-current-meaning';
import { KnowledgeRetirement1795530000000 } from '../src/modules/retirement/infrastructure/persistence/retirement.migration';
import { PostgresRetirementStore } from '../src/modules/retirement/infrastructure/persistence/postgres-retirement-store';
import { KnowledgeD11Audit1795830000000 } from '../src/modules/audit/infrastructure/knowledge-d11-audit.migration';
import {
  createKnowledgeMaterialRevisionIntegration,
  type KnowledgeMaterialRevisionIntegrationOptions,
} from '../src/modules/knowledge/infrastructure/knowledge-material-revision-integration';
import type { KnowledgeMaterialRevisionBinding } from '../src/modules/knowledge/application/knowledge-material-revision-policy.ports';
import {
  CitationProductionDatabase,
  citationDatabaseEnabled,
} from './support/citation-production-database';
import { SYNTHETIC_AUTHOR } from './support/knowledge-production-database';
import { authority } from './support/identity-fixture';
import type { PolicyRequest } from '../src/modules/identity/domain/authorization';

const postgres = citationDatabaseEnabled(process.env)
  ? describe
  : describe.skip;
const bounded = <T>(promise: Promise<T>) =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('Coordination timeout')),
      6000,
    );
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
function signal<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((yes) => {
    resolve = yes;
  });
  return { promise, resolve };
}
postgres('Native Knowledge Material Revision Writer PostgreSQL', () => {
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
      'CREATE TABLE synthetic_revision_writer_retirement_audit(claim_id text PRIMARY KEY REFERENCES knowledge_retirement(claim_id),actor_id uuid NOT NULL REFERENCES iam_principal(id),reason text NOT NULL)',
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
    existing?: { claimId: KnowledgeClaimId; current: number },
    setup?: { pointer?: boolean; current?: number; highest?: number },
  ) {
    const claimId =
        existing?.claimId ?? KnowledgeClaimId.from(`synthetic:${randomUUID()}`),
      current = existing?.current ?? setup?.current ?? 7;
    const villageId = VillageId.from('synthetic:v1'),
      actorId = randomUUID(),
      eventId = `synthetic:new:${randomUUID()}`;
    let afterBusiness: (
      tx: TransactionContext,
    ) => Promise<void> = async () => {};
    let beforeFinal: (tx: TransactionContext) => Promise<void> = async () => {};
    let onBegin: (tx: TransactionContext) => Promise<void> = async () => {};
    const queries: { sql: string; parameters?: unknown[]; error?: unknown }[] =
      [];
    class TestOwner extends IdentityUnitOfWork {
      run<T>(fn: (tx: TransactionContext) => Promise<T>): Promise<T> {
        return super.run(async (tx) => {
          const manager = this.manager(tx),
            originalQuery = manager.query.bind(manager);
          manager.query = async (sql: string, parameters?: unknown[]) => {
            const entry: (typeof queries)[number] = { sql, parameters };
            queries.push(entry);
            try {
              return await originalQuery(sql, parameters);
            } catch (error) {
              entry.error = error;
              throw error;
            }
          };
          await onBegin(tx);
          this.registerAuthorization(tx, () => beforeFinal(tx));
          const result = await fn(tx);
          await afterBusiness(tx);
          return result;
        });
      }
    }
    const work = new TestOwner(db.source),
      store = new IdentityStore(db.source, work),
      auth = new AuthenticationService(store),
      policy = new PolicyDecision(auth, store, work);
    await db.source.query(
      "INSERT INTO iam_principal(id,kind) VALUES($1,'human')",
      [actorId],
    );
    const session = await new SessionIssuer(store, () => true).issue(
        actorId,
        60000,
      ),
      resolved = await auth.authenticate(`Bearer ${session.token}`);
    if (resolved.status !== 'authenticated')
      throw new Error('Synthetic authentication');
    if (!existing) {
      const seedWork = new IdentityUnitOfWork(db.source),
        repo = new TypeOrmKnowledgeRepository(seedWork);
      await seedWork.run(async (tx) => {
        await repo.insertClaim(
          {
            revision: KnowledgeRevision.create({
              claimId,
              meaningRevision: current,
              statement: KnowledgeStatement.from('Synthetic retained meaning'),
            }),
            editorPrincipalId: SYNTHETIC_AUTHOR,
            reason: 'Synthetic retained fixture',
            villages: [villageId],
          },
          tx,
        );
        const m = seedWork.manager(tx);
        if (setup?.pointer !== false)
          await m.query(
            'INSERT INTO knowledge_current_meaning(claim_id,meaning_revision) VALUES($1,$2)',
            [claimId.value, current],
          );
        if (setup?.highest)
          await repo.insertRevision(
            {
              revision: KnowledgeRevision.create({
                claimId,
                meaningRevision: setup.highest,
                statement: KnowledgeStatement.from(
                  'Synthetic separate retained meaning',
                ),
              }),
              editorPrincipalId: SYNTHETIC_AUTHOR,
              reason: 'Synthetic supplied retained revision',
            },
            tx,
          );
        await m.query(
          'INSERT INTO knowledge_citation_head(claim_id,evidence_version) VALUES($1,0)',
          [claimId.value],
        );
        await m.query(
          'UPDATE knowledge_citation_head SET evidence_version=1 WHERE claim_id=$1',
          [claimId.value],
        );
        await m.query(
          "INSERT INTO knowledge_citation_event(event_id,claim_id,meaning_revision,village_id,source_id,actor_id,evidence_version,reason) VALUES($1,$2,$3,$4,'synthetic:source/b',$5,1,'Synthetic previous evidence')",
          [
            `synthetic:old:${randomUUID()}`,
            claimId.value,
            current,
            villageId.value,
            SYNTHETIC_AUTHOR,
          ],
        );
      });
    }
    const grantIds: string[] = [];
    for (const request of [
      {
        operation: 'Maintain Historical Knowledge',
        permission: 'W',
        informationType: 'Historical Knowledge',
        scope: {
          kind: 'object',
          villageId: villageId.value,
          objectType: 'knowledge-claim',
          objectId: claimId.value,
        },
      },
      {
        operation: 'Maintain Source Attribution',
        permission: 'W',
        informationType: 'Source Attribution',
        scope: {
          kind: 'object',
          villageId: villageId.value,
          objectType: 'knowledge-claim',
          objectId: claimId.value,
        },
      },
    ] as PolicyRequest[]) {
      const grant = authority(request),
        id = randomUUID();
      grantIds.push(id);
      await db.source.getRepository(AuthorityEntity).insert({
        ...grant,
        id,
        principalId: actorId,
        validFrom: new Date(grant.validFrom),
        expiresAt: new Date(grant.expiresAt),
      });
    }
    const state = {
      sourceAllowed: true,
      sourceValid: true,
      sourceExpiry: 60000,
      transitionAllowed: true,
      lifecycleAllowed: true,
      transitionValid: true,
      lifecycleValid: true,
      reviewAllowed: true,
      reviewValid: true,
      substitute: false,
    };
    const decisions = new WeakMap<object, object>(),
      sourceDecisions = new WeakMap<object, object>(),
      reviews = new WeakSet<object>();
    let sourceExpiresAt = 0,
      staged = false,
      finalReached = false,
      dbFailure = false;
    const managers = new Set<unknown>(),
      identities: { pid: number; txid: string }[] = [];
    async function physical(tx: TransactionContext) {
      const m = work.manager(tx);
      managers.add(m);
      const [identity] = await m.query(
        'SELECT pg_backend_pid() pid,txid_current()::text txid',
      );
      identities.push(identity);
    }
    const policyChecks: {
      kind: 'transition' | 'lifecycle';
      allowed: boolean;
    }[] = [];
    function policyDouble(kind: 'transition' | 'lifecycle') {
      return {
        manager: (tx: TransactionContext) => work.manager(tx),
        evaluate: async (
          binding: KnowledgeMaterialRevisionBinding,
          tx: TransactionContext,
        ) => {
          await physical(tx);
          if (
            !(kind === 'transition'
              ? state.transitionAllowed
              : state.lifecycleAllowed)
          )
            return { status: 'denied' as const };
          const decision = Object.freeze({});
          decisions.set(decision, binding);
          const [{ now }] = await work
            .manager(tx)
            .query('SELECT clock_timestamp() now');
          const returned = state.substitute
            ? Object.freeze({ ...binding })
            : binding;
          return {
            status: 'allowed' as const,
            binding: returned,
            decision,
            expiresAt: now.getTime() + 60000,
          };
        },
        recheck: async (
          d: object,
          b: KnowledgeMaterialRevisionBinding,
          tx: TransactionContext,
        ) => {
          await physical(tx);
          const allowed =
            (kind === 'transition'
              ? state.transitionValid
              : state.lifecycleValid) && decisions.get(d) === b;
          policyChecks.push({ kind, allowed });
          return allowed;
        },
      };
    }
    let suppliedEvents = 0;
    const options: KnowledgeMaterialRevisionIntegrationOptions = {
      work,
      authentication: auth,
      policy,
      eventIds: {
        next: () =>
          ++suppliedEvents === 1 ? eventId : `${eventId}:${suppliedEvents}`,
      },
      transition: policyDouble('transition'),
      lifecycle: policyDouble('lifecycle'),
      currentAuthority: {
        manager: (tx) => work.manager(tx),
        authorize: async () => true,
        recheck: async () => true,
      },
      sourceUse: {
        manager: (tx) => work.manager(tx),
        evaluate: async (binding, tx) => {
          await physical(tx);
          if (!state.sourceAllowed) return { status: 'denied' };
          const decision = Object.freeze({});
          sourceDecisions.set(decision, binding);
          const [{ now }] = await work
            .manager(tx)
            .query('SELECT clock_timestamp() now');
          sourceExpiresAt = now.getTime() + state.sourceExpiry;
          return {
            status: 'allowed',
            binding,
            decision,
            expiresAt: sourceExpiresAt,
          };
        },
        recheck: async (d, b, tx) => {
          await physical(tx);
          return state.sourceValid && sourceDecisions.get(d) === b;
        },
      },
      admission: {
        manager: (tx) => work.manager(tx),
        evaluate: async (_target, _next, _previous, _citations, tx) => {
          await physical(tx);
          if (!state.reviewAllowed) return { status: 'inadequate' };
          const review = Object.freeze({});
          reviews.add(review);
          return { status: 'sufficient', review };
        },
        recheck: async (review, tx) => {
          await physical(tx);
          return state.reviewValid && reviews.has(review);
        },
      },
    };
    const command = {
      claimId,
      villageId,
      expectedRevision: current,
      statement: KnowledgeStatement.from('Synthetic new meaning'),
      origins: [
        {
          sourceId: SourceId.from('synthetic:source/a'),
          locator: 'Synthetic locator',
        },
      ],
      reason: 'Synthetic important meaning revision',
    };
    const execute = () =>
      createKnowledgeMaterialRevisionIntegration(options).reviseMaterialMeaning(
        command,
        resolved.context,
      );
    const snapshot = async () => ({
      claim: await db.source.query(
        'SELECT * FROM knowledge_claim WHERE id=$1',
        [claimId.value],
      ),
      revisions: await db.source.query(
        'SELECT * FROM knowledge_revision WHERE claim_id=$1 ORDER BY meaning_revision',
        [claimId.value],
      ),
      events: await db.source.query(
        'SELECT * FROM knowledge_citation_event WHERE claim_id=$1 ORDER BY evidence_version',
        [claimId.value],
      ),
      head: await db.source.query(
        'SELECT * FROM knowledge_citation_head WHERE claim_id=$1',
        [claimId.value],
      ),
      pointer: await db.source.query(
        'SELECT * FROM knowledge_current_meaning WHERE claim_id=$1',
        [claimId.value],
      ),
      audit: await db.source.query(
        'SELECT * FROM knowledge_d11_audit_event WHERE claim_id=$1 ORDER BY action',
        [claimId.value],
      ),
    });
    const baseline = await snapshot();
    async function assertStaged(tx: TransactionContext) {
      const m = work.manager(tx);
      expect(
        await m.query(
          'SELECT meaning_revision,editor_principal_id FROM knowledge_revision WHERE claim_id=$1 AND meaning_revision=$2',
          [claimId.value, current + 1],
        ),
      ).toEqual([
        { meaning_revision: String(current + 1), editor_principal_id: actorId },
      ]);
      expect(
        await m.query(
          'SELECT event_id,meaning_revision,evidence_version FROM knowledge_citation_event WHERE event_id=$1',
          [eventId],
        ),
      ).toEqual([
        {
          event_id: eventId,
          meaning_revision: String(current + 1),
          evidence_version: '2',
        },
      ]);
      expect(
        await m.query(
          'SELECT evidence_version FROM knowledge_citation_head WHERE claim_id=$1',
          [claimId.value],
        ),
      ).toEqual([{ evidence_version: '2' }]);
      expect(
        await m.query(
          'SELECT meaning_revision FROM knowledge_current_meaning WHERE claim_id=$1',
          [claimId.value],
        ),
      ).toEqual([{ meaning_revision: String(current + 1) }]);
      expect(
        await m.query(
          'SELECT action FROM knowledge_d11_audit_event WHERE claim_id=$1 ORDER BY action',
          [claimId.value],
        ),
      ).toEqual([
        { action: 'KnowledgeCitationEvidenceAppended' },
        { action: 'KnowledgeMeaningRevised' },
      ]);
      expect(await snapshot()).toEqual(baseline);
      staged = true;
    }
    beforeFinal = async (tx) => {
      finalReached = true;
      await assertStaged(tx);
    };
    return {
      work,
      auth,
      session,
      options,
      command,
      execute,
      snapshot,
      baseline,
      claimId,
      current,
      actorId,
      eventId,
      state,
      grantIds,
      managers,
      identities,
      queries,
      policyChecks,
      assertStaged,
      staged: () => staged,
      finalReached: () => finalReached,
      dbFailure: () => dbFailure,
      onBegin: (fn: typeof onBegin) => {
        onBegin = fn;
      },
      afterBusiness: (fn: typeof afterBusiness) => {
        afterBusiness = fn;
      },
      beforeFinal: (fn: typeof beforeFinal) => {
        beforeFinal = fn;
      },
      expireSource: async (tx: TransactionContext) => {
        await work
          .manager(tx)
          .query(
            'SELECT pg_sleep(GREATEST(0,$1::double precision/1000-EXTRACT(EPOCH FROM clock_timestamp()))+0.02)',
            [sourceExpiresAt],
          );
      },
      breakSql: async (tx: TransactionContext) => {
        try {
          await work.manager(tx).query('SELECT 1/0');
        } catch {
          dbFailure = true;
        }
      },
    };
  }
  it('revises through authenticated HTTP with the existing writer and retained citation history', async () => {
    const f = await fixture();
    const module = await Test.createTestingModule({
      controllers: [KnowledgeRevisionController],
      providers: [
        {
          provide: KNOWLEDGE_REVISION_APPLICATION,
          useValue: createKnowledgeMaterialRevisionIntegration(f.options),
        },
        { provide: AuthenticationService, useValue: f.auth },
        { provide: APP_GUARD, useClass: AuthenticationGuard },
      ],
    }).compile();
    const app = module.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
    try {
      const response = await request(app.getHttpServer())
        .post(
          '/api/v1/villages/synthetic:v1/knowledge-claims/' +
            encodeURIComponent(f.claimId.value) +
            '/revisions',
        )
        .auth(f.session.token, { type: 'bearer' })
        .send({
          expectedRevision: f.current,
          statement: 'Synthetic new meaning',
          citations: [
            { sourceId: 'synthetic:source/a', locator: 'Synthetic locator' },
          ],
          changeReason: 'Synthetic revision',
        })
        .expect(201);
      expect(response.body).toEqual({
        claimId: f.claimId.value,
        meaningRevision: f.current + 1,
      });
      expect(response.headers['cache-control']).toBe('no-store');
      expect(f.staged()).toBe(true);
      expect(
        await db.source.query(
          'SELECT meaning_revision FROM knowledge_current_meaning WHERE claim_id=$1',
          [f.claimId.value],
        ),
      ).toEqual([{ meaning_revision: String(f.current + 1) }]);
      const after = await f.snapshot();
      expect(after.revisions.length).toBeGreaterThan(
        f.baseline.revisions.length,
      );
      for (const event of f.baseline.events)
        expect(after.events).toContainEqual(event);
      const decisions = new WeakMap<
        object,
        { manager: unknown; context: unknown; village: unknown; claim: unknown }
      >();
      const reads = new TypeOrmKnowledgeRead(db.source, {
        resolve: async (manager, context, village, claim) => {
          const decision = {
            status: 'allowed' as const,
            records: [{ claimId: f.claimId, statement: true }],
          };
          decisions.set(decision, { manager, context, village, claim });
          return decision;
        },
        recheck: async (manager, context, village, claim, decision) => {
          const original = decisions.get(decision);
          return (
            !!original &&
            original.manager === manager &&
            original.context === context &&
            original.village === village &&
            original.claim === claim
          );
        },
      });
      const readApp = await knowledgeReadApp(reads);
      try {
        const root = '/api/v1/villages/synthetic:v1/knowledge-claims';
        const detail = await request(readApp.getHttpServer())
          .get(root + '/' + encodeURIComponent(f.claimId.value))
          .auth(knowledgeReadToken, { type: 'bearer' })
          .expect(200);
        expect(detail.body).toEqual({
          claimId: f.claimId.value,
          meaningRevision: f.current + 1,
          statement: 'Synthetic new meaning',
        });
        const list = await request(readApp.getHttpServer())
          .get(root)
          .auth(knowledgeReadToken, { type: 'bearer' })
          .expect(200);
        expect(list.body.items).toContainEqual(detail.body);
      } finally {
        await readApp.close();
      }
    } finally {
      await app.close();
    }
  });

  it.each([
    'stale',
    'wrong-village',
    'wrong-claim',
    'knowledge-denied',
    'source-denied',
    'audit-failed',
  ] as const)(
    'revision HTTP rejects %s and retains the complete committed snapshot',
    async (mode) => {
      const f = await fixture();
      if (mode === 'knowledge-denied')
        await db.source
          .getRepository(AuthorityEntity)
          .update({ id: f.grantIds[0] }, { revoked: true });
      if (mode === 'source-denied') f.state.sourceAllowed = false;
      const name = 'synthetic_http_audit_fail';
      if (mode === 'audit-failed')
        await db.source.query(
          `CREATE FUNCTION ${name}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.claim_id='${f.claimId.value}' AND NEW.action='KnowledgeMeaningRevised' THEN RAISE EXCEPTION 'Synthetic audit rejection' USING ERRCODE='P0001'; END IF; RETURN NEW; END $$; CREATE TRIGGER ${name} BEFORE INSERT ON knowledge_d11_audit_event FOR EACH ROW EXECUTE FUNCTION ${name}()`,
        );
      const module = await Test.createTestingModule({
        controllers: [KnowledgeRevisionController],
        providers: [
          {
            provide: KNOWLEDGE_REVISION_APPLICATION,
            useValue: createKnowledgeMaterialRevisionIntegration(f.options),
          },
          { provide: AuthenticationService, useValue: f.auth },
          { provide: APP_GUARD, useClass: AuthenticationGuard },
        ],
      }).compile();
      const app = module.createNestApplication<NestExpressApplication>();
      configureApp(app);
      await app.init();
      try {
        const village =
          mode === 'wrong-village' ? 'synthetic:v2' : 'synthetic:v1';
        const claim =
          mode === 'wrong-claim' ? 'synthetic:wrong' : f.claimId.value;
        const response = await request(app.getHttpServer())
          .post(
            '/api/v1/villages/' +
              village +
              '/knowledge-claims/' +
              encodeURIComponent(claim) +
              '/revisions',
          )
          .auth(f.session.token, { type: 'bearer' })
          .send({
            expectedRevision: mode === 'stale' ? f.current - 1 : f.current,
            statement: 'Synthetic new meaning',
            citations: [{ sourceId: 'synthetic:source/a' }],
            changeReason: 'Synthetic revision',
          });
        expect(response.status).not.toBe(201);
        expect(response.body).not.toHaveProperty('claimId');
        expect(response.headers['cache-control']).toBe('no-store');
        if (mode === 'stale') expect(response.status).toBe(409);
        if (mode === 'knowledge-denied') expect(response.status).toBe(403);
        if (mode === 'audit-failed')
          expect(
            f.queries.some(
              (q) =>
                q.error &&
                q.sql.includes('INSERT INTO knowledge_d11_audit_event'),
            ),
          ).toBe(true);
        expect(await f.snapshot()).toEqual(f.baseline);
      } finally {
        await app.close();
        if (mode === 'audit-failed')
          await db.source.query(
            `DROP TRIGGER ${name} ON knowledge_d11_audit_event; DROP FUNCTION ${name}()`,
          );
      }
    },
  );
  it('revision HTTP withholds success until the actual PostgreSQL commit completes', async () => {
    const f = await fixture();
    const entered = signal<void>(),
      release = signal<void>();
    const original = db.source.driver.createQueryRunner.bind(db.source.driver);
    let blocked = false,
      settled = false;
    const spy = jest
      .spyOn(db.source.driver, 'createQueryRunner')
      .mockImplementation((kind) => {
        const runner = original(kind),
          query = runner.query.bind(runner);
        runner.query = async (...args: Parameters<typeof runner.query>) => {
          if (args[0] === 'COMMIT' && !blocked) {
            blocked = true;
            entered.resolve();
            await bounded(release.promise);
          }
          return query(...args);
        };
        return runner;
      });
    const module = await Test.createTestingModule({
      controllers: [KnowledgeRevisionController],
      providers: [
        {
          provide: KNOWLEDGE_REVISION_APPLICATION,
          useValue: createKnowledgeMaterialRevisionIntegration(f.options),
        },
        { provide: AuthenticationService, useValue: f.auth },
        { provide: APP_GUARD, useClass: AuthenticationGuard },
      ],
    }).compile();
    const app = module.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
    const pending = request(app.getHttpServer())
      .post(
        '/api/v1/villages/synthetic:v1/knowledge-claims/' +
          encodeURIComponent(f.claimId.value) +
          '/revisions',
      )
      .auth(f.session.token, { type: 'bearer' })
      .send({
        expectedRevision: f.current,
        statement: 'Synthetic new meaning',
        citations: [{ sourceId: 'synthetic:source/a' }],
        changeReason: 'Synthetic revision',
      })
      .then((r) => {
        settled = true;
        return r;
      });
    void pending.catch(() => undefined);
    try {
      try {
        await bounded(entered.promise);
        expect(blocked).toBe(true);
        expect(settled).toBe(false);
        expect(await f.snapshot()).toEqual(f.baseline);
      } finally {
        release.resolve();
        spy.mockRestore();
      }
      const response = await bounded(pending);
      expect(response.status).toBe(201);
      expect(response.body.meaningRevision).toBe(f.current + 1);
    } finally {
      release.resolve();
      spy.mockRestore();
      await bounded(pending).catch(() => undefined);
      await app.close();
    }
  });
  it('commits exact new revision evidence real typed Audits and pointer in one physical transaction preserving all retained history', async () => {
    const f = await fixture();
    expect(await f.execute()).toMatchObject({
      status: 'admitted',
      meaningRevision: 8,
    });
    expect(f.staged()).toBe(true);
    expect(f.managers.size).toBe(1);
    expect(new Set(f.identities.map((x) => `${x.pid}:${x.txid}`)).size).toBe(1);
    const after = await f.snapshot();
    expect(after.claim).toEqual(f.baseline.claim);
    expect(after.revisions[0]).toEqual(f.baseline.revisions[0]);
    expect(after.events[0]).toEqual(f.baseline.events[0]);
    expect(after.revisions).toHaveLength(2);
    expect(after.events).toHaveLength(2);
    expect(after.audit).toHaveLength(2);
  });
  it.each([
    'transition',
    'lifecycle',
    'admission',
    'sourceUse',
    'currentAuthority',
  ] as const)('missing %s prevents the writer from committing', async (key) => {
    const f = await fixture();
    f.options[key] = undefined;
    expect(await f.execute()).toEqual({ status: 'unavailable' });
    expect(await f.snapshot()).toEqual(f.baseline);
  });
  it.each([
    'sourceAllowed',
    'transitionAllowed',
    'lifecycleAllowed',
    'reviewAllowed',
  ] as const)('denied %s preserves committed history', async (key) => {
    const f = await fixture();
    f.state[key] = false;
    expect((await f.execute()).status).not.toBe('admitted');
    expect(await f.snapshot()).toEqual(f.baseline);
  });
  it.each([0, 1] as const)(
    'missing independent IAM grant %s prevents revision writes',
    async (index) => {
      const f = await fixture();
      await db.source.query(
        'UPDATE iam_authority SET revoked=true WHERE id=$1',
        [f.grantIds[index]],
      );
      expect((await f.execute()).status).not.toBe('admitted');
      expect(await f.snapshot()).toEqual(f.baseline);
    },
  );
  it.each([
    'source-revoked',
    'source-expired',
    'D16',
    'transition',
    'lifecycle',
    'grant-expired',
    'caught-sql',
    'caught-review-sql',
  ] as const)(
    'final authorization rolls back all actual staged writes on %s',
    async (mode) => {
      const f = await fixture();
      let finalReview = false;
      let policyChecksBeforeFinal = 0;
      const originalReview = f.options.admission!.recheck;
      if (mode === 'caught-review-sql')
        f.options.admission!.recheck = async (review, tx) => {
          if (finalReview) {
            await f.breakSql(tx);
            return true;
          }
          return originalReview(review, tx);
        };
      if (mode === 'source-expired') f.state.sourceExpiry = 3000;
      const grantBefore = await db.source.query(
        'SELECT * FROM iam_authority WHERE id=$1',
        [f.grantIds[0]],
      );
      f.beforeFinal(async (tx) => {
        await f.assertStaged(tx);
        if (mode === 'source-revoked') f.state.sourceValid = false;
        if (mode === 'source-expired') await f.expireSource(tx);
        if (mode === 'D16') f.state.reviewValid = false;
        policyChecksBeforeFinal = f.policyChecks.length;
        if (mode === 'transition') f.state.transitionValid = false;
        if (mode === 'lifecycle') f.state.lifecycleValid = false;
        if (mode === 'grant-expired')
          await f.work
            .manager(tx)
            .query(
              'UPDATE iam_authority SET "expiresAt"=clock_timestamp()-interval \'1 second\' WHERE id=$1',
              [f.grantIds[0]],
            );
        if (mode === 'caught-sql') await f.breakSql(tx);
        if (mode === 'caught-review-sql') finalReview = true;
      });
      expect((await f.execute()).status).not.toBe('admitted');
      expect(f.staged()).toBe(true);
      if (mode === 'lifecycle') {
        expect(f.state.transitionValid).toBe(true);
        expect(f.policyChecks.slice(policyChecksBeforeFinal)).toEqual([
          { kind: 'transition', allowed: true },
          { kind: 'lifecycle', allowed: false },
        ]);
      }
      if (mode === 'transition')
        expect(f.policyChecks.slice(policyChecksBeforeFinal)).toEqual([
          { kind: 'transition', allowed: false },
        ]);
      if (mode === 'caught-sql' || mode === 'caught-review-sql')
        expect(f.dbFailure()).toBe(true);
      expect(await f.snapshot()).toEqual(f.baseline);
      expect(
        await db.source.query('SELECT * FROM iam_authority WHERE id=$1', [
          f.grantIds[0],
        ]),
      ).toEqual(grantBefore);
    },
  );
  it.each([
    'claim',
    'village',
    'shared',
    'pointer',
    'stale',
    'collision',
    'substitution',
  ] as const)(
    'rejects invalid %s state without changing committed records',
    async (mode) => {
      const f = await fixture(
        undefined,
        mode === 'pointer' ? { pointer: false } : undefined,
      );
      if (mode === 'claim')
        f.command.claimId = KnowledgeClaimId.from('synthetic:missing');
      if (mode === 'village')
        f.command.villageId = VillageId.from('synthetic:v2');
      if (mode === 'claim' || mode === 'village') {
        // Genuine test-only IAM grants match the requested object; rejection
        // must reach actual storage, not a deliberately mismatched IAM scope.
        for (const id of f.grantIds)
          await db.source.query(
            'UPDATE iam_authority SET scope=$1 WHERE id=$2',
            [
              {
                kind: 'object',
                villageId: f.command.villageId.value,
                objectType: 'knowledge-claim',
                objectId: f.command.claimId.value,
              },
              id,
            ],
          );
      }
      if (mode === 'shared')
        await db.source.query(
          "INSERT INTO knowledge_claim_village VALUES($1,'synthetic:v2')",
          [f.claimId.value],
        );
      if (mode === 'stale') f.command.expectedRevision = 6;
      if (mode === 'collision') {
        const seedWork = new IdentityUnitOfWork(db.source);
        await seedWork.run((tx) =>
          new TypeOrmKnowledgeRepository(seedWork).insertRevision(
            {
              revision: KnowledgeRevision.create({
                claimId: f.claimId,
                meaningRevision: 8,
                statement: KnowledgeStatement.from('Synthetic collision'),
              }),
              editorPrincipalId: SYNTHETIC_AUTHOR,
              reason: 'Fixture',
            },
            tx,
          ),
        );
      }
      if (mode === 'substitution') f.state.substitute = true;
      const before = await f.snapshot();
      expect((await f.execute()).status).not.toBe('admitted');
      expect(await f.snapshot()).toEqual(before);
      if (mode === 'claim' || mode === 'village') {
        expect(
          f.queries.some((q) => q.sql.includes('FROM information_source')),
        ).toBe(true);
        expect(
          f.queries.some(
            (q) =>
              q.sql ===
                'SELECT id FROM knowledge_claim WHERE id=$1 FOR UPDATE' &&
              q.parameters?.[0] === f.command.claimId.value,
          ),
        ).toBe(true);
        if (mode === 'village')
          expect(
            f.queries.some(
              (q) =>
                q.sql ===
                'SELECT village_id FROM knowledge_claim_village WHERE claim_id=$1',
            ),
          ).toBe(true);
        expect(
          f.queries.some((q) =>
            q.sql.startsWith(
              'SELECT meaning_revision FROM knowledge_current_meaning',
            ),
          ),
        ).toBe(false);
      }
    },
  );
  it.each([
    'KnowledgeMeaningRevised',
    'KnowledgeCitationEvidenceAppended',
  ] as const)(
    'actual required %s Audit SQL failure rolls back revision head event and pointer',
    async (action) => {
      const f = await fixture(),
        name = `writer_deny_${randomUUID().replaceAll('-', '')}`;
      await db.source.query(
        `CREATE FUNCTION ${name}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.claim_id='${f.claimId.value}' AND NEW.action='${action}' THEN RAISE EXCEPTION 'Synthetic required Audit rejection' USING ERRCODE='P0001', CONSTRAINT=TG_NAME; END IF; RETURN NEW; END $$; CREATE TRIGGER ${name} BEFORE INSERT ON knowledge_d11_audit_event FOR EACH ROW EXECUTE FUNCTION ${name}()`,
      );
      let finalAuthorizationReached = false;
      f.beforeFinal(async () => {
        finalAuthorizationReached = true;
      });
      try {
        expect((await f.execute()).status).not.toBe('admitted');
        const attempts = f.queries.filter(
          (q) =>
            q.sql.includes('INSERT INTO knowledge_d11_audit_event') &&
            (q.sql.includes(action) || q.parameters?.includes(action)),
        );
        expect(attempts).toHaveLength(1);
        expect(attempts[0].parameters).toContain(f.claimId.value);
        expect(attempts[0].error).toBeInstanceOf(QueryFailedError);
        expect(
          (attempts[0].error as QueryFailedError).driverError,
        ).toMatchObject({
          code: 'P0001',
          constraint: name,
          message: 'Synthetic required Audit rejection',
        });
        expect(finalAuthorizationReached).toBe(false);
        expect(await f.snapshot()).toEqual(f.baseline);
      } finally {
        await db.source.query(
          `DROP TRIGGER ${name} ON knowledge_d11_audit_event; DROP FUNCTION ${name}()`,
        );
      }
    },
  );
  it('deferred stream inconsistency rejects before final authority and rolls back staged typed Audits', async () => {
    const f = await fixture();
    let finalAuthorizationReached = false;
    f.beforeFinal(async () => {
      finalAuthorizationReached = true;
    });
    let injected = false;
    f.afterBusiness(async (tx) => {
      await f.assertStaged(tx);
      await f.work
        .manager(tx)
        .query(
          'UPDATE knowledge_citation_head SET evidence_version=3 WHERE claim_id=$1',
          [f.claimId.value],
        );
      injected = true;
    });
    expect((await f.execute()).status).not.toBe('admitted');
    expect(injected).toBe(true);
    const errors = f.queries.filter(
      (q) => q.sql === 'SET CONSTRAINTS ALL IMMEDIATE' && q.error,
    );
    const assertDeferredRejection = (
      observed: typeof errors,
      reached: boolean,
    ) => {
      assert.equal(reached, false, 'Final authorization must not run');
      assert.equal(
        observed.length,
        1,
        'Expected actual deferred-check SQL failure',
      );
      assert(observed[0].error instanceof QueryFailedError);
      const error = observed[0].error.driverError;
      assert.equal(error.code, 'P0001');
      assert.equal(error.message, 'inconsistent citation stream');
      assert.match(error.where, /knowledge_citation_check_stream/);
    };
    assertDeferredRejection(errors, finalAuthorizationReached);
    // Oracle mutations, NOT disabled constraints: absent errors or a reached
    // final phase must make this regression fail even with a sanitized result.
    expect(() => assertDeferredRejection([], false)).toThrow();
    expect(() => assertDeferredRejection(errors, true)).toThrow();
    expect(await f.snapshot()).toEqual(f.baseline);
  });
  it('replay and stale expected-current do not append a second revision', async () => {
    const f = await fixture();
    expect((await f.execute()).status).toBe('admitted');
    const before = await f.snapshot();
    expect((await f.execute()).status).not.toBe('admitted');
    expect(await f.snapshot()).toEqual(before);
  });
  it('selects the explicit pointer rather than highest retained revision and preserves later retained history', async () => {
    const f = await fixture(undefined, { highest: 99 });
    expect(await f.execute()).toMatchObject({
      status: 'admitted',
      meaningRevision: 8,
    });
    const after = await f.snapshot();
    expect(
      after.revisions.map(
        (r: { meaning_revision: string }) => r.meaning_revision,
      ),
    ).toEqual(['7', '8', '99']);
    expect(after.revisions[2]).toEqual(f.baseline.revisions[1]);
  });
  it('rejects safe-integer revision exhaustion without allocation or retry', async () => {
    const f = await fixture(undefined, { current: Number.MAX_SAFE_INTEGER });
    expect(await f.execute()).toEqual({ status: 'conflict' });
    expect(await f.snapshot()).toEqual(f.baseline);
  });
  it('retains competing historical sources and continues sequential new-revision CAS without resetting the head', async () => {
    const f = await fixture();
    f.command.origins.push({
      sourceId: SourceId.from('synthetic:source/b'),
      locator: 'Synthetic conflicting account',
    });
    f.beforeFinal(async () => {});
    expect((await f.execute()).status).toBe('admitted');
    const after = await f.snapshot();
    expect(after.events[0]).toEqual(f.baseline.events[0]);
    expect(
      after.events
        .slice(1)
        .map(
          (e: {
            meaning_revision: string;
            evidence_version: string;
            source_id: string;
          }) => [e.meaning_revision, e.evidence_version, e.source_id],
        ),
    ).toEqual([
      ['8', '2', 'synthetic:source/a'],
      ['8', '3', 'synthetic:source/b'],
    ]);
    expect(after.audit).toHaveLength(3);
  });
  it('rejects a locked evidence snapshot CAS conflict and rolls back synthetic conflicting stream effects', async () => {
    const f = await fixture();
    const evaluate = f.options.admission!.evaluate;
    let injected = false;
    f.options.admission!.evaluate = async (...args) => {
      const tx = args[4],
        m = f.work.manager(tx);
      await m.query(
        'UPDATE knowledge_citation_head SET evidence_version=2 WHERE claim_id=$1',
        [f.claimId.value],
      );
      await m.query(
        "INSERT INTO knowledge_citation_event(event_id,claim_id,meaning_revision,village_id,source_id,actor_id,evidence_version,reason) VALUES($1,$2,7,'synthetic:v1','synthetic:source/b',$3,2,'Synthetic in-unit competing fixture')",
        [`${f.eventId}:fixture`, f.claimId.value, f.actorId],
      );
      injected = true;
      return evaluate(...args);
    };
    expect((await f.execute()).status).not.toBe('admitted');
    expect(injected).toBe(true);
    expect(await f.snapshot()).toEqual(f.baseline);
  });
  it.each(['retirement-first', 'revision-first'] as const)(
    'serializes %s with actual Retirement persistence and explicit current reentry',
    async (order) => {
      const f = await fixture(),
        retireWork = new IdentityUnitOfWork(db.source);
      const pointer = new TypeOrmKnowledgeCurrentMeaning(retireWork, {
        authorize: async () => true,
        recheck: async () => true,
      });
      const store = new PostgresRetirementStore(f.auth, retireWork, pointer);
      const tokenStore = new IdentityStore(db.source, retireWork),
        token = await new SessionIssuer(tokenStore, () => true).issue(
          f.actorId,
          60000,
        );
      const authenticated = await f.auth.authenticate(`Bearer ${token.token}`);
      if (authenticated.status !== 'authenticated')
        throw new Error('Fixture auth');
      const holder = signal<number>(),
        waiter = signal<number>(),
        release = signal<void>();
      const target = {
        claimId: f.claimId,
        villageId: f.command.villageId,
        meaningRevision: 7,
        lifecycle: 'active' as const,
      };
      // Persistence composition ONLY: synthetic T_C/Audit participation is NOT a
      // production retirement handler, grant, or accepted Retirement Audit provider.
      const retire = () =>
        retireWork.run(async (tx) => {
          const m = retireWork.manager(tx),
            [{ pid }] = await m.query('SELECT pg_backend_pid() pid');
          if (order === 'revision-first') waiter.resolve(pid);
          await store.markRetired(
            target,
            'Synthetic concurrency fixture',
            authenticated.principal,
            tx,
          );
          await m.query(
            'INSERT INTO synthetic_revision_writer_retirement_audit VALUES($1,$2,$3)',
            [
              f.claimId.value,
              f.actorId,
              'SYNTHETIC retirement participant; not production Audit',
            ],
          );
          if (order === 'retirement-first') {
            holder.resolve(pid);
            await bounded(release.promise);
          }
        });
      if (order === 'revision-first')
        f.afterBusiness(async (tx) => {
          await f.assertStaged(tx);
          const [{ pid }] = await f.work
            .manager(tx)
            .query('SELECT pg_backend_pid() pid');
          holder.resolve(pid);
          await bounded(release.promise);
        });
      else
        f.onBegin(async (tx) => {
          const [{ pid }] = await f.work
            .manager(tx)
            .query('SELECT pg_backend_pid() pid');
          waiter.resolve(pid);
        });
      const a = order === 'retirement-first' ? retire() : f.execute();
      void a.catch(() => undefined);
      let b: Promise<unknown> | undefined;
      try {
        const h = await bounded(holder.promise);
        b = order === 'retirement-first' ? f.execute() : retire();
        void b.catch(() => undefined);
        const w = await bounded(waiter.promise);
        let blocked = false;
        const deadline = Date.now() + 3000;
        while (Date.now() < deadline) {
          const [r] = await db.source.query(
            'SELECT $1::int=ANY(pg_blocking_pids($2::int)) blocked',
            [h, w],
          );
          if (r.blocked) {
            blocked = true;
            break;
          }
          await delay(20);
        }
        expect(blocked).toBe(true);
        release.resolve();
        await a;
        if (order === 'retirement-first') {
          expect(await b).not.toHaveProperty('status', 'admitted');
          expect(await f.snapshot()).toEqual(f.baseline);
          expect(
            await db.source.query(
              'SELECT meaning_revision FROM knowledge_retirement WHERE claim_id=$1',
              [f.claimId.value],
            ),
          ).toEqual([{ meaning_revision: '7' }]);
        } else {
          await expect(b).rejects.toThrow();
          expect((await f.snapshot()).revisions).toHaveLength(2);
          expect(
            await db.source.query(
              'SELECT claim_id FROM knowledge_retirement WHERE claim_id=$1',
              [f.claimId.value],
            ),
          ).toEqual([]);
        }
      } finally {
        release.resolve();
        await Promise.allSettled([a, ...(b ? [b] : [])]);
      }
    },
  );
  it('two connections serialize revision writers on the claim with observed blocker PIDs and retain only the winner', async () => {
    const first = await fixture(),
      second = await fixture(first),
      holder = signal<number>(),
      waiter = signal<number>(),
      release = signal<void>();
    first.afterBusiness(async (tx) => {
      await first.assertStaged(tx);
      const [{ pid }] = await first.work
        .manager(tx)
        .query('SELECT pg_backend_pid() pid');
      holder.resolve(pid);
      await bounded(release.promise);
    });
    second.onBegin(async (tx) => {
      const [{ pid }] = await second.work
        .manager(tx)
        .query('SELECT pg_backend_pid() pid');
      waiter.resolve(pid);
    });
    const a = first.execute();
    void a.catch(() => undefined);
    let b: ReturnType<typeof second.execute> | undefined;
    try {
      const h = await bounded(holder.promise);
      b = second.execute();
      const w = await bounded(waiter.promise);
      expect(w).not.toBe(h);
      let blocked = false;
      const deadline = Date.now() + 3000;
      while (Date.now() < deadline) {
        const [r] = await db.source.query(
          'SELECT $1::int=ANY(pg_blocking_pids($2::int)) blocked',
          [h, w],
        );
        if (r.blocked) {
          blocked = true;
          break;
        }
        await delay(20);
      }
      expect(blocked).toBe(true);
      release.resolve();
      expect((await a).status).toBe('admitted');
      expect((await b).status).not.toBe('admitted');
      const final = await first.snapshot();
      expect(final.revisions).toHaveLength(2);
      expect(final.events).toHaveLength(2);
      expect(final.audit).toHaveLength(2);
    } finally {
      release.resolve();
      await Promise.allSettled([a, ...(b ? [b] : [])]);
    }
  });
});
