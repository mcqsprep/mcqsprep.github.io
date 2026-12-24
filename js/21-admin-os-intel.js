// ==========================================
// 21. MCQsPrep ADMIN OS 2050 — MILESTONE 4: CONTENT INTELLIGENCE & OPS AUTOMATION
//     1. Content Gap Radar & Study Assets Coverage Heatmap (/admin-panel -> intel)
//     2. 1-Click MCQ-to-Flashcard Extractor (Zero AI Quota Needed)
//     3. Live AITS Event Cloner, Auto-Bell Broadcast & Official Rank List CSV Export
//     4. Registered Students & Date-Wise Traffic CSV Exporters
//     (Lazy-loaded strictly inside Admin — 0 KB for Students)
// ==========================================
(function initMcqsAdminOsIntelV4() {
    if (window.McqsAdminOSIntel && window.McqsAdminOSIntel.__version === '2050.4.0') return;

    const _st = {
        examKey: '',
        filter: 'all', // 'all' | 'critical' | 'thin_mcq' | 'no_formula' | 'no_fc' | 'complete'
        search: '',
        rows: [],
        loading: false,
        fcExamCache: new Map(), // examKey -> { fetchedAt, items }
        extractorItems: [],
        extractorSelected: new Set(),
        aitsEventsById: new Map()
    };

    function _esc(s) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(s);
        return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _stripHtml(s) {
        return String(s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/\s+/g, ' ').trim();
    }

    function _normPath(p) {
        return String(p || '')
            .split(' > ')
            .map(s => s.replace(/^\d+\.\s*/, '').trim().toLowerCase())
            .filter(Boolean)
            .join(' > ');
    }

    function _csvCell(val) {
        const str = String(val ?? '').replace(/\r?\n/g, ' ').trim();
        return `"${str.replace(/"/g, '""')}"`;
    }

    function _downloadCsv(filename, headers, rowsArr) {
        const lines = [headers.map(_csvCell).join(',')];
        rowsArr.forEach(r => lines.push(r.map(_csvCell).join(',')));
        const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1800);
    }

    function _injectCss() {
        if (document.getElementById('mcqs-admin-os-intel-css')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-admin-os-intel-css';
        st.textContent = `
            .aosi-card {
                background: linear-gradient(155deg, rgba(20, 26, 42, 0.96), rgba(11, 15, 25, 0.99));
                border: 1px solid rgba(148, 163, 184, 0.16);
                border-radius: 15px;
                padding: 16px 18px;
                margin-bottom: 14px;
                box-shadow: 0 10px 28px rgba(0, 0, 0, 0.42);
                box-sizing: border-box;
            }
            .aosi-kpi-row {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(155px, 1fr));
                gap: 10px;
                margin-bottom: 14px;
            }
            .aosi-kpi {
                background: #0b101d;
                border: 1px solid rgba(148, 163, 184, 0.15);
                border-left: 4px solid #38bdf8;
                border-radius: 12px;
                padding: 11px 13px;
            }
            .aosi-heat-pill {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                min-width: 44px;
                padding: 3px 9px;
                border-radius: 999px;
                font-size: 11.5px;
                font-weight: 900;
            }
            .aosi-heat-zero { background: rgba(239, 68, 68, 0.18); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.45); }
            .aosi-heat-low  { background: rgba(245, 158, 11, 0.18); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.45); }
            .aosi-heat-good { background: rgba(16, 185, 129, 0.16); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.42); }
            .aosi-heat-info { background: rgba(56, 189, 248, 0.16); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.42); }
            .aosi-heat-purp { background: rgba(168, 85, 247, 0.16); color: #c084fc; border: 1px solid rgba(168, 85, 247, 0.42); }
            .aosi-modal-overlay {
                display: none;
                position: fixed;
                inset: 0;
                background: rgba(4, 7, 15, 0.82);
                backdrop-filter: blur(7px);
                z-index: 99996;
                align-items: center;
                justify-content: center;
                padding: 16px;
                box-sizing: border-box;
            }
            .aosi-modal-overlay.open { display: flex; }
            .aosi-modal-box {
                width: 100%;
                max-width: 760px;
                max-height: 86vh;
                display: flex;
                flex-direction: column;
                background: #0d1322;
                border: 1.5px solid rgba(168, 85, 247, 0.55);
                border-radius: 16px;
                padding: 18px;
                box-shadow: 0 24px 64px rgba(0, 0, 0, 0.85);
                color: #f8fafc;
                box-sizing: border-box;
            }
        `;
        document.head.appendChild(st);
    }

    // =========================================================================
    // 1. 📡 CONTENT GAP RADAR & STUDY ASSETS COVERAGE HEATMAP
    // =========================================================================
    async function _loadFlashcardsForExam(examKey, force = false) {
        const cached = _st.fcExamCache.get(examKey);
        if (!force && cached && (Date.now() - cached.fetchedAt) < 5 * 60 * 1000) return cached.items;

        const items = [];
        try {
            // Try 1-read flashcard_packs first
            const packSnap = await db.collection('flashcard_packs').get();
            if (!packSnap.empty) {
                packSnap.forEach(doc => {
                    const arr = doc.data()?.items;
                    if (Array.isArray(arr)) {
                        arr.forEach(fc => {
                            const p = String(fc?.path || '').trim();
                            if (p === examKey || p.startsWith(examKey + ' > ')) items.push(fc);
                        });
                    }
                });
            } else {
                const snap = await db.collection('flashcards')
                    .where('path', '>=', examKey)
                    .where('path', '<=', examKey + '\uf8ff')
                    .limit(400)
                    .get();
                snap.forEach(doc => items.push({ id: doc.id, ...doc.data() }));
            }
        } catch (e) {}

        _st.fcExamCache.set(examKey, { fetchedAt: Date.now(), items });
        return items;
    }

    async function _buildGapRowsForExam(examKey, force = false) {
        if (!examKey) return [];
        if (window.McqsSyllabusPriority) await window.McqsSyllabusPriority.fetchFromCloud(false);
        if (window.McqsFormulaHub) await window.McqsFormulaHub.fetchIndex(false);

        const [examMcqs, examFcs] = await Promise.all([
            typeof window.getFastExamPoolForTools === 'function' ? window.getFastExamPoolForTools(examKey, 1200) : Promise.resolve([]),
            _loadFlashcardsForExam(examKey, force)
        ]);

        // Index MCQs & Flashcards by normalized path prefixes for O(1) chapter lookups
        const mcqByNormPrefix = new Map();
        const mcqMissingExpByNorm = new Map();
        const seenStemByNorm = new Map();

        (examMcqs || []).forEach(q => {
            const norm = _normPath(q.path || '');
            if (!norm) return;
            const segs = norm.split(' > ');
            const stem = _stripHtml(q.rawQuestionText || q.question || q.id).toLowerCase().slice(0, 90);
            const noExp = _stripHtml(q.explanation || '').length <= 3;

            for (let i = 1; i <= segs.length; i++) {
                const pref = segs.slice(0, i).join(' > ');
                if (!seenStemByNorm.has(pref)) seenStemByNorm.set(pref, new Set());
                const sSet = seenStemByNorm.get(pref);
                if (!sSet.has(stem)) {
                    sSet.add(stem);
                    mcqByNormPrefix.set(pref, (mcqByNormPrefix.get(pref) || 0) + 1);
                    if (noExp) mcqMissingExpByNorm.set(pref, (mcqMissingExpByNorm.get(pref) || 0) + 1);
                }
            }
        });

        const fcByNormPrefix = new Map();
        (examFcs || []).forEach(fc => {
            const norm = _normPath(fc.path || '');
            if (!norm) return;
            const segs = norm.split(' > ');
            for (let i = 1; i <= segs.length; i++) {
                const pref = segs.slice(0, i).join(' > ');
                fcByNormPrefix.set(pref, (fcByNormPrefix.get(pref) || 0) + 1);
            }
        });

        const catalog = typeof buildCwCatalogForExam === 'function' ? buildCwCatalogForExam(examKey, true) : [];
        const rows = [];

        catalog.forEach(subj => {
            const chaps = (Array.isArray(subj.chapters) && subj.chapters.length > 0)
                ? subj.chapters
                : [{ label: `All ${subj.label}`, fullPath: subj.fullPath }];

            chaps.forEach(ch => {
                const norm = _normPath(ch.fullPath);
                const prio = window.McqsSyllabusPriority ? window.McqsSyllabusPriority.getPriority(ch.fullPath) : null;
                const mcqCount = mcqByNormPrefix.get(norm) || 0;
                const missingExpCount = mcqMissingExpByNorm.get(norm) || 0;
                const formulaCount = window.McqsFormulaHub ? window.McqsFormulaHub.getSheetCountForPath(ch.fullPath) : 0;
                const fcCount = fcByNormPrefix.get(norm) || 0;

                // Readiness Score (0-100): 60% MCQs (target 25), 25% Formulas (target 3), 15% Flashcards (target 3)
                const rMcq = Math.min(1, mcqCount / 25) * 60;
                const rFm = Math.min(1, formulaCount / 3) * 25;
                const rFc = Math.min(1, fcCount / 3) * 15;
                const readiness = Math.round(rMcq + rFm + rFc);
                const isCriticalGap = (prio?.tier === 'A' && mcqCount < 15);

                rows.push({
                    subject: subj.label,
                    chapter: ch.label,
                    fullPath: ch.fullPath,
                    pathArr: ch.fullPath.split(' > ').filter(Boolean),
                    tier: prio?.tier || '',
                    note: prio?.note || '',
                    mcqCount,
                    missingExpCount,
                    formulaCount,
                    fcCount,
                    readiness,
                    isCriticalGap
                });
            });
        });

        // Sort: Critical Priority-A Gaps first -> Priority A -> lowest MCQ count -> alphabetical
        const tierOrder = { A: 0, B: 1, C: 2, '': 3 };
        rows.sort((a, b) => {
            if (a.isCriticalGap !== b.isCriticalGap) return a.isCriticalGap ? -1 : 1;
            const tDiff = (tierOrder[a.tier] ?? 3) - (tierOrder[b.tier] ?? 3);
            if (tDiff !== 0) return tDiff;
            if (a.mcqCount !== b.mcqCount) return a.mcqCount - b.mcqCount;
            return a.chapter.localeCompare(b.chapter, undefined, { numeric: true, sensitivity: 'base' });
        });

        return rows;
    }

    function _getFilteredGapRows() {
        const q = _st.search.trim().toLowerCase();
        return _st.rows.filter(r => {
            if (_st.filter === 'critical' && !r.isCriticalGap) return false;
            if (_st.filter === 'thin_mcq' && r.mcqCount >= 15) return false;
            if (_st.filter === 'no_formula' && r.formulaCount > 0) return false;
            if (_st.filter === 'no_fc' && r.fcCount > 0) return false;
            if (_st.filter === 'complete' && (r.mcqCount < 15 || r.formulaCount === 0)) return false;
            if (q && !`${r.subject} ${r.chapter} ${r.tier}`.toLowerCase().includes(q)) return false;
            return true;
        });
    }

    function _renderIntelTableDom() {
        const kpiEl = document.getElementById('aosiKpiMount');
        const chipEl = document.getElementById('aosiChipsMount');
        const bodyEl = document.getElementById('aosiTableMount');
        if (!bodyEl) return;

        const all = _st.rows;
        const total = all.length;
        const totalMcqs = all.reduce((s, r) => s + r.mcqCount, 0);
        const criticalCnt = all.filter(r => r.isCriticalGap).length;
        const thinCnt = all.filter(r => r.mcqCount < 15).length;
        const noFmCnt = all.filter(r => r.formulaCount === 0).length;
        const noFcCnt = all.filter(r => r.fcCount === 0).length;
        const completeCnt = all.filter(r => r.mcqCount >= 15 && r.formulaCount > 0).length;
        const fmPct = total > 0 ? Math.round(((total - noFmCnt) / total) * 100) : 0;
        const fcPct = total > 0 ? Math.round(((total - noFcCnt) / total) * 100) : 0;

        if (kpiEl) {
            kpiEl.innerHTML = `
                <div class="aosi-kpi" style="border-left-color:#38bdf8;">
                    <div style="font-size:10px; font-weight:800; color:#94a3b8; text-transform:uppercase;">📚 Syllabus Scope</div>
                    <div style="font-size:22px; font-weight:900; color:#fff; margin-top:3px;">${total} <small style="font-size:11px; color:#94a3b8;">Chapters</small></div>
                    <div style="font-size:11px; color:#38bdf8;">${totalMcqs.toLocaleString('en-IN')} Unique MCQs</div>
                </div>
                <div class="aosi-kpi" style="border-left-color:${criticalCnt > 0 ? '#ef4444' : '#10b981'};">
                    <div style="font-size:10px; font-weight:800; color:#94a3b8; text-transform:uppercase;">🚨 Priority-A Gaps</div>
                    <div style="font-size:22px; font-weight:900; color:${criticalCnt > 0 ? '#f87171' : '#34d399'}; margin-top:3px;">${criticalCnt}</div>
                    <div style="font-size:11px; color:#94a3b8;">High-yield &lt;15 MCQs</div>
                </div>
                <div class="aosi-kpi" style="border-left-color:#fdb813;">
                    <div style="font-size:10px; font-weight:800; color:#94a3b8; text-transform:uppercase;">📉 Thin Chapters</div>
                    <div style="font-size:22px; font-weight:900; color:#fdb813; margin-top:3px;">${thinCnt}</div>
                    <div style="font-size:11px; color:#94a3b8;">Under 15 MCQs</div>
                </div>
                <div class="aosi-kpi" style="border-left-color:#38bdf8;">
                    <div style="font-size:10px; font-weight:800; color:#94a3b8; text-transform:uppercase;">📐 Formula Coverage</div>
                    <div style="font-size:22px; font-weight:900; color:#38bdf8; margin-top:3px;">${fmPct}%</div>
                    <div style="font-size:11px; color:#94a3b8;">${total - noFmCnt}/${total} chapters covered</div>
                </div>
                <div class="aosi-kpi" style="border-left-color:#c084fc;">
                    <div style="font-size:10px; font-weight:800; color:#94a3b8; text-transform:uppercase;">🃏 Flashcard Coverage</div>
                    <div style="font-size:22px; font-weight:900; color:#c084fc; margin-top:3px;">${fcPct}%</div>
                    <div style="font-size:11px; color:#94a3b8;">${total - noFcCnt}/${total} chapters covered</div>
                </div>
            `;
        }

        if (chipEl) {
            const chips = [
                { id: 'all', lbl: `All (${total})` },
                { id: 'critical', lbl: `🚨 Priority-A Gaps (${criticalCnt})` },
                { id: 'thin_mcq', lbl: `📉 <15 MCQs (${thinCnt})` },
                { id: 'no_formula', lbl: `📐 0 Formulas (${noFmCnt})` },
                { id: 'no_fc', lbl: `🃏 0 Flashcards (${noFcCnt})` },
                { id: 'complete', lbl: `✅ Ready (${completeCnt})` }
            ];
            chipEl.innerHTML = chips.map(c =>
                `<button type="button" class="aosp-chip ${_st.filter === c.id ? 'active' : ''}" onclick="window.McqsAdminOSIntel._setFilter('${c.id}')">${c.lbl}</button>`
            ).join('');
        }

        const filtered = _getFilteredGapRows();
        if (!filtered.length) {
            bodyEl.innerHTML = `<div style="text-align:center; padding:34px; color:#34d399; font-weight:800; border:1px dashed #263147; border-radius:12px;">✅ Zero chapters match this gap filter — great coverage!</div>`;
            return;
        }

        const rowsHtml = filtered.map(r => {
            const encArr = encodeURIComponent(JSON.stringify(r.pathArr));
            const encPath = encodeURIComponent(r.fullPath);
            const prioPill = r.tier === 'A'
                ? `<span class="aosp-mini-tag" style="background:rgba(239,68,68,0.2); color:#f87171;">🔥 P-A</span>`
                : (r.tier === 'B'
                    ? `<span class="aosp-mini-tag" style="background:rgba(245,158,11,0.2); color:#fbbf24;">⚡ P-B</span>`
                    : (r.tier === 'C'
                        ? `<span class="aosp-mini-tag" style="background:rgba(56,189,248,0.18); color:#38bdf8;">📌 P-C</span>`
                        : `<span style="color:#64748b; font-size:11px;">—</span>`));

            const mcqCls = r.mcqCount === 0 ? 'aosi-heat-zero' : (r.mcqCount < 15 ? 'aosi-heat-low' : 'aosi-heat-good');
            const fmCls = r.formulaCount === 0 ? 'aosi-heat-zero' : 'aosi-heat-info';
            const fcCls = r.fcCount === 0 ? 'aosi-heat-zero' : 'aosi-heat-purp';

            return `
                <tr style="${r.isCriticalGap ? 'background:rgba(239,68,68,0.06);' : ''}">
                    <td style="min-width:230px;">
                        <div style="font-size:10.5px; color:#94a3b8; font-weight:700;">${_esc(r.subject)}</div>
                        <div style="font-size:13px; font-weight:800; color:#fff;">${_esc(r.chapter)}</div>
                        ${r.missingExpCount > 0 ? `<div style="font-size:10px; color:#fbbf24; margin-top:2px;">⚠️ ${r.missingExpCount} missing explanation</div>` : ''}
                    </td>
                    <td style="white-space:nowrap;">${prioPill}</td>
                    <td><span class="aosi-heat-pill ${mcqCls}">${r.mcqCount}</span></td>
                    <td><span class="aosi-heat-pill ${fmCls}">${r.formulaCount}</span></td>
                    <td><span class="aosi-heat-pill ${fcCls}">${r.fcCount}</span></td>
                    <td style="min-width:95px;">
                        <div style="font-size:11px; font-weight:900; color:${r.readiness >= 75 ? '#34d399' : (r.readiness >= 40 ? '#fbbf24' : '#f87171')};">${r.readiness}%</div>
                        <div style="width:100%; height:5px; background:#1e293b; border-radius:999px; overflow:hidden; margin-top:3px;">
                            <div style="width:${r.readiness}%; height:100%; background:${r.readiness >= 75 ? '#10b981' : (r.readiness >= 40 ? '#fdb813' : '#ef4444')};"></div>
                        </div>
                    </td>
                    <td style="white-space:nowrap;">
                        <div style="display:flex; gap:5px;">
                            <button type="button" class="aosp-btn" style="padding:4px 8px; font-size:11px; color:#34d399;" onclick="window.McqsAdminOS.jumpUploadTo('${encArr}')" title="Upload MCQs">➕</button>
                            <button type="button" class="aosp-btn" style="padding:4px 8px; font-size:11px; color:#38bdf8;" onclick="window.McqsAdminOS.jumpFormulaTo('${encArr}')" title="Edit Formula Sheet">📐</button>
                            <button type="button" class="aosp-btn" style="padding:4px 8px; font-size:11px; color:#c084fc;" onclick="window.McqsAdminOSIntel.openMcqToFlashcardExtractor('${encPath}')" title="Extract Flashcards from Chapter MCQs">⚡🃏</button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        bodyEl.innerHTML = `
            <div class="aosp-table-wrap">
                <table class="aosp-table">
                    <thead>
                        <tr>
                            <th>Subject &amp; Chapter</th>
                            <th>Priority</th>
                            <th>MCQs</th>
                            <th>Formulas</th>
                            <th>Flashcards</th>
                            <th>Readiness</th>
                            <th>Quick Fix</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
        `;
    }

    async function renderContentIntelligence(force = false) {
        _injectCss();
        const mount = document.getElementById('admin-intel-view');
        if (!mount) return;

        const exams = typeof getMergedChildKeysAtPath === 'function' ? getMergedChildKeysAtPath([]) : [];
        if (!_st.examKey || !exams.includes(_st.examKey)) {
            _st.examKey = exams[0] || '';
        }

        mount.innerHTML = `
            <div class="aosi-card">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
                    <div>
                        <h3 style="margin:0; font-size:17px; color:#fff;">📡 Content Gap Radar &amp; Study Assets Coverage Heatmap</h3>
                        <span style="font-size:12px; color:#94a3b8;">Pinpoint Priority-A chapters with thin MCQs, missing Formula Sheets, or 0 Flashcards — then fix them in 1 click.</span>
                    </div>
                    <div style="display:flex; gap:7px; flex-wrap:wrap; align-items:center;">
                        <select id="aosiExamSel" class="input-field" style="width:auto; min-width:170px; margin:0; padding:7px 10px; font-size:12.5px;" onchange="window.McqsAdminOSIntel._setExam(this.value)">
                            ${exams.map(k => `<option value="${_esc(k)}" ${k === _st.examKey ? 'selected' : ''}>${_esc(k.replace(/^\d+\.\s*/, ''))}</option>`).join('')}
                        </select>
                        <input type="text" class="input-field" value="${_esc(_st.search)}" placeholder="🔍 Filter chapter..." oninput="window.McqsAdminOSIntel._setSearch(this.value)" style="width:175px; margin:0; padding:7px 10px; font-size:12.5px;">
                        <button type="button" class="aosp-btn" onclick="window.McqsAdminOSIntel.renderContentIntelligence(true)">🔄 Rescan</button>
                        <button type="button" class="aosp-btn aosp-btn-gold" onclick="window.McqsAdminOSIntel.exportCoverageCsv()">⬇️ Audit CSV</button>
                    </div>
                </div>

                <div id="aosiKpiMount" class="aosi-kpi-row"></div>
                <div id="aosiChipsMount" class="aosp-chip-bar"></div>
                <div id="aosiTableMount"><div style="text-align:center; padding:32px; color:#fdb813; font-weight:800;">📡 Scanning Exam Coverage Matrix...</div></div>
            </div>
        `;

        _st.loading = true;
        _st.rows = await _buildGapRowsForExam(_st.examKey, force);
        _st.loading = false;
        _renderIntelTableDom();
    }

    function exportCoverageCsv() {
        const rows = _getFilteredGapRows();
        if (!rows.length) return showNotification('⚠️ No chapter rows to export.');
        const headers = ['Exam', 'Subject', 'Chapter', 'Priority Tier', 'Weightage Note', 'MCQs Count', 'Missing Exp', 'Formula Cards', 'Flashcards', 'Readiness %', 'Full Path'];
        const data = rows.map(r => [
            _st.examKey.replace(/^\d+\.\s*/, ''), r.subject, r.chapter, r.tier || '-', r.note || '',
            r.mcqCount, r.missingExpCount, r.formulaCount, r.fcCount, r.readiness, r.fullPath
        ]);
        const slug = _st.examKey.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        _downloadCsv(`mcqsprep-coverage-audit-${slug}-${new Date().toISOString().slice(0, 10)}.csv`, headers, data);
        showNotification(`⬇️ Exported ${rows.length}-chapter Coverage Audit CSV!`);
    }

    // =========================================================================
    // 2. ⚡ 1-CLICK MCQ-TO-FLASHCARD EXTRACTOR (ZERO AI QUOTA NEEDED)
    // =========================================================================
    async function openMcqToFlashcardExtractor(encodedOrRawPath = '') {
        _injectCss();
        let targetPath = String(encodedOrRawPath || '');
        try { targetPath = decodeURIComponent(targetPath); } catch (e) {}
        if (!targetPath && Array.isArray(adminFcPickPath) && adminFcPickPath.length > 0) {
            targetPath = adminFcPickPath.join(' > ');
        }
        if (!targetPath) {
            return showNotification('⚠️ Select an Exam / Subject / Chapter path first.');
        }

        let modal = document.getElementById('aosiMcqExtractModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'aosiMcqExtractModal';
            modal.className = 'aosi-modal-overlay';
            modal.addEventListener('click', () => modal.classList.remove('open'));
            document.body.appendChild(modal);
        }

        modal.innerHTML = `<div class="aosi-modal-box" onclick="event.stopPropagation()"><div style="text-align:center; padding:42px; color:#c084fc; font-weight:800;">⚡ Scanning MCQs in ${_esc(targetPath)}...</div></div>`;
        modal.classList.add('open');

        try {
            const rootExam = targetPath.split(' > ')[0];
            let pool = typeof window.getFastExamPoolForTools === 'function'
                ? await window.getFastExamPoolForTools(rootExam, 600)
                : [];
            const normTarget = _normPath(targetPath);
            let matched = (pool || []).filter(q => {
                if (!q || (q.type && q.type !== 'mcq') || q.fileUrl) return false;
                const np = _normPath(q.path || '');
                return np === normTarget || np.startsWith(normTarget + ' > ');
            });

            if (!matched.length && typeof db !== 'undefined') {
                const snap = await db.collection('content')
                    .where('path', '>=', targetPath)
                    .where('path', '<=', targetPath + '\uf8ff')
                    .limit(120)
                    .get();
                snap.forEach(doc => {
                    const d = doc.data();
                    if (!d.type || d.type === 'mcq') matched.push({ id: doc.id, ...d });
                });
            }

            // Convert clean, non-table, non-image MCQs into crisp Front -> Back flashcards
            const seen = new Set();
            const cards = [];
            matched.forEach(q => {
                const front = _stripHtml(q.rawQuestionText || q.question || '');
                if (!front || front.length < 15 || front.length > 260) return;
                if (/<table/i.test(String(q.question || ''))) return;
                const sig = front.toLowerCase().slice(0, 90);
                if (seen.has(sig)) return;
                seen.add(sig);

                let ansText = '';
                if (q.questionType === 'numerical') {
                    ansText = String(q.numericalAnswer ?? '');
                } else {
                    const keys = Array.isArray(q.correctAnswers) && q.correctAnswers.length ? q.correctAnswers : (q.correctAnswer ? [q.correctAnswer] : []);
                    ansText = keys.map(k => _stripHtml(q.options?.[k] || k)).filter(Boolean).join(' / ');
                }
                if (!ansText) return;

                const exp = _stripHtml(q.explanation || '');
                const back = exp && exp.length <= 240 ? `${ansText} — ${exp}` : ansText;
                cards.push({
                    id: q.id,
                    front: front.replace(/\|\|/g, '/'),
                    back: back.replace(/\|\|/g, '/'),
                    ncertRef: String(q.ncertRef || '').replace(/\|\|/g, '/').trim(),
                    pyqTag: String(q.pyqTag || '').replace(/\|\|/g, '/').trim(),
                    path: targetPath
                });
            });

            _st.extractorItems = cards.slice(0, 40);
            _st.extractorSelected = new Set(_st.extractorItems.slice(0, 10).map(c => c.id));
            _renderExtractorModalBody(targetPath);
        } catch (err) {
            modal.innerHTML = `<div class="aosi-modal-box" onclick="event.stopPropagation()"><p style="color:#f87171;">❌ ${_esc(err.message)}</p><button type="button" class="aosp-btn" onclick="document.getElementById('aosiMcqExtractModal').classList.remove('open')">Close</button></div>`;
        }
    }

    function _renderExtractorModalBody(targetPath) {
        const modal = document.getElementById('aosiMcqExtractModal');
        if (!modal) return;
        const items = _st.extractorItems;
        const encPath = encodeURIComponent(targetPath);

        const listHtml = items.length > 0 ? items.map((c, i) => {
            const ck = _st.extractorSelected.has(c.id);
            return `
                <label style="display:flex; align-items:flex-start; gap:10px; background:${ck ? 'rgba(168,85,247,0.14)' : '#090d18'}; border:1px solid ${ck ? '#a855f7' : '#232d45'}; border-radius:10px; padding:10px 12px; margin-bottom:8px; cursor:pointer;">
                    <input type="checkbox" ${ck ? 'checked' : ''} onchange="window.McqsAdminOSIntel._toggleExtract('${c.id}', this.checked, '${encPath}')" style="accent-color:#a855f7; width:16px; height:16px; margin-top:2px; flex-shrink:0;">
                    <div style="min-width:0; flex:1; font-size:12.5px;">
                        <div style="font-weight:800; color:#fff; margin-bottom:3px;">#${i + 1}. ${_esc(c.front)}</div>
                        <div style="color:#34d399;"><b>Back:</b> ${_esc(c.back)}</div>
                        ${(c.ncertRef || c.pyqTag) ? `<div style="font-size:10.5px; color:#fdb813; margin-top:3px;">${_esc([c.pyqTag, c.ncertRef].filter(Boolean).join(' • '))}</div>` : ''}
                    </div>
                </label>
            `;
        }).join('') : `<div style="text-align:center; padding:32px; color:#94a3b8;">No concise MCQs found under this folder yet. Upload MCQs first or use ✨ AI Draft!</div>`;

        modal.innerHTML = `
            <div class="aosi-modal-box" onclick="event.stopPropagation()">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding-bottom:10px; border-bottom:1px solid rgba(255,255,255,0.08); margin-bottom:10px;">
                    <div>
                        <h3 style="margin:0; font-size:17px; color:#c084fc;">⚡ MCQ-to-Flashcard Auto-Extractor</h3>
                        <div style="font-size:11.5px; color:#94a3b8;">${_esc(targetPath)} • Found ${items.length} crisp candidate cards (0 AI quota used!)</div>
                    </div>
                    <button type="button" class="aosp-btn" onclick="document.getElementById('aosiMcqExtractModal').classList.remove('open')">✕</button>
                </div>

                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px; flex-wrap:wrap;">
                    <span style="font-size:12px; font-weight:800; color:#fdb813;">Selected: ${_st.extractorSelected.size} / ${items.length}</span>
                    <div style="display:flex; gap:6px;">
                        <button type="button" class="aosp-btn" style="padding:4px 10px; font-size:11px;" onclick="window.McqsAdminOSIntel._selectAllExtract(true, '${encPath}')">Select All</button>
                        <button type="button" class="aosp-btn" style="padding:4px 10px; font-size:11px;" onclick="window.McqsAdminOSIntel._selectAllExtract(false, '${encPath}')">Clear</button>
                    </div>
                </div>

                <div style="flex:1; overflow-y:auto; padding-right:4px;">${listHtml}</div>

                <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:12px; padding-top:10px; border-top:1px solid rgba(255,255,255,0.08);">
                    <button type="button" class="aosp-btn" onclick="document.getElementById('aosiMcqExtractModal').classList.remove('open')">Cancel</button>
                    <button type="button" class="aosp-btn aosp-btn-gold" ${_st.extractorSelected.size === 0 ? 'disabled' : ''} onclick="window.McqsAdminOSIntel.sendExtractedToFlashcards('${encPath}')">📥 Load ${_st.extractorSelected.size} Card(s) Into Flashcards Studio &rarr;</button>
                </div>
            </div>
        `;
    }

    function sendExtractedToFlashcards(encPath) {
        const targetPath = decodeURIComponent(encPath || '');
        const chosen = _st.extractorItems.filter(c => _st.extractorSelected.has(c.id));
        if (!chosen.length) return;

        const lines = chosen.map(c => {
            const parts = [c.front, c.back];
            if (c.ncertRef || c.pyqTag) parts.push(c.ncertRef || '');
            if (c.pyqTag) parts.push(c.pyqTag);
            return parts.join(' || ');
        }).join('\n');

        document.getElementById('aosiMcqExtractModal')?.classList.remove('open');

        // Navigate to Flashcards Studio and populate path + bulk box cleanly
        adminFcPickPath = targetPath.split(' > ').filter(Boolean);
        if (adminCurrentTab !== 'flashcards' && typeof switchAdminTab === 'function') {
            switchAdminTab('flashcards');
        }
        setTimeout(() => {
            if (typeof _buildAdminFcPathSelectors === 'function') _buildAdminFcPathSelectors();
            const inp = document.getElementById('admFcBulkInput');
            if (inp) {
                inp.value = inp.value.trim() ? (inp.value.trim() + '\n' + lines) : lines;
                inp.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            showNotification(`⚡ Loaded ${chosen.length} extracted Flashcards — review & click 📚 Upload All Bulk Flashcards!`);
        }, 120);
    }

    // =========================================================================
    // 3. 🔴 LIVE AITS CLONER, AUTO-BROADCAST & OFFICIAL RANK LIST CSV EXPORT
    // =========================================================================
    async function cloneLiveAitsEvent(eventId) {
        try {
            let ev = _st.aitsEventsById.get(eventId);
            if (!ev) {
                const snap = await db.collection('live_events').doc(eventId).get();
                if (snap.exists) ev = { id: snap.id, ...snap.data() };
            }
            if (!ev) return showNotification('⚠️ Event not found.');

            // Increment trailing "#N" if present, else append " #2"
            const oldTitle = String(ev.title || 'All-India Sunday Live Mock');
            const newTitle = /#(\d+)\s*$/.test(oldTitle)
                ? oldTitle.replace(/#(\d+)\s*$/, (_, n) => `#${Number(n) + 1}`)
                : `${oldTitle} #2`;

            if (document.getElementById('admAitsTitle')) document.getElementById('admAitsTitle').value = newTitle;
            if (document.getElementById('admAitsExam') && ev.examKey) document.getElementById('admAitsExam').value = ev.examKey;
            if (document.getElementById('admAitsQCount') && ev.totalQuestions) {
                const qSel = document.getElementById('admAitsQCount');
                if (Array.from(qSel.options).some(o => Number(o.value) === Number(ev.totalQuestions))) {
                    qSel.value = String(ev.totalQuestions);
                }
            }
            if (document.getElementById('admAitsDuration') && ev.durationMin) document.getElementById('admAitsDuration').value = String(ev.durationMin);
            if (document.getElementById('admAitsBuffer') && ev.bufferMin !== undefined) document.getElementById('admAitsBuffer').value = String(ev.bufferMin);
            if (document.getElementById('admAitsMarking')) {
                document.getElementById('admAitsMarking').value = (Number(ev.posMark) === 1) ? '1_0' : '4_1';
            }
            if (document.getElementById('admAitsStartDt') && typeof _getNextSunday2PmLocalIso === 'function') {
                document.getElementById('admAitsStartDt').value = _getNextSunday2PmLocalIso();
            }

            document.getElementById('admAitsTitle')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            showNotification(`📋 Cloned "${oldTitle}" → "${newTitle}" for next Sunday! Click 🚀 Assemble & Schedule.`);
        } catch (err) {
            showNotification('❌ Clone Error: ' + err.message);
        }
    }

    async function exportLiveAitsRankCsv(eventId) {
        try {
            showNotification('⏳ Exporting Official AITS Rank List CSV...');
            const evRef = db.collection('live_events').doc(eventId);
            const [evSnap, subSnap] = await Promise.all([
                evRef.get(),
                evRef.collection('submissions').limit(1000).get()
            ]);
            if (subSnap.empty) return showNotification('⚠️ No submissions recorded for this Live AITS event yet.');

            const ev = evSnap.exists ? evSnap.data() : { title: eventId };
            const subs = [];
            subSnap.forEach(d => subs.push(d.data()));
            subs.sort((a, b) => (b.score - a.score) || (b.accuracy - a.accuracy) || (a.timeSec - b.timeSec));

            const total = subs.length;
            const headers = ['AIR Rank', 'Student Name', 'User ID', 'Score', 'Max Marks', 'Official Percentile', 'Accuracy %', 'Correct', 'Wrong', 'Skipped', 'Time (Sec)'];
            const rows = subs.map((r, idx) => {
                const lte = subs.filter(x => Number(x.score) <= Number(r.score)).length;
                const pctile = ((lte / Math.max(1, total)) * 100).toFixed(2);
                return [
                    idx + 1, r.userName || 'Student', r.userId || '', r.score ?? 0, r.maxMarks ?? '',
                    pctile, r.accuracy ?? 0, r.correct ?? 0, r.wrong ?? 0, r.skipped ?? 0, r.timeSec ?? 0
                ];
            });

            const safeSlug = String(ev.title || eventId).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
            _downloadCsv(`aits-ranklist-${safeSlug}.csv`, headers, rows);
            showNotification(`⬇️ Exported ${rows.length} Official AITS Ranks to CSV!`);
        } catch (err) {
            showNotification('❌ Export Error: ' + err.message);
        }
    }

    async function _publishAutoBroadcastForAits(title, examLabel, startIso) {
        try {
            const docRef = db.collection('settings').doc('announcements');
            const snap = await docRef.get();
            const existing = (snap.exists && Array.isArray(snap.data()?.items)) ? snap.data().items : [];
            const dtTxt = startIso ? new Date(startIso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }) : 'Upcoming Sunday';
            const newItem = {
                id: 'bc_' + Date.now().toString(36),
                title: `🔴 ${title} Scheduled!`,
                body: `Pre-register free for the All-India ${examLabel} Live Sunday CBT Mock starting ${dtTxt}. Official AIR & Percentile Certificate included!`,
                type: 'live',
                ctaLabel: '🔔 Pre-Register Free →',
                ctaRoute: '/live',
                createdAtMs: Date.now()
            };
            await docRef.set({
                items: [newItem, ...existing].slice(0, 20),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            sessionStorage.removeItem('mcqs_announcements_cache_v1');
            if (window.McqsNotifCenter) await window.McqsNotifCenter.refresh();
            showNotification('📢 Auto-Broadcast published to Student Notification Bell!');
        } catch (e) {}
    }

    // =========================================================================
    // 4. 👥 USERS DIRECTORY & TRAFFIC LOG CSV EXPORTERS (0 EXTRA READS)
    // =========================================================================
    function exportUsersDirectoryCsv() {
        const list = (typeof adminAnalyticsState !== 'undefined' && Array.isArray(adminAnalyticsState.usersList))
            ? adminAnalyticsState.usersList : [];
        if (!list.length) return showNotification('⚠️ Load the Users list first.');
        const headers = ['#', 'Name', 'Email', 'User ID', 'Last Device', 'Installed App', 'Daily Streak', 'Last Login'];
        const rows = list.map((u, idx) => [
            idx + 1, u.displayName || 'User', u.email || '-', u.id || '',
            u.lastDevice || '-', u.installedPwa || 'Web Only', Number(u.currentStreak) || 0,
            u.lastLoginMs ? new Date(u.lastLoginMs).toLocaleString() : ''
        ]);
        _downloadCsv(`mcqsprep-students-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
        showNotification(`⬇️ Exported ${rows.length} Registered Students to CSV!`);
    }

    function exportTrafficLogCsv() {
        const list = (typeof adminAnalyticsState !== 'undefined' && Array.isArray(adminAnalyticsState.dailyList))
            ? adminAnalyticsState.dailyList : [];
        if (!list.length) return showNotification('⚠️ No traffic logs loaded yet.');
        const headers = ['Date', 'Unique Visitors', 'Total Visits', 'Mobile Total', 'Mobile App', 'Mobile Web', 'PC Total', 'PC App', 'PC Web', 'New Mobile Installs', 'New PC Installs', 'Signed-In Visitors'];
        const rows = list.map(d => [
            d.date || '', Number(d.uniqueVisitors) || 0, Number(d.totalVisits) || 0,
            Number(d.mobileVisitors) || 0, Number(d.mobilePwaVisitors) || 0, Number(d.mobileWebVisitors) || 0,
            Number(d.pcVisitors) || 0, Number(d.pcPwaVisitors) || 0, Number(d.pcWebVisitors) || 0,
            Number(d.newMobileInstalls) || 0, Number(d.newPcInstalls) || 0, Number(d.signedInVisitors) || 0
        ]);
        _downloadCsv(`mcqsprep-traffic-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
        showNotification(`⬇️ Exported ${rows.length} Days of Traffic Analytics to CSV!`);
    }

    // =========================================================================
    // 5. CONTEXTUAL MOUNTERS & NON-DESTRUCTIVE WRAPPERS
    // =========================================================================
    function _mountContextualControls(activeTab) {
        // A. Formula Sheets Tab -> Shortcut to Coverage Heatmap
        if (activeTab === 'formula-sheets') {
            const saveBtn = document.getElementById('btnSaveAdminFormulaSheet');
            if (saveBtn && !document.getElementById('aosiFmHeatLinkBtn')) {
                saveBtn.insertAdjacentHTML('beforebegin', `<button type="button" id="aosiFmHeatLinkBtn" class="aosp-btn" style="margin-right:8px; color:#38bdf8; border-color:rgba(56,189,248,0.45);" onclick="window.McqsAdminOSIntel.openGapFilter('no_formula')">📡 Chapters Missing Formulas &rarr;</button>`);
            }
        }

        // B. Flashcards Studio Tab -> 1-Click MCQ-to-Flashcard Extractor Button
        if (activeTab === 'flashcards') {
            const bulkBtn = document.getElementById('btnSaveBulkFc');
            if (bulkBtn && !document.getElementById('aosiFcExtractBtn')) {
                bulkBtn.insertAdjacentHTML('afterend', `<button type="button" id="aosiFcExtractBtn" class="aosp-btn" style="margin-left:8px; border-color:rgba(168,85,247,0.5); color:#c084fc;" onclick="window.McqsAdminOSIntel.openMcqToFlashcardExtractor()">⚡ Extract Cards from Chapter MCQs</button>`);
            }
        }

        // C. Live AITS Tab -> Auto-Publish Bell Broadcast Checkbox
        if (activeTab === 'live-aits') {
            const pubBtn = document.getElementById('btnPublishLiveAits');
            if (pubBtn && !document.getElementById('aosiAitsAutoBroadcastWrap')) {
                pubBtn.insertAdjacentHTML('beforebegin', `
                    <label id="aosiAitsAutoBroadcastWrap" style="display:flex; align-items:center; gap:8px; font-size:12.5px; color:#cbd5e1; margin-bottom:12px; cursor:pointer; user-select:none;">
                        <input type="checkbox" id="aosiAitsAutoBroadcastCb" checked style="accent-color:#38bdf8; width:16px; height:16px; cursor:pointer;">
                        <span>📢 Also auto-publish a <b>Student Bell Broadcast Announcement</b> so all students get notified instantly</span>
                    </label>
                `);
            }
        }
    }

    function _injectUsersExportButtons() {
        const box = document.getElementById('users-table-container');
        if (!box || document.getElementById('aosiUsersCsvBar')) return;
        const bar = document.createElement('div');
        bar.id = 'aosiUsersCsvBar';
        bar.style.cssText = 'display:flex; justify-content:flex-end; gap:8px; flex-wrap:wrap; margin-bottom:12px;';
        bar.innerHTML = `
            <button type="button" class="aosp-btn" style="color:#38bdf8; border-color:rgba(56,189,248,0.45);" onclick="window.McqsAdminOSIntel.exportTrafficLogCsv()">⬇️ Export Traffic CSV</button>
            <button type="button" class="aosp-btn aosp-btn-gold" onclick="window.McqsAdminOSIntel.exportUsersDirectoryCsv()">⬇️ Export Students CSV</button>
        `;
        box.insertBefore(bar, box.firstChild);
    }

    function _injectAitsCloneAndCsvButtons() {
        const mount = document.getElementById('admin-live-aits-list');
        if (!mount) return;
        mount.querySelectorAll('button[onclick^="window.openLiveAits("]').forEach(openBtn => {
            const parent = openBtn.parentElement;
            if (!parent || parent.dataset.aosiUpgraded === '1') return;
            const m = (openBtn.getAttribute('onclick') || '').match(/window\.openLiveAits\('([^']+)'\)/);
            if (!m) return;
            parent.dataset.aosiUpgraded = '1';
            const eid = m[1];
            openBtn.insertAdjacentHTML('afterend', `
                <button type="button" onclick="window.McqsAdminOSIntel.cloneLiveAitsEvent('${eid}')" style="background:rgba(253,184,19,0.16); border:1px solid rgba(253,184,19,0.45); color:#fdb813; border-radius:6px; padding:4px 9px; font-size:11px; font-weight:800; cursor:pointer;">📋 Clone</button>
                <button type="button" onclick="window.McqsAdminOSIntel.exportLiveAitsRankCsv('${eid}')" style="background:rgba(16,185,129,0.16); border:1px solid rgba(16,185,129,0.45); color:#34d399; border-radius:6px; padding:4px 9px; font-size:11px; font-weight:800; cursor:pointer;">⬇️ Rank CSV</button>
            `);
        });
    }

    function _installSafeWrappers() {
        if (typeof window.renderAdminUsersAndTrafficDashboard === 'function' && !window.renderAdminUsersAndTrafficDashboard.__aosiWrapped) {
            const orig = window.renderAdminUsersAndTrafficDashboard;
            const wrapped = function(...args) {
                const res = orig.apply(this, args);
                _injectUsersExportButtons();
                return res;
            };
            wrapped.__aosiWrapped = true;
            window.renderAdminUsersAndTrafficDashboard = wrapped;
        }

        if (typeof window.loadAdminLiveAitsList === 'function' && !window.loadAdminLiveAitsList.__aosiWrapped) {
            const orig = window.loadAdminLiveAitsList;
            const wrapped = async function(...args) {
                const res = await orig.apply(this, args);
                _injectAitsCloneAndCsvButtons();
                return res;
            };
            wrapped.__aosiWrapped = true;
            window.loadAdminLiveAitsList = wrapped;
        }

        if (typeof window.publishAdminLiveAitsEvent === 'function' && !window.publishAdminLiveAitsEvent.__aosiWrapped) {
            const orig = window.publishAdminLiveAitsEvent;
            const wrapped = async function(...args) {
                const autoBc = Boolean(document.getElementById('aosiAitsAutoBroadcastCb')?.checked);
                const titleBefore = String(document.getElementById('admAitsTitle')?.value || '').trim();
                const exSel = document.getElementById('admAitsExam');
                const examLabel = exSel ? (exSel.options[exSel.selectedIndex]?.text || exSel.value) : 'All-India';
                const startIso = String(document.getElementById('admAitsStartDt')?.value || '').trim();

                const res = await orig.apply(this, args);

                const titleAfter = String(document.getElementById('admAitsTitle')?.value || '').trim();
                if (autoBc && titleBefore && titleAfter === '') {
                    await _publishAutoBroadcastForAits(titleBefore, examLabel, startIso);
                }
                return res;
            };
            wrapped.__aosiWrapped = true;
            window.publishAdminLiveAitsEvent = wrapped;
        }
    }

    function mountForTab(activeTab) {
        _injectCss();
        _installSafeWrappers();
        if (activeTab === 'intel') {
            renderContentIntelligence(false);
        } else {
            setTimeout(() => _mountContextualControls(activeTab), 70);
        }
    }

    window.McqsAdminOSIntel = {
        __version: '2050.4.0',
        mountForTab,
        renderContentIntelligence,
        exportCoverageCsv,
        openMcqToFlashcardExtractor,
        sendExtractedToFlashcards,
        cloneLiveAitsEvent,
        exportLiveAitsRankCsv,
        exportUsersDirectoryCsv,
        exportTrafficLogCsv,
        openGapFilter: (filterId) => {
            _st.filter = filterId || 'all';
            if (typeof switchAdminTab === 'function') switchAdminTab('intel');
        },
        _setExam: (ex) => { _st.examKey = ex; renderContentIntelligence(false); },
        _setFilter: (f) => { _st.filter = f; _renderIntelTableDom(); },
        _setSearch: (q) => { _st.search = q; _renderIntelTableDom(); },
        _toggleExtract: (id, ck, encPath) => {
            if (ck) _st.extractorSelected.add(id);
            else _st.extractorSelected.delete(id);
            _renderExtractorModalBody(decodeURIComponent(encPath));
        },
        _selectAllExtract: (all, encPath) => {
            if (all) _st.extractorItems.forEach(c => _st.extractorSelected.add(c.id));
            else _st.extractorSelected.clear();
            _renderExtractorModalBody(decodeURIComponent(encPath));
        }
    };
})();