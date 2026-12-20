export type AbsenRow = {
  username: string;
  waktu_checkin: string | null;
  waktu_checkout: string | null;
  pulang_otomatis?: string | null; // jam tutup, kalau lupa menekan Pulang (belum ada di Code.gs lama)
};
export type TrxRow = { id: string; waktu_masuk: string | null; bagian_pegawai: number };

// Upah per mobil dibagi rata ke pegawai yang "aktif" saat mobil dicatat:
// sudah check-in sebelum mobil dicatat, dan belum menekan "Pulang".
// Pegawai yang tidak menekan "Pulang" dianggap pulang pada jam tutup (pulang_otomatis dari server).
export function hitungUpahPerPegawai(transaksi: TrxRow[], absensi: AbsenRow[]): Map<string, number> {
  const hasil = new Map<string, number>();

  for (const t of transaksi) {
    if (!t.waktu_masuk) continue;
    const waktu = new Date(t.waktu_masuk).getTime();
    const aktif = absensi.filter((a) => {
      if (!a.waktu_checkin) return false;
      const masuk = new Date(a.waktu_checkin).getTime();
      const pulang = a.waktu_checkout || a.pulang_otomatis;
      const keluar = pulang ? new Date(pulang).getTime() : Infinity;
      return masuk <= waktu && keluar > waktu;
    });
    if (aktif.length === 0) continue;
    const bagi = Number(t.bagian_pegawai) / aktif.length;
    for (const a of aktif) {
      hasil.set(a.username, (hasil.get(a.username) ?? 0) + bagi);
    }
  }
  return hasil;
}
