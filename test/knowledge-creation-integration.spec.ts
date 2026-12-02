/** Synthetic authority/admission/Audit and database doubles. These unit tests
 * execute real orchestration/repositories/policy, NOT PostgreSQL atomicity. */
import { DataSource, EntityManager } from 'typeorm';
import type {
  TransactionContext,
  TrustedExecutionContext,
} from '../src/common/application/security-context';
import {
  AuthenticationService,
  SessionStore,
} from '../src/modules/identity/application/authentication';
import {
  PolicyDecision,
  AuthorityState,
} from '../src/modules/identity/application/policy';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import {
  KnowledgeClaimId,
  KnowledgeStatement,
} from '../src/modules/knowledge/domain';
import { VillageId } from '../src/modules/village/domain';
import { SourceId } from '../src/modules/sources/domain';
import {
  createKnowledgeCreationIntegration,
  KnowledgeCreationIntegrationOptions,
} from '../src/modules/knowledge/infrastructure/knowledge-creation-integration';
import { KnowledgeCreationParticipation } from '../src/modules/sources/infrastructure/citation-persistence-guards';
import { KnowledgeInitialCitationEvidence } from '../src/modules/knowledge/infrastructure/knowledge-initial-evidence';
import { TypeOrmCitationEvidenceRepository } from '../src/modules/sources/infrastructure/persistence/typeorm-citation-evidence.repository';
import { KnowledgeRevision } from '../src/modules/knowledge/domain';
import { Citation } from '../src/modules/sources/domain';
import { TypeOrmKnowledgeCurrentMeaning } from '../src/modules/knowledge/infrastructure/persistence/typeorm-current-meaning';
import { TypeOrmKnowledgeCreationContent } from '../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge-creation-content';
import { authority } from './support/identity-fixture';
import { decisionFixture } from './support/citation-security-database';

