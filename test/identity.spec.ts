import { readFileSync } from 'node:fs';
import type {
  TransactionContext,
  TrustedExecutionContext,
  TrustedPrincipal,
} from '../src/common/application/security-context';
import {
  SessionIssuer,
  tokenDigest,
} from '../src/modules/identity/application/authentication';
import { PopulationAdmissionPolicy } from '../src/modules/identity/application/population-admission-policy';
import {
  PublicEligibility,
  PublicQuery,
  requirePublicPlan,
  UnclassifiedFields,
} from '../src/modules/identity/application/public-eligibility';
import {
  EffectiveAuthority,
  InformationType,
  Operation,
  Permission,
  permissionFor,
  PolicyRequest,
  Responsibility,
} from '../src/modules/identity/domain/authorization';
import { Principal } from '../src/modules/identity/domain/principal';
import { VillageId } from '../src/modules/village/domain';
import {
  authority,
  CREATE_REQUEST,
  identityFixture,
} from './support/identity-fixture';

describe('Identity provenance and sessions (D13 / AUTH-01–03)', () => {
  it('stores a digest only, generates unique 256-bit credentials and disables issuance by default', async () => {
    const f = await identityFixture();
    const next = await new SessionIssuer(f.store, () => true).issue(
      'synthetic-principal',
      60000,
    );
    expect(next.token).toMatch(/^qar_[\w-]{43}$/);
    expect(next.token).not.toBe(f.issued.token);
    expect(f.store.insertSession).toHaveBeenCalledWith(
      expect.objectContaining({ digest: tokenDigest(next.token) }),
    );
    expect(JSON.stringify([...f.sessions.values()])).not.toContain(next.token);
    await expect(new SessionIssuer(f.store).issue('p', 1000)).rejects.toThrow(
      'disabled',
    );
    for (const ttl of [0, -1, NaN, Infinity, 1.5])
      await expect(
        new SessionIssuer(f.store, () => true).issue('p', ttl),
      ).rejects.toThrow();
  });
  it.each([
    undefined,
    '',
    'Bearer',
    'Bearer fake',
    'Basic qar_foo',
    ['Bearer fake'],
    'Bearer qar_' + 'a'.repeat(44),
  ])('denies malformed authorization %p', async (header) => {
    const f = await identityFixture();
    expect((await f.auth.authenticate(header)).status).toBe(
      'not-authenticated',
    );
  });
  it('rejects forged contexts/principals and never serializes actor or token data', async () => {
    const f = await identityFixture();
    expect(
      await f.auth.resolve({
        actorId: 'admin',
      } as unknown as TrustedExecutionContext),
    ).toEqual({ status: 'not-authenticated' });
    expect(f.auth.identity({} as TrustedPrincipal)).toBeUndefined();
    expect(JSON.stringify(f.resolved)).toBe(
      '{"status":"authenticated","context":{},"principal":{}}',
    );
    expect((await f.auth.resolve(f.resolved.context)).status).toBe('resolved');
  });
  it.each(['revoked', 'expired', 'disabled'])(
    'rejects replay and existing trusted context when %s',
    async (mode) => {
      const f = await identityFixture();
      if (mode === 'revoked') await f.store.revokeSession(f.issued.sessionId);
      if (mode === 'expired')
        for (const s of f.sessions.values()) s.expiresAt = new Date(0);
      if (mode === 'disabled') f.disable();
      expect(
        (await f.auth.authenticate(`Bearer ${f.issued.token}`)).status,
      ).toBe('not-authenticated');
      expect((await f.auth.resolve(f.resolved.context)).status).toBe(
        'not-authenticated',
      );
    },
  );
  it('sanitizes unavailable identity storage', async () => {
    const f = await identityFixture();
    jest
      .mocked(f.store.findActive)
      .mockRejectedValue(new Error('private SQL credentials'));
    expect(await f.auth.authenticate(`Bearer ${f.issued.token}`)).toEqual({
      status: 'unavailable',
    });
    expect(await f.auth.resolve(f.resolved.context)).toEqual({
      status: 'unavailable',
    });
  });
  it('validates and freezes principal account state separately from trusted identity', () => {
    expect(Object.isFrozen(Principal.from('p', 'human', false))).toBe(true);
    expect(() => Principal.from('', 'human', false)).toThrow();
    expect(() => Principal.from('p', 'admin' as 'human', false)).toThrow();
  });
});

