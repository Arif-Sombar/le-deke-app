// Data antrian cuci dari server (aksi 'antrian', 'selesaiCuci', dan bagian 'antrian' di 'dashboard')
export type MobilAntrian = {
  id: string;
  nomor: number;
  warna: string;
  plat: string;
  menitBerjalan?: number; // sedang dicuci
  sisaMenit?: number; // sedang dicuci
  tungguMenit?: number; // antri
};

export type DataAntrian = {
  jam: string;
  menitCuci: number;
  tempat: { no: number; mobil: MobilAntrian | null }[];
  antri: MobilAntrian[];
  siap: MobilAntrian[];
};

export const nomorDua = (n: number) => String(n).padStart(2, '0');
