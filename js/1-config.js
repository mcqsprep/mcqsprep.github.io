// ==========================================
// 1. SYSTEM INITIALIZATION, SEAMLESS 3D SPLASH & CONFIGURATION
// ==========================================

// Milestone P2: Single Source of Truth Modular CSS Active (css/tokens, layout, components, themes)
window.__mcqsDesignSystem2Active = true;

// Global synchronization gate (preserves the 0ms Promise created in index.html so the splash never stalls)
if (!window.appContentReadyPromise) {
    let _resolveAppReady;
    window.appContentReadyPromise = new Promise((resolve) => {
        _resolveAppReady = resolve;
    });
    window.markAppContentReady = function() {
        if (_resolveAppReady) {
            _resolveAppReady();
            _resolveAppReady = null;
        }
    };
}
if (typeof window.updateSplashProgress !== 'function') {
    window.updateSplashProgress = function(pct, statusLabel) {
        const bar = document.getElementById('splash-loader-bar');
        const txt = document.getElementById('splash-status-text');
        if (bar && typeof pct === 'number') bar.style.width = pct + '%';
        if (txt && statusLabel) txt.innerText = statusLabel;
    };
}

// ==========================================
// PHASE 1 SECURITY: ADMIN AUTH ALLOWLIST, XSS SANITIZER & SAFE DIAGRAM ZOOM
// ==========================================
const ADMIN_UIDS = [
    'YwLZdAIGLhNafJfZo3v8L6zj5LL2'
];

window.isCurrentUserAdmin = function() {
    const u = (typeof auth !== 'undefined' && auth.currentUser) || window.currentUser || null;
    return Boolean(u && ADMIN_UIDS.includes(u.uid));
};

window.escapeHtml = function(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
};

window.isSafeHttpUrl = function(url) {
    if (!url || typeof url !== 'string') return false;
    try {
        const parsed = new URL(url.trim(), window.location.origin);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch (e) {
        return false;
    }
};

window.sanitizeHtml = function(dirtyHtml) {
    if (dirtyHtml === null || dirtyHtml === undefined) return '';
    const raw = String(dirtyHtml);

    // Shield LaTeX math blocks so inequalities ($pH < 7$, $a < b > c$) are never stripped as HTML tags
    const mathTokens = [];
    const protectedRaw = raw.replace(/(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\$(?:\\.|[^$\n])+\$|\\\([\s\S]*?\\\))/g, function(match) {
        const safeMath = match
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
        mathTokens.push(safeMath);
        return `@@SAFE_MATH_${mathTokens.length - 1}@@`;
    });

    let clean = '';
    if (typeof window.DOMPurify !== 'undefined' && typeof window.DOMPurify.sanitize === 'function') {
        clean = window.DOMPurify.sanitize(protectedRaw, {
            ALLOWED_TAGS: [
                'b', 'strong', 'i', 'em', 'u', 's', 'sub', 'sup', 'br', 'p', 'div', 'span',
                'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
                'img', 'ul', 'ol', 'li', 'code', 'pre', 'blockquote', 'hr', 'h1', 'h2', 'h3', 'h4', 'a'
            ],
            ALLOWED_ATTR: [
                'class', 'src', 'alt', 'title', 'href', 'target', 'rel',
                'colspan', 'rowspan', 'data-zoom-caption', 'style'
            ],
            ALLOW_DATA_ATTR: false,
            FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input', 'svg', 'math'],
            FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onmouseenter']
        });
    } else {
        clean = protectedRaw
            .replace(/<\s*(script|iframe|object|embed|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
            .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
            .replace(/javascript:/gi, '');
    }

    mathTokens.forEach((token, idx) => {
        clean = clean.replace(`@@SAFE_MATH_${idx}@@`, () => token);
    });
    return clean;
};

// Milestone P6: Centralized Delegated Action Dispatcher (Eliminates inline onclick string interpolation bugs)
window.McqsActionDeck = (function initMcqsActionDeck() {
    if (window._mcqsActionDeckBound) return window.McqsActionDeck;
    window._mcqsActionDeckBound = true;

    function dispatch(el, e) {
        const action = el.getAttribute('data-mcqs-action');
        if (!action) return;
        if (el.getAttribute('data-mcqs-stop') === '1') e.stopPropagation();

        switch (action) {
            case 'open-pdf': {
                const url = el.getAttribute('data-url') || '';
                const title = el.getAttribute('data-title') || 'Study Material';
                if (typeof openInAppMaterialViewer === 'function') {
                    openInAppMaterialViewer(encodeURIComponent(url), encodeURIComponent(title));
                }
                break;
            }
            case 'open-sidebar': {
                const p = el.getAttribute('data-path') || '';
                if (typeof openSidebarItem === 'function') openSidebarItem(encodeURIComponent(p));
                break;
            }
            case 'navigate-to': {
                const key = el.getAttribute('data-key') || '';
                if (key && typeof navigateTo === 'function') navigateTo(key);
                break;
            }
            case 'jump-path': {
                const raw = el.getAttribute('data-path-json') || '';
                try {
                    const arr = JSON.parse(raw);
                    if (Array.isArray(arr) && arr.length && typeof jumpToSection === 'function') {
                        jumpToSection(arr);
                    }
                } catch (err) {}
                break;
            }
            case 'select-subtopic': {
                const full = el.getAttribute('data-path') || '';
                if (full && typeof selectSubtopicSearchResult === 'function') {
                    selectSubtopicSearchResult(encodeURIComponent(full));
                }
                break;
            }
            case 'search-nav': {
                const raw = el.getAttribute('data-path-json') || '';
                try {
                    const arr = JSON.parse(raw);
                    if (Array.isArray(arr) && arr.length && typeof jumpToSection === 'function') {
                        jumpToSection(arr);
                    }
                } catch (err) {}
                if (typeof closeSearch === 'function') closeSearch();
                break;
            }
        }
    }

    document.addEventListener('mousedown', (e) => {
        const el = e.target && e.target.closest ? e.target.closest('[data-mcqs-action][data-mcqs-trigger="mousedown"]') : null;
        if (!el) return;
        e.preventDefault();
        dispatch(el, e);
    });

    document.addEventListener('click', (e) => {
        const el = e.target && e.target.closest ? e.target.closest('[data-mcqs-action]:not([data-mcqs-trigger="mousedown"])') : null;
        if (!el) return;
        dispatch(el, e);
    });

    return { dispatch };
})();

// Delegated Diagram Zoom Listener (Replaces unsafe inline onclick attributes stripped by DOMPurify)
if (!window._mcqsDelegatedDiagramZoomBound) {
    window._mcqsDelegatedDiagramZoomBound = true;
    document.addEventListener('click', function(e) {
        const img = e.target && e.target.closest
            ? e.target.closest('.mcq-diagram-card img, .mcq-question-text-img-wrap img, .mcq-explanation-img-wrap img')
            : null;
        if (!img || !img.src) return;
        let caption = img.getAttribute('data-zoom-caption') || img.getAttribute('alt') || '';
        const card = img.closest('.mcq-diagram-card');
        if (!caption && card) {
            const capEl = card.querySelector('.mcq-diagram-caption');
            if (capEl) caption = capEl.textContent.replace(/\(Tap to zoom\)|Tap diagram to zoom/gi, '').trim();
        }
        if (typeof openStudentDiagramLightbox === 'function') {
            openStudentDiagramLightbox(img.src, caption);
        } else {
            window.open(img.src, '_blank', 'noopener,noreferrer');
        }
    });
}

let deferredPrompt = null;
window.__mcqsAppAlreadyInstalled = false;
window.__mcqsInstallCheckDone = false;

const MCQS_INSTALL_FLAG_KEY = 'mcqs_pwa_installed_device_v2';

function isRunningStandalonePWA() {
    return (
        window.matchMedia('(display-mode: standalone)').matches ||
        window.matchMedia('(display-mode: fullscreen)').matches ||
        window.navigator.standalone === true ||
        document.referrer.indexOf('android-app://') !== -1
    );
}

function markPwaInstalledLocally(source = 'event') {
    try {
        localStorage.setItem(MCQS_INSTALL_FLAG_KEY, JSON.stringify({
            installed: true,
            source: source,
            updatedAt: Date.now()
        }));
    } catch (e) {}
    window.__mcqsAppAlreadyInstalled = true;
}

function clearPwaInstalledLocally() {
    try {
        localStorage.removeItem(MCQS_INSTALL_FLAG_KEY);
    } catch (e) {}
    window.__mcqsAppAlreadyInstalled = false;
}

function hasLocalInstalledMarker() {
    try {
        const raw = localStorage.getItem(MCQS_INSTALL_FLAG_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.installed) return true;
        }
        if (localStorage.getItem('mcqs_va_pwa_installed_v1')) return true;
    } catch (e) {}
    return false;
}

// Mark device as installed whenever opened inside the standalone Mobile or PC app
if (isRunningStandalonePWA()) {
    markPwaInstalledLocally('standalone_launch');
    if (document.body) document.body.classList.add('mcqs-is-standalone-pwa');
    else document.addEventListener('DOMContentLoaded', () => document.body.classList.add('mcqs-is-standalone-pwa'));
}

async function detectIfPwaAlreadyInstalled() {
    if (isRunningStandalonePWA()) {
        markPwaInstalledLocally('standalone');
        window.__mcqsInstallCheckDone = true;
        syncAllInstallButtonsUI();
        return true;
    }

    let detectedByApi = false;
    let apiSupported = false;

    if (typeof navigator.getInstalledRelatedApps === 'function') {
        apiSupported = true;
        try {
            const relatedApps = await navigator.getInstalledRelatedApps();
            if (Array.isArray(relatedApps) && relatedApps.length > 0) {
                detectedByApi = true;
            }
        } catch (e) {}
    }

    if (detectedByApi) {
        markPwaInstalledLocally('related_apps_api');
    } else if (deferredPrompt) {
        // Browser fired beforeinstallprompt => OS confirms the app is NOT currently installed
        clearPwaInstalledLocally();
    } else if (!apiSupported) {
        // Fallback for browsers without getInstalledRelatedApps (e.g., Firefox / Safari)
        window.__mcqsAppAlreadyInstalled = hasLocalInstalledMarker();
    } else {
        // API supported and returned empty: respect local marker only if beforeinstallprompt never fired
        window.__mcqsAppAlreadyInstalled = hasLocalInstalledMarker();
    }

    window.__mcqsInstallCheckDone = true;
    syncAllInstallButtonsUI();
    return window.__mcqsAppAlreadyInstalled;
}
window.detectIfPwaAlreadyInstalled = detectIfPwaAlreadyInstalled;

window.McqsInstallDock = (function initMcqsInstallDockV1() {
    const HIDE_PREF_KEY = 'mcqs_install_prompt_hidden_v1';

    function isHiddenByUser() {
        try { return localStorage.getItem(HIDE_PREF_KEY) === '1'; } catch (e) { return false; }
    }

    function _ensureDom() {
        if (isRunningStandalonePWA() || !document.body) return;

        // 1. PC Floating Bottom-Left Capsule (Zero Navbar Collision)
        if (!document.getElementById('mcqsSmartInstallDock')) {
            const dock = document.createElement('div');
            dock.id = 'mcqsSmartInstallDock';
            dock.setAttribute('role', 'region');
            dock.setAttribute('aria-label', 'Install MCQsPrep Desktop App');
            dock.innerHTML = `
                <button type="button" id="mcqsSmartInstallActionBtn" class="mcqs-smart-install-action" onclick="installPWA()">
                    <span>⬇</span> <span>Install App</span>
                </button>
                <button type="button" class="mcqs-smart-install-dismiss" onclick="window.McqsInstallDock.hide(true)" title="Hide install button (bring back anytime in ☰ Menu)" aria-label="Hide install button">✕</button>
            `;
            document.body.appendChild(dock);
        }

        // 2. Mobile Website Slim Smart Banner (Mounted directly below .mobile-web-subnav)
        if (!document.getElementById('mcqsMobileInstallBanner')) {
            const subnav = document.querySelector('.mobile-web-subnav');
            if (subnav && subnav.parentNode) {
                const banner = document.createElement('div');
                banner.id = 'mcqsMobileInstallBanner';
                banner.setAttribute('role', 'region');
                banner.setAttribute('aria-label', 'Install MCQsPrep Mobile App');
                banner.innerHTML = `
                    <div class="mcqs-mob-banner-left">
                        <img src="/icon-192.png" alt="MCQsPrep" class="mcqs-mob-banner-icon">
                        <div style="min-width:0;">
                            <div class="mcqs-mob-banner-title">MCQsPrep App</div>
                            <div class="mcqs-mob-banner-sub">AI Tutor, Daily Quiz &amp; Offline Chapters</div>
                        </div>
                    </div>
                    <div class="mcqs-mob-banner-right">
                        <button type="button" id="mcqsMobBannerActionBtn" class="mcqs-mob-banner-cta" onclick="installPWA()">Install</button>
                        <button type="button" class="mcqs-mob-banner-close" onclick="window.McqsInstallDock.hide(true)" title="Hide banner" aria-label="Hide install banner">✕</button>
                    </div>
                `;
                subnav.insertAdjacentElement('afterend', banner);
            }
        }
    }

    function sync() {
        if (isRunningStandalonePWA()) {
            document.body?.classList.add('mcqs-is-standalone-pwa');
            return;
        }
        _ensureDom();
        const isInstalled = Boolean(window.__mcqsAppAlreadyInstalled);
        const hidden = isHiddenByUser();

        const pcDock = document.getElementById('mcqsSmartInstallDock');
        const pcAction = document.getElementById('mcqsSmartInstallActionBtn');
        if (pcDock) pcDock.classList.toggle('is-visible', !hidden);
        if (pcAction) {
            pcAction.innerHTML = isInstalled
                ? '<span>✅</span> <span>App Installed</span>'
                : '<span>⬇</span> <span>Install App</span>';
            pcAction.title = isInstalled
                ? 'MCQsPrep is installed on this device. Click to update or reinstall.'
                : 'Install MCQsPrep App on PC';
        }

        const mobBanner = document.getElementById('mcqsMobileInstallBanner');
        const mobAction = document.getElementById('mcqsMobBannerActionBtn');
        if (mobBanner) mobBanner.classList.toggle('is-visible', !hidden);
        if (mobAction) {
            mobAction.classList.toggle('is-installed', isInstalled);
            mobAction.textContent = isInstalled ? '✅ Installed' : 'Install';
        }

        const drawerLbl = document.getElementById('pcDrawerInstallLabel');
        if (drawerLbl) drawerLbl.textContent = isInstalled ? 'App Installed (Update)' : 'Install MCQsPrep App';

        const drawerPill = document.getElementById('pcDrawerInstallVisPill');
        if (drawerPill) {
            drawerPill.textContent = hidden ? 'HIDDEN' : 'SHOWN';
            drawerPill.classList.toggle('is-on', !hidden);
        }

        document.querySelectorAll('.mw-install-cta-main').forEach(btn => {
            btn.dataset.installed = isInstalled ? 'true' : 'false';
            btn.innerHTML = isInstalled
                ? '<span>✅</span> <span>App Installed • Tap to Reinstall</span>'
                : '<span>📲</span> <span>Install Free MCQsPrep App Now</span>';
        });
    }

    function hide(notify = false) {
        try { localStorage.setItem(HIDE_PREF_KEY, '1'); } catch (e) {}
        sync();
        if (notify && typeof showNotification === 'function') {
            showNotification('Install button hidden — bring it back anytime from ☰ Menu');
        }
    }

    function show(notify = false) {
        try { localStorage.removeItem(HIDE_PREF_KEY); } catch (e) {}
        sync();
        if (notify && typeof showNotification === 'function') {
            showNotification('✅ Install button is visible again!');
        }
    }

    function toggleVisibility() {
        if (isHiddenByUser()) show(true);
        else hide(true);
    }

    window.addEventListener('DOMContentLoaded', sync);
    window.addEventListener('load', () => setTimeout(sync, 180));
    window.addEventListener('resize', sync, { passive: true });
    window.addEventListener('mcqs:routechange', sync);

    return { isHiddenByUser, sync, hide, show, toggleVisibility };
})();

function syncAllInstallButtonsUI() {
    if (window.McqsInstallDock && typeof window.McqsInstallDock.sync === 'function') {
        window.McqsInstallDock.sync();
    }
}
window.syncAllInstallButtonsUI = syncAllInstallButtonsUI;

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    // If Chromium fires beforeinstallprompt, the app is not currently installed (e.g. user uninstalled it)
    clearPwaInstalledLocally();
    syncAllInstallButtonsUI();
});

window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    markPwaInstalledLocally('appinstalled_event');
    syncAllInstallButtonsUI();
    const confirmModal = document.getElementById('mcqsAlreadyInstalledModal');
    if (confirmModal) confirmModal.style.display = 'none';
    showNotification('✅ MCQsPrep App installed! The latest version is ready on your device.');
});

window.openPcManualInstallGuide = function(isReinstallReplace = false) {
    let modal = document.getElementById('mcqsAlreadyInstalledModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'mcqsAlreadyInstalledModal';
        modal.style.cssText = 'position:fixed; inset:0; background:rgba(5,8,17,0.78); backdrop-filter:blur(8px); z-index:99999; display:none; align-items:center; justify-content:center; padding:16px; box-sizing:border-box;';
        modal.addEventListener('click', () => { modal.style.display = 'none'; });
        document.body.appendChild(modal);
    }

    const isWhiteMobWeb = document.body.classList.contains('mcqs-mobile-web-mode');
    const cardBg = isWhiteMobWeb ? '#ffffff' : 'linear-gradient(155deg, #121a2d 0%, #090d18 100%)';
    const cardBorder = isWhiteMobWeb ? '#cbd5e1' : 'rgba(16, 185, 129, 0.45)';
    const titleCol = isWhiteMobWeb ? '#0f172a' : '#ffffff';
    const subCol = isWhiteMobWeb ? '#475569' : '#94a3b8';
    const boxBg = isWhiteMobWeb ? '#f8fafc' : '#0b101d';
    const boxBorder = isWhiteMobWeb ? '#e2e8f0' : 'rgba(255,255,255,0.1)';

    modal.innerHTML = `
        <div onclick="event.stopPropagation()" style="width:100%; max-width:420px; background:${cardBg}; border:1.5px solid ${cardBorder}; border-radius:18px; padding:22px 20px; box-shadow:0 24px 60px rgba(0,0,0,0.45); color:${titleCol}; box-sizing:border-box;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                <h3 style="margin:0; font-size:17px; font-weight:900; color:${titleCol};">${isReinstallReplace ? '🔄 Old App Replaced with Latest Build!' : '💻 Install MCQsPrep on PC'}</h3>
                <button type="button" onclick="document.getElementById('mcqsAlreadyInstalledModal').style.display='none'" style="background:${boxBg}; border:1px solid ${boxBorder}; color:${subCol}; width:30px; height:30px; border-radius:8px; cursor:pointer; font-weight:800;">✕</button>
            </div>
            <p style="margin:0 0 14px 0; font-size:13px; color:${subCol}; line-height:1.55;">
                ${isReinstallReplace
                    ? 'Your installed MCQsPrep app cache and files have been refreshed and replaced with the latest version automatically. To force-recreate the shortcut icon, follow the step below:'
                    : 'Install MCQsPrep as a standalone desktop app on Windows, Mac, or Linux:'}
            </p>
            <div style="background:${boxBg}; border:1px solid ${boxBorder}; border-radius:11px; padding:12px 14px; font-size:12.5px; color:${titleCol}; line-height:1.55; margin-bottom:16px;">
                <div><b>Chrome / Edge / Brave:</b> Click the <b>Install (⊕)</b> icon in the right side of the address bar, or open <b>⋮ Menu → Cast, save, and share → Install MCQsPrep</b>.</div>
                <div style="margin-top:6px; color:${subCol}; font-size:11.5px;">Because the app uses a unified ID, reinstalling automatically replaces the previous shortcut without duplicates.</div>
            </div>
            <div style="display:flex; gap:10px;">
                <button type="button" onclick="document.getElementById('mcqsAlreadyInstalledModal').style.display='none'; window.location.reload();" style="flex:1; background:linear-gradient(135deg, #10b981, #059669); color:#ffffff; border:none; border-radius:10px; padding:11px; font-size:13px; font-weight:800; cursor:pointer;">✅ Done &amp; Refresh</button>
            </div>
        </div>
    `;
    modal.style.display = 'flex';
};

async function executePwaReinstallAndReplace() {
    const confirmBtn = document.getElementById('mcqsConfirmReinstallBtn');
    if (confirmBtn) {
        confirmBtn.disabled = true;
        confirmBtn.innerText = '🔄 Replacing Old App...';
    }

    try {
        // 1. Purge old PWA asset caches (never touches user progress/bookmarks/auth in localStorage)
        if ('caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map(k => caches.delete(k)));
        }

        // 2. Force-update Service Worker so the installed app immediately replaces old files
        if ('serviceWorker' in navigator) {
            const reg = await navigator.serviceWorker.getRegistration();
            if (reg) {
                await reg.update().catch(() => {});
                if (reg.waiting) {
                    reg.waiting.postMessage({ type: 'SKIP_WAITING' });
                }
            } else {
                await navigator.serviceWorker.register('/sw.js').catch(() => {});
            }
        }
    } catch (e) {}

    const modal = document.getElementById('mcqsAlreadyInstalledModal');
    if (modal) modal.style.display = 'none';

    // 3. Trigger native install prompt if the browser exposes one (replaces existing app via matching manifest id)
    if (deferredPrompt) {
        try {
            deferredPrompt.prompt();
            const choiceResult = await deferredPrompt.userChoice;
            if (choiceResult && choiceResult.outcome === 'accepted') {
                markPwaInstalledLocally('reinstalled_prompt');
                showNotification('🎉 Reinstalling MCQsPrep! The new install will replace the old app.');
            }
            deferredPrompt = null;
            syncAllInstallButtonsUI();
            return;
        } catch (e) {}
    }

    // 4. If browser suppresses duplicate prompt because the identical app is already installed:
    //    the old app's cache & service worker are now replaced with the latest version.
    showNotification('✅ Old app replaced with the latest version!');
    if (window.innerWidth <= 860 && typeof window.openUniversalInstallGuideModal === 'function') {
        window.openUniversalInstallGuideModal();
    } else {
        window.openPcManualInstallGuide(true);
    }
}
window.executePwaReinstallAndReplace = executePwaReinstallAndReplace;

function openAlreadyInstalledConfirmModal() {
    let modal = document.getElementById('mcqsAlreadyInstalledModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'mcqsAlreadyInstalledModal';
        modal.style.cssText = 'position:fixed; inset:0; background:rgba(5,8,17,0.78); backdrop-filter:blur(8px); z-index:99999; display:none; align-items:center; justify-content:center; padding:16px; box-sizing:border-box;';
        modal.addEventListener('click', () => { modal.style.display = 'none'; });
        document.body.appendChild(modal);
    }

    const isWhiteMobWeb = document.body.classList.contains('mcqs-mobile-web-mode');
    const cardBg = isWhiteMobWeb ? '#ffffff' : 'linear-gradient(155deg, #121a2d 0%, #090d18 100%)';
    const cardBorder = isWhiteMobWeb ? '#cbd5e1' : 'rgba(253, 184, 19, 0.48)';
    const titleCol = isWhiteMobWeb ? '#0f172a' : '#ffffff';
    const descCol = isWhiteMobWeb ? '#475569' : '#94a3b8';
    const noticeBg = isWhiteMobWeb ? '#eff6ff' : 'rgba(16, 185, 129, 0.1)';
    const noticeBorder = isWhiteMobWeb ? '#bfdbfe' : 'rgba(16, 185, 129, 0.4)';
    const noticeCol = isWhiteMobWeb ? '#1e40af' : '#d1fae5';
    const cancelBg = isWhiteMobWeb ? '#f1f5f9' : 'rgba(255,255,255,0.07)';
    const cancelBorder = isWhiteMobWeb ? '#cbd5e1' : 'rgba(255,255,255,0.16)';
    const cancelCol = isWhiteMobWeb ? '#0f172a' : '#f8fafc';
    const confirmBg = isWhiteMobWeb ? 'linear-gradient(135deg, #2563eb, #1d4ed8)' : 'linear-gradient(135deg, #fdb813, #f59e0b)';
    const confirmCol = isWhiteMobWeb ? '#ffffff' : '#000000';

    modal.innerHTML = `
        <div onclick="event.stopPropagation()" style="width:100%; max-width:410px; background:${cardBg}; border:1.5px solid ${cardBorder}; border-radius:18px; padding:24px 20px; text-align:center; box-shadow:0 24px 60px rgba(0,0,0,0.45); color:${titleCol}; box-sizing:border-box;">
            <div style="width:54px; height:54px; border-radius:16px; background:rgba(16,185,129,0.16); border:1.5px solid rgba(16,185,129,0.45); display:flex; align-items:center; justify-content:center; font-size:28px; margin:0 auto 12px auto;">✅</div>
            <h3 style="margin:0 0 8px 0; font-size:19px; font-weight:900; color:${titleCol};">App Already Installed!</h3>
            <p style="margin:0 0 14px 0; font-size:13.5px; color:${descCol}; line-height:1.55;">
                MCQsPrep is already installed on your device. Are you sure you want to install it again?
            </p>
            <div style="background:${noticeBg}; border:1px solid ${noticeBorder}; border-radius:11px; padding:10px 12px; font-size:12px; color:${noticeCol}; line-height:1.45; margin-bottom:18px; text-align:left;">
                🔄 <b>Auto-Replace Enabled:</b> Reinstalling will automatically replace &amp; update your old app with the latest version while keeping your account, progress &amp; bookmarks safe.
            </div>
            <div style="display:flex; gap:10px;">
                <button type="button" onclick="document.getElementById('mcqsAlreadyInstalledModal').style.display='none'" style="flex:1; background:${cancelBg}; border:1px solid ${cancelBorder}; color:${cancelCol}; border-radius:11px; padding:11px 12px; font-size:13px; font-weight:800; cursor:pointer; font-family:inherit;">Cancel</button>
                <button type="button" id="mcqsConfirmReinstallBtn" onclick="executePwaReinstallAndReplace()" style="flex:1.45; background:${confirmBg}; border:none; color:${confirmCol}; border-radius:11px; padding:11px 12px; font-size:13px; font-weight:900; cursor:pointer; font-family:inherit;">Yes, Reinstall &amp; Replace</button>
            </div>
        </div>
    `;
    modal.style.display = 'flex';
}
window.openAlreadyInstalledConfirmModal = openAlreadyInstalledConfirmModal;

async function installPWA() {
    const alreadyInstalled = await detectIfPwaAlreadyInstalled();
    if (alreadyInstalled) {
        openAlreadyInstalledConfirmModal();
        return;
    }

    if (deferredPrompt) {
        deferredPrompt.prompt();
        const choiceResult = await deferredPrompt.userChoice;
        if (choiceResult && choiceResult.outcome === 'accepted') {
            markPwaInstalledLocally('prompt_accepted');
            syncAllInstallButtonsUI();
        }
        deferredPrompt = null;
        return;
    }

    if (window.innerWidth <= 860 && typeof window.openUniversalInstallGuideModal === 'function') {
        window.openUniversalInstallGuideModal();
    } else {
        window.openPcManualInstallGuide(false);
    }
}

// Run automatic installed-app detection on startup & whenever user returns to the tab
window.addEventListener('DOMContentLoaded', () => {
    detectIfPwaAlreadyInstalled();
});
window.addEventListener('load', () => {
    setTimeout(detectIfPwaAlreadyInstalled, 300);
});
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
        detectIfPwaAlreadyInstalled();
    }
});

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(err => console.log('SW Setup Failed:', err));
    });
}

// ==========================================
// SEAMLESS 3D OPENING ANIMATION (INSTALLED MOBILE APP ONLY)
// ==========================================
function isInstalledMobileApp() {
    return (
        window.matchMedia('(display-mode: standalone)').matches ||
        window.matchMedia('(display-mode: fullscreen)').matches ||
        window.navigator.standalone === true ||
        document.referrer.includes('android-app://')
    );
}

function launch3DInstalledAppSplash() {
    if (!isInstalledMobileApp()) return;
    if (window.__mcqsSplashMounted) return;
    window.__mcqsSplashMounted = true;

    const mountSplash = () => {
        if (document.getElementById('pwa-3d-splash-screen')) return;

        const splash = document.createElement('div');
        splash.id = 'pwa-3d-splash-screen';
        splash.innerHTML = `
            <div class="splash-nebula-bg"></div>
            <div class="splash-ambient-glow"></div>

            <!-- Locked at exact 50% X, 50% Y screen center so the OS launch icon morphs in-place without jumping -->
            <div class="splash-3d-center-anchor">
                <div class="splash-3d-assembly">
                    <div class="splash-gyro-ring ring-gold"></div>
                    <div class="splash-gyro-ring ring-cyan"></div>
                    <div class="splash-gyro-ring ring-rose"></div>
                    <div class="splash-3d-core-card">
                        <div class="splash-core-sheen"></div>
                        <img src="/icon-512.png" alt="MCQsPrep" class="splash-3d-logo" onerror="this.src='/icon-192.png'">
                    </div>
                </div>
            </div>

            <div class="splash-brand-block">
                <h1 class="splash-brand-title">MCQs<span>Prep</span><b class="splash-dot">.</b></h1>
                <div class="splash-brand-subtitle" id="splash-status-text">SYNCING EXAM ENGINE...</div>
                <div class="splash-loader-track">
                    <div class="splash-loader-fill" id="splash-loader-bar"></div>
                </div>
            </div>
        `;
        document.body.appendChild(splash);

        // Hold the 3D splash until BOTH:
        // 1) Minimum 1.35s 3D animation showcase completes
        // 2) 100% of Firestore topics, sidebar links, user profile & dashboard DOM are rendered behind the splash
        // (with a 3.0s max safety cap for offline/weak connections)
        const minAnimationTime = new Promise(r => setTimeout(r, 1350));
        const dataLoadWithTimeout = Promise.race([
            window.appContentReadyPromise,
            new Promise(r => setTimeout(r, 3000))
        ]);

        Promise.all([minAnimationTime, dataLoadWithTimeout]).then(() => {
            window.updateSplashProgress(100, 'WORKSPACE READY');
            const statusText = document.getElementById('splash-status-text');
            if (statusText) statusText.style.color = '#10b981';

            // Wait 1 frame for the browser to paint the final dashboard behind the splash, then 3D zoom-out
            requestAnimationFrame(() => {
                setTimeout(() => {
                    splash.classList.add('splash-exit-3d');
                    setTimeout(() => {
                        if (splash && splash.parentNode) splash.parentNode.removeChild(splash);
                    }, 520);
                }, 120);
            });
        });
    };

    if (document.body) {
        mountSplash();
    } else {
        document.addEventListener('readystatechange', () => {
            if (document.body) mountSplash();
        });
    }
}

// Upper Back Button Visibility & Smart Action Logic + Clean Install Button Upgrade
function handlePCBackButton() {
    const backBtn = document.querySelector('.pc-back-btn');
    if (backBtn) {
        backBtn.onclick = function(e) {
            e.preventDefault();
            e.stopPropagation();
            if (typeof goBack === 'function') goBack();
            else window.history.back();
        };

        const isHome = (window.McqsRouter && typeof window.McqsRouter.isHome === 'function')
            ? window.McqsRouter.isHome()
            : ((window.location.pathname === '/' || window.location.pathname === '/index.html') &&
               (!window.location.hash || window.location.hash === '#/' || window.location.hash === '#/home'));

        backBtn.style.display = isHome ? 'none' : 'flex';
    }

    const mobInstall = document.getElementById('installAppBtnMobile');
    if (mobInstall && !mobInstall.dataset.upgraded) {
        mobInstall.dataset.upgraded = 'true';
        mobInstall.innerHTML = `<span style="font-size:13px;">⬇</span> <span>Install App</span>`;
    }
    const pcInstall = document.getElementById('installAppBtn');
    if (pcInstall && !pcInstall.dataset.upgraded) {
        pcInstall.dataset.upgraded = 'true';
        pcInstall.innerHTML = `<span style="font-size:13px;">⬇</span> <span>Install App</span>`;
    }
}
window.addEventListener('hashchange', handlePCBackButton);
window.addEventListener('popstate', handlePCBackButton);
window.addEventListener('mcqs:routechange', handlePCBackButton);
window.addEventListener('DOMContentLoaded', handlePCBackButton);

