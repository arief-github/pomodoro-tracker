import { useEffect, useMemo, useState } from 'react'
import { muatPengaturan, simpanPengaturan, type Pengaturan } from '../packages/pengaturan'
import { simpananBrowser } from '../packages/simpanan'
import { LayarFokus, NAMA_FASE, tulisSisa } from './LayarFokus'
import { LayarLaporan } from './LayarLaporan'
import { LayarPengaturan } from './LayarPengaturan'
import { useRuang } from './ruang'

const LAYAR = { fokus: 'Fokus', laporan: 'Laporan', pengaturan: 'Pengaturan' }
type NamaLayar = keyof typeof LAYAR

function useLayar(): NamaLayar {
  const baca = () => {
    const nama = location.hash.slice(1)
    return nama in LAYAR ? (nama as NamaLayar) : 'fokus'
  }
  const [layar, setLayar] = useState(baca)
  useEffect(() => {
    const ganti = () => setLayar(baca())
    window.addEventListener('hashchange', ganti)
    return () => window.removeEventListener('hashchange', ganti)
  }, [])
  return layar
}

export function App() {
  const layar = useLayar()
  const simpanan = useMemo(() => simpananBrowser('umum'), [])
  const [pengaturan, setPengaturan] = useState(() => muatPengaturan(simpanan))
  const ruang = useRuang(pengaturan)
  const { fase, status, sisaMs } = ruang.tampilanTimer
  const judul = status === 'siap' ? 'Pomodoro Tracker' : `${tulisSisa(sisaMs)} ${NAMA_FASE[fase]}`

  useEffect(() => {
    document.title = judul
  }, [judul])

  const ubahPengaturan = (sebagian: Partial<Pengaturan>) => {
    const baru = { ...pengaturan, ...sebagian }
    simpanPengaturan(simpanan, baru)
    setPengaturan(baru)
  }

  return (
    <div className="kerangka">
      <nav className="navigasi" aria-label="Layar">
        {Object.entries(LAYAR).map(([id, nama]) => (
          <a key={id} href={`#${id}`} aria-current={id === layar ? 'page' : undefined}>
            {nama}
          </a>
        ))}
      </nav>
      {ruang.contoh && layar !== 'pengaturan' && (
        <p className="pita-info">
          Mode contoh: tugas di sini bukan milik Anda. <a href="#pengaturan">Hubungkan ke Sheet</a>
        </p>
      )}
      <main>
        {layar === 'fokus' && <LayarFokus ruang={ruang} durasi={pengaturan.durasi} />}
        {layar === 'laporan' && <LayarLaporan tracker={ruang.tracker} />}
        {layar === 'pengaturan' && <LayarPengaturan pengaturan={pengaturan} ubah={ubahPengaturan} antrean={ruang.contoh ? 0 : ruang.tampilanTracker.antrean} />}
      </main>
    </div>
  )
}
