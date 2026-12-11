# Spec: ArcTune — V1

> Status: Approved — diperbarui sesuai keputusan desain Material You (M3), region Global, dan strategi setup `YOUTUBE_API_KEY`  
> Intent source: [docs/intent/arctune.md](docs/intent/arctune.md)

---

## Assumptions

Asumsi default berikut dipakai dalam spesifikasi ini (koreksi jika ada yang perlu diubah):

1. **Runtime & Tooling**: Pengembangan memakai Node.js v24.x (`npm` v11.x) yang sudah terpasang di lingkungan saat ini, dengan TypeScript strict mode.
2. **Hosting & Cost**: Deployment gratis memakai **Vercel Hobby Plan** yang terhubung ke repositori GitHub `sirsurya-sy/ArcTune` (tidak menggunakan database berbayar, Redis eksternal, atau server terpisah).
3. **YouTube API Key**: Belum disiapkan oleh pengguna. Agen tidak dapat membuat API Key di akun Google Cloud milik pengguna secara langsung, sehingga agen menyiapkan seluruh integrasi server, `.env.example`, mode fallback **tempel URL YouTube via oEmbed (`0` unit) + katalog kurasi Global** agar aplikasi tetap berjalan penuh saat development/testing, serta panduan singkat langkah pembuatan `YOUTUBE_API_KEY` gratis (`10.000 unit/hari`) untuk dimasukkan ke `.env.local` dan Vercel Environment Variables.
4. **Curated & Trending Fallback**: Halaman Home menampilkan chart musik YouTube **Global (`regionCode=US`) sebagai default** (dengan opsi toggle cepat ke region lain seperti `ID`), serta shelf kurasi statis agar halaman awal tetap kaya dan hemat kuota.
5. **Visual Identity (Material Design 3 / Material You)**: Menggunakan sistem warna dinamis **Material You** berbasis `@material/material-color-utilities` dengan tampilan **interaktif dan playful** — seluruh warna surface (`surfaceContainerLowest`–`surfaceContainerHighest`), container, dan aksen (`primary`, `secondary`, `tertiary`) beradaptasi secara real-time mengikuti **tema/warna seed pilihan pengguna** atau **warna dominan thumbnail lagu yang sedang diputar** (*Dynamic from Track*), dengan default Dark Mode M3 dan dukungan toggle Light/Dark M3. Tipografi memakai `Plus Jakarta Sans` + `JetBrains Mono`.

---

## Objective

Membangun **ArcTune V1**, aplikasi web streaming musik bertema dark mode responsif ala Spotify/YouTube Music untuk pemakaian pribadi dan lingkaran kecil teman dekat dengan biaya **Rp0 penuh** dari pengembangan hingga deployment.

### User Stories & Acceptance Scope

1. **Menjelajah Musik (Home / Discover)**: Pengguna dapat membuka web langsung tanpa login, melihat chart musik populer YouTube, daftar kategori/mood kurasi, serta bagian *Baru Diputar* dari riwayat lokal.
2. **Mencari Lagu & Tempel Link YouTube (Search / Paste URL)**:
   - Pengguna dapat mencari lagu berdasarkan judul/artis melalui server proxy ArcTune yang ter-cache untuk menghemat kuota.
   - Pengguna dapat langsung menempel URL video YouTube (`youtube.com/watch?v=...`, `youtu.be/...`, `music.youtube.com/watch?v=...`, `youtube.com/shorts/...`) atau URL playlist publik (`?list=...`) untuk memutar atau mengimpornya tanpa membuang kuota pencarian `100` unit.
3. **Pemutar Musik Resmi & Queue (Player Engine)**:
   - Pengguna dapat memutar, menjeda, menggeser durasi (seek), mengatur volume/mute, lompat ke lagu berikutnya/sebelumnya, mengaktifkan *Shuffle*, dan memilih mode *Repeat* (`off` | `all` | `one`).
   - Antrean (*Queue*) dapat dilihat, ditambah (*Play Next* / *Add to Queue*), dihapus itemnya, dan dipilih langsung.
   - Video player resmi YouTube IFrame tetap tampil rapi dengan ukuran minimal `200px × 200px` sesuai kebijakan resmi YouTube.
   - Jika suatu video dibatasi pemiliknya agar tidak bisa di-embed (error YouTube `101`/`150`), player memberi notifikasi jelas dan otomatis melompat ke lagu berikutnya dalam antrean.
