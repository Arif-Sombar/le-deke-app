# Panduan Pemasangan Le-Deke

Panduan ini dikerjakan **sekali** oleh owner. Waktu yang dibutuhkan sekitar 30 menit.

Susunannya:

```
[APK di HP pegawai] ──internet──> [Apps Script (Web App)] ──> [Google Sheets]  (semua data)
                                                         └──> [Folder Google Drive] (foto)
```

---

## 1. Buat Google Sheets dan pasang Apps Script

1. Buka file Sheets **Le-Deke Data** di folder Drive toko. Kalau belum ada, buat dulu lewat [sheets.new](https://sheets.new) dengan akun Google milik toko, lalu beri nama **Le-Deke Data**.
2. Pilih menu **Extensions → Apps Script**.
3. Di editor yang terbuka:
   - Hapus semua isi `Code.gs`, lalu tempel isi file [`apps-script/Code.gs`](../apps-script/Code.gs) dari repo ini.
   - Klik ikon roda gigi (**Project Settings**), centang **Show "appsscript.json" manifest file in editor**. Kembali ke editor, buka `appsscript.json`, lalu ganti isinya dengan file [`apps-script/appsscript.json`](../apps-script/appsscript.json).
   - Klik **Save** (ikon disket).
4. Di bagian atas editor, pilih fungsi **`setup`**, lalu klik **Run**.
   - Google akan meminta izin. Klik **Review permissions**, pilih akun toko, lalu **Advanced → Go to ... (unsafe) → Allow**. Peringatan "unsafe" ini muncul karena skripnya buatan sendiri, bukan dari Google.
   - Setelah selesai, Sheets Anda akan punya tab `pegawai`, `absensi`, `transaksi_cuci`, `pengeluaran`, dan `config`. Di folder yang sama dengan file Sheets juga akan muncul folder **Le-Deke Foto**.

## 2. Isi data awal di Sheets

**Tab `config`.** Isi kolom `nilai`:

| kunci | isi dengan |
|---|---|
| `lokasi_lat`, `lokasi_lng` | Koordinat toko. Di Google Maps, tekan lama di lokasi toko lalu salin angkanya, misalnya `-5.1477` dan `119.4327`. |
| `radius_meter` | Jarak maksimal check-in dari toko. Bawaannya 150. **Di luar jarak ini check-in ditolak**, jadi `lokasi_lat`/`lokasi_lng` wajib diisi dengan benar. |
| `akurasi_gps_maks` | Akurasi GPS terburuk yang masih diterima saat check-in (meter). Bawaannya 100. |
| `harga_full`, `harga_luar_saja`, `harga_bus` | Harga cuci. **Bisa diubah kapan saja tanpa update APK.** Boleh ditulis `50000` atau `50.000`. |
| `kategori_belanja` | Daftar kategori belanja, dipisah koma. |
| `harga_custom_maks` | Harga Khusus paling besar yang boleh diisi pegawai. Bawaannya 500000. |
| `belanja_maks` | Nominal satu kali belanja paling besar yang boleh diisi pegawai. Bawaannya 2000000. |
| `pajak_nama`, `pajak_npwp` | Nama dan NPWP/NIK pemilik, untuk dicetak di laporan pajak PDF. |
| `pajak_tarif_persen`, `pajak_bebas_omzet` | Tarif PPh Final UMKM (bawaan `0.5`) dan omzet setahun yang tidak dikenai pajak (bawaan `500000000`). Ubah hanya kalau aturannya berubah. |
| `omzet_luar_aplikasi` | Omzet tahun ini yang tidak tercatat di aplikasi, misalnya bulan-bulan sebelum aplikasi dipakai. Isi per bulan, contoh `2026-01=12000000, 2026-02=15000000`. Penting supaya batas Rp500 juta dihitung benar. |
| `versi_minimal`, `link_apk` | Untuk update APK (lihat langkah 7). |

**Tab `pegawai`.** Setup sudah membuat dua akun contoh, `owner` dan `budi`, dengan PIN **1234**. **Segera ganti PIN-nya.**

| kolom | keterangan |
|---|---|
| `username` | Huruf kecil, tanpa spasi. Dipakai saat login. |
| `nama` | Nama yang tampil di aplikasi. |
| `pin` | PIN untuk login. |
| `peran` | `pegawai` atau `owner`. |
| `status` | `aktif` atau `nonaktif`. Akun nonaktif otomatis keluar dari aplikasi. |

> Jangan mengubah nama tab atau nama kolom di baris 1. Menambah kolom baru di sebelah kanan boleh.
> Data transaksi sebaiknya tidak diedit manual. Kalau perlu koreksi, edit seperlunya. Menghapus baris tidak membuat nomor antrian dobel, tetapi kolom `id` jangan diubah karena dipakai untuk mencegah catatan dobel saat sinyal putus.

## 3. Deploy sebagai Web App

1. Di editor Apps Script, klik **Deploy → New deployment**.
2. Klik ikon roda gigi di samping "Select type", lalu pilih **Web app**.
3. Isi pengaturannya:
   - **Execute as:** *Me*
   - **Who has access:** *Anyone*
4. Klik **Deploy**, lalu salin **Web app URL**. Bentuknya `https://script.google.com/macros/s/..../exec`.
5. Untuk mengecek, buka URL itu di browser. Kalau muncul `{"ok":true,"pesan":"API Cuci Mobil Le-Deke aktif."}`, berarti berhasil.

> **Kalau nanti `Code.gs` diubah:** pilih **Deploy → Manage deployments**, klik ikon pensil, ubah *Version* menjadi **New version**, lalu **Deploy**.
>
> **Pindah dari versi yang membagikan foto ke publik:** setelah memasang `Code.gs` terbaru, jalankan fungsi **`setup`** sekali (menambah baris config baru), lalu fungsi **`tutupAksesFotoLama`**. Fungsi kedua mencabut akses "siapa saja yang punya link" dari foto lama. Kalau log menulis "Jalankan lagi", jalankan ulang sampai tertulis selesai.
> **Cuaca & analisis (mulai Des 2026):** setelah memasang `Code.gs` terbaru dan membuat *New version*, jalankan fungsi **`setup`** sekali dari editor. Google akan meminta izin baru "Connect to an external service" (untuk mengambil cuaca dari Open-Meteo). Klik **Allow**. Setup memasang pemicu harian `ambilCuaca` (jam 04:00 WITA) dan langsung mengisi tab **`cuaca`** mundur sampai transaksi pertama. Syaratnya `lokasi_lat` dan `lokasi_lng` sudah diisi. Tab `cuaca` diisi otomatis; jangan diedit. Kalau satu hari gagal diambil (misalnya layanan cuaca sedang menolak), hari itu dicoba lagi besok paginya.
>
> Dengan cara ini URL tetap sama. Jangan memakai "New deployment" lagi, karena URL-nya akan berubah dan semua APK harus dibuat ulang.

## 4. Buat kunci tanda tangan APK (sekali seumur hidup aplikasi)

Android hanya mau memasang update kalau APK baru ditandatangani dengan **kunci yang sama** seperti APK lama.
**Kalau kunci ini hilang, semua pegawai harus meng-uninstall aplikasi lalu memasang ulang.** Simpan cadangannya di tempat aman, misalnya Google Drive pribadi dan flashdisk.

Buat kuncinya di komputer yang sudah terpasang Java atau Android Studio:

```bash
keytool -genkeypair -v -keystore ledeke.jks -alias ledeke -keyalg RSA -keysize 2048 -validity 10000
```

Isi password, lalu ingat atau catat password tersebut. Setelah itu ubah file kunci menjadi teks base64:

```bash
# Linux / Mac
base64 -w0 ledeke.jks > ledeke.jks.txt      # Mac: base64 -i ledeke.jks -o ledeke.jks.txt
# Windows (PowerShell)
[Convert]::ToBase64String([IO.File]::ReadAllBytes("ledeke.jks")) > ledeke.jks.txt
```

> ⚠️ Repo ini **publik**. Jangan pernah meng-commit `ledeke.jks`, password, atau `ledeke.jks.txt` ke repo.

## 5. Isi GitHub Secrets

Di GitHub, buka repo ini, lalu **Settings → Secrets and variables → Actions → New repository secret**. Buat 5 secret berikut:

| Nama secret | Isi |
|---|---|
| `LEDEKE_API_URL` | Web App URL dari langkah 3. |
| `LEDEKE_KEYSTORE_BASE64` | Seluruh isi `ledeke.jks.txt`. |
| `LEDEKE_KEYSTORE_PASSWORD` | Password keystore. |
| `LEDEKE_KEY_ALIAS` | `ledeke`, atau alias yang Anda pakai. |
| `LEDEKE_KEY_PASSWORD` | Password kunci. Biasanya sama dengan password keystore. |

## 6. Buat APK

APK dibuat otomatis setiap kali ada perubahan kode yang di-push ke GitHub. Bisa juga dijalankan manual lewat **Actions → Build APK → Run workflow**.

1. Buka tab **Actions** dan klik proses build yang paling baru (yang bertanda hijau).
2. Di bagian **Artifacts**, unduh `le-deke-vX.Y.Z-kodeN.apk`. Hasilnya berupa file zip yang berisi APK.

Kalau nama file berakhiran `-TES.apk`, artinya secret kunci di langkah 5 belum diisi. APK tes seperti ini **jangan disebar** ke pegawai.

### Memasang di HP pegawai

1. Kirim file APK lewat WhatsApp atau Google Drive.
2. Buka file tersebut di HP. Android akan meminta izin "Instal aplikasi tidak dikenal" untuk WhatsApp atau Drive. Izinkan.
3. Kalau Play Protect memberi peringatan, pilih **Tetap instal**. Peringatan ini muncul karena aplikasi tidak berasal dari Play Store.
4. Saat check-in pertama kali, izinkan akses **Lokasi** (pilih **lokasi akurat/tepat**, bukan perkiraan) dan **Kamera**.

## 7. Mengirim update

1. Di file [`versi.json`](../versi.json), naikkan `kode` (misalnya `1` menjadi `2`; harus selalu bertambah) dan `nama` (misalnya `1.0.0` menjadi `1.1.0`). Lalu push.
2. Unduh APK baru dari tab Actions (langkah 6), unggah ke Google Drive, lalu atur aksesnya menjadi **Anyone with the link**.
3. Di tab `config`:
   - Isi `link_apk` dengan link Drive tersebut.
   - Kalau versi lama **wajib** diganti, ubah `versi_minimal` menjadi kode baru. HP yang masih memakai versi lama akan langsung menampilkan layar "Ada versi baru aplikasi" beserta tombol unduh.
4. Atau cukup kirim APK baru lewat WhatsApp. Pegawai membukanya, lalu memilih **Update**. Data login tetap tersimpan.

---

## Batasan yang perlu diketahui

- **Kecepatan:** setiap simpan atau muat butuh sekitar 1–3 detik. Ini wajar untuk Apps Script.
- **Kuota gratis Google:** sangat cukup untuk beberapa pegawai dan ratusan mobil per hari.
- **Foto** disimpan di folder Drive **Le-Deke Foto** dan **tidak dibagikan** ke siapa pun. Menu owner di aplikasi mengambilnya lewat server setelah login sebagai owner. Foto yang lebih tua dari `umur_foto_hari` (bawaan 60 hari) dipindah ke tempat sampah Drive setiap jam 03:00 WITA (Drive mengosongkannya sendiri setelah 30 hari), tetapi barisnya di Sheets tetap ada.
- **Check-in pegawai** (APK versi 1.1.0 ke atas): hanya bisa dilakukan dalam `radius_meter` dari titik toko, dengan GPS yang cukup akurat (`akurasi_gps_maks`), dan ditolak kalau terdeteksi aplikasi pengubah lokasi (fake GPS). Lokasi diambil ulang tepat saat tombol Check-in ditekan. Foto stok kopi diambil dengan kamera di dalam aplikasi (tidak bisa dari galeri) dan diberi cap nama, jam, dan koordinat. APK versi lama diminta update saat check-in. Deteksi fake GPS memakai tanda dari Android; HP yang di-root atau aplikasi yang dimodifikasi masih bisa mengakalinya.
- **Pajak (menu owner):** kartu Pajak menampilkan PPh Final UMKM 0,5% per bulan (PP 55/2022 s.t.d.d. PP 20/2026, untuk wajib pajak orang pribadi): omzet kotor, omzet sejak Januari dibanding batas bebas Rp500 juta, PPh yang harus disetor, dan tenggatnya. Angka ini **hanya catatan** dan tidak mengurangi upah pegawai. Tombol **Unduh PDF** membuat rekap untuk kantor pajak; salinannya tersimpan di folder Drive `Le-Deke Foto/laporan_pajak`. Rekap ini bukan bukti setor dan sebaiknya dicocokkan dengan konsultan atau KPP.
- **Upah per pegawai** dihitung dari jam check-in sampai pegawai menekan "Pulang". Selama belum menekan "Pulang", pegawai dianggap masih bekerja dan ikut mendapat bagian dari setiap mobil.
- **Gaji bulanan (menu owner):** kartu Gaji pegawai menjumlah upah harian tiap pegawai selama sebulan (bulan dari tanggal yang sedang dilihat), lalu membulatkan totalnya **ke atas** ke kelipatan Rp5.000 (Rp35.000 tetap Rp35.000, Rp35.001 jadi Rp40.000). Upah harian tidak dibulatkan; pembulatan hanya pada total akhir bulan. Kelipatannya diatur di `KELIPATAN_GAJI` di Code.gs.
- **Login:** setelah 5 kali salah PIN, akun dikunci selama 15 menit. Sesi login berlaku 12 jam.

## Untuk pengembang

```bash
npm install                 # butuh Node 24+
cp .env.example .env        # isi VITE_API_URL
npm run dev                 # coba di browser (kamera memakai pilih-file)
npm run uji:backend         # uji logika Code.gs dengan simulasi Sheets/Drive
npm run apk:debug           # butuh Android SDK + Java 21
```

Untuk build APK rilis di komputer sendiri, buat file `android/keystore.properties` (jangan di-commit) yang berisi `storeFile`, `storePassword`, `keyAlias`, dan `keyPassword`.
