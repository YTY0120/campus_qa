#!/bin/zsh
set -e
cd "${0:A:h:h}"
if .venv/bin/python scripts/check_running.py logistics; then
  exit 0
else
  check_code=$?
  if [[ "$check_code" != 1 ]]; then exit "$check_code"; fi
fi
exec .venv/bin/python -m uvicorn logistics.main:app --host 127.0.0.1 --port 8010 --workers 1
