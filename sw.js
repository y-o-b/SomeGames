// Service Worker: macht die Seite offline nutzbar.
// Strategie: Netzwerk zuerst (mit kurzem Timeout), bei Fehler oder Offline aus dem Cache.
// So sieht man online immer den neuesten Stand, offline den zuletzt geladenen.
const CACHE = 'y-o-b-v179';
const NETWORK_TIMEOUT_MS = 4000;

// Alles, was die Spiele zum Starten brauchen. Neue Dateien hier ergänzen und CACHE erhöhen.
const PRECACHE = [
  './',
  'index.html',
  'tictactoe.html',
  'memory.html',
  'folge-den-farben.html',
  'memory-symbols.html',
  'memory-symbols.js',
  'solitaire.html',
  'minesweeper.html',
  '17-und-4.html',
  'datenschutz.html',
  'sliding-puzzle.html',
  'solitaire-decks/index.json',
  'VERSION',
  'manifest.webmanifest',
  'favicon.svg',
  'favicon.ico',
  'apple-touch-icon.png',
  'icons/pwa-192.png',
  'icons/pwa-512.png',
  'icons/pwa-maskable-512.png',
  'icons/tictactoe.svg',
  'icons/tictactoe.ico',
  'icons/tictactoe-180.png',
  'icons/folge-den-farben.svg',
  'icons/folge-den-farben-180.png',
  'icons/memory.svg',
  'icons/memory.ico',
  'icons/memory-180.png',
  'icons/solitaire.svg',
  'icons/solitaire.ico',
  'icons/solitaire-180.png',
  'icons/minesweeper.svg',
  'icons/minesweeper-180.png',
  'icons/blackjack.svg',
  'icons/17-und-4.svg',
  'icons/17-und-4-180.png',
  'icons/sliding-puzzle.svg',
  'icons/sliding-puzzle-180.png'
];

self.addEventListener('install', event => {
  // cache: 'reload' umgeht den HTTP-Cache, damit wirklich der aktuelle Stand gespeichert wird.
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => Promise.all(PRECACHE.map(url => cache.add(new Request(url, { cache: 'reload' })))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith('y-o-b-') && key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// Cache-Schlüssel ohne Query-String: Cache-Buster wie VERSION?123 oder ?v=… würden sonst den Cache endlos füllen.
const cacheKey = url => new Request(url.origin + url.pathname);

function networkWithTimeout(request) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), NETWORK_TIMEOUT_MS);
    fetch(request).then(response => { clearTimeout(timer); resolve(response); }, error => { clearTimeout(timer); reject(error); });
  });
}

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await networkWithTimeout(request);
      // Nur vollständige, erfolgreiche Antworten merken.
      // waitUntil hält den Service Worker wach, bis die Antwort wirklich im Cache liegt.
      if (response.ok && response.status === 200) event.waitUntil(cache.put(cacheKey(url), response.clone()).catch(() => {}));
      return response;
    } catch (error) {
      // Offline: Query-Strings (z. B. ?v=…, Cache-Buster) werden ignoriert.
      const cached = await cache.match(cacheKey(url));
      if (cached) return cached;
      if (request.mode === 'navigate') return (await cache.match('index.html')) || Response.error();
      return Response.error();
    }
  })());
});