describe('D09 exact policy and commit-critical participation', () => {
  it('rejects same-village wrong objects, missing evidence fields and unevaluable extra scope constraints', async () => {
    const f = await identityFixture(true);
    const base: PolicyRequest = {
      operation: 'Inspect Protected Audit Evidence',
      permission: 'G',
      informationType: 'Village Information',
      scope: {
        kind: 'evidence',
        villageId: 'v',
        objectType: 'audit',
        objectId: 'a',
        fields: ['reason'],
      },
    };
    const approval = {
      approver: 'approver',
      executor: 'executor',
      recipient: 'synthetic-principal',
      evidence: 'synthetic',
      delegation: 'bounded',
    };
    for (const scope of [
      { ...base.scope, objectId: 'other' },
      { ...base.scope, fields: [] },
      { ...base.scope, fields: ['private-contact'] },
      { ...base.scope, unimplementedConstraint: true },
    ]) {
      f.data.grants = [
        { ...authority(base), scope, approval } as EffectiveAuthority,
      ];
      await expect(f.evaluate(base)).rejects.toThrow();
    }
  });
  it('keeps privileged operations disabled by default and rejects self-approved synthetic grants', async () => {
    const req: PolicyRequest = {
      operation: 'Retire Information',
      permission: 'T_C',
      informationType: 'Village Information',
      scope: {
        kind: 'object',
        villageId: 'v',
        objectType: 'village',
        objectId: 'v',
      },
    };
    const f = await identityFixture();
    f.data.grants = [
      {
        ...authority(req),
        approval: {
          approver: 'approver',
          executor: 'executor',
          recipient: 'synthetic-principal',
          evidence: 'fixture',
          delegation: 'bounded',
        },
      },
    ];
    await expect(f.evaluate(req)).rejects.toThrow();
    const synthetic = await identityFixture(true);
    synthetic.data.grants = [
      {
        ...f.data.grants[0],
        approval: {
          ...f.data.grants[0].approval!,
          approver: 'synthetic-principal',
        },
      },
    ];
    await expect(synthetic.evaluate(req)).rejects.toThrow();
  });
  it('does not commit when a mandatory dependency fails or returns no decision state', async () => {
    const f = await identityFixture();
    jest
      .mocked(f.state.authorities)
      .mockRejectedValue(new Error('unavailable'));
    await expect(f.evaluate()).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
  });
  it('allows exact creation authority and revalidates at commit', async () => {
    const f = await identityFixture();
    expect(await f.evaluate()).toEqual({ effect: 'allow' });
    expect(f.state.authorities).toHaveBeenCalledTimes(2);
    expect(f.commits).toHaveBeenCalledTimes(1);
  });
  it('rejects late registration even when a commit check catches the error', async () => {
    const f = await identityFixture();
    const lateCheck = jest.fn();
    await expect(
      f.work.run(async (transaction) => {
        f.work.register(transaction, async () => {
          expect(() => f.work.register(transaction, lateCheck)).toThrow(
            'Authorization denied',
          );
        });
      }),
    ).rejects.toThrow('Authorization denied');
    expect(lateCheck).not.toHaveBeenCalled();
    expect(f.commits).not.toHaveBeenCalled();
  });
  it.each([
    'missing',
    'role-only',
    'expired',
    'revoked',
    'future',
    'operation',
    'type',
    'scope',
    'ambiguous',
    'malformed',
    'invalid-role',
  ])('denies %s authority without a commit', async (mode) => {
    const f = await identityFixture();
    const g = authority();
    switch (mode) {
      case 'missing':
      case 'role-only':
        f.data.grants = [];
        break;
      case 'expired':
        f.data.grants = [{ ...g, expiresAt: Date.now() - 1 }];
        break;
      case 'revoked':
        f.data.grants = [{ ...g, revoked: true }];
        break;
      case 'future':
        f.data.grants = [{ ...g, validFrom: Date.now() + 10000 }];
        break;
      case 'operation':
        f.data.grants = [
          { ...g, operation: 'Edit Village / Geography / Economy' },
        ];
        break;
      case 'type':
        f.data.grants = [{ ...g, informationType: 'Population Information' }];
        break;
      case 'scope':
        f.data.grants = [
          { ...g, scope: { kind: 'creation', authorityScope: 'foreign' } },
        ];
        break;
      case 'ambiguous':
        f.data.grants = [g, { ...g, id: 'second' }];
        break;
      case 'malformed':
        f.data.grants = [{ ...g, expiresAt: NaN }];
        break;
      case 'invalid-role':
        f.data.grants = [{ ...g, responsibility: 'admin' as Responsibility }];
        break;
    }
    await expect(f.evaluate()).rejects.toThrow('Authorization denied');
    expect(f.commits).not.toHaveBeenCalled();
  });
  it.each(['village', 'object', 'evidence'])(
    'does not infer %s scope from adjacent or wrong-village authority',
    async (kind) => {
      const f = await identityFixture();
      const scope =
        kind === 'village'
          ? { kind: 'village' as const, villageId: 'v1' }
          : kind === 'object'
            ? {
                kind: 'object' as const,
                villageId: 'v1',
                objectType: 'population',
                objectId: 'o1',
              }
            : {
                kind: kind as 'object' | 'evidence',
                villageId: 'v1',
                objectType: 'population',
                objectId: 'o1',
                fields: ['reason'],
              };
      const request: PolicyRequest = {
        operation:
          kind === 'evidence'
            ? 'Inspect Protected Audit Evidence'
            : 'Add / Correct Population',
        permission: kind === 'evidence' ? 'G' : 'W',
        informationType: 'Population Information',
        scope,
      };
      f.data.grants = [
        { ...authority(request), scope: { ...scope, villageId: 'v2' } },
      ];
      await expect(f.evaluate(request)).rejects.toThrow();
    },
  );
  it.each(['revoked', 'expired', 'session', 'disabled', 'unavailable'])(
    'rolls back when %s changes after allow, even when the callback returns normally',
    async (mode) => {
      const f = await identityFixture();
      await expect(
        f.work.run(async (transaction) => {
          expect(
            await f.policy.evaluate(CREATE_REQUEST, {
              principal: f.resolved.principal,
              transaction,
            }),
          ).toEqual({ effect: 'allow' });
          if (mode === 'revoked')
            f.data.grants[0] = { ...f.data.grants[0], revoked: true };
          if (mode === 'expired') f.data.now = Date.now() + 120000;
          if (mode === 'session')
            await f.store.revokeSession(f.issued.sessionId);
          if (mode === 'disabled') f.disable();
          if (mode === 'unavailable')
            jest
              .mocked(f.state.authorities)
              .mockRejectedValue(new Error('state unavailable'));
          return 'attempted success';
        }),
      ).rejects.toThrow();
      expect(f.commits).not.toHaveBeenCalled();
    },
  );
  it('rejects invented and closed transaction handles and poisons denied transactions', async () => {
    const f = await identityFixture();
    await expect(
      f.policy.evaluate(CREATE_REQUEST, {
        principal: f.resolved.principal,
        transaction: {} as TransactionContext,
      }),
    ).rejects.toThrow();
    let closed!: TransactionContext;
    await f.work.run(async (tx) => {
      closed = tx;
    });
    expect(() => f.work.manager(closed)).toThrow();
    await expect(
      f.work.run(async (transaction) => {
        const result = await f.policy.evaluate(CREATE_REQUEST, {
          principal: {} as TrustedPrincipal,
          transaction,
        });
        expect(result.effect).toBe('deny');
      }),
    ).rejects.toThrow();
  });
  it('resolves creation scope from trusted state and implements the existing Member 2 port', async () => {
    const f = await identityFixture();
    expect(
      await f.work.run((tx) =>
        f.create.authorizeForCommit(
          {
            operation: 'Create Village Information',
            permission: 'W',
            informationType: 'Village Information',
          },
          f.resolved.principal,
          tx,
        ),
      ),
    ).toEqual({ effect: 'allow' });
    f.data.grants = [authority(), { ...authority(), id: 'ambiguous' }];
    await expect(
      f.work.run((tx) =>
        f.scopes.resolve({ principal: f.resolved.principal, transaction: tx }),
      ),
    ).rejects.toThrow();
  });
  it('denies self-verification and missing authoritative editor evidence', async () => {
    const f = await identityFixture();
    const req: PolicyRequest = {
      operation: 'Verify Information',
      permission: 'V',
      informationType: 'Historical Knowledge',
      scope: {
        kind: 'object',
        villageId: 'v',
        objectType: 'claim',
        objectId: 'c',
      },
    };
    f.data.grants = [{ ...authority(req), responsibility: 'Verifier' }];
    for (const editors of [undefined, ['synthetic-principal']]) {
      f.data.editors = editors;
      await expect(f.evaluate(req)).rejects.toThrow();
    }
    f.data.editors = ['another-author'];
    expect((await f.evaluate(req)).effect).toBe('allow');
  });
});

