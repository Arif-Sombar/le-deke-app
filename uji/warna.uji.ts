// Uji tebakan warna mobil (src/lib/warna.ts). Jalankan: npm run uji:warna
import assert from 'node:assert/strict';
import { tebakWarna } from '../src/lib/warna.ts';

// Gambar tiruan: campuran beberapa warna dengan proporsi tertentu
function gambar(...bagian: [number, [number, number, number]][]): number[] {
  const px: number[] = [];
  for (const [n, [r, g, b]] of bagian) for (let i = 0; i < n; i++) px.push(r, g, b, 255);
  return px;
}

const kasus: [string, string | null, number[]][] = [
  ['merah penuh', 'merah', gambar([100, [200, 40, 35]])],
  ['biru di atas aspal abu', 'biru', gambar([65, [110, 112, 115]], [35, [36, 87, 197]])],
  ['hijau tua', 'hijau', gambar([80, [47, 125, 79]], [20, [30, 30, 30]])],
  ['cokelat', 'coklat', gambar([90, [122, 82, 50]], [10, [240, 240, 240]])],
  ['putih dengan bayangan', 'putih', gambar([70, [240, 240, 236]], [30, [120, 120, 120]])],
  ['silver', 'silver', gambar([100, [190, 194, 200]])],
  ['abu-abu tua', 'abu', gambar([100, [105, 110, 118]])],
  ['hitam dengan pantulan', 'hitam', gambar([75, [28, 28, 32]], [25, [230, 230, 230]])],
  ['sedikit stiker merah di mobil putih tetap putih', 'putih', gambar([90, [235, 235, 232]], [10, [200, 30, 30]])],
  ['kosong', null, []],
];

let gagal = 0;
for (const [nama, harap, px] of kasus) {
  try {
    assert.equal(tebakWarna(px), harap);
    console.log('ok  ', nama);
  } catch {
    gagal++;
    console.log('GAGAL', nama, '→', tebakWarna(px), 'harusnya', harap);
  }
}
console.log(gagal ? `\n${gagal} uji GAGAL` : '\nSemua uji warna lulus');
process.exit(gagal ? 1 : 0);
