import { useCallback, useEffect, useState } from 'react';
import { panggil, pesanError } from '../lib/api';
import { hitungUpahPerPegawai, type AbsenRow } from '../lib/upah';
import { jamWita } from '../lib/waktu';
import { labelJenis, rupiah } from '../lib/harga';
import { Halaman, KotakError, Memuat, TombolTeks } from '../komponen';
import type { PropsLayar } from '../navigasi';

type DataDashboard = {
  tanggal: string;
  saya: string;
  absensi: AbsenRow[];
  transaksi: { id: string; nomor_antrian: number; plat_nomor: string; jenis_layanan: string; harga: number; bagian_pegawai: number; waktu_masuk: string | null }[];
  belanja: { id: string; kategori: string; nominal: number; keterangan: string }[];
};

const kartuBaris = { background: '#fff', border: '1px solid var(--border)', padding: '10px 14px' } as const;

export default function Dashboard({ sesi, pindah, keluar }: PropsLayar) {
  const [data, setData] = useState<DataDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(false);
  const [pulangPending, setPulangPending] = useState(false);

  const muat = useCallback(async () => {
    setMemuat(true);
    setError(null);
    try {
      const d = await panggil<DataDashboard>('dashboard');
      const saya = d.absensi.find((a) => a.username === d.saya);
      if (!saya?.waktu_checkin) {
        pindah({ nama: 'checkin' });
        return;
      }
      setData(d);
    } catch (e) {
      setError(pesanError(e));
    } finally {
      setMemuat(false);
    }
  }, [pindah]);

  useEffect(() => {
    void muat();
  }, [muat]);

  async function pulang() {
    if (!window.confirm('Catat Anda pulang sekarang? Setelah ini Anda tidak bisa mencatat mobil lagi hari ini.')) return;
    setPulangPending(true);
    try {
      await panggil('pulang');
      await muat();
    } catch (e) {
      setError(pesanError(e));
      window.scrollTo(0, 0);
    } finally {
      setPulangPending(false);
    }
  }

  if (!data) {
    if (error) {
      return (
        <Halaman>
          <KotakError pesan={error} />
          <button type="button" onClick={() => void muat()} className="rounded-xl" style={{ height: 48, background: 'var(--primary)', color: '#fff', fontWeight: 700 }}>
            Coba lagi
          </button>
          <TombolTeks onClick={keluar}>Keluar</TombolTeks>
        </Halaman>
      );
    }
    return <Memuat />;
  }

  const saya = data.absensi.find((a) => a.username === data.saya)!;
  const upahSaya = hitungUpahPerPegawai(data.tanggal, data.transaksi, data.absensi).get(data.saya) ?? 0;
  const sudahPulang = Boolean(saya.waktu_checkout);

  return (
    <Halaman>
      <div className="flex items-center justify-between gap-3">
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 12, color: 'var(--text2)' }}>Cuci Mobil Le-Deke</div>
          <div className="truncate" style={{ fontSize: 20, fontWeight: 800 }}>Halo, {sesi.nama}</div>
        </div>
        <div className="flex items-center gap-4" style={{ flexShrink: 0 }}>
          <TombolTeks disabled={memuat} onClick={() => void muat()}>{memuat ? 'Memuat...' : 'Muat ulang'}</TombolTeks>
          <TombolTeks onClick={keluar}>Keluar</TombolTeks>
        </div>
      </div>

      <KotakError pesan={error} />

      <div className="rounded-2xl" style={{ background: 'var(--primary)', color: '#fff', padding: 18 }}>
        <div style={{ fontSize: 12, opacity: 0.85 }}>Perkiraan upah hari ini</div>
        <div style={{ fontSize: 32, fontWeight: 800 }}>{rupiah(upahSaya)}</div>
        <div style={{ fontSize: 12, opacity: 0.85, marginTop: 4 }}>
          {data.transaksi.length} mobil hari ini · masuk {jamWita(saya.waktu_checkin)}
          {sudahPulang ? ` · pulang ${jamWita(saya.waktu_checkout)}` : ''}
        </div>
        <div style={{ fontSize: 11, opacity: 0.75, marginTop: 6 }}>Angka final ditentukan saat closing jam 17:00.</div>
      </div>

      {!sudahPulang && (
        <button type="button" onClick={() => pindah({ nama: 'cuci' })} className="rounded-xl" style={{ height: 56, background: 'var(--success)', color: '#fff', fontWeight: 800, fontSize: 16 }}>
          + Catat Mobil
        </button>
      )}

      <button type="button" onClick={() => pindah({ nama: 'belanja' })} className="rounded-xl" style={{ height: 48, background: '#fff', border: '1.5px solid var(--primary)', color: 'var(--primary)', fontWeight: 700, fontSize: 15 }}>
        + Catat Belanja
      </button>

      <div>
        <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>Mobil hari ini</div>
        {data.transaksi.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--text2)', padding: '12px 0' }}>Belum ada mobil dicatat.</div>
        ) : (
          <div className="flex flex-col gap-2">
            {data.transaksi.map((t) => (
              <div key={t.id} className="rounded-xl flex items-center gap-3" style={kartuBaris}>
                <div className="flex items-center justify-center rounded-lg" style={{ width: 40, height: 40, background: '#EEF3FF', color: 'var(--primary)', fontWeight: 800 }}>
                  {t.nomor_antrian}
                </div>
                <div className="flex-grow">
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{t.plat_nomor}</div>
                  <div style={{ fontSize: 12, color: 'var(--text2)' }}>{labelJenis(t.jenis_layanan)} · {jamWita(t.waktu_masuk)}</div>
                </div>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{rupiah(t.harga)}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {data.belanja.length > 0 && (
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>Belanja hari ini (dari kas)</div>
          <div className="flex flex-col gap-2">
            {data.belanja.map((b) => (
              <div key={b.id} className="rounded-xl flex items-center gap-3" style={kartuBaris}>
                <div className="flex-grow">
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{b.keterangan}</div>
                  <div style={{ fontSize: 12, color: 'var(--text2)' }}>{b.kategori}</div>
                </div>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{rupiah(b.nominal)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {!sudahPulang && (
        <div>
          <button type="button" disabled={pulangPending} onClick={() => void pulang()} className="w-full rounded-xl" style={{ height: 48, border: '1px solid var(--border)', background: '#fff', fontWeight: 600, color: 'var(--text2)' }}>
            {pulangPending ? 'Menyimpan...' : 'Saya Pulang Sekarang'}
          </button>
          <div style={{ fontSize: 11, color: 'var(--text2)', textAlign: 'center', marginTop: 6 }}>
            Kalau tidak ditekan, Anda dianggap bekerja sampai jam 17:00.
          </div>
        </div>
      )}
    </Halaman>
  );
}
