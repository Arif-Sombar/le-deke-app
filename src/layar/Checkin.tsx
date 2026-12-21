import { useCallback, useEffect, useState } from 'react';
import { panggil, pesanError } from '../lib/api';
import { ambilLokasi, jarakMeter, type Lokasi } from '../lib/lokasi';
import { waktuWitaLengkap } from '../lib/waktu';
import { AreaFoto, Halaman, KepalaLayar, KotakError, LabelStatus, PetunjukKurang, TombolTeks, TombolUtama } from '../komponen';
import KameraLangsung from '../KameraLangsung';
import type { PropsLayar } from '../navigasi';

// Foto stok yang lebih lama dari ini harus diambil ulang
const UMUR_FOTO_MAKS_MS = 10 * 60 * 1000;

type Cek = { ok: boolean; judul: string; isi: string; label: string };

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
    if (!toko) return { ok: false, label: 'Lokasi toko belum diatur', judul: 'Lokasi toko belum diatur', isi: 'Owner perlu mengisi lokasi toko dulu. Hubungi owner.' };
    if (!l) return null;
    if (l.palsu) return { ok: false, label: 'Lokasi palsu', judul: 'Lokasi palsu terdeteksi', isi: 'Matikan aplikasi pengubah lokasi (fake GPS), lalu coba lagi.' };
    if (!(l.akurasi > 0) || l.akurasi > toko.akurasiMaks) {
      return { ok: false, label: `GPS belum akurat · ±${Math.round(l.akurasi)} m`, judul: 'GPS belum akurat', isi: `Akurasi ±${Math.round(l.akurasi)} m (perlu ±${toko.akurasiMaks} m atau lebih baik). Tunggu sebentar di tempat terbuka, lalu ketuk Perbarui.` };
    }
    const jarak = jarakMeter(l.lat, l.lng, toko.lat, toko.lng);
    if (jarak > toko.radius) {
      return { ok: false, label: `Di luar toko · ${Math.round(jarak)} m`, judul: 'Anda di luar lokasi toko', isi: `Sekitar ${Math.round(jarak)} m dari toko. Check-in hanya bisa dalam jarak ${toko.radius} m.` };
    }
    return { ok: true, label: 'Di lokasi toko', judul: 'Anda di lokasi toko', isi: `Sekitar ${Math.round(jarak)} m dari titik toko · akurasi ±${Math.round(l.akurasi)} m` };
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
  const kurang = [
    !mencari && !cek?.ok && 'lokasi di toko (lihat label di atas)',
    !foto && 'foto stok kopi',
  ].filter(Boolean) as string[];
  const warna = mencari || !cek ? 'warning' : cek.ok ? 'success' : 'danger';

  const teksLabel = mencari ? 'Mencari lokasi...' : locError ? 'Lokasi belum terdeteksi' : cek?.label ?? 'Mencari lokasi...';
  // Keterangan hanya muncul kalau ada yang perlu dilakukan pegawai
  const keterangan = mencari ? null : locError ?? (cek && !cek.ok ? cek.isi : null);

  return (
    <Halaman>
      <KepalaLayar kecil={`Halo, ${sesi.nama}`} judul="Absen masuk" kanan={<TombolTeks onClick={keluar}>Keluar</TombolTeks>} />

      <div className="flex flex-col items-start gap-2">
        <LabelStatus jenis={warna} onClick={mencari || !toko ? undefined : () => void cariLokasi()}>
          {teksLabel}{!mencari && toko && !cek?.ok ? ' · Perbarui' : ''}
        </LabelStatus>
        {keterangan && <div style={{ fontSize: 13, color: 'var(--text2)' }}>{keterangan}</div>}
      </div>

      <AreaFoto foto={foto?.data ?? null} onClick={() => { setError(null); setKamera(true); }} judul="Foto stok kopi" sub="Rak kopi harus kelihatan" />

      <KotakError pesan={error} />
      <TombolUtama siap={siap} pending={pending} onClick={() => void kirim()} teksPending="Memeriksa lokasi...">Mulai kerja</TombolUtama>
      <PetunjukKurang kurang={siap || pending ? [] : kurang} />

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
