/** Real orchestration/adapters with synthetic authority and SQL doubles only. */
import { DataSource, EntityManager } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { AuthenticationService } from '../src/modules/identity/application/authentication';
import { PolicyDecision } from '../src/modules/identity/application/policy';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import {
  KnowledgeClaimId,
  KnowledgeStatement,
} from '../src/modules/knowledge/domain';
import { VillageId } from '../src/modules/village/domain';
import { SourceId } from '../src/modules/sources/domain';
import {
  createKnowledgeMaterialRevisionIntegration,
  KnowledgeMaterialRevisionIntegrationOptions,
} from '../src/modules/knowledge/infrastructure/knowledge-material-revision-integration';
import { authority, identityFixture } from './support/identity-fixture';
import type { KnowledgeMaterialRevisionBinding } from '../src/modules/knowledge/application/knowledge-material-revision-policy.ports';

async function fixture() {
  const iam = await identityFixture(),
    actorId = randomUUID();
  jest.spyOn(iam.store, 'findActive').mockImplementation(async () => ({
    sessionId: 'unit-session',
    principalId: actorId,
    kind: 'human',
  }));
  const auth = new AuthenticationService(iam.store);
  const resolved = await auth.authenticate(`Bearer ${iam.issued.token}`);
  if (resolved.status !== 'authenticated') throw new Error('Fixture auth');
  const command = {
    claimId: KnowledgeClaimId.from('synthetic:claim'),
    villageId: VillageId.from('synthetic:v1'),
    expectedRevision: 7,
    statement: KnowledgeStatement.from('Synthetic revised meaning'),
    origins: [{ sourceId: SourceId.from('synthetic:source/a') }],
    reason: 'Synthetic revision',
  };
  const state = {
    pointer: '7',
    head: '1',
    allowed: true,
    valid: true,
    retired: false,
    broken: false,
    shared: false,
    missingPointer: false,
    missingSource: false,
    admission: true,
    admissionValid: true,
  };
  const writes: { kind: string; row: Record<string, unknown> }[] = [],
    order: string[] = [];
  const query = jest.fn(async (sql: string, params?: unknown[]) => {
    if (sql.includes('FROM knowledge_claim WHERE')) order.push('claim');
    if (sql.includes('AS retired')) order.push('lifecycle');
    if (
      sql.includes('FROM knowledge_citation_head') &&
      sql.includes('FOR UPDATE')
    )
      order.push('head');
    if (state.broken) throw new Error('PRIVATE SQL');
    if (sql.includes('pg_backend_pid'))
      return [{ backend: 100, transaction: '200' }];
    if (sql.includes('clock_timestamp'))
      return [{ now: new Date(), checked_at: new Date() }];
    if (sql.includes('FROM knowledge_claim WHERE'))
      return [{ id: command.claimId.value }];
    if (sql.includes('FOR UPDATE OF c')) return [{ id: command.claimId.value }];
    if (sql.includes('AS retired')) return [{ retired: state.retired }];
    if (sql.startsWith('SELECT meaning_revision'))
      return state.missingPointer ? [] : [{ meaning_revision: state.pointer }];
    if (sql.includes('SELECT r.meaning_revision'))
      return [{ meaning_revision: state.pointer }];
    if (sql.includes('SELECT r.statement'))
      return [
        {
          statement: 'Synthetic previous meaning',
          author_principal_id: actorId,
        },
      ];
    if (sql.includes('SELECT DISTINCT editor'))
      return [{ editor_principal_id: actorId }];
    if (sql.includes('FROM knowledge_claim_village'))
      return (
        state.shared ? ['synthetic:v1', 'synthetic:v2'] : ['synthetic:v1']
      ).map((village_id) => ({ village_id }));
    if (sql.includes('FROM knowledge_citation_head'))
      return [{ evidence_version: state.head }];
    if (sql.includes('FROM information_source')) {
      order.push('source');
      return state.missingSource
        ? []
        : [{ id: command.origins[0].sourceId.value }];
    }
    if (sql.startsWith('UPDATE knowledge_citation_head')) {
      state.head = String(params![0]);
      return [[{ claim_id: command.claimId.value }], 1];
    }
    if (sql.startsWith('UPDATE knowledge_current_meaning')) {
      if (state.pointer !== String(params![2])) return [[], 0];
      state.pointer = String(params![0]);
      return [[{ claim_id: command.claimId.value }], 1];
    }
    if (sql.includes('SELECT e.event_id'))
      return [{ event_id: 'synthetic:event' }];
    if (sql.includes('SELECT r.claim_id'))
      return [{ claim_id: command.claimId.value }];
    if (sql.includes('INSERT INTO knowledge_d11_audit_event')) {
      writes.push({ kind: 'audit', row: { sql, params } });
      return [];
    }
    return [];
  });
  const connection = {},
    manager = {
      query,
      connection,
      insert: jest.fn(async (entity: unknown, row: Record<string, unknown>) => {
        void entity;
        writes.push({ kind: 'content', row });
      }),
    } as unknown as EntityManager;
  Object.assign(manager, {
    queryRunner: {
      manager,
      connection,
      isTransactionActive: true,
      isReleased: false,
    },
  });
  const committed = jest.fn();
  const work = new IdentityUnitOfWork({
    transaction: async (
      _isolation: string,
      fn: (m: EntityManager) => Promise<unknown>,
    ) => {
      const result = await fn(manager);
      committed();
      return result;
    },
  } as unknown as DataSource);
  const grants = [
    {
      operation: 'Maintain Historical Knowledge',
      permission: 'W',
      informationType: 'Historical Knowledge',
      scope: {
        kind: 'object',
        villageId: 'synthetic:v1',
        objectType: 'knowledge-claim',
        objectId: 'synthetic:claim',
      },
    },
    {
      operation: 'Maintain Source Attribution',
      permission: 'W',
      informationType: 'Source Attribution',
      scope: {
        kind: 'object',
        villageId: 'synthetic:v1',
        objectType: 'knowledge-claim',
        objectId: 'synthetic:claim',
      },
    },
  ].map((r, i) => ({
    ...authority(r as Parameters<typeof authority>[0]),
    id: `grant-${i}`,
    principalId: actorId,
  }));
  const policy = new PolicyDecision(
    auth,
    {
      ...iam.state,
      lock: async (tx) => {
        order.push('iam');
        work.manager(tx);
      },
      authorities: async () => grants,
    },
    work,
  );
  const decisions = new WeakMap<object, object>();
  const policyDouble = {
    manager: () => manager,
    evaluate: jest.fn(async (binding: KnowledgeMaterialRevisionBinding) => {
      const decision = Object.freeze({});
      decisions.set(decision, binding);
      return state.allowed
        ? {
            status: 'allowed' as const,
            binding,
            decision,
            expiresAt: Date.now() + 60000,
          }
        : { status: 'denied' as const };
    }),
    recheck: jest.fn(
      async (d: object, b: KnowledgeMaterialRevisionBinding) =>
        state.valid && decisions.get(d) === b,
    ),
  };
  const sourceDecisions = new WeakMap<object, object>();
  const sourceUse = {
    manager: () => manager,
    evaluate: jest.fn(async (binding) => {
      order.push('rights');
      const decision = Object.freeze({});
      sourceDecisions.set(decision, binding);
      return {
        status: 'allowed' as const,
        binding,
        decision,
        expiresAt: Date.now() + 60000,
      };
    }),
    recheck: jest.fn(
      async (d, b) => state.valid && sourceDecisions.get(d) === b,
    ),
  };
  const options: KnowledgeMaterialRevisionIntegrationOptions = {
    work,
    authentication: auth,
    policy,
    eventIds: { next: () => 'synthetic:event' },
    transition: policyDouble,
    lifecycle: policyDouble,
    currentAuthority: {
      manager: () => manager,
      authorize: async () => true,
      recheck: async () => state.valid,
    },
    sourceUse,
    admission: {
      manager: () => manager,
      evaluate: jest.fn(async () =>
        state.admission
          ? { status: 'sufficient' as const, review: Object.freeze({}) }
          : { status: 'inadequate' as const },
      ),
      recheck: async () => state.admissionValid,
    },
  };
  return {
    options,
    state,
    command,
    context: resolved.context,
    committed,
    writes,
    query,
    manager,
    grants,
    order,
    policyDouble,
    sourceUse,
  };
}
describe('Native material revision composition (synthetic SQL/authority)', () => {
  it('canonical revise command generates only expected plus one and cannot supply a backward candidate', async () => {
    const f = await fixture();
    expect(
      await createKnowledgeMaterialRevisionIntegration(
        f.options,
      ).reviseMaterialMeaning(
        { ...f.command, meaningRevision: 6 } as never,
        f.context,
      ),
    ).toEqual({ status: 'invalid-intent' });
    expect(f.policyDouble.evaluate).not.toHaveBeenCalled();
    expect(f.query).not.toHaveBeenCalled();
    expect(
      (
        await createKnowledgeMaterialRevisionIntegration(
          f.options,
        ).reviseMaterialMeaning(f.command, f.context)
      ).status,
    ).toBe('admitted');
    for (const [binding] of f.policyDouble.evaluate.mock.calls) {
      expect(binding.previous.revision.meaningRevision).toBe(7);
      expect(binding.next.meaningRevision).toBe(8);
      expect(binding.next.claimId).toBe(f.command.claimId);
      expect(binding.next.statement).toBe(f.command.statement);
      expect(Object.isFrozen(binding)).toBe(true);
      expect(Object.isFrozen(binding.next)).toBe(true);
    }
    expect(f.policyDouble.evaluate).toHaveBeenCalledTimes(2);
  });
  it('connects real orchestration repository evidence typed Audit and pointer without new IAM evaluation after claim locking', async () => {
    const f = await fixture();
    const result = await createKnowledgeMaterialRevisionIntegration(
      f.options,
    ).reviseMaterialMeaning(f.command, f.context);
    expect(result).toMatchObject({ status: 'admitted', meaningRevision: 8 });
    expect(f.state.pointer).toBe('8');
    expect(f.state.head).toBe('2');
    expect(f.committed).toHaveBeenCalledTimes(1);
    expect(f.writes.filter((w) => w.kind === 'audit')).toHaveLength(2);
    const firstClaim = f.query.mock.calls.findIndex(([sql]) =>
      sql.includes('FROM knowledge_claim WHERE'),
    );
    expect(firstClaim).toBeGreaterThan(-1);
    expect(f.order.lastIndexOf('iam')).toBeLessThan(f.order.indexOf('claim'));
    expect(f.order.indexOf('lifecycle')).toBeLessThan(f.order.indexOf('head'));
    expect(f.order.indexOf('rights')).toBeLessThan(f.order.indexOf('source'));
    expect(f.policyDouble.evaluate).toHaveBeenCalledTimes(2);
    const phaseSql = f.query.mock.calls.map(([sql]) => sql);
    expect(phaseSql.indexOf('SET CONSTRAINTS ALL IMMEDIATE')).toBeGreaterThan(
      phaseSql.findIndex((sql) =>
        sql.includes('UPDATE knowledge_current_meaning'),
      ),
    );
  });
  it.each([
    'admission',
    'sourceUse',
    'currentAuthority',
    'transition',
    'lifecycle',
  ] as const)('missing %s fails closed without writes', async (dep) => {
    const f = await fixture();
    const service = createKnowledgeMaterialRevisionIntegration({
      ...f.options,
      [dep]: undefined,
    });
    expect(await service.reviseMaterialMeaning(f.command, f.context)).toEqual({
      status: 'unavailable',
    });
    expect(f.writes).toEqual([]);
    expect(f.committed).not.toHaveBeenCalled();
  });
  it.each(['knowledge', 'attribution'] as const)(
    'denies missing %s W before Source lookup',
    async (which) => {
      const f = await fixture();
      f.grants.splice(which === 'knowledge' ? 0 : 1, 1);
      expect(
        await createKnowledgeMaterialRevisionIntegration(
          f.options,
        ).reviseMaterialMeaning(f.command, f.context),
      ).not.toHaveProperty('status', 'admitted');
      expect(f.sourceUse.evaluate).not.toHaveBeenCalled();
      expect(f.order).not.toContain('source');
      expect(f.committed).not.toHaveBeenCalled();
    },
  );
  it.each(['retired', 'shared', 'missingPointer', 'missingSource'] as const)(
    'rejects %s without successful commit',
    async (mode) => {
      const f = await fixture();
      f.state[mode] = true;
      expect(
        await createKnowledgeMaterialRevisionIntegration(
          f.options,
        ).reviseMaterialMeaning(f.command, f.context),
      ).not.toHaveProperty('status', 'admitted');
      expect(f.committed).not.toHaveBeenCalled();
    },
  );
  it.each(['allowed', 'admission'] as const)(
    'denies failed %s policy before revision insertion',
    async (mode) => {
      const f = await fixture();
      f.state[mode] = false;
      expect(
        await createKnowledgeMaterialRevisionIntegration(
          f.options,
        ).reviseMaterialMeaning(f.command, f.context),
      ).not.toHaveProperty('status', 'admitted');
      expect(f.writes).toEqual([]);
      expect(f.committed).not.toHaveBeenCalled();
    },
  );
  it('retains the original transition decision and denies binding substitution', async () => {
    const f = await fixture();
    f.options.transition = {
      ...f.options.transition!,
      evaluate: async (binding) => ({
        status: 'allowed',
        binding: { ...binding },
        decision: {},
        expiresAt: Date.now() + 60000,
      }),
    };
    expect(
      await createKnowledgeMaterialRevisionIntegration(
        f.options,
      ).reviseMaterialMeaning(f.command, f.context),
    ).not.toHaveProperty('status', 'admitted');
    expect(f.writes).toEqual([]);
  });
  it('rejects final D16 denial after staged Audit and pointer without a successful receipt', async () => {
    const f = await fixture();
    const original = f.query.getMockImplementation()!;
    f.query.mockImplementation(async (sql, params) => {
      const result = await original(sql, params);
      if (sql === 'SET CONSTRAINTS ALL IMMEDIATE')
        f.state.admissionValid = false;
      return result;
    });
    expect(
      await createKnowledgeMaterialRevisionIntegration(
        f.options,
      ).reviseMaterialMeaning(f.command, f.context),
    ).toEqual({ status: 'unavailable' });
    expect(f.writes.filter((w) => w.kind === 'audit')).toHaveLength(2);
    expect(f.committed).not.toHaveBeenCalled();
  });
  it.each([0, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 1])(
    'rejects unsupported expected revision %s',
    async (expectedRevision) => {
      const f = await fixture();
      expect(
        await createKnowledgeMaterialRevisionIntegration(
          f.options,
        ).reviseMaterialMeaning({ ...f.command, expectedRevision }, f.context),
      ).not.toHaveProperty('status', 'admitted');
      expect(f.committed).not.toHaveBeenCalled();
    },
  );
  it('rejects array accessors without executing them', async () => {
    const f = await fixture(),
      getter = jest.fn();
    Object.defineProperty(f.command.origins, '0', { get: getter });
    expect(
      await createKnowledgeMaterialRevisionIntegration(
        f.options,
      ).reviseMaterialMeaning(f.command, f.context),
    ).toEqual({ status: 'invalid-intent' });
    expect(getter).not.toHaveBeenCalled();
    expect(f.query).not.toHaveBeenCalled();
  });
  it('rejects expired transition decisions with the original valid binding before writes', async () => {
    const f = await fixture(),
      decision = Object.freeze({});
    let original: KnowledgeMaterialRevisionBinding | undefined;
    f.options.transition = {
      manager: () => f.manager,
      evaluate: async (binding) => {
        original = binding;
        return {
          status: 'allowed',
          binding,
          decision,
          expiresAt: Date.now() - 1000,
        };
      },
      recheck: async (d, b) => d === decision && b === original,
    };
    expect(
      await createKnowledgeMaterialRevisionIntegration(
        f.options,
      ).reviseMaterialMeaning(f.command, f.context),
    ).toEqual({ status: 'unavailable' });
    expect(original).toBeDefined();
    expect(f.writes).toEqual([]);
    expect(f.committed).not.toHaveBeenCalled();
  });
  it('rejects a foreign physical participant without content writes', async () => {
    const f = await fixture();
    f.options.transition = {
      ...f.options.transition!,
      manager: () => ({}) as EntityManager,
    };
    expect(
      (
        await createKnowledgeMaterialRevisionIntegration(
          f.options,
        ).reviseMaterialMeaning(f.command, f.context)
      ).status,
    ).not.toBe('admitted');
    expect(f.writes).toEqual([]);
    expect(f.committed).not.toHaveBeenCalled();
  });
  it('rejects forged execution context without protected reads', async () => {
    const f = await fixture();
    expect(
      await createKnowledgeMaterialRevisionIntegration(
        f.options,
      ).reviseMaterialMeaning(f.command, {} as never),
    ).toEqual({ status: 'denied' });
    expect(f.query).not.toHaveBeenCalled();
    expect(f.writes).toEqual([]);
  });
  it('rejects caller authority fields without invoking authentication or storage', async () => {
    const f = await fixture();
    expect(
      await createKnowledgeMaterialRevisionIntegration(
        f.options,
      ).reviseMaterialMeaning(
        { ...f.command, actorId: 'spoofed' } as never,
        f.context,
      ),
    ).toEqual({ status: 'invalid-intent' });
    expect(f.query).not.toHaveBeenCalled();
  });
  it('returns a known expected-current conflict only after rollback', async () => {
    const f = await fixture();
    expect(
      await createKnowledgeMaterialRevisionIntegration(
        f.options,
      ).reviseMaterialMeaning({ ...f.command, expectedRevision: 6 }, f.context),
    ).toEqual({ status: 'conflict' });
    expect(f.writes).toEqual([]);
    expect(f.committed).not.toHaveBeenCalled();
  });
  it('rejects retirement at the new post-current hook before locking the evidence head', async () => {
    const f = await fixture();
    f.state.retired = true;
    expect(
      (
        await createKnowledgeMaterialRevisionIntegration(
          f.options,
        ).reviseMaterialMeaning(f.command, f.context)
      ).status,
    ).not.toBe('admitted');
    expect(f.order).toContain('lifecycle');
    expect(f.order).not.toContain('head');
    expect(f.writes).toEqual([]);
  });
  it('rejects exhausted locked watermark without an unsafe evidence increment', async () => {
    const f = await fixture();
    f.state.head = String(Number.MAX_SAFE_INTEGER);
    expect(
      (
        await createKnowledgeMaterialRevisionIntegration(
          f.options,
        ).reviseMaterialMeaning(f.command, f.context)
      ).status,
    ).not.toBe('admitted');
    expect(f.state.head).toBe(String(Number.MAX_SAFE_INTEGER));
    expect(f.committed).not.toHaveBeenCalled();
  });
  it('rechecks the original Source-use decision after closed registration without reevaluation', async () => {
    const f = await fixture(),
      original = f.query.getMockImplementation()!;
    f.query.mockImplementation(async (sql, params) => {
      const rows = await original(sql, params);
      if (sql === 'SET CONSTRAINTS ALL IMMEDIATE') f.state.valid = false;
      return rows;
    });
    expect(
      (
        await createKnowledgeMaterialRevisionIntegration(
          f.options,
        ).reviseMaterialMeaning(f.command, f.context)
      ).status,
    ).not.toBe('admitted');
    expect(f.sourceUse.evaluate).toHaveBeenCalledTimes(1);
    expect(f.sourceUse.recheck).toHaveBeenCalled();
    expect(f.writes.filter((w) => w.kind === 'audit')).toHaveLength(2);
    expect(f.committed).not.toHaveBeenCalled();
  });
});
