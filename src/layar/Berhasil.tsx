import { Halaman, LabelStatus, TombolBesar } from '../komponen';
import { labelJenis, rupiah } from '../lib/harga';
import type { HasilCuci, PropsLayar } from '../navigasi';

export default function Berhasil({ hasil, pindah }: PropsLayar & { hasil: HasilCuci }) {
  return (
    <Halaman>
      <div className="flex flex-col items-center justify-center flex-grow gap-2" style={{ textAlign: 'center' }}>
        <LabelStatus jenis="success">Tersimpan</LabelStatus>
        <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text2)', marginTop: 16 }}>Nomor antrian</div>
        <div style={{ fontSize: 120, fontWeight: 800, lineHeight: 1, letterSpacing: '-0.04em', color: 'var(--primary)' }}>
          {String(hasil.nomor_antrian).padStart(2, '0')}
        </div>
        <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: 1, marginTop: 8 }}>{hasil.plat_nomor}</div>
        <div style={{ fontSize: 13, color: 'var(--text2)' }}>
          {labelJenis(hasil.jenis_layanan)}{hasil.harga > 0 ? ` · ${rupiah(hasil.harga)}` : ''}
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <TombolBesar jenis="sukses" onClick={() => pindah({ nama: 'cuci' })}>Catat mobil berikutnya</TombolBesar>
        <TombolBesar jenis="kedua" onClick={() => pindah({ nama: 'dashboard' })}>Kembali ke beranda</TombolBesar>
      </div>
    </Halaman>
  );
}
