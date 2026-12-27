import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { simpananMemori } from '../../simpanan'
import { buatTracker, kirimContoh, kirimHttp } from '../index'
import { buatSheetTiruan, KUNCI, type BarisTugas } from './sheet-tiruan'

const KINI = Date.parse('2027-01-05T15:30:00Z') // 5 Januari 2027 pukul 22.30 WIB

function siapkan(baris: BarisTugas[]) {
  const sheet = buatSheetTiruan(baris)
  const simpanan = simpananMemori()
  const buka = () => buatTracker({ kirim: sheet.kirim, simpanan, sekarang: () => KINI })
  return { sheet, buka, tracker: buka() }
}

const fokus = (id: string, nama = 'CSS', mulai = KINI - 1_500_000) => ({
  id, tugas: { id: '|' + nama, nama, proyek: 'Proyek A' }, mulai, selesai: mulai + 1_500_000, menit: 25,
})

describe('daftar tugas', () => {
  it('menampilkan tugas yang belum Done, tenggat terdekat di atas', async () => {
    const { tracker } = siapkan([
      { nama: 'Tanpa tenggat', status: 'Pending' },
      { nama: 'Nanti', status: 'Upcoming', tenggat: '2027-02-01' },
      { nama: 'Beres', status: 'Done', tenggat: '2027-01-01' },
      { nama: 'Segera', status: 'Ongoing', tenggat: '2027-01-06', prioritas: 'Low' },
      { nama: 'Segera dan penting', status: 'Ongoing', tenggat: '2027-01-06', prioritas: 'High' },
    ])
    await tracker.segarkan()
    expect(tracker.lihat().tugas.map((t) => t.nama)).toEqual(['Segera dan penting', 'Segera', 'Nanti', 'Tanpa tenggat'])
    expect(tracker.lihat().tugas[1]).toEqual({
      id: '2027-01-06|Segera', nama: 'Segera', proyek: 'Proyek A', kategori: 'Front-End', prioritas: 'Low', tenggat: '2027-01-06', status: 'Ongoing',
    })
  })

  it('tetap ada saat dibuka lagi tanpa internet', async () => {
    const { tracker, buka, sheet } = siapkan([{ nama: 'CSS', status: 'Ongoing' }])
    await tracker.segarkan()
    sheet.jaringan.putus = true
    const lagi = buka()
    await lagi.segarkan()
    expect(lagi.lihat()).toMatchObject({ keadaan: 'luring', tugas: [{ nama: 'CSS' }] })
  })
})

