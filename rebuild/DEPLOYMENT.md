# Isolated EC2 staging

The preview runs on existing authorized EC2 compute using separate directories, services and ports. Its private URL is `http://127.0.0.1:4180/` on the host. Use an authorized SSH tunnel for browser review. The ports should remain loopback-only, with no security group or Caddy change. No Wire credentials or live report orders belong in staging.

Requirements: Node supported by Vite 7, npm, Git, and the existing HORARY Python virtual environment or one created from requirements.txt. Run the frontend build in the staging checkout. Run backend tests before starting the services. The API starts with a new SQLite database.

Verification: `curl -fsS http://127.0.0.1:4180/`, `curl -fsS http://127.0.0.1:4180/api/zodiac`, `curl -fsS http://127.0.0.1:8181/health`. Independently check production `https://horary.world/health`.

Rollback: `sudo systemctl disable --now horary-stage-web horary-stage-api` stops only the isolated staging services. Keep the staging database and logs for diagnosis. Public Caddy routing continues serving the production system. Any future public release requires separately approved cutover.

## Research content and device measurement

The staging-only research CMS is available at `/admin`. The deployment creates a separate randomly generated key in a root-only systemd environment file. Retrieve it through authorized SSH without printing it to a shared terminal or placing it in Git. The browser holds the key in memory for that tab. Verify draft, publish, conflict and activity history before opening access more broadly. Treat remote review over public HTTP as out of scope; use the loopback tunnel.

The research panel has an opt-in 180-frame benchmark. Record FPS and p95 frame time on each target physical device across three quality modes. A headless software browser verifies the meter only, and its numbers are not representative of a user's GPU.

Live Wire checkout still requires an authorized user-operated payment. Use a test order and confirm provider success, cookie-bound report access and detailed PDF delivery. Staging does not have a live merchant secret.

## Production readiness gates

| Gate | Evidence to retain |
| --- | --- |
| iPhone and Android | Test Safari and Chrome on named devices. Run the Hall and each world from a fresh load, then repeat with a warm cache. Record quality tier, load time, FPS, p95, GPU and browser-supported memory. Use device profiling for GPU memory. |
| Desktop | Target 60 FPS in Balanced mode. Record median of three 180-frame runs per world. Record p95 and any visible stutter. |
| Photoreal PBR | Compare screenshots of the Hall and four worlds with the supplied brandbook. Record device, lighting and texture quality. |
| AWS PostgreSQL | Apply Prisma migrations on dedicated staging storage. Compare migrated CMS draft, publication and audit counts, then verify an authenticated save and publish. |
| Payment compatibility | Take consistent SQLite snapshots before and after a rehearsal, using the SQLite backup API. Run `python rebuild/tools/verify_order_backup.py BEFORE AFTER`. Test existing pending and paid orders and PDF access with test payment responses. |
| Admin and API | Confirm unauthenticated access receives 401, oversized writes receive 413, and stale versions receive 409. Verify ordinary customers cannot access another customer's report. |
| Load | Run `python rebuild/tools/load_staging.py --users 20 --requests 350` on the host. Record HTTP failures, requests per second and per-endpoint p95. The test uses only loopback GETs. |
| Production | Record release revision, database backup and validation, previous release, rollback owner and explicit approval before changing routing. After cutover confirm health, worlds, report access and payment status. If a check fails, restore routing first and retain any new orders for reconciliation. |

SQLite snapshots include report content and access hashes. Keep them in restricted storage. The order comparison only emits the row count or the position of a mismatch.
