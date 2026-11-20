import type { TrustedExecutionContext } from '../../../common/application/security-context';
import { VillageId } from '../../village/domain';
import { KnowledgeClaimId } from '../../knowledge/domain';
import { PopulationObservationId } from '../../population/domain';
import { Citation, EvidenceEvent, SourceId } from '../domain';
import { EvidenceAppendFailure } from './citation-evidence.ports';
import type {
  AppendKnowledgeEvidence,
  AppendPopulationEvidence,
  CitationEvidenceDependencies,
  EvidenceAppendResult,
  EvidenceAppendFailureCode,
  EvidenceTarget,
} from './citation-evidence.ports';
import {
  captureEvidenceData,
  evidenceHead,
  nextEvidenceVersion,
} from './evidence-head';

function intent(kind: EvidenceTarget['kind'], input: unknown) {
  const identityKey = kind === 'knowledge-claim' ? 'claimId' : 'observationId';
  const data = captureEvidenceData(input, [
    'villageId',
    identityKey,
    'sourceId',
    'expectedRevision',
    'expectedEvidenceVersion',
    'locator',
    'usageContext',
    'reason',
  ]);
  if (
    !VillageId.isFactoryCreated(data.villageId) ||
    !SourceId.isFactoryCreated(data.sourceId) ||
    typeof data.reason !== 'string' ||
    !data.reason.trim()
  )
    throw new Error('Invalid intent.');
  let target: EvidenceTarget;
  let subjectId: string;
  if (kind === 'knowledge-claim') {
    if (!KnowledgeClaimId.isFactoryCreated(data.claimId))
      throw new Error('Invalid claim.');
    target = Object.freeze({
      kind,
      villageId: data.villageId,
      claimId: data.claimId,
    });
    subjectId = data.claimId.value;
  } else {
    if (!PopulationObservationId.isFactoryCreated(data.observationId))
      throw new Error('Invalid observation.');
    target = Object.freeze({
      kind,
      villageId: data.villageId,
      observationId: data.observationId,
    });
    subjectId = data.observationId.value;
  }
  const expected = evidenceHead({
    meaningRevision: data.expectedRevision,
    evidenceVersion: data.expectedEvidenceVersion,
  });
  const citation = Citation.create({
    sourceId: data.sourceId,
    target: { kind, subjectId, meaningRevision: expected.meaningRevision },
    locator: data.locator as string | undefined,
    usageContext: data.usageContext as string | undefined,
  });
  return Object.freeze({ target, expected, citation, reason: data.reason });
}

/** PROPOSED supplementation foundation, no production target adapters/migrations.
 * No initial admission/material revision, automatic verification/publication,
 * source registration, F05 endpoint or retry/idempotency guarantee is delivered.
 */
export class AppendCitationEvidence {
  constructor(private readonly dependencies: CitationEvidenceDependencies) {}
  appendKnowledge(
    input: AppendKnowledgeEvidence,
    context: TrustedExecutionContext,
  ): Promise<EvidenceAppendResult> {
    return this.execute('knowledge-claim', input, context);
  }
  appendPopulation(
    input: AppendPopulationEvidence,
    context: TrustedExecutionContext,
  ): Promise<EvidenceAppendResult> {
    return this.execute('population-observation', input, context);
  }
  private async execute(
    kind: EvidenceTarget['kind'],
    input: unknown,
    context: TrustedExecutionContext,
  ): Promise<EvidenceAppendResult> {
    let request: ReturnType<typeof intent>;
    try {
      request = intent(kind, input);
    } catch {
      return Object.freeze({ status: 'invalid-intent' });
    }
    const deps = this.dependencies;
    if (
      !deps.audit ||
      (kind === 'knowledge-claim' ? !deps.knowledge : !deps.population)
    )
      return Object.freeze({ status: 'unavailable' });
    try {
      const identity = captureEvidenceData(
        await deps.identity.resolve(context),
        ['status', 'principal', 'actorRef'],
      );
      if (
        (identity.status === 'denied' || identity.status === 'unavailable') &&
        !('principal' in identity) &&
        !('actorRef' in identity)
      )
        return Object.freeze({ status: identity.status });
      if (
        identity.status !== 'resolved' ||
        !identity.principal ||
        typeof identity.principal !== 'object' ||
        Array.isArray(identity.principal) ||
        typeof identity.actorRef !== 'string' ||
        !identity.actorRef.trim()
      )
        throw new Error('Invalid trusted identity response.');
      const principal = identity.principal as Parameters<
        typeof deps.policy.authorizeForCommit
      >[1];
      const actorRef = identity.actorRef;
      return await deps.work.run(async (transaction) => {
        try {
          if (
            (await deps.policy.authorizeForCommit(
              request.target,
              principal,
              transaction,
            )) !== true ||
            (await deps.policy.mayCite(
              request.citation.sourceId,
              request.target,
              principal,
              transaction,
            )) !== true
          )
            throw new EvidenceAppendFailure('denied');
          const response =
            request.target.kind === 'knowledge-claim'
              ? await deps.knowledge!.current(request.target, transaction)
              : await deps.population!.current(request.target, transaction);
          const current = captureEvidenceData(response, ['status', 'head']);
          if (current.status !== 'found') {
            if (
              'head' in current ||
              !['missing', 'denied', 'unavailable'].includes(
                current.status as string,
              )
            )
              throw new Error('Invalid head response.');
            throw new EvidenceAppendFailure(
              current.status as 'missing' | 'denied' | 'unavailable',
            );
          }
          const next = nextEvidenceVersion(
            evidenceHead(current.head),
            request.expected,
          );
          const event = EvidenceEvent.create({
            eventId: deps.eventIds.next(),
            citation: request.citation,
            evidenceVersion: next,
            actorRef,
            recordedAt: deps.clock.now(),
            reason: request.reason,
          });
          const appended =
            request.target.kind === 'knowledge-claim'
              ? await deps.knowledge!.append(
                  request.target,
                  request.expected,
                  event,
                  transaction,
                )
              : await deps.population!.append(
                  request.target,
                  request.expected,
                  event,
                  transaction,
                );
          if (appended !== true) {
            if (appended === false) throw new EvidenceAppendFailure('conflict');
            throw new Error('Invalid append response.');
          }
          if (request.target.kind === 'knowledge-claim')
            await deps.audit!.appendKnowledge(
              request.target,
              event,
              principal,
              transaction,
            );
          else
            await deps.audit!.appendPopulation(
              request.target,
              event,
              principal,
              transaction,
            );
          return Object.freeze({
            status: 'appended' as const,
            eventId: event.eventId,
            meaningRevision: event.meaningRevision,
            evidenceVersion: event.evidenceVersion,
            recordedAt: event.recordedAt,
          });
        } catch (error) {
          deps.work.deny(transaction);
          throw error;
        }
      });
    } catch (error) {
      // Never forward private SQL, source/locator, actor or dependency messages.
      try {
        if (error instanceof EvidenceAppendFailure) {
          const field = Object.getOwnPropertyDescriptor(error, 'code');
          const code: unknown =
            field && 'value' in field ? field.value : undefined;
          if (
            typeof code === 'string' &&
            [
              'invalid-intent',
              'denied',
              'missing',
              'conflict',
              'version-exhausted',
              'unavailable',
            ].includes(code)
          )
            return Object.freeze({ status: code as EvidenceAppendFailureCode });
        }
      } catch {
        /* Hostile thrown values are dependency failure. */
      }
      return Object.freeze({ status: 'unavailable' });
    }
  }
}