4. **Library Lokal & Berbagi Playlist (Library & Share)**:
   - Pengguna dapat menyukai lagu (*Liked Songs*) dan membuat/mengedit/menghapus playlist pribadi yang tersimpan di browser (`localStorage`).
   - Pengguna dapat melakukan export/import JSON backup library miliknya.
   - Pengguna dapat membuat tautan bagikan playlist (`/share?p=...`) agar teman yang membuka tautan tersebut bisa langsung memutar seluruh daftar lagu atau menyimpannya ke Library lokal mereka.

---

## Tech Stack

| Layer | Pilihan | Versi Target / Catatan | Alasan & Biaya |
|---|---|---|---|
| Framework | **Next.js** (App Router, TypeScript) | `^16.5.1` | Full-stack frontend + Route Handlers gratis di Vercel; menjaga `YOUTUBE_API_KEY` aman di server. |
| UI Library | **React** | `^19.3.1` | Komponen reaktif untuk player state, queue, dan library lokal. |
| Styling | **Tailwind CSS** | `^4.3.5` | Styling cepat, konsisten, bundle CSS kecil untuk dark UI responsif. |
| Icons | **Lucide React** | `^1.90.0` | Ikon UI konsisten (play, pause, queue, shuffle, share, heart). |
| Material You Color | **@material/material-color-utilities** + **jpeg-js** | `^0.4.0` / `^0.4.4` | Menghasilkan skema tonal M3 lengkap dan mengekstrak warna dominan thumbnail lagu di server tanpa CORS error. |
| Music Source | **YouTube Data API v3** + **YouTube oEmbed** | REST v3 | Katalog musik luas secara resmi dan gratis (`10.000` unit/hari). |
| Playback | **YouTube IFrame Player API** | `youtube.com/iframe_api` | Pemutar resmi patuh ToS YouTube tanpa biaya server/bandwidth audio. |
| URL Compression | **lz-string** | `^1.5.0` | Memadatkan payload share playlist agar muat di URL tanpa database. |
| Testing | **Vitest** + **React Testing Library** + **Playwright** | `vitest ^5.1.2` / `RTL ^16.3.3` / `PW ^1.66.0` | Unit/component/API route test cepat + verifikasi E2E player/layout di browser nyata. |
| Hosting & CI | **Vercel Hobby** + **GitHub** | Free Tier | Rp0, deploy otomatis dari branch `main` di `sirsurya-sy/ArcTune`. |

---

## Architecture & Technical Design

### 1. YouTube Gateway & Strategi Hemat Kuota (`10.000 unit/hari`)

YouTube Data API v3 mematok kuota default `10.000 unit/hari`, di mana `search.list` berbiaya **100 unit**, sedangkan `videos.list` dan `playlistItems.list` hanya berbiaya **1 unit**, dan `oEmbed` berbiaya **0 unit**.

- **Endpoints Server (`src/app/api/youtube/*`)**:
  - `GET /api/youtube/discover?region=US`: Memanggil `videos.list` (`chart=mostPopular`, `videoCategoryId=10`, `maxResults=24`) — hanya **1 unit** (default `region=US` / Global, mendukung override `ID`). Di-cache di server & Edge CDN (`Cache-Control: public, s-maxage=21600, stale-while-revalidate=86400`).
  - `GET /api/youtube/palette?videoId=<id>`: Mengambil thumbnail JPEG YouTube (`mqdefault.jpg`) di server, mendekode dengan `jpeg-js`, lalu mengekstrak warna seed dominan menggunakan `QuantizerCelebi` + `Score` dari `@material/material-color-utilities` (**0 unit kuota YouTube API**, di-cache panjang `s-maxage=604800`).
  - `GET /api/youtube/search?q=<query>`:
    - Deteksi URL YouTube lebih dulu di server & client:
      - URL Video tunggal → resolusi via `videos.list?id=<id>` (**1 unit**) atau fallback ke YouTube oEmbed (**0 unit** jika kuota habis / key belum ada).
      - URL Playlist (`?list=<id>`) → resolusi via `playlistItems.list` (**1 unit**, maksimal 50 lagu per impor).
    - Pencarian teks bebas → normalisasi query (`trim().toLowerCase().replace(/\s+/g, ' ')`), validasi `2..100` karakter, jalankan `search.list` (`type=video`, `videoCategoryId=10`, `maxResults=20`) + `videos.list` untuk durasi lengkap, dengan caching server & Edge CDN (`s-maxage=3600, stale-while-revalidate=86400`) serta rate-limit ringan per IP di memori agar spam ketikan tidak membakar kuota.
  - `GET /api/youtube/resolve?url=<youtubeUrl>`: Endpoint khusus untuk impor cepat URL video/playlist dengan biaya 0–1 unit.
