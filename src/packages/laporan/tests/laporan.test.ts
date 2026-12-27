import { expect, it } from 'vitest'
import { periksaRentang, ringkas } from '../index'

const sesi = (tanggal: string, tugas: string, menit: number, taskId = '|' + tugas) => ({ tanggal, tugas, menit, taskId, proyek: 'Proyek A' })

it('menjumlahkan menit per hari, termasuk hari tanpa sesi', () => {
  const r = ringkas([sesi('2027-01-04', 'CSS', 25), sesi('2027-01-06', 'CSS', 25), sesi('2027-01-06', 'React', 50)], '2027-01-04', '2027-01-06')
  expect(r).toMatchObject({ totalMenit: 100, totalSesi: 3, hariAktif: 2 })
  expect(r.perHari).toEqual([
    { mulai: '2027-01-04', menit: 25, sesi: 1 },
    { mulai: '2027-01-05', menit: 0, sesi: 0 },
    { mulai: '2027-01-06', menit: 75, sesi: 2 },
  ])
})

it('minggu dimulai hari Senin', () => {
  // 3 Januari 2027 adalah hari Minggu.
  const r = ringkas([sesi('2027-01-03', 'CSS', 25), sesi('2027-01-04', 'CSS', 50)], '2027-01-03', '2027-01-05')
  expect(r.perMinggu).toEqual([{ mulai: '2026-12-28', menit: 25, sesi: 1 }, { mulai: '2027-01-04', menit: 50, sesi: 1 }])
})

it('mengurutkan tugas dari yang paling lama dikerjakan', () => {
  const r = ringkas([sesi('2027-01-04', 'CSS', 25), sesi('2027-01-04', 'React', 25), sesi('2027-01-05', 'React', 25)], '2027-01-04', '2027-01-05')
  expect(r.perTugas).toEqual([
    { taskId: '|React', tugas: 'React', proyek: 'Proyek A', menit: 50, sesi: 2 },
    { taskId: '|CSS', tugas: 'CSS', proyek: 'Proyek A', menit: 25, sesi: 1 },
  ])
})

it('memeriksa rentang tanggal', () => {
  expect(periksaRentang({ dari: '2027-01-01', sampai: '2027-12-31' })).toBeNull()
  expect(periksaRentang({ dari: '', sampai: '2027-01-01' })).toBe('Isi kedua tanggal.')
  expect(periksaRentang({ dari: '2027-01-02', sampai: '2027-01-01' })).toBe('Tanggal awal harus sebelum tanggal akhir.')
  expect(periksaRentang({ dari: '2027-01-01', sampai: '2028-01-02' })).toBe('Rentang paling panjang satu tahun.')
})
