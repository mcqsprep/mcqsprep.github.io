const CACHE_NAME = 'mcqsprep-cache-v116';
const ASSETS = [
  '/',
  '/index.html',
  '/style.css?v=32',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/js/1-config.js?v=116',
  '/js/2-auth-router.js?v=116',
  '/js/3-ui-progress.js?v=116',
  '/js/4-quiz-engine.js?v=116',
  '/js/5-ai-tutor.js?v=116'
];

self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(ASSETS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cache) => {
                    if (cache !== CACHE_NAME) return caches.delete(cache);
                })
            );
        }).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;
    const url = event.request.url;

    // Skip non-HTTP schemes, live Firebase / AI APIs, and static SEO/verification files
    if (
        !url.startsWith('http') ||
        url.includes('firestore.googleapis.com') ||
        url.includes('identitytoolkit.googleapis.com') ||
        url.includes('securetoken.googleapis.com') ||
        url.includes('workers.dev')
    ) {
        return;
    }

    try {
        const pathname = new URL(url).pathname;
        if (
            pathname === '/sitemap.xml' ||
            pathname === '/robots.txt' ||
            /^\/google[a-z0-9]+\.html$/i.test(pathname)
        ) {
            return;
        }
    } catch (e) {}

    if (event.request.mode === 'navigate') {
        event.respondWith(
            caches.open(CACHE_NAME).then(async (cache) => {
                try {
                    const networkResponse = await fetch(event.request);
                    const cType = networkResponse.headers.get('content-type') || '';
                    if (networkResponse && networkResponse.status === 200 && cType.includes('text/html')) {
                        cache.put('/index.html', networkResponse.clone());
                    }
                    return networkResponse;
                } catch (err) {
                    return (await cache.match('/index.html', { ignoreSearch: true })) || (await cache.match('/', { ignoreSearch: true }));
                }
            })
        );
        return;
    }

    if (url.includes('/js/') || url.includes('/style.css') || url.endsWith('/index.html')) {
        event.respondWith(
            caches.open(CACHE_NAME).then(async (cache) => {
                try {
                    const networkResponse = await fetch(event.request);
                    if (networkResponse && networkResponse.status === 200) {
                        cache.put(event.request, networkResponse.clone());
                    }
                    return networkResponse;
                } catch (err) {
                    return await cache.match(event.request, { ignoreSearch: true });
                }
            })
        );
        return;
    }

    event.respondWith(
        caches.open(CACHE_NAME).then(async (cache) => {
            const cachedResponse = await cache.match(event.request, { ignoreSearch: true });
            const fetchedResponse = fetch(event.request).then((networkResponse) => {
                if (networkResponse && networkResponse.status === 200) {
                    cache.put(event.request, networkResponse.clone());
                }
                return networkResponse;
            }).catch(() => cachedResponse);

            return cachedResponse || fetchedResponse;
        })
    );
});