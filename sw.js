/* Kill switch for the removed third-party push service worker
   (gallery site-big-errors-10, 9A, 2027-01-01). The old sw.js
   importScripts()-ed a remote Monetag push script (zone 12519352)
   that controlled the whole origin. That import is deleted and
   must not return. This file stays only so browsers that already
   installed the old worker update to it, clear its caches and
   unregister; it has no fetch/push handler and loads nothing.
   shared/site-shell.js does the same cleanup page-side. Once
   existing visitors have cycled through, this file can be deleted
   too. Monetag Vignette/OnClick on /go are separate page scripts
   (ad-gateway/ad-config.js) and do not use this worker. */
self.addEventListener("install", () => { self.skipWaiting(); });
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    } catch (e) { /* cache clear is best-effort */ }
    await self.registration.unregister();
  })());
});
