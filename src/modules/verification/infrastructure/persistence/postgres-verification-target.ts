import type { TransactionContext } from '../../../../common/application/security-context';
import { IdentityUnitOfWork } from '../../../identity/infrastructure/unit-of-work';
import { KnowledgeClaimId } from '../../../knowledge/domain';
import { VillageId } from '../../../village/domain';
import type {
  VerificationTargetLoad,
  VerificationTargetStore,
} from '../../application/assess-knowledge.ports';

/**
 * Only a separately accepted, transaction-scoped current-meaning decision
 * may identify the authoritative revision. The existing Knowledge revision
 * writer accepts out-of-order supplied numbers. MAX() is NOT a valid
 * current-revision contract.
 */
export interface CurrentMeaningDecisionProvider {
  resolveLocked(
    villageId: VillageId,
    claimId: KnowledgeClaimId,
    transaction: TransactionContext,
  ): Promise<
    | Readonly<{ status: 'current'; meaningRevision: number }>
    | Readonly<{ status: 'unavailable' }>
  >;
}

/** Guard against unbounded material-editor history reads in a single request. */
const MAX_REVISIONS_PER_SNAPSHOT = 10000;

function revision(value: unknown, allowZero: boolean): number | undefined {
  if (
    typeof value !== 'string' ||
    !(allowZero ? /^(0|[1-9][0-9]*)$/ : /^[1-9][0-9]*$/).test(value)
  ) {
    return undefined;
  }
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : undefined;
}

/**
 * Transaction-scoped, read-only implementation of the merged VER-01 target
 * port. NEVER a permissions check, evidence-adequacy service or public read.
 *
 * Required order: trusted V authorization -> Knowledge claim row lock ->
 * owner-accepted current meaning -> retained editor history -> Citation evidence
 * head lock. The owning unit
 * retains both locks through its precommit rechecks and required D11 append.
 */
export class PostgresVerificationTargetStore implements VerificationTargetStore {
  constructor(
    private readonly work: IdentityUnitOfWork,
    private readonly currentMeaning?: CurrentMeaningDecisionProvider,
  ) {}

  async loadLocked(
    villageId: VillageId,
    claimId: KnowledgeClaimId,
    transaction: TransactionContext,
  ): Promise<VerificationTargetLoad> {
    try {
      if (
        !VillageId.isFactoryCreated(villageId) ||
        !KnowledgeClaimId.isFactoryCreated(claimId)
      ) {
        throw new Error('Invalid trusted target.');
      }
      const manager = this.work.manager(transaction);
      if (
        !manager.queryRunner?.isTransactionActive ||
        manager.queryRunner.isReleased
      ) {
        throw new Error('Inactive target transaction.');
      }

      const claim: { id: string; author_principal_id: string }[] =
        await manager.query(
          `SELECT c.id, c.author_principal_id
             FROM knowledge_claim c
             JOIN knowledge_claim_village v ON v.claim_id = c.id
            WHERE c.id = $1 AND v.village_id = $2
            FOR UPDATE OF c`,
          [claimId.value, villageId.value],
        );
      if (claim.length === 0) return Object.freeze({ status: 'missing' });
      if (
        claim.length !== 1 ||
        claim[0].id !== claimId.value ||
        typeof claim[0].author_principal_id !== 'string' ||
        !claim[0].author_principal_id.trim()
      ) {
        throw new Error('Invalid author provenance.');
      }

      // There is no accepted production provider yet. Never infer current
      // meaning from the largest stored number or a timestamp.
      if (!this.currentMeaning) {
        throw new Error('Authoritative current meaning unavailable.');
      }
      const selected = await this.currentMeaning.resolveLocked(
        villageId,
        claimId,
        transaction,
      );
      if (
        !selected ||
        selected.status !== 'current' ||
        !Number.isSafeInteger(selected.meaningRevision) ||
        selected.meaningRevision < 1
      ) {
        throw new Error('No accepted current-meaning decision.');
      }

      const versions: {
        meaning_revision: string;
        editor_principal_id: string;
      }[] = await manager.query(
        `SELECT meaning_revision, editor_principal_id
           FROM knowledge_revision
          WHERE claim_id = $1
          ORDER BY meaning_revision ASC
          LIMIT $2`,
        [claimId.value, MAX_REVISIONS_PER_SNAPSHOT + 1],
      );
      if (!versions.length || versions.length > MAX_REVISIONS_PER_SNAPSHOT) {
        throw new Error('Missing or unbounded revision history.');
      }

      const editors = new Set<string>();
      let previousRevision = 0;
      let selectedExists = false;
      for (const row of versions) {
        const number = revision(row.meaning_revision, false);
        if (
          number === undefined ||
          number <= previousRevision ||
          typeof row.editor_principal_id !== 'string' ||
          !row.editor_principal_id.trim()
        ) {
          throw new Error('Incomplete Knowledge revision history.');
        }
        previousRevision = number;
        selectedExists ||= number === selected.meaningRevision;
        editors.add(row.editor_principal_id);
      }
      if (!selectedExists) {
        throw new Error('Current-meaning selection lacks a retained revision.');
      }

      const heads: { evidence_version: string }[] = await manager.query(
        'SELECT evidence_version FROM knowledge_citation_head WHERE claim_id=$1 FOR UPDATE',
        [claimId.value],
      );
      if (heads.length !== 1)
        throw new Error('Citation evidence head unavailable.');
      const evidenceVersion = revision(heads[0].evidence_version, true);
      if (evidenceVersion === undefined)
        throw new Error('Invalid citation head.');

      return Object.freeze({
        status: 'current' as const,
        villageId,
        target: Object.freeze({
          claimId,
          meaningRevision: selected.meaningRevision,
          evidenceVersion,
          authorPrincipalId: claim[0].author_principal_id,
          materialEditorPrincipalIds: Object.freeze([...editors]),
        }),
      });
    } catch {
      try {
        this.work.deny(transaction);
      } catch {
        // A closed or foreign handle cannot commit through this unit.
      }
      return Object.freeze({ status: 'unavailable' });
    }
  }
}
