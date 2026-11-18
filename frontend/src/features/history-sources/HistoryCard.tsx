import { useId } from 'react';
import { Card, Notice } from '../../components/ui';
import type { HistoryPresentation } from './presentation';
import { isHistoryPresentation } from './presentation';
import { SourceCitation } from './SourceCitation';

const uncertainty = {
  uncertain: 'Historical uncertainty',
  disputed: 'Accounts differ',
  'not-assessed': 'Uncertainty not assessed',
};
const evidence = {
  unreviewed: 'Evidence not reviewed',
  unresolved: 'Evidence unresolved',
  conflicting: 'Competing evidence',
};

export function HistoryCard({ item }: { item: HistoryPresentation }) {
  const titleId = useId();
  if (!isHistoryPresentation(item))
    return (
      <Notice tone="restricted" title="History restricted">
        No permitted historical presentation is available.
      </Notice>
    );
  return (
    <article aria-labelledby={titleId} className="min-w-0 h-full">
      <Card className="flex h-full min-w-0 flex-col overflow-hidden border-t-2 border-t-terracotta/60">
        <div className="min-w-0 p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap gap-2 text-meta font-semibold">
            <span className="rounded-control bg-sage-surface px-2.5 py-1 text-accent">
              {uncertainty[item.uncertainty]}
            </span>
            <span className="rounded-control bg-earth-surface px-2.5 py-1 text-earth">
              {evidence[item.evidence]}
            </span>
          </div>
          <h3
            id={titleId}
            className="font-display text-xl leading-snug font-bold wrap-anywhere text-accent"
          >
            {item.heading}
          </h3>
          <p className="mt-3 leading-relaxed wrap-anywhere text-muted">
            {item.summary?.text ??
              'Summary not disclosed in this presentation.'}
          </p>
          {item.origin && (
            <p className="mt-4 text-sm leading-relaxed wrap-anywhere">
              <span className="font-semibold">Origin context: </span>
              {item.origin.text}
            </p>
          )}
          {item.revision !== undefined && (
            <p className="mt-4 text-meta text-muted">
              Meaning revision {item.revision}
            </p>
          )}
          <p className="mt-3 text-meta text-earth">
            This account is not presented as verified historical fact.
          </p>
        </div>
        <div className="mt-auto border-t border-line p-5 sm:p-6">
          <h4 className="mb-3 text-sm font-semibold text-accent">
            Sources &amp; citations
          </h4>
          {item.citations.length ? (
            <ul className="grid gap-3" aria-label="Citation references">
              {item.citations.map((citation, index) => (
                <li key={index} className="min-w-0">
                  <SourceCitation citation={citation} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">
              No permitted citation references are available.
            </p>
          )}
        </div>
      </Card>
    </article>
  );
}
