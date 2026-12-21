/**
 * Backend Cuci Mobil Le-Deke: Google Sheets + Google Apps Script.
 *
 * Cara pasang: lihat docs/SETUP.md.
 * Ringkas: tempel file ini di Extensions > Apps Script pada Google Sheets,
 * jalankan fungsi `setup` sekali, lalu Deploy > New deployment > Web app
 * (Execute as: Me, Who has access: Anyone).
 *
 * Aplikasi Android mengirim POST berisi JSON { action, token, versi, ... }
 * dan menerima JSON. Kalau gagal, balasan berisi { error: "pesan" }.
 */

const TZ = 'Asia/Makassar'; // WITA
const UMUR_TOKEN_JAM = 12;
const MAKS_GAGAL_LOGIN = 5;
const KUNCI_LOGIN_DETIK = 15 * 60;
const MAKS_UKURAN_FOTO = 6 * 1024 * 1024; // panjang teks base64
const BATAS_HAPUS_PER_JALAN = 500;
const MAKS_FOTO_PER_MINTA = 20;
// Check-in dengan kamera di dalam aplikasi & deteksi lokasi palsu mulai versi APK ini
const VERSI_MINIMAL_CHECKIN = 2;
const PESAN_ERROR_UMUM = 'Terjadi kesalahan di server. Coba lagi sebentar; kalau masih gagal, hubungi owner.';

// Pembagian tetap: 40% pegawai, 40% owner, 20% kas
const BAGI = { pegawai: 0.4, owner: 0.4, kas: 0.2 };
// Gaji bulanan pegawai (jumlah upah harian sebulan) selalu dibulatkan KE ATAS ke kelipatan ini
const KELIPATAN_GAJI = 5000;

const JENIS_LAYANAN = ['full', 'luar_saja', 'bus', 'custom', 'gratis'];
// Warna mobil untuk ikon di antrian (kunci yang disimpan di Sheets). Sama dengan src/lib/warna.ts
const WARNA_MOBIL = {
  putih: '#F4F3EF', silver: '#C2C6CC', abu: '#6B7079', hitam: '#1E1E22',
  merah: '#C8312B', biru: '#2457C5', hijau: '#2F7D4F', coklat: '#7A5232',
};
const MENIT_SIAP_DIAMBIL = 60; // mobil selesai tampil di "Siap diambil" selama ini
const KUNCI_CACHE_ANTRIAN = 'antrian_publik';

// Pajak UMKM (PPh Final) untuk wajib pajak orang pribadi. Angka tarif & batas bebas bisa diubah di tab config.
const BATAS_OMZET_UMKM = 4800000000; // di atas ini tahun berikutnya tidak bisa memakai tarif final
const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const KODE_SETOR_PAJAK = '411128-420';
const RUJUKAN_PAJAK = [
  'Peraturan Pemerintah Nomor 55 Tahun 2022 tentang Penyesuaian Pengaturan di Bidang Pajak Penghasilan, sebagaimana diubah dengan Peraturan Pemerintah Nomor 20 Tahun 2026: penghasilan dari usaha Wajib Pajak orang pribadi dengan peredaran bruto tidak melebihi Rp4,8 miliar setahun dikenai PPh final 0,5% dari peredaran bruto; bagian peredaran bruto sampai Rp500 juta dalam satu tahun pajak tidak dikenai PPh.',
  'Peraturan Menteri Keuangan Nomor 164 Tahun 2023: tata cara pengenaan PPh atas penghasilan dari usaha Wajib Pajak yang memiliki peredaran bruto tertentu (PPh final dihitung dan disetor sendiri setiap Masa Pajak).',
  'Penyetoran: kode billing KAP-KJS 411128-420 (PPh Final UMKM setor sendiri), paling lambat tanggal 15 bulan berikutnya. Setoran yang telah mendapat NTPN dianggap telah menyampaikan SPT Masa. Peredaran bruto setahun tetap dilaporkan dalam SPT Tahunan PPh Orang Pribadi.',
];

// Kolom tiap tab. Urutan boleh diubah di Sheets: kode membaca berdasarkan nama kolom (baris 1).
const TABEL = {
  pegawai: ['username', 'nama', 'pin', 'peran', 'status'],
  absensi: ['tanggal', 'username', 'nama', 'waktu_checkin', 'lat', 'lng', 'jarak_meter', 'status_lokasi', 'foto_stok_kopi', 'waktu_checkout', 'checkout_manual', 'akurasi_meter'],
  transaksi_cuci: ['id', 'tanggal', 'nomor_antrian', 'plat_nomor', 'jenis_layanan', 'harga', 'bagian_pegawai', 'bagian_owner', 'bagian_kas', 'waktu_masuk', 'dicatat_oleh', 'foto_url',
    'warna', 'status_cuci', 'tempat', 'waktu_mulai', 'waktu_selesai', 'selesai_oleh'],
  pengeluaran: ['id', 'tanggal', 'waktu', 'kategori', 'nominal', 'keterangan', 'dicatat_oleh', 'foto_struk'],
  config: ['kunci', 'nilai', 'keterangan'],
  // Diisi otomatis dari internet (Open-Meteo) tiap pagi, satu baris per jam. Pegawai tidak mengisi apa pun.
  cuaca: ['tanggal', 'jam', 'hujan_mm', 'suhu_c', 'kode_cuaca'],
};

// Kolom yang harus disimpan sebagai teks (supaya "0123" atau "2026-01-05" tidak diubah Sheets)
const KOLOM_TEKS = {
  pegawai: ['username', 'pin'],
  absensi: ['tanggal', 'username'],
  transaksi_cuci: ['id', 'tanggal', 'plat_nomor'],
  pengeluaran: ['id', 'tanggal'],
  config: ['kunci', 'nilai'],
  cuaca: ['tanggal'],
};

const CONFIG_AWAL = [
  ['lokasi_lat', '', 'Latitude toko (contoh -5.1477). Ambil dari Google Maps.'],
  ['lokasi_lng', '', 'Longitude toko (contoh 119.4327).'],
  ['radius_meter', '150', 'Jarak maksimal check-in dari toko (meter). Di luar jarak ini check-in ditolak.'],
  ['akurasi_gps_maks', '100', 'Akurasi GPS terburuk yang masih diterima saat check-in (meter).'],
  ['harga_full', '50000', 'Harga Cuci Full.'],
  ['harga_luar_saja', '35000', 'Harga Cuci Luar Saja.'],
  ['harga_bus', '75000', 'Harga Cuci Bus.'],
  ['kategori_belanja', 'Kopi & konsumsi, Sabun & shampo, Pewangi & pembersih, Listrik & air, Perbaikan alat, Lainnya', 'Pisahkan dengan koma.'],
  ['harga_custom_maks', '500000', 'Harga Khusus paling besar yang boleh diisi pegawai.'],
  ['belanja_maks', '2000000', 'Nominal satu kali belanja paling besar yang boleh diisi pegawai.'],
  ['pajak_nama', '', 'Nama pemilik (wajib pajak) untuk laporan pajak PDF.'],
  ['pajak_npwp', '', 'NPWP / NIK pemilik untuk laporan pajak PDF.'],
  ['pajak_tarif_persen', '0.5', 'Tarif PPh Final UMKM, persen dari omzet kotor.'],
  ['pajak_bebas_omzet', '500000000', 'Omzet setahun yang tidak dikenai pajak (wajib pajak orang pribadi).'],
  ['omzet_luar_aplikasi', '', 'Omzet yang tidak tercatat di aplikasi (mis. sebelum aplikasi dipakai), per bulan. Contoh: 2026-01=12000000, 2026-02=15000000'],
  ['jam_tutup', '17:00', 'Jam tutup (WITA). Pegawai yang lupa menekan Pulang dianggap pulang jam ini, atau setelah mobil terakhir kalau masih ada mobil sesudahnya. Kosongkan untuk mematikan.'],
  ['jumlah_tempat', '2', 'Jumlah tempat cuci yang dipakai bersamaan.'],
  ['menit_cuci', '20', 'Perkiraan lama cuci satu mobil (menit) untuk halaman antrian. Setelah ada 3 mobil selesai hari itu, dipakai rata-rata hari itu.'],
  ['umur_foto_hari', '60', 'Foto lebih tua dari ini dihapus otomatis (datanya tetap).'],
  ['versi_minimal', '1', 'Kode versi APK paling lama yang masih boleh dipakai. Naikkan untuk memaksa update.'],
  ['link_apk', '', 'Link download APK terbaru (misal link Google Drive). Ditampilkan saat pegawai harus update.'],
];

// ============================================================
// SETUP (jalankan sekali dari editor Apps Script)
// ============================================================
function setup() {
  const ss = ss_();
  ss.setSpreadsheetTimeZone(TZ);

  Object.keys(TABEL).forEach(function (nama) {
    let sh = ss.getSheetByName(nama);
    if (!sh) sh = ss.insertSheet(nama);
    const kolom = TABEL[nama];
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, kolom.length).setValues([kolom]).setFontWeight('bold');
      sh.setFrozenRows(1);
    } else {
      // Tambahkan kolom yang belum ada (aman dijalankan ulang)
      const ada = header_(sh);
      kolom.filter(function (k) { return ada.indexOf(k) === -1; }).forEach(function (k) {
        sh.getRange(1, sh.getLastColumn() + 1).setValue(k).setFontWeight('bold');
      });
    }
    const h = header_(sh);
    (KOLOM_TEKS[nama] || []).forEach(function (k) {
      sh.getRange(2, h.indexOf(k) + 1, sh.getMaxRows() - 1, 1).setNumberFormat('@');
    });
  });

  // Isi config bawaan (yang belum ada saja)
  const shCfg = ss.getSheetByName('config');
  const adaKunci = baca_('config').map(function (r) { return r.kunci; });
  CONFIG_AWAL.forEach(function (c) {
    if (adaKunci.indexOf(c[0]) === -1) shCfg.appendRow(c);
  });

  // Contoh akun kalau tab pegawai masih kosong. GANTI PIN-nya!
  if (baca_('pegawai').length === 0) {
    tambah_('pegawai', { username: 'owner', nama: 'Owner', pin: '1234', peran: 'owner', status: 'aktif' });
    tambah_('pegawai', { username: 'budi', nama: 'Budi Santoso', pin: '1234', peran: 'pegawai', status: 'aktif' });
  }

  const hapus = ss.getSheetByName('Sheet1') || ss.getSheetByName('Lembar1');
  if (hapus && hapus.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(hapus);

  rahasia_();
  folderFoto_();

  // Pemicu harian pembersihan foto, jam 03:00 WITA
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'bersihkanFoto') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('bersihkanFoto').timeBased().everyDays(1).atHour(3).inTimezone(TZ).create();

  // Pemicu harian perekaman cuaca kemarin (dan isi tanggal yang terlewat), jam 04:00 WITA
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'ambilCuaca') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('ambilCuaca').timeBased().everyDays(1).atHour(4).inTimezone(TZ).create();

  // Langsung isi cuaca yang sudah lewat (kalau lokasi toko sudah diisi), tidak perlu menunggu besok pagi
  try { ambilCuaca(); } catch (err) { console.error(err); }

  PropertiesService.getScriptProperties().setProperty('SETUP_SELESAI', new Date().toISOString());
  Logger.log('Setup selesai. Folder foto: ' + folderFoto_().getUrl());
}

// ============================================================
// PINTU MASUK WEB APP
// ============================================================
// Membuka URL Web App di browser (oleh owner) menjalankan setup sekali secara otomatis,
// jadi setup juga bisa dilakukan dari HP tanpa membuka editor Apps Script.
function doGet(e) {
  const p = e && e.parameter ? String(e.parameter.p || '') : '';
  if (p === 'data' || p === 'antrian' || p === 'tv') {
    try {
      if (p === 'data') return json_(antrianPublik_());
      return halamanAntrian_(p);
    } catch (err) {
      console.error(err);
      return json_({ error: PESAN_ERROR_UMUM });
    }
  }
  let pesan = 'API Cuci Mobil Le-Deke aktif.';
  if (!PropertiesService.getScriptProperties().getProperty('SETUP_SELESAI')) {
    setup();
    pesan = 'Setup selesai: tab Sheets dan folder "Le-Deke Foto" sudah dibuat. ' +
      'Sekarang isi tab config dan pegawai di Google Sheets.';
  }
  return json_({ ok: true, pesan: pesan });
}

function doPost(e) {
  let req;
  try {
    req = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ error: 'Permintaan tidak valid.' });
  }
  try {
    const cfg = config_();
    if (Number(req.versi || 0) < Number(cfg.versi_minimal || 0)) {
      return json_({
        error: 'Versi aplikasi sudah lama. Silakan pasang versi terbaru.',
        perluUpdate: true,
        linkApk: cfg.link_apk || '',
      });
    }
    if (req.action === 'checkin' && Number(req.versi || 0) < VERSI_MINIMAL_CHECKIN) {
      return json_({
        error: 'Check-in sekarang memakai kamera aplikasi dan cek lokasi yang baru. Pasang versi terbaru aplikasi.',
        perluUpdate: true,
        linkApk: cfg.link_apk || '',
      });
    }
    // hasOwnProperty: nama seperti "constructor" atau "toString" bukan aksi
    const fn = Object.prototype.hasOwnProperty.call(AKSI, req.action) ? AKSI[req.action] : null;
    if (!fn) return json_({ error: 'Aksi tidak dikenal: ' + req.action });
    return json_(fn(req, cfg));
  } catch (err) {
    if (err instanceof GagalSesi) return json_({ error: err.message, keluar: true });
    if (err instanceof Gagal) return json_({ error: err.message });
    // Error tak terduga (mis. dari layanan Google): detailnya hanya di log, bukan ke aplikasi
    console.error(err);
    return json_({ error: PESAN_ERROR_UMUM });
  }
}

const AKSI = {
  daftarPegawai: aksiDaftarPegawai,
  login: aksiLogin,
  status: aksiStatus,
  checkin: aksiCheckin,
  pulang: aksiPulang,
  catatCuci: aksiCatatCuci,
  antrian: aksiAntrian,
  selesaiCuci: aksiSelesaiCuci,
  catatBelanja: aksiCatatBelanja,
  dashboard: aksiDashboard,
  admin: aksiAdmin,
  foto: aksiFoto,
  pajak: aksiPajak,
  pajakPdf: aksiPajakPdf,
  analisis: aksiAnalisis,
  gaji: aksiGaji,
};

