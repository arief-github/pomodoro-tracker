# Sumber suara latar

Repo ini publik, jadi hanya pakai rekaman CC0, domain publik, atau CC BY. Rekaman CC BY wajib disebut juga di Pengaturan.

| Berkas | Rekaman asli | Perekam | Lisensi |
|---|---|---|---|
| `hujan.mp3` | [rain ambience](https://freesound.org/people/alex36917/sounds/524605/) | alex36917 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `sungai.mp3` | [stream2](https://freesound.org/people/gluckose/sounds/333987/) | gluckose | CC0 |
| `kafe.mp3` | [Restaurant Ambiance](https://soundbible.com/1664-Restaurant-Ambiance.html) | stephan | Domain publik |
| `hutan.mp3` | [Wood Thrush in Morning, Shawnee Forest](https://freesound.org/people/kvgarlic/sounds/156826/) | kvgarlic | CC0 |

Semuanya diambil dari salinan di aplikasi [Blanket](https://github.com/rafaelmardojai/blanket/blob/master/SOUNDS_LICENSING.md), lalu dipotong, dikurangi nada rendahnya, disamakan kerasnya (-23 LUFS), dan disambung ujungnya.

## Menambah suara

Pengulangan tanpa jeda bergantung pada bentuk berkasnya: 0,5 detik terakhir putaran ditaruh lagi di depan, dan 0,5 detik pertama ditaruh lagi di belakang. Pemutar mengulang bagian di antaranya, sehingga jeda bawaan MP3 tidak terdengar. Panjang putarannya ditulis di `src/app/suaraLatar.ts`.
