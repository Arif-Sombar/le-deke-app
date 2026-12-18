import type { Pengaturan, Sesi } from './lib/api';

export type HasilCuci = { nomor_antrian: number; plat_nomor: string; jenis_layanan: string; harga: number };

export type Layar =
  | { nama: 'memuat' }
  | { nama: 'login'; pesan?: string }
  | { nama: 'checkin' }
  | { nama: 'dashboard' }
  | { nama: 'cuci' }
  | { nama: 'berhasil'; hasil: HasilCuci }
  | { nama: 'belanja' }
  | { nama: 'admin' }
  | { nama: 'update'; linkApk: string }
  | { nama: 'gagal'; pesan: string };

export type PropsLayar = {
  sesi: Sesi;
  pengaturan: Pengaturan;
  pindah: (l: Layar) => void;
  keluar: () => void;
};
