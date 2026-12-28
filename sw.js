// ==========================================
// MCQsPrep Service Worker — Milestone P3 (v165)
// Sub-Second Cache-First Versioned Assets, Modular CSS/JS Precache,
// Persistent Offline Media, Lazy CDN Caching & Deterministic App Update Toast
// ==========================================
const CACHE_NAME = 'mcqsprep-cache-v165';
const OFFLINE_MEDIA_CACHE = 'mcqsprep-offline-media-v1';
const CDN_STATIC_CACHE = 'mcqsprep-cdn-static-v1';

const ASSETS = [
    '/',
    '/index.html',
    '/manifest.json',
    '/icon-192.png',
    '/icon-512.png',
    '/style.css?v=33',
    '/css/tokens.css?v=165',
    '/css/layout.css?v=165',
    '/css/components.css?v=165',
    '/css/themes.css?v=165',
    '/js/0-icons.js?v=165',
    '/js/0b-native-ux.js?v=165',
    '/js/0c-perf-engine.js?v=165',
    '/js/1-config.js?v=165',
    '/js/2-auth-router.js?v=165',
    '/js/3-ui-progress.js?v=165',
    '/js/4-quiz-engine.js?v=165',
    '/js/5-ai-tutor.js?v=165',
    '/js/9-offline-reminders.js?v=165'
];

self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
    );
    // Do NOT force skipWaiting() here so Milestone P4's "New version ready — Tap to Refresh" toast activates cleanly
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

    // Never intercept non-HTTP(S) extensions, Firebase Auth handlers, Google Sign-In scripts, live APIs, App Check/reCAPTCHA, Workers, or Google Docs viewer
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
        url.includes('docs.google.com')
    ) {
        return;
    }

    // 1. Offline Diagram Media (Cloudinary & images)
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

    // 2. Static CDN assets (Firebase SDK, DOMPurify, Lazy KaTeX, Lazy Marked, Lazy Cropper) — Cache-first
    if (
        url.includes('cdn.jsdelivr.net/npm/katex') ||
        url.includes('cdn.jsdelivr.net/npm/marked') ||
        url.includes('cdn.jsdelivr.net/npm/dompurify') ||
        url.includes('cdnjs.cloudflare.com/ajax/libs/cropperjs') ||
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

    // 3. Page Navigations — Network-first with guaranteed offline shell fallback
    if (event.request.mode === 'navigate') {
        event.respondWith(
            caches.open(CACHE_NAME).then(async (cache) => {
                try {
                    const networkResponse = await fetch(event.request);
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

    // 4. Content-Hashed /assets/ & Versioned Local JS/CSS — Cache-First (0ms repeat boot)
    if (url.includes('/assets/') || url.includes('/js/') || url.includes('/css/') || url.includes('/style.css')) {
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
                    const fallback = await cache.match(event.request, { ignoreSearch: true });
                    return fallback || new Response('', { status: 503 });
                }
            })
        );
        return;
    }

    // 5. Everything else — Stale-While-Revalidate with guaranteed Response fallback
    event.respondWith(
        caches.open(CACHE_NAME).then(async (cache) => {
            const cachedResponse = await cache.match(event.request, { ignoreSearch: true });
            const fetchedResponse = fetch(event.request).then((networkResponse) => {
                if (networkResponse && networkResponse.status === 200) {
                    cache.put(event.request, networkResponse.clone()).catch(() => {});
                }
                return networkResponse;
            }).catch(() => cachedResponse || new Response('', { status: 503 }));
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