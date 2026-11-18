import { requireNonBlank, VillageDomainError } from './domain-validation';
import { PlaceReference } from './geography';
import { VillageId } from './village-id';

/**
 * One village-originating geographic relationship.
 *
 * The containing domain context supplies the origin explicitly. The target is
 * a PlaceReference snapshot and is not assumed to be a managed Qaryati Village.
 * Meaning remains descriptive text until an approved vocabulary exists.
 */
export interface CreateGeographicRelationship {
  readonly originVillageId: VillageId;
  readonly targetPlace: PlaceReference;
  readonly meaning: string;
  readonly description?: string;
}

const factoryCreatedGeographicRelationships = new WeakSet<object>();

export class GeographicRelationship {
  private constructor(
    readonly originVillageId: VillageId,
    readonly targetPlace: PlaceReference,
    readonly meaning: string,
    readonly description: string | undefined,
  ) {
    Object.freeze(this);
  }

  static create(input: CreateGeographicRelationship): GeographicRelationship {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new VillageDomainError(
        'Geographic relationship requires valid input.',
      );
    }

    // Capture each caller-supplied property once before validating the snapshot.
    const originVillageId = input.originVillageId;
    const targetPlace = input.targetPlace;
    const meaningInput = input.meaning;
    const descriptionInput = input.description;

    if (!VillageId.isFactoryCreated(originVillageId)) {
      throw new VillageDomainError(
        'Geographic relationship requires a valid origin VillageId.',
      );
    }

    if (!PlaceReference.isFactoryCreated(targetPlace)) {
      throw new VillageDomainError(
        'Geographic relationship requires a valid target PlaceReference.',
      );
    }

    const meaning = requireNonBlank(
      meaningInput,
      'Geographic relationship meaning',
    );
    const description =
      descriptionInput === undefined
        ? undefined
        : requireNonBlank(
            descriptionInput,
            'Geographic relationship description',
          );

    const relationship = new GeographicRelationship(
      originVillageId,
      targetPlace,
      meaning,
      description,
    );
    factoryCreatedGeographicRelationships.add(relationship);
    return relationship;
  }

  static isFactoryCreated(value: unknown): value is GeographicRelationship {
    return (
      typeof value === 'object' &&
      value !== null &&
      factoryCreatedGeographicRelationships.has(value)
    );
  }
}
