import { useEffect, useState } from 'react'
import { ringkas, type Laporan } from '../packages/laporan'
import { tambahHari, tanggalLokal, tulisTanggal } from '../packages/tanggal'
import type { Tracker } from '../packages/tracker'
import { GrafikBatang, tulisDurasi } from './GrafikBatang'

const MAKS_HARI = 366
const PRASETEL = [
  { nama: '7 hari', dari: (t: string) => tambahHari(t, -6) },
  { nama: '30 hari', dari: (t: string) => tambahHari(t, -29) },
  { nama: 'Bulan ini', dari: (t: string) => t.slice(0, 8) + '01' },
]

function galatRentang(dari: string, sampai: string) {
  if (!dari || !sampai) return 'Isi kedua tanggal.'
  if (dari > sampai) return 'Tanggal awal harus sebelum tanggal akhir.'
  if (tambahHari(dari, MAKS_HARI) <= sampai) return 'Rentang paling panjang satu tahun.'
  return null
}

export function LayarLaporan({ tracker }: { tracker: Tracker }) {
  const hariIni = tanggalLokal(Date.now())
  const [{ dari, sampai }, setRentang] = useState({ dari: tambahHari(hariIni, -6), sampai: hariIni })
  const [hasil, setHasil] = useState<{ laporan: Laporan; dari: string; sampai: string; terbaru: boolean } | null>(null)
  const galat = galatRentang(dari, sampai)

  useEffect(() => {
    if (galat) return
    let batal = false
    void tracker.riwayat(dari, sampai).then(({ sesi, terbaru }) => {
      if (!batal) setHasil({ laporan: ringkas(sesi, dari, sampai), dari, sampai, terbaru })
    })
    return () => {
      batal = true
    }
  }, [tracker, dari, sampai, galat])

  const memuat = !galat && (hasil?.dari !== dari || hasil.sampai !== sampai)

  return (
    <div className="layar-laporan">
      <div className="saring">
        <div className="prasetel" role="group" aria-label="Rentang cepat">
          {PRASETEL.map((p) => {
            const aktif = p.dari(hariIni) === dari && sampai === hariIni
            return (
              <button key={p.nama} aria-pressed={aktif} onClick={() => setRentang({ dari: p.dari(hariIni), sampai: hariIni })}>{p.nama}</button>
            )
          })}
        </div>
        <label>Dari <input type="date" value={dari} max={sampai} onChange={(e) => setRentang({ dari: e.target.value, sampai })} /></label>
        <label>Sampai <input type="date" value={sampai} min={dari} onChange={(e) => setRentang({ dari, sampai: e.target.value })} /></label>
        <button className="utama cetak" onClick={() => window.print()} disabled={!hasil || memuat || !!galat}>Cetak</button>
      </div>
      {galat && <p className="kabar" role="alert">{galat}</p>}
      {!hasil && !galat && <p className="kosong">Memuat laporan…</p>}
      {hasil && !galat && (
        <article className="laporan" aria-busy={memuat}>
          <header>
            <h1>Laporan fokus</h1>
            <p>{tulisTanggal(hasil.dari)} sampai {tulisTanggal(hasil.sampai)}</p>
          </header>
          {!hasil.terbaru && <p className="kabar">Sheet tidak terjangkau. Laporan ini memakai data yang tersimpan di perangkat dan mungkin belum lengkap.</p>}
          <IsiLaporan laporan={hasil.laporan} />
        </article>
      )}
    </div>
  )
}

function IsiLaporan({ laporan }: { laporan: Laporan }) {
  if (laporan.totalSesi === 0) return <p className="kosong">Belum ada sesi di rentang ini. Selesaikan satu fokus penuh untuk mengisinya.</p>
  const harian = laporan.perHari.length <= 31
  return (
    <>
      <dl className="angka-ringkas">
        <div><dt>Total fokus</dt><dd>{tulisDurasi(laporan.totalMenit)}</dd></div>
        <div><dt>Sesi selesai</dt><dd>{laporan.totalSesi}</dd></div>
        <div><dt>Hari belajar</dt><dd>{laporan.hariAktif} dari {laporan.perHari.length}</dd></div>
      </dl>
      <GrafikBatang judul={harian ? 'Menit fokus per hari' : 'Menit fokus per minggu'} data={harian ? laporan.perHari : laporan.perMinggu} mingguan={!harian} />
      <section>
        <h2>Per tugas</h2>
        <table>
          <thead><tr><th>Tugas</th><th className="kanan">Sesi</th><th className="kanan">Waktu</th></tr></thead>
          <tbody>
            {laporan.perTugas.map((t) => (
              <tr key={t.taskId}>
                <td>{t.tugas}{t.proyek && <small>{t.proyek}</small>}</td>
                <td className="kanan">{t.sesi}</td>
                <td className="kanan">{tulisDurasi(t.menit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {laporan.perMinggu.length > 1 && (
        <section>
          <h2>Per minggu</h2>
          <table>
            <thead><tr><th>Minggu mulai</th><th className="kanan">Sesi</th><th className="kanan">Waktu</th></tr></thead>
            <tbody>
              {laporan.perMinggu.map((m) => (
                <tr key={m.mulai}><td>{tulisTanggal(m.mulai)}</td><td className="kanan">{m.sesi}</td><td className="kanan">{tulisDurasi(m.menit)}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  )
}
