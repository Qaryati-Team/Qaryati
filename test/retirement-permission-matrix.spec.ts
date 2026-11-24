import {
  OPERATIONS,
  matchingAuthority,
  permissionFor,
  type Permission,
  type PolicyRequest,
} from '../src/modules/identity/domain/authorization';
import { authority, identityFixture } from './support/identity-fixture';

const profiles = [
  'Consumer',
  'Contributor',
  'Verifier',
  'Access Maintainer',
] as const;

const matrix: readonly (readonly Permission[])[] = [
  ['R', 'R', 'R', 'R'],
  ['R', 'R', 'R', 'R'],
  ['R', 'R', 'R', 'R'],
  ['D', 'W', 'D', 'D'],
  ['D', 'W', 'D', 'D'],
  ['D', 'W', 'D', 'D'],
  ['D', 'W', 'D', 'D'],
  ['D', 'W', 'D', 'D'],
  ['D', 'D', 'V', 'D'],
  ['N', 'N', 'N', 'N'],
  ['D', 'T_C', 'D', 'D'],
  ['D', 'G', 'G', 'G'],
  ['D', 'D', 'D', 'S'],
  ['N', 'N', 'N', 'N'],
];

const retirementRequest = (): PolicyRequest => ({
  operation: 'Retire Information',
  permission: 'T_C',
  informationType: 'Historical Knowledge',
  scope: {
    kind: 'object',
    villageId: 'village::synthetic/one',
    objectType: 'knowledge-claim',
    objectId: 'knowledge::synthetic/one',
  },
});

const auditRequest = (): PolicyRequest => ({
  operation: 'Inspect Protected Audit Evidence',
  permission: 'G',
  informationType: 'Historical Knowledge',
  scope: {
    kind: 'evidence',
    villageId: 'village::synthetic/one',
    objectType: 'knowledge-claim',
    objectId: 'knowledge::synthetic/one',
    fields: ['action'],
  },
});

const approval = () => ({
  approver: 'synthetic::independent-human-approver',
  executor: 'synthetic::delegated-maintainer',
  recipient: 'synthetic-principal',
  evidence: 'synthetic::approval-record',
  delegation: 'synthetic::delegation-record',
});

function grant(request: PolicyRequest) {
  return {
    ...authority(request),
    responsibility: 'Contributor' as const,
    approval: approval(),
  };
}

describe('TEST-01 canonical 56-cell PM permission matrix (pure policy)', () => {
  const cells = OPERATIONS.flatMap((operation, row) =>
    profiles.map((profile, col) => ({
      caseId: `PM-${String(row + 1).padStart(2, '0')}-${['P', 'C', 'V', 'M'][col]}`,
      operation,
      profile,
      expected: matrix[row][col],
    })),
  );

  it('retains exactly fourteen operations and fifty-six synthetic matrix cases', () => {
    expect(OPERATIONS).toHaveLength(14);
    expect(cells).toHaveLength(56);
    expect(new Set(cells.map((c) => c.caseId)).size).toBe(56);
  });

  it.each(cells)(
    '$caseId: $profile / $operation -> $expected',
    ({ operation, profile, expected }) => {
      expect(permissionFor(operation, profile)).toBe(expected);
    },
  );
});

describe('TEST-01 privileged retirement and protected audit inspection', () => {
  it('rejects T_C even with synthetic approval in ordinary runtime mode', async () => {
    const f = await identityFixture();
    const request = retirementRequest();
    f.data.grants = [grant(request)];
    await expect(f.evaluate(request)).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('permits only exact separately approved synthetic T_C in explicit fixture mode', async () => {
    const f = await identityFixture(true);
    const request = retirementRequest();
    f.data.grants = [grant(request)];
    expect(await f.evaluate(request)).toEqual({ effect: 'allow' });
    expect(f.commits).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['missing approval', undefined],
    ['empty evidence', { ...approval(), evidence: '' }],
    ['self approval', { ...approval(), approver: 'synthetic-principal' }],
    ['approver executor collision', { ...approval(), approver: 'synthetic::delegated-maintainer' }],
    ['wrong recipient', { ...approval(), recipient: 'another-principal' }],
  ])('denies %s even with matching T_C grant', async (_label, value) => {
    const f = await identityFixture(true);
    const request = retirementRequest();
    f.data.grants = [{ ...grant(request), approval: value }];
    await expect(f.evaluate(request)).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it.each(['Verifier', 'Access Maintainer'] as const)(
    'does not inherit T_C from %s responsibility',
    async (responsibility) => {
      const f = await identityFixture(true);
      const request = retirementRequest();
      f.data.grants = [{ ...grant(request), responsibility }];
      await expect(f.evaluate(request)).rejects.toThrow();
      expect(f.commits).not.toHaveBeenCalled();
    },
  );

  it('does not allow another village or target via a matching grant', async () => {
    const f = await identityFixture(true);
    const request = retirementRequest();
    f.data.grants = [
      {
        ...grant(request),
        scope: {
          kind: 'object',
          villageId: 'village::synthetic/two',
          objectType: 'knowledge-claim',
          objectId: 'knowledge::synthetic/one',
        },
      },
    ];
    await expect(f.evaluate(request)).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('does not convert a valid audit G grant into retirement T_C', async () => {
    const f = await identityFixture(true);
    const request = retirementRequest();
    f.data.grants = [grant(auditRequest())];
    await expect(f.evaluate(request)).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('does not convert retirement T_C into protected G inspection', async () => {
    const f = await identityFixture(true);
    const request = auditRequest();
    f.data.grants = [grant(retirementRequest())];
    await expect(f.evaluate(request)).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('rejects G inspection without an independently recorded approval', async () => {
    const f = await identityFixture(true);
    const request = auditRequest();
    f.data.grants = [{ ...grant(request), approval: undefined }];
    await expect(f.evaluate(request)).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('rechecks revoked or expired T_C grants before committing', async () => {
    for (const revoked of [true, false]) {
      const f = await identityFixture(true);
      const request = retirementRequest();
      f.data.grants = [grant(request)];
      await expect(
        f.work.run(async (tx) => {
          expect(
            await f.policy.evaluate(request, {
              principal: f.resolved.principal,
              transaction: tx,
            }),
          ).toEqual({ effect: 'allow' });
          f.data.grants = revoked
            ? [{ ...f.data.grants[0], revoked: true }]
            : [{ ...f.data.grants[0], expiresAt: Date.now() - 1 }];
        }),
      ).rejects.toThrow();
      expect(f.commits).not.toHaveBeenCalled();
    }
  });

  it('enforces the pure responsibility/approval predicate, without issuing live grants', () => {
    const request = retirementRequest();
    const valid = grant(request);
    expect(
      matchingAuthority(
        request,
        valid,
        'synthetic-principal',
        Date.now(),
      ),
    ).toBe(true);
    expect(
      matchingAuthority(
        request,
        { ...valid, approval: undefined },
        'synthetic-principal',
        Date.now(),
      ),
    ).toBe(false);
  });
});
