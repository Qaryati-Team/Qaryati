import { VillageDomainError, VillageId } from '../../village/domain';
import {
  classifyPopulationSubmission,
  PopulationAdmissionDecision,
  PopulationAdmissionOutcome,
  PopulationCount,
  PopulationContextEvidenceAssessment,
  PopulationCoverage,
  PopulationDefinition,
  PopulationDomainError,
  PopulationObservation,
  PopulationObservationId,
  PopulationReferencePeriod,
  PopulationSourceContext,
  PopulationSubmissionIntent,
  requirePopulationNonBlank,
} from '../domain';
import {
  AdmitPopulationObservationCommand,
  AdmitPopulationObservationError,
  AdmitPopulationObservationResult,
} from './admit-population-observation.contracts';
import {
  PopulationAuthorization,
  PopulationObservationAudit,
  PopulationObservationIdConflictError,
  PopulationObservationIdSupplier,
  PopulationObservationRepository,
  PopulationVillageNotFoundError,
  TransactionContext,
  TrustedExecutionContext,
  TrustedPrincipal,
  TrustedPrincipalResolver,
  UnitOfWork,
} from './admit-population-observation.ports';
import {
  AdmitReservedPopulationObservationResult,
  prepareInitialPopulationAdmission,
  captureReservedTarget,
} from './initial-population-admission';
import type {
  InitialPopulationCitationReceipt,
  InitialPopulationParticipation,
  InitialPopulationTransactions,
  ReservedPopulationTarget,
} from './initial-population-admission.ports';
import type {
  PopulationAssessmentCandidate,
  PopulationContextualEvidenceAssessmentPort,
} from './population-contextual-evidence-assessment.ports';

export interface AdmitPopulationObservationDependencies {
  readonly principalResolver: TrustedPrincipalResolver;
  readonly authorization: PopulationAuthorization;
  readonly unitOfWork: UnitOfWork & Partial<InitialPopulationTransactions>;
  readonly idSupplier: PopulationObservationIdSupplier;
  readonly repository: PopulationObservationRepository;
  /** New writes fail closed when the required typed Audit provider is absent. */
  readonly audit?: PopulationObservationAudit;
  readonly initialAdmission?: InitialPopulationParticipation;
  readonly contextualEvidenceAssessor?: PopulationContextualEvidenceAssessmentPort;
}

type SupportedIntent =
  | PopulationSubmissionIntent.NewObservation
  | PopulationSubmissionIntent.UnchangedResubmission;

interface CapturedCommand extends Omit<
  AdmitPopulationObservationCommand,
  'intent'
> {
  readonly intent: SupportedIntent;
}

interface ReservedAdmission {
  readonly target: ReservedPopulationTarget;
  readonly participants: InitialPopulationParticipation;
  readonly registerFinalRecheck: InitialPopulationTransactions['registerFinalRecheck'];
}

/**
 * POP-02 initial Population admission.
 *
 * - `new-observation` always creates a separate assertion, even when it
 *   matches an existing observation (PA-12). It requires D11 audit evidence in
 *   the same transaction.
 * - `unchanged-resubmission` creates nothing (PA-11). It returns the existing
 *   observation only when classification is `exact-resubmission`, and
 *   otherwise rejects without overwriting or re-creating anything.
 * - `additional-evidence` and `correction` are deferred workflows.
 * - Reserved unknown-period admission requires a trusted PA-08 assessment.
 *   Caller-asserted sufficiency cannot authorize a new unknown-period write.
 */
export class AdmitPopulationObservationHandler {
  constructor(
    private readonly dependencies: AdmitPopulationObservationDependencies,
  ) {}

  async execute(
    command: AdmitPopulationObservationCommand,
    trustedContext: TrustedExecutionContext,
  ): Promise<AdmitPopulationObservationResult> {
    const input = captureCommand(command);
    if (
      input.intent === PopulationSubmissionIntent.NewObservation &&
      this.dependencies.initialAdmission
    ) {
      throw new AdmitPopulationObservationError('unavailable');
    }
    return this.run(input, trustedContext);
  }

