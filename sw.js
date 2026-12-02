const CACHE_NAME = 'mcqsprep-cache-v106';
const ASSETS = [
  '/',
  '/index.html',
  '/style.css?v=31',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/js/1-config.js?v=106',
  '/js/2-auth-router.js?v=106',
  '/js/3-ui-progress.js?v=106',
  '/js/4-quiz-engine.js?v=106',
  '/js/5-ai-tutor.js?v=106',
  '/js/6-admin.js?v=106'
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

    // Skip non-HTTP schemes (e.g. chrome-extension://) and live Firebase / AI Worker APIs
    if (
        !url.startsWith('http') ||
        url.includes('firestore.googleapis.com') ||
        url.includes('identitytoolkit.googleapis.com') ||
        url.includes('securetoken.googleapis.com') ||
        url.includes('workers.dev')
    ) {
        return;
    }

    if (event.request.mode === 'navigate') {
        event.respondWith(
            caches.open(CACHE_NAME).then(async (cache) => {
                try {
                    const networkResponse = await fetch(event.request);
                    if (networkResponse && networkResponse.status === 200) {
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
