// Semua tampilan jam memakai WITA (UTC+8), apa pun zona waktu HP.
const WITA_MS = 8 * 60 * 60 * 1000;

export function tanggalWita(d: Date = new Date()): string {
  return new Date(d.getTime() + WITA_MS).toISOString().slice(0, 10);
}

export function jamWita(iso: string | null | undefined): string {
  if (!iso) return '-';
  return new Date(new Date(iso).getTime() + WITA_MS).toISOString().slice(11, 16);
}

export function geserTanggal(tanggal: string, hari: number): string {
  const d = new Date(`${tanggal}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + hari);
  return d.toISOString().slice(0, 10);
}

export function labelTanggal(tanggal: string): string {
  return new Date(`${tanggal}T00:00:00Z`).toLocaleDateString('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
}

// Contoh: "18 Des 2026 08:01 WITA"
export function waktuWitaLengkap(d: Date = new Date()): string {
  const tanggal = new Date(`${tanggalWita(d)}T00:00:00Z`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return `${tanggal} ${jamWita(d.toISOString())} WITA`;
}
