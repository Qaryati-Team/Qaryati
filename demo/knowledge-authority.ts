import type { EntityManager } from 'typeorm';
import type {
  TransactionContext,
  TrustedExecutionContext,
} from '../src/common/application/security-context';
import { PostgresKnowledgeD11Audit } from '../src/modules/audit/infrastructure/postgres-knowledge-d11-audit';
import type {
  AuthenticatedIdentity,
  AuthenticationService,
} from '../src/modules/identity/application/authentication';
import type { PolicyDecision } from '../src/modules/identity/application/policy';
import type { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import type { CurrentMeaningAuthority } from '../src/modules/knowledge/application/current-meaning.ports';
import type {
  KnowledgeActor,
  KnowledgeAdmissionReview,
} from '../src/modules/knowledge/application/knowledge-admission.ports';
import { KnowledgeReadApiError } from '../src/modules/knowledge/application/knowledge-read-api';
import type { KnowledgeMaterialRevisionPolicy } from '../src/modules/knowledge/application/knowledge-material-revision-policy.ports';
import type { KnowledgeCreationIntegrationOptions } from '../src/modules/knowledge/infrastructure/knowledge-creation-integration';
import type { KnowledgeMaterialRevisionIntegrationOptions } from '../src/modules/knowledge/infrastructure/knowledge-material-revision-integration';
import type {
  KnowledgeReadAttributionProvider,
  KnowledgeReadAuthority,
} from '../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge-read';
import { KnowledgeClaimId } from '../src/modules/knowledge/domain';
import type {
  CitationSourceUseBinding,
  CitationSourceUseDecisionProvider,
} from '../src/modules/sources/application/citation-source-use.ports';
import { TransactionalCitationSourceUse } from '../src/modules/sources/infrastructure/citation-source-use';
import type { VillageId } from '../src/modules/village/domain';
import { COURSEWORK_ACTORS } from './actors';
import {
  COURSEWORK_KNOWLEDGE_SOURCES,
  COURSEWORK_KNOWLEDGE_VILLAGES,
  courseworkClaimIds,
} from './knowledge-fixtures';

const approvedTitles = new Map(
  COURSEWORK_KNOWLEDGE_SOURCES.map(({ id, descriptor }) => [
    id.value,
    descriptor.title!,
  ]),
);
const sourceIds = [...approvedTitles.keys()];
const sourceTitles = [...approvedTitles.values()];

export function courseworkSourceTitle(sourceId: string): string | undefined {
  return approvedTitles.get(sourceId);
}

function permittedTarget(village: VillageId, claim: KnowledgeClaimId): boolean {
  return courseworkClaimIds(village).includes(claim.value);
}

export function courseworkKnowledgeWriteAuthorities(
  work: IdentityUnitOfWork,
  authentication: AuthenticationService,
  policy: PolicyDecision,
) {
  const manager = (tx: TransactionContext) => work.manager(tx);
  const sourceDecisions = new WeakMap<
    object,
    {
      binding: CitationSourceUseBinding;
      tx: TransactionContext;
      expiresAt: number;
    }
  >();
  const sourceTargets = new WeakMap<
    TransactionContext,
    CitationSourceUseBinding
  >();
  const clock = async (tx: TransactionContext) => {
    const [{ now }] = await manager(tx).query<{ now: Date }[]>(
      'SELECT clock_timestamp() AS now',
    );
    return now.getTime();
  };
  const allowedSource = (binding: CitationSourceUseBinding) =>
    binding.purpose === 'citation-attachment' &&
    binding.actorId === COURSEWORK_ACTORS.contributor &&
    authentication.actor(binding.principal)?.id === binding.actorId &&
    binding.target.kind === 'knowledge-claim' &&
    permittedTarget(binding.target.villageId, binding.target.claimId) &&
    approvedTitles.has(binding.sourceId.value);
  const sourceUse: CitationSourceUseDecisionProvider & {
    manager: typeof manager;
  } = {
    manager,
    async evaluate(binding, tx) {
      if (!allowedSource(binding)) return { status: 'denied' };
      const existing = sourceTargets.get(tx);
      if (
        existing &&
        (existing.principal !== binding.principal ||
          existing.target.kind !== 'knowledge-claim' ||
          binding.target.kind !== 'knowledge-claim' ||
          !existing.target.villageId.equals(binding.target.villageId) ||
          !existing.target.claimId.equals(binding.target.claimId))
      ) {
        return { status: 'denied' };
      }
      const decision = Object.freeze({});
      const expiresAt = (await clock(tx)) + 60_000;
      sourceTargets.set(tx, binding);
      sourceDecisions.set(decision, { binding, tx, expiresAt });
      return { status: 'allowed', binding, decision, expiresAt };
    },
    async recheck(decision, binding, tx) {
      const issued = sourceDecisions.get(decision);
      return (
        !!issued &&
        issued.binding === binding &&
        issued.tx === tx &&
        issued.expiresAt > (await clock(tx)) &&
        allowedSource(binding)
      );
    },
  };

  const audit = new PostgresKnowledgeD11Audit(authentication, work);
  const creationActors = new WeakMap<TransactionContext, KnowledgeActor>();
  const effectiveSources = new TransactionalCitationSourceUse(
    authentication,
    policy,
    work,
    sourceUse,
  );
  const villageEligibility: NonNullable<
    KnowledgeCreationIntegrationOptions['villageEligibility']
  > = {
    manager,
    async permits(target, actor, tx) {
      if (
        target.action !== 'create' ||
        actor.actorId !== COURSEWORK_ACTORS.contributor ||
        authentication.actor(actor.principal)?.id !== actor.actorId ||
        !permittedTarget(target.villageId, target.claimId)
      )
        return false;
      creationActors.set(tx, actor);
      audit.bindCitationActor(tx, actor.principal);
      return true;
    },
  };

  const admission: KnowledgeAdmissionReview & { manager: typeof manager } = {
    manager,
    async evaluate(target, next, previous, citations, tx) {
      if (
        !permittedTarget(target.villageId, target.claimId) ||
        !next.claimId.equals(target.claimId) ||
        next.meaningRevision !==
          (previous?.revision.meaningRevision ?? 0) + 1 ||
        (previous !== undefined &&
          next.statement.text === previous.revision.statement.text) ||
        citations.length === 0 ||
        citations.some(
          (citation) =>
            !approvedTitles.has(citation.sourceId.value) ||
            citation.target.kind !== 'knowledge-claim' ||
            citation.target.subjectId !== target.claimId.value ||
            citation.target.meaningRevision !== next.meaningRevision,
        )
      ) {
        return { status: 'inadequate' };
      }
      if (target.action === 'create') {
        const actor = creationActors.get(tx);
        if (!actor || previous !== undefined) return { status: 'denied' };
        const targetEvidence = {
          kind: 'knowledge-claim' as const,
          villageId: target.villageId,
          claimId: target.claimId,
        };
        for (const sourceId of new Set(
          citations.map(({ sourceId }) => sourceId.value),
        )) {
          const citation = citations.find(
            (item) => item.sourceId.value === sourceId,
          )!;
          // The owning application's later append reuses its own evidence
          // guard. D16 checks the original Source rights before its read too.
          if (
            !(await effectiveSources.permits(
              citation.sourceId,
              targetEvidence,
              actor.principal,
              tx,
            ))
          ) {
            return { status: 'denied' };
          }
        }
      } else {
        const source = sourceTargets.get(tx);
        if (
          !previous ||
          source?.target.kind !== 'knowledge-claim' ||
          !source.target.claimId.equals(target.claimId) ||
          !source.target.villageId.equals(target.villageId)
        )
          return { status: 'denied' };
      }
      const ids = [...new Set(citations.map(({ sourceId }) => sourceId.value))];
      const review = Object.freeze({});
      const binding = { tx, ids };
      reviews.set(review, binding);
      return (await admission.recheck(review, tx))
        ? { status: 'sufficient', review }
        : { status: 'inadequate' };
    },
    async recheck(review, tx) {
      const binding = reviews.get(review);
      if (!binding || binding.tx !== tx) return false;
      const rows = await manager(tx).query<{ id: string; title: string }[]>(
        'SELECT id, title FROM information_source WHERE id = ANY($1::text[])',
        [binding.ids],
      );
      return (
        rows.length === binding.ids.length &&
        rows.every(({ id, title }) => approvedTitles.get(id) === title)
      );
    },
  };
  const reviews = new WeakMap<
    object,
    { tx: TransactionContext; ids: readonly string[] }
  >();

  const currentAuthority: CurrentMeaningAuthority & {
    manager: typeof manager;
  } = {
    manager,
    async authorize(request, tx) {
      const source = sourceTargets.get(tx);
      if (
        source?.target.kind !== 'knowledge-claim' ||
        !source.target.claimId.equals(request.claimId) ||
        !source.target.villageId.equals(request.villageId)
      )
        return false;
      manager(tx);
      return (
        request.operation === 'resolve' ||
        (request.operation === 'advance' &&
          request.expectedCurrent !== undefined &&
          request.meaningRevision === request.expectedCurrent + 1)
      );
    },
    recheck(request, tx) {
      return currentAuthority.authorize(request, tx);
    },
  };
  function revisionPolicy(
    which: 'transition' | 'lifecycle',
  ): KnowledgeMaterialRevisionPolicy & { manager: typeof manager } {
    type Binding = Parameters<KnowledgeMaterialRevisionPolicy['evaluate']>[0];
    const decisions = new WeakMap<
      object,
      { binding: Binding; tx: TransactionContext }
    >();
    const allows = async (binding: Binding, tx: TransactionContext) => {
      if (
        !permittedTarget(binding.target.villageId, binding.target.claimId) ||
        binding.actor.actorId !== COURSEWORK_ACTORS.contributor ||
        authentication.actor(binding.actor.principal)?.id !==
          binding.actor.actorId ||
        !binding.next.claimId.equals(binding.target.claimId) ||
        !binding.previous.revision.claimId.equals(binding.target.claimId)
      )
        return false;
      if (which === 'transition') {
        return (
          binding.next.meaningRevision ===
            binding.previous.revision.meaningRevision + 1 &&
          binding.next.statement.text !==
            binding.previous.revision.statement.text
        );
      }
      const rows = await manager(tx).query(
        'SELECT 1 FROM knowledge_retirement WHERE claim_id = $1',
        [binding.target.claimId.value],
      );
      return rows.length === 0;
    };
    return {
      manager,
      async evaluate(binding, tx) {
        if (!(await allows(binding, tx))) return { status: 'denied' };
        const decision = Object.freeze({});
        decisions.set(decision, { binding, tx });
        return {
          status: 'allowed',
          binding,
          decision,
          expiresAt: (await clock(tx)) + 60_000,
        };
      },
      async recheck(decision, binding, tx) {
        const original = decisions.get(decision);
        return (
          !!original &&
          original.binding === binding &&
          original.tx === tx &&
          (await allows(binding, tx))
        );
      },
    };
  }
  const creation = {
    admission,
    sourceUse,
    knowledgeAudit: { manager, append: audit.append.bind(audit) },
    citationAudit: {
      manager,
      appendKnowledge: audit.appendKnowledge.bind(audit),
      appendPopulation: audit.appendPopulation.bind(audit),
    },
    villageEligibility,
  } satisfies Partial<KnowledgeCreationIntegrationOptions>;

  const revision = {
    admission,
    sourceUse,
    currentAuthority,
    transition: revisionPolicy('transition'),
    lifecycle: revisionPolicy('lifecycle'),
  } satisfies Partial<KnowledgeMaterialRevisionIntegrationOptions>;

  return { creation, revision };
}

interface EligibleRecord {
  claim_id: string;
  meaning_revision: string;
  evidence_version: string;
}

export function courseworkKnowledgeReadAuthority(
  authentication: AuthenticationService,
): KnowledgeReadAuthority {
  const actors: readonly string[] = [
    COURSEWORK_ACTORS.contributor,
    COURSEWORK_ACTORS.verifier,
    COURSEWORK_ACTORS.retirement,
  ];
  const sessions = new WeakMap<
    TrustedExecutionContext,
    AuthenticatedIdentity
  >();
  async function select(
    manager: EntityManager,
    context: TrustedExecutionContext,
    village: VillageId,
    claim?: KnowledgeClaimId,
  ) {
    const session = sessions.get(context);
    if (
      !session ||
      !COURSEWORK_KNOWLEDGE_VILLAGES.some((id) => id === village.value)
    )
      return undefined;
    const ids = courseworkClaimIds(village).filter(
      (id) => !claim || claim.value === id,
    );
    const rows = await manager.query<(EligibleRecord & { active: boolean })[]>(
      `WITH session AS MATERIALIZED (
         SELECT EXISTS (
           SELECT 1 FROM iam_session s JOIN iam_principal a ON a.id=s."principalId"
           WHERE s.id=$5 AND a.id=$6 AND s.digest=$7 AND a.kind='human'
             AND a.disabled=false AND s."revokedAt" IS NULL AND s."expiresAt">clock_timestamp()
         ) AS active
       ), approved AS (SELECT * FROM unnest($3::text[], $4::text[]) AS f(id,title))
       SELECT session.active, selected.* FROM session
       LEFT JOIN LATERAL (
         SELECT p.claim_id, p.meaning_revision, h.evidence_version
         FROM knowledge_current_meaning p
         JOIN knowledge_claim_village v USING (claim_id)
         JOIN knowledge_citation_head h USING (claim_id)
         WHERE session.active AND p.claim_id = ANY($1::text[]) AND v.village_id = $2
           AND NOT EXISTS (SELECT 1 FROM knowledge_retirement r WHERE r.claim_id = p.claim_id)
           AND EXISTS (SELECT 1 FROM knowledge_citation_event e
                       WHERE e.claim_id=p.claim_id AND e.village_id=$2
                         AND e.meaning_revision=p.meaning_revision)
           AND NOT EXISTS (
             SELECT 1 FROM knowledge_citation_event e
             JOIN information_source s ON s.id=e.source_id
             LEFT JOIN approved f ON f.id=s.id AND f.title=s.title
             WHERE e.claim_id=p.claim_id AND e.village_id=$2
               AND e.meaning_revision=p.meaning_revision AND f.id IS NULL
           )
       ) selected ON true ORDER BY selected.claim_id COLLATE "C"`,
      [
        ids,
        village.value,
        sourceIds,
        sourceTitles,
        session.sessionId,
        session.principalId,
        session.digest,
      ],
    );
    return rows[0]?.active
      ? rows.filter((row) => row.claim_id !== null)
      : undefined;
  }
  const approvals = new WeakMap<
    object,
    {
      manager: EntityManager;
      context: TrustedExecutionContext;
      village: VillageId;
      claim: KnowledgeClaimId | undefined;
      records: EligibleRecord[];
    }
  >();
  return {
    async prepareContext(context) {
      const resolved = await authentication.resolve(context);
      if (resolved.status === 'unavailable')
        throw new KnowledgeReadApiError('unavailable');
      const session =
        resolved.status === 'resolved' &&
        authentication.identity(resolved.principal);
      if (
        !session ||
        session.kind !== 'human' ||
        !actors.includes(session.principalId)
      ) {
        throw new KnowledgeReadApiError('denied');
      }
      sessions.set(context, session);
    },
    async resolve(manager, context, village, claim) {
      const records = await select(manager, context, village, claim);
      if (!records) return { status: 'denied' };
      const decision = Object.freeze({
        status: 'allowed' as const,
        records: Object.freeze(
          records.map(({ claim_id }) =>
            Object.freeze({
              claimId: KnowledgeClaimId.from(claim_id),
              statement: true,
            }),
          ),
        ),
      });
      approvals.set(decision, { manager, context, village, claim, records });
      return decision;
    },
    async recheck(manager, context, village, claim, decision) {
      const original = approvals.get(decision);
      if (
        !original ||
        original.manager !== manager ||
        original.context !== context ||
        original.village !== village ||
        original.claim !== claim
      )
        return false;
      const current = await select(manager, context, village, claim);
      return (
        !!current &&
        current.length === original.records.length &&
        current.every((row, index) => {
          const prior = original.records[index];
          return (
            row.claim_id === prior.claim_id &&
            row.meaning_revision === prior.meaning_revision &&
            row.evidence_version === prior.evidence_version
          );
        })
      );
    },
  };
}

export const courseworkKnowledgeAttribution: KnowledgeReadAttributionProvider =
  async (manager, village, claim, meaningRevision) => {
    const rows = await manager.query<
      { source_id: string; title: string; evidence_version: string }[]
    >(
      `SELECT DISTINCT s.id AS source_id, s.title, h.evidence_version
     FROM knowledge_citation_event e
     JOIN information_source s ON s.id=e.source_id
     JOIN unnest($4::text[], $5::text[]) approved(id, title)
       ON approved.id=s.id AND approved.title=s.title
     JOIN knowledge_citation_head h ON h.claim_id=e.claim_id
     JOIN knowledge_current_meaning p ON p.claim_id=e.claim_id AND p.meaning_revision=e.meaning_revision
     WHERE e.claim_id=$1 AND e.village_id=$2 AND e.meaning_revision=$3
       AND e.evidence_version<=h.evidence_version
     ORDER BY s.id`,
      [claim.value, village.value, meaningRevision, sourceIds, sourceTitles],
    );
    if (!rows.length) return undefined;
    const evidenceVersion = Number(rows[0].evidence_version);
    if (!Number.isSafeInteger(evidenceVersion) || evidenceVersion < 1)
      return undefined;
    return {
      evidenceVersion,
      sources: rows.map((row) => ({
        sourceId: row.source_id,
        sourceTitle: row.title,
      })),
    };
  };
