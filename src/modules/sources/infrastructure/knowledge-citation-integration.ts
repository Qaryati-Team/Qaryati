import type { EntityManager, QueryRunner } from 'typeorm';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../common/application/security-context';
import { AuthenticationService } from '../../identity/application/authentication';
import { PolicyDecision } from '../../identity/application/policy';
import { IdentityUnitOfWork } from '../../identity/infrastructure/unit-of-work';
import type {
  CurrentMeaningAuthority,
  CurrentMeaningRequest,
} from '../../knowledge/application/current-meaning.ports';
import { KnowledgeClaimId } from '../../knowledge/domain';
import { VillageId } from '../../village/domain';
import { SourceId } from '../domain';
import type { CitationSourceUseDecisionProvider } from '../application/citation-source-use.ports';
import { TransactionalCitationSourceUse } from './citation-source-use';
import { TypeOrmKnowledgeCurrentMeaning } from '../../knowledge/infrastructure/persistence/typeorm-current-meaning';
import { PostgresRetirementStore } from '../../retirement/infrastructure/persistence/postgres-retirement-store';
import { PostgresKnowledgeD11Audit } from '../../audit/infrastructure/postgres-knowledge-d11-audit';
import { TypeOrmCitationEvidenceRepository } from './persistence/typeorm-citation-evidence.repository';
import {
  CitationPersistenceError,
  type CitationPersistenceGuards,
} from '../application/citation-persistence.ports';
import type {
  AttachKnowledgeCitation,
  KnowledgeCitationParticipant,
} from '../application/attach-knowledge-citation';

/** Trusted, unregistered infrastructure seam. This establishes only the original
 * Source Attribution W and Source-use participation; it does not append evidence,
 * resolve lifecycle, grant rights, or represent a committed receipt. */
export class KnowledgeCitationAuthorization {
  readonly #owners = new WeakSet<object>();
  constructor(
    private readonly work: IdentityUnitOfWork,
    private readonly authentication: AuthenticationService,
    private readonly policy: PolicyDecision,
    private readonly sourceUse?: CitationSourceUseDecisionProvider,
  ) {}

