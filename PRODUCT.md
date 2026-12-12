# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Personal streaming listener and a close circle of friends browsing charts, searching songs or pasting YouTube links, organizing local playlists, and sharing playlists without signing into accounts.

## Product Purpose

ArcTune provides an ad-free streaming interface over the official YouTube IFrame Player API, delivering chart discovery, quota-efficient YouTube search/URL playback, local browser playlists, and Material You color theming at zero hosting or infrastructure cost.

## Positioning

A zero-account, zero-ad-overlay YouTube music client built on Next.js App Router with official YouTube embed compliance (`>=200x200px`), URL oEmbed direct resolution, client-side compressed playlist sharing (`/share?p=...`), and real-time `@material/material-color-utilities` color extraction from playing track artwork.

## Operating Context

- Accessed on desktop monitors, laptops, tablets, and mobile phones across `main` pages: Home (`/`), Search (`/search`), Library (`/library`), Playlist Detail (`/playlist/[id]`), and Shared Playlist (`/share`).
- All playlist data, liked tracks, play history, and theme settings persist locally in `localStorage` with JSON export/import backup.
- Runs on Vercel Hobby free tier with server-cached `/api/youtube/*` endpoints (`YOUTUBE_API_KEY` optional with curated Global catalog + oEmbed fallback).

## Capabilities and Constraints

- Existing routes (`/` Home, `/search` Cari, `/library` Library, `/playlist/[id]`, `/share`) and their destinations must remain unchanged.
- Home region chart toggle (`Global` US / `Indonesia` ID), category filter chips, curated shelves, and `Diputar Terakhir` must remain functional without invented tracks or metrics.
- Persistent `YouTubeFrame` (`>=200x200px` when active) and interactive `QueuePanel` must remain mounted across route navigation inside `AppProviders` / `AppShell`.
- Player controls (`Play/Pause`, `Previous`, `Next`, `Shuffle`, `Repeat`, `Seek`, `Volume/Mute`, mobile Now Playing sheet trigger, keyboard shortcuts `Space`, `ArrowLeft`, `ArrowRight`, `M`, `Shift+N`, `Shift+P`) must retain existing behavior, ARIA attributes, and `.m3-play-morph` circle/rounded-square state transitions.
- Theme picker modal (`ThemePickerModal`, labeled `Tema Tampilan` / `Tema & Warna`) must remain interactive across adaptive track colors (`Ikuti sampul lagu`), presets, custom hex, tonal variants, and `Dark Mode` / `Light Mode` switching (with automatic theme-matched `ARC Tune` logo assets).

## Brand Commitments

- **Name & Identity**: ARC Tune (`ARC Tune | Musik Bebas Iklan`), retaining natural Indonesian UI copy (`Musik Populer Dunia`, `Musik Populer Indonesia`, `Cari`, `Library`, `Koleksi Saya`, `Belum Ada Lagu Diputar`, etc.) and official dark/light `ARC Tune` PNG wordmark assets.
- **Color Direction**: Charcoal and near-black dark shell with refined green primary accent by default, adapting harmoniously through Material You tokens (`#0e0f13`–`#181a20` charcoal layers + emerald/green default seed) while keeping `Light M3`, presets, and cover-art adaptation functional.

## Evidence on Hand

- Curated seed catalog in `src/lib/youtube/seeds.ts` (`CURATED_GLOBAL_TRACKS`, `CURATED_SHELVES`) plus live `/api/youtube/discover`, `/api/youtube/search`, `/api/youtube/resolve`, `/api/youtube/palette`.
- Existing automated test suites covering unit logic (`tests/unit/`), components (`tests/components/`), API routes (`tests/api/`), and Chrome browser flows (`e2e/arctune.spec.ts`).

## Product Principles

1. **Strict presentation purity**: Transform layout, composition, spacing, typography, and dark charcoal styling without altering playback engines, API routes, state reducers, or storage schemas.
2. **Official embed & interaction fidelity**: Keep controls fast, keyboard-accessible, >=44px touch targets on interactive elements, and YouTube embed compliant across every breakpoint.
3. **Calm visual hierarchy**: Lead with music artwork and playback flow inside a unified rounded dashboard frame, keeping navigation, categories, and queue effortless to scan.

## Accessibility & Inclusion

- WCAG 2.1 AA minimum text contrast (4.5:1 normal text, 3:1 large text) and 3:1 non-text UI boundary contrast across Dark M3 and Light M3 themes.
- Full keyboard navigation (`Tab`, `Enter`, `Space`, `Escape` on dialogs/sheets), visible `:focus-visible` rings, `cursor: pointer` affordances, and `prefers-reduced-motion` support.
