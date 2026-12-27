import { expect, it } from 'vitest'
import { simpananMemori } from '../../simpanan'
import { muatPengaturan, periksaDurasi, periksaKoneksi, simpanPengaturan } from '../index'

const url = 'https://script.google.com/macros/s/ABC/exec'

it('memakai bawaan 25/5/15 setelah 4 sesi saat belum ada pengaturan', () => {
  expect(muatPengaturan(simpananMemori())).toEqual({
    koneksi: null, durasi: { fokus: 25, istirahat: 5, istirahatPanjang: 15, sesiPerSiklus: 4 }, suara: true, notifikasi: false, suaraLatar: null, volumeLatar: 50,
  })
})

it('memuat kembali pengaturan yang disimpan', () => {
  const simpanan = simpananMemori()
  const isi = { koneksi: { url, kunci: 'abc' }, durasi: { fokus: 50, istirahat: 10, istirahatPanjang: 20, sesiPerSiklus: 3 }, suara: false, notifikasi: true, suaraLatar: 'hujan' as const, volumeLatar: 0 }
  simpanPengaturan(simpanan, isi)
  expect(muatPengaturan(simpanan)).toEqual(isi)
})

it('hanya mengganti nilai yang rusak, sisanya dipertahankan', () => {
  const simpanan = simpananMemori()
  simpanan.tulis('pengaturan', { koneksi: { url, kunci: 'abc' }, durasi: { fokus: -3, istirahat: 7 }, suara: 'ya', suaraLatar: 'badai', volumeLatar: 101 })
  expect(muatPengaturan(simpanan)).toEqual({
    koneksi: { url, kunci: 'abc' }, durasi: { fokus: 25, istirahat: 7, istirahatPanjang: 15, sesiPerSiklus: 4 }, suara: true, notifikasi: false, suaraLatar: null, volumeLatar: 50,
  })
})

it('durasi harus bilangan bulat dalam batasnya', () => {
  expect(periksaDurasi('fokus', ' 50 ')).toEqual({ nilai: 50, galat: null })
  for (const teks of ['', '0', '2.5', 'abc', '601']) expect(periksaDurasi('fokus', teks).galat).toBe('Isi angka bulat 1 sampai 600.')
  expect(periksaDurasi('sesiPerSiklus', '13').galat).toBe('Isi angka bulat 1 sampai 12.')
})

it('menjelaskan isian koneksi yang salah', () => {
  expect(periksaKoneksi({ url: ` ${url} `, kunci: ' abc ' })).toEqual({ nilai: { url, kunci: 'abc' }, galat: null })
  expect(periksaKoneksi({ url: url.replace('exec', 'dev'), kunci: 'abc' }).galat).toContain('URL uji coba')
  expect(periksaKoneksi({ url: 'https://contoh.com', kunci: 'abc' }).galat).toContain('berakhiran /exec')
  expect(periksaKoneksi({ url, kunci: '  ' }).galat).toBe('Isi kunci akses dari Apps Script.')
})
