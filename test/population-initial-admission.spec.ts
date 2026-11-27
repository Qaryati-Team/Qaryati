import type {
  InitialPopulationBinding,
  InitialPopulationCitation,
  InitialPopulationReservation,
  InitialPopulationTransactions,
  TransactionContext,
  TrustedExecutionContext,
  TrustedPrincipal,
} from '../src/modules/population/application';
import {
  AdmitPopulationObservationHandler,
  type AdmitPopulationObservationCommand,
} from '../src/modules/population/application';
import {
  PopulationContextEvidenceAssessment,
  PopulationObservation,
  PopulationObservationId,
  PopulationReferencePeriodPrecision,
  PopulationSubmissionIntent,
} from '../src/modules/population/domain';
import { SourceId } from '../src/modules/sources/domain/source-id';
import { VillageId } from '../src/modules/village/domain';

const principal = Object.freeze({}) as TrustedPrincipal;
const context = Object.freeze({}) as TrustedExecutionContext;
const transaction = Object.freeze({}) as TransactionContext;
const command: AdmitPopulationObservationCommand = {
  intent: PopulationSubmissionIntent.NewObservation,
  villageId: 'fixture-village',
  count: '123',
  referencePeriod: {
    state: 'known',
    value: '2000',
    precision: PopulationReferencePeriodPrecision.Year,
  },
  source: {
    state: 'traceable',
    sourceReference: 'independent asserted context',
    citationContext: 'asserted locator',
  },
  contextualEvidence: PopulationContextEvidenceAssessment.Sufficient,
  changeReason: 'Synthetic admission',
};

function setup() {
  const calls: string[] = [];
  const checks: (() => Promise<boolean>)[] = [];
  let stored: PopulationObservation | undefined;
  const unitOfWork: InitialPopulationTransactions = {
    async run(work) {
      calls.push('begin');
      const result = await work(transaction);
      calls.push('deferred constraints');
      for (const check of checks) {
        if (!(await check())) throw new Error('Commit denied.');
      }
      calls.push('commit');
      return result;
    },
    registerFinalRecheck(tx, check) {
      expect(tx).toBe(transaction);
      checks.push(check);
    },
  };
  const reservation = {
    lockAndAuthorize: jest.fn<
      ReturnType<InitialPopulationReservation['lockAndAuthorize']>,
      Parameters<InitialPopulationReservation['lockAndAuthorize']>
    >(async (binding, tx) => {
      expect(tx).toBe(transaction);
      calls.push('reservation + original grant');
      return { status: 'locked', binding };
    }),
    stageConsumption: jest.fn<
      ReturnType<InitialPopulationReservation['stageConsumption']>,
      Parameters<InitialPopulationReservation['stageConsumption']>
    >(async (_, tx) => {
      expect(tx).toBe(transaction);
      calls.push('consume');
      return async () => {
        calls.push('final consumption');
        return true;
      };
    }),
  };
  const citation = {
    prepare: jest.fn<
      ReturnType<InitialPopulationCitation['prepare']>,
      Parameters<InitialPopulationCitation['prepare']>
    >(async (binding, tx) => {
      expect(tx).toBe(transaction);
      calls.push('independent Source-use', 'protected Source lookup');
      return {
        status: 'prepared',
        binding,
        recheck: async () => {
          calls.push('final Source-use');
          return true;
        },
      };
    }),
    appendInitial: jest.fn<
      ReturnType<InitialPopulationCitation['appendInitial']>,
      Parameters<InitialPopulationCitation['appendInitial']>
    >(async (prepared, observation, expectedVersion, _, tx) => {
      expect(tx).toBe(transaction);
      expect(observation).toBe(stored);
      expect(expectedVersion).toBe(0);
      expect(prepared).toBe(await citation.prepare.mock.results[0].value);
      calls.push('citation and its audit');
      return {
        kind: 'population-citation-event',
        eventId: 'actual-event',
        evidenceVersion: 1,
      };
    }),
  };
  const repository = {
    insert: jest.fn(
      async (observation: PopulationObservation, tx: TransactionContext) => {
        expect(tx).toBe(transaction);
        calls.push('insert');
        stored = observation;
      },
    ),
    findInVillage: jest.fn(async () => {
      calls.push('verify persisted target');
      return stored;
    }),
  };
  const authorizeForCommit = jest.fn(
    async (): Promise<{ effect: 'allow' | 'deny' }> => {
      calls.push('Population W');
      return { effect: 'allow' };
    },
  );
  const audit = {
    appendObservationAdmitted: jest.fn(async () => {
      calls.push('admission audit');
    }),
  };
  const dependencies = {
    principalResolver: {
      resolve: async () => {
        calls.push('resolve principal');
        return { status: 'resolved' as const, principal };
      },
    },
    authorization: { authorizeForCommit },
    unitOfWork,
    idSupplier: {
      next: () => {
        calls.push('allocate');
        return PopulationObservationId.from('native-observation');
      },
    },
    repository,
    initialAdmission: { reservation, citation },
    audit,
  };
  const handler = new AdmitPopulationObservationHandler(dependencies);
  const target = {
    reservationId: 'reservation',
    observationId: handler.allocateInitialObservationId(),
    sourceId: SourceId.from('typed-source'),
  };
  return {
    dependencies,
    target,
    handler,
    calls,
    reservation,
    citation,
    repository,
    audit,
    authorizeForCommit,
  };
}

