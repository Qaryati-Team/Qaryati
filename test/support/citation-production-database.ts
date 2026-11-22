/** Synthetic test setup using real production schemas/repositories, not parent substitutes. */
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import type { TrustedPrincipal } from '../../src/common/application/security-context';
import { DATABASE_MIGRATIONS } from '../../src/database/database-options';
import { IdentityUnitOfWork } from '../../src/modules/identity/infrastructure/unit-of-work';
import { KNOWLEDGE_ENTITIES } from '../../src/modules/knowledge/infrastructure/persistence/knowledge.entities';
import { KnowledgeStorage1795160000000 } from '../../src/modules/knowledge/infrastructure/persistence/knowledge.migration';
import { TypeOrmKnowledgeRepository } from '../../src/modules/knowledge/infrastructure/persistence/typeorm-knowledge.repository';
import {
  KnowledgeClaimId,
  KnowledgeRevision,
  KnowledgeStatement,
} from '../../src/modules/knowledge/domain';
import { PopulationObservationId } from '../../src/modules/population/domain';
import { VillageId } from '../../src/modules/village/domain';
import { SourceId } from '../../src/modules/sources/domain';
import { ProtectedSources1795110000000 } from '../../src/modules/sources/infrastructure/persistence/protected-source.migration';
import { CITATION_ENTITIES } from '../../src/modules/sources/infrastructure/persistence/citation-evidence.entities';
import { CitationEvidence1795340000000 } from '../../src/modules/sources/infrastructure/persistence/citation-evidence.migration';
import { TypeOrmCitationEvidenceRepository } from '../../src/modules/sources/infrastructure/persistence/typeorm-citation-evidence.repository';
import type {
  CitationPersistenceGuards,
  CitationPersistenceAudit,
  KnowledgeCitationTarget,
  PopulationCitationTarget,
} from '../../src/modules/sources/application/citation-persistence.ports';
import {
  seedKnowledgeParents,
  SYNTHETIC_AUTHOR,
} from './knowledge-production-database';

