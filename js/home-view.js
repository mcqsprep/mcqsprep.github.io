// ==========================================================================
// MCQsPrep HOME & WORKSPACE VIEWS MODULE (js/home-view.js)
// Milestone P1 (Part 2B): PC Home, Inner Folder View, Endpoint Upgrade,
// Custom Practice Step 1/2, Installed Mobile App & Mobile Website Portal
// ==========================================================================
(function initMcqsHomeViewModule() {
    if (window.McqsHomeView && window.McqsHomeView.__version === 'P1.2.0') return;

    const SVG_CHECK_GREEN = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px; flex-shrink:0;" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
    const SVG_CROSS_RED = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px; flex-shrink:0;" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;

    function esc(str) {
        return typeof window.escapeHtml === 'function'
            ? window.escapeHtml(str)
            : String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function getDiagCache() {
        return window.realStudentDiagnosticsCache || { byExam: {}, allWrongIds: [], allSkippedIds: [], rawFirestoreDocs: [] };
    }

    function getTrueStreakCount() {
        if (typeof window.getVerifiedStreakData === 'function') {
            return Number(window.getVerifiedStreakData().trueStreak) || 0;
        }
        return Number(document.getElementById('nav-streak-display')?.innerText) || 0;
    }

    // ======================================================================
    // 1. PC HOME WORKSPACE: DIAGNOSTICS, EXAM CARDS, STUDIO & MISTAKE CLINIC
    // ======================================================================
    let sim1ActiveExamIdx = 0;
    let sim1BlueprintTargetAcc = 85;
    let clinicMode = 'WRONG';
    let _heroRotatorInterval = null;
    const homeStudioState = { exam: '', diff: 'Mixed', limit: 45 };

    function renderSim1DiagnosticDashboard() {
        const mount = document.getElementById('mcqsSim1DiagnosticMount');
        if (!mount) return;

        const inv = window.getLivePlatformInventory();
        const exams = inv.exams.length ? inv.exams : ['NEET', 'JEE', 'Board', 'General Knowledge'];
        const safeIdx = sim1ActiveExamIdx % exams.length;
        const activeExam = exams[safeIdx];
        const cleanExam = formatCleanTopicTitle(activeExam);
        const safeExamJs = activeExam.replace(/'/g, "\\'");
        const cache = getDiagCache();
        const stats = (cache.byExam && cache.byExam[activeExam]) || window.computeExamStatsFromRealSources(activeExam, []);

        const tabsHtml = exams.map((ex, i) => {
            const st = cache.byExam?.[ex];
            const dot = st && st.hasRealData ? '<span style="color:#10b981;">●</span> ' : '';
            return `<button type="button" class="mcqs-exam-tab-pill ${i === safeIdx ? 'active' : ''}" onclick="selectSim1ExamTab(${i})">${dot}${esc(formatCleanTopicTitle(ex))}</button>`;
        }).join('');

        const activeScheme = typeof window.getExamMarkingScheme === 'function'
            ? window.getExamMarkingScheme(activeExam, stats)
            : { pos: 4, neg: 1, hasNeg: true, defaultPaper: 180 };

        if (stats.hasRealData) {
            const accProf = typeof window.getExamAccuracyProfile === 'function'
                ? window.getExamAccuracyProfile(activeExam, stats.overallAccuracy)
                : { col: '#10b981', bg: 'rgba(16,185,129,0.14)', border: 'rgba(16,185,129,0.45)', range: `${stats.overallAccuracy}%`, shortName: 'Active', advice: '' };
            const weakestSubj = stats.subjectList[0]; // sorted weakest-first
            const topSubj = weakestSubj ? `Focus: ${weakestSubj.name} (${weakestSubj.pct}%)` : `${cleanExam} · ${accProf.shortName}`;
            const pts = stats.recentTrend.length >= 2 ? stats.recentTrend : [Math.max(0, stats.overallAccuracy - 10), stats.overallAccuracy];
            const svgW = 230, svgH = 54;
            const coords = pts.map((val, i) => ({
                x: Math.round(10 + (i / Math.max(1, pts.length - 1)) * (svgW - 20)),
                y: Math.round(svgH - 7 - (Math.min(100, Math.max(0, val)) / 100) * (svgH - 16)),
                val
            }));
            const polyPoints = coords.map((c) => `${c.x},${c.y}`).join(' ');
            const areaPoints = `10,${svgH - 3} ${polyPoints} ${coords[coords.length - 1].x},${svgH - 3}`;

            const subjectBarsHtml = stats.subjectList.length > 0
                ? stats.subjectList.slice(0, 3).map((s) => {
                    const sProf = typeof window.getExamAccuracyProfile === 'function' ? window.getExamAccuracyProfile(activeExam, s.pct) : { col: '#fdb813', range: '' };
                    return `<div style="margin-bottom:7px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; font-size:11.5px; font-weight:800; margin-bottom:3px;">
                            <span style="color:var(--text-primary);">${esc(s.name)} <span style="color:${sProf.col}; font-size:9.5px;">(${sProf.range})</span></span>
                            <span style="color:${sProf.col};">${s.pct}% <span style="color:var(--text-secondary); font-size:10px;">(${s.correct}/${s.attempts})</span></span>
                        </div>
                        <div style="width:100%; height:6px; background:var(--bg-track); border-radius:3px; overflow:hidden;"><div style="width:${s.pct}%; height:100%; background:${sProf.col};"></div></div>
                    </div>`;
                }).join('')
                : `<div style="font-size:11px; color:var(--text-secondary);">Practice more chapters in ${esc(cleanExam)} to unlock subject priority bars.</div>`;

            const grossMarks = stats.correctCount * activeScheme.pos;
            const negLost = stats.wrongCount * activeScheme.neg;
            const recoveryPerQ = activeScheme.pos + activeScheme.neg;

            mount.innerHTML = `<div class="mcqs-diag-window">
                <div class="mcqs-diag-floating-badge" onclick="window.location.hash='#/progress/${encodeURIComponent(activeExam)}'" style="cursor:pointer;">
                    <span style="color:${accProf.col}; font-weight:900;">●</span>
                    <span>${esc(topSubj)} • <b style="color:${accProf.col};">${esc(accProf.shortName)}</b></span>
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                    <span style="font-size:10.5px; font-weight:800; color:${accProf.col};">● ${esc(accProf.range)} ${esc(accProf.shortName.toUpperCase())}</span>
                    <span style="font-size:10.5px; font-weight:700; color:var(--text-secondary);">${stats.quizzesPlayed} Quiz${stats.quizzesPlayed === 1 ? '' : 'zes'} • ${stats.totalAttempted} MCQs</span>
                </div>
                <div class="mcqs-exam-tab-row">${tabsHtml}</div>
                <div class="mcqs-diag-grid">
                    <div class="mcqs-diag-subcard" onclick="window.location.hash='#/progress/${encodeURIComponent(activeExam)}'" style="cursor:pointer;">
                        <div>
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                                <span style="font-size:10.5px; color:var(--status-info); font-weight:800; text-transform:uppercase;">${esc(cleanExam)} Trajectory</span>
                                <span style="background:${accProf.bg}; color:${accProf.col}; border:1px solid ${accProf.border}; padding:2px 8px; border-radius:999px; font-size:10.5px; font-weight:800;">${stats.overallAccuracy}% (${accProf.range})</span>
                            </div>
                            <div style="display:flex; align-items:baseline; justify-content:space-between; gap:6px; margin-top:6px;">
                                <div><span style="font-size:28px; font-weight:900; color:var(--accent-primary);">${stats.totalScore}</span> <span style="font-size:11.5px; color:var(--text-secondary); font-weight:700;">pts</span></div>
                                ${activeScheme.hasNeg ? `<span style="color:var(--status-danger); font-size:10.5px; font-weight:800;">−${negLost} Neg</span>` : `<span style="color:var(--status-success); font-size:10.5px; font-weight:800;">No Neg</span>`}
                            </div>
                            <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:6px; font-size:11px; font-weight:800;">
                                <span style="color:var(--status-success);">${SVG_CHECK_GREEN} ${stats.correctCount} (+${grossMarks})</span>
                                <span style="color:var(--status-danger);">${SVG_CROSS_RED} ${stats.wrongCount}${activeScheme.hasNeg ? ` (−${negLost})` : ''}</span>
                            </div>
                        </div>
                        <div style="margin:8px 0 6px 0;">
                            <svg viewBox="0 0 ${svgW} ${svgH}" style="width:100%; height:48px; overflow:visible;">
                                <polygon points="${areaPoints}" fill="rgba(16, 185, 129, 0.14)"/>
                                <polyline points="${polyPoints}" fill="none" stroke="${accProf.col}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
                                ${coords.map((c, idxC) => `<circle cx="${c.x}" cy="${c.y}" r="3.5" fill="${idxC === coords.length - 1 ? accProf.col : '#fdb813'}" stroke="#000" stroke-width="1"/>`).join('')}
                            </svg>
                        </div>
                        <div style="border-top:1px solid var(--border-subtle); padding-top:7px;">${subjectBarsHtml}</div>
                    </div>
                    <div style="display:flex; flex-direction:column; gap:8px;">
                        <div class="mcqs-diag-subcard" style="padding:10px;">
                            <div style="font-size:10px; color:var(--accent-primary); font-weight:800; text-transform:uppercase; margin-bottom:5px;">Speed-vs-Accuracy</div>
                            <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
                                <div style="background:var(--status-success-bg); border:1px solid var(--status-success-border); border-radius:8px; padding:6px; text-align:center;"><div style="font-size:15px; font-weight:900; color:var(--status-success);">${stats.avgTimeCorrect ? stats.avgTimeCorrect + 's' : '--'}</div><div style="font-size:9.5px; color:var(--text-secondary);">Correct</div></div>
                                <div style="background:var(--status-danger-bg); border:1px solid var(--status-danger-border); border-radius:8px; padding:6px; text-align:center;"><div style="font-size:15px; font-weight:900; color:var(--status-danger);">${stats.avgTimeWrong ? stats.avgTimeWrong + 's' : '--'}</div><div style="font-size:9.5px; color:var(--text-secondary);">Wrong</div></div>
                            </div>
                        </div>
                        <div class="mcqs-diag-subcard" style="padding:10px;">
                            <div style="font-size:10px; color:${accProf.col}; font-weight:800; text-transform:uppercase;">Where to Work First</div>
                            <div style="font-size:11px; color:var(--text-secondary); margin-top:3px; line-height:1.4;">${weakestSubj && weakestSubj.pct <= 75 ? `Priority: <b style="color:#ef4444;">${esc(weakestSubj.name)} (${weakestSubj.pct}%)</b>. ` : ''}Fixing <b style="color:var(--status-danger);">${stats.wrongIds.length || stats.wrongCount} Wrong MCQs</b> recovers <b style="color:var(--status-success);">+${(stats.wrongIds.length || stats.wrongCount) * recoveryPerQ} marks</b>.</div>
                            <button type="button" class="mcqs-btn-gold" onclick="window.location.hash='#/progress/${encodeURIComponent(activeExam)}'" style="margin-top:8px; width:100%; padding:7px 10px; font-size:11.5px; justify-content:space-between;"><span>Open Visual Simulator</span><span>&rarr;</span></button>
                        </div>
                    </div>
                </div>
            </div>`;
            return;
        }

        const realSubjs = (inv.subjectsByExam && inv.subjectsByExam[activeExam]) || [];
        const totalQuestionsBase = activeScheme.defaultPaper || 100;
        const maxMarks = totalQuestionsBase * activeScheme.pos;
        const simCorrect = Math.round((sim1BlueprintTargetAcc / 100) * totalQuestionsBase);
        const simWrong = totalQuestionsBase - simCorrect;
        const simNetScore = (simCorrect * activeScheme.pos) - (simWrong * activeScheme.neg);

        const syllabusPreviewHtml = realSubjs.length > 0
            ? realSubjs.slice(0, 3).map((s) => {
                const pathJson = esc(JSON.stringify(s.fullPath.split(' > ').filter(Boolean)));
                return `<div data-mcqs-action="jump-path" data-path-json="${pathJson}" style="display:flex; justify-content:space-between; align-items:center; background:var(--bg-inset); border:1px solid var(--border-subtle); padding:6px 10px; border-radius:8px; margin-bottom:4px; cursor:pointer; font-size:11.5px;">
                    <span style="font-weight:700;">${esc(s.label)}</span>
                    <span style="color:var(--status-info); font-size:10.5px; font-weight:800;">${s.chapterCount > 0 ? `${s.chapterCount} Ch` : 'Open'} &rarr;</span>
                </div>`;
            }).join('')
            : `<div style="font-size:11px; color:var(--text-secondary);">Tap below to start practicing ${esc(cleanExam)}.</div>`;

        mount.innerHTML = `<div class="mcqs-diag-window">
            <div class="mcqs-diag-floating-badge"><span>${esc(cleanExam)} Live Diagnostics — Ready to Activate</span></div>
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                <span style="font-size:10.5px; font-weight:800; color:var(--accent-primary);">0 ${esc(cleanExam.toUpperCase())} QUIZZES ATTEMPTED YET</span>
                <span style="font-size:10px; color:var(--text-secondary);">Complete 1 quiz to unlock live stats</span>
            </div>
            <div class="mcqs-exam-tab-row">${tabsHtml}</div>
            <div class="mcqs-diag-grid">
                <div class="mcqs-diag-subcard">
                    <div>
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; margin-bottom:6px;">
                            <span style="font-size:10px; color:var(--text-secondary); font-weight:800; text-transform:uppercase;">${esc(cleanExam)} Target</span>
                            <div style="display:flex; gap:4px;">${[75, 85, 95].map((acc) => `<button type="button" onclick="setSim1BlueprintTargetAcc(${acc})" style="background:${sim1BlueprintTargetAcc === acc ? 'var(--accent-primary)' : 'var(--bg-inset)'}; color:${sim1BlueprintTargetAcc === acc ? 'var(--accent-on-primary)' : 'var(--text-secondary)'}; border:1px solid var(--border-subtle); border-radius:5px; padding:2px 7px; font-size:10px; font-weight:800; cursor:pointer;">${acc}%</button>`).join('')}</div>
                        </div>
                        <div style="background:var(--bg-inset); border:1px solid var(--border-subtle); border-radius:8px; padding:8px 10px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
                            <div><div style="font-size:9.5px; color:var(--text-secondary); font-weight:700;">AT ${sim1BlueprintTargetAcc}% ACC</div><div style="font-size:21px; font-weight:900; color:var(--status-success);">${simNetScore} <span style="font-size:11px; color:var(--text-secondary);">/ ${maxMarks}</span></div></div>
                            <div style="font-size:10.5px; text-align:right; font-weight:800;"><div style="color:var(--status-success);">✔ ${simCorrect}</div><div style="color:var(--status-danger);">✖ ${simWrong}</div></div>
                        </div>
                    </div>
                    <div><div style="font-size:10px; font-weight:800; color:var(--text-secondary); text-transform:uppercase; margin-bottom:4px;">Subjects Ready:</div>${syllabusPreviewHtml}</div>
                </div>
                <div style="display:flex; flex-direction:column; gap:8px;">
                    <div class="mcqs-diag-subcard" style="padding:10px;">
                        <div style="font-size:10px; color:var(--status-info); font-weight:800; text-transform:uppercase; margin-bottom:3px;">Zero Fake Data Policy</div>
                        <div style="font-size:11px; color:var(--text-secondary); line-height:1.45;">Complete your 1st quiz in <b>${esc(cleanExam)}</b> to unlock your real Score Trajectory, Speed Radar &amp; Weak-Spot Bars.</div>
                    </div>
                    <div class="mcqs-diag-subcard" style="padding:10px;">
                        <div style="font-size:10px; color:var(--status-success); font-weight:800; text-transform:uppercase; margin-bottom:6px;">Unlock Your Live Stats</div>
                        <button type="button" class="mcqs-btn-gold" onclick="jumpToSection(['${safeExamJs}'])" style="width:100%; padding:8px 10px; font-size:11.5px; justify-content:space-between;"><span>Start 1st ${esc(cleanExam)} Quiz</span><span>&rarr;</span></button>
                    </div>
                </div>
            </div>
        </div>`;
    }

    function renderExamWorkspaceCardsGrid() {
        const mount = document.getElementById('mcqsExamWorkspacesMount');
        if (!mount) return;

        const inv = window.getLivePlatformInventory();
        const cache = getDiagCache();
        const usedColors = new Set(), usedIcons = new Set();

        const cardsHtml = inv.exams.map((exKey, idx) => {
            const cleanEx = getTopicDisplayName([exKey], exKey);
            const customIcon = getTopicDisplayIcon([exKey]);
            const th = getAutoTopicTheme(cleanEx, customIcon, idx, usedColors, '📘', usedIcons, exKey);
            const st = cache.byExam?.[exKey];
            const statusBadge = st && st.hasRealData
                ? `<span style="font-size:10.5px; font-weight:800; background:var(--status-success-bg); color:var(--status-success); border:1px solid var(--status-success-border); padding:3px 9px; border-radius:999px;">${st.totalAttempted} Solved • ${st.overallAccuracy}%</span>`
                : `<span style="font-size:10.5px; font-weight:700; background:var(--bg-elevated); color:var(--text-secondary); border:1px solid var(--border-subtle); padding:3px 9px; border-radius:999px;">Open Suite</span>`;

            const directFolders = inv.directChildrenByExam[exKey] || [];
            let folderChipsHtml = '';
            if (directFolders.length > 0) {
                const chipColorSet = new Set();
                folderChipsHtml = directFolders.slice(0, 6).map((childKey, cIdx) => {
                    const childFull = `${exKey} > ${childKey}`;
                    const cleanChild = getTopicDisplayName([exKey, childKey], childKey);
                    const chipTheme = getAutoTopicTheme(cleanChild, getTopicDisplayIcon([exKey, childKey]), cIdx, chipColorSet, '📘', null, childFull);
                    const chipJson = esc(JSON.stringify([exKey, childKey]));
                    return `<span class="mcqs-subfolder-chip" data-mcqs-action="jump-path" data-mcqs-stop="1" data-path-json="${chipJson}">${chipTheme.i === 'NONE' ? '' : `<span style="color:${chipTheme.c};">${chipTheme.i}</span>`} <span>${esc(cleanChild)}</span></span>`;
                }).join('');
                if (directFolders.length > 6) {
                    folderChipsHtml += `<span class="mcqs-subfolder-chip" style="color:${th.c};">+${directFolders.length - 6} more &rarr;</span>`;
                }
            }

            const subjCount = (inv.subjectsByExam[exKey] || []).length;
            const exJson = esc(JSON.stringify([exKey]));

            return `<div class="mcqs-modern-exam-card" style="--exam-color:${th.c};" data-mcqs-action="jump-path" data-path-json="${exJson}">
                <div>
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
                        <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                            ${th.i === 'NONE' ? '' : `<div style="width:40px; height:40px; border-radius:11px; background:var(--bg-elevated); border:1px solid var(--border-subtle); color:${th.c}; display:flex; align-items:center; justify-content:center; font-size:20px; flex-shrink:0;">${th.i}</div>`}
                            <div style="min-width:0;"><h4 style="margin:0; font-size:16.5px; font-weight:800;">${esc(cleanEx)}</h4><div style="font-size:11px; color:var(--text-secondary); margin-top:1px;">${subjCount > 0 ? `${subjCount} Subjects • ` : ''}${directFolders.length || 'Complete'} Suite</div></div>
                        </div>
                        ${statusBadge}
                    </div>
                    <div style="margin-bottom:12px;"><div class="mcqs-subfolder-chip-row">${folderChipsHtml}</div></div>
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid var(--border-subtle); padding-top:9px; font-size:12px; font-weight:800; color:${th.c};"><span>Open ${esc(cleanEx)} Workspace</span><span>&rarr;</span></div>
            </div>`;
        }).join('');

        mount.innerHTML = `<div class="mcqs-exam-cards-grid">${cardsHtml}</div>`;
        if (window.McqsIcons && typeof window.McqsIcons.hydrateChrome === 'function') window.McqsIcons.hydrateChrome(mount);
    }

    function buildRemadeQuickLinksAndEssentialHtml() {
        const quickLinksList = window.sidebarConfig && Array.isArray(window.sidebarConfig.quickLinks) ? window.sidebarConfig.quickLinks : [];
        const essentialList = window.sidebarConfig && Array.isArray(window.sidebarConfig.essentialPractice) ? window.sidebarConfig.essentialPractice : [];
        const streakVal = getTrueStreakCount();

        const usedColorsQ = new Set();
        const qHtml = quickLinksList.map((item, idx) => {
            const displayTitle = resolveAdminLinkTitle(item);
            const th = getAutoTopicTheme(displayTitle, item.icon || getTopicDisplayIcon(item.path), idx, usedColorsQ, '📚', null, item.path);
            return `<div class="mcqs-modern-link-item" style="--link-color:${th.c};" data-mcqs-action="open-sidebar" data-path="${esc(item.path || '')}">
                <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                    <span style="width:32px; height:32px; border-radius:8px; background:var(--bg-inset); border:1px solid var(--border-subtle); display:flex; align-items:center; justify-content:center; font-size:16px; flex-shrink:0;">${th.i}</span>
                    <div style="font-size:13px; font-weight:700; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(displayTitle)}</div>
                </div>
                <span style="color:${th.c}; font-weight:800; font-size:14px;">&rsaquo;</span>
            </div>`;
        }).join('');

        const usedColorsE = new Set(['#fdb813']);
        let eHtml = `<div class="mcqs-modern-link-item" style="--link-color:#fdb813;" data-mcqs-action="jump-path" data-path-json='["Daily Quiz Challenge"]'>
            <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                <span style="width:32px; height:32px; border-radius:8px; background:var(--accent-soft); border:1px solid var(--accent-border); display:flex; align-items:center; justify-content:center; font-size:16px; flex-shrink:0;">📅</span>
                <div style="min-width:0;"><div style="font-size:13px; font-weight:800; color:var(--accent-primary);">Daily Quiz Challenge</div><div style="font-size:10.5px; color:var(--text-secondary);"><span id="mcqsHomeDailyStreakNum">${streakVal}</span> Day Streak</div></div>
            </div>
            <span style="color:var(--accent-primary); font-weight:800; font-size:14px;">&rsaquo;</span>
        </div>`;

        essentialList.forEach((item, idx) => {
            if (item.path === 'Daily Quiz Challenge') return;
            const displayTitle = resolveAdminLinkTitle(item);
            const th = getAutoTopicTheme(displayTitle, item.icon || getTopicDisplayIcon(item.path), idx + 4, usedColorsE, '📝', null, item.path);
            eHtml += `<div class="mcqs-modern-link-item" style="--link-color:${th.c};" data-mcqs-action="open-sidebar" data-path="${esc(item.path || '')}">
                <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                    <span style="width:32px; height:32px; border-radius:8px; background:var(--bg-inset); border:1px solid var(--border-subtle); display:flex; align-items:center; justify-content:center; font-size:16px; flex-shrink:0;">${th.i}</span>
                    <div style="font-size:13px; font-weight:700; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(displayTitle)}</div>
                </div>
                <span style="color:${th.c}; font-weight:800; font-size:14px;">&rsaquo;</span>
            </div>`;
        });

        return `<div class="card" style="padding:16px; height:100%; margin-bottom:0; display:flex; flex-direction:column; justify-content:space-between; gap:16px;">
            <div>
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;"><h3 style="margin:0; font-size:13px; font-weight:800; text-transform:uppercase; letter-spacing:0.4px; border-left:3px solid var(--status-purple); padding-left:8px;">Quick Links</h3><span style="font-size:10.5px; color:var(--text-secondary); font-weight:700;">Instant Access</span></div>
                <div class="mcqs-links-list-grid">${qHtml || '<span style="color:var(--text-secondary); font-size:12px;">No quick links added.</span>'}</div>
            </div>
            <div>
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;"><h3 style="margin:0; font-size:13px; font-weight:800; text-transform:uppercase; letter-spacing:0.4px; border-left:3px solid var(--accent-primary); padding-left:8px;">Essential Practice</h3><span style="font-size:10.5px; color:var(--text-secondary); font-weight:700;">Daily &amp; PYQs</span></div>
                <div class="mcqs-links-list-grid">${eHtml}</div>
            </div>
        </div>`;
    }

    function renderCustomMockStudioCard() {
        const mount = document.getElementById('mcqsCustomStudioMount');
        if (!mount) return;
        const inv = window.getLivePlatformInventory();
        const excludedSet = new Set((window.customPracticeConfig && Array.isArray(window.customPracticeConfig.excludedExams)) ? window.customPracticeConfig.excludedExams : []);
        const validExams = inv.exams.filter((k) => !excludedSet.has(k));
        if (!homeStudioState.exam || !validExams.includes(homeStudioState.exam)) {
            homeStudioState.exam = validExams[0] || inv.exams[0] || 'NEET';
        }

        const examPills = validExams.map((ex) => `<button type="button" class="mcqs-studio-opt-pill ${homeStudioState.exam === ex ? 'active' : ''}" onclick="setHomeStudioOption('exam', '${ex.replace(/'/g, "\\'")}')">${esc(formatCleanTopicTitle(ex))}</button>`).join('');
        const diffPills = ['Mixed', 'Easy', 'Medium', 'Hard'].map((d) => `<button type="button" class="mcqs-studio-opt-pill ${homeStudioState.diff === d ? 'active' : ''}" onclick="setHomeStudioOption('diff', '${d}')">${d}</button>`).join('');
        const countPills = [25, 45, 90, 180, 250].map((n) => `<button type="button" class="mcqs-studio-opt-pill ${Number(homeStudioState.limit) === n ? 'active' : ''}" onclick="setHomeStudioOption('limit', ${n})">${n}</button>`).join('');

        mount.innerHTML = `<div class="mcqs-studio-box">
            <div>
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
                    <span style="background:var(--accent-soft); color:var(--accent-primary); border:1px solid var(--accent-border); font-size:10px; font-weight:800; padding:3px 9px; border-radius:999px;">CUSTOM MOCK BUILDER (20–250 MCQS)</span>
                    <span style="font-size:11px; color:var(--text-secondary); font-weight:700;">Multi-Chapter</span>
                </div>
                <h3 style="margin:0 0 4px 0; font-size:17.5px; font-weight:800;">Build Tailored Multi-Subject Mock Test</h3>
                <p style="margin:0 0 12px 0; font-size:12.5px; color:var(--text-secondary);">Pick your exam, difficulty tier, and question count, then select chapters.</p>
                <div style="display:flex; flex-direction:column; gap:10px; margin-bottom:14px;">
                    <div><div style="font-size:10px; font-weight:800; color:var(--text-secondary); text-transform:uppercase;">1. Target Exam</div><div class="mcqs-studio-pill-group">${examPills}</div></div>
                    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(140px, 1fr)); gap:10px;">
                        <div><div style="font-size:10px; font-weight:800; color:var(--text-secondary); text-transform:uppercase;">2. Difficulty</div><div class="mcqs-studio-pill-group">${diffPills}</div></div>
                        <div><div style="font-size:10px; font-weight:800; color:var(--text-secondary); text-transform:uppercase;">3. MCQs Count</div><div class="mcqs-studio-pill-group">${countPills}</div></div>
                    </div>
                </div>
            </div>
            <button type="button" class="mcqs-btn-gold" onclick="launchCustomStudioWithPreselection()" style="width:100%;">Select Chapters &amp; Launch (${homeStudioState.limit} MCQs) &rarr;</button>
        </div>`;
    }

    function renderSmartMistakeClinicCard() {
        const mount = document.getElementById('mcqsSmartClinicMount');
        if (!mount) return;
        const inv = window.getLivePlatformInventory();
        const exams = inv.exams.length ? inv.exams : ['NEET'];
        const activeExam = exams[sim1ActiveExamIdx % exams.length];
        const cleanExam = formatCleanTopicTitle(activeExam);
        const cache = getDiagCache();
        const st = cache.byExam?.[activeExam];

        const wrongCnt = st && st.wrongIds && st.wrongIds.length > 0 ? st.wrongIds.length : cache.allWrongIds.length;
        const skipCnt = st && st.skippedIds && st.skippedIds.length > 0 ? st.skippedIds.length : cache.allSkippedIds.length;
        const bmCnt = Array.isArray(window.userBookmarks) ? window.userBookmarks.length : 0;
        if (clinicMode === 'WRONG' && wrongCnt === 0 && skipCnt === 0 && bmCnt === 0) clinicMode = 'SPRINT';

        const modes = [
            { id: 'WRONG', color: '#ef4444', title: 'Fix My Wrong MCQs', count: `${wrongCnt} MCQs`, desc: 'Re-attempt wrong questions' },
            { id: 'SKIPPED', color: '#eab308', title: 'Clear Skipped Queue', count: `${skipCnt} MCQs`, desc: 'Practice left unattempted' },
            { id: 'BOOKMARKS', color: '#c084fc', title: 'Saved Bookmarks', count: `${bmCnt} MCQs`, desc: 'Test bookmarked questions' },
            { id: 'SPRINT', color: '#38bdf8', title: `5-Min ${cleanExam} Sprint`, count: '10 MCQs', desc: `Instant reflex booster` }
        ];

        const modeCardsHtml = modes.map((m) => {
            const active = clinicMode === m.id;
            return `<div onclick="setSmartClinicMode('${m.id}')" style="background:${active ? 'var(--accent-soft)' : 'var(--bg-elevated)'}; border:1px solid ${active ? m.color : 'var(--border-subtle)'}; border-radius:10px; padding:10px 12px; cursor:pointer;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;"><span style="font-size:12.5px; font-weight:800;">${esc(m.title)}</span><span style="font-size:10.5px; font-weight:800; color:${m.color};">${m.count}</span></div>
                <div style="font-size:11px; color:var(--text-secondary); margin-top:3px;">${esc(m.desc)}</div>
            </div>`;
        }).join('');

        mount.innerHTML = `<div class="mcqs-clinic-box" id="mcqs-mistake-clinic-anchor">
            <div>
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
                    <span style="background:var(--status-info-bg); color:var(--status-info); border:1px solid var(--status-info-border); font-size:10px; font-weight:800; padding:3px 9px; border-radius:999px;">ZERO-REPEAT MISTAKE CLINIC</span>
                    <span style="font-size:11px; color:var(--text-secondary); font-weight:700;">Active: <b style="color:var(--accent-primary);">${esc(cleanExam)}</b></span>
                </div>
                <h3 style="margin:0 0 4px 0; font-size:17.5px; font-weight:800;">Smart Mistake Clinic &amp; Rapid Sprint</h3>
                <p style="margin:0 0 12px 0; font-size:12.5px; color:var(--text-secondary);">Convert personal weak spots into marks or run a 5-minute sprint.</p>
                <div class="mcqs-clinic-modes-grid">${modeCardsHtml}</div>
            </div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:9px;">
                <button type="button" class="mcqs-btn-glass" onclick="window.openRevisionHub('srs')" style="padding:8px 10px; font-size:12px;">SRS Queue (${typeof window.getMcqsSrsDueCount === 'function' ? window.getMcqsSrsDueCount().due : 0} Due)</button>
                <button type="button" class="mcqs-btn-glass" onclick="window.openRevisionHub('flashcards')" style="padding:8px 10px; font-size:12px;">3D NCERT Flashcards</button>
            </div>
            <div style="display:flex; gap:9px; flex-wrap:wrap;">
                <button type="button" id="btnLaunchSmartClinic" class="mcqs-btn-gold" onclick="launchSmartMistakeClinicSession()" style="flex:2; min-width:170px;">Launch Clinic Session &rarr;</button>
                <button type="button" class="mcqs-btn-glass" onclick="window.openMistakeNotebook()" style="flex:1; min-width:120px;">Mistake Book (${window.McqsMistakeBook ? window.McqsMistakeBook.getCount() : 0})</button>
                <button type="button" class="mcqs-btn-glass" onclick="window.location.hash='#/diary'" style="flex:1; min-width:100px;">Doubt Diary</button>
            </div>
        </div>`;
    }

    async function launchSmartMistakeClinicSession() {
        const inv = window.getLivePlatformInventory();
        const exams = inv.exams.length ? inv.exams : ['NEET'];
        const activeExam = exams[sim1ActiveExamIdx % exams.length];
        const cache = getDiagCache();
        const st = cache.byExam?.[activeExam];
        const btn = document.getElementById('btnLaunchSmartClinic');
        if (btn) { btn.disabled = true; btn.innerText = 'Building Session...'; }

        try {
            let targetIds = [];
            let sessionTitle = `${formatCleanTopicTitle(activeExam)} > Smart Clinic`;
            if (clinicMode === 'WRONG') {
                targetIds = st && st.wrongIds && st.wrongIds.length > 0 ? st.wrongIds : cache.allWrongIds;
                sessionTitle = `${formatCleanTopicTitle(activeExam)} > Mistake Clinic (Wrong MCQs)`;
            } else if (clinicMode === 'SKIPPED') {
                targetIds = st && st.skippedIds && st.skippedIds.length > 0 ? st.skippedIds : cache.allSkippedIds;
                sessionTitle = `${formatCleanTopicTitle(activeExam)} > Skipped Recovery`;
            } else if (clinicMode === 'BOOKMARKS') {
                targetIds = Array.isArray(window.userBookmarks) ? [...window.userBookmarks] : [];
                sessionTitle = 'Saved Bookmarks Practice';
            }

            let questionsToLaunch = [];
            if (clinicMode !== 'SPRINT' && targetIds.length > 0 && typeof db !== 'undefined') {
                const sliceIds = targetIds.slice(0, 30);
                for (let i = 0; i < sliceIds.length; i += 10) {
                    const snap = await db.collection('content').where(firebase.firestore.FieldPath.documentId(), 'in', sliceIds.slice(i, i + 10)).get();
                    snap.forEach((doc) => {
                        const d = doc.data();
                        if (!d.type || d.type === 'mcq') questionsToLaunch.push({ id: doc.id, ...d });
                    });
                }
            }
            if (questionsToLaunch.length === 0 && typeof window.getFastExamPoolForTools === 'function') {
                sessionTitle = `${formatCleanTopicTitle(activeExam)} > 5-Min Rapid Sprint`;
                const pool = [...(await window.getFastExamPoolForTools(activeExam, 40))];
                for (let i = pool.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [pool[i], pool[j]] = [pool[j], pool[i]];
                }
                questionsToLaunch = pool.slice(0, 10);
            }
            if (questionsToLaunch.length === 0) {
                if (typeof showNotification === 'function') showNotification('⚠️ Select an exam folder to start practicing!');
                jumpToSection([activeExam]);
                return;
            }
            if (typeof window.launchCustomQuestionSet === 'function') {
                window.launchCustomQuestionSet(sessionTitle, questionsToLaunch, 'timed');
            }
        } catch (e) {
            if (typeof showNotification === 'function') showNotification('⚠️ Error launching session: ' + e.message);
        } finally {
            if (btn) { btn.disabled = false; btn.innerText = 'Launch Clinic Session →'; }
        }
    }

    function launchCustomStudioWithPreselection(optionalExamKey) {
        const inv = window.getLivePlatformInventory();
        const chosenExam = optionalExamKey || homeStudioState.exam || inv.exams[0] || '';
        if (!chosenExam) { forceCwStep1(); return; }
        window.cwPath = chosenExam;
        window.cwDiff = homeStudioState.diff || 'Mixed';
        window.cwLimit = Number(homeStudioState.limit) || 45;
        window.cwSelectedSubjects = [];
        window.cwSelectedChapters = [];
        if (window.McqsRouter) window.McqsRouter.navigate('/custom-setup');
        else window.location.hash = '#/custom-setup';
        setTimeout(() => {
            if (typeof window.cwStep2 === 'function') {
                window.cwStep2();
                const diffEl = document.getElementById('cwDiffSelect');
                if (diffEl) diffEl.value = window.cwDiff;
                const numEl = document.getElementById('cwNum');
                if (numEl) numEl.value = String(window.cwLimit);
            }
        }, 60);
    }

    function startHeroDynamicAnimations(inv) {
        if (_heroRotatorInterval) clearInterval(_heroRotatorInterval);
        let examIdx = 0;
        _heroRotatorInterval = setInterval(() => {
            const rotEl = document.getElementById('mcqsHeroRotatingExam');
            if (rotEl && inv.exams.length > 1) {
                examIdx = (examIdx + 1) % inv.exams.length;
                rotEl.style.opacity = '0';
                setTimeout(() => {
                    if (rotEl) {
                        rotEl.innerText = `${formatCleanTopicTitle(inv.exams[examIdx])} aspirants.`;
                        rotEl.style.opacity = '1';
                    }
                }, 220);
            }
        }, 3400);
    }

    function renderPriorityHomeWorkspace() {
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const inv = window.getLivePlatformInventory();
        const examListText = inv.exams.map((e) => formatCleanTopicTitle(e)).join(' • ') || 'NEET • JEE • Boards • GK';
        const firstExamClean = formatCleanTopicTitle(inv.exams[0] || 'NEET');
        const activeUser = window.currentUser || (typeof currentUser !== 'undefined' ? currentUser : null);

        mc.innerHTML = `<div class="page-transition mcqs-home-master-stack">
            <section class="mcqs-arch-surface mcqs-tier-hero">
                <div class="mcqs-hero-grid">
                    <div class="mcqs-hero-left-col">
                        <div>
                            <div class="mcqs-status-pill"><span class="mcqs-pulse-dot"></span><span>Live Exam Suite: <b style="color:var(--accent-primary);">${esc(examListText)}</b></span></div>
                            <h1 class="mcqs-hero-title">Smart MCQ practice &amp; testing for serious <span id="mcqsHeroRotatingExam" class="mcqs-gold-word">${esc(firstExamClean)} aspirants.</span></h1>
                            <p class="mcqs-hero-desc">Master line-by-line NCERT &amp; PYQ questions across <b>Easy, Medium, Hard &amp; Mixed</b> tiers, build full-length <b>20–250 MCQ custom mock tests</b>, and solve doubts 24/7 with AI Tutor.</p>
                            <div class="mcqs-cta-row">
                                <button type="button" class="mcqs-btn-gold" onclick="scrollToWebsiteSection('mcqs-home-categories-anchor')">Explore Workspaces &darr;</button>
                                <button type="button" class="mcqs-btn-glass" onclick="scrollToWebsiteSection('mcqs-mistake-clinic-anchor')">Mistake Clinic</button>
                                <button type="button" class="mcqs-btn-glass" onclick="openAIModal()">Ask AI</button>
                            </div>
                        </div>
                        <div class="mcqs-kpi-strip">
                            <div class="mcqs-kpi-box"><div class="mcqs-kpi-val" style="color:var(--accent-primary);">${inv.examCount} Exams</div><div class="mcqs-kpi-lbl">Active Suites</div></div>
                            <div class="mcqs-kpi-box"><div class="mcqs-kpi-val" style="color:var(--status-info);">${inv.totalSubfolders}+</div><div class="mcqs-kpi-lbl">Chapters &amp; Topics</div></div>
                            <div class="mcqs-kpi-box"><div class="mcqs-kpi-val" style="color:var(--status-success);">20–250</div><div class="mcqs-kpi-lbl">Custom Mock MCQs</div></div>
                            <div class="mcqs-kpi-box"><div class="mcqs-kpi-val" style="color:var(--status-purple);">4 Tiers</div><div class="mcqs-kpi-lbl">Easy • Med • Hard • Mixed</div></div>
                        </div>
                    </div>
                    <div id="mcqsSim1DiagnosticMount"></div>
                </div>
            </section>

            <section id="mcqs-home-categories-anchor" class="mcqs-home-workspace-grid mcqs-tier-workspaces">
                <div class="card" style="padding:16px; margin-bottom:0; min-width:0;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:14px; border-bottom:1px solid var(--border-subtle); padding-bottom:10px;">
                        <div><h2 style="margin:0; font-size:16.5px; font-weight:800;">Select Exam Workspace</h2><span style="font-size:11.5px; color:var(--text-secondary);">Tap any exam card or jump directly to MCQs, NCERT Books &amp; PYQs</span></div>
                        <button type="button" class="mcqs-btn-glass" onclick="window.location.hash='#/progress'" style="padding:6px 12px; font-size:11.5px;">My Analytics &rarr;</button>
                    </div>
                    <div id="mcqsExamWorkspacesMount"></div>
                </div>
                <div style="min-width:0;">${buildRemadeQuickLinksAndEssentialHtml()}</div>
            </section>

            <section class="card mcqs-tier-workspaces" style="padding:20px 22px; margin-bottom:0; border-color:var(--accent-border);">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:14px; margin-bottom:14px; border-bottom:1px solid var(--border-subtle); padding-bottom:12px;">
                    <div>
                        <div style="display:inline-flex; align-items:center; gap:6px; background:var(--accent-soft); border:1px solid var(--accent-border); color:var(--accent-primary); padding:3px 10px; border-radius:999px; font-size:10.5px; font-weight:800; margin-bottom:6px;">OFFICIAL NTA CBT SIMULATOR • ${activeUser ? 'UNLOCKED' : 'SIGN-IN REQUIRED'}</div>
                        <h2 style="margin:0; font-size:19px; font-weight:900;">All-India NTA CBT Mock Test Arena</h2>
                        <p style="margin:4px 0 0 0; font-size:12.5px; color:var(--text-secondary); max-width:680px;">Fixed exam-day timers, official subject weightage, zero repeated correct questions, and dedicated CBT AIR Leaderboards.</p>
                    </div>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <button type="button" class="mcqs-btn-gold" onclick="window.openCbtArena('tests')">Enter CBT Arena &rarr;</button>
                        <button type="button" class="mcqs-btn-glass" onclick="window.openCbtArena('leaderboard')">CBT AIR Leaderboard</button>
                    </div>
                </div>
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:12px;">
                    ${inv.exams.filter((ex) => !/\bboards?\b|general\s*knowledge|\bgk\b/i.test(`${ex} ${formatCleanTopicTitle(ex)}`)).map((ex) => {
                        const clean = formatCleanTopicTitle(ex);
                        const isNeet = /neet/i.test(clean);
                        const isJee = /jee/i.test(clean);
                        const safeEx = ex.replace(/'/g, "\\'");
                        const spec = isNeet ? '180 Fixed Qs • 180 Min • 720 Marks' : (isJee ? '75 Fixed Qs • 180 Min • 300 Marks' : 'Official Timed CBT • Zero Repeats');
                        return `<div onclick="window.openCbtArena('tests', '${safeEx}')" style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-left:3px solid ${isNeet ? '#10b981' : (isJee ? '#38bdf8' : '#fdb813')}; border-radius:10px; padding:13px 15px; cursor:pointer; display:flex; justify-content:space-between; align-items:center; gap:12px;">
                            <div><div style="font-size:15px; font-weight:800;">${esc(clean)} Official CBT</div><div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;">${spec}</div></div>
                            <span style="color:var(--accent-primary); font-size:12px; font-weight:800; white-space:nowrap;">Start &rarr;</span>
                        </div>`;
                    }).join('')}
                </div>
            </section>

            <section class="mcqs-studios-split-grid mcqs-tier-studios">
                <div id="mcqsCustomStudioMount" style="min-width:0;"></div>
                <div id="mcqsSmartClinicMount" style="min-width:0;"></div>
            </section>
        </div>`;

        renderSim1DiagnosticDashboard();
        renderExamWorkspaceCardsGrid();
        renderCustomMockStudioCard();
        renderSmartMistakeClinicCard();
        startHeroDynamicAnimations(inv);
        window.syncRealStudentDiagnostics(false);
    }

    // ======================================================================
    // 2. MODERNIZED INNER FOLDER VIEW & LEAF ENDPOINT UPGRADE
    // ======================================================================
    function classifySubtopicModuleBadge(cleanName, fullCheckPath, typeValue, childKeys) {
        if (String(fullCheckPath || '').startsWith('Daily Quiz Challenge > ')) return { badge: 'Daily Mix', desc: 'Fresh mix of all subjects & difficulties' };
        const lower = cleanName.toLowerCase();
        if (lower === 'easy') return { badge: 'Warmup Tier', desc: 'NCERT direct & foundational concepts' };
        if (lower === 'medium') return { badge: 'Standard Tier', desc: 'Exam-level conceptual & statement MCQs' };
        if (lower === 'hard') return { badge: 'Rank Booster', desc: 'Multi-concept, assertion & analytical MCQs' };
        if (lower === 'mixed') return { badge: 'Shuffled Mix', desc: 'Balanced Easy, Medium & Hard mix' };
        if (typeValue === 'pdf' || /ncert book|ebook|textbook|notes|syllabus|formula/.test(lower)) return { badge: 'PDF Library', desc: 'Read in-app or download study material' };
        if (/pyq|previous year|past paper|archive/.test(lower)) return { badge: 'Past Papers', desc: 'Authentic year-wise solved questions' };
        if (/mock test|test series|grand test|full test/.test(lower)) return { badge: 'Test Series', desc: 'Full & part-syllabus timed mock exams' };
        if (/mcqs practice|mcq practice|question bank/.test(lower)) return { badge: 'Chapter MCQs', desc: 'NCERT line-by-line practice' };
        if (childKeys.length > 0) return { badge: `${childKeys.length} Subtopics`, desc: `Explore ${childKeys.length} modules inside ${cleanName}` };
        return { badge: 'Practice', desc: `Launch ${cleanName} practice questions` };
    }

    function renderModernizedInnerFolderView() {
        const mc = document.getElementById('dynamic-content');
        if (!mc) return false;

        const checkPath = currentPath.join(' > ');
        const keysArr = window.getDirectChildrenOfPath(currentPath);
        if (keysArr.length === 0) return false;

        const folderClean = getTopicDisplayName(currentPath, currentPath[currentPath.length - 1]);
        const rootExam = currentPath[0];
        const cleanRootExam = getTopicDisplayName([rootExam], rootExam);
        const safeRootExamJs = rootExam.replace(/'/g, "\\'");
        const folderTheme = getAutoTopicTheme(folderClean, getTopicDisplayIcon(currentPath), 0, null, '📂', null, checkPath);
        const pathStats = window.getRealStatsForPathPrefix(checkPath);

        let crumbsHtml = `<span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span>`;
        currentPath.forEach((seg, idx) => {
            const cleanSeg = getTopicDisplayName(currentPath.slice(0, idx + 1), seg);
            const isLast = idx === currentPath.length - 1;
            const jsonTrail = esc(JSON.stringify(currentPath.slice(0, idx + 1)));
            crumbsHtml += `<span style="color:var(--text-muted-soft); font-size:12px;">›</span><span class="mcqs-crumb-pill ${isLast ? 'active' : ''}" data-mcqs-action="jump-path" data-path-json="${jsonTrail}">${esc(cleanSeg)}</span>`;
        });

        let subSearchHtml = '';
        if (isSubtopicSearchEnabledForPath(checkPath, keysArr.length)) {
            const ph = esc(getSubtopicSearchPlaceholder(checkPath, folderClean));
            subSearchHtml = `<div class="subtopic-search-container" style="margin:14px 0 0 0;">
                <div class="subtopic-search-box">
                    <span class="subtopic-search-icon">🔍</span>
                    <input type="text" id="subtopicSearchInput" class="subtopic-search-input" placeholder="${ph}" oninput="handleSubtopicLiveSearch()" onfocus="handleSubtopicLiveSearch()" onblur="setTimeout(() => { const d = document.getElementById('subtopicSearchDropdown'); if(d) d.style.display='none'; }, 220)">
                    <button type="button" id="subtopicSearchClearBtn" class="subtopic-search-clear" onclick="clearSubtopicLiveSearch()" title="Clear search">✕</button>
                </div>
                <div id="subtopicSearchDropdown" class="subtopic-search-dropdown"></div>
            </div>`;
        }

        let colorIdx = 0;
        const usedColors = new Set(), usedIcons = new Set();

        const cardsHtml = keysArr.map((key) => {
            const fullChildPath = `${checkPath} > ${key}`;
            const topicMeta = customTopicTypes[fullChildPath];
            const typeValue = topicMeta ? (typeof topicMeta === 'object' ? topicMeta.type : topicMeta) : null;
            const isDailyChild = checkPath === 'Daily Quiz Challenge';
            const customIcon = topicMeta && typeof topicMeta === 'object' && topicMeta.icon ? topicMeta.icon : (isDailyChild ? getTopicDisplayIcon([key]) : null);
            const rawDisplay = topicMeta && topicMeta.displayName ? topicMeta.displayName : (isDailyChild ? getTopicDisplayName([key], key) : key);
            const displayKey = formatCleanTopicTitle(rawDisplay);
            const iconData = getAutoTopicTheme(displayKey, customIcon, colorIdx++, usedColors, typeValue === 'pdf' ? '📄' : (typeValue === 'mcq' ? '📝' : null), usedIcons, fullChildPath);

            const grandChildren = window.getDirectChildrenOfPath([...currentPath, key]);
            const info = classifySubtopicModuleBadge(displayKey, fullChildPath, typeValue, grandChildren);
            const childStats = window.getRealStatsForPathPrefix(fullChildPath);

            const topRightBadge = childStats.solved > 0
                ? `<span style="font-size:10.5px; font-weight:800; background:var(--status-success-bg); color:var(--status-success); border:1px solid var(--status-success-border); padding:3px 9px; border-radius:999px; white-space:nowrap;">${childStats.solved} Solved • ${childStats.acc}%</span>`
                : `<span style="font-size:10.5px; font-weight:700; background:var(--bg-elevated); color:var(--text-secondary); border:1px solid var(--border-subtle); padding:3px 9px; border-radius:999px; white-space:nowrap;">${esc(info.badge)}</span>`;

            let nestedChipsHtml = '';
            if (grandChildren.length > 0) {
                const isDifficultySet = grandChildren.every((gk) => ['easy', 'medium', 'hard', 'mixed'].includes(formatCleanTopicTitle(gk).toLowerCase()));
                if (isDifficultySet) {
                    const diffColors = { easy: '#10b981', medium: '#eab308', hard: '#f43f5e', mixed: '#a855f7' };
                    const pills = grandChildren.map((gk) => {
                        const cleanG = formatCleanTopicTitle(gk);
                        const dCol = diffColors[cleanG.toLowerCase()] || '#38bdf8';
                        const chipJson = esc(JSON.stringify([...currentPath, key, gk]));
                        return `<span data-mcqs-action="jump-path" data-mcqs-stop="1" data-path-json="${chipJson}" style="background:var(--bg-elevated); border:1px solid ${dCol}; color:var(--text-primary); padding:4px 9px; border-radius:7px; font-size:10.5px; font-weight:800; cursor:pointer;">${esc(cleanG)} &rarr;</span>`;
                    }).join('');
                    nestedChipsHtml = `<div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:10px;">${pills}</div>`;
                } else {
                    const subChipColors = new Set();
                    const previewChips = grandChildren.slice(0, 4).map((gk, gIdx) => {
                        const gFull = `${fullChildPath} > ${gk}`;
                        const cleanG = getTopicDisplayName(gFull, gk);
                        const gTheme = getAutoTopicTheme(cleanG, getTopicDisplayIcon(gFull), gIdx, subChipColors, '📘', null, gFull);
                        const chipJson = esc(JSON.stringify([...currentPath, key, gk]));
                        return `<span class="mcqs-subfolder-chip" data-mcqs-action="jump-path" data-mcqs-stop="1" data-path-json="${chipJson}">${gTheme.i === 'NONE' ? '' : `<span style="color:${gTheme.c};">${gTheme.i}</span>`} <span>${esc(cleanG)}</span></span>`;
                    }).join('');
                    const moreCount = grandChildren.length > 4 ? `<span style="font-size:10.5px; color:var(--text-secondary); align-self:center; font-weight:700;">+${grandChildren.length - 4} more</span>` : '';
                    nestedChipsHtml = `<div class="mcqs-subfolder-chip-row" style="margin-top:10px;">${previewChips}${moreCount}</div>`;
                }
            }

            return `<div class="category-tile mcqs-modern-subtopic-card" data-tile-title="${esc(displayKey)}" style="--topic-color:${iconData.c};" data-mcqs-action="navigate-to" data-key="${esc(key)}">
                <div>
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:8px;">
                        <div style="display:flex; align-items:center; gap:11px; min-width:0;">
                            ${iconData.i === 'NONE' ? '' : `<div style="width:42px; height:42px; border-radius:12px; background:var(--bg-elevated); border:1px solid var(--border-subtle); color:${iconData.c}; display:flex; align-items:center; justify-content:center; font-size:20px; flex-shrink:0;">${iconData.i}</div>`}
                            <div style="min-width:0;">
                                <div style="font-size:15.5px; font-weight:800; line-height:1.25; display:flex; align-items:center; gap:6px; flex-wrap:wrap;"><span>${esc(displayKey)}</span>${window.McqsSyllabusPriority ? window.McqsSyllabusPriority.renderBadgeHtml(fullChildPath, true) : ''}${window.McqsFormulaHub ? window.McqsFormulaHub.renderChapterBadgeHtml(fullChildPath) : ''}</div>
                                <div style="font-size:11.5px; color:var(--text-secondary); margin-top:3px;">${esc(info.desc)}</div>
                            </div>
                        </div>
                        ${topRightBadge}
                    </div>
                    ${nestedChipsHtml}
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid var(--border-subtle); padding-top:9px; margin-top:12px; font-size:12px; font-weight:800; color:${iconData.c};">
                    <span>${isDailyChild ? (isDailyQuizDoneTodayLocally(`Daily Quiz Challenge > ${key}`) ? 'Done Today • 12:01 AM' : '20 MCQs • Exam Weightage') : (grandChildren.length > 0 ? `${grandChildren.length} Modules Inside` : 'Open &amp; Practice')}</span>
                    <span>${isDailyChild ? 'Start Quiz &rarr;' : 'Explore &rarr;'}</span>
                </div>
            </div>`;
        }).join('');

        mc.innerHTML = `<div class="page-transition">
            <div class="mcqs-inner-command-header">
                <div class="mcqs-crumb-bar">${crumbsHtml}</div>
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                    <div style="display:flex; align-items:center; gap:12px; min-width:0;">
                        <div style="width:46px; height:46px; border-radius:12px; background:var(--bg-elevated); border:1px solid var(--border-subtle); color:${folderTheme.c}; display:flex; align-items:center; justify-content:center; font-size:22px; flex-shrink:0;">${folderTheme.i === 'NONE' ? '📂' : folderTheme.i}</div>
                        <div style="min-width:0;">
                            <h1 style="margin:0; font-size:clamp(20px, 2.5vw, 27px); font-weight:900; line-height:1.15;">${esc(folderClean)}</h1>
                            <div style="font-size:12.5px; color:var(--text-secondary); margin-top:3px;"><b style="color:var(--status-warning);">${keysArr.length} Modules</b> available${pathStats.solved > 0 ? ` • <b style="color:var(--status-success);">${pathStats.solved} Solved (${pathStats.acc}%)</b>` : ''}</div>
                        </div>
                    </div>
                    <div class="ad-header-actions" style="flex-wrap:wrap;">
                        ${window.McqsFormulaHub && window.McqsFormulaHub.getSheetCountForPath(checkPath) > 0 ? `<button type="button" class="mcqs-btn-glass" onclick="window.McqsFormulaHub.openChapterSheetModal('${encodeURIComponent(checkPath)}')">📐 Formula Sheet (${window.McqsFormulaHub.getSheetCountForPath(checkPath)})</button>` : ''}
                        ${rootExam !== 'Daily Quiz Challenge' ? `<button type="button" class="mcqs-btn-gold" onclick="launchCustomStudioWithPreselection('${safeRootExamJs}')" style="padding:9px 14px; font-size:12.5px;">Custom ${esc(cleanRootExam)} Mock</button><button type="button" class="mcqs-btn-glass" onclick="window.location.hash='#/progress/${encodeURIComponent(rootExam)}'" style="padding:9px 12px; font-size:12.5px;">Stats</button>` : ''}
                    </div>
                </div>
                ${subSearchHtml}
            </div>
            <div class="mcqs-inner-subtopics-grid" id="activeSubtopicCategoryGrid">${cardsHtml}</div>
        </div>`;
        return true;
    }

    function upgradeOldEndpointCardIfRendered() {
        const mc = document.getElementById('dynamic-content');
        if (!mc || !Array.isArray(currentPath) || currentPath.length === 0) return;
        const card = mc.querySelector(':scope > .card');
        if (!card || card.dataset.mvEndpointModernized === 'true') return;
        const startBtn = card.querySelector('button[onclick="forceStartQuiz()"]');
        const isEmptyNotice = !startBtn && card.innerText.includes('no subtopics yet');
        if (!startBtn && !isEmptyNotice) return;

        const isDaily = currentPath[0] === 'Daily Quiz Challenge' && currentPath.length >= 2;
        const targetPathForMeta = isDaily ? [currentPath[1]] : currentPath;
        const dailyPathKey = isDaily ? `Daily Quiz Challenge > ${currentPath[1]}` : '';
        const cleanTitle = getTopicDisplayName(targetPathForMeta, targetPathForMeta[targetPathForMeta.length - 1]);
        const rootExamClean = isDaily ? cleanTitle : getTopicDisplayName([currentPath[0]], currentPath[0]);
        const theme = getAutoTopicTheme(cleanTitle, getTopicDisplayIcon(targetPathForMeta), 0, null, isEmptyNotice ? '📂' : '📝', null, targetPathForMeta.join(' > '));
        const lowerRoot = String(rootExamClean || '').toLowerCase();
        const marking = (lowerRoot.includes('neet') || lowerRoot.includes('jee'))
            ? { badge: '✔ +4 Correct • ✖ −1 Negative', color: 'var(--status-warning)' }
            : { badge: '✔ +1 Correct • No Negative Marking', color: 'var(--status-success)' };

        let crumbsHtml = `<span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span>`;
        currentPath.forEach((seg, idx) => {
            const cleanSeg = isDaily && idx === 1 ? getTopicDisplayName([seg], seg) : getTopicDisplayName(currentPath.slice(0, idx + 1), seg);
            const isLast = idx === currentPath.length - 1;
            const jsonTrail = esc(JSON.stringify(currentPath.slice(0, idx + 1)));
            crumbsHtml += `<span style="color:var(--text-muted-soft);">›</span><span class="mcqs-crumb-pill ${isLast ? 'active' : ''}" data-mcqs-action="jump-path" data-path-json="${jsonTrail}">${esc(cleanSeg)}</span>`;
        });

        if (isEmptyNotice) {
            mc.innerHTML = `<div class="mv-shell page-transition">
                <div class="mcqs-inner-command-header" style="margin-bottom:0;"><div class="mcqs-crumb-bar">${crumbsHtml}</div><h1 style="margin:0; font-size:22px; font-weight:900;">${esc(cleanTitle)}</h1></div>
                <div class="mv-panel" style="text-align:center; padding:38px 20px;"><h3>Coming Soon</h3><p style="color:var(--text-secondary); margin:8px auto 18px auto; max-width:420px;">This section has no subtopics or files uploaded yet.</p><button class="mcqs-btn-glass" onclick="goBack()">❮ Go Back</button></div>
            </div>`;
            return;
        }

        const dailyDoneToday = isDaily && isDailyQuizDoneTodayLocally(dailyPathKey);
        const primaryCtaLabel = isDaily ? (dailyDoneToday ? 'View Result &amp; Timer' : 'Start Daily Quiz &rarr;') : 'Start Practice &rarr;';
        const chapPath = currentPath.join(' > ');
        const escChap = chapPath.replace(/'/g, "\\'");
        const isSavedOff = !isDaily && typeof window.isChapterDownloadedOffline === 'function' && window.isChapterDownloadedOffline(chapPath);

        mc.innerHTML = `<div class="mv-shell page-transition">
            <div class="mcqs-inner-command-header" style="margin-bottom:0;">
                <div class="mcqs-crumb-bar">${crumbsHtml}</div>
                <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px;">
                    <div style="display:flex; align-items:center; gap:12px;">
                        <div style="width:46px; height:46px; border-radius:12px; background:var(--bg-elevated); border:1px solid var(--border-subtle); color:${theme.c}; display:flex; align-items:center; justify-content:center; font-size:22px; flex-shrink:0;">${theme.i === 'NONE' ? '📝' : theme.i}</div>
                        <div><h1 style="margin:0; font-size:clamp(19px, 2.5vw, 25px); font-weight:900;">${esc(isDaily ? `${cleanTitle} Daily Quiz` : `${cleanTitle} Practice`)}</h1><div style="font-size:12px; color:var(--text-secondary); margin-top:2px;">${esc(rootExamClean)} • ${marking.badge}</div></div>
                    </div>
                </div>
            </div>
            <div class="mv-panel" style="display:flex; flex-direction:column; gap:12px;">
                ${!isDaily && window.McqsFormulaHub ? window.McqsFormulaHub.renderPreQuizSkimBannerHtml(chapPath) : ''}
                <div class="mv-endpoint-actions">
                    <button type="button" class="mcqs-btn-gold mv-btn-primary" onclick="forceStartQuiz()">${primaryCtaLabel}</button>
                    ${!isDaily ? `<button type="button" id="btnEndpointOfflineToggle" class="mcqs-btn-glass mv-btn-secondary" onclick="(async(btn)=>{ btn.disabled=true; if(window.isChapterDownloadedOffline('${escChap}')){ if(confirm('Remove from offline storage?')){ await window.removeOfflineChapter('${escChap}'); btn.innerHTML='Download Offline'; } } else { btn.innerHTML='Downloading...'; const ok=await window.downloadChapterForOffline('${escChap}'); btn.innerHTML=ok?'Saved Offline':'Download Offline'; } btn.disabled=false; })(this)">${isSavedOff ? 'Saved Offline' : 'Download Offline'}</button>` : ''}
                    <button type="button" class="mcqs-btn-glass mv-btn-secondary" onclick="goBack()">❮ Go Back</button>
                </div>
            </div>
        </div>`;
    }

    // ======================================================================
    // 3. CUSTOM PRACTICE STEP 1 & STEP 2 (CLEAN SINGLE DEFINITION)
    // ======================================================================
    function cwSetQuickDiff(diffVal) {
        const sel = document.getElementById('cwDiffSelect');
        if (sel) sel.value = diffVal;
        document.querySelectorAll('.cw-diff-quick-pill').forEach((btn) => btn.classList.toggle('active', btn.dataset.diff === diffVal));
    }

    function cwSetQuickCount(numVal) {
        const inp = document.getElementById('cwNum');
        if (inp) inp.value = String(numVal);
        document.querySelectorAll('.cw-count-quick-pill').forEach((btn) => btn.classList.toggle('active', Number(btn.dataset.count) === Number(numVal)));
        if (typeof cwValidateLimit === 'function') cwValidateLimit();
    }

    function cwStep1() {
        document.body.classList.add('hide-ai-btn', 'hide-bottom-bar');
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = 'Home / Custom Practice';

        const excludedSet = new Set((window.customPracticeConfig && Array.isArray(window.customPracticeConfig.excludedExams)) ? window.customPracticeConfig.excludedExams : []);
        const rootKeys = window.getLiveActiveExamCategories().filter((k) => !excludedSet.has(k));
        const usedColors = new Set(), usedIcons = new Set();

        const examCardsHtml = rootKeys.map((k, idx) => {
            const cleanKey = getTopicDisplayName([k], k);
            const safeKey = k.replace(/'/g, "\\'");
            const th = getAutoTopicTheme(cleanKey, getTopicDisplayIcon([k]), idx, usedColors, '🎯', usedIcons, k);
            const catalog = typeof buildCwCatalogForExam === 'function' ? buildCwCatalogForExam(k) : [];
            const subjCount = catalog.length;
            const chapCount = catalog.reduce((acc, s) => acc + (Array.isArray(s.chapters) ? s.chapters.length : 0), 0);

            return `<div class="mcqs-modern-subtopic-card" style="--topic-color:${th.c};" onclick="cwSetPath('${safeKey}')">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:10px;">
                    <div style="display:flex; align-items:center; gap:12px;">
                        ${th.i === 'NONE' ? '' : `<div style="width:44px; height:44px; border-radius:10px; background:var(--bg-elevated); border:1px solid var(--border-subtle); color:${th.c}; display:flex; align-items:center; justify-content:center; font-size:21px;">${th.i}</div>`}
                        <div><div style="font-size:17px; font-weight:800;">${esc(cleanKey)}</div><div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;">${subjCount > 0 ? `${subjCount} Subjects • ${chapCount || 'All'} Chapters` : 'Custom Mock Ready'}</div></div>
                    </div>
                    <span style="font-size:10.5px; font-weight:800; color:var(--text-secondary); background:var(--bg-elevated); border:1px solid var(--border-subtle); padding:3px 9px; border-radius:999px;">20–250 MCQs</span>
                </div>
                <div style="display:flex; justify-content:space-between; border-top:1px solid var(--border-subtle); padding-top:10px; margin-top:8px; font-size:12px; font-weight:800; color:${th.c};"><span>Configure ${esc(cleanKey)} Mock</span><span>Select &rarr;</span></div>
            </div>`;
        }).join('');

        mc.innerHTML = `<div class="mv-shell page-transition">
            <div class="mcqs-inner-command-header" style="margin-bottom:0;">
                <div class="mcqs-crumb-bar"><span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span><span style="color:var(--text-muted-soft);">›</span><span class="mcqs-crumb-pill active">Custom Practice Studio</span></div>
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                    <div><h1 style="margin:0; font-size:clamp(20px, 2.5vw, 26px); font-weight:900;">Custom Practice Setup</h1><div style="font-size:12.5px; color:var(--text-secondary); margin-top:3px;">Mix multiple subjects &amp; chapters and generate a tailored 20–250 MCQ mock test.</div></div>
                    <button type="button" class="mv-action-pill" onclick="goHome()">❮ Back to Home</button>
                </div>
                <div class="mv-stepper"><span class="mv-step-chip active">1. Select Target Exam</span><span style="color:var(--text-muted-soft);">›</span><span class="mv-step-chip">2. Subjects, Chapters &amp; Launch</span></div>
            </div>
            <div class="mcqs-inner-subtopics-grid">${examCardsHtml || '<div class="mv-panel">No exams enabled yet.</div>'}</div>
        </div>`;
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function cwStep2() {
        document.body.classList.add('hide-ai-btn', 'hide-bottom-bar');
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const cleanExam = getTopicDisplayName([window.cwPath], window.cwPath);
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = `Home / Custom Practice / ${cleanExam}`;

        if (!appData[window.cwPath]) { cwStep1(); return; }

        window.cwSubjectCatalog = buildCwCatalogForExam(window.cwPath).map((s) => ({
            ...s,
            label: getTopicDisplayName(s.fullPath, s.label),
            chapters: Array.isArray(s.chapters) ? s.chapters.map((c) => ({ ...c, label: getTopicDisplayName(c.fullPath, c.label) })) : []
        }));

        if (window.cwSelectedSubjects.length === 0 && window.cwSubjectCatalog.length > 0) {
            window.cwSelectedSubjects = [window.cwSubjectCatalog[0].fullPath];
        }

        const usedSubjColors = new Set(), usedSubjIcons = new Set();
        const subjectsGridHtml = window.cwSubjectCatalog.map((s, idx) => {
            const isChecked = window.cwSelectedSubjects.includes(s.fullPath);
            const iconObj = getAutoTopicTheme(s.label, getTopicDisplayIcon(s.fullPath), idx, usedSubjColors, '📘', usedSubjIcons, s.fullPath);
            return `<label class="cw-check-card ${isChecked ? 'selected' : ''}" id="cwSubjCard_${idx}" style="border-left:3px solid ${iconObj.c};">
                <input type="checkbox" value="${esc(s.fullPath)}" ${isChecked ? 'checked' : ''} onchange="cwToggleSubject(this, ${idx})">
                <div style="min-width:0; flex:1;"><div style="font-size:13.5px; font-weight:700; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(s.label)}</div><div style="font-size:10.5px; color:var(--text-secondary);">${s.chapters.length > 0 ? `${s.chapters.length} Chapters` : 'Direct Practice'}</div></div>
            </label>`;
        }).join('');

        const activeDiff = window.cwDiff || 'Mixed';
        const activeLimit = Number(window.cwLimit) >= 20 && Number(window.cwLimit) <= 250 ? Number(window.cwLimit) : 45;

        mc.innerHTML = `<div class="mv-shell page-transition">
            <div class="mcqs-inner-command-header" style="margin-bottom:0;">
                <div class="mcqs-crumb-bar"><span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span><span style="color:var(--text-muted-soft);">›</span><span class="mcqs-crumb-pill" onclick="cwStep1()">Custom Practice</span><span style="color:var(--text-muted-soft);">›</span><span class="mcqs-crumb-pill active">${esc(cleanExam)}</span></div>
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                    <div><h1 style="margin:0; font-size:clamp(19px, 2.4vw, 25px); font-weight:900;">Customize Your ${esc(cleanExam)} Mock Test</h1><div style="font-size:12px; color:var(--text-secondary); margin-top:3px;">Select subjects, filter chapters, set difficulty &amp; question count.</div></div>
                    <button type="button" class="mv-action-pill" onclick="cwStep1()">❮ Change Exam</button>
                </div>
            </div>
            <div class="mv-panel">
                <div class="mv-panel-head"><h3 class="mv-panel-title">1. Select Subject(s)</h3><div style="display:flex; gap:7px;"><button type="button" class="mv-action-pill gold" onclick="cwSelectAllSubjects(true)">Select All</button><button type="button" class="mv-action-pill" onclick="cwSelectAllSubjects(false)">Clear</button></div></div>
                <div class="cw-multi-grid" id="cwSubjectsContainer">${subjectsGridHtml || '<p style="color:var(--text-secondary);">No subjects configured yet.</p>'}</div>
            </div>
            <div class="mv-panel">
                <div class="mv-panel-head"><h3 class="mv-panel-title">2. Select Chapters <span id="cwSelectedChapCount" style="color:var(--accent-primary);"></span></h3><div style="display:flex; gap:7px;"><button type="button" class="mv-action-pill gold" onclick="cwSelectAllChapters(true)">All Chapters</button><button type="button" class="mv-action-pill" onclick="cwSelectAllChapters(false)">Clear</button></div></div>
                <div class="cw-chapter-search-wrap"><input type="text" id="cwChapterSearchInput" class="cw-chapter-search-input" placeholder="Search specific chapters..." oninput="cwFilterChaptersLive()" onfocus="cwFilterChaptersLive()" onblur="setTimeout(() => { const s = document.getElementById('cwChapterSuggestions'); if(s) s.style.display='none'; }, 200)"><div id="cwChapterSuggestions" class="cw-chapter-suggestions"></div></div>
                <div class="cw-multi-grid" id="cwChaptersContainer"></div>
            </div>
            <div class="mv-panel">
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(250px, 1fr)); gap:18px; margin-bottom:16px;">
                    <div>
                        <div style="font-size:12px; font-weight:800; text-transform:uppercase; margin-bottom:8px;">3. Difficulty Level</div>
                        <div class="mv-quick-pills-row">${['Mixed', 'Easy', 'Medium', 'Hard'].map((d) => `<button type="button" class="mv-quick-pill cw-diff-quick-pill ${activeDiff === d ? 'active' : ''}" data-diff="${d}" onclick="cwSetQuickDiff('${d}')">${d}</button>`).join('')}</div>
                        <select id="cwDiffSelect" class="input-field" style="margin-bottom:0;" onchange="cwSetQuickDiff(this.value)"><option value="Mixed" ${activeDiff === 'Mixed' ? 'selected' : ''}>Mixed</option><option value="Easy" ${activeDiff === 'Easy' ? 'selected' : ''}>Easy</option><option value="Medium" ${activeDiff === 'Medium' ? 'selected' : ''}>Medium</option><option value="Hard" ${activeDiff === 'Hard' ? 'selected' : ''}>Hard</option></select>
                    </div>
                    <div>
                        <div style="font-size:12px; font-weight:800; text-transform:uppercase; margin-bottom:8px;">4. Questions (20–250)</div>
                        <div class="mv-quick-pills-row">${[25, 45, 90, 180, 250].map((n) => `<button type="button" class="mv-quick-pill cw-count-quick-pill ${activeLimit === n ? 'active' : ''}" data-count="${n}" onclick="cwSetQuickCount(${n})">${n}</button>`).join('')}</div>
                        <input type="number" id="cwNum" class="input-field" style="margin-bottom:0;" value="${activeLimit}" min="20" max="250" oninput="cwValidateLimit()">
                        <div id="cwNumCaution" style="display:none; color:var(--status-danger); font-size:12px; font-weight:700; margin-top:6px;"></div>
                    </div>
                </div>
                <div class="mv-sticky-launch-bar">
                    <button type="button" class="mcqs-btn-glass" onclick="cwStep1()" style="flex:1; min-width:130px;">❮ Change Exam</button>
                    <button type="button" id="cwLaunchBtn" class="mcqs-btn-gold" onclick="cwLaunch()" style="flex:2; min-width:200px; padding:12px 18px;">Launch Custom Practice &rarr;</button>
                </div>
            </div>
        </div>`;

        cwBuildAvailableChapters();
        cwRenderChaptersList();
        cwValidateLimit();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // ======================================================================
    // 4. INSTALLED MOBILE APP STUDY WORKSPACE + 60-SECOND SPEED BLITZ
    // ======================================================================
    const saState = {
        selectedCategory: 'ALL',
        modulesExpanded: false,
        activeSlideIdx: 0,
        carouselTimer: null,
        isTouchingCarousel: false,
        blitzExam: '',
        blitzBestScore: Number(localStorage.getItem('mcqs_app_blitz_best_v1') || 0),
        blitzBestAcc: Number(localStorage.getItem('mcqs_app_blitz_best_acc_v1') || 0),
        mockExam: '',
        mockDiff: 'Mixed',
        mockLimit: 45
    };

    function relocateMobileGoalsBelowExams() {
        if (!document.body.classList.contains('mcqs-study-app-active')) return;
        const slot = document.getElementById('saGoalsAnchorSlot');
        if (!slot) return;

        const row = document.getElementById('mcqsHomeTopGoalsRow');
        if (row && row.parentElement !== slot) {
            slot.appendChild(row);
            return;
        }
        const goalBanner = document.getElementById('mcqsGoalCountdownBanner');
        const dailyStrip = document.getElementById('mcqsDailyGoalStrip');
        if ((goalBanner && !slot.contains(goalBanner)) || (dailyStrip && !slot.contains(dailyStrip))) {
            let wrap = document.getElementById('mcqsHomeTopGoalsRow');
            if (!wrap) {
                wrap = document.createElement('div');
                wrap.id = 'mcqsHomeTopGoalsRow';
            }
            if (wrap.parentElement !== slot) slot.appendChild(wrap);
            if (goalBanner && goalBanner.parentElement !== wrap) wrap.appendChild(goalBanner);
            if (dailyStrip && dailyStrip.parentElement !== wrap) wrap.appendChild(dailyStrip);
        }
    }

    function ensureMobileGoalsObserver() {
        if (window._mcqsMobileGoalsObsBound || typeof MutationObserver === 'undefined') return;
        const dc = document.getElementById('dynamic-content');
        if (!dc) return;
        window._mcqsMobileGoalsObsBound = true;
        const obs = new MutationObserver(() => {
            if (document.body.classList.contains('mcqs-study-app-active')) {
                relocateMobileGoalsBelowExams();
            }
        });
        obs.observe(dc, { childList: true });
    }
    const saBlitzGame = { questions: [], answeredIds: [], examName: '', idx: 0, score: 0, correct: 0, attempted: 0, streak: 0, timeLeft: 60, timer: null };

    function getStudentProgressSummaryForApp(examPrefix = '') {
        try {
            const uid = window.currentUser && window.currentUser.uid ? window.currentUser.uid : 'guest';
            const localMap = JSON.parse(localStorage.getItem(`mcqsprep_topic_progress_v2_${uid}`) || '{}');
            const corrSet = new Set(), wrongSet = new Set(), skipSet = new Set();
            let lastActivePath = '', lastActiveTime = 0, lastActiveAnswered = 0;

            Object.keys(localMap).forEach((pathKey) => {
                const rec = localMap[pathKey] || {};
                const resumable = pathKey && !/Custom Practice|Mistake Clinic|Skipped Recovery|Rapid Sprint|Daily Quiz Challenge/.test(pathKey);
                if (resumable && rec.inProgress && rec.inProgress.userAnswers) {
                    const cnt = Object.keys(rec.inProgress.userAnswers).length;
                    if (cnt > 0 && (rec.inProgress.updatedAt || 0) > lastActiveTime) {
                        lastActiveTime = rec.inProgress.updatedAt || 0;
                        lastActivePath = pathKey;
                        lastActiveAnswered = cnt;
                    }
                }
                if (examPrefix && !pathKey.startsWith(examPrefix)) return;
                (rec.correctIds || []).forEach((id) => corrSet.add(id));
                (rec.wrongIds || []).forEach((id) => { if (!corrSet.has(id)) wrongSet.add(id); });
                (rec.skippedIds || []).forEach((id) => { if (!corrSet.has(id) && !wrongSet.has(id)) skipSet.add(id); });
            });

            const solved = corrSet.size + wrongSet.size;
            return { solved, correct: corrSet.size, wrong: wrongSet.size, skipped: skipSet.size, wrongIds: Array.from(wrongSet), skippedIds: Array.from(skipSet), acc: solved > 0 ? Math.round((corrSet.size / solved) * 100) : 0, lastActivePath, lastActiveAnswered };
        } catch (e) {
            return { solved: 0, correct: 0, wrong: 0, skipped: 0, wrongIds: [], skippedIds: [], acc: 0, lastActivePath: '', lastActiveAnswered: 0 };
        }
    }

    function renderSaAppCustomMockCard() {
        const mount = document.getElementById('saAppCustomMockMount');
        if (!mount) return;
        const allExams = window.getLiveActiveExamCategories();
        const excludedSet = new Set((window.customPracticeConfig && Array.isArray(window.customPracticeConfig.excludedExams)) ? window.customPracticeConfig.excludedExams : []);
        const validExams = allExams.filter((k) => !excludedSet.has(k));
        const examList = validExams.length ? validExams : allExams;
        if (!saState.mockExam || !examList.includes(saState.mockExam)) saState.mockExam = examList[0] || 'NEET';

        const examCols = examList.length <= 2 ? 'cols-2' : (examList.length === 3 ? 'cols-3' : 'cols-2');
        const examPills = examList.map((ex) => `<button type="button" class="sa-studio-pill ${saState.mockExam === ex ? 'active' : ''}" onclick="saSetAppMockOption('exam', '${ex.replace(/'/g, "\\'")}')">${esc(formatCleanTopicTitle(ex))}</button>`).join('');
        const diffPills = ['Mixed', 'Easy', 'Medium', 'Hard'].map((d) => `<button type="button" class="sa-studio-pill ${saState.mockDiff === d ? 'active' : ''}" onclick="saSetAppMockOption('diff', '${d}')">${d}</button>`).join('');
        const countPills = [25, 45, 90, 180, 250].map((n) => `<button type="button" class="sa-studio-pill ${Number(saState.mockLimit) === n ? 'active' : ''}" onclick="saSetAppMockOption('limit', ${n})">${n} Q</button>`).join('');

        const cleanExam = formatCleanTopicTitle(saState.mockExam);
        const isNegExam = /neet|jee/i.test(cleanExam);
        const qNum = Number(saState.mockLimit) || 45;
        const maxMarks = qNum * (isNegExam ? 4 : 1);
        const estMin = /jee/i.test(cleanExam) ? Math.round(qNum * 2.4) : qNum;

        mount.innerHTML = `<div class="sa-custom-studio-card">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
                <span style="display:inline-flex; align-items:center; gap:5px; color:var(--accent-primary); font-size:10.5px; font-weight:900; letter-spacing:0.5px;"><span class="mcqs-ic-slot mcqs-ic-accent" data-mcqs-ic="sliders" data-ic-size="13"></span>CUSTOM MOCK STUDIO</span>
                <span style="font-size:10.5px; font-weight:700; color:var(--status-info); background:var(--status-info-bg); border:1px solid var(--status-info-border); padding:2px 8px; border-radius:999px;">20–250 MCQs</span>
            </div>
            <h3 style="margin:0 0 11px 0; font-size:16.5px; font-weight:900; letter-spacing:-0.2px;">Build Your Own Mock Test</h3>

            <div style="display:flex; flex-direction:column; gap:10px;">
                <div>
                    <div class="sa-studio-step-lbl">1. Target Exam</div>
                    <div class="sa-studio-seg-grid ${examCols}">${examPills}</div>
                </div>
                <div>
                    <div class="sa-studio-step-lbl">2. Difficulty Tier</div>
                    <div class="sa-studio-seg-grid cols-4">${diffPills}</div>
                </div>
                <div>
                    <div class="sa-studio-step-lbl">3. Question Count</div>
                    <div class="sa-studio-seg-grid cols-5">${countPills}</div>
                </div>
            </div>

            <div class="sa-studio-live-spec">
                <span><b style="color:var(--text-primary);">${esc(cleanExam)}</b> • ${esc(saState.mockDiff)}</span>
                <span style="color:var(--accent-primary);">⏱ ~${estMin}m • ${maxMarks} Marks</span>
            </div>

            <button type="button" class="mcqs-btn-gold sa-studio-launch-cta" onclick="saLaunchAppCustomMock()">Select Chapters &amp; Launch (${qNum} MCQs) &rarr;</button>
        </div>`;

        if (window.McqsIcons && typeof window.McqsIcons.hydrateChrome === 'function') {
            window.McqsIcons.hydrateChrome(mount);
        }
    }

    async function launchOrganized60sBlitz() {
        const exams = window.getLiveActiveExamCategories();
        const targetExam = saState.blitzExam || exams[0] || 'NEET';
        const cleanEx = formatCleanTopicTitle(targetExam);
        const btn = document.getElementById('btnStartOrganizedBlitz');
        if (btn) { btn.disabled = true; btn.innerText = `Loading ${cleanEx} Blitz...`; }

        let pool = [];
        try {
            if (typeof window.getFastExamPoolForTools === 'function') pool = [...(await window.getFastExamPoolForTools(targetExam, 45))];
        } catch (e) {}
        if (btn) { btn.disabled = false; btn.innerText = `Start 60s ${cleanEx} Blitz Now →`; }
        if (pool.length === 0) { jumpToSection([targetExam]); return; }

        saBlitzGame.questions = pool.sort(() => Math.random() - 0.5);
        saBlitzGame.answeredIds = [];
        saBlitzGame.examName = cleanEx;
        saBlitzGame.idx = 0; saBlitzGame.score = 0; saBlitzGame.correct = 0; saBlitzGame.attempted = 0; saBlitzGame.streak = 0; saBlitzGame.timeLeft = 60;

        let modal = document.getElementById('saRapidBlitzModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'saRapidBlitzModal';
            modal.style.cssText = 'position:fixed; inset:0; background:rgba(7,10,18,0.98); z-index:99999; display:flex; flex-direction:column; justify-content:space-between; padding:16px; box-sizing:border-box;';
            document.body.appendChild(modal);
        }
        modal.style.display = 'flex';
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
        renderSaBlitzFrame();

        if (saBlitzGame.timer) clearInterval(saBlitzGame.timer);
        saBlitzGame.timer = setInterval(() => {
            saBlitzGame.timeLeft--;
            const tEl = document.getElementById('saBlitzClockPill');
            if (tEl) tEl.innerText = `${saBlitzGame.timeLeft}s`;
            if (saBlitzGame.timeLeft <= 0) finishSaBlitzGame();
        }, 1000);
    }

    function closeSaBlitzModal() {
        if (saBlitzGame.timer) clearInterval(saBlitzGame.timer);
        const modal = document.getElementById('saRapidBlitzModal');
        if (modal) modal.style.display = 'none';
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
        renderStudyMobileAppHome();
    }

    function finishSaBlitzGame() {
        if (saBlitzGame.timer) clearInterval(saBlitzGame.timer);
        if (typeof window.recordDailyStreakProgress === 'function' && saBlitzGame.answeredIds.length > 0) {
            window.recordDailyStreakProgress(saBlitzGame.answeredIds, true);
        }
        const acc = saBlitzGame.attempted > 0 ? Math.round((saBlitzGame.correct / saBlitzGame.attempted) * 100) : 0;
        if (saBlitzGame.score > saState.blitzBestScore) { saState.blitzBestScore = saBlitzGame.score; localStorage.setItem('mcqs_app_blitz_best_v1', String(saBlitzGame.score)); }
        if (acc > saState.blitzBestAcc) { saState.blitzBestAcc = acc; localStorage.setItem('mcqs_app_blitz_best_acc_v1', String(acc)); }

        const modal = document.getElementById('saRapidBlitzModal');
        if (!modal) return;
        modal.innerHTML = `<div style="margin:auto; width:100%; max-width:360px; background:var(--bg-card); border:1px solid var(--accent-border); border-radius:16px; padding:24px 18px; text-align:center;">
            <h2 style="margin:0; font-size:20px; font-weight:900;">${esc(saBlitzGame.examName)} 60s Blitz Done!</h2>
            <div style="font-size:34px; font-weight:900; color:var(--accent-primary); margin:10px 0;">${saBlitzGame.score} pts</div>
            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin-bottom:18px;">
                <div class="mv-subcard"><div style="font-weight:900; color:var(--status-success);">${saBlitzGame.correct}</div><div style="font-size:10px; color:var(--text-secondary);">Correct</div></div>
                <div class="mv-subcard"><div style="font-weight:900; color:var(--status-info);">${acc}%</div><div style="font-size:10px; color:var(--text-secondary);">Accuracy</div></div>
                <div class="mv-subcard"><div style="font-weight:900; color:var(--accent-primary);">${saState.blitzBestScore}</div><div style="font-size:10px; color:var(--text-secondary);">Best</div></div>
            </div>
            <div style="display:flex; gap:10px;"><button type="button" class="mcqs-btn-gold" onclick="launchOrganized60sBlitz()" style="flex:1;">Play Again</button><button type="button" class="mcqs-btn-glass" onclick="closeSaBlitzModal()" style="flex:1;">Done</button></div>
        </div>`;
    }

    function answerSaBlitzOption(letter) {
        const q = saBlitzGame.questions[saBlitzGame.idx % saBlitzGame.questions.length];
        const corr = Array.isArray(q.correctAnswers) ? q.correctAnswers : ['A'];
        saBlitzGame.attempted++;
        saBlitzGame.answeredIds.push(q.id || `blitz_${Date.now()}_${saBlitzGame.idx}`);
        if (corr.includes(letter)) {
            saBlitzGame.correct++; saBlitzGame.streak++;
            saBlitzGame.score += 10 * (saBlitzGame.streak >= 3 ? 2 : 1);
        } else {
            saBlitzGame.streak = 0; saBlitzGame.score = Math.max(0, saBlitzGame.score - 2);
        }
        saBlitzGame.idx++;
        renderSaBlitzFrame();
    }

    function renderSaBlitzFrame() {
        const modal = document.getElementById('saRapidBlitzModal');
        if (!modal) return;
        const q = saBlitzGame.questions[saBlitzGame.idx % saBlitzGame.questions.length];
        modal.innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center; padding-bottom:10px; border-bottom:1px solid var(--border-subtle);">
            <div style="display:flex; align-items:center; gap:8px;">
                <span id="saBlitzClockPill" style="background:var(--status-danger); color:#fff; padding:4px 10px; border-radius:999px; font-size:13px; font-weight:900;">${saBlitzGame.timeLeft}s</span>
                <span style="color:var(--accent-primary); font-size:15px; font-weight:900;">${saBlitzGame.score} pts</span>
            </div>
            <button type="button" onclick="closeSaBlitzModal()" style="background:var(--bg-elevated); color:var(--text-primary); border:none; width:32px; height:32px; border-radius:50%; font-weight:800;">✕</button>
        </div>
        <div style="flex:1; overflow-y:auto; padding:14px 0;">
            <div style="font-size:11px; color:var(--accent-primary); font-weight:800; text-transform:uppercase; margin-bottom:6px;">${esc(saBlitzGame.examName)} Blitz • Q #${saBlitzGame.idx + 1}</div>
            <div class="quiz-question-text">${window.sanitizeHtml(q.question)}</div>
            <div style="display:flex; flex-direction:column; gap:8px;">
                ${['A', 'B', 'C', 'D'].map((letKey) => q.options?.[letKey] ? `<button type="button" class="quiz-option" onclick="answerSaBlitzOption('${letKey}')" style="text-align:left; display:flex; align-items:center; gap:10px;"><span style="font-weight:800; color:var(--accent-primary);">${letKey}</span><span>${window.sanitizeHtml(q.options[letKey])}</span></button>` : '').join('')}
            </div>
        </div>`;
        if (typeof renderMathInElement === 'function') {
            renderMathInElement(modal, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }, { left: '\\(', right: '\\)', display: false }, { left: '\\[', right: '\\]', display: true }], throwOnError: false });
        }
    }

    function renderStudyMobileAppHome() {
        if (window.McqsViewDispatcher.getMode() !== 'mobile-app') return false;
        const mc = document.getElementById('dynamic-content');
        if (!mc) return false;
        document.body.classList.add('mcqs-study-app-active');
        if (typeof window.upgradeNavbarSearchButtonLogo === 'function') window.upgradeNavbarSearchButtonLogo();
        if (typeof window.repairAndEnhanceMobileAppDock === 'function') window.repairAndEnhanceMobileAppDock();
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();

        const exams = window.getLiveActiveExamCategories();
        const activeCat = saState.selectedCategory || 'ALL';
        if (!saState.blitzExam || !exams.includes(saState.blitzExam)) saState.blitzExam = exams[0] || 'NEET';

        const bannerGradients = [
            'linear-gradient(140deg, #1b1736 0%, #0d111a 62%, #0a2522 100%)',
            'linear-gradient(140deg, #0d273d 0%, #0d111a 62%, #241336 100%)',
            'linear-gradient(140deg, #2e1120 0%, #0d111a 62%, #132145 100%)',
            'linear-gradient(140deg, #102b1e 0%, #0d111a 62%, #361a10 100%)'
        ];

        const heroSlidesHtml = exams.map((exKey, idx) => {
            const clean = getTopicDisplayName([exKey], exKey);
            const th = getAutoTopicTheme(clean, getTopicDisplayIcon([exKey]), idx, null, '📘', null, exKey);
            const directModules = window.getDirectChildrenOfPath([exKey]);
            const prog = getStudentProgressSummaryForApp(exKey);
            const exJson = esc(JSON.stringify([exKey]));
            const shownMods = directModules.slice(0, 6);
            const chipsHtml = shownMods.map((mKey) => {
                const cleanM = getTopicDisplayName([exKey, mKey], mKey);
                const mJson = esc(JSON.stringify([exKey, mKey]));
                return `<span class="sa-uploaded-chip" data-mcqs-action="jump-path" data-mcqs-stop="1" data-path-json="${mJson}"><span>${esc(cleanM)}</span></span>`;
            }).join('');

            return `<div class="sa-exam-slide" data-mcqs-action="jump-path" data-path-json="${exJson}">
                <div class="sa-exam-banner-card" style="--sa-grad:${bannerGradients[idx % bannerGradients.length]}; --sa-border:${th.border};">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">
                            <div style="width:40px; height:40px; border-radius:12px; background:rgba(9,13,22,0.75); border:1px solid ${th.border}; color:${th.c}; display:flex; align-items:center; justify-content:center; font-size:20px; flex-shrink:0;">${th.i === 'NONE' ? '📘' : th.i}</div>
                            <div style="min-width:0;"><h2 style="margin:0; font-size:17px; font-weight:900; color:#fff; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(clean)}</h2><div style="font-size:11px; color:#cbd5e1;">${directModules.length} Sections</div></div>
                        </div>
                        <span style="font-size:10px; font-weight:800; color:${prog.solved > 0 ? '#10b981' : '#e2e8f0'};">${prog.solved > 0 ? `${prog.solved} Solved` : 'Open'}</span>
                    </div>
                    <div class="sa-uploaded-chips-wrap">${chipsHtml}</div>
                    <div style="display:flex; justify-content:space-between; border-top:1px solid rgba(255,255,255,0.1); padding-top:7px; font-size:11.5px; font-weight:800; color:${th.c};"><span>Open ${esc(clean)}</span><span>Explore &rarr;</span></div>
                </div>
            </div>`;
        }).join('');

        const globalProg = getStudentProgressSummaryForApp('');
        const lastPathClean = globalProg.lastActivePath ? globalProg.lastActivePath.split(' > ').map((s) => formatCleanTopicTitle(s)).slice(-2).join(' › ') : '';
        const lastPathEncoded = globalProg.lastActivePath ? encodeURIComponent(JSON.stringify(globalProg.lastActivePath.split(' > ').filter(Boolean))) : '';

        const modulesByExam = {};
        let totalAllModules = 0;
        exams.forEach((exKey) => {
            const kids = window.getDirectChildrenOfPath([exKey]);
            modulesByExam[exKey] = kids;
            totalAllModules += kids.length;
        });

        const catTabsHtml = [
            `<button type="button" class="sa-cat-tab-btn ${activeCat === 'ALL' ? 'active' : ''}" onclick="saSelectModuleCategory('ALL')">All (${totalAllModules})</button>`,
            ...exams.map((exKey) => `<button type="button" class="sa-cat-tab-btn ${activeCat === exKey ? 'active' : ''}" onclick="saSelectModuleCategory('${exKey.replace(/'/g, "\\'")}')">${esc(formatCleanTopicTitle(exKey))} (${(modulesByExam[exKey] || []).length})</button>`)
        ].join('');

        const renderModuleTile = (exKey, cKey, idx) => {
            const cleanC = getTopicDisplayName([exKey, cKey], cKey);
            const th = getAutoTopicTheme(cleanC, getTopicDisplayIcon([exKey, cKey]), idx, null, '📘', null, `${exKey} > ${cKey}`);
            const cJson = esc(JSON.stringify([exKey, cKey]));
            const subCnt = window.getDirectChildrenOfPath([exKey, cKey]).length;
            return `<div class="sa-module-tile" style="--mod-color:${th.c};" data-mcqs-action="jump-path" data-path-json="${cJson}">
                <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
                    <div style="width:30px; height:30px; border-radius:8px; background:var(--bg-elevated); border:1px solid var(--border-subtle); color:${th.c}; display:flex; align-items:center; justify-content:center; font-size:15px; flex-shrink:0;">${th.i === 'NONE' ? '📘' : th.i}</div>
                    <span style="color:${th.c}; font-weight:900; font-size:13px;">&rsaquo;</span>
                </div>
                <div style="min-width:0;">
                    <div style="font-size:13px; font-weight:800; color:var(--text-primary); line-height:1.25; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(cleanC)}</div>
                    <div style="font-size:10.5px; color:var(--text-secondary); margin-top:2px;">${subCnt > 0 ? `${subCnt} Topics` : esc(formatCleanTopicTitle(exKey))}</div>
                </div>
            </div>`;
        };

        let modulesContentHtml = '';
        if (activeCat === 'ALL') {
            const perExamCap = saState.modulesExpanded ? 999 : 4;
            let hiddenTotal = 0;
            modulesContentHtml = exams.map((exKey) => {
                const kids = modulesByExam[exKey] || [];
                if (!kids.length) return '';
                const shown = kids.slice(0, perExamCap);
                hiddenTotal += Math.max(0, kids.length - shown.length);
                const exJson = esc(JSON.stringify([exKey]));
                return `
                    <div class="sa-module-group-head">
                        <span style="font-size:12px; font-weight:800; color:var(--text-secondary); text-transform:uppercase; letter-spacing:0.4px;">${esc(formatCleanTopicTitle(exKey))} (${kids.length})</span>
                        <span data-mcqs-action="jump-path" data-path-json="${exJson}" style="font-size:11.5px; font-weight:800; color:var(--accent-primary); cursor:pointer;">View All &rarr;</span>
                    </div>
                    <div class="sa-modules-grid-2">${shown.map((cKey, idx) => renderModuleTile(exKey, cKey, idx)).join('')}</div>`;
            }).join('');
            if (hiddenTotal > 0 || saState.modulesExpanded) {
                modulesContentHtml += `<button type="button" class="sa-show-all-btn" onclick="saToggleModulesExpanded()">${saState.modulesExpanded ? 'Show Compact View ▴' : `Show All ${totalAllModules} Modules (+${hiddenTotal} More) ▾`}</button>`;
            }
        } else {
            const kids = modulesByExam[activeCat] || [];
            modulesContentHtml = kids.length
                ? `<div class="sa-modules-grid-2">${kids.map((cKey, idx) => renderModuleTile(activeCat, cKey, idx)).join('')}</div>`
                : `<div style="padding:18px; text-align:center; color:var(--text-secondary); font-size:12.5px;">No modules found.</div>`;
        }

        const blitzCols = exams.length <= 2 ? 'cols-2' : (exams.length === 3 ? 'cols-3' : 'cols-2');
        const blitzExamPills = exams.map((exKey) => `<button type="button" class="sa-studio-pill ${saState.blitzExam === exKey ? 'active' : ''}" onclick="saSelectBlitzExam('${exKey.replace(/'/g, "\\'")}')">${esc(formatCleanTopicTitle(exKey))}</button>`).join('');
        const quickLinksList = window.sidebarConfig && Array.isArray(window.sidebarConfig.quickLinks) ? window.sidebarConfig.quickLinks : [];
        const essentialList = window.sidebarConfig && Array.isArray(window.sidebarConfig.essentialPractice) ? window.sidebarConfig.essentialPractice : [];
        const streakNum = getTrueStreakCount();
        const srsDue = typeof window.getMcqsSrsDueCount === 'function' ? window.getMcqsSrsDueCount().due : 0;
        const mistakeCnt = window.McqsMistakeBook ? window.McqsMistakeBook.getCount() : 0;

        mc.innerHTML = `<div class="page-transition">
            <!-- 1. EXAM PORTALS AT THE VERY TOP -->
            <div class="sa-carousel-section">
                <div class="sa-carousel-track" id="saHeroCarouselTrack">${heroSlidesHtml}</div>
                <div class="sa-carousel-dots">${exams.map((_, i) => `<span class="sa-carousel-dot ${i === 0 ? 'active' : ''}"></span>`).join('')}</div>
            </div>

            <!-- 2. COMPACT EXAM GOAL & DAILY FOCUS TIMER SLOT (Auto-positioned below Exams) -->
            <div id="saGoalsAnchorSlot"></div>

            <!-- 3. OFFICIAL NTA CBT ARENA (Full-Width Balanced Buttons) -->
            <div class="sa-section-block">
                <div class="sa-feature-full-card" style="border-color:var(--accent-border); margin-bottom:0;">
                    <div style="font-size:10px; font-weight:800; color:var(--accent-primary); margin-bottom:4px;">OFFICIAL NTA CBT ARENA</div>
                    <h3 style="margin:0 0 6px 0; font-size:16.5px; font-weight:900;">Full-Length NTA CBT Mock Exams</h3>
                    <div style="display:grid; grid-template-columns:1.35fr 1fr; gap:8px; margin-top:10px; width:100%;">
                        <button type="button" class="mcqs-btn-gold" onclick="window.openCbtArena('tests')" style="width:100%;">Open CBT Arena &rarr;</button>
                        <button type="button" class="mcqs-btn-glass" onclick="window.openCbtArena('leaderboard')" style="width:100%;">AIR Board</button>
                    </div>
                </div>
            </div>

            <!-- 4. ORGANIZED EXPLORE STUDY MODULES (100% Content Accessible, 2-Col Grid) -->
            <div class="sa-section-block">
                <div class="sa-section-header">
                    <h3 class="sa-section-title">Explore Study Modules</h3>
                    <span style="font-size:11px; color:var(--text-secondary); font-weight:700;">${totalAllModules} Modules</span>
                </div>
                <div class="sa-cat-tabs-row">${catTabsHtml}</div>
                ${modulesContentHtml}
            </div>

            <!-- 5. CONTINUE PRACTICE, ANIMATED CUSTOM MOCK STUDIO, ORGANIZED CLINIC & TOOLS -->
            <div class="sa-section-block">
                ${lastPathClean ? `<div onclick="saResumeLastActiveChapter('${lastPathEncoded}')" class="sa-feature-full-card" style="border-color:var(--status-success-border); display:flex; justify-content:space-between; align-items:center; gap:10px; cursor:pointer;"><div style="min-width:0;"><div style="font-size:10px; font-weight:800; color:var(--status-success);">CONTINUE PRACTICE</div><div style="font-size:13.5px; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(lastPathClean)}</div></div><span class="mcqs-btn-gold" style="padding:7px 13px; font-size:12px; flex-shrink:0;">Resume &rarr;</span></div>` : ''}
                <div id="saAppCustomMockMount"></div>

                <!-- 5A. MISTAKE & REVISION CLINIC (Cleanly Focused on Recovery & Recall) -->
                <div class="sa-feature-full-card">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                        <span style="color:var(--status-info); font-size:10.5px; font-weight:900; letter-spacing:0.4px;">MISTAKE &amp; REVISION CLINIC</span>
                        <span style="font-size:11px; color:var(--status-success); font-weight:800;">${globalProg.solved} Tracked</span>
                    </div>
                    <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:8px; margin-bottom:12px;">
                        <button type="button" class="mv-subcard" onclick="saLaunchMobileClinicMode('WRONG')" style="text-align:center; cursor:pointer; font-family:inherit; border-color:var(--status-danger-border);"><div style="font-size:17px; font-weight:900; color:var(--status-danger);">${globalProg.wrong}</div><div style="font-size:10.5px; font-weight:700; color:var(--text-secondary);">Fix Wrong</div></button>
                        <button type="button" class="mv-subcard" onclick="saLaunchMobileClinicMode('SKIPPED')" style="text-align:center; cursor:pointer; font-family:inherit; border-color:var(--status-warning-border);"><div style="font-size:17px; font-weight:900; color:var(--status-warning);">${globalProg.skipped}</div><div style="font-size:10.5px; font-weight:700; color:var(--text-secondary);">Skipped</div></button>
                        <button type="button" class="mv-subcard" onclick="window.location.hash='#/diary'" style="text-align:center; cursor:pointer; font-family:inherit; border-color:var(--status-info-border);"><div style="font-size:14px; font-weight:900; color:var(--status-info); line-height:1.35;">Diary</div><div style="font-size:10.5px; font-weight:700; color:var(--text-secondary);">AI Notes</div></button>
                    </div>
                    <div class="sa-tool-group-lbl">Smart Revision &amp; Recall</div>
                    <div class="sa-tool-grid-2">
                        <button type="button" class="sa-tool-tile" onclick="window.openRevisionHub('srs')"><span class="sa-tool-ic" style="--tool-col:#38bdf8; --tool-bg:rgba(56,189,248,0.14); --tool-border:rgba(56,189,248,0.35);"><span class="mcqs-ic-slot" data-mcqs-ic="brain" data-ic-size="16"></span></span><span class="sa-tool-meta"><div class="sa-tool-name">SRS Queue</div><div class="sa-tool-sub">${srsDue} Due Today</div></span></button>
                        <button type="button" class="sa-tool-tile" onclick="window.openRevisionHub('flashcards')"><span class="sa-tool-ic" style="--tool-col:#c084fc; --tool-bg:rgba(168,85,247,0.14); --tool-border:rgba(168,85,247,0.35);"><span class="mcqs-ic-slot" data-mcqs-ic="layers" data-ic-size="16"></span></span><span class="sa-tool-meta"><div class="sa-tool-name">3D Flashcards</div><div class="sa-tool-sub">5-min flip recall</div></span></button>
                        <button type="button" class="sa-tool-tile" onclick="window.openFormulaHub()"><span class="sa-tool-ic" style="--tool-col:#fdb813; --tool-bg:rgba(253,184,19,0.14); --tool-border:rgba(253,184,19,0.35);"><span class="mcqs-ic-slot" data-mcqs-ic="sigma" data-ic-size="16"></span></span><span class="sa-tool-meta"><div class="sa-tool-name">Formula Hub</div><div class="sa-tool-sub">3m cheat-sheets</div></span></button>
                        <button type="button" class="sa-tool-tile" onclick="window.openMistakeNotebook()"><span class="sa-tool-ic" style="--tool-col:#ef4444; --tool-bg:rgba(239,68,68,0.14); --tool-border:rgba(239,68,68,0.35);"><span class="mcqs-ic-slot" data-mcqs-ic="notebook-pen" data-ic-size="16"></span></span><span class="sa-tool-meta"><div class="sa-tool-name">Mistake Book</div><div class="sa-tool-sub">${mistakeCnt} Logged</div></span></button>
                    </div>
                </div>

                <!-- 5B. COMPETE, PREDICT & PLAN SUITE (Clearly Grouped Study Tools) -->
                <div class="sa-feature-full-card">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                        <span style="color:var(--accent-primary); font-size:10.5px; font-weight:900; letter-spacing:0.4px;">STUDY TOOLS, LIVE ARENA &amp; PREDICTORS</span>
                    </div>
                    <div class="sa-tool-group-lbl">Compete &amp; Predict</div>
                    <div class="sa-tool-grid-2">
                        <button type="button" class="sa-tool-tile" onclick="window.openLiveAits()"><span class="sa-tool-ic" style="--tool-col:#ef4444; --tool-bg:rgba(239,68,68,0.14); --tool-border:rgba(239,68,68,0.38);"><span class="mcqs-ic-slot" data-mcqs-ic="radio" data-ic-size="16"></span></span><span class="sa-tool-meta"><div class="sa-tool-name">Live Sunday AITS</div><div class="sa-tool-sub">All-India CBT</div></span></button>
                        <button type="button" class="sa-tool-tile" onclick="window.openChallengeHub()"><span class="sa-tool-ic" style="--tool-col:#f97316; --tool-bg:rgba(249,115,22,0.14); --tool-border:rgba(249,115,22,0.38);"><span class="mcqs-ic-slot" data-mcqs-ic="swords" data-ic-size="16"></span></span><span class="sa-tool-meta"><div class="sa-tool-name">1v1 Battles</div><div class="sa-tool-sub">Challenge friends</div></span></button>
                        <button type="button" class="sa-tool-tile" onclick="window.openRankPredictor('neet')"><span class="sa-tool-ic" style="--tool-col:#10b981; --tool-bg:rgba(16,185,129,0.14); --tool-border:rgba(16,185,129,0.38);"><span class="mcqs-ic-slot" data-mcqs-ic="target" data-ic-size="16"></span></span><span class="sa-tool-meta"><div class="sa-tool-name">NEET Predictor</div><div class="sa-tool-sub">AIR &amp; MBBS cutoff</div></span></button>
                        <button type="button" class="sa-tool-tile" onclick="window.openRankPredictor('jee')"><span class="sa-tool-ic" style="--tool-col:#38bdf8; --tool-bg:rgba(56,189,248,0.14); --tool-border:rgba(56,189,248,0.38);"><span class="mcqs-ic-slot" data-mcqs-ic="target" data-ic-size="16"></span></span><span class="sa-tool-meta"><div class="sa-tool-name">JEE Predictor</div><div class="sa-tool-sub">%ile &amp; NIT branch</div></span></button>
                    </div>
                    <div class="sa-tool-group-lbl">Plan &amp; Offline Access</div>
                    <div class="sa-tool-grid-2">
                        <button type="button" class="sa-tool-tile" onclick="window.openSyllabusTracker()"><span class="sa-tool-ic" style="--tool-col:#10b981; --tool-bg:rgba(16,185,129,0.14); --tool-border:rgba(16,185,129,0.35);"><span class="mcqs-ic-slot" data-mcqs-ic="map" data-ic-size="16"></span></span><span class="sa-tool-meta"><div class="sa-tool-name">Syllabus Matrix</div><div class="sa-tool-sub">Priority A/B/C</div></span></button>
                        <button type="button" class="sa-tool-tile" onclick="window.openStudyPlanner()"><span class="sa-tool-ic" style="--tool-col:#fb923c; --tool-bg:rgba(251,146,60,0.14); --tool-border:rgba(251,146,60,0.35);"><span class="mcqs-ic-slot" data-mcqs-ic="timer" data-ic-size="16"></span></span><span class="sa-tool-meta"><div class="sa-tool-name">Focus Planner</div><div class="sa-tool-sub">Pomodoro &amp; logs</div></span></button>
                        <button type="button" class="sa-tool-tile" onclick="window.openOfflineHub('offline')"><span class="sa-tool-ic" style="--tool-col:#38bdf8; --tool-bg:rgba(56,189,248,0.14); --tool-border:rgba(56,189,248,0.35);"><span class="mcqs-ic-slot" data-mcqs-ic="cloud-download" data-ic-size="16"></span></span><span class="sa-tool-meta"><div class="sa-tool-name">Offline Library</div><div class="sa-tool-sub">Saved chapters</div></span></button>
                        <button type="button" class="sa-tool-tile" onclick="window.openOfflineHub('reminders')"><span class="sa-tool-ic" style="--tool-col:#fdb813; --tool-bg:rgba(253,184,19,0.14); --tool-border:rgba(253,184,19,0.35);"><span class="mcqs-ic-slot" data-mcqs-ic="bell" data-ic-size="16"></span></span><span class="sa-tool-meta"><div class="sa-tool-name">Push Alerts</div><div class="sa-tool-sub">Streak reminders</div></span></button>
                    </div>
                </div>

                <!-- 5C. 60-SECOND SPEED BLITZ (Full-Width Equal Exam Pills) -->
                <div class="sa-feature-full-card">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;"><span style="color:var(--accent-primary); font-size:10.5px; font-weight:900;">⚡ 60-SECOND SPEED BLITZ</span><span style="font-size:11px; color:var(--accent-primary); font-weight:800;">Best: ${saState.blitzBestScore} pts</span></div>
                    <div class="sa-studio-seg-grid ${blitzCols}" style="margin-bottom:10px;">${blitzExamPills}</div>
                    <button type="button" id="btnStartOrganizedBlitz" class="mcqs-btn-gold" onclick="launchOrganized60sBlitz()" style="width:100%;">Start 60s ${esc(formatCleanTopicTitle(saState.blitzExam))} Blitz &rarr;</button>
                </div>
            </div>

            <div class="sa-section-block">
                <div class="sa-section-header"><h3 class="sa-section-title">Quick Links &amp; Daily Quiz</h3></div>
                <div class="sa-quick-horiz-track">
                    <div class="sa-quick-card" data-mcqs-action="jump-path" data-path-json='["Daily Quiz Challenge"]'><div><div style="font-weight:800; color:var(--accent-primary);">Daily Quiz Challenge</div><div style="font-size:11px; color:var(--text-secondary);"><span class="mcqs-synced-streak-num">${streakNum}</span> Day Streak</div></div><span>&rsaquo;</span></div>
                    ${[...quickLinksList, ...essentialList.filter((e) => e.path !== 'Daily Quiz Challenge')].map((item) => `<div class="sa-quick-card" data-mcqs-action="open-sidebar" data-path="${esc(item.path || '')}"><div style="min-width:0;"><div style="font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(resolveAdminLinkTitle(item))}</div></div><span>&rsaquo;</span></div>`).join('')}
                </div>
            </div>
        </div>`;

        renderSaAppCustomMockCard();
        ensureMobileGoalsObserver();
        relocateMobileGoalsBelowExams();
        setTimeout(relocateMobileGoalsBelowExams, 120);
        if (window.McqsIcons && typeof window.McqsIcons.hydrateChrome === 'function') {
            window.McqsIcons.hydrateChrome(mc);
        }
        return true;
    }

    // ======================================================================
    // 5. DEDICATED MOBILE WEBSITE EDITORIAL WHITE PORTAL + UNIVERSAL INSTALLER
    // ======================================================================
    let backupDeferredPrompt = null;
    window.addEventListener('beforeinstallprompt', (e) => { backupDeferredPrompt = e; });
    window.addEventListener('appinstalled', () => {
        backupDeferredPrompt = null;
        const m = document.getElementById('mwUniversalInstallModal');
        if (m) m.style.display = 'none';
        if (typeof showNotification === 'function') showNotification('🎉 MCQsPrep App Installed! Open it from your Home Screen.');
    });

    const mwPortalState = { activeExam: '', expanded: false, moduleFilter: '' };
    const mwMockState = { exam: '', diff: 'Mixed', limit: 45 };

    function isMobileWebsiteMode() {
        return window.McqsViewDispatcher.getMode() === 'mobile-web';
    }

    function detectDeviceInstallProfile() {
        const ua = navigator.userAgent || '';
        const isIOS = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        const isAndroid = /Android/i.test(ua);
        const isInApp = /FBAN|FBAV|Instagram|WhatsApp|Telegram|Line\/|Snapchat|Twitter|LinkedInApp|GSA\/|; wv\)/i.test(ua);
        return { isIOS, isAndroid, isInApp, defaultTab: isInApp ? 'inapp' : (isIOS ? 'ios' : 'android') };
    }

    function openUniversalInstallGuideModal() {
        const prof = detectDeviceInstallProfile();
        let modal = document.getElementById('mwUniversalInstallModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'mwUniversalInstallModal';
            modal.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.68); backdrop-filter:blur(6px); z-index:99998; display:none; align-items:center; justify-content:center; padding:14px;';
            modal.addEventListener('click', () => { modal.style.display = 'none'; });
            document.body.appendChild(modal);
        }
        modal.innerHTML = `<div onclick="event.stopPropagation()" style="width:100%; max-width:400px; background:#ffffff; border-radius:14px; border:1px solid #cbd5e1; padding:18px; color:#0f172a;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                <h3 style="margin:0; font-size:17px; font-weight:900;">Install MCQsPrep App</h3>
                <button type="button" onclick="document.getElementById('mwUniversalInstallModal').style.display='none'" style="background:#f1f5f9; border:1px solid #cbd5e1; width:30px; height:30px; border-radius:8px; font-weight:800;">✕</button>
            </div>
            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; margin-bottom:12px;">
                <button type="button" class="mw-inst-tab-btn" data-tab="android" onclick="mwSwitchInstallTab('android')" style="padding:7px 4px; border-radius:8px; border:1px solid #cbd5e1; font-size:11.5px; font-weight:800;">Android</button>
                <button type="button" class="mw-inst-tab-btn" data-tab="ios" onclick="mwSwitchInstallTab('ios')" style="padding:7px 4px; border-radius:8px; border:1px solid #cbd5e1; font-size:11.5px; font-weight:800;">iPhone</button>
                <button type="button" class="mw-inst-tab-btn" data-tab="inapp" onclick="mwSwitchInstallTab('inapp')" style="padding:7px 4px; border-radius:8px; border:1px solid #cbd5e1; font-size:11.5px; font-weight:800;">In-App</button>
            </div>
            <div class="mw-inst-tab-pane" data-pane="android" style="display:none; font-size:12.5px; line-height:1.5;">Tap <b>⋮ Menu</b> at top-right of Chrome/Edge and select <b>"Install app"</b> or <b>"Add to Home screen"</b>.</div>
            <div class="mw-inst-tab-pane" data-pane="ios" style="display:none; font-size:12.5px; line-height:1.5;">Tap the <b>Share icon (⬆)</b> in Safari, scroll down, and tap <b>Add to Home Screen</b>.</div>
            <div class="mw-inst-tab-pane" data-pane="inapp" style="display:none; font-size:12.5px; line-height:1.5;">Tap <b>⋮ / ⋯</b> at top-right and choose <b>Open in Chrome / Safari</b>, then install!</div>
            <div style="display:flex; gap:8px; margin-top:14px;">
                <button type="button" onclick="mwCopySiteUrlForInstall()" style="flex:1; background:#f1f5f9; border:1px solid #cbd5e1; border-radius:10px; padding:10px; font-weight:800;">Copy Link</button>
                <button type="button" onclick="document.getElementById('mwUniversalInstallModal').style.display='none'" style="flex:1; background:#0f172a; color:#fff; border:none; border-radius:10px; padding:10px; font-weight:800;">Got It</button>
            </div>
        </div>`;
        modal.style.display = 'flex';
        window.mwSwitchInstallTab(prof.defaultTab);
    }

    async function handleMobileWebUniversalInstall() {
        if (typeof window.detectIfPwaAlreadyInstalled === 'function') {
            if (await window.detectIfPwaAlreadyInstalled() && typeof window.openAlreadyInstalledConfirmModal === 'function') {
                window.openAlreadyInstalledConfirmModal();
                return;
            }
        }
        const promptEvt = (typeof deferredPrompt !== 'undefined' && deferredPrompt) || backupDeferredPrompt;
        if (promptEvt) {
            try {
                promptEvt.prompt();
                const res = await promptEvt.userChoice;
                if (res && res.outcome === 'accepted') {
                    backupDeferredPrompt = null;
                    if (typeof showNotification === 'function') showNotification('🎉 Installing MCQsPrep App!');
                    return;
                }
            } catch (e) {}
        }
        openUniversalInstallGuideModal();
    }

    function renderMobileWebPortalModulesOnly() {
        const listMount = document.getElementById('mwPortalModulesList');
        if (!listMount || !mwPortalState.activeExam) return;
        const exKey = mwPortalState.activeExam;
        const allMods = window.getDirectChildrenOfPath([exKey]);
        const q = mwPortalState.moduleFilter;
        const filtered = allMods.filter((m) => !q || getTopicDisplayName([exKey, m], m).toLowerCase().includes(q));
        const showSlice = q || mwPortalState.expanded ? filtered : filtered.slice(0, 6);

        const rowsHtml = showSlice.map((modKey) => {
            const modName = getTopicDisplayName([exKey, modKey], modKey);
            const targetJson = esc(JSON.stringify([exKey, modKey]));
            return `<div class="mw-portal-dir-row" data-mcqs-action="jump-path" data-path-json="${targetJson}">
                <div style="font-size:13.5px; font-weight:700; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(modName)}</div>
                <span style="color:#64748b; font-weight:900;">›</span>
            </div>`;
        }).join('');

        const expandBtn = !q && filtered.length > 6
            ? `<button type="button" class="mw-portal-expand-btn" onclick="mwTogglePortalExpand()">${mwPortalState.expanded ? 'Show fewer ▴' : `View all ${filtered.length} topics ▾`}</button>`
            : '';
        listMount.innerHTML = rowsHtml + expandBtn || '<div style="padding:14px; text-align:center; color:#64748b; font-size:12.5px;">No matching topics.</div>';
    }

    function renderMobileWebExamPortal() {
        const mount = document.getElementById('mwExamPortalMount');
        if (!mount) return;
        const exams = window.getLiveActiveExamCategories();
        if (!exams.length) return;
        if (!mwPortalState.activeExam || !exams.includes(mwPortalState.activeExam)) mwPortalState.activeExam = exams[0];

        const tabsHtml = exams.map((exKey) => {
            const cleanEx = getTopicDisplayName([exKey], exKey);
            const active = mwPortalState.activeExam === exKey;
            return `<button type="button" class="mw-portal-tab${active ? ' active' : ''}" onclick="mwSelectPortalExam('${encodeURIComponent(exKey)}')"><span class="mw-portal-tab-name">${esc(cleanEx)}</span><span class="mw-portal-tab-cnt">${window.getDirectChildrenOfPath([exKey]).length || 'All'}</span></button>`;
        }).join('');

        const activeClean = getTopicDisplayName([mwPortalState.activeExam], mwPortalState.activeExam);
        const activeJson = esc(JSON.stringify([mwPortalState.activeExam]));

        mount.innerHTML = `<div class="mw-portal-selector-grid">${tabsHtml}</div>
            <div class="mw-portal-panel">
                <div class="mw-portal-panel-head">
                    <div style="font-size:15px; font-weight:800; color:#0f172a;">${esc(activeClean)} Directory</div>
                    <button type="button" class="mw-portal-open-link" data-mcqs-action="jump-path" data-path-json="${activeJson}">Open All &rarr;</button>
                </div>
                <div id="mwPortalModulesList" class="mw-portal-dir-table"></div>
            </div>`;
        renderMobileWebPortalModulesOnly();
    }

    function renderMobileWebCustomMockCard() {
        const mount = document.getElementById('mwCustomMockMount');
        if (!mount) return;
        const exams = window.getLiveActiveExamCategories();
        if (!mwMockState.exam || !exams.includes(mwMockState.exam)) mwMockState.exam = exams[0] || 'NEET';
        const pill = (active) => active
            ? 'background:#1d4ed8; color:#fff; border:1px solid #1d4ed8; padding:8px 6px; border-radius:9px; font-size:11.5px; font-weight:800; cursor:pointer; width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-shadow:0 3px 10px rgba(29,78,216,0.22); transition:0.15s ease;'
            : 'background:#f8fafc; color:#334155; border:1px solid #cbd5e1; padding:8px 6px; border-radius:9px; font-size:11.5px; font-weight:700; cursor:pointer; width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; transition:0.15s ease;';

        const examCols = exams.length <= 2 ? 2 : (exams.length === 3 ? 3 : 2);
        const cleanExam = formatCleanTopicTitle(mwMockState.exam);
        const qNum = Number(mwMockState.limit) || 45;
        const maxMarks = qNum * (/neet|jee/i.test(cleanExam) ? 4 : 1);

        mount.innerHTML = `<div class="mw-section-card" style="border-color:#bfdbfe; background:linear-gradient(160deg, #ffffff 0%, #f8fafc 100%);">
            <div class="mw-sec-head"><div><h2 class="mw-sec-title">Custom Mock Test Studio</h2><div class="mw-sec-sub">Mix subjects &amp; chapters (20–250 MCQs)</div></div><span style="font-size:10.5px; font-weight:800; color:#1d4ed8; background:#eff6ff; border:1px solid #bfdbfe; padding:3px 8px; border-radius:999px;">${maxMarks} Marks</span></div>
            <div style="display:flex; flex-direction:column; gap:9px; margin-bottom:12px;">
                <div style="display:grid; grid-template-columns:repeat(${examCols}, minmax(0, 1fr)); gap:6px;">${exams.map((ex) => `<button type="button" style="${pill(mwMockState.exam === ex)}" onclick="mwSetMockOpt('exam', '${ex.replace(/'/g, "\\'")}')">${esc(formatCleanTopicTitle(ex))}</button>`).join('')}</div>
                <div style="display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:6px;">${['Mixed', 'Easy', 'Medium', 'Hard'].map((d) => `<button type="button" style="${pill(mwMockState.diff === d)}" onclick="mwSetMockOpt('diff', '${d}')">${d}</button>`).join('')}</div>
                <div style="display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:6px;">${[25, 45, 90, 180].map((n) => `<button type="button" style="${pill(Number(mwMockState.limit) === n)}" onclick="mwSetMockOpt('limit', ${n})">${n} Q</button>`).join('')}</div>
            </div>
            <button type="button" class="mw-btn-primary" style="width:100%; padding:12px 14px;" onclick="mwLaunchCustomMock()">Configure Chapters &amp; Start (${qNum} MCQs) &rarr;</button>
        </div>`;
    }

    function renderMobileWebDailyQuizAppExclusiveCard() {
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        mc.innerHTML = `<div class="mw-home-wrap page-transition">
            <section class="mw-app-spotlight" style="text-align:center; padding:24px 16px;">
                <div class="mw-app-ribbon">INSTALLED APP EXCLUSIVE</div>
                <h1 style="margin:6px 0 8px 0; font-size:20px; font-weight:900; color:#0f172a;">Daily Quiz &amp; Streak Tracker Are Exclusive to the App</h1>
                <p style="margin:0 0 16px 0; font-size:13px; color:#475569; line-height:1.55;">Install the free MCQsPrep App (&lt;2 MB) to unlock Daily 20-MCQ Quizzes at 12:01 AM, Daily Streaks, 24/7 AI Tutor &amp; Mistake Clinic.</p>
                <button type="button" class="mw-install-cta-main" onclick="handleMobileWebUniversalInstall()" style="margin-bottom:10px;">Install Free App Now</button>
                <button type="button" class="mw-btn-outline" style="width:100%;" onclick="goHome()">❮ Back to Website Home</button>
            </section>
        </div>`;
    }

    function renderMobileWebsiteHome() {
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const exams = window.getLiveActiveExamCategories();
        const quickLinks = ((window.sidebarConfig && Array.isArray(window.sidebarConfig.quickLinks)) ? window.sidebarConfig.quickLinks : []).filter((i) => i && i.path && !String(i.path).startsWith('Daily Quiz Challenge'));
        const essentialLinks = ((window.sidebarConfig && Array.isArray(window.sidebarConfig.essentialPractice)) ? window.sidebarConfig.essentialPractice : []).filter((i) => i && i.path && !String(i.path).startsWith('Daily Quiz Challenge'));
        const combined = [...quickLinks, ...essentialLinks];

        mc.innerHTML = `<div class="mw-home-wrap page-transition">
            <section class="mw-hero-section">
                <div class="mw-hero-eyebrow">India's Free Exam Preparation Website</div>
                <h1 class="mw-hero-h1">Practice <span>NEET, JEE, Boards &amp; GK</span> MCQs Online for Free.</h1>
                <p class="mw-hero-sub">Solve chapter-wise NCERT MCQs, build custom full-length mock tests, read NCERT PDFs &amp; PYQs, and compare your All-India rank.</p>
                <div class="mw-hero-actions">
                    <button type="button" class="mw-btn-primary" onclick="document.getElementById('mwExamsAnchor')?.scrollIntoView({behavior:'smooth'})">Browse Exams &darr;</button>
                    <button type="button" class="mw-btn-outline" onclick="forceCwStep1()">Custom Mock</button>
                </div>
                <div class="mw-trust-grid">
                    <div class="mw-trust-item"><div class="mw-trust-val" style="color:#1d4ed8;">${exams.length} Exams</div><div class="mw-trust-lbl">Active Portals</div></div>
                    <div class="mw-trust-item"><div class="mw-trust-val" style="color:#047857;">100% Free</div><div class="mw-trust-lbl">MCQs &amp; PDFs</div></div>
                    <div class="mw-trust-item"><div class="mw-trust-val" style="color:#6d28d9;">20–250 Q</div><div class="mw-trust-lbl">Custom Mocks</div></div>
                </div>
            </section>

            <section id="mwExamsAnchor" class="mw-section-card">
                <div class="mw-sec-head"><div><h2 class="mw-sec-title">Exam Preparation Portals</h2><div class="mw-sec-sub">Pick an exam tab to browse subjects &amp; resources</div></div><button type="button" class="mw-portal-open-link" onclick="window.location.hash='#/progress'">My Stats</button></div>
                <div id="mwExamPortalMount"></div>
            </section>

            <section class="mw-section-card" style="border:1.5px solid #1d4ed8;">
                <h2 class="mw-sec-title" style="margin-bottom:4px;">All-India NTA CBT Mock Tests &amp; AIR Board</h2>
                <p style="margin:0 0 12px 0; font-size:12.5px; color:#475569;">Attempt full-length timed NEET (180Q/180m) &amp; JEE Main (75Q/180m) papers with official weightage and zero repeated correct questions.</p>
                <div style="display:grid; grid-template-columns:1.4fr 1fr; gap:8px;">
                    <button type="button" class="mw-btn-primary" onclick="window.openCbtArena('tests')">Open CBT Arena &rarr;</button>
                    <button type="button" class="mw-btn-outline" onclick="window.openCbtArena('leaderboard')">AIR Board</button>
                </div>
            </section>

            <section class="mw-app-spotlight" id="mwAppBenefitsAnchor">
                <div class="mw-app-ribbon">RECOMMENDED • FREE APP (&lt;2 MB)</div>
                <h2 style="margin:0 0 6px 0; font-size:18px; font-weight:900; color:#0f172a;">Install MCQsPrep App to Unlock 5 Exclusive Study Tools</h2>
                <p style="margin:0 0 12px 0; font-size:12.5px; color:#475569;">Unlock Daily 20-MCQ Quiz, Streak Tracker, 24/7 AI Photo Tutor, Mistake Clinic &amp; 60s Blitz.</p>
                <button type="button" class="mw-install-cta-main" onclick="handleMobileWebUniversalInstall()">Install Free MCQsPrep App Now</button>
            </section>

            <section class="mw-section-card">
                <div class="mw-sec-head"><div><h2 class="mw-sec-title">3D NCERT &amp; Formula Flashcards</h2><div class="mw-sec-sub">5-minute flip-card revision for formulas &amp; reactions</div></div></div>
                <div style="display:grid; grid-template-columns:1.3fr 1fr; gap:8px;">
                    <button type="button" class="mw-btn-primary" onclick="window.openRevisionHub('flashcards')">Open Flashcards &rarr;</button>
                    <button type="button" class="mw-btn-outline" onclick="window.openRevisionHub('srs')">SRS Queue</button>
                </div>
            </section>

            <div id="mwCustomMockMount"></div>

            ${combined.length > 0 ? `<section class="mw-section-card"><div class="mw-sec-head"><h2 class="mw-sec-title">Quick Study Resources</h2></div><div style="display:flex; flex-direction:column; gap:8px;">${combined.map((item) => `<div class="mw-dir-link" data-mcqs-action="open-sidebar" data-path="${esc(item.path || '')}"><span style="font-size:13px; font-weight:700; color:#0f172a;">${esc(resolveAdminLinkTitle(item))}</span><span style="color:#1d4ed8; font-weight:900;">›</span></div>`).join('')}</div></section>` : ''}

            <footer class="mw-site-footer">
                <div style="font-size:15px; font-weight:900; color:#0f172a;">MCQsPrep<span style="color:#1d4ed8;">.</span> Web Edition</div>
                <div class="mw-footer-links">
                    <span class="mw-footer-link" onclick="goHome()">Home</span>
                    <span class="mw-footer-link" onclick="forceCwStep1()">Custom Mock Test</span>
                    <span class="mw-footer-link" onclick="showLeaderboardOptions()">Leaderboards</span>
                    <span class="mw-footer-link" onclick="window.location.hash='#/progress'">Track Progress</span>
                    <span class="mw-footer-link" onclick="window.openRankPredictor('neet')">NEET Rank Predictor</span>
                    <span class="mw-footer-link" onclick="window.openRankPredictor('jee')">JEE %ile Predictor</span>
                    <span class="mw-footer-link" onclick="window.openLiveAits()">All-India Live AITS</span>
                    <span class="mw-footer-link" onclick="openFeedbackModal()">Rate Platform</span>
                    <span class="mw-footer-link" onclick="if(window.McqsInstallDock) window.McqsInstallDock.show(true); window.scrollTo({top:0,behavior:'smooth'});">Show Install Banner</span>
                </div>
                <div style="text-align:center; font-size:11px; color:#64748b;">© ${new Date().getFullYear()} MCQsPrep • All Rights Reserved</div>
            </footer>
        </div>`;

        renderMobileWebExamPortal();
        renderMobileWebCustomMockCard();
        if (typeof window.syncAllInstallButtonsUI === 'function') window.syncAllInstallButtonsUI();
    }

    function syncMobileWebsiteSubnavBar() {
        const subnav = document.querySelector('.mobile-web-subnav');
        if (!subnav) return;
        if (!isMobileWebsiteMode()) {
            if (subnav.dataset.mwOrigHtml) {
                subnav.innerHTML = subnav.dataset.mwOrigHtml;
                delete subnav.dataset.mwOrigHtml;
                delete subnav.dataset.mwUpgraded;
            }
            return;
        }
        if (!subnav.dataset.mwOrigHtml) subnav.dataset.mwOrigHtml = subnav.innerHTML;
        if (subnav.dataset.mwUpgraded === 'true') return;
        subnav.dataset.mwUpgraded = 'true';
        subnav.innerHTML = `<div class="mw-subnav-left" style="width:100%; justify-content:space-between;">
            <button type="button" class="mw-menu-btn" onclick="toggleMobileWebDrawer(true)">☰ Menu</button>
            <div style="display:flex; align-items:center; gap:14px;">
                <a class="mw-subnav-link" onclick="goHome()">Home</a>
                <a class="mw-subnav-link" onclick="forceCwStep1()">Mock Test</a>
                <a class="mw-subnav-link" onclick="showLeaderboardOptions()">Ranks</a>
            </div>
        </div>`;
        if (typeof window.syncAllInstallButtonsUI === 'function') window.syncAllInstallButtonsUI();
    }

    function toggleMobileWebDrawer(forceOpen) {
        let drawer = document.getElementById('mwWebsiteNavDrawer');
        if (!drawer) {
            drawer = document.createElement('div');
            drawer.id = 'mwWebsiteNavDrawer';
            drawer.addEventListener('click', () => drawer.classList.remove('open'));
            document.body.appendChild(drawer);
        }
        const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : !drawer.classList.contains('open');
        if (!shouldOpen) { drawer.classList.remove('open'); return; }

        const exams = window.getLiveActiveExamCategories();
        const examLinksHtml = exams.map((ex) => {
            const clean = getTopicDisplayName([ex], ex);
            const exJson = esc(JSON.stringify([ex]));
            return `<div class="mw-drawer-item" data-mcqs-action="jump-path" data-path-json="${exJson}" onclick="toggleMobileWebDrawer(false)"><span>${esc(clean)}</span><span>›</span></div>`;
        }).join('');

        drawer.innerHTML = `<div class="mw-drawer-panel" onclick="event.stopPropagation()">
            <div style="display:flex; justify-content:space-between; align-items:center; padding-bottom:12px; margin-bottom:10px; border-bottom:1px solid #e2e8f0;">
                <div style="font-size:17px; font-weight:900; color:#0f172a;">MCQsPrep<span style="color:#1d4ed8;">.</span></div>
                <button type="button" onclick="toggleMobileWebDrawer(false)" style="background:#f1f5f9; border:1px solid #cbd5e1; width:30px; height:30px; border-radius:8px; font-weight:800;">✕</button>
            </div>
            <div style="font-size:10.5px; font-weight:800; color:#64748b; text-transform:uppercase; padding:6px 12px 4px 12px;">Explore Exams</div>
            <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); goHome()"><span>Home</span><span>›</span></div>
            ${examLinksHtml}
            <div style="font-size:10.5px; font-weight:800; color:#64748b; text-transform:uppercase; padding:10px 12px 4px 12px; border-top:1px solid #f1f5f9; margin-top:6px;">Tests &amp; Battles</div>
            <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); window.openCbtArena('tests')"><span>NTA CBT Mock Arena</span><span>›</span></div>
            <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); forceCwStep1()"><span>Custom Mock Builder</span><span>›</span></div>
            <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); window.openLiveAits()"><span>Live Sunday Tests (AITS)</span><span>›</span></div>
            <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); window.openChallengeHub()"><span>1v1 Friend Battles</span><span>›</span></div>
            <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); showLeaderboardOptions()"><span>All-India Leaderboards</span><span>›</span></div>
            <div style="font-size:10.5px; font-weight:800; color:#64748b; text-transform:uppercase; padding:10px 12px 4px 12px; border-top:1px solid #f1f5f9; margin-top:6px;">Revision &amp; Planning</div>
            <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); window.openSyllabusTracker()"><span>Syllabus Mastery</span><span>›</span></div>
            <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); window.openStudyPlanner()"><span>Study Planner &amp; Timer</span><span>›</span></div>
            <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); window.openFormulaHub()"><span>Formula &amp; Cheat-Sheets</span><span>›</span></div>
            <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); window.openRevisionHub('flashcards')"><span>3D Flashcards &amp; SRS</span><span>›</span></div>
            <div style="font-size:10.5px; font-weight:800; color:#64748b; text-transform:uppercase; padding:10px 12px 4px 12px; border-top:1px solid #f1f5f9; margin-top:6px;">Free Predictors &amp; Info</div>
            <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); window.openRankPredictor('neet')"><span>NEET-UG Rank Predictor</span><span>›</span></div>
            <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); window.openRankPredictor('jee')"><span>JEE Percentile Predictor</span><span>›</span></div>
            <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); if(window.McqsRouter) window.McqsRouter.navigate('/about');"><span>About &amp; Legal</span><span>›</span></div>
            <div style="font-size:10.5px; font-weight:800; color:#64748b; text-transform:uppercase; padding:10px 12px 4px 12px; border-top:1px solid #f1f5f9; margin-top:6px;">MCQsPrep App</div>
            <div class="mw-drawer-item" style="background:#eff6ff; color:#1d4ed8;" onclick="toggleMobileWebDrawer(false); handleMobileWebUniversalInstall();"><span>📲 ${window.__mcqsAppAlreadyInstalled ? 'App Installed (Update)' : 'Install Free App'}</span><span>›</span></div>
            <div class="mw-drawer-item" onclick="if(window.McqsInstallDock) window.McqsInstallDock.toggleVisibility(); toggleMobileWebDrawer(true);"><span>👁️ Top Install Banner</span><span style="font-size:10.5px; font-weight:900; padding:2px 8px; border-radius:999px; background:${window.McqsInstallDock && window.McqsInstallDock.isHiddenByUser() ? '#f1f5f9; color:#64748b;' : '#dcfce7; color:#047857;'}">${window.McqsInstallDock && window.McqsInstallDock.isHiddenByUser() ? 'HIDDEN' : 'SHOWN'}</span></div>
        </div>`;
        drawer.classList.add('open');
    }

    function syncMobileWebsiteModeState() {
        const active = isMobileWebsiteMode();
        document.body.classList.toggle('mcqs-mobile-web-mode', active);
        if (window.McqsViewDispatcher && typeof window.McqsViewDispatcher.syncDocumentTheme === 'function') {
            window.McqsViewDispatcher.syncDocumentTheme(active ? 'mobile-web' : undefined);
        }
        syncMobileWebsiteSubnavBar();
        return active;
    }

    // Register cleanly with McqsViewDispatcher (zero stacked monkey-patches!)
    if (window.McqsViewDispatcher && typeof window.McqsViewDispatcher.register === 'function') {
        window.McqsViewDispatcher.register({
            beforeRender: (ctx) => {
                if (typeof window.syncWebsiteNavbarPills === 'function') window.syncWebsiteNavbarPills();
                if (typeof window.upgradeNavbarSearchButtonLogo === 'function') window.upgradeNavbarSearchButtonLogo();
                if (typeof window.repairAndEnhanceMobileAppDock === 'function') window.repairAndEnhanceMobileAppDock();
                if (typeof window.__mcqsInstallSafeQuizHooks === 'function') window.__mcqsInstallSafeQuizHooks();
                syncMobileWebsiteModeState();
                if (!(ctx.mode === 'pc' && ctx.isRootHome) && _heroRotatorInterval) {
                    clearInterval(_heroRotatorInterval);
                    _heroRotatorInterval = null;
                }
                if (!(ctx.mode === 'mobile-app' && ctx.isRootHome)) {
                    document.body.classList.remove('mcqs-study-app-active');
                    if (saState.carouselTimer) { clearInterval(saState.carouselTimer); saState.carouselTimer = null; }
                }
            },
            home: {
                'pc': renderPriorityHomeWorkspace,
                'mobile-app': renderStudyMobileAppHome,
                'mobile-web': renderMobileWebsiteHome
            },
            innerFolder: renderModernizedInnerFolderView,
            upgradeEndpoint: upgradeOldEndpointCardIfRendered,
            dailyAppExclusive: renderMobileWebDailyQuizAppExclusiveCard,
            afterRender: () => {
                syncMobileWebsiteModeState();
                if (typeof window.__mcqsSyncQuizAndAntiCheatState === 'function') window.__mcqsSyncQuizAndAntiCheatState();
                if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
            }
        });
    }

    // Clean Public Global Exports
    window.renderSim1DiagnosticDashboard = renderSim1DiagnosticDashboard;
    window.renderExamWorkspaceCardsGrid = renderExamWorkspaceCardsGrid;
    window.renderSmartMistakeClinicCard = renderSmartMistakeClinicCard;
    window.selectSim1ExamTab = (idx) => { sim1ActiveExamIdx = idx; renderSim1DiagnosticDashboard(); renderSmartMistakeClinicCard(); };
    window.setSim1BlueprintTargetAcc = (accVal) => { sim1BlueprintTargetAcc = accVal; renderSim1DiagnosticDashboard(); };
    window.setSmartClinicMode = (mode) => { clinicMode = mode; renderSmartMistakeClinicCard(); };
    window.launchSmartMistakeClinicSession = launchSmartMistakeClinicSession;
    window.setHomeStudioOption = (field, val) => { homeStudioState[field] = val; renderCustomMockStudioCard(); };
    window.launchCustomStudioWithPreselection = launchCustomStudioWithPreselection;

    window.cwStep1 = cwStep1;
    window.cwStep2 = cwStep2;
    window.cwSetQuickDiff = cwSetQuickDiff;
    window.cwSetQuickCount = cwSetQuickCount;

    window.saResumeLastActiveChapter = (encArr) => {
        try { const arr = JSON.parse(decodeURIComponent(encArr)); if (Array.isArray(arr) && arr.length) { currentPath = arr; window.location.hash = '#/quiz'; } } catch (e) {}
    };
    window.saSetAppMockOption = (field, val) => {
        if (field === 'exam') saState.mockExam = val;
        else if (field === 'diff') saState.mockDiff = val;
        else if (field === 'limit') saState.mockLimit = Number(val) || 45;
        renderSaAppCustomMockCard();
    };
    window.saLaunchAppCustomMock = () => launchCustomStudioWithPreselection(saState.mockExam);
    window.saLaunchMobileClinicMode = (mode) => { clinicMode = mode; launchSmartMistakeClinicSession(); };
    window.saSelectModuleCategory = (cat) => { saState.selectedCategory = cat; saState.modulesExpanded = false; renderStudyMobileAppHome(); };
    window.saToggleModulesExpanded = () => { saState.modulesExpanded = !saState.modulesExpanded; renderStudyMobileAppHome(); };
    window.saSelectBlitzExam = (ex) => { saState.blitzExam = ex; renderStudyMobileAppHome(); };
    window.saJumpToPathEncoded = (encArr, ev) => { if (ev) ev.stopPropagation(); try { const a = JSON.parse(decodeURIComponent(encArr)); if (Array.isArray(a) && a.length) jumpToSection(a); } catch (e) {} };
    window.launchOrganized60sBlitz = launchOrganized60sBlitz;
    window.closeSaBlitzModal = closeSaBlitzModal;
    window.answerSaBlitzOption = answerSaBlitzOption;

    window.mwMockState = mwMockState;
    window.mwGoPath = (encArr) => { try { const a = JSON.parse(decodeURIComponent(encArr)); if (Array.isArray(a) && a.length) jumpToSection(a); } catch (e) {} };
    window.mwSwitchInstallTab = (tabKey) => {
        document.querySelectorAll('.mw-inst-tab-btn').forEach((b) => { const a = b.dataset.tab === tabKey; b.style.background = a ? '#1d4ed8' : '#f1f5f9'; b.style.color = a ? '#fff' : '#334155'; });
        document.querySelectorAll('.mw-inst-tab-pane').forEach((p) => { p.style.display = p.dataset.pane === tabKey ? 'block' : 'none'; });
    };
    window.mwCopySiteUrlForInstall = async () => {
        const url = window.location.origin + '/';
        try { await navigator.clipboard.writeText(url); showNotification('✅ Link copied! Paste in Chrome or Safari to install.'); } catch (e) { showNotification('📋 ' + url); }
    };
    window.openUniversalInstallGuideModal = openUniversalInstallGuideModal;
    window.handleMobileWebUniversalInstall = handleMobileWebUniversalInstall;
    window.mwSelectPortalExam = (encEx) => { mwPortalState.activeExam = decodeURIComponent(encEx); mwPortalState.expanded = false; mwPortalState.moduleFilter = ''; renderMobileWebExamPortal(); };
    window.mwTogglePortalExpand = () => { mwPortalState.expanded = !mwPortalState.expanded; renderMobileWebPortalModulesOnly(); };
    window.mwFilterPortalModules = (val) => { mwPortalState.moduleFilter = (val || '').trim().toLowerCase(); renderMobileWebPortalModulesOnly(); };
    window.toggleMobileWebDrawer = toggleMobileWebDrawer;
    window.mwSetMockOpt = (k, v) => { mwMockState[k] = v; renderMobileWebCustomMockCard(); };
    window.mwLaunchCustomMock = () => {
        window.cwPath = mwMockState.exam; window.cwDiff = mwMockState.diff; window.cwLimit = Number(mwMockState.limit) || 45;
        window.cwSelectedSubjects = []; window.cwSelectedChapters = [];
        if (window.McqsRouter) window.McqsRouter.navigate('/custom-setup');
        setTimeout(() => { if (typeof window.cwStep2 === 'function') window.cwStep2(); }, 60);
    };

    if (typeof window.installPWA === 'function' && !window._origInstallPWAWrappedByHome) {
        window._origInstallPWAWrappedByHome = window.installPWA;
        window.installPWA = function () {
            if (isMobileWebsiteMode()) { handleMobileWebUniversalInstall(); return; }
            return window._origInstallPWAWrappedByHome();
        };
    }

    window.addEventListener('hashchange', syncMobileWebsiteModeState);
    window.addEventListener('popstate', syncMobileWebsiteModeState);
    window.addEventListener('mcqs:routechange', syncMobileWebsiteModeState);
    syncMobileWebsiteModeState();

    window.McqsHomeView = {
        __version: 'P1.2.0',
        renderPriorityHomeWorkspace,
        renderModernizedInnerFolderView,
        renderStudyMobileAppHome,
        renderMobileWebsiteHome,
        cwStep1,
        cwStep2
    };
})();