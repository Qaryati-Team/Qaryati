import type { TrustedExecutionContext } from '../../../common/application/security-context';
import {
  KnowledgeClaimId,
  KnowledgeRevision,
  KnowledgeStatement,
} from '../domain';
import { VillageId } from '../../village/domain';
import { Citation, SourceId } from '../../sources/domain';
import type {
  CreateKnowledgeCommand,
  ReviseKnowledgeCommand,
  KnowledgeAdmissionDependencies,
  KnowledgeAdmissionFailure,
  KnowledgeAdmissionResult,
  KnowledgeMeaningSnapshot,
  KnowledgeWriteTarget,
} from './knowledge-admission.ports';

class Rejected extends Error {
  constructor(readonly status: KnowledgeAdmissionFailure) {
    super('Knowledge admission rejected.');
  }
}
function data(
  input: unknown,
  keys: readonly string[],
): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new Error('record');
  const result: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(input)) {
    const descriptor = Object.getOwnPropertyDescriptor(input, key);
    if (
      typeof key !== 'string' ||
      !keys.includes(key) ||
      !descriptor ||
      !('value' in descriptor)
    )
      throw new Error('record');
    result[key] = descriptor.value;
  }
  return result;
}
function text(input: unknown): string {
  if (typeof input !== 'string' || !input.trim()) throw new Error('text');
  return input;
}
function integer(input: unknown, min: number): number {
  if (typeof input !== 'number' || !Number.isSafeInteger(input) || input < min)
    throw new Error('version');
  return input;
}
function meaning(input: unknown): KnowledgeRevision {
  return KnowledgeRevision.create(
    data(input, [
      'claimId',
      'meaningRevision',
      'statement',
    ]) as unknown as Parameters<typeof KnowledgeRevision.create>[0],
  );
}
function command(input: unknown, revision: boolean) {
  const fields = data(
    input,
    revision
      ? [
          'villageId',
          'claimId',
          'expectedRevision',
          'statement',
          'origins',
          'reason',
        ]
      : ['villageId', 'statement', 'origins', 'reason'],
  );
  if (
    !VillageId.isFactoryCreated(fields.villageId) ||
    !KnowledgeStatement.isFactoryCreated(fields.statement) ||
    !Array.isArray(fields.origins)
  )
    throw new Error('intent');
  const origins = Object.freeze(
    Array.from(fields.origins, (value) => {
      const item = data(value, ['sourceId', 'locator', 'usageContext']);
      if (!SourceId.isFactoryCreated(item.sourceId)) throw new Error('source');
      return Object.freeze({
        sourceId: item.sourceId,
        ...(item.locator !== undefined ? { locator: text(item.locator) } : {}),
        ...(item.usageContext !== undefined
          ? { usageContext: text(item.usageContext) }
          : {}),
      });
    }),
  );
  if (revision && !KnowledgeClaimId.isFactoryCreated(fields.claimId))
    throw new Error('claim');
  return Object.freeze({
    villageId: fields.villageId,
    statement: fields.statement,
    reason: text(fields.reason),
    origins,
    claimId: revision ? (fields.claimId as KnowledgeClaimId) : undefined,
    expectedRevision: revision ? integer(fields.expectedRevision, 1) : 0,
  });
}
function snapshot(
  input: unknown,
  target: KnowledgeWriteTarget,
): KnowledgeMeaningSnapshot {
  const fields = data(input, [
    'revision',
    'villages',
    'evidenceVersion',
    'authorId',
    'materialEditorIds',
  ]);
  const revision = meaning(fields.revision);
  if (
    !revision.claimId.equals(target.claimId) ||
    !Array.isArray(fields.villages)
  )
    throw new Error('snapshot');
  const villages = Array.from(fields.villages);
  if (villages.some((v) => !VillageId.isFactoryCreated(v)))
    throw new Error('association');
  if (villages.length !== 1) throw new Rejected('unsupported');
  if (villages[0].value !== target.villageId.value)
    throw new Rejected('denied');
  if (!Array.isArray(fields.materialEditorIds)) throw new Error('editors');
  return Object.freeze({
    revision,
    villages: Object.freeze(villages),
    evidenceVersion: integer(fields.evidenceVersion, 0),
    authorId: text(fields.authorId),
    materialEditorIds: Object.freeze(
      Array.from(fields.materialEditorIds, text),
    ),
  });
}

/** Actual application orchestration. No runtime activation or permissive adapters.
 * Integrated storage/evidence/Audit still BLOCKED; brands/tx shapes are not proof.
 */