const styleSheet = document.createElement('style');
styleSheet.innerHTML = `
    @keyframes fadeSlideUp { 0% { transform: translateY(15px); opacity: 0; } 100% { transform: translateY(0); opacity: 1; } }
    .page-transition { animation: fadeSlideUp 0.28s cubic-bezier(0.25, 1, 0.5, 1) forwards; }

    /* Disable fadeSlideUp flicker while the 3D splash screen is pre-rendering the dashboard */
    body:has(#pwa-3d-splash-screen) .page-transition {
        animation: none !important;
        opacity: 1 !important;
        transform: none !important;
    }

    /* =====================================================
       🌌 SEAMLESS CENTER-LOCKED 3D SPLASH SCREEN ANIMATION
       ===================================================== */
    #pwa-3d-splash-screen {
        position: fixed;
        inset: 0;
        width: 100vw;
        height: 100vh;
        background-color: #000000;
        z-index: 999999;
        overflow: hidden;
        perspective: 1200px;
        -webkit-user-select: none;
        user-select: none;
        transition: opacity 0.48s cubic-bezier(0.22, 1, 0.36, 1), transform 0.52s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .splash-nebula-bg {
        position: absolute;
        inset: 0;
        background: radial-gradient(circle at 50% 50%, #0f1b38 0%, #050811 68%, #000000 100%);
        opacity: 0;
        animation: splashNebulaBloom 0.45s ease-out forwards;
    }
    #pwa-3d-splash-screen.splash-exit-3d {
        opacity: 0;
        transform: scale(1.15);
        pointer-events: none;
    }
    .splash-ambient-glow {
        position: absolute;
        top: 50%;
        left: 50%;
        width: 340px;
        height: 340px;
        margin-top: -170px;
        margin-left: -170px;
        border-radius: 50%;
        background: radial-gradient(circle, rgba(253, 184, 19, 0.25) 0%, rgba(56, 189, 248, 0.16) 45%, transparent 72%);
        filter: blur(26px);
        animation: splashAmbientPulse 2.0s ease-in-out infinite alternate;
    }
    /* Exact Dead-Center Anchor (50% X, 50% Y) to match Android OS Boot Icon Position */
    .splash-3d-center-anchor {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        transform-style: preserve-3d;
    }
    .splash-3d-assembly {
        position: relative;
        width: 220px;
        height: 220px;
        display: flex;
        align-items: center;
        justify-content: center;
        transform-style: preserve-3d;
    }
    /* 3D Gyroscopic Orbital Rings */
    .splash-gyro-ring {
        position: absolute;
        inset: 0;
        border-radius: 50%;
        transform-style: preserve-3d;
        pointer-events: none;
    }
    .splash-gyro-ring.ring-gold {
        border: 2.5px solid transparent;
        border-top-color: #fdb813;
        border-bottom-color: rgba(253, 184, 19, 0.6);
        box-shadow: 0 0 24px rgba(253, 184, 19, 0.42), inset 0 0 15px rgba(253, 184, 19, 0.22);
        animation: gyroIgniteGold 2.2s linear infinite;
    }
    .splash-gyro-ring.ring-cyan {
        inset: 14px;
        border: 2.5px solid transparent;
        border-left-color: #38bdf8;
        border-right-color: rgba(56, 189, 248, 0.6);
        box-shadow: 0 0 24px rgba(56, 189, 248, 0.42), inset 0 0 15px rgba(56, 189, 248, 0.22);
        animation: gyroIgniteCyan 1.85s linear infinite;
    }
    .splash-gyro-ring.ring-rose {
        inset: 28px;
        border: 1.5px dashed rgba(244, 63, 94, 0.7);
        box-shadow: 0 0 18px rgba(244, 63, 94, 0.3);
        animation: gyroIgniteRose 2.8s linear infinite;
    }
    /* Central 3D Medallion — Morphs directly from the 128px square OS icon into a 3D floating card */
    .splash-3d-core-card {
        position: relative;
        width: 124px;
        height: 124px;
        border-radius: 26px;
        background: #1c2229;
        border: 2px solid rgba(253, 184, 19, 0.85);
        box-shadow:
            0 22px 48px rgba(0, 0, 0, 0.92),
            0 0 34px rgba(253, 184, 19, 0.42),
            inset 0 0 18px rgba(56, 189, 248, 0.25);
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        transform: translateZ(50px);
        animation: splashCoreMorph3D 2.1s ease-in-out infinite;
    }
    .splash-core-sheen {
        position: absolute;
        top: -60%;
        left: -120%;
        width: 80%;
        height: 220%;
        background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.38), transparent);
        transform: rotate(30deg);
        z-index: 2;
        pointer-events: none;
        animation: splashLightSweep 1.5s ease-in-out infinite;
    }
    .splash-3d-logo {
        width: 100%;
        height: 100%;
        object-fit: cover;
        transform: scale(1.04);
    }
    /* Positioned below the center anchor so it never shifts the center icon */
    .splash-brand-block {
        position: absolute;
        top: calc(50% + 132px);
        left: 50%;
        transform: translateX(-50%);
        width: 90vw;
        max-width: 340px;
        text-align: center;
    }
    .splash-brand-title {
        margin: 0;
        font-size: 31px;
        font-weight: 900;
        letter-spacing: 0.8px;
        color: #ffffff;
        text-shadow: 0 8px 25px rgba(0, 0, 0, 0.85), 0 0 18px rgba(255, 255, 255, 0.15);
    }
    .splash-brand-title span {
        color: #fdb813;
        text-shadow: 0 0 20px rgba(253, 184, 19, 0.55);
    }
    .splash-brand-title .splash-dot {
        color: #38bdf8;
    }
    .splash-brand-subtitle {
        margin-top: 7px;
        font-size: 10px;
        font-weight: 800;
        letter-spacing: 2.8px;
        color: #94a3b8;
        text-transform: uppercase;
        transition: color 0.2s ease;
    }
    .splash-loader-track {
        width: 185px;
        height: 4.5px;
        background: rgba(255, 255, 255, 0.09);
        border-radius: 999px;
        margin: 16px auto 0 auto;
        overflow: hidden;
        border: 1px solid rgba(255, 255, 255, 0.08);
    }
    .splash-loader-fill {
        height: 100%;
        width: 28%;
        border-radius: 999px;
        background: linear-gradient(90deg, #fdb813 0%, #38bdf8 55%, #10b981 100%);
        box-shadow: 0 0 14px rgba(253, 184, 19, 0.85);
        transition: width 0.25s cubic-bezier(0.22, 1, 0.36, 1);
    }

    @keyframes splashNebulaBloom {
        0% { opacity: 0; }
        100% { opacity: 1; }
    }
    @keyframes gyroIgniteGold {
        0% { transform: rotateX(64deg) rotateY(18deg) rotateZ(0deg); }
        100% { transform: rotateX(64deg) rotateY(18deg) rotateZ(360deg); }
    }
    @keyframes gyroIgniteCyan {
        0% { transform: rotateX(22deg) rotateY(66deg) rotateZ(360deg); }
        100% { transform: rotateX(22deg) rotateY(66deg) rotateZ(0deg); }
    }
    @keyframes gyroIgniteRose {
        0% { transform: rotateX(-52deg) rotateY(-35deg) rotateZ(0deg); }
        100% { transform: rotateX(-52deg) rotateY(-35deg) rotateZ(360deg); }
    }
    @keyframes splashCoreMorph3D {
        0% { transform: translateZ(10px) rotateY(0deg) rotateX(0deg); }
        50% { transform: translateZ(60px) rotateY(14deg) rotateX(-10deg); }
        100% { transform: translateZ(10px) rotateY(0deg) rotateX(0deg); }
    }
    @keyframes splashLightSweep {
        0% { left: -120%; }
        55%, 100% { left: 160%; }
    }
    @keyframes splashAmbientPulse {
        0% { transform: scale(0.85); opacity: 0.55; }
        100% { transform: scale(1.15); opacity: 1; }
    }
    
    /* Permanently hide duplicate bottom back button container */
    #dynamic-back-container { display: none !important; }

    /* Hide Ask AI Floating Button on Custom Practice & Active Quiz screens */
    body.hide-ai-btn #ai-floating-btn { display: none !important; }

    /* Keep upper back button accessible on both desktop and mobile when inside pages */
    .pc-back-btn.hide-on-mobile { display: flex; }

    /* 🔆 FIX DARK BUTTONS EVERYWHERE (Authenticate, + Create Folder, Submit, Upload, Modals) */
    #loginBtn,
    #submitFeedbackBtn,
    .btn-yellow-glow,
    .btn-exam[style*="background-color: var(--primary-yellow)"],
    .btn-exam[style*="background-color:var(--primary-yellow)"],
    .btn-exam[style*="background: var(--primary-yellow)"],
    .btn-exam[style*="background:var(--primary-yellow)"] {
        background: linear-gradient(135deg, #fdb813 0%, #f59e0b 100%) !important;
        color: #050811 !important;
        font-weight: 800 !important;
        border: 1px solid rgba(253, 184, 19, 0.85) !important;
        box-shadow: 0 4px 18px rgba(253, 184, 19, 0.38) !important;
        opacity: 1 !important;
    }
    #loginBtn:hover,
    #submitFeedbackBtn:hover,
    .btn-yellow-glow:hover,
    .btn-exam[style*="background-color: var(--primary-yellow)"]:hover,
    .btn-exam[style*="background-color:var(--primary-yellow)"]:hover,
    .btn-exam[style*="background: var(--primary-yellow)"]:hover,
    .btn-exam[style*="background:var(--primary-yellow)"]:hover {
        background: linear-gradient(135deg, #ffc738 0%, #fdb813 100%) !important;
        box-shadow: 0 6px 24px rgba(253, 184, 19, 0.58) !important;
        transform: translateY(-1px) !important;
    }

    #uploadBtn,
    .btn-green-glow,
    .btn-exam[style*="background-color: var(--correct-green)"],
    .btn-exam[style*="background-color:var(--correct-green)"],
    .btn-exam[style*="background: var(--correct-green)"],
    .btn-exam[style*="background:var(--correct-green)"] {
        background: linear-gradient(135deg, #10b981 0%, #059669 100%) !important;
        color: #ffffff !important;
        font-weight: 800 !important;
        border: 1px solid rgba(16, 185, 129, 0.8) !important;
        box-shadow: 0 4px 18px rgba(16, 185, 129, 0.35) !important;
        opacity: 1 !important;
    }

    /* Design System 2.0: Calm Fallback Tiles & Links (Zero Neon Outer Glows) */
    :root[data-theme="dark"] .card.setup-hero-card {
        border: 1px solid var(--accent-border);
        border-left: 3.5px solid var(--accent-primary);
        background: var(--bg-card);
    }
    :root[data-theme="dark"] .category-tile:not(.mcqs-modern-subtopic-card) {
        background: var(--bg-card);
        border: 1px solid var(--border-subtle);
        border-left: 3px solid var(--topic-color, var(--accent-primary));
        border-radius: var(--radius-card);
    }
    :root[data-theme="dark"] .category-tile:not(.mcqs-modern-subtopic-card):hover {
        border-color: var(--border-strong);
        transform: translateY(-2px);
    }
    :root[data-theme="dark"] .action-link {
        background: var(--bg-card);
        border: 1px solid var(--border-subtle);
        border-left: 3px solid var(--topic-color, var(--accent-primary));
        border-radius: var(--radius-sub);
        margin-bottom: 10px;
    }
    
    #gemini-chat-history::-webkit-scrollbar { width: 6px; }
    #gemini-chat-history::-webkit-scrollbar-track { background: transparent; }
    #gemini-chat-history::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.2); border-radius: 10px; }
    #gemini-chat-history::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.4); }
    
    .ai-chat-bubble { overflow-wrap: break-word; word-wrap: break-word; word-break: break-word; max-width: 100%; box-sizing: border-box; }
    .ai-chat-bubble p { margin-top: 0; max-width: 100%; overflow-wrap: break-word; }
    .katex-display { max-width: 100%; overflow-x: auto; overflow-y: hidden; padding-bottom: 8px; margin: 10px 0; }
    .katex-display::-webkit-scrollbar { height: 4px; }
    .katex-display::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.3); border-radius: 4px; }
    
    #ai-floating-btn { -webkit-user-select: none; -ms-user-select: none; user-select: none; touch-action: none; }
    .bookmarked { background: rgba(253, 184, 19, 0.2) !important; color: var(--primary-yellow) !important; border-color: var(--primary-yellow) !important; }
    
    .badge-path { background: rgba(253, 184, 19, 0.12); color: var(--primary-yellow); padding: 4px 10px; border-radius: 6px; font-size: 11px; font-weight: 700; border: 1px solid rgba(253, 184, 19, 0.25); display: inline-block; }

    /* Custom Practice Wide Desktop & Responsive Mobile Layout */
    .cw-wide-card { max-width: 1180px; width: 100%; margin: 0 auto; padding: 32px 36px; box-sizing: border-box; }
    .cw-exam-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 16px; }
    .cw-multi-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px; max-height: 280px; overflow-y: auto; padding: 14px; background: #080d17; border: 1px solid var(--border-color); border-radius: 12px; }
    .cw-check-card { display: flex; align-items: center; gap: 10px; padding: 12px 14px; background: linear-gradient(145deg, var(--topic-bg, rgba(255,255,255,0.03)) 0%, #0d1527 85%); border: 1px solid var(--topic-border, var(--border-color)); box-shadow: 0 2px 10px var(--topic-glow, transparent); border-radius: 10px; cursor: pointer; font-size: 13.5px; font-weight: 600; color: #d1d5db; transition: 0.2s; user-select: none; box-sizing: border-box; }
    .cw-check-card:hover { border-color: var(--topic-color, rgba(253, 184, 19, 0.6)); color: #fff; background: #111d35; }
    .cw-check-card.selected { background: linear-gradient(145deg, var(--topic-bg, rgba(253,184,19,0.18)) 0%, rgba(17, 29, 53, 0.95) 85%); border-color: var(--topic-color, var(--primary-yellow)); color: #fff; box-shadow: 0 0 14px var(--topic-glow, rgba(253, 184, 19, 0.25)); }
    .cw-check-card input[type="checkbox"] { accent-color: var(--primary-yellow); width: 17px; height: 17px; margin: 0; cursor: pointer; flex-shrink: 0; }

    /* Live Chapter Search Bar & Suggestions Dropdown */
    .cw-chapter-search-wrap { position: relative; margin-bottom: 12px; }
    .cw-chapter-search-input { width: 100%; padding: 12px 38px 12px 14px !important; margin-bottom: 0 !important; border-radius: 10px !important; background: #080d17 !important; border: 1px solid var(--border-color) !important; color: #fff !important; font-size: 13.5px !important; box-sizing: border-box; }
    .cw-chapter-search-input:focus { border-color: var(--primary-yellow) !important; }
    .cw-chapter-suggestions { display: none; position: absolute; top: calc(100% + 6px); left: 0; right: 0; background: #0d1527; border: 1px solid var(--primary-yellow); border-radius: 10px; max-height: 230px; overflow-y: auto; z-index: 2500; box-shadow: 0 12px 30px rgba(0,0,0,0.85); }
    .cw-chapter-sug-item { padding: 11px 16px; border-bottom: 1px solid rgba(255,255,255,0.05); cursor: pointer; display: flex; justify-content: space-between; align-items: center; font-size: 13px; color: #fff; transition: 0.15s; }
    .cw-chapter-sug-item:hover { background: rgba(253, 184, 19, 0.12); }

    @media (max-width: 768px) {
        .cw-wide-card { padding: 18px 14px !important; }
        .cw-exam-grid { grid-template-columns: 1fr; gap: 12px; }
        .cw-multi-grid { grid-template-columns: 1fr; max-height: 230px; padding: 10px; gap: 8px; }
        .cw-check-card { padding: 11px 12px; font-size: 13px; }
    }

    #notification {
        position: fixed !important;
        top: 20px !important;
        bottom: auto !important;
        left: 50% !important;
        transform: translateX(-50%) !important;
        background: #1a1a24 !important;
        color: #fdb813 !important;
        padding: 12px 24px !important;
        border-radius: 8px !important;
        border: 1px solid rgba(253, 184, 19, 0.3) !important;
        font-weight: 500 !important;
        font-size: 14px !important;
        z-index: 99999 !important;
        box-shadow: 0 8px 24px rgba(0,0,0,0.6) !important;
        text-align: center !important;
        width: max-content !important;
        max-width: 90vw !important;
        pointer-events: none !important;
    }
`;
document.head.appendChild(styleSheet);

// Mount the 3D splash screen immediately
launch3DInstalledAppSplash();

function formatTextWithMath(text) {
    if (!text) return "";
    text = text.replace(/\\\n/g, '\n');
    text = text.replace(/\\text\{([^{}]+)_([^{}]+)\}/g, '\\text{$1}_$2');
    text = text.replace(/\\text\{([^{}]+)\^([^{}]+)\}/g, '\\text{$1}^$2');

    const mathSnippets = [];
    let processedText = text.replace(/(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\$[\s\S]*?\$|\\\([\s\S]*?\\\))/g, function(match) {
        if (match.startsWith('$') && !match.startsWith('$$')) {
            match = match.replace(/\n/g, ' ');
        } else if (match.startsWith('\\(')) {
            match = match.replace(/\n/g, ' ');
        }
        mathSnippets.push(match);
        return `@@MATH_SPAWN_${mathSnippets.length - 1}@@`;
    });
    
    let html = (typeof marked !== 'undefined' && marked.parse) ? marked.parse(processedText) : processedText.replace(/\n/g, '<br>');
    
    mathSnippets.forEach((snippet, i) => {
        html = html.replace(`@@MATH_SPAWN_${i}@@`, () => snippet);
    });
    return typeof window.sanitizeHtml === 'function' ? window.sanitizeHtml(html) : html;
}

const firebaseConfig = { 
    apiKey: "AIzaSyDuletjxV1THjWvWLvO0XqB_z5xBBXLwL8", 
    authDomain: "mcqsprep.firebaseapp.com", 
    projectId: "mcqsprep", 
    storageBucket: "mcqsprep.firebasestorage.app", 
    messagingSenderId: "920181103186", 
    appId: "1:920181103186:web:14c2ba261d4a6163db5d8b" 
};

if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}

// Milestone P6: Firebase App Check — Google Cloud Fraud Defense (reCAPTCHA Enterprise)
window.MCQS_RECAPTCHA_ENTERPRISE_SITE_KEY = '6LeUVVEuAAAAAA1PWU-jGt8KR6ttNT9_3RCL4tOu';
try {
    if (
        window.MCQS_RECAPTCHA_ENTERPRISE_SITE_KEY &&
        !/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname) &&
        typeof firebase.appCheck === 'function' &&
        typeof firebase.appCheck.ReCaptchaEnterpriseProvider === 'function'
    ) {
        firebase.appCheck().activate(
            new firebase.appCheck.ReCaptchaEnterpriseProvider(window.MCQS_RECAPTCHA_ENTERPRISE_SITE_KEY),
            true
        );
    }
} catch (appCheckErr) {}

const db = firebase.firestore();
try {
    db.settings({
        ignoreUndefinedProperties: true,
        merge: true
    });
} catch (e) {}

const auth = firebase.auth();
try {
    auth.useDeviceLanguage();
    auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(() => {});
} catch (e) {}

const provider = new firebase.auth.GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });

// Centralized fresh ID token helper + background-tab wake refresh (Firebase v13.4.0)
let _lastTokenActivityMs = Date.now();
window.getFreshFirebaseIdToken = async function(forceRefresh = false) {
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) || null;
    if (!activeUser) return '';
    _lastTokenActivityMs = Date.now();
    return activeUser.getIdToken(Boolean(forceRefresh));
};

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && auth.currentUser) {
        const idleMs = Date.now() - _lastTokenActivityMs;
        if (idleMs > 45 * 60 * 1000) {
            _lastTokenActivityMs = Date.now();
            auth.currentUser.getIdToken(true).catch(() => {});
        }
    }
});

const CLOUDINARY_URL = "https://api.cloudinary.com/v1_1/h5gdez7a/auto/upload"; 
const CLOUDINARY_PRESET = "mcq_uploads"; 
const AI_WORKER_URL = "https://shy-waterfall-08a4.md-habibullah9957.workers.dev/";

const DEFAULT_APP_DATA = { 
    "NEET": { 
        "NCERT Book": {}, 
        "PYQs": {}, 
        "Practice Paper": {}, 
        "MCQs Practice": { 
            "Botany": {}, "Zoology": {}, "Physics": {}, 
            "Organic Chemistry": {}, "Physical Chemistry": {}, "Inorganic Chemistry": {} 
        }, 
        "Mock Test": {} 
    },
    "General Knowledge": {} 
};

let appData = JSON.parse(JSON.stringify(DEFAULT_APP_DATA));
let customTopicTypes = {};
let topicOverrides = { deletedPaths: [], editedPaths: {} };

window.sidebarConfig = {
    quickLinks: [],
    essentialPractice: []
};

window.customPracticeConfig = {
    exams: {}
};

// Instant 0ms LocalStorage State Hydration
try {
    const cachedBoot = JSON.parse(localStorage.getItem('mcqs_boot_cache_v1') || 'null');
    if (cachedBoot) {
        if (cachedBoot.appData) appData = cachedBoot.appData;
        if (cachedBoot.customTopicTypes) customTopicTypes = cachedBoot.customTopicTypes;
        if (cachedBoot.topicOverrides) topicOverrides = cachedBoot.topicOverrides;
        if (cachedBoot.sidebarConfig) window.sidebarConfig = cachedBoot.sidebarConfig;
        if (cachedBoot.customPracticeConfig) window.customPracticeConfig = cachedBoot.customPracticeConfig;
    }
} catch (e) {}

let currentUser = null; 
window.currentUser = null;
let currentPath = []; 
let dataLoaded = false; 
let userBookmarks = [];
window.activeHubSection = null;

let notifTimer = null;
function showNotification(message) { 
    const notif = document.getElementById('notification'); 
    if (!notif) return;
    notif.innerText = message; 
    notif.style.display = 'block'; 
    if (notifTimer) clearTimeout(notifTimer);
    notifTimer = setTimeout(() => { notif.style.display = 'none'; }, 4000); 
}

// ==========================================
// PHASE 2 PERFORMANCE: INDEXEDDB CACHE ENGINE & VERSIONED INVALIDATION
// ==========================================
window.McqsFastCache = (function() {
    const DB_NAME = 'mcqs_fast_cache_db_v1';
    const STORE_NAME = 'kv';
    const memFallback = new Map();
    let dbPromise = null;

    function openDB() {
        if (dbPromise) return dbPromise;
        dbPromise = new Promise((resolve) => {
            if (typeof indexedDB === 'undefined') { resolve(null); return; }
            try {
                const req = indexedDB.open(DB_NAME, 1);
                req.onupgradeneeded = (e) => {
                    const idb = e.target.result;
                    if (!idb.objectStoreNames.contains(STORE_NAME)) {
                        idb.createObjectStore(STORE_NAME, { keyPath: 'key' });
                    }
                };
                req.onsuccess = (e) => resolve(e.target.result);
                req.onerror = () => resolve(null);
            } catch (err) {
                resolve(null);
            }
        });
        return dbPromise;
    }

    async function get(key) {
        if (memFallback.has(key)) return memFallback.get(key);
        const idb = await openDB();
        if (!idb) return null;
        return new Promise((resolve) => {
            try {
                const tx = idb.transaction(STORE_NAME, 'readonly');
                const req = tx.objectStore(STORE_NAME).get(key);
                req.onsuccess = () => {
                    const rec = req.result || null;
                    if (rec) memFallback.set(key, rec);
                    resolve(rec);
                };
                req.onerror = () => resolve(null);
            } catch (e) { resolve(null); }
        });
    }

    async function set(key, data, version = 1) {
        const record = { key, data, version, savedAt: Date.now() };
        memFallback.set(key, record);
        const idb = await openDB();
        if (!idb) return false;
        return new Promise((resolve) => {
            try {
                const tx = idb.transaction(STORE_NAME, 'readwrite');
                tx.objectStore(STORE_NAME).put(record);
                tx.oncomplete = () => resolve(true);
                tx.onerror = () => resolve(false);
            } catch (e) { resolve(false); }
        });
    }

    async function remove(key) {
        memFallback.delete(key);
        const idb = await openDB();
        if (!idb) return;
        try {
            const tx = idb.transaction(STORE_NAME, 'readwrite');
            tx.objectStore(STORE_NAME).delete(key);
        } catch (e) {}
    }

    async function clearAll() {
        memFallback.clear();
        const idb = await openDB();
        if (!idb) return;
        try {
            const tx = idb.transaction(STORE_NAME, 'readwrite');
            tx.objectStore(STORE_NAME).clear();
        } catch (e) {}
    }

    return { get, set, remove, clearAll };
})();

window.getLiveCacheVersions = async function(forceRefresh = false) {
    const SESSION_KEY = 'mcqs_cache_versions_v2';
    const SESSION_TTL_MS = 10 * 60 * 1000; // Check Firestore at most once per 10 minutes (1 read)

    if (!forceRefresh) {
        try {
            const raw = sessionStorage.getItem(SESSION_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && parsed.fetchedAt && (Date.now() - parsed.fetchedAt) < SESSION_TTL_MS) {
                    return parsed.versions;
                }
            }
        } catch (e) {}
    }

    let versions = { contentVersion: 1, topicsVersion: 1, packsBuiltVersion: 0 };
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        try {
            const staleRaw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
            if (staleRaw) {
                const parsed = JSON.parse(staleRaw);
                if (parsed && parsed.versions) return parsed.versions;
            }
        } catch (e) {}
        return versions;
    }
    try {
        const docSnap = await db.collection('settings').doc('cache_versions').get();
        if (docSnap.exists && docSnap.data()) {
            const d = docSnap.data();
            versions = {
                contentVersion: Number(d.contentVersion) || 1,
                topicsVersion: Number(d.topicsVersion) || 1,
                packsBuiltVersion: Number(d.packsBuiltVersion) || 0
            };
        }
    } catch (e) {}

    try {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify({ versions, fetchedAt: Date.now() }));
    } catch (e) {}
    return versions;
};

