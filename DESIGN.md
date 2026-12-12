---
name: ArcTune
description: Charcoal Material You music streaming workstation framed in a rounded dashboard shell with adaptive artwork theming.
colors:
  primary: "#5ddba6"
  on-primary: "#003824"
  primary-container: "#005136"
  on-primary-container: "#7bf8c1"
  secondary-container: "#364b41"
  on-secondary-container: "#d0e8dc"
  tertiary-container: "#264b5c"
  on-tertiary-container: "#c3e8fd"
  error: "#ffb4ab"
  on-error: "#690005"
  error-container: "#93000a"
  on-error-container: "#ffdad6"
  arc-canvas: "#080b0c"
  arc-player-dock: "#0a0d0e"
  surface-container-lowest: "#0a100d"
  arc-shell: "#0c1012"
  surface: "#0f1512"
  arc-sidebar: "#15191b"
  arc-card: "#191d20"
  arc-input-bg: "#1e2225"
  arc-card-elevated: "#23282a"
  arc-nav-active: "rgba(141, 230, 192, 0.23)"
  on-surface: "#dfe4e0"
  on-surface-variant: "#bfc9c2"
  arc-text-muted: "#b2bbbe"
  outline: "#89938d"
  outline-variant: "#404943"
  arc-border-subtle: "rgba(255, 255, 255, 0.07)"
  arc-border-strong: "rgba(255, 255, 255, 0.14)"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: "-0.025em"
  subhead:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.375
  title:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.375
  card-title:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.375
  body:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.333
    letterSpacing: "0.025em"
  mono:
    fontFamily: "JetBrains Mono, monospace"
    fontSize: "0.6875rem"
    fontWeight: 600
    lineHeight: 1.333
    fontFeature: "tnum"
rounded:
  xs: "8px"
  sm: "12px"
  md: "16px"
  row: "18px"
  panel: "20px"
  card: "22px"
  dialog: "24px"
  spotlight: "26px"
  shell: "28px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  compact: "10px"
  md: "12px"
  base: "16px"
  lg: "20px"
  xl: "24px"
  2xl: "28px"
  3xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "10px 20px"
    height: "44px"
  button-play-morph:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.dialog}"
    width: "48px"
    height: "48px"
  button-play-morph-playing:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
    width: "48px"
    height: "48px"
  button-secondary:
    backgroundColor: "{colors.arc-card-elevated}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "8px 16px"
    height: "44px"
  chip-filter:
    backgroundColor: "{colors.arc-card}"
    textColor: "{colors.arc-text-muted}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "6px 16px"
    height: "40px"
  chip-filter-selected:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "6px 16px"
    height: "40px"
  input-search:
    backgroundColor: "{colors.arc-input-bg}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "10px 44px 10px 48px"
    height: "48px"
  nav-rail-item:
    textColor: "{colors.arc-text-muted}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
    height: "44px"
  nav-rail-item-active:
    backgroundColor: "{colors.arc-nav-active}"
    textColor: "{colors.on-surface}"
    typography: "{typography.title}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
    height: "44px"
  card-track:
    backgroundColor: "{colors.arc-card}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.card}"
    padding: "10px"
  card-track-active:
    backgroundColor: "{colors.primary-container}"
    textColor: "{colors.on-primary-container}"
    rounded: "{rounded.card}"
    padding: "10px"
  row-track:
    backgroundColor: "{colors.arc-card}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.row}"
    padding: "10px"
  player-dock:
    backgroundColor: "{colors.arc-player-dock}"
    textColor: "{colors.on-surface}"
    padding: "12px 24px"
  spotlight-card:
    backgroundColor: "{colors.surface-container-lowest}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.spotlight}"
    width: "276px"
    height: "268px"
---

# Design System: ArcTune

## Overview

**Creative North Star: "The Charcoal Listening Room"**

ArcTune is a zero-account YouTube music workstation built around a calm, dark charcoal listening frame that keeps album artwork, chart discovery, and queue control effortlessly scannable. Rather than crowding the viewport with disconnected hero banners or heavy visual chrome, the entire interface sits inside a single rounded application shell (`28px` radius on desktop) divided into a focused navigation rail, an artwork-led central stage, a persistent Now Playing and Queue sidebar, and a docked full-width playback bar.

