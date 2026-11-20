import { KnowledgeAdmission } from '../src/modules/knowledge/application/knowledge-admission';
import {
  AdmissionDatabase,
  admissionDatabaseEnabled,
  command,
  postgresAdmissionFixture,
} from './support/knowledge-admission-database';
import { AuthorityEntity } from '../src/modules/identity/infrastructure/entities';

const enabled = admissionDatabaseEnabled(process.env);
(enabled ? describe : describe.skip)(
  'Knowledge application actual PostgreSQL transaction behavior ONLY, marker doubles',
  () => {
    let db: AdmissionDatabase;
    beforeEach(async () => {
      db = new AdmissionDatabase(process.env);
      await db.start();
    }, 15000);
    afterEach(async () => {
      if (db) await db.close();
    });
    const markers = () =>
      db.source.query(
        'SELECT phase FROM synthetic_transaction_marker ORDER BY phase',
      );
    it('commits all marker participants on one actual manager after trusted Identity authorization', async () => {
      const f = await postgresAdmissionFixture(db);
      expect(
        await f.handler.create(command(), f.resolved.context),
      ).toMatchObject({ status: 'admitted' });
      expect(f.managers.size).toBe(1);
      expect(await markers()).toEqual([
        { phase: 'audit' },
        { phase: 'content' },
        { phase: 'evidence' },
      ]);
    });
    it('denied real policy prevents any transaction marker write', async () => {
      const f = await postgresAdmissionFixture(db);
      await db.source
        .getRepository(AuthorityEntity)
        .update({ principalId: f.actorId }, { revoked: true });
      expect(await f.handler.create(command(), f.resolved.context)).toEqual({
        status: 'denied',
      });
      expect(await markers()).toEqual([]);
    });
    it.each(['content', 'evidence', 'audit'] as const)(
      'rolls back all real marker rows after %s failure',
      async (phase) => {
        const f = await postgresAdmissionFixture(db);
        const deps = { ...f.deps };
        if (phase === 'content')
          deps.content = {
            ...deps.content!,
            create: async (...args) => {
              await f.deps.content!.create(...args);
              throw new Error('private');
            },
          };
        if (phase === 'evidence')
          deps.evidence = {
            attach: async (...args) => {
              await f.deps.evidence!.attach(...args);
              throw new Error('private');
            },
          };
        if (phase === 'audit')
          deps.audit = {
            append: async (...args) => {
              await f.deps.audit!.append(...args);
              throw new Error('private');
            },
          };
        expect(
          await new KnowledgeAdmission(deps).create(
            command(),
            f.resolved.context,
          ),
        ).toEqual({ status: 'unavailable' });
        expect(await markers()).toEqual([]);
      },
    );
    it('rolls back when a participant catches a failure but poisons the actual owning unit', async () => {
      const f = await postgresAdmissionFixture(db);
      const handler = new KnowledgeAdmission({
        ...f.deps,
        audit: {
          append: async (...args) => {
            await f.deps.audit!.append(...args);
            try {
              throw new Error('synthetic');
            } catch {
              f.work.deny(args[4]);
            }
          },
        },
      });
      expect(
        await handler.create(command(), f.resolved.context),
      ).not.toMatchObject({ status: 'admitted' });
      expect(await markers()).toEqual([]);
    });
    it('does not commit if admission is revoked at precommit', async () => {
      const f = await postgresAdmissionFixture(db);
      let valid = true;
      const handler = new KnowledgeAdmission({
        ...f.deps,
        admission: {
          evaluate: async () => ({
            status: 'sufficient',
            review: Object.freeze({}),
          }),
          recheck: async () => valid,
        },
        audit: {
          append: async (...args) => {
            await f.deps.audit!.append(...args);
            valid = false;
          },
        },
      });
      expect(await handler.create(command(), f.resolved.context)).toEqual({
        status: 'denied',
      });
      expect(await markers()).toEqual([]);
    });
    it('real PolicyDecision precommit detects revoked grant after staged writes', async () => {
      const f = await postgresAdmissionFixture(db);
      const handler = new KnowledgeAdmission({
        ...f.deps,
        audit: {
          append: async (...args) => {
            await f.deps.audit!.append(...args);
            // Test-only staged mutation in the SAME unit, not an operational grant API.
            await f.work
              .manager(args[4])
              .getRepository(AuthorityEntity)
              .update({ principalId: f.actorId }, { revoked: true });
          },
        },
      });
      expect(
        await handler.create(command(), f.resolved.context),
      ).not.toMatchObject({ status: 'admitted' });
      expect(await markers()).toEqual([]);
      expect(
        (
          await db.source
            .getRepository(AuthorityEntity)
            .findOneByOrFail({ principalId: f.actorId })
        ).revoked,
      ).toBe(false);
    });
    it('refuses physical participation mismatch before writes', async () => {
      const f = await postgresAdmissionFixture(db);
      const handler = new KnowledgeAdmission({
        ...f.deps,
        participation: { verify: async () => false },
      });
      expect(await handler.create(command(), f.resolved.context)).toEqual({
        status: 'unavailable',
      });
      expect(await markers()).toEqual([]);
    });
    it('missing Audit and inadequate initial evidence cannot leave marker rows', async () => {
      const f = await postgresAdmissionFixture(db);
      expect(
        await new KnowledgeAdmission({ ...f.deps, audit: undefined }).create(
          command(),
          f.resolved.context,
        ),
      ).toEqual({ status: 'unavailable' });
      expect(
        await new KnowledgeAdmission({
          ...f.deps,
          admission: {
            evaluate: async () => ({ status: 'inadequate' }),
            recheck: async () => false,
          },
        }).create(command(), f.resolved.context),
      ).toEqual({ status: 'denied' });
      expect(await markers()).toEqual([]);
    });
  },
);
