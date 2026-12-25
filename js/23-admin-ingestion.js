// ==========================================
// 23. MCQsPrep INSTITUTE-GRADE INGESTION ENGINE — MILESTONE A2
//     1. 3-Box "Book Merger" (Questions + Separate Answer Key + Separate Hints/Solutions)
//     2. Book-Page Photo / Screenshot -> Editable MCQ (Cropper.js + AI Vision OCR)
//     3. End-to-End Bulk Numerical/Integer Support & Inline PYQ/NCERT Stamping
//     (Lazy-loaded strictly inside Admin — 0 KB for Students)
// ==========================================
(function initMcqsAdminIngestionV1() {
    if (window.McqsAdminIngestion && window.McqsAdminIngestion.__version === 'A2.1.0') return;

    const _st = {
        bulkTab: 'inline', // 'inline' | 'merger' | 'ocr'
        mergerPreview: null,
        ocrCropper: null,
        ocrImageLoaded: false,
        ocrBusy: false,
        ocrCountThisPage: 0
    };

    function _esc(s) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(s);
        return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _injectCss() {
        if (document.getElementById('mcqs-admin-ingestion-css')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-admin-ingestion-css';
        st.textContent = `
            .ing-subtabs {
                display: flex;
                flex-wrap: wrap;
                gap: 6px;
                background: #090d18;
                border: 1px solid rgba(148, 163, 184, 0.2);
                border-radius: 12px;
                padding: 6px;
                margin-bottom: 14px;
            }
            .ing-subtab {
                flex: 1;
                min-width: 170px;
                padding: 9px 12px;
                border-radius: 9px;
                border: 1px solid transparent;
                background: transparent;
                color: #94a3b8;
                font-size: 12.5px;
                font-weight: 800;
                cursor: pointer;
                font-family: inherit;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                transition: 0.14s ease;
            }
            .ing-subtab:hover { color: #fff; background: rgba(255, 255, 255, 0.05); }
            .ing-subtab.active {
                background: linear-gradient(135deg, rgba(253, 184, 19, 0.2), rgba(56, 189, 248, 0.12));
                border-color: rgba(253, 184, 19, 0.55);
                color: #fdb813;
            }
            .ing-3box-grid {
                display: grid;
                grid-template-columns: repeat(3, minmax(0, 1fr));
                gap: 12px;
                margin-bottom: 12px;
            }
            .ing-box-card {
                background: #0b101d;
                border: 1px solid #263147;
                border-radius: 12px;
                padding: 12px;
                display: flex;
                flex-direction: column;
                gap: 7px;
            }
            .ing-ocr-stage {
                width: 100%;
                min-height: 290px;
                max-height: 54vh;
                background: #050811;
                border: 1.5px dashed rgba(56, 189, 248, 0.45);
                border-radius: 12px;
                overflow: hidden;
                position: relative;
                display: flex;
                align-items: center;
                justify-content: center;
                margin: 12px 0;
            }
            .ing-ocr-stage img {
                max-width: 100%;
                max-height: 52vh;
                display: block;
            }
            .ing-btn {
                border-radius: 9px;
                padding: 9px 14px;
                font-size: 12.5px;
                font-weight: 800;
                border: 1px solid #334155;
                background: #141c2f;
                color: #e2e8f0;
                cursor: pointer;
                font-family: inherit;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                transition: 0.14s ease;
            }
            .ing-btn:hover:not(:disabled) { border-color: #fdb813; color: #fff; }
            .ing-btn:disabled { opacity: 0.45; cursor: not-allowed; }
            .ing-btn-gold { background: linear-gradient(135deg, #fdb813, #f59e0b); color: #000; border: none; }
            .ing-btn-green { background: linear-gradient(135deg, #10b981, #059669); color: #fff; border: none; }
            .ing-btn-ai { background: linear-gradient(135deg, #7c3aed, #2563eb); color: #fff; border: none; }
            .ing-card-meta-strip {
                display: grid;
                grid-template-columns: auto 1fr 1fr;
                gap: 8px;
                align-items: center;
                background: #090e1a;
                border: 1px solid #24304a;
                border-radius: 9px;
                padding: 7px 9px;
                margin-bottom: 8px;
            }
            @media (max-width: 960px) {
                .ing-3box-grid { grid-template-columns: 1fr; }
                .ing-card-meta-strip { grid-template-columns: 1fr; }
            }
        `;
        document.head.appendChild(st);
    }

    // =========================================================================
    // 1. 📚 3-BOX "BOOK MERGER" PARSER (QUESTIONS + SEPARATE KEY + SEPARATE SOLUTIONS)
    // =========================================================================
    function _parseNumberedQuestionsMap(rawText) {
        const blocks = typeof splitRawTextIntoMCQBlocks === 'function'
            ? splitRawTextIntoMCQBlocks(rawText)
            : String(rawText || '').trim().split(/\n{2,}/).filter(Boolean);

        const defaultDiff = document.getElementById('admDifficulty')?.value || 'Mixed';
        const items = [];
        const numHeaderRe = /^\s*(?:<[bBiI]>\s*)?(?:Q(?:uestion|ue|ns)?\s*[\.\:\-#]?\s*(\d{1,3})|\((\d{1,3})\)|(\d{1,3})[\.\)\:])/i;

        blocks.forEach((rawBlk, idx) => {
            const m = rawBlk.match(numHeaderRe);
            const qNum = m ? parseInt(m[1] || m[2] || m[3], 10) : (idx + 1);
            const parsed = typeof parseSingleMCQBlockAccurate === 'function'
                ? parseSingleMCQBlockAccurate(rawBlk, defaultDiff)
                : { question: rawBlk, options: { A: '', B: '', C: '', D: '' }, correctAnswers: [], explanation: '', level: defaultDiff };

            const hasMcqOpts = Boolean(parsed.options?.A?.trim() && parsed.options?.B?.trim());
            items.push({
                qNum,
                parsed: {
                    ...parsed,
                    questionType: hasMcqOpts ? 'mcq' : 'numerical',
                    numericalAnswer: '',
                    numericalTolerance: 0
                }
            });
        });
        return items;
    }

    function _parseSeparateAnswerKey(rawKeyText) {
        const map = new Map(); // qNum -> { type: 'mcq'|'numerical', letters: [], numVal: '', tol: 0 }
        const text = String(rawKeyText || '').replace(/\r\n?/g, '\n').trim();
        if (!text) return { map, sequential: [] };

        // Pattern A: Numbered keys — supports "1.(a) 2.(c)", "1-B, 2-D", "Q1: C", "21. 42", "22. 3.14 (±0.05)", "1. (A, C)"
        const tokenRe = /(?:^|[\s,;|])(?:Q\.?\s*)?(\d{1,3})\s*(?:[\.\)\:\-–—=]\s*|\s+(?=\())(?:\(\s*([A-Da-d](?:\s*[,&\/]\s*[A-Da-d])*)\s*\)|([A-Da-d](?:\s*[,&\/]\s*[A-Da-d])*)(?=$|[\s,;|\)\]])|\(?\s*(-?\d+(?:\.\d+)?)\s*(?:\(\s*(?:±|\+\/-)\s*(\d+(?:\.\d+)?)\s*\))?\)?)/gm;

        let match;
        while ((match = tokenRe.exec(text)) !== null) {
            const num = parseInt(match[1], 10);
            if (!Number.isFinite(num) || num < 1 || num > 500) continue;
            const lettersRaw = match[2] || match[3];
            const numericRaw = match[4];
            const tolRaw = match[5];

            if (lettersRaw) {
                const letters = [...new Set(lettersRaw.toUpperCase().match(/[A-D]/g) || [])];
                if (letters.length) map.set(num, { type: 'mcq', letters, numVal: '', tol: 0 });
            } else if (numericRaw !== undefined) {
                map.set(num, { type: 'numerical', letters: [], numVal: numericRaw.trim(), tol: tolRaw ? Number(tolRaw) : 0 });
            }
        }

        // Pattern B: Sequential unnumbered fallback ("A, C, B, D, 42, A...")
        const sequential = [];
        if (map.size === 0) {
            text.split(/[\s,;\n]+/).map(s => s.replace(/[\(\)\[\]]/g, '').trim()).filter(Boolean).forEach(tok => {
                if (/^[A-Da-d]$/.test(tok)) {
                    sequential.push({ type: 'mcq', letters: [tok.toUpperCase()], numVal: '', tol: 0 });
                } else if (/^-?\d+(?:\.\d+)?$/.test(tok)) {
                    sequential.push({ type: 'numerical', letters: [], numVal: tok, tol: 0 });
                }
            });
        }
        return { map, sequential };
    }

    function _parseSeparateSolutionsMap(rawSolText) {
        const map = new Map(); // qNum -> { explanation, fallbackKey }
        const text = String(rawSolText || '').replace(/\r\n?/g, '\n').trim();
        if (!text) return map;

        const lines = text.split('\n');
        const startRe = /^\s*(?:<[bBiI]>\s*)?(?:(?:Sol(?:ution)?|Hint|Exp(?:lanation)?|Ans(?:wer)?|Q)\.?\s*#?\s*)?(\d{1,3})\s*[\.\)\:\-]\s*(.*)$/i;
        let curNum = null;
        let curBuf = [];

        const flush = () => {
            if (curNum === null || !curBuf.length) return;
            let body = curBuf.join('\n').trim();
            let fallbackKey = null;
            const leadAns = body.match(/^(?:Option\s+)?\(([A-Da-d])\)\s*[:\-–—]?\s*/i);
            if (leadAns) {
                fallbackKey = { type: 'mcq', letters: [leadAns[1].toUpperCase()], numVal: '', tol: 0 };
                body = body.slice(leadAns[0].length).trim();
            }
            if (body) map.set(curNum, { explanation: body, fallbackKey });
        };

        lines.forEach(ln => {
            const m = ln.match(startRe);
            if (m) {
                const candidate = parseInt(m[1], 10);
                // Guard against numbered steps (1., 2.) inside an existing explanation when candidate <= previous or jumps backwards
                const looksLikeNewQ = curNum === null || candidate === curNum + 1 || (candidate > curNum && candidate <= curNum + 20) || /^\s*(?:Sol|Hint|Q)/i.test(ln);
                if (looksLikeNewQ && candidate >= 1 && candidate <= 500) {
                    flush();
                    curNum = candidate;
                    curBuf = m[2] ? [m[2]] : [];
                    return;
                }
            }
            if (curNum !== null) curBuf.push(ln);
        });
        flush();
        return map;
    }

    function previewBookMerge() {
        const qRaw = (document.getElementById('ingBoxQuestions')?.value || '').trim();
        const kRaw = (document.getElementById('ingBoxKeys')?.value || '').trim();
        const sRaw = (document.getElementById('ingBoxSolutions')?.value || '').trim();
        const batchPyq = (document.getElementById('ingMergerBatchPyq')?.value || '').trim();
        const batchNcert = (document.getElementById('ingMergerBatchNcert')?.value || '').trim();
        const diffSel = document.getElementById('ingMergerBatchDiff')?.value || 'Mixed';
        const statusEl = document.getElementById('ingMergerAuditBox');

        if (!qRaw) {
            if (statusEl) statusEl.style.display = 'none';
            return showNotification('⚠️ Paste Questions into Box 1 first.');
        }

        const qEntries = _parseNumberedQuestionsMap(qRaw);
        const { map: keyMap, sequential: seqKeys } = _parseSeparateAnswerKey(kRaw);
        const solMap = _parseSeparateSolutionsMap(sRaw);

        const merged = [];
        let matchedAns = 0, matchedSol = 0, numCount = 0;
        const missingAnsNums = [];

        qEntries.forEach((entry, idx) => {
            const qNum = entry.qNum;
            const item = { ...entry.parsed };
            item.level = diffSel;
            if (batchPyq && !item.pyqTag) item.pyqTag = batchPyq;
            if (batchNcert && !item.ncertRef) item.ncertRef = batchNcert;

            // Attach Answer Key from Box 2 (or sequential fallback, or Box 3 leading letter)
            const keyHit = keyMap.get(qNum) || seqKeys[idx] || solMap.get(qNum)?.fallbackKey || null;
            if (keyHit) {
                if (keyHit.type === 'numerical' || item.questionType === 'numerical') {
                    if (keyHit.numVal !== '') {
                        item.questionType = 'numerical';
                        item.numericalAnswer = keyHit.numVal;
                        item.numericalTolerance = keyHit.tol || 0;
                        item.correctAnswers = [];
                        matchedAns++;
                    }
                } else if (keyHit.letters && keyHit.letters.length) {
                    item.questionType = 'mcq';
                    item.correctAnswers = [...keyHit.letters];
                    matchedAns++;
                }
            } else if ((item.questionType === 'mcq' && item.correctAnswers.length > 0) || (item.questionType === 'numerical' && item.numericalAnswer !== '')) {
                matchedAns++;
            } else {
                missingAnsNums.push(qNum);
            }

            if (item.questionType === 'numerical') numCount++;

            // Attach Explanation from Box 3
            const solHit = solMap.get(qNum);
            if (solHit && solHit.explanation) {
                item.explanation = solHit.explanation;
                matchedSol++;
            } else if (item.explanation) {
                matchedSol++;
            }

            merged.push(item);
        });

        _st.mergerPreview = merged;

        if (statusEl) {
            statusEl.style.display = 'block';
            const allGood = missingAnsNums.length === 0 && merged.length > 0;
            statusEl.style.borderColor = allGood ? 'rgba(16,185,129,0.5)' : 'rgba(245,158,11,0.55)';
            statusEl.style.background = allGood ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.1)';
            statusEl.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                    <div style="font-size:12.5px; line-height:1.55; color:#f1f5f9;">
                        <b>📊 Live 3-Box Merge Diagnostics:</b>
                        <span style="color:#38bdf8; margin-left:6px;"><b>${merged.length}</b> Questions</span> •
                        <span style="color:#34d399;"><b>${matchedAns}/${merged.length}</b> Answers Matched</span>
                        ${numCount > 0 ? `• <span style="color:#c084fc;"><b>${numCount}</b> Numericals</span>` : ''} •
                        <span style="color:#fdb813;"><b>${matchedSol}/${merged.length}</b> Solutions Stitched</span>
                        ${missingAnsNums.length > 0 ? `<div style="color:#fca5a5; font-size:11.5px; margin-top:3px;">⚠️ Missing Answer Key for Q#: ${missingAnsNums.slice(0, 15).join(', ')}${missingAnsNums.length > 15 ? '…' : ''} (you can still stage &amp; click 🧠 AI Fact-Check to fill them!)</div>` : ''}
                    </div>
                    <button type="button" class="ing-btn ing-btn-green" onclick="window.McqsAdminIngestion.commitBookMergeToBulkQueue()">🚀 Stage All ${merged.length} MCQs Into Bulk Queue &rarr;</button>
                </div>
            `;
        }
    }

    function commitBookMergeToBulkQueue() {
        if (!_st.mergerPreview || !_st.mergerPreview.length) {
            previewBookMerge();
        }
        if (!_st.mergerPreview || !_st.mergerPreview.length) return;

        const count = _st.mergerPreview.length;
        adminBulkStagedQuestions = [...(adminBulkStagedQuestions || []), ..._st.mergerPreview];
        _st.mergerPreview = null;
        ['ingBoxQuestions', 'ingBoxKeys', 'ingBoxSolutions'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });
        const statusEl = document.getElementById('ingMergerAuditBox');
        if (statusEl) statusEl.style.display = 'none';

        setBulkSubTab('inline');
        if (typeof renderAdminBulkStagingQueue === 'function') renderAdminBulkStagingQueue();
        if (window.McqsAdminOSTurbo && typeof window.McqsAdminOSTurbo.auditBulkQueueQuality === 'function') {
            setTimeout(() => window.McqsAdminOSTurbo.auditBulkQueueQuality(false), 120);
        }
        showNotification(`🎉 Merged & staged ${count} book questions into Bulk Workbench!`);
    }

    // =========================================================================
    // 2. 📸 BOOK-PAGE PHOTO -> EDITABLE MCQ (CROPPER.JS + EXISTING AI_WORKER_URL)
    // =========================================================================
    function _loadOcrImageSrc(dataUrl) {
        const stage = document.getElementById('ingOcrStage');
        const img = document.getElementById('ingOcrCropImg');
        const placeholder = document.getElementById('ingOcrPlaceholder');
        const actionBar = document.getElementById('ingOcrActionBar');
        if (!stage || !img) return;

        if (_st.ocrCropper) { _st.ocrCropper.destroy(); _st.ocrCropper = null; }
        img.src = dataUrl;
        img.style.display = 'block';
        if (placeholder) placeholder.style.display = 'none';
        if (actionBar) actionBar.style.display = 'flex';
        _st.ocrImageLoaded = true;
        _st.ocrCountThisPage = 0;

        img.onload = () => {
            if (typeof Cropper !== 'undefined') {
                _st.ocrCropper = new Cropper(img, {
                    viewMode: 1,
                    autoCropArea: 0.72,
                    background: false,
                    responsive: true
                });
            }
        };
    }

    function handleOcrFileSelect(inputEl) {
        const f = inputEl && inputEl.files && inputEl.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = (e) => _loadOcrImageSrc(e.target.result);
        reader.readAsDataURL(f);
        inputEl.value = '';
    }

    function handleOcrPasteEvent(e) {
        const items = e.clipboardData?.items;
        if (!items) return;
        for (const it of items) {
            if (it.type && it.type.indexOf('image') !== -1) {
                e.preventDefault();
                const reader = new FileReader();
                reader.onload = (ev) => _loadOcrImageSrc(ev.target.result);
                reader.readAsDataURL(it.getAsFile());
                return;
            }
        }
    }

    async function triggerOcrClipboardPaste() {
        try {
            if (navigator.clipboard && typeof navigator.clipboard.read === 'function') {
                const clip = await navigator.clipboard.read();
                for (const it of clip) {
                    const imgT = it.types.find(t => t.startsWith('image/'));
                    if (imgT) {
                        const blob = await it.getType(imgT);
                        const reader = new FileReader();
                        reader.onload = (ev) => _loadOcrImageSrc(ev.target.result);
                        reader.readAsDataURL(blob);
                        return;
                    }
                }
            }
            showNotification('📋 Click anywhere in the Photo OCR box and press Ctrl+V to paste your book page screenshot!');
        } catch (err) {
            showNotification('📋 Press Ctrl+V inside the Photo OCR box to paste your screenshot.');
        }
    }

    function clearOcrPage() {
        if (_st.ocrCropper) { _st.ocrCropper.destroy(); _st.ocrCropper = null; }
        const img = document.getElementById('ingOcrCropImg');
        const ph = document.getElementById('ingOcrPlaceholder');
        const bar = document.getElementById('ingOcrActionBar');
        if (img) { img.src = ''; img.style.display = 'none'; }
        if (ph) ph.style.display = 'block';
        if (bar) bar.style.display = 'none';
        _st.ocrImageLoaded = false;
    }

    function _getCroppedJpegBase64() {
        if (_st.ocrCropper) {
            const canvas = _st.ocrCropper.getCroppedCanvas({ maxWidth: 1600, maxHeight: 1600, fillColor: '#ffffff' });
            return canvas.toDataURL('image/jpeg', 0.88).split(',')[1];
        }
        const img = document.getElementById('ingOcrCropImg');
        if (img && img.src && img.src.startsWith('data:image')) {
            return img.src.split(',')[1];
        }
        return '';
    }

    async function runOcrExtract(destination = 'bulk', btnEl = null) {
        if (_st.ocrBusy) return;
        const user = (typeof auth !== 'undefined' && auth.currentUser) || null;
        if (!user) return showNotification('🔒 Admin Firebase Auth required.');
        const base64 = _getCroppedJpegBase64();
        if (!base64) return showNotification('⚠️ Upload or paste a book page screenshot first.');

        _st.ocrBusy = true;
        const orig = btnEl ? btnEl.innerHTML : '';
        if (btnEl) { btnEl.disabled = true; btnEl.innerHTML = '🧠 Reading & Solving Photo...'; }

        try {
            const getTok = (force) => (typeof window.getFreshFirebaseIdToken === 'function'
                ? window.getFreshFirebaseIdToken(force) : user.getIdToken(force));
            let token = await getTok(false);

            const ocrPrompt = 'Transcribe the EXACT exam question verbatim from this image into extractedQuestion, including all options labeled (A), (B), (C), (D) on separate lines and using $LaTeX$ for every math/chemistry formula or symbol. Then solve it accurately step-by-step according to NCERT.';

            let res = await fetch(AI_WORKER_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
                body: JSON.stringify({ mode: 'solve', text: ocrPrompt, image: base64, mimeType: 'image/jpeg' })
            });
            if (res.status === 401) {
                token = await getTok(true);
                res = await fetch(AI_WORKER_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
                    body: JSON.stringify({ mode: 'solve', text: ocrPrompt, image: base64, mimeType: 'image/jpeg' })
                });
            }
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data.error) throw new Error(data.error || `OCR failed (${res.status})`);

            const rawExtracted = String(data.extractedQuestion || '').trim();
            const sol = data.solution || {};
            const finalAnsStr = String(sol.finalAnswer || '').trim();
            const combinedExp = [
                sol.keyConcept ? `Concept: ${sol.keyConcept}` : '',
                sol.stepByStep || ''
            ].filter(Boolean).join('\n').trim();

            const defaultDiff = document.getElementById('admDifficulty')?.value || 'Mixed';
            const parsed = typeof parseSingleMCQBlockAccurate === 'function'
                ? parseSingleMCQBlockAccurate(rawExtracted, defaultDiff)
                : { question: rawExtracted, options: { A: '', B: '', C: '', D: '' }, correctAnswers: [], explanation: '', level: defaultDiff };

            if (!parsed.explanation && combinedExp) parsed.explanation = combinedExp;

            const hasMcqOpts = Boolean(parsed.options?.A?.trim() && parsed.options?.B?.trim());
            if (!hasMcqOpts) {
                parsed.questionType = 'numerical';
                const numHit = finalAnsStr.match(/-?\d+(?:\.\d+)?/);
                parsed.numericalAnswer = numHit ? numHit[0] : '';
                parsed.numericalTolerance = 0;
                parsed.correctAnswers = [];
            } else {
                parsed.questionType = 'mcq';
                if (!parsed.correctAnswers.length && finalAnsStr) {
                    const ansLet = typeof extractAnswerLettersFromString === 'function'
                        ? extractAnswerLettersFromString(finalAnsStr)
                        : (finalAnsStr.toUpperCase().match(/\b[A-D]\b/g) || []);
                    if (ansLet.length) parsed.correctAnswers = ansLet;
                }
            }

            if (destination === 'single') {
                document.getElementById('admQuestion').value = parsed.question || '';
                const fmtSel = document.getElementById('admQuestionFormat');
                if (fmtSel) {
                    fmtSel.value = parsed.questionType === 'numerical' ? 'numerical' : 'mcq';
                    fmtSel.dispatchEvent(new Event('change'));
                }
                if (parsed.questionType === 'numerical') {
                    if (document.getElementById('admNumericalAns')) document.getElementById('admNumericalAns').value = parsed.numericalAnswer || '';
                } else {
                    document.getElementById('admOptA').value = parsed.options?.A || '';
                    document.getElementById('admOptB').value = parsed.options?.B || '';
                    document.getElementById('admOptC').value = parsed.options?.C || '';
                    document.getElementById('admOptD').value = parsed.options?.D || '';
                    document.querySelectorAll('.admCorrectCb').forEach(cb => { cb.checked = (parsed.correctAnswers || []).includes(cb.value); });
                }
                document.getElementById('admExplanation').value = parsed.explanation || '';
                if (window.McqsAdminStudio2050) window.McqsAdminStudio2050.setUploadMode('single');
                showNotification('⚡ Extracted photo MCQ straight into Single Studio! Review right-pane preview & Save.');
            } else {
                adminBulkStagedQuestions = [...(adminBulkStagedQuestions || []), parsed];
                _st.ocrCountThisPage++;
                if (typeof renderAdminBulkStagingQueue === 'function') renderAdminBulkStagingQueue();
                const cntEl = document.getElementById('ingOcrExtractedCounter');
                if (cntEl) cntEl.innerText = `✅ ${_st.ocrCountThisPage} extracted from this page (${adminBulkStagedQuestions.length} total in Bulk Queue) — drag crop box to next question!`;
                showNotification(`📸 Q#${adminBulkStagedQuestions.length} added to Bulk Queue! Slide crop box down for the next question.`);
            }
        } catch (err) {
            showNotification('❌ Photo OCR Error: ' + err.message);
        } finally {
            _st.ocrBusy = false;
            if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = orig; }
        }
    }

    // =========================================================================
    // 3. 🔢 UPGRADE BULK STAGING CARDS WITH NUMERICAL MODE + PYQ / NCERT INPUTS
    // =========================================================================
    function _enhanceBulkStagingCardsDom() {
        const list = adminBulkStagedQuestions || [];
        if (!list.length) return;

        // A. Add Global Stamp PYQ / NCERT Button to Sticky Bulk Toolbar
        const bulkDiffSel = document.getElementById('admBulkGlobalDifficulty');
        if (bulkDiffSel && !document.getElementById('ingBulkStampMetaBtn')) {
            bulkDiffSel.insertAdjacentHTML('afterend', `
                <button type="button" id="ingBulkStampMetaBtn" class="btn-exam" onclick="window.McqsAdminIngestion.promptStampAllBulkMeta()" style="background:rgba(253,184,19,0.14); color:#fdb813; border:1px solid rgba(253,184,19,0.45); padding:6px 10px; font-size:11.5px; font-weight:800;">🏷️ Stamp PYQ / NCERT All</button>
            `);
        }

        // B. Enhance Each Individual Staged Card
        list.forEach((item, idx) => {
            const card = document.getElementById(`bulkStagedCard_${idx}`);
            if (!card || card.dataset.ingUpgraded === '1') return;
            card.dataset.ingUpgraded = '1';

            const isNum = item.questionType === 'numerical';
            const optGrid = card.querySelector('div[style*="grid-template-columns:1fr 1fr; gap:8px; margin-bottom:8px;"]');
            const optLabel = optGrid ? optGrid.previousElementSibling : null;

            // Inject Format Switch + PYQ + NCERT Metadata Strip right above options
            const metaStrip = document.createElement('div');
            metaStrip.className = 'ing-card-meta-strip';
            metaStrip.innerHTML = `
                <select onchange="window.McqsAdminIngestion._setBulkCardType(${idx}, this.value)" style="padding:5px 8px; border-radius:7px; border:1px solid #38bdf8; background:#0d1322; color:#38bdf8; font-size:11.5px; font-weight:800; margin:0;">
                    <option value="mcq" ${!isNum ? 'selected' : ''}>🔘 MCQ</option>
                    <option value="numerical" ${isNum ? 'selected' : ''}>🔢 Numerical</option>
                </select>
                <input type="text" value="${_esc(item.pyqTag || '')}" placeholder="🏆 PYQ Tag (e.g. NEET 2024)" oninput="window.McqsAdminIngestion._setBulkCardField(${idx}, 'pyqTag', this.value)" style="padding:5px 9px; border-radius:7px; border:1px solid #263147; background:#0d1322; color:#fdb813; font-size:12px; margin:0; width:100%; box-sizing:border-box;">
                <input type="text" value="${_esc(item.ncertRef || '')}" placeholder="📖 NCERT Ref (e.g. Class 11 • Pg 42)" oninput="window.McqsAdminIngestion._setBulkCardField(${idx}, 'ncertRef', this.value)" style="padding:5px 9px; border-radius:7px; border:1px solid #263147; background:#0d1322; color:#38bdf8; font-size:12px; margin:0; width:100%; box-sizing:border-box;">
            `;

            const anchor = optLabel || optGrid;
            if (anchor && anchor.parentNode) {
                anchor.parentNode.insertBefore(metaStrip, anchor);
            }

            if (isNum && optGrid) {
                if (optLabel) optLabel.style.display = 'none';
                optGrid.style.display = 'none';

                const numWrap = document.createElement('div');
                numWrap.style.cssText = 'display:grid; grid-template-columns:1.4fr 1fr; gap:8px; background:rgba(168,85,247,0.12); border:1.5px solid rgba(168,85,247,0.45); border-radius:9px; padding:9px 11px; margin-bottom:8px;';
                numWrap.innerHTML = `
                    <div>
                        <label style="display:block; font-size:10.5px; font-weight:800; color:#c084fc; margin-bottom:3px;">🔢 EXACT NUMERICAL / INTEGER ANSWER *</label>
                        <input type="text" inputmode="decimal" value="${_esc(item.numericalAnswer ?? '')}" placeholder="e.g. 42 or 3.14" oninput="window.McqsAdminIngestion._setBulkCardField(${idx}, 'numericalAnswer', this.value)" style="width:100%; padding:7px 9px; border-radius:7px; border:1px solid #334155; background:#090d18; color:#fff; font-size:14px; font-weight:900; margin:0; box-sizing:border-box;">
                    </div>
                    <div>
                        <label style="display:block; font-size:10.5px; font-weight:800; color:#94a3b8; margin-bottom:3px;">TOLERANCE (± OPTIONAL)</label>
                        <input type="number" step="0.01" value="${_esc(item.numericalTolerance ?? 0)}" oninput="window.McqsAdminIngestion._setBulkCardField(${idx}, 'numericalTolerance', Number(this.value)||0)" style="width:100%; padding:7px 9px; border-radius:7px; border:1px solid #334155; background:#090d18; color:#fff; font-size:13px; margin:0; box-sizing:border-box;">
                    </div>
                `;
                optGrid.parentNode.insertBefore(numWrap, optGrid.nextSibling);

                // Update status badge cleanly for Numerical card
                const badge = document.getElementById(`bulkCardStatusBadge_${idx}`);
                const ok = String(item.numericalAnswer ?? '').trim() !== '' && !isNaN(Number(item.numericalAnswer));
                if (badge) {
                    badge.style.background = ok ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.18)';
                    badge.style.color = ok ? '#10b981' : '#ef4444';
                    badge.style.borderColor = ok ? 'rgba(16,185,129,0.4)' : 'rgba(239,68,68,0.45)';
                    badge.innerHTML = ok ? `🟢 Numerical Answer Ready: (${_esc(item.numericalAnswer)})` : '⚠️ Enter Exact Numerical Answer Below';
                }
            }
        });
    }

    // =========================================================================
    // 4. MOUNT 3-SUBTAB BOOK INGESTION ENGINE INSIDE BULK WORKBENCH
    // =========================================================================
    function setBulkSubTab(tab) {
        _st.bulkTab = tab;
        document.querySelectorAll('.ing-subtab[data-ing-tab]').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-ing-tab') === tab);
        });
        const inlineWrap = document.getElementById('ingInlinePasteWrap');
        const mergerWrap = document.getElementById('ingBookMergerWrap');
        const ocrWrap = document.getElementById('ingPhotoOcrWrap');
        if (inlineWrap) inlineWrap.style.display = tab === 'inline' ? 'block' : 'none';
        if (mergerWrap) mergerWrap.style.display = tab === 'merger' ? 'block' : 'none';
        if (ocrWrap) ocrWrap.style.display = tab === 'ocr' ? 'block' : 'none';
    }

    function _mountBookIngestionTabs() {
        const bulkPane = document.getElementById('st25ModeBulkPane');
        if (!bulkPane || bulkPane.dataset.ingMounted === '1') return;
        const innerCard = bulkPane.querySelector('.st25-card') || bulkPane;
        const dashedBox = innerCard.querySelector('div[style*="dashed"]');
        const stagingPanel = document.getElementById('admBulkStagingPanel');
        if (!dashedBox) return;

        bulkPane.dataset.ingMounted = '1';

        // Move staging panel outside dashedBox so it remains visible under ALL 3 bulk sub-modes!
        if (stagingPanel && stagingPanel.parentElement === dashedBox) {
            innerCard.appendChild(stagingPanel);
        }

        // Wrap existing inline parser box
        const inlineWrap = document.createElement('div');
        inlineWrap.id = 'ingInlinePasteWrap';
        dashedBox.parentNode.insertBefore(inlineWrap, dashedBox);
        inlineWrap.appendChild(dashedBox);

        // Sub-Tab Switcher
        const subBar = document.createElement('div');
        subBar.className = 'ing-subtabs';
        subBar.innerHTML = `
            <button type="button" class="ing-subtab active" data-ing-tab="inline" onclick="window.McqsAdminIngestion.setBulkSubTab('inline')">⚡ Inline Smart Paste &amp; CSV/JSON</button>
            <button type="button" class="ing-subtab" data-ing-tab="merger" onclick="window.McqsAdminIngestion.setBulkSubTab('merger')">📚 3-Box Book Merger (Separate Key &amp; Sol)</button>
            <button type="button" class="ing-subtab" data-ing-tab="ocr" onclick="window.McqsAdminIngestion.setBulkSubTab('ocr')">📸 Book Page Photo → MCQ (AI OCR)</button>
        `;
        innerCard.insertBefore(subBar, inlineWrap);

        // Pane 2: 3-Box Book Merger
        const mergerWrap = document.createElement('div');
        mergerWrap.id = 'ingBookMergerWrap';
        mergerWrap.style.display = 'none';
        mergerWrap.innerHTML = `
            <div style="background:linear-gradient(145deg,#101729,#0b101d); border:1.5px dashed rgba(56,189,248,0.5); border-radius:12px; padding:14px; margin-bottom:14px;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                    <div>
                        <div style="font-size:13.5px; font-weight:900; color:#38bdf8;">📚 3-Box "Book Merger" Engine (MTG / Allen / Disha / NTA PDFs)</div>
                        <div style="font-size:11.5px; color:#94a3b8;">Paste Questions, Separate Answer Key &amp; Separate Solutions from different pages — auto-stitches by exact Q# (supports both MCQ &amp; JEE Numericals)!</div>
                    </div>
                    <div style="display:flex; gap:6px; flex-wrap:wrap;">
                        <select id="ingMergerBatchDiff" class="input-field" style="width:auto; margin:0; padding:6px 9px; font-size:11.5px;">
                            <option value="Mixed">⚡ Mixed</option>
                            <option value="Easy">🟢 Easy</option>
                            <option value="Medium">🟡 Medium</option>
                            <option value="Hard">🔴 Hard</option>
                        </select>
                        <input type="text" id="ingMergerBatchPyq" class="input-field" placeholder="🏆 Batch PYQ (e.g. NEET 2024)" style="width:165px; margin:0; padding:6px 9px; font-size:11.5px;">
                        <input type="text" id="ingMergerBatchNcert" class="input-field" placeholder="📖 Batch NCERT Ref" style="width:155px; margin:0; padding:6px 9px; font-size:11.5px;">
                    </div>
                </div>

                <div class="ing-3box-grid">
                    <div class="ing-box-card">
                        <label style="font-size:11px; font-weight:900; color:#fdb813;">1. QUESTIONS BLOCK (1–100) *</label>
                        <textarea id="ingBoxQuestions" class="input-field" style="min-height:175px; margin:0; font-size:12.5px; line-height:1.45;" placeholder="1. Which organelle generates ATP?&#10;(A) Ribosome  (B) Mitochondria&#10;(C) Lysosome  (D) Golgi&#10;&#10;2. Calculate force (in N) if m=4kg, a=5m/s^2."></textarea>
                    </div>
                    <div class="ing-box-card">
                        <label style="font-size:11px; font-weight:900; color:#34d399;">2. SEPARATE ANSWER KEY *</label>
                        <textarea id="ingBoxKeys" class="input-field" style="min-height:175px; margin:0; font-size:12.5px; line-height:1.45;" placeholder="Supports ANY book format:&#10;1.(b)  2. 20  3.(a)  4.(d)&#10;OR:&#10;1-B, 2-20, 3-A, 4-D&#10;OR 1 per line:&#10;1. B&#10;2. 20 (±0.1)"></textarea>
                    </div>
                    <div class="ing-box-card">
                        <label style="font-size:11px; font-weight:900; color:#c084fc;">3. SEPARATE HINTS &amp; SOLUTIONS (OPTIONAL)</label>
                        <textarea id="ingBoxSolutions" class="input-field" style="min-height:175px; margin:0; font-size:12.5px; line-height:1.45;" placeholder="1. (b) Mitochondria perform aerobic respiration and synthesize ATP.&#10;2. Using Newton's 2nd Law, $F = ma = 4 \\times 5 = 20\\text{ N}$."></textarea>
                    </div>
                </div>

                <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                    <button type="button" class="ing-btn ing-btn-gold" onclick="window.McqsAdminIngestion.previewBookMerge()">🔍 Stitch &amp; Audit Number Alignment</button>
                    <button type="button" class="ing-btn" onclick="['ingBoxQuestions','ingBoxKeys','ingBoxSolutions'].forEach(id=>{const e=document.getElementById(id);if(e)e.value='';}); document.getElementById('ingMergerAuditBox').style.display='none';">🧹 Clear All 3 Boxes</button>
                </div>

                <div id="ingMergerAuditBox" style="display:none; margin-top:12px; border:1.5px solid rgba(16,185,129,0.5); border-radius:11px; padding:11px 13px;"></div>
            </div>
        `;
        innerCard.insertBefore(mergerWrap, inlineWrap.nextSibling);

        // Pane 3: Book-Page Photo -> Editable MCQ (Cropper + AI Vision OCR)
        const ocrWrap = document.createElement('div');
        ocrWrap.id = 'ingPhotoOcrWrap';
        ocrWrap.style.display = 'none';
        ocrWrap.setAttribute('tabindex', '0');
        ocrWrap.addEventListener('paste', handleOcrPasteEvent);
        ocrWrap.innerHTML = `
            <div style="background:linear-gradient(145deg,#101729,#0b101d); border:1.5px dashed rgba(168,85,247,0.5); border-radius:12px; padding:14px; margin-bottom:14px;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                    <div>
                        <div style="font-size:13.5px; font-weight:900; color:#c084fc;">📸 Book-Page Photo / Screenshot → Editable MCQs (AI OCR + Cropper)</div>
                        <div style="font-size:11.5px; color:#94a3b8;">Upload or paste (<b>Ctrl+V</b>) a printed book/PDF page photo → drag the crop frame over Q1 → extract → slide frame down to Q2, Q3 on the same page!</div>
                    </div>
                    <div style="display:flex; gap:7px; flex-wrap:wrap;">
                        <input type="file" id="ingOcrFileInput" accept="image/*" style="display:none;" onchange="window.McqsAdminIngestion.handleOcrFileSelect(this)">
                        <button type="button" class="ing-btn ing-btn-green" onclick="window.McqsAdminIngestion.triggerOcrClipboardPaste()">📋 Paste Screenshot</button>
                        <button type="button" class="ing-btn" onclick="document.getElementById('ingOcrFileInput').click()">📁 Upload Page Photo</button>
                        <button type="button" class="ing-btn" style="color:#f87171;" onclick="window.McqsAdminIngestion.clearOcrPage()">✕ Clear</button>
                    </div>
                </div>

                <div id="ingOcrStage" class="ing-ocr-stage">
                    <div id="ingOcrPlaceholder" style="text-align:center; color:#64748b; padding:24px;">
                        <div style="font-size:38px; margin-bottom:6px;">📸</div>
                        <div style="font-size:13.5px; font-weight:800; color:#cbd5e1;">Click here &amp; press Ctrl+V, or click 📁 Upload Page Photo</div>
                        <div style="font-size:11.5px; margin-top:4px;">Supports printed NCERT, MTG, Allen, JEE/NEET papers with math &amp; chemistry formulas</div>
                    </div>
                    <img id="ingOcrCropImg" src="" style="display:none;">
                </div>

                <div id="ingOcrActionBar" style="display:none; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                    <span id="ingOcrExtractedCounter" style="font-size:12px; color:#34d399; font-weight:800;">🎯 Drag crop box tightly around 1 MCQ, then extract:</span>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <button type="button" class="ing-btn ing-btn-ai" onclick="window.McqsAdminIngestion.runOcrExtract('bulk', this)">➕ Extract Crop → Add to Bulk Queue</button>
                        <button type="button" class="ing-btn ing-btn-gold" onclick="window.McqsAdminIngestion.runOcrExtract('single', this)">⚡ Extract Crop → Single MCQ Studio</button>
                    </div>
                </div>
            </div>
        `;
        innerCard.insertBefore(ocrWrap, mergerWrap.nextSibling);

        setBulkSubTab(_st.bulkTab);
    }

    function _installWrappers() {
        if (typeof window.renderAdminBulkStagingQueue === 'function' && !window.renderAdminBulkStagingQueue.__ingWrapped) {
            const orig = window.renderAdminBulkStagingQueue;
            const wrapped = function(...args) {
                const res = orig.apply(this, args);
                _enhanceBulkStagingCardsDom();
                return res;
            };
            wrapped.__ingWrapped = true;
            window.renderAdminBulkStagingQueue = wrapped;
        }
    }

    function mountForTab(activeTab) {
        _injectCss();
        _installWrappers();
        if (activeTab === 'upload') {
            setTimeout(() => {
                _mountBookIngestionTabs();
                _enhanceBulkStagingCardsDom();
            }, 130);
        }
    }

    window.McqsAdminIngestion = {
        __version: 'A2.1.0',
        mountForTab,
        setBulkSubTab,
        previewBookMerge,
        commitBookMergeToBulkQueue,
        handleOcrFileSelect,
        triggerOcrClipboardPaste,
        clearOcrPage,
        runOcrExtract,
        promptStampAllBulkMeta: () => {
            if (!adminBulkStagedQuestions || !adminBulkStagedQuestions.length) return;
            const pyq = prompt('Stamp PYQ Year Tag onto ALL staged questions (leave blank to keep existing):', '');
            if (pyq === null) return;
            const ncert = prompt('Stamp NCERT Reference onto ALL staged questions (leave blank to keep existing):', '');
            if (ncert === null) return;
            adminBulkStagedQuestions.forEach(item => {
                if (pyq.trim()) item.pyqTag = pyq.trim();
                if (ncert.trim()) item.ncertRef = ncert.trim();
            });
            if (typeof renderAdminBulkStagingQueue === 'function') renderAdminBulkStagingQueue();
            showNotification(`🏷️ Stamped metadata across ${adminBulkStagedQuestions.length} staged questions!`);
        },
        _setBulkCardType: (idx, nextType) => {
            const item = adminBulkStagedQuestions[idx];
            if (!item) return;
            item.questionType = nextType === 'numerical' ? 'numerical' : 'mcq';
            if (item.questionType === 'numerical' && item.numericalAnswer === undefined) {
                item.numericalAnswer = '';
                item.numericalTolerance = 0;
            }
            if (typeof renderAdminBulkStagingQueue === 'function') renderAdminBulkStagingQueue();
        },
        _setBulkCardField: (idx, field, val) => {
            const item = adminBulkStagedQuestions[idx];
            if (!item) return;
            item[field] = val;
            if (field === 'numericalAnswer') {
                const badge = document.getElementById(`bulkCardStatusBadge_${idx}`);
                const ok = String(val ?? '').trim() !== '' && !isNaN(Number(val));
                if (badge) {
                    badge.style.background = ok ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.18)';
                    badge.style.color = ok ? '#10b981' : '#ef4444';
                    badge.innerHTML = ok ? `🟢 Numerical Answer Ready: (${_esc(val)})` : '⚠️ Enter Exact Numerical Answer Below';
                }
                if (typeof updateBulkQueueSummaryHeader === 'function') updateBulkQueueSummaryHeader();
            }
        }
    };
})();