// ============================================================
// AKSI
// ============================================================
// Daftar nama untuk pilihan di layar login (tanpa sesi). Hanya pegawai aktif;
// akun owner tidak ditampilkan dan tetap masuk dengan mengetik username.
function aksiDaftarPegawai() {
  const pegawai = baca_('pegawai')
    .filter(function (p) {
      return String(p.status || '').trim().toLowerCase() === 'aktif' &&
        String(p.peran || '').trim().toLowerCase() !== 'owner' &&
        String(p.username || '').trim() !== '';
    })
    .map(function (p) { return { username: String(p.username).trim().toLowerCase(), nama: String(p.nama || p.username).trim() }; })
    .sort(function (a, b) { return a.nama.localeCompare(b.nama); });
  return { pegawai: pegawai };
}

function aksiLogin(req) {
  const username = String(req.username || '').trim().toLowerCase();
  const pin = String(req.pin || '').trim();
  if (!username || !pin) throw new Gagal('Username dan PIN wajib diisi.');

  const cache = CacheService.getScriptCache();
  const kunciCache = 'gagal_' + username;
  const gagal = Number(cache.get(kunciCache) || 0);
  if (gagal >= MAKS_GAGAL_LOGIN) {
    throw new Gagal('Terlalu banyak PIN salah. Coba lagi 15 menit lagi atau hubungi owner.');
  }

  const p = cariPegawai_(username);
  // Pesan sama untuk username tidak ada dan PIN salah, supaya daftar username tidak bisa ditebak
  if (!p || !pinCocok_(p.pin, pin)) {
    cache.put(kunciCache, String(gagal + 1), KUNCI_LOGIN_DETIK);
    throw new Gagal('Username atau PIN salah.');
  }
  cache.remove(kunciCache);
  if (p.status !== 'aktif') throw new Gagal('Akun tidak aktif. Hubungi owner.');

  return { token: buatToken_(username), username: username, nama: p.nama, peran: p.peran };
}

// Dipanggil saat aplikasi dibuka: cek sesi, status absensi hari ini, dan pengaturan.
function aksiStatus(req, cfg) {
  const sesi = sesi_(req);
  const tanggal = hariIni_();
  const absen = absenSaya_(tanggal, sesi.username);
  return {
    sesi: { username: sesi.username, nama: sesi.nama, peran: sesi.peran },
    sudahCheckin: Boolean(absen && absen.waktu_checkin),
    sudahPulang: Boolean(absen && absen.waktu_checkout),
    pengaturan: pengaturanPublik_(cfg),
  };
}

function aksiCheckin(req, cfg) {
  const sesi = sesi_(req, 'pegawai');
  const lat = Number(req.lat);
  const lng = Number(req.lng);
  if (!isFinite(lat) || !isFinite(lng) || (lat === 0 && lng === 0)) {
    throw new Gagal('Lokasi GPS belum terdeteksi. Izinkan akses lokasi lalu coba lagi.');
  }
  cekFoto_(req.foto, 'Foto stok kopi wajib diambil dulu.');

  const tanggal = hariIni_();
  const sudah = absenSaya_(tanggal, sesi.username);
  if (sudah && sudah.waktu_checkin) return { ok: true };

  // Hanya pegawai yang benar-benar berada di toko yang boleh check-in
  if (req.palsu !== false) {
    throw new Gagal('Lokasi palsu (fake GPS) terdeteksi. Matikan aplikasi pengubah lokasi, lalu coba lagi.');
  }
  const toko = lokasiToko_(cfg);
  if (!toko) throw new Gagal('Lokasi toko belum diatur owner, jadi check-in belum bisa dilakukan. Hubungi owner.');
  const akurasi = Number(req.akurasi);
  if (!isFinite(akurasi) || akurasi <= 0 || akurasi > toko.akurasiMaks) {
    throw new Gagal('Sinyal GPS belum cukup akurat' + (isFinite(akurasi) && akurasi > 0 ? ' (±' + Math.round(akurasi) + ' m)' : '') +
      '. Tunggu sebentar di tempat terbuka, lalu coba lagi.');
  }
  const jarak = jarakMeter_(lat, lng, toko.lat, toko.lng);
  if (jarak > toko.radius) {
    throw new Gagal('Anda berada sekitar ' + Math.round(jarak) + ' m dari toko. Check-in hanya bisa dalam jarak ' + toko.radius + ' m dari toko.');
  }
  const statusLokasi = 'sesuai';

  const foto = simpanFoto_(req.foto, 'absensi', tanggal + '_' + sesi.username);

  kunci_(function () {
    const lagi = absenSaya_(tanggal, sesi.username);
    if (lagi && lagi.waktu_checkin) {
      buangFoto_(foto); // check-in dikirim dua kali bersamaan: foto kedua tidak dipakai
      return;
    }
    tambah_('absensi', {
      tanggal: tanggal,
      username: sesi.username,
      nama: sesi.nama,
      waktu_checkin: new Date(),
      lat: lat,
      lng: lng,
      jarak_meter: jarak === null ? '' : Math.round(jarak),
      status_lokasi: statusLokasi,
      foto_stok_kopi: foto,
      waktu_checkout: '',
      checkout_manual: false,
      akurasi_meter: Math.round(akurasi),
    });
  });
  return { ok: true, statusLokasi: statusLokasi };
}

function lokasiToko_(cfg) {
  const lat = Number(cfg.lokasi_lat);
  const lng = Number(cfg.lokasi_lng);
  if (String(cfg.lokasi_lat).trim() === '' || String(cfg.lokasi_lng).trim() === '' || !isFinite(lat) || !isFinite(lng)) return null;
  return { lat: lat, lng: lng, radius: Number(cfg.radius_meter) || 150, akurasiMaks: Number(cfg.akurasi_gps_maks) || 100 };
}

function aksiPulang(req) {
  const sesi = sesi_(req, 'pegawai');
  const tanggal = hariIni_();
  kunci_(function () {
    const a = absenSaya_(tanggal, sesi.username);
    if (a && a.waktu_checkin && !a.waktu_checkout) ubah_('absensi', a._baris, { waktu_checkout: new Date(), checkout_manual: true });
  });
  return { ok: true };
}

function aksiCatatCuci(req, cfg) {
  const sesi = sesi_(req, 'pegawai');
  const plat = String(req.plat || '').toUpperCase().replace(/\s+/g, ' ').trim();
  const jenis = String(req.jenis || '');
  const warna = WARNA_MOBIL.hasOwnProperty(String(req.warna)) ? String(req.warna) : '';
  if (plat.length < 3) throw new Gagal('Plat nomor wajib diisi.');
  if (JENIS_LAYANAN.indexOf(jenis) === -1) throw new Gagal('Pilih jenis cuci dulu.');
  cekFoto_(req.foto, 'Foto mobil wajib diambil dulu.');

  let harga;
  if (jenis === 'gratis') {
    harga = 0; // tetap dapat nomor antrian, tanpa bagi hasil
  } else if (jenis === 'custom') {
    harga = Math.round(Number(req.hargaCustom));
    if (!isFinite(harga) || harga <= 0) throw new Gagal('Isi harga khusus dengan angka yang benar.');
    const maks = Number(cfg.harga_custom_maks) || 0;
    if (maks > 0 && harga > maks) throw new Gagal('Harga khusus paling besar ' + rupiah_(maks) + '. Kalau memang lebih, minta owner menaikkan batasnya.');
  } else {
    harga = Math.round(Number(cfg['harga_' + jenis]));
    if (!isFinite(harga) || harga <= 0) throw new Gagal('Harga ' + jenis + ' belum diatur di tab config.');
  }

  const tanggal = hariIni_();
  const absen = absenSaya_(tanggal, sesi.username);
  if (!absen || !absen.waktu_checkin) throw new Gagal('Anda belum check-in hari ini.');
  if (absen.waktu_checkout) throw new Gagal('Anda sudah tercatat pulang hari ini, tidak bisa mencatat mobil.');

  // Kiriman ulang (mis. koneksi putus setelah server menyimpan): kembalikan hasil yang sudah ada
  const id = idKirim_(req);
  const lama = cariId_('transaksi_cuci', tanggal, id);
  if (lama) return hasilCuci_(lama);

  const foto = simpanFoto_(req.foto, 'transaksi', tanggal + '_' + plat.replace(/[^A-Z0-9]/g, ''));

  return kunci_(function () {
    const hariIni = bacaTanggal_('transaksi_cuci', tanggal);
    const dobel = hariIni.filter(function (t) { return String(t.id) === id; })[0];
    if (dobel) {
      buangFoto_(foto);
      return hasilCuci_(dobel);
    }
    // Nomor antrian = nomor terbesar hari ini + 1 (dihitung di dalam kunci supaya tidak dobel,
    // dan tetap benar walau ada baris yang dihapus)
    const nomor = hariIni.reduce(function (m, t) { return Math.max(m, Number(t.nomor_antrian) || 0); }, 0) + 1;
    const bagi = bagiHasil_(harga);
    const baris = {
      id: id,
      tanggal: tanggal,
      nomor_antrian: nomor,
      plat_nomor: plat,
      jenis_layanan: jenis,
      harga: harga,
      bagian_pegawai: bagi.pegawai,
      bagian_owner: bagi.owner,
      bagian_kas: bagi.kas,
      waktu_masuk: new Date(),
      dicatat_oleh: sesi.nama,
      foto_url: foto,
      warna: warna,
      status_cuci: 'antri',
    };
    // Langsung masuk tempat cuci kalau ada yang kosong (mobil yang antri lebih dulu didahulukan)
    isiTempatKosong_(hariIni.concat([baris]), cfg, new Date());
    tambah_('transaksi_cuci', baris);
    hapusCacheAntrian_();
    return hasilCuci_(baris);
  });
}

// ============================================================
// ANTRIAN CUCI
// status_cuci: antri -> dicuci (di tempat 1..jumlah_tempat) -> selesai (pegawai menekan Selesai).
// Baris lama tanpa status_cuci (dicatat sebelum fitur ini) tidak ikut antrian.
// ============================================================
function aksiAntrian(req, cfg) {
  sesi_(req);
  return { antrian: dataAntrian_(trxHariIni_(hariIni_(), cfg), cfg, true) };
}

// Baris transaksi_cuci hari ini. Kalau ada tempat kosong padahal masih ada mobil antri
// (mis. owner menaikkan jumlah_tempat), mobil antri langsung dimasukkan; biasanya ini hanya
// terjadi saat mobil dicatat atau ditekan Selesai.
function trxHariIni_(tanggal, cfg) {
  const daftar = bacaTanggal_('transaksi_cuci', tanggal);
  if (!adaTempatKosong_(daftar, cfg)) return daftar;
  try {
    const baru = kunci_(function () {
      const lagi = bacaTanggal_('transaksi_cuci', tanggal);
      isiTempatKosong_(lagi, cfg, new Date());
      return lagi;
    });
    hapusCacheAntrian_();
    return baru;
  } catch (err) {
    if (err instanceof Gagal) return daftar; // server sibuk: tampilkan apa adanya
    throw err;
  }
}

function adaTempatKosong_(daftar, cfg) {
  if (!daftar.some(function (t) { return statusCuci_(t) === 'antri'; })) return false;
  const n = jumlahTempat_(cfg);
  const dipakai = daftar.filter(function (t) {
    const k = Number(t.tempat);
    return statusCuci_(t) === 'dicuci' && k >= 1 && k <= n;
  }).map(function (t) { return Number(t.tempat); });
  for (let i = 1; i <= n; i++) if (dipakai.indexOf(i) === -1) return true;
  return false;
}

function aksiSelesaiCuci(req, cfg) {
  const sesi = sesi_(req); // pegawai, atau owner kalau pegawai lupa menekan
  const id = String(req.id || '');
  const tanggal = hariIni_();
  const daftar = kunci_(function () {
    const hariIni = bacaTanggal_('transaksi_cuci', tanggal);
    const t = hariIni.filter(function (x) { return String(x.id) === id; })[0];
    if (!t) throw new Gagal('Mobil ini tidak ada di antrian hari ini. Muat ulang antrian.');
    const status = statusCuci_(t);
    if (status === 'dicuci') {
      const ubahan = { status_cuci: 'selesai', waktu_selesai: new Date(), selesai_oleh: sesi.nama };
      ubah_('transaksi_cuci', t._baris, ubahan);
      Object.keys(ubahan).forEach(function (k) { t[k] = ubahan[k]; });
      // Mobil antri berikutnya masuk ke tempat yang baru kosong
      isiTempatKosong_(hariIni, cfg, new Date());
    } else if (status !== 'selesai') {
      // Sudah selesai = tombol ditekan dua kali, cukup kirim antrian terbaru
      throw new Gagal('Mobil ini belum mulai dicuci.');
    }
    return hariIni;
  });
  hapusCacheAntrian_();
  return { antrian: dataAntrian_(daftar, cfg, true) };
}

function statusCuci_(t) {
  const s = String(t.status_cuci || '').trim().toLowerCase();
  return s === 'antri' || s === 'dicuci' || s === 'selesai' ? s : '';
}

function jumlahTempat_(cfg) {
  const n = Math.round(Number(cfg.jumlah_tempat));
  return n >= 1 && n <= 10 ? n : 2;
}

function urutNomor_(a, b) {
  return (Number(a.nomor_antrian) || 0) - (Number(b.nomor_antrian) || 0);
}

function waktuMs_(v) {
  if (v instanceof Date) return v.getTime();
  const d = v ? new Date(v) : null;
  return d && !isNaN(d.getTime()) ? d.getTime() : 0;
}

// Isi tempat cuci yang kosong dengan mobil antri paling awal. Baris yang sudah ada di Sheets
// (punya _baris) langsung diubah; objek baris ikut diubah supaya pemanggil memakai data terbaru.
function isiTempatKosong_(daftar, cfg, sekarang) {
  const dipakai = daftar.filter(function (t) { return statusCuci_(t) === 'dicuci'; })
    .map(function (t) { return Number(t.tempat); });
  const antri = daftar.filter(function (t) { return statusCuci_(t) === 'antri'; }).sort(urutNomor_);
  for (let i = 1; i <= jumlahTempat_(cfg) && antri.length; i++) {
    if (dipakai.indexOf(i) !== -1) continue;
    const t = antri.shift();
    const ubahan = { status_cuci: 'dicuci', tempat: i, waktu_mulai: sekarang };
    if (t._baris) ubah_('transaksi_cuci', t._baris, ubahan);
    Object.keys(ubahan).forEach(function (k) { t[k] = ubahan[k]; });
  }
}

