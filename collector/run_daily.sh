#!/bin/zsh
# Relevé quotidien : collecte des salles, export, puis reconstruction du tableau de bord.
# Lancé par launchd (voir com.scenearmonie.collect.plist) à heure creuse.
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOG="$ROOT/data/logs/$(date +%Y-%m-%d).log"
mkdir -p "$ROOT/data/logs"
export PATH="$HOME/.nvm/versions/node/v24.19.0/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
{
  echo "=== relevé du $(date '+%Y-%m-%d %H:%M')"
  cd "$ROOT/collector" && uv run collect.py
  cd "$ROOT/web" && npm run build --silent
  echo "=== fin $(date '+%H:%M')"
} >> "$LOG" 2>&1
