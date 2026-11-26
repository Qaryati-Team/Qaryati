import type {
  TrustedExecutionContext,
  TrustedPrincipal,
  TransactionContext,
} from '../src/common/application/security-context';
import { CitationIdentityPolicy } from '../src/modules/sources/infrastructure/citation-identity-policy';
import { TransactionalCitationSourceUse } from '../src/modules/sources/infrastructure/citation-source-use';
import type { CitationSourceUseDecision } from '../src/modules/sources/application/citation-source-use.ports';
import { KnowledgeClaimId } from '../src/modules/knowledge/domain';
import { VillageId } from '../src/modules/village/domain';
import { authority } from './support/identity-fixture';
import { SourceId } from '../src/modules/sources/domain';
import {
  securityTarget,
  securitySource,
  securityRequest,
  unitSecurityFixture,
  securityDatabaseEnabled,
  CitationSecurityDatabase,
} from './support/citation-security-database';

describe('Production Citation Identity/Policy/source-use adapters; synthetic use decisions only', () => {
  it.each([false, true])(
    'resolves real authenticated actor and exact scoped Source Attribution W for population=%p',
    async (population) => {
      const f = await unitSecurityFixture(population);
      const resolved = await f.adapter.resolve(f.resolved.context);
      expect(resolved).toMatchObject({
        status: 'resolved',
        actorRef: 'synthetic-principal',
      });
      expect(
        await f.work.run((tx) =>
          f.adapter.mayCite(
            securitySource,
            securityTarget(population),
            f.resolved.principal,
            tx,
          ),
        ),
      ).toBe(true);
      expect(f.decision.evaluate).toHaveBeenCalledWith(
        expect.objectContaining({
          principal: f.resolved.principal,
          purpose: 'citation-attachment',
          actorId: 'synthetic-principal',
          sourceId: securitySource,
          target: securityTarget(population),
        }),
        expect.anything(),
      );
      expect(f.commits).toHaveBeenCalledTimes(1);
    },
  );
  it('authorizes BEFORE Source query and never selects protected columns', async () => {
    const f = await unitSecurityFixture();
    await f.work.run((tx) =>
      f.sourceUse.permits(
        securitySource,
        securityTarget(),
        f.resolved.principal,
        tx,
      ),
    );
    const calls = f.query.mock.calls;
    expect(
      calls
        .filter(([sql]) => sql.includes('information_source'))
        .every(
          ([sql]) => sql === 'SELECT id FROM information_source WHERE id=$1',
        ),
    ).toBe(true);
    expect(f.decision.evaluate.mock.invocationCallOrder[0]).toBeLessThan(
      f.query.mock.invocationCallOrder[0],
    );
  });
  it('requires Source Attribution W independently of exact Village Population W', async () => {
    const f = await unitSecurityFixture(true);
    const target = securityTarget(true);
    f.data.grants = [
      authority({
        operation: 'Add / Correct Population',
        informationType: 'Population Information',
        permission: 'W',
        scope: { kind: 'village', villageId: target.villageId.value },
      }),
    ];
    await expect(
      f.work.run((tx) =>
        f.adapter.mayCite(securitySource, target, f.resolved.principal, tx),
      ),
    ).rejects.toThrow();
    expect(f.query).not.toHaveBeenCalled();
    expect(f.decision.evaluate).not.toHaveBeenCalled();
  });
  it.each([
    'missing',
    'wrong-operation',
    'wrong-type',
    'wrong-permission',
    'village-only',
    'wrong-object',
    'wrong-village',
    'wrong-role',
    'duplicate',
  ] as const)('does not widen policy for %s', async (mismatch) => {
    const f = await unitSecurityFixture();
    let grant = authority(securityRequest());
    if (mismatch === 'wrong-operation')
      grant = { ...grant, operation: 'Maintain Historical Knowledge' };
    if (mismatch === 'wrong-type')
      grant = { ...grant, informationType: 'Historical Knowledge' };
    if (mismatch === 'wrong-permission') grant = { ...grant, permission: 'V' };
    if (mismatch === 'village-only')
      grant = {
        ...grant,
        scope: { kind: 'village', villageId: 'synthetic:village' },
      };
    if (mismatch === 'wrong-object')
      grant = {
        ...grant,
        scope: {
          kind: 'object',
          villageId: 'synthetic:village',
          objectType: 'knowledge-claim',
          objectId: 'other',
        },
      };
    if (mismatch === 'wrong-village')
      grant = {
        ...grant,
        scope: {
          kind: 'object',
          villageId: 'other',
          objectType: 'knowledge-claim',
          objectId: 'synthetic:claim',
        },
      };
    if (mismatch === 'wrong-role')
      grant = { ...grant, responsibility: 'Verifier' };
    f.data.grants =
      mismatch === 'missing'
        ? []
        : mismatch === 'duplicate'
          ? [grant, { ...grant, id: 'another' }]
          : [grant];
    await expect(
      f.work.run((tx) =>
        f.adapter.mayCite(
          securitySource,
          securityTarget(),
          f.resolved.principal,
          tx,
        ),
      ),
    ).rejects.toThrow();
    expect(f.query).not.toHaveBeenCalled();
    expect(f.decision.evaluate).not.toHaveBeenCalled();
  });
  it('rejects forged context/principal and does not serialize tokens', async () => {
    const f = await unitSecurityFixture();
    expect(await f.adapter.resolve({} as TrustedExecutionContext)).toEqual({
      status: 'denied',
    });
    await expect(
      f.work.run((tx) =>
        f.adapter.mayCite(
          securitySource,
          securityTarget(),
          {} as TrustedPrincipal,
          tx,
        ),
      ),
    ).rejects.toThrow();
    expect(f.query).not.toHaveBeenCalled();
    const result = await f.adapter.resolve(f.resolved.context);
    expect(Object.keys(result).sort()).toEqual([
      'actorRef',
      'principal',
      'status',
    ]);
  });
  it('denies missing source-use provider and missing service without a permissive default', async () => {
    const f = await unitSecurityFixture();
    const use = new TransactionalCitationSourceUse(f.auth, f.policy, f.bridge);
    await expect(
      f.work.run((tx) =>
        use.permits(securitySource, securityTarget(), f.resolved.principal, tx),
      ),
    ).rejects.toThrow();
    const adapter = new CitationIdentityPolicy(f.auth, f.policy, f.work);
    await expect(
      f.work.run((tx) =>
        adapter.mayCite(
          securitySource,
          securityTarget(),
          f.resolved.principal,
          tx,
        ),
      ),
    ).rejects.toThrow();
    expect(f.query).not.toHaveBeenCalled();
  });
  it.each([
    'denied',
    'expired',
    'unevaluable',
    'missing-source',
    'revoked',
  ] as const)(
    'conceals %s as failure without a receipt or metadata',
    async (reason) => {
      const f = await unitSecurityFixture();
      if (reason === 'denied') f.decision.state.allowed = false;
      if (reason === 'expired') f.decision.state.expiresAt = Date.now() - 1;
      if (reason === 'unevaluable')
        f.decision.evaluate.mockRejectedValue(
          new Error('private source context'),
        );
      if (reason === 'missing-source') f.state.exists = false;
      if (reason === 'revoked') f.decision.state.valid = false;
      await expect(
        f.work.run((tx) =>
          f.adapter.mayCite(
            securitySource,
            securityTarget(),
            f.resolved.principal,
            tx,
          ),
        ),
      ).rejects.toThrow();
      expect(f.commits).not.toHaveBeenCalled();
      if (reason !== 'missing-source')
        expect(
          f.query.mock.calls.filter(([sql]) =>
            sql.includes('information_source'),
          ),
        ).toHaveLength(0);
    },
  );
  it.each([
    undefined,
    null,
    true,
    {},
    {
      status: 'allowed',
      binding: {},
      decision: {},
      expiresAt: Date.now() + 60000,
    },
  ])('rejects malformed or substituted decision %#', async (decision) => {
    const f = await unitSecurityFixture();
    f.decision.evaluate.mockResolvedValue(
      decision as CitationSourceUseDecision,
    );
    await expect(
      f.work.run((tx) =>
        f.sourceUse.permits(
          securitySource,
          securityTarget(),
          f.resolved.principal,
          tx,
        ),
      ),
    ).rejects.toThrow();
    expect(f.query).not.toHaveBeenCalled();
  });
  it('denies decision bound to another source/target even if a provider echoes allowed', async () => {
    const f = await unitSecurityFixture();
    f.decision.evaluate.mockImplementation(async (binding) => ({
      status: 'allowed',
      binding: { ...binding, sourceId: SourceId.from('other') },
      decision: {},
      expiresAt: Date.now() + 60000,
    }));
    await expect(
      f.work.run((tx) =>
        f.sourceUse.permits(
          securitySource,
          securityTarget(),
          f.resolved.principal,
          tx,
        ),
      ),
    ).rejects.toThrow();
    expect(f.query).not.toHaveBeenCalled();
  });
  it.each(['grant', 'grant-expiry', 'session', 'use', 'use-expiry'] as const)(
    'precommit rechecks %s without recursively registering callbacks',
    async (what) => {
      const f = await unitSecurityFixture();
      if (what === 'use-expiry') f.decision.state.expiresAt = Date.now() + 1000;
      await expect(
        f.work.run(async (tx) => {
          expect(
            await f.sourceUse.permits(
              securitySource,
              securityTarget(),
              f.resolved.principal,
              tx,
            ),
          ).toBe(true);
          if (what === 'grant') f.data.grants = [];
          if (what === 'grant-expiry') f.data.now = Date.now() + 120000;
          if (what === 'session') f.disable();
          if (what === 'use') f.decision.state.valid = false;
          if (what === 'use-expiry') f.data.now = Date.now() + 3000;
        }),
      ).rejects.toThrow();
      expect(f.commits).not.toHaveBeenCalled();
    },
  );
  it('false protected result poisons the unit even if caller ignores it', async () => {
    const f = await unitSecurityFixture();
    f.state.exists = false;
    await expect(
      f.work.run(async (tx) => {
        expect(
          await f.sourceUse.permits(
            securitySource,
            securityTarget(),
            f.resolved.principal,
            tx,
          ),
        ).toBe(false);
      }),
    ).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
  });
  it('rejects a Source-use decision that expires during provider revalidation', async () => {
    const f = await unitSecurityFixture();
    f.decision.recheck.mockImplementationOnce(async () => {
      f.data.now = f.decision.state.expiresAt;
      return true;
    });
    await expect(
      f.work.run(async (tx) => {
        expect(
          await f.sourceUse.permits(
            securitySource,
            securityTarget(),
            f.resolved.principal,
            tx,
          ),
        ).toBe(false);
      }),
    ).rejects.toThrow();
    expect(
      f.query.mock.calls.some(([sql]) => sql.includes('information_source')),
    ).toBe(false);
    expect(f.commits).not.toHaveBeenCalled();
  });
  it('requires a provider-recognized decision, not just an allowed-shaped object', async () => {
    const f = await unitSecurityFixture();
    f.decision.evaluate.mockImplementation(async (binding) => ({
      status: 'allowed',
      binding,
      decision: {},
      expiresAt: Date.now() + 60000,
    }));
    await expect(
      f.work.run((tx) =>
        f.sourceUse.permits(
          securitySource,
          securityTarget(),
          f.resolved.principal,
          tx,
        ),
      ),
    ).rejects.toThrow();
    expect(
      f.query.mock.calls.filter(([sql]) => sql.includes('information_source')),
    ).toHaveLength(0);
    expect(f.commits).not.toHaveBeenCalled();
  });
  it('rejects direct source-use invocation with wrong target and no matching scope', async () => {
    const f = await unitSecurityFixture();
    const target = {
      kind: 'knowledge-claim' as const,
      villageId: VillageId.from('other'),
      claimId: KnowledgeClaimId.from('other'),
    };
    await expect(
      f.work.run((tx) =>
        f.sourceUse.permits(securitySource, target, f.resolved.principal, tx),
      ),
    ).rejects.toThrow();
    expect(f.query).not.toHaveBeenCalled();
  });
  it('rejects target accessors and throwing Proxies without invoking getters', async () => {
    const f = await unitSecurityFixture();
    const getter = jest.fn();
    const target = Object.defineProperty(securityTarget(), 'villageId', {
      get: getter,
    });
    await expect(
      f.work.run((tx) =>
        f.adapter.authorizeForCommit(target, f.resolved.principal, tx),
      ),
    ).rejects.toThrow();
    expect(getter).not.toHaveBeenCalled();
    await expect(
      f.work.run((tx) =>
        f.adapter.authorizeForCommit(
          new Proxy(securityTarget(), {
            ownKeys() {
              throw new Error('private');
            },
          }),
          f.resolved.principal,
          tx,
        ),
      ),
    ).rejects.toThrow();
  });
  it('fails closed on Source SQL errors and unsupported transaction handles', async () => {
    const f = await unitSecurityFixture();
    f.query.mockRejectedValue(new Error('private SQL details'));
    await expect(
      f.work.run((tx) =>
        f.sourceUse.permits(
          securitySource,
          securityTarget(),
          f.resolved.principal,
          tx,
        ),
      ),
    ).rejects.toThrow();
    expect(
      await f.sourceUse.permits(
        securitySource,
        securityTarget(),
        f.resolved.principal,
        {} as TransactionContext,
      ),
    ).toBe(false);
  });
  it('does not recheck or query through a replaced manager/connection', async () => {
    const f = await unitSecurityFixture();
    const original = f.bridge.manager;
    let replaced = false;
    const bridge = {
      ...f.bridge,
      manager: (tx: TransactionContext) =>
        replaced ? Object.assign({}, original(tx)) : original(tx),
    };
    const sourceUse = new TransactionalCitationSourceUse(
      f.auth,
      f.policy,
      bridge,
      f.decision.provider,
    );
    await expect(
      f.work.run(async (tx) => {
        expect(
          await sourceUse.permits(
            securitySource,
            securityTarget(),
            f.resolved.principal,
            tx,
          ),
        ).toBe(true);
        replaced = true;
      }),
    ).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
  });
  it('rejects replacing the runner on the same manager before precommit', async () => {
    const f = await unitSecurityFixture();
    await expect(
      f.work.run(async (tx) => {
        expect(
          await f.sourceUse.permits(
            securitySource,
            securityTarget(),
            f.resolved.principal,
            tx,
          ),
        ).toBe(true);
        Object.assign(f.bridge.manager(tx), {
          queryRunner: { isTransactionActive: true, isReleased: false },
        });
      }),
    ).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
  });
  it('requires explicit local opt-in and credentials; never connects as a fallback', () => {
    expect(securityDatabaseEnabled({})).toBe(false);
    expect(() => new CitationSecurityDatabase({})).toThrow();
    expect(() =>
      securityDatabaseEnabled({
        CITATION_TEST_ALLOW_SCHEMA: 'true',
        CITATION_TEST_DB_USER: 'other',
        CITATION_TEST_DB_PASSWORD: 'synthetic-placeholder',
      }),
    ).toThrow();
  });
});
