import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../src/common/application/security-context';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import {
  SourceDescriptor,
  SourceId,
  SourceOriginType,
} from '../src/modules/sources/domain';
import type { SourceRegistrationAudit } from '../src/modules/sources/application/source-persistence.ports';
import type { SourceReadScope } from '../src/modules/sources/application/source-resolution.ports';
import { ProtectedSourceEntity } from '../src/modules/sources/infrastructure/persistence/source.entity';
import { ProtectedSources1795110000000 } from '../src/modules/sources/infrastructure/persistence/protected-source.migration';
import {
  TypeOrmProtectedSourceReader,
  TypeOrmProtectedSourceWriter,
} from '../src/modules/sources/infrastructure/persistence/typeorm-protected-source';

// Never infer authority to connect from .env or run against production/default DB.
const postgresDescribe =
  process.env.SOURCE_TEST_ALLOW_SCHEMA === 'true' ? describe : describe.skip;
postgresDescribe(
  'SRC-02 disposable PostgreSQL protected sources (synthetic only)',
  () => {
    const schema = `src02_test_${randomUUID().replaceAll('-', '')}`;
    let administration: DataSource;
    let source: DataSource;
    let work: IdentityUnitOfWork;
    const actor = Object.freeze({}) as TrustedPrincipal;
    const revoked = new Set<string>();
    const descriptor = SourceDescriptor.create({
      originType: SourceOriginType.Other,
      originContext: 'Synthetic protected origin; not rights-cleared',
      title: 'Synthetic source title',
    });
    const registration = (id: string) => ({
      sourceId: SourceId.from(id),
      descriptor,
      reason: 'Synthetic registration test',
    });

    beforeAll(async () => {
      if (
        !process.env.DB_NAME?.match(/^[a-z0-9_]+_test$/) ||
        !['127.0.0.1', 'localhost', '::1'].includes(
          process.env.DB_HOST ?? '',
        ) ||
        !process.env.DB_USER ||
        !process.env.DB_PASSWORD
      )
        throw new Error(
          'Source integration requires explicit loopback PostgreSQL credentials and DB_NAME ending in _test.',
        );
      const options = {
        type: 'postgres' as const,
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT ?? '5432'),
        database: process.env.DB_NAME,
        username: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        synchronize: false,
        migrationsRun: false,
        logging: false as const,
        connectTimeoutMS: 3000,
      };
      administration = await new DataSource(options).initialize();
      await administration.query(`CREATE SCHEMA "${schema}"`);
      source = await new DataSource({
        ...options,
        schema,
        entities: [ProtectedSourceEntity],
        migrations: [ProtectedSources1795110000000],
        extra: {
          options: `-c search_path=${schema}`,
          max: 6,
          statement_timeout: 5000,
        },
      }).initialize();
      expect(await source.runMigrations()).toHaveLength(1);
      // Empty rollback and replay are permitted; nonempty down is tested below.
      await source.undoLastMigration();
      expect(await source.runMigrations()).toHaveLength(1);
      expect(await source.runMigrations()).toHaveLength(0);
      await source.query(
        'CREATE TABLE synthetic_source_audit (target text NOT NULL REFERENCES information_source(id), actor text NOT NULL, reason text NOT NULL, recorded_at timestamptz NOT NULL DEFAULT transaction_timestamp())',
      );
      work = new IdentityUnitOfWork(source);
    }, 20000);

    afterAll(async () => {
      if (source?.isInitialized) await source.destroy();
      if (administration?.isInitialized) {
        if (!/^src02_test_[a-f0-9]{32}$/.test(schema))
          throw new Error('Unsafe schema cleanup target.');
        await administration.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
        await administration.destroy();
      }
    });

    const policy = {
      async authorizeForCommit(
        id: SourceId,
        supplied: TrustedPrincipal,
        tx: TransactionContext,
      ) {
        const check = async () => {
          if (supplied !== actor || revoked.has(id.value))
            throw new Error('Synthetic denied scope.');
        };
        await check();
        work.register(tx, check);
        return true;
      },
    };
    const audit: SourceRegistrationAudit = {
      async appendSourceRegistered(input) {
        if (input.actor !== actor)
          throw new Error('Synthetic actor not recognized.');
        await work
          .manager(input.transaction)
          .query(
            'INSERT INTO synthetic_source_audit(target, actor, reason) VALUES ($1, $2, $3)',
            [input.sourceId.value, 'synthetic::actor', input.reason],
          );
      },
    };
    const write = (
      id: string,
      selectedAudit: SourceRegistrationAudit | undefined = audit,
    ) =>
      work.run((tx) =>
        new TypeOrmProtectedSourceWriter(work, policy, selectedAudit).insert(
          registration(id),
          actor,
          tx,
        ),
      );
    const counts = async (id: string) => ({
      sources: Number(
        (
          await source.query(
            'SELECT count(*) AS n FROM information_source WHERE id=$1',
            [id],
          )
        )[0].n,
      ),
      audit: Number(
        (
          await source.query(
            'SELECT count(*) AS n FROM synthetic_source_audit WHERE target=$1',
            [id],
          )
        )[0].n,
      ),
    });

    it('replays the opt-in migration without synchronization and retains unrelated schemas', async () => {
      expect(source.options.synchronize).toBe(false);
      expect(source.options.migrationsRun).toBe(false);
      expect(await source.runMigrations()).toHaveLength(0);
      expect(
        await administration.query(
          "SELECT to_regclass('public.information_source') AS target",
        ),
      ).toEqual([{ target: null }]);
    });

    it('stores reusable opaque source identity and mandatory typed-FK audit together', async () => {
      await write('synthetic::round-trip');
      expect(await counts('synthetic::round-trip')).toEqual({
        sources: 1,
        audit: 1,
      });
      expect(
        await source
          .getRepository(ProtectedSourceEntity)
          .findOneBy({ id: 'synthetic::round-trip' }),
      ).toEqual({ id: 'synthetic::round-trip' });
      const id = SourceId.from('synthetic::round-trip');
      const scope = Object.freeze({}) as SourceReadScope;
      const reader = new TypeOrmProtectedSourceReader(source, {
        permitsDescriptor: async (suppliedId, suppliedScope) =>
          suppliedId.equals(id) && suppliedScope === scope,
      });
      expect(await reader.findById(id, scope)).toEqual({
        status: 'found',
        source: { sourceId: id, descriptor },
      });
      expect(await reader.findById(id, {} as SourceReadScope)).toEqual({
        status: 'denied',
      });
    });

    it('keeps same-title independent identities; duplicates never overwrite metadata or add audit', async () => {
      await write('synthetic::same-title/a');
      await write('synthetic::same-title/b');
      await expect(write('synthetic::same-title/a')).rejects.toMatchObject({
        code: 'conflict',
      });
      expect(await counts('synthetic::same-title/a')).toEqual({
        sources: 1,
        audit: 1,
      });
      expect(await counts('synthetic::same-title/b')).toEqual({
        sources: 1,
        audit: 1,
      });
    });

    it('rolls back a caught audit failure and all prior same-unit source writes', async () => {
      await expect(
        work.run(async (tx) => {
          const writer = new TypeOrmProtectedSourceWriter(work, policy, audit);
          await writer.insert(registration('synthetic::prior'), actor, tx);
          try {
            await new TypeOrmProtectedSourceWriter(work, policy, {
              appendSourceRegistered: async () => {
                throw new Error('Synthetic audit failure.');
              },
            }).insert(registration('synthetic::failed-audit'), actor, tx);
          } catch {
            /* Deliberately caught: unit must still reject. */
          }
        }),
      ).rejects.toThrow();
      expect(await counts('synthetic::prior')).toEqual({
        sources: 0,
        audit: 0,
      });
      expect(await counts('synthetic::failed-audit')).toEqual({
        sources: 0,
        audit: 0,
      });
    });

    it('fails closed on absent audit, forged actor and revoked source scope', async () => {
      await expect(
        work.run((tx) =>
          new TypeOrmProtectedSourceWriter(work, policy).insert(
            registration('synthetic::no-audit'),
            actor,
            tx,
          ),
        ),
      ).rejects.toMatchObject({ code: 'unavailable' });
      await expect(
        work.run((tx) =>
          new TypeOrmProtectedSourceWriter(work, policy, audit).insert(
            registration('synthetic::forged'),
            {} as TrustedPrincipal,
            tx,
          ),
        ),
      ).rejects.toThrow();
      await expect(
        work.run(async (tx) => {
          await new TypeOrmProtectedSourceWriter(work, policy, audit).insert(
            registration('synthetic::revoked'),
            actor,
            tx,
          );
          revoked.add('synthetic::revoked');
        }),
      ).rejects.toThrow();
      for (const id of [
        'synthetic::no-audit',
        'synthetic::forged',
        'synthetic::revoked',
      ])
        expect(await counts(id)).toEqual({ sources: 0, audit: 0 });
    });

    it('serializes concurrent duplicate identities with exactly one source/audit commit', async () => {
      let entered = 0;
      let release!: () => void;
      const barrier = new Promise<void>((resolve) => {
        release = resolve;
      });
      const concurrent = () =>
        work.run(async (tx) => {
          if (++entered === 2) release();
          await barrier;
          await new TypeOrmProtectedSourceWriter(work, policy, audit).insert(
            registration('synthetic::concurrent'),
            actor,
            tx,
          );
        });
      const results = await Promise.allSettled([concurrent(), concurrent()]);
      expect(
        results.filter((result) => result.status === 'fulfilled'),
      ).toHaveLength(1);
      expect(
        results.filter((result) => result.status === 'rejected'),
      ).toHaveLength(1);
      expect(await counts('synthetic::concurrent')).toEqual({
        sources: 1,
        audit: 1,
      });
    });

    it('enforces source descriptor checks and the synthetic audit source FK in PostgreSQL', async () => {
      await expect(
        source.query(
          "INSERT INTO information_source(id, origin_type, origin_context) VALUES ('synthetic::invalid', 'invented', 'x')",
        ),
      ).rejects.toMatchObject({ driverError: { code: '23514' } });
      await expect(
        source.query(
          "INSERT INTO synthetic_source_audit(target, actor, reason) VALUES ('missing-source', 'synthetic', 'test')",
        ),
      ).rejects.toMatchObject({ driverError: { code: '23503' } });
    });

    it('prevents UPDATE, DELETE and TRUNCATE from rewriting or erasing stored metadata', async () => {
      await write('synthetic::immutable');
      for (const sql of [
        "UPDATE information_source SET title='changed' WHERE id='synthetic::immutable'",
        "DELETE FROM information_source WHERE id='synthetic::immutable'",
        'TRUNCATE information_source CASCADE',
      ])
        await expect(source.query(sql)).rejects.toMatchObject({
          driverError: { code: '0A000' },
        });
      expect(await counts('synthetic::immutable')).toEqual({
        sources: 1,
        audit: 1,
      });
    });

    it('refuses a nonempty migration rollback without deleting source history', async () => {
      await write('synthetic::retain');
      await expect(source.undoLastMigration()).rejects.toMatchObject({
        driverError: { code: '0A000' },
      });
      expect(await counts('synthetic::retain')).toEqual({
        sources: 1,
        audit: 1,
      });
    });
  },
);
