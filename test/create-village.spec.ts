import {
  CREATE_VILLAGE_AUTHORIZATION_REQUEST,
  CreateVillageApplicationError,
  CreateVillageAuthorization,
  CreateVillageAuthorizationResult,
  CreateVillageCommand,
  CreateVillageHandler,
  PrincipalResolution,
  TransactionContext,
  TrustedExecutionContext,
  TrustedPrincipal,
  UnitOfWork,
  VillageAudit,
  VillageCreatedAuditInput,
  VillageIdConflictError,
  VillageIdSupplier,
  VillageRepository,
} from '../src/modules/village/application';
import {
  GeographicKnowledgeState,
  IdentityContextKind,
  IdentityResolutionStatus,
  Village,
  VillageDomainError,
  VillageId,
  VillageNameRole,
} from '../src/modules/village/domain';

interface TestTransactionState {
  readonly context: TransactionContext;
  readonly villages: Village[];
  readonly audits: VillageCreatedAuditInput[];
}

class FakeUnitOfWork implements UnitOfWork {
  readonly committedVillages: Village[] = [];
  readonly committedAudits: VillageCreatedAuditInput[] = [];
  readonly transactions: TestTransactionState[] = [];
  committed = 0;
  rolledBack = 0;
  failCommit = false;

  async run<T>(
    work: (transaction: TransactionContext) => Promise<T>,
  ): Promise<T> {
    const state = {
      context: Object.freeze({}) as TransactionContext,
      villages: [],
      audits: [],
    } satisfies TestTransactionState;
    this.transactions.push(state);

    try {
      const result = await work(state.context);
      if (this.failCommit) {
        throw new Error('synthetic commit failure');
      }

      this.committedVillages.push(...state.villages);
      this.committedAudits.push(...state.audits);
      this.committed += 1;
      return result;
    } catch (error) {
      this.rolledBack += 1;
      throw error;
    }
  }

  stateFor(transaction: TransactionContext): TestTransactionState {
    const state = this.transactions.find(
      (candidate) => candidate.context === transaction,
    );
    if (!state) {
      throw new Error('unknown synthetic transaction');
    }

    return state;
  }
}

class FakeRepository implements VillageRepository {
  readonly calls: Array<{
    readonly village: Village;
    readonly transaction: TransactionContext;
  }> = [];
  failure?: 'conflict' | 'unavailable';

  constructor(private readonly unitOfWork: FakeUnitOfWork) {}

  async insert(
    village: Village,
    transaction: TransactionContext,
  ): Promise<void> {
    this.calls.push({ village, transaction });
    if (this.failure === 'conflict') {
      throw new VillageIdConflictError();
    }
    if (this.failure === 'unavailable') {
      throw new Error('synthetic repository failure');
    }

    this.unitOfWork.stateFor(transaction).villages.push(village);
  }
}

class FakeAudit implements VillageAudit {
  readonly calls: VillageCreatedAuditInput[] = [];
  fail = false;
  domainFailure = false;

  constructor(private readonly unitOfWork: FakeUnitOfWork) {}

  async appendVillageCreated(input: VillageCreatedAuditInput): Promise<void> {
    this.calls.push(input);
    if (this.domainFailure) {
      throw new VillageDomainError('Synthetic audit target failure.');
    }
    if (this.fail) {
      throw new Error('synthetic audit failure');
    }

    this.unitOfWork.stateFor(input.transaction).audits.push(input);
  }
}

class FakeAuthorization implements CreateVillageAuthorization {
  readonly calls: Array<{
    readonly request: typeof CREATE_VILLAGE_AUTHORIZATION_REQUEST;
    readonly principal: TrustedPrincipal;
    readonly transaction: TransactionContext;
  }> = [];
  result: CreateVillageAuthorizationResult | undefined = { effect: 'allow' };
  fail = false;

  async authorizeForCommit(
    request: typeof CREATE_VILLAGE_AUTHORIZATION_REQUEST,
    principal: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<CreateVillageAuthorizationResult> {
    this.calls.push({ request, principal, transaction });
    if (this.fail) {
      throw new Error('synthetic authorization failure');
    }

    return this.result as CreateVillageAuthorizationResult;
  }
}

class FakeIdSupplier implements VillageIdSupplier {
  readonly ids: VillageId[];
  calls = 0;
  fail = false;
  domainFailure = false;