describe('tandai Done', () => {
  it('mengisi Status dan Done Date di Sheet, dan menyamakan Calendar', async () => {
    const { tracker, sheet } = siapkan([{ nama: 'CSS', status: 'Ongoing' }])
    await tracker.segarkan()
    await tracker.tandaiDone('|CSS')
    expect(sheet.baris(1)).toEqual({ status: 'Done', selesai: expect.any(Date) })
    expect(sheet.kirimCalendar.kali).toBe(1)
    expect(tracker.lihat()).toMatchObject({ tugas: [], baruSelesai: [{ nama: 'CSS' }], antrean: 0 })
  })

  it('diurungkan ke status semula', async () => {
    const { tracker, sheet } = siapkan([{ nama: 'CSS', status: 'Pending' }])
    await tracker.segarkan()
    await tracker.tandaiDone('|CSS')
    await tracker.urungkan('|CSS')
    expect(sheet.baris(1)).toEqual({ status: 'Pending', selesai: '' })
    expect(tracker.lihat()).toMatchObject({ tugas: [{ nama: 'CSS', status: 'Pending' }], baruSelesai: [] })
  })

  it('langsung terlihat saat offline, lalu terkirim ketika tersambung', async () => {
    const { tracker, buka, sheet } = siapkan([{ nama: 'CSS', status: 'Ongoing' }])
    await tracker.segarkan()
    sheet.jaringan.putus = true
    await tracker.tandaiDone('|CSS')
    expect(tracker.lihat()).toMatchObject({ tugas: [], antrean: 1, keadaan: 'luring' })
    sheet.jaringan.putus = false
    await buka().segarkan()
    expect(sheet.baris(1).status).toBe('Done')
  })

  it('tidak terhalang tugas Done lama dengan nama yang sama', async () => {
    const { tracker, sheet } = siapkan([{ nama: 'Review', status: 'Done', selesai: new Date(0) }, { nama: 'Review', status: 'Upcoming' }])
    await tracker.segarkan()
    await tracker.tandaiDone('|Review')
    expect(sheet.baris(1).selesai).toEqual(new Date(0))
    expect(sheet.baris(2).status).toBe('Done')
  })

  it('ditolak dengan penjelasan bila ada dua tugas terbuka yang sama persis', async () => {
    const { tracker, sheet } = siapkan([{ nama: 'Review', status: 'Upcoming' }, { nama: 'Review', status: 'Upcoming' }])
    await tracker.segarkan()
    await tracker.tandaiDone('|Review')
    expect([sheet.baris(1).status, sheet.baris(2).status]).toEqual(['Upcoming', 'Upcoming'])
    expect(tracker.lihat()).toMatchObject({ antrean: 0, baruSelesai: [], pesan: expect.stringContaining('dua tugas') })
    expect(tracker.lihat().tugas).toHaveLength(2)
  })

  it('mengikuti Sheet bila status dibuka lagi dari sana', async () => {
    const { tracker, sheet } = siapkan([{ nama: 'CSS', status: 'Ongoing' }])
    await tracker.segarkan()
    await tracker.tandaiDone('|CSS')
    sheet.ubahStatus(1, 'Ongoing')
    await tracker.segarkan()
    expect(tracker.lihat()).toMatchObject({ tugas: [{ nama: 'CSS' }], baruSelesai: [] })
  })
})

describe('sesi', () => {
  it('tersimpan di tab Sesi Fokus dan dihitung hari ini', async () => {
    const { tracker, sheet } = siapkan([])
    await tracker.catatSesi(fokus('s1'))
    expect(sheet.barisSesi().map((b) => b.slice(0, 8))).toEqual([
      ['s1', new Date('2027-01-05T00:00:00+07:00'), new Date(KINI - 1_500_000), new Date(KINI), 25, 'CSS', 'Proyek A', '|CSS'],
    ])
    expect(tracker.lihat().sesiHariIni).toBe(1)
  })

  it('masuk tepat satu kali walau jawaban Sheet hilang di jalan', async () => {
    const { tracker, sheet } = siapkan([])
    sheet.jaringan.jawabanHilang = true
    await tracker.catatSesi(fokus('s1'))
    expect(tracker.lihat().antrean).toBe(1)
    sheet.jaringan.jawabanHilang = false
    await tracker.segarkan()
    expect(sheet.barisSesi()).toHaveLength(1)
    expect(tracker.lihat()).toMatchObject({ antrean: 0, sesiHariIni: 1 })
  })

  it('nama tugas yang mirip rumus disimpan sebagai teks', async () => {
    const { tracker, sheet } = siapkan([])
    await tracker.catatSesi(fokus('s1', '=HYPERLINK("x")'))
    expect(sheet.barisSesi()[0]![5]).toBe('=HYPERLINK("x")')
  })

  it('riwayat mengikuti rentang tanggal, dan memakai data perangkat saat offline', async () => {
    const { tracker, sheet } = siapkan([])
    await tracker.catatSesi(fokus('lama', 'CSS', KINI - 3 * 86_400_000))
    await tracker.catatSesi(fokus('baru'))
    const daring = await tracker.riwayat('2027-01-04', '2027-01-05')
    expect(daring).toMatchObject({ terbaru: true, sesi: [{ id: 'baru', tanggal: '2027-01-05', menit: 25 }] })
    sheet.jaringan.putus = true
    await tracker.catatSesi(fokus('offline'))
    const luring = await tracker.riwayat('2027-01-01', '2027-01-05')
    expect(luring.terbaru).toBe(false)
    expect(luring.sesi.map((s) => s.id).sort()).toEqual(['baru', 'lama', 'offline'])
  })
})

