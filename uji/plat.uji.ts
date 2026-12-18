// Uji pemilih plat nomor (src/lib/plat.ts). Jalankan: npm run uji:plat
import assert from 'node:assert/strict';
import { cariPlat } from '../src/lib/plat.ts';

type Baris = { teks: string; tinggi?: number; blok?: number };
const baca = (...baris: Baris[]) => cariPlat(baris.map((b, i) => ({ teks: b.teks, tinggi: b.tinggi ?? 40, blok: b.blok ?? i })));

const kasus: [string, string | null, Baris[]][] = [
  ['plat rapi', 'DH 1234 AB', [{ teks: 'DH 1234 AB' }]],
  ['tanpa spasi', 'DH 1234 AB', [{ teks: 'DH1234AB' }]],
  ['dengan masa berlaku di baris bawah', 'EB 21 KC', [{ teks: 'EB 21 KC', blok: 0 }, { teks: '09.28', tinggi: 15, blok: 0 }]],
  ['huruf O dibaca 0 di bagian angka', 'DH 1034 AB', [{ teks: 'DH 1O34 AB' }]],
  ['angka 8 dibaca B di bagian huruf', 'DH 1234 BB', [{ teks: 'DH 1234 8B' }]],
  ['plat Jakarta tanpa huruf belakang', 'B 1234', [{ teks: 'B 1234' }]],
  ['terpisah jadi dua baris dalam satu blok', 'ED 5678 XY', [{ teks: 'ED 5678', blok: 0 }, { teks: 'XY', blok: 0 }]],
  ['merek dan stiker diabaikan', 'DH 1717 KA', [{ teks: 'TOYOTA', tinggi: 60 }, { teks: 'AVANZA 1.3', tinggi: 30 }, { teks: 'DH 1717 KA', tinggi: 45 }]],
  ['nomor HP di stiker tidak dianggap plat', 'DH 9 A', [{ teks: 'CUCI 0812 3456 7890', tinggi: 20 }, { teks: 'DH 9 A', tinggi: 50 }]],
  ['tidak ada plat', null, [{ teks: 'TOYOTA' }, { teks: 'HATI HATI' }]],
  ['hanya masa berlaku', null, [{ teks: '09.28' }]],
  ['kosong', null, []],
];

let gagal = 0;
for (const [nama, harap, baris] of kasus) {
  const hasil = baca(...baris);
  try {
    assert.equal(hasil, harap);
    console.log('  lulus  ' + nama);
  } catch {
    gagal++;
    console.log(`  GAGAL  ${nama}: dapat ${JSON.stringify(hasil)}, harusnya ${JSON.stringify(harap)}`);
  }
}
if (gagal) { console.log(`\n${gagal} uji gagal`); process.exit(1); }
console.log('\nSemua uji plat lulus');
