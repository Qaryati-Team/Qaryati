import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../src/common/application/security-context';
import { DATABASE_MIGRATIONS } from '../src/database/database-options';
import { KnowledgeRetirementD11Audit1795930000000 } from '../src/modules/audit/infrastructure/knowledge-retirement-d11-audit.migration';
import { PostgresKnowledgeRetirementD11Audit } from '../src/modules/audit/infrastructure/postgres-knowledge-retirement-d11-audit';
import {
  AuthenticationService,
  SessionIssuer,
} from '../src/modules/identity/application/authentication';
import { IDENTITY_ENTITIES } from '../src/modules/identity/infrastructure/entities';
import { IdentityStore } from '../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import { KnowledgeClaimId } from '../src/modules/knowledge/domain';
import { KnowledgeStorage1795160000000 } from '../src/modules/knowledge/infrastructure/persistence/knowledge.migration';
import { TypeOrmKnowledgeCurrentMeaning } from '../src/modules/knowledge/infrastructure/persistence/typeorm-current-meaning';
import { KnowledgeCurrentMeaning1795700000000 } from '../src/modules/knowledge/infrastructure/persistence/current-meaning.migration';
import { KnowledgeCurrentMeaningEntity } from '../src/modules/knowledge/infrastructure/persistence/current-meaning.entity';
import { IAM_SHARED_LOCK } from '../src/modules/identity/infrastructure/identity-store';
import { RetirementPersistenceError } from '../src/modules/retirement/infrastructure/persistence/postgres-retirement-store';
import {
  KnowledgeRetirement1795530000000,
  KnowledgeRetirementEntity,
  PostgresRetirementStore,
} from '../src/modules/retirement/infrastructure/persistence';
import { VillageId } from '../src/modules/village/domain';

const integration =
  process.env.IDENTITY_TEST_ALLOW_SCHEMA === 'true' ? describe : describe.skip;

/** Bounded waits prevent a broken competing writer from hanging CI. */
async function bounded<T>(promise: Promise<T>, ms = 4500): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('Retirement race barrier timeout')),
          ms,
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((fulfill) => {
    resolve = fulfill;
  });
  return { promise, resolve };
}

