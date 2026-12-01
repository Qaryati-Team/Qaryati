/** Real merged creation composition and typed D11 persistence. D16, Source-use
 * and Village eligibility below are SYNTHETIC TEST PROVIDERS, not authority. */
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { QueryFailedError } from 'typeorm';
import type { NestExpressApplication } from '@nestjs/platform-express';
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
import { KnowledgeClaimId } from '../src/modules/knowledge/domain';
import {
  createKnowledgeCreationIntegration,
  KnowledgeCreationIntegrationOptions,
} from '../src/modules/knowledge/infrastructure/knowledge-creation-integration';
import { PostgresKnowledgeD11Audit } from '../src/modules/audit/infrastructure/postgres-knowledge-d11-audit';
import { KnowledgeD11Audit1795830000000 } from '../src/modules/audit/infrastructure/knowledge-d11-audit.migration';
import {
  CitationProductionDatabase,
  citationDatabaseEnabled,
} from './support/citation-production-database';
import { SYNTHETIC_AUTHOR } from './support/knowledge-production-database';
import { authority } from './support/identity-fixture';
import { decisionFixture } from './support/citation-security-database';
import {
  knowledgeCreateApp,
  knowledgeCreateBody,
} from './support/knowledge-create-http';

jest.setTimeout(15000);

function barrier() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
async function bounded<T>(promise: Promise<T>) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('Synthetic HTTP barrier timeout')),
          5000,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

