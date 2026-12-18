export type AbsenRow = {
  username: string;
  waktu_checkin: string | null;
  waktu_checkout: string | null;
};
export type TrxRow = { id: string; waktu_masuk: string | null; bagian_pegawai: number };

// Upah per mobil dibagi rata ke pegawai yang "aktif" saat mobil dicatat:
// sudah check-in sebelum mobil dicatat, dan belum menekan "Pulang".
// Pegawai yang tidak menekan "Pulang" dianggap masih bekerja (tidak ada jam tutup otomatis).
export function hitungUpahPerPegawai(transaksi: TrxRow[], absensi: AbsenRow[]): Map<string, number> {
  const hasil = new Map<string, number>();

  for (const t of transaksi) {
    if (!t.waktu_masuk) continue;
    const waktu = new Date(t.waktu_masuk).getTime();
    const aktif = absensi.filter((a) => {
      if (!a.waktu_checkin) return false;
      const masuk = new Date(a.waktu_checkin).getTime();
      const keluar = a.waktu_checkout ? new Date(a.waktu_checkout).getTime() : Infinity;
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