// Lama cuci (menit): rata-rata 10 mobil terakhir yang selesai hari ini, atau angka di config
function menitCuci_(daftar, cfg) {
  const lama = daftar
    .filter(function (t) { return statusCuci_(t) === 'selesai' && waktuMs_(t.waktu_mulai) && waktuMs_(t.waktu_selesai); })
    .sort(function (a, b) { return waktuMs_(a.waktu_selesai) - waktuMs_(b.waktu_selesai); })
    .slice(-10)
    .map(function (t) { return (waktuMs_(t.waktu_selesai) - waktuMs_(t.waktu_mulai)) / 60000; });
  if (lama.length >= 3) {
    const rata = lama.reduce(function (s, x) { return s + x; }, 0) / lama.length;
    return Math.min(120, Math.max(5, Math.round(rata)));
  }
  const n = Math.round(Number(cfg.menit_cuci));
  return n >= 1 && n <= 240 ? n : 20;
}

// Data antrian. denganPlat = untuk aplikasi pegawai; halaman publik hanya nomor, warna, dan waktu.
function dataAntrian_(daftar, cfg, denganPlat) {
  const sekarang = Date.now();
  const menit = menitCuci_(daftar, cfg);
  const isi = function (t) {
    const o = { nomor: Number(t.nomor_antrian) || 0, warna: WARNA_MOBIL.hasOwnProperty(String(t.warna)) ? String(t.warna) : '' };
    if (denganPlat) {
      o.id = String(t.id);
      o.plat = String(t.plat_nomor);
    }
    return o;
  };
  const sisa = []; // menit sampai tiap tempat kosong (hanya tempat yang masih dipakai)
  const tempat = [];
  const nKonfig = jumlahTempat_(cfg);
  // Kalau jumlah_tempat dikurangi saat masih ada mobil di tempat terakhir, tempat itu tetap tampil sampai selesai
  const jumlah = daftar.reduce(function (m, t) {
    return statusCuci_(t) === 'dicuci' ? Math.max(m, Number(t.tempat) || 0) : m;
  }, nKonfig);
  for (let i = 1; i <= jumlah; i++) {
    // Tempat di atas jumlah_tempat hanya menyelesaikan mobil yang sudah ada, tidak menerima mobil antri
    const terima = i <= nKonfig;
    const t = daftar.filter(function (x) { return statusCuci_(x) === 'dicuci' && Number(x.tempat) === i; })[0];
    if (!t) {
      tempat.push({ no: i, mobil: null });
      if (terima) sisa.push(0);
      continue;
    }
    const berjalan = Math.max(0, Math.floor((sekarang - (waktuMs_(t.waktu_mulai) || sekarang)) / 60000));
    const lagi = Math.max(1, menit - berjalan);
    const m = isi(t);
    m.menitBerjalan = berjalan;
    m.sisaMenit = lagi;
    tempat.push({ no: i, mobil: m });
    if (terima) sisa.push(lagi);
  }
  const antri = daftar.filter(function (t) { return statusCuci_(t) === 'antri'; }).sort(urutNomor_).map(function (t) {
    // Mobil ini masuk ke tempat yang paling cepat kosong
    let k = 0;
    for (let i = 1; i < sisa.length; i++) if (sisa[i] < sisa[k]) k = i;
    const m = isi(t);
    m.tungguMenit = sisa[k];
    sisa[k] += menit;
    return m;
  });
  const batas = sekarang - MENIT_SIAP_DIAMBIL * 60000;
  const siap = daftar
    .filter(function (t) { return statusCuci_(t) === 'selesai' && waktuMs_(t.waktu_selesai) >= batas; })
    .sort(urutNomor_).slice(-8).map(isi);
  return { jam: Utilities.formatDate(new Date(), TZ, 'HH:mm'), menitCuci: menit, tempat: tempat, antri: antri, siap: siap };
}

// Data untuk halaman publik, disimpan sebentar supaya banyak HP yang membuka tidak membebani Sheets
function antrianPublik_() {
  const cache = CacheService.getScriptCache();
  const ada = cache.get(KUNCI_CACHE_ANTRIAN);
  if (ada) return JSON.parse(ada);
  const data = dataAntrian_(bacaTanggal_('transaksi_cuci', hariIni_()), config_(), false);
  cache.put(KUNCI_CACHE_ANTRIAN, JSON.stringify(data), 15);
  return data;
}

function hapusCacheAntrian_() {
  CacheService.getScriptCache().remove(KUNCI_CACHE_ANTRIAN);
}

function hasilCuci_(t) {
  return {
    nomor_antrian: Number(t.nomor_antrian), plat_nomor: String(t.plat_nomor), jenis_layanan: t.jenis_layanan, harga: Number(t.harga),
    warna: WARNA_MOBIL.hasOwnProperty(String(t.warna)) ? String(t.warna) : '',
    status_cuci: statusCuci_(t), tempat: Number(t.tempat) || 0,
  };
}

// Rupiah bulat; bagian kas = sisa, supaya jumlah ketiganya selalu sama dengan harga
function bagiHasil_(harga) {
  const pegawai = Math.round(harga * BAGI.pegawai);
  const owner = Math.round(harga * BAGI.owner);
  return { pegawai: pegawai, owner: owner, kas: harga - pegawai - owner };
}

function aksiCatatBelanja(req, cfg) {
  const sesi = sesi_(req, 'pegawai');
  const kategori = String(req.kategori || '');
  const nominal = Math.round(Number(req.nominal));
  const keterangan = String(req.keterangan || '').trim();
  if (daftarKategori_(cfg).indexOf(kategori) === -1) throw new Gagal('Pilih kategori belanja dulu.');
  if (!isFinite(nominal) || nominal <= 0) throw new Gagal('Isi nominal dengan angka yang benar.');
  const maks = Number(cfg.belanja_maks) || 0;
  if (maks > 0 && nominal > maks) throw new Gagal('Nominal belanja paling besar ' + rupiah_(maks) + '. Kalau memang lebih, minta owner mencatatnya.');
  if (keterangan.length < 2) throw new Gagal('Isi keterangan belanja (apa yang dibeli).');
  cekFoto_(req.foto, 'Foto struk/barang wajib diambil dulu.');

  const tanggal = hariIni_();
  // Uang kas hanya boleh dicatat keluar oleh pegawai yang hadir hari ini (boleh sesudah menekan Pulang)
  const absen = absenSaya_(tanggal, sesi.username);
  if (!absen || !absen.waktu_checkin) throw new Gagal('Anda belum check-in hari ini.');
  const id = idKirim_(req);
  if (cariId_('pengeluaran', tanggal, id)) return { ok: true };

  const foto = simpanFoto_(req.foto, 'belanja', tanggal + '_' + Date.now());
  kunci_(function () {
    if (cariId_('pengeluaran', tanggal, id)) {
      buangFoto_(foto);
      return;
    }
    tambah_('pengeluaran', {
      id: id,
      tanggal: tanggal,
      waktu: new Date(),
      kategori: kategori,
      nominal: nominal,
      keterangan: keterangan,
      dicatat_oleh: sesi.nama,
      foto_struk: foto,
    });
  });
  return { ok: true };
}

function aksiDashboard(req, cfg) {
  const sesi = sesi_(req, 'pegawai');
  const tanggal = hariIni_();
  const trx = trxHariIni_(tanggal, cfg);
  return {
    antrian: dataAntrian_(trx, cfg, true),
    tanggal: tanggal,
    saya: sesi.username,
    absensi: absensiTanggal_(tanggal, cfg, trx),
    transaksi: trx.map(barisTrx_).sort(urutWaktuTurun_('waktu_masuk')).map(function (t) {
      return {
        id: t.id, nomor_antrian: t.nomor_antrian, plat_nomor: t.plat_nomor, jenis_layanan: t.jenis_layanan,
        harga: t.harga, bagian_pegawai: t.bagian_pegawai, waktu_masuk: t.waktu_masuk, warna: t.warna, status_cuci: t.status_cuci,
      };
    }),
    belanja: belanjaTanggal_(tanggal).map(function (b) {
      return { id: b.id, kategori: b.kategori, nominal: b.nominal, keterangan: b.keterangan };
    }),
  };
}

function aksiAdmin(req, cfg) {
  sesi_(req, 'owner');
  const tanggal = /^\d{4}-\d{2}-\d{2}$/.test(String(req.tanggal || '')) ? req.tanggal : hariIni_();

  const pegawai = baca_('pegawai')
    .filter(function (p) {
      return String(p.peran || '').trim().toLowerCase() !== 'owner' && String(p.status || '').trim().toLowerCase() === 'aktif' &&
        String(p.username || '').trim() !== '';
    })
    .map(function (p) { return { username: String(p.username).trim().toLowerCase(), nama: String(p.nama || p.username).trim() }; })
    .sort(function (a, b) { return String(a.nama).localeCompare(String(b.nama)); });

  // Saldo dihitung dari dua kolom saja, bukan seluruh isi tab, supaya tetap cepat walau data bertahun-tahun
  const saldoKas = jumlahKolom_('transaksi_cuci', 'bagian_kas') - jumlahKolom_('pengeluaran', 'nominal');
  const trx = bacaTanggal_('transaksi_cuci', tanggal);

  return {
    tanggal: tanggal,
    hariIni: hariIni_(),
    pegawai: pegawai,
    absensi: absensiTanggal_(tanggal, cfg, trx),
    transaksi: trx.map(barisTrx_).sort(urutWaktuTurun_('waktu_masuk')),
    belanja: belanjaTanggal_(tanggal),
    saldoKas: saldoKas,
    cuaca: amanCuaca_(function () { return cuacaTanggal_(tanggal, cfg); }),
    cuacaBesok: tanggal === hariIni_() ? amanCuaca_(function () { return cuacaTanggal_(geserTanggal_(tanggal, 1), cfg); }) : null,
  };
}

// Foto untuk menu owner. Foto di Drive tidak dibagikan ke publik, jadi aplikasi mengambilnya
// lewat sini: kecil = gambar mini (banyak sekaligus), besar = foto asli (satu).
function aksiFoto(req) {
  sesi_(req, 'owner');
  const ids = (Array.isArray(req.ids) ? req.ids : []).map(String).filter(function (x) { return /^[\w-]{10,}$/.test(x); });
  if (ids.length === 0) return { foto: {} };
  const besar = req.ukuran === 'besar';
  if (ids.length > (besar ? 1 : MAKS_FOTO_PER_MINTA)) throw new Gagal('Terlalu banyak foto diminta sekaligus.');
  const indukId = folderFoto_().getId();
  const hasil = {};
  ids.forEach(function (id) {
    let file;
    try { file = DriveApp.getFileById(id); } catch (err) { return; } // sudah terhapus
    // Hanya file di dalam folder foto aplikasi: token owner tidak boleh dipakai membaca isi Drive lain
    if (!diFolderFoto_(file, indukId)) return;
    let blob = null;
    try { blob = besar ? file.getBlob() : file.getThumbnail(); } catch (err) { blob = null; }
    if (!blob) return;
    const mime = blob.getContentType() || 'image/jpeg';
    hasil[id] = 'data:' + mime + ';base64,' + Utilities.base64Encode(blob.getBytes());
  });
  return { foto: hasil };
}

// ============================================================
// ANALISIS (owner): waktu tunggu, lama cuci, dan peta ramai hari x jam
// ============================================================
const PERIODE_ANALISIS = [28, 91, 365]; // hari ke belakang, termasuk hari ini
const NAMA_HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const WITA_MS = 8 * 60 * 60 * 1000; // Asia/Makassar tidak memakai jam musim panas
const MENIT_TUNGGU_LAMA = 30;
const MAKS_MENIT_TUNGGU = 600; // lebih dari ini dianggap data salah (mis. jam HP ngawur)
const MAKS_MENIT_CUCI = 240; // lebih dari ini biasanya tombol Selesai lupa ditekan

function aksiAnalisis(req, cfg) {
  sesi_(req, 'owner');
  const hari = PERIODE_ANALISIS.indexOf(Number(req.hari)) !== -1 ? Number(req.hari) : PERIODE_ANALISIS[0];
  const akhir = hariIni_();
  const awal = geserTanggal_(akhir, -(hari - 1));
  const baris = bacaKolomRentang_('transaksi_cuci', ['tanggal', 'jenis_layanan', 'waktu_masuk', 'waktu_mulai', 'waktu_selesai'], awal, akhir);
  const hasil = hitungAnalisis_(baris, awal, akhir, hari);
  hasil.cuaca = amanCuaca_(function () {
    const jamCuaca = ss_().getSheetByName('cuaca') ? bacaKolomRentang_('cuaca', ['tanggal', 'jam', 'hujan_mm'], awal, akhir) : [];
    return bandingCuaca_(baris, jamCuaca, cfg);
  });
  return hasil;
}

function geserTanggal_(tanggal, hari) {
  const d = new Date(tanggal + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + hari);
  return d.toISOString().slice(0, 10);
}

// Beberapa kolom saja, untuk baris dengan tanggal awal..akhir. Yang dibaca utuh hanya kolom tanggal;
// kolom lain dibaca mulai baris pertama dalam rentang (data ditambah berurutan per hari).
function bacaKolomRentang_(nama, kolom, awal, akhir) {
  const sh = sheet_(nama);
  const ujung = sh.getLastRow();
  if (ujung < 2) return [];
  const h = header_(sh);
  const kTgl = h.indexOf('tanggal');
  if (kTgl === -1) return [];
  const tgl = sh.getRange(2, kTgl + 1, ujung - 1, 1).getValues().map(function (r) { return tanggalTeks_(r[0]); });
  let mulai = -1;
  for (let i = 0; i < tgl.length; i++) if (tgl[i] >= awal && tgl[i] <= akhir) { mulai = i; break; }
  if (mulai === -1) return [];
  const n = tgl.length - mulai;
  const isi = {};
  kolom.forEach(function (k) {
    const j = h.indexOf(k);
    isi[k] = j === -1 ? [] : sh.getRange(mulai + 2, j + 1, n, 1).getValues().map(function (r) { return r[0]; });
  });
  const hasil = [];
  for (let i = 0; i < n; i++) {
    const t = tgl[mulai + i];
    if (!(t >= awal && t <= akhir)) continue;
    const o = {};
    kolom.forEach(function (k) { o[k] = k === 'tanggal' ? t : (isi[k][i] === undefined ? '' : isi[k][i]); });
    hasil.push(o);
  }
  return hasil;
}