  async establish(
    villageId: VillageId,
    claimId: KnowledgeClaimId,
    sourceId: SourceId,
    principal: TrustedPrincipal,
    tx: TransactionContext,
  ): Promise<
    | Readonly<{
        authority: CurrentMeaningAuthority;
        recheck: () => Promise<void>;
      }>
    | undefined
  > {
    try {
      const manager = this.work.manager(tx),
        runner = manager.queryRunner,
        actor = this.authentication.actor(principal);
      if (
        !VillageId.isFactoryCreated(villageId) ||
        !KnowledgeClaimId.isFactoryCreated(claimId) ||
        !SourceId.isFactoryCreated(sourceId) ||
        !actor ||
        !runner ||
        runner.isReleased ||
        !runner.isTransactionActive ||
        runner.manager !== manager ||
        runner.connection !== manager.connection ||
        !this.sourceUse ||
        this.#owners.has(tx)
      )
        throw new Error('Unavailable');
      const connection = manager.connection;
      const source = new TransactionalCitationSourceUse(
        this.authentication,
        this.policy,
        this.work,
        this.sourceUse,
      );
      // participate performs exact-object Source Attribution W before Source lookup.
      const participation = await source.participate(
        sourceId,
        { kind: 'knowledge-claim', villageId, claimId },
        principal,
        tx,
      );
      if (!participation) throw new Error('Denied');
      const rows = await manager.query(
        'SELECT pg_backend_pid() AS backend,txid_current()::text AS transaction',
      );
      if (
        rows.length !== 1 ||
        !Number.isSafeInteger(rows[0].backend) ||
        rows[0].backend <= 0 ||
        typeof rows[0].transaction !== 'string' ||
        !/^\d+$/.test(rows[0].transaction)
      )
        throw new Error('Unavailable');
      const backend = rows[0].backend,
        xid = rows[0].transaction;
      const physical = async () => {
        const current: EntityManager = this.work.manager(tx),
          active: QueryRunner | undefined = current.queryRunner;
        if (
          current !== manager ||
          active !== runner ||
          active.isReleased ||
          !active.isTransactionActive ||
          active.manager !== manager ||
          active.connection !== connection ||
          manager.connection !== connection
        )
          throw new Error('Unavailable');
        const state = await manager.query(
          'SELECT pg_backend_pid() AS backend,txid_current()::text AS transaction',
        );
        if (
          state.length !== 1 ||
          state[0].backend !== backend ||
          state[0].transaction !== xid ||
          this.work.manager(tx) !== manager ||
          manager.queryRunner !== runner ||
          runner.isReleased ||
          !runner.isTransactionActive ||
          runner.manager !== manager ||
          runner.connection !== connection ||
          manager.connection !== connection
        )
          throw new Error('Unavailable');
      };
      const recheck = async () => {
        try {
          await physical();
          if (this.authentication.actor(principal)?.id !== actor.id)
            throw new Error('Denied');
          await participation.recheck();
          await physical();
        } catch {
          try {
            this.work.deny(tx);
          } catch {
            /* closed unit */
          }
          throw new Error('Knowledge Citation authority unavailable.');
        }
      };
      const recognize = async (
        request: CurrentMeaningRequest,
        unit: TransactionContext,
      ): Promise<boolean> => {
        try {
          if (
            unit !== tx ||
            request.operation !== 'resolve' ||
            request.villageId !== villageId ||
            request.claimId !== claimId ||
            request.meaningRevision !== undefined ||
            request.expectedCurrent !== undefined
          )
            throw new Error('Denied');
          await recheck();
          return true;
        } catch {
          try {
            this.work.deny(unit);
          } catch {
            /* foreign or inactive unit */
          }
          return false;
        }
      };
      const authority: CurrentMeaningAuthority = Object.freeze({
        authorize: recognize,
        recheck: recognize,
      });
      await recheck();
      this.work.registerAuthorization(tx, recheck);
      this.#owners.add(tx);
      return Object.freeze({ authority, recheck });
    } catch {
      try {
        this.work.deny(tx);
      } catch {
        /* foreign or inactive unit */
      }
      return undefined;
    }
  }
}

/** Unregistered trusted composition. All collaborators share the caller's unit. */
export class KnowledgeCitationIntegration implements KnowledgeCitationParticipant {
  private readonly authorization: KnowledgeCitationAuthorization;
  constructor(
    private readonly work: IdentityUnitOfWork,
    private readonly authentication: AuthenticationService,
    policy: PolicyDecision,
    sourceUse?: CitationSourceUseDecisionProvider,
  ) {
    this.authorization = new KnowledgeCitationAuthorization(
      work,
      authentication,
      policy,
      sourceUse,
    );
  }

