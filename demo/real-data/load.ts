import type { DataSource } from 'typeorm';
import type {
  TrustedExecutionContext,
  TrustedPrincipal,
} from '../../src/common/application/security-context';
import { PostgresImportantChangeEvidence } from '../../src/modules/audit/infrastructure/postgres-important-change-evidence';
import {
  CreateVillagePolicy,
  CreationScopeResolver,
} from '../../src/modules/identity/application/policy';
import { VillageAuditBridge } from '../../src/modules/identity/infrastructure/village-audit.bridge';
import {
  SourceDescriptor,
  SourceId,
  SourceOriginType,
} from '../../src/modules/sources/domain';
import { TypeOrmProtectedSourceWriter } from '../../src/modules/sources/infrastructure/persistence/typeorm-protected-source';
import { CreateVillageHandler } from '../../src/modules/village/application/create-village.handler';
import {
  GeographicKnowledgeState,
  IdentityContextKind,
  IdentityResolutionStatus,
  VillageId,
  VillageNameRole,
} from '../../src/modules/village/domain';
import { TypeOrmVillageRepository } from '../../src/modules/village/infrastructure/persistence';
import { admitKnowledge } from './admit-knowledge';
import { admitPopulation } from './admit-population';
import {
  attribution,
  loaderId,
  sourceRegistration,
  type RealIdentity,
} from './identity';
import {
  amendment,
  inventory,
  type ApprovedSource,
  type ApprovedVillage,
} from './inventory';
import {
  claimState,
  permittedSources,
  populationState,
  profile,
  sourceDescriptor,
  sources,
  sourceState,
  villageState,
} from './records';

async function registerSource(
  iam: RealIdentity,
  actor: TrustedPrincipal,
  source: ApprovedSource,
) {
  const { work, policy } = iam;
  const writer = new TypeOrmProtectedSourceWriter(
    work,
    {
      async authorizeForCommit(id, principal, tx) {
        return (
          id.value === source.id &&
          iam.isClient(principal, loaderId) &&
          (
            await policy.evaluate(sourceRegistration(source.id), {
              principal,
              transaction: tx,
            })
          ).effect === 'allow'
        );
      },
    },
    {
      async appendSourceRegistered(input) {
        if (
          !iam.isClient(input.actor, loaderId) ||
          input.sourceId.value !== source.id ||
          input.reason !== amendment
        ) {
          throw new Error('Invalid Source registration Audit provenance.');
        }
        await work
          .manager(input.transaction)
          .query(
            'INSERT INTO real_coursework_source_audit (source_id, actor_id, reason) VALUES ($1,$2,$3)',
            [source.id, loaderId, amendment],
          );
      },
    },
  );
  await work.run((tx) =>
    writer.insert(
      {
        sourceId: SourceId.from(source.id),
        descriptor: SourceDescriptor.create({
          originType: SourceOriginType.Publication,
          originContext: sourceDescriptor(source),
          title: source.citation.title,
        }),
        reason: amendment,
      },
      actor,
      tx,
    ),
  );
}

