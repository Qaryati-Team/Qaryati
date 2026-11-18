import { useId } from 'react';
import { BookOpen } from 'lucide-react';
import { Eyebrow, IconTile, Notice } from '../../components/ui';
import { LoadingState } from '../../components/LoadingState';
import { HistoryCard } from './HistoryCard';
import type { HistoryPresentation } from './presentation';
import { isHistoryPresentation } from './presentation';

export type HistorySectionState =
  | { readonly status: 'ready'; readonly items: readonly HistoryPresentation[] }
  | { readonly status: 'loading' | 'empty' | 'restricted' | 'unavailable' };

/** Embeddable section. No route, fetch, session, publication or write workflow. */
export function HistoryHeritageSection({
  state,
  demonstration = false,
}: {
  state: HistorySectionState;
  demonstration?: boolean;
}) {
  const headingId = useId();
  let content;
  if (state.status === 'loading')
    content = <LoadingState label="Loading history and heritage" />;
  else if (state.status === 'unavailable')
    content = (
      <Notice tone="error" title="History unavailable">
        Historical accounts cannot be displayed right now. Please try again
        later.
      </Notice>
    );
  else if (
    state.status === 'restricted' ||
    (state.status === 'ready' &&
      (!Array.isArray(state.items) ||
        !state.items.every(isHistoryPresentation)))
  )
    content = (
      <Notice tone="restricted" title="History restricted">
        No permitted historical presentation is available. Protected records and
        relationships are not displayed.
      </Notice>
    );
  else if (
    state.status === 'empty' ||
    (state.status === 'ready' && state.items.length === 0)
  )
    content = (
      <div role="status">
        <Notice title="No history to display">
          No permitted historical accounts are available in this view. This does
          not establish that no history exists.
        </Notice>
      </div>
    );
  else if (state.status === 'ready')
    content = (
      <ul
        className="grid items-stretch gap-5 lg:grid-cols-2"
        aria-label="Historical accounts"
      >
        {state.items.map((item, index) => (
          <li key={index} className="min-w-0">
            <HistoryCard item={item} />
          </li>
        ))}
      </ul>
    );
  return (
    <section
      aria-labelledby={headingId}
      lang="en"
      dir="ltr"
      className="grid min-w-0 gap-6"
    >
      <header className="flex items-start gap-4">
        <IconTile>
          <BookOpen size={21} />
        </IconTile>
        <div className="min-w-0">
          <Eyebrow>Memory &amp; place</Eyebrow>
          <h2 id={headingId} className="section-title mt-2 text-accent">
            History &amp; Heritage
          </h2>
          <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted">
            Read historical accounts alongside their uncertainty and permitted
            attribution. Evidence and interpretation may remain unresolved.
          </p>
        </div>
      </header>
      {demonstration && (
        <Notice title="Synthetic demonstration">
          Fictional examples for interface review only. No real village facts,
          historical claims or publication approvals.
        </Notice>
      )}
      {content}
    </section>
  );
}
