// ==========================================
// 7. DEDICATED NTA CBT ARENA, SMART PAPER GENERATOR, ZERO-REPEAT MASTERY & AIR LEADERBOARD
//    Phase 4 — Milestone 4.1 (Lazy-loaded on demand via window.loadCbtModule())
// ==========================================
(function initMcqsCbtSimulatorV2() {
    if (window.McqsCbtSimulator && window.McqsCbtSimulator.__version === '4.1.2') return;

    const CBT_MATH_DELIMS = [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\(', right: '\\)', display: false },
        { left: '\\[', right: '\\]', display: true }
    ];

    // Verified 2025-2026 NTA Official Exam Blueprints (Fixed Questions, Time, Weightage & Difficulty Ratios)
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
        phase: 'hub', // 'hub' | 'instructions' | 'exam' | 'scorecard' | 'review'
        hubTab: 'tests', // 'tests' | 'leaderboard'
        leaderboardExam: '',
        leaderboardCache: {},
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
        fontSizePx: 15.5,
        reviewFilter: 'all',
        lastResult: null,
        paletteDrawerOpen: false
    };

    // Track tab switches gently during live CBT exam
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

        // Sort NEET first, JEE second, then alphabetical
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
            sections: [] // Built dynamically from exam subjects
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
    // PER-USER ZERO-REPEAT CBT MASTERY HISTORY (LOCAL + FIRESTORE)
    // ==========================================
    function _readLocalHistoryMap() {
        try {
            return JSON.parse(localStorage.getItem(_getHistoryStorageKey()) || '{}');
        } catch (e) { return {}; }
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

        // Mastered correct questions override wrong/skipped
        corrSet.forEach(id => { wrongSet.delete(id); skipSet.delete(id); });
        wrongSet.forEach(id => skipSet.delete(id));

        // Merge attempts deduplicated by completedAtMs
        const attMap = new Map();
        [...(localRec.attempts || []), ...(cloudRec?.attempts || [])].forEach(a => {
            if (a && a.completedAtMs) attMap.set(a.completedAtMs, a);
        });
        const attempts = Array.from(attMap.values())
            .sort((a, b) => (b.completedAtMs || 0) - (a.completedAtMs || 0))
            .slice(0, 20);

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
            attempts: (record.attempts || []).slice(0, 20),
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
            } catch (e) {
                console.warn('CBT history cloud sync skipped:', e.message);
            }
        }
    }

    async function _resetExamCbtMastery(examKey, displayName) {
        if (!confirm(`Reset your CBT Mastery History for ${displayName}?\n\nThis will allow previously mastered questions to appear in new CBT mocks again. Your leaderboard best rank stays safe.`)) {
            return;
        }
        const curr = await _loadCbtHistory(examKey);
        await _saveCbtHistory(examKey, {
            correctIds: [],
            wrongIds: [],
            skippedIds: [],
            attempts: curr.attempts || []
        });
        if (typeof showNotification === 'function') showNotification(`🔄 ${displayName} CBT question pool reset! All questions are fresh again.`);
        _renderHub();
    }

    // ==========================================
    // SMART OFFICIAL NTA PAPER GENERATOR
    // (Fixed Exam Weightage + Real Easy/Med/Hard Ratio + 0% Previous Correct + Retry Wrong/Skipped + Fresh)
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

        // Prefer non-Mixed copies so exact Easy/Medium/Hard difficulty labels are preserved during deduplication
        const isMixedLeaf = (p) => String(p || '').split(' > ').pop().replace(/^\d+\.\s*/, '').trim().toLowerCase() === 'mixed';
        const sortedPool = [...rawPool].sort((a, b) => Number(isMixedLeaf(a.path)) - Number(isMixedLeaf(b.path)));

        const corrIdSet = new Set(history.correctIds || []);
        const wrongIdSet = new Set(history.wrongIds || []);
        const skipIdSet = new Set(history.skippedIds || []);

        // Build mastered signature set so duplicate copies of already-mastered questions are also strictly excluded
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

            // STRICT RULE 5: Never include previous CBT correct questions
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

        if (uniqueBank.length === 0) {
            return { error: 'EMPTY_BANK', uniqueBankCount: 0, masteredCount: 0 };
        }
        if (eligible.length === 0) {
            return { error: 'ALL_MASTERED', uniqueBankCount: uniqueBank.length, masteredCount: uniqueBank.length };
        }

        // Build section definitions (official blueprint or dynamic equal-weight subjects for future exams)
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

        // Bucket eligible questions into blueprint sections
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
                // Split generic Biology evenly between Botany & Zoology
                const botIdx = sectionBuckets.findIndex(b => b.def.name === 'Botany');
                const zooIdx = sectionBuckets.findIndex(b => b.def.name === 'Zoology');
                const targetIdx = (bioSplitToggle++ % 2 === 0) ? botIdx : zooIdx;
                if (targetIdx !== -1) {
                    sectionBuckets[targetIdx].items.push(q);
                    placed = true;
                }
            }
            if (!placed) {
                for (let i = 0; i < sectionBuckets.length; i++) {
                    if (sectionBuckets[i].def.match.test(subjStr)) {
                        sectionBuckets[i].items.push(q);
                        placed = true;
                        break;
                    }
                }
            }
            if (!placed) overflowItems.push(q);
        });

        // Helper: Pick N questions from a pool respecting Easy/Medium/Hard ratio + ~35% Retry (Wrong -> Skipped) / ~65% Fresh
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

            const retryCap = Math.min(
                poolItems.filter(x => x.__cbtPriority !== 'fresh').length,
                Math.round(maxPick * 0.35)
            );

            const picked = [];
            const pickedIds = new Set();
            let retryPicked = 0;

            const popByDiff = (queuesObj, preferredDiff) => {
                const order = preferredDiff === 'easy' ? ['easy', 'mixed', 'medium', 'hard']
                    : (preferredDiff === 'hard' ? ['hard', 'mixed', 'medium', 'easy'] : ['medium', 'mixed', 'easy', 'hard']);
                for (const dk of order) {
                    while (queuesObj[dk].length > 0) {
                        const cand = queuesObj[dk].pop();
                        if (!pickedIds.has(cand.id)) {
                            pickedIds.add(cand.id);
                            return cand;
                        }
                    }
                }
                return null;
            };

            // Pass 1: Fill up to retryCap using Wrong -> Skipped matching difficulty ratios
            for (const dKey of diffOrder) {
                const dRetryTarget = Math.min(diffTargets[dKey], Math.ceil(retryCap * (diffRatio[dKey] || 0.33)));
                for (let k = 0; k < dRetryTarget && retryPicked < retryCap && picked.length < maxPick; k++) {
                    const q = popByDiff(wrongQ, dKey) || popByDiff(skipQ, dKey);
                    if (q) {
                        picked.push(q);
                        retryPicked++;
                        diffTargets[dKey] = Math.max(0, diffTargets[dKey] - 1);
                    } else break;
                }
            }

            // Pass 2: Fill remaining difficulty targets with Brand-New Fresh questions
            for (const dKey of diffOrder) {
                for (let k = 0; k < diffTargets[dKey] && picked.length < maxPick; k++) {
                    const q = popByDiff(freshQ, dKey);
                    if (q) picked.push(q);
                    else break;
                }
            }

            // Pass 3: Spillover if any difficulty or priority bucket ran short (Fresh -> Wrong -> Skipped)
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
                const mcqTarget = Math.max(0, def.quota - pickedNums.length);
                const pickedMcqs = pickSmartQuestionsFromPool(mcqPool, mcqTarget, def.diffRatio);
                // Section A (MCQs) first, Section B (Numericals) second — authentic NTA JEE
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
            if (indices.length > 0) {
                sections.push({ name: def.name, quota: def.quota, indices, color: def.color });
            }
        });

        // If overflow items exist and exam still under targetTotal, add them under General/Extra section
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
        const freshCount = orderedQuestions.length - retryCount;
        const diffBreakdown = {
            easy: orderedQuestions.filter(q => q.__cbtDiff === 'easy').length,
            medium: orderedQuestions.filter(q => q.__cbtDiff === 'medium').length,
            hard: orderedQuestions.filter(q => q.__cbtDiff === 'hard').length,
            mixed: orderedQuestions.filter(q => q.__cbtDiff === 'mixed').length
        };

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
                freshCount,
                diffBreakdown
            }
        };
    }

    // ==========================================
    // CALIBRATED 2025-2026 NTA AIR & PERCENTILE BAND ESTIMATOR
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
    // STYLES (AUTO-ADAPTS TO DARK PC/APP & WHITE MOBILE WEBSITE)
    // ==========================================
    function _injectStyles() {
        if (document.getElementById('mcqs-cbt-simulator-styles-v2')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-cbt-simulator-styles-v2';
        st.textContent = `
            #mcqsCbtRoot { width: 100%; max-width: 1360px; margin: 0 auto; box-sizing: border-box; color: var(--text-primary); }
            .cbt-hub-header {
                background: var(--bg-card); border: 1.5px solid var(--accent-border); border-radius: 18px;
                padding: 20px 22px; margin-bottom: 18px; box-shadow: var(--shadow-card);
            }
            :root[data-theme="dark"] .cbt-hub-header {
                background: linear-gradient(145deg, rgba(253,184,19,0.12) 0%, #0b101d 55%, rgba(37,99,235,0.14) 100%);
            }
            :root[data-theme="light"] .cbt-hub-header {
                background: linear-gradient(145deg, #eff6ff 0%, #ffffff 60%, #fffbeb 100%);
                border-color: #93c5fd;
            }
            .cbt-hub-tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 14px; }
            .cbt-hub-tab-btn {
                padding: 9px 16px; border-radius: 10px; font-size: 13px; font-weight: 800; cursor: pointer;
                background: var(--bg-inset); color: var(--text-secondary); border: 1px solid var(--border-strong);
                display: inline-flex; align-items: center; gap: 7px; font-family: inherit; transition: 0.16s ease;
            }
            .cbt-hub-tab-btn.active {
                background: var(--accent-primary); color: var(--accent-on-primary); border-color: var(--accent-primary);
                box-shadow: 0 5px 16px var(--accent-glow);
            }
            .cbt-exam-cards-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 16px; margin-bottom: 18px; }
            .cbt-exam-hub-card {
                background: var(--bg-card); border: 1.5px solid var(--border-strong); border-radius: 18px;
                padding: 20px; box-shadow: var(--shadow-card); display: flex; flex-direction: column; justify-content: space-between; gap: 14px;
            }
            .cbt-weight-bar { display: flex; height: 8px; border-radius: 999px; overflow: hidden; gap: 2px; background: var(--bg-track); margin: 8px 0; }
            .cbt-intro-card {
                background: var(--bg-card); border: 1.5px solid var(--accent-border); border-radius: 18px;
                padding: 24px; max-width: 920px; margin: 8px auto 24px auto; box-shadow: var(--shadow-card);
            }
            .cbt-intro-badge {
                display: inline-flex; align-items: center; gap: 7px; background: var(--accent-soft); color: var(--accent-primary);
                border: 1px solid var(--accent-border); padding: 4px 12px; border-radius: 999px; font-size: 11px;
                font-weight: 900; letter-spacing: 0.4px; text-transform: uppercase; margin-bottom: 10px;
            }
            .cbt-meta-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(135px, 1fr)); gap: 10px; margin: 14px 0; }
            .cbt-meta-box { background: var(--bg-elevated); border: 1px solid var(--border-subtle); border-radius: 12px; padding: 11px 10px; text-align: center; }
            .cbt-meta-val { font-size: 18px; font-weight: 900; color: var(--text-primary); }
            .cbt-meta-lbl { font-size: 10.5px; font-weight: 700; color: var(--text-secondary); margin-top: 3px; text-transform: uppercase; }
            .cbt-legend-grid {
                display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px;
                background: var(--bg-elevated); border: 1px solid var(--border-subtle); border-radius: 12px; padding: 14px; margin: 14px 0;
            }
            .cbt-legend-row { display: flex; align-items: center; gap: 10px; font-size: 12.5px; color: var(--text-primary); font-weight: 600; }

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
                display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap;
                background: var(--bg-card); border: 1.5px solid var(--border-strong); border-radius: 14px;
                padding: 10px 14px; margin-bottom: 12px; box-shadow: var(--shadow-card);
            }
            .cbt-timer-pill {
                display: inline-flex; align-items: center; gap: 7px; padding: 6px 14px; border-radius: 999px;
                font-size: 15px; font-weight: 900; font-variant-numeric: tabular-nums;
                background: var(--status-info-bg); color: var(--status-info); border: 1.5px solid var(--status-info-border);
            }
            .cbt-timer-pill.is-warn { background: var(--status-warning-bg); color: var(--status-warning); border-color: var(--status-warning-border); }
            .cbt-timer-pill.is-danger { background: var(--status-danger-bg); color: var(--status-danger); border-color: var(--status-danger-border); animation: cbtTimerPulse 1s infinite alternate; }
            @keyframes cbtTimerPulse { 0% { transform: scale(1); } 100% { transform: scale(1.04); } }

            .cbt-section-tabs { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 6px; margin-bottom: 12px; scrollbar-width: thin; }
            .cbt-sec-tab {
                background: var(--bg-card); border: 1.5px solid var(--border-subtle); color: var(--text-secondary);
                border-radius: 10px; padding: 8px 14px; font-size: 12.5px; font-weight: 800; white-space: nowrap;
                cursor: pointer; display: inline-flex; align-items: center; gap: 8px; font-family: inherit;
            }
            .cbt-sec-tab.active { background: var(--accent-soft); border-color: var(--accent-primary); color: var(--text-primary); box-shadow: 0 4px 14px var(--accent-glow); }
            .cbt-sec-tab-count { font-size: 10.5px; padding: 2px 7px; border-radius: 999px; background: var(--bg-inset); color: var(--text-secondary); }
            .cbt-sec-tab.active .cbt-sec-tab-count { background: var(--accent-primary); color: var(--accent-on-primary); }

            .cbt-main-layout { display: grid; grid-template-columns: minmax(0, 1fr) 310px; gap: 16px; align-items: start; }
            .cbt-question-pane { background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 16px; padding: 18px 20px; box-shadow: var(--shadow-card); min-width: 0; }
            .cbt-q-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; padding-bottom: 12px; margin-bottom: 14px; border-bottom: 1px solid var(--border-subtle); }
            .cbt-sidebar-palette { background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 16px; padding: 14px; box-shadow: var(--shadow-card); position: sticky; top: 14px; }
            .cbt-sidebar-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-bottom: 12px; padding-bottom: 12px; border-bottom: 1px solid var(--border-subtle); }
            .cbt-stat-mini { display: flex; align-items: center; gap: 7px; font-size: 11px; font-weight: 700; color: var(--text-secondary); }
            .cbt-stat-mini .cbt-pal-chip { width: 24px; height: 24px; min-width: 24px; font-size: 10.5px; cursor: default; }
            .cbt-palette-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; max-height: 330px; overflow-y: auto; padding: 4px 2px 8px 2px; margin-bottom: 12px; }
            .cbt-palette-grid .cbt-pal-chip { width: 100%; height: 36px; }

            /* JEE Virtual Keypad */
            .cbt-num-box { background: var(--bg-elevated); border: 1.5px solid var(--border-strong); border-radius: 14px; padding: 16px; max-width: 340px; margin: 12px 0; }
            .cbt-num-display {
                width: 100%; background: var(--bg-inset); border: 2px solid var(--accent-primary); border-radius: 10px;
                padding: 12px 14px; font-size: 20px; font-weight: 900; letter-spacing: 1px; color: var(--text-primary);
                text-align: right; margin-bottom: 12px; box-sizing: border-box; outline: none; font-family: ui-monospace, Menlo, monospace;
            }
            .cbt-num-pad-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
            .cbt-num-key { height: 44px; border-radius: 10px; background: var(--bg-card); border: 1px solid var(--border-strong); color: var(--text-primary); font-size: 17px; font-weight: 800; cursor: pointer; font-family: inherit; }
            .cbt-num-key:hover { border-color: var(--accent-primary); background: var(--accent-soft); }
            .cbt-num-key.key-action { font-size: 12.5px; background: var(--status-danger-bg); color: var(--status-danger); border-color: var(--status-danger-border); }

            /* Buttons & Modals */
            .cbt-action-footer { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 9px; margin-top: 20px; padding-top: 14px; border-top: 1px solid var(--border-subtle); }
            .cbt-btn {
                border-radius: 10px; padding: 10px 15px; font-size: 12.5px; font-weight: 800; cursor: pointer;
                border: 1px solid var(--border-strong); background: var(--bg-inset); color: var(--text-primary);
                display: inline-flex; align-items: center; justify-content: center; gap: 6px; font-family: inherit; white-space: nowrap; transition: 0.14s ease;
            }
            .cbt-btn:disabled { opacity: 0.45; cursor: not-allowed; }
            .cbt-btn:hover:not(:disabled) { transform: translateY(-1px); }
            .cbt-btn-save-next { background: linear-gradient(135deg, #10b981, #059669); color: #fff; border: none; box-shadow: 0 5px 16px rgba(16,185,129,0.3); }
            .cbt-btn-mark { background: linear-gradient(135deg, #7c3aed, #6d28d9); color: #fff; border: none; }
            .cbt-btn-clear { background: var(--status-danger-bg); color: var(--status-danger); border-color: var(--status-danger-border); }
            .cbt-btn-submit { background: linear-gradient(135deg, #2563eb, #1d4ed8); color: #fff; border: none; box-shadow: 0 5px 16px rgba(37,99,235,0.32); }
            .cbt-btn-gold { background: linear-gradient(135deg, #fdb813, #f59e0b); color: #000; border: none; box-shadow: 0 5px 16px rgba(253,184,19,0.32); }
            :root[data-theme="light"] .cbt-btn-gold { background: linear-gradient(135deg, #2563eb, #1d4ed8); color: #fff; box-shadow: 0 5px 16px rgba(37,99,235,0.28); }

            .cbt-mobile-palette-btn { display: none; }
            .cbt-drawer-backdrop { display: none; position: fixed; inset: 0; background: rgba(5,8,17,0.72); backdrop-filter: blur(5px); z-index: 99990; justify-content: flex-end; }
            .cbt-drawer-backdrop.open { display: flex; }
            .cbt-modal-overlay { position: fixed; inset: 0; background: rgba(5,8,17,0.8); backdrop-filter: blur(8px); z-index: 99995; display: flex; align-items: center; justify-content: center; padding: 16px; box-sizing: border-box; }
            .cbt-modal-card { width: 100%; max-width: 700px; max-height: 88vh; overflow-y: auto; background: var(--bg-card); border: 1.5px solid var(--accent-border); border-radius: 18px; padding: 22px; box-shadow: var(--shadow-dropdown); color: var(--text-primary); }
            .cbt-summary-table-wrap { overflow-x: auto; border: 1px solid var(--border-subtle); border-radius: 12px; margin: 14px 0; }
            .cbt-summary-table { width: 100%; border-collapse: collapse; font-size: 12.5px; text-align: center; min-width: 480px; }
            .cbt-summary-table th { background: var(--bg-elevated); color: var(--text-secondary); font-weight: 800; padding: 10px 8px; border-bottom: 1px solid var(--border-subtle); }
            .cbt-summary-table td { padding: 10px 8px; border-bottom: 1px solid var(--border-subtle); color: var(--text-primary); font-weight: 700; }
            .cbt-summary-table tr:last-child td { border-bottom: none; }
            .cbt-air-banner { background: linear-gradient(145deg, rgba(253,184,19,0.14), rgba(56,189,248,0.1)); border: 1.5px solid var(--accent-border); border-radius: 16px; padding: 18px; margin: 16px 0; text-align: left; }

            @media (max-width: 920px) {
                .cbt-main-layout { grid-template-columns: 1fr; }
                .cbt-desktop-sidebar-wrap { display: none; }
                .cbt-mobile-palette-btn { display: inline-flex; }
                .cbt-question-pane { padding: 14px; }
                .cbt-intro-card, .cbt-hub-header, .cbt-exam-hub-card { padding: 16px; }
                .cbt-exam-cards-grid { grid-template-columns: 1fr; }
                .cbt-action-footer { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
                .cbt-action-footer .cbt-btn-save-next { grid-column: 1 / -1; height: 44px; font-size: 14px; }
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
    // SIGN-IN LOCK SCREEN (REQUIREMENT #2)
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
                <div class="cbt-intro-card" style="max-width:560px; text-align:center; padding:34px 22px;">
                    <div style="font-size:48px; margin-bottom:10px;">🔐 🖥️</div>
                    <div class="cbt-intro-badge">Signed-In Students Only</div>
                    <h1 style="margin:0 0 10px 0; font-size:23px; font-weight:900;">Sign In to Enter All-India NTA CBT Arena</h1>
                    <p style="color:var(--text-secondary); font-size:13.5px; line-height:1.65; margin:0 0 18px 0;">
                        To enforce <b>zero-repeat question mastery</b> across your mock tests, save crash-recovery progress, and rank you on the <b>CBT All-India Rank (AIR) Leaderboard</b>, please sign in with Google.
                    </p>
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; text-align:left; margin-bottom:22px; font-size:12px;">
                        <div class="cbt-meta-box" style="text-align:left;"><b>✔ Official NEET &amp; JEE</b><br><span style="color:var(--text-secondary);">180Q / 75Q exact weightage</span></div>
                        <div class="cbt-meta-box" style="text-align:left;"><b>✔ Zero Repeat Mastery</b><br><span style="color:var(--text-secondary);">Excludes past correct Qs</span></div>
                        <div class="cbt-meta-box" style="text-align:left;"><b>✔ Real NTA Difficulty</b><br><span style="color:var(--text-secondary);">Easy, Med &amp; Hard balance</span></div>
                        <div class="cbt-meta-box" style="text-align:left;"><b>✔ Dedicated AIR Board</b><br><span style="color:var(--text-secondary);">Official CBT rank tracking</span></div>
                    </div>
                    <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
                        <button type="button" class="cbt-btn cbt-btn-gold" style="padding:12px 24px; font-size:14px;" onclick="if(typeof showAuthModal==='function') showAuthModal(); else if(typeof signInWithGoogle==='function') signInWithGoogle();">🔑 Sign In with Google</button>
                        <button type="button" class="cbt-btn" onclick="goHome()">❮ Return Home</button>
                    </div>
                </div>
            </div>
        `;
        _syncChromeVisibility();
    }

    // ==========================================
    // DEDICATED NTA CBT ARENA HUB (TESTS TAB + AIR LEADERBOARD TAB)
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
            <div style="background:var(--status-warning-bg); border:1.5px solid var(--status-warning-border); border-left:5px solid var(--status-warning); border-radius:14px; padding:14px 16px; margin-bottom:16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                <div>
                    <div style="font-size:11px; font-weight:900; color:var(--status-warning); text-transform:uppercase;">🔄 Interrupted CBT Exam Saved</div>
                    <div style="font-size:14px; font-weight:800; color:var(--text-primary); margin-top:2px;">${_esc(savedSession.config?.title || 'NTA CBT Exam')} — ${_formatClock(savedSession.remainingSeconds)} Remaining</div>
                </div>
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                    <button type="button" class="cbt-btn cbt-btn-save-next" style="padding:8px 15px;" onclick="window.McqsCbtSimulator.resumeSavedSession()">▶️ Resume Now</button>
                    <button type="button" class="cbt-btn cbt-btn-clear" style="padding:8px 12px;" onclick="window.McqsCbtSimulator.discardSavedSession()">🗑️ Discard</button>
                </div>
            </div>
        ` : '';

        mc.innerHTML = `
            <div id="mcqsCbtRoot" class="page-transition">
                <div class="cbt-hub-header">
                    <div class="mcqs-crumb-bar" style="margin-bottom:10px;">
                        <span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span>
                        <span style="color:var(--text-muted-soft);">›</span>
                        <span class="mcqs-crumb-pill active">🖥️ All-India NTA CBT Arena</span>
                    </div>

                    <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:12px;">
                        <div>
                            <div class="cbt-intro-badge" style="margin-bottom:6px;">🖥️ Official NTA CBT Simulation Engine</div>
                            <h1 style="margin:0; font-size:clamp(21px, 2.8vw, 29px); font-weight:900; color:var(--text-primary); line-height:1.18;">All-India NTA CBT Mock Test Arena</h1>
                            <p style="margin:5px 0 0 0; font-size:13px; color:var(--text-secondary); max-width:720px; line-height:1.5;">
                                Welcome, <b style="color:var(--text-primary);">${_esc(firstName)}</b>. Fixed official exam timers, authentic subject weightages, real Easy/Med/Hard distributions, and <b>zero repeated correct questions</b>.
                            </p>
                        </div>
                        <button type="button" class="cbt-btn" onclick="goHome()">❮ Back to Home</button>
                    </div>

                    <div class="cbt-hub-tabs">
                        <button type="button" class="cbt-hub-tab-btn ${_state.hubTab === 'tests' ? 'active' : ''}" onclick="window.McqsCbtSimulator.switchHubTab('tests')">🖥️ Official CBT Mock Tests</button>
                        <button type="button" class="cbt-hub-tab-btn ${_state.hubTab === 'leaderboard' ? 'active' : ''}" onclick="window.McqsCbtSimulator.switchHubTab('leaderboard')">🏆 CBT AIR Leaderboard</button>
                    </div>
                </div>

                ${resumeBannerHtml}

                <div id="cbtHubBodyMount">
                    <div class="cbt-exam-hub-card" style="text-align:center; padding:36px;">
                        <div style="color:var(--accent-primary); font-weight:800;">⚙️ Loading your CBT mastery history &amp; exam blueprints...</div>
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
            mount.innerHTML = `<div class="cbt-exam-hub-card" style="text-align:center; padding:36px;"><h3>No Competitive CBT Exams Found</h3><p style="color:var(--text-secondary);">Board and GK categories are excluded from NTA CBT Mode. Add NEET or JEE topics in Admin Panel to activate them here.</p></div>`;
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
                ? bp.sections.map(s => `<span style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-left:3px solid ${s.color}; padding:4px 9px; border-radius:7px; font-size:11.5px; font-weight:800; color:var(--text-primary);">${s.name}: ${s.quota}Q${s.numericalQuota ? ` (${s.numericalQuota} Num)` : ''}</span>`).join('')
                : `<span style="background:var(--bg-elevated); border:1px solid var(--border-subtle); padding:4px 9px; border-radius:7px; font-size:11.5px; font-weight:800;">Balanced Multi-Subject Weightage</span>`;

            const weightBar = bp.sections.length > 0
                ? bp.sections.map(s => `<div style="width:${Math.round((s.quota / bp.totalQuestions) * 100)}%; background:${s.color}; height:100%;"></div>`).join('')
                : `<div style="width:100%; background:var(--accent-primary); height:100%;"></div>`;

            return `
                <div class="cbt-exam-hub-card">
                    <div>
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:10px;">
                            <div>
                                <div style="font-size:11px; font-weight:900; color:var(--accent-primary); text-transform:uppercase; letter-spacing:0.4px;">${_esc(bp.label)}</div>
                                <h2 style="margin:3px 0 0 0; font-size:21px; font-weight:900; color:var(--text-primary);">${bp.examType === 'neet' ? '🩺' : (bp.examType === 'jee' ? '🚀' : '🎯')} ${_esc(ex.displayName)} CBT Mock</h2>
                            </div>
                            <span style="background:var(--status-success-bg); color:var(--status-success); border:1px solid var(--status-success-border); padding:4px 10px; border-radius:999px; font-size:11px; font-weight:900; white-space:nowrap;">+${bp.posMark} / −${bp.negMark}</span>
                        </div>

                        <div class="cbt-meta-grid" style="grid-template-columns:repeat(3, 1fr); margin:10px 0;">
                            <div class="cbt-meta-box"><div class="cbt-meta-val" style="color:var(--accent-primary);">${bp.totalQuestions}</div><div class="cbt-meta-lbl">Fixed Qs</div></div>
                            <div class="cbt-meta-box"><div class="cbt-meta-val" style="color:var(--status-info);">${bp.durationMin}m</div><div class="cbt-meta-lbl">Fixed Timer</div></div>
                            <div class="cbt-meta-box"><div class="cbt-meta-val" style="color:var(--status-success);">${bp.maxMarks}</div><div class="cbt-meta-lbl">Max Marks</div></div>
                        </div>

                        <div style="margin:12px 0;">
                            <div style="display:flex; justify-content:space-between; font-size:11px; font-weight:800; color:var(--text-secondary); margin-bottom:5px;">
                                <span>OFFICIAL SUBJECT WEIGHTAGE</span>
                                <span style="color:var(--accent-primary);">${_esc(bp.diffSummary)}</span>
                            </div>
                            <div class="cbt-weight-bar">${weightBar}</div>
                            <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:8px;">${secChips}</div>
                        </div>

                        <div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:12px; padding:11px 13px; font-size:12px; color:var(--text-secondary); line-height:1.55;">
                            <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:6px;">
                                <span>✅ Mastered (Excluded): <b style="color:var(--status-success);">${masteredCnt} Qs</b></span>
                                <span>🧬 Retry Pool (Wrong/Skip): <b style="color:var(--status-warning);">${retryCnt} Qs</b></span>
                            </div>
                            <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:6px; margin-top:4px;">
                                <span>📋 CBT Mocks Taken: <b style="color:var(--text-primary);">${takenCnt}</b></span>
                                <span>🏆 Best Score: <b style="color:var(--accent-primary);">${bestAtt ? `${bestAtt.score}/${bestAtt.maxMarks} (${bestAtt.airBand || bestAtt.accuracy + '%'})` : 'Not attempted yet'}</b></span>
                            </div>
                        </div>
                    </div>

                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <button type="button" class="cbt-btn cbt-btn-gold" style="flex:2; min-width:190px; padding:12px 16px; font-size:13.5px;" onclick="window.McqsCbtSimulator.launchOfficialExam('${escKey}', '${escDisp}')">🖥️ Start Official ${_esc(ex.displayName)} CBT &rarr;</button>
                        ${masteredCnt > 0 ? `<button type="button" class="cbt-btn" style="padding:10px 12px; font-size:12px;" title="Reset mastered CBT questions pool" onclick="window.McqsCbtSimulator._resetMastery('${escKey}', '${escDisp}')">🔄 Reset Pool</button>` : ''}
                    </div>
                </div>
            `;
        }).join('');

        allRecentAttempts.sort((a, b) => (b.completedAtMs || 0) - (a.completedAtMs || 0));
        const attemptsHtml = allRecentAttempts.length > 0 ? `
            <div class="cbt-exam-hub-card" style="margin-top:4px;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                    <h3 style="margin:0; font-size:16px; font-weight:900;">📈 Your Recent CBT Mock History</h3>
                    <span style="font-size:11.5px; color:var(--text-secondary); font-weight:700;">Last ${Math.min(8, allRecentAttempts.length)} official attempts</span>
                </div>
                <div class="cbt-summary-table-wrap" style="margin:0;">
                    <table class="cbt-summary-table">
                        <thead>
                            <tr>
                                <th style="text-align:left;">Date</th>
                                <th style="text-align:left;">Exam</th>
                                <th>Score</th>
                                <th>Accuracy</th>
                                <th>Time</th>
                                <th>Estimated AIR Band</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${allRecentAttempts.slice(0, 8).map(a => `
                                <tr>
                                    <td style="text-align:left; font-size:11.5px; color:var(--text-secondary);">${new Date(a.completedAtMs).toLocaleDateString()}</td>
                                    <td style="text-align:left; font-weight:800;">${_esc(a.examDisplay)}</td>
                                    <td style="color:var(--accent-primary); font-weight:900;">${a.score} / ${a.maxMarks}</td>
                                    <td style="color:var(--status-success);">${a.accuracy}%</td>
                                    <td>${_esc(a.timeStr || '-')}</td>
                                    <td style="color:var(--status-info); font-weight:800;">${_esc(a.airBand || '-')}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        ` : '';

        mount.innerHTML = `<div class="cbt-exam-cards-grid">${cardsHtml}</div>${attemptsHtml}`;
    }

    async function _renderCbtLeaderboardTab(exams) {
        const mount = document.getElementById('cbtHubBodyMount');
        if (!mount) return;
        const activeExam = _state.leaderboardExam || exams[0]?.examKey || '';
        const activeDisp = exams.find(e => e.examKey === activeExam)?.displayName || activeExam;
        const bp = _getBlueprintForExam(activeExam, activeDisp);

        const examSwitchPills = exams.map(ex => {
            const act = ex.examKey === activeExam ? ' active' : '';
            const escK = ex.examKey.replace(/'/g, "\\'");
            return `<button type="button" class="cbt-hub-tab-btn${act}" style="padding:7px 14px; font-size:12px;" onclick="window.McqsCbtSimulator.selectLeaderboardExam('${escK}')">${_esc(ex.displayName)} AIR Board</button>`;
        }).join('');

        mount.innerHTML = `
            <div class="cbt-exam-hub-card">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                    <div>
                        <h2 style="margin:0; font-size:19px; font-weight:900;">🏆 ${_esc(activeDisp)} CBT All-India Rank Leaderboard</h2>
                        <div style="font-size:12px; color:var(--text-secondary); margin-top:3px;">Ranked strictly by best official NTA CBT mock score (out of ${bp.maxMarks}), accuracy, and completion speed.</div>
                    </div>
                    <div style="display:flex; gap:6px; flex-wrap:wrap;">${examSwitchPills}</div>
                </div>
                <div id="cbtLbRowsMount" style="padding:22px; text-align:center; color:var(--accent-primary); font-weight:700;">⏳ Loading live CBT AIR rankings...</div>
            </div>
        `;

        const rowsMount = document.getElementById('cbtLbRowsMount');
        if (!rowsMount || typeof db === 'undefined') return;

        try {
            const snap = await db.collection('cbt_leaderboards').where('examKey', '==', activeExam).limit(100).get();
            const entries = [];
            snap.forEach(doc => {
                const d = doc.data();
                if (d && d.userId) entries.push(d);
            });

            entries.sort((a, b) =>
                ((Number(b.bestScaledScore ?? b.bestScore) || 0) - (Number(a.bestScaledScore ?? a.bestScore) || 0)) ||
                ((Number(b.bestAccuracy) || 0) - (Number(a.bestAccuracy) || 0)) ||
                ((Number(a.bestTimeSec) || 99999) - (Number(b.bestTimeSec) || 99999))
            );

            if (!entries.length) {
                rowsMount.innerHTML = `
                    <div style="padding:26px 12px; text-align:center;">
                        <div style="font-size:38px; margin-bottom:8px;">🥇</div>
                        <h3 style="margin:0 0 6px 0;">Be #1 on the ${_esc(activeDisp)} CBT Leaderboard!</h3>
                        <p style="color:var(--text-secondary); font-size:13px; margin:0 0 16px 0;">No official ${_esc(activeDisp)} CBT mocks have been submitted yet.</p>
                        <button type="button" class="cbt-btn cbt-btn-gold" onclick="window.McqsCbtSimulator.launchOfficialExam('${activeExam.replace(/'/g, "\\'")}', '${activeDisp.replace(/'/g, "\\'")}')">🖥️ Take Official ${_esc(activeDisp)} CBT Now</button>
                    </div>`;
                return;
            }

            const myUid = _getUid();
            const myIdx = entries.findIndex(e => e.userId === myUid);
            const myBanner = myIdx !== -1 ? `
                <div style="background:var(--accent-soft); border:1.5px solid var(--accent-border); border-radius:12px; padding:12px 15px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; text-align:left;">
                    <div>
                        <div style="font-size:10.5px; font-weight:900; color:var(--accent-primary); text-transform:uppercase;">Your Official MCQsPrep CBT Standing</div>
                        <div style="font-size:16px; font-weight:900; color:var(--text-primary); margin-top:2px;">Rank #${myIdx + 1} of ${entries.length} • Best: ${entries[myIdx].bestScore}/${entries[myIdx].bestMaxMarks || bp.maxMarks}</div>
                    </div>
                    <div style="text-align:right; font-size:12px; font-weight:800; color:var(--status-info);">${_esc(entries[myIdx].bestAirBand || '')}<br><span style="color:var(--status-success);">${_esc(entries[myIdx].bestPercentileBand || `${entries[myIdx].bestAccuracy}% Acc`)}</span></div>
                </div>
            ` : '';

            const rowsHtml = entries.slice(0, 50).map((r, i) => {
                const medal = i === 0 ? '🥇' : (i === 1 ? '🥈' : (i === 2 ? '🥉' : `#${i + 1}`));
                const isMe = r.userId === myUid;
                return `
                    <tr style="${isMe ? 'background:var(--accent-soft);' : ''}">
                        <td style="font-size:15px; font-weight:900; color:var(--accent-primary);">${medal}</td>
                        <td style="text-align:left; font-weight:800;">${_esc(r.userName || 'Aspirant')} ${isMe ? '<span style="color:var(--accent-primary); font-size:11px;">(You)</span>' : ''}</td>
                        <td style="color:var(--status-success); font-weight:900;">${r.bestScore} <span style="font-size:11px; color:var(--text-secondary);">/ ${r.bestMaxMarks || bp.maxMarks}</span></td>
                        <td>${r.bestAccuracy || 0}%</td>
                        <td style="color:var(--status-info); font-weight:800;">${_esc(r.bestAirBand || '-')}</td>
                        <td style="font-size:11.5px; color:var(--text-secondary);">${_esc(r.bestPercentileBand || '-')}</td>
                        <td>${r.totalMocks || 1}</td>
                    </tr>
                `;
            }).join('');

            rowsMount.innerHTML = `
                ${myBanner}
                <div class="cbt-summary-table-wrap" style="margin:0;">
                    <table class="cbt-summary-table">
                        <thead>
                            <tr>
                                <th>Rank</th>
                                <th style="text-align:left;">Student</th>
                                <th>Best Score</th>
                                <th>Accuracy</th>
                                <th>Est. National AIR</th>
                                <th>Est. Percentile</th>
                                <th>Mocks</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                </div>
            `;
        } catch (err) {
            rowsMount.innerHTML = `<div style="padding:18px; color:var(--status-danger); font-size:13px;">⚠️ Could not load CBT Leaderboard (${_esc(err.message)}). Make sure Firestore Security Rules allow signed-in reads on <code>cbt_leaderboards</code>.</div>`;
        }
    }

    // ==========================================
    // OFFICIAL EXAM LAUNCH & INSTRUCTIONS SCREEN
    // ==========================================
    async function launchOfficialExam(examKey, displayName) {
        if (!_getActiveUser()) {
            _renderAuthLockScreen();
            return;
        }
        _injectStyles();
        const mc = document.getElementById('dynamic-content');
        if (mc) {
            mc.innerHTML = `<div id="mcqsCbtRoot"><div class="cbt-intro-card" style="text-align:center; padding:45px 20px;">
                <div style="font-size:40px; margin-bottom:10px;">⚙️</div>
                <h2>Assembling Your Unique ${_esc(displayName)} CBT Paper...</h2>
                <p style="color:var(--text-secondary); font-size:13px;">Applying official subject weightage, Easy/Medium/Hard exam ratios, and excluding all previously mastered questions...</p>
            </div></div>`;
        }

        try {
            const assembled = await _assembleOfficialCbtPaper(examKey, displayName);
            if (assembled.error === 'EMPTY_BANK') {
                mc.innerHTML = `<div id="mcqsCbtRoot"><div class="cbt-intro-card" style="text-align:center;">
                    <div style="font-size:42px; margin-bottom:8px;">📭</div>
                    <h2>No Questions Uploaded for ${_esc(displayName)} Yet</h2>
                    <p style="color:var(--text-secondary); margin-bottom:18px;">Once MCQs are uploaded under ${_esc(displayName)}, official full-length CBT mocks will generate automatically.</p>
                    <button type="button" class="cbt-btn cbt-btn-gold" onclick="window.McqsCbtSimulator.mountRoute()">❮ Back to CBT Arena</button>
                </div></div>`;
                return;
            }
            if (assembled.error === 'ALL_MASTERED') {
                const escK = examKey.replace(/'/g, "\\'");
                const escD = displayName.replace(/'/g, "\\'");
                mc.innerHTML = `<div id="mcqsCbtRoot"><div class="cbt-intro-card" style="text-align:center;">
                    <div style="font-size:46px; margin-bottom:8px;">🎉</div>
                    <h2>100% of ${_esc(displayName)} Question Bank Mastered!</h2>
                    <p style="color:var(--text-secondary); line-height:1.6; margin-bottom:20px;">You have correctly answered all <b>${assembled.uniqueBankCount}</b> uploaded questions in ${_esc(displayName)} CBT mocks. Reset your CBT mastery pool to practice them again, or wait for new questions!</p>
                    <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
                        <button type="button" class="cbt-btn cbt-btn-gold" onclick="window.McqsCbtSimulator._resetMastery('${escK}', '${escD}')">🔄 Reset CBT Pool</button>
                        <button type="button" class="cbt-btn" onclick="window.McqsCbtSimulator.mountRoute()">❮ Back to CBT Arena</button>
                    </div>
                </div></div>`;
                return;
            }

            const bp = assembled.blueprint;
            _stopTimer();
            _state.config = {
                title: `${displayName} — Official NTA CBT Mock`,
                examKey,
                displayName,
                quizPath: `${examKey} > Official NTA CBT`,
                presetId: bp.id,
                presetLabel: bp.label,
                examType: bp.examType,
                durationMin: bp.durationMin,
                posMark: bp.posMark,
                negMark: bp.negMark,
                negOnNumerical: bp.negOnNumerical,
                officialFullQuestions: bp.totalQuestions,
                officialMaxMarks: bp.maxMarks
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
        const numCount = _state.questions.filter(_isNumericalQuestion).length;

        const secChips = _state.sections.map(s =>
            `<span style="background:var(--bg-inset); border:1px solid var(--border-strong); padding:4px 10px; border-radius:8px; font-size:12px; font-weight:800;">${_esc(s.name)}: ${s.indices.length}${s.quota ? `/${s.quota}` : ''} Qs</span>`
        ).join('');

        const partialNotice = meta.isPartialPool ? `
            <div style="background:var(--status-info-bg); border:1px solid var(--status-info-border); border-left:4px solid var(--status-info); border-radius:10px; padding:10px 13px; margin:12px 0; font-size:12px; color:var(--text-primary); line-height:1.5;">
                ℹ️ <b>Live Question Bank Notice:</b> Official ${cfg.displayName} blueprint is <b>${meta.targetTotal} Qs</b>. After excluding your <b>${meta.masteredCount}</b> previously mastered questions, <b>${totalQ} unique eligible questions</b> are loaded for this test (full ${cfg.durationMin}-min official clock active).
            </div>` : '';

        mc.innerHTML = `
            <div id="mcqsCbtRoot" class="page-transition">
                <div class="cbt-intro-card">
                    <div class="cbt-intro-badge">🖥️ NTA CBT Pre-Exam Briefing</div>
                    <h1 style="margin:0 0 5px 0; font-size:clamp(20px, 2.5vw, 26px); font-weight:900;">${_esc(cfg.title)}</h1>
                    <div style="font-size:12.5px; color:var(--text-secondary);">${_esc(cfg.presetLabel)} • Zero Repeated Correct Questions</div>

                    <div class="cbt-meta-grid">
                        <div class="cbt-meta-box"><div class="cbt-meta-val" style="color:var(--accent-primary);">${totalQ}</div><div class="cbt-meta-lbl">Questions</div></div>
                        <div class="cbt-meta-box"><div class="cbt-meta-val" style="color:var(--status-info);">${cfg.durationMin} min</div><div class="cbt-meta-lbl">Official Clock</div></div>
                        <div class="cbt-meta-box"><div class="cbt-meta-val" style="color:var(--status-success);">${maxMarks}</div><div class="cbt-meta-lbl">Max Marks</div></div>
                        <div class="cbt-meta-box"><div class="cbt-meta-val" style="color:var(--status-warning);">+${cfg.posMark} / −${cfg.negMark}</div><div class="cbt-meta-lbl">NTA Marking</div></div>
                    </div>

                    ${partialNotice}

                    <div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:12px; padding:12px 14px; margin:12px 0; font-size:12px;">
                        <div style="font-weight:800; color:var(--text-secondary); text-transform:uppercase; margin-bottom:7px;">Smart Paper Composition (Zero-Repeat Engine)</div>
                        <div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
                            <span style="background:var(--status-success-bg); color:var(--status-success); border:1px solid var(--status-success-border); padding:3px 9px; border-radius:999px; font-weight:800;">🆕 Fresh: ${meta.freshCount ?? totalQ}</span>
                            <span style="background:var(--status-warning-bg); color:var(--status-warning); border:1px solid var(--status-warning-border); padding:3px 9px; border-radius:999px; font-weight:800;">🧬 Past Wrong/Skipped: ${meta.retryCount ?? 0}</span>
                            <span style="background:var(--bg-inset); color:var(--text-primary); border:1px solid var(--border-strong); padding:3px 9px; border-radius:999px; font-weight:800;">🚫 Mastered Excluded: ${meta.masteredCount ?? 0}</span>
                        </div>
                        <div style="display:flex; flex-wrap:wrap; gap:7px;">${secChips}</div>
                    </div>

                    <div class="cbt-legend-grid">
                        <div class="cbt-legend-row"><span class="cbt-pal-chip st-not-visited">1</span><span><b>Not Visited</b> yet</span></div>
                        <div class="cbt-legend-row"><span class="cbt-pal-chip st-not-answered">2</span><span><b>Not Answered</b> (0 marks)</span></div>
                        <div class="cbt-legend-row"><span class="cbt-pal-chip st-answered">3</span><span><b>Answered</b> (Evaluated)</span></div>
                        <div class="cbt-legend-row"><span class="cbt-pal-chip st-marked">4</span><span><b>Marked for Review</b> (0 marks)</span></div>
                        <div class="cbt-legend-row" style="grid-column:1 / -1;"><span class="cbt-pal-chip st-answered-marked">5</span><span><b>Answered &amp; Marked for Review</b> — <b style="color:var(--status-success);">Considered for Evaluation</b> per official NTA rules.</span></div>
                    </div>

                    <ul style="margin:12px 0 16px 0; padding-left:20px; font-size:12.5px; color:var(--text-secondary); line-height:1.65;">
                        <li><b>+${cfg.posMark}</b> for correct, <b>−${cfg.negMark}</b> for incorrect${numCount > 0 ? ' (applies to both Section A MCQs &amp; Section B Numericals)' : ''}, <b>0</b> for skipped.</li>
                        <li>Free switching across all sections; automatic submit at <b>00:00:00</b>; local crash recovery enabled.</li>
                    </ul>

                    <label style="display:flex; align-items:flex-start; gap:10px; background:var(--bg-elevated); border:1px solid var(--border-strong); border-radius:12px; padding:12px 14px; cursor:pointer; font-size:13px; margin-bottom:18px; user-select:none;">
                        <input type="checkbox" onchange="document.getElementById('cbtBeginBtn').disabled = !this.checked" style="width:18px; height:18px; accent-color:var(--accent-primary); margin-top:2px; flex-shrink:0; cursor:pointer;">
                        <span>I have read the official NTA CBT instructions and am ready to start the timed examination.</span>
                    </label>

                    <div style="display:flex; gap:12px; flex-wrap:wrap;">
                        <button type="button" class="cbt-btn" onclick="window.McqsCbtSimulator.mountRoute()" style="flex:1; min-width:130px;">❮ Back to Hub</button>
                        <button type="button" id="cbtBeginBtn" class="cbt-btn cbt-btn-save-next" disabled onclick="window.McqsCbtSimulator._beginLiveExam()" style="flex:2; min-width:220px; padding:13px 20px; font-size:14.5px;">🚀 I am ready to begin &rarr;</button>
                    </div>
                </div>
            </div>
        `;
        _syncChromeVisibility();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // ==========================================
    // ACTIVE EXAM WORKSPACE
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

        const secTabsHtml = _state.sections.map((sec, sIdx) => {
            const sc = _getCountsForIndices(sec.indices);
            return `<button type="button" class="cbt-sec-tab${sIdx === _state.activeSectionIdx ? ' active' : ''}" onclick="window.McqsCbtSimulator._switchSection(${sIdx})">
                <span>${_esc(sec.name)}</span><span class="cbt-sec-tab-count">${sc.answered + sc.answeredMarked}/${sc.total}</span>
            </button>`;
        }).join('');

        const answerHtml = isNum ? `
            <div class="cbt-num-box">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                    <span style="font-size:11.5px; font-weight:800; color:var(--accent-primary); text-transform:uppercase;">🔢 Numerical Value Answer</span>
                    <span style="font-size:10.5px; color:var(--text-secondary);">Type or tap keypad</span>
                </div>
                <input type="text" id="cbtNumericalInput" class="cbt-num-display" value="${_esc(savedAns ?? '')}" placeholder="Enter value..." ${window.innerWidth <= 860 ? 'readonly' : 'inputmode="decimal"'} oninput="window.McqsCbtSimulator._onNumericalTyping(this.value)">
                <div class="cbt-num-pad-grid">
                    ${['7','8','9','4','5','6','1','2','3','-','0','.'].map(k => `<button type="button" class="cbt-num-key" onclick="window.McqsCbtSimulator._numPadPress('${k}')">${k}</button>`).join('')}
                    <button type="button" class="cbt-num-key key-action" style="grid-column:span 2;" onclick="window.McqsCbtSimulator._numPadPress('BACK')">⌫ Backspace</button>
                    <button type="button" class="cbt-num-key key-action" onclick="window.McqsCbtSimulator._numPadPress('CLR')">Clear</button>
                </div>
            </div>
        ` : `
            <div style="margin-top:12px;">
                ${['A', 'B', 'C', 'D'].map(opt => {
                    const txt = q.options?.[opt] || '';
                    if (!txt) return '';
                    return `<div class="quiz-option${savedAns === opt ? ' selected' : ''}" style="font-size:${_state.fontSizePx}px;" onclick="window.McqsCbtSimulator._selectMcqOption('${opt}')">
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
                    <div style="display:flex; align-items:center; gap:9px; min-width:0; flex:1;">
                        <button type="button" class="cbt-btn" style="padding:6px 11px; font-size:12px;" onclick="window.McqsCbtSimulator.requestExit()">❮ Exit</button>
                        <div style="min-width:0;">
                            <div style="font-size:13.5px; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${_esc(cfg.title)}</div>
                            <div style="font-size:11px; color:var(--text-secondary);">+${cfg.posMark} / −${cfg.negMark} • Focus Switches: ${_state.tabSwitches}</div>
                        </div>
                    </div>
                    <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                        <button type="button" class="cbt-btn" style="padding:5px 9px; font-size:11.5px;" onclick="window.McqsCbtSimulator._adjustFont(-1.5)" title="Decrease Font Size">A−</button>
                        <button type="button" class="cbt-btn" style="padding:5px 9px; font-size:11.5px;" onclick="window.McqsCbtSimulator._adjustFont(1.5)" title="Increase Font Size">A+</button>
                        <button type="button" class="cbt-btn" style="padding:5px 9px; font-size:11.5px;" onclick="window.McqsCbtSimulator._toggleFullscreen()" title="Toggle Fullscreen">⛶</button>
                        <div id="cbtTimerPill" class="cbt-timer-pill${timerCls}"><span>⏱</span><span id="cbtTimerDisplay">${_formatClock(_state.remainingSeconds)}</span></div>
                        <button type="button" class="cbt-btn cbt-mobile-palette-btn" onclick="window.McqsCbtSimulator._togglePaletteDrawer(true)">📋 (${allCounts.answered + allCounts.answeredMarked}/${total})</button>
                        <button type="button" class="cbt-btn cbt-btn-submit" onclick="window.McqsCbtSimulator._openSubmitModal()" style="padding:7px 14px;">Submit</button>
                    </div>
                </div>

                <div class="cbt-section-tabs">${secTabsHtml}</div>

                <div class="cbt-main-layout">
                    <div class="cbt-question-pane">
                        <div class="cbt-q-head">
                            <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                                <span style="background:var(--accent-primary); color:var(--accent-on-primary); font-weight:900; font-size:12px; padding:4px 10px; border-radius:8px;">Q.${_state.currentIndex + 1} / ${total}</span>
                                <span style="background:var(--bg-elevated); border:1px solid var(--border-subtle); font-size:11.5px; font-weight:800; padding:4px 10px; border-radius:8px;">${_esc(q.__cbtSection)}</span>
                                <span style="background:${isNum ? 'var(--status-purple-bg)' : 'var(--status-info-bg)'}; color:${isNum ? 'var(--status-purple)' : 'var(--status-info)'}; border:1px solid ${isNum ? 'var(--status-purple-border)' : 'var(--status-info-border)'}; font-size:11px; font-weight:800; padding:3px 9px; border-radius:999px;">${isNum ? 'Section B: Numerical' : 'Section A: MCQ'}</span>
                            </div>
                            <div style="display:flex; align-items:center; gap:6px;">
                                <button type="button" class="cbt-btn" style="padding:5px 9px; font-size:11.5px;" onclick="window.McqsCbtSimulator._bookmarkCurrent()">${isBookmarked ? '🔖 Saved' : '🔖'}</button>
                                <button type="button" class="cbt-btn" style="padding:5px 9px; font-size:11.5px;" onclick="window.McqsCbtSimulator._reportCurrent()">🚨</button>
                            </div>
                        </div>

                        <div class="quiz-question-text" id="cbtQuestionText" style="font-size:${_state.fontSizePx}px;">${_san(q.question)}</div>
                        ${q.imageUrl ? `<img src="${_esc(q.imageUrl)}" class="quiz-image" onclick="if(typeof openStudentDiagramLightbox==='function') openStudentDiagramLightbox(this.src, 'Question Image')">` : ''}
                        ${answerHtml}

                        <div class="cbt-action-footer">
                            <div style="display:flex; gap:8px; flex-wrap:wrap;">
                                <button type="button" class="cbt-btn" onclick="window.McqsCbtSimulator._prev()" ${_state.currentIndex === 0 ? 'disabled' : ''}>❮ Prev</button>
                                <button type="button" class="cbt-btn cbt-btn-clear" onclick="window.McqsCbtSimulator._clearResponse()">🧹 Clear Response</button>
                            </div>
                            <div style="display:flex; gap:8px; flex-wrap:wrap;">
                                <button type="button" class="cbt-btn cbt-btn-mark" onclick="window.McqsCbtSimulator._markForReviewAndNext()">🟣 Mark for Review &amp; Next</button>
                                <button type="button" class="cbt-btn cbt-btn-save-next" onclick="window.McqsCbtSimulator._saveAndNext()">${_state.currentIndex === total - 1 ? '💾 Save Response' : '💾 Save &amp; Next &rarr;'}</button>
                            </div>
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
    // SUBMIT MODAL, SCORING, ZERO-REPEAT MASTERY & CBT AIR LEADERBOARD WRITE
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
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:8px;">
                    <h2 style="margin:0; font-size:20px; font-weight:900;">📋 Exam Summary — Confirm Submission</h2>
                    <span class="cbt-timer-pill" style="font-size:12px; padding:4px 10px;">⏱ ${_formatClock(_state.remainingSeconds)} left</span>
                </div>
                <p style="margin:0 0 12px 0; font-size:12.5px; color:var(--text-secondary);">Both <b>Answered</b> and <b>Ans &amp; Marked</b> (${tot.answered + tot.answeredMarked} Qs) are evaluated.</p>
                <div class="cbt-summary-table-wrap">
                    <table class="cbt-summary-table">
                        <thead><tr><th style="text-align:left;">Section</th><th>Total</th><th>Answered</th><th>Not Ans</th><th>Marked</th><th>Ans &amp; Marked</th><th>Not Visited</th></tr></thead>
                        <tbody>${rowsHtml}<tr style="background:var(--bg-elevated); font-weight:900;"><td style="text-align:left;">TOTAL</td><td>${tot.total}</td><td style="color:var(--status-success);">${tot.answered}</td><td style="color:var(--status-danger);">${tot.notAnswered}</td><td style="color:var(--status-purple);">${tot.marked}</td><td style="color:#a855f7;">${tot.answeredMarked}</td><td style="color:var(--text-secondary);">${tot.notVisited}</td></tr></tbody>
                    </table>
                </div>
                <div style="display:flex; gap:12px; justify-content:flex-end; flex-wrap:wrap; margin-top:14px;">
                    <button type="button" class="cbt-btn" onclick="document.getElementById('cbtSubmitConfirmModal').remove()">❮ Return to Exam</button>
                    <button type="button" class="cbt-btn cbt-btn-save-next" style="padding:11px 22px;" onclick="window.McqsCbtSimulator._confirmFinalSubmit()">✅ Yes, Final Submit</button>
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
        if (mc) mc.innerHTML = `<div id="mcqsCbtRoot"><div class="cbt-intro-card" style="text-align:center; padding:45px 20px;"><h2>📊 Computing Official NTA Scorecard &amp; Updating CBT AIR Leaderboard...</h2></div></div>`;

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
        const accuracy = (correctCount + wrongCount) > 0 ? Math.round((correctCount / (correctCount + wrongCount)) * 100) : 0;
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

        // 1. Update Zero-Repeat CBT Mastery History (Correct permanently excluded; Wrong & Skipped queued)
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
        await _saveCbtHistory(cfg.examKey, {
            correctIds: Array.from(cSet),
            wrongIds: Array.from(wSet),
            skippedIds: Array.from(sSet),
            attempts: [newAttemptRec, ...(prevHist.attempts || [])].slice(0, 20)
        });

        // 2. Sync Dedicated CBT AIR Leaderboard + Main Analytics & Daily Streak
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
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                }, { merge: true });
            } catch (e) { console.warn('CBT AIR leaderboard sync skipped:', e.message); }

            try {
                await db.collection('leaderboards').add({
                    userId: activeUser.uid, userName: activeUser.displayName || activeUser.email || 'Student',
                    quizPath: cfg.quizPath, examCategory: cfg.examKey, mode: 'cbt',
                    score, accuracy, attemptedQuestions: correctCount + wrongCount, totalQuestions,
                    correctCount, wrongCount, skippedCount, timeTakenSeconds: totalTimeTaken, timeStr,
                    avgTimeCorrect, avgTimeWrong, subjectBreakdown, timestamp: firebase.firestore.FieldValue.serverTimestamp()
                });
            } catch (e) {}
        }

        if (typeof window.recordDailyStreakProgress === 'function' && attemptedIds.length > 0) {
            try { await window.recordDailyStreakProgress(attemptedIds, true); } catch (e) {}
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
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                    <span style="font-size:11px; font-weight:900; color:var(--accent-primary); text-transform:uppercase;">🏆 Estimated National Standing — ${_esc(r.examLabel)}</span>
                    <span style="background:var(--bg-card); border:1px solid ${r.tierColor}; color:${r.tierColor}; padding:3px 10px; border-radius:999px; font-size:11px; font-weight:800;">${_esc(r.tierLabel)}</span>
                </div>
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:12px;">
                    <div style="background:var(--bg-card); border:1px solid var(--border-subtle); border-radius:12px; padding:12px 14px;">
                        <div style="font-size:10.5px; color:var(--text-secondary); font-weight:800; text-transform:uppercase;">Estimated All-India Rank (AIR)</div>
                        <div style="font-size:21px; font-weight:900; margin-top:4px;">${_esc(r.airBand)}</div>
                    </div>
                    <div style="background:var(--bg-card); border:1px solid var(--border-subtle); border-radius:12px; padding:12px 14px;">
                        <div style="font-size:10.5px; color:var(--text-secondary); font-weight:800; text-transform:uppercase;">Estimated Percentile Band</div>
                        <div style="font-size:21px; font-weight:900; color:${r.tierColor}; margin-top:4px;">${_esc(r.percentileBand)}</div>
                    </div>
                </div>
                <div style="font-size:11.5px; color:var(--text-secondary); margin-top:10px;">
                    ${r.isScaled ? `ℹ️ <b>Projected Band (Scaled):</b> Scaled from ${r.actualCount} Qs to ${r.scaledScore}/${r.fullMax}.` : `ℹ️ Calibrated to official NTA 2025–2026 marks-vs-rank &amp; shift-normalized percentile curves.`}
                </div>
            </div>
        ` : '';

        const secRows = res.sectionStats.map(s => {
            const att = s.correct + s.wrong;
            const acc = att > 0 ? Math.round((s.correct / att) * 100) : 0;
            const avgT = s.total > 0 ? Math.round(s.timeSec / s.total) : 0;
            return `<tr><td style="text-align:left; font-weight:800;">${_esc(s.name)}</td><td>${s.total}</td><td style="color:var(--status-success);">${s.correct}</td><td style="color:var(--status-danger);">${s.wrong}</td><td style="color:var(--text-secondary);">${s.skipped}</td><td style="color:var(--accent-primary); font-weight:900;">${s.marks}</td><td>${acc}%</td><td>${avgT}s/Q</td></tr>`;
        }).join('');

        mc.innerHTML = `
            <div id="mcqsCbtRoot" class="page-transition">
                <div class="cbt-intro-card" style="max-width:960px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                        <div class="cbt-intro-badge">🏁 Official NTA CBT Scorecard${res.isAutoSubmit ? ' (Auto-Submitted)' : ''}</div>
                        <span style="font-size:12px; color:var(--text-secondary); font-weight:700;">⏱ ${_esc(res.timeStr)} • Tab Switches: ${res.tabSwitches}</span>
                    </div>
                    <h1 style="margin:0 0 6px 0; font-size:24px; font-weight:900;">${_esc(cfg.title)}</h1>
                    <div class="cbt-meta-grid">
                        <div class="cbt-meta-box" style="border-color:var(--accent-border);"><div class="cbt-meta-val" style="color:var(--accent-primary); font-size:23px;">${res.score} <span style="font-size:12px; color:var(--text-secondary);">/ ${res.maxMarks}</span></div><div class="cbt-meta-lbl">NTA Score</div></div>
                        <div class="cbt-meta-box"><div class="cbt-meta-val" style="color:var(--status-info); font-size:23px;">${res.accuracy}%</div><div class="cbt-meta-lbl">Accuracy</div></div>
                        <div class="cbt-meta-box" style="border-color:var(--status-success-border);"><div class="cbt-meta-val" style="color:var(--status-success);">✔ ${res.correctCount}</div><div class="cbt-meta-lbl">Mastered (+${res.correctCount * cfg.posMark})</div></div>
                        <div class="cbt-meta-box" style="border-color:var(--status-danger-border);"><div class="cbt-meta-val" style="color:var(--status-danger);">✖ ${res.wrongCount}</div><div class="cbt-meta-lbl">Wrong (−${res.wrongCount * cfg.negMark})</div></div>
                        <div class="cbt-meta-box"><div class="cbt-meta-val" style="color:var(--text-secondary);">⏭ ${res.skippedCount}</div><div class="cbt-meta-lbl">Skipped</div></div>
                    </div>
                    ${rankHtml}
                    <div style="background:var(--status-success-bg); border:1px solid var(--status-success-border); border-radius:11px; padding:10px 14px; font-size:12.5px; color:var(--text-primary); margin-bottom:14px;">
                        🧬 <b>Zero-Repeat Mastery Updated:</b> Your <b>${res.correctCount}</b> correct answer(s) are locked as mastered and excluded from future CBTs. Your <b>${res.wrongCount + res.skippedCount}</b> wrong/skipped question(s) are queued for spaced revision in your next mock.
                    </div>
                    <div class="cbt-summary-table-wrap">
                        <table class="cbt-summary-table">
                            <thead><tr><th style="text-align:left;">Section</th><th>Qs</th><th>Correct</th><th>Wrong</th><th>Skipped</th><th>Marks</th><th>Accuracy</th><th>Pace</th></tr></thead>
                            <tbody>${secRows}</tbody>
                        </table>
                    </div>
                    <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:18px;">
                        <button type="button" class="cbt-btn cbt-btn-save-next" style="flex:2; min-width:190px; padding:12px 18px; font-size:14px;" onclick="window.McqsCbtSimulator._renderReview('all')">📚 Review Detailed Solutions</button>
                        <button type="button" class="cbt-btn cbt-btn-gold" style="flex:1; min-width:150px;" onclick="window.McqsCbtSimulator.openLeaderboard('${cfg.examKey.replace(/'/g, "\\'")}')">🏆 View CBT AIR Board</button>
                        <button type="button" class="cbt-btn" style="flex:1; min-width:130px;" onclick="window.McqsCbtSimulator.mountRoute()">🖥️ CBT Arena</button>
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

        const numCount = _state.questions.filter(_isNumericalQuestion).length;
        const markedCount = _state.questions.filter(q => _state.statuses[q.id] === 'marked' || _state.statuses[q.id] === 'answered-marked').length;
        const tabs = [
            { id: 'all', lbl: `All (${_state.questions.length})` },
            { id: 'wrong', lbl: `Wrong (${res.wrongCount})` },
            { id: 'skipped', lbl: `Skipped (${res.skippedCount})` },
            { id: 'marked', lbl: `Marked (${markedCount})` }
        ];
        if (numCount > 0) tabs.push({ id: 'numerical', lbl: `Numericals (${numCount})` });

        let itemsHtml = '';
        let shown = 0;
        _state.questions.forEach((q, idx) => {
            const ev = res.evalMap[q.id] || { evaluated: false, isCorrect: false, marks: 0, uAns: null, status: 'not-visited' };
            const isNum = _isNumericalQuestion(q);
            if (filterMode === 'wrong' && (!ev.evaluated || ev.isCorrect)) return;
            if (filterMode === 'skipped' && ev.evaluated) return;
            if (filterMode === 'marked' && ev.status !== 'marked' && ev.status !== 'answered-marked') return;
            if (filterMode === 'numerical' && !isNum) return;
            shown++;

            const badge = ev.isCorrect ? `<span class="q-review-badge is-correct">✅ Correct (+${ev.marks})</span>`
                : (!ev.evaluated ? `<span class="q-review-badge is-skipped">⏭ Skipped (0)</span>` : `<span class="q-review-badge is-wrong">❌ Wrong (${ev.marks})</span>`);

            const ansBlock = isNum ? `
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:14px;">
                    <div class="cbt-meta-box" style="text-align:left;"><div style="font-size:10.5px; color:var(--text-secondary); font-weight:800;">YOUR VALUE</div><div style="font-size:17px; font-weight:900; color:${ev.evaluated ? (ev.isCorrect ? 'var(--status-success)' : 'var(--status-danger)') : 'var(--text-secondary)'}; margin-top:3px;">${ev.evaluated ? _esc(ev.uAns) : 'Skipped'}</div></div>
                    <div class="cbt-meta-box" style="text-align:left; border-color:var(--status-success-border);"><div style="font-size:10.5px; color:var(--text-secondary); font-weight:800;">OFFICIAL ANSWER</div><div style="font-size:17px; font-weight:900; color:var(--status-success); margin-top:3px;">${_esc(q.numericalAnswer)}${Number(q.numericalTolerance) > 0 ? ` (±${_esc(q.numericalTolerance)})` : ''}</div></div>
                </div>
            ` : `
                <div style="display:grid; grid-template-columns:1fr; gap:8px; margin-bottom:14px;">
                    ${['A', 'B', 'C', 'D'].map(opt => {
                        const txt = q.options?.[opt] || '';
                        if (!txt) return '';
                        const isCorr = Array.isArray(q.correctAnswers) && q.correctAnswers.includes(opt);
                        const isSel = ev.evaluated && ev.uAns === opt;
                        return `<div class="${isCorr ? 'q-review-opt is-correct' : (isSel ? 'q-review-opt is-wrong' : 'q-review-opt')}"><span style="font-weight:900; font-size:12px;">${opt}</span><span style="flex:1;">${_san(txt)}</span></div>`;
                    }).join('')}
                </div>
            `;

            itemsHtml += `
                <div class="review-item">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                        <span style="color:var(--text-secondary); font-size:12px; font-weight:800;">Q${idx + 1} • ${_esc(q.__cbtSection)} • ⏱ ${Math.floor((_state.timeSpent[q.id] || 0) / 1000)}s</span>
                        ${badge}
                    </div>
                    <div style="font-weight:600; font-size:15px; margin-bottom:14px;">${_san(q.question)}</div>
                    ${q.imageUrl ? `<img src="${_esc(q.imageUrl)}" style="max-height:170px; border-radius:8px; margin-bottom:14px; display:block; cursor:zoom-in;" onclick="if(typeof openStudentDiagramLightbox==='function') openStudentDiagramLightbox(this.src, 'Question Image')">` : ''}
                    ${ansBlock}
                    <button type="button" class="cbt-btn" style="padding:7px 12px; font-size:12px;" onclick="if(typeof toggleViewAnswer==='function') toggleViewAnswer('cbtSol_${q.id}')">👁 View Explanation</button>
                    <div id="cbtSol_${q.id}" class="quiz-explanation"><strong style="color:var(--status-warning); display:block; margin-bottom:6px;">Explanation:</strong>${_san(q.explanation || 'No explanation provided.')}</div>
                </div>
            `;
        });

        mc.innerHTML = `
            <div id="mcqsCbtRoot" class="page-transition">
                <div class="cbt-intro-card" style="max-width:960px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
                        <h2 style="margin:0; font-size:20px; font-weight:900;">📚 Detailed NTA Solutions</h2>
                        <div style="display:flex; gap:8px;">
                            <button type="button" class="cbt-btn" onclick="window.McqsCbtSimulator._renderScorecard()">❮ Scorecard</button>
                            <button type="button" class="cbt-btn" onclick="window.McqsCbtSimulator.mountRoute()">🖥️ CBT Arena</button>
                        </div>
                    </div>
                    <div class="review-tabs">${tabs.map(t => `<button type="button" class="review-tab-btn ${filterMode === t.id ? 'active' : ''}" onclick="window.McqsCbtSimulator._renderReview('${t.id}')">${t.lbl}</button>`).join('')}</div>
                    <div>${shown > 0 ? itemsHtml : '<p style="text-align:center; color:var(--text-secondary); padding:26px;">No questions match this filter.</p>'}</div>
                </div>
            </div>
        `;
        _renderMath(document.getElementById('mcqsCbtRoot'));
        _syncChromeVisibility();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // ==========================================
    // PUBLIC API
    // ==========================================
    function mountRoute() {
        if (!_getActiveUser()) { _renderAuthLockScreen(); return; }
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
        __version: '4.1.2',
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
                else if (confirm('Pause and exit this CBT exam? Your remaining time and answers are auto-saved so you can resume later.')) { pauseAndPersistForExit(); _renderHub(); }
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
        _renderReview
    };
})();