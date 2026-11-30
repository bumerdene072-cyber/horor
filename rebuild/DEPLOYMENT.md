# Isolated EC2 staging

The preview runs on existing authorized EC2 compute using separate directories, services and ports. Its private URL is `http://127.0.0.1:4180/` on the host. Use an authorized SSH tunnel for browser review. The ports should remain loopback-only, with no security group or Caddy change. No Wire credentials or live report orders belong in staging.

Requirements: Node supported by Vite 7, npm, Git, and the existing HORARY Python virtual environment or one created from requirements.txt. Run the frontend build in the staging checkout. Run backend tests before starting the services. The API starts with a new SQLite database.

Verification: `curl -fsS http://127.0.0.1:4180/`, `curl -fsS http://127.0.0.1:4180/api/zodiac`, `curl -fsS http://127.0.0.1:8181/health`. Independently check production `https://horary.world/health`.

Rollback: `sudo systemctl disable --now horary-stage-web horary-stage-api` stops only the isolated staging services. Keep the staging database and logs for diagnosis. Public Caddy routing continues serving the production system. Any future public release requires separately approved cutover.

## Research content and device measurement

The staging-only research CMS is available at `/admin`. The deployment creates a separate randomly generated key in a root-only systemd environment file. Retrieve it through authorized SSH without printing it to a shared terminal or placing it in Git. The browser holds the key in memory for that tab. Verify draft, publish, conflict and activity history before opening access more broadly. Treat remote review over public HTTP as out of scope; use the loopback tunnel.

The research panel has an opt-in 180-frame benchmark. Record FPS and p95 frame time on each target physical device across three quality modes. A headless software browser verifies the meter only, and its numbers are not representative of a user's GPU.

Live Wire checkout still requires an authorized user-operated payment. Use a test order and confirm provider success, cookie-bound report access and detailed PDF delivery. Staging does not have a live merchant secret.