At rest, surfaces step quietly across deep charcoal grays anchored between `#080b0c` and `#23282a` so cover art supplies the visual warmth. Material Design 3 tokens generated from an Emerald Pulse default seed (`#10B981`) adapt dynamically to playing track thumbnails through `color-mix()` blends, shifting highlights, active containers, and progress indicators without destabilizing contrast or surface legibility across Dark M3 and Light M3 modes.

**Key Characteristics:**
- Deep charcoal listening surfaces tinted subtly by dynamic Material You `color-mix()` tokens from `#080b0c` to `#23282a`.
- Emerald Pulse (`#10B981` seed, `#5ddba6` dark primary) reserved for playback triggers, active pills, seek tracks, and focus indicators.
- Artwork-first `TrackSpotlight` carousel and cropped square track thumbnails (`scale-[1.36]`) paired with `JetBrains Mono` tabular clocks.
- Persistent `YouTubeFrame` (`>=200x200px`), queue drawer, and docked `PlayerBar` mounted continuously across route changes.
- Bilingual interface defaulting to English (`en`) with an interactive `EN` / `ID` top-bar switcher for Indonesian (`id`), defaulting to Light Mode (`Light Mode` primary experience with `Dark Mode` toggle in `Settings`), and adaptive `ARC Tune` light/dark PNG wordmark assets with `>=44px` interactive targets.

## Colors

ArcTune combines dynamic Material Design 3 tonal schemes (`--md-sys-color-*`) generated from the `#10B981` Emerald Pulse default seed with dark charcoal surface anchors (`--arc-*`) blended via `color-mix(in srgb, ...)`.

### Primary
- **Emerald Mint Primary** (`#5ddba6`): Default Dark M3 primary accent (`--md-sys-color-primary`) driving `.m3-play-morph` playback buttons, selected filter chips, region toggle active pills, slider progress fill, active navigation icons, and `3px` `:focus-visible` outlines.
- **Deep Forest Ink** (`#003824`): High-contrast dark ink (`--md-sys-color-on-primary`) paired with `#5ddba6` primary buttons, active chips, and active queue index badges.
- **Dark Pine Container** (`#005136`): Tonal accent container (`--md-sys-color-primary-container`) highlighting active `TrackCard` and `TrackRow` items and selected color source cards in `Tema & Warna`.
- **Luminous Mint Ink** (`#7bf8c1`): Foreground text and icon color (`--md-sys-color-on-primary-container`) inside `primary-container` tiles and text selection highlights.

### Secondary & Tertiary
- **Muted Sage Container** (`#364b41`): Supporting tonal fill (`--md-sys-color-secondary-container`) used for selected preset cards in `ThemePickerModal` and as the `--arc-nav-active` backdrop in Light M3 mode.
- **Pale Sage Ink** (`#d0e8dc`): Foreground ink (`--md-sys-color-on-secondary-container`) inside `secondary-container` surfaces.
- **Deep Teal-Slate Container** (`#264b5c`): Cool accent container (`--md-sys-color-tertiary-container`) reserved for URL link detection badges on `/search`, saved-playlist confirmation pills on `/share`, backup status banners, and active M3 character variant chips.
- **Sky Ice Ink** (`#c3e8fd`): Foreground ink (`--md-sys-color-on-tertiary-container`) inside `tertiary-container` feedback chips and banners.

### Error
- **Soft Coral Error** (`#ffb4ab`): Direct destructive action fill (`--md-sys-color-error`) on confirmed playlist deletion controls.
- **Deep Crimson Ink** (`#690005`): High-contrast text (`--md-sys-color-on-error`) inside solid error action buttons.
- **Maroon Alert Container** (`#93000a`): Inline alert and error banner background (`--md-sys-color-error-container`) for network failures, invalid share payloads, and playlist length warnings.
- **Blush Alert Ink** (`#ffdad6`): Foreground text and icon color (`--md-sys-color-on-error-container`) inside error alert containers.

