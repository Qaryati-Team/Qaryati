import {
  PopulationContextEvidenceAssessment,
  PopulationIncompletenessReason,
  PopulationObservationId,
  PopulationReferencePeriodPrecision,
  PopulationRejectionReason,
  PopulationSubmissionIntent,
} from '../domain';

export type AdmitPopulationReferencePeriod =
  | {
      readonly state: 'known';
      readonly value: string;
      readonly precision: PopulationReferencePeriodPrecision;
    }
  | { readonly state: 'unknown' };

/**
 * Asserted source context. A traceable reference is supplied text; it is not
 * a verified SourceId, a rights decision or publication permission.
 */
export type AdmitPopulationSource =
  | {
      readonly state: 'traceable';
      readonly sourceReference: string;
      readonly citationContext: string;
    }
  | { readonly state: 'unknown' };

/**
 * Content-only admission intent. Trusted actor, authority and time are never
 * read from this command.
 */
export interface AdmitPopulationObservationCommand {
  readonly intent: PopulationSubmissionIntent;
  readonly villageId: string;
  /** Exact nonnegative integer; a decimal string avoids JavaScript precision loss. */
  readonly count: string | bigint | number;
  readonly referencePeriod: AdmitPopulationReferencePeriod;
  readonly source: AdmitPopulationSource;
  /**
   * Untrusted caller assertion, not an authoritative evidence assessment. It
   * never supplies PA-08 sufficiency for a new unknown-period observation.
   */
  readonly contextualEvidence: PopulationContextEvidenceAssessment;
  readonly definition?: string;
  readonly coverage?: string;
  /** Required for, and only for, `unchanged-resubmission`. */
  readonly existingObservationId?: string;
  readonly changeReason: string;
}

export type AdmitPopulationObservationOutcome =
  'accepted' | 'accepted-incomplete' | 'unchanged-resubmission';

/** Returned only after the owning transaction commits. */
export interface AdmitPopulationObservationResult {
  readonly observationId: PopulationObservationId;
  readonly outcome: AdmitPopulationObservationOutcome;
  readonly incompletenessReasons: readonly PopulationIncompletenessReason[];
}

export type AdmitPopulationObservationFailure =
  | 'invalid-observation'
  | 'rejected-observation'
  | 'unsupported-intent'
  | 'not-authorized'
  | 'village-not-found'
  | 'observation-id-conflict'
  | 'resubmission-target-not-found'
  | 'resubmission-not-exact'
  | 'unavailable';

export class AdmitPopulationObservationError extends Error {
  constructor(
    readonly outcome: AdmitPopulationObservationFailure,
    /** D08 rejection reason, present only for `rejected-observation`. */
    readonly rejectionReason?: PopulationRejectionReason,
  ) {
    super(outcome);
    this.name = 'AdmitPopulationObservationError';
  }
}
