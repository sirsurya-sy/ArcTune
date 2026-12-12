---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: ["src/components/layout/AppShell.tsx","src/components/player/PlayerBar.tsx","src/components/player/NowPlayingWorkspace.tsx","src/components/player/QueuePanel.tsx","src/components/music/TrackCard.tsx","src/components/music/TrackRow.tsx"]
---

# Surface Brief: Home (`src/app/page.tsx`) & Persistent App Shell

- **Mode**: Operate (music discovery & playback dashboard)
- **Dials**: `ENERGY 2 / RHYTHM 2 / MOTION 1` (plus smooth `.m3-play-morph` state feedback and subtle card hover elevation)
- **Voice**: Bilingual UI labels defaulting to English (`en`) with an interactive `EN`/`ID` header switcher, clean direct hierarchy, zero marketing subtitles under headings

## Direction contract

- **THESIS**: Present ARC Tune in Light Mode by default (with Dark Mode via `Settings`) inside a clean single-shell frame: left navigation rail (`Home`, `Categories`, `Artists`, expandable `Playlists`, and bottom `Settings`), global top search bar with instant live typing preview + `EN`/`ID` toggle, clean region chart stage (`<h1>` + region switch, shadowless `TrackSpotlight` fixed on chart tracks, category filter grid, shelves), persistent right player & deduplicated mood-matched Up Next queue rail, and bottom playback dock.
- **OWN-WORLD**: Clean soft sage-tinted Light M3 surfaces by default (`#f5fbf6` stage, `#eff5f0` sidebar, `#006c49` emerald primary) with deep charcoal Dark M3 toggle, hairline borders, crisp `Plus Jakarta Sans` + `JetBrains Mono` typography, and official theme-matched `ARC Tune` black/white wordmark logos.
- **STORY**: Visitors immediately type into the top search bar from any page to see accurate instant previews without pressing Enter, browse charts by region/category/artist, organize playlists directly in the expandable sidebar, play songs with seamless end-of-track auto-advance and mood-matched Up Next recommendations, and switch languages or themes at any time.
- **FIRST VIEWPORT**: Inside the shell, the left rail displays the black `ARC Tune` logo (Light Mode), `Home`, `Categories`, `Artists`, `Playlists` (`/library` with expandable saved playlists when created), and `Settings` at the bottom. The top utility bar houses the live `GlobalSearchBar` and `EN`/`ID` language pill. Home opens cleanly with `Global Popular Music` (`<h1>`) + `Global`/`Indonesia` pills (no subtitle), followed by the shadow-free overlapping `TrackSpotlight`, `Categories` filter row, and `Global Charts` track grid.
- **FORM**: Framed dark audio workstation with spotlight cover carousel and integrated bottom player dock (`1` single-shell unified grid composition). seed: none (pinned) "using the second attached image as the primary visual reference", "Charcoal/near-black dark shell with green default accent, keeping Material You Studio working", "Keep ArcTune's Indonesian labels and all existing controls intact".
- **FINISH**: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