  /** Trusted Population host allocates before the separate reservation issuance. */
  allocateInitialObservationId(): PopulationObservationId {
    return this.supplyId();
  }

  async executeReserved(
    command: AdmitPopulationObservationCommand,
    trustedContext: TrustedExecutionContext,
    target: ReservedPopulationTarget,
  ): Promise<AdmitReservedPopulationObservationResult> {
    const input = captureCommand(command);
    if (input.intent !== PopulationSubmissionIntent.NewObservation) {
      throw new AdmitPopulationObservationError('unsupported-intent');
    }
    const reserved = captureReservedTarget(target);
    const { unitOfWork, initialAdmission } = this.dependencies;
    if (
      !initialAdmission?.reservation ||
      !initialAdmission.citation ||
      !unitOfWork.registerFinalRecheck
    ) {
      throw new AdmitPopulationObservationError('unavailable');
    }
    return this.run(input, trustedContext, {
      target: reserved,
      participants: initialAdmission,
      registerFinalRecheck: unitOfWork.registerFinalRecheck.bind(unitOfWork),
    });
  }

  private run(
    input: CapturedCommand,
    context: TrustedExecutionContext,
    reserved: ReservedAdmission,
  ): Promise<AdmitReservedPopulationObservationResult>;
  private run(
    input: CapturedCommand,
    context: TrustedExecutionContext,
  ): Promise<AdmitPopulationObservationResult>;
  private async run(
    input: CapturedCommand,
    context: TrustedExecutionContext,
    reserved?: ReservedAdmission,
  ): Promise<AdmitPopulationObservationResult> {
    const principal = await this.resolvePrincipal(context);
    const audit = this.dependencies.audit;
    if (input.intent === PopulationSubmissionIntent.NewObservation && !audit) {
      // Fail closed before any transaction or persistence work.
      throw new AdmitPopulationObservationError('unavailable');
    }

    try {
      return await this.dependencies.unitOfWork.run((transaction) =>
        this.admitInsideTransaction(
          input,
          principal,
          transaction,
          audit,
          reserved,
        ),
      );
    } catch (error) {
      throw error instanceof AdmitPopulationObservationError
        ? error
        : new AdmitPopulationObservationError('unavailable');
    }
  }

  private async resolvePrincipal(
    trustedContext: TrustedExecutionContext,
  ): Promise<TrustedPrincipal> {
    let resolution: Awaited<ReturnType<TrustedPrincipalResolver['resolve']>>;
    try {
      resolution =
        await this.dependencies.principalResolver.resolve(trustedContext);
    } catch {
      throw new AdmitPopulationObservationError('unavailable');
    }
    if (resolution?.status === 'unavailable') {
      throw new AdmitPopulationObservationError('unavailable');
    }
    if (
      resolution?.status !== 'resolved' ||
      !resolution.principal ||
      typeof resolution.principal !== 'object'
    ) {
      throw new AdmitPopulationObservationError('not-authorized');
    }
    return resolution.principal;
  }