describe('data yang tidak sesuai', () => {
  const jawab = (teks: string) => kirimHttp('https://script.google.com/x/exec', 'k', async () => new Response(teks))({ action: 'tasks' })

  it('menolak jawaban yang bukan dari API Pomodoro', async () => {
    await expect(jawab('<html>Login</html>')).rejects.toMatchObject({ kode: 'JAWABAN_ASING' })
    await expect(jawab('{"halo":1}')).rejects.toMatchObject({ kode: 'JAWABAN_ASING' })
  })

  it('menolak jawaban dengan bentuk tugas yang berubah', async () => {
    await expect(jawab('{"ok":true,"tasks":[{"nama":"CSS"}]}')).rejects.toMatchObject({ kode: 'JAWABAN_TIDAK_COCOK' })
  })

  it('sel Menit yang rusak di Sheet tidak menggagalkan riwayat', async () => {
    const { tracker, sheet } = siapkan([])
    await tracker.catatSesi(fokus('s1'))
    await tracker.catatSesi(fokus('s2'))
    sheet.isiMenit(1, 'dua puluh')
    const { sesi, terbaru } = await tracker.riwayat('2027-01-05', '2027-01-05')
    expect(terbaru).toBe(true)
    expect(sesi.map((s) => s.menit)).toEqual([0, 25])
  })

  it('antrean selamat walau bagian lain dari data perangkat rusak', async () => {
    const sheet = buatSheetTiruan([])
    const simpanan = simpananMemori()
    const buka = () => buatTracker({ kirim: sheet.kirim, simpanan, sekarang: () => KINI })
    sheet.jaringan.putus = true
    await buka().catatSesi(fokus('s1'))
    simpanan.tulis('tracker', { ...simpanan.baca('tracker', z.looseObject({}), {}), tugas: 'rusak' })
    sheet.jaringan.putus = false
    await buka().segarkan()
    expect(sheet.barisSesi()).toHaveLength(1)
  })
})

describe('API Apps Script', () => {
  it('menolak permintaan tanpa kunci yang benar', () => {
    const { sheet } = siapkan([])
    expect(sheet.mentah('{"key":"salah","action":"tasks"}')).toEqual({ ok: false, error: 'KUNCI_SALAH' })
    expect(sheet.mentah('bukan json')).toEqual({ ok: false, error: 'DATA_TIDAK_VALID' })
  })
})

describe('pemasangan di Apps Script', () => {
  const daftar = `{"key":"${KUNCI}","action":"tasks"}`

  it('membuka URL menampilkan bahwa API aktif', () => {
    expect(buatSheetTiruan([]).buka()).toContain('API Pomodoro aktif')
  })

  it('menjelaskan bila dipasang di proyek baru tanpa skrip Tracker', () => {
    const sheet = buatSheetTiruan([], { berkas: ['Pomodoro.gs'], menempel: false })
    expect(sheet.buka()).toContain('Skrip Tracker tidak ada di proyek ini')
    expect(sheet.mentah(daftar)).toEqual({ ok: false, error: 'TRACKER_TIDAK_ADA' })
  })

  it('menjelaskan bila proyeknya tidak menempel pada spreadsheet', () => {
    const sheet = buatSheetTiruan([], { menempel: false })
    expect(sheet.mentah(daftar)).toEqual({ ok: false, error: 'SHEET_TIDAK_ADA' })
  })
})

describe('mode contoh', () => {
  it('berperilaku seperti Sheet dan bertahan setelah dibuka ulang', async () => {
    const simpanan = simpananMemori()
    const buka = () => buatTracker({ kirim: kirimContoh(simpanan, () => KINI), simpanan, sekarang: () => KINI })
    const tracker = buka()
    await tracker.segarkan()
    const { id } = tracker.lihat().tugas[0]!
    await tracker.tandaiDone(id)
    await tracker.catatSesi(fokus('s1'))
    const lagi = buka()
    await lagi.segarkan()
    expect(lagi.lihat().tugas.map((t) => t.id)).not.toContain(id)
    expect((await lagi.riwayat('2027-01-05', '2027-01-05')).sesi.map((s) => s.id)).toContain('s1')
  })
})
