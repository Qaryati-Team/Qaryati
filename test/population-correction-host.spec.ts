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
  const candidate = observation();
  const persisted = {
    ...PopulationObservationMapper.toRow(candidate),
    revision: 5,
    head: 5,
    writtenHere: true,
  };
  const readSuccessor = jest.fn(
    (): (Omit<typeof persisted, 'head'> & { head: number | null })[] => [
      persisted,
    ],
  );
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
        query: jest.fn(async (sql: string) => {
          if (sql.includes('pg_backend_pid'))
            return [{ backend, xid: String(backend) }];
          if (sql.includes('FROM population_revision r'))
            return readSuccessor();
          return [];
        }),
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
    persisted,
    readSuccessor,
    candidate,
    sourceId,
    execute,
  };
}

describe('Population correction host foundation', () => {
  it('binds the trusted preparation and registers the original recheck once', async () => {
    const f = await fixture();
    const register = jest.spyOn(f.work, 'registerAuthorization');
    f.append.mockImplementation(async (handle, binding, tx) => {
      expect(f.readSuccessor).toHaveBeenCalledTimes(1);
      await expect(
        recognizePopulationCorrection(handle, tx, binding, f.work),
      ).resolves.toBe(binding);
    });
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
      recognizePopulationCorrection(handle, tx, binding, f.work),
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
          recognizePopulationCorrection({ ...handle }, tx, binding, f.work),
        ).resolves.toBeUndefined();
        await f.work.run(async (foreign) => {
          await expect(
            recognizePopulationCorrection(handle, foreign, binding, f.work),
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

  it.each(['recognition', 'stage claim'] as const)(
    'rejects a wrong UoW on %s and prevents commit even when handled',
    async (operation) => {
      const f = await fixture();
      const { work: unrelated } = await fixture();
      const wrongManager = jest.spyOn(unrelated, 'manager');
      const wrongDeny = jest.spyOn(unrelated, 'deny');
      const ownerDeny = jest.spyOn(f.work, 'deny');

      f.append.mockImplementation(async (handle, binding, tx) => {
        await unrelated.run(async () => {
          const ownerManager = jest.spyOn(f.work, 'manager').mockClear();
          try {
            if (operation === 'recognition') {
              await expect(
                recognizePopulationCorrection(handle, tx, binding, unrelated),
              ).resolves.toBeUndefined();
            } else {
              await expect(
                claimPopulationCorrectionStage(handle, tx, binding, unrelated),
              ).resolves.toBe(false);
            }
            expect(ownerManager).not.toHaveBeenCalled();
            expect(ownerDeny).toHaveBeenCalledTimes(1);
            expect(ownerDeny).toHaveBeenCalledWith(tx);
          } finally {
            ownerManager.mockRestore();
          }
        });
      });
      await expect(f.execute()).rejects.toThrow(AuthorizationDeniedError);
      expect(wrongManager).not.toHaveBeenCalled();
      expect(wrongDeny).not.toHaveBeenCalled();
    },
  );

  it('denies a wrong UoW before the first stage claim and blocks commit after legitimate staging', async () => {
    const f = await fixture();
    const { work: unrelated } = await fixture();
    const stage = f.stage.getMockImplementation()!;
    const ownerDeny = jest.spyOn(f.work, 'deny');
    const unrelatedDeny = jest.spyOn(unrelated, 'deny');
    const unrelatedManager = jest.spyOn(unrelated, 'manager');

    f.stage.mockImplementation(async (handle, binding, tx) => {
      await unrelated.run(async () => {
        const ownerManager = jest.spyOn(f.work, 'manager').mockClear();
        try {
          await expect(
            claimPopulationCorrectionStage(handle, tx, binding, unrelated),
          ).resolves.toBe(false);
          expect(ownerManager).not.toHaveBeenCalled();
          expect(unrelatedManager).not.toHaveBeenCalled();
          expect(ownerDeny).toHaveBeenCalledTimes(1);
          expect(ownerDeny).toHaveBeenCalledWith(tx);
          expect(unrelatedDeny).not.toHaveBeenCalled();
        } finally {
          ownerManager.mockRestore();
        }
      });

      return stage(handle, binding, tx);
    });

    await expect(f.execute()).rejects.toThrow(AuthorizationDeniedError);
    expect(f.readSuccessor).toHaveBeenCalledTimes(1);
    expect(f.append).toHaveBeenCalledTimes(1);
    expect(ownerDeny).toHaveBeenCalledTimes(1);
  });

  it('marks the owner rollback-only when effects handle a substituted binding denial', async () => {
    const f = await fixture();
    f.append.mockImplementation(async (handle, binding, tx) => {
      const substituted = { ...binding, candidate: observation() };
      await expect(
        recognizePopulationCorrection(handle, tx, substituted, f.work),
      ).resolves.toBeUndefined();
    });
    await expect(f.execute()).rejects.toThrow(AuthorizationDeniedError);
  });

  it('denies effects recognition while the stage claim is still in progress', async () => {
    const f = await fixture();
    const stage = f.stage.getMockImplementation()!;
    f.stage.mockImplementation(async (handle, binding, tx) => {
      const revision = await stage(handle, binding, tx);
      const manager = jest.spyOn(f.work, 'manager');
      try {
        await expect(
          recognizePopulationCorrection(handle, tx, binding, f.work),
        ).resolves.toBeUndefined();
        expect(manager).not.toHaveBeenCalled();
        expect(f.readSuccessor).not.toHaveBeenCalled();
        expect(f.append).not.toHaveBeenCalled();
      } finally {
        manager.mockRestore();
      }
      return revision;
    });
    await expect(f.execute()).rejects.toThrow(AuthorizationDeniedError);
  });

  it.each([
    ['missing successor', undefined, 'Correction successor is missing.'],
    ['wrong revision', { revision: 4 }, 'Correction successor mismatch.'],
    [
      'wrong candidate',
      { populationCount: '11' },
      'Correction successor mismatch.',
    ],
    [
      'wrong candidate context',
      { contextualEvidence: 'sufficient' },
      'Correction successor mismatch.',
    ],
    ['stale head', { head: 4 }, 'Correction head mismatch.'],
    ['missing head', { head: null }, 'Correction head mismatch.'],
    [
      'previously committed rows',
      { writtenHere: false },
      'Correction successor was not written in this transaction.',
    ],
  ] as const)(
    'rejects %s after stage returns and before effects',
    async (_case, override, error) => {
      const f = await fixture();
      f.readSuccessor.mockReturnValueOnce(
        override ? [{ ...f.persisted, ...override }] : [],
      );
      const deny = jest.spyOn(f.work, 'deny');
      await expect(f.execute()).rejects.toThrow(error);
      expect(f.stage).toHaveBeenCalledTimes(1);
      expect(f.readSuccessor).toHaveBeenCalledTimes(1);
      expect(deny).toHaveBeenCalledWith(f.stage.mock.calls[0][2]);
      expect(f.append).not.toHaveBeenCalled();
      expect(f.recheck).not.toHaveBeenCalled();
    },
  );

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
        recognizePopulationCorrection(handle, tx, binding, f.work),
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
