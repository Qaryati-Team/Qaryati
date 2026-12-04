export type FieldClassification = 'Public' | 'Protected' | 'Unknown';
export const PUBLIC_FIELD_CLASSIFICATION = Symbol(
  'Public field classification',
);

export interface ClassificationRegistry {
  classify(
    informationType: string,
    field: string,
  ): Promise<FieldClassification>;
}
export interface PublicQuery {
  readonly informationType: string;
  readonly select: readonly string[];
  readonly filterFields: readonly string[];
  readonly sortFields: readonly string[];
  readonly aggregateFields: readonly string[];
}
export interface PublicQueryPlan extends PublicQuery {
  readonly records: {
    readonly classification: 'Public';
    readonly retired: false;
  };
}
const approvedPlans = new WeakSet<PublicQueryPlan>();
export function requirePublicPlan(plan: PublicQueryPlan): void {
  if (!approvedPlans.has(plan)) throw new Error('Unapproved public query.');
}
export class PublicEligibility {
  constructor(private readonly classifications: ClassificationRegistry) {}
  recordEligible(record: {
    classification: FieldClassification;
    retired: boolean;
  }): boolean {
    return record?.classification === 'Public' && record.retired === false;
  }
  /** All query-influencing fields must be approved before an executor is invoked. */
  async prepare(input: PublicQuery): Promise<PublicQueryPlan | undefined> {
    try {
      if (
        !input?.informationType?.trim() ||
        !Array.isArray(input.select) ||
        input.select.length === 0
      )
        return undefined;
      const fields = [
        input.select,
        input.filterFields,
        input.sortFields,
        input.aggregateFields,
      ];
      if (
        fields.some(
          (f) =>
            !Array.isArray(f) ||
            Array.from(f).some((v) => typeof v !== 'string' || !v.trim()),
        )
      )
        return undefined;
      const copy = fields.map((f) => Object.freeze([...f]));
      const informationType = input.informationType;
      for (const field of new Set(copy.flat()))
        if (
          (await this.classifications.classify(informationType, field)) !==
          'Public'
        )
          return undefined;
      const plan: PublicQueryPlan = Object.freeze({
        informationType,
        select: copy[0],
        filterFields: copy[1],
        sortFields: copy[2],
        aggregateFields: copy[3],
        records: Object.freeze({ classification: 'Public', retired: false }),
      });
      approvedPlans.add(plan);
      return plan;
    } catch {
      return undefined;
    }
  }
  async query<T>(
    input: PublicQuery,
    execute: (plan: PublicQueryPlan) => Promise<T>,
  ): Promise<T | undefined> {
    const plan = await this.prepare(input);
    return plan ? execute(plan) : undefined;
  }
}
export class UnclassifiedFields implements ClassificationRegistry {
  async classify(): Promise<FieldClassification> {
    return 'Unknown';
  }
}
