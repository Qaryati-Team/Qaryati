import { randomUUID } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import type { TransactionContext } from '../src/common/application/security-context';
import {
  AuthenticationService,
  SessionIssuer,
} from '../src/modules/identity/application/authentication';
import { PolicyDecision } from '../src/modules/identity/application/policy';
import { AuthorizationDeniedError } from '../src/modules/identity/domain/authorization';
import {
  AuthorityEntity,
  IDENTITY_ENTITIES,
} from '../src/modules/identity/infrastructure/entities';
import { IdentityStore } from '../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import type { PopulationCorrectionEffects } from '../src/modules/population/application/population-correction.ports';
import { PopulationObservationMapper } from '../src/modules/population/infrastructure/persistence/population-observation.mapper';
import { PopulationInitialRevision1800000000000 } from '../src/modules/population/infrastructure/persistence/population-initial-revision.migration';
import { PopulationSuccessorRevision1800010000000 } from '../src/modules/population/infrastructure/persistence/population-successor-revision.migration';
import { TypeOrmPopulationSuccessorRepository } from '../src/modules/population/infrastructure/persistence/typeorm-population-successor.repository';
import { PopulationCorrectionHost } from '../src/modules/population/infrastructure/population-correction-host';
import { PolicyPopulationAuthorization } from '../src/modules/population/infrastructure/population-policy.adapter';
import type {
  PopulationCorrectionSourceUseAuthority,
  PopulationCorrectionSourceUseBinding,
} from '../src/modules/sources/application/population-correction-citation.ports';
import { SourceId } from '../src/modules/sources/domain';
import { citationPolicyRequest } from '../src/modules/sources/infrastructure/citation-identity-policy';
import { PopulationCitationRevision1800020000000 } from '../src/modules/sources/infrastructure/persistence/population-citation-revision.migration';
import {
  PostgresPopulationCorrectionCitation,
  PreparePopulationCorrectionSourceUse,
} from '../src/modules/sources/infrastructure/population-correction-citation';
import {
  CitationProductionDatabase,
  citationDatabaseEnabled,
  populationTarget,
} from './support/citation-production-database';
import { authority } from './support/identity-fixture';
import { SYNTHETIC_AUTHOR } from './support/knowledge-production-database';

const target = populationTarget();
const sourceId = SourceId.from('synthetic:source/a');
const id = target.observationId.value;

function barrier<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const candidate = (populationCount = '14') =>
  PopulationObservationMapper.toDomain({
    id,
    villageId: target.villageId.value,
    populationCount,
    referencePeriodState: 'known',
    referencePeriodValue: '1900',
    referencePeriodPrecision: 'year',
    sourceState: 'unknown',
    sourceReference: null,
    citationContext: null,
    contextualEvidence: 'insufficient',
    definition: null,
    coverage: null,
  });

