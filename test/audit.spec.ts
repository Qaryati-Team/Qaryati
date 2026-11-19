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
