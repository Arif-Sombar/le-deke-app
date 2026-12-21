import { useRef, useState } from 'react';
import { panggil, pesanError } from '../lib/api';
import { bacaPlat } from '../lib/bacaPlat';
import { ambilFoto } from '../lib/foto';
import { JENIS_LAYANAN, rupiah, type JenisLayanan } from '../lib/harga';
import { nomorDua } from '../lib/antrian';
import { WARNA, infoWarna, tebakWarnaDariFoto, type KunciWarna } from '../lib/warna';
import { AreaFoto, Halaman, JudulLangkah, KepalaLayar, KotakError, LabelStatus, PetunjukKurang, TombolUtama, gayaInputBesar } from '../komponen';
import type { HasilCuci, PropsLayar } from '../navigasi';

export default function Cuci({ pengaturan, pindah, nomorBerikut }: PropsLayar & { nomorBerikut?: number }) {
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
  // Warna mobil: ditebak dari foto, kecuali pegawai sudah memilih sendiri
  const [warna, setWarna] = useState<KunciWarna | ''>('');
  const [warnaOtomatis, setWarnaOtomatis] = useState(false);
  const warnaDipilihRef = useRef(false);
  const fotoTerakhirRef = useRef<string | null>(null);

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
    fotoTerakhirRef.current = f;
    void tebakWarnaDariFoto(f).then((w) => {
      // Abaikan tebakan dari foto sebelumnya kalau pegawai sudah memotret ulang
      if (w && !warnaDipilihRef.current && fotoTerakhirRef.current === f) {
        setWarna(w);
        setWarnaOtomatis(true);
      }
    });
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
      const hasil = await panggil<HasilCuci>('catatCuci', { idKirim, plat, jenis, hargaCustom: hargaKhusus, foto, warna });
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

  const kembali = () => pindah({ nama: 'dashboard' });
  // Perkiraan nomor antrian; nomor pastinya dari server setelah disimpan
  const nomor = nomorBerikut ? <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text2)' }}>No. {nomorDua(nomorBerikut)}</span> : undefined;
  const hargaTampil = jenis === '' ? null
    : jenis === 'custom' ? (hargaKhusus > 0 ? hargaKhusus : null)
    : jenis === 'gratis' ? 0 : pengaturan.harga[jenis];

  // Langkah pertama: foto dulu, plat dibaca otomatis dari foto
  if (!foto) {
    return (
      <Halaman>
        <KepalaLayar kembali={kembali} judul="Mobil masuk" kanan={nomor} />
        <AreaFoto foto={null} onClick={() => void foto_()} judul="Foto mobil" sub="Plat harus kelihatan" />
        <div style={{ fontSize: 13, color: 'var(--text2)', textAlign: 'center' }}>Plat terisi otomatis dari foto</div>
        <KotakError pesan={error} />
        <TombolUtama siap pending={false} onClick={() => void foto_()}>Buka kamera</TombolUtama>
      </Halaman>
    );
  }

  return (
    <Halaman>
      <KepalaLayar kembali={kembali} judul="Mobil masuk" kanan={nomor} />
      <AreaFoto foto={foto} onClick={() => void foto_()} judul="Foto mobil" sub="Plat harus kelihatan" isi={false} tinggi={150} />

      <div className="flex flex-col gap-2">
        <JudulLangkah no={1} teks="Plat" kanan={
          membaca ? <LabelStatus jenis="warning">Membaca...</LabelStatus>
            : platOtomatis !== null && plat === platOtomatis ? <LabelStatus jenis="success">Otomatis</LabelStatus>
            : null
        } />
        <input
          id="plat" type="text" value={plat} aria-label="Plat nomor"
          onChange={(e) => { setPlat(e.target.value.toUpperCase()); setTidakTerbaca(false); }}
          placeholder="DH 1234 AB" autoCapitalize="characters" autoCorrect="off" spellCheck={false}
          style={{ ...gayaInputBesar, height: 64, fontSize: 24, fontWeight: 800, letterSpacing: 2, textAlign: 'center' }}
        />
        {!membaca && platOtomatis !== null && plat === platOtomatis && (
          <div style={{ fontSize: 13, color: 'var(--text2)' }}>Periksa lagi. Ketuk untuk membetulkan.</div>
        )}
        {!membaca && tidakTerbaca && (
          <div style={{ fontSize: 13, color: 'var(--text2)' }}>Plat tidak terbaca. Ketik manual.</div>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <JudulLangkah no={2} teks="Warna" kanan={
          warna ? (
            <span className="flex items-center gap-2" style={{ fontSize: 13, fontWeight: 700, color: 'var(--text2)' }}>
              {warnaOtomatis && <LabelStatus jenis="success">Otomatis</LabelStatus>}
              {infoWarna(warna)?.label}
            </span>
          ) : <span style={{ fontSize: 13, color: 'var(--text2)' }}>Pilih warna</span>
        } />
        <div className="flex items-center justify-between" role="radiogroup" aria-label="Warna mobil">
          {WARNA.map((w) => {
            const aktif = warna === w.kunci;
            return (
              <button
                key={w.kunci} type="button" role="radio" aria-checked={aktif} aria-label={w.label}
                onClick={() => { warnaDipilihRef.current = true; setWarna(w.kunci); setWarnaOtomatis(false); }}
                className="flex items-center justify-center" style={{ width: 44, height: 44 }}
              >
                <span style={{
                  width: 34, height: 34, borderRadius: 99, background: w.hex, border: '1px solid rgba(0,0,0,0.18)',
                  boxShadow: aktif ? '0 0 0 3px var(--bg), 0 0 0 5px var(--primary)' : 'none',
                }} />
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <JudulLangkah no={3} teks="Jenis cuci" />
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(JENIS_LAYANAN) as JenisLayanan[]).map((k) => {
            const aktif = jenis === k;
            const harga = k === 'custom' || k === 'gratis' ? null : pengaturan.harga[k];
            // Harga tetap yang belum diisi owner pasti ditolak server, jadi tidak bisa dipilih
            const belumDiatur = k !== 'custom' && k !== 'gratis' && !(Number(harga) > 0);
            return (
              <button
                key={k} type="button" onClick={() => setJenis(k)} aria-pressed={aktif} disabled={belumDiatur}
                className={k === 'gratis' ? 'text-left col-span-2' : 'text-left'}
                style={{ minHeight: 64, padding: '10px 14px', borderRadius: 16, border: aktif ? '2px solid var(--primary)' : '1px solid var(--border)', background: aktif ? '#EEF3FF' : '#fff', opacity: belumDiatur ? 0.5 : 1 }}
              >
                <div style={{ fontSize: 16, fontWeight: 700, color: aktif ? 'var(--primary)' : 'var(--text)' }}>{JENIS_LAYANAN[k]}</div>
                <div style={{ fontSize: 13, color: 'var(--text2)' }}>{k === 'gratis' ? 'Rp0, tanpa bagi hasil' : k === 'custom' ? 'Isi sendiri' : belumDiatur ? 'Harga belum diatur owner' : rupiah(harga!)}</div>
              </button>
            );
          })}
        </div>
        {jenis === 'custom' && (
          <input
            type="text" inputMode="numeric" value={hargaCustom} aria-label="Harga khusus (Rp)"
            onChange={(e) => setHargaCustom(e.target.value.replace(/\D/g, ''))} placeholder="Harga (Rp)"
            style={gayaInputBesar}
          />
        )}
        {jenis === 'custom' && lewatBatas && (
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--danger)' }}>
            Paling besar {rupiah(pengaturan.hargaCustomMaks)}. Kalau memang lebih, minta owner menaikkan batasnya.
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2" style={{ marginTop: 'auto' }}>
        <KotakError pesan={error} />
        <TombolUtama siap={siap} pending={pending} onClick={() => void simpan()}>
          {hargaTampil === null ? 'Simpan' : `Simpan · ${rupiah(hargaTampil)}`}
        </TombolUtama>
        <PetunjukKurang kurang={siap || pending || membaca ? [] : kurang} />
      </div>
    </Halaman>
  );
}
