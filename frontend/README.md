# Qaryati frontend

The English, left-to-right React application provides the shared shell, sign-in concept, contributor workspace, and page feedback for Issue #31. It is an independent Vite package alongside the NestJS application. Use the repository's Node 24 and npm 11 versions.

```sh
cd frontend
npm ci
npm run dev
```

Run `npm run typecheck`, `npm run build`, `npm run lint`, and `npm run format:check` from this directory. For browser tests, run `npx playwright install chromium` and `npm test`. An existing Chromium or Chrome binary can be selected through `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. The host serving the built SPA must serve `index.html` for client-side routes. The NestJS API is a separate service.

## Team integration

- **Member 2 (#32)** owns the home experience and public village routes. Replace `pages/HomePage.tsx` and register directory and detail routes beneath `AppShell` in `app/router.tsx`.
- **Member 3 (#33)** supplies History & Sources sections for village details and, when approved, contributor forms. **Member 4 (#34)** supplies the scoped verification screens. Compose `WorkspaceLayout` inside guarded routes for both sets of contributor screens. Resolve identity and exact operation, information type, and target scope on the backend before loading protected data or rendering those routes.
- Use `components/ui.tsx`, `TextField`, and `LoadingState` for controls, surfaces, breadcrumbs, inline feedback, and skeletons. The nested router boundary maps route errors for 401/403, 404, and 503 to shared status screens. Direct UI paths for these screens are `/forbidden`, `/not-found`, and `/unavailable`.
- `styles/theme.css` provides Tailwind tokens for canvas and raised surfaces, sand text, olive interactive elements, terracotta restrictions, layout gutters, spacing, type, radii, focus indicators, and elevation. Use the semantic tokens and primitives for new pages.

## Identity and data

`features/auth/authentication.ts` defines a UI integration port. The current adapter reports unavailable because F04 credential provisioning and a public session-issuance contract are pending. The account identifier is opaque and the password control previews a credential form. Validation is local and the submit control is disabled. The preview sends zero requests and stores zero credentials or sessions.

`features/workspace/workspace-access.ts` defaults to unavailable. The rendered tools require access and the recent activity is visibly labeled synthetic. A future integration can supply an authorized view only from a verified session and backend access decisions. Map each allowed destination to a registered local route from the owning feature and expose only the backend-authorized scope and activity. Handle direct navigation and every protected request with backend authorization. The UI projection carries display data and has no enforcement authority.

## Visual reference

The [supplied Figma node 45:2](https://www.figma.com/design/29Ibi4uHEhtG2PdoAZeUUv/Real-Estate-Business-Website-UI-Template---Dark-Theme-%7C-Produce-UI--Community-?node-id=45-2) was inaccessible. The [creator’s public preview](https://dribbble.com/shots/23312795-About-Page-Design-of-Real-Estate-Website) provided the centered navigation, charcoal surfaces, split hero, and outlined card grid used as visual cues. This implementation infers the sign-in, workspace, and utility screens and their responsive layouts. Qaryati uses an olive, sand, and terracotta palette, DM Sans for interface text, and Instrument Serif for display type. Typography and palette are adaptations. The template’s graphics, copy, and brand are excluded.

`src/assets/terraced-hills.webp` is an original fictional landscape created with built-in ImageGen for the home and sign-in screens. Prompt used:

> Create a single original landscape illustration used as editorial cover art for Qaryati, a Palestinian village heritage archive website. Wide landscape format (~3:2). Realistic, fine grain archival film aesthetic, warm yet restrained, an imagined historic Palestinian hill village with contiguous traditional weathered limestone houses, flat and vaulted roofs, small arched entrances in the middle ground, surrounded by terraces and old olive trees. An olive branch and low dry-stone wall loosely frame the foreground. Rolling cultivated hills and soft hazy clouds beyond. Late afternoon amber light, sand limestone and deep grey olive, low saturation natural tones, rich shadow detail. Focus on the village at center-right; keep the lower left and bottom a little darker and simpler for eventual UI overlay. Natural, quietly compelling atmosphere. Fictional composite landscape, no identifiable actual village or landmark, no people, flags, cars, signage, captions, lettering, frames, borders, or watermarks. Full bleed, high quality editorial photograph appearance.
