#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [[ ! -d node_modules ]]; then
  npm ci
fi

npm run build
mkdir -p bin data
(cd server && CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o ../bin/pd2-server .)
echo "built: dist/ and bin/pd2-server"
