import { useState } from 'react';
import { panggil, pesanError } from '../lib/api';
import { ambilFoto } from '../lib/foto';
import { rupiah } from '../lib/harga';
import { AreaFoto, Chip, Halaman, JudulLangkah, KepalaLayar, KotakError, PetunjukKurang, TombolUtama, gayaInputBesar } from '../komponen';
import type { PropsLayar } from '../navigasi';

// Belanja sebesar ini atau lebih dikonfirmasi dulu (mencegah salah ketik nol)
const KONFIRMASI_BELANJA = 500000;
// Tombol nominal cepat
const NOMINAL_CEPAT = [10000, 20000, 50000, 100000];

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
      pindah({ nama: 'dashboard', pesan: `Belanja ${rupiah(angka)} tersimpan.` });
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
      <KepalaLayar
        kembali={() => pindah({ nama: 'dashboard' })} judul="Belanja"
        kanan={<span style={{ fontSize: 13, fontWeight: 700, color: 'var(--warning)', background: 'var(--warning-bg)', padding: '6px 12px', borderRadius: 99 }}>dari kas</span>}
      />

      <div className="flex flex-col gap-2">
        <JudulLangkah no={1} teks="Untuk apa" />
        <div className="flex flex-wrap gap-2">
          {pengaturan.kategoriBelanja.map((k) => (
            <Chip key={k} aktif={kategori === k} onClick={() => setKategori(k)}>{k}</Chip>
          ))}
        </div>
        <input
          id="keterangan" type="text" value={keterangan} aria-label="Keterangan (apa yang dibeli)"
          onChange={(e) => setKeterangan(e.target.value)} placeholder="Apa yang dibeli? mis. kopi sachet 2 renceng"
          style={gayaInputBesar}
        />
      </div>

      <div className="flex flex-col gap-2">
        <JudulLangkah no={2} teks="Berapa" />
        <div className="flex items-center" style={{ ...gayaInputBesar, height: 64, gap: 8 }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text2)' }}>Rp</span>
          <input
            id="nominal" type="text" inputMode="numeric" aria-label="Nominal (Rp)"
            value={angka > 0 ? angka.toLocaleString('id-ID') : ''}
            onChange={(e) => setNominal(e.target.value.replace(/\D/g, '').replace(/^0+/, ''))} placeholder="0"
            style={{ flexGrow: 1, minWidth: 0, height: '100%', border: 'none', outline: 'none', background: 'transparent', fontSize: 24, fontWeight: 800 }}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {NOMINAL_CEPAT.map((n) => (
            <Chip key={n} aktif={angka === n} onClick={() => setNominal(String(n))}>{n / 1000}rb</Chip>
          ))}
        </div>
        {lewatBatas && (
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--danger)' }}>
            Paling besar {rupiah(pengaturan.belanjaMaks)}. Kalau memang lebih, minta owner mencatatnya.
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2 flex-grow">
        <JudulLangkah no={3} teks="Foto struk" />
        <AreaFoto foto={foto} onClick={() => void foto_()} judul="Ketuk untuk memotret" sub="Tidak ada struk? Foto barangnya" tinggi={160} />
      </div>

      <KotakError pesan={error} />
      <TombolUtama siap={siap} pending={pending} onClick={() => void simpan()}>
        {angka > 0 ? `Simpan · ${rupiah(angka)}` : 'Simpan'}
      </TombolUtama>
      <PetunjukKurang kurang={siap || pending ? [] : kurang} />
    </Halaman>
  );
}
