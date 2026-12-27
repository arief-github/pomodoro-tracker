/**
 * Tracker Belajar 2027: Google Form, Done Date otomatis, blok belajar di Google Calendar,
 * reminder, dan rekap mingguan.
 * Versi 27 Desember 2026, revisi 2.
 * Cara pasang: Extensions > Apps Script, tempel seluruh isi file ini, simpan,
 * muat ulang spreadsheet, lalu pilih Tracker > Pasang otomatisasi.
 */
const KOLOM = { TUGAS: 2, PROYEK: 3, KATEGORI: 4, PRIORITAS: 5, TENGGAT: 6, STATUS: 7, SELESAI: 8, CATATAN: 9, JUMLAH: 9 };
const JUDUL = { TUGAS: 'Nama tugas', PROYEK: 'Proyek', KATEGORI: 'Kategori', PRIORITAS: 'Prioritas', TENGGAT: 'Tenggat', CATATAN: 'Link atau catatan' };

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Tracker')
    .addItem('Pasang otomatisasi', 'pasangOtomatisasi')
    .addItem('Perbarui pilihan di form', 'perbaruiPilihanForm')
    .addItem('Sinkronkan Calendar sekarang', 'sinkronkanCalendar')
    .addSeparator()
    .addItem('Kirim contoh reminder', 'contohReminder')
    .addItem('Kirim contoh rekap mingguan', 'contohRekap')
    .addToUi();
}

/** Mengisi Done Date saat Status menjadi Done, dan mengosongkannya bila status diubah kembali. */
function onEdit(e) {
  const sheet = e.range.getSheet();
  if (sheet.getName() !== 'Tasks') return;
  if (e.range.getColumn() > KOLOM.STATUS || e.range.getLastColumn() < KOLOM.STATUS) return;
  const awal = Math.max(2, e.range.getRow());
  const jumlah = e.range.getLastRow() - awal + 1;
  if (jumlah < 1) return;
  const status = sheet.getRange(awal, KOLOM.STATUS, jumlah, 1).getValues();
  const selesai = sheet.getRange(awal, KOLOM.SELESAI, jumlah, 1);
  const sekarang = new Date();
  selesai.setValues(selesai.getValues().map(function (baris, i) {
    return [status[i][0] === 'Done' ? baris[0] || sekarang : ''];
  }));
}

/**
 * Membuat form, kalender, dan jadwal email. Aman dijalankan berulang kali.
 * Hasil tiap langkah ditulis ke "Status otomatisasi" di tab Pengaturan.
 */
function pasangOtomatisasi() {
  // Menampilkan lagi halaman izin bila ada izin yang belum dicentang.
  ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);
  const ss = SpreadsheetApp.getActive();
  lengkapiPengaturan_(ss);
  const set = bacaPengaturan_(ss);
  const gagal = [];
  const langkah = function (nama, kerja) {
    tulisPengaturan_(ss, 'Status otomatisasi', 'Sedang memasang: ' + nama);
    SpreadsheetApp.flush();
    try { kerja(); } catch (err) { gagal.push(nama + ': ' + err.message); }
  };

  langkah('jadwal lama', function () {
    const milikTracker = ['terimaForm', 'saatDiedit', 'reminderHarian', 'rekapMingguan'];
    ScriptApp.getProjectTriggers().forEach(function (t) {
      if (milikTracker.indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
    });
  });
  langkah('Google Form', function () {
    const form = ambilForm_(true);
    isiPilihan_(form, ss);
    tulisPengaturan_(ss, 'Link Google Form', form.getPublishedUrl());
    ScriptApp.newTrigger('terimaForm').forForm(form).onFormSubmit().create();
  });
  langkah('email', function () {
    ScriptApp.newTrigger('reminderHarian').timeBased().everyDays(1).atHour(set.jamReminder).inTimezone(set.tz).create();
    ScriptApp.newTrigger('rekapMingguan').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(set.jamRekap).inTimezone(set.tz).create();
  });
  langkah('Google Calendar', function () {
    ScriptApp.newTrigger('saatDiedit').forSpreadsheet(ss).onEdit().create();
    if (!set.calendar) return;
    ambilKalender_(true, set.tz);
    sinkron_(ss);
  });

  const waktu = Utilities.formatDate(new Date(), set.tz, 'dd/MM/yyyy HH:mm');
  tulisPengaturan_(ss, 'Status otomatisasi', gagal.length ? 'Gagal (' + waktu + '). ' + gagal.join(' | ') : 'Aktif sejak ' + waktu);
  SpreadsheetApp.flush();
  if (gagal.length) throw new Error(gagal.join(' | '));
  ss.toast('Form, Calendar, dan jadwal email sudah aktif. Link form ada di tab Pengaturan.', 'Tracker', 10);
}

