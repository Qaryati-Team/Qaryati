/** Real production persistence/Audit and IAM; reservation and U04 decisions are
 * explicitly SYNTHETIC test participants, NOT PR #128 lifecycle integration. */
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import type {
  TransactionContext,
  TrustedExecutionContext,
} from '../src/common/application/security-context';
import {
  AuthenticationService,
  SessionIssuer,
} from '../src/modules/identity/application/authentication';
import { PolicyDecision } from '../src/modules/identity/application/policy';
import {
  AuthorityEntity,
  IDENTITY_ENTITIES,
} from '../src/modules/identity/infrastructure/entities';
import { IdentityStore } from '../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import { PostgresPopulationD11Audit } from '../src/modules/audit/infrastructure/postgres-population-d11-audit';
import type { AuthenticatedCitationPersistenceAudit } from '../src/modules/sources/application/citation-persistence.ports';
import { PopulationD11Audit1795820000000 } from '../src/modules/audit/infrastructure/population-d11-audit.migration';
import {
  AdmitPopulationObservationHandler,
  type AdmitPopulationObservationCommand,
} from '../src/modules/population/application';
import type {
  InitialPopulationBinding,
  InitialPopulationCitationReceipt,
} from '../src/modules/population/application/initial-population-admission.ports';
import {
  PopulationObservation,
  PopulationObservationId,
  PopulationSubmissionIntent,
  PopulationReferencePeriodPrecision,
  PopulationContextEvidenceAssessment,
  PopulationCount,
  PopulationReferencePeriod,
  PopulationSourceContext,
} from '../src/modules/population/domain';
import { VillageId } from '../src/modules/village/domain';
import { InitialPopulationUnitOfWork } from '../src/modules/population/infrastructure/initial-population-unit-of-work';
import { PolicyPopulationAuthorization } from '../src/modules/population/infrastructure/population-policy.adapter';
import {
  POPULATION_ENTITIES,
  TypeOrmPopulationObservationRepository,
} from '../src/modules/population/infrastructure/persistence';
import { SourceId } from '../src/modules/sources/domain';
import { TypeOrmCitationEvidenceRepository } from '../src/modules/sources/infrastructure/persistence/typeorm-citation-evidence.repository';
import {
  createInitialPopulationCitationParticipation,
  type InitialCitationEvidencePreparation,
} from '../src/modules/sources/infrastructure/initial-population-citation-participation';
import {
  CitationProductionDatabase,
  citationDatabaseEnabled,
} from './support/citation-production-database';
import { authority } from './support/identity-fixture';
import type { PolicyRequest } from '../src/modules/identity/domain/authorization';

const postgres = citationDatabaseEnabled(process.env)
  ? describe
  : describe.skip;
type Failure =
  | 'source-denied'
  | 'source-revoked'
  | 'source-expired'
  | 'final-source-sql'
  | 'citation-audit'
  | 'admission-audit'
  | 'caught-sql'
  | 'missing-assessment';
