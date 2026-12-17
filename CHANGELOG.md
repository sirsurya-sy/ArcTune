# Changelog

All notable changes to ArcTune are documented in this file.

The format follows [Semantic Versioning](https://semver.org/).

## [0.2.3] - 2026-12-17

### Category
PATCH — Hide Embedded YouTube Title/Logo Overlays & Switch Typography to Poppins

### Summary
Eliminated visible YouTube title, channel avatar, pause flash, and YouTube watermark overlays inside the embedded video player and unified all UI typography on the Poppins font family.

### Improvements
- Switched all sans and numeric/mono typography tokens (`--font-sans`, `--font-mono`) across Web and Desktop to Google Fonts `Poppins` (`400`, `500`, `600`, `700`) via `next/font/google` in `layout.tsx` and `globals.css`.

### Bug Fixes
- Added vertical iframe overscan clipping (`.arc-yt-deck iframe` inside `overflow-hidden`) plus immediate buffering/paused cover-shield activation (`hideVideoFrame = !isPlaying || isBuffering`) in `YouTubeFrame.tsx` and `globals.css` so native YouTube top titles and bottom-right logos remain completely invisible.

## [0.2.2] - 2026-12-17

### Category
PATCH — Restore True 32-bit Desktop Color Rendering & Website Fullscreen Lyrics Ambient

### Summary
Removed the WebView2 flag that degraded images and gradients to 16-bit color depth and restored the original website Fullscreen Lyrics blurred multi-orb ambient glow.

### Bug Fixes
- Removed `--enable-low-end-device-mode` and `--num-raster-threads=1` from WebView2 launch args in `src-tauri/src/lib.rs` to eliminate 16-bit color posterization and grid dithering artifacts on cover artwork and gradients.
- Restored the original website Fullscreen Lyrics blurred multi-orb ambient background (`.arc-ambient-orb-*` with per-layer blur + saturation and original `extractImageSeed.ts` chromatic vibrancy) so desktop visual tones and accents match the web version identically.

## [0.2.1] - 2026-12-17

### Category
PATCH — Soft Blurred Fullscreen Ambient Diffusion & Dark Mode Default

### Summary
Replaced concentric radial ambient rings on the Fullscreen Lyrics stage with organic blurred cover-color diffusion and set Dark Mode as the default theme.

### Improvements
- Rebuilt `.arc-ambient-diffusion-canvas` and `.arc-ambient-orb-*` in `globals.css` with single-pass GPU blur diffusion, wide organic mist gradients, and soft contrast scrims to eliminate banding, radial rings, radar silhouettes, and sharp gradient edges.
- Added client-side canvas artwork color extraction fallback (`extractClientArtworkAmbient`) and tuned `extractImageSeed.ts` chroma/tone ranges for natural cover-matched transitions across tracks while preserving layout, artwork, controls, and lyric sync.
- Set Dark Mode (`dark`) as the default application theme in `ThemeContext.tsx`, `globals.css`, and the pre-paint bootstrap script in `layout.tsx`.

## [0.2.0] - 2026-12-17

### Category
MINOR — Automatic Update Detection, Optional Update System, and Multi-Platform Packaging

### Summary
Added background version checking with non-intrusive update notifications, optional Update Now / Later controls, Settings version diagnostics, and cross-platform installer workflows with Code Signing support.

### Features
- Added centralized SemVer comparison, `CHANGELOG.md` parser, `public/version.json` manifest generator, and uncached `/api/version` endpoint (`Cache-Control: no-store`).
- Implemented `UpdateProvider` and floating `UpdateNotificationBanner` with startup, periodic (7-minute), and tab-focus detection plus optional `Update Now` and `Later` actions without interrupting playback or forcing reloads.
- Extended Settings `Application Info` with Current Version, Latest Version, Last Checked timestamp, live Update Status, and manual `Check for Updates` trigger.
- Configured Windows MSI + NSIS bundling in Tauri and added `.github/workflows/release.yml` + `docs/RELEASE_AND_SIGNING.md` for Windows (MSI/NSIS/MSIX + Authenticode/Azure Trusted Signing), macOS (DMG + Notarization), and Linux (DEB/RPM) releases.

## [0.1.1] - 2026-12-17

### Category
PATCH — UI Styling, Contrast Accessibility, and Hover Cleanup

### Improvements
- Audited and rebuilt the Light Mode neutral palette (`#F5F6FA` main surface, `#FFFFFF` elevated containers, `#ECEEF4` sidebar, `#E9EDF3` input surface, `#171923` primary ink, `#596273` secondary/muted ink) to eliminate washed-out lavender and mint tints and sharpen visual hierarchy.
- Strengthened structural panel dividers (`--arc-border-panel`) and interactive control outlines (`--arc-border-strong`) across search inputs, segmented controls, sliders, navigation rails, and toggle switches for WCAG 3:1 UI component visibility while preserving Dark Mode's dark-teal and crimson identity.
- Synchronized Light/Dark theme transition timings and added a pre-paint bootstrap script so switching or reloading themes never flashes stale surface colors.
- Added single-source application version display in the Settings view (`package.json`).

### Bug Fixes
- Removed the circular radial mouse-hover spotlight (`glisse-sheen`) across track cards, rows, search suggestions, and spotlight banners.

## [0.1.0] - 2026-12-17

### Category
INITIAL — Windows Desktop Release Baseline

### Features
- Packaged ArcTune as a lightweight Windows desktop application via Tauri v2 + WebView2 with local HTTP proxy and NSIS installer.
- Preserved crossfade playback, Liquid Glass UI controls, synced lyrics, playlists, offline caching, daily dynamic home recommendations, and Low-End Performance Mode.
