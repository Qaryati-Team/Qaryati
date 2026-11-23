import { DataSource, EntityManager } from 'typeorm';
import type { TransactionContext } from '../../src/common/application/security-context';
import {
  AuthenticationService,
  SessionIdentity,
  SessionIssuer,
  SessionStore,
} from '../../src/modules/identity/application/authentication';
import {
  AuthorityState,
  CreateVillagePolicy,
  CreationScopeResolver,
  PolicyDecision,
} from '../../src/modules/identity/application/policy';
import {
  EffectiveAuthority,
  PolicyRequest,
} from '../../src/modules/identity/domain/authorization';
import { IdentityUnitOfWork } from '../../src/modules/identity/infrastructure/unit-of-work';

export const CREATE_REQUEST: PolicyRequest = {
  operation: 'Create Village Information',
  permission: 'W',
  informationType: 'Village Information',
  scope: { kind: 'creation', authorityScope: 'synthetic-bounded-creation' },
};
export function authority(
  request: PolicyRequest = CREATE_REQUEST,
): EffectiveAuthority {
  return {
    ...structuredClone(request),
    id: 'synthetic-grant',
    principalId: 'synthetic-principal',
    responsibility: 'Contributor',
    validFrom: Date.now() - 1000,
    expiresAt: Date.now() + 60000,
    revoked: false,
  };
}
export async function identityFixture(privileged = false) {
  const sessions = new Map<
    string,
    { id: string; principalId: string; expiresAt: Date; revoked: boolean }
  >();
  let disabled = false;
  const store: SessionStore = {
    findActive: jest.fn(
      async (digest): Promise<SessionIdentity | undefined> => {
        const s = sessions.get(digest);
        return s &&
          !disabled &&
          !s.revoked &&
          s.expiresAt.getTime() > Date.now()
          ? { sessionId: s.id, principalId: s.principalId, kind: 'human' }
          : undefined;
      },
    ),
    insertSession: jest.fn(async (s) => {
      sessions.set(s.digest, { ...s, revoked: false });
    }),
    revokeSession: jest.fn(async (id) => {
      for (const s of sessions.values()) if (s.id === id) s.revoked = true;
    }),
  };
  const auth = new AuthenticationService(store);
  const issued = await new SessionIssuer(store, () => true).issue(
    'synthetic-principal',
    60000,
  );
  const resolved = await auth.authenticate(`Bearer ${issued.token}`);
  if (resolved.status !== 'authenticated')
    throw new Error('Fixture authentication failed');
  const commits = jest.fn();
  const work = new IdentityUnitOfWork({
    transaction: async (
      isolation: string,
      fn: (manager: EntityManager) => Promise<unknown>,
    ) => {
      expect(isolation).toBe('READ COMMITTED');
      const result = await fn({ query: jest.fn() } as unknown as EntityManager);
      commits();
      return result;
    },
  } as unknown as DataSource);
  const data: {
    grants: EffectiveAuthority[];
    editors: readonly string[] | undefined;
    now?: number;
  } = { grants: [authority()], editors: [] };
  const state: AuthorityState = {
    lock: jest.fn(async (tx) => {
      work.manager(tx);
    }),
    now: jest.fn(async () => data.now ?? Date.now()),
    activeIdentity: jest.fn(async (i) =>
      Boolean(await store.findActive(i.digest)),
    ),
    authorities: jest.fn(async () => data.grants),
    materialEditors: jest.fn(async () => data.editors),
  };
  const policy = new PolicyDecision(auth, state, work, privileged);
  const scopes = new CreationScopeResolver(auth, state, work);
  const create = new CreateVillagePolicy(scopes, policy, work);
  return {
    auth,
    store,
    issued,
    resolved,
    work,
    state,
    data,
    policy,
    scopes,
    create,
    commits,
    sessions,
    disable: () => {
      disabled = true;
    },
    evaluate: (request = CREATE_REQUEST) =>
      work.run((transaction: TransactionContext) =>
        policy.evaluate(request, {
          principal: resolved.principal,
          transaction,
        }),
      ),
  };
}