### Neutral
- **Obsidian Canvas** (`#080b0c`): Outer viewport backdrop (`--arc-canvas`) framing the desktop application shell, computed from `color-mix(in srgb, var(--md-sys-color-surface-container-lowest) 40%, #07080b)`.
- **Dock Midnight** (`#0a0d0e`): Full-width bottom `PlayerBar` strip background (`--arc-player-dock`), computed from `color-mix(in srgb, var(--md-sys-color-surface-container-lowest) 45%, #0a0b0e)`.
- **Abyss Artwork Well** (`#0a100d`): Lowest M3 surface (`--md-sys-color-surface-container-lowest`) housing cropped track thumbnails, `YouTubeFrame`, and custom hex inputs.
- **Charcoal Stage** (`#0c1012`): Main scrollable application shell fill (`--arc-shell`), computed from `color-mix(in srgb, var(--md-sys-color-surface-container-lowest) 42%, #0e1015)`.
- **Forest Slate Surface** (`#0f1512`): Base M3 surface (`--md-sys-color-surface`) used on error-recovery pill buttons and as `--arc-shell` in Light M3 mode.
- **Graphite Rail** (`#15191b`): Navigation rail, mobile sticky header, mobile bottom navigation bar, and `xl` right queue rail fill (`--arc-sidebar`), computed from `color-mix(in srgb, var(--md-sys-color-surface-container-low) 46%, #14161c)`.
- **Ironwood Card** (`#191d20`): Default resting fill for `TrackCard`, `TrackRow`, empty/status panels, and control trays (`--arc-card`), computed from `color-mix(in srgb, var(--md-sys-color-surface-container) 48%, #181a21)`.
- **Smoked Field** (`#1e2225`): Text input and search pill background (`--arc-input-bg`), computed from `color-mix(in srgb, var(--md-sys-color-surface-container-high) 35%, #191c23)`.
- **Slate Elevated** (`#23282a`): Hovered card state, modal surface, secondary action pill, and player notice toast fill (`--arc-card-elevated`), computed from `color-mix(in srgb, var(--md-sys-color-surface-container-high) 52%, #20232c)`.
- **Emerald Mist Active** (`rgba(141, 230, 192, 0.23)`): Active navigation pill, active queue item, and active shuffle/repeat toggle tint (`--arc-nav-active`), computed from `color-mix(in srgb, var(--md-sys-color-primary) 16%, rgba(255, 255, 255, 0.08))`.
- **Crisp Alabaster Ink** (`#dfe4e0`): Primary headings, track titles, active labels, and range slider thumbs (`--md-sys-color-on-surface`).
- **Cool Silver Variant** (`#bfc9c2`): Modal subtitles and uppercase studio section captions (`--md-sys-color-on-surface-variant`).
- **Muted Pewter Text** (`#b2bbbe`): Secondary track artists, timestamps, inactive nav labels, and placeholder guidance (`--arc-text-muted`), computed from `color-mix(in srgb, var(--md-sys-color-on-surface-variant) 55%, #a1a9b8)`.
- **Sage Outline** (`#89938d`): Unchecked control borders and hex input stroke (`--md-sys-color-outline`).
- **Deep Slate Outline** (`#404943`): Material You modal dividers and card borders (`--md-sys-color-outline-variant`), reused as `--arc-border-strong` in Light M3.
- **Hairline Subtle** (`rgba(255, 255, 255, 0.07)`): Default `1px` structural divider and resting card stroke (`--arc-border-subtle`).
- **Hairline Strong** (`rgba(255, 255, 255, 0.14)`): Interactive hover border, input border, modal stroke, and custom scrollbar thumb (`--arc-border-strong`).

### Named Rules
**The Charcoal Anchor Rule.** Dark surfaces blend `35%` to `52%` of the dynamic Material You `--md-sys-color-surface-container-*` token into charcoal anchors (`#07080b` to `#20232c`) so cover-art color extraction tints atmosphere without turning the workspace muddy or neon; full accent saturation stays concentrated on playback triggers, active chips, and progress bars.

