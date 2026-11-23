import { EntityManager, QueryFailedError } from 'typeorm';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../../../../common/application/security-context';
import { KnowledgeClaimId } from '../../../knowledge/domain';
import { PopulationObservationId } from '../../../population/domain';
import { VillageId } from '../../../village/domain';
import { SourceId } from '../../domain';
import {
  CitationAppendInput,
  CitationEvidencePersistence,
  CitationPersistenceAudit,
  CitationPersistenceError,
  CitationPersistenceGuards,
  KnowledgeCitationTarget,
  PopulationCitationTarget,
  StoredCitationTarget,
} from '../../application/citation-persistence.ports';
import {
  KnowledgeCitationEntity,
  PopulationCitationEntity,
} from './citation-evidence.entities';

export interface CitationTransactionManager {
  manager(transaction: TransactionContext): EntityManager;
  deny(transaction: TransactionContext): void;
  register(transaction: TransactionContext, check: () => Promise<void>): void;
}
function capture(
  value: unknown,
  keys: readonly string[],
): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('invalid');
  const result: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(value)) {
    const d = Object.getOwnPropertyDescriptor(value, key);
    if (typeof key !== 'string' || !keys.includes(key) || !d || !('value' in d))
      throw new Error('invalid');
    result[key] = d.value;
  }
  return result;
}
function text(v: unknown): string {
  if (typeof v !== 'string' || !v.trim()) throw new Error('invalid');
  return v;
}
function version(v: unknown, min: number): number {
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < min)
    throw new Error('invalid');
  return v;
}
function targetSnapshot(
  raw: unknown,
  knowledge: boolean,
): StoredCitationTarget {
  const d = capture(
    raw,
    knowledge
      ? ['kind', 'claimId', 'meaningRevision', 'villageId']
      : ['kind', 'observationId', 'villageId'],
  );
  if (!VillageId.isFactoryCreated(d.villageId)) throw new Error('invalid');
  if (knowledge) {
    if (d.kind !== 'knowledge' || !KnowledgeClaimId.isFactoryCreated(d.claimId))
      throw new Error('invalid');
    return Object.freeze({
      kind: 'knowledge',
      claimId: d.claimId,
      villageId: d.villageId,
      meaningRevision: version(d.meaningRevision, 1),
    });
  }
  if (
    d.kind !== 'population' ||
    !PopulationObservationId.isFactoryCreated(d.observationId)
  )
    throw new Error('invalid');
  return Object.freeze({
    kind: 'population',
    observationId: d.observationId,
    villageId: d.villageId,
  });
}
/** Unregistered, guarded exact-revision persistence, NOT an operational host.
 * No claim of current-meaning serialization; no Population numeric mapping.
 */
