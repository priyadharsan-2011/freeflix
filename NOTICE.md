# Open-Source License Notice & Attribution

## FREEFLIX

**FREEFLIX** (*"Your Entertainment. Your Library. Your Freedom."*) is an independently branded open-source media streaming platform derived from the **Jellyfin** project (`https://github.com/jellyfin/jellyfin` and `https://github.com/jellyfin/jellyfin-web`).

## License

- All code derived from `jellyfin/jellyfin` and `jellyfin/jellyfin-web` remains licensed under the **GNU General Public License v2.0 or later (GPL-2.0-or-later)** (with individual libraries carrying their upstream license declarations, e.g., GPL-3.0-only where specified in upstream `.csproj` files).
- Full license text is preserved verbatim in `server/LICENSE` and `web/LICENSE`.
- Upstream contributor acknowledgements are preserved verbatim in `server/CONTRIBUTORS.md` and `web/CONTRIBUTORS.md`.
- Original modifications introduced by FREEFLIX (`server/Jellyfin.Api/Controllers/FreeflixController.cs`, branding assets under `brand/`, and the React/Vite streaming client under `freeflix-ui/`) are likewise provided under **GPL-2.0-or-later**.

## Trademark & Non-Affiliation Notice

- **Jellyfin** is a trademark of the Jellyfin project.
- **FREEFLIX** is **not** officially affiliated with, endorsed by, or sponsored by the Jellyfin project or its maintainers.
- All original FREEFLIX brand marks, logos, and tagline are distinct from Jellyfin branding while preserving required copyright and attribution notices.

## Summary of Modifications vs. Upstream Jellyfin

1. Added `server/Jellyfin.Api/Controllers/FreeflixController.cs` providing:
   - `GET /Freeflix/Info` (public branding, attribution, and registration status)
   - `POST /Freeflix/Register` (configurable standard non-admin account self-registration)
   - `GET/POST /Freeflix/Settings` (administrator branding and registration toggle)
2. Updated `server/Jellyfin.Server/Properties/AssemblyInfo.cs` product metadata while retaining upstream copyright notices.
3. Rebranded Swagger/OpenAPI and ReDoc titles (`ApiServiceCollectionExtensions.cs`, `ApiApplicationBuilderExtensions.cs`) to **Freeflix API** while preserving full API compatibility.
4. Rebranded `server/Jellyfin.Server/ServerSetupApp/index.mstemplate.html` startup screen with the FREEFLIX SVG logo, tagline, and obsidian/crimson theme.
5. Rebranded `web/src/manifest.json` and `web/src/index.html` metadata.
6. Added the new responsive cinematic React + TypeScript + Vite web streaming application (`freeflix-ui/`) featuring Netflix-inspired original layout, HLS transcoding quality selection, audio/subtitle track switching, watch progress sync, user profiles, self-registration, and built-in Admin Dashboard.
7. Added Docker packaging (`Dockerfile`, `docker-compose.yml`), cross-platform startup scripts (`scripts/`), and brand assets (`brand/`).
