#!/usr/bin/env bash
# Record one engine unit per ADR-009: real calls from the Vitest suite and from a short
# engine workload, re-run under the pinned clock and random numbers.
#   rust/record-unit.sh rust/<unit>-rs [extra.jsonl]
set -euo pipefail
ROOT="C:/Users/pepijn.oh/Dynasty-Acadamy"
CRATE="$1"; EXTRA="${2:-}"
. "$(dirname "$0")/env.sh"
mkdir -p "$CRATE/inputs"
# 1. Calls the unit tests make.
rust-anything record "$CRATE" --count 0 --from-tests -- \
  node "$ROOT/node_modules/vitest/vitest.mjs" run --root "$ROOT" tests/unit >/dev/null 2>&1 || true
cp "$CRATE/test-inputs.jsonl" "$CRATE/inputs/tests.jsonl" 2>/dev/null || : > "$CRATE/inputs/tests.jsonl"
# 2. Calls a short real workload makes (1 season, 20 matches).
rust-anything record "$CRATE" --count 0 --from-tests -- \
  node --import "file:///$ROOT/bench/ext-hook.mjs" "$ROOT/bench/simulate.mjs" 1 20 >/dev/null 2>&1 || true
cp "$CRATE/test-inputs.jsonl" "$CRATE/inputs/workload.jsonl" 2>/dev/null || : > "$CRATE/inputs/workload.jsonl"
# 3. Merge (first occurrence wins) and record from the merged inputs.
cat "$CRATE/inputs/tests.jsonl" "$CRATE/inputs/workload.jsonl" ${EXTRA:+"$EXTRA"} \
  | awk '!seen[$0]++' > "$CRATE/inputs/merged.jsonl"
node "$(dirname "$0")/tools/cap-inputs.mjs" "$CRATE/inputs/merged.jsonl" "$CRATE/inputs/all.jsonl" "${CAP:-150}"
rm -f "$CRATE/inputs/merged.jsonl"
rm -f "$CRATE/test-inputs.jsonl"
rust-anything record "$CRATE" --count 0 --inputs "$CRATE/inputs/all.jsonl" \
  --pin-clock --float-tolerance 1e-9
node "$(dirname "$0")/tools/patch-pinned.mjs" >/dev/null
