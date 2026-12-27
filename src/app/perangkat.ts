import { useEffect, useLayoutEffect } from 'react'

let audio: AudioContext | null = null

/** Browser hanya mengizinkan suara setelah pengguna menekan sesuatu, jadi panggil ini dari tombol. */
export async function siapkanSuara() {
  await konteksSuara().resume()
}

/** Satu AudioContext untuk bel dan suara latar. */
export const konteksSuara = () => (audio ??= new AudioContext())

/** Mengembalikan false bila browser belum mengizinkan suara. */
export function bunyikanBel(): boolean {
  if (audio?.state !== 'running') return false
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
  return true
}

export type IzinNotifikasi = NotificationPermission | 'tidak-didukung'

export const izinNotifikasi = (): IzinNotifikasi => ('Notification' in window ? Notification.permission : 'tidak-didukung')

/** Panggil dari tombol atau centang, karena browser menolak permintaan izin tanpa tindakan pengguna. */
export const mintaIzinNotifikasi = async (): Promise<IzinNotifikasi> =>
  izinNotifikasi() === 'default' ? Notification.requestPermission() : izinNotifikasi()

export interface IsiNotifikasi {
  judul: string
  isi: string
}

/** Notifikasi baru menggantikan yang lama. Tidak melakukan apa pun bila belum diizinkan. */
export async function tampilkanNotifikasi({ judul, isi }: IsiNotifikasi, { senyap }: { senyap: boolean }) {
  if (izinNotifikasi() !== 'granted') return
  const opsi = { body: isi, tag: 'timer', renotify: true, silent: senyap, icon: `${import.meta.env.BASE_URL}ikon-192.png` }
  try {
    // Chrome di Android hanya menerima notifikasi lewat service worker.
    const pekerja = await navigator.serviceWorker?.getRegistration()
    if (pekerja?.active) return await pekerja.showNotification(judul, opsi)
    const notifikasi = new Notification(judul, opsi)
    notifikasi.onclick = () => {
      window.focus()
      notifikasi.close()
    }
  } catch (err) {
    console.error('Notifikasi tidak bisa ditampilkan', err)
  }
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
