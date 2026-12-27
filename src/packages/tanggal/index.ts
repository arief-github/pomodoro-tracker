/** Tanggal kalender selalu berupa teks yyyy-MM-dd, supaya bisa dibandingkan dan tidak bergeser zona waktu. */
export type Tanggal = string

const dua = (n: number) => String(n).padStart(2, '0')

/** Tanggal menurut jam perangkat. */
export function tanggalLokal(waktu: number): Tanggal {
  const d = new Date(waktu)
  return `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`
}

const utc = (t: Tanggal) => new Date(`${t}T00:00:00Z`)

export function tambahHari(t: Tanggal, n: number): Tanggal {
  const d = utc(t)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export const seninMinggu = (t: Tanggal) => tambahHari(t, -((utc(t).getUTCDay() + 6) % 7))

export function tulisTanggal(t: Tanggal, gaya: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  return new Intl.DateTimeFormat('id-ID', { ...gaya, timeZone: 'UTC' }).format(utc(t))
}
