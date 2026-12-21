import { Halaman, IkonMobil, LabelStatus, TombolBesar, TombolTeks } from '../komponen';
import { nomorDua } from '../lib/antrian';
import { labelJenis, rupiah } from '../lib/harga';
import type { HasilCuci, PropsLayar } from '../navigasi';

export default function Berhasil({ hasil, pindah }: PropsLayar & { hasil: HasilCuci }) {
  // Code.gs lama belum mengirim status antrian
  const adaAntrian = hasil.status_cuci !== undefined;
  return (
    <Halaman>
      <div className="flex flex-col items-center justify-center flex-grow gap-2" style={{ textAlign: 'center' }}>
        <LabelStatus jenis="success">Tersimpan</LabelStatus>
        {adaAntrian && <div style={{ marginTop: 20 }}><IkonMobil warna={hasil.warna} lebar={120} /></div>}
        <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text2)', marginTop: adaAntrian ? 8 : 16 }}>Nomor antrian</div>
        <div style={{ fontSize: 120, fontWeight: 800, lineHeight: 1, letterSpacing: '-0.04em', color: 'var(--primary)' }}>
          {nomorDua(hasil.nomor_antrian)}
        </div>
        <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: 1, marginTop: 8 }}>{hasil.plat_nomor}</div>
        <div style={{ fontSize: 13, color: 'var(--text2)' }}>
          {labelJenis(hasil.jenis_layanan)}{hasil.harga > 0 ? ` · ${rupiah(hasil.harga)}` : ''}
        </div>
        {adaAntrian && (
          <div style={{ fontSize: 16, fontWeight: 700, marginTop: 8 }}>
            {hasil.status_cuci === 'dicuci' ? `Langsung ke Tempat ${hasil.tempat}` : 'Menunggu tempat kosong'}
          </div>
        )}
      </div>
      <div className="flex flex-col gap-3">
        <TombolBesar jenis="sukses" onClick={() => pindah({ nama: 'cuci', nomorBerikut: hasil.nomor_antrian + 1 })}>Catat mobil berikutnya</TombolBesar>
        {adaAntrian
          ? <TombolBesar jenis="kedua" onClick={() => pindah({ nama: 'antrian' })}>Lihat antrian</TombolBesar>
          : <TombolBesar jenis="kedua" onClick={() => pindah({ nama: 'dashboard' })}>Kembali ke beranda</TombolBesar>}
        {adaAntrian && <TombolTeks onClick={() => pindah({ nama: 'dashboard' })}>Kembali ke beranda</TombolTeks>}
      </div>
    </Halaman>
  );
}