(citationDatabaseEnabled(process.env) ? describe : describe.skip)(
  'Population correction Citation (isolated PostgreSQL)',
  () => {
    let db: CitationProductionDatabase;
    const migration = new PopulationCitationRevision1800020000000();
    const migrate = () =>
      db.source.transaction((manager) => migration.up(manager.queryRunner!));

    beforeEach(async () => {
      db = new CitationProductionDatabase(process.env);
      const port = Number(process.env.CITATION_TEST_DB_PORT ?? 5432);
      if (!Number.isInteger(port) || port < 1 || port > 65535)
        throw new Error('Invalid test port.');
      db.source.setOptions({
        port,
        entities: [
          ...Object.values(db.source.options.entities ?? {}),
          ...IDENTITY_ENTITIES,
        ],
        migrations: [
          ...Object.values(db.source.options.migrations ?? {}),
          PopulationInitialRevision1800000000000,
          PopulationSuccessorRevision1800010000000,
        ],
      });
      await db.start();
      await db.seed();
      await db.source.query(
        'CREATE TABLE synthetic_correction_right (revoked boolean NOT NULL)',
      );
      await db.source.query(
        'INSERT INTO synthetic_correction_right VALUES (false)',
      );
    }, 25000);

    afterEach(async () => {
      if (db) await db.close();
    });

    async function nativeEvidence(
      manager: EntityManager,
      name = 'legacy-event',
    ) {
      await manager.query(
        'SELECT id FROM population_observation WHERE id = $1 FOR UPDATE',
        [id],
      );
      await manager.query(
        'INSERT INTO population_citation_head VALUES ($1, 0)',
        [id],
      );
      await manager.query(
        'UPDATE population_citation_head SET evidence_version = 1 WHERE observation_id = $1',
        [id],
      );
      await manager.query(
        `INSERT INTO population_citation_event
       (event_id, observation_id, source_id, actor_id, evidence_version, reason)
       VALUES ($1, $2, $3, $4, 1, 'Historical evidence')`,
        [name, id, sourceId.value, SYNTHETIC_AUTHOR],
      );
    }

    async function snapshot() {
      return {
        revisions: await db.source.query(
          'SELECT revision_number FROM population_revision ORDER BY revision_number',
        ),
        revisionHead: await db.source.query(
          'SELECT revision_number FROM population_revision_head',
        ),
        events: await db.source.query(
          'SELECT * FROM population_citation_event ORDER BY evidence_version',
        ),
        heads: await db.source.query(
          'SELECT evidence_version FROM population_citation_head',
        ),
      };
    }

    async function fixture() {
      const work = new IdentityUnitOfWork(db.source);
      const store = new IdentityStore(db.source, work);
      const authentication = new AuthenticationService(store);
      const policy = new PolicyDecision(authentication, store, work);
      const session = await new SessionIssuer(store, () => true).issue(
        SYNTHETIC_AUTHOR,
        60000,
      );
      const authenticated = await authentication.authenticate(
        `Bearer ${session.token}`,
      );
      if (authenticated.status !== 'authenticated')
        throw new Error('Synthetic authentication unavailable.');
      for (const request of [
        citationPolicyRequest({
          kind: 'population-observation',
          observationId: target.observationId,
          villageId: target.villageId,
        }),
        {
          operation: 'Add / Correct Population',
          permission: 'W',
          informationType: 'Population Information',
          scope: { kind: 'village', villageId: target.villageId.value },
        } as const,
      ]) {
        await db.source.getRepository(AuthorityEntity).insert({
          ...authority(request),
          id: randomUUID(),
          principalId: SYNTHETIC_AUTHOR,
          validFrom: new Date(Date.now() - 1000),
          expiresAt: new Date(Date.now() + 60000),
        });
      }
      // Synthetic rights authority exercises actual PostgreSQL read/write locks.
      // The decision is unique to the original request and its physical unit.
      const decisions = new WeakMap<
        object,
        {
          binding: PopulationCorrectionSourceUseBinding;
          tx: TransactionContext;
        }
      >();
      const state = { lifetime: 60000 };
      const rights: jest.Mocked<PopulationCorrectionSourceUseAuthority> = {
        evaluate: jest.fn(async (binding, tx) => {
          const [row] = await work
            .manager(tx)
            .query(
              'SELECT revoked, clock_timestamp() AS now FROM synthetic_correction_right FOR SHARE',
            );
          if (row.revoked) return undefined;
          const decision = Object.freeze({});
          decisions.set(decision, { binding, tx });
          return {
            binding,
            decision,
            expiresAt: row.now.getTime() + state.lifetime,
          };
        }),
        recheck: jest.fn(async (decision, binding, tx) => {
          const [row] = await work
            .manager(tx)
            .query('SELECT revoked FROM synthetic_correction_right');
          const original = decisions.get(decision);
          return (
            !row.revoked && original?.binding === binding && original.tx === tx
          );
        }),
      };
      const prepare = new PreparePopulationCorrectionSourceUse(
        work,
        authentication,
        policy,
        rights,
      );
      const writer = new PostgresPopulationCorrectionCitation(work);
      const run = (
        append: PopulationCorrectionEffects['append'],
        count = '14',
      ) =>
        new PopulationCorrectionHost(
          work,
          authentication,
          new PolicyPopulationAuthorization(policy),
          prepare,
          new TypeOrmPopulationSuccessorRepository(work),
          { append },
        ).execute(
          candidate(count),
          sourceId,
          1,
          'Exact synthetic reason',
          authenticated.context,
        );
      return {
        work,
        run,
        writer,
        prepare,
        authenticated,
        rights,
        state,
        policy,
      };
    }

    async function backend(manager: EntityManager): Promise<number> {
      const [row] = await manager.query('SELECT pg_backend_pid() AS pid');
      return row.pid;
    }

    async function waitBlocked(pid: number, blocker: number) {
      for (let attempt = 0; attempt < 100; attempt++) {
        const [row] = await db.source.query(
          'SELECT $2::integer = ANY(pg_blocking_pids($1)) AS blocked',
          [pid, blocker],
        );
        if (row.blocked) return;
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      throw new Error('Expected PostgreSQL transaction lock was not observed.');
    }

    it('maps historical events to Revision 1 losslessly and refuses a populated reversal', async () => {
      await db.source.transaction((manager) => nativeEvidence(manager));
      const before = await snapshot();
      await migrate();
      const after = await snapshot();
      expect(after.events).toEqual([
        { ...before.events[0], revision_number: 1 },
      ]);
      expect(after.heads).toEqual(before.heads);
      await expect(
        db.source.transaction((manager) =>
          migration.down(manager.queryRunner!),
        ),
      ).rejects.toMatchObject({ code: '55000' });
      await expect(
        db.source.query(
          'DELETE FROM population_revision WHERE observation_id = $1 AND revision_number = 1',
          [id],
        ),
      ).rejects.toThrow();
    });

    it('rejects an event referencing a revision that does not belong to the observation', async () => {
      await migrate();
      await expect(
        db.source.transaction(async (manager) => {
          await nativeEvidence(manager);
          await manager.query(
            'UPDATE population_citation_head SET evidence_version = 2 WHERE observation_id = $1',
            [id],
          );
          await manager.query(
            `INSERT INTO population_citation_event
         (event_id, observation_id, revision_number, source_id, actor_id, evidence_version, reason)
         VALUES ('wrong-revision', $1, 2, $2, $3, 2, 'Synthetic invalid revision')`,
            [id, sourceId.value, SYNTHETIC_AUTHOR],
          );
        }),
      ).rejects.toMatchObject({
        code: '23503',
        constraint: 'fk_population_citation_revision',
      });
      expect((await snapshot()).events).toEqual([]);
    });

    it('appends the exact successor and returns the persisted provisional receipt after empty-head initialization', async () => {
      await migrate();
      const f = await fixture();
      const evaluate = jest.spyOn(f.policy, 'evaluate');
      await expect(
        f.run(async (handle, binding, tx) => {
          const receipt = await f.writer.append(handle, binding, tx);
          const [row] = await f.work
            .manager(tx)
            .query(
              'SELECT e.*, o.village_id FROM population_citation_event e JOIN population_observation o ON o.id = e.observation_id WHERE e.event_id = $1',
              [binding.eventId],
            );
          expect(row.village_id).toBe(target.villageId.value);
          expect(receipt).toEqual({
            eventId: binding.eventId,
            observationId: id,
            villageId: row.village_id,
            revisionNumber: 2,
            sourceId: sourceId.value,
            actorId: SYNTHETIC_AUTHOR,
            evidenceVersion: 1,
            recordedAt: expect.stringMatching(/\.\d{6}Z$/),
          });
          expect(row.reason).toBe(binding.reason);
          expect(
            await f.work
              .manager(tx)
              .query(
                'SELECT recorded_at = $2::timestamptz AS exact FROM population_citation_event WHERE event_id = $1',
                [receipt.eventId, receipt.recordedAt],
              ),
          ).toEqual([{ exact: true }]);
          expect(binding.expectedEvidenceVersion).toBe(0);
          expect((await snapshot()).events).toEqual([]);
        }),
      ).resolves.toBe(2);
      const after = await snapshot();
      expect(after.events).toEqual([
        expect.objectContaining({ revision_number: 2, evidence_version: '1' }),
      ]);
      expect(after.heads).toEqual([{ evidence_version: '1' }]);
      expect(evaluate.mock.calls.map(([request]) => request.operation)).toEqual(
        ['Add / Correct Population', 'Maintain Source Attribution'],
      );
      expect(f.rights.evaluate).toHaveBeenCalledTimes(1);
      expect(f.rights.recheck).toHaveBeenCalledTimes(1);
    });

    it('binds the original persisted watermark through recheck and preserves previous Citation history', async () => {
      await db.source.transaction((manager) => nativeEvidence(manager));
      await migrate();
      const before = await snapshot();
      const f = await fixture();
      const evaluate = jest.spyOn(f.policy, 'evaluate');
      await expect(
        f.run(async (handle, binding, tx) => {
          expect(binding.expectedEvidenceVersion).toBe(1);
          const receipt = await f.writer.append(handle, binding, tx);
          expect(receipt.evidenceVersion).toBe(2);
        }),
      ).resolves.toBe(2);
      expect(f.rights.evaluate).toHaveBeenCalledTimes(1);
      const [binding, tx] = f.rights.evaluate.mock.calls[0];
      expect(binding.expectedEvidenceVersion).toBe(1);
      expect(binding.request.candidate.id.value).toBe(id);
      expect(f.rights.recheck).toHaveBeenCalledTimes(1);
      const [decision, checked, checkedTx] = f.rights.recheck.mock.calls[0];
      expect(decision).toBe(
        (await f.rights.evaluate.mock.results[0].value)?.decision,
      );
      expect(checked).toBe(binding);
      expect(checkedTx).toBe(tx);
      expect(evaluate.mock.calls.map(([request]) => request.operation)).toEqual(
        ['Add / Correct Population', 'Maintain Source Attribution'],
      );
      const after = await snapshot();
      expect(after.events).toEqual([
        ...before.events,
        expect.objectContaining({ revision_number: 2, evidence_version: '2' }),
      ]);
      expect(after.heads).toEqual([{ evidence_version: '2' }]);
    });

    it('poisons the owning transaction when the persisted observation is in the wrong Village', async () => {
      await migrate();
      const f = await fixture();
      const before = await snapshot();
      await expect(
        f.run(async (handle, binding, tx) => {
          const manager = f.work.manager(tx);
          // Model corrupt correlation after trusted stage recognition. Both the
          // test-only trigger override and the row change roll back in this unit.
          await manager.query(
            'ALTER TABLE population_observation DISABLE TRIGGER trg_population_observation_immutable',
          );
          await manager.query(
            'UPDATE population_observation SET village_id = $2 WHERE id = $1',
            [id, 'synthetic:v2'],
          );
          await expect(f.writer.append(handle, binding, tx)).rejects.toThrow(
            'Correction Citation persisted event mismatch.',
          );
        }),
      ).rejects.toThrow(AuthorizationDeniedError);
      expect(await snapshot()).toEqual(before);
      expect(
        await db.source.query(
          'SELECT village_id FROM population_observation WHERE id = $1',
          [id],
        ),
      ).toEqual([{ village_id: target.villageId.value }]);
    });

    it('rejects a missing head with historical events before stage', async () => {
      await migrate();
      const f = await fixture();
      await expect(
        f.work.run(async (tx) => {
          const manager = f.work.manager(tx);
          await nativeEvidence(manager);
          // Construct corruption only within the transaction that will roll back.
          await manager.query('SET CONSTRAINTS ALL IMMEDIATE');
          await manager.query(
            'ALTER TABLE population_citation_event DROP CONSTRAINT population_citation_event_observation_id_fkey',
          );
          await manager.query(
            'ALTER TABLE population_citation_head DISABLE TRIGGER immutable_head_delete',
          );
          await manager.query(
            'DELETE FROM population_citation_head WHERE observation_id = $1',
            [id],
          );
          await expect(
            f.prepare.prepare(
              Object.freeze({
                principal: f.authenticated.principal,
                actorId: SYNTHETIC_AUTHOR,
                candidate: candidate(),
                sourceId,
                purpose: 'population-correction-citation',
                expectedPredecessor: 1,
                plannedSuccessor: 2,
                eventId: 'corrupt',
                reason: 'Synthetic corruption',
              }),
              tx,
            ),
          ).resolves.toBeUndefined();
        }),
      ).rejects.toThrow(AuthorizationDeniedError);
      expect((await snapshot()).events).toEqual([]);
    });

    it('serializes concurrent first-head initialization across independent correction transactions', async () => {
      await migrate();
      const f = await fixture();
      const firstStage = barrier<number>();
      const secondPrepared = barrier<number>();
      const release = barrier<void>();
      const original = f.prepare.prepare.bind(f.prepare);
      let n = 0;
      jest
        .spyOn(f.prepare, 'prepare')
        .mockImplementation(async (request, tx) => {
          const turn = ++n;
          const prepared = await original(request, tx);
          expect(prepared?.expectedEvidenceVersion).toBe(0);
          if (turn === 2)
            secondPrepared.resolve(await backend(f.work.manager(tx)));
          return prepared;
        });
      const first = f.run(async (handle, binding, tx) => {
        await f.writer.append(handle, binding, tx);
        firstStage.resolve(await backend(f.work.manager(tx)));
        await release.promise;
      });
      const firstResult = expect(first).resolves.toBe(2);
      try {
        const blocker = await firstStage.promise;
        const loser = jest.fn();
        const secondResult = expect(f.run(loser, '15')).rejects.toMatchObject({
          outcome: 'stale',
        });
        try {
          const pid = await secondPrepared.promise;
          expect(pid).not.toBe(blocker);
          await waitBlocked(pid, blocker);
          expect((await snapshot()).heads).toEqual([]);
        } finally {
          release.resolve();
          await secondResult;
        }
        expect(loser).not.toHaveBeenCalled();
      } finally {
        release.resolve();
        await firstResult;
      }
      expect((await snapshot()).heads).toEqual([{ evidence_version: '1' }]);
    }, 15000);

    it('rejects a stale watermark after another transaction appends evidence and preserves prior history', async () => {
      await migrate();
      const f = await fixture();
      const prepared = barrier<void>(),
        release = barrier<void>();
      const original = f.prepare.prepare.bind(f.prepare);
      jest
        .spyOn(f.prepare, 'prepare')
        .mockImplementationOnce(async (request, tx) => {
          const value = await original(request, tx);
          expect(value?.expectedEvidenceVersion).toBe(0);
          prepared.resolve();
          await release.promise;
          return value;
        });
      const result = expect(
        f.run(async (handle, binding, tx) => {
          await expect(f.writer.append(handle, binding, tx)).rejects.toThrow(
            'evidence version changed',
          );
        }),
      ).rejects.toThrow(AuthorizationDeniedError);
      try {
        await prepared.promise;
        await db.source.transaction((manager) =>
          nativeEvidence(manager, 'competing-append'),
        );
      } finally {
        release.resolve();
        await result;
      }
      const after = await snapshot();
      expect(after.revisions).toEqual([{ revision_number: 1 }]);
      expect(after.revisionHead).toEqual([{ revision_number: 1 }]);
      expect(after.events).toEqual([
        expect.objectContaining({
          event_id: 'competing-append',
          revision_number: 1,
        }),
      ]);
      expect(after.heads).toEqual([{ evidence_version: '1' }]);
    });

    it('keeps copied and foreign contexts isolated and rolls back a caught same-owner UoW mismatch', async () => {
      await migrate();
      const f = await fixture();
      const unrelated = new IdentityUnitOfWork(db.source);
      const wrongWriter = new PostgresPopulationCorrectionCitation(unrelated);
      const unrelatedManager = jest.spyOn(unrelated, 'manager');
      const unrelatedDeny = jest.spyOn(unrelated, 'deny');
      const before = await snapshot();
      await expect(
        f.run(async (handle, binding, tx) => {
          const manager = jest.spyOn(f.work, 'manager').mockClear();
          try {
            await expect(
              f.writer.append({ ...handle }, binding, tx),
            ).rejects.toThrow('participation denied');
            await unrelated.run(async (foreign) => {
              await expect(
                wrongWriter.append(handle, binding, foreign),
              ).rejects.toThrow('participation denied');
              await expect(
                wrongWriter.append(handle, binding, tx),
              ).rejects.toThrow('participation denied');
            });
            expect(manager).not.toHaveBeenCalled();
            expect(unrelatedManager).not.toHaveBeenCalled();
            expect(unrelatedDeny).not.toHaveBeenCalled();
          } finally {
            manager.mockRestore();
          }
        }),
      ).rejects.toThrow(AuthorizationDeniedError);
      expect(await snapshot()).toEqual(before);
    });

    it('rolls back a caught substituted binding even after a valid append', async () => {
      await migrate();
      const f = await fixture();
      const before = await snapshot();
      await expect(
        f.run(async (handle, binding, tx) => {
          await f.writer.append(handle, binding, tx);
          await expect(
            f.writer.append(handle, { ...binding }, tx),
          ).rejects.toThrow('participation denied');
        }),
      ).rejects.toThrow(AuthorizationDeniedError);
      expect(await snapshot()).toEqual(before);
    });

    it('rolls back all new rows when the original decision expires before commit', async () => {
      await migrate();
      const f = await fixture();
      f.state.lifetime = 3000;
      const before = await snapshot();
      await expect(
        f.run(async (handle, binding, tx) => {
          await f.writer.append(handle, binding, tx);
          const allowed = await f.rights.evaluate.mock.results[0].value;
          await new Promise((resolve) =>
            setTimeout(
              resolve,
              Math.max(0, allowed!.expiresAt - Date.now() + 100),
            ),
          );
        }),
      ).rejects.toThrow('Correction Source-use expired or revoked.');
      expect(f.rights.recheck).toHaveBeenCalledTimes(1);
      expect(await snapshot()).toEqual(before);
    });

    it('serializes a rights revocation with protected writes and denies the next correction', async () => {
      await migrate();
      const f = await fixture();
      const staged = barrier<number>(),
        release = barrier<void>(),
        revoker = barrier<number>();
      const writerResult = expect(
        f.run(async (handle, binding, tx) => {
          await f.writer.append(handle, binding, tx);
          staged.resolve(await backend(f.work.manager(tx)));
          await release.promise;
        }),
      ).resolves.toBe(2);
      let revoked: Promise<unknown> | undefined;
      try {
        const blocker = await staged.promise;
        revoked = db.source.transaction(async (manager) => {
          revoker.resolve(await backend(manager));
          await manager.query(
            'UPDATE synthetic_correction_right SET revoked = true',
          );
        });
        await waitBlocked(await revoker.promise, blocker);
        expect((await snapshot()).events).toEqual([]);
      } finally {
        release.resolve();
        await writerResult;
        await revoked;
      }
      await expect(f.run(jest.fn())).rejects.toThrow(
        'Correction preparation unavailable.',
      );
      expect((await snapshot()).events).toHaveLength(1);
    }, 15000);
  },
);
