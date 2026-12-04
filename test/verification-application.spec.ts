import type { TrustedExecutionContext } from '../src/common/application/security-context';
import { AssessKnowledgeApplication } from '../src/modules/verification/application';
import type {
  VerificationApplicationDependencies,
  AssessKnowledgeIntent,
} from '../src/modules/verification/application';
import { KnowledgeClaimId } from '../src/modules/knowledge/domain';
import { VillageId } from '../src/modules/village/domain';
import { authority, identityFixture } from './support/identity-fixture';

const village = () => VillageId.from('village::synthetic/one');
const claim = () => KnowledgeClaimId.from('knowledge::synthetic/one');
const intent = (): AssessKnowledgeIntent => ({
  villageId: village(),
  claimId: claim(),
  expectedMeaningRevision: 2,
  expectedEvidenceVersion: 3,
  reason: 'Synthetic evidence assessment',
});

async function fixture() {
  const f = await identityFixture();
  const input = intent();
  const request = {
    operation: 'Verify Information' as const,
    permission: 'V' as const,
    informationType: 'Historical Knowledge' as const,
    scope: {
      kind: 'object' as const,
      villageId: input.villageId.value,
      objectType: 'knowledge-claim',
      objectId: input.claimId.value,
    },
  };
  f.data.grants = [{ ...authority(request), responsibility: 'Verifier' }];
  f.data.editors = ['principal::original-author', 'principal::material-editor'];
  const target = {
    claimId: input.claimId,
    meaningRevision: 2,
    evidenceVersion: 3,
    authorPrincipalId: 'principal::original-author',
    materialEditorPrincipalIds: ['principal::material-editor'],
  };
  const targets = {
    loadLocked: jest.fn().mockResolvedValue({
      status: 'current',
      villageId: input.villageId,
      target,
    }),
  };
  const evidence = {
    evaluate: jest.fn().mockResolvedValue({
      status: 'sufficient',
      review: Object.freeze({}),
    }),
    recheck: jest.fn().mockResolvedValue(true),
  };
  const writer = {
    append: jest.fn().mockResolvedValue({
      assessmentId: '123e4567-e89b-42d3-a456-426614174000',
    }),
  };
  const audit = { append: jest.fn().mockResolvedValue(undefined) };
  const participation = { verify: jest.fn().mockResolvedValue(true) };
  const deps: VerificationApplicationDependencies = {
    authentication: f.auth,
    policy: f.policy,
    work: f.work,
    targets,
    evidence,
    writer,
    audit,
    participation,
  };
  const app = new AssessKnowledgeApplication(deps);
  return {
    ...f,
    input,
    target,
    targets,
    evidence,
    writer,
    audit,
    participation,
    deps,
    app,
  };
}

