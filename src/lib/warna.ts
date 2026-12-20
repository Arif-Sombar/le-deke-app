// Warna mobil untuk ikon antrian. Kunci disimpan di Sheets; daftar ini sama dengan WARNA_MOBIL di Code.gs.
export const WARNA = [
  { kunci: 'putih', hex: '#F4F3EF', label: 'Putih' },
  { kunci: 'silver', hex: '#C2C6CC', label: 'Silver' },
  { kunci: 'abu', hex: '#6B7079', label: 'Abu-abu' },
  { kunci: 'hitam', hex: '#1E1E22', label: 'Hitam' },
  { kunci: 'merah', hex: '#C8312B', label: 'Merah' },
  { kunci: 'biru', hex: '#2457C5', label: 'Biru' },
  { kunci: 'hijau', hex: '#2F7D4F', label: 'Hijau' },
  { kunci: 'coklat', hex: '#7A5232', label: 'Cokelat' },
] as const;

export type KunciWarna = (typeof WARNA)[number]['kunci'];

export const infoWarna = (k: string | null | undefined) => WARNA.find((w) => w.kunci === k) ?? null;

/**
 * Tebak warna badan mobil dari piksel RGBA (bagian tengah foto).
 * Kalau cukup banyak piksel berwarna, ambil kelompok warna terbanyak; kalau tidak, mobilnya
 * putih/silver/abu/hitam menurut kecerahan tengah-tengahnya (median, supaya pantulan cahaya tidak menipu).
 */
export function tebakWarna(px: ArrayLike<number>): KunciWarna | null {
  const hitung: Partial<Record<KunciWarna, number>> = {};
  const terang: number[] = [];
  let total = 0;
  let berwarna = 0;
  for (let i = 0; i + 2 < px.length; i += 4) {
    const r = px[i] / 255;
    const g = px[i + 1] / 255;
    const b = px[i + 2] / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const s = max === 0 ? 0 : (max - min) / max;
    total++;
    if (s > 0.35 && max > 0.2) {
      let h = 0;
      const d = max - min;
      if (max === r) h = 60 * (((g - b) / d) % 6);
      else if (max === g) h = 60 * ((b - r) / d + 2);
      else h = 60 * ((r - g) / d + 4);
      if (h < 0) h += 360;
      const k: KunciWarna =
        h < 15 || h >= 330 ? 'merah'
          : h < 50 ? (max < 0.75 ? 'coklat' : 'merah')
            : h < 75 ? 'coklat'
              : h < 165 ? 'hijau'
                : h < 290 ? 'biru'
                  : 'merah';
      hitung[k] = (hitung[k] ?? 0) + 1;
      berwarna++;
    } else {
      terang.push(max);
    }
  }
  if (total === 0) return null;
  if (berwarna / total >= 0.2) {
    return (Object.entries(hitung) as [KunciWarna, number][]).sort((a, b) => b[1] - a[1])[0][0];
  }
  terang.sort((a, b) => a - b);
  const v = terang[Math.floor(terang.length / 2)];
  return v > 0.82 ? 'putih' : v > 0.56 ? 'silver' : v > 0.28 ? 'abu' : 'hitam';
}

/** Tebak warna dari foto (data URL). Null kalau gagal; pegawai tetap bisa memilih sendiri. */
export async function tebakWarnaDariFoto(dataUrl: string): Promise<KunciWarna | null> {
  try {
    const img = new Image();
    img.src = dataUrl;
    await img.decode();
    const W = 64;
    const H = 40;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    // Bagian tengah foto: biasanya badan mobil, bukan lantai atau latar belakang
    const sw = img.naturalWidth * 0.6;
    const sh = img.naturalHeight * 0.45;
    ctx.drawImage(img, (img.naturalWidth - sw) / 2, img.naturalHeight * 0.25, sw, sh, 0, 0, W, H);
    return tebakWarna(ctx.getImageData(0, 0, W, H).data);
  } catch {
    return null;
  }
}
