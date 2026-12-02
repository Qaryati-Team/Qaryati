/** Synthetic IAM and SQL doubles; no operational authority or PostgreSQL evidence. */
import type { TransactionContext } from '../src/common/application/security-context';
import { KnowledgeClaimId } from '../src/modules/knowledge/domain';
import { VillageId } from '../src/modules/village/domain';
import {
  KnowledgeCitationAuthorization,
  KnowledgeCitationIntegration,
} from '../src/modules/sources/infrastructure/knowledge-citation-integration';
import {
  securitySource,
  unitSecurityFixture,
} from './support/citation-security-database';

async function fixture() {
  const f = await unitSecurityFixture();
  const village = VillageId.from('synthetic:village'),
    claim = KnowledgeClaimId.from('synthetic:claim');
  const integration = new KnowledgeCitationAuthorization(
    f.work,
    f.auth,
    f.policy,
    f.decision.provider,
  );
  const install = (tx: TransactionContext) => {
    const manager = f.work.manager(tx),
      connection = {};
    const query = jest.fn(async (sql: string) =>
      sql.includes('pg_backend_pid')
        ? [{ backend: 11, transaction: '22' }]
        : sql.includes('clock_timestamp')
          ? [{ checked_at: new Date(f.data.now ?? Date.now()) }]
          : sql.includes('information_source')
            ? [{ id: securitySource.value }]
            : [],
    );
    Object.assign(manager, {
      connection,
      query,
      queryRunner: {
        manager,
        connection,
        isTransactionActive: true,
        isReleased: false,
      },
    });
    return { manager, query };
  };
  return { ...f, village, claim, integration, install };
}

describe('Knowledge Citation original authority participation', () => {
  it('recognizes resolve with exact target, actor and owner without re-evaluating policy', async () => {
    const f = await fixture();
    const evaluate = jest.spyOn(f.policy, 'evaluate');
    await f.work.run(async (tx) => {
      const { query } = f.install(tx);
      const established = await f.integration.establish(
        f.village,
        f.claim,
        securitySource,
        f.resolved.principal,
        tx,
      );
      expect(established).toBeDefined();
      const request = {
        operation: 'resolve' as const,
        villageId: f.village,
        claimId: f.claim,
      };
      expect(await established!.authority.authorize(request, tx)).toBe(true);
      expect(await established!.authority.recheck(request, tx)).toBe(true);
      expect(evaluate).toHaveBeenCalledTimes(1);
      expect(f.decision.evaluate).toHaveBeenCalledTimes(1);
      expect(query.mock.calls.some(([sql]) => sql.includes('FOR UPDATE'))).toBe(
        false,
      );
    });
    expect(f.commits).toHaveBeenCalledTimes(1);
  });
  it.each([
    'village',
    'claim',
    'initialize',
    'advance',
    'revoked',
    'expired',
    'connection',
  ] as const)('rejects %s and poisons a caught failure', async (mode) => {
    const f = await fixture();
    let checked = false;
    await expect(
      f.work.run(async (tx) => {
        const { manager } = f.install(tx);
        const established = await f.integration.establish(
          f.village,
          f.claim,
          securitySource,
          f.resolved.principal,
          tx,
        );
        expect(established).toBeDefined();
        if (mode === 'revoked') f.decision.state.valid = false;
        if (mode === 'expired') f.data.now = Date.now() + 120000;
        if (mode === 'connection') Object.assign(manager, { connection: {} });
        const request = {
          operation:
            mode === 'initialize'
              ? ('initialize' as const)
              : mode === 'advance'
                ? ('advance' as const)
                : ('resolve' as const),
          villageId:
            mode === 'village'
              ? VillageId.from('synthetic:village')
              : f.village,
          claimId:
            mode === 'claim'
              ? KnowledgeClaimId.from('synthetic:claim')
              : f.claim,
        };
        expect(await established!.authority.recheck(request, tx)).toBe(false);
        checked = true;
      }),
    ).rejects.toThrow();
    expect(checked).toBe(true);
    expect(f.commits).not.toHaveBeenCalled();
  });
  it('does not poison the original owner when a foreign transaction attempts recognition', async () => {
    const f = await fixture();
    let rejected = false;
    await f.work.run(async (owner) => {
      f.install(owner);
      const established = await f.integration.establish(
        f.village,
        f.claim,
        securitySource,
        f.resolved.principal,
        owner,
      );
      expect(established).toBeDefined();
      await expect(
        f.work.run(async (foreign) => {
          f.install(foreign);
          expect(
            await established!.authority.authorize(
              { operation: 'resolve', villageId: f.village, claimId: f.claim },
              foreign,
            ),
          ).toBe(false);
          rejected = true;
        }),
      ).rejects.toThrow();
      expect(
        await established!.authority.recheck(
          { operation: 'resolve', villageId: f.village, claimId: f.claim },
          owner,
        ),
      ).toBe(true);
    });
    expect(rejected).toBe(true);
    expect(f.commits).toHaveBeenCalledTimes(1);
  });
});

