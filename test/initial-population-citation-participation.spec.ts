import { TransactionalCitationSourceUse } from '../src/modules/sources/infrastructure/citation-source-use';
import { AuthorizationDeniedError } from '../src/modules/identity/domain/authorization';
/** Synthetic authority/reservation and SQL doubles; not operational U04 proof. */
import type { TransactionContext } from '../src/common/application/security-context';
import { PostgresPopulationD11Audit } from '../src/modules/audit/infrastructure/postgres-population-d11-audit';
import type { AuthenticatedCitationPersistenceAudit } from '../src/modules/sources/application/citation-persistence.ports';
import type {
  InitialPopulationBinding,
  PreparedInitialPopulationCitation,
} from '../src/modules/population/application/initial-population-admission.ports';
import {
  PopulationObservationId,
  PopulationObservation,
  PopulationCount,
  PopulationReferencePeriod,
  PopulationReferencePeriodPrecision,
  PopulationSourceContext,
  PopulationContextEvidenceAssessment,
} from '../src/modules/population/domain';
import { SourceId } from '../src/modules/sources/domain';
import { VillageId } from '../src/modules/village/domain';
import {
  createInitialPopulationCitationParticipation,
  type InitialPopulationCitationOptions,
} from '../src/modules/sources/infrastructure/initial-population-citation-participation';
import { authority, identityFixture } from './support/identity-fixture';
import {
  securityRequest,
  securitySource,
} from './support/citation-security-database';

async function fixture() {
  const f = await identityFixture();
  f.data.grants = [authority(securityRequest(true))];
  const binding: InitialPopulationBinding = Object.freeze({
    reservationId: 'synthetic:reservation',
    observationId: PopulationObservationId.from('synthetic:observation'),
    villageId: VillageId.from('synthetic:village'),
    sourceId: securitySource,
    purpose: 'initial-population-admission',
    principal: f.resolved.principal,
  });
  const decision = Object.freeze({});
  const state = { allowed: true, valid: true, expired: false };
  const order: string[] = [];
  const evaluate = jest.fn(async (initial, source) => {
    order.push('rights');
    expect(initial).toBe(binding);
    return state.allowed
      ? {
          status: 'allowed' as const,
          binding: source,
          decision,
          expiresAt: Date.now() + (state.expired ? -1000 : 60000),
        }
      : { status: 'denied' as const };
  });
  const recheck = jest.fn(
    async (original, initial) =>
      original === decision && initial === binding && state.valid,
  );
  const realAudit = new PostgresPopulationD11Audit(f.auth, f.work);
  // A plain application-port forwarding object, not a concrete Audit instance.
  // These delegates retain the real provider's trusted actor validation.
  const audit: AuthenticatedCitationPersistenceAudit = {
    bindCitationActor: (...args) => realAudit.bindCitationActor(...args),
    appendPopulation: (...args) => realAudit.appendPopulation(...args),
    appendKnowledge: (...args) => realAudit.appendKnowledge(...args),
  };
  const options: InitialPopulationCitationOptions = {
    work: f.work,
    authentication: f.auth,
    policy: f.policy,
    reservation: {
      lockAndAuthorize: async (b) => ({ status: 'locked', binding: b }),
      stageConsumption: async () => async () => true,
    },
    sourceUse: { evaluate, recheck },
    audit,
    eventIds: { next: () => 'synthetic:event' },
  };
  const query = jest.fn(async (sql: string) => {
    if (sql.includes('pg_backend_pid'))
      return [{ backend: 123, transaction: '456' }];
    if (sql.includes('clock_timestamp')) return [{ checked_at: new Date() }];
    if (sql.includes('information_source')) {
      order.push('source');
      return [{ id: securitySource.value }];
    }
    return [];
  });
  function install(tx: TransactionContext) {
    const manager = f.work.manager(tx);
    const connection = {};
    Object.assign(manager, {
      query,
      connection,
      queryRunner: {
        manager,
        connection,
        isReleased: false,
        isTransactionActive: true,
      },
    });
    return manager;
  }
  async function prepare(
    tx: TransactionContext,
    participation = createInitialPopulationCitationParticipation(options),
  ) {
    install(tx);
    expect(
      await participation.reservation.lockAndAuthorize(binding, tx),
    ).toEqual({ status: 'locked', binding });
    return participation.citation.prepare(binding, tx);
  }
  return {
    ...f,
    binding,
    state,
    options,
    query,
    order,
    evaluate,
    recheck,
    install,
    prepare,
    realAudit,
  };
}

