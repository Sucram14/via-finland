# Verification

Checked locally on 24 December 2026 using Node 24, Next.js 16.5, Vite 8.4 and isolated Chrome. Live activation was verified on 25 December 2026.

| Check | Result |
|---|---|
| Domain and API tests, including exact-origin CORS | 94 passed |
| Next.js production build | Passed, including route/type generation |
| Pages production build | Passed |
| Pages browser flows at 1440 × 1000 and 390 × 844 | 37 passed; one desktop skip of the phone-only map test |
| TypeScript strict check | Passed; CI repeats it |
| Lint | Passed after excluding generated assets; CI repeats it |

Worker endpoint tests: 8 passed, covering full address forwarding, recorded routing, validation, missing-key behavior, exact-origin CORS and rate limits. After activation, the deployed health endpoint returned 200 with the expected GitHub origin, `configured:true` and `mode:live`. The key is a secret runtime setting; it is absent from tracked source and deployment bundles.

Browser flows cover full street address selection, coordinate submission, shared address reloads, missing-key errors without sample fallback, suggestions and swapping, sample searches, arrival time, mode/accessibility preferences, route details, calendar download, saved-item persistence/removal, shared endpoint reloads, station departures, multi-stop planning, language persistence, backend errors, empty provider results, mobile map controls, offline reloads and automated accessibility structure. Color contrast was excluded from the automated axe check; this is not a full accessibility audit. Map calls are deliberately blocked in these deterministic tests, so captures show the fallback map.

Real Digitransit requests were tested on 25 December 2026 at approximately 15:23–15:27 Europe/Helsinki. Six street-address searches returned exact street-number matches: Mannerheimintie 1, Helsinki; Piispansilta 9, Espoo; Hämeenkatu 1, Tampere; Eerikinkatu 11, Turku; Torikatu 18, Oulu; and Joulumaantie 1, Rovaniemi. All returned HTTP 200.

Address-to-address routing returned 6 Helsinki–Espoo journeys from HSL, 4 Tampere–Turku journeys from Finland data, and 2 Oulu–Rovaniemi journeys from Finland data. Responses included walking links, M1 metro, VR and long-distance bus alternatives. Nearby Helsinki departures returned 24 results, including realtime tram estimates. No routing issues were reported in these requests.

The public Chrome app was checked with the Helsinki and Espoo addresses: geocoded suggestions, endpoint selection, real result cards, map route geometry, and detailed walking/metro instructions with realtime status all worked. The activation notice disappeared after reload. Results are point-in-time checks; service coverage follows published operator feeds and does not guarantee every Finnish service.

Historical live accuracy/performance reports and the non-`pages-` screenshots belong to the example project and are not new validation results. Docker execution, payments, international routing, provider quotas and live ticket inventory have not been verified.

New screenshots are in `docs/screens/pages-*`. The Pages workflow repeats the automated checks on GitHub. Deployment status and the live URL must be checked separately after publishing.
