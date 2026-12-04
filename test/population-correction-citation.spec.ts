import type { DataSource, EntityManager } from 'typeorm';
import { AuthorizationDeniedError } from '../src/modules/identity/domain/authorization';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import type { PopulationCorrectionPreparation } from '../src/modules/population/application/population-correction.ports';
import { PopulationObservationMapper } from '../src/modules/population/infrastructure/persistence/population-observation.mapper';
import type { PopulationCorrectionSourceUseAuthority } from '../src/modules/sources/application/population-correction-citation.ports';
import { SourceId } from '../src/modules/sources/domain';
import { PreparePopulationCorrectionSourceUse } from '../src/modules/sources/infrastructure/population-correction-citation';
import { identityFixture } from './support/identity-fixture';

async function fixture() {
  const identity = await identityFixture();
  const request: PopulationCorrectionPreparation = Object.freeze({
    principal: identity.resolved.principal,
    actorId: 'synthetic-principal',
    sourceId: SourceId.from('synthetic:source'),
    purpose: 'population-correction-citation',
    candidate: PopulationObservationMapper.toDomain({
      id: 'synthetic:observation',
      villageId: 'synthetic:village',
      populationCount: '10',
      referencePeriodState: 'known',
      referencePeriodValue: '2024',
      referencePeriodPrecision: 'year',
      sourceState: 'unknown',
      sourceReference: null,
      citationContext: null,
      contextualEvidence: 'insufficient',
      definition: null,
      coverage: null,
    }),
    expectedPredecessor: 1,
    plannedSuccessor: 2,
    eventId: 'synthetic:event',
    reason: 'Synthetic correction',
  });
  const state = {
    version: null as string | null,
    events: '0',
    beyondHead: false,
  };
  let now = 100;
  const query = jest.fn(async (sql: string) => {
    if (sql.includes('clock_timestamp')) return [{ now: new Date(now) }];
    if (sql.includes('FROM information_source'))
      return [{ id: request.sourceId.value }];
    if (sql.includes('LEFT JOIN population_citation_head')) return [state];
    return [];
  });
  const work = new IdentityUnitOfWork({
    transaction: async (
      _level: string,
      fn: (manager: EntityManager) => Promise<unknown>,
    ) =>
      fn({
        query,
        queryRunner: { isTransactionActive: true },
      } as unknown as EntityManager),
  } as DataSource);
  const decision = Object.freeze({});
  const provider: jest.Mocked<PopulationCorrectionSourceUseAuthority> = {
    evaluate: jest.fn<
      ReturnType<PopulationCorrectionSourceUseAuthority['evaluate']>,
      Parameters<PopulationCorrectionSourceUseAuthority['evaluate']>
    >(async (binding) => ({
      binding,
      decision,
      expiresAt: 200,
    })),
    recheck: jest.fn<
      ReturnType<PopulationCorrectionSourceUseAuthority['recheck']>,
      Parameters<PopulationCorrectionSourceUseAuthority['recheck']>
    >(async () => true),
  };
  const evaluate = jest
    .spyOn(identity.policy, 'evaluate')
    .mockResolvedValue({ effect: 'allow' });
  const register = jest.spyOn(work, 'registerAuthorization');
  return {
    request,
    work,
    state,
    query,
    decision,
    provider,
    evaluate,
    register,
    setNow: (value: number) => {
      now = value;
    },
    prepare: new PreparePopulationCorrectionSourceUse(
      work,
      identity.auth,
      identity.policy,
      provider,
    ),
    withoutAuthority: new PreparePopulationCorrectionSourceUse(
      work,
      identity.auth,
      identity.policy,
      undefined as unknown as PopulationCorrectionSourceUseAuthority,
    ),
  };
}

