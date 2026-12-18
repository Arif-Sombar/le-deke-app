import { useCallback, useEffect, useState } from 'react';
import { panggil, pesanError } from '../lib/api';
import { ambilLokasi, jarakMeter, type Lokasi } from '../lib/lokasi';
import { waktuWitaLengkap } from '../lib/waktu';
import { Halaman, Judul, KotakError, KotakFoto, TombolTeks, TombolUtama } from '../komponen';
import KameraLangsung from '../KameraLangsung';
import type { PropsLayar } from '../navigasi';

// Foto stok yang lebih lama dari ini harus diambil ulang
const UMUR_FOTO_MAKS_MS = 10 * 60 * 1000;

type Cek = { ok: boolean; judul: string; isi: string };

export default function Checkin({ sesi, pengaturan, pindah, keluar }: PropsLayar) {
  const toko = pengaturan.lokasiToko;
  const [lokasi, setLokasi] = useState<Lokasi | null>(null);
  const [mencari, setMencari] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const [foto, setFoto] = useState<{ data: string; waktu: number } | null>(null);
  const [kamera, setKamera] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cariLokasi = useCallback(async () => {
    setMencari(true);
    setLocError(null);
    try {
      setLokasi(await ambilLokasi());
    } catch (e) {
      setLokasi(null);
      setLocError(pesanError(e));
    } finally {
      setMencari(false);
    }
  }, []);

  useEffect(() => {
    void cariLokasi();
  }, [cariLokasi]);

  // Syarat yang sama dengan server (Code.gs aksiCheckin); server tetap yang memutuskan
  function periksa(l: Lokasi | null): Cek | null {
    if (!toko) return { ok: false, judul: 'Lokasi toko belum diatur', isi: 'Owner perlu mengisi lokasi toko dulu. Hubungi owner.' };
    if (!l) return null;
    if (l.palsu) return { ok: false, judul: 'Lokasi palsu terdeteksi', isi: 'Matikan aplikasi pengubah lokasi (fake GPS), lalu coba lagi.' };
    if (!(l.akurasi > 0) || l.akurasi > toko.akurasiMaks) {
      return { ok: false, judul: 'GPS belum akurat', isi: `Akurasi ±${Math.round(l.akurasi)} m (perlu ±${toko.akurasiMaks} m atau lebih baik). Tunggu sebentar di tempat terbuka, lalu ketuk Perbarui.` };
    }
    const jarak = jarakMeter(l.lat, l.lng, toko.lat, toko.lng);
    if (jarak > toko.radius) {
      return { ok: false, judul: 'Anda di luar lokasi toko', isi: `Sekitar ${Math.round(jarak)} m dari toko. Check-in hanya bisa dalam jarak ${toko.radius} m.` };
    }
    return { ok: true, judul: 'Anda di lokasi toko', isi: `Sekitar ${Math.round(jarak)} m dari titik toko · akurasi ±${Math.round(l.akurasi)} m` };
  }

  const cek = periksa(lokasi);
  const tutupKamera = useCallback(() => setKamera(false), []);

  async function kirim() {
    if (!foto) return;
    if (Date.now() - foto.waktu > UMUR_FOTO_MAKS_MS) {
      setFoto(null);
      setError('Foto stok sudah lebih dari 10 menit. Ambil foto lagi.');
      return;
    }
    setPending(true);
    setError(null);
    try {
      // Lokasi diambil ulang tepat saat check-in, bukan memakai hasil sebelumnya
      const l = await ambilLokasi();
      setLokasi(l);
      const c = periksa(l);
      if (c && !c.ok) throw new Error(c.isi);
      await panggil('checkin', { lat: l.lat, lng: l.lng, akurasi: l.akurasi, palsu: l.palsu, foto: foto.data });
      pindah({ nama: 'dashboard' });
    } catch (e) {
      setError(pesanError(e));
      setPending(false);
    }
  }

  const siap = Boolean(cek?.ok) && Boolean(foto);
  const warna = mencari || !cek ? 'warning' : cek.ok ? 'success' : 'danger';

  return (
    <Halaman>
      <Judul teks="Check-in" kanan={<TombolTeks onClick={keluar}>Keluar</TombolTeks>} />

      <div className="flex-grow flex flex-col items-center justify-center gap-5">
        <div className="flex items-center justify-center rounded-full" style={{ width: 96, height: 96, background: `var(--${warna}-bg)` }}>
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke={`var(--${warna})`} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 22s7-7.58 7-12A7 7 0 0 0 5 10c0 4.42 7 12 7 12Z" />
            <circle cx="12" cy="10" r="2.5" />
          </svg>
        </div>

        <div className="text-center flex flex-col gap-1.5">
          <div style={{ fontSize: 17, fontWeight: 700 }}>Check-in Hanya di Lokasi Toko</div>
          <div style={{ fontSize: 13, color: 'var(--text2)', maxWidth: 280 }}>
            {toko ? `Pastikan Anda berada dalam jarak ${toko.radius} m dari toko dan GPS menyala` : 'Lokasi toko belum diatur owner'}
          </div>
        </div>

        <div className="w-full rounded-2xl flex items-center gap-2.5" style={{ background: `var(--${warna}-bg)`, padding: '14px 16px' }}>
          <div className="flex-grow">
            <div style={{ fontSize: 13, fontWeight: 700, color: `var(--${warna})` }}>
              {mencari ? 'Mendeteksi lokasi...' : locError ? 'Lokasi gagal terdeteksi' : cek?.judul ?? 'Mendeteksi lokasi...'}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text2)' }}>
              {mencari ? 'Mohon tunggu sebentar' : locError ?? cek?.isi ?? ''}
            </div>
          </div>
          {!mencari && toko && (
            <button type="button" onClick={() => void cariLokasi()} style={{ fontSize: 13, fontWeight: 700, color: 'var(--primary)', flexShrink: 0 }}>
              Perbarui
            </button>
          )}
        </div>

        <KotakFoto foto={foto?.data ?? null} onClick={() => { setError(null); setKamera(true); }} teks="Foto Stok Kopi (wajib, langsung dari kamera)" />
      </div>

      <div className="flex flex-col gap-2">
        <KotakError pesan={error} />
        <TombolUtama siap={siap} pending={pending} onClick={() => void kirim()} teksPending="Memeriksa lokasi...">Check-in Sekarang</TombolUtama>
        {!siap && (
          <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--warning)', fontWeight: 700 }}>
            {!cek?.ok ? 'Check-in terbuka setelah lokasi Anda terdeteksi di toko' : 'Ambil foto stok kopi dulu untuk melanjutkan'}
          </div>
        )}
      </div>

      {kamera && (
        <KameraLangsung
          keterangan={() => [
            `Le-Deke · Check-in · ${sesi.nama}`,
            waktuWitaLengkap(),
            lokasi ? `${lokasi.lat.toFixed(5)}, ${lokasi.lng.toFixed(5)} ±${Math.round(lokasi.akurasi)} m` : 'Lokasi belum terdeteksi',
          ]}
          onAmbil={(data) => { setFoto({ data, waktu: Date.now() }); setKamera(false); }}
          onBatal={tutupKamera}
        />
      )}
    </Halaman>
  );
}