function median_(arr) {
  if (!arr.length) return 0;
  const a = arr.slice().sort(function (x, y) { return x - y; });
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

function rata_(arr) {
  return arr.length ? arr.reduce(function (s, x) { return s + x; }, 0) / arr.length : 0;
}

function satuDesimal_(x) {
  return Math.round(x * 10) / 10;
}

function hitungAnalisis_(baris, awal, akhir, hari) {
  const jumlah = []; // [hari 0=Senin][jam]
  const hariBuka = [];
  for (let i = 0; i < 7; i++) {
    const r = [];
    for (let j = 0; j < 24; j++) r.push(0);
    jumlah.push(r);
    hariBuka.push({});
  }
  const mobilHari = [0, 0, 0, 0, 0, 0, 0];
  const tunggu = [];
  const tungguJam = {};
  const cuciJenis = {};
  const cuciSemua = [];
  let jamAwal = 24;
  let jamAkhir = -1;

  baris.forEach(function (b) {
    const urutHari = (new Date(b.tanggal + 'T00:00:00Z').getUTCDay() + 6) % 7;
    if (!(urutHari >= 0)) return;
    hariBuka[urutHari][b.tanggal] = true;
    mobilHari[urutHari]++;
    const masuk = waktuMs_(b.waktu_masuk);
    const mulai = waktuMs_(b.waktu_mulai);
    const selesai = waktuMs_(b.waktu_selesai);
    if (!masuk) return;
    const jam = new Date(masuk + WITA_MS).getUTCHours();
    jumlah[urutHari][jam]++;
    jamAwal = Math.min(jamAwal, jam);
    jamAkhir = Math.max(jamAkhir, jam);
    if (mulai) {
      const m = (mulai - masuk) / 60000;
      if (m >= 0 && m <= MAKS_MENIT_TUNGGU) {
        tunggu.push(m);
        (tungguJam[jam] = tungguJam[jam] || []).push(m);
      }
    }
    if (mulai && selesai) {
      const m = (selesai - mulai) / 60000;
      if (m > 0 && m <= MAKS_MENIT_CUCI) {
        const j = String(b.jenis_layanan || 'lainnya');
        (cuciJenis[j] = cuciJenis[j] || []).push(m);
        cuciSemua.push(m);
      }
    }
  });

  const jam = [];
  for (let j = jamAwal; j <= jamAkhir; j++) jam.push(j);
  let ramai = null;
  const peta = NAMA_HARI.map(function (nama, i) {
    const buka = Object.keys(hariBuka[i]).length;
    const isi = jam.map(function (j) {
      const v = buka ? satuDesimal_(jumlah[i][j] / buka) : 0;
      if (v > 0 && (!ramai || v > ramai.rata)) ramai = { hari: nama, jam: j, rata: v };
      return v;
    });
    return { hari: nama, hariBuka: buka, rataMobil: buka ? satuDesimal_(mobilHari[i] / buka) : 0, jam: isi };
  });

  return {
    hari: hari,
    awal: awal,
    akhir: akhir,
    jumlahMobil: baris.length,
    peta: { jam: jam, baris: peta, palingRamai: ramai },
    tunggu: {
      jumlah: tunggu.length,
      median: Math.round(median_(tunggu)),
      rata: Math.round(rata_(tunggu)),
      batasLama: MENIT_TUNGGU_LAMA,
      persenLama: tunggu.length ? Math.round(tunggu.filter(function (m) { return m > MENIT_TUNGGU_LAMA; }).length * 100 / tunggu.length) : 0,
      perJam: Object.keys(tungguJam).map(Number).sort(function (a, b) { return a - b; }).map(function (j) {
        return { jam: j, jumlah: tungguJam[j].length, rata: Math.round(rata_(tungguJam[j])) };
      }),
    },
    cuci: {
      jumlah: cuciSemua.length,
      median: Math.round(median_(cuciSemua)),
      perJenis: Object.keys(cuciJenis).map(function (j) {
        return { jenis: j, jumlah: cuciJenis[j].length, median: Math.round(median_(cuciJenis[j])), rata: Math.round(rata_(cuciJenis[j])) };
      }).sort(function (a, b) { return b.jumlah - a.jumlah; }),
    },
  };
}

// ============================================================
// CUACA: diambil otomatis dari Open-Meteo (gratis, tanpa API key). Pegawai tidak mengisi apa pun.
// ============================================================
const URL_CUACA_ARSIP = 'https://archive-api.open-meteo.com/v1/archive';
const URL_CUACA_PRAKIRAAN = 'https://api.open-meteo.com/v1/forecast';
const HARI_CUACA_TERBARU = 7; // arsip baru lengkap beberapa hari kemudian; hari yang lebih baru diambil dari layanan prakiraan
const MAKS_HARI_ISI_CUACA = 400; // isi mundur paling jauh sejauh ini
const KUNCI_CACHE_PRAKIRAAN = 'cuaca_prakiraan';
const DETIK_CACHE_PRAKIRAAN = 3 * 60 * 60;
const JAM_BUKA_CUACA = 7; // hujan dihitung dari jam ini sampai jam_tutup
const HUJAN_GERIMIS_MM = 1; // hujan saat buka di bawah ini dianggap tidak hujan
const HUJAN_DERAS_MM = 5;

// Jalan tiap pagi lewat pemicu (dipasang oleh setup). Mencatat cuaca kemarin, dan juga tanggal lain yang belum ada
// (mulai dari transaksi pertama), jadi data lama terisi pada jalan pertama dan hari yang gagal diambil terisi besoknya.
function ambilCuaca() {
  const cfg = config_();
  const toko = lokasiToko_(cfg);
  if (!toko) {
    Logger.log('Cuaca tidak diambil: lokasi_lat / lokasi_lng di tab config belum diisi.');
    return;
  }
  tabCuaca_();
  const ada = {};
  bacaKolom_('cuaca', 'tanggal').forEach(function (v) { ada[tanggalTeks_(v)] = true; });
  const hariIni = hariIni_();
  const kemarin = geserTanggal_(hariIni, -1);
  let awal = geserTanggal_(hariIni, -HARI_CUACA_TERBARU);
  bacaKolom_('transaksi_cuci', 'tanggal').forEach(function (v) {
    const t = tanggalTeks_(v);
    if (/^\d{4}-\d{2}-\d{2}$/.test(t) && t < awal) awal = t;
  });
  const paling = geserTanggal_(hariIni, -MAKS_HARI_ISI_CUACA);
  if (awal < paling) awal = paling;

  const lama = [];
  const baru = [];
  const batasBaru = geserTanggal_(hariIni, -HARI_CUACA_TERBARU);
  for (let t = awal; t <= kemarin; t = geserTanggal_(t, 1)) {
    if (ada[t]) continue;
    (t < batasBaru ? lama : baru).push(t);
  }
  if (!lama.length && !baru.length) {
    Logger.log('Cuaca sudah lengkap sampai ' + kemarin + '.');
    return;
  }

  let baris = [];
  const laporan = [];
  // Tiap pengambilan hanya menyimpan tanggal miliknya: rentang arsip dan prakiraan bisa bertumpuk satu-dua hari
  const ambil = function (url, param, daftar) {
    if (!daftar.length) return;
    try {
      baris = baris.concat(jamCuacaLengkap_(ambilJamCuaca_(url, toko, param)).filter(function (r) { return daftar.indexOf(r.tanggal) !== -1; }));
    } catch (err) {
      laporan.push('Gagal mengambil ' + daftar[0] + ' s/d ' + daftar[daftar.length - 1] + ': ' + err.message);
    }
  };
  ambil(URL_CUACA_ARSIP, { start_date: lama[0], end_date: lama[lama.length - 1] }, lama);
  ambil(URL_CUACA_PRAKIRAAN, { past_days: HARI_CUACA_TERBARU + 1, forecast_days: 1 }, baru);

  baris.sort(function (a, b) { return a.tanggal.localeCompare(b.tanggal) || a.jam - b.jam; });
  kunci_(function () { tambahBanyak_('cuaca', baris); });
  laporan.push(baris.length / 24 + ' hari cuaca dicatat.');
  Logger.log(laporan.join(' '));
}

function tabCuaca_() {
  if (ss_().getSheetByName('cuaca')) return;
  const sh = ss_().insertSheet('cuaca');
  sh.getRange(1, 1, 1, TABEL.cuaca.length).setValues([TABEL.cuaca]).setFontWeight('bold');
  sh.setFrozenRows(1);
}

// Data per jam dari Open-Meteo (jam lokal WITA): [{ tanggal, jam, hujan_mm, suhu_c, kode_cuaca }]
function ambilJamCuaca_(url, toko, param) {
  const q = {
    latitude: toko.lat, longitude: toko.lng, hourly: 'precipitation,temperature_2m,weather_code', timezone: TZ,
  };
  Object.keys(param).forEach(function (k) { q[k] = param[k]; });
  const alamat = url + '?' + Object.keys(q).map(function (k) { return k + '=' + encodeURIComponent(q[k]); }).join('&');
  const res = UrlFetchApp.fetch(alamat, { muteHttpExceptions: true });
  let json = null;
  try { json = JSON.parse(res.getContentText()); } catch (err) { json = null; }
  if (res.getResponseCode() !== 200 || !json || json.error || !json.hourly || !Array.isArray(json.hourly.time)) {
    throw new Error((json && json.reason) || ('kode ' + res.getResponseCode()));
  }
  const h = json.hourly;
  return h.time.map(function (w, i) {
    const angka = function (arr) { const v = arr ? arr[i] : null; return v === null || v === undefined || !isFinite(Number(v)) ? null : Number(v); };
    return { tanggal: String(w).slice(0, 10), jam: Number(String(w).slice(11, 13)), hujan_mm: angka(h.precipitation), suhu_c: angka(h.temperature_2m), kode_cuaca: angka(h.weather_code) };
  });
}

// Hanya tanggal yang ke-24 jamnya punya angka hujan; yang belum lengkap dicoba lagi besok
function jamCuacaLengkap_(jam) {
  const per = {};
  jam.forEach(function (r) { (per[r.tanggal] = per[r.tanggal] || []).push(r); });
  let hasil = [];
  Object.keys(per).forEach(function (t) {
    const r = per[t];
    if (r.length === 24 && r.every(function (x) { return x.hujan_mm !== null; })) hasil = hasil.concat(r);
  });
  return hasil;
}
function tambahBanyak_(nama, daftar) {
  if (!daftar.length) return;
  const sh = sheet_(nama);
  const h = pastikanKolom_(nama, sh);
  const teks = KOLOM_TEKS[nama] || [];
  const baris = sh.getLastRow() + 1;
  const perlu = baris + daftar.length - 1 - sh.getMaxRows();
  if (perlu > 0) sh.insertRowsAfter(sh.getMaxRows(), perlu + 100);
  const format = h.map(function (k) { return teks.indexOf(k) !== -1 ? '@' : formatKolom_(k); });
  const rng = sh.getRange(baris, 1, daftar.length, h.length);
  rng.setNumberFormats(daftar.map(function () { return format; }));
  rng.setValues(daftar.map(function (o) { return h.map(function (k) { return o[k] === undefined || o[k] === null ? '' : o[k]; }); }));
}

// Prakiraan hari ini & besok, disimpan sebentar supaya layar owner tidak selalu menunggu internet
function prakiraan_(toko) {
  const cache = CacheService.getScriptCache();
  const kunci = KUNCI_CACHE_PRAKIRAAN + '_' + toko.lat + '_' + toko.lng;
  const ada = cache.get(kunci);
  if (ada) return JSON.parse(ada);
  let jam = [];
  try {
    jam = ambilJamCuaca_(URL_CUACA_PRAKIRAAN, toko, { past_days: 0, forecast_days: 2 });
  } catch (err) {
    console.error(err);
    cache.put(kunci, '[]', 10 * 60); // jangan mencoba terus kalau layanan sedang menolak
    return [];
  }
  cache.put(kunci, JSON.stringify(jam), DETIK_CACHE_PRAKIRAAN);
  return jam;
}

function amanCuaca_(fn) {
  try {
    return fn();
  } catch (err) {
    console.error(err);
    return null; // cuaca hanya tambahan: jangan sampai membuat layar owner gagal
  }
}

function jamTutupAngka_(cfg) {
  const j = jamTutupCfg_(cfg);
  return j ? Number(j[1]) : 17;
}

// Cuaca satu tanggal: dari tab cuaca kalau sudah tercatat, atau dari prakiraan untuk hari ini & besok
function cuacaTanggal_(tanggal, cfg) {
  let jam = ss_().getSheetByName('cuaca') ? bacaTanggal_('cuaca', tanggal) : [];
  let sumber = 'tercatat';
  if (jam.length < 24) {
    const toko = lokasiToko_(cfg);
    if (!toko || tanggal < hariIni_()) return null;
    jam = prakiraan_(toko).filter(function (r) { return r.tanggal === tanggal; });
    sumber = 'prakiraan';
  }
  if (!jam.length) return null;
  return ringkasCuaca_(jam, cfg, sumber);
}

function ringkasCuaca_(jam, cfg, sumber) {
  const tutup = jamTutupAngka_(cfg);
  const perJam = jam.map(function (r) {
    const angka = function (v) { return v === '' || v === null || v === undefined || !isFinite(Number(v)) ? null : Number(v); };
    return { jam: Number(r.jam), hujan_mm: angka(r.hujan_mm), suhu_c: angka(r.suhu_c), kode_cuaca: angka(r.kode_cuaca) };
  }).sort(function (a, b) { return a.jam - b.jam; });
  const buka = perJam.filter(function (r) { return r.jam >= JAM_BUKA_CUACA && r.jam < tutup; });
  const hujanBuka = buka.reduce(function (s, r) { return s + (r.hujan_mm || 0); }, 0);
  const suhu = buka.map(function (r) { return r.suhu_c; }).filter(function (v) { return v !== null; });
  let deras = null;
  buka.forEach(function (r) { if ((r.hujan_mm || 0) > 0 && (!deras || r.hujan_mm > deras.hujan_mm)) deras = r; });
  // Kode paling "berat" saat buka (kode WMO: makin besar makin buruk)
  const kode = buka.reduce(function (m, r) { return r.kode_cuaca !== null && r.kode_cuaca > m ? r.kode_cuaca : m; }, -1);
  return {
    sumber: sumber,
    jamBuka: JAM_BUKA_CUACA,
    jamTutup: tutup,
    hujanBuka: satuDesimal_(hujanBuka),
    hujanTotal: satuDesimal_(perJam.reduce(function (s, r) { return s + (r.hujan_mm || 0); }, 0)),
    kelompok: kelompokHujan_(hujanBuka),
    kode: kode >= 0 ? kode : null,
    jamDeras: deras ? deras.jam : null,
    suhuMin: suhu.length ? Math.round(Math.min.apply(null, suhu)) : null,
    suhuMaks: suhu.length ? Math.round(Math.max.apply(null, suhu)) : null,
    perJam: perJam.map(function (r) { return { jam: r.jam, hujan: r.hujan_mm === null ? null : satuDesimal_(r.hujan_mm), kode: r.kode_cuaca }; }),
  };
}

function kelompokHujan_(mm) {
  if (mm >= HUJAN_DERAS_MM) return 'hujan';
  if (mm >= HUJAN_GERIMIS_MM) return 'gerimis';
  return 'kering';
}

// Rata-rata mobil per hari buka menurut hujan saat jam buka, dan hari kering pertama setelah hari hujan
function bandingCuaca_(baris, jamCuaca, cfg) {
  const tutup = jamTutupAngka_(cfg);
  const mobil = {};
  baris.forEach(function (b) { mobil[b.tanggal] = (mobil[b.tanggal] || 0) + 1; });
  const hujan = {};
  const hitungJam = {};
  jamCuaca.forEach(function (r) {
    const j = Number(r.jam);
    hitungJam[r.tanggal] = (hitungJam[r.tanggal] || 0) + 1;
    hujan[r.tanggal] = hujan[r.tanggal] || { buka: 0, total: 0 };
    const mm = Number(r.hujan_mm) || 0;
    hujan[r.tanggal].total += mm;
    if (j >= JAM_BUKA_CUACA && j < tutup) hujan[r.tanggal].buka += mm;
  });
  const grup = { kering: [], gerimis: [], hujan: [] };
  const setelahHujan = [];
  let hariTanpaCuaca = 0;
  Object.keys(mobil).sort().forEach(function (t) {
    if (!hujan[t] || hitungJam[t] < 24) { hariTanpaCuaca++; return; }
    const k = kelompokHujan_(hujan[t].buka);
    grup[k].push(mobil[t]);
    const kemarin = hujan[geserTanggal_(t, -1)];
    if (k === 'kering' && kemarin && kemarin.total >= HUJAN_DERAS_MM) setelahHujan.push(mobil[t]);
  });
  const isi = function (arr) { return { hari: arr.length, rataMobil: satuDesimal_(rata_(arr)) }; };
  return {
    hariDenganCuaca: grup.kering.length + grup.gerimis.length + grup.hujan.length,
    hariTanpaCuaca: hariTanpaCuaca,
    batasGerimis: HUJAN_GERIMIS_MM,
    batasHujan: HUJAN_DERAS_MM,
    kering: isi(grup.kering),
    gerimis: isi(grup.gerimis),
    hujan: isi(grup.hujan),
    keringSetelahHujan: isi(setelahHujan),
  };
}

// ============================================================
// GAJI BULANAN (owner)
// Upah harian dihitung dengan aturan yang sama seperti di aplikasi (src/lib/upah.ts), dijumlah
// sebulan, lalu dibulatkan ke kelipatan KELIPATAN_GAJI. Pembulatan hanya di total bulanan.
// ============================================================
function aksiGaji(req, cfg) {
  sesi_(req, 'owner');
  return hitungGaji_(bulanPajak_(req), cfg);
}

function hitungGaji_(bulan, cfg) {
  const cocok = function (t) { return t.slice(0, 7) === bulan; };
  const perTgl = {};
  const hari = function (t) { return perTgl[t] || (perTgl[t] = { trx: [], absen: [] }); };
  bacaRentang_('transaksi_cuci', cocok).forEach(function (t) { hari(tanggalTeks_(t.tanggal)).trx.push(t); });
  bacaRentang_('absensi', cocok).forEach(function (a) { hari(tanggalTeks_(a.tanggal)).absen.push(a); });

  const data = {};
  const pegawai = function (username, nama) {
    if (!data[username]) data[username] = { username: username, nama: nama || username, hari: 0, upah: 0 };
    if (nama) data[username].nama = nama;
    return data[username];
  };
  // Pegawai aktif tampil walau belum pernah hadir bulan ini
  baca_('pegawai').forEach(function (p) {
    const u = String(p.username || '').trim().toLowerCase();
    if (u && String(p.peran || '').trim().toLowerCase() !== 'owner' && String(p.status || '').trim().toLowerCase() === 'aktif') {
      pegawai(u, String(p.nama || p.username).trim());
    }
  });

  let totalPegawai = 0;
  Object.keys(perTgl).sort().forEach(function (tgl) {
    const trx = perTgl[tgl].trx;
    const absen = petaAbsensi_(perTgl[tgl].absen, tgl, cfg, trx);
    absen.forEach(function (a) { if (a.waktu_checkin) pegawai(a.username, a.nama).hari++; });
    const upah = hitungUpah_(trx.map(barisTrx_), absen);
    Object.keys(upah).forEach(function (u) { pegawai(u).upah += upah[u]; });
    trx.forEach(function (t) { totalPegawai += Number(t.bagian_pegawai) || 0; });
  });

  const daftar = Object.keys(data).map(function (u) {
    const p = data[u];
    return { username: p.username, nama: p.nama, hari: p.hari, upah: Math.round(p.upah), gaji: bulatkanGaji_(p.upah) };
  }).sort(function (a, b) { return a.nama.localeCompare(b.nama); });
  const terbagi = Object.keys(data).reduce(function (s, u) { return s + data[u].upah; }, 0);
  const bulanKe = Number(bulan.slice(5, 7));
  return {
    bulan: bulan,
    labelBulan: NAMA_BULAN[bulanKe - 1] + ' ' + bulan.slice(0, 4),
    kelipatan: KELIPATAN_GAJI,
    berjalan: bulan >= hariIni_().slice(0, 7), // bulan belum selesai: angka masih bisa bertambah
    pegawai: daftar,
    totalUpah: daftar.reduce(function (s, p) { return s + p.upah; }, 0),
    totalGaji: daftar.reduce(function (s, p) { return s + p.gaji; }, 0),
    tidakTerbagi: Math.round(totalPegawai - terbagi),
  };
}

// Dibulatkan ke rupiah dulu: upah yang dibagi tiga (mis. 6.666,67 x 3) bisa jadi 20.000,0000001
// dan tanpa ini malah naik ke 25.000
function bulatkanGaji_(n) {
  return Math.ceil(Math.round(n) / KELIPATAN_GAJI) * KELIPATAN_GAJI;
}

// Sama dengan hitungUpahPerPegawai di src/lib/upah.ts: upah per mobil dibagi rata ke pegawai yang
// sudah check-in sebelum mobil dicatat dan belum pulang (Pulang atau pulang otomatis jam tutup).
function hitungUpah_(transaksi, absensi) {
  const hasil = {};
  transaksi.forEach(function (t) {
    const waktu = waktuMs_(t.waktu_masuk);
    if (!waktu) return;
    const aktif = absensi.filter(function (a) {
      const masuk = waktuMs_(a.waktu_checkin);
      if (!masuk) return false;
      const pulang = a.waktu_checkout || a.pulang_otomatis;
      const keluar = pulang ? waktuMs_(pulang) : Infinity;
      return masuk <= waktu && keluar > waktu;
    });
    if (aktif.length === 0) return;
    const bagi = (Number(t.bagian_pegawai) || 0) / aktif.length;
    aktif.forEach(function (a) { hasil[a.username] = (hasil[a.username] || 0) + bagi; });
  });
  return hasil;
}

// ============================================================
// PAJAK (PPh Final UMKM, hanya ditampilkan; tidak mengubah bagi hasil)
// ============================================================
function aksiPajak(req, cfg) {
  sesi_(req, 'owner');
  return hitungPajak_(bulanPajak_(req), cfg);
}

function aksiPajakPdf(req, cfg) {
  sesi_(req, 'owner');
  const p = hitungPajak_(bulanPajak_(req), cfg);
  const nama = 'Rekap PPh Final UMKM ' + p.bulan + '.pdf';
  const pdf = Utilities.newBlob(htmlPajak_(p), 'text/html', 'rekap.html').getAs('application/pdf').setName(nama);
  // Arsip di Drive: satu file per bulan, versi lama diganti
  const folder = folderFoto_('laporan_pajak');
  const lama = folder.getFilesByName(nama);
  while (lama.hasNext()) lama.next().setTrashed(true);
  folder.createFile(pdf);
  return { nama: nama, pdf: Utilities.base64Encode(pdf.getBytes()) };
}

function bulanPajak_(req) {
  const b = String(req.bulan || '');
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(b) ? b : hariIni_().slice(0, 7);
}

// Omzet = seluruh harga cuci yang tercatat (sebelum dibagi ke pegawai/owner/kas), ditambah omzet luar aplikasi.
// PPh per bulan = tarif x bagian omzet kumulatif tahun ini yang baru melewati batas bebas pada bulan itu.
function hitungPajak_(bulan, cfg) {
  const tahun = bulan.slice(0, 4);
  const bulanKe = Number(bulan.slice(5, 7));
  const kosong = String(cfg.pajak_tarif_persen).trim() === '' || String(cfg.pajak_bebas_omzet).trim() === '';
  const tarif = Number(cfg.pajak_tarif_persen);
  const bebas = Number(cfg.pajak_bebas_omzet);
  if (kosong || !isFinite(tarif) || tarif < 0 || !isFinite(bebas) || bebas < 0) throw new Gagal('Isi pajak_tarif_persen dan pajak_bebas_omzet di tab config dengan angka.');

  const omzet = []; const mobil = []; const luar = [];
  for (let i = 0; i < 12; i++) { omzet.push(0); mobil.push(0); luar.push(0); }
  const harian = {};
  const tgl = bacaKolom_('transaksi_cuci', 'tanggal');
  const harga = bacaKolom_('transaksi_cuci', 'harga');
  tgl.forEach(function (v, i) {
    const t = tanggalTeks_(v);
    if (t.slice(0, 4) !== tahun) return;
    const m = Number(t.slice(5, 7)) - 1;
    if (!(m >= 0 && m < 12)) return;
    const h = Number(harga[i]) || 0;
    omzet[m] += h;
    mobil[m]++;
    if (t.slice(0, 7) === bulan) {
      harian[t] = harian[t] || { tanggal: t, mobil: 0, omzet: 0 };
      harian[t].mobil++;
      harian[t].omzet += h;
    }
  });
  // "2026-01=12.000.000, 2026-02 = Rp 15.000.000" (pemisah koma, titik koma, atau baris baru).
  // Isian yang tidak terbaca dilaporkan, supaya omzet tidak diam-diam kurang dihitung.
  const luarGagal = [];
  String(cfg.omzet_luar_aplikasi || '').split(/[,;\n]/).forEach(function (s) {
    if (!s.trim()) return;
    const m = /^\s*(\d{4})-(\d{1,2})\s*=\s*(?:rp\.?)?\s*(\d{1,3}(?:[.\s]\d{3})+|\d+)\s*$/i.exec(s);
    if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) { luarGagal.push(s.trim()); return; }
    if (m[1] === tahun) luar[Number(m[2]) - 1] += Number(m[3].replace(/[.\s]/g, '')) || 0;
  });

  const bulanan = [];
  let kumulatif = 0;
  for (let i = 0; i < bulanKe; i++) {
    const sebelum = kumulatif;
    const total = omzet[i] + luar[i];
    kumulatif += total;
    const kenaPajak = Math.max(0, kumulatif - bebas) - Math.max(0, sebelum - bebas);
    bulanan.push({
      bulan: tahun + '-' + ('0' + (i + 1)).slice(-2),
      mobil: mobil[i], omzetAplikasi: omzet[i], omzetLuar: luar[i], omzet: total,
      kumulatif: kumulatif, kenaPajak: kenaPajak, pph: Math.round(kenaPajak * tarif / 100),
    });
  }
  const ini = bulanan[bulanan.length - 1];
  const berikut = bulanKe === 12 ? (Number(tahun) + 1) + '-01' : tahun + '-' + ('0' + (bulanKe + 1)).slice(-2);
  return {
    bulan: bulan,
    labelBulan: NAMA_BULAN[bulanKe - 1] + ' ' + tahun,
    wp: { nama: cfg.pajak_nama || '', npwp: cfg.pajak_npwp || '' },
    tarifPersen: tarif,
    bebasOmzet: bebas,
    batasOmzet: BATAS_OMZET_UMKM,
    lewatBatasOmzet: kumulatif > BATAS_OMZET_UMKM,
    omzet: ini.omzet,
    kumulatif: kumulatif,
    pph: ini.pph,
    jatuhTempo: hariKerja_(berikut + '-15'),
    kodeSetor: KODE_SETOR_PAJAK,
    omzetLuarGagal: luarGagal,
    bulanan: bulanan,
    harian: Object.keys(harian).sort().map(function (k) { return harian[k]; }),
    rujukan: RUJUKAN_PAJAK,
    dibuat: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm') + ' WITA',
  };
}

