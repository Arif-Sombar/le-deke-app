import { useRef, useState } from 'react';
import { panggil, pesanError } from '../lib/api';
import { bacaPlat } from '../lib/bacaPlat';
import { ambilFoto } from '../lib/foto';
import { JENIS_LAYANAN, rupiah, type JenisLayanan } from '../lib/harga';
import { Halaman, Judul, KotakError, KotakFoto, PetunjukKurang, TombolTeks, TombolUtama, gayaInput, gayaLabel } from '../komponen';
import type { HasilCuci, PropsLayar } from '../navigasi';

export default function Cuci({ pengaturan, pindah }: PropsLayar) {
  // Satu ID per form: kalau tombol Simpan ditekan lagi setelah koneksi putus, server tidak mencatat dua kali
  const [idKirim] = useState(() => crypto.randomUUID());
  const [plat, setPlatState] = useState('');
  // Nilai terbaru untuk dibaca setelah ML Kit selesai (state di dalam fungsi async sudah basi)
  const platRef = useRef('');
  const platOtomatisRef = useRef<string | null>(null);
  function setPlat(v: string) {
    platRef.current = v;
    setPlatState(v);
  }
  const [jenis, setJenis] = useState<JenisLayanan | ''>('');
  const [hargaCustom, setHargaCustom] = useState('');
  const [foto, setFoto] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Status baca plat otomatis dari foto
  const [membaca, setMembaca] = useState(false);
  const [platOtomatis, setPlatOtomatis] = useState<string | null>(null);
  const [tidakTerbaca, setTidakTerbaca] = useState(false);

  async function foto_() {
    setError(null);
    let f: string | null;
    try {
      f = await ambilFoto();
    } catch (e) {
      setError(pesanError(e));
      return;
    }
    if (!f) return;
    setFoto(f);
    setTidakTerbaca(false);
    setMembaca(true);
    const terbaca = await bacaPlat(f);
    setMembaca(false);
    // Jangan timpa plat yang sudah diketik sendiri oleh pegawai (termasuk selama foto dibaca)
    const sekarang = platRef.current;
    const bolehIsi = sekarang.trim() === '' || sekarang === platOtomatisRef.current;
    if (terbaca && bolehIsi) {
      setPlat(terbaca);
      platOtomatisRef.current = terbaca;
      setPlatOtomatis(terbaca);
    } else if (!terbaca && bolehIsi) {
      setTidakTerbaca(true);
    }
  }

  const hargaKhusus = Number(hargaCustom);
  const hargaNormalMaks = Math.max(pengaturan.harga.full, pengaturan.harga.luar_saja, pengaturan.harga.bus);
  const lewatBatas = jenis === 'custom' && pengaturan.hargaCustomMaks > 0 && hargaKhusus > pengaturan.hargaCustomMaks;

  async function simpan() {
    // Salah ketik satu nol langsung menaikkan upah & kas, jadi harga yang jauh di atas normal dikonfirmasi dulu
    if (jenis === 'custom' && hargaNormalMaks > 0 && hargaKhusus > 2 * hargaNormalMaks) {
      if (!window.confirm(`Harga khusus ${rupiah(hargaKhusus)} jauh di atas harga biasa. Sudah benar?`)) return;
    }
    setPending(true);
    setError(null);
    try {
      const hasil = await panggil<HasilCuci>('catatCuci', { idKirim, plat, jenis, hargaCustom: hargaKhusus, foto });
      pindah({ nama: 'berhasil', hasil });
    } catch (e) {
      setError(pesanError(e));
      setPending(false);
    }
  }

  const hargaOk = jenis !== 'custom' || (hargaKhusus > 0 && !lewatBatas);
  const siap = plat.trim().length >= 3 && jenis !== '' && hargaOk && Boolean(foto) && !membaca;
  const kurang = [
    !foto && 'foto mobil',
    plat.trim().length < 3 && 'plat nomor',
    jenis === '' && 'jenis cuci',
    jenis === 'custom' && !(hargaKhusus > 0) && 'harga khusus',
  ].filter(Boolean) as string[];

  return (
    <Halaman>
      <Judul teks="Catat Mobil" kanan={<TombolTeks onClick={() => pindah({ nama: 'dashboard' })}>Batal</TombolTeks>} />

      <div className="flex flex-col gap-1.5">
        <div style={gayaLabel}>1. Foto Mobil (wajib) — usahakan plat terlihat jelas</div>
        <KotakFoto foto={foto} onClick={() => void foto_()} teks="Ketuk untuk foto mobil" />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="plat" style={gayaLabel}>2. Plat Nomor</label>
        <input
          id="plat" type="text" value={plat}
          onChange={(e) => { setPlat(e.target.value.toUpperCase()); setTidakTerbaca(false); }}
          placeholder="DH 1234 AB" autoCapitalize="characters" autoCorrect="off" spellCheck={false}
          style={{ ...gayaInput, height: 52, fontSize: 20, fontWeight: 700, letterSpacing: 1 }}
        />
        {membaca && <div style={{ fontSize: 12, color: 'var(--text2)' }}>Membaca plat dari foto...</div>}
        {!membaca && platOtomatis !== null && plat === platOtomatis && (
          <div style={{ fontSize: 12, color: 'var(--success)' }}>Terbaca otomatis dari foto. Periksa lagi, ketuk untuk membetulkan.</div>
        )}
        {!membaca && tidakTerbaca && (
          <div style={{ fontSize: 12, color: 'var(--text2)' }}>Plat tidak terbaca dari foto. Silakan ketik manual.</div>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <div style={gayaLabel}>3. Jenis Cuci</div>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(JENIS_LAYANAN) as JenisLayanan[]).map((k) => {
            const aktif = jenis === k;
            const harga = k === 'custom' || k === 'gratis' ? null : pengaturan.harga[k];
            return (
              <button
                key={k} type="button" onClick={() => setJenis(k)} className={k === 'gratis' ? 'rounded-xl text-left col-span-2' : 'rounded-xl text-left'}
                style={{ padding: '12px 14px', border: aktif ? '2px solid var(--primary)' : '1px solid var(--border)', background: aktif ? '#EEF3FF' : '#fff' }}
              >
                <div style={{ fontSize: 14, fontWeight: 700 }}>{JENIS_LAYANAN[k]}</div>
                <div style={{ fontSize: 13, color: 'var(--text2)' }}>{k === 'gratis' ? 'Rp0, tanpa bagi hasil' : harga ? rupiah(harga) : 'Isi sendiri'}</div>
              </button>
            );
          })}
        </div>
        {jenis === 'custom' && (
          <input
            type="text" inputMode="numeric" value={hargaCustom} aria-label="Harga khusus (Rp)"
            onChange={(e) => setHargaCustom(e.target.value.replace(/\D/g, ''))} placeholder="Harga (Rp)"
            style={{ ...gayaInput, fontSize: 16 }}
          />
        )}
        {jenis === 'custom' && hargaKhusus > 0 && (
          <div style={{ fontSize: 12, fontWeight: 600, color: lewatBatas ? 'var(--danger)' : 'var(--text2)' }}>
            {lewatBatas ? `Paling besar ${rupiah(pengaturan.hargaCustomMaks)}. Kalau memang lebih, minta owner menaikkan batasnya.` : rupiah(hargaKhusus)}
          </div>
        )}
      </div>

      <KotakError pesan={error} />
      <TombolUtama siap={siap} pending={pending} onClick={() => void simpan()}>Simpan &amp; Ambil Nomor Antrian</TombolUtama>
      <PetunjukKurang kurang={siap || pending || membaca ? [] : kurang} />
    </Halaman>
  );
}
