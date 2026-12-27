import type { Fase } from '../packages/timer'

export const NAMA_FASE: Record<Fase, string> = { fokus: 'Fokus', istirahat: 'Istirahat', istirahatPanjang: 'Istirahat panjang' }

export function tulisSisa(ms: number) {
  const detik = Math.ceil(ms / 1000)
  return `${String(Math.floor(detik / 60)).padStart(2, '0')}:${String(detik % 60).padStart(2, '0')}`
}