function perbaruiPilihanForm() {
  const form = ambilForm_(false);
  if (!form) throw new Error('Form belum ada. Jalankan Tracker > Pasang otomatisasi dulu.');
  isiPilihan_(form, SpreadsheetApp.getActive());
  SpreadsheetApp.getActive().toast('Pilihan proyek dan kategori sudah diperbarui.', 'Tracker');
}

/** Dipanggil setiap kali form dikirim: menambah satu baris di tab Tasks. */
function terimaForm(e) {
  const kunci = LockService.getScriptLock();
  kunci.waitLock(30000);
  try {
    const ss = SpreadsheetApp.getActive();
    const jawab = {};
    e.response.getItemResponses().forEach(function (r) { jawab[r.getItem().getTitle()] = r.getResponse(); });
    const tenggat = jawab[JUDUL.TENGGAT] ? Utilities.parseDate(jawab[JUDUL.TENGGAT], ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd') : '';
    const sheet = ss.getSheetByName('Tasks');
    const baris = barisKosong_(sheet);
    sheet.getRange(baris, KOLOM.TUGAS, 1, 8).setValues([[
      teks_(jawab[JUDUL.TUGAS]), jawab[JUDUL.PROYEK] || '', jawab[JUDUL.KATEGORI] || '', jawab[JUDUL.PRIORITAS] || '',
      tenggat, 'Upcoming', '', teks_(jawab[JUDUL.CATATAN])
    ]]);
    SpreadsheetApp.flush();
  } finally {
    kunci.releaseLock();
  }
  cobaSinkron_();
}

function reminderHarian() {
  try {
    const form = ambilForm_(false);
    if (form) isiPilihan_(form, SpreadsheetApp.getActive());
  } catch (err) {
    console.error('Pilihan form gagal diperbarui: ' + err.message);
  }
  cobaSinkron_();
  kirimReminder_(false);
}
function rekapMingguan() { kirimRekap_(false); }
function contohReminder() { kirimReminder_(true); }
function contohRekap() { kirimRekap_(true); }

function kirimReminder_(contoh) {
  const ss = SpreadsheetApp.getActive();
  const set = bacaPengaturan_(ss);
  const grup = kelompokReminder_(bacaTugas_(ss, set.tz), hari_(new Date(), set.tz), set.hMinus);
  const jumlah = grup.terlambat.length + grup.hariIni.length + grup.segera.length;
  if (!jumlah && !contoh) return;
  const isi = '<p>Halo ' + aman_(set.nama) + ',</p>' +
    (jumlah ? '' : '<p>Tidak ada tugas yang mendesak hari ini.</p>') +
    daftar_('Terlambat', grup.terlambat) + daftar_('Tenggat hari ini', grup.hariIni) +
    daftar_('Tenggat ' + set.hMinus + ' hari ke depan', grup.segera) + tautan_(ss);
  kirim_(set, (contoh ? '[Contoh] ' : '') + 'Reminder belajar: ' + jumlah + ' tugas perlu perhatian', isi);
}

function kirimRekap_(contoh) {
  const ss = SpreadsheetApp.getActive();
  const set = bacaPengaturan_(ss);
  const props = PropertiesService.getScriptProperties();
  const sekarang = new Date();
  const seminggu = new Date(sekarang.getTime() - 7 * 86400000);
  const sebelumnya = Number(props.getProperty('REKAP_TERAKHIR')) || seminggu.getTime();
  const grup = kelompokRekap_(bacaTugas_(ss, set.tz), contoh ? seminggu.getTime() : sebelumnya, sekarang.getTime(),
    hari_(sekarang, set.tz), hari_(new Date(sekarang.getTime() + 7 * 86400000), set.tz));
  const isi = '<p>Halo ' + aman_(set.nama) + ', minggu ini Anda menyelesaikan ' + grup.selesai.length + ' tugas.</p>' +
    daftar_('Selesai minggu ini', grup.selesai) + daftar_('Terlambat', grup.terlambat) +
    daftar_('Tenggat 7 hari ke depan', grup.berikutnya) + tautan_(ss);
  kirim_(set, (contoh ? '[Contoh] ' : '') + 'Rekap mingguan: ' + grup.selesai.length + ' tugas selesai', isi);
  if (!contoh) props.setProperty('REKAP_TERAKHIR', String(sekarang.getTime()));
}

/* ---------- Google Calendar ---------- */

/** Dipanggil setelah spreadsheet diedit. Hanya perubahan yang memengaruhi jadwal yang disinkronkan. */
function saatDiedit(e) {
  const nama = e.range.getSheet().getName();
  const c1 = e.range.getColumn(), c2 = e.range.getLastColumn();
  const kena = nama === 'Pengaturan' ? c1 <= 2 && c2 >= 2
    : nama === 'Tasks' && [KOLOM.TUGAS, KOLOM.PRIORITAS, KOLOM.TENGGAT, KOLOM.STATUS].some(function (k) { return c1 <= k && k <= c2; });
  if (kena) cobaSinkron_();
}

function sinkronkanCalendar() {
  const ss = SpreadsheetApp.getActive();
  const h = sinkron_(ss);
  if (!h) throw new Error('Calendar belum aktif. Pastikan "Sinkron Calendar" bernilai Ya, lalu jalankan Tracker > Pasang otomatisasi.');
  ss.toast(h.dibuat + ' acara dibuat, ' + h.dihapus + ' dihapus.' + (h.takMuat ? ' ' + h.takMuat + ' blok tidak kebagian waktu.' : ''), 'Tracker', 10);
}

/** Kegagalan Calendar tidak boleh menghentikan form atau email. */
function cobaSinkron_() {
  try { sinkron_(SpreadsheetApp.getActive()); } catch (err) { console.error('Sinkronisasi Calendar gagal: ' + err.message); }
}

/**
 * Menyamakan kalender dengan tab Tasks. Hanya acara buatan skrip (bertanda "tracker") yang diubah.
 * Blok yang sudah lewat tidak pernah dihapus.
 */
function sinkron_(ss) {
  const kunci = LockService.getScriptLock();
  kunci.waitLock(30000);
  try {
    const set = bacaPengaturan_(ss);
    const kalender = set.calendar ? ambilKalender_(false, set.tz) : null;
    if (!kalender) return null;
    const sekarang = Date.now();
    const hariIni = hari_(new Date(sekarang), set.tz);
    const awal = tambahHari_(hariIni, -30), akhir = tambahHari_(hariIni, 400);
    const jam = function (iso) { return Utilities.parseDate(iso + ' ' + ('0' + set.jamBelajar).slice(-2) + ':00', set.tz, 'yyyy-MM-dd HH:mm').getTime(); };
    const tugas = bacaTugas_(ss, set.tz).filter(function (t) { return t.tenggat && t.tenggat >= awal && t.tenggat < akhir; });
    const pertama = jam(hariIni) <= sekarang ? tambahHari_(hariIni, 1) : hariIni;
    const terbuka = {};
    tugas.forEach(function (t) { if (t.status !== 'Done') terbuka[kunciTugas_(t)] = true; });

    // Blok yang sudah berjalan, atau milik malam yang sedang berlangsung, dipertahankan dan ikut dihitung.
    const mulai = Utilities.parseDate(awal, set.tz, 'yyyy-MM-dd'), selesai = Utilities.parseDate(akhir, set.tz, 'yyyy-MM-dd');
    const acaraTracker = [], sudah = {};
    kalender.getEvents(mulai, selesai).forEach(function (acara) {
      const tanda = acara.getTag('tracker');
      if (!tanda) return;
      const p = tanda.split('|'), milik = p.slice(3).join('|');
      const tetap = p[0] === 'blok' && (acara.getStartTime().getTime() <= sekarang || (p[1] < pertama && terbuka[milik]));
      if (tetap) sudah[milik] = (sudah[milik] || 0) + 1;
      else acaraTracker.push({ acara: acara, tanda: tanda });
    });
    const rencana = rencanaBlok_(tugas, hariIni, pertama, sudah, set, jam);

    const perlu = {};
    tugas.forEach(function (t) {
      perlu[['tenggat', t.tenggat, t.status === 'Done' ? 'selesai' : 'buka', t.nama.slice(0, 200)].join('|')] = { tugas: t };
    });
    rencana.blok.forEach(function (b) { perlu[b.kunci] = b; });

    const hasil = { dibuat: 0, dihapus: 0, takMuat: rencana.takMuat };
    acaraTracker.forEach(function (x) {
      if (perlu[x.tanda]) { delete perlu[x.tanda]; return; }
      x.acara.deleteEvent();
      hasil.dihapus++;
    });

    Object.keys(perlu).forEach(function (tanda) {
      const x = perlu[tanda], t = x.tugas;
      const ket = [t.proyek, t.prioritas && 'Prioritas ' + t.prioritas, 'Tenggat ' + t.tenggat.split('-').reverse().join('/'), ss.getUrl()].filter(Boolean).join('\n');
      let acara;
      if (x.mulai) {
        acara = kalender.createEvent('Belajar: ' + t.nama, new Date(x.mulai), new Date(x.mulai + set.durasi * 60000), { description: ket });
        acara.addPopupReminder(5);
      } else {
        acara = kalender.createAllDayEvent((t.status === 'Done' ? 'Selesai: ' : 'Tenggat: ') + t.nama,
          Utilities.parseDate(t.tenggat, Session.getScriptTimeZone(), 'yyyy-MM-dd'), { description: ket });
      }
      acara.setTag('tracker', tanda);
      hasil.dibuat++;
    });
    return hasil;
  } finally {
    kunci.releaseLock();
  }
}

function kunciTugas_(t) { return t.tenggat + '|' + t.nama.slice(0, 200); }

/**
 * Membagi blok belajar bergiliran: setiap tugas mendapat blok pertama dulu, baru blok berikutnya.
 * Tenggat terdekat didahulukan. Blok ditempatkan mundur dari tenggat, sebisanya di hari berbeda.
 * Tugas yang terlambat mendapat satu blok di hari pertama yang masih kosong.
 */
function rencanaBlok_(tugas, hariIni, pertama, sudah, set, jam) {
  const isi = {}, blok = [];
  let takMuat = 0;
  const urutan = { High: 0, Medium: 1, Low: 2 };
  const nilai = function (t) { return t.prioritas in urutan ? urutan[t.prioritas] : 3; };
  const muat = function (iso) { return (isi[iso] || 0) < set.maksBlok; };
  const pasang = function (x, iso) {
    const slot = isi[iso] || 0, mulai = jam(iso) + slot * (set.durasi + set.jeda) * 60000;
    isi[iso] = slot + 1;
    x.hari[iso] = true;
    blok.push({ tugas: x.tugas, mulai: mulai, kunci: ['blok', iso, mulai + '+' + set.durasi, kunciTugas_(x.tugas)].join('|') });
  };
  const cariHari = function (x) {
    if (x.telat) {
      for (let i = 0, h = pertama; i < 60; i++, h = tambahHari_(h, 1)) if (muat(h)) return h;
      return null;
    }
    let cadangan = null;
    for (let h = x.tugas.tenggat; h >= pertama; h = tambahHari_(h, -1)) {
      if (!muat(h)) continue;
      if (!x.hari[h]) return h;
      cadangan = cadangan || h;
    }
    return cadangan;
  };
  const antrean = tugas.filter(function (t) { return t.status !== 'Done'; })
    .sort(function (a, b) { return urut_(a, b) || nilai(a) - nilai(b); })
    .map(function (t) {
      const telat = t.tenggat < hariIni;
      const sisa = telat ? 1 : t.tenggat < pertama ? 0 : Math.max(0, set.blokPerTugas - (sudah[kunciTugas_(t)] || 0));
      return { tugas: t, telat: telat, sisa: sisa, hari: {} };
    });
  for (let giliran = 0; giliran < set.blokPerTugas; giliran++) {
    antrean.forEach(function (x) {
      if (x.sisa <= 0) return;
      x.sisa--;
      const h = cariHari(x);
      if (h) pasang(x, h); else takMuat++;
    });
  }
  return { blok: blok, takMuat: takMuat };
}

function ambilKalender_(buat, tz) {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('KALENDER_ID');
  const ada = id ? CalendarApp.getCalendarById(id) : null;
  if (ada || !buat) return ada;
  const baru = CalendarApp.createCalendar('Belajar 2027', { timeZone: tz, summary: 'Diisi otomatis dari tab Tasks.' });
  props.setProperty('KALENDER_ID', baru.getId());
  return baru;
}

/* ---------- Pembantu ---------- */

/** Tanggal dibandingkan sebagai teks yyyy-MM-dd supaya tidak bergeser karena zona waktu. */
function kelompokReminder_(tugas, hariIni, hMinus) {
  const batas = tambahHari_(hariIni, hMinus);
  const buka = tugas.filter(function (t) { return t.status !== 'Done' && t.tenggat; }).sort(urut_);
  return {
    terlambat: buka.filter(function (t) { return t.tenggat < hariIni; }),
    hariIni: buka.filter(function (t) { return t.tenggat === hariIni; }),
    segera: buka.filter(function (t) { return t.tenggat > hariIni && t.tenggat <= batas; })
  };
}

function kelompokRekap_(tugas, dari, sampai, hariIni, batas) {
  const buka = tugas.filter(function (t) { return t.status !== 'Done' && t.tenggat; }).sort(urut_);
  return {
    selesai: tugas.filter(function (t) { return t.status === 'Done' && t.selesai > dari && t.selesai <= sampai; }),
    terlambat: buka.filter(function (t) { return t.tenggat < hariIni; }),
    berikutnya: buka.filter(function (t) { return t.tenggat >= hariIni && t.tenggat <= batas; })
  };
}

function urut_(a, b) { return a.tenggat < b.tenggat ? -1 : a.tenggat > b.tenggat ? 1 : 0; }
function hari_(d, tz) { return Utilities.formatDate(d, tz, 'yyyy-MM-dd'); }
function tambahHari_(iso, n) {
  const p = iso.split('-').map(Number);
  return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10);
}
function apakahTanggal_(v) { return Object.prototype.toString.call(v) === '[object Date]'; }

