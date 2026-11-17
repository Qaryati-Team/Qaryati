import {
  optionalNonBlank,
  requireNonBlank,
  requirePositiveVersion,
  requireRecord,
  SourceDomainError,
} from './domain-validation';
import { SourceId } from './source-id';

/** Local proposed reference shape, not a contract accepted by content owners. */
export interface CitationTarget {
  readonly kind: 'population-observation' | 'knowledge-claim';
  readonly subjectId: string;
  readonly meaningRevision: number;
}

export interface CreateCitation {
  readonly sourceId: SourceId;
  readonly target: CitationTarget;
  readonly locator?: string;
  readonly usageContext?: string;
}

const citations = new WeakSet<object>();

/** One source use on one exact meaning revision, without admission or lookup. */
export class Citation {
  readonly sourceId: SourceId;
  readonly target: Readonly<CitationTarget>;
  readonly locator: string | undefined;
  readonly usageContext: string | undefined;

  private constructor(input: CreateCitation) {
    // Capture once: Proxy reads may return different values on subsequent access.
    const { sourceId, target, locator, usageContext } = input;
    if (!SourceId.isFactoryCreated(sourceId)) {
      throw new SourceDomainError(
        'Citation requires a factory-created SourceId.',
      );
    }
    requireRecord(
      target,
      ['kind', 'subjectId', 'meaningRevision'],
      'Citation target',
    );
    const { kind, subjectId, meaningRevision } = target;
    if (kind !== 'population-observation' && kind !== 'knowledge-claim') {
      throw new SourceDomainError('Citation target kind is unsupported.');
    }
    this.sourceId = sourceId;
    this.target = Object.freeze({
      kind,
      subjectId: requireNonBlank(subjectId, 'Citation subject ID'),
      meaningRevision: requirePositiveVersion(
        meaningRevision,
        'Meaning revision',
      ),
    });
    this.locator = optionalNonBlank(locator, 'Citation locator');
    this.usageContext = optionalNonBlank(usageContext, 'Citation use context');
    Object.freeze(this);
  }

  static create(input: CreateCitation): Citation {
    requireRecord(
      input,
      ['sourceId', 'target', 'locator', 'usageContext'],
      'Citation',
    );
    const citation = new Citation(input);
    citations.add(citation);
    return citation;
  }

  static isFactoryCreated(value: unknown): value is Citation {
    return typeof value === 'object' && value !== null && citations.has(value);
  }
}
