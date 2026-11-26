import {
  AdmitPopulationObservationCommand,
  AdmitPopulationObservationError,
  AdmitPopulationObservationHandler,
  PopulationAuthorization,
  PopulationObservationAudit,
  PopulationObservationIdConflictError,
  PopulationObservationRepository,
  PopulationVillageNotFoundError,
  TransactionContext,
  TrustedExecutionContext,
  TrustedPrincipal,
  TrustedPrincipalResolver,
  UnitOfWork,
} from '../src/modules/population/application';
import {
  PopulationContextEvidenceAssessment,
  PopulationIncompletenessReason,
  PopulationObservation,
  PopulationObservationId,
  PopulationReferencePeriodPrecision,
  PopulationRejectionReason,
  PopulationSubmissionIntent,
} from '../src/modules/population/domain';
import { PolicyPopulationAuthorization } from '../src/modules/population/infrastructure/population-policy.adapter';
import { authority, identityFixture } from './support/identity-fixture';

const VILLAGE = 'village::synthetic/alpha';
const OTHER_VILLAGE = 'village::synthetic/beta';
const Intent = PopulationSubmissionIntent;

/** In-memory transactional store: inserts become visible only on commit. */
class FakeDatabase {
  readonly committed = new Map<string, PopulationObservation>();
  readonly villages = new Set([VILLAGE, OTHER_VILLAGE]);
  commits = 0;
  rollbacks = 0;
  private readonly pending = new WeakMap<
    TransactionContext,
    PopulationObservation[]
  >();

  readonly unitOfWork: UnitOfWork = {
    run: async (work) => {
      const transaction = Object.freeze({}) as TransactionContext;
      this.pending.set(transaction, []);
      try {
        const result = await work(transaction);
        for (const row of this.pending.get(transaction) ?? []) {
          this.committed.set(row.id.value, row);
        }
        this.commits += 1;
        return result;
      } catch (error) {
        this.rollbacks += 1;
        throw error;
      } finally {
        this.pending.delete(transaction);
      }
    },
  };

  readonly repository = {
    insert: jest.fn(
      async (observation: PopulationObservation, tx: TransactionContext) => {
        const staged = this.pending.get(tx);
        if (!staged) throw new Error('Closed transaction.');
        if (this.committed.has(observation.id.value)) {
          throw new PopulationObservationIdConflictError();
        }
        if (!this.villages.has(observation.villageId.value)) {
          throw new PopulationVillageNotFoundError();
        }
        staged.push(observation);
      },
    ),
    findInVillage: jest.fn(
      async (id: PopulationObservationId, villageId: { value: string }) => {
        const found = this.committed.get(id.value);
        return found && found.villageId.value === villageId.value
          ? found
          : undefined;
      },
    ),
  } satisfies PopulationObservationRepository;
}

const principal = Object.freeze({}) as TrustedPrincipal;
const trustedContext = Object.freeze({}) as TrustedExecutionContext;

function setup(overrides: { audit?: PopulationObservationAudit | null } = {}) {
  const database = new FakeDatabase();
  let sequence = 0;
  const principalResolver = {
    resolve: jest.fn(async () => ({
      status: 'resolved' as const,
      principal,
    })),
  } satisfies TrustedPrincipalResolver;
  const authorization = {
    authorizeForCommit: jest.fn(async () => ({ effect: 'allow' as const })),
  } satisfies PopulationAuthorization;
  const audit = {
    appendObservationAdmitted: jest.fn(async () => undefined),
  } satisfies PopulationObservationAudit;
  const handler = new AdmitPopulationObservationHandler({
    principalResolver,
    authorization,
    unitOfWork: database.unitOfWork,
    idSupplier: {
      next: () => {
        sequence += 1;
        return PopulationObservationId.from(
          `population::generated/${sequence}`,
        );
      },
    },
    repository: database.repository,
    audit: overrides.audit === null ? undefined : (overrides.audit ?? audit),
  });
  return { database, handler, principalResolver, authorization, audit };
}