  private async admitInsideTransaction(
    input: CapturedCommand,
    principal: TrustedPrincipal,
    transaction: TransactionContext,
    audit: PopulationObservationAudit | undefined,
    reserved?: ReservedAdmission,
  ): Promise<
    AdmitPopulationObservationResult & {
      readonly citation?: InitialPopulationCitationReceipt;
    }
  > {
    const villageId = invalidOnDomainError(() =>
      VillageId.from(input.villageId),
    );
    const authorization =
      await this.dependencies.authorization.authorizeForCommit(
        Object.freeze({
          operation: 'Add / Correct Population',
          permission: 'W',
          informationType: 'Population Information',
          scope: Object.freeze({ kind: 'village', villageId: villageId.value }),
        }),
        principal,
        transaction,
      );
    if (authorization?.effect !== 'allow') {
      throw new AdmitPopulationObservationError('not-authorized');
    }

    if (input.intent === PopulationSubmissionIntent.UnchangedResubmission) {
      return this.classifyResubmission(input, villageId, transaction);
    }

    const id = reserved?.target.observationId ?? this.supplyId();
    const candidate = invalidOnDomainError(() =>
      candidateFrom(input, id, villageId),
    );
    const needsAssessment =
      !candidate.referencePeriod.isKnown && candidate.source.isTraceable;
    const assessor = this.dependencies.contextualEvidenceAssessor;
    if (needsAssessment && (!reserved || !assessor)) {
      // Preserve legacy rejection of insufficient context. Caller sufficiency
      // never reaches domain admission for an unknown-period write.
      if (
        !reserved &&
        input.contextualEvidence !==
          PopulationContextEvidenceAssessment.Sufficient
      ) {
        invalidOnDomainError(() =>
          requireAdmitted(
            PopulationObservation.admit({
              ...candidate,
              contextualEvidence: input.contextualEvidence,
            }),
          ),
        );
      }
      throw new AdmitPopulationObservationError('unavailable');
    }
    const assess =
      needsAssessment && reserved && assessor
        ? { candidate, assessor }
        : undefined;
    // Known periods and both-unknown rejection need no Source assessment.
    const ordinary = assess
      ? undefined
      : admitWithContext(candidate, input.contextualEvidence);
    const reason = invalidOnDomainError(() =>
      requirePopulationNonBlank(input.changeReason, 'Change reason'),
    );
    if (reserved && !candidate.source.isTraceable) {
      // The accepted two-stage contract requires a typed Source binding.
      throw new AdmitPopulationObservationError('unavailable');
    }
    const initial = reserved
      ? await prepareInitialPopulationAdmission(
          reserved.participants,
          Object.freeze({
            ...reserved.target,
            villageId,
            principal,
            purpose: 'initial-population-admission',
          }),
          transaction,
          reserved.registerFinalRecheck,
          assess,
        )
      : undefined;
    const observation =
      ordinary ??
      admitWithContext(
        candidate,
        PopulationContextEvidenceAssessment.Sufficient,
      );

    try {
      await this.dependencies.repository.insert(
        observation.observation,
        transaction,
      );
    } catch (error) {
      if (error instanceof PopulationVillageNotFoundError) {
        throw new AdmitPopulationObservationError('village-not-found');
      }
      if (error instanceof PopulationObservationIdConflictError) {
        throw new AdmitPopulationObservationError('observation-id-conflict');
      }
      throw new AdmitPopulationObservationError('unavailable');
    }

    let citation: InitialPopulationCitationReceipt | undefined;
    if (initial) {
      const persisted = await this.dependencies.repository.findInVillage(
        id,
        villageId,
        transaction,
      );
      if (
        !PopulationObservation.isFactoryCreated(persisted) ||
        !id.equals(persisted.id) ||
        !villageId.equals(persisted.villageId)
      ) {
        throw new AdmitPopulationObservationError('unavailable');
      }
      citation = await initial.append(persisted, reason);
    }

    try {
      if (!audit) throw new Error('Required audit dependency unavailable.');
      await audit.appendObservationAdmitted({
        target: observation.observation,
        actor: principal,
        reason,
        transaction,
      });
    } catch {
      throw new AdmitPopulationObservationError('unavailable');
    }

    await initial?.consume();
    return Object.freeze({
      observationId: observation.observation.id,
      outcome: observation.outcome,
      incompletenessReasons: Object.freeze([
        ...observation.incompletenessReasons,
      ]),
      ...(citation ? { citation } : {}),
    });
  }

