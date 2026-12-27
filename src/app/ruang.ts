import { useCallback, useEffect, useMemo, useReducer, useSyncExternalStore } from 'react'
import type { Pengaturan } from '../packages/pengaturan'
import { simpananBrowser } from '../packages/simpanan'
import { buatTimer, type TampilanTimer, type Timer } from '../packages/timer'
import { buatTracker, kirimContoh, kirimHttp, type TampilanTracker, type Tracker } from '../packages/tracker'
import { bunyikanBel, useDetak, useLayarMenyala } from './perangkat'

export interface Ruang {
  contoh: boolean
  tracker: Tracker
  timer: Timer
  tampilanTracker: TampilanTracker
  tampilanTimer: TampilanTimer
  /** Jalankan setelah memanggil perintah timer, supaya layar ikut berubah. */
  gambarUlang: () => void
}

/**
 * Menyambungkan timer, tracker, dan React. Mode contoh dan Sheet memakai simpanan terpisah,
 * jadi sesi contoh tidak pernah terkirim ke Sheet.
 */
export function useRuang({ koneksi, durasi, suara }: Pengaturan): Ruang {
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

  const [, gambarUlang] = useReducer((n: number) => n + 1, 0)
  useEffect(() => simpanan.langgan(gambarUlang), [simpanan])
  const tampilanTracker = useSyncExternalStore(tracker.langgan, tracker.lihat)
  const tampilanTimer = timer.lihat()
  const jalan = tampilanTimer.status === 'jalan'

  const detak = useCallback(() => {
    if (timer.periksa() && suara) bunyikanBel()
    gambarUlang()
  }, [timer, suara])
  useDetak(jalan, detak)
  useLayarMenyala(jalan)

  return { contoh: !url, tracker, timer, tampilanTracker, tampilanTimer, gambarUlang }
}
