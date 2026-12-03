import {
  PopulationDomainError,
  requirePopulationNonBlank,
} from './population-domain-error';

export enum PopulationReferencePeriodState {
  Known = 'known',
  Unknown = 'unknown',
}

export enum PopulationReferencePeriodPrecision {
  Year = 'year',
  Month = 'month',
  Day = 'day',
}

export enum PopulationReferencePeriodQualifier {
  MidYear = 'mid-year',
}

/** Describes how a population value was produced, not its verification or disclosure rights. */
export enum PopulationValueKind {
  Observed = 'observed',
  Estimated = 'estimated',
  Projected = 'projected',
}

export interface KnownPopulationReferencePeriod {
  readonly value: string;
  readonly precision: PopulationReferencePeriodPrecision;
  readonly qualifier?: PopulationReferencePeriodQualifier;
}

const factoryCreatedReferencePeriods = new WeakSet<object>();

/** Known calendar precision or an explicit unknown reference period. */
export class PopulationReferencePeriod {
  private constructor(
    readonly state: PopulationReferencePeriodState,
    readonly value?: string,
    readonly precision?: PopulationReferencePeriodPrecision,
    readonly qualifier?: PopulationReferencePeriodQualifier,
  ) {
    Object.freeze(this);
  }

  static known(
    input: KnownPopulationReferencePeriod,
  ): PopulationReferencePeriod {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw invalidReferencePeriod();
    }

    const valueInput = input.value;
    const precision = input.precision;
    const qualifier = input.qualifier;
    const value = requirePopulationNonBlank(
      valueInput,
      'Population reference period',
    );
    if (!isValidPeriod(value, precision) || !isValidQualifier(qualifier, precision)) {
      throw invalidReferencePeriod();
    }

    return PopulationReferencePeriod.#create(
      PopulationReferencePeriodState.Known,
      value,
      precision,
      qualifier,
    );
  }

  static unknown(): PopulationReferencePeriod {
    return PopulationReferencePeriod.#create(
      PopulationReferencePeriodState.Unknown,
    );
  }

  static isFactoryCreated(value: unknown): value is PopulationReferencePeriod {
    return (
      typeof value === 'object' &&
      value !== null &&
      factoryCreatedReferencePeriods.has(value)
    );
  }

  get isKnown(): boolean {
    return this.state === PopulationReferencePeriodState.Known;
  }

  equals(other: PopulationReferencePeriod): boolean {
    return (
      this.state === other.state &&
      this.value === other.value &&
      this.precision === other.precision &&
      this.qualifier === other.qualifier
    );
  }

  static #create(
    state: PopulationReferencePeriodState,
    value?: string,
    precision?: PopulationReferencePeriodPrecision,
    qualifier?: PopulationReferencePeriodQualifier,
  ): PopulationReferencePeriod {
    const period = new PopulationReferencePeriod(
      state,
      value,
      precision,
      qualifier,
    );
    factoryCreatedReferencePeriods.add(period);
    return period;
  }
}

export enum PopulationSourceState {
  Traceable = 'traceable',
  Unknown = 'unknown',
}

export interface TraceablePopulationSource {
  readonly sourceReference: string;
  readonly citationContext: string;
}

const factoryCreatedSourceContexts = new WeakSet<object>();

/**
 * Evidence-honest source context. A traceable reference is an asserted input;
 * it does not imply verification, publication eligibility, or source rights.
 */
export class PopulationSourceContext {
  private constructor(
    readonly state: PopulationSourceState,
    readonly sourceReference?: string,
    readonly citationContext?: string,
  ) {
    Object.freeze(this);
  }

  static traceable(input: TraceablePopulationSource): PopulationSourceContext {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw invalidSourceContext();
    }

    const context = new PopulationSourceContext(
      PopulationSourceState.Traceable,
      requirePopulationNonBlank(
        input.sourceReference,
        'Population source reference',
      ),
      requirePopulationNonBlank(
        input.citationContext,
        'Population citation context',
      ),
    );
    factoryCreatedSourceContexts.add(context);
    return context;
  }

  static unknown(): PopulationSourceContext {
    const context = new PopulationSourceContext(PopulationSourceState.Unknown);
    factoryCreatedSourceContexts.add(context);
    return context;
  }

  static isFactoryCreated(value: unknown): value is PopulationSourceContext {
    return (
      typeof value === 'object' &&
      value !== null &&
      factoryCreatedSourceContexts.has(value)
    );
  }

  get isTraceable(): boolean {
    return this.state === PopulationSourceState.Traceable;
  }
}

function isValidPeriod(
  value: string,
  precision: PopulationReferencePeriodPrecision,
): boolean {
  switch (precision) {
    case PopulationReferencePeriodPrecision.Year:
      return /^\d{4}$/.test(value);
    case PopulationReferencePeriodPrecision.Month:
      return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
    case PopulationReferencePeriodPrecision.Day:
      return isValidCalendarDay(value);
    default:
      return false;
  }
}

function isValidQualifier(
  qualifier: PopulationReferencePeriodQualifier | undefined,
  precision: PopulationReferencePeriodPrecision,
): boolean {
  if (qualifier === undefined) return true;
  return (
    qualifier === PopulationReferencePeriodQualifier.MidYear &&
    precision === PopulationReferencePeriodPrecision.Year
  );
}

function isValidCalendarDay(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) return false;

  const daysInMonth = [
    31,
    isLeapYear(year) ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  return day <= daysInMonth[month - 1];
}

function isLeapYear(year: number): boolean {
  return year % 400 === 0 || (year % 4 === 0 && year % 100 !== 0);
}

function invalidReferencePeriod(): PopulationDomainError {
  return new PopulationDomainError(
    'Population reference period must match its supported precision.',
  );
}

function invalidSourceContext(): PopulationDomainError {
  return new PopulationDomainError(
    'Population source context requires valid traceable input.',
  );
}