describe('Prepared initial Population admission policy', () => {
  it('uses only exact Population W for the resolved Village and rechecks it before commit', async () => {
    const f = await identityFixture();
    const adapter = new PopulationAdmissionPolicy(f.policy, f.work);
    const village = VillageId.from('synthetic-village');
    const grant = authority({
      operation: 'Add / Correct Population',
      permission: 'W',
      informationType: 'Population Information',
      scope: { kind: 'village', villageId: village.value },
    });
    f.data.grants = [grant];
    const authorize = (id: VillageId) =>
      f.work.run((transaction) =>
        adapter.authorizeForCommit(id, f.resolved.principal, transaction),
      );

    await expect(authorize(village)).resolves.toEqual({ effect: 'allow' });
    await expect(authorize(VillageId.from('other-village'))).rejects.toThrow(
      'Authorization denied',
    );
    await expect(
      authorize({ value: village.value } as VillageId),
    ).rejects.toThrow('Authorization denied');
    await expect(
      f.work.run(async (transaction) => {
        expect(
          await adapter.authorizeForCommit(
            village,
            f.resolved.principal,
            transaction,
          ),
        ).toEqual({ effect: 'allow' });
        f.data.grants = [{ ...grant, revoked: true }];
      }),
    ).rejects.toThrow('Authorization denied');
    expect(f.commits).toHaveBeenCalledTimes(1);
  });
});

