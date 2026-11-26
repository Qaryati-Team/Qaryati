/** Synthetic unit doubles only; no accepted grants, rights or Audit authority. */
import type {
  TransactionContext,
  TrustedExecutionContext,
  TrustedPrincipal,
} from '../src/common/application/security-context';
import {
  AttachPopulationCitationHandler,
  AttachPopulationCitation,
} from '../src/modules/sources/application/attach-population-citation';
import { CitationPersistenceError } from '../src/modules/sources/application/citation-persistence.ports';
import { SourceId } from '../src/modules/sources/domain';
import { PopulationObservationId } from '../src/modules/population/domain';
import { VillageId } from '../src/modules/village/domain';
import { createPopulationCitationIntegration } from '../src/modules/sources/infrastructure/population-citation-integration';
import { identityFixture } from './support/identity-fixture';
import { DataSource, EntityManager } from 'typeorm';
import { AuthenticationService } from '../src/modules/identity/application/authentication';
import { PolicyDecision } from '../src/modules/identity/application/policy';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import { citationPolicyRequest } from '../src/modules/sources/infrastructure/citation-identity-policy';
import { authority } from './support/identity-fixture';
import { decisionFixture } from './support/citation-security-database';

/** Actual AuthenticationService, PolicyDecision, SEC-02 and Citation repository;
 * transaction/storage, rights and Audit are explicitly unit doubles, NOT PG.
 */
async function compositionFixture() {
  const actorId = '00000000-0000-4000-8000-000000000001';
  const authentication = new AuthenticationService({
    findActive: async () => ({
      sessionId: 'synthetic-session',
      principalId: actorId,
      kind: 'human',
    }),
    insertSession: async () => {},
    revokeSession: async () => {},
  });
  const authenticated = await authentication.authenticate(
    `Bearer qar_${'a'.repeat(43)}`,
  );
  if (authenticated.status !== 'authenticated')
    throw new Error('Synthetic authentication failed');
  const connection = {};
  const query = jest.fn(async (sql: string) => {
    if (sql.includes('clock_timestamp')) return [{ checked_at: new Date() }];
    if (sql.includes('FROM information_source')) return [{ id: 'synthetic:s' }];
    if (sql.includes('FROM population_observation'))
      return [{ id: 'synthetic:o' }];
    if (sql.startsWith('UPDATE population_citation_head')) return [[], 1];
    return [];
  });
  const insert = jest.fn(async () => {});
  const manager = { query, insert, connection } as unknown as EntityManager;
  Object.assign(manager, {
    queryRunner: {
      manager,
      connection,
      isTransactionActive: true,
      isReleased: false,
    },
  });
  const committed = jest.fn();
  const work = new IdentityUnitOfWork({
    transaction: async (
      _isolation: string,
      fn: (m: EntityManager) => Promise<unknown>,
    ) => {
      const result = await fn(manager);
      committed();
      return result;
    },
  } as unknown as DataSource);
  const request = citationPolicyRequest({
    kind: 'population-observation',
    observationId: command().observationId,
    villageId: command().villageId,
  });
  const grant = { ...authority(request), principalId: actorId };
  const policy = new PolicyDecision(
    authentication,
    {
      lock: async (tx) => {
        work.manager(tx);
      },
      now: async () => Date.now(),
      activeIdentity: async () => true,
      authorities: async () => [grant],
      materialEditors: async () => [],
    },
    work,
  );
  const decisions = decisionFixture();
  const sourceUse = {
    ...decisions.provider,
    manager: (tx: TransactionContext) => work.manager(tx),
  };
  const state = { failAudit: false, revoke: false };
  const appendPopulation = jest.fn(async () => {
    if (state.revoke) grant.revoked = true;
    if (state.failAudit) throw new Error('PRIVATE Audit failure');
  });
  const audit = {
    manager: (tx: TransactionContext) => work.manager(tx),
    appendPopulation,
    appendKnowledge: async () => {
      throw new Error('Unsupported');
    },
  };
  const options = {
    work,
    authentication,
    policy,
    sourceUse,
    audit,
    eventIds: { next: () => 'synthetic:event' },
  };
  return {
    options,
    handler: createPopulationCitationIntegration(options),
    context: authenticated.context,
    query,
    insert,
    committed,
    decisions,
    state,
    grant,
    appendPopulation,
    manager,
    work,
  };
}

