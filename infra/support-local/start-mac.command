#!/bin/bash
# MyPrimeFit support hub: Chatwoot and WhatsApp (WAHA) in Docker on this Mac.
# Double-click to start. The first run downloads about 3 GB and asks you to:
#   1. create the Chatwoot admin account in the browser, and
#   2. scan a QR code with WhatsApp on the gym phone.
# Everything listens on this Mac only (127.0.0.1). Nothing is opened to the internet.
cd "$(dirname "$0")" || exit 1
HERE="$(pwd)"
# Two layouts: the project repository (infra/support-local next to infra/n8n-local),
# or the Downloads folders (MyPrimeFit-support next to MyPrimeFit-n8n).
if [ -d "$HERE/../n8n-local" ]; then
  N8N_LOCAL="$(cd "$HERE/../n8n-local" && pwd)"; N8N_FLOWS="$(cd "$HERE/../n8n-workflows" && pwd)"
else
  N8N_LOCAL="$(cd "$HERE/.." && pwd)/MyPrimeFit-n8n/infra/n8n-local"; N8N_FLOWS="$(cd "$HERE/.." && pwd)/MyPrimeFit-n8n/infra/n8n-workflows"
fi
N8N_ENV="$N8N_LOCAL/.env"

say() { printf '\n[MyPrimeFit] %s\n' "$1"; }
stop() { say "$1"; read -r -p "Press Return to close this window."; exit 1; }

# --- Docker Desktop -------------------------------------------------------------------------
DOCKER="$(command -v docker || true)"
[ -z "$DOCKER" ] && [ -x /Applications/Docker.app/Contents/Resources/bin/docker ] && DOCKER=/Applications/Docker.app/Contents/Resources/bin/docker
[ -z "$DOCKER" ] && stop "Docker Desktop is not installed. Install it from docker.com/products/docker-desktop, open it once, then double-click this file again."
if ! "$DOCKER" info >/dev/null 2>&1; then
  say "Starting Docker Desktop..."
  open -a Docker
  for _ in $(seq 1 90); do "$DOCKER" info >/dev/null 2>&1 && break; sleep 2; done
  "$DOCKER" info >/dev/null 2>&1 || stop "Docker Desktop did not start. Open it from Applications, wait for the whale icon to say it is running, then double-click this file again."
fi
dc() { "$DOCKER" compose --env-file .env "$@"; }

# --- Secrets for this Mac, made once and kept in .env (never shared) ----------------------------
if [ ! -f .env ]; then
  if [ "$(uname -m)" = "arm64" ]; then img=devlikeapro/waha:gows-arm-2026.11.1; else img=devlikeapro/waha:gows-2026.11.1; fi
  rnd() { openssl rand -hex "$1"; }
  umask 077
  cat > .env <<EOF
CHATWOOT_SECRET_KEY_BASE=$(rnd 64)
POSTGRES_PASSWORD=$(rnd 24)
REDIS_PASSWORD=$(rnd 24)
WAHA_API_KEY=$(rnd 24)
WAHA_DASHBOARD_PASSWORD=$(rnd 12)
HUB_WEBHOOK_TOKEN=$(rnd 24)
WAHA_IMAGE=$img
EOF
  umask 022
fi
# Ports: 3000 for Chatwoot and 3001 for WhatsApp, or the next free ones if another program uses them.
free_port() { p="$1"; while nc -z 127.0.0.1 "$p" >/dev/null 2>&1 || [ "$p" = "$2" ]; do p=$((p + 1)); done; echo "$p"; }
grep -q '^CHATWOOT_PORT=' .env || echo "CHATWOOT_PORT=$(free_port 3000)" >> .env
grep -q '^WAHA_PORT=' .env || echo "WAHA_PORT=$(free_port 3001 "$(grep '^CHATWOOT_PORT=' .env | cut -d= -f2)")" >> .env
set -a; . ./.env; set +a
CW="http://localhost:$CHATWOOT_PORT"
WAHA="http://localhost:$WAHA_PORT"

# --- Start Chatwoot and WAHA --------------------------------------------------------------------
say "Downloading Chatwoot and WhatsApp if needed (about 3 GB the first time)..."
dc pull -q || stop "The download did not finish. Check the internet connection and double-click again."
dc up -d postgres redis || stop "Could not start the database."
if [ ! -f .chatwoot-ready ]; then
  say "Preparing the Chatwoot database (first time only, about a minute)..."
  sleep 5
  dc run --rm chatwoot-rails bundle exec rails db:chatwoot_prepare >/dev/null 2>&1 || stop "Chatwoot could not prepare its database. Double-click again."
  touch .chatwoot-ready
fi
dc up -d || stop "Could not start Chatwoot and WhatsApp."

say "Waiting for Chatwoot at $CW ..."
for _ in $(seq 1 100); do curl -s -o /dev/null "$CW/" && break; sleep 3; done
curl -s -o /dev/null "$CW/" || stop "Chatwoot did not answer. Double-click again in a minute."

