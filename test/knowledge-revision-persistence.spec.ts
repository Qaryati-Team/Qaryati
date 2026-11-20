import {
  KnowledgeClaimId,
  KnowledgeStatement,
} from '../src/modules/knowledge/domain';
import {
  captureCommand,
  integrationEnabled,
  KnowledgePostgresFixture,
  syntheticActor,
  testDataSource,
  FixtureCommand,
} from './support/knowledge-revision-postgres';
import { DataSource } from 'typeorm';

const command = (): FixtureCommand => ({
  claimId: KnowledgeClaimId.from('synthetic:claim'),
  expectedRevision: 0,
  statement: KnowledgeStatement.from('Synthetic meaning only.'),
  villages: ['synthetic:village'],
  reason: 'Synthetic creation',
});

describe('TEST-ONLY Knowledge persistence foundation boundaries', () => {
  it('captures an immutable snapshot without granting admission', () => {
    const input = command();
    const snapshot = captureCommand(input);
    (input.villages as string[]).push('other');
    expect(snapshot.villages).toEqual(['synthetic:village']);
    expect(Object.isFrozen(snapshot)).toBe(true);
    expect(Object.isFrozen(snapshot.villages)).toBe(true);
  });
  it.each([
    null,
    undefined,
    [],
    1,
    'text',
    {},
    { ...command(), claimId: { value: 'forged' } },
    { ...command(), statement: { text: 'forged' } },
    { ...command(), extra: true },
    { ...command(), villages: [] },
    { ...command(), villages: ['a', 'a'] },
    { ...command(), villages: [''] },
    { ...command(), reason: '' },
  ])('rejects malformed command %#', (input) => {
    expect(() => captureCommand(input as FixtureCommand)).toThrow();
  });
  it.each([
    -1,
    0.1,
    NaN,
    Infinity,
    Number.MAX_SAFE_INTEGER,
    Number.MAX_SAFE_INTEGER + 1,
  ])('rejects invalid or exhausted head %p', (expectedRevision) => {
    expect(() => captureCommand({ ...command(), expectedRevision })).toThrow();
  });
  it('permits the last allocatable safe revision', () => {
    expect(
      captureCommand({
        ...command(),
        expectedRevision: Number.MAX_SAFE_INTEGER - 1,
      }).expectedRevision,
    ).toBe(Number.MAX_SAFE_INTEGER - 1);
  });
  it('does not invoke accessor fields', () => {
    const getter = jest.fn(() => 0);
    const input = Object.defineProperty(command(), 'expectedRevision', {
      get: getter,
    });
    expect(() => captureCommand(input)).toThrow();
    expect(getter).not.toHaveBeenCalled();
  });
  it('captures Proxy descriptor values once', () => {
    let reads = 0;
    const proxy = new Proxy(command(), {
      getOwnPropertyDescriptor(target, key) {
        if (key === 'reason')
          return {
            configurable: true,
            enumerable: true,
            value: ++reads === 1 ? 'synthetic reason' : '',
          };
        return Object.getOwnPropertyDescriptor(target, key);
      },
    });
    expect(captureCommand(proxy).reason).toBe('synthetic reason');
    expect(reads).toBe(1);
  });
  it('rejects throwing Proxies without retaining values', () => {
    expect(() =>
      captureCommand(
        new Proxy(command(), {
          ownKeys() {
            throw new Error('hostile');
          },
        }),
      ),
    ).toThrow();
  });
  it('freezes explicitly synthetic actors', () => {
    const actor = syntheticActor('synthetic:actor', ['synthetic:village']);
    expect(Object.isFrozen(actor)).toBe(true);
    expect(Object.isFrozen(actor.villages)).toBe(true);
  });
  it('requires opt-in and both credentials without connecting', () => {
    expect(integrationEnabled({})).toBe(false);
    expect(integrationEnabled({ KNOWLEDGE_TEST_ALLOW_SCHEMA: 'true' })).toBe(
      false,
    );
    expect(
      integrationEnabled({
        KNOWLEDGE_TEST_ALLOW_SCHEMA: 'true',
        CITATION_TEST_DB_USER: 'qaryati_test_user',
      }),
    ).toBe(false);
    expect(() => testDataSource({})).toThrow();
  });
  it('refuses an unapproved role before connecting', () => {
    expect(() =>
      integrationEnabled({
        KNOWLEDGE_TEST_ALLOW_SCHEMA: 'true',
        CITATION_TEST_DB_USER: 'other',
        CITATION_TEST_DB_PASSWORD: 'synthetic-not-a-credential',
      }),
    ).toThrow('Unauthorized test role');
  });
  it('pins all database safety options despite unrelated environment fields', () => {
    const source = testDataSource({
      KNOWLEDGE_TEST_ALLOW_SCHEMA: 'true',
      CITATION_TEST_DB_USER: 'qaryati_test_user',
      CITATION_TEST_DB_PASSWORD: 'synthetic-not-a-credential',
      DB_NAME: 'not-allowed',
      DB_HOST: 'not-allowed',
    });
    expect(source.options).toMatchObject({
      host: '127.0.0.1',
      port: 5432,
      database: 'qaryati_src02_test',
      synchronize: false,
      migrationsRun: false,
      logging: false,
    });
    expect(source.isInitialized).toBe(false);
  });
  it('rejects an unsafe injected DataSource', () => {
    const source = new DataSource({
      type: 'postgres',
      database: 'not-allowed',
    });
    expect(() => new KnowledgePostgresFixture(source)).toThrow(
      'Unsafe test connection',
    );
  });
});
