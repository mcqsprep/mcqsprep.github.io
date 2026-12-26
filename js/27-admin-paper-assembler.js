// ==========================================
// 27. MCQsPrep VISUAL PAPER BLUEPRINT ASSEMBLER — MILESTONE A5
//     Part-Syllabus & Exact-Quota Builder, Question-by-Question Preview,
//     1-Click Same-Chapter Swap, Direct Live AITS / Official Mock Publish & Printable PDF Export
//     (Lazy-loaded strictly inside Admin — 0 KB for Students)
// ==========================================
(function initMcqsAdminPaperAssemblerV1() {
    if (window.McqsAdminPaperAssembler && window.McqsAdminPaperAssembler.__version === 'A5.1.0') return;

    const TEMPLATES_KEY = 'mcqsprep_paper_blueprints_v1';
    const MATH_DELIMS = [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\(', right: '\\)', display: false },
        { left: '\\[', right: '\\]', display: true }
    ];

    const _st = {
        step: 'builder',         // 'builder' | 'review'
        examKey: '',
        examPool: [],
        poolLoading: false,
        catalog: [],             // [{ label, fullPath, chapters:[{label, fullPath}] }]
        selectedChapters: new Set(),
        expandedSubjects: new Set(),
        // Per-subject quotas: { [subjFullPath]: { enabled: true, easy: 15, medium: 20, hard: 10 } }
        quotas: {},
        excludeOutOfNta: true,
        pyqOnly: false,
        allowFallbackFill: true,
        // Paper metadata
        paperTitle: '',
        durationMin: 180,
        bufferMin: 20,
        posMark: 4,
        negMark: 1,
        startDtIso: '',
        autoBroadcast: true,
        // Assembled output
        assembled: [],           // [{ ...qObj, __sec, __chapLabel, __chapNorm, __diff }]
        shortageNotes: [],
        reviewSecFilter: 'ALL',
        reviewSearch: ''
    };

    function _esc(s) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(s);
        return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _san(s) {
        if (typeof window.sanitizeHtml === 'function') return window.sanitizeHtml(s);
        return String(s ?? '');
    }

    function _normPath(p) {
        return String(p || '')
            .split(' > ')
            .map(s => s.replace(/^\d+\.\s*/, '').trim().toLowerCase())
            .filter(Boolean)
            .join(' > ');
    }

    function _detectDiff(q) {
        const raw = String(q?.sourceDifficulty || q?.level || '').trim().toLowerCase();
        if (raw === 'easy' || raw === 'medium' || raw === 'hard') return raw;
        const leaf = String(q?.path || '').split(' > ').pop().replace(/^\d+\.\s*/, '').trim().toLowerCase();
        if (leaf === 'easy' || leaf === 'medium' || leaf === 'hard') return leaf;
        return 'mixed';
    }

    function _shuffle(arr) {
        const a = [...arr];
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    function _renderMath(el) {
        if (!el || typeof renderMathInElement !== 'function') return;
        try { renderMathInElement(el, { delimiters: MATH_DELIMS, throwOnError: false }); } catch (e) {}
    }

    function _nextSundayIso() {
        if (typeof _getNextSunday2PmLocalIso === 'function') return _getNextSunday2PmLocalIso();
        const d = new Date();
        const add = (7 - d.getDay()) % 7 || 7;
        d.setDate(d.getDate() + add);
        d.setHours(14, 0, 0, 0);
        const pad = (n) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    function _injectCss() {
        if (document.getElementById('mcqs-admin-paper-asm-css')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-admin-paper-asm-css';
        st.textContent = `
            .pa-card {
                background: linear-gradient(155deg, rgba(20, 26, 42, 0.96), rgba(11, 15, 25, 0.99));
                border: 1px solid rgba(148, 163, 184, 0.17);
                border-radius: 15px;
                padding: 16px 18px;
                margin-bottom: 14px;
                box-shadow: 0 10px 28px rgba(0, 0, 0, 0.42);
                box-sizing: border-box;
            }
            .pa-subj-card {
                background: #0b101d;
                border: 1px solid #24304a;
                border-radius: 12px;
                padding: 12px 14px;
                margin-bottom: 10px;
            }
            .pa-subj-card.is-on { border-color: rgba(253, 184, 19, 0.45); }
            .pa-quota-grid {
                display: grid;
                grid-template-columns: repeat(3, minmax(76px, 96px));
                gap: 7px;
                align-items: center;
            }
            .pa-q-inp {
                width: 100%;
                padding: 5px 7px;
                border-radius: 7px;
                border: 1px solid #334155;
                background: #080c16;
                color: #fff;
                font-size: 12.5px;
                font-weight: 800;
                text-align: center;
                box-sizing: border-box;
                margin: 0;
            }
            .pa-chap-grid {
                display: grid;
                grid-template-columns: repeat(auto-fill, minmax(225px, 1fr));
                gap: 6px;
                margin-top: 10px;
                padding-top: 10px;
                border-top: 1px dashed #24304a;
                max-height: 230px;
                overflow-y: auto;
            }
            .pa-chap-pill {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                padding: 6px 9px;
                border-radius: 8px;
                background: #101729;
                border: 1px solid #232d45;
                font-size: 11.5px;
                color: #cbd5e1;
                cursor: pointer;
                user-select: none;
            }
            .pa-chap-pill.checked {
                background: rgba(56, 189, 248, 0.14);
                border-color: rgba(56, 189, 248, 0.5);
                color: #fff;
            }
            .pa-review-q {
                background: #0b101d;
                border: 1px solid #24304a;
                border-left: 4px solid #38bdf8;
                border-radius: 12px;
                padding: 13px 15px;
                margin-bottom: 10px;
            }
            .pa-review-q.diff-easy { border-left-color: #10b981; }
            .pa-review-q.diff-medium { border-left-color: #f59e0b; }
            .pa-review-q.diff-hard { border-left-color: #ef4444; }
            .pa-publish-grid {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(270px, 1fr));
                gap: 12px;
                margin-top: 12px;
            }
            .pa-pub-box {
                background: #0b101d;
                border: 1px solid #263147;
                border-radius: 12px;
                padding: 13px 14px;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                gap: 9px;
            }
            @media (max-width: 720px) {
                .pa-quota-grid { grid-template-columns: repeat(3, 1fr); }
            }
        `;
        document.head.appendChild(st);
    }

    // =========================================================================
    // 1. LOAD PUBLISHED EXAM POOL & COMPUTE LIVE CHAPTER AVAILABILITY
    // =========================================================================
    function _getEligiblePool() {
        return (_st.examPool || []).filter(q => {
            if (!q || (q.type && q.type !== 'mcq') || q.fileUrl) return false;
            if (q.lifecycleStatus === 'draft' || q.lifecycleStatus === 'verified') return false;
            if (_st.excludeOutOfNta && window.McqsSyllabusRationalizer && window.McqsSyllabusRationalizer.isQuestionOutOfSyllabus(q)) return false;
            if (_st.pyqOnly && !String(q.pyqTag || '').trim() && !/\bpyqs?\b/i.test(String(q.path || ''))) return false;
            return true;
        });
    }

    function _questionMatchesPath(q, folderPath) {
        const qp = _normPath(q.path || '');
        const fp = _normPath(folderPath);
        return qp === fp || qp.startsWith(fp + ' > ');
    }

    function _getCountsForFolder(eligiblePool, folderPath) {
        const seen = new Set();
        const c = { total: 0, easy: 0, medium: 0, hard: 0, mixed: 0 };
        eligiblePool.forEach(q => {
            if (!_questionMatchesPath(q, folderPath)) return;
            const sig = String(q.rawQuestionText || q.question || q.id).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 110);
            if (seen.has(sig)) return;
            seen.add(sig);
            const d = _detectDiff(q);
            c.total++;
            if (c[d] !== undefined) c[d]++;
        });
        return c;
    }

    async function _loadExamPoolAndCatalog(examKey) {
        _st.examKey = examKey;
        _st.poolLoading = true;
        _renderDom();

        _st.catalog = typeof buildCwCatalogForExam === 'function' ? buildCwCatalogForExam(examKey, true) : [];
        _st.selectedChapters = new Set();
        _st.expandedSubjects = new Set();
        _st.quotas = {};

        _st.catalog.forEach(s => {
            const chaps = (Array.isArray(s.chapters) && s.chapters.length) ? s.chapters : [{ label: `All ${s.label}`, fullPath: s.fullPath }];
            chaps.forEach(ch => _st.selectedChapters.add(ch.fullPath));
            _st.quotas[s.fullPath] = { enabled: true, easy: 5, medium: 7, hard: 3 };
        });

        try {
            let pool = typeof window.getFastExamPoolForTools === 'function'
                ? await window.getFastExamPoolForTools(examKey, 2000)
                : [];
            if (!pool.length && typeof db !== 'undefined') {
                const snap = await db.collection('content')
                    .where('path', '>=', examKey)
                    .where('path', '<=', examKey + '\uf8ff')
                    .limit(1000)
                    .get();
                snap.forEach(doc => {
                    const d = doc.data();
                    if (!d.type || d.type === 'mcq') pool.push({ id: doc.id, ...d });
                });
            }
            _st.examPool = pool;
        } catch (e) {
            _st.examPool = [];
        }

        _applySmartDefaultPresetForExam(examKey);
        _st.poolLoading = false;
        if (!_st.startDtIso) _st.startDtIso = _nextSundayIso();
        _renderDom();
    }

    function _applySmartDefaultPresetForExam(examKey) {
        const low = String(examKey || '').toLowerCase();
        if (low.includes('neet')) applyPreset('neet180', false);
        else if (low.includes('jee')) applyPreset('jee75', false);
        else applyPreset('mini45', false);
    }

    function applyPreset(presetId, rerender = true) {
        const cat = _st.catalog;
        if (!cat.length) return;
        const setQuotaSplit = (sPath, total) => {
            const e = Math.round(total * 0.35);
            const h = Math.round(total * 0.25);
            const m = Math.max(0, total - e - h);
            _st.quotas[sPath] = { enabled: true, easy: e, medium: m, hard: h };
        };

        if (presetId === 'neet180') {
            _st.durationMin = 180; _st.posMark = 4; _st.negMark = 1;
            const chemSubs = cat.filter(s => /chem/i.test(s.label));
            const bioSubs = cat.filter(s => /botany|zoology|biology/i.test(s.label));
            cat.forEach(s => {
                if (/physics/i.test(s.label)) setQuotaSplit(s.fullPath, 45);
                else if (/botany|zoology/i.test(s.label)) setQuotaSplit(s.fullPath, Math.round(90 / Math.max(1, bioSubs.length)));
                else if (/biology/i.test(s.label)) setQuotaSplit(s.fullPath, 90);
                else if (/chem/i.test(s.label)) setQuotaSplit(s.fullPath, Math.round(45 / Math.max(1, chemSubs.length)));
                else setQuotaSplit(s.fullPath, 15);
            });
            if (!_st.paperTitle) _st.paperTitle = 'NEET-UG Part/Full Syllabus Live Mock #1';
        } else if (presetId === 'jee75') {
            _st.durationMin = 180; _st.posMark = 4; _st.negMark = 1;
            const chemSubs = cat.filter(s => /chem/i.test(s.label));
            cat.forEach(s => {
                if (/physics/i.test(s.label)) setQuotaSplit(s.fullPath, 25);
                else if (/math/i.test(s.label)) setQuotaSplit(s.fullPath, 25);
                else if (/chem/i.test(s.label)) setQuotaSplit(s.fullPath, Math.round(25 / Math.max(1, chemSubs.length)));
                else setQuotaSplit(s.fullPath, 10);
            });
            if (!_st.paperTitle) _st.paperTitle = 'JEE Main Full/Part Syllabus Mock #1';
        } else if (presetId === 'mini45') {
            _st.durationMin = 60; _st.posMark = 4; _st.negMark = 1;
            const perSubj = Math.max(5, Math.round(45 / Math.max(1, cat.length)));
            cat.forEach(s => setQuotaSplit(s.fullPath, perSubj));
            if (!_st.paperTitle) _st.paperTitle = `${_st.examKey.replace(/^\d+\.\s*/, '')} Part-Syllabus Sprint Test`;
        }
        if (rerender) {
            _renderDom();
            showNotification(`🎯 Applied ${presetId.toUpperCase()} quota blueprint!`);
        }
    }

    // =========================================================================
    // 2. ASSEMBLE PAPER ENGINE (EXACT QUOTA + ZERO DUPLICATES + SHORTAGE REPORT)
    // =========================================================================
    function assemblePaper() {
        const eligible = _getEligiblePool();
        const usedIds = new Set();
        const usedSigs = new Set();
        const assembled = [];
        const shortages = [];

        const stemSig = (q) => String(q.rawQuestionText || q.question || q.id).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 120);

        const claim = (q, subjLabel, chapObj) => {
            const sig = stemSig(q);
            if (usedIds.has(q.id) || usedSigs.has(sig)) return false;
            usedIds.add(q.id);
            usedSigs.add(sig);
            assembled.push({
                ...q,
                __sec: subjLabel,
                __chapLabel: chapObj.label,
                __chapFull: chapObj.fullPath,
                __chapNorm: _normPath(chapObj.fullPath),
                __diff: _detectDiff(q)
            });
            return true;
        };

        _st.catalog.forEach(subj => {
            const qCfg = _st.quotas[subj.fullPath];
            if (!qCfg || !qCfg.enabled) return;
            const wantE = Math.max(0, Number(qCfg.easy) || 0);
            const wantM = Math.max(0, Number(qCfg.medium) || 0);
            const wantH = Math.max(0, Number(qCfg.hard) || 0);
            const wantTotal = wantE + wantM + wantH;
            if (wantTotal === 0) return;

            const allChaps = (Array.isArray(subj.chapters) && subj.chapters.length)
                ? subj.chapters
                : [{ label: `All ${subj.label}`, fullPath: subj.fullPath }];
            const activeChaps = allChaps.filter(ch => _st.selectedChapters.has(ch.fullPath));
            if (!activeChaps.length) {
                shortages.push(`${subj.label}: 0 chapters selected.`);
                return;
            }

            // Build per-chapter difficulty buckets so questions distribute evenly across all selected chapters!
            const chapBuckets = activeChaps.map(ch => {
                const matchQs = eligible.filter(q => _questionMatchesPath(q, ch.fullPath));
                return {
                    ch,
                    easy: _shuffle(matchQs.filter(q => _detectDiff(q) === 'easy')),
                    medium: _shuffle(matchQs.filter(q => _detectDiff(q) === 'medium')),
                    hard: _shuffle(matchQs.filter(q => _detectDiff(q) === 'hard')),
                    any: _shuffle(matchQs)
                };
            });

            const pickRoundRobin = (bucketKey, count) => {
                let picked = 0;
                const order = _shuffle(chapBuckets);
                while (picked < count) {
                    let progress = false;
                    for (const cb of order) {
                        if (picked >= count) break;
                        while (cb[bucketKey].length > 0) {
                            const cand = cb[bucketKey].pop();
                            if (claim(cand, subj.label, cb.ch)) {
                                picked++;
                                progress = true;
                                break;
                            }
                        }
                    }
                    if (!progress) break;
                }
                return picked;
            };

            const gotE = pickRoundRobin('easy', wantE);
            const gotM = pickRoundRobin('medium', wantM);
            const gotH = pickRoundRobin('hard', wantH);
            let gotTotal = gotE + gotM + gotH;

            if (_st.allowFallbackFill && gotTotal < wantTotal) {
                const extra = pickRoundRobin('any', wantTotal - gotTotal);
                gotTotal += extra;
            }

            if (gotTotal < wantTotal) {
                shortages.push(`${subj.label}: Assembled ${gotTotal}/${wantTotal} Qs (bank has fewer published MCQs in selected chapters).`);
            } else if (gotE < wantE || gotM < wantM || gotH < wantH) {
                shortages.push(`${subj.label}: Filled ${wantTotal}/${wantTotal} Qs (auto-filled ${wantTotal - (gotE + gotM + gotH)} from mixed/other difficulty tiers).`);
            }
        });

        if (!assembled.length) {
            return showNotification('⚠️ No matching published MCQs found for the selected chapters & quotas.');
        }

        _st.assembled = assembled;
        _st.shortageNotes = shortages;
        _st.reviewSecFilter = 'ALL';
        _st.reviewSearch = '';
        _st.step = 'review';
        _renderDom();
        showNotification(`🧾 Assembled ${assembled.length} unique questions! Review, 🔄 Swap any weak question, then Publish or Export PDF.`);
    }

    // =========================================================================
    // 3. 🔄 1-CLICK QUESTION SWAP (SAME CHAPTER OR SAME SUBJECT) & REORDER
    // =========================================================================
    function swapQuestion(idx, scope = 'chapter') {
        const cur = _st.assembled[idx];
        if (!cur) return;
        const eligible = _getEligiblePool();
        const usedIds = new Set(_st.assembled.map(x => x.id));
        const usedSigs = new Set(_st.assembled.map(x => String(x.rawQuestionText || x.question || x.id).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 120)));

        const isUnused = (q) => {
            if (usedIds.has(q.id)) return false;
            const sig = String(q.rawQuestionText || q.question || q.id).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 120);
            return !usedSigs.has(sig);
        };

        let candidates = [];
        if (scope === 'chapter') {
            candidates = eligible.filter(q => _questionMatchesPath(q, cur.__chapFull) && isUnused(q));
        } else {
            const subjObj = _st.catalog.find(s => s.label === cur.__sec);
            const scopePath = subjObj ? subjObj.fullPath : cur.__chapFull;
            candidates = eligible.filter(q => _questionMatchesPath(q, scopePath) && isUnused(q));
        }

        if (!candidates.length) {
            return showNotification(scope === 'chapter'
                ? `⚠️ No other unused MCQs left in "${cur.__chapLabel}". Try 🔀 Swap (Subject)!`
                : `⚠️ No other unused MCQs left in ${cur.__sec}.`);
        }

        // Prefer matching difficulty first
        const sameDiff = candidates.filter(q => _detectDiff(q) === cur.__diff);
        const pickPool = sameDiff.length ? sameDiff : candidates;
        const replacement = pickPool[Math.floor(Math.random() * pickPool.length)];

        _st.assembled[idx] = {
            ...replacement,
            __sec: cur.__sec,
            __chapLabel: scope === 'chapter' ? cur.__chapLabel : (String(replacement.path || '').split(' > ').slice(-2, -1)[0]?.replace(/^\d+\.\s*/, '') || cur.__sec),
            __chapFull: scope === 'chapter' ? cur.__chapFull : (replacement.path || cur.__chapFull),
            __chapNorm: _normPath(replacement.path || cur.__chapFull),
            __diff: _detectDiff(replacement)
        };
        _renderDom();
        showNotification(`🔄 Swapped Q#${idx + 1} with a fresh ${scope === 'chapter' ? 'same-chapter' : 'same-subject'} question!`);
    }

    function moveAssembledQuestion(idx, delta) {
        const next = idx + delta;
        if (next < 0 || next >= _st.assembled.length) return;
        const [item] = _st.assembled.splice(idx, 1);
        _st.assembled.splice(next, 0, item);
        _renderDom();
    }

    function removeAssembledQuestion(idx) {
        _st.assembled.splice(idx, 1);
        _renderDom();
    }

    // =========================================================================
    // 4. PUBLISH TO LIVE AITS, OFFICIAL MOCK FOLDER & PRINTABLE A4 PDF EXPORT
    // =========================================================================
    async function publishAsLiveAits() {
        const list = _st.assembled;
        if (!list.length) return showNotification('⚠️ Assemble a paper first.');
        const title = String(document.getElementById('paTitleInp')?.value || _st.paperTitle || '').trim();
        const startIso = String(document.getElementById('paStartDtInp')?.value || _st.startDtIso || '').trim();
        const durationMin = Math.max(10, parseInt(document.getElementById('paDurInp')?.value || _st.durationMin || 180, 10));
        const bufferMin = Math.max(0, parseInt(document.getElementById('paBufInp')?.value || _st.bufferMin || 20, 10));
        const autoBc = Boolean(document.getElementById('paAutoBcCb')?.checked);

        if (!title) return showNotification('⚠️ Enter a Paper / Event Title first.');
        const startTimeMs = new Date(startIso).getTime();
        if (!Number.isFinite(startTimeMs)) return showNotification('⚠️ Pick a valid Start Date & Time.');
        const endTimeMs = startTimeMs + (durationMin + bufferMin) * 60 * 1000;

        const btn = document.getElementById('paPubAitsBtn');
        if (btn) { btn.disabled = true; btn.innerText = '⏳ Publishing Live AITS...'; }

        try {
            const compactQuestions = list.map(q => ({
                id: q.id,
                section: q.__sec || 'General',
                path: q.path || _st.examKey,
                questionType: q.questionType || 'mcq',
                question: String(q.question || '').slice(0, 1500),
                options: q.questionType === 'numerical' ? {} : {
                    A: String(q.options?.A || '').slice(0, 380),
                    B: String(q.options?.B || '').slice(0, 380),
                    C: String(q.options?.C || '').slice(0, 380),
                    D: String(q.options?.D || '').slice(0, 380)
                },
                correctAnswers: Array.isArray(q.correctAnswers) && q.correctAnswers.length ? q.correctAnswers : (q.correctAnswer ? [q.correctAnswer] : ['A']),
                numericalAnswer: q.numericalAnswer ?? null,
                numericalTolerance: Number(q.numericalTolerance) || 0,
                explanation: String(q.explanation || '').slice(0, 900),
                imageUrl: q.imageUrl || null,
                pyqTag: q.pyqTag || '',
                ncertRef: q.ncertRef || ''
            }));

            const examLabel = typeof getTopicDisplayName === 'function' ? getTopicDisplayName([_st.examKey], _st.examKey) : _st.examKey.replace(/^\d+\.\s*/, '');
            const eventId = 'aits_' + Date.now().toString(36);

            await db.collection('live_events').doc(eventId).set({
                id: eventId,
                title,
                examKey: _st.examKey,
                examLabel,
                startTimeMs,
                endTimeMs,
                durationMin,
                bufferMin,
                posMark: _st.posMark,
                negMark: _st.negMark,
                totalQuestions: compactQuestions.length,
                status: 'scheduled',
                questions: compactQuestions,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });

            if (autoBc) {
                const docRef = db.collection('settings').doc('announcements');
                const snap = await docRef.get();
                const existing = (snap.exists && Array.isArray(snap.data()?.items)) ? snap.data().items : [];
                const dtTxt = new Date(startTimeMs).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
                await docRef.set({
                    items: [{
                        id: 'bc_' + Date.now().toString(36),
                        title: `🔴 ${title} Scheduled!`,
                        body: `Pre-register free for our curated ${compactQuestions.length}-MCQ ${examLabel} Live Sunday Test starting ${dtTxt}.`,
                        type: 'live',
                        ctaLabel: '🔔 Pre-Register Free →',
                        ctaRoute: '/live',
                        createdAtMs: Date.now()
                    }, ...existing].slice(0, 20),
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                });
                sessionStorage.removeItem('mcqs_announcements_cache_v1');
            }

            if (window.McqsLiveAitsBanner && typeof window.McqsLiveAitsBanner.refresh === 'function') {
                await window.McqsLiveAitsBanner.refresh();
            }
            showNotification(`🔴 Published "${title}" (${compactQuestions.length} curated Qs) as Official Live AITS!`);
        } catch (err) {
            showNotification('❌ Publish AITS Error: ' + err.message);
        } finally {
            if (btn) { btn.disabled = false; btn.innerText = '🔴 Publish as Scheduled Live AITS'; }
        }
    }

    async function publishAsOfficialMockFolder() {
        const list = _st.assembled;
        if (!list.length) return showNotification('⚠️ Assemble a paper first.');
        const title = String(document.getElementById('paTitleInp')?.value || _st.paperTitle || '').trim();
        if (!title) return showNotification('⚠️ Enter a Paper Title first.');
        if (!confirm(`Save all ${list.length} curated questions into a live Mock Test folder:\n"${_st.examKey} > Mock Test > ${title}"?`)) return;

        const btn = document.getElementById('paPubMockBtn');
        if (btn) { btn.disabled = true; btn.innerText = '⏳ Saving Mock Folder...'; }

        try {
            const mockParent = `${_st.examKey} > Mock Test`;
            const targetPath = `${mockParent} > ${title}`;

            if (!doesTopicPathExist(mockParent)) {
                await db.collection('custom_topics').add({ parentPath: _st.examKey, name: 'Mock Test', type: 'both', icon: '📝', timestamp: firebase.firestore.FieldValue.serverTimestamp() });
            }
            if (!doesTopicPathExist(targetPath)) {
                await db.collection('custom_topics').add({ parentPath: mockParent, name: title, type: 'mcq', icon: '🏆', timestamp: firebase.firestore.FieldValue.serverTimestamp() });
            }

            const nowMs = Date.now();
            for (let i = 0; i < list.length; i += 380) {
                const b = db.batch();
                list.slice(i, i + 380).forEach((q, idx) => {
                    b.set(db.collection('content').doc(), {
                        type: 'mcq',
                        lifecycleStatus: 'published',
                        sourceDocId: q.id,
                        path: targetPath,
                        level: q.level || 'Mixed',
                        sourceDifficulty: q.__diff || 'mixed',
                        questionType: q.questionType || 'mcq',
                        numericalAnswer: q.numericalAnswer ?? null,
                        numericalTolerance: q.numericalTolerance ?? 0,
                        pyqTag: q.pyqTag || '',
                        ncertRef: q.ncertRef || '',
                        question: q.question || '',
                        rawQuestionText: q.rawQuestionText || '',
                        options: q.options || {},
                        correctAnswers: q.correctAnswers || [],
                        explanation: q.explanation || '',
                        imageUrl: q.imageUrl || null,
                        randomKey: Math.random(),
                        timestamp: firebase.firestore.Timestamp.fromMillis(nowMs - (i + idx) * 1000)
                    });
                });
                await b.commit();
            }

            await loadCustomTopics();
            if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
            showNotification(`📂 Published "${title}" (${list.length} Qs) into Mock Test folder!`);
        } catch (err) {
            showNotification('❌ Mock Folder Error: ' + err.message);
        } finally {
            if (btn) { btn.disabled = false; btn.innerText = '📂 Save as Official Mock Folder'; }
        }
    }

    function exportPrintablePdf(mode = 'paper_and_key') {
        const list = _st.assembled;
        if (!list.length) return showNotification('⚠️ Assemble a paper first.');
        const title = String(document.getElementById('paTitleInp')?.value || _st.paperTitle || 'MCQsPrep Official Mock Test').trim();
        const dur = Number(document.getElementById('paDurInp')?.value || _st.durationMin || 180);
        const maxMarks = list.length * (_st.posMark || 4);
        const includeSolutions = mode === 'solutions';
        const includeKey = mode === 'paper_and_key' || includeSolutions;

        let lastSec = '';
        const qBlocksHtml = list.map((q, idx) => {
            const secHdr = q.__sec !== lastSec
                ? `<div class="p-sec-hdr">${_esc(q.__sec)}</div>`
                : '';
            lastSec = q.__sec;
            const isNum = q.questionType === 'numerical';
            const optsHtml = isNum
                ? `<div class="p-num-line">Numerical Answer: ________________</div>`
                : `<div class="p-opts">${['A', 'B', 'C', 'D'].map(k => q.options?.[k] ? `<div class="p-opt"><b>(${k})</b> ${_san(q.options[k])}</div>` : '').join('')}</div>`;
            return `${secHdr}<div class="p-q">
                <div class="p-q-stem"><b>Q${idx + 1}.</b> ${_san(q.question || '')} ${q.pyqTag ? `<span class="p-tag">[${_esc(q.pyqTag)}]</span>` : ''}</div>
                ${q.imageUrl ? `<img src="${_esc(q.imageUrl)}" class="p-img">` : ''}
                ${optsHtml}
            </div>`;
        }).join('');

        const keyCells = list.map((q, idx) => {
            const ans = q.questionType === 'numerical'
                ? String(q.numericalAnswer ?? '-')
                : (Array.isArray(q.correctAnswers) && q.correctAnswers.length ? q.correctAnswers.join(',') : (q.correctAnswer || '-'));
            return `<div class="p-key-cell"><b>${idx + 1}.</b> ${_esc(ans)}</div>`;
        }).join('');

        const solBlocks = includeSolutions ? list.map((q, idx) => {
            const ans = q.questionType === 'numerical'
                ? String(q.numericalAnswer ?? '-')
                : (Array.isArray(q.correctAnswers) && q.correctAnswers.length ? q.correctAnswers.join(',') : (q.correctAnswer || '-'));
            return `<div class="p-sol-row"><b>Q${idx + 1} (${_esc(ans)}):</b> ${_san(q.explanation || 'Refer to NCERT textbook concept.')}</div>`;
        }).join('') : '';

        const win = window.open('', '_blank', 'width=980,height=800');
        if (!win) return showNotification('⚠️ Allow pop-ups in your browser to export Printable PDF.');

        win.document.write(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>${_esc(title)} — MCQsPrep Printable PDF</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css">
<style>
    @page { size: A4; margin: 14mm 12mm; }
    body { font-family: 'Segoe UI', system-ui, Arial, sans-serif; color: #0f172a; margin: 0; padding: 16px; background: #fff; font-size: 11.5pt; line-height: 1.45; }
    .no-print { background: #0f172a; color: #fff; padding: 10px 16px; border-radius: 10px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center; gap: 10px; }
    .no-print button { background: #fdb813; color: #000; border: none; padding: 8px 16px; border-radius: 7px; font-weight: 900; cursor: pointer; font-size: 13px; }
    .p-hdr { border: 2px solid #0f172a; border-radius: 8px; padding: 12px 16px; margin-bottom: 14px; text-align: center; }
    .p-hdr h1 { margin: 0 0 4px 0; font-size: 16pt; }
    .p-meta { display: flex; justify-content: space-between; font-size: 9.5pt; font-weight: 700; border-top: 1px solid #cbd5e1; margin-top: 8px; padding-top: 7px; }
    .p-body { column-count: 2; column-gap: 18px; column-rule: 1px solid #e2e8f0; }
    .p-sec-hdr { column-span: all; background: #f1f5f9; border-left: 4px solid #0f172a; padding: 5px 10px; font-weight: 900; font-size: 11pt; margin: 12px 0 8px 0; text-transform: uppercase; }
    .p-q { break-inside: avoid; margin-bottom: 11px; padding-bottom: 8px; border-bottom: 1px dotted #cbd5e1; }
    .p-q-stem { margin-bottom: 5px; }
    .p-tag { font-size: 8.5pt; color: #475569; font-weight: 700; }
    .p-opts { display: grid; grid-template-columns: 1fr 1fr; gap: 3px 10px; font-size: 10pt; }
    .p-opt img, .p-img { max-width: 100%; max-height: 115px; display: block; margin: 4px 0; }
    .p-num-line { font-size: 10pt; font-weight: 700; margin-top: 4px; color: #334155; }
    .p-break { page-break-before: always; margin-top: 24px; }
    .p-key-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; margin-top: 10px; font-size: 9.5pt; }
    .p-key-cell { border: 1px solid #cbd5e1; padding: 4px 6px; border-radius: 4px; text-align: center; }
    .p-sol-row { margin-bottom: 8px; font-size: 9.8pt; padding-bottom: 6px; border-bottom: 1px solid #f1f5f9; }
    table.mcq-match-table { width: 100%; border-collapse: collapse; margin: 5px 0; font-size: 9pt; }
    table.mcq-match-table th, table.mcq-match-table td { border: 1px solid #94a3b8; padding: 3px 5px; }
    @media print { .no-print { display: none !important; } body { padding: 0; } }
</style>
</head>
<body>
    <div class="no-print">
        <span>🖨️ <b>MCQsPrep Print Studio</b> — Select "Save as PDF" in the Print dialog for a razor-sharp PDF!</span>
        <button onclick="window.print()">🖨️ Print / Save PDF</button>
    </div>
    <div class="p-hdr">
        <div style="font-size:9.5pt; font-weight:900; letter-spacing:1px; color:#334155;">MCQsPrep • mcqsprep.web.app</div>
        <h1>${_esc(title)}</h1>
        <div style="font-size:10pt; color:#475569;">${_esc(_st.examKey.replace(/^\d+\.\s*/, ''))} • Official Curated Assessment</div>
        <div class="p-meta">
            <span>Questions: ${list.length}</span>
            <span>Max Marks: ${maxMarks} (+${_st.posMark} / −${_st.negMark})</span>
            <span>Time: ${dur} Min</span>
            <span>Name: ___________________</span>
        </div>
    </div>
    <div class="p-body">${qBlocksHtml}</div>
    ${includeKey ? `
        <div class="p-break">
            <h2 style="margin:0 0 6px 0; border-bottom:2px solid #0f172a; padding-bottom:4px;">✅ Official Answer Key — ${_esc(title)}</h2>
            <div class="p-key-grid">${keyCells}</div>
        </div>
    ` : ''}
    ${includeSolutions ? `
        <div style="margin-top:18px;">
            <h2 style="margin:0 0 8px 0; border-bottom:2px solid #0f172a; padding-bottom:4px;">📖 Detailed Solutions</h2>
            ${solBlocks}
        </div>
    ` : ''}
    <script src="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.js"><\/script>
    <script src="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/contrib/auto-render.min.js"><\/script>
    <script>
        window.addEventListener('load', function() {
            if (typeof renderMathInElement === 'function') {
                renderMathInElement(document.body, {
                    delimiters: [
                        { left: '$$', right: '$$', display: true },
                        { left: '$', right: '$', display: false },
                        { left: '\\\\(', right: '\\\\)', display: false },
                        { left: '\\\\[', right: '\\\\]', display: true }
                    ],
                    throwOnError: false
                });
            }
        });
    <\/script>
</body>
</html>`);
        win.document.close();
    }

    // =========================================================================
    // 5. SAVE / LOAD BLUEPRINT TEMPLATES
    // =========================================================================
    function _readTemplates() {
        try {
            const arr = JSON.parse(localStorage.getItem(TEMPLATES_KEY) || '[]');
            return Array.isArray(arr) ? arr : [];
        } catch (e) { return []; }
    }

    function saveCurrentTemplate() {
        const name = prompt('Save this Part-Syllabus Blueprint as template name (e.g. "NEET Class 11 Mega Test"):', _st.paperTitle || '');
        if (!name || !name.trim()) return;
        const tpl = {
            id: 'tpl_' + Date.now().toString(36),
            name: name.trim(),
            examKey: _st.examKey,
            selectedChapters: Array.from(_st.selectedChapters),
            quotas: JSON.parse(JSON.stringify(_st.quotas)),
            durationMin: _st.durationMin,
            posMark: _st.posMark,
            negMark: _st.negMark,
            excludeOutOfNta: _st.excludeOutOfNta,
            pyqOnly: _st.pyqOnly
        };
        const list = _readTemplates().filter(t => t.name !== tpl.name);
        list.unshift(tpl);
        try { localStorage.setItem(TEMPLATES_KEY, JSON.stringify(list.slice(0, 15))); } catch (e) {}
        _renderDom();
        showNotification(`💾 Saved template "${tpl.name}"!`);
    }

    async function loadTemplateById(tplId) {
        const tpl = _readTemplates().find(t => t.id === tplId);
        if (!tpl) return;
        if (tpl.examKey !== _st.examKey) {
            await _loadExamPoolAndCatalog(tpl.examKey);
        }
        _st.selectedChapters = new Set(tpl.selectedChapters || []);
        _st.quotas = JSON.parse(JSON.stringify(tpl.quotas || {}));
        _st.durationMin = tpl.durationMin || 180;
        _st.posMark = tpl.posMark || 4;
        _st.negMark = tpl.negMark ?? 1;
        _st.excludeOutOfNta = Boolean(tpl.excludeOutOfNta);
        _st.pyqOnly = Boolean(tpl.pyqOnly);
        _st.paperTitle = tpl.name;
        _st.step = 'builder';
        _renderDom();
        showNotification(`📂 Loaded template "${tpl.name}"!`);
    }

    // =========================================================================
    // 6. MAIN RENDERERS (STEP 1: BLUEPRINT BUILDER | STEP 2: INSPECT & SWAP)
    // =========================================================================
    function _renderBuilderHtml() {
        const eligible = _getEligiblePool();
        const templates = _readTemplates();

        let totalTargetQ = 0;
        const subjCardsHtml = _st.catalog.map(s => {
            const qCfg = _st.quotas[s.fullPath] || { enabled: false, easy: 0, medium: 0, hard: 0 };
            const allChaps = (Array.isArray(s.chapters) && s.chapters.length) ? s.chapters : [{ label: `All ${s.label}`, fullPath: s.fullPath }];
            const selChaps = allChaps.filter(ch => _st.selectedChapters.has(ch.fullPath));
            const subTotalWant = qCfg.enabled ? ((Number(qCfg.easy) || 0) + (Number(qCfg.medium) || 0) + (Number(qCfg.hard) || 0)) : 0;
            totalTargetQ += subTotalWant;

            const availSubj = _getCountsForFolder(eligible.filter(q => selChaps.some(ch => _questionMatchesPath(q, ch.fullPath))), s.fullPath);
            const isOpen = _st.expandedSubjects.has(s.fullPath);
            const encS = encodeURIComponent(s.fullPath);

            const chapGridHtml = isOpen ? `
                <div style="display:flex; justify-content:space-between; align-items:center; margin-top:8px; font-size:11px; color:#94a3b8;">
                    <span>Select exact chapters for this Part-Syllabus Test (${selChaps.length}/${allChaps.length} selected):</span>
                    <div style="display:flex; gap:6px;">
                        <button type="button" class="aosp-btn" style="padding:2px 8px; font-size:10.5px;" onclick="window.McqsAdminPaperAssembler._toggleAllChaps('${encS}', true)">All</button>
                        <button type="button" class="aosp-btn" style="padding:2px 8px; font-size:10.5px;" onclick="window.McqsAdminPaperAssembler._toggleAllChaps('${encS}', false)">None</button>
                    </div>
                </div>
                <div class="pa-chap-grid">
                    ${allChaps.map(ch => {
                        const ck = _st.selectedChapters.has(ch.fullPath);
                        const chCnt = _getCountsForFolder(eligible, ch.fullPath);
                        const encC = encodeURIComponent(ch.fullPath);
                        return `<label class="pa-chap-pill ${ck ? 'checked' : ''}">
                            <span style="display:flex; align-items:center; gap:6px; min-width:0;">
                                <input type="checkbox" ${ck ? 'checked' : ''} onchange="window.McqsAdminPaperAssembler._toggleChap('${encC}', this.checked)" style="accent-color:#38bdf8; margin:0;">
                                <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${_esc(ch.label)}</span>
                            </span>
                            <span style="font-size:10px; font-weight:900; color:${chCnt.total > 0 ? '#34d399' : '#64748b'}; flex-shrink:0;">${chCnt.total}</span>
                        </label>`;
                    }).join('')}
                </div>
            ` : '';

            return `
                <div class="pa-subj-card ${qCfg.enabled ? 'is-on' : ''}">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                        <div style="display:flex; align-items:center; gap:9px; min-width:210px; flex:1;">
                            <input type="checkbox" ${qCfg.enabled ? 'checked' : ''} onchange="window.McqsAdminPaperAssembler._toggleSubj('${encS}', this.checked)" style="accent-color:#fdb813; width:17px; height:17px; cursor:pointer;">
                            <div>
                                <div style="font-size:14px; font-weight:900; color:#fff;">${_esc(s.label)} <span style="font-size:11px; color:#fdb813;">(${subTotalWant} Qs)</span></div>
                                <div style="font-size:11px; color:#94a3b8;">
                                    ${selChaps.length}/${allChaps.length} chapters • Bank Avail: <b style="color:${availSubj.total >= subTotalWant ? '#34d399' : '#f87171'};">${availSubj.total}</b>
                                    <span style="color:#64748b;">(E:${availSubj.easy} M:${availSubj.medium} H:${availSubj.hard})</span>
                                </div>
                            </div>
                        </div>

                        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                            <div class="pa-quota-grid">
                                <div>
                                    <div style="font-size:9.5px; font-weight:800; color:#34d399; text-align:center; margin-bottom:2px;">EASY</div>
                                    <input type="number" min="0" max="150" class="pa-q-inp" value="${qCfg.easy}" ${!qCfg.enabled ? 'disabled' : ''} oninput="window.McqsAdminPaperAssembler._setQuota('${encS}', 'easy', this.value)">
                                </div>
                                <div>
                                    <div style="font-size:9.5px; font-weight:800; color:#fbbf24; text-align:center; margin-bottom:2px;">MEDIUM</div>
                                    <input type="number" min="0" max="150" class="pa-q-inp" value="${qCfg.medium}" ${!qCfg.enabled ? 'disabled' : ''} oninput="window.McqsAdminPaperAssembler._setQuota('${encS}', 'medium', this.value)">
                                </div>
                                <div>
                                    <div style="font-size:9.5px; font-weight:800; color:#f87171; text-align:center; margin-bottom:2px;">HARD</div>
                                    <input type="number" min="0" max="150" class="pa-q-inp" value="${qCfg.hard}" ${!qCfg.enabled ? 'disabled' : ''} oninput="window.McqsAdminPaperAssembler._setQuota('${encS}', 'hard', this.value)">
                                </div>
                            </div>
                            <button type="button" class="aosp-btn" style="padding:6px 10px; font-size:11.5px;" onclick="window.McqsAdminPaperAssembler._toggleExpandSubj('${encS}')">${isOpen ? '▴ Hide Chapters' : '▾ Pick Chapters'}</button>
                        </div>
                    </div>
                    ${chapGridHtml}
                </div>
            `;
        }).join('');

        return `
            <div class="pa-card">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
                    <div style="display:flex; gap:7px; flex-wrap:wrap; align-items:center;">
                        <span style="font-size:11px; font-weight:900; color:#fdb813;">1-CLICK PRESETS:</span>
                        <button type="button" class="aosp-chip" onclick="window.McqsAdminPaperAssembler.applyPreset('neet180')">🩺 NEET 180</button>
                        <button type="button" class="aosp-chip" onclick="window.McqsAdminPaperAssembler.applyPreset('jee75')">🚀 JEE 75</button>
                        <button type="button" class="aosp-chip" onclick="window.McqsAdminPaperAssembler.applyPreset('mini45')">⚡ Part-Test 45</button>
                        <button type="button" class="aosp-chip" style="border-color:#38bdf8; color:#38bdf8;" onclick="window.McqsAdminPaperAssembler.saveCurrentTemplate()">💾 Save Template</button>
                    </div>
                    ${templates.length ? `
                        <select onchange="if(this.value){ window.McqsAdminPaperAssembler.loadTemplateById(this.value); this.value=''; }" style="padding:6px 10px; border-radius:8px; border:1px solid #334155; background:#0b101d; color:#fdb813; font-size:12px; font-weight:800; margin:0;">
                            <option value="">📂 Load Saved Blueprint (${templates.length})...</option>
                            ${templates.map(t => `<option value="${_esc(t.id)}">${_esc(t.name)} (${_esc(t.examKey)})</option>`).join('')}
                        </select>
                    ` : ''}
                </div>

                <div style="display:flex; gap:14px; flex-wrap:wrap; align-items:center; background:#090d18; border:1px solid #24304a; border-radius:10px; padding:9px 12px; margin-bottom:12px; font-size:12px; color:#cbd5e1;">
                    <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" ${_st.excludeOutOfNta ? 'checked' : ''} onchange="window.McqsAdminPaperAssembler._setOpt('excludeOutOfNta', this.checked)" style="accent-color:#10b981;"> 🎯 Exclude Out-of-Current-NTA Syllabus</label>
                    <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" ${_st.pyqOnly ? 'checked' : ''} onchange="window.McqsAdminPaperAssembler._setOpt('pyqOnly', this.checked)" style="accent-color:#fdb813;"> 🏆 PYQs Only</label>
                    <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" ${_st.allowFallbackFill ? 'checked' : ''} onchange="window.McqsAdminPaperAssembler._setOpt('allowFallbackFill', this.checked)" style="accent-color:#38bdf8;"> 🔄 Auto-fill short difficulty tiers from Mixed</label>
                    <span style="margin-left:auto; font-weight:900; color:#38bdf8;">Eligible Published Pool: ${eligible.length} MCQs</span>
                </div>

                ${_st.poolLoading
                    ? `<div style="text-align:center; padding:34px; color:#fdb813; font-weight:800;">⚙️ Loading Exam Question Bank...</div>`
                    : (subjCardsHtml || `<div style="text-align:center; padding:28px; color:#64748b;">No subjects found for this exam yet.</div>`)}

                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-top:14px; padding-top:12px; border-top:1px solid rgba(255,255,255,0.08);">
                    <div style="font-size:13.5px; color:#e2e8f0;">
                        Target Paper: <b style="color:#fdb813; font-size:16px;">${totalTargetQ} MCQs</b> •
                        Max Marks: <b style="color:#34d399;">${totalTargetQ * (_st.posMark || 4)}</b>
                    </div>
                    <button type="button" class="aosp-btn aosp-btn-green" style="padding:11px 22px; font-size:14px;" ${totalTargetQ === 0 ? 'disabled' : ''} onclick="window.McqsAdminPaperAssembler.assemblePaper()">🧾 Assemble &amp; Inspect Paper (${totalTargetQ} Qs) &rarr;</button>
                </div>
            </div>
        `;
    }

    function _renderReviewHtml() {
        const list = _st.assembled;
        const secs = Array.from(new Set(list.map(q => q.__sec)));
        const dCnt = { easy: 0, medium: 0, hard: 0, mixed: 0 };
        let pyqCnt = 0, numCnt = 0;
        list.forEach(q => {
            if (dCnt[q.__diff] !== undefined) dCnt[q.__diff]++;
            if (q.pyqTag) pyqCnt++;
            if (q.questionType === 'numerical') numCnt++;
        });

        const qLow = _st.reviewSearch.trim().toLowerCase();
        const visible = list.map((q, idx) => ({ q, idx })).filter(({ q }) => {
            if (_st.reviewSecFilter !== 'ALL' && q.__sec !== _st.reviewSecFilter) return false;
            if (qLow && !`${q.question || ''} ${q.__chapLabel || ''} ${q.pyqTag || ''}`.toLowerCase().includes(qLow)) return false;
            return true;
        });

        const shortageHtml = _st.shortageNotes.length ? `
            <div style="background:rgba(245,158,11,0.12); border:1px solid rgba(245,158,11,0.45); border-left:4px solid #f59e0b; border-radius:10px; padding:10px 13px; margin-bottom:12px; font-size:12px; color:#fde68a;">
                <b>⚠️ Blueprint Assembly Notes:</b><br>• ${_st.shortageNotes.map(_esc).join('<br>• ')}
            </div>
        ` : '';

        const cardsHtml = visible.map(({ q, idx }) => {
            const isNum = q.questionType === 'numerical';
            const corr = Array.isArray(q.correctAnswers) ? q.correctAnswers : (q.correctAnswer ? [q.correctAnswer] : []);
            const optsRow = isNum
                ? `<div style="font-size:12.5px; color:#c084fc; font-weight:900; margin-top:6px;">🔢 Numerical Answer: ${_esc(q.numericalAnswer)}</div>`
                : `<div style="display:grid; grid-template-columns:1fr 1fr; gap:5px; margin-top:7px; font-size:12px;">
                    ${['A', 'B', 'C', 'D'].map(k => q.options?.[k]
                        ? `<div style="padding:5px 8px; border-radius:7px; background:${corr.includes(k) ? 'rgba(16,185,129,0.14)' : '#101729'}; border:1px solid ${corr.includes(k) ? '#10b981' : '#232d45'}; color:${corr.includes(k) ? '#6ee7b7' : '#cbd5e1'};"><b>(${k})</b> ${_san(q.options[k])}</div>`
                        : '').join('')}
                   </div>`;

            return `
                <div class="pa-review-q diff-${q.__diff}">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:7px; padding-bottom:6px; border-bottom:1px solid rgba(255,255,255,0.06);">
                        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                            <span style="background:#fdb813; color:#000; padding:2px 8px; border-radius:6px; font-size:11.5px; font-weight:900;">Q${idx + 1}</span>
                            <span style="font-size:11.5px; font-weight:800; color:#38bdf8;">${_esc(q.__sec)} › ${_esc(q.__chapLabel)}</span>
                            <span style="font-size:10px; font-weight:900; padding:2px 7px; border-radius:999px; background:#1e293b; color:#e2e8f0; text-transform:uppercase;">${_esc(q.__diff)}</span>
                            ${q.pyqTag ? `<span style="font-size:10px; font-weight:900; padding:2px 7px; border-radius:999px; background:rgba(253,184,19,0.16); color:#fdb813;">🏆 ${_esc(q.pyqTag)}</span>` : ''}
                        </div>
                        <div style="display:flex; gap:5px; flex-wrap:wrap;">
                            <button type="button" class="aosp-btn" style="padding:4px 9px; font-size:11px; color:#38bdf8; border-color:rgba(56,189,248,0.45);" onclick="window.McqsAdminPaperAssembler.swapQuestion(${idx}, 'chapter')" title="Replace with a fresh unused question from the EXACT same chapter">🔄 Swap (Chapter)</button>
                            <button type="button" class="aosp-btn" style="padding:4px 8px; font-size:11px;" onclick="window.McqsAdminPaperAssembler.swapQuestion(${idx}, 'subject')" title="Replace from same subject">🔀 Subj</button>
                            <button type="button" class="aosp-btn" style="padding:4px 7px; font-size:11px;" onclick="window.McqsAdminPaperAssembler.moveAssembledQuestion(${idx}, -1)" ${idx === 0 ? 'disabled' : ''}>↑</button>
                            <button type="button" class="aosp-btn" style="padding:4px 7px; font-size:11px;" onclick="window.McqsAdminPaperAssembler.moveAssembledQuestion(${idx}, 1)" ${idx === list.length - 1 ? 'disabled' : ''}>↓</button>
                            <button type="button" class="aosp-btn aosp-btn-red" style="padding:4px 7px; font-size:11px;" onclick="window.McqsAdminPaperAssembler.removeAssembledQuestion(${idx})">🗑️</button>
                        </div>
                    </div>
                    <div class="pa-math-node" style="font-size:13.5px; color:#fff; line-height:1.55;">
                        <div>${_san(q.question || '')}</div>
                        ${q.imageUrl ? `<img src="${_esc(q.imageUrl)}" style="max-height:110px; border-radius:6px; margin-top:6px;">` : ''}
                        ${optsRow}
                    </div>
                </div>
            `;
        }).join('');

        return `
            <div class="pa-card">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
                    <div>
                        <span style="font-size:11px; font-weight:900; color:#34d399;">✅ ZERO-DUPLICATE CURATED PAPER READY</span>
                        <div style="font-size:13px; color:#cbd5e1; margin-top:2px;">
                            <b>${list.length} Qs</b> (${list.length * _st.posMark} Marks) •
                            <span style="color:#34d399;">Easy ${dCnt.easy}</span> ·
                            <span style="color:#fbbf24;">Med ${dCnt.medium}</span> ·
                            <span style="color:#f87171;">Hard ${dCnt.hard}</span>
                            ${dCnt.mixed ? ` · Mixed ${dCnt.mixed}` : ''} •
                            🏆 ${pyqCnt} PYQs${numCnt ? ` • 🔢 ${numCnt} Numericals` : ''}
                        </div>
                    </div>
                    <div style="display:flex; gap:7px; flex-wrap:wrap;">
                        <button type="button" class="aosp-btn" onclick="window.McqsAdminPaperAssembler._setStep('builder')">❮ Edit Quotas &amp; Chapters</button>
                        <button type="button" class="aosp-btn aosp-btn-gold" onclick="window.McqsAdminPaperAssembler.assemblePaper()">🎲 Re-Shuffle All</button>
                    </div>
                </div>

                ${shortageHtml}

                <!-- PUBLISH & EXPORT COMMAND DECK -->
                <div style="display:grid; grid-template-columns:2fr 1fr 1fr 1fr; gap:9px; margin-bottom:10px;">
                    <div>
                        <label class="admin-label" style="margin-bottom:4px;">Paper / Event Title *</label>
                        <input type="text" id="paTitleInp" class="input-field" value="${_esc(_st.paperTitle)}" oninput="window.McqsAdminPaperAssembler._setMeta('paperTitle', this.value)" placeholder="e.g. All-India Sunday NEET Part-Test #1" style="margin:0; padding:8px 10px; font-size:13px;">
                    </div>
                    <div>
                        <label class="admin-label" style="margin-bottom:4px;">Duration (Min)</label>
                        <input type="number" id="paDurInp" class="input-field" value="${_st.durationMin}" min="10" max="240" oninput="window.McqsAdminPaperAssembler._setMeta('durationMin', Number(this.value)||60)" style="margin:0; padding:8px 10px; font-size:13px;">
                    </div>
                    <div>
                        <label class="admin-label" style="margin-bottom:4px;">Marking</label>
                        <select onchange="window.McqsAdminPaperAssembler._setMarking(this.value)" class="input-field" style="margin:0; padding:8px 10px; font-size:12.5px;">
                            <option value="4_1" ${_st.posMark === 4 ? 'selected' : ''}>+4 / −1 (NEET/JEE)</option>
                            <option value="1_0" ${_st.posMark === 1 ? 'selected' : ''}>+1 / 0 (Boards/GK)</option>
                        </select>
                    </div>
                    <div>
                        <label class="admin-label" style="margin-bottom:4px;">AITS Buffer (Min)</label>
                        <input type="number" id="paBufInp" class="input-field" value="${_st.bufferMin}" min="0" max="180" oninput="window.McqsAdminPaperAssembler._setMeta('bufferMin', Number(this.value)||0)" style="margin:0; padding:8px 10px; font-size:13px;">
                    </div>
                </div>

                <div class="pa-publish-grid">
                    <div class="pa-pub-box" style="border-color:rgba(239,68,68,0.45);">
                        <div>
                            <div style="font-size:12px; font-weight:900; color:#f87171; margin-bottom:6px;">🔴 1. Schedule as All-India Live AITS</div>
                            <input type="datetime-local" id="paStartDtInp" class="input-field" value="${_esc(_st.startDtIso || _nextSundayIso())}" onchange="window.McqsAdminPaperAssembler._setMeta('startDtIso', this.value)" style="margin:0 0 7px 0; padding:6px 8px; font-size:12px;">
                            <label style="display:flex; align-items:center; gap:6px; font-size:11px; color:#cbd5e1; cursor:pointer;"><input type="checkbox" id="paAutoBcCb" ${_st.autoBroadcast ? 'checked' : ''} style="accent-color:#38bdf8;"> 📢 Auto-publish Bell Broadcast</label>
                        </div>
                        <button type="button" id="paPubAitsBtn" class="aosp-btn" style="width:100%; background:linear-gradient(135deg,#ef4444,#dc2626); color:#fff; border:none;" onclick="window.McqsAdminPaperAssembler.publishAsLiveAits()">🔴 Publish as Scheduled Live AITS</button>
                    </div>

                    <div class="pa-pub-box" style="border-color:rgba(16,185,129,0.42);">
                        <div>
                            <div style="font-size:12px; font-weight:900; color:#34d399; margin-bottom:5px;">📂 2. Save as Official Mock Folder</div>
                            <div style="font-size:11.5px; color:#94a3b8; line-height:1.45;">Saves this exact curated paper inside <code>${_esc(_st.examKey)} &gt; Mock Test</code> so students can attempt it anytime in Quiz or NTA CBT Simulator.</div>
                        </div>
                        <button type="button" id="paPubMockBtn" class="aosp-btn aosp-btn-green" style="width:100%;" onclick="window.McqsAdminPaperAssembler.publishAsOfficialMockFolder()">📂 Save as Official Mock Folder</button>
                    </div>

                    <div class="pa-pub-box" style="border-color:rgba(56,189,248,0.42);">
                        <div>
                            <div style="font-size:12px; font-weight:900; color:#38bdf8; margin-bottom:5px;">🖨️ 3. Printable A4 PDF &amp; Answer Key</div>
                            <div style="font-size:11.5px; color:#94a3b8; line-height:1.45;">Generates a 2-column NTA-style printable PDF with razor-sharp KaTeX math for Telegram, WhatsApp or offline classroom tests.</div>
                        </div>
                        <div style="display:flex; gap:6px; flex-wrap:wrap;">
                            <button type="button" class="aosp-btn aosp-btn-gold" style="flex:1;" onclick="window.McqsAdminPaperAssembler.exportPrintablePdf('paper_and_key')">🖨️ Paper + Key</button>
                            <button type="button" class="aosp-btn" style="flex:1; color:#38bdf8; border-color:rgba(56,189,248,0.45);" onclick="window.McqsAdminPaperAssembler.exportPrintablePdf('solutions')">📖 + Solutions</button>
                        </div>
                    </div>
                </div>
            </div>

            <div class="pa-card">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
                    <div style="display:flex; gap:6px; flex-wrap:wrap;">
                        <button type="button" class="aosp-chip ${_st.reviewSecFilter === 'ALL' ? 'active' : ''}" onclick="window.McqsAdminPaperAssembler._setRevSec('ALL')">All (${list.length})</button>
                        ${secs.map(s => `<button type="button" class="aosp-chip ${_st.reviewSecFilter === s ? 'active' : ''}" onclick="window.McqsAdminPaperAssembler._setRevSec('${s.replace(/'/g, "\\'")}')">${_esc(s)} (${list.filter(q => q.__sec === s).length})</button>`).join('')}
                    </div>
                    <input type="text" class="input-field" value="${_esc(_st.reviewSearch)}" placeholder="🔍 Search assembled Qs..." oninput="window.McqsAdminPaperAssembler._setRevSearch(this.value)" style="width:210px; margin:0; padding:6px 10px; font-size:12px;">
                </div>

                <div id="paReviewListMount">${cardsHtml || '<p style="text-align:center; color:#64748b; padding:24px;">No questions match this section filter.</p>'}</div>
            </div>
        `;
    }

    function _renderDom() {
        const mount = document.getElementById('admin-paper-assembler-view');
        if (!mount) return;
        const exams = typeof getMergedChildKeysAtPath === 'function' ? getMergedChildKeysAtPath([]) : [];

        mount.innerHTML = `
            <div class="pa-card" style="padding:14px 18px;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                    <div>
                        <h3 style="margin:0; font-size:17.5px; color:#fff;">🧾 Visual Paper Blueprint Assembler</h3>
                        <span style="font-size:12px; color:#94a3b8;">Build exact Part-Syllabus or Full-Length AITS &amp; Official Mocks, 🔄 1-Click Swap weak questions, and export printable A4 PDFs.</span>
                    </div>
                    <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                        <select class="input-field" style="width:auto; min-width:170px; margin:0; padding:7px 10px; font-size:12.5px; border-color:#fdb813;" onchange="window.McqsAdminPaperAssembler._changeExam(this.value)">
                            ${exams.map(k => `<option value="${_esc(k)}" ${k === _st.examKey ? 'selected' : ''}>${_esc(k.replace(/^\d+\.\s*/, ''))}</option>`).join('')}
                        </select>
                        <div style="display:inline-flex; background:#090d18; border:1px solid #263147; border-radius:9px; padding:3px;">
                            <button type="button" class="aosp-btn" style="padding:5px 10px; font-size:11.5px; border:none; background:${_st.step === 'builder' ? 'rgba(253,184,19,0.2)' : 'transparent'}; color:${_st.step === 'builder' ? '#fdb813' : '#94a3b8'};" onclick="window.McqsAdminPaperAssembler._setStep('builder')">1. Blueprint</button>
                            <button type="button" class="aosp-btn" style="padding:5px 10px; font-size:11.5px; border:none; background:${_st.step === 'review' ? 'rgba(16,185,129,0.2)' : 'transparent'}; color:${_st.step === 'review' ? '#34d399' : '#94a3b8'};" ${_st.assembled.length === 0 ? 'disabled' : ''} onclick="window.McqsAdminPaperAssembler._setStep('review')">2. Inspect &amp; Publish (${_st.assembled.length})</button>
                        </div>
                    </div>
                </div>
            </div>

            ${_st.step === 'review' && _st.assembled.length > 0 ? _renderReviewHtml() : _renderBuilderHtml()}
        `;

        if (_st.step === 'review') {
            document.querySelectorAll('#paReviewListMount .pa-math-node').forEach(_renderMath);
        }
    }

    function _mountLiveAitsShortcut() {
        const aitsBtn = document.getElementById('btnPublishLiveAits');
        if (aitsBtn && !document.getElementById('paShortcutFromAits')) {
            aitsBtn.insertAdjacentHTML('afterend', `<button type="button" id="paShortcutFromAits" class="aosp-btn" style="margin-left:10px; border-color:rgba(56,189,248,0.5); color:#38bdf8;" onclick="switchAdminTab('paper-assembler')">🧾 Open Part-Syllabus &amp; Visual Swap Assembler &rarr;</button>`);
        }
    }

    function mountForTab(activeTab) {
        if (window.__mcqsAdminRole === 'contributor') return;
        _injectCss();
        if (activeTab === 'live-aits') {
            setTimeout(_mountLiveAitsShortcut, 80);
            return;
        }
        if (activeTab !== 'paper-assembler') return;
        const exams = typeof getMergedChildKeysAtPath === 'function' ? getMergedChildKeysAtPath([]) : [];
        if (!_st.examKey || !exams.includes(_st.examKey)) {
            if (exams.length) _loadExamPoolAndCatalog(exams[0]);
            else _renderDom();
        } else if (!_st.examPool.length) {
            _loadExamPoolAndCatalog(_st.examKey);
        } else {
            _renderDom();
        }
    }

    window.McqsAdminPaperAssembler = {
        __version: 'A5.1.0',
        mountForTab,
        applyPreset,
        assemblePaper,
        swapQuestion,
        moveAssembledQuestion,
        removeAssembledQuestion,
        publishAsLiveAits,
        publishAsOfficialMockFolder,
        exportPrintablePdf,
        saveCurrentTemplate,
        loadTemplateById,
        _changeExam: (ex) => { _st.step = 'builder'; _st.assembled = []; _loadExamPoolAndCatalog(ex); },
        _setStep: (s) => { _st.step = s; _renderDom(); },
        _setOpt: (k, v) => { _st[k] = Boolean(v); _renderDom(); },
        _setMeta: (k, v) => { _st[k] = v; },
        _setMarking: (v) => { const [p, n] = String(v).split('_').map(Number); _st.posMark = p || 4; _st.negMark = Number.isFinite(n) ? n : 1; _renderDom(); },
        _setRevSec: (s) => { _st.reviewSecFilter = s; _renderDom(); },
        _setRevSearch: (q) => { _st.reviewSearch = q; _renderDom(); },
        _toggleSubj: (encS, on) => {
            const p = decodeURIComponent(encS);
            _st.quotas[p] = _st.quotas[p] || { enabled: true, easy: 5, medium: 7, hard: 3 };
            _st.quotas[p].enabled = Boolean(on);
            _renderDom();
        },
        _setQuota: (encS, diff, val) => {
            const p = decodeURIComponent(encS);
            _st.quotas[p] = _st.quotas[p] || { enabled: true, easy: 0, medium: 0, hard: 0 };
            _st.quotas[p][diff] = Math.max(0, parseInt(val, 10) || 0);
        },
        _toggleExpandSubj: (encS) => {
            const p = decodeURIComponent(encS);
            if (_st.expandedSubjects.has(p)) _st.expandedSubjects.delete(p);
            else _st.expandedSubjects.add(p);
            _renderDom();
        },
        _toggleChap: (encC, ck) => {
            const p = decodeURIComponent(encC);
            if (ck) _st.selectedChapters.add(p);
            else _st.selectedChapters.delete(p);
            _renderDom();
        },
        _toggleAllChaps: (encS, selectAll) => {
            const sPath = decodeURIComponent(encS);
            const subj = _st.catalog.find(s => s.fullPath === sPath);
            if (!subj) return;
            const chaps = (Array.isArray(subj.chapters) && subj.chapters.length) ? subj.chapters : [{ fullPath: subj.fullPath }];
            chaps.forEach(ch => {
                if (selectAll) _st.selectedChapters.add(ch.fullPath);
                else _st.selectedChapters.delete(ch.fullPath);
            });
            _renderDom();
        }
    };
})();