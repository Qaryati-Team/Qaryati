import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';

/** Member 1 consumer seam for AUD-01; not acceptance of Member 4's implementation. */
export const IMPORTANT_CHANGE_EVIDENCE = Symbol('important-change-evidence');
export type VillageChangeAction = 'VillageCreated' | 'VillageUpdated';
export interface ImportantChangeEvidence {
  append(input: {
    readonly action: VillageChangeAction;
    readonly target: { readonly kind: 'Village'; readonly id: string };
    readonly actor: TrustedPrincipal;
    readonly reason: string;
    readonly transaction: TransactionContext;
  }): Promise<void>;
}
