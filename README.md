# Panduan Pemakaian ArcTune

**ArcTune** adalah website streaming musik gratis bergaya **Material Design 3 (Material You)** yang memutar lagu dari YouTube melalui pemutar resmi, dengan antarmuka bersih tanpa iklan tambahan dan dapat langsung dipakai tanpa perlu membuat akun.

Akses aplikasi online: **https://arctune-flame.vercel.app**

---

## 1. Menjelajahi Musik di Home, Categories, dan Artists

1. Buka **https://arctune-flame.vercel.app** (tampilan default **Light Mode** dan bahasa **English**, dapat diganti lewat saklar **EN | ID** di kanan atas).
2. Di sidebar kiri tersedia menu **Home**, **Categories** (`/categories`), **Artists** (`/artists`), serta dropdown **Playlists** untuk membuka **Library & Saved** (`/library`) atau playlist tersimpan secara langsung.
3. Pada halaman **Home**, kamu dapat memilih wilayah **Global** atau **Indonesia** dan menyaring daftar lagu di bawahnya lewat tombol kategori tanpa mengubah banner utama.
4. Pada setiap kartu lagu, tersedia tombol **Play/Pause**, **Like (Hati)**, **Add to Queue**, dan **`+`** (simpan ke playlist).

---

## 2. Pencarian Instan & Tempel Tautan YouTube

Gunakan kolom **Search** di bagian atas halaman mana pun (tanpa perlu berpindah halaman khusus atau menekan Enter):

- **Pratinjau langsung saat mengetik**: begitu mengetik minimal 2 huruf, daftar hasil yang akurat tampil seketika dan siap diputar. Ketika lagu dari pencarian diputar, antrean putar (*Up Next*) otomatis diisi rekomendasi lagu ber-genre/mood mirip tanpa mengulang lagu yang sama.
- **Tempel tautan YouTube langsung**: tempel link video atau playlist YouTube (`youtube.com/watch`, `youtu.be`, `music.youtube.com`, `shorts`, atau `playlist?list=...`) lalu klik hasilnya atau tombol **Load Link** / **Muat Tautan**.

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

## 4. Mengatur Tema & Warna (Settings)

Tekan tombol **Settings / Pengaturan** (ikon roda gigi) di bagian bawah sidebar (desktop) atau pojok kanan atas (HP):

- **Appearance Mode / Mode Layar**: pilih **Light Mode** (default) atau **Dark Mode** (logo **ARC Tune** ikut menyesuaikan warna secara otomatis).
- **Color Source / Sumber Warna Dinamis**:
  - **Follow Cover Art / Ikuti Sampul Lagu**: warna antarmuka menyesuaikan sampul lagu yang sedang diputar.
  - **Selected Color / Warna Pilihan**: kunci palet tetap dari preset atau masukkan kode warna hex kustom.
- **Palette Character**: pilih *Tonal*, *Expressive*, atau *Vibrant*.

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