const command = (
  overrides: Partial<AdmitPopulationObservationCommand> = {},
): AdmitPopulationObservationCommand => ({
  intent: Intent.NewObservation,
  villageId: VILLAGE,
  count: '1200',
  referencePeriod: {
    state: 'known',
    value: '2000',
    precision: PopulationReferencePeriodPrecision.Year,
  },
  source: {
    state: 'traceable',
    sourceReference: 'source::synthetic/census',
    citationContext: 'Synthetic table 3, row 12',
  },
  contextualEvidence: PopulationContextEvidenceAssessment.Sufficient,
  definition: 'usual-resident population',
  coverage: 'entire village boundary',
  changeReason: 'Synthetic admission',
  ...overrides,
});

const failure = (outcome: string, rejectionReason?: string) =>
  expect.objectContaining(
    rejectionReason === undefined ? { outcome } : { outcome, rejectionReason },
  );

describe('AdmitPopulationObservationHandler (POP-02)', () => {
  describe('D08 admission', () => {
    it('accepts a known period with a traceable source and commits once', async () => {
      const { database, handler, audit } = setup();

      const result = await handler.execute(command(), trustedContext);

      expect(result).toEqual({
        observationId: expect.objectContaining({
          value: 'population::generated/1',
        }),
        outcome: 'accepted',
        incompletenessReasons: [],
      });
      expect(Object.isFrozen(result)).toBe(true);
      expect(database.committed.size).toBe(1);
      expect(database.commits).toBe(1);
      expect(audit.appendObservationAdmitted).toHaveBeenCalledTimes(1);
    });

    it('accepts a known period with an unknown source as incomplete', async () => {
      const { handler } = setup();

      await expect(
        handler.execute(
          command({ source: { state: 'unknown' } }),
          trustedContext,
        ),
      ).resolves.toMatchObject({
        outcome: 'accepted-incomplete',
        incompletenessReasons: [PopulationIncompletenessReason.UnknownSource],
      });
    });

    describe('caller-asserted contextual evidence (POP02-R02)', () => {
      it('cannot admit an unknown period by self-declaring sufficient context', async () => {
        const { database, handler, audit } = setup();

        await expect(
          handler.execute(
            command({
              referencePeriod: { state: 'unknown' },
              contextualEvidence:
                PopulationContextEvidenceAssessment.Sufficient,
            }),
            trustedContext,
          ),
        ).rejects.toEqual(failure('unavailable'));
        expect(database.repository.insert).not.toHaveBeenCalled();
        expect(audit.appendObservationAdmitted).not.toHaveBeenCalled();
        expect(database.committed.size).toBe(0);
        expect(database.rollbacks).toBe(1);
      });

      it.each([
        ['an arbitrary reference', 'anything', 'any context'],
        ['a SourceId-like reference', 'source::verified/123', 'Verified: yes'],
        ['a URL', 'https://example.org/census', 'Table 1'],
      ])(
        'cannot bypass the assessment requirement with %s',
        async (_label, sourceReference, citationContext) => {
          const { database, handler } = setup();

          await expect(
            handler.execute(
              command({
                referencePeriod: { state: 'unknown' },
                source: {
                  state: 'traceable',
                  sourceReference,
                  citationContext,
                },
              }),
              trustedContext,
            ),
          ).rejects.toEqual(failure('unavailable'));
          expect(database.committed.size).toBe(0);
        },
      );

      it.each([
        PopulationContextEvidenceAssessment.Sufficient,
        PopulationContextEvidenceAssessment.Insufficient,
      ])(
        'keeps known-period admission unchanged with %s caller context',
        async (contextualEvidence) => {
          const { database, handler } = setup();

          await expect(
            handler.execute(command({ contextualEvidence }), trustedContext),
          ).resolves.toMatchObject({ outcome: 'accepted' });
          expect(database.committed.size).toBe(1);
        },
      );

      it('still denies an unauthorized unknown-period submission as not authorized', async () => {
        const { database, handler, authorization, audit } = setup();
        authorization.authorizeForCommit.mockResolvedValueOnce({
          effect: 'deny',
        } as never);

        await expect(
          handler.execute(
            command({ referencePeriod: { state: 'unknown' } }),
            trustedContext,
          ),
        ).rejects.toEqual(failure('not-authorized'));
        expect(audit.appendObservationAdmitted).not.toHaveBeenCalled();
        expect(database.committed.size).toBe(0);
      });

      it('still fails closed before any transaction when audit is missing', async () => {
        const { database, handler } = setup({ audit: null });

        await expect(
          handler.execute(
            command({ referencePeriod: { state: 'unknown' } }),
            trustedContext,
          ),
        ).rejects.toEqual(failure('unavailable'));
        expect(database.commits + database.rollbacks).toBe(0);
      });

      it('never reports an unknown-period resubmission as exact', async () => {
        const { handler } = setup();
        const created = await handler.execute(command(), trustedContext);

        await expect(
          handler.execute(
            command({
              intent: Intent.UnchangedResubmission,
              existingObservationId: created.observationId.value,
              referencePeriod: { state: 'unknown' },
            }),
            trustedContext,
          ),
        ).rejects.toEqual(failure('resubmission-not-exact'));
      });
    });

    it.each([
      [
        'unknown period and unknown source',
        { referencePeriod: { state: 'unknown' }, source: { state: 'unknown' } },
        PopulationRejectionReason.UnknownPeriodAndSource,
      ],
      [
        'unknown period with insufficient context',
        {
          referencePeriod: { state: 'unknown' },
          contextualEvidence: PopulationContextEvidenceAssessment.Insufficient,
        },
        PopulationRejectionReason.InsufficientContext,
      ],
    ] as const)(
      'rejects %s before persistence or audit',
      async (_label, overrides, reason) => {
        const { database, handler, audit } = setup();

        await expect(
          handler.execute(command(overrides), trustedContext),
        ).rejects.toEqual(failure('rejected-observation', reason));
        expect(database.repository.insert).not.toHaveBeenCalled();
        expect(audit.appendObservationAdmitted).not.toHaveBeenCalled();
        expect(database.committed.size).toBe(0);
      },
    );
  });

  describe('exact values', () => {
    it('accepts zero as an actual count', async () => {
      const { database, handler } = setup();

      await handler.execute(command({ count: '0' }), trustedContext);

      expect([...database.committed.values()][0].count.value).toBe(0n);
    });

    it('preserves counts beyond JavaScript safe-integer precision', async () => {
      const { database, handler } = setup();
      const exact = '900719925474099312345678901234567890';

      await handler.execute(command({ count: exact }), trustedContext);

      expect([...database.committed.values()][0].count.toString()).toBe(exact);
    });

    it.each([
      -1,
      1.5,
      Number.MAX_SAFE_INTEGER + 1,
      Number.NaN,
      '-1',
      '1.5',
      '1e3',
      '',
      ' 12',
    ])(
      'rejects invalid or imprecise count %p before persistence',
      async (count) => {
        const { database, handler } = setup();

        await expect(
          handler.execute(command({ count }), trustedContext),
        ).rejects.toEqual(failure('invalid-observation'));
        expect(database.repository.insert).not.toHaveBeenCalled();
      },
    );

    it.each([
      ['2000', PopulationReferencePeriodPrecision.Year],
      ['2000-07', PopulationReferencePeriodPrecision.Month],
      ['2000-02-29', PopulationReferencePeriodPrecision.Day],
    ])('preserves %s at %s precision', async (value, precision) => {
      const { database, handler } = setup();

      await handler.execute(
        command({ referencePeriod: { state: 'known', value, precision } }),
        trustedContext,
      );

      const stored = [...database.committed.values()][0].referencePeriod;
      expect({ value: stored.value, precision: stored.precision }).toEqual({
        value,
        precision,
      });
    });

    it.each([
      ['2001-02-29', PopulationReferencePeriodPrecision.Day],
      ['2000-13', PopulationReferencePeriodPrecision.Month],
      ['2000', 'decade'],
    ])('rejects invalid period %s at %s', async (value, precision) => {
      const { handler } = setup();

      await expect(
        handler.execute(
          command({
            referencePeriod: {
              state: 'known',
              value,
              precision: precision as PopulationReferencePeriodPrecision,
            },
          }),
          trustedContext,
        ),
      ).rejects.toEqual(failure('invalid-observation'));
    });

    it('preserves definition and coverage exactly, and keeps absence absent', async () => {
      const { database, handler } = setup();

      await handler.execute(
        command({
          definition: ' Usual-resident ',
          coverage: 'كامل حدود القرية',
        }),
        trustedContext,
      );
      await handler.execute(
        command({ definition: undefined, coverage: undefined }),
        trustedContext,
      );

      const [first, second] = [...database.committed.values()];
      expect(first.definition?.value).toBe(' Usual-resident ');
      expect(first.coverage?.value).toBe('كامل حدود القرية');
      expect(second.definition).toBeUndefined();
      expect(second.coverage).toBeUndefined();
    });

    it.each([
      ['blank definition', { definition: '  ' }],
      [
        'non-string coverage',
        { coverage: { value: 'x' } as unknown as string },
      ],
      [
        'unsupported period state',
        { referencePeriod: { state: 'estimated' } as never },
      ],
      [
        'incomplete traceable source',
        {
          source: {
            state: 'traceable',
            sourceReference: 'source::x',
            citationContext: ' ',
          },
        },
      ],
      [
        'unsupported evidence assessment',
        { contextualEvidence: 'self' as never },
      ],
      ['blank Village', { villageId: ' ' }],
      ['blank change reason', { changeReason: ' ' }],
    ] as const)('rejects %s before persistence', async (_label, overrides) => {
      const { database, handler } = setup();

      await expect(
        handler.execute(
          command(overrides as Partial<AdmitPopulationObservationCommand>),
          trustedContext,
        ),
      ).rejects.toEqual(failure('invalid-observation'));
      expect(database.repository.insert).not.toHaveBeenCalled();
    });
  });

  describe('independent observations (D03, PA-12)', () => {
    it('keeps a matching NewObservation as a separate assertion', async () => {
      const { database, handler } = setup();

      const first = await handler.execute(command(), trustedContext);
      const second = await handler.execute(command(), trustedContext);

      expect(first.observationId.equals(second.observationId)).toBe(false);
      expect(database.committed.size).toBe(2);
    });

    it('preserves conflicting same-period observations without choosing a winner', async () => {
      const { database, handler } = setup();

      await handler.execute(command({ count: '1200' }), trustedContext);
      await handler.execute(
        command({
          count: '1450',
          source: {
            state: 'traceable',
            sourceReference: 'source::synthetic/other',
            citationContext: 'Synthetic report, page 2',
          },
        }),
        trustedContext,
      );

      expect(
        [...database.committed.values()].map((row) => row.count.toString()),
      ).toEqual(['1200', '1450']);
    });
  });

  describe('unchanged resubmission (PA-11)', () => {
    async function existingObservation(
      overrides: Partial<AdmitPopulationObservationCommand> = {},
    ) {
      const context = setup();
      const created = await context.handler.execute(
        command(overrides),
        trustedContext,
      );
      context.database.repository.insert.mockClear();
      context.audit.appendObservationAdmitted.mockClear();
      return { ...context, existingId: created.observationId.value };
    }

    it('returns the existing observation without writing or auditing', async () => {
      const { database, handler, audit, existingId } =
        await existingObservation();

      const result = await handler.execute(
        command({
          intent: Intent.UnchangedResubmission,
          existingObservationId: existingId,
        }),
        trustedContext,
      );

      expect(result).toEqual({
        observationId: expect.objectContaining({ value: existingId }),
        outcome: 'unchanged-resubmission',
        incompletenessReasons: [],
      });
      expect(database.repository.insert).not.toHaveBeenCalled();
      expect(audit.appendObservationAdmitted).not.toHaveBeenCalled();
      expect(database.committed.size).toBe(1);
    });

    it('rejects a resubmission whose meaning differs, without overwriting', async () => {
      const { database, handler, existingId } = await existingObservation();

      await expect(
        handler.execute(
          command({
            intent: Intent.UnchangedResubmission,
            existingObservationId: existingId,
            count: '1201',
          }),
          trustedContext,
        ),
      ).rejects.toEqual(failure('resubmission-not-exact'));
      expect(database.repository.insert).not.toHaveBeenCalled();
      expect(database.committed.get(existingId)?.count.toString()).toBe('1200');
    });

    it('never treats missing definition and coverage as matching evidence', async () => {
      const absent = { definition: undefined, coverage: undefined };
      const { handler, existingId } = await existingObservation(absent);

      await expect(
        handler.execute(
          command({
            ...absent,
            intent: Intent.UnchangedResubmission,
            existingObservationId: existingId,
          }),
          trustedContext,
        ),
      ).rejects.toEqual(failure('resubmission-not-exact'));
    });

    it('never treats an unknown source as matching evidence', async () => {
      const unknown = { source: { state: 'unknown' } } as const;
      const { handler, existingId } = await existingObservation(unknown);

      await expect(
        handler.execute(
          command({
            ...unknown,
            intent: Intent.UnchangedResubmission,
            existingObservationId: existingId,
          }),
          trustedContext,
        ),
      ).rejects.toEqual(failure('resubmission-not-exact'));
    });

    it.each([
      ['an unknown observation', 'population::missing', VILLAGE],
      ['an observation of another Village', undefined, OTHER_VILLAGE],
    ])('reports %s as not found', async (_label, id, villageId) => {
      const { handler, existingId } = await existingObservation();

      await expect(
        handler.execute(
          command({
            intent: Intent.UnchangedResubmission,
            existingObservationId: id ?? existingId,
            villageId,
          }),
          trustedContext,
        ),
      ).rejects.toEqual(failure('resubmission-target-not-found'));
    });

    it('requires a target only for unchanged resubmission', async () => {
      const { handler } = setup();

      await expect(
        handler.execute(
          command({ intent: Intent.UnchangedResubmission }),
          trustedContext,
        ),
      ).rejects.toEqual(failure('invalid-observation'));
      await expect(
        handler.execute(
          command({ existingObservationId: 'population::x' }),
          trustedContext,
        ),
      ).rejects.toEqual(failure('invalid-observation'));
    });
  });

  describe('intent, authorization and audit boundaries', () => {
    it.each([Intent.AdditionalEvidence, Intent.Correction])(
      'rejects deferred %s intent before any identity or transaction work',
      async (intent) => {
        const { database, handler, principalResolver } = setup();

        await expect(
          handler.execute(command({ intent }), trustedContext),
        ).rejects.toEqual(failure('unsupported-intent'));
        expect(principalResolver.resolve).not.toHaveBeenCalled();
        expect(database.commits + database.rollbacks).toBe(0);
      },
    );

    it.each([undefined, 'exact-resubmission', 'NEW-OBSERVATION'])(
      'rejects missing or unsupported intent %p',
      async (intent) => {
        const { handler } = setup();

        await expect(
          handler.execute(command({ intent: intent as never }), trustedContext),
        ).rejects.toEqual(failure('invalid-observation'));
      },
    );

    it('authorizes the exact Village scope and ignores caller authority data', async () => {
      const { handler, authorization } = setup();

      await handler.execute(
        {
          ...command(),
          actor: 'spoofed',
          permission: 'S',
          scope: { kind: 'village', villageId: OTHER_VILLAGE },
        } as AdmitPopulationObservationCommand,
        trustedContext,
      );

      expect(authorization.authorizeForCommit).toHaveBeenCalledWith(
        {
          operation: 'Add / Correct Population',
          permission: 'W',
          informationType: 'Population Information',
          scope: { kind: 'village', villageId: VILLAGE },
        },
        principal,
        expect.anything(),
      );
    });

    it('denies without persistence when authorization denies', async () => {
      const { database, handler, authorization } = setup();
      authorization.authorizeForCommit.mockResolvedValueOnce({
        effect: 'deny',
      } as never);

      await expect(handler.execute(command(), trustedContext)).rejects.toEqual(
        failure('not-authorized'),
      );
      expect(database.repository.insert).not.toHaveBeenCalled();
      expect(database.rollbacks).toBe(1);
    });

    it.each([
      [{ status: 'not-authenticated' }, 'not-authorized'],
      [{ status: 'unavailable' }, 'unavailable'],
    ] as const)(
      'maps principal resolution %p to %s',
      async (resolution, outcome) => {
        const { handler, principalResolver } = setup();
        principalResolver.resolve.mockResolvedValueOnce(resolution as never);

        await expect(
          handler.execute(command(), trustedContext),
        ).rejects.toEqual(failure(outcome));
      },
    );

    it('fails closed before any transaction when no audit dependency exists', async () => {
      const { database, handler } = setup({ audit: null });

      await expect(handler.execute(command(), trustedContext)).rejects.toEqual(
        failure('unavailable'),
      );
      expect(database.commits + database.rollbacks).toBe(0);
      expect(database.repository.insert).not.toHaveBeenCalled();
    });

    it('rolls back the staged observation when the audit append fails', async () => {
      const { database, handler, audit } = setup();
      audit.appendObservationAdmitted.mockRejectedValueOnce(
        new Error('synthetic audit failure'),
      );

      await expect(handler.execute(command(), trustedContext)).rejects.toEqual(
        failure('unavailable'),
      );
      expect(database.repository.insert).toHaveBeenCalledTimes(1);
      expect(database.committed.size).toBe(0);
      expect(database.rollbacks).toBe(1);
    });

    it('passes the trusted principal, reason and same transaction to audit', async () => {
      const { database, handler, audit } = setup();

      await handler.execute(command(), trustedContext);

      const [insertTransaction] =
        database.repository.insert.mock.calls[0].slice(1);
      expect(audit.appendObservationAdmitted).toHaveBeenCalledWith({
        target: expect.any(PopulationObservation),
        actor: principal,
        reason: 'Synthetic admission',
        transaction: insertTransaction,
      });
    });

    it.each([
      [new PopulationVillageNotFoundError(), 'village-not-found'],
      [new PopulationObservationIdConflictError(), 'observation-id-conflict'],
      [new Error('synthetic database failure'), 'unavailable'],
    ])('maps insertion failure %p to %s', async (error, outcome) => {
      const { database, handler } = setup();
      database.repository.insert.mockRejectedValueOnce(error);

      await expect(handler.execute(command(), trustedContext)).rejects.toEqual(
        failure(outcome),
      );
      expect(database.committed.size).toBe(0);
    });

    it('reads every command property exactly once', async () => {
      const { handler } = setup();
      const valid = command();
      const reads = new Map<string, number>();
      const tracked = new Proxy(valid, {
        get(target, property, receiver) {
          reads.set(String(property), (reads.get(String(property)) ?? 0) + 1);
          return Reflect.get(target, property, receiver);
        },
      });

      await handler.execute(tracked, trustedContext);

      expect([...reads.values()].every((count) => count === 1)).toBe(true);
    });

    it('rejects a non-record command', async () => {
      const { handler } = setup();

      await expect(
        handler.execute(null as never, trustedContext),
      ).rejects.toBeInstanceOf(AdmitPopulationObservationError);
    });
  });
});