(citationDatabaseEnabled(process.env) ? describe : describe.skip)(
  'Knowledge creation HTTP on actual isolated PostgreSQL',
  () => {
    let db: CitationProductionDatabase, app: NestExpressApplication | undefined;
    beforeEach(async () => {
      db = new CitationProductionDatabase(process.env);
      db.source.setOptions({
        entities: [...(db.source.options.entities as []), ...IDENTITY_ENTITIES],
      });
      await db.start();
      expect(
        await db.source.query(
          "SELECT current_database() db,current_user role,(rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls OR has_schema_privilege('public','CREATE')) elevated FROM pg_roles WHERE rolname=current_user",
        ),
      ).toEqual([
        {
          db: 'qaryati_src02_test',
          role: 'qaryati_test_user',
          elevated: false,
        },
      ]);
      await db.seed();
      await db.source.transaction(async (manager) => {
        await new KnowledgeD11Audit1795830000000().up(manager.queryRunner!);
      });
    }, 30000);
    afterEach(async () => {
      try {
        await app?.close();
        app = undefined;
      } finally {
        if (db) await db.close();
      }
    });
    async function fixture(mode = 'success') {
      const claim = KnowledgeClaimId.from('synthetic:http:' + randomUUID()),
        grantIds: string[] = [];
      let stagedAtFinal = false,
        sqlError = false,
        reviewValid = true,
        auditReached = false;
      class Owner extends IdentityUnitOfWork {
        run<T>(callback: (tx: TransactionContext) => Promise<T>): Promise<T> {
          return super.run(async (tx) => {
            this.registerAuthorization(tx, async () => {
              if (mode === 'final-admission') {
                const [row] = await this.manager(tx).query(
                  'SELECT count(*)::int n FROM knowledge_d11_audit_event WHERE claim_id=$1',
                  [claim.value],
                );
                stagedAtFinal = row.n === 3;
                reviewValid = false;
              }
            });
            this.register(tx, async () => {
              if (mode === 'expiry') {
                const [row] = await this.manager(tx).query(
                  'SELECT count(*)::int n FROM knowledge_d11_audit_event WHERE claim_id=$1',
                  [claim.value],
                );
                stagedAtFinal = row.n === 3;
                await this.manager(tx).query(
                  'UPDATE iam_authority SET "expiresAt"=clock_timestamp()-interval \'1 second\' WHERE id=$1',
                  [grantIds[0]],
                );
              }
            });
            return callback(tx);
          });
        }
      }
      const work = new Owner(db.source),
        store = new IdentityStore(db.source, work),
        auth = new AuthenticationService(store),
        policy = new PolicyDecision(auth, store, work);
      const session = await new SessionIssuer(store, () => true).issue(
        SYNTHETIC_AUTHOR,
        60000,
      );
      for (const [index, request] of [
        {
          operation: 'Maintain Historical Knowledge',
          permission: 'W',
          informationType: 'Historical Knowledge',
          scope: { kind: 'village', villageId: 'synthetic:v1' },
        },
        {
          operation: 'Maintain Source Attribution',
          permission: 'W',
          informationType: 'Source Attribution',
          scope: {
            kind: 'object',
            villageId: 'synthetic:v1',
            objectType: 'knowledge-claim',
            objectId: claim.value,
          },
        },
      ].entries()) {
        const grant = authority(request as Parameters<typeof authority>[0]),
          id = randomUUID();
        grantIds.push(id);
        await db.source.getRepository(AuthorityEntity).insert({
          ...grant,
          id,
          principalId: SYNTHETIC_AUTHOR,
          validFrom: new Date(grant.validFrom),
          expiresAt: new Date(grant.expiresAt),
          revoked:
            (mode === 'knowledge' && index === 0) ||
            (mode === 'attribution' && index === 1),
        });
      }
      const decisions = decisionFixture();
      if (mode === 'source-use') decisions.state.allowed = false;
      const realAudit = new PostgresKnowledgeD11Audit(auth, work),
        managers = new Set<unknown>(),
        physical = new Set<string>();
      const participant = {
        manager: (tx: TransactionContext) => work.manager(tx),
      };
      const observe = async (tx: TransactionContext) => {
        const manager = work.manager(tx),
          [id] = await manager.query(
            'SELECT pg_backend_pid() pid,txid_current()::text xid',
          );
        managers.add(manager);
        physical.add(id.pid + ':' + id.xid);
      };
      const application = {
        create: async (
          command: Parameters<
            ReturnType<typeof createKnowledgeCreationIntegration>['create']
          >[0],
          context: Parameters<
            ReturnType<typeof createKnowledgeCreationIntegration>['create']
          >[1],
        ) => {
          const principal = await auth.resolve(context);
          if (principal.status !== 'resolved')
            return { status: 'denied' as const };
          const options: KnowledgeCreationIntegrationOptions = {
            work,
            authentication: auth,
            policy,
            claimIds: { next: () => claim },
            eventIds: { next: () => randomUUID() },
            admission: {
              ...participant,
              evaluate: async (_target, _next, _previous, _citations, tx) => {
                if (mode === 'admission') return { status: 'inadequate' };
                const review = Object.freeze({});
                // Test-only D16 authority supplies its original commit-critical
                // recheck. The merged host cannot invent a real evaluator.
                work.registerAuthorization(tx, async () => {
                  if (!reviewValid) {
                    work.deny(tx);
                    throw new Error('Synthetic final D16 denial');
                  }
                });
                return { status: 'sufficient', review };
              },
              recheck: async () => mode !== 'admission' && reviewValid,
            },
            villageEligibility: { ...participant, permits: async () => true },
            sourceUse: { ...participant, ...decisions.provider },
            knowledgeAudit:
              mode === 'missing-audit'
                ? undefined
                : {
                    ...participant,
                    append: async (...args) => {
                      const tx = args[4];
                      await observe(tx);
                      await realAudit.append(...args);
                      auditReached = true;
                      if (mode === 'audit') throw new Error('PRIVATE AUDIT');
                      if (mode === 'sql') {
                        try {
                          await work.manager(tx).query('SELECT 1/0');
                        } catch (error) {
                          sqlError =
                            error instanceof QueryFailedError &&
                            error.driverError.code === '22012';
                        }
                      }
                    },
                  },
            citationAudit: {
              ...participant,
              appendKnowledge: async (target, event, tx) => {
                await observe(tx);
                realAudit.bindCitationActor(tx, principal.principal);
                await realAudit.appendKnowledge(target, event, tx);
              },
              appendPopulation: async () => {
                throw new Error('Unsupported target');
              },
            },
          };
          return createKnowledgeCreationIntegration(options).create(
            command,
            context,
          );
        },
      };
      app = await knowledgeCreateApp(application, auth);
      const snapshot = async () => {
        const [row] = await db.source.query(
          `SELECT
       (SELECT count(*)::int FROM knowledge_claim WHERE id=$1) claims,
       (SELECT count(*)::int FROM knowledge_revision WHERE claim_id=$1) revisions,
       (SELECT count(*)::int FROM knowledge_claim_village WHERE claim_id=$1) villages,
       (SELECT count(*)::int FROM knowledge_citation_event WHERE claim_id=$1) events,
       (SELECT count(*)::int FROM knowledge_citation_head WHERE claim_id=$1) heads,
       (SELECT count(*)::int FROM knowledge_d11_audit_event WHERE claim_id=$1) audit`,
          [claim.value],
        );
        return row;
      };
      const send = () =>
        request(app!.getHttpServer())
          .post(
            '/api/v1/villages/' +
              (mode === 'village' ? 'synthetic:v2' : 'synthetic:v1') +
              '/knowledge-claims',
          )
          .auth(session.token, { type: 'bearer' })
          .send(knowledgeCreateBody());
      return {
        claim,
        send,
        snapshot,
        grantIds,
        managers,
        physical,
        decisions,
        staged: () => stagedAtFinal,
        sqlError: () => sqlError,
        auditReached: () => auditReached,
      };
    }
    it('commits native claim revision Village initial Citations head and real typed Audits through HTTP', async () => {
      const f = await fixture();
      const r = await f.send().expect(201);
      expect(r.body).toEqual({ claimId: f.claim.value, meaningRevision: 1 });
      expect(r.headers['cache-control']).toBe('no-store');
      expect(await f.snapshot()).toEqual({
        claims: 1,
        revisions: 1,
        villages: 1,
        events: 2,
        heads: 1,
        audit: 3,
      });
      expect(
        await db.source.query(
          'SELECT meaning_revision,source_id,actor_id FROM knowledge_citation_event WHERE claim_id=$1 ORDER BY source_id',
          [f.claim.value],
        ),
      ).toEqual(
        ['a', 'b'].map((x) => ({
          meaning_revision: '1',
          source_id: 'synthetic:source/' + x,
          actor_id: SYNTHETIC_AUTHOR,
        })),
      );
      expect(
        await db.source.query(
          'SELECT evidence_version FROM knowledge_citation_head WHERE claim_id=$1',
          [f.claim.value],
        ),
      ).toEqual([{ evidence_version: '2' }]);
      expect(
        await db.source.query(
          'SELECT action FROM knowledge_d11_audit_event WHERE claim_id=$1 ORDER BY action',
          [f.claim.value],
        ),
      ).toEqual([
        { action: 'KnowledgeCitationEvidenceAppended' },
        { action: 'KnowledgeCitationEvidenceAppended' },
        { action: 'KnowledgeClaimCreated' },
      ]);
      expect(f.managers.size).toBe(1);
      expect(f.physical.size).toBe(1);
      expect(JSON.stringify(r.body)).not.toMatch(
        /PRIVATE|actor|locator|evidenceVersion/,
      );
    });
    it.each([
      'knowledge',
      'attribution',
      'village',
      'source-use',
      'admission',
      'missing-audit',
      'audit',
      'sql',
      'expiry',
      'final-admission',
    ] as const)(
      'rejects %s without any partial HTTP creation',
      async (mode) => {
        const f = await fixture(mode);
        const grantBefore = await db.source.query(
          'SELECT * FROM iam_authority WHERE id=$1',
          [f.grantIds[0]],
        );
        const r = await f.send();
        expect(r.status).toBe(
          ['knowledge', 'village', 'admission'].includes(mode) ? 403 : 503,
        );
        expect(r.body).not.toHaveProperty('claimId');
        expect(r.headers['cache-control']).toBe('no-store');
        expect(JSON.stringify(r.body)).not.toMatch(
          /PRIVATE|source_id|knowledge_revision/,
        );
        expect(await f.snapshot()).toEqual({
          claims: 0,
          revisions: 0,
          villages: 0,
          events: 0,
          heads: 0,
          audit: 0,
        });
        if (mode === 'expiry') {
          expect(f.staged()).toBe(true);
          expect(
            await db.source.query('SELECT * FROM iam_authority WHERE id=$1', [
              f.grantIds[0],
            ]),
          ).toEqual(grantBefore);
        }
        if (mode === 'sql') expect(f.sqlError()).toBe(true);
        if (mode === 'final-admission') expect(f.staged()).toBe(true);
        if (mode === 'audit' || mode === 'sql')
          expect(f.auditReached()).toBe(true);
        if (mode === 'source-use')
          expect(f.decisions.evaluate).toHaveBeenCalled();
      },
    );
    it('withholds the HTTP success receipt until actual PostgreSQL commit completes', async () => {
      const f = await fixture(),
        entered = barrier(),
        release = barrier(),
        original = db.source.driver.createQueryRunner.bind(db.source.driver);
      let settled = false,
        blocked = false;
      const spy = jest.spyOn(db.source.driver, 'createQueryRunner');
      spy.mockImplementation((kind) => {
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
      const pending = f.send().then((r) => {
        settled = true;
        return r;
      });
      void pending.catch(() => undefined);
      try {
        await bounded(entered.promise);
        expect(settled).toBe(false);
        expect(await f.snapshot()).toEqual({
          claims: 0,
          revisions: 0,
          villages: 0,
          events: 0,
          heads: 0,
          audit: 0,
        });
      } finally {
        release.resolve();
        spy.mockRestore();
      }
      const r = await bounded(pending);
      expect(r.status).toBe(201);
      expect((await f.snapshot()).claims).toBe(1);
    });
  },
);
