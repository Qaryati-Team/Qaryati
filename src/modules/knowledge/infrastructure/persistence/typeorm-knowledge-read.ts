import { DataSource, EntityManager } from 'typeorm';
import type { TrustedExecutionContext } from '../../../../common/application/security-context';
import { VillageId } from '../../../village/domain';
import {
  KnowledgeClaimId,
  KnowledgeRevision,
  KnowledgeStatement,
} from '../../domain';
import { KnowledgeReader } from '../../application/knowledge-reader';
import {
  KnowledgeReadApi,
  KnowledgeReadApiError,
} from '../../application/knowledge-read-api';
import type { KnowledgePageQuery } from '../../application/knowledge-read-api';
import type {
  KnowledgeReadScope,
  KnowledgeReadSummary,
} from '../../application/knowledge-read.ports';

/** Trusted server composition only. Authenticate context and resolve exact
 * record/field eligibility, lifecycle and applicable rights in this snapshot
 * BEFORE protected retrieval. No production permission/classification provider
 * is supplied. An empty decision conceals existence. */
export interface KnowledgeReadAuthority {
  resolve(
    manager: EntityManager,
    context: TrustedExecutionContext,
    village: VillageId,
    claim?: KnowledgeClaimId,
  ): Promise<
    | {
        readonly status: 'allowed';
        readonly records: readonly {
          readonly claimId: KnowledgeClaimId;
          readonly statement: boolean;
        }[];
      }
    | { readonly status: 'denied' | 'unavailable' }
  >;
  /** Pure revalidation of the SAME decision/context/scope on the same read
   * manager, including original classification, lifecycle and rights. No
   * replacement decision, new transaction or implicit operational authority. */
  recheck(
    manager: EntityManager,
    context: TrustedExecutionContext,
    village: VillageId,
    claim: KnowledgeClaimId | undefined,
    decision: {
      readonly status: 'allowed';
      readonly records: readonly {
        readonly claimId: KnowledgeClaimId;
        readonly statement: boolean;
      }[];
    },
  ): Promise<boolean>;
}
export class TypeOrmKnowledgeRead extends KnowledgeReadApi {
  constructor(
    private readonly source?: DataSource,
    private readonly authority?: KnowledgeReadAuthority,
  ) {
    super();
  }
  async list(
    village: VillageId,
    query: KnowledgePageQuery,
    context: TrustedExecutionContext,
  ) {
    if (
      !Number.isSafeInteger(query.limit) ||
      query.limit < 1 ||
      query.limit > 100 ||
      (query.after !== undefined &&
        !KnowledgeClaimId.isFactoryCreated(query.after)) ||
      (query.claimId !== undefined &&
        !KnowledgeClaimId.isFactoryCreated(query.claimId))
    )
      throw new KnowledgeReadApiError('invalid');
    return this.read(
      village,
      context,
      query.claimId,
      async (manager, allowed, reader) => {
        const rows = await manager.query<{ claim_id: string }[]>(
          `SELECT v.claim_id FROM knowledge_claim_village v
         JOIN knowledge_current_meaning m ON m.claim_id=v.claim_id
         WHERE v.village_id=$1 AND v.claim_id=ANY($2::text[])
         AND ($3::text IS NULL OR v.claim_id COLLATE "C" > $3 COLLATE "C")
         AND ($4::text IS NULL OR v.claim_id=$4)
         ORDER BY v.claim_id COLLATE "C" LIMIT $5`,
          [
            village.value,
            [...allowed.keys()],
            query.after?.value ?? null,
            query.claimId?.value ?? null,
            query.limit + 1,
          ],
        );
        const items: KnowledgeReadSummary[] = [];
        for (const row of rows.slice(0, query.limit)) {
          const result = await reader.read(
            {
              villageId: village,
              claimId: KnowledgeClaimId.from(row.claim_id),
            },
            context,
          );
          if (result.status !== 'found')
            throw new KnowledgeReadApiError('unavailable');
          items.push(result.claim);
        }
        return {
          items,
          nextCursor:
            rows.length > query.limit
              ? items[items.length - 1].claimId.value
              : null,
        };
      },
    );
  }
  detail(
    village: VillageId,
    claim: KnowledgeClaimId,
    context: TrustedExecutionContext,
  ) {
    if (!KnowledgeClaimId.isFactoryCreated(claim))
      return Promise.reject(new KnowledgeReadApiError('invalid'));
    return this.read(
      village,
      context,
      claim,
      async (_manager, _allowed, reader) => {
        // Request-level authority is established, but absent/ineligible records
        // share one concealed outcome without looking up their protected data.
        if (!_allowed.has(claim.value)) return undefined;
        const result = await reader.read(
          { villageId: village, claimId: claim },
          context,
        );
        if (result.status === 'found') return result.claim;
        if (result.status === 'missing') return undefined;
        throw new KnowledgeReadApiError(
          result.status === 'denied' ? 'denied' : 'unavailable',
        );
      },
    );
  }
  private async read<T>(
    village: VillageId,
    context: TrustedExecutionContext,
    claim: KnowledgeClaimId | undefined,
    work: (
      manager: EntityManager,
      allowed: Map<string, boolean>,
      reader: KnowledgeReader,
    ) => Promise<T>,
  ): Promise<T> {
    if (!VillageId.isFactoryCreated(village))
      throw new KnowledgeReadApiError('invalid');
    const { source, authority } = this;
    if (
      !source?.isInitialized ||
      !authority ||
      typeof authority.resolve !== 'function' ||
      typeof authority.recheck !== 'function'
    )
      throw new KnowledgeReadApiError('unavailable');
    try {
      return await source.transaction('REPEATABLE READ', async (manager) => {
        await manager.query('SET TRANSACTION READ ONLY');
        const decision = await authority.resolve(
          manager,
          context,
          village,
          claim,
        );
        if (decision.status !== 'allowed')
          throw new KnowledgeReadApiError(decision.status);
        const allowed = new Map<string, boolean>();
        const seen = new Set<string>();
        for (const record of decision.records) {
          if (
            !KnowledgeClaimId.isFactoryCreated(record.claimId) ||
            typeof record.statement !== 'boolean' ||
            seen.has(record.claimId.value)
          )
            throw new KnowledgeReadApiError('unavailable');
          if (claim && !claim.equals(record.claimId))
            throw new KnowledgeReadApiError('unavailable');
          seen.add(record.claimId.value);
          // This minimal projection requires all three fields. A record without
          // statement disclosure permission is excluded before retrieval.
          if (record.statement) allowed.set(record.claimId.value, true);
        }
        const recheck = async () => {
          if (
            (await authority.recheck(
              manager,
              context,
              village,
              claim,
              decision,
            )) !== true
          )
            throw new KnowledgeReadApiError('denied');
        };
        await recheck();
        const scope = Object.freeze({}) as KnowledgeReadScope;
        const reader = new KnowledgeReader(
          {
            authorize: async (intent) => {
              await recheck();
              return intent.villageId.equals(village) &&
                allowed.has(intent.claimId.value)
                ? { status: 'allowed', scope }
                : { status: 'denied' };
            },
            disclose: async (record, supplied) => {
              if (supplied !== scope) return { status: 'denied' };
              if (record.status !== 'found') return record;
              return {
                status: 'found',
                claim: {
                  claimId: record.revision.claimId,
                  meaningRevision: record.revision.meaningRevision,
                  ...(allowed.get(record.revision.claimId.value)
                    ? { statement: record.revision.statement }
                    : {}),
                },
              };
            },
          },
          {
            findInVillage: async (intent, supplied) => {
              if (supplied !== scope || !allowed.has(intent.claimId.value))
                return { status: 'denied' };
              const [row] = await manager.query<
                { meaning_revision: string; statement: string | null }[]
              >(
                `SELECT m.meaning_revision, CASE WHEN $3::boolean THEN r.statement ELSE NULL END AS statement
           FROM knowledge_current_meaning m JOIN knowledge_claim_village v ON v.claim_id=m.claim_id
           JOIN knowledge_revision r ON (r.claim_id,r.meaning_revision)=(m.claim_id,m.meaning_revision)
           WHERE m.claim_id=$1 AND v.village_id=$2`,
                [
                  intent.claimId.value,
                  village.value,
                  allowed.get(intent.claimId.value),
                ],
              );
              if (!row) return { status: 'missing' };
              if (row.statement === null)
                throw new KnowledgeReadApiError('unavailable');
              return {
                status: 'found',
                villageId: village,
                revision: KnowledgeRevision.create({
                  claimId: intent.claimId,
                  meaningRevision: Number(row.meaning_revision),
                  statement: KnowledgeStatement.from(row.statement),
                }),
              };
            },
          },
        );
        const result = await work(manager, allowed, reader);
        // Do not release records, cursors or hasMore based on eligibility that
        // became invalid while an awaited database/provider operation ran.
        await recheck();
        return result;
      });
    } catch (error) {
      if (error instanceof KnowledgeReadApiError) throw error;
      throw new KnowledgeReadApiError('unavailable');
    }
  }
}
