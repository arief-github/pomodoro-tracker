// Pewaktu di worker tidak ikut diperlambat browser saat tab di latar belakang.
setInterval(() => postMessage(null), 500)
