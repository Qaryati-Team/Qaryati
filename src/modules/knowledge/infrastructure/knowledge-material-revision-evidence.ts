import type { KnowledgeInitialEvidence } from '../application/knowledge-admission.ports';
import { IdentityUnitOfWork } from '../../identity/infrastructure/unit-of-work';
import { Citation } from '../../sources/domain';
import { TypeOrmCitationEvidenceRepository } from '../../sources/infrastructure/persistence/typeorm-citation-evidence.repository';

/** Continued claim-wide watermark, exact NEW revision membership. No zero reset,
 * retry, idempotency, source registration or historical attachment permission. */
export class KnowledgeMaterialRevisionEvidence implements KnowledgeInitialEvidence {
  constructor(
    private readonly work: IdentityUnitOfWork,
    private readonly repository: TypeOrmCitationEvidenceRepository,
    private readonly eventIds: { next(): string },
    private readonly baseline: (
      ...args: [
        Parameters<KnowledgeInitialEvidence['attach']>[0],
        Parameters<KnowledgeInitialEvidence['attach']>[1],
        Parameters<KnowledgeInitialEvidence['attach']>[3],
        Parameters<KnowledgeInitialEvidence['attach']>[5],
      ]
    ) => Promise<number>,
  ) {}
  attach: KnowledgeInitialEvidence['attach'] = async (
    target,
    next,
    citations,
    actor,
    reason,
    tx,
  ) => {
    try {
      let expected = await this.baseline(target, next, actor, tx);
      if (
        target.action !== 'material-revision' ||
        !Number.isSafeInteger(expected) ||
        expected < 0 ||
        !citations.length
      )
        throw new Error('Invalid');
      for (const citation of citations) {
        if (
          !Citation.isFactoryCreated(citation) ||
          citation.target.kind !== 'knowledge-claim' ||
          citation.target.subjectId !== target.claimId.value ||
          citation.target.meaningRevision !== next.meaningRevision ||
          expected === Number.MAX_SAFE_INTEGER
        )
          throw new Error('Invalid');
        const receipt = await this.repository.appendKnowledge(
          {
            kind: 'knowledge',
            claimId: target.claimId,
            villageId: target.villageId,
            meaningRevision: next.meaningRevision,
          },
          {
            eventId: this.eventIds.next(),
            sourceId: citation.sourceId,
            expectedEvidenceVersion: expected,
            reason,
            ...(citation.locator === undefined
              ? {}
              : { locator: citation.locator }),
            ...(citation.usageContext === undefined
              ? {}
              : { usageContext: citation.usageContext }),
          },
          actor.principal,
          tx,
        );
        if (receipt.evidenceVersion !== expected + 1)
          throw new Error('Conflict');
        expected = receipt.evidenceVersion;
      }
    } catch {
      this.work.deny(tx);
      throw new Error('Knowledge revision evidence unavailable.');
    }
  };
}
