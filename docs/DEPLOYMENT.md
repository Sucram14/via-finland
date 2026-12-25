# Deployment

## GitHub Pages

Push this repository to `Sucram14/via-finland` on `main`. In Settings → Pages, select GitHub Actions as the publishing source. Run **Publish VIA to GitHub Pages** from Actions if a push has not already started it. Wait for the build and deploy jobs to pass. The intended URL is https://sucram14.github.io/via-finland/.

The workflow uses Node 24, `npm ci`, type checking, lint, unit/API tests, a Vite build and Playwright flows. It needs no API key. The build job has read-only contents access; the deploy job has Pages and OIDC permissions.

## Deployed Worker backend

The Pages app defaults to https://via-finland-api-sucram14.agreeablepartridge16.chatgpt.site. Source lives in `backend/`. The service is deployed through Sites as an ES module Worker. Build with `cd backend && npm ci && npm run build`; test with `npm test`. Do not deploy the `.test-build` output.

Set `DIGITRANSIT_KEY` as a **secret runtime environment variable**, `ALLOWED_ORIGINS=https://sucram14.github.io`, and `LOG_LEVEL=warn`. Redeploy after changing environment settings. The frontend needs no key or rebuild. Until activation, `/api/health` returns `configured:false`, and live searches return a clear 503 setup error. No sample data is served by this backend.

Register at the Digitransit portal, subscribe to a product including Routing v2 and Geocoding, and find the subscription key under Profile. Never paste the key into chat, GitHub, frontend settings, or a public build variable. Validate address searches and current journeys after activation.

The Worker shares the original provider/domain code via its vendored snapshot. Keep that snapshot synchronized when updating adapters. Its current rate limiter is per isolate; add a shared limiter before scaling traffic.

## Alternative Next.js backend

The root is a complete Next.js application. Configure a compatible host with:

| Setting | Value |
|---|---|
| Node | 24 LTS |
| Install | `npm ci` |
| Build | `npm run build` |
| Start | `npm start` |
| API key | `DIGITRANSIT_KEY`, server secret |
| Browser origins | `ALLOWED_ORIGINS=https://sucram14.github.io` |
| Logging | `LOG_LEVEL=info` |

Use `.env.local` locally; production secrets belong in the host’s configuration. Builds work without a key; live API calls do not. Never expose the key in public build variables, URLs, screenshots or the repository.

After deploying, open Pages settings and enter the backend’s HTTPS base URL. The client app appends `/api/plan`, `/api/geocode` and `/api/departures`. Include a path prefix if your backend uses one. Only connect a trusted backend: coordinates and typed searches will be sent there.

Set comma-separated exact origins when needed. For local Pages development add `http://127.0.0.1:5173`. Origins have no path or trailing slash. CORS preflights allow GET/POST and Content-Type, without credentials. Same-origin use of the full app needs no CORS configuration. CORS is not authentication; protect API quota with shared rate limits before substantial traffic.

### Containers

```bash
docker build -t via-finland .
docker run --env-file .env.local -p 3000:3000 via-finland
```

TLS, process supervision, monitoring and secrets are supplied by your hosting environment. The published app uses the separately hosted Worker described above.

## Smoke check

- Open Pages at phone and desktop sizes and reload a `#saved` link.
- Confirm the automatic backend connection and setup-required notice if no key is configured. Use `?preview=1` only for labelled examples.
- Activate the provider key, then verify a current Helsinki Central → Airport journey and station departures against official information.
- Check a regional, rural and long-distance journey, including operator errors, cancellations, unknown fares and accessibility.
- Check keyboard access, languages, saving, calendar and sharing.
- Test offline access after a complete online visit. Only already loaded assets and saved data are promised; live transport and map tiles are not cached.

## Updates and rollback

Push to `main` after checks pass; Pages publishes automatically. To roll back, revert the source commit and run the publishing workflow. Service-worker caches use `via-pages-v*`; bump the cache version when shell caching changes. Saved journeys are snapshots: search again before travel.

## Before a live public launch

Define the service operator and privacy contact; confirm provider licences and attribution; configure shared rate limiting and uptime/error monitoring; check map capacity and provider quotas; validate coverage, accessibility and fares. Add service terms and support details. Payments and ticketing require separate operator agreements and integrations.