function bacaTugas_(ss, tz) {
  const sheet = ss.getSheetByName('Tasks');
  return sheet.getRange(2, 1, sheet.getMaxRows() - 1, KOLOM.JUMLAH).getValues()
    .filter(function (b) { return b[KOLOM.TUGAS - 1] !== ''; })
    .map(function (b) {
      const tenggat = b[KOLOM.TENGGAT - 1], selesai = b[KOLOM.SELESAI - 1];
      return {
        nama: String(b[KOLOM.TUGAS - 1]), proyek: b[KOLOM.PROYEK - 1], prioritas: b[KOLOM.PRIORITAS - 1], status: b[KOLOM.STATUS - 1],
        tenggat: apakahTanggal_(tenggat) ? hari_(tenggat, tz) : '',
        selesai: apakahTanggal_(selesai) ? selesai.getTime() : 0
      };
    });
}

function barisKosong_(sheet) {
  const nilai = sheet.getRange(2, KOLOM.TUGAS, sheet.getMaxRows() - 1, 1).getValues();
  let akhir = nilai.length;
  while (akhir > 0 && nilai[akhir - 1][0] === '') akhir--;
  if (akhir === nilai.length) sheet.insertRowsAfter(sheet.getMaxRows(), 100);
  return akhir + 2;
}