const actorId = '00000000-0000-4000-8000-000000000001';
const intent = () => ({
  villageId: VillageId.from('synthetic:v1'),
  statement: KnowledgeStatement.from('Synthetic private meaning'),
  origins: [1, 2].map((n) => ({
    sourceId: SourceId.from(`synthetic:s${n}`),
    locator: 'PRIVATE locator',
  })),
  reason: 'Synthetic creation',
});
async function fixture() {
  const store: SessionStore = {
    findActive: async () => ({
      sessionId: 'synthetic-session',
      principalId: actorId,
      kind: 'human',
    }),
    insertSession: async () => {},
    revokeSession: async () => {},
  };
  const auth = new AuthenticationService(store);
  const login = await auth.authenticate(`Bearer qar_${'a'.repeat(43)}`);
  if (login.status !== 'authenticated') throw new Error('Fixture');
  const state = {
    allowed: true,
    adequate: true,
    auditFails: false,
    wrongManager: false,
    lateFailure: false,
    village: true,
    head: 0,
    duplicate: false,
    aborted: false,
  };
  const commits = jest.fn(),
    writes: unknown[] = [];
  const connection = {};
  const query = jest.fn(
    async (sql: string, params?: unknown[]): Promise<unknown> => {
      if (state.aborted) throw new Error('PRIVATE database error');
      if (sql.includes('pg_backend_pid'))
        return [{ backend: 42, transaction: '123' }];
      if (sql.includes('clock_timestamp')) return [{ checked_at: new Date() }];
      if (sql.includes('information_source')) return [{ id: params![0] }];
      if (sql.startsWith('SELECT id FROM village'))
        return [{ id: 'synthetic:v1' }];
      if (
        sql.startsWith('SELECT c.id') ||
        sql.includes('knowledge_claim WHERE')
      )
        return [{ id: params![0] }];
      if (sql.startsWith('SELECT village_id FROM knowledge_claim_village'))
        return [{ village_id: 'synthetic:v1' }];
      if (sql.startsWith('SELECT evidence_version'))
        return state.head ? [{ evidence_version: String(state.head) }] : [];
      if (sql.startsWith('UPDATE knowledge_citation_head')) {
        if (params![2] !== state.head) return [[], 0];
        state.head = Number(params![0]);
        return [[{}], 1];
      }
      return [];
    },
  );
  const manager = {
    connection,
    query,
    insert: jest.fn(async (_entity: unknown, row: unknown) => {
      if (state.duplicate) throw new Error('PRIVATE collision');
      writes.push(row);
    }),
  } as unknown as EntityManager;
  const runner = {
    connection,
    manager,
    isTransactionActive: true,
    isReleased: false,
  };
  Object.assign(manager, { queryRunner: runner });
  const work = new IdentityUnitOfWork({
    transaction: async (
      _isolation: string,
      fn: (m: EntityManager) => Promise<unknown>,
    ) => {
      runner.isTransactionActive = true;
      try {
        const value = await fn(manager);
        commits();
        return value;
      } catch (e) {
        writes.length = 0;
        throw e;
      } finally {
        runner.isTransactionActive = false;
      }
    },
  } as unknown as DataSource);
  const authorities: AuthorityState = {
    lock: async (tx) => {
      work.manager(tx);
    },
    now: async () => Date.now(),
    activeIdentity: async () => true,
    authorities: async () =>
      state.allowed
        ? [
            {
              ...authority({
                operation: 'Maintain Historical Knowledge',
                permission: 'W',
                informationType: 'Historical Knowledge',
                scope: { kind: 'village', villageId: 'synthetic:v1' },
              }),
              principalId: actorId,
            },
            {
              ...authority({
                operation: 'Maintain Source Attribution',
                permission: 'W',
                informationType: 'Source Attribution',
                scope: {
                  kind: 'object',
                  villageId: 'synthetic:v1',
                  objectType: 'knowledge-claim',
                  objectId: 'synthetic:new',
                },
              }),
              principalId: actorId,
            },
          ]
        : [],
    materialEditors: async () => undefined,
  };
  const policy = new PolicyDecision(auth, authorities, work);
  const decisions = decisionFixture();
  const participant = {
    manager: (tx: TransactionContext) =>
      state.wrongManager ? ({} as EntityManager) : work.manager(tx),
  };
  const options: KnowledgeCreationIntegrationOptions = {
    work,
    authentication: auth,
    policy,
    claimIds: { next: () => KnowledgeClaimId.from('synthetic:new') },
    eventIds: {
      next: jest.fn().mockReturnValueOnce('e1').mockReturnValueOnce('e2'),
    },
    admission: {
      ...participant,
      evaluate: async () =>
        state.adequate
          ? { status: 'sufficient', review: {} }
          : { status: 'inadequate' },
      recheck: async () => state.adequate,
    },
    sourceUse: { ...decisions.provider, ...participant },
    villageEligibility: { ...participant, permits: async () => state.village },
    citationAudit: {
      ...participant,
      appendPopulation: async () => {
        throw new Error('Unsupported');
      },
      appendKnowledge: async () => {
        if (state.auditFails) throw new Error('PRIVATE audit error');
      },
    },
    knowledgeAudit: {
      ...participant,
      append: async () => {
        if (state.auditFails) throw new Error('PRIVATE audit error');
        if (state.lateFailure) state.aborted = true;
      },
    },
  };
  return {
    options,
    state,
    decisions,
    manager,
    runner,
    writes,
    commits,
    query,
    login,
    work,
  };
}

