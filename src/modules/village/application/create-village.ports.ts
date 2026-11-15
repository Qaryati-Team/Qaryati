import { Village, VillageId } from '../domain';

import type {
  TrustedPrincipal,
  TransactionContext,
} from '../../../common/application/security-context';
export type {
  TrustedExecutionContext,
  TrustedPrincipal,
  TransactionContext,
  PrincipalResolution,
  TrustedPrincipalResolver,
  UnitOfWork,
} from '../../../common/application/security-context';

export const CREATE_VILLAGE_AUTHORIZATION_REQUEST = Object.freeze({
  operation: 'Create Village Information',
  permission: 'W',
  informationType: 'Village Information',
} as const);

export type CreateVillageAuthorizationResult =
  { readonly effect: 'allow' } | { readonly effect: 'deny' };

/**
 * An allow is valid only after this port has registered commit-critical
 * principal, exact operation/type, bounded creation scope, assignment,
 * revocation and expiry validation with the supplied UnitOfWork transaction.
 * Creation scope must come from trusted policy state, never command content or
 * the generated VillageId. Missing or unevaluable authority denies.
 */
export interface CreateVillageAuthorization {
  authorizeForCommit(
    request: typeof CREATE_VILLAGE_AUTHORIZATION_REQUEST,
    principal: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<CreateVillageAuthorizationResult>;
}

export interface VillageIdSupplier {
  next(): VillageId;
}

/** Insert-only. No name lookup, merge, update or upsert behavior is permitted. */
export interface VillageRepository {
  insert(village: Village, transaction: TransactionContext): Promise<void>;
}

export class VillageIdConflictError extends Error {
  constructor() {
    super('Village ID already exists.');
    this.name = 'VillageIdConflictError';
  }
}

export interface VillageCreatedAuditInput {
  readonly target: Village;
  readonly actor: TrustedPrincipal;
  readonly reason: string;
  readonly transaction: TransactionContext;
}

/**
 * Appends mandatory VillageCreated evidence in the supplied transaction.
 * The adapter supplies trusted server time and validates the typed target.
 */
export interface VillageAudit {
  appendVillageCreated(input: VillageCreatedAuditInput): Promise<void>;
}
