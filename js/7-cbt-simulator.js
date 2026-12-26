// ==========================================
// 7. DEDICATED NTA CBT ARENA, SMART PAPER GENERATOR, ZERO-REPEAT MASTERY & AIR LEADERBOARD
//    Phase 4 — Milestone 4.1 (v4.1.3 — 2-Test + 200-Q Leaderboard Gate & Compact Mobile UI)
// ==========================================
(function initMcqsCbtSimulatorV3() {
    if (window.McqsCbtSimulator && window.McqsCbtSimulator.__version === '4.1.3') return;

    const LB_MIN_TESTS = 2;
    const LB_MIN_QUESTIONS = 200;

    const CBT_MATH_DELIMS = [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\(', right: '\\)', display: false },
        { left: '\\[', right: '\\]', display: true }
    ];

    const OFFICIAL_BLUEPRINTS = {
        neet: {
            id: 'neet_official',
            examType: 'neet',
            label: 'NEET-UG Official NTA Pattern',
            totalQuestions: 180,
            durationMin: 180,
            posMark: 4,
            negMark: 1,
            negOnNumerical: true,
            maxMarks: 720,
            diffSummary: '39% Easy • 40% Med • 21% Hard',
            sections: [
                { name: 'Physics', quota: 45, numericalQuota: 0, diffRatio: { easy: 0.28, medium: 0.42, hard: 0.30 }, match: /physics/i, color: '#38bdf8' },
                { name: 'Chemistry', quota: 45, numericalQuota: 0, diffRatio: { easy: 0.38, medium: 0.42, hard: 0.20 }, match: /chemistry/i, color: '#a855f7' },
                { name: 'Botany', quota: 45, numericalQuota: 0, diffRatio: { easy: 0.44, medium: 0.38, hard: 0.18 }, match: /botany|plant/i, color: '#10b981' },
                { name: 'Zoology', quota: 45, numericalQuota: 0, diffRatio: { easy: 0.45, medium: 0.40, hard: 0.15 }, match: /zoology|animal|human/i, color: '#f59e0b' }
            ]
        },
        jee: {
            id: 'jee_official',
            examType: 'jee',
            label: 'JEE Main Paper 1 Official NTA Pattern',
            totalQuestions: 75,
            durationMin: 180,
            posMark: 4,
            negMark: 1,
            negOnNumerical: true,
            maxMarks: 300,
            diffSummary: '32% Easy • 43% Med • 25% Hard',
            sections: [
                { name: 'Physics', quota: 25, numericalQuota: 5, diffRatio: { easy: 0.32, medium: 0.44, hard: 0.24 }, match: /physics/i, color: '#38bdf8' },
                { name: 'Chemistry', quota: 25, numericalQuota: 5, diffRatio: { easy: 0.44, medium: 0.40, hard: 0.16 }, match: /chemistry/i, color: '#10b981' },
                { name: 'Mathematics', quota: 25, numericalQuota: 5, diffRatio: { easy: 0.20, medium: 0.44, hard: 0.36 }, match: /\bmath|mathematics|maths\b/i, color: '#f59e0b' }
            ]
        }
    };

    const _state = {
        phase: 'hub',
        hubTab: 'tests',
        leaderboardExam: '',
        historyCache: {},
        config: null,
        assemblyMeta: null,
        questions: [],
        sections: [],
        activeSectionIdx: 0,
        currentIndex: 0,
        responses: {},
        statuses: {},
        timeSpent: {},
        qEnteredAt: 0,
        remainingSeconds: 0,
        totalDurationSeconds: 0,
        timerInterval: null,
        lastPersistAt: 0,
        tabSwitches: 0,
        fontSizePx: 15,
        reviewFilter: 'all',
        lastResult: null,
        paletteDrawerOpen: false
    };

    if (!window._mcqsCbtVisibilityBound) {
        window._mcqsCbtVisibilityBound = true;
        document.addEventListener('visibilitychange', () => {
            if (document.hidden && _state.phase === 'exam') {
                _state.tabSwitches++;
                _persistSession(true);
            }
        });
    }

    function _esc(str) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(str);
        return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _san(html) {
        if (typeof window.sanitizeHtml === 'function') return window.sanitizeHtml(html);
        return String(html ?? '');
    }

    function _renderMath(rootEl) {
        if (!rootEl || typeof renderMathInElement !== 'function') return;
        try { renderMathInElement(rootEl, { delimiters: CBT_MATH_DELIMS, throwOnError: false }); } catch (e) {}
    }

    function _getActiveUser() {
        return (typeof auth !== 'undefined' && auth.currentUser) || (typeof currentUser !== 'undefined' && currentUser) || window.currentUser || null;
    }

    function _getUid() {
        const u = _getActiveUser();
        return u ? u.uid : null;
    }

    function _getSessionStorageKey() {
        return `mcqsprep_cbt_session_v2_${_getUid() || 'guest'}`;
    }

    function _getHistoryStorageKey() {
        return `mcqsprep_cbt_history_v1_${_getUid() || 'guest'}`;
    }

    function _isExcludedExam(examKey, displayName) {
        const raw = `${examKey || ''} ${displayName || ''}`.toLowerCase();
        if (examKey === 'Daily Quiz Challenge') return true;
        if (/\bboards?\b|class\s*(?:9|10|11|12)|cbse|icse|seba|ahsec|state\s*board/i.test(raw)) return true;
        if (/\bgeneral\s*knowledge\b|\bgeneral\s*studies\b|\bgeneral\s*awareness\b|\bgk\b/i.test(raw)) return true;
        return false;
    }

    function _getEligibleCbtExams() {
        const deletedSet = new Set((typeof topicOverrides !== 'undefined' && topicOverrides?.deletedPaths) || []);
        const keys = new Set(Object.keys(typeof appData !== 'undefined' ? appData : {}));
        if (typeof customTopicTypes !== 'undefined') {
            Object.keys(customTopicTypes).forEach(k => {
                if (deletedSet.has(k)) return;
                const root = k.split(' > ')[0];
                if (root && !deletedSet.has(root)) keys.add(root);
            });
        }

        const list = [];
        Array.from(keys).forEach(examKey => {
            if (!examKey || deletedSet.has(examKey)) return;
            const displayName = typeof getTopicDisplayName === 'function'
                ? getTopicDisplayName([examKey], examKey)
                : String(examKey).replace(/^\d+\.\s*/, '').trim();
            if (_isExcludedExam(examKey, displayName)) return;
            list.push({ examKey, displayName });
        });

        list.sort((a, b) => {
            const rank = (s) => /neet/i.test(s) ? 0 : (/jee/i.test(s) ? 1 : 2);
            const diff = rank(a.displayName) - rank(b.displayName);
            return diff !== 0 ? diff : a.displayName.localeCompare(b.displayName);
        });
        return list;
    }

    function _getBlueprintForExam(examKey, displayName) {
        const check = `${examKey || ''} ${displayName || ''}`.toLowerCase();
        if (check.includes('neet')) return OFFICIAL_BLUEPRINTS.neet;
        if (check.includes('jee')) return OFFICIAL_BLUEPRINTS.jee;
        return {
            id: 'competitive_official',
            examType: 'competitive',
            label: `${displayName || examKey} Official CBT Pattern`,
            totalQuestions: 100,
            durationMin: 120,
            posMark: 4,
            negMark: 1,
            negOnNumerical: true,
            maxMarks: 400,
            diffSummary: '35% Easy • 45% Med • 20% Hard',
            sections: []
        };
    }

    function _isNumericalQuestion(q) {
        return Boolean(q && q.questionType === 'numerical');
    }

    function _evaluateAnswer(q, uAns) {
        if (typeof window.evaluateMcqsQuestionAnswer === 'function') {
            return window.evaluateMcqsQuestionAnswer(q, uAns);
        }
        if (!q || uAns === undefined || uAns === null || String(uAns).trim() === '') return false;
        if (_isNumericalQuestion(q)) {
            const uNum = Number(String(uAns).trim());
            const cNum = Number(String(q.numericalAnswer ?? '').trim());
            if (!Number.isFinite(uNum) || !Number.isFinite(cNum)) return false;
            const tol = Number.isFinite(Number(q.numericalTolerance)) ? Math.abs(Number(q.numericalTolerance)) : 0;
            return Math.abs(uNum - cNum) <= (tol + 1e-6);
        }
        const correctArr = Array.isArray(q.correctAnswers) ? q.correctAnswers : [q.correctAnswer || 'A'];
        const userArr = Array.isArray(uAns) ? uAns : [String(uAns).trim().toUpperCase()];
        if (!userArr.length) return false;
        return userArr.every(a => correctArr.includes(a)) && correctArr.every(a => userArr.includes(a));
    }

    function _questionSignature(q) {
        const stem = String(q.rawQuestionText || q.question || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
        const optA = _isNumericalQuestion(q)
            ? `num::${q.numericalAnswer}`
            : String(q.options?.A || '').replace(/\s+/g, ' ').trim().toLowerCase();
        return stem ? `${stem}||${optA}` : String(q.id || Math.random());
    }

    function _detectDifficulty(q) {
        const parts = String(q?.path || '').split(' > ').map(s => s.trim()).filter(Boolean);
        const leaf = (parts[parts.length - 1] || '').replace(/^\d+\.\s*/, '').trim().toLowerCase();
        const cand = ['easy', 'medium', 'hard'].includes(leaf)
            ? leaf
            : String(q?.sourceDifficulty || q?.level || 'mixed').trim().toLowerCase();
        if (cand === 'easy' || cand === 'medium' || cand === 'hard') return cand;
        return 'mixed';
    }

    function _extractRawSubject(q) {
        if (q && q.section && String(q.section).trim()) return String(q.section).replace(/^\d+\.\s*/, '').trim();
        const parts = String(q?.path || '').split(' > ').map(s => s.trim()).filter(Boolean);
        const wrappers = new Set(['mcqs practice', 'mcq practice', 'mock test', 'mock tests', 'practice paper', 'pyqs', 'pyq', 'question bank', 'test series', 'all india test series']);
        const diffs = new Set(['easy', 'medium', 'hard', 'mixed']);
        for (let i = 1; i < parts.length; i++) {
            const c = parts[i].replace(/^\d+\.\s*/, '').trim();
            const l = c.toLowerCase();
            if (!wrappers.has(l) && !diffs.has(l)) return c;
        }
        return 'General';
    }

    function _shuffle(arr) {
        const a = [...arr];
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    function _formatClock(totalSec) {
        const s = Math.max(0, Math.floor(totalSec));
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        const sec = s % 60;
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    }

    function _formatDuration(totalSec) {
        const s = Math.max(0, Math.floor(totalSec));
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        const sec = s % 60;
        return h > 0 ? `${h}h ${m}m ${sec}s` : `${m}m ${sec}s`;
    }

    function _formatIndian(n) {
        return Math.max(1, Math.round(n)).toLocaleString('en-IN');
    }

    // ==========================================
    // PER-USER ZERO-REPEAT CBT MASTERY HISTORY
    // ==========================================
    function _readLocalHistoryMap() {
        try { return JSON.parse(localStorage.getItem(_getHistoryStorageKey()) || '{}'); } catch (e) { return {}; }
    }

    function _writeLocalHistoryMap(map) {
        try { localStorage.setItem(_getHistoryStorageKey(), JSON.stringify(map)); } catch (e) {}
    }

    async function _loadCbtHistory(examKey, forceCloud = false) {
        const uid = _getUid();
        if (!uid) return { correctIds: [], wrongIds: [], skippedIds: [], attempts: [] };
        if (!forceCloud && _state.historyCache[examKey]) return _state.historyCache[examKey];

        const localAll = _readLocalHistoryMap();
        const localRec = localAll[examKey] || { correctIds: [], wrongIds: [], skippedIds: [], attempts: [] };
        let cloudRec = null;

        if (typeof db !== 'undefined') {
            try {
                const snap = await db.collection('users').doc(uid).collection('cbt_history').doc(encodeURIComponent(examKey)).get();
                if (snap.exists && snap.data()) cloudRec = snap.data();
            } catch (e) {}
        }

        const corrSet = new Set([...(localRec.correctIds || []), ...(cloudRec?.correctIds || [])]);
        const wrongSet = new Set([...(localRec.wrongIds || []), ...(cloudRec?.wrongIds || [])]);
        const skipSet = new Set([...(localRec.skippedIds || []), ...(cloudRec?.skippedIds || [])]);

        corrSet.forEach(id => { wrongSet.delete(id); skipSet.delete(id); });
        wrongSet.forEach(id => skipSet.delete(id));

        const attMap = new Map();
        [...(localRec.attempts || []), ...(cloudRec?.attempts || [])].forEach(a => {
            if (a && a.completedAtMs) attMap.set(a.completedAtMs, a);
        });
        const attempts = Array.from(attMap.values())
            .sort((a, b) => (b.completedAtMs || 0) - (a.completedAtMs || 0))
            .slice(0, 25);

        const merged = {
            correctIds: Array.from(corrSet),
            wrongIds: Array.from(wrongSet),
            skippedIds: Array.from(skipSet),
            attempts
        };

        localAll[examKey] = merged;
        _writeLocalHistoryMap(localAll);
        _state.historyCache[examKey] = merged;
        return merged;
    }

    async function _saveCbtHistory(examKey, record) {
        const uid = _getUid();
        if (!uid) return;
        const cleanRec = {
            examKey,
            correctIds: Array.from(new Set(record.correctIds || [])),
            wrongIds: Array.from(new Set(record.wrongIds || [])),
            skippedIds: Array.from(new Set(record.skippedIds || [])),
            attempts: (record.attempts || []).slice(0, 25),
            updatedAt: Date.now()
        };

        const localAll = _readLocalHistoryMap();
        localAll[examKey] = cleanRec;
        _writeLocalHistoryMap(localAll);
        _state.historyCache[examKey] = cleanRec;

        if (typeof db !== 'undefined') {
            try {
                await db.collection('users').doc(uid).collection('cbt_history').doc(encodeURIComponent(examKey)).set({
                    ...cleanRec,
                    serverUpdatedAt: firebase.firestore.FieldValue.serverTimestamp()
                }, { merge: true });
            } catch (e) {}
        }
    }

    async function _resetExamCbtMastery(examKey, displayName) {
        if (!confirm(`Reset your CBT Mastery History for ${displayName}?\n\nPreviously mastered questions will be eligible for future CBT mocks again.`)) {
            return;
        }
        const curr = await _loadCbtHistory(examKey);
        await _saveCbtHistory(examKey, {
            correctIds: [],
            wrongIds: [],
            skippedIds: [],
            attempts: curr.attempts || []
        });
        if (typeof showNotification === 'function') showNotification(`🔄 ${displayName} CBT question pool reset!`);
        _renderHub();
    }

    // ==========================================
    // SMART OFFICIAL NTA PAPER GENERATOR
    // ==========================================
    async function _assembleOfficialCbtPaper(examKey, displayName) {
        const blueprint = _getBlueprintForExam(examKey, displayName);
        const history = await _loadCbtHistory(examKey, true);

        let rawPool = [];
        if (typeof window.getFastExamPoolForTools === 'function') {
            rawPool = await window.getFastExamPoolForTools(examKey, 1500);
        }
        if ((!rawPool || rawPool.length === 0) && typeof db !== 'undefined') {
            const snap = await db.collection('content')
                .where('path', '>=', examKey)
                .where('path', '<=', examKey + '\uf8ff')
                .limit(1200)
                .get();
            snap.forEach(doc => {
                const d = doc.data();
                const isNum = d.questionType === 'numerical' && d.numericalAnswer !== undefined && String(d.numericalAnswer).trim() !== '';
                const hasOpts = Boolean(d.options && d.options.A && d.options.B);
                if ((!d.type || d.type === 'mcq') && !d.fileUrl && (d.question || d.imageUrl) && (hasOpts || isNum)) {
                    rawPool.push({ id: doc.id, ...d });
                }
            });
        }

        const isMixedLeaf = (p) => String(p || '').split(' > ').pop().replace(/^\d+\.\s*/, '').trim().toLowerCase() === 'mixed';
        const sortedPool = [...rawPool].sort((a, b) => Number(isMixedLeaf(a.path)) - Number(isMixedLeaf(b.path)));

        const corrIdSet = new Set(history.correctIds || []);
        const wrongIdSet = new Set(history.wrongIds || []);
        const skipIdSet = new Set(history.skippedIds || []);

        const masteredSigs = new Set();
        const wrongSigs = new Set();
        const skipSigs = new Set();
        sortedPool.forEach(q => {
            const sig = _questionSignature(q);
            if (corrIdSet.has(q.id)) masteredSigs.add(sig);
        });
        sortedPool.forEach(q => {
            const sig = _questionSignature(q);
            if (masteredSigs.has(sig)) return;
            if (wrongIdSet.has(q.id)) wrongSigs.add(sig);
            else if (skipIdSet.has(q.id)) skipSigs.add(sig);
        });

        const seenSig = new Set();
        const uniqueBank = [];
        const eligible = [];

        sortedPool.forEach(q => {
            const sig = _questionSignature(q);
            if (seenSig.has(sig)) return;
            seenSig.add(sig);
            uniqueBank.push(q);

            if (corrIdSet.has(q.id) || masteredSigs.has(sig)) return;

            const priority = (wrongIdSet.has(q.id) || wrongSigs.has(sig))
                ? 'wrong'
                : ((skipIdSet.has(q.id) || skipSigs.has(sig)) ? 'skipped' : 'fresh');

            eligible.push({
                ...q,
                __cbtPriority: priority,
                __cbtDiff: _detectDifficulty(q),
                __cbtRawSubj: _extractRawSubject(q),
                __cbtIsNum: _isNumericalQuestion(q)
            });
        });

        if (uniqueBank.length === 0) return { error: 'EMPTY_BANK', uniqueBankCount: 0, masteredCount: 0 };
        if (eligible.length === 0) return { error: 'ALL_MASTERED', uniqueBankCount: uniqueBank.length, masteredCount: uniqueBank.length };

        let secDefs = blueprint.sections.length > 0 ? blueprint.sections : [];
        if (secDefs.length === 0) {
            const foundSubjs = Array.from(new Set(eligible.map(q => q.__cbtRawSubj))).sort();
            const perSubj = Math.max(1, Math.floor(blueprint.totalQuestions / Math.max(1, foundSubjs.length)));
            secDefs = foundSubjs.map((sName, idx) => ({
                name: sName,
                quota: idx === foundSubjs.length - 1 ? (blueprint.totalQuestions - perSubj * (foundSubjs.length - 1)) : perSubj,
                numericalQuota: 0,
                diffRatio: { easy: 0.35, medium: 0.45, hard: 0.20 },
                match: new RegExp(`^${sName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
                color: '#38bdf8'
            }));
        }

        const sectionBuckets = secDefs.map(def => ({ def, items: [] }));
        const overflowItems = [];
        let bioSplitToggle = 0;

        eligible.forEach(q => {
            const subjStr = `${q.__cbtRawSubj} ${q.path || ''}`;
            let placed = false;
            for (let i = 0; i < sectionBuckets.length; i++) {
                if (sectionBuckets[i].def.match.test(q.__cbtRawSubj)) {
                    sectionBuckets[i].items.push(q);
                    placed = true;
                    break;
                }
            }
            if (!placed && blueprint.examType === 'neet' && /biology|life\s*science/i.test(subjStr)) {
                const botIdx = sectionBuckets.findIndex(b => b.def.name === 'Botany');
                const zooIdx = sectionBuckets.findIndex(b => b.def.name === 'Zoology');
                const targetIdx = (bioSplitToggle++ % 2 === 0) ? botIdx : zooIdx;
                if (targetIdx !== -1) { sectionBuckets[targetIdx].items.push(q); placed = true; }
            }
            if (!placed) {
                for (let i = 0; i < sectionBuckets.length; i++) {
                    if (sectionBuckets[i].def.match.test(subjStr)) { sectionBuckets[i].items.push(q); placed = true; break; }
                }
            }
            if (!placed) overflowItems.push(q);
        });

        function pickSmartQuestionsFromPool(poolItems, targetCount, diffRatio) {
            if (!poolItems.length || targetCount <= 0) return [];
            const maxPick = Math.min(targetCount, poolItems.length);
            const makeDiffQueues = (arr) => ({
                easy: _shuffle(arr.filter(x => x.__cbtDiff === 'easy')),
                medium: _shuffle(arr.filter(x => x.__cbtDiff === 'medium')),
                hard: _shuffle(arr.filter(x => x.__cbtDiff === 'hard')),
                mixed: _shuffle(arr.filter(x => x.__cbtDiff === 'mixed'))
            });
            const wrongQ = makeDiffQueues(poolItems.filter(x => x.__cbtPriority === 'wrong'));
            const skipQ = makeDiffQueues(poolItems.filter(x => x.__cbtPriority === 'skipped'));
            const freshQ = makeDiffQueues(poolItems.filter(x => x.__cbtPriority === 'fresh'));

            const diffOrder = ['easy', 'medium', 'hard'];
            const diffTargets = {
                easy: Math.round(maxPick * (diffRatio.easy || 0.35)),
                medium: Math.round(maxPick * (diffRatio.medium || 0.45)),
                hard: 0
            };
            diffTargets.hard = Math.max(0, maxPick - diffTargets.easy - diffTargets.medium);

            const retryCap = Math.min(poolItems.filter(x => x.__cbtPriority !== 'fresh').length, Math.round(maxPick * 0.35));
            const picked = [];
            const pickedIds = new Set();
            let retryPicked = 0;

            const popByDiff = (queuesObj, preferredDiff) => {
                const order = preferredDiff === 'easy' ? ['easy', 'mixed', 'medium', 'hard']
                    : (preferredDiff === 'hard' ? ['hard', 'mixed', 'medium', 'easy'] : ['medium', 'mixed', 'easy', 'hard']);
                for (const dk of order) {
                    while (queuesObj[dk].length > 0) {
                        const cand = queuesObj[dk].pop();
                        if (!pickedIds.has(cand.id)) { pickedIds.add(cand.id); return cand; }
                    }
                }
                return null;
            };

            for (const dKey of diffOrder) {
                const dRetryTarget = Math.min(diffTargets[dKey], Math.ceil(retryCap * (diffRatio[dKey] || 0.33)));
                for (let k = 0; k < dRetryTarget && retryPicked < retryCap && picked.length < maxPick; k++) {
                    const q = popByDiff(wrongQ, dKey) || popByDiff(skipQ, dKey);
                    if (q) { picked.push(q); retryPicked++; diffTargets[dKey] = Math.max(0, diffTargets[dKey] - 1); }
                    else break;
                }
            }
            for (const dKey of diffOrder) {
                for (let k = 0; k < diffTargets[dKey] && picked.length < maxPick; k++) {
                    const q = popByDiff(freshQ, dKey);
                    if (q) picked.push(q);
                    else break;
                }
            }
            while (picked.length < maxPick) {
                const q = popByDiff(freshQ, 'medium') || popByDiff(wrongQ, 'medium') || popByDiff(skipQ, 'medium');
                if (q) picked.push(q);
                else break;
            }
            return picked;
        }

        const orderedQuestions = [];
        const sections = [];
        const usedGlobalIds = new Set();

        sectionBuckets.forEach(bucket => {
            const def = bucket.def;
            const available = bucket.items.filter(q => !usedGlobalIds.has(q.id));
            if (!available.length) return;

            let chosenForSec = [];
            if (def.numericalQuota > 0) {
                const numPool = available.filter(q => q.__cbtIsNum);
                const mcqPool = available.filter(q => !q.__cbtIsNum);
                const pickedNums = pickSmartQuestionsFromPool(numPool, def.numericalQuota, def.diffRatio);
                const pickedMcqs = pickSmartQuestionsFromPool(mcqPool, Math.max(0, def.quota - pickedNums.length), def.diffRatio);
                chosenForSec = [..._shuffle(pickedMcqs), ..._shuffle(pickedNums)];
            } else {
                chosenForSec = _shuffle(pickSmartQuestionsFromPool(available, def.quota, def.diffRatio));
            }

            const indices = [];
            chosenForSec.forEach(q => {
                usedGlobalIds.add(q.id);
                indices.push(orderedQuestions.length);
                orderedQuestions.push({ ...q, __cbtSection: def.name });
            });
            if (indices.length > 0) sections.push({ name: def.name, quota: def.quota, indices, color: def.color });
        });

        if (orderedQuestions.length < blueprint.totalQuestions && overflowItems.length > 0) {
            const remNeed = blueprint.totalQuestions - orderedQuestions.length;
            const extraPicked = pickSmartQuestionsFromPool(overflowItems.filter(q => !usedGlobalIds.has(q.id)), remNeed, { easy: 0.35, medium: 0.45, hard: 0.20 });
            if (extraPicked.length > 0) {
                const indices = [];
                extraPicked.forEach(q => {
                    usedGlobalIds.add(q.id);
                    indices.push(orderedQuestions.length);
                    orderedQuestions.push({ ...q, __cbtSection: 'Additional Syllabus' });
                });
                sections.push({ name: 'Additional Syllabus', quota: remNeed, indices, color: '#94a3b8' });
            }
        }

        const retryCount = orderedQuestions.filter(q => q.__cbtPriority !== 'fresh').length;
        return {
            error: null,
            blueprint,
            questions: orderedQuestions,
            sections,
            meta: {
                targetTotal: blueprint.totalQuestions,
                actualTotal: orderedQuestions.length,
                isPartialPool: orderedQuestions.length < blueprint.totalQuestions,
                uniqueBankCount: uniqueBank.length,
                masteredCount: uniqueBank.length - eligible.length,
                retryCount,
                freshCount: orderedQuestions.length - retryCount
            }
        };
    }

    // ==========================================
    // CALIBRATED 2025-2026 NTA AIR & PERCENTILE ESTIMATOR
    // ==========================================
    function _estimateNeetRankBand(scoreOutOf720) {
        const anchors = [
            { s: 720, rLow: 1, rHigh: 10, pLow: 99.999, pHigh: 100.0 },
            { s: 700, rLow: 15, rHigh: 65, pLow: 99.997, pHigh: 99.999 },
            { s: 680, rLow: 180, rHigh: 480, pLow: 99.978, pHigh: 99.992 },
            { s: 650, rLow: 1300, rHigh: 2300, pLow: 99.90, pHigh: 99.94 },
            { s: 620, rLow: 4800, rHigh: 7500, pLow: 99.68, pHigh: 99.79 },
            { s: 600, rLow: 9500, rHigh: 13800, pLow: 99.41, pHigh: 99.59 },
            { s: 575, rLow: 19500, rHigh: 26500, pLow: 98.85, pHigh: 99.15 },
            { s: 550, rLow: 34000, rHigh: 45000, pLow: 98.05, pHigh: 98.52 },
            { s: 525, rLow: 56000, rHigh: 74000, pLow: 96.80, pHigh: 97.58 },
            { s: 500, rLow: 85000, rHigh: 110000, pLow: 95.25, pHigh: 96.32 },
            { s: 450, rLow: 165000, rHigh: 210000, pLow: 90.90, pHigh: 92.85 },
            { s: 400, rLow: 280000, rHigh: 350000, pLow: 84.80, pHigh: 87.90 },
            { s: 300, rLow: 560000, rHigh: 690000, pLow: 70.10, pHigh: 75.80 },
            { s: 200, rLow: 920000, rHigh: 1120000, pLow: 51.50, pHigh: 60.20 },
            { s: 135, rLow: 1250000, rHigh: 1480000, pLow: 36.00, pHigh: 46.00 },
            { s: 0, rLow: 1850000, rHigh: 2250000, pLow: 1.00, pHigh: 20.00 }
        ];
        const clamped = Math.max(0, Math.min(720, Number(scoreOutOf720) || 0));
        if (scoreOutOf720 < 135) {
            return { airBand: 'Below Qualifying Cutoff', percentileBand: clamped <= 0 ? '< 20.0 %ile' : '30.0 – 48.0 %ile', tierLabel: 'Foundation Builder', tierColor: '#ef4444' };
        }
        let hi = anchors[0], lo = anchors[anchors.length - 1];
        for (let i = 0; i < anchors.length - 1; i++) {
            if (clamped <= anchors[i].s && clamped >= anchors[i + 1].s) { hi = anchors[i]; lo = anchors[i + 1]; break; }
        }
        const t = (clamped - lo.s) / Math.max(1, hi.s - lo.s);
        const rLow = Math.round(lo.rLow + t * (hi.rLow - lo.rLow));
        const rHigh = Math.round(lo.rHigh + t * (hi.rHigh - lo.rHigh));
        const pLow = (lo.pLow + t * (hi.pLow - lo.pLow)).toFixed(2);
        const pHigh = (lo.pHigh + t * (hi.pHigh - lo.pHigh)).toFixed(2);
        let tierLabel = 'Competitive Band', tierColor = '#38bdf8';
        if (clamped >= 650) { tierLabel = 'AIIMS / Top Govt MBBS Band'; tierColor = '#10b981'; }
        else if (clamped >= 600) { tierLabel = 'Govt MBBS Safe Zone'; tierColor = '#10b981'; }
        else if (clamped >= 550) { tierLabel = 'State Quota Contender'; tierColor = '#fdb813'; }
        else if (clamped >= 450) { tierLabel = 'Improving — Push Accuracy'; tierColor = '#f97316'; }
        return { airBand: `AIR ${_formatIndian(rLow)} – ${_formatIndian(rHigh)}`, percentileBand: `${pLow} – ${pHigh} %ile`, tierLabel, tierColor };
    }

    function _estimateJeeRankBand(scoreOutOf300) {
        const anchors = [
            { s: 300, pLow: 99.999, pHigh: 100.0, rLow: 1, rHigh: 25 },
            { s: 280, pLow: 99.98, pHigh: 99.998, rLow: 30, rHigh: 310 },
            { s: 250, pLow: 99.90, pHigh: 99.97, rLow: 460, rHigh: 1550 },
            { s: 220, pLow: 99.60, pHigh: 99.88, rLow: 1850, rHigh: 6200 },
            { s: 200, pLow: 99.10, pHigh: 99.65, rLow: 5400, rHigh: 14000 },
            { s: 175, pLow: 98.65, pHigh: 99.25, rLow: 11600, rHigh: 21000 },
            { s: 150, pLow: 97.10, pHigh: 98.55, rLow: 22500, rHigh: 45000 },
            { s: 120, pLow: 94.40, pHigh: 96.80, rLow: 49500, rHigh: 86800 },
            { s: 100, pLow: 91.40, pHigh: 94.50, rLow: 85000, rHigh: 133000 },
            { s: 80, pLow: 85.80, pHigh: 91.00, rLow: 139500, rHigh: 220000 },
            { s: 60, pLow: 77.50, pHigh: 85.00, rLow: 232500, rHigh: 348000 },
            { s: 40, pLow: 63.00, pHigh: 74.00, rLow: 403000, rHigh: 573000 },
            { s: 0, pLow: 1.00, pHigh: 35.00, rLow: 1000000, rHigh: 1500000 }
        ];
        const clamped = Math.max(0, Math.min(300, Number(scoreOutOf300) || 0));
        if (scoreOutOf300 <= 0) {
            return { airBand: 'Below Qualifying Band', percentileBand: '< 35.0 %ile', tierLabel: 'Needs Foundation Review', tierColor: '#ef4444' };
        }
        let hi = anchors[0], lo = anchors[anchors.length - 1];
        for (let i = 0; i < anchors.length - 1; i++) {
            if (clamped <= anchors[i].s && clamped >= anchors[i + 1].s) { hi = anchors[i]; lo = anchors[i + 1]; break; }
        }
        const t = (clamped - lo.s) / Math.max(1, hi.s - lo.s);
        const rLow = Math.round(lo.rLow + t * (hi.rLow - lo.rLow));
        const rHigh = Math.round(lo.rHigh + t * (hi.rHigh - lo.rHigh));
        const pLow = (lo.pLow + t * (hi.pLow - lo.pLow)).toFixed(2);
        const pHigh = (lo.pHigh + t * (hi.pHigh - lo.pHigh)).toFixed(2);
        let tierLabel = 'JEE Advanced Contender', tierColor = '#38bdf8';
        if (clamped >= 210) { tierLabel = 'Top NIT CSE / IIIT-H Band'; tierColor = '#10b981'; }
        else if (clamped >= 170) { tierLabel = '99+ %ile Target Zone'; tierColor = '#10b981'; }
        else if (clamped >= 120) { tierLabel = 'NIT / JEE Adv Qualifying Zone'; tierColor = '#fdb813'; }
        else if (clamped >= 80) { tierLabel = 'Borderline Cutoff — Push Accuracy'; tierColor = '#f97316'; }
        else { tierLabel = 'Build Core Accuracy'; tierColor = '#ef4444'; }
        return { airBand: `AIR ${_formatIndian(rLow)} – ${_formatIndian(rHigh)}`, percentileBand: `${pLow} – ${pHigh} %ile`, tierLabel, tierColor };
    }

    function _computeRankPrediction(score, totalQuestions, config) {
        const examType = config?.examType || 'competitive';
        if (examType !== 'neet' && examType !== 'jee') return null;
        const fullQ = examType === 'neet' ? 180 : 75;
        const fullMax = examType === 'neet' ? 720 : 300;
        const actualMax = Math.max(1, totalQuestions * (config.posMark || 4));
        const isScaled = totalQuestions < Math.floor(fullQ * 0.75);
        const scaledScore = isScaled ? Math.round((score / actualMax) * fullMax) : score;
        const est = examType === 'neet' ? _estimateNeetRankBand(scaledScore) : _estimateJeeRankBand(scaledScore);
        return { ...est, examLabel: examType === 'neet' ? 'NEET-UG (720 Scale)' : 'JEE Main (300 Scale)', isScaled, scaledScore, fullMax, actualCount: totalQuestions, fullCount: fullQ };
    }

    // ==========================================
    // COMPACT, RESPONSIVE STYLES (PC + MOBILE WEBSITE + MOBILE INSTALLED APP)
    // ==========================================
    function _injectStyles() {
        if (document.getElementById('mcqs-cbt-simulator-styles-v3')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-cbt-simulator-styles-v3';
        st.textContent = `
            #mcqsCbtRoot {
                width: 100%;
                max-width: 1360px;
                margin: 0 auto;
                box-sizing: border-box;
                color: var(--text-primary);
            }
            .cbt-hub-header {
                background: var(--bg-card); border: 1.5px solid var(--accent-border); border-radius: 18px;
                padding: 18px 20px; margin-bottom: 14px; box-shadow: var(--shadow-card);
            }
            :root[data-theme="dark"] .cbt-hub-header {
                background: linear-gradient(145deg, rgba(253,184,19,0.12) 0%, #0b101d 55%, rgba(37,99,235,0.14) 100%);
            }
            :root[data-theme="light"] .cbt-hub-header {
                background: linear-gradient(145deg, #eff6ff 0%, #ffffff 60%, #fffbeb 100%);
                border-color: #93c5fd;
            }
            .cbt-hub-top-bar {
                display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px;
            }
            .cbt-hub-tabs {
                display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-top: 12px; max-width: 460px;
            }
            .cbt-hub-tab-btn {
                padding: 9px 12px; border-radius: 10px; font-size: 12.5px; font-weight: 800; cursor: pointer;
                background: var(--bg-inset); color: var(--text-secondary); border: 1px solid var(--border-strong);
                display: inline-flex; align-items: center; justify-content: center; gap: 6px; font-family: inherit;
                transition: 0.16s ease; white-space: nowrap;
            }
            .cbt-hub-tab-btn.active {
                background: var(--accent-primary); color: var(--accent-on-primary); border-color: var(--accent-primary);
                box-shadow: 0 5px 16px var(--accent-glow);
            }
            .cbt-exam-cards-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(310px, 1fr)); gap: 14px; margin-bottom: 14px; }
            .cbt-exam-hub-card {
                background: var(--bg-card); border: 1.5px solid var(--border-strong); border-radius: 16px;
                padding: 18px; box-shadow: var(--shadow-card); display: flex; flex-direction: column; justify-content: space-between; gap: 12px;
            }
            .cbt-weight-bar { display: flex; height: 7px; border-radius: 999px; overflow: hidden; gap: 2px; background: var(--bg-track); margin: 7px 0; }
            .cbt-intro-card {
                background: var(--bg-card); border: 1.5px solid var(--accent-border); border-radius: 16px;
                padding: 20px; max-width: 920px; margin: 4px auto 20px auto; box-shadow: var(--shadow-card);
            }
            .cbt-intro-badge {
                display: inline-flex; align-items: center; gap: 6px; background: var(--accent-soft); color: var(--accent-primary);
                border: 1px solid var(--accent-border); padding: 4px 10px; border-radius: 999px; font-size: 10.5px;
                font-weight: 900; letter-spacing: 0.4px; text-transform: uppercase;
            }
            .cbt-meta-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; margin: 12px 0; }
            .cbt-meta-box { background: var(--bg-elevated); border: 1px solid var(--border-subtle); border-radius: 11px; padding: 9px 8px; text-align: center; }
            .cbt-meta-val { font-size: 17px; font-weight: 900; color: var(--text-primary); }
            .cbt-meta-lbl { font-size: 10px; font-weight: 700; color: var(--text-secondary); margin-top: 2px; text-transform: uppercase; }
            .cbt-legend-grid {
                display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 8px;
                background: var(--bg-elevated); border: 1px solid var(--border-subtle); border-radius: 11px; padding: 12px; margin: 12px 0;
            }
            .cbt-legend-row { display: flex; align-items: center; gap: 9px; font-size: 12px; color: var(--text-primary); font-weight: 600; }

            /* Official 5-Color NTA Palette Shapes */
            .cbt-pal-chip {
                width: 34px; height: 34px; min-width: 34px; border-radius: 7px; display: inline-flex; align-items: center;
                justify-content: center; font-size: 12px; font-weight: 900; position: relative; border: 1.5px solid transparent;
                cursor: pointer; transition: transform 0.14s ease; font-family: inherit; padding: 0; box-sizing: border-box;
            }
            .cbt-pal-chip.st-not-visited { background: #e2e8f0; color: #1e293b; border-color: #94a3b8; }
            :root[data-theme="dark"] .cbt-pal-chip.st-not-visited { background: #1e293b; color: #cbd5e1; border-color: #475569; }
            .cbt-pal-chip.st-not-answered { background: linear-gradient(180deg, #f97316, #dc2626); color: #fff; border-color: #ef4444; border-radius: 5px 5px 14px 14px; }
            .cbt-pal-chip.st-answered { background: linear-gradient(180deg, #10b981, #059669); color: #fff; border-color: #10b981; border-radius: 14px 14px 5px 5px; }
            .cbt-pal-chip.st-marked, .cbt-pal-chip.st-answered-marked { background: linear-gradient(180deg, #8b5cf6, #6d28d9); color: #fff; border-color: #a78bfa; border-radius: 50%; }
            .cbt-pal-chip.st-answered-marked::after {
                content: ''; position: absolute; right: -2px; bottom: -2px; width: 11px; height: 11px; border-radius: 50%;
                background: #10b981; border: 2px solid var(--bg-card); box-shadow: 0 0 6px rgba(16,185,129,0.85);
            }
            .cbt-pal-chip.is-current { outline: 2.5px solid var(--accent-primary); outline-offset: 2px; transform: scale(1.07); z-index: 2; }

            /* Live Exam Workspace */
            .cbt-topbar {
                display: flex; justify-content: space-between; align-items: center; gap: 8px;
                background: var(--bg-card); border: 1.5px solid var(--border-strong); border-radius: 12px;
                padding: 8px 12px; margin-bottom: 8px; box-shadow: var(--shadow-card);
            }
            .cbt-topbar-left { display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1; }
            .cbt-topbar-right { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
            .cbt-timer-pill {
                display: inline-flex; align-items: center; gap: 5px; padding: 5px 11px; border-radius: 999px;
                font-size: 13.5px; font-weight: 900; font-variant-numeric: tabular-nums;
                background: var(--status-info-bg); color: var(--status-info); border: 1.5px solid var(--status-info-border);
                white-space: nowrap;
            }
            .cbt-timer-pill.is-warn { background: var(--status-warning-bg); color: var(--status-warning); border-color: var(--status-warning-border); }
            .cbt-timer-pill.is-danger { background: var(--status-danger-bg); color: var(--status-danger); border-color: var(--status-danger-border); animation: cbtTimerPulse 1s infinite alternate; }
            @keyframes cbtTimerPulse { 0% { transform: scale(1); } 100% { transform: scale(1.04); } }

            .cbt-section-tabs { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 4px; margin-bottom: 8px; scrollbar-width: none; }
            .cbt-section-tabs::-webkit-scrollbar { display: none; }
            .cbt-sec-tab {
                background: var(--bg-card); border: 1.5px solid var(--border-subtle); color: var(--text-secondary);
                border-radius: 9px; padding: 6px 11px; font-size: 12px; font-weight: 800; white-space: nowrap;
                cursor: pointer; display: inline-flex; align-items: center; gap: 6px; font-family: inherit;
            }
            .cbt-sec-tab.active { background: var(--accent-soft); border-color: var(--accent-primary); color: var(--text-primary); }
            .cbt-sec-tab-count { font-size: 10px; padding: 1px 6px; border-radius: 999px; background: var(--bg-inset); color: var(--text-secondary); }
            .cbt-sec-tab.active .cbt-sec-tab-count { background: var(--accent-primary); color: var(--accent-on-primary); }

            .cbt-main-layout { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 14px; align-items: start; }
            .cbt-question-pane { background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 14px; padding: 14px 16px; box-shadow: var(--shadow-card); min-width: 0; }
            .cbt-q-head { display: flex; justify-content: space-between; align-items: center; gap: 6px; padding-bottom: 8px; margin-bottom: 10px; border-bottom: 1px solid var(--border-subtle); }
            .cbt-sidebar-palette { background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 14px; padding: 14px; box-shadow: var(--shadow-card); position: sticky; top: 14px; }
            .cbt-sidebar-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-bottom: 12px; padding-bottom: 12px; border-bottom: 1px solid var(--border-subtle); }
            .cbt-stat-mini { display: flex; align-items: center; gap: 7px; font-size: 11px; font-weight: 700; color: var(--text-secondary); }
            .cbt-stat-mini .cbt-pal-chip { width: 24px; height: 24px; min-width: 24px; font-size: 10.5px; cursor: default; }
            .cbt-palette-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; max-height: 330px; overflow-y: auto; padding: 4px 2px 8px 2px; margin-bottom: 12px; }
            .cbt-palette-grid .cbt-pal-chip { width: 100%; height: 36px; }

            /* JEE Virtual Keypad */
            .cbt-num-box { background: var(--bg-elevated); border: 1.5px solid var(--border-strong); border-radius: 12px; padding: 12px; max-width: 320px; margin: 10px 0; }
            .cbt-num-display {
                width: 100%; background: var(--bg-inset); border: 2px solid var(--accent-primary); border-radius: 9px;
                padding: 9px 12px; font-size: 18px; font-weight: 900; letter-spacing: 1px; color: var(--text-primary);
                text-align: right; margin-bottom: 9px; box-sizing: border-box; outline: none; font-family: ui-monospace, Menlo, monospace;
            }
            .cbt-num-pad-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
            .cbt-num-key { height: 38px; border-radius: 8px; background: var(--bg-card); border: 1px solid var(--border-strong); color: var(--text-primary); font-size: 16px; font-weight: 800; cursor: pointer; font-family: inherit; }
            .cbt-num-key:hover { border-color: var(--accent-primary); background: var(--accent-soft); }
            .cbt-num-key.key-action { font-size: 12px; background: var(--status-danger-bg); color: var(--status-danger); border-color: var(--status-danger-border); }

            /* Buttons & Modals */
            .cbt-action-footer { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--border-subtle); }
            .cbt-footer-sec-row { display: flex; gap: 7px; flex-wrap: wrap; }
            .cbt-btn {
                border-radius: 9px; padding: 9px 13px; font-size: 12px; font-weight: 800; cursor: pointer;
                border: 1px solid var(--border-strong); background: var(--bg-inset); color: var(--text-primary);
                display: inline-flex; align-items: center; justify-content: center; gap: 5px; font-family: inherit; white-space: nowrap; transition: 0.14s ease;
            }
            .cbt-btn:disabled { opacity: 0.45; cursor: not-allowed; }
            .cbt-btn-save-next { background: linear-gradient(135deg, #10b981, #059669); color: #fff; border: none; box-shadow: 0 4px 14px rgba(16,185,129,0.28); }
            .cbt-btn-mark { background: linear-gradient(135deg, #7c3aed, #6d28d9); color: #fff; border: none; }
            .cbt-btn-clear { background: var(--status-danger-bg); color: var(--status-danger); border-color: var(--status-danger-border); }
            .cbt-btn-submit { background: linear-gradient(135deg, #2563eb, #1d4ed8); color: #fff; border: none; box-shadow: 0 4px 14px rgba(37,99,235,0.28); }
            .cbt-btn-gold { background: linear-gradient(135deg, #fdb813, #f59e0b); color: #000; border: none; box-shadow: 0 4px 14px rgba(253,184,19,0.28); }
            :root[data-theme="light"] .cbt-btn-gold { background: linear-gradient(135deg, #2563eb, #1d4ed8); color: #fff; box-shadow: 0 4px 14px rgba(37,99,235,0.25); }

            .cbt-mobile-palette-btn { display: none; }
            .cbt-drawer-backdrop { display: none; position: fixed; inset: 0; background: rgba(5,8,17,0.72); backdrop-filter: blur(5px); z-index: 99990; justify-content: flex-end; }
            .cbt-drawer-backdrop.open { display: flex; }
            .cbt-modal-overlay { position: fixed; inset: 0; background: rgba(5,8,17,0.8); backdrop-filter: blur(8px); z-index: 99995; display: flex; align-items: center; justify-content: center; padding: 14px; box-sizing: border-box; }
            .cbt-modal-card { width: 100%; max-width: 700px; max-height: 88vh; overflow-y: auto; background: var(--bg-card); border: 1.5px solid var(--accent-border); border-radius: 16px; padding: 18px; box-shadow: var(--shadow-dropdown); color: var(--text-primary); }
            .cbt-summary-table-wrap { overflow-x: auto; border: 1px solid var(--border-subtle); border-radius: 11px; margin: 10px 0; -webkit-overflow-scrolling: touch; }
            .cbt-summary-table { width: 100%; border-collapse: collapse; font-size: 12px; text-align: center; }
            .cbt-summary-table th { background: var(--bg-elevated); color: var(--text-secondary); font-weight: 800; padding: 9px 7px; border-bottom: 1px solid var(--border-subtle); white-space: nowrap; }
            .cbt-summary-table td { padding: 9px 7px; border-bottom: 1px solid var(--border-subtle); color: var(--text-primary); font-weight: 700; }
            .cbt-summary-table tr:last-child td { border-bottom: none; }
            .cbt-air-banner { background: linear-gradient(145deg, rgba(253,184,19,0.14), rgba(56,189,248,0.1)); border: 1.5px solid var(--accent-border); border-radius: 14px; padding: 14px; margin: 12px 0; text-align: left; }

            /* ==========================================
               MOBILE COMPACTNESS & DOCK CLEARANCE (BOTH WEBSITE & INSTALLED APP)
               ========================================== */
            @media (max-width: 920px) {
                #mcqsCbtRoot { padding-top: env(safe-area-inset-top, 0px); padding-bottom: 96px; }
                .cbt-summary-table th, .cbt-summary-table td { padding: 7px 4px; font-size: 11px; }
                .cbt-main-layout { grid-template-columns: 1fr; }
                .cbt-desktop-sidebar-wrap { display: none; }
                .cbt-mobile-palette-btn { display: inline-flex; }
                .cbt-hub-header, .cbt-exam-hub-card, .cbt-intro-card { padding: 14px; border-radius: 14px; }
                .cbt-exam-cards-grid { grid-template-columns: 1fr; gap: 12px; }
                .cbt-hide-on-mobile { display: none !important; }

                /* Single-Row Compact Exam Topbar */
                .cbt-topbar {
                    flex-wrap: nowrap; padding: 6px 8px; gap: 5px; margin-bottom: 6px; border-radius: 10px;
                }
                .cbt-topbar-left { gap: 6px; }
                .cbt-topbar-right { gap: 4px; }
                .cbt-timer-pill { padding: 4px 8px; font-size: 12px; }
                .cbt-topbar .cbt-btn { padding: 5px 8px; font-size: 11px; }

                /* Compact Question & Match-the-Column Tables so Options Fit Without Heavy Scrolling */
                .cbt-question-pane { padding: 10px 11px; border-radius: 12px; }
                .cbt-q-head { padding-bottom: 6px; margin-bottom: 8px; }
                #mcqsCbtRoot .quiz-question-text {
                    padding: 9px 11px !important;
                    font-size: 13.5px !important;
                    line-height: 1.45 !important;
                    margin-bottom: 9px !important;
                    border-radius: 10px !important;
                }
                #mcqsCbtRoot .mcq-match-table-wrap { margin: 8px 0 !important; border-radius: 9px !important; }
                #mcqsCbtRoot .mcq-match-table th,
                #mcqsCbtRoot .mcq-match-table td {
                    padding: 5px 8px !important;
                    font-size: 12px !important;
                    line-height: 1.32 !important;
                }
                #mcqsCbtRoot .quiz-option {
                    padding: 9px 11px !important;
                    font-size: 13px !important;
                    line-height: 1.4 !important;
                    margin-bottom: 6px !important;
                    border-radius: 10px !important;
                }
                #mcqsCbtRoot .q-opt-badge { width: 24px !important; height: 24px !important; font-size: 11px !important; }

                /* Organized 2-Row Compact Footer Controls */
                .cbt-action-footer {
                    flex-direction: column; align-items: stretch; gap: 7px; margin-top: 10px; padding-top: 10px;
                }
                .cbt-footer-sec-row {
                    display: grid; grid-template-columns: 0.85fr 0.95fr 1.2fr; gap: 6px; width: 100%;
                }
                .cbt-footer-sec-row .cbt-btn { padding: 8px 6px; font-size: 11px; }
                .cbt-action-footer .cbt-btn-save-next { width: 100%; height: 40px; font-size: 13.5px; }
            }
        `;
        document.head.appendChild(st);
    }

    // ==========================================
    // CRASH RECOVERY & TIMER
    // ==========================================
    function _persistSession(force = false) {
        if (_state.phase !== 'exam' || !_state.questions.length) return;
        const now = Date.now();
        if (!force && (now - _state.lastPersistAt) < 1800) return;
        _state.lastPersistAt = now;
        try {
            localStorage.setItem(_getSessionStorageKey(), JSON.stringify({
                v: 2, config: _state.config, assemblyMeta: _state.assemblyMeta, questions: _state.questions,
                sections: _state.sections, activeSectionIdx: _state.activeSectionIdx, currentIndex: _state.currentIndex,
                responses: _state.responses, statuses: _state.statuses, timeSpent: _state.timeSpent,
                remainingSeconds: _state.remainingSeconds, totalDurationSeconds: _state.totalDurationSeconds,
                tabSwitches: _state.tabSwitches, updatedAt: now
            }));
        } catch (e) {}
    }

    function _readSavedSession() {
        try {
            const raw = localStorage.getItem(_getSessionStorageKey());
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || !Array.isArray(parsed.questions) || !parsed.questions.length) return null;
            if (parsed.updatedAt && (Date.now() - parsed.updatedAt) > 24 * 60 * 60 * 1000) {
                localStorage.removeItem(_getSessionStorageKey());
                return null;
            }
            return parsed;
        } catch (e) { return null; }
    }

    function _clearSavedSession() {
        try { localStorage.removeItem(_getSessionStorageKey()); } catch (e) {}
    }

    function _recordCurrentQuestionTime() {
        if (_state.phase !== 'exam' || !_state.qEnteredAt) return;
        const q = _state.questions[_state.currentIndex];
        if (!q) return;
        _state.timeSpent[q.id] = (_state.timeSpent[q.id] || 0) + Math.max(0, Date.now() - _state.qEnteredAt);
        _state.qEnteredAt = Date.now();
    }

    function _stopTimer() {
        if (_state.timerInterval) { clearInterval(_state.timerInterval); _state.timerInterval = null; }
    }

    function _startTimer() {
        _stopTimer();
        _state.qEnteredAt = Date.now();
        _state.timerInterval = setInterval(() => {
            if (_state.phase !== 'exam') { _stopTimer(); return; }
            _state.remainingSeconds = Math.max(0, _state.remainingSeconds - 1);
            const el = document.getElementById('cbtTimerDisplay');
            if (el) el.textContent = _formatClock(_state.remainingSeconds);
            const pill = document.getElementById('cbtTimerPill');
            if (pill) {
                pill.classList.toggle('is-danger', _state.remainingSeconds <= 300);
                pill.classList.toggle('is-warn', _state.remainingSeconds > 300 && _state.remainingSeconds <= 900);
            }
            _persistSession(false);
            if (_state.remainingSeconds <= 0) {
                _stopTimer();
                if (typeof showNotification === 'function') showNotification('⏰ Time is up! Auto-submitting your NTA CBT exam...');
                _finalizeAndScoreExam(true);
            }
        }, 1000);
    }

    function _getCountsForIndices(indices) {
        const c = { total: indices.length, answered: 0, notAnswered: 0, marked: 0, answeredMarked: 0, notVisited: 0 };
        indices.forEach(idx => {
            const q = _state.questions[idx];
            if (!q) return;
            const st = _state.statuses[q.id] || 'not-visited';
            if (st === 'answered') c.answered++;
            else if (st === 'not-answered') c.notAnswered++;
            else if (st === 'marked') c.marked++;
            else if (st === 'answered-marked') c.answeredMarked++;
            else c.notVisited++;
        });
        return c;
    }

    function _syncChromeVisibility() {
        if (typeof window.__mcqsSyncQuizAndAntiCheatState === 'function') window.__mcqsSyncQuizAndAntiCheatState();
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
    }

    // ==========================================
    // SIGN-IN LOCK SCREEN
    // ==========================================
    function _renderAuthLockScreen() {
        _injectStyles();
        _state.phase = 'hub';
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = 'Home / NTA CBT Mock Arena';

        mc.innerHTML = `
            <div id="mcqsCbtRoot" class="page-transition">
                <div class="cbt-intro-card" style="max-width:540px; text-align:center; padding:28px 18px;">
                    <div style="font-size:44px; margin-bottom:8px;">🔐 🖥️</div>
                    <div class="cbt-intro-badge">Signed-In Students Only</div>
                    <h1 style="margin:8px 0; font-size:21px; font-weight:900;">Sign In to Enter All-India NTA CBT Arena</h1>
                    <p style="color:var(--text-secondary); font-size:13px; line-height:1.55; margin:0 0 16px 0;">
                        Sign in with Google to unlock official timed NTA mocks, <b>zero-repeat question mastery</b>, and the <b>CBT All-India Rank (AIR) Leaderboard</b> (Min ${LB_MIN_TESTS} tests &amp; ${LB_MIN_QUESTIONS} Qs).
                    </p>
                    <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
                        <button type="button" class="cbt-btn cbt-btn-gold" style="padding:11px 22px; font-size:13.5px;" onclick="if(typeof showAuthModal==='function') showAuthModal(); else if(typeof signInWithGoogle==='function') signInWithGoogle();">🔑 Sign In with Google</button>
                        <button type="button" class="cbt-btn" onclick="goHome()">❮ Home</button>
                    </div>
                </div>
            </div>
        `;
        _syncChromeVisibility();
    }

    // ==========================================
    // DEDICATED NTA CBT ARENA HUB
    // ==========================================
    async function _renderHub() {
        _injectStyles();
        if (!_getActiveUser()) {
            _renderAuthLockScreen();
            return;
        }

        _state.phase = 'hub';
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = 'Home / All-India NTA CBT Arena';

        const exams = _getEligibleCbtExams();
        if (exams.length > 0 && (!_state.leaderboardExam || !exams.some(e => e.examKey === _state.leaderboardExam))) {
            _state.leaderboardExam = exams[0].examKey;
        }

        const savedSession = _readSavedSession();
        const user = _getActiveUser();
        const firstName = (user?.displayName || 'Aspirant').split(' ')[0];

        const resumeBannerHtml = savedSession ? `
            <div style="background:var(--status-warning-bg); border:1.5px solid var(--status-warning-border); border-left:4px solid var(--status-warning); border-radius:12px; padding:11px 13px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                <div style="min-width:0;">
                    <div style="font-size:10px; font-weight:900; color:var(--status-warning); text-transform:uppercase;">🔄 Interrupted CBT Saved</div>
                    <div style="font-size:13px; font-weight:800; color:var(--text-primary);">${_esc(savedSession.config?.title || 'NTA CBT')} • ${_formatClock(savedSession.remainingSeconds)} left</div>
                </div>
                <div style="display:flex; gap:7px;">
                    <button type="button" class="cbt-btn cbt-btn-save-next" style="padding:7px 12px; font-size:11.5px;" onclick="window.McqsCbtSimulator.resumeSavedSession()">▶️ Resume</button>
                    <button type="button" class="cbt-btn cbt-btn-clear" style="padding:7px 10px; font-size:11.5px;" onclick="window.McqsCbtSimulator.discardSavedSession()">🗑️ Discard</button>
                </div>
            </div>
        ` : '';

        mc.innerHTML = `
            <div id="mcqsCbtRoot" class="page-transition">
                <div class="cbt-hub-header">
                    <div class="cbt-hub-top-bar">
                        <div class="cbt-intro-badge">🖥️ Official NTA CBT Arena</div>
                        <button type="button" class="cbt-btn" style="padding:6px 12px; font-size:11.5px;" onclick="goHome()">❮ Home</button>
                    </div>

                    <h1 style="margin:0; font-size:clamp(19px, 2.6vw, 27px); font-weight:900; color:var(--text-primary); line-height:1.2;">All-India NTA CBT Mock Test Arena</h1>
                    <p style="margin:4px 0 0 0; font-size:12.5px; color:var(--text-secondary); line-height:1.45;">
                        Welcome, <b style="color:var(--text-primary);">${_esc(firstName)}</b>. Official exam timers, subject weightage, Easy/Med/Hard balance &amp; <b>zero repeated correct questions</b>.
                    </p>

                    <div class="cbt-hub-tabs">
                        <button type="button" class="cbt-hub-tab-btn ${_state.hubTab === 'tests' ? 'active' : ''}" onclick="window.McqsCbtSimulator.switchHubTab('tests')">🖥️ CBT Mock Tests</button>
                        <button type="button" class="cbt-hub-tab-btn ${_state.hubTab === 'leaderboard' ? 'active' : ''}" onclick="window.McqsCbtSimulator.switchHubTab('leaderboard')">🏆 CBT AIR Board</button>
                    </div>
                </div>

                ${resumeBannerHtml}

                <div id="cbtHubBodyMount">
                    <div class="cbt-exam-hub-card" style="text-align:center; padding:30px;">
                        <div style="color:var(--accent-primary); font-weight:800;">⚙️ Loading CBT Arena...</div>
                    </div>
                </div>
            </div>
        `;
        _syncChromeVisibility();

        if (_state.hubTab === 'leaderboard') {
            await _renderCbtLeaderboardTab(exams);
        } else {
            await _renderCbtTestsTab(exams);
        }
    }

    async function _renderCbtTestsTab(exams) {
        const mount = document.getElementById('cbtHubBodyMount');
        if (!mount) return;

        if (!exams.length) {
            mount.innerHTML = `<div class="cbt-exam-hub-card" style="text-align:center; padding:32px;"><h3>No Competitive CBT Exams Found</h3><p style="color:var(--text-secondary); font-size:13px;">Board and GK categories are excluded from NTA CBT Mode.</p></div>`;
            return;
        }

        const histories = {};
        await Promise.all(exams.map(async ex => {
            histories[ex.examKey] = await _loadCbtHistory(ex.examKey);
        }));

        const allRecentAttempts = [];
        const cardsHtml = exams.map(ex => {
            const bp = _getBlueprintForExam(ex.examKey, ex.displayName);
            const h = histories[ex.examKey] || { correctIds: [], wrongIds: [], skippedIds: [], attempts: [] };
            (h.attempts || []).forEach(a => allRecentAttempts.push({ ...a, examDisplay: ex.displayName }));

            const masteredCnt = (h.correctIds || []).length;
            const retryCnt = (h.wrongIds || []).length + (h.skippedIds || []).length;
            const takenCnt = (h.attempts || []).length;
            const bestAtt = (h.attempts || []).reduce((best, cur) => (!best || (cur.score > best.score)) ? cur : best, null);
            const escKey = ex.examKey.replace(/'/g, "\\'");
            const escDisp = ex.displayName.replace(/'/g, "\\'");

            const secChips = bp.sections.length > 0
                ? bp.sections.map(s => `<span style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-left:3px solid ${s.color}; padding:3px 8px; border-radius:6px; font-size:11px; font-weight:800; color:var(--text-primary);">${s.name}: ${s.quota}Q${s.numericalQuota ? ` (${s.numericalQuota}N)` : ''}</span>`).join('')
                : `<span style="background:var(--bg-elevated); border:1px solid var(--border-subtle); padding:3px 8px; border-radius:6px; font-size:11px; font-weight:800;">Balanced Weightage</span>`;

            const weightBar = bp.sections.length > 0
                ? bp.sections.map(s => `<div style="width:${Math.round((s.quota / bp.totalQuestions) * 100)}%; background:${s.color}; height:100%;"></div>`).join('')
                : `<div style="width:100%; background:var(--accent-primary); height:100%;"></div>`;

            return `
                <div class="cbt-exam-hub-card">
                    <div>
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:8px;">
                            <div>
                                <div style="font-size:10.5px; font-weight:900; color:var(--accent-primary); text-transform:uppercase;">${_esc(bp.label)}</div>
                                <h2 style="margin:2px 0 0 0; font-size:19px; font-weight:900; color:var(--text-primary);">${bp.examType === 'neet' ? '🩺' : (bp.examType === 'jee' ? '🚀' : '🎯')} ${_esc(ex.displayName)} CBT</h2>
                            </div>
                            <span style="background:var(--status-success-bg); color:var(--status-success); border:1px solid var(--status-success-border); padding:3px 9px; border-radius:999px; font-size:11px; font-weight:900; white-space:nowrap;">+${bp.posMark} / −${bp.negMark}</span>
                        </div>

                        <div class="cbt-meta-grid" style="grid-template-columns:repeat(3, 1fr); margin:8px 0;">
                            <div class="cbt-meta-box"><div class="cbt-meta-val" style="color:var(--accent-primary);">${bp.totalQuestions}</div><div class="cbt-meta-lbl">Fixed Qs</div></div>
                            <div class="cbt-meta-box"><div class="cbt-meta-val" style="color:var(--status-info);">${bp.durationMin}m</div><div class="cbt-meta-lbl">Timer</div></div>
                            <div class="cbt-meta-box"><div class="cbt-meta-val" style="color:var(--status-success);">${bp.maxMarks}</div><div class="cbt-meta-lbl">Max Marks</div></div>
                        </div>

                        <div style="margin:10px 0;">
                            <div style="display:flex; justify-content:space-between; font-size:10.5px; font-weight:800; color:var(--text-secondary); margin-bottom:4px;">
                                <span>SUBJECT WEIGHTAGE</span>
                                <span style="color:var(--accent-primary);">${_esc(bp.diffSummary)}</span>
                            </div>
                            <div class="cbt-weight-bar">${weightBar}</div>
                            <div style="display:flex; flex-wrap:wrap; gap:5px; margin-top:7px;">${secChips}</div>
                        </div>

                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:10px; padding:9px 10px; font-size:11.5px; color:var(--text-secondary);">
                            <div>✅ Mastered: <b style="color:var(--status-success);">${masteredCnt} Qs</b></div>
                            <div>🧬 Retry Pool: <b style="color:var(--status-warning);">${retryCnt} Qs</b></div>
                            <div>📋 Mocks Taken: <b style="color:var(--text-primary);">${takenCnt}</b></div>
                            <div>🏆 Best: <b style="color:var(--accent-primary);">${bestAtt ? `${bestAtt.score}/${bestAtt.maxMarks}` : 'None yet'}</b></div>
                        </div>
                    </div>

                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <button type="button" class="cbt-btn cbt-btn-gold" style="flex:2; min-width:170px; padding:11px 14px; font-size:13px;" onclick="window.McqsCbtSimulator.launchOfficialExam('${escKey}', '${escDisp}')">🖥️ Start ${_esc(ex.displayName)} CBT &rarr;</button>
                        ${masteredCnt > 0 ? `<button type="button" class="cbt-btn" style="padding:10px 11px; font-size:11.5px;" onclick="window.McqsCbtSimulator._resetMastery('${escKey}', '${escDisp}')">🔄 Reset Pool</button>` : ''}
                    </div>
                </div>
            `;
        }).join('');

        allRecentAttempts.sort((a, b) => (b.completedAtMs || 0) - (a.completedAtMs || 0));
        const attemptsHtml = allRecentAttempts.length > 0 ? `
            <div class="cbt-exam-hub-card" style="margin-top:4px;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                    <h3 style="margin:0; font-size:15px; font-weight:900;">📈 Recent CBT Mock Attempts</h3>
                    <span style="font-size:11px; color:var(--text-secondary); font-weight:700;">Last ${Math.min(8, allRecentAttempts.length)} attempts</span>
                </div>
                <div class="cbt-summary-table-wrap" style="margin:0;">
                    <table class="cbt-summary-table">
                        <thead>
                            <tr>
                                <th style="text-align:left;">Exam</th>
                                <th>Score</th>
                                <th>Acc</th>
                                <th>Est. AIR</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${allRecentAttempts.slice(0, 8).map(a => `
                                <tr>
                                    <td style="text-align:left; font-weight:800;">${_esc(a.examDisplay)} <span style="font-size:10px; color:var(--text-secondary); font-weight:600;">(${new Date(a.completedAtMs).toLocaleDateString()})</span></td>
                                    <td style="color:var(--accent-primary); font-weight:900;">${a.score}/${a.maxMarks}</td>
                                    <td style="color:var(--status-success);">${a.accuracy}%</td>
                                    <td style="color:var(--status-info); font-size:11.5px;">${_esc(a.airBand || '-')}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        ` : '';

        mount.innerHTML = `<div class="cbt-exam-cards-grid">${cardsHtml}</div>${attemptsHtml}`;
    }

    // ==========================================
    // CBT AIR LEADERBOARD TAB (MINIMUM 2 TESTS & 200 QUESTIONS ATTEMPTED)
    // ==========================================
    async function _renderCbtLeaderboardTab(exams) {
        const mount = document.getElementById('cbtHubBodyMount');
        if (!mount) return;
        const activeExam = _state.leaderboardExam || exams[0]?.examKey || '';
        const activeDisp = exams.find(e => e.examKey === activeExam)?.displayName || activeExam;
        const bp = _getBlueprintForExam(activeExam, activeDisp);

        const examSwitchPills = exams.map(ex => {
            const act = ex.examKey === activeExam ? ' active' : '';
            const escK = ex.examKey.replace(/'/g, "\\'");
            return `<button type="button" class="cbt-hub-tab-btn${act}" style="padding:7px 12px; font-size:12px;" onclick="window.McqsCbtSimulator.selectLeaderboardExam('${escK}')">${_esc(ex.displayName)}</button>`;
        }).join('');

        mount.innerHTML = `
            <div class="cbt-exam-hub-card">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                    <div>
                        <h2 style="margin:0; font-size:18px; font-weight:900;">🏆 ${_esc(activeDisp)} CBT AIR Leaderboard</h2>
                        <div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;">Eligibility: Minimum <b>${LB_MIN_TESTS} CBT Tests</b> &amp; <b>${LB_MIN_QUESTIONS} Attempted Questions</b>.</div>
                    </div>
                    <div style="display:grid; grid-template-columns:repeat(${Math.min(3, Math.max(1, exams.length))}, minmax(0, 1fr)); gap:6px;">${examSwitchPills}</div>
                </div>
                <div id="cbtLbRowsMount" style="padding:18px; text-align:center; color:var(--accent-primary); font-weight:700;">⏳ Verifying eligibility &amp; loading rankings...</div>
            </div>
        `;

        const rowsMount = document.getElementById('cbtLbRowsMount');
        if (!rowsMount || typeof db === 'undefined') return;

        try {
            const [snap, myHist] = await Promise.all([
                db.collection('cbt_leaderboards').where('examKey', '==', activeExam).limit(150).get(),
                _loadCbtHistory(activeExam)
            ]);

            const myUid = _getUid();
            // Compute local fallback attempted count from user's own CBT history
            const histAttemptedSum = (myHist.attempts || []).reduce((acc, a) => acc + (Number(a.correctCount) || 0) + (Number(a.wrongCount) || 0), 0);
            const histTestsCount = (myHist.attempts || []).length;

            let myRecord = null;
            const allEntries = [];
            snap.forEach(doc => {
                const d = doc.data();
                if (!d || !d.userId) return;
                const testsCount = Number(d.totalMocks) || 0;
                let attCount = Number(d.totalAttempted) || 0;
                if (d.userId === myUid) {
                    attCount = Math.max(attCount, histAttemptedSum);
                    myRecord = { ...d, totalMocks: Math.max(testsCount, histTestsCount), totalAttempted: attCount };
                }
                allEntries.push({ ...d, totalMocks: testsCount, totalAttempted: attCount });
            });

            if (!myRecord && myUid) {
                myRecord = { userId: myUid, totalMocks: histTestsCount, totalAttempted: histAttemptedSum };
            }

            // STRICT RULE 2: Only show students with >= 2 CBT tests AND >= 200 attempted questions
            const qualifiedEntries = allEntries.filter(e =>
                (Number(e.totalMocks) || 0) >= LB_MIN_TESTS &&
                (Number(e.totalAttempted) || 0) >= LB_MIN_QUESTIONS
            );

            qualifiedEntries.sort((a, b) =>
                ((Number(b.bestScaledScore ?? b.bestScore) || 0) - (Number(a.bestScaledScore ?? a.bestScore) || 0)) ||
                ((Number(b.bestAccuracy) || 0) - (Number(a.bestAccuracy) || 0)) ||
                ((Number(a.bestTimeSec) || 99999) - (Number(b.bestTimeSec) || 99999))
            );

            const myTests = Number(myRecord?.totalMocks) || 0;
            const myAtt = Number(myRecord?.totalAttempted) || 0;
            const isMyQualified = myTests >= LB_MIN_TESTS && myAtt >= LB_MIN_QUESTIONS;
            const myIdx = qualifiedEntries.findIndex(e => e.userId === myUid);

            const testPct = Math.min(100, Math.round((myTests / LB_MIN_TESTS) * 100));
            const qPct = Math.min(100, Math.round((myAtt / LB_MIN_QUESTIONS) * 100));

            const myStatusCardHtml = isMyQualified && myIdx !== -1 ? `
                <div style="background:var(--accent-soft); border:1.5px solid var(--accent-border); border-radius:12px; padding:12px 14px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; text-align:left;">
                    <div>
                        <div style="font-size:10px; font-weight:900; color:var(--accent-primary); text-transform:uppercase;">✅ Qualified • Your Official CBT Standing</div>
                        <div style="font-size:15.5px; font-weight:900; color:var(--text-primary); margin-top:2px;">Rank #${myIdx + 1} of ${qualifiedEntries.length} • Best: ${qualifiedEntries[myIdx].bestScore}/${qualifiedEntries[myIdx].bestMaxMarks || bp.maxMarks}</div>
                    </div>
                    <div style="text-align:right; font-size:11.5px; font-weight:800; color:var(--status-info);">${_esc(qualifiedEntries[myIdx].bestAirBand || '')}</div>
                </div>
            ` : `
                <div style="background:var(--bg-elevated); border:1.5px solid var(--status-warning-border); border-left:4px solid var(--status-warning); border-radius:12px; padding:12px 14px; margin-bottom:14px; text-align:left;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
                        <span style="font-size:11px; font-weight:900; color:var(--status-warning); text-transform:uppercase;">🔒 Unlock Your Name on ${_esc(activeDisp)} CBT AIR Board</span>
                        <span style="font-size:11px; color:var(--text-secondary); font-weight:700;">Requires ≥ ${LB_MIN_TESTS} Tests &amp; ≥ ${LB_MIN_QUESTIONS} Qs</span>
                    </div>
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px;">
                        <div>
                            <div style="display:flex; justify-content:space-between; font-size:11px; font-weight:800; margin-bottom:4px;">
                                <span>CBT Tests</span>
                                <span style="color:${myTests >= LB_MIN_TESTS ? 'var(--status-success)' : 'var(--status-warning)'};">${myTests} / ${LB_MIN_TESTS}</span>
                            </div>
                            <div style="height:6px; background:var(--bg-track); border-radius:999px; overflow:hidden;"><div style="width:${testPct}%; height:100%; background:${myTests >= LB_MIN_TESTS ? 'var(--status-success)' : 'var(--accent-primary)'};"></div></div>
                        </div>
                        <div>
                            <div style="display:flex; justify-content:space-between; font-size:11px; font-weight:800; margin-bottom:4px;">
                                <span>Attempted Qs</span>
                                <span style="color:${myAtt >= LB_MIN_QUESTIONS ? 'var(--status-success)' : 'var(--status-warning)'};">${myAtt} / ${LB_MIN_QUESTIONS}</span>
                            </div>
                            <div style="height:6px; background:var(--bg-track); border-radius:999px; overflow:hidden;"><div style="width:${qPct}%; height:100%; background:${myAtt >= LB_MIN_QUESTIONS ? 'var(--status-success)' : 'var(--accent-primary)'};"></div></div>
                        </div>
                    </div>
                    <button type="button" class="cbt-btn cbt-btn-gold" style="padding:8px 14px; font-size:12px;" onclick="window.McqsCbtSimulator.launchOfficialExam('${activeExam.replace(/'/g, "\\'")}', '${activeDisp.replace(/'/g, "\\'")}')">🖥️ Attempt ${_esc(activeDisp)} CBT Mock Now &rarr;</button>
                </div>
            `;

            if (!qualifiedEntries.length) {
                rowsMount.innerHTML = `
                    ${myStatusCardHtml}
                    <div style="padding:20px 10px; text-align:center;">
                        <div style="font-size:34px; margin-bottom:6px;">🏅</div>
                        <h3 style="margin:0 0 5px 0; font-size:16px;">No Qualified Aspirants on ${_esc(activeDisp)} Board Yet</h3>
                        <p style="color:var(--text-secondary); font-size:12.5px; margin:0;">Complete <b>${LB_MIN_TESTS} CBT mock tests</b> and attempt at least <b>${LB_MIN_QUESTIONS} questions</b> to claim Rank #1!</p>
                    </div>`;
                return;
            }

            const rowsHtml = qualifiedEntries.slice(0, 50).map((r, i) => {
                const medal = i === 0 ? '🥇' : (i === 1 ? '🥈' : (i === 2 ? '🥉' : `#${i + 1}`));
                const isMe = r.userId === myUid;
                return `
                    <tr style="${isMe ? 'background:var(--accent-soft);' : ''}">
                        <td style="font-size:14px; font-weight:900; color:var(--accent-primary);">${medal}</td>
                        <td style="text-align:left; font-weight:800;">
                            <div>${_esc(r.userName || 'Aspirant')} ${isMe ? '<span style="color:var(--accent-primary); font-size:10.5px;">(You)</span>' : ''}</div>
                            <div style="font-size:10px; color:var(--text-secondary); font-weight:600;">${r.totalMocks} Tests • ${r.totalAttempted} Qs</div>
                        </td>
                        <td style="color:var(--status-success); font-weight:900;">${r.bestScore}<span style="font-size:10.5px; color:var(--text-secondary);">/${r.bestMaxMarks || bp.maxMarks}</span></td>
                        <td>${r.bestAccuracy || 0}%</td>
                        <td style="color:var(--status-info); font-size:11.5px; font-weight:800;">${_esc(r.bestAirBand || '-')}</td>
                    </tr>
                `;
            }).join('');

            rowsMount.innerHTML = `
                ${myStatusCardHtml}
                <div class="cbt-summary-table-wrap" style="margin:0;">
                    <table class="cbt-summary-table">
                        <thead>
                            <tr>
                                <th>Rank</th>
                                <th style="text-align:left;">Student</th>
                                <th>Best Score</th>
                                <th>Acc</th>
                                <th>Est. AIR</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                </div>
            `;
        } catch (err) {
            rowsMount.innerHTML = `<div style="padding:16px; color:var(--status-danger); font-size:12.5px;">⚠️ Could not load CBT Leaderboard (${_esc(err.message)}).</div>`;
        }
    }

    // ==========================================
    // OFFICIAL EXAM LAUNCH & INSTRUCTIONS SCREEN
    // ==========================================
    async function launchOfficialExam(examKey, displayName) {
        if (!_getActiveUser()) { _renderAuthLockScreen(); return; }
        _injectStyles();
        const mc = document.getElementById('dynamic-content');
        if (mc) {
            mc.innerHTML = `<div id="mcqsCbtRoot"><div class="cbt-intro-card" style="text-align:center; padding:38px 18px;">
                <div style="font-size:38px; margin-bottom:8px;">⚙️</div>
                <h2 style="margin:0 0 6px 0; font-size:19px;">Assembling Your Unique ${_esc(displayName)} CBT Paper...</h2>
                <p style="color:var(--text-secondary); font-size:12.5px; margin:0;">Applying official subject weightage, Easy/Med/Hard ratios &amp; excluding past correct questions...</p>
            </div></div>`;
        }

        try {
            const assembled = await _assembleOfficialCbtPaper(examKey, displayName);
            if (assembled.error === 'EMPTY_BANK') {
                mc.innerHTML = `<div id="mcqsCbtRoot"><div class="cbt-intro-card" style="text-align:center;">
                    <div style="font-size:40px; margin-bottom:8px;">📭</div>
                    <h2>No Questions Uploaded for ${_esc(displayName)} Yet</h2>
                    <button type="button" class="cbt-btn cbt-btn-gold" onclick="window.McqsCbtSimulator.mountRoute()">❮ Back to CBT Arena</button>
                </div></div>`;
                return;
            }
            if (assembled.error === 'ALL_MASTERED') {
                const escK = examKey.replace(/'/g, "\\'");
                const escD = displayName.replace(/'/g, "\\'");
                mc.innerHTML = `<div id="mcqsCbtRoot"><div class="cbt-intro-card" style="text-align:center;">
                    <div style="font-size:44px; margin-bottom:8px;">🎉</div>
                    <h2>100% of ${_esc(displayName)} Bank Mastered!</h2>
                    <p style="color:var(--text-secondary); font-size:13px; margin-bottom:18px;">You answered all <b>${assembled.uniqueBankCount}</b> uploaded questions correctly.</p>
                    <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
                        <button type="button" class="cbt-btn cbt-btn-gold" onclick="window.McqsCbtSimulator._resetMastery('${escK}', '${escD}')">🔄 Reset Pool</button>
                        <button type="button" class="cbt-btn" onclick="window.McqsCbtSimulator.mountRoute()">❮ Back</button>
                    </div>
                </div></div>`;
                return;
            }

            const bp = assembled.blueprint;
            _stopTimer();
            _state.config = {
                title: `${displayName} — Official NTA CBT Mock`,
                examKey, displayName, quizPath: `${examKey} > Official NTA CBT`,
                presetId: bp.id, presetLabel: bp.label, examType: bp.examType,
                durationMin: bp.durationMin, posMark: bp.posMark, negMark: bp.negMark,
                negOnNumerical: bp.negOnNumerical, officialFullQuestions: bp.totalQuestions, officialMaxMarks: bp.maxMarks
            };
            _state.assemblyMeta = assembled.meta;
            _state.questions = assembled.questions;
            _state.sections = assembled.sections;
            _state.activeSectionIdx = 0;
            _state.currentIndex = 0;
            _state.responses = {};
            _state.statuses = {};
            _state.timeSpent = {};
            _state.tabSwitches = 0;
            _state.questions.forEach(q => { _state.statuses[q.id] = 'not-visited'; });
            _state.totalDurationSeconds = bp.durationMin * 60;
            _state.remainingSeconds = _state.totalDurationSeconds;
            _state.lastResult = null;
            _state.paletteDrawerOpen = false;

            _renderInstructionsScreen();
        } catch (err) {
            if (typeof showNotification === 'function') showNotification('❌ CBT Assembly Error: ' + err.message);
            _renderHub();
        }
    }

    function _renderInstructionsScreen() {
        _state.phase = 'instructions';
        const mc = document.getElementById('dynamic-content');
        if (!mc || !_state.config) return;

        const cfg = _state.config;
        const meta = _state.assemblyMeta || {};
        const totalQ = _state.questions.length;
        const maxMarks = totalQ * cfg.posMark;

        const secChips = _state.sections.map(s =>
            `<span style="background:var(--bg-inset); border:1px solid var(--border-strong); padding:3px 9px; border-radius:7px; font-size:11.5px; font-weight:800;">${_esc(s.name)}: ${s.indices.length}${s.quota ? `/${s.quota}` : ''}Q</span>`
        ).join('');

        mc.innerHTML = `
            <div id="mcqsCbtRoot" class="page-transition">
                <div class="cbt-intro-card">
                    <div class="cbt-hub-top-bar">
                        <div class="cbt-intro-badge">🖥️ NTA CBT Briefing</div>
                        <button type="button" class="cbt-btn" style="padding:5px 11px; font-size:11.5px;" onclick="window.McqsCbtSimulator.mountRoute()">❮ Back</button>
                    </div>
                    <h1 style="margin:0 0 4px 0; font-size:clamp(18px, 2.5vw, 24px); font-weight:900;">${_esc(cfg.title)}</h1>
                    <div style="font-size:12px; color:var(--text-secondary);">${_esc(cfg.presetLabel)}</div>

                    <div class="cbt-meta-grid">
                        <div class="cbt-meta-box"><div class="cbt-meta-val" style="color:var(--accent-primary);">${totalQ}</div><div class="cbt-meta-lbl">Questions</div></div>
                        <div class="cbt-meta-box"><div class="cbt-meta-val" style="color:var(--status-info);">${cfg.durationMin}m</div><div class="cbt-meta-lbl">Timer</div></div>
                        <div class="cbt-meta-box"><div class="cbt-meta-val" style="color:var(--status-success);">${maxMarks}</div><div class="cbt-meta-lbl">Max Marks</div></div>
                        <div class="cbt-meta-box"><div class="cbt-meta-val" style="color:var(--status-warning);">+${cfg.posMark}/−${cfg.negMark}</div><div class="cbt-meta-lbl">Marking</div></div>
                    </div>

                    <div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:11px; padding:10px 12px; margin:10px 0; font-size:11.5px;">
                        <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:7px;">
                            <span style="background:var(--status-success-bg); color:var(--status-success); padding:2px 8px; border-radius:999px; font-weight:800;">🆕 Fresh: ${meta.freshCount ?? totalQ}</span>
                            <span style="background:var(--status-warning-bg); color:var(--status-warning); padding:2px 8px; border-radius:999px; font-weight:800;">🧬 Retry: ${meta.retryCount ?? 0}</span>
                            <span style="background:var(--bg-inset); color:var(--text-secondary); padding:2px 8px; border-radius:999px; font-weight:800;">🚫 Mastered Excluded: ${meta.masteredCount ?? 0}</span>
                        </div>
                        <div style="display:flex; flex-wrap:wrap; gap:5px;">${secChips}</div>
                    </div>

                    <div class="cbt-legend-grid">
                        <div class="cbt-legend-row"><span class="cbt-pal-chip st-not-visited">1</span><span><b>Not Visited</b></span></div>
                        <div class="cbt-legend-row"><span class="cbt-pal-chip st-not-answered">2</span><span><b>Not Answered</b> (0)</span></div>
                        <div class="cbt-legend-row"><span class="cbt-pal-chip st-answered">3</span><span><b>Answered</b> (+${cfg.posMark}/−${cfg.negMark})</span></div>
                        <div class="cbt-legend-row"><span class="cbt-pal-chip st-marked">4</span><span><b>Marked</b> (0 marks)</span></div>
                        <div class="cbt-legend-row" style="grid-column:1 / -1;"><span class="cbt-pal-chip st-answered-marked">5</span><span><b>Ans &amp; Marked</b> — <b style="color:var(--status-success);">Evaluated</b> per NTA rules.</span></div>
                    </div>

                    <label style="display:flex; align-items:flex-start; gap:10px; background:var(--bg-elevated); border:1px solid var(--border-strong); border-radius:11px; padding:10px 12px; cursor:pointer; font-size:12.5px; margin:12px 0 14px 0; user-select:none;">
                        <input type="checkbox" onchange="document.getElementById('cbtBeginBtn').disabled = !this.checked" style="width:17px; height:17px; accent-color:var(--accent-primary); margin-top:2px; flex-shrink:0;">
                        <span>I understand the NTA CBT rules and am ready to start the timed exam.</span>
                    </label>

                    <button type="button" id="cbtBeginBtn" class="cbt-btn cbt-btn-save-next" disabled onclick="window.McqsCbtSimulator._beginLiveExam()" style="width:100%; padding:12px 18px; font-size:14px;">🚀 I am ready to begin &rarr;</button>
                </div>
            </div>
        `;
        _syncChromeVisibility();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // ==========================================
    // ACTIVE EXAM WORKSPACE (ULTRA-COMPACT ON MOBILE)
    // ==========================================
    function _buildPaletteSidebarHtml(isDrawer) {
        const activeSec = _state.sections[_state.activeSectionIdx] || { name: 'All', indices: _state.questions.map((_, i) => i) };
        const ov = _getCountsForIndices(_state.questions.map((_, i) => i));
        const chipsHtml = activeSec.indices.map(globalIdx => {
            const q = _state.questions[globalIdx];
            const st = _state.statuses[q.id] || 'not-visited';
            return `<button type="button" class="cbt-pal-chip st-${st}${globalIdx === _state.currentIndex ? ' is-current' : ''}" onclick="window.McqsCbtSimulator._jumpTo(${globalIdx})">${globalIdx + 1}</button>`;
        }).join('');

        return `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                <div style="font-size:13px; font-weight:900;">📋 Question Palette</div>
                ${isDrawer ? `<button type="button" class="cbt-btn" style="padding:4px 10px; font-size:12px;" onclick="window.McqsCbtSimulator._togglePaletteDrawer(false)">✕ Close</button>` : `<span style="font-size:11px; color:var(--text-secondary); font-weight:700;">${ov.answered + ov.answeredMarked}/${ov.total} Done</span>`}
            </div>
            <div class="cbt-sidebar-stats">
                <div class="cbt-stat-mini"><span class="cbt-pal-chip st-answered">${ov.answered}</span><span>Answered</span></div>
                <div class="cbt-stat-mini"><span class="cbt-pal-chip st-not-answered">${ov.notAnswered}</span><span>Not Answered</span></div>
                <div class="cbt-stat-mini"><span class="cbt-pal-chip st-not-visited">${ov.notVisited}</span><span>Not Visited</span></div>
                <div class="cbt-stat-mini"><span class="cbt-pal-chip st-marked">${ov.marked}</span><span>Marked</span></div>
                <div class="cbt-stat-mini" style="grid-column:1 / -1;"><span class="cbt-pal-chip st-answered-marked">${ov.answeredMarked}</span><span>Ans &amp; Marked (Evaluated)</span></div>
            </div>
            <div style="font-size:11px; font-weight:800; color:var(--accent-primary); text-transform:uppercase; margin-bottom:8px;">Section: ${_esc(activeSec.name)} (${activeSec.indices.length} Qs)</div>
            <div class="cbt-palette-grid">${chipsHtml}</div>
            <button type="button" class="cbt-btn cbt-btn-submit" style="width:100%; padding:11px;" onclick="window.McqsCbtSimulator._openSubmitModal()">✅ Submit Exam</button>
        `;
    }

    function _renderExamWorkspace() {
        _injectStyles();
        const mc = document.getElementById('dynamic-content');
        const q = _state.questions[_state.currentIndex];
        if (!mc || !q) return;

        if (!_state.statuses[q.id] || _state.statuses[q.id] === 'not-visited') _state.statuses[q.id] = 'not-answered';
        const secHit = _state.sections.findIndex(s => s.indices.includes(_state.currentIndex));
        if (secHit !== -1) _state.activeSectionIdx = secHit;

        const cfg = _state.config;
        const total = _state.questions.length;
        const savedAns = _state.responses[q.id];
        const isNum = _isNumericalQuestion(q);
        const isBookmarked = Array.isArray(userBookmarks) && userBookmarks.includes(q.id);
        const allCounts = _getCountsForIndices(_state.questions.map((_, i) => i));
        const isMob = window.innerWidth <= 920;
        const effectiveFont = isMob ? Math.min(15.5, Math.max(12.5, _state.fontSizePx - 1.5)) : _state.fontSizePx;

        const secTabsHtml = _state.sections.map((sec, sIdx) => {
            const sc = _getCountsForIndices(sec.indices);
            return `<button type="button" class="cbt-sec-tab${sIdx === _state.activeSectionIdx ? ' active' : ''}" onclick="window.McqsCbtSimulator._switchSection(${sIdx})">
                <span>${_esc(sec.name)}</span><span class="cbt-sec-tab-count">${sc.answered + sc.answeredMarked}/${sc.total}</span>
            </button>`;
        }).join('');

        const answerHtml = isNum ? `
            <div class="cbt-num-box">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                    <span style="font-size:11px; font-weight:800; color:var(--accent-primary); text-transform:uppercase;">🔢 Numerical Answer</span>
                    <span style="font-size:10px; color:var(--text-secondary);">Tap keypad</span>
                </div>
                <input type="text" id="cbtNumericalInput" class="cbt-num-display" value="${_esc(savedAns ?? '')}" placeholder="Enter value..." ${isMob ? 'readonly' : 'inputmode="decimal"'} oninput="window.McqsCbtSimulator._onNumericalTyping(this.value)">
                <div class="cbt-num-pad-grid">
                    ${['7','8','9','4','5','6','1','2','3','-','0','.'].map(k => `<button type="button" class="cbt-num-key" onclick="window.McqsCbtSimulator._numPadPress('${k}')">${k}</button>`).join('')}
                    <button type="button" class="cbt-num-key key-action" style="grid-column:span 2;" onclick="window.McqsCbtSimulator._numPadPress('BACK')">⌫ Backspace</button>
                    <button type="button" class="cbt-num-key key-action" onclick="window.McqsCbtSimulator._numPadPress('CLR')">Clear</button>
                </div>
            </div>
        ` : `
            <div style="margin-top:8px;">
                ${['A', 'B', 'C', 'D'].map(opt => {
                    const txt = q.options?.[opt] || '';
                    if (!txt) return '';
                    return `<div class="quiz-option${savedAns === opt ? ' selected' : ''}" style="font-size:${effectiveFont}px;" onclick="window.McqsCbtSimulator._selectMcqOption('${opt}')">
                        <span class="q-opt-badge">${opt}</span>
                        <span id="cbtOptText_${opt}" style="flex:1;">${_san(txt)}</span>
                    </div>`;
                }).join('')}
            </div>
        `;

        const timerCls = _state.remainingSeconds <= 300 ? ' is-danger' : (_state.remainingSeconds <= 900 ? ' is-warn' : '');

        mc.innerHTML = `
            <div id="mcqsCbtRoot">
                <div class="cbt-topbar">
                    <div class="cbt-topbar-left">
                        <button type="button" class="cbt-btn" onclick="window.McqsCbtSimulator.requestExit()">❮ Exit</button>
                        <div class="cbt-hide-on-mobile" style="min-width:0;">
                            <div style="font-size:13.5px; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${_esc(cfg.title)}</div>
                            <div style="font-size:11px; color:var(--text-secondary);">+${cfg.posMark} / −${cfg.negMark} • Focus Switches: ${_state.tabSwitches}</div>
                        </div>
                    </div>
                    <div class="cbt-topbar-right">
                        <button type="button" class="cbt-btn cbt-hide-on-mobile" style="padding:5px 8px; font-size:11px;" onclick="window.McqsCbtSimulator._adjustFont(-1.5)">A−</button>
                        <button type="button" class="cbt-btn cbt-hide-on-mobile" style="padding:5px 8px; font-size:11px;" onclick="window.McqsCbtSimulator._adjustFont(1.5)">A+</button>
                        <button type="button" class="cbt-btn cbt-hide-on-mobile" style="padding:5px 8px; font-size:11px;" onclick="window.McqsCbtSimulator._toggleFullscreen()" title="Fullscreen">⛶</button>
                        <div id="cbtTimerPill" class="cbt-timer-pill${timerCls}"><span>⏱</span><span id="cbtTimerDisplay">${_formatClock(_state.remainingSeconds)}</span></div>
                        <button type="button" class="cbt-btn cbt-mobile-palette-btn" onclick="window.McqsCbtSimulator._togglePaletteDrawer(true)">📋 ${allCounts.answered + allCounts.answeredMarked}/${total}</button>
                        <button type="button" class="cbt-btn cbt-btn-submit" onclick="window.McqsCbtSimulator._openSubmitModal()">Submit</button>
                    </div>
                </div>

                <div class="cbt-section-tabs">${secTabsHtml}</div>

                <div class="cbt-main-layout">
                    <div class="cbt-question-pane">
                        <div class="cbt-q-head">
                            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                                <span style="background:var(--accent-primary); color:var(--accent-on-primary); font-weight:900; font-size:11.5px; padding:3px 9px; border-radius:7px;">Q.${_state.currentIndex + 1}/${total}</span>
                                <span style="background:var(--bg-elevated); border:1px solid var(--border-subtle); font-size:11px; font-weight:800; padding:3px 8px; border-radius:7px;">${_esc(q.__cbtSection)}</span>
                                <span style="background:${isNum ? 'var(--status-purple-bg)' : 'var(--status-info-bg)'}; color:${isNum ? 'var(--status-purple)' : 'var(--status-info)'}; font-size:10.5px; font-weight:800; padding:2px 8px; border-radius:999px;">${isNum ? 'Numerical' : 'MCQ'}</span>
                            </div>
                            <div style="display:flex; align-items:center; gap:5px;">
                                <button type="button" class="cbt-btn" style="padding:4px 9px; font-size:11px;" onclick="window.McqsCbtSimulator._speakByIndex(${_state.currentIndex}, false, this)" title="Listen to Question & Options">🔊</button>
                                <button type="button" class="cbt-btn" style="padding:4px 9px; font-size:11px; border-color:var(--accent-border); color:var(--accent-primary);" onclick="if(window.McqsScratchpad) window.McqsScratchpad.toggle('cbt_${String(q.id || '').replace(/'/g, "\\'")}')" title="Open Digital Rough Sheet">✏️ Rough</button>
                                <button type="button" class="cbt-btn ${isBookmarked ? 'bookmarked' : ''}" style="padding:4px 8px; font-size:11px;" onclick="window.McqsCbtSimulator._bookmarkCurrent()" title="${isBookmarked ? 'Saved in Bookmarks' : 'Save Bookmark'}">${isBookmarked ? '🔖✓' : '🔖'}</button>
                                <button type="button" class="cbt-btn" style="padding:4px 8px; font-size:11px;" onclick="window.McqsCbtSimulator._reportCurrent()">🚨</button>
                            </div>
                        </div>

                        ${typeof window.renderMcqsTrustBadgesHtml === 'function' ? window.renderMcqsTrustBadgesHtml(q) : ''}
                        <div class="quiz-question-text" id="cbtQuestionText" style="font-size:${effectiveFont}px;">${_san(q.question)}</div>
                        ${q.imageUrl ? `<img src="${_esc(q.imageUrl)}" class="quiz-image" onclick="if(typeof openStudentDiagramLightbox==='function') openStudentDiagramLightbox(this.src, 'Question Image')">` : ''}
                        ${answerHtml}

                        <div class="cbt-action-footer">
                            <div class="cbt-footer-sec-row">
                                <button type="button" class="cbt-btn" onclick="window.McqsCbtSimulator._prev()" ${_state.currentIndex === 0 ? 'disabled' : ''}>❮ Prev</button>
                                <button type="button" class="cbt-btn cbt-btn-clear" onclick="window.McqsCbtSimulator._clearResponse()">🧹 Clear</button>
                                <button type="button" class="cbt-btn cbt-btn-mark" onclick="window.McqsCbtSimulator._markForReviewAndNext()">🟣 Mark &amp; Next</button>
                            </div>
                            <button type="button" class="cbt-btn cbt-btn-save-next" onclick="window.McqsCbtSimulator._saveAndNext()">${_state.currentIndex === total - 1 ? '💾 Save Response' : '💾 Save &amp; Next &rarr;'}</button>
                        </div>
                    </div>

                    <div class="cbt-desktop-sidebar-wrap">
                        <div class="cbt-sidebar-palette" id="cbtDesktopSidebar">${_buildPaletteSidebarHtml(false)}</div>
                    </div>
                </div>

                <div id="cbtMobilePaletteDrawer" class="cbt-drawer-backdrop ${_state.paletteDrawerOpen ? 'open' : ''}" onclick="window.McqsCbtSimulator._togglePaletteDrawer(false)">
                    <div class="cbt-sidebar-palette" style="width:86vw; max-width:330px; height:100%; border-radius:16px 0 0 16px; position:relative; top:0; overflow-y:auto;" onclick="event.stopPropagation()">
                        ${_buildPaletteSidebarHtml(true)}
                    </div>
                </div>
            </div>
        `;

        _renderMath(document.getElementById('cbtQuestionText'));
        if (!isNum) ['A', 'B', 'C', 'D'].forEach(opt => _renderMath(document.getElementById('cbtOptText_' + opt)));
        _persistSession(true);
        _syncChromeVisibility();
    }

    function _sanitizeNumeric(raw) {
        let s = String(raw || '').replace(/[^0-9.\-]/g, '');
        if (s.indexOf('-') > 0) s = (s.startsWith('-') ? '-' : '') + s.replace(/-/g, '');
        else if (s.startsWith('-')) s = '-' + s.slice(1).replace(/-/g, '');
        const p = s.split('.');
        if (p.length > 2) s = p[0] + '.' + p.slice(1).join('');
        return s.slice(0, 12);
    }

    function _applyNumeric(cleanVal) {
        const q = _state.questions[_state.currentIndex];
        if (!q) return;
        const prevSt = _state.statuses[q.id];
        if (cleanVal === '') {
            delete _state.responses[q.id];
            _state.statuses[q.id] = (prevSt === 'marked' || prevSt === 'answered-marked') ? 'marked' : 'not-answered';
        } else {
            _state.responses[q.id] = cleanVal;
            if (cleanVal !== '-' && cleanVal !== '.') {
                _state.statuses[q.id] = (prevSt === 'marked' || prevSt === 'answered-marked') ? 'answered-marked' : 'answered';
            }
        }
        const inp = document.getElementById('cbtNumericalInput');
        if (inp && inp.value !== cleanVal) inp.value = cleanVal;
        const desk = document.getElementById('cbtDesktopSidebar');
        if (desk) desk.innerHTML = _buildPaletteSidebarHtml(false);
        const drawer = document.querySelector('#cbtMobilePaletteDrawer .cbt-sidebar-palette');
        if (drawer) drawer.innerHTML = _buildPaletteSidebarHtml(true);
        _persistSession(true);
    }

    // ==========================================
    // SUBMIT MODAL, SCORING & LEADERBOARD SYNC
    // ==========================================
    function _openSubmitModal() {
        _recordCurrentQuestionTime();
        _state.paletteDrawerOpen = false;
        document.getElementById('cbtSubmitConfirmModal')?.remove();

        let rowsHtml = '';
        const tot = { total: 0, answered: 0, notAnswered: 0, marked: 0, answeredMarked: 0, notVisited: 0 };
        _state.sections.forEach(sec => {
            const c = _getCountsForIndices(sec.indices);
            Object.keys(tot).forEach(k => { tot[k] += c[k]; });
            rowsHtml += `<tr><td style="text-align:left; font-weight:800;">${_esc(sec.name)}</td><td>${c.total}</td><td style="color:var(--status-success);">${c.answered}</td><td style="color:var(--status-danger);">${c.notAnswered}</td><td style="color:var(--status-purple);">${c.marked}</td><td style="color:#a855f7;">${c.answeredMarked}</td><td style="color:var(--text-secondary);">${c.notVisited}</td></tr>`;
        });

        const modal = document.createElement('div');
        modal.id = 'cbtSubmitConfirmModal';
        modal.className = 'cbt-modal-overlay';
        modal.onclick = () => modal.remove();
        modal.innerHTML = `
            <div class="cbt-modal-card" onclick="event.stopPropagation()">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
                    <h2 style="margin:0; font-size:18px; font-weight:900;">📋 Confirm Submission</h2>
                    <span class="cbt-timer-pill" style="font-size:11.5px; padding:4px 9px;">⏱ ${_formatClock(_state.remainingSeconds)} left</span>
                </div>
                <p style="margin:0 0 10px 0; font-size:12px; color:var(--text-secondary);"><b>Answered</b> + <b>Ans &amp; Marked</b> (${tot.answered + tot.answeredMarked} Qs) are evaluated.</p>
                <div class="cbt-summary-table-wrap">
                    <table class="cbt-summary-table">
                        <thead><tr><th style="text-align:left;">Section</th><th>Total</th><th>Ans</th><th>Not Ans</th><th>Marked</th><th>Ans+Mark</th><th>Unvisited</th></tr></thead>
                        <tbody>${rowsHtml}<tr style="background:var(--bg-elevated); font-weight:900;"><td style="text-align:left;">TOTAL</td><td>${tot.total}</td><td style="color:var(--status-success);">${tot.answered}</td><td style="color:var(--status-danger);">${tot.notAnswered}</td><td style="color:var(--status-purple);">${tot.marked}</td><td style="color:#a855f7;">${tot.answeredMarked}</td><td style="color:var(--text-secondary);">${tot.notVisited}</td></tr></tbody>
                    </table>
                </div>
                <div style="display:flex; gap:10px; justify-content:flex-end; flex-wrap:wrap; margin-top:12px;">
                    <button type="button" class="cbt-btn" onclick="document.getElementById('cbtSubmitConfirmModal').remove()">❮ Return</button>
                    <button type="button" class="cbt-btn cbt-btn-save-next" style="padding:10px 18px;" onclick="window.McqsCbtSimulator._confirmFinalSubmit()">✅ Final Submit</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    }

    async function _finalizeAndScoreExam(isAutoSubmit = false) {
        _recordCurrentQuestionTime();
        _stopTimer();
        document.getElementById('cbtSubmitConfirmModal')?.remove();
        _clearSavedSession();
        if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});

        _state.phase = 'scorecard';
        const mc = document.getElementById('dynamic-content');
        if (mc) mc.innerHTML = `<div id="mcqsCbtRoot"><div class="cbt-intro-card" style="text-align:center; padding:38px 18px;"><h2>📊 Computing NTA Scorecard &amp; Updating CBT AIR Board...</h2></div></div>`;

        const cfg = _state.config;
        let score = 0, correctCount = 0, wrongCount = 0, skippedCount = 0, totalTimeC = 0, totalTimeW = 0;
        const subjectBreakdown = {};
        const sectionStats = [];
        const attemptedIds = [];
        const evalMap = {};

        _state.sections.forEach(sec => {
            const sStat = { name: sec.name, total: sec.indices.length, correct: 0, wrong: 0, skipped: 0, marks: 0, timeSec: 0 };
            sec.indices.forEach(idx => {
                const q = _state.questions[idx];
                const rawAns = _state.responses[q.id];
                const st = _state.statuses[q.id] || 'not-visited';
                const hasAns = rawAns !== undefined && rawAns !== null && String(rawAns).trim() !== '' && rawAns !== '-' && rawAns !== '.';
                const isEvaluated = hasAns && (st === 'answered' || st === 'answered-marked' || isAutoSubmit);
                const tSec = Math.floor((_state.timeSpent[q.id] || 0) / 1000);
                sStat.timeSec += tSec;
                if (!subjectBreakdown[sec.name]) subjectBreakdown[sec.name] = { attempts: 0, correct: 0, total: 0 };
                subjectBreakdown[sec.name].total++;

                if (isEvaluated) {
                    attemptedIds.push(q.id);
                    subjectBreakdown[sec.name].attempts++;
                    const isCorr = _evaluateAnswer(q, rawAns);
                    if (isCorr) {
                        score += cfg.posMark; sStat.marks += cfg.posMark; sStat.correct++; correctCount++; totalTimeC += tSec; subjectBreakdown[sec.name].correct++;
                        evalMap[q.id] = { evaluated: true, isCorrect: true, marks: cfg.posMark, uAns: rawAns, status: st };
                    } else {
                        const neg = _isNumericalQuestion(q) ? (cfg.negOnNumerical ? cfg.negMark : 0) : cfg.negMark;
                        score -= neg; sStat.marks -= neg; sStat.wrong++; wrongCount++; totalTimeW += tSec;
                        evalMap[q.id] = { evaluated: true, isCorrect: false, marks: -neg, uAns: rawAns, status: st };
                    }
                } else {
                    sStat.skipped++; skippedCount++;
                    evalMap[q.id] = { evaluated: false, isCorrect: false, marks: 0, uAns: null, status: st };
                }
            });
            sectionStats.push(sStat);
        });

        const totalQuestions = _state.questions.length;
        const maxMarks = totalQuestions * cfg.posMark;
        const attemptedNow = correctCount + wrongCount;
        const accuracy = attemptedNow > 0 ? Math.round((correctCount / attemptedNow) * 100) : 0;
        const avgTimeCorrect = correctCount > 0 ? Math.round(totalTimeC / correctCount) : 0;
        const avgTimeWrong = wrongCount > 0 ? Math.round(totalTimeW / wrongCount) : 0;
        const totalTimeTaken = Math.max(1, _state.totalDurationSeconds - _state.remainingSeconds);
        const timeStr = _formatDuration(totalTimeTaken);
        const rankInfo = _computeRankPrediction(score, totalQuestions, cfg);

        _state.lastResult = {
            score, maxMarks, accuracy, correctCount, wrongCount, skippedCount, totalQuestions,
            avgTimeCorrect, avgTimeWrong, totalTimeTaken, timeStr, sectionStats, subjectBreakdown,
            evalMap, rankInfo, isAutoSubmit, tabSwitches: _state.tabSwitches
        };

        const prevHist = await _loadCbtHistory(cfg.examKey);
        const cSet = new Set(prevHist.correctIds || []);
        const wSet = new Set(prevHist.wrongIds || []);
        const sSet = new Set(prevHist.skippedIds || []);
        _state.questions.forEach(q => {
            const ev = evalMap[q.id];
            if (!ev || !ev.evaluated) {
                if (!cSet.has(q.id) && !wSet.has(q.id)) sSet.add(q.id);
            } else if (ev.isCorrect) {
                cSet.add(q.id); wSet.delete(q.id); sSet.delete(q.id);
            } else {
                wSet.add(q.id); cSet.delete(q.id); sSet.delete(q.id);
            }
        });
        const newAttemptRec = {
            score, maxMarks, accuracy, correctCount, wrongCount, skippedCount, totalQuestions, timeStr,
            airBand: rankInfo ? rankInfo.airBand : `${accuracy}% Acc`,
            percentileBand: rankInfo ? rankInfo.percentileBand : '',
            completedAtMs: Date.now()
        };
        const updatedAttempts = [newAttemptRec, ...(prevHist.attempts || [])].slice(0, 25);
        await _saveCbtHistory(cfg.examKey, {
            correctIds: Array.from(cSet),
            wrongIds: Array.from(wSet),
            skippedIds: Array.from(sSet),
            attempts: updatedAttempts
        });

        const activeUser = _getActiveUser();
        if (activeUser && typeof db !== 'undefined') {
            try {
                const cbtLbId = `${encodeURIComponent(cfg.examKey)}__${activeUser.uid}`;
                const lbRef = db.collection('cbt_leaderboards').doc(cbtLbId);
                const prevDoc = await lbRef.get().catch(() => null);
                const prevData = (prevDoc && prevDoc.exists) ? prevDoc.data() : null;
                const scaledScoreNow = rankInfo ? rankInfo.scaledScore : score;
                const prevBestScaled = prevData ? Number(prevData.bestScaledScore ?? prevData.bestScore ?? -9999) : -9999;
                const isNewBest = !prevData || scaledScoreNow > prevBestScaled || (scaledScoreNow === prevBestScaled && accuracy > (prevData.bestAccuracy || 0));

                await lbRef.set({
                    userId: activeUser.uid,
                    userName: activeUser.displayName || activeUser.email || 'Student',
                    examKey: cfg.examKey,
                    examLabel: cfg.displayName,
                    bestScore: isNewBest ? score : prevData.bestScore,
                    bestMaxMarks: isNewBest ? maxMarks : (prevData.bestMaxMarks || maxMarks),
                    bestScaledScore: isNewBest ? scaledScoreNow : prevBestScaled,
                    bestAccuracy: isNewBest ? accuracy : (prevData.bestAccuracy || accuracy),
                    bestTimeSec: isNewBest ? totalTimeTaken : (prevData.bestTimeSec || totalTimeTaken),
                    bestAirBand: isNewBest ? (rankInfo?.airBand || '') : (prevData.bestAirBand || ''),
                    bestPercentileBand: isNewBest ? (rankInfo?.percentileBand || '') : (prevData.bestPercentileBand || ''),
                    lastScore: score,
                    totalMocks: firebase.firestore.FieldValue.increment(1),
                    totalAttempted: prevData && prevData.totalAttempted !== undefined
                        ? firebase.firestore.FieldValue.increment(attemptedNow)
                        : Math.max(attemptedNow, updatedAttempts.reduce((sum, a) => sum + (Number(a.correctCount) || 0) + (Number(a.wrongCount) || 0), 0)),
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                }, { merge: true });
            } catch (e) {}

            try {
                await db.collection('leaderboards').add({
                    userId: activeUser.uid, userName: activeUser.displayName || activeUser.email || 'Student',
                    quizPath: cfg.quizPath, examCategory: cfg.examKey, mode: 'cbt',
                    score, accuracy, attemptedQuestions: attemptedNow, totalQuestions,
                    correctCount, wrongCount, skippedCount, timeTakenSeconds: totalTimeTaken, timeStr,
                    avgTimeCorrect, avgTimeWrong, subjectBreakdown, timestamp: firebase.firestore.FieldValue.serverTimestamp()
                });
            } catch (e) {}
        }

        if (typeof window.recordMcqsSrsBatch === 'function') {
            const cbtSrsEntries = [];
            _state.questions.forEach(q => {
                const ev = evalMap[q.id];
                if (ev && ev.evaluated) {
                    cbtSrsEntries.push({ id: q.id, isCorrect: Boolean(ev.isCorrect), path: q.path || cfg.quizPath });
                }
            });
            if (cbtSrsEntries.length > 0) window.recordMcqsSrsBatch(cbtSrsEntries);
        }

        if (typeof window.recordDailyStreakProgress === 'function' && attemptedIds.length > 0) {
            try { await window.recordDailyStreakProgress(attemptedIds, true); } catch (e) {}
        }
        if (window.McqsStudyPlanner && typeof window.McqsStudyPlanner.logTestSession === 'function') {
            const cbtLogItems = [];
            _state.questions.forEach(q => {
                const ev = evalMap[q.id];
                if (ev && ev.evaluated) cbtLogItems.push({ id: q.id, isCorrect: Boolean(ev.isCorrect) });
            });
            window.McqsStudyPlanner.logTestSession({ items: cbtLogItems, correct: correctCount, wrong: wrongCount, focusSec: totalTimeTaken });
        }
        if (window.McqsQuestionTelemetry && typeof window.McqsQuestionTelemetry.recordBatch === 'function') {
            const cbtTel = [];
            _state.questions.forEach(q => {
                const ev = evalMap[q.id];
                if (ev && ev.evaluated) {
                    cbtTel.push({
                        id: q.id,
                        isCorrect: Boolean(ev.isCorrect),
                        pickedOption: q.questionType === 'numerical' ? '' : String(ev.uAns || ''),
                        timeSec: Math.round((Number(_state.timeSpent?.[q.id]) || 0) / 1000),
                        path: q.path || _state.config?.quizPath || '',
                        level: q.level || ''
                    });
                }
            });
            window.McqsQuestionTelemetry.recordBatch(cbtTel);
        }

        _renderScorecard();
    }

    function _renderScorecard() {
        _state.phase = 'scorecard';
        const mc = document.getElementById('dynamic-content');
        const res = _state.lastResult;
        const cfg = _state.config;
        if (!mc || !res) return;

        const r = res.rankInfo;
        const rankHtml = r ? `
            <div class="cbt-air-banner">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
                    <span style="font-size:10.5px; font-weight:900; color:var(--accent-primary); text-transform:uppercase;">🏆 Estimated National Standing — ${_esc(r.examLabel)}</span>
                    <span style="background:var(--bg-card); border:1px solid ${r.tierColor}; color:${r.tierColor}; padding:2px 9px; border-radius:999px; font-size:10.5px; font-weight:800;">${_esc(r.tierLabel)}</span>
                </div>
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:10px;">
                    <div style="background:var(--bg-card); border:1px solid var(--border-subtle); border-radius:10px; padding:10px 12px;">
                        <div style="font-size:10px; color:var(--text-secondary); font-weight:800; text-transform:uppercase;">Estimated AIR</div>
                        <div style="font-size:19px; font-weight:900; margin-top:3px;">${_esc(r.airBand)}</div>
                    </div>
                    <div style="background:var(--bg-card); border:1px solid var(--border-subtle); border-radius:10px; padding:10px 12px;">
                        <div style="font-size:10px; color:var(--text-secondary); font-weight:800; text-transform:uppercase;">Estimated Percentile</div>
                        <div style="font-size:19px; font-weight:900; color:${r.tierColor}; margin-top:3px;">${_esc(r.percentileBand)}</div>
                    </div>
                </div>
            </div>
        ` : '';

        const secRows = res.sectionStats.map(s => {
            const att = s.correct + s.wrong;
            const acc = att > 0 ? Math.round((s.correct / att) * 100) : 0;
            return `<tr><td style="text-align:left; font-weight:800;">${_esc(s.name)}</td><td>${s.total}</td><td style="color:var(--status-success);">${s.correct}</td><td style="color:var(--status-danger);">${s.wrong}</td><td style="color:var(--accent-primary); font-weight:900;">${s.marks}</td><td>${acc}%</td></tr>`;
        }).join('');

        let cbtForensicsHtml = '';
        if (window.McqsForensics && Array.isArray(_state.questions) && _state.questions.length > 0) {
            const cbtAnalysis = window.McqsForensics.analyzeSession(
                _state.questions,
                (q) => res.evalMap[q.id] || { evaluated: false, isCorrect: false },
                _state.timeSpent || {},
                { posMark: cfg.posMark || 4, negMark: cfg.negMark ?? 1 }
            );
            cbtForensicsHtml = window.McqsForensics.renderPanelHtml(cbtAnalysis, { onFilterClick: 'window.McqsCbtSimulator._renderReview' });
        }

        mc.innerHTML = `
            <div id="mcqsCbtRoot" class="page-transition">
                <div class="cbt-intro-card" style="max-width:960px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                        <div class="cbt-intro-badge">🏁 NTA CBT Scorecard${res.isAutoSubmit ? ' (Auto-Submitted)' : ''}</div>
                        <span style="font-size:11.5px; color:var(--text-secondary); font-weight:700;">⏱ ${_esc(res.timeStr)}</span>
                    </div>
                    <h1 style="margin:6px 0; font-size:21px; font-weight:900;">${_esc(cfg.title)}</h1>
                    <div class="cbt-meta-grid">
                        <div class="cbt-meta-box" style="border-color:var(--accent-border);"><div class="cbt-meta-val" style="color:var(--accent-primary); font-size:21px;">${res.score}<span style="font-size:12px; color:var(--text-secondary);">/${res.maxMarks}</span></div><div class="cbt-meta-lbl">Score</div></div>
                        <div class="cbt-meta-box"><div class="cbt-meta-val" style="color:var(--status-info); font-size:21px;">${res.accuracy}%</div><div class="cbt-meta-lbl">Accuracy</div></div>
                        <div class="cbt-meta-box"><div class="cbt-meta-val" style="color:var(--status-success);">✔ ${res.correctCount}</div><div class="cbt-meta-lbl">Mastered</div></div>
                        <div class="cbt-meta-box"><div class="cbt-meta-val" style="color:var(--status-danger);">✖ ${res.wrongCount}</div><div class="cbt-meta-lbl">Wrong</div></div>
                        <div class="cbt-meta-box"><div class="cbt-meta-val" style="color:var(--text-secondary);">⏭ ${res.skippedCount}</div><div class="cbt-meta-lbl">Skipped</div></div>
                    </div>
                    ${rankHtml}
                    ${cbtForensicsHtml}
                    <div class="cbt-summary-table-wrap">
                        <table class="cbt-summary-table">
                            <thead><tr><th style="text-align:left;">Section</th><th>Qs</th><th>Right</th><th>Wrong</th><th>Marks</th><th>Acc</th></tr></thead>
                            <tbody>${secRows}</tbody>
                        </table>
                    </div>
                    <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:14px;">
                        <button type="button" class="cbt-btn cbt-btn-save-next" style="flex:1.8; min-width:155px; padding:11px 14px;" onclick="window.McqsCbtSimulator._renderReview('all')">📚 Solutions</button>
                        <button type="button" class="cbt-btn" style="flex:1.3; min-width:150px; background:linear-gradient(135deg,#16a34a,#15803d); color:#fff; border:none;" onclick="window.McqsCbtSimulator._shareScorecardPng()">📸 Share PNG</button>
                        <button type="button" class="cbt-btn cbt-btn-gold" style="flex:1; min-width:120px;" onclick="window.McqsCbtSimulator.openLeaderboard('${cfg.examKey.replace(/'/g, "\\'")}')">🏆 AIR Board</button>
                        <button type="button" class="cbt-btn" style="flex:0.8; min-width:95px;" onclick="window.McqsCbtSimulator.mountRoute()">🖥️ Hub</button>
                    </div>
                </div>
            </div>
        `;
        _syncChromeVisibility();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function _renderReview(filterMode = 'all') {
        _state.phase = 'review';
        _state.reviewFilter = filterMode;
        const mc = document.getElementById('dynamic-content');
        const res = _state.lastResult;
        if (!mc || !res) return;

        const qCounts = { q_perfect: 0, q_overtime: 0, q_silly: 0, q_trap: 0 };
        const qBucketById = {};
        _state.questions.forEach(q => {
            const ev = res.evalMap[q.id] || { evaluated: false, isCorrect: false };
            const sec = Math.round((_state.timeSpent[q.id] || 0) / 1000);
            const bk = window.McqsForensics ? window.McqsForensics.classifyQuestion(ev.evaluated, ev.isCorrect, sec) : 'conceptual';
            qBucketById[q.id] = { bk, sec };
            if (qCounts['q_' + bk] !== undefined) qCounts['q_' + bk]++;
        });

        const numCount = _state.questions.filter(_isNumericalQuestion).length;
        const markedCount = _state.questions.filter(q => _state.statuses[q.id] === 'marked' || _state.statuses[q.id] === 'answered-marked').length;
        const tabs = [
            { id: 'all', lbl: `All (${_state.questions.length})` },
            { id: 'wrong', lbl: `Wrong (${res.wrongCount})` },
            { id: 'skipped', lbl: `Skipped (${res.skippedCount})` },
            { id: 'marked', lbl: `Marked (${markedCount})` }
        ];
        if (qCounts.q_silly > 0) tabs.push({ id: 'q_silly', lbl: `🤦 Silly (${qCounts.q_silly})` });
        if (qCounts.q_trap > 0) tabs.push({ id: 'q_trap', lbl: `🕳️ Traps (${qCounts.q_trap})` });
        if (qCounts.q_overtime > 0) tabs.push({ id: 'q_overtime', lbl: `🐢 Overtime (${qCounts.q_overtime})` });
        if (qCounts.q_perfect > 0) tabs.push({ id: 'q_perfect', lbl: `⚡ Perfect (${qCounts.q_perfect})` });
        if (numCount > 0) tabs.push({ id: 'numerical', lbl: `Numericals (${numCount})` });

        let itemsHtml = '';
        let shown = 0;
        _state.questions.forEach((q, idx) => {
            const ev = res.evalMap[q.id] || { evaluated: false, isCorrect: false, marks: 0, uAns: null, status: 'not-visited' };
            const qb = qBucketById[q.id] || { bk: 'skipped', sec: 0 };
            const isNum = _isNumericalQuestion(q);
            if (filterMode === 'wrong' && (!ev.evaluated || ev.isCorrect)) return;
            if (filterMode === 'skipped' && ev.evaluated) return;
            if (filterMode === 'marked' && ev.status !== 'marked' && ev.status !== 'answered-marked') return;
            if (filterMode === 'numerical' && !isNum) return;
            if (filterMode.startsWith('q_') && ('q_' + qb.bk) !== filterMode) return;
            shown++;

            const badge = ev.isCorrect ? `<span class="q-review-badge is-correct">✅ +${ev.marks}</span>`
                : (!ev.evaluated ? `<span class="q-review-badge is-skipped">⏭ 0</span>` : `<span class="q-review-badge is-wrong">❌ ${ev.marks}</span>`);
            const quadBadge = (ev.evaluated && window.McqsMistakeBook)
                ? window.McqsMistakeBook.getQuadrantBadgeHtml(qb.bk, qb.sec)
                : '';

            const ansBlock = isNum ? `
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:10px;">
                    <div class="cbt-meta-box" style="text-align:left;"><div style="font-size:10px; color:var(--text-secondary); font-weight:800;">YOUR VALUE</div><div style="font-size:15px; font-weight:900; color:${ev.evaluated ? (ev.isCorrect ? 'var(--status-success)' : 'var(--status-danger)') : 'var(--text-secondary)'}; margin-top:2px;">${ev.evaluated ? _esc(ev.uAns) : 'Skipped'}</div></div>
                    <div class="cbt-meta-box" style="text-align:left; border-color:var(--status-success-border);"><div style="font-size:10px; color:var(--text-secondary); font-weight:800;">ANSWER</div><div style="font-size:15px; font-weight:900; color:var(--status-success); margin-top:2px;">${_esc(q.numericalAnswer)}${Number(q.numericalTolerance) > 0 ? ` (±${_esc(q.numericalTolerance)})` : ''}</div></div>
                </div>
            ` : `
                <div style="display:grid; grid-template-columns:1fr; gap:6px; margin-bottom:10px;">
                    ${['A', 'B', 'C', 'D'].map(opt => {
                        const txt = q.options?.[opt] || '';
                        if (!txt) return '';
                        const isCorr = Array.isArray(q.correctAnswers) && q.correctAnswers.includes(opt);
                        const isSel = ev.evaluated && ev.uAns === opt;
                        return `<div class="${isCorr ? 'q-review-opt is-correct' : (isSel ? 'q-review-opt is-wrong' : 'q-review-opt')}"><span style="font-weight:900; font-size:12px;">${opt}</span><span style="flex:1;">${_san(txt)}</span></div>`;
                    }).join('')}
                </div>
            `;

            const showTagger = (!ev.isCorrect || (window.McqsMistakeBook && window.McqsMistakeBook.getEntry(q.id)));
            const taggerHtml = (showTagger && window.McqsMistakeBook)
                ? window.McqsMistakeBook.renderInlineTaggerHtml(q, { path: q.path || _state.config?.quizPath || '', userAnswer: ev.uAns || '', quadrant: qb.bk, timeSec: qb.sec })
                : '';

            itemsHtml += `
                <div class="review-item">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
                        <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                            <span style="color:var(--text-secondary); font-size:11.5px; font-weight:800;">Q${idx + 1} • ${_esc(q.__cbtSection)} • ${qb.sec}s</span>
                            ${quadBadge}
                        </div>
                        ${badge}
                    </div>
                    ${typeof window.renderMcqsTrustBadgesHtml === 'function' ? window.renderMcqsTrustBadgesHtml(q) : ''}
                    <div style="font-weight:600; font-size:14px; margin-bottom:10px;">${_san(q.question)}</div>
                    ${q.imageUrl ? `<img src="${_esc(q.imageUrl)}" style="max-height:150px; border-radius:8px; margin-bottom:10px; display:block; cursor:zoom-in;" onclick="if(typeof openStudentDiagramLightbox==='function') openStudentDiagramLightbox(this.src, 'Question Image')">` : ''}
                    ${ansBlock}
                    <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                        <button type="button" class="cbt-btn" style="padding:6px 11px; font-size:11.5px;" onclick="if(typeof toggleViewAnswer==='function') toggleViewAnswer('cbtSol_${q.id}')">👁 Explanation</button>
                        <button type="button" class="cbt-btn" style="padding:6px 11px; font-size:11.5px;" onclick="window.McqsCbtSimulator._speakByIndex(${idx}, true, this)">🔊 Read Full</button>
                        <button type="button" onclick="window.McqsCbtSimulator._askAiByIndex(${idx})" style="padding:7px 13px; border-radius:9px; border:none; cursor:pointer; font-family:inherit; font-size:11.5px; font-weight:900; background:${(ev.evaluated && !ev.isCorrect) ? 'linear-gradient(135deg, #7c3aed, #2563eb)' : 'rgba(124,58,237,0.16)'}; color:${(ev.evaluated && !ev.isCorrect) ? '#fff' : '#c084fc'};">
                            ${(ev.evaluated && !ev.isCorrect) ? '✨ Ask AI Why I Got This Wrong' : '✨ Ask AI Tutor'}
                        </button>
                    </div>
                    <div id="cbtSol_${q.id}" class="quiz-explanation"><div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;"><strong style="color:var(--status-warning);">Explanation:</strong><button type="button" onclick="if(window.McqsVoiceTTS) window.McqsVoiceTTS.toggleElement('cbtExpBody_${q.id}', this)" style="background:var(--bg-elevated); border:1px solid var(--border-strong); color:var(--text-primary); border-radius:999px; padding:3px 10px; font-size:11px; font-weight:800; cursor:pointer; font-family:inherit;">🔊 Listen</button></div><div id="cbtExpBody_${q.id}">${_san(q.explanation || 'No explanation provided.')}</div></div>
                    ${taggerHtml}
                </div>
            `;
        });

        mc.innerHTML = `
            <div id="mcqsCbtRoot" class="page-transition">
                <div class="cbt-intro-card" style="max-width:960px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
                        <h2 style="margin:0; font-size:18px; font-weight:900;">📚 Detailed NTA Solutions &amp; Forensics</h2>
                        <div style="display:flex; gap:6px; flex-wrap:wrap;">
                            <button type="button" class="cbt-btn" onclick="if(typeof window.openMistakeNotebook==='function') window.openMistakeNotebook()">📓 Mistake Book</button>
                            <button type="button" class="cbt-btn" onclick="window.McqsCbtSimulator._renderScorecard()">❮ Scorecard</button>
                            <button type="button" class="cbt-btn" onclick="window.McqsCbtSimulator.mountRoute()">🖥️ Hub</button>
                        </div>
                    </div>
                    <div class="review-tabs">${tabs.map(t => `<button type="button" class="review-tab-btn ${filterMode === t.id ? 'active' : ''}" onclick="window.McqsCbtSimulator._renderReview('${t.id}')">${t.lbl}</button>`).join('')}</div>
                    <div>${shown > 0 ? itemsHtml : '<p style="text-align:center; color:var(--text-secondary); padding:22px;">No questions match this filter.</p>'}</div>
                </div>
            </div>
        `;
        _renderMath(document.getElementById('mcqsCbtRoot'));
        _syncChromeVisibility();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function mountRoute() {
        if (!_getActiveUser()) {
            const mc = document.getElementById('dynamic-content');
            if (typeof _bootSequenceComplete !== 'undefined' && !_bootSequenceComplete && mc) {
                mc.innerHTML = `<div id="mcqsCbtRoot"><div class="cbt-intro-card" style="text-align:center; padding:36px;"><div style="color:var(--accent-primary); font-weight:800;">🔐 Verifying your account...</div></div></div>`;
                return;
            }
            _renderAuthLockScreen();
            return;
        }
        if (_state.phase === 'exam' && _state.questions.length > 0) { _renderExamWorkspace(); return; }
        _state.phase = 'hub';
        _renderHub();
    }

    function resumeSavedSession() {
        if (!_getActiveUser()) { _renderAuthLockScreen(); return; }
        const saved = _readSavedSession();
        if (!saved) { _renderHub(); return; }
        _stopTimer();
        _state.config = saved.config;
        _state.assemblyMeta = saved.assemblyMeta || null;
        _state.questions = saved.questions;
        _state.sections = saved.sections;
        _state.activeSectionIdx = saved.activeSectionIdx || 0;
        _state.currentIndex = Math.min(saved.questions.length - 1, Math.max(0, saved.currentIndex || 0));
        _state.responses = saved.responses || {};
        _state.statuses = saved.statuses || {};
        _state.timeSpent = saved.timeSpent || {};
        _state.tabSwitches = saved.tabSwitches || 0;
        _state.totalDurationSeconds = saved.totalDurationSeconds || ((saved.config?.durationMin || 180) * 60);
        _state.remainingSeconds = Math.max(10, saved.remainingSeconds || _state.totalDurationSeconds);
        _state.phase = 'exam';
        _startTimer();
        _renderExamWorkspace();
    }

    function pauseAndPersistForExit() {
        if (_state.phase === 'exam') { _recordCurrentQuestionTime(); _persistSession(true); }
        _stopTimer();
        _state.phase = 'hub';
        _state.paletteDrawerOpen = false;
        document.getElementById('cbtSubmitConfirmModal')?.remove();
        if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    }

    window.McqsCbtSimulator = {
        __version: '4.1.3',
        mountRoute,
        launchOfficialExam,
        switchHubTab: (tab) => { _state.hubTab = tab; _renderHub(); },
        selectLeaderboardExam: (examKey) => { _state.leaderboardExam = examKey; _state.hubTab = 'leaderboard'; _renderHub(); },
        openLeaderboard: (examKey) => { if (examKey) _state.leaderboardExam = examKey; _state.hubTab = 'leaderboard'; _state.phase = 'hub'; _renderHub(); },
        resumeSavedSession,
        discardSavedSession: () => { _clearSavedSession(); _renderHub(); },
        pauseAndPersistForExit,
        requestExit: () => {
            if (_state.phase === 'exam') {
                if (typeof window.openQuizExitConfirmModal === 'function') window.openQuizExitConfirmModal();
                else if (confirm('Pause and exit this CBT exam? Your remaining time and answers are auto-saved.')) { pauseAndPersistForExit(); _renderHub(); }
            } else { _renderHub(); }
        },
        isExamRunning: () => _state.phase === 'exam',
        isCbtScreenActive: () => _state.phase === 'exam' || _state.phase === 'instructions',
        _resetMastery: _resetExamCbtMastery,
        _beginLiveExam: () => {
            if (!_state.questions.length) return;
            _state.phase = 'exam'; _state.currentIndex = 0; _state.activeSectionIdx = 0;
            _startTimer(); _renderExamWorkspace(); window.scrollTo({ top: 0, behavior: 'smooth' });
        },
        _selectMcqOption: (opt) => {
            const q = _state.questions[_state.currentIndex]; if (!q) return;
            _state.responses[q.id] = opt;
            const p = _state.statuses[q.id];
            _state.statuses[q.id] = (p === 'marked' || p === 'answered-marked') ? 'answered-marked' : 'answered';
            _renderExamWorkspace();
        },
        _onNumericalTyping: (val) => _applyNumeric(_sanitizeNumeric(val)),
        _numPadPress: (key) => {
            const q = _state.questions[_state.currentIndex]; if (!q) return;
            let c = _state.responses[q.id] !== undefined ? String(_state.responses[q.id]) : '';
            if (key === 'CLR') c = '';
            else if (key === 'BACK') c = c.slice(0, -1);
            else if (key === '-') c = c.startsWith('-') ? c.slice(1) : ('-' + c);
            else if (key === '.') c = c.includes('.') ? c : (c === '' || c === '-' ? c + '0.' : c + '.');
            else c += key;
            _applyNumeric(_sanitizeNumeric(c));
        },
        _clearResponse: () => {
            const q = _state.questions[_state.currentIndex]; if (!q) return;
            delete _state.responses[q.id]; _state.statuses[q.id] = 'not-answered'; _renderExamWorkspace();
        },
        _saveAndNext: () => {
            const q = _state.questions[_state.currentIndex]; if (!q) return;
            const v = _state.responses[q.id];
            const ok = v !== undefined && v !== null && String(v).trim() !== '' && v !== '-' && v !== '.';
            _state.statuses[q.id] = ok ? 'answered' : 'not-answered';
            if (_state.currentIndex < _state.questions.length - 1) window.McqsCbtSimulator._jumpTo(_state.currentIndex + 1);
            else { _renderExamWorkspace(); if (typeof showNotification === 'function') showNotification('✅ Last question saved! Click Submit when ready.'); }
        },
        _markForReviewAndNext: () => {
            const q = _state.questions[_state.currentIndex]; if (!q) return;
            const v = _state.responses[q.id];
            const ok = v !== undefined && v !== null && String(v).trim() !== '' && v !== '-' && v !== '.';
            _state.statuses[q.id] = ok ? 'answered-marked' : 'marked';
            if (_state.currentIndex < _state.questions.length - 1) window.McqsCbtSimulator._jumpTo(_state.currentIndex + 1);
            else _renderExamWorkspace();
        },
        _prev: () => { if (_state.currentIndex > 0) window.McqsCbtSimulator._jumpTo(_state.currentIndex - 1); },
        _jumpTo: (idx) => {
            if (idx < 0 || idx >= _state.questions.length) return;
            _recordCurrentQuestionTime(); _state.currentIndex = idx; _state.paletteDrawerOpen = false;
            _renderExamWorkspace(); window.scrollTo({ top: 0, behavior: 'smooth' });
        },
        _switchSection: (sIdx) => {
            const sec = _state.sections[sIdx]; if (!sec || !sec.indices.length) return;
            _state.activeSectionIdx = sIdx; window.McqsCbtSimulator._jumpTo(sec.indices[0]);
        },
        _togglePaletteDrawer: (open) => {
            _state.paletteDrawerOpen = Boolean(open);
            const d = document.getElementById('cbtMobilePaletteDrawer'); if (d) d.classList.toggle('open', _state.paletteDrawerOpen);
        },
        _adjustFont: (delta) => {
            _state.fontSizePx = Math.min(21, Math.max(13, _state.fontSizePx + delta));
            _renderExamWorkspace();
        },
        _toggleFullscreen: () => {
            if (!document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
            else if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
        },
        _bookmarkCurrent: () => {
            const q = _state.questions[_state.currentIndex];
            if (q && typeof bookmarkQuestion === 'function') { bookmarkQuestion(q.id); setTimeout(() => { if (_state.phase === 'exam') _renderExamWorkspace(); }, 180); }
        },
        _reportCurrent: () => {
            const q = _state.questions[_state.currentIndex];
            if (q && typeof openReportModal === 'function') openReportModal(q.id, q.question || '', q.path || _state.config?.quizPath || '');
        },
        _openSubmitModal,
        _confirmFinalSubmit: () => _finalizeAndScoreExam(false),
        _renderScorecard,
        _renderReview,
        _askAiByIndex: (idx) => {
            const q = _state.questions[idx];
            if (!q || typeof window.askAiAboutQuestion !== 'function') return;
            const ev = _state.lastResult?.evalMap?.[q.id] || { evaluated: false, isCorrect: false, uAns: null };
            window.askAiAboutQuestion(q, ev.evaluated ? ev.uAns : null, { quizPath: _state.config?.quizPath || '', isCorrect: ev.isCorrect });
        },
        _speakByIndex: (idx, includeFull = false, btnEl = null) => {
            const q = _state.questions[idx];
            if (!q || !window.McqsVoiceTTS) return;
            window.McqsVoiceTTS.speakQuestion(q, {
                includeOptions: true,
                includeAnswer: Boolean(includeFull),
                includeExplanation: Boolean(includeFull),
                btnEl
            });
        },
        _shareScorecardPng: () => {
            const res = _state.lastResult;
            const cfg = _state.config;
            if (!res || !cfg || !window.McqsShareCards) return;
            window.McqsShareCards.shareQuizScorecard({
                title: cfg.title || 'NTA CBT Mock Scorecard',
                score: res.score,
                maxMarks: res.maxMarks,
                accuracy: res.accuracy,
                correct: res.correctCount,
                wrong: res.wrongCount,
                skipped: res.skippedCount,
                timeStr: res.timeStr,
                badgeText: 'OFFICIAL NTA CBT SCORECARD',
                airBand: res.rankInfo ? res.rankInfo.airBand : ''
            });
        }
    };
})();