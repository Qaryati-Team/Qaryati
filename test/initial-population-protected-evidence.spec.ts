/** SYNTHETIC rights/content/assessor selection. Real native factories, IAM
 * application policy and owner; SQL double is NOT PostgreSQL evidence. */
import { SessionIssuer } from '../src/modules/identity/application/authentication';
import type { TransactionContext } from '../src/common/application/security-context';
import type { InitialPopulationBinding } from '../src/modules/population/application/initial-population-admission.ports';
import type { PopulationAssessmentRequest } from '../src/modules/population/application/population-contextual-evidence-assessment.ports';
import {
  PopulationCount,
  PopulationCoverage,
  PopulationDefinition,
  PopulationObservationId,
  PopulationReferencePeriod,
  PopulationReferencePeriodPrecision,
  PopulationSourceContext,
} from '../src/modules/population/domain';
import { SourceId, SourceOriginType } from '../src/modules/sources/domain';
import type { PopulationEvidenceRecord } from '../src/modules/sources/application/population-protected-evidence.ports';
import {
  InitialPopulationProtectedEvidence,
  type InitialPopulationProtectedEvidenceOptions,
} from '../src/modules/sources/infrastructure/initial-population-protected-evidence';
import { identityFixture, authority } from './support/identity-fixture';
import { securityRequest } from './support/citation-security-database';

async function fixture() {
  const iam = await identityFixture();
  iam.data.grants = [authority(securityRequest(true))];
  const session = await new SessionIssuer(iam.store, () => true).issue(
    'synthetic-assessor',
    60000,
  );
  const resolved = await iam.auth.authenticate(`Bearer ${session.token}`);
  if (resolved.status !== 'authenticated') throw new Error('Fixture');
  const binding: InitialPopulationBinding = Object.freeze({
    reservationId: 'synthetic:reservation',
    principal: iam.resolved.principal,
    sourceId: SourceId.from('synthetic:source'),
    observationId: PopulationObservationId.from('synthetic:observation'),
    villageId: VillageId.from('synthetic:village'),
    purpose: 'initial-population-admission',
  });
  const absence = () => ({
    state: 'not-stated' as const,
    contentVersionId: 'synthetic:v1',
    inspectedExtent: 'Synthetic complete record, columns 1-6',
  });
  const record: PopulationEvidenceRecord = {
    environment: 'synthetic',
    sourceId: binding.sourceId,
    evidenceId: 'synthetic:evidence',
    contentVersionId: 'synthetic:v1',
    protectedContentRef: 'synthetic:immutable-content',
    originalRecordRef: 'synthetic:original-record',
    originType: SourceOriginType.Archive,
    integrityProof: { synthetic: true },
    custodyProof: { synthetic: true },
    authors: ['synthetic:source-author'],
    preparers: ['synthetic:preparer'],
    assertions: {
      villageDesignation: {
        state: 'stated',
        value: 'Synthetic village in the original record',
        contentVersionId: 'synthetic:v1',
        locator: 'Synthetic row 7, village',
      },
      count: {
        state: 'stated',
        value: PopulationCount.from('900719925474099312345'),
        contentVersionId: 'synthetic:v1',
        locator: 'Synthetic row 7, population',
      },
      countingUnit: {
        state: 'stated',
        value: 'individuals',
        contentVersionId: 'synthetic:v1',
        locator: 'Synthetic column heading',
      },
      definition: absence(),
      coverage: absence(),
      referencePeriod: absence(),
    },
  };
  let now = Date.now();
  const state = {
    source: true,
    sourceValid: true,
    read: true,
    readValid: true,
    contentValid: true,
    assessorValid: true,
  };
  const order: string[] = [];
  const uses = new WeakMap<object, object>(),
    reads = new WeakMap<object, object>();
  const options: InitialPopulationProtectedEvidenceOptions = {
    work: iam.work,
    authentication: iam.auth,
    policy: iam.policy,
    assessor: {
      resolve: jest.fn(async () => resolved.principal),
      recheck: jest.fn(async () => state.assessorValid),
    },
    sourceUse: {
      evaluate: jest.fn(async (b) => {
        order.push('source-use');
        const decision = {};
        uses.set(decision, b);
        return state.source
          ? {
              status: 'allowed' as const,
              binding: b,
              decision,
              expiresAt: now + 60000,
            }
          : { status: 'denied' as const };
      }),
      recheck: jest.fn(async (d, b) => state.sourceValid && uses.get(d) === b),
    },
    readRights: {
      evaluate: jest.fn(async (request) => {
        order.push('read-rights');
        const decision = {};
        reads.set(decision, request);
        return state.read
          ? {
              status: 'allowed' as const,
              request,
              decision,
              expiresAt: now + 60000,
            }
          : { status: 'denied' as const };
      }),
      recheck: jest.fn(async (r, d) => state.readValid && reads.get(d) === r),
    },
    content: {
      read: jest.fn(async () => {
        order.push('content');
        return record;
      }),
      recognize: jest.fn(async (r) => r === record && state.contentValid),
    },
  };
  const query = jest.fn(async (sql: string) => {
    if (sql.includes('pg_backend_pid'))
      return [{ backend: 123, transaction: '456' }];
    if (sql.includes('AS evidence_now'))
      return [{ evidence_now: new Date(now) }];
    if (sql.includes('clock_timestamp')) return [{ checked_at: new Date(now) }];
    if (sql.includes('information_source')) {
      order.push('source-identity');
      return [{ id: binding.sourceId.value }];
    }
    return [];
  });
  function install(tx: TransactionContext) {
    const m = iam.work.manager(tx),
      connection = {};
    Object.assign(m, {
      query,
      connection,
      queryRunner: {
        manager: m,
        connection,
        isTransactionActive: true,
        isReleased: false,
      },
    });
    return m;
  }
  function request(
    evidence: NonNullable<
      Awaited<ReturnType<InitialPopulationProtectedEvidence['prepare']>>
    >,
  ): PopulationAssessmentRequest {
    return Object.freeze({
      binding,
      evidence,
      transaction: evidence.transaction,
      candidate: Object.freeze({
        id: binding.observationId,
        villageId: binding.villageId,
        count: PopulationCount.from('3'),
        referencePeriod: PopulationReferencePeriod.unknown(),
        source: PopulationSourceContext.traceable({
          sourceReference: 'Synthetic record',
          citationContext: 'Synthetic passage',
        }),
      }),
    });
  }
  return {
    ...iam,
    options,
    binding,
    record,
    state,
    query,
    order,
    install,
    request,
    assessor: resolved.principal,
    advance: () => {
      now += 120000;
    },
  };
}
import { VillageId } from '../src/modules/village/domain';
import { TransactionalCitationSourceUse } from '../src/modules/sources/infrastructure/citation-source-use';
import { createInitialPopulationCitationParticipation } from '../src/modules/sources/infrastructure/initial-population-citation-participation';
import { PostgresPopulationD11Audit } from '../src/modules/audit/infrastructure/postgres-population-d11-audit';