const command = (): AttachPopulationCitation => ({
  observationId: PopulationObservationId.from('synthetic:o'),
  villageId: VillageId.from('synthetic:v'),
  sourceId: SourceId.from('synthetic:s'),
  expectedEvidenceVersion: 0,
  reason: 'Synthetic reason',
});
function fixture() {
  const tx = Object.freeze({}) as TransactionContext;
  const context = Object.freeze({}) as TrustedExecutionContext;
  const principal = Object.freeze({}) as TrustedPrincipal;
  let poisoned = false;
  const work = {
    deny: jest.fn(() => {
      poisoned = true;
    }),
    run: async <T>(fn: (t: TransactionContext) => Promise<T>) => {
      const value = await fn(tx);
      if (poisoned) throw new Error('Synthetic rollback');
      return value;
    },
  };
  const identity = {
    resolve: jest.fn(async () => ({
      status: 'resolved' as const,
      principal,
      actorRef: 'synthetic actor',
    })),
  };
  const appendPopulation = jest.fn(async () => ({
    eventId: 'synthetic:event',
    evidenceVersion: 1,
  }));
  const eventIds = { next: jest.fn(() => 'synthetic:event') };
  const handler = new AttachPopulationCitationHandler({
    work,
    identity,
    eventIds,
    evidence: { appendPopulation },
  });
  return {
    handler,
    tx,
    context,
    principal,
    work,
    identity,
    appendPopulation,
    eventIds,
  };
}
describe('real merged adapters with synthetic unit storage/authority state', () => {
  it('joins real Identity/Policy/Source-use/Citation repository without registering from closed callbacks', async () => {
    const f = await compositionFixture();
    expect(await f.handler.execute(command(), f.context)).toEqual({
      status: 'appended',
      eventId: 'synthetic:event',
      evidenceVersion: 1,
    });
    expect(f.insert).toHaveBeenCalledTimes(1);
    expect(f.appendPopulation).toHaveBeenCalledTimes(1);
    expect(f.committed).toHaveBeenCalledTimes(1);
    expect(
      f.query.mock.calls
        .filter(([sql]) => sql.includes('information_source'))
        .every(
          ([sql]) => sql === 'SELECT id FROM information_source WHERE id=$1',
        ),
    ).toBe(true);
    expect(f.decisions.recheck.mock.calls.length).toBeGreaterThan(1);
  });
  it('does not inherit Source Attribution from Population W', async () => {
    const f = await compositionFixture();
    Object.assign(f.grant, {
      operation: 'Add / Correct Population',
      informationType: 'Population Information',
      scope: { kind: 'village', villageId: 'synthetic:v' },
    });
    expect(await f.handler.execute(command(), f.context)).toEqual({
      status: 'denied',
    });
    expect(
      f.query.mock.calls.some(
        ([sql]) =>
          sql.includes('information_source') ||
          sql.includes('population_observation'),
      ),
    ).toBe(false);
    expect(f.insert).not.toHaveBeenCalled();
    expect(f.decisions.evaluate).not.toHaveBeenCalled();
    expect(f.committed).not.toHaveBeenCalled();
  });
  it('does not promote Village-only Source Attribution W into object scope', async () => {
    const f = await compositionFixture();
    // Operation, information type and W remain Source Attribution; only scope changes.
    f.grant.scope = { kind: 'village', villageId: 'synthetic:v' };
    expect(await f.handler.execute(command(), f.context)).toEqual({
      status: 'denied',
    });
    expect(
      f.query.mock.calls.some(
        ([sql]) =>
          sql.includes('information_source') ||
          sql.includes('population_observation'),
      ),
    ).toBe(false);
    expect(f.decisions.evaluate).not.toHaveBeenCalled();
    expect(f.insert).not.toHaveBeenCalled();
    expect(f.committed).not.toHaveBeenCalled();
  });
  it('preserves repository MAX_SAFE_INTEGER exhaustion conflict without an unsafe increment or storage call', async () => {
    const f = await compositionFixture();
    expect(
      await f.handler.execute(
        { ...command(), expectedEvidenceVersion: Number.MAX_SAFE_INTEGER },
        f.context,
      ),
    ).toEqual({ status: 'conflict' });
    expect(f.query).not.toHaveBeenCalled();
    expect(f.insert).not.toHaveBeenCalled();
    expect(f.appendPopulation).not.toHaveBeenCalled();
    expect(f.decisions.evaluate).not.toHaveBeenCalled();
    expect(f.committed).not.toHaveBeenCalled();
    expect(
      await f.handler.execute(
        { ...command(), expectedEvidenceVersion: Number.MAX_SAFE_INTEGER + 1 },
        f.context,
      ),
    ).toEqual({ status: 'invalid-intent' });
    expect(f.query).not.toHaveBeenCalled();
    expect(f.insert).not.toHaveBeenCalled();
    expect(f.committed).not.toHaveBeenCalled();
  });
  it.each(['Audit failure', 'final revocation'] as const)(
    'rolls back after repository insert on %s',
    async (mode) => {
      const f = await compositionFixture();
      f.state.failAudit = mode === 'Audit failure';
      f.state.revoke = mode === 'final revocation';
      expect(await f.handler.execute(command(), f.context)).toEqual({
        status: 'unavailable',
      });
      expect(f.insert).toHaveBeenCalledTimes(1);
      expect(f.appendPopulation).toHaveBeenCalledTimes(1);
      expect(f.committed).not.toHaveBeenCalled();
    },
  );
  it('rejects foreign participant binding before protected reads', async () => {
    const f = await compositionFixture();
    const handler = createPopulationCitationIntegration({
      ...f.options,
      audit: { ...f.options.audit, manager: () => ({}) as EntityManager },
    });
    expect(await handler.execute(command(), f.context)).toEqual({
      status: 'denied',
    });
    expect(f.query).not.toHaveBeenCalled();
    expect(f.insert).not.toHaveBeenCalled();
    expect(f.committed).not.toHaveBeenCalled();
  });
  it('forged execution context cannot reach authority, source or observation reads', async () => {
    const f = await compositionFixture();
    expect(
      await f.handler.execute(command(), {} as TrustedExecutionContext),
    ).toEqual({ status: 'denied' });
    expect(f.query).not.toHaveBeenCalled();
    expect(f.insert).not.toHaveBeenCalled();
    expect(f.committed).not.toHaveBeenCalled();
  });
});

