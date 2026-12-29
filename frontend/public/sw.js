/* openGym service worker — runtime caching (works with Vite's hashed asset names).
   Media (img/gif) cache-first; everything else network-first with offline fallback. */
const CACHE = 'opengym-rt-v1'
// Files to store at install time so the app opens offline from the very first launch.
// Empty in normal builds; the standalone build fills it in (scripts/precache.mjs).
const PRECACHE = []
// Exercise media in the standalone/mobile builds comes from this CDN — cache what was viewed.
const CDN = 'https://cdn.jsdelivr.net/'
// How long a page load waits for the network before falling back to the stored copy.
const NET_TIMEOUT_MS = 3500

self.addEventListener('install', e => {
  self.skipWaiting()
  if (PRECACHE.length) e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE)).catch(() => {}))
})
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
  ).then(() => self.clients.claim()))
})
self.addEventListener('push', e => {
  const data = e.data ? e.data.json() : {}
  e.waitUntil(self.registration.showNotification(data.title || 'openGym', {
    body: data.body || '',
    icon: 'icon-512.png',
    badge: 'icon-180.png',
    tag: data.tag || 'opengym',
    renotify: true
  }))
})
self.addEventListener('notificationclick', e => {
  e.notification.close()
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(clients => {
    const c = clients.find(c => 'focus' in c)
    return c ? c.focus() : self.clients.openWindow('./')
  }))
})

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return
  const url = new URL(e.request.url)

  if (url.href.startsWith(CDN)) {             // exercise images/GIFs: cache-first
    e.respondWith(caches.open(CACHE).then(c => c.match(e.request).then(hit =>
      hit || fetch(e.request).then(res => { if (res.ok || res.type === 'opaque') c.put(e.request, res.clone()); return res })
    )))
    return
  }
  if (url.origin !== location.origin) return
  if (url.pathname.startsWith('/api/')) return    // never cache auth/data

  const isMedia = url.pathname.includes('/img/') || url.pathname.includes('/gif/')
  if (isMedia) {
    e.respondWith(caches.open(CACHE).then(c => c.match(e.request).then(hit =>
      hit || fetch(e.request).then(res => { if (res.ok) c.put(e.request, res.clone()); return res })
    )))
  } else {
    // Network-first, but don't hang on a dead or very slow connection: after a few seconds
    // use the stored copy if there is one (the fresh response still updates the cache).
    const net = fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)) }
      return res
    })
    e.respondWith((async () => {
      const timeout = new Promise(r => setTimeout(r, NET_TIMEOUT_MS, null))
      const first = await Promise.race([net.catch(() => null), timeout])
      if (first) return first
      const hit = await caches.match(e.request, { ignoreSearch: true })
        || (e.request.mode === 'navigate' ? await caches.match('./') || await caches.match('index.html') : null)
      return hit || net
    })())
  }
})
