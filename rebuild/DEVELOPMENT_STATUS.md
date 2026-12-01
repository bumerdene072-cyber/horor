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

## Staging upgrade

- Each world mounts its own Blender PBR GLB pedestal or instrument mount. Meshopt compression is required by those GLBs. The animated Moon, zodiac wheel, Tarot cards and astrolabe remain interactive Three.js objects.
- The Moon albedo uses KTX2/Basis with a WebP fallback. The Moon geometry, star count, shadows and pixel density scale with quality. Sustained slow frames lower quality; benchmarking holds the current tier.
- GSAP animates camera flight. Zustand owns the selected world and requested quality. The Next.js/Tailwind shell preserves the existing research tools, admin UI and Python checkout through same-origin routes.
- PostgreSQL/Prisma implements the research CMS with bearer authentication, transactional draft publishing, version conflict handling and an audit log. It is opt-in via `HORARY_POSTGRES_CMS=1`. Staging retains the SQLite backend until a separate PostgreSQL connection and staging CMS content migration are configured. Report orders and payment reconciliation remain in the Python backend.
- The in-page diagnostics report FPS, p95 frame time, scene readiness time, draw calls, texture/geometry counts and the GPU string when available. JS heap is browser-dependent and is separate from GPU memory.
- Build both shells with `npm run build` and `npm run build:next`. Enable the PostgreSQL CMS only after `prisma migrate deploy` against its dedicated database and validating draft/publish, concurrent edits and audit history.
- Release gate: desktop Chromium and physical iOS Safari / Android Chrome tests for the Hall and four fresh world loads; record FPS, p95, navigation and scene load times, memory and GPU with the quality tier. Reconcile checkout separately before production approval.
- Visual fidelity: the GLBs are modeled PBR mounts, while architecture, textures and active instruments still need an art pass to reach the supplied photoreal reference.