**The Contrast Floor Rule.** Text and interactive pairings maintain WCAG 2.1 AA minimum contrast (`>=4.5:1` normal text, `>=3:1` large text and UI boundaries) across Dark M3 and Light M3, using Material tonal pairs (`on-primary` over `primary`, `on-primary-container` over `primary-container`) and dark gradient scrims (`from-black/95`) behind text laid over artwork.

## Typography

**Display Font:** Plus Jakarta Sans (with `system-ui, sans-serif` fallback)
**Body Font:** Plus Jakarta Sans (with `system-ui, sans-serif` fallback)
**Label/Mono Font:** JetBrains Mono (with `monospace` fallback)

**Character:** Geometric, clean humanist proportions in `Plus Jakarta Sans` give Indonesian UI labels and song titles high scanability at compact sizes (`12px` to `14px`), while `JetBrains Mono` locks clocks, durations, and hex swatches into crisp aligned columns.

### Hierarchy
- **Display** (`700`, `1.875rem` / `30px` on `sm:` and `1.5rem` / `24px` mobile, `1.2` line-height, `-0.025em` tracking): Primary page `<h1>` headings (`Global Popular Music`, `Music Categories`, `Artists`, `My Library`, or playlist title; translated dynamically when `ID` is active).
- **Headline** (`700`, `1.25rem` / `20px` on `sm:` and `1.125rem` / `18px` mobile, `1.4` line-height, `-0.025em` tracking): Section `<h2>` titles (`Global Charts` / `Indonesia Charts`, curated shelves, `Recently Played`, and modal titles at `1.125rem`).
- **Subhead** (`700`, `1rem` / `16px`, `1.375` line-height): Category section headings (`Categories`), backup headers, and desktop `TrackSpotlight` active track title.
- **Title** (`600`, `0.875rem` / `14px`, `1.375` `leading-snug` line-height): Track titles in `PlayerBar`, `TrackRow`, and `NowPlayingWorkspace`, plus active navigation links and empty-state headings.
- **Card Title** (`600`, `0.8125rem` / `13px`, `1.375` `leading-snug` line-height): Compact two-line `<h3>` song titles inside `TrackCard` grid items.
- **Body** (`400` to `500`, `0.875rem` / `14px`, `1.5` line-height, `max-w-2xl` / `42rem` cap on intro paragraphs): Search/playlist form inputs, inactive desktop navigation links, and explanatory subtitles (`text-xs` / `12px` on cards and dense rows).
- **Label** (`600` to `700`, `0.75rem` / `12px` and `0.6875rem` / `11px`, `1.333` line-height, `0.025em` `tracking-wide` on section subheaders): Filter chips, action buttons, artist lines, and theme swatch tags.
- **Mono** (`600`, `0.6875rem` / `11px` to `0.75rem` / `12px`, `1.333` line-height, `font-feature-settings: "tnum"`): Player elapsed/total clocks, `TrackCard` duration overlays, `TrackRow` and `QueuePanel` track indices, and Material You hex codes.

### Named Rules
**The Tabular Clock Rule.** Use `JetBrains Mono` with `tabular-nums` strictly for numeric playback clocks, track duration badges, queue indices, and hex color codes rather than decorative headings.

## Layout

ArcTune uses a single rounded desktop workstation shell (`lg:p-3` / `12px` outer canvas inset, `lg:rounded-[28px]`) spanning full viewport height (`lg:h-dvh`) with internal independent scroll regions so navigation and playback stay anchored.