describe('PROPOSED native Population Citation handler', () => {
  it('passes native identity and trusted principal, returns only the committed minimal receipt', async () => {
    const f = fixture(),
      c = command();
    expect(await f.handler.execute(c, f.context)).toEqual({
      status: 'appended',
      eventId: 'synthetic:event',
      evidenceVersion: 1,
    });
    expect(f.appendPopulation.mock.calls[0]).toEqual([
      {
        kind: 'population',
        observationId: c.observationId,
        villageId: c.villageId,
      },
      {
        eventId: 'synthetic:event',
        sourceId: c.sourceId,
        expectedEvidenceVersion: 0,
        reason: c.reason,
      },
      f.principal,
      f.tx,
    ]);
    expect(f.work.deny).not.toHaveBeenCalled();
  });
  it.each([
    null,
    [],
    1,
    {},
    { ...command(), meaningRevision: 1 },
    { ...command(), actorId: 'forged' },
    { ...command(), expectedEvidenceVersion: -1 },
    { ...command(), expectedEvidenceVersion: 1.2 },
    { ...command(), expectedEvidenceVersion: Number.MAX_SAFE_INTEGER + 1 },
    { ...command(), sourceId: Object.create(SourceId.prototype) },
    {
      ...command(),
      observationId: Object.create(PopulationObservationId.prototype),
    },
    { ...command(), reason: ' ' },
    { ...command(), locator: '' },
  ])(
    'rejects malformed intent without identity or persistence work: %p',
    async (raw) => {
      const f = fixture();
      expect(
        await f.handler.execute(raw as AttachPopulationCitation, f.context),
      ).toEqual({ status: 'invalid-intent' });
      expect(f.identity.resolve).not.toHaveBeenCalled();
      expect(f.appendPopulation).not.toHaveBeenCalled();
      expect(f.work.deny).toHaveBeenCalled();
    },
  );
  it('never invokes accessor input and safely handles throwing Proxies', async () => {
    const getter = jest.fn(() => 'private');
    const accessor = Object.defineProperty(command(), 'reason', {
      get: getter,
    });
    for (const raw of [
      accessor,
      new Proxy(
        {},
        {
          ownKeys() {
            throw new Error('private');
          },
        },
      ),
    ]) {
      const f = fixture();
      expect(
        await f.handler.execute(raw as AttachPopulationCitation, f.context),
      ).toEqual({ status: 'invalid-intent' });
    }
    expect(getter).not.toHaveBeenCalled();
  });
  it.each(['denied', 'missing', 'conflict', 'unavailable'] as const)(
    'sanitizes %s, poisons even a caller-caught provisional failure',
    async (code) => {
      const f = fixture();
      f.appendPopulation.mockRejectedValue(new CitationPersistenceError(code));
      let result;
      await expect(
        f.work.run(async (tx) => {
          result = await f.handler.appendInTransaction(
            command(),
            f.context,
            tx,
          );
        }),
      ).rejects.toThrow('Synthetic rollback');
      expect(result).toEqual({ status: code === 'missing' ? 'denied' : code });
    },
  );
  it('rejects substituted receipts and private dependency errors', async () => {
    const f = fixture();
    f.appendPopulation.mockResolvedValue({
      eventId: 'private wrong target',
      evidenceVersion: 1,
    });
    expect(await f.handler.execute(command(), f.context)).toEqual({
      status: 'unavailable',
    });
    f.appendPopulation.mockRejectedValue(new Error('PRIVATE metadata'));
    expect(await f.handler.execute(command(), f.context)).toEqual({
      status: 'unavailable',
    });
  });
  it('does not return success on finalization failure after a successful append', async () => {
    const f = fixture();
    const handler = new AttachPopulationCitationHandler({
      work: {
        ...f.work,
        run: async (fn) => {
          await fn(f.tx);
          throw new Error('SEC-02 rejection');
        },
      },
      identity: f.identity,
      eventIds: f.eventIds,
      evidence: { appendPopulation: f.appendPopulation },
    });
    expect(await handler.execute(command(), f.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.appendPopulation).toHaveBeenCalledTimes(1);
  });
  it('poisons before inspecting a hostile thrown prototype, even when the caller retains the failure result', async () => {
    const f = fixture();
    f.appendPopulation.mockRejectedValue(
      new Proxy(
        {},
        {
          getPrototypeOf() {
            throw new Error('PRIVATE prototype');
          },
        },
      ),
    );
    let result;
    await expect(
      f.work.run(async (tx) => {
        result = await f.handler.appendInTransaction(command(), f.context, tx);
      }),
    ).rejects.toThrow('Synthetic rollback');
    expect(result).toEqual({ status: 'unavailable' });
    expect(f.work.deny).toHaveBeenCalled();
  });
  it('rejects receipt accessors without invoking them', async () => {
    const f = fixture(),
      getter = jest.fn(() => 1);
    const receipt = Object.defineProperty(
      { eventId: 'synthetic:event', evidenceVersion: 1 },
      'evidenceVersion',
      { get: getter },
    );
    f.appendPopulation.mockResolvedValue(receipt);
    expect(await f.handler.execute(command(), f.context)).toEqual({
      status: 'unavailable',
    });
    expect(getter).not.toHaveBeenCalled();
    expect(f.work.deny).toHaveBeenCalled();
  });
  it('fails closed when composition lacks real Audit/source-use providers', async () => {
    const f = await identityFixture();
    const handler = createPopulationCitationIntegration({
      work: f.work,
      authentication: f.auth,
      policy: f.policy,
      eventIds: { next: () => 'synthetic:event' },
    });
    expect(await handler.execute(command(), f.resolved.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.commits).not.toHaveBeenCalled();
  });
});
