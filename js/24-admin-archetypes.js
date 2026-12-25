// ==========================================
// 24. MCQsPrep NTA QUESTION ARCHETYPES, OPTION-LEVEL IMAGES & VISUAL TABLE RE-EDITOR
//     Institute-Grade Milestone A3 (Lazy-loaded strictly inside Admin — 0 KB for Students)
// ==========================================
(function initMcqsAdminArchetypesV1() {
    if (window.McqsAdminArchetypes && window.McqsAdminArchetypes.__version === 'A3.1.0') return;

    const OPT_KEYS = ['A', 'B', 'C', 'D'];
    const NTA_AR_OPTIONS = {
        A: 'Both Assertion (A) and Reason (R) are true and Reason (R) is the correct explanation of Assertion (A).',
        B: 'Both Assertion (A) and Reason (R) are true but Reason (R) is NOT the correct explanation of Assertion (A).',
        C: 'Assertion (A) is true but Reason (R) is false.',
        D: 'Assertion (A) is false but Reason (R) is true.'
    };
    const NTA_STMT_OPTIONS = {
        A: 'Both Statement I and Statement II are correct.',
        B: 'Both Statement I and Statement II are incorrect.',
        C: 'Statement I is correct but Statement II is incorrect.',
        D: 'Statement I is incorrect but Statement II is correct.'
    };

    const _st = {
        // Single MCQ Studio State
        archetype: 'standard',
        passageEnabled: false,
        passageLocked: false,
        passageText: '',
        singleOptImages: { A: null, B: null, C: null, D: null }, // { blob, previewUrl }
        // Split-Screen Edit Modal State
        editPassageText: '',
        editMatchTable: null, // { rows, cols, headers[], cells[][] }
        editOptImages: { A: null, B: null, C: null, D: null } // { url, blob, previewUrl }
    };

    function _esc(s) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(s);
        return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _injectCss() {
        if (document.getElementById('mcqs-admin-archetypes-css')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-admin-archetypes-css';
        st.textContent = `
            .arch-bar {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 6px;
                background: linear-gradient(145deg, rgba(16, 23, 42, 0.98), rgba(10, 14, 24, 0.98));
                border: 1px solid rgba(253, 184, 19, 0.35);
                border-radius: 11px;
                padding: 8px 10px;
                margin-bottom: 12px;
            }
            .arch-pill {
                padding: 5px 10px;
                border-radius: 8px;
                font-size: 11.5px;
                font-weight: 800;
                border: 1px solid #334155;
                background: #141c2f;
                color: #cbd5e1;
                cursor: pointer;
                font-family: inherit;
                display: inline-flex;
                align-items: center;
                gap: 4px;
                transition: 0.13s ease;
            }
            .arch-pill:hover { border-color: #fdb813; color: #fff; }
            .arch-pill.active {
                background: rgba(253, 184, 19, 0.2);
                border-color: #fdb813;
                color: #fdb813;
            }
            .arch-passage-panel {
                background: #0d1424;
                border: 1.5px solid rgba(56, 189, 248, 0.45);
                border-left: 4px solid #38bdf8;
                border-radius: 11px;
                padding: 11px 13px;
                margin-bottom: 12px;
            }
            .arch-opt-cell {
                display: flex;
                flex-direction: column;
                gap: 5px;
                background: #0d1322;
                border: 1px solid #263147;
                border-radius: 10px;
                padding: 7px 9px;
            }
            .arch-opt-top-row {
                display: flex;
                align-items: center;
                gap: 6px;
            }
            .arch-opt-mini-btn {
                background: rgba(56, 189, 248, 0.14);
                border: 1px solid rgba(56, 189, 248, 0.4);
                color: #38bdf8;
                border-radius: 6px;
                padding: 4px 7px;
                font-size: 11px;
                font-weight: 800;
                cursor: pointer;
                flex-shrink: 0;
                font-family: inherit;
            }
            .arch-opt-mini-btn:hover { background: rgba(56, 189, 248, 0.26); color: #fff; }
            .arch-opt-mini-btn.green {
                background: rgba(16, 185, 129, 0.14);
                border-color: rgba(16, 185, 129, 0.4);
                color: #34d399;
            }
            .arch-opt-thumb {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                background: #ffffff;
                border-radius: 7px;
                padding: 5px 8px;
                border: 1px solid rgba(56, 189, 248, 0.5);
            }
            .arch-opt-thumb img {
                max-height: 68px;
                max-width: calc(100% - 34px);
                object-fit: contain;
                display: block;
                border-radius: 4px;
            }
            .arch-ed-tbl-box {
                background: #0b101d;
                border: 1.5px solid rgba(168, 85, 247, 0.45);
                border-left: 4px solid #a855f7;
                border-radius: 11px;
                padding: 10px 12px;
            }
        `;
        document.head.appendChild(st);
    }

    // =========================================================================
    // HTML BUILDERS & PARSERS (PASSAGE, OPTION IMAGE, MATCH TABLE)
    // =========================================================================
    function buildPassageHtml(rawText) {
        const clean = String(rawText || '').trim();
        if (!clean) return '';
        const body = typeof formatMultilineTextToHtml === 'function' ? formatMultilineTextToHtml(clean) : _esc(clean).replace(/\n/g, '<br>');
        return `<div class="mcq-passage-box"><div class="mcq-passage-title">📖 Passage / Case Study</div><div class="mcq-passage-body">${body}</div></div>`;
    }

    function buildOptionImageHtml(url, letter) {
        if (!url) return '';
        const safeUrl = _esc(url);
        return `<div class="mcq-opt-img-wrap"><img src="${safeUrl}" alt="Option ${letter}" class="mcq-opt-img" title="Tap zoom icon or image to inspect"></div>`;
    }

    function buildTableHtmlFromObj(mt) {
        if (!mt || !mt.rows || !mt.cols) return '';
        let hasAny = false;
        let thead = '<tr>';
        for (let c = 0; c < mt.cols; c++) {
            thead += `<th>${String(mt.headers[c] || `Column ${c + 1}`).trim()}</th>`;
        }
        thead += '</tr>';
        let tbody = '';
        for (let r = 0; r < mt.rows; r++) {
            let tds = '';
            let rowHas = false;
            for (let c = 0; c < mt.cols; c++) {
                const v = String((mt.cells[r] && mt.cells[r][c]) || '').trim();
                if (v) rowHas = true;
                const formatted = typeof formatCellWithBoldPrefix === 'function' ? formatCellWithBoldPrefix(v) : v;
                tds += `<td>${formatted}</td>`;
            }
            if (rowHas) { hasAny = true; tbody += `<tr>${tds}</tr>`; }
        }
        if (!hasAny) return '';
        return `<div class="mcq-match-table-wrap"><table class="mcq-match-table"><thead>${thead}</thead><tbody>${tbody}</tbody></table></div>`;
    }

    function _extractPartsFromQuestionHtml(rawHtml) {
        const str = String(rawHtml || '');
        if (!/<(?:div|table)\b/i.test(str) || typeof DOMParser === 'undefined') {
            return { stemText: str.replace(/<br\s*\/?>/gi, '\n'), passageText: '', matchTable: null };
        }
        const doc = new DOMParser().parseFromString(`<div>${str}</div>`, 'text/html');
        const root = doc.body.firstElementChild;
        let passageText = '';
        let matchTable = null;

        // 1. Extract Passage Box if present
        const passEl = root.querySelector('.mcq-passage-box');
        if (passEl) {
            const bodyEl = passEl.querySelector('.mcq-passage-body') || passEl;
            passageText = bodyEl.innerHTML.replace(/<br\s*\/?>/gi, '\n').trim();
            passEl.remove();
        }

        // 2. Extract Match-the-Column Table if present
        const tblEl = root.querySelector('table.mcq-match-table');
        if (tblEl) {
            const headers = Array.from(tblEl.querySelectorAll('thead th')).map(th => th.innerHTML.trim());
            const bodyRows = Array.from(tblEl.querySelectorAll('tbody tr')).map(tr =>
                Array.from(tr.querySelectorAll('td')).map(td => td.innerHTML.replace(/<\/?b>/gi, '').trim())
            );
            const cols = Math.max(2, Math.min(5, headers.length || (bodyRows[0]?.length || 2)));
            const rows = Math.max(1, Math.min(15, bodyRows.length));
            const paddedHeaders = ['Column I', 'Column II', 'Column III', 'Column IV', 'Column V'];
            headers.forEach((h, i) => { if (i < 5 && h) paddedHeaders[i] = h; });
            const paddedCells = [];
            for (let r = 0; r < rows; r++) {
                const row = ['', '', '', '', ''];
                for (let c = 0; c < cols; c++) row[c] = (bodyRows[r] && bodyRows[r][c]) || '';
                paddedCells.push(row);
            }
            matchTable = { rows, cols, headers: paddedHeaders, cells: paddedCells };
            const wrap = tblEl.closest('.mcq-match-table-wrap') || tblEl;
            wrap.remove();
        }

        const stemText = root.innerHTML.replace(/<br\s*\/?>/gi, '\n').trim();
        return { stemText, passageText, matchTable };
    }

    function _extractPartsFromOptionHtml(rawOpt) {
        const str = String(rawOpt || '');
        if (!/<img\b/i.test(str) || typeof DOMParser === 'undefined') {
            return { text: str, imgUrl: '' };
        }
        const doc = new DOMParser().parseFromString(`<div>${str}</div>`, 'text/html');
        const root = doc.body.firstElementChild;
        const img = root.querySelector('img');
        const imgUrl = img ? (img.getAttribute('src') || '') : '';
        const wrap = img ? (img.closest('.mcq-opt-img-wrap') || img) : null;
        if (wrap) wrap.remove();
        return { text: root.innerHTML.trim(), imgUrl };
    }

    function _triggerSinglePreviewRefresh() {
        if (typeof updateAdminLiveFormulaPreview === 'function') updateAdminLiveFormulaPreview();
        const qEl = document.getElementById('admQuestion');
        if (qEl) qEl.dispatchEvent(new Event('input', { bubbles: true }));
    }

    // =========================================================================
    // 1. 🎯 1-CLICK NTA ARCHETYPES & OPTION IMAGES IN SINGLE MCQ STUDIO
    // =========================================================================
    function applyArchetypeTemplate(kind) {
        _st.archetype = kind;
        document.querySelectorAll('.arch-pill[data-arch-kind]').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-arch-kind') === kind);
        });

        const fmtSel = document.getElementById('admQuestionFormat');
        const qBox = document.getElementById('admQuestion');
        const setFmt = (val) => {
            if (fmtSel) {
                fmtSel.value = val;
                fmtSel.dispatchEvent(new Event('change'));
            }
        };

        if (kind === 'assertion_reason') {
            setFmt('mcq');
            if (qBox && !/Assertion\s*\(A\)/i.test(qBox.value)) {
                const existing = qBox.value.trim();
                qBox.value = existing
                    ? `Given below are two statements: one is labelled as Assertion (A) and the other is labelled as Reason (R).\n<b>Assertion (A):</b> ${existing}\n<b>Reason (R):</b> `
                    : `Given below are two statements: one is labelled as Assertion (A) and the other is labelled as Reason (R).\n<b>Assertion (A):</b> \n<b>Reason (R):</b> `;
            }
            OPT_KEYS.forEach(k => {
                const el = document.getElementById('admOpt' + k);
                if (el) el.value = NTA_AR_OPTIONS[k];
            });
            showNotification('⚖️ Assertion–Reason NTA Template loaded! Just fill (A) & (R).');
        } else if (kind === 'statement_pair') {
            setFmt('mcq');
            if (qBox && !/Statement\s+I/i.test(qBox.value)) {
                qBox.value = `Given below are two statements:\n<b>Statement I:</b> \n<b>Statement II:</b> \n\nIn the light of the above statements, choose the most appropriate answer from the options given below:`;
            }
            OPT_KEYS.forEach(k => {
                const el = document.getElementById('admOpt' + k);
                if (el) el.value = NTA_STMT_OPTIONS[k];
            });
            showNotification('📑 Statement I & II NTA Template loaded!');
        } else if (kind === 'match_column') {
            setFmt('mcq');
            if (qBox && !qBox.value.trim()) {
                qBox.value = 'Match List-I with List-II and choose the correct answer from the options given below:';
            }
            const drwBtn = document.querySelector('.st25-drawer-btn[data-drw="st25DrwTbl"]');
            const drwEl = document.querySelector('[data-st25-drawer="st25DrwTbl"]');
            if (drwEl && drwEl.style.display === 'none' && drwBtn) drwBtn.click();
            const tblCb = document.getElementById('admEnableMatchTable');
            if (tblCb && !tblCb.checked) {
                tblCb.checked = true;
                if (typeof toggleAdminMatchTableBuilder === 'function') toggleAdminMatchTableBuilder(true);
            }
            if (!document.getElementById('admOptA')?.value.trim()) {
                document.getElementById('admOptA').value = 'a-i, b-ii, c-iii, d-iv';
                document.getElementById('admOptB').value = 'a-ii, b-i, c-iv, d-iii';
                document.getElementById('admOptC').value = 'a-iii, b-iv, c-i, d-ii';
                document.getElementById('admOptD').value = 'a-iv, b-iii, c-ii, d-i';
            }
            showNotification('📊 Match-the-Column Builder & Option skeleton ready!');
        } else if (kind === 'case_study') {
            _st.passageEnabled = true;
            _renderSinglePassageBox();
            document.getElementById('archSinglePassageTxt')?.focus();
            showNotification('📖 Case-Study / Passage box opened! Tick 🔒 Lock to reuse across Q1–Q4.');
        } else if (kind === 'numerical') {
            setFmt('numerical');
            showNotification('🔢 JEE Numerical / Integer mode active!');
        } else {
            setFmt('mcq');
        }
        _triggerSinglePreviewRefresh();
    }

    function _renderSinglePassageBox() {
        const host = document.getElementById('archSinglePassageHost');
        if (!host) return;
        if (!_st.passageEnabled) {
            host.innerHTML = '';
            return;
        }
        host.innerHTML = `
            <div class="arch-passage-panel">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
                    <span style="font-size:11.5px; font-weight:900; color:#38bdf8;">📖 SHARED PASSAGE / CASE STUDY (Renders Above Question)</span>
                    <div style="display:flex; align-items:center; gap:10px;">
                        <label style="display:flex; align-items:center; gap:5px; font-size:11.5px; color:#fdb813; font-weight:800; cursor:pointer; user-select:none;">
                            <input type="checkbox" ${_st.passageLocked ? 'checked' : ''} onchange="window.McqsAdminArchetypes._setPassageLock(this.checked)" style="accent-color:#fdb813;">
                            <span>🔒 Lock Passage for Next Q</span>
                        </label>
                        <button type="button" onclick="window.McqsAdminArchetypes._closePassageBox()" style="background:rgba(239,68,68,0.16); border:none; color:#f87171; border-radius:6px; padding:2px 8px; font-size:11px; font-weight:800; cursor:pointer;">✕</button>
                    </div>
                </div>
                <textarea id="archSinglePassageTxt" class="input-field" style="min-height:74px; margin:0; font-size:13px;" placeholder="Paste the Case Study paragraph or Comprehension Passage here (supports $LaTeX$)..." oninput="window.McqsAdminArchetypes._setPassageText(this.value)">${_esc(_st.passageText)}</textarea>
            </div>
        `;
    }

    function _renderSingleOptionImageThumb(letter) {
        const host = document.getElementById(`archSingleOptThumb_${letter}`);
        if (!host) return;
        const slot = _st.singleOptImages[letter];
        if (!slot || !slot.previewUrl) {
            host.innerHTML = '';
            return;
        }
        host.innerHTML = `
            <div class="arch-opt-thumb">
                <img src="${_esc(slot.previewUrl)}" alt="Option ${letter}">
                <button type="button" onclick="window.McqsAdminArchetypes._clearSingleOptImg('${letter}')" style="background:rgba(239,68,68,0.18); color:#ef4444; border:none; border-radius:6px; width:24px; height:24px; font-weight:900; cursor:pointer;">✕</button>
            </div>
        `;
    }

    function _applySingleOptImgBlob(letter, blob) {
        if (!blob || !OPT_KEYS.includes(letter)) return;
        _st.singleOptImages[letter] = { blob, previewUrl: URL.createObjectURL(blob) };
        _renderSingleOptionImageThumb(letter);
        _triggerSinglePreviewRefresh();
        showNotification(`🖼️ Attached image to Option ${letter}!`);
    }

    async function _triggerClipboardPasteForOpt(targetScope, letter, bulkIdx = -1) {
        try {
            if (navigator.clipboard && typeof navigator.clipboard.read === 'function') {
                const clip = await navigator.clipboard.read();
                for (const item of clip) {
                    const imgT = item.types.find(t => t.startsWith('image/'));
                    if (imgT) {
                        const blob = await item.getType(imgT);
                        if (targetScope === 'single') _applySingleOptImgBlob(letter, blob);
                        else if (targetScope === 'edit') _applyEditOptImgBlob(letter, blob);
                        else if (targetScope === 'bulk') _applyBulkOptImgBlob(bulkIdx, letter, blob);
                        return;
                    }
                }
            }
            showNotification(`📋 Click inside Option ${letter}'s text box and press Ctrl+V to paste your screenshot!`);
        } catch (e) {
            showNotification(`📋 Click inside Option ${letter}'s text box and press Ctrl+V to paste!`);
        }
    }

    function _mountSingleArchetypesAndOptImages() {
        const mcqForm = document.getElementById('admin-mcq-form');
        if (!mcqForm) return;

        // 1. Mount 1-Click NTA Archetype Bar right at top of Single MCQ Form
        if (!document.getElementById('archNtaArchetypeBar')) {
            const bar = document.createElement('div');
            bar.id = 'archNtaArchetypeBar';
            bar.className = 'arch-bar';
            bar.innerHTML = `
                <span style="font-size:10.5px; font-weight:900; color:#fdb813; margin-right:3px;">🎯 NTA FORMAT:</span>
                <button type="button" class="arch-pill active" data-arch-kind="standard" onclick="window.McqsAdminArchetypes.applyArchetypeTemplate('standard')">🔘 Standard</button>
                <button type="button" class="arch-pill" data-arch-kind="assertion_reason" onclick="window.McqsAdminArchetypes.applyArchetypeTemplate('assertion_reason')">⚖️ Assertion–Reason</button>
                <button type="button" class="arch-pill" data-arch-kind="statement_pair" onclick="window.McqsAdminArchetypes.applyArchetypeTemplate('statement_pair')">📑 Statement I &amp; II</button>
                <button type="button" class="arch-pill" data-arch-kind="match_column" onclick="window.McqsAdminArchetypes.applyArchetypeTemplate('match_column')">📊 Match Column</button>
                <button type="button" class="arch-pill" data-arch-kind="case_study" onclick="window.McqsAdminArchetypes.applyArchetypeTemplate('case_study')">📖 Case Study</button>
                <button type="button" class="arch-pill" data-arch-kind="numerical" onclick="window.McqsAdminArchetypes.applyArchetypeTemplate('numerical')">🔢 Numerical</button>
            `;
            mcqForm.insertBefore(bar, mcqForm.firstChild);

            const passHost = document.createElement('div');
            passHost.id = 'archSinglePassageHost';
            bar.parentNode.insertBefore(passHost, bar.nextSibling);
            _renderSinglePassageBox();
        }

        // 2. Upgrade Option A/B/C/D inputs with 📸 Upload & 📋 Paste Screenshot buttons + Ctrl+V paste
        OPT_KEYS.forEach(letter => {
            const inp = document.getElementById('admOpt' + letter);
            if (!inp || inp.dataset.archOptUpgraded === '1') return;
            inp.dataset.archOptUpgraded = '1';

            const cell = document.createElement('div');
            cell.className = 'arch-opt-cell';
            const topRow = document.createElement('div');
            topRow.className = 'arch-opt-top-row';

            inp.parentNode.insertBefore(cell, inp);
            inp.style.marginBottom = '0';
            inp.style.flex = '1';
            inp.style.minWidth = '0';
            topRow.appendChild(inp);

            const fileInp = document.createElement('input');
            fileInp.type = 'file';
            fileInp.accept = 'image/*';
            fileInp.id = `archSingleOptFile_${letter}`;
            fileInp.style.display = 'none';
            fileInp.onchange = () => {
                if (fileInp.files && fileInp.files[0]) _applySingleOptImgBlob(letter, fileInp.files[0]);
                fileInp.value = '';
            };

            const pasteBtn = document.createElement('button');
            pasteBtn.type = 'button';
            pasteBtn.className = 'arch-opt-mini-btn green';
            pasteBtn.title = `Paste Screenshot into Option ${letter}`;
            pasteBtn.innerText = '📋';
            pasteBtn.onclick = () => _triggerClipboardPasteForOpt('single', letter);

            const upBtn = document.createElement('button');
            upBtn.type = 'button';
            upBtn.className = 'arch-opt-mini-btn';
            upBtn.title = `Upload Image for Option ${letter}`;
            upBtn.innerText = '🖼️';
            upBtn.onclick = () => fileInp.click();

            topRow.appendChild(fileInp);
            topRow.appendChild(pasteBtn);
            topRow.appendChild(upBtn);
            cell.appendChild(topRow);

            const thumbHost = document.createElement('div');
            thumbHost.id = `archSingleOptThumb_${letter}`;
            cell.appendChild(thumbHost);

            inp.addEventListener('paste', (e) => {
                const items = e.clipboardData?.items;
                if (!items) return;
                for (const it of items) {
                    if (it.type && it.type.indexOf('image') !== -1) {
                        e.preventDefault();
                        e.stopPropagation();
                        _applySingleOptImgBlob(letter, it.getAsFile());
                        return;
                    }
                }
            });
            _renderSingleOptionImageThumb(letter);
        });
    }

    // =========================================================================
    // 2. 🖼️ OPTION IMAGES ON BULK STAGING CARDS
    // =========================================================================
    function _applyBulkOptImgBlob(idx, letter, blob) {
        const item = adminBulkStagedQuestions[idx];
        if (!item || !blob) return;
        item.optionImages = item.optionImages || {};
        item.optionImages[letter] = { blob, previewUrl: URL.createObjectURL(blob) };
        item.showTools = true;
        if (typeof renderAdminBulkStagingQueue === 'function') renderAdminBulkStagingQueue();
        showNotification(`🖼️ Attached image to Q#${idx + 1} Option ${letter}!`);
    }

    function _enhanceBulkCardsWithOptionImages() {
        (adminBulkStagedQuestions || []).forEach((item, idx) => {
            const drawer = document.getElementById(`bulkCardToolsDrawer_${idx}`);
            if (!drawer || drawer.dataset.archOptMounted === '1') return;
            drawer.dataset.archOptMounted = '1';
            const optImgs = item.optionImages || {};

            const row = document.createElement('div');
            row.style.cssText = 'margin-top:9px; padding-top:9px; border-top:1px dashed #263147;';
            row.innerHTML = `
                <div style="font-size:11px; font-weight:800; color:#38bdf8; margin-bottom:6px;">🖼️ Option Images (Chemistry Structures / Graphs for A, B, C, D):</div>
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(145px, 1fr)); gap:7px;">
                    ${OPT_KEYS.map(l => {
                        const slot = optImgs[l];
                        return `<div style="background:#0b0f19; border:1px solid ${slot?.previewUrl ? '#38bdf8' : '#263147'}; border-radius:7px; padding:6px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                                <b style="font-size:11px; color:#e2e8f0;">Opt ${l}</b>
                                <div style="display:flex; gap:4px;">
                                    <input type="file" id="archBulkOptF_${idx}_${l}" accept="image/*" style="display:none;" onchange="window.McqsAdminArchetypes._bulkOptFile(this, ${idx}, '${l}')">
                                    <button type="button" class="arch-opt-mini-btn green" style="padding:2px 5px; font-size:10px;" onclick="window.McqsAdminArchetypes._bulkOptPaste(${idx}, '${l}')">📋</button>
                                    <button type="button" class="arch-opt-mini-btn" style="padding:2px 5px; font-size:10px;" onclick="document.getElementById('archBulkOptF_${idx}_${l}').click()">🖼️</button>
                                    ${slot?.previewUrl ? `<button type="button" onclick="window.McqsAdminArchetypes._bulkOptClear(${idx}, '${l}')" style="background:rgba(239,68,68,0.2); color:#f87171; border:none; border-radius:4px; padding:1px 5px; font-size:10px; cursor:pointer;">✕</button>` : ''}
                                </div>
                            </div>
                            ${slot?.previewUrl ? `<div style="background:#fff; padding:4px; border-radius:5px; text-align:center;"><img src="${_esc(slot.previewUrl)}" style="max-height:52px; max-width:100%; object-fit:contain;"></div>` : ''}
                        </div>`;
                    }).join('')}
                </div>
            `;
            drawer.appendChild(row);
        });
    }

    // =========================================================================
    // 3. 📊 VISUAL MATCH-TABLE, PASSAGE & OPTION-IMAGE RE-EDITOR IN SPLIT EDITOR
    // =========================================================================
    function _applyEditOptImgBlob(letter, blob) {
        if (!blob || !OPT_KEYS.includes(letter)) return;
        _st.editOptImages[letter] = { url: '', blob, previewUrl: URL.createObjectURL(blob) };
        _renderEditOptImgSlot(letter);
        if (window.McqsAdminStudio2050) window.McqsAdminStudio2050._refreshEditPreview();
        showNotification(`🖼️ Updated Option ${letter} image in Editor!`);
    }

    function _renderEditOptImgSlot(letter) {
        const host = document.getElementById(`archEdOptThumb_${letter}`);
        if (!host) return;
        const slot = _st.editOptImages[letter];
        const src = slot?.previewUrl || slot?.url || '';
        if (!src) { host.innerHTML = ''; return; }
        host.innerHTML = `
            <div class="arch-opt-thumb" style="margin-top:4px;">
                <img src="${_esc(src)}" alt="Option ${letter}">
                <button type="button" onclick="window.McqsAdminArchetypes._clearEditOptImg('${letter}')" style="background:rgba(239,68,68,0.18); color:#ef4444; border:none; border-radius:6px; width:24px; height:24px; font-weight:900; cursor:pointer;">✕</button>
            </div>
        `;
    }

    function _renderEditVisualTable() {
        const host = document.getElementById('archEdMatchTableHost');
        if (!host) return;
        const mt = _st.editMatchTable;
        if (!mt) {
            host.innerHTML = `<button type="button" class="st25-btn" style="font-size:11px; padding:5px 10px; color:#c084fc; border-color:rgba(168,85,247,0.4);" onclick="window.McqsAdminArchetypes._edAddNewTable()">📊 + Add Visual Match-the-Column Table</button>`;
            return;
        }
        let ths = '';
        for (let c = 0; c < mt.cols; c++) {
            ths += `<th style="padding:3px;"><input type="text" class="input-field" value="${_esc(mt.headers[c] || `Column ${c + 1}`)}" oninput="window.McqsAdminArchetypes._edTblHeader(${c}, this.value)" style="margin:0; padding:5px 7px; font-size:11.5px; font-weight:800; color:#fdb813; background:#090d18;"></th>`;
        }
        let trs = '';
        for (let r = 0; r < mt.rows; r++) {
            let tds = '';
            for (let c = 0; c < mt.cols; c++) {
                tds += `<td style="padding:3px;"><input type="text" class="input-field" value="${_esc((mt.cells[r] && mt.cells[r][c]) || '')}" oninput="window.McqsAdminArchetypes._edTblCell(${r}, ${c}, this.value)" style="margin:0; padding:5px 7px; font-size:11.5px; background:#090d18;"></td>`;
            }
            trs += `<tr>${tds}</tr>`;
        }
        host.innerHTML = `
            <div class="arch-ed-tbl-box">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:7px;">
                    <span style="font-size:11px; font-weight:900; color:#c084fc;">📊 VISUAL MATCH-THE-COLUMN TABLE EDITOR (${mt.rows}×${mt.cols})</span>
                    <div style="display:flex; gap:5px; align-items:center;">
                        <button type="button" class="st25-btn" style="padding:2px 7px; font-size:10.5px;" onclick="window.McqsAdminArchetypes._edTblResize(1,0)">+Row</button>
                        <button type="button" class="st25-btn" style="padding:2px 7px; font-size:10.5px;" onclick="window.McqsAdminArchetypes._edTblResize(-1,0)">−Row</button>
                        <button type="button" class="st25-btn" style="padding:2px 7px; font-size:10.5px;" onclick="window.McqsAdminArchetypes._edTblResize(0,1)">+Col</button>
                        <button type="button" class="st25-btn" style="padding:2px 7px; font-size:10.5px;" onclick="window.McqsAdminArchetypes._edTblResize(0,-1)">−Col</button>
                        <button type="button" class="st25-btn" style="padding:2px 7px; font-size:10.5px; color:#f87171;" onclick="window.McqsAdminArchetypes._edRemoveTable()">✕</button>
                    </div>
                </div>
                <div style="overflow-x:auto;"><table style="width:100%; border-collapse:collapse;"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>
            </div>
        `;
    }

    function enhanceSplitEditModal(docId) {
        _injectCss();
        const d = (typeof loadedItemsCache === 'object' && loadedItemsCache[docId]) ? loadedItemsCache[docId] : null;
        const formCol = document.getElementById('st25EditFormCol');
        const qBox = document.getElementById('st25EdQuestion');
        if (!d || !formCol || !qBox) return;

        // 1. Parse Passage & Visual Table out of raw HTML
        const parsedQ = _extractPartsFromQuestionHtml(d.question || '');
        _st.editPassageText = parsedQ.passageText;
        _st.editMatchTable = parsedQ.matchTable;
        qBox.value = parsedQ.stemText;

        // Mount Passage box if present (or button to add one)
        const qWrapper = qBox.parentElement;
        if (qWrapper && !document.getElementById('archEdPassageHost')) {
            const pHost = document.createElement('div');
            pHost.id = 'archEdPassageHost';
            qWrapper.parentNode.insertBefore(pHost, qWrapper);

            const tHost = document.createElement('div');
            tHost.id = 'archEdMatchTableHost';
            qWrapper.parentNode.insertBefore(tHost, qWrapper.nextSibling);
        }

        const pHost = document.getElementById('archEdPassageHost');
        if (pHost) {
            pHost.innerHTML = _st.editPassageText
                ? `<div class="arch-passage-panel" style="margin-bottom:0;">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
                            <span style="font-size:11px; font-weight:900; color:#38bdf8;">📖 PASSAGE / CASE STUDY</span>
                            <button type="button" onclick="window.McqsAdminArchetypes._edClearPassage()" style="background:rgba(239,68,68,0.16); border:none; color:#f87171; border-radius:5px; padding:2px 7px; font-size:10.5px; cursor:pointer;">✕</button>
                        </div>
                        <textarea id="archEdPassageTxt" class="input-field" style="min-height:60px; margin:0; font-size:12.5px;" oninput="window.McqsAdminArchetypes._edSetPassage(this.value)">${_esc(_st.editPassageText)}</textarea>
                   </div>`
                : '';
        }
        _renderEditVisualTable();

        // 2. Parse existing Option Images cleanly out of options A..D and add Upload/Paste buttons
        _st.editOptImages = { A: null, B: null, C: null, D: null };
        OPT_KEYS.forEach(letter => {
            const inp = document.getElementById('st25EdOpt' + letter);
            if (!inp) return;
            const parsedOpt = _extractPartsFromOptionHtml(d.options?.[letter] || '');
            inp.value = parsedOpt.text;
            if (parsedOpt.imgUrl) {
                _st.editOptImages[letter] = { url: parsedOpt.imgUrl, blob: null, previewUrl: parsedOpt.imgUrl };
            }

            const optRow = inp.parentElement;
            if (optRow && !document.getElementById(`archEdOptThumb_${letter}`)) {
                const fInp = document.createElement('input');
                fInp.type = 'file';
                fInp.accept = 'image/*';
                fInp.id = `archEdOptFile_${letter}`;
                fInp.style.display = 'none';
                fInp.onchange = () => {
                    if (fInp.files && fInp.files[0]) _applyEditOptImgBlob(letter, fInp.files[0]);
                    fInp.value = '';
                };
                const pBtn = document.createElement('button');
                pBtn.type = 'button';
                pBtn.className = 'arch-opt-mini-btn green';
                pBtn.style.padding = '3px 6px';
                pBtn.title = `Paste Image into Option ${letter}`;
                pBtn.innerText = '📋';
                pBtn.onclick = () => _triggerClipboardPasteForOpt('edit', letter);

                const uBtn = document.createElement('button');
                uBtn.type = 'button';
                uBtn.className = 'arch-opt-mini-btn';
                uBtn.style.padding = '3px 6px';
                uBtn.title = `Upload Image for Option ${letter}`;
                uBtn.innerText = '🖼️';
                uBtn.onclick = () => fInp.click();

                optRow.appendChild(fInp);
                optRow.appendChild(pBtn);
                optRow.appendChild(uBtn);

                // Wrap optRow so thumbnail renders neatly underneath inside the same grid cell
                const cellWrap = document.createElement('div');
                optRow.parentNode.insertBefore(cellWrap, optRow);
                cellWrap.appendChild(optRow);
                const tDiv = document.createElement('div');
                tDiv.id = `archEdOptThumb_${letter}`;
                cellWrap.appendChild(tDiv);

                inp.addEventListener('paste', (e) => {
                    const items = e.clipboardData?.items;
                    if (!items) return;
                    for (const it of items) {
                        if (it.type && it.type.indexOf('image') !== -1) {
                            e.preventDefault();
                            e.stopPropagation();
                            _applyEditOptImgBlob(letter, it.getAsFile());
                            return;
                        }
                    }
                });
            }
            _renderEditOptImgSlot(letter);
        });
    }

    async function composeFinalEditFieldsForSave() {
        const composedOpts = {};
        for (const l of OPT_KEYS) {
            const txt = String(document.getElementById('st25EdOpt' + l)?.value || '').trim();
            const slot = _st.editOptImages[l];
            let finalUrl = slot?.url || '';
            if (slot && slot.blob) {
                finalUrl = await uploadFileToCloudinary(slot.blob);
                slot.url = finalUrl;
                slot.blob = null;
            }
            const imgHtml = finalUrl ? buildOptionImageHtml(finalUrl, l) : '';
            composedOpts[l] = txt && imgHtml ? `${txt}${imgHtml}` : (txt || imgHtml);
        }
        const passHtml = buildPassageHtml(_st.editPassageText);
        const tblHtml = buildTableHtmlFromObj(_st.editMatchTable);
        return { passHtml, tblHtml, composedOpts };
    }

    // =========================================================================
    // 4. SAFE NON-DESTRUCTIVE WRAPPERS FOR SINGLE UPLOAD, BULK UPLOAD & CLEAR
    // =========================================================================
    function _installWrappers() {
        // A. Single MCQ Upload Wrapper (Uploads Option A..D Images + Prepends Passage)
        if (typeof window.processAdminUpload === 'function' && !window.processAdminUpload.__archWrapped) {
            const origUpload = window.processAdminUpload;
            const wrapped = async function(...args) {
                const resType = document.getElementById('admResourceType')?.value || 'mcq';
                const qFmt = document.getElementById('admQuestionFormat')?.value || 'mcq';
                if (resType !== 'mcq') return origUpload.apply(this, args);

                const qEl = document.getElementById('admQuestion');
                const origQVal = qEl ? qEl.value : '';
                const origOptVals = {};
                OPT_KEYS.forEach(k => { origOptVals[k] = document.getElementById('admOpt' + k)?.value || ''; });

                const hasOptImgs = qFmt === 'mcq' && OPT_KEYS.some(k => Boolean(_st.singleOptImages[k]?.blob));
                const hasPass = _st.passageEnabled && _st.passageText.trim().length > 0;
                if (!hasOptImgs && !hasPass) return origUpload.apply(this, args);

                const btn = document.getElementById('uploadBtn');
                try {
                    if (hasOptImgs) {
                        for (const k of OPT_KEYS) {
                            const slot = _st.singleOptImages[k];
                            if (slot && slot.blob) {
                                if (btn) { btn.disabled = true; btn.innerText = `☁️ Uploading Option ${k} Image...`; }
                                const url = await uploadFileToCloudinary(slot.blob);
                                const imgHtml = buildOptionImageHtml(url, k);
                                const el = document.getElementById('admOpt' + k);
                                if (el) el.value = origOptVals[k].trim() ? `${origOptVals[k].trim()}${imgHtml}` : imgHtml;
                            }
                        }
                    }
                    if (hasPass && qEl) {
                        qEl.value = `${buildPassageHtml(_st.passageText)}${origQVal}`;
                    }

                    const res = await origUpload.apply(this, args);

                    // Check whether upload actually succeeded (form cleared) or was cancelled by confirmation dialog
                    const succeeded = qEl && qEl.value.trim() === '';
                    if (succeeded) {
                        OPT_KEYS.forEach(k => { _st.singleOptImages[k] = null; _renderSingleOptionImageThumb(k); });
                        if (!_st.passageLocked) {
                            _st.passageText = '';
                            _renderSinglePassageBox();
                        }
                    } else {
                        if (qEl) qEl.value = origQVal;
                        OPT_KEYS.forEach(k => { const el = document.getElementById('admOpt' + k); if (el) el.value = origOptVals[k]; });
                    }
                    return res;
                } catch (err) {
                    if (qEl) qEl.value = origQVal;
                    OPT_KEYS.forEach(k => { const el = document.getElementById('admOpt' + k); if (el) el.value = origOptVals[k]; });
                    if (btn) { btn.disabled = false; btn.innerText = '☁️ Upload & Save'; }
                    showNotification('❌ Option Image Upload Error: ' + err.message);
                }
            };
            wrapped.__archWrapped = true;
            window.processAdminUpload = wrapped;
        }

        // B. Bulk Upload Wrapper (Uploads Bulk Card Option A..D Images Before Firestore Batch)
        if (typeof window.uploadAllBulkStagedMCQs === 'function' && !window.uploadAllBulkStagedMCQs.__archWrapped) {
            const origBulk = window.uploadAllBulkStagedMCQs;
            const wrapped = async function(...args) {
                const list = adminBulkStagedQuestions || [];
                const btn = document.getElementById('btnUploadAllBulkMCQs');
                for (let i = 0; i < list.length; i++) {
                    const item = list[i];
                    if (!item || item.questionType === 'numerical' || !item.optionImages) continue;
                    for (const k of OPT_KEYS) {
                        const slot = item.optionImages[k];
                        if (slot && slot.blob) {
                            if (btn) { btn.disabled = true; btn.innerText = `☁️ Uploading Q#${i + 1} Option ${k} Image...`; }
                            const url = await uploadFileToCloudinary(slot.blob);
                            const imgHtml = buildOptionImageHtml(url, k);
                            item.options[k] = item.options[k]?.trim() ? `${item.options[k].trim()}${imgHtml}` : imgHtml;
                            slot.blob = null;
                        }
                    }
                }
                return origBulk.apply(this, args);
            };
            wrapped.__archWrapped = true;
            window.uploadAllBulkStagedMCQs = wrapped;
        }

        // C. Bulk Card Enhancement Hook
        if (typeof window.renderAdminBulkStagingQueue === 'function' && !window.renderAdminBulkStagingQueue.__archWrapped) {
            const origRender = window.renderAdminBulkStagingQueue;
            const wrapped = function(...args) {
                const res = origRender.apply(this, args);
                _enhanceBulkCardsWithOptionImages();
                return res;
            };
            wrapped.__archWrapped = true;
            window.renderAdminBulkStagingQueue = wrapped;
        }

        // D. Clear Form Hook
        if (typeof window.clearAdminUploadForm === 'function' && !window.clearAdminUploadForm.__archWrapped) {
            const origClr = window.clearAdminUploadForm;
            const wrapped = function(isSmartClear = false) {
                const res = origClr.apply(this, [isSmartClear]);
                OPT_KEYS.forEach(k => { _st.singleOptImages[k] = null; _renderSingleOptionImageThumb(k); });
                if (!isSmartClear || !_st.passageLocked) {
                    _st.passageText = '';
                    _renderSinglePassageBox();
                }
                return res;
            };
            wrapped.__archWrapped = true;
            window.clearAdminUploadForm = wrapped;
        }
    }

    function getSingleExtras() {
        const optImgPreview = {};
        OPT_KEYS.forEach(k => {
            if (_st.singleOptImages[k]?.previewUrl) optImgPreview[k] = _st.singleOptImages[k].previewUrl;
        });
        return {
            passageHtml: _st.passageEnabled ? buildPassageHtml(_st.passageText) : '',
            optImgPreview
        };
    }

    function getEditExtras() {
        const optImgPreview = {};
        OPT_KEYS.forEach(k => {
            const src = _st.editOptImages[k]?.previewUrl || _st.editOptImages[k]?.url || '';
            if (src) optImgPreview[k] = src;
        });
        return {
            passageHtml: buildPassageHtml(_st.editPassageText),
            matchTableHtml: buildTableHtmlFromObj(_st.editMatchTable),
            optImgPreview
        };
    }

    function mountForTab(activeTab) {
        _injectCss();
        _installWrappers();
        if (activeTab === 'upload') {
            setTimeout(() => {
                _mountSingleArchetypesAndOptImages();
                _enhanceBulkCardsWithOptionImages();
            }, 150);
        }
    }

    window.McqsAdminArchetypes = {
        __version: 'A3.1.0',
        mountForTab,
        applyArchetypeTemplate,
        getSingleExtras,
        getEditExtras,
        enhanceSplitEditModal,
        composeFinalEditFieldsForSave,
        _setPassageText: (v) => { _st.passageText = v; _triggerSinglePreviewRefresh(); },
        _setPassageLock: (ck) => { _st.passageLocked = Boolean(ck); },
        _closePassageBox: () => { _st.passageEnabled = false; _st.passageLocked = false; _st.passageText = ''; _renderSinglePassageBox(); _triggerSinglePreviewRefresh(); },
        _clearSingleOptImg: (k) => { _st.singleOptImages[k] = null; _renderSingleOptionImageThumb(k); _triggerSinglePreviewRefresh(); },
        _bulkOptFile: (inp, idx, k) => { if (inp.files?.[0]) _applyBulkOptImgBlob(idx, k, inp.files[0]); inp.value = ''; },
        _bulkOptPaste: (idx, k) => _triggerClipboardPasteForOpt('bulk', k, idx),
        _bulkOptClear: (idx, k) => {
            if (adminBulkStagedQuestions[idx]?.optionImages) delete adminBulkStagedQuestions[idx].optionImages[k];
            if (typeof renderAdminBulkStagingQueue === 'function') renderAdminBulkStagingQueue();
        },
        _clearEditOptImg: (k) => {
            _st.editOptImages[k] = null;
            _renderEditOptImgSlot(k);
            if (window.McqsAdminStudio2050) window.McqsAdminStudio2050._refreshEditPreview();
        },
        _edSetPassage: (v) => { _st.editPassageText = v; if (window.McqsAdminStudio2050) window.McqsAdminStudio2050._refreshEditPreview(); },
        _edClearPassage: () => { _st.editPassageText = ''; const p = document.getElementById('archEdPassageHost'); if (p) p.innerHTML = ''; if (window.McqsAdminStudio2050) window.McqsAdminStudio2050._refreshEditPreview(); },
        _edAddNewTable: () => {
            _st.editMatchTable = {
                rows: 4, cols: 2,
                headers: ['Column I', 'Column II', 'Column III', 'Column IV', 'Column V'],
                cells: [['a. ', 'i. ', '', '', ''], ['b. ', 'ii. ', '', '', ''], ['c. ', 'iii. ', '', '', ''], ['d. ', 'iv. ', '', '', '']]
            };
            _renderEditVisualTable();
            if (window.McqsAdminStudio2050) window.McqsAdminStudio2050._refreshEditPreview();
        },
        _edRemoveTable: () => { _st.editMatchTable = null; _renderEditVisualTable(); if (window.McqsAdminStudio2050) window.McqsAdminStudio2050._refreshEditPreview(); },
        _edTblHeader: (c, v) => { if (_st.editMatchTable) { _st.editMatchTable.headers[c] = v; if (window.McqsAdminStudio2050) window.McqsAdminStudio2050._refreshEditPreview(); } },
        _edTblCell: (r, c, v) => { if (_st.editMatchTable?.cells[r]) { _st.editMatchTable.cells[r][c] = v; if (window.McqsAdminStudio2050) window.McqsAdminStudio2050._refreshEditPreview(); } },
        _edTblResize: (dr, dc) => {
            const mt = _st.editMatchTable; if (!mt) return;
            mt.rows = Math.min(15, Math.max(1, mt.rows + dr));
            mt.cols = Math.min(5, Math.max(1, mt.cols + dc));
            while (mt.cells.length < mt.rows) mt.cells.push(['', '', '', '', '']);
            _renderEditVisualTable();
            if (window.McqsAdminStudio2050) window.McqsAdminStudio2050._refreshEditPreview();
        }
    };
})();