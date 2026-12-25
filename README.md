# VIA — How to open and use it

Plan public transport journeys across Finland using real addresses, timetables and available realtime information.

## 1. Open VIA

### [Open the VIA app](https://sucram14.github.io/via-finland/)

Click the link above on your phone, tablet or computer. You can use the published app immediately without downloading the repository, creating an account or setting up an API key. The transport backend is already connected.

An internet connection is needed for new address searches, journeys and live departures. Choose **EN**, **FI** or **SV** in the top bar to change the language. The instructions below use the English button names.

## 2. Search from one address to another

1. Open **Plan a journey**.
2. In **From**, replace the starting place with your street address, including its number and city.
3. Wait for suggestions, then **select the correct address from the list**.
4. Enter your destination in **To** and select its suggestion too.
5. Keep **Leave now**, or choose **Depart at** or **Arrive by** and set a date and time. Times use Finland's time zone.
6. Press **Find my way**.

**Try this first:**

| Field | Enter and select |
|---|---|
| From | Mannerheimintie 1, Helsinki |
| To | Piispansilta 9, Espoo |

These are real addresses tested with the live service. The route and travel time depend on when you search.

Include the city if a street name exists in several places. Selecting a suggestion supplies the coordinates needed to plan the journey. Use the swap button between the fields to reverse the trip.

## 3. Choose a connection

Under **Your connections**, compare departure and arrival times, journey time, changes and walking distance. Click a connection to open its instructions.

The details show walking sections, stops, line numbers, destinations, operators and available service alerts. **Realtime estimate** means an estimate was available when fetched. **Scheduled / live status unverified** means you should use the timetable information and check for updates.

The map shows the selected route. On a phone, tap **Map** to open it and **Back to journey** to return.

Use the train, bus, tram, metro and ferry buttons to filter transport. **Journey options** includes **Step-free journey**, **Fewer changes** and **Less walking**. Accessibility information depends on the operator's data.

Use **Check tickets with the operator** in the details to check tickets. If a price is missing or says **Check fare**, confirm it with the operator. VIA does not sell tickets or provide one ticket valid on every operator.

## 4. Check nearby departures

1. Open **Departures**.
2. Search for a station or stop and select a suggestion.
3. Press **Show departures**.

The list shows nearby services, destinations, times and available live or cancellation status. Departures depend on the selected location and the provider's coverage.

## 5. Save, share or add a journey to your calendar

- **Save journey:** keeps a connection in **Saved** in this browser on this device. Use **Search again** for current results before travelling.
- **Share journey:** copies a search link you can send to someone. They open it and press **Find my way** for fresh results. The link includes endpoint names and coordinates, so check it before sharing a private address.
- **Add to calendar:** downloads an `.ics` file. Open it with your calendar app. Calendar entries are snapshots and do not update automatically.

## 6. Plan several stops

Open **My trips**, pick places from the available lists and use **Add a stop** as needed. Press **Plan this leg** between two places to search that part of the trip.

Each leg is planned independently. Choose its departure time and allow enough time between connections. For a specific street address, use **Plan a journey**.

## If something does not work

| Problem | What to try |
|---|---|
| My address is not found | Include the street number and city. Check spelling and wait for suggestions. |
| The search asks me to choose places | Select a suggestion in both **From** and **To** before searching. |
| No connections appear | Check the date and time, try another time, or loosen the transport and journey filters. Some services run infrequently. |
| The page shows **Preview mode** | Open the normal [VIA app link](https://sucram14.github.io/via-finland/) again to use the connected service. |
| The page shows a connection or service error | Check your internet connection, reload and retry later. **Live data setup required** needs attention from the service owner. |
| A saved journey looks old | Open **Saved** and press **Search again**. Saved times are not live. |
| Saved journeys disappeared | They belong to the browser and device where you saved them. Clearing browser data or changing browsers can remove access to them. |

## Coverage and data

VIA currently focuses on Finland. Routes, departures, fares and accessibility follow operators' data through [Digitransit](https://digitransit.fi/en/developers/). Coverage does not include every Finnish service, and worldwide routing is a future goal. Check current operator information before travelling.

Real address and journey searches were verified on 25 December 2026. See the [verification notes](docs/VERIFICATION.md) for what was tested.

## For developers and people hosting their own copy

To work on the source, start with the [deployment guide](docs/DEPLOYMENT.md), [backend instructions](backend/README.md), [architecture](docs/ARCHITECTURE.md) and [roadmap](docs/ROADMAP.md).

With Node.js 24 and npm installed, run these commands from the repository folder:

```bash
npm ci
npm run pages:dev
```

Open the local address printed in the terminal. Your own backend deployment needs its own server-side Digitransit configuration; the public app's key is not included in this repository.

VIA is independent of HSL and transport operators. Map: OpenFreeMap, © OpenMapTiles and © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Based on the supplied VIA example; its `UNLICENSED` status is retained. See [third-party notices](THIRD_PARTY_NOTICES.md).
