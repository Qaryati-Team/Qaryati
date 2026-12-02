import type { EntityManager, QueryRunner } from 'typeorm';
import type { TransactionContext } from '../../../common/application/security-context';
import { AuthenticationService } from '../../identity/application/authentication';
import { PolicyDecision } from '../../identity/application/policy';
import {
  PopulationCount,
  PopulationCoverage,
  PopulationDefinition,
  PopulationObservationId,
  PopulationReferencePeriod,
  PopulationSourceContext,
} from '../../population/domain';
import type { InitialPopulationBinding } from '../../population/application/initial-population-admission.ports';
import type {
  InitialCitationEvidenceContext,
  InitialCitationEvidencePreparation,
} from './initial-population-citation-participation';
import type {
  PopulationAssessmentRequest,
  PreparedPopulationEvidence,
  PopulationAssessmentCandidate,
} from '../../population/application/population-contextual-evidence-assessment.ports';
import { VillageId } from '../../village/domain';
import { SourceId, SourceOriginType } from '../domain';
import {
  citationData,
  type CitationSourceUseBinding,
  type CitationSourceUseDecisionProvider,
} from '../application/citation-source-use.ports';
import type {
  PopulationEvidenceAssertion,
  PopulationEvidenceAssertions,
  PopulationEvidenceAssessor,
  PopulationEvidenceContent,
  PopulationEvidenceReadRequest,
  PopulationEvidenceReadRights,
  PopulationEvidenceRecord,
  PopulationProtectedEvidence,
  ProtectedPopulationEvidenceSnapshot,
  PreparedProtectedPopulationEvidence,
} from '../application/population-protected-evidence.ports';
import {
  TransactionalCitationSourceUse,
  type CitationSourceUseTransactions,
} from './citation-source-use';

