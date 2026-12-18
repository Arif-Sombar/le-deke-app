# Cuci Mobil Le-Deke

Aplikasi Android untuk absensi pegawai (check-in GPS + foto), pencatatan mobil dan nomor antrian, belanja dari kas, perkiraan upah pegawai, serta rekap harian untuk owner.

- **Backend:** Google Sheets + Google Apps Script ([`apps-script/Code.gs`](apps-script/Code.gs)). Foto disimpan di Google Drive.
- **Aplikasi:** React + Capacitor, dibuat menjadi APK oleh GitHub Actions ([`.github/workflows/build-apk.yml`](.github/workflows/build-apk.yml)).
- **Distribusi:** file APK dikirim langsung ke pegawai. Versi diatur di [`versi.json`](versi.json).

Panduan pemasangan dan update ada di **[docs/SETUP.md](docs/SETUP.md)**.

## Struktur

```
apps-script/        Backend (ditempel ke Extensions > Apps Script di Google Sheets)
  uji/              Simulasi Sheets/Drive untuk menguji Code.gs di Node
src/                Aplikasi (React)
  layar/            Layar: Login, Checkin, Dashboard, Cuci, Belanja, Admin, Update
  lib/              api, foto (kamera), upah, waktu, harga, versi
android/            Proyek Android (Capacitor)
versi.json          Kode & nama versi APK
```
