---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: ["src/components/layout/AppShell.tsx","src/components/player/PlayerBar.tsx","src/components/player/NowPlayingWorkspace.tsx","src/components/player/QueuePanel.tsx","src/components/music/TrackCard.tsx","src/components/music/TrackRow.tsx"]
---

# Surface Brief: Home (`src/app/page.tsx`) & Persistent App Shell

- **Mode**: Operate (music discovery & playback dashboard)
- **Dials**: `ENERGY 2 / RHYTHM 2 / MOTION 1` (plus smooth `.m3-play-morph` state feedback and subtle card hover elevation)
- **Voice**: Indonesian UI labels and controls, clear hierarchy, no AI marketing filler or fabricated data (updated post-audit to `Musik Populer Dunia`, `Koleksi`, `Belum Ada Lagu Diputar`, `Tema Tampilan`)

## Direction contract

- **THESIS**: Present ArcTune as a focused charcoal music dashboard anchored in a single rounded application frame: left navigation rail, spotlight chart showcase plus scrollable catalog grid/shelves in the center, sleek integrated queue/player rail on xl screens, and a full-width docked player strip below. Avoid heavy chunky card outlines everywhere and avoid disconnected full-width text hero banners that crowd above the music artwork.
- **OWN-WORLD**: Deep near-black canvas (`#08090c`) framing a charcoal dark app shell (`#0e1015` main stage, `#15171e` sidebar and elevated cards) with restrained hairline borders (`1px` subtle low-opacity outline variants), green emerald default Material You accent (`#10B981` seed updating all M3 tokens dynamically), crisp off-white typography (`Plus Jakarta Sans` + `JetBrains Mono` durations/clocks), `16px-28px` hierarchy of rounded corners, and a layered spotlight track stage using the live YouTube catalog artwork.
- **STORY**: Returning listeners immediately see chart tracks highlighted in an artwork-first spotlight stage with one-click play, can jump straight to `/search` via the top search bar pill or toggle between `Global` and `Indonesia`, filter tracks by category chips, manage queue/video on the side, and control playback smoothly across route navigation from the integrated bottom dock.
- **FIRST VIEWPORT**: Inside the rounded shell (`max-w-[1440px]` centered frame), the left rail holds the theme-aware `ARC Tune` logo (`arctune-logo-dark.png` / `arctune-logo-light.png`), `Home` / `Cari` / `Library` links, and the `Tema Tampilan` trigger (`240px` width on desktop). The center stage features the sticky `2px` `LinearScrollBar` at the top, a top bar containing the pill link to `/search` (`Cari / Tempel URL`) on the left and the `Global` / `Indonesia` selector on the right, followed by the `Musik Populer Dunia` heading (`h1`) and an overlapping spotlight showcase featuring the top real tracks from `visibleTracks` (with center track title, artist scrim, and rounded Play/Pause morph button), `Kategori` chips row, `Tangga Lagu Dunia` track grid, and `ScrollReveal` shelves below.
- **FORM**: Framed dark audio workstation with spotlight cover carousel and integrated bottom player dock (`1` single-shell unified grid composition). seed: none (pinned) "using the second attached image as the primary visual reference", "Charcoal/near-black dark shell with green default accent, keeping Material You Studio working", "Keep ArcTune's Indonesian labels and all existing controls intact".
- **FINISH**: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
