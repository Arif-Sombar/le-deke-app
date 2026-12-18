import { VERSI_NAMA } from '../lib/versi';

export default function Update({ linkApk, onCobaLagi }: { linkApk: string; onCobaLagi: () => void }) {
  return (
    <div className="w-full min-h-screen flex flex-col items-center justify-center gap-4 text-center" style={{ background: 'var(--bg)', padding: 28 }}>
      <div className="flex items-center justify-center rounded-full" style={{ width: 80, height: 80, background: '#EEF3FF' }}>
        <svg aria-hidden="true" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 19V5" />
          <path d="m5 12 7-7 7 7" />
        </svg>
      </div>
      <div style={{ fontSize: 20, fontWeight: 800 }}>Ada versi baru aplikasi</div>
      <div style={{ fontSize: 14, color: 'var(--text2)', maxWidth: 300 }}>
        Versi yang terpasang ({VERSI_NAMA}) sudah tidak bisa dipakai. Unduh dan pasang versi terbaru, lalu buka aplikasi lagi.
      </div>
      {linkApk ? (
        <button
          type="button" onClick={() => window.open(linkApk, '_system')} className="rounded-xl w-full"
          style={{ maxWidth: 320, height: 52, background: 'var(--primary)', color: '#fff', fontWeight: 700 }}
        >
          Unduh Versi Terbaru
        </button>
      ) : (
        <div style={{ fontSize: 13, color: 'var(--warning)', fontWeight: 700 }}>Minta file APK terbaru ke owner.</div>
      )}
      <button type="button" onClick={onCobaLagi} style={{ fontSize: 13, fontWeight: 600, color: 'var(--text2)' }}>Coba lagi</button>
    </div>
  );
}
