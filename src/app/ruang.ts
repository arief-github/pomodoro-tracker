import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react'
import type { Pengaturan } from '../packages/pengaturan'
import { simpananBrowser } from '../packages/simpanan'
import { buatTimer, type Timer } from '../packages/timer'
import { buatTracker, kirimContoh, kirimHttp, type Tracker } from '../packages/tracker'
import { kabarFaseHabis, NAMA_FASE, tulisSisa } from './format'
import { bunyikanBel, tampilkanNotifikasi, useDetak, useLayarMenyala } from './perangkat'
import { useSuaraLatar } from './suaraLatar'

/** Lewat dari ini, waktu habis sudah basi: pengguna baru membuka aplikasi lagi dan melihatnya sendiri di layar. */
const BATAS_KABAR_MS = 60_000

export interface Ruang {
  contoh: boolean
  tracker: Tracker
  timer: Timer
}

/** Berlangganan tracker atau timer. Hanya merender ulang saat tampilannya benar-benar berubah. */
export function useTampilan<T>(sumber: { lihat(): T; langgan(beritahu: () => void): () => void }): T {
  return useSyncExternalStore(sumber.langgan, sumber.lihat)
}

/**
 * Menyambungkan timer dan tracker. Mode contoh dan Sheet memakai simpanan terpisah,
 * jadi sesi contoh tidak pernah terkirim ke Sheet.
 */
export function useRuang({ koneksi, durasi }: Pengaturan): Ruang {
  const url = koneksi?.url
  const kunci = koneksi?.kunci

  const { tracker, simpanan } = useMemo(() => {
    const simpanan = simpananBrowser(url ? 'sheet' : 'contoh')
    const kirim = url && kunci ? kirimHttp(url, kunci) : kirimContoh(simpanan, Date.now)
    return { simpanan, tracker: buatTracker({ kirim, simpanan, sekarang: Date.now }) }
  }, [url, kunci])

  const timer = useMemo(
    () => buatTimer({ simpanan, sekarang: Date.now, durasi: () => durasi, saatFokusSelesai: (f) => void tracker.catatSesi(f) }),
    [simpanan, tracker, durasi],
  )

  useEffect(() => {
    const segarkan = () => void tracker.segarkan()
    const terlihat = () => document.visibilityState === 'visible' && segarkan()
    segarkan()
    window.addEventListener('online', segarkan)
    document.addEventListener('visibilitychange', terlihat)
    return () => {
      window.removeEventListener('online', segarkan)
      document.removeEventListener('visibilitychange', terlihat)
    }
  }, [tracker])

  return useMemo(() => ({ contoh: !url, tracker, timer }), [url, tracker, timer])
}

/**
 * Menjalankan timer: memeriksa waktu habis, bel, notifikasi, suara latar, judul tab, dan layar tetap menyala.
 * Tidak menggambar apa pun dan dipasang di luar layar, jadi detaknya tidak merender layar mana pun.
 */
export function PenggerakTimer({ timer, pengaturan }: { timer: Timer; pengaturan: Pengaturan }) {
  const { suara, notifikasi, suaraLatar, volumeLatar } = pengaturan
  const { fase, status, tugas } = useTampilan(timer)
  const jalan = status === 'jalan'
  const detak = useCallback(() => {
    const habis = timer.periksa()
    if (habis && habis.terlambatMs < BATAS_KABAR_MS) {
      const berbunyi = suara && bunyikanBel()
      if (notifikasi) void tampilkanNotifikasi(kabarFaseHabis(habis.fase, tugas?.nama, timer.lihat()), { senyap: berbunyi })
    }
    const judul = status === 'siap' ? 'Pomodoro Tracker' : `${tulisSisa(timer.sisaMs())} ${NAMA_FASE[fase]}`
    if (document.title !== judul) document.title = judul
  }, [timer, suara, notifikasi, tugas, fase, status])
  useDetak(jalan, detak)
  useLayarMenyala(jalan)
  useSuaraLatar(jalan && fase === 'fokus', suaraLatar, volumeLatar)
  return null
}
