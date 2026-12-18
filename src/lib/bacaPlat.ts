import { Capacitor, registerPlugin } from '@capacitor/core';
import { cariPlat, type BarisTeks } from './plat';

// Plugin Android buatan sendiri: android/app/src/main/java/com/ledeke/cucimobil/BacaTeksPlugin.java
const BacaTeks = registerPlugin<{ baca(o: { gambar: string }): Promise<{ baris: BarisTeks[] }> }>('BacaTeks');

/** Baca plat dari foto (data URL). Null kalau tidak terbaca atau sedang dibuka di browser. */
export async function bacaPlat(dataUrl: string): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null;
  try {
    const { baris } = await BacaTeks.baca({ gambar: dataUrl });
    return cariPlat(baris);
  } catch {
    return null;
  }
}
