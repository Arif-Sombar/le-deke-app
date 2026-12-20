import { VERSI_KODE } from './versi';

const API_URL = import.meta.env.VITE_API_URL as string | undefined;
const KUNCI_SESI = 'ledeke_sesi';
// Apps Script bisa butuh puluhan detik (mis. menyimpan foto ke Drive), jadi batasnya longgar
const BATAS_WAKTU_MS = 90_000;
const PESAN_LAMBAT = 'Server terlalu lama menjawab. Periksa sinyal internet lalu coba lagi.';

/** Alamat halaman publik di Web App: 'antrian' (HP pelanggan) atau 'tv' (papan TV). */
export const alamatHalaman = (p: 'antrian' | 'tv'): string | null => (API_URL ? `${API_URL}?p=${p}` : null);

export type Peran = 'pegawai' | 'owner';
export type Sesi = { token: string; username: string; nama: string; peran: Peran };

export type Pengaturan = {
  harga: { full: number; luar_saja: number; bus: number };
  kategoriBelanja: string[];
  lokasiToko: { lat: number; lng: number; radius: number; akurasiMaks: number } | null;
  hargaCustomMaks: number; // 0 = tanpa batas
  belanjaMaks: number; // 0 = tanpa batas
  versiMinimal: number;
  linkApk: string;
  bagi?: { pegawai: number; owner: number; kas: number }; // belum ada di deployment lama
  jamTutup?: string; // "17:00"; kosong/tidak ada = tanpa pulang otomatis
};

export const BAGI_BAWAAN = { pegawai: 0.4, owner: 0.4, kas: 0.2 };

export class ApiError extends Error {
  keluar = false;
  perluUpdate = false;
  linkApk = '';
}

// Event global supaya App bisa bereaksi (ke layar login / layar update) dari mana saja
export const EVENT_KELUAR = 'ledeke:keluar';
export const EVENT_UPDATE = 'ledeke:update';

export function ambilSesi(): Sesi | null {
  try {
    const s = localStorage.getItem(KUNCI_SESI);
    return s ? (JSON.parse(s) as Sesi) : null;
  } catch {
    return null;
  }
}

export function simpanSesi(s: Sesi | null) {
  if (s) localStorage.setItem(KUNCI_SESI, JSON.stringify(s));
  else localStorage.removeItem(KUNCI_SESI);
}

export async function panggil<T>(action: string, data: Record<string, unknown> = {}): Promise<T> {
  if (!API_URL) throw new ApiError('Alamat server belum diatur (VITE_API_URL). Hubungi pembuat aplikasi.');

  // Sinyal buruk bisa membuat permintaan menggantung lama; hentikan supaya pegawai bisa mencoba lagi
  // (simpan mobil/belanja memakai idKirim, jadi kiriman ulang tidak tercatat dua kali)
  const batas = new AbortController();
  const timer = window.setTimeout(() => batas.abort(), BATAS_WAKTU_MS);
  let res: Response;
  let json: Record<string, unknown> | null = null;
  try {
    try {
      // text/plain supaya tidak ada CORS preflight (Apps Script tidak menjawab OPTIONS)
      res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, token: ambilSesi()?.token, versi: VERSI_KODE, ...data }),
        redirect: 'follow',
        signal: batas.signal,
      });
    } catch {
      throw new ApiError(batas.signal.aborted
        ? PESAN_LAMBAT
        : 'Tidak bisa terhubung ke server. Periksa koneksi internet lalu coba lagi.');
    }
    try {
      json = await res.json();
    } catch {
      if (batas.signal.aborted) throw new ApiError(PESAN_LAMBAT);
      json = null;
    }
  } finally {
    window.clearTimeout(timer);
  }
  if (!json) throw new ApiError(`Server tidak merespons dengan benar (kode ${res.status}). Coba lagi.`);

  if (typeof json.error === 'string') {
    const err = new ApiError(json.error);
    err.keluar = json.keluar === true;
    err.perluUpdate = json.perluUpdate === true;
    err.linkApk = typeof json.linkApk === 'string' ? json.linkApk : '';
    if (err.keluar) {
      simpanSesi(null);
      window.dispatchEvent(new CustomEvent(EVENT_KELUAR, { detail: err.message }));
    }
    if (err.perluUpdate) window.dispatchEvent(new CustomEvent(EVENT_UPDATE, { detail: err.linkApk }));
    throw err;
  }
  return json as T;
}

export function pesanError(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
