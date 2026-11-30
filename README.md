# HORARY

HORARY is a bilingual Tarot catalogue and reading service for symbolic reflection. This initial release implements the Tarot catalogue, draw workflow and source registry.

## Run locally

Use Python 3.12 or later. There are no third-party runtime dependencies.

```bash
python3 -m unittest -v
python3 app.py
```

Open http://127.0.0.1:8080. Set `PORT` or `HORARY_HOST` to change the listen address and `HORARY_DB` to place the SQLite database on a persistent volume. The default database is `var/horary.sqlite3`.

The bundled server is for development. Before public deployment, use a production-serving adapter with request limits, TLS, access logging that excludes question contents, and an explicit data retention policy. Questions are optional and are stored verbatim in SQLite. There is no public history endpoint. Back up SQLite via its backup API or a consistent volume snapshot.

## Dataset and citations

| Data | Coverage | Source |
| --- | --- | --- |
| Rider–Waite–Smith | 78 catalogue identities, 22 majors and 56 minors | [Waite, The Pictorial Key to the Tarot, Parts II–III](https://en.wikisource.org/wiki/The_Pictorial_Key_to_the_Tarot) |
| Traditional meanings | Three cards, two orientations, English and Mongolian. Each is an original, selective paraphrase. | [Waite, Part III §3, p. 283](https://en.wikisource.org/wiki/Page:The_Pictorial_Key_to_the_Tarot.pdf/296) |
| Visconti–Sforza | Collection reference for MS M.630.1–35 | [The Morgan Library & Museum](https://www.themorgan.org/manuscript/158525) |
| Horary primary reference | Bibliographic entry | [Lilly, Christian Astrology, 1647](https://wellcomecollection.org/works/mgg37ncu) |
| Ephemeris reference | Bibliographic entry | [NASA JPL Horizons](https://ssd.jpl.nasa.gov/horizons/app.html) |

Source metadata is available at `/api/sources`. The catalogue includes original-language identity labels, canonical major numbers (Strength VIII, Justice XI), and minor suit plus rank. The UI and selected interpretations support MN and EN. Artwork rights status is pending review. No image files or third-party ephemeris libraries ship with the application. Source links do not grant republication rights.

## Draw methodology

`POST /api/readings` accepts JSON with `spread`, an optional `question` of up to 500 characters and an optional `deck` (currently `rws`). The server samples distinct IDs using the operating system random generator. Each card independently receives a 50% chance of reversal. A transaction records the question, UTC timestamp, dataset and interpretation versions, card IDs, positions and orientations. The API returns only approved interpretations for the selected orientation and version. Positions use editorial layouts, including the Celtic Cross variant in this release.

## Validation and open work

The automated integration tests start the HTTP server with a temporary database. They verify all seven spreads, draw persistence, source links, the 78-card inventory, suit ranks, key numbering, bilingual interpretation records, invalid requests and the artwork publication constraint.

Artwork provenance and clearance by image, comprehensive card meanings and translations, Marseille and item-level Visconti catalogues, Zodiac data, an independently validated ephemeris and Horary engine, full 3D, AI interpretation and the auditable admin CMS are pending. No planetary positions or chart judgments are produced. An ephemeris library selection and distribution review will be required before adding the calculation service.
