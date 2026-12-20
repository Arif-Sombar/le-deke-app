import type { CSSProperties, ReactNode } from 'react';
import { infoWarna } from './lib/warna';

export const gayaInput: CSSProperties = {
  height: 48,
  border: '1px solid var(--border)',
  padding: '0 14px',
  fontSize: 15,
  background: '#fff',
  borderRadius: 8,
  width: '100%',
};

export const gayaLabel: CSSProperties = { fontSize: 12, fontWeight: 600, color: 'var(--text2)' };

export function Halaman({ children, lebar = 420 }: { children: ReactNode; lebar?: number }) {
  return (
    <div className="w-full min-h-screen flex flex-col" style={{ background: 'var(--bg)', padding: '20px 20px 32px' }}>
      <div className="flex flex-col gap-4 flex-grow" style={{ maxWidth: lebar, margin: '0 auto', width: '100%' }}>
        {children}
      </div>
    </div>
  );
}

export function Judul({ teks, kanan }: { teks: string; kanan?: ReactNode }) {
  return (
    <div className="flex items-center justify-between" style={{ height: 40 }}>
      <div style={{ fontSize: 16, fontWeight: 700 }}>{teks}</div>
      {kanan}
    </div>
  );
}

export function TombolTeks({ onClick, children, disabled = false }: { onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button" onClick={onClick} disabled={disabled}
      style={{ fontSize: 13, fontWeight: 600, color: 'var(--text2)', padding: '8px 0', minHeight: 40, whiteSpace: 'nowrap', opacity: disabled ? 0.6 : 1 }}
    >
      {children}
    </button>
  );
}

export function KotakError({ pesan }: { pesan: string | null | undefined }) {
  if (!pesan) return null;
  return (
    <div role="alert" style={{ fontSize: 13, color: 'var(--danger)', background: 'var(--danger-bg)', padding: '10px 14px', borderRadius: 12 }}>
      {pesan}
    </div>
  );
}

export function TombolUtama({
  siap, pending, onClick, children, teksPending = 'Menyimpan...',
}: { siap: boolean; pending: boolean; onClick: () => void; children: ReactNode; teksPending?: string }) {
  const aktif = siap && !pending;
  return (
    <button
      type="button"
      disabled={!aktif}
      onClick={onClick}
      className="w-full"
      style={{
        height: 56,
        borderRadius: 16,
        flexShrink: 0,
        background: pending ? '#9CA3AF' : siap ? 'var(--primary)' : '#D8D3C7',
        color: siap || pending ? '#fff' : '#6F6856',
        fontWeight: 700,
        fontSize: 16,
      }}
    >
      {pending ? teksPending : children}
    </button>
  );
}

// Di bawah tombol simpan yang belum aktif: sebutkan apa yang masih kurang
export function PetunjukKurang({ kurang }: { kurang: string[] }) {
  if (kurang.length === 0) return null;
  return (
    <div style={{ textAlign: 'center', fontSize: 13, color: 'var(--warning)', fontWeight: 700 }}>
      Belum lengkap: {kurang.join(', ')}
    </div>
  );
}

export function KotakFoto({ foto, onClick, teks }: { foto: string | null; onClick: () => void; teks: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={foto ? 'Ganti foto' : teks}
      className="w-full rounded-2xl flex flex-col items-center justify-center gap-2 relative overflow-hidden"
      style={{
        height: 170,
        border: foto ? 'none' : '2px dashed var(--border)',
        background: foto ? `center / cover no-repeat url(${foto})` : '#fff',
      }}
    >
      {!foto && (
        <>
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="var(--text2)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2Z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text2)', padding: '0 16px' }}>{teks}</div>
        </>
      )}
      {foto && (
        <div className="absolute" style={{ right: 10, bottom: 10, fontSize: 12, fontWeight: 700, color: '#fff', background: 'rgba(0,0,0,0.6)', padding: '4px 10px', borderRadius: 99 }}>
          Ketuk untuk ganti foto
        </div>
      )}
    </button>
  );
}

export function Memuat({ teks = 'Memuat...' }: { teks?: string }) {
  return (
    <div className="w-full min-h-screen flex items-center justify-center" style={{ fontSize: 14, color: 'var(--text2)' }}>
      {teks}
    </div>
  );
}

export function GambarKecil({ src, alt, onClick }: { src: string | null; alt: string; onClick?: () => void }) {
  if (!src) return <div style={{ width: 44, height: 44, borderRadius: 8, background: '#EFEBE0', flexShrink: 0 }} />;
  return (
    <button type="button" onClick={onClick} style={{ flexShrink: 0 }}>
      <img src={src} alt={alt} width={44} height={44} style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 8, background: '#EFEBE0' }} />
    </button>
  );
}

