import { useEffect, useState } from 'react';
import { panggil, pesanError, type Peran } from '../lib/api';
import { KotakError, gayaInput, gayaLabel } from '../komponen';
import { VERSI_NAMA } from '../lib/versi';

type HasilLogin = { token: string; username: string; nama: string; peran: Peran };
type NamaPegawai = { username: string; nama: string };

// Daftar nama disimpan di HP supaya pilihan langsung muncul walau sinyal lambat
const KUNCI_DAFTAR = 'ledeke_daftar_pegawai';
const KUNCI_TERAKHIR = 'ledeke_username_terakhir';

function bacaDaftar(): NamaPegawai[] {
  try {
    const d = JSON.parse(localStorage.getItem(KUNCI_DAFTAR) || '[]');
    return Array.isArray(d) ? d : [];
  } catch {
    return [];
  }
}

export default function Login({ pesanAwal, onMasuk }: { pesanAwal?: string; onMasuk: (h: HasilLogin) => void }) {
  const [daftar, setDaftar] = useState<NamaPegawai[]>(bacaDaftar);
  const [memuatDaftar, setMemuatDaftar] = useState(true);
  // Mode ketik username: untuk owner, atau kalau daftar nama tidak bisa dimuat
  const [ketikUsername, setKetikUsername] = useState(false);
  const [username, setUsername] = useState(() => {
    const terakhir = localStorage.getItem(KUNCI_TERAKHIR) || '';
    return bacaDaftar().some((p) => p.username === terakhir) ? terakhir : '';
  });
  const [pin, setPin] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(pesanAwal ?? null);

  useEffect(() => {
    let batal = false;
    panggil<{ pegawai: NamaPegawai[] }>('daftarPegawai')
      .then((h) => {
        if (batal) return;
        setDaftar(h.pegawai);
        localStorage.setItem(KUNCI_DAFTAR, JSON.stringify(h.pegawai));
      })
      .catch(() => { /* pakai daftar yang tersimpan, atau ketik username */ })
      .finally(() => { if (!batal) setMemuatDaftar(false); });
    return () => { batal = true; };
  }, []);

  const pakaiPilihan = !ketikUsername && daftar.length > 0;

  function gantiMode(ketik: boolean) {
    setKetikUsername(ketik);
    setUsername('');
    setPin('');
    setError(null);
  }

  async function masuk(e: React.FormEvent) {
    e.preventDefault();
    if (!username.trim() || !pin.trim()) {
      setError(pakaiPilihan ? 'Pilih nama Anda dan isi PIN.' : 'Username dan PIN wajib diisi.');
      return;
    }
    setPending(true);
    setError(null);
    try {
      const h = await panggil<HasilLogin>('login', { username, pin });
      if (h.peran === 'pegawai') localStorage.setItem(KUNCI_TERAKHIR, h.username);
      onMasuk(h);
    } catch (err) {
      setError(pesanError(err));
      setPending(false);
    }
  }

  return (
    <div className="w-full min-h-screen flex flex-col items-center" style={{ background: 'var(--bg)', padding: '64px 28px 40px' }}>
      <div className="flex flex-col items-center gap-1.5" style={{ marginBottom: 48 }}>
        <div className="flex items-center justify-center rounded-2xl" style={{ width: 56, height: 56, background: 'var(--primary)' }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 13l2-5a2 2 0 0 1 2-1h10a2 2 0 0 1 2 1l2 5" />
            <path d="M5 13h14v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-5Z" />
            <circle cx="7.5" cy="16.5" r="1" />
            <circle cx="16.5" cy="16.5" r="1" />
          </svg>
        </div>
        <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-0.02em' }}>Le-Deke</div>
        <div style={{ fontSize: 13, color: 'var(--text2)' }}>Cuci Mobil Le-Deke</div>
      </div>

      <form onSubmit={masuk} className="w-full max-w-sm flex flex-col gap-4 rounded-2xl" style={{ background: 'var(--card)', border: '1px solid var(--border)', padding: 24 }}>
        <div style={{ fontSize: 15, fontWeight: 700 }}>Masuk</div>

        {pakaiPilihan ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="nama" style={gayaLabel}>Nama</label>
            <select
              id="nama" value={username} onChange={(e) => setUsername(e.target.value)}
              style={{ ...gayaInput, height: 48, fontSize: 16, fontWeight: 600, color: username ? 'var(--text)' : 'var(--text2)' }}
            >
              <option value="" disabled>Pilih nama Anda</option>
              {daftar.map((p) => <option key={p.username} value={p.username}>{p.nama}</option>)}
            </select>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="username" style={gayaLabel}>Username</label>
            <input
              id="username" type="text" placeholder={memuatDaftar ? 'Memuat daftar nama...' : 'Ketik username'} value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoCapitalize="none" autoCorrect="off" autoComplete="username" spellCheck={false}
              style={{ ...gayaInput, height: 44, fontSize: 14 }}
            />
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="pin" style={gayaLabel}>PIN</label>
          <input
            id="pin" type="password" inputMode="numeric" placeholder="••••" value={pin}
            onChange={(e) => setPin(e.target.value)}
            style={{ ...gayaInput, height: 44, fontSize: 14 }}
          />
        </div>

        <KotakError pesan={error} />

        <button
          type="submit" disabled={pending} className="rounded-xl"
          style={{ height: 48, background: pending ? '#9CA3AF' : 'var(--primary)', color: '#fff', fontWeight: 700, fontSize: 14, marginTop: 4 }}
        >
          {pending ? 'Memeriksa...' : 'Masuk'}
        </button>
      </form>

      {daftar.length > 0 && (
        <button type="button" onClick={() => gantiMode(!ketikUsername)} style={{ marginTop: 20, fontSize: 13, fontWeight: 600, color: 'var(--primary)', padding: '10px 12px' }}>
          {ketikUsername ? 'Kembali ke pilihan nama' : 'Masuk sebagai owner'}
        </button>
      )}
      <div style={{ marginTop: daftar.length > 0 ? 4 : 20, fontSize: 12, color: 'var(--text2)' }}>Lupa PIN? Hubungi owner toko.</div>
      <div style={{ marginTop: 6, fontSize: 11, color: 'var(--text2)' }}>Versi {VERSI_NAMA}</div>
    </div>
  );
}
