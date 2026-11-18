# History & Sources — Member 3, Slice 1

`HistoryHeritageSection` is an English LTR section intended for future composition inside Member 2's Village Details page. `HistoryCard` and `SourceCitation` can also be embedded independently. This slice adds no route, shell changes, API calls, forms, authentication or writes.

Pass a `HistorySectionState` (`loading`, `empty`, `unavailable`, `restricted`, or `ready` with items). Supply `demonstration` when showing the synthetic fixtures. The section uses the existing Card, Notice, IconTile, LoadingState and semantic theme tokens; it supports light/dark themes and stacked mobile/tablet cards with two columns on wide screens.

## Presentation boundary

Use `createHistoryPresentation` and `createCitationPresentation` with an explicit allowlisted presentation, never a raw backend/domain record. These factories validate fields, reject unknown keys/accessors, snapshot strings and freeze output. Components recognize factory-created DTOs and conceal unrecognized records. Heading and attributed-source text require an explicit `visibility: 'permitted'` projection; summary and origin each require their own permitted text. Missing summary stays undisclosed; no revision is invented. Restricted source variants accept no details. Locators/references are inert text, not links to proposed routes or external materials.

This is a **PROPOSED local UI contract**, not an approved API DTO, public field allowlist or enforcement boundary. Client-side `visibility` is not authorization. A future trusted server/adapter must establish actual record, field, relationship, lifecycle and rights eligibility before sending any data to the browser. Unknown classification is not public. Do not pass hidden details to these components or infer evidence adequacy, verification or publication permission from a rendered card. No verified state is offered in this slice.

`synthetic-fixtures.ts` contains only invented interface specimens. Its display selections grant no real rights or classification. The production application does not import these fixtures or register a public catalog route.

## Independent review and testing

The Playwright harness lives under `test/fixtures/history-sources.html`, served by the development test server only and excluded from Vite's production entry. It is not an application route or Village Details page. Run `npm.cmd test -- history-sources.spec.ts --workers=2` from `frontend`. Tests cover cards, attribution, uncertainty, missing/restricted states, rejected raw records, responsive wrapping and automated accessibility in both themes. Screenshots are test artifacts, not pixel-perfect Figma comparisons.

Future integration depends on Member 2's page composition and Member 1's trusted public projection/disclosure contracts. Source rights, field classifications, revision/evidence mappings and verification integration remain unresolved where not explicitly accepted. This slice makes no real historical assertions and does not settle those decisions.
