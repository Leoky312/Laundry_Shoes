# Task 2 — Rendering Optimization (`LoundryShoes`)

Implementasi **Task 2 (Optimize Application Rendering)** ditambahkan secara terpisah tanpa mengubah file atau struktur proyek yang sudah ada.

## File yang Ditambahkan
- `src/hooks/useOptimizedList.ts` — Hook dengan `useMemo` (filtering, sorting, pagination) dan `useCallback` (handler pencarian, filter status, `loadMore`, `resetFilters`).
- `src/components/OptimizedOrderCard.tsx` — Pemisahan komponen kecil (*Component Separation*) dan pembungkusan `React.memo` (`OptimizedOrderCard`) beserta pembanding non-memo (`UnoptimizedOrderCard`) dan indikator jumlah render.
- `src/components/RenderingOptimizationDemo.tsx` — Komponen perbandingan interaktif **Before (Unoptimized)** vs **After (Optimized)** menggunakan data `src/data/orders.json`, React `<Profiler>`, serta `FlatList` teroptimasi (`initialNumToRender`, `maxToRenderPerBatch`, `windowSize`, `removeClippedSubviews`).
- `src/app/rendering-optimization.tsx` — Route Expo Router (`/rendering-optimization`) yang otomatis terdaftar tanpa mengubah `src/app/_layout.tsx`, terintegrasi dengan `usePerformanceMonitor` untuk menyimpan hasil *After Optimization*.

## Cara Demo & Verifikasi (Before vs After)
1. Jalankan aplikasi (`npx expo start`), login, lalu buka route `/rendering-optimization`.
2. Pilih mode **Before (Unoptimized)**, tekan **Trigger Parent Re-render** beberapa kali → perhatikan badge `Renders` pada tiap kartu ikut bertambah dan durasi commit `<Profiler>` tercatat pada kolom **BEFORE**.
3. Pindah ke mode **After (Optimized)**, tekan **Trigger Parent Re-render** lagi → badge `Renders` pada `OptimizedOrderCard` tetap stabil (tidak ikut re-render) karena `React.memo` + `useCallback`, dan daftar menggunakan `useMemo` + pagination `FlatList`.
4. Tekan **Simpan Baseline After** lalu klik **Lihat Perbandingan** (`/performance-monitor`) untuk membandingkan data sebelum dan sesudah optimasi.

## Tabel Perbandingan Before vs After (Sprint 11)

| Metrik | Before (Baseline) | After (Optimized) | Perubahan |
| --- | --- | --- | --- |
| Frame Rate (FPS) | | | |
| CPU / JS Load (%) | | | |
| RAM Usage (MB) | | | |
| Profiler Render Time (ms) | | | |
| Re-render Card saat Parent Update | Semua card re-render | Card tidak berubah tetap 1x | |