// Batas setor yang jatuh pada Sabtu/Minggu bergeser ke Senin (hari libur nasional tidak diketahui aplikasi)
function hariKerja_(t) {
  const hari = new Date(t + 'T00:00:00Z').getUTCDay();
  return hari === 6 ? geserTanggal_(t, 2) : hari === 0 ? geserTanggal_(t, 1) : t;
}

function tanggalPanjang_(t) {
  return Number(t.slice(8, 10)) + ' ' + NAMA_BULAN[Number(t.slice(5, 7)) - 1] + ' ' + t.slice(0, 4);
}

function esc_(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function htmlPajak_(p) {
  const rp = rupiah_;
  const sel = 'border:1px solid #999;padding:4px 6px;';
  const kanan = sel + 'text-align:right;';
  const adaLuar = p.bulanan.some(function (b) { return b.omzetLuar > 0; });
  const baris = p.bulanan.map(function (b) {
    const nm = NAMA_BULAN[Number(b.bulan.slice(5, 7)) - 1];
    const tebal = b.bulan === p.bulan ? 'font-weight:bold;background:#eef;' : '';
    return '<tr style="' + tebal + '"><td style="' + sel + '">' + nm + '</td><td style="' + kanan + '">' + b.mobil + '</td>' +
      (adaLuar ? '<td style="' + kanan + '">' + rp(b.omzetLuar) + '</td>' : '') +
      '<td style="' + kanan + '">' + rp(b.omzet) + '</td><td style="' + kanan + '">' + rp(b.kumulatif) + '</td>' +
      '<td style="' + kanan + '">' + rp(b.kenaPajak) + '</td><td style="' + kanan + '">' + rp(b.pph) + '</td></tr>';
  }).join('');
  const hari = p.harian.map(function (h) {
    return '<tr><td style="' + sel + '">' + tanggalPanjang_(h.tanggal) + '</td><td style="' + kanan + '">' + h.mobil + '</td><td style="' + kanan + '">' + rp(h.omzet) + '</td></tr>';
  }).join('');
  const totalHari = p.harian.reduce(function (s, h) { return s + h.omzet; }, 0);
  const mobilHari = p.harian.reduce(function (s, h) { return s + h.mobil; }, 0);
  const persen = String(p.tarifPersen).replace('.', ',');
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><style>' +
    'body{font-family:Arial,sans-serif;font-size:11px;color:#111;margin:0}table{font-size:11px;border-collapse:collapse}th{font-weight:bold}' +
    '</style></head><body>' +
    '<h2 style="margin:0 0 2px;font-size:16px;">Rekap Peredaran Bruto dan PPh Final UMKM</h2>' +
    '<div style="margin-bottom:10px;">Masa Pajak ' + esc_(p.labelBulan) + '</div>' +
    '<table style="border-collapse:collapse;margin-bottom:10px;">' +
    '<tr><td style="padding:2px 12px 2px 0;">Nama Wajib Pajak</td><td>: ' + esc_(p.wp.nama || '(isi pajak_nama di tab config)') + '</td></tr>' +
    '<tr><td style="padding:2px 12px 2px 0;">NPWP / NIK</td><td>: ' + esc_(p.wp.npwp || '(isi pajak_npwp di tab config)') + '</td></tr>' +
    '<tr><td style="padding:2px 12px 2px 0;">Jenis usaha</td><td>: Jasa cuci kendaraan (Cuci Mobil Le-Deke)</td></tr>' +
    '<tr><td style="padding:2px 12px 2px 0;">Status</td><td>: Wajib Pajak orang pribadi, PPh final tarif ' + persen + '%</td></tr></table>' +
    '<table style="border-collapse:collapse;margin-bottom:12px;font-size:12px;">' +
    '<tr><td style="' + sel + '">Peredaran bruto ' + esc_(p.labelBulan) + '</td><td style="' + kanan + '">' + rp(p.omzet) + '</td></tr>' +
    '<tr><td style="' + sel + '">Peredaran bruto kumulatif Januari s.d. ' + esc_(p.labelBulan) + '</td><td style="' + kanan + '">' + rp(p.kumulatif) + '</td></tr>' +
    '<tr><td style="' + sel + '">Batas peredaran bruto tidak dikenai PPh (setahun)</td><td style="' + kanan + '">' + rp(p.bebasOmzet) + '</td></tr>' +
    '<tr style="font-weight:bold;background:#eef;"><td style="' + sel + '">PPh final yang harus disetor Masa ' + esc_(p.labelBulan) + '</td><td style="' + kanan + '">' + rp(p.pph) + '</td></tr>' +
    '<tr><td style="' + sel + '">Kode setoran (KAP-KJS)</td><td style="' + kanan + '">' + p.kodeSetor + '</td></tr>' +
    '<tr><td style="' + sel + '">Batas waktu setor</td><td style="' + kanan + '">' + tanggalPanjang_(p.jatuhTempo) + '</td></tr></table>' +
    (p.lewatBatasOmzet ? '<p style="color:#b00;font-weight:bold;">Peredaran bruto tahun ini melewati Rp4,8 miliar: tahun pajak berikutnya tidak lagi memenuhi syarat tarif PPh final ini.</p>' : '') +
    '<h3 style="font-size:12px;margin:12px 0 4px;">Rincian per bulan tahun ' + p.bulan.slice(0, 4) + '</h3>' +
    '<table style="border-collapse:collapse;width:100%;"><tr style="background:#eee;"><th style="' + sel + '">Bulan</th><th style="' + sel + '">Mobil</th>' +
    (adaLuar ? '<th style="' + sel + '">Omzet di luar aplikasi</th>' : '') +
    '<th style="' + sel + '">Peredaran bruto</th><th style="' + sel + '">Kumulatif</th><th style="' + sel + '">Dasar pengenaan</th><th style="' + sel + '">PPh final ' + persen + '%</th></tr>' + baris + '</table>' +
    '<h3 style="font-size:12px;margin:12px 0 4px;">Rincian harian ' + esc_(p.labelBulan) + ' (dari catatan aplikasi)</h3>' +
    '<table style="border-collapse:collapse;"><tr style="background:#eee;"><th style="' + sel + '">Tanggal</th><th style="' + sel + '">Mobil</th><th style="' + sel + '">Peredaran bruto</th></tr>' + hari +
    '<tr style="font-weight:bold;"><td style="' + sel + '">Jumlah</td><td style="' + kanan + '">' + mobilHari + '</td><td style="' + kanan + '">' + rp(totalHari) + '</td></tr></table>' +
    '<h3 style="font-size:12px;margin:12px 0 4px;">Dasar hukum</h3><ol style="margin:0;padding-left:16px;">' +
    p.rujukan.map(function (x) { return '<li style="margin-bottom:3px;">' + esc_(x) + '</li>'; }).join('') + '</ol>' +
    '<p style="color:#555;margin-top:12px;">Peredaran bruto adalah seluruh pembayaran cuci yang tercatat, sebelum dibagi untuk upah pegawai, owner, dan kas. ' +
    'Cuci gratis tercatat Rp0. PPh dihitung sebagai tarif dikali bagian peredaran bruto kumulatif yang melewati batas tidak dikenai PPh pada bulan tersebut. ' +
    'Dokumen ini rekap dari aplikasi pencatatan usaha, bukan bukti setor. Dibuat ' + esc_(p.dibuat) + '.</p>' +
    '</body></html>';
}

// ============================================================
// PEMBERSIHAN FOTO (dipanggil pemicu harian)
// ============================================================
function bersihkanFoto() {
  const cfg = config_();
  const angka = Number(cfg.umur_foto_hari);
  const umur = isFinite(angka) && angka >= 1 ? angka : 60;
  const batas = Utilities.formatDate(new Date(Date.now() - umur * 864e5), TZ, 'yyyy-MM-dd');
  const target = [['absensi', 'foto_stok_kopi'], ['transaksi_cuci', 'foto_url'], ['pengeluaran', 'foto_struk']];
  const laporan = {};

  target.forEach(function (t) {
    const sh = sheet_(t[0]);
    const h = header_(sh);
    const kTgl = h.indexOf('tanggal');
    const kFoto = h.indexOf(t[1]);
    if (kTgl === -1 || kFoto === -1 || sh.getLastRow() < 2) return;
    const nilai = sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues();
    let dihapus = 0;
    nilai.forEach(function (r, i) {
      if (dihapus >= BATAS_HAPUS_PER_JALAN) return;
      const url = String(r[kFoto] || '');
      const tgl = tanggalTeks_(r[kTgl]);
      if (!url || !tgl || tgl >= batas) return;
      const id = idDrive_(url);
      if (id) {
        try { DriveApp.getFileById(id).setTrashed(true); } catch (err) { /* sudah terhapus */ }
      }
      sh.getRange(i + 2, kFoto + 1).setValue('');
      dihapus++;
    });
    laporan[t[0]] = dihapus;
  });
  Logger.log('Batas ' + batas + ': ' + JSON.stringify(laporan));
}

// ============================================================
// SESI & TOKEN
// ============================================================
// Kesalahan yang pesannya memang untuk pengguna. Error lain tidak dikirim apa adanya ke aplikasi.
function Gagal(pesan) {
  this.message = pesan;
}
Gagal.prototype = Object.create(Error.prototype);

// Sesi tidak berlaku: aplikasi kembali ke layar login
function GagalSesi(pesan) {
  this.message = pesan;
}
GagalSesi.prototype = Object.create(Error.prototype);

// ID kiriman dari aplikasi (dibuat sekali per form), dipakai sebagai id baris supaya
// kiriman ulang tidak tercatat dua kali. Aplikasi versi lama tidak mengirimnya.
function idKirim_(req) {
  const id = String(req.idKirim || '');
  return /^[A-Za-z0-9-]{8,40}$/.test(id) ? id : Utilities.getUuid().slice(0, 8);
}

function cariId_(nama, tanggal, id) {
  return bacaTanggal_(nama, tanggal).filter(function (x) { return String(x.id) === id; })[0] || null;
}

function rupiah_(n) {
  return 'Rp' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function rahasia_() {
  const props = PropertiesService.getScriptProperties();
  let r = props.getProperty('RAHASIA');
  if (!r) {
    r = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('RAHASIA', r);
  }
  return r;
}

function tandaTangan_(isi) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(isi, rahasia_()));
}