describe('Combined Citation and protected evidence Source-use', () => {
  it.each([
    'success',
    'read-denied',
    'assessor-denied',
    'missing',
    'copied',
    'event',
    'source-binding',
    'revoked',
    'expired',
    'final-revoked',
    'final-expired',
  ] as const)(
    '%s uses the original participation without another evaluation',
    async (mode) => {
      const f = await fixture();
      const initialAuthority = {
        evaluate: jest.fn(async (binding, source, tx) =>
          binding === f.binding
            ? f.options.sourceUse!.evaluate(source, tx)
            : { status: 'denied' as const },
        ),
        recheck: jest.fn(
          async (decision, binding, source, tx) =>
            binding === f.binding &&
            f.options.sourceUse!.recheck(decision, source, tx),
        ),
      };
      const shared = new TransactionalCitationSourceUse(
        f.auth,
        f.policy,
        f.work,
        f.options.sourceUse,
        initialAuthority,
      );
      const protectedEvidence = new InitialPopulationProtectedEvidence({
        ...f.options,
        sharedSourceUse: shared,
      });
      const bridge = protectedEvidence.citationEvidence();
      const audit = new PostgresPopulationD11Audit(f.auth, f.work);
      const register = jest.spyOn(f.work, 'registerAuthorization');
      let registrationsDuringEvidence = -1;
      const p = createInitialPopulationCitationParticipation({
        work: f.work,
        authentication: f.auth,
        policy: f.policy,
        sharedSourceUse: shared,
        sourceUse: initialAuthority,
        reservation: {
          lockAndAuthorize: async (binding) => ({ status: 'locked', binding }),
          stageConsumption: async () => async () => true,
        },
        audit,
        eventIds: { next: () => 'synthetic:event' },
        evidence: {
          prepare: async (context, tx) => {
            if (mode === 'read-denied') f.state.read = false;
            if (mode === 'assessor-denied') f.state.assessorValid = false;
            if (mode === 'revoked') f.state.sourceValid = false;
            if (mode === 'expired') f.advance();
            const before = register.mock.calls.length;
            const result = await bridge.prepare(
              mode === 'copied'
                ? Object.freeze({ ...context, handoff: { ...context.handoff } })
                : mode === 'missing'
                  ? Object.freeze({ ...context, handoff: undefined })
                  : mode === 'event'
                    ? Object.freeze({ ...context, eventId: 'different:event' })
                    : mode === 'source-binding'
                      ? Object.freeze({
                          ...context,
                          sourceUse: { ...context.sourceUse },
                        })
                      : context,
              tx,
            );
            registrationsDuringEvidence = register.mock.calls.length - before;
            return result;
          },
          recheck: (...args) => bridge.recheck(...args),
        },
      });
      let result: string | undefined;
      let rechecksAtPreparation = 0;
      await expect(
        f.work.run(async (tx) => {
          f.install(tx);
          await p.reservation.lockAndAuthorize(f.binding, tx);
          result = (await p.citation.prepare(f.binding, tx)).status;
          rechecksAtPreparation = jest.mocked(f.options.sourceUse!.recheck).mock
            .calls.length;
          if (mode === 'final-revoked') f.state.sourceValid = false;
          if (mode === 'final-expired') f.advance();
          if (mode === 'final-revoked' || mode === 'final-expired') {
            const finalCheck = register.mock.calls.at(-1)?.[1];
            expect(finalCheck).toBeDefined();
            await expect(finalCheck!()).rejects.toThrow();
          }
        }),
      ).rejects.toThrow(); // An unconsumed or denied required participant poisons the transaction.
      expect(result).toBe(
        ['success', 'final-revoked', 'final-expired'].includes(mode)
          ? 'prepared'
          : 'unavailable',
      );
      expect(f.options.sourceUse!.evaluate).toHaveBeenCalledTimes(1);
      expect(initialAuthority.evaluate).toHaveBeenCalledTimes(1);
      expect(initialAuthority.evaluate.mock.calls[0][0]).toBe(f.binding);
      expect(
        initialAuthority.recheck.mock.calls.every(
          (call) => call[1] === f.binding,
        ),
      ).toBe(true);
      if (mode === 'final-revoked' || mode === 'final-expired')
        expect(
          jest.mocked(f.options.sourceUse!.recheck).mock.calls.length,
        ).toBeGreaterThan(rechecksAtPreparation);
      if (['success', 'final-revoked', 'final-expired'].includes(mode)) {
        expect(f.options.content!.read).toHaveBeenCalledTimes(1);
        expect(registrationsDuringEvidence).toBe(1); // Protected-evidence finalization only.
      } else {
        expect(f.options.content!.read).not.toHaveBeenCalled();
      }
      expect(f.commits).not.toHaveBeenCalled();
    },
  );
});

