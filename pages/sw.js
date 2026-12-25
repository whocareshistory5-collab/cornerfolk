// Keeps the newest copy of the game for offline play. Online, it always asks the website first.
const BOX = 'cornerfolk', FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
addEventListener('install', e => e.waitUntil(caches.open(BOX).then(b => b.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('fetch', e => {
  const u = new URL(e.request.url), home = new URL('./', location).href;
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const page = e.request.mode === 'navigate' && (u.href.split(/[?#]/)[0] === home || u.pathname.endsWith('/index.html')), key = page ? home : u.href;
  if (!page && !FILES.slice(1).some(f => new URL(f, home).href === u.href)) return;
  const saved = () => caches.match(key);
  const fresh = fetch(key, { cache: 'no-cache' }).then(async r => { if (r.ok) await (await caches.open(BOX)).put(key, r.clone()); return r; });
  e.waitUntil(fresh.catch(() => {}));
  // On a very slow connection, open the saved copy rather than wait.
  const slow = new Promise(r => setTimeout(r, 4000)).then(saved);
  e.respondWith(Promise.race([fresh, slow.then(r => r || fresh)]).then(r => r.ok ? r : saved().then(c => c || r)).catch(() => saved().then(c => c || Response.error())));
});
