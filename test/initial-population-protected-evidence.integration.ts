/** Real owning PostgreSQL/IAM transactions; evidence, rights and assessor
 * selection are SYNTHETIC doubles. NOT an admission host or a V assessor. */
import { randomUUID } from 'node:crypto';
import type { TransactionContext } from '../src/common/application/security-context';
import {
  AuthenticationService,
  SessionIssuer,
} from '../src/modules/identity/application/authentication';
import { PolicyDecision } from '../src/modules/identity/application/policy';
import { IdentityStore } from '../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import {
  AuthorityEntity,
  IDENTITY_ENTITIES,
} from '../src/modules/identity/infrastructure/entities';
import type { InitialPopulationBinding } from '../src/modules/population/application/initial-population-admission.ports';
import type { PopulationAssessmentRequest } from '../src/modules/population/application/population-contextual-evidence-assessment.ports';
import {
  PopulationCount,
  PopulationObservationId,
  PopulationReferencePeriod,
  PopulationReferencePeriodPrecision,
  PopulationSourceContext,
} from '../src/modules/population/domain';
import { VillageId } from '../src/modules/village/domain';
import { SourceId, SourceOriginType } from '../src/modules/sources/domain';
import type {
  PopulationEvidenceRecord,
  PreparedProtectedPopulationEvidence,
} from '../src/modules/sources/application/population-protected-evidence.ports';
import {
  InitialPopulationProtectedEvidence,
  type InitialPopulationProtectedEvidenceOptions,
} from '../src/modules/sources/infrastructure/initial-population-protected-evidence';
import {
  CitationProductionDatabase,
  citationDatabaseEnabled,
} from './support/citation-production-database';
import { authority } from './support/identity-fixture';

const postgres = citationDatabaseEnabled(process.env)
  ? describe
  : describe.skip;
