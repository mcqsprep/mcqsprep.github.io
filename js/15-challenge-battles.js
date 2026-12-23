// ==========================================
// 15. 1v1 FRIEND CHALLENGE BATTLES (/challenge & /challenge/XYZ123)
//     Phase 8 — Milestone 8.1 (Lazy-loaded on demand — 0 KB on homepage/quizzes)
// ==========================================
(function initMcqsChallengeBattlesV1() {
    if (window.McqsChallengeHub && window.McqsChallengeHub.__version === '8.1.0') return;

    const HISTORY_KEY = 'mcqsprep_my_battles_v1';
    const PLAYER_ID_KEY = 'mcqsprep_battle_pid_v1';
    const MATH_DELIMS = [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\(', right: '\\)', display: false },
        { left: '\\[', right: '\\]', display: true }
    ];

    const _st = {
        phase: 'hub',          // 'hub' | 'lobby' | 'play' | 'result'
        selectedExam: '',
        selectedSubject: '',
        selectedChapter: '',
        playerName: '',
        challenge: null,       // { code, topicPath, topicTitle, creatorId, creatorName, questions }
        attempts: [],          // [{ id, playerId, playerName, isCreator, score, maxMarks, correct, wrong, skipped, accuracy, timeSec, perQ }]
        isCreatingNew: false,
        qIdx: 0,
        answers: {},           // { [qId]: 'A' | '42' }
        startedAtMs: 0,
        elapsedSec: 0,
        timer: null,
        myAttempt: null
    };

    function _esc(s) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(s);
        return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _san(html) {
        if (typeof window.sanitizeHtml === 'function') return window.sanitizeHtml(html);
        return String(html ?? '');
    }

    function _getPlayerId() {
        const u = (typeof auth !== 'undefined' && auth.currentUser) || window.currentUser || null;
        if (u && u.uid) return u.uid;
        let pid = localStorage.getItem(PLAYER_ID_KEY);
        if (!pid) {
            pid = 'g_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
            try { localStorage.setItem(PLAYER_ID_KEY, pid); } catch (e) {}
        }
        return pid;
    }

    function _getDefaultPlayerName() {
        const u = (typeof auth !== 'undefined' && auth.currentUser) || window.currentUser || null;
        if (u && u.displayName) return u.displayName.split(' ')[0];
        return localStorage.getItem('mcqsprep_battle_pname_v1') || '';
    }

    function _savePlayerName(name) {
        const clean = String(name || '').trim().slice(0, 36);
        _st.playerName = clean;
        if (clean) {
            try { localStorage.setItem('mcqsprep_battle_pname_v1', clean); } catch (e) {}
        }
    }

    function _genCode() {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let out = '';
        for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
        return out;
    }

    function _readMyBattles() {
        try {
            const arr = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
            return Array.isArray(arr) ? arr : [];
        } catch (e) { return []; }
    }

    function _recordMyBattle(entry) {
        const list = _readMyBattles().filter(x => x && x.code !== entry.code);
        list.unshift({ ...entry, updatedAt: Date.now() });
        try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 20))); } catch (e) {}
    }

    function _fmtSec(s) {
        const n = Math.max(0, Math.floor(s));
        const m = Math.floor(n / 60);
        const r = n % 60;
        return m > 0 ? `${m}m ${r}s` : `${r}s`;
    }

    function _stopTimer() {
        if (_st.timer) { clearInterval(_st.timer); _st.timer = null; }
    }

    function _injectCss() {
        if (document.getElementById('mcqs-challenge-battles-css')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-challenge-battles-css';
        st.textContent = `
            #mcqsChallengeRoot {
                width: 100%; max-width: 960px; margin: 0 auto; box-sizing: border-box;
                color: var(--text-primary); padding-bottom: 60px;
            }
            .ch-hero {
                background: var(--bg-card); border: 1.5px solid var(--accent-border);
                border-radius: 18px; padding: 20px 22px; margin-bottom: 14px; box-shadow: var(--shadow-card);
            }
            :root[data-theme="dark"] .ch-hero {
                background: linear-gradient(145deg, rgba(239,68,68,0.13) 0%, #0b1120 50%, rgba(253,184,19,0.13) 100%);
            }
            :root[data-theme="light"] .ch-hero {
                background: linear-gradient(145deg, #fff1f2 0%, #ffffff 55%, #fffbeb 100%);
                border-color: #fda4af;
            }
            .ch-card {
                background: var(--bg-card); border: 1px solid var(--border-subtle);
                border-radius: 16px; padding: 18px; margin-bottom: 14px; box-shadow: var(--shadow-card);
            }
            .ch-h2h-grid {
                display: grid; grid-template-columns: 1fr auto 1fr; gap: 12px; align-items: stretch; margin: 14px 0;
            }
            .ch-player-box {
                background: var(--bg-elevated); border: 1.5px solid var(--border-strong);
                border-radius: 14px; padding: 14px; text-align: center;
            }
            .ch-player-box.is-winner {
                border-color: #10b981; background: var(--status-success-bg);
                box-shadow: 0 8px 24px rgba(16,185,129,0.18);
            }
            .ch-vs-badge {
                align-self: center; width: 42px; height: 42px; border-radius: 50%;
                background: linear-gradient(135deg, #ef4444, #f97316); color: #fff;
                display: flex; align-items: center; justify-content: center;
                font-size: 13px; font-weight: 900; box-shadow: 0 6px 16px rgba(239,68,68,0.35);
            }
            .ch-btn {
                border-radius: 10px; padding: 10px 15px; font-size: 13px; font-weight: 900;
                border: 1px solid var(--border-strong); background: var(--bg-elevated);
                color: var(--text-primary); cursor: pointer; font-family: inherit;
                display: inline-flex; align-items: center; justify-content: center; gap: 6px; transition: 0.14s ease;
            }
            .ch-btn:hover { transform: translateY(-1px); }
            .ch-btn-battle {
                background: linear-gradient(135deg, #ef4444, #f97316); color: #fff; border: none;
                box-shadow: 0 6px 18px rgba(239,68,68,0.34);
            }
            .ch-btn-wa {
                background: linear-gradient(135deg, #16a34a, #15803d); color: #fff; border: none;
                box-shadow: 0 5px 16px rgba(22,163,74,0.3);
            }
            .ch-btn-gold {
                background: linear-gradient(135deg, #fdb813, #f59e0b); color: #000; border: none;
                box-shadow: 0 5px 16px rgba(253,184,19,0.28);
            }
            .ch-q-grid {
                display: grid; grid-template-columns: repeat(auto-fill, minmax(72px, 1fr)); gap: 7px; margin-top: 10px;
            }
            @media (max-width: 680px) {
                #mcqsChallengeRoot { padding-bottom: 96px; }
                .ch-h2h-grid { grid-template-columns: 1fr; }
                .ch-vs-badge { margin: -6px auto; width: 34px; height: 34px; font-size: 11px; }
                .ch-hero, .ch-card { padding: 14px; }
            }
        `;
        document.head.appendChild(st);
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
            }));
    }

    async function _pick10QuestionsForPath(targetPath) {
        const rootExam = String(targetPath || '').split(' > ')[0];
        let pool = [];

        if (typeof window.getFastExamPoolForTools === 'function') {
            pool = await window.getFastExamPoolForTools(rootExam, 0);
        }
        const matchPool = (arr) => (arr || []).filter(item => {
            if (!item || (item.type && item.type !== 'mcq') || item.fileUrl) return false;
            const p = String(item.path || '').trim();
            const inScope = (p === targetPath) || p.startsWith(targetPath + ' > ');
            const isNum = item.questionType === 'numerical' && item.numericalAnswer !== undefined && String(item.numericalAnswer).trim() !== '';
            const hasOpts = Boolean(item.options && item.options.A && item.options.B);
            return inScope && (item.question || item.imageUrl) && (hasOpts || isNum);
        });

        let matched = matchPool(pool);
        if (matched.length < 10 && typeof db !== 'undefined') {
            try {
                const snap = await db.collection('content')
                    .where('path', '>=', targetPath)
                    .where('path', '<=', targetPath + '\uf8ff')
                    .limit(180)
                    .get();
                const direct = [];
                snap.forEach(doc => direct.push({ id: doc.id, ...doc.data() }));
                const directMatched = matchPool(direct);
                if (directMatched.length > matched.length) matched = directMatched;
            } catch (e) {}
        }

        // Deduplicate by stem
        const seen = new Set();
        const unique = [];
        matched.forEach(q => {
            const sig = String(q.rawQuestionText || q.question || q.id).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 120);
            if (!seen.has(sig)) {
                seen.add(sig);
                unique.push(q);
            }
        });

        // Shuffle and pick up to 10 compact question snapshots (so friends load in 1 single Firestore read!)
        for (let i = unique.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [unique[i], unique[j]] = [unique[j], unique[i]];
        }

        return unique.slice(0, 10).map(q => ({
            id: q.id,
            path: q.path || targetPath,
            questionType: q.questionType || 'mcq',
            question: String(q.question || '').slice(0, 1600),
            options: q.questionType === 'numerical' ? {} : {
                A: String(q.options?.A || '').slice(0, 420),
                B: String(q.options?.B || '').slice(0, 420),
                C: String(q.options?.C || '').slice(0, 420),
                D: String(q.options?.D || '').slice(0, 420)
            },
            correctAnswers: Array.isArray(q.correctAnswers) && q.correctAnswers.length ? q.correctAnswers : (q.correctAnswer ? [q.correctAnswer] : ['A']),
            numericalAnswer: q.numericalAnswer ?? null,
            numericalTolerance: Number(q.numericalTolerance) || 0,
            imageUrl: q.imageUrl || null,
            pyqTag: q.pyqTag || '',
            ncertRef: q.ncertRef || ''
        }));
    }

    function _getBattleShareUrl(code) {
        const origin = (window.McqsRouter && window.McqsRouter.SITE_ORIGIN) || window.location.origin;
        return `${origin}/challenge/${code}`;
    }

    function _renderMathAll(root) {
        if (!root || typeof renderMathInElement !== 'function') return;
        try { renderMathInElement(root, { delimiters: MATH_DELIMS, throwOnError: false }); } catch (e) {}
    }

    function _syncChrome() {
        if (typeof window.__mcqsSyncQuizAndAntiCheatState === 'function') window.__mcqsSyncQuizAndAntiCheatState();
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
    }

    // ==========================================
    // 1. CHALLENGE HUB (CREATE NEW BATTLE OR JOIN CODE)
    // ==========================================
    function _renderHub() {
        _injectCss();
        _stopTimer();
        _st.phase = 'hub';
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = 'Home / 1v1 Friend Challenge Battles';

        const exams = _getActiveExams();
        if (exams.length && (!_st.selectedExam || !exams.some(e => e.examKey === _st.selectedExam))) {
            _st.selectedExam = exams[0].examKey;
            _st.selectedSubject = '';
            _st.selectedChapter = '';
        }

        const catalog = (_st.selectedExam && typeof buildCwCatalogForExam === 'function')
            ? buildCwCatalogForExam(_st.selectedExam, true)
            : [];
        const activeSubj = catalog.find(s => s.fullPath === _st.selectedSubject) || null;
        const chapters = (activeSubj && Array.isArray(activeSubj.chapters)) ? activeSubj.chapters : [];

        const defaultName = _st.playerName || _getDefaultPlayerName();
        const myBattles = _readMyBattles();

        const myBattlesHtml = myBattles.length > 0 ? `
            <section class="ch-card">
                <h3 style="margin:0 0 10px 0; font-size:15.5px; font-weight:900;">📜 Your Recent 1v1 Battles</h3>
                <div style="display:flex; flex-direction:column; gap:8px;">
                    ${myBattles.slice(0, 8).map(b => `
                        <div onclick="window.McqsChallengeHub.openCode('${_esc(b.code)}')" style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; background:var(--bg-elevated); border:1px solid var(--border-subtle); border-left:4px solid #f97316; border-radius:11px; padding:10px 13px; cursor:pointer;">
                            <div style="min-width:0;">
                                <div style="font-size:13.5px; font-weight:900;">⚔️ ${_esc(b.topicTitle || '1v1 Battle')} <span style="font-size:11px; color:var(--accent-primary); margin-left:6px;">#${_esc(b.code)}</span></div>
                                <div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;">Your Score: <b>${b.myScore ?? '-'}</b> • ${b.myAccuracy ?? 0}% Acc • ${new Date(b.updatedAt || Date.now()).toLocaleDateString()}</div>
                            </div>
                            <span style="font-size:12px; font-weight:900; color:var(--accent-primary);">View Standings &rarr;</span>
                        </div>
                    `).join('')}
                </div>
            </section>
        ` : '';

        mc.innerHTML = `
            <div id="mcqsChallengeRoot" class="page-transition">
                <header class="ch-hero">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px;">
                        <div>
                            <div style="font-size:11px; font-weight:900; color:#f97316; text-transform:uppercase; letter-spacing:0.5px;">⚔️ Head-to-Head 10-MCQ Battle Mode</div>
                            <h1 style="margin:3px 0 4px 0; font-size:clamp(20px, 2.7vw, 27px); font-weight:900;">Challenge a Friend (1v1 Battle)</h1>
                            <div style="font-size:12.5px; color:var(--text-secondary);">Pick any Exam or Chapter → solve 10 locked MCQs → send your battle link on WhatsApp → compare Score, Accuracy &amp; Speed!</div>
                        </div>
                        <button type="button" class="ch-btn" onclick="goHome()">❮ Home</button>
                    </div>
                </header>

                <section class="ch-card">
                    <h2 style="margin:0 0 12px 0; font-size:16.5px; font-weight:900;">🚀 Create a New 10-MCQ Battle</h2>

                    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:10px; margin-bottom:12px;">
                        <div>
                            <label style="display:block; font-size:11px; font-weight:800; color:var(--text-secondary); margin-bottom:5px;">YOUR NAME (SHOWN TO FRIEND)</label>
                            <input type="text" id="chCreatorNameInp" value="${_esc(defaultName)}" placeholder="e.g. Habib" maxlength="36" oninput="window.McqsChallengeHub._setPlayerName(this.value)" style="width:100%; padding:10px 12px; border-radius:10px; border:1px solid var(--border-strong); background:var(--bg-elevated); color:var(--text-primary); font-size:13.5px; margin:0; box-sizing:border-box;">
                        </div>
                        <div>
                            <label style="display:block; font-size:11px; font-weight:800; color:var(--text-secondary); margin-bottom:5px;">1. TARGET EXAM</label>
                            <select onchange="window.McqsChallengeHub._setExam(this.value)" style="width:100%; padding:10px 12px; border-radius:10px; border:1px solid var(--border-strong); background:var(--bg-elevated); color:var(--text-primary); font-size:13.5px; margin:0;">
                                ${exams.map(e => `<option value="${_esc(e.examKey)}" ${_st.selectedExam === e.examKey ? 'selected' : ''}>${_esc(e.displayName)}</option>`).join('')}
                            </select>
                        </div>
                        <div>
                            <label style="display:block; font-size:11px; font-weight:800; color:var(--text-secondary); margin-bottom:5px;">2. SUBJECT (OPTIONAL)</label>
                            <select onchange="window.McqsChallengeHub._setSubject(this.value)" style="width:100%; padding:10px 12px; border-radius:10px; border:1px solid var(--border-strong); background:var(--bg-elevated); color:var(--text-primary); font-size:13.5px; margin:0;">
                                <option value="">All Subjects in Exam</option>
                                ${catalog.map(s => `<option value="${_esc(s.fullPath)}" ${_st.selectedSubject === s.fullPath ? 'selected' : ''}>${_esc(s.label)}</option>`).join('')}
                            </select>
                        </div>
                        ${chapters.length > 0 ? `
                        <div>
                            <label style="display:block; font-size:11px; font-weight:800; color:var(--text-secondary); margin-bottom:5px;">3. CHAPTER (OPTIONAL)</label>
                            <select onchange="window.McqsChallengeHub._setChapter(this.value)" style="width:100%; padding:10px 12px; border-radius:10px; border:1px solid var(--border-strong); background:var(--bg-elevated); color:var(--text-primary); font-size:13.5px; margin:0;">
                                <option value="">All Chapters in ${_esc(activeSubj.label)}</option>
                                ${chapters.map(c => `<option value="${_esc(c.fullPath)}" ${_st.selectedChapter === c.fullPath ? 'selected' : ''}>${_esc(c.label)}</option>`).join('')}
                            </select>
                        </div>` : ''}
                    </div>

                    <button type="button" id="chStartCreateBtn" class="ch-btn ch-btn-battle" style="width:100%; padding:13px; font-size:14.5px;" onclick="window.McqsChallengeHub.startNewChallenge()">
                        ⚔️ Lock 10 MCQs &amp; Play First to Set Score &rarr;
                    </button>
                </section>

                <section class="ch-card">
                    <h3 style="margin:0 0 8px 0; font-size:15px; font-weight:900;">🔑 Have a Friend's Battle Code?</h3>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <input type="text" id="chJoinCodeInp" placeholder="Enter 6-letter code (e.g. K7M9P2)" maxlength="8" onkeydown="if(event.key==='Enter') window.McqsChallengeHub.joinFromInput();" style="flex:1; min-width:200px; text-transform:uppercase; letter-spacing:2px; font-weight:900; padding:10px 12px; border-radius:10px; border:1px solid var(--border-strong); background:var(--bg-elevated); color:var(--text-primary); font-size:14px; margin:0;">
                        <button type="button" class="ch-btn ch-btn-gold" onclick="window.McqsChallengeHub.joinFromInput()">⚔️ Join Battle &rarr;</button>
                    </div>
                </section>

                ${myBattlesHtml}
            </div>
        `;
        _syncChrome();
    }

    async function startNewChallenge(pathOverride = '', customTitle = '') {
        const nameInp = document.getElementById('chCreatorNameInp');
        const pName = (nameInp ? nameInp.value.trim() : '') || _st.playerName || _getDefaultPlayerName() || 'Challenger';
        _savePlayerName(pName);

        const targetPath = String(pathOverride || _st.selectedChapter || _st.selectedSubject || _st.selectedExam || '').trim();
        if (!targetPath) {
            if (typeof showNotification === 'function') showNotification('⚠️ Select an exam or chapter first.');
            return;
        }

        const btn = document.getElementById('chStartCreateBtn');
        if (btn) { btn.disabled = true; btn.innerText = '⚔️ Locking 10 MCQs...'; }

        const mc = document.getElementById('dynamic-content');
        if (mc && pathOverride) {
            mc.innerHTML = `<div id="mcqsChallengeRoot"><div class="ch-card" style="text-align:center; padding:38px;"><h3>⚔️ Building Your 10-MCQ Battle Seed...</h3></div></div>`;
        }

        try {
            const questions = await _pick10QuestionsForPath(targetPath);
            if (!questions.length) {
                if (typeof showNotification === 'function') showNotification('⚠️ No MCQs found in this chapter yet. Pick another subject or exam.');
                _renderHub();
                return;
            }

            const topicTitle = customTitle || targetPath.split(' > ').map(s => s.replace(/^\d+\.\s*/, '')).slice(-2).join(' › ');
            const code = _genCode();

            _st.challenge = {
                code,
                topicPath: targetPath,
                topicTitle,
                creatorId: _getPlayerId(),
                creatorName: pName,
                questions
            };
            _st.attempts = [];
            _st.isCreatingNew = true;
            _beginBattlePlay();
        } catch (err) {
            if (typeof showNotification === 'function') showNotification('❌ Could not start battle: ' + err.message);
            _renderHub();
        }
    }

    // ==========================================
    // 2. LOAD EXISTING BATTLE (/challenge/XYZ123)
    // ==========================================
    async function loadExistingChallenge(rawCode) {
        _injectCss();
        _stopTimer();
        const code = String(rawCode || '').trim().toUpperCase();
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;

        if (!/^[A-Z2-9]{6}$/.test(code)) {
            mc.innerHTML = `<div id="mcqsChallengeRoot"><div class="ch-card" style="text-align:center; padding:34px;"><h2>⚠️ Invalid Battle Code</h2><p style="color:var(--text-secondary);">Battle codes are 6 characters (e.g. K7M9P2).</p><button type="button" class="ch-btn ch-btn-battle" onclick="window.McqsChallengeHub.mountRoute('')">⚔️ Go to Battle Hub</button></div></div>`;
            return;
        }

        mc.innerHTML = `<div id="mcqsChallengeRoot"><div class="ch-card" style="text-align:center; padding:38px;"><h3>⚔️ Loading Battle #${_esc(code)}...</h3></div></div>`;

        try {
            const [chSnap, attSnap] = await Promise.all([
                db.collection('challenges').doc(code).get(),
                db.collection('challenges').doc(code).collection('attempts').get()
            ]);

            if (!chSnap.exists || !chSnap.data()?.questions?.length) {
                mc.innerHTML = `<div id="mcqsChallengeRoot"><div class="ch-card" style="text-align:center; padding:34px;"><div style="font-size:40px; margin-bottom:8px;">🔎</div><h2>Battle #${_esc(code)} Not Found</h2><p style="color:var(--text-secondary); margin-bottom:16px;">Check the invite link or create a brand-new 10-MCQ battle!</p><button type="button" class="ch-btn ch-btn-battle" onclick="window.McqsChallengeHub.mountRoute('')">⚔️ Create New Battle</button></div></div>`;
                return;
            }

            _st.challenge = { code, ...chSnap.data() };
            const attempts = [];
            attSnap.forEach(d => attempts.push({ id: d.id, ...d.data() }));
            attempts.sort((a, b) => (b.score - a.score) || (a.timeSec - b.timeSec));
            _st.attempts = attempts;
            _st.isCreatingNew = false;

            const myPid = _getPlayerId();
            const existingMyAttempt = attempts.find(a => a.playerId === myPid);
            if (existingMyAttempt) {
                _st.myAttempt = existingMyAttempt;
                _renderResultScreen();
            } else {
                _renderAcceptLobby();
            }
        } catch (err) {
            mc.innerHTML = `<div id="mcqsChallengeRoot"><div class="ch-card" style="text-align:center; padding:32px;"><h3>Could Not Load Battle</h3><p style="color:var(--status-danger);">${_esc(err.message)}</p><button type="button" class="ch-btn" onclick="window.McqsChallengeHub.mountRoute('')">❮ Battle Hub</button></div></div>`;
        }
    }

    function _renderAcceptLobby() {
        _st.phase = 'lobby';
        const mc = document.getElementById('dynamic-content');
        const ch = _st.challenge;
        if (!mc || !ch) return;

        const creatorAtt = _st.attempts.find(a => a.isCreator) || _st.attempts[0] || null;
        const maxMarks = (ch.questions?.length || 10) * 4;
        const defaultName = _st.playerName || _getDefaultPlayerName();

        mc.innerHTML = `
            <div id="mcqsChallengeRoot" class="page-transition">
                <div class="ch-card" style="max-width:560px; margin:16px auto; text-align:center; border:1.5px solid rgba(249,115,22,0.55); padding:26px 20px;">
                    <div style="font-size:46px; margin-bottom:6px;">⚔️</div>
                    <div style="display:inline-block; background:rgba(249,115,22,0.16); color:#fb923c; border:1px solid rgba(249,115,22,0.45); padding:3px 11px; border-radius:999px; font-size:11px; font-weight:900; margin-bottom:10px;">BATTLE INVITE • #${_esc(ch.code)}</div>
                    <h1 style="margin:0 0 6px 0; font-size:22px; font-weight:900;">${_esc(ch.creatorName)} Challenged You!</h1>
                    <p style="margin:0 0 16px 0; font-size:13.5px; color:var(--text-secondary); line-height:1.5;">
                        Solve the <b>exact same ${ch.questions.length} MCQs</b> from <b style="color:var(--text-primary);">${_esc(ch.topicTitle)}</b> to see who takes the crown!
                    </p>

                    ${creatorAtt ? `
                        <div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:12px; padding:12px; margin-bottom:16px; display:grid; grid-template-columns:repeat(3, 1fr); gap:8px;">
                            <div><div style="font-size:10px; color:var(--text-secondary); font-weight:800;">TARGET SCORE</div><div style="font-size:19px; font-weight:900; color:var(--accent-primary);">${creatorAtt.score}/${maxMarks}</div></div>
                            <div><div style="font-size:10px; color:var(--text-secondary); font-weight:800;">ACCURACY</div><div style="font-size:19px; font-weight:900; color:var(--status-success);">${creatorAtt.accuracy}%</div></div>
                            <div><div style="font-size:10px; color:var(--text-secondary); font-weight:800;">SPEED</div><div style="font-size:19px; font-weight:900; color:var(--status-info);">${_fmtSec(creatorAtt.timeSec)}</div></div>
                        </div>
                    ` : ''}

                    <div style="text-align:left; margin-bottom:14px;">
                        <label style="display:block; font-size:11px; font-weight:800; color:var(--text-secondary); margin-bottom:5px;">ENTER YOUR NAME TO COMPETE</label>
                        <input type="text" id="chAcceptorNameInp" value="${_esc(defaultName)}" placeholder="Your Name (e.g. Rohan)" maxlength="36" onkeydown="if(event.key==='Enter') window.McqsChallengeHub.acceptAndPlay();" style="width:100%; padding:11px 13px; border-radius:10px; border:1.5px solid var(--border-strong); background:var(--bg-elevated); color:var(--text-primary); font-size:14px; margin:0; box-sizing:border-box;">
                    </div>

                    <button type="button" class="ch-btn ch-btn-battle" style="width:100%; padding:13px; font-size:15px;" onclick="window.McqsChallengeHub.acceptAndPlay()">🔥 Accept Challenge &amp; Start (${ch.questions.length} MCQs) &rarr;</button>
                    <button type="button" class="ch-btn" style="width:100%; margin-top:8px;" onclick="goHome()">❮ Back to MCQsPrep Home</button>
                </div>
            </div>
        `;
        _syncChrome();
    }

    // ==========================================
    // 3. LIVE 10-MCQ BATTLE ARENA
    // ==========================================
    function _beginBattlePlay() {
        _st.phase = 'play';
        _st.qIdx = 0;
        _st.answers = {};
        _st.startedAtMs = Date.now();
        _st.elapsedSec = 0;
        _stopTimer();
        _st.timer = setInterval(() => {
            _st.elapsedSec = Math.floor((Date.now() - _st.startedAtMs) / 1000);
            const tEl = document.getElementById('chLiveClock');
            if (tEl) tEl.textContent = `⏱ ${_fmtSec(_st.elapsedSec)}`;
        }, 1000);
        _renderPlayFrame();
    }

    function _renderPlayFrame() {
        const mc = document.getElementById('dynamic-content');
        const ch = _st.challenge;
        if (!mc || !ch) return;
        const q = ch.questions[_st.qIdx];
        const total = ch.questions.length;
        const uAns = _st.answers[q.id];
        const isNum = q.questionType === 'numerical';
        const answeredCount = Object.keys(_st.answers).filter(k => String(_st.answers[k] ?? '').trim() !== '').length;

        const ansHtml = isNum ? `
            <div style="background:var(--bg-elevated); border:1.5px solid var(--border-strong); border-radius:12px; padding:14px; margin-bottom:14px;">
                <label style="display:block; font-size:11.5px; font-weight:800; color:var(--accent-primary); margin-bottom:7px;">🔢 ENTER NUMERICAL ANSWER</label>
                <input type="text" inputmode="decimal" value="${_esc(uAns ?? '')}" placeholder="Type numeric value..." oninput="window.McqsChallengeHub._setAnswer(this.value)" style="width:100%; padding:10px 12px; border-radius:10px; border:1px solid var(--border-strong); background:var(--bg-card); color:var(--text-primary); font-size:16px; font-weight:800; margin:0; box-sizing:border-box;">
            </div>
        ` : ['A', 'B', 'C', 'D'].map(opt => {
            const txt = q.options?.[opt];
            if (!txt) return '';
            const sel = uAns === opt;
            return `
                <div class="quiz-option ${sel ? 'selected' : ''}" onclick="window.McqsChallengeHub._setAnswer('${opt}', true)">
                    <span style="min-width:28px; height:28px; border-radius:50%; background:var(--bg-inset); display:inline-flex; align-items:center; justify-content:center; font-weight:800; font-size:12.5px; margin-right:12px; flex-shrink:0;">${opt}</span>
                    <span style="flex:1;">${_san(txt)}</span>
                </div>
            `;
        }).join('');

        const dotsHtml = ch.questions.map((item, i) => {
            const done = String(_st.answers[item.id] ?? '').trim() !== '';
            const curr = i === _st.qIdx;
            const bg = curr ? 'var(--accent-primary)' : (done ? 'rgba(16,185,129,0.22)' : 'var(--bg-elevated)');
            const col = curr ? 'var(--accent-on-primary)' : (done ? '#10b981' : 'var(--text-secondary)');
            return `<button type="button" onclick="window.McqsChallengeHub._jump(${i})" style="min-width:30px; height:30px; border-radius:8px; border:1px solid ${curr ? 'var(--accent-primary)' : 'var(--border-strong)'}; background:${bg}; color:${col}; font-weight:900; font-size:12px; cursor:pointer; font-family:inherit;">${i + 1}</button>`;
        }).join('');

        mc.innerHTML = `
            <div id="mcqsChallengeRoot">
                <div class="ch-card" style="max-width:820px; margin:0 auto;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding-bottom:10px; margin-bottom:10px; border-bottom:1px solid var(--border-subtle);">
                        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                            <span style="background:linear-gradient(135deg,#ef4444,#f97316); color:#fff; padding:3px 10px; border-radius:999px; font-size:11px; font-weight:900;">⚔️ 1v1 BATTLE</span>
                            <span style="font-weight:900; font-size:14.5px;">Q${_st.qIdx + 1} / ${total}</span>
                            <span style="font-size:12px; color:var(--text-secondary);">${_esc(ch.topicTitle)}</span>
                        </div>
                        <span id="chLiveClock" style="background:var(--bg-elevated); border:1px solid var(--accent-border); color:var(--accent-primary); padding:4px 10px; border-radius:999px; font-size:12px; font-weight:900;">⏱ ${_fmtSec(_st.elapsedSec)}</span>
                    </div>

                    <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:12px;">${dotsHtml}</div>

                    ${typeof window.renderMcqsTrustBadgesHtml === 'function' ? window.renderMcqsTrustBadgesHtml(q) : ''}
                    <div class="quiz-question-text">${_san(q.question)}</div>
                    ${q.imageUrl ? `<img src="${_esc(q.imageUrl)}" class="quiz-image" onclick="if(typeof openStudentDiagramLightbox==='function') openStudentDiagramLightbox(this.src, 'Question Diagram')">` : ''}

                    <div>${ansHtml}</div>

                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-top:16px; padding-top:12px; border-top:1px solid var(--border-subtle);">
                        <button type="button" class="ch-btn" onclick="window.McqsChallengeHub._jump(${_st.qIdx - 1})" ${_st.qIdx === 0 ? 'disabled' : ''}>❮ Prev</button>
                        <button type="button" class="ch-btn ch-btn-wa" style="flex:1; min-width:150px;" onclick="window.McqsChallengeHub.submitBattle()">🏁 Submit Battle (${answeredCount}/${total})</button>
                        ${_st.qIdx < total - 1
                            ? `<button type="button" class="ch-btn ch-btn-gold" onclick="window.McqsChallengeHub._jump(${_st.qIdx + 1})">Next ❯</button>`
                            : `<button type="button" class="ch-btn ch-btn-battle" onclick="window.McqsChallengeHub.submitBattle()">Finish ✓</button>`}
                    </div>
                </div>
            </div>
        `;
        _renderMathAll(document.getElementById('mcqsChallengeRoot'));
        _syncChrome();
    }

    async function submitBattle() {
        const ch = _st.challenge;
        if (!ch) return;
        const answeredCount = Object.keys(_st.answers).filter(k => String(_st.answers[k] ?? '').trim() !== '').length;
        if (answeredCount < ch.questions.length && !confirm(`Submit your 1v1 Battle (${answeredCount}/${ch.questions.length} answered)?`)) {
            return;
        }

        _stopTimer();
        const totalTimeSec = Math.max(1, Math.round((Date.now() - _st.startedAtMs) / 1000));
        let correct = 0, wrong = 0, skipped = 0;
        const perQ = []; // 'C' | 'W' | 'S'

        ch.questions.forEach(q => {
            const ans = _st.answers[q.id];
            const has = ans !== undefined && ans !== null && String(ans).trim() !== '';
            if (!has) {
                skipped++;
                perQ.push('S');
            } else {
                const ok = typeof window.evaluateMcqsQuestionAnswer === 'function'
                    ? window.evaluateMcqsQuestionAnswer(q, ans)
                    : (Array.isArray(q.correctAnswers) && q.correctAnswers.includes(ans));
                if (ok) { correct++; perQ.push('C'); }
                else { wrong++; perQ.push('W'); }
            }
        });

        const attempted = correct + wrong;
        const score = (correct * 4) - wrong;
        const maxMarks = ch.questions.length * 4;
        const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;

        const myPid = _getPlayerId();
        const myName = _st.playerName || _getDefaultPlayerName() || 'Student';

        const mc = document.getElementById('dynamic-content');
        if (mc) mc.innerHTML = `<div id="mcqsChallengeRoot"><div class="ch-card" style="text-align:center; padding:36px;"><h3>⚔️ Locking Battle Score...</h3></div></div>`;

        const myAttempt = {
            playerId: myPid,
            playerName: myName,
            isCreator: Boolean(_st.isCreatingNew),
            score,
            maxMarks,
            correct,
            wrong,
            skipped,
            accuracy,
            timeSec: totalTimeSec,
            perQ,
            completedAtMs: Date.now()
        };

        try {
            if (_st.isCreatingNew) {
                await db.collection('challenges').doc(ch.code).set({
                    code: ch.code,
                    topicPath: ch.topicPath,
                    topicTitle: ch.topicTitle,
                    creatorId: ch.creatorId,
                    creatorName: myName,
                    questions: ch.questions,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });
            }
            const attId = `${myPid.slice(0, 20)}_${Date.now().toString(36)}`;
            await db.collection('challenges').doc(ch.code).collection('attempts').doc(attId).set({
                ...myAttempt,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });

            // Refresh all attempts so Head-to-Head card is up to date
            const attSnap = await db.collection('challenges').doc(ch.code).collection('attempts').get();
            const allAtt = [];
            attSnap.forEach(d => allAtt.push({ id: d.id, ...d.data() }));
            allAtt.sort((a, b) => (b.score - a.score) || (a.timeSec - b.timeSec));
            _st.attempts = allAtt;
            _st.myAttempt = myAttempt;
            _st.isCreatingNew = false;

            _recordMyBattle({ code: ch.code, topicTitle: ch.topicTitle, myScore: `${score}/${maxMarks}`, myAccuracy: accuracy });

            // Update URL cleanly to /challenge/CODE
            if (window.McqsRouter) {
                try { history.replaceState(null, '', '/challenge/' + ch.code); } catch (e) {}
            }
            if (window.McqsStudyPlanner) {
                window.McqsStudyPlanner.logTestSession({ correct, wrong, focusSec: totalTimeSec });
            }

            _renderResultScreen();
        } catch (err) {
            if (typeof showNotification === 'function') showNotification('❌ Failed to save battle: ' + err.message);
            _st.myAttempt = myAttempt;
            _st.attempts = [myAttempt];
            _renderResultScreen();
        }
    }

    // ==========================================
    // 4. HEAD-TO-HEAD WINNER CARD & SHARE SCREEN
    // ==========================================
    function _renderResultScreen() {
        _st.phase = 'result';
        const mc = document.getElementById('dynamic-content');
        const ch = _st.challenge;
        if (!mc || !ch) return;

        const shareUrl = _getBattleShareUrl(ch.code);
        const creatorAtt = _st.attempts.find(a => a.isCreator) || _st.attempts[0] || _st.myAttempt;
        const myPid = _getPlayerId();
        const opponentAtt = _st.attempts.find(a => a.playerId !== creatorAtt?.playerId) || null;
        const maxMarks = (ch.questions?.length || 10) * 4;

        let p1 = creatorAtt;
        let p2 = opponentAtt;
        if (_st.myAttempt && p1 && _st.myAttempt.playerId !== p1.playerId) {
            p2 = _st.myAttempt;
        }

        let bannerHtml = '';
        let winnerName = '';
        let isTie = false;

        if (p1 && p2) {
            const p1Wins = (p1.score > p2.score) || (p1.score === p2.score && p1.timeSec < p2.timeSec);
            const p2Wins = (p2.score > p1.score) || (p2.score === p1.score && p2.timeSec < p1.timeSec);
            isTie = !p1Wins && !p2Wins;
            winnerName = isTie ? 'Draw' : (p1Wins ? p1.playerName : p2.playerName);

            bannerHtml = `
                <div style="text-align:center; margin-bottom:12px;">
                    <div style="font-size:40px; margin-bottom:4px;">${isTie ? '🤝' : '🏆'}</div>
                    <h1 style="margin:0; font-size:23px; font-weight:900;">${isTie ? "It's an Exact Tie!" : `${_esc(winnerName)} Wins the Battle!`}</h1>
                    <div style="font-size:12.5px; color:var(--text-secondary); margin-top:3px;">${_esc(ch.topicTitle)} • Battle #${_esc(ch.code)}</div>
                </div>

                <div class="ch-h2h-grid">
                    <div class="ch-player-box ${p1Wins ? 'is-winner' : ''}">
                        <div style="font-size:11px; font-weight:900; color:${p1Wins ? 'var(--status-success)' : 'var(--text-secondary)'};">${p1Wins ? '👑 WINNER' : 'CHALLENGER'}</div>
                        <div style="font-size:17px; font-weight:900; margin:4px 0;">${_esc(p1.playerName)}</div>
                        <div style="font-size:28px; font-weight:900; color:var(--accent-primary);">${p1.score}<span style="font-size:13px; color:var(--text-secondary);">/${maxMarks}</span></div>
                        <div style="font-size:12px; color:var(--text-secondary); margin-top:6px;">🎯 ${p1.accuracy}% Acc • ⏱ ${_fmtSec(p1.timeSec)}</div>
                        <div style="font-size:11.5px; margin-top:4px;"><span style="color:var(--status-success);">✔${p1.correct}</span> · <span style="color:var(--status-danger);">✖${p1.wrong}</span> · ⏭${p1.skipped}</div>
                    </div>

                    <div class="ch-vs-badge">VS</div>

                    <div class="ch-player-box ${p2Wins ? 'is-winner' : ''}">
                        <div style="font-size:11px; font-weight:900; color:${p2Wins ? 'var(--status-success)' : 'var(--text-secondary)'};">${p2Wins ? '👑 WINNER' : 'CHALLENGED'}</div>
                        <div style="font-size:17px; font-weight:900; margin:4px 0;">${_esc(p2.playerName)}</div>
                        <div style="font-size:28px; font-weight:900; color:var(--accent-primary);">${p2.score}<span style="font-size:13px; color:var(--text-secondary);">/${maxMarks}</span></div>
                        <div style="font-size:12px; color:var(--text-secondary); margin-top:6px;">🎯 ${p2.accuracy}% Acc • ⏱ ${_fmtSec(p2.timeSec)}</div>
                        <div style="font-size:11.5px; margin-top:4px;"><span style="color:var(--status-success);">✔${p2.correct}</span> · <span style="color:var(--status-danger);">✖${p2.wrong}</span> · ⏭${p2.skipped}</div>
                    </div>
                </div>
            `;
        } else if (p1) {
            bannerHtml = `
                <div style="text-align:center; margin-bottom:14px;">
                    <div style="font-size:44px; margin-bottom:4px;">⚔️</div>
                    <h1 style="margin:0; font-size:22px; font-weight:900;">Battle Ready! Now Challenge Your Friend</h1>
                    <div style="font-size:12.5px; color:var(--text-secondary); margin-top:4px;">${_esc(ch.topicTitle)} • Code: <b style="color:var(--accent-primary);">#${_esc(ch.code)}</b></div>
                </div>

                <div style="background:var(--bg-elevated); border:1.5px solid var(--accent-border); border-radius:14px; padding:16px; text-align:center; max-width:420px; margin:0 auto 16px auto;">
                    <div style="font-size:11px; font-weight:900; color:var(--accent-primary);">YOUR BENCHMARK TO BEAT</div>
                    <div style="font-size:32px; font-weight:900; margin:4px 0;">${p1.score} <span style="font-size:14px; color:var(--text-secondary);">/ ${maxMarks}</span></div>
                    <div style="font-size:12.5px; color:var(--text-secondary);">🎯 ${p1.accuracy}% Accuracy • ⏱ ${_fmtSec(p1.timeSec)} • ✔${p1.correct} ✖${p1.wrong}</div>
                </div>
            `;
        }

        // Question-by-Question Head-to-Head Grid
        const perQHtml = (p1 && p2 && Array.isArray(p1.perQ) && Array.isArray(p2.perQ)) ? `
            <div class="ch-card">
                <h3 style="margin:0 0 8px 0; font-size:15px; font-weight:900;">🔎 Question-by-Question Comparison</h3>
                <div class="ch-q-grid">
                    ${ch.questions.map((_, i) => {
                        const icon = (v) => v === 'C' ? '✅' : (v === 'W' ? '❌' : '⏭');
                        return `<div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:9px; padding:7px 4px; text-align:center; font-size:11px;">
                            <div style="font-weight:900; color:var(--text-secondary); margin-bottom:3px;">Q${i + 1}</div>
                            <div>${icon(p1.perQ[i])} vs ${icon(p2.perQ[i])}</div>
                        </div>`;
                    }).join('')}
                </div>
            </div>
        ` : '';

        // Group Battle Standings (if >2 friends played the same WhatsApp group link!)
        const standingsHtml = _st.attempts.length > 2 ? `
            <div class="ch-card">
                <h3 style="margin:0 0 10px 0; font-size:15px; font-weight:900;">🏆 All Players in Battle #${_esc(ch.code)} (${_st.attempts.length})</h3>
                ${_st.attempts.map((a, i) => `
                    <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 11px; border-radius:9px; background:${a.playerId === myPid ? 'var(--accent-soft)' : 'var(--bg-elevated)'}; border:1px solid var(--border-subtle); margin-bottom:6px; font-size:13px;">
                        <span><b>#${i + 1} ${_esc(a.playerName)}</b> ${a.playerId === myPid ? '<small style="color:var(--accent-primary);">(You)</small>' : ''}</span>
                        <span><b style="color:var(--status-success);">${a.score}/${maxMarks}</b> • ${a.accuracy}% • ${_fmtSec(a.timeSec)}</span>
                    </div>
                `).join('')}
            </div>
        ` : '';

        mc.innerHTML = `
            <div id="mcqsChallengeRoot" class="page-transition">
                <section class="ch-card">
                    ${bannerHtml}

                    <div style="background:var(--bg-elevated); border:1px dashed var(--accent-border); border-radius:12px; padding:11px 13px; margin:14px 0; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                        <div style="min-width:0; flex:1;">
                            <div style="font-size:10.5px; font-weight:900; color:var(--text-secondary); text-transform:uppercase;">SHAREABLE BATTLE LINK</div>
                            <div style="font-size:13px; font-weight:800; color:var(--accent-primary); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${_esc(shareUrl)}</div>
                        </div>
                        <button type="button" class="ch-btn" style="padding:7px 12px; font-size:12px;" onclick="window.McqsChallengeHub.copyLink()">📋 Copy Link</button>
                    </div>

                    <div style="display:flex; gap:9px; flex-wrap:wrap; justify-content:center;">
                        <button type="button" class="ch-btn ch-btn-wa" style="flex:1.4; min-width:170px;" onclick="window.McqsChallengeHub.shareWhatsApp()">📲 Invite on WhatsApp</button>
                        <button type="button" class="ch-btn ch-btn-gold" style="flex:1.2; min-width:160px;" onclick="window.McqsChallengeHub.sharePngCard()">📸 Share Result PNG</button>
                        <button type="button" class="ch-btn ch-btn-battle" style="flex:1; min-width:150px;" onclick="window.McqsChallengeHub.startNewChallenge('${ch.topicPath.replace(/'/g, "\\'")}', '${ch.topicTitle.replace(/'/g, "\\'")}')">⚔️ Rematch / New 10 Qs</button>
                        <button type="button" class="ch-btn" onclick="window.McqsChallengeHub.loadExistingChallenge('${ch.code}')">🔄 Refresh</button>
                    </div>
                </section>

                ${perQHtml}
                ${standingsHtml}

                <div style="text-align:center;">
                    <button type="button" class="ch-btn" onclick="window.McqsChallengeHub.mountRoute('')">❮ All Battles &amp; Create New</button>
                </div>
            </div>
        `;
        _syncChrome();
    }

    function _shareWhatsApp() {
        const ch = _st.challenge;
        if (!ch) return;
        const url = _getBattleShareUrl(ch.code);
        const my = _st.myAttempt || _st.attempts[0];
        const txt = my
            ? `⚔️ I scored ${my.score}/${my.maxMarks} (${my.accuracy}% accuracy in ${_fmtSec(my.timeSec)}) on "${ch.topicTitle}" on MCQsPrep!\n\nThink you can beat me on the exact same 10 MCQs? Accept my 1v1 Battle here:\n${url}`
            : `⚔️ Accept my 10-MCQ 1v1 Battle on "${ch.topicTitle}" on MCQsPrep:\n${url}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank', 'noopener,noreferrer');
    }

    async function _copyLink() {
        const ch = _st.challenge;
        if (!ch) return;
        const url = _getBattleShareUrl(ch.code);
        try {
            await navigator.clipboard.writeText(url);
            if (typeof showNotification === 'function') showNotification('📋 Battle link copied! Paste it in WhatsApp or Telegram.');
        } catch (e) {
            prompt('Copy this Battle Link:', url);
        }
    }

    function _sharePngCard() {
        const ch = _st.challenge;
        if (!ch || !window.McqsShareCards) return;
        const creatorAtt = _st.attempts.find(a => a.isCreator) || _st.attempts[0] || _st.myAttempt;
        const oppAtt = _st.attempts.find(a => a.playerId !== creatorAtt?.playerId) || null;
        if (creatorAtt && oppAtt) {
            const p1Wins = (creatorAtt.score > oppAtt.score) || (creatorAtt.score === oppAtt.score && creatorAtt.timeSec < oppAtt.timeSec);
            const p2Wins = (oppAtt.score > creatorAtt.score) || (oppAtt.score === creatorAtt.score && oppAtt.timeSec < creatorAtt.timeSec);
            window.McqsShareCards.shareBattleCard({
                topic: ch.topicTitle,
                code: ch.code,
                isTie: !p1Wins && !p2Wins,
                winnerName: p1Wins ? creatorAtt.playerName : oppAtt.playerName,
                p1: creatorAtt,
                p2: oppAtt
            });
        } else if (creatorAtt) {
            window.McqsShareCards.shareQuizScorecard({
                title: `⚔️ 1v1 Challenge: ${ch.topicTitle}`,
                score: creatorAtt.score,
                maxMarks: creatorAtt.maxMarks,
                accuracy: creatorAtt.accuracy,
                correct: creatorAtt.correct,
                wrong: creatorAtt.wrong,
                skipped: creatorAtt.skipped,
                timeStr: _fmtSec(creatorAtt.timeSec),
                badgeText: `BEAT CODE #${ch.code}`,
                playerName: creatorAtt.playerName
            });
        }
    }

    window.McqsChallengeHub = {
        __version: '8.1.0',
        mountRoute: (code = '', prefillPath = '') => {
            if (code) {
                loadExistingChallenge(code);
            } else if (prefillPath) {
                startNewChallenge(prefillPath);
            } else {
                _renderHub();
            }
        },
        openCode: (code) => {
            if (window.McqsRouter) window.McqsRouter.navigate('/challenge/' + code);
            else loadExistingChallenge(code);
        },
        joinFromInput: () => {
            const val = String(document.getElementById('chJoinCodeInp')?.value || '').trim().toUpperCase();
            if (!val) return;
            window.McqsChallengeHub.openCode(val);
        },
        startNewChallenge,
        loadExistingChallenge,
        acceptAndPlay: () => {
            const inp = document.getElementById('chAcceptorNameInp');
            const name = (inp ? inp.value.trim() : '') || _st.playerName || _getDefaultPlayerName() || 'Friend';
            _savePlayerName(name);
            _beginBattlePlay();
        },
        submitBattle,
        shareWhatsApp: _shareWhatsApp,
        copyLink: _copyLink,
        sharePngCard: _sharePngCard,
        _setPlayerName: _savePlayerName,
        _setExam: (ex) => { _st.selectedExam = ex; _st.selectedSubject = ''; _st.selectedChapter = ''; _renderHub(); },
        _setSubject: (s) => { _st.selectedSubject = s; _st.selectedChapter = ''; _renderHub(); },
        _setChapter: (c) => { _st.selectedChapter = c; },
        _setAnswer: (val, autoRender = false) => {
            const q = _st.challenge?.questions?.[_st.qIdx];
            if (!q) return;
            const cleaned = String(val ?? '').trim();
            if (!cleaned) delete _st.answers[q.id];
            else _st.answers[q.id] = cleaned;
            if (autoRender) _renderPlayFrame();
        },
        _jump: (idx) => {
            if (!_st.challenge || idx < 0 || idx >= _st.challenge.questions.length) return;
            _st.qIdx = idx;
            _renderPlayFrame();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    };
})();