import qrcode from 'qrcode-generator';

/** Modul QR (true = hitam) untuk teks/URL. */
export function modulQr(teks: string): boolean[][] {
  const qr = qrcode(0, 'M');
  qr.addData(teks);
  qr.make();
  const n = qr.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)));
}

/** Poster "Pantau antrian Anda" (PNG, base64 tanpa awalan data:) untuk dicetak dan ditempel di toko. */
export async function buatPoster(url: string): Promise<string> {
  await document.fonts?.ready;
  const W = 1240;
  const H = 1754; // A4 tegak, 150 dpi
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const font = (ukuran: number, tebal = 800) => `${tebal} ${ukuran}px 'Plus Jakarta Sans', system-ui, sans-serif`;
  g.fillStyle = '#1D4ED8';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#fff';
  g.font = font(56);
  g.fillText('Le-Deke', 120, 170);
  g.font = font(118);
  g.fillText('Pantau', 120, 380);
  g.fillText('antrian Anda', 120, 510);
  // QR di kotak putih
  const kotak = 760;
  const x0 = (W - kotak) / 2;
  const y0 = 640;
  g.beginPath();
  g.roundRect(x0, y0, kotak, kotak, 48);
  g.fill();
  const m = modulQr(url);
  const tepi = 56;
  const s = (kotak - tepi * 2) / m.length;
  g.fillStyle = '#0E1838';
  m.forEach((baris, r) => baris.forEach((hitam, k) => { if (hitam) g.fillRect(x0 + tepi + k * s, y0 + tepi + r * s, Math.ceil(s), Math.ceil(s)); }));
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.font = font(52, 700);
  g.fillText('Pindai dengan kamera HP', W / 2, 1530);
  g.font = font(36, 500);
  g.fillText('Lihat nomor antrian dan perkiraan waktu selesai', W / 2, 1600);
  return c.toDataURL('image/png').split(',')[1];
}