postgres('Protected Population evidence on isolated real PostgreSQL', () => {
  let db: CitationProductionDatabase;
  beforeAll(async () => {
    db = new CitationProductionDatabase(process.env);
    db.source.setOptions({
      entities: [...(db.source.options.entities as []), ...IDENTITY_ENTITIES],
    });
    await db.start();
    await db.seed();
    expect(
      await db.source.query(
        "SELECT current_database() db,current_user role,(rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls OR has_schema_privilege('public','CREATE')) elevated FROM pg_roles WHERE rolname=current_user",
      ),
    ).toEqual([
      { db: 'qaryati_src02_test', role: 'qaryati_test_user', elevated: false },
    ]);
    await db.source.query(
      'CREATE TABLE synthetic_evidence_marker(id text PRIMARY KEY)',
    );
  }, 30000);
  afterAll(async () => {
    if (db) await db.close();
  });
  async function fixture() {
    let finalPhase = false;
    const queries: string[] = [];
    class Owner extends IdentityUnitOfWork {
      run<T>(fn: (tx: TransactionContext) => Promise<T>): Promise<T> {
        return super.run(async (tx) => {
          const m = this.manager(tx),
            original = m.query.bind(m);
          m.query = async (sql: string, args?: unknown[]) => {
            queries.push(sql);
            return original(sql, args);
          };
          this.registerAuthorization(tx, async () => {
            finalPhase = true;
          });
          return fn(tx);
        });
      }
    }
    const work = new Owner(db.source),
      store = new IdentityStore(db.source, work),
      auth = new AuthenticationService(store),
      policy = new PolicyDecision(auth, store, work);
    const submitterId = randomUUID(),
      assessorId = randomUUID();
    for (const id of [submitterId, assessorId])
      await db.source.query(
        "INSERT INTO iam_principal(id,kind) VALUES($1,'human')",
        [id],
      );
    async function authenticate(id: string) {
      const token = await new SessionIssuer(store, () => true).issue(id, 60000);
      const r = await auth.authenticate(`Bearer ${token.token}`);
      if (r.status !== 'authenticated') throw Error('Fixture authentication');
      return r.principal;
    }
    const binding: InitialPopulationBinding = Object.freeze({
      reservationId: `synthetic:${randomUUID()}`,
      principal: await authenticate(submitterId),
      sourceId: SourceId.from('synthetic:source/a'),
      observationId: PopulationObservationId.from(
        `synthetic:reserved:${randomUUID()}`,
      ),
      villageId: VillageId.from('synthetic:v1'),
      purpose: 'initial-population-admission',
    });
    const assessor = await authenticate(assessorId);
    const grant = authority({
      operation: 'Maintain Source Attribution',
      permission: 'W',
      informationType: 'Source Attribution',
      scope: {
        kind: 'object',
        villageId: binding.villageId.value,
        objectType: 'population-observation',
        objectId: binding.observationId.value,
      },
    });
    await db.source.getRepository(AuthorityEntity).insert({
      ...grant,
      id: randomUUID(),
      principalId: submitterId,
      validFrom: new Date(grant.validFrom),
      expiresAt: new Date(grant.expiresAt),
    });
    const absent = () => ({
      state: 'not-stated' as const,
      contentVersionId: 'synthetic:v1',
      inspectedExtent: 'Synthetic original complete row',
    });
    const record: PopulationEvidenceRecord = {
      environment: 'synthetic',
      sourceId: binding.sourceId,
      evidenceId: 'synthetic:evidence',
      contentVersionId: 'synthetic:v1',
      protectedContentRef: 'synthetic:immutable-content',
      originalRecordRef: 'synthetic:original-record',
      originType: SourceOriginType.OfficialRecord,
      integrityProof: { synthetic: true },
      custodyProof: { synthetic: true },
      authors: [],
      preparers: [],
      assertions: {
        villageDesignation: {
          state: 'stated',
          value: 'Synthetic original village designation',
          contentVersionId: 'synthetic:v1',
          locator: 'Synthetic row 1',
        },
        count: {
          state: 'stated',
          value: PopulationCount.from('12'),
          contentVersionId: 'synthetic:v1',
          locator: 'Synthetic row 1, column count',
        },
        countingUnit: {
          state: 'stated',
          value: 'individuals',
          contentVersionId: 'synthetic:v1',
          locator: 'Synthetic column title',
        },
        definition: absent(),
        coverage: absent(),
        referencePeriod: absent(),
      },
    };
    const state = {
      sourceAllowed: true,
      sourceValid: true,
      readAllowed: true,
      readValid: true,
      contentValid: true,
      assessorValid: true,
      swallowSql: false,
      readSql: false,
    };
    const uses = new WeakMap<object, object>(),
      reads = new WeakMap<object, object>();
    const managers = new Set<unknown>(),
      physicalIds: string[] = [];
    let readCalls = 0,
      dbError = false;
    async function physical(tx: TransactionContext) {
      const m = work.manager(tx);
      managers.add(m);
      const [{ pid, xid }] = await m.query(
        'SELECT pg_backend_pid() pid,txid_current()::text xid',
      );
      physicalIds.push(`${pid}:${xid}`);
    }
    const options: InitialPopulationProtectedEvidenceOptions = {
      work,
      authentication: auth,
      policy,
      assessor: {
        resolve: async () => assessor,
        recheck: async () => state.assessorValid,
      },
      sourceUse: {
        evaluate: async (b, tx) => {
          await physical(tx);
          const d = {};
          uses.set(d, b);
          return state.sourceAllowed
            ? {
                status: 'allowed',
                binding: b,
                decision: d,
                expiresAt: Date.now() + 60000,
              }
            : { status: 'denied' };
        },
        recheck: async (d, b, tx) => {
          await physical(tx);
          return state.sourceValid && uses.get(d) === b;
        },
      },
      readRights: {
        evaluate: async (request) => {
          await physical(request.transaction);
          const d = {};
          reads.set(d, request);
          return state.readAllowed
            ? {
                status: 'allowed',
                request,
                decision: d,
                expiresAt: Date.now() + 60000,
              }
            : { status: 'denied' };
        },
        recheck: async (r, d) => {
          await physical(r.transaction);
          return state.readValid && reads.get(d) === r;
        },
      },
      content: {
        read: async (_b, tx) => {
          readCalls++;
          await physical(tx);
          await work
            .manager(tx)
            .query(
              state.readSql
                ? 'SELECT 1/0'
                : "SELECT 'SYNTHETIC ORIGINAL CONTENT' AS protected_fixture",
            );
          return record;
        },
        recognize: async (r, tx) => {
          await physical(tx);
          if (state.swallowSql && finalPhase) {
            try {
              await work.manager(tx).query('SELECT 1/0');
            } catch {
              dbError = true;
            }
          }
          return r === record && state.contentValid;
        },
      },
    };
    const provider = new InitialPopulationProtectedEvidence(options);
    const marker = `synthetic:marker:${randomUUID()}`;
    const stage = async (tx: TransactionContext) => {
      await work
        .manager(tx)
        .query('INSERT INTO synthetic_evidence_marker VALUES($1)', [marker]);
      expect(
        await work
          .manager(tx)
          .query('SELECT id FROM synthetic_evidence_marker WHERE id=$1', [
            marker,
          ]),
      ).toEqual([{ id: marker }]);
    };
    const durable = () =>
      db.source.query('SELECT id FROM synthetic_evidence_marker WHERE id=$1', [
        marker,
      ]);
    const request = (
      e: PreparedProtectedPopulationEvidence,
    ): PopulationAssessmentRequest =>
      Object.freeze({
        binding,
        transaction: e.transaction,
        evidence: e,
        candidate: Object.freeze({
          id: binding.observationId,
          villageId: binding.villageId,
          count: PopulationCount.from('12'),
          referencePeriod: PopulationReferencePeriod.unknown(),
          source: PopulationSourceContext.traceable({
            sourceReference: 'Synthetic record',
            citationContext: 'Synthetic original row',
          }),
        }),
      });
    return {
      work,
      provider,
      options,
      binding,
      record,
      state,
      queries,
      managers,
      physicalIds,
      stage,
      durable,
      marker,
      request,
      reads: () => readCalls,
      dbError: () => dbError,
      final: () => finalPhase,
    };
  }
  it.each(['assessorValid', 'sourceValid', 'readValid'] as const)(
    'revocation of %s during recognition rolls back staged effects even after a caught recheck',
    async (mode) => {
      for (const phase of ['caught', 'final'] as const) {
        const f = await fixture();
        const recognize = f.options.content!.recognize;
        const assessor = jest.spyOn(f.options.assessor!, 'recheck');
        const source = jest.spyOn(f.options.sourceUse!, 'recheck');
        const rights = jest.spyOn(f.options.readRights!, 'recheck');
        const resolve = jest.spyOn(f.options.assessor!, 'resolve');
        const evaluateSource = jest.spyOn(f.options.sourceUse!, 'evaluate');
        const evaluateRead = jest.spyOn(f.options.readRights!, 'evaluate');
        let armed = false,
          prepared = false,
          inspected = false,
          staged = false,
          revoked = false,
          acceptedRecognition = false,
          revokedInFinal = false;
        let caughtResult: boolean | undefined;
        let boundaryCalls: number[] = [];
        f.options.content!.recognize = async (...args) => {
          const accepted = await recognize(...args);
          if (armed && !revoked) {
            revoked = true;
            revokedInFinal = f.final();
            acceptedRecognition = accepted;
            boundaryCalls = [
              assessor.mock.calls.length,
              source.mock.calls.length,
              rights.mock.calls.length,
            ];
            f.state[mode] = false;
          }
          return accepted;
        };
        const operation = f.work.run(async (tx) => {
          const evidence = await f.provider.prepare(
            f.binding,
            tx,
            'synthetic:planned',
          );
          if (!evidence) return;
          prepared = true;
          inspected =
            (await f.provider.inspect(tx, f.request(evidence)))?.status ===
            'available';
          await f.stage(tx);
          staged = true;
          armed = true;
          // This API sanitizes the required failure as false, so the caller can
          // ignore it. The owning transaction must still refuse to commit.
          if (phase === 'caught')
            caughtResult = await f.provider.recheckPrepared(tx, evidence);
        });
        await expect(operation).rejects.toThrow();
        // Assertions outside the rejected operation prevent false-positive
        // success if setup, staging or a test assertion failed for another reason.
        expect(prepared).toBe(true);
        expect(inspected).toBe(true);
        expect(staged).toBe(true);
        expect(revoked).toBe(true);
        expect(acceptedRecognition).toBe(true);
        expect(revokedInFinal).toBe(phase === 'final');
        if (phase === 'caught') expect(caughtResult).toBe(false);
        const checks = {
          assessorValid: assessor,
          sourceValid: source,
          readValid: rights,
        };
        const index = { assessorValid: 0, sourceValid: 1, readValid: 2 }[mode];
        expect(checks[mode].mock.calls.length).toBeGreaterThan(
          boundaryCalls[index],
        );
        expect(resolve).toHaveBeenCalledTimes(1);
        expect(evaluateSource).toHaveBeenCalledTimes(1);
        expect(evaluateRead).toHaveBeenCalledTimes(1);
        expect(
          source.mock.calls.every(
            (call) =>
              call[0] === source.mock.calls[0][0] &&
              call[1] === source.mock.calls[0][1],
          ),
        ).toBe(true);
        expect(
          rights.mock.calls.every(
            (call) =>
              call[0] === rights.mock.calls[0][0] &&
              call[1] === rights.mock.calls[0][1],
          ),
        ).toBe(true);
        expect(await f.durable()).toEqual([]);
      }
    },
  );
  it('captures and revalidates original evidence on the same physical owner without new locks or final registrations', async () => {
    const f = await fixture(),
      register = jest.spyOn(f.work, 'register'),
      final = jest.spyOn(f.work, 'registerAuthorization');
    let counts: number[] = [];
    await f.work.run(async (tx) => {
      const e = await f.provider.prepare(f.binding, tx, 'synthetic:planned');
      if (!e) throw Error('Expected capture');
      const req = f.request(e);
      expect((await f.provider.inspect(tx, req))?.status).toBe('available');
      expect(await f.provider.recheckAssessmentEvidence(tx, req)).toBe(true);
      await f.stage(tx);
      expect(await f.durable()).toEqual([]);
      counts = [register.mock.calls.length, final.mock.calls.length];
    });
    expect(await f.durable()).toEqual([{ id: f.marker }]);
    expect(f.managers.size).toBe(1);
    expect(new Set(f.physicalIds).size).toBe(1);
    expect([register.mock.calls.length, final.mock.calls.length]).toEqual(
      counts,
    );
    expect(
      f.queries.some((q) =>
        /FOR UPDATE|FOR SHARE|pg_advisory_xact_lock\(/i.test(q),
      ),
    ).toBe(false);
  });
  it.each(['sourceAllowed', 'readAllowed'] as const)(
    'denied %s prevents protected content access and rolls back staged marker',
    async (mode) => {
      const f = await fixture();
      f.state[mode] = false;
      let denied = false;
      await expect(
        f.work.run(async (tx) => {
          await f.stage(tx);
          denied = (await f.provider.prepare(f.binding, tx)) === undefined;
        }),
      ).rejects.toThrow();
      expect(denied).toBe(true);
      expect(f.reads()).toBe(0);
      if (mode === 'sourceAllowed')
        expect(
          f.queries.some((q) => q.includes('FROM information_source')),
        ).toBe(false);
      expect(await f.durable()).toEqual([]);
    },
  );
  it.each(['copy', 'version', 'integrity', 'custody'] as const)(
    'rejects %s evidence after capture and rolls back durable staged effects',
    async (mode) => {
      const f = await fixture();
      let captured = false,
        rejected = false;
      await expect(
        f.work.run(async (tx) => {
          const e = await f.provider.prepare(f.binding, tx);
          if (!e) throw Error('Expected capture');
          captured = true;
          await f.stage(tx);
          let altered = e;
          if (mode === 'copy') altered = { ...e, snapshot: { ...e.snapshot } };
          else
            Object.assign(f.record, {
              [mode === 'version'
                ? 'contentVersionId'
                : mode === 'integrity'
                  ? 'integrityProof'
                  : 'custodyProof']: mode === 'version' ? 'substituted' : {},
            });
          rejected = !(await f.provider.recheckPrepared(tx, altered));
        }),
      ).rejects.toThrow();
      expect(captured).toBe(true);
      expect(rejected).toBe(true);
      expect(await f.durable()).toEqual([]);
    },
  );
  it.each(['sourceValid', 'readValid', 'contentValid'] as const)(
    'final %s revocation rejects after successful capture and rolls back marker',
    async (mode) => {
      const f = await fixture();
      let captured = false;
      await expect(
        f.work.run(async (tx) => {
          const e = await f.provider.prepare(f.binding, tx);
          if (!e) throw Error('Expected capture');
          expect((await f.provider.inspect(tx, f.request(e)))?.status).toBe(
            'available',
          );
          captured = true;
          await f.stage(tx);
          f.state[mode] = false;
        }),
      ).rejects.toThrow();
      expect(captured).toBe(true);
      expect(f.final()).toBe(true);
      expect(await f.durable()).toEqual([]);
    },
  );
  it('detects a swallowed SQL error in final content recognition after deferred constraints and rolls back', async () => {
    const f = await fixture();
    let captured = false;
    await expect(
      f.work.run(async (tx) => {
        const e = await f.provider.prepare(f.binding, tx);
        if (!e) throw Error('Expected capture');
        captured = true;
        await f.stage(tx);
        f.state.swallowSql = true;
      }),
    ).rejects.toThrow();
    expect(captured).toBe(true);
    expect(f.final()).toBe(true);
    expect(f.dbError()).toBe(true);
    expect(await f.durable()).toEqual([]);
  });
  it('a required content SQL error is sanitized and poisons the owner despite a caught preparation result', async () => {
    const f = await fixture();
    f.state.readSql = true;
    let denied = false;
    await expect(
      f.work.run(async (tx) => {
        await f.stage(tx);
        denied = (await f.provider.prepare(f.binding, tx)) === undefined;
      }),
    ).rejects.toThrow();
    expect(denied).toBe(true);
    expect(f.reads()).toBe(1);
    expect(await f.durable()).toEqual([]);
  });
  it('rejects cross-transaction reuse and rolls back only the independently verified invoking owner', async () => {
    const f = await fixture();
    const otherMarker = f.marker + ':invoker';
    let rejected = false,
      invokerFailed = false;
    await f.work.run(async (tx) => {
      const e = await f.provider.prepare(f.binding, tx);
      if (!e) throw Error('Expected capture');
      await f.stage(tx);
      const originalPid = await f.work
        .manager(tx)
        .query('SELECT pg_backend_pid() pid');
      const attempt = f.work.run(async (other) => {
        const manager = f.work.manager(other);
        expect(await manager.query('SELECT pg_backend_pid() pid')).not.toEqual(
          originalPid,
        );
        await manager.query(
          'INSERT INTO synthetic_evidence_marker VALUES($1)',
          [otherMarker],
        );
        expect(
          await manager.query(
            'SELECT id FROM synthetic_evidence_marker WHERE id=$1',
            [otherMarker],
          ),
        ).toEqual([{ id: otherMarker }]);
        rejected = !(await f.provider.recheckPrepared(other, e));
        // Deliberately ignore the false result: owner denial must stop commit.
      });
      try {
        await attempt;
      } catch (error) {
        invokerFailed =
          error instanceof Error && error.name === 'AuthorizationDeniedError';
      }
      expect(rejected).toBe(true);
      expect(invokerFailed).toBe(true);
      expect(await f.provider.recheckPrepared(tx, e)).toBe(true);
    });
    expect(await f.durable()).toEqual([{ id: f.marker }]);
    expect(
      await db.source.query(
        'SELECT id FROM synthetic_evidence_marker WHERE id=$1',
        [otherMarker],
      ),
    ).toEqual([]);
  });
  it.each(['integrityProof', 'custodyProof'] as const)(
    'final recognition rejects internal %s invalidation without replacing its reference and rolls back',
    async (field) => {
      const f = await fixture();
      const originalProof = f.record[field];
      const recognize = f.options.content!.recognize;
      let checkedInvalidProof = false,
        captured = false;
      Object.assign(originalProof, { valid: true });
      f.options.content!.recognize = async (...args) => {
        const valid = (args[0][field] as { valid: boolean }).valid;
        if (!valid) checkedInvalidProof = true;
        return valid && (await recognize(...args));
      };
      await expect(
        f.work.run(async (tx) => {
          const e = await f.provider.prepare(f.binding, tx);
          if (!e) throw Error('Expected capture');
          captured = true;
          await f.stage(tx);
          Object.assign(originalProof, { valid: false });
        }),
      ).rejects.toThrow();
      expect(captured).toBe(true);
      expect(f.record[field]).toBe(originalProof);
      expect(checkedInvalidProof).toBe(true);
      expect(f.final()).toBe(true);
      expect(await f.durable()).toEqual([]);
    },
  );
  it('closed owner cannot reuse a committed protected snapshot', async () => {
    const f = await fixture();
    let prepared: PreparedProtectedPopulationEvidence | undefined;
    await f.work.run(async (tx) => {
      prepared = await f.provider.prepare(f.binding, tx);
    });
    expect(prepared).toBeDefined();
    expect(
      await f.provider.recheckPrepared(prepared!.transaction, prepared!),
    ).toBe(false);
  });
  it('known source period surfaces clarification for an unknown candidate and prevents marker commit', async () => {
    const f = await fixture();
    Object.assign(f.record.assertions, {
      referencePeriod: {
        state: 'stated',
        contentVersionId: 'synthetic:v1',
        locator: 'Synthetic reference column',
        value: PopulationReferencePeriod.known({
          value: '1900',
          precision: PopulationReferencePeriodPrecision.Year,
        }),
      },
    });
    let discrepancy = false;
    await expect(
      f.work.run(async (tx) => {
        const e = await f.provider.prepare(f.binding, tx);
        if (!e) throw Error('Expected capture');
        const req = f.request(e);
        discrepancy =
          (await f.provider.inspect(tx, req))?.status ===
          'clarification-required';
        expect(req.candidate.referencePeriod.isKnown).toBe(false);
        await f.stage(tx);
      }),
    ).rejects.toThrow();
    expect(discrepancy).toBe(true);
    expect(await f.durable()).toEqual([]);
  });
});
