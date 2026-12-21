import { useCallback, useEffect, useRef, useState } from 'react';
import { BAGI_BAWAAN, panggil, pesanError } from '../lib/api';
import { hitungUpahPerPegawai } from '../lib/upah';
import { geserTanggal, jamWita, labelTanggal, tanggalWita } from '../lib/waktu';
import { labelJenis, rupiah } from '../lib/harga';
import { idDrive } from '../lib/foto';
import { FotoBesar, GambarKecil, Halaman, IkonMobil, KepalaLayar, KotakError, TombolBesar, TombolTeks } from '../komponen';
import { EVENT_KEMBALI, type PropsLayar } from '../navigasi';
import KartuGaji from './KartuGaji';
import KartuPajak from './KartuPajak';
import KartuLayarPelanggan from './KartuLayarPelanggan';
import KartuAnalisis from './KartuAnalisis';
import KartuCuacaHari from './KartuCuacaHari';
import type { RingkasCuaca } from '../lib/cuaca';

type DataAdmin = {
  tanggal: string;
  hariIni: string;
  pegawai: { username: string; nama: string }[];
  absensi: {
    username: string; nama: string; waktu_checkin: string | null; waktu_checkout: string | null;
    checkout_manual: boolean; status_lokasi: string; foto_stok_kopi: string | null; pulang_otomatis?: string | null;
  }[];
  transaksi: {
    id: string; nomor_antrian: number; plat_nomor: string; jenis_layanan: string; harga: number;
    bagian_pegawai: number; bagian_owner: number; bagian_kas: number; waktu_masuk: string | null;
    dicatat_oleh: string; foto_url: string | null; warna?: string; status_cuci?: string;
  }[];
  belanja: { id: string; kategori: string; nominal: number; keterangan: string; waktu: string | null; dicatat_oleh: string; foto_struk: string | null }[];
  saldoKas: number;
  cuaca?: RingkasCuaca | null; // belum ada di deployment lama
  cuacaBesok?: RingkasCuaca | null;
};

const baris = { padding: '10px 0', borderTop: '1px solid var(--border)' } as const;
const kecil = { fontSize: 13, color: 'var(--text2)' } as const;
const STATUS_CUCI: Record<string, { label: string; warna: string }> = {
  antri: { label: 'Antri', warna: 'var(--warning)' },
  dicuci: { label: 'Dicuci', warna: 'var(--primary)' },
  selesai: { label: 'Selesai', warna: 'var(--success)' },
};
const WARNA_BAGI = { owner: '#FFFFFF', pegawai: '#93B4FF', kas: '#4ADE80' } as const;

// Judul bagian: teks tebal di kiri, ringkasan kecil di kanan
function JudulBagian({ teks, kanan }: { teks: string; kanan?: string }) {
  return (
    <div className="flex items-baseline justify-between" style={{ marginTop: 8, paddingBottom: 6 }}>
      <span style={{ fontSize: 16, fontWeight: 700 }}>{teks}</span>
      {kanan && <span style={kecil}>{kanan}</span>}
    </div>
  );
}

const Titik = ({ warna }: { warna: string }) => (
  <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 99, background: warna, flexShrink: 0, display: 'inline-block' }} />
);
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

