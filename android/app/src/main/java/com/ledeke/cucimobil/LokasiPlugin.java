package com.ledeke.cucimobil;

import android.Manifest;
import android.content.pm.PackageManager;
import android.location.Location;
import android.os.Build;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.location.CurrentLocationRequest;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.location.Priority;
import com.google.android.gms.tasks.CancellationTokenSource;

/**
 * Lokasi untuk check-in: posisi GPS baru (bukan simpanan lama), akurasinya, dan apakah
 * lokasinya berasal dari aplikasi pengubah lokasi (fake GPS). Izin lokasi diminta lebih dulu
 * oleh plugin @capacitor/geolocation di sisi aplikasi (src/lib/lokasi.ts).
 */
@CapacitorPlugin(name = "Lokasi")
public class LokasiPlugin extends Plugin {

    @PluginMethod
    public void ambil(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            call.reject("Izin lokasi tepat belum diberikan.", "IZIN");
            return;
        }
        CurrentLocationRequest permintaan = new CurrentLocationRequest.Builder()
            .setPriority(Priority.PRIORITY_HIGH_ACCURACY)
            .setMaxUpdateAgeMillis(0)
            .setDurationMillis(25000)
            .build();
        CancellationTokenSource batal = new CancellationTokenSource();
        try {
            LocationServices.getFusedLocationProviderClient(getContext())
                .getCurrentLocation(permintaan, batal.getToken())
                .addOnSuccessListener(loc -> {
                    if (loc == null) {
                        call.reject("Lokasi tidak didapat. Nyalakan GPS, lalu coba lagi.");
                        return;
                    }
                    JSObject hasil = new JSObject();
                    hasil.put("lat", loc.getLatitude());
                    hasil.put("lng", loc.getLongitude());
                    hasil.put("akurasi", loc.hasAccuracy() ? loc.getAccuracy() : -1);
                    hasil.put("palsu", palsu(loc));
                    call.resolve(hasil);
                })
                .addOnFailureListener(e -> call.reject("Gagal membaca GPS: " + e.getMessage()));
        } catch (SecurityException e) {
            call.reject("Izin lokasi tepat belum diberikan.", "IZIN");
        }
    }

    @SuppressWarnings("deprecation")
    private static boolean palsu(Location loc) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) return loc.isMock();
        return loc.isFromMockProvider();
    }
}
