#!/usr/bin/env bash
set -euo pipefail

staging=/opt/horary-staging
python=/opt/horary/venv/bin/python
repo=https://github.com/bumerdene072-cyber/horor.git
sudo install -d -m 0755 -o "$(id -un)" -g "$(id -gn)" "$staging"
if [[ ! -d "$staging/app/.git" ]]; then
  git clone --branch rebuild/staging --single-branch "$repo" "$staging/app"
else
  git -C "$staging/app" pull --ff-only
fi
if command -v npm >/dev/null; then
  npm_command=(npm)
else
  install -d "$staging/npm"
  if [[ ! -f "$staging/npm/bin/npm-cli.js" ]]; then
    curl --fail --silent --show-error --location https://registry.npmjs.org/npm/-/npm-11.19.1.tgz |
      tar -xz -C "$staging/npm" --strip-components=1
  fi
  npm_command=(node "$staging/npm/bin/npm-cli.js")
fi
cd "$staging/app/rebuild"
"${npm_command[@]}" ci --no-audit --no-fund --cache "$staging/npm-cache"
NEXT_TELEMETRY_DISABLED=1 "${npm_command[@]}" run build:next
cd "$staging/app"
"$python" -m unittest -q

sudo sh -c 'umask 077; if [ ! -e /etc/horary-stage-admin.env ]; then printf "HORARY_STAGE_ADMIN_TOKEN=%s\n" "$(openssl rand -hex 32)" > /etc/horary-stage-admin.env; fi'
sudo tee /etc/systemd/system/horary-stage-api.service >/dev/null <<'UNIT'
[Unit]
Description=HORARY isolated staging API
After=network.target

[Service]
DynamicUser=yes
StateDirectory=horary-stage
WorkingDirectory=/opt/horary-staging/app
Environment=HORARY_HOST=127.0.0.1
Environment=PORT=8181
Environment=HORARY_STAGE_RESEARCH=1
EnvironmentFile=/etc/horary-stage-admin.env
Environment=HORARY_DB=/var/lib/horary-stage/staging.sqlite3
Environment=PYTHONDONTWRITEBYTECODE=1
ExecStart=/opt/horary/venv/bin/python /opt/horary-staging/app/app.py
Restart=on-failure
UMask=0077
NoNewPrivileges=yes

[Install]
WantedBy=multi-user.target
UNIT
sudo tee /etc/systemd/system/horary-stage-web.service >/dev/null <<'UNIT'
[Unit]
Description=HORARY isolated staging frontend
After=horary-stage-api.service
Requires=horary-stage-api.service

[Service]
DynamicUser=yes
WorkingDirectory=/opt/horary-staging/app/rebuild
Environment=NEXT_TELEMETRY_DISABLED=1
ExecStart=/usr/bin/node /opt/horary-staging/app/rebuild/node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 4180
Restart=on-failure
NoNewPrivileges=yes

[Install]
WantedBy=multi-user.target
UNIT
sudo systemd-analyze verify /etc/systemd/system/horary-stage-api.service /etc/systemd/system/horary-stage-web.service
sudo systemctl daemon-reload
sudo systemctl enable horary-stage-api.service horary-stage-web.service
sudo systemctl reset-failed horary-stage-api.service horary-stage-web.service
sudo systemctl restart horary-stage-api.service horary-stage-web.service
curl -fsS --retry 4 --retry-connrefused http://127.0.0.1:8181/health
curl -fsS --retry 4 --retry-connrefused http://127.0.0.1:4180/ -o /dev/null
"$python" rebuild/smoke.py
git rev-parse --short HEAD
