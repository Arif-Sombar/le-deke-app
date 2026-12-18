import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

// Simpan PDF (base64) lalu buka pilihan bagikan Android: simpan ke Drive, kirim WhatsApp, cetak, dll.
// Di browser (saat dicoba di komputer) langsung diunduh.
export async function bagikanPdf(nama: string, base64: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    const a = document.createElement('a');
    a.href = `data:application/pdf;base64,${base64}`;
    a.download = nama;
    a.click();
    return;
  }
  const { uri } = await Filesystem.writeFile({ path: nama, data: base64, directory: Directory.Cache });
  try {
    await Share.share({ title: nama, files: [uri], dialogTitle: 'Simpan atau kirim PDF' });
  } catch (e) {
    // Menutup pilihan bagikan tanpa memilih apa pun bukan kesalahan
    if (!/cancel/i.test(e instanceof Error ? e.message : String(e))) throw e;
  }
}
