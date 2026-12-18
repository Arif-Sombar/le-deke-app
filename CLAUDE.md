# Catatan proyek

- Aplikasi Android (React + Vite + Capacitor 9) dengan backend Google Apps Script di atas Google Sheets. Tidak ada server lain.
- Semua teks untuk pengguna berbahasa Indonesia. Jam memakai WITA (Asia/Makassar).
- Kontrak API: `src/lib/api.ts` (`panggil(action, data)`) ↔ objek `AKSI` di `apps-script/Code.gs`. Kalau mengubah salah satunya, ubah juga yang lain dan jalankan `npm run uji:backend`.
- Capacitor CLI butuh Node 24+.
- Versi APK hanya diatur di `versi.json` (dibaca oleh Vite dan `android/app/build.gradle`).
- Repo publik: jangan commit keystore, password, atau URL Web App.
