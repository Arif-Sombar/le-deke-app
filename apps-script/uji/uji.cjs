// Uji logika backend: node apps-script/uji/uji.cjs  (atau: npm run uji:backend)
const path = require('path');
const { buatBackend } = require('./simulasi.cjs');
const { G, sheets, drive, post: kirim } = buatBackend(path.join(__dirname, '..', 'Code.gs'));
console.error = () => {}; // pesan error yang memang diharapkan tidak perlu dicetak
const post = (body) => kirim({ versi: 1, ...body });
const FOTO = 'data:image/jpeg;base64,' + Buffer.from('jpegdata').toString('base64');
let gagal = 0;
const cek = (nama, kond, info) => { if (!kond) { gagal++; console.log('GAGAL:', nama, JSON.stringify(info)); } else console.log('ok  ', nama); };

G.setup();
G.setup(); // aman dijalankan ulang
cek('tab dibuat', ['pegawai', 'absensi', 'transaksi_cuci', 'pengeluaran', 'config'].every((n) => sheets[n]));
cek('config tidak dobel', sheets.config.getLastRow() === 11, sheets.config.getLastRow());
cek('contoh pegawai 2', sheets.pegawai.getLastRow() === 3);
// set lokasi toko
const cfgRows = sheets.config.data; cfgRows.find((r) => r[0] === 'lokasi_lat')[1] = '-5.1477'; cfgRows.find((r) => r[0] === 'lokasi_lng')[1] = '119.4327';
// PIN tersimpan sebagai angka (nol depan hilang)
sheets.pegawai.data.push(['siti', 'Siti', 123, 'pegawai', 'aktif']);

cek('doGet', JSON.parse(G.doGet().isi).ok && /aktif/.test(JSON.parse(G.doGet().isi).pesan));
let r = post({ action: 'login', username: 'budi', pin: '0000' });
cek('pin salah', r.error === 'PIN salah.', r);
r = post({ action: 'login', username: 'BUDI ', pin: '1234' });
cek('login budi', r.token && r.peran === 'pegawai', r);
const tBudi = r.token;
r = post({ action: 'login', username: 'siti', pin: '0123' });
cek('pin angka 0123', !!r.token, r);
const tSiti = r.token;
const tOwner = post({ action: 'login', username: 'owner', pin: '1234' }).token;

r = post({ action: 'status', token: tBudi + 'x' });
cek('token palsu ditolak', r.keluar === true, r);
r = post({ action: 'status', token: tBudi });
cek('status belum checkin', r.sudahCheckin === false && r.pengaturan.harga.full === 50000 && r.pengaturan.kategoriBelanja.length === 6, r);

r = post({ action: 'catatCuci', token: tBudi, plat: 'DD 1 A', jenis: 'full', foto: FOTO });
cek('cuci sebelum checkin ditolak', /belum check-in/.test(r.error), r);
r = post({ action: 'checkin', token: tBudi, lat: -5.1478, lng: 119.4328, foto: FOTO });
cek('checkin budi sesuai', r.ok && r.statusLokasi === 'sesuai', r);
r = post({ action: 'checkin', token: tSiti, lat: -5.2, lng: 119.5, foto: FOTO });
cek('checkin siti luar radius', r.statusLokasi === 'di_luar_radius', r);
r = post({ action: 'checkin', token: tBudi, lat: -5.1478, lng: 119.4328, foto: FOTO });
cek('checkin dobel tidak menambah baris', sheets.absensi.getLastRow() === 3, sheets.absensi.getLastRow());
r = post({ action: 'checkin', token: tOwner, lat: 1, lng: 1, foto: FOTO });
cek('owner tidak bisa checkin', /bukan untuk/.test(r.error), r);

