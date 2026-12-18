import { useCallback, useEffect, useRef, useState } from 'react';
import { BAGI_BAWAAN, panggil, pesanError } from '../lib/api';
import { hitungUpahPerPegawai } from '../lib/upah';
import { geserTanggal, jamWita, labelTanggal, tanggalWita } from '../lib/waktu';
import { labelJenis, rupiah } from '../lib/harga';
import { idDrive } from '../lib/foto';
import { FotoBesar, GambarKecil, Halaman, KotakError, TombolTeks } from '../komponen';
import { EVENT_KEMBALI, type PropsLayar } from '../navigasi';
import KartuPajak from './KartuPajak';

type DataAdmin = {
  tanggal: string;
  hariIni: string;
  pegawai: { username: string; nama: string }[];
  absensi: {
    username: string; nama: string; waktu_checkin: string | null; waktu_checkout: string | null;
    checkout_manual: boolean; status_lokasi: string; foto_stok_kopi: string | null;
  }[];
  transaksi: {
    id: string; nomor_antrian: number; plat_nomor: string; jenis_layanan: string; harga: number;
    bagian_pegawai: number; bagian_owner: number; bagian_kas: number; waktu_masuk: string | null;
    dicatat_oleh: string; foto_url: string | null;
  }[];
  belanja: { id: string; kategori: string; nominal: number; keterangan: string; waktu: string | null; dicatat_oleh: string; foto_struk: string | null }[];
  saldoKas: number;
};

const kartu = { background: '#fff', border: '1px solid var(--border)', borderRadius: 16, padding: 16 } as const;
const baris = { padding: '8px 0', borderBottom: '1px solid var(--border)' } as const;
const FOTO_PER_MINTA = 20; // sama dengan MAKS_FOTO_PER_MINTA di Code.gs

type HasilFoto = { foto: Record<string, string> };

// Gambar mini dari server (foto di Drive tidak publik). Disimpan selama layar admin terbuka.
function useGambarMini(d: DataAdmin | null) {
  const [mini, setMini] = useState<Record<string, string>>({});
  const diminta = useRef(new Set<string>());

  useEffect(() => {
    if (!d) return;
    const urls = [...d.absensi.map((a) => a.foto_stok_kopi), ...d.transaksi.map((t) => t.foto_url), ...d.belanja.map((b) => b.foto_struk)];
    const ids = [...new Set(urls.map(idDrive).filter((x): x is string => !!x && !diminta.current.has(x)))];
    if (ids.length === 0) return;
    ids.forEach((id) => diminta.current.add(id));
    for (let i = 0; i < ids.length; i += FOTO_PER_MINTA) {
      const bagian = ids.slice(i, i + FOTO_PER_MINTA);
      panggil<HasilFoto>('foto', { ids: bagian })
        .then((h) => setMini((m) => ({ ...m, ...h.foto })))
        // Gagal (mis. sinyal putus): boleh diminta lagi saat muat ulang
        .catch(() => bagian.forEach((id) => diminta.current.delete(id)));
    }
  }, [d]);

  return mini;
}

function useFotoBesar() {
  const [id, setId] = useState<string | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let batal = false;
    setSrc(null);
    setError(null);
    panggil<HasilFoto>('foto', { ids: [id], ukuran: 'besar' })
      .then((h) => { if (!batal) h.foto[id] ? setSrc(h.foto[id]) : setError('Foto sudah tidak ada (dihapus otomatis).'); })
      .catch((e) => { if (!batal) setError(pesanError(e)); });
    // Tombol kembali Android menutup foto, bukan keluar dari aplikasi
    const kembali = (e: Event) => { e.preventDefault(); setId(null); };
    window.addEventListener(EVENT_KEMBALI, kembali);
    return () => {
      batal = true;
      window.removeEventListener(EVENT_KEMBALI, kembali);
    };
  }, [id]);

  return { id, src, error, buka: (url: string | null) => setId(idDrive(url)), tutup: () => setId(null) };
}

