// ==========================================
// 5. CUSTOM QUIZ ENGINE (PHASE 1 + 2 + 3.1 COMPLETE)
// ==========================================
let currentQuizPath = "";
let currentQuestions = [];
let currentIndex = 0;
let userAnswers = {};
let currentTimer = null;
let timeSpent = {};
let currentPracticeMode = 'timed'; // 'instant' | 'timed'
let instantRevealedMap = {};       // { [qId]: true } when checked & locked in Instant Learning Mode
let _qeCurrentStudioData = null;

const QUIZ_MATH_DELIMS = [
    { left: '$$', right: '$$', display: true },
    { left: '$', right: '$', display: false },
    { left: '\\(', right: '\\)', display: false },
    { left: '\\[', right: '\\]', display: true }
];

// ==========================================
// STUDENT DIAGRAM/TABLE STYLES, LIGHTBOX & MASTERY/RESUME HELPERS
// ==========================================
(function injectStudentQuizMediaStyles() {
    if (document.getElementById('mcqs-diagram-qimg-styles')) return;
    const st = document.createElement('style');
    st.id = 'mcqs-diagram-qimg-styles';
    st.textContent = `
        .mcq-question-text-img-wrap, .mcq-explanation-img-wrap {
            margin: 10px 0 14px 0;
            background: #ffffff;
            border: 1.5px solid rgba(56, 189, 248, 0.45);
            border-radius: 12px;
            padding: 10px 14px;
            text-align: center;
            max-width: 100%;
            box-sizing: border-box;
            box-shadow: 0 4px 16px rgba(0, 0, 0, 0.35);
        }
        .mcq-question-text-img-wrap img, .mcq-explanation-img-wrap img {
            max-width: 100%;
            max-height: 250px;
            width: auto;
            height: auto;
            object-fit: contain;
            display: block;
            margin: 0 auto;
            border-radius: 6px;
            cursor: zoom-in;
        }
        .mcq-opt-img-wrap {
            margin-top: 6px;
            background: #ffffff;
            border: 1px solid rgba(56, 189, 248, 0.45);
            border-radius: 9px;
            padding: 6px 8px;
            display: inline-block;
            max-width: 100%;
            box-sizing: border-box;
        }
        .mcq-opt-img {
            max-width: 100%;
            max-height: 145px;
            width: auto;
            height: auto;
            object-fit: contain;
            display: block;
            border-radius: 5px;
            cursor: zoom-in;
        }
        .mcq-passage-box {
            background: var(--bg-elevated, #0d1527);
            border: 1px solid rgba(56, 189, 248, 0.4);
            border-left: 4px solid #38bdf8;
            border-radius: 11px;
            padding: 12px 14px;
            margin-bottom: 14px;
            font-size: 13.8px;
            line-height: 1.65;
            color: var(--text-primary);
        }
        .mcq-passage-title {
            font-size: 11px;
            font-weight: 900;
            color: #38bdf8;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 6px;
        }
        .mcq-diagrams-row {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
            gap: 14px;
            margin: 14px 0 16px 0;
            width: 100%;
            box-sizing: border-box;
            align-items: stretch;
        }
        .mcq-diagram-card {
            margin: 14px auto 16px auto;
            border: 1.5px solid rgba(253, 184, 19, 0.45);
            border-radius: 12px;
            padding: 12px 14px;
            text-align: center;
            max-width: 540px;
            width: 100%;
            box-sizing: border-box;
            box-shadow: 0 6px 20px rgba(0, 0, 0, 0.4);
            overflow: hidden;
        }
        .mcq-diagrams-row .mcq-diagram-card {
            margin: 0;
            max-width: 100%;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
        }
        .mcq-diagram-card.bg-light {
            background: #ffffff;
            color: #0f172a;
        }
        .mcq-diagram-card.bg-dark {
            background: #0d1527;
            color: #f8fafc;
        }
        .mcq-diagram-card img {
            max-width: 100%;
            max-height: 230px;
            width: auto;
            height: auto;
            object-fit: contain;
            display: block;
            margin: 0 auto;
            border-radius: 6px;
            cursor: zoom-in;
        }
        .mcq-diagram-caption {
            margin-top: 8px;
            font-size: 12px;
            font-weight: 700;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
            opacity: 0.88;
        }
        .mcq-match-table-wrap {
            margin: 14px 0 16px 0;
            width: 100%;
            overflow-x: auto;
            border-radius: 12px;
            border: 1px solid var(--border-strong);
            background: var(--bg-card);
            box-shadow: var(--shadow-card);
            box-sizing: border-box;
        }
        .mcq-match-table {
            width: 100%;
            border-collapse: collapse;
            text-align: left;
            font-size: 14.5px;
            color: var(--text-primary);
        }
        .mcq-match-table th {
            background: var(--bg-elevated);
            color: var(--text-primary);
            font-weight: 700;
            padding: 12px 16px;
            border-bottom: 1px solid var(--border-strong);
            border-right: 1px solid var(--border-subtle);
        }
        .mcq-match-table th:last-child { border-right: none; }
        .mcq-match-table td {
            padding: 11px 16px;
            border-bottom: 1px solid var(--border-subtle);
            border-right: 1px solid var(--border-subtle);
            vertical-align: top;
            line-height: 1.5;
        }
        .mcq-match-table td:last-child { border-right: none; }
        .mcq-match-table tr:last-child td { border-bottom: none; }
        .btn-anytime-submit {
            background: linear-gradient(135deg, #10b981, #059669) !important;
            color: #ffffff !important;
            border: 1px solid rgba(16, 185, 129, 0.6) !important;
            font-weight: 800 !important;
            box-shadow: 0 4px 14px rgba(16, 185, 129, 0.28);
            transition: transform 0.15s ease, box-shadow 0.15s ease;
        }
        .btn-anytime-submit:hover {
            transform: translateY(-1px);
            box-shadow: 0 6px 18px rgba(16, 185, 129, 0.4);
        }
        /* Phase 6.1: Pre-Launch Practice Studio, Smart Filter Chips & Instant Learning UI */
        .qe-studio-card {
            max-width: 780px; margin: 12px auto; background: var(--bg-card);
            border: 1px solid var(--border-subtle); border-radius: 18px; padding: 22px 20px;
            box-shadow: var(--shadow-card); color: var(--text-primary); box-sizing: border-box;
        }
        .qe-mode-grid {
            display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 14px 0 16px 0;
        }
        .qe-mode-card {
            text-align: left; padding: 13px 14px; border-radius: 13px; cursor: pointer;
            font-family: inherit; border: 1.5px solid var(--border-strong); background: var(--bg-elevated);
            color: var(--text-primary); transition: 0.16s ease; position: relative;
        }
        .qe-mode-card:hover { border-color: var(--accent-primary); transform: translateY(-1px); }
        .qe-mode-card.active {
            border-color: var(--accent-primary); background: var(--accent-soft);
            box-shadow: 0 0 0 1px var(--accent-border), 0 8px 22px var(--accent-glow);
        }
        .qe-chip-row { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 8px; }
        .qe-filter-chip {
            display: inline-flex; align-items: center; gap: 5px; padding: 7px 12px;
            border-radius: 999px; font-size: 12px; font-weight: 800; cursor: pointer;
            font-family: inherit; border: 1.5px solid var(--border-strong);
            background: var(--bg-elevated); color: var(--text-secondary); transition: 0.14s ease;
        }
        .qe-filter-chip:hover:not(:disabled) { border-color: var(--accent-primary); color: var(--text-primary); }
        .qe-filter-chip.active {
            background: var(--accent-primary); color: var(--accent-on-primary);
            border-color: var(--accent-primary);
        }
        .qe-filter-chip:disabled { opacity: 0.42; cursor: not-allowed; }
        .qe-instant-verdict {
            margin-top: 14px; border-radius: 14px; padding: 14px 16px;
            border: 1.5px solid var(--border-subtle); background: var(--bg-elevated);
        }
        .qe-instant-verdict.is-correct {
            background: var(--status-success-bg); border-color: var(--status-success-border);
            border-left: 5px solid var(--status-success);
        }
        .qe-instant-verdict.is-wrong {
            background: var(--status-danger-bg); border-color: var(--status-danger-border);
            border-left: 5px solid var(--status-danger);
        }
        .qe-ask-ai-wrong-btn {
            display: inline-flex; align-items: center; justify-content: center; gap: 7px;
            padding: 9px 15px; border-radius: 10px; border: none; cursor: pointer;
            font-family: inherit; font-size: 12.5px; font-weight: 900;
            background: linear-gradient(135deg, #7c3aed 0%, #2563eb 100%);
            color: #ffffff; box-shadow: 0 4px 16px rgba(124, 58, 237, 0.38);
            transition: transform 0.15s ease, box-shadow 0.15s ease;
        }
        .qe-ask-ai-wrong-btn:hover { transform: translateY(-1px); box-shadow: 0 6px 20px rgba(124, 58, 237, 0.55); }
        .qe-ask-ai-subtle-btn {
            display: inline-flex; align-items: center; justify-content: center; gap: 6px;
            padding: 8px 13px; border-radius: 10px; cursor: pointer; font-family: inherit;
            font-size: 12px; font-weight: 800; border: 1px solid rgba(124, 58, 237, 0.45);
            background: rgba(124, 58, 237, 0.12); color: var(--text-primary);
        }
        .quiz-option.instant-locked { cursor: default !important; }
        .quiz-option.instant-locked:hover { transform: none !important; }
        .quiz-option.instant-correct {
            background: var(--status-success-bg) !important;
            border: 2px solid var(--status-success) !important;
            color: var(--text-primary) !important; font-weight: 700 !important;
        }
        .quiz-option.instant-wrong {
            background: var(--status-danger-bg) !important;
            border: 2px solid var(--status-danger) !important;
            color: var(--text-primary) !important; font-weight: 700 !important;
        }
        .quiz-option.instant-dim { opacity: 0.58; }
        @media (max-width: 640px) {
            .qe-studio-card { padding: 16px 14px; border-radius: 14px; }
            .qe-mode-grid { grid-template-columns: 1fr; }
        }
    `;
    document.head.appendChild(st);
})();

function shuffleArrayNonSerial(arr) {
    const copy = [...arr];
    for (let pass = 0; pass < 3; pass++) {
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
    }
    return copy;
}

function openStudentDiagramLightbox(imgSrc, captionText = '') {
    if (!imgSrc) return;
    const isBlobOrData = imgSrc.startsWith('blob:') || imgSrc.startsWith('data:image/');
    if (!isBlobOrData && typeof window.isSafeHttpUrl === 'function' && !window.isSafeHttpUrl(imgSrc)) {
        return;
    }
    let modal = document.getElementById('studentDiagramZoomModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'studentDiagramZoomModal';
        modal.style.cssText = 'position:fixed; inset:0; background:rgba(5,8,17,0.94); z-index:99999; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:20px;';
        modal.onclick = () => { modal.style.display = 'none'; };
        document.body.appendChild(modal);
    }
    const safeSrc = window.escapeHtml ? window.escapeHtml(imgSrc) : imgSrc;
    const safeCap = window.escapeHtml ? window.escapeHtml(captionText || '') : (captionText || '');
    modal.innerHTML = `
        <div style="max-width:95vw; max-height:85vh; background:#ffffff; padding:14px; border-radius:14px; box-shadow:0 15px 45px rgba(0,0,0,0.85); text-align:center;" onclick="event.stopPropagation()">
            <img src="${safeSrc}" style="max-width:88vw; max-height:74vh; object-fit:contain; display:block; margin:0 auto; border-radius:6px;">
            ${safeCap ? `<div style="color:#0f172a; font-weight:800; font-size:14px; margin-top:10px;">${safeCap}</div>` : ''}
        </div>
        <button type="button" style="margin-top:16px; background:#ef4444; color:#fff; border:none; padding:9px 22px; border-radius:30px; font-weight:800; cursor:pointer;">✕ Close Zoom</button>
    `;
    modal.style.display = 'flex';
}

function _qeGetProgressStorageKey() {
    const uid = (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) ? currentUser.uid : 'guest';
    return `mcqsprep_topic_progress_v2_${uid}`;
}

function _qeReadAllTopicsProgressMap() {
    try {
        const raw = localStorage.getItem(_qeGetProgressStorageKey());
        return raw ? JSON.parse(raw) : {};
    } catch (e) {
        return {};
    }
}

function _qeWriteAllTopicsProgressMap(mapObj) {
    try {
        localStorage.setItem(_qeGetProgressStorageKey(), JSON.stringify(mapObj));
    } catch (e) {}
}

function _qeGetTopicProgressRecord(pathStr) {
    if (!pathStr) return { correctIds: [], wrongIds: [], skippedIds: [], inProgress: null };
    const map = _qeReadAllTopicsProgressMap();
    return map[pathStr] || { correctIds: [], wrongIds: [], skippedIds: [], inProgress: null };
}

window.evaluateMcqsQuestionAnswer = function(qObj, selectedVal) {
    if (!qObj || selectedVal === undefined || selectedVal === null || String(selectedVal).trim() === '') return false;
    if (qObj.questionType === 'numerical') {
        const uNum = Number(String(selectedVal).trim());
        const cNum = Number(String(qObj.numericalAnswer ?? '').trim());
        if (!Number.isFinite(uNum) || !Number.isFinite(cNum)) return false;
        const tol = Number.isFinite(Number(qObj.numericalTolerance)) ? Math.abs(Number(qObj.numericalTolerance)) : 0;
        return Math.abs(uNum - cNum) <= (tol + 1e-6);
    }
    const correctArr = Array.isArray(qObj.correctAnswers) ? qObj.correctAnswers : [qObj.correctAnswer || 'A'];
    const userArr = Array.isArray(selectedVal) ? selectedVal : [String(selectedVal).trim().toUpperCase()];
    if (userArr.length === 0) return false;
    return userArr.every(ans => correctArr.includes(ans)) && correctArr.every(ans => userArr.includes(ans));
};

function _qeIsAnsweredCorrectly(qObj, selectedVal) {
    return window.evaluateMcqsQuestionAnswer(qObj, selectedVal);
}

// Universal CBT Launcher for any Chapter / PYQ / Mock Test folder
window.launchFolderAsTimedCbt = async function(optionalPathStr) {
    const targetPath = (typeof optionalPathStr === 'string' && optionalPathStr.trim())
        ? optionalPathStr.trim()
        : (Array.isArray(currentPath) ? currentPath.join(' > ') : '');
    if (!targetPath) return;

    const mc = document.getElementById('dynamic-content');
    if (mc) {
        mc.innerHTML = window.McqsSkeleton
            ? window.McqsSkeleton.quiz('Preparing NTA CBT Paper...')
            : `<div class="card page-transition" style="text-align:center; padding:45px 20px;"><p style="color:var(--text-muted);">Preparing NTA CBT Paper...</p></div>`;
    }

    try {
        const rootExam = targetPath.split(' > ')[0];
        let pool = typeof window.getFastExamPoolForTools === 'function'
            ? await window.getFastExamPoolForTools(rootExam, 0)
            : [];
        let exact = [], child = [];
        pool.forEach(item => {
            const p = String(item.path || '').trim();
            if (p === targetPath) exact.push(item);
            else if (p.startsWith(targetPath + ' > ')) child.push(item);
        });
        let docs = exact.length > 0 ? exact : child;

        if (docs.length === 0) {
            const snap = await db.collection('content')
                .where('path', '>=', targetPath)
                .where('path', '<=', targetPath + '\uf8ff')
                .limit(250)
                .get();
            const fetched = [];
            snap.forEach(doc => {
                const d = doc.data();
                if ((!d.type || d.type === 'mcq') && d.lifecycleStatus !== 'draft' && d.lifecycleStatus !== 'verified') fetched.push({ id: doc.id, ...d });
            });
            fetched.forEach(item => {
                const p = String(item.path || '').trim();
                if (p === targetPath) exact.push(item);
                else if (p.startsWith(targetPath + ' > ')) child.push(item);
            });
            docs = exact.length > 0 ? exact : child;
        }

        if (docs.length === 0) {
            if (typeof showNotification === 'function') showNotification('⚠️ No questions uploaded to this folder yet.');
            if (typeof goBack === 'function') goBack();
            return;
        }

        const niceTitle = targetPath.split(' > ').map(s => s.replace(/^\d+\.\s*/, '')).slice(-2).join(' — ');
        if (typeof window.launchCbtExamSession === 'function') {
            await window.launchCbtExamSession({
                title: niceTitle || targetPath,
                examKey: rootExam,
                quizPath: targetPath,
                questions: shuffleArrayNonSerial(docs)
            });
        }
    } catch (err) {
        if (typeof showNotification === 'function') showNotification('❌ CBT Load Error: ' + err.message);
    }
};

