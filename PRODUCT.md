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

- Accessed on desktop monitors, laptops, tablets, and mobile phones across `main` pages: Home (`/`), Categories (`/categories`), Artists (`/artists`), Library (`/library`), Playlist Detail (`/playlist/[id]`), and Shared Playlist (`/share`), with an always-accessible top `GlobalSearchBar` for instant preview without leaving the current page.
- All playlist data, liked tracks, play history, language preference (`en` / `id`), and theme settings (`light` default) persist locally in `localStorage` with JSON export/import backup.
- Runs on Vercel Hobby free tier with server-cached `/api/youtube/*` endpoints (`YOUTUBE_API_KEY` optional with curated Global catalog + oEmbed fallback).

## Capabilities and Constraints

- Sidebar navigation comprises `Home` (`/`), `Categories` (`/categories`), `Artists` (`/artists`), expandable `Playlists` (`Library & Saved` -> `/library` plus user playlists `/playlist/[id]`), and `Settings` at the bottom (no authentication or `Logout`).
- Home region chart toggle (`Global` US / `Indonesia` ID), category filter chips (filtering grid tracks while keeping the top `TrackSpotlight` banner fixed), curated shelves, and `Recently Played` / `Diputar Terakhir` must remain functional without invented tracks or metrics.
- Persistent `YouTubeFrame` (`>=200x200px` when active) and interactive `QueuePanel` must remain mounted across route navigation inside `AppProviders` / `AppShell`, auto-advancing cleanly at track end (`repeat: 'off' | 'all'`) unless `repeat: 'one'` is active, and populating deduplicated mood/genre-matched Up Next tracks when playing search results.
- Player controls (`Play/Pause`, `Previous`, `Next`, `Shuffle`, `Repeat`, `Seek`, `Volume/Mute`, mobile Now Playing sheet trigger, keyboard shortcuts `Space`, `ArrowLeft`, `ArrowRight`, `M`, `Shift+N`, `Shift+P`) must retain existing behavior, ARIA attributes, and `.m3-play-morph` circle/rounded-square state transitions, clearing `Loading...` / `Memuat...` immediately once playable.
- Settings modal (`ThemePickerModal`, opened via bottom-left `Settings` / `Pengaturan`) must remain interactive across adaptive track colors (`Follow Cover Art` / `Ikuti Sampul Lagu`), presets, custom hex, tonal variants, and `Light Mode` (default) / `Dark Mode` switching (with automatic theme-matched `ARC Tune` logo assets).

## Brand Commitments

- **Name & Identity**: ARC Tune (`ARC Tune | Ad-Free Music Streaming`), defaulting to English UI copy (`en`) with an interactive `EN` / `ID` top-bar switcher for Indonesian (`id`), plus official dark/light `ARC Tune` PNG wordmark assets.
- **Color Direction**: Clean Light M3 surface hierarchy by default (`#f5fbf6` stage with `#eff5f0` sidebar and `#006c49` emerald primary accent) and deep Charcoal Dark M3 (`#0e1015` / `#14161c` with `#5ddba6` emerald mint accent), adapting harmoniously to playing cover artwork via Material You tokens while maintaining full accessibility contrast.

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
