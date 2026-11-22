import type {
  TrustedExecutionContext,
  TrustedPrincipal,
} from '../src/common/application/security-context';
import { KnowledgeAuthorization } from '../src/modules/knowledge/infrastructure/knowledge-authorization';
import { identityFixture, authority } from './support/identity-fixture';
import {
  claim,
  village,
  requestFor,
} from './support/knowledge-admission-database';
import { VillageId } from '../src/modules/village/domain';
import type { EffectiveAuthority } from '../src/modules/identity/domain/authorization';

describe('Actual Knowledge authorization adapter using existing Identity policy', () => {
  async function fixture(revising = false) {
    const f = await identityFixture();
    f.data.grants = [authority(requestFor(revising))];
    const adapter = new KnowledgeAuthorization(f.auth, f.policy, f.work);
    const actor = await adapter.resolve(f.resolved.context);
    if (!actor) throw new Error('fixture');
    return {
      ...f,
      adapter,
      actor,
      target: {
        action: revising ? ('material-revision' as const) : ('create' as const),
        villageId: village,
        claimId: claim,
      },
    };
  }
  it.each([false, true])(
    'permits only an exact existing W grant for revision=%p',
    async (revising) => {
      const f = await fixture(revising);
      expect(
        await f.work.run((tx) => f.adapter.authorize(f.target, f.actor, tx)),
      ).toBe(true);
      expect(f.commits).toHaveBeenCalledTimes(1);
    },
  );
  it('rejects a forged execution context and actor identity substitution', async () => {
    const f = await fixture();
    expect(
      await f.adapter.resolve({} as TrustedExecutionContext),
    ).toBeUndefined();
    for (const actor of [
      { ...f.actor, actorId: 'other' },
      { ...f.actor, principal: {} as TrustedPrincipal },
    ])
      await expect(
        f.work.run((tx) => f.adapter.authorize(f.target, actor, tx)),
      ).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
  });
  it('does not inherit exact claim revision authority from Village creation W', async () => {
    const f = await fixture(true);
    f.data.grants = [authority(requestFor(false))];
    await expect(
      f.work.run((tx) => f.adapter.authorize(f.target, f.actor, tx)),
    ).rejects.toThrow();
  });
  it('does not infer Village-scoped creation W from object-scoped revision W', async () => {
    const f = await fixture();
    f.data.grants = [authority(requestFor(true))];
    await expect(
      f.work.run((tx) => f.adapter.authorize(f.target, f.actor, tx)),
    ).rejects.toThrow();
  });
  it.each([
    'scope',
    'type',
    'operation',
    'permission',
    'responsibility',
    'principal',
    'duplicate',
    'missing',
  ] as const)('denies mismatched %s', async (mismatch) => {
    const f = await fixture(true);
    let grant = authority(requestFor(true));
    if (mismatch === 'scope')
      grant = {
        ...grant,
        scope: {
          kind: 'object',
          villageId: village.value,
          objectType: 'knowledge-claim',
          objectId: 'other',
        },
      };
    if (mismatch === 'type')
      grant = { ...grant, informationType: 'Source Attribution' };
    if (mismatch === 'operation')
      grant = { ...grant, operation: 'Maintain Source Attribution' };
    if (mismatch === 'permission') grant = { ...grant, permission: 'V' };
    if (mismatch === 'responsibility')
      grant = { ...grant, responsibility: 'Verifier' };
    if (mismatch === 'principal') grant = { ...grant, principalId: 'other' };
    f.data.grants =
      mismatch === 'duplicate'
        ? [grant, { ...grant, id: 'second' }]
        : mismatch === 'missing'
          ? []
          : [grant];
    await expect(
      f.work.run((tx) => f.adapter.authorize(f.target, f.actor, tx)),
    ).rejects.toThrow();
  });
  it('denies cross-Village creation without broadening policy matching', async () => {
    const f = await fixture();
    await expect(
      f.work.run((tx) =>
        f.adapter.authorize(
          { ...f.target, villageId: VillageId.from('other') },
          f.actor,
          tx,
        ),
      ),
    ).rejects.toThrow();
  });
  it.each(['grant', 'session', 'expiry'] as const)(
    'checks %s again at physical commit boundary',
    async (failure) => {
      const f = await fixture();
      await expect(
        f.work.run(async (tx) => {
          expect(await f.adapter.authorize(f.target, f.actor, tx)).toBe(true);
          if (failure === 'grant') f.data.grants = [];
          if (failure === 'session') f.disable();
          if (failure === 'expiry') f.data.now = Date.now() + 120000;
        }),
      ).rejects.toThrow();
      expect(f.commits).not.toHaveBeenCalled();
    },
  );
  it('does not accept grants through target properties or empty scope', async () => {
    const f = await fixture();
    f.data.grants = [] as EffectiveAuthority[];
    const target = { ...f.target, approved: true };
    await expect(
      f.work.run((tx) => f.adapter.authorize(target, f.actor, tx)),
    ).rejects.toThrow();
  });
});
