import type { KnowledgeInitialEvidence } from '../application/knowledge-admission.ports';
import { KnowledgeRevision } from '../domain';
import { Citation } from '../../sources/domain';
import { TypeOrmCitationEvidenceRepository } from '../../sources/infrastructure/persistence/typeorm-citation-evidence.repository';
import { IdentityUnitOfWork } from '../../identity/infrastructure/unit-of-work';

/** PROPOSED initial-version mapping: fresh claim starts at empty 0, append once
 * per supplied citation. No read/current-head inference, dedup, replay or nested
 * UnitOfWork. This integration choice is not acceptance of D01-D08.
 */
export class KnowledgeInitialCitationEvidence implements KnowledgeInitialEvidence {
  constructor(
    private readonly work: IdentityUnitOfWork,
    private readonly repository: TypeOrmCitationEvidenceRepository,
    private readonly eventIds: { next(): string },
    private readonly ownsCreation: (
      ...args: [
        Parameters<KnowledgeInitialEvidence['attach']>[0],
        Parameters<KnowledgeInitialEvidence['attach']>[1],
        Parameters<KnowledgeInitialEvidence['attach']>[3],
        Parameters<KnowledgeInitialEvidence['attach']>[5],
      ]
    ) => boolean,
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
      this.work.manager(tx);
      const fields = Object.getOwnPropertyDescriptors(next);
      next = KnowledgeRevision.create({
        claimId: fields.claimId!.value!,
        meaningRevision: fields.meaningRevision!.value!,
        statement: fields.statement!.value!,
      });
      if (
        target.action !== 'create' ||
        !next.claimId.equals(target.claimId) ||
        this.ownsCreation(target, next, actor, tx) !== true ||
        !Array.isArray(citations) ||
        !citations.length
      )
        throw new Error('Invalid');
      // Snapshot the factory-created immutable values before the first await.
      const inputs = Array.from(citations, (citation) => {
        if (
          !Citation.isFactoryCreated(citation) ||
          citation.target.kind !== 'knowledge-claim' ||
          citation.target.subjectId !== target.claimId.value ||
          citation.target.meaningRevision !== next.meaningRevision
        )
          throw new Error('Invalid');
        return citation;
      });
      let expectedEvidenceVersion = 0;
      for (const citation of inputs) {
        const result = await this.repository.appendKnowledge(
          {
            kind: 'knowledge',
            claimId: target.claimId,
            villageId: target.villageId,
            meaningRevision: next.meaningRevision,
          },
          {
            eventId: this.eventIds.next(),
            sourceId: citation.sourceId,
            expectedEvidenceVersion,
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
        if (result.evidenceVersion !== expectedEvidenceVersion + 1)
          throw new Error('Conflict');
        expectedEvidenceVersion = result.evidenceVersion;
      }
    } catch {
      try {
        this.work.deny(tx);
      } catch {
        /* inactive/foreign unit */
      }
      throw new Error('Knowledge initial evidence unavailable.');
    }
  };
}
