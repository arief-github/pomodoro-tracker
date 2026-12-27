import { z } from 'zod'

const SkemaFase = z.enum(['fokus', 'istirahat', 'istirahatPanjang'])
export type Fase = z.infer<typeof SkemaFase>

/** Ketiga durasi dalam menit. */
export interface Durasi {
  fokus: number
  istirahat: number
  istirahatPanjang: number
  sesiPerSiklus: number
}

const SkemaTugasFokus = z.object({ id: z.string(), nama: z.string(), proyek: z.string() })
export type TugasFokus = z.infer<typeof SkemaTugasFokus>

export const SkemaKeadaan = z.object({
  fase: SkemaFase,
  fokusSelesai: z.int().nonnegative(),
  hitungan: z
    .object({
      id: z.string(),
      tugas: SkemaTugasFokus.nullable(),
      mulai: z.number(),
      menit: z.number().positive(),
      /** null saat dijeda. */
      selesaiPada: z.number().nullable(),
      /** Hanya berlaku saat dijeda. */
      sisaMs: z.number(),
    })
    .nullable(),
})
export type Keadaan = z.infer<typeof SkemaKeadaan>

export const AWAL: Keadaan = { fase: 'fokus', fokusSelesai: 0, hitungan: null }

export const menitFase = (fase: Fase, durasi: Durasi) => durasi[fase]

export function faseBerikutnya({ fase, fokusSelesai }: Keadaan, { sesiPerSiklus }: Durasi): Keadaan {
  if (fase === 'fokus') {
    const jumlah = fokusSelesai + 1
    return { fase: jumlah >= sesiPerSiklus ? 'istirahatPanjang' : 'istirahat', fokusSelesai: jumlah, hitungan: null }
  }
  return { fase: 'fokus', fokusSelesai: fase === 'istirahatPanjang' ? 0 : fokusSelesai, hitungan: null }
}
