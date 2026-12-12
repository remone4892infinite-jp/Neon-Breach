#!/usr/bin/env bash
# NEON BREACH 起動スクリプト（Linux / macOS）
# 実際のブラウザ検出とサーバー起動は、全OS共通の run.py が行います。
set -euo pipefail
cd "$(dirname "$0")"

if command -v python3 >/dev/null 2>&1; then
  PYTHON=python3
elif command -v python >/dev/null 2>&1; then
  PYTHON=python
else
  echo "Python 3 が見つかりません。Python 3.9 以上をインストールしてください。"
  exit 1
fi

exec "$PYTHON" run.py "$@"