function buatToken_(username) {
  const isi = Utilities.base64EncodeWebSafe(JSON.stringify({ u: username, exp: Date.now() + UMUR_TOKEN_JAM * 36e5 }), Utilities.Charset.UTF_8);
  return isi + '.' + tandaTangan_(isi);
}

// Cek token, lalu cek ulang status & peran pegawai langsung di Sheets.
function sesi_(req, peranWajib) {
  const bagian = String(req.token || '').split('.');
  if (bagian.length !== 2 || tandaTangan_(bagian[0]) !== bagian[1]) throw new GagalSesi('Sesi tidak valid. Silakan masuk lagi.');
  let data;
  try {
    data = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(bagian[0])).getDataAsString());
  } catch (err) {
    throw new GagalSesi('Sesi tidak valid. Silakan masuk lagi.');
  }
  if (!data.exp || data.exp < Date.now()) throw new GagalSesi('Sesi habis. Silakan masuk lagi.');
  const p = cariPegawai_(data.u);
  if (!p || p.status !== 'aktif') throw new GagalSesi('Akun tidak aktif. Hubungi owner.');
  if (peranWajib && p.peran !== peranWajib) throw new Gagal('Menu ini bukan untuk akun Anda.');
  return { username: data.u, nama: p.nama, peran: p.peran };
}

function cariPegawai_(username) {
  const p = baca_('pegawai').filter(function (x) {
    return String(x.username).trim().toLowerCase() === username;
  })[0];
  if (!p) return null;
  p.status = String(p.status || '').trim().toLowerCase();
  p.peran = String(p.peran || '').trim().toLowerCase() === 'owner' ? 'owner' : 'pegawai';
  return p;
}

function pinCocok_(tersimpan, pin) {
  if (String(tersimpan).trim() === pin) return true;
  // Kalau PIN tersimpan sebagai angka (nol di depan hilang), bandingkan sebagai angka
  return typeof tersimpan === 'number' && /^\d+$/.test(pin) && Number(pin) === tersimpan;
}

// ============================================================
// DATA
// ============================================================
function absenSaya_(tanggal, username) {
  return bacaTanggal_('absensi', tanggal).filter(function (a) {
    return String(a.username).trim().toLowerCase() === username;
  })[0] || null;
}

// cfg dan trx (baris transaksi_cuci tanggal itu) dipakai untuk pulang otomatis
function absensiTanggal_(tanggal, cfg, trx) {
  return petaAbsensi_(bacaTanggal_('absensi', tanggal), tanggal, cfg, trx);
}

// baris = baris tab absensi pada satu tanggal
function petaAbsensi_(baris, tanggal, cfg, trx) {
  const tutup = jamPulangOtomatis_(tanggal, cfg, trx);
  // Satu baris per pegawai per hari (baris pertama, sama dengan absenSaya_). Baris dobel (mis. ditambah
  // manual di Sheets) tidak boleh membuat pegawai mendapat dua bagian upah untuk mobil yang sama.
  const sudah = {};
  return baris
    .filter(function (a) {
      const u = String(a.username || '').trim().toLowerCase();
      if (!u || sudah[u]) return false;
      sudah[u] = true;
      return true;
    })
    .map(function (a) {
      const masuk = waktuMs_(a.waktu_checkin);
      const otomatis = tutup && masuk && masuk < tutup && !waktuTeks_(a.waktu_checkout) ? new Date(tutup).toISOString() : null;
      return {
        pulang_otomatis: otomatis,
        username: String(a.username).trim().toLowerCase(),
        nama: a.nama,
        waktu_checkin: waktuTeks_(a.waktu_checkin),
        waktu_checkout: waktuTeks_(a.waktu_checkout),
        checkout_manual: a.checkout_manual === true || String(a.checkout_manual).toUpperCase() === 'TRUE',
        status_lokasi: a.status_lokasi,
        foto_stok_kopi: a.foto_stok_kopi || null,
      };
    });
}

// Jam pulang bagi pegawai yang lupa menekan Pulang: jam_tutup, atau 1 menit setelah mobil terakhir kalau
// masih ada mobil sesudah jam tutup (lembur tetap terbagi). Null kalau jam itu belum lewat atau fitur dimatikan.
// Tidak ditulis ke Sheets: dihitung setiap kali dibaca, jadi mengubah jam_tutup langsung berlaku.
// "17:00" / "17.00" / nilai jam dari Sheets ("Sat Dec 30 1899 17:00:00 ...") -> [_, '17', '00'], atau null
function jamTutupCfg_(cfg) {
  const m = /(\d{1,2})[:.](\d{2})/.exec(String((cfg && cfg.jam_tutup) || ''));
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return [m[0], ('0' + m[1]).slice(-2), m[2]];
}

function jamPulangOtomatis_(tanggal, cfg, trx) {
  const m = jamTutupCfg_(cfg);
  if (!m) return null;
  const tutup = new Date(tanggal + 'T' + m[1] + ':' + m[2] + ':00+08:00').getTime(); // WITA = UTC+8
  if (isNaN(tutup)) return null;
  const mobilTerakhir = (trx || []).reduce(function (x, t) { return Math.max(x, waktuMs_(t.waktu_masuk)); }, 0);
  const akhir = Math.max(tutup, mobilTerakhir ? mobilTerakhir + 60000 : 0);
  return Date.now() >= akhir ? akhir : null;
}

function belanjaTanggal_(tanggal) {
  return bacaTanggal_('pengeluaran', tanggal)
    .map(barisBelanja_)
    .sort(urutWaktuTurun_('waktu'));
}

function barisTrx_(t) {
  return {
    id: String(t.id || t._baris),
    nomor_antrian: Number(t.nomor_antrian) || 0,
    plat_nomor: String(t.plat_nomor),
    jenis_layanan: t.jenis_layanan,
    harga: Number(t.harga) || 0,
    bagian_pegawai: Number(t.bagian_pegawai) || 0,
    bagian_owner: Number(t.bagian_owner) || 0,
    bagian_kas: Number(t.bagian_kas) || 0,
    waktu_masuk: waktuTeks_(t.waktu_masuk),
    dicatat_oleh: t.dicatat_oleh || '',
    foto_url: t.foto_url || null,
    warna: WARNA_MOBIL.hasOwnProperty(String(t.warna)) ? String(t.warna) : '',
    status_cuci: statusCuci_(t),
  };
}

function barisBelanja_(b) {
  return {
    id: String(b.id || b._baris),
    kategori: b.kategori,
    nominal: Number(b.nominal) || 0,
    keterangan: b.keterangan,
    waktu: waktuTeks_(b.waktu),
    dicatat_oleh: b.dicatat_oleh || '',
    foto_struk: b.foto_struk || null,
  };
}

