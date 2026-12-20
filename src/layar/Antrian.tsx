import { useCallback, useEffect, useRef, useState } from 'react';
import { panggil, pesanError } from '../lib/api';
import { nomorDua, type DataAntrian, type MobilAntrian } from '../lib/antrian';
import { Halaman, IkonMobil, KepalaLayar, KotakError, Memuat, TombolTeks } from '../komponen';
import type { PropsLayar } from '../navigasi';

const MUAT_ULANG_DETIK = 30;

export default function Antrian({ sesi, pindah }: PropsLayar) {
  const [data, setData] = useState<DataAntrian | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(false);
  const [menyimpan, setMenyimpan] = useState<string | null>(null);

  // Setiap permintaan bernomor: balasan yang datang setelah balasan lebih baru diabaikan
  // (mis. muat ulang otomatis yang terkirim sebelum tombol Selesai ditekan)
  const nomorMinta = useRef(0);
  const nomorTampil = useRef(0);
  const pakai = useCallback((nomor: number, d: DataAntrian) => {
    if (nomor < nomorTampil.current) return;
    nomorTampil.current = nomor;
    setData(d);
  }, []);

  const muat = useCallback(async () => {
    const nomor = ++nomorMinta.current;
    setMemuat(true);
    try {
      const r = await panggil<{ antrian: DataAntrian }>('antrian');
      pakai(nomor, r.antrian);
      setError(null);
    } catch (e) {
      setError(pesanError(e));
    } finally {
      setMemuat(false);
    }
  }, [pakai]);

  useEffect(() => {
    void muat();
    const t = window.setInterval(() => void muat(), MUAT_ULANG_DETIK * 1000);
    return () => window.clearInterval(t);
  }, [muat]);

  async function selesai(m: MobilAntrian) {
    if (!window.confirm(`Nomor ${nomorDua(m.nomor)} (${m.plat}) selesai dicuci?`)) return;
    setMenyimpan(m.id);
    setError(null);
    try {
      const nomor = ++nomorMinta.current;
      const r = await panggil<{ antrian: DataAntrian }>('selesaiCuci', { id: m.id });
      pakai(nomor, r.antrian);
    } catch (e) {
      setError(pesanError(e));
    } finally {
      setMenyimpan(null);
    }
  }

  return (
    <Halaman>
      <KepalaLayar
        kembali={() => pindah({ nama: sesi.peran === 'owner' ? 'admin' : 'dashboard' })} judul="Antrian"
        kanan={<TombolTeks disabled={memuat} onClick={() => void muat()}>{memuat ? 'Memuat...' : 'Muat ulang'}</TombolTeks>}
      />
      <KotakError pesan={error} />
      {!data ? (!error && <Memuat />) : (
        <IsiAntrian data={data} menyimpan={menyimpan} onSelesai={(m) => void selesai(m)} />
      )}
    </Halaman>
  );
}

export function IsiAntrian({ data, menyimpan, onSelesai }: {
  data: DataAntrian; menyimpan: string | null; onSelesai: (m: MobilAntrian) => void;
}) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        {data.tempat.map((t) => (
          <div key={t.no} className="flex flex-col items-center" style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: 20, padding: 14, gap: 6 }}>
            <div style={{ fontSize: 13, color: 'var(--text2)', alignSelf: 'flex-start' }}>Tempat {t.no}</div>
            {t.mobil ? (
              <>
                <IkonMobil warna={t.mobil.warna} lebar={64} />
                <div style={{ fontSize: 44, fontWeight: 800, lineHeight: 1 }}>{nomorDua(t.mobil.nomor)}</div>
                <div className="truncate" style={{ fontSize: 13, color: 'var(--text2)', maxWidth: '100%' }}>{t.mobil.plat} · {t.mobil.menitBerjalan ?? 0} mnt</div>
                <div style={{ width: '100%', height: 6, borderRadius: 99, background: '#E8EDF9', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${Math.min(100, Math.round((100 * (t.mobil.menitBerjalan ?? 0)) / Math.max(1, data.menitCuci)))}%`, background: 'var(--primary)' }} />
                </div>
                <button
                  type="button" disabled={menyimpan !== null} onClick={() => onSelesai(t.mobil!)}
                  className="w-full flex items-center justify-center gap-2"
                  style={{ height: 52, borderRadius: 14, background: 'var(--success)', color: '#fff', fontSize: 16, fontWeight: 700, marginTop: 4, opacity: menyimpan !== null ? 0.6 : 1 }}
                >
                  {menyimpan === t.mobil.id ? 'Menyimpan...' : '✓ Selesai'}
                </button>
              </>
            ) : (
              <div className="flex items-center justify-center flex-grow" style={{ minHeight: 150, fontSize: 16, fontWeight: 700, color: 'var(--text2)' }}>Kosong</div>
            )}
          </div>
        ))}
      </div>

      <div>
        <div className="flex items-baseline justify-between" style={{ paddingBottom: 6 }}>
          <span style={{ fontSize: 16, fontWeight: 700 }}>Menunggu</span>
          <span style={{ fontSize: 13, color: 'var(--text2)' }}>{data.antri.length} mobil</span>
        </div>
        {data.antri.map((m, i) => (
          <div key={m.id} className="flex items-center gap-3" style={{ padding: '10px 0', borderTop: '1px solid var(--border)' }}>
            <span style={{ fontSize: 24, fontWeight: 800, minWidth: 40 }}>{nomorDua(m.nomor)}</span>
            <IkonMobil warna={m.warna} lebar={44} />
            <span className="flex-grow truncate" style={{ fontSize: 16, fontWeight: 700, letterSpacing: 1 }}>{m.plat}</span>
            {i === 0
              ? <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--warning)', background: 'var(--warning-bg)', padding: '4px 10px', borderRadius: 99 }}>Berikutnya</span>
              : <span style={{ fontSize: 13, color: 'var(--text2)' }}>±{m.tungguMenit} mnt</span>}
          </div>
        ))}
        {data.antri.length === 0 && <div style={{ fontSize: 13, color: 'var(--text2)', padding: '10px 0', borderTop: '1px solid var(--border)' }}>Tidak ada mobil yang menunggu.</div>}
      </div>

      {data.siap.length > 0 && (
        <div>
          <div style={{ fontSize: 16, fontWeight: 700, paddingBottom: 6 }}>Siap diambil</div>
          <div className="flex flex-wrap gap-2">
            {data.siap.map((m) => (
              <span key={m.id} className="flex items-center gap-2" style={{ background: 'var(--success-bg)', color: 'var(--success)', borderRadius: 12, padding: '6px 10px', fontWeight: 800 }}>
                <IkonMobil warna={m.warna} lebar={32} />{nomorDua(m.nomor)}
              </span>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
