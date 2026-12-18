export const JENIS_LAYANAN = {
  full: 'Cuci Full',
  luar_saja: 'Luar Saja',
  bus: 'Bus',
  custom: 'Harga Khusus',
  gratis: 'Gratis',
} as const;

export type JenisLayanan = keyof typeof JENIS_LAYANAN;

export function labelJenis(jenis: string): string {
  return JENIS_LAYANAN[jenis as JenisLayanan] ?? jenis;
}

export function rupiah(n: number): string {
  return 'Rp' + Math.round(n).toLocaleString('id-ID');
}
