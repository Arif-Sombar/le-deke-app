import { useCallback, useEffect, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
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
  transaksi: { id: string; nomor_antrian: number; plat_nomor: string; jenis_layanan: string; harga: number; bagian_pegawai: number; waktu_masuk: string | null; warna?: string; status_cuci?: string }[];
  belanja: { id: string; kategori: string; nominal: number; keterangan: string }[];
  antrian?: DataAntrian; // belum ada di Code.gs lama
};

const MUAT_ULANG_DETIK = 60;
const STATUS_CUCI: Record<string, { label: string; warna: string; latar: string }> = {
  antri: { label: 'Antri', warna: 'var(--warning)', latar: 'var(--warning-bg)' },
  dicuci: { label: 'Dicuci', warna: 'var(--primary)', latar: '#EEF3FF' },
  selesai: { label: 'Selesai', warna: 'var(--success)', latar: 'var(--success-bg)' },
};

// Contoh: "Jumat, 18 Des"
function hariSingkat(tanggal: string): string {
  return new Date(`${tanggal}T00:00:00Z`).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' });
}

export default function Dashboard({ sesi, pengaturan, pindah, keluar, pesan }: PropsLayar & { pesan?: string }) {
  const [data, setData] = useState<DataDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(false);
  const [pulangPending, setPulangPending] = useState(false);
  // Konfirmasi singkat setelah menyimpan (mis. belanja), hilang sendiri
  const [info, setInfo] = useState<string | null>(pesan ?? null);
  useEffect(() => {
    if (!info) return;
    const t = window.setTimeout(() => setInfo(null), 5000);
    return () => window.clearTimeout(t);
  }, [info]);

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

  // Antrian & upah ikut terbarui sendiri: berkala, dan saat aplikasi dibuka lagi dari latar belakang
  useEffect(() => {
    void muat();
    const t = window.setInterval(() => void muat(), MUAT_ULANG_DETIK * 1000);
    const h = CapApp.addListener('resume', () => void muat());
    return () => {
      window.clearInterval(t);
      void h.then((x) => x.remove());
    };
  }, [muat]);

  async function pulang() {
    if (!window.confirm('Catat Anda pulang sekarang? Setelah ini Anda tidak bisa mencatat mobil lagi hari ini.')) return;
    setPulangPending(true);
    try {
      await panggil('pulang');
      await muat();
      setInfo('Tercatat pulang. Terima kasih, hati-hati di jalan!');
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
  // Pegawai yang sedang bekerja sekarang: mobil berikutnya dibagi rata di antara mereka
  const sekarang = Date.now();
  const aktifSekarang = data.absensi.filter((a) => {
    if (!a.waktu_checkin) return false;
    const pulangJam = a.waktu_checkout || a.pulang_otomatis;
    return !pulangJam || new Date(pulangJam).getTime() > sekarang;
  }).length;
  const totalBelanja = data.belanja.reduce((s, b) => s + b.nominal, 0);
  const adaDicuci = Boolean(data.antrian?.tempat.some((t) => t.mobil));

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
      {info && (
        <div role="status" style={{ fontSize: 13, fontWeight: 700, color: 'var(--success)', background: 'var(--success-bg)', padding: '10px 14px', borderRadius: 12 }}>
          ✓ {info}
        </div>
      )}

      <div style={{ background: 'var(--primary)', color: '#fff', borderRadius: 24, padding: '20px 22px' }}>
        <div style={{ fontSize: 13, fontWeight: 600, opacity: 0.85 }}>Upah hari ini</div>
        <div style={{ fontSize: 44, fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.02em' }}>{rupiah(upahSaya)}</div>
        <div style={{ fontSize: 13, opacity: 0.85, marginTop: 2 }}>
          {mobil} mobil hari ini · perkiraan
          {!sudahPulang && aktifSekarang > 1 ? ` · dibagi rata ${aktifSekarang} pegawai` : ''}
        </div>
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
          {adaDicuci && (
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--primary)', marginTop: -4, marginBottom: 8 }}>
              Mobil bersih? Ketuk, lalu tekan ✓ Selesai
            </div>
          )}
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
              {STATUS_CUCI[t.status_cuci ?? ''] && (
                <span style={{ fontSize: 13, fontWeight: 700, color: STATUS_CUCI[t.status_cuci!].warna, background: STATUS_CUCI[t.status_cuci!].latar, padding: '4px 10px', borderRadius: 99, flexShrink: 0 }}>
                  {STATUS_CUCI[t.status_cuci!].label}
                </span>
              )}
            </div>
          ))}
          {mobil > 5 && <div style={{ fontSize: 13, color: 'var(--text2)', paddingTop: 6 }}>+{mobil - 5} mobil sebelumnya</div>}
        </div>
      )}

      {data.belanja.length > 0 && (
        <div style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: 20, padding: '14px 16px' }}>
          <div className="flex items-center justify-between" style={{ marginBottom: 6 }}>
            <span style={{ fontSize: 16, fontWeight: 700 }}>Belanja hari ini</span>
            <span style={{ fontSize: 13, color: 'var(--text2)' }}>{rupiah(totalBelanja)}</span>
          </div>
          {data.belanja.map((b) => (
            <div key={b.id} className="flex items-center gap-3" style={{ padding: '8px 0', borderTop: '1px solid var(--border)' }}>
              <span className="flex-grow" style={{ minWidth: 0 }}>
                <span className="block truncate" style={{ fontSize: 16, fontWeight: 700 }}>{b.keterangan}</span>
                <span className="block truncate" style={{ fontSize: 13, color: 'var(--text2)' }}>{b.kategori}</span>
              </span>
              <span style={{ fontSize: 16, fontWeight: 700 }}>{rupiah(b.nominal)}</span>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-3" style={{ marginTop: 'auto', paddingTop: 8 }}>
        {!sudahPulang && <TombolBesar jenis="sukses" onClick={() => pindah({ nama: 'cuci', nomorBerikut: data.transaksi.reduce((m, t) => Math.max(m, Number(t.nomor_antrian) || 0), 0) + 1 })}>+ Catat mobil</TombolBesar>}
        <TombolBesar jenis="kedua" onClick={() => pindah({ nama: 'belanja' })}>+ Catat belanja</TombolBesar>
        {!sudahPulang ? (
          <div className="flex flex-col gap-1" style={{ marginTop: 8 }}>
            <TombolBesar jenis="kedua" disabled={pulangPending} onClick={() => void pulang()}>
              {pulangPending ? 'Menyimpan...' : 'Saya pulang'}
            </TombolBesar>
            <div style={{ textAlign: 'center', fontSize: 13, color: 'var(--text2)' }}>
              Tekan saat selesai kerja. Upah dihitung sampai Anda pulang
              {pengaturan.jamTutup ? `; kalau lupa, tercatat pulang jam ${pengaturan.jamTutup}.` : '.'}
            </div>
          </div>
        ) : (
          <div style={{ textAlign: 'center', fontSize: 13, color: 'var(--text2)', padding: '12px 0' }}>Anda sudah tercatat pulang hari ini.</div>
        )}
      </div>
    </Halaman>
  );
}
