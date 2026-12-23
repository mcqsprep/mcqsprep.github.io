// ==========================================
// 13. DAILY STUDY PLANNER, 7-DAY REVIEW & BUILT-IN POMODORO FOCUS TIMER (/planner)
//     Phase 7 — Milestone 7.2 (Lazy-loaded on demand — 0 KB on homepage/quizzes)
// ==========================================
(function initMcqsStudyPlannerPageV1() {
    if (window.McqsStudyPlannerPage && window.McqsStudyPlannerPage.__version === '7.2.0') return;

    let _selectedYmd = '';
    let _uiTickInterval = null;

    function _esc(s) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(s);
        return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _injectCss() {
        if (document.getElementById('mcqs-study-planner-page-css')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-study-planner-page-css';
        st.textContent = `
            #mcqsPlannerRoot {
                width: 100%; max-width: 1120px; margin: 0 auto; box-sizing: border-box;
                color: var(--text-primary); padding-bottom: 58px;
            }
            .pl-hero {
                background: var(--bg-card); border: 1.5px solid var(--accent-border);
                border-radius: 18px; padding: 20px 22px; margin-bottom: 14px; box-shadow: var(--shadow-card);
            }
            :root[data-theme="dark"] .pl-hero {
                background: linear-gradient(145deg, rgba(249,115,22,0.12) 0%, #0b1120 52%, rgba(16,185,129,0.11) 100%);
            }
            :root[data-theme="light"] .pl-hero {
                background: linear-gradient(145deg, #fff7ed 0%, #ffffff 55%, #ecfdf5 100%);
                border-color: #fdba74;
            }
            .pl-top-grid {
                display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr); gap: 14px; margin-bottom: 14px;
            }
            .pl-card {
                background: var(--bg-card); border: 1px solid var(--border-subtle);
                border-radius: 16px; padding: 18px; box-shadow: var(--shadow-card); box-sizing: border-box;
            }
            .pl-rings-row {
                display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin: 12px 0;
            }
            .pl-ring-tile {
                background: var(--bg-elevated); border: 1px solid var(--border-subtle);
                border-radius: 14px; padding: 14px 10px; display: flex; flex-direction: column; align-items: center; text-align: center;
            }
            .pl-ring-wrap { position: relative; width: 108px; height: 108px; display: flex; align-items: center; justify-content: center; }
            .pl-ring-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
            .pl-chip-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
            .pl-chip {
                padding: 5px 11px; border-radius: 999px; font-size: 11.5px; font-weight: 800;
                border: 1px solid var(--border-strong); background: var(--bg-elevated);
                color: var(--text-secondary); cursor: pointer; font-family: inherit; transition: 0.14s ease;
            }
            .pl-chip.active {
                background: var(--accent-primary); color: var(--accent-on-primary); border-color: var(--accent-primary);
            }
            .pl-pomo-stage {
                display: flex; flex-direction: column; align-items: center; text-align: center; padding: 6px 0;
            }
            .pl-pomo-ring-box {
                position: relative; width: 176px; height: 176px; display: flex; align-items: center; justify-content: center; margin: 10px 0;
            }
            .pl-btn {
                border-radius: 10px; padding: 9px 15px; font-size: 12.5px; font-weight: 900;
                border: 1px solid var(--border-strong); background: var(--bg-elevated);
                color: var(--text-primary); cursor: pointer; font-family: inherit;
                display: inline-flex; align-items: center; justify-content: center; gap: 6px; transition: 0.14s ease;
            }
            .pl-btn:hover { transform: translateY(-1px); }
            .pl-btn-primary {
                background: linear-gradient(135deg, #f97316, #ea580c); color: #ffffff; border: none;
                box-shadow: 0 5px 16px rgba(249, 115, 22, 0.34);
            }
            .pl-btn-green {
                background: linear-gradient(135deg, #10b981, #059669); color: #ffffff; border: none;
                box-shadow: 0 5px 16px rgba(16, 185, 129, 0.3);
            }
            .pl-week-bars {
                display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 8px;
                align-items: end; height: 158px; padding: 14px 8px 6px 8px;
                background: var(--bg-elevated); border: 1px solid var(--border-subtle); border-radius: 14px;
            }
            .pl-day-col {
                display: flex; flex-direction: column; align-items: center; justify-content: flex-end;
                height: 100%; cursor: pointer; border-radius: 10px; padding: 4px 2px; transition: 0.14s ease;
            }
            .pl-day-col:hover { background: var(--accent-soft); }
            .pl-day-col.selected { background: var(--accent-soft); outline: 1.5px solid var(--accent-primary); }
            .pl-bar-rail {
                width: 24px; max-width: 78%; height: 92px; border-radius: 8px; background: var(--bg-track, rgba(148,163,184,0.16));
                display: flex; align-items: flex-end; overflow: hidden; margin: 4px 0;
            }
            .pl-bar-fill { width: 100%; border-radius: 8px 8px 0 0; transition: height 0.3s ease; }
            .pl-log-table-wrap { overflow-x: auto; border: 1px solid var(--border-subtle); border-radius: 12px; }
            .pl-log-table { width: 100%; border-collapse: collapse; font-size: 12.5px; text-align: center; }
            .pl-log-table th {
                background: var(--bg-elevated); color: var(--text-secondary); font-weight: 800;
                padding: 10px 8px; border-bottom: 1px solid var(--border-subtle); white-space: nowrap;
            }
            .pl-log-table td {
                padding: 10px 8px; border-bottom: 1px solid var(--border-subtle); color: var(--text-primary); font-weight: 700;
            }
            .pl-log-table tr:last-child td { border-bottom: none; }
            @media (max-width: 820px) {
                #mcqsPlannerRoot { padding-bottom: 96px; }
                .pl-top-grid { grid-template-columns: 1fr; }
                .pl-hero, .pl-card { padding: 15px 14px; }
            }
        `;
        document.head.appendChild(st);
    }

    function _fmtClock(sec) {
        const s = Math.max(0, Math.floor(sec));
        const m = Math.floor(s / 60);
        const r = s % 60;
        return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    }

    function _updateLivePomoDisplayOnly() {
        const sp = window.McqsStudyPlanner;
        if (!sp) return;
        const p = sp.getPomodoroState();
        const clockEl = document.getElementById('plPomoClockText');
        const arcEl = document.getElementById('plPomoRingArc');
        const modeEl = document.getElementById('plPomoModeBadge');
        if (!clockEl) {
            clearInterval(_uiTickInterval);
            _uiTickInterval = null;
            return;
        }
        clockEl.textContent = _fmtClock(p.remainingSec);
        if (arcEl) {
            const total = Math.max(1, p.mode === 'break' ? p.breakMin * 60 : p.focusMin * 60);
            const pct = Math.min(1, Math.max(0, 1 - (p.remainingSec / total)));
            const circum = 471;
            arcEl.setAttribute('stroke-dashoffset', String(Math.round(circum * (1 - pct))));
        }
        if (modeEl) {
            modeEl.textContent = p.mode === 'break' ? '☕ BREAK TIME' : (p.running ? '🔥 DEEP FOCUS' : '🍅 FOCUS READY');
        }
    }

    function _ensureUiTicker() {
        if (_uiTickInterval) clearInterval(_uiTickInterval);
        _uiTickInterval = setInterval(() => {
            if (!document.getElementById('mcqsPlannerRoot')) {
                clearInterval(_uiTickInterval);
                _uiTickInterval = null;
                return;
            }
            _updateLivePomoDisplayOnly();
        }, 500);
    }

    function render() {
        _injectCss();
        const sp = window.McqsStudyPlanner;
        const mc = document.getElementById('dynamic-content');
        if (!mc || !sp) return;

        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = 'Home / Daily Study Planner & Focus Timer';

        const state = sp.getState();
        const todayYmd = sp.getTodayYmd();
        if (!_selectedYmd) _selectedYmd = todayYmd;

        const todayLog = sp.getDayLog(todayYmd);
        const mcqGoal = state.dailyMcqGoal || 50;
        const focusGoal = state.dailyFocusGoalMin || 60;

        const mcqPct = Math.min(100, Math.round((todayLog.mcqs / Math.max(1, mcqGoal)) * 100));
        const focusPct = Math.min(100, Math.round((todayLog.focusMin / Math.max(1, focusGoal)) * 100));
        const todayAcc = (todayLog.correct + todayLog.wrong) > 0
            ? Math.round((todayLog.correct / (todayLog.correct + todayLog.wrong)) * 100)
            : 0;

        const ringC = 276; // 2 * PI * 44
        const mcqOffset = Math.round(ringC - (mcqPct / 100) * ringC);
        const focusOffset = Math.round(ringC - (focusPct / 100) * ringC);

        // Pomodoro Ring
        const pomo = sp.getPomodoroState();
        const pomoTotalSec = Math.max(1, (pomo.mode === 'break' ? pomo.breakMin : pomo.focusMin) * 60);
        const pomoProgress = Math.min(1, Math.max(0, 1 - (pomo.remainingSec / pomoTotalSec)));
        const pomoCircum = 471; // 2 * PI * 75
        const pomoOffset = Math.round(pomoCircum * (1 - pomoProgress));
        const pomoStroke = pomo.mode === 'break' ? '#38bdf8' : '#f97316';

        // 7-Day Weekly Review Data
        const weekDays = sp.getRecentDays(7); // Oldest -> Today
        const weekTotalMcqs = weekDays.reduce((a, d) => a + d.mcqs, 0);
        const weekTotalFocus = weekDays.reduce((a, d) => a + d.focusMin, 0);
        const weekTotalTests = weekDays.reduce((a, d) => a + d.tests, 0);
        const weekCorrect = weekDays.reduce((a, d) => a + d.correct, 0);
        const weekWrong = weekDays.reduce((a, d) => a + d.wrong, 0);
        const weekAcc = (weekCorrect + weekWrong) > 0 ? Math.round((weekCorrect / (weekCorrect + weekWrong)) * 100) : 0;
        const weekGoalsHit = weekDays.filter(d => d.mcqs >= mcqGoal).length;
        const maxDayMcq = Math.max(mcqGoal, ...weekDays.map(d => d.mcqs), 10);

        const selectedDayObj = weekDays.find(d => d.date === _selectedYmd) || weekDays[weekDays.length - 1];
        const selAcc = (selectedDayObj.correct + selectedDayObj.wrong) > 0
            ? Math.round((selectedDayObj.correct / (selectedDayObj.correct + selectedDayObj.wrong)) * 100)
            : 0;

        const weekBarsHtml = weekDays.map(d => {
            const hPct = Math.min(100, Math.round((d.mcqs / maxDayMcq) * 100));
            const hitGoal = d.mcqs >= mcqGoal;
            const isSel = d.date === selectedDayObj.date;
            const col = hitGoal ? '#10b981' : (d.mcqs > 0 ? '#fdb813' : 'transparent');
            return `
                <div class="pl-day-col ${isSel ? 'selected' : ''}" onclick="window.McqsStudyPlannerPage.selectDay('${d.date}')">
                    <span style="font-size:10px; font-weight:900; color:${hitGoal ? 'var(--status-success)' : 'var(--text-secondary)'};">${d.mcqs || ''}</span>
                    <div class="pl-bar-rail">
                        <div class="pl-bar-fill" style="height:${d.mcqs > 0 ? Math.max(8, hPct) : 0}%; background:${col};"></div>
                    </div>
                    <span style="font-size:10.5px; font-weight:800; color:${d.isToday ? 'var(--accent-primary)' : 'var(--text-primary)'};">${d.isToday ? 'Today' : d.dayShort}</span>
                    <span style="font-size:9.5px; color:var(--text-secondary);">${d.focusMin}m</span>
                </div>
            `;
        }).join('');

        // 14-Day Chronological Log Rows (Newest First)
        const log14 = sp.getRecentDays(14).reverse();
        const logRowsHtml = log14.map(d => {
            const acc = (d.correct + d.wrong) > 0 ? Math.round((d.correct / (d.correct + d.wrong)) * 100) + '%' : '—';
            const hit = d.mcqs >= mcqGoal;
            const hasAny = d.mcqs > 0 || d.focusMin > 0 || d.tests > 0;
            const statusPill = hit
                ? `<span style="background:var(--status-success-bg); color:var(--status-success); border:1px solid var(--status-success-border); padding:2px 8px; border-radius:999px; font-size:10.5px; font-weight:900;">✅ Goal Hit</span>`
                : (hasAny
                    ? `<span style="background:var(--status-warning-bg); color:var(--status-warning); border:1px solid var(--status-warning-border); padding:2px 8px; border-radius:999px; font-size:10.5px; font-weight:800;">⏳ ${Math.min(100, Math.round((d.mcqs / Math.max(1, mcqGoal)) * 100))}%</span>`
                    : `<span style="color:var(--text-secondary); font-size:11px;">—</span>`);
            return `
                <tr style="opacity:${hasAny || d.isToday ? '1' : '0.48'};">
                    <td style="text-align:left; white-space:nowrap;">${d.isToday ? `<b>Today</b> (${d.date})` : `${d.dayShort}, ${d.date}`}</td>
                    <td style="color:${hit ? 'var(--status-success)' : 'var(--text-primary)'}; font-weight:900;">${d.mcqs} / ${mcqGoal}</td>
                    <td>${acc}</td>
                    <td>${d.tests}</td>
                    <td style="color:var(--status-info);">${d.focusMin}m ${d.poms ? `<small style="opacity:0.75;">(🍅${d.poms})</small>` : ''}</td>
                    <td>${statusPill}</td>
                </tr>
            `;
        }).join('');

        mc.innerHTML = `
            <div id="mcqsPlannerRoot" class="page-transition">
                <header class="pl-hero">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px;">
                        <div>
                            <div style="font-size:11px; font-weight:900; color:#f97316; text-transform:uppercase; letter-spacing:0.5px;">📅 Daily Consistency &amp; Deep-Focus Engine</div>
                            <h1 style="margin:3px 0 4px 0; font-size:clamp(20px, 2.7vw, 27px); font-weight:900;">Daily Study Planner &amp; Pomodoro Timer</h1>
                            <div style="font-size:12.5px; color:var(--text-secondary);">Hit your daily MCQ target, track focused study hours automatically, and review your 7-day consistency.</div>
                        </div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <button type="button" class="pl-btn" onclick="window.McqsStudyPlannerPage.promptManualStudyLog()">➕ Log Offline Study</button>
                            <button type="button" class="pl-btn" onclick="goHome()">❮ Home</button>
                        </div>
                    </div>
                </header>

                <div class="pl-top-grid">
                    <!-- LEFT: DAILY TARGET RINGS & CUSTOM GOAL SWITCHER -->
                    <section class="pl-card">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                            <h2 style="margin:0; font-size:16.5px; font-weight:900;">🎯 Today's Study Targets</h2>
                            <span style="font-size:11.5px; font-weight:800; color:var(--status-success);">${todayLog.tests} Test${todayLog.tests === 1 ? '' : 's'} • ${todayAcc}% Acc</span>
                        </div>

                        <div class="pl-rings-row">
                            <div class="pl-ring-tile">
                                <div class="pl-ring-wrap">
                                    <svg width="108" height="108" viewBox="0 0 108 108" style="transform:rotate(-90deg);">
                                        <circle cx="54" cy="54" r="44" fill="none" stroke="var(--bg-track, rgba(148,163,184,0.18))" stroke-width="9"/>
                                        <circle cx="54" cy="54" r="44" fill="none" stroke="${mcqPct >= 100 ? '#10b981' : '#fdb813'}" stroke-width="9" stroke-dasharray="${ringC}" stroke-dashoffset="${mcqOffset}" stroke-linecap="round"/>
                                    </svg>
                                    <div class="pl-ring-center">
                                        <span style="font-size:21px; font-weight:900; line-height:1;">${todayLog.mcqs}</span>
                                        <span style="font-size:10px; font-weight:800; color:var(--text-secondary); margin-top:2px;">of ${mcqGoal} MCQs</span>
                                    </div>
                                </div>
                                <div style="font-size:11.5px; font-weight:900; margin-top:6px; color:${mcqPct >= 100 ? 'var(--status-success)' : 'var(--accent-primary)'};">
                                    ${mcqPct >= 100 ? '🎉 Daily MCQ Goal Hit!' : `${Math.max(0, mcqGoal - todayLog.mcqs)} MCQs to go (${mcqPct}%)`}
                                </div>
                            </div>

                            <div class="pl-ring-tile">
                                <div class="pl-ring-wrap">
                                    <svg width="108" height="108" viewBox="0 0 108 108" style="transform:rotate(-90deg);">
                                        <circle cx="54" cy="54" r="44" fill="none" stroke="var(--bg-track, rgba(148,163,184,0.18))" stroke-width="9"/>
                                        <circle cx="54" cy="54" r="44" fill="none" stroke="${focusPct >= 100 ? '#10b981' : '#38bdf8'}" stroke-width="9" stroke-dasharray="${ringC}" stroke-dashoffset="${focusOffset}" stroke-linecap="round"/>
                                    </svg>
                                    <div class="pl-ring-center">
                                        <span style="font-size:21px; font-weight:900; line-height:1;">${todayLog.focusMin}m</span>
                                        <span style="font-size:10px; font-weight:800; color:var(--text-secondary); margin-top:2px;">of ${focusGoal}m Goal</span>
                                    </div>
                                </div>
                                <div style="font-size:11.5px; font-weight:900; margin-top:6px; color:${focusPct >= 100 ? 'var(--status-success)' : 'var(--status-info)'};">
                                    ${focusPct >= 100 ? '🔥 Focus Goal Hit!' : `🍅 ${todayLog.poms || 0} Pomodoro${todayLog.poms === 1 ? '' : 's'} Today`}
                                </div>
                            </div>
                        </div>

                        <div style="display:flex; flex-direction:column; gap:10px; margin-top:6px; padding-top:10px; border-top:1px solid var(--border-subtle);">
                            <div>
                                <div style="font-size:10.5px; font-weight:900; color:var(--text-secondary); text-transform:uppercase; margin-bottom:5px;">Daily MCQ Goal</div>
                                <div class="pl-chip-row">
                                    ${[30, 50, 100, 150].map(n => `<button type="button" class="pl-chip ${mcqGoal === n ? 'active' : ''}" onclick="window.McqsStudyPlannerPage.setMcqGoal(${n})">${n} MCQs</button>`).join('')}
                                    <button type="button" class="pl-chip" onclick="window.McqsStudyPlannerPage.promptCustomMcqGoal()">✏️ Custom</button>
                                </div>
                            </div>
                            <div>
                                <div style="font-size:10.5px; font-weight:900; color:var(--text-secondary); text-transform:uppercase; margin-bottom:5px;">Daily Focus Time Goal</div>
                                <div class="pl-chip-row">
                                    ${[30, 60, 120, 180].map(m => `<button type="button" class="pl-chip ${focusGoal === m ? 'active' : ''}" onclick="window.McqsStudyPlannerPage.setFocusGoal(${m})">${m >= 60 ? (m / 60) + 'h' : m + 'm'}</button>`).join('')}
                                </div>
                            </div>
                        </div>
                    </section>

                    <!-- RIGHT: BUILT-IN POMODORO DEEP-FOCUS TIMER -->
                    <section class="pl-card">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
                            <h2 style="margin:0; font-size:16.5px; font-weight:900;">🍅 Pomodoro Deep-Focus Timer</h2>
                            <span id="plPomoModeBadge" style="font-size:10.5px; font-weight:900; padding:3px 9px; border-radius:999px; background:${pomo.mode === 'break' ? 'var(--status-info-bg)' : 'rgba(249,115,22,0.16)'}; color:${pomo.mode === 'break' ? 'var(--status-info)' : '#f97316'}; border:1px solid ${pomo.mode === 'break' ? 'var(--status-info-border)' : 'rgba(249,115,22,0.45)'};">
                                ${pomo.mode === 'break' ? '☕ BREAK TIME' : (pomo.running ? '🔥 DEEP FOCUS' : '🍅 FOCUS READY')}
                            </span>
                        </div>

                        <div class="pl-chip-row" style="justify-content:center; margin-bottom:6px;">
                            <button type="button" class="pl-chip ${pomo.preset === '25_5' ? 'active' : ''}" onclick="window.McqsStudyPlannerPage.setPreset('25_5')">🍅 25 / 5 Classic</button>
                            <button type="button" class="pl-chip ${pomo.preset === '50_10' ? 'active' : ''}" onclick="window.McqsStudyPlannerPage.setPreset('50_10')">🔥 50 / 10 Deep</button>
                            <button type="button" class="pl-chip ${pomo.preset === '15_3' ? 'active' : ''}" onclick="window.McqsStudyPlannerPage.setPreset('15_3')">⚡ 15 / 3 Sprint</button>
                        </div>

                        <div class="pl-pomo-stage">
                            <div class="pl-pomo-ring-box">
                                <svg width="176" height="176" viewBox="0 0 176 176" style="transform:rotate(-90deg);">
                                    <circle cx="88" cy="88" r="75" fill="none" stroke="var(--bg-track, rgba(148,163,184,0.18))" stroke-width="10"/>
                                    <circle id="plPomoRingArc" cx="88" cy="88" r="75" fill="none" stroke="${pomoStroke}" stroke-width="10" stroke-dasharray="${pomoCircum}" stroke-dashoffset="${pomoOffset}" stroke-linecap="round" style="transition:stroke-dashoffset 0.4s linear;"/>
                                </svg>
                                <div class="pl-ring-center">
                                    <div id="plPomoClockText" style="font-size:36px; font-weight:900; font-variant-numeric:tabular-nums; letter-spacing:1px;">${_fmtClock(pomo.remainingSec)}</div>
                                    <div style="font-size:11px; color:var(--text-secondary); font-weight:700; margin-top:2px;">${pomo.mode === 'break' ? `${pomo.breakMin}m Recharge` : `${pomo.focusMin}m Focus`}</div>
                                </div>
                            </div>

                            <input type="text" value="${_esc(pomo.subjectNote || '')}" placeholder="🎯 What are you studying? (e.g. Organic Chemistry NCERT)" oninput="window.McqsStudyPlanner.setPomodoroSubject(this.value)" maxlength="60" style="width:100%; max-width:340px; text-align:center; padding:8px 12px; border-radius:10px; border:1px solid var(--border-strong); background:var(--bg-elevated); color:var(--text-primary); font-size:12.5px; margin:0 0 12px 0; font-family:inherit;">

                            <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:center; width:100%;">
                                ${pomo.running
                                    ? `<button type="button" class="pl-btn" style="flex:1; min-width:110px; border-color:#f97316; color:#f97316;" onclick="window.McqsStudyPlannerPage.pausePomo()">⏸ Pause</button>`
                                    : `<button type="button" class="pl-btn pl-btn-primary" style="flex:1.4; min-width:130px;" onclick="window.McqsStudyPlannerPage.startPomo()">▶ ${pomo.remainingSec < pomoTotalSec ? 'Resume Focus' : 'Start Focus'}</button>`}
                                <button type="button" class="pl-btn" onclick="window.McqsStudyPlannerPage.switchPomoMode()">${pomo.mode === 'break' ? '🍅 Focus' : '☕ Break'}</button>
                                <button type="button" class="pl-btn" onclick="window.McqsStudyPlannerPage.resetPomo()">🔄 Reset</button>
                                ${pomo.mode === 'focus' && pomo.remainingSec < pomoTotalSec - 59
                                    ? `<button type="button" class="pl-btn pl-btn-green" onclick="window.McqsStudyPlannerPage.finishEarlyAndLog()">✅ Log Now</button>` : ''}
                            </div>
                            <div style="font-size:11px; color:var(--text-secondary); margin-top:9px;">
                                💡 Keep studying across Quizzes, Flashcards or PDFs — a floating mini-timer stays with you and logs minutes automatically!
                            </div>
                        </div>
                    </section>
                </div>

                <!-- 7-DAY WEEKLY REVIEW CARD -->
                <section class="pl-card" style="margin-bottom:14px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
                        <div>
                            <h2 style="margin:0; font-size:16.5px; font-weight:900;">📊 7-Day Weekly Review</h2>
                            <div style="font-size:12px; color:var(--text-secondary);">Tap any bar below to inspect that day's exact performance.</div>
                        </div>
                        <div class="pl-chip-row">
                            <span class="pl-chip" style="cursor:default;">📝 <b>${weekTotalMcqs}</b> MCQs</span>
                            <span class="pl-chip" style="cursor:default;">⏱️ <b>${weekTotalFocus}m</b> Focus</span>
                            <span class="pl-chip" style="cursor:default;">🎯 <b>${weekAcc}%</b> Acc</span>
                            <span class="pl-chip" style="cursor:default; color:var(--status-success); border-color:var(--status-success-border);">✅ <b>${weekGoalsHit}/7</b> Goals Hit</span>
                        </div>
                    </div>

                    <div class="pl-week-bars">${weekBarsHtml}</div>

                    <div style="margin-top:11px; background:var(--bg-elevated); border:1px solid var(--border-subtle); border-left:4px solid var(--accent-primary); border-radius:11px; padding:10px 13px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; font-size:12.5px;">
                        <div>
                            <b>${selectedDayObj.isToday ? 'Today' : `${selectedDayObj.dayShort}, ${selectedDayObj.date}`}:</b>
                            <span style="margin-left:6px;"><b>${selectedDayObj.mcqs}</b> MCQs • <b>${selAcc}%</b> Accuracy • <b>${selectedDayObj.tests}</b> Test${selectedDayObj.tests === 1 ? '' : 's'} • <b>${selectedDayObj.focusMin}m</b> Focused</span>
                        </div>
                        <span style="font-size:11.5px; font-weight:800; color:${selectedDayObj.mcqs >= mcqGoal ? 'var(--status-success)' : 'var(--text-secondary)'};">
                            ${selectedDayObj.mcqs >= mcqGoal ? '🏆 Daily Goal Achieved' : `${weekTotalTests} Tests this week`}
                        </span>
                    </div>
                </section>

                <!-- 14-DAY AUTOMATIC STUDY LOG TABLE -->
                <section class="pl-card">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                        <h2 style="margin:0; font-size:16px; font-weight:900;">📓 Automatic Daily Study Log (Last 14 Days)</h2>
                        <span style="font-size:11.5px; color:var(--text-secondary);">Auto-synced with Quizzes, CBT &amp; Pomodoro</span>
                    </div>
                    <div class="pl-log-table-wrap">
                        <table class="pl-log-table">
                            <thead>
                                <tr>
                                    <th style="text-align:left;">Date</th>
                                    <th>MCQs</th>
                                    <th>Accuracy</th>
                                    <th>Tests</th>
                                    <th>Focus Time</th>
                                    <th>Goal Status</th>
                                </tr>
                            </thead>
                            <tbody>${logRowsHtml}</tbody>
                        </table>
                    </div>
                </section>
            </div>
        `;

        _ensureUiTicker();
        if (typeof window.__mcqsSyncQuizAndAntiCheatState === 'function') window.__mcqsSyncQuizAndAntiCheatState();
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
    }

    window.McqsStudyPlannerPage = {
        __version: '7.2.0',
        mountRoute: () => {
            if (window.McqsStudyPlanner && typeof window.McqsStudyPlanner.syncFromCloud === 'function') {
                window.McqsStudyPlanner.syncFromCloud().then(() => {
                    if (window.McqsRouter && window.McqsRouter.getRoute().type === 'planner') render();
                });
            }
            render();
        },
        rerenderIfActive: () => {
            if (document.getElementById('mcqsPlannerRoot')) render();
        },
        selectDay: (ymd) => { _selectedYmd = ymd; render(); },
        setMcqGoal: (n) => { window.McqsStudyPlanner.setGoals(n, null); render(); },
        setFocusGoal: (m) => { window.McqsStudyPlanner.setGoals(null, m); render(); },
        promptCustomMcqGoal: () => {
            const curr = window.McqsStudyPlanner.getState().dailyMcqGoal || 50;
            const val = prompt('Set your custom Daily MCQ Target (10 to 300):', String(curr));
            if (val === null) return;
            const num = parseInt(val, 10);
            if (!Number.isFinite(num) || num < 10 || num > 300) {
                if (typeof showNotification === 'function') showNotification('⚠️ Enter a number between 10 and 300.');
                return;
            }
            window.McqsStudyPlanner.setGoals(num, null);
            render();
        },
        promptManualStudyLog: () => {
            const val = prompt('Log offline textbook/NCERT focused study minutes for today (e.g. 30):', '30');
            if (val === null) return;
            const mins = parseInt(val, 10);
            if (!Number.isFinite(mins) || mins < 1 || mins > 480) {
                if (typeof showNotification === 'function') showNotification('⚠️ Enter minutes between 1 and 480.');
                return;
            }
            window.McqsStudyPlanner.logFocusMinutes(mins, false);
            if (typeof showNotification === 'function') showNotification(`⏱️ Logged +${mins} focused minutes to today's Study Log!`);
            render();
        },
        setPreset: (pKey) => { window.McqsStudyPlanner.setPomodoroPreset(pKey); render(); },
        startPomo: () => { window.McqsStudyPlanner.startPomodoro(); render(); },
        pausePomo: () => { window.McqsStudyPlanner.pausePomodoro(); render(); },
        resetPomo: () => { window.McqsStudyPlanner.resetPomodoro(); render(); },
        switchPomoMode: () => { window.McqsStudyPlanner.togglePomodoroMode(); render(); },
        finishEarlyAndLog: () => { window.McqsStudyPlanner.finishPomodoroEarly(); render(); }
    };
})();