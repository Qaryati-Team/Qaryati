import type { TrustedPrincipal } from '../src/common/application/security-context';
import type {
  EffectiveAuthority,
  PolicyRequest,
} from '../src/modules/identity/domain/authorization';
import { authority, identityFixture } from './support/identity-fixture';

const request: PolicyRequest = {
  operation: 'Maintain Source Attribution',
  permission: 'W',
  informationType: 'Source Attribution',
  scope: {
    kind: 'object',
    objectType: 'population-observation',
    objectId: 'original-observation',
    villageId: 'original-village',
  },
};

describe('Original reservation grant policy', () => {
  const original = () => authority(request);

  it('holds the original exact grant through final authorization', async () => {
    const f = await identityFixture();
    const selected = original();
    f.data.grants = [selected];
    await expect(
      f.work.run((transaction) =>
        f.policy.evaluateOriginalGrant(
          request,
          { principal: f.resolved.principal, transaction },
          selected.id,
        ),
      ),
    ).resolves.toEqual({ effect: 'allow' });
    expect(f.state.authorities).toHaveBeenCalledTimes(2);
  });

  const rejected: [string, () => EffectiveAuthority[]][] = [
    ['missing', () => []],
    ['replacement', () => [{ ...original(), id: 'alternative-grant' }]],
    [
      'ambiguous',
      () => [original(), { ...original(), id: 'alternative-grant' }],
    ],
    ['expired', () => [{ ...original(), expiresAt: Date.now() - 10 }]],
    ['revoked', () => [{ ...original(), revoked: true }]],
    ['malformed', () => [{ ...original(), id: '' }]],
    [
      'wrong Village',
      () => [
        {
          ...original(),
          scope: {
            ...request.scope,
            villageId: 'other',
          } as PolicyRequest['scope'],
        },
      ],
    ],
    [
      'wrong observation',
      () => [
        {
          ...original(),
          scope: {
            ...request.scope,
            objectId: 'other',
          } as PolicyRequest['scope'],
        },
      ],
    ],
    [
      'Village-wide Source W',
      () => [
        {
          ...original(),
          scope: { kind: 'village', villageId: 'original-village' },
        },
      ],
    ],
    ['wrong principal', () => [{ ...original(), principalId: 'other' }]],
    [
      'Population W only',
      () => [
        authority({
          operation: 'Add / Correct Population',
          permission: 'W',
          informationType: 'Population Information',
          scope: { kind: 'village', villageId: 'original-village' },
        }),
      ],
    ],
  ];
  it.each(rejected)(
    'poisons required evaluation with a %s grant',
    async (_name, grants) => {
      const f = await identityFixture();
      f.data.grants = grants();
      await expect(
        f.work.run(async (transaction) => {
          await expect(
            f.policy.evaluateOriginalGrant(
              request,
              { principal: f.resolved.principal, transaction },
              original().id,
            ),
          ).resolves.toEqual({ effect: 'deny' });
        }),
      ).rejects.toThrow('Authorization denied.');
      expect(f.commits).not.toHaveBeenCalled();
    },
  );

  it('rejects a forged principal and an empty expected grant ID', async () => {
    const f = await identityFixture();
    f.data.grants = [original()];
    const forged = Object.freeze({}) as TrustedPrincipal;
    await expect(
      f.work.run((transaction) =>
        f.policy.evaluateOriginalGrant(
          request,
          { principal: forged, transaction },
          original().id,
        ),
      ),
    ).rejects.toThrow('Authorization denied.');
    await expect(
      f.work.run((transaction) =>
        f.policy.evaluateOriginalGrant(
          request,
          { principal: f.resolved.principal, transaction },
          '',
        ),
      ),
    ).rejects.toThrow('Authorization denied.');
  });

  it.each(['replacement', 'expiry'] as const)(
    'rejects final %s after initial authorization',
    async (mode) => {
      const f = await identityFixture();
      const selected = original();
      f.data.grants = [selected];
      await expect(
        f.work.run(async (transaction) => {
          await expect(
            f.policy.evaluateOriginalGrant(
              request,
              { principal: f.resolved.principal, transaction },
              selected.id,
            ),
          ).resolves.toEqual({ effect: 'allow' });
          f.data.grants =
            mode === 'replacement'
              ? [{ ...selected, id: 'replacement' }]
              : [selected];
          if (mode === 'expiry') f.data.now = selected.expiresAt;
        }),
      ).rejects.toThrow('Authorization denied.');
      expect(f.commits).not.toHaveBeenCalled();
    },
  );
});
