import { z } from 'zod'
import { seninMinggu, tambahHari, type Tanggal } from '../tanggal'

// abort: pemeriksaan rentang di bawah hanya berjalan bila kedua tanggalnya sah.
const SkemaTanggal = z.iso.date({ error: 'Isi kedua tanggal.', abort: true })

const SkemaRentang = z
  .object({ dari: SkemaTanggal, sampai: SkemaTanggal })
  .refine((r) => r.dari <= r.sampai, 'Tanggal awal harus sebelum tanggal akhir.')
  .refine((r) => tambahHari(r.dari, 366) > r.sampai, 'Rentang paling panjang satu tahun.')

/** Mengembalikan alasan penolakan, atau null bila rentangnya bisa dipakai. */
export function periksaRentang(rentang: { dari: string; sampai: string }): string | null {
  return SkemaRentang.safeParse(rentang).error?.issues[0]?.message ?? null
}

interface SesiLaporan {
  tanggal: Tanggal
  taskId: string
  tugas: string
  proyek: string
  menit: number
}

export interface Jumlah {
  menit: number
  sesi: number
}

/** Satu hari atau satu minggu, dikenali dari tanggal awalnya. */
export type Periode = Jumlah & { mulai: Tanggal }

export interface Laporan {
  totalMenit: number
  totalSesi: number
  hariAktif: number
  /** Berurutan dan tanpa lompatan: hari atau minggu tanpa sesi bernilai nol. */
  perHari: Periode[]
  perMinggu: Periode[]
  perTugas: (Jumlah & { taskId: string; tugas: string; proyek: string })[]
}

function tambah<T extends Jumlah>(jumlah: T, menit: number) {
  jumlah.menit += menit
  jumlah.sesi++
}

/** Merangkum sesi dalam rentang tanggal, kedua ujungnya termasuk. */
export function ringkas(sesi: SesiLaporan[], dari: Tanggal, sampai: Tanggal): Laporan {
  const hari = new Map<Tanggal, Periode>()
  const minggu = new Map<Tanggal, Periode>()
  for (let t = dari; t <= sampai; t = tambahHari(t, 1)) {
    hari.set(t, { mulai: t, menit: 0, sesi: 0 })
    const senin = seninMinggu(t)
    if (!minggu.has(senin)) minggu.set(senin, { mulai: senin, menit: 0, sesi: 0 })
  }
  const tugas = new Map<string, Laporan['perTugas'][number]>()
  const total = { menit: 0, sesi: 0 }
  for (const s of sesi) {
    const h = hari.get(s.tanggal)
    if (!h) continue
    tambah(total, s.menit)
    tambah(h, s.menit)
    tambah(minggu.get(seninMinggu(s.tanggal))!, s.menit)
    const t = tugas.get(s.taskId) ?? { taskId: s.taskId, tugas: s.tugas, proyek: s.proyek, menit: 0, sesi: 0 }
    tambah(t, s.menit)
    tugas.set(s.taskId, t)
  }
  const perHari = [...hari.values()]
  return {
    totalMenit: total.menit,
    totalSesi: total.sesi,
    hariAktif: perHari.filter((h) => h.sesi).length,
    perHari,
    perMinggu: [...minggu.values()],
    perTugas: [...tugas.values()].sort((a, b) => b.menit - a.menit || a.tugas.localeCompare(b.tugas)),
  }
}
