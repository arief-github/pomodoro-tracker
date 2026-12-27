import type { Simpanan } from '../simpanan'
import { DURASI_BAWAAN, type Durasi } from '../timer'

export interface Koneksi {
  url: string
  kunci: string
}

export interface Pengaturan {
  /** null berarti mode contoh. */
  koneksi: Koneksi | null
  durasi: Durasi
  suara: boolean
}

export const BATAS_DURASI: Record<keyof Durasi, number> = { fokus: 600, istirahat: 600, istirahatPanjang: 600, sesiPerSiklus: 12 }

const nilaiValid = (nama: keyof Durasi, n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= BATAS_DURASI[nama]

/** Membaca isian durasi. Mengembalikan null bila bukan bilangan bulat dalam batasnya. */
export function bacaDurasi(nama: keyof Durasi, teks: string): number | null {
  const n = teks.trim() === '' ? NaN : Number(teks)
  return nilaiValid(nama, n) ? n : null
}

export function muatPengaturan(simpanan: Simpanan): Pengaturan {
  const p = simpanan.baca<Partial<Pengaturan>>('pengaturan', {})
  const durasi = { ...DURASI_BAWAAN }
  for (const nama of Object.keys(durasi) as (keyof Durasi)[]) {
    const n = p.durasi?.[nama]
    if (nilaiValid(nama, n)) durasi[nama] = n
  }
  return { koneksi: p.koneksi?.url && p.koneksi.kunci ? p.koneksi : null, durasi, suara: p.suara ?? true }
}

export const simpanPengaturan = (simpanan: Simpanan, p: Pengaturan) => simpanan.tulis('pengaturan', p)

/** Mengembalikan alasan penolakan, atau null bila URL bisa dipakai. */
export function periksaUrl(url: string): string | null {
  if (/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) return null
  if (/^https:\/\/script\.google\.com\/.+\/dev$/.test(url)) return 'Ini URL uji coba. Pakai URL dari Deploy > Manage deployments yang berakhiran /exec.'
  return 'URL harus berawalan https://script.google.com/ dan berakhiran /exec.'
}