describe('Population correction Source-use', () => {
  it('binds the original request, calls exact-object Attribution W and Source-use once, and leaves registration to the host', async () => {
    const f = await fixture();
    await f.work.run(async (tx) => {
      const prepared = await f.prepare.prepare(f.request, tx);
      expect(prepared?.request).toBe(f.request);
      expect(prepared?.expectedEvidenceVersion).toBe(0);
      expect(f.evaluate).toHaveBeenCalledTimes(1);
      expect(f.evaluate).toHaveBeenCalledWith(
        {
          operation: 'Maintain Source Attribution',
          permission: 'W',
          informationType: 'Source Attribution',
          scope: {
            kind: 'object',
            villageId: 'synthetic:village',
            objectType: 'population-observation',
            objectId: 'synthetic:observation',
          },
        },
        { principal: f.request.principal, transaction: tx },
      );
      const [binding, authorityTx] = f.provider.evaluate.mock.calls[0];
      expect(binding.request).toBe(f.request);
      expect(binding.expectedEvidenceVersion).toBe(0);
      expect(Object.isFrozen(binding)).toBe(true);
      expect(authorityTx).toBe(tx);
      expect(f.provider.recheck).not.toHaveBeenCalled();
      expect(f.register).not.toHaveBeenCalled();
      await expect(prepared?.recheck()).resolves.toBe(true);
      expect(f.provider.recheck).toHaveBeenCalledWith(f.decision, binding, tx);
      expect(f.provider.recheck.mock.calls[0][1]).toBe(binding);
      expect(f.provider.evaluate).toHaveBeenCalledTimes(1);
      expect(f.evaluate).toHaveBeenCalledTimes(1);
    });
  });

  it.each(['wrong purpose', 'wrong actor', 'missing authority'] as const)(
    'denies %s before Attribution W or protected SQL',
    async (reason) => {
      const f = await fixture();
      const request =
        reason === 'wrong purpose'
          ? (Object.freeze({
              ...f.request,
              purpose: 'citation-attachment',
            }) as unknown as PopulationCorrectionPreparation)
          : reason === 'wrong actor'
            ? Object.freeze({ ...f.request, actorId: 'substituted' })
            : f.request;
      const service =
        reason === 'missing authority' ? f.withoutAuthority : f.prepare;
      await expect(
        f.work.run(async (tx) => {
          await expect(service.prepare(request, tx)).resolves.toBeUndefined();
        }),
      ).rejects.toThrow(AuthorizationDeniedError);
      expect(f.evaluate).not.toHaveBeenCalled();
      expect(f.provider.evaluate).not.toHaveBeenCalled();
      expect(f.query).not.toHaveBeenCalled();
    },
  );

  it('uses the persisted watermark and rejects an orphaned or inconsistent event stream', async () => {
    const f = await fixture();
    Object.assign(f.state, { version: '2', events: '2' });
    await f.work.run(async (tx) => {
      const prepared = await f.prepare.prepare(f.request, tx);
      const [binding] = f.provider.evaluate.mock.calls[0];
      expect(prepared?.expectedEvidenceVersion).toBe(2);
      expect(binding.expectedEvidenceVersion).toBe(2);
      // The owning append can advance the stored head. Recheck retains its original
      // pre-write watermark and decision instead of treating the new head as input.
      Object.assign(f.state, { version: '3', events: '3' });
      await expect(prepared?.recheck()).resolves.toBe(true);
      const [decision, recheckedBinding, recheckedTx] =
        f.provider.recheck.mock.calls[0];
      expect(decision).toBe(f.decision);
      expect(recheckedBinding).toBe(binding);
      expect(recheckedBinding.expectedEvidenceVersion).toBe(2);
      expect(recheckedTx).toBe(tx);
    });
    f.state.events = '2';
    for (const version of [null, '1']) {
      f.state.version = version;
      await expect(
        f.work.run(async (tx) => {
          await expect(
            f.prepare.prepare(f.request, tx),
          ).resolves.toBeUndefined();
        }),
      ).rejects.toThrow(AuthorizationDeniedError);
    }
    expect(f.provider.evaluate).toHaveBeenCalledTimes(1);
    expect(f.evaluate).toHaveBeenCalledTimes(3);
  });

  it('rejects a decision returned with a substituted evidence watermark', async () => {
    const f = await fixture();
    Object.assign(f.state, { version: '2', events: '2' });
    f.provider.evaluate.mockImplementationOnce(async (binding) => ({
      binding: Object.freeze({ ...binding, expectedEvidenceVersion: 3 }),
      decision: f.decision,
      expiresAt: 200,
    }));
    await expect(
      f.work.run(async (tx) => {
        await expect(f.prepare.prepare(f.request, tx)).resolves.toBeUndefined();
      }),
    ).rejects.toThrow(AuthorizationDeniedError);
    expect(f.provider.evaluate.mock.calls[0][0].expectedEvidenceVersion).toBe(
      2,
    );
    expect(f.provider.recheck).not.toHaveBeenCalled();
  });

  it.each(['expiry', 'revocation'] as const)(
    'rejects original-decision %s even if the caller ignores false',
    async (failure) => {
      const f = await fixture();
      await expect(
        f.work.run(async (tx) => {
          const result = await f.prepare.prepare(f.request, tx);
          expect(result?.request).toBe(f.request);
          if (failure === 'expiry') f.setNow(200);
          else f.provider.recheck.mockResolvedValueOnce(false);
          await expect(result?.recheck()).resolves.toBe(false);
        }),
      ).rejects.toThrow(AuthorizationDeniedError);
      expect(f.provider.evaluate).toHaveBeenCalledTimes(1);
      expect(f.provider.recheck).toHaveBeenCalledTimes(1);
    },
  );
});
