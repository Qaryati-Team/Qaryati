import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  Header,
  NotFoundException,
  Param,
  Query,
  Req,
  ServiceUnavailableException,
  Inject,
} from '@nestjs/common';
import type { Request } from 'express';
import { DataSource, type EntityManager } from 'typeorm';
import { PublicRoute } from '../../src/common/http-access';
import type {
  TrustedExecutionContext,
  TrustedPrincipal,
} from '../../src/common/application/security-context';
import {
  PublicEligibility,
  requirePublicPlan,
} from '../../src/modules/identity/application/public-eligibility';
import { IAM_SHARED_LOCK } from '../../src/modules/identity/infrastructure/identity-store';
import { authenticatedRequest } from '../../src/modules/identity/interface/authentication.guard';
import {
  KnowledgeReadApi,
  KnowledgeReadApiError,
} from '../../src/modules/knowledge/application/knowledge-read-api';
import { KnowledgeReadController } from '../../src/modules/knowledge/interface/http/knowledge-read.controller';
import { KnowledgeClaimId } from '../../src/modules/knowledge/domain';
import {
  TypeOrmKnowledgeRead,
  type KnowledgeReadAuthority,
} from '../../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge-read';
import { ListEligiblePopulationHistoryHandler } from '../../src/modules/population/application/query/list-eligible-population-history.handler';
import {
  PopulationObservationId,
  PopulationReferencePeriod,
  PopulationReferencePeriodPrecision,
  PopulationReferencePeriodQualifier,
  PopulationValueKind,
} from '../../src/modules/population/domain';
import {
  GetVillageDetailsHandler,
  ListVillagesHandler,
  type VillageReadRepository,
} from '../../src/modules/village/application/village-read';
import { VillageId } from '../../src/modules/village/domain';
import { VillageReadController } from '../../src/modules/village/interface/http/village-read.controller';
import { loaderId, readerId, type RealIdentity } from './identity';
import { inventory, type ApprovedVillage } from './inventory';
import {
  claimState,
  permittedSources,
  populationState,
  villageState,
} from './records';

export const REAL_IDENTITY = Symbol('REAL_IDENTITY');
const compare = (a: string, b: string) =>
  Buffer.compare(Buffer.from(a), Buffer.from(b));

function matchingVillage(id: string) {
  return inventory.find((entry) => entry.id === id);
}

async function isEligible(manager: EntityManager, village: ApprovedVillage) {
  return (
    (await villageState(manager, village, loaderId))?.eligible === true &&
    (await permittedSources(manager, village.sources, loaderId))
  );
}

async function isReader(
  iam: RealIdentity,
  principal: TrustedPrincipal,
  manager: EntityManager,
) {
  const session = iam.authentication.identity(principal);
  if (session?.kind !== 'client' || session.principalId !== readerId)
    return false;
  const [state] = await manager.query<{ active: boolean }[]>(
    `
    SELECT EXISTS (
      SELECT 1 FROM iam_session s JOIN iam_principal p ON p.id=s."principalId"
      WHERE s.id=$1 AND s.digest=$2 AND p.id=$3 AND p.kind='client' AND NOT p.disabled
        AND s."revokedAt" IS NULL AND s."expiresAt">clock_timestamp()
        AND NOT EXISTS (SELECT 1 FROM iam_authority a WHERE a."principalId"=p.id)
    ) AS active
  `,
    [session.sessionId, session.digest, readerId],
  );
  return state?.active === true;
}

const villageQueryFields = [
  'id',
  'displayName',
  'names.roles',
  'englishName',
  'alternateNames',
];
const eligibility = new PublicEligibility({
  classify: async (type, field) =>
    type === 'Village Information' && villageQueryFields.includes(field)
      ? 'Public'
      : 'Unknown',
});

function villageController(manager: EntityManager) {
  const display = (village: ApprovedVillage) => ({
    id: VillageId.from(village.id),
    displayName: village.arabicName,
  });
  const repository: VillageReadRepository = {
    async list(plan, query) {
      requirePublicPlan(plan);
      if (
        !(await eligibility.prepare({
          ...plan,
          filterFields: [...plan.filterFields, 'englishName', 'alternateNames'],
        }))
      ) {
        throw new Error('Unapproved Village search fields.');
      }
      const rows = [];
      for (const village of inventory) {
        if (await isEligible(manager, village)) rows.push(village);
      }
      const searchable = rows.filter((village) => {
        const names = [
          village.arabicName,
          village.englishName,
          ...village.alternateNames,
        ].map((name) => name.toLowerCase());
        return (
          (!query?.q ||
            [village.id, ...names].some((name) =>
              name.includes(query.q!.toLowerCase()),
            )) &&
          (!query?.name || names.includes(query.name.toLowerCase()))
        );
      });
      searchable.sort((a, b) => {
        const names =
          query?.sort === 'name'
            ? compare(a.arabicName, b.arabicName)
            : query?.sort === '-name'
              ? compare(b.arabicName, a.arabicName)
              : 0;
        return names || compare(a.id, b.id);
      });
      const offset = query?.offset ?? 0;
      return searchable
        .slice(offset, offset + (query?.limit ?? searchable.length) + 1)
        .map(display);
    },
    async find(plan, id) {
      requirePublicPlan(plan);
      const village = matchingVillage(id.value);
      return village && (await isEligible(manager, village))
        ? display(village)
        : undefined;
    },
  };
  return new VillageReadController(
    new ListVillagesHandler(eligibility, repository),
    new GetVillageDetailsHandler(eligibility, repository),
  );
}

