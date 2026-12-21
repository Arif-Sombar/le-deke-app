import { jamWita } from '../lib/waktu';
import { angka, jamDua, labelKode, latarHujan, type RingkasCuaca } from '../lib/cuaca';

const kartu = { background: '#fff', border: '1px solid var(--border)', borderRadius: 16, padding: 16 } as const;
const kecil = { fontSize: 12, color: 'var(--text2)' } as const;

function ringkasan(c: RingkasCuaca): string {
  const bagian = [labelKode(c.kode)];
  bagian.push(c.hujanBuka >= 0.1
    ? `hujan ${angka(c.hujanBuka)} mm saat buka${c.jamDeras !== null ? ` (paling deras jam ${jamDua(c.jamDeras)})` : ''}`
    : c.hujanTotal >= 0.1 ? `hujan ${angka(c.hujanTotal)} mm di luar jam buka` : 'tidak hujan');
  if (c.suhuMin !== null && c.suhuMaks !== null) bagian.push(c.suhuMin === c.suhuMaks ? `${c.suhuMin}°C` : `${c.suhuMin}–${c.suhuMaks}°C`);
  return bagian.join(' · ');
}

// Mobil masuk per jam pada tanggal yang dipilih, dengan hujan per jam di bawahnya
export default function KartuCuacaHari({ cuaca, besok, waktuMasuk }: {
  cuaca: RingkasCuaca | null | undefined; besok: RingkasCuaca | null | undefined; waktuMasuk: (string | null)[];
}) {
  const mobil = new Map<number, number>();
  for (const w of waktuMasuk) {
    if (!w) continue;
    const j = Number(jamWita(w).slice(0, 2));
    mobil.set(j, (mobil.get(j) ?? 0) + 1);
  }
  const jamMobil = [...mobil.keys()];
  const buka = cuaca?.jamBuka ?? 7;
  const tutup = cuaca?.jamTutup ?? 17;
  const awal = Math.min(buka, ...jamMobil);
  const akhir = Math.max(tutup - 1, ...jamMobil);
  const jam: number[] = [];
  for (let j = awal; j <= akhir; j++) jam.push(j);
  const maks = Math.max(1, ...mobil.values());
  const hujan = new Map((cuaca?.perJam ?? []).map((x) => [x.jam, x.hujan]));

  if (!cuaca && jamMobil.length === 0 && !besok) return null;

  return (
    <div style={kartu}>
      <div className="flex items-baseline justify-between gap-2">
        <span style={{ fontSize: 14, fontWeight: 700 }}>Mobil per jam &amp; cuaca</span>
        {cuaca && <span style={kecil}>{cuaca.sumber === 'prakiraan' ? 'prakiraan' : 'tercatat otomatis'}</span>}
      </div>
      <div style={{ fontSize: 13, marginTop: 2 }}>
        {cuaca ? ringkasan(cuaca) : <span style={kecil}>Belum ada data cuaca untuk tanggal ini. Cuaca dicatat otomatis tiap pagi.</span>}
      </div>

      <div style={{ overflowX: 'auto', marginTop: 12 }}>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${jam.length}, minmax(26px, 1fr))`, gap: 3, minWidth: jam.length * 29 }}>
          {jam.map((j) => {
            const n = mobil.get(j) ?? 0;
            return (
              <div key={`m${j}`} className="flex flex-col items-center justify-end" style={{ height: 84 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: n ? 'var(--text)' : 'transparent' }}>{n}</span>
                <span style={{ width: '70%', height: `${(n / maks) * 64}px`, minHeight: n ? 3 : 0, background: 'var(--primary)', borderRadius: '4px 4px 0 0' }} />
              </div>
            );
          })}
          {jam.map((j) => {
            const mm = hujan.get(j) ?? null;
            const pekat = (mm ?? 0) >= 2;
            return (
              <div
                key={`h${j}`} title={mm ? `${angka(mm)} mm` : undefined}
                style={{
                  height: 22, borderRadius: 4, background: latarHujan(mm), border: '1px solid #E8EEF9',
                  fontSize: 10, fontWeight: 700, color: pekat ? '#fff' : '#1E3A8A', display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >{mm && mm >= 0.1 ? angka(Math.round(mm * 10) / 10) : ''}</div>
            );
          })}
          {jam.map((j) => (
            <div key={`j${j}`} style={{ fontSize: 11, color: 'var(--text2)', textAlign: 'center' }}>{jamDua(j)}</div>
          ))}
        </div>
      </div>
      <div style={{ ...kecil, marginTop: 6 }}>Batang = mobil masuk per jam. Kotak biru = hujan (mm) pada jam itu.</div>

      {besok && (
        <div style={{ fontSize: 13, marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
          <b>Besok:</b> {ringkasan(besok)}
        </div>
      )}
    </div>
  );
}
