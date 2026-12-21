import { useEffect, useState } from 'react';
import { panggil, pesanError } from '../lib/api';
import { labelJenis } from '../lib/harga';
import { angka, jamDua } from '../lib/cuaca';
import { labelTanggal } from '../lib/waktu';
import { KotakError } from '../komponen';

type Rata = { hari: number; rataMobil: number };
type DataAnalisis = {
  hari: number;
  awal: string;
  akhir: string;
  jumlahMobil: number;
  peta: {
    jam: number[];
    baris: { hari: string; hariBuka: number; rataMobil: number; jam: number[] }[];
    palingRamai: { hari: string; jam: number; rata: number } | null;
  };
  tunggu: { jumlah: number; median: number; rata: number; batasLama: number; persenLama: number; perJam: { jam: number; jumlah: number; rata: number }[] };
  cuci: { jumlah: number; median: number; perJenis: { jenis: string; jumlah: number; median: number; rata: number }[] };
  cuaca: {
    hariDenganCuaca: number; hariTanpaCuaca: number; batasGerimis: number; batasHujan: number;
    kering: Rata; gerimis: Rata; hujan: Rata; keringSetelahHujan: Rata;
  } | null;
};

const PERIODE = [
  { hari: 28, label: '4 minggu' },
  { hari: 91, label: '3 bulan' },
  { hari: 365, label: '1 tahun' },
] as const;

const kartu = { background: '#fff', border: '1px solid var(--border)', borderRadius: 16, padding: 16 } as const;
const kecil = { fontSize: 12, color: 'var(--text2)' } as const;
const judul = { fontSize: 14, fontWeight: 700, marginTop: 14, marginBottom: 6 } as const;
const baris = { fontSize: 13, display: 'flex', justifyContent: 'space-between', gap: 12, padding: '4px 0' } as const;

const menit = (m: number) => `${m} menit`;

// Analisis untuk owner: kapan ramai, berapa lama pelanggan menunggu, berapa lama mencuci, dan pengaruh hujan
export default function KartuAnalisis({ muatUlang }: { muatUlang: number }) {
  const [hari, setHari] = useState<number>(PERIODE[0].hari);
  const [data, setData] = useState<DataAnalisis | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let batal = false;
    setError(null);
    panggil<DataAnalisis>('analisis', { hari })
      .then((d) => { if (!batal) setData(d); })
      .catch((e) => { if (!batal) setError(pesanError(e)); });
    return () => { batal = true; };
  }, [hari, muatUlang]);

  const d = data && data.hari === hari ? data : null;

  return (
    <div style={kartu}>
      <div style={{ fontSize: 14, fontWeight: 700 }}>Analisis toko</div>
      <div style={{ ...kecil, marginBottom: 8 }}>
        {d ? `${labelTanggal(d.awal)} – ${labelTanggal(d.akhir)} · ${d.jumlahMobil} mobil` : 'Memuat...'}
      </div>
      <div className="flex gap-2" role="group" aria-label="Periode analisis">
        {PERIODE.map((p) => (
          <button
            key={p.hari} type="button" onClick={() => setHari(p.hari)} aria-pressed={hari === p.hari}
            style={{
              flex: 1, height: 36, borderRadius: 10, fontSize: 13, fontWeight: 700,
              border: `1.5px solid ${hari === p.hari ? 'var(--primary)' : 'var(--border)'}`,
              background: hari === p.hari ? 'var(--primary)' : '#fff', color: hari === p.hari ? '#fff' : 'var(--text)',
            }}
          >{p.label}</button>
        ))}
      </div>
      <KotakError pesan={error} />
      {d && <IsiAnalisis d={d} />}
    </div>
  );
}

