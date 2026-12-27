import type { Tanggal } from '../../tanggal'

export interface Tugas {
  /** Kunci tugas: "tenggat|nama". */
  id: string
  nama: string
  proyek: string
  kategori: string
  prioritas: string
  /** Kosong bila tanpa tenggat. */
  tenggat: Tanggal | ''
  status: string
}

export interface Sesi {
  id: string
  taskId: string
  tugas: string
  proyek: string
  tanggal: Tanggal
  /** Mulai dan selesai dalam ISO 8601. */
  mulai: string
  selesai: string
  menit: number
}

export type Aksi =
  | { action: 'tasks' }
  | { action: 'tasks.setStatus'; taskId: string; status: string }
  | { action: 'sessions.add'; sessions: Sesi[] }
  | { action: 'sessions.list'; from: Tanggal; to: Tanggal }

interface JawabanPer {
  tasks: { tasks: Tugas[] }
  'tasks.setStatus': { task: Tugas }
  'sessions.add': { saved: string[] }
  'sessions.list': { sessions: Sesi[] }
}

/** Seam antara aplikasi dan Sheet. Adapter melempar GagalKirim bila aksi tidak diterima. */
export type Kirim = <A extends Aksi>(aksi: A) => Promise<JawabanPer[A['action']]>

const PESAN = {
  TIDAK_TERHUBUNG: 'Sheet tidak bisa dihubungi. Jika internet lancar, buka URL-nya di jendela Incognito: seharusnya muncul "API Pomodoro aktif" tanpa diminta login.',
  JAWABAN_ASING: 'URL itu tidak menjawab sebagai API Pomodoro. Pastikan memakai URL deployment yang berakhiran /exec.',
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
