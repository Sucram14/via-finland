# Verification

Checked locally on 24 December 2026 using Node 24, Next.js 16.5, Vite 8.4 and isolated Chrome.

| Check | Result |
|---|---|
| Domain and API tests, including exact-origin CORS | 94 passed |
| Next.js production build | Passed, including route/type generation |
| Pages production build | Passed |
| Pages browser flows at 1440 × 1000 and 390 × 844 | 27 passed across flow and offline runs, one desktop-only skip of the phone map test |
| TypeScript strict check | Passed; CI repeats it |
| Lint | Passed after excluding generated assets; CI repeats it |

Browser flows cover suggestions and swapping, sample searches, arrival time, mode/accessibility preferences, route details, calendar download, saved-item persistence/removal, shared endpoint reloads, station departures, multi-stop planning, language persistence, backend errors, empty provider results, mobile map controls, offline reloads and automated accessibility structure. Color contrast was excluded from the automated axe check; this is not a full accessibility audit. Map calls are deliberately blocked in these deterministic tests, so captures show the fallback map.

Real Digitransit API requests have not been tested with the owner’s key; none was supplied. Historical live accuracy/performance reports and the non-`pages-` screenshots belong to the example project and are not new validation results. Docker execution, payments, international routing, provider quotas and live ticket inventory have not been verified.

New screenshots are in `docs/screens/pages-*`. The Pages workflow repeats the automated checks on GitHub. Deployment status and the live URL must be checked separately after publishing.
