#!/usr/bin/env bash
# Serve only the assets actually shipped inside the APK. Requires unzip, Python and Chromium.
set -euo pipefail
apk=${1:?Pass the path to a signed APK}
work=$(mktemp -d)
unzip -q "$apk" 'assets/public/*' -d "$work"
python3 -m http.server 4185 --bind 127.0.0.1 --directory "$work/assets/public" >"$work/requests.log" 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true; printf "Test assets and HTTP log in %s\n" "$work"' EXIT
sleep 1
kill -0 "$server"
APP_URL=http://127.0.0.1:4185 npm run check
