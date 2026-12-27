# Tugas dikenali dari tenggat dan nama

Tab Tasks tidak punya kolom ID, dan nomor barisnya berubah saat baris disisipkan atau diurutkan. Kami memakai `tenggat|nama`, sama seperti kunci acara di skrip Google Calendar, supaya struktur tab Tasks tidak berubah dan kedua skrip sepakat soal identitas tugas.

## Consequences

- Mengganti nama atau tenggat memutus hubungan tugas dengan sesi lamanya.
- Dua tugas terbuka dengan nama dan tenggat yang sama tidak bisa ditandai Done dari aplikasi. API menolaknya daripada menebak barisnya.