// Read canonical specifications rather than regenerating expected cells from implementation.
const cases = readFileSync(
  'docs/analysis/domain/STEP_2_3_POLICY_ACCEPTANCE_CASES.md',
  'utf8',
)
  .split('\n')
  .filter((line) => /^\| PM-\d\d-[PCVM] \|/.test(line))
  .map((line) =>
    line
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim()),
  );
describe('56 canonical PM cells — executable foundation-level oracles', () => {
  it('loads all 56 unique canonical specifications', () => {
    expect(cases).toHaveLength(56);
    expect(new Set(cases.map((c) => c[0])).size).toBe(56);
  });
  it.each(cases)('%s %s / %s => %s', async (_id, operation, profile, code) => {
    expect(
      permissionFor(
        operation as Operation,
        profile as 'Consumer' | Responsibility,
      ),
    ).toBe(code);
    if (code === 'R') {
      const eligibility = new PublicEligibility({
        classify: async () => 'Public',
      });
      expect(
        eligibility.recordEligible({
          classification: 'Public',
          retired: false,
        }),
      ).toBe(true);
      expect(
        eligibility.recordEligible({
          classification: 'Protected',
          retired: false,
        }),
      ).toBe(false);
      return;
    }
    const f = await identityFixture(true);
    const info: InformationType =
      operation === 'Add / Correct Population'
        ? 'Population Information'
        : operation === 'Manage Access Assignments'
          ? 'Access Assignment'
          : operation === 'Maintain Historical Knowledge'
            ? 'Historical Knowledge'
            : 'Village Information';
    const req: PolicyRequest = {
      operation: operation as Operation,
      permission: code as Permission,
      informationType: info,
      scope:
        operation === 'Create Village Information'
          ? CREATE_REQUEST.scope
          : operation === 'Inspect Protected Audit Evidence'
            ? {
                kind: 'evidence',
                villageId: 'v',
                objectType: 'audit',
                objectId: 'a',
                fields: ['reason'],
              }
            : {
                kind: 'object',
                villageId: 'v',
                objectType: 'subject',
                objectId: 'o',
              },
    };
    const grant: EffectiveAuthority = {
      ...authority(req),
      responsibility: profile as Responsibility,
      approval: {
        approver: 'independent-approver',
        executor: 'delegated-executor',
        recipient: 'synthetic-principal',
        evidence: 'synthetic-evidence',
        delegation: 'synthetic-delegation',
      },
    };
    f.data.grants = [grant];
    if (['D', 'N'].includes(code))
      await expect(f.evaluate(req)).rejects.toThrow();
    else {
      expect((await f.evaluate(req)).effect).toBe('allow');
      f.data.grants = [];
      await expect(f.evaluate(req)).rejects.toThrow();
    }
  });
});

