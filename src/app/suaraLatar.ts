import { useEffect, useRef } from 'react'
import type { SuaraLatar } from '../packages/pengaturan'
import { konteksSuara } from './perangkat'
import hujan from './suara/hujan.mp3'
import hutan from './suara/hutan.mp3'
import kafe from './suara/kafe.mp3'
import sungai from './suara/sungai.mp3'

export const NAMA_SUARA: Record<SuaraLatar, string> = { hujan: 'Hujan', sungai: 'Aliran sungai', kafe: 'Kafe', hutan: 'Hutan' }

/** Panjang satu putaran dalam detik. Lihat suara/LISENSI.md untuk bentuk berkasnya. */
const BERKAS: Record<SuaraLatar, { url: string; putaran: number }> = {
  hujan: { url: hujan, putaran: 30 },
  sungai: { url: sungai, putaran: 45 },
  kafe: { url: kafe, putaran: 14 },
  hutan: { url: hutan, putaran: 60 },
}
const AWAL_PUTARAN = 0.25

// Hanya suara terakhir yang disimpan, karena satu menit suara memakai sekitar 20 MB memori.
let termuat: { suara: SuaraLatar; isi: Promise<AudioBuffer> } | null = null

/** Mengunduh suara bila belum ada. Service worker menyimpannya, jadi berikutnya bisa dipakai tanpa internet. */
export function muatSuaraLatar(suara: SuaraLatar): Promise<AudioBuffer> {
  if (termuat?.suara === suara) return termuat.isi
  const isi = (async () => {
    const jawaban = await fetch(BERKAS[suara].url)
    if (!jawaban.ok) throw new Error(`Suara ${suara} gagal diunduh: ${jawaban.status}`)
    return konteksSuara().decodeAudioData(await jawaban.arrayBuffer())
  })()
  const ini = { suara, isi }
  termuat = ini
  isi.catch(() => {
    if (termuat === ini) termuat = null
  })
  return isi
}

/** Mengulang suara tanpa jeda sampai dihentikan. Volume 0 sampai 100. */
function putar(suara: SuaraLatar, volume: number) {
  const audio = konteksSuara()
  const penguat = audio.createGain()
  penguat.gain.value = 0
  penguat.connect(audio.destination)
  const aturVolume = (v: number) => penguat.gain.setTargetAtTime(v / 100, audio.currentTime, 0.3)
  let sumber: AudioBufferSourceNode | null = null
  let berhenti = false

  muatSuaraLatar(suara).then(
    (isi) => {
      if (berhenti) return
      sumber = audio.createBufferSource()
      sumber.buffer = isi
      sumber.loop = true
      sumber.loopStart = AWAL_PUTARAN
      sumber.loopEnd = AWAL_PUTARAN + BERKAS[suara].putaran
      sumber.connect(penguat)
      sumber.start(0, AWAL_PUTARAN)
    },
    (err) => console.error('Suara latar tidak bisa diputar', err),
  )
  aturVolume(volume)

  return {
    aturVolume,
    hentikan() {
      berhenti = true
      aturVolume(0)
      sumber?.stop(audio.currentTime + 1.5)
    },
  }
}

/** Memutar suara latar selama aktif. Mengubah volume tidak mengulang suaranya dari awal. */
export function useSuaraLatar(aktif: boolean, suara: SuaraLatar | null, volume: number) {
  const pemutar = useRef<ReturnType<typeof putar> | null>(null)
  const volumeKini = useRef(volume)

  useEffect(() => {
    volumeKini.current = volume
    pemutar.current?.aturVolume(volume)
  }, [volume])

  useEffect(() => {
    if (!aktif || !suara) return
    const ini = putar(suara, volumeKini.current)
    pemutar.current = ini
    // Setelah halaman dimuat ulang, browser menahan suara sampai pengguna menekan sesuatu.
    const bangunkan = () => void konteksSuara().resume()
    document.addEventListener('pointerup', bangunkan)
    document.addEventListener('keydown', bangunkan)
    document.addEventListener('visibilitychange', bangunkan)
    return () => {
      document.removeEventListener('pointerup', bangunkan)
      document.removeEventListener('keydown', bangunkan)
      document.removeEventListener('visibilitychange', bangunkan)
      ini.hentikan()
      pemutar.current = null
    }
  }, [aktif, suara])
}