export default function Admin({ sesi, pengaturan, keluar }: PropsLayar) {
  const [tanggal, setTanggal] = useState(tanggalWita());
  const [data, setData] = useState<DataAdmin | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [muatUlang, setMuatUlang] = useState(0);

  const muat = useCallback(async (tgl: string) => {
    setMemuat(true);
    setError(null);
    try {
      setData(await panggil<DataAdmin>('admin', { tanggal: tgl }));
    } catch (e) {
      setError(pesanError(e));
    } finally {
      setMemuat(false);
    }
  }, []);

  useEffect(() => {
    void muat(tanggal);
  }, [muat, tanggal]);

  const hariIni = data?.hariIni ?? tanggalWita();
  const d = data && data.tanggal === tanggal ? data : null;
  const mini = useGambarMini(d);
  const fotoBesar = useFotoBesar();

  return (
    <Halaman lebar={960}>
      <div className="flex items-center justify-between gap-3">
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 12, color: 'var(--text2)' }}>Cuci Mobil Le-Deke · Owner</div>
          <div className="truncate" style={{ fontSize: 20, fontWeight: 800 }}>Halo, {sesi.nama}</div>
        </div>
        <div className="flex items-center gap-4" style={{ flexShrink: 0 }}>
          <TombolTeks disabled={memuat} onClick={() => { void muat(tanggal); setMuatUlang((n) => n + 1); }}>{memuat ? 'Memuat...' : 'Muat ulang'}</TombolTeks>
          <TombolTeks onClick={keluar}>Keluar</TombolTeks>
        </div>
      </div>

      <div className="flex items-center justify-between" style={kartu}>
        <button type="button" aria-label="Hari sebelumnya" onClick={() => setTanggal(geserTanggal(tanggal, -1))} style={{ fontWeight: 700, width: 44, height: 44, fontSize: 22 }}>‹</button>
        <div className="text-center" style={{ minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>{labelTanggal(tanggal)}</div>
          {tanggal !== hariIni && (
            <button type="button" onClick={() => setTanggal(hariIni)} style={{ fontSize: 12, color: 'var(--primary)', fontWeight: 600 }}>Kembali ke hari ini</button>
          )}
        </div>
        <button
          type="button" aria-label="Hari berikutnya" disabled={tanggal >= hariIni} onClick={() => setTanggal(geserTanggal(tanggal, 1))}
          style={{ fontWeight: 700, width: 44, height: 44, fontSize: 22, color: tanggal >= hariIni ? '#C9C4B6' : undefined }}
        >›</button>
      </div>

      <KotakError pesan={error} />
      {!d ? (
        !error && <div style={{ fontSize: 13, color: 'var(--text2)', textAlign: 'center', padding: 24 }}>Memuat data...</div>
      ) : (
        <IsiAdmin d={d} mini={mini} bukaFoto={fotoBesar.buka} bagi={pengaturan.bagi ?? BAGI_BAWAAN} />
      )}
      <KartuPajak bulan={tanggal.slice(0, 7)} muatUlang={muatUlang} />
      {fotoBesar.id && <FotoBesar src={fotoBesar.src} error={fotoBesar.error} onTutup={fotoBesar.tutup} />}
    </Halaman>
  );
}

