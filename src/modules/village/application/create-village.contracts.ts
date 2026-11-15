import {
  CreatePlaceReference,
  CreateVillageName,
  GeographicKnowledgeState,
  IdentityContextFact,
  IdentityResolutionStatus,
  VillageId,
} from '../domain';

export type CreateVillageIdentityContext =
  | {
      readonly status: IdentityResolutionStatus.Resolved;
      readonly facts: readonly IdentityContextFact[];
    }
  | {
      readonly status: IdentityResolutionStatus.Unresolved;
      readonly reason?: string;
      readonly facts?: readonly IdentityContextFact[];
    };

export type CreateAdministrativeAffiliation =
  | {
      readonly state: GeographicKnowledgeState.Known;
      readonly place: CreatePlaceReference;
    }
  | { readonly state: GeographicKnowledgeState.Unknown }
  | { readonly state: GeographicKnowledgeState.NotApplicable }
  | {
      readonly state: GeographicKnowledgeState.NotVerified;
      readonly place: CreatePlaceReference;
    };

export type CreateGeographicProximity =
  | {
      readonly state: GeographicKnowledgeState.Known;
      readonly places: readonly CreatePlaceReference[];
    }
  | { readonly state: GeographicKnowledgeState.Unknown }
  | { readonly state: GeographicKnowledgeState.NotApplicable }
  | {
      readonly state: GeographicKnowledgeState.NotVerified;
      readonly places: readonly CreatePlaceReference[];
    };

export interface CreateVillageGeography {
  readonly administrativeAffiliation: CreateAdministrativeAffiliation;
  readonly proximity: CreateGeographicProximity;
}

/** Content-only creation intent. Trusted authority is supplied separately. */
export interface CreateVillageCommand {
  readonly names: readonly CreateVillageName[];
  readonly identityContext: CreateVillageIdentityContext;
  readonly geography: CreateVillageGeography;
  readonly changeReason: string;
}

/** Successful application receipt. No persistence or audit details escape. */
export interface CreateVillageResult {
  readonly villageId: VillageId;
}

export type CreateVillageFailure =
  'invalid-village' | 'not-authorized' | 'village-id-conflict' | 'unavailable';

export class CreateVillageApplicationError extends Error {
  constructor(readonly outcome: CreateVillageFailure) {
    super(outcome);
    this.name = 'CreateVillageApplicationError';
  }
}
