// ==========================================
// MCQsPrep Service Worker — v168
// Instant Activation (Zero Stale UI), Network-First HTML/CSS/JS,
// Cache-First Content-Hashed /assets/ & Direct Bypass for PDFs
// ==========================================
const CACHE_NAME = 'mcqsprep-cache-v168';
const OFFLINE_MEDIA_CACHE = 'mcqsprep-offline-media-v1';
const CDN_STATIC_CACHE = 'mcqsprep-cdn-static-v1';

const CORE_SHELL_ASSETS = [
    '/',
    '/index.html',
    '/manifest.json',
    '/icon-192.png',
    '/icon-512.png'
];

self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(CORE_SHELL_ASSETS))
            .catch(() => {})
    );
    // Activate immediately so Installed Mobile PWA never mixes old & new builds
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    const keepCaches = new Set([CACHE_NAME, OFFLINE_MEDIA_CACHE, CDN_STATIC_CACHE]);
    event.waitUntil(
        caches.keys()
            .then((cacheNames) => Promise.all(
                cacheNames.map((cache) => (!keepCaches.has(cache) ? caches.delete(cache) : Promise.resolve()))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;
    const url = event.request.url || '';

    // Never intercept extensions, Auth/APIs, Workers, Google Docs/Drive, or ANY PDF / Cloudinary raw files
    if (
        (!url.startsWith('http://') && !url.startsWith('https://')) ||
        url.includes('/__/auth/') ||
        url.includes('/__/firebase/') ||
        url.includes('apis.google.com') ||
        url.includes('accounts.google.com') ||
        url.includes('firestore.googleapis.com') ||
        url.includes('identitytoolkit.googleapis.com') ||
        url.includes('securetoken.googleapis.com') ||
        url.includes('firebaseappcheck.googleapis.com') ||
        url.includes('fcmregistrations.googleapis.com') ||
        url.includes('firebaseinstallations.googleapis.com') ||
        url.includes('google.com/recaptcha') ||
        url.includes('recaptcha.net') ||
        url.includes('.workers.dev') ||
        url.includes('docs.google.com') ||
        url.includes('drive.google.com') ||
        url.includes('/raw/upload/') ||
        /\.pdf(\?|#|$)/i.test(url)
    ) {
        return;
    }

    // 1. Offline Diagram Images Only (NEVER PDFs/raw uploads)
    if (event.request.destination === 'image' && (url.includes('res.cloudinary.com') || url.startsWith(self.location.origin))) {
        event.respondWith(
            caches.open(OFFLINE_MEDIA_CACHE).then(async (mediaCache) => {
                const cachedImg = await mediaCache.match(event.request, { ignoreSearch: false });
                if (cachedImg) return cachedImg;
                try {
                    const netRes = await fetch(event.request);
                    if (netRes && (netRes.status === 200 || netRes.type === 'opaque')) {
                        mediaCache.put(event.request, netRes.clone()).catch(() => {});
                    }
                    return netRes;
                } catch (err) {
                    return (await caches.match(event.request, { ignoreSearch: true })) || new Response('', { status: 404 });
                }
            })
        );
        return;
    }

    // 2. Immutable Static CDN Libraries (Firebase, KaTeX, Marked, DOMPurify, Cropper, PDF.js)
    if (
        url.includes('cdn.jsdelivr.net/npm/katex') ||
        url.includes('cdn.jsdelivr.net/npm/marked') ||
        url.includes('cdn.jsdelivr.net/npm/dompurify') ||
        url.includes('cdnjs.cloudflare.com/ajax/libs/cropperjs') ||
        url.includes('cdnjs.cloudflare.com/ajax/libs/pdf.js') ||
        url.includes('www.gstatic.com/firebasejs/')
    ) {
        event.respondWith(
            caches.open(CDN_STATIC_CACHE).then(async (cdnCache) => {
                const hit = await cdnCache.match(event.request);
                if (hit) return hit;
                try {
                    const netRes = await fetch(event.request);
                    if (netRes && (netRes.status === 200 || netRes.type === 'opaque')) {
                        cdnCache.put(event.request, netRes.clone()).catch(() => {});
                    }
                    return netRes;
                } catch (err) {
                    return hit || new Response('', { status: 503 });
                }
            })
        );
        return;
    }

    // 3. Page Navigations — Strict Network-First (no-store) with Offline Fallback
    if (event.request.mode === 'navigate') {
        event.respondWith(
            caches.open(CACHE_NAME).then(async (cache) => {
                try {
                    const networkResponse = await fetch(event.request, { cache: 'no-store' });
                    if (networkResponse && networkResponse.status === 200) {
                        cache.put('/index.html', networkResponse.clone()).catch(() => {});
                    }
                    return networkResponse;
                } catch (err) {
                    const cachedShell =
                        (await cache.match('/index.html', { ignoreSearch: true })) ||
                        (await cache.match('/', { ignoreSearch: true }));
                    return cachedShell || new Response(
                        'You appear to be offline. Reconnect to the internet to load MCQsPrep.',
                        { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
                    );
                }
            })
        );
        return;
    }

    // 4. Vite Content-Hashed /assets/ Bundles — Cache-First (Hash changes on every edit)
    if (url.startsWith(self.location.origin + '/assets/')) {
        event.respondWith(
            caches.open(CACHE_NAME).then(async (cache) => {
                const exactHit = await cache.match(event.request, { ignoreSearch: false });
                if (exactHit) return exactHit;
                try {
                    const networkResponse = await fetch(event.request);
                    if (networkResponse && networkResponse.status === 200) {
                        cache.put(event.request, networkResponse.clone()).catch(() => {});
                    }
                    return networkResponse;
                } catch (err) {
                    return new Response('', { status: 503 });
                }
            })
        );
        return;
    }

    // 5. Unhashed Local CSS & JS (/style.css, /css/*, /js/*) — Network-First (Prevents Stale UI Regressions!)
    if (
        url.startsWith(self.location.origin) &&
        (url.includes('/js/') || url.includes('/css/') || url.includes('/style.css'))
    ) {
        event.respondWith(
            caches.open(CACHE_NAME).then(async (cache) => {
                try {
                    const networkResponse = await fetch(event.request, { cache: 'no-cache' });
                    if (networkResponse && networkResponse.status === 200) {
                        cache.put(event.request, networkResponse.clone()).catch(() => {});
                    }
                    return networkResponse;
                } catch (err) {
                    const cached = await cache.match(event.request, { ignoreSearch: true });
                    return cached || new Response('', { status: 503 });
                }
            })
        );
        return;
    }

    // 6. Everything else — Network-First with Cache Fallback
    event.respondWith(
        caches.open(CACHE_NAME).then(async (cache) => {
            try {
                const networkResponse = await fetch(event.request);
                if (networkResponse && networkResponse.status === 200) {
                    cache.put(event.request, networkResponse.clone()).catch(() => {});
                }
                return networkResponse;
            } catch (err) {
                const cached = await cache.match(event.request, { ignoreSearch: true });
                return cached || new Response('', { status: 503 });
            }
        })
    );
});

// ==========================================
// BACKGROUND FCM / WEB PUSH NOTIFICATION HANDLER
// ==========================================
self.addEventListener('push', (event) => {
    let payload = {};
    try {
        payload = event.data ? event.data.json() : {};
    } catch (e) {
        payload = { notification: { title: 'MCQsPrep Study Reminder', body: event.data ? event.data.text() : '' } };
    }

    const notif = payload.notification || {};
    const data = payload.data || {};
    const title = notif.title || data.title || 'MCQsPrep Study Reminder';
    const body = notif.body || data.body || 'Time to keep your daily exam preparation on track!';
    const targetUrl = data.url || notif.click_action || '/';
    const tag = data.tag || 'mcqsprep-push-reminder';

    event.waitUntil(
        self.registration.showNotification(title, {
            body,
            icon: '/icon-192.png',
            badge: '/icon-192.png',
            tag,
            renotify: true,
            vibrate: [120, 60, 120],
            data: { url: targetUrl }
        })
    );
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const targetUrl = (event.notification && event.notification.data && event.notification.data.url) || '/';

    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
            for (const client of clientList) {
                if (client.url && client.url.startsWith(self.location.origin) && 'focus' in client) {
                    client.focus();
                    if ('navigate' in client) {
                        client.navigate(targetUrl).catch(() => {});
                    }
                    return;
                }
            }
            if (self.clients.openWindow) {
                return self.clients.openWindow(targetUrl);
            }
        })
    );
});