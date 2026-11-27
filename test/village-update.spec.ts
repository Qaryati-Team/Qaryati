import type {
  TransactionContext,
  TrustedExecutionContext,
  TrustedPrincipal,
} from '../src/common/application/security-context';
import {
  UpdateVillageHandler,
  type UpdateVillageCommand,
  type VillageUpdateAuthorization,
  type VillageUpdateRepository,
} from '../src/modules/village/application/update-village';
import {
  AdministrativeAffiliation,
  GeographicKnowledgeState,
  GeographicProximity,
  IdentityContextKind,
  IdentityResolutionStatus,
  PlaceReference,
  Village,
  VillageGeography,
  VillageId,
  VillageIdentityContext,
  VillageName,
  VillageNameRole,
} from '../src/modules/village/domain';

const id = VillageId.from('synthetic:village');
const tx = Object.freeze({}) as TransactionContext;
const actor = Object.freeze({}) as TrustedPrincipal;
const context = Object.freeze({}) as TrustedExecutionContext;
const historicalName = {
  text: 'Historical Name',
  roles: [VillageNameRole.Historical, VillageNameRole.Alternative],
  context: {
    language: 'en',
    script: 'Latn',
    temporalContext: 'Archive period',
  },
};
const originalFact = {
  kind: IdentityContextKind.Place,
  description: 'Original identity fact',
};
const originalPlace = { designation: 'Original nearby place' };
const command: UpdateVillageCommand = {
  villageId: id.value,
  expectedRevision: 1,
  changeReason: 'Synthetic change',
  names: [{ text: 'Changed Name', roles: [VillageNameRole.CurrentCommon] }],
};

function fixture(withProtectedAssertions = false) {
  const original = Village.admit({
    id,
    names: [
      VillageName.create({
        text: 'Old Name',
        roles: [VillageNameRole.CurrentCommon, VillageNameRole.English],
      }),
      ...(withProtectedAssertions ? [VillageName.create(historicalName)] : []),
    ],
    identityContext: VillageIdentityContext.resolved([originalFact]),
    geography: VillageGeography.create({
      administrativeAffiliation: AdministrativeAffiliation.unknown(),
      proximity: withProtectedAssertions
        ? GeographicProximity.known([PlaceReference.create(originalPlace)])
        : GeographicProximity.notApplicable(),
    }),
  });
  const findForUpdate: jest.MockedFunction<
    VillageUpdateRepository['findForUpdate']
  > = jest.fn().mockResolvedValue({ village: original, revision: 1 });
  const update: jest.MockedFunction<VillageUpdateRepository['update']> = jest
    .fn()
    .mockResolvedValue(true);
  const authorized: jest.MockedFunction<
    VillageUpdateAuthorization['authorizeForCommit']
  > = jest.fn().mockResolvedValue({ effect: 'allow' });
  const appendVillageUpdated = jest.fn().mockResolvedValue(undefined);
  const dependencies = {
    principalResolver: {
      resolve: async () => ({ status: 'resolved' as const, principal: actor }),
    },
    authorization: { authorizeForCommit: authorized },
    repository: { findForUpdate, update },
    audit: { appendVillageUpdated },
    unitOfWork: {
      run: <T>(operation: (transaction: TransactionContext) => Promise<T>) =>
        operation(tx),
    },
  };
  return {
    original,
    dependencies,
    findForUpdate,
    update,
    authorized,
    appendVillageUpdated,
    handler: new UpdateVillageHandler(dependencies),
  };
}