has_admin() { dc exec -T chatwoot-rails bundle exec rails runner 'exit(User.exists? ? 0 : 1)' >/dev/null 2>&1; }
if ! has_admin; then
  open "$CW"
  say "Chatwoot is open in the browser. Create the admin account there:
  your name, company MyPrimeFit, your email and a password you choose.
  This window carries on by itself once the account exists."
  until has_admin; do sleep 5; done
fi

# --- WhatsApp inbox in Chatwoot, and the settings n8n needs -----------------------------------
say "Setting up the WhatsApp inbox in Chatwoot..."
HOOK="http://host.docker.internal:5678/webhook/chatwoot-events?token=$HUB_WEBHOOK_TOKEN"
OUT="$(dc exec -T -e HOOK_URL="$HOOK" chatwoot-rails bundle exec rails runner /setup/setup.rb 2>/dev/null | grep -E '^CHATWOOT_[A-Z_]+=')"
[ -z "$OUT" ] && stop "Chatwoot setup did not finish. Double-click again."

if [ -d "$N8N_LOCAL" ]; then
  setkv() { touch "$N8N_ENV"; grep -v "^$1=" "$N8N_ENV" > "$N8N_ENV.tmp"; printf '%s=%s\n' "$1" "$2" >> "$N8N_ENV.tmp"; mv "$N8N_ENV.tmp" "$N8N_ENV"; chmod 600 "$N8N_ENV"; }
  while IFS='=' read -r k v; do setkv "$k" "$v"; done <<< "$OUT"
  setkv CHATWOOT_URL "$CW"
  setkv WAHA_URL "$WAHA"
  setkv WAHA_API_KEY "$WAHA_API_KEY"
  setkv WAHA_SESSION default
  setkv HUB_WEBHOOK_TOKEN "$HUB_WEBHOOK_TOKEN"
  # Newer n8n starter and the two WhatsApp workflows that come with this folder.
  if [ -d n8n-update ]; then
    cp n8n-update/start.mjs "$N8N_LOCAL/start.mjs"
    cp n8n-update/07-hub-whatsapp-in.json n8n-update/09-hub-agent-reply.json "$N8N_FLOWS/"
  fi
  say "n8n settings updated in $N8N_LOCAL/.env"
else
  say "The n8n folder was not found, so n8n was not updated.
  Put MyPrimeFit-support and MyPrimeFit-n8n side by side in Downloads and double-click again."
fi

# --- WhatsApp login (QR code) -------------------------------------------------------------------
api() { curl -s -H "X-Api-Key: $WAHA_API_KEY" -H 'Content-Type: application/json' "$@"; }
for _ in $(seq 1 60); do api -o /dev/null -f "$WAHA/api/server/version" && break; sleep 2; done
status() { api "$WAHA/api/sessions/default" | grep -o '"status":"[A-Z_]*"' | head -1 | cut -d'"' -f4; }
st="$(status)"
if [ -z "$st" ]; then api -X POST "$WAHA/api/sessions" -d '{"name":"default","start":true}' >/dev/null; sleep 3; st="$(status)"; fi
if [ "$st" = "STOPPED" ] || [ "$st" = "FAILED" ]; then api -X POST "$WAHA/api/sessions/default/start" >/dev/null; sleep 3; st="$(status)"; fi
if [ "$st" != "WORKING" ]; then
  say "Link WhatsApp: on the gym phone open WhatsApp > Settings > Linked devices > Link a device,
  and scan the QR code that opens now. It refreshes every 20 seconds until the phone is linked."
  shown=0
  for _ in $(seq 1 45); do
    st="$(status)"
    [ "$st" = "WORKING" ] && break
    if [ "$st" = "FAILED" ] || [ "$st" = "STOPPED" ]; then api -X POST "$WAHA/api/sessions/default/restart" >/dev/null; sleep 5; st="$(status)"; fi
    if [ "$st" = "SCAN_QR_CODE" ]; then
      api -H 'Accept: image/png' "$WAHA/api/default/auth/qr?format=image" -o whatsapp-qr.png
      if [ "$shown" = 0 ]; then open whatsapp-qr.png; shown=1; else open -g whatsapp-qr.png; fi
    fi
    sleep 20
  done
  rm -f whatsapp-qr.png
fi
[ "$(status)" = "WORKING" ] && say "WhatsApp is linked." || say "WhatsApp is not linked yet. Double-click this file again to get a new QR code."

say "Support hub is running:
  Chatwoot  $CW
  WhatsApp  linked through WAHA on this Mac
Last step: close the n8n window and double-click 'Start n8n.command' again,
so n8n picks up the WhatsApp workflows. Chatwoot keeps running while Docker Desktop is open."
read -r -p "Press Return to close this window."