export interface InitialPopulationProtectedEvidenceOptions {
  readonly work: CitationSourceUseTransactions;
  readonly authentication: AuthenticationService;
  readonly policy: PolicyDecision;
  readonly sourceUse?: CitationSourceUseDecisionProvider;
  /** Trusted composition-owned instance; recognition does not replace read rights. */
  readonly sharedSourceUse?: TransactionalCitationSourceUse;
  readonly readRights?: PopulationEvidenceReadRights;
  readonly assessor?: PopulationEvidenceAssessor;
  readonly content?: PopulationEvidenceContent;
}
interface State {
  binding: InitialPopulationBinding;
  manager: EntityManager;
  runner: QueryRunner;
  connection: EntityManager['connection'];
  backend: number;
  transaction: string;
  snapshot?: ProtectedPopulationEvidenceSnapshot;
  record?: PopulationEvidenceRecord;
  fingerprint?: string;
  integrity?: object;
  custody?: object;
  source?: {
    binding: CitationSourceUseBinding;
    decision: object;
    expiresAt: number;
  };
  handoff?: {
    token: object;
    eventId: string;
    sourceBinding: CitationSourceUseBinding;
  };
  read?: {
    request: PopulationEvidenceReadRequest;
    decision: object;
    expiresAt: number;
  };
  request?: PopulationAssessmentRequest;
  candidate?: string;
  discrepancy: boolean;
}
const text = (x: unknown): string => {
  if (typeof x !== 'string' || !x.trim()) throw new Error('Invalid');
  return x;
};
const proof = (x: unknown): object => {
  if (!x || typeof x !== 'object' || Array.isArray(x))
    throw new Error('Invalid');
  return x;
};
function strings(x: unknown): readonly string[] {
  if (!Array.isArray(x)) throw new Error('Invalid');
  const length = Object.getOwnPropertyDescriptor(x, 'length')?.value;
  if (!Number.isSafeInteger(length) || Reflect.ownKeys(x).length !== length + 1)
    throw new Error('Invalid');
  const out: string[] = [];
  for (let i = 0; i < length; i++) {
    const d = Object.getOwnPropertyDescriptor(x, String(i));
    if (!d || !('value' in d)) throw new Error('Invalid');
    out.push(text(d.value));
  }
  return Object.freeze(out);
}
function assertion<T>(
  raw: unknown,
  version: string,
  validate: (v: unknown) => v is T,
): PopulationEvidenceAssertion<T> {
  const f = citationData(raw, [
    'state',
    'contentVersionId',
    'locator',
    'value',
    'inspectedExtent',
  ]);
  if (f.contentVersionId !== version) throw new Error('Version');
  if (f.state === 'stated' && !('inspectedExtent' in f) && validate(f.value))
    return Object.freeze({
      state: 'stated',
      contentVersionId: version,
      value: f.value,
      locator: text(f.locator),
    });
  if (f.state === 'not-stated' && !('value' in f) && !('locator' in f))
    return Object.freeze({
      state: 'not-stated',
      contentVersionId: version,
      inspectedExtent: text(f.inspectedExtent),
    });
  throw new Error('Invalid assertion');
}
function capture(
  record: PopulationEvidenceRecord,
  binding: InitialPopulationBinding,
) {
  const f = citationData(record, [
    'environment',
    'sourceId',
    'evidenceId',
    'contentVersionId',
    'protectedContentRef',
    'originalRecordRef',
    'originType',
    'integrityProof',
    'custodyProof',
    'authors',
    'preparers',
    'assertions',
  ]);
  if (
    f.environment !== 'synthetic' ||
    !SourceId.isFactoryCreated(f.sourceId) ||
    !f.sourceId.equals(binding.sourceId) ||
    !Object.values(SourceOriginType).includes(f.originType as SourceOriginType)
  )
    throw new Error('Invalid');
  const version = text(f.contentVersionId),
    a = citationData(f.assertions, [
      'villageDesignation',
      'count',
      'countingUnit',
      'definition',
      'coverage',
      'referencePeriod',
    ]);
  const nonblank = (v: unknown): v is string =>
    typeof v === 'string' && !!v.trim();
  const assertions: PopulationEvidenceAssertions = Object.freeze({
    villageDesignation: assertion(a.villageDesignation, version, nonblank),
    count: assertion(a.count, version, PopulationCount.isFactoryCreated),
    countingUnit: assertion(a.countingUnit, version, nonblank),
    definition: assertion(
      a.definition,
      version,
      PopulationDefinition.isFactoryCreated,
    ),
    coverage: assertion(
      a.coverage,
      version,
      PopulationCoverage.isFactoryCreated,
    ),
    referencePeriod: assertion(
      a.referencePeriod,
      version,
      PopulationReferencePeriod.isFactoryCreated,
    ),
  });
  const data = Object.freeze({
    evidenceId: text(f.evidenceId),
    contentVersionId: version,
    protectedContentRef: text(f.protectedContentRef),
    originalRecordRef: text(f.originalRecordRef),
    originType: f.originType as SourceOriginType,
    authors: strings(f.authors),
    preparers: strings(f.preparers),
    assertions,
  });
  return {
    data,
    integrity: proof(f.integrityProof),
    custody: proof(f.custodyProof),
    fingerprint: JSON.stringify(data, (_k, v) =>
      typeof v === 'bigint' ? v.toString() : v,
    ),
  };
}
function candidate(request: PopulationAssessmentRequest, state: State): string {
  const req = citationData(request, [
    'binding',
    'candidate',
    'evidence',
    'transaction',
  ]);
  const e = citationData(req.evidence, ['binding', 'transaction', 'snapshot']);
  if (
    e.binding !== state.binding ||
    e.transaction !== req.transaction ||
    e.snapshot !== state.snapshot ||
    req.binding !== state.binding
  )
    throw new Error('Substitution');
  const c = citationData(req.candidate, [
    'id',
    'villageId',
    'count',
    'referencePeriod',
    'source',
    'definition',
    'coverage',
  ]);
  if (
    !PopulationObservationId.isFactoryCreated(c.id) ||
    !c.id.equals(state.binding.observationId) ||
    !VillageId.isFactoryCreated(c.villageId) ||
    !c.villageId.equals(state.binding.villageId) ||
    !PopulationCount.isFactoryCreated(c.count) ||
    !PopulationReferencePeriod.isFactoryCreated(c.referencePeriod) ||
    !PopulationSourceContext.isFactoryCreated(c.source) ||
    (c.definition !== undefined &&
      !PopulationDefinition.isFactoryCreated(c.definition)) ||
    (c.coverage !== undefined &&
      !PopulationCoverage.isFactoryCreated(c.coverage))
  )
    throw new Error('Invalid candidate');
  // Native source context is included below after validation, never adequacy.
  return JSON.stringify(c, (_k, v) =>
    typeof v === 'bigint' ? v.toString() : v,
  );
}
/** Unregistered bounded provider. No concrete IAM infrastructure/Audit/provider
 * dependency, Citation writes, new locks, V authority or sufficiency algorithm.
 */
