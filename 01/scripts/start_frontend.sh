#!/usr/bin/env sh
set -eu
project_dir=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$project_dir/frontend"

usage() {
  echo '用法：sh scripts/start_frontend.sh [dev|build|preview|build:insights] [Vite 参数...]'
}

case "${1:-dev}" in
  -h|--help) usage; exit 0 ;;
  dev|build|preview|build:insights) mode=${1:-dev}; if [ "$#" -gt 0 ]; then shift; fi ;;
  -*) mode=dev ;;
  *) usage >&2; exit 1 ;;
esac

# The duplicate-service check knows only the default host and port.
if [ "$#" -eq 0 ] && { [ "$mode" = dev ] || [ "$mode" = preview ]; }; then
  python_bin=${CAMPUS_PYTHON:-"$project_dir/.venv/bin/python"}
  if [ -z "${CAMPUS_PYTHON:-}" ] && [ ! -x "$python_bin" ]; then
    python_bin=python3
  fi
  if command -v "$python_bin" >/dev/null 2>&1; then
    kind=frontend
    if [ "$mode" = preview ]; then kind=preview; fi
    if "$python_bin" "$project_dir/scripts/check_running.py" "$kind"; then
      exit 0
    else
      status=$?
      if [ "$status" -ne 1 ]; then exit "$status"; fi
    fi
  fi
fi

if [ ! -f node_modules/vite/bin/vite.js ]; then
  echo '请先在 frontend 目录运行 pnpm install --frozen-lockfile 安装依赖。' >&2
  exit 1
fi

if command -v pnpm >/dev/null 2>&1; then
  exec pnpm run "$mode" "$@"
fi
if command -v npm >/dev/null 2>&1; then
  exec npm run "$mode" -- "$@"
fi
echo '请将 pnpm 或 npm 添加到 PATH。' >&2
exit 1
