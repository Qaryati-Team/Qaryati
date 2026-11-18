import { BookOpen, LockKeyhole } from 'lucide-react';
import type { CitationPresentation } from './presentation';
import { isCitationPresentation } from './presentation';

const messages = {
  unknown: [
    'Source unknown',
    'The origin is not identified in this presentation.',
  ],
  missing: [
    'Citation not provided',
    'No permitted citation reference is available.',
  ],
  restricted: [
    'Source details restricted',
    'Source identity and metadata are not displayed.',
  ],
  unavailable: [
    'Source unavailable',
    'Attribution cannot be displayed right now.',
  ],
} as const;

/** Accepts only an allowlisted presentation, never a raw source/evidence row. */
export function SourceCitation({
  citation,
}: {
  citation: CitationPresentation;
}) {
  const safe = isCitationPresentation(citation);
  if (!safe || citation.state !== 'attributed') {
    const [title, description] =
      messages[safe ? (citation.state as keyof typeof messages) : 'restricted'];
    return (
      <div className="flex min-w-0 gap-3 rounded-control border border-line bg-raised p-4 text-sm">
        <LockKeyhole
          className="mt-0.5 shrink-0 text-muted"
          size={17}
          aria-hidden="true"
        />
        <div className="min-w-0 wrap-anywhere">
          <p className="font-semibold">{title}</p>
          <p className="mt-1 leading-relaxed text-muted">{description}</p>
        </div>
      </div>
    );
  }
  return (
    <div className="flex min-w-0 gap-3 rounded-control border border-line bg-raised p-4 text-sm">
      <BookOpen
        className="mt-0.5 shrink-0 text-accent"
        size={17}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1 wrap-anywhere">
        <p className="font-semibold text-accent">
          <cite className="not-italic">
            {citation.title ?? 'Attribution available'}
          </cite>
        </p>
        <dl className="mt-2 grid gap-2 leading-relaxed">
          {citation.reference && (
            <div>
              <dt className="text-meta text-muted">Citation reference</dt>
              <dd>{citation.reference}</dd>
            </div>
          )}
          {citation.locator && (
            <div>
              <dt className="text-meta text-muted">Locator</dt>
              <dd>{citation.locator}</dd>
            </div>
          )}
        </dl>
        {citation.metadata === 'restricted' && (
          <p className="mt-3 flex items-start gap-2 text-meta text-earth">
            <LockKeyhole
              className="mt-0.5 shrink-0"
              size={14}
              aria-hidden="true"
            />
            Additional source metadata is restricted.
          </p>
        )}
      </div>
    </div>
  );
}