describe('Reserved Population initial admission', () => {
  it('allocates once before the transaction and commits both evidence and audits before returning', async () => {
    const f = setup();
    const receipt = await f.handler.executeReserved(command, context, f.target);
    expect(f.calls).toEqual([
      'allocate',
      'resolve principal',
      'begin',
      'Population W',
      'reservation + original grant',
      'independent Source-use',
      'protected Source lookup',
      'insert',
      'verify persisted target',
      'citation and its audit',
      'admission audit',
      'consume',
      'deferred constraints',
      'final Source-use',
      'final consumption',
      'commit',
    ]);
    const [binding] = f.reservation.lockAndAuthorize.mock.calls[0];
    expect(binding).toEqual({
      ...f.target,
      villageId: VillageId.from(command.villageId),
      principal,
      purpose: 'initial-population-admission',
    });
    expect(f.repository.insert.mock.calls[0][0].source.sourceReference).toBe(
      'independent asserted context',
    );
    expect(receipt).toMatchObject({
      observationId: f.target.observationId,
      citation: {
        kind: 'population-citation-event',
        eventId: 'actual-event',
        evidenceVersion: 1,
      },
    });
  });

  const substitutions: [string, Partial<InitialPopulationBinding>][] = [
    ['principal', { principal: Object.freeze({}) as TrustedPrincipal }],
    ['Village', { villageId: VillageId.from('another-village') }],
    ['Source', { sourceId: SourceId.from('another-source') }],
    [
      'observation',
      { observationId: PopulationObservationId.from('another-observation') },
    ],
    ['reservation', { reservationId: 'another-reservation' }],
    [
      'purpose',
      { purpose: 'wrong-purpose' as InitialPopulationBinding['purpose'] },
    ],
  ];

  it.each(substitutions)(
    'rejects a substituted %s before preparing Citation',
    async (_, substitution) => {
      const f = setup();
      f.reservation.lockAndAuthorize.mockImplementationOnce(
        async (binding) => ({
          status: 'locked',
          binding: { ...binding, ...substitution },
        }),
      );
      await expect(
        f.handler.executeReserved(command, context, f.target),
      ).rejects.toMatchObject({ outcome: 'not-authorized' });
      expect(f.citation.prepare).not.toHaveBeenCalled();
      expect(f.repository.insert).not.toHaveBeenCalled();
    },
  );

  it('does not open a transaction without providers or required audit', async () => {
    const f = setup();
    for (const dependencies of [
      { ...f.dependencies, initialAdmission: undefined },
      { ...f.dependencies, audit: undefined },
      { ...f.dependencies, unitOfWork: { run: f.dependencies.unitOfWork.run } },
    ]) {
      await expect(
        new AdmitPopulationObservationHandler(dependencies).executeReserved(
          command,
          context,
          f.target,
        ),
      ).rejects.toMatchObject({ outcome: 'unavailable' });
    }
    expect(f.calls).not.toContain('begin');
  });

  it('prevents the legacy write path when composed with reservation participation', async () => {
    const f = setup();
    await expect(f.handler.execute(command, context)).rejects.toMatchObject({
      outcome: 'unavailable',
    });
    expect(f.calls).not.toContain('begin');
  });

  it('rejects Population W before any reservation or Source access', async () => {
    const f = setup();
    f.authorizeForCommit.mockResolvedValueOnce({ effect: 'deny' });
    await expect(
      f.handler.executeReserved(command, context, f.target),
    ).rejects.toMatchObject({ outcome: 'not-authorized' });
    expect(f.reservation.lockAndAuthorize).not.toHaveBeenCalled();
    expect(f.citation.prepare).not.toHaveBeenCalled();
  });

  it('propagates exact Source Attribution W denial before independent Source-use', async () => {
    const f = setup();
    f.reservation.lockAndAuthorize.mockResolvedValueOnce({ status: 'denied' });
    await expect(
      f.handler.executeReserved(command, context, f.target),
    ).rejects.toMatchObject({ outcome: 'not-authorized' });
    expect(f.citation.prepare).not.toHaveBeenCalled();
  });

  it('rejects independent Source-use denial before inserting', async () => {
    const f = setup();
    f.citation.prepare.mockResolvedValueOnce({ status: 'denied' });
    await expect(
      f.handler.executeReserved(command, context, f.target),
    ).rejects.toMatchObject({ outcome: 'not-authorized' });
    expect(f.repository.insert).not.toHaveBeenCalled();
  });

  it('rejects a prepared Citation that substituted the binding', async () => {
    const f = setup();
    f.citation.prepare.mockImplementationOnce(async (binding) => ({
      status: 'prepared',
      binding: { ...binding },
      recheck: async () => true,
    }));
    await expect(
      f.handler.executeReserved(command, context, f.target),
    ).rejects.toMatchObject({ outcome: 'unavailable' });
    expect(f.repository.insert).not.toHaveBeenCalled();
  });

  it('does not append against a missing persisted association', async () => {
    const f = setup();
    f.repository.findInVillage.mockResolvedValueOnce(undefined);
    await expect(
      f.handler.executeReserved(command, context, f.target),
    ).rejects.toMatchObject({ outcome: 'unavailable' });
    expect(f.citation.appendInitial).not.toHaveBeenCalled();
  });

  it('rejects a Citation receipt that did not advance exactly from zero to one', async () => {
    const f = setup();
    f.citation.appendInitial.mockResolvedValueOnce({
      kind: 'population-citation-event',
      eventId: 'event',
      evidenceVersion: 2 as 1,
    });
    await expect(
      f.handler.executeReserved(command, context, f.target),
    ).rejects.toMatchObject({ outcome: 'unavailable' });
    expect(f.audit.appendObservationAdmitted).not.toHaveBeenCalled();
    expect(f.reservation.stageConsumption).not.toHaveBeenCalled();
  });

  it.each([
    { source: { state: 'unknown' } } as const,
    { referencePeriod: { state: 'unknown' } } as const,
  ])(
    'does not bypass reserved admission for incomplete D08 input %#',
    async (overrides) => {
      const f = setup();
      await expect(
        f.handler.executeReserved(
          { ...command, ...overrides },
          context,
          f.target,
        ),
      ).rejects.toMatchObject({ outcome: 'unavailable' });
      expect(f.reservation.lockAndAuthorize).not.toHaveBeenCalled();
      expect(f.repository.insert).not.toHaveBeenCalled();
    },
  );
});
