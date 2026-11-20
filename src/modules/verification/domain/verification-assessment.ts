import { KnowledgeClaimId } from '../../knowledge/domain/knowledge-claim-id';

/**
 * D09 / S23-F04: a pure decision about an identified knowledge claim.
 * All identity, scope, authorship and evidence facts MUST be supplied from
 * trusted application adapters, never from client-controlled request fields.
 */
export enum VerificationEvidenceAdequacy {
  Sufficient = 'sufficient',
  Insufficient = 'insufficient',
}

export enum VerificationDenialReason {
  NotAuthorized = 'not-authorized',
  SelfVerification = 'self-verification',
  StaleMeaning = 'stale-meaning-revision',
  StaleEvidence = 'stale-evidence-snapshot',
  InsufficientEvidence = 'insufficient-evidence',
}

export interface CurrentKnowledgeAssessmentTarget {
  readonly claimId: KnowledgeClaimId;
  readonly meaningRevision: number;
  readonly evidenceVersion: number;
  readonly authorPrincipalId: string;
  readonly materialEditorPrincipalIds: readonly string[];
}

export interface RequestIndependentAssessment {
  readonly target: CurrentKnowledgeAssessmentTarget;
  readonly trustedVerifierPrincipalId: string;
  /** Must come from a scoped D09 authority decision, not a client flag. */
  readonly scopedAuthority: 'allow' | 'deny';
  readonly expectedMeaningRevision: number;
  readonly expectedEvidenceVersion: number;
  /** Must come from a permitted D10/D16 evidence review. */
  readonly evidenceAdequacy: VerificationEvidenceAdequacy;
}

/** Candidate only: does not persist, verify truth, or authorize publication. */
export interface VerificationAssessmentCandidate {
  readonly claimId: KnowledgeClaimId;
  readonly meaningRevision: number;
  readonly assessedEvidenceVersion: number;
  readonly verifierPrincipalId: string;
}

export type IndependentAssessmentDecision =
  | {
      readonly outcome: 'eligible';
      readonly candidate: VerificationAssessmentCandidate;
    }
  | {
      readonly outcome: 'denied';
      readonly reason: VerificationDenialReason;
    };

export class VerificationDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VerificationDomainError';
  }
}

/** Strictly capture own data fields; do not execute accessors or inherited fields. */
function dataFields(
  input: unknown,
  permitted: readonly string[],
): Record<string, unknown> {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new VerificationDomainError('Verification requires data records.');
  }
  const prototype = Object.getPrototypeOf(input);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new VerificationDomainError('Verification requires data records.');
  }
  const captured: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(input)) {
    const descriptor = Object.getOwnPropertyDescriptor(input, key);
    if (
      typeof key !== 'string' ||
      !permitted.includes(key) ||
      !descriptor ||
      !('value' in descriptor)
    ) {
      throw new VerificationDomainError('Unsupported verification data field.');
    }
    captured[key] = descriptor.value;
  }
  return captured;
}

function positiveRevision(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function evidenceHead(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function principalId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function validMaterialEditors(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every(principalId);
}

const deny = (
  reason: VerificationDenialReason,
): IndependentAssessmentDecision =>
  Object.freeze({ outcome: 'denied', reason });

/**
 * PA-17/18/19/20/31: fail closed without granting V authority.
 *
 * An application handler must resolve trusted principal and exact scope,
 * read current meaning/evidence heads and author/material editors, inspect
 * adequate permitted evidence, then recheck the heads and authority inside
 * the committing transaction before writing an assessment and D11 audit.
 */
export function evaluateIndependentAssessment(
  input: RequestIndependentAssessment,
): IndependentAssessmentDecision {
  const request = dataFields(input, [
    'target',
    'trustedVerifierPrincipalId',
    'scopedAuthority',
    'expectedMeaningRevision',
    'expectedEvidenceVersion',
    'evidenceAdequacy',
  ]);
  const target = dataFields(request.target, [
    'claimId',
    'meaningRevision',
    'evidenceVersion',
    'authorPrincipalId',
    'materialEditorPrincipalIds',
  ]);

  if (
    !KnowledgeClaimId.isFactoryCreated(target.claimId) ||
    !positiveRevision(target.meaningRevision) ||
    !evidenceHead(target.evidenceVersion) ||
    !principalId(target.authorPrincipalId) ||
    !validMaterialEditors(target.materialEditorPrincipalIds) ||
    !principalId(request.trustedVerifierPrincipalId) ||
    !positiveRevision(request.expectedMeaningRevision) ||
    !evidenceHead(request.expectedEvidenceVersion)
  ) {
    throw new VerificationDomainError(
      'Verification requires valid trusted claim snapshots.',
    );
  }

  if (request.scopedAuthority !== 'allow') {
    return deny(VerificationDenialReason.NotAuthorized);
  }

  if (
    request.trustedVerifierPrincipalId === target.authorPrincipalId ||
    target.materialEditorPrincipalIds.includes(
      request.trustedVerifierPrincipalId,
    )
  ) {
    return deny(VerificationDenialReason.SelfVerification);
  }

  if (request.expectedMeaningRevision !== target.meaningRevision) {
    return deny(VerificationDenialReason.StaleMeaning);
  }

  if (request.expectedEvidenceVersion !== target.evidenceVersion) {
    return deny(VerificationDenialReason.StaleEvidence);
  }

  if (request.evidenceAdequacy !== VerificationEvidenceAdequacy.Sufficient) {
    return deny(VerificationDenialReason.InsufficientEvidence);
  }

  const candidate: VerificationAssessmentCandidate = Object.freeze({
    claimId: target.claimId,
    meaningRevision: target.meaningRevision,
    assessedEvidenceVersion: target.evidenceVersion,
    verifierPrincipalId: request.trustedVerifierPrincipalId,
  });
  return Object.freeze({ outcome: 'eligible', candidate });
}

/**
 * A material revision changes the assessed meaning; earlier evidence survives
 * historically, but cannot be carried over to another meaning revision.
 */
export function assessmentAppliesToMeaning(
  candidate: VerificationAssessmentCandidate,
  current: Pick<
    CurrentKnowledgeAssessmentTarget,
    'claimId' | 'meaningRevision'
  >,
): boolean {
  return (
    KnowledgeClaimId.isFactoryCreated(candidate?.claimId) &&
    KnowledgeClaimId.isFactoryCreated(current?.claimId) &&
    candidate.claimId.equals(current.claimId) &&
    positiveRevision(candidate.meaningRevision) &&
    candidate.meaningRevision === current.meaningRevision
  );
}

/** Citation-only additions do not erase old assessments or cover new evidence. */
export function assessmentCoversExactEvidence(
  candidate: VerificationAssessmentCandidate,
  current: Pick<
    CurrentKnowledgeAssessmentTarget,
    'claimId' | 'meaningRevision' | 'evidenceVersion'
  >,
): boolean {
  return (
    assessmentAppliesToMeaning(candidate, current) &&
    evidenceHead(candidate.assessedEvidenceVersion) &&
    candidate.assessedEvidenceVersion === current.evidenceVersion
  );
}