describe('Knowledge Citation transaction composition with SQL doubles', () => {
  it.each([
    'success',
    'stale-revision',
    'stale-evidence',
    'retired',
    'wrong-village',
    'audit-failure',
  ] as const)(
    '%s preserves one Citation Audit and rejects caught failures',
    async (mode) => {
      const f = await fixture();
      const actorId = '00000000-0000-4000-8000-000000000001';
      jest
        .spyOn(f.auth, 'actor')
        .mockReturnValue({ kind: 'human', id: actorId });
      const participant = new KnowledgeCitationIntegration(
        f.work,
        f.auth,
        f.policy,
        f.decision.provider,
      );
      const sql: string[] = [];
      const query = jest.fn(async (statement: string) => {
        sql.push(statement);
        if (statement.includes('pg_backend_pid'))
          return [{ backend: 11, transaction: '22' }];
        if (statement.includes('clock_timestamp'))
          return [{ checked_at: new Date() }];
        if (statement.includes('information_source'))
          return [{ id: securitySource.value }];
        if (statement.startsWith('SELECT id FROM knowledge_claim WHERE'))
          return [{ id: f.claim.value }];
        if (
          statement.startsWith('SELECT village_id FROM knowledge_claim_village')
        )
          return mode === 'wrong-village'
            ? []
            : [{ village_id: f.village.value }];
        if (
          statement.startsWith(
            'SELECT meaning_revision FROM knowledge_current_meaning',
          )
        )
          return [{ meaning_revision: '2' }];
        if (
          statement.includes('SELECT c.id') &&
          statement.includes('knowledge_claim_village')
        )
          return [{ id: f.claim.value }];
        if (
          statement.includes('SELECT EXISTS') &&
          statement.includes('knowledge_retirement')
        )
          return [{ retired: mode === 'retired' }];
        if (
          statement.includes(
            'SELECT r.meaning_revision FROM knowledge_revision',
          )
        )
          return [{ meaning_revision: '2' }];
        if (
          statement.includes(
            'SELECT c.id FROM knowledge_claim c JOIN knowledge_revision',
          )
        )
          return [{ id: f.claim.value }];
        if (
          statement.startsWith(
            'SELECT evidence_version FROM knowledge_citation_head',
          )
        )
          return [{ evidence_version: mode === 'stale-evidence' ? '5' : '3' }];
        if (statement.startsWith('UPDATE knowledge_citation_head'))
          return [[], 1];
        if (
          statement.includes('SELECT e.event_id FROM knowledge_citation_event')
        )
          return [{ event_id: 'synthetic:event' }];
        if (
          statement.includes('INSERT INTO knowledge_d11_audit_event') &&
          mode === 'audit-failure'
        )
          throw new Error('synthetic audit failure');
        return [];
      });
      const insert = jest.fn(async () => {});
      let receipt: unknown,
        caught = false;
      const run = f.work.run(async (tx) => {
        const { manager } = f.install(tx);
        Object.assign(manager, { query, insert });
        try {
          receipt = await participant.appendCurrent(
            {
              villageId: f.village,
              claimId: f.claim,
              sourceId: securitySource,
              expectedRevision: mode === 'stale-revision' ? 1 : 2,
              expectedEvidenceVersion: 3,
              reason: 'synthetic',
            },
            'synthetic:event',
            f.resolved.principal,
            tx,
          );
        } catch {
          caught = true;
        }
      });
      if (mode === 'success') {
        await run;
        expect(receipt).toEqual({
          eventId: 'synthetic:event',
          subjectRevision: 2,
          evidenceVersion: 4,
        });
        expect(insert).toHaveBeenCalledTimes(1);
        expect(
          sql.filter((s) =>
            s.includes('INSERT INTO knowledge_d11_audit_event'),
          ),
        ).toHaveLength(1);
        expect(
          sql.findIndex((s) => s.includes('information_source')),
        ).toBeLessThan(
          sql.findIndex((s) =>
            s.startsWith('SELECT id FROM knowledge_claim WHERE'),
          ),
        );
        expect(f.commits).toHaveBeenCalledTimes(1);
      } else {
        await expect(run).rejects.toThrow();
        expect(caught).toBe(true);
        expect(receipt).toBeUndefined();
        expect(f.commits).not.toHaveBeenCalled();
        if (mode === 'audit-failure')
          expect(
            sql.some((s) =>
              s.includes('INSERT INTO knowledge_d11_audit_event'),
            ),
          ).toBe(true);
        else
          expect(
            sql.some((s) =>
              s.includes('INSERT INTO knowledge_d11_audit_event'),
            ),
          ).toBe(false);
      }
    },
  );
});
