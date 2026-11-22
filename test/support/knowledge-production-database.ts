import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { IdentityAccess1794740000000 } from '../../src/modules/identity/infrastructure/identity.migration';
import {
  VillagePersistence1794750000000,
  VillageNameRoleIntegrity1794760000000,
} from '../../src/modules/village/infrastructure/persistence';
import { KNOWLEDGE_ENTITIES } from '../../src/modules/knowledge/infrastructure/persistence/knowledge.entities';
import { KnowledgeStorage1795160000000 } from '../../src/modules/knowledge/infrastructure/persistence/knowledge.migration';

export function knowledgeDatabaseEnabled(env: NodeJS.ProcessEnv): boolean {
  if (env.KNOWLEDGE_TEST_ALLOW_SCHEMA !== 'true') return false;
  if (!env.CITATION_TEST_DB_USER || !env.CITATION_TEST_DB_PASSWORD)
    return false;
  if (env.CITATION_TEST_DB_USER !== 'qaryati_test_user')
    throw new Error('Unsupported local test role.');
  return true;
}
/** Test infrastructure only. Executes actual merged parent and new production migrations. */
export class KnowledgeProductionDatabase {
  readonly schema = `knowledge_prod_test_${randomUUID().replaceAll('-', '')}`;
  readonly source: DataSource;
  private created = false;
  constructor(env: NodeJS.ProcessEnv) {
    if (!knowledgeDatabaseEnabled(env))
      throw new Error('Local database opt-in or credentials missing.');
    this.source = new DataSource({
      type: 'postgres',
      host: '127.0.0.1',
      port: 5432,
      database: 'qaryati_src02_test',
      username: env.CITATION_TEST_DB_USER,
      password: env.CITATION_TEST_DB_PASSWORD,
      schema: this.schema,
      synchronize: false,
      migrationsRun: false,
      logging: false,
      entities: [...KNOWLEDGE_ENTITIES],
      migrations: [
        IdentityAccess1794740000000,
        VillagePersistence1794750000000,
        VillageNameRoleIntegrity1794760000000,
        KnowledgeStorage1795160000000,
      ],
      connectTimeoutMS: 3000,
      extra: {
        max: 5,
        statement_timeout: 5000,
        options: `-c search_path=${this.schema}`,
      },
    });
  }
  private identifier(): string {
    if (!/^knowledge_prod_test_[a-f0-9]{32}$/.test(this.schema))
      throw new Error('Unsafe test schema.');
    return `"${this.schema}"`;
  }
  async start(): Promise<void> {
    await this.source.initialize();
    await this.source.query(`CREATE SCHEMA ${this.identifier()}`);
    this.created = true;
    await this.source.runMigrations({ transaction: 'all' });
  }
  async close(): Promise<void> {
    try {
      if (this.created) {
        await this.source.query(`DROP SCHEMA ${this.identifier()} CASCADE`);
        this.created = false;
      }
    } finally {
      if (this.source.isInitialized) await this.source.destroy();
    }
  }
}

export const SYNTHETIC_AUTHOR = '00000000-0000-4000-8000-000000000001';
export const SYNTHETIC_EDITOR = '00000000-0000-4000-8000-000000000002';
/** Real parent tables, not replacement fixtures. Synthetic values only. */
export async function seedKnowledgeParents(source: DataSource): Promise<void> {
  await source.transaction(async (manager) => {
    await manager.query(
      "INSERT INTO iam_principal(id,kind) VALUES($1,'human'),($2,'human')",
      [SYNTHETIC_AUTHOR, SYNTHETIC_EDITOR],
    );
    for (const id of ['synthetic:v1', 'synthetic:v2']) {
      await manager.query(
        "INSERT INTO village(id,identity_status) VALUES($1,'resolved')",
        [id],
      );
      await manager.query(
        "INSERT INTO village_name(village_id,name_ordinal,name_text) VALUES($1,0,'Synthetic name')",
        [id],
      );
      await manager.query(
        "INSERT INTO village_name_role VALUES($1,0,'current-common')",
        [id],
      );
      await manager.query(
        "INSERT INTO village_identity_fact VALUES($1,0,'place','Synthetic identity')",
        [id],
      );
      await manager.query(
        "INSERT INTO village_administrative_affiliation(village_id,knowledge_state) VALUES($1,'unknown')",
        [id],
      );
      await manager.query(
        "INSERT INTO village_geographic_proximity(village_id,knowledge_state) VALUES($1,'unknown')",
        [id],
      );
    }
  });
}
