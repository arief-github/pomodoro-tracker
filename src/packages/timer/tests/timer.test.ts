import { describe, expect, it } from 'vitest'
import { simpananMemori } from '../../simpanan'
import { buatTimer, DURASI_BAWAAN, type Durasi, type FokusSelesai } from '../index'

const MENIT = 60_000
const tugas = { id: '|Belajar CSS', nama: 'Belajar CSS', proyek: '' }

function siapkan() {
  const jam = { kini: Date.parse('2027-01-05T15:00:00Z') }
  const durasi: Durasi = { ...DURASI_BAWAAN }
  const selesai: FokusSelesai[] = []
  const simpanan = simpananMemori()
  const buka = () => buatTimer({ simpanan, sekarang: () => jam.kini, durasi: () => durasi, saatFokusSelesai: (f) => selesai.push(f) })
  return { jam, durasi, selesai, buka, maju: (menit: number) => (jam.kini += menit * MENIT) }
}

describe('timer', () => {
  it('mulai dari awal bila data yang tersimpan rusak', () => {
    const simpanan = simpananMemori()
    simpanan.tulis('timer', { fase: 'tidur', hitungan: 7 })
    const timer = buatTimer({ simpanan, sekarang: () => 0, durasi: () => DURASI_BAWAAN, saatFokusSelesai: () => {} })
    expect(timer.lihat()).toMatchObject({ fase: 'fokus', status: 'siap' })
  })

  it('menghitung mundur fokus 25 menit dari jam selesai', () => {
    const { buka, maju } = siapkan()
    const timer = buka()
    timer.mulai(tugas)
    maju(10)
    expect(timer.lihat()).toMatchObject({ fase: 'fokus', status: 'jalan', tugas })
    expect(timer.sisaMs()).toBe(900_000)
  })

  it('melanjutkan dari sisa waktu setelah dijeda', () => {
    const { buka, maju } = siapkan()
    const timer = buka()
    timer.mulai(tugas)
    maju(5)
    timer.jeda()
    maju(60)
    expect(timer.lihat().status).toBe('jeda')
    expect(timer.sisaMs()).toBe(1_200_000)
    timer.lanjut()
    maju(1)
    expect(timer.lihat().status).toBe('jalan')
    expect(timer.sisaMs()).toBe(1_140_000)
  })

  it('mencatat sesi penuh satu kali, lalu menunggu istirahat dimulai', () => {
    const { buka, maju, selesai } = siapkan()
    const timer = buka()
    timer.mulai(tugas)
    maju(25)
    expect(timer.periksa()).toEqual({ fase: 'fokus', terlambatMs: 0 })
    expect(timer.periksa()).toBeNull()
    expect(selesai).toEqual([
      { id: expect.any(String), tugas, mulai: Date.parse('2027-01-05T15:00:00Z'), selesai: Date.parse('2027-01-05T15:25:00Z'), menit: 25 },
    ])
    expect(timer.lihat()).toMatchObject({ fase: 'istirahat', status: 'siap' })
    expect(timer.sisaMs()).toBe(300_000)
  })

  it('mencatat jam selesai yang seharusnya bila aplikasi sempat ditutup', () => {
    const { buka, maju, selesai } = siapkan()
    buka().mulai(tugas)
    maju(180)
    expect(buka().periksa()).toEqual({ fase: 'fokus', terlambatMs: 155 * MENIT })
    expect(selesai).toHaveLength(1)
    expect(selesai[0]!.selesai).toBe(Date.parse('2027-01-05T15:25:00Z'))
  })

  it('hanya mencatat sekali saat dua tab terbuka', () => {
    const { buka, maju, selesai } = siapkan()
    const a = buka()
    const b = buka()
    a.mulai(tugas)
    maju(25)
    a.periksa()
    b.periksa()
    expect(selesai).toHaveLength(1)
  })

  it('tidak mencatat fokus yang dihentikan', () => {
    const { buka, maju, selesai } = siapkan()
    const timer = buka()
    timer.mulai(tugas)
    maju(24)
    timer.hentikan()
    maju(5)
    timer.periksa()
    expect(selesai).toEqual([])
    expect(timer.lihat()).toMatchObject({ fase: 'fokus', status: 'siap' })
    expect(timer.sisaMs()).toBe(1_500_000)
  })

  it('memberi istirahat panjang setelah 4 sesi, lalu memulai siklus baru', () => {
    const { buka, maju } = siapkan()
    const timer = buka()
    const fase: string[] = []
    for (let i = 0; i < 9; i++) {
      fase.push(timer.lihat().fase)
      timer.mulai(tugas)
      maju(25)
      timer.periksa()
    }
    expect(fase).toEqual([
      'fokus', 'istirahat', 'fokus', 'istirahat', 'fokus', 'istirahat', 'fokus', 'istirahatPanjang', 'fokus',
    ])
    expect(timer.lihat().fokusSelesai).toBe(1)
  })

  it('istirahat bisa dilewati', () => {
    const { buka, maju } = siapkan()
    const timer = buka()
    timer.mulai(tugas)
    maju(25)
    timer.periksa()
    timer.lewati()
    expect(timer.lihat()).toMatchObject({ fase: 'fokus', status: 'siap', fokusSelesai: 1 })
  })

  it('durasi baru berlaku pada sesi berikutnya, bukan yang sedang berjalan', () => {
    const { buka, durasi, maju } = siapkan()
    const timer = buka()
    timer.mulai(tugas)
    durasi.fokus = 50
    expect(timer.lihat().totalMs).toBe(1_500_000)
    maju(5)
    timer.hentikan()
    expect(timer.lihat().totalMs).toBe(3_000_000)
  })

  it('tidak memberi kabar pada setiap detak, hanya saat fase atau status berubah', () => {
    const { buka, maju } = siapkan()
    const timer = buka()
    timer.mulai(tugas)
    const awal = timer.lihat()
    let kabar = 0
    timer.langgan(() => kabar++)
    for (let i = 0; i < 24; i++) {
      maju(1)
      timer.periksa()
    }
    expect(kabar).toBe(0)
    expect(timer.lihat()).toBe(awal)
    maju(1)
    timer.periksa()
    expect(kabar).toBe(1)
    expect(timer.lihat().fase).toBe('istirahat')
  })
})