describe('VER-01 scoped assessment application contract (synthetic adapters)', () => {
  it('commits only after trusted authorization, exact evidence, write and audit', async () => {
    const f = await fixture();
    const result = await f.app.assess(f.input, f.resolved.context);
    expect(result).toMatchObject({
      status: 'assessed',
      meaningRevision: 2,
      assessedEvidenceVersion: 3,
    });
    expect(Object.isFrozen(result)).toBe(true);
    expect(result).not.toHaveProperty('published');
    expect(f.writer.append).toHaveBeenCalledTimes(1);
    expect(f.audit.append).toHaveBeenCalledTimes(1);
    expect(f.audit.append.mock.calls[0][0]).toEqual({
      assessmentId: '123e4567-e89b-42d3-a456-426614174000',
    });
    expect(f.targets.loadLocked).toHaveBeenCalledTimes(3);
    expect(f.evidence.recheck).toHaveBeenCalledTimes(2);
    expect(f.commits).toHaveBeenCalledTimes(1);
    expect(f.state.authorities).toHaveBeenCalledTimes(2);
    expect(f.state.materialEditors).toHaveBeenCalledTimes(2);
    expect(
      jest.mocked(f.state.authorities).mock.invocationCallOrder[0],
    ).toBeLessThan(f.targets.loadLocked.mock.invocationCallOrder[0]);
  });

  it('fails closed if the writer does not return a real persisted ID', async () => {
    const f = await fixture();
    f.writer.append.mockResolvedValue(undefined);
    expect(await f.app.assess(f.input, f.resolved.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.audit.append).not.toHaveBeenCalled();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('denies missing V scope before protected evidence/target reads', async () => {
    const f = await fixture();
    f.data.grants = [];
    expect(await f.app.assess(f.input, f.resolved.context)).toEqual({
      status: 'denied',
    });
    expect(f.targets.loadLocked).not.toHaveBeenCalled();
    expect(f.evidence.evaluate).not.toHaveBeenCalled();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('rejects forged session contexts without access to protected records', async () => {
    const f = await fixture();
    expect(await f.app.assess(f.input, {} as TrustedExecutionContext)).toEqual({
      status: 'denied',
    });
    expect(f.targets.loadLocked).not.toHaveBeenCalled();
  });

  it('rejects same-principal authors and material editors, even with V grant', async () => {
    for (const type of ['author', 'material-editor'] as const) {
      const f = await fixture();
      f.data.editors = ['principal::author'];
      f.targets.loadLocked.mockResolvedValue({
        status: 'current',
        villageId: f.input.villageId,
        target: {
          ...f.target,
          authorPrincipalId:
            type === 'author' ? 'synthetic-principal' : 'principal::author',
          materialEditorPrincipalIds:
            type === 'material-editor' ? ['synthetic-principal'] : [],
        },
      });
      expect(await f.app.assess(f.input, f.resolved.context)).toEqual({
        status: 'denied',
      });
      expect(f.writer.append).not.toHaveBeenCalled();
      expect(f.commits).not.toHaveBeenCalled();
    }
  });

  it.each([
    ['meaning', 1, 3],
    ['evidence', 2, 4],
  ])(
    'rejects stale %s snapshot without a write',
    async (_, meaningRevision, evidenceVersion) => {
      const f = await fixture();
      f.targets.loadLocked.mockResolvedValue({
        status: 'current',
        villageId: f.input.villageId,
        target: { ...f.target, meaningRevision, evidenceVersion },
      });
      expect(await f.app.assess(f.input, f.resolved.context)).toEqual({
        status: 'conflict',
      });
      expect(f.writer.append).not.toHaveBeenCalled();
      expect(f.commits).not.toHaveBeenCalled();
    },
  );

  it('rejects unsupported evidence decisions without a write', async () => {
    const f = await fixture();
    f.evidence.evaluate.mockResolvedValue({ status: 'insufficient' });
    expect(await f.app.assess(f.input, f.resolved.context)).toEqual({
      status: 'denied',
    });
    expect(f.writer.append).not.toHaveBeenCalled();
  });

  it.each(['targets', 'evidence', 'writer', 'audit', 'participation'] as const)(
    'fails closed if required %s adapter is absent',
    async (adapter) => {
      const f = await fixture();
      const deps = { ...f.deps };
      delete deps[adapter];
      const app = new AssessKnowledgeApplication(deps);
      expect(await app.assess(f.input, f.resolved.context)).toEqual({
        status: 'unavailable',
      });
      expect(f.writer.append).not.toHaveBeenCalled();
      expect(f.commits).not.toHaveBeenCalled();
    },
  );

  it('rejects wrong claim/village associations', async () => {
    const f = await fixture();
    f.targets.loadLocked.mockResolvedValue({
      status: 'current',
      villageId: VillageId.from('village::other'),
      target: f.target,
    });
    expect(await f.app.assess(f.input, f.resolved.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.writer.append).not.toHaveBeenCalled();
  });

  it('rejects new material editor discovered before commit, rolling back writes', async () => {
    const f = await fixture();
    f.writer.append.mockImplementation(async () => {
      f.targets.loadLocked.mockResolvedValue({
        status: 'current',
        villageId: f.input.villageId,
        target: {
          ...f.target,
          materialEditorPrincipalIds: [
            ...f.target.materialEditorPrincipalIds,
            'synthetic-principal',
          ],
        },
      });
      return { assessmentId: '123e4567-e89b-42d3-a456-426614174000' };
    });
    expect(await f.app.assess(f.input, f.resolved.context)).toEqual({
      status: 'conflict',
    });
    expect(f.writer.append).toHaveBeenCalledTimes(1);
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('rejects evidence head change between append and commit', async () => {
    const f = await fixture();
    f.writer.append.mockImplementation(async () => {
      f.targets.loadLocked.mockResolvedValue({
        status: 'current',
        villageId: f.input.villageId,
        target: { ...f.target, evidenceVersion: 4 },
      });
      return { assessmentId: '123e4567-e89b-42d3-a456-426614174000' };
    });
    expect(await f.app.assess(f.input, f.resolved.context)).toEqual({
      status: 'conflict',
    });
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('does not read protected targets if transaction participation is missing', async () => {
    const f = await fixture();
    f.participation.verify.mockResolvedValue(false);
    expect(await f.app.assess(f.input, f.resolved.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.targets.loadLocked).not.toHaveBeenCalled();
    expect(f.evidence.evaluate).not.toHaveBeenCalled();
    expect(f.writer.append).not.toHaveBeenCalled();
    expect(f.audit.append).not.toHaveBeenCalled();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('rolls back assessment and Audit if participation is lost after append', async () => {
    const f = await fixture();
    f.audit.append.mockImplementation(async () => {
      f.participation.verify.mockResolvedValue(false);
    });
    expect(await f.app.assess(f.input, f.resolved.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.writer.append).toHaveBeenCalledTimes(1);
    expect(f.audit.append).toHaveBeenCalledTimes(1);
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('rejects a substituted claim on final target recheck after append', async () => {
    const f = await fixture();
    f.writer.append.mockImplementation(async () => {
      f.targets.loadLocked.mockResolvedValue({
        status: 'current',
        villageId: f.input.villageId,
        target: {
          ...f.target,
          claimId: KnowledgeClaimId.from('knowledge::synthetic/foreign'),
        },
      });
      return { assessmentId: '123e4567-e89b-42d3-a456-426614174000' };
    });
    expect(await f.app.assess(f.input, f.resolved.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.writer.append).toHaveBeenCalledTimes(1);
    expect(f.audit.append).toHaveBeenCalledTimes(1);
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('rejects a revoked V grant at precommit even after audit append', async () => {
    const f = await fixture();
    f.audit.append.mockImplementation(async () => {
      f.data.grants = [{ ...f.data.grants[0], revoked: true }];
    });
    expect(await f.app.assess(f.input, f.resolved.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.commits).not.toHaveBeenCalled();
  });

  it.each(['writer', 'audit'] as const)(
    'rolls back mandatory %s failure and never reports success',
    async (failed) => {
      const f = await fixture();
      f[failed].append.mockRejectedValue(new Error('private internal SQL'));
      expect(await f.app.assess(f.input, f.resolved.context)).toEqual({
        status: 'unavailable',
      });
      expect(f.commits).not.toHaveBeenCalled();
    },
  );

  it('rejects untrusted client actor, role and adequacy fields before policy', async () => {
    const f = await fixture();
    for (const additional of [
      { actorId: 'synthetic-principal' },
      { scopedAuthority: 'allow' },
      { evidenceAdequacy: 'sufficient' },
      { published: true },
    ]) {
      expect(
        await f.app.assess({ ...f.input, ...additional }, f.resolved.context),
      ).toEqual({ status: 'invalid-intent' });
    }
    expect(f.targets.loadLocked).not.toHaveBeenCalled();
  });

  it('refuses forged, malformed and accessor-driven input', async () => {
    const f = await fixture();
    for (const malformed of [
      { ...f.input, claimId: { value: f.input.claimId.value } },
      { ...f.input, reason: ' ' },
      { ...f.input, expectedEvidenceVersion: -1 },
      { ...f.input, expectedMeaningRevision: 0 },
    ]) {
      expect(
        await f.app.assess(
          malformed as AssessKnowledgeIntent,
          f.resolved.context,
        ),
      ).toEqual({ status: 'invalid-intent' });
    }
    const getter = jest.fn(() => f.input.reason);
    const forged = Object.defineProperty({ ...f.input }, 'reason', {
      get: getter,
    });
    expect(await f.app.assess(forged, f.resolved.context)).toEqual({
      status: 'invalid-intent',
    });
    expect(getter).not.toHaveBeenCalled();
  });

  it.each([
    { meaningRevision: Number.NaN },
    { evidenceVersion: -1 },
    { authorPrincipalId: '' },
    { materialEditorPrincipalIds: [''] },
    { materialEditorPrincipalIds: 'synthetic-principal' },
  ])(
    'rejects malformed trusted target snapshots before persisted writes: %p',
    async (bad) => {
      const f = await fixture();
      f.targets.loadLocked.mockResolvedValue({
        status: 'current',
        villageId: f.input.villageId,
        target: { ...f.target, ...bad },
      } as unknown as Awaited<ReturnType<typeof f.targets.loadLocked>>);
      expect(await f.app.assess(f.input, f.resolved.context)).toEqual({
        status: 'unavailable',
      });
      expect(f.writer.append).not.toHaveBeenCalled();
      expect(f.audit.append).not.toHaveBeenCalled();
      expect(f.commits).not.toHaveBeenCalled();
    },
  );

  it('rolls back after mandatory Audit if the original evidence decision is revoked', async () => {
    const f = await fixture();
    f.audit.append.mockImplementation(async () => {
      f.evidence.recheck.mockResolvedValue(false);
    });
    expect(await f.app.assess(f.input, f.resolved.context)).toEqual({
      status: 'denied',
    });
    expect(f.writer.append).toHaveBeenCalledTimes(1);
    expect(f.audit.append).toHaveBeenCalledTimes(1);
    expect(f.commits).not.toHaveBeenCalled();
  });
});
