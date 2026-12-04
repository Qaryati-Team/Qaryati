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
  KnowledgeReadAttribution,
  KnowledgeReadScope,
  KnowledgeReadSummary,
} from '../../application/knowledge-read.ports';

interface ReadRow {
  claim_id: string;
  meaning_revision: string;
  statement: string | null;
}

/** Trusted server composition only. Authenticate context and resolve exact
 * record/field eligibility, lifecycle and applicable rights in this snapshot
 * BEFORE protected retrieval. No production permission/classification provider
 * is supplied. An empty decision conceals existence. */
export interface KnowledgeReadAuthority {
  /** Resolve the request context before reserving the read-only connection.
   * Database rechecks still use the original authority and read manager. */
  prepareContext?(context: TrustedExecutionContext): Promise<void>;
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
  /** Pure revalidation of the SAME decision/context/scope on the same READ
   * COMMITTED manager, including original classification, lifecycle and rights.
   * Use one coherent SQL statement to recognize current authority; reject
   * changed original bindings/versions. Do not cache a prior database snapshot. No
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

/** Optional protected projection for an already eligible exact revision. */
export type KnowledgeReadAttributionProvider = (
  manager: EntityManager,
  village: VillageId,
  claim: KnowledgeClaimId,
  meaningRevision: number,
) => Promise<KnowledgeReadAttribution | undefined>;

export class TypeOrmKnowledgeRead extends KnowledgeReadApi {
  constructor(
    private readonly source?: DataSource,
    private readonly authority?: KnowledgeReadAuthority,
    private readonly attribution?: KnowledgeReadAttributionProvider,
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
      async (manager, allowed, reader, retained) => {
        const rows = await manager.query<ReadRow[]>(
          `SELECT v.claim_id, m.meaning_revision, r.statement
         FROM knowledge_current_meaning m
         JOIN knowledge_claim_village v ON m.claim_id=v.claim_id
         JOIN knowledge_revision r ON (r.claim_id,r.meaning_revision)=(m.claim_id,m.meaning_revision)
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
        for (const row of rows) retained.set(row.claim_id, row);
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
          items.push(
            await this.withAttribution(manager, village, result.claim),
          );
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
      async (manager, allowed, reader, retained) => {
        // Request-level authority is established, but absent/ineligible records
        // share one concealed outcome without looking up their protected data.
        if (!allowed.has(claim.value)) return undefined;
        const [row] = await manager.query<ReadRow[]>(
          `SELECT m.claim_id, m.meaning_revision, r.statement
           FROM knowledge_current_meaning m JOIN knowledge_claim_village v ON v.claim_id=m.claim_id
           JOIN knowledge_revision r ON (r.claim_id,r.meaning_revision)=(m.claim_id,m.meaning_revision)
           WHERE m.claim_id=$1 AND v.village_id=$2 AND $3::boolean`,
          [claim.value, village.value, allowed.get(claim.value)],
        );
        if (row) retained.set(claim.value, row);
        const result = await reader.read(
          { villageId: village, claimId: claim },
          context,
        );
        if (result.status === 'found')
          return this.withAttribution(manager, village, result.claim);
        if (result.status === 'missing') return undefined;
        throw new KnowledgeReadApiError(
          result.status === 'denied' ? 'denied' : 'unavailable',
        );
      },
    );
  }

  private async withAttribution(
    manager: EntityManager,
    village: VillageId,
    claim: KnowledgeReadSummary,
  ): Promise<KnowledgeReadSummary> {
    const attribution = await this.attribution?.(
      manager,
      village,
      claim.claimId,
      claim.meaningRevision,
    );
    return attribution ? { ...claim, attribution } : claim;
  }

  private async read<T>(
    village: VillageId,
    context: TrustedExecutionContext,
    claim: KnowledgeClaimId | undefined,
    work: (
      manager: EntityManager,
      allowed: Map<string, boolean>,
      reader: KnowledgeReader,
      retained: Map<string, ReadRow>,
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
      await authority.prepareContext?.(context);
      return await source.transaction('READ COMMITTED', async (manager) => {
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
        // One protected SELECT materializes the entire page/detail, including
        // exact pointer/revision and association, in one statement snapshot.
        // Later authority statements see fresh commits without re-reading or
        // mixing protected meaning rows from different snapshots.
        const retained = new Map<string, ReadRow>();
        const scope = Object.freeze({}) as KnowledgeReadScope;
        const reader = new KnowledgeReader(
          {
            authorize: async (intent) => {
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
              const row = retained.get(intent.claimId.value);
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
        const result = await work(manager, allowed, reader, retained);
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