- **Standar Error Contract**:
  - Semua API route mengembalikan JSON terstruktur `{ ok: true, data, cached, source }` atau `{ ok: false, error: { code, message } }` dengan status HTTP akurat (`400`, `429`, `503`).

### 2. Player Engine & Kepatuhan YouTube IFrame (`>= 200px × 200px`)

- Memuat `https://www.youtube.com/iframe_api` satu kali melalui singleton loader.
- **Kepatuhan Visual Embed**: Container IFrame YouTube **selalu visible dan berukuran minimal `200px × 200px`** saat video aktif dimuat (misalnya `288px × 200px` / rasio `16:9` `356px × 200px` di panel Now Playing desktop, dan minimal `200px × 200px` saat drawer Now Playing dibuka di mobile — tidak pernah disembunyikan dengan `display: none`, `visibility: hidden`, atau `1×1px`).
- **State Machine Player**:
  - Track model (`Track`): `{ id: string, title: string, channelTitle: string, thumbnailUrl: string, durationSec: number }`.
  - Queue management: `queue: Track[]`, `currentIndex: number`, `shuffle: boolean`, `repeat: 'off' | 'all' | 'one'`.
  - Penanganan error embed (`100`, `101`, `150`): tandai lagu sebagai *unplayable embed*, tampilkan pesan informatif beserta tombol buka langsung di YouTube, dan lanjutkan ke lagu berikutnya dalam antrean.
- **Integrasi Media Session**: Sinkronisasi judul, artis/channel, thumbnail, dan handler tombol media OS/headset (`play`, `pause`, `previoustrack`, `nexttrack`, `seekto`).

### 3. Local Library & Shareable Playlist Link

- Schema versi tersimpan di `localStorage` pada key `arctune:v1:library`:
  - `likedTracks: Track[]`
  - `playlists: Playlist[]`
  - `recentlyPlayed: Track[]` (maksimal 50 item terakhir)
  - `preferences: { region: 'US' | 'ID', volume: number, repeat: RepeatMode, themeMode: 'dark' | 'light', colorSource: 'dynamic' | 'preset' | 'custom', seedColor: string }`
- **Share Link (`/share?p=...`)**:
  - Playlist diserialisasi menjadi struktur ringkas (`v: 1`, `n: playlistName`, `t: [[id, title, channel, durationSec], ...]`) dan dikompresi via `lz-string` (`compressToEncodedURIComponent`).
  - Batas aman panjang URL dicek (`<= 4000` karakter; jika sangat panjang, tampilkan peringatan agar memakai Export JSON atau kurangi jumlah lagu per link).
- **Backup**: Export & Import file `.json` bervalidasi skema agar koleksi tidak hilang saat berpindah browser/perangkat.

### 4. Desain Material You (M3 Expressive), Interaksi Playful & Responsivitas

- **Website ArcTune 100% bebas iklan UI, popup, banner promosi, dan tracker pihak ketiga**.
- **Material You Dynamic Color Engine (`src/lib/theme/*` & `ThemeContext`)**:
  - Menghasilkan token CSS semantik (`--md-sys-color-primary`, `--md-sys-color-on-primary`, `--md-sys-color-primary-container`, `--md-sys-color-secondary-container`, `--md-sys-color-tertiary-container`, `--md-sys-color-surface`, `--md-sys-color-surface-container-low/default/high/highest`, `--md-sys-color-on-surface`, `--md-sys-color-on-surface-variant`, `--md-sys-color-outline-variant`) langsung dari `SchemeTonalSpot` / `themeFromSourceColor` (`@material/material-color-utilities`).
  - **Sumber Warna Adaptif**:
    1. **Dynamic from Playing Track**: Saat lagu berganti, ArcTune mengambil seed color dari `/api/youtube/palette?videoId=...` dan mentransisikan seluruh tema UI secara halus (`transition: background-color 500ms, color 300ms, border-color 400ms`).
    2. **Preset / Custom Theme Picker**: Pengguna dapat memilih preset palet M3 (misal *Violet Groove*, *Electric Cyan*, *Coral Pulse*, *Sage Chill*, *Amber Sunset*) atau color picker hex kustom untuk mengunci tema sesuai selera, serta memilih **Dark M3** (default) atau **Light M3**.
