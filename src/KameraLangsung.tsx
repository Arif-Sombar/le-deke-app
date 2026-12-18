import { useEffect, useRef, useState } from 'react';
import { EVENT_KEMBALI } from './navigasi';

const SISI_MAKS = 1280;
const KUALITAS = 0.7;

// Kamera di dalam aplikasi: foto hanya bisa diambil langsung saat itu (tidak ada pilihan galeri).
// Di bagian bawah foto dicetak keterangan (nama, jam, lokasi) supaya foto lama tidak bisa dipakai ulang.
export default function KameraLangsung({ keterangan, onAmbil, onBatal }: {
  keterangan: () => string[];
  onAmbil: (dataUrl: string) => void;
  onBatal: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [siap, setSiap] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let batal = false;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false })
      .then(async (s) => {
        if (batal) { s.getTracks().forEach((t) => t.stop()); return; }
        stream = s;
        if (video.current) {
          video.current.srcObject = s;
          await video.current.play();
          setSiap(true);
        }
      })
      .catch((e: unknown) => {
        const nama = e instanceof DOMException ? e.name : '';
        setError(nama === 'NotAllowedError'
          ? 'Izin kamera ditolak. Buka pengaturan izin aplikasi Le-Deke, lalu izinkan Kamera.'
          : 'Kamera tidak bisa dibuka. Tutup aplikasi lain yang memakai kamera, lalu coba lagi.');
      });
    const kembali = (e: Event) => { e.preventDefault(); onBatal(); };
    window.addEventListener(EVENT_KEMBALI, kembali);
    return () => {
      batal = true;
      stream?.getTracks().forEach((t) => t.stop());
      window.removeEventListener(EVENT_KEMBALI, kembali);
    };
  }, [onBatal]);

  function jepret() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const skala = Math.min(1, SISI_MAKS / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(v.videoWidth * skala);
    c.height = Math.round(v.videoHeight * skala);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(v, 0, 0, c.width, c.height);
    // Keterangan di bawah foto
    const baris = keterangan();
    const ukuran = Math.max(14, Math.round(c.width / 40));
    const tinggi = Math.round(ukuran * 1.35);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, c.height - tinggi * baris.length - ukuran * 0.6, c.width, tinggi * baris.length + ukuran * 0.6);
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${ukuran}px sans-serif`;
    ctx.textBaseline = 'bottom';
    baris.forEach((t, i) => ctx.fillText(t, ukuran * 0.6, c.height - ukuran * 0.3 - tinggi * (baris.length - 1 - i)));
    onAmbil(c.toDataURL('image/jpeg', KUALITAS));
  }

  return (
    <div className="flex flex-col" style={{ position: 'fixed', inset: 0, zIndex: 50, background: '#000' }}>
      <video ref={video} playsInline muted style={{ flexGrow: 1, minHeight: 0, width: '100%', objectFit: 'cover' }} />
      {error && (
        <div style={{ position: 'absolute', top: '40%', left: 24, right: 24, color: '#fff', textAlign: 'center', fontSize: 14 }}>{error}</div>
      )}
      <div className="flex items-center justify-between" style={{ padding: '18px 28px 28px', background: '#000' }}>
        <button type="button" onClick={onBatal} style={{ color: '#fff', fontWeight: 600, fontSize: 15, width: 64, textAlign: 'left' }}>Batal</button>
        <button
          type="button" onClick={jepret} disabled={!siap} aria-label="Ambil foto"
          style={{ width: 72, height: 72, borderRadius: 99, border: '4px solid #fff', background: siap ? '#fff' : '#555', boxShadow: 'inset 0 0 0 4px #000' }}
        />
        <div style={{ width: 64 }} />
      </div>
    </div>
  );
}
