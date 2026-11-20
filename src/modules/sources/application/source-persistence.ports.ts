import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';
import type { SourceDescriptor, SourceId } from '../domain';
import type { SourceReadScope } from './source-resolution.ports';

/** PROPOSED SRC-02 consumer contracts, not accepted production integration.
 * This isolated slice stores protected immutable source descriptions only.
 * Citation targets, heads, metadata correction and real rights remain pending.
 */
export interface RegisterProtectedSource {
  readonly sourceId: SourceId;
  readonly descriptor: SourceDescriptor;
  readonly reason: string;
}

export interface ProtectedSourceWriter {
  /** Caller owns the unit; return is not a commit receipt. */
  insert(
    input: RegisterProtectedSource,
    actor: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<void>;
}

export interface SourceRegistrationPolicy {
  /** Validate runtime actor provenance and exact registration/source scope.
   * Register commit-critical expiry/revocation checks with the supplied unit.
   * No caller flags/role or SourceId alone establish permission. No default allow.
   */
  authorizeForCommit(
    sourceId: SourceId,
    actor: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<boolean>;
}

export interface ProtectedSourceReadAccess {
  /** Validate runtime scope provenance, exact source, purpose and descriptor
   * fields before query and before return. No public classification is implied.
   * SourceResolver's disclosure boundary remains independently required.
   */
  permitsDescriptor(
    sourceId: SourceId,
    scope: SourceReadScope,
  ): Promise<boolean>;
}

export interface SourceRegistrationAudit {
  /** REQUIRED in the same physical transaction. Member 4 must supply an actual
   * typed information_source target, trusted actor/time and protected persistence.
   * This port is not the existing VillageCreated-only audit implementation.
   */
  appendSourceRegistered(
    input: Readonly<{
      sourceId: SourceId;
      actor: TrustedPrincipal;
      reason: string;
      transaction: TransactionContext;
    }>,
  ): Promise<void>;
}

export class SourcePersistenceError extends Error {
  constructor(
    readonly code: 'invalid-input' | 'denied' | 'conflict' | 'unavailable',
  ) {
    super(`Protected source persistence: ${code}.`);
    this.name = 'SourcePersistenceError';
  }
}
