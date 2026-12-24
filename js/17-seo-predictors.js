// ==========================================
// 17. HIGH-TRAFFIC PUBLIC SEO PREDICTORS (/neet-rank-predictor & /jee-percentile-predictor)
//     Phase 8 — Milestone 8.3 (Lazy-loaded on demand — 0 KB on homepage/quizzes, Zero Login Wall)
// ==========================================
(function initMcqsSeoPredictorsV1() {
    if (window.McqsSeoPredictors && window.McqsSeoPredictors.__version === '8.3.0') return;

    const _st = {
        activeTool: 'neet', // 'neet' | 'jee'
        // NEET State
        neetScore: 590,
        neetCategory: 'UR',
        neetQuota: 'AIQ',
        neetUseSubj: false,
        neetPhy: 135,
        neetChem: 145,
        neetBio: 310,
        // JEE State
        jeeScore: 155,
        jeeShift: 'moderate', // 'easy' | 'moderate' | 'tough'
        jeeCategory: 'UR',
        jeeQuota: 'OS',
        jeeUseSubj: false,
        jeePhy: 62,
        jeeChem: 58,
        jeeMath: 35
    };

    const NEET_ANCHORS = [
        { s: 720, rLow: 1, rHigh: 12, pLow: 99.999, pHigh: 100.0 },
        { s: 700, rLow: 20, rHigh: 75, pLow: 99.996, pHigh: 99.999 },
        { s: 680, rLow: 220, rHigh: 520, pLow: 99.976, pHigh: 99.991 },
        { s: 650, rLow: 1400, rHigh: 2500, pLow: 99.89, pHigh: 99.94 },
        { s: 620, rLow: 5200, rHigh: 8100, pLow: 99.65, pHigh: 99.77 },
        { s: 600, rLow: 10200, rHigh: 14800, pLow: 99.36, pHigh: 99.56 },
        { s: 575, rLow: 20500, rHigh: 28000, pLow: 98.78, pHigh: 99.11 },
        { s: 550, rLow: 36000, rHigh: 47000, pLow: 97.96, pHigh: 98.43 },
        { s: 525, rLow: 58000, rHigh: 76000, pLow: 96.70, pHigh: 97.48 },
        { s: 500, rLow: 88000, rHigh: 114000, pLow: 95.04, pHigh: 96.17 },
        { s: 450, rLow: 170000, rHigh: 218000, pLow: 90.52, pHigh: 92.61 },
        { s: 400, rLow: 290000, rHigh: 360000, pLow: 84.35, pHigh: 87.39 },
        { s: 300, rLow: 575000, rHigh: 705000, pLow: 69.35, pHigh: 75.00 },
        { s: 200, rLow: 940000, rHigh: 1140000, pLow: 50.43, pHigh: 59.13 },
        { s: 135, rLow: 1270000, rHigh: 1500000, pLow: 34.78, pHigh: 44.78 },
        { s: 0, rLow: 1900000, rHigh: 2300000, pLow: 1.00, pHigh: 18.00 }
    ];

    const JEE_ANCHORS = [
        { s: 300, pLow: 99.999, pHigh: 100.0, rLow: 1, rHigh: 25 },
        { s: 280, pLow: 99.98, pHigh: 99.998, rLow: 30, rHigh: 300 },
        { s: 250, pLow: 99.90, pHigh: 99.97, rLow: 450, rHigh: 1500 },
        { s: 220, pLow: 99.60, pHigh: 99.88, rLow: 1800, rHigh: 5900 },
        { s: 200, pLow: 99.10, pHigh: 99.65, rLow: 5100, rHigh: 13200 },
        { s: 175, pLow: 98.55, pHigh: 99.20, rLow: 11600, rHigh: 21200 },
        { s: 150, pLow: 97.00, pHigh: 98.45, rLow: 22500, rHigh: 43800 },
        { s: 120, pLow: 94.30, pHigh: 96.70, rLow: 48000, rHigh: 83000 },
        { s: 100, pLow: 91.20, pHigh: 94.40, rLow: 81500, rHigh: 128000 },
        { s: 80, pLow: 85.50, pHigh: 90.80, rLow: 134000, rHigh: 211000 },
        { s: 60, pLow: 77.20, pHigh: 84.80, rLow: 221000, rHigh: 332000 },
        { s: 40, pLow: 62.50, pHigh: 73.50, rLow: 385000, rHigh: 546000 },
        { s: 0, pLow: 1.00, pHigh: 34.00, rLow: 960000, rHigh: 1450000 }
    ];

    const NEET_GOVT_CUTOFFS = {
        AIQ:   { UR: 605, OBC: 600, EWS: 598, SC: 485, ST: 450 },
        STATE: { UR: 580, OBC: 572, EWS: 568, SC: 455, ST: 415 }
    };

    const JEE_ADV_PERCENTILE_CUTOFF = {
        UR: 93.2, EWS: 81.5, OBC: 79.8, SC: 60.5, ST: 47.0
    };

    function _esc(s) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(s);
        return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _fmtIn(n) {
        return Math.max(1, Math.round(Number(n) || 1)).toLocaleString('en-IN');
    }

    function _interpolate(anchors, score, maxVal) {
        const clamped = Math.max(0, Math.min(maxVal, Number(score) || 0));
        let hi = anchors[0], lo = anchors[anchors.length - 1];
        for (let i = 0; i < anchors.length - 1; i++) {
            if (clamped <= anchors[i].s && clamped >= anchors[i + 1].s) {
                hi = anchors[i]; lo = anchors[i + 1]; break;
            }
        }
        const t = (clamped - lo.s) / Math.max(1, hi.s - lo.s);
        return {
            rLow: Math.max(1, Math.round(lo.rLow + t * (hi.rLow - lo.rLow))),
            rHigh: Math.max(1, Math.round(lo.rHigh + t * (hi.rHigh - lo.rHigh))),
            pLow: Number((lo.pLow + t * (hi.pLow - lo.pLow)).toFixed(2)),
            pHigh: Number((lo.pHigh + t * (hi.pHigh - lo.pHigh)).toFixed(2))
        };
    }

    function _computeNeetPrediction() {
        const s = Math.max(-180, Math.min(720, Number(_st.neetScore) || 0));
        const est = _interpolate(NEET_ANCHORS, s, 720);
        const cutoff = (NEET_GOVT_CUTOFFS[_st.neetQuota] || NEET_GOVT_CUTOFFS.AIQ)[_st.neetCategory] || 605;
        const delta = s - cutoff;

        let chanceLabel = '', chanceColor = '', chanceBg = '';
        if (s < 135) {
            chanceLabel = 'Below Qualifying Cutoff'; chanceColor = '#ef4444'; chanceBg = 'var(--status-danger-bg)';
        } else if (delta >= 20) {
            chanceLabel = 'Safe Govt MBBS Zone ✅'; chanceColor = '#10b981'; chanceBg = 'var(--status-success-bg)';
        } else if (delta >= -12) {
            chanceLabel = 'Borderline / Round 2–3 Contender ⚡'; chanceColor = '#f59e0b'; chanceBg = 'var(--status-warning-bg)';
        } else {
            chanceLabel = 'Needs Score Boost for Govt MBBS 🎯'; chanceColor = '#ef4444'; chanceBg = 'var(--status-danger-bg)';
        }

        const tiers = [
            { name: 'AIIMS Delhi / Top Central Institutes', req: Math.min(710, cutoff + 85), icon: '🏛️' },
            { name: 'Premier State Govt Medical Colleges', req: Math.min(685, cutoff + 35), icon: '🩺' },
            { name: `${_st.neetQuota === 'AIQ' ? '15% AIQ' : '85% State Quota'} Govt MBBS Seat`, req: cutoff, icon: '🏥' },
            { name: 'Govt BDS / BAMS / BHMS / Private MBBS', req: Math.max(160, cutoff - 85), icon: '🎓' }
        ];

        const nextTarget = s >= 680 ? 705 : Math.min(720, Math.max(cutoff + 15, s + 60));
        const boostNeeded = Math.max(20, Math.min(120, nextTarget - s));

        return {
            score: s,
            airBand: s < 135 ? 'Below Qualifying Band' : `AIR ${_fmtIn(est.rLow)} – ${_fmtIn(est.rHigh)}`,
            percentileBand: s <= 0 ? '< 20.0 %ile' : `${est.pLow.toFixed(2)} – ${est.pHigh.toFixed(2)} %ile`,
            cutoff, delta, chanceLabel, chanceColor, chanceBg, tiers, nextTarget, boostNeeded
        };
    }

    function _computeJeePrediction() {
        const s = Math.max(-75, Math.min(300, Number(_st.jeeScore) || 0));
        // Shift normalization offset: tough shift awards higher percentile for same raw marks
        const shiftOffset = _st.jeeShift === 'tough' ? 14 : (_st.jeeShift === 'easy' ? -14 : 0);
        const normScore = Math.max(0, Math.min(300, s + shiftOffset));
        const est = _interpolate(JEE_ANCHORS, normScore, 300);
        const midPct = (est.pLow + est.pHigh) / 2;

        const advCut = JEE_ADV_PERCENTILE_CUTOFF[_st.jeeCategory] || 93.2;
        const qualifiesAdv = s > 0 && midPct >= advCut;

        const catRelax = { UR: 0, EWS: -1.1, OBC: -1.3, SC: -7.5, ST: -11.5 }[_st.jeeCategory] || 0;
        const hsRelax = _st.jeeQuota === 'HS' ? -0.9 : 0;
        const adj = catRelax + hsRelax;

        const branches = [
            { name: 'Top 5 NITs (Trichy, Surathkal, Warangal) — CSE / ECE', reqPct: Math.max(60, Number((99.2 + adj).toFixed(1))), icon: '🏆' },
            { name: 'Mid NITs & Top IIITs (Allahabad, Gwalior) — CSE / IT', reqPct: Math.max(55, Number((98.3 + adj).toFixed(1))), icon: '💻' },
            { name: 'Top NITs (Core: Mechanical / Electrical / Civil) & Mid IIITs', reqPct: Math.max(50, Number((96.8 + adj).toFixed(1))), icon: '⚙️' },
            { name: 'Newer NITs / IIITs / GFTIs & State Premier Colleges', reqPct: Math.max(45, Number((93.5 + adj).toFixed(1))), icon: '🏛️' }
        ];

        const boostMarks = s >= 245 ? 30 : 60;
        const boostedEst = _interpolate(JEE_ANCHORS, Math.min(300, normScore + boostMarks), 300);

        return {
            score: s,
            airBand: s <= 0 ? 'Below Qualifying Band' : `AIR ${_fmtIn(est.rLow)} – ${_fmtIn(est.rHigh)}`,
            percentileBand: s <= 0 ? '< 34.0 %ile' : `${est.pLow.toFixed(2)} – ${est.pHigh.toFixed(2)} %ile`,
            midPct, advCut, qualifiesAdv, branches, boostMarks,
            boostedPct: `${boostedEst.pLow.toFixed(2)} – ${boostedEst.pHigh.toFixed(2)} %ile`
        };
    }

    function _injectFaqSchema(faqs) {
        let el = document.getElementById('mcqs-predictor-faq-ld');
        if (!faqs || !faqs.length) {
            if (el) el.remove();
            return;
        }
        if (!el) {
            el = document.createElement('script');
            el.id = 'mcqs-predictor-faq-ld';
            el.type = 'application/ld+json';
            document.head.appendChild(el);
        }
        el.textContent = JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            'mainEntity': faqs.map(f => ({
                '@type': 'Question',
                'name': f.q,
                'acceptedAnswer': { '@type': 'Answer', 'text': f.a }
            }))
        });
    }

    function _injectCss() {
        if (document.getElementById('mcqs-seo-predictors-css')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-seo-predictors-css';
        st.textContent = `
            #mcqsPredictorRoot {
                width: 100%; max-width: 1080px; margin: 0 auto; box-sizing: border-box;
                color: var(--text-primary); padding-bottom: 64px;
            }
            .pr-hero {
                background: var(--bg-card); border: 1.5px solid var(--accent-border);
                border-radius: 18px; padding: 20px 22px; margin-bottom: 14px; box-shadow: var(--shadow-card);
            }
            :root[data-theme="dark"] .pr-hero {
                background: linear-gradient(145deg, rgba(16,185,129,0.12) 0%, #0b1120 50%, rgba(56,189,248,0.13) 100%);
            }
            :root[data-theme="light"] .pr-hero {
                background: linear-gradient(145deg, #ecfdf5 0%, #ffffff 55%, #eff6ff 100%);
                border-color: #93c5fd;
            }
            .pr-switch-tabs {
                display: inline-flex; gap: 8px; flex-wrap: wrap; margin-top: 12px;
            }
            .pr-tab-btn {
                padding: 8px 15px; border-radius: 999px; font-size: 12.5px; font-weight: 900;
                border: 1.5px solid var(--border-strong); background: var(--bg-elevated);
                color: var(--text-secondary); cursor: pointer; font-family: inherit; transition: 0.14s ease;
            }
            .pr-tab-btn.active {
                background: var(--accent-primary); color: var(--accent-on-primary); border-color: var(--accent-primary);
                box-shadow: 0 4px 14px var(--accent-glow);
            }
            .pr-main-grid {
                display: grid; grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr); gap: 14px; margin-bottom: 14px;
            }
            .pr-card {
                background: var(--bg-card); border: 1px solid var(--border-subtle);
                border-radius: 16px; padding: 18px; box-shadow: var(--shadow-card); box-sizing: border-box;
            }
            .pr-slider {
                width: 100%; height: 8px; accent-color: var(--accent-primary); cursor: pointer; margin: 10px 0 14px 0;
            }
            .pr-pill-row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 5px; }
            .pr-pill {
                padding: 6px 11px; border-radius: 9px; font-size: 12px; font-weight: 800;
                border: 1px solid var(--border-strong); background: var(--bg-elevated);
                color: var(--text-secondary); cursor: pointer; font-family: inherit;
            }
            .pr-pill.active {
                background: var(--accent-soft); color: var(--accent-primary); border-color: var(--accent-primary);
            }
            .pr-result-box {
                background: var(--bg-elevated); border: 1.5px solid var(--accent-border);
                border-radius: 14px; padding: 14px 16px; margin-bottom: 12px;
            }
            .pr-tier-row {
                display: flex; justify-content: space-between; align-items: center; gap: 8px;
                padding: 9px 11px; border-radius: 10px; background: var(--bg-elevated);
                border: 1px solid var(--border-subtle); margin-bottom: 7px; font-size: 12.5px;
            }
            .pr-funnel-box {
                background: linear-gradient(135deg, rgba(253,184,19,0.16), rgba(16,185,129,0.14));
                border: 1.5px solid var(--accent-border); border-radius: 14px; padding: 15px 16px; margin-top: 12px;
            }
            .pr-btn {
                border-radius: 10px; padding: 10px 15px; font-size: 13px; font-weight: 900;
                border: 1px solid var(--border-strong); background: var(--bg-elevated);
                color: var(--text-primary); cursor: pointer; font-family: inherit;
                display: inline-flex; align-items: center; justify-content: center; gap: 6px; transition: 0.14s ease;
            }
            .pr-btn-gold {
                background: linear-gradient(135deg, #fdb813, #f59e0b); color: #000; border: none;
                box-shadow: 0 5px 16px rgba(253,184,19,0.3);
            }
            :root[data-theme="light"] .pr-btn-gold {
                background: linear-gradient(135deg, #2563eb, #1d4ed8); color: #fff;
            }
            .pr-table-wrap { overflow-x: auto; border: 1px solid var(--border-subtle); border-radius: 12px; }
            .pr-table { width: 100%; border-collapse: collapse; font-size: 12.5px; text-align: center; }
            .pr-table th { background: var(--bg-elevated); color: var(--text-secondary); font-weight: 800; padding: 10px 8px; border-bottom: 1px solid var(--border-subtle); }
            .pr-table td { padding: 9px 8px; border-bottom: 1px solid var(--border-subtle); font-weight: 700; }
            .pr-table tr:last-child td { border-bottom: none; }
            .pr-faq-item {
                background: var(--bg-elevated); border: 1px solid var(--border-subtle);
                border-radius: 11px; padding: 11px 14px; margin-bottom: 8px;
            }
            .pr-faq-item summary { font-size: 13.5px; font-weight: 900; cursor: pointer; color: var(--text-primary); }
            .pr-faq-item p { margin: 8px 0 0 0; font-size: 13px; color: var(--text-secondary); line-height: 1.6; }
            @media (max-width: 820px) {
                #mcqsPredictorRoot { padding-bottom: 96px; }
                .pr-main-grid { grid-template-columns: 1fr; }
                .pr-hero, .pr-card { padding: 14px; }
            }
        `;
        document.head.appendChild(st);
    }

    function _renderNeetCalculatorHtml() {
        const res = _computeNeetPrediction();
        const cats = ['UR', 'OBC', 'EWS', 'SC', 'ST'];

        const subjHelperHtml = _st.neetUseSubj ? `
            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin:10px 0 12px 0; background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:11px; padding:10px;">
                <div><label style="font-size:10px; font-weight:800; color:var(--text-secondary); display:block; margin-bottom:3px;">PHYSICS (/180)</label><input type="number" min="-45" max="180" value="${_st.neetPhy}" oninput="window.McqsSeoPredictors._setNeetSubj('phy', this.value)" style="width:100%; padding:7px 8px; border-radius:8px; border:1px solid var(--border-strong); background:var(--bg-card); color:var(--text-primary); font-weight:800; margin:0; box-sizing:border-box;"></div>
                <div><label style="font-size:10px; font-weight:800; color:var(--text-secondary); display:block; margin-bottom:3px;">CHEM (/180)</label><input type="number" min="-45" max="180" value="${_st.neetChem}" oninput="window.McqsSeoPredictors._setNeetSubj('chem', this.value)" style="width:100%; padding:7px 8px; border-radius:8px; border:1px solid var(--border-strong); background:var(--bg-card); color:var(--text-primary); font-weight:800; margin:0; box-sizing:border-box;"></div>
                <div><label style="font-size:10px; font-weight:800; color:var(--text-secondary); display:block; margin-bottom:3px;">BIO (/360)</label><input type="number" min="-90" max="360" value="${_st.neetBio}" oninput="window.McqsSeoPredictors._setNeetSubj('bio', this.value)" style="width:100%; padding:7px 8px; border-radius:8px; border:1px solid var(--border-strong); background:var(--bg-card); color:var(--text-primary); font-weight:800; margin:0; box-sizing:border-box;"></div>
            </div>
        ` : '';

        const refRows = [700, 680, 650, 620, 600, 575, 550, 525, 500, 450, 400].map(m => {
            const r = _interpolate(NEET_ANCHORS, m, 720);
            const verdict = m >= 650 ? 'AIIMS / Top Govt MBBS' : (m >= 600 ? 'Safe Govt MBBS (AIQ)' : (m >= 575 ? 'State Quota / Borderline' : (m >= 500 ? 'Private MBBS / AYUSH' : 'Build Core NCERT Accuracy')));
            return `<tr><td style="font-weight:900; color:var(--accent-primary);">${m} / 720</td><td>AIR ${_fmtIn(r.rLow)} – ${_fmtIn(r.rHigh)}</td><td style="color:var(--status-success);">${r.pLow.toFixed(2)} – ${r.pHigh.toFixed(2)}%</td><td style="text-align:left;">${verdict}</td></tr>`;
        }).join('');

        const faqs = [
            { q: 'How many marks are required for a Government MBBS seat in NEET-UG?', a: 'For General (UR) candidates under 15% All-India Quota (AIQ), 605+ marks out of 720 is generally considered a safe Govt MBBS zone, while 85% State Quota cutoffs typically range from 565 to 600 depending on the state. OBC/EWS cutoffs are slightly lower, and SC/ST cutoffs usually fall between 415 and 485.' },
            { q: 'How accurate is the MCQsPrep NEET Rank Predictor?', a: 'This predictor uses calibrated piecewise NTA NEET-UG score-vs-rank trends modeled on ~23 Lakh candidates. Actual ranks vary slightly each year based on paper difficulty and normalization.' },
            { q: 'How can I boost my NEET score by +60 marks quickly?', a: 'Most aspirants lose 50–80 marks to silly errors and Physics/Organic Chemistry gaps. Taking timed 180-MCQ NTA CBT mocks, tagging mistakes in the Mistake Notebook, and revising Priority A chapters first yields the fastest +60 mark jump.' }
        ];
        _injectFaqSchema(faqs);

        return `
            <div class="pr-main-grid">
                <section class="pr-card">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
                        <h2 style="margin:0; font-size:17px; font-weight:900;">🩺 Enter Expected NEET-UG Score</h2>
                        <span style="font-size:11px; font-weight:800; color:var(--status-success);">Zero Login • Free</span>
                    </div>

                    <div style="display:flex; align-items:center; gap:10px; margin-top:10px;">
                        <input type="number" id="prNeetNum" min="-180" max="720" value="${res.score}" oninput="window.McqsSeoPredictors._setNeetScore(this.value)" style="width:115px; font-size:24px; font-weight:900; text-align:center; padding:8px; border-radius:11px; border:2px solid var(--accent-primary); background:var(--bg-elevated); color:var(--accent-primary); margin:0;">
                        <span style="font-size:15px; font-weight:800; color:var(--text-secondary);">/ 720 Marks</span>
                        <button type="button" class="pr-pill ${_st.neetUseSubj ? 'active' : ''}" style="margin-left:auto;" onclick="window.McqsSeoPredictors._toggleNeetSubj()">${_st.neetUseSubj ? 'Hide Subjects' : '+ By Subject'}</button>
                    </div>

                    <input type="range" class="pr-slider" min="0" max="720" step="1" value="${Math.max(0, res.score)}" oninput="window.McqsSeoPredictors._setNeetScore(this.value)">
                    ${subjHelperHtml}

                    <div style="margin-bottom:12px;">
                        <div style="font-size:11px; font-weight:900; color:var(--text-secondary); text-transform:uppercase;">Category</div>
                        <div class="pr-pill-row">${cats.map(c => `<button type="button" class="pr-pill ${_st.neetCategory === c ? 'active' : ''}" onclick="window.McqsSeoPredictors._setNeetCat('${c}')">${c}</button>`).join('')}</div>
                    </div>

                    <div>
                        <div style="font-size:11px; font-weight:900; color:var(--text-secondary); text-transform:uppercase;">Counselling Quota</div>
                        <div class="pr-pill-row">
                            <button type="button" class="pr-pill ${_st.neetQuota === 'AIQ' ? 'active' : ''}" onclick="window.McqsSeoPredictors._setNeetQuota('AIQ')">🇮🇳 15% All-India Quota (AIQ)</button>
                            <button type="button" class="pr-pill ${_st.neetQuota === 'STATE' ? 'active' : ''}" onclick="window.McqsSeoPredictors._setNeetQuota('STATE')">🏛️ 85% State Quota</button>
                        </div>
                    </div>
                </section>

                <section class="pr-card">
                    <div class="pr-result-box">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
                            <span style="font-size:11px; font-weight:900; color:var(--accent-primary); text-transform:uppercase;">ESTIMATED NEET-UG STANDING</span>
                            <span style="padding:3px 10px; border-radius:999px; font-size:11px; font-weight:900; background:${res.chanceBg}; color:${res.chanceColor};">${res.chanceLabel}</span>
                        </div>
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                            <div style="background:var(--bg-card); border:1px solid var(--border-subtle); border-radius:11px; padding:11px 12px;">
                                <div style="font-size:10px; font-weight:800; color:var(--text-secondary);">EXPECTED AIR</div>
                                <div style="font-size:20px; font-weight:900; margin-top:3px;">${_esc(res.airBand)}</div>
                            </div>
                            <div style="background:var(--bg-card); border:1px solid var(--border-subtle); border-radius:11px; padding:11px 12px;">
                                <div style="font-size:10px; font-weight:800; color:var(--text-secondary);">EXPECTED PERCENTILE</div>
                                <div style="font-size:20px; font-weight:900; color:var(--status-success); margin-top:3px;">${_esc(res.percentileBand)}</div>
                            </div>
                        </div>
                    </div>

                    <div style="font-size:11.5px; font-weight:900; color:var(--text-secondary); text-transform:uppercase; margin-bottom:7px;">🏥 Government College Cutoff Estimator (${_st.neetCategory} • ${_st.neetQuota})</div>
                    ${res.tiers.map(t => {
                        const hit = res.score >= t.req;
                        const near = !hit && res.score >= (t.req - 25);
                        const pill = hit
                            ? `<span style="color:var(--status-success); font-weight:900;">✅ Likely (${t.req}+)</span>`
                            : (near ? `<span style="color:var(--status-warning); font-weight:900;">⚡ Close (${t.req}+)</span>` : `<span style="color:var(--text-secondary); font-weight:700;">Target ${t.req}+</span>`);
                        return `<div class="pr-tier-row"><span>${t.icon} <b>${_esc(t.name)}</b></span>${pill}</div>`;
                    }).join('')}

                    <div class="pr-funnel-box">
                        <div style="font-size:14px; font-weight:900; margin-bottom:4px;">🚀 Boost your projected score by +${res.boostNeeded} marks (→ ${res.nextTarget}/720)</div>
                        <div style="font-size:12px; color:var(--text-secondary); margin-bottom:10px;">Take a free 180-MCQ NEET NTA CBT Mock with 4-Quadrant Time Forensics &amp; Instant Solutions!</div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <button type="button" class="pr-btn pr-btn-gold" style="flex:1.4; min-width:190px;" onclick="if(typeof window.openCbtArena==='function') window.openCbtArena('tests', 'NEET');">🖥️ Take Free NEET CBT Mock &rarr;</button>
                            <button type="button" class="pr-btn" onclick="window.McqsSeoPredictors.sharePng()">📸 Share PNG</button>
                            <button type="button" class="pr-btn" onclick="if(typeof window.openFormulaHub==='function') window.openFormulaHub('NEET');">📐 Formulas</button>
                        </div>
                    </div>
                </section>
            </div>

            <section class="pr-card" style="margin-bottom:14px;">
                <h2 style="margin:0 0 10px 0; font-size:17px; font-weight:900;">📊 NEET-UG Marks vs Expected Rank &amp; Percentile Table</h2>
                <div class="pr-table-wrap">
                    <table class="pr-table">
                        <thead><tr><th>NEET Score</th><th>Expected AIR Band</th><th>Expected Percentile</th><th style="text-align:left;">Admission Outlook</th></tr></thead>
                        <tbody>${refRows}</tbody>
                    </table>
                </div>
            </section>

            <section class="pr-card">
                <h2 style="margin:0 0 10px 0; font-size:17px; font-weight:900;">❓ Frequently Asked Questions — NEET Rank Predictor</h2>
                ${faqs.map(f => `<details class="pr-faq-item"><summary>${_esc(f.q)}</summary><p>${_esc(f.a)}</p></details>`).join('')}
            </section>
        `;
    }

    function _renderJeeCalculatorHtml() {
        const res = _computeJeePrediction();
        const cats = ['UR', 'OBC', 'EWS', 'SC', 'ST'];

        const subjHelperHtml = _st.jeeUseSubj ? `
            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin:10px 0 12px 0; background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:11px; padding:10px;">
                <div><label style="font-size:10px; font-weight:800; color:var(--text-secondary); display:block; margin-bottom:3px;">PHYSICS (/100)</label><input type="number" min="-25" max="100" value="${_st.jeePhy}" oninput="window.McqsSeoPredictors._setJeeSubj('phy', this.value)" style="width:100%; padding:7px 8px; border-radius:8px; border:1px solid var(--border-strong); background:var(--bg-card); color:var(--text-primary); font-weight:800; margin:0; box-sizing:border-box;"></div>
                <div><label style="font-size:10px; font-weight:800; color:var(--text-secondary); display:block; margin-bottom:3px;">CHEM (/100)</label><input type="number" min="-25" max="100" value="${_st.jeeChem}" oninput="window.McqsSeoPredictors._setJeeSubj('chem', this.value)" style="width:100%; padding:7px 8px; border-radius:8px; border:1px solid var(--border-strong); background:var(--bg-card); color:var(--text-primary); font-weight:800; margin:0; box-sizing:border-box;"></div>
                <div><label style="font-size:10px; font-weight:800; color:var(--text-secondary); display:block; margin-bottom:3px;">MATHS (/100)</label><input type="number" min="-25" max="100" value="${_st.jeeMath}" oninput="window.McqsSeoPredictors._setJeeSubj('math', this.value)" style="width:100%; padding:7px 8px; border-radius:8px; border:1px solid var(--border-strong); background:var(--bg-card); color:var(--text-primary); font-weight:800; margin:0; box-sizing:border-box;"></div>
            </div>
        ` : '';

        const refRows = [250, 220, 200, 175, 150, 120, 100, 80, 60].map(m => {
            const r = _interpolate(JEE_ANCHORS, m, 300);
            const verdict = m >= 200 ? 'Top 5 NIT CSE / ECE' : (m >= 175 ? '99 %ile Zone • Top NITs / IIITs' : (m >= 150 ? 'Mid NITs / IIITs Safe' : (m >= 100 ? 'JEE Adv Contender / GFTIs' : 'Focus on High-Yield Priority A')));
            return `<tr><td style="font-weight:900; color:var(--accent-primary);">${m} / 300</td><td style="color:var(--status-success);">${r.pLow.toFixed(2)} – ${r.pHigh.toFixed(2)}%</td><td>AIR ${_fmtIn(r.rLow)} – ${_fmtIn(r.rHigh)}</td><td style="text-align:left;">${verdict}</td></tr>`;
        }).join('');

        const faqs = [
            { q: 'How many marks are needed for 99 percentile in JEE Main?', a: 'In a moderate JEE Main shift, 175 to 195 marks out of 300 typically fetches 99+ percentile. In a tough shift, 99 percentile can drop to ~160–170 marks, while in an easier shift it may rise to ~200+ marks.' },
            { q: 'What percentile is required for CSE in Top NITs?', a: 'For General (Other State) candidates, CSE at top NITs (Trichy, Surathkal, Warangal, Allahabad, Rourkela) generally requires 99.2+ percentile, while Home State quota and reserved categories offer significant relaxation.' },
            { q: 'Does shift difficulty affect my JEE Main percentile?', a: 'Yes! NTA calculates JEE Main percentile independently within each shift. Scoring 150 in a tough shift can yield a higher percentile than scoring 165 in an easy shift — use our Shift Difficulty selector above to see both.' }
        ];
        _injectFaqSchema(faqs);

        return `
            <div class="pr-main-grid">
                <section class="pr-card">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
                        <h2 style="margin:0; font-size:17px; font-weight:900;">🚀 Enter Expected JEE Main Marks</h2>
                        <span style="font-size:11px; font-weight:800; color:var(--status-success);">Zero Login • Free</span>
                    </div>

                    <div style="display:flex; align-items:center; gap:10px; margin-top:10px;">
                        <input type="number" id="prJeeNum" min="-75" max="300" value="${res.score}" oninput="window.McqsSeoPredictors._setJeeScore(this.value)" style="width:115px; font-size:24px; font-weight:900; text-align:center; padding:8px; border-radius:11px; border:2px solid var(--accent-primary); background:var(--bg-elevated); color:var(--accent-primary); margin:0;">
                        <span style="font-size:15px; font-weight:800; color:var(--text-secondary);">/ 300 Marks</span>
                        <button type="button" class="pr-pill ${_st.jeeUseSubj ? 'active' : ''}" style="margin-left:auto;" onclick="window.McqsSeoPredictors._toggleJeeSubj()">${_st.jeeUseSubj ? 'Hide Subjects' : '+ By Subject'}</button>
                    </div>

                    <input type="range" class="pr-slider" min="0" max="300" step="1" value="${Math.max(0, res.score)}" oninput="window.McqsSeoPredictors._setJeeScore(this.value)">
                    ${subjHelperHtml}

                    <div style="margin-bottom:12px;">
                        <div style="font-size:11px; font-weight:900; color:var(--text-secondary); text-transform:uppercase;">Shift Difficulty (NTA Normalization)</div>
                        <div class="pr-pill-row">
                            <button type="button" class="pr-pill ${_st.jeeShift === 'easy' ? 'active' : ''}" onclick="window.McqsSeoPredictors._setJeeShift('easy')">🟢 Easy Shift</button>
                            <button type="button" class="pr-pill ${_st.jeeShift === 'moderate' ? 'active' : ''}" onclick="window.McqsSeoPredictors._setJeeShift('moderate')">🟡 Moderate Shift</button>
                            <button type="button" class="pr-pill ${_st.jeeShift === 'tough' ? 'active' : ''}" onclick="window.McqsSeoPredictors._setJeeShift('tough')">🔴 Tough Shift</button>
                        </div>
                    </div>

                    <div style="margin-bottom:12px;">
                        <div style="font-size:11px; font-weight:900; color:var(--text-secondary); text-transform:uppercase;">Category</div>
                        <div class="pr-pill-row">${cats.map(c => `<button type="button" class="pr-pill ${_st.jeeCategory === c ? 'active' : ''}" onclick="window.McqsSeoPredictors._setJeeCat('${c}')">${c}</button>`).join('')}</div>
                    </div>

                    <div>
                        <div style="font-size:11px; font-weight:900; color:var(--text-secondary); text-transform:uppercase;">NIT Quota</div>
                        <div class="pr-pill-row">
                            <button type="button" class="pr-pill ${_st.jeeQuota === 'OS' ? 'active' : ''}" onclick="window.McqsSeoPredictors._setJeeQuota('OS')">🇮🇳 Other State (OS)</button>
                            <button type="button" class="pr-pill ${_st.jeeQuota === 'HS' ? 'active' : ''}" onclick="window.McqsSeoPredictors._setJeeQuota('HS')">🏠 Home State (HS)</button>
                        </div>
                    </div>
                </section>

                <section class="pr-card">
                    <div class="pr-result-box">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
                            <span style="font-size:11px; font-weight:900; color:var(--accent-primary); text-transform:uppercase;">ESTIMATED JEE MAIN STANDING</span>
                            <span style="padding:3px 10px; border-radius:999px; font-size:11px; font-weight:900; background:${res.qualifiesAdv ? 'var(--status-success-bg)' : 'var(--status-warning-bg)'}; color:${res.qualifiesAdv ? 'var(--status-success)' : 'var(--status-warning)'};">${res.qualifiesAdv ? '✅ JEE Advanced Qualified' : `🎯 Adv Cutoff ~${res.advCut}%ile`}</span>
                        </div>
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                            <div style="background:var(--bg-card); border:1px solid var(--border-subtle); border-radius:11px; padding:11px 12px;">
                                <div style="font-size:10px; font-weight:800; color:var(--text-secondary);">EXPECTED PERCENTILE</div>
                                <div style="font-size:20px; font-weight:900; color:var(--status-success); margin-top:3px;">${_esc(res.percentileBand)}</div>
                            </div>
                            <div style="background:var(--bg-card); border:1px solid var(--border-subtle); border-radius:11px; padding:11px 12px;">
                                <div style="font-size:10px; font-weight:800; color:var(--text-secondary);">EXPECTED CRL AIR</div>
                                <div style="font-size:20px; font-weight:900; margin-top:3px;">${_esc(res.airBand)}</div>
                            </div>
                        </div>
                    </div>

                    <div style="font-size:11.5px; font-weight:900; color:var(--text-secondary); text-transform:uppercase; margin-bottom:7px;">🏛️ NIT / IIIT Branch Estimator (${_st.jeeCategory} • ${_st.jeeQuota})</div>
                    ${res.branches.map(b => {
                        const hit = res.midPct >= b.reqPct;
                        const near = !hit && res.midPct >= (b.reqPct - 1.5);
                        const pill = hit
                            ? `<span style="color:var(--status-success); font-weight:900;">✅ Strong (${b.reqPct}%+)</span>`
                            : (near ? `<span style="color:var(--status-warning); font-weight:900;">⚡ Close (${b.reqPct}%+)</span>` : `<span style="color:var(--text-secondary); font-weight:700;">Need ${b.reqPct}%+</span>`);
                        return `<div class="pr-tier-row"><span>${b.icon} <b>${_esc(b.name)}</b></span>${pill}</div>`;
                    }).join('')}

                    <div class="pr-funnel-box">
                        <div style="font-size:14px; font-weight:900; margin-bottom:4px;">🚀 Boost your projected score by +${res.boostMarks} marks (→ ${_esc(res.boostedPct)})</div>
                        <div style="font-size:12px; color:var(--text-secondary); margin-bottom:10px;">Practice free 75-MCQ JEE NTA CBT Mocks with Numerical Virtual Keypad &amp; 4-Quadrant Time Forensics!</div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <button type="button" class="pr-btn pr-btn-gold" style="flex:1.4; min-width:190px;" onclick="if(typeof window.openCbtArena==='function') window.openCbtArena('tests', 'JEE');">🖥️ Take Free JEE CBT Mock &rarr;</button>
                            <button type="button" class="pr-btn" onclick="window.McqsSeoPredictors.sharePng()">📸 Share PNG</button>
                            <button type="button" class="pr-btn" onclick="if(typeof window.openFormulaHub==='function') window.openFormulaHub('JEE');">📐 Formulas</button>
                        </div>
                    </div>
                </section>
            </div>

            <section class="pr-card" style="margin-bottom:14px;">
                <h2 style="margin:0 0 10px 0; font-size:17px; font-weight:900;">📊 JEE Main Marks vs Percentile &amp; Rank Table (Moderate Shift)</h2>
                <div class="pr-table-wrap">
                    <table class="pr-table">
                        <thead><tr><th>JEE Score</th><th>Expected Percentile</th><th>Expected CRL Rank</th><th style="text-align:left;">College &amp; Branch Outlook</th></tr></thead>
                        <tbody>${refRows}</tbody>
                    </table>
                </div>
            </section>

            <section class="pr-card">
                <h2 style="margin:0 0 10px 0; font-size:17px; font-weight:900;">❓ Frequently Asked Questions — JEE Percentile Predictor</h2>
                ${faqs.map(f => `<details class="pr-faq-item"><summary>${_esc(f.q)}</summary><p>${_esc(f.a)}</p></details>`).join('')}
            </section>
        `;
    }

    function render() {
        _injectCss();
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const isNeet = _st.activeTool === 'neet';
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = isNeet ? 'Home / NEET-UG Rank & Cutoff Predictor' : 'Home / JEE Main Percentile & NIT Predictor';

        mc.innerHTML = `
            <div id="mcqsPredictorRoot" class="page-transition">
                <header class="pr-hero">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px;">
                        <div>
                            <div style="font-size:11px; font-weight:900; color:var(--status-success); text-transform:uppercase; letter-spacing:0.5px;">🎯 Free Calibrated NTA Rank &amp; College Tool</div>
                            <h1 style="margin:3px 0 4px 0; font-size:clamp(20px, 2.7vw, 28px); font-weight:900;">
                                ${isNeet ? 'NEET-UG Rank &amp; Government MBBS Cutoff Predictor' : 'JEE Main Percentile, AIR &amp; NIT/IIIT Branch Predictor'}
                            </h1>
                            <div style="font-size:12.5px; color:var(--text-secondary);">
                                ${isNeet ? 'Check your expected NEET All-India Rank, Percentile, and AIQ / State Quota Government MBBS chances instantly.' : 'Estimate your NTA JEE Main Percentile, All-India CRL Rank, JEE Advanced cutoff &amp; NIT/IIIT branches by shift difficulty.'}
                            </div>
                        </div>
                        <button type="button" class="pr-btn" onclick="goHome()">❮ Home</button>
                    </div>

                    <div class="pr-switch-tabs">
                        <button type="button" class="pr-tab-btn ${isNeet ? 'active' : ''}" onclick="window.McqsSeoPredictors.switchTool('neet')">🩺 NEET-UG Rank Predictor</button>
                        <button type="button" class="pr-tab-btn ${!isNeet ? 'active' : ''}" onclick="window.McqsSeoPredictors.switchTool('jee')">🚀 JEE Main Percentile Predictor</button>
                    </div>
                </header>

                ${isNeet ? _renderNeetCalculatorHtml() : _renderJeeCalculatorHtml()}
            </div>
        `;
        if (typeof window.__mcqsSyncQuizAndAntiCheatState === 'function') window.__mcqsSyncQuizAndAntiCheatState();
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
    }

    // Clean up FAQPage schema when navigating away from predictor pages
    window.addEventListener('mcqs:routechange', () => {
        const r = window.McqsRouter ? window.McqsRouter.getRoute() : null;
        if (!r || r.type !== 'predictor') _injectFaqSchema(null);
    });

    window.McqsSeoPredictors = {
        __version: '8.3.0',
        mountRoute: (tool = 'neet') => {
            _st.activeTool = tool === 'jee' ? 'jee' : 'neet';
            render();
        },
        switchTool: (tool) => {
            const url = tool === 'jee' ? '/jee-percentile-predictor' : '/neet-rank-predictor';
            if (window.McqsRouter) window.McqsRouter.navigate(url);
            else { _st.activeTool = tool; render(); }
        },
        sharePng: () => {
            if (!window.McqsShareCards) return;
            if (_st.activeTool === 'neet') {
                const r = _computeNeetPrediction();
                window.McqsShareCards.shareQuizScorecard({
                    title: 'NEET-UG Rank Prediction',
                    score: r.score, maxMarks: 720, accuracy: Math.round((Math.max(0, r.score) / 720) * 100),
                    correct: Math.max(0, Math.round(r.score / 4)), wrong: 0, skipped: Math.max(0, 180 - Math.round(Math.max(0, r.score) / 4)),
                    timeStr: _st.neetCategory, badgeText: `${_st.neetQuota} • ${r.chanceLabel.replace(/[^a-zA-Z0-9 /+]/g, '').trim()}`,
                    airBand: r.airBand
                });
            } else {
                const r = _computeJeePrediction();
                window.McqsShareCards.shareQuizScorecard({
                    title: 'JEE Main Percentile Prediction',
                    score: r.score, maxMarks: 300, accuracy: Math.round(r.midPct),
                    correct: Math.max(0, Math.round(r.score / 4)), wrong: 0, skipped: Math.max(0, 75 - Math.round(Math.max(0, r.score) / 4)),
                    timeStr: _st.jeeShift.toUpperCase(), badgeText: `${_st.jeeCategory} • ${r.percentileBand}`,
                    airBand: r.airBand
                });
            }
        },
        _setNeetScore: (v) => { _st.neetScore = Math.max(-180, Math.min(720, Number(v) || 0)); render(); },
        _setNeetCat: (c) => { _st.neetCategory = c; render(); },
        _setNeetQuota: (q) => { _st.neetQuota = q; render(); },
        _toggleNeetSubj: () => { _st.neetUseSubj = !_st.neetUseSubj; render(); },
        _setNeetSubj: (k, v) => {
            const n = Number(v) || 0;
            if (k === 'phy') _st.neetPhy = Math.max(-45, Math.min(180, n));
            else if (k === 'chem') _st.neetChem = Math.max(-45, Math.min(180, n));
            else _st.neetBio = Math.max(-90, Math.min(360, n));
            _st.neetScore = _st.neetPhy + _st.neetChem + _st.neetBio;
            render();
        },
        _setJeeScore: (v) => { _st.jeeScore = Math.max(-75, Math.min(300, Number(v) || 0)); render(); },
        _setJeeShift: (sh) => { _st.jeeShift = sh; render(); },
        _setJeeCat: (c) => { _st.jeeCategory = c; render(); },
        _setJeeQuota: (q) => { _st.jeeQuota = q; render(); },
        _toggleJeeSubj: () => { _st.jeeUseSubj = !_st.jeeUseSubj; render(); },
        _setJeeSubj: (k, v) => {
            const n = Number(v) || 0;
            if (k === 'phy') _st.jeePhy = Math.max(-25, Math.min(100, n));
            else if (k === 'chem') _st.jeeChem = Math.max(-25, Math.min(100, n));
            else _st.jeeMath = Math.max(-25, Math.min(100, n));
            _st.jeeScore = _st.jeePhy + _st.jeeChem + _st.jeeMath;
            render();
        }
    };
})();