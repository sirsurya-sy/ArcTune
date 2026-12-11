# Implementation Plan: ArcTune — V1

Source spec: [SPEC.md](file:///d:/Project/ArcTune/SPEC.md)  
Intent doc: [docs/intent/arctune.md](file:///d:/Project/ArcTune/docs/intent/arctune.md)

## Overview

ArcTune V1 adalah aplikasi web streaming musik dark-mode/adaptive bergaya **Material Design 3 (Material You)** yang interaktif dan playful, mengambil seluruh katalog dari YouTube secara resmi (`YouTube Data API v3` + `YouTube IFrame Player API`), berjalan tanpa login dengan penyimpanan lokal & berbagi playlist lewat URL, serta di-deploy gratis (Rp0) di Vercel dari repositori `sirsurya-sy/ArcTune`.

## Dependency Graph

```text
[Task 1: Scaffold, Config, Test Harness]
    ├──▶ [Task 2: M3 Color Utilities & Theme Engine + AppShell]
    │        └──▶ [Task 3: Server Palette Extractor (/api/youtube/palette)]
    │
    ├──▶ [Task 4: YouTube URL/Duration Parsers & Global Seeds]
    │        └──▶ [Task 5: YouTube Gateway Routes (/discover, /resolve, /search)]
    │                 └──▶ [Task 6: Home (Global) & Search / URL Paste UI]
    │
    ├──▶ [Task 7: Queue Logic & Official YouTube IFrame Engine]
    │        └──▶ [Task 8: Playful PlayerBar, Right Panel, Mobile Sheet + Dynamic Color Sync]
    │                 (depends on Task 2, 3, 6, 7)
    │
    └──▶ [Task 9: LocalStorage Library, Liked Songs & Playlists CRUD]
             └──▶ [Task 10: Compressed Shareable Playlist Links (/share?p=...)]
                      └──▶ [Task 11: Playwright E2E, A11y/Responsive Audit & Setup Docs]
                               (depends on all prior tasks)
```

## Architecture Decisions

1. **Next.js 16 App Router + Route Handlers untuk Keamanan & Hemat Kuota**:
   - `YOUTUBE_API_KEY` hanya dibaca di server (`process.env.YOUTUBE_API_KEY`), tidak pernah dikirim ke browser.
   - `GET /api/youtube/discover?region=US` memanggil `videos.list` (`chart=mostPopular&videoCategoryId=10`) yang hanya memakai **1 unit** kuota dan di-cache Edge CDN (`s-maxage=21600`).
   - `GET /api/youtube/search` memprioritaskan deteksi URL YouTube (`videos.list` `1` unit / fallback YouTube oEmbed `0` unit, atau `playlistItems.list` `1` unit) sebelum menjalankan `search.list` (`100` unit) yang dinormalisasi & di-cache (`s-maxage=3600`).
2. **Graceful Mode Tanpa `YOUTUBE_API_KEY` (Zero-Blocker Development & Demo)**:
   - Karena pengguna belum menyiapkan `YOUTUBE_API_KEY`, aplikasi tetap berjalan 100% saat development/preview via katalog kurasi Global bawaan dan resolusi URL YouTube langsung melalui YouTube oEmbed (`0` unit kuota tanpa API key), lalu otomatis mengaktifkan pencarian penuh & live chart begitu `YOUTUBE_API_KEY` dipasang di `.env.local` / Vercel.
3. **Authentic Material You Dynamic Color Engine (`@material/material-color-utilities`)**:
   - Menggunakan `argbFromHex`, `hexFromArgb`, `themeFromSourceColor`, `MaterialDynamicColors`, dan `QuantizerCelebi` + `Score`.
   - Ekstraksi warna thumbnail YouTube dilakukan di server (`GET /api/youtube/palette?videoId=...` memakai `jpeg-js` + `@material/material-color-utilities`, 0 unit kuota YouTube API, cache 7 hari) untuk menghindari error CORS `<canvas>` lintas origin dari `i.ytimg.com`.
   - CSS variables (`--md-sys-color-*`) diperbarui pada `:root` dengan transisi halus sehingga seluruh surface tonal, navigasi pill, card, dan kontrol player berubah mengikuti tema pilihan atau lagu yang sedang diputar.
4. **Playful M3 Expressive Motion & Strict Embed Compliance**:
   - Tombol Play/Pause memakai *shape morphing* (lingkaran ↔ squircle), animasi spring (`cubic-bezier(0.34, 1.56, 0.64, 1)`), heart bounce pada Like, dan state-layer M3, dengan dukungan `prefers-reduced-motion: reduce`.
   - Container YouTube IFrame resmi dijaga selalu terlihat dan berukuran minimal `200px × 200px` saat track aktif (Desktop Right Panel `>= 280px × 200px`; Mobile Now Playing Sheet `>= 200px × 200px`), plus auto-skip informatif untuk error embed `100`/`101`/`150`.
5. **Zero-Cost Local Persistence & Stateless Sharing**:
   - Semua koleksi pengguna tersimpan di `localStorage` (`arctune:v1:library`) lengkap dengan export/import JSON dan share link terkompresi `lz-string` (`/share?p=...`) tanpa database berbayar.

## Task List

### Phase 1: Foundation & Material You Core
- [x] Task 1: Project Scaffold, Config & Test Harness
- [x] Task 2: Material You Tonal Theme Engine, CSS Tokens & AppShell
- [x] Task 3: Server Thumbnail Palette Extractor & Dynamic Theme Sync

### Checkpoint 1: Foundation & Material You
- [x] `npm run typecheck`, `npm run lint`, `npm test`, dan `npm run build` hijau; ganti preset/custom color & Dark/Light M3 mengubah seluruh surface & aksen UI dengan mulus.

### Phase 2: YouTube Gateway & Music Discovery / Search Slices
- [x] Task 4: YouTube Parsers, ISO Duration Utils & Global Curated Seeds
- [x] Task 5: YouTube Server Gateway (`/discover`, `/resolve`, `/search`) & Caching
- [x] Task 6: Home (Global Default) & Search / Paste URL UI Slices

### Checkpoint 2: Discovery & Search End-to-End
- [x] Unit + mocked API tests lulus; menempel URL YouTube tetap memutar lagu meski tanpa `YOUTUBE_API_KEY`; Home memuat katalog Global tanpa error.

### Phase 3: Official Player Engine & Playful Controls
- [x] Task 7: Pure Queue Reducer & Official YouTube IFrame Player Engine
- [x] Task 8: Playful Bottom PlayerBar, Desktop NowPlaying Panel & Mobile Sheet

### Checkpoint 3: Playback & Dynamic Color Sync
- [x] Playback control, shuffle/repeat/queue, auto-skip error embed, keyboard shortcuts, dimensi player `>= 200×200px`, dan sinkronisasi warna Material You dari lagu aktif terverifikasi.

### Phase 4: Local Library, Share Links & Launch Verification
- [ ] Task 9: LocalStorage Library, Liked Songs, Playlists CRUD & JSON Backup
- [ ] Task 10: Compressed Shareable Playlist Links (`/share?p=...`)
- [ ] Task 11: Playwright Browser Verification, Accessibility Audit & Free Setup Guide

### Checkpoint 4: Launch Readiness
- [ ] Seluruh unit/component/API/E2E test dan production build lulus; nol secret di Git; siap push ke `https://github.com/sirsurya-sy/ArcTune` dan deploy ke Vercel.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Kuota `search.list` (`100` unit/call) habis saat dipakai teman | High | Deteksi URL YouTube lebih dulu (`0–1` unit), normalisasi query + cache Edge CDN `s-maxage=3600`, rate-limit ringan di server, dan fallback oEmbed/curated seed. |
| Video tertentu memblokir embed (`error 101/150`) | Med | Tangkap event `onError` YouTube IFrame, tampilkan toast + tautan "Buka di YouTube", dan auto-advance ke lagu berikutnya (dengan guard agar tidak infinite loop jika semua track error). |
| CORS gagal saat membaca warna thumbnail `i.ytimg.com` di client | Med | Ekstraksi warna dilakukan di server via `/api/youtube/palette` (`jpeg-js` + `@material/material-color-utilities`) dengan cache CDN 7 hari. |
| React 19 Strict Mode double-mount merusak YouTube IFrame instance | Med | Gunakan singleton script loader untuk `iframe_api`, ref guard pada inisialisasi `YT.Player`, dan cleanup `destroy()` yang aman pada unmount. |
| Ukuran URL `/share?p=...` terlalu panjang untuk playlist besar | Low | Kompresi tuple ringkas dengan `lz-string`, cek batas `<= 4000` karakter di UI, dan arahkan ke fitur Export JSON untuk playlist raksasa. |
| `YOUTUBE_API_KEY` belum dibuat sebelum development | Low | Sertakan fallback oEmbed (`0` unit) + katalog kurasi Global sehingga seluruh UI & playback langsung berfungsi sambil menyiapkan panduan 3 menit Google Cloud Console. |

## Open Questions

Tidak ada open question tersisa — seluruh keputusan desain (Material You playful/interaktif), region default (Global), dan penanganan setup `YOUTUBE_API_KEY` sudah disepakati di [SPEC.md](file:///d:/Project/ArcTune/SPEC.md).