/** Repeatable disclosure snapshot; IAM changes and retirement/withdrawal are
 * serialized with this reader where the existing Knowledge adapter permits it. */
function readSnapshot<T>(
  source: DataSource,
  run: (manager: EntityManager) => Promise<T>,
) {
  return source.transaction('REPEATABLE READ', async (manager) => {
    await manager.query('SET TRANSACTION READ ONLY');
    return run(manager);
  });
}

@Controller('villages')
export class RealCourseworkController {
  constructor(
    private readonly source: DataSource,
    @Inject(REAL_IDENTITY) private readonly iam: RealIdentity,
  ) {}

  @PublicRoute()
  @Get()
  @Header('Cache-Control', 'no-store')
  list(@Query() query: Record<string, unknown>) {
    return readSnapshot(this.source, (manager) =>
      villageController(manager).list(query),
    );
  }

  @PublicRoute()
  @Get(':villageId')
  @Header('Cache-Control', 'no-store')
  detail(
    @Param('villageId') id: string,
    @Query() query: Record<string, unknown>,
  ) {
    return readSnapshot(this.source, async (manager) => {
      const base = await villageController(manager).get(
        { villageId: id },
        query,
      );
      const village = matchingVillage(id)!;
      const { latitude, longitude, sourceDecimalPlaces, crs } = village.point;
      return {
        ...base,
        englishName: village.englishName,
        alternateNames: village.alternateNames,
        governorate: village.governorate,
        administrativeAuthority: village.administrativeAuthority,
        point: { latitude, longitude, sourceDecimalPlaces, crs },
        directionFromNablus: village.directionFromNablus,
        nearbyPlaces: village.nearbyPlaces.map(({ name }) => name),
        ...(village.elevation
          ? {
              elevation: {
                meters: village.elevation.meters,
                approximate: true,
              },
            }
          : {}),
        citations: village.sources.map(({ citation }) => citation),
      };
    });
  }

  @Get(':villageId/population-observations')
  @Header('Cache-Control', 'no-store')
  async population(
    @Param('villageId') id: string,
    @Query() query: Record<string, unknown>,
    @Req() request: Request,
  ) {
    if (Object.keys(query).length) throw new BadRequestException();
    const { principal } = authenticatedRequest(request);
    return this.source.transaction('READ COMMITTED', async (manager) => {
      await manager.query('SET TRANSACTION READ ONLY');
      await manager.query(IAM_SHARED_LOCK);
      if (!(await isReader(this.iam, principal, manager)))
        throw new ForbiddenException();
      const village = matchingVillage(id);
      if (!village || !(await isEligible(manager, village)))
        throw new NotFoundException();
      const allowed = new Map(
        village.population.map((item) => [item.id, item]),
      );
      type Item = ApprovedVillage['population'][number];
      const projected: Item[] = [];
      const history = new ListEligiblePopulationHistoryHandler(
        {
          listCandidateIds: async () =>
            [...allowed.keys()].map(PopulationObservationId.from),
          readEligible: async (_village, ids) =>
            ids.map((observationId) => {
              const item = allowed.get(observationId.value)!;
              projected.push(item);
              return {
                populationCount: String(item.count),
                populationValueKind:
                  item.valueKind === 'projected'
                    ? PopulationValueKind.Projected
                    : PopulationValueKind.Observed,
                referencePeriod: PopulationReferencePeriod.known({
                  value: item.year,
                  precision: PopulationReferencePeriodPrecision.Year,
                }),
                referencePeriodQualifier:
                  item.valueKind === 'projected'
                    ? PopulationReferencePeriodQualifier.MidYear
                    : undefined,
                sourceAttribution: { title: item.source.citation.title },
              };
            }),
        },
        {
          village: async () =>
            (await isReader(this.iam, principal, manager)) &&
            (await isEligible(manager, village))
              ? 'eligible'
              : 'unavailable',
          observation: async (_village, observationId) => {
            const item = allowed.get(observationId.value);
            const state =
              item && (await populationState(manager, village, item, loaderId));
            const rights =
              !!item &&
              (await permittedSources(manager, [item.source], loaderId));
            const record = state?.eligible ? 'eligible' : 'ineligible';
            const access = rights ? 'eligible' : 'ineligible';
            return {
              record,
              populationCount: record,
              referencePeriod: record,
              populationValueKind: record,
              sourceUseRights: access,
              disclosureRights: access,
              sourceAttribution: access,
            };
          },
        },
      );
      const result = await history.execute(id);
      if (
        result.status !== 'found' ||
        !(await isReader(this.iam, principal, manager))
      ) {
        throw new ServiceUnavailableException();
      }
      return {
        items: result.items.map((item, index) => ({
          populationCount: item.populationCount,
          populationValueKind: item.populationValueKind,
          basis: projected[index].basis,
          referencePeriod: {
            state: item.referencePeriod.state,
            value: item.referencePeriod.value,
            precision: item.referencePeriod.precision,
            qualifier: projected[index].qualifier,
          },
          sourceAttribution: projected[index].source.citation,
        })),
      };
    });
  }
}

