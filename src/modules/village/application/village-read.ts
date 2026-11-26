import {
  PublicEligibility,
  PublicQuery,
  PublicQueryPlan,
} from '../../identity/application/public-eligibility';
import { VillageId } from '../domain';

export interface VillageReadView {
  readonly id: VillageId;
  readonly displayName: string;
}

export interface VillageReadRepository {
  list(plan: PublicQueryPlan): Promise<readonly VillageReadView[]>;
  find(
    plan: PublicQueryPlan,
    id: VillageId,
  ): Promise<VillageReadView | undefined>;
}

const detailQuery: PublicQuery = Object.freeze({
  informationType: 'Village Information',
  select: Object.freeze(['id', 'displayName']),
  filterFields: Object.freeze(['id', 'displayName', 'names.roles']),
  sortFields: Object.freeze([]),
  aggregateFields: Object.freeze([]),
});

export const VILLAGE_READ_QUERIES = Object.freeze({
  detail: detailQuery,
  list: Object.freeze({
    ...detailQuery,
    sortFields: Object.freeze(['id']),
  }),
});

export class VillageReadError extends Error {
  constructor(readonly outcome: 'invalid-id' | 'unavailable') {
    super(outcome);
    this.name = 'VillageReadError';
  }
}

async function readEligible<T>(
  eligibility: PublicEligibility,
  query: PublicQuery,
  read: (plan: PublicQueryPlan) => Promise<T>,
): Promise<T> {
  const plan = await eligibility.prepare(query);
  if (!plan) throw new VillageReadError('unavailable');

  try {
    return await read(plan);
  } catch {
    throw new VillageReadError('unavailable');
  }
}

export class ListVillagesHandler {
  constructor(
    private readonly eligibility: PublicEligibility,
    private readonly repository: VillageReadRepository,
  ) {}

  execute(): Promise<readonly VillageReadView[]> {
    return readEligible(this.eligibility, VILLAGE_READ_QUERIES.list, (plan) =>
      this.repository.list(plan),
    );
  }
}

export class GetVillageDetailsHandler {
  constructor(
    private readonly eligibility: PublicEligibility,
    private readonly repository: VillageReadRepository,
  ) {}

  async execute(value: string): Promise<VillageReadView | undefined> {
    let id: VillageId;
    try {
      id = VillageId.from(value);
    } catch {
      throw new VillageReadError('invalid-id');
    }
    // PostgreSQL text cannot store a NUL character.
    if (id.value.includes('\0')) throw new VillageReadError('invalid-id');

    return readEligible(this.eligibility, VILLAGE_READ_QUERIES.detail, (plan) =>
      this.repository.find(plan, id),
    );
  }
}
