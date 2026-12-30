// ==========================================================================
// 0D. MCQsPrep REAL-USER OBSERVABILITY (RUM) & PRIVACY-FIRST FUNNEL ENGINE
//     Milestone P7 (Verified): Native Core Web Vitals (LCP, INP, CLS by PC /
//     Mobile Web / Installed PWA) + 6-Stage Deduplicated Conversion Funnel
// ==========================================================================
(function initMcqsRumAndFunnelV1() {
    if (window.McqsRumFunnel && window.McqsRumFunnel.__version === 'P7.1.1') return;

    const FUNNEL_STORE_KEY = 'mcqsprep_funnel_stages_v1';
    const IS_LOCAL_CI = /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname || '');

    const _vitals = {
        lcpMs: null,
        inpMs: null,
        clsValue: 0,
        clsObserved: false,
        flushed: false
    };

    function _isAdminRoute() {
        const p = (window.location.pathname || '').toLowerCase();
        const h = (window.location.hash || '').toLowerCase();
        return p.startsWith('/admin') || h.startsWith('#/admin') || document.body.classList.contains('admin-mode');
    }

    function getDeviceMode() {
        if (window.McqsViewDispatcher && typeof window.McqsViewDispatcher.getMode === 'function') {
            return window.McqsViewDispatcher.getMode();
        }
        const isStandalone = document.documentElement.classList.contains('is-standalone-pwa') ||
            (typeof window.matchMedia === 'function' && (
                window.matchMedia('(display-mode: standalone)').matches ||
                window.matchMedia('(display-mode: fullscreen)').matches
            )) ||
            window.navigator.standalone === true;
        if (window.innerWidth <= 860) return isStandalone ? 'mobile-app' : 'mobile-web';
        return 'pc';
    }

    function _todayYmd() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    // =========================================================================
    // 1. NATIVE CORE WEB VITALS OBSERVERS (LCP, INP, CLS — 0 External CDNs)
    // =========================================================================
    function _startCoreWebVitalsObservers() {
        if (typeof PerformanceObserver === 'undefined') return;

        // LCP (Largest Contentful Paint)
        try {
            const lcpObs = new PerformanceObserver((list) => {
                const entries = list.getEntries();
                const last = entries[entries.length - 1];
                if (last && typeof last.startTime === 'number' && last.startTime > 0) {
                    _vitals.lcpMs = Math.round(last.startTime);
                }
            });
            lcpObs.observe({ type: 'largest-contentful-paint', buffered: true });
        } catch (e) {}

        // CLS (Cumulative Layout Shift — Max Session Window)
        try {
            let sessionVal = 0;
            let sessionEntries = [];
            const clsObs = new PerformanceObserver((list) => {
                _vitals.clsObserved = true;
                for (const entry of list.getEntries()) {
                    if (entry.hadRecentInput) continue;
                    const first = sessionEntries[0];
                    const last = sessionEntries[sessionEntries.length - 1];
                    if (sessionVal && last && first && (entry.startTime - last.startTime < 1000) && (entry.startTime - first.startTime < 5000)) {
                        sessionVal += entry.value;
                        sessionEntries.push(entry);
                    } else {
                        sessionVal = entry.value;
                        sessionEntries = [entry];
                    }
                    if (sessionVal > _vitals.clsValue) {
                        _vitals.clsValue = sessionVal;
                    }
                }
            });
            clsObs.observe({ type: 'layout-shift', buffered: true });
            _vitals.clsObserved = true;
        } catch (e) {}

        // INP (Interaction to Next Paint — 16ms minimum threshold captures fast devices too)
        try {
            const interactionMaxMap = new Map();
            const inpObs = new PerformanceObserver((list) => {
                for (const entry of list.getEntries()) {
                    if (!entry.interactionId) continue;
                    const dur = Math.round(entry.duration || 0);
                    if (dur <= 0) continue;
                    const prev = interactionMaxMap.get(entry.interactionId) || 0;
                    if (dur > prev) interactionMaxMap.set(entry.interactionId, dur);
                }
                if (interactionMaxMap.size > 0) {
                    const sorted = Array.from(interactionMaxMap.values()).sort((a, b) => b - a);
                    // Standard p98 approximation: skip top 1 outlier only if >= 50 interactions
                    const p98Idx = Math.min(sorted.length - 1, Math.floor(sorted.length / 50));
                    _vitals.inpMs = sorted[p98Idx];
                }
            });
            inpObs.observe({ type: 'event', durationThreshold: 16, buffered: true });
        } catch (e) {
            // Fallback to First Input Delay on older browsers without Event Timing INP
            try {
                const fidObs = new PerformanceObserver((list) => {
                    const first = list.getEntries()[0];
                    if (first) {
                        const dur = Math.round(first.processingStart - first.startTime);
                        if (dur > 0 && _vitals.inpMs === null) _vitals.inpMs = dur;
                    }
                });
                fidObs.observe({ type: 'first-input', buffered: true });
            } catch (err) {}
        }
    }

    function flushWebVitalsOnce() {
        if (_vitals.flushed || IS_LOCAL_CI || _isAdminRoute()) return;
        if (typeof db === 'undefined' || typeof firebase === 'undefined' || !firebase.firestore) return;
        if (_vitals.lcpMs === null && _vitals.inpMs === null && !_vitals.clsObserved) return;

        _vitals.flushed = true;
        const mode = getDeviceMode();
        const inc = firebase.firestore.FieldValue.increment;

        const patch = {
            mode,
            sessions: inc(1),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        if (_vitals.lcpMs !== null && _vitals.lcpMs > 0 && _vitals.lcpMs <= 60000) {
            patch.lcpSum = inc(_vitals.lcpMs);
            patch.lcpCount = inc(1);
            if (_vitals.lcpMs <= 2500) patch.lcpGood = inc(1);
            else if (_vitals.lcpMs > 4000) patch.lcpPoor = inc(1);
        }

        if (_vitals.inpMs !== null && _vitals.inpMs > 0 && _vitals.inpMs <= 15000) {
            patch.inpSum = inc(_vitals.inpMs);
            patch.inpCount = inc(1);
            if (_vitals.inpMs <= 200) patch.inpGood = inc(1);
            else if (_vitals.inpMs > 500) patch.inpPoor = inc(1);
        }

        if (_vitals.clsObserved) {
            const clsMilli = Math.min(10000, Math.max(0, Math.round((_vitals.clsValue || 0) * 1000)));
            patch.clsSum = inc(clsMilli);
            patch.clsCount = inc(1);
            if (clsMilli <= 100) patch.clsGood = inc(1);
            else if (clsMilli > 250) patch.clsPoor = inc(1);
        }

        try {
            db.collection('rum_vitals').doc(mode).set(patch, { merge: true }).catch(() => {});
        } catch (e) {}
    }

    // =========================================================================
    // 2. PRIVACY-FIRST 6-STAGE STUDENT CONVERSION FUNNEL
    //    Landing -> First Quiz Started -> First Quiz Finished ->
    //    Google Sign-In -> PWA Installed -> Day-7 Return
    // =========================================================================
    const VALID_STAGES = new Set(['landing', 'quizStarted', 'quizFinished', 'googleSignIn', 'pwaInstalled', 'day7Return']);
    const _pendingStages = new Set();
    let _funnelFlushTimer = null;

    function _readFunnelStore() {
        try {
            const raw = JSON.parse(localStorage.getItem(FUNNEL_STORE_KEY) || '{}');
            return {
                firstSeenMs: Number(raw.firstSeenMs) || Date.now(),
                done: raw.done && typeof raw.done === 'object' ? raw.done : {}
            };
        } catch (e) {
            return { firstSeenMs: Date.now(), done: {} };
        }
    }

    function _writeFunnelStore(store) {
        try { localStorage.setItem(FUNNEL_STORE_KEY, JSON.stringify(store)); } catch (e) {}
    }

    function _flushPendingFunnelStages() {
        if (_pendingStages.size === 0 || IS_LOCAL_CI || _isAdminRoute()) return;
        if (typeof db === 'undefined' || typeof firebase === 'undefined' || !firebase.firestore) return;

        const stagesToSend = Array.from(_pendingStages);
        _pendingStages.clear();

        const inc = firebase.firestore.FieldValue.increment;
        const today = _todayYmd();
        const overallPatch = { updatedAt: firebase.firestore.FieldValue.serverTimestamp() };
        const dayPatch = { date: today, updatedAt: firebase.firestore.FieldValue.serverTimestamp() };

        stagesToSend.forEach((st) => {
            overallPatch[st] = inc(1);
            dayPatch[st] = inc(1);
        });

        try {
            db.collection('funnel_metrics').doc('overall').set(overallPatch, { merge: true }).catch(() => {});
            db.collection('funnel_metrics').doc('day_' + today).set(dayPatch, { merge: true }).catch(() => {});
        } catch (e) {}
    }

    function trackStage(stageName) {
        if (!VALID_STAGES.has(stageName) || IS_LOCAL_CI || _isAdminRoute()) return false;
        const store = _readFunnelStore();
        if (store.done[stageName]) return false;

        store.done[stageName] = Date.now();
        _writeFunnelStore(store);
        _pendingStages.add(stageName);

        clearTimeout(_funnelFlushTimer);
        _funnelFlushTimer = setTimeout(_flushPendingFunnelStages, 1200);
        return true;
    }

    function _checkAutomaticFunnelMilestones() {
        if (IS_LOCAL_CI || _isAdminRoute()) return;
        const store = _readFunnelStore();
        if (!store.done.landing) {
            _writeFunnelStore(store);
            trackStage('landing');
        }
        // Day-7 Return check (>= 6 full days since first seen = Day 7 inclusive)
        if (!store.done.day7Return && (Date.now() - store.firstSeenMs) >= 6 * 86400000) {
            trackStage('day7Return');
        }
        if (getDeviceMode() === 'mobile-app' || window.matchMedia?.('(display-mode: standalone)').matches) {
            trackStage('pwaInstalled');
        }
        if (document.body.classList.contains('mcqs-quiz-screen-active')) {
            trackStage('quizStarted');
        }
    }

    function _installSafeQuizFinishHook() {
        if (typeof window._renderQuizResults === 'function' && !window._renderQuizResults.__mcqsRumHooked) {
            const origRes = window._renderQuizResults;
            const wrapped = function (...args) {
                trackStage('quizFinished');
                return origRes.apply(this, args);
            };
            wrapped.__mcqsRumHooked = true;
            window._renderQuizResults = wrapped;
        }
    }

    function _bindLifecycleHooks() {
        _checkAutomaticFunnelMilestones();
        _installSafeQuizFinishHook();

        window.addEventListener('appinstalled', () => trackStage('pwaInstalled'));

        // Zero-coupling quiz start detector (catches Chapter, Custom Mock, Clinic, Daily, CBT & Live AITS)
        if (typeof MutationObserver !== 'undefined' && document.body && !window._mcqsRumBodyObsBound) {
            window._mcqsRumBodyObsBound = true;
            const bodyObs = new MutationObserver(() => {
                if (document.body.classList.contains('mcqs-quiz-screen-active')) {
                    trackStage('quizStarted');
                }
            });
            bodyObs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
        }

        // Catch CBT / AITS completion via review screen detection as backup
        const onRoute = () => {
            _installSafeQuizFinishHook();
            setTimeout(() => {
                if (document.body.classList.contains('mcqs-quiz-screen-active')) {
                    trackStage('quizStarted');
                }
            }, 120);
        };
        window.addEventListener('mcqs:routechange', onRoute);
        window.addEventListener('hashchange', onRoute);

        // Track Google Sign-In once Firebase Auth resolves (excludes Admin account)
        const attachAuthListener = () => {
            if (typeof auth !== 'undefined' && typeof auth.onAuthStateChanged === 'function' && !window._mcqsRumAuthBound) {
                window._mcqsRumAuthBound = true;
                auth.onAuthStateChanged((user) => {
                    if (user && user.uid && !(typeof window.isCurrentUserAdmin === 'function' && window.isCurrentUserAdmin())) {
                        trackStage('googleSignIn');
                    }
                });
            }
        };
        attachAuthListener();

        window.addEventListener('load', () => {
            attachAuthListener();
            _installSafeQuizFinishHook();
            _checkAutomaticFunnelMilestones();
            setTimeout(_flushPendingFunnelStages, 2500);
        });

        // Flush Core Web Vitals & pending funnel stages when student switches tabs or leaves
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') {
                flushWebVitalsOnce();
                _flushPendingFunnelStages();
            }
        });
        window.addEventListener('pagehide', () => {
            flushWebVitalsOnce();
            _flushPendingFunnelStages();
        });
    }

    _startCoreWebVitalsObservers();

    window.McqsRumFunnel = {
        __version: 'P7.1.1',
        getDeviceMode,
        trackStage,
        flushWebVitalsOnce,
        getSnapshot: () => ({
            mode: getDeviceMode(),
            lcpMs: _vitals.lcpMs,
            inpMs: _vitals.inpMs,
            cls: Number((_vitals.clsValue || 0).toFixed(3)),
            funnelDone: _readFunnelStore().done
        })
    };

    if (document.readyState !== 'loading') _bindLifecycleHooks();
    else window.addEventListener('DOMContentLoaded', _bindLifecycleHooks);
})();