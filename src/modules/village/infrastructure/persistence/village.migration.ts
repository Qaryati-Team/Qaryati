import { MigrationInterface, QueryRunner } from 'typeorm';

export class VillagePersistence1794750000000 implements MigrationInterface {
  name = 'VillagePersistence1794750000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE village (
        id text CONSTRAINT pk_village PRIMARY KEY,
        identity_status varchar(16) NOT NULL,
        CONSTRAINT ck_village_id_nonblank CHECK (btrim(id) <> ''),
        CONSTRAINT ck_village_identity_status CHECK (identity_status = 'resolved')
      )
    `);
    await queryRunner.query(`
      CREATE TABLE village_name (
        village_id text NOT NULL,
        name_ordinal integer NOT NULL,
        name_text text NOT NULL,
        language text,
        script text,
        temporal_context text,
        CONSTRAINT pk_village_name PRIMARY KEY (village_id, name_ordinal),
        CONSTRAINT fk_village_name_village FOREIGN KEY (village_id)
          REFERENCES village(id) ON DELETE RESTRICT,
        CONSTRAINT ck_village_name_ordinal CHECK (name_ordinal >= 0),
        CONSTRAINT ck_village_name_text CHECK (btrim(name_text) <> ''),
        CONSTRAINT ck_village_name_language CHECK (language IS NULL OR btrim(language) <> ''),
        CONSTRAINT ck_village_name_script CHECK (script IS NULL OR btrim(script) <> ''),
        CONSTRAINT ck_village_name_temporal CHECK (temporal_context IS NULL OR btrim(temporal_context) <> '')
      )
    `);
    await queryRunner.query(`
      CREATE TABLE village_name_role (
        village_id text NOT NULL,
        name_ordinal integer NOT NULL,
        role_code varchar(32) NOT NULL,
        CONSTRAINT pk_village_name_role PRIMARY KEY (village_id, name_ordinal, role_code),
        CONSTRAINT fk_village_name_role_name FOREIGN KEY (village_id, name_ordinal)
          REFERENCES village_name(village_id, name_ordinal) ON DELETE RESTRICT,
        CONSTRAINT ck_village_name_role_code CHECK (
          role_code IN ('current-common', 'english', 'alternative', 'transliterated', 'historical')
        )
      )
    `);
    await queryRunner.query(`
      CREATE TABLE village_identity_fact (
        village_id text NOT NULL,
        fact_ordinal integer NOT NULL,
        kind varchar(40) NOT NULL,
        description text NOT NULL,
        CONSTRAINT pk_village_identity_fact PRIMARY KEY (village_id, fact_ordinal),
        CONSTRAINT fk_village_identity_fact_village FOREIGN KEY (village_id)
          REFERENCES village(id) ON DELETE RESTRICT,
        CONSTRAINT ck_village_identity_fact_ordinal CHECK (fact_ordinal >= 0),
        CONSTRAINT ck_village_identity_fact_kind CHECK (
          kind IN ('place', 'administrative-affiliation', 'geographic-context')
        ),
        CONSTRAINT ck_village_identity_fact_description CHECK (btrim(description) <> '')
      )
    `);
    await queryRunner.query(`
      CREATE TABLE village_administrative_affiliation (
        village_id text CONSTRAINT pk_village_administrative_affiliation PRIMARY KEY,
        knowledge_state varchar(24) NOT NULL,
        place_designation text,
        place_kind text,
        CONSTRAINT fk_village_affiliation_village FOREIGN KEY (village_id)
          REFERENCES village(id) ON DELETE RESTRICT,
        CONSTRAINT ck_village_affiliation_state CHECK (
          knowledge_state IN ('known', 'unknown', 'not-applicable', 'not-verified')
        ),
        CONSTRAINT ck_village_affiliation_value CHECK (
          (
            knowledge_state IN ('known', 'not-verified')
            AND place_designation IS NOT NULL
            AND btrim(place_designation) <> ''
            AND (place_kind IS NULL OR btrim(place_kind) <> '')
          ) OR (
            knowledge_state IN ('unknown', 'not-applicable')
            AND place_designation IS NULL
            AND place_kind IS NULL
          )
        )
      )
    `);
    await queryRunner.query(`
      CREATE TABLE village_geographic_proximity (
        village_id text CONSTRAINT pk_village_geographic_proximity PRIMARY KEY,
        knowledge_state varchar(24) NOT NULL,
        CONSTRAINT fk_village_proximity_village FOREIGN KEY (village_id)
          REFERENCES village(id) ON DELETE RESTRICT,
        CONSTRAINT ck_village_proximity_state CHECK (
          knowledge_state IN ('known', 'unknown', 'not-applicable', 'not-verified')
        )
      )
    `);
    await queryRunner.query(`
      CREATE TABLE village_geographic_proximity_place (
        village_id text NOT NULL,
        place_ordinal integer NOT NULL,
        designation text NOT NULL,
        kind text,
        CONSTRAINT pk_village_proximity_place PRIMARY KEY (village_id, place_ordinal),
        CONSTRAINT fk_village_proximity_place_state FOREIGN KEY (village_id)
          REFERENCES village_geographic_proximity(village_id) ON DELETE RESTRICT,
        CONSTRAINT ck_village_proximity_place_ordinal CHECK (place_ordinal >= 0),
        CONSTRAINT ck_village_proximity_place_designation CHECK (btrim(designation) <> ''),
        CONSTRAINT ck_village_proximity_place_kind CHECK (kind IS NULL OR btrim(kind) <> '')
      )
    `);
    await queryRunner.query(`
      CREATE FUNCTION assert_village_persistence_complete() RETURNS trigger AS $$
      DECLARE
        target_village_id text;
        new_village_id text;
        old_village_id text;
        proximity_state text;
      BEGIN
        IF TG_OP <> 'DELETE' THEN
          new_village_id := COALESCE(to_jsonb(NEW)->>'village_id', to_jsonb(NEW)->>'id');
        END IF;

        IF TG_OP <> 'INSERT' THEN
          old_village_id := COALESCE(to_jsonb(OLD)->>'village_id', to_jsonb(OLD)->>'id');
        END IF;

        FOR target_village_id IN
          SELECT DISTINCT affected.village_id
          FROM unnest(ARRAY[new_village_id, old_village_id]) AS affected(village_id)
          WHERE affected.village_id IS NOT NULL
          ORDER BY affected.village_id
        LOOP
          PERFORM 1 FROM village WHERE id = target_village_id FOR UPDATE;
          IF NOT FOUND THEN
            CONTINUE;
          END IF;

          IF NOT EXISTS (
            SELECT 1
            FROM village_name_role
            WHERE village_id = target_village_id AND role_code = 'current-common'
          ) THEN
            RAISE EXCEPTION 'Village requires a current/common name role.' USING ERRCODE = '23514';
          END IF;

          IF NOT EXISTS (
            SELECT 1 FROM village_identity_fact WHERE village_id = target_village_id
          ) THEN
            RAISE EXCEPTION 'Village requires resolved identity facts.' USING ERRCODE = '23514';
          END IF;

          IF NOT EXISTS (
            SELECT 1 FROM village_administrative_affiliation WHERE village_id = target_village_id
          ) OR NOT EXISTS (
            SELECT 1 FROM village_geographic_proximity WHERE village_id = target_village_id
          ) THEN
            RAISE EXCEPTION 'Village requires explicit geography states.' USING ERRCODE = '23514';
          END IF;

          SELECT knowledge_state INTO proximity_state
          FROM village_geographic_proximity
          WHERE village_id = target_village_id;

          IF proximity_state IN ('known', 'not-verified') AND NOT EXISTS (
            SELECT 1 FROM village_geographic_proximity_place WHERE village_id = target_village_id
          ) THEN
            RAISE EXCEPTION 'Known or not-verified proximity requires a place.' USING ERRCODE = '23514';
          END IF;

          IF proximity_state IN ('unknown', 'not-applicable') AND EXISTS (
            SELECT 1 FROM village_geographic_proximity_place WHERE village_id = target_village_id
          ) THEN
            RAISE EXCEPTION 'Unknown or not-applicable proximity cannot contain places.' USING ERRCODE = '23514';
          END IF;
        END LOOP;

        IF TG_OP = 'DELETE' THEN
          RETURN OLD;
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);
    await queryRunner.query(`
      CREATE CONSTRAINT TRIGGER trg_village_persistence_complete
      AFTER INSERT OR UPDATE ON village
      DEFERRABLE INITIALLY DEFERRED
      FOR EACH ROW EXECUTE FUNCTION assert_village_persistence_complete()
    `);
    for (const table of [
      'village_name_role',
      'village_identity_fact',
      'village_administrative_affiliation',
      'village_geographic_proximity',
      'village_geographic_proximity_place',
    ]) {
      await queryRunner.query(`
        CREATE CONSTRAINT TRIGGER trg_${table}_persistence_complete
        AFTER INSERT OR UPDATE OR DELETE ON ${table}
        DEFERRABLE INITIALLY DEFERRED
        FOR EACH ROW EXECUTE FUNCTION assert_village_persistence_complete()
      `);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE village_geographic_proximity_place');
    await queryRunner.query('DROP TABLE village_geographic_proximity');
    await queryRunner.query('DROP TABLE village_administrative_affiliation');
    await queryRunner.query('DROP TABLE village_identity_fact');
    await queryRunner.query('DROP TABLE village_name_role');
    await queryRunner.query('DROP TABLE village_name');
    await queryRunner.query('DROP TABLE village');
    await queryRunner.query(
      'DROP FUNCTION assert_village_persistence_complete()',
    );
  }
}
