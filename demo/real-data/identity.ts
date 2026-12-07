import { createHash } from 'node:crypto';
import { IsNull, type DataSource } from 'typeorm';
import type { TrustedPrincipal } from '../../src/common/application/security-context';
import {
  AuthenticationService,
  SessionIssuer,
} from '../../src/modules/identity/application/authentication';
import { PolicyDecision } from '../../src/modules/identity/application/policy';
import {
  AuthorizationDeniedError,
  sameScope,
  type PolicyRequest,
} from '../../src/modules/identity/domain/authorization';
import {
  AuthorityEntity,
  PrincipalEntity,
  SessionEntity,
} from '../../src/modules/identity/infrastructure/entities';
import { IdentityStore } from '../../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../../src/modules/identity/infrastructure/unit-of-work';
import { CREATE_VILLAGE_AUTHORIZATION_REQUEST } from '../../src/modules/village/application/create-village.ports';
import { amendment, inventory } from './inventory';
import { sources } from './records';

export const loaderId = 'b624e3a0-da3d-4f04-af7d-93ffc0a93724';
export const readerId = '3d120dec-1b4a-46bd-a7ab-2749636adc72';
export const creationScope = 'real-data-02-five-localities';
const sessionLimit = 30 * 60_000;

export function sourceRegistration(sourceId: string): PolicyRequest {
  const village = inventory.find((item) =>
    [
      ...item.sources,
      ...item.claims.flatMap((claim) => claim.sources),
      ...item.population.map((entry) => entry.source),
    ].some((source) => source.id === sourceId),
  );
  if (!village) throw new AuthorizationDeniedError();
  return {
    operation: 'Maintain Source Attribution',
    permission: 'W',
    informationType: 'Source Attribution',
    scope: {
      kind: 'object',
      villageId: village.id,
      objectType: 'information-source',
      objectId: sourceId,
    },
  };
}

export function attribution(
  villageId: string,
  objectType: string,
  objectId: string,
): PolicyRequest {
  return {
    operation: 'Maintain Source Attribution',
    permission: 'W',
    informationType: 'Source Attribution',
    scope: { kind: 'object', villageId, objectType, objectId },
  };
}

function fixedWriteRequests(): PolicyRequest[] {
  return [
    {
      ...CREATE_VILLAGE_AUTHORIZATION_REQUEST,
      scope: { kind: 'creation', authorityScope: creationScope },
    },
    ...Array.from(sources.keys(), sourceRegistration),
    ...inventory.flatMap((village): PolicyRequest[] => {
      const scope = { kind: 'village', villageId: village.id } as const;
      return [
        {
          operation: 'Add / Correct Population',
          permission: 'W',
          informationType: 'Population Information',
          scope,
        },
        {
          operation: 'Maintain Historical Knowledge',
          permission: 'W',
          informationType: 'Historical Knowledge',
          scope,
        },
        ...Array.from(
          new Set(village.sources.map(({ id }) => id)),
          (sourceId) => attribution(village.id, 'village-source', sourceId),
        ),
        ...village.claims.map((claim) =>
          attribution(village.id, 'knowledge-claim', claim.id),
        ),
        ...village.population.map((observation) =>
          attribution(village.id, 'population-observation', observation.id),
        ),
      ];
    }),
  ];
}

function grantId(request: PolicyRequest) {
  const key = createHash('sha256')
    .update(JSON.stringify([amendment, request]))
    .digest('hex');
  return [
    key.slice(0, 8),
    key.slice(8, 12),
    '4' + key.slice(13, 16),
    'a' + key.slice(17, 20),
    key.slice(20, 32),
  ].join('-');
}

export function createIdentity(source: DataSource) {
  const work = new IdentityUnitOfWork(source);
  const store = new IdentityStore(source, work);
  const authentication = new AuthenticationService(store);
  const policy = new PolicyDecision(authentication, store, work);

  function isClient(principal: TrustedPrincipal, id: string) {
    const client = authentication.identity(principal);
    return client?.principalId === id && client.kind === 'client';
  }

  async function revoke(client: string) {
    const sessions = await source
      .getRepository(SessionEntity)
      .findBy({ principalId: client, revokedAt: IsNull() });
    for (const session of sessions) {
      await store.revokeSession(session.id);
    }
  }

  // The CLI serializes all issuance and import under one advisory lock.
  async function issue(client: typeof loaderId | typeof readerId) {
    const earliestExpiry = await work.run(async (tx) => {
      await store.lockExclusive(tx);
      const manager = work.manager(tx);
      const principals = manager.getRepository(PrincipalEntity);
      const fixedPrincipal = await principals.findOneBy({ id: client });
      if (!fixedPrincipal)
        await principals.insert({
          id: client,
          kind: 'client',
          disabled: false,
        });
      else if (fixedPrincipal.kind !== 'client' || fixedPrincipal.disabled)
        throw new AuthorizationDeniedError();

      const now = await store.now(tx);
      const end = now + sessionLimit;
      const authorities = manager.getRepository(AuthorityEntity);
      const existing = await authorities.findBy({ principalId: client });
      const requests = client === loaderId ? fixedWriteRequests() : [];
      if (
        existing.some(
          (grant) =>
            !requests.some(
              (request) =>
                grant.id === grantId(request) &&
                request.operation === grant.operation &&
                request.permission === grant.permission &&
                request.informationType === grant.informationType &&
                sameScope(request.scope, grant.scope) &&
                grant.responsibility === 'Contributor' &&
                !grant.revoked,
            ),
        )
      )
        throw new AuthorizationDeniedError();
      for (const request of requests) {
        const id = grantId(request);
        const prior = existing.find((grant) => grant.id === id);
        const expiry = new Date(end);
        if (!prior)
          await authorities.insert({
            ...request,
            id,
            principalId: client,
            responsibility: 'Contributor',
            validFrom: new Date(now),
            expiresAt: expiry,
            revoked: false,
          });
        else if (prior.expiresAt.getTime() <= now) {
          await authorities.update(id, {
            validFrom: new Date(now),
            expiresAt: expiry,
          });
        }
      }
      return Math.min(
        end,
        ...existing
          .filter((grant) => grant.expiresAt.getTime() > now)
          .map((grant) => grant.expiresAt.getTime()),
      );
    });
    await revoke(client);
    const remaining = Math.min(
      sessionLimit,
      earliestExpiry - Date.now() - 1000,
    );
    return new SessionIssuer(store, () => remaining > 0).issue(
      client,
      remaining,
    );
  }
  return { work, store, authentication, policy, isClient, issue, revoke };
}
export type RealIdentity = ReturnType<typeof createIdentity>;