- **Estetika & Gerak Playful (M3 Expressive)**:
  - **Shape Hierarchy M3**: Kartu beradius besar (`24px`–`28px` / `extra-large`), pill indicator (`rounded-full`) di item navigasi aktif, dan tombol kontrol Play/Pause yang **berubah bentuk (*shape morph*)** secara playful antara lingkaran saat paused dan *squircle* (`16px`–`20px`) saat playing.
  - **Playful Interactive Micro-interactions**: Animasi *emphasized decelerate* dan kurva *spring* (`cubic-bezier(0.34, 1.56, 0.64, 1)`) pada hover kartu, tombol Like (*heart pop bounce*), status equalizer mini beranimasi di track yang sedang diputar, serta M3 state-layer overlay saat hover/press (tetap menghormati `prefers-reduced-motion: reduce`).
- **Layout Desktop (`>= 1024px`)**:
  - **Left Rail (`260px`)**: Brand ArcTune, navigasi utama (`Home`, `Search`, `Library`) dengan active pill M3, daftar Playlist lokal + tombol FAB/pill `+ Playlist Baru`, serta tombol cepat **Theme & Dynamic Color**.
  - **Main Viewport**: Konten halaman aktif dengan sticky M3 search pill & chip filter.
  - **Right Panel (`320px`, dapat di-toggle)**: Kartu *Now Playing* berisi container YouTube IFrame resmi (`>= 280px × 200px`), info lagu, tombol Like/Add to Playlist, indikator tema warna aktif, dan tab *Up Next Queue*.
  - **Bottom Player Bar (`88px`, floating M3 surface container)**: Info lagu aktif, kontrol Play/Pause morphing/Prev/Next/Shuffle/Repeat, seek bar interaktif dengan thumb ekspresif, dan volume slider.
- **Layout Mobile (`< 1024px`)**:
  - Navigasi M3 Navigation Bar di bagian bawah (`Home`, `Search`, `Library`).
  - Mini player pill tepat di atas bottom nav; mengetuknya membuka *Now Playing Sheet* penuh yang memuat player YouTube berukuran `>= 200px × 200px`, pemilih tema cepat, dan daftar antrean.
- **Keyboard Shortcuts (Desktop)**: `Space` (play/pause di luar input teks), `ArrowLeft` / `ArrowRight` (mundur/maju 5 detik), `M` (mute/unmute), `Shift+N` / `Shift+P` (next/prev).

---

## Commands

Seluruh perintah dijalankan dari root proyek (`d:\Project\ArcTune`) menggunakan `npm`:

```text
Install dependencies : npm install
Development server   : npm run dev
Production build     : npm run build
Start prod server    : npm run start
Lint check           : npm run lint
Typecheck            : npm run typecheck
Unit & component test: npm test
Test coverage        : npm run test:coverage
E2E / browser check  : npm run test:e2e
```

---

## Project Structure

