# Task Checklist: ArcTune — V1

Plan: [tasks/plan.md](file:///d:/Project/ArcTune/tasks/plan.md)  
Spec: [SPEC.md](file:///d:/Project/ArcTune/SPEC.md)

---

## Task 1: Project Scaffold, Config & Test Harness

**Description:** Menginisialisasi proyek Next.js 16 (TypeScript `strict: true`) dengan Tailwind CSS v4, `@material/material-color-utilities`, `jpeg-js`, `lucide-react`, `lz-string`, serta environment testing Vitest + React Testing Library. Menyiapkan `.gitignore`, `.env.example`, `next.config.ts` (`i.ytimg.com`), dan seluruh npm scripts standar.

**Acceptance criteria:**
- [x] `package.json` memiliki dependency & script lengkap (`dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:coverage`).
- [x] `tsconfig.json` mengaktifkan `strict: true` dan path alias `@/*`.
- [x] `.gitignore` melindungi `.env*` (kecuali `.env.example`), `node_modules/`, `.next/`, dan artifact test.
- [x] Smoke test pertama di `tests/unit/smoke.test.tsx` lulus.

**Verification:**
- [x] Tests pass: `npm test`
- [x] Build succeeds: `npm run typecheck && npm run lint && npm run build`
- [x] Manual check: Pastikan `git status` tidak melacak file rahasia atau `node_modules`.

**Dependencies:** None

**Files likely touched:**
- `package.json`
- `tsconfig.json`
- `next.config.ts`
- `vitest.config.ts`
- `.env.example`

**Estimated scope:** Medium (4–5 files + config)

---

## Task 2: Material You Tonal Theme Engine, CSS Tokens & AppShell

**Description:** Membangun engine warna dinamis Material Design 3 berbasis `@material/material-color-utilities` (`argbFromHex`, `hexFromArgb`, `themeFromSourceColor`, `MaterialDynamicColors`) yang menghasilkan token CSS lengkap untuk mode Dark M3 (default) dan Light M3, `ThemeContext`, modal pemilih tema interaktif (preset warna + custom hex + toggle Light/Dark + toggle *Dynamic from Track*), serta kerangka `AppShell` responsif dengan tipografi `Plus Jakarta Sans` / `JetBrains Mono` dan kurva gerak M3 playful.

**Acceptance criteria:**
- [x] Generator M3 menghasilkan seluruh token tonal (`primary`, `on-primary`, `primary-container`, `secondary-container`, `tertiary-container`, `surface`, `surface-container-lowest`..`highest`, `on-surface`, `outline-variant`) untuk seed color apa pun.
- [x] Mengganti preset, hex kustom, atau mode Dark/Light memperbarui CSS custom properties secara langsung dan tersimpan di `localStorage`.
- [x] `AppShell` menampilkan Left Rail M3 dengan pill indicator aktif (desktop) dan Bottom Navigation Bar M3 (mobile) tanpa horizontal overflow.

**Verification:**
- [x] Tests pass: `npm test -- tests/unit/m3Theme.test.ts tests/components/ThemePicker.test.tsx`
- [x] Build succeeds: `npm run typecheck && npm run build`
- [x] Manual check: Buka `/` dan ubah preset tema + toggle Dark/Light untuk memastikan seluruh surface & aksen berubah halus.

**Dependencies:** Task 1

**Files likely touched:**
- `src/lib/theme/m3Theme.ts`
- `src/context/ThemeContext.tsx`
- `src/components/theme/ThemePickerModal.tsx`
- `src/components/layout/AppShell.tsx`
- `src/app/globals.css`

**Estimated scope:** Medium (5 files)

---

## Task 3: Server Thumbnail Palette Extractor (`/api/youtube/palette`)

**Description:** Membuat endpoint server ringan untuk membaca thumbnail JPEG YouTube (`i.ytimg.com`), mendekodenya dengan `jpeg-js`, lalu mengekstrak seed color Material You menggunakan `QuantizerCelebi` + `Score` dari `@material/material-color-utilities` tanpa kuota YouTube Data API dan tanpa masalah CORS di browser.

**Acceptance criteria:**
- [x] `GET /api/youtube/palette?videoId=<11-char>` memvalidasi format `videoId` (mengembalikan `400` jika invalid).
- [x] Endpoint mengekstrak hex seed valid (`#RRGGBB`) dan mengembalikan header `Cache-Control: public, s-maxage=604800, stale-while-revalidate=2592000`.
- [x] Jika fetch thumbnail gagal atau format gambar tak terduga, endpoint tetap aman mengembalikan seed color fallback default tanpa crash.

**Verification:**
- [x] Tests pass: `npm test -- tests/api/paletteRoute.test.ts`
- [x] Build succeeds: `npm run typecheck && npm run lint`
- [x] Manual check: Panggil `/api/youtube/palette?videoId=dQw4w9WgXcQ` saat dev server jalan dan cek JSON respons.

**Dependencies:** Task 2

**Files likely touched:**
- `src/lib/theme/extractImageSeed.ts`
- `src/app/api/youtube/palette/route.ts`
- `tests/api/paletteRoute.test.ts`

**Estimated scope:** Small (3 files)

---

## Checkpoint 1: After Tasks 1–3
- [x] `npm run typecheck && npm run lint && npm test && npm run build` seluruhnya lulus.
- [x] Sistem Material You dinamis (Dark/Light M3, preset, custom hex, dan palette route) terverifikasi.

---

## Task 4: YouTube Parsers, ISO Duration Utils & Global Curated Seeds

**Description:** Menulis modul domain murni untuk parsing berbagai format URL YouTube (`watch?v=`, `youtu.be/`, `music.youtube.com/`, `shorts/`, `embed/`, serta parameter `list=`), konversi durasi ISO 8601 (`PT#H#M#S`), normalisasi query pencarian, serta daftar musik kurasi Global fallback agar Home selalu punya konten valid meski tanpa `YOUTUBE_API_KEY`.

**Acceptance criteria:**
- [x] `extractYouTubeVideoId` dan `extractYouTubePlaylistId` menangani semua format URL resmi YouTube dan menolak URL/ID invalid.
- [x] `parseIsoDurationToSec` mengonversi format seperti `PT3M45S`, `PT1H2M5S`, `PT45S` dengan akurat.
- [x] `src/lib/youtube/seeds.ts` menyediakan katalog kurasi Global lintas kategori (*Global Pop*, *Lo-Fi Focus*, *Indie & Chill*, *Electronic Pulse*) bertipe `Track[]`.

**Verification:**
- [x] Tests pass: `npm test -- tests/unit/youtubeParsers.test.ts`
- [x] Build succeeds: `npm run typecheck`
- [x] Manual check: Review cakupan test kasus tepi URL (tracking params `&si=`, timestamp `&t=`, URL non-YouTube).

**Dependencies:** Task 1

**Files likely touched:**
- `src/types/music.ts`
- `src/lib/youtube/parsers.ts`
- `src/lib/youtube/seeds.ts`
- `tests/unit/youtubeParsers.test.ts`

**Estimated scope:** Small (4 files)

---

## Task 5: YouTube Server Gateway (`/discover`, `/resolve`, `/search`) & Caching

**Description:** Mengimplementasikan Route Handlers Next.js untuk mengambil chart musik Global/ID (`videos.list` `1` unit), me-resolve URL video/playlist (`videos.list`/`playlistItems.list` `1` unit + fallback YouTube oEmbed `0` unit saat key kosong/kuota habis), dan pencarian teks ternormalisasi dengan in-memory TTL cache + Edge CDN `Cache-Control` + rate-limit ringan per IP.

**Acceptance criteria:**
- [x] `YOUTUBE_API_KEY` hanya dibaca di server; tidak ada leak key ke response atau log error.
- [x] `GET /api/youtube/search?q=<url>` mendeteksi URL YouTube dan menyelesaikannya lewat path hemat kuota (`0–1` unit) tanpa memanggil `search.list`.
- [x] Query teks berulang dengan casing/spasi berbeda memakai normalisasi yang sama dan dilayani dari cache.
- [x] Ketika `YOUTUBE_API_KEY` kosong atau kuota `403/429` terjadi, `/discover` mengembalikan curated Global fallback dan `/resolve` tetap memproses video URL lewat YouTube oEmbed.

**Verification:**
- [x] Tests pass: `npm test -- tests/api/youtubeRoutes.test.ts`
- [x] Build succeeds: `npm run typecheck && npm run lint`
- [x] Manual check: Jalankan server lokal tanpa `.env.local`, tes `/api/youtube/discover` dan `/api/youtube/resolve?url=...` memastikan fallback bekerja.

**Dependencies:** Task 4

**Files likely touched:**
- `src/lib/youtube/apiClient.ts`
- `src/app/api/youtube/discover/route.ts`
- `src/app/api/youtube/resolve/route.ts`
- `src/app/api/youtube/search/route.ts`
- `tests/api/youtubeRoutes.test.ts`

**Estimated scope:** Medium (5 files)

---

## Task 6: Home (Global Default) & Search / Paste URL UI Slices

**Description:** Membangun komponen `TrackCard` & `TrackRow` bergaya M3 Expressive (rounded container, playful hover motion, micro-badge durasi monospace), halaman `Home` (default region Global `US` dengan chip filter kategori & toggle cepat `Global / ID` serta shelf *Recently Played*), dan halaman `Search` (search pill interaktif, deteksi instan tempel link YouTube, skeleton loading, dan banner info bila berjalan dalam mode tanpa API key).

**Acceptance criteria:**
- [x] Halaman Home menampilkan chart musik Global (atau fallback kurasi) plus kategori filter interaktif tanpa horizontal overflow.
- [x] Halaman Search mendukung pencarian kata kunci (dengan debounce/submit eksplisit agar hemat kuota) sekaligus tempel URL YouTube langsung.
- [x] Setiap card/row lagu menyediakan aksi Play, Add to Queue, Like, dan Add to Playlist dengan state-layer M3.

**Verification:**
- [x] Tests pass: `npm test -- tests/components/SearchPage.test.tsx`
- [x] Build succeeds: `npm run typecheck && npm run lint && npm run build`
- [x] Manual check: Verifikasi tampilan Home & Search di desktop dan mobile viewport.

**Dependencies:** Task 2, Task 5

**Files likely touched:**
- `src/components/music/TrackCard.tsx`
- `src/components/music/TrackRow.tsx`
- `src/app/page.tsx`
- `src/app/search/page.tsx`
- `tests/components/SearchPage.test.tsx`

**Estimated scope:** Medium (5 files)

---

## Checkpoint 2: After Tasks 4–6
- [x] Seluruh parser unit test, API route test (mocked `fetch`), dan UI discovery/search test lulus.
- [x] Paste URL YouTube berjalan mulus walau `YOUTUBE_API_KEY` belum diisi.

---

## Task 7: Pure Queue Reducer & Official YouTube IFrame Player Engine

**Description:** Membangun logika antrean murni (play, next, prev, Fisher-Yates shuffle, repeat `off`/`all`/`one`, play next, add to queue, remove) dan `PlayerContext` beserta singleton loader resmi `https://www.youtube.com/iframe_api` yang aman terhadap React 19 Strict Mode, sinkron dengan `navigator.mediaSession`, dan punya auto-skip aman saat video error embed (`100`/`101`/`150`).

**Acceptance criteria:**
- [x] Unit test mencakup seluruh transisi queue (`off`, `all`, `one`, shuffle menjaga track aktif di posisi pertama/terlacak, batas anti-infinite-loop saat semua lagu error).
- [x] `PlayerContext` hanya memuat script YouTube IFrame API satu kali dan membersihkan instance pada unmount tanpa crash.
- [x] Error kode `100`, `101`, `150` memicu toast informatif + tautan buka di YouTube dan otomatis lanjut ke lagu valid berikutnya.

**Verification:**
- [x] Tests pass: `npm test -- tests/unit/queueReducer.test.ts`
- [x] Build succeeds: `npm run typecheck && npm run lint`
- [x] Manual check: Verifikasi console browser bebas error duplikat inisialisasi YouTube IFrame API.

**Dependencies:** Task 1, Task 4

**Files likely touched:**
- `src/lib/player/queueReducer.ts`
- `src/lib/player/youtubeIframeLoader.ts`
- `src/context/PlayerContext.tsx`
- `tests/unit/queueReducer.test.ts`

**Estimated scope:** Medium (4 files)

---

## Task 8: Playful Bottom PlayerBar, Desktop NowPlaying Panel & Mobile Sheet

**Description:** Membangun antarmuka pemutar musik penuh: floating M3 `PlayerBar` (tombol Play/Pause morphing lingkaran ↔ squircle, seek bar halus, volume slider, shuffle/repeat, keyboard shortcuts), panel kanan Desktop `NowPlayingPanel` dengan container `YouTubeFrame` visible minimal `280px × 200px` + tab `QueuePanel`, serta Mobile Mini Player & expandable `NowPlayingSheet` (`>= 200px × 200px`). Menghubungkan lagu aktif dengan `/api/youtube/palette` untuk memicu perubahan warna Material You dinamis.

**Acceptance criteria:**
- [x] Container `YouTubeFrame` selalu visible dan memiliki bounding box minimal `200px × 200px` saat lagu aktif baik di desktop maupun saat drawer mobile dibuka.
- [x] Ketika mode *Dynamic from Track* aktif, mengganti lagu otomatis memperbarui skema warna Material You seluruh UI secara halus.
- [x] Keyboard shortcuts (`Space`, `ArrowLeft`, `ArrowRight`, `M`, `Shift+N`, `Shift+P`) berfungsi kecuali saat fokus berada di `<input>` / `<textarea>`.

**Verification:**
- [x] Tests pass: `npm test -- tests/components/PlayerBar.test.tsx`
- [x] Build succeeds: `npm run typecheck && npm run build`
- [x] Manual check: Putar lagu di desktop & mobile viewport, uji seek, queue reorder/remove, dan amati transisi warna Material You.

**Dependencies:** Task 2, Task 3, Task 6, Task 7

**Files likely touched:**
- `src/components/player/YouTubeFrame.tsx`
- `src/components/player/PlayerBar.tsx`
- `src/components/player/QueuePanel.tsx`
- `src/components/player/NowPlayingWorkspace.tsx`
- `tests/components/PlayerBar.test.tsx`

**Estimated scope:** Medium (5 files)

---

## Checkpoint 3: After Tasks 7–8
- [x] Lagu YouTube berputar lewat player resmi dengan ukuran container patuh `>= 200px × 200px`.
- [x] Perubahan warna Material You dari lagu aktif & kontrol playful bekerja tanpa glitch.

---

## Task 9: LocalStorage Library, Liked Songs, Playlists CRUD & JSON Backup

**Description:** Mengimplementasikan adapter `localStorage` bertipe aman (`arctune:v1:library`) lengkap dengan schema validation & JSON export/import, `LibraryContext`, halaman `/library` (tab Liked Songs, Playlists, Backup JSON), halaman `/playlist/[id]` (putar semua, hapus lagu, ubah nama/hapus playlist), dan `PlaylistModal` + animasi heart pop pada tombol Like.

**Acceptance criteria:**
- [x] Data korup di `localStorage` tidak membuat aplikasi crash (fallback aman ke state kosong default).
- [x] Like lagu, tambah lagu ke playlist, buat/ubah/hapus playlist, serta Recently Played bertahan setelah page reload.
- [x] Export JSON mengunduh file `.json` valid dan Import JSON memulihkan playlist dengan validasi schema.

**Verification:**
- [x] Tests pass: `npm test -- tests/unit/libraryStorage.test.ts`
- [x] Build succeeds: `npm run typecheck && npm run lint`
- [x] Manual check: Buat playlist, like 2 lagu, refresh browser, lalu export & re-import JSON di `/library`.

**Dependencies:** Task 6, Task 8

**Files likely touched:**
- `src/lib/storage/libraryStorage.ts`
- `src/context/LibraryContext.tsx`
- `src/app/library/page.tsx`
- `src/app/playlist/[id]/page.tsx`
- `tests/unit/libraryStorage.test.ts`

**Estimated scope:** Medium (5 files)

---

## Task 10: Compressed Shareable Playlist Links (`/share?p=...`)

**Description:** Membangun encoder/decoder tautan bagikan playlist memakai `lz-string` dengan batas panjang URL aman (`<= 4000` karakter), `ShareModal` dengan tombol salin tautan & peringatan ukuran, serta halaman `/share` agar penerima tautan bisa langsung memutar semua lagu atau menyimpannya ke Library lokal mereka.

**Acceptance criteria:**
- [x] `encodeSharedPlaylist` & `decodeSharedPlaylist` melakukan round-trip lossless dan menolak payload rusak/manipulasi dengan pesan error ramah.
- [x] URL share sepanjang `> 4000` karakter memicu peringatan agar memakai Export JSON.
- [x] Membuka `/share?p=...` menampilkan nama playlist, daftar lagu, tombol *Play All*, dan *Simpan ke Library Saya*.

**Verification:**
- [x] Tests pass: `npm test -- tests/unit/shareCodec.test.ts`
- [x] Build succeeds: `npm run typecheck && npm run build`
- [x] Manual check: Copy share link dari playlist lokal, buka di tab Incognito, lalu klik *Simpan ke Library Saya*.

**Dependencies:** Task 9

**Files likely touched:**
- `src/lib/share/playlistCodec.ts`
- `src/components/music/PlaylistShareSheet.tsx`
- `src/app/share/page.tsx`
- `tests/unit/shareCodec.test.ts`

**Estimated scope:** Small (4 files)

---

## Task 11: Playwright Browser Verification, Accessibility Audit & Free Setup Guide

**Description:** Menulis E2E verification suite di `e2e/` dengan Playwright untuk menguji alur lengkap di viewport desktop (`1280×800`) dan mobile (`390×844`), memverifikasi nol horizontal overflow, kontras/focus accessibility, ukuran container player `>= 200px × 200px`, serta melengkapi `README.md` dengan panduan step-by-step mendapatkan `YOUTUBE_API_KEY` gratis di Google Cloud Console dan deploy Rp0 ke Vercel.

**Acceptance criteria:**
- [ ] Playwright tests memverifikasi Home, paste URL / search fallback, pembuatan playlist lokal, `/share?p=...` round-trip, perubahan tema Material You, dan zero horizontal overflow di desktop & mobile.
- [ ] Seluruh test suite (`npm test`), build (`npm run build`), lint, dan typecheck lulus tanpa error.
- [ ] `README.md` mendokumentasikan cara menjalankan lokal, cara membuat `YOUTUBE_API_KEY` gratis (3–5 menit), dan cara deploy gratis ke Vercel dari GitHub.

**Verification:**
- [ ] Tests pass: `npm test && npm run test:e2e`
- [ ] Build succeeds: `npm run typecheck && npm run lint && npm run build`
- [ ] Manual check: Audit `git status` & pastikan tidak ada `.env.local` atau secret sebelum commit & push.

**Dependencies:** Task 1–10

**Files likely touched:**
- `playwright.config.ts`
- `e2e/arctune.spec.ts`
- `README.md`

**Estimated scope:** Small (3 files)

---

## Checkpoint 4: Final Launch Gate
- [ ] Seluruh test unit, API, component, dan Playwright E2E lulus setelah edit terakhir.
- [ ] Tidak ada file rahasia di repositori; `SPEC.md` sinkron dengan implementasi.
- [ ] Persetujuan akhir pengguna sebelum commit/push ke `https://github.com/sirsurya-sy/ArcTune` dan deployment Vercel.
