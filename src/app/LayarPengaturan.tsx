import { useState, type FormEvent } from 'react'
import { BATAS_DURASI, bacaDurasi, periksaUrl, type Koneksi, type Pengaturan } from '../packages/pengaturan'
import { DURASI_BAWAAN, type Durasi } from '../packages/timer'
import { kirimHttp } from '../packages/tracker'
import { bunyikanBel, siapkanSuara } from './perangkat'
import { useTampilan, type Ruang } from './ruang'

interface Props {
  pengaturan: Pengaturan
  ubah: (sebagian: Partial<Pengaturan>) => void
  ruang: Ruang
}

export function LayarPengaturan({ pengaturan, ubah, ruang }: Props) {
  const tampilan = useTampilan(ruang.tracker)
  const antrean = ruang.contoh ? 0 : tampilan.antrean
  return (
    <div className="layar-pengaturan">
      <h1>Pengaturan</h1>
      <FormKoneksi koneksi={pengaturan.koneksi} simpan={(koneksi) => ubah({ koneksi })} antrean={antrean} />
      <section>
        <h2>Durasi</h2>
        <p className="petunjuk">Berlaku pada hitungan berikutnya, bukan yang sedang berjalan.</p>
        <div className="kisi">
          {ISIAN.map(({ nama, label }) => (
            <IsianDurasi key={`${nama}-${pengaturan.durasi[nama]}`} nama={nama} label={label} nilai={pengaturan.durasi[nama]}
              simpan={(n) => ubah({ durasi: { ...pengaturan.durasi, [nama]: n } })} />
          ))}
        </div>
        <button onClick={() => ubah({ durasi: DURASI_BAWAAN })}>Kembalikan ke bawaan</button>
      </section>
      <section>
        <h2>Suara</h2>
        <label className="saklar">
          <input type="checkbox" checked={pengaturan.suara} onChange={(e) => ubah({ suara: e.target.checked })} />
          Bunyikan bel saat waktu habis
        </label>
        <button onClick={() => { siapkanSuara(); bunyikanBel() }}>Coba bel</button>
        <p className="petunjuk">Di HP, bel mungkin tidak berbunyi saat layar terkunci. Aplikasi menjaga layar tetap menyala selama timer berjalan.</p>
      </section>
    </div>
  )
}

const ISIAN: { nama: keyof Durasi; label: string }[] = [
  { nama: 'fokus', label: 'Fokus (menit)' },
  { nama: 'istirahat', label: 'Istirahat (menit)' },
  { nama: 'istirahatPanjang', label: 'Istirahat panjang (menit)' },
  { nama: 'sesiPerSiklus', label: 'Sesi sebelum istirahat panjang' },
]

function IsianDurasi({ nama, label, nilai, simpan }: { nama: keyof Durasi; label: string; nilai: number; simpan: (n: number) => void }) {
  const [teks, setTeks] = useState(String(nilai))
  const hasil = bacaDurasi(nama, teks)
  return (
    <label>
      {label}
      <input
        inputMode="numeric" value={teks} aria-invalid={hasil === null}
        onChange={(e) => setTeks(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        onBlur={() => hasil !== null && hasil !== nilai && simpan(hasil)}
      />
      {hasil === null && <span className="galat">Isi angka bulat 1 sampai {BATAS_DURASI[nama]}.</span>}
    </label>
  )
}

function FormKoneksi({ koneksi, simpan, antrean }: { koneksi: Koneksi | null; simpan: (k: Koneksi | null) => void; antrean: number }) {
  const [url, setUrl] = useState(koneksi?.url ?? '')
  const [kunci, setKunci] = useState(koneksi?.kunci ?? '')
  const [kabar, setKabar] = useState<{ gagal: boolean; teks: string } | null>(null)
  const [menguji, setMenguji] = useState(false)

  async function hubungkan(e: FormEvent) {
    e.preventDefault()
    const baru = { url: url.trim(), kunci: kunci.trim() }
    const salah = periksaUrl(baru.url) ?? (baru.kunci ? null : 'Isi kunci akses dari Apps Script.')
    if (salah) return setKabar({ gagal: true, teks: salah })
    setMenguji(true)
    setKabar(null)
    try {
      const { tasks } = await kirimHttp(baru.url, baru.kunci)({ action: 'tasks' })
      simpan(baru)
      setKabar({ gagal: false, teks: `Terhubung. ${tasks.length} tugas terbuka ditemukan.` })
    } catch (err) {
      setKabar({ gagal: true, teks: (err as Error).message })
    } finally {
      setMenguji(false)
    }
  }

  return (
    <section>
      <h2>Koneksi ke Sheet</h2>
      <p className="petunjuk">
        {koneksi ? 'Aplikasi terhubung ke Sheet Anda.' : 'Aplikasi masih memakai tugas contoh. Isi URL dan kunci dari Apps Script untuk memakai tugas Anda.'} Kunci hanya
        disimpan di perangkat ini.
      </p>
      <form onSubmit={hubungkan} noValidate>
        <label>URL Apps Script<input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://script.google.com/macros/s/…/exec" autoComplete="off" /></label>
        <label>Kunci akses<input type="password" value={kunci} onChange={(e) => setKunci(e.target.value)} autoComplete="off" /></label>
        <div className="aksi">
          <button className="utama" disabled={menguji}>{menguji ? 'Menghubungkan…' : 'Tes koneksi dan simpan'}</button>
          {koneksi && <button type="button" onClick={() => { simpan(null); setKabar(null) }}>Putuskan</button>}
        </div>
        {koneksi && antrean > 0 && <p className="petunjuk">{antrean} perubahan belum terkirim. Perubahan itu tetap tersimpan dan dikirim saat terhubung lagi.</p>}
        {kabar && <p className={kabar.gagal ? 'kabar' : 'kabar berhasil'} role="status">{kabar.teks}</p>}
      </form>
    </section>
  )
}
