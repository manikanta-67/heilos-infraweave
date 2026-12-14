#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [ -d "$ROOT/frontend/node_modules" ]; then
  (cd "$ROOT/frontend" && npm run build)
else
  echo "React production build not run: frontend/node_modules is absent."
  echo "The dependency-free browser app is in frontend/public/ and can be served directly."
fi
"$ROOT/scripts/test.sh"
