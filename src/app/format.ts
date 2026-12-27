import type { Fase, TampilanTimer } from '../packages/timer'

export const NAMA_FASE: Record<Fase, string> = { fokus: 'Fokus', istirahat: 'Istirahat', istirahatPanjang: 'Istirahat panjang' }

export function tulisSisa(ms: number) {
  const detik = Math.ceil(ms / 1000)
  return `${String(Math.floor(detik / 60)).padStart(2, '0')}:${String(detik % 60).padStart(2, '0')}`
}

/** Isi notifikasi saat sebuah fase habis. `berikutnya` adalah tampilan timer setelah fase itu habis. */
export function kabarFaseHabis(habis: Fase, namaTugas: string | undefined, berikutnya: TampilanTimer) {
  if (habis !== 'fokus') return { judul: `${NAMA_FASE[habis]} selesai`, isi: 'Siap untuk fokus berikutnya?' }
  const jeda = `Waktunya ${NAMA_FASE[berikutnya.fase].toLowerCase()} ${berikutnya.totalMs / 60_000} menit.`
  return { judul: 'Sesi fokus selesai', isi: namaTugas ? `${namaTugas}. ${jeda}` : jeda }
}
