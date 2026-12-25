// ==========================================
// 20. MCQsPrep ADMIN OS 2050 — MILESTONE 3: TURBO UPLOAD & AI COPILOT
//     1. 1-Second Fuzzy Path Picker + Pinned Recent Folders
//     2. Pre-Upload Duplicate & KaTeX LaTeX Quality Firewall
//     3. RFC-4180 CSV & JSON Bulk Importer (+ Sample CSV Template)
//     4. 1-Click Admin AI Copilot (Explanations, Auto-Solve, Auto-Tag, Bulk Fill, Formulas & Flashcards)
//     (Lazy-loaded strictly inside Admin — 0 KB for Students)
// ==========================================
(function initMcqsAdminOsTurboV3() {
    if (window.McqsAdminOSTurbo && window.McqsAdminOSTurbo.__version === '2050.3.0') return;

    const RECENT_PATHS_KEY = 'mcqsprep_aos_recent_paths_v1';
    const _folderSigCache = new Map(); // path -> { fetchedAt, sigSet }
    let _bulkAiCancelFlag = false;
    let _bulkAiRunning = false;
    let _fuzzyMatches = [];
    let _fuzzySelIdx = 0;

    function _esc(s) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(s);
        return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _stripHtml(s) {
        return String(s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/\s+/g, ' ').trim();
    }

    function _stemSig(rawQuestion, optA = '') {
        const stem = _stripHtml(rawQuestion || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 140);
        if (!stem) return '';
        const a = _stripHtml(optA || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 50);
        return a ? `${stem}||${a}` : stem;
    }

    function _injectCss() {
        if (document.getElementById('mcqs-admin-os-turbo-css')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-admin-os-turbo-css';
        st.textContent = `
            .aost-bar {
                background: linear-gradient(145deg, rgba(16, 23, 40, 0.98), rgba(10, 14, 24, 0.98));
                border: 1px solid rgba(56, 189, 248, 0.35);
                border-radius: 12px;
                padding: 12px 14px;
                margin-bottom: 14px;
                box-sizing: border-box;
            }
            .aost-fuzzy-wrap { position: relative; margin-bottom: 10px; }
            .aost-fuzzy-drop {
                display: none;
                position: absolute;
                top: calc(100% + 5px);
                left: 0;
                right: 0;
                background: #0b101d;
                border: 1.5px solid rgba(253, 184, 19, 0.55);
                border-radius: 11px;
                max-height: 250px;
                overflow-y: auto;
                z-index: 950;
                box-shadow: 0 16px 38px rgba(0, 0, 0, 0.85);
            }
            .aost-fuzzy-row {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 10px;
                padding: 9px 12px;
                border-bottom: 1px solid rgba(255, 255, 255, 0.06);
                cursor: pointer;
                font-size: 12.5px;
                color: #e2e8f0;
            }
            .aost-fuzzy-row:last-child { border-bottom: none; }
            .aost-fuzzy-row.sel, .aost-fuzzy-row:hover {
                background: rgba(253, 184, 19, 0.16);
                color: #ffffff;
            }
            .aost-recent-chips { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
            .aost-chip-btn {
                background: #131b2e;
                border: 1px solid rgba(148, 163, 184, 0.28);
                color: #cbd5e1;
                padding: 5px 10px;
                border-radius: 999px;
                font-size: 11.5px;
                font-weight: 700;
                cursor: pointer;
                font-family: inherit;
                display: inline-flex;
                align-items: center;
                gap: 5px;
                transition: 0.13s ease;
            }
            .aost-chip-btn:hover { border-color: #fdb813; color: #fdb813; }
            .aost-ai-bar {
                background: linear-gradient(135deg, rgba(124, 58, 237, 0.14), rgba(37, 99, 235, 0.12));
                border: 1px solid rgba(139, 92, 246, 0.45);
                border-radius: 12px;
                padding: 10px 13px;
                margin-bottom: 14px;
                display: flex;
                justify-content: space-between;
                align-items: center;
                flex-wrap: wrap;
                gap: 8px;
            }
            .aost-ai-btn {
                background: linear-gradient(135deg, #7c3aed, #2563eb);
                color: #ffffff;
                border: none;
                border-radius: 8px;
                padding: 7px 12px;
                font-size: 12px;
                font-weight: 800;
                cursor: pointer;
                font-family: inherit;
                display: inline-flex;
                align-items: center;
                gap: 5px;
                box-shadow: 0 4px 12px rgba(124, 58, 237, 0.3);
                transition: 0.14s ease;
            }
            .aost-ai-btn:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 6px 16px rgba(124, 58, 237, 0.48); }
            .aost-ai-btn:disabled { opacity: 0.55; cursor: not-allowed; }
            .aost-ai-btn.secondary {
                background: rgba(139, 92, 246, 0.16);
                border: 1px solid rgba(139, 92, 246, 0.48);
                color: #ddd6fe;
                box-shadow: none;
            }
            .aost-guard-box {
                display: none;
                border-radius: 10px;
                padding: 10px 13px;
                margin-top: 10px;
                font-size: 12px;
                line-height: 1.5;
            }
            .aost-guard-box.ok { background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.45); color: #6ee7b7; }
            .aost-guard-box.warn { background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.48); color: #fde68a; }
            .aost-guard-box.err { background: rgba(239, 68, 68, 0.14); border: 1px solid rgba(239, 68, 68, 0.5); color: #fca5a5; }
        `;
        document.head.appendChild(st);
    }

    // ==========================================
    // 1. 1-SECOND FUZZY PATH PICKER + PINNED RECENT FOLDERS
    // ==========================================
    function _collectAllUploadPaths() {
        const out = [];
        if (typeof getMergedChildKeysAtPath !== 'function') return out;
        const walk = (trail) => {
            if (trail.length >= 6) return;
            const kids = getMergedChildKeysAtPath(trail);
            kids.forEach(k => {
                if (trail.length === 0 && k === 'Daily Quiz Challenge') return;
                const next = [...trail, k];
                out.push({ pathArr: next, fullPath: next.join(' > '), leaf: k.replace(/^\d+\.\s*/, '').trim() });
                walk(next);
            });
        };
        walk([]);
        return out;
    }

    function _readRecentPaths() {
        try {
            const arr = JSON.parse(localStorage.getItem(RECENT_PATHS_KEY) || '[]');
            return Array.isArray(arr) ? arr.filter(x => Array.isArray(x) && x.length > 0) : [];
        } catch (e) { return []; }
    }

    function _selectUploadPathArr(pathArr) {
        if (!Array.isArray(pathArr) || !pathArr.length) return;
        adminSelectedPath = [...pathArr];
        if (window.McqsAdminOS && typeof window.McqsAdminOS.recordRecentFolder === 'function') {
            window.McqsAdminOS.recordRecentFolder(pathArr);
        }
        if (typeof _buildAdminSelectors === 'function') _buildAdminSelectors();
        if (typeof refreshAutoMixAvailableCounts === 'function') setTimeout(refreshAutoMixAvailableCounts, 60);
        const inp = document.getElementById('aostFuzzyPathInput');
        const drop = document.getElementById('aostFuzzyPathDrop');
        if (inp) inp.value = '';
        if (drop) drop.style.display = 'none';
        if (typeof showNotification === 'function') {
            showNotification(`🎯 Destination locked: ${pathArr.map(s => s.replace(/^\d+\.\s*/, '')).slice(-2).join(' › ')}`);
        }
    }

    function _renderFuzzyDrop() {
        const drop = document.getElementById('aostFuzzyPathDrop');
        if (!drop) return;
        if (!_fuzzyMatches.length) {
            drop.innerHTML = `<div style="padding:11px 14px; color:#64748b; font-size:12px;">No matching syllabus folder found.</div>`;
            drop.style.display = 'block';
            return;
        }
        drop.innerHTML = _fuzzyMatches.map((m, idx) => `
            <div class="aost-fuzzy-row ${idx === _fuzzySelIdx ? 'sel' : ''}" onmousedown="event.preventDefault(); window.McqsAdminOSTurbo._pickFuzzy(${idx});">
                <div style="min-width:0;">
                    <div style="font-weight:800; color:#fff;">📁 ${_esc(m.leaf)}</div>
                    <div style="font-size:11px; color:#94a3b8; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${_esc(m.fullPath)}</div>
                </div>
                <span style="font-size:10.5px; font-weight:800; color:#fdb813; flex-shrink:0;">Select ↵</span>
            </div>
        `).join('');
        drop.style.display = 'block';
    }

    function _mountFuzzyPathPicker() {
        const selBox = document.getElementById('dynamic-path-selectors');
        if (!selBox) return;

        let bar = document.getElementById('aostFuzzyPickerBar');
        if (!bar) {
            bar = document.createElement('div');
            bar.id = 'aostFuzzyPickerBar';
            bar.className = 'aost-bar';
            selBox.parentNode.insertBefore(bar, selBox);
        }

        const recent = _readRecentPaths();
        const recentHtml = recent.length > 0
            ? `<div class="aost-recent-chips">
                    <span style="font-size:10.5px; font-weight:900; color:#64748b; text-transform:uppercase;">📌 Recent:</span>
                    ${recent.slice(0, 5).map(pArr => {
                        const enc = encodeURIComponent(JSON.stringify(pArr));
                        const shortLbl = pArr.map(s => s.replace(/^\d+\.\s*/, '')).slice(-2).join(' › ');
                        return `<button type="button" class="aost-chip-btn" onclick="window.McqsAdminOSTurbo._pickRecent('${enc}')" title="${_esc(pArr.join(' > '))}">⚡ ${_esc(shortLbl)}</button>`;
                    }).join('')}
               </div>`
            : `<div style="font-size:11px; color:#64748b;">💡 Type any chapter + difficulty below (e.g. <b>electrostatics medium</b>) and press <b>Enter</b> to jump instantly!</div>`;

        bar.innerHTML = `
            <div class="aost-fuzzy-wrap">
                <input type="text" id="aostFuzzyPathInput" class="input-field" placeholder="⚡ 1-Second Fuzzy Folder Jump (e.g. 'zoology biomol med', 'physics ray optics easy')..." autocomplete="off" style="margin:0; padding:9px 12px; font-size:13px; border-color:rgba(56,189,248,0.45); background:#080c16;">
                <div id="aostFuzzyPathDrop" class="aost-fuzzy-drop"></div>
            </div>
            ${recentHtml}
        `;

        const inp = bar.querySelector('#aostFuzzyPathInput');
        if (inp) {
            inp.addEventListener('input', () => {
                const raw = inp.value.trim().toLowerCase();
                const drop = document.getElementById('aostFuzzyPathDrop');
                if (raw.length < 2) { if (drop) drop.style.display = 'none'; return; }
                const tokens = raw.split(/\s+/).filter(Boolean);
                const all = _collectAllUploadPaths();
                _fuzzyMatches = all
                    .filter(item => tokens.every(t => item.fullPath.toLowerCase().includes(t)))
                    .sort((a, b) => b.pathArr.length - a.pathArr.length)
                    .slice(0, 10);
                _fuzzySelIdx = 0;
                _renderFuzzyDrop();
            });
            inp.addEventListener('keydown', (e) => {
                const drop = document.getElementById('aostFuzzyPathDrop');
                if (!drop || drop.style.display === 'none') return;
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    _fuzzySelIdx = (_fuzzySelIdx + 1) % Math.max(1, _fuzzyMatches.length);
                    _renderFuzzyDrop();
                } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    _fuzzySelIdx = (_fuzzySelIdx - 1 + Math.max(1, _fuzzyMatches.length)) % Math.max(1, _fuzzyMatches.length);
                    _renderFuzzyDrop();
                } else if (e.key === 'Enter') {
                    e.preventDefault();
                    if (_fuzzyMatches[_fuzzySelIdx]) _selectUploadPathArr(_fuzzyMatches[_fuzzySelIdx].pathArr);
                } else if (e.key === 'Escape') {
                    drop.style.display = 'none';
                }
            });
            inp.addEventListener('blur', () => {
                setTimeout(() => {
                    const drop = document.getElementById('aostFuzzyPathDrop');
                    if (drop) drop.style.display = 'none';
                }, 180);
            });
        }
    }

    // ==========================================
    // 2. PRE-UPLOAD QUALITY & DUPLICATE FIREWALL
    // ==========================================
    function checkLatexBalance(str) {
        if (!str) return { ok: true, issues: [] };
        const issues = [];
        const clean = String(str).replace(/\\\$/g, '');
        const ddMatches = clean.match(/\$\$/g) || [];
        if (ddMatches.length % 2 !== 0) issues.push('Unbalanced $$ display math delimiter');
        const withoutDD = clean.replace(/\$\$[\s\S]*?\$\$/g, '');
        const singleD = withoutDD.match(/\$/g) || [];
        if (singleD.length % 2 !== 0) issues.push('Unbalanced $ inline math delimiter');

        const openP = (clean.match(/\\\(/g) || []).length;
        const closeP = (clean.match(/\\\)/g) || []).length;
        if (openP !== closeP) issues.push('Unbalanced \\( ... \\) math delimiter');

        const openB = (clean.match(/\\\[/g) || []).length;
        const closeB = (clean.match(/\\\]/g) || []).length;
        if (openB !== closeB) issues.push('Unbalanced \\[ ... \\] math delimiter');

        return { ok: issues.length === 0, issues };
    }

    async function _getExistingSigsForPath(targetPath) {
        if (!targetPath) return new Set();
        const cached = _folderSigCache.get(targetPath);
        if (cached && (Date.now() - cached.fetchedAt) < 3 * 60 * 1000) return cached.sigSet;

        const sigSet = new Set();
        const rootExam = targetPath.split(' > ')[0];
        let usedExamPool = false;

        if (typeof window.getFastExamPoolForTools === 'function') {
            try {
                const pool = await window.getFastExamPoolForTools(rootExam, 0);
                if (pool && pool.length > 0) {
                    usedExamPool = true;
                    pool.forEach(item => {
                        const p = String(item.path || '').trim();
                        if (p === targetPath || p.startsWith(targetPath + ' > ')) {
                            const sig = _stemSig(item.rawQuestionText || item.question, item.options?.A);
                            if (sig) sigSet.add(sig);
                        }
                    });
                }
            } catch (e) {}
        }

        if (!usedExamPool && typeof db !== 'undefined') {
            try {
                const snap = await db.collection('content')
                    .where('path', '==', targetPath)
                    .limit(250)
                    .get();
                snap.forEach(doc => {
                    const d = doc.data();
                    const sig = _stemSig(d.rawQuestionText || d.question, d.options?.A);
                    if (sig) sigSet.add(sig);
                });
            } catch (e) {}
        }

        _folderSigCache.set(targetPath, { fetchedAt: Date.now(), sigSet });
        return sigSet;
    }

    async function auditSingleFormQuality() {
        const box = document.getElementById('aostSingleGuardBox');
        const targetPath = Array.isArray(adminSelectedPath) ? adminSelectedPath.join(' > ') : '';
        const q = (document.getElementById('admQuestion')?.value || '').trim();
        const a = (document.getElementById('admOptA')?.value || '').trim();
        const b = (document.getElementById('admOptB')?.value || '').trim();
        const c = (document.getElementById('admOptC')?.value || '').trim();
        const d = (document.getElementById('admOptD')?.value || '').trim();
        const exp = (document.getElementById('admExplanation')?.value || '').trim();
        const fmt = document.getElementById('admQuestionFormat')?.value || 'mcq';
        const corr = Array.from(document.querySelectorAll('.admCorrectCb:checked')).map(cb => cb.value);

        const errors = [];
        const warnings = [];
        let isDuplicate = false;

        if (fmt === 'mcq' && (!a || !b || !corr.length)) {
            errors.push('Missing Option A/B or Correct Answer checkbox.');
        }

        [['Question', q], ['Option A', a], ['Option B', b], ['Option C', c], ['Option D', d], ['Explanation', exp]].forEach(([lbl, txt]) => {
            const res = checkLatexBalance(txt);
            if (!res.ok) errors.push(`${lbl}: ${res.issues.join(', ')}`);
        });

        if (!exp) warnings.push('Explanation is empty (click ✨ AI Write Explanation to auto-draft).');

        const sig = _stemSig(q, a);
        if (sig && targetPath) {
            const existing = await _getExistingSigsForPath(targetPath);
            if (existing.has(sig)) {
                isDuplicate = true;
                warnings.push('Exact duplicate question stem already exists inside this destination folder!');
            }
        }

        if (box) {
            box.style.display = 'block';
            if (errors.length) {
                box.className = 'aost-guard-box err';
                box.innerHTML = `<b>🚨 Quality Firewall Found ${errors.length} Issue(s):</b><br>• ${errors.map(_esc).join('<br>• ')}${warnings.length ? `<br>• ${warnings.map(_esc).join('<br>• ')}` : ''}`;
            } else if (warnings.length) {
                box.className = 'aost-guard-box warn';
                box.innerHTML = `<b>⚠️ Quality Check Warnings:</b><br>• ${warnings.map(_esc).join('<br>• ')}`;
            } else {
                box.className = 'aost-guard-box ok';
                box.innerHTML = `<b>✅ Quality Firewall Passed!</b> Clean LaTeX, zero duplicates in folder, explanation present.`;
            }
        }
        return { errors, warnings, isDuplicate, sig };
    }

    async function auditBulkQueueQuality(removeDupesIfAsked = false) {
        if (!Array.isArray(adminBulkStagedQuestions) || !adminBulkStagedQuestions.length) return { dupes: [], latexErrs: [] };
        const targetPath = Array.isArray(adminSelectedPath) ? adminSelectedPath.join(' > ') : '';
        const existing = await _getExistingSigsForPath(targetPath);
        const batchSeen = new Set();
        const dupes = [];
        const latexErrs = [];
        let missingExp = 0;

        adminBulkStagedQuestions.forEach((item, idx) => {
            const sig = _stemSig(item.question, item.options?.A);
            if (sig && (existing.has(sig) || batchSeen.has(sig))) {
                dupes.push({ idx, reason: existing.has(sig) ? 'Already in DB' : 'Duplicate in Batch' });
            } else if (sig) {
                batchSeen.add(sig);
            }

            const combined = [item.question, item.options?.A, item.options?.B, item.options?.C, item.options?.D, item.explanation].join('\n');
            const lx = checkLatexBalance(combined);
            if (!lx.ok) latexErrs.push({ idx, issues: lx.issues });
            if (!_stripHtml(item.explanation)) missingExp++;
        });

        const box = document.getElementById('aostBulkAuditBox');
        if (box) {
            box.style.display = 'block';
            if (dupes.length || latexErrs.length) {
                box.className = 'aost-guard-box err';
                box.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                        <div>
                            <b>🛡️ Bulk Quality Firewall:</b>
                            ${dupes.length ? `🔁 <b>${dupes.length} duplicate(s)</b> (Q#${dupes.map(d => d.idx + 1).slice(0, 8).join(', #')})` : ''}
                            ${latexErrs.length ? ` • ∑ <b>${latexErrs.length} LaTeX error(s)</b> (Q#${latexErrs.map(d => d.idx + 1).slice(0, 8).join(', #')})` : ''}
                            ${missingExp ? ` • 📝 ${missingExp} missing explanation` : ''}
                        </div>
                        ${dupes.length ? `<button type="button" onclick="window.McqsAdminOSTurbo.removeBulkDuplicates()" style="background:#ef4444; color:#fff; border:none; border-radius:7px; padding:5px 11px; font-size:11.5px; font-weight:800; cursor:pointer;">🧹 Remove ${dupes.length} Duplicate(s)</button>` : ''}
                    </div>
                `;
            } else {
                box.className = missingExp ? 'aost-guard-box warn' : 'aost-guard-box ok';
                box.innerHTML = missingExp
                    ? `<b>✅ Zero Duplicates &amp; Clean LaTeX!</b> (${missingExp} question${missingExp === 1 ? '' : 's'} missing explanation — click <b>✨ AI Fill Explanations</b> to auto-write them.)`
                    : `<b>✅ All ${adminBulkStagedQuestions.length} Staged Questions Passed Quality &amp; Duplicate Firewall!</b>`;
            }
        }

        if (removeDupesIfAsked && dupes.length > 0) {
            if (confirm(`🛡️ Firewall caught ${dupes.length} duplicate question(s) (Q#${dupes.map(d => d.idx + 1).join(', #')}).\n\nClick OK to remove duplicates and upload ONLY unique questions, or Cancel to stop and inspect.`)) {
                const dropSet = new Set(dupes.map(d => d.idx));
                adminBulkStagedQuestions = adminBulkStagedQuestions.filter((_, i) => !dropSet.has(i));
                if (typeof renderAdminBulkStagingQueue === 'function') renderAdminBulkStagingQueue();
                return { dupes: [], latexErrs, skippedCount: dropSet.size, proceed: adminBulkStagedQuestions.length > 0 };
            }
            return { dupes, latexErrs, proceed: false };
        }

        return { dupes, latexErrs, proceed: true };
    }

    async function removeBulkDuplicates() {
        const res = await auditBulkQueueQuality(false);
        if (!res.dupes.length) return showNotification('✅ No duplicates found in bulk queue.');
        const dropSet = new Set(res.dupes.map(d => d.idx));
        adminBulkStagedQuestions = adminBulkStagedQuestions.filter((_, i) => !dropSet.has(i));
        if (typeof renderAdminBulkStagingQueue === 'function') renderAdminBulkStagingQueue();
        showNotification(`🧹 Removed ${dropSet.size} duplicate question(s) from bulk queue!`);
    }

    // ==========================================
    // 3. RFC-4180 CSV & JSON BULK IMPORTER (+ TEMPLATE DOWNLOADER)
    // ==========================================
    function _parseCsvRfc4180(text) {
        const rows = [];
        let row = [];
        let field = '';
        let inQuotes = false;
        const src = String(text || '').replace(/^\uFEFF/, '');

        for (let i = 0; i < src.length; i++) {
            const ch = src[i];
            if (inQuotes) {
                if (ch === '"') {
                    if (src[i + 1] === '"') { field += '"'; i++; }
                    else inQuotes = false;
                } else {
                    field += ch;
                }
            } else {
                if (ch === '"') inQuotes = true;
                else if (ch === ',') { row.push(field.trim()); field = ''; }
                else if (ch === '\r' || ch === '\n') {
                    if (ch === '\r' && src[i + 1] === '\n') i++;
                    row.push(field.trim());
                    if (row.some(c => c !== '')) rows.push(row);
                    row = [];
                    field = '';
                } else {
                    field += ch;
                }
            }
        }
        row.push(field.trim());
        if (row.some(c => c !== '')) rows.push(row);
        return rows;
    }

    function _normalizeImportedRow(obj, defaultDiff) {
        const pick = (...keys) => {
            for (const k of keys) {
                if (obj[k] !== undefined && obj[k] !== null && String(obj[k]).trim() !== '') return String(obj[k]).trim();
            }
            return '';
        };
        const q = pick('question', 'q', 'stem', 'questiontext', 'question_text');
        const optsObj = (obj.options && typeof obj.options === 'object') ? obj.options : {};
        const A = pick('a', 'opta', 'optiona', 'option_a', 'option a') || String(optsObj.A || optsObj.a || '').trim();
        const B = pick('b', 'optb', 'optionb', 'option_b', 'option b') || String(optsObj.B || optsObj.b || '').trim();
        const C = pick('c', 'optc', 'optionc', 'option_c', 'option c') || String(optsObj.C || optsObj.c || '').trim();
        const D = pick('d', 'optd', 'optiond', 'option_d', 'option d') || String(optsObj.D || optsObj.d || '').trim();
        const rawAns = pick('answer', 'ans', 'correct', 'correctanswer', 'correct_answer', 'correctanswers', 'key', 'numericalanswer', 'numerical_answer');
        const qTypeHint = pick('questiontype', 'question_type', 'type', 'format').toLowerCase();
        const isNumRow = qTypeHint === 'numerical' || (!A && !B && rawAns !== '' && !isNaN(Number(rawAns)));
        if (!q || (!isNumRow && (!A || !B))) return null;

        let corrArr = [];
        if (!isNumRow) {
            if (Array.isArray(obj.correctAnswers)) {
                corrArr = obj.correctAnswers.map(x => String(x).trim().toUpperCase()).filter(x => ['A', 'B', 'C', 'D'].includes(x));
            } else if (typeof extractAnswerLettersFromString === 'function') {
                corrArr = extractAnswerLettersFromString(rawAns);
            } else {
                corrArr = rawAns.toUpperCase().split(/[^A-D]+/).filter(x => ['A', 'B', 'C', 'D'].includes(x));
            }
        }

        const exp = pick('explanation', 'exp', 'solution', 'sol');
        const diffRaw = pick('level', 'difficulty', 'tier') || defaultDiff;
        const level = ['Easy', 'Medium', 'Hard', 'Mixed'].find(d => d.toLowerCase() === diffRaw.toLowerCase()) || defaultDiff;
        const pyqTag = pick('pyq', 'pyqtag', 'pyq_tag', 'year');
        const ncertRef = pick('ncert', 'ncertref', 'ncert_ref', 'reference');

        const base = typeof parseSingleMCQBlockAccurate === 'function'
            ? parseSingleMCQBlockAccurate('', level)
            : { id: 'imp_' + Date.now(), matchTable: { enabled: false, rows: 4, cols: 2, headers: ['Column I', 'Column II'], cells: [] }, diagrams: [] };

        const tolVal = Number(pick('tolerance', 'numericaltolerance', 'numerical_tolerance') || 0);
        return {
            ...base,
            id: 'imp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            questionType: isNumRow ? 'numerical' : 'mcq',
            numericalAnswer: isNumRow ? rawAns : '',
            numericalTolerance: isNumRow && Number.isFinite(tolVal) ? tolVal : 0,
            question: q,
            options: isNumRow ? { A: '', B: '', C: '', D: '' } : { A, B, C, D },
            correctAnswers: isNumRow ? [] : corrArr,
            explanation: exp,
            level,
            pyqTag,
            ncertRef
        };
    }

    function handleCsvOrJsonImport(inputEl) {
        const file = inputEl && inputEl.files && inputEl.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const raw = String(reader.result || '');
                const defaultDiff = document.getElementById('admDifficulty')?.value || 'Mixed';
                const imported = [];

                if (/\.json$/i.test(file.name) || raw.trim().startsWith('[') || raw.trim().startsWith('{')) {
                    const parsed = JSON.parse(raw);
                    const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.questions) ? parsed.questions : []);
                    arr.forEach(item => {
                        if (!item || typeof item !== 'object') return;
                        const lowerMap = { ...item };
                        Object.keys(item).forEach(k => { lowerMap[k.toLowerCase().trim()] = item[k]; });
                        const norm = _normalizeImportedRow(lowerMap, defaultDiff);
                        if (norm) imported.push(norm);
                    });
                } else {
                    const rows = _parseCsvRfc4180(raw);
                    if (rows.length < 2) throw new Error('CSV needs a header row + at least 1 question row.');
                    const headers = rows[0].map(h => h.toLowerCase().trim());
                    for (let r = 1; r < rows.length; r++) {
                        const obj = {};
                        headers.forEach((h, cIdx) => { obj[h] = rows[r][cIdx] ?? ''; });
                        const norm = _normalizeImportedRow(obj, defaultDiff);
                        if (norm) imported.push(norm);
                    }
                }

                if (!imported.length) throw new Error('No valid MCQ rows found. Check column headers (question, A, B, C, D, answer).');
                adminBulkStagedQuestions = [...(adminBulkStagedQuestions || []), ...imported];
                if (typeof renderAdminBulkStagingQueue === 'function') renderAdminBulkStagingQueue();
                setTimeout(() => auditBulkQueueQuality(false), 120);
                showNotification(`📊 Imported ${imported.length} MCQs from ${file.name} into Bulk Staging!`);
            } catch (err) {
                showNotification('❌ Import Error: ' + err.message);
            } finally {
                inputEl.value = '';
            }
        };
        reader.readAsText(file);
    }

    function downloadSampleCsvTemplate() {
        const csv = [
            'question,A,B,C,D,answer,explanation,difficulty,pyqTag,ncertRef',
            '"Which organelle is known as the powerhouse of the cell?","Ribosome","Mitochondria","Golgi apparatus","Lysosome","B","Mitochondria generate most of the cell\'s ATP through aerobic respiration.","Easy","NEET 2021","NCERT Class 11 • Pg 134"',
            '"The SI unit of electric flux $\\Phi_E$ is:","$\\text{N m}^2\\text{C}^{-1}$","$\\text{N C}^{-1}$","$\\text{V m}^{-1}$","$\\text{J C}^{-1}$","A","Electric flux $\\Phi_E = E \\cdot A$, so its SI unit is $(\\text{N/C})\\cdot \\text{m}^2 = \\text{N m}^2\\text{C}^{-1}$.","Medium","JEE Main 2023","NCERT Class 12 • Pg 25"'
        ].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'mcqsprep-bulk-template.csv';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        showNotification('⬇️ Downloaded mcqsprep-bulk-template.csv!');
    }

    // ==========================================
    // 4. 1-CLICK ADMIN AI COPILOT (USES EXISTING AI_WORKER_URL — $0 INFRA)
    // ==========================================
    async function _askAdminAiCopilot(promptText) {
        const user = (typeof auth !== 'undefined' && auth.currentUser) || null;
        if (!user) throw new Error('Admin Firebase Auth session required.');
        if (typeof AI_WORKER_URL === 'undefined' || !AI_WORKER_URL) throw new Error('AI Worker URL not configured.');

        const getTok = (force) => (typeof window.getFreshFirebaseIdToken === 'function'
            ? window.getFreshFirebaseIdToken(force)
            : user.getIdToken(force));

        let token = await getTok(false);
        let refreshed = false;

        for (let attempt = 1; attempt <= 2; attempt++) {
            const res = await fetch(AI_WORKER_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
                body: JSON.stringify({ mode: 'chat', text: promptText, conversationHistory: [] })
            });
            if (res.status === 401 && !refreshed) {
                refreshed = true;
                token = await getTok(true);
                attempt--;
                continue;
            }
            const data = await res.json().catch(() => ({}));
            if (res.status === 429) throw new Error('AI rate limit reached — pause briefly and retry.');
            if (!res.ok || data.error) {
                if (res.status === 503 && attempt === 1) {
                    await new Promise(r => setTimeout(r, 2000));
                    continue;
                }
                throw new Error(data.error || `AI request failed (${res.status})`);
            }
            return String(data.reply || '').trim();
        }
        throw new Error('AI Copilot could not respond.');
    }

    async function aiDraftSingleExplanation(solveAnswerToo = false, btnEl = null) {
        const q = (document.getElementById('admQuestion')?.value || '').trim();
        const a = (document.getElementById('admOptA')?.value || '').trim();
        const b = (document.getElementById('admOptB')?.value || '').trim();
        const c = (document.getElementById('admOptC')?.value || '').trim();
        const d = (document.getElementById('admOptD')?.value || '').trim();
        const corr = Array.from(document.querySelectorAll('.admCorrectCb:checked')).map(cb => cb.value);
        if (!q) return showNotification('⚠️ Enter a Question first.');
        if (!solveAnswerToo && !corr.length) return showNotification('⚠️ Tick the Correct Answer first, or click "✨ AI Solve + Answer".');

        const orig = btnEl ? btnEl.innerHTML : '';
        if (btnEl) { btnEl.disabled = true; btnEl.innerHTML = '⏳ AI Thinking...'; }

        try {
            const pathCtx = Array.isArray(adminSelectedPath) ? adminSelectedPath.join(' > ') : '';
            const prompt = solveAnswerToo
                ? `You are an expert Indian NEET/JEE/NCERT teacher. Solve this MCQ accurately.\nTopic: ${pathCtx}\nQuestion: ${q}\nA) ${a}\nB) ${b}\nC) ${c}\nD) ${d}\n\nRespond STRICTLY in this exact format (no extra greeting):\nANSWER: <single letter A, B, C, or D>\nDIFFICULTY: <Easy, Medium, or Hard>\nNCERT: <e.g. NCERT Class 11 • Ch Name or General>\nEXPLANATION: <Concise 2-4 line NCERT-aligned step-by-step explanation using $LaTeX$ where needed>`
                : `You are an expert Indian NEET/JEE/NCERT teacher. Write ONLY a crisp, exam-ready 2–4 line NCERT-aligned explanation (use $LaTeX$ for math/chemistry formulas, no greeting or heading) explaining why Option ${corr.join(', ')} is correct:\nTopic: ${pathCtx}\nQuestion: ${q}\nA) ${a}\nB) ${b}\nC) ${c}\nD) ${d}`;

            const reply = await _askAdminAiCopilot(prompt);

            if (solveAnswerToo) {
                const ansM = reply.match(/ANSWER\s*:\s*\(?([A-D])\)?/i);
                const diffM = reply.match(/DIFFICULTY\s*:\s*(Easy|Medium|Hard)/i);
                const ncertM = reply.match(/NCERT\s*:\s*([^\n]+)/i);
                const expM = reply.match(/EXPLANATION\s*:\s*([\s\S]+)$/i);

                if (ansM) {
                    const lettr = ansM[1].toUpperCase();
                    document.querySelectorAll('.admCorrectCb').forEach(cb => { cb.checked = cb.value === lettr; });
                }
                if (diffM && document.getElementById('admDifficulty')) {
                    document.getElementById('admDifficulty').value = diffM[1].charAt(0).toUpperCase() + diffM[1].slice(1).toLowerCase();
                }
                if (ncertM && document.getElementById('admNcertRef') && !/^(none|n\/a|general)$/i.test(ncertM[1].trim())) {
                    document.getElementById('admNcertRef').value = ncertM[1].trim().slice(0, 48);
                }
                if (document.getElementById('admExplanation')) {
                    document.getElementById('admExplanation').value = (expM ? expM[1] : reply).trim();
                }
                showNotification(`✨ AI solved Answer (${ansM ? ansM[1].toUpperCase() : '?'}), tagged metadata & drafted explanation!`);
            } else {
                const cleanExp = reply.replace(/^(?:\*\*)?(?:Explanation|Solution)(?:\*\*)?\s*[:\-]\s*/i, '').trim();
                document.getElementById('admExplanation').value = cleanExp;
                showNotification('✨ AI drafted NCERT explanation!');
            }
            if (typeof updateAdminLiveFormulaPreview === 'function') updateAdminLiveFormulaPreview();
        } catch (err) {
            showNotification('❌ AI Copilot: ' + err.message);
        } finally {
            if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = orig; }
        }
    }

    async function aiFillMissingBulkExplanations() {
        if (_bulkAiRunning) {
            _bulkAiCancelFlag = true;
            return;
        }
        const targets = [];
        (adminBulkStagedQuestions || []).forEach((item, idx) => {
            if (!_stripHtml(item.explanation) && item.question.trim() && item.correctAnswers.length > 0) {
                targets.push(idx);
            }
        });
        if (!targets.length) return showNotification('✅ All staged MCQs already have explanations (or need a correct answer first).');

        const btn = document.getElementById('aostBulkAiExpBtn');
        _bulkAiRunning = true;
        _bulkAiCancelFlag = false;
        let done = 0;

        try {
            const pathCtx = Array.isArray(adminSelectedPath) ? adminSelectedPath.join(' > ') : '';
            for (const idx of targets) {
                if (_bulkAiCancelFlag) break;
                const item = adminBulkStagedQuestions[idx];
                if (!item) continue;
                if (btn) btn.innerHTML = `⏹ Stop AI (${done + 1}/${targets.length})`;

                const prompt = `Write ONLY a crisp 2-3 line NCERT explanation (use $LaTeX$ for formulas, no heading/greeting) explaining why Option ${item.correctAnswers.join(', ')} is correct:\nTopic: ${pathCtx}\nQ: ${item.question}\nA) ${item.options.A}\nB) ${item.options.B}\nC) ${item.options.C}\nD) ${item.options.D}`;
                try {
                    const reply = await _askAdminAiCopilot(prompt);
                    item.explanation = reply.replace(/^(?:\*\*)?(?:Explanation|Solution)(?:\*\*)?\s*[:\-]\s*/i, '').trim();
                    done++;
                    if (typeof refreshSingleBulkCardPreview === 'function') refreshSingleBulkCardPreview(idx);
                } catch (e) {
                    showNotification(`⚠️ Stopped at Q#${idx + 1}: ${e.message}`);
                    break;
                }
            }
            if (typeof renderAdminBulkStagingQueue === 'function') renderAdminBulkStagingQueue();
            showNotification(`✨ AI filled ${done} missing explanation(s)!`);
        } finally {
            _bulkAiRunning = false;
            _bulkAiCancelFlag = false;
            if (btn) btn.innerHTML = '✨ AI Fill Missing Explanations';
        }
    }

    async function aiDraftFormulasForChapter(btnEl) {
        const chapPath = Array.isArray(adminFmPickPath) ? adminFmPickPath.join(' > ') : '';
        if (!chapPath) return showNotification('⚠️ Select a chapter folder first.');
        const orig = btnEl ? btnEl.innerHTML : '';
        if (btnEl) { btnEl.disabled = true; btnEl.innerHTML = '⏳ AI Drafting 6 High-Yield Cards...'; }
        try {
            const prompt = `Generate 6 ultra-high-yield Indian NEET/JEE exam revision cards for the chapter "${chapPath}".\nOutput STRICTLY 6 lines in this exact pipe format (no numbering, no markdown code fence, no intro/outro):\nCard Title || Formula or crisp NCERT fact (use $LaTeX$ for math/chemistry) || tag\n\nAllowed tags: formula, mnemonic, ncert, reaction, exception`;
            const reply = await _askAdminAiCopilot(prompt);
            const cleanLines = reply.replace(/```[a-z]*\n?/gi, '').replace(/```/g, '').trim();
            const inp = document.getElementById('admFmBulkInput');
            if (inp) {
                inp.value = cleanLines;
                if (typeof bulkAppendAdminFormulaCards === 'function') bulkAppendAdminFormulaCards();
            }
        } catch (err) {
            showNotification('❌ AI Formula Draft: ' + err.message);
        } finally {
            if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = orig; }
        }
    }

    async function aiDraftFlashcardsForChapter(btnEl) {
        const chapPath = Array.isArray(adminFcPickPath) ? adminFcPickPath.join(' > ') : '';
        if (!chapPath) return showNotification('⚠️ Select a target path first.');
        const orig = btnEl ? btnEl.innerHTML : '';
        if (btnEl) { btnEl.disabled = true; btnEl.innerHTML = '⏳ AI Drafting 6 Flashcards...'; }
        try {
            const prompt = `Generate 6 crisp active-recall 3D Flashcards for Indian NEET/JEE students on "${chapPath}".\nOutput STRICTLY 6 lines in this exact format (no numbering, no code fence, no intro):\nFront Prompt/Concept || Back Answer/Formula (use $LaTeX$ where needed) || Short NCERT Reference`;
            const reply = await _askAdminAiCopilot(prompt);
            const cleanLines = reply.replace(/```[a-z]*\n?/gi, '').replace(/```/g, '').trim();
            const inp = document.getElementById('admFcBulkInput');
            if (inp) {
                inp.value = cleanLines;
                inp.scrollIntoView({ behavior: 'smooth', block: 'center' });
                showNotification('✨ 6 AI Flashcards drafted into Bulk Box — review & click 📚 Upload All Bulk Flashcards!');
            }
        } catch (err) {
            showNotification('❌ AI Flashcards Draft: ' + err.message);
        } finally {
            if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = orig; }
        }
    }

    // ==========================================
    // 5. NON-DESTRUCTIVE DOM MOUNTERS & FIREWALL WRAPPERS
    // ==========================================
    function _mountUploadStudioEnhancements() {
        _mountFuzzyPathPicker();

        // Mount CSV / JSON Importer inside Smart Parser Box
        const smartPasteInp = document.getElementById('admSmartPasteInput');
        if (smartPasteInp && !document.getElementById('aostCsvImportStrip')) {
            const strip = document.createElement('div');
            strip.id = 'aostCsvImportStrip';
            strip.style.cssText = 'display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-top:10px; padding-top:10px; border-top:1px dashed rgba(148,163,184,0.22);';
            strip.innerHTML = `
                <div style="font-size:11.5px; color:#94a3b8;">📊 <b>Excel / Sheets / JSON Importer:</b> Load structured question banks straight into Bulk Staging</div>
                <div style="display:flex; gap:7px; flex-wrap:wrap;">
                    <input type="file" id="aostCsvJsonFile" accept=".csv,.json,text/csv,application/json" style="display:none;" onchange="window.McqsAdminOSTurbo.handleCsvOrJsonImport(this)">
                    <button type="button" class="aost-chip-btn" style="border-color:rgba(16,185,129,0.5); color:#34d399;" onclick="document.getElementById('aostCsvJsonFile').click()">📥 Import CSV / JSON</button>
                    <button type="button" class="aost-chip-btn" onclick="window.McqsAdminOSTurbo.downloadSampleCsvTemplate()">⬇️ Sample CSV Template</button>
                </div>
            `;
            smartPasteInp.parentNode.insertBefore(strip, smartPasteInp.nextSibling);
        }

        // Mount AI Copilot & Quality Firewall Bar in Single MCQ Form
        const mcqForm = document.getElementById('admin-mcq-form');
        const qBox = document.getElementById('admQuestion');
        if (mcqForm && qBox && !document.getElementById('aostSingleAiCopilotBar')) {
            const aiBar = document.createElement('div');
            aiBar.id = 'aostSingleAiCopilotBar';
            aiBar.className = 'aost-ai-bar';
            aiBar.innerHTML = `
                <div style="font-size:12px; font-weight:900; color:#ddd6fe;">✨ Admin AI Copilot &amp; Quality Firewall <span style="font-weight:600; color:#94a3b8; font-size:11px;">(Ctrl+Enter Save • Alt+1–4 Answer)</span></div>
                <div style="display:flex; gap:7px; flex-wrap:wrap;">
                    <button type="button" class="aost-ai-btn" onclick="window.McqsAdminOSTurbo.aiDraftSingleExplanation(false, this)">✨ AI Write Explanation</button>
                    <button type="button" class="aost-ai-btn secondary" onclick="window.McqsAdminOSTurbo.aiDraftSingleExplanation(true, this)">🧠 AI Solve + Answer + Tag</button>
                    <button type="button" class="aost-chip-btn" style="border-color:rgba(16,185,129,0.5); color:#34d399;" onclick="window.McqsAdminOSTurbo.auditSingleFormQuality()">🛡️ Check Dupes &amp; LaTeX</button>
                </div>
            `;
            const targetAnchor = qBox.previousElementSibling || qBox;
            targetAnchor.parentNode.insertBefore(aiBar, targetAnchor);

            const guardBox = document.createElement('div');
            guardBox.id = 'aostSingleGuardBox';
            guardBox.className = 'aost-guard-box';
            mcqForm.appendChild(guardBox);
        }

        // Mount Bulk AI Copilot + Audit Controls inside Bulk Staging Panel
        const bulkBtn = document.getElementById('btnUploadAllBulkMCQs');
        if (bulkBtn && !document.getElementById('aostBulkAiExpBtn')) {
            bulkBtn.insertAdjacentHTML('beforebegin', `
                <button type="button" id="aostBulkAiExpBtn" class="aost-ai-btn" style="padding:6px 11px; font-size:11.5px;" onclick="window.McqsAdminOSTurbo.aiFillMissingBulkExplanations()">✨ AI Fill Missing Explanations</button>
                <button type="button" class="aost-chip-btn" style="border-color:rgba(16,185,129,0.5); color:#34d399;" onclick="window.McqsAdminOSTurbo.auditBulkQueueQuality(false)">🛡️ Audit Dupes &amp; LaTeX</button>
            `);
            const stagingPanel = document.getElementById('admBulkStagingPanel');
            if (stagingPanel && !document.getElementById('aostBulkAuditBox')) {
                const bBox = document.createElement('div');
                bBox.id = 'aostBulkAuditBox';
                bBox.className = 'aost-guard-box';
                bBox.style.marginBottom = '12px';
                const listEl = document.getElementById('admBulkCardsList');
                if (listEl) listEl.parentNode.insertBefore(bBox, listEl);
            }
        }
    }

    function _mountStudyAssetAiButtons() {
        const fmBulk = document.getElementById('admFmBulkInput');
        if (fmBulk && !document.getElementById('aostFmAiDraftBtn')) {
            const btn = document.createElement('button');
            btn.id = 'aostFmAiDraftBtn';
            btn.type = 'button';
            btn.className = 'aost-ai-btn';
            btn.style.marginLeft = '8px';
            btn.innerHTML = '✨ AI Draft 6 Formulas for Chapter';
            btn.onclick = () => aiDraftFormulasForChapter(btn);
            const nextBtn = fmBulk.nextElementSibling;
            if (nextBtn) nextBtn.parentNode.insertBefore(btn, nextBtn.nextSibling);
        }

        const fcBulk = document.getElementById('admFcBulkInput');
        if (fcBulk && !document.getElementById('aostFcAiDraftBtn')) {
            const btn = document.createElement('button');
            btn.id = 'aostFcAiDraftBtn';
            btn.type = 'button';
            btn.className = 'aost-ai-btn';
            btn.style.marginLeft = '8px';
            btn.innerHTML = '✨ AI Draft 6 Flashcards for Topic';
            btn.onclick = () => aiDraftFlashcardsForChapter(btn);
            const nextBtn = fcBulk.nextElementSibling;
            if (nextBtn) nextBtn.parentNode.insertBefore(btn, nextBtn.nextSibling);
        }
    }

    function _installSafeWrappers() {
        // Keep Fuzzy Picker synced whenever selectors rebuild
        if (typeof window._buildAdminSelectors === 'function' && !window._buildAdminSelectors.__aostWrapped) {
            const orig = window._buildAdminSelectors;
            const wrapped = function(...args) {
                const res = orig.apply(this, args);
                _mountUploadStudioEnhancements();
                return res;
            };
            wrapped.__aostWrapped = true;
            window._buildAdminSelectors = wrapped;
        }

        // Pre-Upload Quality & Duplicate Firewall on Single Upload
        if (typeof window.processAdminUpload === 'function' && !window.processAdminUpload.__aostWrapped) {
            const origUpload = window.processAdminUpload;
            const wrapped = async function(...args) {
                const type = document.getElementById('admResourceType')?.value || 'mcq';
                if (type === 'mcq') {
                    const audit = await auditSingleFormQuality();
                    if (audit.errors.length > 0 && audit.errors.some(e => e.includes('Unbalanced'))) {
                        if (!confirm(`⚠️ KaTeX Math Warning:\n• ${audit.errors.join('\n• ')}\n\nUpload anyway?`)) return;
                    }
                    if (audit.isDuplicate) {
                        if (!confirm('🔁 Duplicate Firewall Alert: An identical question already exists in this folder!\n\nClick OK to upload anyway, or Cancel to skip.')) return;
                    }
                }
                const res = await origUpload.apply(this, args);
                const tp = Array.isArray(adminSelectedPath) ? adminSelectedPath.join(' > ') : '';
                if (tp) _folderSigCache.delete(tp);
                return res;
            };
            wrapped.__aostWrapped = true;
            window.processAdminUpload = wrapped;
        }

        // Pre-Upload Quality & Duplicate Firewall on Bulk Upload
        if (typeof window.uploadAllBulkStagedMCQs === 'function' && !window.uploadAllBulkStagedMCQs.__aostWrapped) {
            const origBulk = window.uploadAllBulkStagedMCQs;
            const wrapped = async function(...args) {
                const audit = await auditBulkQueueQuality(true);
                if (!audit.proceed) return;
                if (audit.latexErrs.length > 0) {
                    if (!confirm(`⚠️ ${audit.latexErrs.length} staged question(s) have unbalanced $ LaTeX delimiters (Q#${audit.latexErrs.map(x => x.idx + 1).join(', #')}).\n\nUpload anyway?`)) return;
                }
                const res = await origBulk.apply(this, args);
                const tp = Array.isArray(adminSelectedPath) ? adminSelectedPath.join(' > ') : '';
                if (tp) _folderSigCache.delete(tp);
                return res;
            };
            wrapped.__aostWrapped = true;
            window.uploadAllBulkStagedMCQs = wrapped;
        }
    }

    // Turbo Upload Keyboard Shortcuts (Ctrl+Enter to Save, Alt+1..4 for Correct Option A..D)
    if (!window._aostUploadHotkeysBound) {
        window._aostUploadHotkeysBound = true;
        document.addEventListener('keydown', (e) => {
            const upView = document.getElementById('admin-upload-view');
            if (!upView || upView.style.display === 'none') return;
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                const formArea = document.getElementById('upload-form-area');
                if (formArea && formArea.style.display !== 'none' && (!adminBulkStagedQuestions || adminBulkStagedQuestions.length === 0)) {
                    e.preventDefault();
                    if (typeof processAdminUpload === 'function') processAdminUpload();
                }
            } else if (e.altKey && !e.ctrlKey && !e.metaKey && ['1', '2', '3', '4'].includes(e.key)) {
                const map = { '1': 'A', '2': 'B', '3': 'C', '4': 'D' };
                const cb = document.querySelector(`.admCorrectCb[value="${map[e.key]}"]`);
                if (cb) {
                    e.preventDefault();
                    cb.checked = !cb.checked;
                    showNotification(`✅ Option ${map[e.key]} ${cb.checked ? 'marked Correct' : 'unmarked'}`);
                }
            }
        });
    }

    function mountForTab(activeTab) {
        _injectCss();
        _installSafeWrappers();
        const run = () => {
            if (activeTab === 'upload') _mountUploadStudioEnhancements();
            else if (activeTab === 'formula-sheets' || activeTab === 'flashcards') _mountStudyAssetAiButtons();
        };
        run();
        setTimeout(run, 75);
    }

    window.McqsAdminOSTurbo = {
        __version: '2050.3.0',
        mountForTab,
        auditSingleFormQuality,
        auditBulkQueueQuality,
        removeBulkDuplicates,
        handleCsvOrJsonImport,
        downloadSampleCsvTemplate,
        aiDraftSingleExplanation,
        aiFillMissingBulkExplanations,
        aiDraftFormulasForChapter,
        aiDraftFlashcardsForChapter,
        _pickFuzzy: (idx) => { if (_fuzzyMatches[idx]) _selectUploadPathArr(_fuzzyMatches[idx].pathArr); },
        _pickRecent: (enc) => {
            try { _selectUploadPathArr(JSON.parse(decodeURIComponent(enc))); } catch (e) {}
        }
    };
})();