integration(
  'Controlled Knowledge retirement in isolated real PostgreSQL',
  () => {
    const schema = `retirement_test_${randomUUID().replaceAll('-', '')}`;
    const village = VillageId.from(
      `synthetic:retirement:village:${randomUUID()}`,
    );
    const actorId = randomUUID();
    const authorId = randomUUID();
    let admin: DataSource;
    let source: DataSource;
    let work: IdentityUnitOfWork;
    let auth: AuthenticationService;
    let store: PostgresRetirementStore;
    let audit: PostgresKnowledgeRetirementD11Audit;
    let principal: TrustedPrincipal;
    let claim: KnowledgeClaimId;

    const settings = () => ({
      type: 'postgres' as const,
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT ?? 5432),
      username: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      logging: false as const,
      synchronize: false,
      migrationsRun: false,
      connectTimeoutMS: 3000,
    });

    beforeAll(async () => {
      if (
        !/^[a-z0-9_]+_test$/.test(process.env.DB_NAME ?? '') ||
        !['127.0.0.1', 'localhost'].includes(process.env.DB_HOST ?? '') ||
        !process.env.DB_USER ||
        !process.env.DB_PASSWORD
      ) {
        throw new Error(
          'Retirement tests require loopback isolated _test PostgreSQL.',
        );
      }
      admin = await new DataSource(settings()).initialize();
      await admin.query(`CREATE SCHEMA "${schema}"`);
      source = await new DataSource({
        ...settings(),
        schema,
        entities: [
          ...IDENTITY_ENTITIES,
          KnowledgeRetirementEntity,
          KnowledgeCurrentMeaningEntity,
        ],
        migrations: [
          ...DATABASE_MIGRATIONS,
          KnowledgeStorage1795160000000,
          KnowledgeRetirement1795530000000,
          KnowledgeCurrentMeaning1795700000000,
          KnowledgeRetirementD11Audit1795930000000,
        ],
        extra: {
          options: `-c search_path=${schema}`,
          max: 6,
          statement_timeout: 5000,
        },
      }).initialize();
      expect(await source.runMigrations()).toHaveLength(
        DATABASE_MIGRATIONS.length + 4,
      );
      expect(await source.runMigrations()).toHaveLength(0);
      work = new IdentityUnitOfWork(source);

      await work.run(async (tx) => {
        const m = work.manager(tx);
        await m.query(
          "INSERT INTO iam_principal(id,kind,disabled) VALUES($1,'human',false),($2,'human',false)",
          [authorId, actorId],
        );
        await m.query(
          "INSERT INTO village(id,identity_status) VALUES($1,'resolved')",
          [village.value],
        );
        await m.query(
          "INSERT INTO village_name(village_id,name_ordinal,name_text) VALUES($1,0,'Synthetic retirement Village')",
          [village.value],
        );
        await m.query(
          "INSERT INTO village_name_role(village_id,name_ordinal,role_code) VALUES($1,0,'current-common')",
          [village.value],
        );
        await m.query(
          "INSERT INTO village_identity_fact(village_id,fact_ordinal,kind,description) VALUES($1,0,'place','Synthetic place')",
          [village.value],
        );
        await m.query(
          "INSERT INTO village_administrative_affiliation(village_id,knowledge_state) VALUES($1,'unknown')",
          [village.value],
        );
        await m.query(
          "INSERT INTO village_geographic_proximity(village_id,knowledge_state) VALUES($1,'unknown')",
          [village.value],
        );
      });
      const identity = new IdentityStore(source, work);
      auth = new AuthenticationService(identity);
      audit = new PostgresKnowledgeRetirementD11Audit(auth, work);
      const session = await new SessionIssuer(identity, () => true).issue(
        actorId,
        300000,
      );
      const result = await auth.authenticate(`Bearer ${session.token}`);
      if (result.status !== 'authenticated') {
        throw new Error('Synthetic test session unavailable.');
      }
      principal = result.principal;
      // Explicit synthetic test-only selector, not a production authority.
      store = new PostgresRetirementStore(auth, work, {
        resolveLocked: async () => ({
          status: 'current' as const,
          meaningRevision: 1,
        }),
      });
    }, 30000);

    beforeEach(async () => {
      claim = KnowledgeClaimId.from(
        `synthetic:retirement:claim:${randomUUID()}`,
      );
      await work.run(async (tx) => {
        const m = work.manager(tx);
        await m.query(
          'INSERT INTO knowledge_claim(id,author_principal_id) VALUES($1,$2)',
          [claim.value, authorId],
        );
        await m.query(
          'INSERT INTO knowledge_claim_village(claim_id,village_id) VALUES($1,$2)',
          [claim.value, village.value],
        );
        await m.query(
          "INSERT INTO knowledge_revision(claim_id,meaning_revision,statement,editor_principal_id,reason) VALUES($1,1,'Synthetic historical statement',$2,'Synthetic first revision')",
          [claim.value, authorId],
        );
      });
    });

    afterAll(async () => {
      if (source?.isInitialized) await source.destroy();
      if (admin?.isInitialized) {
        if (!/^retirement_test_[a-f0-9]{32}$/.test(schema))
          throw new Error('Unsafe retirement test schema name.');
        await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
        await admin.destroy();
      }
    });

    const rows = () =>
      source.query(
        'SELECT claim_id,village_id,meaning_revision,retired_by,reason,retired_at FROM knowledge_retirement WHERE claim_id=$1',
        [claim.value],
      );

    const retire = (reason = 'Synthetic controlled withdrawal') =>
      work.run(async (tx) => {
        const loaded = await store.loadLocked(village, claim, tx);
        if (loaded.status !== 'current')
          throw new Error('Expected synthetic claim.');
        await store.markRetired(loaded.target, reason, principal, tx);
      });

    it('applies the additive real migration and refuses destructive reversal', async () => {
      expect(source.options.synchronize).toBe(false);
      expect(source.options.migrationsRun).toBe(false);
      expect(await source.runMigrations()).toHaveLength(0);
      // The merged CurrentMeaning migration is later than Retirement;
      // exercise the exact protected retirement migration, not whichever
      // schema TypeORM considers the latest migration after reconciliation.
      await expect(
        new KnowledgeRetirement1795530000000().down(),
      ).rejects.toThrow('Retirement history cannot be removed');
      expect(await source.runMigrations()).toHaveLength(0);
      expect(
        await source.query(
          'SELECT count(*) FROM knowledge_revision WHERE claim_id=$1',
          [claim.value],
        ),
      ).toEqual([{ count: '1' }]);
    });

    it('refuses a retained target when current-meaning authority is absent', async () => {
      const identity = new IdentityStore(source, work);
      const noAuthority = new PostgresRetirementStore(
        new AuthenticationService(identity),
        work,
      );
      await expect(
        work.run((tx) => noAuthority.loadLocked(village, claim, tx)),
      ).rejects.toThrow(
        'Protected Knowledge retirement persistence unavailable.',
      );
      expect(await rows()).toHaveLength(0);
    });

    it('never treats an out-of-order highest stored revision as current', async () => {
      await work.run(async (tx) => {
        await work.manager(tx).query(
          `INSERT INTO knowledge_revision
            (claim_id, meaning_revision, statement, editor_principal_id, reason)
           VALUES ($1, 9, $2, $3, $4)`,
          [
            claim.value,
            'Synthetic revision nine',
            authorId,
            'Out-of-order fixture',
          ],
        );
      });
      await work.run(async (tx) => {
        const loaded = await store.loadLocked(village, claim, tx);
        expect(loaded.status).toBe('current');
        if (loaded.status !== 'current')
          throw new Error('No selected meaning.');
        expect(loaded.target.meaningRevision).toBe(1);
        await store.markRetired(
          loaded.target,
          'Synthetic current-one retirement',
          principal,
          tx,
        );
      });
      expect(await rows()).toHaveLength(1);
      expect((await rows())[0]).toMatchObject({
        meaning_revision: '1',
        reason: 'Synthetic current-one retirement',
      });
    });

    it('records exact claim/Village/revision, trusted actor and database timestamp', async () => {
      const start = Date.now();
      await retire();
      expect(await rows()).toHaveLength(1);
      expect((await rows())[0]).toMatchObject({
        claim_id: claim.value,
        village_id: village.value,
        meaning_revision: '1',
        retired_by: actorId,
        reason: 'Synthetic controlled withdrawal',
      });
      expect(
        new Date((await rows())[0].retired_at).getTime(),
      ).toBeGreaterThanOrEqual(start - 2000);
      expect(
        await source.query(
          'SELECT statement,editor_principal_id FROM knowledge_revision WHERE claim_id=$1',
          [claim.value],
        ),
      ).toEqual([
        {
          statement: 'Synthetic historical statement',
          editor_principal_id: authorId,
        },
      ]);
    });

    it('persists one real typed KnowledgeRetired event in the same transaction', async () => {
      await work.run(async (tx) => {
        const loaded = await store.loadLocked(village, claim, tx);
        if (loaded.status !== 'current') throw new Error('Missing claim.');
        const reason = 'Synthetic required retirement D11';
        await store.markRetired(loaded.target, reason, principal, tx);
        await audit.append(loaded.target, reason, principal, tx);
      });
      expect(await rows()).toHaveLength(1);
      expect(
        await source.query(
          `SELECT action, retired_claim_id, village_id, meaning_revision,
               actor_id, reason, occurred_at
             FROM knowledge_retirement_d11_audit_event WHERE retired_claim_id=$1`,
          [claim.value],
        ),
      ).toMatchObject([
        {
          action: 'KnowledgeRetired',
          retired_claim_id: claim.value,
          village_id: village.value,
          meaning_revision: '1',
          actor_id: actorId,
          reason: 'Synthetic required retirement D11',
          occurred_at: expect.any(Date),
        },
      ]);
      expect(
        await source.query(
          'SELECT count(*) FROM knowledge_revision WHERE claim_id=$1',
          [claim.value],
        ),
      ).toEqual([{ count: '1' }]);
    });

    it.each(['wrong actor', 'wrong reason', 'duplicate append'] as const)(
      'rolls back caught real KnowledgeRetired D11 %s denial and the retirement row',
      async (kind) => {
        await expect(
          work.run(async (tx) => {
            const loaded = await store.loadLocked(village, claim, tx);
            if (loaded.status !== 'current') throw new Error('Missing claim.');
            const reason = 'Synthetic atomic retirement';
            await store.markRetired(loaded.target, reason, principal, tx);
            if (kind === 'duplicate append')
              await audit.append(loaded.target, reason, principal, tx);
            try {
              await audit.append(
                loaded.target,
                kind === 'wrong reason' ? 'Forged different reason' : reason,
                kind === 'wrong actor'
                  ? (Object.freeze({}) as TrustedPrincipal)
                  : principal,
                tx,
              );
            } catch {
              // Required Audit failure must poison the owning transaction.
            }
          }),
        ).rejects.toThrow();
        expect(await rows()).toEqual([]);
        expect(
          await source.query(
            'SELECT id FROM knowledge_retirement_d11_audit_event WHERE retired_claim_id=$1',
            [claim.value],
          ),
        ).toEqual([]);
      },
    );

    it.each(['actor', 'reason', 'village', 'revision'] as const)(
      'rejects direct SQL D11 %s substitution and rolls back retirement',
      async (field) => {
        const reason = 'Synthetic direct SQL retirement';
        let caughtInsertError: unknown;
        await expect(
          work.run(async (tx) => {
            const loaded = await store.loadLocked(village, claim, tx);
            if (loaded.status !== 'current') throw new Error('Missing claim.');
            await store.markRetired(loaded.target, reason, principal, tx);
            expect(
              await work.manager(tx).query(
                `SELECT claim_id, village_id, meaning_revision::text AS meaning_revision,
                        retired_by, reason
                   FROM knowledge_retirement WHERE claim_id=$1`,
                [claim.value],
              ),
            ).toEqual([
              {
                claim_id: claim.value,
                village_id: village.value,
                meaning_revision: '1',
                retired_by: actorId,
                reason,
              },
            ]);
            const values = {
              villageId:
                field === 'village' ? 'synthetic:foreign' : village.value,
              revision: field === 'revision' ? 2 : 1,
              actor: field === 'actor' ? authorId : actorId,
              reason: field === 'reason' ? 'Forged Audit reason' : reason,
            };
            try {
              await work.manager(tx).query(
                `INSERT INTO knowledge_retirement_d11_audit_event
                   (id, action, retired_claim_id, village_id,
                    meaning_revision, actor_id, reason)
                 VALUES ($1, 'KnowledgeRetired', $2, $3, $4, $5, $6)`,
                [
                  randomUUID(),
                  claim.value,
                  values.villageId,
                  values.revision,
                  values.actor,
                  values.reason,
                ],
              );
            } catch (error) {
              // Capture instead of swallowing: assertions below must prove
              // the exact SQL trigger denial and final aborted owner unit.
              caughtInsertError = error;
            }
          }),
        ).rejects.toMatchObject({ driverError: { code: '25P02' } });
        expect(caughtInsertError).toMatchObject({
          driverError: {
            code: '23503',
            message: 'Knowledge retirement D11 target/provenance mismatch',
          },
        });
        expect(await rows()).toEqual([]);
        expect(
          await source.query(
            'SELECT id FROM knowledge_retirement_d11_audit_event WHERE retired_claim_id=$1',
            [claim.value],
          ),
        ).toEqual([]);
      },
    );

    it.each(['UPDATE', 'DELETE', 'TRUNCATE'] as const)(
      'rejects %s of actual retirement D11 Audit and retains history',
      async (operation) => {
        await work.run(async (tx) => {
          const loaded = await store.loadLocked(village, claim, tx);
          if (loaded.status !== 'current') throw new Error('Missing claim.');
          await store.markRetired(
            loaded.target,
            'Synthetic D11 retention',
            principal,
            tx,
          );
          await audit.append(
            loaded.target,
            'Synthetic D11 retention',
            principal,
            tx,
          );
        });
        const sql =
          operation === 'UPDATE'
            ? "UPDATE knowledge_retirement_d11_audit_event SET reason='tampered'"
            : operation === 'DELETE'
              ? 'DELETE FROM knowledge_retirement_d11_audit_event'
              : 'TRUNCATE knowledge_retirement_d11_audit_event';
        await expect(source.query(sql)).rejects.toMatchObject({
          driverError: { code: '55000' },
        });
        expect(await rows()).toHaveLength(1);
        expect(
          await source.query(
            'SELECT action FROM knowledge_retirement_d11_audit_event WHERE retired_claim_id=$1',
            [claim.value],
          ),
        ).toEqual([{ action: 'KnowledgeRetired' }]);
      },
    );

    it('refuses late Audit append after retirement commit', async () => {
      const reason = 'Synthetic already committed retirement';
      await retire(reason);
      await expect(
        work.run(async (tx) => {
          const loaded = await store.loadLocked(village, claim, tx);
          if (loaded.status !== 'current') throw new Error('Missing claim.');
          await audit.append(loaded.target, reason, principal, tx);
        }),
      ).rejects.toThrow('Required KnowledgeRetired D11 Audit failed.');
      expect(await rows()).toHaveLength(1);
      expect(
        await source.query(
          'SELECT id FROM knowledge_retirement_d11_audit_event WHERE retired_claim_id=$1',
          [claim.value],
        ),
      ).toEqual([]);
    });

    it('rejects direct SQL Audit without persisted retirement', async () => {
      await expect(
        source.query(
          `INSERT INTO knowledge_retirement_d11_audit_event
           (id,action,retired_claim_id,village_id,meaning_revision,actor_id,reason)
           VALUES ($1,'KnowledgeRetired',$2,$3,1,$4,'Forged event')`,
          [randomUUID(), claim.value, village.value, actorId],
        ),
      ).rejects.toMatchObject({ driverError: { code: '23503' } });
      expect(await rows()).toEqual([]);
    });

    it.each(['UPDATE', 'DELETE', 'TRUNCATE'])(
      'rejects %s of immutable retirement evidence',
      async (operation) => {
        await retire();
        const sql =
          operation === 'UPDATE'
            ? "UPDATE knowledge_retirement SET reason='tampered'"
            : operation === 'DELETE'
              ? 'DELETE FROM knowledge_retirement'
              : 'TRUNCATE knowledge_retirement';
        await expect(source.query(sql)).rejects.toMatchObject({
          driverError: { code: operation === 'TRUNCATE' ? '0A000' : '55000' },
        });
        expect(await rows()).toHaveLength(1);
      },
    );

    it('rejects duplicate retirement and returns retired lifecycle when reloaded', async () => {
      await retire();
      await expect(
        work.run(async (tx) => {
          const loaded = await store.loadLocked(village, claim, tx);
          expect(loaded.status).toBe('current');
          if (loaded.status !== 'current')
            throw new Error('Missing synthetic claim.');
          expect(loaded.target.lifecycle).toBe('retired');
          await expect(
            store.markRetired(loaded.target, 'Repeated attempt', principal, tx),
          ).rejects.toThrow(
            'Protected Knowledge retirement persistence unavailable.',
          );
          // The returned error poisons the owning transaction even when caught.
        }),
      ).rejects.toThrow();
      expect(await rows()).toHaveLength(1);
    });

    it('prevents direct new revision INSERT after retirement', async () => {
      await retire();
      await expect(
        source.query(
          "INSERT INTO knowledge_revision(claim_id,meaning_revision,statement,editor_principal_id,reason) VALUES($1,2,'Resurrected statement',$2,'Forbidden revision')",
          [claim.value, authorId],
        ),
      ).rejects.toMatchObject({ driverError: { code: '55000' } });
      expect(
        await source.query(
          'SELECT count(*) FROM knowledge_revision WHERE claim_id=$1',
          [claim.value],
        ),
      ).toEqual([{ count: '1' }]);
    });

    it('requires a current version, matching village and active lifecycle', async () => {
      for (const modify of [
        { meaningRevision: 2 },
        { villageId: VillageId.from('synthetic:absent-village') },
        { lifecycle: 'retired' as const },
      ]) {
        await expect(
          work.run(async (tx) => {
            const loaded = await store.loadLocked(village, claim, tx);
            if (loaded.status !== 'current') throw new Error('Missing claim.');
            await store.markRetired(
              { ...loaded.target, ...modify },
              'Wrong snapshot',
              principal,
              tx,
            );
          }),
        ).rejects.toThrow(
          'Protected Knowledge retirement persistence unavailable.',
        );
      }
      expect(await rows()).toHaveLength(0);
    });

    it('denies forged principal, nonhuman principal and blank reasons', async () => {
      await expect(
        work.run(async (tx) => {
          const loaded = await store.loadLocked(village, claim, tx);
          if (loaded.status !== 'current') throw new Error('Missing.');
          await store.markRetired(
            loaded.target,
            'Forged',
            Object.freeze({}) as TrustedPrincipal,
            tx,
          );
        }),
      ).rejects.toThrow();
      await expect(retire('    ')).rejects.toThrow();
      expect(await rows()).toHaveLength(0);
    });

    it('fails closed on missing associations or forged transaction capability', async () => {
      await work.run(async (tx) => {
        expect(
          await store.loadLocked(
            VillageId.from('synthetic:missing'),
            claim,
            tx,
          ),
        ).toEqual({ status: 'missing' });
      });
      await expect(
        store.loadLocked(village, claim, {} as TransactionContext),
      ).rejects.toThrow(
        'Protected Knowledge retirement persistence unavailable.',
      );
      expect(await rows()).toHaveLength(0);
    });

    it('a required audit failure rolls back staged retirement', async () => {
      await expect(
        work.run(async (tx) => {
          const loaded = await store.loadLocked(village, claim, tx);
          if (loaded.status !== 'current') throw new Error('Missing.');
          await store.markRetired(
            loaded.target,
            'Must include approved D11 event',
            principal,
            tx,
          );
          throw new Error('Synthetic required audit failed');
        }),
      ).rejects.toThrow('Synthetic required audit failed');
      expect(await rows()).toHaveLength(0);
    });

    it('a caught second write failure poisons and rolls back initial retirement', async () => {
      await expect(
        work.run(async (tx) => {
          const loaded = await store.loadLocked(village, claim, tx);
          if (loaded.status !== 'current') throw new Error('Missing.');
          await store.markRetired(
            loaded.target,
            'First valid write',
            principal,
            tx,
          );
          try {
            await store.markRetired(
              loaded.target,
              'Invalid second write',
              principal,
              tx,
            );
          } catch {
            // Owning transaction must remain rollback-only.
          }
        }),
      ).rejects.toThrow();
      expect(await rows()).toHaveLength(0);
    });

    it('enforces FK references to exact revision, association, actor and claim', async () => {
      const id = `synthetic:fake:${randomUUID()}`;
      for (const args of [
        [id, village.value, 1, actorId],
        [claim.value, 'synthetic:missing-village', 1, actorId],
        [claim.value, village.value, 2, actorId],
        [claim.value, village.value, 1, randomUUID()],
      ]) {
        await expect(
          source.query(
            'INSERT INTO knowledge_retirement(claim_id,village_id,meaning_revision,retired_by,reason) VALUES($1,$2,$3,$4,$5)',
            [...args, 'Synthetic invalid FK'],
          ),
        ).rejects.toMatchObject({ driverError: { code: '23503' } });
      }
      expect(await rows()).toHaveLength(0);
    });

    it('revision INSERT first: waiting stale retirement cannot commit', async () => {
      // The candidate is snapshotted before revision 2 exists. The accepted
      // decision changes to revision 2 after the competing INSERT acquires
      // the claim lock; retirement must recheck and reject the stale target.
      const stale = await work.run((tx) =>
        store.loadLocked(village, claim, tx),
      );
      expect(stale.status).toBe('current');
      if (stale.status !== 'current') throw new Error('Missing baseline.');
      expect(stale.target.meaningRevision).toBe(1);
      let chosenRevision = 1;
      const selected = jest.fn(async () => ({
        status: 'current' as const,
        meaningRevision: chosenRevision,
      }));
      const selectedStore = new PostgresRetirementStore(auth, work, {
        resolveLocked: selected,
      });
      const locked = deferred<number>();
      const release = deferred<void>();
      const waiting = deferred<number>();
      const revisionWriter = work.run(async (tx) => {
        const manager = work.manager(tx);
        await manager.query(
          `INSERT INTO knowledge_revision
            (claim_id, meaning_revision, statement, editor_principal_id, reason)
           VALUES ($1, 2, $2, $3, $4)`,
          [
            claim.value,
            'Synthetic concurrent meaning 2',
            authorId,
            'Race fixture',
          ],
        );
        const [{ pid }] = (await manager.query(
          'SELECT pg_backend_pid() AS pid',
        )) as { pid: number }[];
        locked.resolve(pid);
        await release.promise;
      });
      let retirementWriter: Promise<unknown> | undefined;
      try {
        const holderPid = await bounded(locked.promise);
        chosenRevision = 2; // Explicit synthetic accepted decision, not MAX.
        retirementWriter = work.run(async (tx) => {
          const manager = work.manager(tx);
          const [{ pid }] = (await manager.query(
            'SELECT pg_backend_pid() AS pid',
          )) as { pid: number }[];
          waiting.resolve(pid);
          await selectedStore.markRetired(
            stale.target,
            'Stale retirement must fail',
            principal,
            tx,
          );
        });
        const retirementResult = retirementWriter.then(
          () => undefined,
          (error: unknown) => error,
        );
        const waiterPid = await bounded(waiting.promise);
        const deadline = Date.now() + 3000;
        let blocked = false;
        while (Date.now() < deadline) {
          const found: { blocked: boolean }[] = await source.query(
            'SELECT $1::int = ANY(pg_blocking_pids($2::int)) AS blocked',
            [holderPid, waiterPid],
          );
          if (found[0].blocked) {
            blocked = true;
            break;
          }
        }
        expect(blocked).toBe(true);
        release.resolve();
        await bounded(revisionWriter);
        expect(await bounded(retirementResult)).toBeInstanceOf(
          RetirementPersistenceError,
        );
        expect(selected).toHaveBeenCalledTimes(1);
        expect(selected.mock.results[0].value).toBeInstanceOf(Promise);
        expect(await selected.mock.results[0].value).toEqual({
          status: 'current',
          meaningRevision: 2,
        });
        expect(await rows()).toHaveLength(0);
        expect(
          await source.query(
            'SELECT meaning_revision FROM knowledge_revision WHERE claim_id=$1 ORDER BY meaning_revision',
            [claim.value],
          ),
        ).toEqual([{ meaning_revision: '1' }, { meaning_revision: '2' }]);
      } finally {
        release.resolve();
        await bounded(
          Promise.allSettled([
            revisionWriter,
            ...(retirementWriter ? [retirementWriter] : []),
          ]),
        );
      }
    }, 15000);

    it('retirement first: waiting revision INSERT is denied after commit', async () => {
      const locked = deferred<number>();
      const release = deferred<void>();
      const waiting = deferred<number>();
      const retirementWriter = work.run(async (tx) => {
        const loaded = await store.loadLocked(village, claim, tx);
        if (loaded.status !== 'current') throw new Error('Missing claim.');
        await store.markRetired(
          loaded.target,
          'First retirement wins',
          principal,
          tx,
        );
        const [{ pid }] = (await work
          .manager(tx)
          .query('SELECT pg_backend_pid() AS pid')) as { pid: number }[];
        locked.resolve(pid);
        await release.promise;
      });
      let revisionWriter: Promise<unknown> | undefined;
      try {
        const holderPid = await bounded(locked.promise);
        revisionWriter = work.run(async (tx) => {
          const manager = work.manager(tx);
          const [{ pid }] = (await manager.query(
            'SELECT pg_backend_pid() AS pid',
          )) as { pid: number }[];
          waiting.resolve(pid);
          await manager.query(
            `INSERT INTO knowledge_revision
              (claim_id, meaning_revision, statement, editor_principal_id, reason)
             VALUES ($1, 2, $2, $3, $4)`,
            [
              claim.value,
              'Forbidden after retirement',
              authorId,
              'Race fixture',
            ],
          );
        });
        const revisionResult = revisionWriter.then(
          () => undefined,
          (error: unknown) => error,
        );
        const waiterPid = await bounded(waiting.promise);
        const deadline = Date.now() + 3000;
        let blocked = false;
        while (Date.now() < deadline) {
          const found: { blocked: boolean }[] = await source.query(
            'SELECT $1::int = ANY(pg_blocking_pids($2::int)) AS blocked',
            [holderPid, waiterPid],
          );
          if (found[0].blocked) {
            blocked = true;
            break;
          }
        }
        expect(blocked).toBe(true);
        release.resolve();
        await bounded(retirementWriter);
        expect(await bounded(revisionResult)).toMatchObject({
          driverError: { code: '55000' },
        });
        expect((await rows())[0]).toMatchObject({
          meaning_revision: '1',
          reason: 'First retirement wins',
        });
        expect(await rows()).toHaveLength(1);
        expect(
          await source.query(
            'SELECT meaning_revision FROM knowledge_revision WHERE claim_id=$1',
            [claim.value],
          ),
        ).toEqual([{ meaning_revision: '1' }]);
      } finally {
        release.resolve();
        await bounded(
          Promise.allSettled([
            retirementWriter,
            ...(revisionWriter ? [revisionWriter] : []),
          ]),
        );
      }
    }, 15000);

    it('composes the real current meaning provider with retirement inside one physical UnitOfWork and closed-registration reentry', async () => {
      const authority = {
        authorize: jest.fn(
          async (_request: unknown, tx: TransactionContext) => {
            work.manager(tx);
            return true; // Synthetic accepted authority fixture, never a runtime grant.
          },
        ),
        recheck: jest.fn(async (_request: unknown, tx: TransactionContext) => {
          work.manager(tx);
          return true;
        }),
      };
      const current = new TypeOrmKnowledgeCurrentMeaning(work, authority);
      await work.run(async (tx) => {
        await work.manager(tx).query(IAM_SHARED_LOCK);
        await current.initialize(village, claim, 1, tx);
      });
      const realStore = new PostgresRetirementStore(auth, work, current);
      let finalRead: unknown;
      let physicalBefore: unknown;
      let physicalAfter: unknown;
      const registration = jest.spyOn(work, 'register');
      const authorization = jest.spyOn(work, 'registerAuthorization');
      try {
        await work.run(async (tx) => {
          const manager = work.manager(tx);
          const runner = manager.queryRunner;
          await manager.query(IAM_SHARED_LOCK);
          physicalBefore = await manager.query(
            'SELECT pg_backend_pid() AS pid,txid_current()::text AS txid',
          );
          const first = await realStore.loadLocked(village, claim, tx);
          expect(first).toMatchObject({
            status: 'current',
            target: { meaningRevision: 1, lifecycle: 'active' },
          });
          if (first.status !== 'current')
            throw new Error('No real provider selection');
          await realStore.markRetired(
            first.target,
            'Synthetic real-provider composition',
            principal,
            tx,
          );
          const counts = [
            registration.mock.calls.length,
            authorization.mock.calls.length,
          ];
          work.register(tx, async () => {
            finalRead = await realStore.loadLocked(village, claim, tx);
            expect(manager.queryRunner).toBe(runner);
            expect(work.manager(tx)).toBe(manager);
            physicalAfter = await manager.query(
              'SELECT pg_backend_pid() AS pid,txid_current()::text AS txid',
            );
            expect([
              registration.mock.calls.length,
              authorization.mock.calls.length,
            ]).toEqual([counts[0] + 1, counts[1]]);
          });
        });
      } finally {
        registration.mockRestore();
        authorization.mockRestore();
      }
      expect(finalRead).toMatchObject({
        status: 'current',
        target: { meaningRevision: 1, lifecycle: 'retired' },
      });
      expect(physicalAfter).toEqual(physicalBefore);
      expect(authority.authorize).toHaveBeenCalledTimes(2);
      expect(authority.recheck.mock.calls.length).toBeGreaterThanOrEqual(2);
      expect(await rows()).toHaveLength(1);
      expect((await rows())[0].meaning_revision).toBe('1');
    }, 15000);

    it('serializes concurrent retirement and rejects the second writer', async () => {
      const locked = deferred<number>();
      const release = deferred<void>();
      const waiting = deferred<number>();
      let observedWaitingLifecycle: 'active' | 'retired' | undefined;
      const holder = work.run(async (tx) => {
        const target = await store.loadLocked(village, claim, tx);
        if (target.status !== 'current') throw new Error('Missing.');
        const [{ pid }] = (await work
          .manager(tx)
          .query('SELECT pg_backend_pid() AS pid')) as { pid: number }[];
        locked.resolve(pid);
        await release.promise;
        await store.markRetired(target.target, 'First owner', principal, tx);
      });
      let waiter: Promise<unknown> | undefined;
      try {
        const holderPid = await locked.promise;
        waiter = work.run(async (tx) => {
          const [{ pid }] = (await work
            .manager(tx)
            .query('SELECT pg_backend_pid() AS pid')) as { pid: number }[];
          waiting.resolve(pid);
          const second = await store.loadLocked(village, claim, tx);
          if (second.status !== 'current') throw new Error('Missing.');
          observedWaitingLifecycle = second.target.lifecycle;
          if (second.target.lifecycle !== 'active') {
            throw new Error('Retirement conflict');
          }
          await store.markRetired(second.target, 'Losing owner', principal, tx);
        });
        const waiterResult = waiter.then(
          () => 'committed',
          () => 'rejected',
        );
        const waiterPid = await waiting.promise;
        const deadline = Date.now() + 3000;
        let observed = false;
        while (Date.now() < deadline) {
          const rows: { blocked: boolean }[] = await source.query(
            'SELECT $1::int = ANY(pg_blocking_pids($2::int)) AS blocked',
            [holderPid, waiterPid],
          );
          if (rows[0].blocked) {
            observed = true;
            break;
          }
        }
        expect(observed).toBe(true);
        release.resolve();
        await holder;
        expect(await waiterResult).toBe('rejected');
        // Assert outside the rejected waiter: its failure alone cannot prove
        // that the post-lock read observed the committed retirement.
        expect(observedWaitingLifecycle).toBe('retired');
        expect(await rows()).toHaveLength(1);
        expect((await rows())[0].reason).toBe('First owner');
      } finally {
        release.resolve();
        await Promise.allSettled([holder, ...(waiter ? [waiter] : [])]);
      }
    }, 15000);
  },
);
