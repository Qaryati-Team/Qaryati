import { DataSource, EntityManager } from 'typeorm';
import {
  FieldClassification,
  PublicQueryPlan,
  requirePublicPlan,
} from '../../../identity/application/public-eligibility';
import {
  VILLAGE_READ_QUERIES,
  VillageListQuery,
  VillageReadRepository,
  VillageReadView,
} from '../../application/village-read';
import { VillageId, VillageName, VillageNameRole } from '../../domain';

export const VILLAGE_READ_VISIBILITY = Symbol('Village read visibility');

interface VillagePublicationDecision {
  readonly id: VillageId;
  readonly classification: FieldClassification;
  readonly retired: boolean;
  readonly displayName?: string;
}

export interface VillageReadVisibility {
  /**
   * Resolves record lifecycle and the exact ID and display-name values
   * covered by affirmative disclosure and applicable source-rights decisions.
   * Use the supplied read transaction for database evidence. Return undefined
   * when authority is unavailable and [] when it confirms no eligible records.
   */
  resolve(
    manager: EntityManager,
    target?: VillageId,
  ): Promise<readonly VillagePublicationDecision[] | undefined>;
}

export class TypeOrmVillageReadRepository implements VillageReadRepository {
  constructor(
    private readonly source?: DataSource,
    private readonly visibility?: VillageReadVisibility,
  ) {}

  list(
    plan: PublicQueryPlan,
    query?: VillageListQuery,
  ): Promise<readonly VillageReadView[]> {
    return this.read(plan, undefined, query);
  }

  async find(
    plan: PublicQueryPlan,
    id: VillageId,
  ): Promise<VillageReadView | undefined> {
    if (!VillageId.isFactoryCreated(id)) throw new Error('Invalid Village ID.');
    const [result] = await this.read(plan, id);
    return result;
  }

  private async read(
    plan: PublicQueryPlan,
    id?: VillageId,
    query?: VillageListQuery,
  ): Promise<readonly VillageReadView[]> {
    requireVillageReadPlan(
      plan,
      id ? 'detail' : query && query.sort !== 'id' ? 'listByName' : 'list',
    );
    const { source, visibility } = this;
    if (!source || !visibility)
      throw new Error('Village visibility unavailable.');

    return source.transaction(async (manager) => {
      await manager.query(
        'SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY',
      );
      const decisions = await visibility.resolve(manager, id);
      if (!decisions) throw new Error('Village visibility unavailable.');

      const approved = new Map<string, string>();
      const seen = new Set<string>();
      for (const decision of decisions) {
        if (!VillageId.isFactoryCreated(decision.id)) {
          throw new Error('Invalid Village visibility decision.');
        }
        if (id && !id.equals(decision.id)) continue;
        if (seen.has(decision.id.value)) {
          throw new Error('Conflicting Village visibility decisions.');
        }
        seen.add(decision.id.value);
        if (
          decision.classification === plan.records.classification &&
          decision.retired === plan.records.retired
        ) {
          if (decision.displayName === undefined) {
            throw new Error('Missing approved Village display name.');
          }
          approved.set(decision.id.value, currentName(decision.displayName));
        }
      }
      // The input relation contains only approved record/value pairs. EXISTS
      // validates current/common usage without multiplying same-name rows.
      const order =
        query?.sort === 'name'
          ? 'eligible.display_name COLLATE "C" ASC, v.id COLLATE "C"'
          : query?.sort === '-name'
            ? 'eligible.display_name COLLATE "C" DESC, v.id COLLATE "C"'
            : 'v.id COLLATE "C"';
      const rows = await manager.query<{ id: string; displayName: string }[]>(
        `
        SELECT v.id, eligible.display_name AS "displayName"
        FROM unnest($1::text[], $2::text[]) AS eligible(id, display_name)
        JOIN village v ON v.id COLLATE "C" = eligible.id
        WHERE EXISTS (
          SELECT 1 FROM village_name n
          JOIN village_name_role r USING (village_id, name_ordinal)
          WHERE n.village_id = v.id
            AND n.name_text COLLATE "C" = eligible.display_name
            AND r.role_code = $3
        )
        ${
          query
            ? `
          AND ($4::text IS NULL OR strpos(lower(eligible.display_name), lower($4::text)) > 0)
          AND ($5::text IS NULL OR eligible.display_name COLLATE "C" = $5::text)
        `
            : ''
        }
        ${id ? '' : `ORDER BY ${order}`}
        ${query ? 'LIMIT $6::integer OFFSET $7::bigint' : ''}
        `,
        [
          [...approved.keys()],
          [...approved.values()],
          VillageNameRole.CurrentCommon,
          ...(query
            ? [query.q, query.name, query.limit + 1, query.offset]
            : []),
        ],
      );
      return rows.map(({ id: value, displayName }) => ({
        id: VillageId.from(value),
        displayName: currentName(displayName),
      }));
    });
  }
}

function currentName(text: string): string {
  return VillageName.create({ text, roles: [VillageNameRole.CurrentCommon] })
    .text;
}

function requireVillageReadPlan(
  plan: PublicQueryPlan,
  operation: keyof typeof VILLAGE_READ_QUERIES,
): void {
  requirePublicPlan(plan);
  const expected = VILLAGE_READ_QUERIES[operation];
  if (
    plan.informationType !== expected.informationType ||
    (['select', 'filterFields', 'sortFields', 'aggregateFields'] as const).some(
      (part) =>
        plan[part].length !== expected[part].length ||
        expected[part].some((field, index) => field !== plan[part][index]),
    )
  ) {
    throw new Error('Unexpected Village public query plan.');
  }
}
