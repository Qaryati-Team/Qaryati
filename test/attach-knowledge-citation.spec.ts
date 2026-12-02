import type {
  TransactionContext,
  TrustedExecutionContext,
  TrustedPrincipal,
} from '../src/common/application/security-context';
import { KnowledgeClaimId } from '../src/modules/knowledge/domain';
import { VillageId } from '../src/modules/village/domain';
import { SourceId } from '../src/modules/sources/domain';
import { AttachKnowledgeCitationHandler } from '../src/modules/sources/application/attach-knowledge-citation';
import { CitationPersistenceError } from '../src/modules/sources/application/citation-persistence.ports';

function fixture() {
  const tx = {} as TransactionContext,
    principal = {} as TrustedPrincipal,
    context = {} as TrustedExecutionContext;
  let denied = false,
    commitFailure = false;
  const work = {
    deny: jest.fn(() => {
      denied = true;
    }),
    run: async <T>(fn: (tx: TransactionContext) => Promise<T>) => {
      const result = await fn(tx);
      if (denied || commitFailure) throw new Error('rollback');
      return result;
    },
  };
  const identity = {
    resolve: jest.fn(async () => ({
      status: 'resolved' as const,
      principal,
      actorRef: 'synthetic',
    })),
  };
  const participant = {
    appendCurrent: jest.fn(async () => ({
      eventId: 'synthetic:event',
      subjectRevision: 2,
      evidenceVersion: 4,
    })),
  };
  const handler = new AttachKnowledgeCitationHandler({
    work,
    identity,
    participant,
    eventIds: { next: () => 'synthetic:event' },
  });
  const command = {
    villageId: VillageId.from('synthetic:village'),
    claimId: KnowledgeClaimId.from('synthetic:claim'),
    sourceId: SourceId.from('synthetic:source'),
    expectedRevision: 2,
    expectedEvidenceVersion: 3,
    reason: 'synthetic evidence',
  };
  return {
    handler,
    work,
    identity,
    participant,
    command,
    context,
    tx,
    principal,
    failCommit: () => {
      commitFailure = true;
    },
  };
}

describe('Knowledge citation application boundary', () => {
  it('returns a validated receipt only after transaction completion', async () => {
    const f = fixture();
    expect(await f.handler.execute(f.command, f.context)).toEqual({
      status: 'appended',
      eventId: 'synthetic:event',
      subjectRevision: 2,
      evidenceVersion: 4,
    });
    expect(f.participant.appendCurrent).toHaveBeenCalledWith(
      expect.objectContaining(f.command),
      'synthetic:event',
      f.principal,
      f.tx,
    );
  });
  it('withholds a provisional receipt if finalization fails', async () => {
    const f = fixture();
    f.failCommit();
    expect(await f.handler.execute(f.command, f.context)).toEqual({
      status: 'unavailable',
    });
  });
  it('fails closed when a participant is unavailable', async () => {
    const f = fixture();
    const h = new AttachKnowledgeCitationHandler({
      work: f.work,
      identity: f.identity,
      eventIds: { next: () => 'synthetic:event' },
    });
    expect(await h.execute(f.command, f.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.identity.resolve).not.toHaveBeenCalled();
    expect(f.work.deny).toHaveBeenCalled();
  });
  it.each([
    { expectedRevision: 0 },
    { expectedEvidenceVersion: Number.MAX_SAFE_INTEGER },
    { reason: ' ' },
    { extra: true },
  ])('rejects invalid input %o before resolving identity', async (change) => {
    const f = fixture();
    expect(
      await f.handler.execute({ ...f.command, ...change }, f.context),
    ).toEqual({ status: 'invalid-intent' });
    expect(f.identity.resolve).not.toHaveBeenCalled();
    expect(f.work.deny).toHaveBeenCalled();
  });
  it('sanitizes participant conflict and poisons the transaction', async () => {
    const f = fixture();
    f.participant.appendCurrent.mockRejectedValueOnce(
      new CitationPersistenceError('conflict'),
    );
    expect(await f.handler.execute(f.command, f.context)).toEqual({
      status: 'conflict',
    });
    expect(f.work.deny).toHaveBeenCalled();
  });
  it('rejects a substituted event receipt', async () => {
    const f = fixture();
    f.participant.appendCurrent.mockResolvedValueOnce({
      eventId: 'other',
      subjectRevision: 2,
      evidenceVersion: 4,
    });
    expect(await f.handler.execute(f.command, f.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.work.deny).toHaveBeenCalled();
  });
  it('rejects a substituted subject revision in a participant receipt', async () => {
    const f = fixture();
    f.participant.appendCurrent.mockResolvedValueOnce({
      eventId: 'synthetic:event',
      subjectRevision: 3,
      evidenceVersion: 4,
    });
    expect(await f.handler.execute(f.command, f.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.work.deny).toHaveBeenCalled();
  });
});
