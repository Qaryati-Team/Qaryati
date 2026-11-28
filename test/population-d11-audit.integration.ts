import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import type { TrustedPrincipal } from '../src/common/application/security-context';
import { DATABASE_MIGRATIONS } from '../src/database/database-options';
import { PopulationD11Audit1795820000000 } from '../src/modules/audit/infrastructure/population-d11-audit.migration';
import { PostgresPopulationD11Audit } from '../src/modules/audit/infrastructure/postgres-population-d11-audit';
import {
  AuthenticationService,
  SessionIssuer,
} from '../src/modules/identity/application/authentication';
import { IDENTITY_ENTITIES } from '../src/modules/identity/infrastructure/entities';
import { IdentityStore } from '../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import {
  PopulationContextEvidenceAssessment,
  PopulationCount,
  PopulationObservation,
  PopulationObservationId,
  PopulationReferencePeriod,
  PopulationReferencePeriodPrecision,
  PopulationSourceContext,
} from '../src/modules/population/domain';
import { KnowledgeStorage1795160000000 } from '../src/modules/knowledge/infrastructure/persistence/knowledge.migration';
import { ProtectedSources1795110000000 } from '../src/modules/sources/infrastructure/persistence/protected-source.migration';
import { CitationEvidence1795340000000 } from '../src/modules/sources/infrastructure/persistence/citation-evidence.migration';
import { VillageId } from '../src/modules/village/domain';
import { SourceId } from '../src/modules/sources/domain';

const integration =
  process.env.IDENTITY_TEST_ALLOW_SCHEMA === 'true' ? describe : describe.skip;