// Terbaru dulu; kalau waktunya sama, nomor antrian lebih besar dulu
function urutWaktuTurun_(kolom) {
  return function (a, b) {
    return String(b[kolom] || '').localeCompare(String(a[kolom] || '')) || (Number(b.nomor_antrian) || 0) - (Number(a.nomor_antrian) || 0);
  };
}

function config_() {
  const cfg = {};
  CONFIG_AWAL.forEach(function (c) { cfg[c[0]] = c[1]; });
  baca_('config').forEach(function (r) {
    if (r.kunci) cfg[String(r.kunci).trim()] = String(r.nilai).trim();
  });
  return rapikanConfig_(cfg);
}

// Angka di tab config sering diketik gaya Indonesia. Rupiah: "50.000" / "Rp 50.000" -> "50000"
// (kalau tidak, Number("50.000") = 50). Desimal: "-5,1477" -> "-5.1477".
// Koordinat yang ditempel utuh dari Google Maps ke lokasi_lat ("-5.1477, 119.4327") dipecah dua.
const CONFIG_RUPIAH = ['harga_full', 'harga_luar_saja', 'harga_bus', 'harga_custom_maks', 'belanja_maks', 'pajak_bebas_omzet'];
const CONFIG_DESIMAL = ['lokasi_lat', 'lokasi_lng', 'radius_meter', 'akurasi_gps_maks', 'pajak_tarif_persen', 'jumlah_tempat', 'menit_cuci', 'umur_foto_hari', 'versi_minimal'];

function rapikanConfig_(cfg) {
  const pasang = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(cfg.lokasi_lat || '');
  if (pasang && String(cfg.lokasi_lng || '').trim() === '') {
    cfg.lokasi_lat = pasang[1];
    cfg.lokasi_lng = pasang[2];
  }
  CONFIG_RUPIAH.forEach(function (k) {
    const v = String(cfg[k] === undefined ? '' : cfg[k]).replace(/^rp\.?\s*/i, '').replace(/\s+/g, '')
      .replace(/^(\d{1,3}(?:\.\d{3})+|\d+),0{1,2}$/, '$1'); // sen ",00" dibuang
    cfg[k] = /^\d{1,3}([.,]\d{3})+$/.test(v) ? v.replace(/[.,]/g, '') : v;
  });
  CONFIG_DESIMAL.forEach(function (k) {
    const v = String(cfg[k] === undefined ? '' : cfg[k]).trim();
    cfg[k] = /^-?\d+,\d+$/.test(v) ? v.replace(',', '.') : v;
  });
  return cfg;
}

function daftarKategori_(cfg) {
  return String(cfg.kategori_belanja || '').split(',').map(function (s) { return s.trim(); }).filter(String);
}

function pengaturanPublik_(cfg) {
  return {
    harga: {
      full: Number(cfg.harga_full) || 0,
      luar_saja: Number(cfg.harga_luar_saja) || 0,
      bus: Number(cfg.harga_bus) || 0,
    },
    kategoriBelanja: daftarKategori_(cfg),
    lokasiToko: lokasiToko_(cfg),
    hargaCustomMaks: Number(cfg.harga_custom_maks) || 0,
    belanjaMaks: Number(cfg.belanja_maks) || 0,
    versiMinimal: Number(cfg.versi_minimal) || 0,
    linkApk: cfg.link_apk || '',
    bagi: { pegawai: BAGI.pegawai, owner: BAGI.owner, kas: BAGI.kas },
    jamTutup: jamTutupCfg_(cfg) ? jamTutupCfg_(cfg)[1] + ':' + jamTutupCfg_(cfg)[2] : '',
  };
}

// ============================================================
// FOTO (Google Drive)
// ============================================================
function folderFoto_(sub) {
  const props = PropertiesService.getScriptProperties();
  let induk = null;
  const id = props.getProperty('FOLDER_FOTO');
  if (id) {
    try { induk = DriveApp.getFolderById(id); } catch (err) { induk = null; }
  }
  if (!induk) {
    // Buat "Le-Deke Foto" di folder yang sama dengan file Sheets ini (kalau bisa), bukan di root Drive
    let tempat = null;
    try {
      const parents = DriveApp.getFileById(ss_().getId()).getParents();
      if (parents.hasNext()) tempat = parents.next();
    } catch (err) { tempat = null; }
    const ada = tempat ? tempat.getFoldersByName('Le-Deke Foto') : null;
    induk = ada && ada.hasNext() ? ada.next() : (tempat || DriveApp).createFolder('Le-Deke Foto');
    props.setProperty('FOLDER_FOTO', induk.getId());
  }
  if (!sub) return induk;
  const ada = induk.getFoldersByName(sub);
  return ada.hasNext() ? ada.next() : induk.createFolder(sub);
}

function cekFoto_(dataUrl, pesan) {
  const s = String(dataUrl || '');
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(s)) throw new Gagal(pesan);
  if (s.length > MAKS_UKURAN_FOTO) throw new Gagal('Ukuran foto terlalu besar.');
}

function simpanFoto_(dataUrl, sub, nama) {
  const m = /^data:(image\/\w+);base64,(.+)$/.exec(String(dataUrl));
  const ext = m[1] === 'image/png' ? 'png' : m[1] === 'image/webp' ? 'webp' : 'jpg';
  const blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], nama + '.' + ext);
  // Tidak dibagikan ke publik: owner melihatnya lewat aksi `foto`
  const file = folderFoto_(sub).createFile(blob);
  return 'https://drive.google.com/file/d/' + file.getId() + '/view';
}

function buangFoto_(url) {
  const id = idDrive_(String(url || ''));
  if (!id) return;
  try { DriveApp.getFileById(id).setTrashed(true); } catch (err) { /* sudah terhapus */ }
}

// File ada di "Le-Deke Foto" atau salah satu subfoldernya (absensi, transaksi, belanja)
function diFolderFoto_(file, indukId) {
  const parents = file.getParents();
  while (parents.hasNext()) {
    const p = parents.next();
    if (p.getId() === indukId) return true;
    const kakek = p.getParents();
    while (kakek.hasNext()) if (kakek.next().getId() === indukId) return true;
  }
  return false;
}

// Jalankan sekali dari editor Apps Script SEBELUM aplikasi dipakai sungguhan (mis. malam 31 Desember).
// Semua baris di tab absensi, transaksi_cuci, dan pengeluaran DIPINDAH (tidak dihapus) ke tab
// arsip_ujicoba_<nama>, supaya upah, saldo kas, dan pajak mulai dari nol. Tab pegawai dan config tidak disentuh.
// Aman dijalankan ulang: baris baru ditambahkan di bawah arsip yang sudah ada.
function pindahkanDataUjicoba() {
  kunci_(function () {
    ['absensi', 'transaksi_cuci', 'pengeluaran'].forEach(function (nama) {
      const sh = sheet_(nama);
      const h = pastikanKolom_(nama, sh);
      const n = sh.getLastRow() - 1;
      if (n < 1) {
        Logger.log(nama + ': kosong, tidak ada yang dipindah.');
        return;
      }
      const isi = sh.getRange(2, 1, n, h.length).getValues();
      const namaArsip = 'arsip_ujicoba_' + nama;
      let arsip = ss_().getSheetByName(namaArsip);
      if (!arsip) {
        arsip = ss_().insertSheet(namaArsip);
        arsip.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold');
        arsip.setFrozenRows(1);
      }
      arsip.getRange(arsip.getLastRow() + 1, 1, n, h.length).setValues(isi);
      sh.deleteRows(2, n);
      Logger.log(nama + ': ' + n + ' baris dipindah ke tab ' + namaArsip + '.');
    });
  });
  hapusCacheAntrian_();
  Logger.log('Selesai. Data ujicoba ada di tab arsip_ujicoba_*. Tab itu boleh dihapus kapan saja.');
}

// Jalankan sekali dari editor Apps Script untuk mencabut akses "siapa saja yang punya link"
// dari foto lama (versi sebelumnya membagikan foto ke publik). Kalau berhenti karena batas
// waktu, jalankan lagi sampai log menulis "selesai".
function tutupAksesFotoLama() {
  const mulai = Date.now();
  let diubah = 0;
  const sub = folderFoto_().getFolders();
  while (sub.hasNext()) {
    const files = sub.next().getFiles();
    while (files.hasNext()) {
      if (Date.now() - mulai > 5 * 60 * 1000) {
        Logger.log('Belum selesai (' + diubah + ' foto diubah). Jalankan lagi.');
        return;
      }
      const f = files.next();
      if (f.getSharingAccess() !== DriveApp.Access.PRIVATE) {
        f.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
        diubah++;
      }
    }
  }
  Logger.log('Akses foto lama selesai ditutup: ' + diubah + ' foto diubah.');
}

function idDrive_(url) {
  const m = /\/d\/([\w-]+)/.exec(url) || /[?&]id=([\w-]+)/.exec(url);
  return m ? m[1] : null;
}

// ============================================================
// UTILITAS SHEETS
// ============================================================
// File Sheets tempat skrip ini ditempel (Extensions > Apps Script)
function ss_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function sheet_(nama) {
  const sh = ss_().getSheetByName(nama);
  if (!sh) throw new Gagal('Tab "' + nama + '" tidak ada. Jalankan fungsi setup di Apps Script.');
  return sh;
}

function header_(sh) {
  if (sh.getLastColumn() === 0) return [];
  return sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (k) { return String(k).trim(); });
}

// Baca semua baris jadi objek { namaKolom: nilai, _baris: nomorBarisDiSheets }
function baca_(nama) {
  const sh = sheet_(nama);
  if (sh.getLastRow() < 2) return [];
  const nilai = sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues();
  return keObjek_(header_(sh), nilai, 2);
}

function keObjek_(h, nilai, barisAwal) {
  const hasil = [];
  nilai.forEach(function (r, i) {
    if (r.every(function (v) { return v === ''; })) return;
    const o = { _baris: barisAwal + i };
    h.forEach(function (k, j) { if (k) o[k] = r[j]; });
    hasil.push(o);
  });
  return hasil;
}

// Baris dengan tanggal tertentu saja. Yang dibaca utuh hanya kolom tanggal, lalu potongan
// baris dari kemunculan pertama sampai terakhir tanggal itu (data ditambah berurutan per hari).
function bacaTanggal_(nama, tanggal) {
  return bacaRentang_(nama, function (t) { return t === tanggal; });
}

// Seperti bacaTanggal_, untuk semua tanggal yang cocok (mis. satu bulan)
function bacaRentang_(nama, cocok) {
  const sh = sheet_(nama);
  const akhir = sh.getLastRow();
  if (akhir < 2) return [];
  const h = header_(sh);
  const kTgl = h.indexOf('tanggal');
  if (kTgl === -1) return [];
  const tgl = sh.getRange(2, kTgl + 1, akhir - 1, 1).getValues();
  let awal = -1;
  let ujung = -1;
  tgl.forEach(function (r, i) {
    if (!cocok(tanggalTeks_(r[0]))) return;
    if (awal === -1) awal = i;
    ujung = i;
  });
  if (awal === -1) return [];
  const nilai = sh.getRange(awal + 2, 1, ujung - awal + 1, h.length).getValues();
  return keObjek_(h, nilai, awal + 2).filter(function (o) { return cocok(tanggalTeks_(o.tanggal)); });
}

function bacaKolom_(nama, kolom) {
  const sh = sheet_(nama);
  const k = header_(sh).indexOf(kolom);
  if (k === -1 || sh.getLastRow() < 2) return [];
  return sh.getRange(2, k + 1, sh.getLastRow() - 1, 1).getValues().map(function (r) { return r[0]; });
}

function jumlahKolom_(nama, kolom) {
  return bacaKolom_(nama, kolom).reduce(function (s, v) { return s + (Number(v) || 0); }, 0);
}

// Kolom baru di TABEL yang belum ada di Sheets langsung ditambahkan (tanpa perlu menjalankan setup lagi)
function pastikanKolom_(nama, sh) {
  const h = header_(sh);
  const kurang = (TABEL[nama] || []).filter(function (k) { return h.indexOf(k) === -1; });
  if (kurang.length === 0) return h;
  sh.getRange(1, h.length + 1, 1, kurang.length).setValues([kurang]).setFontWeight('bold');
  return h.concat(kurang);
}

function tambah_(nama, obj) {
  const sh = sheet_(nama);
  const h = pastikanKolom_(nama, sh);
  const teks = KOLOM_TEKS[nama] || [];
  const baris = sh.getLastRow() + 1;
  if (baris > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 100);
  const rng = sh.getRange(baris, 1, 1, h.length);
  rng.setNumberFormats([h.map(function (k) { return teks.indexOf(k) !== -1 ? '@' : formatKolom_(k); })]);
  rng.setValues([h.map(function (k) { return obj[k] === undefined || obj[k] === null ? '' : obj[k]; })]);
}

function formatKolom_(k) {
  if (/^waktu/.test(k)) return 'yyyy-mm-dd hh:mm:ss';
  return 'General';
}

function ubah_(nama, baris, obj) {
  const sh = sheet_(nama);
  const h = pastikanKolom_(nama, sh);
  Object.keys(obj).forEach(function (k) {
    const kol = h.indexOf(k);
    if (kol !== -1) sh.getRange(baris, kol + 1).setValue(obj[k]);
  });
}

