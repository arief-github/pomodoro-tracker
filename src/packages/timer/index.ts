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

/** Hanya berubah saat fase, status, tugas, atau durasi berubah. Sisa waktu sengaja tidak ada di sini, lihat sisaMs(). */
export interface TampilanTimer {
  fase: Fase
  status: 'siap' | 'jalan' | 'jeda'
  totalMs: number
  /** Banyaknya fokus yang sudah selesai di siklus ini. */
  fokusSelesai: number
  /** Tugas fase yang sedang berjalan atau dijeda. Istirahat tidak punya tugas. */
  tugas: TugasFokus | null
}

export interface FaseHabis {
  fase: Fase
  /** Lamanya sejak waktu habis. Besar bila aplikasi sempat ditutup atau dibekukan browser. */
  terlambatMs: number
}

export interface Timer {
  /** Objeknya tetap sama selama tidak ada yang berubah, jadi aman untuk useSyncExternalStore. */
  lihat(): TampilanTimer
  langgan(beritahu: () => void): () => void
  /** Berubah terus selama timer berjalan. Baca saat menggambar angka, jangan simpan di state React. */
  sisaMs(): number
  /** Memulai fase yang sedang siap. Tugas wajib untuk fokus dan diabaikan untuk istirahat. */
  mulai(tugas: TugasFokus | null): void
  jeda(): void
  lanjut(): void
  /** Membuang hitungan yang berjalan. Fokus yang dihentikan tidak tercatat. */
  hentikan(): void
  /** Melewati istirahat dan kembali ke fokus. */
  lewati(): void
  /** Panggil berkala dan saat aplikasi dibuka. Mengembalikan fase yang baru saja habis, atau null. */
  periksa(): FaseHabis | null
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

  const pendengar = new Set<() => void>()

  function susun(): TampilanTimer {
    const { fase, fokusSelesai, hitungan } = baca()
    return {
      fase, fokusSelesai,
      tugas: hitungan?.tugas ?? null,
      totalMs: (hitungan?.menit ?? menitFase(fase, durasi())) * 60_000,
      status: !hitungan ? 'siap' : hitungan.selesaiPada === null ? 'jeda' : 'jalan',
    }
  }

  let tampilan = susun()
  function perbarui() {
    const baru = susun()
    if (JSON.stringify(baru) === JSON.stringify(tampilan)) return
    tampilan = baru
    pendengar.forEach((f) => f())
  }

  function ubah(k: Keadaan) {
    tulis(k)
    perbarui()
  }

  return {
    lihat: () => tampilan,

    langgan(beritahu) {
      pendengar.add(beritahu)
      const lepas = simpanan.langgan(perbarui)
      return () => {
        pendengar.delete(beritahu)
        lepas()
      }
    },

    sisaMs() {
      const { fase, hitungan } = baca()
      if (!hitungan) return menitFase(fase, durasi()) * 60_000
      return hitungan.selesaiPada === null ? hitungan.sisaMs : Math.max(0, hitungan.selesaiPada - sekarang())
    },

    mulai(tugas) {
      const k = baca()
      if (k.hitungan || (k.fase === 'fokus' && !tugas)) return
      const menit = menitFase(k.fase, durasi())
      const mulai = sekarang()
      ubah({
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
      if (sisaMs > 0) ubah({ ...k, hitungan: { ...k.hitungan, selesaiPada: null, sisaMs } })
    },

    lanjut() {
      const k = baca()
      if (!k.hitungan || k.hitungan.selesaiPada !== null) return
      ubah({ ...k, hitungan: { ...k.hitungan, selesaiPada: sekarang() + k.hitungan.sisaMs } })
    },

    hentikan() {
      ubah({ ...baca(), hitungan: null })
    },

    lewati() {
      const k = baca()
      if (k.fase !== 'fokus') ubah(faseBerikutnya(k, durasi()))
    },

    periksa() {
      const k = baca()
      const h = k.hitungan
      if (!h?.selesaiPada || h.selesaiPada > sekarang()) {
        perbarui()
        return null
      }
      ubah(faseBerikutnya(k, durasi()))
      if (h.tugas) saatFokusSelesai({ id: h.id, tugas: h.tugas, mulai: h.mulai, selesai: h.selesaiPada, menit: h.menit })
      return { fase: k.fase, terlambatMs: sekarang() - h.selesaiPada }
    },
  }
}
