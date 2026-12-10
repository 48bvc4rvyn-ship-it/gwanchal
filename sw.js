// 오프라인용 캐시. 앱 파일만 저장하고, 기록 데이터는 다루지 않아요.
// 인터넷이 느리거나 멈추면 3초 뒤 저장해 둔 파일로 열어요 (하얀 화면 방지).
const CACHE = 'gwanchal-v0.4.1';
const FILES = ['./', 'index.html', 'styles.css', 'db.js', 'tabs.js', 'app.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'fonts/Galmuri11.woff2', 'fonts/Galmuri11-Bold.woff2'];
const WAIT = 3000;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

async function fromCache(req) {
  const hit = await caches.match(req, { ignoreSearch: true });
  if (hit) return hit;
  if (req.mode === 'navigate') return caches.match('index.html');
  return undefined;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const net = fetch(req).then((res) => {
      // 다른 주소로 넘어간 응답은 iPhone이 거부하므로 저장하지 않아요
      if (res.ok && !res.redirected) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    });
    const timeout = new Promise((r) => setTimeout(r, WAIT));
    try {
      const first = await Promise.race([net, timeout]);
      if (first && !first.redirected) return first;
      const cached = await fromCache(req);
      if (cached) return cached;
      return await net;
    } catch {
      const cached = await fromCache(req);
      if (cached) return cached;
      return Response.error();
    }
  })());
});
