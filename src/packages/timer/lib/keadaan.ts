export type Fase = 'fokus' | 'istirahat' | 'istirahatPanjang'

/** Ketiga durasi dalam menit. */
export interface Durasi {
  fokus: number
  istirahat: number
  istirahatPanjang: number
  sesiPerSiklus: number
}

export interface TugasFokus {
  id: string
  nama: string
  proyek: string
}

export interface Keadaan {
  fase: Fase
  fokusSelesai: number
  hitungan: null | {
    id: string
    tugas: TugasFokus | null
    mulai: number
    menit: number
    /** null saat dijeda. */
    selesaiPada: number | null
    /** Hanya berlaku saat dijeda. */
    sisaMs: number
  }
}

export const AWAL: Keadaan = { fase: 'fokus', fokusSelesai: 0, hitungan: null }

export const menitFase = (fase: Fase, durasi: Durasi) => durasi[fase]

export function faseBerikutnya({ fase, fokusSelesai }: Keadaan, { sesiPerSiklus }: Durasi): Keadaan {
  if (fase === 'fokus') {
    const jumlah = fokusSelesai + 1
    return { fase: jumlah >= sesiPerSiklus ? 'istirahatPanjang' : 'istirahat', fokusSelesai: jumlah, hitungan: null }
  }
  return { fase: 'fokus', fokusSelesai: fase === 'istirahatPanjang' ? 0 : fokusSelesai, hitungan: null }
}