```text
ArcTune/
├── docs/
│   └── intent/
│       └── arctune.md              # Statement of Intent yang disetujui
├── SPEC.md                         # Spesifikasi V1 ini (source of truth)
├── tasks/                          # Dibuat pada Phase 2 & 3 (plan.md, todo.md)
├── public/                         # Favicon, manifest PWA ringan, ikon ArcTune
├── src/
│   ├── app/
│   │   ├── layout.tsx              # Root layout, font, dark theme, PlayerProvider
│   │   ├── page.tsx                # Halaman Home / Discover
│   │   ├── search/page.tsx         # Halaman Search & paste URL YouTube
│   │   ├── library/page.tsx        # Halaman Liked Songs, Playlists, Export/Import
│   │   ├── playlist/[id]/page.tsx  # Detail playlist lokal
│   │   ├── share/page.tsx          # Preview & simpan playlist dari link bagikan
│   │   └── api/youtube/
│   │       ├── discover/route.ts   # Chart musik populer Global/ID (1 unit + cache)
│   │       ├── search/route.ts     # Search & URL detection (cached)
│   │       ├── resolve/route.ts    # Resolve URL video/playlist (oEmbed/API)
│   │       └── palette/route.ts    # Ekstrak warna dominan thumbnail M3 (0 unit API)
│   ├── components/
│   │   ├── layout/                 # Sidebar, MobileNav, AppShell
│   │   ├── player/                 # PlayerBar, YouTubeFrame, QueuePanel, NowPlayingSheet
│   │   ├── music/                  # TrackRow, TrackCard, PlaylistModal, ShareModal
│   │   ├── theme/                  # ThemePickerModal, DynamicThemePreview
│   │   └── ui/                     # M3 Button, SearchPill, Chip, Toast, Skeleton
│   ├── context/
│   │   ├── ThemeContext.tsx        # Material You dynamic color & light/dark tokens
│   │   ├── PlayerContext.tsx       # State playback, queue, shuffle, repeat
│   │   └── LibraryContext.tsx      # State playlists, likes, history, sync localStorage
│   ├── lib/
│   │   ├── theme/                  # Generator M3 tonal palette & CSS variable mapper
│   │   ├── youtube/                # URL parser, duration parser, API client, cache, curated seeds
│   │   ├── storage/                # Safe localStorage adapter, schema migration, JSON export/import
│   │   └── share/                  # Encode/decode playlist link dengan lz-string
│   └── types/
│       └── music.ts                # Track, Playlist, QueueState, ApiResult types
├── tests/
│   ├── unit/                       # Parser URL/ISO duration, share codec, storage, queue logic
│   ├── components/                 # Komponen UI & state player/library
│   └── api/                        # Kontrak route handlers dengan mocked fetch
├── e2e/                            # Verifikasi browser nyata (Playwright)
├── .env.example                    # Template YOUTUBE_API_KEY (tanpa nilai rahasia)
└── next.config.ts                  # Konfigurasi image domain (i.ytimg.com) & caching
```

---

## Code Style

- TypeScript `strict: true`, hindari `any` (pakai union/discriminated types dan type guard eksplisit).
- Komponen UI kecil, single-purpose, dipisahkan dari logika bisnis murni di `src/lib/*`.
- Setiap function publik di `src/lib/*` memiliki docstring ringkas; komentar hanya menjelaskan *why* yang tidak langsung terbaca dari kode.
- Contoh pola kode yang diharapkan:

```typescript
/** Parse a YouTube video ID from watch, short, embed, or music URLs. */
export function extractYouTubeVideoId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  const host = parsed.hostname.replace(/^www\./, '').replace(/^m\./, '');
  if (host === 'youtu.be') {
    const id = parsed.pathname.slice(1).split('/')[0] ?? '';
    return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
  }

  if (host === 'youtube.com' || host === 'music.youtube.com') {
    const vParam = parsed.searchParams.get('v');
    if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;

    const match = parsed.pathname.match(/^\/(?:embed|shorts)\/([a-zA-Z0-9_-]{11})/);
    return match?.[1] ?? null;
  }

  return null;
}
```

---

## Testing Strategy

1. **Unit Tests (`tests/unit/`, Vitest)**:
   - Parser URL YouTube (watch, `youtu.be`, `music.youtube.com`, shorts, playlist ID, input invalid).
   - Konverter durasi ISO 8601 (`PT3M45S` → `225`, `PT1H2M5S` → `3725`).
   - Logika queue (`next`, `prev`, `shuffle` Fisher-Yates, `repeat` `off`/`all`/`one`).
   - Codec share link (`encodeSharedPlaylist` / `decodeSharedPlaylist` + validasi payload rusak/berlebih).
   - Adapter `localStorage` (schema valid, data korup fallback aman, export/import).
2. **API Route Tests (`tests/api/`, Vitest dengan mocked `fetch`)**:
   - Memastikan query pencarian ternormalisasi, respons cache bekerja, URL video diarahkan ke path hemat kuota (`1`/`0` unit) bukan `search.list` (`100` unit), dan error `400`/`429`/`503` ditangani bersih.
3. **Component & Browser E2E Verification (`tests/components/` & `e2e/` / DevTools)**:
   - Alur UI: tambah ke playlist, like lagu, buka share URL lalu simpan ke Library, navigasi responsif desktop (`1280×800`) dan mobile (`390×844`) tanpa overflow horizontal, serta verifikasi dimensi player YouTube aktif minimal `200px × 200px` saat visible.

---

## Boundaries

