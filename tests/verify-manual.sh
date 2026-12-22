#!/usr/bin/env bash
set -euo pipefail
if [[ $# == 0 ]]; then
  exec node "$(dirname "$0")/manual-server.js" bash
fi
api="http://127.0.0.1:$1/api"
stock() {
  curl -fsS "$api/products" | node -e '
    const p = JSON.parse(require("fs").readFileSync(0)).find(p => p.id === 6);
    console.log("stock=" + p.stock + " sellable=" + p.sellable);
    if (p.stock !== Number(process.argv[1]) || p.sellable !== p.stock) process.exit(1);
  ' "$1"
}
post() {
  curl -sS -H 'Content-Type: application/json' -d "$2" -w '\n%{http_code}' "$api/orders$1"
}
body='{"items":[{"id":6,"qty":1}]}'
stock 1
sale=$(post "" "$body")
[[ "$sale" == *201 ]]
id=$(printf '%s' "$sale" | node -e 'console.log(JSON.parse(require("fs").readFileSync(0,"utf8").slice(0,-4)).id)')
echo "Sale 201 order=$id"
stock 0
[[ $(post "" "$body") == *409 ]]
echo "Oversell 409"
[[ $(post "/$id/cancel" '{}') == *200 ]]
echo "Cancel 200"
stock 1
[[ $(post "/$id/cancel" '{}') == *400 ]]
echo "Retry 400"
stock 1