function bacaPengaturan_(ss) {
  const data = {};
  ss.getSheetByName('Pengaturan').getRange('A2:B30').getValues().forEach(function (b) { data[b[0]] = b[1]; });
  const angka = function (v, bawaan, maks) {
    const n = Number(v);
    return v === '' || v === undefined || isNaN(n) || n < 0 || n > maks ? bawaan : Math.floor(n);
  };
  return {
    nama: data['Nama'] || '', email: data['Email penerima'] || Session.getEffectiveUser().getEmail(), tz: ss.getSpreadsheetTimeZone(),
    jamReminder: angka(data['Jam reminder harian'], 7, 23), hMinus: angka(data['Reminder H-'], 3, 60), jamRekap: angka(data['Jam rekap Minggu'], 19, 23),
    calendar: String(data['Sinkron Calendar'] || 'Ya').trim().toLowerCase() !== 'tidak', jamBelajar: angka(data['Jam mulai belajar'], 22, 23),
    durasi: angka(data['Durasi blok (menit)'], 25, 240) || 25, jeda: angka(data['Jeda antarblok (menit)'], 5, 120),
    blokPerTugas: angka(data['Blok per tugas'], 2, 10) || 1, maksBlok: angka(data['Maks blok per hari'], 4, 12)
  };
}

