# Notifikasi dibuat aplikasi, bukan push dari server

Notifikasi waktu habis ditampilkan oleh aplikasi sendiri selama masih terbuka. Notifikasi yang pasti tepat waktu saat layar HP terkunci atau aplikasi ditutup memerlukan Web Push, yaitu server yang menyimpan langganan perangkat dan menjadwalkan kiriman. Aplikasi ini sengaja hanya berupa file statis dan Apps Script, jadi keterbatasan itu diterima dan dijelaskan di Pengaturan.

## Considered Options

- **Web Push:** tepat waktu, tetapi menambah server, kunci VAPID, dan data langganan yang harus dirawat.
- **Pemicu waktu Apps Script:** tidak perlu server baru, tetapi jadwalnya tidak tepat sampai ke menit.
