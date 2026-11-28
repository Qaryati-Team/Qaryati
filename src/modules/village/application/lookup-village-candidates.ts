import type {
  TrustedPrincipal,
  UnitOfWork,
} from '../../../common/application/security-context';
import {
  CREATE_VILLAGE_AUTHORIZATION_REQUEST,
  type CreateVillageAuthorization,
} from './create-village.ports';

export const MAX_PLACE_QUERY_LENGTH = 120;

export interface VillagePlaceCandidate {
  readonly name: string;
  readonly externalReference: string;
  readonly coordinates?: {
    readonly latitude: number;
    readonly longitude: number;
  };
}

export interface VillageCandidateLookup {
  readonly provider: string;
  readonly attribution: { readonly text: string; readonly url: string };
  readonly verification: 'unverified';
  readonly candidates: readonly VillagePlaceCandidate[];
}

export type VillageCandidateLookupResult =
  | { readonly status: 'found'; readonly lookup: VillageCandidateLookup }
  | { readonly status: 'rate-limited' | 'unavailable' };

export interface VillageCandidateProvider {
  lookup(query: string): Promise<VillageCandidateLookupResult>;
}

export type LookupVillageCandidatesResult =
  | VillageCandidateLookupResult
  | { readonly status: 'invalid-query' | 'not-authorized' };

class LookupAuthorizationDenied extends Error {}

export class LookupVillageCandidatesHandler {
  constructor(
    private readonly authorization: CreateVillageAuthorization,
    private readonly unitOfWork: UnitOfWork,
    private readonly provider?: VillageCandidateProvider,
  ) {}

  async execute(
    input: { readonly query: string; readonly publicPlaceOnly: boolean },
    principal: TrustedPrincipal,
  ): Promise<LookupVillageCandidatesResult> {
    const raw = input?.query;
    if (
      input?.publicPlaceOnly !== true ||
      typeof raw !== 'string' ||
      raw.length > MAX_PLACE_QUERY_LENGTH ||
      /[^\p{L}\p{M} ,.'’-]/u.test(raw) ||
      !/\p{L}/u.test(raw)
    ) {
      return { status: 'invalid-query' };
    }
    const query = raw.normalize('NFC').trim().replace(/ +/g, ' ');
    if (query.length > MAX_PLACE_QUERY_LENGTH || [...query].length < 2) {
      return { status: 'invalid-query' };
    }

    try {
      await this.unitOfWork.run(async (transaction) => {
        const decision = await this.authorization.authorizeForCommit(
          CREATE_VILLAGE_AUTHORIZATION_REQUEST,
          principal,
          transaction,
        );
        if (decision?.effect !== 'allow') throw new LookupAuthorizationDenied();
      });
      // The authorization transaction and its final checks have completed.
      return (await this.provider?.lookup(query)) ?? { status: 'unavailable' };
    } catch (error) {
      return {
        status:
          error instanceof LookupAuthorizationDenied
            ? 'not-authorized'
            : 'unavailable',
      };
    }
  }
}
