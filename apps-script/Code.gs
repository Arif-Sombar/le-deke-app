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

// Pembagian tetap: 40% pegawai, 40% owner, 20% kas
const BAGI = { pegawai: 0.4, owner: 0.4, kas: 0.2 };

const JENIS_LAYANAN = ['full', 'luar_saja', 'bus', 'custom'];

// Kolom tiap tab. Urutan boleh diubah di Sheets: kode membaca berdasarkan nama kolom (baris 1).
const TABEL = {
  pegawai: ['username', 'nama', 'pin', 'peran', 'status'],
  absensi: ['tanggal', 'username', 'nama', 'waktu_checkin', 'lat', 'lng', 'jarak_meter', 'status_lokasi', 'foto_stok_kopi', 'waktu_checkout', 'checkout_manual'],
  transaksi_cuci: ['id', 'tanggal', 'nomor_antrian', 'plat_nomor', 'jenis_layanan', 'harga', 'bagian_pegawai', 'bagian_owner', 'bagian_kas', 'waktu_masuk', 'dicatat_oleh', 'foto_url'],
  pengeluaran: ['id', 'tanggal', 'waktu', 'kategori', 'nominal', 'keterangan', 'dicatat_oleh', 'foto_struk'],
  config: ['kunci', 'nilai', 'keterangan'],
};

// Kolom yang harus disimpan sebagai teks (supaya "0123" atau "2026-01-05" tidak diubah Sheets)
const KOLOM_TEKS = {
  pegawai: ['username', 'pin'],
  absensi: ['tanggal', 'username'],
  transaksi_cuci: ['id', 'tanggal', 'plat_nomor'],
  pengeluaran: ['id', 'tanggal'],
  config: ['kunci', 'nilai'],
};

const CONFIG_AWAL = [
  ['lokasi_lat', '', 'Latitude toko (contoh -5.1477). Ambil dari Google Maps.'],
  ['lokasi_lng', '', 'Longitude toko (contoh 119.4327).'],
  ['radius_meter', '150', 'Jarak maksimal check-in dari toko (meter).'],
  ['harga_full', '50000', 'Harga Cuci Full.'],
  ['harga_luar_saja', '35000', 'Harga Cuci Luar Saja.'],
  ['harga_bus', '75000', 'Harga Cuci Bus.'],
  ['kategori_belanja', 'Kopi & konsumsi, Sabun & shampo, Pewangi & pembersih, Listrik & air, Perbaikan alat, Lainnya', 'Pisahkan dengan koma.'],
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

  PropertiesService.getScriptProperties().setProperty('SETUP_SELESAI', new Date().toISOString());
  Logger.log('Setup selesai. Folder foto: ' + folderFoto_().getUrl());
}

// ============================================================
// PINTU MASUK WEB APP
// ============================================================
// Membuka URL Web App di browser (oleh owner) menjalankan setup sekali secara otomatis,
// jadi setup juga bisa dilakukan dari HP tanpa membuka editor Apps Script.
function doGet() {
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
    const fn = AKSI[req.action];
    if (!fn) return json_({ error: 'Aksi tidak dikenal: ' + req.action });
    return json_(fn(req, cfg));
  } catch (err) {
    if (err instanceof GagalSesi) return json_({ error: err.message, keluar: true });
    console.error(err);
    return json_({ error: err && err.message ? err.message : String(err) });
  }
}

const AKSI = {
  login: aksiLogin,
  status: aksiStatus,
  checkin: aksiCheckin,
  pulang: aksiPulang,
  catatCuci: aksiCatatCuci,
  catatBelanja: aksiCatatBelanja,
  dashboard: aksiDashboard,
  admin: aksiAdmin,
};

