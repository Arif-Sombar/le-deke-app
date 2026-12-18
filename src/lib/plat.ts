// Memilih plat nomor Indonesia dari tulisan yang dibaca ML Kit.
// File ini sengaja tanpa import supaya bisa diuji langsung dengan Node (npm run uji:plat).

export type BarisTeks = { teks: string; tinggi: number; blok: number };

// Kode wilayah plat yang berlaku. Plat dengan kode di luar daftar ini diabaikan.
const KODE_WILAYAH = new Set([
  'A', 'B', 'D', 'E', 'F', 'G', 'H', 'K', 'L', 'M', 'N', 'P', 'R', 'S', 'T', 'W', 'Z',
  'AA', 'AB', 'AD', 'AE', 'AG',
  'BA', 'BB', 'BD', 'BE', 'BG', 'BH', 'BK', 'BL', 'BM', 'BN', 'BP',
  'DA', 'DB', 'DC', 'DD', 'DE', 'DG', 'DH', 'DK', 'DL', 'DM', 'DN', 'DP', 'DR', 'DS', 'DT', 'DW',
  'EA', 'EB', 'ED',
  'KB', 'KH', 'KT', 'KU',
  'PA', 'PB', 'PG', 'PY',
]);
// NTT: paling sering muncul di Kupang, jadi didahulukan kalau ragu
const KODE_NTT = new Set(['DH', 'EB', 'ED']);

// Huruf/angka yang sering tertukar saat dibaca
const JADI_HURUF: Record<string, string> = { '0': 'O', '1': 'I', '2': 'Z', '4': 'A', '5': 'S', '6': 'G', '7': 'T', '8': 'B' };
const JADI_ANGKA: Record<string, string> = { O: '0', D: '0', Q: '0', U: '0', I: '1', L: '1', J: '1', Z: '2', A: '4', S: '5', G: '6', T: '7', B: '8' };

type Kandidat = { plat: string; skor: number };

function keHuruf(s: string): [string, number] | null {
  let hasil = '';
  let koreksi = 0;
  for (const c of s) {
    if (c >= 'A' && c <= 'Z') hasil += c;
    else if (JADI_HURUF[c]) { hasil += JADI_HURUF[c]; koreksi++; }
    else return null;
  }
  return [hasil, koreksi];
}

function keAngka(s: string): [string, number] | null {
  let hasil = '';
  let koreksi = 0;
  for (const c of s) {
    if (c >= '0' && c <= '9') hasil += c;
    else if (JADI_ANGKA[c]) { hasil += JADI_ANGKA[c]; koreksi++; }
    else return null;
  }
  return [hasil, koreksi];
}

// Coba semua cara memecah token-token menjadi [kode wilayah][1-4 angka][0-3 huruf].
function nilaiPotongan(token: string[]): Kandidat | null {
  const gabung = token.join('');
  if (gabung.length < 2 || gabung.length > 9) return null;
  // posisi batas antar-token di dalam string gabungan, untuk bonus kalau spasi pas
  const batas = new Set<number>();
  let pos = 0;
  for (const t of token) { pos += t.length; batas.add(pos); }

  let terbaik: Kandidat | null = null;
  for (let p = 1; p <= 2; p++) {
    for (let n = 1; n <= 4; n++) {
      const s = gabung.length - p - n;
      if (s < 0 || s > 3) continue;
      const depan = keHuruf(gabung.slice(0, p));
      const tengah = keAngka(gabung.slice(p, p + n));
      const belakang = keHuruf(gabung.slice(p + n));
      if (!depan || !tengah || !belakang) continue;
      if (!KODE_WILAYAH.has(depan[0])) continue;
      if (tengah[0].startsWith('0')) continue; // nomor plat tidak diawali 0
      // Terlalu banyak tebakan = kemungkinan bukan plat (mis. "HATI" atau "09.28")
      if (depan[1] >= p) continue; // kode wilayah minimal punya satu huruf asli
      if (tengah[1] * 2 >= n) continue; // bagian nomor mayoritas angka asli

      const koreksi = depan[1] + tengah[1] + belakang[1];
      if (koreksi > 2) continue;
      let skor = 10 - 2 * koreksi;
      if (KODE_NTT.has(depan[0])) skor += 3;
      if (n >= 3) skor += 1;
      if (s > 0) skor += 2;
      // spasi dari hasil baca cocok dengan bagian-bagian plat
      if (token.length > 1) {
        const titik = s > 0 ? [p, p + n] : [p];
        const cocok = titik.filter((t) => batas.has(t)).length;
        const terpotong = titik.length - cocok; // batas plat jatuh di tengah token
        const tersisa = token.length - 1 - cocok; // spasi hasil baca yang tidak terpakai
        skor += 2 * cocok - 2 * terpotong - 2 * tersisa;
      }
      const plat = [depan[0], tengah[0], belakang[0]].filter(Boolean).join(' ');
      if (!terbaik || skor > terbaik.skor) terbaik = { plat, skor };
    }
  }
  return terbaik;
}

function pecahToken(teks: string): string[] {
  return teks.toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
}

/** Kembalikan plat terbaik seperti "DH 1234 AB", atau null kalau tidak ada yang meyakinkan. */
export function cariPlat(baris: BarisTeks[]): string | null {
  if (!baris.length) return null;
  const tinggiMaks = Math.max(1, ...baris.map((b) => b.tinggi || 0));

  // Teks yang dinilai: tiap baris, ditambah gabungan baris dalam satu blok
  // (kadang ML Kit memecah "DH 1234" dan "AB" ke baris berbeda).
  const sumber: { token: string[]; tinggi: number }[] = baris.map((b) => ({ token: pecahToken(b.teks), tinggi: b.tinggi || 0 }));
  const perBlok = new Map<number, BarisTeks[]>();
  for (const b of baris) perBlok.set(b.blok, [...(perBlok.get(b.blok) ?? []), b]);
  for (const isi of perBlok.values()) {
    if (isi.length > 1) {
      sumber.push({ token: pecahToken(isi.map((b) => b.teks).join(' ')), tinggi: Math.max(...isi.map((b) => b.tinggi || 0)) });
    }
  }

  let terbaik: Kandidat | null = null;
  for (const { token, tinggi } of sumber) {
    // potongan 1-3 token berurutan
    for (let i = 0; i < token.length; i++) {
      for (let j = i + 1; j <= Math.min(token.length, i + 3); j++) {
        const k = nilaiPotongan(token.slice(i, j));
        if (!k) continue;
        const skor = k.skor + 4 * (tinggi / tinggiMaks);
        if (!terbaik || skor > terbaik.skor) terbaik = { plat: k.plat, skor };
      }
    }
  }
  // skor terlalu rendah = terlalu banyak tebakan, lebih baik biarkan pegawai mengetik
  return terbaik && terbaik.skor >= 6 ? terbaik.plat : null;
}