describe('AdmitPopulationObservationHandler command snapshot (nested values)', () => {
  /** A caller-owned, fully mutable view of the nested command objects. */
  type MutablePeriod = { state: string; value?: string; precision?: string };
  type MutableSource = {
    state: string;
    sourceReference?: string;
    citationContext?: string;
  };
  const periodOf = (target: AdmitPopulationObservationCommand) =>
    target.referencePeriod as unknown as MutablePeriod;
  const sourceOf = (target: AdmitPopulationObservationCommand) =>
    target.source as unknown as MutableSource;

  function deferred<T = void>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((onResolve) => {
      resolve = onResolve;
    });
    return { promise, resolve };
  }

  type PausePoint = 'principal resolution' | 'commit authorization';

  /**
   * Holds the handler at a real await point: `reached` settles once the
   * handler is waiting there, and the handler continues only after `release`.
   * Fully deterministic; no timers.
   */
  function pauseAt(context: ReturnType<typeof setup>, point: PausePoint) {
    const reached = deferred();
    const gate = deferred();
    if (point === 'principal resolution') {
      context.principalResolver.resolve.mockImplementationOnce(async () => {
        reached.resolve();
        await gate.promise;
        return { status: 'resolved' as const, principal };
      });
    } else {
      context.authorization.authorizeForCommit.mockImplementationOnce(
        async () => {
          reached.resolve();
          await gate.promise;
          return { effect: 'allow' as const };
        },
      );
    }
    return { reached: reached.promise, release: () => gate.resolve() };
  }

  const pausePoints: PausePoint[] = [
    'principal resolution',
    'commit authorization',
  ];

  it.each(pausePoints)(
    'admits the captured reference period when the caller mutates it during %s',
    async (point) => {
      const context = setup();
      const caller = command();
      const pause = pauseAt(context, point);

      const pending = context.handler.execute(caller, trustedContext);
      await pause.reached;
      const period = periodOf(caller);
      period.value = '1999';
      period.precision = PopulationReferencePeriodPrecision.Month;
      // Unsnapshotted, this would make the period unknown (and unavailable).
      period.state = 'unknown';
      pause.release();
      const result = await pending;

      expect(result.outcome).toBe('accepted');
      const [admitted] = [...context.database.committed.values()];
      expect(admitted.referencePeriod).toMatchObject({
        state: 'known',
        value: '2000',
        precision: PopulationReferencePeriodPrecision.Year,
      });
      expect(context.database.committed.size).toBe(1);
    },
  );

  it.each(pausePoints)(
    'admits the captured source when the caller mutates it during %s',
    async (point) => {
      const context = setup();
      const caller = command();
      const pause = pauseAt(context, point);

      const pending = context.handler.execute(caller, trustedContext);
      await pause.reached;
      const source = sourceOf(caller);
      source.sourceReference = 'source::synthetic/tampered';
      source.citationContext = 'Tampered citation';
      source.state = 'unknown';
      pause.release();
      await pending;

      const [admitted] = [...context.database.committed.values()];
      expect(admitted.source).toMatchObject({
        state: 'traceable',
        sourceReference: 'source::synthetic/census',
        citationContext: 'Synthetic table 3, row 12',
      });
    },
  );

  it('classifies the captured resubmission even if the caller mutates it afterwards', async () => {
    const context = setup();
    const created = await context.handler.execute(command(), trustedContext);
    context.database.repository.insert.mockClear();
    const caller = command({
      intent: Intent.UnchangedResubmission,
      existingObservationId: created.observationId.value,
    });
    const pause = pauseAt(context, 'commit authorization');

    const pending = context.handler.execute(caller, trustedContext);
    await pause.reached;
    // Would no longer be an exact resubmission if read now.
    periodOf(caller).value = '1999';
    sourceOf(caller).citationContext = 'Tampered citation';
    pause.release();
    const result = await pending;

    expect(result).toEqual({
      observationId: expect.objectContaining({
        value: created.observationId.value,
      }),
      outcome: 'unchanged-resubmission',
      incompletenessReasons: [],
    });
    expect(context.database.repository.insert).not.toHaveBeenCalled();
    expect(context.database.committed.size).toBe(1);
  });

  /** Counts every property read on a caller-owned nested object. */
  function tracked<T extends object>(target: T) {
    const reads = new Map<string, number>();
    const proxy = new Proxy(target, {
      get(object, property, receiver) {
        reads.set(String(property), (reads.get(String(property)) ?? 0) + 1);
        return Reflect.get(object, property, receiver) as unknown;
      },
    });
    return { proxy, reads };
  }

  it('reads every nested property exactly once', async () => {
    const { handler } = setup();
    const base = command();
    const period = tracked(base.referencePeriod);
    const source = tracked(base.source);

    await handler.execute(
      { ...base, referencePeriod: period.proxy, source: source.proxy },
      trustedContext,
    );

    expect(Object.fromEntries(period.reads)).toEqual({
      state: 1,
      value: 1,
      precision: 1,
    });
    expect(Object.fromEntries(source.reads)).toEqual({
      state: 1,
      sourceReference: 1,
      citationContext: 1,
    });
  });

  it('reads only the state of an unknown source', async () => {
    const { handler } = setup();
    const source = tracked({ state: 'unknown' as const });

    await handler.execute(command({ source: source.proxy }), trustedContext);

    expect(Object.fromEntries(source.reads)).toEqual({ state: 1 });
  });

  it('never freezes or modifies caller-owned objects', async () => {
    const { handler } = setup();
    const caller = command();
    const before = structuredClone(caller);

    await handler.execute(caller, trustedContext);

    expect(caller).toEqual(before);
    expect(Object.isFrozen(caller)).toBe(false);
    expect(Object.isFrozen(caller.referencePeriod)).toBe(false);
    expect(Object.isFrozen(caller.source)).toBe(false);
  });

  it.each([
    [
      'reference period',
      {
        referencePeriod: {
          state: 'known',
          precision: PopulationReferencePeriodPrecision.Year,
          get value(): string {
            throw new Error('synthetic getter failure');
          },
        },
      },
    ],
    [
      'source',
      {
        source: {
          state: 'traceable',
          sourceReference: 'source::synthetic/census',
          get citationContext(): string {
            throw new Error('synthetic getter failure');
          },
        },
      },
    ],
    [
      'source state (Proxy)',
      {
        source: new Proxy(
          {},
          {
            get() {
              throw new Error('synthetic proxy failure');
            },
          },
        ),
      },
    ],
  ])(
    'rejects an unreadable nested %s before any identity or transaction work',
    async (_label, overrides) => {
      const { database, handler, principalResolver } = setup();

      await expect(
        handler.execute(
          command(overrides as Partial<AdmitPopulationObservationCommand>),
          trustedContext,
        ),
      ).rejects.toEqual(failure('invalid-observation'));
      expect(principalResolver.resolve).not.toHaveBeenCalled();
      expect(database.commits + database.rollbacks).toBe(0);
    },
  );
});

