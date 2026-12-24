# Contributing

Use Node 24. Run `npm ci`, `npm run check`, `npm run pages:build`, and `npm run pages:test`. Browser tests use installed Chrome locally or isolated Chromium with `CI=true`.

Keep external response parsing in providers and pure logic in `src/domain/`. Show unknown fares/accessibility explicitly. Never relabel fixtures or examples as live data. Preserve source/age labels and map attribution. Add meaningful contract/flow coverage when behavior changes.

Do not commit credentials, `.env.local`, personal locations, dependency directories or build output. Keys stay on the server. Documents in `docs/reference/` are historical reference, not current instructions or approvals.
