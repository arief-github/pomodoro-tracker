/** Penyimpanan JSON di perangkat. Data rusak atau penyimpanan yang ditolak browser dianggap kosong. */
export interface Simpanan {
  baca<T>(nama: string, bawaan: T): T
  tulis(nama: string, nilai: unknown): void
  /** Dipanggil saat tab lain mengubah data di ruang ini. Mengembalikan fungsi untuk berhenti. */
  langgan(beritahu: () => void): () => void
}

const AWALAN = 'pomodoro-tracker:'

export function simpananBrowser(ruang: string): Simpanan {
  const awalan = `${AWALAN}${ruang}:`
  return {
    baca(nama, bawaan) {
      try {
        const teks = localStorage.getItem(awalan + nama)
        return teks === null ? bawaan : JSON.parse(teks)
      } catch {
        return bawaan
      }
    },
    tulis(nama, nilai) {
      try {
        localStorage.setItem(awalan + nama, JSON.stringify(nilai))
      } catch (err) {
        console.error('Data tidak bisa disimpan di perangkat', err)
      }
    },
    langgan(beritahu) {
      const dengar = (e: StorageEvent) => {
        if (e.key === null || e.key.startsWith(awalan)) beritahu()
      }
      window.addEventListener('storage', dengar)
      return () => window.removeEventListener('storage', dengar)
    },
  }
}

export function simpananMemori(): Simpanan {
  const isi = new Map<string, string>()
  return {
    baca: (nama, bawaan) => (isi.has(nama) ? JSON.parse(isi.get(nama)!) : bawaan),
    tulis: (nama, nilai) => void isi.set(nama, JSON.stringify(nilai)),
    langgan: () => () => {},
  }
}
