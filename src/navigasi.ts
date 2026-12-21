import type { Pengaturan, Sesi } from './lib/api';

// Tombol kembali Android. Layar yang membuka jendela (mis. foto besar) memanggil preventDefault
// pada event ini untuk menutup jendelanya sendiri, sehingga aplikasi tidak ikut keluar.
export const EVENT_KEMBALI = 'ledeke:kembali';

export type HasilCuci = {
  nomor_antrian: number; plat_nomor: string; jenis_layanan: string; harga: number;
  // Hanya dari Code.gs yang sudah punya fitur antrian
  warna?: string; status_cuci?: string; tempat?: number;
};

export type Layar =
  | { nama: 'memuat' }
  | { nama: 'login'; pesan?: string }
  | { nama: 'checkin' }
  | { nama: 'dashboard'; pesan?: string } // pesan: konfirmasi singkat setelah menyimpan
  | { nama: 'cuci'; nomorBerikut?: number }
  | { nama: 'berhasil'; hasil: HasilCuci }
  | { nama: 'belanja' }
  | { nama: 'antrian' }
  | { nama: 'admin' }
  | { nama: 'update'; linkApk: string }
  | { nama: 'gagal'; pesan: string };

export type PropsLayar = {
  sesi: Sesi;
  pengaturan: Pengaturan;
  pindah: (l: Layar) => void;
  keluar: () => void;
};
