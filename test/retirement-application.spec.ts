import type { TrustedExecutionContext } from '../src/common/application/security-context';
import type {
  RetireKnowledgeIntent,
  RetirementDependencies,
} from '../src/modules/retirement/application';
import { RetireKnowledgeApplication } from '../src/modules/retirement/application';
import { retirementBlocksOrdinaryPublic } from '../src/modules/retirement/domain';
import { KnowledgeClaimId } from '../src/modules/knowledge/domain';
import { VillageId } from '../src/modules/village/domain';
import { authority, identityFixture } from './support/identity-fixture';

const village = () => VillageId.from('village::synthetic/one');
const claim = () => KnowledgeClaimId.from('knowledge::synthetic/one');
const intent = (): RetireKnowledgeIntent => ({
  villageId: village(),
  claimId: claim(),
  expectedMeaningRevision: 2,
  reason: 'Synthetic withdrawal with context preserved',
});

async function fixture(privileged = true) {
  const f = await identityFixture(privileged);
  const request = {
    operation: 'Retire Information' as const,
    permission: 'T_C' as const,
    informationType: 'Historical Knowledge' as const,
    scope: {
      kind: 'object' as const,
      villageId: village().value,
      objectType: 'knowledge-claim',
      objectId: claim().value,
    },
  };
  const approval = {
    approver: 'different-human-approver',
    executor: 'independent-grant-executor',
    recipient: 'synthetic-principal',
    evidence: 'synthetic-approval-evidence',
    delegation: 'synthetic-executor-delegation',
  };
  f.data.grants = [{ ...authority(request), approval }];
  const input = intent();
  const subject = {
    claimId: input.claimId,
    villageId: input.villageId,
    meaningRevision: 2,
    lifecycle: 'active' as 'active' | 'retired',
  };
  const targets = {
    loadLocked: jest.fn(async () => ({
      status: 'current' as const,
      target: { ...subject },
    })),
  };
  const writer = {
    markRetired: jest.fn(async () => {
      subject.lifecycle = 'retired';
    }),
  };
  const audit = { append: jest.fn(async () => undefined) };
  const participation = { verify: jest.fn(async () => true) };
  const deps = {
    authentication: f.auth,
    policy: f.policy,
    work: f.work,
    targets,
    writer,
    audit,
    participation,
  };
  return {
    ...f,
    input,
    subject,
    targets,
    writer,
    audit,
    participation,
    deps,
    app: new RetireKnowledgeApplication(deps),
  };
}

