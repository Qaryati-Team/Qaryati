import { EntitySchema } from 'typeorm';

export interface VillageRow {
  id: string;
  identityStatus: string;
  revision: number;
}

export interface VillageNameRow {
  villageId: string;
  nameOrdinal: number;
  nameText: string;
  language: string | null;
  script: string | null;
  temporalContext: string | null;
}

export interface VillageNameRoleRow {
  villageId: string;
  nameOrdinal: number;
  roleCode: string;
}

export interface VillageIdentityFactRow {
  villageId: string;
  factOrdinal: number;
  kind: string;
  description: string;
}

export interface VillageAdministrativeAffiliationRow {
  villageId: string;
  knowledgeState: string;
  placeDesignation: string | null;
  placeKind: string | null;
}

export interface VillageGeographicProximityRow {
  villageId: string;
  knowledgeState: string;
}

export interface VillageProximityPlaceRow {
  villageId: string;
  placeOrdinal: number;
  designation: string;
  kind: string | null;
}

export const VillageEntity = new EntitySchema<VillageRow>({
  name: 'VillageRow',
  tableName: 'village',
  columns: {
    id: { type: String, primary: true },
    identityStatus: { name: 'identity_status', type: String },
    // The forward migration owns the database default.
    revision: { type: 'integer', insert: false },
  },
});

export const VillageNameEntity = new EntitySchema<VillageNameRow>({
  name: 'VillageNameRow',
  tableName: 'village_name',
  columns: {
    villageId: { name: 'village_id', type: String, primary: true },
    nameOrdinal: { name: 'name_ordinal', type: Number, primary: true },
    nameText: { name: 'name_text', type: String },
    language: { type: String, nullable: true },
    script: { type: String, nullable: true },
    temporalContext: {
      name: 'temporal_context',
      type: String,
      nullable: true,
    },
  },
});

export const VillageNameRoleEntity = new EntitySchema<VillageNameRoleRow>({
  name: 'VillageNameRoleRow',
  tableName: 'village_name_role',
  columns: {
    villageId: { name: 'village_id', type: String, primary: true },
    nameOrdinal: { name: 'name_ordinal', type: Number, primary: true },
    roleCode: { name: 'role_code', type: String, primary: true },
  },
});

export const VillageIdentityFactEntity =
  new EntitySchema<VillageIdentityFactRow>({
    name: 'VillageIdentityFactRow',
    tableName: 'village_identity_fact',
    columns: {
      villageId: { name: 'village_id', type: String, primary: true },
      factOrdinal: { name: 'fact_ordinal', type: Number, primary: true },
      kind: { type: String },
      description: { type: String },
    },
  });

export const VillageAdministrativeAffiliationEntity =
  new EntitySchema<VillageAdministrativeAffiliationRow>({
    name: 'VillageAdministrativeAffiliationRow',
    tableName: 'village_administrative_affiliation',
    columns: {
      villageId: { name: 'village_id', type: String, primary: true },
      knowledgeState: { name: 'knowledge_state', type: String },
      placeDesignation: {
        name: 'place_designation',
        type: String,
        nullable: true,
      },
      placeKind: { name: 'place_kind', type: String, nullable: true },
    },
  });

export const VillageGeographicProximityEntity =
  new EntitySchema<VillageGeographicProximityRow>({
    name: 'VillageGeographicProximityRow',
    tableName: 'village_geographic_proximity',
    columns: {
      villageId: { name: 'village_id', type: String, primary: true },
      knowledgeState: { name: 'knowledge_state', type: String },
    },
  });

export const VillageProximityPlaceEntity =
  new EntitySchema<VillageProximityPlaceRow>({
    name: 'VillageProximityPlaceRow',
    tableName: 'village_geographic_proximity_place',
    columns: {
      villageId: { name: 'village_id', type: String, primary: true },
      placeOrdinal: { name: 'place_ordinal', type: Number, primary: true },
      designation: { type: String },
      kind: { type: String, nullable: true },
    },
  });

export const VILLAGE_ENTITIES = Object.freeze([
  VillageEntity,
  VillageNameEntity,
  VillageNameRoleEntity,
  VillageIdentityFactEntity,
  VillageAdministrativeAffiliationEntity,
  VillageGeographicProximityEntity,
  VillageProximityPlaceEntity,
]);
