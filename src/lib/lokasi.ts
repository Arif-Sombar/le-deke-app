import { Capacitor, registerPlugin } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';

export type Lokasi = { lat: number; lng: number; akurasi: number; palsu: boolean };

// Plugin Android buatan sendiri: android/app/src/main/java/com/ledeke/cucimobil/LokasiPlugin.java
const LokasiAsli = registerPlugin<{ ambil(): Promise<Lokasi> }>('Lokasi');

/** Posisi GPS terbaru untuk check-in, termasuk akurasi dan tanda lokasi palsu (fake GPS). */
export async function ambilLokasi(): Promise<Lokasi> {
  if (!Capacitor.isNativePlatform()) {
    // Saat dicoba di browser: tidak ada cara mendeteksi lokasi palsu
    const p = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 20000 });
    return { lat: p.coords.latitude, lng: p.coords.longitude, akurasi: p.coords.accuracy, palsu: false };
  }
  const izin = await Geolocation.requestPermissions({ permissions: ['location'] });
  if (izin.location !== 'granted') {
    throw new Error(
      izin.coarseLocation === 'granted'
        ? 'Izin lokasi masih "perkiraan". Buka pengaturan izin aplikasi Le-Deke, pilih Lokasi, lalu nyalakan "Gunakan lokasi akurat".'
        : 'Izin lokasi ditolak. Buka pengaturan izin aplikasi Le-Deke, lalu izinkan Lokasi.'
    );
  }
  return LokasiAsli.ambil();
}

/** Jarak dua titik dalam meter (rumus Haversine, sama dengan di Code.gs). */
export function jarakMeter(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
