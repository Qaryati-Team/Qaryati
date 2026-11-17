import {
  optionalNonBlank,
  requireNonBlank,
  requireRecord,
  SourceDomainError,
} from './domain-validation';

export enum SourceOriginType {
  Publication = 'publication',
  Archive = 'archive',
  OralTestimony = 'oral_testimony',
  OfficialRecord = 'official_record',
  Other = 'other',
}

export interface CreateSourceDescriptor {
  readonly originType: SourceOriginType;
  readonly originContext: string;
  readonly title?: string;
}

/** Description only: shape validity does not establish adequate or lawful origin. */
export class SourceDescriptor {
  readonly originType: SourceOriginType;
  readonly originContext: string;
  readonly title: string | undefined;

  private constructor(input: CreateSourceDescriptor) {
    if (!Object.values(SourceOriginType).includes(input.originType)) {
      throw new SourceDomainError('Source origin type is unsupported.');
    }
    this.originType = input.originType;
    this.originContext = requireNonBlank(input.originContext, 'Origin context');
    this.title = optionalNonBlank(input.title, 'Source title');
    Object.freeze(this);
  }

  static create(input: CreateSourceDescriptor): SourceDescriptor {
    requireRecord(
      input,
      ['originType', 'originContext', 'title'],
      'Source descriptor',
    );
    return new SourceDescriptor(input);
  }
}
