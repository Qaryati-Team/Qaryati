import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';
import { VillageId } from '../../village/domain';
import { PopulationObservation, PopulationObservationId } from '../domain';

export type {
  TrustedExecutionContext,
  TrustedPrincipal,
  TransactionContext,
  PrincipalResolution,
  TrustedPrincipalResolver,
  UnitOfWork,
} from '../../../common/application/security-context';

export interface PopulationWriteAuthorizationRequest {
  readonly operation: 'Add / Correct Population';
  readonly permission: 'W';
  readonly informationType: 'Population Information';
  readonly scope: { readonly kind: 'village'; readonly villageId: string };
}

export type PopulationAuthorizationResult =
  { readonly effect: 'allow' } | { readonly effect: 'deny' };

/**
 * An allow is valid only after the adapter has registered commit-critical
 * principal, exact operation/type, village scope, assignment, revocation and
 * expiry validation with the supplied transaction. Missing or unevaluable
 * authority denies.
 */
export interface PopulationAuthorization {
  authorizeForCommit(
    request: PopulationWriteAuthorizationRequest,
    principal: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<PopulationAuthorizationResult>;
}

export interface PopulationObservationIdSupplier {
  next(): PopulationObservationId;
}

/** Insert and scoped lookup only: no update, upsert, merge or delete. */
export interface PopulationObservationRepository {
  insert(
    observation: PopulationObservation,
    transaction: TransactionContext,
  ): Promise<void>;
  /** Returns only an observation that belongs to the given Village. */
  findInVillage(
    id: PopulationObservationId,
    villageId: VillageId,
    transaction: TransactionContext,
  ): Promise<PopulationObservation | undefined>;
}

export class PopulationObservationIdConflictError extends Error {
  constructor() {
    super('Population observation ID already exists.');
    this.name = 'PopulationObservationIdConflictError';
  }
}

export class PopulationVillageNotFoundError extends Error {
  constructor() {
    super('Population observation Village does not exist.');
    this.name = 'PopulationVillageNotFoundError';
  }
}

export interface PopulationObservationAdmittedAuditInput {
  readonly target: PopulationObservation;
  readonly actor: TrustedPrincipal;
  readonly reason: string;
  readonly transaction: TransactionContext;
}

/**
 * PROPOSED Member 2 consumer port for D11 important-change evidence. No
 * accepted Member 4 contract or production adapter exists yet, so production
 * composition has none and every protected write fails closed. Test doubles
 * are not production audit evidence.
 */
export interface PopulationObservationAudit {
  appendObservationAdmitted(
    input: PopulationObservationAdmittedAuditInput,
  ): Promise<void>;
}
