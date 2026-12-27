/**
 * API untuk aplikasi Pomodoro. Versi 27 Desember 2026, revisi 2.
 * Tambahkan sebagai FILE baru di proyek Apps Script milik spreadsheet, berdampingan dengan skrip Tracker,
 * bukan di proyek baru (memakai KOLOM, hari_, teks_, kunciTugas_, daftarPilihan_, dan cobaSinkron_ dari sana).
 *
 * Pasang: jalankan buatKunciPomodoro sekali, salin kunci dari Execution log, lalu
 * Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 *
 * Kontrak: POST berisi JSON { key, action, ... }. Jawaban { ok: true, ... } atau { ok: false, error }.
 */
const TAB_SESI = 'Sesi Fokus';
const KOLOM_SESI = ['ID', 'Tanggal', 'Mulai', 'Selesai', 'Menit', 'Tugas', 'Proyek', 'Task ID'];

/** Membuat kunci akses bila belum ada, lalu menampilkannya di Execution log. */
function buatKunciPomodoro() {
  const masalah = periksaPasangan_();
  if (masalah) throw new Error(MASALAH_PASANG[masalah]);
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('POMODORO_KUNCI')) gantiKunciPomodoro();
  else console.log('Kunci akses Pomodoro: ' + props.getProperty('POMODORO_KUNCI'));
}

/** Mengganti kunci. Aplikasi yang memakai kunci lama langsung ditolak. */
function gantiKunciPomodoro() {
  const kunci = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty('POMODORO_KUNCI', kunci);
  console.log('Kunci akses Pomodoro: ' + kunci);
}

const MASALAH_PASANG = {
  TRACKER_TIDAK_ADA: 'Skrip Tracker tidak ada di proyek ini. Buka spreadsheet, pilih Extensions > Apps Script, lalu tambahkan Pomodoro sebagai file baru di sana.',
  SHEET_TIDAK_ADA: 'Proyek ini tidak menempel pada spreadsheet tracker. Buka spreadsheet, pilih Extensions > Apps Script, lalu tambahkan Pomodoro sebagai file baru di sana.'
};

/** Mengembalikan kode masalah bila file ini dipasang di proyek yang salah, atau null bila benar. */
function periksaPasangan_() {
  if (typeof KOLOM === 'undefined' || typeof cobaSinkron_ === 'undefined') return 'TRACKER_TIDAK_ADA';
  const ss = SpreadsheetApp.getActive();
  return ss && ss.getSheetByName('Tasks') ? null : 'SHEET_TIDAK_ADA';
}

/** Membuka URL web app di browser menampilkan apakah pemasangannya sudah benar. */
function doGet() {
  return ContentService.createTextOutput(MASALAH_PASANG[periksaPasangan_()] ||
    'API Pomodoro aktif. Masukkan URL halaman ini di Pengaturan aplikasi.');
}

function doPost(e) {
  let hasil;
  try {
    hasil = jawabPomodoro_(e);
  } catch (err) {
    if (!err.kodePomodoro) console.error(err.stack || err);
    hasil = { ok: false, error: err.kodePomodoro || 'KESALAHAN_SERVER' };
  }
  return ContentService.createTextOutput(JSON.stringify(hasil)).setMimeType(ContentService.MimeType.JSON);
}

function jawabPomodoro_(e) {
  let p = null;
  try { p = JSON.parse(e.postData.contents); } catch (err) { /* ditolak di bawah */ }
  if (!p || typeof p !== 'object') throw tolak_('DATA_TIDAK_VALID');
  const kunci = PropertiesService.getScriptProperties().getProperty('POMODORO_KUNCI');
  if (!kunci) throw tolak_('KUNCI_BELUM_DIBUAT');
  if (p.key !== kunci) throw tolak_('KUNCI_SALAH');

  const masalah = periksaPasangan_();
  if (masalah) throw tolak_(masalah);

  const ss = SpreadsheetApp.getActive();
  switch (p.action) {
    case 'tasks':
      return { ok: true, tasks: barisTugas_(ss).map(function (b) { return b.tugas; }).filter(function (t) { return t.status !== 'Done'; }) };
    case 'tasks.setStatus':
      return { ok: true, task: ubahStatus_(ss, p.taskId, p.status) };
    case 'sessions.add':
      return { ok: true, saved: simpanSesi_(ss, p.sessions) };
    case 'sessions.list':
      return { ok: true, sessions: daftarSesi_(ss, p.from, p.to) };
    default:
      throw tolak_('AKSI_TIDAK_DIKENAL');
  }
}

function tolak_(kode) {
  const err = new Error(kode);
  err.kodePomodoro = kode;
  return err;
}

function denganKunci_(kerja) {
  const kunci = LockService.getScriptLock();
  kunci.waitLock(30000);
  try {
    const hasil = kerja();
    SpreadsheetApp.flush();
    return hasil;
  } finally {
    kunci.releaseLock();
  }
}

