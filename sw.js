// ==========================================
// MCQsPrep Service Worker — Phase 4.3 (v127)
// Supports: Offline Shell, Persistent Offline Diagram Media, KaTeX Offline Fonts,
//           & Unified Background FCM / Web Push Notifications
// ==========================================
const CACHE_NAME = 'mcqsprep-cache-v127';
const OFFLINE_MEDIA_CACHE = 'mcqsprep-offline-media-v1';
const CDN_STATIC_CACHE = 'mcqsprep-cdn-static-v1';

const ASSETS = [
    '/',
    '/index.html',
    '/style.css?v=32',
    '/manifest.json',
    '/icon-192.png',
    '/icon-512.png',
    '/js/1-config.js?v=127',
    '/js/2-auth-router.js?v=127',
    '/js/3-ui-progress.js?v=127',
    '/js/4-quiz-engine.js?v=127',
    '/js/5-ai-tutor.js?v=127',
    '/js/9-offline-reminders.js?v=127'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    // Keep current app cache, persistent downloaded diagrams cache, and static CDN cache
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
    const url = event.request.url;

    // Never intercept live Firebase API / Auth / Push endpoints
    if (
        url.includes('firestore.googleapis.com') ||
        url.includes('identitytoolkit.googleapis.com') ||
        url.includes('securetoken.googleapis.com') ||
        url.includes('fcmregistrations.googleapis.com') ||
        url.includes('firebaseinstallations.googleapis.com')
    ) {
        return;
    }

    // 1. Offline Diagram Media (Cloudinary & external images pre-cached by Offline Downloader)
    if (url.includes('res.cloudinary.com') || event.request.destination === 'image') {
        event.respondWith(
            caches.open(OFFLINE_MEDIA_CACHE).then(async (mediaCache) => {
                const cachedImg = await mediaCache.match(event.request, { ignoreSearch: false });
                if (cachedImg) return cachedImg;
                try {
                    const netRes = await fetch(event.request);
                    if (netRes && (netRes.status === 200 || netRes.type === 'opaque')) {
                        const appCache = await caches.open(CACHE_NAME);
                        appCache.put(event.request, netRes.clone()).catch(() => {});
                    }
                    return netRes;
                } catch (err) {
                    const fallbackApp = await caches.match(event.request, { ignoreSearch: true });
                    return fallbackApp || new Response('', { status: 404 });
                }
            })
        );
        return;
    }

    // 2. Static CDN assets (KaTeX math CSS/JS/fonts, DOMPurify, Firebase compat SDK) — Cache-first for Airplane Mode
    if (
        url.includes('cdn.jsdelivr.net/npm/katex') ||
        url.includes('cdn.jsdelivr.net/npm/dompurify') ||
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

    // 3. Page Navigations — Network-first with offline SPA shell fallback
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

    // 4. Core JS & CSS — Network-first so updates land immediately, offline fallback to cache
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

    // 5. Everything else — Stale-While-Revalidate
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