export class KnowledgeAdmission {
  constructor(private readonly deps: KnowledgeAdmissionDependencies) {}
  create(
    input: CreateKnowledgeCommand,
    context: TrustedExecutionContext,
  ): Promise<KnowledgeAdmissionResult> {
    return this.execute(input, context, false);
  }
  reviseMaterialMeaning(
    input: ReviseKnowledgeCommand,
    context: TrustedExecutionContext,
  ): Promise<KnowledgeAdmissionResult> {
    return this.execute(input, context, true);
  }
  private async execute(
    input: unknown,
    context: TrustedExecutionContext,
    revising: boolean,
  ): Promise<KnowledgeAdmissionResult> {
    let intent: ReturnType<typeof command>;
    try {
      intent = command(input, revising);
    } catch {
      return Object.freeze({ status: 'invalid-intent' });
    }
    const d = this.deps;
    try {
      if (
        !d.content ||
        !d.admission ||
        !d.evidence ||
        !d.audit ||
        !d.participation
      )
        throw new Rejected('unavailable');
      const identity = await d.authorization.resolve(context);
      if (!identity) throw new Rejected('denied');
      const resolved = data(identity, ['principal', 'actorId']);
      if (!resolved.principal || typeof resolved.principal !== 'object')
        throw new Rejected('denied');
      const actor = Object.freeze({
        principal: resolved.principal as Parameters<
          typeof d.authorization.authorize
        >[1]['principal'],
        actorId: text(resolved.actorId),
      });
      const claimId = intent.claimId ?? d.claimIds.next();
      if (!KnowledgeClaimId.isFactoryCreated(claimId))
        throw new Error('identity');
      const target = Object.freeze({
        action: revising ? ('material-revision' as const) : ('create' as const),
        villageId: intent.villageId,
        claimId,
      });
      return await d.work.run(async (transaction) => {
        try {
          if (
            (await d.authorization.authorize(target, actor, transaction)) !==
            true
          )
            throw new Rejected('denied');
          const verify = async () => {
            if ((await d.participation!.verify(transaction)) !== true)
              throw new Rejected('unavailable');
          };
          await verify();
          const prepared = data(await d.content!.prepare(target, transaction), [
            'status',
            'villageId',
            'snapshot',
          ]);
          let previous: KnowledgeMeaningSnapshot | undefined;
          if (
            prepared.status === 'new' &&
            !revising &&
            !('snapshot' in prepared) &&
            VillageId.isFactoryCreated(prepared.villageId) &&
            prepared.villageId.value === target.villageId.value
          ) {
            /* actual eligible Village */
          } else if (
            prepared.status === 'current' &&
            revising &&
            !('villageId' in prepared)
          )
            previous = snapshot(prepared.snapshot, target);
          else if (prepared.status === 'new' || prepared.status === 'current')
            throw new Rejected('conflict');
          else if (
            !('snapshot' in prepared) &&
            !('villageId' in prepared) &&
            ['missing', 'denied', 'unavailable'].includes(
              prepared.status as string,
            )
          )
            throw new Rejected(
              prepared.status as 'missing' | 'denied' | 'unavailable',
            );
          else throw new Error('preparation');
          if (
            previous &&
            previous.revision.meaningRevision !== intent.expectedRevision
          )
            throw new Rejected('conflict');
          if (intent.expectedRevision >= Number.MAX_SAFE_INTEGER)
            throw new Rejected('conflict');
          const next = KnowledgeRevision.create({
            claimId,
            meaningRevision: revising ? intent.expectedRevision + 1 : 1,
            statement: intent.statement,
          });
          const citations = Object.freeze(
            intent.origins.map((origin) =>
              Citation.create({
                ...origin,
                target: {
                  kind: 'knowledge-claim',
                  subjectId: claimId.value,
                  meaningRevision: next.meaningRevision,
                },
              }),
            ),
          );
          if (!citations.length) throw new Rejected('denied');
          const evaluation = await d.admission!.evaluate(
            target,
            next,
            previous,
            citations,
            transaction,
          );
          if (
            !evaluation ||
            typeof evaluation !== 'object' ||
            Array.isArray(evaluation)
          )
            throw new Rejected('denied');
          const reviewed = data(evaluation, ['status', 'review']);
          if (reviewed.status !== 'sufficient') throw new Rejected('denied');
          const review = reviewed.review;
          if (!review || typeof review !== 'object' || Array.isArray(review))
            throw new Rejected('denied');
          const recheck = async () => {
            await verify();
            if (
              (await d.authorization.authorize(target, actor, transaction)) !==
                true ||
              (await d.admission!.recheck(review, transaction)) !== true
            )
              throw new Rejected('denied');
          };
          // PolicyDecision itself registers commit checks; avoid registering
          // authorize again inside this callback (would grow a live check list).
          d.work.register(transaction, async () => {
            await verify();
            if ((await d.admission!.recheck(review, transaction)) !== true)
              throw new Rejected('denied');
          });
          await recheck();
          if (previous) {
            if (
              (await d.content!.revise(
                target,
                previous,
                next,
                actor,
                intent.reason,
                transaction,
              )) !== true
            )
              throw new Rejected('conflict');
          } else
            await d.content!.create(
              target,
              next,
              actor,
              intent.reason,
              transaction,
            );
          await d.evidence!.attach(
            target,
            next,
            citations,
            actor,
            intent.reason,
            transaction,
          );
          await d.audit!.append(
            target,
            next,
            actor,
            intent.reason,
            transaction,
          );
          await verify();
          return Object.freeze({
            status: 'admitted' as const,
            claimId,
            meaningRevision: next.meaningRevision,
          });
        } catch (error) {
          d.work.deny(transaction);
          throw error;
        }
      });
    } catch (error) {
      try {
        if (
          error instanceof Rejected &&
          [
            'denied',
            'missing',
            'conflict',
            'unsupported',
            'unavailable',
          ].includes(error.status)
        )
          return Object.freeze({ status: error.status });
      } catch {
        /* hostile error */
      }
      return Object.freeze({ status: 'unavailable' });
    }
  }
}
