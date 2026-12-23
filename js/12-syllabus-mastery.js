// ==========================================
// 12. INTERACTIVE CHAPTER-WISE SYLLABUS MASTERY & HIGH-WEIGHTAGE PRIORITY MATRIX (/syllabus)
//     Phase 7 — Milestone 7.1 (Lazy-loaded on demand — 0 KB on homepage/quizzes)
// ==========================================
(function initMcqsSyllabusMasteryPageV1() {
    if (window.McqsSyllabusMasteryPage && window.McqsSyllabusMasteryPage.__version === '7.1.0') return;

    const _ui = {
        examKey: '',
        subjectFilter: 'ALL',
        statusFilter: 'ALL',    // 'ALL' | 'mastered' | 'improving' | 'weak' | 'not_started'
        priorityFilter: 'ALL',  // 'ALL' | 'A' | 'B' | 'C' | 'NONE'
        sortMode: 'priority',   // 'priority' | 'weakest' | 'syllabus'
        searchQuery: ''
    };

    function _esc(s) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(s);
        return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _injectCss() {
        if (document.getElementById('mcqs-syllabus-mastery-css')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-syllabus-mastery-css';
        st.textContent = `
            #mcqsSyllabusRoot {
                width: 100%; max-width: 1140px; margin: 0 auto; box-sizing: border-box;
                color: var(--text-primary); padding-bottom: 54px;
            }
            .syl-hero {
                background: var(--bg-card); border: 1.5px solid var(--accent-border);
                border-radius: 18px; padding: 20px 22px; margin-bottom: 14px; box-shadow: var(--shadow-card);
            }
            :root[data-theme="dark"] .syl-hero {
                background: linear-gradient(145deg, rgba(16,185,129,0.12) 0%, #0b1120 52%, rgba(253,184,19,0.11) 100%);
            }
            :root[data-theme="light"] .syl-hero {
                background: linear-gradient(145deg, #ecfdf5 0%, #ffffff 55%, #eff6ff 100%);
                border-color: #93c5fd;
            }
            .syl-exam-tabs { display: flex; flex-wrap: wrap; gap: 7px; margin: 12px 0 14px 0; }
            .syl-tab-btn {
                padding: 7px 14px; border-radius: 999px; font-size: 12.5px; font-weight: 800;
                border: 1.5px solid var(--border-strong); background: var(--bg-elevated);
                color: var(--text-secondary); cursor: pointer; font-family: inherit; transition: 0.14s ease;
            }
            .syl-tab-btn.active {
                background: var(--accent-primary); color: var(--accent-on-primary); border-color: var(--accent-primary);
                box-shadow: 0 4px 14px var(--accent-glow);
            }
            .syl-kpi-grid {
                display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 9px; margin-top: 12px;
            }
            .syl-kpi-card {
                background: var(--bg-elevated); border: 1px solid var(--border-subtle);
                border-radius: 12px; padding: 10px 12px; cursor: pointer; text-align: left;
                font-family: inherit; color: var(--text-primary); transition: 0.14s ease;
            }
            .syl-kpi-card:hover { transform: translateY(-1px); border-color: var(--accent-primary); }
            .syl-kpi-card.active { box-shadow: 0 0 0 2px var(--accent-primary); }
            .syl-toolbar {
                background: var(--bg-card); border: 1px solid var(--border-subtle);
                border-radius: 15px; padding: 14px 16px; margin-bottom: 14px;
                display: flex; flex-direction: column; gap: 10px;
            }
            .syl-chip-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
            .syl-chip {
                padding: 5px 11px; border-radius: 999px; font-size: 11.5px; font-weight: 800;
                border: 1px solid var(--border-strong); background: var(--bg-elevated);
                color: var(--text-secondary); cursor: pointer; font-family: inherit; transition: 0.13s ease;
            }
            .syl-chip.active {
                background: var(--accent-soft); color: var(--accent-primary); border-color: var(--accent-primary);
            }
            .syl-subject-block {
                background: var(--bg-card); border: 1px solid var(--border-subtle);
                border-radius: 16px; padding: 15px 16px; margin-bottom: 14px; box-shadow: var(--shadow-card);
            }
            .syl-subj-head {
                display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;
                padding-bottom: 10px; margin-bottom: 10px; border-bottom: 1px solid var(--border-subtle);
            }
            .syl-chapter-grid {
                display: grid; grid-template-columns: repeat(auto-fill, minmax(310px, 1fr)); gap: 10px;
            }
            .syl-chapter-card {
                background: var(--bg-elevated); border: 1px solid var(--border-subtle);
                border-left: 4px solid var(--border-strong); border-radius: 12px;
                padding: 11px 13px; display: flex; flex-direction: column; justify-content: space-between; gap: 8px;
                transition: transform 0.14s ease, border-color 0.14s ease;
            }
            .syl-chapter-card:hover { transform: translateY(-1px); border-color: var(--accent-border); }
            .syl-chapter-card.st-mastered { border-left-color: var(--status-success); }
            .syl-chapter-card.st-improving { border-left-color: var(--status-warning); }
            .syl-chapter-card.st-weak { border-left-color: var(--status-danger); }
            .syl-prog-track {
                width: 100%; height: 6px; background: var(--bg-track, rgba(148,163,184,0.18));
                border-radius: 999px; overflow: hidden;
            }
            .syl-btn {
                border-radius: 9px; padding: 6px 12px; font-size: 11.5px; font-weight: 800;
                border: 1px solid var(--border-strong); background: var(--bg-card);
                color: var(--text-primary); cursor: pointer; font-family: inherit;
                display: inline-flex; align-items: center; justify-content: center; gap: 5px;
            }
            .syl-btn-go {
                background: var(--accent-primary); color: var(--accent-on-primary); border-color: var(--accent-primary);
            }
            @media (max-width: 720px) {
                #mcqsSyllabusRoot { padding-bottom: 94px; }
                .syl-hero { padding: 15px 14px; }
                .syl-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
                .syl-chapter-grid { grid-template-columns: 1fr; }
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

    function _pickDefaultExam(exams) {
        if (!exams.length) return '';
        try {
            const goal = window.McqsOnboarding && typeof window.McqsOnboarding.getGoal === 'function'
                ? window.McqsOnboarding.getGoal()
                : null;
            if (goal && goal.shortLabel) {
                const gl = goal.shortLabel.toLowerCase();
                const hit = exams.find(e => e.displayName.toLowerCase().includes(gl) || gl.includes(e.displayName.toLowerCase()));
                if (hit) return hit.examKey;
            }
        } catch (e) {}
        return exams[0].examKey;
    }

    function _buildExamChapterRows(examKey) {
        const sp = window.McqsSyllabusPriority;
        const catalog = typeof buildCwCatalogForExam === 'function' ? buildCwCatalogForExam(examKey, true) : [];
        const rows = [];

        catalog.forEach((subj, sIdx) => {
            const subjLabel = typeof getTopicDisplayName === 'function'
                ? getTopicDisplayName(subj.fullPath, subj.label)
                : subj.label;
            const chaps = (Array.isArray(subj.chapters) && subj.chapters.length > 0)
                ? subj.chapters
                : [{ label: `All ${subjLabel} Practice`, fullPath: subj.fullPath }];

            chaps.forEach((ch, cIdx) => {
                const chLabel = typeof getTopicDisplayName === 'function'
                    ? getTopicDisplayName(ch.fullPath, ch.label)
                    : ch.label;
                const prio = sp ? sp.getPriority(ch.fullPath) : null;
                const mastery = sp ? sp.computeChapterMastery(ch.fullPath) : { solved: 0, correct: 0, wrong: 0, accuracy: 0, status: 'not_started' };

                rows.push({
                    examKey,
                    subjectLabel: subjLabel,
                    subjectPath: subj.fullPath,
                    chapterLabel: chLabel,
                    fullPath: ch.fullPath,
                    orderIdx: sIdx * 1000 + cIdx,
                    priorityTier: prio ? prio.tier : '',
                    priorityNote: prio ? (prio.note || '') : '',
                    mastery
                });
            });
        });
        return rows;
    }

    function _openChapterForPractice(encodedFullPath) {
        const fullPath = decodeURIComponent(encodedFullPath || '');
        const parts = fullPath.split(' > ').filter(Boolean);
        if (!parts.length) return;
        if (typeof jumpToSection === 'function') {
            jumpToSection(parts);
        } else if (window.McqsRouter) {
            window.McqsRouter.navigate(window.McqsRouter.buildPathUrl(parts));
        }
    }

    function render() {
        _injectCss();
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = 'Home / Syllabus Mastery Matrix';

        const exams = _getActiveExams();
        if (!exams.length) {
            mc.innerHTML = `<div id="mcqsSyllabusRoot"><div class="syl-hero" style="text-align:center;"><h2>No Exam Syllabus Loaded Yet</h2></div></div>`;
            return;
        }
        if (!_ui.examKey || !exams.some(e => e.examKey === _ui.examKey)) {
            _ui.examKey = _pickDefaultExam(exams);
            _ui.subjectFilter = 'ALL';
        }

        const activeExamObj = exams.find(e => e.examKey === _ui.examKey) || exams[0];
        const allRows = _buildExamChapterRows(_ui.examKey);
        const sp = window.McqsSyllabusPriority;

        const counts = { total: allRows.length, mastered: 0, improving: 0, weak: 0, not_started: 0 };
        const prioCounts = { A: 0, B: 0, C: 0, NONE: 0 };
        let prioATotal = 0, prioAMastered = 0;

        allRows.forEach(r => {
            counts[r.mastery.status] = (counts[r.mastery.status] || 0) + 1;
            const pk = r.priorityTier || 'NONE';
            prioCounts[pk] = (prioCounts[pk] || 0) + 1;
            if (r.priorityTier === 'A') {
                prioATotal++;
                if (r.mastery.status === 'mastered') prioAMastered++;
            }
        });

        const subjects = Array.from(new Set(allRows.map(r => r.subjectLabel)));
        if (_ui.subjectFilter !== 'ALL' && !subjects.includes(_ui.subjectFilter)) _ui.subjectFilter = 'ALL';

        const qLow = _ui.searchQuery.trim().toLowerCase();
        let filtered = allRows.filter(r => {
            if (_ui.subjectFilter !== 'ALL' && r.subjectLabel !== _ui.subjectFilter) return false;
            if (_ui.statusFilter !== 'ALL' && r.mastery.status !== _ui.statusFilter) return false;
            if (_ui.priorityFilter !== 'ALL') {
                const pk = r.priorityTier || 'NONE';
                if (pk !== _ui.priorityFilter) return false;
            }
            if (qLow) {
                const hay = `${r.chapterLabel} ${r.subjectLabel} ${r.priorityNote}`.toLowerCase();
                if (!hay.includes(qLow)) return false;
            }
            return true;
        });

        const prioRank = { A: 0, B: 1, C: 2, '': 3 };
        const statusWeakRank = { weak: 0, improving: 1, not_started: 2, mastered: 3 };
        filtered.sort((a, b) => {
            if (_ui.sortMode === 'priority') {
                return (prioRank[a.priorityTier] - prioRank[b.priorityTier]) || (a.orderIdx - b.orderIdx);
            }
            if (_ui.sortMode === 'weakest') {
                return (statusWeakRank[a.mastery.status] - statusWeakRank[b.mastery.status]) || (a.mastery.accuracy - b.mastery.accuracy) || (prioRank[a.priorityTier] - prioRank[b.priorityTier]);
            }
            return a.orderIdx - b.orderIdx;
        });

        // Group filtered rows by Subject
        const grouped = new Map();
        filtered.forEach(r => {
            if (!grouped.has(r.subjectLabel)) grouped.set(r.subjectLabel, []);
            grouped.get(r.subjectLabel).push(r);
        });

        const overallMasteredPct = counts.total > 0 ? Math.round((counts.mastered / counts.total) * 100) : 0;
        const overallStartedPct = counts.total > 0 ? Math.round(((counts.total - counts.not_started) / counts.total) * 100) : 0;
        const prioAPct = prioATotal > 0 ? Math.round((prioAMastered / prioATotal) * 100) : 0;

        const examTabsHtml = exams.map(ex => {
            const escK = ex.examKey.replace(/'/g, "\\'");
            return `<button type="button" class="syl-tab-btn ${_ui.examKey === ex.examKey ? 'active' : ''}" onclick="window.McqsSyllabusMasteryPage.setExam('${escK}')">${_esc(ex.displayName)}</button>`;
        }).join('');

        const kpiTiles = [
            { id: 'mastered', icon: '✅', label: 'Mastered (≥85%)', val: counts.mastered, col: 'var(--status-success)' },
            { id: 'improving', icon: '📈', label: 'Improving (60–84%)', val: counts.improving, col: 'var(--status-warning)' },
            { id: 'weak', icon: '🚨', label: 'Weak (<60%)', val: counts.weak, col: 'var(--status-danger)' },
            { id: 'not_started', icon: '⚪', label: 'Not Started', val: counts.not_started, col: 'var(--text-secondary)' }
        ];

        const kpiHtml = kpiTiles.map(k => {
            const act = _ui.statusFilter === k.id;
            return `
                <button type="button" class="syl-kpi-card ${act ? 'active' : ''}" style="border-top:3px solid ${k.col};" onclick="window.McqsSyllabusMasteryPage.setStatus('${act ? 'ALL' : k.id}')">
                    <div style="font-size:11px; font-weight:900; color:${k.col};">${k.icon} ${k.label}</div>
                    <div style="font-size:22px; font-weight:900; margin-top:4px;">${k.val} <span style="font-size:11px; font-weight:700; color:var(--text-secondary);">chaps</span></div>
                </button>
            `;
        }).join('');

        const prioACalloutHtml = prioATotal > 0 ? `
            <div style="margin-top:12px; background:var(--bg-elevated); border:1px solid rgba(239,68,68,0.38); border-left:4px solid #ef4444; border-radius:11px; padding:10px 13px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                <div style="flex:1; min-width:200px;">
                    <div style="font-size:12px; font-weight:900; color:#f87171;">🔥 Priority A (High-Weightage Core): ${prioAMastered} / ${prioATotal} Mastered (${prioAPct}%)</div>
                    <div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;">Master Priority A chapters first for the highest guaranteed mark return in ${_esc(activeExamObj.displayName)}.</div>
                </div>
                <button type="button" class="syl-btn" style="border-color:rgba(239,68,68,0.5); color:#f87171;" onclick="window.McqsSyllabusMasteryPage.setPriority('${_ui.priorityFilter === 'A' ? 'ALL' : 'A'}')">${_ui.priorityFilter === 'A' ? 'Show All Priorities' : 'Filter Priority A Only →'}</button>
            </div>
        ` : '';

        const subjectBlocksHtml = Array.from(grouped.entries()).map(([subjName, list]) => {
            const subjAll = allRows.filter(x => x.subjectLabel === subjName);
            const subjMast = subjAll.filter(x => x.mastery.status === 'mastered').length;
            const subjPct = subjAll.length ? Math.round((subjMast / subjAll.length) * 100) : 0;
            const subjIcon = typeof getAutomaticIconForName === 'function' ? getAutomaticIconForName(subjName, null, `${_ui.examKey} > ${subjName}`) : '📘';

            const cardsHtml = list.map(row => {
                const m = row.mastery;
                const statusBadge = sp ? sp.renderMasteryPillHtml(m) : '';
                const prioBadge = sp ? sp.renderBadgeHtml(row.fullPath, false) : '';
                const encPath = encodeURIComponent(row.fullPath);
                const barColor = m.status === 'mastered' ? 'var(--status-success)' : (m.status === 'improving' ? 'var(--status-warning)' : (m.status === 'weak' ? 'var(--status-danger)' : 'var(--border-strong)'));

                return `
                    <div class="syl-chapter-card st-${m.status}">
                        <div>
                            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:7px; margin-bottom:6px;">
                                <div style="font-size:13.5px; font-weight:900; color:var(--text-primary); line-height:1.35;">${_esc(row.chapterLabel)}</div>
                                ${statusBadge}
                            </div>
                            ${(prioBadge || row.priorityNote) ? `
                                <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:7px;">
                                    ${prioBadge}
                                    ${row.priorityNote ? `<span style="font-size:10.5px; font-weight:700; color:var(--text-secondary);">🎯 ${_esc(row.priorityNote)}</span>` : ''}
                                </div>
                            ` : ''}
                            <div class="syl-prog-track"><div style="width:${m.solved > 0 ? Math.max(8, m.accuracy) : 0}%; height:100%; background:${barColor}; border-radius:999px;"></div></div>
                        </div>

                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:2px;">
                            <div style="font-size:11px; color:var(--text-secondary); font-weight:700;">
                                ${m.solved > 0
                                    ? `<span style="color:var(--status-success);">✔ ${m.correct}</span> • <span style="color:var(--status-danger);">✖ ${m.wrong}</span> (${m.accuracy}%)`
                                    : '0 MCQs solved yet'}
                            </div>
                            <div style="display:flex; gap:6px; align-items:center;">
                                ${(window.McqsFormulaHub && window.McqsFormulaHub.getSheetCountForPath(row.fullPath) > 0) ? `<button type="button" class="syl-btn" style="border-color:rgba(56,189,248,0.45); color:#38bdf8;" onclick="window.McqsFormulaHub.openChapterSheetModal('${encPath}')" title="Skim Chapter Formulas">📐</button>` : ''}
                                <button type="button" class="syl-btn syl-btn-go" onclick="window.McqsSyllabusMasteryPage.openChapter('${encPath}')">
                                    ${m.solved > 0 ? '⚡ Revise →' : '🚀 Start →'}
                                </button>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');

            return `
                <section class="syl-subject-block">
                    <div class="syl-subj-head">
                        <div style="display:flex; align-items:center; gap:9px;">
                            <span style="font-size:20px;">${subjIcon}</span>
                            <div>
                                <h3 style="margin:0; font-size:16px; font-weight:900;">${_esc(subjName)}</h3>
                                <div style="font-size:11.5px; color:var(--text-secondary);">${list.length} chapter${list.length === 1 ? '' : 's'} shown • <b>${subjMast}/${subjAll.length}</b> Mastered (${subjPct}%)</div>
                            </div>
                        </div>
                        <div style="width:120px;">
                            <div class="syl-prog-track"><div style="width:${subjPct}%; height:100%; background:var(--status-success); border-radius:999px;"></div></div>
                        </div>
                    </div>
                    <div class="syl-chapter-grid">${cardsHtml}</div>
                </section>
            `;
        }).join('');

        mc.innerHTML = `
            <div id="mcqsSyllabusRoot" class="page-transition">
                <header class="syl-hero">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px;">
                        <div>
                            <div style="font-size:11px; font-weight:900; color:var(--accent-primary); text-transform:uppercase; letter-spacing:0.5px;">🗺️ Chapter-Wise Mastery &amp; Weightage Matrix</div>
                            <h1 style="margin:3px 0 4px 0; font-size:clamp(20px, 2.7vw, 27px); font-weight:900;">${_esc(activeExamObj.displayName)} Syllabus Tracker</h1>
                            <div style="font-size:12.5px; color:var(--text-secondary);">Auto-computed from your real solved MCQs across Easy, Medium, Hard &amp; Mixed tiers.</div>
                        </div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <button type="button" class="syl-btn" onclick="window.location.hash='#/progress/${encodeURIComponent(_ui.examKey)}'">📊 Exam Analytics</button>
                            <button type="button" class="syl-btn" onclick="goHome()">❮ Home</button>
                        </div>
                    </div>

                    <div class="syl-exam-tabs">${examTabsHtml}</div>

                    <div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:12px; padding:10px 13px;">
                        <div style="display:flex; justify-content:space-between; font-size:12px; font-weight:800; margin-bottom:6px; flex-wrap:wrap; gap:6px;">
                            <span>Overall Syllabus Mastery: <b style="color:var(--status-success);">${overallMasteredPct}%</b> (${counts.mastered}/${counts.total} Chapters Mastered)</span>
                            <span style="color:var(--text-secondary);">Started: <b>${overallStartedPct}%</b></span>
                        </div>
                        <div class="syl-prog-track" style="height:8px;"><div style="width:${overallMasteredPct}%; height:100%; background:linear-gradient(90deg, #10b981, #34d399); border-radius:999px;"></div></div>
                    </div>

                    <div class="syl-kpi-grid">${kpiHtml}</div>
                    ${prioACalloutHtml}
                </header>

                <section class="syl-toolbar">
                    <div class="syl-chip-row">
                        <span style="font-size:11px; font-weight:900; color:var(--text-secondary); margin-right:4px;">SUBJECT:</span>
                        <button type="button" class="syl-chip ${_ui.subjectFilter === 'ALL' ? 'active' : ''}" onclick="window.McqsSyllabusMasteryPage.setSubject('ALL')">All (${allRows.length})</button>
                        ${subjects.map(s => `<button type="button" class="syl-chip ${_ui.subjectFilter === s ? 'active' : ''}" onclick="window.McqsSyllabusMasteryPage.setSubject('${s.replace(/'/g, "\\'")}')">${_esc(s)}</button>`).join('')}
                    </div>

                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                        <div class="syl-chip-row">
                            <span style="font-size:11px; font-weight:900; color:var(--text-secondary); margin-right:4px;">PRIORITY:</span>
                            <button type="button" class="syl-chip ${_ui.priorityFilter === 'ALL' ? 'active' : ''}" onclick="window.McqsSyllabusMasteryPage.setPriority('ALL')">All</button>
                            <button type="button" class="syl-chip ${_ui.priorityFilter === 'A' ? 'active' : ''}" onclick="window.McqsSyllabusMasteryPage.setPriority('A')">🔥 Priority A (${prioCounts.A})</button>
                            <button type="button" class="syl-chip ${_ui.priorityFilter === 'B' ? 'active' : ''}" onclick="window.McqsSyllabusMasteryPage.setPriority('B')">⚡ Priority B (${prioCounts.B})</button>
                            <button type="button" class="syl-chip ${_ui.priorityFilter === 'C' ? 'active' : ''}" onclick="window.McqsSyllabusMasteryPage.setPriority('C')">📌 Priority C (${prioCounts.C})</button>
                        </div>

                        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                            <select onchange="window.McqsSyllabusMasteryPage.setSort(this.value)" style="padding:7px 10px; border-radius:9px; border:1px solid var(--border-strong); background:var(--bg-elevated); color:var(--text-primary); font-size:12px; font-weight:700; width:auto; margin:0;">
                                <option value="priority" ${_ui.sortMode === 'priority' ? 'selected' : ''}>Sort: Priority A → C</option>
                                <option value="weakest" ${_ui.sortMode === 'weakest' ? 'selected' : ''}>Sort: Weakest First</option>
                                <option value="syllabus" ${_ui.sortMode === 'syllabus' ? 'selected' : ''}>Sort: Syllabus Order</option>
                            </select>
                            <input type="text" value="${_esc(_ui.searchQuery)}" placeholder="🔍 Search chapter..." oninput="window.McqsSyllabusMasteryPage.setSearch(this.value)" style="padding:7px 11px; border-radius:9px; border:1px solid var(--border-strong); background:var(--bg-elevated); color:var(--text-primary); font-size:12.5px; width:190px; margin:0;">
                        </div>
                    </div>
                </section>

                <div>
                    ${filtered.length > 0 ? subjectBlocksHtml : `
                        <div class="syl-toolbar" style="text-align:center; padding:32px;">
                            <div style="font-size:36px; margin-bottom:6px;">🔎</div>
                            <div style="font-size:15px; font-weight:900; margin-bottom:6px;">No chapters match these filters</div>
                            <button type="button" class="syl-btn syl-btn-go" style="margin:0 auto;" onclick="window.McqsSyllabusMasteryPage.resetFilters()">🔄 Reset Filters</button>
                        </div>
                    `}
                </div>
            </div>
        `;

        if (typeof window.__mcqsSyncQuizAndAntiCheatState === 'function') window.__mcqsSyncQuizAndAntiCheatState();
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
    }

    window.McqsSyllabusMasteryPage = {
        __version: '7.1.0',
        mountRoute: (examOverride = '') => {
            if (examOverride) _ui.examKey = examOverride;
            if (window.McqsSyllabusPriority && typeof window.McqsSyllabusPriority.fetchFromCloud === 'function') {
                window.McqsSyllabusPriority.fetchFromCloud().then(() => {
                    if (window.McqsRouter && window.McqsRouter.getRoute().type === 'syllabus') render();
                });
            }
            render();
        },
        setExam: (ex) => { _ui.examKey = ex; _ui.subjectFilter = 'ALL'; _ui.statusFilter = 'ALL'; _ui.priorityFilter = 'ALL'; render(); },
        setSubject: (s) => { _ui.subjectFilter = s; render(); },
        setStatus: (st) => { _ui.statusFilter = st; render(); },
        setPriority: (p) => { _ui.priorityFilter = p; render(); },
        setSort: (m) => { _ui.sortMode = m; render(); },
        setSearch: (q) => { _ui.searchQuery = q; render(); },
        resetFilters: () => { _ui.subjectFilter = 'ALL'; _ui.statusFilter = 'ALL'; _ui.priorityFilter = 'ALL'; _ui.searchQuery = ''; render(); },
        openChapter: _openChapterForPractice
    };
})();