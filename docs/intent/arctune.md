# Statement of Intent: ArcTune (V1)

- **Outcome**: Web streaming musik **ArcTune** (dark mode responsif ala Spotify/YouTube Music, UI bersih bebas iklan tambahan) yang memakai jalur resmi YouTube (`YouTube Data API v3` + `YouTube IFrame Player API`) di atas Next.js (TypeScript) + Tailwind CSS dan di-deploy gratis ke Vercel.
- **User**: Pemakaian pribadi dan lingkaran kecil / teman-teman dekat, baik lewat browser desktop maupun HP, langsung pakai tanpa login.
- **Why now**: Ingin membangun web pemutar musik sendiri bernama ArcTune yang terhubung ke repositori `sirsurya-sy/ArcTune` dengan biaya Rp0 dari awal pengembangan hingga live online.
- **Success**: Teman-teman bisa membuka URL ArcTune, menjelajahi halaman Home/Discover, mencari lagu atau menempel URL YouTube, memutar lagu dengan kontrol lengkap (Queue, Shuffle, Repeat, Seek) plus mini video card resmi yang rapi, menyimpan Liked Songs & Playlist lokal, dan membagikan playlist lewat link.
- **Constraint**: Total biaya Rp0 (gratis penuh), memakai API Key YouTube Data v3 gratis (aman di server + caching agar hemat kuota 10.000 unit/hari), mematuhi aturan embed YouTube resmi (iklan bawaan player tetap mengikuti sistem YouTube / status akun pendengar masing-masing), serta tanpa sistem akun/database kompleks.
- **Out of scope**: Bypass/scraping/pemotongan paksa iklan YouTube, unduh file MP3, sistem akun/login & playlist kolaboratif cloud real-time, room dengar bareng (live jam), serta lirik sinkronisasi real-time di V1.