describe('Creation-only integrated production composition with synthetic unit dependencies', () => {
  it('connects real handlers, repositories and scoped policy with two exact initial events', async () => {
    const f = await fixture();
    const result = await createKnowledgeCreationIntegration(f.options).create(
      intent(),
      f.login.context,
    );
    expect(result.status).toBe('admitted');
    expect(f.commits).toHaveBeenCalledTimes(1);
    expect(f.state.head).toBe(2);
    expect(f.writes).toHaveLength(5);
    expect(JSON.stringify(result)).not.toMatch(/PRIVATE|statement|locator/);
    expect(
      f.query.mock.calls
        .filter(([sql]) => sql.includes('information_source'))
        .every(
          ([sql]) => sql === 'SELECT id FROM information_source WHERE id=$1',
        ),
    ).toBe(true);
  });
  it('initializes revision one before evidence and cannot reuse its closed creation owner', async () => {
    const f = await fixture();
    const original = TypeOrmKnowledgeCurrentMeaning.prototype.initialize;
    let captured:
      | {
          provider: TypeOrmKnowledgeCurrentMeaning;
          args: Parameters<typeof original>;
        }
      | undefined;
    const spy = jest.spyOn(
      TypeOrmKnowledgeCurrentMeaning.prototype,
      'initialize',
    );
    spy.mockImplementation(async function (
      this: TypeOrmKnowledgeCurrentMeaning,
      ...args
    ) {
      captured = { provider: this, args };
      return original.apply(this, args);
    });
    try {
      expect(
        await createKnowledgeCreationIntegration(f.options).create(
          intent(),
          f.login.context,
        ),
      ).toMatchObject({ status: 'admitted' });
      expect(captured).toBeDefined();
      expect(captured!.args[2]).toBe(1);
      const sql = f.query.mock.calls.map(([sql]) => sql);
      const pointer = sql.findIndex((s) =>
        s.startsWith('INSERT INTO knowledge_current_meaning'),
      );
      const evidence = sql.findIndex((s) =>
        s.includes('knowledge_citation_head'),
      );
      expect(pointer).toBeGreaterThan(-1);
      expect(evidence).toBeGreaterThan(pointer);
      await expect(
        original.apply(captured!.provider, captured!.args),
      ).rejects.toMatchObject({ code: 'unavailable' });
      expect(f.commits).toHaveBeenCalledTimes(1);
    } finally {
      spy.mockRestore();
    }
  });
  it.each([
    'claim',
    'village',
    'revision',
    'foreign',
    'duplicate',
    'advance',
    'resolve',
  ] as const)(
    'creation pointer authority rejects %s use and prevents commit',
    async (mode) => {
      const f = await fixture();
      const original = TypeOrmKnowledgeCurrentMeaning.prototype.initialize;
      let reached = false,
        rejected = false;
      let resolved: unknown;
      const spy = jest.spyOn(
        TypeOrmKnowledgeCurrentMeaning.prototype,
        'initialize',
      );
      spy.mockImplementation(async function (
        this: TypeOrmKnowledgeCurrentMeaning,
        village,
        claim,
        revision,
        tx,
      ) {
        reached = true;
        try {
          if (mode === 'duplicate') {
            await original.call(this, village, claim, revision, tx);
            await original.call(this, village, claim, revision, tx);
          } else if (mode === 'advance')
            await this.advance(village, claim, 1, 2, tx);
          else if (mode === 'resolve') {
            resolved = await this.resolveLocked(village, claim, tx);
            rejected = true;
          } else
            await original.call(
              this,
              mode === 'village' ? VillageId.from(village.value) : village,
              mode === 'claim' ? KnowledgeClaimId.from(claim.value) : claim,
              mode === 'revision' ? 2 : revision,
              mode === 'foreign' ? ({} as TransactionContext) : tx,
            );
        } catch {
          rejected = true;
          throw new Error('Synthetic initialization rejected');
        }
      });
      try {
        const result = await createKnowledgeCreationIntegration(
          f.options,
        ).create(intent(), f.login.context);
        expect(reached).toBe(true);
        expect(rejected).toBe(true);
        if (mode === 'resolve')
          expect(resolved).toEqual({ status: 'unavailable' });
        expect(result).toEqual({ status: 'unavailable' });
        expect(f.commits).not.toHaveBeenCalled();
        expect(f.writes).toEqual([]);
      } finally {
        spy.mockRestore();
      }
    },
  );
  it.each(['target', 'actor', 'revision'] as const)(
    'rejects copied creation %s participation before pointer persistence',
    async (mode) => {
      const f = await fixture();
      const owns = TypeOrmKnowledgeCreationContent.prototype.ownsCreation;
      let reached = false;
      const spy = jest.spyOn(
        TypeOrmKnowledgeCreationContent.prototype,
        'ownsCreation',
      );
      spy.mockImplementation(function (
        this: TypeOrmKnowledgeCreationContent,
        target,
        next,
        actor,
        tx,
      ) {
        reached = true;
        return owns.call(
          this,
          mode === 'target' ? { ...target } : target,
          mode === 'revision'
            ? KnowledgeRevision.create({
                claimId: next.claimId,
                meaningRevision: next.meaningRevision,
                statement: KnowledgeStatement.from(next.statement.text),
              })
            : next,
          mode === 'actor' ? { ...actor } : actor,
          tx,
        );
      });
      try {
        expect(
          await createKnowledgeCreationIntegration(f.options).create(
            intent(),
            f.login.context,
          ),
        ).toEqual({ status: 'unavailable' });
        expect(reached).toBe(true);
        expect(
          f.query.mock.calls.some(([sql]) =>
            sql.startsWith('INSERT INTO knowledge_current_meaning'),
          ),
        ).toBe(false);
        expect(f.commits).not.toHaveBeenCalled();
      } finally {
        spy.mockRestore();
      }
    },
  );
  it.each([
    'admission',
    'sourceUse',
    'knowledgeAudit',
    'citationAudit',
    'villageEligibility',
  ] as const)('fails before transaction when %s is missing', async (key) => {
    const f = await fixture();
    const options = { ...f.options, [key]: undefined };
    expect(
      await createKnowledgeCreationIntegration(options).create(
        intent(),
        f.login.context,
      ),
    ).toEqual({ status: 'unavailable' });
    expect(f.query).not.toHaveBeenCalled();
    expect(f.commits).not.toHaveBeenCalled();
  });
  it.each(['allowed', 'adequate', 'village'] as const)(
    'rolls back when %s denies',
    async (key) => {
      const f = await fixture();
      f.state[key] = false;
      const result = await createKnowledgeCreationIntegration(f.options).create(
        intent(),
        f.login.context,
      );
      expect(result.status).not.toBe('admitted');
      expect(f.writes).toEqual([]);
      expect(f.commits).not.toHaveBeenCalled();
      expect(
        f.query.mock.calls.some(([sql]) => sql.includes('information_source')),
      ).toBe(false);
    },
  );
  it.each(['auditFails', 'wrongManager', 'duplicate', 'lateFailure'] as const)(
    'rejects %s without private errors or successful receipt',
    async (key) => {
      const f = await fixture();
      f.state[key] = true;
      const result = await createKnowledgeCreationIntegration(f.options).create(
        intent(),
        f.login.context,
      );
      expect(result.status).not.toBe('admitted');
      expect(JSON.stringify(result)).not.toMatch(/PRIVATE/);
      expect(f.commits).not.toHaveBeenCalled();
      expect(f.writes).toEqual([]);
    },
  );
  it('rejects forged contexts and source-use denial', async () => {
    const f = await fixture();
    const service = createKnowledgeCreationIntegration(f.options);
    expect(
      (await service.create(intent(), {} as TrustedExecutionContext)).status,
    ).toBe('denied');
    f.decisions.state.allowed = false;
    expect((await service.create(intent(), f.login.context)).status).not.toBe(
      'admitted',
    );
    expect(f.commits).not.toHaveBeenCalled();
  });
  it('rejects hostile request accessors without invoking them and exposes no revision operation', async () => {
    const f = await fixture();
    const service = createKnowledgeCreationIntegration(f.options);
    const get = jest.fn(() => {
      throw new Error('PRIVATE');
    });
    expect(
      (
        await service.create(
          Object.defineProperty(intent(), 'origins', { get }),
          f.login.context,
        )
      ).status,
    ).toBe('invalid-intent');
    expect(get).not.toHaveBeenCalled();
    expect('reviseMaterialMeaning' in service).toBe(false);
  });
  it('rejects foreign/closed contexts and poisons caught manager-substitution failures', async () => {
    const f = await fixture();
    const p = new KnowledgeCreationParticipation(f.work, [
      { manager: (tx) => f.work.manager(tx) },
    ]);
    expect(await p.verify({} as TransactionContext)).toBe(false);
    let closed!: TransactionContext;
    await f.work.run(async (tx) => {
      closed = tx;
      expect(await p.verify(tx)).toBe(true);
    });
    expect(await p.verify(closed)).toBe(false);
    await expect(
      f.work.run(async (tx) => {
        expect(await p.verify(tx)).toBe(true);
        f.runner.manager = {} as EntityManager;
        expect(await p.verify(tx)).toBe(false);
      }),
    ).rejects.toThrow();
  });
  it('revokes source-use after evidence and rejects during commit checks', async () => {
    const f = await fixture();
    const original = f.options.knowledgeAudit!;
    const service = createKnowledgeCreationIntegration({
      ...f.options,
      knowledgeAudit: {
        ...original,
        append: async () => {
          f.decisions.state.valid = false;
        },
      },
    });
    expect((await service.create(intent(), f.login.context)).status).not.toBe(
      'admitted',
    );
    expect(f.commits).not.toHaveBeenCalled();
    expect(f.writes).toEqual([]);
  });
  it('rejects an Audit-registered precommit check that swallows a SQL failure', async () => {
    const f = await fixture(),
      audit = f.options.knowledgeAudit!;
    const service = createKnowledgeCreationIntegration({
      ...f.options,
      knowledgeAudit: {
        ...audit,
        append: async (...args) => {
          await audit.append(...args);
          f.work.register(args[4], async () => {
            f.state.aborted = true;
          });
        },
      },
    });
    expect((await service.create(intent(), f.login.context)).status).not.toBe(
      'admitted',
    );
    expect(f.commits).not.toHaveBeenCalled();
    expect(f.writes).toEqual([]);
  });
  it('rejects stale initial evidence-head CAS rather than retrying or resetting it', async () => {
    const f = await fixture();
    f.state.head = 1;
    expect(
      (
        await createKnowledgeCreationIntegration(f.options).create(
          intent(),
          f.login.context,
        )
      ).status,
    ).not.toBe('admitted');
    expect(f.commits).not.toHaveBeenCalled();
    expect(f.writes).toEqual([]);
  });
  it.each(['subject', 'revision', 'kind'] as const)(
    'poisons caught exact-citation %s mismatches before persistence',
    async (mismatch) => {
      const f = await fixture(),
        claimId = KnowledgeClaimId.from('synthetic:new');
      const repository = new TypeOrmCitationEvidenceRepository(f.work);
      const append = jest.spyOn(repository, 'appendKnowledge');
      const evidence = new KnowledgeInitialCitationEvidence(
        f.work,
        repository,
        { next: () => 'event' },
        () => true, // Test-only creation capability; mismatch validation below.
      );
      const citation = Citation.create({
        sourceId: SourceId.from('synthetic:source'),
        target: {
          kind:
            mismatch === 'kind' ? 'population-observation' : 'knowledge-claim',
          subjectId: mismatch === 'subject' ? 'other' : claimId.value,
          meaningRevision: mismatch === 'revision' ? 2 : 1,
        },
      });
      await expect(
        f.work.run(async (tx) => {
          try {
            await evidence.attach(
              { action: 'create', claimId, villageId: intent().villageId },
              KnowledgeRevision.create({
                claimId,
                meaningRevision: 1,
                statement: intent().statement,
              }),
              [citation],
              { principal: f.login.principal, actorId },
              'Synthetic',
              tx,
            );
          } catch {
            /* caller catches: unit must remain poisoned */
          }
        }),
      ).rejects.toThrow();
      expect(append).not.toHaveBeenCalled();
      expect(f.commits).not.toHaveBeenCalled();
    },
  );
  it('rejects backend/transaction identity substitution and released runners', async () => {
    const f = await fixture();
    const p = new KnowledgeCreationParticipation(f.work, [
      { manager: (tx) => f.work.manager(tx) },
    ]);
    await expect(
      f.work.run(async (tx) => {
        expect(await p.verify(tx)).toBe(true);
        f.query.mockResolvedValueOnce([{ backend: 99, transaction: '124' }]);
        expect(await p.verify(tx)).toBe(false);
      }),
    ).rejects.toThrow();
    await expect(
      f.work.run(async (tx) => {
        f.runner.isReleased = true;
        expect(await p.verify(tx)).toBe(false);
      }),
    ).rejects.toThrow();
  });
  it('refuses initial attachment without a matching freshly created claim capability', async () => {
    const f = await fixture(),
      claimId = KnowledgeClaimId.from('synthetic:new');
    const repository = new TypeOrmCitationEvidenceRepository(f.work);
    const append = jest.spyOn(repository, 'appendKnowledge');
    const evidence = new KnowledgeInitialCitationEvidence(
      f.work,
      repository,
      { next: () => 'event' },
      () => false,
    );
    await expect(
      f.work.run(async (tx) => {
        try {
          await evidence.attach(
            { action: 'create', claimId, villageId: intent().villageId },
            KnowledgeRevision.create({
              claimId,
              meaningRevision: 1,
              statement: intent().statement,
            }),
            [
              Citation.create({
                sourceId: SourceId.from('synthetic:source'),
                target: {
                  kind: 'knowledge-claim',
                  subjectId: claimId.value,
                  meaningRevision: 1,
                },
              }),
            ],
            { principal: f.login.principal, actorId },
            'Synthetic',
            tx,
          );
        } catch {
          /* caller cannot turn a denied attachment into a commit */
        }
      }),
    ).rejects.toThrow();
    expect(append).not.toHaveBeenCalled();
    expect(f.commits).not.toHaveBeenCalled();
  });
});
