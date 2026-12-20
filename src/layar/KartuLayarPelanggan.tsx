import { useMemo, useState } from 'react';
import { alamatHalaman, pesanError } from '../lib/api';
import { bagikanBerkas } from '../lib/pdf';
import { buatPoster, modulQr } from '../lib/poster';
import { KotakError, TombolBesar } from '../komponen';

// Halaman antrian untuk pelanggan (QR poster) dan papan TV. Keduanya dibuka dari Web App yang sama.
export default function KartuLayarPelanggan() {
  const urlHp = alamatHalaman('antrian');
  const urlTv = alamatHalaman('tv');
  const qr = useMemo(() => (urlHp ? modulQr(urlHp) : null), [urlHp]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!urlHp || !urlTv || !qr) return null;

  async function bagikan() {
    setPending(true);
    setError(null);
    try {
      await bagikanBerkas('Poster-antrian-Le-Deke.png', await buatPoster(urlHp!), 'image/png', 'Simpan atau cetak poster');
    } catch (e) {
      setError(pesanError(e));
    } finally {
      setPending(false);
    }
  }

  return (
    <div style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: 20, padding: 16 }} className="flex flex-col gap-3">
      <div>
        <div style={{ fontSize: 16, fontWeight: 700 }}>Layar pelanggan</div>
        <div style={{ fontSize: 13, color: 'var(--text2)' }}>
          Pelanggan memindai QR ini untuk melihat nomor antrian dan perkiraan waktu. Yang tampil hanya nomor dan warna mobil, tanpa plat.
        </div>
      </div>
      <div className="flex items-center gap-4">
        <svg role="img" aria-label="QR halaman antrian" viewBox={`-2 -2 ${qr.length + 4} ${qr.length + 4}`} width={120} height={120} style={{ flexShrink: 0, background: '#fff' }} shapeRendering="crispEdges">
          {qr.flatMap((baris, r) => baris.map((hitam, k) => (hitam ? <rect key={`${r}-${k}`} x={k} y={r} width={1} height={1} fill="#0E1838" /> : null)))}
        </svg>
        <div className="flex flex-col gap-1" style={{ fontSize: 13, color: 'var(--text2)' }}>
          <span>Cetak poster, tempel di ruang tunggu.</span>
          <span>Papan TV: buka alamat papan di browser TV atau laptop, lalu layar penuh.</span>
        </div>
      </div>
      <KotakError pesan={error} />
      <TombolBesar jenis="utama" disabled={pending} onClick={() => void bagikan()}>{pending ? 'Membuat poster...' : 'Bagikan poster QR'}</TombolBesar>
      <div className="grid grid-cols-2 gap-2">
        <TombolBesar jenis="kedua" onClick={() => window.open(urlHp!, '_system')}>Lihat halaman</TombolBesar>
        <TombolBesar jenis="kedua" onClick={() => window.open(urlTv!, '_system')}>Buka papan TV</TombolBesar>
      </div>
    </div>
  );
}
