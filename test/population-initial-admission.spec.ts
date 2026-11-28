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

import type {
  PopulationAssessmentDecision,
  PopulationAssessmentRequest,
  PopulationContextualEvidenceAssessmentPort,
} from '../src/modules/population/application/population-contextual-evidence-assessment.ports';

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

const unknownPeriod = {
  ...command,
  referencePeriod: { state: 'unknown' },
} as const;

function setup(withAssessment = false) {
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
        evidence: withAssessment
          ? Object.freeze({
              binding,
              transaction: tx,
              snapshot: Object.freeze({}),
            })
          : undefined,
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
  const proof = Object.freeze({});
  const assessor = {
    assess: jest.fn<
      Promise<PopulationAssessmentDecision>,
      [PopulationAssessmentRequest]
    >(async (request) => {
      calls.push('assess evidence');
      return { status: 'sufficient', request, proof };
    }),
    recheck: jest.fn<
      ReturnType<PopulationContextualEvidenceAssessmentPort['recheck']>,
      Parameters<PopulationContextualEvidenceAssessmentPort['recheck']>
    >(async () => {
      calls.push('final assessment');
      return true;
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
    contextualEvidenceAssessor: withAssessment ? assessor : undefined,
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
    assessor,
    proof,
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

  it('assesses the immutable candidate before insertion and rechecks its proof and Citation after deferred constraints', async () => {
    const f = setup(true);
    const receipt = await f.handler.executeReserved(
      {
        ...unknownPeriod,
        contextualEvidence: PopulationContextEvidenceAssessment.Insufficient,
        definition: 'resident population',
        coverage: 'whole village',
      },
      context,
      f.target,
    );
    const [request] = f.assessor.assess.mock.calls[0];
    expect(Object.isFrozen(request)).toBe(true);
    expect(Object.isFrozen(request.candidate)).toBe(true);
    expect(request.transaction).toBe(transaction);
    expect(request.binding).toBe(
      f.reservation.lockAndAuthorize.mock.calls[0][0],
    );
    expect(request.evidence).toBe(
      (await f.citation.prepare.mock.results[0].value).evidence,
    );
    expect(request.candidate).toMatchObject({
      id: f.target.observationId,
      villageId: request.binding.villageId,
      count: { value: 123n },
      definition: { value: 'resident population' },
      coverage: { value: 'whole village' },
      referencePeriod: { state: 'unknown' },
    });
    expect(request.candidate).not.toHaveProperty('contextualEvidence');
    expect(receipt).toMatchObject({
      outcome: 'accepted-incomplete',
      incompletenessReasons: ['unknown-reference-period'],
    });
    expect(f.repository.insert.mock.calls[0][0].contextualEvidence).toBe(
      PopulationContextEvidenceAssessment.Sufficient,
    );
    expect(f.assessor.recheck).toHaveBeenCalledWith(
      request,
      f.proof,
      receipt.citation,
    );
    expect(
      f.calls.slice(f.calls.indexOf('protected Source lookup') + 1),
    ).toEqual([
      'assess evidence',
      'insert',
      'verify persisted target',
      'citation and its audit',
      'admission audit',
      'consume',
      'deferred constraints',
      'final Source-use',
      'final assessment',
      'final consumption',
      'commit',
    ]);
  });

  it('rejects both unknown before reaching reservation, Source, or assessment', async () => {
    const f = setup(true);
    await expect(
      f.handler.executeReserved(
        { ...unknownPeriod, source: { state: 'unknown' } },
        context,
        f.target,
      ),
    ).rejects.toMatchObject({
      outcome: 'rejected-observation',
      rejectionReason: 'unknown-period-and-source',
    });
    expect(f.reservation.lockAndAuthorize).not.toHaveBeenCalled();
    expect(f.assessor.assess).not.toHaveBeenCalled();
    expect(f.repository.insert).not.toHaveBeenCalled();
  });

  it.each([
    ['insufficient', 'rejected-observation'],
    ['denied', 'not-authorized'],
    ['unavailable', 'unavailable'],
    ['stale-or-mismatched', 'unavailable'],
  ] as const)(
    'rejects caller-declared sufficiency when the provider returns %s',
    async (status, outcome) => {
      const f = setup(true);
      f.assessor.assess.mockResolvedValueOnce({ status });
      await expect(
        f.handler.executeReserved(unknownPeriod, context, f.target),
      ).rejects.toMatchObject(
        status === 'insufficient'
          ? { outcome, rejectionReason: 'insufficient-context' }
          : { outcome },
      );
      expect(f.repository.insert).not.toHaveBeenCalled();
      expect(f.audit.appendObservationAdmitted).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['village', { villageId: VillageId.from('another-village') }],
    ['Source', { sourceId: SourceId.from('another-source') }],
    [
      'observation',
      { observationId: PopulationObservationId.from('another-observation') },
    ],
    ['reservation', { reservationId: 'another-reservation' }],
    ['principal', { principal: Object.freeze({}) as TrustedPrincipal }],
    ['purpose', { purpose: 'another-purpose' }],
  ])('rejects proof bound to a different %s', async (_label, changed) => {
    const f = setup(true);
    f.assessor.assess.mockImplementationOnce(async (request) => ({
      status: 'sufficient',
      request: {
        ...request,
        binding: { ...request.binding, ...changed } as InitialPopulationBinding,
      },
      proof: f.proof,
    }));
    await expect(
      f.handler.executeReserved(unknownPeriod, context, f.target),
    ).rejects.toMatchObject({ outcome: 'unavailable' });
    expect(f.repository.insert).not.toHaveBeenCalled();
  });

  it.each(['candidate', 'evidence', 'transaction'] as const)(
    'rejects proof with a substituted %s',
    async (field) => {
      const f = setup(true);
      f.assessor.assess.mockImplementationOnce(async (request) => ({
        status: 'sufficient',
        request: { ...request, [field]: Object.freeze({ ...request[field] }) },
        proof: f.proof,
      }));
      await expect(
        f.handler.executeReserved(unknownPeriod, context, f.target),
      ).rejects.toMatchObject({ outcome: 'unavailable' });
      expect(f.repository.insert).not.toHaveBeenCalled();
    },
  );

  it('fails closed if Citation supplies no assessment snapshot', async () => {
    const f = setup(true);
    f.citation.prepare.mockImplementationOnce(async (binding) => ({
      status: 'prepared',
      binding,
      recheck: async () => true,
    }));
    await expect(
      f.handler.executeReserved(unknownPeriod, context, f.target),
    ).rejects.toMatchObject({ outcome: 'unavailable' });
    expect(f.assessor.assess).not.toHaveBeenCalled();
    expect(f.repository.insert).not.toHaveBeenCalled();
  });

  it('fails closed when Citation Source-use succeeds but assessor protected-read authority is missing', async () => {
    const f = setup(true);
    f.assessor.assess.mockResolvedValueOnce({ status: 'denied' });
    await expect(
      f.handler.executeReserved(unknownPeriod, context, f.target),
    ).rejects.toMatchObject({ outcome: 'not-authorized' });

    const prepared = await f.citation.prepare.mock.results[0].value;
    expect(prepared.status).toBe('prepared');
    expect(f.assessor.assess).toHaveBeenCalledWith(
      expect.objectContaining({ evidence: prepared.evidence }),
    );
    expect(f.calls).toContain('independent Source-use');
    expect(f.repository.insert).not.toHaveBeenCalled();
    expect(f.citation.appendInitial).not.toHaveBeenCalled();
    expect(f.audit.appendObservationAdmitted).not.toHaveBeenCalled();
    expect(f.reservation.stageConsumption).not.toHaveBeenCalled();
    expect(f.assessor.recheck).not.toHaveBeenCalled();
    expect(f.calls).not.toContain('commit');
  });

  it('rechecks the original scoped assessor grant and rejects its replacement at finalization', async () => {
    const f = setup(true);
    const grant = Object.freeze({
      id: 'original-verifier-grant',
      reservationId: f.target.reservationId,
      villageId: command.villageId,
    });
    const replacement = { ...grant, id: 'replacement-verifier-grant' };
    const proof = Object.freeze({ grant });
    f.assessor.assess.mockImplementationOnce(async (request) => ({
      status: 'sufficient',
      request,
      proof,
    }));
    f.assessor.recheck.mockImplementationOnce(async (request, issuedProof) => {
      f.calls.push('final assessor grant');
      return (
        issuedProof === proof &&
        request.binding.reservationId === replacement.reservationId &&
        request.binding.villageId.value === replacement.villageId &&
        proof.grant.id === replacement.id
      );
    });

    await expect(
      f.handler.executeReserved(unknownPeriod, context, f.target),
    ).rejects.toMatchObject({ outcome: 'unavailable' });
    const [request] = f.assessor.assess.mock.calls[0];
    expect(request.binding.reservationId).toBe(grant.reservationId);
    expect(request.binding.villageId.value).toBe(grant.villageId);
    expect(f.assessor.recheck).toHaveBeenCalledTimes(1);
    const [recheckedRequest, recheckedProof, receipt] =
      f.assessor.recheck.mock.calls[0];
    expect(recheckedRequest).toBe(request);
    expect(recheckedProof).toBe(proof);
    expect(receipt).toEqual({
      kind: 'population-citation-event',
      eventId: 'actual-event',
      evidenceVersion: 1,
    });
    expect(f.calls.slice(f.calls.indexOf('deferred constraints'))).toEqual([
      'deferred constraints',
      'final Source-use',
      'final assessor grant',
    ]);
    expect(f.calls).not.toContain('commit');
  });

  it('skips assessment for known-period reserved admission', async () => {
    const f = setup(true);
    await expect(
      f.handler.executeReserved(command, context, f.target),
    ).resolves.toMatchObject({ outcome: 'accepted' });
    expect(f.assessor.assess).not.toHaveBeenCalled();
    expect(f.assessor.recheck).not.toHaveBeenCalled();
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
