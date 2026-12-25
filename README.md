# VIA ↗

### One way to get there.

A connected public transport app for Finland, designed to grow country by country. Search local and long-distance journeys across buses, trains, trams, metro and ferries in one place.

**[Open the GitHub Pages app](https://sucram14.github.io/via-finland/)** · [Deployment guide](docs/DEPLOYMENT.md) · [Roadmap](docs/ROADMAP.md) · [Architecture](docs/ARCHITECTURE.md)

![VIA desktop preview](docs/screens/pages-home-1440.png)

## Applications and service

| Application | Location | Purpose |
|---|---|---|
| GitHub Pages app | `web/` | Address-based journey planner connected to the Finland backend |
| Deployed transport API | `backend/` | Worker service for geocoding, routing and transport data; server secret required |
| Full live app and API | `src/` | Next.js app with Digitransit routing, geocoding, departures, stop details, alerts, bikes and supported live vehicle feeds |

The Pages app defaults to the deployed [Finland backend](https://via-finland-api-sucram14.agreeablepartridge16.chatgpt.site). **Activation still requires the owner’s Digitransit key.** Until configured, searches show an explicit setup error. Live API failures never fall back to example journeys. GitHub Pages serves the frontend; the separate Worker runs the API. Explicit `?preview=1` enables labelled examples for development.

## Included

- Journey planner with place suggestions, swap, depart-at and arrive-by controls.
- Train, bus, tram, metro and ferry filters; accessibility, walking and transfer preferences.
- MapLibre map, route details, operator ticket links, source labels and unknown-fare handling.
- Departures and provider disruption alerts when a live backend is connected.
- Saved journeys on the device, shareable address searches with coordinates and calendar export.
- Multi-stop trip builder, with each leg planned independently.
- Finnish, Swedish and English core controls; the full Next.js application has broader translations.
- Mobile layouts, keyboard suggestions, semantic forms, focus states and reduced-motion support.
- Installable manifest and offline caching of the static shell and previously loaded assets. Live API responses are never cached by the Pages service worker.
- Strict TypeScript, unit/API/browser tests, CI and an automatic Pages publishing workflow.
- A transport-provider interface for additional countries, plus launch and expansion documentation.

## Quick start

Use Node.js **24 LTS** and npm.

```bash
git clone https://github.com/Sucram14/via-finland.git
cd via-finland
npm ci
npm run pages:dev
```

Open the address printed by Vite. Live search accepts a street, number and city, for example **Mannerheimintie 1, Helsinki**. Select a geocoded suggestion for both endpoints. For offline UI development, append `?preview=1`; examples are limited to the corridors in `web/data.ts`.

```bash
npm run pages:build     # static output: dist-pages/
npm run pages:preview   # inspect the production build locally
```

## Running live routing

The deployed Worker source, endpoint tests and build instructions are in [`backend/`](backend/README.md). Its runtime secret is configured through the hosting environment, independently from GitHub Pages. `/api/health` reports whether activation is pending. A successful live request is needed to verify the key and subscription.

For the alternative full Next.js application:

1. Register with [Digitransit](https://portal-api.digitransit.fi/) and obtain the appropriate API subscription key.
2. Copy `.env.example` to `.env.local` and set `DIGITRANSIT_KEY`.
3. Keep the key **server-side**. Never prefix it with `NEXT_PUBLIC_` or `VITE_`, paste it in the Pages settings, or commit `.env.local`.
4. Run `npm run dev`, then open `http://localhost:3000` for the full live app.
5. To connect Pages to a deployed backend, set `ALLOWED_ORIGINS=https://sucram14.github.io` on the server. In Pages → Settings, enter the server’s HTTPS URL. No repository path belongs in the allowed origin.

```bash
npm run build
npm start
```

The server can run on a Next.js-compatible host or with the included Dockerfile. See [DEPLOYMENT.md](docs/DEPLOYMENT.md). Digitransit account registration and API subscriptions remain the owner’s responsibility.

## Deploying GitHub Pages

The workflow [pages.yml](.github/workflows/pages.yml) checks types, lints, runs the test suites, builds the static app and publishes `dist-pages/`. Enable **Settings → Pages → Source → GitHub Actions**, then push to `main` or run the workflow manually. Relative asset URLs and hash navigation support repository subpaths and page reloads.

## Validation

```bash
npm run check            # types, lint, domain/API tests, Next.js build
npm run pages:build
npx playwright install chromium
CI=true npm run pages:test
npm run test:live        # optional, requires .env.local and a real key
```

On Windows PowerShell, use `$env:CI='true'; npm run pages:test`. Local browser tests use the installed Chrome unless `CI` is set; CI installs isolated Chromium. Tests run at 1440 px and 390 px. External map calls are blocked in automated flow tests; real map loading is a separate manual check. The inherited `npm run e2e` suite tests the full live app separately.

See [verification notes](docs/VERIFICATION.md) for results and unverified integrations. New screenshots use the `pages-` prefix; other images and baseline metrics came from the provided example.

## Coverage and limitations

Actual coverage follows available operator feeds, not every bus in Finland. Realtime, accessible boarding and fares depend on the source. VIA does not sell a universal ticket. International coverage, accounts, cross-device sync and payments are roadmap work. A live API failure is never hidden with sample results.

## Project layout

```text
web/                    GitHub Pages React app and browser tests
backend/                Deployed Worker API source and endpoint tests
src/app/                Full Next.js UI and API routes
src/providers/          TransitProvider interface and data adapters
src/domain/             Shared times, fares, ranking, alerts, sharing
src/server/             Validation, rate limits, CORS, caching and logging
src/i18n/               Full-app translations
tests/                  Unit, API, fixture, live and original E2E tests
public/                 Full-app icons and service worker
docs/                   Architecture, APIs, launch plan and screenshots
.github/workflows/      CI and Pages deployment
```

## Data and provenance

Based on the VIA example folder supplied for this project. The Next.js app, domain code, provider adapters and original tests are retained and extended. The Pages app and deployment documentation are new. Historical example briefs are archived under `docs/reference/`; they are reference documents, not current project instructions.

Routing integration: [Digitransit](https://digitransit.fi/en/developers/) and its upstream operators. Map: [OpenFreeMap](https://openfreemap.org/), © OpenMapTiles, © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Fonts: Hanken Grotesk and Bodoni Moda under included SIL Open Font Licences. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

The supplied project declares `UNLICENSED`; this derivative retains that status rather than inventing a licence for supplied code. VIA is independent of HSL and transport operators.
