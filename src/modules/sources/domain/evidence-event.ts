import { Citation } from './citation';
import {
  requireNonBlank,
  requirePositiveVersion,
  requireRecord,
  SourceDomainError,
} from './domain-validation';

export interface CreateEvidenceEvent {
  readonly eventId: string;
  readonly citation: Citation;
  readonly evidenceVersion: number;
  readonly actorRef: string;
  readonly recordedAt: string;
  readonly reason: string;
}

/**
 * Immutable supplied evidence, not an append operation, audit or trust proof.
 * The caller must later supply trusted actor/time through application contracts.
 */
export class EvidenceEvent {
  readonly eventId: string;
  readonly citation: Citation;
  readonly evidenceVersion: number;
  readonly actorRef: string;
  readonly recordedAt: string;
  readonly reason: string;

  private constructor(input: CreateEvidenceEvent) {
    // Validate precisely the captured values that this event will retain.
    const { eventId, citation, evidenceVersion, actorRef, recordedAt, reason } =
      input;
    if (!Citation.isFactoryCreated(citation)) {
      throw new SourceDomainError(
        'Evidence event requires a factory-created Citation.',
      );
    }
    this.eventId = requireNonBlank(eventId, 'Evidence event ID');
    this.citation = citation;
    this.evidenceVersion = requirePositiveVersion(
      evidenceVersion,
      'Evidence version',
    );
    this.actorRef = requireNonBlank(actorRef, 'Evidence actor reference');
    const validatedTime = requireNonBlank(recordedAt, 'Evidence recorded time');
    const parsed = new Date(validatedTime);
    if (
      !Number.isFinite(parsed.getTime()) ||
      parsed.toISOString() !== validatedTime
    ) {
      throw new SourceDomainError(
        'Evidence recorded time must be a canonical UTC ISO timestamp.',
      );
    }
    this.recordedAt = validatedTime;
    this.reason = requireNonBlank(reason, 'Evidence reason');
    Object.freeze(this);
  }

  static create(input: CreateEvidenceEvent): EvidenceEvent {
    requireRecord(
      input,
      [
        'eventId',
        'citation',
        'evidenceVersion',
        'actorRef',
        'recordedAt',
        'reason',
      ],
      'Evidence event',
    );
    return new EvidenceEvent(input);
  }

  get meaningRevision(): number {
    return this.citation.target.meaningRevision;
  }
}
