# HORARY.WORLD visual redesign checklist

Production served the current Vite shell at / and /admin. Every public page below returned HTTP 200 at inspection. Source inventory covers the React shell, the Python route table, and the legacy observatory and Tarot renderers.

| Existing route | Existing surface and controls |
| --- | --- |
| /, /?world=hall | Home, four world selectors, research links, natal and compatibility links, paid report link, keyboard/drag camera controls and optional render benchmark |
| /?world=moon | Moon 3D model, illumination and age, current phase, month picker and phase calendar, research entries |
| /?world=zodiac | Rotating zodiac instrument, 12 sign filters, rulers, elements and modalities |
| /?world=tarot | 3D card selection and flipping, 78-card catalogue, spread draw, search, historical meanings and sources |
| /?world=horary | Interactive astrolabe, seven topics, time and coordinates, chart, significators, aspects and paid PDF link |
| /universe | Legacy WebGL travel scene, destination controls, movement, zoom, reset and fallback |
| /moon | Legacy lunar calendar with month form |
| /zodiac and /zodiac/{sign} | Legacy sign index and all 12 sign detail pages: aries, taurus, gemini, cancer, leo, virgo, libra, scorpio, sagittarius, capricorn, aquarius, pisces |
| /tarot and /tarot#sources | Legacy deck, spreads, readings and source list |
| /birth-chart | Natal inputs, planetary chart wheel, positions and aspects |
| /compatibility | Two sets of natal inputs, comparisons and aspects |
| /horary and /horary?order=… | Preview, standard and detailed tiers, Wire redirect, pending/paid state, browser-bound report access and detailed PDF |
| /admin | Research token prompt, draft editing, publishing, version checks, audit trail |

Legacy navigation includes Universe, Zodiac, Tarot, birth chart, compatibility, Horary, Moon, language toggle and sources. The React shell links its research area, natal and compatibility pages and paid Horary reports.

Existing GET services: /health, /api/catalog, /api/sources, /api/zodiac, /api/moon, /api/moon/current, /api/research, /api/staging/admin/research, /api/reports/{order}, /api/reports/{order}/pdf.
Existing POST services: /api/readings, /api/chart, /api/compatibility, /api/horary, /api/staging/horary, /api/checkout, /api/staging/admin/research.
Existing integrations: Astronomy Engine, SQLite orders/readings/catalogue, Wire checkout, cookie-based paid report access, PDF rendering, admin bearer authentication and opt-in staging PostgreSQL CMS.

The pictured daily horoscope, video, public account, newsletter, premium membership and shamanism section have no matching existing route in the inspected application. The homepage character is artwork only.
