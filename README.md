# Panduan Pemakaian ArcTune

**ArcTune** adalah website streaming musik gratis bergaya **Material Design 3 (Material You)** yang memutar lagu dari YouTube melalui pemutar resmi, dengan antarmuka bersih tanpa iklan tambahan dan dapat langsung dipakai tanpa perlu membuat akun.

Akses aplikasi online: **https://arctune-flame.vercel.app**

---

## 1. Menjelajahi Musik di Halaman Home

1. Buka **https://arctune-flame.vercel.app** melalui browser desktop atau HP.
2. Pada halaman **Home**, kamu dapat:
   - Memilih wilayah chart antara **Global** (default) atau **Indonesia**.
   - Menyaring daftar lagu berdasarkan kategori yang tersedia.
   - Melihat bagian **Baru Diputar** yang muncul otomatis setelah kamu memutar lagu.
3. Pada setiap kartu lagu, kamu bisa menekan:
   - **Tombol Play**: langsung memutar lagu tersebut.
   - **Ikon Hati**: menyimpan atau menghapus lagu dari daftar **Disukai**.
   - **Ikon Tambah Antrean**: memasukkan lagu ke daftar antrean putar.
   - **Ikon `+`**: menyimpan lagu ke playlist pilihanmu atau membuat playlist baru.

---

## 2. Mencari Lagu atau Menempel Tautan YouTube

Buka menu **Cari** (atau klik **Cari / Tempel URL** dari halaman Home):

- **Cari berdasarkan kata kunci**: ketik judul lagu atau nama artis, lalu tekan **Cari Musik**.
- **Tempel tautan YouTube langsung**: tempel link video atau playlist YouTube untuk memuat lagu dengan cepat tanpa memakan kuota pencarian:
  - `https://www.youtube.com/watch?v=...`
  - `https://youtu.be/...`
  - `https://music.youtube.com/watch?v=...`
  - `https://www.youtube.com/shorts/...`
  - `https://www.youtube.com/playlist?list=...`

---

## 3. Kontrol Pemutar, Antrean & Pintasan Keyboard

Saat lagu diputar, bilah kontrol pemutar muncul di bagian bawah layar:

- **Kontrol Utama**: Play/Pause, Lagu Sebelumnya, Lagu Berikutnya, geser durasi lagu, atur volume/bisukan suara, **Acak** (*Shuffle*), dan **Mode Ulangi** (*off*, ulangi semua antrean, atau ulangi satu lagu).
- **Panel Video & Antrean Putar**:
  - Di **desktop layar lebar**, panel kanan menampilkan pemutar video resmi YouTube beserta daftar **Antrean Putar** (klik lagu untuk langsung memutar, ikon sampah untuk menghapus satu lagu, atau **Kosongkan** untuk menghapus seluruh antrean).
  - Di **HP / layar sempit**, jendela mini pemutar muncul di sudut kanan bawah; tekan tombol perluas di sudut video atau ikon antrean pada bilah pemutar untuk membuka tampilan penuh *Sedang Diputar* (tekan `Escape` atau tombol panah bawah untuk menutup).
- **Pintasan Keyboard (Desktop)** *(aktif saat tidak mengetik di kolom input)*:
  - `Spasi`: Putar / Jeda lagu
  - `Panah Kiri` / `Panah Kanan`: Mundur / Maju 5 detik
  - `M`: Bisukan / Bunyikan suara
  - `Shift + N`: Lagu berikutnya
  - `Shift + P`: Lagu sebelumnya

### Catatan Pemutaran Resmi YouTube
- ArcTune menggunakan pemutar resmi YouTube sehingga website ArcTune sendiri tidak menyisipkan iklan apa pun, namun iklan bawaan di dalam video tetap mengikuti kebijakan YouTube dan status akun YouTube pendengar masing-masing.
- Apabila pemilik video menonaktifkan pemutaran embed, ArcTune akan menampilkan pemberitahuan beserta tautan **Buka di YouTube** dan otomatis melompat ke lagu berikutnya di antrean.

---

## 4. Mengatur Tema Material You

Tekan tombol **Material You** di bagian bawah sidebar (desktop) atau tombol **Tema** di header atas (HP) untuk menyesuaikan warna seluruh antarmuka:

- **Tampilan Dasar**: pilih **Dark M3** atau **Light M3**.
- **Sumber Warna Dinamis**:
  - **Adaptif Lagu**: warna permukaan, tombol, dan aksen seluruh aplikasi otomatis berubah menyesuaikan warna dominan dari sampul lagu yang sedang diputar.
  - **Tema Pilihan**: mengunci warna favorit dari preset (*Oceanic Cyan*, *Violet Groove*, *Coral Pulse*, *Sage Chill*, *Amber Vinyl*, *Rose Echo*) atau memilih kode warna hex kustom di bagian **Warna Kustom**.
- **Karakter Palet M3**: pilih gaya *Expressive*, *Tonal Spot*, atau *Vibrant*.

---

## 5. Mengelola Playlist Lokal & Backup JSON

Karena ArcTune berjalan tanpa login, semua koleksi disimpan secara lokal di browser perangkat yang sedang kamu pakai melalui menu **Library**:

- **Playlist**: buat playlist baru, tekan **Buka Playlist** untuk memutar semua lagu, **Ubah Nama**, keluarkan lagu tertentu, atau **Hapus** playlist.
- **Disukai & Baru Diputar**: lihat kumpulan lagu yang kamu sukai dan riwayat 50 lagu terakhir yang diputar.
- **Backup JSON**:
  - Tekan **Unduh Backup JSON** untuk menyimpan cadangan seluruh playlist dan lagu disukai ke file `.json` sebelum membersihkan data browser atau pindah perangkat.
  - Tekan **Pulihkan dari File JSON** untuk mengembalikan atau menggabungkan data dari file backup.

---

## 6. Berbagi Playlist ke Teman

1. Buka **Library** -> pilih playlist yang ingin dibagikan -> tekan **Buka Playlist**.
2. Tekan tombol **Bagikan**, lalu klik **Salin Link**.
3. Kirim tautan `/share?p=...` tersebut ke teman-temanmu.
4. Saat teman membuka tautan tersebut, mereka dapat langsung menekan **Putar Semua** atau **Simpan ke Library Saya** agar tersimpan di browser mereka.

> **Tips**: Jika playlist berisi terlalu banyak lagu sehingga panjang tautan melebihi 4000 karakter (rawan terpotong di aplikasi chat), bagikan menggunakan file hasil **Unduh Backup JSON** di menu **Library**.

---

Dokumentasi spesifikasi dan rencana teknis proyek tersedia di [SPEC.md](SPEC.md) dan [tasks/plan.md](tasks/plan.md).
