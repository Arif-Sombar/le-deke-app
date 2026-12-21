import { useEffect, useState } from 'react';
import { panggil, pesanError } from '../lib/api';
import { rupiah } from '../lib/harga';
import { bagikanPdf } from '../lib/pdf';
import { labelTanggal } from '../lib/waktu';
import { KotakError } from '../komponen';

type DataPajak = {
  bulan: string;
  labelBulan: string;
  wp: { nama: string; npwp: string };
  tarifPersen: number;
  bebasOmzet: number;
  lewatBatasOmzet: boolean;
  omzet: number;
  kumulatif: number;
  pph: number;
  jatuhTempo: string;
  kodeSetor: string;
  rujukan: string[];
  omzetLuarGagal?: string[]; // belum ada di deployment lama
};

const kartu = { background: '#fff', border: '1px solid var(--border)', borderRadius: 16, padding: 16 } as const;
const baris = { fontSize: 13, display: 'flex', justifyContent: 'space-between', gap: 12, padding: '4px 0' } as const;

// PPh Final UMKM untuk owner. Hanya ditampilkan: tidak mengurangi upah pegawai, bagian owner, atau kas.
export default function KartuPajak({ bulan, muatUlang }: { bulan: string; muatUlang: number }) {
  const [data, setData] = useState<DataPajak | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [buatPdf, setBuatPdf] = useState(false);
  const [lihatAturan, setLihatAturan] = useState(false);

  useEffect(() => {
    let batal = false;
    setError(null);
    panggil<DataPajak>('pajak', { bulan })
      .then((d) => { if (!batal) setData(d); })
      .catch((e) => { if (!batal) setError(pesanError(e)); });
    return () => { batal = true; };
  }, [bulan, muatUlang]);

  async function unduh() {
    setBuatPdf(true);
    setError(null);
    try {
      const h = await panggil<{ nama: string; pdf: string }>('pajakPdf', { bulan });
      await bagikanPdf(h.nama, h.pdf);
    } catch (e) {
      setError(pesanError(e));
    } finally {
      setBuatPdf(false);
    }
  }

  const d = data && data.bulan === bulan ? data : null;
  const persen = d ? String(d.tarifPersen).replace('.', ',') : '';
  const isiBebas = d && d.bebasOmzet > 0 ? Math.min(1, d.kumulatif / d.bebasOmzet) : 1;

  return (
    <div style={kartu}>
      <div style={{ fontSize: 14, fontWeight: 700 }}>Pajak UMKM (PPh Final{d ? ` ${persen}%` : ''})</div>
      <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 8 }}>
        {d ? `Masa ${d.labelBulan}` : 'Memuat...'} · hanya catatan, tidak mengurangi upah pegawai
      </div>
      <KotakError pesan={error} />
      {d && (
        <>
          <div style={baris}><span>Omzet kotor bulan ini</span><b>{rupiah(d.omzet)}</b></div>
          <div style={baris}><span>Omzet sejak Januari</span><b>{rupiah(d.kumulatif)}</b></div>
          {d.bebasOmzet > 0 && (
            <div style={{ margin: '4px 0 8px' }}>
              <div style={{ height: 6, borderRadius: 99, background: '#EFEBE0', overflow: 'hidden' }}>
                <div style={{ width: `${isiBebas * 100}%`, height: '100%', background: isiBebas >= 1 ? 'var(--warning)' : 'var(--success)' }} />
              </div>
              <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 3 }}>
                {d.kumulatif <= d.bebasOmzet
                  ? `Belum kena pajak: ${rupiah(d.bebasOmzet - d.kumulatif)} lagi sampai batas bebas ${rupiah(d.bebasOmzet)} setahun`
                  : `Sudah melewati batas bebas ${rupiah(d.bebasOmzet)} setahun`}
              </div>
            </div>
          )}
          <div style={{ ...baris, fontSize: 15, borderTop: '1px solid var(--border)', paddingTop: 8 }}>
            <span style={{ fontWeight: 700 }}>PPh disetor</span>
            <b style={{ color: d.pph > 0 ? 'var(--danger)' : 'var(--success)' }}>{rupiah(d.pph)}</b>
          </div>
          <div style={{ fontSize: 12, color: 'var(--text2)' }}>
            {d.pph > 0
              ? `Setor paling lambat ${labelTanggal(d.jatuhTempo)} (kalau libur nasional, hari kerja berikutnya), kode billing ${d.kodeSetor} (Coretax).`
              : 'Tidak ada yang perlu disetor untuk masa ini.'}
          </div>
          {d.lewatBatasOmzet && (
            <div style={{ fontSize: 12, color: 'var(--danger)', fontWeight: 700, marginTop: 6 }}>
              Omzet tahun ini melewati Rp4,8 miliar: tahun depan tidak bisa lagi memakai tarif final ini.
            </div>
          )}
          {d.omzetLuarGagal && d.omzetLuarGagal.length > 0 && (
            <div style={{ fontSize: 12, color: 'var(--danger)', fontWeight: 700, marginTop: 6 }}>
              Isian omzet_luar_aplikasi tidak terbaca dan TIDAK dihitung: {d.omzetLuarGagal.join(' · ')}. Tulis seperti 2026-01=12.000.000
            </div>
          )}
          {(!d.wp.nama || !d.wp.npwp) && (
            <div style={{ fontSize: 12, color: 'var(--warning)', marginTop: 6 }}>
              Isi pajak_nama dan pajak_npwp di tab config supaya tercetak di PDF.
            </div>
          )}

          <button type="button" onClick={() => setLihatAturan((x) => !x)} style={{ fontSize: 12, fontWeight: 600, color: 'var(--primary)', marginTop: 8 }}>
            {lihatAturan ? 'Sembunyikan dasar hukum' : 'Lihat dasar hukum'}
          </button>
          {lihatAturan && (
            <ol style={{ fontSize: 12, color: 'var(--text2)', paddingLeft: 18, marginTop: 4, listStyle: 'decimal' }}>
              {d.rujukan.map((r) => <li key={r} style={{ marginBottom: 4 }}>{r}</li>)}
            </ol>
          )}

          <button
            type="button" disabled={buatPdf} onClick={() => void unduh()} className="w-full rounded-xl"
            style={{ height: 44, marginTop: 10, border: '1.5px solid var(--primary)', color: 'var(--primary)', background: '#fff', fontWeight: 700, fontSize: 14 }}
          >
            {buatPdf ? 'Membuat PDF...' : 'Unduh PDF untuk kantor pajak'}
          </button>
        </>
      )}
    </div>
  );
}