window.bumpContentCacheVersion = async function() {
    if (typeof window.isCurrentUserAdmin !== 'function' || !window.isCurrentUserAdmin()) return;
    try {
        await db.collection('settings').doc('cache_versions').set({
            contentVersion: firebase.firestore.FieldValue.increment(1),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
        sessionStorage.removeItem('mcqs_cache_versions_v2');
    } catch (e) {}
};

// ==========================================
// PHASE 4.2: PYQ YEAR / NCERT PAGE TRUST BADGES & 1-DOC SRS CAPTURE ENGINE
// ==========================================
window.renderMcqsTrustBadgesHtml = function(q) {
    if (!q || typeof q !== 'object') return '';
    const pyq = String(q.pyqTag || '').trim();
    const ncert = String(q.ncertRef || '').trim();
    if (!pyq && !ncert) return '';

    const badges = [];
    if (pyq) {
        badges.push(`<span style="display:inline-flex; align-items:center; gap:5px; background:var(--status-warning-bg); color:var(--status-warning); border:1px solid var(--status-warning-border); padding:3px 10px; border-radius:999px; font-size:11px; font-weight:900; letter-spacing:0.2px;">🏆 ${window.escapeHtml(pyq)}</span>`);
    }
    if (ncert) {
        badges.push(`<span style="display:inline-flex; align-items:center; gap:5px; background:var(--status-info-bg); color:var(--status-info); border:1px solid var(--status-info-border); padding:3px 10px; border-radius:999px; font-size:11px; font-weight:800;">📖 ${window.escapeHtml(ncert)}</span>`);
    }
    return `<div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:10px;">${badges.join('')}</div>`;
};

window.getMcqsSrsDueCount = function() {
    try {
        const u = (typeof auth !== 'undefined' && auth.currentUser) || window.currentUser || null;
        const key = `mcqsprep_srs_queue_v1_${u ? u.uid : 'guest'}`;
        const map = JSON.parse(localStorage.getItem(key) || '{}');
        const now = Date.now();
        let due = 0, active = 0;
        Object.keys(map).forEach(id => {
            const it = map[id];
            if (!it || (Number(it.b) || 1) >= 5) return;
            active++;
            if ((Number(it.n) || 0) <= now) due++;
        });
        return { due, active };
    } catch (e) {
        return { due: 0, active: 0 };
    }
};

window.recordMcqsSrsBatch = async function(entries) {
    if (!Array.isArray(entries) || entries.length === 0) return;
    const INTERVALS = { 1: 1, 2: 3, 3: 7, 4: 21 };
    const DAY_MS = 24 * 60 * 60 * 1000;
    const u = (typeof auth !== 'undefined' && auth.currentUser) || window.currentUser || null;
    const uid = u ? u.uid : null;
    const localKey = `mcqsprep_srs_queue_v1_${uid || 'guest'}`;

    let map = {};
    try { map = JSON.parse(localStorage.getItem(localKey) || '{}') || {}; } catch (e) { map = {}; }

    const now = Date.now();
    let changed = false;

    entries.forEach(item => {
        if (!item || !item.id) return;
        const qId = String(item.id);
        const prev = map[qId];

        if (!item.isCorrect) {
            // Wrong answer: enter/reset to Box 1 (1-day spaced review) and increment lapse count
            map[qId] = {
                b: 1,
                n: now + (1 * DAY_MS),
                l: (Number(prev?.l) || 0) + 1,
                p: String(item.path || prev?.p || ''),
                s: now
            };
            changed = true;
        } else if (prev && (Number(prev.b) || 1) < 5) {
            // Correct answer on an existing SRS mistake: promote to next interval box
            const nextBox = Math.min(5, (Number(prev.b) || 1) + 1);
            const days = INTERVALS[nextBox] || 3650;
            map[qId] = {
                b: nextBox,
                n: now + (days * DAY_MS),
                l: Number(prev.l) || 0,
                p: String(item.path || prev.p || ''),
                s: now
            };
            changed = true;
        }
    });

    if (!changed) return;

    // Keep single-doc SRS map safely capped at 800 items (prune oldest mastered Box 5 entries first)
    const keys = Object.keys(map);
    if (keys.length > 800) {
        const masteredSorted = keys
            .filter(k => (Number(map[k]?.b) || 1) >= 5)
            .sort((a, b) => (Number(map[a]?.s) || 0) - (Number(map[b]?.s) || 0));
        let excess = keys.length - 800;
        for (let i = 0; i < masteredSorted.length && excess > 0; i++, excess--) {
            delete map[masteredSorted[i]];
        }
    }

    try { localStorage.setItem(localKey, JSON.stringify(map)); } catch (e) {}

    if (uid && typeof db !== 'undefined') {
        try {
            await db.collection('users').doc(uid).collection('srs_queue').doc('main').set({
                items: map,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: false });
        } catch (e) {}
    }
};

window.recordMcqsSrsOutcome = function(qId, isCorrect, pathStr = '') {
    if (!qId) return;
    return window.recordMcqsSrsBatch([{ id: qId, isCorrect: Boolean(isCorrect), path: pathStr }]);
};

// ==========================================
// PHASE 4.3: TRUE OFFLINE CHAPTER DOWNLOADS, DIAGRAM CACHE & AUTO-SYNC QUEUE
// ==========================================
// Paste your Firebase Console -> Project Settings -> Cloud Messaging -> Web Push VAPID Key here in Part 3:
window.MCQS_FCM_VAPID_KEY = 'BD6-bplgfIFlYzxmkoEgYfHN_y21NnlylrupsTXA_ClzWYa1zyXS4_LVDXzcdrfWW2SVoKFTiQ6c5F2djN6AKcM';
window.MCQS_OFFLINE_MEDIA_CACHE = 'mcqsprep-offline-media-v1';

const _OFFLINE_MANIFEST_KEY = 'mcqsprep_offline_chapters_manifest_v1';
const _OFFLINE_SYNC_QUEUE_KEY = 'mcqsprep_offline_sync_queue_v1';

window.getOfflineChaptersManifest = function() {
    try {
        const raw = localStorage.getItem(_OFFLINE_MANIFEST_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        return (parsed && typeof parsed === 'object') ? parsed : {};
    } catch (e) { return {}; }
};

function _saveOfflineChaptersManifest(manifestObj) {
    try { localStorage.setItem(_OFFLINE_MANIFEST_KEY, JSON.stringify(manifestObj || {})); } catch (e) {}
}

window.isChapterDownloadedOffline = function(pathStr) {
    if (!pathStr) return false;
    const m = window.getOfflineChaptersManifest();
    return Boolean(m[String(pathStr).trim()]);
};

function _extractDiagramUrlsFromMcqs(questions) {
    const urls = new Set();
    const imgSrcRe = /<img[^>]+src=["']([^"']+)["']/gi;
    (questions || []).forEach(q => {
        if (q && q.imageUrl && /^https?:\/\//i.test(q.imageUrl)) urls.add(q.imageUrl);
        ['question', 'explanation'].forEach(field => {
            const html = String(q?.[field] || '');
            let match;
            while ((match = imgSrcRe.exec(html)) !== null) {
                if (match[1] && /^https?:\/\//i.test(match[1])) urls.add(match[1]);
            }
        });
    });
    return Array.from(urls);
}

window.downloadChapterForOffline = async function(pathStr, opts = {}) {
    const targetPath = String(pathStr || '').trim();
    if (!targetPath) return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        if (typeof showNotification === 'function') showNotification('⚠️ Connect to the internet to download this chapter.');
        return false;
    }

    if (typeof showNotification === 'function') {
        showNotification(opts.isUpdate ? '🔄 Updating offline chapter...' : '⬇️ Downloading chapter & diagrams for offline use...');
    }

    try {
        const rootExam = targetPath.split(' > ')[0];
        let docs = [];

        // Reuse fast exam pack if available (0-3 reads)
        if (typeof window.getFastExamPoolForTools === 'function') {
            const pool = await window.getFastExamPoolForTools(rootExam, 0);
            const exact = [], child = [];
            (pool || []).forEach(item => {
                if (!item || (item.type && item.type !== 'mcq')) return;
                const p = String(item.path || '').trim();
                if (p === targetPath) exact.push(item);
                else if (p.startsWith(targetPath + ' > ')) child.push(item);
            });
            docs = exact.length > 0 ? exact : child;
        }

        // Direct bounded Firestore fallback
        if (docs.length === 0 && typeof db !== 'undefined') {
            const snap = await db.collection('content')
                .where('path', '>=', targetPath)
                .where('path', '<=', targetPath + '\uf8ff')
                .limit(350)
                .get();
            const exact = [], child = [];
            snap.forEach(doc => {
                const d = doc.data();
                if (!d.type || d.type === 'mcq') {
                    const p = String(d.path || '').trim();
                    if (p === targetPath) exact.push({ id: doc.id, ...d });
                    else if (p.startsWith(targetPath + ' > ')) child.push({ id: doc.id, ...d });
                }
            });
            docs = exact.length > 0 ? exact : child;
        }

        if (docs.length === 0) {
            if (typeof showNotification === 'function') showNotification('⚠️ No MCQs found in this chapter to download.');
            return false;
        }

        // 1. Save full MCQ JSON into dedicated persistent IndexedDB key
        if (window.McqsFastCache) {
            await window.McqsFastCache.set(`offline_chapter_v1::${targetPath}`, docs, Date.now());
        }

        // 2. Pre-cache all question/explanation diagrams into persistent SW media cache
        const imgUrls = _extractDiagramUrlsFromMcqs(docs);
        let cachedImgCount = 0;
        if (imgUrls.length > 0 && 'caches' in window) {
            try {
                const mediaCache = await caches.open(window.MCQS_OFFLINE_MEDIA_CACHE);
                await Promise.all(imgUrls.map(async (u) => {
                    try {
                        const existing = await mediaCache.match(u);
                        if (existing) { cachedImgCount++; return; }
                        const res = await fetch(u, { mode: 'no-cors' });
                        if (res) {
                            await mediaCache.put(u, res);
                            cachedImgCount++;
                        }
                    } catch (e) {}
                }));
            } catch (e) {}
        }

        // 3. Record in Offline Manifest
        const manifest = window.getOfflineChaptersManifest();
        manifest[targetPath] = {
            path: targetPath,
            questionCount: docs.length,
            imageCount: cachedImgCount,
            imageUrls: imgUrls,
            savedAt: Date.now()
        };
        _saveOfflineChaptersManifest(manifest);

        if (typeof showNotification === 'function') {
            showNotification(`✅ Saved Offline! ${docs.length} MCQs${cachedImgCount ? ` & ${cachedImgCount} diagrams` : ''} ready for Airplane Mode.`);
        }
        return true;
    } catch (err) {
        if (typeof showNotification === 'function') showNotification('❌ Offline download failed: ' + err.message);
        return false;
    }
};

window.getOfflineChapterQuestions = async function(pathStr) {
    const targetPath = String(pathStr || '').trim();
    if (!targetPath || !window.McqsFastCache) return null;
    try {
        const rec = await window.McqsFastCache.get(`offline_chapter_v1::${targetPath}`);
        if (rec && Array.isArray(rec.data) && rec.data.length > 0) return [...rec.data];
    } catch (e) {}
    return null;
};

window.removeOfflineChapter = async function(pathStr) {
    const targetPath = String(pathStr || '').trim();
    if (!targetPath) return;
    const manifest = window.getOfflineChaptersManifest();
    const entry = manifest[targetPath];
    delete manifest[targetPath];
    _saveOfflineChaptersManifest(manifest);

    if (window.McqsFastCache) {
        await window.McqsFastCache.remove(`offline_chapter_v1::${targetPath}`);
    }
    if (entry && Array.isArray(entry.imageUrls) && entry.imageUrls.length > 0 && 'caches' in window) {
        try {
            const mediaCache = await caches.open(window.MCQS_OFFLINE_MEDIA_CACHE);
            await Promise.all(entry.imageUrls.map(u => mediaCache.delete(u).catch(() => {})));
        } catch (e) {}
    }
    if (typeof showNotification === 'function') showNotification('🗑️ Removed chapter from offline storage.');
};

window.clearAllOfflineChapters = async function() {
    const manifest = window.getOfflineChaptersManifest();
    const keys = Object.keys(manifest);
    _saveOfflineChaptersManifest({});
    if (window.McqsFastCache) {
        await Promise.all(keys.map(p => window.McqsFastCache.remove(`offline_chapter_v1::${p}`)));
    }
    if ('caches' in window) {
        try { await caches.delete(window.MCQS_OFFLINE_MEDIA_CACHE); } catch (e) {}
    }
    if (typeof showNotification === 'function') showNotification('🧹 All offline chapters cleared from device.');
};

// ==========================================
// OFFLINE QUIZ SCORE & STREAK AUTO-SYNC QUEUE
// ==========================================
function _readOfflineSyncQueue() {
    try {
        const raw = localStorage.getItem(_OFFLINE_SYNC_QUEUE_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
}

function _writeOfflineSyncQueue(arr) {
    try { localStorage.setItem(_OFFLINE_SYNC_QUEUE_KEY, JSON.stringify(arr || [])); } catch (e) {}
}

window.getOfflineSyncQueueCount = function() {
    return _readOfflineSyncQueue().length;
};

window.queueOfflineQuizSubmission = function(payload) {
    if (!payload || typeof payload !== 'object') return;
    const q = _readOfflineSyncQueue();
    q.push({ ...payload, queuedAt: Date.now() });
    _writeOfflineSyncQueue(q.slice(-40));
};

window.flushOfflineSyncQueue = async function(showToast = false) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return 0;
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) || window.currentUser || null;
    if (!activeUser || typeof db === 'undefined') return 0;

    const queue = _readOfflineSyncQueue();
    if (!queue.length) return 0;

    const remaining = [];
    let syncedCount = 0;

    for (const item of queue) {
        try {
            if (item.userId && item.userId !== activeUser.uid) {
                remaining.push(item);
                continue;
            }
            if (item.leaderboardDoc) {
                await db.collection('leaderboards').add({
                    ...item.leaderboardDoc,
                    userId: activeUser.uid,
                    syncedFromOffline: true,
                    timestamp: firebase.firestore.FieldValue.serverTimestamp()
                });
            }
            if (item.profileDelta && item.examCategory) {
                const cats = Array.from(new Set([item.examCategory, 'ALL']));
                for (const catKey of cats) {
                    const profId = `${encodeURIComponent(catKey)}__${activeUser.uid}`;
                    await db.collection('leaderboard_profiles').doc(profId).set({
                        userId: activeUser.uid,
                        userName: item.userName || activeUser.displayName || 'Student',
                        examCategory: catKey,
                        totalScore: firebase.firestore.FieldValue.increment(Number(item.profileDelta.score) || 0),
                        totalQuizzes: firebase.firestore.FieldValue.increment(1),
                        totalCorrect: firebase.firestore.FieldValue.increment(Number(item.profileDelta.correctCount) || 0),
                        totalAttempted: firebase.firestore.FieldValue.increment(Number(item.profileDelta.attemptedNow) || 0),
                        lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
                    }, { merge: true });
                    sessionStorage.removeItem(`mcqs_lb_cache_v2_${catKey}`);
                }
            }
            if (Array.isArray(item.attemptedIds) && item.attemptedIds.length > 0 && typeof window.recordDailyStreakProgress === 'function') {
                await window.recordDailyStreakProgress(item.attemptedIds, true);
            }
            if (Array.isArray(item.srsEntries) && item.srsEntries.length > 0 && typeof window.recordMcqsSrsBatch === 'function') {
                await window.recordMcqsSrsBatch(item.srsEntries);
            }
            syncedCount++;
        } catch (err) {
            remaining.push(item);
        }
    }

    _writeOfflineSyncQueue(remaining);
    if (syncedCount > 0 && (showToast || typeof showNotification === 'function')) {
        showNotification(`☁️ Synced ${syncedCount} offline quiz result${syncedCount === 1 ? '' : 's'} to your cloud profile!`);
    }
    return syncedCount;
};

// Live Online/Offline Banner + Auto-Sync Trigger
(function initOfflineNetworkWatcher() {
    if (window._mcqsOfflineWatcherBound) return;
    window._mcqsOfflineWatcherBound = true;

    function updateOfflineBanner() {
        let bar = document.getElementById('mcqsOfflineStatusBar');
        if (navigator.onLine) {
            if (bar) bar.remove();
            return;
        }
        if (!bar) {
            bar = document.createElement('div');
            bar.id = 'mcqsOfflineStatusBar';
            bar.style.cssText = 'position:fixed; top:0; left:0; right:0; z-index:99998; background:linear-gradient(90deg, #b45309, #d97706); color:#fff; font-size:12px; font-weight:800; padding:7px 14px; display:flex; justify-content:space-between; align-items:center; gap:10px; box-shadow:0 4px 14px rgba(0,0,0,0.45);';
            bar.innerHTML = `
                <span>✈️ You are offline — Saved chapters work normally &amp; scores auto-sync later.</span>
                <button type="button" onclick="if(typeof window.openOfflineHub==='function') window.openOfflineHub('offline');" style="background:#000; color:#fdb813; border:none; padding:4px 10px; border-radius:999px; font-size:11px; font-weight:900; cursor:pointer; white-space:nowrap;">📥 Saved Chapters</button>
            `;
            document.body.appendChild(bar);
        }
    }

    window.addEventListener('offline', updateOfflineBanner);
    window.addEventListener('online', () => {
        updateOfflineBanner();
        setTimeout(() => {
            if (typeof window.flushOfflineSyncQueue === 'function') window.flushOfflineSyncQueue(true);
        }, 1200);
    });
    window.addEventListener('load', () => {
        updateOfflineBanner();
        if (navigator.onLine) {
            setTimeout(() => {
                if (typeof window.flushOfflineSyncQueue === 'function') window.flushOfflineSyncQueue(false);
            }, 3500);
        }
    });
})();

// ==========================================
// PHASE 4.4: LIGHTWEIGHT CRASH TELEMETRY & OPTIONAL SENTRY HOOK
// ==========================================
// Optional: Paste a free Sentry Browser DSN here later for instant email alerts (0 KB loaded until an error occurs)
window.MCQS_SENTRY_DSN = '';

window.McqsTelemetry = (function initMcqsTelemetry() {
    const MAX_PER_SESSION = 5;
    let _sentCount = 0;
    const _seenFingerprints = new Set();
    let _sentryLoadPromise = null;

    const IGNORE_PATTERNS = [
        /^script error\.?$/i,
        /resizeobserver loop/i,
        /chrome-extension:\/\//i,
        /moz-extension:\/\//i,
        /safari-extension:\/\//i,
        /loading chunk \d+ failed/i,
        /the user aborted a request/i,
        /networkerror when attempting to fetch/i
    ];

    function _getAppVersion() {
        try {
            const sc = document.querySelector('script[src*="1-config.js"]');
            const m = sc && sc.src ? sc.src.match(/[?&]v=([^&]+)/) : null;
            return m ? ('v' + m[1]) : 'v128';
        } catch (e) { return 'v128'; }
    }

    function _getViewMode() {
        try {
            if (window.McqsViewDispatcher && typeof window.McqsViewDispatcher.getMode === 'function') {
                return window.McqsViewDispatcher.getMode();
            }
            const isApp = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
            if (window.innerWidth <= 860) return isApp ? 'mobile-app' : 'mobile-web';
            return 'pc';
        } catch (e) { return 'unknown'; }
    }

    function _hashFingerprint(str) {
        let h = 2166136261;
        for (let i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return 'err_' + (h >>> 0).toString(36);
    }

    function _shouldIgnore(msg, src) {
        const combined = `${msg || ''} ${src || ''}`.trim();
        if (!combined) return true;
        return IGNORE_PATTERNS.some(re => re.test(combined));
    }

    function _forwardToSentryIfConfigured(errObj, contextInfo) {
        const dsn = String(window.MCQS_SENTRY_DSN || '').trim();
        if (!dsn || !dsn.startsWith('https://')) return;

        const send = () => {
            try {
                if (window.Sentry && typeof window.Sentry.captureException === 'function') {
                    window.Sentry.captureException(errObj instanceof Error ? errObj : new Error(String(errObj)), {
                        extra: contextInfo
                    });
                }
            } catch (e) {}
        };

        if (window.Sentry && window.Sentry.__mcqsInit) { send(); return; }
        if (!_sentryLoadPromise) {
            _sentryLoadPromise = new Promise((resolve) => {
                const s = document.createElement('script');
                s.src = 'https://browser.sentry-cdn.com/8.38.0/bundle.min.js';
                s.crossOrigin = 'anonymous';
                s.async = true;
                s.onload = () => {
                    try {
                        if (window.Sentry) {
                            window.Sentry.init({
                                dsn,
                                release: 'mcqsprep@' + _getAppVersion(),
                                sampleRate: 1.0
                            });
                            window.Sentry.__mcqsInit = true;
                        }
                    } catch (e) {}
                    resolve();
                };
                s.onerror = () => resolve();
                document.head.appendChild(s);
            });
        }
        _sentryLoadPromise.then(send);
    }

    function reportError(details = {}) {
        try {
            if (_sentCount >= MAX_PER_SESSION && !details.forceTest) return;

            const rawMsg = String(details.message || 'Unknown Runtime Error').replace(/\s+/g, ' ').trim();
            const rawSrc = String(details.source || 'inline').trim();
            if (!details.forceTest && _shouldIgnore(rawMsg, rawSrc)) return;

            const message = rawMsg.slice(0, 320);
            const source = rawSrc.slice(0, 180);
            const stack = String(details.stack || '').slice(0, 900);
            const fingerprint = _hashFingerprint(`${message}|${source}`);

            if (!details.forceTest && _seenFingerprints.has(fingerprint)) return;
            _seenFingerprints.add(fingerprint);
            if (!details.forceTest) _sentCount++;

            const route = ((window.location.pathname || '/') + (window.location.hash || '')).slice(0, 160);
            const mode = _getViewMode();
            const appVersion = _getAppVersion();
            const ua = String(navigator.userAgent || '').slice(0, 180);

            _forwardToSentryIfConfigured(details.originalError || message, { source, route, mode, appVersion });

            if (typeof db !== 'undefined' && navigator.onLine !== false) {
                db.collection('error_logs').doc(fingerprint).set({
                    fingerprint,
                    message,
                    source,
                    stack,
                    route,
                    mode,
                    appVersion,
                    userAgent: ua,
                    isSignedIn: Boolean((typeof auth !== 'undefined' && auth.currentUser) || window.currentUser),
                    status: 'open',
                    count: firebase.firestore.FieldValue.increment(1),
                    lastSeenAt: firebase.firestore.FieldValue.serverTimestamp()
                }, { merge: true }).catch(() => {});
            }
        } catch (e) {}
    }

    window.addEventListener('error', (event) => {
        if (!event || !event.message) return;
        const file = String(event.filename || '').replace(window.location.origin, '') || 'unknown';
        reportError({
            message: event.message,
            source: `${file}:${event.lineno || 0}:${event.colno || 0}`,
            stack: event.error && event.error.stack ? event.error.stack : '',
            originalError: event.error || event.message
        });
    });

    window.addEventListener('unhandledrejection', (event) => {
        const reason = event && event.reason;
        const msg = reason && typeof reason === 'object'
            ? (reason.message || String(reason))
            : String(reason || 'Unhandled Promise Rejection');
        if (/permission-denied|cancelled|popup-closed-by-user/i.test(msg)) return;
        reportError({
            message: `PromiseRejection: ${msg}`,
            source: 'unhandledrejection',
            stack: reason && reason.stack ? reason.stack : '',
            originalError: reason
        });
    });

    return { reportError, getAppVersion: _getAppVersion };
})();

window.reportMcqsError = function(contextLabel, err) {
    if (!window.McqsTelemetry) return;
    window.McqsTelemetry.reportError({
        message: `${contextLabel || 'AppError'}: ${err && err.message ? err.message : String(err || '')}`,
        source: String(contextLabel || 'manual'),
        stack: err && err.stack ? err.stack : '',
        originalError: err
    });
};

// ==========================================
// PHASE 5.1: IN-APP NOTIFICATION CENTER BELL (PC, MOBILE APP & WHITE MOBILE WEB)
// 100% Universal Reach (Works even on Brave & iOS Safari) — Max 1 Read / 15 Mins
// ==========================================
window.McqsNotifCenter = (function initMcqsNotifCenter() {
    const CACHE_KEY = 'mcqs_announcements_cache_v1';
    const READ_IDS_KEY = 'mcqs_notif_read_ids_v1';
    const CACHE_TTL_MS = 15 * 60 * 1000;
    let _announcements = [];
    let _isOpen = false;
    let _loadedOnce = false;

    const TYPE_META = {
        live: { icon: '🔥', label: 'LIVE EVENT', color: '#f97316', bg: 'rgba(249,115,22,0.14)', border: 'rgba(249,115,22,0.4)' },
        content: { icon: '🆕', label: 'NEW CONTENT', color: '#10b981', bg: 'rgba(16,185,129,0.14)', border: 'rgba(16,185,129,0.4)' },
        update: { icon: '📢', label: 'ANNOUNCEMENT', color: '#38bdf8', bg: 'rgba(56,189,248,0.14)', border: 'rgba(56,189,248,0.4)' },
        alert: { icon: '⚡', label: 'IMPORTANT', color: '#fdb813', bg: 'rgba(253,184,19,0.14)', border: 'rgba(253,184,19,0.4)' }
    };

    function _injectCss() {
        if (document.getElementById('mcqs-notif-bell-styles')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-notif-bell-styles';
        st.textContent = `
            .notif-bell-wrap { position: relative; display: inline-flex; align-items: center; flex-shrink: 0; }
            .notif-bell-btn {
                position: relative; width: 35px; height: 35px; border-radius: 50%;
                border: 1px solid rgba(255,255,255,0.16); background: rgba(255,255,255,0.06);
                color: #f8fafc; font-size: 16px; cursor: pointer; display: inline-flex;
                align-items: center; justify-content: center; transition: 0.18s ease; padding: 0;
            }
            .notif-bell-btn:hover { background: rgba(253,184,19,0.16); border-color: rgba(253,184,19,0.55); transform: translateY(-1px); }
            :root[data-theme="light"] .notif-bell-btn,
            body.mcqs-mobile-web-mode .notif-bell-btn {
                background: #f1f5f9 !important; border: 1px solid #cbd5e1 !important; color: #0f172a !important;
            }
            .notif-bell-badge {
                position: absolute; top: -4px; right: -4px; min-width: 17px; height: 17px;
                padding: 0 4px; border-radius: 999px; background: #ef4444; color: #ffffff;
                font-size: 10px; font-weight: 900; display: inline-flex; align-items: center;
                justify-content: center; border: 2px solid #050811; box-sizing: border-box;
                line-height: 1; pointer-events: none;
            }
            :root[data-theme="light"] .notif-bell-badge,
            body.mcqs-mobile-web-mode .notif-bell-badge { border-color: #ffffff !important; }

            .notif-center-panel {
                position: absolute; top: calc(100% + 10px); right: 0; width: 360px; max-width: calc(100vw - 20px);
                background: var(--bg-card, #0d1527); color: var(--text-primary, #f8fafc);
                border: 1.5px solid var(--border-strong, rgba(255,255,255,0.14)); border-radius: 16px;
                box-shadow: 0 22px 54px rgba(0,0,0,0.65); z-index: 9500; overflow: hidden; box-sizing: border-box;
            }
            :root[data-theme="light"] .notif-center-panel,
            body.mcqs-mobile-web-mode .notif-center-panel {
                background: #ffffff !important; color: #0f172a !important;
                border: 1px solid #cbd5e1 !important; box-shadow: 0 18px 44px rgba(15,23,42,0.18) !important;
            }
            .nc-head {
                display: flex; justify-content: space-between; align-items: center; gap: 8px;
                padding: 12px 14px; border-bottom: 1px solid var(--border-subtle, rgba(255,255,255,0.08));
            }
            .nc-list { max-height: 390px; overflow-y: auto; padding: 10px; display: flex; flex-direction: column; gap: 8px; }
            .nc-card {
                background: var(--bg-elevated, #121b30); border: 1px solid var(--border-subtle, rgba(255,255,255,0.08));
                border-radius: 12px; padding: 11px 12px; transition: 0.15s ease;
            }
            .nc-card.unread { border-left: 3.5px solid #fdb813; }
            :root[data-theme="light"] .nc-card,
            body.mcqs-mobile-web-mode .nc-card { background: #f8fafc !important; border-color: #e2e8f0 !important; }
            :root[data-theme="light"] .nc-card.unread,
            body.mcqs-mobile-web-mode .nc-card.unread { background: #eff6ff !important; border-left-color: #2563eb !important; }
            .nc-foot {
                display: flex; justify-content: space-between; align-items: center; gap: 8px;
                padding: 9px 12px; border-top: 1px solid var(--border-subtle, rgba(255,255,255,0.08));
                background: var(--bg-inset, rgba(0,0,0,0.2));
            }
            :root[data-theme="light"] .nc-foot,
            body.mcqs-mobile-web-mode .nc-foot { background: #f8fafc !important; border-top-color: #e2e8f0 !important; }
            .nc-mini-btn {
                border: 1px solid var(--border-strong, rgba(255,255,255,0.16)); background: transparent;
                color: var(--text-primary, #f8fafc); border-radius: 8px; padding: 5px 9px;
                font-size: 11px; font-weight: 800; cursor: pointer; font-family: inherit;
            }
            @media (max-width: 640px) {
                .notif-center-panel {
                    position: fixed; top: 60px; right: 10px; left: 10px;
                    width: auto; max-width: 400px; margin-left: auto;
                }
                .notif-bell-btn { width: 32px; height: 32px; font-size: 14px; }
            }
        `;
        document.head.appendChild(st);
    }

    function _readSeenSet() {
        try {
            const arr = JSON.parse(localStorage.getItem(READ_IDS_KEY) || '[]');
            return new Set(Array.isArray(arr) ? arr : []);
        } catch (e) { return new Set(); }
    }

    function _saveSeenSet(setObj) {
        try {
            localStorage.setItem(READ_IDS_KEY, JSON.stringify(Array.from(setObj).slice(-60)));
        } catch (e) {}
    }

    function _formatRelTime(ms) {
        const diffSec = Math.max(0, Math.floor((Date.now() - (Number(ms) || Date.now())) / 1000));
        if (diffSec < 60) return 'Just now';
        if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
        if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
        const days = Math.floor(diffSec / 86400);
        if (days <= 7) return `${days}d ago`;
        return new Date(ms).toLocaleDateString();
    }

    function _hasUnseenResolvedReports() {
        const dot = document.getElementById('reportMenuDot');
        return Boolean(dot && dot.style.display && dot.style.display !== 'none');
    }

    function _getSmartLocalNudges() {
        const nudges = [];
        try {
            if (typeof window.getMcqsSrsDueCount === 'function') {
                const srs = window.getMcqsSrsDueCount();
                if (srs && srs.due > 0) {
                    nudges.push({
                        id: 'local_srs_due',
                        title: `${srs.due} Spaced-Repetition Mistake${srs.due === 1 ? '' : 's'} Ready`,
                        body: 'Review your Box 1–4 weak questions now to lock them into long-term memory.',
                        icon: '🧠',
                        tag: 'SRS REVISION',
                        ctaLabel: 'Revise Now →',
                        ctaRoute: '/revision'
                    });
                }
            }
            const hourNow = new Date().getHours();
            const practicedToday = typeof verifiedStreakData !== 'undefined' && verifiedStreakData && verifiedStreakData.practicedToday;
            if (hourNow >= 18 && !practicedToday) {
                nudges.push({
                    id: 'local_streak_saver',
                    title: 'Protect Your Daily 10-MCQ Streak!',
                    body: 'Solve 10 quick MCQs before midnight to keep your streak counter climbing.',
                    icon: '🔥',
                    tag: 'STREAK SAVER',
                    ctaLabel: 'Start Daily Quiz →',
                    ctaAction: 'daily'
                });
            }
        } catch (e) {}
        return nudges;
    }

    async function fetchAnnouncements(force = false) {
        if (!force) {
            try {
                const raw = sessionStorage.getItem(CACHE_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (parsed && Array.isArray(parsed.items) && (Date.now() - parsed.fetchedAt) < CACHE_TTL_MS) {
                        _announcements = parsed.items;
                        _loadedOnce = true;
                        updateBadge();
                        return _announcements;
                    }
                }
            } catch (e) {}
        }

        if (typeof db === 'undefined' || navigator.onLine === false) {
            updateBadge();
            return _announcements;
        }

        try {
            const snap = await db.collection('settings').doc('announcements').get();
            const items = (snap.exists && Array.isArray(snap.data()?.items)) ? snap.data().items : [];
            _announcements = items
                .filter(it => it && it.id && it.title)
                .sort((a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0))
                .slice(0, 20);
            _loadedOnce = true;
            try {
                sessionStorage.setItem(CACHE_KEY, JSON.stringify({ items: _announcements, fetchedAt: Date.now() }));
            } catch (e) {}
        } catch (e) {}
        updateBadge();
        return _announcements;
    }

    function updateBadge() {
        const badge = document.getElementById('mcqsNotifBellBadge');
        if (!badge) return;
        const seen = _readSeenSet();
        let unread = _announcements.filter(a => !seen.has(a.id)).length;
        if (_hasUnseenResolvedReports()) unread += 1;
        if (unread > 0) {
            badge.style.display = 'inline-flex';
            badge.innerText = unread > 9 ? '9+' : String(unread);
        } else {
            badge.style.display = 'none';
        }
    }

    function _navigateCta(routeOrAction) {
        close();
        if (routeOrAction === 'daily') {
            if (typeof jumpToSection === 'function') jumpToSection(['Daily Quiz Challenge']);
            return;
        }
        if (routeOrAction === 'reports') {
            if (typeof openUserReportsModal === 'function') openUserReportsModal();
            setTimeout(updateBadge, 1200);
            return;
        }
        if (routeOrAction === 'reminders') {
            if (typeof window.openOfflineHub === 'function') window.openOfflineHub('reminders');
            return;
        }
        const safe = String(routeOrAction || '').trim();
        if (safe.startsWith('/')) {
            if (window.McqsRouter) window.McqsRouter.navigate(safe);
            else window.location.href = safe;
        } else if (typeof window.isSafeHttpUrl === 'function' && window.isSafeHttpUrl(safe)) {
            window.open(safe, '_blank', 'noopener,noreferrer');
        }
    }

    function renderPanel() {
        const panel = document.getElementById('mcqsNotifPanel');
        if (!panel) return;
        const seen = _readSeenSet();
        const hasReportAlert = _hasUnseenResolvedReports();
        const nudges = _getSmartLocalNudges();

        const reportCardHtml = hasReportAlert ? `
            <div class="nc-card unread" style="border-left-color:#10b981;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
                    <span style="font-size:10px; font-weight:900; color:#10b981; background:rgba(16,185,129,0.14); padding:2px 7px; border-radius:999px;">✅ REPORT RESOLVED</span>
                </div>
                <div style="font-size:13px; font-weight:900; margin-bottom:3px;">Your Question Report Was Reviewed!</div>
                <div style="font-size:12px; color:var(--text-secondary,#94a3b8); line-height:1.45; margin-bottom:7px;">Admin has updated one or more mistakes you reported.</div>
                <button type="button" class="nc-mini-btn" style="background:rgba(16,185,129,0.15); border-color:rgba(16,185,129,0.45); color:#10b981;" onclick="window.McqsNotifCenter._cta('reports')">View My Reports →</button>
            </div>
        ` : '';

        const annHtml = _announcements.map(a => {
            const meta = TYPE_META[a.type] || TYPE_META.update;
            const isUnread = !seen.has(a.id);
            const safeCta = String(a.ctaRoute || '').replace(/'/g, "\\'");
            return `
                <div class="nc-card ${isUnread ? 'unread' : ''}">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:5px;">
                        <span style="font-size:10px; font-weight:900; color:${meta.color}; background:${meta.bg}; border:1px solid ${meta.border}; padding:2px 7px; border-radius:999px;">${meta.icon} ${meta.label}</span>
                        <span style="font-size:10.5px; color:var(--text-secondary,#94a3b8);">${_formatRelTime(a.createdAtMs)}</span>
                    </div>
                    <div style="font-size:13.5px; font-weight:900; margin-bottom:3px; line-height:1.35;">${window.escapeHtml(a.title)}</div>
                    ${a.body ? `<div style="font-size:12px; color:var(--text-secondary,#94a3b8); line-height:1.48; white-space:pre-line;">${window.escapeHtml(a.body)}</div>` : ''}
                    ${a.ctaRoute ? `<button type="button" class="nc-mini-btn" style="margin-top:8px; background:var(--accent-soft,rgba(253,184,19,0.14)); border-color:var(--accent-border,rgba(253,184,19,0.45)); color:var(--accent-primary,#fdb813);" onclick="window.McqsNotifCenter._cta('${safeCta}')">${window.escapeHtml(a.ctaLabel || 'Open Now →')}</button>` : ''}
                </div>
            `;
        }).join('');

        const nudgesHtml = nudges.map(n => {
            const target = String(n.ctaAction || n.ctaRoute || '').replace(/'/g, "\\'");
            return `
                <div class="nc-card" style="border-style:dashed;">
                    <div style="font-size:10px; font-weight:900; color:var(--accent-primary,#fdb813); margin-bottom:3px;">${n.icon} ${n.tag}</div>
                    <div style="font-size:12.5px; font-weight:900; margin-bottom:2px;">${window.escapeHtml(n.title)}</div>
                    <div style="font-size:11.5px; color:var(--text-secondary,#94a3b8); line-height:1.4; margin-bottom:7px;">${window.escapeHtml(n.body)}</div>
                    <button type="button" class="nc-mini-btn" onclick="window.McqsNotifCenter._cta('${target}')">${window.escapeHtml(n.ctaLabel)}</button>
                </div>
            `;
        }).join('');

        const emptyHtml = (!reportCardHtml && !annHtml && !nudgesHtml) ? `
            <div style="text-align:center; padding:26px 12px; color:var(--text-secondary,#94a3b8);">
                <div style="font-size:30px; margin-bottom:6px;">🔔</div>
                <div style="font-size:13px; font-weight:800; color:var(--text-primary,#f8fafc);">You're all caught up!</div>
                <div style="font-size:11.5px; margin-top:3px;">New mock tests, PYQ drops &amp; study alerts will appear here.</div>
            </div>
        ` : '';

        panel.innerHTML = `
            <div class="nc-head">
                <span style="font-size:14px; font-weight:900;">🔔 Notifications &amp; Updates</span>
                <div style="display:flex; gap:6px; align-items:center;">
                    ${_announcements.length > 0 ? `<button type="button" class="nc-mini-btn" onclick="window.McqsNotifCenter.markAllRead()">✓ Mark Read</button>` : ''}
                    <button type="button" class="nc-mini-btn" onclick="window.McqsNotifCenter.close()">✕</button>
                </div>
            </div>
            <div class="nc-list">${reportCardHtml}${annHtml}${nudgesHtml}${emptyHtml}</div>
            <div class="nc-foot">
                <button type="button" class="nc-mini-btn" onclick="window.McqsNotifCenter._cta('reminders')">⚙️ Push Settings</button>
                <button type="button" class="nc-mini-btn" onclick="window.McqsNotifCenter.refresh()">🔄 Refresh</button>
            </div>
        `;
    }

    function markAllRead() {
        const seen = _readSeenSet();
        _announcements.forEach(a => seen.add(a.id));
        _saveSeenSet(seen);
        updateBadge();
        if (_isOpen) renderPanel();
    }

    function open() {
        _injectCss();
        const panel = document.getElementById('mcqsNotifPanel');
        if (!panel) return;
        const profMenu = document.getElementById('profileMenu');
        if (profMenu) profMenu.classList.remove('active');
        _isOpen = true;
        panel.style.display = 'block';
        renderPanel();
        if (!_loadedOnce) {
            fetchAnnouncements(false).then(() => { if (_isOpen) renderPanel(); });
        }
        // Automatically mark announcements seen after viewing for 1.2s
        setTimeout(() => {
            if (_isOpen && _announcements.length > 0) markAllRead();
        }, 1200);
    }

    function close() {
        _isOpen = false;
        const panel = document.getElementById('mcqsNotifPanel');
        if (panel) panel.style.display = 'none';
    }

    function toggle(e) {
        if (e) e.stopPropagation();
        if (_isOpen) close(); else open();
    }

    async function refresh() {
        await fetchAnnouncements(true);
        if (_isOpen) renderPanel();
    }

    document.addEventListener('click', (e) => {
        if (!_isOpen) return;
        const wrap = document.getElementById('mcqsNotifBellWrap');
        if (wrap && !wrap.contains(e.target)) close();
    });
    document.addEventListener('keydown', (e) => {
        if (_isOpen && e.key === 'Escape') close();
    });
    window.addEventListener('load', () => {
        _injectCss();
        setTimeout(() => fetchAnnouncements(false), 1400);
    });

    return { toggle, open, close, refresh, markAllRead, updateBadge, _cta: _navigateCta };
})();

// ==========================================
// PHASE 5.2: OFFICIAL SUPPORT EMAIL, PERSONALIZED EXAM ONBOARDING,
//            LIVE TARGET COUNTDOWN & SEO TRUST FOOTER
// ==========================================
// Change this single line anytime if you create a different support email or custom domain email:
window.MCQS_SUPPORT_EMAIL = 'mcqsprepsupport@gmail.com';

// PC-Only Left ☰ Drawer Controller + Shared Top Goals Row Helper (v156)
window.__ensureMcqsTopGoalsRow = function(mc) {
    if (!mc) return null;
    let row = document.getElementById('mcqsHomeTopGoalsRow');
    if (!row || !mc.contains(row)) {
        if (row) row.remove();
        row = document.createElement('div');
        row.id = 'mcqsHomeTopGoalsRow';
        row.className = 'mcqs-top-goals-row';
        mc.insertAdjacentElement('afterbegin', row);
    }
    return row;
};

window.togglePcLeftDrawer = function(forceState) {
    const drawer = document.getElementById('pcLeftDrawer');
    const backdrop = document.getElementById('pcLeftDrawerBackdrop');
    if (!drawer || !backdrop) return;
    const nextOpen = typeof forceState === 'boolean' ? forceState : !drawer.classList.contains('open');
    drawer.classList.toggle('open', nextOpen);
    backdrop.classList.toggle('open', nextOpen);
    if (nextOpen) {
        const pm = document.getElementById('profileMenu');
        if (pm) pm.classList.remove('active');
        if (window.McqsNotifCenter && typeof window.McqsNotifCenter.close === 'function') {
            window.McqsNotifCenter.close();
        }
    }
};

if (!window._mcqsPcDrawerEscBound) {
    window._mcqsPcDrawerEscBound = true;
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const d = document.getElementById('pcLeftDrawer');
            if (d && d.classList.contains('open')) window.togglePcLeftDrawer(false);
        }
    });
    window.addEventListener('mcqs:routechange', () => window.togglePcLeftDrawer(false));
}

window.McqsOnboarding = (function initMcqsOnboardingV1() {
    const GOAL_KEY_PREFIX = 'mcqsprep_study_goal_v1_';
    const GOAL_DISMISSED_KEY = 'mcqsprep_goal_prompt_dismissed_v1';

    const EXAM_PRESETS = [
        { id: 'neet-2027', label: 'NEET-UG 2027', shortLabel: 'NEET-UG', icon: '🩺', defaultDate: '2027-05-02', defaultScore: '650 / 720', aliases: ['neet-ug', 'neet'], cbtKey: 'NEET' },
        { id: 'neet-2028', label: 'NEET-UG 2028', shortLabel: 'NEET-UG', icon: '🩺', defaultDate: '2028-05-07', defaultScore: '660 / 720', aliases: ['neet-ug', 'neet'], cbtKey: 'NEET' },
        { id: 'jee-jan-2027', label: 'JEE Main 2027 (Jan)', shortLabel: 'JEE Main', icon: '⚡', defaultDate: '2027-01-22', defaultScore: '99+ %ile', aliases: ['jee', 'jee-main', 'iit-jee'], cbtKey: 'JEE' },
        { id: 'jee-apr-2027', label: 'JEE Main 2027 (Apr)', shortLabel: 'JEE Main', icon: '⚡', defaultDate: '2027-04-02', defaultScore: '99+ %ile', aliases: ['jee', 'jee-main', 'iit-jee'], cbtKey: 'JEE' },
        { id: 'boards-2027', label: 'Class 10 / 12 Boards 2027', shortLabel: 'Boards', icon: '📚', defaultDate: '2027-02-15', defaultScore: '95%+ Marks', aliases: ['board', 'boards', 'class-12', 'class-10'], cbtKey: '' },
        { id: 'gk-2027', label: 'General Knowledge / Govt', shortLabel: 'General Knowledge', icon: '🌍', defaultDate: '', defaultScore: '90%+ Accuracy', aliases: ['general-knowledge', 'gk', 'general-studies'], cbtKey: '' }
    ];

    function _getUid() {
        const u = (typeof auth !== 'undefined' && auth.currentUser) || window.currentUser || null;
        return u ? u.uid : null;
    }

    function _getGoalKey() {
        return GOAL_KEY_PREFIX + (_getUid() || 'guest');
    }

    function getGoal() {
        try {
            const raw = localStorage.getItem(_getGoalKey()) || localStorage.getItem(GOAL_KEY_PREFIX + 'guest');
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            return (parsed && parsed.presetId && parsed.label) ? parsed : null;
        } catch (e) { return null; }
    }

    function _saveGoalLocal(goalObj) {
        try {
            const str = JSON.stringify(goalObj);
            localStorage.setItem(_getGoalKey(), str);
            localStorage.setItem(GOAL_KEY_PREFIX + 'guest', str);
            localStorage.removeItem(GOAL_DISMISSED_KEY);
        } catch (e) {}
    }

    async function saveGoal(goalObj, syncCloud = true) {
        if (!goalObj || !goalObj.label) return;
        const clean = {
            presetId: String(goalObj.presetId || 'neet-2027'),
            label: String(goalObj.label).slice(0, 60),
            shortLabel: String(goalObj.shortLabel || goalObj.label).slice(0, 32),
            icon: String(goalObj.icon || '🎯').slice(0, 8),
            targetDate: String(goalObj.targetDate || '').slice(0, 12),
            targetScore: String(goalObj.targetScore || '').slice(0, 32),
            updatedAt: Date.now()
        };
        _saveGoalLocal(clean);

        const uid = _getUid();
        if (syncCloud && uid && typeof db !== 'undefined' && navigator.onLine !== false) {
            try {
                await db.collection('users').doc(uid).set({ studyGoal: clean }, { merge: true });
            } catch (e) {}
        }

        mountHomeWidgets();
        if (typeof showNotification === 'function') {
            showNotification(`🎯 Study Goal Saved: ${clean.label}`);
        }
    }

    function syncFromCloud(cloudGoal) {
        if (!cloudGoal || typeof cloudGoal !== 'object' || !cloudGoal.label) return;
        const local = getGoal();
        if (!local || (Number(cloudGoal.updatedAt) || 0) >= (Number(local.updatedAt) || 0)) {
            _saveGoalLocal(cloudGoal);
            mountHomeWidgets();
        }
    }

    function _calcDaysLeft(dateStr) {
        if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
        const parts = dateStr.split('-').map(Number);
        const target = new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0);
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
        return Math.round((target.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
    }

    function _resolveExamKeyForGoal(goal) {
        const preset = EXAM_PRESETS.find(p => p.id === goal?.presetId) || null;
        const aliases = preset ? preset.aliases : [];
        const deletedSet = new Set((typeof topicOverrides !== 'undefined' && topicOverrides?.deletedPaths) || []);
        const roots = Object.keys(typeof appData !== 'undefined' ? appData : {})
            .filter(k => k && k !== 'Daily Quiz Challenge' && !deletedSet.has(k));

        for (const key of roots) {
            const slug = (window.McqsRouter && window.McqsRouter.slugifySegment)
                ? window.McqsRouter.slugifySegment(typeof getTopicDisplayName === 'function' ? getTopicDisplayName([key], key) : key)
                : key.toLowerCase();
            if (aliases.includes(slug)) return key;
            if (aliases.some(a => slug.includes(a))) return key;
        }
        return roots[0] || '';
    }

    function _injectCss() {
        if (document.getElementById('mcqs-onboarding-trust-css')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-onboarding-trust-css';
        st.textContent = `
            #mcqsGoalCountdownBanner {
                width: 100%; max-width: 1220px; margin: 0 auto 14px auto; box-sizing: border-box;
                border-radius: 16px; padding: 14px 18px; display: flex; justify-content: space-between;
                align-items: center; flex-wrap: wrap; gap: 12px;
                background: linear-gradient(135deg, rgba(253,184,19,0.13) 0%, #0d1527 52%, rgba(56,189,248,0.12) 100%);
                border: 1.5px solid rgba(253,184,19,0.42); box-shadow: 0 8px 26px rgba(0,0,0,0.32);
                color: #f8fafc;
            }
            :root[data-theme="light"] #mcqsGoalCountdownBanner,
            body.mcqs-mobile-web-mode #mcqsGoalCountdownBanner {
                background: linear-gradient(135deg, #eff6ff 0%, #ffffff 55%, #fffbeb 100%) !important;
                border: 1.5px solid #bfdbfe !important; box-shadow: 0 4px 16px rgba(15,23,42,0.06) !important;
                color: #0f172a !important;
            }
            .goal-chip-row { display: flex; flex-wrap: wrap; gap: 7px; align-items: center; }
            .goal-quick-chip {
                background: rgba(255,255,255,0.07); border: 1px solid rgba(255,255,255,0.18);
                color: #f8fafc; border-radius: 999px; padding: 7px 12px; font-size: 12px;
                font-weight: 800; cursor: pointer; font-family: inherit; transition: 0.15s ease;
            }
            .goal-quick-chip:hover { border-color: #fdb813; background: rgba(253,184,19,0.18); transform: translateY(-1px); }
            :root[data-theme="light"] .goal-quick-chip,
            body.mcqs-mobile-web-mode .goal-quick-chip {
                background: #f8fafc !important; border-color: #cbd5e1 !important; color: #0f172a !important;
            }
            :root[data-theme="light"] .goal-quick-chip:hover,
            body.mcqs-mobile-web-mode .goal-quick-chip:hover {
                background: #eff6ff !important; border-color: #2563eb !important; color: #1d4ed8 !important;
            }
            .goal-days-pill {
                display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px;
                border-radius: 999px; font-size: 12.5px; font-weight: 900;
                background: rgba(253,184,19,0.18); color: #fdb813; border: 1px solid rgba(253,184,19,0.5);
            }
            :root[data-theme="light"] .goal-days-pill,
            body.mcqs-mobile-web-mode .goal-days-pill {
                background: #dbeafe !important; color: #1d4ed8 !important; border-color: #93c5fd !important;
            }
            .goal-cta-btn {
                border: none; border-radius: 10px; padding: 8px 14px; font-size: 12.5px; font-weight: 900;
                cursor: pointer; font-family: inherit; background: linear-gradient(135deg, #fdb813, #f59e0b); color: #000;
            }
            :root[data-theme="light"] .goal-cta-btn,
            body.mcqs-mobile-web-mode .goal-cta-btn {
                background: linear-gradient(135deg, #2563eb, #1d4ed8) !important; color: #ffffff !important;
            }
            .goal-edit-btn {
                border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.06); color: #cbd5e1;
                border-radius: 10px; padding: 7px 11px; font-size: 12px; font-weight: 800; cursor: pointer; font-family: inherit;
            }
            :root[data-theme="light"] .goal-edit-btn,
            body.mcqs-mobile-web-mode .goal-edit-btn {
                background: #f1f5f9 !important; border-color: #cbd5e1 !important; color: #334155 !important;
            }

            /* Clean SEO Trust Footer */
            #mcqsTrustFooter {
                width: 100%; max-width: 1220px; margin: 28px auto 12px auto; padding: 18px 16px;
                box-sizing: border-box; border-top: 1px solid var(--border-subtle, rgba(255,255,255,0.09));
                display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center;
                color: var(--text-secondary, #94a3b8); font-size: 12.5px;
            }
            .trust-footer-links { display: flex; flex-wrap: wrap; justify-content: center; gap: 14px; }
            .trust-footer-links a {
                color: var(--text-secondary, #94a3b8); text-decoration: none; font-weight: 700; transition: 0.15s ease;
            }
            .trust-footer-links a:hover { color: var(--accent-primary, #fdb813); text-decoration: underline; }
            @media (max-width: 860px) {
                #mcqsGoalCountdownBanner { padding: 12px 13px; border-radius: 14px; }
                body:not(.mcqs-mobile-web-mode) #mcqsTrustFooter { padding-bottom: 84px; }
            }
        `;
        document.head.appendChild(st);
    }

    function openGoalModal(preselectId = '') {
        _injectCss();
        let modal = document.getElementById('mcqsGoalSetupModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'mcqsGoalSetupModal';
            modal.style.cssText = 'position:fixed; inset:0; background:rgba(5,8,17,0.8); backdrop-filter:blur(8px); z-index:99995; display:none; align-items:center; justify-content:center; padding:16px; box-sizing:border-box;';
            modal.addEventListener('click', () => { modal.style.display = 'none'; });
            document.body.appendChild(modal);
        }

        const curr = getGoal();
        const activeId = preselectId || curr?.presetId || 'neet-2027';
        const activePreset = EXAM_PRESETS.find(p => p.id === activeId) || EXAM_PRESETS[0];
        const initDate = (curr && curr.presetId === activeId && curr.targetDate) ? curr.targetDate : activePreset.defaultDate;
        const initScore = (curr && curr.presetId === activeId && curr.targetScore) ? curr.targetScore : activePreset.defaultScore;

        const isLight = document.documentElement.getAttribute('data-theme') === 'light' || document.body.classList.contains('mcqs-mobile-web-mode');
        const bg = isLight ? '#ffffff' : 'linear-gradient(155deg, #11192e 0%, #090d18 100%)';
        const border = isLight ? '#cbd5e1' : 'rgba(253,184,19,0.45)';
        const titleCol = isLight ? '#0f172a' : '#ffffff';
        const subCol = isLight ? '#475569' : '#94a3b8';
        const inpBg = isLight ? '#f8fafc' : '#0b101d';
        const inpBorder = isLight ? '#cbd5e1' : 'rgba(255,255,255,0.16)';

        const presetBtns = EXAM_PRESETS.map(p => {
            const isSel = p.id === activeId;
            return `
                <button type="button" class="mcqs-goal-preset-btn" data-pid="${p.id}" onclick="window.McqsOnboarding._pickPresetInModal('${p.id}')" style="text-align:left; padding:10px 12px; border-radius:11px; cursor:pointer; font-family:inherit; border:1.5px solid ${isSel ? (isLight ? '#2563eb' : '#fdb813') : inpBorder}; background:${isSel ? (isLight ? '#eff6ff' : 'rgba(253,184,19,0.16)') : inpBg}; color:${titleCol};">
                    <div style="font-size:13px; font-weight:900;">${p.icon} ${window.escapeHtml(p.label)}</div>
                    <div style="font-size:11px; color:${subCol}; margin-top:2px;">Goal: ${window.escapeHtml(p.defaultScore)}</div>
                </button>
            `;
        }).join('');

        modal.innerHTML = `
            <div onclick="event.stopPropagation()" style="width:100%; max-width:460px; max-height:90vh; overflow-y:auto; background:${bg}; border:1.5px solid ${border}; border-radius:18px; padding:22px 20px; box-shadow:0 24px 60px rgba(0,0,0,0.5); color:${titleCol}; box-sizing:border-box;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:6px;">
                    <h3 style="margin:0; font-size:18px; font-weight:900;">🎯 Set Your Target Exam &amp; Countdown</h3>
                    <button type="button" onclick="document.getElementById('mcqsGoalSetupModal').style.display='none'" style="background:${inpBg}; border:1px solid ${inpBorder}; color:${subCol}; width:30px; height:30px; border-radius:8px; cursor:pointer; font-weight:800;">✕</button>
                </div>
                <p style="margin:0 0 14px 0; font-size:12.5px; color:${subCol}; line-height:1.45;">Pin your live exam countdown and 1-tap exam launcher to the top of your dashboard (switchable anytime).</p>

                <input type="hidden" id="mcqsGoalModalPresetId" value="${window.escapeHtml(activeId)}">
                <div style="display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8px; margin-bottom:14px;">
                    ${presetBtns}
                </div>

                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:16px;">
                    <div>
                        <label style="display:block; font-size:11px; font-weight:800; color:${subCol}; margin-bottom:5px;">TARGET EXAM DATE</label>
                        <input type="date" id="mcqsGoalModalDate" value="${window.escapeHtml(initDate)}" style="width:100%; padding:10px; border-radius:10px; border:1px solid ${inpBorder}; background:${inpBg}; color:${titleCol}; font-family:inherit; font-size:13px; box-sizing:border-box;">
                    </div>
                    <div>
                        <label style="display:block; font-size:11px; font-weight:800; color:${subCol}; margin-bottom:5px;">TARGET SCORE</label>
                        <input type="text" id="mcqsGoalModalScore" value="${window.escapeHtml(initScore)}" placeholder="e.g. 650 / 720" maxlength="30" style="width:100%; padding:10px; border-radius:10px; border:1px solid ${inpBorder}; background:${inpBg}; color:${titleCol}; font-family:inherit; font-size:13px; box-sizing:border-box;">
                    </div>
                </div>

                <div style="display:flex; gap:10px;">
                    <button type="button" onclick="document.getElementById('mcqsGoalSetupModal').style.display='none'" style="flex:1; padding:11px; border-radius:11px; border:1px solid ${inpBorder}; background:${inpBg}; color:${titleCol}; font-size:13px; font-weight:800; cursor:pointer; font-family:inherit;">Cancel</button>
                    <button type="button" onclick="window.McqsOnboarding._submitGoalModal()" class="goal-cta-btn" style="flex:1.6; padding:11px; font-size:13.5px;">✅ Save &amp; Pin Countdown</button>
                </div>
            </div>
        `;
        modal.style.display = 'flex';
    }

    function _pickPresetInModal(pid) {
        const p = EXAM_PRESETS.find(x => x.id === pid);
        if (!p) return;
        const hidden = document.getElementById('mcqsGoalModalPresetId');
        const dateEl = document.getElementById('mcqsGoalModalDate');
        const scoreEl = document.getElementById('mcqsGoalModalScore');
        if (hidden) hidden.value = p.id;
        if (dateEl) dateEl.value = p.defaultDate || '';
        if (scoreEl) scoreEl.value = p.defaultScore || '';

        const isLight = document.documentElement.getAttribute('data-theme') === 'light' || document.body.classList.contains('mcqs-mobile-web-mode');
        const inpBg = isLight ? '#f8fafc' : '#0b101d';
        const inpBorder = isLight ? '#cbd5e1' : 'rgba(255,255,255,0.16)';
        document.querySelectorAll('.mcqs-goal-preset-btn').forEach(btn => {
            const sel = btn.getAttribute('data-pid') === pid;
            btn.style.borderColor = sel ? (isLight ? '#2563eb' : '#fdb813') : inpBorder;
            btn.style.background = sel ? (isLight ? '#eff6ff' : 'rgba(253,184,19,0.16)') : inpBg;
        });
    }

    function _submitGoalModal() {
        const pid = document.getElementById('mcqsGoalModalPresetId')?.value || 'neet-2027';
        const preset = EXAM_PRESETS.find(p => p.id === pid) || EXAM_PRESETS[0];
        const targetDate = String(document.getElementById('mcqsGoalModalDate')?.value || '').trim();
        const targetScore = String(document.getElementById('mcqsGoalModalScore')?.value || preset.defaultScore).trim();
        const modal = document.getElementById('mcqsGoalSetupModal');
        if (modal) modal.style.display = 'none';
        saveGoal({
            presetId: preset.id,
            label: preset.label,
            shortLabel: preset.shortLabel,
            icon: preset.icon,
            targetDate,
            targetScore
        });
    }

    function launchTargetExam() {
        const goal = getGoal();
        const examKey = _resolveExamKeyForGoal(goal);
        if (examKey && typeof jumpToSection === 'function') {
            jumpToSection([examKey]);
        } else if (window.McqsRouter) {
            window.McqsRouter.navigate('/custom-setup');
        }
    }

    function dismissSetupPrompt() {
        try { localStorage.setItem(GOAL_DISMISSED_KEY, '1'); } catch (e) {}
        const el = document.getElementById('mcqsGoalCountdownBanner');
        if (el) el.remove();
    }

    function _buildCountdownBannerHtml() {
        const goal = getGoal();
        if (!goal) {
            if (localStorage.getItem(GOAL_DISMISSED_KEY)) return '';
            return `
                <section id="mcqsGoalCountdownBanner" aria-label="Target Exam Setup">
                    <div style="min-width:210px; flex:1;">
                        <div style="font-size:11px; font-weight:900; letter-spacing:0.6px; text-transform:uppercase; opacity:0.85;">🎯 Personalize Your Dashboard (1 Tap)</div>
                        <div style="font-size:14.5px; font-weight:900; margin-top:2px;">Which exam are you targeting? Pin your live countdown:</div>
                    </div>
                    <div class="goal-chip-row">
                        <button type="button" class="goal-quick-chip" onclick="window.McqsOnboarding.openGoalModal('neet-2027')">🩺 NEET 2027</button>
                        <button type="button" class="goal-quick-chip" onclick="window.McqsOnboarding.openGoalModal('jee-jan-2027')">⚡ JEE 2027</button>
                        <button type="button" class="goal-quick-chip" onclick="window.McqsOnboarding.openGoalModal('boards-2027')">📚 Boards</button>
                        <button type="button" class="goal-quick-chip" onclick="window.McqsOnboarding.openGoalModal('gk-2027')">🌍 GK</button>
                        <button type="button" class="goal-edit-btn" onclick="window.McqsOnboarding.dismissSetupPrompt()" title="Hide for now">✕</button>
                    </div>
                </section>
            `;
        }

        const daysLeft = _calcDaysLeft(goal.targetDate);
        let countdownText = '🎯 Active Target';
        if (daysLeft !== null) {
            if (daysLeft > 0) countdownText = `⏳ ${daysLeft} Day${daysLeft === 1 ? '' : 's'} Left`;
            else if (daysLeft === 0) countdownText = '🔥 Exam Day — All the Best!';
            else countdownText = '✅ Exam Date Passed • Update';
        }

        return `
            <section id="mcqsGoalCountdownBanner" aria-label="Live Exam Countdown">
                <div class="goal-banner-left" style="display:flex; align-items:center; gap:10px; flex-wrap:wrap; min-width:210px; flex:1;">
                    <span class="goal-banner-icon" style="font-size:24px; line-height:1; flex-shrink:0;">${window.escapeHtml(goal.icon || '🎯')}</span>
                    <div style="min-width:0; flex:1;">
                        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                            <span class="goal-banner-title" style="font-size:15px; font-weight:900;">${window.escapeHtml(goal.label)}</span>
                            <span class="goal-days-pill">${countdownText}</span>
                        </div>
                        <div class="goal-banner-sub" style="font-size:12px; opacity:0.82; margin-top:2px;">
                            ${goal.targetScore ? `Target Score: <b>${window.escapeHtml(goal.targetScore)}</b>` : 'Stay consistent with 10+ MCQs daily'}
                            ${goal.targetDate ? ` • Exam Date: ${window.escapeHtml(goal.targetDate)}` : ''}
                        </div>
                    </div>
                </div>
                <div style="display:flex; gap:7px; flex-wrap:nowrap; align-items:center; flex-shrink:0;">
                    <button type="button" class="goal-cta-btn" onclick="window.McqsOnboarding.launchTargetExam()">🚀 Practice ${window.escapeHtml(goal.shortLabel || 'Exam')}</button>
                    <button type="button" class="goal-edit-btn" onclick="window.McqsOnboarding.openGoalModal()">✏️ Edit Goal</button>
                </div>
            </section>
        `;
    }

    function _buildTrustFooterHtml() {
        const year = new Date().getFullYear();
        const nav = (path) => `event.preventDefault(); if(window.McqsRouter) window.McqsRouter.navigate('${path}');`;
        return `
            <footer id="mcqsTrustFooter" aria-label="MCQsPrep Footer Navigation">
                <div class="trust-footer-links">
                    <a href="/about" onclick="${nav('/about')}">About Us</a>
                    <a href="/privacy-policy" onclick="${nav('/privacy-policy')}">Privacy Policy</a>
                    <a href="/terms" onclick="${nav('/terms')}">Terms of Use</a>
                    <a href="/contact" onclick="${nav('/contact')}">Contact &amp; Support</a>
                    <a href="/flashcards" onclick="${nav('/flashcards')}">3D Flashcards</a>
                    <a href="/offline" onclick="${nav('/offline')}">Offline Study</a>
                </div>
                <div style="font-size:11.5px; opacity:0.8;">
                    © ${year} <b>MCQsPrep</b> • Independent Free Exam Prep Platform for NEET, JEE, Boards &amp; GK (Not affiliated with NTA/NCERT)
                </div>
            </footer>
        `;
    }

    function mountHomeWidgets() {
        _injectCss();
        const isHome = window.McqsRouter && typeof window.McqsRouter.isHome === 'function'
            ? window.McqsRouter.isHome()
            : (window.location.pathname === '/' || window.location.pathname === '/index.html');
        if (!isHome) return;
        if (document.body.classList.contains('admin-mode') || document.body.classList.contains('mcqs-quiz-screen-active')) return;

        const mc = document.getElementById('dynamic-content');
        if (!mc || !mc.children.length) return;

        // 1. Mount or refresh Target Exam & Live Countdown Banner at top of Home
        const oldBanner = document.getElementById('mcqsGoalCountdownBanner');
        if (oldBanner) oldBanner.remove();
        const bannerHtml = _buildCountdownBannerHtml();
        if (bannerHtml) {
            const topRow = typeof window.__ensureMcqsTopGoalsRow === 'function' ? window.__ensureMcqsTopGoalsRow(mc) : mc;
            topRow.insertAdjacentHTML('afterbegin', bannerHtml);
        }

        // 2. Mount clean SEO Trust Footer at bottom of Home
        const oldFooter = document.getElementById('mcqsTrustFooter');
        if (oldFooter) oldFooter.remove();
        mc.insertAdjacentHTML('beforeend', _buildTrustFooterHtml());
    }

    function _bindToViewDispatcher() {
        if (window._mcqsOnboardingHookBound) return;
        if (window.McqsViewDispatcher && typeof window.McqsViewDispatcher.register === 'function') {
            window._mcqsOnboardingHookBound = true;
            window.McqsViewDispatcher.register({
                afterRender: (ctx) => {
                    if (ctx && ctx.isRootHome) {
                        mountHomeWidgets();
                    }
                }
            });
        }
    }

    window.addEventListener('DOMContentLoaded', _bindToViewDispatcher);
    window.addEventListener('load', () => {
        _bindToViewDispatcher();
        setTimeout(mountHomeWidgets, 250);
    });

    return {
        getGoal,
        saveGoal,
        syncFromCloud,
        openGoalModal,
        launchTargetExam,
        dismissSetupPrompt,
        mountHomeWidgets,
        _pickPresetInModal,
        _submitGoalModal
    };
})();

// ==========================================
// PHASE 6.2: 4-QUADRANT TIME FORENSICS & MISTAKE NOTEBOOK CORE ENGINE
// Shared by Instant Learning Mode, Post-Quiz Reports, NTA CBT & /mistakes Notebook
// ==========================================
window.McqsForensics = (function initMcqsForensicsV1() {
    function classifyQuestion(isEvaluated, isCorrect, timeSec) {
        if (!isEvaluated) return 'skipped';
        const sec = Math.max(0, Number(timeSec) || 0);
        if (isCorrect) return sec > 90 ? 'overtime' : 'perfect';
        if (sec < 20) return 'silly';
        if (sec > 90) return 'trap';
        return 'conceptual';
    }

    function _fmtMinSec(totalSec) {
        const s = Math.max(0, Math.round(totalSec));
        const m = Math.floor(s / 60);
        const r = s % 60;
        return m > 0 ? `${m}m ${r}s` : `${r}s`;
    }

    function analyzeSession(questions, getEvalFn, timeSpentMsMap, opts = {}) {
        const posMark = Number(opts.posMark) || 4;
        const negMark = opts.negMark !== undefined ? Number(opts.negMark) : 1;
        const buckets = { perfect: [], overtime: [], silly: [], trap: [], conceptual: [], skipped: [] };
        const times = { perfect: 0, overtime: 0, silly: 0, trap: 0, conceptual: 0, skipped: 0 };

        (questions || []).forEach((q, idx) => {
            const ev = getEvalFn(q, idx) || { evaluated: false, isCorrect: false };
            const sec = Math.round((Number(timeSpentMsMap?.[q.id]) || 0) / 1000);
            const qKey = classifyQuestion(ev.evaluated, ev.isCorrect, sec);
            buckets[qKey].push({ q, idx, sec });
            times[qKey] += sec;
        });

        const counts = {
            perfect: buckets.perfect.length,
            overtime: buckets.overtime.length,
            silly: buckets.silly.length,
            trap: buckets.trap.length,
            conceptual: buckets.conceptual.length,
            skipped: buckets.skipped.length
        };

        const recoverableMarks = (counts.silly + counts.trap) * (posMark + negMark);
        const speedLeakSec = times.trap + Math.max(0, times.overtime - counts.overtime * 90);
        return { counts, buckets, times, recoverableMarks, speedLeakSec, posMark, negMark };
    }

    function renderPanelHtml(analysis, opts = {}) {
        if (!analysis || !analysis.counts) return '';
        const c = analysis.counts;
        const t = analysis.times;
        const onClickPrefix = opts.onFilterClick || ''; // e.g. "_renderQuizReview" or "window.McqsCbtSimulator._renderReview"

        const cards = [
            {
                key: 'q_perfect', icon: '⚡', title: 'Perfect', sub: 'Correct & Fast (≤90s)',
                count: c.perfect, meta: c.perfect ? `Avg ${Math.round(t.perfect / c.perfect)}s/Q` : 'High-speed mastery',
                color: '#10b981', bg: 'var(--status-success-bg)', border: 'var(--status-success-border)'
            },
            {
                key: 'q_overtime', icon: '🐢', title: 'Overtime Correct', sub: 'Correct, >90s (Speed Leak)',
                count: c.overtime, meta: c.overtime ? `Total ${_fmtMinSec(t.overtime)}` : '0 speed leaks!',
                color: '#38bdf8', bg: 'var(--status-info-bg)', border: 'var(--status-info-border)'
            },
            {
                key: 'q_silly', icon: '🤦', title: 'Silly / Rushed', sub: 'Wrong in <20s (Impulse)',
                count: c.silly, meta: c.silly ? `−${c.silly * (analysis.posMark + analysis.negMark)} swing` : 'Great patience!',
                color: '#f59e0b', bg: 'var(--status-warning-bg)', border: 'var(--status-warning-border)'
            },
            {
                key: 'q_trap', icon: '🕳️', title: 'Time Traps', sub: 'Wrong after >90s (Rank Killer)',
                count: c.trap, meta: c.trap ? `${_fmtMinSec(t.trap)} wasted` : '0 time traps!',
                color: '#ef4444', bg: 'var(--status-danger-bg)', border: 'var(--status-danger-border)'
            }
        ];

        const cardsHtml = cards.map(item => {
            const clickAttr = (onClickPrefix && item.count > 0) ? `onclick="${onClickPrefix}('${item.key}')"` : '';
            const cursor = (onClickPrefix && item.count > 0) ? 'cursor:pointer;' : 'cursor:default;';
            return `
                <div ${clickAttr} style="background:${item.bg}; border:1.5px solid ${item.border}; border-left:4px solid ${item.color}; border-radius:12px; padding:11px 12px; text-align:left; ${cursor} transition:transform 0.14s ease;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                        <span style="font-size:12px; font-weight:900; color:${item.color};">${item.icon} ${item.title}</span>
                        <span style="font-size:20px; font-weight:900; color:var(--text-primary);">${item.count}</span>
                    </div>
                    <div style="font-size:10.5px; color:var(--text-secondary); margin-top:2px;">${item.sub}</div>
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px; font-size:10.5px; font-weight:800; color:${item.color};">
                        <span>${item.meta}</span>
                        ${(onClickPrefix && item.count > 0) ? '<span>Inspect &rarr;</span>' : ''}
                    </div>
                </div>
            `;
        }).join('');

        let insightText = '🎯 Clean execution! Zero Silly Mistakes and zero Time Traps in this session.';
        if (analysis.recoverableMarks > 0) {
            insightText = `💡 <b>Score Recovery Blueprint:</b> Fixing your <b>${c.silly} Silly</b> + <b>${c.trap} Time Trap</b> mistake${(c.silly + c.trap) === 1 ? '' : 's'} recovers <b>+${analysis.recoverableMarks} Marks</b>${analysis.speedLeakSec > 10 ? ` and saves <b>${_fmtMinSec(analysis.speedLeakSec)}</b>` : ''}.`;
        } else if (c.overtime > 0) {
            insightText = `⏱️ <b>Speed Tip:</b> You got <b>${c.overtime}</b> question${c.overtime === 1 ? '' : 's'} right in >90s. Practice timed drills to save <b>${_fmtMinSec(analysis.speedLeakSec)}</b>.`;
        } else if (c.conceptual > 0) {
            insightText = `📚 <b>Concept Focus:</b> Your <b>${c.conceptual}</b> wrong answer${c.conceptual === 1 ? '' : 's'} took 20–90s (conceptual gaps). Tag them below into your Mistake Notebook!`;
        }

        return `
            <div style="max-width:740px; margin:16px auto 20px auto; text-align:left; background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:15px; padding:15px 16px;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                    <div>
                        <div style="font-size:11px; font-weight:900; color:var(--accent-primary); text-transform:uppercase; letter-spacing:0.4px;">🔬 4-Quadrant Behavioral Time Forensics</div>
                        <div style="font-size:11.5px; color:var(--text-secondary);">Tap any card to review only those questions${c.conceptual > 0 ? ` • Plus ${c.conceptual} Standard Wrong (20–90s)` : ''}</div>
                    </div>
                    <button type="button" onclick="if(typeof window.openMistakeNotebook==='function') window.openMistakeNotebook();" style="background:var(--bg-card); border:1px solid var(--accent-border); color:var(--accent-primary); border-radius:9px; padding:6px 11px; font-size:11.5px; font-weight:800; cursor:pointer; font-family:inherit;">📓 Mistake Notebook</button>
                </div>
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(155px, 1fr)); gap:9px; margin-bottom:10px;">${cardsHtml}</div>
                <div style="background:var(--bg-card); border:1px solid var(--border-subtle); border-radius:10px; padding:9px 12px; font-size:12px; color:var(--text-primary); line-height:1.5;">${insightText}</div>
            </div>
        `;
    }

    return { classifyQuestion, analyzeSession, renderPanelHtml };
})();

window.McqsMistakeBook = (function initMcqsMistakeBookV1() {
    const STORAGE_PREFIX = 'mcqsprep_mistake_notebook_v1_';
    const CLOUD_DOC_ID = '__mistake_notebook_v1__';
    const MAX_ITEMS = 400;
    const _qRegistry = new Map();
    let _cloudSaveTimer = null;

    const REASONS = [
        { id: 'conceptual', icon: '🧠', label: 'Conceptual Gap', color: '#a855f7', bg: 'rgba(168,85,247,0.16)', border: 'rgba(168,85,247,0.45)' },
        { id: 'silly', icon: '🤦', label: 'Silly Mistake', color: '#f59e0b', bg: 'rgba(245,158,11,0.16)', border: 'rgba(245,158,11,0.45)' },
        { id: 'formula', icon: '📐', label: 'Forgot Formula', color: '#38bdf8', bg: 'rgba(56,189,248,0.16)', border: 'rgba(56,189,248,0.45)' },
        { id: 'calculation', icon: '🔢', label: 'Calculation Error', color: '#ef4444', bg: 'rgba(239,68,68,0.16)', border: 'rgba(239,68,68,0.45)' }
    ];

    function _uid() {
        const u = (typeof auth !== 'undefined' && auth.currentUser) || window.currentUser || null;
        return u ? u.uid : null;
    }

    function _key() { return STORAGE_PREFIX + (_uid() || 'guest'); }

    function _readMap() {
        try {
            const raw = localStorage.getItem(_key());
            const parsed = raw ? JSON.parse(raw) : {};
            return (parsed && typeof parsed === 'object') ? parsed : {};
        } catch (e) { return {}; }
    }

    function _scheduleCloudSync(mapObj) {
        const uid = _uid();
        if (!uid || typeof db === 'undefined' || navigator.onLine === false) return;
        clearTimeout(_cloudSaveTimer);
        _cloudSaveTimer = setTimeout(() => {
            db.collection('users').doc(uid).collection('progress').doc(CLOUD_DOC_ID).set({
                items: mapObj,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: false }).catch(() => {});
        }, 900);
    }

    function _writeMap(mapObj, syncCloud = true) {
        const keys = Object.keys(mapObj);
        if (keys.length > MAX_ITEMS) {
            keys.sort((a, b) => (Number(mapObj[a]?.resolved) - Number(mapObj[b]?.resolved)) || ((mapObj[b]?.updatedAt || 0) - (mapObj[a]?.updatedAt || 0)));
            keys.slice(MAX_ITEMS).forEach(k => delete mapObj[k]);
        }
        try { localStorage.setItem(_key(), JSON.stringify(mapObj)); } catch (e) {}
        if (syncCloud) _scheduleCloudSync(mapObj);
    }

    function _stripPlain(html) {
        return String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    }

    function _buildEntryBase(qObj, meta = {}, prev = {}) {
        const q = qObj || {};
        const isNum = q.questionType === 'numerical';
        const correctDisp = isNum
            ? String(q.numericalAnswer ?? '')
            : (Array.isArray(q.correctAnswers) && q.correctAnswers.length ? q.correctAnswers.join(', ') : (q.correctAnswer || prev.correctDisplay || ''));

        const qSnap = q.question ? {
            question: String(q.question).slice(0, 1200),
            options: q.options || null,
            correctAnswers: Array.isArray(q.correctAnswers) ? q.correctAnswers : (q.correctAnswer ? [q.correctAnswer] : []),
            questionType: q.questionType || 'mcq',
            numericalAnswer: q.numericalAnswer ?? null,
            numericalTolerance: q.numericalTolerance ?? 0,
            explanation: String(q.explanation || '').slice(0, 1400),
            pyqTag: q.pyqTag || '',
            ncertRef: q.ncertRef || ''
        } : (prev.qSnap || null);

        return {
            id: String(q.id || prev.id),
            path: String(q.path || meta.path || prev.path || ''),
            questionText: _stripPlain(q.rawQuestionText || q.question || prev.questionText || '').slice(0, 260),
            explanation: String(q.explanation || prev.explanation || '').slice(0, 1400),
            correctAnswers: Array.isArray(q.correctAnswers) ? q.correctAnswers : (prev.correctAnswers || []),
            correctDisplay: correctDisp || prev.correctDisplay || '',
            userAnswer: meta.userAnswer !== undefined ? String(meta.userAnswer || '') : (prev.userAnswer || ''),
            quadrant: meta.quadrant || prev.quadrant || '',
            timeSec: meta.timeSec !== undefined ? Number(meta.timeSec) : (prev.timeSec || 0),
            pyqTag: q.pyqTag || prev.pyqTag || '',
            ncertRef: q.ncertRef || prev.ncertRef || '',
            reason: prev.reason || '',
            note: prev.note || '',
            resolved: Boolean(prev.resolved),
            qSnap,
            updatedAt: Date.now()
        };
    }

    function registerQuestion(qObj, meta = {}) {
        if (!qObj || !qObj.id) return;
        _qRegistry.set(String(qObj.id), { qObj, meta });
    }

    function getEntry(qId) {
        if (!qId) return null;
        return _readMap()[String(qId)] || null;
    }

    function getAll() {
        const m = _readMap();
        return Object.values(m).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    }

    function getCount() {
        return Object.values(_readMap()).filter(e => !e.resolved).length;
    }

    function tagMistake(qObj, reasonId, meta = {}) {
        const qId = String(qObj?.id || '');
        if (!qId) return null;
        const map = _readMap();
        const prev = map[qId] || {};
        const nextReason = prev.reason === reasonId ? '' : reasonId;
        const entry = _buildEntryBase(qObj, meta, prev);
        entry.reason = nextReason;
        entry.resolved = false;
        if (!entry.reason && !entry.note) delete map[qId];
        else map[qId] = entry;
        _writeMap(map, true);
        return map[qId] || null;
    }

    function saveNote(qId, noteText, qObj = null, meta = {}) {
        const id = String(qId || '');
        if (!id) return null;
        const map = _readMap();
        const prev = map[id] || {};
        const reg = _qRegistry.get(id);
        const entry = _buildEntryBase(qObj || reg?.qObj || { id }, { ...(reg?.meta || {}), ...meta }, prev);
        entry.note = String(noteText || '').trim().slice(0, 320);
        entry.resolved = false;
        if (!entry.reason && !entry.note) delete map[id];
        else map[id] = entry;
        _writeMap(map, true);
        return map[id] || null;
    }

    function toggleResolved(qId) {
        const id = String(qId || '');
        const map = _readMap();
        if (!map[id]) return;
        map[id].resolved = !map[id].resolved;
        map[id].updatedAt = Date.now();
        _writeMap(map, true);
    }

    function deleteEntry(qId) {
        const id = String(qId || '');
        const map = _readMap();
        if (!map[id]) return;
        delete map[id];
        _writeMap(map, true);
    }

    async function syncFromCloud() {
        const uid = _uid();
        if (!uid || typeof db === 'undefined' || navigator.onLine === false) return;
        try {
            const snap = await db.collection('users').doc(uid).collection('progress').doc(CLOUD_DOC_ID).get();
            if (!snap.exists || !snap.data()?.items) return;
            const cloudItems = snap.data().items;
            const localMap = _readMap();
            let changed = false;
            Object.keys(cloudItems).forEach(k => {
                const c = cloudItems[k];
                const l = localMap[k];
                if (!l || (Number(c?.updatedAt) || 0) > (Number(l?.updatedAt) || 0)) {
                    localMap[k] = c;
                    changed = true;
                }
            });
            if (changed) _writeMap(localMap, false);
        } catch (e) {}
    }

    function getQuadrantBadgeHtml(qKey, timeSec = 0) {
        const secLbl = timeSec ? ` (${Math.round(timeSec)}s)` : '';
        const badges = {
            perfect: `<span style="font-size:10.5px; font-weight:900; background:var(--status-success-bg); color:var(--status-success); border:1px solid var(--status-success-border); padding:2px 8px; border-radius:999px;">⚡ Perfect${secLbl}</span>`,
            overtime: `<span style="font-size:10.5px; font-weight:900; background:var(--status-info-bg); color:var(--status-info); border:1px solid var(--status-info-border); padding:2px 8px; border-radius:999px;">🐢 Overtime${secLbl}</span>`,
            silly: `<span style="font-size:10.5px; font-weight:900; background:var(--status-warning-bg); color:var(--status-warning); border:1px solid var(--status-warning-border); padding:2px 8px; border-radius:999px;">🤦 Silly/Rushed${secLbl}</span>`,
            trap: `<span style="font-size:10.5px; font-weight:900; background:var(--status-danger-bg); color:var(--status-danger); border:1px solid var(--status-danger-border); padding:2px 8px; border-radius:999px;">🕳️ Time Trap${secLbl}</span>`
        };
        return badges[qKey] || '';
    }

    function renderInlineTaggerHtml(qObj, meta = {}) {
        if (!qObj || !qObj.id) return '';
        registerQuestion(qObj, meta);
        const qId = String(qObj.id);
        const safeJsId = qId.replace(/'/g, "\\'");
        const safeDomId = qId.replace(/[^a-zA-Z0-9_-]/g, '_');
        const existing = getEntry(qId);

        const pillsHtml = REASONS.map(r => {
            const active = existing && existing.reason === r.id;
            return `<button type="button" data-mb-reason="${r.id}" onclick="window.McqsMistakeBook.uiToggleReason('${safeJsId}', '${r.id}', '${safeDomId}')" style="padding:5px 10px; border-radius:999px; font-size:11px; font-weight:800; cursor:pointer; font-family:inherit; border:1.5px solid ${active ? r.color : 'var(--border-strong)'}; background:${active ? r.bg : 'var(--bg-card)'}; color:${active ? r.color : 'var(--text-secondary)'}; transition:0.14s ease;">${r.icon} ${r.label}</button>`;
        }).join('');

        return `
            <div id="mbInlineBox_${safeDomId}" style="margin-top:12px; background:var(--bg-elevated); border:1px dashed var(--border-strong); border-radius:12px; padding:10px 12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:7px;">
                    <span style="font-size:11px; font-weight:900; color:var(--text-secondary); text-transform:uppercase; letter-spacing:0.3px;">🏷️ Tag Mistake Reason → Mistake Notebook</span>
                    <span id="mbInlineSaved_${safeDomId}" style="font-size:10.5px; font-weight:800; color:var(--status-success);">${existing ? '✓ Saved in Notebook' : ''}</span>
                </div>
                <div id="mbInlinePills_${safeDomId}" style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:8px;">${pillsHtml}</div>
                <div style="display:flex; gap:7px; flex-wrap:wrap;">
                    <input type="text" id="mbInlineNote_${safeDomId}" value="${window.escapeHtml ? window.escapeHtml(existing?.note || '') : (existing?.note || '')}" placeholder="📝 Short takeaway note (e.g. Forgot negative sign / NCERT Pg 142)..." onkeydown="if(event.key==='Enter'){ event.preventDefault(); window.McqsMistakeBook.uiSaveNote('${safeJsId}', '${safeDomId}'); }" onblur="if(this.value.trim()) window.McqsMistakeBook.uiSaveNote('${safeJsId}', '${safeDomId}', true);" style="flex:1; min-width:190px; padding:7px 10px; border-radius:8px; border:1px solid var(--border-strong); background:var(--bg-card); color:var(--text-primary); font-size:12px; font-family:inherit; margin:0;">
                    <button type="button" onclick="window.McqsMistakeBook.uiSaveNote('${safeJsId}', '${safeDomId}')" style="padding:7px 12px; border-radius:8px; border:1px solid var(--accent-border); background:var(--accent-soft); color:var(--accent-primary); font-size:11.5px; font-weight:900; cursor:pointer; font-family:inherit;">💾 Save Note</button>
                </div>
            </div>
        `;
    }

    function uiToggleReason(qId, reasonId, domId) {
        const reg = _qRegistry.get(String(qId));
        const res = tagMistake(reg?.qObj || { id: qId }, reasonId, reg?.meta || {});
        const pillsWrap = document.getElementById('mbInlinePills_' + domId);
        if (pillsWrap) {
            pillsWrap.querySelectorAll('button[data-mb-reason]').forEach(btn => {
                const rid = btn.getAttribute('data-mb-reason');
                const rMeta = REASONS.find(x => x.id === rid);
                const active = Boolean(res && res.reason === rid);
                btn.style.borderColor = active ? rMeta.color : 'var(--border-strong)';
                btn.style.background = active ? rMeta.bg : 'var(--bg-card)';
                btn.style.color = active ? rMeta.color : 'var(--text-secondary)';
            });
        }
        const savedEl = document.getElementById('mbInlineSaved_' + domId);
        if (savedEl) savedEl.innerText = res ? '✓ Saved in Notebook' : '';
        if (res && typeof showNotification === 'function') {
            const rm = REASONS.find(x => x.id === res.reason);
            if (rm) showNotification(`📓 Tagged as ${rm.icon} ${rm.label} in Mistake Notebook!`);
        }
    }

    function uiSaveNote(qId, domId, silent = false) {
        const inp = document.getElementById('mbInlineNote_' + domId);
        if (!inp) return;
        const res = saveNote(qId, inp.value);
        const savedEl = document.getElementById('mbInlineSaved_' + domId);
        if (savedEl) savedEl.innerText = res ? '✓ Saved in Notebook' : '';
        if (!silent && typeof showNotification === 'function') {
            showNotification(res ? '💾 Takeaway note saved to Mistake Notebook!' : 'Note cleared.');
        }
    }

    return {
        REASONS,
        registerQuestion,
        getEntry,
        getAll,
        getCount,
        tagMistake,
        saveNote,
        toggleResolved,
        deleteEntry,
        syncFromCloud,
        getQuadrantBadgeHtml,
        renderInlineTaggerHtml,
        uiToggleReason,
        uiSaveNote
    };
})();

// ==========================================
// PHASE 6.3: ZERO-COST VOICE READ-ALOUD (TTS), DIGITAL SCRATCHPAD & MULTI-FOLDER BOOKMARKS
// 100% Browser-Native, Offline-Ready, 0 Extra Firestore Reads
// ==========================================
window.McqsVoiceTTS = (function initMcqsVoiceTTS() {
    const RATE_KEY = 'mcqsprep_tts_rate_v2';
    const VOICE_KEY = 'mcqsprep_tts_voice_v2';
    const RATES = [0.85, 0.96, 1.12, 1.3];
    const RATE_LABELS = { 0.85: '0.85×', 0.96: '1×', 1.12: '1.15×', 1.3: '1.3×' };

    let _activeBtn = null;
    let _activeOrigLabel = '';
    let _isSpeaking = false;
    let _isPaused = false;
    let _queue = []; // [{ text, pauseAfterMs, section }]
    let _qIdx = 0;
    let _pauseTimer = null;
    let _sessionTitle = '';
    let _rate = Number(localStorage.getItem(RATE_KEY) || 0.96);
    if (!RATES.includes(_rate)) _rate = 0.96;

    function _isSupported() {
        return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
    }

    function _texToSpeech(tex) {
        return String(tex || '')
            .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, ' $1 divided by $2 ')
            .replace(/\\sqrt\{([^{}]+)\}/g, ' square root of $1 ')
            .replace(/\^2\b/g, ' squared ')
            .replace(/\^3\b/g, ' cubed ')
            .replace(/\^\{([^{}]+)\}/g, ' to the power $1 ')
            .replace(/\\times/g, ' times ')
            .replace(/\\cdot/g, ' dot ')
            .replace(/\\pm/g, ' plus or minus ')
            .replace(/\\leq|\\le/g, ' less than or equal to ')
            .replace(/\\geq|\\ge/g, ' greater than or equal to ')
            .replace(/\\neq|\\ne/g, ' not equal to ')
            .replace(/\\approx/g, ' approximately equal to ')
            .replace(/\\rightarrow|\\to/g, ' gives ')
            .replace(/\\rightleftharpoons/g, ' in equilibrium with ')
            .replace(/\\Delta/g, ' delta ')
            .replace(/\\alpha/g, ' alpha ')
            .replace(/\\beta/g, ' beta ')
            .replace(/\\gamma/g, ' gamma ')
            .replace(/\\theta/g, ' theta ')
            .replace(/\\lambda/g, ' lambda ')
            .replace(/\\mu/g, ' mu ')
            .replace(/\\omega/g, ' omega ')
            .replace(/\\pi/g, ' pi ')
            .replace(/\\infty/g, ' infinity ')
            .replace(/\\text\{([^{}]+)\}/g, ' $1 ')
            .replace(/\\[a-zA-Z]+/g, ' ')
            .replace(/[{}]/g, ' ');
    }

    function _htmlOrNodeToStructuredLines(elOrHtml) {
        if (!elOrHtml) return [];
        const wrap = document.createElement('div');
        if (typeof elOrHtml === 'string') {
            wrap.innerHTML = elOrHtml;
        } else {
            wrap.appendChild(elOrHtml.cloneNode(true));
        }
        wrap.querySelectorAll('button, .mcqs-tts-ignore, script, style').forEach(n => n.remove());
        wrap.querySelectorAll('.katex').forEach(kNode => {
            const ann = kNode.querySelector('annotation[encoding="application/x-tex"]');
            const spoken = ann ? _texToSpeech(ann.textContent) : (kNode.textContent || '');
            kNode.replaceWith(document.createTextNode(' ' + spoken + ' '));
        });
        // Preserve natural paragraph, line, list, and table breaks as real breathing pauses
        wrap.querySelectorAll('br').forEach(br => br.replaceWith(document.createTextNode('\n')));
        wrap.querySelectorAll('p, div, li, tr, h1, h2, h3, h4, h5, h6').forEach(blk => {
            blk.insertAdjacentText('beforebegin', '\n');
            blk.insertAdjacentText('afterend', '\n');
        });
        wrap.querySelectorAll('td, th').forEach(cell => {
            cell.insertAdjacentText('afterend', ', ');
        });

        let raw = (wrap.textContent || '')
            .replace(/\$\$([\s\S]*?)\$\$/g, (_, m) => ' ' + _texToSpeech(m) + ' ')
            .replace(/\$([^$\n]+)\$/g, (_, m) => ' ' + _texToSpeech(m) + ' ')
            .replace(/\\\(([\s\S]*?)\\\)/g, (_, m) => ' ' + _texToSpeech(m) + ' ')
            .replace(/\\\[([\s\S]*?)\\\]/g, (_, m) => ' ' + _texToSpeech(m) + ' ')
            .replace(/->|→/g, ' gives ')
            .replace(/≥/g, ' greater than or equal to ')
            .replace(/≤/g, ' less than or equal to ')
            .replace(/\bStatement\s+I\b/g, 'Statement 1')
            .replace(/\bStatement\s+II\b/g, 'Statement 2')
            .replace(/\bAssertion\s*\(A\)/gi, 'Assertion A')
            .replace(/\bReason\s*\(R\)/gi, 'Reason R');

        return raw
            .split(/\n+/)
            .map(line => line.replace(/[ \t]+/g, ' ').replace(/,\s*,/g, ',').trim())
            .filter(line => line && line !== ',' && line !== '.');
    }

    // Breaks lines into natural human-breath phrases with realistic pauses
    function _linesToBreathQueue(lines, sectionLabel = 'Reading', endSectionPauseMs = 480) {
        const items = [];
        lines.forEach((line, lIdx) => {
            const sentences = line.split(/(?<=[.!?।])\s+/).map(s => s.trim()).filter(Boolean);
            sentences.forEach((sent, sIdx) => {
                const isLastInLine = sIdx === sentences.length - 1;
                if (sent.length <= 125) {
                    items.push({
                        text: sent,
                        section: sectionLabel,
                        pauseAfterMs: isLastInLine ? 420 : 280
                    });
                } else {
                    // Break long sentences cleanly at natural comma / semicolon / colon breath points
                    const clauses = sent.split(/(?<=[,;:\-–—])\s+/).map(c => c.trim()).filter(Boolean);
                    let buf = '';
                    clauses.forEach((cl, cIdx) => {
                        const candidate = buf ? (buf + ' ' + cl) : cl;
                        if (buf && candidate.length > 105) {
                            items.push({ text: buf, section: sectionLabel, pauseAfterMs: 170 });
                            buf = cl;
                        } else {
                            buf = candidate;
                        }
                        if (cIdx === clauses.length - 1 && buf) {
                            items.push({ text: buf, section: sectionLabel, pauseAfterMs: isLastInLine ? 420 : 280 });
                        }
                    });
                }
            });
            if (lIdx === lines.length - 1 && items.length > 0) {
                items[items.length - 1].pauseAfterMs = endSectionPauseMs;
            }
        });
        return items;
    }

    function _scoreVoiceNaturalness(v) {
        if (!v) return -999;
        const name = String(v.name || '');
        const lang = String(v.lang || '');
        if (!/^en/i.test(lang)) return -100;

        let score = 0;
        const isNaturalNeural = /natural|neural|online|wavenet|siri|enhanced|premium/i.test(name);
        const isGoogle = /google/i.test(name);
        const isIndian = /en[-_]IN/i.test(lang) || /\bindia|neerja|prabhat|rishi|isha|veena/i.test(name);
        const isOldRobotic = /microsoft\s+(ravi|heera|david|zira|mark|hazel|george|susan)\b/i.test(name) && !isNaturalNeural;

        if (isNaturalNeural) score += 120;
        else if (isGoogle) score += 95;
        else score += 30;

        if (isIndian && (isNaturalNeural || isGoogle)) score += 45;
        else if (isIndian && !isOldRobotic) score += 20;

        if (/neerja|aria|jenny|sonia|libby|samantha|google uk english female|google us english/i.test(name)) score += 25;
        if (isOldRobotic) score -= 50;
        if (v.localService === false) score += 15; // Cloud neural voices sound dramatically more human
        return score;
    }

    function _getRankedEnglishVoices() {
        if (!_isSupported()) return [];
        try {
            const all = window.speechSynthesis.getVoices() || [];
            return all
                .filter(v => /^en/i.test(v.lang || ''))
                .sort((a, b) => _scoreVoiceNaturalness(b) - _scoreVoiceNaturalness(a));
        } catch (e) { return []; }
    }

    function _pickPreferredVoice() {
        const ranked = _getRankedEnglishVoices();
        if (!ranked.length) return null;
        const savedName = localStorage.getItem(VOICE_KEY) || '';
        if (savedName) {
            const saved = ranked.find(v => v.name === savedName);
            if (saved) return saved;
        }
        return ranked[0];
    }

    function _ensureMiniBar() {
        let bar = document.getElementById('mcqsTtsMiniPlayer');
        if (bar) return bar;
        bar = document.createElement('div');
        bar.id = 'mcqsTtsMiniPlayer';
        bar.style.cssText = 'position:fixed; bottom:16px; left:50%; transform:translateX(-50%); z-index:99985; display:none; align-items:center; gap:8px; flex-wrap:wrap; max-width:calc(100vw - 24px); background:rgba(13,18,32,0.97); color:#f8fafc; border:1.5px solid rgba(253,184,19,0.55); border-radius:999px; padding:7px 12px; box-shadow:0 14px 36px rgba(0,0,0,0.65); backdrop-filter:blur(12px); font-family:inherit; box-sizing:border-box;';
        document.body.appendChild(bar);
        return bar;
    }

    function _renderMiniBar() {
        const bar = _ensureMiniBar();
        if (!_isSpeaking) {
            bar.style.display = 'none';
            return;
        }
        const currItem = _queue[_qIdx] || {};
        const secLbl = currItem.section || _sessionTitle || 'Reading';
        const voices = _getRankedEnglishVoices().slice(0, 12);
        const activeVoice = _pickPreferredVoice();
        const voiceOpts = voices.map(v => {
            const shortName = v.name.replace(/^Microsoft\s+/i, '').replace(/\s+Online\s+\(Natural\)\s*-\s*/i, ' ★ ').replace(/\s+-\s+English/i, '').slice(0, 30);
            return `<option value="${window.escapeHtml ? window.escapeHtml(v.name) : v.name}" ${activeVoice && v.name === activeVoice.name ? 'selected' : ''}>${window.escapeHtml ? window.escapeHtml(shortName) : shortName}</option>`;
        }).join('');

        bar.style.display = 'flex';
        bar.innerHTML = `
            <span style="font-size:11.5px; font-weight:900; color:#fdb813; white-space:nowrap;">🔊 ${window.escapeHtml ? window.escapeHtml(secLbl) : secLbl}</span>
            <button type="button" onclick="window.McqsVoiceTTS.togglePause()" style="background:rgba(255,255,255,0.1); color:#fff; border:1px solid rgba(255,255,255,0.2); border-radius:999px; padding:4px 10px; font-size:11px; font-weight:800; cursor:pointer; font-family:inherit;">${_isPaused ? '▶ Resume' : '⏸ Pause'}</button>
            <button type="button" onclick="window.McqsVoiceTTS.cycleRate()" style="background:rgba(56,189,248,0.16); color:#38bdf8; border:1px solid rgba(56,189,248,0.4); border-radius:999px; padding:4px 9px; font-size:11px; font-weight:900; cursor:pointer; font-family:inherit;">${RATE_LABELS[_rate] || (_rate + '×')}</button>
            ${voices.length > 1 ? `<select title="Choose Natural Voice" onchange="window.McqsVoiceTTS.setVoice(this.value)" style="max-width:145px; background:#0b101d; color:#e2e8f0; border:1px solid rgba(255,255,255,0.2); border-radius:999px; padding:3px 8px; font-size:11px; font-weight:700; margin:0; font-family:inherit;">${voiceOpts}</select>` : ''}
            <button type="button" onclick="window.McqsVoiceTTS.stop()" style="background:rgba(239,68,68,0.2); color:#fca5a5; border:1px solid rgba(239,68,68,0.45); border-radius:999px; padding:4px 9px; font-size:11px; font-weight:900; cursor:pointer; font-family:inherit;">⏹ Stop</button>
        `;
    }

    function _resetActiveButton() {
        if (_activeBtn && _activeOrigLabel) {
            _activeBtn.innerHTML = _activeOrigLabel;
            _activeBtn.classList.remove('is-speaking');
        }
        _activeBtn = null;
        _activeOrigLabel = '';
    }

    function stop() {
        clearTimeout(_pauseTimer);
        _pauseTimer = null;
        _isSpeaking = false;
        _isPaused = false;
        _queue = [];
        _qIdx = 0;
        if (_isSupported()) {
            try { window.speechSynthesis.cancel(); } catch (e) {}
        }
        _resetActiveButton();
        _renderMiniBar();
    }

    function _speakCurrentItem() {
        if (!_isSpeaking || _isPaused) return;
        if (_qIdx >= _queue.length) {
            stop();
            return;
        }
        const item = _queue[_qIdx];
        _renderMiniBar();

        const utt = new SpeechSynthesisUtterance(item.text);
        const voice = _pickPreferredVoice();
        if (voice) {
            utt.voice = voice;
            utt.lang = voice.lang;
        } else {
            utt.lang = 'en-IN';
        }
        utt.rate = _rate;
        utt.pitch = 1.0;

        utt.onend = () => {
            if (!_isSpeaking || _isPaused) return;
            _qIdx++;
            if (_qIdx >= _queue.length) {
                stop();
                return;
            }
            const delay = Math.round((item.pauseAfterMs || 260) / Math.max(0.85, _rate));
            _pauseTimer = setTimeout(_speakCurrentItem, delay);
        };
        utt.onerror = (e) => {
            if (e && (e.error === 'interrupted' || e.error === 'canceled')) return;
            stop();
        };

        try {
            window.speechSynthesis.speak(utt);
        } catch (e) { stop(); }
    }

    function _startQueue(queueItems, btnEl, titleLabel) {
        if (!_isSupported()) {
            if (typeof showNotification === 'function') showNotification('⚠️ Voice Read-Aloud is not supported in this browser.');
            return;
        }
        const wasSameBtn = Boolean(btnEl && _activeBtn === btnEl && _isSpeaking);
        stop();
        if (wasSameBtn) return;

        if (!queueItems || !queueItems.length) {
            if (typeof showNotification === 'function') showNotification('⚠️ No readable text found here.');
            return;
        }

        _queue = queueItems;
        _qIdx = 0;
        _isSpeaking = true;
        _isPaused = false;
        _sessionTitle = titleLabel || 'Reading';

        if (btnEl) {
            _activeBtn = btnEl;
            _activeOrigLabel = btnEl.innerHTML;
            btnEl.innerHTML = '⏹️ Stop';
            btnEl.classList.add('is-speaking');
        }
        _renderMiniBar();
        _speakCurrentItem();
    }

    function toggleElement(elOrId, btnEl = null, label = 'Explanation') {
        const targetEl = typeof elOrId === 'string' ? document.getElementById(elOrId) : elOrId;
        const lines = _htmlOrNodeToStructuredLines(targetEl);
        const q = _linesToBreathQueue(lines, label, 420);
        _startQueue(q, btnEl, label);
    }

    function speakQuestion(qObj, opts = {}) {
        if (!qObj || typeof qObj !== 'object') return;
        const btnEl = opts.btnEl || null;
        if (btnEl && _activeBtn === btnEl && _isSpeaking) {
            stop();
            return;
        }

        const queue = [];
        // 1. Question Stem
        const qLines = _htmlOrNodeToStructuredLines(qObj.question || qObj.rawQuestionText || '');
        if (qLines.length) {
            queue.push({ text: 'Question.', section: 'Question', pauseAfterMs: 360 });
            queue.push(..._linesToBreathQueue(qLines, 'Question', 520));
        }

        // 2. Options (for MCQs)
        if (opts.includeOptions !== false && qObj.questionType !== 'numerical' && qObj.options) {
            const letters = ['A', 'B', 'C', 'D'].filter(l => qObj.options[l]);
            letters.forEach((letter, idx) => {
                const oLines = _htmlOrNodeToStructuredLines(qObj.options[letter]);
                if (oLines.length) {
                    oLines[0] = `Option ${letter}. ${oLines[0]}`;
                    queue.push(..._linesToBreathQueue(oLines, `Option ${letter}`, idx === letters.length - 1 ? 520 : 340));
                }
            });
        }

        // 3. Correct Answer (for Review / Bookmarks)
        if (opts.includeAnswer) {
            if (qObj.questionType === 'numerical') {
                queue.push({ text: `The correct numerical answer is ${qObj.numericalAnswer}.`, section: 'Correct Answer', pauseAfterMs: 480 });
            } else {
                const corrKeys = Array.isArray(qObj.correctAnswers) && qObj.correctAnswers.length
                    ? qObj.correctAnswers
                    : (qObj.correctAnswer ? [qObj.correctAnswer] : []);
                if (corrKeys.length) {
                    const corrSummary = corrKeys.map(k => {
                        const txt = qObj.options && qObj.options[k] ? _htmlOrNodeToStructuredLines(qObj.options[k]).join(' ') : '';
                        return txt ? `Option ${k}, ${txt}` : `Option ${k}`;
                    }).join(' and ');
                    queue.push(..._linesToBreathQueue([`The correct answer is ${corrSummary}.`], 'Correct Answer', 520));
                }
            }
        }

        // 4. Explanation (for Review / Full Read)
        if (opts.includeExplanation && qObj.explanation) {
            const eLines = _htmlOrNodeToStructuredLines(qObj.explanation);
            if (eLines.length) {
                queue.push({ text: 'Explanation.', section: 'Explanation', pauseAfterMs: 360 });
                queue.push(..._linesToBreathQueue(eLines, 'Explanation', 320));
            }
        }

        _startQueue(queue, btnEl, opts.includeExplanation ? 'Full Question & Solution' : 'Question & Options');
    }

    function togglePause() {
        if (!_isSpeaking) return;
        clearTimeout(_pauseTimer);
        if (_isPaused) {
            _isPaused = false;
            _renderMiniBar();
            _speakCurrentItem();
        } else {
            _isPaused = true;
            try { window.speechSynthesis.cancel(); } catch (e) {}
            _renderMiniBar();
        }
    }

    function setVoice(voiceName) {
        if (!voiceName) return;
        try { localStorage.setItem(VOICE_KEY, voiceName); } catch (e) {}
        if (_isSpeaking) {
            clearTimeout(_pauseTimer);
            try { window.speechSynthesis.cancel(); } catch (e) {}
            _isPaused = false;
            _speakCurrentItem();
        }
    }

    function cycleRate(btnEl = null) {
        const idx = RATES.indexOf(_rate);
        _rate = RATES[(idx + 1) % RATES.length];
        try { localStorage.setItem(RATE_KEY, String(_rate)); } catch (e) {}
        const lbl = RATE_LABELS[_rate] || `${_rate}×`;
        if (btnEl) btnEl.textContent = lbl;
        document.querySelectorAll('.mcqs-tts-rate-btn').forEach(b => { b.textContent = lbl; });
        if (typeof showNotification === 'function') showNotification(`🔊 Voice Speed: ${lbl}`);
        if (_isSpeaking && !_isPaused) {
            clearTimeout(_pauseTimer);
            try { window.speechSynthesis.cancel(); } catch (e) {}
            _renderMiniBar();
            _speakCurrentItem();
        }
    }

    function getRate() { return RATE_LABELS[_rate] || '1×'; }

    window.addEventListener('mcqs:routechange', stop);
    window.addEventListener('popstate', stop);
    window.addEventListener('hashchange', stop);
    if (_isSupported() && typeof window.speechSynthesis.onvoiceschanged !== 'undefined') {
        window.speechSynthesis.onvoiceschanged = () => {
            if (_isSpeaking) _renderMiniBar();
        };
    }

    return { toggleElement, speakQuestion, togglePause, setVoice, stop, cycleRate, getRate };
})();

window.McqsScratchpad = (function initMcqsScratchpad() {
    const _sheetsByKey = {}; // { [key]: Array<{color, width, erase, points: [{x, y}]}> }
    let _isOpen = false;
    let _currentKey = 'global';
    let _solidPaper = false;
    let _tool = 'pen'; // 'pen' | 'eraser'
    let _color = '#fdb813';
    let _width = 2.6;
    let _drawing = false;
    let _activeStroke = null;
    let _canvas = null;
    let _ctx = null;

    function _injectCss() {
        if (document.getElementById('mcqs-scratchpad-css')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-scratchpad-css';
        st.textContent = `
            #mcqsScratchpadOverlay {
                position: fixed; inset: 0; z-index: 99992; display: none; flex-direction: column;
                background: rgba(5, 9, 20, 0.36); user-select: none; -webkit-user-select: none;
            }
            #mcqsScratchpadOverlay.is-solid {
                background-color: #0b1120;
                background-image:
                    linear-gradient(to right, rgba(148,163,184,0.12) 1px, transparent 1px),
                    linear-gradient(to bottom, rgba(148,163,184,0.12) 1px, transparent 1px);
                background-size: 26px 26px;
            }
            :root[data-theme="light"] #mcqsScratchpadOverlay.is-solid {
                background-color: #ffffff;
                background-image:
                    linear-gradient(to right, rgba(148,163,184,0.22) 1px, transparent 1px),
                    linear-gradient(to bottom, rgba(148,163,184,0.22) 1px, transparent 1px);
            }
            .sp-toolbar {
                display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;
                padding: 8px 12px; background: rgba(11, 16, 30, 0.96); color: #f8fafc;
                border-bottom: 1.5px solid rgba(253, 184, 19, 0.45); box-shadow: 0 6px 22px rgba(0,0,0,0.5);
                z-index: 2;
            }
            .sp-group { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
            .sp-swatch {
                width: 24px; height: 24px; border-radius: 50%; border: 2px solid rgba(255,255,255,0.25);
                cursor: pointer; padding: 0; transition: transform 0.14s ease;
            }
            .sp-swatch.active { border-color: #ffffff; transform: scale(1.18); box-shadow: 0 0 10px rgba(253,184,19,0.7); }
            .sp-btn {
                border-radius: 8px; padding: 5px 10px; font-size: 11.5px; font-weight: 800; cursor: pointer;
                border: 1px solid rgba(255,255,255,0.18); background: rgba(255,255,255,0.08); color: #f8fafc;
                font-family: inherit; display: inline-flex; align-items: center; gap: 4px;
            }
            .sp-btn.active { background: #fdb813; color: #000; border-color: #fdb813; }
            .sp-btn-close { background: #ef4444; border-color: #ef4444; color: #fff; }
            #mcqsScratchpadCanvas {
                flex: 1; width: 100%; height: 100%; display: block; touch-action: none; cursor: crosshair;
            }
        `;
        document.head.appendChild(st);
    }

    function _ensureOverlay() {
        _injectCss();
        let ov = document.getElementById('mcqsScratchpadOverlay');
        if (ov) return ov;

        ov = document.createElement('div');
        ov.id = 'mcqsScratchpadOverlay';
        ov.innerHTML = `
            <div class="sp-toolbar" onclick="event.stopPropagation()">
                <div class="sp-group">
                    <span style="font-size:12px; font-weight:900; color:#fdb813;">✏️ Rough Sheet</span>
                    <button type="button" class="sp-swatch active" data-sp-col="#fdb813" style="background:#fdb813;" title="Gold Ink" onclick="window.McqsScratchpad._setColor('#fdb813')"></button>
                    <button type="button" class="sp-swatch" data-sp-col="#38bdf8" style="background:#38bdf8;" title="Sky Ink" onclick="window.McqsScratchpad._setColor('#38bdf8')"></button>
                    <button type="button" class="sp-swatch" data-sp-col="#ef4444" style="background:#ef4444;" title="Red Ink" onclick="window.McqsScratchpad._setColor('#ef4444')"></button>
                    <button type="button" class="sp-swatch" data-sp-col="#ffffff" style="background:#ffffff;" title="White Ink" onclick="window.McqsScratchpad._setColor('#ffffff')"></button>
                    <button type="button" class="sp-swatch" data-sp-col="#0f172a" style="background:#0f172a;" title="Dark Ink" onclick="window.McqsScratchpad._setColor('#0f172a')"></button>
                </div>
                <div class="sp-group">
                    <button type="button" class="sp-btn active" data-sp-w="2.6" onclick="window.McqsScratchpad._setWidth(2.6)">S</button>
                    <button type="button" class="sp-btn" data-sp-w="5" onclick="window.McqsScratchpad._setWidth(5)">M</button>
                    <button type="button" class="sp-btn" id="spEraserBtn" onclick="window.McqsScratchpad._toggleEraser()">🧽 Eraser</button>
                    <button type="button" class="sp-btn" id="spPaperBtn" onclick="window.McqsScratchpad._togglePaper()">📄 Grid Paper</button>
                    <button type="button" class="sp-btn" onclick="window.McqsScratchpad.undo()">↩️ Undo</button>
                    <button type="button" class="sp-btn" onclick="window.McqsScratchpad.clear()">🗑️ Clear</button>
                    <button type="button" class="sp-btn sp-btn-close" onclick="window.McqsScratchpad.close()">✕ Done</button>
                </div>
            </div>
            <canvas id="mcqsScratchpadCanvas"></canvas>
        `;
        document.body.appendChild(ov);

        _canvas = document.getElementById('mcqsScratchpadCanvas');
        _ctx = _canvas.getContext('2d');

        const getPt = (e) => {
            const rect = _canvas.getBoundingClientRect();
            return { x: e.clientX - rect.left, y: e.clientY - rect.top };
        };

        _canvas.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            _canvas.setPointerCapture?.(e.pointerId);
            _drawing = true;
            const pt = getPt(e);
            _activeStroke = {
                color: _color,
                width: _tool === 'eraser' ? 22 : _width,
                erase: _tool === 'eraser',
                points: [pt]
            };
            if (!_sheetsByKey[_currentKey]) _sheetsByKey[_currentKey] = [];
            _sheetsByKey[_currentKey].push(_activeStroke);
            _drawSegment(_activeStroke, pt, pt);
        });

        _canvas.addEventListener('pointermove', (e) => {
            if (!_drawing || !_activeStroke) return;
            e.preventDefault();
            const pt = getPt(e);
            const prev = _activeStroke.points[_activeStroke.points.length - 1];
            _activeStroke.points.push(pt);
            _drawSegment(_activeStroke, prev, pt);
        });

        const endStroke = () => {
            _drawing = false;
            _activeStroke = null;
        };
        _canvas.addEventListener('pointerup', endStroke);
        _canvas.addEventListener('pointercancel', endStroke);

        window.addEventListener('resize', () => {
            if (_isOpen) _resizeAndRedraw();
        }, { passive: true });

        return ov;
    }

    function _drawSegment(stroke, p1, p2) {
        if (!_ctx) return;
        _ctx.save();
        _ctx.lineCap = 'round';
        _ctx.lineJoin = 'round';
        _ctx.lineWidth = stroke.width;
        if (stroke.erase) {
            _ctx.globalCompositeOperation = 'destination-out';
            _ctx.strokeStyle = 'rgba(0,0,0,1)';
        } else {
            _ctx.globalCompositeOperation = 'source-over';
            _ctx.strokeStyle = stroke.color;
        }
        _ctx.beginPath();
        _ctx.moveTo(p1.x, p1.y);
        _ctx.lineTo(p2.x, p2.y);
        _ctx.stroke();
        _ctx.restore();
    }

    function _resizeAndRedraw() {
        if (!_canvas || !_ctx) return;
        const rect = _canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        _canvas.width = Math.max(1, Math.floor(rect.width * dpr));
        _canvas.height = Math.max(1, Math.floor(rect.height * dpr));
        _ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        _ctx.clearRect(0, 0, rect.width, rect.height);

        const strokes = _sheetsByKey[_currentKey] || [];
        strokes.forEach(s => {
            if (!s.points || !s.points.length) return;
            if (s.points.length === 1) {
                _drawSegment(s, s.points[0], s.points[0]);
                return;
            }
            for (let i = 1; i < s.points.length; i++) {
                _drawSegment(s, s.points[i - 1], s.points[i]);
            }
        });
    }

    function _syncToolbarUI() {
        document.querySelectorAll('#mcqsScratchpadOverlay .sp-swatch').forEach(sw => {
            sw.classList.toggle('active', _tool === 'pen' && sw.getAttribute('data-sp-col') === _color);
        });
        document.querySelectorAll('#mcqsScratchpadOverlay [data-sp-w]').forEach(btn => {
            btn.classList.toggle('active', Number(btn.getAttribute('data-sp-w')) === _width);
        });
        const erBtn = document.getElementById('spEraserBtn');
        if (erBtn) erBtn.classList.toggle('active', _tool === 'eraser');
        const pBtn = document.getElementById('spPaperBtn');
        if (pBtn) {
            pBtn.classList.toggle('active', _solidPaper);
            pBtn.textContent = _solidPaper ? '🪟 See Question' : '📄 Grid Paper';
        }
        const ov = document.getElementById('mcqsScratchpadOverlay');
        if (ov) ov.classList.toggle('is-solid', _solidPaper);
    }

    function open(sheetKey = 'global') {
        const ov = _ensureOverlay();
        _currentKey = String(sheetKey || 'global');
        const isLight = document.documentElement.getAttribute('data-theme') === 'light';
        if (isLight && _color === '#ffffff') _color = '#0f172a';
        _isOpen = true;
        ov.style.display = 'flex';
        _syncToolbarUI();
        requestAnimationFrame(_resizeAndRedraw);
    }

    function close() {
        const ov = document.getElementById('mcqsScratchpadOverlay');
        if (ov) ov.style.display = 'none';
        _isOpen = false;
    }

    function toggle(sheetKey = 'global') {
        if (_isOpen && _currentKey === String(sheetKey || 'global')) close();
        else open(sheetKey);
    }

    function undo() {
        const list = _sheetsByKey[_currentKey];
        if (list && list.length > 0) {
            list.pop();
            _resizeAndRedraw();
        }
    }

    function clear() {
        _sheetsByKey[_currentKey] = [];
        _resizeAndRedraw();
    }

    window.addEventListener('keydown', (e) => {
        if (_isOpen && e.key === 'Escape') close();
    });

    return {
        open,
        close,
        toggle,
        undo,
        clear,
        _setColor: (c) => { _color = c; _tool = 'pen'; _syncToolbarUI(); },
        _setWidth: (w) => { _width = Number(w) || 2.6; _syncToolbarUI(); },
        _toggleEraser: () => { _tool = _tool === 'eraser' ? 'pen' : 'eraser'; _syncToolbarUI(); },
        _togglePaper: () => { _solidPaper = !_solidPaper; _syncToolbarUI(); }
    };
})();

window.McqsBookmarkFolders = (function initMcqsBookmarkFolders() {
    const LOCAL_PREFIX = 'mcqsprep_bm_folders_v1_';
    const DEFAULT_FOLDERS = [
        { id: 'general', name: 'General Saved', icon: '🔖', builtin: true },
        { id: 'numericals', name: 'Tough Numericals', icon: '🔢', builtin: true },
        { id: 'exam_revise', name: 'Revise Before Exam', icon: '⚡', builtin: true },
        { id: 'ncert_lines', name: 'Tricky NCERT Lines', icon: '📖', builtin: true }
    ];

    let _customFolders = [];       // [{ id, name, icon }]
    let _assignments = {};         // { [qId]: ['numericals', 'exam_revise'] }
    let _activeFolderFilter = 'ALL';
    let _searchQuery = '';
    let _cachedDocs = [];
    let _lastPickerQId = '';

    function _uid() {
        const u = (typeof auth !== 'undefined' && auth.currentUser) || window.currentUser || null;
        return u ? u.uid : null;
    }

    function _localKey() { return LOCAL_PREFIX + (_uid() || 'guest'); }

    function _saveLocal() {
        try {
            localStorage.setItem(_localKey(), JSON.stringify({
                customFolders: _customFolders,
                assignments: _assignments
            }));
        } catch (e) {}
    }

    function _loadLocal() {
        try {
            const raw = JSON.parse(localStorage.getItem(_localKey()) || 'null');
            if (raw && typeof raw === 'object') {
                _customFolders = Array.isArray(raw.customFolders) ? raw.customFolders : [];
                _assignments = (raw.assignments && typeof raw.assignments === 'object') ? raw.assignments : {};
            }
        } catch (e) {}
    }

    function hydrateFromDoc(docData) {
        _loadLocal();
        if (!docData || typeof docData !== 'object') return;
        if (Array.isArray(docData.customFolders)) _customFolders = docData.customFolders;
        if (docData.assignments && typeof docData.assignments === 'object') _assignments = docData.assignments;
        _saveLocal();
    }

    async function _syncCloud() {
        _saveLocal();
        const uid = _uid();
        if (!uid || typeof db === 'undefined') return;
        try {
            await db.collection('users').doc(uid).collection('data').doc('bookmarks').set({
                list: Array.isArray(userBookmarks) ? userBookmarks : [],
                customFolders: _customFolders,
                assignments: _assignments,
                lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
        } catch (e) {}
    }

    function getAllFolders() {
        return [...DEFAULT_FOLDERS, ..._customFolders];
    }

    function getFoldersForQuestion(qId) {
        const id = String(qId || '');
        const isSaved = Array.isArray(userBookmarks) && userBookmarks.includes(id);
        if (!isSaved) return [];
        const assigned = Array.isArray(_assignments[id]) && _assignments[id].length > 0
            ? _assignments[id]
            : ['general'];
        const validIds = new Set(getAllFolders().map(f => f.id));
        const clean = assigned.filter(fid => validIds.has(fid));
        return clean.length ? clean : ['general'];
    }

    async function toggleQuestionInFolder(qId, folderId) {
        const id = String(qId || '');
        if (!id) return;
        const curr = new Set(getFoldersForQuestion(id));
        if (curr.has(folderId)) {
            curr.delete(folderId);
        } else {
            curr.add(folderId);
            if (folderId !== 'general' && curr.size > 1 && !Array.isArray(_assignments[id])) {
                curr.delete('general');
            }
        }

        if (curr.size === 0) {
            userBookmarks = (userBookmarks || []).filter(x => x !== id);
            delete _assignments[id];
        } else {
            if (!Array.isArray(userBookmarks)) userBookmarks = [];
            if (!userBookmarks.includes(id)) userBookmarks.push(id);
            _assignments[id] = Array.from(curr);
        }

        await _syncCloud();
        _renderPickerModalBody(id);
        const onQuiz = window.McqsRouter ? window.McqsRouter.getRoute().type === 'quiz' : window.location.hash === '#/quiz';
        if (onQuiz && typeof renderQuizInterface === 'function') renderQuizInterface();
        const onBookmarks = window.McqsRouter ? window.McqsRouter.getRoute().type === 'bookmarks' : window.location.hash === '#/bookmarks';
        if (onBookmarks) _renderBookmarksDom();
    }

    async function createCustomFolder(nameRaw, iconRaw = '📁') {
        const name = String(nameRaw || '').trim().slice(0, 32);
        if (!name) {
            if (typeof showNotification === 'function') showNotification('⚠️ Enter a folder name.');
            return null;
        }
        const newFolder = {
            id: 'cf_' + Date.now().toString(36),
            name,
            icon: String(iconRaw || '📁').trim().slice(0, 4) || '📁',
            builtin: false
        };
        _customFolders.push(newFolder);
        await _syncCloud();
        if (typeof showNotification === 'function') showNotification(`📁 Created folder "${name}"!`);
        return newFolder;
    }

    async function deleteCustomFolder(folderId) {
        const target = _customFolders.find(f => f.id === folderId);
        if (!target) return;
        if (!confirm(`Delete custom folder "${target.name}"?\n\nQuestions inside will remain safely saved under General Saved.`)) return;
        _customFolders = _customFolders.filter(f => f.id !== folderId);
        Object.keys(_assignments).forEach(qId => {
            if (Array.isArray(_assignments[qId])) {
                _assignments[qId] = _assignments[qId].filter(fid => fid !== folderId);
                if (_assignments[qId].length === 0) _assignments[qId] = ['general'];
            }
        });
        if (_activeFolderFilter === folderId) _activeFolderFilter = 'ALL';
        await _syncCloud();
        _renderBookmarksDom();
        if (typeof showNotification === 'function') showNotification(`🗑️ Deleted folder "${target.name}"`);
    }

    function removeQuestionCompletely(qId) {
        const id = String(qId || '');
        userBookmarks = (userBookmarks || []).filter(x => x !== id);
        delete _assignments[id];
        _cachedDocs = _cachedDocs.filter(d => d.id !== id);
        _syncCloud();
    }

    function _renderPickerModalBody(qId) {
        const body = document.getElementById('mcqsBmPickerBody');
        if (!body) return;
        const safeId = String(qId).replace(/'/g, "\\'");
        const selectedSet = new Set(getFoldersForQuestion(qId));
        const folders = getAllFolders();

        const rowsHtml = folders.map(f => {
            const active = selectedSet.has(f.id);
            const escFid = f.id.replace(/'/g, "\\'");
            return `
                <button type="button" onclick="window.McqsBookmarkFolders.toggleQuestionInFolder('${safeId}', '${escFid}')" style="width:100%; display:flex; align-items:center; justify-content:space-between; gap:10px; padding:11px 13px; border-radius:11px; cursor:pointer; font-family:inherit; border:1.5px solid ${active ? 'var(--accent-primary)' : 'var(--border-strong)'}; background:${active ? 'var(--accent-soft)' : 'var(--bg-elevated)'}; color:var(--text-primary); text-align:left; font-size:13.5px; font-weight:800;">
                    <span>${window.escapeHtml(f.icon)} ${window.escapeHtml(f.name)}</span>
                    <span style="font-size:12px; color:${active ? 'var(--accent-primary)' : 'var(--text-secondary)'};">${active ? '✓ Saved' : '+ Add'}</span>
                </button>
            `;
        }).join('');

        body.innerHTML = `
            <div style="display:flex; flex-direction:column; gap:8px; margin-bottom:14px;">${rowsHtml}</div>
            <div style="display:flex; gap:7px; margin-bottom:12px;">
                <input type="text" id="mcqsNewBmFolderInp" placeholder="New folder (e.g. Organic Reactions)..." maxlength="32" onkeydown="if(event.key==='Enter'){ event.preventDefault(); window.McqsBookmarkFolders._createFromPicker('${safeId}'); }" style="flex:1; padding:9px 11px; border-radius:9px; border:1px solid var(--border-strong); background:var(--bg-elevated); color:var(--text-primary); font-size:12.5px; margin:0; font-family:inherit;">
                <button type="button" onclick="window.McqsBookmarkFolders._createFromPicker('${safeId}')" style="padding:9px 13px; border-radius:9px; border:none; background:var(--accent-primary); color:var(--accent-on-primary); font-size:12px; font-weight:900; cursor:pointer; font-family:inherit;">+ Create</button>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                ${selectedSet.size > 0
                    ? `<button type="button" onclick="window.McqsBookmarkFolders._removeFromPicker('${safeId}')" style="padding:8px 12px; border-radius:9px; border:1px solid var(--status-danger-border); background:var(--status-danger-bg); color:var(--status-danger); font-size:12px; font-weight:800; cursor:pointer; font-family:inherit;">🗑️ Remove Bookmark</button>`
                    : `<span style="font-size:11.5px; color:var(--text-secondary);">Tap any folder above to save</span>`}
                <button type="button" onclick="window.McqsBookmarkFolders.closePicker()" style="padding:8px 18px; border-radius:9px; border:none; background:var(--status-success); color:#fff; font-size:12.5px; font-weight:900; cursor:pointer; font-family:inherit;">Done ✓</button>
            </div>
        `;
    }

    function openFolderPicker(qId) {
        if (!_uid()) {
            if (typeof showAuthModal === 'function') showAuthModal();
            return;
        }
        _loadLocal();
        _lastPickerQId = String(qId);

        // Quick-auto-add to General Saved on first tap if not bookmarked yet, then let user switch folders smoothly
        if (!Array.isArray(userBookmarks)) userBookmarks = [];
        if (!userBookmarks.includes(_lastPickerQId)) {
            userBookmarks.push(_lastPickerQId);
            _assignments[_lastPickerQId] = ['general'];
            _syncCloud();
            const onQuiz = window.McqsRouter ? window.McqsRouter.getRoute().type === 'quiz' : window.location.hash === '#/quiz';
            if (onQuiz && typeof renderQuizInterface === 'function') renderQuizInterface();
        }

        let modal = document.getElementById('mcqsBmFolderPickerModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'mcqsBmFolderPickerModal';
            modal.style.cssText = 'position:fixed; inset:0; background:rgba(5,8,17,0.78); backdrop-filter:blur(6px); z-index:99996; display:none; align-items:center; justify-content:center; padding:16px; box-sizing:border-box;';
            modal.addEventListener('click', closePicker);
            document.body.appendChild(modal);
        }

        modal.innerHTML = `
            <div onclick="event.stopPropagation()" style="width:100%; max-width:420px; max-height:86vh; overflow-y:auto; background:var(--bg-card); border:1.5px solid var(--accent-border); border-radius:18px; padding:20px 18px; box-shadow:0 24px 60px rgba(0,0,0,0.55); color:var(--text-primary); box-sizing:border-box;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                    <h3 style="margin:0; font-size:17px; font-weight:900;">🔖 Save to Revision Folder</h3>
                    <button type="button" onclick="window.McqsBookmarkFolders.closePicker()" style="background:var(--bg-elevated); border:1px solid var(--border-strong); color:var(--text-secondary); width:30px; height:30px; border-radius:8px; cursor:pointer; font-weight:800;">✕</button>
                </div>
                <div id="mcqsBmPickerBody"></div>
            </div>
        `;
        modal.style.display = 'flex';
        _renderPickerModalBody(_lastPickerQId);
    }

    function closePicker() {
        const modal = document.getElementById('mcqsBmFolderPickerModal');
        if (modal) modal.style.display = 'none';
    }

    function _getFilteredDocs() {
        const qLow = _searchQuery.trim().toLowerCase();
        return _cachedDocs.filter(q => {
            const fIds = getFoldersForQuestion(q.id);
            if (_activeFolderFilter !== 'ALL' && !fIds.includes(_activeFolderFilter)) return false;
            if (qLow) {
                const hay = `${q.question || ''} ${q.path || ''} ${q.pyqTag || ''} ${q.ncertRef || ''}`.toLowerCase();
                if (!hay.includes(qLow)) return false;
            }
            return true;
        });
    }

    function _renderBookmarksDom() {
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const folders = getAllFolders();
        const folderCounts = {};
        folders.forEach(f => { folderCounts[f.id] = 0; });
        _cachedDocs.forEach(q => {
            getFoldersForQuestion(q.id).forEach(fid => {
                if (folderCounts[fid] !== undefined) folderCounts[fid]++;
            });
        });

        const filtered = _getFilteredDocs();
        const activeFolderObj = folders.find(f => f.id === _activeFolderFilter);

        const folderPillsHtml = [
            `<button type="button" onclick="window.McqsBookmarkFolders.setFilter('ALL')" style="padding:7px 13px; border-radius:999px; font-size:12px; font-weight:800; cursor:pointer; font-family:inherit; border:1.5px solid ${_activeFolderFilter === 'ALL' ? 'var(--accent-primary)' : 'var(--border-strong)'}; background:${_activeFolderFilter === 'ALL' ? 'var(--accent-primary)' : 'var(--bg-elevated)'}; color:${_activeFolderFilter === 'ALL' ? 'var(--accent-on-primary)' : 'var(--text-secondary)'};">📚 All (${_cachedDocs.length})</button>`,
            ...folders.map(f => {
                const act = _activeFolderFilter === f.id;
                const escFid = f.id.replace(/'/g, "\\'");
                return `<span style="display:inline-flex; align-items:center; gap:4px;">
                    <button type="button" onclick="window.McqsBookmarkFolders.setFilter('${escFid}')" style="padding:7px 12px; border-radius:999px; font-size:12px; font-weight:800; cursor:pointer; font-family:inherit; border:1.5px solid ${act ? 'var(--accent-primary)' : 'var(--border-strong)'}; background:${act ? 'var(--accent-primary)' : 'var(--bg-elevated)'}; color:${act ? 'var(--accent-on-primary)' : 'var(--text-secondary)'};">${window.escapeHtml(f.icon)} ${window.escapeHtml(f.name)} (${folderCounts[f.id] || 0})</button>
                    ${!f.builtin ? `<button type="button" title="Delete custom folder" onclick="window.McqsBookmarkFolders.deleteCustomFolder('${escFid}')" style="width:22px; height:22px; border-radius:50%; border:1px solid var(--status-danger-border); background:var(--status-danger-bg); color:var(--status-danger); font-size:10px; font-weight:900; cursor:pointer;">✕</button>` : ''}
                </span>`;
            })
        ].join('');

        const cardsHtml = filtered.map((q, idx) => {
            const safeQId = String(q.id).replace(/'/g, "\\'");
            const trailArr = (q.path || '').split(' > ').filter(Boolean);
            const topicLbl = trailArr.length && typeof getTopicDisplayTrail === 'function'
                ? getTopicDisplayTrail(trailArr, ' › ')
                : (typeof formatCleanTopicTitle === 'function' ? formatCleanTopicTitle(trailArr.pop() || 'Saved Question') : 'Saved Question');

            const fBadges = getFoldersForQuestion(q.id).map(fid => {
                const fObj = folders.find(x => x.id === fid);
                return fObj ? `<span style="font-size:10.5px; font-weight:800; background:var(--accent-soft); color:var(--accent-primary); border:1px solid var(--accent-border); padding:2px 8px; border-radius:999px;">${window.escapeHtml(fObj.icon)} ${window.escapeHtml(fObj.name)}</span>` : '';
            }).join('');

            const isNum = q.questionType === 'numerical';
            const optsHtml = isNum ? `
                <div style="background:var(--status-success-bg); border:1px solid var(--status-success-border); border-radius:10px; padding:10px 13px; margin-bottom:12px; font-size:13.5px; font-weight:800; color:var(--status-success);">
                    🔢 Official Answer: ${window.escapeHtml(String(q.numericalAnswer ?? ''))}${Number(q.numericalTolerance) > 0 ? ` (±${q.numericalTolerance})` : ''}
                </div>
            ` : `
                <div style="display:grid; grid-template-columns:1fr; gap:8px; margin-bottom:14px;">
                    ${['A', 'B', 'C', 'D'].map(opt => {
                        const text = q.options ? q.options[opt] : '';
                        if (!text) return '';
                        const isCorr = Array.isArray(q.correctAnswers) ? q.correctAnswers.includes(opt) : (q.correctAnswer === opt);
                        return `<div class="q-review-opt ${isCorr ? 'is-correct' : ''}" id="bmOpt_${q.id}_${opt}">
                            <span style="width:24px; height:24px; border-radius:6px; background:${isCorr ? 'var(--status-success)' : 'var(--bg-inset)'}; color:${isCorr ? '#ffffff' : 'var(--text-secondary)'}; display:inline-flex; align-items:center; justify-content:center; font-weight:900; font-size:11.5px; flex-shrink:0;">${opt}</span>
                            <span style="flex:1;">${window.sanitizeHtml(text)}</span>
                            ${isCorr ? '<span style="color:var(--status-success); font-weight:900; font-size:12px;">✔ Correct</span>' : ''}
                        </div>`;
                    }).join('')}
                </div>
            `;

            return `
                <div class="review-item" id="bmCard_${q.id}">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                            <span style="background:var(--status-purple-bg); color:var(--status-purple); border:1px solid var(--status-purple-border); padding:3px 10px; border-radius:999px; font-size:11px; font-weight:800;">#${idx + 1} • ${window.escapeHtml(topicLbl)}</span>
                            ${fBadges}
                        </div>
                        <div style="display:flex; gap:6px;">
                            <button type="button" onclick="window.McqsBookmarkFolders.openFolderPicker('${safeQId}')" style="background:var(--bg-elevated); border:1px solid var(--border-strong); color:var(--text-primary); border-radius:8px; padding:4px 10px; cursor:pointer; font-size:11.5px; font-weight:800; font-family:inherit;">📁 Folders</button>
                            <button type="button" onclick="removeBookmark('${safeQId}')" style="background:var(--status-danger-bg); border:1px solid var(--status-danger-border); color:var(--status-danger); border-radius:8px; padding:4px 10px; cursor:pointer; font-size:11.5px; font-weight:800; font-family:inherit;">✕</button>
                        </div>
                    </div>
                    ${typeof window.renderMcqsTrustBadgesHtml === 'function' ? window.renderMcqsTrustBadgesHtml(q) : ''}
                    <div style="font-weight:600; font-size:15px; line-height:1.6; margin-bottom:14px; color:var(--text-primary);" id="bmQ_${q.id}">${window.sanitizeHtml(q.question)}</div>
                    ${q.imageUrl ? `<img src="${q.imageUrl}" style="max-height:180px; max-width:100%; border-radius:10px; margin-bottom:14px; display:block; border:1px solid var(--border-subtle); cursor:zoom-in;" onclick="if(typeof openStudentDiagramLightbox==='function') openStudentDiagramLightbox(this.src, 'Question Image')">` : ''}
                    ${optsHtml}
                    <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                        <button type="button" onclick="toggleViewAnswer('bmSol_${safeQId}')" class="mv-action-pill gold">👁 View Explanation</button>
                        <button type="button" onclick="window.McqsBookmarkFolders._speakFull('${safeQId}', this)" class="mv-action-pill">🔊 Read Full</button>
                        <button type="button" onclick="window.McqsVoiceTTS.toggleElement('bmExp_${safeQId}', this, 'Explanation')" class="mv-action-pill">🔊 Exp Only</button>
                        <button type="button" onclick="window.McqsBookmarkFolders._askAi('${safeQId}')" class="mv-action-pill" style="border-color:rgba(124,58,237,0.45); color:#c084fc;">✨ Ask AI</button>
                    </div>
                    <div id="bmSol_${q.id}" class="quiz-explanation">
                        <strong style="color:var(--status-warning); display:block; margin-bottom:6px;">Explanation:</strong>
                        <span id="bmExp_${q.id}">${window.sanitizeHtml(q.explanation || 'No detailed explanation provided by the author.')}</span>
                    </div>
                </div>`;
        }).join('');

        mc.innerHTML = `
            <div class="mv-shell page-transition">
                <div class="mcqs-inner-command-header" style="margin-bottom:0;">
                    <div class="mcqs-crumb-bar">
                        <span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span>
                        <span style="color:var(--text-muted-soft); font-size:12px;">›</span>
                        <span class="mcqs-crumb-pill active">🔖 Revision Bookmark Folders</span>
                    </div>
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                        <div style="display:flex; align-items:center; gap:12px;">
                            <div style="width:46px; height:46px; border-radius:13px; background:var(--status-purple-bg); border:1.5px solid var(--status-purple-border); display:flex; align-items:center; justify-content:center; font-size:22px; flex-shrink:0;">🔖</div>
                            <div>
                                <h1 style="margin:0; font-size:clamp(20px, 2.5vw, 26px); font-weight:900; color:var(--text-primary);">Revision Bookmark Folders</h1>
                                <div style="font-size:12.5px; color:var(--text-secondary); margin-top:3px;"><b style="color:var(--status-purple);">${_cachedDocs.length}</b> saved question${_cachedDocs.length === 1 ? '' : 's'} organized across <b>${folders.length}</b> folders.</div>
                            </div>
                        </div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            ${filtered.length > 0 ? `<button type="button" class="mcqs-btn-gold" style="padding:9px 15px; font-size:12.5px;" onclick="window.McqsBookmarkFolders.practiceCurrentFolder()">🚀 Practice ${activeFolderObj ? window.escapeHtml(activeFolderObj.name) : 'All'} (${filtered.length} Qs)</button>` : ''}
                            <button type="button" class="mcqs-btn-glass" style="padding:8px 13px; font-size:12px;" onclick="window.McqsBookmarkFolders.promptNewFolder()">➕ New Folder</button>
                        </div>
                    </div>
                </div>

                <div class="mv-panel" style="padding:14px; display:flex; flex-direction:column; gap:10px;">
                    <div style="display:flex; flex-wrap:wrap; gap:7px; align-items:center;">${folderPillsHtml}</div>
                    <input type="text" value="${window.escapeHtml(_searchQuery)}" placeholder="🔍 Search inside saved questions..." oninput="window.McqsBookmarkFolders.setSearch(this.value)" style="margin:0; padding:9px 12px; border-radius:10px; border:1px solid var(--border-strong); background:var(--bg-elevated); color:var(--text-primary); font-size:13px;">
                </div>

                <div>${filtered.length > 0 ? cardsHtml : `<div class="mv-panel" style="text-align:center; padding:34px 18px; color:var(--text-secondary);">No saved questions inside this folder yet. Tap <b>🔖 Save</b> during any quiz to organize questions here!</div>`}</div>
            </div>
        `;

        const delims = [
            { left: '$$', right: '$$', display: true },
            { left: '$', right: '$', display: false },
            { left: '\\(', right: '\\)', display: false },
            { left: '\\[', right: '\\]', display: true }
        ];
        if (typeof renderMathInElement === 'function') {
            filtered.forEach(q => {
                const elQ = document.getElementById('bmQ_' + q.id);
                if (elQ) renderMathInElement(elQ, { delimiters: delims, throwOnError: false });
                ['A', 'B', 'C', 'D'].forEach(opt => {
                    const elO = document.getElementById(`bmOpt_${q.id}_${opt}`);
                    if (elO) renderMathInElement(elO, { delimiters: delims, throwOnError: false });
                });
                const elE = document.getElementById('bmExp_' + q.id);
                if (elE) renderMathInElement(elE, { delimiters: delims, throwOnError: false });
            });
        }
    }

    async function renderBookmarksPage() {
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        _loadLocal();

        if (!_uid()) {
            mc.innerHTML = `<div class="mv-shell page-transition"><div class="mv-panel" style="text-align:center; padding:38px 20px;"><div style="font-size:42px; margin-bottom:10px;">🔒</div><h3 style="margin:0 0 8px 0;">Sign In Required</h3><p style="color:var(--text-secondary); font-size:13.5px; margin:0 0 20px 0;">Sign in with Google to sync your Revision Bookmark Folders across devices.</p><button class="mcqs-btn-gold" onclick="showAuthModal()">🔑 Sign In with Google</button></div></div>`;
            return;
        }

        const savedIds = Array.isArray(userBookmarks) ? userBookmarks : [];
        if (savedIds.length === 0) {
            _cachedDocs = [];
            _renderBookmarksDom();
            return;
        }

        mc.innerHTML = `<div class="mv-shell page-transition"><div class="mv-panel" style="text-align:center; padding:36px;"><h3>🔖 Loading ${savedIds.length} Bookmarked Questions...</h3></div></div>`;

        try {
            const fetched = [];
            for (let i = 0; i < savedIds.length; i += 10) {
                const chunk = savedIds.slice(i, i + 10);
                const snap = await db.collection('content').where(firebase.firestore.FieldPath.documentId(), 'in', chunk).get();
                snap.forEach(doc => fetched.push({ id: doc.id, ...doc.data() }));
            }
            _cachedDocs = fetched;
            _renderBookmarksDom();
        } catch (e) {
            mc.innerHTML = `<div class="mv-shell"><div class="mv-panel"><p style="color:var(--status-danger);">Error loading bookmarks: ${window.escapeHtml(e.message)}</p></div></div>`;
        }
    }

    return {
        hydrateFromDoc,
        openFolderPicker,
        closePicker,
        toggleQuestionInFolder,
        createCustomFolder,
        deleteCustomFolder,
        removeQuestionCompletely,
        renderBookmarksPage,
        setFilter: (fid) => { _activeFolderFilter = fid; _renderBookmarksDom(); },
        setSearch: (q) => { _searchQuery = q; _renderBookmarksDom(); },
        promptNewFolder: async () => {
            const name = prompt('Enter a name for your new Revision Folder (e.g. Organic Reactions, Weak Physics):');
            if (name && name.trim()) {
                await createCustomFolder(name.trim(), '📁');
                _renderBookmarksDom();
            }
        },
        practiceCurrentFolder: () => {
            const filtered = _getFilteredDocs();
            if (!filtered.length) return;
            const fObj = getAllFolders().find(f => f.id === _activeFolderFilter);
            const title = fObj ? `Bookmarks > ${fObj.name}` : 'Bookmarks > All Saved Questions';
            if (typeof window.launchCustomQuestionSet === 'function') {
                window.launchCustomQuestionSet(title, filtered, 'instant');
            }
        },
        _createFromPicker: async (qId) => {
            const inp = document.getElementById('mcqsNewBmFolderInp');
            if (!inp || !inp.value.trim()) return;
            const created = await createCustomFolder(inp.value.trim(), '📁');
            if (created) await toggleQuestionInFolder(qId, created.id);
        },
        _removeFromPicker: (qId) => {
            removeQuestionCompletely(qId);
            closePicker();
            if (typeof showNotification === 'function') showNotification('🗑️ Bookmark removed');
            const onQuiz = window.McqsRouter ? window.McqsRouter.getRoute().type === 'quiz' : window.location.hash === '#/quiz';
            if (onQuiz && typeof renderQuizInterface === 'function') renderQuizInterface();
            const onBookmarks = window.McqsRouter ? window.McqsRouter.getRoute().type === 'bookmarks' : window.location.hash === '#/bookmarks';
            if (onBookmarks) _renderBookmarksDom();
        },
        _askAi: (qId) => {
            const q = _cachedDocs.find(x => x.id === qId);
            if (q && typeof window.askAiAboutQuestion === 'function') {
                window.askAiAboutQuestion(q, null, { quizPath: q.path || 'Bookmarks' });
            }
        },
        _speakFull: (qId, btnEl) => {
            const q = _cachedDocs.find(x => x.id === qId);
            if (q && window.McqsVoiceTTS) {
                window.McqsVoiceTTS.speakQuestion(q, { includeOptions: true, includeAnswer: true, includeExplanation: true, btnEl });
            }
        }
    };
})();

// ==========================================
// PHASE 7.1: SYLLABUS PRIORITY (A/B/C) & REAL CHAPTER MASTERY ENGINE
// 1-Doc Cached Firestore Config (settings/syllabus_priority_config) — 0 Extra Rules Needed
// ==========================================
window.McqsSyllabusPriority = (function initMcqsSyllabusPriorityV1() {
    const CACHE_KEY = 'mcqs_syllabus_priority_v1';
    const CACHE_TTL_MS = 15 * 60 * 1000;
    let _map = {}; // { [fullPath]: { tier: 'A'|'B'|'C', note: '2-3 Qs/yr' } }
    let _fetchedAt = 0;

    const TIER_META = {
        A: { label: 'Priority A', short: '🔥 P-A', title: 'High-Weightage Core Chapter', color: '#ef4444', bg: 'rgba(239,68,68,0.15)', border: 'rgba(239,68,68,0.45)' },
        B: { label: 'Priority B', short: '⚡ P-B', title: 'Medium-Weightage Score Booster', color: '#f59e0b', bg: 'rgba(245,158,11,0.16)', border: 'rgba(245,158,11,0.45)' },
        C: { label: 'Priority C', short: '📌 P-C', title: 'Low-Weightage / Selective Chapter', color: '#38bdf8', bg: 'rgba(56,189,248,0.14)', border: 'rgba(56,189,248,0.42)' }
    };

    try {
        const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
        if (cached && cached.map && typeof cached.map === 'object') {
            _map = cached.map;
            _fetchedAt = Number(cached.fetchedAt) || 0;
        }
    } catch (e) {}

    function setMap(newMap) {
        _map = (newMap && typeof newMap === 'object') ? { ...newMap } : {};
        _fetchedAt = Date.now();
        try { localStorage.setItem(CACHE_KEY, JSON.stringify({ map: _map, fetchedAt: _fetchedAt })); } catch (e) {}
    }

    function getMap() { return _map; }

    async function fetchFromCloud(force = false) {
        if (!force && _fetchedAt && (Date.now() - _fetchedAt) < CACHE_TTL_MS) return _map;
        if (typeof db === 'undefined' || navigator.onLine === false) return _map;
        try {
            const snap = await db.collection('settings').doc('syllabus_priority_config').get();
            if (snap.exists && snap.data()?.priorities && typeof snap.data().priorities === 'object') {
                setMap(snap.data().priorities);
            } else {
                _fetchedAt = Date.now();
            }
        } catch (e) {}
        return _map;
    }

    function _normPath(p) {
        return String(p || '')
            .split(' > ')
            .map(s => s.replace(/^\d+\.\s*/, '').trim().toLowerCase())
            .filter(Boolean)
            .join(' > ');
    }

    function getPriority(fullPath) {
        if (!fullPath) return null;
        const key = String(fullPath).trim();
        let entry = _map[key];
        if (!entry) {
            const targetNorm = _normPath(key);
            const hitKey = Object.keys(_map).find(k => _normPath(k) === targetNorm);
            if (hitKey) entry = _map[hitKey];
        }
        if (!entry || !TIER_META[entry.tier]) return null;
        return entry;
    }

    function renderBadgeHtml(fullPath, compact = false) {
        const p = getPriority(fullPath);
        if (!p) return '';
        const meta = TIER_META[p.tier];
        const text = compact ? meta.short : `${p.tier === 'A' ? '🔥' : (p.tier === 'B' ? '⚡' : '📌')} ${meta.label}`;
        const tip = window.escapeHtml ? window.escapeHtml(`${meta.title}${p.note ? ' — ' + p.note : ''}`) : meta.title;
        return `<span title="${tip}" style="display:inline-flex; align-items:center; gap:3px; background:${meta.bg}; color:${meta.color}; border:1px solid ${meta.border}; padding:${compact ? '2px 7px' : '2px 9px'}; border-radius:999px; font-size:${compact ? '10px' : '10.5px'}; font-weight:900; white-space:nowrap; vertical-align:middle;">${text}</span>`;
    }

    function computeChapterMastery(fullPath) {
        const target = String(fullPath || '').trim();
        if (!target) return { solved: 0, correct: 0, wrong: 0, skipped: 0, accuracy: 0, status: 'not_started' };

        const u = (typeof auth !== 'undefined' && auth.currentUser) || window.currentUser || null;
        const uid = u ? u.uid : 'guest';
        let localMap = {};
        try { localMap = JSON.parse(localStorage.getItem(`mcqsprep_topic_progress_v2_${uid}`) || '{}') || {}; } catch (e) {}

        const corrSet = new Set();
        const wrongSet = new Set();
        const skipSet = new Set();

        Object.keys(localMap).forEach(pKey => {
            if (pKey === target || pKey.startsWith(target + ' > ')) {
                const rec = localMap[pKey] || {};
                (rec.correctIds || []).forEach(id => corrSet.add(id));
                (rec.wrongIds || []).forEach(id => { if (!corrSet.has(id)) wrongSet.add(id); });
                (rec.skippedIds || []).forEach(id => { if (!corrSet.has(id) && !wrongSet.has(id)) skipSet.add(id); });
            }
        });

        const correct = corrSet.size;
        const wrong = wrongSet.size;
        const solved = correct + wrong;
        const accuracy = solved > 0 ? Math.round((correct / solved) * 100) : 0;

        let status = 'not_started';
        if (solved > 0) {
            if (accuracy >= 85) status = 'mastered';
            else if (accuracy >= 60) status = 'improving';
            else status = 'weak';
        }
        return { solved, correct, wrong, skipped: skipSet.size, accuracy, status };
    }

    function renderMasteryPillHtml(stats) {
        const s = stats || { status: 'not_started', accuracy: 0 };
        const map = {
            mastered: `<span style="font-size:10.5px; font-weight:900; background:var(--status-success-bg); color:var(--status-success); border:1px solid var(--status-success-border); padding:2px 8px; border-radius:999px; white-space:nowrap;">✅ Mastered</span>`,
            improving: `<span style="font-size:10.5px; font-weight:900; background:var(--status-warning-bg); color:var(--status-warning); border:1px solid var(--status-warning-border); padding:2px 8px; border-radius:999px; white-space:nowrap;">📈 Improving</span>`,
            weak: `<span style="font-size:10.5px; font-weight:900; background:var(--status-danger-bg); color:var(--status-danger); border:1px solid var(--status-danger-border); padding:2px 8px; border-radius:999px; white-space:nowrap;">🚨 Weak</span>`,
            not_started: `<span style="font-size:10.5px; font-weight:800; background:var(--bg-card); color:var(--text-secondary); border:1px solid var(--border-strong); padding:2px 8px; border-radius:999px; white-space:nowrap;">⚪ Not Started</span>`
        };
        return map[s.status] || map.not_started;
    }

    return { TIER_META, setMap, getMap, fetchFromCloud, getPriority, renderBadgeHtml, computeChapterMastery, renderMasteryPillHtml };
})();

// ==========================================
// PHASE 7.2: DAILY STUDY TARGETS, AUTOMATIC STUDY LOG & PERSISTENT POMODORO ENGINE
// 1-Doc Cloud Sync (users/{uid}/progress/__study_planner_v1__) — 0 Extra Rules Needed
// ==========================================
window.McqsStudyPlanner = (function initMcqsStudyPlannerCoreV1() {
    const STORE_PREFIX = 'mcqsprep_study_planner_v1_';
    const POMO_KEY = 'mcqsprep_pomodoro_live_v1';
    const CLOUD_DOC_ID = '__study_planner_v1__';
    const PRESETS = {
        '25_5': { focusMin: 25, breakMin: 5 },
        '50_10': { focusMin: 50, breakMin: 10 },
        '15_3': { focusMin: 15, breakMin: 3 }
    };

    let _cloudTimer = null;
    let _pomoInterval = null;

    function _uid() {
        const u = (typeof auth !== 'undefined' && auth.currentUser) || window.currentUser || null;
        return u ? u.uid : null;
    }

    function _storeKey() { return STORE_PREFIX + (_uid() || 'guest'); }

    function _toYmd(dObj) {
        const d = dObj instanceof Date ? dObj : new Date(dObj);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function getTodayYmd() { return _toYmd(new Date()); }

    function _readState() {
        try {
            const raw = JSON.parse(localStorage.getItem(_storeKey()) || 'null');
            if (raw && typeof raw === 'object') {
                return {
                    dailyMcqGoal: Number(raw.dailyMcqGoal) || 50,
                    dailyFocusGoalMin: Number(raw.dailyFocusGoalMin) || 60,
                    logs: (raw.logs && typeof raw.logs === 'object') ? raw.logs : {},
                    updatedAt: Number(raw.updatedAt) || 0
                };
            }
        } catch (e) {}
        return { dailyMcqGoal: 50, dailyFocusGoalMin: 60, logs: {}, updatedAt: 0 };
    }

    function _pruneLogs(logsObj) {
        const keep = new Set();
        for (let i = 0; i < 35; i++) {
            const d = new Date();
            d.setHours(12, 0, 0, 0);
            d.setDate(d.getDate() - i);
            keep.add(_toYmd(d));
        }
        const out = {};
        Object.keys(logsObj || {}).forEach(k => {
            if (keep.has(k)) out[k] = logsObj[k];
        });
        return out;
    }

    function _writeState(st, syncCloud = true) {
        const clean = {
            dailyMcqGoal: Math.min(300, Math.max(10, Number(st.dailyMcqGoal) || 50)),
            dailyFocusGoalMin: Math.min(480, Math.max(15, Number(st.dailyFocusGoalMin) || 60)),
            logs: _pruneLogs(st.logs),
            updatedAt: Date.now()
        };
        try { localStorage.setItem(_storeKey(), JSON.stringify(clean)); } catch (e) {}
        if (syncCloud) {
            const uid = _uid();
            if (uid && typeof db !== 'undefined' && navigator.onLine !== false) {
                clearTimeout(_cloudTimer);
                _cloudTimer = setTimeout(() => {
                    db.collection('users').doc(uid).collection('progress').doc(CLOUD_DOC_ID).set({
                        ...clean,
                        serverUpdatedAt: firebase.firestore.FieldValue.serverTimestamp()
                    }, { merge: false }).catch(() => {});
                }, 1000);
            }
        }
        mountHomeGoalStrip();
        return clean;
    }

    function _ensureDayEntry(st, ymd) {
        if (!st.logs[ymd] || typeof st.logs[ymd] !== 'object') {
            st.logs[ymd] = { mcqs: 0, correct: 0, wrong: 0, tests: 0, focusMin: 0, poms: 0, seenIds: [] };
        }
        const e = st.logs[ymd];
        e.mcqs = Number(e.mcqs) || 0;
        e.correct = Number(e.correct) || 0;
        e.wrong = Number(e.wrong) || 0;
        e.tests = Number(e.tests) || 0;
        e.focusMin = Number(e.focusMin) || 0;
        e.poms = Number(e.poms) || 0;
        if (!Array.isArray(e.seenIds)) e.seenIds = [];
        return e;
    }

    function getDayLog(ymd) {
        const st = _readState();
        const raw = st.logs[ymd] || {};
        return {
            mcqs: Number(raw.mcqs) || 0,
            correct: Number(raw.correct) || 0,
            wrong: Number(raw.wrong) || 0,
            tests: Number(raw.tests) || 0,
            focusMin: Number(raw.focusMin) || 0,
            poms: Number(raw.poms) || 0
        };
    }

    function getRecentDays(count = 7) {
        const st = _readState();
        const todayYmd = getTodayYmd();
        const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const list = [];
        for (let i = count - 1; i >= 0; i--) {
            const d = new Date();
            d.setHours(12, 0, 0, 0);
            d.setDate(d.getDate() - i);
            const ymd = _toYmd(d);
            const rec = st.logs[ymd] || {};
            list.push({
                date: ymd,
                dayShort: dayNames[d.getDay()],
                isToday: ymd === todayYmd,
                mcqs: Number(rec.mcqs) || 0,
                correct: Number(rec.correct) || 0,
                wrong: Number(rec.wrong) || 0,
                tests: Number(rec.tests) || 0,
                focusMin: Number(rec.focusMin) || 0,
                poms: Number(rec.poms) || 0
            });
        }
        return list;
    }

    function setGoals(mcqGoal, focusGoalMin) {
        const st = _readState();
        if (mcqGoal !== null && mcqGoal !== undefined) st.dailyMcqGoal = Number(mcqGoal) || 50;
        if (focusGoalMin !== null && focusGoalMin !== undefined) st.dailyFocusGoalMin = Number(focusGoalMin) || 60;
        _writeState(st, true);
        if (typeof showNotification === 'function') {
            showNotification(`🎯 Daily Target updated: ${st.dailyMcqGoal} MCQs • ${st.dailyFocusGoalMin}m Focus`);
        }
    }

    function logMcqOutcome(qId, isCorrect) {
        const st = _readState();
        const today = getTodayYmd();
        const entry = _ensureDayEntry(st, today);
        const idStr = String(qId || '');
        if (idStr && entry.seenIds.includes(idStr)) return;
        const prevHit = entry.mcqs >= st.dailyMcqGoal;

        if (idStr) {
            entry.seenIds.push(idStr);
            if (entry.seenIds.length > 320) entry.seenIds = entry.seenIds.slice(-320);
        }
        entry.mcqs++;
        if (isCorrect) entry.correct++;
        else entry.wrong++;

        _writeState(st, true);
        if (!prevHit && entry.mcqs >= st.dailyMcqGoal && typeof showNotification === 'function') {
            showNotification(`🎉 Daily Goal Achieved! You solved ${entry.mcqs}/${st.dailyMcqGoal} MCQs today!`);
        }
    }

    function logTestSession(payload = {}) {
        const st = _readState();
        const today = getTodayYmd();
        const entry = _ensureDayEntry(st, today);
        const prevHit = entry.mcqs >= st.dailyMcqGoal;

        entry.tests++;
        const addMin = Math.round((Number(payload.focusSec) || 0) / 60);
        if (addMin > 0) entry.focusMin += Math.min(240, addMin);

        if (Array.isArray(payload.items) && payload.items.length > 0) {
            payload.items.forEach(it => {
                const idStr = String(it?.id || '');
                if (idStr && entry.seenIds.includes(idStr)) return;
                if (idStr) entry.seenIds.push(idStr);
                entry.mcqs++;
                if (it.isCorrect) entry.correct++;
                else entry.wrong++;
            });
            if (entry.seenIds.length > 320) entry.seenIds = entry.seenIds.slice(-320);
        } else {
            const c = Math.max(0, Number(payload.correct) || 0);
            const w = Math.max(0, Number(payload.wrong) || 0);
            entry.mcqs += (c + w);
            entry.correct += c;
            entry.wrong += w;
        }

        _writeState(st, true);
        if (!prevHit && entry.mcqs >= st.dailyMcqGoal && typeof showNotification === 'function') {
            showNotification(`🎉 Daily Goal Achieved! You hit ${entry.mcqs}/${st.dailyMcqGoal} MCQs today!`);
        }
    }

    function logFocusMinutes(minutes, isCompletedPomodoro = false) {
        const mins = Math.max(1, Math.round(Number(minutes) || 0));
        const st = _readState();
        const entry = _ensureDayEntry(st, getTodayYmd());
        entry.focusMin += mins;
        if (isCompletedPomodoro) entry.poms++;
        _writeState(st, true);
    }

    async function syncFromCloud() {
        const uid = _uid();
        if (!uid || typeof db === 'undefined' || navigator.onLine === false) return;
        try {
            const snap = await db.collection('users').doc(uid).collection('progress').doc(CLOUD_DOC_ID).get();
            if (!snap.exists || !snap.data()) return;
            const cloud = snap.data();
            const local = _readState();
            const mergedLogs = { ...(local.logs || {}) };
            const cLogs = (cloud.logs && typeof cloud.logs === 'object') ? cloud.logs : {};

            Object.keys(cLogs).forEach(ymd => {
                const c = cLogs[ymd] || {};
                const l = mergedLogs[ymd] || {};
                mergedLogs[ymd] = {
                    mcqs: Math.max(Number(l.mcqs) || 0, Number(c.mcqs) || 0),
                    correct: Math.max(Number(l.correct) || 0, Number(c.correct) || 0),
                    wrong: Math.max(Number(l.wrong) || 0, Number(c.wrong) || 0),
                    tests: Math.max(Number(l.tests) || 0, Number(c.tests) || 0),
                    focusMin: Math.max(Number(l.focusMin) || 0, Number(c.focusMin) || 0),
                    poms: Math.max(Number(l.poms) || 0, Number(c.poms) || 0),
                    seenIds: Array.from(new Set([...(Array.isArray(l.seenIds) ? l.seenIds : []), ...(Array.isArray(c.seenIds) ? c.seenIds : [])])).slice(-320)
                };
            });

            const useCloudGoals = (Number(cloud.updatedAt) || 0) > (Number(local.updatedAt) || 0);
            _writeState({
                dailyMcqGoal: useCloudGoals ? (cloud.dailyMcqGoal || local.dailyMcqGoal) : local.dailyMcqGoal,
                dailyFocusGoalMin: useCloudGoals ? (cloud.dailyFocusGoalMin || local.dailyFocusGoalMin) : local.dailyFocusGoalMin,
                logs: mergedLogs
            }, false);
        } catch (e) {}
    }

    // ==========================================
    // BUILT-IN POMODORO FOCUS TIMER (PERSISTS ACROSS ROUTES & REFRESHES)
    // ==========================================
    function _defaultPomo() {
        return { preset: '25_5', mode: 'focus', focusMin: 25, breakMin: 5, remainingSec: 1500, running: false, endTimeMs: 0, subjectNote: '' };
    }

    function _readPomo() {
        try {
            const raw = JSON.parse(localStorage.getItem(POMO_KEY) || 'null');
            if (raw && typeof raw === 'object') {
                const p = { ..._defaultPomo(), ...raw };
                if (p.running && p.endTimeMs > 0) {
                    p.remainingSec = Math.max(0, Math.ceil((p.endTimeMs - Date.now()) / 1000));
                }
                return p;
            }
        } catch (e) {}
        return _defaultPomo();
    }

    function _savePomo(p) {
        try { localStorage.setItem(POMO_KEY, JSON.stringify(p)); } catch (e) {}
    }

    function _playGentleBell() {
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            const ctx = new AudioCtx();
            [523.25, 659.25, 783.99].forEach((freq, i) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.value = freq;
                const start = ctx.currentTime + i * 0.16;
                gain.gain.setValueAtTime(0.001, start);
                gain.gain.exponentialRampToValueAtTime(0.14, start + 0.04);
                gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(start);
                osc.stop(start + 0.7);
            });
        } catch (e) {}
    }

    function _renderFloatingMiniPill() {
        const p = _readPomo();
        let pill = document.getElementById('mcqsPomoMiniPill');
        const onPlanner = window.McqsRouter ? window.McqsRouter.getRoute().type === 'planner' : window.location.hash === '#/planner';
        const isAdmin = document.body.classList.contains('admin-mode');

        if (!p.running || onPlanner || isAdmin) {
            if (pill) pill.style.display = 'none';
            document.body.classList.remove('mcqs-pomo-pill-active');
            return;
        }
        document.body.classList.add('mcqs-pomo-pill-active');

        if (!pill) {
            pill = document.createElement('div');
            pill.id = 'mcqsPomoMiniPill';
            pill.style.cssText = 'position:fixed; bottom:18px; left:16px; z-index:99980; display:flex; align-items:center; gap:7px; background:rgba(13,18,32,0.96); color:#f8fafc; border:1.5px solid rgba(249,115,22,0.65); border-radius:999px; padding:6px 11px; box-shadow:0 10px 26px rgba(0,0,0,0.55); font-family:inherit; font-size:12px; font-weight:900;';
            document.body.appendChild(pill);
        }

        const isMobAppDock = window.innerWidth <= 860 && document.body.classList.contains('mcqs-is-installed-mobile-pwa') && !document.body.classList.contains('mcqs-quiz-screen-active');
        pill.style.bottom = isMobAppDock ? '68px' : '16px';
        pill.style.display = 'flex';
        const mm = String(Math.floor(p.remainingSec / 60)).padStart(2, '0');
        const ss = String(p.remainingSec % 60).padStart(2, '0');
        pill.innerHTML = `
            <span style="color:${p.mode === 'break' ? '#38bdf8' : '#fb923c'}; cursor:pointer;" onclick="if(typeof window.openStudyPlanner==='function') window.openStudyPlanner();">${p.mode === 'break' ? '☕' : '🍅'} ${mm}:${ss}</span>
            <button type="button" onclick="window.McqsStudyPlanner.pausePomodoro()" style="background:rgba(255,255,255,0.12); color:#fff; border:none; border-radius:999px; padding:2px 8px; font-size:10.5px; font-weight:800; cursor:pointer;">⏸</button>
        `;
    }

    function _handlePomodoroTick() {
        const p = _readPomo();
        if (!p.running) {
            clearInterval(_pomoInterval);
            _pomoInterval = null;
            _renderFloatingMiniPill();
            return;
        }
        const left = Math.max(0, Math.ceil((p.endTimeMs - Date.now()) / 1000));
        p.remainingSec = left;
        if (left <= 0) {
            p.running = false;
            p.endTimeMs = 0;
            _playGentleBell();
            if (p.mode === 'focus') {
                logFocusMinutes(p.focusMin, true);
                p.mode = 'break';
                p.remainingSec = p.breakMin * 60;
                if (typeof showNotification === 'function') {
                    showNotification(`🍅 ${p.focusMin}m Focus Complete! Logged to your Study Log. Take a ${p.breakMin}m break!`);
                }
            } else {
                p.mode = 'focus';
                p.remainingSec = p.focusMin * 60;
                if (typeof showNotification === 'function') {
                    showNotification('☕ Break over! Ready for your next deep-focus session?');
                }
            }
            _savePomo(p);
            clearInterval(_pomoInterval);
            _pomoInterval = null;
            _renderFloatingMiniPill();
            if (window.McqsStudyPlannerPage && typeof window.McqsStudyPlannerPage.rerenderIfActive === 'function') {
                window.McqsStudyPlannerPage.rerenderIfActive();
            }
            return;
        }
        _renderFloatingMiniPill();
    }

    function _ensurePomoTicker() {
        if (_pomoInterval) clearInterval(_pomoInterval);
        _pomoInterval = setInterval(_handlePomodoroTick, 1000);
        _renderFloatingMiniPill();
    }

    function startPomodoro() {
        const p = _readPomo();
        if (p.remainingSec <= 0) p.remainingSec = (p.mode === 'break' ? p.breakMin : p.focusMin) * 60;
        p.running = true;
        p.endTimeMs = Date.now() + p.remainingSec * 1000;
        _savePomo(p);
        _ensurePomoTicker();
    }

    function pausePomodoro() {
        const p = _readPomo();
        if (p.running && p.endTimeMs > 0) {
            p.remainingSec = Math.max(0, Math.ceil((p.endTimeMs - Date.now()) / 1000));
        }
        p.running = false;
        p.endTimeMs = 0;
        _savePomo(p);
        clearInterval(_pomoInterval);
        _pomoInterval = null;
        _renderFloatingMiniPill();
        if (window.McqsStudyPlannerPage && typeof window.McqsStudyPlannerPage.rerenderIfActive === 'function') {
            window.McqsStudyPlannerPage.rerenderIfActive();
        }
    }

    function resetPomodoro() {
        const p = _readPomo();
        p.running = false;
        p.endTimeMs = 0;
        p.remainingSec = (p.mode === 'break' ? p.breakMin : p.focusMin) * 60;
        _savePomo(p);
        clearInterval(_pomoInterval);
        _pomoInterval = null;
        _renderFloatingMiniPill();
    }

    function setPomodoroPreset(presetKey) {
        const def = PRESETS[presetKey] || PRESETS['25_5'];
        const p = _readPomo();
        p.preset = presetKey;
        p.focusMin = def.focusMin;
        p.breakMin = def.breakMin;
        p.mode = 'focus';
        p.running = false;
        p.endTimeMs = 0;
        p.remainingSec = def.focusMin * 60;
        _savePomo(p);
        clearInterval(_pomoInterval);
        _pomoInterval = null;
        _renderFloatingMiniPill();
    }

    function togglePomodoroMode() {
        const p = _readPomo();
        p.mode = p.mode === 'break' ? 'focus' : 'break';
        p.running = false;
        p.endTimeMs = 0;
        p.remainingSec = (p.mode === 'break' ? p.breakMin : p.focusMin) * 60;
        _savePomo(p);
        clearInterval(_pomoInterval);
        _pomoInterval = null;
        _renderFloatingMiniPill();
    }

    function finishPomodoroEarly() {
        const p = _readPomo();
        if (p.mode !== 'focus') return;
        const elapsedMin = Math.max(1, Math.round(((p.focusMin * 60) - p.remainingSec) / 60));
        logFocusMinutes(elapsedMin, elapsedMin >= Math.floor(p.focusMin * 0.8));
        p.running = false;
        p.endTimeMs = 0;
        p.remainingSec = p.focusMin * 60;
        _savePomo(p);
        clearInterval(_pomoInterval);
        _pomoInterval = null;
        _renderFloatingMiniPill();
        if (typeof showNotification === 'function') showNotification(`✅ Logged +${elapsedMin}m of focused study!`);
    }

    function setPomodoroSubject(txt) {
        const p = _readPomo();
        p.subjectNote = String(txt || '').slice(0, 60);
        _savePomo(p);
    }

    // Compact Daily Goal Strip Mounted Cleanly on Home Dashboard
    function mountHomeGoalStrip() {
        const isHome = window.McqsRouter && typeof window.McqsRouter.isHome === 'function'
            ? window.McqsRouter.isHome()
            : (window.location.pathname === '/' || window.location.pathname === '/index.html');
        if (!isHome) return;
        if (document.body.classList.contains('admin-mode') || document.body.classList.contains('mcqs-quiz-screen-active')) return;
        const mc = document.getElementById('dynamic-content');
        if (!mc || !mc.children.length) return;

        document.getElementById('mcqsDailyGoalStrip')?.remove();

        const st = _readState();
        const today = getDayLog(getTodayYmd());
        const pct = Math.min(100, Math.round((today.mcqs / Math.max(1, st.dailyMcqGoal)) * 100));
        const isLight = document.documentElement.getAttribute('data-theme') === 'light' || document.body.classList.contains('mcqs-mobile-web-mode');
        const bg = isLight ? '#ffffff' : 'rgba(13, 21, 39, 0.94)';
        const border = isLight ? '#cbd5e1' : 'rgba(16, 185, 129, 0.36)';
        const txtCol = isLight ? '#0f172a' : '#f8fafc';
        const subCol = isLight ? '#475569' : '#94a3b8';

        const stripHtml = `
            <section id="mcqsDailyGoalStrip" aria-label="Today's Study Goal" style="width:100%; max-width:1220px; margin:0 auto 12px auto; box-sizing:border-box; background:${bg}; border:1px solid ${border}; border-radius:14px; padding:10px 15px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; color:${txtCol};">
                <div class="daily-strip-left" style="display:flex; align-items:center; gap:11px; flex:1; min-width:210px;">
                    <div style="position:relative; width:36px; height:36px; flex-shrink:0;">
                        <svg width="36" height="36" viewBox="0 0 36 36" style="transform:rotate(-90deg);">
                            <circle cx="18" cy="18" r="14" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="4"/>
                            <circle cx="18" cy="18" r="14" fill="none" stroke="${pct >= 100 ? '#10b981' : '#f97316'}" stroke-width="4" stroke-dasharray="88" stroke-dashoffset="${Math.round(88 - (pct / 100) * 88)}" stroke-linecap="round"/>
                        </svg>
                        <span style="position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-size:9px; font-weight:900;">${pct}%</span>
                    </div>
                    <div style="min-width:0; flex:1;">
                        <div class="daily-strip-title" style="font-size:13px; font-weight:900;">Today's Goal: <span style="color:${pct >= 100 ? '#10b981' : '#f97316'};">${today.mcqs}/${st.dailyMcqGoal} MCQs</span> &nbsp;•&nbsp; ⏱️ <span>${today.focusMin}m Focus</span></div>
                        <div class="daily-strip-sub" style="font-size:11.5px; color:${subCol};">${pct >= 100 ? '🎉 Daily goal crushed! Keep your streak unstoppable.' : `${Math.max(0, st.dailyMcqGoal - today.mcqs)} more MCQs to hit today's target`}</div>
                    </div>
                </div>
                <div style="display:flex; gap:7px; flex-wrap:nowrap; flex-shrink:0;">
                    <button type="button" class="daily-strip-cta" onclick="if(typeof window.openStudyPlanner==='function') window.openStudyPlanner();" style="border:none; border-radius:9px; padding:7px 12px; font-size:12px; font-weight:900; cursor:pointer; font-family:inherit; background:linear-gradient(135deg, #f97316, #ea580c); color:#ffffff;">🍅 Focus Timer &amp; Planner &rarr;</button>
                </div>
            </section>
        `;

        const topRow = typeof window.__ensureMcqsTopGoalsRow === 'function' ? window.__ensureMcqsTopGoalsRow(mc) : null;
        if (topRow) topRow.insertAdjacentHTML('beforeend', stripHtml);
        else mc.insertAdjacentHTML('afterbegin', stripHtml);
    }

    function _bindHooks() {
        if (!window._mcqsPlannerDispatcherBound && window.McqsViewDispatcher && typeof window.McqsViewDispatcher.register === 'function') {
            window._mcqsPlannerDispatcherBound = true;
            window.McqsViewDispatcher.register({
                afterRender: (ctx) => {
                    if (ctx && ctx.isRootHome) setTimeout(mountHomeGoalStrip, 40);
                    _renderFloatingMiniPill();
                }
            });
        }
        const liveP = _readPomo();
        if (liveP.running) _ensurePomoTicker();
    }

    window.addEventListener('DOMContentLoaded', _bindHooks);
    window.addEventListener('load', () => { _bindHooks(); setTimeout(mountHomeGoalStrip, 340); });
    window.addEventListener('mcqs:routechange', _renderFloatingMiniPill);
    window.addEventListener('popstate', _renderFloatingMiniPill);
    window.addEventListener('hashchange', _renderFloatingMiniPill);
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') _handlePomodoroTick();
    });

    return {
        getState: _readState,
        getTodayYmd,
        getDayLog,
        getRecentDays,
        setGoals,
        logMcqOutcome,
        logTestSession,
        logFocusMinutes,
        syncFromCloud,
        getPomodoroState: _readPomo,
        startPomodoro,
        pausePomodoro,
        resetPomodoro,
        setPomodoroPreset,
        togglePomodoroMode,
        finishPomodoroEarly,
        setPomodoroSubject,
        mountHomeGoalStrip
    };
})();

// ==========================================
// PHASE 7.3: CHAPTER FORMULA & HIGH-YIELD CHEAT-SHEET CORE ENGINE + 3-MIN SKIM MODAL
// Sharded per exam in settings/formula_pack__<exam> + settings/formula_sheets_index (0 Rules Changes)
// ==========================================
window.McqsFormulaHub = (function initMcqsFormulaHubCoreV1() {
    const INDEX_CACHE_KEY = 'mcqs_formula_index_v1';
    const PACK_CACHE_PREFIX = 'mcqs_formula_pack_v1_';
    const CACHE_TTL_MS = 15 * 60 * 1000;
    const DIFF_LEAVES = new Set(['easy', 'medium', 'hard', 'mixed']);

    const TAGS = [
        { id: 'formula', icon: '📐', label: 'Formula', color: '#38bdf8', bg: 'rgba(56,189,248,0.15)', border: 'rgba(56,189,248,0.45)' },
        { id: 'mnemonic', icon: '🧠', label: 'Mnemonic', color: '#c084fc', bg: 'rgba(168,85,247,0.16)', border: 'rgba(168,85,247,0.45)' },
        { id: 'ncert', icon: '📖', label: 'NCERT Line', color: '#10b981', bg: 'rgba(16,185,129,0.15)', border: 'rgba(16,185,129,0.45)' },
        { id: 'reaction', icon: '🧪', label: 'Reaction', color: '#f59e0b', bg: 'rgba(245,158,11,0.16)', border: 'rgba(245,158,11,0.45)' },
        { id: 'exception', icon: '⚠️', label: 'Exception', color: '#f43f5e', bg: 'rgba(244,63,94,0.15)', border: 'rgba(244,63,94,0.45)' }
    ];

    const MATH_DELIMS = [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\(', right: '\\)', display: false },
        { left: '\\[', right: '\\]', display: true }
    ];

    let _countsByPath = {};
    let _indexFetchedAt = 0;
    const _examPacksMem = {}; // { [examKey]: { sheets, fetchedAt } }
    let _modalState = { path: '', sheet: null, tag: 'ALL', recallBlur: false, skimSec: 180, skimTimer: null };

    try {
        const cachedIdx = JSON.parse(localStorage.getItem(INDEX_CACHE_KEY) || 'null');
        if (cachedIdx && cachedIdx.countsByPath) {
            _countsByPath = cachedIdx.countsByPath;
            _indexFetchedAt = Number(cachedIdx.fetchedAt) || 0;
        }
    } catch (e) {}

    function getPackDocId(examKey) {
        return 'formula_pack__' + encodeURIComponent(String(examKey || 'General').trim()).replace(/%/g, '_');
    }

    function _normPath(p) {
        return String(p || '')
            .split(' > ')
            .map(s => s.replace(/^\d+\.\s*/, '').trim().toLowerCase())
            .filter(Boolean)
            .join(' > ');
    }

    function _stripDifficultyLeaf(pathStr) {
        const parts = String(pathStr || '').split(' > ').map(s => s.trim()).filter(Boolean);
        if (parts.length > 1) {
            const leaf = parts[parts.length - 1].replace(/^\d+\.\s*/, '').trim().toLowerCase();
            if (DIFF_LEAVES.has(leaf)) parts.pop();
        }
        return parts.join(' > ');
    }

    function getTagMeta(tagId) {
        return TAGS.find(t => t.id === tagId) || TAGS[0];
    }

    function setLocalIndex(countsMap) {
        _countsByPath = (countsMap && typeof countsMap === 'object') ? { ...countsMap } : {};
        _indexFetchedAt = Date.now();
        try { localStorage.setItem(INDEX_CACHE_KEY, JSON.stringify({ countsByPath: _countsByPath, fetchedAt: _indexFetchedAt })); } catch (e) {}
    }

    function setLocalExamPack(examKey, sheetsMap) {
        const clean = (sheetsMap && typeof sheetsMap === 'object') ? { ...sheetsMap } : {};
        _examPacksMem[examKey] = { sheets: clean, fetchedAt: Date.now() };
        try { localStorage.setItem(PACK_CACHE_PREFIX + getPackDocId(examKey), JSON.stringify(_examPacksMem[examKey])); } catch (e) {}
    }

    async function fetchIndex(force = false) {
        if (!force && _indexFetchedAt && (Date.now() - _indexFetchedAt) < CACHE_TTL_MS) return _countsByPath;
        if (typeof db === 'undefined' || navigator.onLine === false) return _countsByPath;
        try {
            const snap = await db.collection('settings').doc('formula_sheets_index').get();
            if (snap.exists && snap.data()?.countsByPath) {
                setLocalIndex(snap.data().countsByPath);
            } else {
                _indexFetchedAt = Date.now();
            }
        } catch (e) {}
        return _countsByPath;
    }

    async function loadExamPack(examKey, force = false) {
        const ex = String(examKey || '').trim();
        if (!ex) return {};
        const mem = _examPacksMem[ex];
        if (!force && mem && (Date.now() - mem.fetchedAt) < CACHE_TTL_MS) return mem.sheets;

        if (!force) {
            try {
                const raw = JSON.parse(localStorage.getItem(PACK_CACHE_PREFIX + getPackDocId(ex)) || 'null');
                if (raw && raw.sheets && (Date.now() - (Number(raw.fetchedAt) || 0)) < CACHE_TTL_MS) {
                    _examPacksMem[ex] = raw;
                    return raw.sheets;
                }
            } catch (e) {}
        }

        if (typeof db === 'undefined' || navigator.onLine === false) return mem ? mem.sheets : {};
        try {
            const snap = await db.collection('settings').doc(getPackDocId(ex)).get();
            const sheets = (snap.exists && snap.data()?.sheets && typeof snap.data().sheets === 'object') ? snap.data().sheets : {};
            setLocalExamPack(ex, sheets);
            return sheets;
        } catch (e) {
            return mem ? mem.sheets : {};
        }
    }

    function resolveMatchingSheetKey(pathStr) {
        if (!pathStr) return null;
        const candidates = [String(pathStr).trim(), _stripDifficultyLeaf(pathStr)];
        for (const cand of candidates) {
            if (_countsByPath[cand] > 0) return cand;
            const norm = _normPath(cand);
            const hit = Object.keys(_countsByPath).find(k => _countsByPath[k] > 0 && _normPath(k) === norm);
            if (hit) return hit;
        }
        return null;
    }

    function getSheetCountForPath(pathStr) {
        const key = resolveMatchingSheetKey(pathStr);
        return key ? (Number(_countsByPath[key]) || 0) : 0;
    }

    function renderChapterBadgeHtml(pathStr) {
        const key = resolveMatchingSheetKey(pathStr);
        if (!key) return '';
        const cnt = Number(_countsByPath[key]) || 0;
        const enc = encodeURIComponent(key);
        return `<span onclick="event.stopPropagation(); window.McqsFormulaHub.openChapterSheetModal('${enc}')" title="Open 3-Minute Formula & Cheat Sheet" style="display:inline-flex; align-items:center; gap:3px; background:rgba(56,189,248,0.16); color:#38bdf8; border:1px solid rgba(56,189,248,0.45); padding:2px 8px; border-radius:999px; font-size:10px; font-weight:900; white-space:nowrap; cursor:pointer; vertical-align:middle;">📐 ${cnt}</span>`;
    }

    function renderPreQuizSkimBannerHtml(pathStr) {
        const key = resolveMatchingSheetKey(pathStr);
        if (!key) return '';
        const cnt = Number(_countsByPath[key]) || 0;
        const enc = encodeURIComponent(key);
        return `
            <div style="background:linear-gradient(135deg, rgba(56,189,248,0.12), rgba(168,85,247,0.1)); border:1.5px solid rgba(56,189,248,0.42); border-radius:13px; padding:11px 14px; margin:12px 0; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                <div style="min-width:190px; flex:1;">
                    <div style="font-size:11px; font-weight:900; color:#38bdf8; text-transform:uppercase;">📐 3-Minute Pre-Quiz Formula Cheat-Sheet</div>
                    <div style="font-size:12.5px; color:var(--text-primary); margin-top:2px;">Skim <b>${cnt} high-yield formula${cnt === 1 ? '' : 's'} &amp; mnemonics</b> for this chapter before starting MCQs.</div>
                </div>
                <button type="button" onclick="window.McqsFormulaHub.openChapterSheetModal('${enc}')" style="background:linear-gradient(135deg, #38bdf8, #2563eb); color:#fff; border:none; border-radius:10px; padding:8px 14px; font-size:12px; font-weight:900; cursor:pointer; font-family:inherit; white-space:nowrap;">📐 Skim Formulas (${cnt}) &rarr;</button>
            </div>
        `;
    }

    function _stopSkimTimer() {
        if (_modalState.skimTimer) {
            clearInterval(_modalState.skimTimer);
            _modalState.skimTimer = null;
        }
    }

    function closeModal() {
        _stopSkimTimer();
        if (window.McqsVoiceTTS) window.McqsVoiceTTS.stop();
        const m = document.getElementById('mcqsFormulaSheetModal');
        if (m) m.style.display = 'none';
    }

    function _renderModalBody() {
        const body = document.getElementById('mcqsFormulaModalInner');
        if (!body || !_modalState.sheet) return;
        const sh = _modalState.sheet;
        const allCards = Array.isArray(sh.cards) ? sh.cards : [];
        const filtered = _modalState.tag === 'ALL' ? allCards : allCards.filter(c => (c.tag || 'formula') === _modalState.tag);
        const chapTitle = String(_modalState.path || '').split(' > ').map(s => s.replace(/^\d+\.\s*/, '')).pop() || 'Chapter';
        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const san = window.sanitizeHtml || ((s) => String(s ?? ''));

        const mm = String(Math.floor(_modalState.skimSec / 60)).padStart(2, '0');
        const ss = String(_modalState.skimSec % 60).padStart(2, '0');

        const tagButtons = [
            `<button type="button" onclick="window.McqsFormulaHub._setModalTag('ALL')" style="padding:5px 10px; border-radius:999px; font-size:11px; font-weight:800; cursor:pointer; font-family:inherit; border:1px solid ${_modalState.tag === 'ALL' ? 'var(--accent-primary)' : 'var(--border-strong)'}; background:${_modalState.tag === 'ALL' ? 'var(--accent-primary)' : 'var(--bg-elevated)'}; color:${_modalState.tag === 'ALL' ? 'var(--accent-on-primary)' : 'var(--text-secondary)'};">All (${allCards.length})</button>`,
            ...TAGS.filter(t => allCards.some(c => (c.tag || 'formula') === t.id)).map(t => {
                const act = _modalState.tag === t.id;
                const cnt = allCards.filter(c => (c.tag || 'formula') === t.id).length;
                return `<button type="button" onclick="window.McqsFormulaHub._setModalTag('${t.id}')" style="padding:5px 10px; border-radius:999px; font-size:11px; font-weight:800; cursor:pointer; font-family:inherit; border:1px solid ${act ? t.color : 'var(--border-strong)'}; background:${act ? t.bg : 'var(--bg-elevated)'}; color:${act ? t.color : 'var(--text-secondary)'};">${t.icon} ${t.label} (${cnt})</button>`;
            })
        ].join('');

        const cardsHtml = filtered.map((c, idx) => {
            const tm = getTagMeta(c.tag);
            return `
                <div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-left:4px solid ${tm.color}; border-radius:12px; padding:12px 14px; margin-bottom:10px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
                        <span style="font-size:10px; font-weight:900; padding:2px 8px; border-radius:999px; background:${tm.bg}; color:${tm.color}; border:1px solid ${tm.border};">${tm.icon} ${tm.label}</span>
                        <button type="button" onclick="if(window.McqsVoiceTTS) window.McqsVoiceTTS.toggleElement('fmCardSpeech_${idx}', this, '${esc(c.title || 'Formula').replace(/'/g, "\\'")}')" style="background:var(--bg-card); border:1px solid var(--border-strong); color:var(--text-secondary); border-radius:999px; padding:2px 8px; font-size:10.5px; font-weight:800; cursor:pointer; font-family:inherit;">🔊</button>
                    </div>
                    <div id="fmCardSpeech_${idx}" class="fm-math-target">
                        <div style="font-size:14px; font-weight:900; color:var(--text-primary); margin-bottom:5px;">${idx + 1}. ${esc(c.title || 'Key Concept')}</div>
                        <div onclick="if(this.dataset.blur==='1'){ this.style.filter=this.style.filter?'':'blur(7px)'; }" data-blur="${_modalState.recallBlur ? '1' : '0'}" style="font-size:14px; line-height:1.65; color:var(--text-primary); ${_modalState.recallBlur ? 'filter:blur(7px); cursor:pointer; transition:filter 0.16s ease;' : ''}">${san(c.body || '')}</div>
                    </div>
                </div>
            `;
        }).join('');

        body.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; padding-bottom:12px; border-bottom:1px solid var(--border-subtle); margin-bottom:12px;">
                <div style="min-width:0;">
                    <div style="font-size:10.5px; font-weight:900; color:#38bdf8; text-transform:uppercase;">📐 High-Yield Chapter Cheat-Sheet</div>
                    <h3 style="margin:2px 0 0 0; font-size:18px; font-weight:900; color:var(--text-primary);">${esc(chapTitle)}</h3>
                </div>
                <div style="display:flex; gap:6px; align-items:center; flex-shrink:0;">
                    <button type="button" id="fmSkimTimerBtn" onclick="window.McqsFormulaHub._toggleSkimTimer()" style="background:var(--bg-elevated); border:1px solid var(--accent-border); color:var(--accent-primary); border-radius:999px; padding:5px 10px; font-size:11.5px; font-weight:900; cursor:pointer; font-family:inherit;">⏱️ ${mm}:${ss}</button>
                    <button type="button" onclick="window.McqsFormulaHub.closeModal()" style="background:var(--bg-elevated); border:1px solid var(--border-strong); color:var(--text-secondary); width:32px; height:32px; border-radius:8px; cursor:pointer; font-weight:900;">✕</button>
                </div>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
                <div style="display:flex; flex-wrap:wrap; gap:6px;">${tagButtons}</div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    <button type="button" onclick="window.McqsFormulaHub._toggleModalBlur()" style="padding:5px 10px; border-radius:999px; font-size:11px; font-weight:800; cursor:pointer; font-family:inherit; border:1px solid ${_modalState.recallBlur ? 'var(--accent-primary)' : 'var(--border-strong)'}; background:${_modalState.recallBlur ? 'var(--accent-soft)' : 'var(--bg-elevated)'}; color:${_modalState.recallBlur ? 'var(--accent-primary)' : 'var(--text-primary)'};">${_modalState.recallBlur ? '👁️ Show All' : '🙈 Recall Blur'}</button>
                    <button type="button" onclick="if(window.McqsVoiceTTS) window.McqsVoiceTTS.toggleElement('fmAllCardsList', this, 'Chapter Formulas')" style="padding:5px 10px; border-radius:999px; font-size:11px; font-weight:800; cursor:pointer; font-family:inherit; border:1px solid var(--border-strong); background:var(--bg-elevated); color:var(--text-primary);">🔊 Listen All</button>
                </div>
            </div>

            <div id="fmAllCardsList" style="max-height:56vh; overflow-y:auto; padding-right:3px;">${cardsHtml || '<p style="text-align:center; color:var(--text-secondary); padding:20px;">No cards match this tag.</p>'}</div>

            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-top:14px; padding-top:12px; border-top:1px solid var(--border-subtle);">
                <button type="button" onclick="window.McqsFormulaHub.closeModal(); if(typeof window.openFormulaHub==='function') window.openFormulaHub();" style="padding:9px 13px; border-radius:10px; border:1px solid var(--border-strong); background:var(--bg-elevated); color:var(--text-primary); font-size:12px; font-weight:800; cursor:pointer; font-family:inherit;">📚 All Formula Sheets</button>
                <button type="button" onclick="window.McqsFormulaHub.closeModal()" style="padding:9px 18px; border-radius:10px; border:none; background:linear-gradient(135deg, #10b981, #059669); color:#fff; font-size:13px; font-weight:900; cursor:pointer; font-family:inherit;">✅ Ready for MCQs &rarr;</button>
            </div>
        `;

        if (typeof renderMathInElement === 'function') {
            body.querySelectorAll('.fm-math-target').forEach(el => {
                try { renderMathInElement(el, { delimiters: MATH_DELIMS, throwOnError: false }); } catch (e) {}
            });
        }
    }

    async function openChapterSheetModal(encodedOrRawPath) {
        let raw = String(encodedOrRawPath || '');
        try { raw = decodeURIComponent(raw); } catch (e) {}
        const key = resolveMatchingSheetKey(raw) || _stripDifficultyLeaf(raw);
        if (!key) return;

        let modal = document.getElementById('mcqsFormulaSheetModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'mcqsFormulaSheetModal';
            modal.style.cssText = 'position:fixed; inset:0; background:rgba(5,8,17,0.82); backdrop-filter:blur(7px); z-index:99994; display:none; align-items:center; justify-content:center; padding:14px; box-sizing:border-box;';
            modal.addEventListener('click', closeModal);
            modal.innerHTML = `<div id="mcqsFormulaModalInner" onclick="event.stopPropagation()" style="width:100%; max-width:680px; background:var(--bg-card); border:1.5px solid var(--accent-border); border-radius:18px; padding:18px 20px; box-shadow:0 24px 60px rgba(0,0,0,0.6); color:var(--text-primary); box-sizing:border-box;"></div>`;
            document.body.appendChild(modal);
        }

        const inner = document.getElementById('mcqsFormulaModalInner');
        if (inner) inner.innerHTML = `<div style="text-align:center; padding:34px; font-weight:800; color:var(--accent-primary);">📐 Loading Chapter Cheat-Sheet...</div>`;
        modal.style.display = 'flex';

        const examKey = key.split(' > ')[0] || '';
        const sheets = await loadExamPack(examKey, false);
        let sheet = sheets[key];
        if (!sheet) {
            const norm = _normPath(key);
            const hitK = Object.keys(sheets).find(k => _normPath(k) === norm);
            if (hitK) sheet = sheets[hitK];
        }

        if (!sheet || !Array.isArray(sheet.cards) || sheet.cards.length === 0) {
            if (inner) {
                inner.innerHTML = `<div style="text-align:center; padding:26px;"><p style="color:var(--text-secondary);">No formula cards found for this chapter yet.</p><button type="button" onclick="window.McqsFormulaHub.closeModal()" style="padding:8px 18px; border-radius:9px; border:none; background:var(--accent-primary); color:var(--accent-on-primary); font-weight:900; cursor:pointer;">Close</button></div>`;
            }
            return;
        }

        _stopSkimTimer();
        _modalState = { path: key, sheet, tag: 'ALL', recallBlur: false, skimSec: 180, skimTimer: null };
        _renderModalBody();
    }

    function _toggleSkimTimer() {
        if (_modalState.skimTimer) {
            _stopSkimTimer();
            _renderModalBody();
            return;
        }
        if (_modalState.skimSec <= 0) _modalState.skimSec = 180;
        _modalState.skimTimer = setInterval(() => {
            _modalState.skimSec = Math.max(0, _modalState.skimSec - 1);
            const btn = document.getElementById('fmSkimTimerBtn');
            if (btn) {
                const mm = String(Math.floor(_modalState.skimSec / 60)).padStart(2, '0');
                const ss = String(_modalState.skimSec % 60).padStart(2, '0');
                btn.textContent = `⏸ ${mm}:${ss}`;
            }
            if (_modalState.skimSec <= 0) {
                _stopSkimTimer();
                if (typeof showNotification === 'function') showNotification('⏱️ 3-minute formula skim complete — ready to crush MCQs!');
            }
        }, 1000);
        const btn = document.getElementById('fmSkimTimerBtn');
        if (btn) {
            const mm = String(Math.floor(_modalState.skimSec / 60)).padStart(2, '0');
            const ss = String(_modalState.skimSec % 60).padStart(2, '0');
            btn.textContent = `⏸ ${mm}:${ss}`;
        }
    }

    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const m = document.getElementById('mcqsFormulaSheetModal');
            if (m && m.style.display === 'flex') closeModal();
        }
    });

    return {
        TAGS,
        getPackDocId,
        getTagMeta,
        setLocalIndex,
        setLocalExamPack,
        fetchIndex,
        loadExamPack,
        resolveMatchingSheetKey,
        getSheetCountForPath,
        renderChapterBadgeHtml,
        renderPreQuizSkimBannerHtml,
        openChapterSheetModal,
        closeModal,
        _setModalTag: (t) => { _modalState.tag = t; _renderModalBody(); },
        _toggleModalBlur: () => { _modalState.recallBlur = !_modalState.recallBlur; _renderModalBody(); },
        _toggleSkimTimer
    };
})();

// ==========================================
// PHASE 8.1: 1-TAP VISUAL SCORECARD, STREAK & 1v1 BATTLE PNG GENERATOR
// 100% Client-Side HTML5 Canvas (1080x1350 WhatsApp Status / IG Story PNG — $0 Cost)
// ==========================================
window.McqsShareCards = (function initMcqsShareCardsV1() {
    let _lastBlob = null;
    let _lastFilename = 'mcqsprep-scorecard.png';
    let _lastCaption = '';

    function _rr(ctx, x, y, w, h, r) {
        const rad = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + rad, y);
        ctx.arcTo(x + w, y, x + w, y + h, rad);
        ctx.arcTo(x + w, y + h, x, y + h, rad);
        ctx.arcTo(x, y + h, x, y, rad);
        ctx.arcTo(x, y, x + w, y, rad);
        ctx.closePath();
    }

    function _drawBaseCanvas(accentHex = '#fdb813', secondaryHex = '#38bdf8') {
        const canvas = document.createElement('canvas');
        canvas.width = 1080;
        canvas.height = 1350;
        const ctx = canvas.getContext('2d');

        // Deep premium dark gradient backdrop
        const bg = ctx.createLinearGradient(0, 0, 1080, 1350);
        bg.addColorStop(0, '#070b16');
        bg.addColorStop(0.5, '#0d1527');
        bg.addColorStop(1, '#060912');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 1080, 1350);

        // Ambient radial glows
        const g1 = ctx.createRadialGradient(880, 180, 30, 880, 180, 480);
        g1.addColorStop(0, accentHex + '33');
        g1.addColorStop(1, 'transparent');
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, 1080, 1350);

        const g2 = ctx.createRadialGradient(180, 1140, 30, 180, 1140, 460);
        g2.addColorStop(0, secondaryHex + '28');
        g2.addColorStop(1, 'transparent');
        ctx.fillStyle = g2;
        ctx.fillRect(0, 0, 1080, 1350);

        // Subtle architectural grid
        ctx.strokeStyle = 'rgba(255,255,255,0.035)';
        ctx.lineWidth = 1;
        for (let x = 0; x < 1080; x += 54) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 1350); ctx.stroke();
        }
        for (let y = 0; y < 1350; y += 54) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1080, y); ctx.stroke();
        }

        // Outer frame border
        _rr(ctx, 42, 42, 996, 1266, 40);
        ctx.strokeStyle = accentHex + '77';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Top Brand Header
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 48px system-ui, -apple-system, Segoe UI, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('MCQs', 92, 136);
        const w1 = ctx.measureText('MCQs').width;
        ctx.fillStyle = '#fdb813';
        ctx.fillText('Prep.', 92 + w1, 136);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 22px system-ui, -apple-system, Segoe UI, sans-serif';
        ctx.fillText('INDIA’S FREE NEET • JEE • BOARDS PLATFORM', 92, 174);

        // Watermark Footer
        _rr(ctx, 90, 1178, 900, 82, 22);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(253,184,19,0.4)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#fdb813';
        ctx.font = '900 30px system-ui, -apple-system, Segoe UI, sans-serif';
        ctx.fillText('Practice Free at mcqsprep.web.app', 540, 1230);

        return { canvas, ctx };
    }

    function _drawWrappedTitle(ctx, text, cx, startY, maxW, lineH, maxLines = 2) {
        const words = String(text || '').split(/\s+/).filter(Boolean);
        const lines = [];
        let cur = '';
        words.forEach(w => {
            const test = cur ? (cur + ' ' + w) : w;
            if (ctx.measureText(test).width > maxW && cur) {
                lines.push(cur);
                cur = w;
            } else {
                cur = test;
            }
        });
        if (cur) lines.push(cur);
        lines.slice(0, maxLines).forEach((ln, i) => {
            ctx.fillText(ln, cx, startY + i * lineH);
        });
    }

    function _openPreviewModal(canvas, filename, captionText) {
        _lastFilename = filename;
        _lastCaption = captionText;
        const dataUrl = canvas.toDataURL('image/png');
        canvas.toBlob(b => { _lastBlob = b; }, 'image/png');

        let modal = document.getElementById('mcqsShareCardModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'mcqsShareCardModal';
            modal.style.cssText = 'position:fixed; inset:0; background:rgba(5,8,17,0.86); backdrop-filter:blur(8px); z-index:99997; display:none; align-items:center; justify-content:center; padding:14px; box-sizing:border-box;';
            modal.addEventListener('click', () => { modal.style.display = 'none'; });
            document.body.appendChild(modal);
        }

        modal.innerHTML = `
            <div onclick="event.stopPropagation()" style="width:100%; max-width:430px; max-height:92vh; overflow-y:auto; background:var(--bg-card); border:1.5px solid var(--accent-border); border-radius:18px; padding:18px; box-shadow:0 24px 60px rgba(0,0,0,0.65); color:var(--text-primary); text-align:center; box-sizing:border-box;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                    <h3 style="margin:0; font-size:17px; font-weight:900;">📸 Ready for WhatsApp / IG Story!</h3>
                    <button type="button" onclick="document.getElementById('mcqsShareCardModal').style.display='none'" style="background:var(--bg-elevated); border:1px solid var(--border-strong); color:var(--text-secondary); width:30px; height:30px; border-radius:8px; cursor:pointer; font-weight:900;">✕</button>
                </div>
                <img src="${dataUrl}" alt="MCQsPrep Shareable Card" style="width:100%; max-height:56vh; object-fit:contain; border-radius:12px; border:1px solid var(--border-strong); margin-bottom:14px; display:block;">
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                    <button type="button" onclick="window.McqsShareCards._triggerNativeShare()" style="flex:1.4; min-width:150px; padding:11px 14px; border-radius:10px; border:none; background:linear-gradient(135deg, #16a34a, #15803d); color:#fff; font-size:13px; font-weight:900; cursor:pointer; font-family:inherit;">📲 Share Image</button>
                    <button type="button" onclick="window.McqsShareCards._triggerDownload()" style="flex:1; min-width:120px; padding:11px 14px; border-radius:10px; border:none; background:linear-gradient(135deg, #fdb813, #f59e0b); color:#000; font-size:13px; font-weight:900; cursor:pointer; font-family:inherit;">⬇️ Save PNG</button>
                </div>
            </div>
        `;
        modal.style.display = 'flex';
    }

    function _triggerDownload() {
        if (!_lastBlob) return;
        const url = URL.createObjectURL(_lastBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = _lastFilename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        if (typeof showNotification === 'function') showNotification('⬇️ High-res PNG saved to your device!');
    }

    async function _triggerNativeShare() {
        if (!_lastBlob) return;
        try {
            const file = new File([_lastBlob], _lastFilename, { type: 'image/png' });
            if (navigator.canShare && navigator.canShare({ files: [file] })) {
                await navigator.share({
                    files: [file],
                    title: 'My MCQsPrep Progress',
                    text: _lastCaption
                });
                return;
            }
        } catch (e) {
            if (e && e.name === 'AbortError') return;
        }
        _triggerDownload();
    }

    function shareQuizScorecard(opts = {}) {
        const { canvas, ctx } = _drawBaseCanvas('#fdb813', '#10b981');
        const score = opts.score ?? 0;
        const maxMarks = opts.maxMarks ?? 0;
        const acc = opts.accuracy ?? 0;
        const title = String(opts.title || 'Practice Quiz Scorecard');
        const player = opts.playerName || ((window.currentUser && window.currentUser.displayName) ? window.currentUser.displayName.split(' ')[0] : 'Aspirant');
        const badge = opts.badgeText || 'OFFICIAL SCORECARD';

        // Badge pill
        _rr(ctx, 320, 232, 440, 56, 28);
        ctx.fillStyle = 'rgba(253,184,19,0.18)';
        ctx.fill();
        ctx.strokeStyle = '#fdb813';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fdb813';
        ctx.font = '900 24px system-ui, sans-serif';
        ctx.fillText(badge.slice(0, 28), 540, 269);

        // Title
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 44px system-ui, sans-serif';
        _drawWrappedTitle(ctx, title, 540, 355, 880, 54, 2);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 28px system-ui, sans-serif';
        ctx.fillText(`Achieved by ${player}`, 540, 466);

        // Big Hero Score Box
        _rr(ctx, 110, 510, 860, 285, 32);
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(16,185,129,0.55)';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = '#fdb813';
        ctx.font = '900 132px system-ui, sans-serif';
        ctx.fillText(maxMarks ? `${score}/${maxMarks}` : `${score}`, 540, 666);

        ctx.fillStyle = '#10b981';
        ctx.font = '900 38px system-ui, sans-serif';
        ctx.fillText(`${acc}% ACCURACY${opts.airBand ? `  •  ${opts.airBand}` : ''}`, 540, 748);

        // 4 Stat Pills
        const stats = [
            { lbl: 'CORRECT', val: String(opts.correct ?? 0), col: '#10b981' },
            { lbl: 'WRONG', val: String(opts.wrong ?? 0), col: '#ef4444' },
            { lbl: 'SKIPPED', val: String(opts.skipped ?? 0), col: '#94a3b8' },
            { lbl: 'TIME', val: String(opts.timeStr || '--'), col: '#38bdf8' }
        ];
        stats.forEach((s, i) => {
            const bx = 110 + i * 220;
            _rr(ctx, bx, 845, 200, 175, 24);
            ctx.fillStyle = 'rgba(15,23,42,0.85)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.12)';
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.fillStyle = s.col;
            ctx.font = '900 50px system-ui, sans-serif';
            ctx.fillText(s.val, bx + 100, 932);
            ctx.fillStyle = '#94a3b8';
            ctx.font = '800 20px system-ui, sans-serif';
            ctx.fillText(s.lbl, bx + 100, 984);
        });

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '700 26px system-ui, sans-serif';
        ctx.fillText('Master NCERT, PYQs & NTA CBT Mocks Daily', 540, 1110);

        const cap = `Scored ${maxMarks ? `${score}/${maxMarks}` : score} (${acc}% Accuracy) on ${title} — Practice free at https://mcqsprep.web.app/`;
        _openPreviewModal(canvas, 'mcqsprep-scorecard.png', cap);
    }

    function shareStreakCard(opts = {}) {
        const { canvas, ctx } = _drawBaseCanvas('#f97316', '#fdb813');
        const days = Number(opts.streakDays ?? document.getElementById('nav-streak-display')?.innerText ?? 0);
        const player = opts.playerName || ((window.currentUser && window.currentUser.displayName) ? window.currentUser.displayName.split(' ')[0] : 'Aspirant');
        const todayInfo = window.McqsStudyPlanner ? window.McqsStudyPlanner.getDayLog(window.McqsStudyPlanner.getTodayYmd()) : { mcqs: 0, focusMin: 0 };

        ctx.textAlign = 'center';
        ctx.fillStyle = '#fb923c';
        ctx.font = '900 32px system-ui, sans-serif';
        ctx.fillText('DAILY CONSISTENCY STREAK', 540, 290);

        // Glowing Circle
        ctx.beginPath();
        ctx.arc(540, 560, 200, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(249,115,22,0.14)';
        ctx.fill();
        ctx.lineWidth = 10;
        ctx.strokeStyle = '#f97316';
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 165px system-ui, sans-serif';
        ctx.fillText(String(days), 540, 610);

        ctx.fillStyle = '#fdb813';
        ctx.font = '900 38px system-ui, sans-serif';
        ctx.fillText(`DAY${days === 1 ? '' : 'S'} ON FIRE!`, 540, 685);

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 38px system-ui, sans-serif';
        ctx.fillText(`${player} is staying unstoppable`, 540, 860);

        _rr(ctx, 140, 920, 800, 145, 26);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(249,115,22,0.45)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#38bdf8';
        ctx.font = '900 34px system-ui, sans-serif';
        ctx.fillText(`Today: ${todayInfo.mcqs} MCQs Solved  •  ${todayInfo.focusMin}m Focused`, 540, 1005);

        const cap = `🔥 ${days}-Day Study Streak on MCQsPrep! Practice NEET/JEE/Boards free at https://mcqsprep.web.app/`;
        _openPreviewModal(canvas, `mcqsprep-streak-${days}d.png`, cap);
    }

    function shareBattleCard(opts = {}) {
        const { canvas, ctx } = _drawBaseCanvas('#ef4444', '#fdb813');
        const p1 = opts.p1 || { playerName: 'Player 1', score: 0, maxMarks: 40, accuracy: 0, timeSec: 0 };
        const p2 = opts.p2 || { playerName: 'Player 2', score: 0, maxMarks: 40, accuracy: 0, timeSec: 0 };

        ctx.textAlign = 'center';
        ctx.fillStyle = '#f97316';
        ctx.font = '900 30px system-ui, sans-serif';
        ctx.fillText(`1v1 HEAD-TO-HEAD BATTLE • #${opts.code || ''}`, 540, 270);

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 54px system-ui, sans-serif';
        ctx.fillText(opts.isTie ? "IT'S AN EXACT TIE!" : `${opts.winnerName} WINS!`, 540, 355);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 28px system-ui, sans-serif';
        _drawWrappedTitle(ctx, opts.topic || '10-MCQ Battle', 540, 415, 860, 38, 2);

        const drawPlayerPanel = (p, x, isWin) => {
            _rr(ctx, x, 500, 410, 510, 30);
            ctx.fillStyle = isWin ? 'rgba(16,185,129,0.16)' : 'rgba(255,255,255,0.05)';
            ctx.fill();
            ctx.strokeStyle = isWin ? '#10b981' : 'rgba(255,255,255,0.18)';
            ctx.lineWidth = isWin ? 4 : 2;
            ctx.stroke();

            ctx.fillStyle = isWin ? '#10b981' : '#94a3b8';
            ctx.font = '900 24px system-ui, sans-serif';
            ctx.fillText(isWin ? 'WINNER' : 'CHALLENGER', x + 205, 565);

            ctx.fillStyle = '#ffffff';
            ctx.font = '900 40px system-ui, sans-serif';
            ctx.fillText(String(p.playerName || '').slice(0, 14), x + 205, 640);

            ctx.fillStyle = '#fdb813';
            ctx.font = '900 92px system-ui, sans-serif';
            ctx.fillText(`${p.score}/${p.maxMarks || 40}`, x + 205, 785);

            ctx.fillStyle = '#cbd5e1';
            ctx.font = '800 28px system-ui, sans-serif';
            ctx.fillText(`${p.accuracy}% Accuracy`, x + 205, 875);
            ctx.fillStyle = '#38bdf8';
            ctx.fillText(`Time: ${p.timeSec}s`, x + 205, 935);
        };

        const p1Win = !opts.isTie && opts.winnerName === p1.playerName;
        const p2Win = !opts.isTie && opts.winnerName === p2.playerName;
        drawPlayerPanel(p1, 92, p1Win);
        drawPlayerPanel(p2, 578, p2Win);

        // VS Circle
        ctx.beginPath();
        ctx.arc(540, 755, 44, 0, Math.PI * 2);
        ctx.fillStyle = '#ef4444';
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 30px system-ui, sans-serif';
        ctx.fillText('VS', 540, 766);

        const cap = `⚔️ 1v1 Battle Result on MCQsPrep (${opts.topic}): ${p1.playerName} (${p1.score}) vs ${p2.playerName} (${p2.score})! Play free at https://mcqsprep.web.app/challenge`;
        _openPreviewModal(canvas, `mcqsprep-battle-${opts.code || 'result'}.png`, cap);
    }

    function shareAitsCertificate(opts = {}) {
        const { canvas, ctx } = _drawBaseCanvas('#fdb813', '#10b981');

        // Double gold certificate inner border
        _rr(ctx, 64, 64, 952, 1222, 32);
        ctx.strokeStyle = 'rgba(253,184,19,0.35)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#fdb813';
        ctx.font = '900 28px system-ui, sans-serif';
        ctx.fillText('OFFICIAL ALL-INDIA LIVE TEST CERTIFICATE', 540, 265);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 26px system-ui, sans-serif';
        ctx.fillText('THIS CERTIFIES THAT', 540, 345);

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 58px system-ui, sans-serif';
        ctx.fillText(String(opts.studentName || 'Aspirant').slice(0, 22), 540, 428);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '700 26px system-ui, sans-serif';
        ctx.fillText('successfully competed in', 540, 488);

        ctx.fillStyle = '#38bdf8';
        ctx.font = '900 38px system-ui, sans-serif';
        _drawWrappedTitle(ctx, opts.eventTitle || 'All-India Sunday Live Mock', 540, 548, 860, 46, 2);

        // Hero AIR & Percentile Shield
        _rr(ctx, 110, 640, 860, 250, 30);
        ctx.fillStyle = 'rgba(253,184,19,0.1)';
        ctx.fill();
        ctx.strokeStyle = '#fdb813';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = '#fdb813';
        ctx.font = '900 84px system-ui, sans-serif';
        ctx.fillText(`AIR #${opts.rank || 1}`, 335, 755);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '800 22px system-ui, sans-serif';
        ctx.fillText(`OUT OF ${opts.totalStudents || 1} STUDENTS`, 335, 815);

        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(540, 680); ctx.lineTo(540, 850); ctx.stroke();

        ctx.fillStyle = '#10b981';
        ctx.font = '900 80px system-ui, sans-serif';
        ctx.fillText(`${opts.percentile || '100.00'}%`, 745, 755);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '800 22px system-ui, sans-serif';
        ctx.fillText('OFFICIAL PERCENTILE', 745, 815);

        // Score & Accuracy Row
        _rr(ctx, 110, 930, 860, 120, 22);
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 34px system-ui, sans-serif';
        ctx.fillText(`Score: ${opts.score ?? 0}/${opts.maxMarks || 720}   •   Accuracy: ${opts.accuracy ?? 0}%`, 540, 1002);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 24px system-ui, sans-serif';
        ctx.fillText(`Awarded on ${opts.dateStr || ''}  •  Verified by MCQsPrep AITS`, 540, 1118);

        const cap = `🎓 Earned AIR #${opts.rank} (${opts.percentile}%ile) in "${opts.eventTitle}" on MCQsPrep! Join the next All-India Live Sunday Test free at https://mcqsprep.web.app/live`;
        _openPreviewModal(canvas, 'mcqsprep-aits-certificate.png', cap);
    }

    return { shareQuizScorecard, shareStreakCard, shareBattleCard, shareAitsCertificate, _triggerNativeShare, _triggerDownload };
})();

// ==========================================
// PHASE 8.2: HOME PRE-REGISTER / LIVE AITS BANNER WATCHER (MAX 1 READ / 10 MIN)
// ==========================================
window.McqsLiveAitsBanner = (function initMcqsLiveAitsBanner() {
    const CACHE_KEY = 'mcqs_live_aits_banner_v1';
    const TTL_MS = 10 * 60 * 1000;
    let _activeEvent = null;
    let _loadedOnce = false;

    async function fetchFeaturedEvent(force = false) {
        if (!force) {
            try {
                const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
                if (cached && cached.savedAt && (Date.now() - cached.savedAt) < TTL_MS) {
                    _activeEvent = cached.event || null;
                    _loadedOnce = true;
                    return _activeEvent;
                }
            } catch (e) {}
        }
        if (typeof db === 'undefined' || navigator.onLine === false) return _activeEvent;

        try {
            const now = Date.now();
            const snap = await db.collection('live_events')
                .where('endTimeMs', '>', now)
                .orderBy('endTimeMs', 'asc')
                .limit(5)
                .get();
            let chosen = null;
            snap.forEach(doc => {
                const d = doc.data();
                if (!chosen && d && d.status !== 'cancelled') {
                    chosen = {
                        id: doc.id,
                        title: d.title || 'All-India Live Mock Test',
                        examLabel: d.examLabel || d.examKey || 'NEET/JEE',
                        startTimeMs: Number(d.startTimeMs) || 0,
                        endTimeMs: Number(d.endTimeMs) || 0,
                        totalQuestions: Number(d.totalQuestions) || 0,
                        durationMin: Number(d.durationMin) || 180
                    };
                }
            });
            _activeEvent = chosen;
            _loadedOnce = true;
            try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ event: chosen, savedAt: Date.now() })); } catch (e) {}
        } catch (e) {
            _loadedOnce = true;
        }
        return _activeEvent;
    }

    function mountOnHome() {
        const isHome = window.McqsRouter && typeof window.McqsRouter.isHome === 'function'
            ? window.McqsRouter.isHome()
            : (window.location.pathname === '/' || window.location.pathname === '/index.html');
        if (!isHome) return;
        if (document.body.classList.contains('admin-mode') || document.body.classList.contains('mcqs-quiz-screen-active')) return;
        const mc = document.getElementById('dynamic-content');
        if (!mc || !mc.children.length) return;

        document.getElementById('mcqsLiveAitsHomeBanner')?.remove();
        const ev = _activeEvent;
        if (!ev || Date.now() >= ev.endTimeMs) return;

        const isLive = Date.now() >= ev.startTimeMs;
        const isLight = document.documentElement.getAttribute('data-theme') === 'light' || document.body.classList.contains('mcqs-mobile-web-mode');
        const bg = isLive
            ? (isLight ? 'linear-gradient(135deg,#fef2f2,#ffffff)' : 'linear-gradient(135deg, rgba(239,68,68,0.22), rgba(13,21,39,0.96))')
            : (isLight ? 'linear-gradient(135deg,#fffbeb,#ffffff)' : 'linear-gradient(135deg, rgba(253,184,19,0.16), rgba(13,21,39,0.96))');
        const border = isLive ? 'rgba(239,68,68,0.65)' : 'rgba(253,184,19,0.55)';
        const txtCol = isLight ? '#0f172a' : '#ffffff';
        const subCol = isLight ? '#475569' : '#cbd5e1';
        const timeStr = new Date(isLive ? ev.endTimeMs : ev.startTimeMs).toLocaleString('en-IN', {
            weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true
        });
        const escId = String(ev.id).replace(/'/g, "\\'");

        const html = `
            <section id="mcqsLiveAitsHomeBanner" style="width:100%; max-width:1220px; margin:0 auto 12px auto; box-sizing:border-box; background:${bg}; border:1.5px solid ${border}; border-radius:14px; padding:11px 16px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; color:${txtCol};">
                <div style="min-width:210px; flex:1;">
                    <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                        <span style="background:${isLive ? '#ef4444' : '#f59e0b'}; color:${isLive ? '#fff' : '#000'}; padding:2px 9px; border-radius:999px; font-size:10px; font-weight:900;">${isLive ? '🔴 LIVE NOW' : '📅 SUNDAY LIVE AITS'}</span>
                        <span style="font-size:13.5px; font-weight:900;">${window.escapeHtml ? window.escapeHtml(ev.title) : ev.title}</span>
                    </div>
                    <div style="font-size:11.5px; color:${subCol}; margin-top:3px;">${window.escapeHtml ? window.escapeHtml(ev.examLabel) : ev.examLabel} • ${ev.totalQuestions} MCQs (${ev.durationMin}m) • ${isLive ? 'Window closes' : 'Starts'} ${timeStr}</div>
                </div>
                <button type="button" onclick="if(typeof window.openLiveAits==='function') window.openLiveAits('${escId}');" style="border:none; border-radius:9px; padding:8px 15px; font-size:12px; font-weight:900; cursor:pointer; font-family:inherit; background:${isLive ? 'linear-gradient(135deg,#ef4444,#dc2626)' : 'linear-gradient(135deg,#fdb813,#f59e0b)'}; color:${isLive ? '#fff' : '#000'}; white-space:nowrap;">
                    ${isLive ? '🚀 Enter Live Exam →' : '🔔 Pre-Register Free →'}
                </button>
            </section>
        `;

        const anchor = document.getElementById('mcqsHomeTopGoalsRow') || document.getElementById('mcqsDailyGoalStrip') || document.getElementById('mcqsGoalCountdownBanner');
        if (anchor) anchor.insertAdjacentHTML('afterend', html);
        else mc.insertAdjacentHTML('afterbegin', html);
    }

    function _init() {
        if (!window._mcqsLiveBannerBound && window.McqsViewDispatcher && typeof window.McqsViewDispatcher.register === 'function') {
            window._mcqsLiveBannerBound = true;
            window.McqsViewDispatcher.register({
                afterRender: (ctx) => {
                    if (ctx && ctx.isRootHome) {
                        if (_loadedOnce) setTimeout(mountOnHome, 60);
                        else fetchFeaturedEvent(false).then(() => setTimeout(mountOnHome, 60));
                    }
                }
            });
        }
    }

    window.addEventListener('DOMContentLoaded', _init);
    window.addEventListener('load', () => { _init(); fetchFeaturedEvent(false).then(() => setTimeout(mountOnHome, 360)); });

    return {
        refresh: async () => {
            sessionStorage.removeItem(CACHE_KEY);
            await fetchFeaturedEvent(true);
            mountOnHome();
        },
        mountOnHome
    };
})();

