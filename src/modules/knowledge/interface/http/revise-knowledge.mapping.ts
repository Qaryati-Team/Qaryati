import { KnowledgeClaimId } from '../../domain';
import type { ReviseKnowledgeCommand } from '../../application/knowledge-admission.ports';
import { toCreateKnowledgeCommand } from './create-knowledge.mapping';
import type { ReviseKnowledgeRequest } from './revise-knowledge.request';
/** Capture only data properties; original array is inspected by the creation mapper. */
export function toReviseKnowledgeCommand(
  villageId: string,
  claimId: string,
  request: ReviseKnowledgeRequest,
): ReviseKnowledgeCommand {
  if (!request || typeof request !== 'object' || Array.isArray(request))
    throw new Error('Invalid');
  const fields: Record<string, PropertyDescriptor> =
    Object.getOwnPropertyDescriptors(request);
  const keys = Reflect.ownKeys(request);
  const allowed = [
    'expectedRevision',
    'statement',
    'citations',
    'changeReason',
  ];
  if (
    keys.length !== 4 ||
    keys.some(
      (k) =>
        typeof k !== 'string' ||
        !allowed.includes(k) ||
        !fields[k] ||
        !('value' in fields[k]),
    )
  )
    throw new Error('Invalid');
  const expectedRevision: unknown = fields.expectedRevision.value;
  if (
    typeof expectedRevision !== 'number' ||
    !Number.isSafeInteger(expectedRevision) ||
    expectedRevision < 1
  )
    throw new Error('Invalid');
  const base = toCreateKnowledgeCommand(villageId, {
    statement: fields.statement.value as string,
    origins: fields.citations.value as ReviseKnowledgeRequest['citations'],
    reason: fields.changeReason.value as string,
  });
  const claim = KnowledgeClaimId.from(claimId);
  if (
    claim.value.includes('\0') ||
    base.villageId.value.includes('\0') ||
    base.origins.some((o) => o.sourceId.value.includes('\0'))
  )
    throw new Error('Invalid');
  return Object.freeze({ ...base, claimId: claim, expectedRevision });
}
