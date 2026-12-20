import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

// Simpan PDF (base64) lalu buka pilihan bagikan Android: simpan ke Drive, kirim WhatsApp, cetak, dll.
// Di browser (saat dicoba di komputer) langsung diunduh.
export async function bagikanPdf(nama: string, base64: string): Promise<void> {
  return bagikanBerkas(nama, base64, 'application/pdf', 'Simpan atau kirim PDF');
}

export async function bagikanBerkas(nama: string, base64: string, mime: string, judul: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    const a = document.createElement('a');
    a.href = `data:${mime};base64,${base64}`;
    a.download = nama;
    a.click();
    return;
  }
  const { uri } = await Filesystem.writeFile({ path: nama, data: base64, directory: Directory.Cache });
  try {
    await Share.share({ title: nama, files: [uri], dialogTitle: judul });
  } catch (e) {
    // Menutup pilihan bagikan tanpa memilih apa pun bukan kesalahan
    if (!/cancel/i.test(e instanceof Error ? e.message : String(e))) throw e;
  }
}
