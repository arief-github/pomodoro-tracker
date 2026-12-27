import { GagalKirim, type Kirim } from './kontrak'

/** Adapter produksi. Bentuk permintaannya terikat batasan CORS Apps Script, lihat docs/adr/0003. */
export function kirimHttp(url: string, kunci: string): Kirim {
  return async (aksi) => {
    let teks: string
    try {
      const jawab = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ key: kunci, ...aksi }),
        signal: AbortSignal.timeout(60_000),
      })
      teks = await jawab.text()
    } catch {
      throw new GagalKirim('TIDAK_TERHUBUNG')
    }
    let isi
    try {
      isi = JSON.parse(teks)
    } catch {
      throw new GagalKirim('JAWABAN_ASING')
    }
    if (isi?.ok !== true) throw new GagalKirim(isi?.error ?? 'JAWABAN_ASING')
    return isi
  }
}