// Foto ukuran penuh di atas layar. Ditutup dengan ketuk di mana saja atau tombol kembali.
export function FotoBesar({ src, error, onTutup }: { src: string | null; error: string | null; onTutup: () => void }) {
  return (
    <div
      onClick={onTutup} role="dialog" aria-modal="true"
      className="flex flex-col items-center justify-center gap-3"
      style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.88)', padding: 16 }}
    >
      {src ? (
        <img src={src} alt="Foto" style={{ maxWidth: '100%', maxHeight: '85vh', objectFit: 'contain', borderRadius: 8 }} />
      ) : (
        <div style={{ color: '#fff', fontSize: 14 }}>{error ?? 'Memuat foto...'}</div>
      )}
      <div style={{ color: '#fff', opacity: 0.7, fontSize: 12 }}>Ketuk untuk menutup</div>
    </div>
  );
}

// ============================================================
// Gaya ringkas (mockup layar 1–12): satu fokus per layar, ukuran huruf 13 / 16 / 24,
// ditambah satu angka utama per layar.
// ============================================================
export const gayaInputBesar: CSSProperties = {
  height: 56,
  border: '1px solid var(--border)',
  padding: '0 16px',
  fontSize: 16,
  background: '#fff',
  borderRadius: 16,
  width: '100%',
};

/** Kepala layar: baris kecil di atas judul, tombol kembali opsional, dan aksi di kanan. */
export function KepalaLayar({ kecil, judul, kanan, kembali }: { kecil?: ReactNode; judul: string; kanan?: ReactNode; kembali?: () => void }) {
  return (
    <div className="flex items-center gap-1" style={{ minHeight: 48 }}>
      {kembali && (
        <button type="button" onClick={kembali} aria-label="Kembali" className="flex items-center justify-center" style={{ width: 44, height: 44, marginLeft: -12, flexShrink: 0 }}>
          <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--text)" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
        </button>
      )}
      <div className="flex-grow" style={{ minWidth: 0 }}>
        {kecil && <div className="truncate" style={{ fontSize: 13, color: 'var(--text2)' }}>{kecil}</div>}
        <h1 className="truncate" style={{ margin: 0, fontSize: 24, fontWeight: 800, letterSpacing: '-0.01em' }}>{judul}</h1>
      </div>
      {kanan && <div className="flex items-center gap-3" style={{ flexShrink: 0 }}>{kanan}</div>}
    </div>
  );
}

/** Tombol besar 56 px. jenis: utama (biru), sukses (hijau), kedua (putih). */
export function TombolBesar({ jenis = 'utama', onClick, children, disabled = false }: {
  jenis?: 'utama' | 'sukses' | 'kedua'; onClick: () => void; children: ReactNode; disabled?: boolean;
}) {
  const warna = jenis === 'utama' ? { background: 'var(--primary)', color: '#fff', border: 'none' }
    : jenis === 'sukses' ? { background: 'var(--success)', color: '#fff', border: 'none' }
    : { background: '#fff', color: 'var(--text)', border: '1px solid var(--border)' };
  return (
    <button
      type="button" onClick={onClick} disabled={disabled} className="w-full flex items-center justify-center gap-2"
      style={{ ...warna, height: 56, borderRadius: 16, fontSize: 16, fontWeight: 700, opacity: disabled ? 0.6 : 1 }}
    >
      {children}
    </button>
  );
}

/** Judul langkah bernomor: ① Plat, ② Jenis cuci, ... */
export function JudulLangkah({ no, teks, kanan }: { no: number; teks: string; kanan?: ReactNode }) {
  return (
    <div className="flex items-center gap-2" style={{ fontSize: 16, fontWeight: 700 }}>
      <span className="flex items-center justify-center" style={{ width: 24, height: 24, borderRadius: 99, background: 'var(--text)', color: '#fff', fontSize: 13, flexShrink: 0 }}>{no}</span>
      {teks}
      {kanan && <span style={{ marginLeft: 'auto' }}>{kanan}</span>}
    </div>
  );
}

/** Pilihan bulat kecil (kategori, nominal cepat). */
export function Chip({ aktif, onClick, children }: { aktif: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button" onClick={onClick} aria-pressed={aktif}
      style={{
        minHeight: 44, padding: '0 16px', borderRadius: 99, fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap',
        border: aktif ? '2px solid var(--primary)' : '1px solid var(--border)', background: aktif ? '#EEF3FF' : '#fff',
        color: aktif ? 'var(--primary)' : 'var(--text)',
      }}
    >
      {children}
    </button>
  );
}

