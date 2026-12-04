import { Global, Module } from '@nestjs/common';
import {
  ClassificationRegistry,
  PUBLIC_FIELD_CLASSIFICATION,
} from '../src/modules/identity/application/public-eligibility';
import { VillageId } from '../src/modules/village/domain';
import {
  VILLAGE_READ_VISIBILITY,
  VillageReadVisibility,
} from '../src/modules/village/infrastructure/persistence/typeorm-village-read.repository';

export const EDITABLE_VILLAGE_ID = 'final01-demo-editable';

const publicVillages = [
  { id: VillageId.from('final01-demo-orchard'), displayName: 'Demo Orchard' },
  { id: VillageId.from('final01-demo-ridge'), displayName: 'Demo Ridge' },
];

export function courseworkVillageVisible(id: VillageId): boolean {
  return publicVillages.some((record) => record.id.equals(id));
}

export const DEMO_VILLAGES = [
  ...publicVillages,
  { id: VillageId.from(EDITABLE_VILLAGE_ID), displayName: 'Demo Workshop' },
];

const classification: ClassificationRegistry = {
  async classify(informationType, field) {
    return informationType === 'Village Information' &&
      ['id', 'displayName', 'names.roles'].includes(field)
      ? 'Public'
      : 'Unknown';
  },
};

const visibility: VillageReadVisibility = {
  async resolve(_manager, target) {
    return publicVillages
      .filter(({ id }) => !target || id.equals(target))
      .map((record) => ({
        ...record,
        classification: 'Public',
        retired: false,
      }));
  },
};

@Global()
@Module({
  providers: [
    { provide: PUBLIC_FIELD_CLASSIFICATION, useValue: classification },
    { provide: VILLAGE_READ_VISIBILITY, useValue: visibility },
  ],
  exports: [PUBLIC_FIELD_CLASSIFICATION, VILLAGE_READ_VISIBILITY],
})
export class CourseworkVisibilityModule {}
