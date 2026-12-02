import { PostgresPopulationD11Audit } from '../src/modules/audit/infrastructure/postgres-population-d11-audit';
import { SourceId } from '../src/modules/sources/domain/source-id';
import { PopulationObservationId } from '../src/modules/population/domain';
import { VillageId } from '../src/modules/village/domain';
import type {
  TransactionContext,
  TrustedPrincipal,
} from '../src/common/application/security-context';
import { PostgresImportantChangeEvidence } from '../src/modules/audit/infrastructure/postgres-important-change-evidence';
import { AuthenticationService } from '../src/modules/identity/application/authentication';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';

describe('AUD-01 VillageCreated provider contract', () => {
  const setup = () => {
    const transaction = Object.freeze({}) as TransactionContext;
    const principal = Object.freeze({}) as TrustedPrincipal;
    const query = jest.fn().mockResolvedValue([]);
    const manager = jest.fn().mockReturnValue({ query });
    const deny = jest.fn();
    const actor = jest.fn().mockReturnValue({
      id: '11111111-1111-4111-8111-111111111111',
      kind: 'human',
    });
    const service = new PostgresImportantChangeEvidence(
      { actor } as unknown as AuthenticationService,
      { manager, deny } as unknown as IdentityUnitOfWork,
    );
    const input = {
      action: 'VillageCreated' as const,
      target: { kind: 'Village' as const, id: 'opaque-village-1' },
      actor: principal,
      reason: 'Synthetic creation',
      transaction,
    };
    return { service, input, query, actor, manager, deny };
  };

  it('uses the owning transaction, trusted actor and database timestamp', async () => {
    const f = setup();
    await f.service.append(f.input);
    expect(f.manager).toHaveBeenCalledWith(f.input.transaction);
    expect(f.actor).toHaveBeenCalledWith(f.input.actor);
    expect(f.query).toHaveBeenCalledTimes(1);
    const [sql, parameters] = f.query.mock.calls[0];
    expect(sql).toContain('INSERT INTO change_audit_event');
    expect(sql).not.toContain('occurred_at');
    expect(parameters.slice(1)).toEqual([
      '11111111-1111-4111-8111-111111111111',
      'VillageCreated',
      'opaque-village-1',
      'Synthetic creation',
    ]);
    expect(f.deny).not.toHaveBeenCalled();
  });

  it('rejects forged identity without writing and poisons the transaction', async () => {
    const f = setup();
    f.actor.mockReturnValue(undefined);
    await expect(f.service.append(f.input)).rejects.toThrow(
      'Required audit evidence append failed.',
    );
    expect(f.query).not.toHaveBeenCalled();
    expect(f.deny).toHaveBeenCalledWith(f.input.transaction);
  });

  it.each(['', '   '])('rejects blank reason %p', async (reason) => {
    const f = setup();
    await expect(f.service.append({ ...f.input, reason })).rejects.toThrow();
    expect(f.query).not.toHaveBeenCalled();
    expect(f.deny).toHaveBeenCalledWith(f.input.transaction);
  });

  it('rejects unsupported target types and blank identifiers', async () => {
    const f = setup();
    await expect(
      f.service.append({
        ...f.input,
        target: { kind: 'Knowledge' as 'Village', id: 'any' },
      }),
    ).rejects.toThrow();
    await expect(
      f.service.append({
        ...f.input,
        target: { kind: 'Village', id: ' ' },
      }),
    ).rejects.toThrow();
    expect(f.query).not.toHaveBeenCalled();
    expect(f.deny).toHaveBeenCalledTimes(2);
  });

  it('makes a caught database failure rollback-only and hides SQL details', async () => {
    const f = setup();
    f.query.mockRejectedValue(new Error('private FK/SQL context'));
    await expect(f.service.append(f.input)).rejects.toThrow(
      'Required audit evidence append failed.',
    );
    expect(f.deny).toHaveBeenCalledWith(f.input.transaction);
  });

  it('refuses a foreign or closed transaction before any insert', async () => {
    const f = setup();
    f.manager.mockImplementation(() => {
      throw new Error('Foreign transaction.');
    });
    await expect(f.service.append(f.input)).rejects.toThrow(
      'Required audit evidence append failed.',
    );
    expect(f.query).not.toHaveBeenCalled();
  });
});

describe('Population Citation Audit native Source identity', () => {
  function setup() {
    const tx = Object.freeze({}) as TransactionContext;
    const principal = Object.freeze({}) as TrustedPrincipal;
    const query = jest
      .fn()
      .mockResolvedValue([{ event_id: 'synthetic:event' }]);
    const deny = jest.fn();
    const audit = new PostgresPopulationD11Audit(
      {
        actor: jest
          .fn()
          .mockReturnValue({ kind: 'human', id: 'synthetic:actor' }),
      } as unknown as AuthenticationService,
      {
        manager: jest.fn().mockReturnValue({
          query,
          queryRunner: { isTransactionActive: true, isReleased: false },
        }),
        deny,
      } as unknown as IdentityUnitOfWork,
    );
    audit.bindCitationActor(tx, principal);
    return {
      audit,
      tx,
      query,
      deny,
      target: {
        kind: 'population' as const,
        observationId: PopulationObservationId.from('synthetic:observation'),
        villageId: VillageId.from('synthetic:village'),
      },
      event: {
        eventId: 'synthetic:event',
        sourceId: SourceId.from('synthetic:source'),
        actorId: 'synthetic:actor',
        evidenceVersion: 1,
        reason: 'Synthetic reason',
      },
    };
  }
  it('binds the exact native SourceId in the persisted event lookup before mandatory Audit insert', async () => {
    const f = setup();
    await f.audit.appendPopulation(f.target, f.event, f.tx);
    expect(f.query).toHaveBeenCalledTimes(2);
    expect(f.query.mock.calls[0][0]).toContain('AND e.source_id=$5');
    expect(f.query.mock.calls[0][1]).toEqual([
      'synthetic:event',
      'synthetic:observation',
      'synthetic:village',
      'synthetic:actor',
      'synthetic:source',
    ]);
    expect(f.query.mock.calls[1][0]).toContain(
      'INSERT INTO population_d11_audit_event',
    );
    expect(f.deny).not.toHaveBeenCalled();
  });
  it.each([
    null,
    undefined,
    'synthetic:source',
    { value: 'synthetic:source' },
    Object.create(SourceId.prototype),
  ])(
    'rejects non-native SourceId %p before SQL and poisons its owner',
    async (sourceId) => {
      const f = setup();
      await expect(
        f.audit.appendPopulation(
          f.target,
          { ...f.event, sourceId: sourceId as SourceId },
          f.tx,
        ),
      ).rejects.toThrow('Required Population Citation Audit failed.');
      expect(f.query).not.toHaveBeenCalled();
      expect(f.deny).toHaveBeenCalledWith(f.tx);
    },
  );
  it('rejects unmatched persisted Source binding without inserting Audit and poisons the owner', async () => {
    const f = setup();
    f.query.mockResolvedValue([]);
    await expect(
      f.audit.appendPopulation(f.target, f.event, f.tx),
    ).rejects.toThrow('Required Population Citation Audit failed.');
    expect(f.query).toHaveBeenCalledTimes(1);
    expect(f.deny).toHaveBeenCalledWith(f.tx);
  });
});
