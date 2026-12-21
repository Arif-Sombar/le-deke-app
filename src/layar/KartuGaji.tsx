import { useEffect, useState } from 'react';
import { panggil, pesanError } from '../lib/api';
import { rupiah } from '../lib/harga';
import { KotakError } from '../komponen';

type DataGaji = {
  bulan: string;
  labelBulan: string;
  kelipatan: number;
  berjalan: boolean;
  pegawai: { username: string; nama: string; hari: number; upah: number; gaji: number }[];
  totalUpah: number;
  totalGaji: number;
  tidakTerbagi: number;
};

const kartu = { background: '#fff', border: '1px solid var(--border)', borderRadius: 16, padding: 16 } as const;
const kecil = { fontSize: 12, color: 'var(--text2)' } as const;

// Gaji akhir bulan untuk owner: jumlah upah harian sebulan, dibulatkan ke kelipatan Rp5.000 (dihitung di server)
export default function KartuGaji({ bulan, muatUlang }: { bulan: string; muatUlang: number }) {
  const [data, setData] = useState<DataGaji | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let batal = false;
    setError(null);
    panggil<DataGaji>('gaji', { bulan })
      .then((d) => { if (!batal) setData(d); })
      .catch((e) => { if (!batal) setError(pesanError(e)); });
    return () => { batal = true; };
  }, [bulan, muatUlang]);

  const d = data && data.bulan === bulan ? data : null;

  return (
    <div style={kartu}>
      <div style={{ fontSize: 14, fontWeight: 700 }}>Gaji pegawai{d ? ` · ${d.labelBulan}` : ''}</div>
      <div style={{ ...kecil, marginBottom: 8 }}>
        {d
          ? `Jumlah upah sebulan, dibulatkan ke kelipatan ${rupiah(d.kelipatan)} terdekat${d.berjalan ? ' · bulan berjalan, angka masih bisa bertambah' : ''}`
          : 'Memuat...'}
      </div>
      <KotakError pesan={error} />
      {d && (
        <>
          {d.pegawai.map((p) => (
            <div key={p.username} className="flex items-center justify-between gap-3" style={{ padding: '8px 0', borderTop: '1px solid var(--border)' }}>
              <div style={{ minWidth: 0 }}>
                <div className="truncate" style={{ fontSize: 15, fontWeight: 700 }}>{p.nama}</div>
                <div style={kecil}>{p.hari} hari hadir · upah {rupiah(p.upah)}</div>
              </div>
              <div style={{ fontSize: 16, fontWeight: 800 }}>{rupiah(p.gaji)}</div>
            </div>
          ))}
          {d.pegawai.length === 0 && <div style={{ ...kecil, padding: '8px 0', borderTop: '1px solid var(--border)' }}>Belum ada pegawai.</div>}
          <div className="flex items-center justify-between" style={{ padding: '8px 0 0', borderTop: '1px solid var(--border)', fontSize: 15 }}>
            <span style={{ fontWeight: 700 }}>Total gaji</span>
            <b>{rupiah(d.totalGaji)}</b>
          </div>
          {d.totalGaji !== d.totalUpah && (
            <div style={kecil}>Sebelum dibulatkan {rupiah(d.totalUpah)} ({d.totalGaji > d.totalUpah ? '+' : '−'}{rupiah(Math.abs(d.totalGaji - d.totalUpah))})</div>
          )}
          {d.tidakTerbagi > 0 && (
            <div style={{ fontSize: 12, color: 'var(--warning)', marginTop: 6 }}>
              {rupiah(d.tidakTerbagi)} upah bulan ini tidak terbagi ke siapa pun (mobil dicatat saat tidak ada pegawai aktif).
            </div>
          )}
        </>
      )}
    </div>
  );
}