describe('Initial Population Citation private participation', () => {
  it('rejects a shared provider configured with a different Population authority', async () => {
    const f = await fixture();
    const otherAuthority = { ...f.options.sourceUse! };
    const shared = new TransactionalCitationSourceUse(
      f.auth,
      f.policy,
      f.work,
      undefined,
      otherAuthority,
    );
    const p = createInitialPopulationCitationParticipation({
      ...f.options,
      sharedSourceUse: shared,
    });
    let result: string | undefined;
    await expect(
      f.work.run(async (tx) => {
        result = (await f.prepare(tx, p)).status;
      }),
    ).rejects.toThrow();
    expect(result).toBe('unavailable');
    expect(f.evaluate).not.toHaveBeenCalled();
  });
  it('uses the trusted shared Source-use instance for original Citation participation', async () => {
    const f = await fixture();
    const shared = new TransactionalCitationSourceUse(
      f.auth,
      f.policy,
      f.work,
      undefined,
      f.options.sourceUse,
    );
    const participate = jest.spyOn(shared, 'participateInitialPopulation');
    const p = createInitialPopulationCitationParticipation({
      ...f.options,
      sharedSourceUse: shared,
    });
    let completed = false;
    await expect(
      f.work.run(async (tx) => {
        const prepared = await f.prepare(tx, p);
        expect(prepared.status).toBe('prepared');
        expect(participate).toHaveBeenCalledTimes(1);
        expect(f.evaluate).toHaveBeenCalledTimes(1);
        completed = true;
      }),
    ).rejects.toThrow(); // The fixture intentionally never appends or consumes.
    expect(completed).toBe(true);
  });
  it('rejects a shared instance belonging to another owning transaction service', async () => {
    const f = await fixture(),
      other = await fixture();
    const shared = new TransactionalCitationSourceUse(
      other.auth,
      other.policy,
      other.work,
    );
    const p = createInitialPopulationCitationParticipation({
      ...f.options,
      sharedSourceUse: shared,
    });
    await expect(
      f.work.run(async (tx) => {
        expect(await f.prepare(tx, p)).toEqual({ status: 'unavailable' });
      }),
    ).rejects.toThrow();
    expect(f.evaluate).not.toHaveBeenCalled();
  });

  it.each([
    'missing-binding',
    'invalid-binding',
    'missing-population-append',
    'missing-knowledge-append',
  ] as const)(
    'rejects %s Audit capability before reservation or protected reads',
    async (mode) => {
      const f = await fixture();
      const malformed = { ...f.options.audit };
      if (mode === 'missing-binding') delete malformed.bindCitationActor;
      if (mode === 'invalid-binding')
        Object.assign(malformed, { bindCitationActor: true });
      if (mode === 'missing-population-append')
        delete malformed.appendPopulation;
      if (mode === 'missing-knowledge-append') delete malformed.appendKnowledge;
      const reservation = jest.spyOn(
        f.options.reservation!,
        'lockAndAuthorize',
      );
      const p = createInitialPopulationCitationParticipation({
        ...f.options,
        audit: malformed as AuthenticatedCitationPersistenceAudit,
      });
      await expect(
        f.work.run(async (tx) => {
          f.install(tx);
          expect(await p.reservation.lockAndAuthorize(f.binding, tx)).toEqual({
            status: 'unavailable',
          });
        }),
      ).rejects.toThrow(AuthorizationDeniedError);
      expect(reservation).not.toHaveBeenCalled();
      expect(f.evaluate).not.toHaveBeenCalled();
      expect(f.query).not.toHaveBeenCalled();
      expect(f.commits).not.toHaveBeenCalled();
    },
  );
  it.each(['forged', 'substituted'] as const)(
    'real Audit actor binding rejects %s principal through the application port before Citation writes',
    async (mode) => {
      const f = await fixture();
      jest.spyOn(f.store, 'findActive').mockResolvedValue({
        sessionId: 'other-session',
        principalId: 'other-human',
        kind: 'human',
      });
      const other = await f.auth.authenticate(`Bearer ${f.issued.token}`);
      if (other.status !== 'authenticated')
        throw new Error('Fixture authentication');
      const binding = jest.spyOn(f.options.audit!, 'bindCitationActor');
      const append = jest.spyOn(f.realAudit, 'appendPopulation');
      let bindingError: unknown;
      if (mode === 'forged')
        binding.mockImplementation((tx) => {
          try {
            f.realAudit.bindCitationActor(tx, {} as never);
          } catch (error) {
            bindingError = error;
            throw error;
          }
        });
      else
        binding.mockImplementation((tx, principal) => {
          try {
            f.realAudit.bindCitationActor(tx, principal);
          } catch (error) {
            bindingError = error;
            throw error;
          }
        });
      const originalQuery = f.query.getMockImplementation()!;
      f.query.mockImplementation(async (sql) =>
        sql.includes('FROM population_observation')
          ? [{ id: f.binding.observationId.value }]
          : originalQuery(sql),
      );
      // Existing Source W uses the original authenticated context; the synthetic
      // session store remains active for both trusted principals.
      const p = createInitialPopulationCitationParticipation(f.options);
      await expect(
        f.work.run(async (tx) => {
          const prepared = await f.prepare(tx, p);
          expect(prepared.status).toBe('prepared');
          if (prepared.status !== 'prepared')
            throw new Error('Expected preparation');
          if (mode === 'substituted')
            f.realAudit.bindCitationActor(tx, other.principal);
          const admitted = PopulationObservation.admit({
            id: f.binding.observationId,
            villageId: f.binding.villageId,
            count: PopulationCount.from('123'),
            referencePeriod: PopulationReferencePeriod.known({
              value: '2000',
              precision: PopulationReferencePeriodPrecision.Year,
            }),
            source: PopulationSourceContext.traceable({
              sourceReference: 'Synthetic',
              citationContext: 'Synthetic',
            }),
            contextualEvidence:
              PopulationContextEvidenceAssessment.Insufficient,
          });
          if (!('observation' in admitted))
            throw new Error('Expected native observation');
          await expect(
            p.citation.appendInitial(
              prepared,
              admitted.observation,
              0,
              'Synthetic reason',
              tx,
            ),
          ).rejects.toThrow('Initial Population Citation unavailable.');
        }),
      ).rejects.toThrow(AuthorizationDeniedError);
      expect(binding).toHaveBeenCalledTimes(1);
      expect(bindingError).toEqual(
        new Error('Required Population D11 actor binding failed.'),
      );
      expect(append).not.toHaveBeenCalled();
      expect(
        f.query.mock.calls.some(([sql]) =>
          /INSERT INTO population_citation|UPDATE population_citation/.test(
            sql,
          ),
        ),
      ).toBe(false);
      expect(f.commits).not.toHaveBeenCalled();
    },
  );
  it('retains exact initial binding and checks rights before identity-only Source lookup', async () => {
    const f = await fixture();
    expect(f.options.audit).not.toBeInstanceOf(PostgresPopulationD11Audit);
    await expect(
      f.work.run(async (tx) => {
        const prepared = await f.prepare(tx);
        expect(prepared.status).toBe('prepared');
        if (prepared.status !== 'prepared')
          throw new Error('Expected preparation');
        expect(prepared.binding).toBe(f.binding);
        expect(Object.isFrozen(prepared)).toBe(true);
        expect(prepared.evidence).toBeUndefined();
        expect(f.order).toEqual(['rights', 'source']);
        expect(
          f.query.mock.calls
            .filter(([sql]) => sql.includes('information_source'))
            .map(([sql]) => sql),
        ).toEqual(['SELECT id FROM information_source WHERE id=$1']);
        // Preparation alone cannot commit an incomplete required admission.
      }),
    ).rejects.toThrow('Initial Population Citation unavailable.');
    expect(f.commits).not.toHaveBeenCalled();
  });
  it('accepts an equivalent distinct reservation binding while retaining the canonical prepared and Source-use binding', async () => {
    const f = await fixture();
    const returned = Object.freeze({
      ...f.binding,
      sourceId: SourceId.from(f.binding.sourceId.value),
      villageId: VillageId.from(f.binding.villageId.value),
      observationId: PopulationObservationId.from(
        f.binding.observationId.value,
      ),
    });
    expect(returned).not.toBe(f.binding);
    expect(returned.sourceId).not.toBe(f.binding.sourceId);
    f.options.reservation!.lockAndAuthorize = async () => ({
      status: 'locked',
      binding: returned,
    });
    let preparedCanonical = false;
    await expect(
      f.work.run(async (tx) => {
        const prepared = await f.prepare(tx);
        expect(prepared.status).toBe('prepared');
        if (prepared.status !== 'prepared')
          throw new Error('Expected preparation');
        expect(prepared.binding).toBe(f.binding);
        expect(f.evaluate.mock.calls[0][0]).toBe(f.binding);
        preparedCanonical = true;
      }),
    ).rejects.toThrow('Initial Population Citation unavailable.');
    expect(preparedCanonical).toBe(true);
    expect(f.commits).not.toHaveBeenCalled();
  });
  it.each([
    'principal',
    'reservationId',
    'sourceId',
    'observationId',
    'villageId',
    'purpose',
  ] as const)(
    'rejects a genuinely substituted reservation %s',
    async (field) => {
      const f = await fixture();
      const authenticated = await f.auth.authenticate(
        `Bearer ${f.issued.token}`,
      );
      if (authenticated.status !== 'authenticated')
        throw new Error('Fixture authentication failed');
      const values = {
        principal: authenticated.principal,
        reservationId: 'synthetic:different-reservation',
        sourceId: SourceId.from('synthetic:different-source'),
        observationId: PopulationObservationId.from(
          'synthetic:different-observation',
        ),
        villageId: VillageId.from('synthetic:different-village'),
        purpose: 'citation-attachment',
      };
      const returned = Object.freeze({
        ...f.binding,
        [field]: values[field],
      }) as InitialPopulationBinding;
      f.options.reservation!.lockAndAuthorize = async () => ({
        status: 'locked',
        binding: returned,
      });
      const p = createInitialPopulationCitationParticipation(f.options);
      await expect(
        f.work.run(async (tx) => {
          f.install(tx);
          expect(await p.reservation.lockAndAuthorize(f.binding, tx)).toEqual({
            status: 'unavailable',
          });
        }),
      ).rejects.toThrow(AuthorizationDeniedError);
      expect(f.query).not.toHaveBeenCalled();
      expect(f.evaluate).not.toHaveBeenCalled();
    },
  );
  it.each(['sourceUse', 'reservation', 'audit'] as const)(
    'fails closed without %s',
    async (field) => {
      const f = await fixture();
      const p = createInitialPopulationCitationParticipation({
        ...f.options,
        [field]: undefined,
      });
      await expect(
        f.work.run(async (tx) => {
          f.install(tx);
          expect(await p.reservation.lockAndAuthorize(f.binding, tx)).toEqual({
            status: 'unavailable',
          });
        }),
      ).rejects.toThrow(AuthorizationDeniedError);
      expect(f.query).not.toHaveBeenCalled();
    },
  );
  it.each(['population-only', 'village-only'] as const)(
    'denies %s before Source lookup',
    async (scope) => {
      const f = await fixture();
      const request = securityRequest(true);
      f.data.grants = [
        authority(
          scope === 'village-only'
            ? {
                ...request,
                scope: {
                  kind: 'village',
                  villageId: f.binding.villageId.value,
                },
              }
            : {
                operation: 'Add / Correct Population',
                permission: 'W',
                informationType: 'Population Information',
                scope: {
                  kind: 'village',
                  villageId: f.binding.villageId.value,
                },
              },
        ),
      ];
      await expect(
        f.work.run(async (tx) =>
          expect(await f.prepare(tx)).toEqual({ status: 'unavailable' }),
        ),
      ).rejects.toThrow(AuthorizationDeniedError);
      expect(f.evaluate).not.toHaveBeenCalled();
      expect(f.order).toEqual([]);
    },
  );
  it.each(['denied', 'revoked', 'expired'] as const)(
    'rejects %s Source-use before protected lookup',
    async (mode) => {
      const f = await fixture();
      f.state.allowed = mode !== 'denied';
      f.state.valid = mode !== 'revoked';
      f.state.expired = mode === 'expired';
      await expect(
        f.work.run(async (tx) =>
          expect(await f.prepare(tx)).toEqual({ status: 'unavailable' }),
        ),
      ).rejects.toThrow(AuthorizationDeniedError);
      expect(f.order).not.toContain('source');
    },
  );
  it.each([
    'reservationId',
    'purpose',
    'principal',
    'sourceId',
    'observationId',
    'villageId',
  ])('rejects invalid %s without touching protected Source', async (field) => {
    const f = await fixture();
    const b = Object.freeze({
      ...f.binding,
      [field]: field === 'reservationId' || field === 'purpose' ? '' : {},
    }) as InitialPopulationBinding;
    const p = createInitialPopulationCitationParticipation(f.options);
    await expect(
      f.work.run(async (tx) => {
        f.install(tx);
        expect(await p.reservation.lockAndAuthorize(b, tx)).toEqual({
          status: 'unavailable',
        });
      }),
    ).rejects.toThrow(AuthorizationDeniedError);
    expect(f.query).not.toHaveBeenCalled();
  });
  it('rejects foreign and closed transaction handles', async () => {
    const f = await fixture();
    const p = createInitialPopulationCitationParticipation(f.options);
    expect(
      await p.citation.prepare(
        f.binding,
        Object.freeze({}) as TransactionContext,
      ),
    ).toEqual({ status: 'unavailable' });
    let closed!: TransactionContext;
    await f.work.run(async (tx) => {
      closed = tx;
    });
    expect(await p.reservation.lockAndAuthorize(f.binding, closed)).toEqual({
      status: 'unavailable',
    });
  });
  it('rejects copied prepared participation and poisons caught failure', async () => {
    const f = await fixture();
    const p = createInitialPopulationCitationParticipation(f.options);
    await expect(
      f.work.run(async (tx) => {
        const prepared = await f.prepare(tx, p);
        expect(prepared.status).toBe('prepared');
        const admitted = PopulationObservation.admit({
          id: f.binding.observationId,
          villageId: f.binding.villageId,
          count: PopulationCount.from('123'),
          referencePeriod: PopulationReferencePeriod.known({
            value: '2000',
            precision: PopulationReferencePeriodPrecision.Year,
          }),
          source: PopulationSourceContext.traceable({
            sourceReference: 'Synthetic',
            citationContext: 'Synthetic',
          }),
          contextualEvidence: PopulationContextEvidenceAssessment.Insufficient,
        });
        if (!('observation' in admitted))
          throw new Error('Expected valid fixture observation');
        const queriesBefore = f.query.mock.calls.length;
        const rechecksBefore = f.recheck.mock.calls.length;
        await expect(
          p.citation.appendInitial(
            { ...prepared } as PreparedInitialPopulationCitation,
            admitted.observation,
            0,
            'Synthetic',
            tx,
          ),
        ).rejects.toThrow('Initial Population Citation unavailable.');
        expect(f.query).toHaveBeenCalledTimes(queriesBefore);
        expect(f.recheck).toHaveBeenCalledTimes(rechecksBefore);
      }),
    ).rejects.toThrow(AuthorizationDeniedError);
    expect(f.commits).not.toHaveBeenCalled();
  });
  it('rejects changed physical connection before Source preparation', async () => {
    const f = await fixture();
    const p = createInitialPopulationCitationParticipation(f.options);
    await expect(
      f.work.run(async (tx) => {
        f.install(tx);
        expect(await p.reservation.lockAndAuthorize(f.binding, tx)).toEqual({
          status: 'locked',
          binding: f.binding,
        });
        Object.assign(f.work.manager(tx), { connection: {} });
        expect(await p.citation.prepare(f.binding, tx)).toEqual({
          status: 'unavailable',
        });
      }),
    ).rejects.toThrow(AuthorizationDeniedError);
    expect(f.order).toEqual([]);
  });
  it('rejects a substituted mutable evidence snapshot', async () => {
    const f = await fixture();
    const p = createInitialPopulationCitationParticipation({
      ...f.options,
      evidence: { prepare: async () => ({}), recheck: async () => true },
    });
    await expect(
      f.work.run(async (tx) =>
        expect(await f.prepare(tx, p)).toEqual({ status: 'unavailable' }),
      ),
    ).rejects.toThrow(AuthorizationDeniedError);
  });
  it('does not expose protected metadata in failures', async () => {
    const f = await fixture();
    f.options.sourceUse!.evaluate = async () => {
      throw new Error('PRIVATE CONTACT');
    };
    await expect(
      f.work.run(async (tx) =>
        expect(await f.prepare(tx)).toEqual({ status: 'unavailable' }),
      ),
    ).rejects.toThrow(AuthorizationDeniedError);
    expect(f.order).not.toContain('source');
  });
  it.each([
    'substituted-binding',
    'missing-decision',
    'invalid-expiry',
  ] as const)(
    'rejects malformed Source-use %s before protected lookup',
    async (mode) => {
      const f = await fixture();
      f.options.sourceUse!.evaluate = async (_initial, source) => ({
        status: 'allowed',
        binding: mode === 'substituted-binding' ? { ...source } : source,
        decision:
          mode === 'missing-decision' ? (null as never) : Object.freeze({}),
        expiresAt: mode === 'invalid-expiry' ? Number.NaN : Date.now() + 60000,
      });
      await expect(
        f.work.run(async (tx) =>
          expect(await f.prepare(tx)).toEqual({ status: 'unavailable' }),
        ),
      ).rejects.toThrow(AuthorizationDeniedError);
      expect(f.order).not.toContain('source');
    },
  );
  it('rejects accessor binding without invoking the getter', async () => {
    const f = await fixture();
    const getter = jest.fn(() => f.binding.sourceId);
    const binding = Object.freeze(
      Object.defineProperty({ ...f.binding }, 'sourceId', { get: getter }),
    );
    const p = createInitialPopulationCitationParticipation(f.options);
    await expect(
      f.work.run(async (tx) => {
        f.install(tx);
        expect(await p.reservation.lockAndAuthorize(binding, tx)).toEqual({
          status: 'unavailable',
        });
      }),
    ).rejects.toThrow(AuthorizationDeniedError);
    expect(getter).not.toHaveBeenCalled();
    expect(f.query).not.toHaveBeenCalled();
  });
  it('rejects prepared participation reused in another transaction', async () => {
    const f = await fixture();
    const p = createInitialPopulationCitationParticipation(f.options);
    let prepared!: PreparedInitialPopulationCitation;
    await expect(
      f.work.run(async (tx) => {
        const result = await f.prepare(tx, p);
        if (result.status !== 'prepared')
          throw new Error('Expected preparation');
        prepared = result;
      }),
    ).rejects.toThrow('Initial Population Citation unavailable.');
    await expect(
      f.work.run(async (tx) => {
        f.install(tx);
        await expect(
          p.citation.appendInitial(prepared, {} as never, 0, 'Synthetic', tx),
        ).rejects.toThrow('Initial Population Citation unavailable.');
      }),
    ).rejects.toThrow(AuthorizationDeniedError);
    expect(f.commits).not.toHaveBeenCalled();
  });
});
