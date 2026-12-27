import { expect, it } from 'vitest'
import { kabarFaseHabis } from '../format'

const tampilan = { status: 'siap', tugas: null, fokusSelesai: 1 } as const

it('mengabarkan sesi selesai beserta tugas dan lama istirahat berikutnya', () => {
  expect(kabarFaseHabis('fokus', 'Latihan Flexbox', { ...tampilan, fase: 'istirahat', totalMs: 300_000 })).toEqual({
    judul: 'Sesi fokus selesai', isi: 'Latihan Flexbox. Waktunya istirahat 5 menit.',
  })
  expect(kabarFaseHabis('fokus', 'Latihan Flexbox', { ...tampilan, fase: 'istirahatPanjang', totalMs: 900_000 }).isi).toBe(
    'Latihan Flexbox. Waktunya istirahat panjang 15 menit.',
  )
})

it('mengajak fokus lagi setelah istirahat', () => {
  expect(kabarFaseHabis('istirahatPanjang', undefined, { ...tampilan, fase: 'fokus', totalMs: 1_500_000 })).toEqual({
    judul: 'Istirahat panjang selesai', isi: 'Siap untuk fokus berikutnya?',
  })
})
