import { useEffect, useState } from 'react';
import { panggil, pesanError, type Peran } from '../lib/api';
import { KotakError, gayaInputBesar } from '../komponen';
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

  const label = { fontSize: 13, fontWeight: 700, color: 'var(--text2)' } as const;

  return (
    <div className="w-full min-h-screen flex flex-col" style={{ background: 'var(--bg)', padding: '0 24px 24px' }}>
      <div className="w-full flex flex-col flex-grow" style={{ maxWidth: 400, margin: '0 auto' }}>
        <div className="flex flex-col items-center gap-3" style={{ paddingTop: 96, paddingBottom: 56 }}>
          <div className="flex items-center justify-center" style={{ width: 64, height: 64, borderRadius: 20, background: 'var(--primary)' }}>
            <svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="#fff"><path d="M12 2.7c-.3 0-.6.2-.8.4C9.5 5.4 5.5 10.6 5.5 14.5a6.5 6.5 0 0 0 13 0c0-3.9-4-9.1-5.7-11.4-.2-.2-.5-.4-.8-.4z" /></svg>
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-0.01em' }}>Le-Deke</div>
        </div>

        <form onSubmit={masuk} className="flex flex-col gap-4">
          {pakaiPilihan ? (
            <div className="flex flex-col gap-2">
              <label htmlFor="nama" style={label}>Nama</label>
              <select
                id="nama" value={username} onChange={(e) => setUsername(e.target.value)}
                style={{ ...gayaInputBesar, fontWeight: 600, color: username ? 'var(--text)' : 'var(--text2)' }}
              >
                <option value="" disabled>Pilih nama Anda</option>
                {daftar.map((p) => <option key={p.username} value={p.username}>{p.nama}</option>)}
              </select>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <label htmlFor="username" style={label}>Username</label>
              <input
                id="username" type="text" placeholder={memuatDaftar ? 'Memuat daftar nama...' : 'Ketik username'} value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoCapitalize="none" autoCorrect="off" autoComplete="username" spellCheck={false}
                style={gayaInputBesar}
              />
            </div>
          )}

          <div className="flex flex-col gap-2">
            <label htmlFor="pin" style={label}>PIN</label>
            <input
              id="pin" type="password" inputMode="numeric" placeholder="••••" value={pin}
              onChange={(e) => setPin(e.target.value)}
              style={{ ...gayaInputBesar, letterSpacing: 4 }}
            />
          </div>

          <KotakError pesan={error} />

          <button
            type="submit" disabled={pending}
            style={{ height: 56, borderRadius: 16, background: pending ? '#9CA3AF' : 'var(--primary)', color: '#fff', fontWeight: 700, fontSize: 16, marginTop: 4 }}
          >
            {pending ? 'Memeriksa...' : 'Masuk'}
          </button>

          {daftar.length > 0 && (
            <button type="button" onClick={() => gantiMode(!ketikUsername)} style={{ fontSize: 13, fontWeight: 700, color: 'var(--primary)', minHeight: 44 }}>
              {ketikUsername ? 'Kembali ke pilihan nama' : 'Masuk sebagai owner'}
            </button>
          )}
        </form>

        <div className="text-center" style={{ marginTop: 'auto', paddingTop: 32, fontSize: 13, color: 'var(--text2)', lineHeight: 1.5 }}>
          Lupa PIN? Hubungi owner<br />v{VERSI_NAMA}
        </div>
      </div>
    </div>
  );
}
