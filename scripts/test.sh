#!/usr/bin/env bash
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="$ROOT/verification/test-results.txt"
mkdir -p "$ROOT/verification"
: > "$OUT"
run_check() { local label="$1"; shift; echo "== $label ==" | tee -a "$OUT"; ("$@") 2>&1 | tee -a "$OUT"; local rc=${PIPESTATUS[0]}; echo "EXIT_CODE=$rc" | tee -a "$OUT"; return "$rc"; }
FAILED=0
run_check 'Frontend JavaScript + TypeScript engine tests' bash -lc "cd '$ROOT/frontend' && npm run test:core && npm run typecheck:core && node --check public/app.js" || FAILED=1
run_check 'Python analytics tests' bash -lc "cd '$ROOT/python-engine' && PYTHONPATH=. python3 -m unittest discover -s tests -v" || FAILED=1
run_check 'Go tests' bash -lc "cd '$ROOT/go-tools' && go test ./..." || FAILED=1
if command -v cargo >/dev/null 2>&1; then run_check 'Rust tests' bash -lc "cd '$ROOT/rust-engine' && cargo test" || FAILED=1; else echo '== Rust tests == SKIPPED: cargo/rustc not installed in this environment.' | tee -a "$OUT"; fi
exit "$FAILED"