export function createKnowledgeReads(source: DataSource, iam: RealIdentity) {
  const principals = new WeakMap<TrustedExecutionContext, TrustedPrincipal>();
  async function eligibleClaims(
    manager: EntityManager,
    context: TrustedExecutionContext,
    villageId: VillageId,
    target?: KnowledgeClaimId,
  ) {
    const principal = principals.get(context);
    if (!principal || !(await isReader(iam, principal, manager)))
      return undefined;
    const village = matchingVillage(villageId.value);
    if (!village || !(await isEligible(manager, village))) return [];
    const records = [];
    for (const claim of village.claims) {
      if (target && claim.id !== target.value) continue;
      if (
        (await claimState(manager, village, claim, loaderId))?.eligible &&
        (await permittedSources(manager, claim.sources, loaderId))
      ) {
        records.push({
          claimId: KnowledgeClaimId.from(claim.id),
          statement: true,
        });
      }
    }
    return (await isReader(iam, principal, manager)) ? records : undefined;
  }
  const decisions = new WeakMap<
    object,
    {
      manager: EntityManager;
      context: TrustedExecutionContext;
      village: VillageId;
      target?: KnowledgeClaimId;
    }
  >();
  const authority: KnowledgeReadAuthority = {
    async prepareContext(context) {
      const resolved = await iam.authentication.resolve(context);
      if (resolved.status === 'unavailable')
        throw new KnowledgeReadApiError('unavailable');
      if (
        resolved.status !== 'resolved' ||
        !iam.isClient(resolved.principal, readerId)
      )
        throw new KnowledgeReadApiError('denied');
      principals.set(context, resolved.principal);
    },
    async resolve(manager, context, village, target) {
      await manager.query(IAM_SHARED_LOCK);
      const records = await eligibleClaims(manager, context, village, target);
      if (!records) return { status: 'denied' };
      const decision = { status: 'allowed' as const, records };
      decisions.set(decision, { manager, context, village, target });
      return decision;
    },
    async recheck(manager, context, village, target, decision) {
      const original = decisions.get(decision);
      if (
        original?.manager !== manager ||
        original.context !== context ||
        original.village !== village ||
        original.target !== target
      )
        return false;
      const current = await eligibleClaims(manager, context, village, target);
      return (
        !!current &&
        current.length === decision.records.length &&
        current.every((record, index) =>
          record.claimId.equals(decision.records[index].claimId),
        )
      );
    },
  };
  return new TypeOrmKnowledgeRead(
    source,
    authority,
    async (manager, villageId, claimId, revision) => {
      const village = matchingVillage(villageId.value);
      const claim = village?.claims.find((entry) => entry.id === claimId.value);
      if (
        !village ||
        !claim ||
        revision !== 1 ||
        !(await claimState(manager, village, claim, loaderId))?.eligible ||
        !(await permittedSources(manager, claim.sources, loaderId))
      )
        throw new KnowledgeReadApiError('unavailable');
      return {
        evidenceVersion: claim.sources.length,
        sources: claim.sources.map(({ id, citation }) => ({
          sourceId: id,
          sourceTitle: citation.title,
          ...citation,
        })),
      };
    },
  );
}

@Controller('villages/:villageId/knowledge-claims')
export class RealKnowledgeController {
  private readonly controller: KnowledgeReadController;
  constructor(reads: KnowledgeReadApi) {
    this.controller = new KnowledgeReadController(reads);
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  async list(
    @Param('villageId') id: string,
    @Query() query: Record<string, unknown>,
    @Req() request: Request,
  ) {
    const result = await this.controller.list(id, query, request);
    return {
      items: result.items.map((item) => this.project(id, item)),
      page: result.page,
    };
  }

  @Get(':claimId')
  @Header('Cache-Control', 'no-store')
  async detail(
    @Param('villageId') id: string,
    @Param('claimId') claimId: string,
    @Query() query: Record<string, unknown>,
    @Req() request: Request,
  ) {
    return this.project(
      id,
      await this.controller.detail(id, claimId, query, request),
    );
  }

  private project(
    id: string,
    item: Awaited<ReturnType<KnowledgeReadController['detail']>>,
  ) {
    const claim = matchingVillage(id)?.claims.find(
      (entry) => entry.id === item.claimId,
    );
    if (
      !claim ||
      !item.statement ||
      item.meaningRevision !== 1 ||
      item.evidenceVersion !== claim.sources.length
    )
      throw new ServiceUnavailableException();
    return {
      claimId: item.claimId,
      topic: claim.topic,
      statement: item.statement,
      qualifier: claim.qualifier,
      citations: claim.sources.map(({ citation }) => citation),
    };
  }
}
