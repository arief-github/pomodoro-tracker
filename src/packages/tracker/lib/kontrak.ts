import { z } from 'zod'
import type { Tanggal } from '../../tanggal'

export const SkemaTugas = z.object({
  /** Kunci tugas: "tenggat|nama". */
  id: z.string(),
  nama: z.string(),
  proyek: z.string(),
  kategori: z.string(),
  prioritas: z.string(),
  /** Kosong bila tanpa tenggat. */
  tenggat: z.union([z.iso.date(), z.literal('')]),
  status: z.string(),
})
export type Tugas = z.infer<typeof SkemaTugas>

export const SkemaSesi = z.object({
  id: z.string(),
  taskId: z.string(),
  tugas: z.string(),
  proyek: z.string(),
  tanggal: z.iso.date(),
  mulai: z.iso.datetime(),
  selesai: z.iso.datetime(),
  /** Kolom Menit bisa diedit di Sheet. Satu sel yang bukan angka tidak boleh menggagalkan seluruh laporan. */
  menit: z.number().nonnegative().catch(0),
})
export type Sesi = z.infer<typeof SkemaSesi>

export const SkemaPerubahan = z.discriminatedUnion('action', [
  z.object({ action: z.literal('tasks.setStatus'), taskId: z.string(), status: z.string() }),
  z.object({ action: z.literal('sessions.add'), sessions: z.array(SkemaSesi) }),
])
export type Perubahan = z.infer<typeof SkemaPerubahan>

export type Aksi = { action: 'tasks' } | { action: 'sessions.list'; from: Tanggal; to: Tanggal } | Perubahan

const SKEMA_JAWABAN = {
  tasks: z.object({ tasks: z.array(SkemaTugas) }),
  'tasks.setStatus': z.object({ task: SkemaTugas }),
  'sessions.add': z.object({ saved: z.array(z.string()) }),
  'sessions.list': z.object({ sessions: z.array(SkemaSesi) }),
}
type JawabanPer = { [A in keyof typeof SKEMA_JAWABAN]: z.infer<(typeof SKEMA_JAWABAN)[A]> }

const SkemaAmplop = z.discriminatedUnion('ok', [z.looseObject({ ok: z.literal(true) }), z.object({ ok: z.literal(false), error: z.string() })])

/** Memeriksa isi jawaban Apps Script untuk sebuah aksi. Melempar GagalKirim bila ditolak atau bentuknya tidak dikenal. */
export function uraikanJawaban<A extends Aksi>(aksi: A, teks: string): JawabanPer[A['action']] {
  let json: unknown
  try {
    json = JSON.parse(teks)
  } catch {
    throw new GagalKirim('JAWABAN_ASING')
  }
  const amplop = SkemaAmplop.safeParse(json)
  if (!amplop.success) throw new GagalKirim('JAWABAN_ASING')
  if (!amplop.data.ok) throw new GagalKirim(amplop.data.error)
  const isi = SKEMA_JAWABAN[aksi.action].safeParse(json)
  if (!isi.success) {
    console.error(z.prettifyError(isi.error))
    throw new GagalKirim('JAWABAN_TIDAK_COCOK')
  }
  return isi.data as JawabanPer[A['action']]
}

/** Seam antara aplikasi dan Sheet. Adapter melempar GagalKirim bila aksi tidak diterima. */
export type Kirim = <A extends Aksi>(aksi: A) => Promise<JawabanPer[A['action']]>

const PESAN = {
  TIDAK_TERHUBUNG: 'Sheet tidak bisa dihubungi. Jika internet lancar, buka URL-nya di jendela Incognito: seharusnya muncul "API Pomodoro aktif" tanpa diminta login.',
  JAWABAN_ASING: 'URL itu tidak menjawab sebagai API Pomodoro. Pastikan memakai URL deployment yang berakhiran /exec.',
  JAWABAN_TIDAK_COCOK: 'Isi jawaban Sheet tidak sesuai. Pastikan Pomodoro.gs di Apps Script memakai versi terbaru.',
  KUNCI_SALAH: 'Kunci akses ditolak. Salin ulang kuncinya dari Apps Script.',
  KUNCI_BELUM_DIBUAT: 'Kunci akses belum dibuat. Jalankan buatKunciPomodoro di Apps Script.',
  TRACKER_TIDAK_ADA: 'Pomodoro.gs terpasang di proyek yang salah. Tambahkan sebagai file di proyek Apps Script milik spreadsheet tracker.',
  SHEET_TIDAK_ADA: 'Proyek Apps Script ini tidak menempel pada spreadsheet tracker. Buka Apps Script lewat menu Extensions di spreadsheet.',
  TUGAS_TIDAK_DITEMUKAN: 'Tugas itu sudah diubah atau dihapus di Sheet. Daftar sudah dimuat ulang.',
  TUGAS_GANDA: 'Ada dua tugas dengan nama dan tenggat yang sama. Bedakan namanya di Sheet, lalu coba lagi.',
  DATA_TIDAK_VALID: 'Satu perubahan ditolak Sheet karena datanya tidak sesuai.',
  AKSI_TIDAK_DIKENAL: 'Pomodoro.gs di Apps Script perlu diperbarui.',
  KESALAHAN_SERVER: 'Apps Script mengalami kesalahan. Lihat menu Executions di Apps Script.',
}

export type KodeGagal = keyof typeof PESAN

export class GagalKirim extends Error {
  readonly kode: KodeGagal
  constructor(kode: string) {
    const dikenal = (kode in PESAN ? kode : 'KESALAHAN_SERVER') as KodeGagal
    super(PESAN[dikenal])
    this.kode = dikenal
  }
}
