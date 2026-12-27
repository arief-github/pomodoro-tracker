# Pomodoro Tracker

Timer Pomodoro yang mengambil tugas dari Google Sheet, menandainya Done, dan mencatat sesi fokus. Bisa dipasang di HP dan laptop (PWA), tetap jalan tanpa internet, dan laporannya bisa dicetak.

Sebelum dihubungkan ke Sheet, aplikasi berjalan dalam mode contoh.

## Menghubungkan ke Sheet

1. Buka spreadsheet tracker, lalu **Extensions > Apps Script**. Skrip Tracker harus sudah ada di sana (salinannya: `apps-script/Tracker.gs`).
2. Di proyek yang sama (jangan membuat proyek baru), klik **+ > Script** di samping Files, buat file bernama `Pomodoro`, tempel isi `apps-script/Pomodoro.gs`, lalu simpan.
3. Pilih fungsi `buatKunciPomodoro`, klik **Run**, dan salin kunci dari **Execution log**.
4. **Deploy > New deployment > Web app**. Execute as: **Me**. Who has access: **Anyone**. Salin URL yang berakhiran `/exec`, lalu buka di jendela Incognito. Harus muncul "API Pomodoro aktif"; jika ada masalah pemasangan, pesannya tampil di sana.
5. Di aplikasi, buka **Pengaturan**, isi URL dan kunci, lalu **Tes koneksi dan simpan**. Ulangi langkah ini di setiap perangkat.

Tab "Sesi Fokus" dibuat otomatis saat sesi pertama selesai.

Jika `Pomodoro.gs` berubah, pakai **Deploy > Manage deployments > Edit > New version** supaya URL tidak berganti. Jika kunci bocor, jalankan `gantiKunciPomodoro` lalu isi kunci baru di aplikasi.

## Rilis ke GitHub Pages

1. **Settings > General > Danger Zone > Change visibility**: jadikan publik. Akun gratis hanya bisa memakai Pages dari repo publik.
2. **Settings > Pages**: pilih Source **GitHub Actions**.
3. **Actions > Uji dan rilis > Run workflow**.

Setelah itu setiap push ke `main` diuji lalu dirilis ke `https://<akun>.github.io/<nama-repo>/`.

Jangan menulis URL Apps Script atau kunci di kode maupun `.env`: hasil build bisa dibaca siapa saja.

## Pengembangan

```bash
npm install
npm run dev      # http://localhost:5173, mode contoh
npm run check    # tipe, batas modul, dan tes
npm run build
```

Istilah ada di [CONTEXT.md](CONTEXT.md), susunan modul di [src/packages/README.md](src/packages/README.md), dan alasan keputusan di [docs/adr](docs/adr).