  async appendCurrent(
    command: AttachKnowledgeCitation,
    eventId: string,
    principal: TrustedPrincipal,
    tx: TransactionContext,
  ): Promise<
    Readonly<{
      eventId: string;
      subjectRevision: number;
      evidenceVersion: number;
    }>
  > {
    try {
      if (
        !VillageId.isFactoryCreated(command.villageId) ||
        !KnowledgeClaimId.isFactoryCreated(command.claimId) ||
        !SourceId.isFactoryCreated(command.sourceId) ||
        !Number.isSafeInteger(command.expectedRevision) ||
        command.expectedRevision < 1 ||
        !Number.isSafeInteger(command.expectedEvidenceVersion) ||
        command.expectedEvidenceVersion < 0 ||
        command.expectedEvidenceVersion >= Number.MAX_SAFE_INTEGER ||
        typeof eventId !== 'string' ||
        !eventId.trim()
      )
        throw new CitationPersistenceError('invalid');
      const actor = this.authentication.actor(principal);
      if (!actor) throw new CitationPersistenceError('denied');
      const established = await this.authorization.establish(
        command.villageId,
        command.claimId,
        command.sourceId,
        principal,
        tx,
      );
      if (!established) throw new CitationPersistenceError('denied');
      const pointer = new TypeOrmKnowledgeCurrentMeaning(
        this.work,
        established.authority,
      );
      const retirement = new PostgresRetirementStore(
        this.authentication,
        this.work,
        pointer,
      );
      let ready = false;
      // Register before the claim lock. Reentrant reads reuse the original pointer participation.
      this.work.registerAuthorization(tx, async () => {
        try {
          if (!ready) throw new Error('Unavailable');
          await established.recheck();
          const result = await retirement.loadLocked(
            command.villageId,
            command.claimId,
            tx,
          );
          if (
            result.status !== 'current' ||
            result.target.lifecycle !== 'active' ||
            result.target.meaningRevision !== command.expectedRevision
          )
            throw new Error('Unavailable');
          await established.recheck();
        } catch {
          try {
            this.work.deny(tx);
          } catch {
            /* inactive */
          }
          throw new Error(
            'Knowledge Citation final authorization unavailable.',
          );
        }
      });
      // The provider acquires the shared claim lock before reading the pointer.
      const selected = await pointer.resolveLocked(
        command.villageId,
        command.claimId,
        tx,
      );
      if (selected.status !== 'current')
        throw new CitationPersistenceError('unavailable');
      if (selected.meaningRevision !== command.expectedRevision)
        throw new CitationPersistenceError('conflict');
      const targetState = await retirement.loadLocked(
        command.villageId,
        command.claimId,
        tx,
      );
      if (
        targetState.status !== 'current' ||
        targetState.target.lifecycle !== 'active'
      )
        throw new CitationPersistenceError('denied');
      if (targetState.target.meaningRevision !== command.expectedRevision)
        throw new CitationPersistenceError('conflict');
      const guards: CitationPersistenceGuards = {
        authorize: async (target, source, suppliedPrincipal, unit) => {
          if (
            unit !== tx ||
            suppliedPrincipal !== principal ||
            source !== command.sourceId ||
            target.kind !== 'knowledge' ||
            !target.villageId.equals(command.villageId) ||
            !target.claimId.equals(command.claimId) ||
            target.meaningRevision !== command.expectedRevision ||
            this.authentication.actor(suppliedPrincipal)?.id !== actor.id
          )
            return undefined;
          await established.recheck();
          return Object.freeze({ actorId: actor.id });
        },
        recheck: async (unit) => {
          if (unit !== tx) return false;
          await established.recheck();
          return true;
        },
        participates: async (unit) => {
          if (unit !== tx) return false;
          await established.recheck();
          return true;
        },
      };
      const audit = new PostgresKnowledgeD11Audit(
        this.authentication,
        this.work,
      );
      audit.bindCitationActor(tx, principal);
      const repository = new TypeOrmCitationEvidenceRepository(
        this.work,
        guards,
        audit,
      );
      const result = await repository.appendKnowledge(
        {
          kind: 'knowledge',
          villageId: command.villageId,
          claimId: command.claimId,
          meaningRevision: command.expectedRevision,
        },
        {
          eventId,
          sourceId: command.sourceId,
          expectedEvidenceVersion: command.expectedEvidenceVersion,
          reason: command.reason,
          ...(command.locator === undefined
            ? {}
            : { locator: command.locator }),
          ...(command.usageContext === undefined
            ? {}
            : { usageContext: command.usageContext }),
        },
        principal,
        tx,
      );
      ready = true;
      return Object.freeze({
        ...result,
        subjectRevision: selected.meaningRevision,
      });
    } catch (error) {
      try {
        this.work.deny(tx);
      } catch {
        /* foreign or closed */
      }
      if (error instanceof CitationPersistenceError) throw error;
      throw new CitationPersistenceError('unavailable');
    }
  }
}