describe('Controlled Retirement application with synthetic T_C authority', () => {
  it('fails closed with ordinary production-shaped identity policy (PA-21)', async () => {
    const f = await fixture(false);
    expect(await f.app.execute(f.input, f.resolved.context)).toEqual({
      status: 'denied',
    });
    expect(f.targets.loadLocked).not.toHaveBeenCalled();
    expect(f.writer.markRetired).not.toHaveBeenCalled();
    expect(f.audit.append).not.toHaveBeenCalled();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('in explicit test privilege mode retires atomically with typed audit seam', async () => {
    const f = await fixture();
    const result = await f.app.execute(f.input, f.resolved.context);
    expect(result).toEqual({ status: 'retired', claimId: f.input.claimId });
    expect(Object.isFrozen(result)).toBe(true);
    expect(f.subject.lifecycle).toBe('retired');
    expect(f.writer.markRetired).toHaveBeenCalledTimes(1);
    expect(f.audit.append).toHaveBeenCalledTimes(1);
    expect(f.targets.loadLocked).toHaveBeenCalledTimes(3);
    expect(f.participation.verify).toHaveBeenCalledTimes(4);
    expect(f.commits).toHaveBeenCalledTimes(1);
    expect(
      jest.mocked(f.state.authorities).mock.invocationCallOrder[0],
    ).toBeLessThan(f.targets.loadLocked.mock.invocationCallOrder[0]);
    expect(f.writer.markRetired.mock.invocationCallOrder[0]).toBeLessThan(
      f.audit.append.mock.invocationCallOrder[0],
    );
  });

  it('rejects request without exact approved T_C, and never loads protected target', async () => {
    const f = await fixture();
    f.data.grants = [{ ...f.data.grants[0], approval: undefined }];
    expect(await f.app.execute(f.input, f.resolved.context)).toEqual({
      status: 'denied',
    });
    expect(f.targets.loadLocked).not.toHaveBeenCalled();
    expect(f.writer.markRetired).not.toHaveBeenCalled();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('rejects a forged identity before reading protected records', async () => {
    const f = await fixture();
    expect(await f.app.execute(f.input, {} as TrustedExecutionContext)).toEqual(
      {
        status: 'denied',
      },
    );
    expect(f.targets.loadLocked).not.toHaveBeenCalled();
  });

  it.each(['targets', 'writer', 'audit', 'participation'] as const)(
    'fails closed when %s is missing',
    async (key) => {
      const f = await fixture();
      const deps: RetirementDependencies = { ...f.deps };
      delete deps[key];
      const app = new RetireKnowledgeApplication(deps);
      expect(await app.execute(f.input, f.resolved.context)).toEqual({
        status: 'unavailable',
      });
      expect(f.commits).not.toHaveBeenCalled();
    },
  );

  it('denies stale revision without writing or deleting history', async () => {
    const f = await fixture();
    f.subject.meaningRevision = 3;
    expect(await f.app.execute(f.input, f.resolved.context)).toEqual({
      status: 'conflict',
    });
    expect(f.writer.markRetired).not.toHaveBeenCalled();
    expect(f.audit.append).not.toHaveBeenCalled();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('denies duplicate withdrawal of an already retired claim', async () => {
    const f = await fixture();
    f.subject.lifecycle = 'retired';
    expect(await f.app.execute(f.input, f.resolved.context)).toEqual({
      status: 'conflict',
    });
    expect(f.writer.markRetired).not.toHaveBeenCalled();
  });

  it('denies mismatched Village or claim associations', async () => {
    for (const field of ['villageId', 'claimId'] as const) {
      const f = await fixture();
      f.targets.loadLocked.mockImplementation(async () => ({
        status: 'current',
        target: {
          ...f.subject,
          [field]:
            field === 'villageId'
              ? VillageId.from('village::another')
              : KnowledgeClaimId.from('knowledge::another'),
        },
      }));
      expect(await f.app.execute(f.input, f.resolved.context)).toEqual({
        status: 'unavailable',
      });
      expect(f.writer.markRetired).not.toHaveBeenCalled();
      expect(f.commits).not.toHaveBeenCalled();
    }
  });

  it('denies if writer does not actually transition active -> retired', async () => {
    const f = await fixture();
    f.writer.markRetired.mockImplementation(async () => undefined);
    expect(await f.app.execute(f.input, f.resolved.context)).toEqual({
      status: 'conflict',
    });
    expect(f.audit.append).not.toHaveBeenCalled();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('rejects changes to meaning revision after writer but before audit', async () => {
    const f = await fixture();
    f.writer.markRetired.mockImplementation(async () => {
      f.subject.lifecycle = 'retired';
      f.subject.meaningRevision = 3;
    });
    expect(await f.app.execute(f.input, f.resolved.context)).toEqual({
      status: 'conflict',
    });
    expect(f.audit.append).not.toHaveBeenCalled();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('rolls back if the audit fails after staged withdrawal', async () => {
    const f = await fixture();
    f.audit.append.mockRejectedValue(
      new Error('private audit database detail'),
    );
    expect(await f.app.execute(f.input, f.resolved.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.writer.markRetired).toHaveBeenCalledTimes(1);
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('rolls back if the retired state reappears active before commit', async () => {
    const f = await fixture();
    f.audit.append.mockImplementation(async () => {
      f.subject.lifecycle = 'active';
    });
    expect(await f.app.execute(f.input, f.resolved.context)).toEqual({
      status: 'conflict',
    });
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('blocks protected retirement target reads without transaction participation', async () => {
    const f = await fixture();
    f.participation.verify.mockResolvedValue(false);
    expect(await f.app.execute(f.input, f.resolved.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.targets.loadLocked).not.toHaveBeenCalled();
    expect(f.writer.markRetired).not.toHaveBeenCalled();
    expect(f.audit.append).not.toHaveBeenCalled();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('rolls back staged retirement if participation is lost after Audit', async () => {
    const f = await fixture();
    f.audit.append.mockImplementation(async () => {
      f.participation.verify.mockResolvedValue(false);
    });
    expect(await f.app.execute(f.input, f.resolved.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.writer.markRetired).toHaveBeenCalledTimes(1);
    expect(f.audit.append).toHaveBeenCalledTimes(1);
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('rolls back if the target claim changes after mandatory Audit', async () => {
    const f = await fixture();
    f.audit.append.mockImplementation(async () => {
      f.targets.loadLocked.mockResolvedValue({
        status: 'current',
        target: {
          ...f.subject,
          claimId: KnowledgeClaimId.from('knowledge::synthetic/foreign'),
        },
      });
    });
    expect(await f.app.execute(f.input, f.resolved.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.writer.markRetired).toHaveBeenCalledTimes(1);
    expect(f.audit.append).toHaveBeenCalledTimes(1);
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('rolls back if T_C is revoked after the required audit', async () => {
    const f = await fixture();
    f.audit.append.mockImplementation(async () => {
      f.data.grants = [{ ...f.data.grants[0], revoked: true }];
    });
    expect(await f.app.execute(f.input, f.resolved.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('rolls back when approved grant expires before commit', async () => {
    const f = await fixture();
    f.audit.append.mockImplementation(async () => {
      f.data.grants = [{ ...f.data.grants[0], expiresAt: Date.now() - 1 }];
    });
    expect(await f.app.execute(f.input, f.resolved.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('rejects untrusted actor, approval and physical deletion options in request', async () => {
    const f = await fixture();
    for (const extra of [
      { actorId: 'synthetic-principal' },
      { approved: true },
      { grant: 'T_C' },
      { deletePermanently: true },
      { publicVisibility: 'public' },
    ]) {
      expect(
        await f.app.execute({ ...f.input, ...extra }, f.resolved.context),
      ).toEqual({ status: 'invalid-intent' });
    }
    expect(f.targets.loadLocked).not.toHaveBeenCalled();
  });

  it('rejects malformed or getter-driven request content', async () => {
    const f = await fixture();
    for (const bad of [
      { ...f.input, claimId: { value: f.input.claimId.value } },
      { ...f.input, villageId: 'village::synthetic/one' },
      { ...f.input, reason: '   ' },
      { ...f.input, expectedMeaningRevision: 0 },
      { ...f.input, expectedMeaningRevision: 2.5 },
    ]) {
      expect(
        await f.app.execute(bad as RetireKnowledgeIntent, f.resolved.context),
      ).toEqual({ status: 'invalid-intent' });
    }
    const getter = jest.fn(() => 'retire now');
    const forged = Object.defineProperty({ ...f.input }, 'reason', {
      get: getter,
    });
    expect(await f.app.execute(forged, f.resolved.context)).toEqual({
      status: 'invalid-intent',
    });
    expect(getter).not.toHaveBeenCalled();
  });

  it('blocks retired and unknown lifecycle from ordinary public consideration', () => {
    expect(retirementBlocksOrdinaryPublic('retired')).toBe(true);
    expect(retirementBlocksOrdinaryPublic('unknown')).toBe(true);
    expect(retirementBlocksOrdinaryPublic(undefined)).toBe(true);
    expect(retirementBlocksOrdinaryPublic('active')).toBe(false);
    // "active" does not itself authorize public release: U02 remains separate.
  });

  it.each(['missing', 'denied', 'unavailable'] as const)(
    'rejects %s target resolution without a retirement write',
    async (status) => {
      const f = await fixture();
      f.targets.loadLocked.mockResolvedValue(
        { status } as unknown as Awaited<
          ReturnType<typeof f.targets.loadLocked>
        >,
      );
      expect(await f.app.execute(f.input, f.resolved.context)).toEqual({
        status,
      });
      expect(f.writer.markRetired).not.toHaveBeenCalled();
      expect(f.audit.append).not.toHaveBeenCalled();
      expect(f.commits).not.toHaveBeenCalled();
    },
  );

  it.each([
    { meaningRevision: 0 },
    { lifecycle: 'unknown' },
    { claimId: { value: 'knowledge::synthetic/one' } },
  ])(
    'rejects malformed retirement target snapshots before writing: %p',
    async (bad) => {
      const f = await fixture();
      f.targets.loadLocked.mockResolvedValue({
        status: 'current',
        target: { ...f.subject, ...bad },
      } as unknown as Awaited<ReturnType<typeof f.targets.loadLocked>>);
      expect(await f.app.execute(f.input, f.resolved.context)).toEqual({
        status: 'unavailable',
      });
      expect(f.writer.markRetired).not.toHaveBeenCalled();
      expect(f.audit.append).not.toHaveBeenCalled();
      expect(f.commits).not.toHaveBeenCalled();
    },
  );

  it('refuses a failed mandatory retirement writer without Audit or commit', async () => {
    const f = await fixture();
    f.writer.markRetired.mockRejectedValue(
      new Error('private persistence fault'),
    );
    expect(await f.app.execute(f.input, f.resolved.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.audit.append).not.toHaveBeenCalled();
    expect(f.commits).not.toHaveBeenCalled();
  });
});