/** Menambahkan baris pengaturan yang belum ada, misalnya pada salinan spreadsheet versi lama. */
function lengkapiPengaturan_(ss) {
  const sheet = ss.getSheetByName('Pengaturan');
  const label = sheet.getRange('A2:A30').getValues().map(function (b) { return b[0]; });
  const kurang = [
    ['Sinkron Calendar', 'Ya', 'Ya atau Tidak. Pilih Tidak untuk menjeda sinkronisasi'],
    ['Jam mulai belajar', 22, '0-23. Jam blok pertama setiap hari'],
    ['Durasi blok (menit)', 25, 'Panjang satu blok belajar'],
    ['Jeda antarblok (menit)', 5, 'Istirahat di antara dua blok'],
    ['Blok per tugas', 2, 'Dijadwalkan mundur dari tenggat'],
    ['Maks blok per hari', 4, 'Batas supaya jadwal tidak menumpuk'],
    ['Status otomatisasi', '', 'Diisi otomatis oleh skrip']
  ].filter(function (b) { return label.indexOf(b[0]) < 0; });
  if (!kurang.length) return;
  let akhir = label.length;
  while (akhir > 0 && label[akhir - 1] === '') akhir--;
  // Baris terakhir bisa berupa catatan yang digabung dua baris, jadi sisakan jarak.
  sheet.getRange(akhir + 4, 1, kurang.length, 3).setValues(kurang);
}

