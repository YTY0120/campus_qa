#!/bin/zsh
set -eu
project_dir="$(cd "$(dirname "$0")/.." && pwd)"
node_dir="/Users/mac/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin"
if ! command -v node >/dev/null 2>&1; then
  if [[ -x "$node_dir/node" ]]; then export PATH="$node_dir:$PATH"; else print '请先安装 Node.js 22 或更新版本。'; exit 1; fi
fi
if [[ "${1:-dev}" != build ]]; then
  check_kind=frontend
  if [[ "${1:-dev}" == preview ]]; then check_kind=preview; fi
  if "$project_dir/.venv/bin/python" "$project_dir/scripts/check_running.py" "$check_kind"; then
    exit 0
  else
    check_code=$?
    if [[ "$check_code" != 1 ]]; then exit "$check_code"; fi
  fi
fi
cd "$project_dir/frontend"
if [[ ! -f node_modules/vite/bin/vite.js ]]; then print '请先在 frontend 中安装项目依赖。'; exit 1; fi
case "${1:-dev}" in
  dev) exec node node_modules/vite/bin/vite.js --host 127.0.0.1 ;;
  preview) exec node node_modules/vite/bin/vite.js preview --host 127.0.0.1 ;;
  build) node node_modules/vue-tsc/bin/vue-tsc.js --noEmit; exec node node_modules/vite/bin/vite.js build ;;
  *) print '用法：zsh scripts/start_frontend.sh [dev|build|preview]'; exit 1 ;;
esac