function IsiAdmin({ d, mini, bukaFoto, bagi }: {
  d: DataAdmin; mini: Record<string, string>; bukaFoto: (url: string | null) => void; bagi: { pegawai: number; owner: number; kas: number };
}) {
  const persen = (x: number) => `${Math.round(x * 100)}%`;
  const gambar = (url: string | null) => mini[idDrive(url) ?? ''] ?? null;
  const total = d.transaksi.reduce((s, t) => s + t.harga, 0);
  const totalPegawai = d.transaksi.reduce((s, t) => s + t.bagian_pegawai, 0);
  const totalOwner = d.transaksi.reduce((s, t) => s + t.bagian_owner, 0);
  const totalKas = d.transaksi.reduce((s, t) => s + t.bagian_kas, 0);
  const totalBelanja = d.belanja.reduce((s, b) => s + b.nominal, 0);
  const upah = hitungUpahPerPegawai(d.transaksi, d.absensi);
  const tidakTerbagi = totalPegawai - [...upah.values()].reduce((s, v) => s + v, 0);

  // Pegawai aktif + siapa pun yang absen hari itu (mis. pegawai yang sudah dinonaktifkan)
  const daftarPegawai = [...d.pegawai];
  for (const a of d.absensi) {
    if (!daftarPegawai.some((p) => p.username === a.username)) daftarPegawai.push({ username: a.username, nama: a.nama });
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div style={{ ...kartu, background: 'var(--primary)', color: '#fff', border: 'none' }}>
          <div style={{ fontSize: 12, opacity: 0.85 }}>Pemasukan</div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>{rupiah(total)}</div>
          <div style={{ fontSize: 12, opacity: 0.85 }}>{d.transaksi.length} mobil</div>
        </div>
        <div style={kartu}>
          <div style={{ fontSize: 12, color: 'var(--text2)' }}>Bagian Owner ({persen(bagi.owner)})</div>
          <div style={{ fontSize: 20, fontWeight: 800 }}>{rupiah(totalOwner)}</div>
        </div>
        <div style={kartu}>
          <div style={{ fontSize: 12, color: 'var(--text2)' }}>Upah Pegawai ({persen(bagi.pegawai)})</div>
          <div style={{ fontSize: 20, fontWeight: 800 }}>{rupiah(totalPegawai)}</div>
        </div>
        <div style={kartu}>
          <div style={{ fontSize: 12, color: 'var(--text2)' }}>Kas masuk ({persen(bagi.kas)})</div>
          <div style={{ fontSize: 20, fontWeight: 800 }}>{rupiah(totalKas)}</div>
          <div style={{ fontSize: 12, color: 'var(--text2)' }}>Belanja {rupiah(totalBelanja)}</div>
        </div>
      </div>

      <div className="flex items-center justify-between" style={{ ...kartu, background: '#F1F8F3' }}>
        <div>
          <div style={{ fontSize: 12, color: 'var(--text2)' }}>Saldo kas total (semua hari)</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--success)' }}>{rupiah(d.saldoKas)}</div>
        </div>
        <div style={{ fontSize: 12, color: 'var(--text2)', textAlign: 'right' }}>Kas masuk dikurangi semua belanja</div>
      </div>

      {tidakTerbagi > 0.5 && (
        <div style={{ fontSize: 12, color: 'var(--warning)', background: 'var(--warning-bg)', padding: '8px 12px', borderRadius: 8 }}>
          {rupiah(tidakTerbagi)} dari upah pegawai belum terbagi ke siapa pun, karena mobil dicatat saat tidak ada pegawai aktif (belum check-in atau sudah menekan Pulang).
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <div style={kartu}>
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 10 }}>Kehadiran Pegawai</div>
          <div className="flex flex-col gap-2">
            {daftarPegawai.map((p) => {
              const a = d.absensi.find((x) => x.username === p.username);
              const hadir = Boolean(a?.waktu_checkin);
              const sesuai = a?.status_lokasi === 'sesuai';
              return (
                <div key={p.username} className="flex items-center gap-3" style={baris}>
                  <GambarKecil src={hadir ? gambar(a!.foto_stok_kopi) : null} onClick={() => bukaFoto(a!.foto_stok_kopi)} alt="Foto stok kopi" />
                  <div className="flex-grow">
                    <div style={{ fontSize: 14, fontWeight: 700 }}>{p.nama}</div>
                    <div style={{ fontSize: 12, color: 'var(--text2)' }}>
                      {hadir
                        ? `Masuk ${jamWita(a!.waktu_checkin)}` + (a!.waktu_checkout ? ` · pulang ${jamWita(a!.waktu_checkout)}${a!.checkout_manual ? ' (manual)' : ''}` : '')
                        : 'Belum hadir'}
                    </div>
                  </div>
                  <div className="text-right">
                    {hadir && (
                      <div style={{
                        fontSize: 12, fontWeight: 700, padding: '2px 8px', borderRadius: 99, display: 'inline-block', whiteSpace: 'nowrap',
                        color: sesuai ? 'var(--success)' : 'var(--danger)', background: sesuai ? 'var(--success-bg)' : 'var(--danger-bg)',
                      }}>
                        {sesuai ? 'Di lokasi' : 'Di luar radius'}
                      </div>
                    )}
                    <div style={{ fontSize: 12, fontWeight: 700, marginTop: 2 }}>{rupiah(upah.get(p.username) ?? 0)}</div>
                  </div>
                </div>
              );
            })}
            {daftarPegawai.length === 0 && <div style={{ fontSize: 13, color: 'var(--text2)' }}>Belum ada pegawai aktif.</div>}
          </div>
        </div>

        <div style={kartu}>
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 10 }}>Mobil ({d.transaksi.length})</div>
          <div className="flex flex-col gap-2">
            {d.transaksi.map((t) => {
              const jam = jamWita(t.waktu_masuk);
              return (
                <div key={t.id} className="flex items-center gap-3" style={baris}>
                  <GambarKecil src={gambar(t.foto_url)} onClick={() => bukaFoto(t.foto_url)} alt={`Foto ${t.plat_nomor}`} />
                  <div className="flex-grow">
                    <div style={{ fontSize: 14, fontWeight: 700 }}>#{t.nomor_antrian} · {t.plat_nomor}</div>
                    <div style={{ fontSize: 12, color: 'var(--text2)' }}>
                      {labelJenis(t.jenis_layanan)} · {jam}{t.dicatat_oleh ? ` · ${t.dicatat_oleh}` : ''}
                    </div>
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>{rupiah(t.harga)}</div>
                </div>
              );
            })}
            {d.transaksi.length === 0 && <div style={{ fontSize: 13, color: 'var(--text2)' }}>Belum ada mobil pada tanggal ini.</div>}
          </div>
        </div>
      </div>

      <div style={kartu}>
        <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 10 }}>Belanja ({d.belanja.length}) · {rupiah(totalBelanja)}</div>
        <div className="flex flex-col gap-2">
          {d.belanja.map((b) => (
            <div key={b.id} className="flex items-center gap-3" style={baris}>
              <GambarKecil src={gambar(b.foto_struk)} onClick={() => bukaFoto(b.foto_struk)} alt="Foto struk/barang" />
              <div className="flex-grow">
                <div style={{ fontSize: 14, fontWeight: 700 }}>{b.keterangan}</div>
                <div style={{ fontSize: 12, color: 'var(--text2)' }}>
                  {b.kategori} · {jamWita(b.waktu)}{b.dicatat_oleh ? ` · ${b.dicatat_oleh}` : ''}
                </div>
              </div>
              <div style={{ fontSize: 13, fontWeight: 700 }}>{rupiah(b.nominal)}</div>
            </div>
          ))}
          {d.belanja.length === 0 && <div style={{ fontSize: 13, color: 'var(--text2)' }}>Belum ada belanja pada tanggal ini.</div>}
        </div>
      </div>

      <div style={{ fontSize: 12, color: 'var(--text2)', textAlign: 'center' }}>
        Upah dihitung dari jam check-in sampai pegawai menekan Pulang. Foto dihapus otomatis setelah 60 hari; datanya tetap tersimpan di Google Sheets.
      </div>
    </>
  );
}
