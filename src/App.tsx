import { useCallback, useEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { EVENT_KELUAR, EVENT_UPDATE, ambilSesi, panggil, pesanError, simpanSesi, type Pengaturan, type Sesi } from './lib/api';
import { Memuat } from './komponen';
import { EVENT_KEMBALI, type Layar, type PropsLayar } from './navigasi';
import Login from './layar/Login';
import Checkin from './layar/Checkin';
import Dashboard from './layar/Dashboard';
import Cuci from './layar/Cuci';
import Berhasil from './layar/Berhasil';
import Belanja from './layar/Belanja';
import Antrian from './layar/Antrian';
import Admin from './layar/Admin';
import Update from './layar/Update';

type Status = {
  sesi: Omit<Sesi, 'token'>;
  sudahCheckin: boolean;
  sudahPulang: boolean;
  pengaturan: Pengaturan;
};

export default function App() {
  const [sesi, setSesi] = useState<Sesi | null>(() => ambilSesi());
  const [pengaturan, setPengaturan] = useState<Pengaturan | null>(null);
  const [layar, setLayar] = useState<Layar>({ nama: 'memuat' });
  const layarRef = useRef(layar);
  useEffect(() => {
    layarRef.current = layar;
  }, [layar]);

  // Saat aplikasi dibuka / setelah login: cek sesi ke server lalu tentukan layar awal
  const mulai = useCallback(async () => {
    const s = ambilSesi();
    if (!s) {
      setLayar({ nama: 'login' });
      return;
    }
    setLayar({ nama: 'memuat' });
    try {
      const st = await panggil<Status>('status');
      const baru = { ...s, ...st.sesi };
      simpanSesi(baru);
      setSesi(baru);
      setPengaturan(st.pengaturan);
      if (baru.peran === 'owner') setLayar({ nama: 'admin' });
      else setLayar({ nama: st.sudahCheckin ? 'dashboard' : 'checkin' });
    } catch (e) {
      const err = e as { keluar?: boolean; perluUpdate?: boolean };
      if (err.keluar || err.perluUpdate) return; // ditangani oleh event di bawah
      setLayar({ nama: 'gagal', pesan: pesanError(e) });
    }
  }, []);

  useEffect(() => {
    void mulai();
  }, [mulai]);

  useEffect(() => {
    const onKeluar = (e: Event) => {
      setSesi(null);
      setLayar({ nama: 'login', pesan: (e as CustomEvent<string>).detail });
    };
    const onUpdate = (e: Event) => setLayar({ nama: 'update', linkApk: (e as CustomEvent<string>).detail });
    window.addEventListener(EVENT_KELUAR, onKeluar);
    window.addEventListener(EVENT_UPDATE, onUpdate);
    return () => {
      window.removeEventListener(EVENT_KELUAR, onKeluar);
      window.removeEventListener(EVENT_UPDATE, onUpdate);
    };
  }, []);

  // Tombol "kembali" Android: dari layar form kembali ke dashboard, dari layar utama keluar aplikasi
  useEffect(() => {
    const h = CapApp.addListener('backButton', () => {
      if (!window.dispatchEvent(new Event(EVENT_KEMBALI, { cancelable: true }))) return;
      const n = layarRef.current.nama;
      if (n === 'antrian' && ambilSesi()?.peran === 'owner') setLayar({ nama: 'admin' });
      else if (n === 'cuci' || n === 'belanja' || n === 'berhasil' || n === 'antrian') setLayar({ nama: 'dashboard' });
      else void CapApp.exitApp();
    });
    return () => {
      void h.then((x) => x.remove());
    };
  }, []);

  const keluar = useCallback(() => {
    simpanSesi(null);
    setSesi(null);
    setLayar({ nama: 'login' });
  }, []);

  const pindah = useCallback((l: Layar) => {
    setLayar(l);
    window.scrollTo(0, 0);
  }, []);

  if (layar.nama === 'login') {
    return (
      <Login
        pesanAwal={layar.pesan}
        onMasuk={(h) => {
          simpanSesi(h);
          setSesi(h);
          void mulai();
        }}
      />
    );
  }
  if (layar.nama === 'update') return <Update linkApk={layar.linkApk} onCobaLagi={() => void mulai()} />;
  if (layar.nama === 'gagal') {
    return (
      <div className="w-full min-h-screen flex flex-col items-center justify-center gap-4 text-center" style={{ padding: 28 }}>
        <div style={{ fontSize: 14, color: 'var(--danger)', maxWidth: 320 }}>{layar.pesan}</div>
        <button type="button" onClick={() => void mulai()} className="rounded-xl" style={{ height: 48, padding: '0 28px', background: 'var(--primary)', color: '#fff', fontWeight: 700 }}>
          Coba lagi
        </button>
        <button type="button" onClick={keluar} style={{ fontSize: 13, fontWeight: 600, color: 'var(--text2)' }}>Keluar</button>
      </div>
    );
  }
  if (layar.nama === 'memuat' || !sesi || !pengaturan) return <Memuat />;

  const props: PropsLayar = { sesi, pengaturan, pindah, keluar };
  switch (layar.nama) {
    case 'checkin': return <Checkin {...props} />;
    case 'dashboard': return <Dashboard {...props} pesan={layar.pesan} />;
    case 'cuci': return <Cuci {...props} nomorBerikut={layar.nomorBerikut} />;
    case 'berhasil': return <Berhasil {...props} hasil={layar.hasil} />;
    case 'belanja': return <Belanja {...props} />;
    case 'antrian': return <Antrian {...props} />;
    case 'admin': return <Admin {...props} />;
  }
}