export function citationDatabaseEnabled(env: NodeJS.ProcessEnv): boolean {
  if (
    env.CITATION_TEST_ALLOW_SCHEMA !== 'true' ||
    !env.CITATION_TEST_DB_USER ||
    !env.CITATION_TEST_DB_PASSWORD
  )
    return false;
  if (env.CITATION_TEST_DB_USER !== 'qaryati_test_user')
    throw new Error('Unsupported test role.');
  return true;
}
export const knowledgeTarget = (): KnowledgeCitationTarget => ({
  kind: 'knowledge',
  claimId: KnowledgeClaimId.from('synthetic:claim'),
  meaningRevision: 7,
  villageId: VillageId.from('synthetic:v1'),
});
export const populationTarget = (): PopulationCitationTarget => ({
  kind: 'population',
  observationId: PopulationObservationId.from('synthetic:observation'),
  villageId: VillageId.from('synthetic:v1'),
});
export const appendInput = (
  eventId = 'synthetic:event/a',
  expectedEvidenceVersion = 0,
  source = 'synthetic:source/a',
) => ({
  eventId,
  expectedEvidenceVersion,
  sourceId: SourceId.from(source),
  reason: 'Synthetic citation',
  locator: 'Synthetic protected locator',
  usageContext: 'Synthetic competing account',
});
export class CitationProductionDatabase {
  readonly schema = `citation_prod_test_${randomUUID().replaceAll('-', '')}`;
  readonly source: DataSource;
  private created = false;
  constructor(env: NodeJS.ProcessEnv) {
    if (!citationDatabaseEnabled(env))
      throw new Error('Local test opt-in/credentials missing.');
    this.source = new DataSource({
      type: 'postgres',
      host: '127.0.0.1',
      port: 5432,
      database: 'qaryati_src02_test',
      username: env.CITATION_TEST_DB_USER,
      password: env.CITATION_TEST_DB_PASSWORD,
      schema: this.schema,
      entities: [...KNOWLEDGE_ENTITIES, ...CITATION_ENTITIES],
      migrations: [
        ...DATABASE_MIGRATIONS,
        ProtectedSources1795110000000,
        KnowledgeStorage1795160000000,
        CitationEvidence1795340000000,
      ],
      synchronize: false,
      migrationsRun: false,
      logging: false,
      connectTimeoutMS: 3000,
      extra: {
        max: 6,
        statement_timeout: 5000,
        options: `-c search_path=${this.schema}`,
      },
    });
  }
  private identifier() {
    if (!/^citation_prod_test_[a-f0-9]{32}$/.test(this.schema))
      throw new Error('Unsafe schema.');
    return `"${this.schema}"`;
  }
  async start() {
    await this.source.initialize();
    await this.source.query(`CREATE SCHEMA ${this.identifier()}`);
    this.created = true;
    await this.source.runMigrations();
  }
  async close() {
    try {
      if (this.created)
        await this.source.query(`DROP SCHEMA ${this.identifier()} CASCADE`);
    } finally {
      if (this.source.isInitialized) await this.source.destroy();
    }
  }
  async seed() {
    await seedKnowledgeParents(this.source);
    const work = new IdentityUnitOfWork(this.source);
    const repository = new TypeOrmKnowledgeRepository(work);
    await work.run((tx) =>
      repository.insertClaim(
        {
          revision: KnowledgeRevision.create({
            claimId: knowledgeTarget().claimId,
            meaningRevision: 7,
            statement: KnowledgeStatement.from('Synthetic old meaning'),
          }),
          editorPrincipalId: SYNTHETIC_AUTHOR,
          reason: 'Synthetic fixture',
          villages: [knowledgeTarget().villageId],
        },
        tx,
      ),
    );
    await this.source.query(
      "INSERT INTO information_source(id,origin_type,origin_context,title) VALUES('synthetic:source/a','archive','Synthetic protected context','Synthetic title'),('synthetic:source/b','oral_testimony','Synthetic protected other context',NULL)",
    );
    await this.source.query(
      "INSERT INTO population_observation(id,village_id,population_count,reference_period_state,reference_period_value,reference_period_precision,source_state,contextual_evidence) VALUES('synthetic:observation','synthetic:v1',12,'known','1900','year','unknown','insufficient')",
    );
    for (const kind of ['knowledge', 'population'])
      await this.source.query(
        `CREATE TABLE synthetic_${kind}_citation_audit(event_id text PRIMARY KEY REFERENCES ${kind}_citation_event(event_id) ON DELETE RESTRICT,actor_id uuid NOT NULL REFERENCES iam_principal(id))`,
      );
  }
}
/** Test-only scoped guards and typed audit participants. NOT production Audit or grants. */
export function citationFixture(db: CitationProductionDatabase) {
  const work = new IdentityUnitOfWork(db.source);
  const principal = Object.freeze({}) as TrustedPrincipal;
  const state = {
    allowed: true,
    eligible: true,
    participates: true,
    auditFailure: false,
  };
  const managers = new Set<unknown>();
  const guards: CitationPersistenceGuards = {
    authorize: async (target, source, p, tx) => {
      work.manager(tx);
      return p === principal &&
        state.allowed &&
        state.eligible &&
        target.villageId.value === 'synthetic:v1' &&
        ['synthetic:source/a', 'synthetic:source/b'].includes(source.value)
        ? { actorId: SYNTHETIC_AUTHOR }
        : undefined;
    },
    recheck: async () => state.allowed && state.eligible,
    participates: async (tx) =>
      state.participates &&
      work.manager(tx).queryRunner?.isTransactionActive === true,
  };
  const audit: CitationPersistenceAudit = {
    appendKnowledge: async (_target, event, tx) => {
      const manager = work.manager(tx);
      managers.add(manager);
      await manager.query(
        'INSERT INTO synthetic_knowledge_citation_audit VALUES($1,$2)',
        [event.eventId, event.actorId],
      );
      if (state.auditFailure) throw new Error('private Audit detail');
    },
    appendPopulation: async (_target, event, tx) => {
      const manager = work.manager(tx);
      managers.add(manager);
      await manager.query(
        'INSERT INTO synthetic_population_citation_audit VALUES($1,$2)',
        [event.eventId, event.actorId],
      );
      if (state.auditFailure) throw new Error('private Audit detail');
    },
  };
  return {
    work,
    principal,
    state,
    guards,
    audit,
    managers,
    repository: new TypeOrmCitationEvidenceRepository(work, guards, audit),
  };
}
