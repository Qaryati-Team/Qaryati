import {
  CreateAdministrativeAffiliation,
  CreateGeographicProximity,
  CreateVillageCommand,
  CreateVillageIdentityContext,
} from '../../application';
import {
  CreatePlaceReference,
  CreateVillageName,
  GeographicKnowledgeState,
  IdentityContextFact,
  IdentityResolutionStatus,
} from '../../domain';
import {
  AdministrativeAffiliationRequest,
  CreateVillageRequest,
  GeographicProximityRequest,
  IdentityContextFactRequest,
  IdentityContextRequest,
  PlaceReferenceRequest,
  VillageNameRequest,
} from './create-village.request';

/**
 * Maps a validated request to the content-only application command.
 * Builds fresh plain objects with only supplied fields; no business rules.
 */
export function toCreateVillageCommand(
  request: CreateVillageRequest,
): CreateVillageCommand {
  return {
    names: request.names.map(toName),
    identityContext: toIdentityContext(request.identityContext),
    geography: {
      administrativeAffiliation: toAffiliation(
        request.geography.administrativeAffiliation,
      ),
      proximity: toProximity(request.geography.proximity),
    },
    changeReason: request.changeReason,
  };
}

export function toName(name: VillageNameRequest): CreateVillageName {
  const context = name.context;
  return {
    text: name.text,
    roles: [...name.roles],
    ...(context && {
      context: {
        ...defined('language', context.language),
        ...defined('script', context.script),
        ...defined('temporalContext', context.temporalContext),
      },
    }),
  };
}

export function toIdentityContext(
  context: IdentityContextRequest,
): CreateVillageIdentityContext {
  const facts = context.facts?.map(toFact);
  if (context.status === IdentityResolutionStatus.Resolved) {
    return { status: context.status, facts: facts ?? [] };
  }
  return {
    status: IdentityResolutionStatus.Unresolved,
    ...defined('reason', context.reason),
    ...(facts && { facts }),
  };
}

function toFact(fact: IdentityContextFactRequest): IdentityContextFact {
  return { kind: fact.kind, description: fact.description };
}

export function toAffiliation(
  affiliation: AdministrativeAffiliationRequest,
): CreateAdministrativeAffiliation {
  switch (affiliation.state) {
    case GeographicKnowledgeState.Known:
    case GeographicKnowledgeState.NotVerified:
      return {
        state: affiliation.state,
        place: toPlace(affiliation.place as PlaceReferenceRequest),
      };
    default:
      return { state: affiliation.state };
  }
}

export function toProximity(
  proximity: GeographicProximityRequest,
): CreateGeographicProximity {
  switch (proximity.state) {
    case GeographicKnowledgeState.Known:
    case GeographicKnowledgeState.NotVerified:
      return {
        state: proximity.state,
        places: (proximity.places ?? []).map(toPlace),
      };
    default:
      return { state: proximity.state };
  }
}

function toPlace(place: PlaceReferenceRequest): CreatePlaceReference {
  return {
    designation: place.designation,
    ...defined('kind', place.kind),
  };
}

function defined<K extends string, V>(
  key: K,
  value: V | undefined,
): Partial<Record<K, V>> {
  return value === undefined ? {} : ({ [key]: value } as Partial<Record<K, V>>);
}
