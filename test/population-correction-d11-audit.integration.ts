import { randomUUID } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import { PopulationD11Audit1795820000000 } from '../src/modules/audit/infrastructure/population-d11-audit.migration';
import { PopulationCorrectionD11Audit1800030000000 } from '../src/modules/audit/infrastructure/population-correction-d11-audit.migration';
import { PostgresPopulationD11Audit } from '../src/modules/audit/infrastructure/postgres-population-d11-audit';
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
  'Composed Population correction D11 (isolated PostgreSQL)',
  () => {
    let db: CitationProductionDatabase;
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
          PopulationD11Audit1795820000000,
          PopulationInitialRevision1800000000000,
          PopulationSuccessorRevision1800010000000,
          PopulationCitationRevision1800020000000,
        ],
      });
      await db.start();
      await db.seed();
      await db.source.transaction(async (manager) => {
        await nativeEvidence(manager);
        await manager.query(
          `INSERT INTO population_d11_audit_event
            (id,action,citation_event_id,actor_id,reason)
            VALUES ($1,'PopulationCitationEvidenceAppended','legacy-event',$2,'Historical evidence')
          `,
          [randomUUID(), SYNTHETIC_AUTHOR],
        );
        await manager.query(
          `INSERT INTO population_d11_audit_event
            (id,action,observation_id,actor_id,reason)
            VALUES ($1,'PopulationObservationAdmitted',$2,$3,'Historical admission')`,
          [randomUUID(), id, SYNTHETIC_AUTHOR],
        );
      });
      await db.source.transaction((manager) =>
        new PopulationCorrectionD11Audit1800030000000().up(
          manager.queryRunner!,
        ),
      );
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
        observations: await db.source.query(
          'SELECT * FROM population_observation ORDER BY id',
        ),
        revisions: await db.source.query(
          'SELECT * FROM population_revision ORDER BY revision_number',
        ),
        revisionHead: await db.source.query(
          'SELECT revision_number FROM population_revision_head',
        ),
        events: await db.source.query(
          'SELECT * FROM population_citation_event ORDER BY evidence_version',
        ),
        audit: await db.source.query(
          'SELECT * FROM population_d11_audit_event ORDER BY action, occurred_at',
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
      const audit = new PostgresPopulationD11Audit(authentication, work);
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
        audit,
        authentication,
        rights,
        policy,
      };
    }

    it('commits exact Citation and correction Audit together and hides provisional writes', async () => {
      const f = await fixture();
      const before = await snapshot();
      const decide = jest.spyOn(f.policy, 'evaluate');
      const effects = f.audit.correctionEffects(f.writer);
      await expect(
        f.run(async (handle, binding, tx) => {
          await effects.append(handle, binding, tx);
          const manager = f.work.manager(tx);
          const rows = await manager.query(
            `
          SELECT a.action, a.observation_id, a.revision_number, a.citation_event_id,
                 a.actor_id, a.source_id, a.reason, o.village_id, e.evidence_version,
                 a.occurred_at IS NOT NULL AS timestamped
          FROM population_d11_audit_event a
          JOIN population_citation_event e ON e.event_id = a.citation_event_id
          JOIN population_revision r ON (r.observation_id,r.revision_number) = (e.observation_id,e.revision_number)
          JOIN population_observation o ON o.id = r.observation_id
          WHERE a.citation_event_id = $1 ORDER BY a.action
        `,
            [binding.eventId],
          );
          expect(rows).toEqual(
            [
              'PopulationCitationEvidenceAppended',
              'PopulationRevisionCorrected',
            ].map((action) => ({
              action,
              observation_id: id,
              revision_number: 2,
              citation_event_id: binding.eventId,
              actor_id: SYNTHETIC_AUTHOR,
              source_id: sourceId.value,
              reason: binding.reason,
              village_id: target.villageId.value,
              evidence_version: '2',
              timestamped: true,
            })),
          );
          const [{ pid }] = await manager.query(
            'SELECT pg_backend_pid() AS pid',
          );
          const [other] = await db.source.query(
            'SELECT pg_backend_pid() AS pid',
          );
          expect(other.pid).not.toBe(pid);
          expect(await snapshot()).toEqual(before);
        }),
      ).resolves.toBe(2);
      const after = await snapshot();
      expect(after.revisions).toEqual([
        ...before.revisions,
        expect.objectContaining({ revision_number: 2 }),
      ]);
      expect(after.observations).toEqual(before.observations);
      expect(after.revisionHead).toEqual([{ revision_number: 2 }]);
      expect(after.events).toEqual([
        ...before.events,
        expect.objectContaining({ revision_number: 2, evidence_version: '2' }),
      ]);
      expect(after.heads).toEqual([{ evidence_version: '2' }]);
      expect(
        after.audit.filter(
          (entry: { revision_number: number | null }) =>
            entry.revision_number === null,
        ),
      ).toEqual(before.audit);
      expect(after.audit).toHaveLength(before.audit.length + 2);
      expect(decide.mock.calls.map(([request]) => request.operation)).toEqual([
        'Add / Correct Population',
        'Maintain Source Attribution',
      ]);
      expect(f.rights.evaluate).toHaveBeenCalledTimes(1);
      expect(f.rights.recheck).toHaveBeenCalledTimes(1);
    });

    it.each([
      { revisionNumber: 1 },
      { observationId: 'synthetic:other-observation' },
      { eventId: 'legacy-event' },
      { sourceId: 'synthetic:source/b' },
      { villageId: 'synthetic:v2' },
      { actorId: '00000000-0000-0000-0000-000000000000' },
      { evidenceVersion: 1 },
      { recordedAt: '2026-01-01T00:00:00.000000Z' },
    ])('rolls back a caught mismatched receipt %j', async (change) => {
      const f = await fixture();
      const before = await snapshot();
      await expect(
        f.run(async (handle, binding, tx) => {
          const receipt = await f.writer.append(handle, binding, tx);
          await expect(
            f.audit.appendCorrection(handle, binding, tx, {
              ...receipt,
              ...change,
            }),
          ).rejects.toThrow('Required Population correction Audit failed.');
        }),
      ).rejects.toThrow(AuthorizationDeniedError);
      expect(await snapshot()).toEqual(before);
    });

    it.each([
      'PopulationCitationEvidenceAppended',
      'PopulationRevisionCorrected',
    ])(
      'rolls back all new writes when the caller catches a failing %s insert',
      async (action) => {
        const f = await fixture();
        await db.source.query(`
          CREATE FUNCTION reject_test_correction_audit() RETURNS trigger LANGUAGE plpgsql AS $$
          BEGIN
            IF NEW.action = TG_ARGV[0] THEN RAISE EXCEPTION 'synthetic audit failure'; END IF;
            RETURN NEW;
          END
          $$;
          CREATE TRIGGER reject_test_correction_audit BEFORE INSERT ON population_d11_audit_event
          FOR EACH ROW EXECUTE FUNCTION reject_test_correction_audit('${action}');
        `);
        const before = await snapshot();
        const effects = f.audit.correctionEffects(f.writer);
        const deny = jest.spyOn(f.work, 'deny');
        await expect(
          f.run(async (handle, binding, tx) => {
            await expect(effects.append(handle, binding, tx)).rejects.toThrow(
              'Required Population correction Audit failed.',
            );
            expect(deny).toHaveBeenCalledWith(tx);
          }),
        ).rejects.toMatchObject({ code: '25P02' });
        expect(await snapshot()).toEqual(before);
      },
    );

    it('rolls back both Audit actions when the original final Source-use decision fails', async () => {
      const f = await fixture();
      const before = await snapshot();
      f.rights.recheck.mockResolvedValueOnce(false);
      const effects = f.audit.correctionEffects(f.writer);
      await expect(f.run(effects.append)).rejects.toThrow(
        'Correction Source-use expired or revoked.',
      );
      expect(f.rights.recheck).toHaveBeenCalledTimes(1);
      expect(await snapshot()).toEqual(before);
    });

    it('isolates copied, foreign, and closed handles without using the unrelated unit', async () => {
      const f = await fixture();
      const otherWork = new IdentityUnitOfWork(db.source);
      const otherAudit = new PostgresPopulationD11Audit(
        f.authentication,
        otherWork,
      );
      const manager = jest.spyOn(otherWork, 'manager');
      const deny = jest.spyOn(otherWork, 'deny');
      let afterClose!: () => Promise<void>;
      await expect(
        f.run(async (handle, binding, tx) => {
          const receipt = await f.writer.append(handle, binding, tx);
          const ownManager = jest.spyOn(f.work, 'manager').mockClear();
          await expect(
            f.audit.appendCorrection({ ...handle }, binding, tx, receipt),
          ).rejects.toThrow('participation denied');
          expect(ownManager).not.toHaveBeenCalled();
          ownManager.mockRestore();
          await otherWork.run(async (foreign) => {
            await expect(
              otherAudit.appendCorrection(handle, binding, foreign, receipt),
            ).rejects.toThrow('participation denied');
          });
          await f.audit.appendCorrection(handle, binding, tx, receipt);
          afterClose = () =>
            f.audit.appendCorrection(handle, binding, tx, receipt);
        }),
      ).resolves.toBe(2);
      await expect(afterClose()).rejects.toThrow('participation denied');
      expect(manager).not.toHaveBeenCalled();
      expect(deny).not.toHaveBeenCalled();
    });

    it('rejects stale revision and evidence heads before recording Audit', async () => {
      const f = await fixture();
      const before = await snapshot();
      for (const head of ['revision', 'evidence']) {
        await expect(
          f.run(async (handle, binding, tx) => {
            const receipt = await f.writer.append(handle, binding, tx);
            const manager = f.work.manager(tx);
            if (head === 'revision') {
              await manager.query(
                `
              INSERT INTO population_revision
                (observation_id, revision_number, village_id, population_count, reference_period_state,
                 reference_period_value, reference_period_precision, source_state, source_reference,
                 citation_context, contextual_evidence, definition, coverage, recorded_at)
              SELECT observation_id, 3, village_id, population_count + 1, reference_period_state,
                reference_period_value, reference_period_precision, source_state, source_reference,
                citation_context, contextual_evidence, definition, coverage, clock_timestamp()
              FROM population_revision WHERE observation_id = $1 AND revision_number = 2
            `,
                [id],
              );
              await manager.query(
                'UPDATE population_revision_head SET revision_number = 3 WHERE observation_id = $1',
                [id],
              );
            } else {
              await manager.query(
                'UPDATE population_citation_head SET evidence_version = 3 WHERE observation_id = $1',
                [id],
              );
            }
            await expect(
              f.audit.appendCorrection(handle, binding, tx, receipt),
            ).rejects.toThrow('Required Population correction Audit failed.');
          }),
        ).rejects.toThrow(AuthorizationDeniedError);
        expect(await snapshot()).toEqual(before);
      }
    });

    it('blocks the legacy Audit path for a successor and rejects a duplicate correction', async () => {
      const f = await fixture();
      const before = await snapshot();
      await expect(
        f.run(async (handle, binding, tx) => {
          const receipt = await f.writer.append(handle, binding, tx);
          f.audit.bindCitationActor(tx, binding.principal);
          await expect(
            f.audit.appendPopulation(
              target,
              {
                eventId: receipt.eventId,
                sourceId,
                actorId: receipt.actorId,
                evidenceVersion: receipt.evidenceVersion,
                reason: binding.reason,
              },
              tx,
            ),
          ).rejects.toThrow('Required Population Citation Audit failed.');
        }),
      ).rejects.toMatchObject({ code: '25P02' });
      expect(await snapshot()).toEqual(before);
      await expect(
        f.run(async (handle, binding, tx) => {
          const receipt = await f.writer.append(handle, binding, tx);
          await f.audit.appendCorrection(handle, binding, tx, receipt);
          await expect(
            f.audit.appendCorrection(handle, binding, tx, receipt),
          ).rejects.toThrow('Required Population correction Audit failed.');
        }),
      ).rejects.toMatchObject({ code: '25P02' });
      expect(await snapshot()).toEqual(before);
    });

    it('enforces the composite exact-Citation foreign key and preserves append-only history', async () => {
      const f = await fixture();
      await expect(
        f.run(f.audit.correctionEffects(f.writer).append),
      ).resolves.toBe(2);
      const before = await snapshot();
      // Use a valid successor on a second observation with an unrelated Citation
      // target to reach the composite constraint without a duplicate Audit key.
      await expect(
        db.source.transaction(async (manager) => {
          await manager.query(
            `
          INSERT INTO population_observation
            (id, village_id, population_count, reference_period_state, reference_period_value,
             reference_period_precision, source_state, contextual_evidence)
          SELECT 'synthetic:second', village_id, population_count, reference_period_state,
            reference_period_value, reference_period_precision, source_state, contextual_evidence
          FROM population_observation WHERE id = $1
        `,
            [id],
          );
          await manager.query(`
          INSERT INTO population_revision
            (observation_id, revision_number, village_id, population_count, reference_period_state,
             reference_period_value, reference_period_precision, source_state, contextual_evidence, recorded_at)
          SELECT observation_id, 2, village_id, population_count + 1, reference_period_state,
            reference_period_value, reference_period_precision, source_state, contextual_evidence, clock_timestamp()
          FROM population_revision WHERE observation_id = 'synthetic:second' AND revision_number = 1
        `);
          await manager.query(
            "UPDATE population_revision_head SET revision_number = 2 WHERE observation_id = 'synthetic:second'",
          );
          await manager.query(
            `
          INSERT INTO population_d11_audit_event
            (id, action, observation_id, revision_number, citation_event_id, source_id, actor_id, reason)
          VALUES ($1, 'PopulationRevisionCorrected', 'synthetic:second', 2, $2, $3, $4, 'Invalid correlation')
        `,
            [
              randomUUID(),
              before.events[1].event_id,
              sourceId.value,
              SYNTHETIC_AUTHOR,
            ],
          );
        }),
      ).rejects.toMatchObject({
        code: '23503',
        constraint: 'fk_population_d11_exact_citation',
      });
      await expect(
        db.source.transaction(async (manager) => {
          await manager.query(
            'UPDATE population_citation_head SET evidence_version = 3 WHERE observation_id = $1',
            [id],
          );
          await manager.query(
            `INSERT INTO population_citation_event
                (event_id, observation_id, revision_number, source_id, actor_id, evidence_version, reason)
              VALUES ('second-same-revision', $1, 2, $2, $3, 3, 'Synthetic duplicate')`,
            [id, sourceId.value, SYNTHETIC_AUTHOR],
          );
          await manager.query(
            `INSERT INTO population_d11_audit_event
                (id, action, observation_id, revision_number, citation_event_id, source_id, actor_id, reason)
              VALUES ($1, 'PopulationRevisionCorrected', $2, 2, 'second-same-revision', $3, $4, 'Synthetic duplicate')`,
            [randomUUID(), id, sourceId.value, SYNTHETIC_AUTHOR],
          );
        }),
      ).rejects.toMatchObject({
        code: '23505',
        constraint: 'uq_population_d11_correction',
      });
      await expect(
        db.source.query(
          "DELETE FROM population_d11_audit_event WHERE action = 'PopulationRevisionCorrected'",
        ),
      ).rejects.toMatchObject({ code: '55000' });
      expect(await snapshot()).toEqual(before);
    });
  },
);
