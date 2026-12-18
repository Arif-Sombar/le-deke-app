import type { Pengaturan, Sesi } from './lib/api';

// Tombol kembali Android. Layar yang membuka jendela (mis. foto besar) memanggil preventDefault
// pada event ini untuk menutup jendelanya sendiri, sehingga aplikasi tidak ikut keluar.
export const EVENT_KEMBALI = 'ledeke:kembali';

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
