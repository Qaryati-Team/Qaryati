import type {
  TransactionContext,
  TrustedExecutionContext,
  UnitOfWork,
} from '../../../common/application/security-context';
import { PopulationObservationId } from '../../population/domain';
import { VillageId } from '../../village/domain';
import { SourceId } from '../domain';
import type { EvidenceIdentity } from './citation-evidence.ports';
import {
  CitationAppendInput,
  CitationEvidencePersistence,
  CitationPersistenceError,
} from './citation-persistence.ports';
import { citationData } from './citation-source-use.ports';

/** PROPOSED identity-native supplementation, NOT initial Population admission,
 * correction, D08 adequacy, a numeric PopulationEvidenceHost or a public DTO.
 */
export interface AttachPopulationCitation extends Omit<
  CitationAppendInput,
  'eventId'
> {
  readonly observationId: PopulationObservationId;
  readonly villageId: VillageId;
}
export type PopulationCitationResult =
  | Readonly<{ status: 'appended'; eventId: string; evidenceVersion: number }>
  | Readonly<{
      status: 'invalid-intent' | 'denied' | 'conflict' | 'unavailable';
    }>;
export interface PopulationCitationDependencies {
  readonly work: UnitOfWork & { deny(tx: TransactionContext): void };
  readonly identity: EvidenceIdentity;
  readonly evidence?: Pick<CitationEvidencePersistence, 'appendPopulation'>;
  readonly eventIds: { next(): string };
}

/** PROPOSED internal protected writer. A receipt exists only after the owner
 * commits; appendInTransaction returns a provisional result to a trusted owner.
 * No client actor, classification, rights or meaningRevision is accepted.
 */
export class AttachPopulationCitationHandler {
  constructor(private readonly dependencies: PopulationCitationDependencies) {}

  async execute(
    command: AttachPopulationCitation,
    context: TrustedExecutionContext,
  ): Promise<PopulationCitationResult> {
    let result: PopulationCitationResult | undefined;
    try {
      return await this.dependencies.work.run(async (tx) => {
        result = await this.appendInTransaction(command, context, tx);
        return result;
      });
    } catch {
      // Never turn final SEC-02 rejection into a successful provisional receipt.
      return Object.freeze({
        status:
          result && result.status !== 'appended'
            ? result.status
            : 'unavailable',
      });
    }
  }

  async appendInTransaction(
    command: AttachPopulationCitation,
    context: TrustedExecutionContext,
    tx: TransactionContext,
  ): Promise<PopulationCitationResult> {
    let status: 'invalid-intent' | 'denied' | 'conflict' | 'unavailable' =
      'invalid-intent';
    try {
      const v = citationData(command, [
        'observationId',
        'villageId',
        'sourceId',
        'expectedEvidenceVersion',
        'reason',
        'locator',
        'usageContext',
      ]);
      if (
        !PopulationObservationId.isFactoryCreated(v.observationId) ||
        !VillageId.isFactoryCreated(v.villageId) ||
        !SourceId.isFactoryCreated(v.sourceId) ||
        typeof v.expectedEvidenceVersion !== 'number' ||
        !Number.isSafeInteger(v.expectedEvidenceVersion) ||
        v.expectedEvidenceVersion < 0 ||
        typeof v.reason !== 'string' ||
        !v.reason.trim() ||
        [v.locator, v.usageContext].some(
          (x) => x !== undefined && (typeof x !== 'string' || !x.trim()),
        )
      )
        throw new Error('Invalid intent.');
      const target = Object.freeze({
        kind: 'population' as const,
        observationId: v.observationId,
        villageId: v.villageId,
      });
      const captured = Object.freeze({
        sourceId: v.sourceId,
        expectedEvidenceVersion: v.expectedEvidenceVersion,
        reason: v.reason,
        ...(v.locator === undefined ? {} : { locator: v.locator as string }),
        ...(v.usageContext === undefined
          ? {}
          : { usageContext: v.usageContext as string }),
      });
      status = 'unavailable';
      const evidence = this.dependencies.evidence;
      if (!evidence) throw new Error('Unavailable.');
      const resolved = await this.dependencies.identity.resolve(context);
      if (resolved.status !== 'resolved') {
        status = resolved.status === 'denied' ? 'denied' : 'unavailable';
        throw new Error('Unavailable.');
      }
      const eventId = this.dependencies.eventIds.next();
      if (typeof eventId !== 'string' || !eventId.trim())
        throw new Error('Unavailable.');
      const receipt = citationData(
        await evidence.appendPopulation(
          target,
          Object.freeze({ ...captured, eventId }),
          resolved.principal,
          tx,
        ),
        ['eventId', 'evidenceVersion'],
      );
      if (
        receipt.eventId !== eventId ||
        typeof receipt.evidenceVersion !== 'number' ||
        !Number.isSafeInteger(receipt.evidenceVersion) ||
        receipt.evidenceVersion !== captured.expectedEvidenceVersion + 1
      )
        throw new Error('Invalid receipt.');
      return Object.freeze({
        status: 'appended',
        eventId,
        evidenceVersion: receipt.evidenceVersion,
      });
    } catch (error) {
      // Poison BEFORE inspecting even a hostile thrown Proxy/prototype.
      try {
        this.dependencies.work.deny(tx);
      } catch {
        /* foreign/closed unit */
      }
      try {
        if (error instanceof CitationPersistenceError) {
          const code = error.code;
          status =
            code === 'conflict'
              ? 'conflict'
              : code === 'denied' || code === 'missing'
                ? 'denied'
                : 'unavailable';
        }
      } catch {
        status = 'unavailable';
      }
      return Object.freeze({ status });
    }
  }
}
