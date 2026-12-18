import { useCallback, useEffect, useState } from 'react';
import { Geolocation } from '@capacitor/geolocation';
import { panggil, pesanError } from '../lib/api';
import { ambilFoto } from '../lib/foto';
import { Halaman, Judul, KotakError, KotakFoto, TombolTeks, TombolUtama } from '../komponen';
import type { PropsLayar } from '../navigasi';

export default function Checkin({ pindah, keluar }: PropsLayar) {
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locError, setLocError] = useState<string | null>(null);
  const [foto, setFoto] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cariLokasi = useCallback(async () => {
    setLocError(null);
    setCoords(null);
    try {
      const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 20000 });
      setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    } catch (e) {
      setLocError('Gagal mendapatkan lokasi. Nyalakan GPS dan izinkan akses lokasi. (' + pesanError(e) + ')');
    }
  }, []);

  useEffect(() => {
    void cariLokasi();
  }, [cariLokasi]);

  async function foto_() {
    setError(null);
    try {
      const f = await ambilFoto();
      if (f) setFoto(f);
    } catch (e) {
      setError(pesanError(e));
    }
  }

  async function kirim() {
    if (!coords || !foto) return;
    setPending(true);
    setError(null);
    try {
      await panggil('checkin', { lat: coords.lat, lng: coords.lng, foto });
      pindah({ nama: 'dashboard' });
    } catch (e) {
      setError(pesanError(e));
      setPending(false);
    }
  }

  const siap = Boolean(coords) && Boolean(foto);

  return (
    <Halaman>
      <Judul teks="Check-in" kanan={<TombolTeks onClick={keluar}>Keluar</TombolTeks>} />

      <div className="flex-grow flex flex-col items-center justify-center gap-5">
        <div className="flex items-center justify-center rounded-full" style={{ width: 96, height: 96, background: coords ? 'var(--success-bg)' : 'var(--warning-bg)' }}>
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke={coords ? 'var(--success)' : 'var(--warning)'} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 22s7-7.58 7-12A7 7 0 0 0 5 10c0 4.42 7 12 7 12Z" />
            <circle cx="12" cy="10" r="2.5" />
          </svg>
        </div>

        <div className="text-center flex flex-col gap-1.5">
          <div style={{ fontSize: 17, fontWeight: 700 }}>Pastikan Anda di Lokasi</div>
          <div style={{ fontSize: 13, color: 'var(--text2)', maxWidth: 260 }}>Verifikasi lokasi GPS dilakukan satu kali saat check-in</div>
        </div>

        <div className="w-full rounded-2xl flex items-center gap-2.5" style={{ background: coords ? 'var(--success-bg)' : locError ? 'var(--danger-bg)' : 'var(--warning-bg)', padding: '14px 16px' }}>
          <div className="flex-grow">
            <div style={{ fontSize: 13, fontWeight: 700, color: coords ? 'var(--success)' : locError ? 'var(--danger)' : 'var(--warning)' }}>
              {coords ? 'Lokasi terdeteksi' : locError ? 'Lokasi gagal terdeteksi' : 'Mendeteksi lokasi...'}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text2)' }}>
              {coords ? `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}` : locError ?? 'Mohon tunggu sebentar'}
            </div>
          </div>
          {locError && (
            <button type="button" onClick={() => void cariLokasi()} style={{ fontSize: 13, fontWeight: 700, color: 'var(--primary)', flexShrink: 0 }}>
              Coba lagi
            </button>
          )}
        </div>

        <KotakFoto foto={foto} onClick={() => void foto_()} teks="Foto Stok Kopi (wajib)" />
      </div>

      <div className="flex flex-col gap-2">
        <KotakError pesan={error} />
        <TombolUtama siap={siap} pending={pending} onClick={() => void kirim()}>Check-in Sekarang</TombolUtama>
        {!siap && (
          <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--warning)', fontWeight: 700 }}>
            {!coords ? 'Menunggu lokasi GPS...' : 'Ambil foto stok kopi dulu untuk melanjutkan'}
          </div>
        )}
      </div>
    </Halaman>
  );
}