describe('Bounded protected Population evidence', () => {
  it.each(['assessorValid', 'sourceValid', 'readValid'] as const)(
    'revocation of %s during recognition rejects both caught rechecks and final authorization',
    async (mode) => {
      for (const phase of ['caught', 'final'] as const) {
        const f = await fixture();
        const provider = new InitialPopulationProtectedEvidence(f.options);
        const recognize = f.options.content!.recognize;
        const assessor = jest.mocked(f.options.assessor!.recheck);
        const source = jest.mocked(f.options.sourceUse!.recheck);
        const rights = jest.mocked(f.options.readRights!.recheck);
        let armed = false,
          prepared = false,
          inspected = false,
          revoked = false,
          postRecognition = false,
          inFinal = false;
        let caughtResult: boolean | undefined;
        let boundaryCalls: number[] = [];
        f.options.content!.recognize = async (...args) => {
          const accepted = await recognize(...args);
          if (armed && !revoked) {
            revoked = true;
            boundaryCalls = [
              assessor.mock.calls.length,
              source.mock.calls.length,
              rights.mock.calls.length,
            ];
            f.state[mode] = false;
            postRecognition = accepted;
          }
          return accepted;
        };
        const operation = f.work.run(async (tx) => {
          f.install(tx);
          f.work.registerAuthorization(tx, async () => {
            inFinal = true;
          });
          const evidence = await provider.prepare(f.binding, tx);
          if (!evidence) return;
          prepared = true;
          inspected =
            (await provider.inspect(tx, f.request(evidence)))?.status ===
            'available';
          armed = true;
          if (phase === 'caught')
            caughtResult = await provider.recheckPrepared(tx, evidence);
        });
        await expect(operation).rejects.toThrow();
        expect(prepared).toBe(true);
        expect(inspected).toBe(true);
        expect(revoked).toBe(true);
        expect(postRecognition).toBe(true);
        if (phase === 'caught') expect(caughtResult).toBe(false);
        else expect(inFinal).toBe(true);
        const checks = {
          assessorValid: assessor,
          sourceValid: source,
          readValid: rights,
        };
        const index = { assessorValid: 0, sourceValid: 1, readValid: 2 }[mode];
        expect(checks[mode].mock.calls.length).toBeGreaterThan(
          boundaryCalls[index],
        );
        // The original decisions are retained; no new authority is issued.
        expect(f.options.assessor!.resolve).toHaveBeenCalledTimes(1);
        expect(f.options.sourceUse!.evaluate).toHaveBeenCalledTimes(1);
        expect(f.options.readRights!.evaluate).toHaveBeenCalledTimes(1);
        const sourceCalls = source.mock.calls;
        expect(
          sourceCalls.every(
            (call) =>
              call[0] === sourceCalls[0][0] && call[1] === sourceCalls[0][1],
          ),
        ).toBe(true);
        const readCalls = rights.mock.calls;
        expect(
          readCalls.every(
            (call) =>
              call[0] === readCalls[0][0] && call[1] === readCalls[0][1],
          ),
        ).toBe(true);
        expect(f.commits).not.toHaveBeenCalled();
      }
    },
  );
  it.each(['initial', 'final'] as const)(
    'rejects %s protected-read expiry while original Source-use remains valid',
    async (mode) => {
      const f = await fixture();
      const read = f.options.readRights!.evaluate,
        source = f.options.sourceUse!.evaluate;
      f.options.sourceUse!.evaluate = async (...args) => {
        const result = await source(...args);
        return result.status === 'allowed'
          ? { ...result, expiresAt: Date.now() + 1000000 }
          : result;
      };
      f.options.readRights!.evaluate = async (request) => {
        const result = await read(request);
        return result.status === 'allowed' && mode === 'initial'
          ? { ...result, expiresAt: Date.now() - 1000 }
          : result;
      };
      const provider = new InitialPopulationProtectedEvidence(f.options);
      let captured = false;
      await expect(
        f.work.run(async (tx) => {
          f.install(tx);
          captured = !!(await provider.prepare(f.binding, tx));
          if (mode === 'final') f.advance();
        }),
      ).rejects.toThrow();
      expect(captured).toBe(mode === 'final');
      expect(f.state.sourceValid).toBe(true);
      expect(f.state.readValid).toBe(true);
      if (mode === 'initial')
        expect(f.options.content!.read).not.toHaveBeenCalled();
      expect(f.commits).not.toHaveBeenCalled();
    },
  );
  it('pins the original read-rights provider despite later options substitution', async () => {
    const f = await fixture(),
      provider = new InitialPopulationProtectedEvidence(f.options);
    let captured = false;
    await expect(
      f.work.run(async (tx) => {
        f.install(tx);
        captured = !!(await provider.prepare(f.binding, tx));
        f.state.readValid = false;
        Object.assign(f.options, {
          readRights: {
            evaluate: async () => ({ status: 'denied' }),
            recheck: async () => true,
          },
        });
      }),
    ).rejects.toThrow();
    expect(captured).toBe(true);
    expect(f.commits).not.toHaveBeenCalled();
    expect(Object.isFrozen(f.options)).toBe(false);
  });
  it.each([
    'reservationId',
    'principal',
    'sourceId',
    'observationId',
    'villageId',
    'purpose',
  ] as const)(
    'rejects invalid initial %s before any protected operation',
    async (field) => {
      const f = await fixture(),
        provider = new InitialPopulationProtectedEvidence(f.options);
      const binding = Object.freeze({
        ...f.binding,
        [field]: field === 'reservationId' || field === 'purpose' ? ' ' : {},
      }) as InitialPopulationBinding;
      await expect(
        f.work.run(async (tx) => {
          f.install(tx);
          expect(await provider.prepare(binding, tx)).toBeUndefined();
        }),
      ).rejects.toThrow();
      expect(f.query).not.toHaveBeenCalled();
      expect(f.options.content!.read).not.toHaveBeenCalled();
    },
  );
  it.each(['source-use', 'read-right'] as const)(
    'rejects a substituted %s decision binding before content lookup',
    async (mode) => {
      const f = await fixture();
      let issued = false;
      if (mode === 'source-use')
        f.options.sourceUse!.evaluate = async (binding) => {
          issued = true;
          return {
            status: 'allowed',
            binding: { ...binding },
            decision: {},
            expiresAt: Date.now() + 60000,
          };
        };
      else
        f.options.readRights!.evaluate = async (request) => {
          issued = true;
          return {
            status: 'allowed',
            request: { ...request },
            decision: {},
            expiresAt: Date.now() + 60000,
          };
        };
      const provider = new InitialPopulationProtectedEvidence(f.options);
      await expect(
        f.work.run(async (tx) => {
          f.install(tx);
          expect(await provider.prepare(f.binding, tx)).toBeUndefined();
        }),
      ).rejects.toThrow();
      expect(issued).toBe(true);
      expect(f.options.content!.read).not.toHaveBeenCalled();
    },
  );
  it('recognizes provider-created immutable evidence independent of candidate count and retains original decisions', async () => {
    const f = await fixture(),
      provider = new InitialPopulationProtectedEvidence(f.options);
    const read = jest.spyOn(f.options.content!, 'read');
    const recognize = jest.spyOn(f.options.content!, 'recognize');
    const rights = jest.spyOn(f.options.readRights!, 'evaluate');
    await f.work.run(async (tx) => {
      f.install(tx);
      const e = await provider.prepare(
        f.binding,
        tx,
        'synthetic:planned-event',
      );
      expect(e).toBeDefined();
      if (!e) throw Error('Expected');
      const r = f.request(e);
      expect((await provider.inspect(tx, r))?.status).toBe('available');
      expect(e.snapshot.assertions.count).toMatchObject({
        state: 'stated',
        value: PopulationCount.from('900719925474099312345'),
      });
      expect(r.candidate.count.toString()).toBe('3');
      expect(Object.isFrozen(e.snapshot.assertions.count)).toBe(true);
      expect(e.snapshot.plannedCitationEventId).toBe('synthetic:planned-event');
      expect(await provider.recheckAssessmentEvidence(tx, r)).toBe(true);
      expect(Object.isFrozen(f.record)).toBe(false);
      expect(Object.isFrozen(f.record.assertions)).toBe(false);
      expect(Object.isFrozen(f.record.integrityProof)).toBe(false);
    });
    expect(f.order.indexOf('source-use')).toBeLessThan(
      f.order.indexOf('source-identity'),
    );
    expect(f.order.indexOf('read-rights')).toBeLessThan(
      f.order.indexOf('content'),
    );
    expect(f.options.sourceUse!.evaluate).toHaveBeenCalledTimes(1);
    expect(f.options.readRights!.evaluate).toHaveBeenCalledTimes(1);
    expect(f.commits).toHaveBeenCalledTimes(1);
    const access = read.mock.calls[0][2];
    expect(Object.isFrozen(access)).toBe(true);
    expect(access.request).toBe(rights.mock.calls[0][0]);
    expect(recognize.mock.calls.every((call) => call[2] === access)).toBe(true);
  });
  it('Source-use expiry during read-right evaluation prevents content access', async () => {
    const f = await fixture();
    const evaluate = f.options.readRights!.evaluate;
    let reached = false;
    f.options.readRights!.evaluate = async (req) => {
      reached = true;
      f.advance();
      return evaluate(req);
    };
    const provider = new InitialPopulationProtectedEvidence(f.options);
    await expect(
      f.work.run(async (tx) => {
        f.install(tx);
        expect(await provider.prepare(f.binding, tx)).toBeUndefined();
      }),
    ).rejects.toThrow();
    expect(reached).toBe(true);
    expect(f.options.content!.read).not.toHaveBeenCalled();
  });
  it.each(['backend', 'runner', 'connection'] as const)(
    'rejects final %s substitution after successful capture',
    async (mode) => {
      const f = await fixture(),
        provider = new InitialPopulationProtectedEvidence(f.options);
      let captured = false;
      await expect(
        f.work.run(async (tx) => {
          const manager = f.install(tx);
          captured = !!(await provider.prepare(f.binding, tx));
          if (mode === 'runner')
            Object.assign(manager, { queryRunner: { ...manager.queryRunner } });
          if (mode === 'connection') Object.assign(manager, { connection: {} });
          if (mode === 'backend') {
            const original = f.query.getMockImplementation()!;
            f.query.mockImplementation(async (sql) =>
              sql.includes('pg_backend_pid')
                ? [{ backend: 999, transaction: '456' }]
                : original(sql),
            );
          }
        }),
      ).rejects.toThrow();
      expect(captured).toBe(true);
      expect(f.commits).not.toHaveBeenCalled();
    },
  );
  it.each(['sourceUse', 'readRights', 'assessor', 'content'] as const)(
    'fails closed without %s',
    async (key) => {
      const f = await fixture();
      const provider = new InitialPopulationProtectedEvidence({
        ...f.options,
        [key]: undefined,
      });
      await expect(
        f.work.run(async (tx) => {
          f.install(tx);
          expect(await provider.prepare(f.binding, tx)).toBeUndefined();
        }),
      ).rejects.toThrow();
      expect(f.options.content!.read).not.toHaveBeenCalled();
      expect(f.commits).not.toHaveBeenCalled();
    },
  );
  it.each(['source', 'sourceValid', 'read', 'readValid'] as const)(
    'denies %s before protected content access',
    async (key) => {
      const f = await fixture();
      f.state[key] = false;
      const provider = new InitialPopulationProtectedEvidence(f.options);
      await expect(
        f.work.run(async (tx) => {
          f.install(tx);
          expect(await provider.prepare(f.binding, tx)).toBeUndefined();
        }),
      ).rejects.toThrow();
      expect(f.options.content!.read).not.toHaveBeenCalled();
      expect(f.commits).not.toHaveBeenCalled();
    },
  );
  it.each(['self', 'forged', 'author', 'preparer'] as const)(
    'rejects %s assessor identity without granting V authority',
    async (mode) => {
      const f = await fixture();
      if (mode === 'self')
        f.options.assessor!.resolve = async () => f.binding.principal;
      if (mode === 'forged')
        f.options.assessor!.resolve = async () => ({}) as never;
      if (mode === 'author')
        Object.assign(f.record, { authors: ['synthetic-assessor'] });
      if (mode === 'preparer')
        Object.assign(f.record, { preparers: ['synthetic-assessor'] });
      const provider = new InitialPopulationProtectedEvidence(f.options);
      await expect(
        f.work.run(async (tx) => {
          f.install(tx);
          expect(await provider.prepare(f.binding, tx)).toBeUndefined();
        }),
      ).rejects.toThrow();
      expect(f.commits).not.toHaveBeenCalled();
      if (mode === 'self' || mode === 'forged')
        expect(f.options.content!.read).not.toHaveBeenCalled();
    },
  );
  it.each([
    'locator',
    'extent',
    'version',
    'count',
    'definition',
    'coverage',
    'period',
  ] as const)('rejects invalid source assertion %s', async (mode) => {
    const f = await fixture();
    const a = f.record.assertions;
    if (mode === 'locator')
      Object.assign(a, { count: { ...a.count, locator: ' ' } });
    if (mode === 'extent')
      Object.assign(a, {
        referencePeriod: {
          state: 'not-stated',
          contentVersionId: 'synthetic:v1',
        },
      });
    if (mode === 'version')
      Object.assign(a, {
        referencePeriod: {
          state: 'not-stated',
          contentVersionId: 'substituted',
          inspectedExtent: 'Synthetic page',
        },
      });
    if (mode === 'count')
      Object.assign(a, {
        count: {
          state: 'stated',
          contentVersionId: 'synthetic:v1',
          locator: 'Synthetic row',
          value: 3,
        },
      });
    if (mode === 'definition' || mode === 'coverage' || mode === 'period')
      Object.assign(a, {
        [mode === 'period' ? 'referencePeriod' : mode]: {
          state: 'stated',
          contentVersionId: 'synthetic:v1',
          locator: 'Synthetic row',
          value: {},
        },
      });
    const provider = new InitialPopulationProtectedEvidence(f.options);
    await expect(
      f.work.run(async (tx) => {
        f.install(tx);
        expect(await provider.prepare(f.binding, tx)).toBeUndefined();
      }),
    ).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
  });
  it('retains native supplied definition coverage and absence extent without inferring a period', async () => {
    const f = await fixture();
    Object.assign(f.record.assertions, {
      definition: {
        state: 'stated',
        contentVersionId: 'synthetic:v1',
        locator: 'Synthetic heading',
        value: PopulationDefinition.from('Synthetic enumerated people'),
      },
      coverage: {
        state: 'stated',
        contentVersionId: 'synthetic:v1',
        locator: 'Synthetic heading',
        value: PopulationCoverage.from('Synthetic exact boundaries'),
      },
    });
    const provider = new InitialPopulationProtectedEvidence(f.options);
    await f.work.run(async (tx) => {
      f.install(tx);
      const e = await provider.prepare(f.binding, tx);
      if (!e) throw Error('Expected');
      expect(e.snapshot.assertions.referencePeriod).toEqual({
        state: 'not-stated',
        contentVersionId: 'synthetic:v1',
        inspectedExtent: 'Synthetic complete record, columns 1-6',
      });
      expect(e.snapshot.assertions.definition).toHaveProperty(
        'value.value',
        'Synthetic enumerated people',
      );
    });
  });
  it('surfaces source-known/candidate-unknown period discrepancy and prevents commit without rewriting candidate', async () => {
    const f = await fixture();
    Object.assign(f.record.assertions, {
      referencePeriod: {
        state: 'stated',
        contentVersionId: 'synthetic:v1',
        locator: 'Synthetic population period',
        value: PopulationReferencePeriod.known({
          value: '1900',
          precision: PopulationReferencePeriodPrecision.Year,
        }),
      },
    });
    const provider = new InitialPopulationProtectedEvidence(f.options);
    let discrepancy = false;
    await expect(
      f.work.run(async (tx) => {
        f.install(tx);
        const e = await provider.prepare(f.binding, tx);
        if (!e) throw Error('Expected');
        const r = f.request(e);
        discrepancy =
          (await provider.inspect(tx, r))?.status === 'clarification-required';
        expect(r.candidate.referencePeriod.isKnown).toBe(false);
      }),
    ).rejects.toThrow();
    expect(discrepancy).toBe(true);
    expect(f.commits).not.toHaveBeenCalled();
  });
  it.each([
    'copy',
    'version',
    'integrity',
    'custody',
    'reservation',
    'principal',
    'source',
    'observation',
    'village',
    'transaction',
  ] as const)(
    'rejects %s snapshot/envelope substitution and poisons caught failure',
    async (mode) => {
      const f = await fixture(),
        provider = new InitialPopulationProtectedEvidence(f.options);
      let rejected = false;
      await expect(
        f.work.run(async (tx) => {
          f.install(tx);
          const e = await provider.prepare(f.binding, tx);
          if (!e) throw Error('Expected');
          let changed = { ...e };
          if (mode === 'copy') changed = { ...e, snapshot: { ...e.snapshot } };
          if (['version', 'integrity', 'custody'].includes(mode))
            Object.assign(f.record, {
              [mode === 'version'
                ? 'contentVersionId'
                : mode === 'integrity'
                  ? 'integrityProof'
                  : 'custodyProof']: mode === 'version' ? 'substituted' : {},
            });
          if (
            [
              'reservation',
              'principal',
              'source',
              'observation',
              'village',
            ].includes(mode)
          )
            changed = {
              ...e,
              binding: Object.freeze({
                ...f.binding,
                [mode === 'reservation'
                  ? 'reservationId'
                  : mode === 'principal'
                    ? 'principal'
                    : mode === 'source'
                      ? 'sourceId'
                      : mode === 'observation'
                        ? 'observationId'
                        : 'villageId']: mode === 'reservation' ? 'other' : {},
              }) as InitialPopulationBinding,
            };
          if (mode === 'transaction')
            changed = { ...e, transaction: {} as TransactionContext };
          rejected = !(await provider.recheckPrepared(tx, changed));
        }),
      ).rejects.toThrow();
      expect(rejected).toBe(true);
      expect(f.commits).not.toHaveBeenCalled();
    },
  );
  it.each([
    'sourceValid',
    'readValid',
    'contentValid',
    'assessorValid',
    'expiry',
  ] as const)(
    'pure final revalidation rejects %s after successful capture',
    async (mode) => {
      const f = await fixture(),
        provider = new InitialPopulationProtectedEvidence(f.options);
      let prepared = false;
      let registrations = 0;
      const normal = jest.spyOn(f.work, 'register'),
        final = jest.spyOn(f.work, 'registerAuthorization');
      await expect(
        f.work.run(async (tx) => {
          f.install(tx);
          prepared = !!(await provider.prepare(f.binding, tx));
          registrations = normal.mock.calls.length + final.mock.calls.length;
          if (mode === 'expiry') f.advance();
          else f.state[mode] = false;
        }),
      ).rejects.toThrow();
      expect(prepared).toBe(true);
      expect(normal.mock.calls.length + final.mock.calls.length).toBe(
        registrations,
      );
      expect(f.options.sourceUse!.evaluate).toHaveBeenCalledTimes(1);
      expect(f.options.readRights!.evaluate).toHaveBeenCalledTimes(1);
    },
  );
  it('rejects foreign and closed transaction participation', async () => {
    const f = await fixture(),
      provider = new InitialPopulationProtectedEvidence(f.options);
    expect(
      await provider.prepare(f.binding, {} as TransactionContext),
    ).toBeUndefined();
    let e: Awaited<ReturnType<typeof provider.prepare>>;
    await f.work.run(async (tx) => {
      f.install(tx);
      e = await provider.prepare(f.binding, tx);
    });
    expect(e).toBeDefined();
    expect(await provider.recheckPrepared(e!.transaction, e!)).toBe(false);
  });
  it('rejects candidate substitution with the original snapshot after inspection', async () => {
    const f = await fixture(),
      provider = new InitialPopulationProtectedEvidence(f.options);
    let rejected = false;
    await expect(
      f.work.run(async (tx) => {
        f.install(tx);
        const e = await provider.prepare(f.binding, tx);
        if (!e) throw Error('Expected');
        const r = f.request(e);
        expect((await provider.inspect(tx, r))?.status).toBe('available');
        rejected = !(await provider.recheckAssessmentEvidence(tx, {
          ...r,
          candidate: { ...r.candidate, count: PopulationCount.from('4') },
        }));
      }),
    ).rejects.toThrow();
    expect(rejected).toBe(true);
  });
  it('rejects an evidence accessor without invoking it', async () => {
    const f = await fixture(),
      provider = new InitialPopulationProtectedEvidence(f.options),
      getter = jest.fn();
    Object.defineProperty(f.record, 'evidenceId', { get: getter });
    await expect(
      f.work.run(async (tx) => {
        f.install(tx);
        expect(await provider.prepare(f.binding, tx)).toBeUndefined();
      }),
    ).rejects.toThrow();
    expect(getter).not.toHaveBeenCalled();
  });
  it.each(['count', 'definition', 'coverage', 'referencePeriod'] as const)(
    'rejects same-request candidate %s mutation at the fingerprint boundary',
    async (field) => {
      const f = await fixture(),
        provider = new InitialPopulationProtectedEvidence(f.options);
      let mismatch = false,
        captured = false;
      await expect(
        f.work.run(async (tx) => {
          f.install(tx);
          const e = await provider.prepare(f.binding, tx);
          if (!e) throw Error('Expected');
          const base = f.request(e),
            mutable = { ...base.candidate };
          const request = Object.freeze({ ...base, candidate: mutable });
          expect((await provider.inspect(tx, request))?.status).toBe(
            'available',
          );
          captured = true;
          const replacement =
            field === 'count'
              ? PopulationCount.from('4')
              : field === 'definition'
                ? PopulationDefinition.from('Synthetic changed definition')
                : field === 'coverage'
                  ? PopulationCoverage.from('Synthetic changed coverage')
                  : PopulationReferencePeriod.known({
                      value: '1900',
                      precision: PopulationReferencePeriodPrecision.Year,
                    });
          Object.assign(mutable, { [field]: replacement });
          expect(request.candidate).toBe(mutable);
          expect(request.evidence).toBe(e);
          expect(request.evidence.snapshot).toBe(e.snapshot);
          mismatch = !(await provider.recheckAssessmentEvidence(tx, request));
        }),
      ).rejects.toThrow();
      expect(captured).toBe(true);
      expect(mismatch).toBe(true);
      expect(
        f.state.sourceValid &&
          f.state.readValid &&
          f.state.contentValid &&
          f.state.assessorValid,
      ).toBe(true);
      expect(f.commits).not.toHaveBeenCalled();
    },
  );
  it('forged invoking context cannot cancel a recognized original owner', async () => {
    const f = await fixture(),
      provider = new InitialPopulationProtectedEvidence(f.options);
    await f.work.run(async (tx) => {
      f.install(tx);
      const e = await provider.prepare(f.binding, tx);
      if (!e) throw Error('Expected');
      expect(await provider.recheckPrepared({} as TransactionContext, e)).toBe(
        false,
      );
      expect(await provider.recheckPrepared(tx, e)).toBe(true);
    });
    expect(f.commits).toHaveBeenCalledTimes(1);
  });
  it('verified invoking owner is poisoned without poisoning a distinct snapshot owner', async () => {
    const f = await fixture(),
      provider = new InitialPopulationProtectedEvidence(f.options);
    let rejected = false,
      invokingFailed = false;
    await f.work.run(async (tx) => {
      f.install(tx);
      const e = await provider.prepare(f.binding, tx);
      if (!e) throw Error('Expected');
      try {
        await f.work.run(async (other) => {
          f.install(other);
          rejected = !(await provider.recheckPrepared(other, e));
        });
      } catch (error) {
        invokingFailed =
          error instanceof Error && error.name === 'AuthorizationDeniedError';
      }
      expect(rejected).toBe(true);
      expect(invokingFailed).toBe(true);
      expect(await provider.recheckPrepared(tx, e)).toBe(true);
    });
    expect(f.commits).toHaveBeenCalledTimes(1);
  });

  it.each(['integrityProof', 'custodyProof'] as const)(
    'delegates internal %s recognition to its original content issuer',
    async (field) => {
      const f = await fixture();
      const original = f.record[field];
      Object.assign(original, { valid: true });
      const recognize = f.options.content!.recognize;
      let invalidSeen = false,
        captured = false;
      f.options.content!.recognize = async (...args) => {
        const valid = (args[0][field] as { valid: boolean }).valid;
        if (!valid) invalidSeen = true;
        return valid && (await recognize(...args));
      };
      const provider = new InitialPopulationProtectedEvidence(f.options);
      await expect(
        f.work.run(async (tx) => {
          f.install(tx);
          captured = !!(await provider.prepare(f.binding, tx));
          Object.assign(original, { valid: false });
        }),
      ).rejects.toThrow();
      expect(captured).toBe(true);
      expect(f.record[field]).toBe(original);
      expect(invalidSeen).toBe(true);
      expect(f.commits).not.toHaveBeenCalled();
    },
  );
});
