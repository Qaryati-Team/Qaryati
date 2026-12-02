import type {
  TransactionContext,
  TrustedExecutionContext,
  TrustedPrincipal,
  UnitOfWork,
} from '../../../common/application/security-context';
import { KnowledgeClaimId } from '../../knowledge/domain';
import { VillageId } from '../../village/domain';
import { SourceId } from '../domain';
import type { EvidenceIdentity } from './citation-evidence.ports';
import { CitationPersistenceError } from './citation-persistence.ports';
import { citationData } from './citation-source-use.ports';

/** Internal evidence-only intent; revision allocation and Knowledge W are not part of it. */
export interface AttachKnowledgeCitation {
  readonly villageId: VillageId;
  readonly claimId: KnowledgeClaimId;
  readonly sourceId: SourceId;
  readonly expectedRevision: number;
  readonly expectedEvidenceVersion: number;
  readonly reason: string;
  readonly locator?: string;
  readonly usageContext?: string;
}

export type KnowledgeCitationResult =
  | Readonly<{
      status: 'appended';
      eventId: string;
      subjectRevision: number;
      evidenceVersion: number;
    }>
  | Readonly<{
      status: 'invalid-intent' | 'denied' | 'conflict' | 'unavailable';
    }>;

/** Trusted transaction-scoped composition, not an authorization capability.
 * Implementations must establish the original Source Attribution W and Source-use
 * decisions before the claim lock, resolve only the active authoritative current
 * revision, CAS the claim-wide evidence head, append typed Audit in this same
 * physical transaction and register the original final authorization checks.
 * No implementation or operational authority is supplied by this interface. */
export interface KnowledgeCitationParticipant {
  appendCurrent(
    command: AttachKnowledgeCitation,
    eventId: string,
    principal: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<
    Readonly<{
      eventId: string;
      subjectRevision: number;
      evidenceVersion: number;
    }>
  >;
}

export interface KnowledgeCitationDependencies {
  readonly work: UnitOfWork & { deny(tx: TransactionContext): void };
  readonly identity: EvidenceIdentity;
  readonly participant?: KnowledgeCitationParticipant;
  readonly eventIds: { next(): string };
}

/** Unregistered application boundary. Success is returned only after work.run commits. */
export class AttachKnowledgeCitationHandler {
  constructor(private readonly dependencies: KnowledgeCitationDependencies) {}

  async execute(
    command: AttachKnowledgeCitation,
    context: TrustedExecutionContext,
  ): Promise<KnowledgeCitationResult> {
    let result: KnowledgeCitationResult | undefined;
    try {
      return await this.dependencies.work.run(async (tx) => {
        result = await this.appendInTransaction(command, context, tx);
        return result;
      });
    } catch {
      return Object.freeze({
        status:
          result && result.status !== 'appended'
            ? result.status
            : 'unavailable',
      });
    }
  }

  async appendInTransaction(
    command: AttachKnowledgeCitation,
    context: TrustedExecutionContext,
    tx: TransactionContext,
  ): Promise<KnowledgeCitationResult> {
    let status: 'invalid-intent' | 'denied' | 'conflict' | 'unavailable' =
      'invalid-intent';
    try {
      const fields = citationData(command, [
        'villageId',
        'claimId',
        'sourceId',
        'expectedRevision',
        'expectedEvidenceVersion',
        'reason',
        'locator',
        'usageContext',
      ]);
      if (
        !VillageId.isFactoryCreated(fields.villageId) ||
        !KnowledgeClaimId.isFactoryCreated(fields.claimId) ||
        !SourceId.isFactoryCreated(fields.sourceId) ||
        typeof fields.expectedRevision !== 'number' ||
        !Number.isSafeInteger(fields.expectedRevision) ||
        fields.expectedRevision < 1 ||
        typeof fields.expectedEvidenceVersion !== 'number' ||
        !Number.isSafeInteger(fields.expectedEvidenceVersion) ||
        fields.expectedEvidenceVersion < 0 ||
        fields.expectedEvidenceVersion >= Number.MAX_SAFE_INTEGER ||
        typeof fields.reason !== 'string' ||
        !fields.reason.trim() ||
        [fields.locator, fields.usageContext].some(
          (value) =>
            value !== undefined && (typeof value !== 'string' || !value.trim()),
        )
      )
        throw new Error('Invalid intent.');
      const captured: AttachKnowledgeCitation = Object.freeze({
        villageId: fields.villageId,
        claimId: fields.claimId,
        sourceId: fields.sourceId,
        expectedRevision: fields.expectedRevision,
        expectedEvidenceVersion: fields.expectedEvidenceVersion,
        reason: fields.reason,
        ...(fields.locator === undefined
          ? {}
          : { locator: fields.locator as string }),
        ...(fields.usageContext === undefined
          ? {}
          : { usageContext: fields.usageContext as string }),
      });
      status = 'unavailable';
      const participant = this.dependencies.participant;
      if (!participant) throw new Error('Unavailable.');
      const identity = await this.dependencies.identity.resolve(context);
      if (identity.status !== 'resolved') {
        status = identity.status === 'denied' ? 'denied' : 'unavailable';
        throw new Error('Unavailable.');
      }
      const eventId = this.dependencies.eventIds.next();
      if (typeof eventId !== 'string' || !eventId.trim())
        throw new Error('Unavailable.');
      const receipt = citationData(
        await participant.appendCurrent(
          captured,
          eventId,
          identity.principal,
          tx,
        ),
        ['eventId', 'subjectRevision', 'evidenceVersion'],
      );
      if (
        receipt.eventId !== eventId ||
        receipt.subjectRevision !== captured.expectedRevision ||
        receipt.evidenceVersion !== captured.expectedEvidenceVersion + 1
      )
        throw new Error('Invalid receipt.');
      return Object.freeze({
        status: 'appended',
        eventId,
        subjectRevision: receipt.subjectRevision as number,
        evidenceVersion: receipt.evidenceVersion as number,
      });
    } catch (error) {
      try {
        this.dependencies.work.deny(tx);
      } catch {
        /* closed or foreign */
      }
      try {
        if (error instanceof CitationPersistenceError)
          status =
            error.code === 'conflict'
              ? 'conflict'
              : error.code === 'denied' || error.code === 'missing'
                ? 'denied'
                : 'unavailable';
      } catch {
        status = 'unavailable';
      }
      return Object.freeze({ status });
    }
  }
}
