import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsObject,
  IsString,
  ValidateBy,
  ValidateIf,
  ValidateNested,
  ValidationOptions,
} from 'class-validator';
import {
  GeographicKnowledgeState,
  IdentityContextKind,
  IdentityResolutionStatus,
  VillageNameRole,
} from '../../domain';

/**
 * HTTP boundary shape for POST /api/v1/villages.
 *
 * These classes validate structure only: types, enums, required fields and
 * which fields a state allows. Domain invariants (non-blank text, non-empty
 * names/roles/facts/places, the current-common name rule) stay in the Village
 * domain and surface as 422. No actor, principal, role, permission, scope,
 * Village ID or timestamp field exists here, so the global ValidationPipe
 * (forbidNonWhitelisted) rejects any such caller-supplied property.
 */

const VALUE_STATES: readonly string[] = [
  GeographicKnowledgeState.Known,
  GeographicKnowledgeState.NotVerified,
];

/** Validates a property only when it is present; explicit null is invalid. */
export const WhenPresent = () =>
  ValidateIf((_object: object, value: unknown) => value !== undefined);

/** The property may be supplied only while `discriminator` has an allowed value. */
function OnlyWhen(
  discriminator: string,
  allowed: readonly string[],
  options?: ValidationOptions,
): PropertyDecorator {
  return ValidateBy(
    {
      name: 'onlyWhen',
      constraints: [discriminator, allowed],
      validator: {
        validate: (_value, args) =>
          allowed.includes(
            Reflect.get(args?.object ?? {}, discriminator) as string,
          ),
        defaultMessage: (args) =>
          `${args?.property} is allowed only when ${discriminator} is ${allowed.join(' or ')}`,
      },
    },
    options,
  );
}

export class VillageNameContextRequest {
  @WhenPresent()
  @IsString()
  language?: string;

  @WhenPresent()
  @IsString()
  script?: string;

  @WhenPresent()
  @IsString()
  temporalContext?: string;
}

export class VillageNameRequest {
  @IsString()
  text!: string;

  @IsArray()
  @IsEnum(VillageNameRole, { each: true })
  roles!: VillageNameRole[];

  @WhenPresent()
  @IsObject()
  @ValidateNested()
  @Type(() => VillageNameContextRequest)
  context?: VillageNameContextRequest;
}

export class IdentityContextFactRequest {
  @IsEnum(IdentityContextKind)
  kind!: IdentityContextKind;

  @IsString()
  description!: string;
}

export class IdentityContextRequest {
  @IsEnum(IdentityResolutionStatus)
  status!: IdentityResolutionStatus;

  /** Required when resolved; optional partial facts when unresolved. */
  @ValidateIf(
    (object: IdentityContextRequest, value: unknown) =>
      object.status === IdentityResolutionStatus.Resolved ||
      value !== undefined,
  )
  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => IdentityContextFactRequest)
  facts?: IdentityContextFactRequest[];

  @WhenPresent()
  @OnlyWhen('status', [IdentityResolutionStatus.Unresolved])
  @IsString()
  reason?: string;
}

export class PlaceReferenceRequest {
  @IsString()
  designation!: string;

  @WhenPresent()
  @IsString()
  kind?: string;
}

const requiresValue = (state: unknown, value: unknown) =>
  VALUE_STATES.includes(state as string) || value !== undefined;

export class AdministrativeAffiliationRequest {
  @IsEnum(GeographicKnowledgeState)
  state!: GeographicKnowledgeState;

  /** Required for known/not-verified; forbidden for unknown/not-applicable. */
  @ValidateIf((object: AdministrativeAffiliationRequest, value: unknown) =>
    requiresValue(object.state, value),
  )
  @OnlyWhen('state', VALUE_STATES)
  @IsObject()
  @ValidateNested()
  @Type(() => PlaceReferenceRequest)
  place?: PlaceReferenceRequest;
}

export class GeographicProximityRequest {
  @IsEnum(GeographicKnowledgeState)
  state!: GeographicKnowledgeState;

  /** Required for known/not-verified; forbidden for unknown/not-applicable. */
  @ValidateIf((object: GeographicProximityRequest, value: unknown) =>
    requiresValue(object.state, value),
  )
  @OnlyWhen('state', VALUE_STATES)
  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => PlaceReferenceRequest)
  places?: PlaceReferenceRequest[];
}

export class VillageGeographyRequest {
  @IsObject()
  @ValidateNested()
  @Type(() => AdministrativeAffiliationRequest)
  administrativeAffiliation!: AdministrativeAffiliationRequest;

  @IsObject()
  @ValidateNested()
  @Type(() => GeographicProximityRequest)
  proximity!: GeographicProximityRequest;
}

export class CreateVillageRequest {
  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => VillageNameRequest)
  names!: VillageNameRequest[];

  @IsObject()
  @ValidateNested()
  @Type(() => IdentityContextRequest)
  identityContext!: IdentityContextRequest;

  @IsObject()
  @ValidateNested()
  @Type(() => VillageGeographyRequest)
  geography!: VillageGeographyRequest;

  @IsString()
  changeReason!: string;
}
