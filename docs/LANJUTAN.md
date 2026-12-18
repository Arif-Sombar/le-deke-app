# Catatan lanjutan (status per 18 Des 2026)

Catatan ini untuk melanjutkan pekerjaan di sesi berikutnya.

## Sudah selesai
- Backend Google Sheets + Apps Script (terikat di dalam file "Le-Deke Data") sudah terpasang dan sudah diuji langsung.
- Koordinat toko sudah diisi di tab `config`.
- Aplikasi Android (React + Capacitor) dan build APK lewat GitHub Actions.
- **Baca plat otomatis** dengan ML Kit di HP: `src/lib/plat.ts`, `src/lib/bacaPlat.ts`,
  `android/.../BacaTeksPlugin.java`, uji `npm run uji:plat`. Belum diuji di HP sungguhan.
- **Mockup UI** di `docs/mockup/` (juga ada sebagai kanvas "Mockup UI Le-Deke" di Claude).

## Mockup
- Layar 1–7: alur pegawai dan rekap manager (versi awal).
- Layar 8–12 (versi ringkas, setelah masukan "terlalu ramai, terlalu banyak tulisan"):
  - 8 `Pelanggan.dc.html`: halaman progres untuk pelanggan di HP
  - 9 `PapanTV.dc.html`: papan antrian untuk TV ruang tunggu
  - 10 `PosterQR.dc.html`: poster QR A5
  - 11 `CatatMobilWarna.dc.html`: catat mobil dengan plat dan warna otomatis
  - 12 `AntrianPegawai.dc.html`: antrian pegawai dengan tombol "Selesai"
- Semua layar (1–12) dibuat ulang dengan `python3 docs/mockup/generator/buat.py`;
  screenshot: `node docs/mockup/generator/render.cjs <folder mockup> <folder keluaran> [nama ...]`.

## Keputusan pemilik untuk halaman progres pelanggan
- Ada 2 tempat cuci, dan pelanggan biasanya menunggu di tempat.
- Pelanggan hanya melihat **nomor antrian**, tanpa plat, dengan ikon mobil sesuai warnanya.
- Halaman pelanggan dan papan TV dilayani Apps Script yang sudah ada, supaya tidak perlu server tambahan.
- Pemilik minta tampilan sederhana: hierarki jelas, sedikit tulisan.
- **Disetujui pemilik:**
  - desain versi ringkas (layar 8–12) dipakai
  - pegawai **wajib** mengetuk "Selesai" untuk setiap mobil
  - layar 1–7 juga diubah ke gaya ringkas: satu fokus per layar, 3 ukuran huruf, sedikit tulisan.
    Mockup layar 1–7 versi ringkas **sudah dibuat** (juga lewat `buat.py`) dan menunggu persetujuan pemilik
    sebelum aplikasi diubah. Alur pegawai: 1 Masuk → 2 Absen → 3 Beranda → 4 Foto mobil → 11 Isi data
    → 5 Nomor antrian → 12 Antrian. Ukuran huruf: 13 / 16 / 24, ditambah satu angka utama per layar.

## Rencana teknis (desain sudah disetujui, siap dikerjakan)
1. Sheet `transaksi_cuci` mendapat kolom `warna`, `waktu_mulai`, `waktu_selesai`, dan `kode_tempat`.
2. Aksi baru di `AKSI` (Code.gs) dan di `api.ts`: `selesaiCuci`. Ubah keduanya, lalu jalankan `npm run uji:backend`.
3. Halaman publik `doGet?p=antrian` (HtmlService) yang hanya menampilkan nomor, warna, dan status, diperbarui tiap 30 detik.
4. Tebak warna mobil dari foto, dihitung di HP lewat canvas.
5. Perubahan Code.gs perlu login Google pemilik lagi supaya deployment yang lama bisa diperbarui.

## Backend Apps Script (diperbarui 18 Des 2026)
- Kode dari branch `claude/confident-feynman-r9zc4w` sudah terpasang. Deployment yang sama naik ke versi 2, URL tidak berubah.
- Cadangan kode lama ada di Drive: `Code_lama_2026-12-18.gs`.
- **Menunggu pemilik:**
  1. Jalankan `setup` sekali dari editor Apps Script. Langkah ini menambah 7 baris config baru.
  2. Isi `pajak_nama`, `pajak_npwp` (diketik sendiri oleh pemilik di Sheets, bukan lewat chat), dan `omzet_luar_aplikasi` (boleh kosong).
  3. Jalankan `tutupAksesFotoLama` hanya setelah HP owner memakai APK baru. Ulangi sampai log menulis "selesai".
- Perubahan kecil setelah versi 2 (belum terpasang, tidak mendesak): `pengaturanPublik_` kini mengirim
  persentase bagi hasil (`bagi`) supaya label di menu owner ikut `BAGI`. Aplikasi memakai 40/40/20 kalau
  backend belum diperbarui, jadi boleh ikut terpasang pada pembaruan backend berikutnya.

## Ditunda sampai pemilik ada di depan PC
1. Buat keystore APK.
2. Isi 5 GitHub Secrets (`LEDEKE_API_URL`, `LEDEKE_KEYSTORE_BASE64`, `LEDEKE_KEYSTORE_PASSWORD`,
   `LEDEKE_KEY_ALIAS`, `LEDEKE_KEY_PASSWORD`).
3. Build APK bertanda tangan yang pertama, lalu uji di HP. Termasuk menguji ketepatan baca plat.
4. Ganti PIN contoh (1234) dan akun contoh, lalu tambahkan pegawai yang sebenarnya.
5. Bersih-bersih:
   - cabut akses "clasp" di akun Google
   - hapus file JSON "Le-Deke Backend" di Drive
   - kosongkan link Vercel di bagian About repo
   - putuskan proyek Vercel
   - ekspor lalu hapus Supabase