// ============================================================
// AKSI
// ============================================================
function aksiLogin(req) {
  const username = String(req.username || '').trim().toLowerCase();
  const pin = String(req.pin || '').trim();
  if (!username || !pin) throw new Error('Username dan PIN wajib diisi.');

  const cache = CacheService.getScriptCache();
  const kunciCache = 'gagal_' + username;
  const gagal = Number(cache.get(kunciCache) || 0);
  if (gagal >= MAKS_GAGAL_LOGIN) {
    throw new Error('Terlalu banyak PIN salah. Coba lagi 15 menit lagi atau hubungi owner.');
  }

  const p = cariPegawai_(username);
  if (!p || p.status !== 'aktif') throw new Error('Username tidak ditemukan atau nonaktif.');
  if (!pinCocok_(p.pin, pin)) {
    cache.put(kunciCache, String(gagal + 1), KUNCI_LOGIN_DETIK);
    throw new Error('PIN salah.');
  }
  cache.remove(kunciCache);

  return { token: buatToken_(username), username: username, nama: p.nama, peran: p.peran };
}

// Dipanggil saat aplikasi dibuka: cek sesi, status absensi hari ini, dan pengaturan.
function aksiStatus(req, cfg) {
  const sesi = sesi_(req);
  const tanggal = hariIni_();
  const absen = baca_('absensi').filter(function (a) {
    return tanggalTeks_(a.tanggal) === tanggal && a.username === sesi.username;
  })[0];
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
    throw new Error('Lokasi GPS belum terdeteksi. Izinkan akses lokasi lalu coba lagi.');
  }
  cekFoto_(req.foto, 'Foto stok kopi wajib diambil dulu.');

  const tanggal = hariIni_();
  const sudah = baca_('absensi').some(function (a) {
    return tanggalTeks_(a.tanggal) === tanggal && a.username === sesi.username && a.waktu_checkin;
  });
  if (sudah) return { ok: true };

  const tokoLat = Number(cfg.lokasi_lat);
  const tokoLng = Number(cfg.lokasi_lng);
  const radius = Number(cfg.radius_meter || 150);
  const adaLokasiToko = cfg.lokasi_lat !== '' && cfg.lokasi_lng !== '' && isFinite(tokoLat) && isFinite(tokoLng);
  const jarak = adaLokasiToko ? jarakMeter_(lat, lng, tokoLat, tokoLng) : null;
  const statusLokasi = jarak !== null && jarak <= radius ? 'sesuai' : 'di_luar_radius';

  const foto = simpanFoto_(req.foto, 'absensi', tanggal + '_' + sesi.username);

  kunci_(function () {
    const lagi = baca_('absensi').some(function (a) {
      return tanggalTeks_(a.tanggal) === tanggal && a.username === sesi.username && a.waktu_checkin;
    });
    if (lagi) return;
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
    });
  });
  return { ok: true, statusLokasi: statusLokasi };
}

function aksiPulang(req) {
  const sesi = sesi_(req, 'pegawai');
  const tanggal = hariIni_();
  kunci_(function () {
    const a = baca_('absensi').filter(function (x) {
      return tanggalTeks_(x.tanggal) === tanggal && x.username === sesi.username && x.waktu_checkin && !x.waktu_checkout;
    })[0];
    if (a) ubah_('absensi', a._baris, { waktu_checkout: new Date(), checkout_manual: true });
  });
  return { ok: true };
}

