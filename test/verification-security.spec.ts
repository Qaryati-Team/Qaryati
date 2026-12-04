import type {
  TransactionContext,
  TrustedPrincipal,
} from '../src/common/application/security-context';
import { SessionIssuer } from '../src/modules/identity/application/authentication';
import type {
  EffectiveAuthority,
  PolicyRequest,
} from '../src/modules/identity/domain/authorization';
import {
  authority,
  CREATE_REQUEST,
  identityFixture,
} from './support/identity-fixture';

/**
 * TEST-01: executable D09 / PA-17 / PA-18 / PA-31 / ST-04 checks
 * against the existing trusted Identity policy and UnitOfWork.
 *
 * All grants and editor evidence are synthetic fixtures. The production
 * IdentityStore does not yet provide authoritative authorship/editor history.
 */
const verificationRequest = (): PolicyRequest => ({
  operation: 'Verify Information',
  permission: 'V',
  informationType: 'Historical Knowledge',
  scope: {
    kind: 'object',
    villageId: 'village::synthetic/one',
    objectType: 'knowledge-claim',
    objectId: 'claim::synthetic/one',
  },
});

const verifierGrant = (req: PolicyRequest): EffectiveAuthority => ({
  ...authority(req),
  responsibility: 'Verifier',
});

describe('TEST-01 trusted Verifier authority security', () => {
  it('accepts an independent principal with one exact V grant', async () => {
    const f = await identityFixture();
    const req = verificationRequest();
    f.data.grants = [verifierGrant(req)];
    f.data.editors = ['principal::author', 'principal::material-editor'];

    expect(await f.evaluate(req)).toEqual({ effect: 'allow' });
    expect(f.state.materialEditors).toHaveBeenCalledTimes(2);
    expect(f.commits).toHaveBeenCalledTimes(1);
  });

  it('does not infer V from Contributor write authority', async () => {
    const f = await identityFixture();
    const req = verificationRequest();
    f.data.editors = ['principal::author'];
    f.data.grants = [{ ...authority(req), responsibility: 'Contributor' }];

    await expect(f.evaluate(req)).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
    expect(f.state.materialEditors).not.toHaveBeenCalled();
  });

  it('denies a V grant that expires while loading protected editor history', async () => {
    const f = await identityFixture();
    const req = verificationRequest();
    const grant = verifierGrant(req);
    f.data.grants = [grant];
    jest.mocked(f.state.materialEditors).mockImplementation(async () => {
      f.data.now = grant.expiresAt;
      return ['principal::author'];
    });

    await expect(f.evaluate(req)).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('does not inherit V from an unrelated operation grant', async () => {
    const f = await identityFixture();
    const req = verificationRequest();
    f.data.editors = ['principal::author'];
    f.data.grants = [authority(CREATE_REQUEST)];

    await expect(f.evaluate(req)).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it.each([
    'village',
    'object',
    'object-type',
    'information-type',
    'operation',
  ])('rejects an otherwise valid grant for another %s', async (kind) => {
    const f = await identityFixture();
    const req = verificationRequest();
    const grant = verifierGrant(req);
    f.data.editors = ['principal::author'];

    const otherScope = {
      kind: 'object' as const,
      villageId: 'village::synthetic/one',
      objectType: 'knowledge-claim',
      objectId: 'claim::synthetic/one',
    };
    if (kind === 'village') {
      otherScope.villageId = 'village::synthetic/two';
    }
    if (kind === 'object') {
      otherScope.objectId = 'claim::synthetic/two';
    }
    if (kind === 'object-type') {
      otherScope.objectType = 'population-observation';
    }

    f.data.grants = [
      {
        ...grant,
        scope: otherScope,
        ...(kind === 'information-type'
          ? { informationType: 'Population Information' as const }
          : {}),
        ...(kind === 'operation'
          ? { operation: 'Maintain Historical Knowledge' as const }
          : {}),
      },
    ];

    await expect(f.evaluate(req)).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('denies an ambiguous pair of matching V grants', async () => {
    const f = await identityFixture();
    const req = verificationRequest();
    const grant = verifierGrant(req);
    f.data.grants = [grant, { ...grant, id: 'duplicate-synthetic-grant' }];
    f.data.editors = ['principal::author'];

    await expect(f.evaluate(req)).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it.each([
    ['author', ['synthetic-principal', 'another-editor']],
    ['material editor', ['another-author', 'synthetic-principal']],
  ])(
    'denies a same-principal %s despite V authority',
    async (_label, editors) => {
      const f = await identityFixture();
      const req = verificationRequest();
      f.data.grants = [verifierGrant(req)];
      f.data.editors = editors;

      await expect(f.evaluate(req)).rejects.toThrow();
      expect(f.commits).not.toHaveBeenCalled();
    },
  );

  it('does not permit session switching to bypass self-verification', async () => {
    const f = await identityFixture();
    const req = verificationRequest();
    f.data.grants = [verifierGrant(req)];
    f.data.editors = ['synthetic-principal'];

    const alternative = await new SessionIssuer(f.store, () => true).issue(
      'synthetic-principal',
      60000,
    );
    const second = await f.auth.authenticate(`Bearer ${alternative.token}`);
    if (second.status !== 'authenticated') {
      throw new Error('Synthetic session setup failed.');
    }

    await expect(
      f.work.run((transaction: TransactionContext) =>
        f.policy.evaluate(req, {
          principal: second.principal,
          transaction,
        }),
      ),
    ).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('does not accept a forged principal as a trusted Verifier', async () => {
    const f = await identityFixture();
    const req = verificationRequest();
    f.data.grants = [verifierGrant(req)];
    f.data.editors = ['principal::author'];

    await expect(
      f.work.run((transaction) =>
        f.policy.evaluate(req, {
          principal: {} as TrustedPrincipal,
          transaction,
        }),
      ),
    ).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it.each(['missing', 'unavailable'])(
    'denies %s authoritative editor history',
    async (mode) => {
      const f = await identityFixture();
      const req = verificationRequest();
      f.data.grants = [verifierGrant(req)];
      f.data.editors = undefined;
      if (mode === 'unavailable') {
        jest
          .mocked(f.state.materialEditors)
          .mockRejectedValue(new Error('Private provenance unavailable.'));
      }

      await expect(f.evaluate(req)).rejects.toThrow();
      expect(f.commits).not.toHaveBeenCalled();
    },
  );

  it('rechecks editor history and aborts when author identity becomes known', async () => {
    const f = await identityFixture();
    const req = verificationRequest();
    f.data.grants = [verifierGrant(req)];
    f.data.editors = ['principal::another'];

    await expect(
      f.work.run(async (transaction) => {
        expect(
          await f.policy.evaluate(req, {
            principal: f.resolved.principal,
            transaction,
          }),
        ).toEqual({ effect: 'allow' });
        f.data.editors = ['principal::another', 'synthetic-principal'];
        return 'attempted-success';
      }),
    ).rejects.toThrow();
    expect(f.state.materialEditors).toHaveBeenCalledTimes(2);
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('rechecks absence of editor provenance before commit', async () => {
    const f = await identityFixture();
    const req = verificationRequest();
    f.data.grants = [verifierGrant(req)];
    f.data.editors = ['principal::another'];

    await expect(
      f.work.run(async (transaction) => {
        expect(
          await f.policy.evaluate(req, {
            principal: f.resolved.principal,
            transaction,
          }),
        ).toEqual({ effect: 'allow' });
        f.data.editors = undefined;
        return 'attempted-success';
      }),
    ).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('rechecks a revoked V grant and rolls back at commit', async () => {
    const f = await identityFixture();
    const req = verificationRequest();
    f.data.grants = [verifierGrant(req)];
    f.data.editors = ['principal::another'];

    await expect(
      f.work.run(async (transaction) => {
        expect(
          await f.policy.evaluate(req, {
            principal: f.resolved.principal,
            transaction,
          }),
        ).toEqual({ effect: 'allow' });
        f.data.grants = [{ ...f.data.grants[0], revoked: true }];
        return 'attempted-success';
      }),
    ).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('rechecks changed V scope and rolls back at commit', async () => {
    const f = await identityFixture();
    const req = verificationRequest();
    f.data.grants = [verifierGrant(req)];
    f.data.editors = ['principal::another'];

    await expect(
      f.work.run(async (transaction) => {
        expect(
          await f.policy.evaluate(req, {
            principal: f.resolved.principal,
            transaction,
          }),
        ).toEqual({ effect: 'allow' });
        f.data.grants = [
          {
            ...f.data.grants[0],
            scope: {
              kind: 'object',
              villageId: 'village::synthetic/two',
              objectType: 'knowledge-claim',
              objectId: 'claim::synthetic/one',
            },
          },
        ];
        return 'attempted-success';
      }),
    ).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('rechecks session revocation and rolls back at commit', async () => {
    const f = await identityFixture();
    const req = verificationRequest();
    f.data.grants = [verifierGrant(req)];
    f.data.editors = ['principal::another'];

    await expect(
      f.work.run(async (transaction) => {
        expect(
          await f.policy.evaluate(req, {
            principal: f.resolved.principal,
            transaction,
          }),
        ).toEqual({ effect: 'allow' });
        await f.store.revokeSession(f.issued.sessionId);
        return 'attempted-success';
      }),
    ).rejects.toThrow();
    expect(f.commits).not.toHaveBeenCalled();
  });

  it('keeps multiple bounded responsibilities independent', async () => {
    const f = await identityFixture();
    const req = verificationRequest();
    f.data.editors = ['principal::author'];
    f.data.grants = [verifierGrant(req), authority(CREATE_REQUEST)];

    expect(await f.evaluate(req)).toEqual({ effect: 'allow' });
    expect(f.commits).toHaveBeenCalledTimes(1);
  });
});
