#!/usr/bin/env bash
# macOS でダブルクリックして起動するためのラッパーです。
set -euo pipefail
cd "$(dirname "$0")"
exec ./run.sh "$@"