function barisTugas_(ss) {
  const tz = ss.getSpreadsheetTimeZone();
  const sheet = ss.getSheetByName('Tasks');
  return sheet.getRange(2, 1, sheet.getMaxRows() - 1, KOLOM.JUMLAH).getValues()
    .map(function (b, i) {
      const tenggat = b[KOLOM.TENGGAT - 1];
      const t = {
        nama: String(b[KOLOM.TUGAS - 1]), proyek: String(b[KOLOM.PROYEK - 1]), kategori: String(b[KOLOM.KATEGORI - 1]),
        prioritas: String(b[KOLOM.PRIORITAS - 1]), status: String(b[KOLOM.STATUS - 1]),
        tenggat: apakahTanggal_(tenggat) ? hari_(tenggat, tz) : ''
      };
      t.id = kunciTugas_(t);
      return { baris: i + 2, tugas: t };
    })
    .filter(function (b) { return b.tugas.nama !== ''; });
}

/**
 * Aman dikirim ulang: bila statusnya sudah sesuai, tidak ada yang diubah.
 * Tugas Done lama dengan nama sama tidak menghalangi tugas yang masih terbuka.
 */
function ubahStatus_(ss, id, status) {
  if (typeof id !== 'string' || daftarPilihan_(ss, 'Status').indexOf(status) < 0) throw tolak_('DATA_TIDAK_VALID');
  let berubah = false;
  const tugas = denganKunci_(function () {
    const cocok = barisTugas_(ss).filter(function (b) { return b.tugas.id === id; });
    if (!cocok.length) throw tolak_('TUGAS_TIDAK_DITEMUKAN');
    const jadiDone = status === 'Done';
    const asal = cocok.filter(function (b) { return (b.tugas.status !== 'Done') === jadiDone; });
    if (!asal.length && (jadiDone || cocok[0].tugas.status === status)) return cocok[0].tugas;
    const sasaran = asal.length ? asal : cocok;
    if (sasaran.length > 1) throw tolak_('TUGAS_GANDA');
    const b = sasaran[0], sheet = ss.getSheetByName('Tasks');
    sheet.getRange(b.baris, KOLOM.STATUS, 1, 2).setValues([[status, jadiDone ? new Date() : '']]);
    b.tugas.status = status;
    berubah = true;
    return b.tugas;
  });
  // Perubahan dari skrip tidak memicu onEdit, jadi Calendar disamakan di sini, setelah kunci dilepas.
  if (berubah) cobaSinkron_();
  return tugas;
}

function sesiValid_(s) {
  return s && typeof s.id === 'string' && s.id && /^\d{4}-\d{2}-\d{2}$/.test(s.tanggal) &&
    !isNaN(Date.parse(s.mulai)) && !isNaN(Date.parse(s.selesai)) && s.menit > 0 && s.menit <= 1440 && typeof s.tugas === 'string';
}

/** Sesi dengan ID yang sudah tersimpan dilewati, jadi pengiriman ulang tidak membuat baris ganda. */
function simpanSesi_(ss, sesi) {
  if (!Array.isArray(sesi) || sesi.length > 200 || !sesi.every(sesiValid_)) throw tolak_('DATA_TIDAK_VALID');
  const tz = ss.getSpreadsheetTimeZone();
  return denganKunci_(function () {
    const sheet = tabSesi_(ss), akhir = sheet.getLastRow(), ada = {};
    if (akhir > 1) sheet.getRange(2, 1, akhir - 1, 1).getValues().forEach(function (b) { ada[b[0]] = true; });
    const baru = sesi.filter(function (s) {
      if (ada[s.id]) return false;
      ada[s.id] = true;
      return true;
    });
    if (baru.length) {
      if (akhir + baru.length > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), Math.max(100, baru.length));
      sheet.getRange(akhir + 1, 1, baru.length, KOLOM_SESI.length).setValues(baru.map(function (s) {
        return [teks_(s.id), Utilities.parseDate(s.tanggal, tz, 'yyyy-MM-dd'), new Date(s.mulai), new Date(s.selesai), s.menit,
          teks_(s.tugas), teks_(s.proyek), teks_(s.taskId)];
      }));
    }
    return sesi.map(function (s) { return s.id; });
  });
}

function daftarSesi_(ss, dari, sampai) {
  const sheet = ss.getSheetByName(TAB_SESI);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const tz = ss.getSpreadsheetTimeZone();
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, KOLOM_SESI.length).getValues()
    .filter(function (b) { return b[0] !== '' && [b[1], b[2], b[3]].every(apakahTanggal_); })
    .map(function (b) {
      return {
        id: String(b[0]), tanggal: hari_(b[1], tz), mulai: b[2].toISOString(), selesai: b[3].toISOString(), menit: Number(b[4]),
        tugas: String(b[5]), proyek: String(b[6]), taskId: String(b[7])
      };
    })
    .filter(function (s) { return s.tanggal >= dari && s.tanggal <= sampai; });
}

function tabSesi_(ss) {
  const ada = ss.getSheetByName(TAB_SESI);
  if (ada) return ada;
  const sheet = ss.insertSheet(TAB_SESI, ss.getNumSheets());
  sheet.getRange(1, 1, 1, KOLOM_SESI.length).setValues([KOLOM_SESI]).setFontWeight('bold');
  sheet.setFrozenRows(1);
  sheet.getRange('B2:B').setNumberFormat('dd/mm/yyyy');
  sheet.getRange('C2:D').setNumberFormat('dd/mm/yyyy hh:mm');
  return sheet;
}
