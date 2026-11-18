// Development/test harness, never imported by the production router.
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/plus-jakarta-sans/index.css';
import { createRoot } from 'react-dom/client';
import '../../src/styles/theme.css';
import { Container } from '../../src/components/ui';
import { HistoryHeritageSection } from '../../src/features/history-sources/HistoryHeritageSection';
import type { HistorySectionState } from '../../src/features/history-sources/HistoryHeritageSection';
import { SourceCitation } from '../../src/features/history-sources/SourceCitation';
import {
  createCitationPresentation,
  createHistoryPresentation,
} from '../../src/features/history-sources/presentation';
import type {
  HistoryPresentation,
  CitationPresentation,
} from '../../src/features/history-sources/presentation';
import { syntheticHistory } from '../../src/features/history-sources/synthetic-fixtures';

const query = new URLSearchParams(location.search);
document.documentElement.dataset.theme =
  query.get('theme') === 'dark' ? 'dark' : 'light';
let state: HistorySectionState = { status: 'ready', items: syntheticHistory };
const requested = query.get('state');
if (
  requested === 'empty' ||
  requested === 'loading' ||
  requested === 'restricted' ||
  requested === 'unavailable'
)
  state = { status: requested };
if (requested === 'ready-empty') state = { status: 'ready', items: [] };
if (requested === 'raw')
  state = {
    status: 'ready',
    items: [
      {
        heading: 'SECRET HEADING',
        summary: 'SECRET SUMMARY',
        privateContact: 'SECRET CONTACT',
        sourceId: 'SECRET SOURCE',
        villageLinks: ['SECRET VILLAGE'],
      } as unknown as HistoryPresentation,
    ],
  };
if (requested === 'withheld')
  state = {
    status: 'ready',
    items: [
      createHistoryPresentation({
        visibility: 'permitted',
        heading: 'Synthetic limited presentation',
        uncertainty: 'not-assessed',
        evidence: 'unresolved',
        citations: [],
      }),
    ],
  };
if (requested === 'long')
  state = {
    status: 'ready',
    items: [
      createHistoryPresentation({
        visibility: 'permitted',
        heading: 'SyntheticLongHeading'.repeat(15),
        summary: {
          visibility: 'permitted',
          text: 'SyntheticLongSummary'.repeat(30),
        },
        uncertainty: 'uncertain',
        evidence: 'unreviewed',
        citations: [
          createCitationPresentation({
            state: 'attributed',
            visibility: 'permitted',
            reference: 'DEMO'.repeat(80),
            locator: 'LEAF'.repeat(80),
          }),
        ],
      }),
    ],
  };

createRoot(document.getElementById('root')!).render(
  <main className="py-8 sm:py-12">
    <Container className="max-w-6xl">
      <p className="eyebrow">Component test fixture · Synthetic only</p>
      <h1 className="page-title mt-3 mb-10 text-accent">
        History &amp; Sources UI review
      </h1>
      <HistoryHeritageSection state={state} demonstration />
      {requested === 'raw' && (
        <div className="mt-6">
          <SourceCitation
            citation={
              {
                state: 'attributed',
                title: 'SECRET SOURCE',
                privateContact: 'SECRET CONTACT',
              } as unknown as CitationPresentation
            }
          />
        </div>
      )}
      {requested === 'source-unavailable' && (
        <div className="mt-6">
          <SourceCitation
            citation={createCitationPresentation({ state: 'unavailable' })}
          />
        </div>
      )}
    </Container>
  </main>,
);
