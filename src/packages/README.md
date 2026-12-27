# Modul

Setiap folder di sini adalah modul dalam: banyak perilaku di balik interface kecil.

```
<nama>/
  index.ts   interface, satu-satunya yang boleh diimpor dari luar
  lib/       implementasi, tertutup dari luar
  tests/     tes lewat interface
```

| Modul | Interface | Yang disembunyikan |
|---|---|---|
| `tracker` | tugas, tandai Done, urungkan, catat sesi, riwayat | antrean offline, urutan kirim, tampilan sementara, penolakan, kontrak API |
| `timer` | mulai, jeda, lanjut, hentikan, lewati, periksa | jam selesai, siklus, pemulihan setelah aplikasi ditutup, dua tab |
| `laporan` | `ringkas(sesi, dari, sampai)` | pengelompokan hari, minggu, dan tugas |
| `pengaturan` | muat, simpan, periksa isian | nilai bawaan dan batas |
| `simpanan` | baca, tulis, langgan | localStorage, awalan kunci, data rusak, cadangan memori |
| `tanggal` | tanggal sebagai teks yyyy-MM-dd | zona waktu |

- **Impor hanya lewat `index.ts`.** `npm run lint:boundaries` menolak impor ke `lib/`, siklus, dan tes yang melewati interface.
- **Jangan jadikan `index.ts` barrel** yang mengekspor ulang seluruh isi folder. Ekspor hanya yang dipakai pemanggil.
- **`lihat()` hanya berubah saat ada yang perlu dirender.** Sisa waktu dibaca lewat `timer.sisaMs()` dan ditulis langsung ke DOM, bukan lewat state React.
- **Seam ke Sheet adalah `Kirim`** di modul `tracker`. Tes memakai `apps-script/*.gs` asli dengan layanan Google tiruan, jadi perubahan kontrak di satu sisi langsung ketahuan.
