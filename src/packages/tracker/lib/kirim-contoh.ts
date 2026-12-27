import { z } from 'zod'
import type { Simpanan } from '../../simpanan'
import { tambahHari, tanggalLokal } from '../../tanggal'
import { GagalKirim, SkemaSesi, SkemaTugas, type Aksi, type Kirim, type Sesi, type Tugas } from './kontrak'

const SkemaSheetContoh = z.object({ tugas: z.array(SkemaTugas), sesi: z.array(SkemaSesi) })
type SheetContoh = z.infer<typeof SkemaSheetContoh>

function isiAwal(kini: number): SheetContoh {
  const hariIni = tanggalLokal(kini)
  const tugas = (nama: string, proyek: string, prioritas: string, tenggat: string, status: string): Tugas => ({
    id: `${tenggat}|${nama}`, nama, proyek, kategori: 'Front-End', prioritas, tenggat, status,
  })
  const daftar = [
    tugas('Latihan Flexbox', 'Contoh: Kelas CSS', 'High', hariIni, 'Ongoing'),
    tugas('Baca bab React Hooks', 'Contoh: Kelas React', 'Medium', tambahHari(hariIni, 2), 'Upcoming'),
    tugas('Rapikan README portofolio', '', 'Low', '', 'Pending'),
  ]
  const sesi = [[1, 0], [1, 0], [1, 1], [2, 1], [4, 0], [4, 0], [4, 1], [5, 2], [6, 0]].map(([hari, i], n): Sesi => {
    const mulai = kini - hari! * 86_400_000 - n * 60_000
    return {
      id: `contoh-${n}`, taskId: daftar[i!]!.id, tugas: daftar[i!]!.nama, proyek: daftar[i!]!.proyek, tanggal: tanggalLokal(mulai),
      mulai: new Date(mulai).toISOString(), selesai: new Date(mulai + 1_500_000).toISOString(), menit: 25,
    }
  })
  return { tugas: daftar, sesi }
}

/** Adapter mode contoh: Sheet kecil di perangkat, tanpa jaringan. */
export function kirimContoh(simpanan: Simpanan, sekarang: () => number): Kirim {
  const jawab = (aksi: Aksi) => {
    const sheet = simpanan.baca('sheet-contoh', SkemaSheetContoh.nullable(), null) ?? isiAwal(sekarang())
    const simpan = () => simpanan.tulis('sheet-contoh', sheet)
    switch (aksi.action) {
      case 'tasks':
        simpan()
        return { tasks: sheet.tugas.filter((t) => t.status !== 'Done') }
      case 'tasks.setStatus': {
        const task = sheet.tugas.find((t) => t.id === aksi.taskId)
        if (!task) throw new GagalKirim('TUGAS_TIDAK_DITEMUKAN')
        task.status = aksi.status
        simpan()
        return { task }
      }
      case 'sessions.add':
        sheet.sesi.push(...aksi.sessions.filter((s) => !sheet.sesi.some((a) => a.id === s.id)))
        simpan()
        return { saved: aksi.sessions.map((s) => s.id) }
      case 'sessions.list':
        return { sessions: sheet.sesi.filter((s) => s.tanggal >= aksi.from && s.tanggal <= aksi.to) }
    }
  }
  return (async (aksi: Aksi) => jawab(aksi)) as Kirim
}
