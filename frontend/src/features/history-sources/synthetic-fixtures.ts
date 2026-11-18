import {
  createCitationPresentation,
  createHistoryPresentation,
} from './presentation';

/** Fictional UI specimens ONLY. Permitted here means selected synthetic display
 * text, never a real classification, source-rights or publication decision.
 * Not loaded by the application router; no backend/API calls.
 */
export const syntheticHistory = Object.freeze([
  createHistoryPresentation({
    visibility: 'permitted',
    heading: 'An imagined gathering place',
    summary: {
      visibility: 'permitted',
      text: 'This fictional account describes how a shared courtyard might be remembered in a demonstration archive. Its details are illustrative, not a record of a real place.',
    },
    origin: {
      visibility: 'permitted',
      text: 'Invented archive note for UI testing only.',
    },
    uncertainty: 'uncertain',
    evidence: 'unreviewed',
    revision: 2,
    citations: [
      createCitationPresentation({
        state: 'attributed',
        visibility: 'permitted',
        title: 'Fictional community notebook',
        reference: 'DEMO-NOTE-01',
        locator: 'Illustrative leaf A',
        metadata: 'restricted',
      }),
    ],
  }),
  createHistoryPresentation({
    visibility: 'permitted',
    heading: 'A memory with an unknown origin',
    summary: {
      visibility: 'permitted',
      text: 'A second invented account demonstrates how an unresolved origin is shown without filling the gap with an assumed source or date.',
    },
    uncertainty: 'not-assessed',
    evidence: 'unresolved',
    citations: [createCitationPresentation({ state: 'unknown' })],
  }),
  createHistoryPresentation({
    visibility: 'permitted',
    heading: 'Different versions of a story',
    summary: {
      visibility: 'permitted',
      text: 'These fictional versions remain in tension. This interface does not choose a winning account or present a conclusion as verified history.',
    },
    uncertainty: 'disputed',
    evidence: 'conflicting',
    citations: [
      createCitationPresentation({ state: 'restricted' }),
      createCitationPresentation({ state: 'missing' }),
    ],
  }),
]);
