import type { TransactionContext } from '../../../common/application/security-context';
import type {
  KnowledgeActor,
  KnowledgeMeaningSnapshot,
  KnowledgeWriteTarget,
} from './knowledge-admission.ports';
import type { KnowledgeRevision } from '../domain';

/** PROPOSED bounded locked-snapshot transition. Not global allocation, ABA,
 * restoration, rights or lifecycle policy acceptance. No default provider. */
export interface KnowledgeMaterialRevisionBinding {
  readonly target: KnowledgeWriteTarget;
  readonly actor: KnowledgeActor;
  readonly previous: KnowledgeMeaningSnapshot;
  readonly next: KnowledgeRevision;
  readonly evidencePolicy: 'locked-claim-watermark';
}
export type KnowledgeMaterialRevisionDecision =
  | Readonly<{
      status: 'allowed';
      binding: KnowledgeMaterialRevisionBinding;
      decision: object;
      expiresAt: number;
    }>
  | Readonly<{ status: 'denied' | 'unavailable' }>;
export interface KnowledgeMaterialRevisionPolicy {
  evaluate(
    binding: KnowledgeMaterialRevisionBinding,
    tx: TransactionContext,
  ): Promise<KnowledgeMaterialRevisionDecision>;
  /** Original decision, exact original binding; pure, no new locks/registrations. */
  recheck(
    decision: object,
    binding: KnowledgeMaterialRevisionBinding,
    tx: TransactionContext,
  ): Promise<boolean>;
}