- **Three-Pane Desktop Composition (`xl` `>=1280px`):** A fixed `240px` (`lg:w-60`) left navigation rail pairs with a flexible scrollable center stage (`<main>` inner container constrained to `max-w-6xl` / `1152px`, padded `px-4 py-5 sm:px-6 lg:px-7 lg:py-6`), a `320px` (`xl:w-80`) right `NowPlayingWorkspace` and `QueuePanel` rail, and a docked full-width `PlayerBar` strip along the bottom edge.
- **Tablet & Mobile Reflow (`<1280px` and `<1024px`):** Below `xl`, the right rail moves in-flow above `<main>` content as a compact `200x200px` preview card with a `44px` expand button (`Perluas panel sedang diputar`). Below `lg` (`1024px`), the left rail converts to a sticky `top-0` compact header (`px-4 py-3`) and a fixed 3-column bottom navigation bar (`62px` height), with `PlayerBar` fixed directly above it (`bottom-[62px]`) and `pb-44` (`176px`) scroll clearance on the content pane.
- **Grid & Vertical Rhythm:** Track card grids scale `1` column (`<460px`) -> `2` columns (`min-[460px]`) -> `3` columns (`md:` `768px+`) -> `4` columns (`lg:` `1024px+`) with `14px` (`gap-3.5`) mobile and `16px` (`sm:gap-4`) desktop gutters. Page sections stack at `24px` (`space-y-6`) on Search/Library/Playlist views and `28px` (`space-y-7`) to `32px` (`space-y-8`) on Home.

### Named Rules
**The Persistent Frame Rule.** Mount `YouTubeFrame` (`>=200x200px` active player host), `QueuePanel`, and `PlayerBar` persistently inside `AppShell` across all routes so playback and queue state survive page transitions without iframe remounts.

## Elevation & Depth

ArcTune conveys hierarchy primarily through **tonal charcoal surface stepping** (`--arc-canvas` `#080b0c` -> `--arc-shell` `#0c1012` -> `--arc-sidebar` `#15191b` -> `--arc-card` `#191d20` -> `--arc-card-elevated` `#23282a`) paired with `1px` subtle low-opacity hairline strokes (`--arc-border-subtle` `rgba(255, 255, 255, 0.07)` at rest, `--arc-border-strong` `rgba(255, 255, 255, 0.14)` on hover/focus/inputs). Resting track grids and list rows carry zero drop shadows.

Floating elevation is reserved for transient layers and tactile controls (`PlayerBar` status notice toast, `.m3-play-morph` FAB triggers, `.arc-range` thumbs, spotlight stage cards, and backdrop-blurred modal dialogs), complemented by `.m3-state-layer` (`currentColor` overlay fading to `0.08` opacity on hover and `0.14` on active) and a soft `opacity-20 blur-3xl` `--md-sys-color-primary` ambient glow behind the center `TrackSpotlight` card.

### Shadow Vocabulary
- **Shell Frame Depth** (`box-shadow: 0 24px 60px -24px rgba(0, 0, 0, 0.75)`): Grounds the desktop rounded application frame against the `#080b0c` outer canvas.
- **Spotlight Hero Depth** (`box-shadow: 0 24px 56px -18px rgba(0, 0, 0, 0.85)`): Separates the active center `TrackSpotlight` cover above its flanking preview cards.
- **Play Morph Control Depth** (`box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1)` / `0 10px 15px -3px rgba(0, 0, 0, 0.1)`): Lifts primary Play/Pause triggers over album artwork and inside the player dock.
- **Range Thumb Depth** (`box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45)`): Separates the `12px` circular seek/volume thumb from the `4px` progress track.
- **Modal & Notice Overlay Depth** (`box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25)` / `0 20px 25px -5px rgba(0, 0, 0, 0.1)`): Elevates backdrop-blurred modal dialogs (`bg-black/60 backdrop-blur-sm`) and floating playback error notices above the dashboard shell.

### Named Rules
**The Tonal Step Rule.** Express surface nesting on resting cards, rows, rails, and headers by stepping cleanly across `--arc-shell`, `--arc-sidebar`, `--arc-card`, and `--arc-card-elevated` with `1px` hairlines rather than adding decorative shadows to grid items.

## Shapes