function IsiAnalisis({ d }: { d: DataAnalisis }) {
  const terlama = d.tunggu.perJam.filter((x) => x.jumlah >= 3).sort((a, b) => b.rata - a.rata)[0];
  return (
    <>
      <PetaRamai d={d} />

      <div style={judul}>Waktu tunggu pelanggan</div>
      {d.tunggu.jumlah === 0 ? (
        <div style={kecil}>Belum ada data. Waktu tunggu dihitung dari mobil dicatat sampai mulai dicuci.</div>
      ) : (
        <>
          <div style={{ fontSize: 13 }}>
            Biasanya menunggu <b style={{ fontSize: 18 }}>{menit(d.tunggu.median)}</b>
            <span style={kecil}> · rata-rata {menit(d.tunggu.rata)}</span>
          </div>
          <div style={{ fontSize: 13, color: d.tunggu.persenLama >= 20 ? 'var(--warning)' : 'var(--text2)', marginTop: 2 }}>
            {d.tunggu.persenLama}% mobil menunggu lebih dari {d.tunggu.batasLama} menit
          </div>
          {terlama && terlama.rata > 0 && (
            <div style={{ fontSize: 13, marginTop: 2 }}>Antrian paling lama untuk mobil yang datang jam <b>{jamDua(terlama.jam)}</b> (rata-rata {menit(terlama.rata)})</div>
          )}
          <BatangJam data={d.tunggu.perJam} />
        </>
      )}

      <div style={judul}>Lama cuci</div>
      {d.cuci.jumlah === 0 ? (
        <div style={kecil}>Belum ada data. Lama cuci dihitung dari mobil masuk tempat cuci sampai tombol Selesai ditekan.</div>
      ) : (
        <>
          {d.cuci.perJenis.map((j) => (
            <div key={j.jenis} style={baris}>
              <span>{labelJenis(j.jenis)} <span style={kecil}>· {j.jumlah} mobil</span></span>
              <b>±{menit(j.median)}</b>
            </div>
          ))}
          <div style={{ ...kecil, marginTop: 2 }}>
            Angka tengah (median), dari masuk tempat cuci sampai Selesai ditekan. Lebih dari 4 jam tidak dihitung (Selesai lupa ditekan).
          </div>
        </>
      )}

      {d.cuaca && <BandingCuaca c={d.cuaca} />}
    </>
  );
}

function PetaRamai({ d }: { d: DataAnalisis }) {
  const { jam, baris: hari, palingRamai } = d.peta;
  if (jam.length === 0) return <div style={{ ...kecil, marginTop: 12 }}>Belum ada mobil pada periode ini.</div>;
  const maks = Math.max(0.1, ...hari.flatMap((h) => h.jam));
  const kolom = `40px repeat(${jam.length}, minmax(26px, 1fr)) 40px`;
  return (
    <>
      <div style={judul}>Kapan ramai</div>
      {palingRamai && (
        <div style={{ fontSize: 13, marginBottom: 6 }}>
          Paling ramai <b>{palingRamai.hari} jam {jamDua(palingRamai.jam)}</b> (rata-rata {angka(palingRamai.rata)} mobil)
        </div>
      )}
      <div style={{ overflowX: 'auto' }}>
        <div style={{ display: 'grid', gridTemplateColumns: kolom, gap: 2, minWidth: 80 + jam.length * 28, fontSize: 11 }}>
          <span />
          {jam.map((j) => <span key={j} style={{ textAlign: 'center', color: 'var(--text2)' }}>{jamDua(j)}</span>)}
          <span style={{ textAlign: 'right', color: 'var(--text2)' }}>/hari</span>
          {hari.map((h) => (
            <Baris key={h.hari} h={h} maks={maks} />
          ))}
        </div>
      </div>
      <div style={{ ...kecil, marginTop: 6 }}>
        Angka = rata-rata mobil masuk pada jam itu, dihitung dari hari yang ada mobilnya. Kolom kanan = rata-rata mobil sehari.
      </div>
    </>
  );
}

