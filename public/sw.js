// Offline cache for CorginiteCrisis 3D.
//  - the game's own files (html/js/css): network first, so updates show up
//    straight away; the cached copy is only used when offline
//  - Three.js, images, sounds and Google Fonts: cache first (they rarely change)
//  - Firebase / Google sign-in / Firestore: never touched
const CACHE = 'cc3d-v1';
const CORE = ['./', 'index.html', 'styles.css', 'manifest.json', 'vendor/three.module.js', 'assets/icon.png'];

self.addEventListener('install', (e) => {
    e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
    e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const SKIP = /googleapis\.com\/(identitytoolkit|securetoken)|firestore\.googleapis|firebaseio|firebaseapp\.com|google\.com\/recaptcha|accounts\.google|gstatic\.com\/firebasejs|apis\.google/;

self.addEventListener('fetch', (e) => {
    const req = e.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (SKIP.test(req.url)) return;
    const sameOrigin = url.origin === self.location.origin;
    if (sameOrigin && url.pathname.startsWith('/classic')) return;
    const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
    if (!sameOrigin && !isFont) return;
    const isCode = sameOrigin && (req.mode === 'navigate' || /\.(html|js|css|json)$/.test(url.pathname) || url.pathname === '/') && !url.pathname.startsWith('/vendor/');
    if (isCode) {
        // no-cache: always check with the server, never the browser's HTTP cache
        e.respondWith(fetch(req, { cache: 'no-cache' }).then(res => {
            if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
            return res;
        }).catch(() => caches.match(req).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
        return;
    }
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
    })));
});
