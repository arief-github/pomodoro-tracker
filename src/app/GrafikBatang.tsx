import { useState } from 'react'
import type { Periode } from '../packages/laporan'
import { tulisTanggal } from '../packages/tanggal'

export function tulisDurasi(menit: number) {
  const jam = Math.floor(menit / 60)
  const sisa = menit % 60
  return [jam && `${jam} jam`, (sisa || !jam) && `${sisa} menit`].filter(Boolean).join(' ')
}

/** Batas atas sumbu yang bulat, dengan dua sampai empat garis bantu. */
function skala(maks: number) {
  const langkah = [15, 30, 60, 120, 240, 480, 960, 1920].find((l) => maks / l <= 4) ?? Math.ceil(maks / 240) * 60
  const garis = Array.from({ length: Math.ceil(maks / langkah) + 1 }, (_, i) => i * langkah)
  return { garis, atas: garis.at(-1)! }
}

export function GrafikBatang({ judul, data, mingguan }: { judul: string; data: Periode[]; mingguan: boolean }) {
  const [sorot, setSorot] = useState<number | null>(null)
  const { garis, atas } = skala(Math.max(...data.map((d) => d.menit), 1))
  const setiap = Math.ceil(data.length / 7)
  const aktif = sorot === null ? null : data[sorot]

  return (
    <figure className="grafik">
      <figcaption>{judul}</figcaption>
      <div className="bidang" onPointerLeave={() => setSorot(null)}>
        {garis.map((g) => (
          <div key={g} className="garis" style={{ bottom: `${(g / atas) * 100}%` }}><span>{g}</span></div>
        ))}
        <ol className="batang">
          {data.map((d, i) => (
            <li
              key={d.mulai} tabIndex={0}
              aria-label={`${mingguan ? 'Minggu mulai ' : ''}${tulisTanggal(d.mulai)}: ${tulisDurasi(d.menit)}, ${d.sesi} sesi`}
              onPointerEnter={() => setSorot(i)} onFocus={() => setSorot(i)} onBlur={() => setSorot(null)}
            >
              <span className="isi" style={{ height: `${(d.menit / atas) * 100}%` }} />
              {i % setiap === 0 && <span className="label">{tulisTanggal(d.mulai, { day: 'numeric', month: 'short' })}</span>}
            </li>
          ))}
        </ol>
        {aktif && (
          <div className="keterangan" aria-hidden="true" style={{ left: `clamp(5rem, calc(2.5rem + (100% - 2.5rem) * ${(sorot! + 0.5) / data.length}), calc(100% - 5rem))` }}>
            <strong>{tulisDurasi(aktif.menit)}</strong>
            <span>{mingguan && 'Minggu '}{tulisTanggal(aktif.mulai, { day: 'numeric', month: 'short' })}, {aktif.sesi} sesi</span>
          </div>
        )}
      </div>
    </figure>
  )
}
