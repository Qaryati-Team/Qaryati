import type { DataSource, EntityManager } from 'typeorm';
import { AuthorizationDeniedError } from '../src/modules/identity/domain/authorization';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import type {
  CorrectionParticipation,
  PopulationCorrectionEffects,
  PopulationCorrectionSourceUse,
  PopulationCorrectionStage,
} from '../src/modules/population/application/population-correction.ports';
import { PopulationObservationMapper } from '../src/modules/population/infrastructure/persistence/population-observation.mapper';
import { TypeOrmPopulationSuccessorRepository } from '../src/modules/population/infrastructure/persistence/typeorm-population-successor.repository';
import {
  claimPopulationCorrectionStage,
  PopulationCorrectionHost,
  recognizePopulationCorrection,
} from '../src/modules/population/infrastructure/population-correction-host';
import { PolicyPopulationAuthorization } from '../src/modules/population/infrastructure/population-policy.adapter';
import { SourceId } from '../src/modules/sources/domain';
import { identityFixture } from './support/identity-fixture';

const observation = () =>
  PopulationObservationMapper.toDomain({
    id: 'observation',
    villageId: 'village',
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
  });

async function fixture() {
  const identity = await identityFixture();
  let nextBackend = 0;
  const source = {
    async transaction(
      _isolation: string,
      run: (manager: EntityManager) => Promise<unknown>,
    ) {
      const backend = ++nextBackend;
      const connection = {};
      const runner = {
        manager: {},
        connection,
        isReleased: false,
        isTransactionActive: true,
      };
      const manager = {
        connection,
        queryRunner: runner,
        query: jest.fn(async (sql: string) =>
          sql.includes('pg_backend_pid')
            ? [{ backend, xid: String(backend) }]
            : [],
        ),
      };
      runner.manager = manager;
      try {
        return await run(manager as unknown as EntityManager);
      } finally {
        runner.isTransactionActive = false;
      }
    },
  };
  const work = new IdentityUnitOfWork(source as unknown as DataSource);
  const evaluate = jest.fn(async () => ({ effect: 'allow' as const }));
  const recheck = jest.fn(async () => true);
  const prepare = jest.fn<
    ReturnType<PopulationCorrectionSourceUse['prepare']>,
    Parameters<PopulationCorrectionSourceUse['prepare']>
  >(async (request) => ({ request, expectedEvidenceVersion: 17, recheck }));
  const stage = jest.fn<
    ReturnType<PopulationCorrectionStage['stage']>,
    Parameters<PopulationCorrectionStage['stage']>
  >(async (handle, binding, tx) => {
    if (!(await claimPopulationCorrectionStage(handle, tx, binding, work)))
      throw new Error('Cannot stage.');
    return binding.plannedSuccessor;
  });
  const append = jest.fn<
    ReturnType<PopulationCorrectionEffects['append']>,
    Parameters<PopulationCorrectionEffects['append']>
  >(async () => {});
  const host = new PopulationCorrectionHost(
    work,
    identity.auth,
    new PolicyPopulationAuthorization({
      evaluate,
      deny: () => ({ effect: 'deny' }),
    }),
    { prepare },
    { stage },
    { append },
  );
  const candidate = observation();
  const sourceId = SourceId.from('typed-source');
  const execute = () =>
    host.execute(
      candidate,
      sourceId,
      4,
      '  Synthetic correction  ',
      identity.resolved.context,
    );
  return {
    work,
    evaluate,
    prepare,
    recheck,
    stage,
    append,
    candidate,
    sourceId,
    execute,
  };
}