  constructor(...values: string[]) {
    this.ids = values.map((value) => VillageId.from(value));
  }

  next(): VillageId {
    this.calls += 1;
    if (this.domainFailure) {
      throw new VillageDomainError('Synthetic ID supplier failure.');
    }
    if (this.fail) {
      throw new Error('synthetic ID failure');
    }

    const id = this.ids.shift();
    if (!id) {
      throw new Error('no synthetic ID available');
    }

    return id;
  }
}

const trustedContext = Object.freeze({}) as TrustedExecutionContext;
const trustedPrincipal = Object.freeze({}) as TrustedPrincipal;

const validCommand = (name = 'Synthetic Village'): CreateVillageCommand => ({
  names: [
    {
      text: name,
      roles: [VillageNameRole.CurrentCommon],
    },
  ],
  identityContext: {
    status: IdentityResolutionStatus.Resolved,
    facts: [
      {
        kind: IdentityContextKind.Place,
        description: 'Synthetic distinguishing place context',
      },
    ],
  },
  geography: {
    administrativeAffiliation: {
      state: GeographicKnowledgeState.Unknown,
    },
    proximity: { state: GeographicKnowledgeState.Unknown },
  },
  changeReason: 'Synthetic creation reason',
});

function createHarness(...ids: string[]) {
  const unitOfWork = new FakeUnitOfWork();
  const repository = new FakeRepository(unitOfWork);
  const audit = new FakeAudit(unitOfWork);
  const authorization = new FakeAuthorization();
  const idSupplier = new FakeIdSupplier(...ids);
  let principalResolution: PrincipalResolution = {
    status: 'resolved',
    principal: trustedPrincipal,
  };
  let principalFailure = false;

  const handler = new CreateVillageHandler({
    principalResolver: {
      resolve: async () => {
        if (principalFailure) {
          throw new Error('synthetic principal failure');
        }
        return principalResolution;
      },
    },
    authorization,
    unitOfWork,
    idSupplier,
    repository,
    audit,
  });

  return {
    handler,
    authorization,
    unitOfWork,
    idSupplier,
    repository,
    audit,
    setPrincipalResolution: (resolution: PrincipalResolution) => {
      principalResolution = resolution;
    },
    failPrincipalResolution: () => {
      principalFailure = true;
    },
  };
}

async function expectOutcome(
  operation: Promise<unknown>,
  outcome: CreateVillageApplicationError['outcome'],
): Promise<void> {
  await expect(operation).rejects.toMatchObject({
    name: 'CreateVillageApplicationError',
    message: outcome,
    outcome,
  });
}

describe('CreateVillage Application Core', () => {
  it('creates a valid Village and returns only the generated VillageId', async () => {
    const harness = createHarness('village::created');

    const result = await harness.handler.execute(
      validCommand(),
      trustedContext,
    );

    expect(result.villageId.value).toBe('village::created');
    expect(Object.keys(result)).toEqual(['villageId']);
    expect(harness.unitOfWork.committedVillages).toHaveLength(1);
    expect(harness.unitOfWork.committedAudits).toHaveLength(1);
    expect(harness.unitOfWork.committed).toBe(1);
  });

  it('does not require an optional English name', async () => {
    const harness = createHarness('village::current-name-only');

    await expect(
      harness.handler.execute(validCommand(), trustedContext),
    ).resolves.toMatchObject({
      villageId: { value: 'village::current-name-only' },
    });
  });

  it('keeps same-name Villages distinct by their supplied stable IDs', async () => {
    const harness = createHarness('village::one', 'village::two');

    const first = await harness.handler.execute(
      validCommand('Shared Synthetic Name'),
      trustedContext,
    );
    const second = await harness.handler.execute(
      validCommand('Shared Synthetic Name'),
      trustedContext,
    );

    expect(first.villageId.equals(second.villageId)).toBe(false);
    expect(harness.repository.calls).toHaveLength(2);
    expect(harness.repository.calls[0].village.names[0].text).toBe(
      'Shared Synthetic Name',
    );
    expect(harness.repository.calls[1].village.names[0].text).toBe(
      'Shared Synthetic Name',
    );
  });

  it('rejects a Village without a current/common name', async () => {
    const harness = createHarness('village::missing-current');
    const command: CreateVillageCommand = {
      ...validCommand(),
      names: [{ text: 'English Only', roles: [VillageNameRole.English] }],
    };

    await expectOutcome(
      harness.handler.execute(command, trustedContext),
      'invalid-village',
    );
    expect(harness.repository.calls).toHaveLength(0);
    expect(harness.audit.calls).toHaveLength(0);
    expect(harness.unitOfWork.rolledBack).toBe(1);
  });

  it('rejects unresolved Village identity', async () => {
    const harness = createHarness('village::unresolved');
    const command: CreateVillageCommand = {
      ...validCommand(),
      identityContext: {
        status: IdentityResolutionStatus.Unresolved,
        reason: 'Synthetic ambiguity remains',
      },
    };

    await expectOutcome(
      harness.handler.execute(command, trustedContext),
      'invalid-village',
    );
    expect(harness.repository.calls).toHaveLength(0);
    expect(harness.audit.calls).toHaveLength(0);
  });

  it('rejects invalid supplied geography through Domain Core validation', async () => {
    const harness = createHarness('village::invalid-geography');
    const command = {
      ...validCommand(),
      geography: {
        administrativeAffiliation: {
          state: GeographicKnowledgeState.Known,
          place: undefined,
        },
        proximity: { state: GeographicKnowledgeState.Unknown },
      },
    } as unknown as CreateVillageCommand;

    await expectOutcome(
      harness.handler.execute(command, trustedContext),
      'invalid-village',
    );
    expect(harness.repository.calls).toHaveLength(0);
    expect(harness.audit.calls).toHaveLength(0);
  });

  it.each([
    ['an explicit denial', { effect: 'deny' }],
    ['a missing policy decision', undefined],
  ] as const)('defaults to no write for %s', async (_label, decision) => {
    const harness = createHarness('village::denied');
    harness.authorization.result = decision;

    await expectOutcome(
      harness.handler.execute(validCommand(), trustedContext),
      'not-authorized',
    );
    expect(harness.idSupplier.calls).toBe(0);
    expect(harness.repository.calls).toHaveLength(0);
    expect(harness.audit.calls).toHaveLength(0);
    expect(harness.unitOfWork.rolledBack).toBe(1);
  });

  it('maps an insert-only stable-ID collision and rolls back', async () => {
    const harness = createHarness('village::duplicate');
    harness.repository.failure = 'conflict';

    await expectOutcome(
      harness.handler.execute(validCommand(), trustedContext),
      'village-id-conflict',
    );
    expect(harness.audit.calls).toHaveLength(0);
    expect(harness.unitOfWork.committedVillages).toHaveLength(0);
    expect(harness.unitOfWork.rolledBack).toBe(1);
  });

  it('rolls back the staged insertion when mandatory audit fails', async () => {
    const harness = createHarness('village::audit-failure');
    harness.audit.fail = true;

    await expectOutcome(
      harness.handler.execute(validCommand(), trustedContext),
      'unavailable',
    );
    expect(harness.repository.calls).toHaveLength(1);
    expect(harness.audit.calls).toHaveLength(1);
    expect(harness.unitOfWork.committedVillages).toHaveLength(0);
    expect(harness.unitOfWork.committedAudits).toHaveLength(0);
    expect(harness.unitOfWork.rolledBack).toBe(1);
  });

  it('classifies a VillageDomainError from mandatory audit as unavailable and rolls back', async () => {
    const harness = createHarness('village::audit-domain-failure');
    harness.audit.domainFailure = true;

    await expectOutcome(
      harness.handler.execute(validCommand(), trustedContext),
      'unavailable',
    );
    expect(harness.repository.calls).toHaveLength(1);
    expect(harness.audit.calls).toHaveLength(1);
    expect(harness.unitOfWork.committedVillages).toHaveLength(0);
    expect(harness.unitOfWork.committedAudits).toHaveLength(0);
    expect(harness.unitOfWork.rolledBack).toBe(1);
  });

  it('performs final result integrity validation before transaction completion', async () => {
    const harness = createHarness('village::invalid-result');
    const originalAuthenticityCheck = VillageId.isFactoryCreated;
    const authenticityCheck = jest
      .spyOn(VillageId, 'isFactoryCreated')
      .mockImplementation((value) =>
        authenticityCheck.mock.calls.length === 3
          ? false
          : originalAuthenticityCheck(value),
      );

    try {
      await expectOutcome(
        harness.handler.execute(validCommand(), trustedContext),
        'unavailable',
      );
    } finally {
      authenticityCheck.mockRestore();
    }

    expect(harness.repository.calls).toHaveLength(1);
    expect(harness.audit.calls).toHaveLength(1);
    expect(harness.unitOfWork.committedVillages).toHaveLength(0);
    expect(harness.unitOfWork.committedAudits).toHaveLength(0);
    expect(harness.unitOfWork.rolledBack).toBe(1);
  });

  it('uses one transaction context for authorization, insert and audit', async () => {
    const harness = createHarness('village::one-transaction');

    await harness.handler.execute(validCommand(), trustedContext);

    const transaction = harness.unitOfWork.transactions[0].context;
    expect(harness.authorization.calls[0]).toMatchObject({
      request: CREATE_VILLAGE_AUTHORIZATION_REQUEST,
      principal: trustedPrincipal,
      transaction,
    });
    expect(harness.repository.calls[0].transaction).toBe(transaction);
    expect(harness.audit.calls[0].transaction).toBe(transaction);
  });

  it('ignores caller-supplied actor, timestamp and Village ID data', async () => {
    const harness = createHarness('village::trusted-id');
    const command = {
      ...validCommand(),
      actor: Object.freeze({ forged: true }),
      timestamp: '1900-01-01T00:00:00Z',
      villageId: 'village::forged',
    } as CreateVillageCommand;

    const result = await harness.handler.execute(command, trustedContext);

    expect(result.villageId.value).toBe('village::trusted-id');
    expect(harness.audit.calls[0].actor).toBe(trustedPrincipal);
    expect(harness.audit.calls[0]).not.toHaveProperty('timestamp');
    expect(harness.audit.calls[0].reason).toBe('Synthetic creation reason');
  });

  it.each([
    'principal resolution',
    'authorization',
    'ID supply',
    'repository',
    'commit',
  ] as const)(
    'returns unavailable when %s is unavailable',
    async (boundary) => {
      const harness = createHarness(`village::${boundary}`);
      if (boundary === 'principal resolution') {
        harness.failPrincipalResolution();
      } else if (boundary === 'authorization') {
        harness.authorization.fail = true;
      } else if (boundary === 'ID supply') {
        harness.idSupplier.fail = true;
      } else if (boundary === 'repository') {
        harness.repository.failure = 'unavailable';
      } else {
        harness.unitOfWork.failCommit = true;
      }

      await expectOutcome(
        harness.handler.execute(validCommand(), trustedContext),
        'unavailable',
      );
      expect(harness.unitOfWork.committedVillages).toHaveLength(0);
      expect(harness.unitOfWork.committedAudits).toHaveLength(0);
    },
  );

  it('treats unauthenticated principal resolution as not authorized', async () => {
    const harness = createHarness('village::unauthenticated');
    harness.setPrincipalResolution({ status: 'not-authenticated' });

    await expectOutcome(
      harness.handler.execute(validCommand(), trustedContext),
      'not-authorized',
    );
    expect(harness.unitOfWork.transactions).toHaveLength(0);
    expect(harness.repository.calls).toHaveLength(0);
    expect(harness.audit.calls).toHaveLength(0);
  });

  it('rejects a blank change reason before any write', async () => {
    const harness = createHarness('village::blank-reason');

    await expectOutcome(
      harness.handler.execute(
        { ...validCommand(), changeReason: '   ' },
        trustedContext,
      ),
      'invalid-village',
    );
    expect(harness.repository.calls).toHaveLength(0);
    expect(harness.audit.calls).toHaveLength(0);
  });

  it('classifies a VillageDomainError from the ID supplier as unavailable', async () => {
    const harness = createHarness('village::id-domain-failure');
    harness.idSupplier.domainFailure = true;

    await expectOutcome(
      harness.handler.execute(validCommand(), trustedContext),
      'unavailable',
    );
    expect(harness.repository.calls).toHaveLength(0);
    expect(harness.audit.calls).toHaveLength(0);
    expect(harness.unitOfWork.rolledBack).toBe(1);
  });
});
