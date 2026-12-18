import type { CSSProperties, ReactNode } from 'react';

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
    <div style={{ fontSize: 12, color: 'var(--danger)', background: 'var(--danger-bg)', padding: '8px 12px', borderRadius: 8 }}>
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
      className="w-full rounded-xl"
      style={{
        height: 52,
        background: pending ? '#9CA3AF' : siap ? 'var(--primary)' : '#D8D3C7',
        color: siap || pending ? '#fff' : '#8A8371',
        fontWeight: 700,
        fontSize: 15,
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
    <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--warning)', fontWeight: 700 }}>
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
