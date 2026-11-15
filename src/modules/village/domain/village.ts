import { VillageDomainError } from './domain-validation';
import { VillageGeography } from './geography';
import { VillageId } from './village-id';
import { VillageIdentityContext } from './village-identity-context';
import { VillageName, VillageNameRole } from './village-name';

export interface AdmitVillage {
  readonly id: VillageId;
  readonly names: readonly VillageName[];
  readonly identityContext: VillageIdentityContext;
  readonly geography: VillageGeography;
}

/**
 * Stable Village identity and its minimum admissible context.
 *
 * The entity deliberately contains no persistence, API, authorization,
 * source, audit, or population behavior.
 */
export class Village {
  readonly id: VillageId;
  readonly names: readonly VillageName[];
  readonly identityContext: VillageIdentityContext;
  readonly geography: VillageGeography;

  private constructor(input: AdmitVillage) {
    this.id = input.id;
    this.names = Object.freeze([...input.names]);
    this.identityContext = input.identityContext;
    this.geography = input.geography;
    Object.freeze(this);
  }

  static admit(input: AdmitVillage): Village {
    if (!input || typeof input !== 'object') {
      throw new VillageDomainError(
        'Village admission requires valid Village input.',
      );
    }

    if (!(input.id instanceof VillageId) || !Object.isFrozen(input.id)) {
      throw new VillageDomainError(
        'Village admission requires a valid VillageId.',
      );
    }

    const names = requireVillageNames(input.names);

    if (
      !(input.identityContext instanceof VillageIdentityContext) ||
      !Object.isFrozen(input.identityContext)
    ) {
      throw new VillageDomainError(
        'Village admission requires a valid VillageIdentityContext.',
      );
    }

    if (
      !(input.geography instanceof VillageGeography) ||
      !Object.isFrozen(input.geography)
    ) {
      throw new VillageDomainError(
        'Village admission requires a valid VillageGeography.',
      );
    }

    if (!names.some((name) => name.hasRole(VillageNameRole.CurrentCommon))) {
      throw new VillageDomainError(
        'Village admission requires at least one current/common name.',
      );
    }

    if (!input.identityContext.isResolved) {
      throw new VillageDomainError(
        'Village admission requires resolved identifiable context.',
      );
    }

    return new Village({ ...input, names });
  }

  sameIdentityAs(other: Village): boolean {
    return this.id.equals(other.id);
  }
}

function requireVillageNames(
  names: readonly VillageName[],
): readonly VillageName[] {
  if (!Array.isArray(names)) {
    throw new VillageDomainError(
      'Village admission requires valid VillageName values.',
    );
  }

  return Array.from(names, (name) => {
    if (!(name instanceof VillageName)) {
      throw new VillageDomainError(
        'Village admission requires valid VillageName values.',
      );
    }

    return name;
  });
}
