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
- Build pages beneath `AppShell` and use semantic Tailwind utilities such as `bg-canvas`, `bg-surface`, `bg-raised`, `text-ink`, `text-muted`, and `border-line` from `styles/theme.css`. Use `bg-accent text-accent-ink` together for solid actions. `text-earth` and `bg-earth-surface` are the readable restriction colors, and `terracotta` is the brand accent for borders or decoration. Shared radii, spacing, and focus styles follow the same tokens in both themes.

## Identity and data

`features/auth/authentication.ts` defines a UI integration port. The current adapter reports unavailable because F04 credential provisioning and a public session-issuance contract are pending. The account identifier is opaque and the password control previews a credential form. Validation is local and the submit control is disabled. The preview sends zero requests and stores zero credentials or sessions.

`features/workspace/workspace-access.ts` defaults to unavailable. The rendered tools require access and the recent activity is visibly labeled synthetic. A future integration can supply an authorized view only from a verified session and backend access decisions. Map each allowed destination to a registered local route from the owning feature and expose only the backend-authorized scope and activity. Handle direct navigation and every protected request with backend authorization. The UI projection carries display data and has no enforcement authority.

## Theme behavior

Light is the initial theme. The global appearance button and its mobile drawer counterpart share one preference under `qaryati.theme`. A small script in `index.html` restores the saved value and sets the document background, color scheme, and browser theme color before the React entry point loads. Keep the canvas values in `index.html` synchronized with the light and dark values in `styles/theme.css`. When browser storage is blocked, the switch still updates the current page and reloads start with Light. Appearance is independent of session or authorization state.

## Visual reference

The supplied `stitch_qaryati_palestinian_heritage_platform.zip` is the source for Palestinian Heritage Modern. The English LTR design specification defines Plus Jakarta Sans headings, Inter body type, warm sand and warm white surfaces, olive and sage actions, terracotta accents, an 8px spacing rhythm, and 8–12px rounding. Dark mode adapts those semantic roles with the same component structure.

- **Home** follows the desktop reference and mobile Home for the sandbox banner, editorial heading, and stacked mobile content. Public discovery, search, maps, and residence data belong to Member 2. The shared Home uses the implemented portal links and a labeled illustrative landscape.
- **Sign In** follows SCREEN_4’s centered split card, patterned olive heritage panel, academic label, inset feature card, and stacked form. The left panel becomes a compact top section on phones. The form uses an opaque account identifier and shows the current unavailable state. The handoff’s specimen credentials, account recovery links, and operational status are excluded.
- **Workspace** follows the left rail, inset welcome panel, quick-action cards, and alternating warm surfaces of the workspace reference. This preview uses a generic heading, three locked cards, and labeled sample activity. Account, records, metrics, review queues, and maps require their respective feature and access work. The rail stacks above content on mobile.
- **Shared feedback** uses the same surfaces, typography, and controls for loading, 404, restricted, unavailable, and generic error states. The archive supplies no exact utility page frames.

`src/assets/terraced-hills.webp` is an original fictional landscape created with built-in ImageGen for the home screen. Prompt used:

> Create a single original landscape illustration used as editorial cover art for Qaryati, a Palestinian village heritage archive website. Wide landscape format (~3:2). Realistic, fine grain archival film aesthetic, warm yet restrained, an imagined historic Palestinian hill village with contiguous traditional weathered limestone houses, flat and vaulted roofs, small arched entrances in the middle ground, surrounded by terraces and old olive trees. An olive branch and low dry-stone wall loosely frame the foreground. Rolling cultivated hills and soft hazy clouds beyond. Late afternoon amber light, sand limestone and deep grey olive, low saturation natural tones, rich shadow detail. Focus on the village at center-right; keep the lower left and bottom a little darker and simpler for eventual UI overlay. Natural, quietly compelling atmosphere. Fictional composite landscape, no identifiable actual village or landmark, no people, flags, cars, signage, captions, lettering, frames, borders, or watermarks. Full bleed, high quality editorial photograph appearance.
