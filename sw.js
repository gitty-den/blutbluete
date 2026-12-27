// Erst Netz, dann Speicher: Updates kommen sofort an, ohne Netz startet das Spiel trotzdem
const C = 'blutbluete-1', F = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'js/altar.js', 'js/arms.js', 'js/audio.js', 'js/game.js', 'js/gilde.js', 'js/gl.js', 'js/lehre.js', 'js/meta.js', 'js/models.js', 'js/path.js', 'js/ui.js', 'js/wear.js', 'js/world.js'];
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(F))); });
addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('fetch', e => { if (e.request.method !== 'GET') return; e.respondWith(fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error())))); });
