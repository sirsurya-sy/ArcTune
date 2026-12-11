# ArcTune

Website streaming musik bergaya **Material Design 3 / Material You** yang mengambil seluruh katalog musik dari YouTube melalui jalur resmi (`YouTube Data API v3` + `YouTube IFrame Player API`), dirancang untuk pemakaian pribadi dan komunitas kecil dengan biaya **Rp0 penuh** dari pengembangan hingga deployment.

## Fitur Utama (V1)

- **Material You Dynamic Color**: Warna permukaan (`surfaceContainer`), kontras, dan aksen berubah secara dinamis mengikuti thumbnail lagu yang sedang diputar (*Adaptif Lagu*) maupun preset/warna kustom (*Dark M3* & *Light M3*).
- **Discover Global & Regional**: Halaman Home menampilkan chart musik populer Global (`US`) dengan opsi switch ke `ID` serta koleksi kurasi siap putar.
- **Pencarian Hemat Kuota & Paste URL**: Mendeteksi tautan YouTube (`youtube.com`, `youtu.be`, `music.youtube.com`, `shorts`) untuk resolusi langsung (`0-1` unit kuota) sebelum menjalankan `search.list` (`100` unit) dengan cache server & Edge CDN.
- **Pemutar Resmi Patuh ToS**: Menggunakan YouTube IFrame Player API resmi dengan container terlihat minimal `200px × 200px`, Queue/Shuffle/Repeat, MediaSession, keyboard shortcuts, dan auto-skip informatif bila video memblokir embed (`101`/`150`).
- **Library Lokal & Share Link**: Menyimpan *Liked Songs*, *Recently Played*, dan *Playlists* di `localStorage`, dilengkapi Export/Import JSON backup dan tautan bagikan terkompresi (`/share?p=...`) tanpa perlu database atau login.

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000` di browser.

> **Catatan Mode Tanpa API Key**: Jika `.env.local` belum diisi `YOUTUBE_API_KEY`, halaman Home tetap menampilkan katalog kurasi Global dan halaman Cari tetap dapat memutar link YouTube satuan melalui YouTube oEmbed (`0` unit kuota).

## Panduan Membuat `YOUTUBE_API_KEY` Gratis (3-5 Menit)

Untuk mengaktifkan pencarian kata kunci YouTube penuh, live chart Global/ID, dan impor playlist URL (`?list=`):

1. Buka [Google Cloud Console](https://console.cloud.google.com/) dan login dengan akun Google pribadi kamu.
2. Buat project baru (misalnya `arctune-music`) atau pilih project yang sudah ada.
3. Masuk ke menu **APIs & Services -> Library**, cari **YouTube Data API v3**, lalu klik **Enable** (kuota gratis default adalah **10.000 unit/hari**).
4. Masuk ke menu **APIs & Services -> Credentials**, klik **Create Credentials -> API Key**.
5. *(Disarankan)* Klik **Edit API key** -> pada bagian **API restrictions**, pilih **Restrict key** dan centang **YouTube Data API v3** saja, lalu klik **Save**.
6. Di folder proyek ArcTune, salin `.env.example` menjadi `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
   Lalu isi:
   ```env
   YOUTUBE_API_KEY=AIzaSy...key-milikmu
   ```
7. Restart `npm run dev`. Jangan pernah commit `.env.local` ke Git (sudah masuk `.gitignore`).

## Deployment Gratis (Rp0) ke Vercel

1. Pastikan seluruh perubahan terbaru sudah di-push ke repositori GitHub `https://github.com/sirsurya-sy/ArcTune`.
2. Buka [Vercel](https://vercel.com/) dan login menggunakan akun GitHub (pilih **Hobby Plan - Free**).
3. Klik **Add New -> Project** lalu pilih repositori **ArcTune**.
4. Pada bagian **Environment Variables**, tambahkan:
   - Name: `YOUTUBE_API_KEY`
   - Value: API key dari langkah di atas.
5. Klik **Deploy**. Setiap kali kamu melakukan `git push` ke branch `main`, Vercel otomatis mem-build dan memperbarui website ArcTune secara gratis.

## Perintah Pengujian & Verifikasi

```bash
npm test              # Menjalankan Vitest unit, API, dan component tests
npm run typecheck     # Pemeriksaan TypeScript strict
npm run lint          # Pemeriksaan ESLint Next.js
npm run build         # Production build Next.js
npm run test:e2e      # Verifikasi end-to-end di browser Chrome nyata
```