ArcTune uses a smooth concentric corner scale ranging from `8px` micro badges up to `28px` macro containers and `9999px` interactive pills:
- **Micro & Thumbnails:** `8px` (`rounded-lg`) for `TrackCard` duration badges and `QueuePanel` track indices; `12px` (`rounded-xl`) for `48x48px` square artwork thumbnails and small icon wells.
- **Interactive Controls & Rows:** `16px` (`rounded-2xl`) for desktop nav links, inner `TrackCard` cover frames (`22px` card minus `10px` padding maintains concentric nesting), `YouTubeFrame`, and playing `.m3-play-morph` buttons; `18px` (`rounded-[18px]`) for `TrackRow` containers; `20px` (`rounded-[20px]`) for `QueuePanel` status boxes and far spotlight cards.
- **Cards, Modals & Frame:** `22px` (`rounded-[22px]`) for `TrackCard` containers and empty-state panels; `24px` (`rounded-[24px]`) for paused `.m3-play-morph` triggers, section hero panels on Search/Library/Share, and `PlaylistModal` / `PlaylistShareSheet`; `26px` (`rounded-[26px]`) for the center `TrackSpotlight` stage; `28px` (`rounded-[28px]`) for the desktop `AppShell` frame and `ThemePickerModal`.
- **Pills & Sliders:** `9999px` (`rounded-full`) for search inputs, category chips, region toggles, tab triggers, primary/secondary CTA buttons, and circular icon buttons.

YouTube `16:9` thumbnails sit inside `aspect-square` `overflow-hidden` frames scaled to `scale-[1.34]` or `scale-[1.36]` (`scale-[1.42]` on card hover) to crop horizontal letterbox bars without distortion.

### Motion & Scroll System
- **Linear Scroll Indicator (`LinearScrollBar`):** Sticky `2px` hairline progress indicator inside `<main>` powered by GPU `transform: scaleX(...)` mutations inside `requestAnimationFrame` on passive scroll events (zero React re-renders during scroll).
- **One-Shot Scroll Reveal (`ScrollReveal` / `.arc-reveal`):** Below-the-fold home shelves settle gently (`opacity` `0.15 -> 1`, `translate3d(0, 16px, 0) scale(0.985) -> none`, `320ms var(--ease-out)`) via one-shot `IntersectionObserver` without hiding offscreen content from initial layout measurement.
- **Entry & Drawer Physics (`@starting-style`):** Modals (`.arc-modal-enter` + `.arc-backdrop-enter`), active `TrackSpotlight` swaps (`.arc-spotlight-enter`), expanded mobile Now Playing drawer (`.arc-drawer-enter` with `var(--ease-drawer)`), and `PlayerBar` feedback toasts (`.arc-toast-enter`) animate composited `opacity` and `transform` only, and `.arc-card-hover` / `.arc-card-img` lift/zoom stay gated behind `@media (hover: hover) and (pointer: fine)`.

### Named Rules
**The State Morph Rule.** Playback controls signal play/pause state physically through corner-radius morphing (`24px` circle when paused to `16px` rounded square when active over `220ms cubic-bezier(0.2, 0, 0, 1)`), pairing with `.m3-spring` (`cubic-bezier(0.16, 1, 0.3, 1)`) and `--ease-out` (`cubic-bezier(0.23, 1, 0.32, 1)`) feedback while degrading transforms cleanly to `opacity` under `prefers-reduced-motion`.

## Components

Every interactive element enforces a minimum `44px` (`min-h-11` / `h-11 w-11`) touch target (compact filter chips and mobile queue pills use `40px` `min-h-10` with `9999px` pill padding) and shares the global `3px solid var(--md-sys-color-primary)` focus ring (`outline-offset: 2px`).

### Buttons
- **Shape:** Full pill (`9999px` radius) for text CTAs and circular icon buttons (`44x44px`), or morphing `24px`/`16px` squircle (`48x48px`) for `.m3-play-morph` playback controls.
- **Primary:** `--md-sys-color-primary` background (`#5ddba6`) with `--md-sys-color-on-primary` ink (`#003824`), `700` weight `12px` to `14px` text, `10px 20px` to `10px 28px` padding, and `min-height: 44px` (`48px` on Search submit).
- **Hover / Focus:** `.m3-state-layer` overlays `8%` `currentColor` tint on `:hover` and `14%` on `:active` with subtle `active:scale-95` (`0.95`) press compression; `:focus-visible` shows a `3px solid var(--md-sys-color-primary)` outline with `2px` offset.
- **Secondary / Destructive:** Secondary pills use `--arc-card-elevated` (`#23282a`), `1px solid var(--arc-border-subtle)`, and `--md-sys-color-on-surface` ink, stepping border opacity to `--arc-border-strong` on hover. Destructive triggers use `--md-sys-color-error-container` (`#93000a`) / `--md-sys-color-on-error-container` (`#ffdad6`), escalating to solid `--md-sys-color-error` on confirmation.