window.saveLiveQuizSessionProgress = function() {
    if (!currentQuizPath || currentQuizPath === 'Daily Quiz Challenge' || currentQuizPath.startsWith('Daily Quiz Challenge > ')) return;
    if (!Array.isArray(currentQuestions) || currentQuestions.length === 0) return;

    const map = _qeReadAllTopicsProgressMap();
    const rec = map[currentQuizPath] || { correctIds: [], wrongIds: [], skippedIds: [], inProgress: null };
    const answeredCount = userAnswers ? Object.keys(userAnswers).length : 0;

    if (answeredCount > 0) {
        rec.inProgress = {
            questionIds: currentQuestions.map(q => q.id),
            currentIndex: typeof currentIndex === 'number' ? currentIndex : 0,
            userAnswers: { ...(userAnswers || {}) },
            timeSpent: { ...(timeSpent || {}) },
            practiceMode: currentPracticeMode || 'timed',
            instantRevealedMap: currentPracticeMode === 'instant' ? { ...(instantRevealedMap || {}) } : {},
            updatedAt: Date.now()
        };
        map[currentQuizPath] = rec;
        _qeWriteAllTopicsProgressMap(map);
    }
};

window.recordSubmittedQuizMastery = function() {
    if (!currentQuizPath || currentQuizPath === 'Daily Quiz Challenge') return;
    if (!Array.isArray(currentQuestions) || currentQuestions.length === 0) return;

    const map = _qeReadAllTopicsProgressMap();
    const rec = map[currentQuizPath] || { correctIds: [], wrongIds: [], skippedIds: [], inProgress: null };
    const correctSet = new Set(rec.correctIds || []);
    const wrongSet = new Set(rec.wrongIds || []);
    const skippedSet = new Set(rec.skippedIds || []);

    currentQuestions.forEach(q => {
        if (!q || !q.id) return;
        const ans = userAnswers ? userAnswers[q.id] : undefined;
        const hasAns = ans !== undefined && ans !== null && (!Array.isArray(ans) || ans.length > 0);

        if (!hasAns) {
            if (!correctSet.has(q.id) && !wrongSet.has(q.id)) skippedSet.add(q.id);
        } else if (_qeIsAnsweredCorrectly(q, ans)) {
            correctSet.add(q.id);
            wrongSet.delete(q.id);
            skippedSet.delete(q.id);
        } else {
            wrongSet.add(q.id);
            correctSet.delete(q.id);
            skippedSet.delete(q.id);
        }

        if (q.path && q.path !== currentQuizPath) {
            const subRec = map[q.path] || { correctIds: [], wrongIds: [], skippedIds: [], inProgress: null };
            const sCorr = new Set(subRec.correctIds || []);
            const sWrong = new Set(subRec.wrongIds || []);
            const sSkip = new Set(subRec.skippedIds || []);
            if (!hasAns) {
                if (!sCorr.has(q.id) && !sWrong.has(q.id)) sSkip.add(q.id);
            } else if (_qeIsAnsweredCorrectly(q, ans)) {
                sCorr.add(q.id); sWrong.delete(q.id); sSkip.delete(q.id);
            } else {
                sWrong.add(q.id); sCorr.delete(q.id); sSkip.delete(q.id);
            }
            subRec.correctIds = Array.from(sCorr);
            subRec.wrongIds = Array.from(sWrong);
            subRec.skippedIds = Array.from(sSkip);
            map[q.path] = subRec;
        }
    });

    rec.correctIds = Array.from(correctSet);
    rec.wrongIds = Array.from(wrongSet);
    rec.skippedIds = Array.from(skippedSet);
    rec.inProgress = null;
    map[currentQuizPath] = rec;
    _qeWriteAllTopicsProgressMap(map);
};

function _qeRecordSingleInstantMastery(q, selectedVal) {
    if (!q || !q.id) return;
    const isRight = _qeIsAnsweredCorrectly(q, selectedVal);
    if (window.McqsStudyPlanner && typeof window.McqsStudyPlanner.logMcqOutcome === 'function') {
        window.McqsStudyPlanner.logMcqOutcome(q.id, isRight);
    }
    const map = _qeReadAllTopicsProgressMap();
    const targets = Array.from(new Set([currentQuizPath, q.path].filter(Boolean)));
    targets.forEach(pKey => {
        if (pKey === 'Daily Quiz Challenge' || pKey.startsWith('Daily Quiz Challenge > ')) return;
        const rec = map[pKey] || { correctIds: [], wrongIds: [], skippedIds: [], inProgress: null };
        const corr = new Set(rec.correctIds || []);
        const wrong = new Set(rec.wrongIds || []);
        const skip = new Set(rec.skippedIds || []);
        if (isRight) {
            corr.add(q.id); wrong.delete(q.id); skip.delete(q.id);
        } else {
            wrong.add(q.id); corr.delete(q.id); skip.delete(q.id);
        }
        rec.correctIds = Array.from(corr);
        rec.wrongIds = Array.from(wrong);
        rec.skippedIds = Array.from(skip);
        map[pKey] = rec;
    });
    _qeWriteAllTopicsProgressMap(map);
}

window.triggerAnytimeQuizSubmit = function() {
    const total = Array.isArray(currentQuestions) ? currentQuestions.length : 0;
    const attempted = userAnswers ? Object.keys(userAnswers).filter(k => {
        const v = userAnswers[k];
        return v !== undefined && v !== null && String(v).trim() !== '';
    }).length : 0;
    const msg = currentPracticeMode === 'instant'
        ? `Finish Instant Learning session (${attempted}/${total} practiced) and view your Score Report & Solutions?`
        : (attempted < total
            ? `You have attempted ${attempted} out of ${total} questions.\n\nDo you want to save and submit your attempted questions now?`
            : `Submit your test (${attempted}/${total} attempted)?`);
    if (confirm(msg)) {
        submitQuiz(true);
    }
};

function _qeLaunchSession(pathString, questionsList, restoredSession = null, practiceMode = 'timed') {
    currentQuizPath = pathString;
    currentQuestions = questionsList;
    if (typeof currentTimer !== 'undefined' && currentTimer) clearInterval(currentTimer);

    currentPracticeMode = (restoredSession && restoredSession.practiceMode)
        ? restoredSession.practiceMode
        : (practiceMode === 'instant' ? 'instant' : 'timed');

    if (restoredSession) {
        currentIndex = Math.min(questionsList.length - 1, Math.max(0, restoredSession.currentIndex || 0));
        userAnswers = { ...(restoredSession.userAnswers || {}) };
        timeSpent = { ...(restoredSession.timeSpent || {}) };
        instantRevealedMap = (currentPracticeMode === 'instant' && restoredSession.instantRevealedMap)
            ? { ...restoredSession.instantRevealedMap }
            : {};
    } else {
        currentIndex = 0;
        userAnswers = {};
        timeSpent = {};
        instantRevealedMap = {};
    }

    renderQuizInterface();
    const currQ = currentQuestions[currentIndex];
    if (typeof startQuestionTimer === 'function' && !(currentPracticeMode === 'instant' && currQ && instantRevealedMap[currQ.id])) {
        startQuestionTimer();
    }
}

function _renderDailyQuizLockedScreen(mc, displayLabel, dailyState, cycleInfo) {
    if (window._dailyQuizCountdownInterval) {
        clearInterval(window._dailyQuizCountdownInterval);
        window._dailyQuizCountdownInterval = null;
    }

    const sum = dailyState.lastCompletedSummary || {};
    const pendingRetryCount = (dailyState.wrongIds?.length || 0) + (dailyState.skippedIds?.length || 0);
    const unlockTimeMs = cycleInfo.nextUnlock.getTime();

    const formatRemaining = (ms) => {
        const totalSec = Math.max(0, Math.floor(ms / 1000));
        const h = String(Math.floor(totalSec / 3600)).padStart(2, '0');
        const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
        const s = String(totalSec % 60).padStart(2, '0');
        return `${h}h : ${m}m : ${s}s`;
    };

    document.body.classList.remove('hide-ai-btn');
    document.body.classList.remove('hide-bottom-bar');
    document.body.classList.remove('mcqs-quiz-screen-active');

    mc.innerHTML = `
    <div class="card page-transition" style="text-align:center; padding: 38px 22px; max-width: 600px; margin: 18px auto; border: 1.5px solid rgba(16, 185, 129, 0.45);">
        <div style="font-size: 46px; margin-bottom: 8px;">✅</div>
        <h2 class="section-title" style="justify-content:center; font-size: 22px; margin-bottom: 8px;">Today's ${displayLabel} Completed!</h2>
        <p style="color: var(--text-muted); font-size: 13.5px; line-height: 1.6; margin-bottom: 22px;">
            You have finished today's 20-question Daily Quiz. Your next fresh set of 20 questions unlocks tomorrow morning at <b style="color: var(--primary-yellow);">12:01 AM</b>.
        </p>

        <div style="background: linear-gradient(145deg, rgba(253,184,19,0.12), #090e1a); border: 1.5px solid rgba(253,184,19,0.45); border-radius: 14px; padding: 18px; margin-bottom: 20px;">
            <div style="font-size: 11px; font-weight: 800; color: var(--primary-yellow); text-transform: uppercase; letter-spacing: 0.8px;">⏰ Next 20 Fresh Questions Unlock In</div>
            <div id="dailyUnlockCountdownClock" style="font-size: 32px; font-weight: 900; color: #ffffff; margin-top: 6px; letter-spacing: 1px;">${formatRemaining(unlockTimeMs - Date.now())}</div>
            <div style="font-size: 11.5px; color: #94a3b8; margin-top: 4px;">Unlocks automatically at 12:01 AM local time</div>
        </div>

        ${sum.totalQuestions ? `
        <div style="display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:8px; margin-bottom: 18px;">
            <div style="background:#090e1a; border:1px solid var(--border-color); border-radius:10px; padding:10px 6px;">
                <div style="font-size:18px; font-weight:900; color:var(--primary-yellow);">${sum.score ?? 0}</div>
                <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Score</div>
            </div>
            <div style="background:#090e1a; border:1px solid rgba(16,185,129,0.35); border-radius:10px; padding:10px 6px;">
                <div style="font-size:18px; font-weight:900; color:#10b981;">${sum.correctCount ?? 0}</div>
                <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Correct</div>
            </div>
            <div style="background:#090e1a; border:1px solid rgba(239,68,68,0.35); border-radius:10px; padding:10px 6px;">
                <div style="font-size:18px; font-weight:900; color:#ef4444;">${sum.wrongCount ?? 0}</div>
                <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Wrong</div>
            </div>
            <div style="background:#090e1a; border:1px solid rgba(234,179,8,0.35); border-radius:10px; padding:10px 6px;">
                <div style="font-size:18px; font-weight:900; color:#eab308;">${sum.skippedCount ?? 0}</div>
                <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Skipped</div>
            </div>
        </div>` : ''}

        ${pendingRetryCount > 0 ? `
        <div style="background: rgba(56,189,248,0.1); border-left: 3px solid #38bdf8; padding: 10px 14px; border-radius: 8px; margin-bottom: 22px; text-align: left; font-size: 12.5px; color: #cbd5e1;">
            🧬 <b style="color:#38bdf8;">Smart Revision Queued:</b> Your <b>${pendingRetryCount}</b> previously wrong/skipped question${pendingRetryCount === 1 ? '' : 's'} will be mixed into tomorrow's fresh 20-question set until you master them!
        </div>` : ''}

        <div style="display:flex; gap:12px; justify-content:center; flex-wrap:wrap;">
            <button id="btnDailyUnlockNow" class="btn-exam btn-yellow-glow" onclick="_initiateQuizEngine()" style="display:none; background:var(--primary-yellow); color:#000; border:none; padding:12px 22px; font-weight:800;">🚀 Start New 20-MCQ Daily Quiz</button>
            <button class="btn-exam" onclick="jumpToSection(['Daily Quiz Challenge'])" style="background:#0d1527; border:1px solid var(--border-color); padding:11px 20px;">📅 Other Daily Quizzes</button>
            <button class="btn-exam" onclick="goHome()" style="background:#1c1c24; border:1px solid #333; padding:11px 20px;">🏠 Home</button>
        </div>
    </div>`;

    window._dailyQuizCountdownInterval = setInterval(() => {
        const clockEl = document.getElementById('dailyUnlockCountdownClock');
        if (!clockEl) {
            clearInterval(window._dailyQuizCountdownInterval);
            window._dailyQuizCountdownInterval = null;
            return;
        }
        const rem = unlockTimeMs - Date.now();
        if (rem <= 0) {
            clockEl.innerText = '00h : 00m : 00s — UNLOCKED!';
            clockEl.style.color = '#10b981';
            const unlockBtn = document.getElementById('btnDailyUnlockNow');
            if (unlockBtn) unlockBtn.style.display = 'inline-flex';
            clearInterval(window._dailyQuizCountdownInterval);
            window._dailyQuizCountdownInterval = null;
        } else {
            clockEl.innerText = formatRemaining(rem);
        }
    }, 1000);
}

function _computeExamWeightedQuotas(examDisplayName, detectedSubjects, totalQuota, cycleDateStr) {
    const cleanExam = String(examDisplayName || '').toLowerCase();
    const dateSeed = String(cycleDateStr || '2026-01-01').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

    const allocateByWeights = (groups, total) => {
        if (!groups.length || total <= 0) return [];
        const weightSum = groups.reduce((s, g) => s + g.weight, 0) || 1;
        const raw = groups.map((g, idx) => {
            const exact = (g.weight / weightSum) * total;
            return { ...g, quota: Math.floor(exact), rem: exact - Math.floor(exact), tieOrder: (idx + dateSeed) % groups.length };
        });
        let used = raw.reduce((s, g) => s + g.quota, 0);
        const byRem = [...raw].sort((a, b) => (b.rem - a.rem) || (a.tieOrder - b.tieOrder));
        for (let i = 0; used < total && i < byRem.length; i++, used++) {
            byRem[i].quota += 1;
        }
        return raw;
    };

    let groupDefs = null;

    if (/\bneet\b/i.test(cleanExam)) {
        groupDefs = [
            { id: 'biology', weight: 0.50, match: s => /botany|zoology|biology|life\s*science/i.test(s) },
            { id: 'physics', weight: 0.25, match: s => /physics/i.test(s) },
            { id: 'chemistry', weight: 0.25, match: s => /chemistry/i.test(s) }
        ];
    } else if (/\bjee\b/i.test(cleanExam)) {
        groupDefs = [
            { id: 'physics', weight: 1 / 3, match: s => /physics/i.test(s) },
            { id: 'chemistry', weight: 1 / 3, match: s => /chemistry/i.test(s) },
            { id: 'mathematics', weight: 1 / 3, match: s => /\bmath|mathematics|maths\b/i.test(s) }
        ];
    }

    if (groupDefs) {
        const activeGroups = [];
        const assignedSubjs = new Set();

        groupDefs.forEach(def => {
            const matched = detectedSubjects.filter(s => def.match(s));
            if (matched.length > 0) {
                matched.forEach(s => assignedSubjs.add(s));
                activeGroups.push({ id: def.id, weight: def.weight, subjects: matched });
            }
        });

        const leftoverSubjs = detectedSubjects.filter(s => !assignedSubjs.has(s));
        if (activeGroups.length > 0) {
            if (leftoverSubjs.length > 0) {
                activeGroups.push({ id: 'other', weight: 0.05, subjects: leftoverSubjs });
            }
            return allocateByWeights(activeGroups, totalQuota);
        }
    }

    const equalGroups = detectedSubjects.map(s => ({ id: s, weight: 1, subjects: [s] }));
    return allocateByWeights(equalGroups, totalQuota);
}

window.launchCustomQuestionSet = function(titlePath, questionsList, practiceMode = 'instant') {
    if (!Array.isArray(questionsList) || questionsList.length === 0) return;
    window.__mcqsPreloadedQuizSession = {
        titlePath: String(titlePath || 'Targeted Practice'),
        questionsList: [...questionsList],
        practiceMode: practiceMode === 'timed' ? 'timed' : 'instant'
    };
    if (window.McqsRouter) window.McqsRouter.navigate('/quiz');
    else window.location.hash = '#/quiz';
};

