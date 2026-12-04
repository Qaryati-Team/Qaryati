import type { DataSource, EntityManager } from 'typeorm';
import type { TransactionContext } from '../src/common/application/security-context';
import { PostgresPopulationD11Audit } from '../src/modules/audit/infrastructure/postgres-population-d11-audit';
import { AuthorizationDeniedError } from '../src/modules/identity/domain/authorization';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import type {
  CorrectionParticipation,
  PopulationCorrectionBinding,
} from '../src/modules/population/application/population-correction.ports';
import { PopulationObservationMapper } from '../src/modules/population/infrastructure/persistence/population-observation.mapper';
import * as correction from '../src/modules/population/infrastructure/population-correction-host';
import type { StagedPopulationCorrectionCitation } from '../src/modules/sources/application/population-correction-citation.ports';
import { SourceId } from '../src/modules/sources/domain';
import { identityFixture } from './support/identity-fixture';

async function fixture() {
  const identity = await identityFixture();
  const candidate = PopulationObservationMapper.toDomain({
    id: 'synthetic:observation',
    villageId: 'synthetic:village',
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
  const binding: PopulationCorrectionBinding = Object.freeze({
    candidate,
    sourceId: SourceId.from('synthetic:source'),
    principal: identity.resolved.principal,
    actorId: 'synthetic-principal',
    purpose: 'population-correction-citation',
    expectedPredecessor: 1,
    plannedSuccessor: 2,
    eventId: 'synthetic:citation',
    expectedEvidenceVersion: 3,
    reason: 'Synthetic correction',
  });
  const receipt: StagedPopulationCorrectionCitation = Object.freeze({
    eventId: binding.eventId,
    observationId: candidate.id.value,
    villageId: candidate.villageId.value,
    revisionNumber: binding.plannedSuccessor,
    sourceId: binding.sourceId.value,
    actorId: binding.actorId,
    evidenceVersion: 4,
    recordedAt: '2026-01-01T00:00:00.000042Z',
  });
  const query = jest.fn(async (sql: string) =>
    sql.includes('FROM population_citation_event')
      ? [{ recorded_at: receipt.recordedAt }]
      : [],
  );
  const work = new IdentityUnitOfWork({
    transaction: async (
      _level: string,
      run: (manager: EntityManager) => Promise<unknown>,
    ) =>
      run({
        query,
        queryRunner: { isTransactionActive: true },
      } as unknown as EntityManager),
  } as DataSource);
  const participation = Object.freeze({}) as CorrectionParticipation;
  const recognize = jest
    .spyOn(correction, 'recognizePopulationCorrection')
    .mockResolvedValue(binding);
  const audit = new PostgresPopulationD11Audit(identity.auth, work);
  const append = (tx: TransactionContext, row = receipt) =>
    audit.appendCorrection(participation, binding, tx, row);
  return {
    binding,
    receipt,
    query,
    work,
    recognize,
    participation,
    audit,
    append,
  };
}

afterEach(() => jest.restoreAllMocks());

describe('Population correction D11', () => {
  it('uses the Member 3 receipt and writes two distinct exact-revision Audit actions after recognition', async () => {
    const f = await fixture();
    const citation = { append: jest.fn(async () => f.receipt) };
    await f.work.run(async (tx) => {
      await f.audit
        .correctionEffects(citation)
        .append(f.participation, f.binding, tx);
      expect(f.recognize).toHaveBeenCalledWith(
        f.participation,
        tx,
        f.binding,
        f.work,
      );
      expect(citation.append).toHaveBeenCalledWith(
        f.participation,
        f.binding,
        tx,
      );
      expect(f.query).toHaveBeenCalledWith(
        expect.stringContaining('JOIN population_revision'),
        [
          f.binding.eventId,
          f.receipt.observationId,
          f.receipt.villageId,
          2,
          1,
          f.receipt.sourceId,
          f.receipt.actorId,
          4,
          f.binding.reason,
        ],
      );
      const sql = f.query.mock.calls[1][0];
      expect(sql).toContain("'PopulationCitationEvidenceAppended'");
      expect(sql).toContain("'PopulationRevisionCorrected'");
    });
  });

  it.each([
    { revisionNumber: 1 },
    { observationId: 'other-observation' },
    { eventId: 'other-event' },
    { villageId: 'other-village' },
    { sourceId: 'other-source' },
    { actorId: 'other-actor' },
    { evidenceVersion: 5 },
    { recordedAt: '2026-01-01T00:00:00.000043Z' },
  ] satisfies Array<Partial<StagedPopulationCorrectionCitation>>)(
    'poisons the owner after a caught receipt mismatch %j',
    async (change) => {
      const f = await fixture();
      await expect(
        f.work.run(async (tx) => {
          await expect(
            f.append(tx, { ...f.receipt, ...change }),
          ).rejects.toThrow('Required Population correction Audit failed.');
        }),
      ).rejects.toThrow(AuthorizationDeniedError);
      expect(
        f.query.mock.calls.some(([sql]) => sql.includes('INSERT INTO')),
      ).toBe(false);
    },
  );

  it.each([' ', ' padded '])('rejects invalid reason %j', async (reason) => {
    const f = await fixture();
    f.recognize.mockResolvedValueOnce({ ...f.binding, reason });
    await expect(
      f.work.run(async (tx) => {
        await expect(f.append(tx)).rejects.toThrow(
          'Required Population correction Audit failed.',
        );
      }),
    ).rejects.toThrow(AuthorizationDeniedError);
    expect(f.query).not.toHaveBeenCalled();
  });

  it('marks the owner rollback-only on a caught duplicate insert error', async () => {
    const f = await fixture();
    f.query.mockResolvedValueOnce([{ recorded_at: f.receipt.recordedAt }]);
    f.query.mockRejectedValueOnce(new Error('duplicate'));
    await expect(
      f.work.run(async (tx) => {
        await expect(f.append(tx)).rejects.toThrow(
          'Required Population correction Audit failed.',
        );
      }),
    ).rejects.toThrow(AuthorizationDeniedError);
  });

  it('does not use or poison a transaction after unrecognized participation', async () => {
    const f = await fixture();
    f.recognize.mockResolvedValue(undefined);
    const manager = jest.spyOn(f.work, 'manager');
    const deny = jest.spyOn(f.work, 'deny');
    await f.work.run(async (tx) => {
      await expect(f.append(tx)).rejects.toThrow(
        'Population correction Audit participation denied.',
      );
      expect(manager).not.toHaveBeenCalled();
      expect(deny).not.toHaveBeenCalled();
    });
  });
});
