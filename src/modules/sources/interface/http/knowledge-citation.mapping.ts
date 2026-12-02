import { KnowledgeClaimId } from '../../../knowledge/domain';
import { requireNonBlank } from '../../../knowledge/domain/domain-validation';
import { VillageId } from '../../../village/domain';
import { SourceId } from '../../domain';
import { citationData } from '../../application/citation-source-use.ports';
import type { AttachKnowledgeCitation } from '../../application/attach-knowledge-citation';
import type { AttachKnowledgeCitationRequest } from './knowledge-citation.request';

/** Data-only capture after the existing HTTP ValidationPipe. Proxy traps are outside this boundary. */
export function toAttachKnowledgeCitation(
  village: string,
  claim: string,
  input: AttachKnowledgeCitationRequest,
): AttachKnowledgeCitation {
  const body = citationData(input, [
    'expectedRevision',
    'expectedEvidenceVersion',
    'citation',
    'changeReason',
  ]);
  const citation = citationData(body.citation, [
    'sourceRef',
    'locator',
    'usageContext',
  ]);
  if (
    typeof body.expectedRevision !== 'number' ||
    !Number.isSafeInteger(body.expectedRevision) ||
    body.expectedRevision < 1 ||
    typeof body.expectedEvidenceVersion !== 'number' ||
    !Number.isSafeInteger(body.expectedEvidenceVersion) ||
    body.expectedEvidenceVersion < 0 ||
    body.expectedEvidenceVersion >= Number.MAX_SAFE_INTEGER
  )
    throw new Error('Invalid');
  const villageId = VillageId.from(village),
    claimId = KnowledgeClaimId.from(claim),
    sourceId = SourceId.from(citation.sourceRef as string);
  if (
    [villageId.value, claimId.value, sourceId.value].some((value) =>
      value.includes('\0'),
    )
  )
    throw new Error('Invalid');
  return Object.freeze({
    villageId,
    claimId,
    sourceId,
    expectedRevision: body.expectedRevision,
    expectedEvidenceVersion: body.expectedEvidenceVersion,
    reason: requireNonBlank(body.changeReason, 'Citation reason'),
    ...(citation.locator === undefined
      ? {}
      : { locator: requireNonBlank(citation.locator, 'Citation locator') }),
    ...(citation.usageContext === undefined
      ? {}
      : {
          usageContext: requireNonBlank(
            citation.usageContext,
            'Citation usage context',
          ),
        }),
  });
}