describe('UpdateVillageHandler', () => {
  it('authorizes the exact Village and rebuilds the snapshot without changing other sections', async () => {
    const f = fixture();
    await expect(f.handler.execute(command, context)).resolves.toEqual({
      villageId: id,
      revision: 2,
    });
    expect(f.authorized).toHaveBeenCalledWith(
      {
        operation: 'Edit Village / Geography / Economy',
        permission: 'W',
        informationType: 'Village Information',
        scope: { kind: 'village', villageId: id.value },
      },
      actor,
      tx,
    );
    expect(f.authorized.mock.invocationCallOrder[0]).toBeLessThan(
      f.findForUpdate.mock.invocationCallOrder[0],
    );
    const [changed] = f.update.mock.calls[0];
    expect(changed.id).toBe(id);
    expect(changed.names[0].text).toBe('Changed Name');
    expect(changed.identityContext).toBe(f.original.identityContext);
    expect(changed.geography.administrativeAffiliation).toEqual(
      f.original.geography.administrativeAffiliation,
    );
    expect(changed.geography.proximity).toEqual(f.original.geography.proximity);
    expect(f.original.names[0].text).toBe('Old Name');
    expect(f.appendVillageUpdated).toHaveBeenCalledWith({
      target: changed,
      actor,
      reason: command.changeReason,
      transaction: tx,
    });
  });

  it.each([
    ['name removal', { names: command.names }],
    [
      'name replacement',
      {
        names: [...command.names!, { ...historicalName, text: 'Replacement' }],
      },
    ],
    [
      'name reclassification',
      {
        names: [
          ...command.names!,
          { ...historicalName, roles: [VillageNameRole.Alternative] },
        ],
      },
    ],
    [
      'name context change',
      {
        names: [
          ...command.names!,
          {
            ...historicalName,
            context: {
              ...historicalName.context,
              temporalContext: 'Other period',
            },
          },
        ],
      },
    ],
    ['name reorder', { names: [historicalName, ...command.names!] }],
    [
      'fact replacement',
      {
        identityContext: {
          status: IdentityResolutionStatus.Resolved,
          facts: [{ ...originalFact, description: 'Replacement' }],
        },
      },
    ],
    [
      'fact removal',
      {
        identityContext: {
          status: IdentityResolutionStatus.Resolved,
          facts: [],
        },
      },
    ],
    [
      'proximity replacement',
      {
        geography: {
          proximity: {
            state: GeographicKnowledgeState.Known,
            places: [{ designation: 'Replacement' }],
          },
        },
      },
    ],
    [
      'proximity removal',
      { geography: { proximity: { state: GeographicKnowledgeState.Unknown } } },
    ],
    [
      'proximity reclassification',
      {
        geography: {
          proximity: {
            state: GeographicKnowledgeState.NotVerified,
            places: [originalPlace],
          },
        },
      },
    ],
  ] satisfies [string, Partial<UpdateVillageCommand>][])(
    'rejects %s before persistence or Audit',
    async (_case, sections) => {
      const f = fixture(true);
      await expect(
        f.handler.execute(
          { ...command, names: undefined, ...sections },
          context,
        ),
      ).rejects.toMatchObject({ outcome: 'invalid-village' });
      expect(f.update).not.toHaveBeenCalled();
      expect(f.appendVillageUpdated).not.toHaveBeenCalled();
    },
  );

  it('allows an ordinary name update and appends assertions at new ordinals', async () => {
    const f = fixture(true);
    const appendedFact = {
      kind: IdentityContextKind.GeographicContext,
      description: 'Additional context',
    };
    await expect(
      f.handler.execute(
        {
          ...command,
          names: [
            ...command.names!,
            { ...historicalName, roles: [...historicalName.roles].reverse() },
          ],
          identityContext: {
            status: IdentityResolutionStatus.Resolved,
            facts: [originalFact, appendedFact],
          },
          geography: {
            proximity: {
              state: GeographicKnowledgeState.Known,
              places: [
                originalPlace,
                { designation: 'Additional nearby place' },
              ],
            },
          },
        },
        context,
      ),
    ).resolves.toEqual({ villageId: id, revision: 2 });
    const [updated, revision, plan, transaction] = f.update.mock.calls[0];
    expect(updated.identityContext.facts).toEqual([originalFact, appendedFact]);
    expect(revision).toBe(1);
    expect(plan).toEqual({
      names: true,
      appendIdentityFactsFrom: 1,
      affiliation: false,
      proximity: { appendPlacesFrom: 1, stateChanged: false },
    });
    expect(transaction).toBe(tx);
    expect(f.appendVillageUpdated).toHaveBeenCalledTimes(1);
  });

  it.each([
    { names: [] },
    { changeReason: undefined },
    { changeReason: '  ' },
    { names: undefined },
    { geography: {} },
    { identityContext: { status: IdentityResolutionStatus.Unresolved } },
  ] satisfies Partial<UpdateVillageCommand>[])(
    'rejects invalid meaning %# before mutation',
    async (changes) => {
      const f = fixture();
      await expect(
        f.handler.execute(
          {
            ...command,
            ...('geography' in changes ? { names: undefined } : {}),
            ...changes,
          } as UpdateVillageCommand,
          context,
        ),
      ).rejects.toMatchObject({ outcome: 'invalid-village' });
      expect(f.update).not.toHaveBeenCalled();
      expect(f.appendVillageUpdated).not.toHaveBeenCalled();
    },
  );

  it.each([
    { villageId: '' },
    { villageId: undefined },
    { villageId: 'id\0bad' },
    { expectedRevision: 0 },
    { expectedRevision: 1.5 },
  ])(
    'rejects invalid identifier or revision %# before authority',
    async (changes) => {
      const f = fixture();
      await expect(
        f.handler.execute(
          { ...command, ...changes } as UpdateVillageCommand,
          context,
        ),
      ).rejects.toMatchObject({ outcome: 'invalid-request' });
      expect(f.authorized).not.toHaveBeenCalled();
    },
  );

  it('denies absent and rejected authorization before target access', async () => {
    const f = fixture();
    f.authorized.mockResolvedValueOnce({ effect: 'deny' });
    await expect(f.handler.execute(command, context)).rejects.toMatchObject({
      outcome: 'not-authorized',
    });
    const missing = new UpdateVillageHandler({
      ...f.dependencies,
      authorization: undefined!,
    });
    await expect(missing.execute(command, context)).rejects.toMatchObject({
      outcome: 'not-authorized',
    });
    expect(f.findForUpdate).not.toHaveBeenCalled();
  });

  it('returns not-found only after authorization and refuses a stale revision', async () => {
    const f = fixture();
    f.findForUpdate.mockResolvedValueOnce(undefined);
    await expect(f.handler.execute(command, context)).rejects.toMatchObject({
      outcome: 'not-found',
    });
    await expect(
      f.handler.execute({ ...command, expectedRevision: 2 }, context),
    ).rejects.toMatchObject({ outcome: 'revision-conflict' });
    expect(f.update).not.toHaveBeenCalled();
  });

  it('reuses the current revision for a semantic no-op and produces no Audit', async () => {
    const f = fixture();
    await expect(
      f.handler.execute(
        {
          ...command,
          names: [
            {
              text: 'Old Name',
              roles: [VillageNameRole.English, VillageNameRole.CurrentCommon],
            },
          ],
          geography: {
            proximity: { state: GeographicKnowledgeState.NotApplicable },
          },
        },
        context,
      ),
    ).resolves.toEqual({ villageId: id, revision: 1 });
    expect(f.update).not.toHaveBeenCalled();
    expect(f.appendVillageUpdated).not.toHaveBeenCalled();
  });

  it('reports a CAS conflict without appending Audit', async () => {
    const f = fixture();
    f.update.mockResolvedValueOnce(false);
    await expect(f.handler.execute(command, context)).rejects.toMatchObject({
      outcome: 'revision-conflict',
    });
    expect(f.appendVillageUpdated).not.toHaveBeenCalled();
  });

  it('sanitizes repository and Audit errors and propagates rejection through the owner', async () => {
    const f = fixture();
    f.update.mockRejectedValueOnce(new Error('private repository details'));
    await expect(f.handler.execute(command, context)).rejects.toThrow(
      /^unavailable$/,
    );
    const started = jest.fn();
    const committed = jest.fn();
    f.appendVillageUpdated.mockRejectedValueOnce(
      new Error('private audit details'),
    );
    const handler = new UpdateVillageHandler({
      ...f.dependencies,
      unitOfWork: {
        async run<T>(
          operation: (transaction: TransactionContext) => Promise<T>,
        ) {
          started();
          const result = await operation(tx);
          committed(result);
          return result;
        },
      },
    });
    await expect(handler.execute(command, context)).rejects.toThrow(
      /^unavailable$/,
    );
    expect(started).toHaveBeenCalledTimes(1);
    expect(committed).not.toHaveBeenCalled();
  });
});