async function admitVillage(
  iam: RealIdentity,
  context: TrustedExecutionContext,
  village: ApprovedVillage,
) {
  const { work, store, authentication, policy } = iam;
  const repository = new TypeOrmVillageRepository(work);
  const evidence = new PostgresImportantChangeEvidence(authentication, work);
  const authorization = new CreateVillagePolicy(
    new CreationScopeResolver(authentication, store, work),
    policy,
    work,
  );
  const handler = new CreateVillageHandler({
    principalResolver: authentication,
    unitOfWork: work,
    authorization: {
      async authorizeForCommit(request, actor, tx) {
        if (!iam.isClient(actor, loaderId)) return policy.deny(tx);
        const creation = await authorization.authorizeForCommit(
          request,
          actor,
          tx,
        );
        if (creation.effect !== 'allow') return creation;
        for (const sourceId of new Set(village.sources.map(({ id }) => id))) {
          const evidenceScope = attribution(
            village.id,
            'village-source',
            sourceId,
          );
          const decision = await policy.evaluate(evidenceScope, {
            principal: actor,
            transaction: tx,
          });
          if (decision.effect !== 'allow') return decision;
        }
        return creation;
      },
    },
    idSupplier: { next: () => VillageId.from(village.id) },
    repository: {
      async insert(target, tx) {
        const manager = work.manager(tx);
        await manager.query(
          'LOCK TABLE real_coursework_withdrawn_source IN SHARE MODE',
        );
        if (
          target.id.value !== village.id ||
          !(await permittedSources(manager, village.sources, loaderId))
        ) {
          work.deny(tx);
          throw new Error('Village source-use decision denied.');
        }
        await repository.insert(target, tx);
        await manager.query(
          `
          INSERT INTO real_coursework_village_profile (village_id,approved_profile,admitted_village)
          VALUES ($1,$2::jsonb,real_coursework_village_snapshot($1))
        `,
          [village.id, JSON.stringify(profile(village))],
        );
        work.register(tx, async () => {
          if (
            !(await villageState(manager, village, loaderId))?.eligible ||
            !(await permittedSources(manager, village.sources, loaderId))
          )
            throw new Error('Ineligible Village commit.');
        });
      },
    },
    audit: new VillageAuditBridge(authentication, work, evidence),
  });
  await handler.execute(
    {
      names: [
        {
          text: village.arabicName,
          roles: [VillageNameRole.CurrentCommon],
          context: { language: 'ar' },
        },
        {
          text: village.englishName,
          roles: [VillageNameRole.English],
          context: { language: 'en' },
        },
        ...village.alternateNames.map((text) => ({
          text,
          roles: [VillageNameRole.Alternative],
        })),
      ],
      identityContext: {
        status: IdentityResolutionStatus.Resolved,
        facts: [
          {
            kind: IdentityContextKind.AdministrativeAffiliation,
            description: village.governorate,
          },
        ],
      },
      geography: {
        administrativeAffiliation: {
          state: GeographicKnowledgeState.Known,
          place: { designation: village.governorate, kind: 'governorate' },
        },
        proximity: {
          state: GeographicKnowledgeState.Known,
          places: village.nearbyPlaces.map(({ name }) => ({
            designation: name,
            kind: 'populated place',
          })),
        },
      },
      changeReason: amendment,
    },
    context,
  );
}

type RowState = { eligible: boolean } | undefined;

export async function loadInventory(source: DataSource, iam: RealIdentity) {
  const [state] = await source.query<{ conflict: boolean }[]>(
    `
    SELECT EXISTS (
      SELECT 1 FROM information_source WHERE NOT (id = ANY($1::text[]))
      UNION ALL SELECT 1 FROM village WHERE NOT (id = ANY($2::text[]))
      UNION ALL SELECT 1 FROM population_observation WHERE NOT (id = ANY($3::text[]))
      UNION ALL SELECT 1 FROM knowledge_claim WHERE NOT (id = ANY($4::text[]))
    ) AS conflict
  `,
    [
      [...sources.keys()],
      inventory.map(({ id }) => id),
      inventory.flatMap(({ population }) => population.map(({ id }) => id)),
      inventory.flatMap(({ claims }) => claims.map(({ id }) => id)),
    ],
  );
  if (state?.conflict !== false)
    throw new Error('Unexpected records in the dedicated coursework database.');
  const inserted = { sources: 0, villages: 0, population: 0, knowledge: 0 };
  const session = await iam.issue(loaderId);
  try {
    const login = await iam.authentication.authenticate(
      'Bearer ' + session.token,
    );
    if (
      login.status !== 'authenticated' ||
      !iam.isClient(login.principal, loaderId)
    )
      throw new Error('Loader authentication unavailable.');
    const { manager } = source;
    async function reconcile(
      group: keyof typeof inserted,
      current: () => Promise<RowState>,
      admit: () => Promise<void>,
    ) {
      const before = await current();
      if (before?.eligible) return;
      if (before)
        throw new Error(
          'Conflicting, withdrawn or changed ' + group + ' admission.',
        );
      try {
        await admit();
      } catch (error) {
        throw new Error('Admission failed for ' + group + '.', {
          cause: error,
        });
      }
      if (!(await current())?.eligible)
        throw new Error('Missing ' + group + ' admission receipt.');
      inserted[group]++;
    }
    for (const entry of sources.values()) {
      await reconcile(
        'sources',
        () => sourceState(manager, entry, loaderId),
        () => registerSource(iam, login.principal, entry),
      );
    }
    for (const village of inventory) {
      await reconcile(
        'villages',
        () => villageState(manager, village, loaderId),
        () => admitVillage(iam, login.context, village),
      );
      for (const item of village.population) {
        await reconcile(
          'population',
          () => populationState(manager, village, item, loaderId),
          () => admitPopulation(iam, login.context, village, item),
        );
      }
      for (const claim of village.claims) {
        await reconcile(
          'knowledge',
          () => claimState(manager, village, claim, loaderId),
          () => admitKnowledge(iam, login.context, village, claim),
        );
      }
    }
    return inserted;
  } finally {
    await iam.store.revokeSession(session.sessionId);
  }
}