### Chips
- **Style:** Full pill (`9999px` radius), `40px` minimum height (`min-h-10`), `6px 16px` padding, `12px` `600` weight text; Library tabs scale to `44px` height (`min-h-11`) and `8px 16px` padding.
- **State:** Unselected chips sit on `--arc-card` (`#191d20`) with `--arc-text-muted` (`#b2bbbe`) text and `1px` `--arc-border-subtle` stroke, brightening text to `--md-sys-color-on-surface` and border to `--arc-border-strong` on hover. Selected chips flip to `--md-sys-color-primary` fill, `--md-sys-color-on-primary` text, and `border-color: transparent`.

### Cards / Containers
- **Corner Style:** `22px` outer radius (`rounded-[22px]`) on `TrackCard` and playlist cards; `18px` (`rounded-[18px]`) on `TrackRow`; `24px` (`rounded-[24px]`) to `28px` (`rounded-[28px]`) on page sections and modals.
- **Background:** `--arc-card` (`#191d20`) at rest, shifting to `--arc-card-elevated` (`#23282a`) on hover and `--md-sys-color-primary-container` (`#005136`) with `--md-sys-color-on-primary-container` (`#7bf8c1`) when active.
- **Shadow Strategy:** Flat tonal elevation across resting `TrackCard`, `TrackRow`, and `TrackSpotlight` cards (zero drop shadows on `TrackSpotlight` or flanking showcase layers so Light and Dark canvases remain border-crisp); subtle `-1px` hover lift (`.arc-card-hover`) and understated `scale(1.375)` artwork zoom gated behind `@media (hover: hover) and (pointer: fine)`, while modal dialogs sit over `rgba(0, 0, 0, 0.6)` with `backdrop-filter: blur(4px)`.
- **Border:** `1px solid var(--arc-border-subtle)` at rest, shifting to `--arc-border-strong` on hover or `rgba(93, 219, 166, 0.7)` on active playback state.
- **Internal Padding:** `10px` (`p-2.5`) on `TrackCard` and `TrackRow` (`16px` nested square artwork frame); `24px` (`p-6`) on dialog and page feature cards.

### Inputs / Fields
- **Style:** Pill silhouette (`9999px` radius), `44px` to `48px` height, `--arc-input-bg` (`#1e2225`) fill, `1px solid var(--arc-border-strong)` stroke, `14px` body font (`JetBrains Mono` `12px` for shared URL and hex inputs). Search inputs reserve `48px` left padding for the leading Search icon and `44px` right padding for the clear button.
- **Focus:** Global `3px solid var(--md-sys-color-primary)` outline with `2px` offset (`:focus-visible`).
- **Range Sliders (`.arc-range`):** Transparent `20px` hit target wrapping a `4px` full-pill track filled up to `--range-progress` with `--md-sys-color-primary` against `18%` `--md-sys-color-on-surface` remainder, and a `12px` circular `--md-sys-color-on-surface` thumb scaling to `1.2` in `--md-sys-color-primary` on hover/focus.

### Navigation
- **Desktop Rail (`>=1024px`):** `240px` (`lg:w-60`) left column on `--arc-sidebar` housing the theme-switched `ARC Tune` PNG wordmark (`arctune-logo-light.png` in Light Mode default, `arctune-logo-dark.png` in Dark Mode), navigation links (`Home`, `Categories`, `Artists`, expandable `Playlists` showing `Library & Saved` and saved playlists at `36px–44px` height), and bottom `Settings` button with gear icon opening `ThemePickerModal`. Active links switch to `--arc-nav-active`, `600` weight `--md-sys-color-on-surface` text, and `--md-sys-color-primary` icon.
- **Mobile Navigation (`<1024px`):** Sticky top compact bar (`--arc-sidebar` at `95%` with `backdrop-blur-md`) pairing brand mark, compact `EN`/`ID` toggle, and `Settings` gear button, plus a fixed 4-column bottom bar (`Home`, `Categories`, `Artists`, `Library`) with active `--arc-nav-active` pill indicators.