function aksiCatatCuci(req, cfg) {
  const sesi = sesi_(req, 'pegawai');
  const plat = String(req.plat || '').toUpperCase().replace(/\s+/g, ' ').trim();
  const jenis = String(req.jenis || '');
  if (plat.length < 3) throw new Error('Plat nomor wajib diisi.');
  if (JENIS_LAYANAN.indexOf(jenis) === -1) throw new Error('Pilih jenis cuci dulu.');
  cekFoto_(req.foto, 'Foto mobil wajib diambil dulu.');

  let harga;
  if (jenis === 'custom') {
    harga = Number(req.hargaCustom);
    if (!isFinite(harga) || harga <= 0) throw new Error('Isi harga khusus dengan angka yang benar.');
  } else {
    harga = Number(cfg['harga_' + jenis]);
    if (!isFinite(harga) || harga <= 0) throw new Error('Harga ' + jenis + ' belum diatur di tab config.');
  }

  const tanggal = hariIni_();
  const absen = baca_('absensi').filter(function (a) {
    return tanggalTeks_(a.tanggal) === tanggal && a.username === sesi.username;
  })[0];
  if (!absen || !absen.waktu_checkin) throw new Error('Anda belum check-in hari ini.');
  if (absen.waktu_checkout) throw new Error('Anda sudah tercatat pulang hari ini, tidak bisa mencatat mobil.');

  const foto = simpanFoto_(req.foto, 'transaksi', tanggal + '_' + plat.replace(/[^A-Z0-9]/g, ''));

  return kunci_(function () {
    // Nomor antrian = urutan mobil hari ini (dihitung di dalam kunci supaya tidak dobel)
    const nomor = baca_('transaksi_cuci').filter(function (t) {
      return tanggalTeks_(t.tanggal) === tanggal;
    }).length + 1;
    const baris = {
      id: Utilities.getUuid().slice(0, 8),
      tanggal: tanggal,
      nomor_antrian: nomor,
      plat_nomor: plat,
      jenis_layanan: jenis,
      harga: harga,
      bagian_pegawai: harga * BAGI.pegawai,
      bagian_owner: harga * BAGI.owner,
      bagian_kas: harga * BAGI.kas,
      waktu_masuk: new Date(),
      dicatat_oleh: sesi.nama,
      foto_url: foto,
    };
    tambah_('transaksi_cuci', baris);
    return { nomor_antrian: nomor, plat_nomor: plat, jenis_layanan: jenis, harga: harga };
  });
}

