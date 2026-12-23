// ==========================================
// 14. FORMULA & HIGH-YIELD CHEAT-SHEET HUB (/formulas)
//     Phase 7 — Milestone 7.3 (Lazy-loaded on demand — 0 KB on homepage/quizzes)
// ==========================================
(function initMcqsFormulaHubPageV1() {
    if (window.McqsFormulaHubPage && window.McqsFormulaHubPage.__version === '7.3.0') return;

    const _ui = {
        examKey: '',
        subjectFilter: 'ALL',
        tagFilter: 'ALL',
        searchQuery: '',
        recallBlur: false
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

    function _injectCss() {
        if (document.getElementById('mcqs-formula-hub-page-css')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-formula-hub-page-css';
        st.textContent = `
            #mcqsFormulaHubRoot {
                width: 100%; max-width: 1120px; margin: 0 auto; box-sizing: border-box;
                color: var(--text-primary); padding-bottom: 58px;
            }
            .fh-hero {
                background: var(--bg-card); border: 1.5px solid var(--accent-border);
                border-radius: 18px; padding: 20px 22px; margin-bottom: 14px; box-shadow: var(--shadow-card);
            }
            :root[data-theme="dark"] .fh-hero {
                background: linear-gradient(145deg, rgba(56,189,248,0.12) 0%, #0b1120 52%, rgba(168,85,247,0.13) 100%);
            }
            :root[data-theme="light"] .fh-hero {
                background: linear-gradient(145deg, #eff6ff 0%, #ffffff 55%, #f5f3ff 100%);
                border-color: #93c5fd;
            }
            .fh-toolbar {
                background: var(--bg-card); border: 1px solid var(--border-subtle);
                border-radius: 15px; padding: 14px 16px; margin-bottom: 14px;
                display: flex; flex-direction: column; gap: 10px;
            }
            .fh-chip-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
            .fh-chip {
                padding: 6px 12px; border-radius: 999px; font-size: 12px; font-weight: 800;
                border: 1.5px solid var(--border-strong); background: var(--bg-elevated);
                color: var(--text-secondary); cursor: pointer; font-family: inherit; transition: 0.14s ease;
            }
            .fh-chip.active {
                background: var(--accent-primary); color: var(--accent-on-primary); border-color: var(--accent-primary);
            }
            .fh-chapter-box {
                background: var(--bg-card); border: 1px solid var(--border-subtle);
                border-radius: 16px; padding: 16px 18px; margin-bottom: 14px; box-shadow: var(--shadow-card);
            }
            .fh-cards-grid {
                display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 10px; margin-top: 12px;
            }
            .fh-formula-card {
                background: var(--bg-elevated); border: 1px solid var(--border-subtle);
                border-left: 4px solid #38bdf8; border-radius: 12px; padding: 12px 14px;
                display: flex; flex-direction: column; justify-content: space-between; gap: 8px;
            }
            .fh-blur-body {
                filter: blur(7px); user-select: none; cursor: pointer; transition: filter 0.18s ease;
            }
            .fh-blur-body.revealed { filter: none; user-select: text; }
            .fh-btn {
                border-radius: 9px; padding: 7px 12px; font-size: 12px; font-weight: 800;
                border: 1px solid var(--border-strong); background: var(--bg-elevated);
                color: var(--text-primary); cursor: pointer; font-family: inherit;
                display: inline-flex; align-items: center; justify-content: center; gap: 5px;
            }
            .fh-btn-primary {
                background: var(--accent-primary); color: var(--accent-on-primary); border-color: var(--accent-primary);
            }
            @media (max-width: 720px) {
                #mcqsFormulaHubRoot { padding-bottom: 96px; }
                .fh-hero, .fh-chapter-box { padding: 14px; }
                .fh-cards-grid { grid-template-columns: 1fr; }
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

    function _extractSubject(pathStr) {
        const parts = String(pathStr || '').split(' > ').map(s => s.replace(/^\d+\.\s*/, '').trim()).filter(Boolean);
        const wrappers = new Set(['mcqs practice', 'mcq practice', 'mock test', 'practice paper', 'pyqs', 'pyq']);
        if (parts.length >= 3 && wrappers.has(parts[1].toLowerCase())) return parts[2];
        if (parts.length >= 2) return parts[1];
        return 'General';
    }

    function _extractChapterTitle(pathStr) {
        const parts = String(pathStr || '').split(' > ').map(s => s.replace(/^\d+\.\s*/, '').trim()).filter(Boolean);
        return parts[parts.length - 1] || pathStr;
    }

    async function render() {
        _injectCss();
        const mc = document.getElementById('dynamic-content');
        const fh = window.McqsFormulaHub;
        if (!mc || !fh) return;
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = 'Home / Formula & High-Yield Cheat-Sheet Hub';

        const exams = _getActiveExams();
        if (!exams.length) {
            mc.innerHTML = `<div id="mcqsFormulaHubRoot"><div class="fh-hero" style="text-align:center;"><h2>No Exams Found</h2></div></div>`;
            return;
        }
        if (!_ui.examKey || !exams.some(e => e.examKey === _ui.examKey)) {
            _ui.examKey = exams[0].examKey;
            _ui.subjectFilter = 'ALL';
        }

        const activeExamObj = exams.find(e => e.examKey === _ui.examKey) || exams[0];
        const sheetsMap = await fh.loadExamPack(_ui.examKey, false);
        const allSheets = Object.values(sheetsMap || {}).filter(s => s && Array.isArray(s.cards) && s.cards.length > 0);
        allSheets.sort((a, b) => String(a.path || '').localeCompare(String(b.path || ''), undefined, { numeric: true, sensitivity: 'base' }));

        const subjects = Array.from(new Set(allSheets.map(s => _extractSubject(s.path)))).sort();
        if (_ui.subjectFilter !== 'ALL' && !subjects.includes(_ui.subjectFilter)) _ui.subjectFilter = 'ALL';

        const qLow = _ui.searchQuery.trim().toLowerCase();
        const filteredSheets = [];
        let totalMatchedCards = 0;

        allSheets.forEach(sheet => {
            const subj = _extractSubject(sheet.path);
            if (_ui.subjectFilter !== 'ALL' && subj !== _ui.subjectFilter) return;

            const chapTitle = _extractChapterTitle(sheet.path);
            const matchedCards = sheet.cards.filter(card => {
                if (_ui.tagFilter !== 'ALL' && (card.tag || 'formula') !== _ui.tagFilter) return false;
                if (qLow) {
                    const hay = `${chapTitle} ${subj} ${card.title || ''} ${card.body || ''}`.toLowerCase();
                    if (!hay.includes(qLow)) return false;
                }
                return true;
            });

            if (matchedCards.length > 0) {
                totalMatchedCards += matchedCards.length;
                filteredSheets.push({ ...sheet, subject: subj, chapterTitle: chapTitle, matchedCards });
            }
        });

        const examTabsHtml = exams.map(ex => {
            const escK = ex.examKey.replace(/'/g, "\\'");
            return `<button type="button" class="fh-chip ${_ui.examKey === ex.examKey ? 'active' : ''}" onclick="window.McqsFormulaHubPage.setExam('${escK}')">${_esc(ex.displayName)}</button>`;
        }).join('');

        const tagChipsHtml = [
            `<button type="button" class="fh-chip ${_ui.tagFilter === 'ALL' ? 'active' : ''}" onclick="window.McqsFormulaHubPage.setTag('ALL')">All Types</button>`,
            ...fh.TAGS.map(t => `<button type="button" class="fh-chip ${_ui.tagFilter === t.id ? 'active' : ''}" onclick="window.McqsFormulaHubPage.setTag('${t.id}')">${t.icon} ${t.label}</button>`)
        ].join('');

        const sheetsHtml = filteredSheets.map((sh, sIdx) => {
            const encPath = encodeURIComponent(sh.path);
            const cardsHtml = sh.matchedCards.map((c, cIdx) => {
                const tagMeta = fh.getTagMeta(c.tag);
                const cardDomId = `fhHubCard_${sIdx}_${cIdx}`;
                const bodyHtml = typeof window.sanitizeHtml === 'function' ? window.sanitizeHtml(c.body || '') : (c.body || '');
                return `
                    <article class="fh-formula-card" style="border-left-color:${tagMeta.color};">
                        <div>
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
                                <span style="font-size:10px; font-weight:900; padding:2px 8px; border-radius:999px; background:${tagMeta.bg}; color:${tagMeta.color}; border:1px solid ${tagMeta.border};">${tagMeta.icon} ${tagMeta.label}</span>
                                <button type="button" onclick="if(window.McqsVoiceTTS) window.McqsVoiceTTS.toggleElement('${cardDomId}', this, '${_esc(c.title || 'Formula').replace(/'/g, "\\'")}')" style="background:var(--bg-card); border:1px solid var(--border-strong); color:var(--text-secondary); border-radius:999px; padding:2px 8px; font-size:10.5px; font-weight:800; cursor:pointer; font-family:inherit;">🔊</button>
                            </div>
                            <div id="${cardDomId}" class="fh-math-target">
                                <div style="font-size:13.5px; font-weight:900; color:var(--text-primary); margin-bottom:5px;">${_esc(c.title || 'Key Formula')}</div>
                                <div class="${_ui.recallBlur ? 'fh-blur-body' : ''}" onclick="if(this.classList.contains('fh-blur-body')) this.classList.toggle('revealed');" style="font-size:13.5px; line-height:1.65; color:var(--text-primary);">${bodyHtml}</div>
                            </div>
                        </div>
                    </article>
                `;
            }).join('');

            return `
                <section class="fh-chapter-box">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding-bottom:10px; border-bottom:1px solid var(--border-subtle);">
                        <div>
                            <div style="font-size:11px; font-weight:800; color:var(--accent-primary); text-transform:uppercase;">${_esc(sh.subject)} • ${sh.matchedCards.length} High-Yield Card${sh.matchedCards.length === 1 ? '' : 's'}</div>
                            <h2 style="margin:2px 0 0 0; font-size:17px; font-weight:900;">📐 ${_esc(sh.chapterTitle)}</h2>
                        </div>
                        <div style="display:flex; gap:7px; flex-wrap:wrap;">
                            <button type="button" class="fh-btn" onclick="window.McqsFormulaHub.openChapterSheetModal('${encPath}')">⏱️ 3-Min Skim</button>
                            <button type="button" class="fh-btn fh-btn-primary" onclick="window.McqsFormulaHubPage.practiceChapter('${encPath}')">🚀 Practice MCQs &rarr;</button>
                        </div>
                    </div>
                    <div class="fh-cards-grid">${cardsHtml}</div>
                </section>
            `;
        }).join('');

        const emptyHtml = `
            <div class="fh-toolbar" style="text-align:center; padding:36px 18px;">
                <div style="font-size:42px; margin-bottom:8px;">📐</div>
                <h3 style="margin:0 0 6px 0; font-size:17px; font-weight:900;">${allSheets.length === 0 ? `No Formula Sheets Added for ${_esc(activeExamObj.displayName)} Yet` : 'No Matching Formulas Found'}</h3>
                <p style="margin:0 auto 14px auto; max-width:460px; font-size:13px; color:var(--text-secondary); line-height:1.55;">
                    ${allSheets.length === 0
                        ? 'Formula & High-Yield Cheat-Sheet Cards published from the Admin Panel will appear here and inside every chapter automatically.'
                        : 'Try clearing your search keyword or switching filter chips above.'}
                </p>
                ${allSheets.length > 0 ? `<button type="button" class="fh-btn fh-btn-primary" style="margin:0 auto;" onclick="window.McqsFormulaHubPage.resetFilters()">🔄 Reset Filters</button>` : `<button type="button" class="fh-btn fh-btn-primary" style="margin:0 auto;" onclick="goHome()">🏠 Explore Chapters</button>`}
            </div>
        `;

        mc.innerHTML = `
            <div id="mcqsFormulaHubRoot" class="page-transition">
                <header class="fh-hero">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px;">
                        <div>
                            <div style="font-size:11px; font-weight:900; color:#38bdf8; text-transform:uppercase; letter-spacing:0.5px;">📐 3-Minute Pre-Quiz Rapid Revision</div>
                            <h1 style="margin:3px 0 4px 0; font-size:clamp(20px, 2.7vw, 27px); font-weight:900;">Formula &amp; High-Yield Cheat-Sheet Hub</h1>
                            <div style="font-size:12.5px; color:var(--text-secondary);">Skim crisp formulas, NCERT lines, reactions &amp; mnemonics before starting chapter MCQs.</div>
                        </div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <button type="button" class="fh-btn ${_ui.recallBlur ? 'fh-btn-primary' : ''}" onclick="window.McqsFormulaHubPage.toggleRecallBlur()">${_ui.recallBlur ? '👁️ Show All Formulas' : '🙈 Active Recall Blur'}</button>
                            <button type="button" class="fh-btn" onclick="goHome()">❮ Home</button>
                        </div>
                    </div>

                    <div class="fh-chip-row" style="margin-top:12px;">${examTabsHtml}</div>
                </header>

                <section class="fh-toolbar">
                    ${subjects.length > 0 ? `
                        <div class="fh-chip-row">
                            <span style="font-size:11px; font-weight:900; color:var(--text-secondary); margin-right:4px;">SUBJECT:</span>
                            <button type="button" class="fh-chip ${_ui.subjectFilter === 'ALL' ? 'active' : ''}" onclick="window.McqsFormulaHubPage.setSubject('ALL')">All (${allSheets.length} Chaps)</button>
                            ${subjects.map(s => `<button type="button" class="fh-chip ${_ui.subjectFilter === s ? 'active' : ''}" onclick="window.McqsFormulaHubPage.setSubject('${s.replace(/'/g, "\\'")}')">${_esc(s)}</button>`).join('')}
                        </div>
                    ` : ''}
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                        <div class="fh-chip-row">${tagChipsHtml}</div>
                        <input type="text" value="${_esc(_ui.searchQuery)}" placeholder="🔍 Search formula, law, mnemonic..." oninput="window.McqsFormulaHubPage.setSearch(this.value)" style="padding:7px 12px; border-radius:9px; border:1px solid var(--border-strong); background:var(--bg-elevated); color:var(--text-primary); font-size:12.5px; min-width:210px; margin:0;">
                    </div>
                    ${totalMatchedCards > 0 ? `<div style="font-size:11.5px; color:var(--text-secondary);">Showing <b>${totalMatchedCards}</b> card${totalMatchedCards === 1 ? '' : 's'} across <b>${filteredSheets.length}</b> chapter${filteredSheets.length === 1 ? '' : 's'}${_ui.recallBlur ? ' • <b>Recall Blur ON:</b> tap any blurred formula to reveal!' : ''}</div>` : ''}
                </section>

                <div>${filteredSheets.length > 0 ? sheetsHtml : emptyHtml}</div>
            </div>
        `;

        if (typeof renderMathInElement === 'function') {
            document.querySelectorAll('#mcqsFormulaHubRoot .fh-math-target').forEach(el => {
                try { renderMathInElement(el, { delimiters: MATH_DELIMS, throwOnError: false }); } catch (e) {}
            });
        }
        if (typeof window.__mcqsSyncQuizAndAntiCheatState === 'function') window.__mcqsSyncQuizAndAntiCheatState();
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
    }

    window.McqsFormulaHubPage = {
        __version: '7.3.0',
        mountRoute: async (examOverride = '') => {
            if (examOverride) _ui.examKey = examOverride;
            if (window.McqsFormulaHub && typeof window.McqsFormulaHub.fetchIndex === 'function') {
                await window.McqsFormulaHub.fetchIndex(false);
            }
            render();
        },
        setExam: (ex) => { _ui.examKey = ex; _ui.subjectFilter = 'ALL'; render(); },
        setSubject: (s) => { _ui.subjectFilter = s; render(); },
        setTag: (t) => { _ui.tagFilter = t; render(); },
        setSearch: (q) => { _ui.searchQuery = q; render(); },
        toggleRecallBlur: () => { _ui.recallBlur = !_ui.recallBlur; render(); },
        resetFilters: () => { _ui.subjectFilter = 'ALL'; _ui.tagFilter = 'ALL'; _ui.searchQuery = ''; render(); },
        practiceChapter: (encPath) => {
            const p = decodeURIComponent(encPath || '');
            const parts = p.split(' > ').filter(Boolean);
            if (parts.length && typeof jumpToSection === 'function') jumpToSection(parts);
        }
    };
})();