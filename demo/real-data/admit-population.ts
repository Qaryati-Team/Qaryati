import { randomUUID } from 'node:crypto';
import type {
  TransactionContext,
  TrustedExecutionContext,
} from '../../src/common/application/security-context';
import { PostgresPopulationD11Audit } from '../../src/modules/audit/infrastructure/postgres-population-d11-audit';
import { AdmitPopulationObservationHandler } from '../../src/modules/population/application/admit-population-observation.handler';
import type { InitialPopulationBinding } from '../../src/modules/population/application/initial-population-admission.ports';
import {
  PopulationContextEvidenceAssessment,
  PopulationObservationId,
  PopulationReferencePeriodPrecision,
  PopulationSubmissionIntent,
} from '../../src/modules/population/domain';
import { InitialPopulationUnitOfWork } from '../../src/modules/population/infrastructure/initial-population-unit-of-work';
import { TypeOrmPopulationObservationRepository } from '../../src/modules/population/infrastructure/persistence';
import { PolicyPopulationAuthorization } from '../../src/modules/population/infrastructure/population-policy.adapter';
import type { CitationSourceUseBinding } from '../../src/modules/sources/application/citation-source-use.ports';
import { SourceId } from '../../src/modules/sources/domain';
import { createInitialPopulationCitationParticipation } from '../../src/modules/sources/infrastructure/initial-population-citation-participation';
import { attribution, loaderId, type RealIdentity } from './identity';
import {
  amendment,
  type ApprovedPopulation,
  type ApprovedVillage,
} from './inventory';
import {
  permittedSources,
  populationDefinition,
  populationState,
  villageState,
} from './records';

export async function admitPopulation(
  iam: RealIdentity,
  context: TrustedExecutionContext,
  village: ApprovedVillage,
  item: ApprovedPopulation,
) {
  const { authentication, policy, store, work } = iam;
  const observationId = PopulationObservationId.from(item.id);
  const sourceId = SourceId.from(item.source.id);
  const reserved = Object.freeze({
    reservationId: 'real-data-02:' + item.id,
    observationId,
    sourceId,
  });
  const bindings = new WeakMap<TransactionContext, InitialPopulationBinding>();
  const decisions = new WeakMap<
    object,
    { tx: TransactionContext; source: CitationSourceUseBinding }
  >();
  const audit = new PostgresPopulationD11Audit(authentication, work, loaderId);

  async function sourcePermitted(
    initial: InitialPopulationBinding,
    source: CitationSourceUseBinding,
    tx: TransactionContext,
  ) {
    return (
      bindings.get(tx) === initial &&
      source.principal === initial.principal &&
      iam.isClient(source.principal, loaderId) &&
      source.actorId === loaderId &&
      source.purpose === 'citation-attachment' &&
      source.sourceId.value === item.source.id &&
      source.target.kind === 'population-observation' &&
      source.target.observationId.value === item.id &&
      source.target.villageId.value === village.id &&
      (await permittedSources(work.manager(tx), [item.source], loaderId))
    );
  }

  const participants = createInitialPopulationCitationParticipation({
    work,
    authentication,
    policy,
    audit,
    eventIds: { next: randomUUID },
    initialCourseworkClientId: loaderId,
    // The owner fixed these association targets in #188. Use the existing
    // initial-participation seam and independent exact W grant, without
    // issuing assignments through the separate human reservation workflow.
    reservation: {
      async lockAndAuthorize(binding, tx) {
        if (
          !iam.isClient(binding.principal, loaderId) ||
          binding.reservationId !== reserved.reservationId ||
          binding.observationId.value !== item.id ||
          binding.sourceId.value !== item.source.id ||
          binding.villageId.value !== village.id
        )
          return { status: 'denied' };
        const decision = await policy.evaluate(
          attribution(village.id, 'population-observation', item.id),
          {
            principal: binding.principal,
            transaction: tx,
          },
        );
        const manager = work.manager(tx);
        await manager.query(
          'SELECT pg_advisory_xact_lock(hashtextextended($1, 1800050000000))',
          [item.id],
        );
        await manager.query(
          'LOCK TABLE real_coursework_withdrawn_source IN SHARE MODE',
        );
        if (
          decision.effect !== 'allow' ||
          !(await villageState(manager, village, loaderId))?.eligible ||
          (await populationState(manager, village, item, loaderId))
        )
          return { status: 'denied' };
        bindings.set(tx, binding);
        return { status: 'locked', binding };
      },
      async stageConsumption(binding, tx) {
        const admitted = async () =>
          bindings.get(tx) === binding &&
          (await populationState(work.manager(tx), village, item, loaderId))
            ?.eligible === true;
        if (!(await admitted()))
          throw new Error('Missing exact Population admission and Audit.');
        return admitted;
      },
    },
    sourceUse: {
      async evaluate(initial, source, tx) {
        if (!(await sourcePermitted(initial, source, tx)))
          return { status: 'denied' };
        const decision = Object.freeze({});
        decisions.set(decision, { tx, source });
        return {
          status: 'allowed',
          decision,
          binding: source,
          expiresAt: (await store.now(tx)) + 60_000,
        };
      },
      async recheck(decision, initial, source, tx) {
        const original = decisions.get(decision);
        return (
          original?.tx === tx &&
          original.source === source &&
          (await sourcePermitted(initial, source, tx))
        );
      },
    },
  });
  const result = await new AdmitPopulationObservationHandler({
    principalResolver: authentication,
    authorization: new PolicyPopulationAuthorization(policy),
    unitOfWork: new InitialPopulationUnitOfWork(work),
    idSupplier: { next: () => observationId },
    repository: new TypeOrmPopulationObservationRepository(work),
    initialAdmission: participants,
    audit,
  }).executeReserved(
    {
      intent: PopulationSubmissionIntent.NewObservation,
      villageId: village.id,
      count: item.count,
      referencePeriod: {
        state: 'known',
        value: item.year,
        precision: PopulationReferencePeriodPrecision.Year,
      },
      source: {
        state: 'traceable',
        sourceReference: item.source.id,
        citationContext: item.source.citation.locator,
      },
      contextualEvidence: PopulationContextEvidenceAssessment.Insufficient,
      definition: populationDefinition(item),
      coverage: item.qualifier,
      changeReason: amendment,
    },
    context,
    reserved,
  );
  if (
    result.outcome !== 'accepted' ||
    result.observationId.value !== item.id ||
    result.citation.evidenceVersion !== 1
  ) {
    throw new Error('Unexpected Population admission receipt.');
  }
}
