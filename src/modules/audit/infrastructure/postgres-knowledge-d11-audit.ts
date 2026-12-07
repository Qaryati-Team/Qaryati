import { randomUUID } from 'node:crypto';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';
import { AuthenticationService } from '../../identity/application/authentication';
import { IdentityUnitOfWork } from '../../identity/infrastructure/unit-of-work';
import type {
  KnowledgeActor,
  KnowledgeAdmissionAudit,
  KnowledgeWriteTarget,
} from '../../knowledge/application/knowledge-admission.ports';
import { KnowledgeClaimId, KnowledgeRevision } from '../../knowledge/domain';
import { SourceId } from '../../sources/domain';
import type {
  CitationPersistenceAudit,
  CitationStorageEvent,
  KnowledgeCitationTarget,
  PopulationCitationTarget,
} from '../../sources/application/citation-persistence.ports';
import { VillageId } from '../../village/domain';

/**
 * Unregistered D11 application and Citation audit adapter. No authority/grants
 * are inferred from an actor: callers must enforce their own W and Source-use.
 */
export class PostgresKnowledgeD11Audit
  implements KnowledgeAdmissionAudit, CitationPersistenceAudit
{
  private readonly actors = new WeakMap<TransactionContext, string>();

  constructor(
    private readonly auth: AuthenticationService,
    private readonly work: IdentityUnitOfWork,
    private readonly initialCourseworkClientId?: string,
  ) {}

  /** Explicit identity handshake required by actorId-only Citation port. */
  bindCitationActor(tx: TransactionContext, principal: TrustedPrincipal): void {
    try {
      this.manager(tx);
      this.bind(tx, this.initialActor(principal));
    } catch {
      this.poison(tx);
      throw new Error('Required Knowledge D11 actor binding failed.');
    }
  }

  async append(
    target: KnowledgeWriteTarget,
    revision: KnowledgeRevision,
    actor: KnowledgeActor,
    reason: string,
    tx: TransactionContext,
  ): Promise<void> {
    try {
      const manager = this.manager(tx);
      const trustedActor =
        target.action === 'create'
          ? this.initialActor(actor.principal)
          : this.human(actor.principal);
      if (
        actor.actorId !== trustedActor ||
        !KnowledgeClaimId.isFactoryCreated(target?.claimId) ||
        !VillageId.isFactoryCreated(target?.villageId) ||
        !(revision instanceof KnowledgeRevision) ||
        revision.claimId.value !== target.claimId.value ||
        !Number.isSafeInteger(revision.meaningRevision) ||
        !(
          (target.action === 'create' && revision.meaningRevision === 1) ||
          (target.action === 'material-revision' &&
            revision.meaningRevision > 1)
        )
      )
        throw new Error('Invalid Knowledge D11 revision target');
      const explanation = this.reason(reason);
      this.bind(tx, trustedActor);
      // Verify the actual revision, Village link, editor and original author
      // from protected rows in the caller's exact transaction.
      const rows: { claim_id: string }[] = await manager.query(
        `SELECT r.claim_id FROM knowledge_revision r
         JOIN knowledge_claim c ON c.id=r.claim_id
         JOIN knowledge_claim_village v ON v.claim_id=r.claim_id
         WHERE r.claim_id=$1 AND r.meaning_revision=$2 AND v.village_id=$3
           AND r.editor_principal_id=$4
           AND ($5 <> 'create' OR c.author_principal_id=$4)`,
        [
          target.claimId.value,
          revision.meaningRevision,
          target.villageId.value,
          trustedActor,
          target.action,
        ],
      );
      if (rows.length !== 1)
        throw new Error('Knowledge revision/Village/actor mismatch');
      if (target.action === 'create') {
        // One PK-bound current pointer must already select retained revision 1.
        // Read through the original owning manager after the creation writer's
        // initialization; never derive "current" from MAX or stage a new lock.
        // The joins also bind the pointer to the exact Village and human author.
        const pointers: { claim_id: string }[] = await manager.query(
          `SELECT p.claim_id
               FROM knowledge_current_meaning p
               JOIN knowledge_revision r
                 ON r.claim_id=p.claim_id
                AND r.meaning_revision=p.meaning_revision
               JOIN knowledge_claim c ON c.id=p.claim_id
               JOIN knowledge_claim_village v ON v.claim_id=p.claim_id
              WHERE p.claim_id=$1 AND p.meaning_revision=1
                AND v.village_id=$2 AND c.author_principal_id=$3
                AND r.editor_principal_id=$3`,
          [target.claimId.value, target.villageId.value, trustedActor],
        );
        if (
          pointers.length !== 1 ||
          pointers[0].claim_id !== target.claimId.value
        )
          throw new Error('Knowledge creation pointer mismatch');
      }
      await manager.query(
        `INSERT INTO knowledge_d11_audit_event
         (id,action,claim_id,meaning_revision,village_id,actor_id,reason)
         VALUES($1,$2,$3,$4,$5,$6,$7)`,
        [
          randomUUID(),
          target.action === 'create'
            ? 'KnowledgeClaimCreated'
            : 'KnowledgeMeaningRevised',
          target.claimId.value,
          revision.meaningRevision,
          target.villageId.value,
          trustedActor,
          explanation,
        ],
      );
    } catch {
      this.poison(tx);
      throw new Error('Required Knowledge revision D11 Audit failed.');
    }
  }

  async appendKnowledge(
    target: KnowledgeCitationTarget,
    event: CitationStorageEvent,
    tx: TransactionContext,
  ): Promise<void> {
    try {
      const manager = this.manager(tx);
      const actor = this.actors.get(tx);
      if (
        !actor ||
        target?.kind !== 'knowledge' ||
        !KnowledgeClaimId.isFactoryCreated(target.claimId) ||
        !VillageId.isFactoryCreated(target.villageId) ||
        !Number.isSafeInteger(target.meaningRevision) ||
        target.meaningRevision < 1 ||
        typeof event?.eventId !== 'string' ||
        !event.eventId.trim() ||
        event.actorId !== actor
      )
        throw new Error('Untrusted Knowledge Citation target/actor');
      const explanation = this.reason(event.reason);
      if (!SourceId.isFactoryCreated(event.sourceId))
        throw new Error('Untrusted Knowledge Citation SourceId');
      const rows: { event_id: string }[] = await manager.query(
        `SELECT e.event_id FROM knowledge_citation_event e
         JOIN knowledge_claim_village v
           ON v.claim_id=e.claim_id AND v.village_id=e.village_id
         WHERE e.event_id=$1 AND e.claim_id=$2 AND e.meaning_revision=$3
           AND e.village_id=$4 AND e.actor_id=$5 AND e.source_id=$6`,
        [
          event.eventId,
          target.claimId.value,
          target.meaningRevision,
          target.villageId.value,
          actor,
          event.sourceId.value,
        ],
      );
      if (rows.length !== 1)
        throw new Error('Knowledge Citation actual target/SourceId mismatch');
      await manager.query(
        `INSERT INTO knowledge_d11_audit_event
          (id,action,claim_id,meaning_revision,village_id,citation_event_id,actor_id,reason)
         VALUES($1,'KnowledgeCitationEvidenceAppended',$2,$3,$4,$5,$6,$7)`,
        [
          randomUUID(),
          target.claimId.value,
          target.meaningRevision,
          target.villageId.value,
          event.eventId,
          actor,
          explanation,
        ],
      );
    } catch {
      this.poison(tx);
      throw new Error('Required Knowledge Citation D11 Audit failed.');
    }
  }

  async appendPopulation(
    _target: PopulationCitationTarget,
    _event: CitationStorageEvent,
    tx: TransactionContext,
  ): Promise<void> {
    this.poison(tx);
    throw new Error('Population Citation must use its reviewed D11 adapter.');
  }

  private bind(tx: TransactionContext, actor: string): void {
    const existing = this.actors.get(tx);
    if (existing && existing !== actor)
      throw new Error('Different actor in one Knowledge transaction');
    this.actors.set(tx, actor);
  }

  private manager(tx: TransactionContext) {
    const manager = this.work.manager(tx);
    if (
      !manager.queryRunner?.isTransactionActive ||
      manager.queryRunner.isReleased
    )
      throw new Error('Inactive Knowledge D11 transaction');
    return manager;
  }

  private initialActor(principal: TrustedPrincipal): string {
    const actor = this.auth.actor(principal);
    return actor?.kind === 'client' &&
      actor.id === this.initialCourseworkClientId
      ? actor.id
      : this.human(principal);
  }

  private human(principal: TrustedPrincipal): string {
    const actor = this.auth.actor(principal);
    if (!actor || actor.kind !== 'human')
      throw new Error('Authenticated human required');
    return actor.id;
  }

  private reason(value: unknown): string {
    if (typeof value !== 'string' || !value.trim())
      throw new Error('Nonblank Knowledge D11 reason required');
    return value.trim();
  }

  private poison(tx: TransactionContext): void {
    try {
      this.work.deny(tx);
    } catch {
      // An inactive or foreign context cannot be committed by this work unit.
    }
  }
}