- **Always do**:
  - Jalankan `npm run typecheck`, `npm run lint`, dan `npm test` sebelum setiap commit.
  - Validasi dan sanitasi seluruh parameter query/URL eksternal di server maupun client.
  - Simpan hanya metadata lagu resmi YouTube (`id`, `title`, `channelTitle`, `thumbnailUrl`, `durationSec`) — tanpa menyimpan atau mendistribusikan file audio.
  - Pastikan container YouTube IFrame Player tetap terlihat minimal `200px × 200px` saat lagu aktif.
- **Ask first**:
  - Penambahan dependency pihak ketiga baru di luar stack yang tertulis di Spec ini.
  - Perubahan arsitektur penyimpanan (misalnya menambah database cloud/autentikasi di luar lokal).
  - Perubahan konfigurasi CI/CD atau workflow deployment.
- **Never do**:
  - Mengimplementasikan scraper, ekstraktor audio mentah (`ytdl-core`, `yt-dlp`, InnerTube bypass), proxy pemotong iklan YouTube, atau penghindar CAPTCHA/proteksi anti-bot.
  - Mengirim atau melakukan commit `YOUTUBE_API_KEY` atau rahasia apa pun ke repositori Git atau kode client-side (`NEXT_PUBLIC_*`).
  - Menambahkan iklan, tracker pihak ketiga, atau skrip analitik yang berbayar/mengganggu di UI ArcTune.
  - Menghapus atau melemahkan test yang gagal demi membuat build terlihat hijau.

---

## Success Criteria

1. Aplikasi build bersih tanpa error (`npm run typecheck && npm run lint && npm run build`) dan seluruh unit/component/API test lulus (`npm test`).
2. Tidak ada file rahasia atau `NEXT_PUBLIC_YOUTUBE_API_KEY` yang terekspos di bundle client maupun Git history; `.env.local` masuk `.gitignore`.
3. Halaman Home dapat menampilkan daftar musik populer & kurasi dalam `< 2 detik` pada koneksi normal (memanfaatkan cache).
4. Menempel URL YouTube valid langsung me-resolve lagu (`0–1` unit kuota) dan memutarnya lewat YouTube IFrame Player API resmi dengan container terlihat minimal `200px × 200px`.
5. Pencarian teks berulang untuk query yang sama (setelah normalisasi) dilayani dari cache tanpa memanggil ulang `search.list`.
6. Playlist dan *Liked Songs* tetap bertahan setelah browser di-refresh, dapat di-export/import sebagai JSON, dan tautan `/share?p=...` dapat dibuka di jendela incognito/perangkat lain untuk langsung diputar & disimpan.
7. Tampilan responsif rapi tanpa horizontal scroll pada viewport desktop (`1280×800`) dan mobile (`390×844`), dan aplikasi siap di-deploy Rp0 ke Vercel dari repo `https://github.com/sirsurya-sy/ArcTune`.

---

## Out of Scope (Deferred — V2 Backlog)

- **Lirik lagu sinkronisasi real-time**: ditunda karena butuh integrasi provider lirik tambahan dan sinkronisasi offset waktu player.
- **Akun user & Playlist kolaboratif cloud real-time**: ditunda agar V1 bebas login, nol biaya database/auth, dan zero-friction untuk teman dekat.
- **Room dengar bareng (*Live Jam Session*)**: ditunda karena membutuhkan WebSocket/realtime server state.
- **Unduh lagu offline (MP3/audio caching)**: di luar cakupan karena bertentangan dengan Terms of Service YouTube untuk jalur resmi web embed.
- **Custom Audio Equalizer / Visualizer Web Audio API**: tidak mungkin dilakukan pada iframe lintas-domain YouTube resmi karena pembatasan CORS browser terhadap stream media YouTube.

---

## Resolved Decisions (Ex-Open Questions)

1. **Desain & Tema**: Mengusung **Material Design 3 / Material You** yang interaktif dan playful, lengkap dengan perubahan warna UI dinamis dari pilihan tema (preset/custom hex + Dark/Light M3) maupun warna dominan lagu yang sedang diputar.
2. **Region Default Home**: **Global (`US`)** sebagai default, dengan toggle region cepat bila dibutuhkan.
3. **Kesiapan `YOUTUBE_API_KEY`**: Belum disiapkan oleh pengguna; proyek menyertakan fallback oEmbed (`0` unit) + katalog kurasi Global untuk uji lokal/demo serta panduan langkah demi langkah pembuatan API Key gratis di Google Cloud Console saat tahap konfigurasi deployment.