postgres(
  'Initial Population native Citation participation on real PostgreSQL',
  () => {
    let db: CitationProductionDatabase;
    beforeAll(async () => {
      db = new CitationProductionDatabase(process.env);
      db.source.setOptions({
        entities: [
          ...(db.source.options.entities as []),
          ...IDENTITY_ENTITIES,
          ...POPULATION_ENTITIES,
        ],
        migrations: [
          ...(db.source.options.migrations as []),
          PopulationD11Audit1795820000000,
        ],
      });
      await db.start();
      await db.seed();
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
    }, 30000);
    afterAll(async () => {
      if (db) await db.close();
    });

    async function fixture(
      failure?: Failure,
      grantMode: 'exact' | 'village-only' | 'population-only' = 'exact',
      evidence?: InitialCitationEvidencePreparation,
      suppliedId?: PopulationObservationId,
      returnedBinding?: (
        binding: InitialPopulationBinding,
      ) => InitialPopulationBinding,
    ) {
      const work = new IdentityUnitOfWork(db.source),
        store = new IdentityStore(db.source, work),
        auth = new AuthenticationService(store),
        policy = new PolicyDecision(auth, store, work);
      const actorId = randomUUID(),
        eventId = `synthetic:${randomUUID()}`,
        observationId =
          suppliedId ??
          PopulationObservationId.from(`synthetic:${randomUUID()}`);
      await db.source.query(
        "INSERT INTO iam_principal(id,kind) VALUES($1,'human')",
        [actorId],
      );
      const session = await new SessionIssuer(store, () => true).issue(
        actorId,
        60000,
      );
      const resolved = await auth.authenticate(`Bearer ${session.token}`);
      if (resolved.status !== 'authenticated')
        throw new Error('Fixture authentication');
      const sourceId = SourceId.from('synthetic:source/a');
      const populationRequest: PolicyRequest = {
        operation: 'Add / Correct Population',
        permission: 'W',
        informationType: 'Population Information',
        scope: { kind: 'village', villageId: 'synthetic:v1' },
      };
      const citationRequest: PolicyRequest = {
        operation: 'Maintain Source Attribution',
        permission: 'W',
        informationType: 'Source Attribution',
        scope:
          grantMode === 'village-only'
            ? { kind: 'village', villageId: 'synthetic:v1' }
            : {
                kind: 'object',
                villageId: 'synthetic:v1',
                objectType: 'population-observation',
                objectId: observationId.value,
              },
      };
      const grantIds: string[] = [];
      for (const request of grantMode === 'population-only'
        ? [populationRequest]
        : [populationRequest, citationRequest]) {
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
      const audit = new PostgresPopulationD11Audit(auth, work),
        repo = new TypeOrmPopulationObservationRepository(work);
      // Trusted test composition through the application port. Every method
      // still delegates to actual PostgreSQL D11 persistence, never a no-op.
      const citationAudit: AuthenticatedCitationPersistenceAudit = {
        bindCitationActor: (...args) => audit.bindCitationActor(...args),
        appendPopulation: (...args) => audit.appendPopulation(...args),
        appendKnowledge: (...args) => audit.appendKnowledge(...args),
      };
      const order: string[] = [],
        identities: unknown[] = [],
        decision = Object.freeze({});
      let original: InitialPopulationBinding | undefined,
        originalSource: object | undefined,
        valid = true,
        expiresAt = Date.now() + 60000,
        prepared = false,
        writesObserved = false,
        injectedFailure = false,
        finalizing = false;
      let beforeFinal: (
        tx: TransactionContext,
      ) => Promise<void> = async () => {};
      let beforeInsert: (
        tx: TransactionContext,
      ) => Promise<void> = async () => {};
      const participants = createInitialPopulationCitationParticipation({
        work,
        authentication: auth,
        policy,
        audit: citationAudit,
        eventIds: { next: () => eventId },
        evidence,
        // Synthetic reservation binding only, no original-grant or lifecycle claim.
        reservation: {
          lockAndAuthorize: async (binding, tx) => {
            original = binding;
            work.manager(tx);
            order.push('reservation');
            // Registered in the business phase, BEFORE the pure Source-use final
            // participant. Mutation happens only after normal checks/constraints.
            work.registerAuthorization(tx, async () => {
              finalizing = true;
              if (failure === 'source-revoked') {
                valid = false;
                injectedFailure = true;
              }
              if (failure === 'source-expired') {
                await work
                  .manager(tx)
                  .query(
                    'SELECT pg_sleep(GREATEST(0,($1::double precision/1000)-EXTRACT(EPOCH FROM clock_timestamp()))+0.02)',
                    [expiresAt],
                  );
                injectedFailure = true;
              }
            });
            return {
              status: 'locked',
              binding: returnedBinding ? returnedBinding(binding) : binding,
            };
          },
          stageConsumption: async (binding, tx) => {
            expect(binding).toBe(original);
            const manager = work.manager(tx);
            const rows = await manager.query(
              'SELECT e.event_id,e.observation_id,e.evidence_version,h.evidence_version head FROM population_citation_event e JOIN population_citation_head h USING(observation_id) WHERE e.event_id=$1',
              [eventId],
            );
            expect(rows).toEqual([
              {
                event_id: eventId,
                observation_id: observationId.value,
                evidence_version: '1',
                head: '1',
              },
            ]);
            expect(
              await manager.query(
                'SELECT action FROM population_d11_audit_event WHERE observation_id=$1 OR citation_event_id=$2 ORDER BY action',
                [observationId.value, eventId],
              ),
            ).toEqual([
              { action: 'PopulationCitationEvidenceAppended' },
              { action: 'PopulationObservationAdmitted' },
            ]);
            expect(
              await db.source.query(
                'SELECT id FROM population_observation WHERE id=$1',
                [observationId.value],
              ),
            ).toEqual([]);
            writesObserved = true;
            if (failure === 'caught-sql') {
              try {
                await manager.query('SELECT 1/0');
              } catch {
                /* Deliberately caught test SQL error. */
                injectedFailure = true;
              }
            }
            await beforeFinal(tx);
            return async () => true;
          },
        },
        sourceUse: {
          evaluate: async (binding, source, tx) => {
            expect(binding).toBe(original);
            expect(binding.principal).toBe(resolved.principal);
            expect(binding.sourceId).toBe(sourceId);
            expect(binding.observationId).toBe(observationId);
            expect(source.purpose).toBe('citation-attachment');
            expect(binding.purpose).toBe('initial-population-admission');
            expect(source.target.kind).toBe('population-observation');
            expect(
              await work
                .manager(tx)
                .query('SELECT id FROM population_observation WHERE id=$1', [
                  observationId.value,
                ]),
            ).toEqual([]);
            identities.push(
              work.manager(tx),
              work.manager(tx).queryRunner,
              work.manager(tx).connection,
            );
            originalSource = source;
            order.push('source-use');
            prepared = true;
            if (failure === 'source-denied') {
              injectedFailure = true;
              return { status: 'denied' };
            }
            const [{ now }] = await work
              .manager(tx)
              .query('SELECT clock_timestamp() now');
            expiresAt =
              now.getTime() + (failure === 'source-expired' ? 3000 : 60000);
            return { status: 'allowed', binding: source, decision, expiresAt };
          },
          recheck: async (d, b, s, tx) => {
            if (failure === 'final-source-sql' && finalizing) {
              try {
                await work.manager(tx).query('SELECT 1/0');
              } catch {
                injectedFailure = true;
              }
              // Deliberately false "success" from a hostile synthetic provider.
              return true;
            }
            return (
              d === decision &&
              b === original &&
              s === originalSource &&
              valid &&
              work.manager(tx) === identities[0]
            );
          },
        },
      });
      const originalCitation = audit.appendPopulation.bind(audit),
        originalAdmission = audit.appendObservationAdmitted.bind(audit);
      jest
        .spyOn(audit, 'appendPopulation')
        .mockImplementation(async (t, e, tx) => {
          expect(work.manager(tx)).toBe(identities[0]);
          expect(work.manager(tx).queryRunner).toBe(identities[1]);
          await originalCitation(t, e, tx);
          if (failure === 'citation-audit') {
            injectedFailure = true;
            throw new Error('Synthetic required Citation Audit failure');
          }
        });
      jest
        .spyOn(audit, 'appendObservationAdmitted')
        .mockImplementation(async (input) => {
          await originalAdmission(input);
          if (failure === 'admission-audit') {
            injectedFailure = true;
            throw new Error('Synthetic required Admission Audit failure');
          }
        });
      const consumer = {
        reservation: participants.reservation,
        citation: { ...participants.citation },
      };
      const assessed: object[] = [];
      const assessmentReceipts: InitialPopulationCitationReceipt[] = [];
      const handler = new AdmitPopulationObservationHandler({
        principalResolver: {
          resolve: async () => ({
            status: 'resolved',
            principal: resolved.principal,
          }),
        },
        authorization: new PolicyPopulationAuthorization(policy),
        unitOfWork: new InitialPopulationUnitOfWork(work),
        idSupplier: { next: () => observationId },
        repository: {
          insert: async (o, tx) => {
            order.push('insert');
            await beforeInsert(tx);
            await repo.insert(o, tx);
          },
          findInVillage: repo.findInVillage.bind(repo),
        },
        audit,
        initialAdmission: consumer,
        contextualEvidenceAssessor: evidence
          ? {
              assess: async (request) => {
                assessed.push(request.evidence.snapshot);
                return {
                  status: 'sufficient',
                  request,
                  proof: Object.freeze({}),
                };
              },
              recheck: async (request, _proof, receipt) => {
                assessmentReceipts.push(receipt);
                return (
                  request.evidence.snapshot === assessed[0] &&
                  receipt.eventId === eventId &&
                  receipt.evidenceVersion === 1
                );
              },
            }
          : undefined,
      });
      const command: AdmitPopulationObservationCommand = {
        intent: PopulationSubmissionIntent.NewObservation,
        villageId: 'synthetic:v1',
        count: '123',
        referencePeriod:
          failure === 'missing-assessment' || evidence
            ? { state: 'unknown' }
            : {
                state: 'known',
                value: '2000',
                precision: PopulationReferencePeriodPrecision.Year,
              },
        source: {
          state: 'traceable',
          sourceReference: 'Synthetic assertion',
          citationContext: 'Synthetic context',
        },
        contextualEvidence: PopulationContextEvidenceAssessment.Insufficient,
        changeReason: 'Synthetic admission',
      };
      const target = {
        reservationId: `synthetic:${randomUUID()}`,
        observationId,
        sourceId,
      };
      const execute = () =>
        handler.executeReserved(
          command,
          resolved.context as TrustedExecutionContext,
          target,
        );
      async function durable() {
        return {
          observations: await db.source.query(
            'SELECT id FROM population_observation WHERE id=$1',
            [observationId.value],
          ),
          events: await db.source.query(
            'SELECT event_id FROM population_citation_event WHERE observation_id=$1',
            [observationId.value],
          ),
          heads: await db.source.query(
            'SELECT evidence_version FROM population_citation_head WHERE observation_id=$1',
            [observationId.value],
          ),
          audit: await db.source.query(
            'SELECT action FROM population_d11_audit_event WHERE observation_id=$1 OR citation_event_id=$2',
            [observationId.value, eventId],
          ),
        };
      }
      return {
        work,
        handler,
        execute,
        durable,
        eventId,
        observationId,
        consumer,
        assessed,
        assessmentReceipts,
        prepared: () => prepared,
        writesObserved: () => writesObserved,
        injectedFailure: () => injectedFailure,
        finalizing: () => finalizing,
        order,
        grantIds,
        participants,
        target,
        auth,
        audit,
        resolved,
        citationAudit,
        setBeforeFinal: (fn: typeof beforeFinal) => {
          beforeFinal = fn;
        },
        setBeforeInsert: (fn: typeof beforeInsert) => {
          beforeInsert = fn;
        },
      };
    }
    it('commits native initial Citation and separate real typed Audits with staged rows invisible outside the physical owner', async () => {
      const f = await fixture();
      expect(f.citationAudit).not.toBeInstanceOf(PostgresPopulationD11Audit);
      const result = await f.execute();
      expect(result.citation).toEqual({
        kind: 'population-citation-event',
        eventId: f.eventId,
        evidenceVersion: 1,
      });
      expect(f.writesObserved()).toBe(true);
      expect(f.order).toEqual(['reservation', 'source-use', 'insert']);
      const persisted = await f.durable();
      expect(persisted.observations).toEqual([{ id: f.observationId.value }]);
      expect(persisted.events).toEqual([{ event_id: f.eventId }]);
      expect(persisted.heads).toEqual([{ evidence_version: '1' }]);
      expect(persisted.audit).toHaveLength(2);
    });
    it('rejects a different valid SourceId after real Citation and Audit staging and rolls back despite a caught Audit failure', async () => {
      const f = await fixture();
      const original = f.consumer.citation.appendInitial;
      const otherSource = SourceId.from('synthetic:source/b');
      expect(
        await db.source.query('SELECT id FROM information_source WHERE id=$1', [
          otherSource.value,
        ]),
      ).toEqual([{ id: otherSource.value }]);
      let staged = false,
        rejected = false,
        sourceLookupCompleted = false;
      let lookupParameters: unknown[] | undefined;
      f.consumer.citation.appendInitial = async (
        prepared,
        observation,
        version,
        reason,
        tx,
      ) => {
        const receipt = await original(
          prepared,
          observation,
          version,
          reason,
          tx,
        );
        const manager = f.work.manager(tx);
        expect(
          await manager.query(
            'SELECT event_id,observation_id,source_id,actor_id FROM population_citation_event WHERE event_id=$1',
            [receipt.eventId],
          ),
        ).toEqual([
          {
            event_id: f.eventId,
            observation_id: observation.id.value,
            source_id: f.target.sourceId.value,
            actor_id: f.auth.actor(f.resolved.principal)!.id,
          },
        ]);
        expect(
          await manager.query(
            'SELECT evidence_version FROM population_citation_head WHERE observation_id=$1',
            [observation.id.value],
          ),
        ).toEqual([{ evidence_version: '1' }]);
        expect(
          await manager.query(
            'SELECT action FROM population_d11_audit_event WHERE citation_event_id=$1',
            [receipt.eventId],
          ),
        ).toEqual([{ action: 'PopulationCitationEvidenceAppended' }]);
        staged = true;
        const query = manager.query.bind(manager);
        const lookup = jest
          .spyOn(manager, 'query')
          .mockImplementation(async (sql, parameters) => {
            const rows = await query(sql, parameters);
            if (
              sql.includes('FROM population_citation_event e') &&
              sql.includes('AND e.source_id=$5')
            ) {
              sourceLookupCompleted = Array.isArray(rows) && rows.length === 0;
              lookupParameters = parameters;
            }
            return rows;
          });
        try {
          await f.audit.appendPopulation(
            {
              kind: 'population',
              observationId: observation.id,
              villageId: observation.villageId,
            },
            {
              eventId: receipt.eventId,
              sourceId: otherSource,
              evidenceVersion: 1,
              actorId: f.auth.actor(f.resolved.principal)!.id,
              reason,
            },
            tx,
          );
        } catch (error) {
          rejected =
            error instanceof Error &&
            error.message === 'Required Population Citation Audit failed.';
        } finally {
          lookup.mockRestore();
        }
        // Ignore the caught failure; the actual Audit provider must poison tx.
        return receipt;
      };
      await expect(f.execute()).rejects.toThrow();
      expect(staged).toBe(true);
      expect(rejected).toBe(true);
      expect(sourceLookupCompleted).toBe(true);
      expect(lookupParameters).toEqual([
        f.eventId,
        f.observationId.value,
        'synthetic:v1',
        f.auth.actor(f.resolved.principal)!.id,
        otherSource.value,
      ]);
      expect(await f.durable()).toEqual({
        observations: [],
        events: [],
        heads: [],
        audit: [],
      });
    });
    it('missing actor-binding capability denies before reservation and protected Source reads with durable state unchanged', async () => {
      const f = await fixture();
      Object.assign(f.citationAudit, { bindCitationActor: undefined });
      const bind = jest.spyOn(f.audit, 'bindCitationActor');
      const append = jest.spyOn(f.audit, 'appendPopulation');
      await expect(f.execute()).rejects.toThrow();
      expect(f.order).toEqual([]);
      expect(f.prepared()).toBe(false);
      expect(bind).not.toHaveBeenCalled();
      expect(append).not.toHaveBeenCalled();
      expect(await f.durable()).toEqual({
        observations: [],
        events: [],
        heads: [],
        audit: [],
      });
    });
    it.each(['forged', 'substituted'] as const)(
      'real Audit rejects %s actor binding through the application port after observation staging and rolls back',
      async (mode) => {
        const f = await fixture();
        const otherId = randomUUID();
        await db.source.query(
          "INSERT INTO iam_principal(id,kind) VALUES($1,'human')",
          [otherId],
        );
        const session = await new SessionIssuer(
          new IdentityStore(db.source, f.work),
          () => true,
        ).issue(otherId, 60000);
        const other = await f.auth.authenticate(`Bearer ${session.token}`);
        if (other.status !== 'authenticated')
          throw new Error('Fixture authentication');
        let stagedObservation = false;
        let bindingError: unknown;
        const append = jest.spyOn(f.audit, 'appendPopulation');
        const bind = jest
          .spyOn(f.citationAudit, 'bindCitationActor')
          .mockImplementation((tx, principal) => {
            try {
              f.audit.bindCitationActor(
                tx,
                mode === 'forged' ? ({} as never) : principal,
              );
            } catch (error) {
              bindingError = error;
              throw error;
            }
          });
        const originalAppend = f.consumer.citation.appendInitial;
        f.consumer.citation.appendInitial = async (...args) => {
          const tx = args[4],
            manager = f.work.manager(tx);
          const rows = await manager.query(
            'SELECT id FROM population_observation WHERE id=$1 AND village_id=$2',
            [f.observationId.value, 'synthetic:v1'],
          );
          if (rows.length !== 1 || rows[0].id !== f.observationId.value)
            throw new Error('Expected staged observation');
          stagedObservation = true;
          if (mode === 'substituted')
            f.audit.bindCitationActor(tx, other.principal);
          return originalAppend(...args);
        };
        await expect(f.execute()).rejects.toThrow();
        expect(stagedObservation).toBe(true);
        expect(f.prepared()).toBe(true);
        expect(bind).toHaveBeenCalledTimes(1);
        expect(bindingError).toEqual(
          new Error('Required Population D11 actor binding failed.'),
        );
        expect(append).not.toHaveBeenCalled();
        expect(await f.durable()).toEqual({
          observations: [],
          events: [],
          heads: [],
          audit: [],
        });
      },
    );
    it('commits with an equivalent distinct reservation binding and canonical initial Source-use ownership', async () => {
      let original!: InitialPopulationBinding,
        returned!: InitialPopulationBinding;
      const f = await fixture(
        undefined,
        'exact',
        undefined,
        undefined,
        (binding) => {
          original = binding;
          returned = Object.freeze({
            ...binding,
            sourceId: SourceId.from(binding.sourceId.value),
            observationId: PopulationObservationId.from(
              binding.observationId.value,
            ),
            villageId: VillageId.from(binding.villageId.value),
          });
          return returned;
        },
      );
      const result = await f.execute();
      expect(returned).not.toBe(original);
      expect(returned.sourceId).not.toBe(original.sourceId);
      expect(returned.observationId).not.toBe(original.observationId);
      expect(returned.villageId).not.toBe(original.villageId);
      expect(f.writesObserved()).toBe(true);
      expect(result.citation).toEqual({
        kind: 'population-citation-event',
        eventId: f.eventId,
        evidenceVersion: 1,
      });
      expect((await f.durable()).events).toEqual([{ event_id: f.eventId }]);
    });
    it.each([
      'source-denied',
      'source-revoked',
      'source-expired',
      'final-source-sql',
      'citation-audit',
      'admission-audit',
      'caught-sql',
      'missing-assessment',
    ] as const)(
      'rolls back observation Citation head and typed Audit on %s',
      async (failure) => {
        const f = await fixture(failure);
        await expect(f.execute()).rejects.toThrow();
        if (failure === 'missing-assessment') expect(f.order).toEqual([]);
        else expect(f.injectedFailure()).toBe(true);
        if (
          [
            'source-revoked',
            'source-expired',
            'final-source-sql',
            'caught-sql',
          ].includes(failure)
        ) {
          expect(f.prepared()).toBe(true);
          expect(f.writesObserved()).toBe(true);
        }
        if (
          ['source-revoked', 'source-expired', 'final-source-sql'].includes(
            failure,
          )
        )
          expect(f.finalizing()).toBe(true);
        expect(await f.durable()).toEqual({
          observations: [],
          events: [],
          heads: [],
          audit: [],
        });
      },
    );
    it.each(['village-only', 'population-only'] as const)(
      'denies %s Source Attribution authority before protected Source-use',
      async (mode) => {
        const f = await fixture(undefined, mode);
        await expect(f.execute()).rejects.toThrow();
        expect(f.prepared()).toBe(false);
        expect(f.order).toEqual(['reservation']);
        expect(await f.durable()).toEqual({
          observations: [],
          events: [],
          heads: [],
          audit: [],
        });
      },
    );
    it('SEC-02 revocation after staged real Audits rejects and rolls back the IAM mutation', async () => {
      const f = await fixture();
      f.setBeforeFinal(async (tx) => {
        await f.work
          .manager(tx)
          .query('UPDATE iam_authority SET revoked=true WHERE id=$1', [
            f.grantIds[1],
          ]);
      });
      await expect(f.execute()).rejects.toThrow();
      expect(f.writesObserved()).toBe(true);
      expect(
        await db.source.query('SELECT revoked FROM iam_authority WHERE id=$1', [
          f.grantIds[1],
        ]),
      ).toEqual([{ revoked: false }]);
      expect(await f.durable()).toEqual({
        observations: [],
        events: [],
        heads: [],
        audit: [],
      });
    });
    it('replay conflicts without changing the committed immutable observation Citation or Audits', async () => {
      const f = await fixture();
      await f.execute();
      const before = await f.durable();
      await expect(f.execute()).rejects.toThrow();
      expect(await f.durable()).toEqual(before);
    });
    it('rejects initial zero-version CAS against a real staged event and head and rolls back both streams', async () => {
      const f = await fixture();
      const append = f.consumer.citation.appendInitial;
      let staged = false;
      f.consumer.citation.appendInitial = async (
        prepared,
        observation,
        version,
        reason,
        tx,
      ) => {
        f.audit.bindCitationActor(tx, f.resolved.principal);
        // Test-only conflicting writer guard after successful real prepare();
        // no production authorization or historical rights are supplied here.
        const repo = new TypeOrmCitationEvidenceRepository(
          f.work,
          {
            authorize: async () => ({
              actorId: f.auth.actor(f.resolved.principal)!.id,
            }),
            participates: async () => true,
            recheck: async () => true,
          },
          f.audit,
        );
        await repo.appendPopulation(
          {
            kind: 'population',
            observationId: observation.id,
            villageId: observation.villageId,
          },
          {
            eventId: `${f.eventId}:existing`,
            sourceId: f.target.sourceId,
            expectedEvidenceVersion: 0,
            reason,
          },
          f.resolved.principal,
          tx,
        );
        staged = true;
        return append(prepared, observation, version, reason, tx);
      };
      await expect(f.execute()).rejects.toThrow('unavailable');
      expect(staged).toBe(true);
      expect(await f.durable()).toEqual({
        observations: [],
        events: [],
        heads: [],
        audit: [],
      });
      expect(
        await db.source.query(
          'SELECT citation_event_id FROM population_d11_audit_event WHERE citation_event_id=$1',
          [`${f.eventId}:existing`],
        ),
      ).toEqual([]);
    });
    it('PA-08 retains the exact trusted evidence snapshot through assessment and actual stored receipt', async () => {
      const snapshot = Object.freeze({ synthetic: true });
      let planned = '';
      let checked = false;
      const f = await fixture(undefined, 'exact', {
        prepare: async (context) => {
          planned = context.eventId;
          return snapshot;
        },
        recheck: async (s, context, receipt) => {
          checked =
            s === snapshot &&
            context.eventId === planned &&
            receipt.eventId === planned &&
            receipt.evidenceVersion === 1;
          return checked;
        },
      });
      await f.execute();
      expect(f.assessed).toEqual([snapshot]);
      expect(f.assessed[0]).toBe(snapshot);
      expect(checked).toBe(true);
      expect(f.writesObserved()).toBe(true);
    });
    it('rejects append before the exact prepared observation exists without creating evidence or Audit', async () => {
      const f = await fixture();
      const prepare = f.consumer.citation.prepare;
      let rejected = false;
      f.consumer.citation.prepare = async (binding, tx) => {
        const prepared = await prepare(binding, tx);
        if (prepared.status !== 'prepared')
          throw new Error('Fixture prepare unavailable');
        const admitted = PopulationObservation.admit({
          id: binding.observationId,
          villageId: binding.villageId,
          count: PopulationCount.from('123'),
          referencePeriod: PopulationReferencePeriod.known({
            value: '2000',
            precision: PopulationReferencePeriodPrecision.Year,
          }),
          source: PopulationSourceContext.traceable({
            sourceReference: 'Synthetic',
            citationContext: 'Synthetic',
          }),
          contextualEvidence: PopulationContextEvidenceAssessment.Insufficient,
        });
        if (!('observation' in admitted))
          throw new Error('Fixture admission invalid');
        try {
          await f.participants.citation.appendInitial(
            prepared,
            admitted.observation,
            0,
            'Synthetic',
            tx,
          );
        } catch {
          rejected = true;
        }
        return prepared;
      };
      await expect(f.execute()).rejects.toThrow();
      expect(rejected).toBe(true);
      expect(await f.durable()).toEqual({
        observations: [],
        events: [],
        heads: [],
        audit: [],
      });
    });
    it('independent connections block on the native observation and reject the losing initial writer without leaking partial effects', async () => {
      const first = await fixture(),
        second = await fixture(
          undefined,
          'exact',
          undefined,
          first.observationId,
        );
      function signal<T>() {
        let resolve!: (v: T) => void;
        const promise = new Promise<T>((yes) => {
          resolve = yes;
        });
        return { promise, resolve };
      }
      const holder = signal<number>(),
        waiter = signal<number>(),
        release = signal<void>();
      const bounded = <T>(promise: Promise<T>) =>
        new Promise<T>((resolve, reject) => {
          const timer = setTimeout(
            () => reject(new Error('Bounded coordination timeout')),
            4000,
          );
          promise.then(
            (value) => {
              clearTimeout(timer);
              resolve(value);
            },
            (error) => {
              clearTimeout(timer);
              reject(error);
            },
          );
        });
      first.setBeforeFinal(async (tx) => {
        const [{ pid }] = await first.work
          .manager(tx)
          .query('SELECT pg_backend_pid() pid');
        holder.resolve(pid);
        await bounded(release.promise);
      });
      second.setBeforeInsert(async (tx) => {
        const [{ pid }] = await second.work
          .manager(tx)
          .query('SELECT pg_backend_pid() pid');
        waiter.resolve(pid);
      });
      const a = first.execute();
      void a.catch(() => undefined);
      let b: ReturnType<typeof second.execute> | undefined;
      try {
        const holderPid = await bounded(holder.promise);
        b = second.execute();
        void b.catch(() => undefined);
        const waiterPid = await bounded(waiter.promise);
        expect(waiterPid).not.toBe(holderPid);
        const deadline = Date.now() + 2500;
        let blocked = false;
        while (Date.now() < deadline) {
          const [row] = await db.source.query(
            'SELECT $1::int=ANY(pg_blocking_pids($2::int)) blocked',
            [holderPid, waiterPid],
          );
          if (row.blocked) {
            blocked = true;
            break;
          }
          await delay(20);
        }
        expect(blocked).toBe(true);
        release.resolve();
        await a;
        await expect(b).rejects.toThrow('observation-id-conflict');
        const rows = await first.durable();
        expect(rows.events).toEqual([{ event_id: first.eventId }]);
        expect(rows.heads).toEqual([{ evidence_version: '1' }]);
        expect(rows.audit).toHaveLength(2);
        expect(
          await db.source.query(
            'SELECT event_id FROM population_citation_event WHERE event_id=$1',
            [second.eventId],
          ),
        ).toEqual([]);
        expect(
          await db.source.query(
            'SELECT citation_event_id FROM population_d11_audit_event WHERE citation_event_id=$1',
            [second.eventId],
          ),
        ).toEqual([]);
        await db.source.transaction(async (manager) => {
          await manager.query("SET LOCAL lock_timeout='1000ms'");
          expect(
            await manager.query(
              'SELECT id FROM population_observation WHERE id=$1 FOR UPDATE',
              [first.observationId.value],
            ),
          ).toEqual([{ id: first.observationId.value }]);
        });
      } finally {
        release.resolve();
        await Promise.allSettled([a, ...(b ? [b] : [])]);
      }
    });
    it('PA-08 substituted evidence recognition rejects after staged writes and rolls back', async () => {
      let reached = false;
      const f = await fixture(undefined, 'exact', {
        prepare: async () => Object.freeze({ synthetic: true }),
        recheck: async () => {
          reached = true;
          return false;
        },
      });
      await expect(f.execute()).rejects.toThrow('unavailable');
      expect(reached).toBe(true);
      expect(f.writesObserved()).toBe(true);
      expect(await f.durable()).toEqual({
        observations: [],
        events: [],
        heads: [],
        audit: [],
      });
    });
    it('PA-08 rejects a substituted receipt after real initial Citation and typed Audits are staged', async () => {
      const snapshot = Object.freeze({
        synthetic: 'original assessed evidence',
      });
      let originalReceipt: InitialPopulationCitationReceipt | undefined;
      let originalEvidenceAccepted = false;
      const f = await fixture(undefined, 'exact', {
        prepare: async () => snapshot,
        recheck: async (s, context, receipt) => {
          originalEvidenceAccepted =
            s === snapshot &&
            receipt === originalReceipt &&
            receipt.eventId === context.eventId &&
            receipt.evidenceVersion === 1;
          return originalEvidenceAccepted;
        },
      });
      const append = f.consumer.citation.appendInitial;
      let substituted: InitialPopulationCitationReceipt | undefined;
      f.consumer.citation.appendInitial = async (...args) => {
        originalReceipt = await append(...args);
        // A distinct, structurally valid receipt crosses the REAL merged
        // PA-08 assessment boundary; the staged event remains the original.
        substituted = Object.freeze({
          ...originalReceipt,
          eventId: `synthetic:substituted:${randomUUID()}`,
        });
        return substituted;
      };
      await expect(f.execute()).rejects.toThrow('unavailable');
      expect(originalReceipt).toEqual({
        kind: 'population-citation-event',
        eventId: f.eventId,
        evidenceVersion: 1,
      });
      expect(substituted).toBeDefined();
      expect(substituted).not.toBe(originalReceipt);
      expect(substituted!.eventId).not.toBe(originalReceipt!.eventId);
      expect(f.assessed).toEqual([snapshot]);
      expect(f.assessed[0]).toBe(snapshot);
      expect(originalEvidenceAccepted).toBe(true);
      expect(f.writesObserved()).toBe(true);
      expect(f.assessmentReceipts).toHaveLength(1);
      expect(f.assessmentReceipts[0]).toEqual(substituted);
      expect(await f.durable()).toEqual({
        observations: [],
        events: [],
        heads: [],
        audit: [],
      });
    });
    it.each([
      'copied-preparation',
      'wrong-village',
      'duplicate-append',
    ] as const)(
      'rejects %s and rolls back participant failure',
      async (mode) => {
        const f = await fixture();
        const append = f.consumer.citation.appendInitial;
        let rejected = false;
        f.consumer.citation.appendInitial = async (
          prepared,
          observation,
          version,
          reason,
          tx,
        ) => {
          try {
            if (mode === 'duplicate-append')
              await append(prepared, observation, version, reason, tx);
            const wrong = PopulationObservation.admit({
              ...observation,
              villageId: VillageId.from('synthetic:v2'),
            });
            if (!('observation' in wrong))
              throw new Error('Fixture observation invalid');
            const target =
              mode === 'wrong-village' ? wrong.observation : observation;
            return await append(
              mode === 'copied-preparation' ? { ...prepared } : prepared,
              target,
              version,
              reason,
              tx,
            );
          } catch (error) {
            rejected = true;
            throw error;
          }
        };
        await expect(f.execute()).rejects.toThrow('unavailable');
        expect(rejected).toBe(true);
        expect(await f.durable()).toEqual({
          observations: [],
          events: [],
          heads: [],
          audit: [],
        });
      },
    );
  },
);
