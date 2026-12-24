// ==========================================
// 16. SCHEDULED ALL-INDIA LIVE CBT MOCK TESTS (AITS) (/live & /live/:eventId)
//     Phase 8 — Milestone 8.2 (Lazy-loaded on demand — 0 KB on homepage/quizzes)
// ==========================================
(function initMcqsLiveAitsV1() {
    if (window.McqsLiveAits && window.McqsLiveAits.__version === '8.2.0') return;

    const MATH_DELIMS = [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\(', right: '\\)', display: false },
        { left: '\\[', right: '\\]', display: true }
    ];

    const _st = {
        phase: 'hub',          // 'hub' | 'detail' | 'exam' | 'embargo' | 'results' | 'review'
        events: [],
        activeEvent: null,
        regCount: 0,
        isRegistered: false,
        mySubmission: null,
        allSubmissions: [],
        isArchivePractice: false,
        // Live Exam Workspace State
        sections: [],
        activeSecIdx: 0,
        qIdx: 0,
        responses: {},
        statuses: {},
        timeSpent: {},
        qEnteredAt: 0,
        remainingSec: 0,
        totalDurSec: 0,
        timer: null,
        clockTimer: null,
        drawerOpen: false,
        reviewFilter: 'all'
    };

    function _esc(s) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(s);
        return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _san(html) {
        if (typeof window.sanitizeHtml === 'function') return window.sanitizeHtml(html);
        return String(html ?? '');
    }

    function _user() {
        return (typeof auth !== 'undefined' && auth.currentUser) || (typeof currentUser !== 'undefined' && currentUser) || window.currentUser || null;
    }

    function _uid() {
        const u = _user();
        return u ? u.uid : null;
    }

    function _saveKey(eventId) {
        return `mcqsprep_aits_live_sess_v1_${_uid() || 'guest'}_${eventId}`;
    }

    function _stopTimers() {
        if (_st.timer) { clearInterval(_st.timer); _st.timer = null; }
        if (_st.clockTimer) { clearInterval(_st.clockTimer); _st.clockTimer = null; }
    }

    function _fmtClock(sec) {
        const s = Math.max(0, Math.floor(sec));
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        const r = s % 60;
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    }

    function _fmtCountdown(ms) {
        const total = Math.max(0, Math.floor(ms / 1000));
        const d = Math.floor(total / 86400);
        const h = Math.floor((total % 86400) / 3600);
        const m = Math.floor((total % 3600) / 60);
        const s = total % 60;
        return d > 0 ? `${d}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`
            : `${String(h).padStart(2, '0')}h : ${String(m).padStart(2, '0')}m : ${String(s).padStart(2, '0')}s`;
    }

    function _fmtDateTimeIST(ms) {
        try {
            return new Date(ms).toLocaleString('en-IN', {
                weekday: 'short', day: 'numeric', month: 'short',
                hour: 'numeric', minute: '2-digit', hour12: true
            });
        } catch (e) {
            return new Date(ms).toLocaleString();
        }
    }

    function _getEventPhase(ev, nowMs = Date.now()) {
        if (!ev) return 'ended';
        if (ev.status === 'cancelled') return 'cancelled';
        if (nowMs < Number(ev.startTimeMs || 0)) return 'upcoming';
        if (nowMs < Number(ev.endTimeMs || 0)) return 'live';
        return 'ended';
    }

    function _renderMath(root) {
        if (!root || typeof renderMathInElement !== 'function') return;
        try { renderMathInElement(root, { delimiters: MATH_DELIMS, throwOnError: false }); } catch (e) {}
    }

    function _syncChrome() {
        if (typeof window.__mcqsSyncQuizAndAntiCheatState === 'function') window.__mcqsSyncQuizAndAntiCheatState();
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
    }

    function _injectCss() {
        if (document.getElementById('mcqs-live-aits-css')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-live-aits-css';
        st.textContent = `
            #mcqsAitsRoot {
                width: 100%; max-width: 1220px; margin: 0 auto; box-sizing: border-box;
                color: var(--text-primary); padding-bottom: 64px;
            }
            .aits-hero {
                background: var(--bg-card); border: 1.5px solid var(--accent-border);
                border-radius: 18px; padding: 20px 22px; margin-bottom: 14px; box-shadow: var(--shadow-card);
            }
            :root[data-theme="dark"] .aits-hero {
                background: linear-gradient(145deg, rgba(239,68,68,0.14) 0%, #0b1120 48%, rgba(253,184,19,0.12) 100%);
            }
            :root[data-theme="light"] .aits-hero {
                background: linear-gradient(145deg, #fef2f2 0%, #ffffff 55%, #fffbeb 100%);
                border-color: #fca5a5;
            }
            .aits-card {
                background: var(--bg-card); border: 1px solid var(--border-subtle);
                border-radius: 16px; padding: 18px; margin-bottom: 14px; box-shadow: var(--shadow-card);
            }
            .aits-events-grid {
                display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 14px;
            }
            .aits-event-tile {
                background: var(--bg-card); border: 1.5px solid var(--border-strong);
                border-radius: 16px; padding: 17px; display: flex; flex-direction: column;
                justify-content: space-between; gap: 12px; box-shadow: var(--shadow-card);
            }
            .aits-event-tile.is-live {
                border-color: rgba(239,68,68,0.65);
                box-shadow: 0 10px 30px rgba(239,68,68,0.18);
            }
            .aits-badge-live {
                display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px;
                border-radius: 999px; font-size: 10.5px; font-weight: 900;
                background: rgba(239,68,68,0.18); color: #ef4444; border: 1px solid rgba(239,68,68,0.5);
            }
            .aits-dot {
                width: 8px; height: 8px; border-radius: 50%; background: #ef4444;
                animation: aitsPulse 1.1s infinite alternate;
            }
            @keyframes aitsPulse { 0% { opacity: 0.35; transform: scale(0.85); } 100% { opacity: 1; transform: scale(1.2); } }
            .aits-btn {
                border-radius: 10px; padding: 10px 15px; font-size: 13px; font-weight: 900;
                border: 1px solid var(--border-strong); background: var(--bg-elevated);
                color: var(--text-primary); cursor: pointer; font-family: inherit;
                display: inline-flex; align-items: center; justify-content: center; gap: 6px; transition: 0.14s ease;
            }
            .aits-btn:disabled { opacity: 0.45; cursor: not-allowed; }
            .aits-btn-red { background: linear-gradient(135deg, #ef4444, #dc2626); color: #fff; border: none; box-shadow: 0 5px 18px rgba(239,68,68,0.34); }
            .aits-btn-green { background: linear-gradient(135deg, #10b981, #059669); color: #fff; border: none; box-shadow: 0 5px 16px rgba(16,185,129,0.3); }
            .aits-btn-gold { background: linear-gradient(135deg, #fdb813, #f59e0b); color: #000; border: none; box-shadow: 0 5px 16px rgba(253,184,19,0.28); }
            .aits-meta-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(125px, 1fr)); gap: 8px; margin: 12px 0; }
            .aits-meta-box { background: var(--bg-elevated); border: 1px solid var(--border-subtle); border-radius: 11px; padding: 10px 8px; text-align: center; }
            .aits-exam-layout { display: grid; grid-template-columns: minmax(0, 1fr) 290px; gap: 14px; align-items: start; }
            .aits-pal-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 7px; max-height: 310px; overflow-y: auto; padding: 4px 2px; margin-bottom: 12px; }
            .aits-chip {
                height: 34px; border-radius: 7px; border: 1.5px solid transparent; font-size: 12px; font-weight: 900;
                cursor: pointer; font-family: inherit; position: relative;
            }
            .aits-chip.st-not-visited { background: var(--bg-elevated); color: var(--text-secondary); border-color: var(--border-strong); }
            .aits-chip.st-not-answered { background: #dc2626; color: #fff; border-radius: 5px 5px 14px 14px; }
            .aits-chip.st-answered { background: #059669; color: #fff; border-radius: 14px 14px 5px 5px; }
            .aits-chip.st-marked, .aits-chip.st-answered-marked { background: #7c3aed; color: #fff; border-radius: 50%; }
            .aits-chip.st-answered-marked::after {
                content: ''; position: absolute; right: -1px; bottom: -1px; width: 10px; height: 10px;
                border-radius: 50%; background: #10b981; border: 2px solid var(--bg-card);
            }
            .aits-chip.is-curr { outline: 2.5px solid var(--accent-primary); outline-offset: 2px; }
            .aits-table-wrap { overflow-x: auto; border: 1px solid var(--border-subtle); border-radius: 12px; }
            .aits-table { width: 100%; border-collapse: collapse; font-size: 12.5px; text-align: center; }
            .aits-table th { background: var(--bg-elevated); color: var(--text-secondary); font-weight: 800; padding: 10px 8px; border-bottom: 1px solid var(--border-subtle); white-space: nowrap; }
            .aits-table td { padding: 10px 8px; border-bottom: 1px solid var(--border-subtle); font-weight: 700; }
            .aits-table tr:last-child td { border-bottom: none; }
            .aits-mob-pal-btn { display: none; }
            .aits-drawer { display: none; position: fixed; inset: 0; background: rgba(5,8,17,0.75); backdrop-filter: blur(5px); z-index: 99990; justify-content: flex-end; }
            .aits-drawer.open { display: flex; }
            @media (max-width: 880px) {
                #mcqsAitsRoot { padding-bottom: 94px; }
                .aits-exam-layout { grid-template-columns: 1fr; }
                .aits-desk-sidebar { display: none; }
                .aits-mob-pal-btn { display: inline-flex; }
                .aits-events-grid { grid-template-columns: 1fr; }
                .aits-hero, .aits-card { padding: 14px; }
            }
        `;
        document.head.appendChild(st);
    }

    // ==========================================
    // 1. ALL-INDIA LIVE EVENTS HUB (/live)
    // ==========================================
    async function _renderHub() {
        _injectCss();
        _stopTimers();
        _st.phase = 'hub';
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = 'Home / All-India Live Test Series (AITS)';

        mc.innerHTML = `<div id="mcqsAitsRoot"><div class="aits-card" style="text-align:center; padding:38px;"><h3>🔴 Loading All-India Live Tests...</h3></div></div>`;

        try {
            const snap = await db.collection('live_events').orderBy('startTimeMs', 'desc').limit(30).get();
            const list = [];
            snap.forEach(doc => {
                const d = doc.data();
                if (d && d.status !== 'cancelled') list.push({ id: doc.id, ...d });
            });
            _st.events = list;

            const now = Date.now();
            const liveEvents = list.filter(e => _getEventPhase(e, now) === 'live');
            const upcomingEvents = list.filter(e => _getEventPhase(e, now) === 'upcoming').sort((a, b) => a.startTimeMs - b.startTimeMs);
            const pastEvents = list.filter(e => _getEventPhase(e, now) === 'ended').sort((a, b) => b.startTimeMs - a.startTimeMs);

            const renderTile = (ev) => {
                const ph = _getEventPhase(ev, now);
                const escId = ev.id.replace(/'/g, "\\'");
                const badge = ph === 'live'
                    ? `<span class="aits-badge-live"><span class="aits-dot"></span> LIVE NOW</span>`
                    : (ph === 'upcoming'
                        ? `<span style="background:var(--status-warning-bg); color:var(--status-warning); border:1px solid var(--status-warning-border); padding:3px 10px; border-radius:999px; font-size:10.5px; font-weight:900;">📅 UPCOMING</span>`
                        : `<span style="background:var(--status-success-bg); color:var(--status-success); border:1px solid var(--status-success-border); padding:3px 10px; border-radius:999px; font-size:10.5px; font-weight:900;">🏆 RESULTS LIVE</span>`);

                const ctaLabel = ph === 'live'
                    ? '🔴 Enter Live Exam Now →'
                    : (ph === 'upcoming' ? '🔔 Pre-Register & View Details →' : '🏆 View All-India Ranks & Solutions →');
                const ctaCls = ph === 'live' ? 'aits-btn-red' : (ph === 'upcoming' ? 'aits-btn-gold' : 'aits-btn-green');
                const timeLine = ph === 'live'
                    ? `Closes: ${_fmtDateTimeIST(ev.endTimeMs)}`
                    : (ph === 'upcoming' ? `Starts: ${_fmtDateTimeIST(ev.startTimeMs)}` : `Held on: ${_fmtDateTimeIST(ev.startTimeMs)}`);

                return `
                    <article class="aits-event-tile ${ph === 'live' ? 'is-live' : ''}">
                        <div>
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
                                ${badge}
                                <span style="font-size:11px; font-weight:800; color:var(--accent-primary);">${_esc(ev.examLabel || ev.examKey || 'Exam')}</span>
                            </div>
                            <h3 style="margin:0 0 6px 0; font-size:17.5px; font-weight:900; line-height:1.3;">${_esc(ev.title)}</h3>
                            <div style="font-size:12px; color:var(--text-secondary); margin-bottom:10px;">🗓️ ${_esc(timeLine)}</div>
                            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:10px; padding:8px; text-align:center; font-size:11.5px;">
                                <div><b style="color:var(--accent-primary);">${ev.totalQuestions || (ev.questions?.length || 0)}</b><div style="font-size:10px; color:var(--text-secondary);">MCQs</div></div>
                                <div><b style="color:var(--status-info);">${ev.durationMin || 180}m</b><div style="font-size:10px; color:var(--text-secondary);">Duration</div></div>
                                <div><b style="color:var(--status-success);">${(ev.totalQuestions || ev.questions?.length || 0) * (ev.posMark || 4)}</b><div style="font-size:10px; color:var(--text-secondary);">Marks</div></div>
                            </div>
                        </div>
                        <button type="button" class="aits-btn ${ctaCls}" style="width:100%;" onclick="window.McqsLiveAits.openEvent('${escId}')">${ctaLabel}</button>
                    </article>
                `;
            };

            const sectionsHtml = [
                liveEvents.length ? `<h2 style="font-size:16px; font-weight:900; margin:6px 0 10px 0; color:#ef4444;">🔴 Live Right Now</h2><div class="aits-events-grid" style="margin-bottom:18px;">${liveEvents.map(renderTile).join('')}</div>` : '',
                upcomingEvents.length ? `<h2 style="font-size:16px; font-weight:900; margin:6px 0 10px 0;">📅 Upcoming Sunday Live Tests</h2><div class="aits-events-grid" style="margin-bottom:18px;">${upcomingEvents.map(renderTile).join('')}</div>` : '',
                pastEvents.length ? `<h2 style="font-size:16px; font-weight:900; margin:6px 0 10px 0;">🏆 Completed AITS — All-India Ranks &amp; Archive</h2><div class="aits-events-grid">${pastEvents.map(renderTile).join('')}</div>` : ''
            ].join('');

            mc.innerHTML = `
                <div id="mcqsAitsRoot" class="page-transition">
                    <header class="aits-hero">
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px;">
                            <div>
                                <div style="font-size:11px; font-weight:900; color:#ef4444; text-transform:uppercase; letter-spacing:0.5px;">🇮🇳 Official Synchronized Sunday Test Series</div>
                                <h1 style="margin:3px 0 4px 0; font-size:clamp(20px, 2.7vw, 27px); font-weight:900;">All-India Live CBT Mock Tests (AITS)</h1>
                                <div style="font-size:12.5px; color:var(--text-secondary);">Compete live with students nationwide in a synchronized exam window &amp; earn your Official All-India Rank + Percentile Certificate!</div>
                            </div>
                            <button type="button" class="aits-btn" onclick="goHome()">❮ Home</button>
                        </div>
                    </header>

                    ${sectionsHtml || `
                        <div class="aits-card" style="text-align:center; padding:38px 20px;">
                            <div style="font-size:44px; margin-bottom:8px;">📅</div>
                            <h3 style="margin:0 0 6px 0;">Next All-India Live Sunday Test Coming Soon!</h3>
                            <p style="color:var(--text-secondary); font-size:13px; max-width:460px; margin:0 auto 16px auto;">No live event is scheduled right now. Practice full-length papers in our NTA CBT Arena anytime!</p>
                            <button type="button" class="aits-btn aits-btn-gold" onclick="if(typeof window.openCbtArena==='function') window.openCbtArena('tests')">🖥️ Open NTA CBT Arena &rarr;</button>
                        </div>
                    `}
                </div>
            `;
            _syncChrome();
        } catch (err) {
            mc.innerHTML = `<div id="mcqsAitsRoot"><div class="aits-card" style="text-align:center; padding:32px;"><h3>Could Not Load Live Tests</h3><p style="color:var(--status-danger);">${_esc(err.message)}</p><button type="button" class="aits-btn" onclick="goHome()">🏠 Home</button></div></div>`;
        }
    }

    // ==========================================
    // 2. LOAD SINGLE EVENT DETAIL (/live/:eventId)
    // ==========================================
    async function _loadEventDetail(eventId) {
        _injectCss();
        _stopTimers();
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        mc.innerHTML = `<div id="mcqsAitsRoot"><div class="aits-card" style="text-align:center; padding:38px;"><h3>⏳ Loading Live Event Details...</h3></div></div>`;

        try {
            const evRef = db.collection('live_events').doc(eventId);
            const evSnap = await evRef.get();
            if (!evSnap.exists) {
                mc.innerHTML = `<div id="mcqsAitsRoot"><div class="aits-card" style="text-align:center; padding:34px;"><h2>Live Event Not Found</h2><button type="button" class="aits-btn aits-btn-gold" onclick="window.McqsLiveAits.mountRoute('')">❮ All Live Tests</button></div></div>`;
                return;
            }

            const ev = { id: evSnap.id, ...evSnap.data() };
            _st.activeEvent = ev;
            _st.isArchivePractice = false;

            const uid = _uid();
            const [regSnap, myRegSnap, mySubSnap] = await Promise.all([
                evRef.collection('registrations').limit(500).get().catch(() => ({ size: 0 })),
                uid ? evRef.collection('registrations').doc(uid).get().catch(() => null) : Promise.resolve(null),
                uid ? evRef.collection('submissions').doc(uid).get().catch(() => null) : Promise.resolve(null)
            ]);

            _st.regCount = regSnap ? (regSnap.size || 0) : 0;
            _st.isRegistered = Boolean(myRegSnap && myRegSnap.exists);
            _st.mySubmission = (mySubSnap && mySubSnap.exists) ? mySubSnap.data() : null;
            _st.allSubmissions = [];

            const ph = _getEventPhase(ev);
            if (ph === 'ended') {
                if (uid) {
                    const subSnap = await evRef.collection('submissions').limit(500).get().catch(() => null);
                    if (subSnap) {
                        const list = [];
                        subSnap.forEach(d => list.push({ id: d.id, ...d.data() }));
                        list.sort((a, b) => (b.score - a.score) || (b.accuracy - a.accuracy) || (a.timeSec - b.timeSec));
                        _st.allSubmissions = list;
                    }
                }
                _renderOfficialResultsScreen();
                return;
            }

            if (ph === 'live' && _st.mySubmission) {
                _renderEmbargoWaitingScreen();
                return;
            }

            // Auto-resume if student refreshed mid-live exam
            if (ph === 'live' && uid) {
                try {
                    const saved = JSON.parse(localStorage.getItem(_saveKey(ev.id)) || 'null');
                    if (saved && saved.eventId === ev.id && saved.inProgress) {
                        _startLiveExam(false, saved);
                        return;
                    }
                } catch (e) {}
            }

            _renderEventLobby();
        } catch (err) {
            mc.innerHTML = `<div id="mcqsAitsRoot"><div class="aits-card" style="text-align:center; padding:32px;"><h3>Error Loading Event</h3><p style="color:var(--status-danger);">${_esc(err.message)}</p><button type="button" class="aits-btn" onclick="window.McqsLiveAits.mountRoute('')">❮ All Live Tests</button></div></div>`;
        }
    }

    function _renderEventLobby() {
        _st.phase = 'detail';
        _stopTimers();
        const mc = document.getElementById('dynamic-content');
        const ev = _st.activeEvent;
        if (!mc || !ev) return;

        const ph = _getEventPhase(ev);
        const totalQ = ev.totalQuestions || (ev.questions?.length || 0);
        const maxMarks = totalQ * (ev.posMark || 4);
        const regLabel = _st.regCount >= 500 ? '500+' : String(_st.regCount);
        const signedIn = Boolean(_user());

        let actionArea = '';
        if (ph === 'upcoming') {
            actionArea = `
                <div style="background:var(--bg-elevated); border:1.5px solid var(--accent-border); border-radius:14px; padding:16px; text-align:center; margin:14px 0;">
                    <div style="font-size:11px; font-weight:900; color:var(--accent-primary); text-transform:uppercase;">⏳ LIVE TEST WINDOW OPENS IN</div>
                    <div id="aitsLobbyCountdown" style="font-size:30px; font-weight:900; margin-top:4px; font-variant-numeric:tabular-nums;">${_fmtCountdown(ev.startTimeMs - Date.now())}</div>
                    <div style="font-size:12px; color:var(--text-secondary); margin-top:4px;">${_fmtDateTimeIST(ev.startTimeMs)} — ${_fmtDateTimeIST(ev.endTimeMs)}</div>
                </div>
                ${_st.isRegistered
                    ? `<div style="background:var(--status-success-bg); border:1.5px solid var(--status-success-border); color:var(--status-success); border-radius:12px; padding:13px; text-align:center; font-size:13.5px; font-weight:900;">✅ You are Pre-Registered! Come back when the timer hits 00:00:00 to start live.</div>`
                    : `<button type="button" id="aitsPreRegBtn" class="aits-btn aits-btn-gold" style="width:100%; padding:13px; font-size:15px;" onclick="window.McqsLiveAits.preRegister()">🔔 Pre-Register (Notify Me) — Free</button>`}
            `;
        } else if (ph === 'live') {
            actionArea = `
                <div style="background:rgba(239,68,68,0.12); border:1.5px solid rgba(239,68,68,0.5); border-radius:14px; padding:16px; text-align:center; margin:14px 0;">
                    <div style="font-size:11px; font-weight:900; color:#ef4444; text-transform:uppercase;">🔴 LIVE EXAM WINDOW CLOSES IN</div>
                    <div id="aitsLobbyCountdown" style="font-size:30px; font-weight:900; color:#ef4444; margin-top:4px; font-variant-numeric:tabular-nums;">${_fmtCountdown(ev.endTimeMs - Date.now())}</div>
                    <div style="font-size:12px; color:var(--text-secondary); margin-top:4px;">1 official attempt only • Rank list &amp; Percentile Certificate release right after window closes.</div>
                </div>
                ${signedIn
                    ? `<button type="button" class="aits-btn aits-btn-red" style="width:100%; padding:14px; font-size:15.5px;" onclick="window.McqsLiveAits.enterLiveExam()">🚀 Start Official All-India Live Exam &rarr;</button>`
                    : `<button type="button" class="aits-btn aits-btn-gold" style="width:100%; padding:14px; font-size:15px;" onclick="if(typeof showAuthModal==='function') showAuthModal();">🔑 Sign In with Google to Enter Live Exam</button>`}
            `;
        }

        mc.innerHTML = `
            <div id="mcqsAitsRoot" class="page-transition">
                <div class="aits-card" style="max-width:760px; margin:0 auto;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                        ${ph === 'live' ? `<span class="aits-badge-live"><span class="aits-dot"></span> LIVE NOW</span>` : `<span style="background:var(--status-warning-bg); color:var(--status-warning); border:1px solid var(--status-warning-border); padding:3px 10px; border-radius:999px; font-size:11px; font-weight:900;">📅 SCHEDULED AITS</span>`}
                        <button type="button" class="aits-btn" style="padding:6px 12px; font-size:12px;" onclick="window.McqsLiveAits.mountRoute('')">❮ All Live Tests</button>
                    </div>

                    <h1 style="margin:0 0 6px 0; font-size:clamp(20px, 2.6vw, 26px); font-weight:900;">${_esc(ev.title)}</h1>
                    <div style="font-size:13px; color:var(--text-secondary);">${_esc(ev.examLabel || ev.examKey)} • Official Synchronized All-India Mock Test</div>

                    <div class="aits-meta-row">
                        <div class="aits-meta-box"><div style="font-size:19px; font-weight:900; color:var(--accent-primary);">${totalQ}</div><div style="font-size:10px; color:var(--text-secondary); font-weight:800;">QUESTIONS</div></div>
                        <div class="aits-meta-box"><div style="font-size:19px; font-weight:900; color:var(--status-info);">${ev.durationMin || 180}m</div><div style="font-size:10px; color:var(--text-secondary); font-weight:800;">DURATION</div></div>
                        <div class="aits-meta-box"><div style="font-size:19px; font-weight:900; color:var(--status-success);">${maxMarks}</div><div style="font-size:10px; color:var(--text-secondary); font-weight:800;">MAX MARKS</div></div>
                        <div class="aits-meta-box"><div style="font-size:19px; font-weight:900; color:#f97316;">+${ev.posMark || 4} / −${ev.negMark ?? 1}</div><div style="font-size:10px; color:var(--text-secondary); font-weight:800;">MARKING</div></div>
                        <div class="aits-meta-box"><div style="font-size:19px; font-weight:900; color:#c084fc;" id="aitsRegCountNum">${regLabel}</div><div style="font-size:10px; color:var(--text-secondary); font-weight:800;">REGISTERED</div></div>
                    </div>

                    ${actionArea}

                    <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:12px;">
                        <button type="button" class="aits-btn" style="flex:1;" onclick="window.McqsLiveAits.shareInvite()">📲 Invite Friends to This Live Test</button>
                    </div>
                </div>
            </div>
        `;

        _st.clockTimer = setInterval(() => {
            const el = document.getElementById('aitsLobbyCountdown');
            if (!el) { _stopTimers(); return; }
            const target = ph === 'upcoming' ? ev.startTimeMs : ev.endTimeMs;
            const rem = target - Date.now();
            if (rem <= 0) {
                _stopTimers();
                _loadEventDetail(ev.id);
                return;
            }
            el.textContent = _fmtCountdown(rem);
        }, 1000);

        _syncChrome();
    }

    async function preRegister() {
        const u = _user();
        const ev = _st.activeEvent;
        if (!u) {
            if (typeof showAuthModal === 'function') showAuthModal();
            return;
        }
        if (!ev) return;

        const btn = document.getElementById('aitsPreRegBtn');
        if (btn) { btn.disabled = true; btn.innerText = '⏳ Registering...'; }
        try {
            await db.collection('live_events').doc(ev.id).collection('registrations').doc(u.uid).set({
                userId: u.uid,
                userName: u.displayName || u.email || 'Student',
                registeredAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });

            _st.isRegistered = true;
            _st.regCount++;
            if (typeof showNotification === 'function') showNotification('🔔 Pre-Registered! We’ll keep your seat ready for the live window.');
            _renderEventLobby();
        } catch (err) {
            if (typeof showNotification === 'function') showNotification('❌ Registration Error: ' + err.message);
            if (btn) { btn.disabled = false; btn.innerText = '🔔 Pre-Register (Notify Me) — Free'; }
        }
    }

    // ==========================================
    // 3. LIVE SYNCHRONIZED CBT EXAM RUNNER
    // ==========================================
    function _buildSections(questions) {
        const map = new Map();
        (questions || []).forEach((q, idx) => {
            const sec = q.section || 'General';
            if (!map.has(sec)) map.set(sec, []);
            map.get(sec).push(idx);
        });
        return Array.from(map.entries()).map(([name, indices]) => ({ name, indices }));
    }

    function _persistLiveSession() {
        if (_st.phase !== 'exam' || !_st.activeEvent || _st.isArchivePractice) return;
        try {
            localStorage.setItem(_saveKey(_st.activeEvent.id), JSON.stringify({
                eventId: _st.activeEvent.id,
                inProgress: true,
                qIdx: _st.qIdx,
                responses: _st.responses,
                statuses: _st.statuses,
                timeSpent: _st.timeSpent,
                remainingSec: _st.remainingSec,
                savedAtMs: Date.now()
            }));
        } catch (e) {}
    }

    function _recordTimeOnCurrent() {
        if (_st.phase !== 'exam' || !_st.qEnteredAt || !_st.activeEvent) return;
        const q = _st.activeEvent.questions[_st.qIdx];
        if (!q) return;
        _st.timeSpent[q.id] = (_st.timeSpent[q.id] || 0) + Math.max(0, Date.now() - _st.qEnteredAt);
        _st.qEnteredAt = Date.now();
    }

    function _startLiveExam(archiveMode = false, restored = null) {
        const ev = _st.activeEvent;
        if (!ev || !Array.isArray(ev.questions) || !ev.questions.length) return;
        if (!archiveMode && !_user()) {
            if (typeof showAuthModal === 'function') showAuthModal();
            return;
        }

        _stopTimers();
        _st.isArchivePractice = Boolean(archiveMode);
        _st.phase = 'exam';
        _st.sections = _buildSections(ev.questions);
        _st.activeSecIdx = 0;
        _st.drawerOpen = false;

        const durSec = (Number(ev.durationMin) || 180) * 60;
        _st.totalDurSec = durSec;

        if (restored) {
            _st.qIdx = Math.min(ev.questions.length - 1, Math.max(0, restored.qIdx || 0));
            _st.responses = restored.responses || {};
            _st.statuses = restored.statuses || {};
            _st.timeSpent = restored.timeSpent || {};
            const elapsedSinceSave = Math.max(0, Math.floor((Date.now() - (restored.savedAtMs || Date.now())) / 1000));
            _st.remainingSec = Math.max(5, (restored.remainingSec || durSec) - elapsedSinceSave);
        } else {
            _st.qIdx = 0;
            _st.responses = {};
            _st.statuses = {};
            _st.timeSpent = {};
            ev.questions.forEach(q => { _st.statuses[q.id] = 'not-visited'; });
            _st.remainingSec = durSec;
        }

        // Strict Synchronized Window Cap for Official Live Mode
        if (!_st.isArchivePractice) {
            const windowLeft = Math.max(1, Math.floor((ev.endTimeMs - Date.now()) / 1000));
            _st.remainingSec = Math.min(_st.remainingSec, windowLeft);
        }

        _st.qEnteredAt = Date.now();
        _st.timer = setInterval(() => {
            if (_st.phase !== 'exam') { _stopTimers(); return; }
            _st.remainingSec = Math.max(0, _st.remainingSec - 1);
            if (!_st.isArchivePractice) {
                const winLeft = Math.max(0, Math.floor((ev.endTimeMs - Date.now()) / 1000));
                if (winLeft < _st.remainingSec) _st.remainingSec = winLeft;
            }
            const el = document.getElementById('aitsTimerTxt');
            if (el) el.textContent = _fmtClock(_st.remainingSec);
            if (_st.remainingSec % 5 === 0) _persistLiveSession();
            if (_st.remainingSec <= 0) {
                _stopTimers();
                if (typeof showNotification === 'function') showNotification('⏰ Live Test Time Up! Auto-submitting your paper...');
                _finalizeAitsExam(true);
            }
        }, 1000);

        _renderExamFrame();
    }

    function _buildPaletteHtml(isDrawer) {
        const ev = _st.activeEvent;
        const sec = _st.sections[_st.activeSecIdx] || { name: 'All', indices: ev.questions.map((_, i) => i) };
        let ansCnt = 0;
        ev.questions.forEach(q => {
            const st = _st.statuses[q.id];
            if (st === 'answered' || st === 'answered-marked') ansCnt++;
        });
        const chips = sec.indices.map(idx => {
            const q = ev.questions[idx];
            const st = _st.statuses[q.id] || 'not-visited';
            return `<button type="button" class="aits-chip st-${st}${idx === _st.qIdx ? ' is-curr' : ''}" onclick="window.McqsLiveAits._jump(${idx})">${idx + 1}</button>`;
        }).join('');

        return `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                <b style="font-size:13px;">📋 Palette (${ansCnt}/${ev.questions.length})</b>
                ${isDrawer ? `<button type="button" class="aits-btn" style="padding:4px 9px; font-size:11.5px;" onclick="window.McqsLiveAits._toggleDrawer(false)">✕</button>` : ''}
            </div>
            <div style="font-size:11px; font-weight:800; color:var(--accent-primary); text-transform:uppercase; margin-bottom:8px;">${_esc(sec.name)}</div>
            <div class="aits-pal-grid">${chips}</div>
            <button type="button" class="aits-btn aits-btn-red" style="width:100%;" onclick="window.McqsLiveAits._confirmSubmit()">✅ Submit ${_st.isArchivePractice ? 'Practice' : 'Live AITS'}</button>
        `;
    }

    function _renderExamFrame() {
        const mc = document.getElementById('dynamic-content');
        const ev = _st.activeEvent;
        if (!mc || !ev) return;

        const q = ev.questions[_st.qIdx];
        if (!_st.statuses[q.id] || _st.statuses[q.id] === 'not-visited') _st.statuses[q.id] = 'not-answered';
        const secHit = _st.sections.findIndex(s => s.indices.includes(_st.qIdx));
        if (secHit !== -1) _st.activeSecIdx = secHit;

        const isNum = q.questionType === 'numerical';
        const savedVal = _st.responses[q.id];
        const total = ev.questions.length;

        const secTabs = _st.sections.map((s, sIdx) => `
            <button type="button" onclick="window.McqsLiveAits._switchSec(${sIdx})" style="padding:6px 12px; border-radius:9px; font-size:12px; font-weight:800; cursor:pointer; font-family:inherit; border:1.5px solid ${sIdx === _st.activeSecIdx ? 'var(--accent-primary)' : 'var(--border-subtle)'}; background:${sIdx === _st.activeSecIdx ? 'var(--accent-soft)' : 'var(--bg-card)'}; color:var(--text-primary); white-space:nowrap;">${_esc(s.name)} (${s.indices.length})</button>
        `).join('');

        const ansHtml = isNum ? `
            <div style="background:var(--bg-elevated); border:1.5px solid var(--border-strong); border-radius:12px; padding:14px; max-width:340px; margin:10px 0;">
                <label style="display:block; font-size:11px; font-weight:800; color:var(--accent-primary); margin-bottom:6px;">🔢 NUMERICAL ANSWER</label>
                <input type="text" inputmode="decimal" value="${_esc(savedVal ?? '')}" placeholder="Enter numeric value..." oninput="window.McqsLiveAits._setNumerical(this.value)" style="width:100%; padding:10px 12px; border-radius:9px; border:1.5px solid var(--accent-primary); background:var(--bg-card); color:var(--text-primary); font-size:17px; font-weight:900; margin:0; box-sizing:border-box;">
            </div>
        ` : ['A', 'B', 'C', 'D'].map(opt => {
            const txt = q.options?.[opt];
            if (!txt) return '';
            return `<div class="quiz-option ${savedVal === opt ? 'selected' : ''}" onclick="window.McqsLiveAits._selectOpt('${opt}')">
                <span class="q-opt-badge">${opt}</span><span style="flex:1;">${_san(txt)}</span>
            </div>`;
        }).join('');

        mc.innerHTML = `
            <div id="mcqsAitsRoot">
                <div class="aits-card" style="padding:9px 13px; margin-bottom:9px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                    <div style="display:flex; align-items:center; gap:8px; min-width:0;">
                        <span class="aits-badge-live"><span class="aits-dot"></span> ${_st.isArchivePractice ? 'ARCHIVE' : 'LIVE AITS'}</span>
                        <b style="font-size:13.5px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${_esc(ev.title)}</b>
                    </div>
                    <div style="display:flex; align-items:center; gap:6px;">
                        <button type="button" class="aits-btn" style="padding:5px 9px; font-size:11.5px; color:var(--accent-primary); border-color:var(--accent-border);" onclick="if(window.McqsScratchpad) window.McqsScratchpad.toggle('aits_${String(q.id).replace(/'/g, "\\'")}')">✏️ Rough</button>
                        <span style="background:rgba(239,68,68,0.16); color:#ef4444; border:1.5px solid rgba(239,68,68,0.45); padding:5px 11px; border-radius:999px; font-size:13px; font-weight:900; font-variant-numeric:tabular-nums;">⏱ <span id="aitsTimerTxt">${_fmtClock(_st.remainingSec)}</span></span>
                        <button type="button" class="aits-btn aits-mob-pal-btn" style="padding:5px 9px; font-size:11.5px;" onclick="window.McqsLiveAits._toggleDrawer(true)">📋</button>
                        <button type="button" class="aits-btn aits-btn-red" style="padding:5px 11px; font-size:12px;" onclick="window.McqsLiveAits._confirmSubmit()">Submit</button>
                    </div>
                </div>

                <div style="display:flex; gap:6px; overflow-x:auto; padding-bottom:6px; margin-bottom:8px;">${secTabs}</div>

                <div class="aits-exam-layout">
                    <div class="aits-card" style="margin-bottom:0;">
                        <div style="display:flex; justify-content:space-between; align-items:center; padding-bottom:8px; margin-bottom:10px; border-bottom:1px solid var(--border-subtle);">
                            <span style="background:var(--accent-primary); color:var(--accent-on-primary); font-weight:900; font-size:12px; padding:3px 9px; border-radius:7px;">Q.${_st.qIdx + 1} / ${total}</span>
                            <span style="font-size:11.5px; font-weight:800; color:var(--text-secondary);">+${ev.posMark || 4} / −${ev.negMark ?? 1}</span>
                        </div>

                        ${typeof window.renderMcqsTrustBadgesHtml === 'function' ? window.renderMcqsTrustBadgesHtml(q) : ''}
                        <div class="quiz-question-text">${_san(q.question)}</div>
                        ${q.imageUrl ? `<img src="${_esc(q.imageUrl)}" class="quiz-image" onclick="if(typeof openStudentDiagramLightbox==='function') openStudentDiagramLightbox(this.src, 'Question Diagram')">` : ''}
                        <div>${ansHtml}</div>

                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-top:14px; padding-top:12px; border-top:1px solid var(--border-subtle);">
                            <div style="display:flex; gap:7px; flex-wrap:wrap;">
                                <button type="button" class="aits-btn" onclick="window.McqsLiveAits._jump(${_st.qIdx - 1})" ${_st.qIdx === 0 ? 'disabled' : ''}>❮ Prev</button>
                                <button type="button" class="aits-btn" style="color:var(--status-danger); border-color:var(--status-danger-border);" onclick="window.McqsLiveAits._clearResp()">🧹 Clear</button>
                                <button type="button" class="aits-btn" style="background:#7c3aed; color:#fff; border:none;" onclick="window.McqsLiveAits._markNext()">🟣 Mark &amp; Next</button>
                            </div>
                            <button type="button" class="aits-btn aits-btn-green" onclick="window.McqsLiveAits._saveNext()">${_st.qIdx === total - 1 ? '💾 Save' : '💾 Save &amp; Next &rarr;'}</button>
                        </div>
                    </div>

                    <div class="aits-desk-sidebar">
                        <div class="aits-card" id="aitsDeskPal" style="position:sticky; top:14px; margin-bottom:0;">${_buildPaletteHtml(false)}</div>
                    </div>
                </div>

                <div id="aitsMobDrawer" class="aits-drawer ${_st.drawerOpen ? 'open' : ''}" onclick="window.McqsLiveAits._toggleDrawer(false)">
                    <div class="aits-card" style="width:84vw; max-width:320px; height:100%; border-radius:16px 0 0 16px; overflow-y:auto; margin:0;" onclick="event.stopPropagation()">${_buildPaletteHtml(true)}</div>
                </div>
            </div>
        `;
        _renderMath(document.getElementById('mcqsAitsRoot'));
        _persistLiveSession();
        _syncChrome();
    }

    async function _finalizeAitsExam(isAuto = false) {
        _recordTimeOnCurrent();
        _stopTimers();
        const ev = _st.activeEvent;
        if (!ev) return;

        try { localStorage.removeItem(_saveKey(ev.id)); } catch (e) {}

        const pos = Number(ev.posMark) || 4;
        const neg = ev.negMark !== undefined ? Number(ev.negMark) : 1;
        let score = 0, correct = 0, wrong = 0, skipped = 0;

        ev.questions.forEach(q => {
            const rawAns = _st.responses[q.id];
            const st = _st.statuses[q.id] || 'not-visited';
            const hasAns = rawAns !== undefined && rawAns !== null && String(rawAns).trim() !== '';
            const evaluated = hasAns && (st === 'answered' || st === 'answered-marked' || isAuto);
            if (!evaluated) {
                skipped++;
            } else {
                const ok = typeof window.evaluateMcqsQuestionAnswer === 'function'
                    ? window.evaluateMcqsQuestionAnswer(q, rawAns)
                    : (Array.isArray(q.correctAnswers) && q.correctAnswers.includes(rawAns));
                if (ok) { correct++; score += pos; }
                else { wrong++; score -= neg; }
            }
        });

        const attempted = correct + wrong;
        const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
        const timeSec = Math.max(1, _st.totalDurSec - _st.remainingSec);
        const maxMarks = ev.questions.length * pos;

        const u = _user();
        const subRec = {
            userId: u ? u.uid : 'guest',
            userName: u ? (u.displayName || u.email || 'Aspirant') : 'Aspirant',
            score,
            maxMarks,
            correct,
            wrong,
            skipped,
            accuracy,
            timeSec,
            submittedAtMs: Date.now()
        };

        const mc = document.getElementById('dynamic-content');
        if (mc) mc.innerHTML = `<div id="mcqsAitsRoot"><div class="aits-card" style="text-align:center; padding:38px;"><h3>📊 Submitting Your All-India Live Paper...</h3></div></div>`;

        if (!_st.isArchivePractice && u) {
            try {
                await db.collection('live_events').doc(ev.id).collection('submissions').doc(u.uid).set({
                    ...subRec,
                    submittedAt: firebase.firestore.FieldValue.serverTimestamp()
                });
                _st.mySubmission = subRec;
            } catch (err) {
                if (typeof showNotification === 'function') showNotification('⚠️ Submission notice: ' + err.message);
                _st.mySubmission = subRec;
            }
        } else {
            _st.mySubmission = { ...subRec, isArchivePractice: true };
        }

        if (window.McqsStudyPlanner) {
            window.McqsStudyPlanner.logTestSession({ correct, wrong, focusSec: timeSec });
        }

        if (!_st.isArchivePractice && Date.now() < ev.endTimeMs) {
            _renderEmbargoWaitingScreen();
        } else {
            await _loadEventDetail(ev.id);
        }
    }

    // ==========================================
    // 4. ANTI-LEAK SUBMISSION RECEIPT (UNTIL WINDOW CLOSES)
    // ==========================================
    function _renderEmbargoWaitingScreen() {
        _st.phase = 'embargo';
        _stopTimers();
        const mc = document.getElementById('dynamic-content');
        const ev = _st.activeEvent;
        const sub = _st.mySubmission;
        if (!mc || !ev || !sub) return;

        mc.innerHTML = `
            <div id="mcqsAitsRoot" class="page-transition">
                <div class="aits-card" style="max-width:640px; margin:16px auto; text-align:center; padding:28px 20px; border:1.5px solid var(--status-success-border);">
                    <div style="font-size:48px; margin-bottom:6px;">✅</div>
                    <h1 style="margin:0 0 6px 0; font-size:23px; font-weight:900;">Live Paper Submitted Successfully!</h1>
                    <p style="color:var(--text-secondary); font-size:13px; margin:0 0 16px 0;">
                        Your official attempt for <b style="color:var(--text-primary);">${_esc(ev.title)}</b> is locked in.
                    </p>

                    <div class="aits-meta-row">
                        <div class="aits-meta-box"><div style="font-size:22px; font-weight:900; color:var(--accent-primary);">${sub.score}/${sub.maxMarks}</div><div style="font-size:10px; color:var(--text-secondary); font-weight:800;">YOUR SCORE</div></div>
                        <div class="aits-meta-box"><div style="font-size:22px; font-weight:900; color:var(--status-success);">${sub.accuracy}%</div><div style="font-size:10px; color:var(--text-secondary); font-weight:800;">ACCURACY</div></div>
                        <div class="aits-meta-box"><div style="font-size:22px; font-weight:900; color:var(--status-info);">${_fmtClock(sub.timeSec)}</div><div style="font-size:10px; color:var(--text-secondary); font-weight:800;">TIME TAKEN</div></div>
                    </div>

                    <div style="background:var(--bg-elevated); border:1.5px solid var(--accent-border); border-radius:14px; padding:16px; margin:14px 0;">
                        <div style="font-size:11px; font-weight:900; color:var(--accent-primary); text-transform:uppercase;">🏆 ALL-INDIA RANK LIST, PERCENTILE CERTIFICATE &amp; SOLUTIONS UNLOCK IN</div>
                        <div id="aitsEmbargoClock" style="font-size:30px; font-weight:900; margin-top:5px; font-variant-numeric:tabular-nums;">${_fmtCountdown(ev.endTimeMs - Date.now())}</div>
                        <div style="font-size:11.5px; color:var(--text-secondary); margin-top:4px;">Solutions stay sealed until ${_fmtDateTimeIST(ev.endTimeMs)} so the national ranking stays 100% fair.</div>
                    </div>

                    <button type="button" class="aits-btn aits-btn-gold" onclick="window.McqsLiveAits.mountRoute('')">❮ Back to All Live Tests</button>
                </div>
            </div>
        `;

        _st.clockTimer = setInterval(() => {
            const el = document.getElementById('aitsEmbargoClock');
            if (!el) { _stopTimers(); return; }
            const rem = ev.endTimeMs - Date.now();
            if (rem <= 0) {
                _stopTimers();
                _loadEventDetail(ev.id);
                return;
            }
            el.textContent = _fmtCountdown(rem);
        }, 1000);
        _syncChrome();
    }

    // ==========================================
    // 5. OFFICIAL ALL-INDIA LIVE RANK LIST & PERCENTILE CERTIFICATE
    // ==========================================
    function _computeMyStanding() {
        const uid = _uid();
        const subs = _st.allSubmissions || [];
        const total = subs.length;
        if (!uid || !total) return null;
        const idx = subs.findIndex(s => s.userId === uid);
        if (idx === -1) return null;
        const mine = subs[idx];
        const lteCount = subs.filter(s => Number(s.score) <= Number(mine.score)).length;
        const percentile = ((lteCount / total) * 100).toFixed(2);
        return { rank: idx + 1, total, percentile, sub: mine };
    }

    function _renderOfficialResultsScreen() {
        _st.phase = 'results';
        _stopTimers();
        const mc = document.getElementById('dynamic-content');
        const ev = _st.activeEvent;
        if (!mc || !ev) return;

        const standing = _computeMyStanding();
        const totalQ = ev.totalQuestions || (ev.questions?.length || 0);
        const maxMarks = totalQ * (ev.posMark || 4);
        const uid = _uid();

        const myCardHtml = standing ? `
            <div style="background:linear-gradient(145deg, rgba(253,184,19,0.16), rgba(16,185,129,0.12)); border:1.5px solid var(--accent-border); border-radius:16px; padding:18px; margin:14px 0;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                    <span style="font-size:11px; font-weight:900; color:var(--accent-primary); text-transform:uppercase;">🎓 YOUR OFFICIAL AITS STANDING</span>
                    <button type="button" class="aits-btn aits-btn-gold" style="padding:8px 14px; font-size:12.5px;" onclick="window.McqsLiveAits.downloadCertificatePng()">🎓 Download Percentile Certificate PNG</button>
                </div>
                <div class="aits-meta-row" style="margin:0;">
                    <div class="aits-meta-box"><div style="font-size:24px; font-weight:900; color:#fdb813;">AIR #${standing.rank}</div><div style="font-size:10px; color:var(--text-secondary); font-weight:800;">OF ${standing.total} STUDENTS</div></div>
                    <div class="aits-meta-box"><div style="font-size:24px; font-weight:900; color:#10b981;">${standing.percentile}%ile</div><div style="font-size:10px; color:var(--text-secondary); font-weight:800;">OFFICIAL PERCENTILE</div></div>
                    <div class="aits-meta-box"><div style="font-size:24px; font-weight:900; color:var(--text-primary);">${standing.sub.score}/${maxMarks}</div><div style="font-size:10px; color:var(--text-secondary); font-weight:800;">SCORE</div></div>
                    <div class="aits-meta-box"><div style="font-size:24px; font-weight:900; color:#38bdf8;">${standing.sub.accuracy}%</div><div style="font-size:10px; color:var(--text-secondary); font-weight:800;">ACCURACY</div></div>
                </div>
            </div>
        ` : `
            <div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:12px; padding:13px 15px; margin:14px 0; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                <span style="font-size:12.5px; color:var(--text-secondary);">${uid ? 'Missed the live window? You can still attempt this paper in Practice Archive Mode or review all solutions.' : 'Sign in to view the full All-India Rank List &amp; download certificates.'}</span>
                <button type="button" class="aits-btn aits-btn-gold" style="padding:8px 14px; font-size:12px;" onclick="window.McqsLiveAits.startArchivePractice()">📝 Attempt Archive Paper</button>
            </div>
        `;

        const rowsHtml = (_st.allSubmissions || []).slice(0, 100).map((r, i) => {
            const medal = i === 0 ? '🥇' : (i === 1 ? '🥈' : (i === 2 ? '🥉' : `#${i + 1}`));
            const isMe = uid && r.userId === uid;
            const lte = _st.allSubmissions.filter(x => Number(x.score) <= Number(r.score)).length;
            const pctile = ((lte / Math.max(1, _st.allSubmissions.length)) * 100).toFixed(2);
            return `
                <tr style="${isMe ? 'background:var(--accent-soft);' : ''}">
                    <td style="font-weight:900; color:var(--accent-primary);">${medal}</td>
                    <td style="text-align:left;">${_esc(r.userName || 'Student')} ${isMe ? '<span style="color:var(--accent-primary); font-size:10.5px;">(You)</span>' : ''}</td>
                    <td style="color:var(--status-success); font-weight:900;">${r.score}/${maxMarks}</td>
                    <td style="color:var(--status-info); font-weight:900;">${pctile}%ile</td>
                    <td>${r.accuracy}%</td>
                    <td>${_fmtClock(r.timeSec || 0)}</td>
                </tr>
            `;
        }).join('');

        mc.innerHTML = `
            <div id="mcqsAitsRoot" class="page-transition">
                <section class="aits-card">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:8px;">
                        <div>
                            <div style="font-size:11px; font-weight:900; color:var(--status-success); text-transform:uppercase;">🏆 OFFICIAL ALL-INDIA LIVE RESULT</div>
                            <h1 style="margin:3px 0 4px 0; font-size:clamp(19px, 2.5vw, 25px); font-weight:900;">${_esc(ev.title)}</h1>
                            <div style="font-size:12px; color:var(--text-secondary);">Held on ${_fmtDateTimeIST(ev.startTimeMs)} • ${_st.allSubmissions.length} Official Submissions</div>
                        </div>
                        <div style="display:flex; gap:7px; flex-wrap:wrap;">
                            <button type="button" class="aits-btn aits-btn-green" style="padding:8px 13px; font-size:12px;" onclick="window.McqsLiveAits.openSolutions()">📚 Paper &amp; Solutions</button>
                            <button type="button" class="aits-btn" style="padding:8px 12px; font-size:12px;" onclick="window.McqsLiveAits.mountRoute('')">❮ All Events</button>
                        </div>
                    </div>

                    ${myCardHtml}

                    <h2 style="margin:14px 0 10px 0; font-size:16px; font-weight:900;">🏅 Official All-India Rank List (Top 100)</h2>
                    ${_st.allSubmissions.length > 0 ? `
                        <div class="aits-table-wrap">
                            <table class="aits-table">
                                <thead>
                                    <tr><th>AIR</th><th style="text-align:left;">Aspirant</th><th>Score</th><th>Percentile</th><th>Accuracy</th><th>Time</th></tr>
                                </thead>
                                <tbody>${rowsHtml}</tbody>
                            </table>
                        </div>
                    ` : `<p style="text-align:center; color:var(--text-secondary); padding:22px;">${uid ? 'No live submissions were recorded for this window.' : 'Sign in with Google to view the official All-India Rank List.'}</p>`}
                </section>
            </div>
        `;
        _syncChrome();
    }

    function _renderSolutionsScreen() {
        _st.phase = 'review';
        const mc = document.getElementById('dynamic-content');
        const ev = _st.activeEvent;
        if (!mc || !ev) return;

        const cardsHtml = (ev.questions || []).map((q, idx) => {
            const isNum = q.questionType === 'numerical';
            const ansHtml = isNum
                ? `<div style="background:var(--status-success-bg); border:1px solid var(--status-success-border); border-radius:10px; padding:9px 12px; font-weight:900; color:var(--status-success); margin-bottom:10px;">🔢 Correct Answer: ${_esc(q.numericalAnswer)}</div>`
                : `<div style="display:grid; gap:6px; margin-bottom:10px;">${['A', 'B', 'C', 'D'].map(o => {
                    const t = q.options?.[o];
                    if (!t) return '';
                    const isCorr = Array.isArray(q.correctAnswers) && q.correctAnswers.includes(o);
                    return `<div class="q-review-opt ${isCorr ? 'is-correct' : ''}"><b style="font-size:12px;">${o}</b><span style="flex:1;">${_san(t)}</span></div>`;
                }).join('')}</div>`;

            return `
                <div class="review-item">
                    <div style="font-size:11.5px; font-weight:800; color:var(--text-secondary); margin-bottom:7px;">Q${idx + 1} • ${_esc(q.section || 'General')}</div>
                    <div style="font-size:14.5px; font-weight:600; margin-bottom:10px;">${_san(q.question)}</div>
                    ${q.imageUrl ? `<img src="${_esc(q.imageUrl)}" style="max-height:150px; border-radius:8px; margin-bottom:10px; display:block;">` : ''}
                    ${ansHtml}
                    ${q.explanation ? `<div class="quiz-explanation" style="display:block; margin-top:6px;"><strong style="color:var(--status-warning); display:block; margin-bottom:4px;">Explanation:</strong>${_san(q.explanation)}</div>` : ''}
                </div>
            `;
        }).join('');

        mc.innerHTML = `
            <div id="mcqsAitsRoot" class="page-transition">
                <section class="aits-card">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:14px;">
                        <h2 style="margin:0; font-size:18px; font-weight:900;">📚 Official AITS Question Paper &amp; Solutions</h2>
                        <button type="button" class="aits-btn" onclick="window.McqsLiveAits._backToResults()">❮ Back to Rank List</button>
                    </div>
                    <div>${cardsHtml}</div>
                </section>
            </div>
        `;
        _renderMath(document.getElementById('mcqsAitsRoot'));
        _syncChrome();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function _downloadCertificatePng() {
        const ev = _st.activeEvent;
        const standing = _computeMyStanding();
        if (!ev || !standing || !window.McqsShareCards || typeof window.McqsShareCards.shareAitsCertificate !== 'function') return;
        const maxMarks = (ev.totalQuestions || ev.questions?.length || 0) * (ev.posMark || 4);
        window.McqsShareCards.shareAitsCertificate({
            eventTitle: ev.title,
            examLabel: ev.examLabel || ev.examKey || 'All-India Live CBT',
            studentName: standing.sub.userName || 'Aspirant',
            rank: standing.rank,
            totalStudents: standing.total,
            percentile: standing.percentile,
            score: standing.sub.score,
            maxMarks,
            accuracy: standing.sub.accuracy,
            dateStr: new Date(ev.startTimeMs || Date.now()).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
        });
    }

    window.McqsLiveAits = {
        __version: '8.2.0',
        mountRoute: (eventId = '') => {
            if (eventId) _loadEventDetail(eventId);
            else _renderHub();
        },
        openEvent: (eventId) => {
            if (window.McqsRouter) window.McqsRouter.navigate('/live/' + encodeURIComponent(eventId));
            else _loadEventDetail(eventId);
        },
        preRegister,
        enterLiveExam: () => _startLiveExam(false, null),
        startArchivePractice: () => _startLiveExam(true, null),
        openSolutions: _renderSolutionsScreen,
        downloadCertificatePng: _downloadCertificatePng,
        shareInvite: () => {
            const ev = _st.activeEvent;
            if (!ev) return;
            const origin = (window.McqsRouter && window.McqsRouter.SITE_ORIGIN) || window.location.origin;
            const url = `${origin}/live/${encodeURIComponent(ev.id)}`;
            const msg = `🔴 Join me for the All-India Live CBT Mock Test "${ev.title}" on MCQsPrep!\n🗓️ ${_fmtDateTimeIST(ev.startTimeMs)}\nPre-register free & compete for All-India Rank + Percentile Certificate:\n${url}`;
            window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
        },
        isExamRunning: () => _st.phase === 'exam',
        _backToResults: _renderOfficialResultsScreen,
        _selectOpt: (opt) => {
            const q = _st.activeEvent?.questions?.[_st.qIdx]; if (!q) return;
            _st.responses[q.id] = opt;
            const p = _st.statuses[q.id];
            _st.statuses[q.id] = (p === 'marked' || p === 'answered-marked') ? 'answered-marked' : 'answered';
            _renderExamFrame();
        },
        _setNumerical: (val) => {
            const q = _st.activeEvent?.questions?.[_st.qIdx]; if (!q) return;
            const clean = String(val || '').replace(/[^0-9.\-]/g, '').slice(0, 12);
            if (!clean) { delete _st.responses[q.id]; _st.statuses[q.id] = 'not-answered'; }
            else { _st.responses[q.id] = clean; _st.statuses[q.id] = 'answered'; }
            const desk = document.getElementById('aitsDeskPal');
            if (desk) desk.innerHTML = _buildPaletteHtml(false);
            _persistLiveSession();
        },
        _clearResp: () => {
            const q = _st.activeEvent?.questions?.[_st.qIdx]; if (!q) return;
            delete _st.responses[q.id];
            _st.statuses[q.id] = 'not-answered';
            _renderExamFrame();
        },
        _saveNext: () => {
            const q = _st.activeEvent?.questions?.[_st.qIdx]; if (!q) return;
            const ok = String(_st.responses[q.id] ?? '').trim() !== '';
            _st.statuses[q.id] = ok ? 'answered' : 'not-answered';
            if (_st.qIdx < _st.activeEvent.questions.length - 1) window.McqsLiveAits._jump(_st.qIdx + 1);
            else _renderExamFrame();
        },
        _markNext: () => {
            const q = _st.activeEvent?.questions?.[_st.qIdx]; if (!q) return;
            const ok = String(_st.responses[q.id] ?? '').trim() !== '';
            _st.statuses[q.id] = ok ? 'answered-marked' : 'marked';
            if (_st.qIdx < _st.activeEvent.questions.length - 1) window.McqsLiveAits._jump(_st.qIdx + 1);
            else _renderExamFrame();
        },
        _jump: (idx) => {
            if (!_st.activeEvent || idx < 0 || idx >= _st.activeEvent.questions.length) return;
            _recordTimeOnCurrent();
            _st.qIdx = idx;
            _st.drawerOpen = false;
            _renderExamFrame();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        },
        _switchSec: (sIdx) => {
            const s = _st.sections[sIdx]; if (!s || !s.indices.length) return;
            _st.activeSecIdx = sIdx;
            window.McqsLiveAits._jump(s.indices[0]);
        },
        _toggleDrawer: (open) => {
            _st.drawerOpen = Boolean(open);
            const d = document.getElementById('aitsMobDrawer');
            if (d) d.classList.toggle('open', _st.drawerOpen);
        },
        _confirmSubmit: () => {
            if (confirm(_st.isArchivePractice ? 'Submit your Archive Practice paper?' : 'Final Submit your official All-India Live Test? You cannot re-attempt after submitting.')) {
                _finalizeAitsExam(false);
            }
        }
    };
})();