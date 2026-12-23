# ==============================================================================
# FREEFLIX Media Streaming Platform — Multi-Stage Dockerfile
# Powered by Jellyfin open-source media server (GPL-2.0-or-later)
# ==============================================================================

# Stage 1: Build FREEFLIX Web UI
FROM node:22-bookworm-slim AS web-builder
WORKDIR /src/freeflix-ui
COPY freeflix-ui/package*.json ./
RUN npm ci
COPY freeflix-ui/ ./
RUN npm run build

# Stage 2: Build FREEFLIX Server (.NET 10)
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS server-builder
WORKDIR /src/server
COPY server/ ./
RUN dotnet publish Jellyfin.Server/Jellyfin.Server.csproj \
    -c Release \
    -o /out/server \
    --self-contained false

# Stage 3: Runtime Image
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends \
      ffmpeg \
      libfontconfig1 \
      libfreetype6 \
      libgomp1 \
      curl \
    && rm -rf /var/lib/apt/lists/*

ENV FREEFLIX_DATA_DIR=/config \
    FREEFLIX_CACHE_DIR=/cache \
    FREEFLIX_ALLOW_REGISTRATION=true \
    JELLYFIN_WEB_DIR=/app/freeflix-web \
    PORT=8096

WORKDIR /app
COPY --from=server-builder /out/server /app/server
COPY --from=web-builder /src/freeflix-ui/dist /app/freeflix-web
COPY NOTICE.md /app/NOTICE.md
COPY server/LICENSE /app/LICENSE

RUN mkdir -p /config /cache /media

VOLUME ["/config", "/cache", "/media"]
EXPOSE 8096

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD curl -fsS "http://127.0.0.1:${PORT:-8096}/health" || exit 1

ENTRYPOINT ["sh", "-c", "export ASPNETCORE_URLS=\"http://+:${PORT:-8096}\"; exec dotnet /app/server/jellyfin.dll --datadir /config --cachedir /cache --webdir /app/freeflix-web --ffmpeg /usr/bin/ffmpeg"]
