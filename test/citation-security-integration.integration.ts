import {
  CitationSecurityDatabase,
  securityDatabaseEnabled,
  databaseSecurityFixture,
  securityTarget,
  securitySource,
} from './support/citation-security-database';
import { SourceId } from '../src/modules/sources/domain';
import { KnowledgeClaimId } from '../src/modules/knowledge/domain';
import {
  AuthorityEntity,
  SessionEntity,
} from '../src/modules/identity/infrastructure/entities';
import type { TransactionContext } from '../src/common/application/security-context';
import { TransactionalCitationSourceUse } from '../src/modules/sources/infrastructure/citation-source-use';

const enabled = securityDatabaseEnabled(process.env);
(enabled ? describe : describe.skip)(
  'Citation security with actual PostgreSQL Identity/Source adapters, synthetic source-use decisions',
  () => {
    let db: CitationSecurityDatabase;
    beforeEach(async () => {
      db = new CitationSecurityDatabase(process.env);
      await db.start();
    }, 15000);
    afterEach(async () => {
      if (db) await db.close();
    });
    const markers = () =>
      db.source.query('SELECT id FROM synthetic_security_marker');
    it.each([false, true])(
      'checks real scoped W and Source identity on the actual owning connection for Population=%p',
      async (population) => {
        const f = await databaseSecurityFixture(db, population);
        const identity = await f.adapter.resolve(f.resolved.context);
        expect(identity).toMatchObject({
          status: 'resolved',
          actorRef: f.actorId,
        });
        await f.work.run(async (tx) => {
          const manager = f.work.manager(tx);
          const runner = manager.queryRunner;
          const pidBefore = await manager.query(
            'SELECT pg_backend_pid() AS pid',
          );
          const spy = jest.spyOn(manager, 'query');
          expect(
            await f.adapter.mayCite(
              securitySource,
              securityTarget(population),
              f.resolved.principal,
              tx,
            ),
          ).toBe(true);
          const sourceCalls = spy.mock.calls.filter(([sql]) =>
            sql.includes('information_source'),
          );
          expect(sourceCalls.length).toBeGreaterThan(0);
          expect(
            sourceCalls.every(
              ([sql]) =>
                sql === 'SELECT id FROM information_source WHERE id=$1',
            ),
          ).toBe(true);
          expect(f.work.manager(tx)).toBe(manager);
          expect(f.work.manager(tx).queryRunner).toBe(runner);
          expect(await manager.query('SELECT pg_backend_pid() AS pid')).toEqual(
            pidBefore,
          );
          await manager.query(
            "INSERT INTO synthetic_security_marker VALUES('allowed')",
          );
          spy.mockRestore();
        });
        expect(await markers()).toEqual([{ id: 'allowed' }]);
      },
    );
    it('denies wrong Knowledge/Population object scopes and grant role/type without reading Source', async () => {
      const f = await databaseSecurityFixture(db);
      for (const target of [
        securityTarget(true),
        {
          kind: 'knowledge-claim' as const,
          villageId: securityTarget().villageId,
          claimId: KnowledgeClaimId.from('other'),
        },
      ]) {
        await expect(
          f.work.run(async (tx) => {
            const manager = f.work.manager(tx),
              spy = jest.spyOn(manager, 'query');
            try {
              await f.adapter.mayCite(
                securitySource,
                target,
                f.resolved.principal,
                tx,
              );
            } finally {
              expect(
                spy.mock.calls.filter(([sql]) =>
                  sql.includes('information_source'),
                ),
              ).toHaveLength(0);
              spy.mockRestore();
            }
          }),
        ).rejects.toThrow();
      }
      await db.source
        .getRepository(AuthorityEntity)
        .update({ id: f.grantId }, { informationType: 'Historical Knowledge' });
      await expect(
        f.work.run((tx) =>
          f.adapter.mayCite(
            securitySource,
            securityTarget(),
            f.resolved.principal,
            tx,
          ),
        ),
      ).rejects.toThrow();
      expect(await markers()).toEqual([]);
    });
    it.each([
      'source-missing',
      'denied',
      'expired',
      'provider-unavailable',
    ] as const)(
      'conceals %s and rolls back staged host writes',
      async (mode) => {
        const f = await databaseSecurityFixture(db);
        if (mode === 'denied') f.decision.state.allowed = false;
        if (mode === 'expired') f.decision.state.expiresAt = Date.now() - 1000;
        if (mode === 'provider-unavailable')
          f.decision.evaluate.mockRejectedValue(new Error('private details'));
        const source =
          mode === 'source-missing'
            ? SourceId.from('synthetic:absent')
            : securitySource;
        await expect(
          f.work.run(async (tx) => {
            await f.work
              .manager(tx)
              .query(
                "INSERT INTO synthetic_security_marker VALUES('rollback')",
              );
            expect(
              await f.adapter.mayCite(
                source,
                securityTarget(),
                f.resolved.principal,
                tx,
              ),
            ).toBe(false);
          }),
        ).rejects.toThrow();
        expect(await markers()).toEqual([]);
      },
    );
    it('missing real source-use provider cannot commit even if false is ignored', async () => {
      const f = await databaseSecurityFixture(db);
      const use = new TransactionalCitationSourceUse(f.auth, f.policy, f.work);
      await expect(
        f.work.run(async (tx) => {
          await f.work
            .manager(tx)
            .query("INSERT INTO synthetic_security_marker VALUES('rollback')");
          await use.permits(
            securitySource,
            securityTarget(),
            f.resolved.principal,
            tx,
          );
        }),
      ).rejects.toThrow();
      expect(await markers()).toEqual([]);
    });
    it.each(['grant', 'grant-expiry', 'session', 'source-use'] as const)(
      'rechecks %s at commit after staged writes',
      async (mode) => {
        const f = await databaseSecurityFixture(db);
        await expect(
          f.work.run(async (tx) => {
            expect(
              await f.adapter.mayCite(
                securitySource,
                securityTarget(),
                f.resolved.principal,
                tx,
              ),
            ).toBe(true);
            const manager = f.work.manager(tx);
            await manager.query(
              "INSERT INTO synthetic_security_marker VALUES('rollback')",
            );
            // These are TEST-ONLY staged state changes in this same transaction, not
            // operational IAM mutation APIs or proof of all concurrent lock orderings.
            if (mode === 'grant')
              await manager
                .getRepository(AuthorityEntity)
                .update({ id: f.grantId }, { revoked: true });
            if (mode === 'grant-expiry')
              await manager
                .getRepository(AuthorityEntity)
                .update(
                  { id: f.grantId },
                  { expiresAt: new Date(Date.now() - 1000) },
                );
            if (mode === 'session')
              await manager
                .getRepository(SessionEntity)
                .update({ id: f.issued.sessionId }, { revokedAt: new Date() });
            if (mode === 'source-use') f.decision.state.valid = false;
          }),
        ).rejects.toThrow();
        expect(await markers()).toEqual([]);
      },
    );
    it('detects caught SQL failure inside a provider recheck, poisons and rolls back', async () => {
      const f = await databaseSecurityFixture(db);
      const real = f.decision.recheck.getMockImplementation()!;
      let calls = 0;
      f.decision.recheck.mockImplementation(async (...args) => {
        if (++calls === 2) {
          try {
            await f.work.manager(args[2]).query('SELECT 1/0');
          } catch {
            /* broken synthetic participant */
          }
        }
        return real(...args);
      });
      await expect(
        f.work.run(async (tx) => {
          expect(
            await f.sourceUse.permits(
              securitySource,
              securityTarget(),
              f.resolved.principal,
              tx,
            ),
          ).toBe(true);
          await f.work
            .manager(tx)
            .query("INSERT INTO synthetic_security_marker VALUES('rollback')");
        }),
      ).rejects.toThrow();
      expect(await markers()).toEqual([]);
    });
    it('rejects actual closed and foreign UnitOfWork capabilities', async () => {
      const f = await databaseSecurityFixture(db);
      let closed!: TransactionContext;
      await f.work.run(async (tx) => {
        closed = tx;
      });
      expect(
        await f.sourceUse.permits(
          securitySource,
          securityTarget(),
          f.resolved.principal,
          closed,
        ),
      ).toBe(false);
      expect(
        await f.sourceUse.permits(
          securitySource,
          securityTarget(),
          f.resolved.principal,
          {} as TransactionContext,
        ),
      ).toBe(false);
    });
    it('revocation through existing IAM API before the operation is observed by real policy', async () => {
      const f = await databaseSecurityFixture(db);
      await f.store.revokeAuthority(f.grantId);
      await expect(
        f.work.run((tx) =>
          f.adapter.mayCite(
            securitySource,
            securityTarget(),
            f.resolved.principal,
            tx,
          ),
        ),
      ).rejects.toThrow();
      expect(await markers()).toEqual([]);
    });
    it('does not turn Source identity or private descriptors into an approval receipt', async () => {
      const f = await databaseSecurityFixture(db);
      const result = await f.work.run((tx) =>
        f.sourceUse.permits(
          securitySource,
          securityTarget(),
          f.resolved.principal,
          tx,
        ),
      );
      expect(result).toBe(true);
      expect(JSON.stringify(result)).not.toContain('SYNTHETIC PRIVATE');
      expect(await db.source.runMigrations()).toEqual([]);
      expect(db.source.options.synchronize).toBe(false);
      expect(db.source.options.migrationsRun).toBe(false);
    });
  },
);
