import { useCallback, useRef, useState } from 'react'
import { tanggalLokal, tulisTanggal } from '../packages/tanggal'
import type { Durasi, Fase, Timer } from '../packages/timer'
import type { TampilanTracker, Tugas } from '../packages/tracker'
import { NAMA_FASE, tulisSisa } from './format'
import { siapkanSuara, useDetak } from './perangkat'
import { useTampilan, type Ruang } from './ruang'

export function LayarFokus({ ruang, durasi }: { ruang: Ruang; durasi: Durasi }) {
  const { tracker, timer } = ruang
  const data = useTampilan(tracker)
  const waktu = useTampilan(timer)
  const [pilihan, setPilihan] = useState<string | null>(null)
  const terpilih = data.tugas.find((t) => t.id === pilihan) ?? data.tugas[0] ?? null

  return (
    <div className="layar-fokus">
      <PanelTimer timer={timer} durasi={durasi} terpilih={terpilih} sesiHariIni={data.sesiHariIni} />
      <section className="daftar" aria-labelledby="judul-tugas">
        <header>
          <h1 id="judul-tugas">Tugas</h1>
          <button className="tombol-teks" onClick={() => void tracker.segarkan()} disabled={data.keadaan === 'memuat'}>
            {data.keadaan === 'memuat' ? 'Memuat…' : 'Muat ulang'}
          </button>
        </header>
        <KabarSheet data={data} />
        {data.tugas.length === 0 && data.keadaan === 'siap' && <p className="kosong">Tidak ada tugas terbuka. Tambahkan lewat Google Form atau tab Tasks.</p>}
        <ul>
          {data.tugas.map((t) => (
            <BarisTugas
              key={t.id} tugas={t}
              dipilih={waktu.tugas ? waktu.tugas.id === t.id : terpilih?.id === t.id}
              terkunci={waktu.tugas !== null}
              pilih={() => setPilihan(t.id)}
              done={() => void tracker.tandaiDone(t.id)}
            />
          ))}
        </ul>
        {data.baruSelesai.length > 0 && (
          <>
            <h2>Selesai hari ini</h2>
            <ul className="selesai">
              {data.baruSelesai.map((t) => (
                <li key={t.id}>
                  <span>{t.nama}</span>
                  <button className="tombol-teks" onClick={() => void tracker.urungkan(t.id)} aria-label={`Urungkan ${t.nama}`}>Urungkan</button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  )
}

function KabarSheet({ data }: { data: TampilanTracker }) {
  if (data.keadaan === 'memuat') return null
  const luring = data.keadaan === 'luring'
  const pesan = luring ? 'Sheet belum terjangkau, jadi ini daftar terakhir yang tersimpan.' : data.pesan
  const menunggu = data.antrean > 0 && `${data.antrean} perubahan menunggu dikirim.`
  if (!pesan && !menunggu) return null
  return (
    <p className={luring ? 'kabar tenang' : 'kabar'} role="status">
      {pesan} {menunggu}
    </p>
  )
}

function BarisTugas({ tugas: t, dipilih, terkunci, pilih, done }: { tugas: Tugas; dipilih: boolean; terkunci: boolean; pilih: () => void; done: () => void }) {
  const telat = t.tenggat !== '' && t.tenggat < tanggalLokal(Date.now())
  const rincian = [t.proyek, t.prioritas && `Prioritas ${t.prioritas}`].filter(Boolean).join(' · ')
  return (
    <li className={dipilih ? 'dipilih' : undefined}>
      <button className="centang" onClick={done} aria-label={`Tandai Done: ${t.nama}`} title="Tandai Done">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" /></svg>
      </button>
      <label>
        <input type="radio" name="tugas" checked={dipilih} disabled={terkunci} onChange={pilih} />
        <span className="nama">{t.nama}</span>
        {rincian && <span className="rincian">{rincian}</span>}
      </label>
      {t.tenggat && (
        <span className={telat ? 'tenggat telat' : 'tenggat'}>
          {telat && 'Terlambat, '}
          {tulisTanggal(t.tenggat, { day: 'numeric', month: 'short' })}
        </span>
      )}
    </li>
  )
}

interface PropsPanel {
  timer: Timer
  durasi: Durasi
  terpilih: Tugas | null
  sesiHariIni: number
}

function PanelTimer({ timer, durasi, terpilih, sesiHariIni }: PropsPanel) {
  const waktu = useTampilan(timer)
  const { fase, status } = waktu
  const fokus = fase === 'fokus'
  const perintah = (kerja: () => void) => () => {
    void siapkanSuara()
    kerja()
  }
  const judul = fokus
    ? (waktu.tugas?.nama ?? terpilih?.nama ?? 'Belum ada tugas untuk dikerjakan')
    : status === 'siap' ? 'Fokus selesai, waktunya jeda' : 'Tinggalkan layar sebentar'

  return (
    <section className={fokus ? 'timer' : 'timer rehat'} aria-label="Timer">
      <p className="fase" aria-live="polite">{NAMA_FASE[fase]}{status === 'jeda' && ', dijeda'}</p>
      <AngkaSisa timer={timer} />
      <p className="judul-tugas">{judul}</p>
      <PitaSiklus timer={timer} durasi={durasi} />
      <div className="aksi">
        {status === 'siap' && (
          <button className="utama" disabled={fokus && !terpilih} onClick={perintah(() => timer.mulai(terpilih))}>
            {fokus ? 'Mulai fokus' : 'Mulai istirahat'}
          </button>
        )}
        {status === 'jalan' && <button className="utama" onClick={perintah(timer.jeda)}>Jeda</button>}
        {status === 'jeda' && <button className="utama" onClick={perintah(timer.lanjut)}>Lanjutkan</button>}
        {status !== 'siap' && fokus && <button onClick={perintah(timer.hentikan)}>Hentikan</button>}
        {!fokus && <button onClick={perintah(timer.lewati)}>Lewati</button>}
      </div>
      <p className="hari-ini">{sesiHariIni === 0 ? 'Belum ada sesi hari ini' : `${sesiHariIni} sesi hari ini`}</p>
    </section>
  )
}

/** Angkanya ditulis langsung ke DOM setiap detak, tanpa render React. */
function AngkaSisa({ timer }: { timer: Timer }) {
  const elemen = useRef<HTMLParagraphElement>(null)
  const { status, totalMs } = useTampilan(timer)
  useDetak(
    status === 'jalan',
    useCallback(() => {
      const teks = tulisSisa(timer.sisaMs())
      if (elemen.current && elemen.current.textContent !== teks) elemen.current.textContent = teks
      // status dan totalMs ikut menentukan sisa waktu saat timer tidak berjalan.
    }, [timer, status, totalMs]),
  )
  return <p className="angka" role="timer" ref={elemen} />
}

/** Satu siklus penuh menurut skala waktu: ruas panjang adalah fokus, ruas pendek istirahat. */
function PitaSiklus({ timer, durasi }: { timer: Timer; durasi: Durasi }) {
  const { fase: faseKini, fokusSelesai } = useTampilan(timer)
  const n = durasi.sesiPerSiklus
  const akhir = n * 2 - 1
  const ruas = Array.from({ length: n * 2 }, (_, i): Fase => (i % 2 === 0 ? 'fokus' : i === akhir ? 'istirahatPanjang' : 'istirahat'))
  const posisi = faseKini === 'fokus' ? fokusSelesai * 2 : faseKini === 'istirahat' ? fokusSelesai * 2 - 1 : akhir
  const kini = Math.min(posisi, akhir)
  return (
    <div className="pita-siklus" role="img" aria-label={`${fokusSelesai} dari ${n} fokus selesai di siklus ini`}>
      {ruas.map((fase, i) => (
        <span key={i} className={fase === 'fokus' ? 'ruas' : 'ruas rehat'} style={{ flexGrow: durasi[fase] }}>
          {i < kini && <span className="penuh" />}
          {i === kini && <IsiRuas timer={timer} />}
        </span>
      ))}
    </div>
  )
}

function IsiRuas({ timer }: { timer: Timer }) {
  const elemen = useRef<HTMLSpanElement>(null)
  const { status, totalMs } = useTampilan(timer)
  useDetak(
    status === 'jalan',
    useCallback(() => {
      if (elemen.current) elemen.current.style.width = `${(1 - timer.sisaMs() / totalMs) * 100}%`
    }, [timer, status, totalMs]),
  )
  return <span ref={elemen} />
}
