import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';
import {
  CREATE_VILLAGE_AUTHORIZATION_REQUEST,
  type CreateVillageAuthorization,
} from '../../village/application/create-village.ports';
import { AuthenticationService, AuthenticatedIdentity } from './authentication';
import {
  AuthorizationDeniedError,
  EffectiveAuthority,
  matchingAuthority,
  PolicyRequest,
  PolicyResult,
  validRequest,
} from '../domain/authorization';

export interface AuthorizationContext {
  readonly principal: TrustedPrincipal;
  readonly transaction: TransactionContext;
}
export interface TransactionParticipation {
  registerAuthorization(
    transaction: TransactionContext,
    check: () => Promise<void>,
  ): void;
  deny(transaction: TransactionContext): void;
}
export interface AuthorityState {
  lock(transaction: TransactionContext): Promise<void>;
  now(transaction: TransactionContext): Promise<number>;
  activeIdentity(
    identity: AuthenticatedIdentity,
    transaction: TransactionContext,
    at: number,
  ): Promise<boolean>;
  authorities(
    principalId: string,
    transaction: TransactionContext,
  ): Promise<readonly EffectiveAuthority[]>;
  // undefined means the owning module has not supplied authoritative independence evidence.
  materialEditors(
    request: PolicyRequest,
    transaction: TransactionContext,
  ): Promise<readonly string[] | undefined>;
}

export class PolicyDecision {
  constructor(
    private readonly authentication: AuthenticationService,
    private readonly state: AuthorityState,
    private readonly transactions: TransactionParticipation,
    private readonly privilegedDevelopmentFixtures = false,
  ) {}

  evaluate(
    input: PolicyRequest,
    context: AuthorizationContext,
  ): Promise<PolicyResult> {
    return this.evaluateBound(input, context);
  }

  /** Internal reservation seam. The expected ID comes from locked persistence. */
  async evaluateOriginalGrant(
    input: PolicyRequest,
    context: AuthorizationContext,
    expectedGrantId: string,
  ): Promise<PolicyResult> {
    if (typeof expectedGrantId !== 'string' || !expectedGrantId.trim()) {
      return this.deny(context.transaction);
    }
    return this.evaluateBound(input, context, expectedGrantId);
  }

  private async evaluateBound(
    input: PolicyRequest,
    { principal, transaction }: AuthorizationContext,
    expectedGrantId?: string,
  ): Promise<PolicyResult> {
    try {
      const request: PolicyRequest = structuredClone(input);
      const identity = this.authentication.identity(principal);
      if (!identity || !validRequest(request))
        throw new AuthorizationDeniedError();
      const isCreation = request.operation === 'Create Village Information';
      await this.state.lock(transaction);
      const check = async () => {
        if (
          ['S', 'T_C', 'G'].includes(request.permission) &&
          !this.privilegedDevelopmentFixtures
        )
          throw new AuthorizationDeniedError();
        const grants = await this.state.authorities(
          identity.principalId,
          transaction,
        );
        const now = await this.state.now(transaction);
        if (!(await this.state.activeIdentity(identity, transaction, now)))
          throw new AuthorizationDeniedError();
        const matches = grants.filter((grant) =>
          isCreation
            ? matchesCreationAuthority(grant, identity.principalId, now)
            : matchingAuthority(request, grant, identity.principalId, now),
        );
        if (
          matches.length !== 1 ||
          (expectedGrantId !== undefined &&
            matches[0].id !== expectedGrantId) ||
          (isCreation &&
            !matchingAuthority(request, matches[0], identity.principalId, now))
        )
          throw new AuthorizationDeniedError();
        if (request.permission === 'V') {
          const editors = await this.state.materialEditors(
            request,
            transaction,
          );
          if (!editors || editors.includes(identity.principalId))
            throw new AuthorizationDeniedError();
          // The protected provenance query may outlast the grant or session.
          const afterEditors = await this.state.now(transaction);
          if (
            !matchingAuthority(
              request,
              matches[0],
              identity.principalId,
              afterEditors,
            ) ||
            !(await this.state.activeIdentity(
              identity,
              transaction,
              afterEditors,
            ))
          )
            throw new AuthorizationDeniedError();
        }
        return matches[0].id;
      };
      const grantId = await check();
      this.transactions.registerAuthorization(transaction, async () => {
        if ((await check()) !== grantId) throw new AuthorizationDeniedError();
      });
      return { effect: 'allow' };
    } catch {
      return this.deny(transaction);
    }
  }

  /** Reject a required operation whose adapter could not construct a policy request. */
  deny(transaction: TransactionContext): PolicyResult {
    this.transactions.deny(transaction);
    return { effect: 'deny' };
  }
}

function matchesCreationAuthority(
  grant: EffectiveAuthority,
  principalId: string,
  now: number,
): boolean {
  return (
    grant?.scope?.kind === 'creation' &&
    matchingAuthority(
      { ...CREATE_VILLAGE_AUTHORIZATION_REQUEST, scope: grant.scope },
      grant,
      principalId,
      now,
    )
  );
}

export class CreationScopeResolver {
  constructor(
    private readonly authentication: AuthenticationService,
    private readonly state: AuthorityState,
    private readonly transactions: TransactionParticipation,
  ) {}
  async resolve(context: AuthorizationContext): Promise<
    | {
        effect: 'resolved';
        scope: { kind: 'creation'; authorityScope: string };
      }
    | { effect: 'deny' }
  > {
    try {
      await this.state.lock(context.transaction);
      const identity = this.authentication.identity(context.principal);
      const now = await this.state.now(context.transaction);
      if (
        !identity ||
        !(await this.state.activeIdentity(identity, context.transaction, now))
      )
        throw new AuthorizationDeniedError();
      const grants = (
        await this.state.authorities(identity.principalId, context.transaction)
      ).filter((grant) =>
        matchesCreationAuthority(grant, identity.principalId, now),
      );
      if (grants.length !== 1 || grants[0].scope.kind !== 'creation')
        throw new AuthorizationDeniedError();
      return {
        effect: 'resolved',
        scope: Object.freeze({ ...grants[0].scope }),
      };
    } catch {
      this.transactions.deny(context.transaction);
      return { effect: 'deny' };
    }
  }
}

/** Implements Member 2's existing consumer port without accepting caller scope/actor data. */
export class CreateVillagePolicy implements CreateVillageAuthorization {
  constructor(
    private readonly scopes: CreationScopeResolver,
    private readonly policy: PolicyDecision,
    private readonly transactions: TransactionParticipation,
  ) {}
  async authorizeForCommit(
    request: Parameters<CreateVillageAuthorization['authorizeForCommit']>[0],
    principal: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<PolicyResult> {
    if (
      request?.operation !== 'Create Village Information' ||
      request.permission !== 'W' ||
      request.informationType !== 'Village Information'
    ) {
      this.transactions.deny(transaction);
      return { effect: 'deny' };
    }
    const context = { principal, transaction };
    const scope = await this.scopes.resolve(context);
    return scope.effect === 'resolved'
      ? this.policy.evaluate(
          { ...CREATE_VILLAGE_AUTHORIZATION_REQUEST, scope: scope.scope },
          context,
        )
      : { effect: 'deny' };
  }
}
