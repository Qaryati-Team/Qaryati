import type {
  TransactionContext,
  TrustedExecutionContext,
} from '../../../common/application/security-context';
import { AuthenticationService } from '../../identity/application/authentication';
import { PolicyDecision } from '../../identity/application/policy';
import { IdentityUnitOfWork } from '../../identity/infrastructure/unit-of-work';
import type { EntityManager, QueryRunner } from 'typeorm';
import { VillageId } from '../../village/domain';
import {
  KnowledgeClaimId,
  KnowledgeRevision,
  KnowledgeStatement,
} from '../domain';
import type {
  CurrentMeaningAuthority,
  KnowledgeCurrentMeaningReader,
} from '../application/current-meaning.ports';
import type {
  KnowledgeMeaningSnapshot,
  KnowledgeWriteAuthorization,
} from '../application/knowledge-admission.ports';
import { KnowledgeAuthorization } from './knowledge-authorization';
import { TypeOrmKnowledgeCurrentMeaning } from './persistence/typeorm-current-meaning';

export interface MaterialRevisionPreparationIntent {
  readonly villageId: VillageId;
  readonly claimId: KnowledgeClaimId;
  readonly expectedRevision: number;
}
/** PROPOSED internal storage preparation, NOT admission, a write capability or
 * an HTTP/public projection. Evidence is a locked watermark, not acceptance of
 * a command's evidence-snapshot policy. No next revision is selected here.
 */
export type MaterialRevisionPreparationResult =
  | Readonly<{ status: 'prepared'; snapshot: KnowledgeMeaningSnapshot }>
  | Readonly<{
      status:
        | 'invalid-intent'
        | 'denied'
        | 'conflict'
        | 'unsupported'
        | 'unavailable';
    }>;

/** Unregistered integration of merged IAM, claim lock, explicit current meaning
 * and retained Knowledge/Citation storage. Caller owns the ONLY transaction.
 * Call once, before protected claim locking; IAM -> claim -> pointer -> head.
 * This does not implement KnowledgeAdmissionContent.revise: allocation, ABA,
 * lifecycle, D16, source-use and typed Audit must be resolved before writes.
 */
export class KnowledgeMaterialRevisionPreparation {
  private readonly authorization: KnowledgeWriteAuthorization;
  private readonly current: TypeOrmKnowledgeCurrentMeaning;
  private readonly attempted = new WeakSet<TransactionContext>();
  private readonly owners = new WeakMap<
    TransactionContext,
    {
      manager: EntityManager;
      runner: QueryRunner;
      connection: EntityManager['connection'];
      backend: number;
      transaction: string;
    }
  >();

  constructor(
    private readonly work: IdentityUnitOfWork,
    authentication: AuthenticationService,
    policy: PolicyDecision,
    private readonly currentAuthority?: CurrentMeaningAuthority,
    private readonly composition?: {
      /** Trusted private owner: reuse already-established W; never issue authority. */
      authorization: KnowledgeWriteAuthorization;
      afterCurrentLocked(
        village: VillageId,
        claim: KnowledgeClaimId,
        tx: TransactionContext,
        reader: KnowledgeCurrentMeaningReader,
      ): Promise<boolean>;
    },
  ) {
    this.authorization =
      composition?.authorization ??
      new KnowledgeAuthorization(authentication, policy, work);
    this.current = new TypeOrmKnowledgeCurrentMeaning(work, currentAuthority);
  }