export class InitialPopulationProtectedEvidence implements PopulationProtectedEvidence {
  private readonly states = new WeakMap<TransactionContext, State>();
  private readonly snapshots = new WeakMap<object, State>();
  private readonly options: InitialPopulationProtectedEvidenceOptions;
  constructor(options: InitialPopulationProtectedEvidenceOptions) {
    // Pin trusted dependency identities without freezing caller-owned options
    // or providers. Later replacement must not replace an original decision's
    // issuer during final revalidation.
    this.options = Object.freeze({ ...options });
  }
  /** Trusted composition bridge; receipt ownership remains the Citation host's
   * responsibility. No Source-use decision or callback is supplied by a caller. */
  citationEvidence(): InitialCitationEvidencePreparation {
    const issued = new WeakMap<
      object,
      {
        context: InitialCitationEvidenceContext;
        tx: TransactionContext;
        prepared: PreparedProtectedPopulationEvidence;
      }
    >();
    const bridge: InitialCitationEvidencePreparation = {
      prepare: async (
        context: InitialCitationEvidenceContext,
        tx: TransactionContext,
      ) => {
        const prepared = await this.prepareForCitation(context, tx);
        if (!prepared) return undefined;
        issued.set(prepared.snapshot, { context, tx, prepared });
        return prepared.snapshot;
      },
      recheck: async (snapshot, context, receipt, tx) => {
        try {
          this.options.work.manager(tx);
          const original = issued.get(snapshot);
          if (
            !original ||
            original.context !== context ||
            original.tx !== tx ||
            receipt.kind !== 'population-citation-event' ||
            receipt.eventId !== context.eventId ||
            receipt.evidenceVersion !== 1
          )
            return this.fail(tx);
          return await this.recheckPrepared(tx, original.prepared);
        } catch {
          try {
            this.fail(tx);
          } catch {
            /* sanitized */
          }
          return false;
        }
      },
    };
    return Object.freeze(bridge);
  }
  /** Phase 2 composition seam. The transaction is independently supplied by
   * the owning host. This rechecks Source-use only; it grants no content access. */
  async recheckCitationSourceUse(
    token: object,
    binding: InitialPopulationBinding,
    eventId: string,
    tx: TransactionContext,
    sourceBinding?: CitationSourceUseBinding,
  ): Promise<void> {
    try {
      const { work, authentication, policy, sharedSourceUse } = this.options;
      work.manager(tx);
      if (
        !sharedSourceUse ||
        !sharedSourceUse.belongsTo(work, authentication, policy)
      )
        throw new Error('Unavailable');
      await sharedSourceUse.recheckPopulationHandoff(
        token,
        binding,
        eventId,
        tx,
        sourceBinding,
      );
    } catch {
      this.fail(tx);
    }
  }
  private fail(tx: TransactionContext): never {
    try {
      this.options.work.deny(tx);
    } catch {
      /* Foreign/closed owner. */
    }
    throw new Error('Protected Population evidence unavailable.');
  }
  private async physical(state: State, tx: TransactionContext) {
    const m = this.options.work.manager(tx),
      r = m.queryRunner;
    if (
      m !== state.manager ||
      r !== state.runner ||
      !r ||
      r.isReleased ||
      !r.isTransactionActive ||
      r.manager !== m ||
      r.connection !== state.connection ||
      m.connection !== state.connection
    )
      return this.fail(tx);
    const rows = await m.query(
      'SELECT pg_backend_pid() AS backend,txid_current()::text AS transaction',
    );
    if (
      rows.length !== 1 ||
      rows[0].backend !== state.backend ||
      rows[0].transaction !== state.transaction ||
      this.options.work.manager(tx) !== m ||
      m.queryRunner !== r ||
      r.isReleased ||
      !r.isTransactionActive ||
      r.manager !== m ||
      r.connection !== state.connection ||
      m.connection !== state.connection
    )
      return this.fail(tx);
  }
  private async clock(state: State, tx: TransactionContext, expiry: number) {
    const rows = await state.manager.query(
      'SELECT clock_timestamp() AS evidence_now',
    );
    if (
      rows.length !== 1 ||
      !(rows[0].evidence_now instanceof Date) ||
      !Number.isSafeInteger(expiry) ||
      expiry <= rows[0].evidence_now.getTime()
    )
      return this.fail(tx);
  }
  private async checkOriginalSource(
    state: State,
    tx: TransactionContext,
  ): Promise<void> {
    if (state.handoff) {
      await this.recheckCitationSourceUse(
        state.handoff.token,
        state.binding,
        state.handoff.eventId,
        tx,
        state.handoff.sourceBinding,
      );
      return;
    }
    if (
      !state.source ||
      !this.options.sourceUse ||
      (await this.options.sourceUse.recheck(
        state.source.decision,
        state.source.binding,
        tx,
      )) !== true
    )
      return this.fail(tx);
    await this.clock(state, tx, state.source.expiresAt);
  }
  /** Combined path: the handoff is mandatory and never falls back to permits. */
  async prepareForCitation(
    context: InitialCitationEvidenceContext,
    tx: TransactionContext,
  ): Promise<PreparedProtectedPopulationEvidence | undefined> {
    try {
      const fields = citationData(context, [
        'binding',
        'sourceUse',
        'eventId',
        'handoff',
      ]);
      if (
        !Object.isFrozen(context) ||
        !fields.handoff ||
        typeof fields.handoff !== 'object' ||
        typeof fields.eventId !== 'string' ||
        !fields.eventId.trim()
      )
        return this.fail(tx);
      return await this.prepare(
        fields.binding as InitialPopulationBinding,
        tx,
        fields.eventId,
        fields.handoff as object,
        fields.sourceUse as CitationSourceUseBinding,
      );
    } catch {
      try {
        this.fail(tx);
      } catch {
        /* sanitized */
      }
      return undefined;
    }
  }
  private async check(state: State, tx: TransactionContext) {
    const { content, sourceUse, readRights, assessor, authentication } =
      this.options;
    await this.physical(state, tx);
    if (
      !content ||
      (!sourceUse && !state.handoff) ||
      !readRights ||
      !assessor ||
      (!state.source && !state.handoff) ||
      !state.read ||
      !state.record ||
      !state.snapshot ||
      state.discrepancy
    )
      return this.fail(tx);
    if (
      authentication.actor(state.binding.principal)?.id !==
        state.snapshot.actorId ||
      authentication.actor(state.snapshot.assessor)?.id !==
        state.read.request.actorId ||
      (await assessor.recheck(state.snapshot.assessor, state.binding, tx)) !==
        true
    )
      return this.fail(tx);
    await this.checkOriginalSource(state, tx);
    if (
      (await readRights.recheck(state.read.request, state.read.decision)) !==
      true
    )
      return this.fail(tx);
    await this.clock(state, tx, state.read.expiresAt);
    const current = capture(state.record, state.binding);
    if (
      current.fingerprint !== state.fingerprint ||
      current.integrity !== state.integrity ||
      current.custody !== state.custody ||
      (await content.recognize(state.record, tx, state.read)) !== true
    )
      return this.fail(tx);
    // Recognition is an external asynchronous boundary. Validate the original
    // retained content again, then recheck its original authorization decisions;
    // pre-recognition approval cannot authorize a revocation during that await.
    const recognized = capture(state.record, state.binding);
    if (
      recognized.fingerprint !== state.fingerprint ||
      recognized.integrity !== state.integrity ||
      recognized.custody !== state.custody
    )
      return this.fail(tx);
    if (state.request && candidate(state.request, state) !== state.candidate)
      return this.fail(tx);
    if (
      authentication.actor(state.binding.principal)?.id !==
        state.snapshot.actorId ||
      authentication.actor(state.snapshot.assessor)?.id !==
        state.read.request.actorId ||
      (await assessor.recheck(state.snapshot.assessor, state.binding, tx)) !==
        true ||
      (await readRights.recheck(state.read.request, state.read.decision)) !==
        true
    )
      return this.fail(tx);
    await this.checkOriginalSource(state, tx);
    // Probe after ALL external callbacks, including swallowed SQL errors.
    await this.physical(state, tx);
    await this.clock(state, tx, state.read.expiresAt);
  }
  async prepare(
    binding: InitialPopulationBinding,
    tx: TransactionContext,
    plannedCitationEventId?: string,
    originalHandoff?: object,
    sourceBinding?: CitationSourceUseBinding,
  ): Promise<PreparedProtectedPopulationEvidence | undefined> {
    const {
      work,
      authentication,
      policy,
      sourceUse,
      readRights,
      assessor,
      content,
    } = this.options;
    try {
      const f = citationData(binding, [
        'reservationId',
        'observationId',
        'sourceId',
        'purpose',
        'principal',
        'villageId',
      ]);
      const submitter = authentication.actor(
        f.principal as InitialPopulationBinding['principal'],
      );
      if (
        !Object.isFrozen(binding) ||
        !text(f.reservationId) ||
        f.purpose !== 'initial-population-admission' ||
        !PopulationObservationId.isFactoryCreated(f.observationId) ||
        !SourceId.isFactoryCreated(f.sourceId) ||
        !VillageId.isFactoryCreated(f.villageId) ||
        submitter?.kind !== 'human' ||
        this.states.has(tx) ||
        (!sourceUse && !originalHandoff) ||
        !readRights ||
        !assessor ||
        !content
      )
        return this.fail(tx);
      if (plannedCitationEventId !== undefined) text(plannedCitationEventId);
      const manager = work.manager(tx),
        runner = manager.queryRunner;
      if (
        !runner ||
        runner.isReleased ||
        !runner.isTransactionActive ||
        runner.manager !== manager ||
        runner.connection !== manager.connection
      )
        return this.fail(tx);
      const rows = await manager.query(
        'SELECT pg_backend_pid() AS backend,txid_current()::text AS transaction',
      );
      if (
        rows.length !== 1 ||
        !Number.isSafeInteger(rows[0].backend) ||
        rows[0].backend <= 0 ||
        typeof rows[0].transaction !== 'string' ||
        !/^\d+$/.test(rows[0].transaction)
      )
        return this.fail(tx);
      const state: State = {
        binding,
        manager,
        runner,
        connection: manager.connection,
        ...rows[0],
        discrepancy: false,
      };
      this.states.set(tx, state);
      const principal = await assessor.resolve(binding, tx),
        actor = principal && authentication.actor(principal);
      if (!principal || actor?.kind !== 'human' || actor.id === submitter.id)
        return this.fail(tx);
      if (originalHandoff) {
        if (
          !plannedCitationEventId ||
          !this.options.sharedSourceUse ||
          !sourceBinding
        )
          return this.fail(tx);
        state.handoff = {
          token: originalHandoff,
          eventId: plannedCitationEventId,
          sourceBinding,
        };
        await this.checkOriginalSource(state, tx);
      } else {
        if (!sourceUse) return this.fail(tx);
        const source = new TransactionalCitationSourceUse(
          authentication,
          policy,
          work,
          {
            evaluate: async (b, unit) => {
              const result = await sourceUse.evaluate(b, unit),
                r = citationData(result, [
                  'status',
                  'binding',
                  'decision',
                  'expiresAt',
                ]);
              if (r.status === 'allowed' && r.binding === b)
                state.source = {
                  binding: b,
                  decision: proof(r.decision),
                  expiresAt: r.expiresAt as number,
                };
              return result;
            },
            recheck: (d, b, unit) => sourceUse.recheck(d, b, unit),
          },
        );
        if (
          !(await source.permits(
            binding.sourceId,
            {
              kind: 'population-observation',
              observationId: binding.observationId,
              villageId: binding.villageId,
            },
            binding.principal,
            tx,
          ))
        )
          return this.fail(tx);
      }
      const request: PopulationEvidenceReadRequest = Object.freeze({
        purpose: 'population-context-assessment',
        binding,
        principal,
        actorId: actor.id,
        transaction: tx,
      });
      const decision = citationData(await readRights.evaluate(request), [
        'status',
        'request',
        'decision',
        'expiresAt',
      ]);
      if (
        decision.status !== 'allowed' ||
        decision.request !== request ||
        typeof decision.expiresAt !== 'number'
      )
        return this.fail(tx);
      state.read = Object.freeze({
        request,
        decision: proof(decision.decision),
        expiresAt: decision.expiresAt,
      });
      if (
        (await readRights.recheck(request, state.read.decision)) !== true ||
        (await assessor.recheck(principal, binding, tx)) !== true
      )
        return this.fail(tx);
      await this.clock(state, tx, state.read.expiresAt);
      await this.checkOriginalSource(state, tx);
      await this.physical(state, tx);
      const record = await content.read(binding, tx, state.read);
      if (!record) return this.fail(tx);
      const captured = capture(record, binding);
      if (
        captured.data.authors.includes(actor.id) ||
        captured.data.preparers.includes(actor.id)
      )
        return this.fail(tx);
      const snapshot: ProtectedPopulationEvidenceSnapshot = Object.freeze({
        schema: 'population-protected-evidence/v1',
        environment: 'synthetic',
        binding,
        transaction: tx,
        actorId: submitter.id,
        assessor: principal,
        ...captured.data,
        integrityRecognition: Object.freeze({}),
        custodyRecognition: Object.freeze({}),
        ...(plannedCitationEventId === undefined
          ? {}
          : { plannedCitationEventId }),
      });
      Object.assign(state, {
        record,
        snapshot,
        fingerprint: captured.fingerprint,
        integrity: captured.integrity,
        custody: captured.custody,
      });
      this.snapshots.set(snapshot, state);
      await this.check(state, tx);
      work.registerAuthorization(tx, async () => {
        try {
          await this.check(state, tx);
        } catch {
          return this.fail(tx);
        }
      });
      return Object.freeze({ binding, transaction: tx, snapshot });
    } catch {
      try {
        this.fail(tx);
      } catch {
        /* Sanitized result. */
      }
      return undefined;
    }
  }
  private state(evidence: PreparedPopulationEvidence): State {
    const e = citationData(evidence, ['binding', 'transaction', 'snapshot']);
    const state = this.snapshots.get(proof(e.snapshot));
    if (
      !state ||
      e.transaction !== state.snapshot!.transaction ||
      e.binding !== state.binding ||
      this.states.get(e.transaction as TransactionContext) !== state
    )
      throw new Error('Unrecognized');
    return state;
  }
  private rejectInvocation(tx: TransactionContext): void {
    // tx is supplied independently by trusted server composition, never selected
    // from an evidence envelope or snapshot. The owner authenticates it.
    try {
      this.options.work.manager(tx);
      this.options.work.deny(tx);
    } catch {
      /* Forged, foreign or closed contexts convey no cancellation authority. */
    }
  }
  private invocation(tx: TransactionContext, state: State): void {
    const manager = this.options.work.manager(tx);
    if (tx !== state.snapshot!.transaction || manager !== state.manager)
      throw new Error('Unrecognized invocation');
  }
  async recheckPrepared(
    tx: TransactionContext,
    evidence: PreparedPopulationEvidence,
  ): Promise<boolean> {
    try {
      const state = this.state(evidence);
      this.invocation(tx, state);
      await this.check(state, state.snapshot!.transaction);
      return true;
    } catch {
      this.rejectInvocation(tx);
      return false;
    }
  }
  async inspect(tx: TransactionContext, request: PopulationAssessmentRequest) {
    try {
      const fields = citationData(request, [
        'binding',
        'candidate',
        'evidence',
        'transaction',
      ]);
      const state = this.state(fields.evidence as PreparedPopulationEvidence);
      this.invocation(tx, state);
      if (
        fields.transaction !== tx ||
        (state.request && state.request !== request)
      )
        return this.fail(tx);
      const value = candidate(request, state);
      await this.check(state, tx);
      state.request = request;
      state.candidate = value;
      const period = state.snapshot!.assertions.referencePeriod;
      state.discrepancy =
        period.state === 'stated' &&
        !period.value.equals(
          (fields.candidate as PopulationAssessmentCandidate).referencePeriod,
        );
      return Object.freeze({
        status: state.discrepancy
          ? ('clarification-required' as const)
          : ('available' as const),
        snapshot: state.snapshot!,
      });
    } catch {
      this.rejectInvocation(tx);
      return undefined;
    }
  }
  async recheckAssessmentEvidence(
    tx: TransactionContext,
    request: PopulationAssessmentRequest,
  ): Promise<boolean> {
    try {
      const fields = citationData(request, [
        'binding',
        'candidate',
        'evidence',
        'transaction',
      ]);
      const state = this.state(fields.evidence as PreparedPopulationEvidence);
      this.invocation(tx, state);
      if (
        state.request !== request ||
        fields.transaction !== state.snapshot!.transaction
      )
        return this.fail(state.snapshot!.transaction);
      await this.check(state, state.snapshot!.transaction);
      return true;
    } catch {
      this.rejectInvocation(tx);
      return false;
    }
  }
}
