import type { TrustedExecutionContext } from '../src/common/application/security-context';
import { KnowledgeAdmission } from '../src/modules/knowledge/application/knowledge-admission';
import type { CreateKnowledgeCommand } from '../src/modules/knowledge/application/knowledge-admission.ports';
import {
  KnowledgeClaimId,
  KnowledgeRevision,
  KnowledgeStatement,
} from '../src/modules/knowledge/domain';
import { VillageId } from '../src/modules/village/domain';
import {
  admissionFixture,
  command,
  claim,
  previous,
  village,
} from './support/knowledge-admission-database';

describe('Production Knowledge admission orchestration, synthetic participant doubles only', () => {
  it('authorizes before protected prepare and admits only after the owning unit commits', async () => {
    const f = await admissionFixture();
    const result = await f.handler.create(command(), f.resolved.context);
    expect(result).toEqual({
      status: 'admitted',
      claimId: claim,
      meaningRevision: 1,
    });
    expect(Object.isFrozen(result)).toBe(true);
    expect(f.content.create).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'create',
        villageId: village,
        claimId: claim,
      }),
      expect.objectContaining({ meaningRevision: 1 }),
      expect.objectContaining({ actorId: 'synthetic-principal' }),
      'Synthetic reason',
      expect.any(Object),
    );
    expect(f.evidence.attach).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.arrayContaining([
        expect.objectContaining({
          target: {
            kind: 'knowledge-claim',
            subjectId: claim.value,
            meaningRevision: 1,
          },
        }),
      ]),
      expect.anything(),
      'Synthetic reason',
      expect.anything(),
    );
    expect(f.audit.append).toHaveBeenCalledTimes(1);
    expect(f.commits).toHaveBeenCalledTimes(1);
    expect(
      jest.mocked(f.state.authorities).mock.invocationCallOrder[0],
    ).toBeLessThan(f.content.prepare.mock.invocationCallOrder[0]);
  });
  it('passes immutable old provenance to atomic material revision and binds fresh exact evidence', async () => {
    const f = await admissionFixture(true);
    const result = await f.handler.reviseMaterialMeaning(
      { ...command(), claimId: claim, expectedRevision: 2 },
      f.resolved.context,
    );
    expect(result).toMatchObject({ status: 'admitted', meaningRevision: 3 });
    expect(f.content.create).not.toHaveBeenCalled();
    expect(f.content.revise).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        authorId: 'synthetic:original-author',
        materialEditorIds: ['synthetic:prior-editor'],
        evidenceVersion: 3,
      }),
      expect.objectContaining({ meaningRevision: 3 }),
      expect.objectContaining({ actorId: 'synthetic-principal' }),
      'Synthetic reason',
      expect.anything(),
    );
  });
  it.each([
    'content',
    'admission',
    'evidence',
    'audit',
    'participation',
  ] as const)('fails closed without %s', async (key) => {
    const f = await admissionFixture();
    const deps = { ...f.deps };
    delete deps[key];
    expect(
      await new KnowledgeAdmission(deps).create(command(), f.resolved.context),
    ).toEqual({ status: 'unavailable' });
    expect(f.content.create).not.toHaveBeenCalled();
    expect(f.commits).not.toHaveBeenCalled();
  });
  it('denies before protected reads with absent scoped W', async () => {
    const f = await admissionFixture();
    f.data.grants = [];
    expect(await f.handler.create(command(), f.resolved.context)).toEqual({
      status: 'denied',
    });
    expect(f.content.prepare).not.toHaveBeenCalled();
  });
  it('denies forged execution contexts', async () => {
    const f = await admissionFixture();
    expect(
      await f.handler.create(command(), {} as TrustedExecutionContext),
    ).toEqual({ status: 'denied' });
    expect(f.content.prepare).not.toHaveBeenCalled();
  });
  it('rejects missing initial evidence before any write', async () => {
    const f = await admissionFixture();
    expect(
      await f.handler.create({ ...command(), origins: [] }, f.resolved.context),
    ).toEqual({ status: 'denied' });
    expect(f.content.create).not.toHaveBeenCalled();
    expect(f.admission.evaluate).not.toHaveBeenCalled();
  });
  it.each([
    undefined,
    false,
    null,
    'approved',
    [],
    { status: 'denied' },
    { status: 'inadequate' },
    { status: 'unevaluable' },
    { status: 'sufficient' },
  ])(
    'does not accept malformed/inadequate admission response %#',
    async (response) => {
      const f = await admissionFixture();
      f.admission.evaluate.mockResolvedValue(response as never);
      expect(await f.handler.create(command(), f.resolved.context)).toEqual({
        status: 'denied',
      });
      expect(f.content.create).not.toHaveBeenCalled();
      expect(f.commits).not.toHaveBeenCalled();
    },
  );
  it('rejects unevaluable admission errors without disclosing messages', async () => {
    const f = await admissionFixture();
    f.admission.evaluate.mockRejectedValue(new Error('private source details'));
    expect(await f.handler.create(command(), f.resolved.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.commits).not.toHaveBeenCalled();
  });
  it('rejects unsupported shared-Village revision without changing relationships', async () => {
    const f = await admissionFixture(true);
    f.content.prepare.mockResolvedValue({
      status: 'current',
      snapshot: { ...previous(), villages: [village, VillageId.from('other')] },
    });
    expect(
      await f.handler.reviseMaterialMeaning(
        { ...command(), claimId: claim, expectedRevision: 2 },
        f.resolved.context,
      ),
    ).toEqual({ status: 'unsupported' });
    expect(f.content.revise).not.toHaveBeenCalled();
  });
  it.each([1, 3, Number.MAX_SAFE_INTEGER])(
    'rejects stale/unallocatable revision %p',
    async (expectedRevision) => {
      const f = await admissionFixture(true);
      expect(
        await f.handler.reviseMaterialMeaning(
          { ...command(), claimId: claim, expectedRevision },
          f.resolved.context,
        ),
      ).toEqual({ status: 'conflict' });
      expect(f.content.revise).not.toHaveBeenCalled();
    },
  );
  it('treats atomic host CAS false as conflict with no retry or evidence append', async () => {
    const f = await admissionFixture(true);
    f.content.revise.mockResolvedValue(false);
    expect(
      await f.handler.reviseMaterialMeaning(
        { ...command(), claimId: claim, expectedRevision: 2 },
        f.resolved.context,
      ),
    ).toEqual({ status: 'conflict' });
    expect(f.content.revise).toHaveBeenCalledTimes(1);
    expect(f.evidence.attach).not.toHaveBeenCalled();
  });
  it.each(['content', 'evidence', 'audit'] as const)(
    'required %s failure prevents a commit/receipt',
    async (key) => {
      const f = await admissionFixture();
      if (key === 'content')
        f.content.create.mockRejectedValue(new Error('private'));
      if (key === 'evidence')
        f.evidence.attach.mockRejectedValue(new Error('private'));
      if (key === 'audit')
        f.audit.append.mockRejectedValue(new Error('private'));
      expect(await f.handler.create(command(), f.resolved.context)).toEqual({
        status: 'unavailable',
      });
      expect(f.commits).not.toHaveBeenCalled();
    },
  );
  it('does not commit a caught and poisoned participant error', async () => {
    const f = await admissionFixture();
    const handler = new KnowledgeAdmission({
      ...f.deps,
      audit: {
        append: async (_t, _r, _a, _reason, tx) => {
          try {
            throw new Error('synthetic failure');
          } catch {
            f.work.deny(tx);
          }
        },
      },
    });
    expect(
      await handler.create(command(), f.resolved.context),
    ).not.toMatchObject({ status: 'admitted' });
    expect(f.commits).not.toHaveBeenCalled();
  });
  it('rejects missing physical participation proof before protected storage access', async () => {
    const f = await admissionFixture();
    f.participation.verify.mockResolvedValue(false);
    expect(await f.handler.create(command(), f.resolved.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.content.prepare).not.toHaveBeenCalled();
  });
  it('rolls back when trusted admission changes at precommit', async () => {
    const f = await admissionFixture();
    f.audit.append.mockImplementation(async () => {
      f.admission.recheck.mockResolvedValue(false);
    });
    expect(await f.handler.create(command(), f.resolved.context)).toEqual({
      status: 'denied',
    });
    expect(f.commits).not.toHaveBeenCalled();
  });
  it('revoked authorization after writes cannot produce success', async () => {
    const f = await admissionFixture();
    f.audit.append.mockImplementation(async () => {
      f.data.grants = [];
    });
    expect(
      await f.handler.create(command(), f.resolved.context),
    ).not.toMatchObject({ status: 'admitted' });
    expect(f.commits).not.toHaveBeenCalled();
  });
  it.each([
    null,
    [],
    {},
    { ...command(), actorId: 'client' },
    { ...command(), important: false },
    { ...command(), role: 'Contributor' },
    { ...command(), reason: '' },
    { ...command(), statement: { text: 'forged' } },
    { ...command(), origins: [{ sourceId: { value: 'forged' } }] },
  ])('rejects invalid/authority-bearing intent %#', async (value) => {
    const f = await admissionFixture();
    expect(
      await f.handler.create(
        value as CreateKnowledgeCommand,
        f.resolved.context,
      ),
    ).toEqual({ status: 'invalid-intent' });
    expect(f.content.prepare).not.toHaveBeenCalled();
  });
  it('rejects accessors and throwing Proxies without executing getters', async () => {
    const f = await admissionFixture();
    const getter = jest.fn();
    const value = Object.defineProperty(command(), 'reason', { get: getter });
    expect(await f.handler.create(value, f.resolved.context)).toEqual({
      status: 'invalid-intent',
    });
    expect(getter).not.toHaveBeenCalled();
    expect(
      await f.handler.create(
        new Proxy(command(), {
          ownKeys() {
            throw new Error('private');
          },
        }),
        f.resolved.context,
      ),
    ).toEqual({ status: 'invalid-intent' });
  });
  it('snapshots Proxy command values exactly once', async () => {
    const f = await admissionFixture();
    let reads = 0;
    const input = new Proxy(command(), {
      getOwnPropertyDescriptor(target, key) {
        if (key === 'reason')
          return {
            configurable: true,
            enumerable: true,
            value: ++reads === 1 ? 'Captured synthetic reason' : '',
          };
        return Object.getOwnPropertyDescriptor(target, key);
      },
    });
    expect(await f.handler.create(input, f.resolved.context)).toMatchObject({
      status: 'admitted',
    });
    expect(reads).toBe(1);
  });
  it('rejects wrong returned claim and Village and invalid editor history', async () => {
    for (const snapshot of [
      { ...previous(), villages: [VillageId.from('other')] },
      {
        ...previous(),
        revision: {
          ...previous().revision,
          claimId: KnowledgeClaimId.from('other'),
        },
      },
      { ...previous(), materialEditorIds: [undefined] },
    ]) {
      const f = await admissionFixture(true);
      f.content.prepare.mockResolvedValue({
        status: 'current',
        snapshot,
      } as never);
      expect(
        await f.handler.reviseMaterialMeaning(
          { ...command(), claimId: claim, expectedRevision: 2 },
          f.resolved.context,
        ),
      ).not.toMatchObject({ status: 'admitted' });
      expect(f.content.revise).not.toHaveBeenCalled();
    }
  });
  it('does not mutate statement values supplied by callers', async () => {
    const f = await admissionFixture();
    const value = command();
    await f.handler.create(value, f.resolved.context);
    expect(KnowledgeStatement.isFactoryCreated(value.statement)).toBe(true);
  });
  it.each([-1, 0, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    'rejects invalid revision intent %p before authorization',
    async (expectedRevision) => {
      const f = await admissionFixture(true);
      expect(
        await f.handler.reviseMaterialMeaning(
          { ...command(), claimId: claim, expectedRevision },
          f.resolved.context,
        ),
      ).toEqual({ status: 'invalid-intent' });
      expect(f.content.prepare).not.toHaveBeenCalled();
    },
  );
  it('does not overflow the current safe-integer revision boundary', async () => {
    const f = await admissionFixture(true);
    f.content.prepare.mockResolvedValue({
      status: 'current',
      snapshot: {
        ...previous(),
        revision: KnowledgeRevision.create({
          claimId: claim,
          meaningRevision: Number.MAX_SAFE_INTEGER,
          statement: previous().revision.statement,
        }),
      },
    });
    expect(
      await f.handler.reviseMaterialMeaning(
        {
          ...command(),
          claimId: claim,
          expectedRevision: Number.MAX_SAFE_INTEGER,
        },
        f.resolved.context,
      ),
    ).toEqual({ status: 'conflict' });
    expect(f.content.revise).not.toHaveBeenCalled();
  });
  it('propagates one synthetic concurrent host CAS conflict without retry; not a database concurrency proof', async () => {
    const f = await admissionFixture(true);
    let appended = false;
    f.content.revise.mockImplementation(async () => {
      if (appended) return false;
      appended = true;
      return true;
    });
    const outcomes = await Promise.all([
      f.handler.reviseMaterialMeaning(
        { ...command(), claimId: claim, expectedRevision: 2 },
        f.resolved.context,
      ),
      f.handler.reviseMaterialMeaning(
        { ...command(), claimId: claim, expectedRevision: 2 },
        f.resolved.context,
      ),
    ]);
    expect(outcomes.filter((r) => r.status === 'admitted')).toHaveLength(1);
    expect(outcomes.filter((r) => r.status === 'conflict')).toHaveLength(1);
    expect(f.content.revise).toHaveBeenCalledTimes(2);
    expect(f.evidence.attach).toHaveBeenCalledTimes(1);
  });
});
