import type { Simpanan } from '../simpanan'
import { AWAL, SkemaKeadaan, faseBerikutnya, menitFase, type Durasi, type Fase, type Keadaan, type TugasFokus } from './lib/keadaan'

export type { Durasi, Fase, TugasFokus }

export const DURASI_BAWAAN: Durasi = { fokus: 25, istirahat: 5, istirahatPanjang: 15, sesiPerSiklus: 4 }

export interface FokusSelesai {
  id: string
  tugas: TugasFokus
  mulai: number
  selesai: number
  menit: number
}

export interface TampilanTimer {
  fase: Fase
  status: 'siap' | 'jalan' | 'jeda'
  sisaMs: number
  totalMs: number
  /** Banyaknya fokus yang sudah selesai di siklus ini. */
  fokusSelesai: number
  /** Tugas fase yang sedang berjalan atau dijeda. Istirahat tidak punya tugas. */
  tugas: TugasFokus | null
}

export interface Timer {
  lihat(): TampilanTimer
  /** Memulai fase yang sedang siap. Tugas wajib untuk fokus dan diabaikan untuk istirahat. */
  mulai(tugas: TugasFokus | null): void
  jeda(): void
  lanjut(): void
  /** Membuang hitungan yang berjalan. Fokus yang dihentikan tidak tercatat. */
  hentikan(): void
  /** Melewati istirahat dan kembali ke fokus. */
  lewati(): void
  /** Panggil berkala dan saat aplikasi dibuka. Mengembalikan fase yang baru saja habis, atau null. */
  periksa(): Fase | null
}

interface Bahan {
  simpanan: Simpanan
  sekarang: () => number
  durasi: () => Durasi
  saatFokusSelesai: (fokus: FokusSelesai) => void
}

/**
 * Yang disimpan adalah jam selesai, bukan sisa detik, jadi hitungan tetap benar saat tab tertidur
 * atau aplikasi ditutup. Keadaan selalu dibaca dari simpanan supaya dua tab tidak saling menimpa.
 */
export function buatTimer({ simpanan, sekarang, durasi, saatFokusSelesai }: Bahan): Timer {
  const baca = () => simpanan.baca('timer', SkemaKeadaan, AWAL)
  const tulis = (k: Keadaan) => simpanan.tulis('timer', k)

  return {
    lihat() {
      const { fase, fokusSelesai, hitungan } = baca()
      if (!hitungan) {
        const totalMs = menitFase(fase, durasi()) * 60_000
        return { fase, fokusSelesai, status: 'siap', totalMs, sisaMs: totalMs, tugas: null }
      }
      const { menit, tugas, selesaiPada, sisaMs } = hitungan
      return {
        fase, fokusSelesai, tugas, totalMs: menit * 60_000,
        status: selesaiPada === null ? 'jeda' : 'jalan',
        sisaMs: selesaiPada === null ? sisaMs : Math.max(0, selesaiPada - sekarang()),
      }
    },

    mulai(tugas) {
      const k = baca()
      if (k.hitungan || (k.fase === 'fokus' && !tugas)) return
      const menit = menitFase(k.fase, durasi())
      const mulai = sekarang()
      tulis({
        ...k,
        hitungan: {
          id: crypto.randomUUID(), tugas: k.fase === 'fokus' ? tugas : null,
          mulai, menit, selesaiPada: mulai + menit * 60_000, sisaMs: 0,
        },
      })
    },

    jeda() {
      const k = baca()
      if (!k.hitungan?.selesaiPada) return
      const sisaMs = k.hitungan.selesaiPada - sekarang()
      if (sisaMs > 0) tulis({ ...k, hitungan: { ...k.hitungan, selesaiPada: null, sisaMs } })
    },

    lanjut() {
      const k = baca()
      if (!k.hitungan || k.hitungan.selesaiPada !== null) return
      tulis({ ...k, hitungan: { ...k.hitungan, selesaiPada: sekarang() + k.hitungan.sisaMs } })
    },

    hentikan() {
      tulis({ ...baca(), hitungan: null })
    },

    lewati() {
      const k = baca()
      if (k.fase !== 'fokus') tulis(faseBerikutnya(k, durasi()))
    },

    periksa() {
      const k = baca()
      const h = k.hitungan
      if (!h?.selesaiPada || h.selesaiPada > sekarang()) return null
      tulis(faseBerikutnya(k, durasi()))
      if (h.tugas) saatFokusSelesai({ id: h.id, tugas: h.tugas, mulai: h.mulai, selesai: h.selesaiPada, menit: h.menit })
      return k.fase
    },
  }
}
