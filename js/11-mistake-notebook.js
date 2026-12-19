// ==========================================
// 11. FILTERABLE MISTAKE & REVISION NOTEBOOK (/mistakes)
//     Phase 6 — Milestone 6.2 (Lazy-loaded on demand — 0 KB on homepage/quizzes)
// ==========================================
(function initMcqsMistakeNotebookPageV1() {
    if (window.McqsMistakeNotebookPage && window.McqsMistakeNotebookPage.__version === '6.2.0') return;

    const _ui = {
        statusFilter: 'active', // 'active' | 'resolved' | 'all'
        reasonFilter: 'all',    // 'all' | 'conceptual' | 'silly' | 'formula' | 'calculation'
        subjectFilter: 'ALL',
        searchQuery: ''
    };

    const MATH_DELIMS = [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\(', right: '\\)', display: false },
        { left: '\\[', right: '\\]', display: true }
    ];

    function _esc(s) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(s);
        return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _san(html) {
        if (typeof window.sanitizeHtml === 'function') return window.sanitizeHtml(html);
        return String(html ?? '');
    }

    function _injectCss() {
        if (document.getElementById('mcqs-mistake-notebook-page-css')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-mistake-notebook-page-css';
        st.textContent = `
            #mcqsMistakeNotebookRoot {
                width: 100%; max-width: 1020px; margin: 0 auto; box-sizing: border-box;
                color: var(--text-primary); padding-bottom: 48px;
            }
            .mnb-hero {
                background: var(--bg-card); border: 1.5px solid var(--accent-border);
                border-radius: 18px; padding: 20px 22px; margin-bottom: 14px; box-shadow: var(--shadow-card);
            }
            :root[data-theme="dark"] .mnb-hero {
                background: linear-gradient(145deg, rgba(239,68,68,0.12) 0%, #0c1222 52%, rgba(253,184,19,0.11) 100%);
            }
            :root[data-theme="light"] .mnb-hero {
                background: linear-gradient(145deg, #fff1f2 0%, #ffffff 55%, #fffbeb 100%);
                border-color: #fda4af;
            }
            .mnb-breakdown-grid {
                display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 9px; margin-top: 14px;
            }
            .mnb-stat-tile {
                background: var(--bg-elevated); border: 1px solid var(--border-subtle);
                border-radius: 12px; padding: 10px 11px; cursor: pointer; transition: 0.15s ease; text-align: left;
                font-family: inherit; color: var(--text-primary);
            }
            .mnb-stat-tile:hover { transform: translateY(-1px); border-color: var(--accent-primary); }
            .mnb-stat-tile.active { box-shadow: 0 0 0 2px var(--accent-primary); }
            .mnb-toolbar {
                background: var(--bg-card); border: 1px solid var(--border-subtle);
                border-radius: 15px; padding: 14px; margin-bottom: 14px;
                display: flex; flex-direction: column; gap: 10px;
            }
            .mnb-chip-row { display: flex; flex-wrap: wrap; gap: 7px; align-items: center; }
            .mnb-chip {
                padding: 6px 12px; border-radius: 999px; font-size: 12px; font-weight: 800;
                border: 1.5px solid var(--border-strong); background: var(--bg-elevated);
                color: var(--text-secondary); cursor: pointer; font-family: inherit; transition: 0.14s ease;
            }
            .mnb-chip.active {
                background: var(--accent-primary); color: var(--accent-on-primary); border-color: var(--accent-primary);
            }
            .mnb-card {
                background: var(--bg-card); border: 1px solid var(--border-subtle);
                border-left: 4px solid var(--status-danger); border-radius: 15px;
                padding: 16px 18px; margin-bottom: 12px; box-shadow: var(--shadow-card);
            }
            .mnb-card.is-resolved { border-left-color: var(--status-success); opacity: 0.88; }
            .mnb-btn {
                border-radius: 9px; padding: 8px 13px; font-size: 12px; font-weight: 800;
                border: 1px solid var(--border-strong); background: var(--bg-elevated);
                color: var(--text-primary); cursor: pointer; font-family: inherit;
                display: inline-flex; align-items: center; justify-content: center; gap: 6px;
            }
            .mnb-btn-primary {
                background: var(--accent-primary); color: var(--accent-on-primary); border-color: var(--accent-primary);
                box-shadow: 0 4px 14px var(--accent-glow);
            }
            @media (max-width: 720px) {
                #mcqsMistakeNotebookRoot { padding-bottom: 94px; }
                .mnb-breakdown-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                .mnb-hero { padding: 15px 14px; }
                .mnb-card { padding: 13px 14px; }
            }
        `;
        document.head.appendChild(st);
    }

    function _extractSubjectFromPath(pathStr) {
        const parts = String(pathStr || '').split(' > ').map(s => s.replace(/^\d+\.\s*/, '').trim()).filter(Boolean);
        if (!parts.length) return 'General';
        const wrappers = new Set(['mcqs practice', 'mcq practice', 'mock test', 'practice paper', 'pyqs', 'pyq', 'official nta cbt']);
        if (parts.length >= 3 && wrappers.has(parts[1].toLowerCase())) return `${parts[0]} › ${parts[2]}`;
        if (parts.length >= 2 && !wrappers.has(parts[1].toLowerCase())) return `${parts[0]} › ${parts[1]}`;
        return parts[0];
    }

    function _getFilteredEntries(allEntries) {
        const qLow = _ui.searchQuery.trim().toLowerCase();
        return allEntries.filter(it => {
            const resolved = Boolean(it.resolved);
            if (_ui.statusFilter === 'active' && resolved) return false;
            if (_ui.statusFilter === 'resolved' && !resolved) return false;
            if (_ui.reasonFilter !== 'all' && it.reason !== _ui.reasonFilter) return false;
            if (_ui.subjectFilter !== 'ALL' && _extractSubjectFromPath(it.path) !== _ui.subjectFilter) return false;
            if (qLow) {
                const hay = `${it.questionText || ''} ${it.note || ''} ${it.path || ''} ${it.pyqTag || ''} ${it.ncertRef || ''}`.toLowerCase();
                if (!hay.includes(qLow)) return false;
            }
            return true;
        });
    }

    async function _practiceFiltered() {
        const mb = window.McqsMistakeBook;
        if (!mb) return;
        const filtered = _getFilteredEntries(mb.getAll());
        if (!filtered.length) {
            if (typeof showNotification === 'function') showNotification('⚠️ No mistakes match your current filter.');
            return;
        }

        const btn = document.getElementById('mnbPracticeFilteredBtn');
        if (btn) { btn.disabled = true; btn.innerText = '⏳ Loading Questions...'; }

        try {
            const slice = filtered.slice(0, 40);
            const idList = slice.map(e => e.id).filter(Boolean);
            const fetchedMap = new Map();

            if (typeof db !== 'undefined' && navigator.onLine !== false) {
                for (let i = 0; i < idList.length; i += 10) {
                    const chunk = idList.slice(i, i + 10);
                    try {
                        const snap = await db.collection('content').where(firebase.firestore.FieldPath.documentId(), 'in', chunk).get();
                        snap.forEach(doc => fetchedMap.set(doc.id, { id: doc.id, ...doc.data() }));
                    } catch (e) {}
                }
            }

            const questions = [];
            slice.forEach(entry => {
                if (fetchedMap.has(entry.id)) {
                    questions.push(fetchedMap.get(entry.id));
                } else if (entry.qSnap && (entry.qSnap.question || entry.qSnap.options)) {
                    questions.push({ id: entry.id, ...entry.qSnap, path: entry.path || entry.qSnap.path || '' });
                }
            });

            if (!questions.length) {
                if (typeof showNotification === 'function') showNotification('⚠️ Could not load question data (check your connection).');
                return;
            }

            const reasonObj = mb.REASONS.find(r => r.id === _ui.reasonFilter);
            const drillTitle = reasonObj
                ? `Mistake Notebook > ${reasonObj.label} Drill`
                : 'Mistake Notebook > Targeted Revision';

            if (typeof window.launchCustomQuestionSet === 'function') {
                window.launchCustomQuestionSet(drillTitle, questions, 'instant');
            }
        } finally {
            if (btn) { btn.disabled = false; btn.innerText = `🚀 Practice Filtered (${filtered.length} Qs)`; }
        }
    }

    function _askAiForEntry(qId) {
        const mb = window.McqsMistakeBook;
        if (!mb || typeof window.askAiAboutQuestion !== 'function') return;
        const entry = mb.getEntry(qId);
        if (!entry) return;
        const qObj = entry.qSnap
            ? { id: entry.id, ...entry.qSnap, path: entry.path }
            : { id: entry.id, question: entry.questionText || '', path: entry.path || '', explanation: entry.explanation || '', correctAnswers: entry.correctAnswers || [] };
        window.askAiAboutQuestion(qObj, entry.userAnswer || null, { quizPath: entry.path || 'Mistake Notebook', isCorrect: false });
    }

    function render() {
        _injectCss();
        const mc = document.getElementById('dynamic-content');
        if (!mc || !window.McqsMistakeBook) return;
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = 'Home / Mistake & Revision Notebook';

        const mb = window.McqsMistakeBook;
        const allEntries = mb.getAll();
        const activeEntries = allEntries.filter(e => !e.resolved);
        const resolvedEntries = allEntries.filter(e => Boolean(e.resolved));
        const filtered = _getFilteredEntries(allEntries);

        // Root-cause counts on Active Mistakes
        const reasonCounts = { conceptual: 0, silly: 0, formula: 0, calculation: 0 };
        activeEntries.forEach(e => {
            if (reasonCounts[e.reason] !== undefined) reasonCounts[e.reason]++;
        });
        const totalActiveTagged = Object.values(reasonCounts).reduce((a, b) => a + b, 0);
        const topLeak = mb.REASONS
            .map(r => ({ ...r, count: reasonCounts[r.id] || 0 }))
            .sort((a, b) => b.count - a.count)[0];

        const subjects = Array.from(new Set(allEntries.map(e => _extractSubjectFromPath(e.path)))).sort();
        if (_ui.subjectFilter !== 'ALL' && !subjects.includes(_ui.subjectFilter)) _ui.subjectFilter = 'ALL';

        const breakdownTilesHtml = mb.REASONS.map(r => {
            const cnt = reasonCounts[r.id] || 0;
            const pct = totalActiveTagged > 0 ? Math.round((cnt / totalActiveTagged) * 100) : 0;
            const isAct = _ui.reasonFilter === r.id;
            return `
                <button type="button" class="mnb-stat-tile ${isAct ? 'active' : ''}" style="border-left:4px solid ${r.color};" onclick="window.McqsMistakeNotebookPage.setReason('${isAct ? 'all' : r.id}')">
                    <div style="font-size:11px; font-weight:900; color:${r.color};">${r.icon} ${r.label}</div>
                    <div style="display:flex; justify-content:space-between; align-items:baseline; margin-top:5px;">
                        <span style="font-size:21px; font-weight:900;">${cnt}</span>
                        <span style="font-size:11px; font-weight:800; color:var(--text-secondary);">${pct}%</span>
                    </div>
                </button>
            `;
        }).join('');

        const leakBannerHtml = (topLeak && topLeak.count > 0) ? `
            <div style="margin-top:12px; background:var(--bg-elevated); border:1px solid var(--border-subtle); border-left:4px solid ${topLeak.color}; border-radius:11px; padding:10px 13px; font-size:12.5px; color:var(--text-secondary); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                <span>🎯 <b style="color:var(--text-primary);">#1 Score Leak:</b> <b style="color:${topLeak.color};">${topLeak.icon} ${topLeak.label}</b> (${topLeak.count} active mistake${topLeak.count === 1 ? '' : 's'} — ${Math.round((topLeak.count / Math.max(1, totalActiveTagged)) * 100)}% of tagged errors).</span>
                <button type="button" class="mnb-btn" style="padding:5px 10px; font-size:11.5px; border-color:${topLeak.color}; color:${topLeak.color};" onclick="window.McqsMistakeNotebookPage.setReason('${topLeak.id}')">Filter Only ${topLeak.label} &rarr;</button>
            </div>
        ` : '';

        const cardsHtml = filtered.map(entry => {
            const safeId = String(entry.id || '').replace(/'/g, "\\'");
            const rMeta = mb.REASONS.find(r => r.id === entry.reason);
            const qBadge = entry.quadrant ? mb.getQuadrantBadgeHtml(entry.quadrant, entry.timeSec) : '';
            const subj = _extractSubjectFromPath(entry.path);
            const dateStr = entry.updatedAt ? new Date(entry.updatedAt).toLocaleDateString() : '';

            // Register cached question so inline tagger & Ask AI work smoothly
            if (entry.qSnap) mb.registerQuestion({ id: entry.id, ...entry.qSnap, path: entry.path }, entry);

            const reasonPills = mb.REASONS.map(r => {
                const sel = entry.reason === r.id;
                return `<button type="button" onclick="window.McqsMistakeNotebookPage.changeReason('${safeId}', '${r.id}')" style="padding:4px 9px; border-radius:999px; font-size:11px; font-weight:800; cursor:pointer; font-family:inherit; border:1px solid ${sel ? r.color : 'var(--border-strong)'}; background:${sel ? r.bg : 'var(--bg-elevated)'}; color:${sel ? r.color : 'var(--text-secondary)'};">${r.icon} ${r.label}</button>`;
            }).join('');

            return `
                <article class="mnb-card ${entry.resolved ? 'is-resolved' : ''}">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                        <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                            <span style="font-size:11px; font-weight:800; background:var(--bg-elevated); border:1px solid var(--border-subtle); padding:3px 9px; border-radius:999px; color:var(--text-secondary);">📚 ${_esc(subj)}</span>
                            ${rMeta ? `<span style="font-size:11px; font-weight:900; background:${rMeta.bg}; border:1px solid ${rMeta.border}; color:${rMeta.color}; padding:3px 9px; border-radius:999px;">${rMeta.icon}${rMeta.label}</span>` : ''}
                            ${qBadge}
                            ${entry.resolved ? `<span style="font-size:11px; font-weight:900; background:var(--status-success-bg); color:var(--status-success); border:1px solid var(--status-success-border); padding:3px 9px; border-radius:999px;">✅ Mastered</span>` : ''}
                        </div>
                        <span style="font-size:11px; color:var(--text-secondary);">${dateStr}</span>
                    </div>

                    <div class="mnb-math-target" style="font-size:14.5px; font-weight:600; line-height:1.58; margin-bottom:10px; color:var(--text-primary);">${_san(entry.qSnap?.question || entry.questionText || '')}</div>

                    ${(entry.userAnswer || entry.correctDisplay) ? `
                        <div style="display:flex; gap:10px; flex-wrap:wrap; font-size:12px; margin-bottom:10px;">
                            ${entry.userAnswer ? `<span style="background:var(--status-danger-bg); color:var(--status-danger); border:1px solid var(--status-danger-border); padding:3px 9px; border-radius:8px; font-weight:800;">✗ Your Pick: ${_esc(entry.userAnswer)}</span>` : ''}
                            ${entry.correctDisplay ? `<span style="background:var(--status-success-bg); color:var(--status-success); border:1px solid var(--status-success-border); padding:3px 9px; border-radius:8px; font-weight:800;">✓ Correct: ${_esc(entry.correctDisplay)}</span>` : ''}
                        </div>
                    ` : ''}

                    <div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:11px; padding:10px 12px; margin-bottom:10px;">
                        <div style="font-size:10.5px; font-weight:900; color:var(--accent-primary); text-transform:uppercase; margin-bottom:6px;">📝 Personal Takeaway Note</div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <input type="text" id="mnbNote_${_esc(entry.id)}" value="${_esc(entry.note || '')}" placeholder="Write a 1-line rule so you never repeat this mistake..." onkeydown="if(event.key==='Enter'){ event.preventDefault(); window.McqsMistakeNotebookPage.saveNote('${safeId}'); }" style="flex:1; min-width:200px; padding:8px 11px; border-radius:8px; border:1px solid var(--border-strong); background:var(--bg-card); color:var(--text-primary); font-size:12.5px; font-family:inherit; margin:0;">
                            <button type="button" class="mnb-btn mnb-btn-primary" style="padding:7px 12px;" onclick="window.McqsMistakeNotebookPage.saveNote('${safeId}')">💾 Save Note</button>
                        </div>
                        <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:8px;">${reasonPills}</div>
                    </div>

                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                        <div style="display:flex; gap:7px; flex-wrap:wrap;">
                            ${entry.explanation ? `<button type="button" class="mnb-btn" onclick="if(typeof toggleViewAnswer==='function') toggleViewAnswer('mnbExp_${safeId}')">👁 Explanation</button>` : ''}
                            <button type="button" class="mnb-btn" style="background:rgba(124,58,237,0.14); border-color:rgba(124,58,237,0.45); color:#c084fc;" onclick="window.McqsMistakeNotebookPage.askAi('${safeId}')">✨ Ask AI Tutor</button>
                        </div>
                        <div style="display:flex; gap:7px; flex-wrap:wrap;">
                            <button type="button" class="mnb-btn" style="border-color:var(--status-success-border); color:var(--status-success);" onclick="window.McqsMistakeNotebookPage.toggleResolved('${safeId}')">${entry.resolved ? '↩️ Re-open' : '✅ Mark Mastered'}</button>
                            <button type="button" class="mnb-btn" style="border-color:var(--status-danger-border); color:var(--status-danger);" onclick="window.McqsMistakeNotebookPage.removeEntry('${safeId}')">🗑️</button>
                        </div>
                    </div>

                    ${entry.explanation ? `<div id="mnbExp_${_esc(entry.id)}" class="quiz-explanation mnb-math-target" style="margin-top:10px;"><strong style="color:var(--status-warning); display:block; margin-bottom:5px;">Explanation:</strong>${_san(entry.explanation)}</div>` : ''}
                </article>
            `;
        }).join('');

        const emptyHtml = `
            <div class="mnb-toolbar" style="text-align:center; padding:34px 18px;">
                <div style="font-size:40px; margin-bottom:8px;">📓</div>
                <h3 style="margin:0 0 6px 0; font-size:17px; font-weight:900;">${allEntries.length === 0 ? 'Your Mistake Notebook Is Empty' : 'No Entries Match These Filters'}</h3>
                <p style="margin:0 auto 14px auto; max-width:460px; font-size:13px; color:var(--text-secondary); line-height:1.55;">
                    ${allEntries.length === 0
                        ? 'Whenever you get a question wrong in Instant Learning, Post-Quiz Review, or NTA CBT Review, tap a 1-tap Reason Tag (Conceptual Gap, Silly Mistake, Forgot Formula, Calculation Error) or jot a Takeaway Note — it saves right here!'
                        : 'Try clearing your search keyword or switching filter tabs above.'}
                </p>
                ${allEntries.length === 0
                    ? `<button type="button" class="mnb-btn mnb-btn-primary" onclick="goHome()">🚀 Start Practicing</button>`
                    : `<button type="button" class="mnb-btn mnb-btn-primary" onclick="window.McqsMistakeNotebookPage.resetFilters()">🔄 Reset Filters</button>`}
            </div>
        `;

        mc.innerHTML = `
            <div id="mcqsMistakeNotebookRoot" class="page-transition">
                <header class="mnb-hero">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px;">
                        <div>
                            <div style="font-size:11px; font-weight:900; color:var(--accent-primary); text-transform:uppercase; letter-spacing:0.5px;">📓 Quizrr / Embibe-Style Error Log</div>
                            <h1 style="margin:3px 0 4px 0; font-size:clamp(20px, 2.8vw, 27px); font-weight:900;">Mistake &amp; Revision Notebook</h1>
                            <div style="font-size:12.5px; color:var(--text-secondary);">Turn repeated mistakes into guaranteed +4s by tracking <b>why</b> you missed each question and drilling your #1 error pattern.</div>
                        </div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            ${filtered.length > 0 ? `<button type="button" id="mnbPracticeFilteredBtn" class="mnb-btn mnb-btn-primary" onclick="window.McqsMistakeNotebookPage.practiceFiltered()">🚀 Practice Filtered (${filtered.length} Qs)</button>` : ''}
                            <button type="button" class="mnb-btn" onclick="goHome()">❮ Home</button>
                        </div>
                    </div>

                    <div class="mnb-breakdown-grid">${breakdownTilesHtml}</div>
                    ${leakBannerHtml}
                </header>

                <section class="mnb-toolbar">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                        <div class="mnb-chip-row">
                            <button type="button" class="mnb-chip ${_ui.statusFilter === 'active' ? 'active' : ''}" onclick="window.McqsMistakeNotebookPage.setStatus('active')">🔴 Active (${activeEntries.length})</button>
                            <button type="button" class="mnb-chip ${_ui.statusFilter === 'resolved' ? 'active' : ''}" onclick="window.McqsMistakeNotebookPage.setStatus('resolved')">✅ Mastered (${resolvedEntries.length})</button>
                            <button type="button" class="mnb-chip ${_ui.statusFilter === 'all' ? 'active' : ''}" onclick="window.McqsMistakeNotebookPage.setStatus('all')">All (${allEntries.length})</button>
                        </div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap; flex:1; justify-content:flex-end; min-width:220px;">
                            <select onchange="window.McqsMistakeNotebookPage.setSubject(this.value)" style="padding:7px 10px; border-radius:9px; border:1px solid var(--border-strong); background:var(--bg-elevated); color:var(--text-primary); font-size:12px; font-weight:700; width:auto; margin:0;">
                                <option value="ALL">All Subjects</option>
                                ${subjects.map(s => `<option value="${_esc(s)}" ${_ui.subjectFilter === s ? 'selected' : ''}>${_esc(s)}</option>`).join('')}
                            </select>
                            <input type="text" value="${_esc(_ui.searchQuery)}" placeholder="🔍 Search question or takeaway note..." oninput="window.McqsMistakeNotebookPage.setSearch(this.value)" style="padding:7px 12px; border-radius:9px; border:1px solid var(--border-strong); background:var(--bg-elevated); color:var(--text-primary); font-size:12.5px; min-width:190px; max-width:280px; width:100%; margin:0;">
                        </div>
                    </div>
                </section>

                <section>${filtered.length > 0 ? cardsHtml : emptyHtml}</section>
            </div>
        `;

        if (typeof renderMathInElement === 'function') {
            document.querySelectorAll('#mcqsMistakeNotebookRoot .mnb-math-target').forEach(el => {
                try { renderMathInElement(el, { delimiters: MATH_DELIMS, throwOnError: false }); } catch (e) {}
            });
        }
        if (typeof window.__mcqsSyncQuizAndAntiCheatState === 'function') window.__mcqsSyncQuizAndAntiCheatState();
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
    }

    window.McqsMistakeNotebookPage = {
        __version: '6.2.0',
        mountRoute: async () => {
            if (window.McqsMistakeBook && typeof window.McqsMistakeBook.syncFromCloud === 'function') {
                window.McqsMistakeBook.syncFromCloud().then(() => {
                    if (window.McqsRouter && window.McqsRouter.getRoute().type === 'mistakes') render();
                });
            }
            render();
        },
        setStatus: (s) => { _ui.statusFilter = s; render(); },
        setReason: (r) => { _ui.reasonFilter = r; render(); },
        setSubject: (subj) => { _ui.subjectFilter = subj; render(); },
        setSearch: (q) => { _ui.searchQuery = q; render(); },
        resetFilters: () => { _ui.statusFilter = 'active'; _ui.reasonFilter = 'all'; _ui.subjectFilter = 'ALL'; _ui.searchQuery = ''; render(); },
        changeReason: (qId, reasonId) => {
            const entry = window.McqsMistakeBook.getEntry(qId);
            if (!entry) return;
            window.McqsMistakeBook.tagMistake({ id: qId, ...(entry.qSnap || {}) }, reasonId, entry);
            render();
        },
        saveNote: (qId) => {
            const inp = document.getElementById('mnbNote_' + qId);
            if (!inp) return;
            const entry = window.McqsMistakeBook.getEntry(qId);
            window.McqsMistakeBook.saveNote(qId, inp.value, entry?.qSnap ? { id: qId, ...entry.qSnap } : null, entry || {});
            if (typeof showNotification === 'function') showNotification('💾 Takeaway note saved!');
        },
        toggleResolved: (qId) => { window.McqsMistakeBook.toggleResolved(qId); render(); },
        removeEntry: (qId) => {
            if (!confirm('Remove this entry from your Mistake Notebook?')) return;
            window.McqsMistakeBook.deleteEntry(qId);
            render();
        },
        practiceFiltered: _practiceFiltered,
        askAi: _askAiForEntry
    };
})();