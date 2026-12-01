# HORARY development status

The rebuild is isolated in the `rebuild/staging` branch and AWS loopback preview. Public traffic and the production database are outside the staging release.

## Implemented

- The React Three Fiber canvas dynamically imports independent Hall, Moon, Zodiac, Tarot and Horary scene modules. Only the active world is mounted. Lightweight Hall gateways link to each world without importing it.
- The Blender GLB is requested by the Hall module. Lunar elevation and albedo are requested by Moon. Historical Tarot artwork and meanings are requested by Tarot.
- Camera controls, quality settings, reduced motion, direct world links, chart calculations and the existing report entry point remain available.
- Production currently uses Caddy for HTTPS and a separate Python service with SQLite and Wire configuration. Staging uses separate loopback frontend/API ports (4180/8181), its own SQLite and no live Wire credentials.

## Validation and release

Run `npm run build` and `python rebuild/smoke.py` on staging. Inspect the browser network on a fresh load of each world before promotion. A fresh Hall request must not fetch any of the four world bundles or their textures. Build output must have a separate bundle for each world.
Production promotion requires explicit approval and its own rollback point.

## Remaining

- Higher fidelity artist-authored scenes, texture conversion to KTX2, and physical-device load, GPU and accessibility measurements.
- Proposed GSAP, Zustand, Next.js/Tailwind and PostgreSQL migrations. The current Vite/React/Python/SQLite stack remains in use. PostgreSQL requires a rehearsal with a copy of the database and reconciliation of existing orders before any migration.
- Live Wire transaction and reconciliation, full bilingual editorial review, and comparison against reference ephemeris test vectors.