describe('Population correction host foundation', () => {
  it('binds the trusted preparation and registers the original recheck once', async () => {
    const f = await fixture();
    const register = jest.spyOn(f.work, 'registerAuthorization');
    await expect(f.execute()).resolves.toBe(5);
    expect(f.evaluate).toHaveBeenCalledTimes(1);
    expect(f.prepare).toHaveBeenCalledTimes(1);
    expect(f.stage).toHaveBeenCalledTimes(1);
    expect(f.append).toHaveBeenCalledTimes(1);
    expect(register).toHaveBeenCalledTimes(1);
    expect(f.recheck).toHaveBeenCalledTimes(1);
    const [handle, binding, tx] = f.stage.mock.calls[0];
    expect(f.prepare).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: 'synthetic-principal',
        sourceId: f.sourceId,
        purpose: 'population-correction-citation',
        expectedPredecessor: 4,
        plannedSuccessor: 5,
        reason: 'Synthetic correction',
        candidate: f.candidate,
        eventId: expect.any(String),
      }),
      tx,
    );
    expect(binding.candidate).toBe(f.candidate);
    expect(binding.sourceId).toBe(f.sourceId);
    expect(binding.expectedEvidenceVersion).toBe(17);
    expect(f.append).toHaveBeenCalledWith(handle, binding, tx);
    const manager = jest.spyOn(f.work, 'manager');
    await expect(
      recognizePopulationCorrection(handle, tx, binding),
    ).resolves.toBeUndefined();
    expect(manager).not.toHaveBeenCalled();
  });

  it('rejects copied and foreign handles without touching either unit', async () => {
    const f = await fixture();
    const repo = new TypeOrmPopulationSuccessorRepository(f.work);
    f.append.mockImplementation(async (handle, binding, tx) => {
      const manager = jest.spyOn(f.work, 'manager');
      const deny = jest.spyOn(f.work, 'deny');
      try {
        await expect(
          recognizePopulationCorrection({ ...handle }, tx, binding),
        ).resolves.toBeUndefined();
        await f.work.run(async (foreign) => {
          await expect(
            recognizePopulationCorrection(handle, foreign, binding),
          ).resolves.toBeUndefined();
          await expect(
            repo.stage(handle, binding, foreign),
          ).rejects.toMatchObject({ outcome: 'denied' });
          await expect(
            repo.stage({} as CorrectionParticipation, binding, foreign),
          ).rejects.toMatchObject({ outcome: 'denied' });
          expect(manager).not.toHaveBeenCalled();
          expect(deny).not.toHaveBeenCalled();
        });
      } finally {
        manager.mockRestore();
        deny.mockRestore();
      }
    });
    await expect(f.execute()).resolves.toBe(5);
  });

  it('marks the owner rollback-only when effects handle a substituted binding denial', async () => {
    const f = await fixture();
    f.append.mockImplementation(async (handle, binding, tx) => {
      const substituted = { ...binding, candidate: observation() };
      await expect(
        recognizePopulationCorrection(handle, tx, substituted),
      ).resolves.toBeUndefined();
    });
    await expect(f.execute()).rejects.toThrow(AuthorizationDeniedError);
  });

  it('marks the owner rollback-only on replay even if the staging error is caught', async () => {
    const f = await fixture();
    const repo = new TypeOrmPopulationSuccessorRepository(f.work);
    f.append.mockImplementation(async (handle, binding, tx) => {
      await expect(repo.stage(handle, binding, tx)).rejects.toMatchObject({
        outcome: 'denied',
      });
    });
    await expect(f.execute()).rejects.toThrow('Authorization denied.');
  });

  it('rejects a substituted physical transaction and poisons the owner even if caught', async () => {
    const f = await fixture();
    f.append.mockImplementation(async (handle, binding, tx) => {
      jest
        .mocked(f.work.manager(tx).query)
        .mockResolvedValueOnce([{ backend: 999, xid: '999' }]);
      await expect(
        recognizePopulationCorrection(handle, tx, binding),
      ).rejects.toThrow('Correction transaction changed.');
    });
    await expect(f.execute()).rejects.toThrow('Authorization denied.');
  });

  it('rejects an absent preparation and an invalid watermark before staging', async () => {
    const f = await fixture();
    f.prepare.mockResolvedValueOnce(undefined);
    await expect(f.execute()).rejects.toThrow(
      'Correction preparation unavailable.',
    );
    f.prepare.mockImplementationOnce(async (request) => ({
      request,
      expectedEvidenceVersion: -1,
      recheck: f.recheck,
    }));
    await expect(f.execute()).rejects.toThrow(
      'Correction preparation mismatch.',
    );
    expect(f.stage).not.toHaveBeenCalled();
    expect(f.append).not.toHaveBeenCalled();
  });

  it('refuses completion after the original Source-use decision is revoked', async () => {
    const f = await fixture();
    f.recheck.mockResolvedValueOnce(false);
    await expect(f.execute()).rejects.toThrow(
      'Correction Source-use expired or revoked.',
    );
    expect(f.recheck).toHaveBeenCalledTimes(1);
  });
});
