#!/bin/sh
# Runs the project's ./bin/k6 if it exists, otherwise the k6 on PATH (e.g. in CI).
set -e
if [ -x ./bin/k6 ]; then
  exec ./bin/k6 "$@"
elif command -v k6 >/dev/null 2>&1; then
  exec k6 "$@"
else
  echo "k6 not found. Install it (https://grafana.com/docs/k6/latest/set-up/install-k6/) or put the binary at ./bin/k6." >&2
  exit 127
fi
