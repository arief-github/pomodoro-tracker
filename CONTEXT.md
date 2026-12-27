# Pomodoro Tracker

Aplikasi untuk mengerjakan tugas belajar dari tracker 2027 dengan teknik Pomodoro, lalu melihat berapa lama tiap tugas dikerjakan.

## Language

### Tugas

**Tugas**:
Satu baris pekerjaan belajar di tab Tasks.
_Avoid_: todo, item, task (kecuali nama tab)

**Tenggat**:
Tanggal terakhir sebuah tugas seharusnya selesai. Boleh kosong.
_Avoid_: due date, deadline

**Status**:
Keadaan tugas: Upcoming, Ongoing, Pending, atau Done.

**Kunci tugas**:
Gabungan tenggat dan nama yang mengenali sebuah tugas. Tugas yang diganti nama atau tenggatnya dianggap tugas baru.
_Avoid_: ID baris, nomor

**Urungkan**:
Mengembalikan tugas yang baru ditandai Done ke status semulanya.
_Avoid_: batal, reset

### Fokus

**Sesi**:
Satu masa fokus yang selesai penuh untuk satu tugas. Fokus yang dihentikan bukan sesi.
_Avoid_: pomodoro, blok (blok adalah jadwal di Google Calendar)

**Fase**:
Jenis hitungan waktu: fokus, istirahat, atau istirahat panjang.
_Avoid_: mode

**Siklus**:
Rangkaian fokus dan istirahat yang ditutup oleh satu istirahat panjang.
_Avoid_: ronde, set

**Tanggal sesi**:
Tanggal saat sesi dimulai. Sesi yang melewati tengah malam tetap milik malam itu.

**Bel**:
Bunyi pendek saat waktu habis.
_Avoid_: alarm

**Suara latar**:
Rekaman suasana yang diulang selama fokus berjalan: hujan, sungai, kafe, atau hutan.
_Avoid_: musik, ambience

### Sinkronisasi

**Sheet**:
Spreadsheet tracker 2027, pemilik tunggal data tugas dan sesi.
_Avoid_: server, database

**Antrean**:
Perubahan yang sudah terjadi di perangkat tetapi belum diterima Sheet.
_Avoid_: outbox, pending

**Mode contoh**:
Aplikasi berjalan dengan tugas contoh sebelum dihubungkan ke Sheet. Datanya tidak pernah dikirim ke Sheet.
_Avoid_: demo, mock
