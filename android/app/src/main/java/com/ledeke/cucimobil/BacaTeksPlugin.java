package com.ledeke.cucimobil;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Rect;
import android.util.Base64;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

/**
 * Membaca tulisan dari foto langsung di HP dengan Google ML Kit (model ikut di dalam APK,
 * tanpa internet). Dipakai untuk mengisi plat nomor otomatis; pemilihan plat dilakukan di
 * sisi aplikasi (src/lib/plat.ts).
 */
@CapacitorPlugin(name = "BacaTeks")
public class BacaTeksPlugin extends Plugin {

    private TextRecognizer pengenal;

    private TextRecognizer pengenal() {
        if (pengenal == null) {
            pengenal = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        }
        return pengenal;
    }

    @PluginMethod
    public void baca(PluginCall call) {
        String gambar = call.getString("gambar");
        if (gambar == null || gambar.isEmpty()) {
            call.reject("Gambar kosong.");
            return;
        }
        int koma = gambar.indexOf(',');
        if (gambar.startsWith("data:") && koma >= 0) gambar = gambar.substring(koma + 1);

        Bitmap bitmap;
        try {
            byte[] bytes = Base64.decode(gambar, Base64.DEFAULT);
            bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
        } catch (IllegalArgumentException e) {
            call.reject("Gambar tidak valid.");
            return;
        }
        if (bitmap == null) {
            call.reject("Gambar tidak bisa dibuka.");
            return;
        }

        final Bitmap bmp = bitmap;
        pengenal().process(InputImage.fromBitmap(bmp, 0))
            .addOnSuccessListener(hasil -> {
                JSArray baris = new JSArray();
                int blok = 0;
                for (Text.TextBlock b : hasil.getTextBlocks()) {
                    for (Text.Line l : b.getLines()) {
                        JSObject o = new JSObject();
                        o.put("teks", l.getText());
                        o.put("blok", blok);
                        Rect r = l.getBoundingBox();
                        o.put("tinggi", r != null ? r.height() : 0);
                        baris.put(o);
                    }
                    blok++;
                }
                JSObject res = new JSObject();
                res.put("baris", baris);
                call.resolve(res);
                bmp.recycle();
            })
            .addOnFailureListener(e -> {
                bmp.recycle();
                call.reject("Gagal membaca tulisan: " + e.getMessage());
            });
    }

    @Override
    protected void handleOnDestroy() {
        if (pengenal != null) pengenal.close();
        super.handleOnDestroy();
    }
}
