import { z } from 'zod'
import type { Simpanan } from '../simpanan'
import { tanggalLokal, type Tanggal } from '../tanggal'
import { GagalKirim, SkemaPerubahan, SkemaSesi, SkemaTugas, type Kirim, type Perubahan, type Sesi, type Tugas } from './lib/kontrak'

export { GagalKirim, type Kirim, type Sesi, type Tugas }
export { kirimHttp } from './lib/kirim-http'
export { kirimContoh } from './lib/kirim-contoh'

export interface TampilanTracker {
  /** Tugas yang belum Done, tenggat terdekat di atas. */
  tugas: Tugas[]
  /** Tugas yang ditandai Done dari aplikasi hari ini, dengan status semulanya. Masih bisa diurungkan. */
  baruSelesai: Tugas[]
  sesiHariIni: number
  /** Banyaknya perubahan yang belum diterima Sheet. */
  antrean: number
  /** "ditolak": Sheet terhubung tetapi menolak, dan perlu tindakan pengguna. */
  keadaan: 'siap' | 'memuat' | 'luring' | 'ditolak'
  pesan: string | null
}

export interface Tracker {
  lihat(): TampilanTracker
  langgan(beritahu: () => void): () => void
  /** Mengirim antrean, lalu memuat keadaan terbaru dari Sheet. Tidak pernah melempar; hasilnya ada di lihat(). */
  segarkan(): Promise<void>
  tandaiDone(id: string): Promise<void>
  urungkan(id: string): Promise<void>
  catatSesi(fokus: { id: string; tugas: Pick<Tugas, 'id' | 'nama' | 'proyek'>; mulai: number; selesai: number; menit: number }): Promise<void>
  /** Sesi dalam rentang tanggal. Bila Sheet tidak terjangkau, memakai data perangkat dan terbaru = false. */
  riwayat(dari: Tanggal, sampai: Tanggal): Promise<{ sesi: Sesi[]; terbaru: boolean }>
}

interface Bahan {
  kirim: Kirim
  simpanan: Simpanan
  sekarang: () => number
}

/** Setiap bagian punya bawaan sendiri, supaya satu bagian yang rusak tidak ikut membuang antrean. */
const SkemaData = z.object({
  tugas: z.array(SkemaTugas).catch([]),
  baruSelesai: z.array(z.object({ tugas: SkemaTugas, tanggal: z.iso.date() })).catch([]),
  sesi: z.array(SkemaSesi).catch([]),
  antrean: z.array(SkemaPerubahan.and(z.object({ nomor: z.string() }))).catch([]),
})
type Data = z.infer<typeof SkemaData>
type Antre = Data['antrean'][number]

const KOSONG: Data = { tugas: [], baruSelesai: [], sesi: [], antrean: [] }
const BATAS_SESI_LOKAL = 1000
/** Penolakan yang tidak akan berubah bila dikirim ulang, jadi perubahannya dikeluarkan dari antrean. */
const TOLAK_TETAP = ['TUGAS_TIDAK_DITEMUKAN', 'TUGAS_GANDA', 'DATA_TIDAK_VALID']
const URUTAN = ['High', 'Medium', 'Low']

const nilaiPrioritas = (t: Tugas) => (URUTAN.indexOf(t.prioritas) + 1 || 9)
const urutkan = (daftar: Tugas[]) =>
  daftar.toSorted((a, b) => (a.tenggat || '9999').localeCompare(b.tenggat || '9999') || nilaiPrioritas(a) - nilaiPrioritas(b))

/**
 * Cermin Sheet di perangkat. Perubahan langsung terlihat, masuk antrean, lalu dikirim berurutan.
 * Data dari Sheet baru dipakai setelah antrean kosong, supaya tidak menimpa perubahan yang belum terkirim.
 */
