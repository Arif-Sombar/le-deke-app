// Uji logika backend: node apps-script/uji/uji.cjs  (atau: npm run uji:backend)
const path = require('path');
const { buatBackend } = require('./simulasi.cjs');
const { G, ctx, sheets, drive, cache, fetchDipanggil, aturFetch, post: kirim } = buatBackend(path.join(__dirname, '..', 'Code.gs'));
console.error = () => {}; // pesan error yang memang diharapkan tidak perlu dicetak
const post = (body) => kirim({ versi: 2, ...body });
const LOK = { akurasi: 12, palsu: false };
const FOTO = 'data:image/jpeg;base64,' + Buffer.from('jpegdata').toString('base64');
let gagal = 0;
const cek = (nama, kond, info) => { if (!kond) { gagal++; console.log('GAGAL:', nama, JSON.stringify(info)); } else console.log('ok  ', nama); };

G.setup();
G.setup(); // aman dijalankan ulang
cek('tab dibuat', ['pegawai', 'absensi', 'transaksi_cuci', 'pengeluaran', 'config'].every((n) => sheets[n]));
cek('config tidak dobel', sheets.config.getLastRow() === 22, sheets.config.getLastRow());
cek('contoh pegawai 2', sheets.pegawai.getLastRow() === 3);
// set lokasi toko
const cfgRows = sheets.config.data; cfgRows.find((r) => r[0] === 'lokasi_lat')[1] = '-5.1477'; cfgRows.find((r) => r[0] === 'lokasi_lng')[1] = '119.4327';
// PIN tersimpan sebagai angka (nol depan hilang)
sheets.pegawai.data.push(['siti', 'Siti', 123, 'pegawai', 'aktif']);

{
  // baris nonaktif & owner tidak ikut daftar pilihan nama
  sheets.pegawai.data.push(['lama', 'Pegawai Lama', '1111', 'pegawai', 'nonaktif']);
  const d = post({ action: 'daftarPegawai' });
  const nama = (d.pegawai || []).map((p) => p.username).join(',');
  cek('daftar pegawai: hanya pegawai aktif, urut nama, tanpa PIN', nama === 'budi,siti' && d.pegawai.every((p) => !('pin' in p)), d);
}
cek('doGet', JSON.parse(G.doGet().isi).ok && /aktif/.test(JSON.parse(G.doGet().isi).pesan));
let r = post({ action: 'login', username: 'budi', pin: '0000' });
cek('pin salah', r.error === 'Username atau PIN salah.', r);
r = post({ action: 'login', username: 'tidakada', pin: '1234' });
cek('username tidak ada: pesan sama dengan PIN salah', r.error === 'Username atau PIN salah.', r);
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
// syarat check-in: hanya di lokasi toko, GPS asli dan akurat, APK baru
const jumlahFileAwal = Object.keys(drive).length;
r = post({ action: 'checkin', token: tSiti, lat: -5.2, lng: 119.5, foto: FOTO, ...LOK });
cek('checkin luar radius ditolak', /sekitar \d+ m dari toko.*150 m/.test(r.error), r);
r = post({ action: 'checkin', token: tSiti, lat: -5.1478, lng: 119.4328, foto: FOTO, akurasi: 12, palsu: true });
cek('checkin fake GPS ditolak', /palsu/.test(r.error), r);
r = post({ action: 'checkin', token: tSiti, lat: -5.1478, lng: 119.4328, foto: FOTO, akurasi: 12 });
cek('checkin tanpa info fake GPS ditolak', /palsu/.test(r.error), r);
r = post({ action: 'checkin', token: tSiti, lat: -5.1478, lng: 119.4328, foto: FOTO, akurasi: 350, palsu: false });
cek('checkin GPS kurang akurat ditolak', /belum cukup akurat \(±350 m\)/.test(r.error), r);
r = post({ action: 'checkin', token: tSiti, lat: -5.1478, lng: 119.4328, foto: FOTO, ...LOK, versi: 1 });
cek('checkin dari APK lama diminta update', r.perluUpdate === true, r);
cfgRows.find((x) => x[0] === 'lokasi_lat')[1] = '';
r = post({ action: 'checkin', token: tSiti, lat: -5.1478, lng: 119.4328, foto: FOTO, ...LOK });
cek('checkin ditolak kalau lokasi toko belum diatur', /belum diatur owner/.test(r.error), r);
cfgRows.find((x) => x[0] === 'lokasi_lat')[1] = '-5.1477';
cek('checkin yang ditolak tidak menyimpan foto/baris', Object.keys(drive).length === jumlahFileAwal && sheets.absensi.getLastRow() === 1, sheets.absensi.getLastRow());
r = post({ action: 'status', token: tSiti });
cek('lokasi toko dikirim ke aplikasi', r.pengaturan.lokasiToko.radius === 150 && r.pengaturan.lokasiToko.akurasiMaks === 100 && r.pengaturan.lokasiToko.lat === -5.1477, r.pengaturan.lokasiToko);

r = post({ action: 'checkin', token: tBudi, lat: -5.1478, lng: 119.4328, foto: FOTO, ...LOK });
cek('checkin budi sesuai', r.ok && r.statusLokasi === 'sesuai', r);
{ const h = sheets.absensi.data[0]; cek('akurasi tercatat', sheets.absensi.data[1][h.indexOf('akurasi_meter')] === 12, sheets.absensi.data[1]); }
r = post({ action: 'checkin', token: tSiti, lat: -5.1470, lng: 119.4320, foto: FOTO, ...LOK });
cek('checkin siti sesuai', r.ok && r.statusLokasi === 'sesuai', r);
r = post({ action: 'checkin', token: tBudi, lat: -5.1478, lng: 119.4328, foto: FOTO, ...LOK });
cek('checkin dobel tidak menambah baris', sheets.absensi.getLastRow() === 3, sheets.absensi.getLastRow());
r = post({ action: 'checkin', token: tOwner, lat: 1, lng: 1, foto: FOTO });
cek('owner tidak bisa checkin', /bukan untuk/.test(r.error), r);

