#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SERVER_DLL="$ROOT_DIR/server/Jellyfin.Server/bin/Release/net10.0/jellyfin.dll"
WEB_DIR="$ROOT_DIR/freeflix-ui/dist"
DATA_DIR="${FREEFLIX_DATA_DIR:-$ROOT_DIR/data}"
CACHE_DIR="${FREEFLIX_CACHE_DIR:-$ROOT_DIR/cache}"
FFMPEG_BIN="${FFMPEG_BIN:-$(command -v ffmpeg || echo /usr/bin/ffmpeg)}"

if [ ! -f "$SERVER_DLL" ]; then
  echo "Building FREEFLIX server..."
  dotnet build "$ROOT_DIR/server/Jellyfin.Server/Jellyfin.Server.csproj" -c Release
fi

if [ ! -d "$WEB_DIR" ]; then
  echo "Building FREEFLIX web client..."
  (cd "$ROOT_DIR/freeflix-ui" && npm install && npm run build)
fi

mkdir -p "$DATA_DIR" "$CACHE_DIR"

echo "Starting FREEFLIX on http://localhost:8096/web/"
exec dotnet "$SERVER_DLL" \
  --datadir "$DATA_DIR" \
  --cachedir "$CACHE_DIR" \
  --webdir "$WEB_DIR" \
  --ffmpeg "$FFMPEG_BIN"
