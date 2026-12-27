import { readFileSync } from 'node:fs'
import { kirimHttp } from '../index'

type Sel = string | number | boolean | Date
const kosong = (baris: number, kolom: number): Sel[][] => Array.from({ length: baris }, () => Array<Sel>(kolom).fill(''))

/** Layanan Google tiruan secukupnya untuk menjalankan skrip Apps Script asli di Node. Zona waktu Asia/Jakarta. */
class TabTiruan {
  constructor(readonly nama: string, readonly isi: Sel[][]) {}
  getName = () => this.nama
  getMaxRows = () => this.isi.length
  getLastRow = () => this.isi.findLastIndex((b) => b.some((s) => s !== '')) + 1
  getDataRange = () => this.getRange(1, 1, this.getLastRow(), this.isi[0]!.length)
  insertRowsAfter = (_: number, n: number) => void this.isi.push(...kosong(n, this.isi[0]!.length))
  setFrozenRows = () => {}
  getRange = (r: number | string, k = 1, nr = 1, nk = 1) => {
    const rentang = {
      getValues: () => this.isi.slice(+r - 1, +r - 1 + nr).map((b) => b.slice(k - 1, k - 1 + nk)),
      setValues: (nilai: Sel[][]) => {
        if (nilai.length !== nr || nilai.some((b) => b.length !== nk)) throw new Error('Ukuran rentang tidak sama')
        nilai.forEach((b, i) => b.forEach((s, j) => {
          if (typeof s === 'string' && s.startsWith('=')) throw new Error('Isian terbaca sebagai rumus: ' + s)
          this.isi[+r - 1 + i]![k - 1 + j] = typeof s === 'string' ? s.replace(/^'/, '') : s
        }))
        return rentang
      },
      setFontWeight: () => rentang,
      setNumberFormat: () => rentang,
    }
    return rentang
  }
}

export type BarisTugas = { nama: string; status: string; tenggat?: string; prioritas?: string; selesai?: Date }
export const KUNCI = 'kunci-rahasia'

export function buatSheetTiruan(tugas: BarisTugas[], pasang: { berkas?: string[]; menempel?: boolean } = {}) {
  const tasks = new TabTiruan('Tasks', kosong(50, 10))
  tugas.forEach((t, i) => {
    tasks.isi[i + 1]!.splice(1, 7, t.nama, 'Proyek A', 'Front-End', t.prioritas ?? 'Medium',
      t.tenggat ? new Date(t.tenggat + 'T00:00:00+07:00') : '', t.status, t.selesai ?? '')
  })
  const pengaturan = new TabTiruan('Pengaturan', [['Status'], ['Upcoming'], ['Ongoing'], ['Pending'], ['Done']])
  const tab = new Map([tasks, pengaturan].map((t) => [t.nama, t]))
  const ss = {
    getSpreadsheetTimeZone: () => 'Asia/Jakarta',
    getSheetByName: (n: string) => tab.get(n) ?? null,
    getNumSheets: () => tab.size,
    insertSheet: (n: string) => {
      const t = new TabTiruan(n, kosong(3, 26))
      tab.set(n, t)
      return t
    },
  }
  const hariJakarta = (d: Date) => new Date(d.getTime() + 7 * 3_600_000).toISOString().slice(0, 10)
  const google = {
    SpreadsheetApp: { getActive: () => (pasang.menempel === false ? null : ss), flush() {} },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (n: string) => (n === 'POMODORO_KUNCI' ? KUNCI : null) }) },
    Utilities: { formatDate: hariJakarta, parseDate: (t: string) => new Date(t + 'T00:00:00+07:00') },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (teks: string) => ({ teks, setMimeType() { return this } }),
    },
    CalendarApp: {},
  }
  const kode = (pasang.berkas ?? ['Tracker.gs', 'Pomodoro.gs']).map((f) => readFileSync(`apps-script/${f}`, 'utf8')).join('\n')
  const kirimCalendar = { kali: 0 }
  // Sinkronisasi Calendar punya tesnya sendiri; di sini cukup dihitung.
  const jalankan = new Function(...Object.keys(google), 'kirimCalendar',
    `${kode}\nif (typeof cobaSinkron_ !== 'undefined') cobaSinkron_ = function () { kirimCalendar.kali++; };\nreturn { doPost, doGet };`)
  const { doPost, doGet } = jalankan(...Object.values(google), kirimCalendar) as Record<'doPost' | 'doGet', (e?: unknown) => { teks: string }>

  const jaringan = { putus: false, jawabanHilang: false }
  // Adapter HTTP asli dengan jaringan tiruan, jadi skema jawaban ikut diuji terhadap skrip asli.
  const kirim = kirimHttp('https://script.google.com/tiruan/exec', KUNCI, async (_, init) => {
    if (jaringan.putus) throw new TypeError('Failed to fetch')
    const { teks } = doPost({ postData: { contents: init!.body } })
    if (jaringan.jawabanHilang) throw new TypeError('Failed to fetch')
    return new Response(teks)
  })
  return {
    kirim, jaringan, kirimCalendar,
    buka: () => doGet().teks,
    mentah: (isi: string) => JSON.parse(doPost({ postData: { contents: isi } }).teks),
    baris: (i: number) => ({ status: tasks.isi[i]![6], selesai: tasks.isi[i]![7] }),
    ubahStatus: (i: number, status: string) => void (tasks.isi[i]![6] = status),
    isiMenit: (i: number, isi: string) => void (tab.get('Sesi Fokus')!.isi[i]![4] = isi),
    barisSesi: () => (tab.get('Sesi Fokus')?.isi ?? []).slice(1).filter((b) => b[0] !== ''),
  }
}
