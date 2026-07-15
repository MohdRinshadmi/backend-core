#!/usr/bin/env bash
# See HTTP on the wire. Run: bash raw-request.sh
set -e

echo "=== 1) Hand-typed GET over raw TCP (nc) ==="
printf 'GET / HTTP/1.1\r\nHost: example.com\r\nConnection: close\r\n\r\n' \
  | nc example.com 80 | head -n 15

echo
echo "=== 2) Verbose request+response headers (curl -v) ==="
curl -v https://api.github.com/zen 2>&1 | head -n 25

echo
echo "=== 3) Response headers only (curl -I) ==="
curl -sI https://example.com

echo
echo "=== 4) Timing breakdown ==="
curl -s -o /dev/null -w 'dns:%{time_namelookup}s connect:%{time_connect}s tls:%{time_appconnect}s total:%{time_total}s\n' \
  https://example.com

echo
echo "=== 5) Two requests, one connection (keep-alive reuse) ==="
curl -v --next https://example.com --next https://example.com 2>&1 | grep -i "re-using\|connected to" || true
