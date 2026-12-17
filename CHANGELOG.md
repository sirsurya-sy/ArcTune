# Changelog

All notable changes to ArcTune are documented in this file.

The format follows [Semantic Versioning](https://semver.org/).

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
