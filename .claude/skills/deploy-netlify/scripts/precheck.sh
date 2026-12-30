#!/usr/bin/env bash
# Pre-deploy checks: content + types in parallel, then production build. Run from the repo root.
set -uo pipefail
BASELINE_ERRORS=10   # type errors already in the repo (Dec 2026); lower it as they get fixed
here="$(cd "$(dirname "$0")" && pwd)"
[ -f astro.config.mjs ] || { echo "FAIL run from the repo root"; exit 1; }
tmp="$(mktemp -d)"; cfg="tsconfig.precheck.$$.json"
trap 'rm -rf "$tmp" "$cfg"' EXIT
fail=0

# The generated Tina admin bundle makes `astro check` slow and unreadable: exclude it.
echo '{"extends":"./tsconfig.json","exclude":["dist","public/admin","tina/__generated__",".worktrees",".opencode"]}' > "$cfg"
node "$here/../../festival-edition/scripts/check-content.mjs" > "$tmp/content" 2>&1 & content=$!
npx astro check --tsconfig "$cfg" > "$tmp/types" 2>&1 & types=$!

wait "$content"; rc=$?; cat "$tmp/content"; [ $rc -eq 0 ] || fail=1
wait "$types"
sed $'s/\x1b\\[[0-9;]*m//g' "$tmp/types" > "$tmp/types.txt"
n="$(sed -nE 's/^- ([0-9]+) errors?.*/\1/p' "$tmp/types.txt" | tail -1)"
if [ -z "$n" ]; then echo "FAIL types: astro check did not finish"; tail -20 "$tmp/types.txt"; fail=1
elif [ "$n" -gt "$BASELINE_ERRORS" ]; then echo "FAIL types: $n errors (baseline $BASELINE_ERRORS)"; grep ' error ' "$tmp/types.txt" | cut -c1-200; fail=1
else echo "OK   types: $n errors (baseline $BASELINE_ERRORS)"; fi

# Netlify builds in UTC; concert times depend on it.
if TZ=UTC npm run build > "$tmp/build" 2>&1; then echo "OK   build: $(grep -oE '[0-9]+ page\(s\) built' "$tmp/build")"
else echo "FAIL build"; tail -40 "$tmp/build"; fail=1; fi
[ $fail -eq 0 ] && echo "READY" || echo "NOT READY"
exit $fail
