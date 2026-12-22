// ==========================================
// 8. SPACED REPETITION SYSTEM (SRS) & 3D NCERT FLASHCARDS ENGINE
//    Phase 4 — Milestone 4.2 (Lazy-loaded on demand via window.loadSrsModule())
//    Features: 4-Stage Leitner SRS (1d -> 3d -> 7d -> 21d -> Mastered),
//    Leech Mistake Detection, 3D Flip Flashcards (Custom + Auto-Deck),
//    KaTeX Math & Diagram Rendering, Keyboard Shortcuts, Dark/Light Token Support.
// ==========================================
(function initMcqsSrsFlashcardsV1() {
    if (window.McqsSrsHub && window.McqsSrsHub.__version === '4.2.0') return;

    const SRS_INTERVALS_DAYS = { 1: 1, 2: 3, 3: 7, 4: 21 }; // Box 5 = Mastered
    const DAY_MS = 24 * 60 * 60 * 1000;
    const MATH_DELIMS = [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\(', right: '\\)', display: false },
        { left: '\\[', right: '\\]', display: true }
    ];

    const _state = {
        phase: 'hub',          // 'hub' | 'srs-session' | 'flashcard-study' | 'srs-done'
        activeTab: 'srs',      // 'srs' | 'flashcards'
        srsQueueMap: {},       // { [qId]: { b, n, l, p, s } }
        srsLoadedUid: undefined,
        // Active SRS Review Session
        srsCards: [],          // Full question docs
        srsIdx: 0,
        srsSelectedOpt: null,
        srsChecked: false,
        srsSessionStats: { reviewed: 0, promoted: 0, reset: 0, mastered: 0 },
        // Flashcards Studio State
        fcExamKey: '',
        fcSubjectPath: '',
        fcChapterPath: '',
        fcSourceMode: 'auto',  // 'auto' (MCQs->Cards + Custom) | 'custom' (Admin cards only)
        fcCustomPool: null,
        fcDeck: [],
        fcIdx: 0,
        fcFlipped: false,
        fcRatedStats: { again: 0, good: 0, easy: 0 }
    };

    function _esc(str) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(str);
        return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _san(html) {
        if (typeof window.sanitizeHtml === 'function') return window.sanitizeHtml(html);
        return String(html ?? '');
    }

    function _renderMath(el) {
        if (!el || typeof renderMathInElement !== 'function') return;
        try { renderMathInElement(el, { delimiters: MATH_DELIMS, throwOnError: false }); } catch (e) {}
    }

    function _getActiveUser() {
        return (typeof auth !== 'undefined' && auth.currentUser) || (typeof currentUser !== 'undefined' && currentUser) || window.currentUser || null;
    }

    function _getUid() {
        const u = _getActiveUser();
        return u ? u.uid : null;
    }

    function _getSrsLocalKey(uid) {
        return `mcqsprep_srs_queue_v1_${uid || 'guest'}`;
    }

    function _getActiveExams() {
        const deletedSet = new Set((typeof topicOverrides !== 'undefined' && topicOverrides?.deletedPaths) || []);
        const keys = new Set(Object.keys(typeof appData !== 'undefined' ? appData : {}));
        if (typeof customTopicTypes !== 'undefined') {
            Object.keys(customTopicTypes).forEach(k => {
                if (deletedSet.has(k)) return;
                const root = k.split(' > ')[0];
                if (root && !deletedSet.has(root)) keys.add(root);
            });
        }
        return Array.from(keys)
            .filter(k => k && k !== 'Daily Quiz Challenge' && !deletedSet.has(k))
            .map(examKey => ({
                examKey,
                displayName: typeof getTopicDisplayName === 'function'
                    ? getTopicDisplayName([examKey], examKey)
                    : String(examKey).replace(/^\d+\.\s*/, '').trim()
            }))
            .sort((a, b) => a.displayName.localeCompare(b.displayName));
    }

    function _formatDueLabel(nextDueMs) {
        const diff = nextDueMs - Date.now();
        if (diff <= 0) return 'Due Now';
        const hrs = Math.ceil(diff / (60 * 60 * 1000));
        if (hrs < 24) return `In ${hrs}h`;
        const days = Math.ceil(diff / DAY_MS);
        return `In ${days}d`;
    }

    function _syncChromeVisibility() {
        if (typeof window.__mcqsSyncQuizAndAntiCheatState === 'function') window.__mcqsSyncQuizAndAntiCheatState();
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
    }

    // ==========================================
    // 1. SRS DATA LAYER (1-DOC FIRESTORE + LOCALSTORAGE SYNC)
    // ==========================================
    function _readLocalSrsMap(uid) {
        try {
            const raw = localStorage.getItem(_getSrsLocalKey(uid));
            const parsed = raw ? JSON.parse(raw) : {};
            return (parsed && typeof parsed === 'object') ? parsed : {};
        } catch (e) { return {}; }
    }

    function _writeLocalSrsMap(uid, map) {
        try { localStorage.setItem(_getSrsLocalKey(uid), JSON.stringify(map)); } catch (e) {}
    }

    async function _loadSrsQueue(forceCloud = false) {
        const uid = _getUid();
        if (!forceCloud && _state.srsLoadedUid === uid && Object.keys(_state.srsQueueMap).length > 0) {
            return _state.srsQueueMap;
        }

        const localMap = _readLocalSrsMap(uid);
        let cloudMap = {};

        if (uid && typeof db !== 'undefined') {
            try {
                const snap = await db.collection('users').doc(uid).collection('srs_queue').doc('main').get();
                if (snap.exists && snap.data()?.items && typeof snap.data().items === 'object') {
                    cloudMap = snap.data().items;
                }
            } catch (e) {}
        }

        // Merge local + cloud keeping the newer timestamp (s) per question ID
        const merged = { ...cloudMap };
        Object.keys(localMap).forEach(qId => {
            const loc = localMap[qId];
            const cld = merged[qId];
            if (!cld || (Number(loc?.s) || 0) >= (Number(cld?.s) || 0)) {
                merged[qId] = loc;
            }
        });

        // One-time smart bootstrap: import existing wrongIds from local topic progress into Box 1 if SRS is empty
        if (Object.keys(merged).length === 0) {
            try {
                const progRaw = JSON.parse(localStorage.getItem(`mcqsprep_topic_progress_v2_${uid || 'guest'}`) || '{}');
                const now = Date.now();
                Object.keys(progRaw).forEach(pathKey => {
                    const rec = progRaw[pathKey];
                    if (rec && Array.isArray(rec.wrongIds)) {
                        rec.wrongIds.forEach(qId => {
                            if (qId && !merged[qId]) {
                                merged[qId] = { b: 1, n: now, l: 1, p: pathKey, s: now };
                            }
                        });
                    }
                });
            } catch (e) {}
        }

        _state.srsQueueMap = merged;
        _state.srsLoadedUid = uid;
        _writeLocalSrsMap(uid, merged);
        return merged;
    }

    async function _saveSrsQueue(map) {
        const uid = _getUid();
        _state.srsQueueMap = map;
        _writeLocalSrsMap(uid, map);

        if (uid && typeof db !== 'undefined') {
            try {
                await db.collection('users').doc(uid).collection('srs_queue').doc('main').set({
                    items: map,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                }, { merge: false });
            } catch (e) {
                console.warn('SRS cloud sync skipped:', e.message);
            }
        }
    }

    function _getSrsSummaryStats(map) {
        const now = Date.now();
        const stats = { total: 0, dueNow: 0, leeches: 0, boxes: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, dueIds: [], activeIds: [] };
        Object.keys(map || {}).forEach(qId => {
            const it = map[qId];
            if (!it || typeof it !== 'object') return;
            const box = Math.min(5, Math.max(1, Number(it.b) || 1));
            stats.total++;
            stats.boxes[box] = (stats.boxes[box] || 0) + 1;
            if ((Number(it.l) || 0) >= 3 && box < 5) stats.leeches++;
            if (box < 5) {
                stats.activeIds.push({ qId, ...it });
                if ((Number(it.n) || 0) <= now) {
                    stats.dueNow++;
                    stats.dueIds.push({ qId, ...it });
                }
            }
        });
        // Prioritize most overdue & highest-lapse leeches first
        stats.dueIds.sort((a, b) => ((Number(b.l) || 0) - (Number(a.l) || 0)) || ((Number(a.n) || 0) - (Number(b.n) || 0)));
        stats.activeIds.sort((a, b) => ((Number(a.n) || 0) - (Number(b.n) || 0)));
        return stats;
    }

    // Hydrate full question docs from IndexedDB cache first (0 reads), then Firestore chunks of 10
    async function _hydrateQuestionsByIds(entriesList) {
        const wanted = entriesList.slice(0, 30);
        if (!wanted.length) return [];

        const foundMap = new Map();
        const examKeys = new Set();
        wanted.forEach(e => {
            const ex = String(e.p || '').split(' > ')[0].trim();
            if (ex) examKeys.add(ex);
        });

        // 1. Check IndexedDB exam caches (0 Firestore reads)
        if (window.McqsFastCache) {
            for (const ex of examKeys) {
                try {
                    const cached = await window.McqsFastCache.get(`exam_pool_v2::${ex}`);
                    if (cached && Array.isArray(cached.data)) {
                        cached.data.forEach(q => { if (q && q.id) foundMap.set(q.id, q); });
                    }
                } catch (e) {}
            }
        }

        // 2. Fetch any missing docs from Firestore in batches of 10
        const missingIds = wanted.map(e => e.qId).filter(id => !foundMap.has(id));
        if (missingIds.length > 0 && typeof db !== 'undefined') {
            for (let i = 0; i < missingIds.length; i += 10) {
                const chunk = missingIds.slice(i, i + 10);
                try {
                    const snap = await db.collection('content').where(firebase.firestore.FieldPath.documentId(), 'in', chunk).get();
                    snap.forEach(doc => {
                        const d = doc.data();
                        if (!d.type || d.type === 'mcq') foundMap.set(doc.id, { id: doc.id, ...d });
                    });
                } catch (e) {}
            }
        }

        const result = [];
        wanted.forEach(entry => {
            const doc = foundMap.get(entry.qId);
            if (doc) result.push({ ...doc, __srsMeta: entry });
        });
        return result;
    }

    // ==========================================
    // 2. CUSTOM & AUTO FLASHCARDS LOADER
    // ==========================================
    async function _loadCustomFlashcardsPool(forceRefresh = false) {
        if (!forceRefresh && Array.isArray(_state.fcCustomPool)) return _state.fcCustomPool;

        const versions = typeof window.getLiveCacheVersions === 'function'
            ? await window.getLiveCacheVersions()
            : { contentVersion: 1, packsBuiltVersion: 0 };
        const cacheKey = 'flashcards_pool_v1';

        if (!forceRefresh && window.McqsFastCache) {
            const cached = await window.McqsFastCache.get(cacheKey);
            if (cached && Array.isArray(cached.data) && cached.version === versions.contentVersion) {
                _state.fcCustomPool = cached.data;
                return _state.fcCustomPool;
            }
        }

        let cards = [];
        if (typeof db !== 'undefined') {
            try {
                const packSnap = await db.collection('flashcard_packs').get();
                packSnap.forEach(doc => {
                    const items = doc.data()?.items;
                    if (Array.isArray(items)) cards.push(...items);
                });
            } catch (e) {}

            if (cards.length === 0) {
                try {
                    const rawSnap = await db.collection('flashcards').limit(300).get();
                    rawSnap.forEach(doc => cards.push({ id: doc.id, ...doc.data() }));
                } catch (e) {}
            }
        }

        _state.fcCustomPool = cards;
        if (window.McqsFastCache && cards.length > 0) {
            await window.McqsFastCache.set(cacheKey, cards, versions.contentVersion);
        }
        return cards;
    }

    // Filters out option-dependent MCQs ("Which of the following", "Match Column", "Assertion-Reason")
    // so Auto-Cards ONLY display clean, standalone 1-line recall prompts.
    function _isGoodAutoFlashcard(q) {
        if (!q || !q.question) return false;
        const rawHtml = String(q.question);
        if (/<table\b|mcq-match-table/i.test(rawHtml)) return false;

        const plain = rawHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        if (plain.length < 15 || plain.length > 260) return false;

        const optionDependentRe = /\b(?:which\s+(?:one\s+)?of\s+the\s+following|which\s+of\s+these|select\s+the\s+(?:correct|incorrect)|choose\s+the\s+(?:correct|incorrect)|identify\s+the\s+(?:correct|incorrect)|match\s+(?:column|list|the\s+following)|statement\s*(?:i|ii|1|2)\b|assertion\s*\(?a\)?|reason\s*\(?r\)?|how\s+many\s+of\s+the\s+above|correct\s+option|incorrect\s+statement|true\s+statement|false\s+statement|given\s+below\s+are)\b/i;
        if (optionDependentRe.test(plain)) return false;

        if (q.questionType !== 'numerical') {
            const corrKeys = Array.isArray(q.correctAnswers) && q.correctAnswers.length ? q.correctAnswers : ['A'];
            const corrText = corrKeys.map(k => String(q.options?.[k] || '').replace(/<[^>]+>/g, '').trim()).join(' ');
            if (!corrText) return false;
            if (/^(?:all\s+of\s+(?:the\s+)?(?:above|these)|none\s+of\s+(?:the\s+)?(?:above|these)|both\s*\(?[a-d]\)?\s*(?:and|&)\s*\(?[a-d]\)?|only\s+[ivx1-4]+|[a-d]\s*-\s*[ivx1-4]+)$/i.test(corrText)) {
                return false;
            }
        }
        return true;
    }

    function _convertMcqToFlashcard(q) {
        const isNum = q.questionType === 'numerical';
        let ansSummary = '';
        if (isNum) {
            ansSummary = `<div class="srs-fc-ans-pill">🔢 Correct Value: <b>${_esc(q.numericalAnswer)}</b>${Number(q.numericalTolerance) > 0 ? ` (±${_esc(q.numericalTolerance)})` : ''}</div>`;
        } else {
            const corrKeys = Array.isArray(q.correctAnswers) && q.correctAnswers.length ? q.correctAnswers : ['A'];
            const corrLines = corrKeys.map(k => {
                const optText = q.options?.[k] ? _san(q.options[k]) : '';
                return `<div class="srs-fc-ans-pill">✔ <b>Option ${k}:</b> ${optText}</div>`;
            }).join('');
            ansSummary = corrLines;
        }
        const expHtml = q.explanation
            ? `<div style="margin-top:10px; padding-top:10px; border-top:1px solid var(--border-subtle); font-size:13.5px; color:var(--text-secondary); line-height:1.6;"><strong style="color:var(--status-warning);">Key Concept / NCERT Solution:</strong><br>${_san(q.explanation)}</div>`
            : '';

        return {
            id: `auto_${q.id}`,
            sourceQuestionId: q.id,
            isCustom: false,
            path: q.path || '',
            pyqTag: q.pyqTag || '',
            ncertRef: q.ncertRef || '',
            frontHtml: _san(q.question || ''),
            imageUrl: q.imageUrl || null,
            backHtml: ansSummary + expHtml
        };
    }

    // ==========================================
    // 3. STYLES (100% SEMANTIC TOKENS — DARK & LIGHT SAFE)
    // ==========================================
    function _injectStyles() {
        if (document.getElementById('mcqs-srs-flashcards-styles')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-srs-flashcards-styles';
        st.textContent = `
            #mcqsSrsRoot { width: 100%; max-width: 1180px; margin: 0 auto; box-sizing: border-box; color: var(--text-primary); }
            .srs-header-card {
                background: var(--bg-card); border: 1.5px solid var(--accent-border); border-radius: 18px;
                padding: 18px 20px; margin-bottom: 16px; box-shadow: var(--shadow-card);
            }
            :root[data-theme="dark"] .srs-header-card {
                background: linear-gradient(145deg, rgba(16,185,129,0.12) 0%, #0b101d 55%, rgba(168,85,247,0.14) 100%);
            }
            :root[data-theme="light"] .srs-header-card {
                background: linear-gradient(145deg, #ecfdf5 0%, #ffffff 55%, #f5f3ff 100%);
                border-color: #6ee7b7;
            }
            .srs-tabs-bar { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-top: 12px; max-width: 480px; }
            .srs-tab-btn {
                padding: 10px 12px; border-radius: 10px; font-size: 12.5px; font-weight: 800; cursor: pointer;
                background: var(--bg-inset); color: var(--text-secondary); border: 1px solid var(--border-strong);
                display: inline-flex; align-items: center; justify-content: center; gap: 6px; font-family: inherit; transition: 0.16s ease;
            }
            .srs-tab-btn.active {
                background: var(--accent-primary); color: var(--accent-on-primary); border-color: var(--accent-primary);
                box-shadow: 0 5px 16px var(--accent-glow);
            }
            .srs-panel {
                background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 16px;
                padding: 18px; margin-bottom: 14px; box-shadow: var(--shadow-card);
            }
            .srs-boxes-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; margin: 12px 0 16px 0; }
            .srs-box-tile {
                background: var(--bg-elevated); border: 1.5px solid var(--border-subtle); border-radius: 12px;
                padding: 10px 6px; text-align: center;
            }
            .srs-box-count { font-size: 20px; font-weight: 900; color: var(--text-primary); }
            .srs-box-lbl { font-size: 10px; font-weight: 800; color: var(--text-secondary); text-transform: uppercase; margin-top: 2px; }
            .srs-box-sub { font-size: 9.5px; color: var(--text-muted-soft); margin-top: 1px; }

            .srs-btn {
                border-radius: 10px; padding: 10px 16px; font-size: 13px; font-weight: 800; cursor: pointer;
                border: 1px solid var(--border-strong); background: var(--bg-inset); color: var(--text-primary);
                display: inline-flex; align-items: center; justify-content: center; gap: 6px; font-family: inherit; transition: 0.14s ease;
            }
            .srs-btn:hover:not(:disabled) { transform: translateY(-1px); }
            .srs-btn:disabled { opacity: 0.45; cursor: not-allowed; }
            .srs-btn-primary { background: linear-gradient(135deg, #10b981, #059669); color: #fff; border: none; box-shadow: 0 5px 16px rgba(16,185,129,0.3); }
            .srs-btn-gold { background: linear-gradient(135deg, #fdb813, #f59e0b); color: #000; border: none; box-shadow: 0 5px 16px rgba(253,184,19,0.28); }
            :root[data-theme="light"] .srs-btn-gold { background: linear-gradient(135deg, #2563eb, #1d4ed8); color: #fff; }
            .srs-btn-purple { background: linear-gradient(135deg, #8b5cf6, #6d28d9); color: #fff; border: none; box-shadow: 0 5px 16px rgba(139,92,246,0.28); }

            /* 3D Interactive Flashcard Stage */
            .srs-fc-stage { perspective: 1400px; width: 100%; max-width: 720px; margin: 0 auto 16px auto; }
            .srs-fc-card {
                position: relative; width: 100%; min-height: 290px; cursor: pointer;
                transform-style: preserve-3d; transition: transform 0.48s cubic-bezier(0.22, 1, 0.36, 1);
            }
            .srs-fc-card.is-flipped { transform: rotateY(180deg); }
            .srs-fc-face {
                position: relative; width: 100%; min-height: 290px; backface-visibility: hidden; -webkit-backface-visibility: hidden;
                background: var(--bg-card); border: 2px solid var(--accent-border); border-radius: 18px;
                padding: 22px 20px; box-sizing: border-box; box-shadow: var(--shadow-card);
                display: flex; flex-direction: column; justify-content: space-between;
            }
            .srs-fc-face.face-back {
                position: absolute; inset: 0; transform: rotateY(180deg); overflow-y: auto;
                border-color: var(--status-success-border);
            }
            .srs-fc-card.is-flipped .face-front { position: absolute; inset: 0; pointer-events: none; }
            .srs-fc-card.is-flipped .face-back { position: relative; }
            .srs-fc-ans-pill {
                background: var(--status-success-bg); border: 1px solid var(--status-success-border);
                border-left: 4px solid var(--status-success); border-radius: 10px; padding: 10px 13px;
                font-size: 14.5px; color: var(--text-primary); margin-bottom: 8px; line-height: 1.5;
            }
            .srs-rate-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; max-width: 720px; margin: 0 auto; }
            .srs-rate-btn {
                padding: 11px 8px; border-radius: 12px; font-weight: 900; font-size: 12.5px; cursor: pointer;
                border: 1.5px solid transparent; display: flex; flex-direction: column; align-items: center; gap: 2px; font-family: inherit;
            }
            .srs-rate-btn.r-again { background: var(--status-danger-bg); border-color: var(--status-danger-border); color: var(--status-danger); }
            .srs-rate-btn.r-good { background: var(--status-info-bg); border-color: var(--status-info-border); color: var(--status-info); }
            .srs-rate-btn.r-easy { background: var(--status-success-bg); border-color: var(--status-success-border); color: var(--status-success); }

            .srs-pill-row { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 6px; }
            .srs-select-pill {
                background: var(--bg-inset); border: 1px solid var(--border-strong); color: var(--text-secondary);
                padding: 7px 12px; border-radius: 9px; font-size: 12px; font-weight: 800; cursor: pointer; font-family: inherit;
            }
            .srs-select-pill.active { background: var(--accent-soft); border-color: var(--accent-primary); color: var(--accent-primary); }

            @media (max-width: 860px) {
                #mcqsSrsRoot { padding-bottom: 92px; }
                .srs-header-card, .srs-panel { padding: 14px; border-radius: 14px; }
                .srs-boxes-grid { grid-template-columns: repeat(3, 1fr); }
                .srs-fc-face { min-height: 240px; padding: 16px 14px; }
            }
        `;
        document.head.appendChild(st);
    }

    // Keyboard shortcuts for fast desktop Flashcard revision (Space = Flip, 1/2/3 = Rate)
    if (!window._mcqsSrsKeyBound) {
        window._mcqsSrsKeyBound = true;
        document.addEventListener('keydown', (e) => {
            if (_state.phase !== 'flashcard-study') return;
            const tag = (e.target && e.target.tagName) || '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
            if (e.code === 'Space') {
                e.preventDefault();
                window.McqsSrsHub._flipFlashcard();
            } else if (_state.fcFlipped && e.key === '1') {
                window.McqsSrsHub._rateFlashcard('again');
            } else if (_state.fcFlipped && e.key === '2') {
                window.McqsSrsHub._rateFlashcard('good');
            } else if (_state.fcFlipped && e.key === '3') {
                window.McqsSrsHub._rateFlashcard('easy');
            }
        });
    }

    // ==========================================
    // 4. HUB RENDERER (SRS MISTAKE QUEUE + FLASHCARDS STUDIO)
    // ==========================================
    async function _renderHub() {
        _injectStyles();
        _state.phase = 'hub';
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = 'Home / Smart Revision & Flashcards';

        await _loadSrsQueue(false);
        const srsStats = _getSrsSummaryStats(_state.srsQueueMap);

        mc.innerHTML = `
            <div id="mcqsSrsRoot" class="page-transition">
                <div class="srs-header-card">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
                        <span style="display:inline-flex; align-items:center; gap:6px; background:var(--status-success-bg); color:var(--status-success); border:1px solid var(--status-success-border); padding:4px 10px; border-radius:999px; font-size:10.5px; font-weight:900;">🧠 MEMORY RETENTION ENGINE</span>
                        <button type="button" class="srs-btn" style="padding:6px 12px; font-size:11.5px;" onclick="goHome()">❮ Home</button>
                    </div>
                    <h1 style="margin:0; font-size:clamp(19px, 2.5vw, 27px); font-weight:900; line-height:1.2;">Smart Revision (SRS) &amp; NCERT Flashcards</h1>
                    <p style="margin:4px 0 0 0; font-size:12.5px; color:var(--text-secondary); line-height:1.45;">
                        Scientifically scheduled mistake reviews (<b>1d → 3d → 7d → 21d</b>) &amp; 5-minute 3D formula flip-cards.
                    </p>
                    <div class="srs-tabs-bar">
                        <button type="button" class="srs-tab-btn ${_state.activeTab === 'srs' ? 'active' : ''}" onclick="window.McqsSrsHub.switchTab('srs')">
                            🧠 SRS Mistake Queue ${srsStats.dueNow > 0 ? `<span style="background:#ef4444; color:#fff; padding:1px 7px; border-radius:999px; font-size:10.5px;">${srsStats.dueNow}</span>` : ''}
                        </button>
                        <button type="button" class="srs-tab-btn ${_state.activeTab === 'flashcards' ? 'active' : ''}" onclick="window.McqsSrsHub.switchTab('flashcards')">🃏 3D Flashcards</button>
                    </div>
                </div>

                <div id="srsHubBodyMount"></div>
            </div>
        `;
        _syncChromeVisibility();

        if (_state.activeTab === 'flashcards') {
            await _renderFlashcardsSetupTab();
        } else {
            _renderSrsQueueTab(srsStats);
        }
    }

    function _renderSrsQueueTab(stats) {
        const mount = document.getElementById('srsHubBodyMount');
        if (!mount) return;
        const user = _getActiveUser();

        const signInNote = !user ? `
            <div style="background:var(--status-warning-bg); border:1px solid var(--status-warning-border); border-left:4px solid var(--status-warning); border-radius:11px; padding:10px 13px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; font-size:12px;">
                <span>☁️ <b>Guest Mode:</b> Sign in with Google to sync your SRS review dates across PC &amp; Mobile App.</span>
                <button type="button" class="srs-btn srs-btn-gold" style="padding:6px 12px; font-size:11.5px;" onclick="if(typeof showAuthModal==='function') showAuthModal();">🔑 Sign In</button>
            </div>
        ` : '';

        const boxDefs = [
            { b: 1, lbl: 'Box 1', sub: '1 Day', col: '#ef4444' },
            { b: 2, lbl: 'Box 2', sub: '3 Days', col: '#f97316' },
            { b: 3, lbl: 'Box 3', sub: '7 Days', col: '#eab308' },
            { b: 4, lbl: 'Box 4', sub: '21 Days', col: '#38bdf8' },
            { b: 5, lbl: 'Mastered', sub: 'Locked ✔', col: '#10b981' }
        ];

        const boxesHtml = boxDefs.map(d => `
            <div class="srs-box-tile" style="border-top:3px solid ${d.col};">
                <div class="srs-box-count" style="color:${d.col};">${stats.boxes[d.b] || 0}</div>
                <div class="srs-box-lbl">${d.lbl}</div>
                <div class="srs-box-sub">${d.sub}</div>
            </div>
        `).join('');

        let ctaArea = '';
        if (stats.dueNow > 0) {
            ctaArea = `
                <div style="display:flex; gap:10px; flex-wrap:wrap;">
                    <button type="button" class="srs-btn srs-btn-primary" style="flex:2; min-width:210px; padding:13px 18px; font-size:14px;" onclick="window.McqsSrsHub.startSrsReview('due')">
                        🚀 Review ${Math.min(25, stats.dueNow)} Due Question${stats.dueNow === 1 ? '' : 's'} Now &rarr;
                    </button>
                    ${stats.leeches > 0 ? `<button type="button" class="srs-btn" style="flex:1; min-width:150px; border-color:var(--status-danger-border); color:var(--status-danger);" onclick="window.McqsSrsHub.startSrsReview('leeches')">🔥 Fix ${stats.leeches} Repeated Mistakes</button>` : ''}
                </div>`;
        } else if (stats.activeIds.length > 0) {
            const nextItem = stats.activeIds[0];
            ctaArea = `
                <div style="background:var(--status-success-bg); border:1px solid var(--status-success-border); border-radius:12px; padding:14px; margin-bottom:12px; font-size:13px;">
                    ✅ <b>All Due Reviews Cleared for Today!</b> Next scheduled review unlocks <b>${_formatDueLabel(nextItem.n)}</b>.
                </div>
                <button type="button" class="srs-btn srs-btn-gold" style="width:100%; padding:12px;" onclick="window.McqsSrsHub.startSrsReview('early')">⚡ Practice Upcoming Reviews Early (${Math.min(20, stats.activeIds.length)} Qs)</button>
            `;
        } else {
            ctaArea = `
                <div style="text-align:center; padding:18px 10px; background:var(--bg-elevated); border-radius:12px; border:1px dashed var(--border-strong);">
                    <div style="font-size:34px; margin-bottom:6px;">🎯</div>
                    <h3 style="margin:0 0 5px 0; font-size:16px;">Your SRS Mistake Queue is Empty!</h3>
                    <p style="margin:0 0 14px 0; font-size:12.5px; color:var(--text-secondary);">Whenever you answer a question wrong in Chapter Practice, Daily Quiz, Custom Mock, or NTA CBT, it automatically enters Box 1 here for 1d → 3d → 7d → 21d memory locking.</p>
                    <button type="button" class="srs-btn srs-btn-purple" onclick="window.McqsSrsHub.switchTab('flashcards')">🃏 Try 5-Min 3D Flashcards &rarr;</button>
                </div>
            `;
        }

        const upcomingPreviewHtml = stats.activeIds.length > 0 ? `
            <div class="srs-panel">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                    <h3 style="margin:0; font-size:14.5px; font-weight:900;">📅 Scheduled Review Queue (Top 8)</h3>
                    <span style="font-size:11px; color:var(--text-secondary); font-weight:700;">${stats.activeIds.length} active</span>
                </div>
                <div style="display:flex; flex-direction:column; gap:7px;">
                    ${stats.activeIds.slice(0, 8).map(item => {
                        const topicLbl = String(item.p || 'Practice Question').split(' > ').map(s => s.replace(/^\d+\.\s*/, '')).slice(-2).join(' › ');
                        const isDue = (Number(item.n) || 0) <= Date.now();
                        const isLeech = (Number(item.l) || 0) >= 3;
                        return `
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:10px; padding:9px 12px; font-size:12px;">
                                <div style="min-width:0;">
                                    <div style="font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${_esc(topicLbl)} ${isLeech ? '<span style="color:#ef4444; font-size:10.5px;">🔥 Leech</span>' : ''}</div>
                                    <div style="font-size:10.5px; color:var(--text-secondary);">Box ${item.b} (${SRS_INTERVALS_DAYS[item.b] || 1}d interval) • Lapses: ${item.l || 0}</div>
                                </div>
                                <span style="padding:3px 9px; border-radius:999px; font-size:10.5px; font-weight:900; white-space:nowrap; background:${isDue ? 'var(--status-danger-bg)' : 'var(--status-info-bg)'}; color:${isDue ? 'var(--status-danger)' : 'var(--status-info)'};">${_formatDueLabel(item.n)}</span>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        ` : '';

        mount.innerHTML = `
            ${signInNote}
            <div class="srs-panel">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                    <div>
                        <h2 style="margin:0; font-size:17.5px; font-weight:900;">📊 Spaced Repetition Memory Boxes</h2>
                        <div style="font-size:12px; color:var(--text-secondary); margin-top:2px;">Answer right to promote to the next interval • Wrong resets to 1 day.</div>
                    </div>
                    <span style="background:${stats.dueNow > 0 ? 'var(--status-danger-bg)' : 'var(--status-success-bg)'}; color:${stats.dueNow > 0 ? 'var(--status-danger)' : 'var(--status-success)'}; padding:4px 11px; border-radius:999px; font-size:11.5px; font-weight:900;">
                        ${stats.dueNow > 0 ? `⏰ ${stats.dueNow} Due Today` : '✅ Up to Date'}
                    </span>
                </div>
                <div class="srs-boxes-grid">${boxesHtml}</div>
                ${ctaArea}
            </div>
            ${upcomingPreviewHtml}
        `;
    }

    // ==========================================
    // 5. LIVE SRS REVIEW SESSION
    // ==========================================
    async function startSrsReview(mode = 'due') {
        const mc = document.getElementById('dynamic-content');
        if (mc) {
            mc.innerHTML = `<div id="mcqsSrsRoot"><div class="srs-panel" style="text-align:center; padding:42px;"><h3>🧠 Preparing Your Spaced Repetition Queue...</h3></div></div>`;
        }
        await _loadSrsQueue(false);
        const stats = _getSrsSummaryStats(_state.srsQueueMap);

        let targetEntries = [];
        if (mode === 'due') targetEntries = stats.dueIds.slice(0, 25);
        else if (mode === 'leeches') targetEntries = stats.activeIds.filter(i => (Number(i.l) || 0) >= 3).slice(0, 25);
        else targetEntries = stats.activeIds.slice(0, 20);

        const docs = await _hydrateQuestionsByIds(targetEntries);
        if (!docs.length) {
            if (typeof showNotification === 'function') showNotification('⚠️ Could not load queued questions right now.');
            _renderHub();
            return;
        }

        _state.phase = 'srs-session';
        _state.srsCards = docs;
        _state.srsIdx = 0;
        _state.srsSelectedOpt = null;
        _state.srsChecked = false;
        _state.srsSessionStats = { reviewed: 0, promoted: 0, reset: 0, mastered: 0 };
        _renderActiveSrsCard();
    }

    function _renderActiveSrsCard() {
        const mc = document.getElementById('dynamic-content');
        const q = _state.srsCards[_state.srsIdx];
        if (!mc || !q) { _renderSrsCompleteScreen(); return; }

        const total = _state.srsCards.length;
        const meta = q.__srsMeta || { b: 1, l: 1 };
        const isNum = q.questionType === 'numerical';
        const trustBadges = typeof window.renderMcqsTrustBadgesHtml === 'function' ? window.renderMcqsTrustBadgesHtml(q) : '';
        const topicLbl = String(q.path || '').split(' > ').map(s => s.replace(/^\d+\.\s*/, '')).slice(-2).join(' › ');

        let isCurrCorrect = false;
        if (_state.srsChecked && _state.srsSelectedOpt !== null) {
            isCurrCorrect = typeof window.evaluateMcqsQuestionAnswer === 'function'
                ? window.evaluateMcqsQuestionAnswer(q, _state.srsSelectedOpt)
                : (Array.isArray(q.correctAnswers) && q.correctAnswers.includes(_state.srsSelectedOpt));
        }

        let inputAreaHtml = '';
        if (isNum) {
            inputAreaHtml = `
                <div style="background:var(--bg-elevated); border:1.5px solid var(--border-strong); border-radius:12px; padding:14px; max-width:340px; margin-bottom:12px;">
                    <label style="display:block; font-size:11px; font-weight:800; color:var(--accent-primary); margin-bottom:6px;">🔢 ENTER NUMERICAL VALUE</label>
                    <input type="text" id="srsNumInput" inputmode="decimal" class="input-field" value="${_esc(_state.srsSelectedOpt || '')}" ${_state.srsChecked ? 'disabled' : ''} placeholder="Type answer..." oninput="window.McqsSrsHub._setSrsNumeric(this.value)" style="margin:0; font-size:16px; font-weight:800;">
                    ${_state.srsChecked ? `<div style="margin-top:8px; font-size:13px; font-weight:800; color:${isCurrCorrect ? 'var(--status-success)' : 'var(--status-danger)'};">${isCurrCorrect ? '✅ Exact Match!' : `❌ Official Value: ${_esc(q.numericalAnswer)}`}</div>` : ''}
                </div>`;
        } else {
            inputAreaHtml = `
                <div style="margin-bottom:12px;">
                    ${['A', 'B', 'C', 'D'].map(opt => {
                        const txt = q.options?.[opt] || '';
                        if (!txt) return '';
                        let cls = 'quiz-option';
                        if (_state.srsChecked) {
                            const isTrue = Array.isArray(q.correctAnswers) && q.correctAnswers.includes(opt);
                            if (isTrue) cls += ' correct';
                            else if (_state.srsSelectedOpt === opt) cls += ' wrong';
                        } else if (_state.srsSelectedOpt === opt) {
                            cls += ' selected';
                        }
                        return `<div class="${cls}" onclick="window.McqsSrsHub._selectSrsOption('${opt}')">
                            <span class="q-opt-badge">${opt}</span>
                            <span style="flex:1;">${_san(txt)}</span>
                        </div>`;
                    }).join('')}
                </div>`;
        }

        const nextBox = isCurrCorrect ? Math.min(5, (Number(meta.b) || 1) + 1) : 1;
        const outcomeBanner = _state.srsChecked ? `
            <div style="background:${isCurrCorrect ? 'var(--status-success-bg)' : 'var(--status-danger-bg)'}; border:1.5px solid ${isCurrCorrect ? 'var(--status-success-border)' : 'var(--status-danger-border)'}; border-radius:12px; padding:12px 14px; margin-bottom:12px; font-size:13px; line-height:1.5;">
                ${isCurrCorrect
                    ? `✅ <b>Promoted to ${nextBox === 5 ? 'Mastered 🎉' : `Box ${nextBox} (Next review in ${SRS_INTERVALS_DAYS[nextBox]} days)`}!</b>`
                    : `❌ <b>Reset to Box 1 (Next review in 1 day)</b> so this concept sticks. Review the explanation below:`}
            </div>
            <div class="quiz-explanation" style="display:block; margin-top:0; margin-bottom:14px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
                    <strong style="color:var(--status-warning);">Explanation:</strong>
                    <button type="button" onclick="if(window.McqsVoiceTTS) window.McqsVoiceTTS.toggleElement('srsExpBody', this)" style="background:var(--bg-elevated); border:1px solid var(--border-strong); color:var(--text-primary); border-radius:999px; padding:3px 10px; font-size:11px; font-weight:800; cursor:pointer; font-family:inherit;">🔊 Listen</button>
                </div>
                <div id="srsExpBody">${_san(q.explanation || 'No explanation provided.')}</div>
            </div>
        ` : '';

        mc.innerHTML = `
            <div id="mcqsSrsRoot" class="page-transition">
                <div class="srs-panel" style="max-width:860px; margin:0 auto;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding-bottom:10px; margin-bottom:12px; border-bottom:1px solid var(--border-subtle);">
                        <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                            <button type="button" class="srs-btn" style="padding:5px 10px; font-size:11.5px;" onclick="window.McqsSrsHub.mountRoute()">❮ Exit</button>
                            <span style="background:var(--accent-primary); color:var(--accent-on-primary); font-weight:900; font-size:11.5px; padding:3px 9px; border-radius:7px;">Card ${_state.srsIdx + 1}/${total}</span>
                            <span style="background:var(--bg-elevated); border:1px solid var(--border-subtle); font-size:11px; font-weight:800; padding:3px 8px; border-radius:7px;">Box ${meta.b || 1} (${SRS_INTERVALS_DAYS[meta.b] || 1}d)</span>
                            ${(meta.l || 0) >= 3 ? '<span style="background:var(--status-danger-bg); color:var(--status-danger); font-size:10.5px; font-weight:900; padding:3px 8px; border-radius:999px;">🔥 Leech</span>' : ''}
                        </div>
                        <div style="display:flex; align-items:center; gap:7px;">
                            <button type="button" class="srs-btn" style="padding:4px 10px; font-size:11px;" onclick="window.McqsSrsHub._speakSrsCurrent(this)">🔊 Listen Q</button>
                            <span style="font-size:11.5px; color:var(--text-secondary); font-weight:700;">${_esc(topicLbl)}</span>
                        </div>
                    </div>

                    ${trustBadges}
                    <div class="quiz-question-text">${_san(q.question)}</div>
                    ${q.imageUrl ? `<img src="${_esc(q.imageUrl)}" class="quiz-image" onclick="if(typeof openStudentDiagramLightbox==='function') openStudentDiagramLightbox(this.src, 'Question Image')">` : ''}
                    ${inputAreaHtml}
                    ${outcomeBanner}

                    <div style="display:flex; gap:10px; justify-content:flex-end; flex-wrap:wrap;">
                        ${!_state.srsChecked
                            ? `<button type="button" class="srs-btn srs-btn-primary" style="width:100%; padding:12px;" ${_state.srsSelectedOpt === null || _state.srsSelectedOpt === '' ? 'disabled' : ''} onclick="window.McqsSrsHub._checkCurrentSrsAnswer()">✔ Check Answer &amp; Schedule</button>`
                            : `<button type="button" class="srs-btn srs-btn-gold" style="width:100%; padding:12px;" onclick="window.McqsSrsHub._nextSrsCard()">${_state.srsIdx === total - 1 ? '🏁 Finish Revision Session' : 'Next Due Question &rarr;'}</button>`}
                    </div>
                </div>
            </div>
        `;
        _renderMath(document.getElementById('mcqsSrsRoot'));
        _syncChromeVisibility();
    }

    async function _checkCurrentSrsAnswer() {
        const q = _state.srsCards[_state.srsIdx];
        if (!q || _state.srsSelectedOpt === null || _state.srsSelectedOpt === '') return;

        const isCorrect = typeof window.evaluateMcqsQuestionAnswer === 'function'
            ? window.evaluateMcqsQuestionAnswer(q, _state.srsSelectedOpt)
            : (Array.isArray(q.correctAnswers) && q.correctAnswers.includes(_state.srsSelectedOpt));

        const now = Date.now();
        const prev = _state.srsQueueMap[q.id] || { b: 1, n: now, l: 1, p: q.path || '', s: now };
        const nextBox = isCorrect ? Math.min(5, (Number(prev.b) || 1) + 1) : 1;
        const intervalDays = SRS_INTERVALS_DAYS[nextBox] || 365;

        _state.srsQueueMap[q.id] = {
            b: nextBox,
            n: nextBox === 5 ? (now + 3650 * DAY_MS) : (now + intervalDays * DAY_MS),
            l: isCorrect ? (Number(prev.l) || 0) : ((Number(prev.l) || 0) + 1),
            p: q.path || prev.p || '',
            s: now
        };

        _state.srsSessionStats.reviewed++;
        if (isCorrect) {
            _state.srsSessionStats.promoted++;
            if (nextBox === 5) _state.srsSessionStats.mastered++;
        } else {
            _state.srsSessionStats.reset++;
        }

        _state.srsChecked = true;
        _renderActiveSrsCard();

        await _saveSrsQueue(_state.srsQueueMap);
        if (typeof window.recordDailyStreakProgress === 'function') {
            window.recordDailyStreakProgress([q.id], false);
        }
    }

    function _renderSrsCompleteScreen() {
        _state.phase = 'srs-done';
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const st = _state.srsSessionStats;
        mc.innerHTML = `
            <div id="mcqsSrsRoot" class="page-transition">
                <div class="srs-panel" style="max-width:560px; margin:16px auto; text-align:center; padding:32px 20px;">
                    <div style="font-size:48px; margin-bottom:8px;">🧠 ✨</div>
                    <h2 style="margin:0 0 6px 0; font-size:22px; font-weight:900;">SRS Session Completed!</h2>
                    <p style="color:var(--text-secondary); font-size:13px; margin:0 0 18px 0;">Your memory intervals have been updated and synced.</p>
                    <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin-bottom:20px;">
                        <div class="srs-box-tile"><div class="srs-box-count" style="color:var(--status-info);">${st.reviewed}</div><div class="srs-box-lbl">Reviewed</div></div>
                        <div class="srs-box-tile"><div class="srs-box-count" style="color:var(--status-success);">${st.promoted}</div><div class="srs-box-lbl">Promoted</div></div>
                        <div class="srs-box-tile"><div class="srs-box-count" style="color:var(--status-danger);">${st.reset}</div><div class="srs-box-lbl">Reset (1d)</div></div>
                    </div>
                    <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
                        <button type="button" class="srs-btn srs-btn-primary" onclick="window.McqsSrsHub.mountRoute()">🧠 Back to Revision Hub</button>
                        <button type="button" class="srs-btn" onclick="goHome()">🏠 Home</button>
                    </div>
                </div>
            </div>
        `;
        _syncChromeVisibility();
    }

    // ==========================================
    // 6. 3D NCERT & FORMULA FLASHCARDS STUDIO
    // ==========================================
    async function _renderFlashcardsSetupTab() {
        const mount = document.getElementById('srsHubBodyMount');
        if (!mount) return;

        const exams = _getActiveExams();
        if (!exams.length) {
            mount.innerHTML = `<div class="srs-panel" style="text-align:center;">No exam categories found yet.</div>`;
            return;
        }
        if (!_state.fcExamKey || !exams.some(e => e.examKey === _state.fcExamKey)) {
            _state.fcExamKey = exams[0].examKey;
        }

        const customCards = await _loadCustomFlashcardsPool(false);
        const examCustomCards = customCards.filter(c => String(c.path || '').startsWith(_state.fcExamKey));
        const catalog = typeof buildCwCatalogForExam === 'function' ? buildCwCatalogForExam(_state.fcExamKey, true) : [];

        if (_state.fcSubjectPath && !catalog.some(s => s.fullPath === _state.fcSubjectPath)) {
            _state.fcSubjectPath = '';
            _state.fcChapterPath = '';
        }
        const selectedSubjObj = catalog.find(s => s.fullPath === _state.fcSubjectPath) || null;
        const chaptersList = (selectedSubjObj && Array.isArray(selectedSubjObj.chapters)) ? selectedSubjObj.chapters : [];
        if (_state.fcChapterPath && !chaptersList.some(c => c.fullPath === _state.fcChapterPath)) {
            _state.fcChapterPath = '';
        }

        const examPills = exams.map(ex => {
            const escK = ex.examKey.replace(/'/g, "\\'");
            return `<button type="button" class="srs-select-pill ${_state.fcExamKey === ex.examKey ? 'active' : ''}" onclick="window.McqsSrsHub._setFcExam('${escK}')">${_esc(ex.displayName)}</button>`;
        }).join('');

        const subjPills = [
            `<button type="button" class="srs-select-pill ${!_state.fcSubjectPath ? 'active' : ''}" onclick="window.McqsSrsHub._setFcSubject('')">All Subjects</button>`,
            ...catalog.map(s => {
                const escS = s.fullPath.replace(/'/g, "\\'");
                return `<button type="button" class="srs-select-pill ${_state.fcSubjectPath === s.fullPath ? 'active' : ''}" onclick="window.McqsSrsHub._setFcSubject('${escS}')">${_esc(s.label)}</button>`;
            })
        ].join('');

        const chapterSelectorHtml = chaptersList.length > 0 ? `
            <div style="margin-bottom:14px;">
                <div style="font-size:11px; font-weight:800; color:var(--text-secondary); text-transform:uppercase; margin-bottom:6px;">3. Specific Chapter (Optional)</div>
                <select class="input-field" style="margin:0; max-width:460px; font-size:13px; padding:10px 12px;" onchange="window.McqsSrsHub._setFcChapter(this.value)">
                    <option value="">All Chapters in ${_esc(selectedSubjObj.label)} (${chaptersList.length})</option>
                    ${chaptersList.map(ch => `<option value="${_esc(ch.fullPath)}" ${_state.fcChapterPath === ch.fullPath ? 'selected' : ''}>${_esc(ch.label)}</option>`).join('')}
                </select>
            </div>
        ` : '';

        mount.innerHTML = `
            <div class="srs-panel">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                    <div>
                        <h2 style="margin:0; font-size:18px; font-weight:900;">🃏 5-Minute Active Recall Flashcards</h2>
                        <div style="font-size:12px; color:var(--text-secondary); margin-top:2px;">Test pure memory without options — formulas, reactions &amp; 1-line NCERT facts.</div>
                    </div>
                    <span style="background:var(--status-purple-bg); color:var(--status-purple); border:1px solid var(--status-purple-border); padding:4px 10px; border-radius:999px; font-size:11px; font-weight:900;">
                        ${examCustomCards.length} Custom Card${examCustomCards.length === 1 ? '' : 's'} + Smart Auto-Deck
                    </span>
                </div>

                <div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-left:3px solid var(--status-purple); border-radius:10px; padding:9px 12px; margin-bottom:14px; font-size:12px; color:var(--text-secondary); line-height:1.45;">
                    💡 <b>How it works:</b> Think of the answer in your head → <b>Tap card (or Spacebar)</b> to flip → Tap <b>Again</b> if you forgot (auto-schedules into 1-day SRS) or <b>Easy</b> if mastered.
                </div>

                <div style="margin-bottom:12px;">
                    <div style="font-size:11px; font-weight:800; color:var(--text-secondary); text-transform:uppercase;">1. Select Exam</div>
                    <div class="srs-pill-row">${examPills}</div>
                </div>

                <div style="margin-bottom:14px;">
                    <div style="font-size:11px; font-weight:800; color:var(--text-secondary); text-transform:uppercase;">2. Select Subject</div>
                    <div class="srs-pill-row">${subjPills}</div>
                </div>

                ${chapterSelectorHtml}

                <div style="margin-bottom:16px;">
                    <div style="font-size:11px; font-weight:800; color:var(--text-secondary); text-transform:uppercase; margin-bottom:6px;">${chaptersList.length > 0 ? '4.' : '3.'} Deck Source</div>
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; max-width:460px;">
                        <button type="button" class="srs-select-pill ${_state.fcSourceMode === 'auto' ? 'active' : ''}" onclick="window.McqsSrsHub._setFcMode('auto')">⚡ Smart Mix (Custom + Crisp Facts)</button>
                        <button type="button" class="srs-select-pill ${_state.fcSourceMode === 'custom' ? 'active' : ''}" onclick="window.McqsSrsHub._setFcMode('custom')">🃏 Custom Cards Only (${examCustomCards.length})</button>
                    </div>
                </div>

                <button type="button" class="srs-btn srs-btn-purple" style="width:100%; padding:13px 18px; font-size:14px;" onclick="window.McqsSrsHub.startFlashcardDeck()">
                    🃏 Launch 3D Flashcard Deck &rarr;
                </button>
            </div>
        `;
    }

    async function startFlashcardDeck() {
        const mc = document.getElementById('dynamic-content');
        if (mc) {
            mc.innerHTML = `<div id="mcqsSrsRoot"><div class="srs-panel" style="text-align:center; padding:40px;"><h3>🃏 Building Your 3D Revision Deck...</h3></div></div>`;
        }

        const targetPrefix = _state.fcChapterPath || _state.fcSubjectPath || _state.fcExamKey;
        const deck = [];

        const customPool = await _loadCustomFlashcardsPool(false);
        customPool.forEach(c => {
            const p = String(c.path || '').trim();
            if (p === targetPrefix || p.startsWith(targetPrefix + ' > ') || (!targetPrefix)) {
                deck.push({
                    id: c.id,
                    sourceQuestionId: null,
                    isCustom: true,
                    path: p,
                    pyqTag: c.pyqTag || '',
                    ncertRef: c.ncertRef || '',
                    frontHtml: _san(c.front || ''),
                    imageUrl: c.imageUrl || null,
                    backHtml: `<div style="font-size:15px; line-height:1.65; color:var(--text-primary);">${_san(c.back || '')}</div>`
                });
            }
        });

        if (_state.fcSourceMode === 'auto' && deck.length < 20) {
            let mcqPool = [];
            if (typeof window.getFastExamPoolForTools === 'function') {
                mcqPool = await window.getFastExamPoolForTools(_state.fcExamKey, 300);
            }
            const filtered = mcqPool.filter(q => {
                const p = String(q.path || '').trim();
                const inScope = (p === targetPrefix || p.startsWith(targetPrefix + ' > '));
                return inScope && _isGoodAutoFlashcard(q);
            });
            const shuffled = [...filtered].sort((a, b) => {
                const scoreA = (a.pyqTag ? 2 : 0) + (a.ncertRef ? 2 : 0) + (a.explanation ? 1 : 0);
                const scoreB = (b.pyqTag ? 2 : 0) + (b.ncertRef ? 2 : 0) + (b.explanation ? 1 : 0);
                return (scoreB - scoreA) || (Math.random() - 0.5);
            });
            shuffled.slice(0, 20 - deck.length).forEach(q => deck.push(_convertMcqToFlashcard(q)));
        }

        if (!deck.length) {
            if (typeof showNotification === 'function') {
                showNotification(_state.fcSourceMode === 'custom'
                    ? '⚠️ No custom flashcards uploaded for this selection yet.'
                    : '⚠️ No standalone 1-line fact cards found in this chapter yet. Try All Chapters or add Custom Formula Cards!');
            }
            _renderHub();
            return;
        }

        _state.phase = 'flashcard-study';
        _state.fcDeck = deck.slice(0, 25);
        _state.fcIdx = 0;
        _state.fcFlipped = false;
        _state.fcRatedStats = { again: 0, good: 0, easy: 0 };
        _renderActiveFlashcard();
    }

    function _renderActiveFlashcard() {
        const mc = document.getElementById('dynamic-content');
        const card = _state.fcDeck[_state.fcIdx];
        if (!mc || !card) { _renderFlashcardCompleteScreen(); return; }

        const total = _state.fcDeck.length;
        const topicLbl = String(card.path || _state.fcExamKey).split(' > ').map(s => s.replace(/^\d+\.\s*/, '')).slice(-2).join(' › ');
        const trustBadges = typeof window.renderMcqsTrustBadgesHtml === 'function' ? window.renderMcqsTrustBadgesHtml(card) : '';

        mc.innerHTML = `
            <div id="mcqsSrsRoot" class="page-transition">
                <div style="max-width:720px; margin:0 auto 12px auto; display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                    <div style="display:flex; align-items:center; gap:8px;">
                        <button type="button" class="srs-btn" style="padding:6px 11px; font-size:12px;" onclick="window.McqsSrsHub.mountRoute()">❮ Exit Deck</button>
                        <span style="background:var(--accent-primary); color:var(--accent-on-primary); font-weight:900; font-size:12px; padding:4px 10px; border-radius:8px;">Card ${_state.fcIdx + 1} / ${total}</span>
                        <span style="font-size:11px; font-weight:800; color:var(--status-purple);">${card.isCustom ? '🃏 Formula Card' : '⚡ NCERT Auto-Card'}</span>
                    </div>
                    <span style="font-size:11.5px; color:var(--text-secondary); font-weight:700;">${_esc(topicLbl)}</span>
                </div>

                <div class="srs-fc-stage">
                    <div id="srsActiveFlipCard" class="srs-fc-card ${_state.fcFlipped ? 'is-flipped' : ''}" onclick="window.McqsSrsHub._flipFlashcard()">
                        <div class="srs-fc-face face-front">
                            <div>
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
                                    <span style="font-size:10.5px; font-weight:900; color:var(--accent-primary); text-transform:uppercase;">QUESTION / FORMULA PROMPT</span>
                                    <div style="display:flex; align-items:center; gap:6px;">
                                        <button type="button" onclick="event.stopPropagation(); if(window.McqsVoiceTTS) window.McqsVoiceTTS.toggleElement('fcFrontSpeechBody', this)" style="background:var(--bg-elevated); border:1px solid var(--border-strong); color:var(--text-primary); border-radius:999px; padding:3px 10px; font-size:11px; font-weight:800; cursor:pointer; font-family:inherit;">🔊 Read</button>
                                        <button type="button" class="mcqs-tts-rate-btn" onclick="event.stopPropagation(); if(window.McqsVoiceTTS) window.McqsVoiceTTS.cycleRate(this)" style="background:var(--bg-elevated); border:1px solid var(--border-strong); color:var(--text-secondary); border-radius:999px; padding:3px 7px; font-size:10.5px; font-weight:800; cursor:pointer; font-family:inherit;">${window.McqsVoiceTTS ? window.McqsVoiceTTS.getRate() : 1}×</button>
                                    </div>
                                </div>
                                ${trustBadges}
                                <div id="fcFrontSpeechBody" style="font-size:16px; font-weight:700; line-height:1.65; color:var(--text-primary);">${card.frontHtml}</div>
                                ${card.imageUrl ? `<img src="${_esc(card.imageUrl)}" style="max-height:170px; max-width:100%; border-radius:8px; margin:12px auto 0 auto; display:block;">` : ''}
                            </div>
                            <div style="text-align:center; padding-top:14px; border-top:1px solid var(--border-subtle); font-size:12px; font-weight:800; color:var(--accent-primary);">
                                👆 Tap card or press Spacebar to reveal answer
                            </div>
                        </div>

                        <div class="srs-fc-face face-back">
                            <div>
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
                                    <span style="font-size:10.5px; font-weight:900; color:var(--status-success); text-transform:uppercase;">ANSWER &amp; HIGH-YIELD CONCEPT</span>
                                    <div style="display:flex; align-items:center; gap:6px;">
                                        <button type="button" onclick="event.stopPropagation(); if(window.McqsVoiceTTS) window.McqsVoiceTTS.toggleElement('fcBackSpeechBody', this)" style="background:var(--bg-elevated); border:1px solid var(--border-strong); color:var(--text-primary); border-radius:999px; padding:3px 10px; font-size:11px; font-weight:800; cursor:pointer; font-family:inherit;">🔊 Read</button>
                                        <button type="button" class="mcqs-tts-rate-btn" onclick="event.stopPropagation(); if(window.McqsVoiceTTS) window.McqsVoiceTTS.cycleRate(this)" style="background:var(--bg-elevated); border:1px solid var(--border-strong); color:var(--text-secondary); border-radius:999px; padding:3px 7px; font-size:10.5px; font-weight:800; cursor:pointer; font-family:inherit;">${window.McqsVoiceTTS ? window.McqsVoiceTTS.getRate() : 1}×</button>
                                    </div>
                                </div>
                                <div id="fcBackSpeechBody">${card.backHtml}</div>
                            </div>
                            <div style="text-align:center; padding-top:12px; font-size:11.5px; color:var(--text-secondary); font-weight:700;">
                                Rate your recall below (or press 1 / 2 / 3)
                            </div>
                        </div>
                    </div>
                </div>

                ${_state.fcFlipped ? `
                    <div class="srs-rate-grid">
                        <button type="button" class="srs-rate-btn r-again" onclick="window.McqsSrsHub._rateFlashcard('again')">
                            <span>🔁 Again</span><small style="font-size:10px; opacity:0.85;">Add to 1d SRS</small>
                        </button>
                        <button type="button" class="srs-rate-btn r-good" onclick="window.McqsSrsHub._rateFlashcard('good')">
                            <span>👍 Good</span><small style="font-size:10px; opacity:0.85;">Next card</small>
                        </button>
                        <button type="button" class="srs-rate-btn r-easy" onclick="window.McqsSrsHub._rateFlashcard('easy')">
                            <span>⚡ Easy</span><small style="font-size:10px; opacity:0.85;">Mastered</small>
                        </button>
                    </div>
                ` : `
                    <div style="max-width:720px; margin:0 auto;">
                        <button type="button" class="srs-btn srs-btn-gold" style="width:100%; padding:12px;" onclick="window.McqsSrsHub._flipFlashcard()">👁 Reveal Answer</button>
                    </div>
                `}
            </div>
        `;
        _renderMath(document.getElementById('mcqsSrsRoot'));
        _syncChromeVisibility();
    }

    async function _rateFlashcard(rating) {
        const card = _state.fcDeck[_state.fcIdx];
        if (!card) return;
        _state.fcRatedStats[rating] = (_state.fcRatedStats[rating] || 0) + 1;

        // If student hits "Again" on an Auto-Card backed by an MCQ, queue it directly into SRS Box 1!
        if (rating === 'again' && card.sourceQuestionId && typeof window.recordMcqsSrsOutcome === 'function') {
            window.recordMcqsSrsOutcome(card.sourceQuestionId, false, card.path);
        } else if (rating === 'easy' && card.sourceQuestionId && typeof window.recordMcqsSrsOutcome === 'function') {
            window.recordMcqsSrsOutcome(card.sourceQuestionId, true, card.path);
        }

        _state.fcIdx++;
        _state.fcFlipped = false;
        _renderActiveFlashcard();
    }

    function _renderFlashcardCompleteScreen() {
        _state.phase = 'hub';
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const r = _state.fcRatedStats;
        mc.innerHTML = `
            <div id="mcqsSrsRoot" class="page-transition">
                <div class="srs-panel" style="max-width:540px; margin:16px auto; text-align:center; padding:32px 20px;">
                    <div style="font-size:46px; margin-bottom:8px;">🃏 🎉</div>
                    <h2 style="margin:0 0 6px 0; font-size:21px; font-weight:900;">Flashcard Deck Complete!</h2>
                    <p style="color:var(--text-secondary); font-size:13px; margin:0 0 18px 0;">Any card marked <b>Again</b> was automatically scheduled into your 1-day SRS review queue.</p>
                    <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin-bottom:20px;">
                        <div class="srs-box-tile"><div class="srs-box-count" style="color:var(--status-danger);">${r.again}</div><div class="srs-box-lbl">Again (1d)</div></div>
                        <div class="srs-box-tile"><div class="srs-box-count" style="color:var(--status-info);">${r.good}</div><div class="srs-box-lbl">Good</div></div>
                        <div class="srs-box-tile"><div class="srs-box-count" style="color:var(--status-success);">${r.easy}</div><div class="srs-box-lbl">Easy</div></div>
                    </div>
                    <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
                        <button type="button" class="srs-btn srs-btn-purple" onclick="window.McqsSrsHub.startFlashcardDeck()">🔄 Run Fresh Deck</button>
                        <button type="button" class="srs-btn" onclick="window.McqsSrsHub.mountRoute()">🧠 Revision Hub</button>
                    </div>
                </div>
            </div>
        `;
        _syncChromeVisibility();
    }

    // ==========================================
    // PUBLIC API
    // ==========================================
    window.McqsSrsHub = {
        __version: '4.2.0',
        mountRoute: (tabOverride) => {
            if (tabOverride === 'srs' || tabOverride === 'flashcards') _state.activeTab = tabOverride;
            _renderHub();
        },
        switchTab: (tab) => {
            _state.activeTab = tab;
            _renderHub();
        },
        isActiveStudySession: () => _state.phase === 'srs-session' || _state.phase === 'flashcard-study',
        startSrsReview,
        startFlashcardDeck,
        _selectSrsOption: (opt) => {
            if (_state.srsChecked) return;
            _state.srsSelectedOpt = opt;
            _renderActiveSrsCard();
        },
        _setSrsNumeric: (val) => {
            if (_state.srsChecked) return;
            _state.srsSelectedOpt = String(val || '').trim();
            const btn = document.querySelector('#mcqsSrsRoot .srs-btn-primary');
            if (btn) btn.disabled = !_state.srsSelectedOpt;
        },
        _checkCurrentSrsAnswer,
        _nextSrsCard: () => {
            if (window.McqsVoiceTTS) window.McqsVoiceTTS.stop();
            _state.srsIdx++;
            _state.srsSelectedOpt = null;
            _state.srsChecked = false;
            _renderActiveSrsCard();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        },
        _setFcExam: (examKey) => { _state.fcExamKey = examKey; _state.fcSubjectPath = ''; _state.fcChapterPath = ''; _renderFlashcardsSetupTab(); },
        _setFcSubject: (subjPath) => { _state.fcSubjectPath = subjPath; _state.fcChapterPath = ''; _renderFlashcardsSetupTab(); },
        _setFcChapter: (chapPath) => { _state.fcChapterPath = chapPath; _renderFlashcardsSetupTab(); },
        _setFcMode: (mode) => { _state.fcSourceMode = mode; _renderFlashcardsSetupTab(); },
        _flipFlashcard: () => {
            if (window.McqsVoiceTTS) window.McqsVoiceTTS.stop();
            _state.fcFlipped = !_state.fcFlipped;
            _renderActiveFlashcard();
        },
        _rateFlashcard: (r) => {
            if (window.McqsVoiceTTS) window.McqsVoiceTTS.stop();
            return _rateFlashcard(r);
        },
        _speakSrsCurrent: (btnEl) => {
            const q = _state.srsCards[_state.srsIdx];
            if (!q || !window.McqsVoiceTTS) return;
            window.McqsVoiceTTS.speakQuestion(q, {
                includeOptions: true,
                includeAnswer: Boolean(_state.srsChecked),
                includeExplanation: Boolean(_state.srsChecked),
                btnEl
            });
        }
    };
})();