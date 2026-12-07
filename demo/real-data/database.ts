import type { ConfigService } from '@nestjs/config';
import type { DataSource, MigrationInterface, QueryRunner } from 'typeorm';
import { courseworkDatabaseOptions } from '../database';
import { CourseworkVillageLocation1800040000000 } from '../village-location';
import { PopulationD11Audit1795820000000 } from '../../src/modules/audit/infrastructure/population-d11-audit.migration';
import { amendment } from './inventory';

export const database = 'qaryati_real_data_02';

class RealCourseworkAdmission1800050000000 implements MigrationInterface {
  async up(runner: QueryRunner) {
    await runner.query(`
      CREATE UNIQUE INDEX uq_real_coursework_open_session ON iam_session ("principalId")
        WHERE "revokedAt" IS NULL;
      CREATE TABLE real_coursework_source_audit (
        source_id text PRIMARY KEY REFERENCES information_source(id),
        actor_id uuid NOT NULL REFERENCES iam_principal(id),
        action text NOT NULL DEFAULT 'SourceRegistered' CHECK (action = 'SourceRegistered'),
        reason text NOT NULL CHECK (btrim(reason) <> ''),
        occurred_at timestamptz NOT NULL DEFAULT clock_timestamp()
      );
      CREATE TABLE real_coursework_village_profile (
        village_id text PRIMARY KEY REFERENCES village(id),
        approved_profile jsonb NOT NULL,
        admitted_village jsonb NOT NULL
      );
      CREATE TABLE real_coursework_withdrawn_source (
        source_id text PRIMARY KEY REFERENCES information_source(id)
      );
      CREATE FUNCTION real_coursework_village_snapshot(target text) RETURNS jsonb
        LANGUAGE sql STABLE AS $$
        SELECT jsonb_build_object(
          'village', to_jsonb(v),
          'names', (SELECT jsonb_agg(to_jsonb(n) ORDER BY n.name_ordinal)
                    FROM village_name n WHERE n.village_id=v.id),
          'roles', (SELECT jsonb_agg(to_jsonb(r) ORDER BY r.name_ordinal, r.role_code)
                    FROM village_name_role r JOIN village_name n USING (village_id, name_ordinal)
                    WHERE n.village_id=v.id),
          'identity', (SELECT jsonb_agg(to_jsonb(f) ORDER BY to_jsonb(f))
                       FROM village_identity_fact f WHERE f.village_id=v.id),
          'affiliation', (SELECT to_jsonb(a) FROM village_administrative_affiliation a
                          WHERE a.village_id=v.id),
          'proximity', (SELECT to_jsonb(p) FROM village_geographic_proximity p WHERE p.village_id=v.id),
          'places', (SELECT jsonb_agg(to_jsonb(g) ORDER BY to_jsonb(g))
                     FROM village_geographic_proximity_place g WHERE g.village_id=v.id)
        ) FROM village v WHERE v.id=target;
      $$;
      CREATE TRIGGER immutable_rows BEFORE UPDATE OR DELETE ON real_coursework_source_audit
        FOR EACH ROW EXECUTE FUNCTION reject_protected_source_mutation();
      CREATE TRIGGER immutable_rows BEFORE UPDATE OR DELETE ON real_coursework_withdrawn_source
        FOR EACH ROW EXECUTE FUNCTION reject_protected_source_mutation();
      CREATE TRIGGER immutable_truncate BEFORE TRUNCATE ON real_coursework_withdrawn_source
        FOR EACH STATEMENT EXECUTE FUNCTION reject_protected_source_mutation();
      CREATE TRIGGER immutable_rows BEFORE UPDATE OR DELETE ON real_coursework_village_profile
        FOR EACH ROW EXECUTE FUNCTION reject_protected_source_mutation();
      CREATE TRIGGER immutable_truncate BEFORE TRUNCATE ON real_coursework_source_audit
        FOR EACH STATEMENT EXECUTE FUNCTION reject_protected_source_mutation();
      CREATE TRIGGER immutable_truncate BEFORE TRUNCATE ON real_coursework_village_profile
        FOR EACH STATEMENT EXECUTE FUNCTION reject_protected_source_mutation();
    `);
  }

  down(): Promise<void> {
    throw new Error(
      'Remove the dedicated disposable coursework volume to reset its data.',
    );
  }
}

export function realDatabaseOptions(config: ConfigService) {
  const base = courseworkDatabaseOptions(config);
  return {
    ...base,
    migrations: [
      ...base.migrations.filter(
        (item) => item !== CourseworkVillageLocation1800040000000,
      ),
      PopulationD11Audit1795820000000,
      RealCourseworkAdmission1800050000000,
    ],
  };
}

export async function requireRealDatabase(source: DataSource) {
  const [row] = await source.query<{ isolated: boolean }[]>(
    `
    SELECT current_database() = $1 AND current_user = $1
       AND db.datdba = roles.oid
       AND shobj_description(db.oid, 'pg_database') = $2
       AND NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
       AND NOT EXISTS (SELECT 1 FROM aclexplode(db.datacl) a WHERE a.grantee=0 AND a.privilege_type='CONNECT')
       AS isolated
    FROM pg_database db, pg_roles roles
    WHERE db.datname=current_database() AND roles.rolname=current_user
  `,
    [database, amendment],
  );
  if (row?.isolated !== true)
    throw new Error('Dedicated REAL-DATA-02 database required.');
}
