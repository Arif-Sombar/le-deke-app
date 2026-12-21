// Cuaca dari backend (Open-Meteo, diambil otomatis). Lihat bagian CUACA di apps-script/Code.gs.
export type KelompokHujan = 'kering' | 'gerimis' | 'hujan';

export type RingkasCuaca = {
  sumber: 'tercatat' | 'prakiraan';
  jamBuka: number;
  jamTutup: number;
  hujanBuka: number; // mm, dari jamBuka sampai jamTutup
  hujanTotal: number; // mm, sehari penuh
  kelompok: KelompokHujan;
  kode: number | null; // kode cuaca WMO paling buruk saat jam buka
  jamDeras: number | null;
  suhuMin: number | null;
  suhuMaks: number | null;
  perJam: { jam: number; hujan: number | null; kode: number | null }[];
};

// Kode cuaca WMO (dipakai Open-Meteo)
export function labelKode(kode: number | null): string {
  if (kode === null) return '-';
  if (kode === 0) return 'Cerah';
  if (kode <= 2) return 'Cerah berawan';
  if (kode === 3) return 'Mendung';
  if (kode === 45 || kode === 48) return 'Berkabut';
  if (kode >= 51 && kode <= 57) return 'Gerimis';
  if (kode >= 61 && kode <= 67) return kode >= 65 ? 'Hujan lebat' : 'Hujan';
  if (kode >= 80 && kode <= 82) return kode === 82 ? 'Hujan lebat' : 'Hujan';
  if (kode >= 95) return 'Hujan petir';
  return 'Berawan';
}

export const LABEL_KELOMPOK: Record<KelompokHujan, string> = {
  kering: 'Tidak hujan',
  gerimis: 'Gerimis',
  hujan: 'Hujan',
};

export const WARNA_HUJAN = '#2563EB';

/** Latar sel jam menurut curah hujan (mm per jam). */
export function latarHujan(mm: number | null): string {
  if (!mm || mm < 0.1) return 'transparent';
  const a = Math.min(0.85, 0.15 + mm / 6);
  return `rgba(37, 99, 235, ${a.toFixed(2)})`;
}

export function angka(x: number): string {
  return String(x).replace('.', ',');
}

export function jamDua(j: number): string {
  return String(j).padStart(2, '0');
}