  private async classifyResubmission(
    input: CapturedCommand,
    villageId: VillageId,
    transaction: TransactionContext,
  ): Promise<AdmitPopulationObservationResult> {
    const existingId = invalidOnDomainError(() =>
      PopulationObservationId.from(input.existingObservationId as string),
    );
    // The candidate reuses the target ID; identity never affects comparison.
    const candidate = requireAdmitted(
      invalidOnDomainError(() => admitCandidate(input, existingId, villageId)),
    );

    let existing: PopulationObservation | undefined;
    try {
      existing = await this.dependencies.repository.findInVillage(
        existingId,
        villageId,
        transaction,
      );
    } catch {
      throw new AdmitPopulationObservationError('unavailable');
    }
    if (!existing) {
      throw new AdmitPopulationObservationError(
        'resubmission-target-not-found',
      );
    }

    const classification = classifyPopulationSubmission({
      intent: PopulationSubmissionIntent.UnchangedResubmission,
      candidate: candidate.observation,
      existing,
    });
    if (classification.kind !== 'exact-resubmission') {
      throw new AdmitPopulationObservationError('resubmission-not-exact');
    }

    return Object.freeze({
      observationId: existing.id,
      outcome: 'unchanged-resubmission',
      incompletenessReasons: Object.freeze([]),
    });
  }

  private supplyId(): PopulationObservationId {
    let id: PopulationObservationId;
    try {
      id = this.dependencies.idSupplier.next();
    } catch {
      throw new AdmitPopulationObservationError('unavailable');
    }
    if (!PopulationObservationId.isFactoryCreated(id)) {
      throw new AdmitPopulationObservationError('unavailable');
    }
    return id;
  }
}

/** Reads every command property exactly once and validates the intent. */
function captureCommand(
  command: AdmitPopulationObservationCommand,
): CapturedCommand {
  if (!command || typeof command !== 'object' || Array.isArray(command)) {
    throw new AdmitPopulationObservationError('invalid-observation');
  }
  const snapshot = Object.freeze({
    intent: command.intent,
    villageId: command.villageId,
    count: command.count,
    referencePeriod: command.referencePeriod,
    source: command.source,
    contextualEvidence: command.contextualEvidence,
    definition: command.definition,
    coverage: command.coverage,
    existingObservationId: command.existingObservationId,
    changeReason: command.changeReason,
  });

  if (
    snapshot.intent === PopulationSubmissionIntent.AdditionalEvidence ||
    snapshot.intent === PopulationSubmissionIntent.Correction
  ) {
    throw new AdmitPopulationObservationError('unsupported-intent');
  }
  if (snapshot.intent === PopulationSubmissionIntent.NewObservation) {
    if (snapshot.existingObservationId !== undefined) {
      throw new AdmitPopulationObservationError('invalid-observation');
    }
    return withNestedSnapshots(snapshot);
  }
  if (snapshot.intent === PopulationSubmissionIntent.UnchangedResubmission) {
    if (snapshot.existingObservationId === undefined) {
      throw new AdmitPopulationObservationError('invalid-observation');
    }
    return withNestedSnapshots(snapshot);
  }
  throw new AdmitPopulationObservationError('invalid-observation');
}

/**
 * Replaces the caller's nested reference-period and source objects with new,
 * frozen copies, synchronously and before any await, so later mutation of the
 * caller's objects cannot change what is authorized and admitted. Each nested
 * property is read exactly once; caller-owned objects are never frozen or
 * written. Shapes are not validated here: the domain factories still reject
 * invalid values at the same later point. A nested read that throws (a
 * getter or Proxy) is malformed input.
 */
function withNestedSnapshots(
  snapshot: Omit<CapturedCommand, 'intent'> & { readonly intent: unknown },
): CapturedCommand {
  let referencePeriod: unknown;
  let source: unknown;
  try {
    referencePeriod = snapshotReferencePeriod(snapshot.referencePeriod);
    source = snapshotSource(snapshot.source);
  } catch {
    throw new AdmitPopulationObservationError('invalid-observation');
  }
  return Object.freeze({
    ...snapshot,
    referencePeriod,
    source,
  }) as CapturedCommand;
}