r = post({ action: 'catatCuci', token: tBudi, plat: ' dd  1234 ab', jenis: 'full', foto: FOTO });
cek('cuci 1', r.nomor_antrian === 1 && r.plat_nomor === 'DD 1234 AB' && r.harga === 50000, r);
r = post({ action: 'catatCuci', token: tSiti, plat: 'B 1 C', jenis: 'custom', hargaCustom: 120000, foto: FOTO });
cek('cuci 2 custom', r.nomor_antrian === 2 && r.harga === 120000, r);
r = post({ action: 'catatCuci', token: tSiti, plat: 'B 1 C', jenis: 'custom', hargaCustom: 0, foto: FOTO });
cek('custom 0 ditolak', !!r.error, r);
r = post({ action: 'catatCuci', token: tSiti, plat: 'B 1 C', jenis: 'full', foto: '' });
cek('tanpa foto ditolak', /Foto mobil/.test(r.error), r);
r = post({ action: 'catatBelanja', token: tBudi, kategori: 'Kopi & konsumsi', nominal: 25000, keterangan: 'kopi sachet', foto: FOTO });
cek('belanja', r.ok, r);
r = post({ action: 'catatBelanja', token: tBudi, kategori: 'Ngawur', nominal: 25000, keterangan: 'x y', foto: FOTO });
cek('kategori salah ditolak', !!r.error, r);

r = post({ action: 'dashboard', token: tBudi });
cek('dashboard', r.transaksi.length === 2 && r.belanja.length === 1 && r.absensi.length === 2 && r.saya === 'budi', r);
cek('dashboard urut terbaru dulu', r.transaksi[0].nomor_antrian >= r.transaksi[1].nomor_antrian, r.transaksi);
r = post({ action: 'admin', token: tBudi });
cek('pegawai tidak bisa admin', !!r.error, r);
r = post({ action: 'admin', token: tOwner });
cek('admin', r.transaksi.length === 2 && r.pegawai.length === 2 && r.saldoKas === 170000 * 0.2 - 25000, r);
cek('admin foto url drive', /drive\.google\.com\/file\/d\//.test(r.transaksi[0].foto_url), r.transaksi[0]);

r = post({ action: 'pulang', token: tBudi });
r = post({ action: 'status', token: tBudi });
cek('pulang', r.sudahPulang === true, r);
r = post({ action: 'catatCuci', token: tBudi, plat: 'DD 1 A', jenis: 'full', foto: FOTO });
cek('cuci setelah pulang ditolak', /sudah tercatat pulang/.test(r.error), r);

// versi minimal
cfgRows.find((r) => r[0] === 'versi_minimal')[1] = '2';
cfgRows.find((r) => r[0] === 'link_apk')[1] = 'https://drive/x';
r = post({ action: 'status', token: tBudi });
cek('paksa update', r.perluUpdate && r.linkApk === 'https://drive/x', r);
cfgRows.find((r) => r[0] === 'versi_minimal')[1] = '1';

// nonaktifkan pegawai -> sesi ditolak
sheets.pegawai.data.find((x) => x[0] === 'siti')[4] = 'nonaktif';
r = post({ action: 'dashboard', token: tSiti });
cek('pegawai nonaktif keluar', r.keluar === true, r);

// pembatasan login
for (let i = 0; i < 5; i++) post({ action: 'login', username: 'owner', pin: '9' });
r = post({ action: 'login', username: 'owner', pin: '1234' });
cek('kunci setelah 5x salah', /Terlalu banyak/.test(r.error), r);

// bersihkan foto: buat semua tanggal jadi tua
['absensi', 'transaksi_cuci', 'pengeluaran'].forEach((n) => {
  const h = sheets[n].data[0]; const k = h.indexOf('tanggal');
  sheets[n].data.slice(1).forEach((row) => (row[k] = '2020-01-01'));
});
G.bersihkanFoto();
const sisa = sheets.transaksi_cuci.data.slice(1).map((row) => row[sheets.transaksi_cuci.data[0].indexOf('foto_url')]);
const terbuang = Object.values(drive).filter((f) => f.trashed).length;
cek('foto lama dihapus', sisa.every((v) => v === '') && terbuang === 5, { sisa, terbuang });

console.log(gagal ? `\n${gagal} uji GAGAL` : '\nSemua uji lulus');
process.exit(gagal ? 1 : 0);