r = post({ action: 'catatCuci', token: tBudi, plat: ' dd  1234 ab', jenis: 'full', foto: FOTO });
cek('cuci 1', r.nomor_antrian === 1 && r.plat_nomor === 'DD 1234 AB' && r.harga === 50000, r);
r = post({ action: 'catatCuci', token: tSiti, plat: 'B 1 C', jenis: 'custom', hargaCustom: 120000, foto: FOTO });
cek('cuci 2 custom', r.nomor_antrian === 2 && r.harga === 120000, r);
r = post({ action: 'catatCuci', token: tSiti, plat: 'B 1 C', jenis: 'custom', hargaCustom: 0, foto: FOTO });
cek('custom 0 ditolak', !!r.error, r);
r = post({ action: 'catatCuci', token: tSiti, plat: 'B 2 C', jenis: 'gratis', hargaCustom: 99999, foto: FOTO });
{
  const h = sheets.transaksi_cuci.data[0]; const row = sheets.transaksi_cuci.data[sheets.transaksi_cuci.getLastRow() - 1];
  const v = (k) => row[h.indexOf(k)];
  cek('cuci gratis', r.nomor_antrian === 3 && r.harga === 0 && r.jenis_layanan === 'gratis' && v('bagian_pegawai') === 0 && v('bagian_kas') === 0, { r, row });
}
r = post({ action: 'catatCuci', token: tSiti, plat: 'B 1 C', jenis: 'full', foto: '' });
cek('tanpa foto ditolak', /Foto mobil/.test(r.error), r);
r = post({ action: 'catatBelanja', token: tBudi, kategori: 'Kopi & konsumsi', nominal: 25000, keterangan: 'kopi sachet', foto: FOTO });
cek('belanja', r.ok, r);
r = post({ action: 'catatBelanja', token: tBudi, kategori: 'Ngawur', nominal: 25000, keterangan: 'x y', foto: FOTO });
cek('kategori salah ditolak', !!r.error, r);

