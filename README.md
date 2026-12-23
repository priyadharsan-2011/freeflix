# FREEFLIX

> **Your Entertainment. Your Library. Your Freedom.**

FREEFLIX is an independently branded, open-source media streaming platform built on the **Jellyfin** media server architecture (`GPL-2.0-or-later`). It combines Jellyfin's battle-tested backend, database, FFmpeg transcoding engine, subtitle pipeline, and REST APIs with a custom, dark-cinematic, Netflix-inspired streaming interface.

> **Legal Notice:** FREEFLIX is a derivative open-source fork based on [Jellyfin](https://github.com/jellyfin/jellyfin) and [jellyfin-web](https://github.com/jellyfin/jellyfin-web). It is **not** officially affiliated with, endorsed by, or sponsored by the Jellyfin project. All upstream licenses, copyright notices, and contributor lists are preserved — see [NOTICE.md](./NOTICE.md) and `server/LICENSE`.

---

## Architecture Overview

```text
freeflix/
├── server/          # Fork of jellyfin/jellyfin (.NET 10 backend, FFmpeg HLS engine, SQLite DB, APIs)
│   └── Jellyfin.Api/Controllers/FreeflixController.cs   # /Freeflix/Info, /Register, /Settings
├── web/             # Fork of jellyfin/jellyfin-web (rebranded manifest & index metadata)
├── freeflix-ui/     # Bespoke FREEFLIX React + TypeScript + Vite cinematic streaming client
├── brand/           # Original FREEFLIX vector logo, brand mark, favicon, and design tokens
├── scripts/         # Linux (start-freeflix.sh) and Windows (start-freeflix.ps1) launchers
├── Dockerfile       # Multi-stage production container image (.NET 10 + Node 22 + FFmpeg)
├── docker-compose.yml
└── NOTICE.md        # GPL-2.0-or-later license preservation & attribution
```

## Key Features

- **Account System & Profiles:** First-run admin setup wizard, **self-registration** (`/Freeflix/Register`), Sign In, and Netflix-style **Profile Switcher**
- **Cinematic Homepage:** Featured movie hero banner carousel, **Continue Watching**, **Trending Movies**, **Recently Added**, **Popular Movies**, **TV Shows**, and **Categories & Genres**
- **Full Navigation:** Home, Movies, TV Shows, My Library (All / Continue Watching / Watch History), Favourites, Settings, and Admin Dashboard
- **Search & Filtering:** Instant search across catalog plus Genre, Year, and Sort filters (Title, Recently Added, Release Date, Top Rated)
- **Rich Playback Engine (`hls.js` + Jellyfin FFmpeg):**
  - Original Direct Play (`/Videos/{id}/stream`) and adaptive/capped HLS transcoding (`/Videos/{id}/master.m3u8`)
  - **Video Quality Selection:** Original, 1080p, 720p, 480p, 360p
  - **Multiple Audio Tracks:** Switch between embedded audio streams
  - **Subtitles:** External & embedded WebVTT tracks served via Jellyfin APIs
  - **Playback Sync:** Automatic progress reporting so Continue Watching & Watch History persist in the server database
  - **Cast & Remote Playback:** Remote-control connected Jellyfin/DLNA/Cast sessions via `/Sessions`
  - Keyboard shortcuts (`Space`/`K`, `←`/`→`, `M`, `F`, `Esc`), playback speed, and Picture-in-Picture
- **Admin Dashboard:** Overview metrics, User management (add/delete/toggle admin), Media Library management (add/remove/scan), Active Sessions monitor, Scheduled Tasks runner, Server Logs viewer, and FREEFLIX branding/self-registration settings
- **API Compatibility:** 100% of upstream Jellyfin REST endpoints preserved; Swagger UI available at `/api-docs/swagger`

## Quick Start

### Prerequisites
- [.NET 10 SDK](https://dotnet.microsoft.com/)
- [Node.js 22+](https://nodejs.org/)
- [FFmpeg](https://ffmpeg.org/) (`ffmpeg` & `ffprobe`)

### Linux / macOS
```bash
chmod +x scripts/start-freeflix.sh
./scripts/start-freeflix.sh
```
Open `http://localhost:8096/web/` in your browser.

### Windows (PowerShell)
```powershell
.\scripts\start-freeflix.ps1
```
Open `http://localhost:8096/web/` in your browser.

### Docker Compose
```bash
docker compose up --build -d
```
Mount your media folders under `./media` (or edit `docker-compose.yml`), then visit `http://localhost:8096/web/`.

## Custom FREEFLIX Endpoints

| Endpoint | Auth | Description |
| --- | --- | --- |
| `GET /Freeflix/Info` | Public | Brand name, tagline, self-registration flag, and attribution |
| `POST /Freeflix/Register` | Public (configurable) | Registers a new non-admin member account |
| `GET /Freeflix/Settings` | Admin | Retrieves persisted FREEFLIX branding & registration settings |
| `POST /Freeflix/Settings` | Admin | Updates server display name, tagline, and self-registration toggle |

## Security & Configuration

- Disable public self-registration by setting `FREEFLIX_ALLOW_REGISTRATION=false` or toggling it inside **Admin Dashboard → Branding**.
- Default data directory is `./data` (or `/config` in Docker), storing SQLite DB, user profiles, watch history, and `config/freeflix.json`.

## License

Licensed under **GNU GPL v2.0 or later**. See [NOTICE.md](./NOTICE.md) and `server/LICENSE`.
