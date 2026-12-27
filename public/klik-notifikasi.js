// Dimuat oleh service worker. Mengeklik notifikasi membuka kembali aplikasi yang sudah berjalan.
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((jendela) => {
      const aplikasi = jendela.find((j) => j.url.startsWith(self.registration.scope))
      return aplikasi ? aplikasi.focus() : self.clients.openWindow(self.registration.scope)
    }),
  )
})