r = post({ action: 'dashboard', token: tBudi });
cek('dashboard', r.transaksi.length === 3 && r.belanja.length === 1 && r.absensi.length === 2 && r.saya === 'budi', r);
cek('dashboard urut terbaru dulu', r.transaksi[0].nomor_antrian >= r.transaksi[1].nomor_antrian, r.transaksi);
r = post({ action: 'admin', token: tBudi });
cek('pegawai tidak bisa admin', !!r.error, r);
r = post({ action: 'admin', token: tOwner });
cek('admin', r.transaksi.length === 3 && r.pegawai.length === 2 && r.saldoKas === 170000 * 0.2 - 25000, r);
cek('admin foto url drive', /drive\.google\.com\/file\/d\//.test(r.transaksi[0].foto_url), r.transaksi[0]);
const idFoto = (url) => /\/d\/([\w-]+)/.exec(url)[1];
cek('foto tidak dibagikan ke publik', Object.values(drive).filter((f) => f.akses).every((f) => f.akses === 'PRIVATE'));
const idTrx = r.transaksi.map((t) => idFoto(t.foto_url));
let rf = post({ action: 'foto', token: tOwner, ids: idTrx });
cek('owner ambil gambar mini', idTrx.every((id) => /^data:image\/png;base64,/.test(rf.foto[id])), rf);
rf = post({ action: 'foto', token: tOwner, ids: [idTrx[0]], ukuran: 'besar' });
cek('owner ambil foto besar', rf.foto[idTrx[0]] === FOTO, rf);
rf = post({ action: 'foto', token: tOwner, ids: idTrx, ukuran: 'besar' });
cek('foto besar hanya satu per permintaan', !!rf.error, rf);
rf = post({ action: 'foto', token: tBudi, ids: idTrx });
cek('pegawai tidak bisa ambil foto', !!rf.error && !rf.foto, rf);
const luar = G.__drive.createFolder('Pribadi').createFile({ bytes: [9], getBytes: () => [9], getContentType: () => 'text/plain' }).getId();
rf = post({ action: 'foto', token: tOwner, ids: [luar] });
cek('file di luar folder foto tidak bisa dibaca', !rf.foto[luar], rf);

// pajak: hanya ditampilkan, dihitung dari omzet kotor
const bulanIni = r.hariIni.slice(0, 7);
const setCfg = (k, v) => (cfgRows.find((x) => x[0] === k)[1] = v);
let rp = post({ action: 'pajak', token: tOwner, bulan: bulanIni });
cek('pajak di bawah batas bebas = 0', rp.omzet === 170000 && rp.pph === 0 && rp.kodeSetor === '411128-420' && rp.bulanan.length === Number(bulanIni.slice(5)) && rp.rujukan.length === 3, rp);
setCfg('pajak_bebas_omzet', '100000');
setCfg('omzet_luar_aplikasi', `${bulanIni}=50.000, 1999-01=999`);
rp = post({ action: 'pajak', token: tOwner, bulan: bulanIni });
cek('pajak di atas batas bebas', rp.omzet === 220000 && rp.kumulatif === 220000 && rp.pph === 600 && rp.harian.length === 1 && rp.harian[0].mobil === 3, rp);
const [th, bl] = bulanIni.split('-').map(Number);
{
  const lima15 = bl === 12 ? `${th + 1}-01-15` : `${th}-${String(bl + 1).padStart(2, '0')}-15`;
  cek('jatuh tempo tanggal 15 bulan berikutnya (atau Senin sesudahnya)', rp.jatuhTempo.slice(0, 8) === lima15.slice(0, 8) && ['15', '16', '17'].includes(rp.jatuhTempo.slice(8)) && new Date(rp.jatuhTempo + 'T00:00:00Z').getUTCDay() % 6 !== 0, rp.jatuhTempo);
}
rp = post({ action: 'pajak', token: tOwner, bulan: 'ngawur' });
cek('bulan tidak valid = bulan ini', rp.bulan === bulanIni, rp.bulan);
rp = post({ action: 'pajak', token: tBudi });
cek('pegawai tidak bisa lihat pajak', !!rp.error && rp.pph === undefined, rp);
setCfg('pajak_nama', 'Pemilik <Toko>');
let pdf = post({ action: 'pajakPdf', token: tOwner, bulan: bulanIni });
const isiPdf = Buffer.from(pdf.pdf || '', 'base64').toString('utf8');
cek('pdf pajak', /^%PDF /.test(isiPdf) && isiPdf.includes('Rp600') && isiPdf.includes('411128-420') && isiPdf.includes('Nomor 20 Tahun 2026') && isiPdf.includes('Pemilik &lt;Toko&gt;'), pdf.nama);
pdf = post({ action: 'pajakPdf', token: tOwner, bulan: bulanIni });
const arsip = Object.values(drive).filter((f) => f.blob && f.blob.getName && f.blob.getName() === pdf.nama);
cek('arsip pdf di Drive diganti, tidak menumpuk', arsip.length === 2 && arsip.filter((f) => !f.trashed).length === 1, arsip.length);
setCfg('pajak_bebas_omzet', '');
rp = post({ action: 'pajak', token: tOwner, bulan: bulanIni });
cek('batas bebas pajak kosong tidak dianggap 0', /pajak_bebas_omzet/.test(rp.error) && rp.pph === undefined, rp);
setCfg('pajak_bebas_omzet', '100000');
setCfg('omzet_luar_aplikasi', `${bulanIni} = Rp 50.000; 2026-13=5\n${bulanIni}=salah`);
rp = post({ action: 'pajak', token: tOwner, bulan: bulanIni });
cek('omzet luar: "Rp" & titik koma terbaca, isian salah dilaporkan', rp.omzet === 220000 && rp.omzetLuarGagal.length === 2, rp.omzetLuarGagal);
setCfg('pajak_bebas_omzet', '500000000'); setCfg('omzet_luar_aplikasi', '');
cek('jatuh tempo pajak Sabtu/Minggu bergeser ke Senin',
  G.hariKerja_('2026-08-15') === '2026-08-17' && G.hariKerja_('2026-02-15') === '2026-02-16' && G.hariKerja_('2026-01-15') === '2026-01-15', null);

r = post({ action: 'pulang', token: tBudi });
r = post({ action: 'status', token: tBudi });
cek('pulang', r.sudahPulang === true, r);
r = post({ action: 'catatCuci', token: tBudi, plat: 'DD 1 A', jenis: 'full', foto: FOTO });
cek('cuci setelah pulang ditolak', /sudah tercatat pulang/.test(r.error), r);

// kirim ulang dengan idKirim yang sama tidak tercatat dua kali
const jumlahFile = () => Object.keys(drive).length;
const barisTrx = () => sheets.transaksi_cuci.getLastRow();
let r1 = post({ action: 'catatCuci', token: tSiti, idKirim: 'kirim-cuci-0001', plat: 'DH 7 X', jenis: 'luar_saja', foto: FOTO });
const nFile = jumlahFile(); const nBaris = barisTrx();
let r2 = post({ action: 'catatCuci', token: tSiti, idKirim: 'kirim-cuci-0001', plat: 'DH 7 X', jenis: 'luar_saja', foto: FOTO });
cek('cuci kirim ulang tidak dobel', r1.nomor_antrian === 4 && r2.nomor_antrian === 4 && barisTrx() === nBaris && jumlahFile() === nFile, { r1, r2 });
r1 = post({ action: 'catatBelanja', token: tSiti, idKirim: 'kirim-belanja-01', kategori: 'Lainnya', nominal: 1000, keterangan: 'lap', foto: FOTO });
const nBelanja = sheets.pengeluaran.getLastRow();
r2 = post({ action: 'catatBelanja', token: tSiti, idKirim: 'kirim-belanja-01', kategori: 'Lainnya', nominal: 1000, keterangan: 'lap', foto: FOTO });
cek('belanja kirim ulang tidak dobel', r1.ok && r2.ok && sheets.pengeluaran.getLastRow() === nBelanja, { r1, r2 });

// batas nominal
r = post({ action: 'catatCuci', token: tSiti, plat: 'DH 8 X', jenis: 'custom', hargaCustom: 500001, foto: FOTO });
cek('harga khusus di atas batas ditolak', /paling besar Rp500\.000/.test(r.error), r);
r = post({ action: 'catatBelanja', token: tSiti, kategori: 'Lainnya', nominal: 2000001, keterangan: 'mesin', foto: FOTO });
cek('belanja di atas batas ditolak', /paling besar Rp2\.000\.000/.test(r.error), r);
r = post({ action: 'status', token: tSiti });
cek('persentase bagi hasil dikirim ke aplikasi', r.pengaturan.bagi && r.pengaturan.bagi.pegawai === 0.4 && r.pengaturan.bagi.kas === 0.2, r.pengaturan.bagi);
cek('batas dikirim ke aplikasi', r.pengaturan.hargaCustomMaks === 500000 && r.pengaturan.belanjaMaks === 2000000, r.pengaturan);

// pembulatan: bagian bulat dan jumlahnya pas
r = post({ action: 'catatCuci', token: tSiti, plat: 'DH 9 X', jenis: 'custom', hargaCustom: 12345.4, foto: FOTO });
{
  const h = sheets.transaksi_cuci.data[0]; const row = sheets.transaksi_cuci.data[sheets.transaksi_cuci.getLastRow() - 1];
  const v = (k) => row[h.indexOf(k)];
  cek('pembulatan bagi hasil', v('harga') === 12345 && v('bagian_pegawai') === 4938 && v('bagian_owner') === 4938 && v('bagian_kas') === 2469, row);
}

// nomor antrian tetap naik walau ada baris yang dihapus
sheets.transaksi_cuci.data[2] = sheets.transaksi_cuci.data[2].map(() => '');
r = post({ action: 'catatCuci', token: tSiti, plat: 'DH 10 X', jenis: 'full', foto: FOTO });
cek('nomor antrian = terbesar + 1', r.nomor_antrian === 6, r);

// ===== antrian cuci =====
{
  const h = () => sheets.transaksi_cuci.data[0];
  const nilai = (nomor, k) => { const row = sheets.transaksi_cuci.data.find((x, i) => i > 0 && x[h().indexOf('nomor_antrian')] === nomor && x[h().indexOf('tanggal')]); return row && row[h().indexOf(k)]; };
  // baris lama (sebelum fitur antrian) tidak ikut antrian
  ['status_cuci', 'tempat', 'waktu_mulai'].forEach((k) => sheets.transaksi_cuci.data.slice(1).forEach((row) => { row[h().indexOf(k)] = ''; }));
  let a = post({ action: 'antrian', token: tSiti }).antrian;
  cek('antrian kosong: baris lama tidak ikut', a && a.tempat.length === 2 && a.tempat.every((t) => !t.mobil) && a.antri.length === 0 && a.menitCuci === 20, a);
  const catat = (plat, warna) => post({ action: 'catatCuci', token: tSiti, plat, jenis: 'full', warna, foto: FOTO });
  const m1 = catat('DH 21 A', 'merah'), m2 = catat('DH 22 A', 'hitam'), m3 = catat('DH 23 A', 'ungu'), m4 = catat('DH 24 A', 'biru');
  cek('mobil pertama langsung ke tempat 1 & 2', m1.status_cuci === 'dicuci' && m1.tempat === 1 && m2.tempat === 2 && m1.warna === 'merah', { m1, m2 });
  cek('mobil ke-3 antri, warna tak dikenal dikosongkan', m3.status_cuci === 'antri' && m3.tempat === 0 && m3.warna === '', m3);
  a = post({ action: 'antrian', token: tSiti }).antrian;
  cek('estimasi tunggu antrian', a.antri.length === 2 && a.antri[0].tungguMenit === 20 && a.antri[1].tungguMenit === 20 && a.antri[0].plat === 'DH 23 A', a.antri);
  // publik: tanpa plat & id, lewat doGet
  const pub = JSON.parse(G.doGet({ parameter: { p: 'data' } }).isi);
  cek('data publik tanpa plat', pub.tempat[0].mobil.nomor === m1.nomor_antrian && !JSON.stringify(pub).includes('DH 2') && !('id' in pub.antri[0]), pub);
  const hal = G.doGet({ parameter: { p: 'antrian' } });
  cek('halaman pelanggan', /Ketuk nomor antrian Anda/.test(hal.html) && hal.html.includes('UJI/exec') && !hal.html.includes('__CFG__'), hal.html && hal.html.slice(0, 80));
  cek('halaman tv', /"mode":"tv"/.test(G.doGet({ parameter: { p: 'tv' } }).html));
  // selesai: mobil antri berikutnya masuk ke tempat yang kosong
  const id1 = a.tempat[0].mobil.id;
  let r = post({ action: 'selesaiCuci', token: tSiti, id: a.antri[0].id });
  cek('mobil antri belum bisa selesai', /belum mulai/.test(r.error), r);
  r = post({ action: 'selesaiCuci', token: tSiti, id: id1 });
  cek('selesai: berikutnya masuk tempat 1', r.antrian.tempat[0].mobil.nomor === m3.nomor_antrian && r.antrian.siap.length === 1 && r.antrian.siap[0].nomor === m1.nomor_antrian && r.antrian.antri.length === 1, r.antrian);
  cek('selesai tercatat di Sheets', nilai(m1.nomor_antrian, 'status_cuci') === 'selesai' && !!nilai(m1.nomor_antrian, 'waktu_selesai') && nilai(m1.nomor_antrian, 'selesai_oleh') === 'Siti' && nilai(m3.nomor_antrian, 'tempat') === 1, sheets.transaksi_cuci.data.slice(-4));
  const r2 = post({ action: 'selesaiCuci', token: tOwner, id: id1 });
  cek('selesai ditekan dua kali (oleh owner) aman', !r2.error && r2.antrian.siap.length === 1, r2);
  const pub2 = JSON.parse(G.doGet({ parameter: { p: 'data' } }).isi);
  cek('cache publik dihapus setelah selesai', pub2.siap.length === 1, pub2);
  r = post({ action: 'dashboard', token: tSiti });
  cek('dashboard membawa antrian', r.antrian && r.antrian.tempat.length === 2 && r.transaksi.some((t) => t.warna === 'merah' && t.status_cuci === 'selesai'), r.antrian);
  // jumlah tempat bisa diubah owner
  sheets.config.data.push(['jumlah_tempat', '1', '']);
  {
    // mobil di tempat 2 hampir selesai, tapi tempat 2 sudah tidak dipakai: mobil antri menunggu tempat 1
    const row = sheets.transaksi_cuci.data.find((x, i) => i > 0 && x[h().indexOf('nomor_antrian')] === m2.nomor_antrian && x[h().indexOf('tanggal')]);
    row[h().indexOf('waktu_mulai')] = new Date(Date.now() - 19 * 60000);
  }
  a = post({ action: 'antrian', token: tSiti }).antrian;
  cek('tempat dikurangi: mobil di tempat 2 tetap tampil', a.tempat.length === 2 && !!a.tempat[1].mobil && a.antri.length === 1, a.tempat);
  cek('tempat dikurangi: perkiraan tunggu memakai tempat 1 saja', a.antri[0].tungguMenit === 20, a.antri);
  sheets.config.data.pop();
  sheets.config.data.push(['jumlah_tempat', '3', '']);
  a = post({ action: 'antrian', token: tSiti }).antrian;
  cek('jumlah tempat dinaikkan: mobil antri langsung masuk tempat 3', a.tempat.length === 3 && a.tempat[2].mobil && a.tempat[2].mobil.nomor === m4.nomor_antrian && a.antri.length === 0, a);
  cek('jumlah tempat dinaikkan: tercatat di Sheets', nilai(m4.nomor_antrian, 'status_cuci') === 'dicuci' && nilai(m4.nomor_antrian, 'tempat') === 3);
  sheets.config.data.pop();
  // kolom baru ditambahkan otomatis di Sheets lama
  cek('kolom antrian ada', ['warna', 'status_cuci', 'tempat', 'waktu_mulai', 'waktu_selesai', 'selesai_oleh'].every((k) => h().includes(k)), h());
}

// ===== pulang otomatis pada jam_tutup =====
{
  const tgl = '2026-01-05';
  const hA = sheets.absensi.data[0], hT = sheets.transaksi_cuci.data[0];
  const absen = (u, masuk, keluar) => { const row = hA.map(() => ''); row[hA.indexOf('tanggal')] = tgl; row[hA.indexOf('username')] = u; row[hA.indexOf('nama')] = u; row[hA.indexOf('waktu_checkin')] = new Date(masuk); if (keluar) row[hA.indexOf('waktu_checkout')] = new Date(keluar); sheets.absensi.data.push(row); };
  const mobil = (jam) => { const row = hT.map(() => ''); row[hT.indexOf('id')] = 'otm-' + jam; row[hT.indexOf('tanggal')] = tgl; row[hT.indexOf('nomor_antrian')] = 1; row[hT.indexOf('plat_nomor')] = 'X'; row[hT.indexOf('harga')] = 50000; row[hT.indexOf('bagian_pegawai')] = 20000; row[hT.indexOf('waktu_masuk')] = new Date(jam); sheets.transaksi_cuci.data.push(row); };
  absen('budi', '2026-01-05T00:00:00Z', null);                        // 08:00 WITA, lupa pulang
  absen('siti', '2026-01-05T00:30:00Z', '2026-01-05T05:00:00Z');      // pulang sendiri 13:00
  mobil('2026-01-05T03:00:00Z');                                      // 11:00
  let r = post({ action: 'admin', token: tOwner, tanggal: tgl });
  const b = r.absensi.find((a) => a.username === 'budi'), si = r.absensi.find((a) => a.username === 'siti');
  cek('lupa pulang: dianggap pulang jam_tutup 17:00 WITA', b.pulang_otomatis === '2026-01-05T09:00:00.000Z' && b.waktu_checkout === null && si.pulang_otomatis === null, r.absensi);
  mobil('2026-01-05T09:30:00Z');                                      // 17:30, lembur
  r = post({ action: 'admin', token: tOwner, tanggal: tgl });
  cek('ada mobil sesudah jam tutup: pulang 1 menit setelah mobil terakhir', r.absensi.find((a) => a.username === 'budi').pulang_otomatis === '2026-01-05T09:31:00.000Z', r.absensi);
  // gaji bulanan: 11:00 dibagi budi & siti (10.000 + 10.000), 12:00 Rp14.000 dibagi dua (7.000 + 7.000), 17:30 hanya budi (20.000)
  mobil('2026-01-05T04:00:00Z');
  sheets.transaksi_cuci.data[sheets.transaksi_cuci.getLastRow() - 1][hT.indexOf('bagian_pegawai')] = 14000;
  const g = post({ action: 'gaji', token: tOwner, bulan: '2026-01' });
  const gb = (g.pegawai || []).find((p) => p.username === 'budi'), gs = (g.pegawai || []).find((p) => p.username === 'siti');
  cek('gaji bulanan: upah dijumlah lalu dibulatkan ke atas ke kelipatan Rp5.000',
    gb && gb.upah === 37000 && gb.gaji === 40000 && gb.hari === 1 && gs.upah === 17000 && gs.gaji === 20000 && g.totalGaji === 60000 && g.kelipatan === 5000 && g.tidakTerbagi === 0 && g.berjalan === false, g);
  cek('gaji: selalu dibulatkan ke atas', G.bulatkanGaji_(35000) === 35000 && G.bulatkanGaji_(35001) === 40000 && G.bulatkanGaji_(37500) === 40000 && G.bulatkanGaji_(1) === 5000 && G.bulatkanGaji_(0) === 0 && G.bulatkanGaji_((20000 / 3) * 3 + 1e-9) === 20000, null);
  cek('gaji: pegawai tidak bisa lihat', !!post({ action: 'gaji', token: tBudi, bulan: '2026-01' }).error);
  // baris absensi dobel (mis. ditambah manual di Sheets) tidak menggandakan upah
  absen('siti', '2026-01-05T00:30:00Z', '2026-01-05T05:00:00Z');
  const g2 = post({ action: 'gaji', token: tOwner, bulan: '2026-01' });
  const gs2 = g2.pegawai.find((p) => p.username === 'siti');
  cek('absensi dobel: upah & hari hadir tidak dobel', gs2.upah === 17000 && gs2.hari === 1 && g2.tidakTerbagi === 0, g2);
  sheets.absensi.data.splice(-1, 1);
  sheets.transaksi_cuci.data.splice(-1, 1);
  cfgRows.push(['jam_tutup', 'Sat Dec 30 1899 18:15:00 GMT+0800', '']);
  r = post({ action: 'admin', token: tOwner, tanggal: tgl });
  cek('jam_tutup berupa nilai jam dari Sheets terbaca', r.absensi.find((a) => a.username === 'budi').pulang_otomatis === '2026-01-05T10:15:00.000Z', r.absensi);
  cfgRows[cfgRows.length - 1][1] = '';
  r = post({ action: 'admin', token: tOwner, tanggal: tgl });
  cek('jam_tutup kosong: fitur mati', r.absensi.find((a) => a.username === 'budi').pulang_otomatis === null, r.absensi);
  cfgRows.pop();
  r = post({ action: 'status', token: tOwner });
  cek('jam tutup dikirim ke aplikasi', r.pengaturan.jamTutup === '17:00', r.pengaturan.jamTutup);
  r = post({ action: 'dashboard', token: tBudi });
  cek('dashboard tetap jalan dan membawa pulang_otomatis', !r.error && r.absensi.every((a) => 'pulang_otomatis' in a), r.error);
  // buang baris uji supaya uji berikutnya tidak terpengaruh
  sheets.transaksi_cuci.data.splice(-2, 2); sheets.absensi.data.splice(-2, 2);
}

// error tak terduga tidak dikirim apa adanya ke aplikasi
const asli = sheets.config.getRange;
sheets.config.getRange = () => { throw new Error('rahasia internal'); };
r = post({ action: 'status', token: tSiti });
sheets.config.getRange = asli;
cek('error internal disamarkan', /Terjadi kesalahan di server/.test(r.error) && !/rahasia/.test(r.error), r);

// angka config gaya Indonesia
{
  const atur = (k, v) => { const row = cfgRows.find((x) => x[0] === k); const lama = row[1]; row[1] = v; return () => { row[1] = lama; }; };
  const balik = [atur('harga_full', 'Rp 60.000'), atur('belanja_maks', '2.000.000'), atur('lokasi_lat', '-5,1477'), atur('pajak_tarif_persen', '0,5')];
  const cfg = G.config_();
  cek('config: rupiah bertitik & desimal koma dibaca benar', cfg.harga_full === '60000' && cfg.belanja_maks === '2000000' && cfg.lokasi_lat === '-5.1477' && cfg.pajak_tarif_persen === '0.5', cfg);
  balik.forEach((f) => f());
  const b3 = [atur('harga_full', 'Rp50.000,00'), atur('harga_bus', '75000,00')];
  const c3 = G.config_();
  cek('config: rupiah dengan sen ",00" dibaca benar', c3.harga_full === '50000' && c3.harga_bus === '75000', c3);
  b3.forEach((f) => f());
  const b2 = [atur('lokasi_lat', '-5.1477, 119.4327'), atur('lokasi_lng', '')];
  const c2 = G.config_();
  cek('config: koordinat ditempel utuh di lokasi_lat dipecah', c2.lokasi_lat === '-5.1477' && c2.lokasi_lng === '119.4327', c2);
  b2.forEach((f) => f());
  cek('config: angka biasa tidak berubah', G.config_().harga_full === '50000' && G.config_().lokasi_lng === '119.4327');
}

// nama aksi bawaan objek bukan aksi
r = post({ action: 'constructor', token: tBudi });
cek('aksi "constructor" ditolak', /Aksi tidak dikenal/.test(r.error), r);
r = post({ action: 'toString' });
cek('aksi "toString" ditolak', /Aksi tidak dikenal/.test(r.error), r);

// menu owner: peran/status yang diketik dengan huruf besar tetap terbaca
{
  const row = sheets.pegawai.data.find((x) => x[0] === 'budi');
  const lama = [row[3], row[4]];
  row[3] = 'Pegawai'; row[4] = 'Aktif ';
  const a = post({ action: 'admin', token: tOwner });
  cek('admin: pegawai "Aktif"/"Pegawai" tetap tampil', a.pegawai && a.pegawai.some((p) => p.username === 'budi'), a.pegawai);
  row[3] = lama[0]; row[4] = lama[1];
}

// versi minimal
cfgRows.find((r) => r[0] === 'versi_minimal')[1] = '3';
cfgRows.find((r) => r[0] === 'link_apk')[1] = 'https://drive/x';
r = post({ action: 'status', token: tBudi });
cek('paksa update', r.perluUpdate && r.linkApk === 'https://drive/x', r);
cfgRows.find((r) => r[0] === 'versi_minimal')[1] = '1';

// nonaktifkan pegawai -> sesi ditolak
sheets.pegawai.data.find((x) => x[0] === 'siti')[4] = 'nonaktif';
r = post({ action: 'dashboard', token: tSiti });
cek('pegawai nonaktif keluar', r.keluar === true, r);
r = post({ action: 'login', username: 'siti', pin: '0123' });
cek('login akun nonaktif', r.error === 'Akun tidak aktif. Hubungi owner.', r);

// pembatasan login
for (let i = 0; i < 5; i++) post({ action: 'login', username: 'owner', pin: '9' });
r = post({ action: 'login', username: 'owner', pin: '1234' });
cek('kunci setelah 5x salah', /Terlalu banyak/.test(r.error), r);

// tutup akses foto lama yang dulu dibagikan ke publik
Object.values(drive).filter((f) => f.akses).forEach((f) => f.setSharing('ANYONE_WITH_LINK'));
G.tutupAksesFotoLama();
cek('akses foto lama ditutup', Object.entries(drive).filter(([id, f]) => f.akses && id !== luar).every(([, f]) => f.akses === 'PRIVATE'));

// bersihkan foto: buat semua tanggal jadi tua, kecuali satu baris tanpa tanggal
const kolomFoto = { absensi: 'foto_stok_kopi', transaksi_cuci: 'foto_url', pengeluaran: 'foto_struk' };
let adaFoto = 0;
Object.keys(kolomFoto).forEach((n) => {
  const h = sheets[n].data[0]; const k = h.indexOf('tanggal'); const kf = h.indexOf(kolomFoto[n]);
  sheets[n].data.slice(1).forEach((row) => { if (row[kf]) { row[k] = '2020-01-01'; adaFoto++; } });
});
const hT = sheets.transaksi_cuci.data[0];
const tanpaTgl = sheets.transaksi_cuci.data[sheets.transaksi_cuci.getLastRow() - 1];
tanpaTgl[hT.indexOf('tanggal')] = '';
const sebelumBuang = Object.values(drive).filter((f) => f.trashed).length;
G.bersihkanFoto();
const sisa = sheets.transaksi_cuci.data.slice(1).map((row) => row[hT.indexOf('foto_url')]).filter(Boolean);
const terbuang = Object.values(drive).filter((f) => f.trashed).length - sebelumBuang;
cek('foto lama dihapus, baris tanpa tanggal dibiarkan', sisa.length === 1 && sisa[0] === tanpaTgl[hT.indexOf('foto_url')] && terbuang === adaFoto - 1, { sisa, terbuang, adaFoto });

// analisis: waktu tunggu, lama cuci, peta ramai
const geser = (t, n) => { const d = new Date(t + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const wita = (t, jm) => new Date(`${t}T${jm}:00+08:00`);
const HARI_INI = post({ action: 'admin', token: tOwner }).hariIni;
const D1 = geser(HARI_INI, -10); // hari hujan, 3 mobil jam 09
const D2 = geser(HARI_INI, -2); // hari kering setelah malam hujan, 1 bus jam 14
{
  const baris = [
    { tanggal: D1, jenis_layanan: 'full', waktu_masuk: wita(D1, '09:00'), waktu_mulai: wita(D1, '09:00'), waktu_selesai: wita(D1, '09:20') },
    { tanggal: D1, jenis_layanan: 'full', waktu_masuk: wita(D1, '09:10'), waktu_mulai: wita(D1, '09:20'), waktu_selesai: wita(D1, '09:50') },
    { tanggal: D1, jenis_layanan: 'full', waktu_masuk: wita(D1, '09:30'), waktu_mulai: wita(D1, '10:10'), waktu_selesai: wita(D1, '10:35') },
    { tanggal: D1, jenis_layanan: 'luar_saja', waktu_masuk: wita(D1, '09:40'), waktu_mulai: wita(D1, '09:41'), waktu_selesai: wita(D1, '18:00') }, // Selesai lupa ditekan
    { tanggal: D2, jenis_layanan: 'bus', waktu_masuk: wita(D2, '14:05'), waktu_mulai: wita(D2, '14:10'), waktu_selesai: wita(D2, '15:10') },
    { tanggal: D2, jenis_layanan: 'full', waktu_masuk: '', waktu_mulai: '', waktu_selesai: '' }, // data lama tanpa jam
  ];
  const a = ctx.hitungAnalisis_(baris, geser(HARI_INI, -27), HARI_INI, 28);
  const hari1 = (new Date(D1 + 'T00:00:00Z').getUTCDay() + 6) % 7;
  const b1 = a.peta.baris[hari1];
  cek('peta: jam dari data, rata per hari buka', a.peta.jam.join() === '9,10,11,12,13,14' && b1.jam[0] === 4 && b1.hariBuka === 1 && b1.rataMobil === 4, a.peta);
  cek('peta: paling ramai', a.peta.palingRamai.hari === b1.hari && a.peta.palingRamai.jam === 9, a.peta.palingRamai);
  cek('tunggu: median, lama > 30 menit, per jam', a.tunggu.jumlah === 5 && a.tunggu.median === 5 && a.tunggu.persenLama === 20 && a.tunggu.perJam.find((x) => x.jam === 9).jumlah === 4, a.tunggu);
  const full = a.cuci.perJenis.find((x) => x.jenis === 'full');
  cek('lama cuci per jenis, lupa Selesai dibuang', full.jumlah === 3 && full.median === 25 && !a.cuci.perJenis.some((x) => x.jenis === 'luar_saja') && a.cuci.perJenis.find((x) => x.jenis === 'bus').median === 60, a.cuci);
  cek('jumlah mobil termasuk data tanpa jam', a.jumlahMobil === 6, a.jumlahMobil);

  // baris sungguhan di Sheets (tidak berurutan tanggal) ikut terbaca
  const hT = sheets.transaksi_cuci.data[0];
  baris.slice(0, 5).forEach((b, i) => {
    const row = hT.map(() => '');
    Object.assign(row, { [hT.indexOf('id')]: 'uji-analisis-' + i, [hT.indexOf('tanggal')]: b.tanggal, [hT.indexOf('jenis_layanan')]: b.jenis_layanan, [hT.indexOf('harga')]: 0,
      [hT.indexOf('waktu_masuk')]: b.waktu_masuk, [hT.indexOf('waktu_mulai')]: b.waktu_mulai, [hT.indexOf('waktu_selesai')]: b.waktu_selesai, [hT.indexOf('status_cuci')]: 'selesai' });
    sheets.transaksi_cuci.data.push(row);
  });
  const ra = post({ action: 'analisis', token: tOwner, hari: 28 });
  cek('aksi analisis', ra.hari === 28 && ra.awal === geser(HARI_INI, -27) && ra.peta.baris[hari1].jam[ra.peta.jam.indexOf(9)] === 4 && ra.cuci.perJenis.some((x) => x.jenis === 'bus'), ra);
  cek('periode tidak dikenal = 28 hari', post({ action: 'analisis', token: tOwner, hari: 5 }).hari === 28);
  cek('pegawai tidak bisa lihat analisis', !!post({ action: 'analisis', token: tBudi }).error);
  cek('analisis tanpa tab cuaca tetap jalan', ra.cuaca && ra.cuaca.hariDenganCuaca === 0, ra.cuaca);
}

// cuaca otomatis
{
  const HUJAN = { [D1 + ' 10']: 8, [geser(D2, -1) + ' 20']: 6 };
  let kosongKemarin = false;
  let tolak = false;
  const jamHari = (t) => Array.from({ length: 24 }, (_, h) => ({
    t: `${t}T${String(h).padStart(2, '0')}:00`,
    p: kosongKemarin && t === geser(HARI_INI, -1) ? null : (HUJAN[`${t} ${String(h).padStart(2, '0')}`] || 0),
  }));
  aturFetch((url) => {
    if (tolak) return { kode: 429, isi: { error: true, reason: 'Daily API request limit exceeded.' } };
    const q = new URL(url).searchParams;
    let awal; let akhir;
    if (url.startsWith('https://archive-api.open-meteo.com/')) { awal = q.get('start_date'); akhir = q.get('end_date'); }
    else { awal = geser(HARI_INI, -Number(q.get('past_days'))); akhir = geser(HARI_INI, Number(q.get('forecast_days')) - 1); }
    if (q.get('timezone') !== 'Asia/Makassar' || q.get('latitude') !== '-5.1477') return { kode: 400, isi: { error: true, reason: 'parameter' } };
    const jam = [];
    for (let t = awal; t <= akhir; t = geser(t, 1)) jam.push(...jamHari(t));
    return { kode: 200, isi: { hourly: { time: jam.map((x) => x.t), precipitation: jam.map((x) => x.p), temperature_2m: jam.map(() => 29), weather_code: jam.map((x) => (x.p ? 63 : 2)) } } };
  });
  const hapusCachePrakiraan = () => Object.keys(cache).filter((k) => k.startsWith('cuaca_prakiraan')).forEach((k) => delete cache[k]);
  const barisCuaca = () => (sheets.cuaca ? sheets.cuaca.getLastRow() - 1 : 0);

  // baris foto lama (tanggal 2020) dari uji sebelumnya tidak dipakai di sini
  const kTgl = sheets.transaksi_cuci.data[0].indexOf('tanggal');
  sheets.transaksi_cuci.data = sheets.transaksi_cuci.data.filter((row, i) => i === 0 || row[kTgl] !== '2020-01-01');
  fetchDipanggil.length = 0;
  setCfg('lokasi_lat', '');
  G.ambilCuaca();
  cek('cuaca: tanpa lokasi toko tidak mengambil apa pun', fetchDipanggil.length === 0 && barisCuaca() === 0, fetchDipanggil);
  setCfg('lokasi_lat', '-5.1477');

  tolak = true;
  G.ambilCuaca();
  cek('cuaca: layanan menolak, tidak ada yang dicatat dan tidak error', barisCuaca() === 0 && fetchDipanggil.length === 2, fetchDipanggil.length);
  tolak = false;

  kosongKemarin = true;
  fetchDipanggil.length = 0;
  G.ambilCuaca();
  const arsip = fetchDipanggil.find((u) => u.includes('archive-api'));
  cek('cuaca: data lama dari arsip mulai transaksi pertama', arsip && arsip.includes('start_date=' + D1) && arsip.includes('end_date=' + geser(HARI_INI, -8)), fetchDipanggil);
  cek('cuaca: hari yang belum lengkap tidak dicatat', barisCuaca() === 9 * 24, barisCuaca());
  kosongKemarin = false;
  fetchDipanggil.length = 0;
  G.ambilCuaca();
  cek('cuaca: hari yang terlewat diisi besoknya, tanpa dobel', barisCuaca() === 10 * 24 && fetchDipanggil.length === 1 && !fetchDipanggil[0].includes('archive-api'), { n: barisCuaca(), fetchDipanggil });
  fetchDipanggil.length = 0;
  G.ambilCuaca();
  cek('cuaca: sudah lengkap, tidak mengambil lagi', fetchDipanggil.length === 0 && barisCuaca() === 240);
  const hC = sheets.cuaca.data[0];
  cek('cuaca: kolom tab', hC.join() === 'tanggal,jam,hujan_mm,suhu_c,kode_cuaca', hC);

  const c1 = post({ action: 'admin', token: tOwner, tanggal: D1 });
  cek('admin: cuaca tanggal lama dari tab', c1.cuaca && c1.cuaca.sumber === 'tercatat' && c1.cuaca.kelompok === 'hujan' && c1.cuaca.hujanBuka === 8 && c1.cuaca.jamDeras === 10 && c1.cuaca.perJam.length === 24 && c1.cuacaBesok === null, c1.cuaca);
  const c4 = post({ action: 'admin', token: tOwner, tanggal: geser(D2, -1) });
  cek('admin: hujan malam tidak dihitung saat buka', c4.cuaca.kelompok === 'kering' && c4.cuaca.hujanTotal === 6 && c4.cuaca.hujanBuka === 0, c4.cuaca);
  hapusCachePrakiraan();
  fetchDipanggil.length = 0;
  const c0 = post({ action: 'admin', token: tOwner });
  post({ action: 'admin', token: tOwner });
  cek('admin: hari ini & besok dari prakiraan, disimpan di cache', c0.cuaca.sumber === 'prakiraan' && c0.cuacaBesok.sumber === 'prakiraan' && c0.cuacaBesok.suhuMaks === 29 && fetchDipanggil.length === 1, { c: c0.cuaca, f: fetchDipanggil });
  hapusCachePrakiraan();
  tolak = true;
  const cGagal = post({ action: 'admin', token: tOwner });
  cek('admin: prakiraan gagal tidak membuat layar gagal', !cGagal.error && cGagal.cuaca === null && cGagal.cuacaBesok === null, cGagal.error);
  tolak = false;
  hapusCachePrakiraan();

  const ra = post({ action: 'analisis', token: tOwner, hari: 28 });
  cek('analisis: mobil per hari menurut hujan', ra.cuaca.hujan.hari === 1 && ra.cuaca.hujan.rataMobil === 4 && ra.cuaca.kering.hari === 1 && ra.cuaca.kering.rataMobil === 1 && ra.cuaca.hariTanpaCuaca === 0, ra.cuaca);
  cek('analisis: hari kering setelah hujan', ra.cuaca.keringSetelahHujan.hari === 1 && ra.cuaca.keringSetelahHujan.rataMobil === 1, ra.cuaca.keringSetelahHujan);
  // bersihkan baris uji supaya bagian berikut tidak terpengaruh
  sheets.transaksi_cuci.data = sheets.transaksi_cuci.data.filter((row) => !String(row[0]).startsWith('uji-analisis-'));
}

// pindahkan data ujicoba sebelum dipakai sungguhan
{
  const n = (t) => sheets[t].getLastRow() - 1;
  const sebelum = { a: n('absensi'), t: n('transaksi_cuci'), p: n('pengeluaran'), peg: n('pegawai'), cfg: n('config') };
  G.pindahkanDataUjicoba();
  const ok1 = n('absensi') === 0 && n('transaksi_cuci') === 0 && n('pengeluaran') === 0 && n('pegawai') === sebelum.peg && n('config') === sebelum.cfg;
  const ok2 = n('arsip_ujicoba_absensi') === sebelum.a && n('arsip_ujicoba_transaksi_cuci') === sebelum.t && n('arsip_ujicoba_pengeluaran') === sebelum.p;
  cek('data ujicoba dipindah ke arsip, pegawai & config utuh', ok1 && ok2 && sheets.arsip_ujicoba_transaksi_cuci.data[0][0] === 'id', { sebelum });
  G.pindahkanDataUjicoba();
  cek('jalankan ulang aman', n('arsip_ujicoba_transaksi_cuci') === sebelum.t);
  const tOw = post({ action: 'login', username: 'budi', pin: '1234' }).token;
  const rb = post({ action: 'catatBelanja', token: tOw, kategori: 'Kopi & konsumsi', nominal: 25000, keterangan: 'kopi', foto: FOTO });
  cek('belanja sebelum check-in ditolak', /belum check-in/.test(rb.error) && n('pengeluaran') === 0, rb);
  const rr = post({ action: 'checkin', token: tOw, lat: -5.1478, lng: 119.4328, foto: FOTO, ...LOK });
  const rc = post({ action: 'catatCuci', token: tOw, plat: 'DH 1 BARU', jenis: 'full', foto: FOTO });
  cek('setelah dipindah: nomor antrian mulai dari 1', rr.ok && rc.nomor_antrian === 1 && rc.tempat === 1, { rr, rc });
}

console.log(gagal ? `\n${gagal} uji GAGAL` : '\nSemua uji lulus');
process.exit(gagal ? 1 : 0);
