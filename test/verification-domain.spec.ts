import { KnowledgeClaimId } from '../src/modules/knowledge/domain';
import {
  assessmentAppliesToMeaning,
  assessmentCoversExactEvidence,
  evaluateIndependentAssessment,
  VerificationDenialReason,
  VerificationDomainError,
  VerificationEvidenceAdequacy,
} from '../src/modules/verification/domain';

const author = 'principal::author';
const editor = 'principal::material-editor';
const verifier = 'principal::independent-verifier';
const claim = () => KnowledgeClaimId.from('knowledge::synthetic/claim');

const input = () => ({
  target: {
    claimId: claim(),
    meaningRevision: 2,
    evidenceVersion: 4,
    authorPrincipalId: author,
    materialEditorPrincipalIds: [editor],
  },
  trustedVerifierPrincipalId: verifier,
  scopedAuthority: 'allow' as const,
  expectedMeaningRevision: 2,
  expectedEvidenceVersion: 4,
  evidenceAdequacy: VerificationEvidenceAdequacy.Sufficient,
});

const eligibleCandidate = () => {
  const result = evaluateIndependentAssessment(input());
  if (result.outcome !== 'eligible') {
    throw new Error('Expected an eligible candidate.');
  }
  return result.candidate;
};

describe('VER-01 independent Knowledge claim assessment domain core', () => {
  it('allows scoped independent assessment of the exact current snapshot (PA-18)', () => {
    const result = evaluateIndependentAssessment(input());
    expect(result).toMatchObject({
      outcome: 'eligible',
      candidate: {
        meaningRevision: 2,
        assessedEvidenceVersion: 4,
        verifierPrincipalId: verifier,
      },
    });
    if (result.outcome !== 'eligible') throw new Error();
    expect(result.candidate.claimId.value).toBe('knowledge::synthetic/claim');
    expect(Object.isFrozen(result.candidate)).toBe(true);
    expect(result.candidate).not.toHaveProperty('verified');
    expect(result.candidate).not.toHaveProperty('published');
    expect(result.candidate).not.toHaveProperty('truthScore');
  });

  it.each([author, editor])(
    'denies an author or material editor despite another Verifier assignment (PA-17)',
    (trustedVerifierPrincipalId) => {
      expect(
        evaluateIndependentAssessment({
          ...input(),
          trustedVerifierPrincipalId,
        }),
      ).toEqual({
        outcome: 'denied',
        reason: VerificationDenialReason.SelfVerification,
      });
    },
  );

  it('does not invent an organization-wide independence restriction (PA-31)', () => {
    const result = evaluateIndependentAssessment(input());
    expect(result.outcome).toBe('eligible');
    // No organization membership is used; only principal identity matters.
  });

  it.each(['deny', undefined, 'unknown'])(
    'defaults to deny without accepted exact scoped authority (%p)',
    (scopedAuthority) => {
      expect(
        evaluateIndependentAssessment({
          ...input(),
          scopedAuthority: scopedAuthority as 'allow',
        }),
      ).toEqual({
        outcome: 'denied',
        reason: VerificationDenialReason.NotAuthorized,
      });
    },
  );

  it('rejects stale meaning revision, even when the evidence head is unchanged (PA-20)', () => {
    expect(
      evaluateIndependentAssessment({
        ...input(),
        expectedMeaningRevision: 1,
      }),
    ).toEqual({
      outcome: 'denied',
      reason: VerificationDenialReason.StaleMeaning,
    });
  });

  it('rejects stale or future evidence snapshots before positive assessment', () => {
    for (const expectedEvidenceVersion of [3, 5]) {
      expect(
        evaluateIndependentAssessment({
          ...input(),
          expectedEvidenceVersion,
        }),
      ).toEqual({
        outcome: 'denied',
        reason: VerificationDenialReason.StaleEvidence,
      });
    }
  });

  it.each([VerificationEvidenceAdequacy.Insufficient, undefined])(
    'does not permit positive assessment on insufficient/unknown evidence (PA-19)',
    (evidenceAdequacy) => {
      expect(
        evaluateIndependentAssessment({
          ...input(),
          evidenceAdequacy: evidenceAdequacy as VerificationEvidenceAdequacy,
        }),
      ).toEqual({
        outcome: 'denied',
        reason: VerificationDenialReason.InsufficientEvidence,
      });
    },
  );

  it('does not inherit an earlier assessment when material meaning changes (PA-20)', () => {
    const candidate = eligibleCandidate();
    const changed = {
      claimId: candidate.claimId,
      meaningRevision: 3,
      evidenceVersion: 4,
    };
    expect(assessmentAppliesToMeaning(candidate, changed)).toBe(false);
    expect(assessmentCoversExactEvidence(candidate, changed)).toBe(false);
  });

  it('preserves scope across cosmetic edits without inventing a revision', () => {
    const candidate = eligibleCandidate();
    expect(
      assessmentCoversExactEvidence(candidate, {
        claimId: candidate.claimId,
        meaningRevision: 2,
        evidenceVersion: 4,
      }),
    ).toBe(true);
  });

  it('does not extend an earlier assessment to newly attached citation evidence', () => {
    const candidate = eligibleCandidate();
    const supplemented = {
      claimId: candidate.claimId,
      meaningRevision: 2,
      evidenceVersion: 5,
    };
    expect(assessmentAppliesToMeaning(candidate, supplemented)).toBe(true);
    expect(assessmentCoversExactEvidence(candidate, supplemented)).toBe(false);
    expect(candidate.assessedEvidenceVersion).toBe(4);
  });

  it('does not carry an assessment across distinct same-name claim IDs', () => {
    const candidate = eligibleCandidate();
    expect(
      assessmentAppliesToMeaning(candidate, {
        claimId: KnowledgeClaimId.from('knowledge::synthetic/other'),
        meaningRevision: 2,
      }),
    ).toBe(false);
  });

  it.each([
    { field: 'trustedVerifierPrincipalId', value: '' },
    { field: 'trustedVerifierPrincipalId', value: null },
    { field: 'expectedMeaningRevision', value: 0 },
    { field: 'expectedMeaningRevision', value: 1.5 },
    { field: 'expectedEvidenceVersion', value: -1 },
    { field: 'expectedEvidenceVersion', value: Number.MAX_SAFE_INTEGER + 1 },
  ])('refuses invalid request input: $field', ({ field, value }) => {
    expect(() =>
      evaluateIndependentAssessment({ ...input(), [field]: value }),
    ).toThrow(VerificationDomainError);
  });

  it.each([
    { field: 'claimId', value: { value: 'forged-id' } },
    { field: 'meaningRevision', value: -1 },
    { field: 'evidenceVersion', value: -1 },
    { field: 'authorPrincipalId', value: ' ' },
    { field: 'materialEditorPrincipalIds', value: undefined },
    { field: 'materialEditorPrincipalIds', value: [''] },
  ])(
    'refuses incomplete or forged trusted target: $field',
    ({ field, value }) => {
      expect(() =>
        evaluateIndependentAssessment({
          ...input(),
          target: { ...input().target, [field]: value },
        }),
      ).toThrow(VerificationDomainError);
    },
  );

  it('does not invoke untrusted accessor fields or accept inherited properties', () => {
    const bad = { ...input() };
    const getter = jest.fn(() => input().target);
    Object.defineProperty(bad, 'target', { get: getter });
    expect(() => evaluateIndependentAssessment(bad)).toThrow(
      VerificationDomainError,
    );
    expect(getter).not.toHaveBeenCalled();
    expect(() => evaluateIndependentAssessment(Object.create(input()))).toThrow(
      VerificationDomainError,
    );
  });

  it('rejects unsupported fields that could impersonate approval or publication', () => {
    for (const field of ['isVerified', 'published', 'organizationApproved']) {
      expect(() =>
        evaluateIndependentAssessment({ ...input(), [field]: true }),
      ).toThrow(VerificationDomainError);
    }
  });
});