### Signature Components
- **TrackSpotlight:** Five-track layered cover carousel centered inside `240px` (`276px` `sm:`) height bound strictly to the active region's chart tracks (stable across category filter selections). Renders flat `1px` borders with zero drop-shadow glow behind cards, bottom gradient scrim (`from-black/95 via-black/65 to-black/15`), white track metadata, and a `48x48px` `.m3-play-morph` trigger.
- **GlobalSearchBar:** Header combobox (`min-h-11`, `rounded-full`) present across all routes (replacing `/search`), providing 300ms debounced instant live preview dropdown results while typing plus automatic YouTube URL/playlist detection, strict music ranking/deduplication, and genre/mood-matched Up Next queue seeding on play.
- **PlayerBar:** Full-width docked strip (`--arc-player-dock`, `1px` top hairline) aligning `48x48px` (`12px` radius) track artwork and metadata on the left, `Prev` / `.m3-play-morph` / `Next` plus desktop inline seek bar (`JetBrains Mono` `11px` clocks) in the center, and `Shuffle`, `Repeat`, `Mute`, `96px` volume slider, and mobile queue trigger on the right. Supports `Space`, `ArrowLeft`, `ArrowRight`, `M`, `Shift+N`, and `Shift+P` outside editable targets.
- **NowPlayingWorkspace & YouTubeFrame:** Single mounted player host guaranteeing `>=200x200px` official YouTube embed compliance across desktop `320px` right rail, compact mobile in-flow card, and full-screen mobile Now Playing sheet (`Escape` to dismiss), paired with the live `QueuePanel`.

## Do's and Don'ts

### Do:
- **Do** enforce `>=44px` (`min-h-11` / `44x44px`) touch targets on interactive buttons, nav links, and icon actions, keeping `3px solid var(--md-sys-color-primary)` `:focus-visible` outlines (`outline-offset: 2px`) intact.
- **Do** bind all UI colors to `--md-sys-color-*` and `--arc-*` CSS custom properties so Dark M3, Light M3, presets, custom hex seeds, and dynamic track-artwork palettes adapt cohesively.
- **Do** keep `TrackSpotlight` bound to unfiltered chart tracks without blurred drop shadows, and crop `16:9` YouTube artwork inside square `overflow-hidden` frames (`12px` or `16px` radius) using `scale-[1.36]` (`scale-[1.375]` subtle pointer hover) so black letterbox bars stay hidden.
- **Do** reserve `JetBrains Mono` with `tabular-nums` strictly for playback clocks, duration pills, queue indices, and hex color codes (`The Tabular Clock Rule`).
- **Do** preserve `.m3-play-morph` corner transitions (`24px` paused to `16px` playing) and `prefers-reduced-motion` safeguards across playback controls (`The State Morph Rule`).
- **Do** pair text over track photography with dark scrims (`from-black/95 via-black/65 to-black/15` on `TrackSpotlight`, `from-black/75` on `TrackCard`) to preserve >=4.5:1 text contrast (`The Contrast Floor Rule`).

### Don't:
- **Don't** add drop shadows onto resting `TrackCard` or `TrackRow` surfaces, and avoid stacking wide soft shadows onto `1px` bordered containers (`The Tonal Step Rule`).
- **Don't** place eyebrow badges or kickers above page `<h1>` headings, and avoid full-width text hero banners crowding above the `TrackSpotlight` artwork stage.
- **Don't** shrink `YouTubeFrame` below `200x200px` or unmount `NowPlayingWorkspace` and `PlayerBar` during navigation (`The Persistent Frame Rule`).
- **Don't** hardcode raw gray hex values for secondary or disabled text when `--arc-text-muted` or tonal `--md-sys-color-on-*` ink tokens maintain Light/Dark M3 contrast.
- **Don't** tint entire card backgrounds with saturated primary fills except for the active playing item's `--md-sys-color-primary-container` state (`The Charcoal Anchor Rule`).
