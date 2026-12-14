#!/usr/bin/env bash
set -euo pipefail

# Run against the local demo with a fresh database for the expected status codes.
url=http://127.0.0.1:3001/bookings
read -r start next conflict < <(node -e '
  const base = Date.now() + 3600000;
  console.log(...[0, 25, 24].map(minutes =>
    new Date(base + minutes * 60000).toISOString().replace(/\.\d{3}Z$/, "Z")));
')
prefix="example-$(date +%s)"
post() {
  curl -sS -w '\nHTTP %{http_code}\n' -H 'Content-Type: application/json' \
    --data "{\"requestId\":\"$1\",\"start\":\"$2\"}" "$url"
}
printf 'Create (201)\n'
post "$prefix-a" "$start"
printf 'Replay (200)\n'
post "$prefix-a" "$start"
printf 'Buffer conflict (409)\n'
post "$prefix-b" "$conflict"
printf 'Next host (201)\n'
post "$prefix-c" "$next"
printf 'List (200)\n'
curl -sS -w '\nHTTP %{http_code}\n' "$url"
