import { useState, type FormEvent } from 'react'
import { periksaDurasi, periksaKoneksi, type Koneksi, type Pengaturan } from '../packages/pengaturan'
import { DURASI_BAWAAN, type Durasi } from '../packages/timer'
import { kirimHttp } from '../packages/tracker'
import { bunyikanBel, izinNotifikasi, mintaIzinNotifikasi, siapkanSuara, tampilkanNotifikasi, type IzinNotifikasi } from './perangkat'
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
        <button onClick={() => void siapkanSuara().then(bunyikanBel)}>Coba bel</button>
      </section>
      <SetelanNotifikasi aktif={pengaturan.notifikasi} simpan={(notifikasi) => ubah({ notifikasi })} />
      <p className="petunjuk">Bel dan notifikasi hanya muncul selama aplikasi terbuka, termasuk di tab lain. Di HP, keduanya bisa terlambat saat layar terkunci, jadi aplikasi menjaga layar tetap menyala selama timer berjalan.</p>
    </div>
  )
}

const PESAN_IZIN: Partial<Record<IzinNotifikasi, string>> = {
  denied: 'Browser memblokir notifikasi untuk situs ini. Izinkan lewat setelan situs di sebelah alamat, lalu muat ulang.',
  'tidak-didukung': 'Browser ini tidak mendukung notifikasi. Di iPhone, pasang dulu aplikasinya ke layar utama.',
}

function SetelanNotifikasi({ aktif, simpan }: { aktif: boolean; simpan: (aktif: boolean) => void }) {
  const [izin, setIzin] = useState(izinNotifikasi)
  const menyala = aktif && izin === 'granted'

  async function ganti(nyalakan: boolean) {
    if (!nyalakan) return simpan(false)
    const hasil = await mintaIzinNotifikasi()
    setIzin(hasil)
    if (hasil === 'granted') simpan(true)
  }

  return (
    <section>
      <h2>Notifikasi</h2>
      <label className="saklar">
        <input type="checkbox" checked={menyala} disabled={izin === 'tidak-didukung'} onChange={(e) => void ganti(e.target.checked)} />
        Tampilkan notifikasi saat waktu habis
      </label>
      {PESAN_IZIN[izin] && <p className="kabar tenang" role="status">{PESAN_IZIN[izin]}</p>}
      {menyala && (
        <button onClick={() => void tampilkanNotifikasi({ judul: 'Sesi fokus selesai', isi: 'Begini tampilan notifikasinya.' }, { senyap: false })}>Coba notifikasi</button>
      )}
    </section>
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
  const { nilai: baru, galat } = periksaDurasi(nama, teks)
  return (
    <label>
      {label}
      <input
        inputMode="numeric" value={teks} aria-invalid={galat !== null}
        onChange={(e) => setTeks(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        onBlur={() => baru !== null && baru !== nilai && simpan(baru)}
      />
      {galat && <span className="galat">{galat}</span>}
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
    const { nilai: baru, galat } = periksaKoneksi({ url, kunci })
    if (!baru) return setKabar({ gagal: true, teks: galat })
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
