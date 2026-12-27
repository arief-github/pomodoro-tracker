# Semua permintaan memakai POST text/plain

Web app Apps Script tidak bisa menjawab permintaan preflight CORS dan tidak bisa mengatur kode status HTTP. Karena itu semua aksi, termasuk membaca, dikirim sebagai `POST` dengan isi JSON bertipe `text/plain`, dan keberhasilan dibaca dari `ok` di dalam jawaban. Kunci akses ikut di isi permintaan supaya tidak tercatat di URL. Jangan "merapikan" ini menjadi `application/json` atau header `Authorization`: browser akan memblokirnya.
