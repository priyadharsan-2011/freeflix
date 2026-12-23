$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $PSScriptRoot
$ServerDll = Join-Path $RootDir "server\Jellyfin.Server\bin\Release\net10.0\jellyfin.dll"
$WebDir = Join-Path $RootDir "freeflix-ui\dist"
$DataDir = if ($env:FREEFLIX_DATA_DIR) { $env:FREEFLIX_DATA_DIR } else { Join-Path $RootDir "data" }
$CacheDir = if ($env:FREEFLIX_CACHE_DIR) { $env:FREEFLIX_CACHE_DIR } else { Join-Path $RootDir "cache" }
$FfmpegBin = if ($env:FFMPEG_BIN) { $env:FFMPEG_BIN } else { "ffmpeg" }

if (-not (Test-Path $ServerDll)) {
    Write-Host "Building FREEFLIX server..."
    dotnet build (Join-Path $RootDir "server\Jellyfin.Server\Jellyfin.Server.csproj") -c Release
}

if (-not (Test-Path $WebDir)) {
    Write-Host "Building FREEFLIX web client..."
    Push-Location (Join-Path $RootDir "freeflix-ui")
    npm install
    npm run build
    Pop-Location
}

New-Item -ItemType Directory -Force -Path $DataDir, $CacheDir | Out-Null

Write-Host "Starting FREEFLIX on http://localhost:8096/web/"
dotnet $ServerDll `
    --datadir $DataDir `
    --cachedir $CacheDir `
    --webdir $WebDir `
    --ffmpeg $FfmpegBin
