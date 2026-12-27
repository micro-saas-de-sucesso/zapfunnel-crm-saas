// Aplicativo instalado: só guarda a página de "sem internet" e os ícones.
// Conversas e contatos nunca ficam guardados aqui: são sempre lidos do servidor.
const CAIXA = "zf-1", FIXOS = ["/sem-internet.html", "/icon.svg", "/icon-192.png"]
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CAIXA).then((c) => c.addAll(FIXOS)).then(() => self.skipWaiting())) })
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CAIXA).map((k) => caches.delete(k)))).then(() => self.clients.claim())) })
self.addEventListener("fetch", (e) => {
  if (e.request.mode === "navigate") e.respondWith(fetch(e.request).catch(() => caches.match("/sem-internet.html")))
})
self.addEventListener("notificationclick", (e) => {
  e.notification.close()
  const para = new URL(e.notification.data?.url || "/inbox", self.location.origin).href
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((js) => { const j = js[0]; return j ? j.focus().then(() => j.navigate(para)).catch(() => self.clients.openWindow(para)) : self.clients.openWindow(para) }))
})
