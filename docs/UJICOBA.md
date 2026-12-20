# Ujicoba lalu pakai sungguhan

Urutan kerja dari ujicoba sampai aplikasi dipakai sungguhan mulai 1 Januari.

## A. Malam ini (di PC, ±30 menit)

1. **Tempel Code.gs baru.** Buka Apps Script, lalu ganti seluruh isi `Code.gs` dengan [`apps-script/Code.gs`](../apps-script/Code.gs) dari branch `main`. Simpan.
2. **Perbarui deployment yang sudah ada.** Pilih Deploy → Manage deployments → ikon pensil → Version: *New version* → Deploy.
   Jangan pilih "New deployment", karena URL-nya akan berubah.
3. **Jalankan `setup` sekali.** Pilih fungsi `setup` di editor lalu klik Run. Langkah ini memunculkan pengaturan
   `jam_tutup` (17:00), `jumlah_tempat` (2), dan `menit_cuci` (20) di tab config. Ubah kalau perlu.
4. **Cek hasilnya.** Buka `URL_WEB_APP?p=antrian` di browser. Harus muncul halaman "Pantau antrian Anda".
5. **Buat kunci APK dan isi 5 GitHub Secrets.** Ikuti [SETUP.md](SETUP.md) langkah 4–5. Simpan cadangan kunci di Drive pribadi.
6. **Buat APK.** Buka GitHub → Actions → Build APK → Run workflow (branch `main`). Setelah selesai, unduh
   `le-deke-v1.2.0-kode3.apk`.
   Kalau namanya berakhiran `-TES.apk`, berarti secret kunci belum terbaca.

## B. Besok, hari ujicoba

Pasang APK di HP owner dan HP pegawai yang ikut ujicoba (lihat SETUP.md, "Memasang di HP pegawai"). Lalu coba hal-hal berikut:

| Coba | Yang harus terjadi |
|---|---|
| Login: pilih nama, isi PIN | Masuk ke "Absen masuk" |
| Absen di toko (GPS akurat) | Label "Di lokasi toko", foto stok kopi, "Mulai kerja" |
| Absen dari luar toko | Ditolak, ada keterangan jaraknya |
| Catat mobil: foto dulu | Plat dan warna terisi otomatis. Cek apakah tebakannya benar |
| Catat 3 mobil berturut-turut | Mobil 1 dan 2 langsung "Tempat 1/2", mobil 3 "Menunggu" |
| Antrian → Selesai | Mobil 3 otomatis pindah ke tempat yang kosong |
| Pindai QR poster pakai HP lain | Halaman pelanggan; ketuk nomor, status ikut berubah |
| Papan TV di laptop/TV | Nomor dan warna tampil besar, diperbarui sendiri |
| Catat belanja | Masuk ke saldo kas di Rekap owner |
| Rekap owner | Pemasukan, bagi hasil, pegawai hadir, mobil, belanja |
| "Saya pulang" | Tidak bisa catat mobil lagi hari itu |
| Lupa "Saya pulang" | Di Rekap tertulis "pulang 17:00 (otomatis)" setelah jam tutup |
| Owner: Rekap → "Lihat antrian & tombol Selesai" | Owner bisa menekan Selesai kalau pegawai lupa |

Catat semua yang terasa salah atau membingungkan, lalu kirim ke chat. Sebutkan juga plat atau warna yang salah terbaca.

Kalau sudah melihat angka sebenarnya selama ujicoba, sesuaikan `menit_cuci` di tab config. Ini perkiraan lama cuci
satu mobil yang dipakai untuk estimasi waktu di halaman pelanggan. Setelah 3 mobil selesai dalam sehari,
aplikasi memakai rata-rata hari itu.

## C. Sebelum 1 Januari (malam 31 Desember)

1. **Pindahkan data ujicoba.** Di editor Apps Script, jalankan fungsi `pindahkanDataUjicoba`.
   - Semua baris di tab `absensi`, `transaksi_cuci`, dan `pengeluaran` dipindah ke tab `arsip_ujicoba_*`. Data tidak dihapus.
   - Tab `pegawai` dan `config` tidak disentuh.
   - Dengan begitu upah, saldo kas, nomor antrian, dan pajak mulai dari nol.
2. **Ganti PIN.** Pastikan setiap pegawai sudah memakai PIN sendiri, bukan `1234`. PIN diganti di tab `pegawai`.
3. **Isi data pajak di tab config:** `pajak_nama`, `pajak_npwp`, dan `omzet_luar_aplikasi` (boleh kosong).
4. **Isi `link_apk`** dengan link Drive APK terbaru, supaya pegawai bisa mengunduh update sendiri.
5. Jalankan `tutupAksesFotoLama` hanya kalau dulu pernah memakai versi yang membagikan foto ke publik.
6. **Cetak poster QR.** Buka Rekap toko → "Bagikan poster QR" → cetak, lalu tempel di ruang tunggu.

Catatan: QR poster berisi alamat Web App. Siapa pun yang memindainya bisa melihat daftar nama pegawai di layar login dan
mencoba menebak PIN (dikunci 15 menit setelah 5 kali salah). Karena itu PIN `1234` wajib diganti sebelum poster dipasang.
