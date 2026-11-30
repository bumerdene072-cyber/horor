# HORARY production audit and staging architecture

Audit performed on 2026-12-01, Asia/Ulaanbaatar. No production migrations or writes were performed by the audit.

## Existing system

| Layer | Observed |
| --- | --- |
| Compute | AWS EC2 Linux instance in ap-southeast-2, shared with PANAMN. Root filesystem had approximately 1.8 GB free during audit. |
| Public ingress | Caddy on 80/443. HORARY is a systemd service on loopback port 8081. PANAMN uses loopback port 8080. Public HORARY health endpoint returned 200 over HTTPS. |
| DNS | Spaceship nameservers launch1/launch2. Apex A record pointed to the EC2 public IPv4 address. Existing Caddy configuration redirects www to the apex. |
| Frontend | Python serves HTML, plain browser JavaScript, CSS, canvas graphics, and WebP artwork. Routes include universe, Tarot, zodiac list and individual signs, birth chart, compatibility, Horary, Moon, and health. |
| Backend | Python HTTP service. Astronomy Engine supplies astronomical calculations. Horary report logic uses historical rules and equal houses. |
| Database | SQLite with WAL, under the systemd HORARY state directory, with 0600 file permissions. Tables are sources, tarot_decks, tarot_cards, tarot_interpretations, readings, reading_cards and report_orders. Metadata inspected, no personal records read. |
| Integrations | Wire hosted checkout and server-side PaymentIntent verification. ReportLab PDF output. External Tarot imagery from Taro’s Tarot CDN. |
| Deployment | Production checkout at /opt/horary/app. GitHub Actions Python test workflow. EC2 deployment pulls Git and restarts the service when required. |
| Configuration | Variable names include HORARY_DB, HORARY_HOST, PORT, HORARY_PUBLIC_ORIGIN and HORARY_WIRE_SECRET. Existing systemd EnvironmentFile is /etc/horary.env. Values were not inspected. |
| Tests | Existing suite passed 13 tests on the EC2 host. Live paid checkout, real-device FPS and a restore drill were outside this audit. |

## New implementation and migration

- Keep the rebuilt interface under `rebuild/` on `rebuild/staging`. The interface uses TypeScript, React and React Three Fiber. Vite is the build tool for this increment. The astronomical backend is reused as a read-only source of calculation code, with an isolated database for staging interactions that write.
- Use separate loopback ports 4180 (frontend) and 8181 (API). Run two independent systemd services. No production environment file, Wire key, Caddy configuration, DNS, certificate or production data is used by staging.
- The prototype includes a shared orbital camera and separate lunar geometry, zodiac armillary with glyphs, modeled Tarot backs, and Horary armillary. Moon phase dates, sign metadata, draws and chart calculations are served from the staging API.
- Keep database compatibility until an explicit migration plan is approved. Prior to a later authorized cutover, take an SQLite online backup, validate a restore, review payments and access cookies, and rehearse on disposable data. PostgreSQL and an authenticated CMS are separate migration work.
- Before production approval, replace the Vite preview server with a supported static serving configuration, publish a protected HTTPS staging URL if external QA is needed, run the full browser and payment matrix, confirm asset rights and approve the final visual release.

## Risks and rollback

- Checkout regression could strand reports. Verify exact amounts, provider return, idempotency, cookie access and PDF generation with authorized test transactions before changing public routing.
- Disk and memory pressure can affect PANAMN. Staging has separate application and state paths. Monitor disk consumption and avoid installing build dependencies globally.
- Browser/GPU compatibility varies. The frontend offers three rendering levels and a functional non-WebGL view. Real-device performance is an acceptance gate.
- No public cutover has been performed. Stop the staging services to roll back the preview. Rollback for an approved future cutover should restore only the previous service target after testing health, leaving the online backup and report database intact.
