# From Finland to everywhere

## Delivered

An installable Pages preview with maps, sample journeys/departures, saved snapshots, calendar export and multi-stop planning. A retained Next.js backend with Finnish Digitransit routing, regional fallbacks, geocoding, stops, departures, provider alerts and fare normalization. Server-side keys, bounded requests, typed validation, exact-origin CORS and automated checks.

## Finland pilot

1. Connect the owner’s API key on a hosted backend; publish an operator/contact privacy statement.
2. Inventory coverage city by city and operator by operator. Compare hubs and rural connections with official timetables, including evenings, holidays and sparse service.
3. Set up shared rate limits and monitoring. The inherited in-memory limiter applies per server instance.
4. Validate realtime freshness, missed connections, cancellations, wheelchair availability and fare completeness.
5. Extend Pages with local station favorites, recent searches, explicit-action geolocation, fuller translations and notifications. Several already exist in the full Next.js UI.

## Nationwide completeness

Use Finap to identify missing licensed GTFS/NeTEx/GTFS-RT/SIRI feeds. A feed listing does not guarantee usable routing, realtime or fare data. Obtain permitted access, normalize IDs/calendars, deduplicate services and validate the graph. Host an OpenTripPlanner graph or add adapters where the existing provider omits services. Publish an honest coverage matrix.

## Country expansion

Adapters implement `src/providers/types.ts` and register in `src/providers/index.ts`. Expand the Finland-specific `RouterId` and router request validation for other routing systems. Country support is an extension, not a settings switch.

Each country needs geographic coverage, cross-border transfers, licensed feeds, operator IDs, route geometry, multilingual place search, accessibility semantics, fare currencies, attribution and operational support. The current domain/UI clock is Europe/Helsinki; refactor to per-leg/per-provider timezones before global release. Add contract tests and validate real journeys against operator timetables. Adjacent-country pilots should prove cross-border data before broader rollout.

## Tickets, accounts and payments

Unified planning comes first. A universal ticket requires sales/distribution agreements, settlement, refunds and customer support for every operator. Start with official booking links or authorized inventory APIs. Accounts need a database, authentication and retention design; payments need a separate audited integration. None is silently simulated by this preview.
