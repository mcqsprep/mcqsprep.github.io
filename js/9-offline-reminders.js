// ==========================================
// 9. TRUE OFFLINE CHAPTER DOWNLOADS & SMART FCM PUSH REMINDERS
//    Phase 4 — Milestone 4.3 (Lazy-loaded on demand via window.loadOfflineModule())
//    Features: 1-Tap Chapter Offline Download (JSON + Diagrams), Offline Storage Meter,
//    Pending Offline Quiz Sync Queue, FCM Background Push (7:00 AM Daily Quiz,
//    8:30 PM Streak Saver, SRS Alerts) & Test Notification Tool.
// ==========================================
(function initMcqsOfflineRemindersV1() {
    if (window.McqsOfflineHub && window.McqsOfflineHub.__version === '4.3.0') return;

    const PREFS_KEY_PREFIX = 'mcqsprep_push_prefs_v1_';
    const FCM_SDK_URL = 'https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging-compat.js';
    let _fcmSdkPromise = null;

    const _state = {
        activeTab: 'offline', // 'offline' | 'reminders'
        browseExam: '',
        browseSubject: '',
        busyPaths: new Set(),
        pushBusy: false
    };

    function _esc(str) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(str);
        return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _getActiveUser() {
        return (typeof auth !== 'undefined' && auth.currentUser) || (typeof currentUser !== 'undefined' && currentUser) || window.currentUser || null;
    }

    function _getUid() {
        const u = _getActiveUser();
        return u ? u.uid : null;
    }

    function _formatBytes(bytes) {
        const n = Number(bytes) || 0;
        if (n < 1024) return `${n} B`;
        if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
        return `${(n / (1024 * 1024)).toFixed(2)} MB`;
    }

    function _syncChromeVisibility() {
        if (typeof window.__mcqsSyncQuizAndAntiCheatState === 'function') window.__mcqsSyncQuizAndAntiCheatState();
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
    }

    function _getDefaultPushPrefs() {
        return {
            enabled: false,
            dailyQuiz7am: true,
            streak830pm: true,
            srsDue: true,
            fcmToken: '',
            updatedAt: 0
        };
    }

    function _readPushPrefs() {
        try {
            const raw = localStorage.getItem(PREFS_KEY_PREFIX + (_getUid() || 'guest'));
            return { ..._getDefaultPushPrefs(), ...(raw ? JSON.parse(raw) : {}) };
        } catch (e) {
            return _getDefaultPushPrefs();
        }
    }

    function _writePushPrefs(prefs) {
        try {
            localStorage.setItem(PREFS_KEY_PREFIX + (_getUid() || 'guest'), JSON.stringify(prefs));
        } catch (e) {}
    }

    function _isIosNonStandalone() {
        const ua = navigator.userAgent || '';
        const isIos = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
        const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
        return isIos && !isStandalone;
    }

    function _loadFcmSdk() {
        if (typeof firebase !== 'undefined' && typeof firebase.messaging === 'function') {
            return Promise.resolve(true);
        }
        if (_fcmSdkPromise) return _fcmSdkPromise;
        _fcmSdkPromise = new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = FCM_SDK_URL;
            s.async = true;
            s.onload = () => resolve(true);
            s.onerror = () => {
                _fcmSdkPromise = null;
                reject(new Error('Could not load Firebase Messaging SDK. Check internet connection.'));
            };
            document.head.appendChild(s);
        });
        return _fcmSdkPromise;
    }

    // ==========================================
    // STYLES (SEMANTIC TOKENS — DARK APP & WHITE MOBILE WEB SAFE)
    // ==========================================
    function _injectStyles() {
        if (document.getElementById('mcqs-offline-reminders-styles')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-offline-reminders-styles';
        st.textContent = `
            #mcqsOfflineRoot { width: 100%; max-width: 1120px; margin: 0 auto; box-sizing: border-box; color: var(--text-primary); }
            .off-header-card {
                background: var(--bg-card); border: 1.5px solid var(--accent-border); border-radius: 18px;
                padding: 18px 20px; margin-bottom: 14px; box-shadow: var(--shadow-card);
            }
            :root[data-theme="dark"] .off-header-card {
                background: linear-gradient(145deg, rgba(56,189,248,0.12) 0%, #0b101d 55%, rgba(16,185,129,0.12) 100%);
            }
            :root[data-theme="light"] .off-header-card {
                background: linear-gradient(145deg, #eff6ff 0%, #ffffff 55%, #ecfdf5 100%);
                border-color: #93c5fd;
            }
            .off-tabs-bar { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-top: 12px; max-width: 480px; }
            .off-tab-btn {
                padding: 10px 12px; border-radius: 10px; font-size: 12.5px; font-weight: 800; cursor: pointer;
                background: var(--bg-inset); color: var(--text-secondary); border: 1px solid var(--border-strong);
                display: inline-flex; align-items: center; justify-content: center; gap: 6px; font-family: inherit; transition: 0.16s ease;
            }
            .off-tab-btn.active {
                background: var(--accent-primary); color: var(--accent-on-primary); border-color: var(--accent-primary);
                box-shadow: 0 5px 16px var(--accent-glow);
            }
            .off-panel {
                background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 16px;
                padding: 18px; margin-bottom: 14px; box-shadow: var(--shadow-card);
            }
            .off-stat-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(145px, 1fr)); gap: 10px; margin: 12px 0; }
            .off-stat-box {
                background: var(--bg-elevated); border: 1px solid var(--border-subtle); border-radius: 12px;
                padding: 11px 10px; text-align: center;
            }
            .off-stat-val { font-size: 18px; font-weight: 900; color: var(--text-primary); }
            .off-stat-lbl { font-size: 10px; font-weight: 800; color: var(--text-secondary); text-transform: uppercase; margin-top: 2px; }
            .off-item-row {
                display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;
                background: var(--bg-elevated); border: 1px solid var(--border-subtle); border-radius: 12px;
                padding: 12px 14px; margin-bottom: 9px;
            }
            .off-btn {
                border-radius: 9px; padding: 8px 13px; font-size: 12px; font-weight: 800; cursor: pointer;
                border: 1px solid var(--border-strong); background: var(--bg-inset); color: var(--text-primary);
                display: inline-flex; align-items: center; justify-content: center; gap: 5px; font-family: inherit; transition: 0.14s ease;
            }
            .off-btn:hover:not(:disabled) { transform: translateY(-1px); }
            .off-btn:disabled { opacity: 0.5; cursor: not-allowed; }
            .off-btn-primary { background: linear-gradient(135deg, #10b981, #059669); color: #fff; border: none; box-shadow: 0 4px 14px rgba(16,185,129,0.28); }
            .off-btn-gold { background: linear-gradient(135deg, #fdb813, #f59e0b); color: #000; border: none; box-shadow: 0 4px 14px rgba(253,184,19,0.28); }
            :root[data-theme="light"] .off-btn-gold { background: linear-gradient(135deg, #2563eb, #1d4ed8); color: #fff; }
            .off-btn-danger { background: var(--status-danger-bg); color: var(--status-danger); border-color: var(--status-danger-border); }

            .off-toggle-row {
                display: flex; justify-content: space-between; align-items: center; gap: 12px;
                background: var(--bg-elevated); border: 1px solid var(--border-subtle); border-radius: 12px;
                padding: 13px 14px; margin-bottom: 10px;
            }
            .off-switch {
                position: relative; width: 46px; height: 26px; flex-shrink: 0;
            }
            .off-switch input { opacity: 0; width: 0; height: 0; }
            .off-slider {
                position: absolute; cursor: pointer; inset: 0; background: var(--bg-track);
                border: 1px solid var(--border-strong); border-radius: 999px; transition: 0.22s;
            }
            .off-slider:before {
                content: ''; position: absolute; height: 20px; width: 20px; left: 2px; bottom: 2px;
                background: #ffffff; border-radius: 50%; transition: 0.22s; box-shadow: 0 2px 5px rgba(0,0,0,0.3);
            }
            .off-switch input:checked + .off-slider { background: #10b981; border-color: #10b981; }
            .off-switch input:checked + .off-slider:before { transform: translateX(20px); }

            .off-pill-row { display: flex; flex-wrap: wrap; gap: 7px; margin: 8px 0 12px 0; }
            .off-pill {
                background: var(--bg-inset); border: 1px solid var(--border-strong); color: var(--text-secondary);
                padding: 7px 12px; border-radius: 9px; font-size: 12px; font-weight: 800; cursor: pointer; font-family: inherit;
            }
            .off-pill.active { background: var(--accent-soft); border-color: var(--accent-primary); color: var(--accent-primary); }

            @media (max-width: 860px) {
                #mcqsOfflineRoot { padding-bottom: 94px; }
                .off-header-card, .off-panel { padding: 14px; border-radius: 14px; }
            }
        `;
        document.head.appendChild(st);
    }

    // ==========================================
    // HUB RENDERER
    // ==========================================
    async function _renderHub() {
        _injectStyles();
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = 'Home / Offline Chapters & Reminders';

        const isOnline = navigator.onLine;
        const manifest = typeof window.getOfflineChaptersManifest === 'function' ? window.getOfflineChaptersManifest() : {};
        const downloadedCount = Object.keys(manifest).length;
        const pendingSync = typeof window.getOfflineSyncQueueCount === 'function' ? window.getOfflineSyncQueueCount() : 0;

        mc.innerHTML = `
            <div id="mcqsOfflineRoot" class="page-transition">
                <div class="off-header-card">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
                        <span style="display:inline-flex; align-items:center; gap:6px; background:${isOnline ? 'var(--status-success-bg)' : 'var(--status-warning-bg)'}; color:${isOnline ? 'var(--status-success)' : 'var(--status-warning)'}; border:1px solid ${isOnline ? 'var(--status-success-border)' : 'var(--status-warning-border)'}; padding:4px 10px; border-radius:999px; font-size:10.5px; font-weight:900;">
                            ${isOnline ? '🟢 ONLINE' : '✈️ OFFLINE MODE ACTIVE'}
                        </span>
                        <button type="button" class="off-btn" style="padding:6px 12px; font-size:11.5px;" onclick="goHome()">❮ Home</button>
                    </div>
                    <h1 style="margin:0; font-size:clamp(19px, 2.5vw, 27px); font-weight:900; line-height:1.2;">Offline Chapter Library &amp; Smart Reminders</h1>
                    <p style="margin:4px 0 0 0; font-size:12.5px; color:var(--text-secondary); line-height:1.45;">
                        Download chapters for zero-internet bus/train practice with auto-syncing scores, and turn on <b>7:00 AM Daily Quiz</b> &amp; <b>8:30 PM Streak Saver</b> alerts.
                    </p>
                    <div class="off-tabs-bar">
                        <button type="button" class="off-tab-btn ${_state.activeTab === 'offline' ? 'active' : ''}" onclick="window.McqsOfflineHub.switchTab('offline')">
                            📥 Offline Chapters (${downloadedCount})
                        </button>
                        <button type="button" class="off-tab-btn ${_state.activeTab === 'reminders' ? 'active' : ''}" onclick="window.McqsOfflineHub.switchTab('reminders')">
                            🔔 Smart Push Alerts
                        </button>
                    </div>
                </div>

                ${pendingSync > 0 ? `
                    <div style="background:var(--status-info-bg); border:1.5px solid var(--status-info-border); border-left:4px solid var(--status-info); border-radius:12px; padding:12px 14px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                        <div style="font-size:12.5px; color:var(--text-primary);">
                            ☁️ <b>${pendingSync} Offline Quiz Result${pendingSync === 1 ? '' : 's'} Pending Sync:</b> ${isOnline ? 'Tap Sync Now to upload to your leaderboard & streak.' : 'Will auto-sync automatically once internet returns.'}
                        </div>
                        ${isOnline ? `<button type="button" class="off-btn off-btn-primary" onclick="window.McqsOfflineHub._syncNow()">☁️ Sync Now</button>` : ''}
                    </div>
                ` : ''}

                <div id="offHubBodyMount"></div>
            </div>
        `;
        _syncChromeVisibility();

        if (_state.activeTab === 'reminders') {
            await _renderRemindersTab();
        } else {
            await _renderOfflineChaptersTab(manifest);
        }
    }

    // ==========================================
    // TAB 1: OFFLINE CHAPTERS MANAGER & DOWNLOADER
    // ==========================================
    async function _renderOfflineChaptersTab(manifest) {
        const mount = document.getElementById('offHubBodyMount');
        if (!mount) return;

        const entries = Object.values(manifest || {}).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
        const totalQs = entries.reduce((sum, e) => sum + (Number(e.questionCount) || 0), 0);
        const totalImgs = entries.reduce((sum, e) => sum + (Number(e.imageCount) || 0), 0);

        let storageText = 'Available';
        try {
            if (navigator.storage && navigator.storage.estimate) {
                const est = await navigator.storage.estimate();
                if (est && typeof est.usage === 'number') {
                    storageText = `${_formatBytes(est.usage)} used`;
                }
            }
        } catch (e) {}

        const downloadedListHtml = entries.length > 0 ? entries.map(item => {
            const safePath = String(item.path || '').replace(/'/g, "\\'");
            const cleanTitle = String(item.path || '').split(' > ').map(s => s.replace(/^\d+\.\s*/, '')).slice(-2).join(' › ');
            const isBusy = _state.busyPaths.has(item.path);
            return `
                <div class="off-item-row">
                    <div style="min-width:0; flex:1;">
                        <div style="font-size:14px; font-weight:900; color:var(--text-primary);">✅ ${_esc(cleanTitle || item.path)}</div>
                        <div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;">
                            ${item.questionCount || 0} MCQs${item.imageCount ? ` • ${item.imageCount} Diagrams` : ''} • Saved ${new Date(item.savedAt || Date.now()).toLocaleDateString()}
                        </div>
                    </div>
                    <div style="display:flex; gap:7px; flex-wrap:wrap;">
                        <button type="button" class="off-btn off-btn-primary" onclick="window.McqsOfflineHub.practiceOfflineChapter('${safePath}')">🚀 Practice Now</button>
                        ${navigator.onLine ? `<button type="button" class="off-btn" ${isBusy ? 'disabled' : ''} onclick="window.McqsOfflineHub._downloadPath('${safePath}', true)">${isBusy ? '⏳...' : '🔄 Update'}</button>` : ''}
                        <button type="button" class="off-btn off-btn-danger" onclick="window.McqsOfflineHub._removePath('${safePath}')">🗑️</button>
                    </div>
                </div>
            `;
        }).join('') : `
            <div style="text-align:center; padding:26px 14px; background:var(--bg-elevated); border:1px dashed var(--border-strong); border-radius:12px;">
                <div style="font-size:36px; margin-bottom:6px;">📥</div>
                <h3 style="margin:0 0 5px 0; font-size:16px;">No Chapters Downloaded Yet</h3>
                <p style="margin:0; font-size:12.5px; color:var(--text-secondary);">Pick any chapter below (or tap <b>⬇ Download Offline</b> on any chapter page) to save MCQs &amp; diagrams for Airplane Mode practice.</p>
            </div>
        `;

        // Quick Download Browser (works whenever online & topics are loaded)
        let browserHtml = '';
        if (navigator.onLine) {
            const deletedSet = new Set((typeof topicOverrides !== 'undefined' && topicOverrides?.deletedPaths) || []);
            const examKeys = Object.keys(typeof appData !== 'undefined' ? appData : {})
                .filter(k => k && k !== 'Daily Quiz Challenge' && !deletedSet.has(k));

            if (examKeys.length > 0) {
                if (!_state.browseExam || !examKeys.includes(_state.browseExam)) _state.browseExam = examKeys[0];
                const catalog = typeof buildCwCatalogForExam === 'function' ? buildCwCatalogForExam(_state.browseExam, true) : [];
                if (_state.browseSubject && !catalog.some(s => s.fullPath === _state.browseSubject)) _state.browseSubject = '';
                if (!_state.browseSubject && catalog.length > 0) _state.browseSubject = catalog[0].fullPath;

                const activeSubj = catalog.find(s => s.fullPath === _state.browseSubject) || null;
                const chapters = activeSubj && Array.isArray(activeSubj.chapters) ? activeSubj.chapters : [];

                const examPills = examKeys.map(ex => {
                    const disp = typeof getTopicDisplayName === 'function' ? getTopicDisplayName([ex], ex) : ex.replace(/^\d+\.\s*/, '');
                    const escEx = ex.replace(/'/g, "\\'");
                    return `<button type="button" class="off-pill ${_state.browseExam === ex ? 'active' : ''}" onclick="window.McqsOfflineHub._setBrowseExam('${escEx}')">${_esc(disp)}</button>`;
                }).join('');

                const subjPills = catalog.map(s => {
                    const escS = s.fullPath.replace(/'/g, "\\'");
                    return `<button type="button" class="off-pill ${_state.browseSubject === s.fullPath ? 'active' : ''}" onclick="window.McqsOfflineHub._setBrowseSubject('${escS}')">${_esc(s.label)}</button>`;
                }).join('');

                const chapRows = chapters.length > 0 ? chapters.map(ch => {
                    const isSaved = Boolean(manifest[ch.fullPath]);
                    const isBusy = _state.busyPaths.has(ch.fullPath);
                    const escP = ch.fullPath.replace(/'/g, "\\'");
                    return `
                        <div class="off-item-row" style="padding:10px 12px; margin-bottom:7px;">
                            <div style="font-size:13px; font-weight:800; color:var(--text-primary); min-width:0; flex:1;">
                                ${isSaved ? '✅' : '📘'} ${_esc(ch.label)}
                                ${isSaved ? `<span style="font-size:11px; color:var(--status-success); margin-left:6px;">(${manifest[ch.fullPath].questionCount} Qs offline)</span>` : ''}
                            </div>
                            <button type="button" class="off-btn ${isSaved ? '' : 'off-btn-gold'}" ${isBusy ? 'disabled' : ''} onclick="window.McqsOfflineHub._downloadPath('${escP}', ${isSaved})">
                                ${isBusy ? '⏳ Downloading...' : (isSaved ? '🔄 Re-Sync' : '⬇ Download')}
                            </button>
                        </div>
                    `;
                }).join('') : `<p style="font-size:12.5px; color:var(--text-secondary);">Select a subject with chapters to download.</p>`;

                browserHtml = `
                    <div class="off-panel">
                        <h2 style="margin:0 0 4px 0; font-size:17px; font-weight:900;">⬇️ Quick Chapter Downloader</h2>
                        <div style="font-size:12px; color:var(--text-secondary); margin-bottom:10px;">Tap Download next to any chapter to save all its questions &amp; diagrams to this device.</div>
                        <div class="off-pill-row">${examPills}</div>
                        ${subjPills ? `<div class="off-pill-row">${subjPills}</div>` : ''}
                        <div style="max-height:360px; overflow-y:auto; padding-right:2px;">${chapRows}</div>
                    </div>
                `;
            }
        }

        mount.innerHTML = `
            <div class="off-panel">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                    <h2 style="margin:0; font-size:17px; font-weight:900;">📦 Saved on This Device</h2>
                    ${entries.length > 0 ? `<button type="button" class="off-btn off-btn-danger" style="padding:6px 11px; font-size:11.5px;" onclick="window.McqsOfflineHub._clearAllOffline()">🗑️ Clear All</button>` : ''}
                </div>
                <div class="off-stat-grid">
                    <div class="off-stat-box"><div class="off-stat-val" style="color:var(--accent-primary);">${entries.length}</div><div class="off-stat-lbl">Chapters Saved</div></div>
                    <div class="off-stat-box"><div class="off-stat-val" style="color:var(--status-success);">${totalQs}</div><div class="off-stat-lbl">Offline MCQs</div></div>
                    <div class="off-stat-box"><div class="off-stat-val" style="color:var(--status-info);">${totalImgs}</div><div class="off-stat-lbl">Cached Diagrams</div></div>
                    <div class="off-stat-box"><div class="off-stat-val" style="font-size:15px;">${_esc(storageText)}</div><div class="off-stat-lbl">Device Storage</div></div>
                </div>
                ${downloadedListHtml}
            </div>
            ${browserHtml}
        `;
    }

    // ==========================================
    // TAB 2: SMART BACKGROUND PUSH REMINDERS (FCM + HYBRID PWA)
    // ==========================================
    async function _renderRemindersTab() {
        const mount = document.getElementById('offHubBodyMount');
        if (!mount) return;

        const user = _getActiveUser();
        const prefs = _readPushPrefs();
        const notifSupported = ('Notification' in window) && ('serviceWorker' in navigator);
        const perm = notifSupported ? Notification.permission : 'unsupported';
        const hasVapid = Boolean(window.MCQS_FCM_VAPID_KEY && String(window.MCQS_FCM_VAPID_KEY).trim().length > 20);
        const isIosBrowser = _isIosNonStandalone();

        let statusBanner = '';
        if (isIosBrowser) {
            statusBanner = `<div style="background:var(--status-warning-bg); border:1px solid var(--status-warning-border); border-left:4px solid var(--status-warning); border-radius:11px; padding:12px 14px; margin-bottom:14px; font-size:12.5px; line-height:1.5;">
                📱 <b>iPhone / iPad Notice:</b> Apple requires installing MCQsPrep to your Home Screen first (<b>Share → Add to Home Screen</b>) to enable background push notifications.
            </div>`;
        } else if (!notifSupported) {
            statusBanner = `<div style="background:var(--status-danger-bg); border:1px solid var(--status-danger-border); border-radius:11px; padding:12px 14px; margin-bottom:14px; font-size:12.5px;">
                ⚠️ This browser does not support Web Push Notifications. Open MCQsPrep in Chrome, Edge, Brave, or install the Android/iOS PWA App.
            </div>`;
        } else if (perm === 'denied') {
            statusBanner = `<div style="background:var(--status-danger-bg); border:1px solid var(--status-danger-border); border-radius:11px; padding:12px 14px; margin-bottom:14px; font-size:12.5px;">
                🔕 <b>Notifications Blocked:</b> Click the lock/site-settings icon in your browser address bar → set <b>Notifications → Allow</b>, then reload.
            </div>`;
        } else if (!user) {
            statusBanner = `<div style="background:var(--status-warning-bg); border:1px solid var(--status-warning-border); border-radius:11px; padding:12px 14px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; font-size:12.5px;">
                <span>🔑 <b>Sign In Required for Background Push:</b> Sign in with Google so our server can link 7:00 AM &amp; 8:30 PM streak reminders to your account.</span>
                <button type="button" class="off-btn off-btn-gold" onclick="if(typeof showAuthModal==='function') showAuthModal();">Sign In</button>
            </div>`;
        }

        const isPushActive = prefs.enabled && perm === 'granted';
        const pushModeBadge = isPushActive
            ? (prefs.fcmToken
                ? `<span style="background:var(--status-success-bg); color:var(--status-success); border:1px solid var(--status-success-border); padding:4px 10px; border-radius:999px; font-size:11px; font-weight:900;">✅ FCM Background Push Active</span>`
                : `<span style="background:var(--status-info-bg); color:var(--status-info); border:1px solid var(--status-info-border); padding:4px 10px; border-radius:999px; font-size:11px; font-weight:900;">🔔 Local PWA Alerts Active</span>`)
            : `<span style="background:var(--bg-inset); color:var(--text-secondary); border:1px solid var(--border-strong); padding:4px 10px; border-radius:999px; font-size:11px; font-weight:800;">🔕 Reminders Off</span>`;

        mount.innerHTML = `
            <div class="off-panel">
                ${statusBanner}
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
                    <div>
                        <h2 style="margin:0; font-size:18px; font-weight:900;">🔔 Smart Study Push Reminders</h2>
                        <div style="font-size:12px; color:var(--text-secondary); margin-top:2px;">Gentle, zero-spam exam alerts designed to protect your daily streak.</div>
                    </div>
                    ${pushModeBadge}
                </div>

                <div class="off-toggle-row" style="border-color:${isPushActive ? 'var(--status-success-border)' : 'var(--border-strong)'}; background:${isPushActive ? 'var(--status-success-bg)' : 'var(--bg-elevated)'};">
                    <div>
                        <div style="font-size:14px; font-weight:900; color:var(--text-primary);">🔔 Study Push Notifications (Master Switch)</div>
                        <div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;">${isPushActive ? 'ON — Toggle OFF anytime to stop all notifications immediately.' : 'OFF — You will not receive any notifications unless you turn this ON.'}</div>
                    </div>
                    <label class="off-switch">
                        <input type="checkbox" ${isPushActive ? 'checked' : ''} ${_state.pushBusy || !notifSupported || perm === 'denied' || isIosBrowser ? 'disabled' : ''} onchange="if(this.checked) window.McqsOfflineHub.enablePushReminders(); else window.McqsOfflineHub.disablePushReminders();">
                        <span class="off-slider"></span>
                    </label>
                </div>

                <div class="off-toggle-row">
                    <div>
                        <div style="font-size:13.5px; font-weight:900;">🌅 7:00 AM — Fresh 20-MCQ Daily Quiz</div>
                        <div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;">Morning nudge when your new exam-weighted Daily Quiz set is ready.</div>
                    </div>
                    <label class="off-switch">
                        <input type="checkbox" ${prefs.dailyQuiz7am ? 'checked' : ''} onchange="window.McqsOfflineHub._updatePref('dailyQuiz7am', this.checked)">
                        <span class="off-slider"></span>
                    </label>
                </div>

                <div class="off-toggle-row">
                    <div>
                        <div style="font-size:13.5px; font-weight:900;">🔥 8:30 PM — Streak-at-Risk Saver</div>
                        <div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;">Only triggers if you haven't completed 10 MCQs today — never spams when done!</div>
                    </div>
                    <label class="off-switch">
                        <input type="checkbox" ${prefs.streak830pm ? 'checked' : ''} onchange="window.McqsOfflineHub._updatePref('streak830pm', this.checked)">
                        <span class="off-slider"></span>
                    </label>
                </div>

                <div class="off-toggle-row">
                    <div>
                        <div style="font-size:13.5px; font-weight:900;">🧠 SRS Mistake Revision Due Alert</div>
                        <div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;">Notifies you when Box 1–4 spaced-repetition mistakes are ready for review.</div>
                    </div>
                    <label class="off-switch">
                        <input type="checkbox" ${prefs.srsDue ? 'checked' : ''} onchange="window.McqsOfflineHub._updatePref('srsDue', this.checked)">
                        <span class="off-slider"></span>
                    </label>
                </div>

                <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:16px;">
                    ${!isPushActive
                        ? `<button type="button" class="off-btn off-btn-primary" style="flex:2; min-width:210px; padding:12px 18px; font-size:13.5px;" ${_state.pushBusy || !notifSupported || perm === 'denied' || isIosBrowser ? 'disabled' : ''} onclick="window.McqsOfflineHub.enablePushReminders()">
                            ${_state.pushBusy ? '⏳ Activating Push...' : '🔔 Enable Smart Push Notifications'}
                           </button>`
                        : `<button type="button" class="off-btn off-btn-gold" style="flex:1; min-width:165px; padding:11px 16px;" onclick="window.McqsOfflineHub.sendTestNotification()">🧪 Send Test Alert</button>
                           <button type="button" class="off-btn off-btn-danger" style="flex:1; min-width:155px; padding:11px 16px;" onclick="window.McqsOfflineHub.disablePushReminders()">🔕 Turn Off Alerts</button>`}
                </div>

                ${isPushActive && !hasVapid ? `
                    <div style="margin-top:12px; font-size:11.5px; color:var(--text-secondary); background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:9px; padding:9px 12px;">
                        ℹ️ Running in <b>Local PWA Notification Mode</b>. Once the Admin configures the Firebase Web Push VAPID key in <code>js/1-config.js</code>, background server push activates automatically.
                    </div>` : ''}
            </div>
        `;
    }

    // ==========================================
    // FCM REGISTRATION & PREFERENCES SYNC
    // ==========================================
    async function _syncSubscriptionToCloud(prefs) {
        const user = _getActiveUser();
        if (!user || typeof db === 'undefined') return;
        try {
            const todayIst = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
            let streakCompletedDate = '';
            try {
                const sRaw = JSON.parse(localStorage.getItem(`mcqsprep_daily_streak_v2_${user.uid}`) || '{}');
                if (sRaw && sRaw.lastCompletedDate) streakCompletedDate = sRaw.lastCompletedDate;
            } catch (e) {}

            await db.collection('push_subscriptions').doc(user.uid).set({
                userId: user.uid,
                userName: user.displayName || 'Aspirant',
                enabled: Boolean(prefs.enabled),
                dailyQuiz7am: Boolean(prefs.dailyQuiz7am),
                streak830pm: Boolean(prefs.streak830pm),
                srsDue: Boolean(prefs.srsDue),
                fcmToken: prefs.fcmToken || '',
                streakCompletedDate: streakCompletedDate || '',
                lastSeenIstDate: todayIst,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
        } catch (e) {
            console.warn('Push subscription cloud sync warning:', e.message);
        }
    }

    async function enablePushReminders() {
        if (!('Notification' in window) || !('serviceWorker' in navigator)) {
            if (typeof showNotification === 'function') showNotification('⚠️ Push notifications are not supported on this browser.');
            return;
        }
        if (!_getActiveUser()) {
            if (typeof showAuthModal === 'function') showAuthModal();
            return;
        }

        _state.pushBusy = true;
        _renderRemindersTab();

        try {
            const perm = await Notification.requestPermission();
            if (perm !== 'granted') {
                if (typeof showNotification === 'function') showNotification('🔕 Permission not granted. Allow notifications in browser settings.');
                return;
            }

            const reg = await navigator.serviceWorker.ready;
            let fcmToken = '';
            const vapidKey = String(window.MCQS_FCM_VAPID_KEY || '').trim();

            if (vapidKey.length > 20) {
                try {
                    await _loadFcmSdk();
                    if (typeof firebase !== 'undefined' && typeof firebase.messaging === 'function') {
                        const messaging = firebase.messaging();
                        fcmToken = await messaging.getToken({
                            vapidKey,
                            serviceWorkerRegistration: reg
                        }) || '';

                        // Listen for foreground FCM pushes cleanly
                        if (!window._mcqsFcmOnMessageBound) {
                            window._mcqsFcmOnMessageBound = true;
                            messaging.onMessage((payload) => {
                                const n = payload?.notification || payload?.data || {};
                                if (typeof showNotification === 'function' && (n.title || n.body)) {
                                    showNotification(`🔔 ${n.title || 'MCQsPrep'}: ${n.body || ''}`);
                                }
                            });
                        }
                    }
                } catch (fcmErr) {
                    console.warn('FCM token fetch fallback to local PWA notifications:', fcmErr.message);
                }
            }

            const prefs = { ..._readPushPrefs(), enabled: true, fcmToken, updatedAt: Date.now() };
            _writePushPrefs(prefs);
            await _syncSubscriptionToCloud(prefs);

            if (typeof showNotification === 'function') {
                showNotification(fcmToken
                    ? '✅ Background FCM Push Reminders Enabled!'
                    : '✅ Smart PWA Reminders Enabled!');
            }
            sendTestNotification(true);
        } catch (err) {
            if (typeof showNotification === 'function') showNotification('❌ Push Setup Error: ' + err.message);
        } finally {
            _state.pushBusy = false;
            _renderRemindersTab();
        }
    }

    async function disablePushReminders() {
        _state.pushBusy = true;
        _renderRemindersTab();
        try {
            if (typeof firebase !== 'undefined' && typeof firebase.messaging === 'function') {
                try {
                    const messaging = firebase.messaging();
                    await messaging.deleteToken();
                } catch (tokErr) {}
            }
            const prefs = { ..._readPushPrefs(), enabled: false, fcmToken: '', updatedAt: Date.now() };
            _writePushPrefs(prefs);
            await _syncSubscriptionToCloud(prefs);
            if (typeof showNotification === 'function') showNotification('🔕 All notifications turned OFF. You can re-enable them anytime.');
        } finally {
            _state.pushBusy = false;
            _renderRemindersTab();
        }
    }

    async function sendTestNotification(isWelcome = false) {
        if (!('Notification' in window) || Notification.permission !== 'granted') {
            if (typeof showNotification === 'function') showNotification('⚠️ Enable notifications first.');
            return;
        }
        try {
            const reg = await navigator.serviceWorker.ready;
            await reg.showNotification(
                isWelcome ? '🎉 MCQsPrep Reminders Active!' : '🔥 MCQsPrep Test Study Reminder',
                {
                    body: isWelcome
                        ? 'You are all set for 7:00 AM Daily Quiz & 8:30 PM Streak Saver alerts.'
                        : 'Your notifications work! Keep your daily 10-MCQ streak alive.',
                    icon: '/icon-192.png',
                    badge: '/icon-192.png',
                    tag: 'mcqsprep-test-notif',
                    data: { url: '/offline' }
                }
            );
        } catch (e) {
            if (typeof showNotification === 'function') showNotification('🔔 Test notification triggered!');
        }
    }

    // ==========================================
    // PUBLIC API
    // ==========================================
    window.McqsOfflineHub = {
        __version: '4.3.0',
        mountRoute: (tabOverride) => {
            if (tabOverride === 'offline' || tabOverride === 'reminders') _state.activeTab = tabOverride;
            _renderHub();
        },
        switchTab: (tab) => {
            _state.activeTab = tab;
            _renderHub();
        },
        _setBrowseExam: (ex) => { _state.browseExam = ex; _state.browseSubject = ''; _renderHub(); },
        _setBrowseSubject: (s) => { _state.browseSubject = s; _renderHub(); },
        _downloadPath: async (pathStr, isUpdate = false) => {
            if (_state.busyPaths.has(pathStr)) return;
            _state.busyPaths.add(pathStr);
            _renderHub();
            try {
                if (typeof window.downloadChapterForOffline === 'function') {
                    await window.downloadChapterForOffline(pathStr, { isUpdate });
                }
            } finally {
                _state.busyPaths.delete(pathStr);
                _renderHub();
            }
        },
        _removePath: async (pathStr) => {
            if (typeof window.removeOfflineChapter === 'function') {
                await window.removeOfflineChapter(pathStr);
            }
            _renderHub();
        },
        _clearAllOffline: async () => {
            if (!confirm('Remove all downloaded offline chapters from this device? Your scores and cloud progress stay safe.')) return;
            if (typeof window.clearAllOfflineChapters === 'function') {
                await window.clearAllOfflineChapters();
            }
            _renderHub();
        },
        _syncNow: async () => {
            if (typeof window.flushOfflineSyncQueue === 'function') {
                await window.flushOfflineSyncQueue(true);
            }
            _renderHub();
        },
        practiceOfflineChapter: (pathStr) => {
            if (!pathStr) return;
            currentPath = pathStr.split(' > ').filter(Boolean);
            if (window.McqsRouter) window.McqsRouter.navigate('/quiz');
            else if (typeof _initiateQuizEngine === 'function') _initiateQuizEngine(pathStr);
        },
        _updatePref: async (key, val) => {
            const prefs = { ..._readPushPrefs(), [key]: Boolean(val), updatedAt: Date.now() };
            _writePushPrefs(prefs);
            await _syncSubscriptionToCloud(prefs);
            if (typeof showNotification === 'function') showNotification('✅ Reminder preference saved!');
        },
        enablePushReminders,
        disablePushReminders,
        sendTestNotification
    };
})();