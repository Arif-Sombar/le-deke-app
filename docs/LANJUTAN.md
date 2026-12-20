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
    Mockup layar 1–7 versi ringkas **sudah dibuat** (juga lewat `buat.py`) dan **disetujui pemilik
    (18 Des 2026): semua layar 1–12 disetujui**, aplikasi boleh diubah mengikuti mockup. Alur pegawai: 1 Masuk → 2 Absen → 3 Beranda → 4 Foto mobil → 11 Isi data
    → 5 Nomor antrian → 12 Antrian. Ukuran huruf: 13 / 16 / 24, ditambah satu angka utama per layar.

## Fitur antrian & progres cuci (selesai di kode, menunggu Code.gs ditempel)
- Layar 1–7 sudah memakai gaya ringkas (APK 1.1.0 → 1.2.0). Layar login tetap memakai pilihan nama (`daftarPegawai`),
  bukan isian nama seperti di mockup lama `Main.dc.html`; ketik username hanya untuk owner atau kalau daftar gagal dimuat.
- `transaksi_cuci` mendapat kolom `warna`, `status_cuci` (antri/dicuci/selesai), `tempat`, `waktu_mulai`,
  `waktu_selesai`, `selesai_oleh`. Kolom ini ditambahkan otomatis saat mobil pertama dicatat; tidak perlu `setup`.
  Baris lama tanpa `status_cuci` tidak ikut antrian.
- Mobil baru langsung masuk tempat yang kosong; kalau penuh, antri. Pegawai menekan **Selesai** di layar Antrian,
  lalu mobil antri berikutnya otomatis masuk ke tempat itu.
- Aksi baru: `antrian`, `selesaiCuci`; `dashboard` dan `catatCuci` membawa data antrian/warna.
- Halaman publik di URL Web App yang sama: `?p=antrian` (HP pelanggan, lewat QR poster) dan `?p=tv` (papan TV).
  Hanya nomor, warna, dan perkiraan waktu; tanpa plat. Datanya dari `?p=data`, disimpan di cache 15 detik.
- Config baru (opsional, punya nilai bawaan): `jam_tutup` (17:00, pulang otomatis dihitung saat dibaca, tidak ditulis ke Sheets),
  `jumlah_tempat` (2), `menit_cuci` (20). Owner juga boleh menekan Selesai (Rekap → Lihat antrian). Muncul di tab config
  setelah `setup` dijalankan lagi.
- Warna mobil ditebak dari foto di HP (canvas), pegawai bisa menggantinya. Uji: `npm run uji:warna`.
- Owner: kartu "Layar pelanggan" di Rekap toko untuk membagikan poster QR dan membuka papan TV.
- Fungsi `pindahkanDataUjicoba` (dijalankan manual dari editor) memindah semua baris absensi/transaksi/pengeluaran
  ke tab `arsip_ujicoba_*` sebelum pemakaian sungguhan. Urutan lengkap ujicoba: [UJICOBA.md](UJICOBA.md).
- **Menunggu pemilik:** tempel `apps-script/Code.gs` dari `main`, lalu Deploy → Manage deployments → edit
  deployment yang ada → Version: New version → Deploy (URL tetap). APK lama tetap jalan dengan Code.gs baru,
  dan APK baru tetap jalan dengan Code.gs lama (fitur antrian disembunyikan).

## Backend Apps Script (status 18 Des 2026, malam)
- `apps-script/Code.gs` dari `main` (commit 9c5c813) sudah terpasang. Pemilik menempelnya sendiri dan memperbarui
  deployment yang sama, jadi URL tidak berubah. Sudah termasuk check-in ketat, aksi `daftarPegawai`
  (pilih nama saat login), dan `bagi`.
- `setup` sudah dijalankan: 8 baris config baru ada, dan kolom `absensi.akurasi_meter` sudah dibuat.
- Tab `pegawai` sudah berisi akun owner dan pegawai yang sebenarnya. Akun contoh sudah dihapus.
- Cadangan kode lama ada di Drive: `Code_lama_2026-12-18.gs`.
- **Menunggu pemilik:**
  1. Isi data pajak di tab config (nama wajib pajak, NPWP/NIK, omzet luar aplikasi). Pemilik mengisinya
     sendiri di Sheets, bukan lewat chat.
  2. Jalankan `tutupAksesFotoLama` hanya setelah HP owner memakai APK baru. Ulangi sampai log menulis "selesai".
  3. Ganti PIN bawaan pegawai dengan PIN masing-masing.

## Ditunda sampai pemilik ada di depan PC
1. Buat keystore APK.
2. Isi 5 GitHub Secrets (`LEDEKE_API_URL`, `LEDEKE_KEYSTORE_BASE64`, `LEDEKE_KEYSTORE_PASSWORD`,
   `LEDEKE_KEY_ALIAS`, `LEDEKE_KEY_PASSWORD`).
3. Build APK bertanda tangan yang pertama, lalu uji di HP. Termasuk menguji ketepatan baca plat.
4. Pegawai sebenarnya sudah ditambahkan; tinggal ganti PIN bawaan (lihat di atas).
5. Bersih-bersih:
   - cabut akses "clasp" di akun Google
   - hapus file JSON "Le-Deke Backend" di Drive
   - kosongkan link Vercel di bagian About repo
   - putuskan proyek Vercel
   - ekspor lalu hapus Supabase
