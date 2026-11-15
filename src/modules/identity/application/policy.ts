import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';
import type { CreateVillageAuthorization } from '../../village/application/create-village.ports';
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
  register(transaction: TransactionContext, check: () => Promise<void>): void;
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

  async evaluate(
    input: PolicyRequest,
    context: AuthorizationContext,
  ): Promise<PolicyResult> {
    try {
      if (!validRequest(input)) throw new AuthorizationDeniedError();
      const request: PolicyRequest = structuredClone(input);
      await this.state.lock(context.transaction);
      const check = async () => {
        const identity = this.authentication.identity(context.principal);
        const now = await this.state.now(context.transaction);
        if (
          !identity ||
          !(await this.state.activeIdentity(identity, context.transaction, now))
        )
          throw new AuthorizationDeniedError();
        const matches = (
          await this.state.authorities(
            identity.principalId,
            context.transaction,
          )
        ).filter((g) =>
          matchingAuthority(request, g, identity.principalId, now),
        );
        if (matches.length !== 1) throw new AuthorizationDeniedError();
        if (
          ['S', 'T_C', 'G'].includes(request.permission) &&
          !this.privilegedDevelopmentFixtures
        )
          throw new AuthorizationDeniedError();
        if (request.permission === 'V') {
          const editors = await this.state.materialEditors(
            request,
            context.transaction,
          );
          if (!editors || editors.includes(identity.principalId))
            throw new AuthorizationDeniedError();
        }
      };
      await check();
      this.transactions.register(context.transaction, check);
      return { effect: 'allow' };
    } catch {
      this.transactions.deny(context.transaction);
      return { effect: 'deny' };
    }
  }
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
      ).filter(
        (g) =>
          g.operation === 'Create Village Information' &&
          g.permission === 'W' &&
          g.informationType === 'Village Information' &&
          g.scope?.kind === 'creation' &&
          matchingAuthority(g, g, identity.principalId, now),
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
      ? this.policy.evaluate({ ...request, scope: scope.scope }, context)
      : { effect: 'deny' };
  }
}
