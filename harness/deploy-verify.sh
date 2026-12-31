#!/usr/bin/env bash
# deploy-verify.sh — THE DEPLOY WITNESS (Phase 47). Polls BOTH
# doors' version.json (cache-busted, no-cache) until both serve
# the expected shell, or a sane timeout declares the lag honestly.
# Deploy lag is real (Phases 40–43): a stale answer mid-window is
# reported as what it is — still waiting — never as failure of
# the site, and never waved through as success either.
# Usage: harness/deploy-verify.sh [expected-shell] [timeout-seconds]
#        expected-shell defaults to version.json's; timeout 480.
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
EXPECTED="${1:-$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).shell)' "$ROOT/docs/version.json")}"
TIMEOUT="${2:-480}"
INTERVAL=15

DOOR_NAMES=("GitHub Pages" "Firebase Hosting")
DOOR_URLS=("https://citoria11.github.io/la-liga-del-desayuno/version.json" "https://la-liga-del-desayuno.web.app/version.json")

served_shell() { # $1 = url -> prints the shell number served, or "?"
  local body
  body="$(curl -s --max-time 10 -H 'Cache-Control: no-cache' -H 'Pragma: no-cache' "$1?rv=$RANDOM$(date +%s)" 2>/dev/null)"
  echo "$body" | grep -o '"shell"[[:space:]]*:[[:space:]]*[0-9]*' | grep -o '[0-9]*$' || true
}

declare -a DONE_AT=("" "")
START=$SECONDS
echo "deploy-verify: expecting shell $EXPECTED on both doors (timeout ${TIMEOUT}s)"
while :; do
  ELAPSED=$((SECONDS - START))
  ALL_DONE=1
  for i in 0 1; do
    if [ -z "${DONE_AT[$i]}" ]; then
      S="$(served_shell "${DOOR_URLS[$i]}")"
      [ -z "$S" ] && S="?"
      if [ "$S" = "$EXPECTED" ]; then
        DONE_AT[$i]=$ELAPSED
        echo "  ${DOOR_NAMES[$i]}: shell $S after ${ELAPSED}s ✓"
      else
        ALL_DONE=0
        echo "  ${DOOR_NAMES[$i]}: serving ${S} at ${ELAPSED}s (waiting for $EXPECTED)"
      fi
    fi
  done
  [ "$ALL_DONE" = "1" ] && break
  [ "$ELAPSED" -ge "$TIMEOUT" ] && break
  sleep $INTERVAL
done

echo "deploy-verify — final state:"
FAIL=0
for i in 0 1; do
  if [ -n "${DONE_AT[$i]}" ]; then
    echo "  ${DOOR_NAMES[$i]}: shell $EXPECTED confirmed after ${DONE_AT[$i]}s"
  else
    S="$(served_shell "${DOOR_URLS[$i]}")"; [ -z "$S" ] && S="?"
    echo "  ${DOOR_NAMES[$i]}: STILL serving ${S} after ${TIMEOUT}s (expected $EXPECTED) — deploy lag or a failed deploy; the door is reported as it stands"
    FAIL=1
  fi
done
[ "$FAIL" = "0" ] && echo "deploy-verify: BOTH DOORS LIVE at shell $EXPECTED" || echo "deploy-verify: NOT SETTLED (see above)"
exit $FAIL
