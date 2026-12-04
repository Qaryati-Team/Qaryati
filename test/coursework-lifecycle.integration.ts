import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource, type DataSourceOptions } from 'typeorm';
import { COURSEWORK_ACTORS } from '../demo/actors';
import { courseworkDatabaseOptions } from '../demo/database';
import { CourseworkKnowledgeModule } from '../demo/knowledge';
import { CourseworkLifecycleModule } from '../demo/lifecycle';
import { provisionDemo } from '../demo/provision';
import { configureApp } from '../src/config/configure-app';
import { ownedSchemaDropStep, runCleanup, step } from './support/cleanup';
import { OwnedTestSchema } from './support/owned-test-schema';

const integration =
  process.env.IDENTITY_TEST_ALLOW_SCHEMA === 'true' ? describe : describe.skip;
const profile = {
  schemaPrefix: 'coursework_lifecycle_test_',
  markerPrefix: 'qaryati-coursework-lifecycle-owner:',
};
const failureReason = 'Synthetic required Audit failure';

@Module({})
class TestDatabase {}

integration('Coursework lifecycle HTTP on isolated PostgreSQL', () => {
  let admin: DataSource | undefined;
  let database: DataSource | undefined;
  let schema: OwnedTestSchema | undefined;
  let app: NestExpressApplication;
  let sessions: Awaited<ReturnType<typeof provisionDemo>>;

  beforeAll(async () => {
    const { DB_NAME, DB_HOST, DB_PORT, DB_USER, DB_PASSWORD } = process.env;
    if (
      !/^[a-z0-9_]+_test$/.test(DB_NAME ?? '') ||
      !['127.0.0.1', 'localhost'].includes(DB_HOST ?? '') ||
      !DB_USER ||
      !DB_PASSWORD
    ) {
      throw new Error(
        'Coursework lifecycle requires an isolated loopback _test database.',
      );
    }
    const options = courseworkDatabaseOptions(
      new ConfigService({
        DB_NAME,
        DB_HOST,
        DB_PORT: Number(DB_PORT ?? 5432),
        DB_USER,
        DB_PASSWORD,
      }),
    ) as DataSourceOptions;
    admin = await new DataSource({
      ...options,
      entities: [],
      migrations: [],
    }).initialize();
    schema = new OwnedTestSchema(
      admin,
      profile.schemaPrefix + randomUUID().replaceAll('-', ''),
      profile,
    );
    await schema.create();
    database = await new DataSource({
      ...options,
      schema: schema.name,
      extra: {
        options: `-c search_path=${schema.name}`,
        statement_timeout: 5000,
      },
    } as DataSourceOptions).initialize();
    await database.runMigrations();
    sessions = await provisionDemo(database);

    const module = await Test.createTestingModule({
      imports: [
        {
          module: TestDatabase,
          global: true,
          providers: [{ provide: DataSource, useValue: database }],
          exports: [DataSource],
        },
        CourseworkKnowledgeModule,
        CourseworkLifecycleModule,
      ],
    }).compile();
    app = module.createNestApplication<NestExpressApplication>({
      logger: false,
    });
    configureApp(app);
    await app.init();
    await database.query(`
      CREATE FUNCTION reject_coursework_test_audit() RETURNS trigger
      LANGUAGE plpgsql AS $$ BEGIN
        IF NEW.reason = 'Synthetic required Audit failure' THEN
          RAISE EXCEPTION 'Controlled test failure in mandatory Audit writer';
        END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER reject_coursework_test_assessment_audit
        BEFORE INSERT ON verification_d11_audit_event
        FOR EACH ROW EXECUTE FUNCTION reject_coursework_test_audit();
      CREATE TRIGGER reject_coursework_test_retirement_audit
        BEFORE INSERT ON knowledge_retirement_d11_audit_event
        FOR EACH ROW EXECUTE FUNCTION reject_coursework_test_audit();
    `);
  }, 30000);

  afterAll(async () => {
    await runCleanup([
      step('app.close', () => app?.close()),
      step(
        'database.destroy',
        () => database?.destroy(),
        !!database?.isInitialized,
      ),
      ownedSchemaDropStep('schema.drop', schema, admin),
      step('admin.destroy', () => admin?.destroy(), !!admin?.isInitialized),
    ]);
  });

  const assess = (token: string, changeReason: string, revision = 2) =>
    request(app.getHttpServer())
      .post('/api/v1/assessments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        target: {
          kind: 'knowledge_claim',
          villageId: sessions.targets.overview.villageId,
          targetId: sessions.targets.overview.claimId,
          revision,
        },
        expectedEvidenceVersion: 2,
        changeReason,
      });

  const retire = (token: string, changeReason: string, expectedRevision = 1) =>
    request(app.getHttpServer())
      .post('/api/v1/retirements')
      .set('Authorization', `Bearer ${token}`)
      .send({
        target: {
          kind: 'knowledge_claim',
          villageId: sessions.targets.retirement.villageId,
          targetId: sessions.targets.retirement.claimId,
          expectedRevision,
        },
        changeReason,
      });

  it('denies missing grants and self-verification and reports stale authorized revisions', async () => {
    await assess(sessions.ungranted, 'Fictional assessment').expect(403);
    await assess(sessions.contributor, 'Fictional self-review').expect(403);
    await retire(sessions.verifier, 'Fictional unauthorized withdrawal').expect(
      403,
    );
    await assess(sessions.verifier, 'Fictional stale assessment', 1).expect(
      409,
    );
    await retire(sessions.retirement, 'Fictional stale withdrawal', 2).expect(
      409,
    );
    expect(
      await database!.query('SELECT id FROM verification_assessment'),
    ).toEqual([]);
    expect(
      await database!.query('SELECT claim_id FROM knowledge_retirement'),
    ).toEqual([]);
  });

  it('rolls back a failed required assessment Audit, then commits the independent assessment', async () => {
    await assess(sessions.verifier, failureReason).expect(503);
    expect(
      await database!.query('SELECT id FROM verification_assessment'),
    ).toEqual([]);
    expect(
      await database!.query('SELECT id FROM verification_d11_audit_event'),
    ).toEqual([]);
    await assess(sessions.verifier, 'Fictional independent review').expect(201);
    expect(
      await database!.query(`
      SELECT a.claim_id, a.meaning_revision, a.evidence_version, d.action, d.actor_id
        FROM verification_assessment a
        JOIN verification_d11_audit_event d ON d.assessment_id = a.id
    `),
    ).toEqual([
      {
        claim_id: sessions.targets.overview.claimId,
        meaning_revision: '2',
        evidence_version: '2',
        action: 'KnowledgeAssessmentRecorded',
        actor_id: COURSEWORK_ACTORS.verifier,
      },
    ]);
  });

  it('rolls back a failed required retirement Audit, then retains the retired claim and evidence', async () => {
    const claimId = sessions.targets.retirement.claimId;
    const retainedHistory = () =>
      database!.query(
        `
      SELECT (SELECT count(*) FROM knowledge_revision WHERE claim_id = $1) AS revisions,
             (SELECT count(*) FROM knowledge_citation_event WHERE claim_id = $1) AS citations
    `,
        [claimId],
      );
    const before = await retainedHistory();
    expect(before).toEqual([{ revisions: '1', citations: '1' }]);
    await retire(sessions.retirement, failureReason).expect(503);
    expect(
      await database!.query('SELECT claim_id FROM knowledge_retirement'),
    ).toEqual([]);
    expect(
      await database!.query(
        'SELECT id FROM knowledge_retirement_d11_audit_event',
      ),
    ).toEqual([]);
    await retire(sessions.retirement, 'Fictional controlled withdrawal').expect(
      201,
    );
    expect(await retainedHistory()).toEqual(before);
    expect(
      await database!.query(`
      SELECT r.claim_id, r.meaning_revision, d.action, d.actor_id
        FROM knowledge_retirement r
        JOIN knowledge_retirement_d11_audit_event d ON d.retired_claim_id = r.claim_id
    `),
    ).toEqual([
      {
        claim_id: claimId,
        meaning_revision: '1',
        action: 'KnowledgeRetired',
        actor_id: COURSEWORK_ACTORS.retirement,
      },
    ]);
  });

  it('denies the authenticated contributor before looking up claim slots after grant revocation', async () => {
    const villageId = sessions.targets.overview.villageId;
    await database!.query(
      `UPDATE iam_authority SET revoked = true
       WHERE "principalId" = $1 AND operation = 'Maintain Historical Knowledge'
         AND scope ->> 'kind' = 'village' AND scope ->> 'villageId' = $2`,
      [COURSEWORK_ACTORS.contributor, villageId],
    );
    const lock = database!.createQueryRunner();
    try {
      await lock.connect();
      await lock.startTransaction();
      await lock.query('LOCK TABLE knowledge_claim IN ACCESS EXCLUSIVE MODE');
      await request(app.getHttpServer())
        .post(`/api/v1/villages/${villageId}/knowledge-claims`)
        .set('Authorization', `Bearer ${sessions.contributor}`)
        .send({
          statement: 'A fictional example.',
          origins: [{ sourceId: 'fictional:source/1' }],
          reason: 'Fictional denied creation',
        })
        .expect(403);
    } finally {
      if (lock.isTransactionActive) await lock.rollbackTransaction();
      await lock.release();
    }
  });
});