export class TypeOrmCitationEvidenceRepository implements CitationEvidencePersistence {
  constructor(
    private readonly work: CitationTransactionManager,
    private readonly guards?: CitationPersistenceGuards,
    private readonly audit?: CitationPersistenceAudit,
  ) {}
  appendKnowledge(
    t: KnowledgeCitationTarget,
    i: CitationAppendInput,
    p: TrustedPrincipal,
    tx: TransactionContext,
  ) {
    return this.append(t, i, p, tx, true);
  }
  appendPopulation(
    t: PopulationCitationTarget,
    i: CitationAppendInput,
    p: TrustedPrincipal,
    tx: TransactionContext,
  ) {
    return this.append(t, i, p, tx, false);
  }
  private async append(
    rawTarget: unknown,
    rawInput: unknown,
    principal: TrustedPrincipal,
    tx: TransactionContext,
    knowledge: boolean,
  ): Promise<Readonly<{ eventId: string; evidenceVersion: number }>> {
    let code: 'invalid' | 'denied' | 'missing' | 'conflict' | 'unavailable' =
      'unavailable';
    try {
      const manager = this.work.manager(tx);
      if (
        !manager.queryRunner?.isTransactionActive ||
        !this.guards ||
        !this.audit
      )
        throw new Error('unavailable');
      code = 'invalid';
      const target = targetSnapshot(rawTarget, knowledge);
      const i = capture(rawInput, [
        'eventId',
        'sourceId',
        'expectedEvidenceVersion',
        'reason',
        'locator',
        'usageContext',
      ]);
      if (!SourceId.isFactoryCreated(i.sourceId)) throw new Error('invalid');
      const sourceId = i.sourceId,
        eventId = text(i.eventId),
        reason = text(i.reason),
        expected = version(i.expectedEvidenceVersion, 0);
      const locator = i.locator === undefined ? undefined : text(i.locator),
        usageContext =
          i.usageContext === undefined ? undefined : text(i.usageContext);
      if (expected === Number.MAX_SAFE_INTEGER)
        throw new CitationPersistenceError('conflict');
      code = 'unavailable';
      const decision = await this.guards.authorize(
        target,
        sourceId,
        principal,
        tx,
      );
      if (!decision) throw new CitationPersistenceError('denied');
      const actorId = text(capture(decision, ['actorId']).actorId);
      if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(actorId))
        throw new Error('invalid trusted actor');
      const check = async () => {
        if ((await this.guards!.participates(tx)) !== true)
          throw new CitationPersistenceError('unavailable');
        if ((await this.guards!.recheck(tx)) !== true)
          throw new CitationPersistenceError('denied');
        // Independent local liveness probe: a participant may have caught a SQL
        // error and left PostgreSQL aborted. Never let that look like success.
        // This does not import or replace PR #86's UnitOfWork finalization work.
        await manager.query('SELECT 1');
      };
      await check();
      this.work.register(tx, check);
      let rows: unknown[];
      if (target.kind === 'knowledge')
        rows = await manager.query(
          'SELECT c.id FROM knowledge_claim c JOIN knowledge_revision r ON r.claim_id=c.id JOIN knowledge_claim_village v ON v.claim_id=c.id WHERE c.id=$1 AND r.meaning_revision=$2 AND v.village_id=$3 FOR UPDATE OF c',
          [
            target.claimId.value,
            target.meaningRevision,
            target.villageId.value,
          ],
        );
      else
        rows = await manager.query(
          'SELECT id FROM population_observation WHERE id=$1 AND village_id=$2 FOR UPDATE',
          [target.observationId.value, target.villageId.value],
        );
      if (!rows.length) throw new CitationPersistenceError('missing');
      const kind = target.kind,
        key = kind === 'knowledge' ? 'claim_id' : 'observation_id',
        id =
          target.kind === 'knowledge'
            ? target.claimId.value
            : target.observationId.value;
      const heads: { evidence_version: string }[] = await manager.query(
        `SELECT evidence_version FROM ${kind}_citation_head WHERE ${key}=$1`,
        [id],
      );
      if (!heads.length)
        await manager.query(
          `INSERT INTO ${kind}_citation_head(${key},evidence_version) VALUES($1,0)`,
          [id],
        );
      if ((heads.length ? Number(heads[0].evidence_version) : 0) !== expected)
        throw new CitationPersistenceError('conflict');
      const changed: [unknown[], number] = await manager.query(
        `UPDATE ${kind}_citation_head SET evidence_version=$1 WHERE ${key}=$2 AND evidence_version=$3 RETURNING ${key}`,
        [expected + 1, id, expected],
      );
      if (changed[1] !== 1) throw new CitationPersistenceError('conflict');
      const event = Object.freeze({
        eventId,
        sourceId,
        evidenceVersion: expected + 1,
        actorId,
        reason,
        ...(locator === undefined ? {} : { locator }),
        ...(usageContext === undefined ? {} : { usageContext }),
      });
      const common = {
        eventId,
        sourceId: sourceId.value,
        evidenceVersion: String(expected + 1),
        actorId,
        reason,
        locator: locator ?? null,
        usageContext: usageContext ?? null,
      };
      if (target.kind === 'knowledge') {
        await manager.insert(KnowledgeCitationEntity, {
          ...common,
          claimId: id,
          meaningRevision: String(target.meaningRevision),
          villageId: target.villageId.value,
        });
        await this.audit.appendKnowledge(target, event, tx);
      } else {
        await manager.insert(PopulationCitationEntity, {
          ...common,
          observationId: id,
        });
        await this.audit.appendPopulation(target, event, tx);
      }
      await check();
      return Object.freeze({ eventId, evidenceVersion: expected + 1 });
    } catch (error) {
      try {
        this.work.deny(tx);
      } catch {
        /* inactive/foreign handle */
      }
      try {
        if (
          error instanceof CitationPersistenceError &&
          ['invalid', 'denied', 'missing', 'conflict', 'unavailable'].includes(
            error.code,
          )
        )
          code = error.code;
        else if (
          error instanceof QueryFailedError &&
          error.driverError?.code === '23505'
        )
          code = 'conflict';
      } catch {
        code = 'unavailable';
      }
      throw new CitationPersistenceError(code);
    }
  }
}
