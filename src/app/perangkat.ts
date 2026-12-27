import { useEffect } from 'react'

let audio: AudioContext | null = null

/** Browser hanya mengizinkan suara setelah pengguna menekan sesuatu, jadi panggil ini dari tombol. */
export function siapkanSuara() {
  audio ??= new AudioContext()
  void audio.resume()
}

export function bunyikanBel() {
  if (!audio) return
  const mulai = audio.currentTime
  ;[0, 0.35, 0.7].forEach((jeda, i) => {
    const nada = audio!.createOscillator()
    const volume = audio!.createGain()
    nada.frequency.value = [659, 784, 988][i]!
    volume.gain.setValueAtTime(0.0001, mulai + jeda)
    volume.gain.exponentialRampToValueAtTime(0.35, mulai + jeda + 0.02)
    volume.gain.exponentialRampToValueAtTime(0.0001, mulai + jeda + 0.9)
    nada.connect(volume).connect(audio!.destination)
    nada.start(mulai + jeda)
    nada.stop(mulai + jeda + 1)
  })
}

/** Memanggil `kerja` dua kali per detik selama aktif, dan setiap kali aplikasi kembali terlihat. */
export function useDetak(aktif: boolean, kerja: () => void) {
  useEffect(() => {
    kerja()
    const terlihat = () => document.visibilityState === 'visible' && kerja()
    document.addEventListener('visibilitychange', terlihat)
    const worker = aktif ? new Worker(new URL('./detak.worker.ts', import.meta.url), { type: 'module' }) : null
    if (worker) worker.onmessage = kerja
    return () => {
      document.removeEventListener('visibilitychange', terlihat)
      worker?.terminate()
    }
  }, [aktif, kerja])
}

/** Menjaga layar tetap menyala. Izin dilepas browser saat aplikasi disembunyikan, jadi diminta lagi saat kembali. */
export function useLayarMenyala(aktif: boolean) {
  useEffect(() => {
    if (!aktif || !('wakeLock' in navigator)) return
    let kunci: WakeLockSentinel | null = null
    let batal = false
    const minta = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const baru = await navigator.wakeLock.request('screen')
        if (batal) void baru.release()
        else kunci = baru
      } catch {
        // Ditolak, misalnya karena mode hemat baterai. Timer tetap jalan.
      }
    }
    void minta()
    document.addEventListener('visibilitychange', minta)
    return () => {
      batal = true
      document.removeEventListener('visibilitychange', minta)
      void kunci?.release()
    }
  }, [aktif])
}
