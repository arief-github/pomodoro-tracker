import type { ZodType } from 'zod'

/** Penyimpanan JSON di perangkat. */
export interface Simpanan {
  /** Data yang belum ada, rusak, atau tidak cocok dengan skema diganti bawaan. */
  baca<T>(nama: string, skema: ZodType<T>, bawaan: T): T
  tulis(nama: string, nilai: unknown): void
  /** Dipanggil saat tab lain mengubah data di ruang ini. Mengembalikan fungsi untuk berhenti. */
  langgan(beritahu: () => void): () => void
}

const AWALAN = 'pomodoro-tracker:'

function uraikan<T>(teks: string | null | undefined, skema: ZodType<T>, bawaan: T): T {
  if (teks == null) return bawaan
  try {
    const hasil = skema.safeParse(JSON.parse(teks))
    return hasil.success ? hasil.data : bawaan
  } catch {
    return bawaan
  }
}

export function simpananBrowser(ruang: string): Simpanan {
  const awalan = `${AWALAN}${ruang}:`
  // Dipakai selama browser menolak localStorage, supaya aplikasi tetap jalan sampai tab ditutup.
  const cadangan = simpananMemori()
  const ditolak = new Set<string>()
  return {
    baca(nama, skema, bawaan) {
      if (ditolak.has(nama)) return cadangan.baca(nama, skema, bawaan)
      let teks = null
      try {
        teks = localStorage.getItem(awalan + nama)
      } catch {
        // Browser menolak localStorage: dianggap belum ada data.
      }
      return uraikan(teks, skema, bawaan)
    },
    tulis(nama, nilai) {
      try {
        localStorage.setItem(awalan + nama, JSON.stringify(nilai))
        ditolak.delete(nama)
      } catch {
        ditolak.add(nama)
        cadangan.tulis(nama, nilai)
      }
    },
    langgan(beritahu) {
      const dengar = (e: StorageEvent) => {
        if (e.key === null || e.key.startsWith(awalan)) beritahu()
      }
      window.addEventListener('storage', dengar)
      return () => window.removeEventListener('storage', dengar)
    },
  }
}

export function simpananMemori(): Simpanan {
  const isi = new Map<string, string>()
  return {
    baca: (nama, skema, bawaan) => uraikan(isi.get(nama), skema, bawaan),
    tulis: (nama, nilai) => void isi.set(nama, JSON.stringify(nilai)),
    langgan: () => () => {},
  }
}
