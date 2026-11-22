import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type {
  PrincipalResolution,
  TrustedExecutionContext,
  TrustedPrincipal,
  TrustedPrincipalResolver,
} from '../../../common/application/security-context';

export interface SessionIdentity {
  readonly sessionId: string;
  readonly principalId: string;
  readonly kind: 'human' | 'client';
}
export interface SessionStore {
  findActive(digest: string): Promise<SessionIdentity | undefined>;
  insertSession(session: {
    id: string;
    principalId: string;
    digest: string;
    expiresAt: Date;
  }): Promise<void>;
  revokeSession(id: string): Promise<void>;
}
export interface AuthenticatedIdentity extends SessionIdentity {
  readonly digest: string;
}
export type AuthenticationResult =
  | {
      readonly status: 'authenticated';
      readonly context: TrustedExecutionContext;
      readonly principal: TrustedPrincipal;
    }
  | { readonly status: 'not-authenticated' }
  | { readonly status: 'unavailable' };
export const tokenDigest = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

/** Runtime provenance is private WeakMap membership, never object shape or a caller ID. */
export class AuthenticationService implements TrustedPrincipalResolver {
  private readonly contexts = new WeakMap<
    TrustedExecutionContext,
    AuthenticatedIdentity
  >();
  private readonly principals = new WeakMap<
    TrustedPrincipal,
    AuthenticatedIdentity
  >();
  constructor(private readonly store: SessionStore) {}

  async authenticate(authorization: unknown): Promise<AuthenticationResult> {
    if (
      typeof authorization !== 'string' ||
      !/^Bearer qar_[A-Za-z0-9_-]{43}$/i.test(authorization)
    )
      return { status: 'not-authenticated' };
    const digest = tokenDigest(authorization.slice(7));
    try {
      const identity = await this.store.findActive(digest);
      if (!identity) return { status: 'not-authenticated' };
      const state = Object.freeze({ ...identity, digest });
      const context = Object.freeze({}) as TrustedExecutionContext;
      const principal = Object.freeze({}) as TrustedPrincipal;
      this.contexts.set(context, state);
      this.principals.set(principal, state);
      return { status: 'authenticated', context, principal };
    } catch {
      return { status: 'unavailable' };
    }
  }
  async resolve(
    context: TrustedExecutionContext,
  ): Promise<PrincipalResolution> {
    const state = this.contexts.get(context);
    if (!state) return { status: 'not-authenticated' };
    try {
      const current = await this.store.findActive(state.digest);
      if (
        !current ||
        current.sessionId !== state.sessionId ||
        current.principalId !== state.principalId ||
        current.kind !== state.kind
      )
        return { status: 'not-authenticated' };
      const principal = Object.freeze({}) as TrustedPrincipal;
      this.principals.set(principal, state);
      return { status: 'resolved', principal };
    } catch {
      return { status: 'unavailable' };
    }
  }
  /** Internal application trust handle; no token or principal data is serialized. */
  identity(principal: TrustedPrincipal): AuthenticatedIdentity | undefined {
    return this.principals.get(principal);
  }
  /** Minimal trusted audit attribution; no digest/session details cross the seam. */
  actor(
    principal: TrustedPrincipal,
  ): { readonly id: string; readonly kind: 'human' | 'client' } | undefined {
    const state = this.principals.get(principal);
    return state
      ? Object.freeze({ id: state.principalId, kind: state.kind })
      : undefined;
  }
}

/** Internal issuance seam; deliberately NOT provided/exported by IdentityModule. */
export class SessionIssuer {
  constructor(
    private readonly store: SessionStore,
    private readonly mayIssue: () => boolean = () => false,
  ) {}
  async issue(
    principalId: string,
    lifetimeMs: number,
  ): Promise<{ token: string; sessionId: string }> {
    if (
      !this.mayIssue() ||
      !Number.isSafeInteger(lifetimeMs) ||
      lifetimeMs <= 0 ||
      !principalId?.trim()
    )
      throw new Error('Session issuance is disabled or invalid.');
    const token = `qar_${randomBytes(32).toString('base64url')}`;
    const sessionId = randomUUID();
    const expiresAt = new Date(Date.now() + lifetimeMs);
    if (!Number.isFinite(expiresAt.getTime()))
      throw new Error('Invalid session expiry.');
    await this.store.insertSession({
      id: sessionId,
      principalId,
      digest: tokenDigest(token),
      expiresAt,
    });
    return { token, sessionId };
  }
}