  async prepare(
    input: MaterialRevisionPreparationIntent,
    context: TrustedExecutionContext,
    tx: TransactionContext,
  ): Promise<MaterialRevisionPreparationResult> {
    let failure: Exclude<
      MaterialRevisionPreparationResult['status'],
      'prepared'
    > = 'unavailable';
    try {
      this.work.manager(tx); // Reject foreign/closed owners before dependencies.
      if (this.attempted.has(tx)) throw new Error('Unavailable');
      this.attempted.add(tx);
      failure = 'invalid-intent';
      if (!input || typeof input !== 'object' || Array.isArray(input))
        throw new Error('Invalid');
      const fields = Object.getOwnPropertyDescriptors(input);
      const keys = Reflect.ownKeys(fields);
      if (
        keys.length !== 3 ||
        keys.some(
          (key) =>
            typeof key !== 'string' ||
            !['villageId', 'claimId', 'expectedRevision'].includes(key) ||
            !('value' in fields[key]),
        )
      )
        throw new Error('Invalid');
      const villageId: unknown = fields.villageId?.value;
      const claimId: unknown = fields.claimId?.value;
      const expectedRevision: unknown = fields.expectedRevision?.value;
      if (
        !VillageId.isFactoryCreated(villageId) ||
        !KnowledgeClaimId.isFactoryCreated(claimId) ||
        typeof expectedRevision !== 'number' ||
        !Number.isSafeInteger(expectedRevision) ||
        expectedRevision < 1
      )
        throw new Error('Invalid');
      failure = 'unavailable';
      if (!this.currentAuthority) throw new Error('Unavailable');
      const actor = await this.authorization.resolve(context);
      failure = 'denied';
      if (
        !actor ||
        !(await this.authorization.authorize(
          Object.freeze({ action: 'material-revision', villageId, claimId }),
          actor,
          tx,
        ))
      )
        throw new Error('Denied');
      failure = 'unavailable';
      await this.verifyOwner(tx);
      this.work.register(tx, async () => {
        try {
          await this.verifyOwner(tx);
        } catch {
          this.work.deny(tx);
          throw new Error('Knowledge preparation unavailable.');
        }
      });
      // Authority must validate pre-established participation purely/reentrantly,
      // never acquire new IAM locks after this provider takes the claim lock.
      const selected = await this.current.resolveLocked(villageId, claimId, tx);
      if (selected.status !== 'current') throw new Error('Unavailable');
      failure = 'conflict';
      if (selected.meaningRevision !== expectedRevision)
        throw new Error('Conflict');
      failure = 'unavailable';
      if (
        this.composition &&
        (await this.composition.afterCurrentLocked(
          villageId,
          claimId,
          tx,
          this.current,
        )) !== true
      )
        throw new Error('Unavailable');
      const manager = this.work.manager(tx);
      const villages: { village_id: string }[] = await manager.query(
        'SELECT village_id FROM knowledge_claim_village WHERE claim_id=$1 ORDER BY village_id',
        [claimId.value],
      );
      failure = 'unsupported';
      if (villages.length !== 1) throw new Error('Unsupported');
      failure = 'unavailable';
      if (villages[0].village_id !== villageId.value)
        throw new Error('Unavailable');
      const rows: { statement: string; author_principal_id: string }[] =
        await manager.query(
          `SELECT r.statement, c.author_principal_id
             FROM knowledge_revision r JOIN knowledge_claim c ON c.id=r.claim_id
            WHERE r.claim_id=$1 AND r.meaning_revision=$2`,
          [claimId.value, selected.meaningRevision],
        );
      const editors: { editor_principal_id: string }[] = await manager.query(
        // Unique retained editor identities, including the initial author and
        // revisions beyond the pointer. Not an ordered edit history/ancestry.
        'SELECT DISTINCT editor_principal_id FROM knowledge_revision WHERE claim_id=$1 ORDER BY editor_principal_id',
        [claimId.value],
      );
      const heads: { evidence_version: string }[] = await manager.query(
        'SELECT evidence_version FROM knowledge_citation_head WHERE claim_id=$1 FOR UPDATE',
        [claimId.value],
      );
      if (
        rows.length !== 1 ||
        typeof rows[0].author_principal_id !== 'string' ||
        !rows[0].author_principal_id.trim() ||
        !editors.length ||
        editors.some(
          (row) =>
            typeof row.editor_principal_id !== 'string' ||
            !row.editor_principal_id.trim(),
        ) ||
        heads.length !== 1 ||
        typeof heads[0].evidence_version !== 'string' ||
        !/^(0|[1-9][0-9]*)$/.test(heads[0].evidence_version)
      )
        throw new Error('Unavailable');
      const evidenceVersion = Number(heads[0].evidence_version);
      if (!Number.isSafeInteger(evidenceVersion))
        throw new Error('Unavailable');
      const revision = KnowledgeRevision.create({
        claimId,
        meaningRevision: selected.meaningRevision,
        statement: KnowledgeStatement.from(rows[0].statement),
      });
      await this.verifyOwner(tx);
      const thisWork = this.work,
        runner = manager.queryRunner!,
        connection = manager.connection;
      const snapshot: KnowledgeMeaningSnapshot = Object.freeze({
        revision,
        villages: Object.freeze([villageId]),
        evidenceVersion,
        authorId: rows[0].author_principal_id,
        materialEditorIds: Object.freeze(
          editors.map((r) => r.editor_principal_id),
        ),
      });
      return Object.freeze({
        status: 'prepared',
        // Prevent accidental receipt/serialization use after the owner closes.
        // Already-read immutable data cannot be revoked and is NEVER authority.
        get snapshot() {
          try {
            if (
              thisWork.manager(tx) !== manager ||
              manager.queryRunner !== runner ||
              runner.isReleased ||
              !runner.isTransactionActive ||
              runner.manager !== manager ||
              runner.connection !== connection ||
              manager.connection !== connection
            )
              throw new Error('Unavailable');
            return snapshot;
          } catch {
            try {
              thisWork.deny(tx);
            } catch {
              /* Closed owner cannot commit. */
            }
            throw new Error('Knowledge preparation unavailable.');
          }
        },
      });
    } catch {
      try {
        this.work.deny(tx);
      } catch {
        // Foreign/closed contexts cannot commit through this owner.
      }
      return Object.freeze({ status: failure });
    }
  }

  private async verifyOwner(tx: TransactionContext): Promise<void> {
    const manager = this.work.manager(tx),
      runner = manager.queryRunner,
      connection = manager.connection;
    if (
      !runner ||
      runner.isReleased ||
      !runner.isTransactionActive ||
      runner.manager !== manager ||
      runner.connection !== manager.connection
    )
      throw new Error('Unavailable');
    const previous = this.owners.get(tx);
    if (
      previous &&
      (previous.manager !== manager ||
        previous.runner !== runner ||
        previous.connection !== manager.connection)
    )
      throw new Error('Unavailable');
    const rows: { backend: number; transaction: string }[] =
      await manager.query(
        'SELECT pg_backend_pid() AS backend,txid_current()::text AS transaction',
      );
    if (
      this.work.manager(tx) !== manager ||
      manager.queryRunner !== runner ||
      runner.isReleased ||
      !runner.isTransactionActive ||
      runner.manager !== manager ||
      runner.connection !== connection ||
      manager.connection !== connection ||
      rows.length !== 1 ||
      !Number.isSafeInteger(rows[0]?.backend) ||
      rows[0].backend <= 0 ||
      typeof rows[0].transaction !== 'string' ||
      !/^\d+$/.test(rows[0].transaction) ||
      (previous &&
        (previous.backend !== rows[0].backend ||
          previous.transaction !== rows[0].transaction))
    )
      throw new Error('Unavailable');
    if (!previous)
      this.owners.set(tx, {
        manager,
        runner,
        connection: manager.connection,
        ...rows[0],
      });
  }
}
