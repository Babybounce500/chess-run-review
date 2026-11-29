#!/usr/bin/env bash
# Führt einen Browser-Lauf unter der gemeinsamen Sperre aus:  bash tests/with-lock.sh node tests/browser-test.mjs
LOCK="E:/0-GAmes/MONOLITH-GAMES/.browser-test-lock"
export NODE_PATH="${NODE_PATH:-E:/0-GAmes/MONOLITH-GAMES/monolith-gridiron/node_modules}"
for i in $(seq 1 900); do
  if mkdir "$LOCK" 2>/dev/null; then
    trap 'rmdir "$LOCK"' EXIT
    "$@"
    exit $?
  fi
  node -e "setTimeout(()=>{},2000)"
done
echo "Browser-Sperre wurde nicht frei" >&2
exit 2
