// App fermée jusqu'à la fin du bêta (12 décembre 2026) : ce service worker vide les anciens caches, se retire
// et recharge les pages ouvertes, pour que tous les téléphones voient la page « La Donne arrive bientôt ».
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((k) => Promise.all(k.map((x) => caches.delete(x))))
    .then(() => self.registration.unregister())
    .then(() => self.clients.matchAll({ type: "window" }))
    .then((cs) => cs.forEach((c) => c.navigate(c.url))));
});
