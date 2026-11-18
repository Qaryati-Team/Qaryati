import { captureData, KnowledgeDomainError } from './domain-validation';
import { KnowledgeClaimId } from './knowledge-claim-id';
import { KnowledgeStatement } from './knowledge-statement';

export interface CreateKnowledgeRevision {
  readonly claimId: KnowledgeClaimId;
  readonly meaningRevision: number;
  readonly statement: KnowledgeStatement;
}

/**
 * Structurally valid supplied meaning, NOT an admitted claim or revision write.
 * D10/D16 adequacy, D11 audit, authority and public eligibility are not decided here.
 */
export class KnowledgeRevision {
  private constructor(
    readonly claimId: KnowledgeClaimId,
    readonly meaningRevision: number,
    readonly statement: KnowledgeStatement,
  ) {
    Object.freeze(this);
  }

  static create(input: CreateKnowledgeRevision): KnowledgeRevision {
    const { claimId, meaningRevision, statement } = captureData(input, [
      'claimId',
      'meaningRevision',
      'statement',
    ]);
    if (!KnowledgeClaimId.isFactoryCreated(claimId)) {
      throw new KnowledgeDomainError(
        'Knowledge revision requires a factory-created claim ID.',
      );
    }
    if (!KnowledgeStatement.isFactoryCreated(statement)) {
      throw new KnowledgeDomainError(
        'Knowledge revision requires a factory-created statement.',
      );
    }
    if (
      typeof meaningRevision !== 'number' ||
      !Number.isSafeInteger(meaningRevision) ||
      meaningRevision < 1
    ) {
      throw new KnowledgeDomainError(
        'Meaning revision must be a positive safe integer.',
      );
    }
    return new KnowledgeRevision(claimId, meaningRevision, statement);
  }
}