describe('PolicyPopulationAuthorization', () => {
  const request = (villageId: string) =>
    ({
      operation: 'Add / Correct Population',
      permission: 'W',
      informationType: 'Population Information',
      scope: { kind: 'village', villageId },
    }) as const;

  it('allows only an exact village-scoped Contributor grant', async () => {
    const fixture = await identityFixture();
    fixture.data.grants = [authority(request(VILLAGE))];
    const adapter = new PolicyPopulationAuthorization(fixture.policy);

    await expect(
      fixture.work.run((transaction) =>
        adapter.authorizeForCommit(
          request(VILLAGE),
          fixture.resolved.principal,
          transaction,
        ),
      ),
    ).resolves.toEqual({ effect: 'allow' });
  });

  it('denies another Village by default', async () => {
    const fixture = await identityFixture();
    fixture.data.grants = [authority(request(VILLAGE))];
    const adapter = new PolicyPopulationAuthorization(fixture.policy);

    await expect(
      fixture.work.run((transaction) =>
        adapter.authorizeForCommit(
          request(OTHER_VILLAGE),
          fixture.resolved.principal,
          transaction,
        ),
      ),
    ).rejects.toThrow('Authorization denied.');
  });

  it.each([
    { ...request(VILLAGE), permission: 'S' },
    {
      ...request(VILLAGE),
      scope: { ...request(VILLAGE).scope, objectId: 'extra' },
    },
    new Proxy(request(VILLAGE), {}),
  ])('marks malformed authorization rollback-only (%#)', async (invalid) => {
    const fixture = await identityFixture();
    fixture.data.grants = [authority(request(VILLAGE))];
    const adapter = new PolicyPopulationAuthorization(fixture.policy);
    await expect(
      fixture.work.run(async (transaction) => {
        expect(
          await adapter.authorizeForCommit(
            invalid as never,
            fixture.resolved.principal,
            transaction,
          ),
        ).toEqual({ effect: 'deny' });
        return 'attempted success after ignored denial';
      }),
    ).rejects.toThrow('Authorization denied.');
    expect(fixture.commits).not.toHaveBeenCalled();
  });
});
