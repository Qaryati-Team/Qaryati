// Framework-independent shared handles. Only trusted adapters mint these.
declare const executionBrand: unique symbol;
declare const principalBrand: unique symbol;
declare const transactionBrand: unique symbol;

export interface TrustedExecutionContext {
  readonly [executionBrand]: true;
}
export interface TrustedPrincipal {
  readonly [principalBrand]: true;
}
export interface TransactionContext {
  readonly [transactionBrand]: true;
}
export type PrincipalResolution =
  | { readonly status: 'resolved'; readonly principal: TrustedPrincipal }
  | { readonly status: 'not-authenticated' }
  | { readonly status: 'unavailable' };
export interface TrustedPrincipalResolver {
  resolve(context: TrustedExecutionContext): Promise<PrincipalResolution>;
}
export interface UnitOfWork {
  run<T>(work: (transaction: TransactionContext) => Promise<T>): Promise<T>;
}
