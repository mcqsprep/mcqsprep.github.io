// ==========================================================================
// MCQsPrep ANALYTICS & LEADERBOARDS MODULE (js/analytics-view.js)
// Milestone P1 (Part 2A): Platform Inventory, Real Student Diagnostics,
// Marking Scheme Detector, SVG Trajectory, Score Simulator & Leaderboards
// ==========================================================================
(function initMcqsAnalyticsViewModule() {
    if (window.McqsAnalytics && window.McqsAnalytics.__version === 'P1.2.0') return;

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
                totalScore += (cArr.length * 4) - wArr.length;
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
                return { name: k, attempts: s.attempts, correct: s.correct, pct, isWeak: pct < 50 };
            })
            .sort((a, b) => b.pct - a.pct);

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
    // 2. MARKING SCHEME, SVG TRAJECTORY & LIVE SCORE SIMULATOR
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
        const gridLines = [100, 75, 50, 25, 0].map((gVal) => {
            const gy = (padTop + (1 - gVal / 100) * plotH).toFixed(1);
            return `<line x1="${padLeft}" y1="${gy}" x2="${svgW - padRight}" y2="${gy}" stroke="var(--border-subtle)" stroke-dasharray="3 3" stroke-width="1"/><text x="${padLeft - 7}" y="${Number(gy) + 3.5}" text-anchor="end" fill="var(--text-muted-soft)" font-size="9.5" font-weight="700">${gVal}%</text>`;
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

        let projCorrect = baseRight, projWrong = baseWrong, projScore = baseScore;
        let simNote = `Based on your real ${st.correctCount}/${st.totalAttempted} (${st.overallAccuracy}%) accuracy on a ${qTotal}-question ${catClean} paper.`;
        if (simState.mode === 'FIX_WRONG') {
            projWrong = Math.floor(baseWrong / 2);
            projCorrect = qTotal - projWrong;
            projScore = (projCorrect * scheme.pos) - (projWrong * scheme.neg);
            simNote = `Fixing 50% of wrong answers lifts your ${qTotal}-Q ${catClean} score from ${baseScore} → ${projScore} pts.`;
        } else if (simState.mode === 'FULL_TARGET') {
            projCorrect = qTotal; projWrong = 0; projScore = maxMarks;
            simNote = `100% Mastery Target yields ${maxMarks} / ${maxMarks} pts.`;
        }

        const scoreGain = Math.max(0, projScore - baseScore);
        const barPct = Math.min(100, Math.max(4, Math.round((Math.max(0, projScore) / Math.max(1, maxMarks)) * 100)));

        mount.innerHTML = `<div class="ad-sim-card">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
                <span style="background:var(--status-warning-bg); color:var(--status-warning); border:1px solid var(--status-warning-border); padding:2px 9px; border-radius:999px; font-size:10px; font-weight:900;">🎛️ LIVE ${window.escapeHtml(catClean.toUpperCase())} SCORE SIMULATOR (${scheme.posLabel}/${scheme.negLabel})</span>
                <div style="display:flex; gap:4px;">${scheme.paperSizes.map((qNum) => `<button type="button" onclick="setAnalyticsLiveSimOption(null, ${qNum})" style="background:${qTotal === qNum ? 'var(--accent-primary)' : 'var(--bg-inset)'}; color:${qTotal === qNum ? 'var(--accent-on-primary)' : 'var(--text-secondary)'}; border:1px solid ${qTotal === qNum ? 'var(--accent-primary)' : 'var(--border-strong)'}; border-radius:6px; padding:2px 7px; font-size:10px; font-weight:800; cursor:pointer;">${qNum} Q</button>`).join('')}</div>
            </div>
            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; margin-bottom:10px;">
                <button type="button" onclick="setAnalyticsLiveSimOption('CURRENT', null)" style="background:${simState.mode === 'CURRENT' ? 'var(--status-info-bg)' : 'var(--bg-inset)'}; color:${simState.mode === 'CURRENT' ? 'var(--status-info)' : 'var(--text-secondary)'}; border:1px solid ${simState.mode === 'CURRENT' ? 'var(--status-info-border)' : 'var(--border-subtle)'}; border-radius:8px; padding:6px 4px; font-size:10.5px; font-weight:800; cursor:pointer;">📊 Current (${st.overallAccuracy}%)</button>
                <button type="button" onclick="setAnalyticsLiveSimOption('FIX_WRONG', null)" style="background:${simState.mode === 'FIX_WRONG' ? 'var(--status-success-bg)' : 'var(--bg-inset)'}; color:${simState.mode === 'FIX_WRONG' ? 'var(--status-success)' : 'var(--text-secondary)'}; border:1px solid ${simState.mode === 'FIX_WRONG' ? 'var(--status-success-border)' : 'var(--border-subtle)'}; border-radius:8px; padding:6px 4px; font-size:10.5px; font-weight:800; cursor:pointer;">🛡️ Mistake Shield</button>
                <button type="button" onclick="setAnalyticsLiveSimOption('FULL_TARGET', null)" style="background:${simState.mode === 'FULL_TARGET' ? 'var(--status-warning-bg)' : 'var(--bg-inset)'}; color:${simState.mode === 'FULL_TARGET' ? 'var(--status-warning)' : 'var(--text-secondary)'}; border:1px solid ${simState.mode === 'FULL_TARGET' ? 'var(--status-warning-border)' : 'var(--border-subtle)'}; border-radius:8px; padding:6px 4px; font-size:10.5px; font-weight:800; cursor:pointer;">🎯 100% Target</button>
            </div>
            <div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:10px; padding:10px 12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
                    <div>
                        <div style="font-size:9.5px; color:var(--text-secondary); font-weight:800; text-transform:uppercase;">PROJECTED ${qTotal}-Q SCORE</div>
                        <div style="display:flex; align-items:baseline; gap:6px;"><span style="font-size:24px; font-weight:900; color:var(--status-warning);">${projScore}</span><span style="font-size:11.5px; color:var(--text-secondary); font-weight:800;">/ ${maxMarks} pts</span>${scoreGain > 0 ? `<span style="background:var(--status-success-bg); color:var(--status-success); padding:1px 6px; border-radius:5px; font-size:10px; font-weight:900;">↑ +${scoreGain}</span>` : ''}</div>
                    </div>
                    <div style="text-align:right; font-size:10.5px; font-weight:800;"><span style="color:var(--status-success);">${SVG_CHECK_GREEN} ${projCorrect}</span> • <span style="color:var(--status-danger);">${SVG_CROSS_RED} ${projWrong}</span></div>
                </div>
                <div style="width:100%; height:6px; background:var(--bg-track); border-radius:3px; overflow:hidden; margin-bottom:6px;"><div style="width:${barPct}%; height:100%; background:linear-gradient(90deg, var(--accent-primary), var(--status-success));"></div></div>
                <div style="font-size:10.5px; color:var(--text-secondary); line-height:1.35;">💡 ${window.escapeHtml(simNote)}</div>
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
            mc.innerHTML = `<div class="card page-transition" style="text-align:center; max-width:540px; margin:20px auto; padding:38px 24px;"><h2 style="margin:0 0 8px 0;">Sign In to View Personal Analytics</h2><p style="color:var(--text-secondary); font-size:14px; margin-bottom:22px;">Track subject-wise mastery, pacing insights, and score trajectories across all exams.</p><button class="mcqs-btn-gold" onclick="showAuthModal()">Sign In with Google</button></div>`;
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
            return `<div class="mcqs-modern-subtopic-card" style="--topic-color:${th.c};" onclick="window.location.hash='#/progress/${encodeURIComponent(k)}'">
                <div>
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:12px;">
                        <div style="display:flex; align-items:center; gap:12px;">
                            <div style="width:42px; height:42px; border-radius:10px; background:var(--bg-elevated); border:1px solid var(--border-subtle); color:${th.c}; display:flex; align-items:center; justify-content:center; font-size:20px;">${th.i === 'NONE' ? '📊' : th.i}</div>
                            <div><div style="font-size:16.5px; font-weight:800;">${window.escapeHtml(cleanKey)} Analytics</div><div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;">${st.hasRealData ? `${st.quizzesPlayed} Quizzes • ${st.totalAttempted} MCQs` : '0 Quizzes Attempted Yet'}</div></div>
                        </div>
                        ${st.hasRealData ? `<span style="background:var(--status-success-bg); color:var(--status-success); border:1px solid var(--status-success-border); font-size:11px; font-weight:800; padding:3px 9px; border-radius:999px;">${st.overallAccuracy}% Acc</span>` : `<span style="background:var(--bg-inset); color:var(--text-secondary); font-size:10.5px; font-weight:700; padding:3px 9px; border-radius:999px;">Ready</span>`}
                    </div>
                </div>
                <div style="display:flex; justify-content:space-between; border-top:1px solid var(--border-subtle); padding-top:10px; margin-top:8px; font-size:12px; font-weight:800; color:${th.c};"><span>Open Diagnostic Report</span><span>&rarr;</span></div>
            </div>`;
        }).join('');

        mc.innerHTML = `<div class="page-transition">
            <div class="mcqs-inner-command-header">
                <div class="mcqs-crumb-bar"><span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span><span style="color:var(--text-muted-soft);">›</span><span class="mcqs-crumb-pill active">📊 Analytics</span></div>
                <h1 style="margin:0; font-size:clamp(20px, 2.5vw, 26px); font-weight:900;">Select Exam Analytics Dashboard</h1>
                <p style="margin:4px 0 0 0; font-size:13px; color:var(--text-secondary);">Inspect subject-wise mastery, weak-spot alerts (&lt;50%), speed radar, and score simulations.</p>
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
                    <div class="ad-top-bar" style="text-align:center; padding:32px 18px;"><h3 style="margin:0 0 6px 0;">No ${window.escapeHtml(displayCategory)} Quizzes Completed Yet</h3><p style="color:var(--text-secondary); font-size:13px; margin:0 0 18px 0;">Complete 1 quiz to activate your telemetry ring, speed radar, and score simulator.</p><button class="mcqs-btn-gold" onclick="jumpToSection(['${safeCatJs}'])">Start First ${window.escapeHtml(displayCategory)} Quiz</button></div>
                </div>`;
                return;
            }

            const scheme = getExamMarkingScheme(category, st);
            simState.lastData = st;
            simState.lastCategory = category;
            simState.lastScheme = scheme;
            simState.questions = scheme.defaultPaper;
            simState.mode = 'CURRENT';

            const maxAttemptedMarks = st.totalAttempted * scheme.pos;
            const ringCircum = 238;
            const ringOffset = Math.round(ringCircum - (st.overallAccuracy / 100) * ringCircum);
            const ringColor = st.overallAccuracy >= 75 ? '#10b981' : (st.overallAccuracy >= 50 ? '#fdb813' : '#ef4444');
            const weakSubjs = st.subjectList.filter((s) => s.isWeak);

            const statusBannerHtml = weakSubjs.length > 0
                ? `<div style="background:var(--status-danger-bg); border:1px solid var(--status-danger-border); border-left:4px solid var(--status-danger); border-radius:12px; padding:10px 14px; font-size:12px; color:var(--status-danger); display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <span><b>Weak Spot (&lt;50%):</b> ${window.escapeHtml(weakSubjs.map((w) => `${w.name} (${w.pct}%)`).join(', '))}</span>
                        <button type="button" onclick="if(typeof launchCustomStudioWithPreselection==='function') launchCustomStudioWithPreselection('${safeCatJs}')" style="background:#ef4444; color:#fff; border:none; padding:5px 10px; border-radius:8px; font-size:11px; font-weight:800; cursor:pointer;">Fix Now</button>
                   </div>`
                : `<div style="background:var(--status-success-bg); border:1px solid var(--status-success-border); border-left:4px solid var(--status-success); border-radius:12px; padding:10px 14px; font-size:12px; color:var(--status-success); font-weight:700; display:flex; align-items:center; gap:7px;">${SVG_CHECK_GREEN} <span><b>Strong Mastery!</b> All practiced subjects in ${window.escapeHtml(displayCategory)} are ≥ 50% accuracy.</span></div>`;

            const subjectRowsHtml = st.subjectList.length > 0
                ? st.subjectList.map((s) => {
                    const col = s.pct >= 70 ? 'var(--status-success)' : (s.pct >= 50 ? 'var(--status-warning)' : 'var(--status-danger)');
                    return `<div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:10px; padding:8px 11px; margin-bottom:7px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; font-weight:800; margin-bottom:4px;"><span>${window.escapeHtml(s.name)}</span><span style="color:${col};">${s.pct}% (${s.correct}/${s.attempts})</span></div>
                        <div style="width:100%; height:5px; background:var(--bg-track); border-radius:3px; overflow:hidden;"><div style="width:${s.pct}%; height:100%; background:${col};"></div></div>
                    </div>`;
                }).join('')
                : `<div style="font-size:12px; color:var(--text-secondary);">Practice chapter quizzes to populate subject mastery bars.</div>`;

            mc.innerHTML = `<div class="ad-compact-shell page-transition">
                <div class="ad-top-bar">
                    <div class="mcqs-crumb-bar" style="margin-bottom:8px;"><span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span><span style="color:var(--text-muted-soft);">›</span><span class="mcqs-crumb-pill" onclick="window.location.hash='#/progress'">📊 Analytics</span><span style="color:var(--text-muted-soft);">›</span><span class="mcqs-crumb-pill active">${window.escapeHtml(displayCategory)}</span></div>
                    <div class="sa-cat-tabs-row" style="padding-bottom:8px; margin-bottom:8px; border-bottom:1px solid var(--border-subtle);">${examTabsHtml}</div>
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                        <div><h1 style="margin:0; font-size:18px; font-weight:900;">${window.escapeHtml(displayCategory)} Diagnostic Center</h1><div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;"><b>${st.quizzesPlayed} Quiz${st.quizzesPlayed === 1 ? '' : 'zes'}</b> • <b>${st.totalAttempted} MCQs</b> (${scheme.schemeBadge})</div></div>
                        <div style="display:flex; gap:6px;"><button type="button" class="mcqs-btn-gold" onclick="if(typeof launchCustomStudioWithPreselection==='function') launchCustomStudioWithPreselection('${safeCatJs}')" style="padding:7px 12px; font-size:11.5px;">Custom Mock</button><button type="button" class="mcqs-btn-glass" onclick="window.location.hash='#/board/${encodeURIComponent(category)}'" style="padding:7px 11px; font-size:11.5px;">Rank</button></div>
                    </div>
                </div>
                <div class="ad-telemetry-hero">
                    <div class="ad-ring-box">
                        <svg width="96" height="96" viewBox="0 0 96 96" style="transform:rotate(-90deg);"><circle cx="48" cy="48" r="38" fill="none" stroke="var(--bg-track)" stroke-width="8"/><circle cx="48" cy="48" r="38" fill="none" stroke="${ringColor}" stroke-width="8" stroke-dasharray="${ringCircum}" stroke-dashoffset="${ringOffset}" stroke-linecap="round"/></svg>
                        <div style="position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center;"><span style="font-size:20px; font-weight:900;">${st.overallAccuracy}%</span><span style="font-size:9px; font-weight:800; color:${ringColor}; text-transform:uppercase;">Accuracy</span></div>
                    </div>
                    <div class="ad-kpi-quad-grid">
                        <div class="ad-kpi-mini-pill"><span style="font-size:9.5px; font-weight:800; color:var(--text-secondary); text-transform:uppercase;">Net Score</span><span style="font-size:20px; font-weight:900; color:var(--status-warning);">${st.totalScore} <small style="font-size:10px; color:var(--text-secondary);">/ ${maxAttemptedMarks}</small></span></div>
                        <div class="ad-kpi-mini-pill"><span style="font-size:9.5px; font-weight:800; color:var(--text-secondary); text-transform:uppercase;">Attempted</span><span style="font-size:20px; font-weight:900; color:var(--status-info);">${st.totalAttempted}</span></div>
                        <div class="ad-kpi-mini-pill"><span style="font-size:9.5px; font-weight:800; color:var(--text-secondary); text-transform:uppercase;">Correct (${scheme.posLabel})</span><span style="font-size:18px; font-weight:900; color:var(--status-success); display:inline-flex; align-items:center; gap:4px;">${SVG_CHECK_GREEN} ${st.correctCount}</span></div>
                        <div class="ad-kpi-mini-pill"><span style="font-size:9.5px; font-weight:800; color:var(--text-secondary); text-transform:uppercase;">Wrong (${scheme.negLabel})</span><span style="font-size:18px; font-weight:900; color:var(--status-danger); display:inline-flex; align-items:center; gap:4px;">${SVG_CROSS_RED} ${st.wrongCount}</span></div>
                    </div>
                </div>
                ${statusBannerHtml}
                <div id="adLiveSimulatorMount"></div>
                <div class="ad-split-row">
                    <div class="ad-top-bar">
                        <div style="font-size:12.5px; font-weight:800; margin-bottom:8px;">Speed-vs-Accuracy Radar</div>
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:12px;">
                            <div style="background:var(--status-success-bg); border:1px solid var(--status-success-border); border-radius:10px; padding:8px; text-align:center;"><div style="font-size:18px; font-weight:900; color:var(--status-success);">${st.avgTimeCorrect}s</div><div style="font-size:10px; color:var(--text-secondary);">Avg Correct</div></div>
                            <div style="background:var(--status-danger-bg); border:1px solid var(--status-danger-border); border-radius:10px; padding:8px; text-align:center;"><div style="font-size:18px; font-weight:900; color:var(--status-danger);">${st.avgTimeWrong}s</div><div style="font-size:10px; color:var(--text-secondary);">Avg Wrong</div></div>
                        </div>
                        <div style="border-top:1px solid var(--border-subtle); padding-top:10px;"><div style="font-size:12.5px; font-weight:800; margin-bottom:8px;">Subject-Wise Mastery</div>${subjectRowsHtml}</div>
                    </div>
                    <div class="ad-top-bar">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;"><span style="font-size:12.5px; font-weight:800;">Accuracy Trajectory</span><span style="background:var(--status-success-bg); color:var(--status-success); padding:2px 8px; border-radius:999px; font-size:10px; font-weight:900;">Now: ${st.overallAccuracy}%</span></div>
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
                return `<div style="display:flex; align-items:center; justify-content:space-between; background:${isMe ? 'var(--accent-soft)' : 'var(--bg-elevated)'}; border:1px solid ${isMe ? 'var(--accent-primary)' : 'var(--border-subtle)'}; padding:13px 16px; border-radius:10px; margin-bottom:9px; gap:10px;">
                    <div style="display:flex; align-items:center; gap:12px;">
                        <span style="font-size:16px; font-weight:800; min-width:30px; text-align:center; color:var(--status-warning);">${rankBadge}</span>
                        <div>
                            <div style="font-weight:700; font-size:14.5px;">${window.escapeHtml(r.userName)} ${isMe ? '<span style="font-size:11px; color:var(--accent-primary);">(You)</span>' : ''}</div>
                            <div style="font-size:11px; color:var(--text-secondary);">${r.totalAttempted} MCQs • ${r.quizzesPlayed} Quiz${r.quizzesPlayed > 1 ? 'zes' : ''} • ${r.overallAccuracy}% Acc</div>
                        </div>
                    </div>
                    <div style="text-align:right;"><div style="font-size:17px; font-weight:800; color:var(--status-success);">${r.totalScore} pts</div><div style="font-size:11px; color:var(--text-secondary);">${r.overallAccuracy}%</div></div>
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
    window.drawAccuracyChart = drawAccuracyChart;
    window.setAnalyticsLiveSimOption = setAnalyticsLiveSimOption;

    window._renderProgressSelection = renderProgressSelection;
    window._renderProgressDashboard = renderProgressDashboard;
    window._renderLeaderboardOptions = renderLeaderboardOptions;
    window.fetchLiveLeaderboard = fetchLiveLeaderboard;

    window.McqsAnalytics = {
        __version: 'P1.2.0',
        cache: diagnosticsCache,
        getLiveActiveExamCategories,
        getDirectChildrenOfPath,
        getLivePlatformInventory,
        syncRealStudentDiagnostics,
        renderProgressSelection,
        renderProgressDashboard,
        renderLeaderboardOptions,
        fetchLiveLeaderboard
    };
})();