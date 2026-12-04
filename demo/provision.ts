import type { DataSource } from 'typeorm';
import { SessionIssuer } from '../src/modules/identity/application/authentication';
import {
  AuthorityEntity,
  PrincipalEntity,
  SessionEntity,
} from '../src/modules/identity/infrastructure/entities';
import { IdentityStore } from '../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import { CREATE_VILLAGE_AUTHORIZATION_REQUEST } from '../src/modules/village/application/create-village.ports';
import {
  AdministrativeAffiliation,
  GeographicProximity,
  IdentityContextKind,
  Village,
  VillageGeography,
  VillageIdentityContext,
  VillageName,
  VillageNameRole,
} from '../src/modules/village/domain';
import { TypeOrmVillageRepository } from '../src/modules/village/infrastructure/persistence';
import { seedCourseworkPopulation } from './population-history';
import { DEMO_VILLAGES, EDITABLE_VILLAGE_ID } from './visibility';

const contributorId = 'f1000000-0000-4000-8000-000000000001';
const ungrantedId = 'f1000000-0000-4000-8000-000000000002';
const sessionLifetimeMs = 60 * 60 * 1000;

export async function provisionDemo(source: DataSource) {
  const work = new IdentityUnitOfWork(source);
  const store = new IdentityStore(source, work);
  const villages = new TypeOrmVillageRepository(work);

  await work.run(async (transaction) => {
    await store.lockExclusive(transaction);
    const manager = work.manager(transaction);
    if (!(await manager.existsBy(PrincipalEntity, { id: contributorId }))) {
      for (const { target } of source.entityMetadatas) {
        if (await manager.exists(target)) {
          throw new Error(
            'Initial demo setup requires empty application tables.',
          );
        }
      }
      await manager.insert(PrincipalEntity, [
        { id: contributorId, kind: 'human', disabled: false },
        { id: ungrantedId, kind: 'human', disabled: false },
      ]);
      for (const { id, displayName } of DEMO_VILLAGES) {
        await villages.insert(
          Village.admit({
            id,
            names: [
              VillageName.create({
                text: displayName,
                roles: [VillageNameRole.CurrentCommon],
              }),
            ],
            identityContext: VillageIdentityContext.resolved([
              {
                kind: IdentityContextKind.Place,
                description: 'Fictional coursework location',
              },
            ]),
            geography: VillageGeography.create({
              administrativeAffiliation: AdministrativeAffiliation.unknown(),
              proximity: GeographicProximity.unknown(),
            }),
          }),
          transaction,
        );
      }
    }

    await seedCourseworkPopulation(work, manager, transaction);

    const now = await store.now(transaction);
    const grant = {
      principalId: contributorId,
      responsibility: 'Contributor',
      permission: 'W',
      informationType: 'Village Information',
      validFrom: new Date(now),
      expiresAt: new Date(now + 2 * sessionLifetimeMs),
      revoked: false,
    } as const;
    await manager.upsert(
      AuthorityEntity,
      [
        {
          ...grant,
          ...CREATE_VILLAGE_AUTHORIZATION_REQUEST,
          id: 'f1000000-0000-4000-8000-000000000003',
          scope: { kind: 'creation', authorityScope: 'synthetic-final01' },
        },
        {
          ...grant,
          id: 'f1000000-0000-4000-8000-000000000004',
          operation: 'Edit Village / Geography / Economy',
          scope: { kind: 'village', villageId: EDITABLE_VILLAGE_ID },
        },
      ],
      ['id'],
    );
  });

  // The command calls this only after checking the dedicated database and
  // opt-in. Issuance remains outside IdentityModule and the HTTP surface.
  const issuer = new SessionIssuer(store, () => true);
  const contributor = await issuer.issue(contributorId, sessionLifetimeMs);
  const ungranted = await issuer.issue(ungrantedId, sessionLifetimeMs);
  const expired = await issuer.issue(contributorId, sessionLifetimeMs);
  const revoked = await issuer.issue(contributorId, sessionLifetimeMs);
  await store.revokeSession(revoked.sessionId);
  await work.run(async (transaction) => {
    await store.lockExclusive(transaction);
    await work.manager(transaction).update(SessionEntity, expired.sessionId, {
      expiresAt: () => "clock_timestamp() - interval '1 second'",
    });
  });
  return {
    contributor: contributor.token,
    ungranted: ungranted.token,
    expired: expired.token,
    revoked: revoked.token,
  };
}
