# Satu modul Tracker untuk semua urusan Sheet

Rancangan awal memisahkan `api/client.ts` dan `api/queue.ts`. Dengan susunan itu setiap layar harus tahu urutan kirim antrean, muat ulang, dan tampilan sementara saat offline. Kami menyatukannya di modul `tracker`, dengan seam di `Kirim` (satu fungsi: aksi masuk, jawaban keluar). Ada tiga adapter: HTTP ke Apps Script, Sheet contoh di perangkat, dan `doPost` asli yang dijalankan di tes.

## Considered Options

- **Client dan antrean terpisah:** interface-nya lebih banyak, dan aturan urutan bocor ke layar.
- **Library sinkronisasi (TanStack Query dan sejenisnya):** cocok untuk cache baca, tetapi antrean berurutan dan aturan penolakan tetap harus ditulis sendiri.
