# Isolated EC2 staging

The preview runs on existing authorized EC2 compute using separate directories, services and ports. Its private URL is `http://127.0.0.1:4180/` on the host. Use an authorized SSH tunnel for browser review. The ports should remain loopback-only, with no security group or Caddy change. No Wire credentials or live report orders belong in staging.

Requirements: Node supported by Vite 7, npm, Git, and the existing HORARY Python virtual environment or one created from requirements.txt. Run the frontend build in the staging checkout. Run backend tests before starting the services. The API starts with a new SQLite database.

Verification: `curl -fsS http://127.0.0.1:4180/`, `curl -fsS http://127.0.0.1:4180/api/zodiac`, `curl -fsS http://127.0.0.1:8181/health`. Independently check production `https://horary.world/health`.

Rollback: `sudo systemctl disable --now horary-stage-web horary-stage-api` stops only the isolated staging services. Keep the staging database and logs for diagnosis. Public Caddy routing continues serving the production system. Any future public release requires separately approved cutover.