// ==========================================
// MILESTONE A1: RATIONALIZED / OUT-OF-CURRENT-NTA-SYLLABUS ENGINE (0 EXTRA READS)
// Uses topicOverrides.outOfSyllabusPaths + per-question q.outOfSyllabus flag
// ==========================================
window.McqsSyllabusRationalizer = (function initMcqsSyllabusRationalizerV1() {
    function _norm(p) {
        return String(p || '')
            .split(' > ')
            .map(s => s.replace(/^\d+\.\s*/, '').trim().toLowerCase())
            .filter(Boolean)
            .join(' > ');
    }

    function isPathOutOfSyllabus(pathStr) {
        const list = (typeof topicOverrides !== 'undefined' && Array.isArray(topicOverrides?.outOfSyllabusPaths))
            ? topicOverrides.outOfSyllabusPaths : [];
        if (!list.length || !pathStr) return false;
        const target = _norm(pathStr);
        return list.some(p => {
            const np = _norm(p);
            return np && (target === np || target.startsWith(np + ' > '));
        });
    }

    function isQuestionOutOfSyllabus(qObj) {
        if (!qObj) return false;
        if (qObj.outOfSyllabus === true) return true;
        return isPathOutOfSyllabus(qObj.path || '');
    }

    function renderBadgeHtml(compact = false) {
        return `<span style="display:inline-flex; align-items:center; gap:4px; background:rgba(245,158,11,0.16); color:#f59e0b; border:1px solid rgba(245,158,11,0.48); padding:${compact ? '1px 7px' : '3px 9px'}; border-radius:999px; font-size:${compact ? '10px' : '11px'}; font-weight:900; white-space:nowrap;">⚠️ Out of Current NTA Syllabus</span>`;
    }

    // Non-destructively attach badge to renderMcqsTrustBadgesHtml so it renders across Quiz, CBT, Review, SRS & Bookmarks!
    function _wrapTrustBadges() {
        if (typeof window.renderMcqsTrustBadgesHtml === 'function' && !window.renderMcqsTrustBadgesHtml.__ratWrapped) {
            const orig = window.renderMcqsTrustBadgesHtml;
            const wrapped = function(qObj) {
                const base = orig.call(this, qObj) || '';
                if (!isQuestionOutOfSyllabus(qObj)) return base;
                const b = renderBadgeHtml(false);
                if (!base) return `<div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:10px;">${b}</div>`;
                return base.replace(/<\/div>\s*$/, `${b}</div>`);
            };
            wrapped.__ratWrapped = true;
            window.renderMcqsTrustBadgesHtml = wrapped;
        }
    }

    window.addEventListener('DOMContentLoaded', _wrapTrustBadges);
    _wrapTrustBadges();

    return { isPathOutOfSyllabus, isQuestionOutOfSyllabus, renderBadgeHtml };
})();

