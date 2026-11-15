import { requireNonBlank, VillageDomainError } from './domain-validation';

export enum VillageNameRole {
  CurrentCommon = 'current-common',
  English = 'english',
  Alternative = 'alternative',
  Transliterated = 'transliterated',
  Historical = 'historical',
}

export interface VillageNameContext {
  readonly language?: string;
  readonly script?: string;
  readonly temporalContext?: string;
}

export interface CreateVillageName {
  readonly text: string;
  readonly roles: readonly VillageNameRole[];
  readonly context?: VillageNameContext;
}

const factoryCreatedVillageNames = new WeakSet<object>();

export class VillageName {
  readonly text: string;
  readonly roles: readonly VillageNameRole[];
  readonly context: Readonly<VillageNameContext>;

  private constructor(input: CreateVillageName) {
    this.text = requireNonBlank(input.text, 'Village name text');

    if (!Array.isArray(input.roles) || input.roles.length === 0) {
      throw new VillageDomainError(
        'Village name must have at least one supported role.',
      );
    }

    const roles = [...new Set(input.roles)];
    if (roles.some((role) => !Object.values(VillageNameRole).includes(role))) {
      throw new VillageDomainError(
        'Village name contains an unsupported role.',
      );
    }
    this.roles = Object.freeze(roles);

    const context = requireVillageNameContext(input.context);
    this.context = Object.freeze({
      language: optionalNonBlank(context.language, 'Village name language'),
      script: optionalNonBlank(context.script, 'Village name script'),
      temporalContext: optionalNonBlank(
        context.temporalContext,
        'Village name temporal context',
      ),
    });

    Object.freeze(this);
  }

  static create(input: CreateVillageName): VillageName {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new VillageDomainError('Village name requires valid input.');
    }

    const name = new VillageName(input);
    factoryCreatedVillageNames.add(name);
    return name;
  }

  static isFactoryCreated(value: unknown): value is VillageName {
    return (
      typeof value === 'object' &&
      value !== null &&
      factoryCreatedVillageNames.has(value)
    );
  }

  hasRole(role: VillageNameRole): boolean {
    return this.roles.includes(role);
  }
}

const villageNameContextKeys = new Set([
  'language',
  'script',
  'temporalContext',
]);

function requireVillageNameContext(
  context: VillageNameContext | undefined,
): VillageNameContext {
  if (context === undefined) {
    return {};
  }

  if (
    context === null ||
    typeof context !== 'object' ||
    Array.isArray(context)
  ) {
    throw new VillageDomainError('Village name context must be valid.');
  }

  const prototype = Object.getPrototypeOf(context);
  const keys = Reflect.ownKeys(context);
  if (
    (prototype !== Object.prototype && prototype !== null) ||
    keys.some((key) => {
      if (typeof key !== 'string' || !villageNameContextKeys.has(key)) {
        return true;
      }

      const descriptor = Object.getOwnPropertyDescriptor(context, key);
      return !descriptor || !('value' in descriptor);
    })
  ) {
    throw new VillageDomainError('Village name context must be valid.');
  }

  return context;
}

function optionalNonBlank(
  value: string | undefined,
  field: string,
): string | undefined {
  return value === undefined ? undefined : requireNonBlank(value, field);
}
