#!/usr/bin/env bash
# Lance le site en local avec rechargement automatique : ./start.sh [port]   (défaut 8765)
# Ctrl-C pour arrêter.
cd "$(dirname "$0")"
exec python3 tools/devserver.py "${1:-8765}"
