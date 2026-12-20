import { useCallback, useEffect, useState } from 'react';
import { panggil, pesanError } from '../lib/api';
import { hitungUpahPerPegawai, type AbsenRow } from '../lib/upah';
import { jamWita, tanggalWita } from '../lib/waktu';
import { labelJenis, rupiah } from '../lib/harga';
import { Halaman, IkonMobil, KepalaLayar, KotakError, Memuat, TombolBesar, TombolTeks } from '../komponen';
import { nomorDua, type DataAntrian } from '../lib/antrian';
import type { PropsLayar } from '../navigasi';

type DataDashboard = {
  tanggal: string;
  saya: string;
  absensi: AbsenRow[];
  transaksi: { id: string; nomor_antrian: number; plat_nomor: string; jenis_layanan: string; harga: number; bagian_pegawai: number; waktu_masuk: string | null; warna?: string }[];
  belanja: { id: string; kategori: string; nominal: number; keterangan: string }[];
  antrian?: DataAntrian; // belum ada di Code.gs lama
};

// Contoh: "Jumat, 18 Des"
function hariSingkat(tanggal: string): string {
  return new Date(`${tanggal}T00:00:00Z`).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' });
}

export default function Dashboard({ sesi, pengaturan, pindah, keluar }: PropsLayar) {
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
  const upahSaya = hitungUpahPerPegawai(data.transaksi, data.absensi).get(data.saya) ?? 0;
  const sudahPulang = Boolean(saya.waktu_checkout);

  const mobil = data.transaksi.length;

  return (
    <Halaman>
      <KepalaLayar
        kecil={`${hariSingkat(data.tanggal || tanggalWita())} · masuk ${jamWita(saya.waktu_checkin)}${sudahPulang ? ` · pulang ${jamWita(saya.waktu_checkout)}` : ''}`}
        judul={`Halo, ${sesi.nama}`}
        kanan={<>
          <TombolTeks disabled={memuat} onClick={() => void muat()}>{memuat ? 'Memuat...' : 'Muat ulang'}</TombolTeks>
          <TombolTeks onClick={keluar}>Keluar</TombolTeks>
        </>}
      />

      <KotakError pesan={error} />

      <div style={{ background: 'var(--primary)', color: '#fff', borderRadius: 24, padding: '20px 22px' }}>
        <div style={{ fontSize: 13, fontWeight: 600, opacity: 0.85 }}>Upah hari ini</div>
        <div style={{ fontSize: 44, fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.02em' }}>{rupiah(upahSaya)}</div>
        <div style={{ fontSize: 13, opacity: 0.85, marginTop: 2 }}>{mobil} mobil · perkiraan</div>
      </div>

      {data.antrian && (
        <button
          type="button" onClick={() => pindah({ nama: 'antrian' })} className="text-left"
          style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: 20, padding: '14px 16px' }}
        >
          <div className="flex items-center justify-between" style={{ marginBottom: 10 }}>
            <span style={{ fontSize: 16, fontWeight: 700 }}>Antrian</span>
            <span className="flex items-center gap-1" style={{ fontSize: 13, color: 'var(--text2)' }}>
              {data.antrian.antri.length} menunggu
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6" /></svg>
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {data.antrian.tempat.map((t) => (
              <div key={t.no} className="flex items-center gap-3" style={{ background: 'var(--bg)', borderRadius: 14, padding: '8px 12px', minHeight: 52 }}>
                {t.mobil ? (
                  <>
                    <IkonMobil warna={t.mobil.warna} lebar={44} />
                    <span style={{ fontSize: 24, fontWeight: 800 }}>{nomorDua(t.mobil.nomor)}</span>
                  </>
                ) : <span style={{ fontSize: 13, color: 'var(--text2)' }}>Tempat {t.no} kosong</span>}
              </div>
            ))}
          </div>
        </button>
      )}

      {mobil > 0 && (
        <div style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: 20, padding: '14px 16px' }}>
          <div className="flex items-center justify-between" style={{ marginBottom: 6 }}>
            <span style={{ fontSize: 16, fontWeight: 700 }}>Mobil hari ini</span>
            <span style={{ fontSize: 13, color: 'var(--text2)' }}>{mobil} mobil</span>
          </div>
          {data.transaksi.slice(0, 5).map((t) => (
            <div key={t.id} className="flex items-center gap-3" style={{ padding: '8px 0', borderTop: '1px solid var(--border)' }}>
              <span style={{ fontSize: 24, fontWeight: 800, minWidth: 40 }}>{nomorDua(t.nomor_antrian)}</span>
              {data.antrian && <IkonMobil warna={t.warna} lebar={40} />}
              <span className="flex-grow" style={{ minWidth: 0 }}>
                <span className="block truncate" style={{ fontSize: 16, fontWeight: 700, letterSpacing: 1 }}>{t.plat_nomor}</span>
                <span className="block" style={{ fontSize: 13, color: 'var(--text2)' }}>{labelJenis(t.jenis_layanan)} · {jamWita(t.waktu_masuk)}</span>
              </span>
            </div>
          ))}
          {mobil > 5 && <div style={{ fontSize: 13, color: 'var(--text2)', paddingTop: 6 }}>+{mobil - 5} mobil sebelumnya</div>}
        </div>
      )}

      <div className="flex flex-col gap-3" style={{ marginTop: 'auto', paddingTop: 8 }}>
        {!sudahPulang && <TombolBesar jenis="sukses" onClick={() => pindah({ nama: 'cuci', nomorBerikut: data.transaksi.reduce((m, t) => Math.max(m, Number(t.nomor_antrian) || 0), 0) + 1 })}>+ Catat mobil</TombolBesar>}
        <TombolBesar jenis="kedua" onClick={() => pindah({ nama: 'belanja' })}>+ Catat belanja</TombolBesar>
        {!sudahPulang ? (
          <button type="button" disabled={pulangPending} onClick={() => void pulang()} style={{ minHeight: 44, fontSize: 13, fontWeight: 700, color: 'var(--text2)' }}>
            {pulangPending ? 'Menyimpan...' : pengaturan.jamTutup ? `Saya pulang · otomatis ${pengaturan.jamTutup}` : 'Saya pulang'}
          </button>
        ) : (
          <div style={{ textAlign: 'center', fontSize: 13, color: 'var(--text2)', padding: '12px 0' }}>Anda sudah tercatat pulang hari ini.</div>
        )}
      </div>
    </Halaman>
  );
}
