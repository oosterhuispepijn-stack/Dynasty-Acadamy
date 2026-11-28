#!/usr/bin/env bash
# Builds the browser app into rust/ui/dist (ADR-024): the wasm, its JS glue, index.html, and the
# React app's CSS and public assets unchanged.
#   rust/ui/build.sh [--dev]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$HERE/../.."
. "$HERE/../env.sh"
PROFILE=release; FLAG=--release
if [ "${1:-}" = "--dev" ]; then PROFILE=debug; FLAG=; fi
cd "$HERE"
cargo build $FLAG --target wasm32-unknown-unknown
rm -rf dist && mkdir -p dist
wasm-bindgen --target web --no-typescript --out-dir dist \
  "target/wasm32-unknown-unknown/$PROFILE/dynasty-ui.wasm"
cp index.html dist/
cp "$ROOT/src/index.css" "$ROOT/src/App.css" dist/
cp "$ROOT/public/"* dist/
echo "built $HERE/dist ($(du -h dist/dynasty-ui_bg.wasm | cut -f1) wasm)"