/** True for values whose properties can be read (and could change later). */
const isReadable = (value: unknown): value is Record<string, unknown> =>
  (typeof value === 'object' && value !== null) || typeof value === 'function';

function snapshotReferencePeriod(input: unknown): unknown {
  // Primitives (including null/undefined) are already immutable.
  if (!isReadable(input)) return input;
  const state = input.state;
  if (state === 'known') {
    const value = input.value;
    const precision = input.precision;
    return Object.freeze({ state, value, precision });
  }
  return Object.freeze({ state });
}

function snapshotSource(input: unknown): unknown {
  if (!isReadable(input)) return input;
  const state = input.state;
  if (state === 'traceable') {
    const sourceReference = input.sourceReference;
    const citationContext = input.citationContext;
    return Object.freeze({ state, sourceReference, citationContext });
  }
  return Object.freeze({ state });
}

function admitCandidate(
  input: CapturedCommand,
  id: PopulationObservationId,
  villageId: VillageId,
): PopulationAdmissionDecision {
  return PopulationObservation.admit({
    ...candidateFrom(input, id, villageId),
    contextualEvidence: input.contextualEvidence,
  });
}

function candidateFrom(
  input: CapturedCommand,
  id: PopulationObservationId,
  villageId: VillageId,
): PopulationAssessmentCandidate {
  return Object.freeze({
    id,
    villageId,
    count: PopulationCount.from(input.count),
    referencePeriod: referencePeriodFrom(input.referencePeriod),
    source: sourceFrom(input.source),
    definition:
      input.definition === undefined
        ? undefined
        : PopulationDefinition.from(input.definition),
    coverage:
      input.coverage === undefined
        ? undefined
        : PopulationCoverage.from(input.coverage),
  });
}

function admitWithContext(
  candidate: PopulationAssessmentCandidate,
  contextualEvidence: PopulationContextEvidenceAssessment,
) {
  return invalidOnDomainError(() =>
    requireAdmitted(
      PopulationObservation.admit({ ...candidate, contextualEvidence }),
    ),
  );
}

function referencePeriodFrom(
  input: AdmitPopulationObservationCommand['referencePeriod'],
): PopulationReferencePeriod {
  if (input?.state === 'known') {
    return PopulationReferencePeriod.known({
      value: input.value,
      precision: input.precision,
    });
  }
  if (input?.state === 'unknown') return PopulationReferencePeriod.unknown();
  throw new PopulationDomainError(
    'Population reference period state must be supported.',
  );
}

function sourceFrom(
  input: AdmitPopulationObservationCommand['source'],
): PopulationSourceContext {
  if (input?.state === 'traceable') {
    return PopulationSourceContext.traceable({
      sourceReference: input.sourceReference,
      citationContext: input.citationContext,
    });
  }
  if (input?.state === 'unknown') return PopulationSourceContext.unknown();
  throw new PopulationDomainError('Population source state must be supported.');
}

function requireAdmitted(decision: PopulationAdmissionDecision) {
  if (decision.outcome === PopulationAdmissionOutcome.Rejected) {
    throw new AdmitPopulationObservationError(
      'rejected-observation',
      decision.reason,
    );
  }
  return {
    observation: decision.observation,
    outcome:
      decision.outcome === PopulationAdmissionOutcome.Accepted
        ? ('accepted' as const)
        : ('accepted-incomplete' as const),
    incompletenessReasons: decision.incompletenessReasons,
  };
}

function invalidOnDomainError<T>(work: () => T): T {
  try {
    return work();
  } catch (error) {
    if (
      error instanceof PopulationDomainError ||
      error instanceof VillageDomainError
    ) {
      throw new AdmitPopulationObservationError('invalid-observation');
    }
    throw error;
  }
}
