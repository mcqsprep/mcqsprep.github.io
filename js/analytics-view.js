// ==========================================================================
// MCQsPrep ANALYTICS & LEADERBOARDS MODULE (js/analytics-view.js)
// Exam-Calibrated 4-Tier Accuracy Engine (<=50%, 51-75%, 76-90%, >90%),
// Visual "Where to Work" Priority Matrix, Target-Tier Score Simulator & Boards
// ==========================================================================
(function initMcqsAnalyticsViewModule() {
    if (window.McqsAnalytics && window.McqsAnalytics.__version === 'P1.3.0') return;

    const SVG_CHECK_GREEN = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px; flex-shrink:0;" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
    const SVG_CROSS_RED = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px; flex-shrink:0;" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;

    const diagnosticsCache = {
        loadedUid: undefined,
        loading: false,
        byExam: {},
        allWrongIds: [],
        allSkippedIds: [],
        rawFirestoreDocs: []
    };

    const simState = {
        mode: 'CURRENT',
        questions: 50,
        lastData: null,
        lastCategory: '',
        lastScheme: null
    };

    // ----------------------------------------------------------------------
    // 1. LIVE PLATFORM INVENTORY & REAL STUDENT DIAGNOSTICS ENGINE
    // ----------------------------------------------------------------------
    function getLiveActiveExamCategories() {
        const deletedSet = new Set((typeof topicOverrides !== 'undefined' && topicOverrides && topicOverrides.deletedPaths) || []);
        const keys = new Set(Object.keys(typeof appData !== 'undefined' ? appData : {}));
        if (typeof customTopicTypes !== 'undefined') {
            Object.keys(customTopicTypes).forEach((dbKey) => {
                if (deletedSet.has(dbKey)) return;
                const root = dbKey.split(' > ')[0];
                if (root && !deletedSet.has(root)) keys.add(root);
            });
        }
        return Array.from(keys).filter((k) => k && k !== 'Daily Quiz Challenge' && !deletedSet.has(k));
    }

    function getDirectChildrenOfPath(pathArr) {
        const deletedSet = new Set((typeof topicOverrides !== 'undefined' && topicOverrides && topicOverrides.deletedPaths) || []);
        const isDailyRoot = Array.isArray(pathArr) && pathArr[0] === 'Daily Quiz Challenge';
        if (isDailyRoot && pathArr.length >= 2) return [];

        const fullPrefix = pathArr.join(' > ');
        let currNode = typeof appData !== 'undefined' ? appData : {};
        for (const seg of pathArr) {
            currNode = currNode && typeof currNode === 'object' && currNode[seg] !== undefined ? currNode[seg] : null;
        }
        const childSet = new Set();
        if (currNode && typeof currNode === 'object' && !Array.isArray(currNode)) {
            Object.keys(currNode).forEach((k) => {
                const candidateFull = fullPrefix ? `${fullPrefix} > ${k}` : k;
                if (!deletedSet.has(candidateFull)) childSet.add(k);
            });
        }
        if (typeof customTopicTypes !== 'undefined' && !isDailyRoot) {
            const prefixWithArrow = fullPrefix ? fullPrefix + ' > ' : '';
            Object.keys(customTopicTypes).forEach((dbKey) => {
                if (deletedSet.has(dbKey)) return;
                if (!fullPrefix) {
                    const rootSeg = dbKey.split(' > ')[0];
                    if (rootSeg && !deletedSet.has(rootSeg)) childSet.add(rootSeg);
                } else if (dbKey.startsWith(prefixWithArrow)) {
                    const nextSeg = dbKey.slice(prefixWithArrow.length).split(' > ')[0];
                    const nextFull = `${fullPrefix} > ${nextSeg}`;
                    if (nextSeg && !deletedSet.has(nextFull)) childSet.add(nextSeg);
                }
            });
        }
        if (isDailyRoot) {
            Array.from(childSet).forEach((k) => {
                const disp = typeof getTopicDisplayName === 'function' ? getTopicDisplayName([k], k) : k;
                if (/\bboards?\b/i.test(String(k)) || /\bboards?\b/i.test(String(disp))) childSet.delete(k);
            });
        }
        const diffOrder = ['Easy', 'Medium', 'Hard', 'Mixed'];
        return Array.from(childSet).sort((a, b) => {
            const cA = typeof formatCleanTopicTitle === 'function' ? formatCleanTopicTitle(a) : a;
            const cB = typeof formatCleanTopicTitle === 'function' ? formatCleanTopicTitle(b) : b;
            const iA = diffOrder.indexOf(cA);
            const iB = diffOrder.indexOf(cB);
            if (iA !== -1 && iB !== -1) return iA - iB;
            if (iA !== -1) return -1;
            if (iB !== -1) return 1;
            return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
        });
    }

    function getLivePlatformInventory() {
        const exams = getLiveActiveExamCategories();
        const deletedSet = new Set((typeof topicOverrides !== 'undefined' && topicOverrides && topicOverrides.deletedPaths) || []);
        let totalSubfolders = 0;
        const subjectsByExam = {};
        const directChildrenByExam = {};

        exams.forEach((ex) => {
            subjectsByExam[ex] = [];
            directChildrenByExam[ex] = getDirectChildrenOfPath([ex]);
            const catalog = typeof buildCwCatalogForExam === 'function' ? buildCwCatalogForExam(ex, true) : [];
            catalog.forEach((subjObj) => {
                subjectsByExam[ex].push({
                    label: subjObj.label,
                    fullPath: subjObj.fullPath,
                    chapterCount: Array.isArray(subjObj.chapters) ? subjObj.chapters.length : 0,
                    chapters: subjObj.chapters || []
                });
            });
        });

        function countNodes(node, trail) {
            if (!node || typeof node !== 'object' || Array.isArray(node)) return;
            Object.keys(node).forEach((k) => {
                const nextTrail = [...trail, k];
                if (deletedSet.has(nextTrail.join(' > '))) return;
                totalSubfolders++;
                countNodes(node[k], nextTrail);
            });
        }
        exams.forEach((ex) => { if (typeof appData !== 'undefined' && appData[ex]) countNodes(appData[ex], [ex]); });

        return { exams, examCount: Math.max(1, exams.length), totalSubfolders: Math.max(30, totalSubfolders), subjectsByExam, directChildrenByExam };
    }

    function readLocalTopicProgressForCurrentUser() {
        try {
            const uid = (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) ? currentUser.uid : 'guest';
            const rawV2 = localStorage.getItem(`mcqsprep_topic_progress_v2_${uid}`);
            return rawV2 ? JSON.parse(rawV2) : {};
        } catch (e) { return {}; }
    }

    function getRealStatsForPathPrefix(pathPrefix) {
        if (!pathPrefix) return { solved: 0, correct: 0, wrong: 0, skipped: 0, acc: 0 };
        const localMap = readLocalTopicProgressForCurrentUser();
        const corrSet = new Set();
        const wrongSet = new Set();
        const skipSet = new Set();

        Object.keys(localMap).forEach((pKey) => {
            if (pKey === pathPrefix || pKey.startsWith(pathPrefix + ' > ')) {
                const rec = localMap[pKey] || {};
                (rec.correctIds || []).forEach((id) => corrSet.add(id));
                (rec.wrongIds || []).forEach((id) => { if (!corrSet.has(id)) wrongSet.add(id); });
                (rec.skippedIds || []).forEach((id) => { if (!corrSet.has(id) && !wrongSet.has(id)) skipSet.add(id); });
            }
        });

        let solved = corrSet.size + wrongSet.size;
        let correct = corrSet.size;
        let wrong = wrongSet.size;

        if (solved === 0 && Array.isArray(diagnosticsCache.rawFirestoreDocs)) {
            diagnosticsCache.rawFirestoreDocs.forEach((d) => {
                const qp = d.quizPath || d.examCategory || '';
                if (qp === pathPrefix || qp.startsWith(pathPrefix + ' > ')) {
                    const c = Number(d.correctCount) || 0;
                    const w = Number(d.wrongCount) || 0;
                    correct += c; wrong += w; solved += c + w;
                }
            });
        }
        return { solved, correct, wrong, skipped: skipSet.size, acc: solved > 0 ? Math.round((correct / solved) * 100) : 0 };
    }

    function computeExamStatsFromRealSources(examKey, firestoreDocs) {
        const localMap = readLocalTopicProgressForCurrentUser();
        const scheme = getExamMarkingScheme(examKey);
        let totalScore = 0, totalAttempted = 0, correctCount = 0, wrongCount = 0, quizzesPlayed = 0;
        let totalAvgTimeC = 0, countC = 0, totalAvgTimeW = 0, countW = 0;
        const accuracyTrend = [];
        const subjectMap = {};
        const wrongIdSet = new Set();
        const skippedIdSet = new Set();

        (firestoreDocs || []).forEach((d) => {
            const matches = d.examCategory === examKey || (d.quizPath && (d.quizPath.startsWith(examKey) || d.quizPath.startsWith('Daily Quiz Challenge > ' + examKey)));
            if (!matches) return;
            quizzesPlayed++;
            totalScore += Number(d.score) || 0;
            const qAtt = d.attemptedQuestions !== undefined ? Number(d.attemptedQuestions) : ((Number(d.correctCount) || 0) + (Number(d.wrongCount) || 0));
            totalAttempted += qAtt;
            const c = d.correctCount !== undefined ? Number(d.correctCount) : Math.round(((Number(d.accuracy) || 0) / 100) * qAtt);
            const w = d.wrongCount !== undefined ? Number(d.wrongCount) : Math.max(0, qAtt - c);
            correctCount += c; wrongCount += w;
            accuracyTrend.push(Number(d.accuracy) || 0);
            if (d.avgTimeCorrect) { totalAvgTimeC += Number(d.avgTimeCorrect); countC++; }
            if (d.avgTimeWrong) { totalAvgTimeW += Number(d.avgTimeWrong); countW++; }
            if (d.subjectBreakdown && typeof d.subjectBreakdown === 'object') {
                Object.keys(d.subjectBreakdown).forEach((sKey) => {
                    const cleanS = formatCleanTopicTitle(sKey);
                    if (!subjectMap[cleanS]) subjectMap[cleanS] = { attempts: 0, correct: 0 };
                    subjectMap[cleanS].attempts += Number(d.subjectBreakdown[sKey].attempts) || 0;
                    subjectMap[cleanS].correct += Number(d.subjectBreakdown[sKey].correct) || 0;
                });
            }
        });

        Object.keys(localMap).forEach((pathKey) => {
            if (!pathKey.startsWith(examKey)) return;
            const rec = localMap[pathKey] || {};
            const cArr = Array.isArray(rec.correctIds) ? rec.correctIds : [];
            const wArr = Array.isArray(rec.wrongIds) ? rec.wrongIds : [];
            const sArr = Array.isArray(rec.skippedIds) ? rec.skippedIds : [];
            wArr.forEach((id) => { if (!cArr.includes(id)) wrongIdSet.add(id); });
            sArr.forEach((id) => { if (!cArr.includes(id) && !wArr.includes(id)) skippedIdSet.add(id); });
            if (quizzesPlayed === 0 && (cArr.length + wArr.length) > 0) {
                correctCount += cArr.length; wrongCount += wArr.length;
                totalAttempted += cArr.length + wArr.length;
                totalScore += (cArr.length * scheme.pos) - (wArr.length * scheme.neg);
                const parts = pathKey.split(' > ').filter(Boolean);
                const subjGuess = formatCleanTopicTitle(parts[2] || parts[1] || examKey);
                if (!subjectMap[subjGuess]) subjectMap[subjGuess] = { attempts: 0, correct: 0 };
                subjectMap[subjGuess].attempts += cArr.length + wArr.length;
                subjectMap[subjGuess].correct += cArr.length;
            }
        });

        const overallAccuracy = (correctCount + wrongCount) > 0 ? Math.round((correctCount / (correctCount + wrongCount)) * 100) : 0;
        const subjectList = Object.keys(subjectMap)
            .filter((k) => subjectMap[k].attempts > 0)
            .map((k) => {
                const s = subjectMap[k];
                const pct = Math.round((s.correct / s.attempts) * 100);
                return { name: k, attempts: s.attempts, correct: s.correct, wrong: Math.max(0, s.attempts - s.correct), pct, isWeak: pct <= 50 };
            })
            .sort((a, b) => a.pct - b.pct);

        return {
            hasRealData: totalAttempted > 0 || quizzesPlayed > 0,
            quizzesPlayed, totalScore, totalAttempted, correctCount, wrongCount,
            skippedCount: skippedIdSet.size,
            wrongIds: Array.from(wrongIdSet),
            skippedIds: Array.from(skippedIdSet),
            overallAccuracy,
            recentTrend: accuracyTrend.slice(-10),
            avgTimeCorrect: countC > 0 ? Math.round(totalAvgTimeC / countC) : 0,
            avgTimeWrong: countW > 0 ? Math.round(totalAvgTimeW / countW) : 0,
            subjectList
        };
    }

    async function syncRealStudentDiagnostics(forceRefresh = false) {
        const uid = (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) ? currentUser.uid : null;
        if (!forceRefresh && diagnosticsCache.loadedUid === uid && Object.keys(diagnosticsCache.byExam).length > 0) return;
        if (diagnosticsCache.loading) return;
        diagnosticsCache.loading = true;

        let firestoreDocs = [];
        if (uid && typeof db !== 'undefined') {
            try {
                const snap = await db.collection('leaderboards').where('userId', '==', uid).get();
                snap.forEach((doc) => firestoreDocs.push(doc.data()));
                firestoreDocs.sort((a, b) => (a.timestamp?.toMillis() || 0) - (b.timestamp?.toMillis() || 0));
            } catch (e) {}
        }

        diagnosticsCache.rawFirestoreDocs = firestoreDocs;
        if (typeof window.verifyAndSyncAccurateDailyStreak === 'function') {
            await window.verifyAndSyncAccurateDailyStreak(firestoreDocs);
        }

        const exams = getLiveActiveExamCategories();
        const map = {};
        const globalWrong = new Set();
        const globalSkipped = new Set();
        exams.forEach((ex) => {
            const st = computeExamStatsFromRealSources(ex, firestoreDocs);
            map[ex] = st;
            st.wrongIds.forEach((id) => globalWrong.add(id));
            st.skippedIds.forEach((id) => globalSkipped.add(id));
        });

        diagnosticsCache.loadedUid = uid;
        diagnosticsCache.byExam = map;
        diagnosticsCache.allWrongIds = Array.from(globalWrong);
        diagnosticsCache.allSkippedIds = Array.from(globalSkipped);
        diagnosticsCache.loading = false;

        if (typeof window.renderSim1DiagnosticDashboard === 'function') window.renderSim1DiagnosticDashboard();
        if (typeof window.renderExamWorkspaceCardsGrid === 'function') window.renderExamWorkspaceCardsGrid();
        if (typeof window.renderSmartMistakeClinicCard === 'function') window.renderSmartMistakeClinicCard();
    }

    // ----------------------------------------------------------------------
    // 2. MARKING SCHEME & EXAM-SPECIFIC 4-TIER ACCURACY ENGINE
    //    Bands: <=50% | 51-75% | 76-90% | >90%
    // ----------------------------------------------------------------------
    function getExamMarkingScheme(categoryOrPath, statsObj = null) {
        const raw = String(categoryOrPath || '').split(' > ')[0].trim();
        const lower = (typeof formatCleanTopicTitle === 'function' ? formatCleanTopicTitle(raw) : raw).toLowerCase();

        if (statsObj && statsObj.correctCount > 0 && statsObj.totalScore !== undefined) {
            const expected1 = statsObj.correctCount;
            const expected4 = (statsObj.correctCount * 4) - (statsObj.wrongCount || 0);
            if (statsObj.wrongCount > 0 && statsObj.totalScore === expected1 && statsObj.totalScore !== expected4) {
                return { pos: 1, neg: 0, hasNeg: false, posLabel: '+1', negLabel: '0', schemeBadge: '✔ +1 Mark • No Neg', paperSizes: [25, 50, 100], defaultPaper: 50 };
            }
            if (statsObj.wrongCount === 0 && statsObj.totalScore === expected1) {
                return { pos: 1, neg: 0, hasNeg: false, posLabel: '+1', negLabel: '0', schemeBadge: '✔ +1 Mark • No Neg', paperSizes: [25, 50, 100], defaultPaper: 50 };
            }
        }
        if (lower.includes('neet')) return { pos: 4, neg: 1, hasNeg: true, posLabel: '+4', negLabel: '−1', schemeBadge: '✔ +4 Marks • ✖ −1 Neg', paperSizes: [45, 90, 180], defaultPaper: 180 };
        if (lower.includes('jee')) return { pos: 4, neg: 1, hasNeg: true, posLabel: '+4', negLabel: '−1', schemeBadge: '✔ +4 Marks • ✖ −1 Neg', paperSizes: [25, 50, 75], defaultPaper: 75 };
        return { pos: 1, neg: 0, hasNeg: false, posLabel: '+1', negLabel: '0', schemeBadge: '✔ +1 Mark • No Neg', paperSizes: [25, 50, 100], defaultPaper: 50 };
    }

    function getExamAccuracyProfile(categoryOrPath, accuracyPct) {
        const raw = String(categoryOrPath || '').split(' > ')[0].trim();
        const cleanExam = (typeof formatCleanTopicTitle === 'function' ? formatCleanTopicTitle(raw) : raw) || 'Exam';
        const lower = cleanExam.toLowerCase();
        const acc = Math.max(0, Math.min(100, Math.round(Number(accuracyPct) || 0)));

        let examType = 'gk';
        if (lower.includes('neet')) examType = 'neet';
        else if (lower.includes('jee')) examType = 'jee';
        else if (lower.includes('board')) examType = 'board';

        const bandDefsByExam = {
            neet: [
                { id: 'critical', range: '≤50%', shortName: 'Foundation', title: 'Foundation Zone (≤270/720)', col: '#ef4444', bg: 'rgba(239,68,68,0.14)', border: 'rgba(239,68,68,0.45)', advice: 'High −1 negative drain. Stop blind guesses and drill NCERT Biology & easy-tier chapters first.', nextTarget: 51, nextName: 'Developing (51%–75%)' },
                { id: 'developing', range: '51–75%', shortName: 'Developing', title: 'Developing Zone (275–495/720)', col: '#f59e0b', bg: 'rgba(245,158,11,0.15)', border: 'rgba(245,158,11,0.45)', advice: 'Building momentum, below Govt MBBS cutoff. Fix weak subjects & cut silly −1 errors to cross 76%.', nextTarget: 76, nextName: 'MBBS Cutoff (76%–90%)' },
                { id: 'competitive', range: '76–90%', shortName: 'MBBS Zone', title: 'Govt MBBS Cutoff Zone (505–630/720)', col: '#38bdf8', bg: 'rgba(56,189,248,0.15)', border: 'rgba(56,189,248,0.45)', advice: 'Competitive AIQ/State MBBS range! Tighten Physics & Chemistry accuracy to break into Top Ranks.', nextTarget: 91, nextName: 'Top Ranker (>90%)' },
                { id: 'mastery', range: '>90%', shortName: 'Top Ranker', title: 'AIIMS / Top-Ranker Zone (640–720/720)', col: '#10b981', bg: 'rgba(16,185,129,0.15)', border: 'rgba(16,185,129,0.45)', advice: 'Elite NEET mastery! Maintain sub-45s pacing and practice hard-tier assertion-reason mocks.', nextTarget: 100, nextName: 'Peak Precision (100%)' }
            ],
            jee: [
                { id: 'critical', range: '≤50%', shortName: 'Foundation', title: 'Foundation Zone (≤112/300)', col: '#ef4444', bg: 'rgba(239,68,68,0.14)', border: 'rgba(239,68,68,0.45)', advice: 'Heavy −1 drag. Skip uncertain problems; master NCERT Chemistry & high-yield Physics formulas first.', nextTarget: 51, nextName: 'NIT Track (51%–75%)' },
                { id: 'developing', range: '51–75%', shortName: 'NIT Track', title: 'Qualifying / NIT Track (115–206/300)', col: '#f59e0b', bg: 'rgba(245,158,11,0.15)', border: 'rgba(245,158,11,0.45)', advice: 'JEE Advanced qualifying track! Eliminate calculation traps & lift weak chapters above 76%.', nextTarget: 76, nextName: 'Top NIT/IIIT (76%–90%)' },
                { id: 'competitive', range: '76–90%', shortName: 'Top NIT', title: 'Top NIT / IIIT CSE Zone (210–262/300)', col: '#38bdf8', bg: 'rgba(56,189,248,0.15)', border: 'rgba(56,189,248,0.45)', advice: 'Strong 98.5–99.6 %ile trajectory! Push multi-concept Maths & numericals to cross 90%.', nextTarget: 91, nextName: 'IIT-Adv Elite (>90%)' },
                { id: 'mastery', range: '>90%', shortName: 'IIT Elite', title: '99.7+ %ile / IIT-Adv Ready (265–300)', col: '#10b981', bg: 'rgba(16,185,129,0.15)', border: 'rgba(16,185,129,0.45)', advice: 'National topper pace! Focus on hard-tier numericals and full 180-minute CBT stamina.', nextTarget: 100, nextName: 'Peak Precision (100%)' }
            ],
            board: [
                { id: 'critical', range: '≤50%', shortName: 'Recovery', title: 'Concept Recovery Zone (≤50%)', col: '#ef4444', bg: 'rgba(239,68,68,0.14)', border: 'rgba(239,68,68,0.45)', advice: 'Revisit NCERT chapter summaries & Formula Cheat-Sheets before attempting mixed papers.', nextTarget: 51, nextName: 'First Div (51%–75%)' },
                { id: 'developing', range: '51–75%', shortName: 'First Div', title: 'First Division Track (51%–75%)', col: '#f59e0b', bg: 'rgba(245,158,11,0.15)', border: 'rgba(245,158,11,0.45)', advice: 'Solid base. Practice weak chapters & NCERT examples to cross into Distinction (76%+).', nextTarget: 76, nextName: 'Distinction (76%–90%)' },
                { id: 'competitive', range: '76–90%', shortName: 'Distinction', title: 'Distinction Track (76%–90%)', col: '#38bdf8', bg: 'rgba(56,189,248,0.15)', border: 'rgba(56,189,248,0.45)', advice: 'Strong board readiness! Polish tricky definitions, diagrams & assertion MCQs for 95%+.', nextTarget: 91, nextName: 'Board Topper (>90%)' },
                { id: 'mastery', range: '>90%', shortName: 'Topper', title: '95%+ Board Topper Zone (>90%)', col: '#10b981', bg: 'rgba(16,185,129,0.15)', border: 'rgba(16,185,129,0.45)', advice: 'Board-topper accuracy! Stay sharp with sample papers and 3D NCERT Flashcards.', nextTarget: 100, nextName: '100% Perfect' }
            ],
            gk: [
                { id: 'critical', range: '≤50%', shortName: 'Starter', title: 'Starter Recall Zone (≤50%)', col: '#ef4444', bg: 'rgba(239,68,68,0.14)', border: 'rgba(239,68,68,0.45)', advice: 'Build core static GK memory with 3D Flashcards & daily 20-MCQ drills.', nextTarget: 51, nextName: 'Challenger (51%–75%)' },
                { id: 'developing', range: '51–75%', shortName: 'Challenger', title: 'Cutoff Challenger (51%–75%)', col: '#f59e0b', bg: 'rgba(245,158,11,0.15)', border: 'rgba(245,158,11,0.45)', advice: 'Good base! Strengthen weak GS topics (Polity, History, Economy) to cross 76%.', nextTarget: 76, nextName: 'Merit Zone (76%–90%)' },
                { id: 'competitive', range: '76–90%', shortName: 'Merit Zone', title: 'Merit / Selection Zone (76%–90%)', col: '#38bdf8', bg: 'rgba(56,189,248,0.15)', border: 'rgba(56,189,248,0.45)', advice: 'Competitive selection accuracy! Drill tricky static facts & PYQs to break 90%.', nextTarget: 91, nextName: 'Mastery (>90%)' },
                { id: 'mastery', range: '>90%', shortName: 'Mastery', title: 'Exam-Ready Mastery (>90%)', col: '#10b981', bg: 'rgba(16,185,129,0.15)', border: 'rgba(16,185,129,0.45)', advice: 'Outstanding GK precision! Maintain recall speed with Daily Quiz & 60s Blitz.', nextTarget: 100, nextName: '100% Perfect' }
            ]
        };

        const bands = bandDefsByExam[examType];
        const activeIdx = acc <= 50 ? 0 : (acc <= 75 ? 1 : (acc <= 90 ? 2 : 3));
        const active = bands[activeIdx];
        const deltaToNext = Math.max(0, active.nextTarget - acc);

        return {
            examType,
            cleanExam,
            accuracy: acc,
            bands,
            activeIdx,
            ...active,
            deltaToNext
        };
    }

    function buildExamAccuracyMeterHtml(categoryOrPath, accuracyPct, opts = {}) {
        const prof = getExamAccuracyProfile(categoryOrPath, accuracyPct);
        const compact = Boolean(opts.compact);
        const markerLeft = Math.min(98, Math.max(2, prof.accuracy));

        const bandsHtml = prof.bands.map((b, i) => `
            <div class="ad-tier-band ${i === prof.activeIdx ? 'active' : ''}" style="--band-col:${b.col}; --band-bg:${b.bg};">
                <div class="ad-tier-range">${b.range}</div>
                <div class="ad-tier-name">${window.escapeHtml(b.shortName)}</div>
            </div>
        `).join('');

        const gapChip = prof.deltaToNext > 0
            ? `<span style="font-size:10.5px; font-weight:800; color:${prof.col}; background:${prof.bg}; border:1px solid ${prof.border}; padding:2px 8px; border-radius:999px;">+${prof.deltaToNext}% to ${window.escapeHtml(prof.nextName)}</span>`
            : `<span style="font-size:10.5px; font-weight:800; color:#10b981; background:rgba(16,185,129,0.15); border:1px solid rgba(16,185,129,0.45); padding:2px 8px; border-radius:999px;">Peak Zone Unlocked</span>`;

        return `<div class="ad-tier-card" style="border-left:4px solid ${prof.col}; ${compact ? 'padding:12px 13px;' : ''}">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                <div>
                    <div style="font-size:10px; font-weight:900; color:${prof.col}; text-transform:uppercase; letter-spacing:0.5px;">${window.escapeHtml(prof.cleanExam)} Accuracy Level (${prof.range})</div>
                    <div style="font-size:${compact ? '14px' : '15.5px'}; font-weight:900; color:var(--text-primary); margin-top:2px;">${window.escapeHtml(prof.title)}</div>
                </div>
                ${gapChip}
            </div>

            <div class="ad-tier-grid">${bandsHtml}</div>

            <div class="ad-spectrum-wrap">
                <div class="ad-spectrum-rail">
                    <div class="ad-spectrum-seg-1"></div>
                    <div class="ad-spectrum-seg-2"></div>
                    <div class="ad-spectrum-seg-3"></div>
                    <div class="ad-spectrum-seg-4"></div>
                </div>
                <div class="ad-spectrum-marker" style="left:${markerLeft}%; --marker-col:${prof.col};" title="${prof.accuracy}% Accuracy"></div>
                <div class="ad-spectrum-ticks">
                    <span style="left:2%;">0%</span>
                    <span style="left:50%;">50%</span>
                    <span style="left:75%;">75%</span>
                    <span style="left:90%;">90%</span>
                    <span style="left:98%;">100%</span>
                </div>
            </div>

            <div style="font-size:11.5px; color:var(--text-secondary); line-height:1.5; margin-top:6px;">
                <b style="color:var(--text-primary);">Action Plan:</b> ${window.escapeHtml(prof.advice)}
            </div>
        </div>`;
    }

    function buildWhereToWorkVisualHtml(categoryOrPath, subjectList, extra = {}) {
        const scheme = extra.scheme || getExamMarkingScheme(categoryOrPath);
        const rawExam = String(categoryOrPath || '').split(' > ')[0].trim();
        const cleanExam = (typeof formatCleanTopicTitle === 'function' ? formatCleanTopicTitle(rawExam) : rawExam) || 'Exam';
        const safeCatJs = rawExam.replace(/'/g, "\\'");

        const sorted = Array.isArray(subjectList) ? [...subjectList].sort((a, b) => a.pct - b.pct) : [];
        const avgC = Number(extra.avgTimeCorrect) || 0;
        const avgW = Number(extra.avgTimeWrong) || 0;
        const wrongCount = Number(extra.wrongCount) || 0;

        // Speed & Negative-Marking Leak Diagnostic Pill
        let leakDiagHtml = '';
        const negLost = wrongCount * scheme.neg;
        if (wrongCount > 0 || (avgC > 0 && avgW > 0)) {
            let speedDiag = '';
            if (avgC > 0 && avgW > 0) {
                if (avgW < avgC - 4) speedDiag = `⚡ <b>Rushing Leak:</b> Wrong answers took ${avgW}s vs ${avgC}s on correct — pause 6–8s to re-read options.`;
                else if (avgW > avgC + 10) speedDiag = `🧠 <b>Concept Trap:</b> Wrong answers consumed ${avgW}s vs ${avgC}s on correct — flag &amp; skip sticky questions past 60s.`;
                else speedDiag = `⏱️ <b>Balanced Pacing:</b> ${avgC}s avg on correct vs ${avgW}s on wrong — focus purely on topic accuracy.`;
            }
            const negNote = scheme.hasNeg && negLost > 0
                ? `<span style="color:#ef4444; font-weight:800;">−${negLost} marks lost to negative marking</span>${speedDiag ? ' • ' : ''}`
                : '';
            if (negNote || speedDiag) {
                leakDiagHtml = `<div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-left:3.5px solid #f59e0b; border-radius:10px; padding:9px 11px; margin-bottom:10px; font-size:11.5px; color:var(--text-secondary); line-height:1.45;">${negNote}${speedDiag}</div>`;
            }
        }

        const totalSubjCount = Math.max(1, sorted.length);
        const rowsHtml = sorted.length > 0 ? sorted.map((s) => {
            const pct = Math.max(0, Math.min(100, Number(s.pct) || 0));
            let priorityLabel = 'Maintain (>90%)';
            let col = '#10b981';
            let targetPct = 95;
            let actionHint = 'Keep sharp with mixed timed mocks';

            if (pct <= 50) {
                priorityLabel = 'Fix First (≤50%)';
                col = '#ef4444';
                targetPct = 76;
                actionHint = `Raise +${Math.max(1, 76 - pct)}% via NCERT & Easy/Medium MCQs`;
            } else if (pct <= 75) {
                priorityLabel = 'Push to 76%+ (51–75%)';
                col = '#f59e0b';
                targetPct = 76;
                actionHint = `Need +${Math.max(1, 76 - pct)}% to enter Competitive Zone`;
            } else if (pct <= 90) {
                priorityLabel = 'Polish to >90% (76–90%)';
                col = '#38bdf8';
                targetPct = 91;
                actionHint = `Need +${Math.max(1, 91 - pct)}% for Top-Ranker Mastery`;
            }

            // Estimate exam-scale score gain if this subject rises from current pct to targetPct
            const subjPaperShare = Math.round(scheme.defaultPaper / totalSubjCount);
            const curScoreEst = Math.round(((pct / 100) * subjPaperShare) * scheme.pos - (((100 - pct) / 100) * subjPaperShare) * scheme.neg);
            const tgtScoreEst = Math.round(((Math.max(pct, targetPct) / 100) * subjPaperShare) * scheme.pos - (((100 - Math.max(pct, targetPct)) / 100) * subjPaperShare) * scheme.neg);
            const gainPts = Math.max(0, tgtScoreEst - curScoreEst);

            return `<div class="ad-wtw-row" style="--wtw-col:${col};">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                    <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap; min-width:0;">
                        <b style="font-size:13px; color:var(--text-primary);">${window.escapeHtml(s.name)}</b>
                        <span style="font-size:9.5px; font-weight:900; color:${col}; background:rgba(255,255,255,0.05); border:1px solid ${col}; padding:1px 7px; border-radius:999px;">${priorityLabel}</span>
                    </div>
                    <span style="font-size:12px; font-weight:900; color:${col};">${pct}% <span style="font-size:10.5px; color:var(--text-secondary); font-weight:700;">(${s.correct}/${s.attempts})</span></span>
                </div>

                <div class="ad-wtw-bar-track" title="Current ${pct}% vs Target ${targetPct}%">
                    ${targetPct > pct ? `<div class="ad-wtw-bar-target-gap" style="width:${targetPct}%;"></div>` : ''}
                    <div class="ad-wtw-bar-actual" style="width:${Math.max(3, pct)}%; background:${col};"></div>
                    <div class="ad-wtw-tick" style="left:50%;"></div>
                    <div class="ad-wtw-tick" style="left:75%;"></div>
                    <div class="ad-wtw-tick" style="left:90%;"></div>
                </div>

                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; font-size:11px;">
                    <span style="color:var(--text-secondary);">${actionHint}${gainPts > 0 ? ` • <b style="color:#10b981;">+${gainPts} pts potential</b>` : ''}</span>
                    <button type="button" onclick="if(typeof launchCustomStudioWithPreselection==='function') launchCustomStudioWithPreselection('${safeCatJs}')" style="background:transparent; border:1px solid ${col}; color:${col}; border-radius:7px; padding:3px 9px; font-size:10.5px; font-weight:800; cursor:pointer; font-family:inherit;">${pct <= 75 ? 'Fix Now →' : 'Practice →'}</button>
                </div>
            </div>`;
        }).join('') : `<div style="font-size:12px; color:var(--text-secondary); padding:8px 0;">Attempt chapter quizzes across subjects in ${window.escapeHtml(cleanExam)} to unlock your Subject Priority Matrix.</div>`;

        return `<div class="ad-top-bar">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:10px;">
                <div>
                    <div style="font-size:13px; font-weight:900; color:var(--text-primary);">🎯 Where to Work — Visual Priority Map</div>
                    <div style="font-size:11px; color:var(--text-secondary);">Sorted weakest-first • Dashed bar shows exact gap to next ${window.escapeHtml(cleanExam)} tier</div>
                </div>
                <span style="font-size:10px; font-weight:800; color:var(--text-muted-soft);">Ticks: 50% | 75% | 90%</span>
            </div>
            ${leakDiagHtml}
            ${rowsHtml}
        </div>`;
    }

    function buildPrecisionSvgTrajectoryHtml(trendArr) {
        const pts = Array.isArray(trendArr) && trendArr.length > 0 ? trendArr.slice(-10) : [100];
        const displayPts = pts.length === 1 ? [pts[0], pts[0]] : pts;
        const svgW = 330, svgH = 118, padLeft = 36, padRight = 16, padTop = 14, padBottom = 22;
        const plotW = svgW - padLeft - padRight, plotH = svgH - padTop - padBottom;

        const coords = displayPts.map((val, idx) => {
            const clamped = Math.min(100, Math.max(0, Number(val) || 0));
            return {
                x: Number((padLeft + (idx / Math.max(1, displayPts.length - 1)) * plotW).toFixed(1)),
                y: Number((padTop + (1 - clamped / 100) * plotH).toFixed(1)),
                val: Math.round(clamped)
            };
        });

        let pathD = `M ${coords[0].x} ${coords[0].y}`;
        for (let i = 0; i < coords.length - 1; i++) {
            const midX = ((coords[i].x + coords[i + 1].x) / 2).toFixed(1);
            pathD += ` C ${midX} ${coords[i].y}, ${midX} ${coords[i + 1].y}, ${coords[i + 1].x} ${coords[i + 1].y}`;
        }
        const areaD = `${pathD} L ${coords[coords.length - 1].x} ${padTop + plotH} L ${coords[0].x} ${padTop + plotH} Z`;
        const gridLines = [100, 90, 75, 50, 0].map((gVal) => {
            const gy = (padTop + (1 - gVal / 100) * plotH).toFixed(1);
            const gCol = gVal === 90 ? 'rgba(16,185,129,0.45)' : (gVal === 75 ? 'rgba(56,189,248,0.4)' : (gVal === 50 ? 'rgba(239,68,68,0.35)' : 'var(--border-subtle)'));
            return `<line x1="${padLeft}" y1="${gy}" x2="${svgW - padRight}" y2="${gy}" stroke="${gCol}" stroke-dasharray="3 3" stroke-width="1"/><text x="${padLeft - 7}" y="${Number(gy) + 3.5}" text-anchor="end" fill="var(--text-muted-soft)" font-size="9.5" font-weight="700">${gVal}%</text>`;
        }).join('');
        const dots = coords.map((c, i) => {
            const isFirst = i === 0, isLast = i === coords.length - 1;
            const showLbl = isFirst || isLast || (pts.length > 2 && i === Math.floor(coords.length / 2));
            return `<circle cx="${c.x}" cy="${c.y}" r="${isLast ? 4.5 : 3.5}" fill="${isLast ? 'var(--status-success)' : 'var(--accent-primary)'}" stroke="var(--bg-card)" stroke-width="1.8"/>${showLbl ? `<text x="${c.x}" y="${svgH - 4}" text-anchor="${isFirst ? 'start' : (isLast ? 'end' : 'middle')}" fill="${isLast ? 'var(--status-success)' : 'var(--text-secondary)'}" font-size="9" font-weight="800">${pts.length === 1 ? (isLast ? `Quiz 1 (${c.val}%)` : '') : `T${i + 1} (${c.val}%)`}</text>` : ''}`;
        }).join('');

        return `<svg viewBox="0 0 ${svgW} ${svgH}" style="width:100%; height:118px; display:block; overflow:visible;">
            <defs><linearGradient id="adTrajAreaGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#10b981" stop-opacity="0.3"/><stop offset="100%" stop-color="#10b981" stop-opacity="0"/></linearGradient></defs>
            ${gridLines}<path d="${areaD}" fill="url(#adTrajAreaGrad)"/><path d="${pathD}" fill="none" stroke="var(--accent-primary)" stroke-width="2.5" stroke-linecap="round"/>${dots}
        </svg>`;
    }

    function renderAnalyticsLiveSimulatorBox() {
        const mount = document.getElementById('adLiveSimulatorMount');
        if (!mount || !simState.lastData || !simState.lastScheme) return;

        const st = simState.lastData;
        const scheme = simState.lastScheme;
        const catClean = formatCleanTopicTitle(simState.lastCategory || 'Exam');
        const qTotal = simState.questions || scheme.defaultPaper;
        const maxMarks = qTotal * scheme.pos;
        const exactRatio = st.totalAttempted > 0 ? st.correctCount / st.totalAttempted : st.overallAccuracy / 100;
        const baseRight = Math.round(exactRatio * qTotal);
        const baseWrong = qTotal - baseRight;
        const baseScore = (baseRight * scheme.pos) - (baseWrong * scheme.neg);

        let projCorrect = baseRight, projWrong = baseWrong, projScore = baseScore, simAccPct = st.overallAccuracy;
        let simNote = `Based on your real ${st.correctCount}/${st.totalAttempted} (${st.overallAccuracy}%) accuracy on a ${qTotal}-question ${catClean} paper.`;

        if (simState.mode === 'BAND_DEV') {
            simAccPct = 65;
            projCorrect = Math.round(0.65 * qTotal);
            projWrong = qTotal - projCorrect;
            projScore = (projCorrect * scheme.pos) - (projWrong * scheme.neg);
            simNote = `Simulating 51%–75% Developing Tier (65%): turns ${Math.max(0, projCorrect - baseRight)} wrong answers right.`;
        } else if (simState.mode === 'BAND_COMP') {
            simAccPct = 83;
            projCorrect = Math.round(0.83 * qTotal);
            projWrong = qTotal - projCorrect;
            projScore = (projCorrect * scheme.pos) - (projWrong * scheme.neg);
            simNote = `Simulating 76%–90% Competitive Tier (83%): cuts ${Math.max(0, baseWrong - projWrong)} mistakes on a ${qTotal}-Q paper.`;
        } else if (simState.mode === 'BAND_MAST') {
            simAccPct = 94;
            projCorrect = Math.round(0.94 * qTotal);
            projWrong = qTotal - projCorrect;
            projScore = (projCorrect * scheme.pos) - (projWrong * scheme.neg);
            simNote = `Simulating >90% Top-Ranker Tier (94%): elite precision with only ${projWrong} errors in ${qTotal} MCQs.`;
        } else if (simState.mode === 'FIX_WRONG') {
            projWrong = Math.floor(baseWrong / 2);
            projCorrect = qTotal - projWrong;
            projScore = (projCorrect * scheme.pos) - (projWrong * scheme.neg);
            simAccPct = Math.round((projCorrect / Math.max(1, qTotal)) * 100);
            simNote = `Mistake Shield: cutting wrong guesses by 50% lifts your ${qTotal}-Q ${catClean} score from ${baseScore} → ${projScore} pts.`;
        }

        const projProf = getExamAccuracyProfile(simState.lastCategory, simAccPct);
        const scoreGain = projScore - baseScore;
        const negSaved = scheme.hasNeg ? Math.max(0, (baseWrong - projWrong) * scheme.neg) : 0;
        const baseBarPct = Math.min(100, Math.max(0, Math.round((Math.max(0, baseScore) / Math.max(1, maxMarks)) * 100)));
        const projBarPct = Math.min(100, Math.max(2, Math.round((Math.max(0, projScore) / Math.max(1, maxMarks)) * 100)));
        const gainBarLeft = Math.min(baseBarPct, projBarPct);
        const gainBarWidth = Math.max(0, projBarPct - baseBarPct);

        mount.innerHTML = `<div class="ad-sim-card">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:10px;">
                <span style="background:var(--status-warning-bg); color:var(--status-warning); border:1px solid var(--status-warning-border); padding:3px 9px; border-radius:999px; font-size:10px; font-weight:900;">🎛️ ${window.escapeHtml(catClean.toUpperCase())} TARGET-TIER SIMULATOR (${scheme.posLabel}/${scheme.negLabel})</span>
                <div style="display:flex; gap:4px;">${scheme.paperSizes.map((qNum) => `<button type="button" onclick="setAnalyticsLiveSimOption(null, ${qNum})" style="background:${qTotal === qNum ? 'var(--accent-primary)' : 'var(--bg-inset)'}; color:${qTotal === qNum ? 'var(--accent-on-primary)' : 'var(--text-secondary)'}; border:1px solid ${qTotal === qNum ? 'var(--accent-primary)' : 'var(--border-strong)'}; border-radius:6px; padding:3px 8px; font-size:10.5px; font-weight:800; cursor:pointer;">${qNum} Q</button>`).join('')}</div>
            </div>

            <div class="ad-sim-presets-grid">
                <button type="button" class="ad-sim-btn ${simState.mode === 'CURRENT' ? 'active' : ''}" style="--sim-col:#fdb813; --sim-bg:rgba(253,184,19,0.14);" onclick="setAnalyticsLiveSimOption('CURRENT', null)">Now (${st.overallAccuracy}%)</button>
                <button type="button" class="ad-sim-btn ${simState.mode === 'BAND_DEV' ? 'active' : ''}" style="--sim-col:#f59e0b; --sim-bg:rgba(245,158,11,0.15);" onclick="setAnalyticsLiveSimOption('BAND_DEV', null)">51–75%</button>
                <button type="button" class="ad-sim-btn ${simState.mode === 'BAND_COMP' ? 'active' : ''}" style="--sim-col:#38bdf8; --sim-bg:rgba(56,189,248,0.15);" onclick="setAnalyticsLiveSimOption('BAND_COMP', null)">76–90%</button>
                <button type="button" class="ad-sim-btn ${simState.mode === 'BAND_MAST' ? 'active' : ''}" style="--sim-col:#10b981; --sim-bg:rgba(16,185,129,0.15);" onclick="setAnalyticsLiveSimOption('BAND_MAST', null)">&gt;90%</button>
            </div>
            <button type="button" class="ad-sim-btn ${simState.mode === 'FIX_WRONG' ? 'active' : ''}" style="width:100%; margin-bottom:10px; --sim-col:#10b981; --sim-bg:rgba(16,185,129,0.15);" onclick="setAnalyticsLiveSimOption('FIX_WRONG', null)">🛡️ Mistake Shield Simulation (Cut Wrong Guesses by 50%)</button>

            <div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:10px; padding:11px 13px;">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:8px; margin-bottom:4px;">
                    <div>
                        <div style="font-size:9.5px; color:var(--text-secondary); font-weight:800; text-transform:uppercase;">PROJECTED ${qTotal}-Q SCORE • <span style="color:${projProf.col};">${window.escapeHtml(projProf.shortName)} (${projProf.range})</span></div>
                        <div style="display:flex; align-items:baseline; gap:6px; margin-top:2px;">
                            <span style="font-size:25px; font-weight:900; color:${projProf.col};">${projScore}</span>
                            <span style="font-size:12px; color:var(--text-secondary); font-weight:800;">/ ${maxMarks} pts</span>
                            ${scoreGain > 0 ? `<span style="background:var(--status-success-bg); color:var(--status-success); border:1px solid var(--status-success-border); padding:1px 7px; border-radius:999px; font-size:10.5px; font-weight:900;">↑ +${scoreGain} pts</span>` : ''}
                        </div>
                    </div>
                    <div style="text-align:right; font-size:11px; font-weight:800;">
                        <div><span style="color:var(--status-success);">${SVG_CHECK_GREEN} ${projCorrect}</span> • <span style="color:var(--status-danger);">${SVG_CROSS_RED} ${projWrong}</span></div>
                        ${negSaved > 0 ? `<div style="font-size:10px; color:#10b981; margin-top:2px;">+${negSaved} neg marks saved</div>` : ''}
                    </div>
                </div>

                <div class="ad-sim-stacked-bar">
                    <div class="ad-sim-bar-base" style="width:${Math.min(baseBarPct, projBarPct)}%;"></div>
                    ${gainBarWidth > 0 ? `<div class="ad-sim-bar-gain" style="left:${gainBarLeft}%; width:${gainBarWidth}%;"></div>` : ''}
                </div>

                <div style="font-size:11px; color:var(--text-secondary); line-height:1.4;">💡 ${window.escapeHtml(simNote)}</div>
            </div>
        </div>`;
    }

    function setAnalyticsLiveSimOption(mode, qCount) {
        if (mode) simState.mode = mode;
        if (qCount) simState.questions = Number(qCount);
        renderAnalyticsLiveSimulatorBox();
    }

    function drawAccuracyChart(dataPoints) {
        const canvas = document.getElementById('accuracyChart');
        if (!canvas || !Array.isArray(dataPoints) || dataPoints.length === 0) return;
        const ctx = canvas.getContext('2d');
        const w = (canvas.width = canvas.parentElement.clientWidth);
        const h = (canvas.height = 160);
        ctx.clearRect(0, 0, w, h);
        const pad = 20;
        const stepX = (w - pad * 2) / Math.max(1, dataPoints.length - 1);
        ctx.strokeStyle = '#1a2744'; ctx.lineWidth = 1;
        [0, 25, 50, 75, 100].forEach((val) => {
            const y = h - pad - (val / 100) * (h - pad * 2);
            ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(w - pad, y); ctx.stroke();
        });
        if (dataPoints.length > 1) {
            ctx.strokeStyle = '#fdb813'; ctx.lineWidth = 2; ctx.beginPath();
            dataPoints.forEach((val, i) => {
                const x = pad + i * stepX, y = h - pad - (val / 100) * (h - pad * 2);
                if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            });
            ctx.stroke();
        }
    }

    // ----------------------------------------------------------------------
    // 3. ANALYTICS SELECTION, DIAGNOSTIC DASHBOARD & LEADERBOARDS
    // ----------------------------------------------------------------------
    function renderProgressSelection() {
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const activeUser = window.currentUser || (typeof currentUser !== 'undefined' ? currentUser : null);
        if (!activeUser) {
            mc.innerHTML = `<div class="card page-transition" style="text-align:center; max-width:540px; margin:20px auto; padding:38px 24px;"><h2 style="margin:0 0 8px 0;">Sign In to View Personal Analytics</h2><p style="color:var(--text-secondary); font-size:14px; margin-bottom:22px;">Track exam-calibrated accuracy tiers, subject weak spots, pacing insights, and score simulations.</p><button class="mcqs-btn-gold" onclick="showAuthModal()">Sign In with Google</button></div>`;
            return;
        }
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = 'Home / Profile / Track Progress';
        syncRealStudentDiagnostics(false);

        const rootKeys = getLiveActiveExamCategories();
        const usedColors = new Set(), usedIcons = new Set();
        const cardsHtml = rootKeys.map((k, idx) => {
            const cleanKey = formatCleanTopicTitle(k);
            const topicType = typeof customTopicTypes !== 'undefined' ? customTopicTypes[k] : null;
            const th = getAutoTopicTheme(cleanKey, topicType && typeof topicType === 'object' ? topicType.icon : null, idx, usedColors, '📊', usedIcons, k);
            const st = diagnosticsCache.byExam[k] || computeExamStatsFromRealSources(k, diagnosticsCache.rawFirestoreDocs || []);
            const prof = getExamAccuracyProfile(k, st.overallAccuracy);
            return `<div class="mcqs-modern-subtopic-card" style="--topic-color:${th.c};" onclick="window.location.hash='#/progress/${encodeURIComponent(k)}'">
                <div>
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:12px;">
                        <div style="display:flex; align-items:center; gap:12px;">
                            <div style="width:42px; height:42px; border-radius:10px; background:var(--bg-elevated); border:1px solid var(--border-subtle); color:${th.c}; display:flex; align-items:center; justify-content:center; font-size:20px;">${th.i === 'NONE' ? '📊' : th.i}</div>
                            <div><div style="font-size:16.5px; font-weight:800;">${window.escapeHtml(cleanKey)} Analytics</div><div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;">${st.hasRealData ? `${st.quizzesPlayed} Quizzes • ${st.totalAttempted} MCQs • ${window.escapeHtml(prof.shortName)}` : '0 Quizzes Attempted Yet'}</div></div>
                        </div>
                        ${st.hasRealData ? `<span style="background:${prof.bg}; color:${prof.col}; border:1px solid ${prof.border}; font-size:11px; font-weight:800; padding:3px 9px; border-radius:999px; white-space:nowrap;">${st.overallAccuracy}% (${prof.range})</span>` : `<span style="background:var(--bg-inset); color:var(--text-secondary); font-size:10.5px; font-weight:700; padding:3px 9px; border-radius:999px;">Ready</span>`}
                    </div>
                </div>
                <div style="display:flex; justify-content:space-between; border-top:1px solid var(--border-subtle); padding-top:10px; margin-top:8px; font-size:12px; font-weight:800; color:${th.c};"><span>Open Diagnostic Report</span><span>&rarr;</span></div>
            </div>`;
        }).join('');

        mc.innerHTML = `<div class="page-transition">
            <div class="mcqs-inner-command-header">
                <div class="mcqs-crumb-bar"><span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span><span style="color:var(--text-muted-soft);">›</span><span class="mcqs-crumb-pill active">📊 Analytics</span></div>
                <h1 style="margin:0; font-size:clamp(20px, 2.5vw, 26px); font-weight:900;">Select Exam Analytics Dashboard</h1>
                <p style="margin:4px 0 0 0; font-size:13px; color:var(--text-secondary);">Inspect exam-specific accuracy tiers (≤50%, 51–75%, 76–90%, &gt;90%), Where-to-Work priority maps, and score simulations.</p>
            </div>
            <div class="mcqs-inner-subtopics-grid">${cardsHtml}</div>
        </div>`;
    }

    async function renderProgressDashboard(category) {
        const activeUser = window.currentUser || (typeof currentUser !== 'undefined' ? currentUser : null);
        if (!activeUser) { renderProgressSelection(); return; }

        const displayCategory = formatCleanTopicTitle(category);
        const safeCatJs = category.replace(/'/g, "\\'");
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = `Home / Profile / Progress / ${displayCategory}`;

        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        mc.innerHTML = window.McqsSkeleton ? window.McqsSkeleton.dashboard(displayCategory + ' Diagnostics') : `<div class="ad-top-bar">Loading...</div>`;

        try {
            const snap = await db.collection('leaderboards').where('userId', '==', activeUser.uid).get();
            const tempDocs = [];
            snap.forEach((doc) => tempDocs.push(doc.data()));
            tempDocs.sort((a, b) => (a.timestamp?.toMillis() || 0) - (b.timestamp?.toMillis() || 0));

            const st = computeExamStatsFromRealSources(category, tempDocs);
            const exams = getLiveActiveExamCategories();
            const examTabsHtml = exams.map((ex) => `<button type="button" class="sa-cat-tab-btn ${ex === category ? 'active' : ''}" onclick="window.location.hash='#/progress/${encodeURIComponent(ex)}'">${window.escapeHtml(formatCleanTopicTitle(ex))}</button>`).join('');

            if (!st.hasRealData) {
                mc.innerHTML = `<div class="ad-compact-shell page-transition">
                    <div class="ad-top-bar"><div class="sa-cat-tabs-row">${examTabsHtml}</div><h2 style="margin:4px 0 0 0; font-size:18px; font-weight:900;">${window.escapeHtml(displayCategory)} Diagnostics</h2></div>
                    <div class="ad-top-bar" style="text-align:center; padding:32px 18px;"><h3 style="margin:0 0 6px 0;">No ${window.escapeHtml(displayCategory)} Quizzes Completed Yet</h3><p style="color:var(--text-secondary); font-size:13px; margin:0 0 18px 0;">Complete 1 quiz to activate your 4-tier accuracy meter, Where-to-Work map, and target-tier simulator.</p><button class="mcqs-btn-gold" onclick="jumpToSection(['${safeCatJs}'])">Start First ${window.escapeHtml(displayCategory)} Quiz</button></div>
                </div>`;
                return;
            }

            const scheme = getExamMarkingScheme(category, st);
            const accProfile = getExamAccuracyProfile(category, st.overallAccuracy);
            simState.lastData = st;
            simState.lastCategory = category;
            simState.lastScheme = scheme;
            simState.questions = scheme.defaultPaper;
            simState.mode = 'CURRENT';

            const maxAttemptedMarks = st.totalAttempted * scheme.pos;
            const ringCircum = 238;
            const ringOffset = Math.round(ringCircum - (st.overallAccuracy / 100) * ringCircum);
            const ringColor = accProfile.col;

            const accuracyMeterHtml = buildExamAccuracyMeterHtml(category, st.overallAccuracy);
            const whereToWorkHtml = buildWhereToWorkVisualHtml(category, st.subjectList, {
                scheme,
                avgTimeCorrect: st.avgTimeCorrect,
                avgTimeWrong: st.avgTimeWrong,
                wrongCount: st.wrongCount
            });

            mc.innerHTML = `<div class="ad-compact-shell page-transition">
                <div class="ad-top-bar">
                    <div class="mcqs-crumb-bar" style="margin-bottom:8px;"><span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span><span style="color:var(--text-muted-soft);">›</span><span class="mcqs-crumb-pill" onclick="window.location.hash='#/progress'">📊 Analytics</span><span style="color:var(--text-muted-soft);">›</span><span class="mcqs-crumb-pill active">${window.escapeHtml(displayCategory)}</span></div>
                    <div class="sa-cat-tabs-row" style="padding-bottom:8px; margin-bottom:8px; border-bottom:1px solid var(--border-subtle);">${examTabsHtml}</div>
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                        <div>
                            <h1 style="margin:0; font-size:18px; font-weight:900;">${window.escapeHtml(displayCategory)} Diagnostic Center</h1>
                            <div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;"><b>${st.quizzesPlayed} Quiz${st.quizzesPlayed === 1 ? '' : 'zes'}</b> • <b>${st.totalAttempted} MCQs</b> (${scheme.schemeBadge})</div>
                        </div>
                        <div class="ad-header-actions">
                            <button type="button" class="mcqs-btn-gold" onclick="if(typeof launchCustomStudioWithPreselection==='function') launchCustomStudioWithPreselection('${safeCatJs}')" style="padding:8px 13px; font-size:12px;">Custom Mock &rarr;</button>
                            <button type="button" class="mcqs-btn-glass" onclick="window.location.hash='#/board/${encodeURIComponent(category)}'" style="padding:8px 12px; font-size:12px;">Rank Board</button>
                        </div>
                    </div>
                </div>

                <!-- TELEMETRY HERO WITH FIXED SPACED KPI TILES -->
                <div class="ad-telemetry-hero">
                    <div class="ad-ring-box">
                        <svg width="96" height="96" viewBox="0 0 96 96" style="transform:rotate(-90deg);"><circle cx="48" cy="48" r="38" fill="none" stroke="var(--bg-track)" stroke-width="8"/><circle cx="48" cy="48" r="38" fill="none" stroke="${ringColor}" stroke-width="8" stroke-dasharray="${ringCircum}" stroke-dashoffset="${ringOffset}" stroke-linecap="round"/></svg>
                        <div style="position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center;">
                            <span style="font-size:20px; font-weight:900; line-height:1;">${st.overallAccuracy}%</span>
                            <span style="font-size:9px; font-weight:900; color:${ringColor}; text-transform:uppercase; margin-top:3px;">${window.escapeHtml(accProfile.shortName)}</span>
                        </div>
                    </div>
                    <div class="ad-kpi-quad-grid">
                        <div class="ad-kpi-mini-pill">
                            <span style="font-size:9.5px; font-weight:800; color:var(--text-secondary); text-transform:uppercase; letter-spacing:0.3px;">Net Score</span>
                            <span style="font-size:20px; font-weight:900; color:var(--status-warning); line-height:1.1;">${st.totalScore} <small style="font-size:10.5px; color:var(--text-secondary); font-weight:700;">/ ${maxAttemptedMarks}</small></span>
                        </div>
                        <div class="ad-kpi-mini-pill">
                            <span style="font-size:9.5px; font-weight:800; color:var(--text-secondary); text-transform:uppercase; letter-spacing:0.3px;">Attempted</span>
                            <span style="font-size:20px; font-weight:900; color:var(--status-info); line-height:1.1;">${st.totalAttempted}</span>
                        </div>
                        <div class="ad-kpi-mini-pill">
                            <span style="font-size:9.5px; font-weight:800; color:var(--text-secondary); text-transform:uppercase; letter-spacing:0.3px;">Correct (${scheme.posLabel})</span>
                            <span style="font-size:19px; font-weight:900; color:var(--status-success); display:inline-flex; align-items:center; gap:5px; line-height:1.1;">${SVG_CHECK_GREEN} ${st.correctCount}</span>
                        </div>
                        <div class="ad-kpi-mini-pill">
                            <span style="font-size:9.5px; font-weight:800; color:var(--text-secondary); text-transform:uppercase; letter-spacing:0.3px;">Wrong (${scheme.negLabel})</span>
                            <span style="font-size:19px; font-weight:900; color:var(--status-danger); display:inline-flex; align-items:center; gap:5px; line-height:1.1;">${SVG_CROSS_RED} ${st.wrongCount}</span>
                        </div>
                    </div>
                </div>

                <!-- EXAM-SPECIFIC 4-TIER ACCURACY SPECTRUM (<=50%, 51-75%, 76-90%, >90%) -->
                ${accuracyMeterHtml}

                <!-- VISUAL "WHERE TO WORK" SUBJECT PRIORITY & GAP SIMULATION -->
                ${whereToWorkHtml}

                <!-- INTERACTIVE TARGET-TIER SCORE SIMULATOR -->
                <div id="adLiveSimulatorMount"></div>

                <!-- SPEED RADAR + ACCURACY TRAJECTORY -->
                <div class="ad-split-row">
                    <div class="ad-top-bar">
                        <div style="font-size:12.5px; font-weight:800; margin-bottom:8px;">⏱️ Speed-vs-Accuracy Radar</div>
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                            <div style="background:var(--status-success-bg); border:1px solid var(--status-success-border); border-radius:10px; padding:10px 8px; text-align:center;"><div style="font-size:19px; font-weight:900; color:var(--status-success);">${st.avgTimeCorrect}s</div><div style="font-size:10px; font-weight:700; color:var(--text-secondary); margin-top:2px;">Avg Correct</div></div>
                            <div style="background:var(--status-danger-bg); border:1px solid var(--status-danger-border); border-radius:10px; padding:10px 8px; text-align:center;"><div style="font-size:19px; font-weight:900; color:var(--status-danger);">${st.avgTimeWrong}s</div><div style="font-size:10px; font-weight:700; color:var(--text-secondary); margin-top:2px;">Avg Wrong</div></div>
                        </div>
                    </div>
                    <div class="ad-top-bar">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;"><span style="font-size:12.5px; font-weight:800;">📈 Accuracy Trajectory</span><span style="background:${accProfile.bg}; color:${accProfile.col}; border:1px solid ${accProfile.border}; padding:2px 8px; border-radius:999px; font-size:10px; font-weight:900;">Now: ${st.overallAccuracy}%</span></div>
                        <div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:10px; padding:10px 8px 6px 6px;">${buildPrecisionSvgTrajectoryHtml(st.recentTrend)}</div>
                    </div>
                </div>
            </div>`;
            renderAnalyticsLiveSimulatorBox();
        } catch (e) {
            mc.innerHTML = `<div class="card"><p style="color:var(--status-danger);">Error loading analytics: ${window.escapeHtml(e.message)}</p></div>`;
        }
    }

    function renderLeaderboardOptions() {
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = 'Home / Leaderboard';
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;

        const activeUser = window.currentUser || (typeof currentUser !== 'undefined' ? currentUser : null);
        if (!activeUser) {
            mc.innerHTML = `<div class="card page-transition" style="text-align:center; max-width:520px; margin:20px auto; padding:42px 24px;"><h2 style="margin:0 0 8px 0;">Sign In to View All-India Leaderboards</h2><p style="color:var(--text-secondary); font-size:14px; margin-bottom:24px;">Only signed-in aspirants with at least <b>100 MCQs attempted</b> in a category can unlock national rankings.</p><button class="mcqs-btn-gold" onclick="showAuthModal()">Sign In with Google</button></div>`;
            return;
        }

        syncRealStudentDiagnostics(false);
        const rootKeys = getLiveActiveExamCategories();
        const usedColors = new Set(), usedIcons = new Set();
        const cardsHtml = rootKeys.map((k, idx) => {
            const cleanKey = formatCleanTopicTitle(k);
            const topicType = typeof customTopicTypes !== 'undefined' ? customTopicTypes[k] : null;
            const th = getAutoTopicTheme(cleanKey, topicType && typeof topicType === 'object' ? topicType.icon : null, idx, usedColors, '🏆', usedIcons, k);
            const attempted = (diagnosticsCache.byExam[k] && diagnosticsCache.byExam[k].totalAttempted) || 0;
            const pct = Math.min(100, Math.round((attempted / 100) * 100));
            const unlocked = attempted >= 100;
            return `<div class="mcqs-modern-subtopic-card" style="--topic-color:${th.c};" onclick="window.location.hash='#/board/${encodeURIComponent(k)}'">
                <div>
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:12px;">
                        <div style="display:flex; align-items:center; gap:12px;">
                            <div style="width:42px; height:42px; border-radius:10px; background:var(--bg-elevated); border:1px solid var(--border-subtle); color:${th.c}; display:flex; align-items:center; justify-content:center; font-size:20px;">${th.i === 'NONE' ? '🏆' : th.i}</div>
                            <div><div style="font-size:16.5px; font-weight:800;">${window.escapeHtml(cleanKey)} Leaderboard</div><div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;">100-MCQ Qualification Benchmark</div></div>
                        </div>
                        ${unlocked ? `<span style="background:var(--status-success-bg); color:var(--status-success); border:1px solid var(--status-success-border); font-size:10.5px; font-weight:800; padding:3px 9px; border-radius:999px;">Unlocked</span>` : `<span style="background:var(--status-warning-bg); color:var(--status-warning); border:1px solid var(--status-warning-border); font-size:10.5px; font-weight:800; padding:3px 9px; border-radius:999px;">${attempted}/100 MCQs</span>`}
                    </div>
                    <div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:10px; padding:9px 11px;">
                        <div style="display:flex; justify-content:space-between; font-size:11px; font-weight:700; margin-bottom:5px;"><span style="color:var(--text-secondary);">Eligibility Progress</span><span style="color:${unlocked ? 'var(--status-success)' : 'var(--status-warning)'};">${pct}%</span></div>
                        <div style="width:100%; height:6px; background:var(--bg-track); border-radius:3px; overflow:hidden;"><div style="width:${pct}%; height:100%; background:${unlocked ? 'var(--status-success)' : 'var(--accent-primary)'};"></div></div>
                    </div>
                </div>
                <div style="display:flex; justify-content:space-between; border-top:1px solid var(--border-subtle); padding-top:10px; margin-top:12px; font-size:12px; font-weight:800; color:${th.c};"><span>${unlocked ? 'View National Rankings' : `Solve ${Math.max(0, 100 - attempted)} More MCQs`}</span><span>&rarr;</span></div>
            </div>`;
        }).join('');

        mc.innerHTML = `<div class="page-transition">
            <div class="mcqs-inner-command-header">
                <div class="mcqs-crumb-bar"><span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span><span style="color:var(--text-muted-soft);">›</span><span class="mcqs-crumb-pill active">🏆 Leaderboards</span></div>
                <h1 style="margin:0; font-size:clamp(20px, 2.5vw, 26px); font-weight:900;">All-India Exam Leaderboards</h1>
                <p style="margin:4px 0 0 0; font-size:13px; color:var(--text-secondary);">Complete 100+ MCQs in any exam category to unlock your live national rank.</p>
            </div>
            <div class="mcqs-inner-subtopics-grid">${cardsHtml}</div>
        </div>`;
    }

    async function fetchLiveLeaderboard(category) {
        const mc = document.getElementById('dynamic-content');
        const cleanCategory = formatCleanTopicTitle(category);
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = `Home / Leaderboard / ${cleanCategory}`;

        const activeUser = window.currentUser || (typeof currentUser !== 'undefined' ? currentUser : null);
        if (!activeUser) { renderLeaderboardOptions(); return; }

        mc.innerHTML = window.McqsSkeleton ? window.McqsSkeleton.leaderboard(cleanCategory + ' Leaderboard') : `<div class="card">Loading...</div>`;

        try {
            const CACHE_KEY = `mcqs_lb_cache_v2_${category}`;
            let allProfiles = null, myProfile = null;
            try {
                const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
                if (cached && cached.savedAt && (Date.now() - cached.savedAt) < 300000 && Array.isArray(cached.profiles)) {
                    allProfiles = cached.profiles;
                    myProfile = cached.myProfile || allProfiles.find((u) => u.userId === activeUser.uid) || null;
                }
            } catch (e) {}

            if (!allProfiles) {
                try {
                    const mySnap = await db.collection('leaderboard_profiles').doc(`${encodeURIComponent(category)}__${activeUser.uid}`).get();
                    if (mySnap.exists && mySnap.data()) myProfile = mySnap.data();
                } catch (e) {}

                let snap;
                try {
                    snap = await db.collection('leaderboard_profiles').where('examCategory', '==', category).orderBy('totalScore', 'desc').limit(50).get();
                } catch (idxErr) {
                    snap = await db.collection('leaderboard_profiles').where('examCategory', '==', category).limit(120).get();
                }

                allProfiles = [];
                snap.forEach((doc) => {
                    const d = doc.data();
                    if (!d.userId) return;
                    const totalAttempted = Number(d.totalAttempted) || 0;
                    const totalCorrect = Number(d.totalCorrect) || 0;
                    const pObj = {
                        userId: d.userId,
                        userName: d.userName || 'Student',
                        totalScore: Number(d.totalScore) || 0,
                        totalAttempted,
                        totalCorrect,
                        quizzesPlayed: Number(d.totalQuizzes) || 1,
                        overallAccuracy: totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0
                    };
                    allProfiles.push(pObj);
                    if (d.userId === activeUser.uid) myProfile = pObj;
                });
                try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ profiles: allProfiles, myProfile, savedAt: Date.now() })); } catch (e) {}
            }

            const crumbBar = `<div class="mcqs-crumb-bar" style="margin-bottom:14px;"><span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span><span style="color:var(--text-muted-soft);">›</span><span class="mcqs-crumb-pill" onclick="window.location.hash='#/leaderboard'">🏆 Leaderboards</span><span style="color:var(--text-muted-soft);">›</span><span class="mcqs-crumb-pill active">${window.escapeHtml(cleanCategory)}</span></div>`;
            const myAttempted = Number(myProfile?.totalAttempted) || 0;

            if (myAttempted < 100) {
                const remaining = Math.max(0, 100 - myAttempted);
                const pct = Math.min(100, Math.round((myAttempted / 100) * 100));
                const safeCat = category.replace(/'/g, "\\'");
                mc.innerHTML = `<div class="card page-transition" style="text-align:center; padding:32px 22px; max-width:560px; margin:0 auto;">
                    ${crumbBar}
                    <h2 class="section-title" style="justify-content:center;">${window.escapeHtml(cleanCategory)} Leaderboard Locked</h2>
                    <p style="color:var(--text-secondary); font-size:14px; margin-bottom:20px;">Attempt at least <b>100 MCQs</b> in this category to unlock your official rank.</p>
                    <div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:10px; padding:16px; margin-bottom:20px; text-align:left;">
                        <div style="display:flex; justify-content:space-between; font-size:13px; font-weight:700; margin-bottom:8px;"><span>Your Progress</span><span style="color:var(--status-warning);">${myAttempted} / 100 MCQs</span></div>
                        <div style="width:100%; background:var(--bg-track); height:8px; border-radius:4px; overflow:hidden;"><div style="width:${pct}%; background:var(--accent-primary); height:100%;"></div></div>
                        <div style="font-size:12px; color:var(--text-secondary); margin-top:8px;">Attempt <b>${remaining} more MCQ${remaining === 1 ? '' : 's'}</b> to unlock.</div>
                    </div>
                    <button class="mcqs-btn-gold" onclick="jumpToSection(['${safeCat}'])">Practice ${window.escapeHtml(cleanCategory)} Now</button>
                </div>`;
                return;
            }

            const qualified = allProfiles.filter((u) => u.totalAttempted >= 100).sort((a, b) => (b.totalScore - a.totalScore) || (b.overallAccuracy - a.overallAccuracy));
            const myRankIdx = qualified.findIndex((u) => u.userId === activeUser.uid);
            const myRankLabel = myRankIdx >= 0 ? `#${myRankIdx + 1}` : 'Top 50+';

            const rowsHtml = qualified.slice(0, 20).map((r, idx) => {
                const rankBadge = idx === 0 ? '🥇' : (idx === 1 ? '🥈' : (idx === 2 ? '🥉' : `#${idx + 1}`));
                const isMe = r.userId === activeUser.uid;
                const rProf = getExamAccuracyProfile(category, r.overallAccuracy);
                return `<div style="display:flex; align-items:center; justify-content:space-between; background:${isMe ? 'var(--accent-soft)' : 'var(--bg-elevated)'}; border:1px solid ${isMe ? 'var(--accent-primary)' : 'var(--border-subtle)'}; padding:13px 16px; border-radius:10px; margin-bottom:9px; gap:10px;">
                    <div style="display:flex; align-items:center; gap:12px;">
                        <span style="font-size:16px; font-weight:800; min-width:30px; text-align:center; color:var(--status-warning);">${rankBadge}</span>
                        <div>
                            <div style="font-weight:700; font-size:14.5px;">${window.escapeHtml(r.userName)} ${isMe ? '<span style="font-size:11px; color:var(--accent-primary);">(You)</span>' : ''}</div>
                            <div style="font-size:11px; color:var(--text-secondary);">${r.totalAttempted} MCQs • ${r.quizzesPlayed} Quiz${r.quizzesPlayed > 1 ? 'zes' : ''} • <span style="color:${rProf.col}; font-weight:700;">${r.overallAccuracy}% (${rProf.shortName})</span></div>
                        </div>
                    </div>
                    <div style="text-align:right;"><div style="font-size:17px; font-weight:800; color:var(--status-success);">${r.totalScore} pts</div><div style="font-size:11px; color:${rProf.col}; font-weight:700;">${r.overallAccuracy}%</div></div>
                </div>`;
            }).join('');

            mc.innerHTML = `<div class="card page-transition">
                ${crumbBar}
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
                    <h2 class="section-title" style="margin:0;">${window.escapeHtml(cleanCategory)} Top Performers</h2>
                    <span class="badge-path">Your Rank: ${myRankLabel} (${myAttempted} MCQs)</span>
                </div>
                <div>${rowsHtml}</div>
            </div>`;
        } catch (e) {
            mc.innerHTML = `<div class="card"><h2 class="section-title">Error</h2><p style="color:var(--status-danger);">${window.escapeHtml(e.message)}</p></div>`;
        }
    }

    window.getLiveActiveExamCategories = getLiveActiveExamCategories;
    window.getDirectChildrenOfPath = getDirectChildrenOfPath;
    window.getLivePlatformInventory = getLivePlatformInventory;
    window.realStudentDiagnosticsCache = diagnosticsCache;
    window.readLocalTopicProgressForCurrentUser = readLocalTopicProgressForCurrentUser;
    window.getRealStatsForPathPrefix = getRealStatsForPathPrefix;
    window.computeExamStatsFromRealSources = computeExamStatsFromRealSources;
    window.syncRealStudentDiagnostics = syncRealStudentDiagnostics;
    window.getExamMarkingScheme = getExamMarkingScheme;
    window.getExamAccuracyProfile = getExamAccuracyProfile;
    window.buildExamAccuracyMeterHtml = buildExamAccuracyMeterHtml;
    window.buildWhereToWorkVisualHtml = buildWhereToWorkVisualHtml;
    window.drawAccuracyChart = drawAccuracyChart;
    window.setAnalyticsLiveSimOption = setAnalyticsLiveSimOption;

    window._renderProgressSelection = renderProgressSelection;
    window._renderProgressDashboard = renderProgressDashboard;
    window._renderLeaderboardOptions = renderLeaderboardOptions;
    window.fetchLiveLeaderboard = fetchLiveLeaderboard;

    window.McqsAnalytics = {
        __version: 'P1.3.0',
        cache: diagnosticsCache,
        getLiveActiveExamCategories,
        getDirectChildrenOfPath,
        getLivePlatformInventory,
        syncRealStudentDiagnostics,
        getExamAccuracyProfile,
        buildExamAccuracyMeterHtml,
        buildWhereToWorkVisualHtml,
        renderProgressSelection,
        renderProgressDashboard,
        renderLeaderboardOptions,
        fetchLiveLeaderboard
    };
})();