export const IkonKamera = ({ ukuran = 24, warna = '#fff' }: { ukuran?: number; warna?: string }) => (
  <svg aria-hidden="true" width={ukuran} height={ukuran} viewBox="0 0 24 24" fill="none" stroke={warna} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2Z" />
    <circle cx="12" cy="13" r="4" />
  </svg>
);

/** Area foto besar bergaris putus-putus. Mengisi sisa layar kalau `isi` aktif. */
export function AreaFoto({ foto, onClick, judul, sub, isi = true, tinggi = 200 }: {
  foto: string | null; onClick: () => void; judul: string; sub: string; isi?: boolean; tinggi?: number;
}) {
  return (
    <button
      type="button" onClick={onClick} aria-label={foto ? 'Foto ulang' : judul}
      className={`w-full flex flex-col items-center justify-center gap-2 relative overflow-hidden${isi ? ' flex-grow' : ''}`}
      style={{
        minHeight: tinggi, borderRadius: 24,
        border: foto ? 'none' : '2px dashed #B9C8F2',
        background: foto ? `center / cover no-repeat url(${foto})` : '#F3F6FE',
      }}
    >
      {!foto && (
        <>
          <span className="flex items-center justify-center" style={{ width: 64, height: 64, borderRadius: 99, background: 'var(--primary)', marginBottom: 6 }}>
            <IkonKamera ukuran={28} />
          </span>
          <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--primary)' }}>{judul}</span>
          <span style={{ fontSize: 13, color: 'var(--text2)' }}>{sub}</span>
        </>
      )}
      {foto && (
        <span className="absolute flex items-center justify-center" style={{ top: 12, right: 12, width: 44, height: 44, borderRadius: 99, background: 'rgba(0,0,0,0.45)' }}>
          <IkonKamera ukuran={20} />
        </span>
      )}
    </button>
  );
}

/** Label status kecil berwarna: sukses / peringatan / bahaya. */
export function LabelStatus({ jenis, children, onClick }: { jenis: 'success' | 'warning' | 'danger'; children: ReactNode; onClick?: () => void }) {
  const isi = (
    <>
      <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 99, background: `var(--${jenis})`, flexShrink: 0 }} />
      {children}
    </>
  );
  const gaya: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 36, padding: '0 14px', borderRadius: 99, fontSize: 13, fontWeight: 700, color: `var(--${jenis})`, background: `var(--${jenis}-bg)` };
  return onClick ? <button type="button" onClick={onClick} style={gaya}>{isi}</button> : <span style={gaya}>{isi}</span>;
}

/** Ikon mobil sesuai warna mobil (abu muda kalau warnanya belum diketahui). */
export function IkonMobil({ warna, lebar = 64 }: { warna?: string | null; lebar?: number }) {
  const w = infoWarna(warna);
  return (
    <svg role="img" aria-label={w ? `Mobil ${w.label.toLowerCase()}` : 'Mobil'} width={lebar} height={Math.round((lebar * 30) / 64)} viewBox="0 0 64 30" style={{ display: 'block', flexShrink: 0 }}>
      <path d="M3 21.5v-4.2c0-1.6 1-2.8 2.6-3.2l9.4-2.4 7.2-6.1c1.2-1 2.6-1.6 4.2-1.6h13.8c1.9 0 3.6.7 5 2l6.3 5.6 5.6 1.4c1.7.4 2.9 1.9 2.9 3.6v4.9c0 1.1-.9 2-2 2H5c-1.1 0-2-.9-2-2z" fill={w?.hex ?? '#D9D5CB'} stroke="rgba(0,0,0,.28)" strokeWidth={1} />
      <path d="M17.5 12.2l6.2-5.1c.8-.6 1.7-1 2.7-1h5.6v6.1zM35 12.2V6.1h5c1.2 0 2.3.4 3.2 1.2l5.3 4.9z" fill="#CFE3F5" />
      <rect x="57.4" y="15.6" width="3.2" height="2" rx="1" fill="#FFE29A" />
      <rect x="3.6" y="15.8" width="2.4" height="2" rx="1" fill="#E5484D" />
      <circle cx="16" cy="23.5" r="5" fill="#26221D" /><circle cx="16" cy="23.5" r="2" fill="#C9C4B8" />
      <circle cx="48" cy="23.5" r="5" fill="#26221D" /><circle cx="48" cy="23.5" r="2" fill="#C9C4B8" />
    </svg>
  );
}
