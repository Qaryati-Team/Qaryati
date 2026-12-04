import { createMember3FictionalDataset } from './member3-fictional-dataset';
import type {
  CreateKnowledgeCommand,
  ReviseKnowledgeCommand,
} from '../modules/knowledge/application/knowledge-admission.ports';

/** Input plan only. Creation IDs are allocated by the trusted application; callers
 * must map its committed receipt to later revisions, never substitute fixture IDs. */
export function member3KnowledgeDemoInputs() {
  const dataset = createMember3FictionalDataset();
  return Object.freeze(
    dataset.knowledge.map((row) =>
      Object.freeze({
        fixtureClaimId: row.revision.claimId.value,
        fixtureRevision: row.revision.meaningRevision,
        create: Object.freeze({
          villageId: row.villageId,
          statement: row.revision.statement,
          origins: Object.freeze([
            { sourceId: row.citation.sourceId, locator: row.citation.locator },
          ]),
          reason: 'Fictional coursework demonstration',
        }) satisfies CreateKnowledgeCommand,
      }),
    ),
  );
}

/** Use only a prior successful creation receipt; the handler checks currentness. */
export function member3RevisionInput(
  row: ReturnType<typeof member3KnowledgeDemoInputs>[number],
  committedClaim: ReviseKnowledgeCommand['claimId'],
  expectedRevision: number,
): ReviseKnowledgeCommand {
  if (row.fixtureRevision !== expectedRevision + 1)
    throw new Error('Fictional revision sequence mismatch.');
  return Object.freeze({
    ...row.create,
    claimId: committedClaim,
    expectedRevision,
  });
}
