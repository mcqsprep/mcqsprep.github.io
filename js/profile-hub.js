// ==========================================================================
// MCQsPrep PROFILE HUB MODULE (js/profile-hub.js)
// Milestone P1 (Part 2A): Unified 10-MCQ Daily Streak Engine, Bookmarks,
// PDF Resources Library, Personal Doubt Diary, Ratings & Mistake Reports
// ==========================================================================
(function initMcqsProfileHubModule() {
    if (window.McqsProfileHub && window.McqsProfileHub.__version === 'P1.2.0') return;

    const DAILY_STREAK_MIN_QUESTIONS = 10;
    const MATH_DELIMS = [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\(', right: '\\)', display: false },
        { left: '\\[', right: '\\]', display: true }
    ];

    function safeRenderMath(el) {
        if (el && typeof renderMathInElement === 'function') {
            renderMathInElement(el, { delimiters: MATH_DELIMS, throwOnError: false });
        }
    }

    // ----------------------------------------------------------------------
    // 1. UNIFIED 10-QUESTION DAILY STREAK ENGINE (PC + MOBILE SYNCED)
    // ----------------------------------------------------------------------
    let streakData = {
        trueStreak: 0,
        todayCount: 0,
        practicedToday: false,
        practicedYesterday: false,
        activeDateSet: new Set(),
        dayCountsMap: {},
        lastCheckedUid: undefined,
        hasSyncedOnce: false
    };

    function toLocalYMD(dateInput) {
        const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
        if (isNaN(d.getTime())) return '';
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function getPastLocalYMD(daysAgo) {
        const d = new Date();
        d.setHours(12, 0, 0, 0);
        d.setDate(d.getDate() - daysAgo);
        return toLocalYMD(d);
    }

    function getStreakStoreKey(uid) {
        return `mcqs_daily_streak_store_v3_${uid || 'guest'}`;
    }

    function readLocalStreakStore(uid) {
        try {
            const parsed = JSON.parse(localStorage.getItem(getStreakStoreKey(uid)) || '{}');
            return {
                counts: parsed && typeof parsed.counts === 'object' ? parsed.counts : {},
                idsByDate: parsed && typeof parsed.idsByDate === 'object' ? parsed.idsByDate : {},
                qualifiedDates: Array.isArray(parsed && parsed.qualifiedDates) ? parsed.qualifiedDates : []
            };
        } catch (e) {
            return { counts: {}, idsByDate: {}, qualifiedDates: [] };
        }
    }

    function writeLocalStreakStore(uid, storeObj) {
        try {
            const keepDates = new Set();
            for (let i = 0; i < 60; i++) keepDates.add(getPastLocalYMD(i));
            const trimmedCounts = {};
            Object.keys(storeObj.counts || {}).forEach((k) => {
                if (keepDates.has(k)) trimmedCounts[k] = Number(storeObj.counts[k]) || 0;
            });
            const trimmedIds = {};
            Object.keys(storeObj.idsByDate || {}).forEach((k) => {
                if (keepDates.has(k) && Array.isArray(storeObj.idsByDate[k])) {
                    trimmedIds[k] = Array.from(new Set(storeObj.idsByDate[k])).slice(-80);
                }
            });
            const trimmedQualified = Array.from(new Set(storeObj.qualifiedDates || [])).filter((d) => keepDates.has(d)).sort();
            localStorage.setItem(getStreakStoreKey(uid), JSON.stringify({ counts: trimmedCounts, idsByDate: trimmedIds, qualifiedDates: trimmedQualified }));
        } catch (e) {}
    }

    function computeConsecutiveStreak(qualifiedSet) {
        const todayYMD = getPastLocalYMD(0);
        const yesterdayYMD = getPastLocalYMD(1);
        const practicedToday = qualifiedSet.has(todayYMD);
        const practicedYesterday = qualifiedSet.has(yesterdayYMD);
        let streak = 0;
        if (practicedToday || practicedYesterday) {
            const startOffset = practicedToday ? 0 : 1;
            for (let offset = startOffset; offset < 365; offset++) {
                if (qualifiedSet.has(getPastLocalYMD(offset))) streak++;
                else break;
            }
        }
        return { streak, practicedToday, practicedYesterday };
    }

    function applyStreakDisplaysAcrossUI() {
        const valStr = String(streakData.trueStreak || 0);
        const navEl = document.getElementById('nav-streak-display');
        if (navEl) navEl.innerText = valStr;
        const modalEl = document.getElementById('modalStreakCount');
        if (modalEl) modalEl.innerText = valStr;
        const homeEl = document.getElementById('mcqsHomeDailyStreakNum');
        if (homeEl) homeEl.innerText = valStr;
        document.querySelectorAll('.mcqs-synced-streak-num').forEach((el) => { el.innerText = valStr; });
        const modal = document.getElementById('streakModal');
        if (modal && window.getComputedStyle(modal).display !== 'none') renderStreakModalDetailsUI();
    }

    function renderStreakModalDetailsUI() {
        const modalCount = document.getElementById('modalStreakCount');
        if (modalCount) modalCount.innerText = String(streakData.trueStreak || 0);
        const modal = document.getElementById('streakModal');
        const contentBox = modal ? modal.querySelector('.modal-content') : null;
        if (!contentBox) return;

        const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const todayYMD = getPastLocalYMD(0);
        const todayCount = streakData.todayCount || streakData.dayCountsMap[todayYMD] || 0;
        const todayPct = Math.min(100, Math.round((todayCount / DAILY_STREAK_MIN_QUESTIONS) * 100));
        const remainingToday = Math.max(0, DAILY_STREAK_MIN_QUESTIONS - todayCount);

        const last7Html = [];
        for (let i = 6; i >= 0; i--) {
            const d = new Date();
            d.setHours(12, 0, 0, 0);
            d.setDate(d.getDate() - i);
            const ymd = toLocalYMD(d);
            const done = streakData.activeDateSet.has(ymd);
            const dayQ = Number(streakData.dayCountsMap[ymd]) || 0;
            const isToday = i === 0;
            const borderCol = done ? '#FF5722' : (isToday && dayQ > 0 ? 'var(--accent-primary)' : 'var(--border-subtle)');
            const bgCol = done ? 'rgba(255,87,34,0.2)' : (isToday && dayQ > 0 ? 'var(--accent-soft)' : 'var(--bg-inset)');
            const iconHtml = done ? '🔥' : (dayQ > 0 ? '⏳' : '⚪');
            const subBadge = done ? `${dayQ >= DAILY_STREAK_MIN_QUESTIONS ? dayQ + 'Q' : '✓'}` : (dayQ > 0 ? `${dayQ}/${DAILY_STREAK_MIN_QUESTIONS}` : '—');
            last7Html.push(`
                <div style="flex:1; background:${bgCol}; border:1px solid ${borderCol}; border-radius:10px; padding:8px 3px; text-align:center; min-width:0;">
                    <div style="font-size:15px; line-height:1.1;">${iconHtml}</div>
                    <div style="font-size:10px; font-weight:800; color:${done ? '#FF5722' : (isToday ? 'var(--accent-primary)' : 'var(--text-secondary)')}; margin-top:4px;">${isToday ? 'Today' : dayNames[d.getDay()]}</div>
                    <div style="font-size:9.5px; color:var(--text-muted-soft); font-weight:700; margin-top:1px;">${d.getDate()}</div>
                    <div style="font-size:9.5px; font-weight:800; color:${done ? 'var(--status-success)' : (dayQ > 0 ? 'var(--accent-primary)' : 'var(--text-muted-soft)')}; margin-top:2px;">${subBadge}</div>
                </div>`);
        }

        const statusMsg = streakData.practicedToday
            ? `<span style="color:#10b981; font-weight:800;">✅ Today's Streak Unlocked!</span> You attempted <b>${todayCount} MCQs</b> today.`
            : (streakData.trueStreak > 0 && streakData.practicedYesterday
                ? `<span style="color:#fdb813; font-weight:800;">⏳ Keep It Alive Today:</span> Attempt <b>${remainingToday} more MCQ${remainingToday === 1 ? '' : 's'}</b> before midnight to extend your ${streakData.trueStreak}-day streak!`
                : `<span style="color:#ef4444; font-weight:800;">🎯 Unlock Day 1 Today:</span> Attempt <b>${remainingToday} more MCQ${remainingToday === 1 ? '' : 's'}</b> from any section today to start your streak!`);

        let trackerEl = document.getElementById('mcqsStreak7DayTracker');
        if (!trackerEl) {
            trackerEl = document.createElement('div');
            trackerEl.id = 'mcqsStreak7DayTracker';
            const btn = contentBox.querySelector('button.btn-exam');
            if (btn) contentBox.insertBefore(trackerEl, btn);
            else contentBox.appendChild(trackerEl);
        }

        trackerEl.innerHTML = `
            <div style="margin-bottom:16px; text-align:left;">
                <div style="background:#090d16; border:1px solid ${streakData.practicedToday ? 'rgba(16,185,129,0.45)' : 'rgba(253,184,19,0.38)'}; border-radius:10px; padding:10px 12px; margin-bottom:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; font-size:11.5px; font-weight:800; margin-bottom:6px;">
                        <span style="color:#e2e8f0;">🎯 Today's Unlock Progress (Any Section)</span>
                        <span style="color:${streakData.practicedToday ? '#10b981' : '#fdb813'};">${Math.min(todayCount, DAILY_STREAK_MIN_QUESTIONS)} / ${DAILY_STREAK_MIN_QUESTIONS} MCQs</span>
                    </div>
                    <div style="width:100%; height:7px; background:#162038; border-radius:999px; overflow:hidden;">
                        <div style="width:${todayPct}%; height:100%; background:${streakData.practicedToday ? '#10b981' : '#fdb813'}; border-radius:999px; transition:width 0.3s ease;"></div>
                    </div>
                </div>
                <div style="font-size:11px; font-weight:800; color:#94a3b8; text-transform:uppercase; margin-bottom:6px;">Last 7 Days Streak Calendar (Min 10 MCQs/Day):</div>
                <div style="display:flex; gap:5px; margin-bottom:10px;">${last7Html.join('')}</div>
                <div style="background:#090d16; border:1px solid #1e293b; border-radius:8px; padding:9px 11px; font-size:12px; color:#cbd5e1; line-height:1.45;">${statusMsg}</div>
            </div>`;
    }

    async function verifyAndSyncAccurateDailyStreak(firestoreLeaderboardDocs = null) {
        const uid = (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) ? currentUser.uid : null;
        const todayYMD = getPastLocalYMD(0);
        const localStore = readLocalStreakStore(uid);
        const mergedCounts = { ...localStore.counts };
        const mergedIdsByDate = {};
        Object.keys(localStore.idsByDate).forEach((d) => {
            mergedIdsByDate[d] = new Set(Array.isArray(localStore.idsByDate[d]) ? localStore.idsByDate[d] : []);
        });
        const qualifiedSet = new Set(localStore.qualifiedDates || []);

        let lbDocs = firestoreLeaderboardDocs;
        if (!lbDocs && uid && typeof db !== 'undefined') {
            try {
                const snap = await db.collection('leaderboards').where('userId', '==', uid).get();
                lbDocs = [];
                snap.forEach((doc) => lbDocs.push(doc.data()));
            } catch (e) { lbDocs = []; }
        }

        const lbSumByDate = {};
        (lbDocs || []).forEach((d) => {
            if (!d || !d.timestamp || typeof d.timestamp.toDate !== 'function') return;
            const ymd = toLocalYMD(d.timestamp.toDate());
            if (!ymd) return;
            const attempted = d.attemptedQuestions !== undefined ? Number(d.attemptedQuestions) : ((Number(d.correctCount) || 0) + (Number(d.wrongCount) || 0));
            lbSumByDate[ymd] = (lbSumByDate[ymd] || 0) + Math.max(0, attempted);
        });
        Object.keys(lbSumByDate).forEach((ymd) => {
            mergedCounts[ymd] = Math.max(Number(mergedCounts[ymd]) || 0, lbSumByDate[ymd]);
        });

        let userDocData = null;
        if (uid && typeof db !== 'undefined') {
            try {
                const uDoc = await db.collection('users').doc(uid).get();
                if (uDoc.exists) {
                    userDocData = uDoc.data() || {};
                    if (userDocData.dailyQuestionCounts && typeof userDocData.dailyQuestionCounts === 'object') {
                        Object.keys(userDocData.dailyQuestionCounts).forEach((ymd) => {
                            mergedCounts[ymd] = Math.max(Number(mergedCounts[ymd]) || 0, Number(userDocData.dailyQuestionCounts[ymd]) || 0);
                        });
                    }
                    if (userDocData.dailyQuestionIds && typeof userDocData.dailyQuestionIds === 'object') {
                        Object.keys(userDocData.dailyQuestionIds).forEach((ymd) => {
                            if (!mergedIdsByDate[ymd]) mergedIdsByDate[ymd] = new Set();
                            if (Array.isArray(userDocData.dailyQuestionIds[ymd])) {
                                userDocData.dailyQuestionIds[ymd].forEach((id) => mergedIdsByDate[ymd].add(id));
                            }
                        });
                    }
                    if (Array.isArray(userDocData.streakQualifiedDates)) {
                        userDocData.streakQualifiedDates.forEach((ymd) => {
                            if (ymd && /^\d{4}-\d{2}-\d{2}$/.test(ymd) && ((mergedCounts[ymd] || 0) >= DAILY_STREAK_MIN_QUESTIONS || !lbSumByDate[ymd])) {
                                qualifiedSet.add(ymd);
                            }
                        });
                    }
                }
            } catch (e) {}
        }

        Object.keys(mergedIdsByDate).forEach((ymd) => {
            mergedCounts[ymd] = Math.max(Number(mergedCounts[ymd]) || 0, mergedIdsByDate[ymd].size);
        });
        Object.keys(mergedCounts).forEach((ymd) => {
            if ((Number(mergedCounts[ymd]) || 0) >= DAILY_STREAK_MIN_QUESTIONS) qualifiedSet.add(ymd);
        });

        const { streak: trueStreak, practicedToday, practicedYesterday } = computeConsecutiveStreak(qualifiedSet);
        const todayCount = Number(mergedCounts[todayYMD]) || 0;

        streakData = { trueStreak, todayCount, practicedToday, practicedYesterday, activeDateSet: qualifiedSet, dayCountsMap: mergedCounts, lastCheckedUid: uid, hasSyncedOnce: true };

        const serializedIds = {};
        Object.keys(mergedIdsByDate).forEach((d) => { serializedIds[d] = Array.from(mergedIdsByDate[d]); });
        writeLocalStreakStore(uid, { counts: mergedCounts, idsByDate: serializedIds, qualifiedDates: Array.from(qualifiedSet) });
        if (uid) localStorage.setItem('mcqs_user_streak_' + uid, String(trueStreak));
        applyStreakDisplaysAcrossUI();

        if (uid && typeof db !== 'undefined') {
            const storedStreak = userDocData ? Number(userDocData.currentStreak) : -1;
            const storedTodayCount = userDocData && userDocData.dailyQuestionCounts ? Number(userDocData.dailyQuestionCounts[todayYMD] || 0) : -1;
            const storedQualLen = userDocData && Array.isArray(userDocData.streakQualifiedDates) ? userDocData.streakQualifiedDates.length : -1;
            if (storedStreak !== trueStreak || storedTodayCount !== todayCount || storedQualLen !== qualifiedSet.size) {
                const keepSet = new Set();
                for (let i = 0; i < 60; i++) keepSet.add(getPastLocalYMD(i));
                const fsCounts = {};
                Object.keys(mergedCounts).forEach((k) => { if (keepSet.has(k) && mergedCounts[k] > 0) fsCounts[k] = mergedCounts[k]; });
                const fsQual = Array.from(qualifiedSet).filter((k) => keepSet.has(k)).sort();
                db.collection('users').doc(uid).set({
                    currentStreak: trueStreak,
                    lastActiveDate: fsQual.length ? fsQual[fsQual.length - 1] : '',
                    lastValidatedStreakDate: todayYMD,
                    dailyQuestionCounts: fsCounts,
                    streakQualifiedDates: fsQual
                }, { merge: true }).catch(() => {});
            }
        }
    }

    async function recordDailyStreakProgress(questionIdsOrCount, forceCloudSync = false) {
        const uid = (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) ? currentUser.uid : null;
        const todayYMD = getPastLocalYMD(0);
        const store = readLocalStreakStore(uid);
        const prevQualified = streakData.practicedToday || store.qualifiedDates.includes(todayYMD);
        const todayIdSet = new Set(Array.isArray(store.idsByDate[todayYMD]) ? store.idsByDate[todayYMD] : []);

        if (Array.isArray(questionIdsOrCount)) {
            questionIdsOrCount.forEach((id) => { if (id) todayIdSet.add(String(id)); });
            store.counts[todayYMD] = Math.max(Number(store.counts[todayYMD]) || 0, todayIdSet.size);
        } else if (typeof questionIdsOrCount === 'number' && questionIdsOrCount > 0) {
            store.counts[todayYMD] = Math.max(Number(store.counts[todayYMD]) || 0, (Number(store.counts[todayYMD]) || 0) + questionIdsOrCount);
        }

        store.idsByDate[todayYMD] = Array.from(todayIdSet);
        const newTodayCount = Number(store.counts[todayYMD]) || 0;
        const justUnlockedToday = !prevQualified && newTodayCount >= DAILY_STREAK_MIN_QUESTIONS;
        if (newTodayCount >= DAILY_STREAK_MIN_QUESTIONS && !store.qualifiedDates.includes(todayYMD)) {
            store.qualifiedDates.push(todayYMD);
        }
        writeLocalStreakStore(uid, store);

        const mergedQual = new Set([...Array.from(streakData.activeDateSet || []), ...store.qualifiedDates]);
        const { streak: trueStreak, practicedToday, practicedYesterday } = computeConsecutiveStreak(mergedQual);
        streakData.trueStreak = trueStreak;
        streakData.todayCount = newTodayCount;
        streakData.practicedToday = practicedToday;
        streakData.practicedYesterday = practicedYesterday;
        streakData.activeDateSet = mergedQual;
        streakData.dayCountsMap[todayYMD] = newTodayCount;

        if (uid) localStorage.setItem('mcqs_user_streak_' + uid, String(trueStreak));
        applyStreakDisplaysAcrossUI();

        if (justUnlockedToday && typeof showNotification === 'function') {
            showNotification(`🔥 Daily Streak Unlocked! (${newTodayCount}/${DAILY_STREAK_MIN_QUESTIONS} MCQs Today — Day ${trueStreak})`);
        }

        if (uid && typeof db !== 'undefined' && (forceCloudSync || justUnlockedToday)) {
            const keepSet = new Set();
            for (let i = 0; i < 60; i++) keepSet.add(getPastLocalYMD(i));
            const fsCounts = {};
            Object.keys(streakData.dayCountsMap).forEach((k) => {
                if (keepSet.has(k) && streakData.dayCountsMap[k] > 0) fsCounts[k] = streakData.dayCountsMap[k];
            });
            const fsQual = Array.from(mergedQual).filter((k) => keepSet.has(k)).sort();
            const payload = {
                currentStreak: trueStreak,
                lastActiveDate: fsQual.length ? fsQual[fsQual.length - 1] : '',
                lastValidatedStreakDate: todayYMD,
                dailyQuestionCounts: fsCounts,
                streakQualifiedDates: fsQual
            };
            payload[`dailyQuestionIds.${todayYMD}`] = store.idsByDate[todayYMD].slice(-80);
            try {
                await db.collection('users').doc(uid).set(payload, { merge: true });
                if (practicedToday) {
                    const pushRaw = localStorage.getItem(`mcqsprep_push_prefs_v1_${uid}`);
                    if (pushRaw && JSON.parse(pushRaw)?.enabled) {
                        const todayIst = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
                        await db.collection('push_subscriptions').doc(uid).set({
                            streakCompletedDate: todayIst,
                            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                        }, { merge: true });
                    }
                }
            } catch (e) {}
        }
    }

    function openStreakModal() {
        const streakDisplay = document.getElementById('nav-streak-display');
        const modalCount = document.getElementById('modalStreakCount');
        if (streakDisplay && modalCount) modalCount.innerText = streakDisplay.innerText;
        const modal = document.getElementById('streakModal');
        if (modal) modal.style.display = 'flex';
        renderStreakModalDetailsUI();
        const uid = (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) ? currentUser.uid : null;
        if (!streakData.hasSyncedOnce || streakData.lastCheckedUid !== uid) verifyAndSyncAccurateDailyStreak();
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
    }

    function closeStreakModal() {
        const modal = document.getElementById('streakModal');
        if (modal) modal.style.display = 'none';
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
    }

    // ----------------------------------------------------------------------
    // 2. RATINGS, FEEDBACK & HARDENED MISTAKE REPORTS
    // ----------------------------------------------------------------------
    let currentRatingVal = 0;
    let savedUserRatingVal = 0;
    let savedUserFeedbackVal = '';
    let activeReport = { questionId: '', questionText: '', path: '' };
    let lastReportSubmitMs = 0;

    function updateStarUI(rating) {
        currentRatingVal = rating;
        for (let i = 1; i <= 5; i++) {
            const btn = document.getElementById('star-' + i);
            if (btn) {
                btn.classList.toggle('active', i <= rating);
                btn.style.color = i <= rating ? '#fdb813' : 'var(--star-inactive, #3b4961)';
            }
        }
    }

    function syncUserRatingUI(rating, feedbackText = '') {
        const r = Number(rating);
        if (!r || r < 1 || r > 5) return;
        savedUserRatingVal = r;
        savedUserFeedbackVal = feedbackText || '';
        localStorage.setItem('mcqs_user_rating', String(r));
        if (feedbackText) localStorage.setItem('mcqs_user_feedback', feedbackText);
        updateStarUI(r);
        const rateBtn = document.querySelector('.nav-rating-badge .nav-rate-pill, .nav-rating-badge button');
        if (rateBtn) rateBtn.innerText = `Rated ${r}★`;
    }

    async function loadGlobalRating(forceRefresh = false) {
        const localR = Number(localStorage.getItem('mcqs_user_rating') || 0);
        const localFb = localStorage.getItem('mcqs_user_feedback') || '';
        if (localR >= 1 && localR <= 5) syncUserRatingUI(localR, localFb);

        const CACHE_KEY = 'mcqs_global_rating_cache_v2';
        const applyRating = (avgStr) => {
            const el = document.getElementById('global-rating-display');
            if (el && avgStr) el.innerText = avgStr;
        };

        if (!forceRefresh) {
            try {
                const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
                if (cached && cached.savedAt && (Date.now() - cached.savedAt) < 900000 && cached.avgStr) {
                    applyRating(cached.avgStr);
                    return;
                }
            } catch (e) {}
        }

        try {
            let avgStr = '';
            const statsDoc = await db.collection('settings').doc('global_stats').get();
            if (statsDoc.exists && statsDoc.data()) {
                const d = statsDoc.data();
                const count = Number(d.ratingCount) || 0;
                const sum = Number(d.ratingSum) || 0;
                if (count > 0) avgStr = (sum / count).toFixed(1);
            }
            if (avgStr) {
                applyRating(avgStr);
                try { localStorage.setItem(CACHE_KEY, JSON.stringify({ avgStr, savedAt: Date.now() })); } catch (e) {}
            }
        } catch (e) {}
    }

    function openFeedbackModal() {
        const fbInput = document.getElementById('platformFeedbackText');
        if (savedUserRatingVal > 0) {
            updateStarUI(savedUserRatingVal);
            if (fbInput && !fbInput.value && savedUserFeedbackVal) fbInput.value = savedUserFeedbackVal;
            const submitBtn = document.getElementById('submitFeedbackBtn');
            if (submitBtn) submitBtn.innerText = 'Update Rating & Feedback';
        }
        const charEl = document.getElementById('feedbackCharCount');
        if (charEl && fbInput) charEl.textContent = `${fbInput.value.length} / 950`;
        const modal = document.getElementById('feedbackModal');
        if (modal) modal.style.display = 'flex';
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
    }

    function closeFeedbackModal() {
        const modal = document.getElementById('feedbackModal');
        if (modal) modal.style.display = 'none';
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
    }

    async function submitPlatformFeedback() {
        const text = (document.getElementById('platformFeedbackText')?.value || '').trim().slice(0, 950);
        if (currentRatingVal === 0) { showNotification('⚠️ Please select a star rating (1 to 5)'); return; }
        if (!text) { showNotification('⚠️ Please enter a short feedback message'); return; }

        const btn = document.getElementById('submitFeedbackBtn');
        if (btn) { btn.innerText = 'Saving...'; btn.disabled = true; }
        try {
            const activeUser = (typeof auth !== 'undefined' && auth.currentUser) || window.currentUser || null;
            const uid = activeUser ? activeUser.uid : ('guest_' + Date.now());
            const prevRating = Number(savedUserRatingVal || localStorage.getItem('mcqs_user_rating') || 0);

            await db.collection('platform_feedback').doc(uid).set({
                rating: currentRatingVal,
                feedback: text,
                text,
                studentId: uid,
                userId: uid,
                studentName: activeUser ? String(activeUser.displayName || activeUser.email || 'Student').slice(0, 110) : 'Guest Student',
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });

            if (activeUser && activeUser.uid) {
                await db.collection('users').doc(activeUser.uid).set({
                    rating: currentRatingVal,
                    feedback: text,
                    feedbackUpdatedAt: firebase.firestore.FieldValue.serverTimestamp()
                }, { merge: true });
            }

            try {
                const hasPrev = prevRating >= 1 && prevRating <= 5;
                await db.collection('settings').doc('global_stats').update({
                    ratingSum: firebase.firestore.FieldValue.increment(hasPrev ? (currentRatingVal - prevRating) : currentRatingVal),
                    ratingCount: firebase.firestore.FieldValue.increment(hasPrev ? 0 : 1),
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                });
                localStorage.removeItem('mcqs_global_rating_cache_v2');
            } catch (e) {}

            syncUserRatingUI(currentRatingVal, text);
            await loadGlobalRating(true);
            showNotification('✅ Thank you! Your rating & feedback have been saved.');
            closeFeedbackModal();
        } catch (e) {
            showNotification('❌ Failed to submit feedback: ' + e.message);
        }
        if (btn) { btn.innerText = savedUserRatingVal > 0 ? 'Update Rating & Feedback' : 'Submit'; btn.disabled = false; }
    }

    function openReportModal(questionId, questionText = '', path = '') {
        if ((!questionText || !path) && typeof currentQuestions !== 'undefined' && Array.isArray(currentQuestions)) {
            const found = currentQuestions.find((q) => q.id === questionId);
            if (found) { questionText = found.question || ''; path = found.path || ''; }
        }
        activeReport = { questionId, questionText, path };
        const descEl = document.getElementById('reportDescription');
        if (descEl) descEl.value = '';
        const modal = document.getElementById('reportModal');
        if (modal) modal.style.display = 'flex';
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
    }

    function closeReportModal() {
        const modal = document.getElementById('reportModal');
        if (modal) modal.style.display = 'none';
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
    }

    async function submitReport() {
        if (!activeReport.questionId) { closeReportModal(); return; }
        if (Date.now() - lastReportSubmitMs < 12000) {
            showNotification('⏳ Please wait a few seconds before submitting another report.');
            return;
        }
        const reason = String(document.getElementById('reportReason')?.value || 'Other').trim().slice(0, 120);
        const description = String(document.getElementById('reportDescription')?.value || '').trim().slice(0, 750);
        const activeAuthUser = (typeof auth !== 'undefined' && auth.currentUser) || window.currentUser || null;

        try {
            await db.collection('reported_mistakes').add({
                questionId: String(activeReport.questionId).slice(0, 128),
                questionText: String(activeReport.questionText || '').slice(0, 2200),
                path: String(activeReport.path || '').slice(0, 250),
                reason: reason || 'Other',
                description,
                studentId: activeAuthUser ? activeAuthUser.uid : 'anonymous',
                studentName: activeAuthUser ? String(activeAuthUser.displayName || activeAuthUser.email || 'Student').slice(0, 110) : 'Guest Student',
                status: 'pending',
                seenByStudent: true,
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
            lastReportSubmitMs = Date.now();
            showNotification('🚨 Report submitted! Admin will review this question.');
            closeReportModal();
        } catch (e) {
            showNotification('❌ Failed to submit report: ' + e.message);
        }
    }

    async function openUserReportsModal() {
        const modal = document.getElementById('userReportsModal');
        const listEl = document.getElementById('user-reports-list');
        if (!modal || !listEl) return;
        modal.style.display = 'flex';
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();

        const activeUser = window.currentUser || (typeof currentUser !== 'undefined' ? currentUser : null);
        if (!activeUser) {
            listEl.innerHTML = `<p style="color:var(--text-muted); text-align:center; padding:20px;">Please sign in to track your submitted reports.</p>`;
            return;
        }

        listEl.innerHTML = `<p style="color:var(--primary-yellow); text-align:center; padding:20px;">Loading your reports...</p>`;
        try {
            const snap = await db.collection('reported_mistakes').where('studentId', '==', activeUser.uid).get();
            if (snap.empty) {
                listEl.innerHTML = `<p style="color:var(--text-muted); text-align:center; padding:20px;">You haven't reported any questions yet.</p>`;
                return;
            }
            const items = [];
            const unseenBatch = db.batch();
            let hasUnseen = false;
            snap.forEach((doc) => {
                const d = doc.data();
                items.push({ id: doc.id, ...d });
                if (d.seenByStudent === false) { unseenBatch.update(doc.ref, { seenByStudent: true }); hasUnseen = true; }
            });
            items.sort((a, b) => (b.timestamp?.toMillis() || 0) - (a.timestamp?.toMillis() || 0));

            listEl.innerHTML = items.map((r) => {
                const badge = r.status === 'resolved'
                    ? `<span style="background:var(--status-success-bg); color:var(--status-success); padding:3px 8px; border-radius:6px; font-size:11px; font-weight:bold;">✅ Resolved by Admin</span>`
                    : `<span style="background:var(--status-warning-bg); color:var(--status-warning); padding:3px 8px; border-radius:6px; font-size:11px; font-weight:bold;">⏳ Under Review</span>`;
                return `<div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:10px; padding:14px; margin-bottom:10px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                        <span style="font-size:11px; color:var(--text-secondary);">${window.escapeHtml(r.path || 'General')}</span>
                        ${badge}
                    </div>
                    <div style="font-size:13px; color:var(--text-primary); font-weight:600; margin-bottom:6px;">${window.sanitizeHtml(r.questionText || 'Reported Question')}</div>
                    <div style="font-size:12px; color:var(--status-danger);">Issue: ${window.escapeHtml(r.reason)} ${r.description ? `— ${window.escapeHtml(r.description)}` : ''}</div>
                </div>`;
            }).join('');

            if (hasUnseen) {
                await unseenBatch.commit();
                const pd = document.getElementById('profileNotifDot');
                const rd = document.getElementById('reportMenuDot');
                if (pd) pd.style.display = 'none';
                if (rd) rd.style.display = 'none';
            }
        } catch (e) {
            listEl.innerHTML = `<p style="color:var(--wrong-red); text-align:center;">Error loading reports: ${window.escapeHtml(e.message)}</p>`;
        }
    }

    function closeUserReportsModal() {
        const modal = document.getElementById('userReportsModal');
        if (modal) modal.style.display = 'none';
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
    }

    // ----------------------------------------------------------------------
    // 3. BOOKMARKS, PDF LIBRARY & DOUBT DIARY (SINGLE MODERNIZED SOURCE)
    // ----------------------------------------------------------------------
    async function loadUserBookmarks() {
        const activeUser = window.currentUser || (typeof currentUser !== 'undefined' ? currentUser : null);
        if (!activeUser) return;
        try {
            const doc = await db.collection('users').doc(activeUser.uid).collection('data').doc('bookmarks').get();
            if (doc.exists && doc.data()) {
                const d = doc.data();
                if (Array.isArray(d.list)) window.userBookmarks = d.list;
                if (window.McqsBookmarkFolders) window.McqsBookmarkFolders.hydrateFromDoc(d);
            }
        } catch (e) {}
    }

    async function bookmarkQuestion(qId) {
        const activeUser = window.currentUser || (typeof currentUser !== 'undefined' ? currentUser : null);
        if (!activeUser) { if (typeof showAuthModal === 'function') showAuthModal(); return; }
        if (window.McqsBookmarkFolders && typeof window.McqsBookmarkFolders.openFolderPicker === 'function') {
            window.McqsBookmarkFolders.openFolderPicker(qId);
        }
    }

    async function removeBookmark(qId) {
        const activeUser = window.currentUser || (typeof currentUser !== 'undefined' ? currentUser : null);
        if (!activeUser) return;
        if (window.McqsBookmarkFolders) window.McqsBookmarkFolders.removeQuestionCompletely(qId);
        else window.userBookmarks = (window.userBookmarks || []).filter((id) => id !== qId);
        const card = document.getElementById('bmCard_' + qId);
        if (card) card.remove();
        if (typeof showNotification === 'function') showNotification('🗑 Bookmark removed');
    }

    async function renderPdfResources(checkPath, niceTitle) {
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const cleanTitle = typeof getTopicDisplayName === 'function' ? getTopicDisplayName(currentPath, niceTitle) : formatCleanTopicTitle(niceTitle);
        let crumbsHtml = `<span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span>`;
        (currentPath || []).forEach((seg, idx) => {
            const cleanSeg = typeof getTopicDisplayName === 'function' ? getTopicDisplayName(currentPath.slice(0, idx + 1), seg) : formatCleanTopicTitle(seg);
            const isLast = idx === currentPath.length - 1;
            const jsonTrail = window.escapeHtml(JSON.stringify(currentPath.slice(0, idx + 1)));
            crumbsHtml += `<span style="color:var(--text-muted-soft); font-size:12px;">›</span><span class="mcqs-crumb-pill ${isLast ? 'active' : ''}" data-mcqs-action="jump-path" data-path-json="${jsonTrail}">${window.escapeHtml(cleanSeg)}</span>`;
        });

        mc.innerHTML = window.McqsSkeleton
            ? window.McqsSkeleton.list(cleanTitle + ' Resources', 3)
            : `<div class="mv-shell page-transition"><div class="mcqs-inner-command-header"><div class="mcqs-crumb-bar">${crumbsHtml}</div><h1 style="margin:0;">📚 ${window.escapeHtml(cleanTitle)} Library</h1></div></div>`;

        try {
            const snap = await db.collection('content').where('path', '==', checkPath).get();
            const items = [];
            snap.forEach((doc) => {
                const d = doc.data();
                if (d.type === 'material' || d.type === 'pdf' || d.fileUrl) items.push({ id: doc.id, ...d });
            });
            if (items.length === 0) {
                mc.innerHTML = `<div class="mv-shell page-transition">
                    <div class="mcqs-inner-command-header" style="margin-bottom:0;"><div class="mcqs-crumb-bar">${crumbsHtml}</div><h1 style="margin:0; font-size:clamp(20px, 2.5vw, 26px); font-weight:900;">📚 ${window.escapeHtml(cleanTitle)}</h1></div>
                    <div class="mv-panel" style="text-align:center; padding:38px 20px;"><div style="font-size:40px; margin-bottom:8px;">📄</div><h3 style="margin:0 0 6px 0;">No PDFs Uploaded Yet</h3><p style="color:var(--text-secondary); font-size:13px; margin:0 0 18px 0;">Study materials added to this folder will appear here automatically.</p><button class="mcqs-btn-glass" onclick="goBack()">❮ Go Back</button></div>
                </div>`;
                return;
            }
            items.sort((a, b) => (a.title || '').localeCompare(b.title || '', undefined, { numeric: true, sensitivity: 'base' }));

            const usedColors = new Set();
            const cardsHtml = items.map((item, idx) => {
                const rawUrl = String(item.fileUrl || '').trim();
                if (typeof window.isSafeHttpUrl === 'function' && !window.isSafeHttpUrl(rawUrl)) return '';
                const th = getAutoTopicTheme(item.title || cleanTitle, '📄', idx, usedColors, '📄', null, checkPath);
                const rawTitle = item.title || cleanTitle || 'Study Material';
                const safeTitleEsc = window.escapeHtml(rawTitle);
                const safeUrlEsc = window.escapeHtml(rawUrl);
                const encUrl = encodeURIComponent(rawUrl);
                const encTitle = encodeURIComponent(rawTitle);
                const metaSum = window.McqsPdfStudyReader && typeof window.McqsPdfStudyReader.getSavedPdfSummary === 'function'
                    ? window.McqsPdfStudyReader.getSavedPdfSummary(rawUrl)
                    : null;
                const studyBadge = metaSum && (metaSum.strokeCount > 0 || metaSum.bookmarkCount > 0 || metaSum.lastPage > 1)
                    ? ` • <span style="color:var(--accent-primary); font-weight:800;">${metaSum.strokeCount > 0 ? '🖍️ Annotated' : ''}${metaSum.lastPage > 1 ? ` Pg ${metaSum.lastPage}` : ''}</span>`
                    : '';
                return `<div class="mv-panel" style="padding:15px 16px; border-left:3.5px solid ${th.c}; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                    <div style="display:flex; align-items:center; gap:12px; min-width:200px; flex:1;">
                        <div style="width:42px; height:42px; border-radius:10px; background:var(--bg-elevated); border:1px solid var(--border-subtle); color:${th.c}; display:flex; align-items:center; justify-content:center; font-size:20px; flex-shrink:0;">📄</div>
                        <div style="min-width:0;"><div style="font-weight:800; font-size:15px; line-height:1.3;">${safeTitleEsc}</div><div style="font-size:11.5px; color:var(--text-secondary); margin-top:3px;">${window.escapeHtml(cleanTitle)} • Highlighter &amp; Notes Ready${studyBadge}</div></div>
                    </div>
                    <div class="mcqs-pdf-card-actions">
                        <button type="button" class="mcqs-btn-gold" data-mcqs-action="open-pdf" data-url="${safeUrlEsc}" data-title="${safeTitleEsc}" style="padding:9px 15px; font-size:12.5px;">📖 Read PDF</button>
                        <button type="button" class="mcqs-btn-glass" onclick="window.downloadMcqsPdfDirectly(decodeURIComponent('${encUrl}'), decodeURIComponent('${encTitle}'), this)" style="padding:9px 14px; font-size:12.5px;">⬇️ Download</button>
                    </div>
                </div>`;
            }).join('');

            mc.innerHTML = `<div class="mv-shell page-transition">
                <div class="mcqs-inner-command-header" style="margin-bottom:0;">
                    <div class="mcqs-crumb-bar">${crumbsHtml}</div>
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                        <div><h1 style="margin:0; font-size:clamp(20px, 2.5vw, 26px); font-weight:900;">📚 ${window.escapeHtml(cleanTitle)} Resources</h1><div style="font-size:12.5px; color:var(--text-secondary); margin-top:3px;"><b style="color:var(--status-warning);">${items.length} Document${items.length === 1 ? '' : 's'}</b> ready to read or download.</div></div>
                        <button class="mv-action-pill" onclick="goBack()">❮ Back</button>
                    </div>
                </div>
                <div style="display:flex; flex-direction:column; gap:12px;">${cardsHtml}</div>
            </div>`;
        } catch (e) {
            mc.innerHTML = `<div class="mv-shell"><div class="mv-panel"><p style="color:var(--status-danger);">Error loading materials: ${window.escapeHtml(e.message)}</p></div></div>`;
        }
    }

    async function initiateBookmarkQuiz() {
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = 'Home / Profile / My Bookmarks';
        if (window.McqsBookmarkFolders && typeof window.McqsBookmarkFolders.renderBookmarksPage === 'function') {
            return window.McqsBookmarkFolders.renderBookmarksPage();
        }
        const activeUser = window.currentUser || (typeof currentUser !== 'undefined' ? currentUser : null);
        const savedBookmarks = window.userBookmarks || [];
        if (!activeUser) {
            mc.innerHTML = `<div class="mv-shell page-transition"><div class="mv-panel" style="text-align:center; padding:38px 20px;"><h3>Sign In Required</h3><p style="color:var(--text-secondary); margin:0 0 20px 0;">Sign in with Google to save and revise high-yield questions.</p><button class="mcqs-btn-gold" onclick="showAuthModal()">Sign In with Google</button></div></div>`;
            return;
        }
        if (savedBookmarks.length === 0) {
            mc.innerHTML = `<div class="mv-shell page-transition"><div class="mv-panel" style="text-align:center; padding:40px 20px;"><h3>No Bookmarks Yet</h3><p style="color:var(--text-secondary); margin:0 0 20px 0;">Tap Save on any question during practice to build your revision deck.</p><button class="mcqs-btn-gold" onclick="goHome()">Explore Workspaces</button></div></div>`;
            return;
        }
        mc.innerHTML = window.McqsSkeleton ? window.McqsSkeleton.list('Saved Bookmarks', Math.min(4, savedBookmarks.length)) : `<div class="mv-shell"><div class="mv-panel">Loading bookmarks...</div></div>`;
        try {
            if (window.McqsPerf && typeof window.McqsPerf.ensureKatex === 'function') await window.McqsPerf.ensureKatex();
            const allDocs = [];
            for (let i = 0; i < savedBookmarks.length; i += 10) {
                const snap = await db.collection('content').where(firebase.firestore.FieldPath.documentId(), 'in', savedBookmarks.slice(i, i + 10)).get();
                snap.forEach((doc) => allDocs.push({ id: doc.id, ...doc.data() }));
            }
            const cardsHtml = allDocs.map((q, idx) => {
                const trailArr = (q.path || '').split(' > ').filter(Boolean);
                const topicLbl = trailArr.length && typeof getTopicDisplayTrail === 'function' ? getTopicDisplayTrail(trailArr, ' › ') : 'Saved Question';
                return `<div class="review-item" id="bmCard_${q.id}">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:12px;">
                        <span style="background:var(--status-purple-bg); color:var(--status-purple); border:1px solid var(--status-purple-border); padding:3px 10px; border-radius:999px; font-size:11px; font-weight:800;">#${idx + 1} • ${window.escapeHtml(topicLbl)}</span>
                        <button onclick="removeBookmark('${q.id}')" style="background:var(--status-danger-bg); border:1px solid var(--status-danger-border); color:var(--status-danger); border-radius:8px; padding:4px 10px; cursor:pointer; font-size:11.5px; font-weight:800;">✕ Remove</button>
                    </div>
                    <div style="font-weight:600; font-size:15px; line-height:1.6; margin-bottom:14px;" id="bmQ_${q.id}">${window.sanitizeHtml(q.question)}</div>
                    <button onclick="toggleViewAnswer('bmSol_${q.id}')" class="mv-action-pill gold">👁 View Explanation</button>
                    <div id="bmSol_${q.id}" class="quiz-explanation"><strong style="color:var(--status-warning); display:block; margin-bottom:6px;">Explanation:</strong><span id="bmExp_${q.id}">${window.sanitizeHtml(q.explanation || 'No detailed explanation provided.')}</span></div>
                </div>`;
            }).join('');
            mc.innerHTML = `<div class="mv-shell page-transition"><div>${cardsHtml}</div></div>`;
            allDocs.forEach((q) => { safeRenderMath(document.getElementById('bmQ_' + q.id)); safeRenderMath(document.getElementById('bmExp_' + q.id)); });
        } catch (e) {
            mc.innerHTML = `<div class="mv-shell"><div class="mv-panel"><p style="color:var(--status-danger);">Error loading bookmarks: ${window.escapeHtml(e.message)}</p></div></div>`;
        }
    }

    async function renderDoubtDiary() {
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = 'Home / Profile / Doubt Diary';

        const head = (sub) => `
            <div class="mcqs-inner-command-header" style="margin-bottom:0;">
                <div class="mcqs-crumb-bar"><span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span><span style="color:var(--text-muted-soft);">›</span><span class="mcqs-crumb-pill active">📔 Doubt Diary</span></div>
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                    <div><h1 style="margin:0; font-size:clamp(20px, 2.5vw, 26px); font-weight:900;">Personal Doubt Diary</h1><div style="font-size:12.5px; color:var(--text-secondary); margin-top:3px;">${sub}</div></div>
                    <button type="button" class="mcqs-btn-gold" onclick="openAIModal()">✨ Ask New Doubt</button>
                </div>
            </div>`;

        const activeUser = window.currentUser || (typeof currentUser !== 'undefined' ? currentUser : null);
        if (!activeUser) {
            mc.innerHTML = `<div class="mv-shell page-transition">${head('Sign in to access your saved AI explanations.')}<div class="mv-panel" style="text-align:center; padding:38px 20px;"><h3>Sign In Required</h3><button class="mcqs-btn-gold" onclick="showAuthModal()">Sign In with Google</button></div></div>`;
            return;
        }

        mc.innerHTML = window.McqsSkeleton ? window.McqsSkeleton.list('Personal Doubt Diary', 3) : `<div class="mv-shell page-transition">${head('Loading...')}</div>`;
        try {
            if (window.McqsPerf) {
                await Promise.all([
                    typeof window.McqsPerf.ensureMarked === 'function' ? window.McqsPerf.ensureMarked() : Promise.resolve(),
                    typeof window.McqsPerf.ensureKatex === 'function' ? window.McqsPerf.ensureKatex() : Promise.resolve()
                ]);
            }
            const snap = await db.collection('ai_doubt_diary').where('userId', '==', activeUser.uid).limit(50).get();
            const items = [];
            snap.forEach((doc) => items.push({ id: doc.id, ...doc.data() }));
            items.sort((a, b) => (b.timestamp?.toMillis() || 0) - (a.timestamp?.toMillis() || 0));

            if (items.length === 0) {
                mc.innerHTML = `<div class="mv-shell page-transition">${head('0 doubts saved yet.')}<div class="mv-panel" style="text-align:center; padding:40px 20px;"><h3>Your Doubt Diary is Empty</h3><p style="color:var(--text-secondary); max-width:420px; margin:8px auto 20px auto;">Ask the AI Tutor any textbook question and tap Save to Doubt Diary to keep it here.</p><button class="mcqs-btn-gold" onclick="openAIModal()">✨ Open AI Tutor</button></div></div>`;
                return;
            }

            const cardsHtml = items.map((d, idx) => {
                const dateStr = d.timestamp ? new Date(d.timestamp.toMillis()).toLocaleDateString() : '';
                const sol = d.solution || {};
                const cleanFn = typeof window.cleanAiResponseText === 'function' ? window.cleanAiResponseText : (s) => String(s || '');
                const md = `**Core Concept:** ${cleanFn(sol.keyConcept || '')}\n\n**Step-by-Step:**\n${cleanFn(sol.stepByStep || '')}\n\n**Final Answer:** ${cleanFn(sol.finalAnswer || '')}`;
                const formattedSol = typeof formatTextWithMath === 'function' ? formatTextWithMath(md) : window.escapeHtml(md);
                return `<div class="review-item">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                        <span style="background:var(--status-warning-bg); color:var(--status-warning); border:1px solid var(--status-warning-border); padding:3px 10px; border-radius:999px; font-size:11px; font-weight:800;">#${idx + 1} • ${window.escapeHtml(d.subject || 'General')}</span>
                        <span style="font-size:11.5px; color:var(--text-secondary); font-weight:700;">${dateStr}</span>
                    </div>
                    <div style="font-weight:700; font-size:15px; line-height:1.55; margin-bottom:12px;">${window.escapeHtml(d.questionText || '')}</div>
                    <button onclick="toggleViewAnswer('diary_sol_${d.id}')" class="mv-action-pill gold">👁 View Step-by-Step Solution</button>
                    <div id="diary_sol_${d.id}" class="quiz-explanation katex-render-target">${formattedSol}</div>
                </div>`;
            }).join('');

            mc.innerHTML = `<div class="mv-shell page-transition">${head(`<b style="color:var(--status-warning);">${items.length} Saved Explanation${items.length === 1 ? '' : 's'}</b> synced to your account.`)}<div>${cardsHtml}</div></div>`;
            document.querySelectorAll('.katex-render-target').forEach(safeRenderMath);
        } catch (e) {
            mc.innerHTML = `<div class="mv-shell"><div class="mv-panel"><p style="color:var(--status-danger);">Error loading Doubt Diary: ${window.escapeHtml(e.message)}</p></div></div>`;
        }
    }

    function hookSelectOptionForStreak() {
        if (typeof window.selectOption === 'function' && !window.selectOption.__mcqsStreakHooked) {
            const origSelect = window.selectOption;
            const wrapped = function (...args) {
                const res = origSelect.apply(this, args);
                try {
                    if (typeof currentQuestions !== 'undefined' && typeof currentIndex === 'number' && currentQuestions[currentIndex]) {
                        const q = currentQuestions[currentIndex];
                        if (q && q.id && typeof userAnswers === 'object' && userAnswers && userAnswers[q.id]) {
                            recordDailyStreakProgress([q.id], false);
                        }
                    }
                } catch (e) {}
                return res;
            };
            wrapped.__mcqsStreakHooked = true;
            window.selectOption = wrapped;
        }
    }

    window.getVerifiedStreakData = () => streakData;
    window.verifyAndSyncAccurateDailyStreak = verifyAndSyncAccurateDailyStreak;
    window.recordDailyStreakProgress = recordDailyStreakProgress;
    window.openStreakModal = openStreakModal;
    window.closeStreakModal = closeStreakModal;

    window.syncUserRatingUI = syncUserRatingUI;
    window.loadGlobalRating = loadGlobalRating;
    window.openFeedbackModal = openFeedbackModal;
    window.closeFeedbackModal = closeFeedbackModal;
    window.updateStarUI = updateStarUI;
    window.submitPlatformFeedback = submitPlatformFeedback;

    window.openReportModal = openReportModal;
    window.closeReportModal = closeReportModal;
    window.submitReport = submitReport;
    window.openUserReportsModal = openUserReportsModal;
    window.closeUserReportsModal = closeUserReportsModal;

    window.loadUserBookmarks = loadUserBookmarks;
    window.bookmarkQuestion = bookmarkQuestion;
    window.removeBookmark = removeBookmark;
    window._initiateBookmarkQuiz = initiateBookmarkQuiz;
    window._renderPdfResources = renderPdfResources;
    window._renderDoubtDiary = renderDoubtDiary;

    window.McqsProfileHub = {
        __version: 'P1.2.0',
        getVerifiedStreakData: () => streakData,
        verifyAndSyncAccurateDailyStreak,
        recordDailyStreakProgress,
        renderPdfResources,
        initiateBookmarkQuiz,
        renderDoubtDiary
    };

    let _pdfReaderLoadPromise = null;
    function ensurePdfStudyReaderLoaded() {
        if (window.McqsPdfStudyReader && window.McqsPdfStudyReader.__version === '3.1.0') {
            return Promise.resolve(window.McqsPdfStudyReader);
        }
        if (_pdfReaderLoadPromise) return _pdfReaderLoadPromise;
        _pdfReaderLoadPromise = new Promise((resolve, reject) => {
            const mapped = window.__MCQS_ASSET_MAP__ && window.__MCQS_ASSET_MAP__['/js/30-pdf-study-reader.js'];
            const sc = document.createElement('script');
            sc.src = mapped || '/js/30-pdf-study-reader.js?v=170';
            sc.async = true;
            sc.onload = () => resolve(window.McqsPdfStudyReader);
            sc.onerror = () => { _pdfReaderLoadPromise = null; reject(new Error('Could not load PDF Study Reader')); };
            document.head.appendChild(sc);
        });
        return _pdfReaderLoadPromise;
    }

    function _safeDecodeUrlParam(raw) {
        let u = String(raw || '').trim();
        for (let i = 0; i < 3 && /^https?%3A/i.test(u); i++) {
            try { u = decodeURIComponent(u); } catch (e) { break; }
        }
        return u;
    }

    function _safeDecodeTitleParam(raw) {
        let t = String(raw || '').trim();
        if (/%[0-9A-Fa-f]{2}/.test(t)) {
            try { t = decodeURIComponent(t); } catch (e) {}
        }
        return t || 'Study Material PDF';
    }

    window.openInAppMaterialViewer = async function (url, title) {
        try {
            const reader = await ensurePdfStudyReaderLoaded();
            if (reader && typeof reader.openReader === 'function') {
                return reader.openReader(_safeDecodeUrlParam(url), _safeDecodeTitleParam(title));
            }
        } catch (e) {
            if (typeof showNotification === 'function') showNotification('⚠️ ' + e.message);
        }
    };

    window.downloadMcqsPdfDirectly = async function (url, title, btnEl) {
        try {
            const reader = await ensurePdfStudyReaderLoaded();
            if (reader && typeof reader.downloadMaterialDirect === 'function') {
                return reader.downloadMaterialDirect(_safeDecodeUrlParam(url), _safeDecodeTitleParam(title), btnEl);
            }
        } catch (e) {
            if (typeof showNotification === 'function') showNotification('⚠️ Download failed: ' + e.message);
        }
    };

    window.addEventListener('DOMContentLoaded', () => {
        window._renderDoubtDiary = renderDoubtDiary;
        hookSelectOptionForStreak();
    });
    window.addEventListener('load', () => {
        window._renderDoubtDiary = renderDoubtDiary;
        hookSelectOptionForStreak();
    });
})();