import { useState } from 'react';
import { panggil, pesanError } from '../lib/api';
import { ambilFoto } from '../lib/foto';
import { JENIS_LAYANAN, rupiah, type JenisLayanan } from '../lib/harga';
import { Halaman, Judul, KotakError, KotakFoto, TombolTeks, TombolUtama, gayaInput, gayaLabel } from '../komponen';
import type { HasilCuci, PropsLayar } from '../navigasi';

export default function Cuci({ pengaturan, pindah }: PropsLayar) {
  const [plat, setPlat] = useState('');
  const [jenis, setJenis] = useState<JenisLayanan | ''>('');
  const [hargaCustom, setHargaCustom] = useState('');
  const [foto, setFoto] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function foto_() {
    setError(null);
    try {
      const f = await ambilFoto();
      if (f) setFoto(f);
    } catch (e) {
      setError(pesanError(e));
    }
  }

  async function simpan() {
    setPending(true);
    setError(null);
    try {
      const hasil = await panggil<HasilCuci>('catatCuci', { plat, jenis, hargaCustom: Number(hargaCustom), foto });
      pindah({ nama: 'berhasil', hasil });
    } catch (e) {
      setError(pesanError(e));
      setPending(false);
    }
  }

  const hargaOk = jenis !== 'custom' || Number(hargaCustom) > 0;
  const siap = plat.trim().length >= 3 && jenis !== '' && hargaOk && Boolean(foto);

  return (
    <Halaman>
      <Judul teks="Catat Mobil" kanan={<TombolTeks onClick={() => pindah({ nama: 'dashboard' })}>Batal</TombolTeks>} />

      <div className="flex flex-col gap-1.5">
        <label htmlFor="plat" style={gayaLabel}>Plat Nomor</label>
        <input
          id="plat" type="text" value={plat}
          onChange={(e) => setPlat(e.target.value.toUpperCase())}
          placeholder="DH 1234 AB" autoCapitalize="characters" autoCorrect="off" spellCheck={false}
          style={{ ...gayaInput, height: 52, fontSize: 20, fontWeight: 700, letterSpacing: 1 }}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <div style={gayaLabel}>Jenis Cuci</div>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(JENIS_LAYANAN) as JenisLayanan[]).map((k) => {
            const aktif = jenis === k;
            const harga = k === 'custom' ? null : pengaturan.harga[k];
            return (
              <button
                key={k} type="button" onClick={() => setJenis(k)} className="rounded-xl text-left"
                style={{ padding: '12px 14px', border: aktif ? '2px solid var(--primary)' : '1px solid var(--border)', background: aktif ? '#EEF3FF' : '#fff' }}
              >
                <div style={{ fontSize: 14, fontWeight: 700 }}>{JENIS_LAYANAN[k]}</div>
                <div style={{ fontSize: 13, color: 'var(--text2)' }}>{harga ? rupiah(harga) : 'Isi sendiri'}</div>
              </button>
            );
          })}
        </div>
        {jenis === 'custom' && (
          <input
            type="number" inputMode="numeric" min={1} value={hargaCustom}
            onChange={(e) => setHargaCustom(e.target.value)} placeholder="Harga (Rp)"
            style={{ ...gayaInput, fontSize: 16 }}
          />
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <div style={gayaLabel}>Foto Mobil (wajib)</div>
        <KotakFoto foto={foto} onClick={() => void foto_()} teks="Ketuk untuk foto mobil" />
      </div>

      <KotakError pesan={error} />
      <TombolUtama siap={siap} pending={pending} onClick={() => void simpan()}>Simpan &amp; Ambil Nomor Antrian</TombolUtama>
    </Halaman>
  );
}
