import type { DataSource } from 'typeorm';
import {
  AuthenticationService,
  SessionIssuer,
} from '../src/modules/identity/application/authentication';
import { PolicyDecision } from '../src/modules/identity/application/policy';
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
  PlaceReference,
  Village,
  VillageGeography,
  VillageIdentityContext,
  VillageName,
  VillageNameRole,
} from '../src/modules/village/domain';
import { TypeOrmVillageRepository } from '../src/modules/village/infrastructure/persistence';
import { COURSEWORK_ACTORS } from './actors';
import { seedCourseworkKnowledge } from './knowledge';
import { seedCourseworkPopulation } from './population-history';
import { seedCourseworkVillageLocations } from './village-location';
import { DEMO_VILLAGES, EDITABLE_VILLAGE_ID } from './visibility';

const {
  contributor: contributorId,
  ungranted: ungrantedId,
  verifier: verifierId,
  retirement: retirementId,
} = COURSEWORK_ACTORS;
const sessionLifetimeMs = 60 * 60 * 1000;

export async function provisionDemo(source: DataSource) {
  const work = new IdentityUnitOfWork(source);
  const store = new IdentityStore(source, work);
  const authentication = new AuthenticationService(store);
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
        const listed = id.value !== EDITABLE_VILLAGE_ID;
        const nearby = DEMO_VILLAGES.find(
          (other) =>
            other.id.value !== EDITABLE_VILLAGE_ID && !id.equals(other.id),
        );
        await villages.insert(
          Village.admit({
            id,
            names: [
              VillageName.create({
                text: displayName,
                roles: [VillageNameRole.CurrentCommon, VillageNameRole.English],
              }),
              ...(listed
                ? [
                    VillageName.create({
                      text: `Old ${displayName}`,
                      roles: [VillageNameRole.Historical],
                      context: {
                        language: 'en',
                        temporalContext: 'Fictional early register',
                      },
                    }),
                  ]
                : []),
            ],
            identityContext: VillageIdentityContext.resolved([
              {
                kind: IdentityContextKind.Place,
                description: 'Fictional coursework location',
              },
            ]),
            geography: VillageGeography.create({
              administrativeAffiliation: listed
                ? AdministrativeAffiliation.known(
                    PlaceReference.create({
                      designation: 'Fictional Valley District',
                      kind: 'governorate',
                    }),
                  )
                : AdministrativeAffiliation.unknown(),
              proximity:
                listed && nearby
                  ? GeographicProximity.known([
                      PlaceReference.create({
                        designation: nearby.displayName,
                        kind: 'village',
                      }),
                    ])
                  : GeographicProximity.unknown(),
            }),
          }),
          transaction,
        );
      }
    }

    // This also adds the new actors to volumes initialized by the earlier demo.
    await manager
      .createQueryBuilder()
      .insert()
      .into(PrincipalEntity)
      .values([
        { id: verifierId, kind: 'human', disabled: false },
        { id: retirementId, kind: 'human', disabled: false },
      ])
      .orIgnore()
      .execute();
    await seedCourseworkVillageLocations(manager);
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
  const targets = await seedCourseworkKnowledge(
    source,
    work,
    authentication,
    new PolicyDecision(authentication, store, work),
    contributorId,
    contributor.token,
  );
  await work.run(async (transaction) => {
    await store.lockExclusive(transaction);
    const manager = work.manager(transaction);
    const now = await store.now(transaction);
    const grant = {
      informationType: 'Historical Knowledge',
      validFrom: new Date(now),
      expiresAt: new Date(now + 2 * sessionLifetimeMs),
      revoked: false,
    } as const;
    const verify = {
      ...grant,
      operation: 'Verify Information',
      permission: 'V',
      responsibility: 'Verifier',
      scope: {
        kind: 'object',
        villageId: targets.overview.villageId,
        objectType: 'knowledge-claim',
        objectId: targets.overview.claimId,
      },
    } as const;
    await manager.upsert(
      AuthorityEntity,
      [
        {
          ...verify,
          id: 'f1000000-0000-4000-8000-000000000007',
          principalId: verifierId,
        },
        {
          ...verify,
          id: 'f1000000-0000-4000-8000-000000000008',
          principalId: contributorId,
        },
        {
          ...grant,
          id: 'f1000000-0000-4000-8000-000000000009',
          principalId: retirementId,
          responsibility: 'Contributor',
          operation: 'Retire Information',
          permission: 'T_C',
          scope: {
            kind: 'object',
            villageId: targets.retirement.villageId,
            objectType: 'knowledge-claim',
            objectId: targets.retirement.claimId,
          },
          approval: {
            approver: verifierId,
            executor: retirementId,
            recipient: retirementId,
            evidence: 'fictional-final01-retirement-approval',
            delegation: 'fictional-final01-retirement-delegation',
          },
        },
      ],
      ['id'],
    );
  });
  const verifier = await issuer.issue(verifierId, sessionLifetimeMs);
  const retirement = await issuer.issue(retirementId, sessionLifetimeMs);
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
    verifier: verifier.token,
    retirement: retirement.token,
    ungranted: ungranted.token,
    expired: expired.token,
    revoked: revoked.token,
    targets,
  };
}