describe('D15 public eligibility before any query execution', () => {
  const query: PublicQuery = {
    informationType: 'Village Information',
    select: ['name'],
    filterFields: [],
    sortFields: [],
    aggregateFields: [],
  };
  it('defaults every unclassified field to non-public and never invokes a query', async () => {
    const execute = jest.fn();
    expect(
      await new PublicEligibility(new UnclassifiedFields()).query(
        query,
        execute,
      ),
    ).toBeUndefined();
    expect(execute).not.toHaveBeenCalled();
  });
  it.each(['select', 'filterFields', 'sortFields', 'aggregateFields'])(
    'rejects protected %s before counts, search, pagination or serialization',
    async (field) => {
      const execute = jest.fn();
      const eligibility = new PublicEligibility({
        classify: async (_type, name) =>
          name === 'name' ? 'Public' : 'Protected',
      });
      expect(
        await eligibility.query(
          { ...query, [field]: ['private-contact'] },
          execute,
        ),
      ).toBeUndefined();
      expect(execute).not.toHaveBeenCalled();
    },
  );
  it('passes only immutable approved fields and active-public record constraints to the executor', async () => {
    const eligibility = new PublicEligibility({
      classify: async () => 'Public',
    });
    const records = [
      { name: 'synthetic', classification: 'Public' as const, retired: false },
      { name: 'secret', classification: 'Unknown' as const, retired: false },
      { name: 'retired', classification: 'Public' as const, retired: true },
    ];
    expect(
      await eligibility.query(query, async (plan) => {
        requirePublicPlan(plan);
        expect(Object.isFrozen(plan.select)).toBe(true);
        expect(plan.records).toEqual({
          classification: 'Public',
          retired: false,
        });
        return records
          .filter((r) => eligibility.recordEligible(r))
          .map((r) => r.name);
      }),
    ).toEqual(['synthetic']);
    expect(() =>
      requirePublicPlan({
        ...query,
        records: { classification: 'Public', retired: false },
      }),
    ).toThrow();
  });
});
