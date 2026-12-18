import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';

const SISI_MAKS = 1280;
const KUALITAS = 0.7;

// Ambil foto dari kamera belakang, hasil berupa data URL JPEG yang sudah dikecilkan.
// Mengembalikan null kalau pengguna membatalkan.
export async function ambilFoto(): Promise<string | null> {
  let dataUrl: string | undefined;
  try {
    const foto = await Camera.getPhoto({
      source: CameraSource.Camera,
      resultType: CameraResultType.DataUrl,
      quality: 70,
      width: SISI_MAKS,
      height: SISI_MAKS,
      correctOrientation: true,
      saveToGallery: false,
      webUseInput: true,
    });
    dataUrl = foto.dataUrl;
  } catch (e) {
    const pesan = e instanceof Error ? e.message : String(e);
    if (/cancel/i.test(pesan)) return null;
    throw new Error('Kamera tidak bisa dibuka: ' + pesan);
  }
  if (!dataUrl) return null;
  return kecilkan(dataUrl);
}

// Jaga-jaga (mis. saat dicoba di browser): pastikan sisi terpanjang <= 1280px, JPEG 0.7.
async function kecilkan(dataUrl: string): Promise<string> {
  try {
    const img = new Image();
    img.src = dataUrl;
    await img.decode();
    const skala = Math.min(1, SISI_MAKS / Math.max(img.naturalWidth, img.naturalHeight));
    if (skala === 1 && dataUrl.startsWith('data:image/jpeg')) return dataUrl;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * skala);
    canvas.height = Math.round(img.naturalHeight * skala);
    const ctx = canvas.getContext('2d');
    if (!ctx) return dataUrl;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', KUALITAS);
  } catch {
    return dataUrl;
  }
}

// Ubah link Google Drive jadi link gambar kecil untuk ditampilkan
export function thumbnailDrive(url: string | null, lebar = 200): string | null {
  if (!url) return null;
  const m = /\/d\/([\w-]+)/.exec(url) || /[?&]id=([\w-]+)/.exec(url);
  return m ? `https://drive.google.com/thumbnail?id=${m[1]}&sz=w${lebar}` : url;
}
