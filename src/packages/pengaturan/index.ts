import { z } from 'zod'
import type { Simpanan } from '../simpanan'
import { DURASI_BAWAAN, type Durasi } from '../timer'

const SkemaKoneksi = z.object({
  url: z
    .string()
    .trim()
    .refine((u) => !/^https:\/\/script\.google\.com\/.+\/dev$/.test(u), {
      error: 'Ini URL uji coba. Pakai URL dari Deploy > Manage deployments yang berakhiran /exec.',
      abort: true,
    })
    .regex(/^https:\/\/script\.google\.com\/.+\/exec$/, 'URL harus berawalan https://script.google.com/ dan berakhiran /exec.'),
  kunci: z.string().trim().min(1, 'Isi kunci akses dari Apps Script.'),
})
export type Koneksi = z.infer<typeof SkemaKoneksi>

const VOLUME_BAWAAN = 50

const bilangan = (maks: number) => z.coerce.number().int().min(1).max(maks)
const pesanBilangan = (maks: number) => `Isi angka bulat 1 sampai ${maks}.`
const BATAS: Record<keyof Durasi, number> = { fokus: 600, istirahat: 600, istirahatPanjang: 600, sesiPerSiklus: 12 }

export const SUARA_LATAR = ['hujan', 'sungai', 'kafe', 'hutan'] as const
export type SuaraLatar = (typeof SUARA_LATAR)[number]

const SkemaPengaturan = z.object({
  /** null berarti mode contoh. */
  koneksi: SkemaKoneksi.nullable().catch(null),
  durasi: z
    .object({
      fokus: bilangan(BATAS.fokus).catch(DURASI_BAWAAN.fokus),
      istirahat: bilangan(BATAS.istirahat).catch(DURASI_BAWAAN.istirahat),
      istirahatPanjang: bilangan(BATAS.istirahatPanjang).catch(DURASI_BAWAAN.istirahatPanjang),
      sesiPerSiklus: bilangan(BATAS.sesiPerSiklus).catch(DURASI_BAWAAN.sesiPerSiklus),
    })
    .catch(DURASI_BAWAAN),
  suara: z.boolean().catch(true),
  /** Pilihan pengguna. Browser tetap harus memberi izin. */
  notifikasi: z.boolean().catch(false),
  /** null berarti tanpa suara latar. */
  suaraLatar: z.enum(SUARA_LATAR).nullable().catch(null),
  volumeLatar: z.number().min(0).max(100).catch(VOLUME_BAWAAN),
})
export type Pengaturan = z.infer<typeof SkemaPengaturan>

export const muatPengaturan = (simpanan: Simpanan): Pengaturan =>
  simpanan.baca('pengaturan', SkemaPengaturan, {
    koneksi: null, durasi: DURASI_BAWAAN, suara: true, notifikasi: false, suaraLatar: null, volumeLatar: VOLUME_BAWAAN,
  })

export const simpanPengaturan = (simpanan: Simpanan, p: Pengaturan) => simpanan.tulis('pengaturan', p)

type Hasil<T> = { nilai: T; galat: null } | { nilai: null; galat: string }

/** Memeriksa isian durasi dari kolom teks. */
export function periksaDurasi(nama: keyof Durasi, teks: string): Hasil<number> {
  const hasil = bilangan(BATAS[nama]).safeParse(teks.trim())
  return hasil.success ? { nilai: hasil.data, galat: null } : { nilai: null, galat: pesanBilangan(BATAS[nama]) }
}

/** Memeriksa dan merapikan isian koneksi. */
export function periksaKoneksi(isian: Koneksi): Hasil<Koneksi> {
  const hasil = SkemaKoneksi.safeParse(isian)
  return hasil.success ? { nilai: hasil.data, galat: null } : { nilai: null, galat: hasil.error.issues[0]!.message }
}
