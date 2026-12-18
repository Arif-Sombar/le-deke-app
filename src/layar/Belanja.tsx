import { useState } from 'react';
import { panggil, pesanError } from '../lib/api';
import { ambilFoto } from '../lib/foto';
import { rupiah } from '../lib/harga';
import { Halaman, Judul, KotakError, KotakFoto, PetunjukKurang, TombolTeks, TombolUtama, gayaInput, gayaLabel } from '../komponen';
import type { PropsLayar } from '../navigasi';

// Belanja sebesar ini atau lebih dikonfirmasi dulu (mencegah salah ketik nol)
const KONFIRMASI_BELANJA = 500000;

export default function Belanja({ pengaturan, pindah }: PropsLayar) {
  // Satu ID per form: kalau tombol Simpan ditekan lagi setelah koneksi putus, server tidak mencatat dua kali
  const [idKirim] = useState(() => crypto.randomUUID());
  const [kategori, setKategori] = useState('');
  const [nominal, setNominal] = useState('');
  const [keterangan, setKeterangan] = useState('');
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

  const angka = Number(nominal);
  const lewatBatas = pengaturan.belanjaMaks > 0 && angka > pengaturan.belanjaMaks;

  async function simpan() {
    if (angka >= KONFIRMASI_BELANJA && !window.confirm(`Belanja ${rupiah(angka)}. Sudah benar?`)) return;
    setPending(true);
    setError(null);
    try {
      await panggil('catatBelanja', { idKirim, kategori, nominal: angka, keterangan, foto });
      pindah({ nama: 'dashboard' });
    } catch (e) {
      setError(pesanError(e));
      setPending(false);
    }
  }

  const siap = kategori !== '' && angka > 0 && !lewatBatas && keterangan.trim().length >= 2 && Boolean(foto);
  const kurang = [
    kategori === '' && 'kategori',
    !(angka > 0) && 'nominal',
    keterangan.trim().length < 2 && 'keterangan',
    !foto && 'foto struk',
  ].filter(Boolean) as string[];

  return (
    <Halaman>
      <Judul teks="Catat Belanja" kanan={<TombolTeks onClick={() => pindah({ nama: 'dashboard' })}>Batal</TombolTeks>} />

      <div style={{ fontSize: 12, color: 'var(--text2)', background: 'var(--warning-bg)', padding: '8px 12px', borderRadius: 8 }}>
        Uang belanja diambil dari kas.
      </div>

      <div className="flex flex-col gap-1.5">
        <div style={gayaLabel}>Kategori</div>
        <div className="flex flex-wrap gap-2">
          {pengaturan.kategoriBelanja.map((k) => {
            const aktif = kategori === k;
            return (
              <button
                key={k} type="button" onClick={() => setKategori(k)} className="rounded-full"
                style={{ padding: '8px 14px', fontSize: 13, fontWeight: 600, border: aktif ? '2px solid var(--primary)' : '1px solid var(--border)', background: aktif ? '#EEF3FF' : '#fff' }}
              >
                {k}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="nominal" style={gayaLabel}>Nominal (Rp)</label>
        <input
          id="nominal" type="text" inputMode="numeric" value={nominal}
          onChange={(e) => setNominal(e.target.value.replace(/\D/g, ''))} placeholder="contoh: 50000"
          style={{ ...gayaInput, height: 52, fontSize: 20, fontWeight: 700 }}
        />
        {angka > 0 && (
          <div style={{ fontSize: 12, fontWeight: 600, color: lewatBatas ? 'var(--danger)' : 'var(--text2)' }}>
            {lewatBatas ? `Paling besar ${rupiah(pengaturan.belanjaMaks)}. Kalau memang lebih, minta owner mencatatnya.` : rupiah(angka)}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="keterangan" style={gayaLabel}>Keterangan (apa yang dibeli)</label>
        <input
          id="keterangan" type="text" value={keterangan}
          onChange={(e) => setKeterangan(e.target.value)} placeholder="contoh: kopi sachet 2 renceng"
          style={gayaInput}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <div style={gayaLabel}>Foto struk / barang (wajib)</div>
        <KotakFoto foto={foto} onClick={() => void foto_()} teks="Foto struk. Kalau tidak ada struk, foto barangnya" />
      </div>

      <KotakError pesan={error} />
      <TombolUtama siap={siap} pending={pending} onClick={() => void simpan()}>Simpan Belanja</TombolUtama>
      <PetunjukKurang kurang={siap || pending ? [] : kurang} />
    </Halaman>
  );
}
