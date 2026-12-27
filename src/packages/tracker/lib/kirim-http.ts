import { GagalKirim, uraikanJawaban, type Kirim } from './kontrak'

/** Adapter produksi. Bentuk permintaannya terikat batasan CORS Apps Script, lihat docs/adr/0003. */
export function kirimHttp(url: string, kunci: string, ambil: typeof fetch = (...a) => fetch(...a)): Kirim {
  return async (aksi) => {
    let teks: string
    try {
      const jawab = await ambil(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ key: kunci, ...aksi }),
        signal: AbortSignal.timeout(60_000),
      })
      teks = await jawab.text()
    } catch {
      throw new GagalKirim('TIDAK_TERHUBUNG')
    }
    return uraikanJawaban(aksi, teks)
  }
}