async function _initiateQuizEngine(optionalPathString) {
    document.body.classList.add('hide-ai-btn');
    document.body.classList.add('hide-bottom-bar');

    if (window.__mcqsPreloadedQuizSession) {
        const pre = window.__mcqsPreloadedQuizSession;
        window.__mcqsPreloadedQuizSession = null;
        _qeLaunchSession(pre.titlePath, pre.questionsList, null, pre.practiceMode);
        return;
    }

    const mc = document.getElementById('dynamic-content');
    let targetPath = (typeof optionalPathString === 'string' && optionalPathString.trim())
        ? optionalPathString.trim()
        : currentPath.join(" > ");

    if (!targetPath) {
        mc.innerHTML = "<div class='card'><p>Invalid quiz path.</p><button class='btn-exam' onclick='goBack()'>Go Back</button></div>";
        return;
    }

    let isDailyQuiz = false;
    let originalPath = targetPath;
    let dailyExamKey = "";
    let cleanExamName = "";

    const pathSegments = targetPath.split(" > ").filter(Boolean);
    if (pathSegments[0] === "Daily Quiz Challenge" && pathSegments.length > 1) {
        isDailyQuiz = true;
        dailyExamKey = pathSegments[1];
        targetPath = dailyExamKey;
        originalPath = `Daily Quiz Challenge > ${dailyExamKey}`;

        cleanExamName = (typeof getTopicDisplayName === 'function'
            ? getTopicDisplayName([dailyExamKey], dailyExamKey)
            : dailyExamKey).replace(/^\d+\.\s*/, '').trim();

        if (/\bboards?\b/i.test(dailyExamKey) || /\bboards?\b/i.test(cleanExamName)) {
            mc.innerHTML = `<div class="card page-transition" style="text-align:center; padding: 40px 20px;">
                <h2 class="section-title" style="justify-content:center;">Section Unavailable</h2>
                <p style="color:var(--text-muted); margin-bottom:20px;">Board exams are not part of Daily Quiz Challenge.</p>
                <button class="btn-exam" onclick="jumpToSection(['Daily Quiz Challenge'])" style="background:#0d1527; border:1px solid var(--border-color);">← Back to Daily Quiz</button>
            </div>`;
            return;
        }
    }

    const displayLabel = isDailyQuiz
        ? `${cleanExamName} Daily Quiz`
        : originalPath.replace(/^\d+\.\s*/, '');

    mc.innerHTML = window.McqsSkeleton
        ? window.McqsSkeleton.quiz('Preparing ' + displayLabel)
        : `<div class="card page-transition" style="text-align:center; padding: 50px 20px;"><p style="color:var(--text-muted);">Loading questions...</p></div>`;

    try {
        const shuffleInPlace = (arr) => {
            for (let i = arr.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [arr[i], arr[j]] = [arr[j], arr[i]];
            }
            return arr;
        };

        if (isDailyQuiz) {
            const DAILY_LIMIT = 20;
            const cycleInfo = typeof getDailyQuizCycleInfo === 'function'
                ? getDailyQuizCycleInfo()
                : { cycleDate: new Date().toISOString().slice(0, 10), nextUnlock: new Date(Date.now() + 86400000), msRemaining: 86400000 };

            const dailyState = typeof getDailyQuizState === 'function'
                ? await getDailyQuizState(originalPath)
                : { correctIds: [], wrongIds: [], skippedIds: [], lastCompletedCycle: '', assignedCycle: '', assignedIds: [] };

            // 1. Check 12:01 AM daily lock
            if (dailyState.lastCompletedCycle === cycleInfo.cycleDate) {
                _renderDailyQuizLockedScreen(mc, displayLabel, dailyState, cycleInfo);
                return;
            }

            // 2. Phase 2 Fast Loader: IndexedDB (0 reads) -> quiz_packs (1-3 reads) -> Bounded Fallback
            const versions = typeof window.getLiveCacheVersions === 'function'
                ? await window.getLiveCacheVersions()
                : { contentVersion: 1, packsBuiltVersion: 0 };
            const examCacheKey = `exam_pool_v2::${dailyExamKey}`;
            const rawDocs = [];
            const docById = new Map();

            let loadedItems = null;

            if (window.McqsFastCache) {
                const cached = await window.McqsFastCache.get(examCacheKey);
                if (cached && Array.isArray(cached.data) && cached.data.length > 0 && cached.version === versions.contentVersion) {
                    loadedItems = cached.data;
                }
            }

            if (!loadedItems && versions.packsBuiltVersion >= versions.contentVersion && versions.packsBuiltVersion > 0) {
                try {
                    const packSnap = await db.collection('quiz_packs')
                        .where('examKey', '==', dailyExamKey)
                        .get();
                    const unpacked = [];
                    packSnap.forEach(doc => {
                        const items = doc.data()?.items;
                        if (Array.isArray(items)) unpacked.push(...items);
                    });
                    if (unpacked.length > 0) loadedItems = unpacked;
                } catch (packErr) {}
            }

            if (!loadedItems) {
                const snapshot = await db.collection("content")
                    .where("path", ">=", dailyExamKey)
                    .where("path", "<=", dailyExamKey + "\uf8ff")
                    .limit(1200)
                    .get();
                loadedItems = [];
                snapshot.forEach(doc => {
                    const d = doc.data();
                    const docPath = String(d.path || "").trim();
                    const belongsToExam = (docPath === dailyExamKey) || docPath.startsWith(dailyExamKey + " > ");
                    const isValidMcq = (!d.type || d.type === "mcq") && d.lifecycleStatus !== 'draft' && d.lifecycleStatus !== 'verified' && !d.fileUrl && (d.question || d.imageUrl) && d.options && d.options.A && d.options.B;
                    if (belongsToExam && isValidMcq) {
                        loadedItems.push({ id: doc.id, ...d });
                    }
                });
            }

            if (window.McqsFastCache && loadedItems.length > 0) {
                await window.McqsFastCache.set(examCacheKey, loadedItems, versions.contentVersion);
            }

            loadedItems.forEach(item => {
                const docPath = String(item.path || "").trim();
                const belongsToExam = (docPath === dailyExamKey) || docPath.startsWith(dailyExamKey + " > ");
                const isValidMcq = (!item.type || item.type === "mcq") && !item.fileUrl && (item.question || item.imageUrl) && item.options && item.options.A && item.options.B;
                if (belongsToExam && isValidMcq) {
                    rawDocs.push(item);
                    docById.set(item.id, item);
                }
            });

            if (rawDocs.length === 0) {
                mc.innerHTML = `<div class="card page-transition" style="text-align:center; padding: 40px 20px;">
                    <h2 class="section-title" style="justify-content:center;">No Questions Found</h2>
                    <p style="color:var(--text-muted); margin-bottom:25px;">No MCQs have been uploaded under <b>${displayLabel}</b> yet.</p>
                    <button class="btn-exam" onclick="goBack()" style="background:#0d1527; border:1px solid var(--border-color); width: 150px;">&larr; Go Back</button>
                </div>`;
                return;
            }

            // 3. Restore today's already-assigned set if exited early
            if (dailyState.assignedCycle === cycleInfo.cycleDate && Array.isArray(dailyState.assignedIds) && dailyState.assignedIds.length > 0) {
                const restored = dailyState.assignedIds.map(id => docById.get(id)).filter(Boolean);
                if (restored.length > 0) {
                    currentQuestions = restored;
                    currentQuizPath = originalPath;
                    currentIndex = 0;
                    userAnswers = {};
                    timeSpent = {};
                    currentPracticeMode = 'timed'; instantRevealedMap = {};
                    renderQuizInterface();
                    startQuestionTimer();
                    return;
                }
            }

            // 4. Build mastered vs retry sets
            const getQuestionSig = (q) => {
                const qText = String(q.rawQuestionText || q.question || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
                const optA = String(q.options?.A || '').replace(/\s+/g, ' ').trim().toLowerCase();
                const optB = String(q.options?.B || '').replace(/\s+/g, ' ').trim().toLowerCase();
                return `${qText}||${optA}||${optB}`;
            };

            const correctSet = new Set(dailyState.correctIds || []);
            const wrongSet = new Set(dailyState.wrongIds || []);
            const skippedSet = new Set(dailyState.skippedIds || []);

            try {
                const uid = ((typeof currentUser !== 'undefined' && currentUser) || window.currentUser)?.uid || 'guest';
                const topicProgMap = JSON.parse(localStorage.getItem(`mcqsprep_topic_progress_v2_${uid}`) || '{}');
                Object.keys(topicProgMap).forEach(pKey => {
                    if (pKey === dailyExamKey || pKey.startsWith(dailyExamKey + ' > ') || pKey === originalPath) {
                        const rec = topicProgMap[pKey] || {};
                        (rec.wrongIds || []).forEach(id => { if (!correctSet.has(id)) wrongSet.add(id); });
                        (rec.skippedIds || []).forEach(id => { if (!correctSet.has(id) && !wrongSet.has(id)) skippedSet.add(id); });
                    }
                });
            } catch (e) {}

            const correctSigSet = new Set();
            const wrongSigSet = new Set();
            const skippedSigSet = new Set();

            rawDocs.forEach(q => {
                const sig = getQuestionSig(q);
                if (correctSet.has(q.id)) correctSigSet.add(sig);
            });
            rawDocs.forEach(q => {
                const sig = getQuestionSig(q);
                if (correctSigSet.has(sig)) return;
                if (wrongSet.has(q.id)) wrongSigSet.add(sig);
                else if (skippedSet.has(q.id)) skippedSigSet.add(sig);
            });

            const isMixedCopyPath = (p) => {
                const leaf = String(p || '').split(' > ').pop().replace(/^\d+\.\s*/, '').trim().toLowerCase();
                return leaf === 'mixed';
            };
            rawDocs.sort((a, b) => Number(isMixedCopyPath(a.path)) - Number(isMixedCopyPath(b.path)));

            // 5. Deduplicate & bucket by Subject -> Retry/Fresh -> Difficulty
            const seenSig = new Set();
            const uniqueTotalDocs = [];
            const subjectPools = {};
            let totalAvailableEligible = 0;

            rawDocs.forEach(q => {
                const sig = getQuestionSig(q);
                if (seenSig.has(sig)) return;
                seenSig.add(sig);
                uniqueTotalDocs.push(q);

                if (correctSet.has(q.id) || correctSigSet.has(sig)) return;

                const parts = String(q.path || '').split(' > ').map(s => s.trim()).filter(Boolean);
                let subj = 'General';
                if (parts.length > 1) {
                    const p1Low = parts[1].replace(/^\d+\.\s*/, '').trim().toLowerCase();
                    if (['mcqs practice', 'mcq practice', 'mock test', 'practice paper', 'pyqs', 'pyq', 'question bank'].includes(p1Low) && parts.length > 2) {
                        subj = parts[2].replace(/^\d+\.\s*/, '').trim();
                    } else {
                        subj = parts[1].replace(/^\d+\.\s*/, '').trim();
                    }
                }
                if (['easy', 'medium', 'hard', 'mixed'].includes(subj.toLowerCase())) subj = 'General';

                const leaf = (parts[parts.length - 1] || '').replace(/^\d+\.\s*/, '').trim().toLowerCase();
                const rawDiff = (['easy', 'medium', 'hard', 'mixed'].includes(leaf) ? leaf : (q.sourceDifficulty || q.level || 'mixed')).toLowerCase();
                const diff = ['easy', 'medium', 'hard'].includes(rawDiff) ? rawDiff : 'mixed';

                const isWrong = wrongSet.has(q.id) || wrongSigSet.has(sig);
                const isSkipped = !isWrong && (skippedSet.has(q.id) || skippedSigSet.has(sig));

                if (!subjectPools[subj]) {
                    subjectPools[subj] = {
                        retryWrong: { easy: [], medium: [], hard: [], mixed: [] },
                        retrySkipped: { easy: [], medium: [], hard: [], mixed: [] },
                        fresh: { easy: [], medium: [], hard: [], mixed: [] }
                    };
                }

                if (isWrong) subjectPools[subj].retryWrong[diff].push(q);
                else if (isSkipped) subjectPools[subj].retrySkipped[diff].push(q);
                else subjectPools[subj].fresh[diff].push(q);

                totalAvailableEligible++;
            });

            if (totalAvailableEligible === 0) {
                const safeResetPath = originalPath.replace(/'/g, "\\'");
                mc.innerHTML = `<div class="card page-transition" style="text-align:center; padding: 45px 24px; max-width: 560px; margin: 20px auto;">
                    <div style="font-size:48px; margin-bottom:10px;">🎉</div>
                    <h2 class="section-title" style="justify-content:center;">All Uploaded Questions Mastered!</h2>
                    <p style="color:var(--text-muted); margin-bottom:24px; line-height:1.6;">
                        You have mastered all <b>${uniqueTotalDocs.length}</b> uploaded questions in <b>${displayLabel}</b>!
                        New questions uploaded to this exam will appear automatically, or you can reset your Daily Quiz history to practice again.
                    </p>
                    <div style="display:flex; gap:12px; justify-content:center; flex-wrap:wrap;">
                        <button class="btn-exam btn-yellow-glow" onclick="resetProgress('${safeResetPath}')" style="background:var(--primary-yellow); color:#000; border:none; padding:12px 22px; font-weight:800;">🔄 Reset Daily Quiz History</button>
                        <button class="btn-exam" onclick="goBack()" style="background:#0d1527; border:1px solid var(--border-color); padding:12px 20px;">&larr; Go Back</button>
                    </div>
                </div>`;
                return;
            }

            const diffKeys = ['easy', 'medium', 'hard', 'mixed'];
            const allSubjects = Object.keys(subjectPools);
            allSubjects.forEach(s => {
                diffKeys.forEach(d => {
                    shuffleInPlace(subjectPools[s].retryWrong[d]);
                    shuffleInPlace(subjectPools[s].retrySkipped[d]);
                    shuffleInPlace(subjectPools[s].fresh[d]);
                });
            });

            const weightedGroups = _computeExamWeightedQuotas(cleanExamName, allSubjects, DAILY_LIMIT, cycleInfo.cycleDate);
            const diffCycle = shuffleInPlace(['easy', 'medium', 'hard', 'mixed']);

            const popOneFromPool = (poolObj, startOffset) => {
                for (let i = 0; i < diffCycle.length; i++) {
                    const dk = diffCycle[(startOffset + i) % diffCycle.length];
                    if (poolObj[dk].length > 0) return poolObj[dk].pop();
                }
                return null;
            };

            const countGroupRetries = (subjList) => {
                let c = 0;
                subjList.forEach(s => {
                    diffKeys.forEach(d => {
                        c += subjectPools[s].retryWrong[d].length + subjectPools[s].retrySkipped[d].length;
                    });
                });
                return c;
            };

            const selected = [];
            let globalRetriesPicked = 0;
            const GLOBAL_SOFT_RETRY_CAP = 7;

            weightedGroups.forEach((grp, gIdx) => {
                const subjs = shuffleInPlace([...grp.subjects]);
                const quota = grp.quota;
                let pickedForGroup = 0;

                const availRetries = countGroupRetries(subjs);
                const groupRetryTarget = Math.min(
                    availRetries,
                    Math.max(0, GLOBAL_SOFT_RETRY_CAP - globalRetriesPicked),
                    quota > 0 ? Math.max(1, Math.round(quota * 0.35)) : 0
                );

                let retryRound = 0;
                let pickedRetriesHere = 0;
                while (pickedRetriesHere < groupRetryTarget && pickedForGroup < quota) {
                    let added = false;
                    for (let i = 0; i < subjs.length && pickedRetriesHere < groupRetryTarget && pickedForGroup < quota; i++) {
                        const sp = subjectPools[subjs[i]];
                        const q = popOneFromPool(sp.retryWrong, gIdx + retryRound + i) || popOneFromPool(sp.retrySkipped, gIdx + retryRound + i);
                        if (q) {
                            selected.push(q);
                            pickedForGroup++;
                            pickedRetriesHere++;
                            globalRetriesPicked++;
                            added = true;
                        }
                    }
                    if (!added) break;
                    retryRound++;
                }

                let freshRound = 0;
                while (pickedForGroup < quota) {
                    let added = false;
                    for (let i = 0; i < subjs.length && pickedForGroup < quota; i++) {
                        const q = popOneFromPool(subjectPools[subjs[i]].fresh, gIdx + freshRound + i);
                        if (q) {
                            selected.push(q);
                            pickedForGroup++;
                            added = true;
                        }
                    }
                    if (!added) break;
                    freshRound++;
                }

                let extraRetryRound = 0;
                while (pickedForGroup < quota) {
                    let added = false;
                    for (let i = 0; i < subjs.length && pickedForGroup < quota; i++) {
                        const sp = subjectPools[subjs[i]];
                        const q = popOneFromPool(sp.retryWrong, gIdx + extraRetryRound + i) || popOneFromPool(sp.retrySkipped, gIdx + extraRetryRound + i);
                        if (q) {
                            selected.push(q);
                            pickedForGroup++;
                            globalRetriesPicked++;
                            added = true;
                        }
                    }
                    if (!added) break;
                    extraRetryRound++;
                }
            });

            const shuffledSubjsAll = shuffleInPlace([...allSubjects]);
            let fillRound = 0;
            while (selected.length < DAILY_LIMIT) {
                let added = false;
                for (let i = 0; i < shuffledSubjsAll.length && selected.length < DAILY_LIMIT; i++) {
                    const sp = subjectPools[shuffledSubjsAll[i]];
                    const q = popOneFromPool(sp.fresh, fillRound + i)
                        || popOneFromPool(sp.retryWrong, fillRound + i)
                        || popOneFromPool(sp.retrySkipped, fillRound + i);
                    if (q) {
                        selected.push(q);
                        added = true;
                    }
                }
                if (!added) break;
                fillRound++;
            }

            const finalDailySet = shuffleInPlace(selected);

            if (typeof saveDailyQuizState === 'function') {
                await saveDailyQuizState(originalPath, {
                    assignedCycle: cycleInfo.cycleDate,
                    assignedIds: finalDailySet.map(q => q.id)
                });
            }

            currentQuestions = finalDailySet;
            currentQuizPath = originalPath;
            currentIndex = 0;
            userAnswers = {};
            timeSpent = {};
            currentPracticeMode = 'timed'; instantRevealedMap = {};

            renderQuizInterface();
            startQuestionTimer();
            return;
        }

        // Standard (non-Daily) Quiz Engine: 4-Layer Phase 2 Fast Cache + Native Resume / Smart New Practice
        const stdVersions = typeof window.getLiveCacheVersions === 'function'
            ? await window.getLiveCacheVersions()
            : { contentVersion: 1, packsBuiltVersion: 0 };
        const chapterCacheKey = `chapter_pool_v2::${targetPath}`;
        const rootExamKey = targetPath.split(' > ')[0];
        const examCacheKey = `exam_pool_v2::${rootExamKey}`;

        const splitExactAndChild = (itemsList) => {
            const exact = [];
            const child = [];
            (itemsList || []).forEach(item => {
                if (!item || (item.type && item.type !== 'mcq')) return;
                if (item.lifecycleStatus === 'draft' || item.lifecycleStatus === 'verified') return;
                const p = String(item.path || '').trim();
                if (p === targetPath) exact.push(item);
                else if (p.startsWith(targetPath + ' > ')) child.push(item);
            });
            return exact.length > 0 ? exact : child;
        };

        let allDocs = [];

        // Layer 0 (Phase 4.3): Downloaded Offline Chapter in IndexedDB (0ms, works in Airplane Mode)
        if (typeof window.getOfflineChapterQuestions === 'function') {
            const offlineDocs = await window.getOfflineChapterQuestions(targetPath);
            if (Array.isArray(offlineDocs) && offlineDocs.length > 0 && (!navigator.onLine || window.isChapterDownloadedOffline(targetPath))) {
                allDocs = offlineDocs;
            }
        }

        // Layer 1: Direct chapter cache in IndexedDB (0 reads)
        if (window.McqsFastCache) {
            const cachedChap = await window.McqsFastCache.get(chapterCacheKey);
            if (cachedChap && Array.isArray(cachedChap.data) && cachedChap.data.length > 0 && cachedChap.version === stdVersions.contentVersion) {
                allDocs = [...cachedChap.data];
            }
        }

        // Layer 2: Reuse full exam pool already cached in IndexedDB (0 reads)
        if (allDocs.length === 0 && window.McqsFastCache && stdVersions.packsBuiltVersion >= stdVersions.contentVersion && stdVersions.packsBuiltVersion > 0) {
            const cachedExam = await window.McqsFastCache.get(examCacheKey);
            if (cachedExam && Array.isArray(cachedExam.data) && cachedExam.version === stdVersions.contentVersion) {
                allDocs = splitExactAndChild(cachedExam.data);
            }
        }

        // Layer 3: Download pre-packed exam chunks once (1-3 reads for ALL chapters of this exam)
        if (allDocs.length === 0 && stdVersions.packsBuiltVersion >= stdVersions.contentVersion && stdVersions.packsBuiltVersion > 0) {
            try {
                const packSnap = await db.collection('quiz_packs')
                    .where('examKey', '==', rootExamKey)
                    .get();
                const unpackedExam = [];
                packSnap.forEach(doc => {
                    const items = doc.data()?.items;
                    if (Array.isArray(items)) unpackedExam.push(...items);
                });
                if (unpackedExam.length > 0) {
                    if (window.McqsFastCache) {
                        await window.McqsFastCache.set(examCacheKey, unpackedExam, stdVersions.contentVersion);
                    }
                    allDocs = splitExactAndChild(unpackedExam);
                }
            } catch (packErr) {}
        }

        // Layer 4: Safe bounded Firestore fallback
        if (allDocs.length === 0) {
            const snapshot = await db.collection("content")
                .where("path", ">=", targetPath)
                .where("path", "<=", targetPath + "\uf8ff")
                .limit(350)
                .get();

            const fetched = [];
            snapshot.forEach(doc => {
                const d = doc.data();
                if (!d.type || d.type === "mcq") fetched.push({ id: doc.id, ...d });
            });
            allDocs = splitExactAndChild(fetched);

            if (window.McqsFastCache && allDocs.length > 0) {
                await window.McqsFastCache.set(chapterCacheKey, allDocs, stdVersions.contentVersion);
            }
        }

        if (allDocs.length === 0) {
            mc.innerHTML = `<div class="card page-transition" style="text-align:center; padding: 40px 20px;">
                <h2 class="section-title" style="justify-content:center;">No Questions Found</h2>
                <p style="color:var(--text-muted); margin-bottom:25px;">No MCQs have been uploaded to <b>${window.escapeHtml ? window.escapeHtml(targetPath) : targetPath}</b> yet.</p>
                <button class="btn-exam" onclick="goBack()" style="background:#0d1527; border:1px solid var(--border-color); width: 150px;">&larr; Go Back</button>
            </div>`;
            return;
        }

        const rec = _qeGetTopicProgressRecord(targetPath);
        const inProg = rec.inProgress;
        const savedCorrectSet = new Set(rec.correctIds || []);
        const savedWrongSet = new Set(rec.wrongIds || []);
        const savedSkippedSet = new Set(rec.skippedIds || []);

        if (inProg && inProg.userAnswers) {
            allDocs.forEach(q => {
                const uAns = inProg.userAnswers[q.id];
                if (uAns !== undefined && uAns !== null) {
                    if (_qeIsAnsweredCorrectly(q, uAns)) {
                        savedCorrectSet.add(q.id);
                        savedWrongSet.delete(q.id);
                    } else {
                        savedWrongSet.add(q.id);
                    }
                }
            });
        }

        const hasInProgress = Boolean(inProg && inProg.userAnswers && Object.keys(inProg.userAnswers).length > 0);
        const hasPreviousHistory = savedCorrectSet.size > 0 || savedWrongSet.size > 0;

        _qeCurrentStudioData = {
            targetPath,
            allDocs,
            rec,
            inProg,
            hasInProgress,
            hasPreviousHistory,
            savedCorrectSet,
            savedWrongSet,
            savedSkippedSet,
            selectedMode: (localStorage.getItem('mcqsprep_pref_practice_mode_v1') === 'instant') ? 'instant' : 'timed',
            selectedFilter: 'all',
            selectedDifficulty: 'all',
            hideOutOfSyllabus: false
        };

        _renderPracticePreLaunchStudio();
    } catch (err) {
        mc.innerHTML = `<div class="card"><h2 class="section-title" style="color:var(--wrong-red); justify-content:center;">Error</h2><p style="text-align:center;">${window.escapeHtml ? window.escapeHtml(err.message) : err.message}</p><div style="text-align:center;"><button class="btn-exam" onclick="goBack()">Go Back</button></div></div>`;
    }
}

// ==========================================
// PHASE 6.1: SMART PRE-LAUNCH PRACTICE STUDIO (MODE SWITCH + LIVE FILTER CHIPS)
// ==========================================
function _qeDetectQuestionDifficulty(q) {
    const raw = String(q?.sourceDifficulty || q?.level || '').trim().toLowerCase();
    if (['easy', 'medium', 'hard'].includes(raw)) return raw;
    const leaf = String(q?.path || '').split(' > ').pop().replace(/^\d+\.\s*/, '').trim().toLowerCase();
    if (['easy', 'medium', 'hard'].includes(leaf)) return leaf;
    return 'mixed';
}

function _qeIsPyqQuestion(q) {
    if (!q) return false;
    if (String(q.pyqTag || '').trim()) return true;
    return /\bpyqs?\b/i.test(String(q.path || ''));
}

function _qeIsNcertTagged(q) {
    return Boolean(q && String(q.ncertRef || '').trim());
}

function _qeGetFilteredStudioDocs(st, overrideFilter = null, overrideDiff = null) {
    if (!st || !Array.isArray(st.allDocs)) return [];
    const filt = overrideFilter !== null ? overrideFilter : (st.selectedFilter || 'all');
    const diff = overrideDiff !== null ? overrideDiff : (st.selectedDifficulty || 'all');

    return st.allDocs.filter(q => {
        if (filt === 'unattempted') {
            if (st.savedCorrectSet.has(q.id) || st.savedWrongSet.has(q.id)) return false;
        } else if (filt === 'exclude_correct') {
            if (st.savedCorrectSet.has(q.id)) return false;
        } else if (filt === 'mistakes') {
            if (st.savedCorrectSet.has(q.id)) return false;
            if (!st.savedWrongSet.has(q.id) && !st.savedSkippedSet.has(q.id)) return false;
        } else if (filt === 'pyq') {
            if (!_qeIsPyqQuestion(q)) return false;
        } else if (filt === 'ncert') {
            if (!_qeIsNcertTagged(q)) return false;
        } else if (filt === 'numerical') {
            if (q.questionType !== 'numerical') return false;
        }

        if (st.hideOutOfSyllabus && window.McqsSyllabusRationalizer && window.McqsSyllabusRationalizer.isQuestionOutOfSyllabus(q)) return false;
        if (diff !== 'all' && _qeDetectQuestionDifficulty(q) !== diff) return false;
        return true;
    });
}

window._qeSetStudioMode = function(mode) {
    if (!_qeCurrentStudioData) return;
    _qeCurrentStudioData.selectedMode = (mode === 'instant') ? 'instant' : 'timed';
    try { localStorage.setItem('mcqsprep_pref_practice_mode_v1', _qeCurrentStudioData.selectedMode); } catch (e) {}
    _renderPracticePreLaunchStudio();
};

window._qeSetStudioFilter = function(filterKey) {
    if (!_qeCurrentStudioData) return;
    _qeCurrentStudioData.selectedFilter = filterKey || 'all';
    _renderPracticePreLaunchStudio();
};

window._qeSetStudioDifficulty = function(diffKey) {
    if (!_qeCurrentStudioData) return;
    _qeCurrentStudioData.selectedDifficulty = diffKey || 'all';
    _renderPracticePreLaunchStudio();
};

window._qeToggleHideOutOfSyllabus = function() {
    if (!_qeCurrentStudioData) return;
    _qeCurrentStudioData.hideOutOfSyllabus = !_qeCurrentStudioData.hideOutOfSyllabus;
    _renderPracticePreLaunchStudio();
};

window._qeLaunchFromStudio = function(actionType = 'filtered') {
    const st = _qeCurrentStudioData;
    if (!st) return;

    if (actionType === 'resume') {
        if (st.hasInProgress && Array.isArray(st.inProg.questionIds) && st.inProg.questionIds.length > 0) {
            const docMap = new Map(st.allDocs.map(d => [d.id, d]));
            const ordered = st.inProg.questionIds.map(id => docMap.get(id)).filter(Boolean);
            const existingSet = new Set(ordered.map(d => d.id));
            st.allDocs.forEach(d => { if (!existingSet.has(d.id)) ordered.push(d); });
            _qeLaunchSession(st.targetPath, ordered, st.inProg, st.inProg.practiceMode || st.selectedMode);
        } else {
            const pool = _qeGetFilteredStudioDocs(st, 'exclude_correct', 'all');
            _qeLaunchSession(st.targetPath, pool.length ? pool : st.allDocs, null, st.selectedMode);
        }
        return;
    }

    if (actionType === 'reset') {
        if (!confirm(`Reset all saved history for this topic and start all ${st.allDocs.length} questions fresh?`)) return;
        const map = _qeReadAllTopicsProgressMap();
        delete map[st.targetPath];
        _qeWriteAllTopicsProgressMap(map);
        _qeLaunchSession(st.targetPath, shuffleArrayNonSerial(st.allDocs), null, st.selectedMode);
        return;
    }

    const filtered = _qeGetFilteredStudioDocs(st);
    if (filtered.length === 0) {
        if (typeof showNotification === 'function') showNotification('⚠️ No questions match this filter combination. Try switching to All.');
        return;
    }
    _qeLaunchSession(st.targetPath, shuffleArrayNonSerial(filtered), null, st.selectedMode);
};

function _renderPracticePreLaunchStudio() {
    const st = _qeCurrentStudioData;
    const mc = document.getElementById('dynamic-content');
    if (!st || !mc) return;

    document.body.classList.remove('mcqs-quiz-screen-active', 'mcqs-anti-cheat-active');

    const total = st.allDocs.length;
    const wrongCount = st.allDocs.filter(q => st.savedWrongSet.has(q.id) && !st.savedCorrectSet.has(q.id)).length;
    const skippedCount = st.allDocs.filter(q => st.savedSkippedSet.has(q.id) && !st.savedCorrectSet.has(q.id) && !st.savedWrongSet.has(q.id)).length;
    const unattemptedCount = st.allDocs.filter(q => !st.savedCorrectSet.has(q.id) && !st.savedWrongSet.has(q.id)).length;
    const excludeCorrectCount = st.allDocs.filter(q => !st.savedCorrectSet.has(q.id)).length;
    const mistakesCount = wrongCount + skippedCount;
    const pyqCount = st.allDocs.filter(_qeIsPyqQuestion).length;
    const ncertCount = st.allDocs.filter(_qeIsNcertTagged).length;
    const numericalCount = st.allDocs.filter(q => q.questionType === 'numerical').length;

    const diffCounts = { easy: 0, medium: 0, hard: 0 };
    st.allDocs.forEach(q => {
        const d = _qeDetectQuestionDifficulty(q);
        if (diffCounts[d] !== undefined) diffCounts[d]++;
    });
    const activeDiffBuckets = Object.keys(diffCounts).filter(k => diffCounts[k] > 0);
    const showDiffRow = activeDiffBuckets.length >= 2;

    const matchedNow = _qeGetFilteredStudioDocs(st);
    const inProgAnsweredCount = st.hasInProgress ? Object.keys(st.inProg.userAnswers || {}).length : 0;
    const safePath = window.escapeHtml ? window.escapeHtml(st.targetPath) : st.targetPath;
    const leafTitle = st.targetPath.split(' > ').map(s => s.replace(/^\d+\.\s*/, '')).slice(-2).join(' › ');
    const safeLeaf = window.escapeHtml ? window.escapeHtml(leafTitle) : leafTitle;

    const primaryChips = [
        { id: 'all', label: 'All', count: total, showAlways: true },
        { id: 'unattempted', label: '🆕 Unattempted', count: unattemptedCount, showAlways: st.hasPreviousHistory },
        { id: 'exclude_correct', label: '🎯 Exclude Correct', count: excludeCorrectCount, showAlways: st.savedCorrectSet.size > 0 },
        { id: 'mistakes', label: '❌ Wrong / Skipped', count: mistakesCount, showAlways: mistakesCount > 0 },
        { id: 'pyq', label: '🏆 PYQs Only', count: pyqCount, showAlways: true },
        { id: 'ncert', label: '📖 NCERT Tagged', count: ncertCount, showAlways: true },
        { id: 'numerical', label: '🔢 Numerical', count: numericalCount, showAlways: true }
    ].filter(c => c.showAlways || c.count > 0);

    const chipsHtml = primaryChips.map(c => {
        const active = st.selectedFilter === c.id;
        return `<button type="button" class="qe-filter-chip ${active ? 'active' : ''}" ${c.count === 0 ? 'disabled' : ''} onclick="window._qeSetStudioFilter('${c.id}')">${c.label} <span style="opacity:0.82;">(${c.count})</span></button>`;
    }).join('');

    const diffRowHtml = showDiffRow ? `
        <div style="margin-top:12px;">
            <div style="font-size:11px; font-weight:900; color:var(--text-secondary); text-transform:uppercase; letter-spacing:0.5px;">Difficulty Tier</div>
            <div class="qe-chip-row">
                <button type="button" class="qe-filter-chip ${st.selectedDifficulty === 'all' ? 'active' : ''}" onclick="window._qeSetStudioDifficulty('all')">All Levels</button>
                ${['easy', 'medium', 'hard'].filter(d => diffCounts[d] > 0).map(d => {
                    const lbl = d.charAt(0).toUpperCase() + d.slice(1);
                    return `<button type="button" class="qe-filter-chip ${st.selectedDifficulty === d ? 'active' : ''}" onclick="window._qeSetStudioDifficulty('${d}')">${lbl} (${diffCounts[d]})</button>`;
                }).join('')}
            </div>
        </div>
    ` : '';

    const statsBarHtml = (st.hasPreviousHistory || st.hasInProgress) ? `
        <div style="display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:8px; margin:14px 0;">
            <div class="q-stat-box" style="border-color:var(--status-success-border); padding:9px 6px; text-align:center;">
                <div style="font-size:10px; color:var(--text-secondary); font-weight:800;">✅ CORRECT</div>
                <div style="font-size:18px; font-weight:900; color:var(--status-success);">${st.savedCorrectSet.size}</div>
            </div>
            <div class="q-stat-box" style="border-color:var(--status-danger-border); padding:9px 6px; text-align:center;">
                <div style="font-size:10px; color:var(--text-secondary); font-weight:800;">❌ WRONG</div>
                <div style="font-size:18px; font-weight:900; color:var(--status-danger);">${wrongCount}</div>
            </div>
            <div class="q-stat-box" style="border-color:var(--status-warning-border); padding:9px 6px; text-align:center;">
                <div style="font-size:10px; color:var(--text-secondary); font-weight:800;">⏭️ SKIPPED</div>
                <div style="font-size:18px; font-weight:900; color:var(--status-warning);">${skippedCount}</div>
            </div>
            <div class="q-stat-box" style="border-color:var(--status-info-border); padding:9px 6px; text-align:center;">
                <div style="font-size:10px; color:var(--text-secondary); font-weight:800;">🆕 NEW</div>
                <div style="font-size:18px; font-weight:900; color:var(--status-info);">${unattemptedCount}</div>
            </div>
        </div>
    ` : '';

    const resumeBtnHtml = st.hasInProgress ? `
        <button type="button" onclick="window._qeLaunchFromStudio('resume')" class="btn-exam" style="width:100%; background:linear-gradient(135deg, #10b981, #059669); color:#ffffff; border:none; padding:13px 16px; font-size:14px; font-weight:900; border-radius:12px; display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; text-align:left;">
            <div>
                <div>▶️ Resume Unfinished Session (${st.inProg.practiceMode === 'instant' ? '⚡ Instant' : '📝 Timed'})</div>
                <div style="font-size:11.5px; font-weight:500; opacity:0.92; margin-top:2px;">Continue right where you paused (${inProgAnsweredCount}/${total} answered)</div>
            </div>
            <span style="font-size:18px;">&rarr;</span>
        </button>
    ` : '';

    const modeCtaLabel = st.selectedMode === 'instant'
        ? `⚡ Start Instant Learning (${matchedNow.length} Question${matchedNow.length === 1 ? '' : 's'})`
        : `📝 Start Timed Test (${matchedNow.length} Question${matchedNow.length === 1 ? '' : 's'})`;

    mc.innerHTML = `
        <div class="qe-studio-card page-transition">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; flex-wrap:wrap; margin-bottom:6px;">
                <div style="min-width:0; flex:1;">
                    <div style="font-size:11px; font-weight:900; color:var(--accent-primary); text-transform:uppercase; letter-spacing:0.6px;">🎯 Practice Launch Studio</div>
                    <h2 style="margin:3px 0 4px 0; font-size:20px; font-weight:900; color:var(--text-primary); line-height:1.3;">${safeLeaf}</h2>
                    <div style="font-size:12px; color:var(--text-secondary);">${safePath} • <b>${total}</b> Total MCQs</div>
                </div>
                <button type="button" class="btn-exam" onclick="goBack()" style="padding:7px 12px; font-size:12px;">❮ Back</button>
            </div>

            ${statsBarHtml}
            ${resumeBtnHtml}
            ${window.McqsFormulaHub ? window.McqsFormulaHub.renderPreQuizSkimBannerHtml(st.targetPath) : ''}

            <div style="margin-top:8px;">
                <div style="font-size:11px; font-weight:900; color:var(--text-secondary); text-transform:uppercase; letter-spacing:0.5px;">1. Choose Practice Mode</div>
                <div class="qe-mode-grid">
                    <button type="button" class="qe-mode-card ${st.selectedMode === 'instant' ? 'active' : ''}" onclick="window._qeSetStudioMode('instant')">
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <span style="font-size:14.5px; font-weight:900;">⚡ Instant Learning</span>
                            ${st.selectedMode === 'instant' ? '<span style="font-size:11px; font-weight:900; color:var(--accent-primary);">SELECTED ✓</span>' : ''}
                        </div>
                        <div style="font-size:12px; color:var(--text-secondary); margin-top:4px; line-height:1.45;">
                            Instant green/red check after every question, auto-expanded solution &amp; 1-Tap Ask AI.
                        </div>
                    </button>
                    <button type="button" class="qe-mode-card ${st.selectedMode === 'timed' ? 'active' : ''}" onclick="window._qeSetStudioMode('timed')">
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <span style="font-size:14.5px; font-weight:900;">📝 Timed Test Mode</span>
                            ${st.selectedMode === 'timed' ? '<span style="font-size:11px; font-weight:900; color:var(--accent-primary);">SELECTED ✓</span>' : ''}
                        </div>
                        <div style="font-size:12px; color:var(--text-secondary); margin-top:4px; line-height:1.45;">
                            Real exam simulation — answer all questions first, then submit for rank &amp; analytics.
                        </div>
                    </button>
                </div>
            </div>

            ${(window.McqsSyllabusRationalizer && window.McqsSyllabusRationalizer.isPathOutOfSyllabus(st.targetPath)) ? `
                <div style="background:var(--status-warning-bg); border:1px solid var(--status-warning-border); border-left:4px solid #f59e0b; border-radius:11px; padding:10px 13px; margin-bottom:12px; font-size:12px; color:var(--text-primary);">
                    ⚠️ <b style="color:#f59e0b;">Rationalized / Historical Syllabus Notice:</b> This chapter is currently marked <b>Out of Current NTA Syllabus</b>. Kept available for State Boards, Olympiad &amp; Historical PYQ practice.
                </div>
            ` : ''}

            <div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:14px; padding:13px 14px; margin-bottom:16px;">
                <div style="font-size:11px; font-weight:900; color:var(--text-secondary); text-transform:uppercase; letter-spacing:0.5px;">2. Smart Question Filter</div>
                <div class="qe-chip-row">
                    ${chipsHtml}
                    ${(window.McqsSyllabusRationalizer && st.allDocs.some(q => q.outOfSyllabus === true)) ? `<button type="button" class="qe-filter-chip ${st.hideOutOfSyllabus ? 'active' : ''}" onclick="window._qeToggleHideOutOfSyllabus()">🎯 Current NTA Syllabus Only (Hide ${st.allDocs.filter(q => q.outOfSyllabus === true).length})</button>` : ''}
                </div>
                ${diffRowHtml}
            </div>

            <div style="display:flex; flex-direction:column; gap:10px;">
                <button type="button" class="btn-exam btn-yellow-glow" onclick="window._qeLaunchFromStudio('filtered')" ${matchedNow.length === 0 ? 'disabled' : ''} style="width:100%; padding:14px 18px; font-size:15px; font-weight:900; border-radius:12px;">
                    ${modeCtaLabel} &rarr;
                </button>
                <div style="display:flex; gap:10px; flex-wrap:wrap;">
                    <button type="button" class="btn-exam" onclick="if(typeof window.openChallengeHub==='function') window.openChallengeHub('${st.targetPath.replace(/'/g, "\\'")}')" style="flex:1; min-width:160px; padding:10px 14px; font-size:12.5px; background:rgba(239,68,68,0.14); color:#fb923c; border:1px solid rgba(249,115,22,0.45);">
                        ⚔️ Challenge a Friend (10 Qs)
                    </button>
                    <button type="button" class="btn-exam" onclick="if(typeof window.launchFolderAsTimedCbt==='function') window.launchFolderAsTimedCbt('${st.targetPath.replace(/'/g, "\\'")}')" style="flex:1; min-width:170px; padding:10px 14px; font-size:12.5px; background:var(--status-info-bg); color:var(--status-info); border:1px solid var(--status-info-border);">
                        🖥️ Open in NTA CBT Simulator
                    </button>
                    ${(st.hasPreviousHistory || st.hasInProgress) ? `<button type="button" class="btn-exam" onclick="window._qeLaunchFromStudio('reset')" style="flex:1; min-width:170px; padding:10px 14px; font-size:12.5px; background:var(--bg-elevated); color:var(--text-secondary); border:1px solid var(--border-strong);">🔄 Reset Topic History</button>` : ''}
                </div>
            </div>
        </div>
    `;
}

function jumpToQuestion(idx) {
    if (idx < 0 || idx >= currentQuestions.length || idx === currentIndex) return;
    stopQuestionTimer();
    currentIndex = idx;
    renderQuizInterface();
    const targetQ = currentQuestions[currentIndex];
    if (!(currentPracticeMode === 'instant' && targetQ && instantRevealedMap[targetQ.id])) {
        startQuestionTimer();
    }
}

window.askAiAboutQuizQuestionByIndex = function(idx) {
    if (!Array.isArray(currentQuestions) || !currentQuestions[idx]) return;
    const q = currentQuestions[idx];
    const uAns = userAnswers ? userAnswers[q.id] : undefined;
    if (typeof window.askAiAboutQuestion === 'function') {
        window.askAiAboutQuestion(q, uAns, { quizPath: currentQuizPath });
    } else if (typeof openAIModal === 'function') {
        openAIModal();
    }
};

async function flagQuestionDoubt(qId) {
    let q = currentQuestions.find(item => item.id === qId);
    if (!q) return;
    let activeUser = currentUser || window.currentUser;
    try {
        await db.collection("flagged_doubts").add({
            questionId: q.id,
            questionText: q.question || '',
            path: q.path || currentQuizPath,
            studentId: activeUser ? activeUser.uid : 'anonymous',
            studentName: activeUser ? (activeUser.displayName || activeUser.email) : 'Guest Student',
            status: 'pending',
            seenByStudent: true,
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });
        if (typeof showNotification === 'function') {
            showNotification("🚩 Question flagged for Admin & Faculty review!");
        }
    } catch (e) {
        if (typeof showNotification === 'function') {
            showNotification("❌ Could not flag question: " + e.message);
        }
    }
}

function renderQuizInterface() {
    document.body.classList.add('hide-ai-btn');
    document.body.classList.add('hide-bottom-bar');
    document.body.classList.add('mcqs-quiz-screen-active');

    const mc = document.getElementById('dynamic-content');
    if (!mc) return;

    if (!Array.isArray(currentQuestions) || currentQuestions.length === 0) {
        mc.innerHTML = `<div class="card" style="text-align:center; padding:32px;">
            <p>No active questions loaded.</p>
            <button class="btn-exam" onclick="goBack()">← Go Back</button>
        </div>`;
        return;
    }

    if (currentIndex < 0) currentIndex = 0;
    if (currentIndex >= currentQuestions.length) currentIndex = currentQuestions.length - 1;

    const q = currentQuestions[currentIndex];
    const uAns = userAnswers[q.id];
    const total = currentQuestions.length;
    const isInstant = currentPracticeMode === 'instant';
    const isRevealed = isInstant && Boolean(instantRevealedMap[q.id]);
    const isRightNow = isRevealed && _qeIsAnsweredCorrectly(q, uAns);

    let attemptedCount = 0;
    let instantCorrectCount = 0;
    let instantWrongCount = 0;
    currentQuestions.forEach(item => {
        const v = userAnswers[item.id];
        if (v !== undefined && v !== null && String(v).trim() !== '') {
            attemptedCount++;
            if (isInstant && instantRevealedMap[item.id]) {
                if (_qeIsAnsweredCorrectly(item, v)) instantCorrectCount++;
                else instantWrongCount++;
            }
        }
    });

    const isBookmarked = Array.isArray(userBookmarks) && userBookmarks.includes(q.id);
    const isNumerical = q.questionType === 'numerical';
    const safeQId = String(q.id || '').replace(/'/g, "\\'");

    const paletteHtml = currentQuestions.map((item, idx) => {
        const ansVal = userAnswers[item.id];
        const isAns = ansVal !== undefined && ansVal !== null && String(ansVal).trim() !== '';
        const isCurr = idx === currentIndex;
        let bg = 'var(--bg-elevated, #0f172a)';
        let color = 'var(--text-secondary, #94a3b8)';
        let border = 'var(--border-strong, rgba(255,255,255,0.14))';

        if (isCurr) {
            bg = 'var(--primary-yellow, #fdb813)';
            color = '#000000';
            border = 'var(--primary-yellow, #fdb813)';
        } else if (isInstant && instantRevealedMap[item.id] && isAns) {
            const ok = _qeIsAnsweredCorrectly(item, ansVal);
            bg = ok ? 'rgba(16, 185, 129, 0.22)' : 'rgba(239, 68, 68, 0.22)';
            color = ok ? '#10b981' : '#ef4444';
            border = ok ? 'rgba(16, 185, 129, 0.6)' : 'rgba(239, 68, 68, 0.6)';
        } else if (isAns) {
            bg = 'rgba(16, 185, 129, 0.22)';
            color = '#10b981';
            border = 'rgba(16, 185, 129, 0.55)';
        }
        return `<button type="button" onclick="jumpToQuestion(${idx})" style="min-width:34px; height:32px; border-radius:8px; border:1.5px solid ${border}; background:${bg}; color:${color}; font-weight:800; font-size:12px; cursor:pointer; font-family:inherit;">${idx + 1}</button>`;
    }).join('');

    let answerAreaHtml = '';
    if (isNumerical) {
        const numVal = (uAns !== undefined && uAns !== null) ? String(uAns) : '';
        const safeVal = window.escapeHtml ? window.escapeHtml(numVal) : numVal;
        answerAreaHtml = `
            <div style="background:var(--bg-elevated, #0d1527); border:1.5px solid var(--border-strong, rgba(255,255,255,0.15)); border-radius:12px; padding:16px; margin-bottom:16px;">
                <label style="display:block; font-size:12px; font-weight:800; color:var(--primary-yellow, #fdb813); text-transform:uppercase; margin-bottom:8px;">🔢 Enter Numerical / Integer Answer</label>
                <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
                    <input type="text" inputmode="decimal" id="quizNumericalInput" class="input-field" value="${safeVal}" ${isRevealed ? 'disabled' : ''} placeholder="Type exact numeric value (e.g. 42 or 3.14)" oninput="selectNumericalAnswer(this.value)" onkeydown="if(event.key==='Enter' && currentPracticeMode==='instant' && !instantRevealedMap['${safeQId}']){ event.preventDefault(); checkInstantNumericalAnswer(); }" style="margin-bottom:0; flex:1; min-width:170px; font-size:16px; font-weight:800;">
                    ${isInstant && !isRevealed
                        ? `<button type="button" class="btn-exam btn-green-glow" onclick="checkInstantNumericalAnswer()" style="padding:10px 16px; font-size:12.5px;">✓ Check Answer</button>`
                        : (!isRevealed ? `<button type="button" class="btn-exam" onclick="selectNumericalAnswer(''); const inp=document.getElementById('quizNumericalInput'); if(inp){inp.value=''; inp.focus();}" style="padding:10px 14px; font-size:12px;">Clear</button>` : '')}
                </div>
            </div>`;
    } else {
        const correctArr = Array.isArray(q.correctAnswers) && q.correctAnswers.length
            ? q.correctAnswers
            : [q.correctAnswer || 'A'];

        answerAreaHtml = ['A', 'B', 'C', 'D'].map(opt => {
            const text = q.options ? q.options[opt] : '';
            if (!text) return '';
            const isSelected = uAns === opt;
            const isTrueCorrect = correctArr.includes(opt);
            const safeOptHtml = typeof window.sanitizeHtml === 'function' ? window.sanitizeHtml(text) : text;

            let cls = 'quiz-option';
            let badgeMark = '';
            if (isRevealed) {
                cls += ' instant-locked';
                if (isTrueCorrect) {
                    cls += ' instant-correct';
                    badgeMark = `<span style="margin-left:auto; font-size:12px; font-weight:900; color:var(--status-success); padding-left:10px; flex-shrink:0;">✓ Correct</span>`;
                } else if (isSelected) {
                    cls += ' instant-wrong';
                    badgeMark = `<span style="margin-left:auto; font-size:12px; font-weight:900; color:var(--status-danger); padding-left:10px; flex-shrink:0;">✗ Your Pick</span>`;
                } else {
                    cls += ' instant-dim';
                }
            } else if (isSelected) {
                cls += ' selected';
            }

            return `
                <div class="${cls}" id="quizOpt_${opt}" ${isRevealed ? '' : `onclick="selectOption('${opt}')"`}>
                    <span style="min-width:28px; height:28px; border-radius:50%; background:var(--bg-inset, rgba(255,255,255,0.08)); display:inline-flex; align-items:center; justify-content:center; font-weight:800; font-size:12.5px; margin-right:12px; flex-shrink:0;">${opt}</span>
                    <span style="flex:1; min-width:0; word-break:break-word;">${safeOptHtml}</span>
                    ${badgeMark}
                </div>`;
        }).join('');
    }

    // Instant Learning Feedback, Explanation & 1-Tap Mistake Reason Tagger
    let instantDrawerHtml = '';
    if (isRevealed) {
        const spentSec = Math.max(1, Math.round((Number(timeSpent[q.id]) || 0) / 1000));
        const qBucket = window.McqsForensics ? window.McqsForensics.classifyQuestion(true, isRightNow, spentSec) : '';
        const qBucketBadge = window.McqsMistakeBook ? window.McqsMistakeBook.getQuadrantBadgeHtml(qBucket, spentSec) : '';
        const correctLabel = isNumerical
            ? `${window.escapeHtml ? window.escapeHtml(String(q.numericalAnswer ?? '')) : String(q.numericalAnswer ?? '')}${Number(q.numericalTolerance) > 0 ? ` (±${q.numericalTolerance})` : ''}`
            : `Option ${(Array.isArray(q.correctAnswers) && q.correctAnswers.length ? q.correctAnswers : [q.correctAnswer || 'A']).join(', ')}`;
        const expHtml = typeof window.sanitizeHtml === 'function'
            ? window.sanitizeHtml(q.explanation || 'No detailed explanation provided yet. Tap Ask AI for an instant NCERT-aligned walkthrough!')
            : (q.explanation || 'No detailed explanation provided yet.');

        const inlineTagger = (!isRightNow && window.McqsMistakeBook)
            ? window.McqsMistakeBook.renderInlineTaggerHtml(q, { path: q.path || currentQuizPath, userAnswer: uAns, quadrant: qBucket, timeSec: spentSec })
            : '';

        instantDrawerHtml = `
            <div class="qe-instant-verdict ${isRightNow ? 'is-correct' : 'is-wrong'}">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:10px;">
                    <div>
                        <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                            <span style="font-size:15px; font-weight:900; color:${isRightNow ? 'var(--status-success)' : 'var(--status-danger)'};">
                                ${isRightNow ? '✅ Correct (+4 Marks)' : `❌ Incorrect (-1) • Correct: ${correctLabel}`}
                            </span>
                            ${qBucketBadge}
                        </div>
                        <div style="font-size:11.5px; color:var(--text-secondary); margin-top:3px;">
                            ⏱ Time: <b>${spentSec}s</b>${!isRightNow ? ' • Added to SRS Revision Queue 🧠' : ''}
                        </div>
                    </div>
                    <button type="button" class="${isRightNow ? 'qe-ask-ai-subtle-btn' : 'qe-ask-ai-wrong-btn'}" onclick="window.askAiAboutQuizQuestionByIndex(${currentIndex})">
                        ${isRightNow ? '✨ Explain Deeper with AI' : '✨ Ask AI Why I Got This Wrong'}
                    </button>
                </div>
                <div id="instantExpBox" style="background:var(--bg-card); border:1px solid var(--border-subtle); border-radius:10px; padding:12px 14px; font-size:13.8px; line-height:1.65; color:var(--text-primary);">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
                        <strong style="color:var(--accent-primary);">📖 Official Explanation:</strong>
                        <div style="display:flex; gap:5px; align-items:center;">
                            <button type="button" onclick="if(window.McqsVoiceTTS) window.McqsVoiceTTS.toggleElement('instantExpBody', this)" style="background:var(--bg-elevated); border:1px solid var(--border-strong); color:var(--text-primary); border-radius:999px; padding:3px 10px; font-size:11px; font-weight:800; cursor:pointer; font-family:inherit;">🔊 Listen</button>
                            <button type="button" class="mcqs-tts-rate-btn" onclick="if(window.McqsVoiceTTS) window.McqsVoiceTTS.cycleRate(this)" style="background:var(--bg-elevated); border:1px solid var(--border-strong); color:var(--text-secondary); border-radius:999px; padding:3px 8px; font-size:10.5px; font-weight:800; cursor:pointer; font-family:inherit;">${window.McqsVoiceTTS ? window.McqsVoiceTTS.getRate() : 1}×</button>
                        </div>
                    </div>
                    <div id="instantExpBody">${expHtml}</div>
                </div>
                ${inlineTagger}
            </div>
        `;
    }

    const qHtml = typeof window.sanitizeHtml === 'function' ? window.sanitizeHtml(q.question || '') : (q.question || '');
    const trustBadges = typeof window.renderMcqsTrustBadgesHtml === 'function' ? window.renderMcqsTrustBadgesHtml(q) : '';
    const isLast = currentIndex === total - 1;
    const elapsedSec = Math.floor((timeSpent[q.id] || 0) / 1000);
    const initTimerStr = `⏱ ${String(Math.floor(elapsedSec / 60)).padStart(2, '0')}:${String(elapsedSec % 60).padStart(2, '0')}`;
    const shortTopicTitle = String(currentQuizPath || '').split(' > ').map(s => s.replace(/^\d+\.\s*/, '')).slice(-2).join(' › ');

    const modeBadgeHtml = isInstant
        ? `<span style="font-size:11px; font-weight:900; color:#38bdf8; background:rgba(56,189,248,0.14); border:1px solid rgba(56,189,248,0.4); padding:3px 9px; border-radius:999px;">⚡ Instant • ✅${instantCorrectCount} ❌${instantWrongCount}</span>`
        : `<span style="font-size:11.5px; font-weight:800; color:var(--status-success, #10b981); background:var(--status-success-bg, rgba(16,185,129,0.14)); border:1px solid var(--status-success-border, rgba(16,185,129,0.4)); padding:3px 9px; border-radius:999px;" id="quizAttemptedPill">${attemptedCount}/${total} Answered</span>`;

    mc.innerHTML = `
        <div class="card page-transition" style="max-width:880px; margin:0 auto;">
            <div class="quiz-header" style="flex-wrap:wrap; gap:8px;">
                <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; min-width:0;">
                    <span style="font-weight:900; font-size:15px; color:var(--text-primary);">Q${currentIndex + 1} <span style="opacity:0.6;">/ ${total}</span></span>
                    ${modeBadgeHtml}
                    ${shortTopicTitle ? `<span class="hide-on-mobile" style="font-size:11.5px; color:var(--text-secondary); font-weight:700;">• ${window.escapeHtml ? window.escapeHtml(shortTopicTitle) : shortTopicTitle}</span>` : ''}
                </div>
                <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                    <button type="button" onclick="if(window.McqsVoiceTTS && currentQuestions[currentIndex]) window.McqsVoiceTTS.speakQuestion(currentQuestions[currentIndex], { includeOptions: true, btnEl: this })" title="Listen to Question & Options" style="background:var(--bg-inset); border:1px solid var(--border-strong); color:var(--text-primary); border-radius:8px; padding:5px 10px; font-size:11.5px; font-weight:800; cursor:pointer; font-family:inherit; display:inline-flex; align-items:center; gap:4px;">🔊 Listen</button>
                    <button type="button" onclick="if(window.McqsScratchpad) window.McqsScratchpad.toggle('quiz_${safeQId}')" title="Open Digital Rough Sheet" style="background:var(--bg-inset); border:1px solid var(--accent-border); color:var(--accent-primary); border-radius:8px; padding:5px 10px; font-size:11.5px; font-weight:900; cursor:pointer; font-family:inherit; display:inline-flex; align-items:center; gap:4px;">✏️ Rough Pad</button>
                    <div class="quiz-timer" id="qTimerDisplay">${initTimerStr}</div>
                </div>
            </div>

            <div class="question-palette">${paletteHtml}</div>

            ${trustBadges}

            <div class="quiz-question-text" id="question-text">${qHtml}</div>
            ${q.imageUrl ? `<img src="${q.imageUrl}" alt="Question Diagram" class="quiz-image" onclick="openStudentDiagramLightbox(this.src, 'Question Diagram')">` : ''}

            <div id="quizOptionsWrap">${answerAreaHtml}</div>
            ${instantDrawerHtml}

            <div class="mcqs-quiz-command-deck mcqs-quiz-command-deck-native">
                <div class="mcqs-quiz-utility-row">
                    <button type="button" class="mcqs-quiz-util-btn util-save ${isBookmarked ? 'bookmarked' : ''}" onclick="if(typeof bookmarkQuestion==='function') bookmarkQuestion('${safeQId}')" title="Bookmark Question">
                        <span>🔖</span> <span>${isBookmarked ? 'Saved' : 'Save'}</span>
                    </button>
                    <button type="button" class="mcqs-quiz-util-btn util-doubt" onclick="flagQuestionDoubt('${safeQId}')" title="Flag Doubt for Admin">
                        <span>🚩</span> <span>Doubt</span>
                    </button>
                    <button type="button" class="mcqs-quiz-util-btn util-report" onclick="if(typeof openReportModal==='function') openReportModal('${safeQId}')" title="Report Mistake">
                        <span>🚨</span> <span>Report</span>
                    </button>
                </div>

                <div class="mcqs-quiz-primary-nav-row">
                    <button type="button" class="mcqs-quiz-nav-btn nav-prev" onclick="prevQuestion()" ${currentIndex === 0 ? 'disabled' : ''}>❮ Prev</button>
                    <button type="button" id="btnAnytimeSubmit" class="mcqs-quiz-nav-btn nav-submit" onclick="window.triggerAnytimeQuizSubmit()">
                        ${isInstant ? `🏁 Finish (${attemptedCount}/${total})` : `✅ Submit (${attemptedCount}/${total})`}
                    </button>
                    ${isLast
                        ? `<button type="button" class="mcqs-quiz-nav-btn nav-next" onclick="submitQuiz(false)">Finish ✓</button>`
                        : `<button type="button" class="mcqs-quiz-nav-btn nav-next" onclick="nextQuestion()">Next ❯</button>`}
                </div>
            </div>
        </div>
    `;

    mc.querySelectorAll('.mcq-diagram-card img, .mcq-question-text-img-wrap img, .mcq-explanation-img-wrap img').forEach(img => {
        img.onclick = () => openStudentDiagramLightbox(img.src, img.alt || 'Diagram');
    });
    mc.querySelectorAll('.mcq-opt-img').forEach(img => {
        img.onclick = (e) => {
            e.stopPropagation();
            openStudentDiagramLightbox(img.src, img.alt || 'Option Image');
        };
    });

    if (typeof renderMathInElement === 'function') {
        const elQ = document.getElementById('question-text');
        if (elQ) renderMathInElement(elQ, { delimiters: QUIZ_MATH_DELIMS, throwOnError: false });
        ['A', 'B', 'C', 'D'].forEach(opt => {
            const elO = document.getElementById('quizOpt_' + opt);
            if (elO) renderMathInElement(elO, { delimiters: QUIZ_MATH_DELIMS, throwOnError: false });
        });
        const elExp = document.getElementById('instantExpBox');
        if (elExp) renderMathInElement(elExp, { delimiters: QUIZ_MATH_DELIMS, throwOnError: false });
    }

    if (typeof window.__mcqsSyncQuizAndAntiCheatState === 'function') {
        window.__mcqsSyncQuizAndAntiCheatState();
    }
}

function selectOption(opt) {
    const q = currentQuestions[currentIndex];
    if (!q) return;

    if (currentPracticeMode === 'instant') {
        if (instantRevealedMap[q.id]) return; // Locked after instant check
        stopQuestionTimer();
        userAnswers[q.id] = opt;
        instantRevealedMap[q.id] = true;
        const isRight = _qeIsAnsweredCorrectly(q, opt);
        _qeRecordSingleInstantMastery(q, opt);
        if (typeof window.recordMcqsSrsOutcome === 'function') {
            window.recordMcqsSrsOutcome(q.id, isRight, q.path || currentQuizPath);
        }
        if (typeof window.saveLiveQuizSessionProgress === 'function') {
            window.saveLiveQuizSessionProgress();
        }
        renderQuizInterface();
        return;
    }

    const nextChoice = (userAnswers[q.id] === opt) ? null : opt;
    if (nextChoice === null) {
        delete userAnswers[q.id];
    } else {
        userAnswers[q.id] = nextChoice;
    }
    if (typeof window.saveLiveQuizSessionProgress === 'function') {
        window.saveLiveQuizSessionProgress();
    }

    // Milestone P3: Targeted DOM diffing (updates only option highlight + counters in <2ms, no KaTeX/HTML rebuild)
    ['A', 'B', 'C', 'D'].forEach(letter => {
        const el = document.getElementById('quizOpt_' + letter);
        if (el) el.classList.toggle('selected', letter === nextChoice);
    });

    const total = currentQuestions.length;
    let attemptedCount = 0;
    for (let i = 0; i < total; i++) {
        const v = userAnswers[currentQuestions[i].id];
        if (v !== undefined && v !== null && String(v).trim() !== '') attemptedCount++;
    }
    const pill = document.getElementById('quizAttemptedPill');
    if (pill) pill.textContent = `${attemptedCount}/${total} Answered`;
    const palPill = document.querySelector('#mcqsPaletteShell .mcqs-palette-pill');
    if (palPill) palPill.textContent = `${attemptedCount} / ${total} Answered`;
    const subBtn = document.getElementById('btnAnytimeSubmit');
    if (subBtn) subBtn.textContent = `✅ Submit (${attemptedCount}/${total})`;
}

function selectNumericalAnswer(val) {
    const q = currentQuestions[currentIndex];
    if (!q || (currentPracticeMode === 'instant' && instantRevealedMap[q.id])) return;
    const cleaned = String(val ?? '').trim();
    if (!cleaned) delete userAnswers[q.id];
    else userAnswers[q.id] = cleaned;

    if (typeof window.saveLiveQuizSessionProgress === 'function') {
        window.saveLiveQuizSessionProgress();
    }
    const total = currentQuestions.length;
    const attemptedCount = Object.keys(userAnswers).filter(k => {
        const v = userAnswers[k];
        return v !== undefined && v !== null && String(v).trim() !== '';
    }).length;
    const subBtn = document.getElementById('btnAnytimeSubmit');
    if (subBtn) subBtn.innerText = currentPracticeMode === 'instant'
        ? `🏁 Finish & Report (${attemptedCount}/${total})`
        : `✅ Submit (${attemptedCount}/${total})`;
    const pill = document.getElementById('quizAttemptedPill');
    if (pill) pill.innerText = `${attemptedCount}/${total} Answered`;
}

function checkInstantNumericalAnswer() {
    const q = currentQuestions[currentIndex];
    if (!q || currentPracticeMode !== 'instant' || instantRevealedMap[q.id]) return;
    const inp = document.getElementById('quizNumericalInput');
    const cleaned = String(inp ? inp.value : (userAnswers[q.id] || '')).trim();
    if (!cleaned) {
        if (typeof showNotification === 'function') showNotification('⚠️ Enter a numerical value before checking.');
        if (inp) inp.focus();
        return;
    }
    stopQuestionTimer();
    userAnswers[q.id] = cleaned;
    instantRevealedMap[q.id] = true;
    const isRight = _qeIsAnsweredCorrectly(q, cleaned);
    _qeRecordSingleInstantMastery(q, cleaned);
    if (typeof window.recordMcqsSrsOutcome === 'function') {
        window.recordMcqsSrsOutcome(q.id, isRight, q.path || currentQuizPath);
    }
    if (typeof window.saveLiveQuizSessionProgress === 'function') {
        window.saveLiveQuizSessionProgress();
    }
    renderQuizInterface();
}

function nextQuestion() {
    stopQuestionTimer();
    if (currentIndex < currentQuestions.length - 1) {
        currentIndex++;
        if (typeof window.saveLiveQuizSessionProgress === 'function') window.saveLiveQuizSessionProgress();
        renderQuizInterface();
        const q = currentQuestions[currentIndex];
        if (!(currentPracticeMode === 'instant' && q && instantRevealedMap[q.id])) {
            startQuestionTimer();
        }
    }
}

function prevQuestion() {
    stopQuestionTimer();
    if (currentIndex > 0) {
        currentIndex--;
        if (typeof window.saveLiveQuizSessionProgress === 'function') window.saveLiveQuizSessionProgress();
        renderQuizInterface();
        const q = currentQuestions[currentIndex];
        if (!(currentPracticeMode === 'instant' && q && instantRevealedMap[q.id])) {
            startQuestionTimer();
        }
    }
}

// PC High-Speed Keyboard Shortcuts (A-D / 1-4 to answer, Left/Right arrows, Enter for Next in Instant Mode)
if (!window._mcqsQuizShortcutsBound) {
    window._mcqsQuizShortcutsBound = true;
    document.addEventListener('keydown', (e) => {
        if (!document.body.classList.contains('mcqs-quiz-screen-active')) return;
        const aiModal = document.getElementById('aiModal');
        if (aiModal && aiModal.style.display === 'flex') return;
        const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;

        const q = currentQuestions[currentIndex];
        if (!q) return;

        if (e.key === 'Enter' && currentPracticeMode === 'instant' && instantRevealedMap[q.id]) {
            e.preventDefault();
            if (currentIndex < currentQuestions.length - 1) nextQuestion();
            return;
        }
        // When Milestone P4's McqsNativeUX is active, it handles 1-4 / A-D / N / P / Arrows / Bookmark cleanly without duplicates
        if (window.McqsNativeUX) return;

        const keyMap = { '1': 'A', '2': 'B', '3': 'C', '4': 'D', 'a': 'A', 'b': 'B', 'c': 'C', 'd': 'D' };
        const mapped = keyMap[String(e.key || '').toLowerCase()];
        if (mapped && q.questionType !== 'numerical' && q.options && q.options[mapped]) {
            e.preventDefault();
            selectOption(mapped);
            return;
        }
        if (e.key === 'ArrowRight') {
            e.preventDefault();
            nextQuestion();
        } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            prevQuestion();
        }
    });
}

let qStartTime = 0;
function startQuestionTimer() {
    if (!currentQuestions[currentIndex]) return;
    const qId = currentQuestions[currentIndex].id;
    if (currentPracticeMode === 'instant' && instantRevealedMap[qId]) return;

    qStartTime = Date.now();
    if (!timeSpent[qId]) timeSpent[qId] = 0;

    if (currentTimer) clearInterval(currentTimer);
    currentTimer = setInterval(() => {
        const totalS = Math.floor((timeSpent[qId] + (Date.now() - qStartTime)) / 1000);
        const m = String(Math.floor(totalS / 60)).padStart(2, '0');
        const s = String(totalS % 60).padStart(2, '0');
        const d = document.getElementById('qTimerDisplay');
        if (d) d.innerText = `⏱ ${m}:${s}`;
    }, 1000);
}

function stopQuestionTimer() {
    if (window.McqsVoiceTTS) window.McqsVoiceTTS.stop();
    if (currentTimer) {
        clearInterval(currentTimer);
        currentTimer = null;
    }
    if (!currentQuestions[currentIndex] || !qStartTime) return;
    const qId = currentQuestions[currentIndex].id;
    timeSpent[qId] = (timeSpent[qId] || 0) + Math.max(0, Date.now() - qStartTime);
    qStartTime = 0;
}

async function submitQuiz(skipConfirm = false) {
    stopQuestionTimer();
    if (!skipConfirm && !confirm("Are you sure you want to submit your test?")) {
        startQuestionTimer();
        return;
    }

    document.body.classList.remove('mcqs-quiz-screen-active', 'mcqs-anti-cheat-active', 'hide-bottom-bar', 'hide-ai-btn');

    let correctCount = 0;
    let wrongCount = 0;
    let skippedCount = 0;
    let totalTimeMs = 0;
    let correctTimeMs = 0;
    let wrongTimeMs = 0;

    const attemptedIds = [];
    const correctIds = [];
    const wrongIds = [];
    const skippedIds = [];
    const subjectBreakdown = {};
    const srsEntriesForSync = [];

    currentQuestions.forEach(q => {
        const qMs = Number(timeSpent[q.id]) || 0;
        totalTimeMs += qMs;

        const parts = String(q.path || currentQuizPath || '').split(' > ').map(s => s.trim()).filter(Boolean);
        let subj = 'General';
        if (parts.length > 1) {
            const p1Low = parts[1].replace(/^\d+\.\s*/, '').trim().toLowerCase();
            if (['mcqs practice', 'mcq practice', 'mock test', 'practice paper', 'pyqs', 'pyq', 'question bank'].includes(p1Low) && parts.length > 2) {
                subj = parts[2].replace(/^\d+\.\s*/, '').trim();
            } else {
                subj = parts[1].replace(/^\d+\.\s*/, '').trim();
            }
        }
        if (!subjectBreakdown[subj]) subjectBreakdown[subj] = { total: 0, attempts: 0, correct: 0, wrong: 0 };
        subjectBreakdown[subj].total += 1;

        const uAns = userAnswers[q.id];
        const hasAns = uAns !== undefined && uAns !== null && String(uAns).trim() !== '';

        if (!hasAns) {
            skippedCount++;
            skippedIds.push(q.id);
        } else {
            attemptedIds.push(q.id);
            subjectBreakdown[subj].attempts += 1;
            const isRight = _qeIsAnsweredCorrectly(q, uAns);
            srsEntriesForSync.push({ id: q.id, isCorrect: isRight, path: q.path || currentQuizPath });
            if (isRight) {
                correctCount++;
                correctIds.push(q.id);
                correctTimeMs += qMs;
                subjectBreakdown[subj].correct += 1;
            } else {
                wrongCount++;
                wrongIds.push(q.id);
                wrongTimeMs += qMs;
                subjectBreakdown[subj].wrong += 1;
            }
        }
    });

    const attemptedNow = correctCount + wrongCount;
    const quizRootParts = String(currentQuizPath || '').split(' > ');
    const quizExamCat = (quizRootParts[0] === 'Daily Quiz Challenge' && quizRootParts.length > 1) ? quizRootParts[1] : quizRootParts[0];
    const quizScheme = typeof window.getExamMarkingScheme === 'function'
        ? window.getExamMarkingScheme(quizExamCat)
        : { pos: 4, neg: 1, hasNeg: true };
    const score = (correctCount * quizScheme.pos) - (wrongCount * quizScheme.neg);
    const accuracy = attemptedNow > 0 ? Math.round((correctCount / attemptedNow) * 100) : 0;
    const totalTimeTaken = Math.round(totalTimeMs / 1000);
    const mins = Math.floor(totalTimeTaken / 60);
    const secs = totalTimeTaken % 60;
    const timeStr = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
    const avgTimeCorrect = correctCount > 0 ? Math.round((correctTimeMs / 1000) / correctCount) : 0;
    const avgTimeWrong = wrongCount > 0 ? Math.round((wrongTimeMs / 1000) / wrongCount) : 0;

    if (typeof window.recordSubmittedQuizMastery === 'function') {
        window.recordSubmittedQuizMastery();
    }

    const isDailySubmit = String(currentQuizPath || '').startsWith('Daily Quiz Challenge > ');
    if (isDailySubmit && typeof saveDailyQuizState === 'function') {
        try {
            const cycleInfo = typeof getDailyQuizCycleInfo === 'function'
                ? getDailyQuizCycleInfo()
                : { cycleDate: new Date().toISOString().slice(0, 10) };
            const prevDaily = typeof getDailyQuizState === 'function' ? await getDailyQuizState(currentQuizPath) : {};
            const mergedCorrect = new Set([...(prevDaily.correctIds || []), ...correctIds]);
            const mergedWrong = new Set([...(prevDaily.wrongIds || []), ...wrongIds].filter(id => !mergedCorrect.has(id)));
            const mergedSkipped = new Set([...(prevDaily.skippedIds || []), ...skippedIds].filter(id => !mergedCorrect.has(id) && !mergedWrong.has(id)));

            await saveDailyQuizState(currentQuizPath, {
                correctIds: Array.from(mergedCorrect),
                wrongIds: Array.from(mergedWrong),
                skippedIds: Array.from(mergedSkipped),
                lastCompletedCycle: cycleInfo.cycleDate,
                assignedCycle: '',
                assignedIds: [],
                lastCompletedSummary: {
                    score,
                    accuracy,
                    correctCount,
                    wrongCount,
                    skippedCount,
                    totalQuestions: currentQuestions.length
                }
            });
        } catch (e) {}
    } else if (typeof saveAttemptedIdsForPath === 'function' && attemptedIds.length > 0) {
        try {
            await saveAttemptedIdsForPath(currentQuizPath, attemptedIds);
        } catch (e) {}
    }

    let activeUser = currentUser || window.currentUser;
    let savedOfflinePendingSync = false;

    if (activeUser) {
        const rootParts = currentQuizPath.split(' > ');
        const examCat = (rootParts[0] === "Daily Quiz Challenge" && rootParts.length > 1) ? rootParts[1] : rootParts[0];
        const lbPayload = {
            userId: activeUser.uid,
            userName: activeUser.displayName || activeUser.email || "Student",
            quizPath: currentQuizPath,
            examCategory: examCat,
            score: score, accuracy: accuracy, attemptedQuestions: attemptedNow,
            totalQuestions: currentQuestions.length,
            correctCount: correctCount, wrongCount: wrongCount, skippedCount: skippedCount,
            timeTakenSeconds: totalTimeTaken, timeStr: timeStr,
            avgTimeCorrect: avgTimeCorrect, avgTimeWrong: avgTimeWrong,
            subjectBreakdown: subjectBreakdown
        };

        if (!navigator.onLine) {
            if (typeof window.queueOfflineQuizSubmission === 'function') {
                window.queueOfflineQuizSubmission({
                    userId: activeUser.uid,
                    userName: lbPayload.userName,
                    examCategory: examCat,
                    leaderboardDoc: lbPayload,
                    profileDelta: { score, correctCount, attemptedNow },
                    attemptedIds,
                    srsEntries: srsEntriesForSync
                });
                savedOfflinePendingSync = true;
            }
        } else {
            try {
                await db.collection("leaderboards").add({
                    ...lbPayload,
                    timestamp: firebase.firestore.FieldValue.serverTimestamp()
                });

                const profileTargets = Array.from(new Set([examCat, 'ALL']));
                for (const catKey of profileTargets) {
                    const profDocId = `${encodeURIComponent(catKey)}__${activeUser.uid}`;
                    try {
                        await db.collection('leaderboard_profiles').doc(profDocId).set({
                            userId: activeUser.uid,
                            userName: lbPayload.userName,
                            examCategory: catKey,
                            totalScore: firebase.firestore.FieldValue.increment(score),
                            totalQuizzes: firebase.firestore.FieldValue.increment(1),
                            totalCorrect: firebase.firestore.FieldValue.increment(correctCount),
                            totalAttempted: firebase.firestore.FieldValue.increment(attemptedNow),
                            lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
                        }, { merge: true });
                        sessionStorage.removeItem(`mcqs_lb_cache_v2_${catKey}`);
                    } catch (profErr) {
                        console.warn('Leaderboard profile sync skipped:', profErr.message);
                    }
                }
            } catch (e) {
                console.warn("Network failed during quiz submit — queued for offline auto-sync:", e.message);
                if (typeof window.queueOfflineQuizSubmission === 'function') {
                    window.queueOfflineQuizSubmission({
                        userId: activeUser.uid,
                        userName: lbPayload.userName,
                        examCategory: examCat,
                        leaderboardDoc: lbPayload,
                        profileDelta: { score, correctCount, attemptedNow },
                        attemptedIds,
                        srsEntries: srsEntriesForSync
                    });
                    savedOfflinePendingSync = true;
                }
            }
        }
    }

    if (typeof window.recordDailyStreakProgress === 'function' && attemptedIds.length > 0) {
        try {
            await window.recordDailyStreakProgress(attemptedIds, navigator.onLine);
        } catch (e) {}
    }

    if (typeof window.recordMcqsSrsBatch === 'function' && srsEntriesForSync.length > 0) {
        window.recordMcqsSrsBatch(srsEntriesForSync);
    }

    if (savedOfflinePendingSync && typeof showNotification === 'function') {
        showNotification('✈️ Offline Score Saved! It will auto-sync to your rank & streak once internet returns.');
    }

    if (window.McqsStudyPlanner && typeof window.McqsStudyPlanner.logTestSession === 'function') {
    const logItems = [];
    (currentQuestions || []).forEach(q => {
        const ans = userAnswers ? userAnswers[q.id] : undefined;
        if (ans !== undefined && ans !== null && String(ans).trim() !== '') {
            logItems.push({ id: q.id, isCorrect: _qeIsAnsweredCorrectly(q, ans) });
        }
    });
    const totalFocusSec = Math.round(Object.values(timeSpent || {}).reduce((a, ms) => a + (Number(ms) || 0), 0) / 1000);
    window.McqsStudyPlanner.logTestSession({ items: logItems, correct: correctCount, wrong: wrongCount, focusSec: totalFocusSec });
}
if (window.McqsQuestionTelemetry && typeof window.McqsQuestionTelemetry.recordBatch === 'function') {
    const telEntries = [];
    (currentQuestions || []).forEach(q => {
        const ans = userAnswers ? userAnswers[q.id] : undefined;
        if (ans !== undefined && ans !== null && String(ans).trim() !== '') {
            telEntries.push({
                id: q.id,
                isCorrect: _qeIsAnsweredCorrectly(q, ans),
                pickedOption: q.questionType === 'numerical' ? '' : String(ans),
                timeSec: Math.round((Number(timeSpent?.[q.id]) || 0) / 1000),
                path: q.path || currentQuizPath || '',
                level: q.level || ''
            });
        }
    });
    window.McqsQuestionTelemetry.recordBatch(telEntries);
}
currentPracticeMode = 'timed';
instantRevealedMap = {};
_renderQuizResults(score, accuracy, correctCount, wrongCount, skippedCount, timeStr, subjectBreakdown);
}

function _renderQuizResults(score, accuracy, correctCount, wrongCount, skippedCount, timeStr, subjectBreakdown = null) {
    if (window.McqsRumFunnel && typeof window.McqsRumFunnel.trackStage === 'function') {
        window.McqsRumFunnel.trackStage('quizFinished');
    }
    const mc = document.getElementById('dynamic-content');
    const isDailyResult = String(currentQuizPath || '').startsWith('Daily Quiz Challenge > ');
    const resRootParts = String(currentQuizPath || '').split(' > ');
    const resExamCat = (resRootParts[0] === 'Daily Quiz Challenge' && resRootParts.length > 1) ? resRootParts[1] : (resRootParts[0] || 'Exam');
    const resScheme = typeof window.getExamMarkingScheme === 'function'
        ? window.getExamMarkingScheme(resExamCat)
        : { pos: 4, neg: 1, hasNeg: true, defaultPaper: 100 };
    const resAccProf = typeof window.getExamAccuracyProfile === 'function'
        ? window.getExamAccuracyProfile(resExamCat, accuracy)
        : { col: 'var(--primary-yellow)', title: 'Good effort! Keep practicing.', shortName: 'Active' };

    const scoreColor = resAccProf.col;
    const message = resAccProf.title || 'Good effort! Keep practicing.';

    const accuracyMeterHtml = typeof window.buildExamAccuracyMeterHtml === 'function'
        ? `<div style="max-width:680px; margin:0 auto 16px auto; text-align:left;">${window.buildExamAccuracyMeterHtml(resExamCat, accuracy, { compact: true })}</div>`
        : '';

    let whereToWorkResultHtml = '';
    if (subjectBreakdown && Object.keys(subjectBreakdown).length > 0 && typeof window.buildWhereToWorkVisualHtml === 'function') {
        const resSubjList = Object.keys(subjectBreakdown)
            .map((subj) => {
                const s = subjectBreakdown[subj];
                const att = Number(s.attempts) || (Number(s.correct) + Number(s.wrong));
                if (att <= 0) return null;
                return { name: subj, attempts: att, correct: Number(s.correct) || 0, wrong: Number(s.wrong) || 0, pct: Math.round(((Number(s.correct) || 0) / att) * 100) };
            })
            .filter(Boolean);
        if (resSubjList.length > 0) {
            whereToWorkResultHtml = `<div style="max-width:680px; margin:0 auto 16px auto; text-align:left;">${window.buildWhereToWorkVisualHtml(resExamCat, resSubjList, { scheme: resScheme, wrongCount })}</div>`;
        }
    }

    const dailyNextBanner = isDailyResult ? `
        <div style="background: var(--status-warning-bg); border: 1px solid var(--status-warning-border); border-radius: 10px; padding: 12px 16px; margin: 0 auto 22px auto; max-width: 680px; font-size: 12.5px; color: var(--text-primary); line-height: 1.55;">
            ⏰ <b style="color:var(--status-warning);">Next 20 Fresh Questions Unlock at 12:01 AM!</b>
            ${(wrongCount + skippedCount) > 0
                ? `<br>Your <b>${wrongCount + skippedCount}</b> wrong/skipped question${(wrongCount + skippedCount) === 1 ? '' : 's'} will automatically be mixed into tomorrow's set for revision.`
                : `<br>Perfect clearance! Tomorrow's 12:01 AM set will be 100% fresh questions.`}
        </div>` : '';

    let forensicsHtml = '';
    if (window.McqsForensics && Array.isArray(currentQuestions) && currentQuestions.length > 0) {
        const fAnalysis = window.McqsForensics.analyzeSession(
            currentQuestions,
            (q) => {
                const ans = userAnswers ? userAnswers[q.id] : undefined;
                const hasAns = ans !== undefined && ans !== null && String(ans).trim() !== '';
                return { evaluated: hasAns, isCorrect: hasAns && _qeIsAnsweredCorrectly(q, ans) };
            },
            timeSpent || {},
            { posMark: resScheme.pos, negMark: resScheme.neg }
        );
        forensicsHtml = window.McqsForensics.renderPanelHtml(fAnalysis, { onFilterClick: '_renderQuizReview' });
    }

    const maxQuizMarks = (currentQuestions?.length || 0) * resScheme.pos;

    mc.innerHTML = `
    <div class="card page-transition" style="text-align:center; padding: 26px 14px;">
        <h2 class="section-title" style="justify-content:center; font-size: 22px;">${isDailyResult ? 'Daily Quiz Completed!' : 'Quiz Completed!'}</h2>
        <p style="color:${scoreColor}; font-weight:800; font-size: 14px; margin-bottom: 18px;">${window.escapeHtml ? window.escapeHtml(message) : message}</p>
        
        <div style="display:flex; flex-wrap:wrap; justify-content:center; gap:10px; margin-bottom: 18px; max-width:680px; margin-left:auto; margin-right:auto;">
            <div class="q-stat-box" style="min-width: 125px; flex:1; padding:15px;">
                <div style="font-size: 28px; font-weight: 900; color: ${scoreColor};">${score} <small style="font-size:12px; color:var(--text-secondary);">/ ${maxQuizMarks}</small></div>
                <div style="font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.8px; color: var(--text-secondary); margin-top: 5px;">Total Score</div>
            </div>
            <div class="q-stat-box" style="min-width: 125px; flex:1; padding:15px;">
                <div style="font-size: 28px; font-weight: 900; color: ${scoreColor};">${accuracy}%</div>
                <div style="font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.8px; color: var(--text-secondary); margin-top: 5px;">${window.escapeHtml ? window.escapeHtml(resAccProf.shortName) : resAccProf.shortName}</div>
            </div>
        </div>

        <div style="display:flex; justify-content:center; gap:8px; margin-bottom:18px; flex-wrap:wrap;">
            <span style="background:var(--status-success-bg); color:var(--status-success); padding:6px 12px; border-radius:8px; font-weight:bold; font-size:12px; border:1px solid var(--status-success-border);">✅ Correct: ${correctCount}</span>
            <span style="background:var(--status-danger-bg); color:var(--status-danger); padding:6px 12px; border-radius:8px; font-weight:bold; font-size:12px; border:1px solid var(--status-danger-border);">❌ Wrong: ${wrongCount}</span>
            <span style="background:var(--bg-elevated); color:var(--text-secondary); padding:6px 12px; border-radius:8px; font-weight:bold; font-size:12px; border:1px solid var(--border-subtle);">⏭ Skipped: ${skippedCount}</span>
            <span style="background:var(--status-info-bg); color:var(--status-info); padding:6px 12px; border-radius:8px; font-weight:bold; font-size:12px; border:1px solid var(--status-info-border);">⏱ Time: ${timeStr}</span>
        </div>

        ${accuracyMeterHtml}
        ${whereToWorkResultHtml}
        ${forensicsHtml}
        ${dailyNextBanner}

        <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap; margin-bottom:12px;">
            <button type="button" class="btn-exam" onclick="if(window.McqsShareCards) window.McqsShareCards.shareQuizScorecard({ title: '${(String(currentQuizPath || 'Practice Quiz').split(' > ').map(s => s.replace(/^\d+\.\s*/, '')).slice(-2).join(' › ')).replace(/'/g, "\\'")}', score: ${score}, maxMarks: ${maxQuizMarks}, accuracy: ${accuracy}, correct: ${correctCount}, wrong: ${wrongCount}, skipped: ${skippedCount}, timeStr: '${timeStr.replace(/'/g, "\\'")}' })" style="background:linear-gradient(135deg,#16a34a,#15803d); color:#fff; border:none; padding:11px 18px; font-size:13.5px;">📸 Share Scorecard PNG</button>
            ${isDailyResult ? '' : `<button type="button" class="btn-exam" onclick="if(typeof window.openChallengeHub==='function') window.openChallengeHub('${currentQuizPath.replace(/'/g, "\\'")}')" style="background:linear-gradient(135deg,#ef4444,#f97316); color:#fff; border:none; padding:11px 18px; font-size:13.5px;">⚔️ Challenge a Friend</button>`}
        </div>
        <div style="display:flex; gap:12px; justify-content:center; flex-wrap:wrap;">
            <button class="btn-exam" onclick="_renderQuizReview('all')" style="background:var(--primary-yellow); color:#000; border:none; padding:12px 24px; font-size:15px; box-shadow: 0 4px 15px var(--accent-glow);">Review Solutions 📚</button>
            ${isDailyResult ? '' : `<button class="btn-exam" onclick="resetProgress('${currentQuizPath.replace(/'/g, "\\'")}')" style="padding:12px 24px; font-size:14px;">🔄 Reset Topic</button>`}
            <button class="btn-exam" onclick="goBack()" style="padding:12px 24px; font-size:14px;">Exit to Dashboard</button>
        </div>
    </div>`;
}

function _renderQuizReview(filterMode) {
    const mc = document.getElementById('dynamic-content');
    const qBuckets = { q_perfect: 0, q_overtime: 0, q_silly: 0, q_trap: 0 };
    const qMetaById = {};

    currentQuestions.forEach(q => {
        const uAns = userAnswers[q.id];
        const hasAns = uAns !== undefined && uAns !== null && String(uAns).trim() !== '';
        const isCorrect = hasAns && _qeIsAnsweredCorrectly(q, uAns);
        const sec = Math.round((Number(timeSpent?.[q.id]) || 0) / 1000);
        const bucket = window.McqsForensics ? window.McqsForensics.classifyQuestion(hasAns, isCorrect, sec) : (isCorrect ? 'perfect' : 'conceptual');
        qMetaById[q.id] = { hasAns, isCorrect, sec, bucket };
        if (qBuckets['q_' + bucket] !== undefined) qBuckets['q_' + bucket]++;
    });

    const tabBtn = (id, label, extraCls = '') =>
        `<button class="review-tab-btn ${filterMode === id ? `active ${extraCls}` : ''}" style="${filterMode === id && !extraCls ? 'background:var(--accent-soft); color:var(--accent-primary); border-color:var(--accent-primary);' : ''}" onclick="_renderQuizReview('${id}')">${label}</button>`;

    const tabsHtml = `
    <div class="review-tabs" style="gap:7px;">
        ${tabBtn('all', `All (${currentQuestions.length})`)}
        ${tabBtn('wrong', 'Wrong Only', 'wrong')}
        ${tabBtn('skipped', 'Skipped', 'skipped')}
        ${qBuckets.q_silly > 0 ? tabBtn('q_silly', `🤦 Silly (${qBuckets.q_silly})`, 'skipped') : ''}
        ${qBuckets.q_trap > 0 ? tabBtn('q_trap', `🕳️ Traps (${qBuckets.q_trap})`, 'wrong') : ''}
        ${qBuckets.q_overtime > 0 ? tabBtn('q_overtime', `🐢 Overtime (${qBuckets.q_overtime})`) : ''}
        ${qBuckets.q_perfect > 0 ? tabBtn('q_perfect', `⚡ Perfect (${qBuckets.q_perfect})`, 'correct') : ''}
    </div>`;

    let html = `<div class="card page-transition">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
            <h2 class="section-title" style="margin:0;">📚 Detailed Solutions &amp; Error Tagging</h2>
            <button type="button" class="btn-exam" style="padding:7px 13px; font-size:12px;" onclick="if(typeof window.openMistakeNotebook==='function') window.openMistakeNotebook();">📓 Open Mistake Notebook</button>
        </div>
        ${tabsHtml}<div id="review-list">`;

    let count = 0;
    currentQuestions.forEach((q, index) => {
        const uAns = userAnswers[q.id];
        const m = qMetaById[q.id] || { hasAns: false, isCorrect: false, sec: 0, bucket: 'skipped' };
        const isCorrect = m.isCorrect;

        if (filterMode === 'wrong' && (isCorrect || !m.hasAns)) return;
        if (filterMode === 'skipped' && m.hasAns) return;
        if (filterMode.startsWith('q_') && ('q_' + m.bucket) !== filterMode) return;
        count++;

        const badge = isCorrect ? `<span class="q-review-badge is-correct">✅ Correct</span>` :
                    (!m.hasAns ? `<span class="q-review-badge is-skipped">⏭ Skipped</span>` :
                                 `<span class="q-review-badge is-wrong">❌ Wrong</span>`);
        const quadBadge = (m.hasAns && window.McqsMistakeBook)
            ? window.McqsMistakeBook.getQuadrantBadgeHtml(m.bucket, m.sec)
            : '';

        const showTagger = (!isCorrect || (window.McqsMistakeBook && window.McqsMistakeBook.getEntry(q.id)));
        const taggerHtml = (showTagger && window.McqsMistakeBook)
            ? window.McqsMistakeBook.renderInlineTaggerHtml(q, { path: q.path || currentQuizPath, userAnswer: uAns || '', quadrant: m.bucket, timeSec: m.sec })
            : '';

        html += `
        <div class="review-item">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                    <span style="color:var(--text-secondary); font-size:12px; font-weight:bold;">Q${index + 1} • ⏱ ${m.sec}s</span>
                    ${quadBadge}
                </div>
                ${badge}
            </div>
            ${typeof window.renderMcqsTrustBadgesHtml === 'function' ? window.renderMcqsTrustBadgesHtml(q) : ''}
            <div style="font-weight:500; font-size:15px; margin-bottom:15px; color:var(--text-primary);" id="revQ_${q.id}">${window.sanitizeHtml(q.question)}</div>
            ${q.imageUrl ? `<img src="${q.imageUrl}" style="max-height:150px; border-radius:6px; margin-bottom:15px; display:block; border: 1px solid var(--border-subtle); cursor:zoom-in;" onclick="openStudentDiagramLightbox(this.src, 'Question Image')">` : ''}
            
            ${q.questionType === 'numerical' ? `
                <div style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:14px;">
                    <div style="flex:1; min-width:140px; padding:10px 13px; border-radius:10px; background:var(--bg-elevated); border:1px solid ${isCorrect ? 'var(--status-success-border)' : (m.hasAns ? 'var(--status-danger-border)' : 'var(--border-subtle)')}; font-size:13px;">
                        <div style="font-size:10.5px; color:var(--text-secondary); font-weight:800;">YOUR ANSWER</div>
                        <div style="font-size:16px; font-weight:900; color:${isCorrect ? 'var(--status-success)' : (m.hasAns ? 'var(--status-danger)' : 'var(--text-secondary)')};">${m.hasAns ? window.escapeHtml(String(uAns)) : 'Skipped'}</div>
                    </div>
                    <div style="flex:1; min-width:140px; padding:10px 13px; border-radius:10px; background:var(--status-success-bg); border:1px solid var(--status-success-border); font-size:13px;">
                        <div style="font-size:10.5px; color:var(--text-secondary); font-weight:800;">CORRECT ANSWER</div>
                        <div style="font-size:16px; font-weight:900; color:var(--status-success);">${window.escapeHtml(String(q.numericalAnswer ?? ''))}${Number(q.numericalTolerance) > 0 ? ` (±${q.numericalTolerance})` : ''}</div>
                    </div>
                </div>
            ` : `
                <div style="display:grid; grid-template-columns:1fr; gap:8px; margin-bottom:15px;">
                    ${['A', 'B', 'C', 'D'].map(opt => {
                        let text = q.options ? q.options[opt] : '';
                        if (!text) return '';
                        let isTrueCorrect = Array.isArray(q.correctAnswers) ? q.correctAnswers.includes(opt) : (q.correctAnswer === opt);
                        let isUserSelect = (uAns === opt);
                        let optCls = isTrueCorrect ? 'q-review-opt is-correct' : (isUserSelect ? 'q-review-opt is-wrong' : 'q-review-opt');

                        return `<div class="${optCls}" id="revOpt_${q.id}_${opt}">
                            <span style="font-weight:bold; font-size:12px; opacity:0.85;">${opt}</span><span>${window.sanitizeHtml(text)}</span>
                        </div>`;
                    }).join('')}
                </div>
            `}
            
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                    <button type="button" onclick="toggleViewAnswer('sol_${q.id}')" class="btn-exam" style="padding:8px 14px; font-size:12px;">👁 View Explanation</button>
                    <button type="button" onclick="if(window.McqsVoiceTTS && currentQuestions[${index}]) window.McqsVoiceTTS.speakQuestion(currentQuestions[${index}], { includeOptions: true, includeAnswer: true, includeExplanation: true, btnEl: this })" class="btn-exam" style="padding:8px 13px; font-size:12px;">🔊 Read Full</button>
                    <button type="button" onclick="window.askAiAboutQuizQuestionByIndex(${index})" class="${(m.hasAns && !isCorrect) ? 'qe-ask-ai-wrong-btn' : 'qe-ask-ai-subtle-btn'}">
                        ${(m.hasAns && !isCorrect) ? '✨ Ask AI Why I Got This Wrong' : (!m.hasAns ? '✨ Ask AI How to Solve' : '✨ Ask AI Tutor')}
                    </button>
                </div>
                <div style="display:flex; gap:10px;">
                    <button type="button" onclick="bookmarkQuestion('${q.id}')" style="background:transparent; color:var(--text-secondary); border:none; cursor:pointer; font-size:18px;" title="Bookmark">🔖</button>
                    <button type="button" onclick="flagQuestionDoubt('${q.id}')" style="background:transparent; color:var(--status-warning); border:none; cursor:pointer; font-size:18px;" title="Flag Doubt">🚩</button>
                    <button type="button" onclick="openReportModal('${q.id}')" style="background:transparent; color:var(--status-danger); border:none; cursor:pointer; font-size:18px;" title="Report Mistake">🚨</button>
                </div>
            </div>
            
            <div id="sol_${q.id}" class="quiz-explanation">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
                    <strong style="color:var(--status-warning);">Explanation:</strong>
                    <button type="button" onclick="if(window.McqsVoiceTTS) window.McqsVoiceTTS.toggleElement('revExp_${q.id}', this)" style="background:var(--bg-elevated); border:1px solid var(--border-strong); color:var(--text-primary); border-radius:999px; padding:3px 10px; font-size:11px; font-weight:800; cursor:pointer; font-family:inherit;">🔊 Listen</button>
                </div>
                <span id="revExp_${q.id}">${window.sanitizeHtml(q.explanation || "No detailed explanation provided by the author.")}</span>
            </div>
            ${taggerHtml}
        </div>`;
    });

    if (count === 0) html += `<p style="text-align:center; color:var(--text-secondary); padding:20px;">No questions match this filter.</p>`;

    html += `<button class="btn-exam" onclick="goBack()" style="width:100%; margin-top:20px;">&larr; Exit to Dashboard</button></div></div>`;
    mc.innerHTML = html;

    if (typeof renderMathInElement === 'function') {
        currentQuestions.forEach(q => {
            let elQ = document.getElementById('revQ_' + q.id); if (elQ) renderMathInElement(elQ, { delimiters: QUIZ_MATH_DELIMS, throwOnError: false });
            ['A', 'B', 'C', 'D'].forEach(opt => {
                let elO = document.getElementById(`revOpt_${q.id}_${opt}`); if (elO) renderMathInElement(elO, { delimiters: QUIZ_MATH_DELIMS, throwOnError: false });
            });
            let elE = document.getElementById('revExp_' + q.id); if (elE) renderMathInElement(elE, { delimiters: QUIZ_MATH_DELIMS, throwOnError: false });
        });
    }
}

function toggleViewAnswer(id) {
    const el = document.getElementById(id);
    if (!el) return;
    if (el.style.display === 'none' || el.style.display === '') el.style.display = 'block';
    else el.style.display = 'none';
}

// Auto-Heal Watcher: If any leaf difficulty folder ever shows "no subtopics yet", launch its MCQs cleanly
(function initLeafMcqAutoHeal() {
    if (window._mcqsLeafAutoHealBound) return;
    window._mcqsLeafAutoHealBound = true;
    let lastChecked = '';

    async function checkAndAutoLaunchLeafMcqFolder() {
        const isPathRoute = window.McqsRouter ? window.McqsRouter.getRoute().type === 'path' : window.location.hash.startsWith('#/path/');
        if (!isPathRoute) return;
        const dyn = document.getElementById('dynamic-content');
        if (!dyn || !(dyn.innerText || '').includes('no subtopics yet')) return;

        const targetPath = (Array.isArray(currentPath) && currentPath.length > 0) ? currentPath.join(' > ') : '';
        if (!targetPath || lastChecked === targetPath) return;
        lastChecked = targetPath;

        const leaf = currentPath[currentPath.length - 1].replace(/^\d+\.\s*/, '').trim().toLowerCase();
        const isDifficultyLeaf = ['easy', 'medium', 'hard', 'mixed'].includes(leaf);

        try {
            if (isDifficultyLeaf) {
                if (typeof customTopicTypes !== 'undefined') {
                    customTopicTypes[targetPath] = { ...(customTopicTypes[targetPath] || {}), type: 'mcq' };
                }
                lastChecked = '';
                _initiateQuizEngine(targetPath);
                return;
            }
            const snap = await db.collection('content').where('path', '==', targetPath).limit(1).get();
            if (!snap.empty) {
                if (typeof customTopicTypes !== 'undefined') {
                    customTopicTypes[targetPath] = { ...(customTopicTypes[targetPath] || {}), type: 'mcq' };
                }
                lastChecked = '';
                _initiateQuizEngine(targetPath);
            }
        } catch (e) {}
    }

    const onAutoHealRouteChange = () => {
        lastChecked = '';
        setTimeout(checkAndAutoLaunchLeafMcqFolder, 200);
    };
    window.addEventListener('hashchange', onAutoHealRouteChange);
    window.addEventListener('popstate', onAutoHealRouteChange);
    window.addEventListener('mcqs:routechange', onAutoHealRouteChange);
})();
