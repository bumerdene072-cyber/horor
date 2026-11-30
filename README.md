# HORARY

Bilingual cosmic observatory and source-linked astrology and Tarot tools.

## Run locally

Use Python 3.12 or later with the IANA time zone database installed.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python -m unittest -v
python app.py
```

Open http://127.0.0.1:8080. The app serves its own assets. Set `PORT` and `HORARY_HOST` to configure the listener and `HORARY_DB` to put SQLite on a persistent volume. The default is `var/horary.sqlite3`. For incremental deploys, snapshot the database before rollout and use a persistent volume with backups. Use SQLite's backup API or a consistent volume snapshot.

The bundled HTTP server is for development and internal review. Production release needs a production-serving adapter, TLS, request and concurrency limits, retention policy, and operational monitoring. Chart requests remain transient. Optional Tarot questions are stored verbatim in SQLite and have no public history endpoint.

## Application routes

| Route | Function |
| --- | --- |
| `/`, `/universe` | Interactive WebGL Moon and Saturn illustration with rotation, zoom, keyboard controls, and a reduced-motion path |
| `/tarot` | Searchable catalogue, seven server-side spreads, approved interpretations, and source registry |
| `/zodiac`, `/zodiac/:sign` | Twelve traditional Western tropical signs and dignity metadata |
| `/birth-chart` | Planetary longitudes, latitudes, speed, chart angles, equal houses, and aspects |
| `/compatibility` | Two calculated charts and cross-chart aspects |
| `/horary` | Equal-house adaptation with selected significators, dignities, solar conditions, and domicile reception |
| `/moon` | UTC dates for the four primary lunar phases in a selected month |

## Calculation methodology

- `POST /api/chart`, `POST /api/horary`, and `POST /api/compatibility` take local wall time with seconds, an IANA zone, latitude, and east-positive longitude. Ambiguous and nonexistent wall times are rejected, and accepted timestamps preserve the original value plus UTC. Supported input years are 1900–2100.
- The pinned [Astronomy Engine 2.1.19](https://github.com/cosinekitty/astronomy/tree/v2.1.19) dependency provides aberration-corrected geocentric vectors and ecliptic-of-date angles. It is MIT licensed. The repository does not redistribute Swiss Ephemeris or install it. Position and lunar-month results use bounded in-process caches.
- Ascendant is the eastern intersection of the horizon and true ecliptic of date. Midheaven is the upper meridian intersection. The first house starts at the Ascendant and subsequent cusps increment by 30°. MC need not coincide with the tenth cusp. The 6° aspect tolerance is a project convention. The applying/separating label checks local relative motion over one minute and does not predict perfection.
- Traditional rulerships and selected conditions reference [William Lilly, Christian Astrology (1647), Book I](https://wellcomecollection.org/works/mgg37ncu), especially pp. 104 and 113. Category-to-house mapping is an editorial configuration. The report does not calculate void of course, translation, collection, prohibition, or radicality.
- `GET /api/moon?month=YYYY-MM` returns primary phases in UTC. Acceptance fixtures compare to the [USNO 2024 equinox](https://aa.usno.navy.mil/calculated/seasons?year=2024) and [USNO lunar phases](https://aa.usno.navy.mil/calculated/moon/phases?date=2024-03-23&format=p&nump=5&submit=Get+Data). These fixtures do not independently certify every planetary position or chart angle.
- The landing scene uses original procedural GLSL materials and an illustrative camera. Its object positions and textures are artistic. The chart wheel uses calculated data.

## Dataset inventory and artwork rights

| Data | Coverage | Source |
| --- | --- | --- |
| Rider–Waite–Smith | 78 catalogue identities, 22 majors and 56 minors | [Waite, The Pictorial Key to the Tarot, Parts II–III](https://en.wikisource.org/wiki/The_Pictorial_Key_to_the_Tarot) |
| Traditional meanings | Three cards, two orientations, English and Mongolian. Original selective paraphrases. | [Waite, Part III §3, p. 283](https://en.wikisource.org/wiki/Page:The_Pictorial_Key_to_the_Tarot.pdf/296) |
| Marseille | Reference to Jean Noblet's deck | [Bibliothèque nationale de France](https://catalogue.bnf.fr/ark:/12148/cb43634904c) |
| Visconti–Sforza | Collection reference for MS M.630.1–35 | [The Morgan Library & Museum](https://www.themorgan.org/manuscript/158525) |
| Zodiac | 12 sign sectors with traditional rulers, elements, modalities, and selected dignities | [Lilly, Christian Astrology](https://wellcomecollection.org/works/mgg37ncu) |

Sources are available at `/api/sources`. Artwork rights remain pending review. The release includes no historical card image reproductions. Source links do not grant republication rights.

`POST /api/readings` samples distinct cards with the operating system random generator and assigns each card an independent 50% chance of reversal. The draw is persisted in one transaction with UTC timestamp, question, versions, positions, and orientations. The result includes only approved meanings. Spread positions are editorial layouts.

## Validation and outstanding scope

Python tests check the HTTP routes, draw storage, invalid inputs, inventory, artwork constraint, IANA zone handling, aspect behavior, and USNO reference fixtures. GitHub Actions is configured to install the pinned dependency, run the tests and check the JavaScript syntax.

Outstanding work includes per-image clearance and full Tarot texts, item-level historical decks, sidereal tracks and further chart benchmark fixtures, full Horary rule coverage, 3D chart and Tarot scenes, daily forecasts, AI, research CMS, accounts, subscriptions, payment and production rollout. The Python/SQLite and native WebGL architecture is retained for this increment. Next.js, React Three Fiber and PostgreSQL migration remain outstanding.

## One-time Horary reports

A free preview precedes checkout. Standard is ₮9,999 for the chart, significators and aspects. Detailed is ₮19,999 and adds planetary conditions, domicile reception and a downloadable Mongolian PDF. This is the current rule-based report coverage.

Configure `HORARY_WIRE_SECRET` as a server-side environment variable, and `HORARY_PUBLIC_ORIGIN` as the exact HTTPS origin of the separate HORARY domain. Keep secrets out of Git. The existing Wire project can be reused if its account settings permit checkout from that domain. Install a Cyrillic-capable TrueType font, such as DejaVu Sans (`fonts-dejavu-core` on Debian/Ubuntu), and optionally specify its absolute file path in `HORARY_PDF_FONT`.

The application creates a Wire-hosted checkout session. After returning, it checks the PaymentIntent server-side and unlocks only the matching paid order. The browser that initiated checkout keeps a secure per-order cookie. Keep that browser and the report link for subsequent access. PDF export is available for paid detailed orders only. Provider calls are mocked in the tests. Before public release, run an end-to-end merchant test on the real HTTPS origin and establish a support and recovery process for buyers who lose their browser session.
