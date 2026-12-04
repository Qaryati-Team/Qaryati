import { VillageId } from '../../../village/domain';
import {
  PopulationObservationId,
  PopulationReferencePeriod,
  PopulationReferencePeriodPrecision,
  PopulationReferencePeriodQualifier,
  PopulationValueKind,
} from '../../domain';

type Eligibility = 'eligible' | 'ineligible' | 'unavailable';

export interface PopulationHistoryEligibility {
  /** Resolve the Village's record eligibility, retirement and applicable rights. */
  village(id: VillageId): Promise<Eligibility>;
  /** Resolve record and field classification and independently evaluate applicable U04 rights. */
  observation(
    villageId: VillageId,
    observationId: PopulationObservationId,
  ): Promise<{
    readonly record: Eligibility;
    readonly populationCount: Eligibility;
    readonly referencePeriod: Eligibility;
    readonly populationValueKind: Eligibility;
    readonly sourceUseRights: Eligibility;
    readonly disclosureRights: Eligibility;
    readonly sourceAttribution?: Eligibility;
  }>;
}

export interface EligiblePopulationHistoryItem {
  readonly populationCount: string;
  /** Only projected after explicit field and Source disclosure approval. */
  readonly sourceAttribution?: { readonly title: string };
  readonly populationValueKind?: PopulationValueKind;
  readonly referencePeriod: PopulationReferencePeriod;
  readonly referencePeriodQualifier?: PopulationReferencePeriodQualifier;
}

export interface PopulationHistoryCandidateRepository {
  /** Returns null for an absent Village and only identities for eligibility checks. */
  listCandidateIds(
    villageId: VillageId,
  ): Promise<readonly PopulationObservationId[] | null>;
  readEligible(
    villageId: VillageId,
    ids: readonly PopulationObservationId[],
  ): Promise<readonly EligiblePopulationHistoryItem[]>;
}

type EligiblePopulationHistoryResult =
  | {
      readonly status: 'found';
      readonly items: readonly EligiblePopulationHistoryItem[];
    }
  | {
      readonly status:
        'invalid-village-id' | 'village-not-found' | 'unavailable';
    };

function observationDecisions(
  decisions: Awaited<ReturnType<PopulationHistoryEligibility['observation']>>,
): readonly Eligibility[] {
  return [
    decisions.record,
    decisions.populationCount,
    decisions.referencePeriod,
    decisions.populationValueKind,
    decisions.sourceUseRights,
    decisions.disclosureRights,
  ];
}

function hasValidProjectionMetadata({
  populationValueKind,
  referencePeriod,
  referencePeriodQualifier,
}: EligiblePopulationHistoryItem): boolean {
  if (
    populationValueKind !== undefined &&
    !Object.values(PopulationValueKind).includes(populationValueKind)
  ) {
    return false;
  }

  return (
    referencePeriodQualifier === undefined ||
    (referencePeriodQualifier === PopulationReferencePeriodQualifier.MidYear &&
      PopulationReferencePeriod.isFactoryCreated(referencePeriod) &&
      referencePeriod.isKnown &&
      referencePeriod.precision === PopulationReferencePeriodPrecision.Year)
  );
}

export class ListEligiblePopulationHistoryHandler {
  constructor(
    private readonly repository: PopulationHistoryCandidateRepository,
    private readonly eligibility?: PopulationHistoryEligibility,
  ) {}

  async execute(input: string): Promise<EligiblePopulationHistoryResult> {
    let villageId: VillageId;
    try {
      villageId = VillageId.from(input);
    } catch {
      return { status: 'invalid-village-id' };
    }
    if (villageId.value.includes('\0')) return { status: 'invalid-village-id' };

    try {
      const eligibility = this.eligibility;
      const village = await eligibility?.village(villageId);
      if (village === 'ineligible') return { status: 'village-not-found' };
      if (village !== 'eligible' || !eligibility)
        return { status: 'unavailable' };

      const candidates = await this.repository.listCandidateIds(villageId);
      if (candidates === null) return { status: 'village-not-found' };

      const eligible: PopulationObservationId[] = [];
      let allowSourceAttribution = true;
      for (const id of candidates) {
        const approval = await eligibility.observation(villageId, id);
        const decisions = observationDecisions(approval);
        if (decisions.includes('ineligible')) continue;
        if (decisions.some((decision) => decision !== 'eligible')) {
          return { status: 'unavailable' };
        }
        allowSourceAttribution &&= approval.sourceAttribution === 'eligible';
        eligible.push(id);
      }

      const items =
        eligible.length === 0
          ? []
          : await this.repository.readEligible(villageId, eligible);
      if (items.length !== eligible.length) return { status: 'unavailable' };

      const currentVillage = await eligibility.village(villageId);
      if (currentVillage === 'ineligible')
        return { status: 'village-not-found' };
      if (currentVillage !== 'eligible') return { status: 'unavailable' };

      // The projection has no observation IDs, so withhold the entire collection on a failed recheck.
      for (const id of eligible) {
        const approval = await eligibility.observation(villageId, id);
        const decisions = observationDecisions(approval);
        if (decisions.some((decision) => decision !== 'eligible')) {
          return { status: 'unavailable' };
        }
        allowSourceAttribution &&= approval.sourceAttribution === 'eligible';
      }
      if (!items.every(hasValidProjectionMetadata)) {
        return { status: 'unavailable' };
      }
      return {
        status: 'found',
        items: allowSourceAttribution
          ? items
          : items.map((item) => ({
              populationCount: item.populationCount,
              populationValueKind: item.populationValueKind,
              referencePeriod: item.referencePeriod,
              referencePeriodQualifier: item.referencePeriodQualifier,
            })),
      };
    } catch {
      return { status: 'unavailable' };
    }
  }
}
