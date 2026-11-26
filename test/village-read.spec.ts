import {
  FieldClassification,
  PublicEligibility,
  UnclassifiedFields,
} from '../src/modules/identity/application/public-eligibility';
import {
  GetVillageDetailsHandler,
  ListVillagesHandler,
  VILLAGE_READ_QUERIES,
  VillageReadRepository,
} from '../src/modules/village/application/village-read';
import { VillageId } from '../src/modules/village/domain';
import { TypeOrmVillageReadRepository } from '../src/modules/village/infrastructure/persistence/typeorm-village-read.repository';

describe('Village read handlers', () => {
  const id = VillageId.from('Opaque:Village-1');
  const village = { id, displayName: 'Synthetic Common Name' };
  const list: jest.MockedFunction<VillageReadRepository['list']> = jest.fn();
  const find: jest.MockedFunction<VillageReadRepository['find']> = jest.fn();
  const repository = { list, find };
  const classify = jest.fn<Promise<FieldClassification>, [string, string]>();
  const eligibility = new PublicEligibility({ classify });
  const listVillages = new ListVillagesHandler(eligibility, repository);
  const getVillage = new GetVillageDetailsHandler(eligibility, repository);

  beforeEach(() => {
    classify.mockReset().mockResolvedValue('Public');
    list.mockReset().mockResolvedValue([village]);
    find.mockReset().mockResolvedValue(village);
  });

  it('prepares the complete fixed projection and ordering before listing', async () => {
    await expect(listVillages.execute()).resolves.toEqual([village]);
    expect(classify.mock.calls).toEqual([
      ['Village Information', 'id'],
      ['Village Information', 'displayName'],
      ['Village Information', 'names.roles'],
    ]);
    expect(list).toHaveBeenCalledWith({
      ...VILLAGE_READ_QUERIES.list,
      records: { classification: 'Public', retired: false },
    });
    expect(classify.mock.invocationCallOrder[2]).toBeLessThan(
      list.mock.invocationCallOrder[0],
    );
  });

  it('reads details by the exact opaque ID and keeps a missing record absent', async () => {
    await expect(getVillage.execute(id.value)).resolves.toEqual(village);
    expect(find).toHaveBeenCalledWith(
      {
        ...VILLAGE_READ_QUERIES.detail,
        records: { classification: 'Public', retired: false },
      },
      id,
    );
    find.mockResolvedValue(undefined);
    await expect(getVillage.execute('missing')).resolves.toBeUndefined();
  });

  it.each(['', '   ', 'id\0suffix'])(
    'rejects invalid IDs before eligibility',
    async (value) => {
      await expect(getVillage.execute(value)).rejects.toMatchObject({
        outcome: 'invalid-id',
      });
      expect(classify).not.toHaveBeenCalled();
      expect(find).not.toHaveBeenCalled();
    },
  );

  it.each(['id', 'displayName', 'names.roles'])(
    'denies both reads when %s is protected, even when only used as a predicate',
    async (protectedField) => {
      classify.mockImplementation(async (_, field) =>
        field === protectedField ? 'Protected' : 'Public',
      );
      await expect(listVillages.execute()).rejects.toMatchObject({
        outcome: 'unavailable',
      });
      await expect(getVillage.execute(id.value)).rejects.toMatchObject({
        outcome: 'unavailable',
      });
      expect(list).not.toHaveBeenCalled();
      expect(find).not.toHaveBeenCalled();
    },
  );

  it('denies Unknown classifications and classification outages before any database access', async () => {
    const transaction = jest.fn();
    const repo = new TypeOrmVillageReadRepository(
      { transaction } as unknown as ConstructorParameters<
        typeof TypeOrmVillageReadRepository
      >[0],
      { resolve: jest.fn() },
    );
    await expect(
      new ListVillagesHandler(
        new PublicEligibility(new UnclassifiedFields()),
        repo,
      ).execute(),
    ).rejects.toMatchObject({ outcome: 'unavailable' });
    classify.mockRejectedValue(new Error('test classification failure'));
    await expect(
      new GetVillageDetailsHandler(eligibility, repo).execute(id.value),
    ).rejects.toMatchObject({
      outcome: 'unavailable',
    });
    expect(transaction).not.toHaveBeenCalled();
  });

  it('sanitizes repository failures for both operations', async () => {
    list.mockRejectedValue(new Error('private SQL diagnostics'));
    find.mockRejectedValue(new Error('private SQL diagnostics'));
    await expect(listVillages.execute()).rejects.toThrow(/^unavailable$/);
    await expect(getVillage.execute(id.value)).rejects.toThrow(/^unavailable$/);
  });

  it('rejects genuine plans for extra, aggregate or different-operation fields before a transaction', async () => {
    const transaction = jest.fn();
    const repo = new TypeOrmVillageReadRepository({
      transaction,
    } as unknown as ConstructorParameters<
      typeof TypeOrmVillageReadRepository
    >[0]);
    const listQuery = VILLAGE_READ_QUERIES.list;
    for (const query of [
      { ...listQuery, select: [...listQuery.select, 'notes'] },
      { ...listQuery, filterFields: [...listQuery.filterFields, 'notes'] },
      { ...listQuery, sortFields: ['notes'] },
      { ...listQuery, aggregateFields: ['notes'] },
      { ...listQuery, informationType: 'Population' },
      VILLAGE_READ_QUERIES.detail,
    ]) {
      const plan = await eligibility.prepare(query);
      expect(plan).toBeDefined();
      await expect(repo.list(plan!)).rejects.toThrow(
        'Unexpected Village public query plan.',
      );
    }
    const plan = await eligibility.prepare(listQuery);
    expect(plan).toBeDefined();
    await expect(repo.list({ ...plan! })).rejects.toThrow(
      'Unapproved public query.',
    );
    await expect(repo.find(plan!, id)).rejects.toThrow(
      'Unexpected Village public query plan.',
    );
    expect(transaction).not.toHaveBeenCalled();
  });

  it('denies a valid field plan if record-level authority is missing', async () => {
    const transaction = jest.fn();
    const repo = new TypeOrmVillageReadRepository({
      transaction,
    } as unknown as ConstructorParameters<
      typeof TypeOrmVillageReadRepository
    >[0]);
    await expect(
      new ListVillagesHandler(eligibility, repo).execute(),
    ).rejects.toMatchObject({
      outcome: 'unavailable',
    });
    expect(transaction).not.toHaveBeenCalled();
  });
});