// ==========================================
// MILESTONE A6: ULTRA-LIGHT QUESTION PSYCHOMETRIC TELEMETRY (WRONG-KEY & DIFFICULTY RADAR)
// Batched silently on Quiz/CBT submit for signed-in users; fails silently if offline/rules locked
// ==========================================
window.McqsQuestionTelemetry = (function initMcqsQuestionTelemetryV1() {
    async function recordBatch(entries = []) {
        const u = (typeof auth !== 'undefined' && auth.currentUser) || window.currentUser || null;
        if (!u || typeof db === 'undefined' || navigator.onLine === false) return;
        if (!Array.isArray(entries) || !entries.length) return;

        try {
            // Cap at 50 items per batch for zero UI lag & low write footprint
            const slice = entries.filter(e => e && e.id).slice(0, 50);
            if (!slice.length) return;
            const batch = db.batch();
            slice.forEach(item => {
                const ref = db.collection('question_stats').doc(String(item.id));
                const patch = {
                    attempts: firebase.firestore.FieldValue.increment(1),
                    correct: firebase.firestore.FieldValue.increment(item.isCorrect ? 1 : 0),
                    wrong: firebase.firestore.FieldValue.increment(item.isCorrect ? 0 : 1),
                    totalTimeSec: firebase.firestore.FieldValue.increment(Math.min(600, Math.max(0, Math.round(Number(item.timeSec) || 0)))),
                    path: String(item.path || '').slice(0, 180),
                    level: String(item.level || '').slice(0, 20),
                    lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
                };
                const pick = String(item.pickedOption || '').trim().toUpperCase();
                if (['A', 'B', 'C', 'D'].includes(pick)) {
                    patch['opt' + pick] = firebase.firestore.FieldValue.increment(1);
                }
                batch.set(ref, patch, { merge: true });
            });
            await batch.commit();
        } catch (e) {
            // Silent no-op so student UX is never impacted
        }
    }

    return { recordBatch };
})();