export function buatTracker({ kirim, simpanan, sekarang }: Bahan): Tracker {
  const baca = () => simpanan.baca('tracker', SkemaData, KOSONG)
  const pendengar = new Set<() => void>()
  let keadaan: TampilanTracker['keadaan'] = 'siap'
  let pesan: string | null = null
  let tampilan = susunTampilan()

  function susunTampilan(): TampilanTracker {
    const data = baca()
    const hariIni = tanggalLokal(sekarang())
    return {
      tugas: urutkan(data.tugas),
      baruSelesai: data.baruSelesai.filter((b) => b.tanggal === hariIni).map((b) => b.tugas),
      sesiHariIni: data.sesi.filter((s) => s.tanggal === hariIni).length,
      antrean: data.antrean.length,
      keadaan,
      pesan,
    }
  }

  function kabari() {
    tampilan = susunTampilan()
    pendengar.forEach((f) => f())
  }

  /** Selalu mulai dari isi simpanan terbaru, karena tab lain bisa ikut mengubahnya. */
  function ubah(kerja: (data: Data) => Partial<Data>) {
    const data = baca()
    simpanan.tulis('tracker', { ...data, ...kerja(data) })
    kabari()
  }

  function gantiSesi(dari: Tanggal, sampai: Tanggal, dariSheet: Sesi[], belumTentuTerkirim: Sesi[]) {
    ubah((d) => {
      const gabung = new Map<string, Sesi>()
      const diLuar = d.sesi.filter((s) => s.tanggal < dari || s.tanggal > sampai)
      for (const s of [...diLuar, ...dariSheet, ...belumTentuTerkirim, ...sesiAntre(d)]) gabung.set(s.id, s)
      return { sesi: [...gabung.values()].sort((a, b) => a.mulai.localeCompare(b.mulai)).slice(-BATAS_SESI_LOKAL) }
    })
  }

  const sesiAntre = (d: Data) => d.antrean.flatMap((p) => (p.action === 'sessions.add' ? p.sessions : []))

  async function ambilSesi(dari: Tanggal, sampai: Tanggal) {
    const antre = sesiAntre(baca())
    const { sessions } = await kirim({ action: 'sessions.list', from: dari, to: sampai })
    gantiSesi(dari, sampai, sessions, antre)
  }

  async function kirimTerdepan({ nomor, ...aksi }: Antre) {
    const selesai = (d: Data) => ({ antrean: d.antrean.filter((p) => p.nomor !== nomor) })
    try {
      await kirim(aksi as Perubahan)
      ubah(selesai)
    } catch (err) {
      if (!(err instanceof GagalKirim) || !TOLAK_TETAP.includes(err.kode)) throw err
      pesan = err.message
      perluMuat = true
      ubah(selesai)
    }
  }

  let berjalan: Promise<void> | null = null
  let perluMuat = false

  async function putaran() {
    keadaan = 'memuat'
    kabari()
    try {
      for (;;) {
        const terdepan = baca().antrean[0]
        if (terdepan) {
          await kirimTerdepan(terdepan)
          continue
        }
        if (!perluMuat) break
        const hariIni = tanggalLokal(sekarang())
        const [{ tasks }] = await Promise.all([kirim({ action: 'tasks' }), ambilSesi(hariIni, hariIni)])
        if (baca().antrean.length) continue
        perluMuat = false
        const terbuka = new Set(tasks.map((t) => t.id))
        ubah((d) => ({ tugas: tasks, baruSelesai: d.baruSelesai.filter((b) => b.tanggal === hariIni && !terbuka.has(b.tugas.id)) }))
      }
      keadaan = 'siap'
    } catch (err) {
      const gagal = err instanceof GagalKirim ? err : new GagalKirim('KESALAHAN_SERVER')
      if (!(err instanceof GagalKirim)) console.error(err)
      keadaan = gagal.kode === 'TIDAK_TERHUBUNG' ? 'luring' : 'ditolak'
      pesan = gagal.message
      perluMuat = false
    }
    berjalan = null
    kabari()
  }

  const sinkron = () => (berjalan ??= putaran())

  function antrekan(aksi: Perubahan, kerja: (data: Data) => Partial<Data>) {
    pesan = null
    ubah((d) => ({ ...kerja(d), antrean: [...d.antrean, { ...aksi, nomor: crypto.randomUUID() }] }))
    return sinkron()
  }

  return {
    lihat: () => tampilan,

    langgan(beritahu) {
      pendengar.add(beritahu)
      const lepas = simpanan.langgan(kabari)
      return () => {
        pendengar.delete(beritahu)
        lepas()
      }
    },

    segarkan() {
      pesan = null
      perluMuat = true
      return sinkron()
    },

    async tandaiDone(id) {
      const tugas = baca().tugas.find((t) => t.id === id)
      if (!tugas) return
      await antrekan({ action: 'tasks.setStatus', taskId: id, status: 'Done' }, (d) => ({
        tugas: d.tugas.filter((t) => t.id !== id),
        baruSelesai: [...d.baruSelesai.filter((b) => b.tugas.id !== id), { tugas, tanggal: tanggalLokal(sekarang()) }],
      }))
    },

    async urungkan(id) {
      const tugas = baca().baruSelesai.find((b) => b.tugas.id === id)?.tugas
      if (!tugas) return
      await antrekan({ action: 'tasks.setStatus', taskId: id, status: tugas.status }, (d) => ({
        tugas: [...d.tugas, tugas],
        baruSelesai: d.baruSelesai.filter((b) => b.tugas.id !== id),
      }))
    },

    async catatSesi({ id, tugas, mulai, selesai, menit }) {
      const sesi: Sesi = {
        id, taskId: tugas.id, tugas: tugas.nama, proyek: tugas.proyek, tanggal: tanggalLokal(mulai),
        mulai: new Date(mulai).toISOString(), selesai: new Date(selesai).toISOString(), menit,
      }
      await antrekan({ action: 'sessions.add', sessions: [sesi] }, (d) => ({ sesi: [...d.sesi, sesi] }))
    },

    async riwayat(dari, sampai) {
      let terbaru = true
      try {
        await ambilSesi(dari, sampai)
      } catch {
        terbaru = false
      }
      return { sesi: baca().sesi.filter((s) => s.tanggal >= dari && s.tanggal <= sampai), terbaru }
    },
  }
}