function tulisPengaturan_(ss, label, nilai) {
  const sheet = ss.getSheetByName('Pengaturan');
  const label_ = sheet.getRange('A2:A30').getValues().map(function (b) { return b[0]; });
  const i = label_.indexOf(label);
  if (i >= 0) sheet.getRange(i + 2, 2).setValue(nilai);
}

function daftarPilihan_(ss, judul) {
  const nilai = ss.getSheetByName('Pengaturan').getDataRange().getValues();
  const k = nilai[0].indexOf(judul);
  return nilai.slice(1).map(function (b) { return String(b[k]).trim(); })
    .filter(function (v, i, a) { return v && a.indexOf(v) === i; });
}

function ambilForm_(buat) {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('FORM_ID');
  if (id) {
    try { return FormApp.openById(id); } catch (err) { if (!buat) return null; }
  }
  if (!buat) return null;
  const form = FormApp.create('Tambah Tugas Belajar 2027', true);
  form.setDescription('Tugas yang dikirim masuk ke tab Tasks dengan status Upcoming.');
  form.addTextItem().setTitle(JUDUL.TUGAS).setRequired(true);
  form.addListItem().setTitle(JUDUL.PROYEK);
  form.addListItem().setTitle(JUDUL.KATEGORI).setRequired(true);
  form.addMultipleChoiceItem().setTitle(JUDUL.PRIORITAS).setRequired(true);
  form.addDateItem().setTitle(JUDUL.TENGGAT).setRequired(true);
  form.addTextItem().setTitle(JUDUL.CATATAN);
  props.setProperty('FORM_ID', form.getId());
  return form;
}

function isiPilihan_(form, ss) {
  form.getItems().forEach(function (item) {
    const judul = item.getTitle();
    if (judul === JUDUL.PROYEK) item.asListItem().setChoiceValues(daftarPilihan_(ss, 'Projects'));
    if (judul === JUDUL.KATEGORI) item.asListItem().setChoiceValues(daftarPilihan_(ss, 'Kategori'));
    if (judul === JUDUL.PRIORITAS) item.asMultipleChoiceItem().setChoiceValues(daftarPilihan_(ss, 'Priority'));
  });
}

/** Mencegah isian yang diawali tanda = + - @ terbaca sebagai rumus. */
function teks_(v) {
  const s = String(v || '');
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function aman_(v) {
  return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function daftar_(judul, tugas) {
  if (!tugas.length) return '';
  return '<h3>' + aman_(judul) + ' (' + tugas.length + ')</h3><ul>' + tugas.map(function (t) {
    const info = [t.proyek, t.prioritas, t.tenggat && 'tenggat ' + t.tenggat.split('-').reverse().join('/')].filter(Boolean).join(', ');
    return '<li>' + aman_(t.nama) + (info ? ' (' + aman_(info) + ')' : '') + '</li>';
  }).join('') + '</ul>';
}
function tautan_(ss) { return '<p><a href="' + ss.getUrl() + '">Buka tracker</a></p>'; }
function kirim_(set, judul, html) {
  MailApp.sendEmail({ to: set.email, subject: judul, htmlBody: html, body: 'Buka email ini dalam tampilan HTML.', name: 'Tracker Belajar' });
}
