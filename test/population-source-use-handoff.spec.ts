import { InitialPopulationProtectedEvidence } from '../src/modules/sources/infrastructure/initial-population-protected-evidence';
import { TransactionalCitationSourceUse } from '../src/modules/sources/infrastructure/citation-source-use';
/** Synthetic IAM and Source-use; no operational authority. */
import type { TransactionContext } from '../src/common/application/security-context';
import { PopulationObservationId } from '../src/modules/population/domain';
import { VillageId } from '../src/modules/village/domain';
import {
  unitSecurityFixture,
  securitySource,
} from './support/citation-security-database';

async function fixture() {
  const f = await unitSecurityFixture(true);
  const candidate = Object.freeze({
    reservationId: 'reservation',
    observationId: PopulationObservationId.from('synthetic:observation'),
    villageId: VillageId.from('synthetic:village'),
    sourceId: securitySource,
    purpose: 'initial-population-admission' as const,
    principal: f.resolved.principal,
  });
  const populationAuthority = {
    evaluate: jest.fn(async (initial, source, tx) =>
      initial === candidate
        ? f.decision.evaluate(source, tx)
        : { status: 'denied' as const },
    ),
    recheck: jest.fn(
      async (decision, initial, source, tx) =>
        initial === candidate && f.decision.recheck(decision, source, tx),
    ),
  };
  const sourceUse = new TransactionalCitationSourceUse(
    f.auth,
    f.policy,
    f.bridge,
    f.decision.provider,
    populationAuthority,
  );
  const install = (tx: TransactionContext) => {
    const manager = f.work.manager(tx),
      connection = {};
    const query = jest.fn(async (sql: string) =>
      sql.includes('pg_backend_pid')
        ? [{ backend: 42, transaction: '123' }]
        : sql.includes('clock_timestamp')
          ? [{ checked_at: new Date(f.data.now ?? Date.now()) }]
          : sql.includes('information_source')
            ? [{ id: securitySource.value }]
            : [],
    );
    Object.assign(manager, {
      connection,
      query,
      queryRunner: {
        manager,
        connection,
        isTransactionActive: true,
        isReleased: false,
      },
    });
    return { manager, query };
  };
  const issue = async (tx: TransactionContext) => {
    const participation = await sourceUse.participateInitialPopulation(
      candidate,
      tx,
    );
    if (!participation) throw new Error('Fixture participation failed');
    const token = await sourceUse.createPopulationHandoff(
      participation,
      candidate,
      'event',
      tx,
    );
    return { participation, token };
  };
  return { ...f, sourceUse, populationAuthority, candidate, install, issue };
}
describe('Private transaction-bound Population Source-use handoff', () => {
  it('passes the exact reservation to the original decision and every recheck', async () => {
    const f = await fixture();
    await f.work.run(async (tx) => {
      f.install(tx);
      const { token } = await f.issue(tx);
      await f.sourceUse.recheckPopulationHandoff(
        token,
        f.candidate,
        'event',
        tx,
      );
      expect(f.populationAuthority.evaluate).toHaveBeenCalledTimes(1);
      expect(f.populationAuthority.evaluate.mock.calls[0][0]).toBe(f.candidate);
      expect(f.populationAuthority.recheck.mock.calls.length).toBeGreaterThan(
        0,
      );
      expect(
        f.populationAuthority.recheck.mock.calls.every(
          (args) => args[1] === f.candidate,
        ),
      ).toBe(true);
    });
  });
  it.each(['copy', 'foreign', 'missing'] as const)(
    'denies %s reservation at the authoritative decision boundary',
    async (mode) => {
      const f = await fixture();
      let observed = false;
      await expect(
        f.work.run(async (tx) => {
          f.install(tx);
          const supplied =
            mode === 'copy'
              ? Object.freeze({ ...f.candidate })
              : mode === 'foreign'
                ? Object.freeze({ ...f.candidate, reservationId: 'foreign' })
                : undefined;
          expect(
            await f.sourceUse.participateInitialPopulation(
              supplied as typeof f.candidate,
              tx,
            ),
          ).toBeUndefined();
          observed = true;
        }),
      ).rejects.toThrow();
      expect(observed).toBe(true);
      expect(f.commits).not.toHaveBeenCalled();
      expect(f.decision.evaluate).not.toHaveBeenCalled();
    },
  );
  it('cannot promote a generic Source-use decision into a reservation-bound handoff', async () => {
    const f = await fixture();
    let observed = false;
    await expect(
      f.work.run(async (tx) => {
        f.install(tx);
        const generic = await f.sourceUse.participate(
          f.candidate.sourceId,
          {
            kind: 'population-observation',
            observationId: f.candidate.observationId,
            villageId: f.candidate.villageId,
          },
          f.candidate.principal,
          tx,
        );
        expect(generic).toBeDefined();
        await expect(
          f.sourceUse.createPopulationHandoff(
            generic!,
            f.candidate,
            'event',
            tx,
          ),
        ).rejects.toThrow();
        observed = true;
      }),
    ).rejects.toThrow();
    expect(observed).toBe(true);
  });
  it('recognizes the original decision without another evaluation or final registration', async () => {
    const f = await fixture();
    const register = jest.spyOn(f.work, 'registerAuthorization');
    await f.work.run(async (tx) => {
      f.install(tx);
      const { token } = await f.issue(tx);
      const count = register.mock.calls.length;
      await f.sourceUse.recheckPopulationHandoff(
        token,
        f.candidate,
        'event',
        tx,
      );
      expect(register).toHaveBeenCalledTimes(count);
      expect(f.decision.evaluate).toHaveBeenCalledTimes(1);
      expect(f.decision.recheck.mock.calls.length).toBeGreaterThanOrEqual(3);
    });
  });
  it.each([
    'copy',
    'forged',
    'candidate',
    'event',
    'revoked',
    'expired',
  ] as const)('rejects %s and poisons the invoking owner', async (mode) => {
    const f = await fixture();
    let reached = false;
    await expect(
      f.work.run(async (tx) => {
        f.install(tx);
        const { token } = await f.issue(tx);
        if (mode === 'revoked') f.decision.state.valid = false;
        if (mode === 'expired') f.data.now = Date.now() + 120000;
        const handle =
          mode === 'copy'
            ? { ...token }
            : mode === 'forged'
              ? Object.freeze({})
              : token;
        const candidate =
          mode === 'candidate'
            ? Object.freeze({ ...f.candidate })
            : f.candidate;
        await expect(
          f.sourceUse.recheckPopulationHandoff(
            handle,
            candidate,
            mode === 'event' ? 'other' : 'event',
            tx,
          ),
        ).rejects.toThrow('Source-use handoff unavailable.');
        reached = true;
      }),
    ).rejects.toThrow();
    expect(reached).toBe(true);
    expect(f.commits).not.toHaveBeenCalled();
  });
  it('rejects a foreign active transaction without poisoning the original owner', async () => {
    const f = await fixture();
    let rejected = false;
    await f.work.run(async (owner) => {
      f.install(owner);
      const { token } = await f.issue(owner);
      await expect(
        f.work.run(async (foreign) => {
          f.install(foreign);
          await expect(
            f.sourceUse.recheckPopulationHandoff(
              token,
              f.candidate,
              'event',
              foreign,
            ),
          ).rejects.toThrow();
          rejected = true;
        }),
      ).rejects.toThrow();
      await f.sourceUse.recheckPopulationHandoff(
        token,
        f.candidate,
        'event',
        owner,
      );
    });
    expect(rejected).toBe(true);
    expect(f.commits).toHaveBeenCalledTimes(1);
  });
  it('rejects a forged participation before accepting its callback', async () => {
    const f = await fixture();
    const callback = jest.fn();
    await expect(
      f.work.run(async (tx) => {
        f.install(tx);
        const original = await f.sourceUse.participateInitialPopulation(
          f.candidate,
          tx,
        );
        expect(original).toBeDefined();
        await expect(
          f.sourceUse.createPopulationHandoff(
            { ...original!, recheck: callback },
            f.candidate,
            'event',
            tx,
          ),
        ).rejects.toThrow();
      }),
    ).rejects.toThrow();
    expect(callback).not.toHaveBeenCalled();
  });
  it('rejects a closed owner and never invokes a forged accessor', async () => {
    const f = await fixture();
    let closed!: TransactionContext, token!: object;
    await f.work.run(async (tx) => {
      f.install(tx);
      closed = tx;
      token = (await f.issue(tx)).token;
    });
    await expect(
      f.sourceUse.recheckPopulationHandoff(token, f.candidate, 'event', closed),
    ).rejects.toThrow();
    const getter = jest.fn();
    await expect(
      f.work.run(async (tx) => {
        f.install(tx);
        const forged = Object.defineProperty({}, 'binding', { get: getter });
        await expect(
          f.sourceUse.createPopulationHandoff(
            forged as never,
            f.candidate,
            'event',
            tx,
          ),
        ).rejects.toThrow();
      }),
    ).rejects.toThrow();
    expect(getter).not.toHaveBeenCalled();
  });
  it('rejects a substituted physical connection even when the error is caught', async () => {
    const f = await fixture();
    let caught = false;
    await expect(
      f.work.run(async (tx) => {
        const { manager } = f.install(tx);
        const { token } = await f.issue(tx);
        Object.assign(manager, { connection: {} });
        await expect(
          f.sourceUse.recheckPopulationHandoff(token, f.candidate, 'event', tx),
        ).rejects.toThrow();
        caught = true;
      }),
    ).rejects.toThrow();
    expect(caught).toBe(true);
    expect(f.commits).not.toHaveBeenCalled();
  });
  it('rejects connection substitution during original participation recheck', async () => {
    const f = await fixture();
    let reached = false;
    await expect(
      f.work.run(async (tx) => {
        const { manager } = f.install(tx);
        const participation = await f.sourceUse.participateInitialPopulation(
          f.candidate,
          tx,
        );
        expect(participation).toBeDefined();
        const original = f.decision.recheck.getMockImplementation()!;
        f.decision.recheck.mockImplementationOnce(async (...args) => {
          const result = await original(...args);
          const connection = {};
          Object.assign(manager, { connection });
          Object.assign(manager.queryRunner!, { connection });
          return result;
        });
        await expect(
          f.sourceUse.createPopulationHandoff(
            participation!,
            f.candidate,
            'event',
            tx,
          ),
        ).rejects.toThrow('Source-use handoff unavailable.');
        reached = true;
      }),
    ).rejects.toThrow();
    expect(reached).toBe(true);
    expect(f.commits).not.toHaveBeenCalled();
  });
  it('allows protected evidence to recheck through the same trusted instance without granting read access', async () => {
    const f = await fixture();
    const protectedEvidence = new InitialPopulationProtectedEvidence({
      work: f.bridge,
      authentication: f.auth,
      policy: f.policy,
      sharedSourceUse: f.sourceUse,
    });
    let completed = false;
    await expect(
      f.work.run(async (tx) => {
        f.install(tx);
        const { token } = await f.issue(tx);
        const before = f.decision.evaluate.mock.calls.length;
        await protectedEvidence.recheckCitationSourceUse(
          token,
          f.candidate,
          'event',
          tx,
        );
        expect(f.decision.evaluate).toHaveBeenCalledTimes(before);
        expect(
          await protectedEvidence.prepare(f.candidate, tx, 'event'),
        ).toBeUndefined();
        completed = true;
      }),
    ).rejects.toThrow();
    expect(completed).toBe(true);
  });
  it('rejects another provider instance, copied token and foreign owner at the evidence seam', async () => {
    const f = await fixture();
    const other = await fixture();
    const unrelated = new InitialPopulationProtectedEvidence({
      work: f.bridge,
      authentication: f.auth,
      policy: f.policy,
      sharedSourceUse: other.sourceUse,
    });
    await expect(
      f.work.run(async (tx) => {
        f.install(tx);
        const { token } = await f.issue(tx);
        await expect(
          unrelated.recheckCitationSourceUse(token, f.candidate, 'event', tx),
        ).rejects.toThrow();
      }),
    ).rejects.toThrow();
    const g = await fixture();
    const evidence = new InitialPopulationProtectedEvidence({
      work: g.bridge,
      authentication: g.auth,
      policy: g.policy,
      sharedSourceUse: g.sourceUse,
    });
    await g.work.run(async (owner) => {
      g.install(owner);
      const { token } = await g.issue(owner);
      await expect(
        g.work.run(async (foreign) => {
          g.install(foreign);
          await expect(
            evidence.recheckCitationSourceUse(
              token,
              g.candidate,
              'event',
              foreign,
            ),
          ).rejects.toThrow();
        }),
      ).rejects.toThrow();
      await evidence.recheckCitationSourceUse(
        token,
        g.candidate,
        'event',
        owner,
      );
    });
    const h = await fixture();
    const e = new InitialPopulationProtectedEvidence({
      work: h.bridge,
      authentication: h.auth,
      policy: h.policy,
      sharedSourceUse: h.sourceUse,
    });
    await expect(
      h.work.run(async (tx) => {
        h.install(tx);
        const { token } = await h.issue(tx);
        await expect(
          e.recheckCitationSourceUse({ ...token }, h.candidate, 'event', tx),
        ).rejects.toThrow();
      }),
    ).rejects.toThrow();
  });
});
