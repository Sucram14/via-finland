# Verification

Checked locally on 24 December 2026 using Node 24, Next.js 16.5, Vite 8.4 and isolated Chrome.

| Check | Result |
|---|---|
| Domain and API tests, including exact-origin CORS | 94 passed |
| Next.js production build | Passed, including route/type generation |
| Pages production build | Passed |
| Pages browser flows at 1440 × 1000 and 390 × 844 | 37 passed; one desktop skip of the phone-only map test |
| TypeScript strict check | Passed; CI repeats it |
| Lint | Passed after excluding generated assets; CI repeats it |

Worker endpoint tests: 8 passed, covering full address forwarding, recorded routing, validation, missing-key behavior, exact-origin CORS and rate limits. The deployed health endpoint returns 200 with the expected GitHub origin and `configured:false`; no owner key is configured yet.

Browser flows cover full street address selection, coordinate submission, shared address reloads, missing-key errors without sample fallback, suggestions and swapping, sample searches, arrival time, mode/accessibility preferences, route details, calendar download, saved-item persistence/removal, shared endpoint reloads, station departures, multi-stop planning, language persistence, backend errors, empty provider results, mobile map controls, offline reloads and automated accessibility structure. Color contrast was excluded from the automated axe check; this is not a full accessibility audit. Map calls are deliberately blocked in these deterministic tests, so captures show the fallback map.

Real Digitransit API requests have not been tested with the owner’s key; none was supplied. Historical live accuracy/performance reports and the non-`pages-` screenshots belong to the example project and are not new validation results. Docker execution, payments, international routing, provider quotas and live ticket inventory have not been verified.

New screenshots are in `docs/screens/pages-*`. The Pages workflow repeats the automated checks on GitHub. Deployment status and the live URL must be checked separately after publishing.
