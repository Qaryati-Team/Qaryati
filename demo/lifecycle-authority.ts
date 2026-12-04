import type { DataSource, EntityManager } from 'typeorm';
import type { TransactionContext } from '../src/common/application/security-context';
import type { AuthenticationService } from '../src/modules/identity/application/authentication';
import {
  type AuthorizationContext,
  PolicyDecision,
} from '../src/modules/identity/application/policy';
import type {
  PolicyRequest,
  PolicyResult,
} from '../src/modules/identity/domain/authorization';
import { IdentityStore } from '../src/modules/identity/infrastructure/identity-store';
import type { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import type { CurrentMeaningRequest } from '../src/modules/knowledge/application/current-meaning.ports';
import type { VerificationEvidenceReview } from '../src/modules/verification/application/assess-knowledge.ports';
import type { CurrentKnowledgeAssessmentTarget } from '../src/modules/verification/domain';
import { courseworkSourceTitle } from './knowledge-authority';

type LifecycleOperation = 'Verify Information' | 'Retire Information';
type ClaimScope = Extract<PolicyRequest['scope'], { kind: 'object' }>;

function lifecycleScope(request: PolicyRequest): ClaimScope | undefined {
  if (
    request.informationType === 'Historical Knowledge' &&
    request.scope.kind === 'object' &&
    request.scope.objectType === 'knowledge-claim' &&
    ((request.operation === 'Verify Information' &&
      request.permission === 'V') ||
      (request.operation === 'Retire Information' &&
        request.permission === 'T_C'))
  ) {
    return request.scope;
  }
  return undefined;
}

class CourseworkLifecycleStore extends IdentityStore {
  constructor(
    source: DataSource,
    private readonly unit: IdentityUnitOfWork,
  ) {
    super(source, unit);
  }

  override async materialEditors(
    request: PolicyRequest,
    tx: TransactionContext,
  ) {
    const scope = lifecycleScope(request);
    if (!scope || request.operation !== 'Verify Information') return undefined;
    const rows = await this.unit.manager(tx).query<{ actor_id: string }[]>(
      `SELECT DISTINCT editors.actor_id
         FROM knowledge_claim c
         JOIN knowledge_claim_village v ON v.claim_id = c.id
         JOIN knowledge_revision r ON r.claim_id = c.id
         CROSS JOIN LATERAL
           (VALUES (c.author_principal_id), (r.editor_principal_id))
           AS editors(actor_id)
        WHERE c.id = $1 AND v.village_id = $2
        LIMIT 10001`,
      [scope.objectId, scope.villageId],
    );
    if (!rows.length || rows.length > 10000) return undefined;
    return rows.map(({ actor_id }) => actor_id);
  }
}

interface CheckedScope {
  readonly scope: ClaimScope;
  readonly operation: LifecycleOperation;
}

/** This private policy composition opts into synthetic T_C, limited to the
 * two historical-claim operations and the actual grants in the demo DB. */
export class CourseworkLifecyclePolicy extends PolicyDecision {
  private readonly checked = new WeakMap<TransactionContext, CheckedScope>();

  constructor(
    auth: AuthenticationService,
    source: DataSource,
    work: IdentityUnitOfWork,
  ) {
    super(auth, new CourseworkLifecycleStore(source, work), work, true);
  }

  override async evaluate(
    request: PolicyRequest,
    context: AuthorizationContext,
  ): Promise<PolicyResult> {
    const scope = lifecycleScope(request);
    if (!scope || this.checked.has(context.transaction)) {
      return this.deny(context.transaction);
    }
    const result = await super.evaluate(request, context);
    if (result.effect === 'allow') {
      this.checked.set(context.transaction, {
        scope: { ...scope },
        operation: request.operation as LifecycleOperation,
      });
    }
    return result;
  }

  allowsMeaningRead(
    request: CurrentMeaningRequest,
    tx: TransactionContext,
  ): boolean {
    const checked = this.checked.get(tx);
    return (
      request.operation === 'resolve' &&
      checked?.scope.villageId === request.villageId.value &&
      checked.scope.objectId === request.claimId.value
    );
  }

  verificationVillage(
    claimId: string,
    tx: TransactionContext,
  ): string | undefined {
    const checked = this.checked.get(tx);
    if (
      checked?.operation === 'Verify Information' &&
      checked.scope.objectId === claimId
    ) {
      return checked.scope.villageId;
    }
    return undefined;
  }
}

interface CitationReview {
  readonly manager: EntityManager;
  readonly eventId: string;
  readonly sourceId: string;
  readonly claimId: string;
  readonly meaningRevision: number;
  readonly evidenceVersion: number;
}

/** Evidence for a demo assessment must be a retained citation covering the
 * exact active meaning and an explicitly permitted fictional Source. */
export class CourseworkVerificationEvidence implements VerificationEvidenceReview {
  private readonly reviews = new WeakMap<object, CitationReview>();

  constructor(
    private readonly policy: CourseworkLifecyclePolicy,
    private readonly work: IdentityUnitOfWork,
  ) {}

  async evaluate(
    target: CurrentKnowledgeAssessmentTarget,
    tx: TransactionContext,
  ) {
    const manager = this.work.manager(tx);
    const citation = await this.exactCitation(manager, target, tx);
    if (!citation) return { status: 'insufficient' as const };
    const review = Object.freeze({});
    this.reviews.set(review, {
      manager,
      eventId: citation.event_id,
      sourceId: citation.source_id,
      claimId: target.claimId.value,
      meaningRevision: target.meaningRevision,
      evidenceVersion: target.evidenceVersion,
    });
    return { status: 'sufficient' as const, review };
  }

  async recheck(
    review: object,
    target: CurrentKnowledgeAssessmentTarget,
    tx: TransactionContext,
  ) {
    const retained = this.reviews.get(review);
    const manager = this.work.manager(tx);
    if (
      !retained ||
      retained.manager !== manager ||
      retained.claimId !== target.claimId.value ||
      retained.meaningRevision !== target.meaningRevision ||
      retained.evidenceVersion !== target.evidenceVersion
    ) {
      return false;
    }
    const citation = await this.exactCitation(manager, target, tx);
    return (
      citation?.event_id === retained.eventId &&
      citation.source_id === retained.sourceId
    );
  }

  private async exactCitation(
    manager: EntityManager,
    target: CurrentKnowledgeAssessmentTarget,
    tx: TransactionContext,
  ) {
    const villageId = this.policy.verificationVillage(target.claimId.value, tx);
    if (villageId === undefined) return undefined;
    const [citation] = await manager.query<
      { event_id: string; source_id: string; title: string | null }[]
    >(
      `SELECT e.event_id, e.source_id, s.title
         FROM knowledge_citation_event e
         JOIN information_source s ON s.id = e.source_id
        WHERE e.claim_id = $1 AND e.village_id = $2
          AND e.meaning_revision = $3 AND e.evidence_version <= $4
          AND NOT EXISTS (SELECT 1 FROM knowledge_retirement r WHERE r.claim_id = e.claim_id)
        ORDER BY e.evidence_version DESC
        LIMIT 1`,
      [
        target.claimId.value,
        villageId,
        target.meaningRevision,
        target.evidenceVersion,
      ],
    );
    const approvedTitle = citation && courseworkSourceTitle(citation.source_id);
    if (approvedTitle !== undefined && citation.title === approvedTitle) {
      return citation;
    }
    return undefined;
  }
}