integration('Typed Population D11 Audit in real isolated PostgreSQL', () => {
  const schema = `population_d11_test_${randomUUID().replaceAll('-', '')}`;
  const village = VillageId.from('synthetic:population-d11:village');
  const actorId = randomUUID();
  const otherActorId = randomUUID();
  let bootstrap: DataSource;
  let source: DataSource;
  let work: IdentityUnitOfWork;
  let audit: PostgresPopulationD11Audit;
  let principal: TrustedPrincipal;
  let otherPrincipal: TrustedPrincipal;

  const config = () => ({
    type: 'postgres' as const,
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT ?? 5432),
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    logging: false as const,
    synchronize: false,
    migrationsRun: false,
    connectTimeoutMS: 3000,
  });

  beforeAll(async () => {
    if (
      !/^[a-z0-9_]+_test$/.test(process.env.DB_NAME ?? '') ||
      !['127.0.0.1', 'localhost'].includes(process.env.DB_HOST ?? '') ||
      !process.env.DB_USER ||
      !process.env.DB_PASSWORD
    )
      throw new Error(
        'Population D11 requires isolated loopback _test database.',
      );
    bootstrap = await new DataSource(config()).initialize();
    await bootstrap.query(`CREATE SCHEMA "${schema}"`);
    source = await new DataSource({
      ...config(),
      schema,
      entities: [...IDENTITY_ENTITIES],
      migrations: [
        ...DATABASE_MIGRATIONS,
        ProtectedSources1795110000000,
        KnowledgeStorage1795160000000,
        CitationEvidence1795340000000,
        PopulationD11Audit1795820000000,
      ],
      extra: {
        options: `-c search_path=${schema}`,
        max: 5,
        statement_timeout: 5000,
      },
    }).initialize();
    expect(await source.runMigrations()).toHaveLength(
      DATABASE_MIGRATIONS.length + 4,
    );
    expect(await source.runMigrations()).toHaveLength(0);
    work = new IdentityUnitOfWork(source);
    const identity = new IdentityStore(source, work);
    const authentication = new AuthenticationService(identity);
    audit = new PostgresPopulationD11Audit(authentication, work);
    await source.query(
      "INSERT INTO iam_principal(id,kind,disabled) VALUES($1,'human',false),($2,'human',false)",
      [actorId, otherActorId],
    );
    // Deferred Village name-role integrity requires one physical transaction.
    await source.transaction(async (manager) => {
      await manager.query(
        "INSERT INTO village(id,identity_status) VALUES($1,'resolved')",
        [village.value],
      );
      await manager.query(
        "INSERT INTO village_name(village_id,name_ordinal,name_text) VALUES($1,0,'Synthetic population D11')",
        [village.value],
      );
      await manager.query(
        "INSERT INTO village_name_role(village_id,name_ordinal,role_code) VALUES($1,0,'current-common')",
        [village.value],
      );
      await manager.query(
        "INSERT INTO village_identity_fact(village_id,fact_ordinal,kind,description) VALUES($1,0,'place','Synthetic test')",
        [village.value],
      );
      await manager.query(
        "INSERT INTO village_administrative_affiliation(village_id,knowledge_state) VALUES($1,'unknown')",
        [village.value],
      );
      await manager.query(
        "INSERT INTO village_geographic_proximity(village_id,knowledge_state) VALUES($1,'unknown')",
        [village.value],
      );
    });
    await source.query(
      "INSERT INTO information_source(id,origin_type,origin_context,title) VALUES('synthetic:population-d11:source','archive','Synthetic source','Synthetic title')",
    );
    const token = await new SessionIssuer(identity, () => true).issue(
      actorId,
      300000,
    );
    const result = await authentication.authenticate(`Bearer ${token.token}`);
    if (result.status !== 'authenticated')
      throw new Error('Synthetic test principal unavailable');
    principal = result.principal;
    const secondToken = await new SessionIssuer(identity, () => true).issue(
      otherActorId,
      300000,
    );
    const second = await authentication.authenticate(
      `Bearer ${secondToken.token}`,
    );
    if (second.status !== 'authenticated')
      throw new Error('Second synthetic test principal unavailable');
    otherPrincipal = second.principal;
  }, 30000);

  afterAll(async () => {
    if (source?.isInitialized) await source.destroy();
    if (bootstrap?.isInitialized) {
      if (!/^population_d11_test_[a-f0-9]{32}$/.test(schema))
        throw new Error('Unsafe schema cleanup');
      await bootstrap.query(`DROP SCHEMA "${schema}" CASCADE`);
      await bootstrap.destroy();
    }
  });

  const observation = (id: string) => {
    const result = PopulationObservation.admit({
      id: PopulationObservationId.from(id),
      villageId: village,
      count: PopulationCount.from(15),
      referencePeriod: PopulationReferencePeriod.known({
        value: '1900',
        precision: PopulationReferencePeriodPrecision.Year,
      }),
      source: PopulationSourceContext.unknown(),
      contextualEvidence: PopulationContextEvidenceAssessment.Insufficient,
    });
    if (result.outcome === 'rejected')
      throw new Error('Invalid synthetic Population fixture');
    return result.observation;
  };

  const insertObservation = async (
    id: string,
    manager: Pick<ReturnType<IdentityUnitOfWork['manager']>, 'query'>,
  ) =>
    manager.query(
      `INSERT INTO population_observation
        (id,village_id,population_count,reference_period_state,
          reference_period_value,reference_period_precision,source_state,contextual_evidence)
       VALUES($1,$2,15,'known','1900','year','unknown','insufficient')`,
      [id, village.value],
    );

  const insertCitation = async (
    id: string,
    eventId: string,
    manager: Pick<ReturnType<IdentityUnitOfWork['manager']>, 'query'>,
  ) => {
    await manager.query(
      'INSERT INTO population_citation_head(observation_id,evidence_version) VALUES($1,0)',
      [id],
    );
    await manager.query(
      'UPDATE population_citation_head SET evidence_version=1 WHERE observation_id=$1',
      [id],
    );
    await manager.query(
      `INSERT INTO population_citation_event
        (event_id,observation_id,source_id,actor_id,evidence_version,reason)
       VALUES($1,$2,'synthetic:population-d11:source',$3,1,'Synthetic citation')`,
      [eventId, id, actorId],
    );
  };

  const rows = (id: string) =>
    source.query(
      `SELECT action,observation_id,citation_event_id,actor_id,reason,occurred_at
         FROM population_d11_audit_event
        WHERE observation_id=$1 OR citation_event_id=$2 ORDER BY action`,
      [id, `${id}:citation`],
    );

  it('appends admission and citation typed events in one owning transaction', async () => {
    const id = `synthetic:d11:success:${randomUUID()}`;
    const target = observation(id);
    const eventId = `${id}:citation`;
    let before: unknown;
    let after: unknown;
    const start = Date.now();
    await work.run(async (tx) => {
      const manager = work.manager(tx);
      before = await manager.query(
        'SELECT pg_backend_pid() AS pid,txid_current()::text AS txid',
      );
      await insertObservation(id, manager);
      await audit.appendObservationAdmitted({
        target,
        actor: principal,
        reason: 'Synthetic admission',
        transaction: tx,
      });
      audit.bindCitationActor(tx, principal);
      await insertCitation(id, eventId, manager);
      await audit.appendPopulation(
        { kind: 'population', observationId: target.id, villageId: village },
        {
          eventId,
          actorId,
          evidenceVersion: 1,
          reason: 'Synthetic citation',
          sourceId: SourceId.from('synthetic:population-d11:source'),
        },
        tx,
      );
      expect(
        await manager.query(
          'SELECT count(*) AS count FROM population_d11_audit_event',
        ),
      ).toEqual([{ count: '2' }]);
      after = await manager.query(
        'SELECT pg_backend_pid() AS pid,txid_current()::text AS txid',
      );
    });
    expect(after).toEqual(before);
    const events = await rows(id);
    expect(events).toHaveLength(2);
    expect(events.map((e: { action: string }) => e.action).sort()).toEqual([
      'PopulationCitationEvidenceAppended',
      'PopulationObservationAdmitted',
    ]);
    expect(
      events.every((e: { actor_id: string }) => e.actor_id === actorId),
    ).toBe(true);
    for (const event of events)
      expect(new Date(event.occurred_at).getTime()).toBeGreaterThanOrEqual(
        start - 2000,
      );
  });

  it.each(['admission-first', 'citation-binding-first'] as const)(
    'rejects two different authenticated actors in %s order and rolls back both writes even if the denial is caught',
    async (order) => {
      const id = `synthetic:d11:cross-actor:${order}:${randomUUID()}`;
      const eventId = `${id}:citation`;
      const target = observation(id);
      const countsBefore = await source.query(
        'SELECT count(*) AS count FROM population_d11_audit_event',
      );
      await expect(
        work.run(async (tx) => {
          const manager = work.manager(tx);
          await insertObservation(id, manager);
          await insertCitation(id, eventId, manager);
          if (order === 'admission-first') {
            await audit.appendObservationAdmitted({
              target,
              actor: principal,
              reason: 'First authenticated actor',
              transaction: tx,
            });
            // A distinct, genuinely authenticated principal tries to
            // overwrite the transaction's admission actor binding.
            try {
              audit.bindCitationActor(tx, otherPrincipal);
            } catch {
              // A swallowed mismatch must still force outer rollback.
            }
          } else {
            audit.bindCitationActor(tx, otherPrincipal);
            try {
              await audit.appendObservationAdmitted({
                target,
                actor: principal,
                reason: 'Different authenticated admission actor',
                transaction: tx,
              });
            } catch {
              // A swallowed mismatch must still force outer rollback.
            }
          }
        }),
      ).rejects.toThrow();
      expect(
        await source.query(
          'SELECT id FROM population_observation WHERE id=$1',
          [id],
        ),
      ).toEqual([]);
      expect(
        await source.query(
          'SELECT event_id FROM population_citation_event WHERE event_id=$1',
          [eventId],
        ),
      ).toEqual([]);
      expect(
        await source.query(
          'SELECT observation_id FROM population_citation_head WHERE observation_id=$1',
          [id],
        ),
      ).toEqual([]);
      expect(await rows(id)).toEqual([]);
      expect(
        await source.query(
          'SELECT count(*) AS count FROM population_d11_audit_event',
        ),
      ).toEqual(countsBefore);
    },
  );

  it('accepts the same trusted actor when Citation binding precedes admission', async () => {
    const id = `synthetic:d11:binding-first:${randomUUID()}`;
    const target = observation(id);
    await work.run(async (tx) => {
      const manager = work.manager(tx);
      audit.bindCitationActor(tx, principal);
      await insertObservation(id, manager);
      await audit.appendObservationAdmitted({
        target,
        actor: principal,
        reason: 'Same authenticated principal',
        transaction: tx,
      });
      await insertCitation(id, `${id}:citation`, manager);
      await audit.appendPopulation(
        { kind: 'population', observationId: target.id, villageId: village },
        {
          eventId: `${id}:citation`,
          actorId,
          evidenceVersion: 1,
          reason: 'Same authenticated principal citation',
          sourceId: SourceId.from('synthetic:population-d11:source'),
        },
        tx,
      );
    });
    expect(await rows(id)).toHaveLength(2);
    expect(
      (await rows(id)).every(
        (event: { actor_id: string }) => event.actor_id === actorId,
      ),
    ).toBe(true);
  });

  it('rolls back observation when its Audit target association is wrong', async () => {
    const id = `synthetic:d11:wrong:${randomUUID()}`;
    const different = observation(id + ':different');
    await expect(
      work.run(async (tx) => {
        await insertObservation(id, work.manager(tx));
        await audit.appendObservationAdmitted({
          target: different,
          actor: principal,
          reason: 'Wrong target',
          transaction: tx,
        });
      }),
    ).rejects.toThrow('Required Population admission Audit failed');
    expect(
      await source.query('SELECT id FROM population_observation WHERE id=$1', [
        id,
      ]),
    ).toEqual([]);
  });

  it('rejects a forged principal and poisons a caught Audit failure', async () => {
    const id = `synthetic:d11:forged:${randomUUID()}`;
    const forged = Object.freeze({}) as TrustedPrincipal;
    await expect(
      work.run(async (tx) => {
        await insertObservation(id, work.manager(tx));
        try {
          await audit.appendObservationAdmitted({
            target: observation(id),
            actor: forged,
            reason: 'Forged actor',
            transaction: tx,
          });
        } catch {
          // Even a caller swallowing a required failure must never commit.
        }
      }),
    ).rejects.toThrow();
    expect(
      await source.query('SELECT id FROM population_observation WHERE id=$1', [
        id,
      ]),
    ).toEqual([]);
  });

  it('rejects mismatched citation actor and rolls back citation/head/Audit', async () => {
    const id = `synthetic:d11:citation:${randomUUID()}`;
    await expect(
      work.run(async (tx) => {
        const manager = work.manager(tx);
        await insertObservation(id, manager);
        audit.bindCitationActor(tx, principal);
        await insertCitation(id, `${id}:citation`, manager);
        await audit.appendPopulation(
          {
            kind: 'population',
            observationId: PopulationObservationId.from(id),
            villageId: village,
          },
          {
            eventId: `${id}:citation`,
            actorId: randomUUID(),
            evidenceVersion: 1,
            reason: 'Mismatched actor',
            sourceId: SourceId.from('synthetic:population-d11:source'),
          },
          tx,
        );
      }),
    ).rejects.toThrow('Required Population Citation Audit failed');
    expect(
      await source.query('SELECT id FROM population_observation WHERE id=$1', [
        id,
      ]),
    ).toEqual([]);
    expect(await rows(id)).toEqual([]);
  });

  it('rolls back caught mismatched Citation SourceId', async () => {
    const id = `synthetic:d11:wrong-source:${randomUUID()}`;
    const eventId = `${id}:citation`;
    const before = await source.query(
      'SELECT count(*) AS count FROM population_d11_audit_event',
    );
    await expect(
      work.run(async (tx) => {
        const manager = work.manager(tx);
        await insertObservation(id, manager);
        audit.bindCitationActor(tx, principal);
        await insertCitation(id, eventId, manager);
        try {
          await audit.appendPopulation(
            {
              kind: 'population',
              observationId: PopulationObservationId.from(id),
              villageId: village,
            },
            {
              eventId,
              actorId,
              evidenceVersion: 1,
              reason: 'Different Source does not match persisted Citation',
              sourceId: SourceId.from('synthetic:population-d11:other-source'),
            },
            tx,
          );
        } catch {
          // A caught required Audit error must poison the entire owner.
        }
      }),
    ).rejects.toThrow();
    expect(
      await source.query('SELECT id FROM population_observation WHERE id=$1', [
        id,
      ]),
    ).toEqual([]);
    expect(
      await source.query(
        'SELECT event_id FROM population_citation_event WHERE event_id=$1',
        [eventId],
      ),
    ).toEqual([]);
    expect(
      await source.query(
        'SELECT observation_id FROM population_citation_head WHERE observation_id=$1',
        [id],
      ),
    ).toEqual([]);
    expect(await rows(id)).toEqual([]);
    expect(
      await source.query(
        'SELECT count(*) AS count FROM population_d11_audit_event',
      ),
    ).toEqual(before);
  });

  it('rejects missing typed citation and poisons even a swallowed failure', async () => {
    const id = `synthetic:d11:absent-citation:${randomUUID()}`;
    await expect(
      work.run(async (tx) => {
        const manager = work.manager(tx);
        await insertObservation(id, manager);
        audit.bindCitationActor(tx, principal);
        try {
          await audit.appendPopulation(
            {
              kind: 'population',
              observationId: PopulationObservationId.from(id),
              villageId: village,
            },
            {
              eventId: `${id}:citation`,
              actorId,
              evidenceVersion: 1,
              reason: 'Citation not persisted',
              sourceId: SourceId.from('synthetic:population-d11:source'),
            },
            tx,
          );
        } catch {
          // Mandatory Audit failure was caught by an untrusted caller.
        }
      }),
    ).rejects.toThrow();
    expect(
      await source.query('SELECT id FROM population_observation WHERE id=$1', [
        id,
      ]),
    ).toEqual([]);
    expect(await rows(id)).toEqual([]);
  });

  it('enforces real target FKs and rejects UPDATE/DELETE/TRUNCATE of Audit', async () => {
    const id = `synthetic:d11:integrity:${randomUUID()}`;
    const target = observation(id);
    await work.run(async (tx) => {
      await insertObservation(id, work.manager(tx));
      await audit.appendObservationAdmitted({
        target,
        actor: principal,
        reason: 'Protected event',
        transaction: tx,
      });
    });
    await expect(
      source.query(
        `INSERT INTO population_d11_audit_event
        (id,action,observation_id,actor_id,reason)
       VALUES($1,'PopulationObservationAdmitted','missing-observation',$2,'Wrong target')`,
        [randomUUID(), actorId],
      ),
    ).rejects.toMatchObject({ driverError: { code: '23503' } });
    for (const sql of [
      "UPDATE population_d11_audit_event SET reason='tamper'",
      'DELETE FROM population_d11_audit_event',
      'TRUNCATE population_d11_audit_event',
    ])
      await expect(source.query(sql)).rejects.toMatchObject({
        driverError: { code: '55000' },
      });
    expect(await rows(id)).toHaveLength(1);
  });

  it('refuses a destructive migration reversal without deleting evidence', async () => {
    await expect(new PopulationD11Audit1795820000000().down()).rejects.toThrow(
      'retention migration',
    );
    expect(await source.runMigrations()).toHaveLength(0);
  });
});
