import { useEffect, useLayoutEffect } from 'react'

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

const pendengarDetak = new Set<() => void>()
let worker: Worker | null = null

function dengarDetak(kerja: () => void) {
  pendengarDetak.add(kerja)
  if (!worker) {
    worker = new Worker(new URL('./detak.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = () => pendengarDetak.forEach((f) => f())
  }
  return () => {
    pendengarDetak.delete(kerja)
    if (pendengarDetak.size) return
    worker?.terminate()
    worker = null
  }
}

/**
 * Memanggil `kerja` sekarang, dua kali per detik selama aktif, dan setiap kali aplikasi kembali terlihat.
 * `kerja` sebaiknya menulis langsung ke DOM. Mengubah state React di sini membuat layar dirender setiap detak.
 */
export function useDetak(aktif: boolean, kerja: () => void) {
  useLayoutEffect(() => {
    kerja()
    const terlihat = () => document.visibilityState === 'visible' && kerja()
    document.addEventListener('visibilitychange', terlihat)
    const berhenti = aktif ? dengarDetak(kerja) : null
    return () => {
      document.removeEventListener('visibilitychange', terlihat)
      berhenti?.()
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
