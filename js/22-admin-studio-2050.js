// ==========================================
// 22. MCQsPrep ADMIN STUDIO 2050 — PRECISION UPLOAD, ZERO-MISCONCEPTION AUDITOR & SPLIT-SCREEN EDITOR
//     1. Clean 3-Mode Guided Upload Studio (Single Split-Screen | Bulk & CSV | PDFs & Auto-Mix)
//     2. Real-Time Exact Student Card Preview + Instant Contradiction/Duplicate/LaTeX Firewall
//     3. 1-Click & Batch AI Scientific Fact & Misconception Auditor (Independent NCERT Cross-Check)
//     4. Next-Gen Full-Screen Split-Screen MCQ Editor with Prev / Save & Next Stepping
//     (Lazy-loaded strictly inside Admin — 0 KB for Students)
// ==========================================
(function initMcqsAdminStudio2050V1() {
    if (window.McqsAdminStudio2050 && window.McqsAdminStudio2050.__version === '2050.5.0') return;

    const MATH_DELIMS = [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\(', right: '\\)', display: false },
        { left: '\\[', right: '\\]', display: true }
    ];

    const _st = {
        uploadSubMode: 'single', // 'single' | 'bulk' | 'pdf_mix'
        strictGuard: localStorage.getItem('mcqsprep_studio_strict_v1') === '1',
        lastSingleAiAudit: null,
        singleVerifiedHash: '',
        bulkAiAuditing: false,
        bulkAiStop: false,
        bulkVerdicts: {},        // { [bulkItemId]: { verdict, verifiedAnswer, misconceptions, explanation, difficulty, ncertRef } }
        // Next-Gen Split-Screen Edit Modal State
        editDocId: '',
        editQueueIds: [],
        editQueueIdx: -1,
        editLastAiAudit: null
    };

    function _esc(s) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(s);
        return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _san(s) {
        if (typeof window.sanitizeHtml === 'function') return window.sanitizeHtml(s);
        return String(s ?? '');
    }

    function _stripHtml(s) {
        return String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/\s+/g, ' ').trim();
    }

    function _renderMath(el) {
        if (!el || typeof renderMathInElement !== 'function') return;
        try { renderMathInElement(el, { delimiters: MATH_DELIMS, throwOnError: false }); } catch (e) {}
    }

    function _injectCss() {
        if (document.getElementById('mcqs-admin-studio-2050-css')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-admin-studio-2050-css';
        st.textContent = `
            /* 3-Mode Clean Upload Switcher */
            .st25-mode-bar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 10px;
                background: linear-gradient(145deg, rgba(16, 22, 38, 0.98), rgba(10, 14, 24, 0.99));
                border: 1px solid rgba(148, 163, 184, 0.2);
                border-radius: 14px;
                padding: 8px 12px;
                margin-bottom: 14px;
            }
            .st25-tabs { display: flex; gap: 6px; flex-wrap: wrap; }
            .st25-tab {
                padding: 8px 14px;
                border-radius: 10px;
                border: 1px solid transparent;
                background: transparent;
                color: #94a3b8;
                font-size: 12.5px;
                font-weight: 800;
                cursor: pointer;
                font-family: inherit;
                display: inline-flex;
                align-items: center;
                gap: 6px;
                transition: 0.14s ease;
            }
            .st25-tab:hover { color: #fff; background: rgba(255,255,255,0.05); }
            .st25-tab.active {
                background: linear-gradient(135deg, rgba(253,184,19,0.2), rgba(56,189,248,0.12));
                border-color: rgba(253,184,19,0.55);
                color: #fdb813;
            }

            /* Split-Screen Single MCQ Studio */
            .st25-split-grid {
                display: grid;
                grid-template-columns: minmax(0, 1.12fr) minmax(340px, 0.88fr);
                gap: 16px;
                align-items: start;
            }
            .st25-preview-sticky {
                position: sticky;
                top: 72px;
                display: flex;
                flex-direction: column;
                gap: 12px;
            }
            .st25-card {
                background: linear-gradient(155deg, rgba(19, 25, 40, 0.98), rgba(10, 14, 24, 0.99));
                border: 1px solid rgba(148, 163, 184, 0.18);
                border-radius: 15px;
                padding: 15px 16px;
                box-shadow: 0 12px 30px rgba(0, 0, 0, 0.45);
                box-sizing: border-box;
            }
            .st25-student-card {
                background: #0b101d;
                border: 1.5px solid rgba(56, 189, 248, 0.35);
                border-radius: 14px;
                padding: 14px 15px;
                color: #f8fafc;
            }
            .st25-preview-opt {
                display: flex;
                align-items: flex-start;
                gap: 9px;
                padding: 8px 10px;
                border-radius: 9px;
                background: #12192b;
                border: 1px solid #263147;
                font-size: 13px;
                margin-bottom: 6px;
                line-height: 1.45;
            }
            .st25-preview-opt.is-correct {
                background: rgba(16, 185, 129, 0.14);
                border-color: #10b981;
                color: #ecfdf5;
            }
            .st25-opt-dot {
                min-width: 22px; height: 22px; border-radius: 50%;
                background: rgba(255,255,255,0.08);
                display: inline-flex; align-items: center; justify-content: center;
                font-size: 11px; font-weight: 900; flex-shrink: 0;
            }
            .st25-preview-opt.is-correct .st25-opt-dot { background: #10b981; color: #000; }

            /* Accuracy Firewall Meter */
            .st25-score-pill {
                display: inline-flex; align-items: center; gap: 5px;
                padding: 3px 10px; border-radius: 999px; font-size: 11px; font-weight: 900;
            }
            .st25-check-row {
                display: flex; align-items: flex-start; gap: 7px;
                font-size: 12px; line-height: 1.45; padding: 5px 8px;
                border-radius: 8px; margin-bottom: 5px;
            }
            .st25-check-row.crit { background: rgba(239,68,68,0.16); color: #fca5a5; border-left: 3px solid #ef4444; }
            .st25-check-row.warn { background: rgba(245,158,11,0.14); color: #fde68a; border-left: 3px solid #f59e0b; }
            .st25-check-row.ok   { background: rgba(16,185,129,0.12); color: #6ee7b7; border-left: 3px solid #10b981; }

            /* Collapsible Drawer Chips inside Single Form */
            .st25-drawer-toggle-bar {
                display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px;
                padding: 8px 10px; background: #0c1220; border: 1px solid #24304a; border-radius: 10px;
            }
            .st25-drawer-btn {
                padding: 5px 10px; border-radius: 8px; font-size: 11.5px; font-weight: 800;
                border: 1px solid #334155; background: #141c2f; color: #cbd5e1;
                cursor: pointer; font-family: inherit; transition: 0.13s ease;
            }
            .st25-drawer-btn:hover { border-color: #fdb813; color: #fff; }
            .st25-drawer-btn.open { background: rgba(56,189,248,0.18); border-color: #38bdf8; color: #38bdf8; }

            /* Next-Gen Full-Screen Split-Screen Edit Modal */
            #st25EditModalOverlay {
                display: none;
                position: fixed;
                inset: 0;
                background: rgba(4, 7, 15, 0.88);
                backdrop-filter: blur(10px);
                z-index: 99998;
                align-items: center;
                justify-content: center;
                padding: 12px;
                box-sizing: border-box;
            }
            #st25EditModalOverlay.open { display: flex; }
            .st25-edit-shell {
                width: 100%;
                max-width: 1360px;
                height: 92vh;
                display: flex;
                flex-direction: column;
                background: #0d1322;
                border: 1.5px solid rgba(253, 184, 19, 0.5);
                border-radius: 18px;
                overflow: hidden;
                box-shadow: 0 28px 80px rgba(0, 0, 0, 0.9);
                color: #f8fafc;
            }
            .st25-edit-header {
                display: flex; align-items: center; justify-content: space-between;
                flex-wrap: wrap; gap: 10px; padding: 11px 16px;
                background: #090d18; border-bottom: 1px solid rgba(255,255,255,0.08);
            }
            .st25-edit-body {
                flex: 1;
                overflow-y: auto;
                display: grid;
                grid-template-columns: minmax(0, 1.1fr) minmax(350px, 0.9fr);
                gap: 16px;
                padding: 16px;
                box-sizing: border-box;
            }
            .st25-edit-footer {
                display: flex; align-items: center; justify-content: space-between;
                flex-wrap: wrap; gap: 10px; padding: 11px 16px;
                background: #090d18; border-top: 1px solid rgba(255,255,255,0.08);
            }
            .st25-btn {
                border-radius: 9px; padding: 8px 13px; font-size: 12px; font-weight: 800;
                border: 1px solid #334155; background: #141c2f; color: #e2e8f0;
                cursor: pointer; font-family: inherit;
                display: inline-flex; align-items: center; justify-content: center; gap: 5px;
                transition: 0.13s ease;
            }
            .st25-btn:hover:not(:disabled) { border-color: #fdb813; color: #fff; }
            .st25-btn:disabled { opacity: 0.45; cursor: not-allowed; }
            .st25-btn-ai {
                background: linear-gradient(135deg, #7c3aed, #2563eb);
                color: #fff; border: none; box-shadow: 0 4px 14px rgba(124,58,237,0.35);
            }
            .st25-btn-green {
                background: linear-gradient(135deg, #10b981, #059669);
                color: #fff; border: none; box-shadow: 0 4px 14px rgba(16,185,129,0.32);
            }
            .st25-btn-gold {
                background: linear-gradient(135deg, #fdb813, #f59e0b);
                color: #000; border: none; box-shadow: 0 4px 14px rgba(253,184,19,0.28);
            }

            /* Hide old bottom preview card when Split-Screen Preview is active */
            #st25SplitSingleWrap #admLiveFormulaPreviewCard { display: none !important; }

            @media (max-width: 1020px) {
                .st25-split-grid, .st25-edit-body { grid-template-columns: 1fr; }
                .st25-preview-sticky { position: static; }
                .st25-edit-shell { height: 96vh; }
            }
        `;
        document.head.appendChild(st);
    }

    // =========================================================================
    // 1. 🛡️ DETERMINISTIC 0ms ACCURACY & CONTRADICTION FIREWALL
    // =========================================================================
    function _checkMathDelims(text, label) {
        if (!text) return [];
        const issues = [];
        const s = String(text).replace(/\\\$/g, '');
        if (((s.match(/\$\$/g) || []).length) % 2 !== 0) issues.push(`${label}: Unbalanced $$ math delimiter`);
        const noDD = s.replace(/\$\$[\s\S]*?\$\$/g, '');
        if (((noDD.match(/\$/g) || []).length) % 2 !== 0) issues.push(`${label}: Unbalanced $ inline math delimiter`);
        if ((s.match(/\\\(/g) || []).length !== (s.match(/\\\)/g) || []).length) issues.push(`${label}: Unbalanced \\( \\) delimiter`);
        if ((s.match(/\\\[/g) || []).length !== (s.match(/\\\]/g) || []).length) issues.push(`${label}: Unbalanced \\[ \\] delimiter`);

        // Check brace balance inside $...$ segments
        const mathSegs = noDD.match(/\$[^$]+\$/g) || [];
        for (const seg of mathSegs) {
            const o = (seg.match(/(?<!\\)\{/g) || []).length;
            const c = (seg.match(/(?<!\\)\}/g) || []).length;
            if (o !== c) {
                issues.push(`${label}: Unbalanced { } braces inside LaTeX formula`);
                break;
            }
        }
        return issues;
    }

    function runDeterministicAudit(qObj) {
        const critical = [];
        const warnings = [];
        const isNum = qObj.questionType === 'numerical';
        const qText = String(qObj.question || '').trim();
        const expText = String(qObj.explanation || '').trim();
        const opts = qObj.options || {};
        const corr = Array.isArray(qObj.correctAnswers) ? qObj.correctAnswers : [];

        if (!qText && !qObj.hasMedia) critical.push('Question stem is empty.');

        // 1. Options & Answer Completeness
        if (isNum) {
            const numStr = String(qObj.numericalAnswer ?? '').trim();
            if (!numStr || isNaN(Number(numStr))) critical.push('Valid numerical answer is required.');
        } else {
            const optImgs = qObj.optImgPreview || {};
            const hasOpt = (k) => Boolean(String(opts[k] || '').trim() || optImgs[k]);
            if (!hasOpt('A') || !hasOpt('B')) critical.push('Option A and Option B are required.');
            if (!corr.length) critical.push('No Correct Answer selected.');

            // 2. Duplicate Options Detector (skips image-based options)
            const seenOpt = new Map();
            ['A', 'B', 'C', 'D'].forEach(k => {
                if (optImgs[k]) return;
                const norm = _stripHtml(opts[k] || '').toLowerCase().trim();
                if (!norm) return;
                if (seenOpt.has(norm)) {
                    critical.push(`Duplicate options detected: Option ${seenOpt.get(norm)} and Option ${k} are identical!`);
                } else {
                    seenOpt.set(norm, k);
                }
            });

            // 3. Explanation vs. Selected Answer Contradiction Catcher
            if (expText && corr.length > 0) {
                const plainExp = _stripHtml(expText);
                const expMatch = plainExp.match(/(?:correct\s+(?:option|answer|choice)\s+is|answer\s*[:\-]\s*|hence\s*,?\s*(?:option|answer)?\s*(?:is)?\s*|therefore\s*,?\s*option\s+)\(?([A-D])\)?(?:\s|$|\.|,)/i);
                if (expMatch) {
                    const mentioned = expMatch[1].toUpperCase();
                    if (!corr.includes(mentioned)) {
                        critical.push(`CONTRADICTION: Explanation states Option (${mentioned}), but you marked (${corr.join(', ')})!`);
                    }
                }
            }
        }

        // 4. LaTeX & Broken Tag Checks
        critical.push(..._checkMathDelims(qText, 'Question'));
        if (!isNum) {
            ['A', 'B', 'C', 'D'].forEach(k => critical.push(..._checkMathDelims(opts[k], `Option ${k}`)));
        }
        critical.push(..._checkMathDelims(expText, 'Explanation'));

        // 5. Copy-Paste Junk & Quality Warnings
        if (/\bPDF\s*\+\s*\d+\b/i.test(qText + ' ' + expText)) warnings.push('Copy-paste junk ("PDF +N") detected — click 🧹 Clean Text.');
        if (/^\s*(?:Q\.?\s*\d+|\d{1,3}[\.\)])\s+/i.test(_stripHtml(qText))) warnings.push('Leading question number ("Q1." / "1.") detected in stem.');
        if (!expText && !qObj.hasExpMedia) warnings.push('Explanation is blank — add an NCERT explanation so students learn without confusion.');
        if (!isNum && (!String(opts.C || '').trim() || !String(opts.D || '').trim())) warnings.push('Options C or D are empty (standard MCQs have 4 options).');

        let score = 100 - (critical.length * 30) - (warnings.length * 10);
        score = Math.max(0, Math.min(100, score));

        return { critical, warnings, score, passed: critical.length === 0 };
    }

    // =========================================================================
    // 2. 🧠 AI SCIENTIFIC FACT & MISCONCEPTION AUDITOR (INDEPENDENT NCERT CHECK)
    // =========================================================================
    async function _callAiRaw(promptText) {
        const user = (typeof auth !== 'undefined' && auth.currentUser) || null;
        if (!user) throw new Error('Admin sign-in required.');
        if (typeof AI_WORKER_URL === 'undefined' || !AI_WORKER_URL) throw new Error('AI_WORKER_URL missing.');

        const getTok = (force) => (typeof window.getFreshFirebaseIdToken === 'function'
            ? window.getFreshFirebaseIdToken(force) : user.getIdToken(force));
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
            if (res.status === 429) throw new Error('Daily AI quota limit reached.');
            if (!res.ok || data.error) {
                if (res.status === 503 && attempt === 1) { await new Promise(r => setTimeout(r, 2000)); continue; }
                throw new Error(data.error || `AI Error (${res.status})`);
            }
            return String(data.reply || '').trim();
        }
        throw new Error('AI Auditor did not respond.');
    }

    async function runAiFactAndMisconceptionAudit(qObj) {
        const isNum = qObj.questionType === 'numerical';
        const qClean = _stripHtml(qObj.question || '');
        const expClean = _stripHtml(qObj.explanation || '');
        const optsBlock = isNum
            ? `(Numerical Type Question — Admin Answer: ${qObj.numericalAnswer})`
            : ['A', 'B', 'C', 'D'].map(k => `${k}) ${_stripHtml(qObj.options?.[k] || '')}`).join('\n');
        const adminAns = isNum ? String(qObj.numericalAnswer ?? '') : (qObj.correctAnswers || []).join(', ');

        const prompt = [
            'You are a strict Chief Academic Reviewer for Indian NEET-UG, JEE Main & NCERT Board exams.',
            'Independently solve the question below FIRST from first principles and NCERT textbooks, then audit the Admin\'s answer key and explanation for ANY factual error, sign/unit mistake, outdated taxonomy, ambiguous wording, or student misconception.',
            '',
            qObj.path ? `Topic Path: ${qObj.path}` : '',
            `Question: ${qClean}`,
            `Options:\n${optsBlock}`,
            `Admin Marked Answer: ${adminAns || 'NOT SET'}`,
            `Admin Explanation: ${expClean || 'NONE'}`,
            '',
            'Respond STRICTLY using these exact field labels (no extra greeting or markdown fences):',
            'VERDICT: ACCURATE or FIX_NEEDED',
            `VERIFIED_ANSWER: ${isNum ? '<exact numeric value>' : '<single letter A, B, C, or D (or comma-separated if multi-correct)>'}`,
            'KEY_MATCH: YES or NO',
            'MISCONCEPTIONS: None (if 100% accurate & crystal clear) OR a crisp 1-2 sentence warning describing the exact error/misconception',
            'DIFFICULTY: Easy, Medium, or Hard',
            'NCERT_REF: <e.g. NCERT Class 11 Bio • Ch 4 or General>',
            'VERIFIED_EXPLANATION: <Crisp 2-4 line 100% scientifically accurate NCERT-aligned explanation using $LaTeX$ for math/chemistry formulas>'
        ].filter(Boolean).join('\n');

        const raw = await _callAiRaw(prompt);
        const clean = raw.replace(/\*\*/g, '');

        const getField = (name, nextNames) => {
            const lookahead = nextNames.length ? `(?=\\n\\s*(?:${nextNames.join('|')})\\s*:|$)` : '$';
            const m = clean.match(new RegExp(`${name}\\s*:\\s*([\\s\\S]*?)${lookahead}`, 'i'));
            return m ? m[1].trim() : '';
        };

        const verdictRaw = getField('VERDICT', ['VERIFIED_ANSWER', 'KEY_MATCH']);
        const verifiedAnsRaw = getField('VERIFIED_ANSWER', ['KEY_MATCH', 'MISCONCEPTIONS']);
        const keyMatchRaw = getField('KEY_MATCH', ['MISCONCEPTIONS', 'DIFFICULTY']);
        const misconceptions = getField('MISCONCEPTIONS', ['DIFFICULTY', 'NCERT_REF', 'VERIFIED_EXPLANATION']) || 'None';
        const diffRaw = getField('DIFFICULTY', ['NCERT_REF', 'VERIFIED_EXPLANATION']);
        const ncertRaw = getField('NCERT_REF', ['VERIFIED_EXPLANATION']);
        const verifiedExp = getField('VERIFIED_EXPLANATION', []);

        let verifiedAnswers = [];
        if (isNum) {
            verifiedAnswers = [verifiedAnsRaw.replace(/[^0-9.\-]/g, '')];
        } else {
            verifiedAnswers = [...new Set((verifiedAnsRaw.toUpperCase().match(/\b[A-D]\b/g) || verifiedAnsRaw.toUpperCase().match(/[A-D]/g) || []).slice(0, 4))];
        }

        const keyMismatch = /^no/i.test(keyMatchRaw) || (!isNum && verifiedAnswers.length > 0 && adminAns && verifiedAnswers.join(',') !== (qObj.correctAnswers || []).join(','));
        const hasMisconception = !/^none\b/i.test(misconceptions) && misconceptions.length > 4;
        const isAccurate = /ACCURATE/i.test(verdictRaw) && !keyMismatch && !hasMisconception;

        return {
            isAccurate,
            keyMismatch,
            hasMisconception,
            verifiedAnswers,
            verifiedAnswerStr: isNum ? verifiedAnswers[0] : verifiedAnswers.join(', '),
            misconceptions: hasMisconception ? misconceptions : 'None — verified against NCERT/NTA concepts.',
            difficulty: ['Easy', 'Medium', 'Hard'].find(d => d.toLowerCase() === diffRaw.toLowerCase()) || '',
            ncertRef: /^(none|n\/a|general)$/i.test(ncertRaw) ? '' : ncertRaw.slice(0, 48),
            verifiedExplanation: verifiedExp || expClean
        };
    }

    function _renderExactStudentPreviewHtml(qObj) {
        const isNum = qObj.questionType === 'numerical';
        const qFormatted = typeof formatMultilineTextToHtml === 'function' ? formatMultilineTextToHtml(qObj.question || '') : _esc(qObj.question || '');
        const expFormatted = typeof formatMultilineTextToHtml === 'function' ? formatMultilineTextToHtml(qObj.explanation || '') : _esc(qObj.explanation || '');
        const corr = Array.isArray(qObj.correctAnswers) ? qObj.correctAnswers : [];
        const badges = [
            qObj.level ? `<span style="background:#1e293b; color:#cbd5e1; padding:2px 8px; border-radius:999px; font-size:10px; font-weight:800;">${_esc(qObj.level)}</span>` : '',
            qObj.pyqTag ? `<span style="background:rgba(253,184,19,0.16); color:#fdb813; border:1px solid rgba(253,184,19,0.4); padding:2px 8px; border-radius:999px; font-size:10px; font-weight:800;">🏆 ${_esc(qObj.pyqTag)}</span>` : '',
            qObj.ncertRef ? `<span style="background:rgba(56,189,248,0.16); color:#38bdf8; border:1px solid rgba(56,189,248,0.4); padding:2px 8px; border-radius:999px; font-size:10px; font-weight:800;">📖 ${_esc(qObj.ncertRef)}</span>` : ''
        ].filter(Boolean).join(' ');

        const optsHtml = isNum
            ? `<div style="background:rgba(16,185,129,0.12); border:1.5px solid #10b981; border-radius:9px; padding:10px 12px; font-size:13.5px; font-weight:900; color:#34d399; margin:8px 0;">🔢 Numerical Answer: ${_esc(qObj.numericalAnswer ?? '—')}${Number(qObj.numericalTolerance) > 0 ? ` (±${qObj.numericalTolerance})` : ''}</div>`
            : ['A', 'B', 'C', 'D'].map(k => {
                const txt = qObj.options?.[k] || '';
                const imgSrc = qObj.optImgPreview?.[k] || '';
                if (!txt && !imgSrc && (k === 'C' || k === 'D')) return '';
                const ok = corr.includes(k);
                const imgTag = imgSrc ? `<div class="mcq-opt-img-wrap" style="margin-top:5px;"><img src="${_esc(imgSrc)}" class="mcq-opt-img" style="max-height:95px;"></div>` : '';
                return `<div class="st25-preview-opt ${ok ? 'is-correct' : ''}">
                    <span class="st25-opt-dot">${k}</span>
                    <span style="flex:1; word-break:break-word;">${txt ? _san(txt) : (!imgSrc ? `<i style="color:#64748b;">Option ${k} empty...</i>` : '')}${imgTag}</span>
                    ${ok ? '<span style="color:#10b981; font-weight:900; font-size:11px;">✓</span>' : ''}
                </div>`;
            }).join('');

        return `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
                <span style="font-size:10.5px; font-weight:900; color:#38bdf8; text-transform:uppercase;">👁️ Exact Student Quiz View</span>
                <div style="display:flex; gap:5px; flex-wrap:wrap;">${badges}</div>
            </div>
            <div class="st25-student-card">
                ${qObj.passageHtml || ''}
                <div style="font-size:14.5px; line-height:1.65; color:#fff; margin-bottom:10px; word-break:break-word;">
                    ${qFormatted || '<i style="color:#64748b;">Start typing your question on the left to see exact student rendering...</i>'}
                </div>
                ${qObj.qImgSrc ? `<div class="mcq-question-text-img-wrap" style="margin:8px 0;"><img src="${_esc(qObj.qImgSrc)}" style="max-height:145px;"></div>` : ''}
                ${qObj.matchTableHtml || ''}
                ${qObj.diagramsHtml || ''}
                <div style="margin-top:8px;">${optsHtml}</div>
                ${(expFormatted || qObj.expImgSrc) ? `
                    <div style="margin-top:10px; padding:10px 12px; background:#090e1a; border:1px solid rgba(253,184,19,0.3); border-left:3px solid #fdb813; border-radius:9px; font-size:12.5px; line-height:1.6; color:#cbd5e1;">
                        <strong style="color:#fdb813; display:block; margin-bottom:4px;">📖 Official Explanation:</strong>
                        <div>${expFormatted}</div>
                        ${qObj.expImgSrc ? `<div class="mcq-explanation-img-wrap" style="margin-top:8px;"><img src="${_esc(qObj.expImgSrc)}" style="max-height:130px;"></div>` : ''}
                    </div>
                ` : ''}
            </div>
        `;
    }

    function _renderAuditVerdictHtml(det, aiAudit, applyFnName, verifyBtnFnName) {
        const pillCol = det.critical.length > 0 ? '#ef4444' : (det.warnings.length > 0 ? '#f59e0b' : '#10b981');
        const pillBg = det.critical.length > 0 ? 'rgba(239,68,68,0.18)' : (det.warnings.length > 0 ? 'rgba(245,158,11,0.18)' : 'rgba(16,185,129,0.16)');

        const rows = [
            ...det.critical.map(c => `<div class="st25-check-row crit"><span>🚨</span><span>${_esc(c)}</span></div>`),
            ...det.warnings.map(w => `<div class="st25-check-row warn"><span>⚠️</span><span>${_esc(w)}</span></div>`),
            ...(det.critical.length === 0 && det.warnings.length === 0
                ? [`<div class="st25-check-row ok"><span>✅</span><span>Zero contradictions, clean LaTeX &amp; all fields complete.</span></div>`] : [])
        ].join('');

        let aiHtml = '';
        if (aiAudit) {
            const bg = aiAudit.isAccurate ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.14)';
            const bd = aiAudit.isAccurate ? 'rgba(16,185,129,0.48)' : 'rgba(239,68,68,0.55)';
            const col = aiAudit.isAccurate ? '#34d399' : '#fca5a5';
            aiHtml = `
                <div style="margin-top:10px; background:${bg}; border:1.5px solid ${bd}; border-radius:11px; padding:11px 12px; font-size:12px; line-height:1.5;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:5px;">
                        <b style="color:${col}; font-size:12.5px;">${aiAudit.isAccurate ? '✅ AI VERIFIED: 100% SCIENTIFICALLY ACCURATE' : (aiAudit.keyMismatch ? '🚨 AI ALERT: ANSWER KEY MISMATCH!' : '⚠️ AI ALERT: MISCONCEPTION / IMPROVEMENT FOUND')}</b>
                        <span style="font-size:11px; font-weight:900; color:#fdb813;">Verified Key: ${_esc(aiAudit.verifiedAnswerStr || '—')}</span>
                    </div>
                    <div style="color:#f1f5f9; margin-bottom:6px;"><b>Misconception Check:</b> ${_esc(aiAudit.misconceptions)}</div>
                    ${aiAudit.ncertRef ? `<div style="color:#38bdf8; font-size:11.5px; margin-bottom:6px;">📖 <b>Suggested Ref:</b> ${_esc(aiAudit.ncertRef)} ${aiAudit.difficulty ? `• 🎯 ${aiAudit.difficulty}` : ''}</div>` : ''}
                    ${(!aiAudit.isAccurate || aiAudit.verifiedExplanation) ? `
                        <button type="button" class="st25-btn st25-btn-gold" style="width:100%; margin-top:4px; padding:7px 12px;" onclick="${applyFnName}">✨ Apply Verified Answer, Ref &amp; Explanation</button>
                    ` : ''}
                </div>
            `;
        }

        return `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
                <span style="font-size:11px; font-weight:900; color:#fdb813; text-transform:uppercase;">🛡️ Zero-Misconception Firewall</span>
                <span class="st25-score-pill" style="background:${pillBg}; color:${pillCol};">Accuracy Score: ${det.score}%</span>
            </div>
            ${rows}
            <button type="button" class="st25-btn st25-btn-ai" style="width:100%; margin-top:6px; padding:9px 12px;" onclick="${verifyBtnFnName}">🧠 AI Fact &amp; Misconception Cross-Check (NCERT)</button>
            ${aiHtml}
        `;
    }

    // =========================================================================
    // 3. ⚡ RE-ARCHITECT UPLOAD STUDIO INTO 3 CLEAN MODES + LIVE SPLIT-SCREEN
    // =========================================================================
    function _getSingleFormSnapshot() {
        const qRaw = document.getElementById('admQuestion')?.value || '';
        const expRaw = document.getElementById('admExplanation')?.value || '';
        const qFormat = document.getElementById('admQuestionFormat')?.value || 'mcq';
        const d1Src = document.getElementById('admDiagramPreviewImg')?.getAttribute('src') || '';
        const d1Cap = document.getElementById('admDiagramCaption')?.value?.trim() || '';
        const d1Bg = document.getElementById('admDiagramBgMode')?.value || 'light';
        const diagList = [];
        if (d1Src) diagList.push({ url: d1Src, caption: d1Cap, bgMode: d1Bg });
        (window.adminExtraSingleDiagrams || []).forEach(slot => {
            if (slot && slot.previewUrl) diagList.push({ url: slot.previewUrl, caption: slot.caption || '', bgMode: slot.bgMode || 'light' });
        });
        const qImgSrc = document.getElementById('admQTextImgPreview')?.getAttribute('src') || '';
        const expImgSrc = document.getElementById('admExpImgPreview')?.getAttribute('src') || '';
        const matchTableHtml = typeof buildMatchTableHtmlForQuestion === 'function' ? buildMatchTableHtmlForQuestion() : '';
        const diagramsHtml = typeof buildMultiDiagramsHtmlFromList === 'function' ? buildMultiDiagramsHtmlFromList(diagList, true) : '';

        return {
            path: Array.isArray(adminSelectedPath) ? adminSelectedPath.join(' > ') : '',
            questionType: qFormat,
            question: qRaw,
            options: {
                A: document.getElementById('admOptA')?.value || '',
                B: document.getElementById('admOptB')?.value || '',
                C: document.getElementById('admOptC')?.value || '',
                D: document.getElementById('admOptD')?.value || ''
            },
            correctAnswers: Array.from(document.querySelectorAll('.admCorrectCb:checked')).map(c => c.value),
            numericalAnswer: document.getElementById('admNumericalAns')?.value || '',
            numericalTolerance: document.getElementById('admNumericalTol')?.value || 0,
            explanation: expRaw,
            level: document.getElementById('admDifficulty')?.value || 'Mixed',
            pyqTag: document.getElementById('admPyqTag')?.value || '',
            ncertRef: document.getElementById('admNcertRef')?.value || '',
            qImgSrc: qImgSrc && !qImgSrc.endsWith('/') ? qImgSrc : '',
            expImgSrc: expImgSrc && !expImgSrc.endsWith('/') ? expImgSrc : '',
            ...(window.McqsAdminArchetypes ? window.McqsAdminArchetypes.getSingleExtras() : {}),
            matchTableHtml,
            diagramsHtml,
            hasMedia: Boolean(qImgSrc || diagList.length || matchTableHtml),
            hasExpMedia: Boolean(expImgSrc)
        };
    }

    function _updateSingleSplitPreview() {
        const prevBox = document.getElementById('st25SinglePreviewMount');
        const auditBox = document.getElementById('st25SingleAuditMount');
        if (!prevBox || !auditBox) return;
        const snap = _getSingleFormSnapshot();
        const hashNow = `${snap.question}|${snap.options.A}|${snap.options.B}|${snap.correctAnswers.join(',')}|${snap.numericalAnswer}`;
        if (_st.singleVerifiedHash && _st.singleVerifiedHash !== hashNow) {
            _st.lastSingleAiAudit = null;
            _st.singleVerifiedHash = '';
        }

        prevBox.innerHTML = _renderExactStudentPreviewHtml(snap);
        _renderMath(prevBox);

        const det = runDeterministicAudit(snap);
        auditBox.innerHTML = _renderAuditVerdictHtml(
            det,
            _st.lastSingleAiAudit,
            'window.McqsAdminStudio2050.applySingleAiFix()',
            'window.McqsAdminStudio2050.verifySingleWithAi(this)'
        );
    }

    function _applyUploadSubMode(mode) {
        _st.uploadSubMode = mode;
        const singlePane = document.getElementById('st25ModeSinglePane');
        const bulkPane = document.getElementById('st25ModeBulkPane');
        const pdfMixPane = document.getElementById('st25ModePdfMixPane');
        if (singlePane) singlePane.style.display = mode === 'single' ? 'block' : 'none';
        if (bulkPane) bulkPane.style.display = mode === 'bulk' ? 'block' : 'none';
        if (pdfMixPane) pdfMixPane.style.display = mode === 'pdf_mix' ? 'block' : 'none';

        document.querySelectorAll('.st25-tab[data-st25-mode]').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-st25-mode') === mode);
        });

        const resTypeSel = document.getElementById('admResourceType');
        if (resTypeSel) {
            if (mode === 'pdf_mix') {
                resTypeSel.value = 'pdf';
                if (typeof toggleAdminFormType === 'function') toggleAdminFormType();
            } else {
                resTypeSel.value = 'mcq';
                if (typeof toggleAdminFormType === 'function') toggleAdminFormType();
            }
        }
        if (mode === 'single') _updateSingleSplitPreview();
        if (mode === 'pdf_mix' && typeof refreshAutoMixAvailableCounts === 'function') refreshAutoMixAvailableCounts();
    }

    function _upgradeUploadStudioDom() {
        const upView = document.getElementById('admin-upload-view');
        const formArea = document.getElementById('upload-form-area');
        if (!upView || !formArea || formArea.dataset.st25Built === '1') {
            _updateSingleSplitPreview();
            return;
        }

        const mcqForm = document.getElementById('admin-mcq-form');
        const pdfForm = document.getElementById('admin-pdf-form');
        const smartPasteInp = document.getElementById('admSmartPasteInput');
        const smartPasteBox = smartPasteInp ? smartPasteInp.closest('div[style*="dashed"]') : null;
        const autoMixCard = document.getElementById('autoMixSubtopicStatusBar')?.closest('.admin-panel-card') || null;
        const uploadBtnRow = document.getElementById('uploadBtn')?.parentElement || null;
        const draftCard = mcqForm ? mcqForm.closest('.admin-panel-card') : null;
        if (!mcqForm || !draftCard) return;

        formArea.dataset.st25Built = '1';

        // 1. Insert Clean 3-Mode Studio Switcher at top of #upload-form-area
        const modeBar = document.createElement('div');
        modeBar.className = 'st25-mode-bar';
        modeBar.innerHTML = `
            <div class="st25-tabs">
                <button type="button" class="st25-tab active" data-st25-mode="single" onclick="window.McqsAdminStudio2050.setUploadMode('single')">⚡ Single MCQ Studio (Split-Screen)</button>
                <button type="button" class="st25-tab" data-st25-mode="bulk" onclick="window.McqsAdminStudio2050.setUploadMode('bulk')">📚 Bulk Paste &amp; CSV Workbench</button>
                <button type="button" class="st25-tab" data-st25-mode="pdf_mix" onclick="window.McqsAdminStudio2050.setUploadMode('pdf_mix')">📄 PDFs &amp; 🎲 Auto-Mix</button>
            </div>
            <label style="display:flex; align-items:center; gap:7px; font-size:11.5px; color:#cbd5e1; font-weight:800; cursor:pointer; user-select:none;" title="When ON, reminds you to pass AI Fact-Check before uploading">
                <input type="checkbox" id="st25StrictGuardCb" ${_st.strictGuard ? 'checked' : ''} onchange="window.McqsAdminStudio2050.toggleStrictGuard(this.checked)" style="accent-color:#10b981; width:15px; height:15px;">
                <span>🛡️ Strict Zero-Misconception Guard</span>
            </label>
        `;
        formArea.insertBefore(modeBar, formArea.firstChild);

        // 2. Create the 3 Dedicated Panes
        const singlePane = document.createElement('div');
        singlePane.id = 'st25ModeSinglePane';
        const bulkPane = document.createElement('div');
        bulkPane.id = 'st25ModeBulkPane';
        bulkPane.style.display = 'none';
        const pdfMixPane = document.createElement('div');
        pdfMixPane.id = 'st25ModePdfMixPane';
        pdfMixPane.style.display = 'none';

        formArea.appendChild(singlePane);
        formArea.appendChild(bulkPane);
        formArea.appendChild(pdfMixPane);

        // 3. Move Bulk Smart Paste Box into Bulk Pane & Add Batch AI Fact-Checker Button
        if (smartPasteBox) {
            const bulkCard = document.createElement('div');
            bulkCard.className = 'st25-card';
            bulkCard.appendChild(smartPasteBox);
            bulkPane.appendChild(bulkCard);

            const bulkUploadBtn = document.getElementById('btnUploadAllBulkMCQs');
            if (bulkUploadBtn && !document.getElementById('st25BatchAiVerifyBtn')) {
                bulkUploadBtn.insertAdjacentHTML('beforebegin', `
                    <button type="button" id="st25BatchAiVerifyBtn" class="st25-btn st25-btn-ai" style="padding:6px 12px; font-size:11.5px;" onclick="window.McqsAdminStudio2050.runBatchAiFactAuditor()">🧠 AI Fact-Check All Staged</button>
                `);
            }
        }

        // 4. Move PDF Form & Auto-Mix Panel into PDF/Auto-Mix Pane
        if (pdfForm) {
            const pdfCard = document.createElement('div');
            pdfCard.className = 'st25-card';
            pdfCard.style.marginBottom = '14px';
            pdfCard.innerHTML = `<h3 style="margin:0 0 12px 0; font-size:16.5px; color:#38bdf8;">📄 Upload PDF / Study Material / Google Drive Link</h3>`;
            pdfForm.style.display = 'block';
            pdfCard.appendChild(pdfForm);
            const pdfSaveBtn = document.createElement('button');
            pdfSaveBtn.type = 'button';
            pdfSaveBtn.className = 'st25-btn st25-btn-green';
            pdfSaveBtn.style.cssText = 'width:100%; margin-top:14px; padding:12px; font-size:14px;';
            pdfSaveBtn.innerText = '☁️ Upload PDF Material Live';
            pdfSaveBtn.onclick = () => {
                const sel = document.getElementById('admResourceType');
                if (sel) sel.value = 'pdf';
                if (typeof processAdminUpload === 'function') processAdminUpload();
            };
            pdfCard.appendChild(pdfSaveBtn);
            pdfMixPane.appendChild(pdfCard);
        }
        if (autoMixCard) {
            pdfMixPane.appendChild(autoMixCard);
        }

        // 5. Build Split-Screen Single MCQ Studio (Left: Clean Guided Editor, Right: Sticky Live Student Preview + Firewall)
        const splitWrap = document.createElement('div');
        splitWrap.id = 'st25SplitSingleWrap';
        splitWrap.className = 'st25-split-grid';

        const leftCol = document.createElement('div');
        leftCol.className = 'st25-card';
        leftCol.appendChild(mcqForm);
        if (uploadBtnRow) leftCol.appendChild(uploadBtnRow);

        const rightCol = document.createElement('div');
        rightCol.className = 'st25-preview-sticky';
        rightCol.innerHTML = `
            <div class="st25-card" id="st25SinglePreviewMount"></div>
            <div class="st25-card" id="st25SingleAuditMount"></div>
        `;

        splitWrap.appendChild(leftCol);
        splitWrap.appendChild(rightCol);
        singlePane.appendChild(splitWrap);

        // Hide the now-empty old draft wrapper card
        draftCard.style.display = 'none';

        // 6. Collapse Cluttered Media / Table / Formula Toolbars into 1-Click Drawer Toggles inside Left Column
        const toolbarBox = mcqForm.querySelector('div[style*="background:#101626"]');
        const qImgBox = document.getElementById('admQTextImageFile')?.closest('div[style*="border-left:4px solid #38bdf8"]');
        const tblBox = document.getElementById('admEnableMatchTable')?.closest('div[style*="border-left:4px solid #a855f7"]');
        const expImgBox = document.getElementById('admExpImageFile')?.closest('div[style*="border-left:4px solid #10b981"]');

        const toggleTargets = [
            { el: toolbarBox, id: 'st25DrwToolbar', label: '∑ Formulas & Styles' },
            { el: qImgBox, id: 'st25DrwQImg', label: '📸 Q-Image' },
            { el: tblBox, id: 'st25DrwTbl', label: '📊 Match Table' },
            { el: expImgBox, id: 'st25DrwExpImg', label: '🖼️ Solution Image' }
        ].filter(t => t.el);

        if (toggleTargets.length) {
            toggleTargets.forEach(t => {
                t.el.dataset.st25Drawer = t.id;
                t.el.style.display = 'none';
            });
            const drawerBar = document.createElement('div');
            drawerBar.className = 'st25-drawer-toggle-bar';
            drawerBar.innerHTML = `<span style="font-size:10.5px; font-weight:900; color:#64748b; align-self:center; margin-right:4px;">TOOLS:</span>` +
                toggleTargets.map(t => `<button type="button" class="st25-drawer-btn" data-drw="${t.id}" onclick="window.McqsAdminStudio2050._toggleSingleDrawer('${t.id}', this)">${t.label}</button>`).join('') +
                `<button type="button" class="st25-drawer-btn" style="margin-left:auto; color:#34d399; border-color:rgba(16,185,129,0.4);" onclick="window.McqsAdminStudio2050.autoCleanSingleForm()">🧹 Clean Text</button>`;
            mcqForm.insertBefore(drawerBar, mcqForm.firstChild);
        }

        // Bind live real-time listeners so Right Student Preview + Firewall update on EVERY keystroke
        if (!mcqForm.dataset.st25LiveBound) {
            mcqForm.dataset.st25LiveBound = '1';
            const refresh = () => setTimeout(_updateSingleSplitPreview, 15);
            mcqForm.addEventListener('input', refresh);
            mcqForm.addEventListener('change', refresh);
        }

        // Restore active submode cleanly
        _applyUploadSubMode(_st.uploadSubMode);
        _updateSingleSplitPreview();
    }

    async function verifySingleWithAi(btnEl) {
        const snap = _getSingleFormSnapshot();
        if (!snap.question.trim()) return showNotification('⚠️ Enter a Question first.');
        const orig = btnEl ? btnEl.innerHTML : '';
        if (btnEl) { btnEl.disabled = true; btnEl.innerHTML = '🧠 Independently Solving & Auditing...'; }
        try {
            const res = await runAiFactAndMisconceptionAudit(snap);
            _st.lastSingleAiAudit = res;
            _st.singleVerifiedHash = `${snap.question}|${snap.options.A}|${snap.options.B}|${snap.correctAnswers.join(',')}|${snap.numericalAnswer}`;
            _updateSingleSplitPreview();
            showNotification(res.isAccurate ? '✅ Verified 100% Accurate against NCERT!' : '⚠️ AI Auditor found an issue — check the right panel!');
        } catch (err) {
            showNotification('❌ AI Auditor: ' + err.message);
        } finally {
            if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = orig; }
        }
    }

    function applySingleAiFix() {
        const a = _st.lastSingleAiAudit;
        if (!a) return;
        const fmt = document.getElementById('admQuestionFormat')?.value || 'mcq';
        if (fmt === 'numerical' && a.verifiedAnswerStr) {
            const inp = document.getElementById('admNumericalAns');
            if (inp) inp.value = a.verifiedAnswerStr;
        } else if (a.verifiedAnswers && a.verifiedAnswers.length > 0) {
            document.querySelectorAll('.admCorrectCb').forEach(cb => {
                cb.checked = a.verifiedAnswers.includes(cb.value);
            });
        }
        if (a.difficulty && document.getElementById('admDifficulty')) document.getElementById('admDifficulty').value = a.difficulty;
        if (a.ncertRef && document.getElementById('admNcertRef')) document.getElementById('admNcertRef').value = a.ncertRef;
        if (a.verifiedExplanation && document.getElementById('admExplanation')) document.getElementById('admExplanation').value = a.verifiedExplanation;

        _st.lastSingleAiAudit = { ...a, isAccurate: true, keyMismatch: false, hasMisconception: false, misconceptions: 'Applied verified fix cleanly!' };
        const snap = _getSingleFormSnapshot();
        _st.singleVerifiedHash = `${snap.question}|${snap.options.A}|${snap.options.B}|${snap.correctAnswers.join(',')}|${snap.numericalAnswer}`;
        _updateSingleSplitPreview();
        showNotification('✨ Applied Verified Answer, NCERT Ref & Explanation!');
    }

    function autoCleanSingleForm() {
        const cleanStr = (s) => String(s || '')
            .replace(/[ \t]*\bPDF(?:\s*\+\s*\d+)?\b/gi, '')
            .replace(/^\s*(?:Q\.?\s*\d+|\d{1,3}[\.\)])\s+/i, '')
            .replace(/\s{2,}/g, ' ')
            .trim();
        const qEl = document.getElementById('admQuestion');
        if (qEl) qEl.value = qEl.value.replace(/[ \t]*\bPDF(?:\s*\+\s*\d+)?\b/gi, '').replace(/^\s*(?:Q\.?\s*\d+|\d{1,3}[\.\)])\s+/i, '').trim();
        ['admOptA', 'admOptB', 'admOptC', 'admOptD'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = cleanStr(el.value);
        });
        const expEl = document.getElementById('admExplanation');
        if (expEl) expEl.value = expEl.value.replace(/[ \t]*\bPDF(?:\s*\+\s*\d+)?\b/gi, '').trim();
        _updateSingleSplitPreview();
        showNotification('🧹 Cleaned stray numbering & copy-paste artifacts!');
    }

    // =========================================================================
    // 4. 🧠 BATCH AI FACT & MISCONCEPTION AUDITOR FOR BULK STAGING
    // =========================================================================
    async function runBatchAiFactAuditor() {
        if (_st.bulkAiAuditing) {
            _st.bulkAiStop = true;
            return;
        }
        const list = adminBulkStagedQuestions || [];
        if (!list.length) return showNotification('⚠️ Paste or import questions into Bulk Staging first.');

        const btn = document.getElementById('st25BatchAiVerifyBtn');
        _st.bulkAiAuditing = true;
        _st.bulkAiStop = false;
        let checked = 0, flagged = 0;

        try {
            const pathStr = Array.isArray(adminSelectedPath) ? adminSelectedPath.join(' > ') : '';
            for (let i = 0; i < list.length; i++) {
                if (_st.bulkAiStop) break;
                const item = list[i];
                if (!item.question.trim()) continue;
                if (btn) btn.innerHTML = `⏹ Stop Audit (${i + 1}/${list.length})`;

                try {
                    const audit = await runAiFactAndMisconceptionAudit({
                        path: pathStr,
                        questionType: item.questionType || 'mcq',
                        question: item.question,
                        options: item.options,
                        correctAnswers: item.correctAnswers,
                        numericalAnswer: item.numericalAnswer,
                        explanation: item.explanation
                    });
                    _st.bulkVerdicts[item.id] = audit;
                    checked++;
                    if (!audit.isAccurate) flagged++;
                    _renderBulkVerdictBadgeOnCard(i, item, audit);
                } catch (e) {
                    showNotification(`⚠️ Batch Audit paused at Q#${i + 1}: ${e.message}`);
                    break;
                }
            }
            showNotification(flagged > 0
                ? `🧠 Audited ${checked} MCQs: 🚨 ${flagged} need review (click ✨ Auto-Fix on red banners)!`
                : `✅ All ${checked} Staged MCQs Verified 100% Accurate!`);
        } finally {
            _st.bulkAiAuditing = false;
            _st.bulkAiStop = false;
            if (btn) btn.innerHTML = '🧠 AI Fact-Check All Staged';
        }
    }

    function _renderBulkVerdictBadgeOnCard(idx, item, audit) {
        const card = document.getElementById(`bulkStagedCard_${idx}`);
        if (!card || !audit) return;
        card.querySelector('.st25-bulk-verdict-banner')?.remove();
        const bg = audit.isAccurate ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.16)';
        const bd = audit.isAccurate ? '#10b981' : '#ef4444';
        const banner = document.createElement('div');
        banner.className = 'st25-bulk-verdict-banner';
        banner.style.cssText = `background:${bg}; border:1px solid ${bd}; border-radius:9px; padding:8px 11px; margin-bottom:9px; font-size:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;`;
        banner.innerHTML = `
            <div style="flex:1; min-width:200px;">
                <b style="color:${audit.isAccurate ? '#34d399' : '#fca5a5'};">${audit.isAccurate ? '✅ AI Verified 100% Accurate' : (audit.keyMismatch ? `🚨 Key Mismatch! Verified: (${_esc(audit.verifiedAnswerStr)})` : '⚠️ Misconception / Clarity Fix Suggested')}</b>
                ${!audit.isAccurate ? `<div style="color:#f1f5f9; margin-top:2px;">${_esc(audit.misconceptions)}</div>` : ''}
            </div>
            ${!audit.isAccurate ? `<button type="button" class="st25-btn st25-btn-gold" style="padding:5px 10px; font-size:11px;" onclick="window.McqsAdminStudio2050.applyBulkCardAiFix(${idx})">✨ Auto-Fix Q#${idx + 1}</button>` : ''}
        `;
        card.insertBefore(banner, card.children[1] || card.firstChild);
    }

    function applyBulkCardAiFix(idx) {
        const item = adminBulkStagedQuestions[idx];
        if (!item) return;
        const a = _st.bulkVerdicts[item.id];
        if (!a) return;
        if (item.questionType === 'numerical' && a.verifiedAnswerStr) item.numericalAnswer = a.verifiedAnswerStr;
        else if (a.verifiedAnswers && a.verifiedAnswers.length > 0) item.correctAnswers = [...a.verifiedAnswers];
        if (a.verifiedExplanation) item.explanation = a.verifiedExplanation;
        if (a.difficulty) item.level = a.difficulty;
        if (a.ncertRef) item.ncertRef = a.ncertRef;
        _st.bulkVerdicts[item.id] = { ...a, isAccurate: true, keyMismatch: false, hasMisconception: false };
        if (typeof renderAdminBulkStagingQueue === 'function') renderAdminBulkStagingQueue();
        setTimeout(() => _renderBulkVerdictBadgeOnCard(idx, item, _st.bulkVerdicts[item.id]), 50);
        showNotification(`✨ Auto-fixed Q#${idx + 1}!`);
    }

    // =========================================================================
    // 5. 🚀 NEXT-GEN FULL-SCREEN SPLIT-SCREEN MCQ EDITOR (REPLACES #editModal)
    // =========================================================================
    function _ensureSplitEditModal() {
        let ov = document.getElementById('st25EditModalOverlay');
        if (ov) return ov;
        ov = document.createElement('div');
        ov.id = 'st25EditModalOverlay';
        ov.addEventListener('click', closeSplitEditModal);
        ov.innerHTML = `<div class="st25-edit-shell" onclick="event.stopPropagation()" id="st25EditShellInner"></div>`;
        document.body.appendChild(ov);
        return ov;
    }

    function _getSplitEditSnapshot() {
        const qFormat = document.getElementById('st25EdFormat')?.value || 'mcq';
        return {
            path: document.getElementById('st25EdPath')?.value?.trim() || '',
            questionType: qFormat,
            question: document.getElementById('st25EdQuestion')?.value || '',
            options: {
                A: document.getElementById('st25EdOptA')?.value || '',
                B: document.getElementById('st25EdOptB')?.value || '',
                C: document.getElementById('st25EdOptC')?.value || '',
                D: document.getElementById('st25EdOptD')?.value || ''
            },
            correctAnswers: Array.from(document.querySelectorAll('.st25EdCorrCb:checked')).map(c => c.value),
            numericalAnswer: document.getElementById('st25EdNumAns')?.value || '',
            numericalTolerance: Number(document.getElementById('st25EdNumTol')?.value || 0),
            explanation: document.getElementById('st25EdExp')?.value || '',
            level: document.getElementById('st25EdDiff')?.value || 'Mixed',
            ...(window.McqsAdminArchetypes ? window.McqsAdminArchetypes.getEditExtras() : {}),
            pyqTag: document.getElementById('st25EdPyq')?.value?.trim() || '',
            ncertRef: document.getElementById('st25EdNcert')?.value?.trim() || '',
            hasMedia: Boolean(loadedItemsCache[_st.editDocId]?.imageUrl || loadedItemsCache[_st.editDocId]?.diagramUrl)
        };
    }

    function _refreshSplitEditRightPane() {
        const prev = document.getElementById('st25EdPreviewMount');
        const aud = document.getElementById('st25EdAuditMount');
        if (!prev || !aud) return;
        const snap = _getSplitEditSnapshot();
        prev.innerHTML = _renderExactStudentPreviewHtml(snap);
        _renderMath(prev);
        const det = runDeterministicAudit(snap);
        aud.innerHTML = _renderAuditVerdictHtml(
            det,
            _st.editLastAiAudit,
            'window.McqsAdminStudio2050.applyEditAiFix()',
            'window.McqsAdminStudio2050.verifyEditWithAi(this)'
        );
    }

    function openSplitEditModal(docId) {
        _injectCss();
        const d = (typeof loadedItemsCache === 'object' && loadedItemsCache[docId]) ? loadedItemsCache[docId] : null;
        if (!d) return showNotification('⚠️ Question data not loaded.');

        _st.editDocId = docId;
        _st.editLastAiAudit = null;
        _st.editQueueIds = Object.keys(loadedItemsCache || {}).filter(id => {
            const x = loadedItemsCache[id];
            return x && x.type !== 'material' && x.type !== 'pdf' && !x.fileUrl;
        });
        _st.editQueueIdx = _st.editQueueIds.indexOf(docId);

        const ov = _ensureSplitEditModal();
        const shell = document.getElementById('st25EditShellInner');
        const isNum = d.questionType === 'numerical';
        const corr = Array.isArray(d.correctAnswers) ? d.correctAnswers : (d.correctAnswer ? [d.correctAnswer] : []);
        const brToNl = (s) => String(s || '').replace(/<br\s*\/?>/gi, '\n');

        const posLabel = _st.editQueueIdx >= 0 ? `Item ${_st.editQueueIdx + 1} of ${_st.editQueueIds.length}` : 'Single MCQ';
        const hasPrev = _st.editQueueIdx > 0;
        const hasNext = _st.editQueueIdx >= 0 && _st.editQueueIdx < _st.editQueueIds.length - 1;

        shell.innerHTML = `
            <div class="st25-edit-header">
                <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                    <span style="background:rgba(253,184,19,0.18); color:#fdb813; border:1px solid rgba(253,184,19,0.45); padding:3px 10px; border-radius:999px; font-size:11px; font-weight:900;">✏️ PRECISION SPLIT-SCREEN EDITOR</span>
                    <span style="font-size:12px; color:#94a3b8; font-weight:700;">${posLabel}</span>
                </div>
                <div style="display:flex; gap:7px; align-items:center;">
                    <button type="button" class="st25-btn" ${!hasPrev ? 'disabled' : ''} onclick="window.McqsAdminStudio2050.stepEditModal(-1)">❮ Prev</button>
                    <button type="button" class="st25-btn" ${!hasNext ? 'disabled' : ''} onclick="window.McqsAdminStudio2050.stepEditModal(1)">Next ❯</button>
                    <button type="button" class="st25-btn" onclick="window.McqsAdminStudio2050.closeSplitEditModal()" style="color:#f87171;">✕ Close</button>
                </div>
            </div>

            <div class="st25-edit-body">
                <!-- LEFT: CLEAN GUIDED EDITOR -->
                <div style="display:flex; flex-direction:column; gap:10px;" id="st25EditFormCol">
                    <div style="display:grid; grid-template-columns:1.6fr 0.9fr; gap:8px;">
                        <div>
                            <label class="admin-label" style="margin-bottom:4px;">Folder Path (Edit to Move Question)</label>
                            <input type="text" id="st25EdPath" class="input-field" value="${_esc(d.path || '')}" style="margin:0; padding:8px 10px; font-size:12.5px;">
                        </div>
                        <div>
                            <label class="admin-label" style="margin-bottom:4px;">Format</label>
                            <select id="st25EdFormat" class="input-field" onchange="document.getElementById('st25EdMcqWrap').style.display=this.value==='numerical'?'none':'block'; document.getElementById('st25EdNumWrap').style.display=this.value==='numerical'?'block':'none'; window.McqsAdminStudio2050._refreshEditPreview();" style="margin:0; padding:8px 10px; font-size:12.5px;">
                                <option value="mcq" ${!isNum ? 'selected' : ''}>🔘 MCQ (A/B/C/D)</option>
                                <option value="numerical" ${isNum ? 'selected' : ''}>🔢 Numerical</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                            <label class="admin-label" style="margin:0;">Question Text (Supports $LaTeX$, Tables &amp; HTML)</label>
                            <div style="display:flex; gap:5px;">
                                <button type="button" class="st25-btn" style="padding:3px 8px; font-size:10.5px;" onclick="window.McqsAdminStudio2050._edInsert('$\\\\rightarrow$')">→</button>
                                <button type="button" class="st25-btn" style="padding:3px 8px; font-size:10.5px;" onclick="window.McqsAdminStudio2050._edInsert('$\\\\frac{a}{b}$')">a/b</button>
                                <button type="button" class="st25-btn" style="padding:3px 8px; font-size:10.5px;" onclick="window.McqsAdminStudio2050._edInsert('$\\\\sqrt{x}$')">√x</button>
                                <button type="button" class="st25-btn" style="padding:3px 8px; font-size:10.5px;" onclick="window.McqsAdminStudio2050._edWrap('i')"><i>I</i></button>
                                <button type="button" class="st25-btn" style="padding:3px 8px; font-size:10.5px;" onclick="window.McqsAdminStudio2050._edWrap('b')"><b>B</b></button>
                            </div>
                        </div>
                        <textarea id="st25EdQuestion" class="input-field" style="min-height:92px; margin:0; font-size:13.5px; line-height:1.55;">${_esc(brToNl(d.question || ''))}</textarea>
                    </div>

                    <div id="st25EdMcqWrap" style="display:${isNum ? 'none' : 'block'};">
                        <label class="admin-label" style="margin-bottom:5px;">Options &amp; Correct Answer (Tick Green Checkbox)</label>
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                            ${['A', 'B', 'C', 'D'].map(k => `
                                <div style="display:flex; align-items:center; gap:6px; background:#090e1a; border:1.5px solid ${corr.includes(k) ? '#10b981' : '#263147'}; border-radius:9px; padding:4px 8px;">
                                    <label style="display:flex; align-items:center; gap:4px; font-weight:900; color:${corr.includes(k) ? '#10b981' : '#94a3b8'}; cursor:pointer;">
                                        <input type="checkbox" class="st25EdCorrCb" value="${k}" ${corr.includes(k) ? 'checked' : ''} style="accent-color:#10b981; width:16px; height:16px;"> ${k}
                                    </label>
                                    <input type="text" id="st25EdOpt${k}" class="input-field" value="${_esc(d.options?.[k] || '')}" placeholder="Option ${k}" style="margin:0; border:none; background:transparent; padding:6px 4px; font-size:13px;">
                                </div>
                            `).join('')}
                        </div>
                    </div>

                    <div id="st25EdNumWrap" style="display:${isNum ? 'block' : 'none'};">
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                            <div><label class="admin-label" style="margin-bottom:4px;">Numerical Answer</label><input type="text" id="st25EdNumAns" class="input-field" value="${_esc(d.numericalAnswer ?? '')}" style="margin:0;"></div>
                            <div><label class="admin-label" style="margin-bottom:4px;">Tolerance (±)</label><input type="number" step="0.01" id="st25EdNumTol" class="input-field" value="${_esc(d.numericalTolerance ?? 0)}" style="margin:0;"></div>
                        </div>
                    </div>

                    <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px;">
                        <div>
                            <label class="admin-label" style="margin-bottom:4px;">Difficulty</label>
                            <select id="st25EdDiff" class="input-field" style="margin:0; padding:7px 9px; font-size:12.5px;">
                                ${['Easy', 'Medium', 'Hard', 'Mixed'].map(lvl => `<option value="${lvl}" ${(d.level || 'Mixed') === lvl ? 'selected' : ''}>${lvl}</option>`).join('')}
                            </select>
                        </div>
                        <div>
                            <label class="admin-label" style="margin-bottom:4px;">🏆 PYQ Tag</label>
                            <input type="text" id="st25EdPyq" class="input-field" value="${_esc(d.pyqTag || '')}" placeholder="e.g. NEET 2024" style="margin:0; padding:7px 9px; font-size:12.5px;">
                        </div>
                        <div>
                            <label class="admin-label" style="margin-bottom:4px;">📖 NCERT Ref</label>
                            <input type="text" id="st25EdNcert" class="input-field" value="${_esc(d.ncertRef || '')}" placeholder="e.g. Class 11 • Pg 42" style="margin:0; padding:7px 9px; font-size:12.5px;">
                        </div>
                    </div>

                    <label style="display:flex; align-items:center; gap:8px; background:rgba(245,158,11,0.1); border:1px solid rgba(245,158,11,0.38); border-radius:9px; padding:8px 11px; font-size:12px; color:#fde68a; font-weight:800; cursor:pointer;">
                        <input type="checkbox" id="st25EdOutOfSyl" ${d.outOfSyllabus ? 'checked' : ''} style="accent-color:#f59e0b; width:16px; height:16px;">
                        <span>⚠️ Mark as Out of Current NTA Syllabus (Historical PYQ — students can filter it out)</span>
                    </label>
                    <div>
                        <label class="admin-label" style="margin-bottom:4px;">Explanation (NCERT-Aligned, $LaTeX$ Supported)</label>
                        <textarea id="st25EdExp" class="input-field" style="min-height:84px; margin:0; font-size:13px; line-height:1.55;">${_esc(brToNl(d.explanation || ''))}</textarea>
                    </div>
                </div>

                <!-- RIGHT: LIVE STUDENT PREVIEW + ZERO-MISCONCEPTION AUDITOR -->
                <div style="display:flex; flex-direction:column; gap:12px;">
                    <div class="st25-card" id="st25EdPreviewMount" style="margin:0;"></div>
                    <div class="st25-card" id="st25EdAuditMount" style="margin:0;"></div>
                </div>
            </div>

            <div class="st25-edit-footer">
                <span style="font-size:11.5px; color:#64748b;">Doc ID: <code>${_esc(docId)}</code></span>
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                    <button type="button" class="st25-btn" onclick="window.McqsAdminStudio2050.closeSplitEditModal()">Cancel</button>
                    <button type="button" id="st25EdSaveBtn" class="st25-btn st25-btn-green" style="padding:9px 18px;" onclick="window.McqsAdminStudio2050.saveSplitEditModal(false)">💾 Save Changes</button>
                    ${hasNext ? `<button type="button" id="st25EdSaveNextBtn" class="st25-btn st25-btn-gold" style="padding:9px 18px;" onclick="window.McqsAdminStudio2050.saveSplitEditModal(true)">💾 Save &amp; Next MCQ ❯</button>` : ''}
                </div>
            </div>
        `;

        const formCol = document.getElementById('st25EditFormCol');
        if (formCol) {
            formCol.addEventListener('input', _refreshSplitEditRightPane);
            formCol.addEventListener('change', () => {
                // Highlight selected option borders live
                formCol.querySelectorAll('.st25EdCorrCb').forEach(cb => {
                    const box = cb.closest('div[style*="border-radius:9px"]');
                    if (box) box.style.borderColor = cb.checked ? '#10b981' : '#263147';
                });
                _refreshSplitEditRightPane();
            });
        }

        ov.classList.add('open');
        if (window.McqsAdminArchetypes && typeof window.McqsAdminArchetypes.enhanceSplitEditModal === 'function') {
            window.McqsAdminArchetypes.enhanceSplitEditModal(docId);
        }
        _refreshSplitEditRightPane();
    }

    function closeSplitEditModal() {
        const ov = document.getElementById('st25EditModalOverlay');
        if (ov) ov.classList.remove('open');
    }

    async function saveSplitEditModal(goNextAfter = false) {
        const docId = _st.editDocId;
        if (!docId) return;
        const snap = _getSplitEditSnapshot();
        const det = runDeterministicAudit(snap);
        if (det.critical.length > 0) {
            if (!confirm(`🚨 Accuracy Firewall detected critical issue(s):\n• ${det.critical.join('\n• ')}\n\nSave anyway?`)) return;
        }

        const btn = document.getElementById(goNextAfter ? 'st25EdSaveNextBtn' : 'st25EdSaveBtn');
        const orig = btn ? btn.innerHTML : '';
        if (btn) { btn.disabled = true; btn.innerHTML = '💾 Saving...'; }

        try {
            let qHtml = typeof formatMultilineTextToHtml === 'function' ? formatMultilineTextToHtml(snap.question.trim()) : snap.question.trim();
            const expHtml = typeof formatMultilineTextToHtml === 'function' ? formatMultilineTextToHtml(snap.explanation.trim()) : snap.explanation.trim();
            let composedOpts = {
                A: snap.options.A.trim(),
                B: snap.options.B.trim(),
                C: snap.options.C.trim(),
                D: snap.options.D.trim()
            };
            if (window.McqsAdminArchetypes && typeof window.McqsAdminArchetypes.composeFinalEditFieldsForSave === 'function') {
                const fin = await window.McqsAdminArchetypes.composeFinalEditFieldsForSave();
                if (fin.passHtml) qHtml = fin.passHtml + qHtml;
                if (fin.tblHtml) qHtml = qHtml + fin.tblHtml;
                if (snap.questionType !== 'numerical') composedOpts = fin.composedOpts;
            }
            const patch = {
                path: snap.path || loadedItemsCache[docId]?.path || '',
                questionType: snap.questionType,
                question: qHtml,
                rawQuestionText: _stripHtml(snap.question),
                explanation: expHtml,
                level: snap.level,
                pyqTag: snap.pyqTag,
                ncertRef: snap.ncertRef,
                outOfSyllabus: Boolean(document.getElementById('st25EdOutOfSyl')?.checked)
            };
            if (snap.questionType === 'numerical') {
                patch.numericalAnswer = snap.numericalAnswer.trim();
                patch.numericalTolerance = snap.numericalTolerance;
                patch.options = {};
                patch.correctAnswers = [];
            } else {
                patch.options = composedOpts;
                patch.correctAnswers = snap.correctAnswers;
            }

            const prevDoc = (typeof loadedItemsCache === 'object' && loadedItemsCache[docId]) ? { ...loadedItemsCache[docId] } : null;
            await db.collection('content').doc(docId).update(patch);
            if (window.McqsAdminMasterSync && typeof window.McqsAdminMasterSync.propagateEditToLinkedCopies === 'function') {
                await window.McqsAdminMasterSync.propagateEditToLinkedCopies(docId, patch, prevDoc);
            }
            if (typeof loadedItemsCache === 'object' && loadedItemsCache[docId]) {
                loadedItemsCache[docId] = { ...loadedItemsCache[docId], ...patch };
            }
            if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
            showNotification('✅ MCQ updated cleanly!');

            if (goNextAfter && _st.editQueueIdx >= 0 && _st.editQueueIdx < _st.editQueueIds.length - 1) {
                openSplitEditModal(_st.editQueueIds[_st.editQueueIdx + 1]);
            } else {
                closeSplitEditModal();
                if (adminCurrentTab === 'manage' && window.McqsAdminOSPro) window.McqsAdminOSPro._ptRefetch();
            }
        } catch (err) {
            showNotification('❌ Save Error: ' + err.message);
            if (btn) { btn.disabled = false; btn.innerHTML = orig; }
        }
    }

    async function verifyEditWithAi(btnEl) {
        const snap = _getSplitEditSnapshot();
        const orig = btnEl ? btnEl.innerHTML : '';
        if (btnEl) { btnEl.disabled = true; btnEl.innerHTML = '🧠 Auditing Facts & NCERT...'; }
        try {
            _st.editLastAiAudit = await runAiFactAndMisconceptionAudit(snap);
            _refreshSplitEditRightPane();
            showNotification(_st.editLastAiAudit.isAccurate ? '✅ AI Verified 100% Accurate!' : '⚠️ AI Auditor flagged a fix — review on right!');
        } catch (err) {
            showNotification('❌ AI Auditor: ' + err.message);
        } finally {
            if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = orig; }
        }
    }

    function applyEditAiFix() {
        const a = _st.editLastAiAudit;
        if (!a) return;
        const fmt = document.getElementById('st25EdFormat')?.value || 'mcq';
        if (fmt === 'numerical' && a.verifiedAnswerStr) {
            const inp = document.getElementById('st25EdNumAns');
            if (inp) inp.value = a.verifiedAnswerStr;
        } else if (a.verifiedAnswers && a.verifiedAnswers.length > 0) {
            document.querySelectorAll('.st25EdCorrCb').forEach(cb => {
                cb.checked = a.verifiedAnswers.includes(cb.value);
                const box = cb.closest('div[style*="border-radius:9px"]');
                if (box) box.style.borderColor = cb.checked ? '#10b981' : '#263147';
            });
        }
        if (a.difficulty && document.getElementById('st25EdDiff')) document.getElementById('st25EdDiff').value = a.difficulty;
        if (a.ncertRef && document.getElementById('st25EdNcert')) document.getElementById('st25EdNcert').value = a.ncertRef;
        if (a.verifiedExplanation && document.getElementById('st25EdExp')) document.getElementById('st25EdExp').value = a.verifiedExplanation;

        _st.editLastAiAudit = { ...a, isAccurate: true, keyMismatch: false, hasMisconception: false, misconceptions: 'Applied verified fix cleanly!' };
        _refreshSplitEditRightPane();
        showNotification('✨ Applied verified fix to editor!');
    }

    // =========================================================================
    // 6. SAFE GLOBAL WRAPPERS & LIFECYCLE HOOKS
    // =========================================================================
    function _installStudioWrappers() {
        // Upgrade openEditModal globally to our Full-Screen Split-Screen Precision Editor
        if (typeof window.openEditModal === 'function' && !window.openEditModal.__st25Upgraded) {
            const upgraded = function(docId) { openSplitEditModal(docId); };
            upgraded.__st25Upgraded = true;
            window.openEditModal = upgraded;
        }

        // Strict Contradiction & Zero-Misconception Gate right before Single MCQ Upload
        if (typeof window.processAdminUpload === 'function' && !window.processAdminUpload.__st25Guarded) {
            const orig = window.processAdminUpload;
            const guarded = async function(...args) {
                const type = document.getElementById('admResourceType')?.value || 'mcq';
                if (type === 'mcq' && _st.uploadSubMode === 'single') {
                    const snap = _getSingleFormSnapshot();
                    const det = runDeterministicAudit(snap);
                    if (det.critical.length > 0) {
                        if (!confirm(`🚨 ZERO-MISCONCEPTION FIREWALL BLOCK:\n• ${det.critical.join('\n• ')}\n\nFix these first, or click OK only if you want to override.`)) {
                            return;
                        }
                    }
                    if (_st.strictGuard && (!_st.lastSingleAiAudit || !_st.lastSingleAiAudit.isAccurate)) {
                        if (!confirm('🛡️ Strict Zero-Misconception Guard is ON: You haven\'t run "🧠 AI Fact & Misconception Cross-Check" on this question yet.\n\nClick Cancel to verify first, or OK to upload anyway.')) {
                            return;
                        }
                    }
                }
                const res = await orig.apply(this, args);
                _st.lastSingleAiAudit = null;
                _st.singleVerifiedHash = '';
                setTimeout(_updateSingleSplitPreview, 80);
                return res;
            };
            guarded.__st25Guarded = true;
            window.processAdminUpload = guarded;
        }

        // Auto-switch into Bulk Mode if user parses multiple questions
        if (typeof window.renderAdminBulkStagingQueue === 'function' && !window.renderAdminBulkStagingQueue.__st25Wrapped) {
            const origBulk = window.renderAdminBulkStagingQueue;
            const wrapped = function(...args) {
                const res = origBulk.apply(this, args);
                if (Array.isArray(adminBulkStagedQuestions) && adminBulkStagedQuestions.length > 0 && _st.uploadSubMode !== 'bulk') {
                    _applyUploadSubMode('bulk');
                }
                return res;
            };
            wrapped.__st25Wrapped = true;
            window.renderAdminBulkStagingQueue = wrapped;
        }
    }

    function mountForTab(activeTab) {
        _injectCss();
        _installStudioWrappers();
        if (activeTab === 'upload') {
            setTimeout(_upgradeUploadStudioDom, 90);
        }
    }

    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const ov = document.getElementById('st25EditModalOverlay');
            if (ov && ov.classList.contains('open')) closeSplitEditModal();
        }
    });

    window.McqsAdminStudio2050 = {
        __version: '2050.5.0',
        mountForTab,
        setUploadMode: _applyUploadSubMode,
        toggleStrictGuard: (on) => {
            _st.strictGuard = Boolean(on);
            try { localStorage.setItem('mcqsprep_studio_strict_v1', _st.strictGuard ? '1' : '0'); } catch (e) {}
            showNotification(_st.strictGuard ? '🛡️ Strict Zero-Misconception Guard ENABLED!' : 'Strict Guard disabled.');
        },
        verifySingleWithAi,
        applySingleAiFix,
        autoCleanSingleForm,
        runBatchAiFactAuditor,
        applyBulkCardAiFix,
        openSplitEditModal,
        closeSplitEditModal,
        saveSplitEditModal,
        verifyEditWithAi,
        applyEditAiFix,
        stepEditModal: (delta) => {
            const next = _st.editQueueIdx + delta;
            if (next >= 0 && next < _st.editQueueIds.length) openSplitEditModal(_st.editQueueIds[next]);
        },
        _refreshEditPreview: _refreshSplitEditRightPane,
        _toggleSingleDrawer: (drwId, btnEl) => {
            const el = document.querySelector(`[data-st25-drawer="${drwId}"]`);
            if (!el) return;
            const opening = el.style.display === 'none';
            el.style.display = opening ? 'block' : 'none';
            if (btnEl) btnEl.classList.toggle('open', opening);
        },
        _edInsert: (snip) => {
            const q = document.getElementById('st25EdQuestion');
            if (!q) return;
            const s = q.selectionStart ?? q.value.length;
            const e = q.selectionEnd ?? q.value.length;
            q.value = q.value.slice(0, s) + snip + q.value.slice(e);
            q.focus();
            _refreshSplitEditRightPane();
        },
        _edWrap: (tag) => {
            const q = document.getElementById('st25EdQuestion');
            if (!q) return;
            const s = q.selectionStart ?? q.value.length;
            const e = q.selectionEnd ?? q.value.length;
            q.value = q.value.slice(0, s) + `<${tag}>${q.value.slice(s, e)}</${tag}>` + q.value.slice(e);
            q.focus();
            _refreshSplitEditRightPane();
        }
    };
})();