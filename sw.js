// Retires the former offline/local-data worker. The shared Supabase service is the
// single source of truth, so this worker deliberately caches and intercepts nothing.
self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil((async () => {
  await Promise.all((await caches.keys()).filter(key => key.startsWith("ppfm:")).map(key => caches.delete(key)));
  await self.clients.claim();
  await self.registration.unregister();
})()));
