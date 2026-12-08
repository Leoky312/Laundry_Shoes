# Task 1 — Performance Monitoring & Baseline (`LoundryShoes`)

Implementasi **Task 1 (Monitor Performance)** ditambahkan secara terpisah tanpa mengubah file atau struktur proyek yang sudah ada.

## File yang Ditambahkan
- `src/hooks/usePerformanceMonitor.ts` — Hook untuk mengukur **FPS** (`fps`, `minFps`, `avgFps`), **frame time & JS thread load (%)**, **JS heap / RAM** (jika tersedia di runtime), **mount time**, **React Profiler render count/duration**, serta menyimpan data **baseline** ke storage lokal.
- `src/components/PerformanceMonitorPanel.tsx` — Komponen UI dashboard monitoring live, form **Record Baseline**, riwayat baseline, fitur salin laporan ke clipboard, dan daftar tools profiling.
- `src/app/performance-monitor.tsx` — Halaman Expo Router (`/performance-monitor`) yang otomatis terdaftar tanpa mengubah `src/app/_layout.tsx`.

## Cara Menjalankan & Mencatat Baseline
1. Jalankan aplikasi seperti biasa (`npx expo start`).
2. Setelah login, akses route `/performance-monitor` (misalnya melalui URL web `http://localhost:8081/performance-monitor` atau navigasi ke `/performance-monitor`).
3. Untuk pengukuran **CPU %** dan **RAM** native secara penuh, buka salah satu profiler berikut secara bersamaan:
   - **Expo Development Tools** (`j` untuk React Native DevTools / toggle Performance Monitor di Dev Menu)
   - **React Profiler** (pada tab Profiler di React Native DevTools)
   - **Android Studio Profiler** (CPU & Memory)
   - **Xcode Instruments** (Time Profiler & Allocations)
4. Tekan **Record Baseline** pada panel untuk menyimpan snapshot awal.

## Tabel Pencatatan Baseline (Before Optimization)

| Alur / Halaman | Perangkat & OS | FPS | CPU Usage | RAM Usage | Mount / Render Time | Catatan |
| --- | --- | --- | --- | --- | --- | --- |
| Customer Home (`/(customer)/(tabs)`) | | | | | | |
| Admin Dashboard (`/(admin)/(tabs)`) | | | | | | |
| Booking / Cart | | | | | | |
| Performance Monitor (`/performance-monitor`) | | | | | | |
