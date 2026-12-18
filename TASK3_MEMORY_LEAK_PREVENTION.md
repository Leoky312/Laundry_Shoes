# Task 3 — Prevent Memory Leak (`LoundryShoes`)

Implementasi **Task 3 (Prevent Memory Leak)** ditambahkan secara terpisah tanpa mengubah file atau struktur proyek yang sudah ada.

## File yang Ditambahkan
- `src/hooks/useMemoryLeakGuard.ts` — Hook reusable untuk mendaftarkan dan membersihkan **event listener**, **subscription**, **timer** (`setTimeout` / `setInterval`), serta **network request** (`AbortController`) secara otomatis saat komponen *unmount* melalui `useEffect`.
- `src/components/MemoryLeakPreventionDemo.tsx` — Komponen interaktif perbandingan **Without Cleanup (Leak)** vs **With Cleanup (Safe)** untuk menguji siklus *mount/unmount* dan simulasi navigasi berulang, lengkap dengan status resource aktif dan checklist cleanup.
- `src/app/memory-leak-prevention.tsx` — Route Expo Router (`/memory-leak-prevention`) yang otomatis terdaftar tanpa mengubah `src/app/_layout.tsx`, terintegrasi dengan `usePerformanceMonitor` untuk menyimpan snapshot verifikasi memori.

## Pola Cleanup yang Sudah Ada di Proyek
- `src/app/_layout.tsx` — Membersihkan `AppState.addEventListener` saat unmount.
- `src/context/NetworkContext.tsx` & `src/context/AuthContext.tsx` — Memanggil `unsubscribe()` pada `NetInfo` dan `onAuthError`, serta `window.removeEventListener` di web.
- `src/screens/SplashScreen.js` — Membersihkan `setInterval` (`clearInterval`) dan `setTimeout` (`clearTimeout`) di return `useEffect`.
- `src/screens/BookingScreen.js`, `src/screens/OrderTrackingScreen.js`, `src/screens/ProfileScreen.js` — Membersihkan subscription lokasi outlet (`unsubscribe`).
- `src/components/RouteMapView.tsx` — Membersihkan `window.removeEventListener('message', ...)`.
- `src/services/routing.ts` — Menggunakan `AbortController` dan `clearTimeout` pada permintaan rute.

## Cara Demo & Verifikasi (Navigasi Berulang & Resource Cleanup)
1. Jalankan aplikasi (`npx expo start`), login, lalu buka route `/memory-leak-prevention`.
2. Pilih mode **Without Cleanup (Leak)**, lalu tekan **Simulasi Navigasi (3x)** atau **Unmount Widget** → perhatikan `Leaked Timers` dan `Retained refs` bertambah dan tetap tertinggal saat widget dilepas. Tekan **Bersihkan Simulasi Leak** untuk mereset simulasi.
3. Pindah ke mode **With Cleanup (Safe)**, tekan **Simulasi Navigasi (3x)** → saat widget di-unmount, seluruh `Resource Aktif (Safe)` kembali ke **0** karena listener, subscription, timer, dan `AbortController` dilepas otomatis oleh `useEffect` cleanup.
4. Tekan **Simpan Snapshot Task 3** lalu klik **Lihat Perbandingan** (`/performance-monitor`) untuk membandingkan hasil RAM dan FPS dengan baseline awal.

## Tabel Verifikasi Memory & Resource Cleanup (Sprint 11)

| Skenario Uji | Active Listeners | Active Timers | Active Subscriptions | RAM Usage (MB) | Status |
| --- | --- | --- | --- | --- | --- |
| Without Cleanup (Setelah 3x Navigasi) | | | | | |
| With Cleanup (Setelah 3x Navigasi / Unmount) | 0 | 0 | 0 | | |
