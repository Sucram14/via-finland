# VIA Finland live backend

Cloudflare Worker service for the VIA GitHub Pages app. It uses the same validated Digitransit provider and Finnish time/fare/route domain code as the full Next.js application. No sample transport data is served by this backend.

`DIGITRANSIT_KEY` is a runtime secret, supplied through Sites environment settings. The owner must register and subscribe to the appropriate Digitransit Routing v2 and Geocoding APIs. `ALLOWED_ORIGINS` is an exact comma-separated origin allowlist (default `https://sucram14.github.io`). Keys are never placed in the manifest, static frontend, source repository, outbound URLs or logs.

Build with `npm ci && npm run build`. Run `npm test` for endpoint, validation, error, CORS and recorded-provider checks. The production artifact is `dist/server/index.js` plus `dist/.openai/hosting.json`.

Endpoints: `/api/health`, `/api/geocode`, `/api/plan`, `/api/departures`, `/api/reverse`, `/api/stops/:id`, `/api/bikes`, `/api/leg`, `/api/vehicles`. Health indicates whether the provider secret is configured; only a successful live search proves subscription access. Scheduled/estimated data and geographic coverage follow the provider. The default browser app supplies full street addresses to geocoding.

`vendor/` retains the source-provided VIA provider/domain implementation. Only its environment and logging modules are adapted to the Worker runtime. It retains the original UNLICENSED status. Requests are bounded, errors structured, origins explicit, and the per-isolate limiter stores transient salted IP hashes rather than addresses or queries. A distributed limiter is a separate scaling improvement; CORS is not authentication.