function kunci_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Gagal('Server sedang sibuk, coba lagi sebentar.');
  try {
    const hasil = fn();
    SpreadsheetApp.flush();
    return hasil;
  } finally {
    lock.releaseLock();
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ============================================================
// HALAMAN PUBLIK ANTRIAN (?p=antrian untuk HP pelanggan, ?p=tv untuk papan TV)
// Hanya menampilkan nomor antrian, warna mobil, dan perkiraan waktu. Tanpa plat nomor.
// Data diambil dari ?p=data (bukan google.script.run, supaya fungsi lain tidak bisa dipanggil dari halaman).
// ============================================================
function halamanAntrian_(mode) {
  const cfg = JSON.stringify({ mode: mode, url: ScriptApp.getService().getUrl(), warna: WARNA_MOBIL }).replace(/</g, '\\u003c');
  return HtmlService.createHtmlOutput(HTML_ANTRIAN.replace('__CFG__', function () { return cfg; }))
    .setTitle(mode === 'tv' ? 'Papan Antrian Le-Deke' : 'Antrian Le-Deke')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

const HTML_ANTRIAN = `<!doctype html>
<html lang="id"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;700;800&display=swap" rel="stylesheet">
<script src="https://cdn.jsdelivr.net/npm/qrcode-generator@1.5.2/qrcode.js" integrity="sha384-8FWZA6BGMXhsfO+BLtrJK0We6gg5o1JyO8xQm6peWDEUs17ACA5ziE/NIAkl9z2k" crossorigin="anonymous"></script>
<style>
*{box-sizing:border-box}
body{margin:0;font-family:'Plus Jakarta Sans',system-ui,sans-serif;background:#F7F5F0;color:#221D17}
.hp{max-width:480px;margin:0 auto;padding:16px 16px 32px}
.atas{display:flex;align-items:center;gap:8px;height:40px;font-weight:800;font-size:16px}
.logo{width:28px;height:28px;border-radius:8px;background:#1D4ED8;display:flex;align-items:center;justify-content:center}
.jam{margin-left:auto;font-size:13px;font-weight:700;color:#6F6856}
.kartu{background:#1D4ED8;color:#fff;border-radius:24px;padding:20px;margin:12px 0 20px}
.kartu .kecil{font-size:13px;opacity:.85;font-weight:700}
.besar{font-size:88px;font-weight:800;line-height:1;letter-spacing:-.04em}
.ikonPutih{background:#fff;border-radius:16px;padding:10px 12px}
.tahap{display:flex;gap:6px;margin-top:16px}.tahap div{flex:1}
.garis{height:6px;border-radius:9px;background:rgba(255,255,255,.3)}.garis.on{background:#fff}
.tahap span{display:block;font-size:13px;margin-top:6px;opacity:.7}.tahap .on+span{opacity:1;font-weight:700}
h2{font-size:16px;margin:20px 0 10px}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.grid.dua{grid-template-columns:repeat(2,1fr)}
.ubin{background:#fff;border:1px solid #E4E0D6;border-radius:16px;min-height:76px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font:inherit;color:inherit;cursor:pointer;padding:8px}
.ubin b{font-size:24px;font-weight:800}
.ubin.pilih{background:#1D4ED8;border-color:#1D4ED8;color:#fff}
.ubin.siap{background:#E7F4EB;border-color:#E7F4EB;color:#136C34}
.kosong{color:#6F6856;font-size:13px}
.ket{font-size:13px;color:#6F6856;text-align:center;margin-top:24px}
.ganti{background:none;border:none;color:#fff;font:inherit;font-size:13px;font-weight:700;text-decoration:underline;padding:8px 0;cursor:pointer}
.galat{background:#FBEAEA;color:#B91C1C;font-size:13px;border-radius:12px;padding:10px 14px;margin-top:12px}
body.tv{background:#0E1838;color:#fff;overflow:hidden}
.tv .papan{display:flex;gap:2vw;height:100vh;padding:3vw}
.tv .tempat{flex:1;display:flex;gap:2vw}
.tv .bay{flex:1;background:#18244D;border-radius:2vw;padding:2.5vw;display:flex;flex-direction:column}
.tv .bay .judul{font-size:1.8vw;opacity:.75}
.tv .bay .isi{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1vw}
.tv .bay .no{font-size:13vw;font-weight:800;line-height:1;letter-spacing:-.04em}
.tv .bar{height:.7vw;border-radius:1vw;background:rgba(255,255,255,.15);overflow:hidden}.tv .bar i{display:block;height:100%;background:#7DA2FF}
.tv .bay .waktu{font-size:1.8vw;font-weight:700;margin-top:1vw}
.tv .kanan{width:26vw;display:flex;flex-direction:column}
.tv .kanan .jamTv{display:flex;align-items:center;justify-content:space-between;font-size:3vw;font-weight:800}
.tv .label{font-size:1.6vw;opacity:.75;margin:2.5vw 0 1vw}
.tv .berikut{background:#F2B21B;color:#0E1838;border-radius:1.6vw;padding:1.2vw 2vw;display:flex;align-items:center;gap:1.5vw}
.tv .berikut b{font-size:6vw;font-weight:800;line-height:1}
.tv .baris{display:flex;align-items:center;gap:1.5vw;font-size:3.4vw;font-weight:800;padding:.6vw 2vw}
.tv .siapTv{font-size:3.4vw;font-weight:800;color:#4ADE80;letter-spacing:.02em}
.tv .catatan{margin-top:auto;font-size:1.4vw;display:flex;align-items:center;gap:1.2vw}.tv .catatan span{opacity:.7}
.tv .qr{background:#fff;border-radius:.8vw;padding:.5vw;width:8vw;height:8vw;flex-shrink:0}.tv .qr svg{display:block;width:100%;height:100%}
</style></head>
<body><div id="app"></div>
<script>
var C = __CFG__;
var data = null, galat = false;
var KUNCI = 'ledeke_nomor';
function dua(n){ return (n < 10 ? '0' : '') + n; }
function mobil(w, lebar){
  var c = C.warna[w] || '#D9D5CB', t = Math.round(lebar * 30 / 64);
  return '<svg aria-hidden="true" width="'+lebar+'" height="'+t+'" viewBox="0 0 64 30" style="display:block;flex-shrink:0">'
   +'<path d="M3 21.5v-4.2c0-1.6 1-2.8 2.6-3.2l9.4-2.4 7.2-6.1c1.2-1 2.6-1.6 4.2-1.6h13.8c1.9 0 3.6.7 5 2l6.3 5.6 5.6 1.4c1.7.4 2.9 1.9 2.9 3.6v4.9c0 1.1-.9 2-2 2H5c-1.1 0-2-.9-2-2z" fill="'+c+'" stroke="rgba(0,0,0,.28)" stroke-width="1"/>'
   +'<path d="M17.5 12.2l6.2-5.1c.8-.6 1.7-1 2.7-1h5.6v6.1zM35 12.2V6.1h5c1.2 0 2.3.4 3.2 1.2l5.3 4.9z" fill="#CFE3F5"/>'
   +'<circle cx="16" cy="23.5" r="5" fill="#26221D"/><circle cx="16" cy="23.5" r="2" fill="#C9C4B8"/>'
   +'<circle cx="48" cy="23.5" r="5" fill="#26221D"/><circle cx="48" cy="23.5" r="2" fill="#C9C4B8"/></svg>';
}
var LOGO = '<svg width="14" height="14" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M12 2.7S5 10.3 5 15a7 7 0 0 0 14 0c0-4.7-7-12.3-7-12.3z"/></svg>';
function jamSekarang(){ return new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Makassar' }).replace('.', ':'); }
function hariIni(){ return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Makassar' }); }
function nomorSaya(){
  try { var s = JSON.parse(localStorage.getItem(KUNCI) || 'null'); return s && s.tgl === hariIni() ? s.nomor : null; } catch (e) { return pilihan; }
}
var pilihan = null;
function pilih(n){
  pilihan = n;
  try { if (n === null) localStorage.removeItem(KUNCI); else localStorage.setItem(KUNCI, JSON.stringify({ nomor: n, tgl: hariIni() })); } catch (e) {}
  gambar();
}
function menit(m){ return m <= 1 ? 'sebentar lagi' : '±' + m + ' menit'; }
function cari(n){
  if (n === null) return null;
  for (var i = 0; i < data.tempat.length; i++) { var m = data.tempat[i].mobil; if (m && m.nomor === n) return { s: 1, m: m }; }
  for (i = 0; i < data.antri.length; i++) if (data.antri[i].nomor === n) return { s: 0, m: data.antri[i] };
  for (i = 0; i < data.siap.length; i++) if (data.siap[i].nomor === n) return { s: 2, m: data.siap[i] };
  return null;
}
function ubin(m, kelas){
  return '<button class="ubin ' + kelas + '" onclick="pilih(' + m.nomor + ')">' + mobil(m.warna, 40) + '<b>' + dua(m.nomor) + '</b></button>';
}
function gambarHp(){
  var n = nomorSaya(); if (n === null) n = pilihan;
  var h = '<div class="hp"><div class="atas"><span class="logo">' + LOGO + '</span>Le-Deke<span class="jam">' + jamSekarang() + '</span></div>';
  if (!data) { document.getElementById('app').innerHTML = h + (galat ? '<div class="galat">Gagal memuat antrian. Mencoba lagi...</div>' : '<p class="ket">Memuat antrian...</p>') + '</div>'; return; }
  var x = cari(n);
  if (x) {
    var teks = x.s === 0 ? (x.m.tungguMenit <= 1 ? '<b style="font-size:24px">Sebentar lagi</b> dicuci' : '<b style="font-size:24px">' + menit(x.m.tungguMenit) + '</b> lagi dicuci')
      : x.s === 1 ? '<b style="font-size:24px">Sedang dicuci</b> · selesai ' + menit(x.m.sisaMenit)
      : '<b style="font-size:24px">Selesai!</b> Silakan ambil mobil Anda';
    h += '<div class="kartu"><div class="kecil">Nomor Anda</div><div style="display:flex;align-items:center;justify-content:space-between;gap:12px"><div class="besar">' + dua(x.m.nomor) + '</div><div class="ikonPutih">' + mobil(x.m.warna, 72) + '</div></div>'
      + '<div style="margin-top:8px;font-size:13px">' + teks + '</div>'
      + '<div class="tahap"><div><div class="garis on"></div><span>Antri</span></div><div><div class="garis' + (x.s >= 1 ? ' on' : '') + '"></div><span>Dicuci</span></div><div><div class="garis' + (x.s >= 2 ? ' on' : '') + '"></div><span>Selesai</span></div></div>'
      + '<button class="ganti" onclick="pilih(null)">Ganti nomor</button></div>';
  } else {
    h += '<div class="kartu"><div class="kecil">Pantau antrian Anda</div><div style="font-size:24px;font-weight:800;margin-top:4px">Ketuk nomor antrian Anda di bawah</div></div>';
  }
  h += '<h2>Sedang dicuci</h2><div class="grid dua">';
  data.tempat.forEach(function (t) {
    h += t.mobil ? ubin(t.mobil, t.mobil.nomor === n ? 'pilih' : '') : '<div class="ubin"><span class="kosong">Tempat ' + t.no + ' kosong</span></div>';
  });
  h += '</div><h2>Antrian</h2>';
  h += data.antri.length ? '<div class="grid">' + data.antri.map(function (m) { return ubin(m, m.nomor === n ? 'pilih' : ''); }).join('') + '</div>' : '<p class="kosong">Tidak ada antrian.</p>';
  if (data.siap.length) h += '<h2>Siap diambil</h2><div class="grid">' + data.siap.map(function (m) { return ubin(m, m.nomor === n ? 'pilih' : 'siap'); }).join('') + '</div>';
  h += (galat ? '<div class="galat">Koneksi terputus. Mencoba lagi...</div>' : '') + '<p class="ket">Diperbarui otomatis. Perkiraan waktu bisa berubah.</p></div>';
  document.getElementById('app').innerHTML = h;
}
function gambarTv(){
  var h = '<div class="papan"><div class="tempat">';
  var d = data || { tempat: [], antri: [], siap: [] };
  d.tempat.forEach(function (t) {
    var m = t.mobil;
    h += '<div class="bay"><div class="judul">Tempat ' + t.no + '</div><div class="isi">'
      + (m ? mobil(m.warna, Math.round(window.innerWidth * 0.14)) + '<div class="no">' + dua(m.nomor) + '</div>' : '<div style="font-size:2.4vw;opacity:.5">Kosong</div>')
      + '</div>' + (m ? '<div class="bar"><i style="width:' + Math.min(100, Math.round(100 * m.menitBerjalan / Math.max(1, d.menitCuci))) + '%"></i></div><div class="waktu">' + menit(m.sisaMenit) + '</div>' : '') + '</div>';
  });
  h += '</div><div class="kanan"><div class="jamTv"><span class="logo" style="width:3vw;height:3vw;border-radius:.8vw">' + LOGO + '</span>' + jamSekarang() + '</div>';
  h += '<div class="label">Berikutnya</div>';
  if (d.antri.length) {
    h += '<div class="berikut"><b>' + dua(d.antri[0].nomor) + '</b><span style="background:#fff;border-radius:1vw;padding:.5vw .8vw">' + mobil(d.antri[0].warna, Math.round(window.innerWidth * 0.06)) + '</span></div>';
    d.antri.slice(1, 5).forEach(function (m) { h += '<div class="baris">' + dua(m.nomor) + mobil(m.warna, Math.round(window.innerWidth * 0.045)) + '</div>'; });
  } else h += '<div style="font-size:2vw;opacity:.6">Tidak ada antrian</div>';
  if (d.siap.length) h += '<div class="label" style="color:#4ADE80;opacity:1">Siap diambil</div><div class="siapTv">' + d.siap.slice(-6).map(function (m) { return dua(m.nomor); }).join(' ') + '</div>';
  var qr = qrSvg(C.url + '?p=antrian');
  h += '<div class="catatan">' + (qr ? '<div class="qr">' + qr + '</div>' : '') + '<span>' + (galat ? 'Koneksi terputus, mencoba lagi...' : qr ? 'Pantau di HP' : 'Pantau antrian di HP: pindai QR di ruang tunggu') + '</span></div></div></div>';
  document.getElementById('app').innerHTML = h;
}
// QR halaman pelanggan (pustaka dari CDN; kalau gagal dimuat, papan tetap jalan tanpa QR)
function qrSvg(teks){
  if (typeof qrcode !== 'function') return '';
  try {
    var q = qrcode(0, 'M'); q.addData(teks); q.make();
    var n = q.getModuleCount(), d = '';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + c + ' ' + r + 'h1v1h-1z';
    return '<svg viewBox="0 0 ' + n + ' ' + n + '" shape-rendering="crispEdges" aria-label="QR halaman antrian"><path d="' + d + '" fill="#0E1838"/></svg>';
  } catch (e) { return ''; }
}
function gambar(){ C.mode === 'tv' ? gambarTv() : gambarHp(); }
function muat(){
  fetch(C.url + '?p=data').then(function (r) { return r.json(); }).then(function (d) {
    if (d.error) throw new Error(d.error);
    data = d; galat = false; gambar();
  }).catch(function () { galat = true; gambar(); });
}
if (C.mode === 'tv') document.body.className = 'tv';
pilihan = nomorSaya();
gambar(); muat();
setInterval(muat, 20000);
setInterval(gambar, 30000);
window.addEventListener('resize', gambar);
</script></body></html>`;

// ============================================================
// UTILITAS WAKTU & JARAK
// ============================================================
function hariIni_() {
  return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
}

function tanggalTeks_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  return String(v || '').trim();
}

function waktuTeks_(v) {
  if (v instanceof Date) return v.toISOString();
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

// Rumus Haversine, hasil dalam meter
function jarakMeter_(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const rad = function (d) { return (d * Math.PI) / 180; };
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.pow(Math.sin(dLat / 2), 2) + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.pow(Math.sin(dLng / 2), 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