function Baris({ h, maks }: { h: DataAnalisis['peta']['baris'][number]; maks: number }) {
  return (
    <>
      <span style={{ fontWeight: 700, alignSelf: 'center' }}>{h.hari.slice(0, 3)}</span>
      {h.jam.map((v, i) => {
        const a = v / maks;
        return (
          <span
            key={i}
            style={{
              height: 26, borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700,
              background: v > 0 ? `rgba(29, 78, 216, ${(0.08 + a * 0.82).toFixed(2)})` : '#F3F1EB',
              color: a > 0.5 ? '#fff' : 'var(--text)',
            }}
          >{v > 0 ? angka(v) : ''}</span>
        );
      })}
      <span style={{ textAlign: 'right', alignSelf: 'center', color: h.hariBuka ? 'var(--text)' : 'var(--text2)' }}>
        {h.hariBuka ? angka(h.rataMobil) : '-'}
      </span>
    </>
  );
}

function BatangJam({ data }: { data: { jam: number; jumlah: number; rata: number }[] }) {
  const maks = Math.max(1, ...data.map((x) => x.rata));
  return (
    <div style={{ marginTop: 8 }}>
      {data.map((x) => (
        <div key={x.jam} className="flex items-center gap-2" style={{ fontSize: 12, padding: '2px 0' }}>
          <span style={{ width: 22, color: 'var(--text2)' }}>{jamDua(x.jam)}</span>
          <span style={{ flex: 1, height: 10, background: '#F3F1EB', borderRadius: 99, overflow: 'hidden' }}>
            <span style={{ display: 'block', width: `${(x.rata / maks) * 100}%`, height: '100%', background: x.rata > 30 ? 'var(--warning)' : 'var(--primary)' }} />
          </span>
          <span style={{ width: 64, textAlign: 'right' }}>{x.rata} mnt</span>
        </div>
      ))}
      <div style={{ ...kecil, marginTop: 2 }}>Rata-rata menunggu menurut jam mobil datang.</div>
    </div>
  );
}

function BandingCuaca({ c }: { c: NonNullable<DataAnalisis['cuaca']> }) {
  const isi = [
    { label: 'Tidak hujan', ket: `< ${angka(c.batasGerimis)} mm`, r: c.kering },
    { label: 'Gerimis', ket: `${angka(c.batasGerimis)}–${angka(c.batasHujan)} mm`, r: c.gerimis },
    { label: 'Hujan', ket: `≥ ${angka(c.batasHujan)} mm`, r: c.hujan },
    { label: 'Tidak hujan, sehari setelah hujan', ket: '', r: c.keringSetelahHujan },
  ];
  const maks = Math.max(1, ...isi.map((x) => x.r.rataMobil));
  return (
    <>
      <div style={judul}>Pengaruh hujan</div>
      {c.hariDenganCuaca === 0 ? (
        <div style={kecil}>
          Belum ada data cuaca. Cuaca dicatat otomatis tiap pagi dari internet (lokasi toko di tab config harus diisi).
        </div>
      ) : (
        <>
          {isi.map((x) => (
            <div key={x.label} style={{ padding: '4px 0' }}>
              <div style={baris}>
                <span>{x.label} {x.ket && <span style={kecil}>· {x.ket}</span>} <span style={kecil}>· {x.r.hari} hari</span></span>
                <b>{x.r.hari ? `${angka(x.r.rataMobil)} mobil/hari` : '-'}</b>
              </div>
              <div style={{ height: 6, background: '#F3F1EB', borderRadius: 99, overflow: 'hidden' }}>
                <div style={{ width: `${(x.r.rataMobil / maks) * 100}%`, height: '100%', background: x.label === 'Hujan' || x.label === 'Gerimis' ? '#2563EB' : 'var(--success)' }} />
              </div>
            </div>
          ))}
          <div style={{ ...kecil, marginTop: 4 }}>
            Hujan dihitung saat jam buka (07:00 sampai jam tutup). Hanya hari yang ada mobilnya.
            {c.hariTanpaCuaca > 0 && ` ${c.hariTanpaCuaca} hari belum punya data cuaca.`}
          </div>
        </>
      )}
    </>
  );
}