export default function Admin({ sesi, pengaturan, keluar, pindah }: PropsLayar) {
  const [tanggal, setTanggal] = useState(tanggalWita());
  const [data, setData] = useState<DataAdmin | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [muatUlang, setMuatUlang] = useState(0);

  // Pindah tanggal cepat-cepat: hanya balasan permintaan terakhir yang dipakai
  const nomorMinta = useRef(0);
  const muat = useCallback(async (tgl: string) => {
    const nomor = ++nomorMinta.current;
    setMemuat(true);
    setError(null);
    try {
      const hasil = await panggil<DataAdmin>('admin', { tanggal: tgl });
      if (nomor === nomorMinta.current) setData(hasil);
    } catch (e) {
      if (nomor === nomorMinta.current) setError(pesanError(e));
    } finally {
      if (nomor === nomorMinta.current) setMemuat(false);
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
    <Halaman lebar={560}>
      <KepalaLayar
        kecil={`Owner · ${sesi.nama}`} judul="Rekap toko"
        kanan={<>
          <TombolTeks disabled={memuat} onClick={() => { void muat(tanggal); setMuatUlang((n) => n + 1); }}>{memuat ? 'Memuat...' : 'Muat ulang'}</TombolTeks>
          <TombolTeks onClick={keluar}>Keluar</TombolTeks>
        </>}
      />

      <div className="flex items-center justify-between" style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: 20, padding: '4px', minHeight: 56 }}>
        <button type="button" aria-label="Hari sebelumnya" onClick={() => setTanggal(geserTanggal(tanggal, -1))} style={{ fontWeight: 700, width: 44, height: 44, fontSize: 22 }}>‹</button>
        <div className="text-center" style={{ minWidth: 0 }}>
          {tanggal === hariIni && <div style={{ fontSize: 16, fontWeight: 700 }}>Hari ini</div>}
          <div style={tanggal === hariIni ? { fontSize: 13, color: 'var(--text2)' } : { fontSize: 16, fontWeight: 700 }}>{labelTanggal(tanggal)}</div>
          {tanggal !== hariIni && (
            <button type="button" onClick={() => setTanggal(hariIni)} style={{ fontSize: 13, color: 'var(--primary)', fontWeight: 700 }}>Kembali ke hari ini</button>
          )}
        </div>
        <button
          type="button" aria-label="Hari berikutnya" disabled={tanggal >= hariIni} onClick={() => setTanggal(geserTanggal(tanggal, 1))}
          style={{ fontWeight: 700, width: 44, height: 44, fontSize: 22, color: tanggal >= hariIni ? '#C9C4B6' : undefined }}
        >›</button>
      </div>

      {tanggal === hariIni && (
        <TombolBesar jenis="kedua" onClick={() => pindah({ nama: 'antrian' })}>Lihat antrian &amp; tombol Selesai</TombolBesar>
      )}

      <KotakError pesan={error} />
      {!d ? (
        !error && <div style={{ ...kecil, textAlign: 'center', padding: 24 }}>Memuat data...</div>
      ) : (
        <IsiAdmin d={d} mini={mini} bukaFoto={fotoBesar.buka} bagi={pengaturan.bagi ?? BAGI_BAWAAN} />
      )}
      <KartuGaji bulan={tanggal.slice(0, 7)} muatUlang={muatUlang} />
      <KartuAnalisis muatUlang={muatUlang} />
      <KartuPajak bulan={tanggal.slice(0, 7)} muatUlang={muatUlang} />
      <KartuLayarPelanggan />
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

  const hadir = daftarPegawai.filter((p) => d.absensi.some((a) => a.username === p.username && a.waktu_checkin)).length;
  const bagian = [
    { kunci: 'owner', label: 'Owner', nilai: totalOwner, porsi: bagi.owner },
    { kunci: 'pegawai', label: 'Pegawai', nilai: totalPegawai, porsi: bagi.pegawai },
    { kunci: 'kas', label: 'Kas', nilai: totalKas, porsi: bagi.kas },
  ] as const;

  return (
    <>
      <div style={{ background: 'var(--primary)', color: '#fff', borderRadius: 24, padding: '20px 22px' }}>
        <div style={{ fontSize: 13, fontWeight: 600, opacity: 0.85 }}>Pemasukan · {d.transaksi.length} mobil</div>
        <div style={{ fontSize: 44, fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.02em' }}>{rupiah(total)}</div>
        <div className="flex" aria-hidden="true" style={{ height: 8, borderRadius: 99, overflow: 'hidden', gap: 3, margin: '14px 0 12px', background: 'rgba(255,255,255,0.2)' }}>
          {total > 0 && bagian.map((x) => <span key={x.kunci} style={{ flexGrow: x.nilai, background: WARNA_BAGI[x.kunci] }} />)}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {bagian.map((x) => (
            <div key={x.kunci} style={{ minWidth: 0 }}>
              <div className="flex items-center gap-1.5" style={{ fontSize: 13, opacity: 0.85 }}>
                <Titik warna={WARNA_BAGI[x.kunci]} />{x.label}
              </div>
              <div className="truncate" style={{ fontSize: 16, fontWeight: 800 }}>{rupiah(x.nilai)}</div>
              <div style={{ fontSize: 13, opacity: 0.7 }}>{persen(x.porsi)}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3" style={{ background: 'var(--success-bg)', borderRadius: 20, padding: '16px 18px' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--success)' }}>{d.tanggal === d.hariIni ? 'Saldo kas' : 'Saldo kas saat ini'}</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--success)' }}>{rupiah(d.saldoKas)}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={kecil}>Kas masuk {d.tanggal === d.hariIni ? 'hari ini' : 'tanggal ini'}</div>
          <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--success)' }}>+{rupiah(totalKas)}</div>
          <div style={{ ...kecil, marginTop: 2 }}>Belanja</div>
          <div style={{ fontSize: 16, fontWeight: 800 }}>−{rupiah(totalBelanja)}</div>
        </div>
      </div>

      <KartuCuacaHari cuaca={d.cuaca} besok={d.cuacaBesok} waktuMasuk={d.transaksi.map((t) => t.waktu_masuk)} />

      {tidakTerbagi > 0.5 && (
        <div style={{ fontSize: 13, color: 'var(--warning)', background: 'var(--warning-bg)', padding: '10px 14px', borderRadius: 12 }}>
          {rupiah(tidakTerbagi)} dari upah pegawai belum terbagi ke siapa pun, karena mobil dicatat saat tidak ada pegawai aktif (belum check-in atau sudah menekan Pulang).
        </div>
      )}

      <div>
        <JudulBagian teks="Pegawai" kanan={`${hadir} dari ${daftarPegawai.length} hadir`} />
        {daftarPegawai.map((p) => {
          const a = d.absensi.find((x) => x.username === p.username);
          const ada = Boolean(a?.waktu_checkin);
          const sesuai = a?.status_lokasi === 'sesuai';
          return (
            <div key={p.username} className="flex items-center gap-3" style={baris}>
              <GambarKecil src={ada ? gambar(a!.foto_stok_kopi) : null} onClick={() => bukaFoto(a!.foto_stok_kopi)} alt="Foto stok kopi" />
              <div className="flex-grow" style={{ minWidth: 0 }}>
                <div className="truncate" style={{ fontSize: 16, fontWeight: 700, color: ada ? 'var(--text)' : 'var(--text2)' }}>{p.nama}</div>
                <div style={kecil}>
                  {ada
                    ? `Masuk ${jamWita(a!.waktu_checkin)}` + (a!.waktu_checkout ? ` · pulang ${jamWita(a!.waktu_checkout)}${a!.checkout_manual ? ' (manual)' : ''}` : '')
                      + (!a!.waktu_checkout && a!.pulang_otomatis ? ` · pulang ${jamWita(a!.pulang_otomatis)} (otomatis)` : '')
                      + (sesuai ? '' : ' · di luar radius')
                    : 'Belum hadir'}
                </div>
              </div>
              <div style={{ fontSize: 16, fontWeight: 700 }}>{rupiah(upah.get(p.username) ?? 0)}</div>
              <Titik warna={!ada ? 'var(--border)' : sesuai ? 'var(--success)' : 'var(--danger)'} />
            </div>
          );
        })}
        {daftarPegawai.length === 0 && <div style={{ ...kecil, ...baris }}>Belum ada pegawai aktif.</div>}
      </div>

      <div>
        <JudulBagian teks="Mobil" kanan={`${d.transaksi.length} mobil`} />
        {d.transaksi.map((t) => (
          <div key={t.id} className="flex items-center gap-3" style={baris}>
            <GambarKecil src={gambar(t.foto_url)} onClick={() => bukaFoto(t.foto_url)} alt={`Foto ${t.plat_nomor}`} />
            <div className="flex-grow" style={{ minWidth: 0 }}>
              <div className="flex items-center gap-2" style={{ minWidth: 0 }}>
                {t.status_cuci !== undefined && <IkonMobil warna={t.warna} lebar={32} />}
                <span className="truncate" style={{ fontSize: 16, fontWeight: 700 }}>#{t.nomor_antrian} · {t.plat_nomor}</span>
              </div>
              <div className="truncate" style={kecil}>
                {labelJenis(t.jenis_layanan)} · {jamWita(t.waktu_masuk)}{t.dicatat_oleh ? ` · ${t.dicatat_oleh}` : ''}
              </div>
            </div>
            <div className="text-right">
              <div style={{ fontSize: 16, fontWeight: 700 }}>{rupiah(t.harga)}</div>
              {STATUS_CUCI[t.status_cuci ?? ''] && (
                <div className="flex items-center justify-end gap-1.5" style={{ fontSize: 13, color: 'var(--text2)' }}>
                  <Titik warna={STATUS_CUCI[t.status_cuci!].warna} />{STATUS_CUCI[t.status_cuci!].label}
                </div>
              )}
            </div>
          </div>
        ))}
        {d.transaksi.length === 0 && <div style={{ ...kecil, ...baris }}>Belum ada mobil pada tanggal ini.</div>}
      </div>

      <div>
        <JudulBagian teks="Belanja" kanan={rupiah(totalBelanja)} />
        {d.belanja.map((b) => (
          <div key={b.id} className="flex items-center gap-3" style={baris}>
            <GambarKecil src={gambar(b.foto_struk)} onClick={() => bukaFoto(b.foto_struk)} alt="Foto struk/barang" />
            <div className="flex-grow" style={{ minWidth: 0 }}>
              <div className="truncate" style={{ fontSize: 16, fontWeight: 700 }}>{b.keterangan}</div>
              <div className="truncate" style={kecil}>
                {b.kategori} · {jamWita(b.waktu)}{b.dicatat_oleh ? ` · ${b.dicatat_oleh}` : ''}
              </div>
            </div>
            <div style={{ fontSize: 16, fontWeight: 700 }}>{rupiah(b.nominal)}</div>
          </div>
        ))}
        {d.belanja.length === 0 && <div style={{ ...kecil, ...baris }}>Belum ada belanja pada tanggal ini.</div>}
      </div>

      <div style={{ ...kecil, textAlign: 'center' }}>
        Saldo kas = kas masuk dikurangi semua belanja. Upah dihitung dari jam check-in sampai pegawai menekan Pulang; yang lupa dianggap pulang pada jam tutup (atau setelah mobil terakhir). Foto dihapus otomatis setelah 60 hari; datanya tetap ada di Google Sheets.
      </div>
    </>
  );
}