function aksiCatatBelanja(req, cfg) {
  const sesi = sesi_(req, 'pegawai');
  const kategori = String(req.kategori || '');
  const nominal = Number(req.nominal);
  const keterangan = String(req.keterangan || '').trim();
  if (daftarKategori_(cfg).indexOf(kategori) === -1) throw new Error('Pilih kategori belanja dulu.');
  if (!isFinite(nominal) || nominal <= 0) throw new Error('Isi nominal dengan angka yang benar.');
  if (keterangan.length < 2) throw new Error('Isi keterangan belanja (apa yang dibeli).');
  cekFoto_(req.foto, 'Foto struk/barang wajib diambil dulu.');

  const tanggal = hariIni_();
  const foto = simpanFoto_(req.foto, 'belanja', tanggal + '_' + Date.now());
  kunci_(function () {
    tambah_('pengeluaran', {
      id: Utilities.getUuid().slice(0, 8),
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

function aksiDashboard(req) {
  const sesi = sesi_(req, 'pegawai');
  const tanggal = hariIni_();
  return {
    tanggal: tanggal,
    saya: sesi.username,
    absensi: absensiTanggal_(tanggal),
    transaksi: transaksiTanggal_(tanggal).map(function (t) {
      return {
        id: t.id, nomor_antrian: t.nomor_antrian, plat_nomor: t.plat_nomor, jenis_layanan: t.jenis_layanan,
        harga: t.harga, bagian_pegawai: t.bagian_pegawai, waktu_masuk: t.waktu_masuk,
      };
    }),
    belanja: belanjaTanggal_(tanggal).map(function (b) {
      return { id: b.id, kategori: b.kategori, nominal: b.nominal, keterangan: b.keterangan };
    }),
  };
}

function aksiAdmin(req) {
  sesi_(req, 'owner');
  const tanggal = /^\d{4}-\d{2}-\d{2}$/.test(String(req.tanggal || '')) ? req.tanggal : hariIni_();

  const pegawai = baca_('pegawai')
    .filter(function (p) { return p.peran === 'pegawai' && p.status === 'aktif'; })
    .map(function (p) { return { username: String(p.username).toLowerCase(), nama: p.nama }; })
    .sort(function (a, b) { return String(a.nama).localeCompare(String(b.nama)); });

  const semuaTrx = baca_('transaksi_cuci');
  const semuaBelanja = baca_('pengeluaran');
  const saldoKas =
    semuaTrx.reduce(function (s, t) { return s + (Number(t.bagian_kas) || 0); }, 0) -
    semuaBelanja.reduce(function (s, b) { return s + (Number(b.nominal) || 0); }, 0);

  return {
    tanggal: tanggal,
    hariIni: hariIni_(),
    pegawai: pegawai,
    absensi: absensiTanggal_(tanggal),
    transaksi: semuaTrx.filter(function (t) { return tanggalTeks_(t.tanggal) === tanggal; }).map(barisTrx_).sort(urutWaktuTurun_('waktu_masuk')),
    belanja: semuaBelanja.filter(function (b) { return tanggalTeks_(b.tanggal) === tanggal; }).map(barisBelanja_).sort(urutWaktuTurun_('waktu')),
    saldoKas: saldoKas,
  };
}

// ============================================================
// PEMBERSIHAN FOTO (dipanggil pemicu harian)
// ============================================================
function bersihkanFoto() {
  const cfg = config_();
  const umur = Number(cfg.umur_foto_hari || 60);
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
      if (!url || tanggalTeks_(r[kTgl]) >= batas) return;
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
function GagalSesi(pesan) {
  this.message = pesan;
}
GagalSesi.prototype = Object.create(Error.prototype);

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
  if (peranWajib && p.peran !== peranWajib) throw new Error('Menu ini bukan untuk akun Anda.');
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
function absensiTanggal_(tanggal) {
  return baca_('absensi')
    .filter(function (a) { return tanggalTeks_(a.tanggal) === tanggal; })
    .map(function (a) {
      return {
        username: String(a.username).toLowerCase(),
        nama: a.nama,
        waktu_checkin: waktuTeks_(a.waktu_checkin),
        waktu_checkout: waktuTeks_(a.waktu_checkout),
        checkout_manual: a.checkout_manual === true || String(a.checkout_manual).toUpperCase() === 'TRUE',
        status_lokasi: a.status_lokasi,
        foto_stok_kopi: a.foto_stok_kopi || null,
      };
    });
}

function transaksiTanggal_(tanggal) {
  return baca_('transaksi_cuci')
    .filter(function (t) { return tanggalTeks_(t.tanggal) === tanggal; })
    .map(barisTrx_)
    .sort(urutWaktuTurun_('waktu_masuk'));
}

function belanjaTanggal_(tanggal) {
  return baca_('pengeluaran')
    .filter(function (b) { return tanggalTeks_(b.tanggal) === tanggal; })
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
    versiMinimal: Number(cfg.versi_minimal) || 0,
    linkApk: cfg.link_apk || '',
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
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(s)) throw new Error(pesan);
  if (s.length > MAKS_UKURAN_FOTO) throw new Error('Ukuran foto terlalu besar.');
}

function simpanFoto_(dataUrl, sub, nama) {
  const m = /^data:(image\/\w+);base64,(.+)$/.exec(String(dataUrl));
  const ext = m[1] === 'image/png' ? 'png' : m[1] === 'image/webp' ? 'webp' : 'jpg';
  const blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], nama + '.' + ext);
  const file = folderFoto_(sub).createFile(blob);
  try {
    // Supaya foto bisa ditampilkan di menu owner pada aplikasi
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (err) {
    console.warn('Gagal mengatur berbagi foto: ' + err);
  }
  return 'https://drive.google.com/file/d/' + file.getId() + '/view';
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
  if (!sh) throw new Error('Tab "' + nama + '" tidak ada. Jalankan fungsi setup di Apps Script.');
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
  const nilai = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues();
  const h = nilai[0].map(function (k) { return String(k).trim(); });
  const hasil = [];
  for (let i = 1; i < nilai.length; i++) {
    const r = nilai[i];
    if (r.every(function (v) { return v === ''; })) continue;
    const o = { _baris: i + 1 };
    h.forEach(function (k, j) { if (k) o[k] = r[j]; });
    hasil.push(o);
  }
  return hasil;
}

function tambah_(nama, obj) {
  const sh = sheet_(nama);
  const h = header_(sh);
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
  const h = header_(sh);
  Object.keys(obj).forEach(function (k) {
    const kol = h.indexOf(k);
    if (kol !== -1) sh.getRange(baris, kol + 1).setValue(obj[k]);
  });
}

function kunci_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error('Server sedang sibuk, coba lagi sebentar.');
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
