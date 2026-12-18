import { labelJenis, rupiah } from '../lib/harga';
import type { HasilCuci, PropsLayar } from '../navigasi';

export default function Berhasil({ hasil, pindah }: PropsLayar & { hasil: HasilCuci }) {
  return (
    <div className="w-full min-h-screen flex flex-col items-center justify-center gap-4" style={{ background: 'var(--bg)', padding: 24 }}>
      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text2)' }}>Nomor Antrian</div>
      <div style={{ fontSize: 88, fontWeight: 800, lineHeight: 1, color: 'var(--primary)' }}>{hasil.nomor_antrian}</div>
      <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: 1 }}>{hasil.plat_nomor}</div>
      <div style={{ fontSize: 14, color: 'var(--text2)' }}>
        {labelJenis(hasil.jenis_layanan)}{hasil.harga > 0 ? ` · ${rupiah(hasil.harga)}` : ''}
      </div>
      <div className="flex flex-col gap-2 w-full" style={{ maxWidth: 320, marginTop: 8 }}>
        <button type="button" onClick={() => pindah({ nama: 'cuci' })} className="rounded-xl" style={{ height: 52, background: 'var(--primary)', color: '#fff', fontWeight: 700 }}>
          Catat Mobil Berikutnya
        </button>
        <button type="button" onClick={() => pindah({ nama: 'dashboard' })} className="rounded-xl" style={{ height: 48, border: '1px solid var(--border)', background: '#fff', fontWeight: 600 }}>
          Ke Dashboard
        </button>
      </div>
    </div>
  );
}
