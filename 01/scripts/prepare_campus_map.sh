#!/bin/zsh
# Rebuild the map background without changing manually annotated coordinates.
set -eu
project_dir="$(cd "$(dirname "$0")/.." && pwd)"
command -v pdftoppm >/dev/null || { print '需要 Poppler 的 pdftoppm 才能重新生成底图；已有图片可直接使用。'; exit 1; }
mkdir -p "$project_dir/frontend/public/maps"
pdftoppm -f 1 -singlefile -scale-to 3000 -jpeg -jpegopt quality=90 "$project_dir/data/maps/source/tongzhou.pdf" "$project_dir/frontend/public/maps/tongzhou"

pdftoppm -f 2 -l 2 -singlefile -scale-to 3000 -jpeg -jpegopt quality=90 "$project_dir/data/maps/source/zhongguancun.pdf" "$project_dir/frontend/public/maps/zhongguancun"
