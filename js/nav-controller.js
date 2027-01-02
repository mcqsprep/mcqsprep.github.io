// ==========================================================================
// MCQsPrep NAVIGATION CONTROLLER MODULE (js/nav-controller.js)
// Milestone P1 (Part 2A): Navbar Search, Floating Center Pill Bar, Active
// Quiz Guard & Exit Modal, 1-Line Sliding Palette, Footer Deck, Modal/Dock
// Visibility & Ask AI Question-Only Live Suggestions
// ==========================================================================
(function initMcqsNavControllerModule() {
    if (window.McqsNavController && window.McqsNavController.__version === 'P1.2.0') return;

    // ----------------------------------------------------------------------
    // 1. FLOATING CENTER PILL BAR & HOME CHECK
    // ----------------------------------------------------------------------
    function isStrictHomepageView() {
        if (window.McqsRouter && typeof window.McqsRouter.isHome === 'function') {
            return window.McqsRouter.isHome();
        }
        const rawHash = decodeURIComponent(window.location.hash.replace(/^#\/?/, '')).trim();
        const isRootRoute = !rawHash || rawHash === 'home';
        const isRootPath = !Array.isArray(window.currentPath) || window.currentPath.length === 0;
        return isRootRoute && isRootPath;
    }

    function alignFloatingCenterPillBar() {
        const pillBar = document.getElementById('mcqsWebCenterNavPills');
        if (!pillBar) return;

        const streakBadge = document.querySelector('.nav-streak-badge');
        if (streakBadge && window.innerWidth > 860) {
            streakBadge.style.setProperty('display', 'inline-flex', 'important');
            streakBadge.style.setProperty('visibility', 'visible', 'important');
            streakBadge.style.setProperty('opacity', '1', 'important');
            streakBadge.style.setProperty('flex-shrink', '0', 'important');
        }

        const showOnHomeOnly =
            isStrictHomepageView() &&
            window.innerWidth > 860 &&
            !document.body.classList.contains('mcqs-quiz-screen-active') &&
            !document.body.classList.contains('mcqs-any-modal-open') &&
            !document.body.classList.contains('admin-mode');

        if (!showOnHomeOnly) {
            pillBar.style.setProperty('display', 'none', 'important');
            return;
        }

        pillBar.style.setProperty('display', 'inline-flex', 'important');
        const navbar = document.querySelector('.navbar');
        if (!navbar) return;

        const navRect = navbar.getBoundingClientRect();
        if (navRect.bottom <= 14) {
            pillBar.style.opacity = '1';
            pillBar.style.pointerEvents = 'auto';
            pillBar.style.left = '50%';
            pillBar.style.transform = 'translateX(-50%) scale(1)';
            return;
        }

        const vw = window.innerWidth;
        let leftEdge = 24;
        document.querySelectorAll('.navbar .nav-left, #pcLeftMenuBtn, .navbar .logo-container, .navbar .nav-rating-badge, .navbar .nav-streak-badge').forEach((el) => {
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.right < vw * 0.65) leftEdge = Math.max(leftEdge, r.right);
        });
        leftEdge += 18;

        let rightEdge = vw - 24;
        document.querySelectorAll('#searchWrapper, .navbar .nav-right, #mcqsNotifBellWrap, #loginNavBtn, #userBadge').forEach((el) => {
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.left > leftEdge) rightEdge = Math.min(rightEdge, r.left);
        });
        rightEdge -= 18;

        const isSearchOpen =
            document.body.classList.contains('mcqs-search-open') ||
            Boolean(document.getElementById('searchWrapper')?.classList.contains('active'));
        if (isSearchOpen) {
            pillBar.style.setProperty('display', 'none', 'important');
            pillBar.style.setProperty('opacity', '0', 'important');
            pillBar.style.setProperty('visibility', 'hidden', 'important');
            pillBar.style.setProperty('pointer-events', 'none', 'important');
            return;
        }

        const availableGap = rightEdge - leftEdge;
        const naturalWidth = Math.max(pillBar.scrollWidth || 0, pillBar.offsetWidth || 0, 540);
        const scaleFactor = naturalWidth > availableGap ? Math.max(0.68, (availableGap - 14) / naturalWidth) : 1;
        const scaledWidth = naturalWidth * scaleFactor;

        if (availableGap < 260 || scaledWidth > availableGap - 4) {
            pillBar.style.setProperty('opacity', '0', 'important');
            pillBar.style.setProperty('visibility', 'hidden', 'important');
            pillBar.style.setProperty('pointer-events', 'none', 'important');
            return;
        }

        pillBar.style.setProperty('opacity', '1', 'important');
        pillBar.style.setProperty('visibility', 'visible', 'important');
        pillBar.style.setProperty('pointer-events', 'auto', 'important');

        const scaledHalfW = scaledWidth / 2;
        const idealMid = Math.round(vw / 2);
        const minMid = Math.round(leftEdge + scaledHalfW);
        const maxMid = Math.round(rightEdge - scaledHalfW);
        const safeMid = minMid <= maxMid ? Math.max(minMid, Math.min(maxMid, idealMid)) : Math.round((leftEdge + rightEdge) / 2);

        pillBar.style.left = safeMid + 'px';
        pillBar.style.transform = `translateX(-50%) scale(${scaleFactor.toFixed(3)})`;
    }

    let _pillAlignRaf = null;
    function schedulePillBarAlign() {
        if (_pillAlignRaf) return;
        _pillAlignRaf = requestAnimationFrame(() => {
            _pillAlignRaf = null;
            alignFloatingCenterPillBar();
        });
    }

    function syncWebsiteNavbarPills() {
        let pillBar = document.getElementById('mcqsWebCenterNavPills');
        if (!pillBar) {
            pillBar = document.createElement('div');
            pillBar.id = 'mcqsWebCenterNavPills';
            pillBar.className = 'web-center-nav-pills';
            document.body.appendChild(pillBar);
        } else if (pillBar.parentElement !== document.body) {
            document.body.appendChild(pillBar);
        }

        const exams = typeof window.getLiveActiveExamCategories === 'function' ? window.getLiveActiveExamCategories() : [];
        const usedColors = new Set();
        const usedIcons = new Set();

        const dropdownItemsHtml = exams.map((exKey, idx) => {
            const clean = typeof formatCleanTopicTitle === 'function' ? formatCleanTopicTitle(exKey) : exKey;
            const tMeta = typeof customTopicTypes !== 'undefined' && customTopicTypes[exKey] ? customTopicTypes[exKey] : null;
            const cIcon = tMeta ? tMeta.icon : null;
            const th = typeof getAutoTopicTheme === 'function' ? getAutoTopicTheme(clean, cIcon, idx, usedColors, '📘', usedIcons, exKey) : { i: '📘' };
            const pathJson = window.escapeHtml ? window.escapeHtml(JSON.stringify([exKey])) : JSON.stringify([exKey]);
            return `
                <div class="web-course-drop-item" data-mcqs-action="jump-path" data-path-json="${pathJson}">
                    <span>${th.i === 'NONE' ? '📘' : th.i} ${window.escapeHtml ? window.escapeHtml(clean) : clean}</span>
                    <span style="font-size:11px; opacity:0.75;">Open &rarr;</span>
                </div>`;
        }).join('');

        pillBar.innerHTML = `
            <div class="web-courses-dropdown-wrap" id="webCoursesDropWrap">
                <button type="button" class="web-nav-pill-btn" onclick="document.getElementById('webCoursesDropWrap').classList.toggle('open')">
                    Courses &amp; Exams <span style="font-size:10px;">▾</span>
                </button>
                <div class="web-courses-dropdown-menu">
                    <div style="font-size:10.5px; font-weight:800; color:#94a3b8; text-transform:uppercase; padding:4px 10px 6px 10px; border-bottom:1px solid rgba(255,255,255,0.07); margin-bottom:4px;">Live Exam Categories</div>
                    ${dropdownItemsHtml}
                    <div class="web-course-drop-item" style="border-top:1px solid rgba(255,255,255,0.08); margin-top:4px; color:#fdb813;" onclick="forceCwStep1(event)">
                        <span>🎯 Custom Mock Builder</span>
                        <span style="font-size:11px;">20–250 MCQs</span>
                    </div>
                </div>
            </div>
            <button type="button" class="web-nav-pill-btn" style="color:#fdb813; font-weight:800;" onclick="window.openCbtArena('tests')">🖥️ NTA CBT</button>
            <div class="web-courses-dropdown-wrap" id="webStudyHubDropWrap">
                <button type="button" class="web-nav-pill-btn" onclick="document.getElementById('webStudyHubDropWrap').classList.toggle('open')">
                    🧭 Study Hub <span style="font-size:10px;">▾</span>
                </button>
                <div class="web-courses-dropdown-menu" style="min-width:230px;">
                    <div style="font-size:10.5px; font-weight:800; color:#94a3b8; text-transform:uppercase; padding:4px 10px 6px 10px; border-bottom:1px solid rgba(255,255,255,0.07); margin-bottom:4px;">Smart Study Tools</div>
                    <div class="web-course-drop-item" onclick="window.openLiveAits()"><span>🔴 All-India Live AITS</span><span style="font-size:11px; color:#ef4444;">LIVE</span></div>
                    <div class="web-course-drop-item" onclick="window.openChallengeHub()"><span>⚔️ 1v1 Friend Battles</span><span style="font-size:11px; color:#f97316;">1v1</span></div>
                    <div class="web-course-drop-item" onclick="window.openStudyPlanner()"><span>🍅 Study Planner &amp; Timer</span><span style="font-size:11px; color:#f97316;">Goals</span></div>
                    <div class="web-course-drop-item" onclick="window.openSyllabusTracker()"><span>🗺️ Syllabus Mastery</span><span style="font-size:11px; color:#10b981;">P-A/B/C</span></div>
                    <div class="web-course-drop-item" onclick="window.openFormulaHub()"><span>📐 Formula &amp; Cheat-Sheets</span><span style="font-size:11px; color:#38bdf8;">3m Skim</span></div>
                    <div class="web-course-drop-item" onclick="window.openRevisionHub('srs')"><span>🧠 SRS Revision Queue</span><span style="font-size:11px; opacity:0.75;">&rarr;</span></div>
                    <div class="web-course-drop-item" onclick="window.openRevisionHub('flashcards')"><span>🃏 3D Flashcards</span><span style="font-size:11px; opacity:0.75;">&rarr;</span></div>
                    <div class="web-course-drop-item" onclick="window.openMistakeNotebook()"><span>📓 Mistake Notebook</span><span style="font-size:11px; opacity:0.75;">&rarr;</span></div>
                    <div class="web-course-drop-item" style="border-top:1px solid rgba(255,255,255,0.08); margin-top:4px; color:#10b981;" onclick="window.openRankPredictor('neet')"><span>🎯 NEET / JEE Predictors</span><span style="font-size:11px;">Free</span></div>
                </div>
            </div>
            <button type="button" class="web-nav-pill-btn" onclick="window.location.hash='#/progress'">📊 Analytics</button>
            <button type="button" class="web-nav-pill-btn" onclick="showLeaderboardOptions()">🏆 Ranks</button>
            <button type="button" class="web-nav-pill-btn web-nav-pill-cta" onclick="scrollToWebsiteSection('mcqs-home-categories-anchor')">Start Practicing</button>
        `;

        if (window.McqsIcons && typeof window.McqsIcons.hydrateChrome === 'function') {
            window.McqsIcons.hydrateChrome(pillBar);
        }
        setTimeout(alignFloatingCenterPillBar, 15);
    }

    function scrollToWebsiteSection(anchorId) {
        const isHome = window.McqsRouter ? window.McqsRouter.isHome() : (!window.location.hash || window.location.hash === '#/home');
        if (!isHome) {
            if (window.McqsRouter) window.McqsRouter.navigate('/');
            else window.location.hash = '#/home';
            setTimeout(() => {
                const el = document.getElementById(anchorId);
                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 180);
            return;
        }
        const el = document.getElementById(anchorId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // ----------------------------------------------------------------------
    // 2. NAVBAR LIVE TOPIC SEARCH (DELEGATED & QUESTION-TO-AI GUARD)
    // ----------------------------------------------------------------------
    let _searchTimeout = null;
    let _holdSearchNotice = false;
    let _liveSearchDebounceTimer = null;
    const _liveSearchMemoCache = new Map();

    function openSearch() {
        document.body.classList.add('mcqs-search-open');
        const wrapper = document.getElementById('searchWrapper');
        if (wrapper) {
            wrapper.classList.add('active');
            const input = document.getElementById('searchInput');
            if (input) setTimeout(() => input.focus(), 20);
        }
        setTimeout(alignFloatingCenterPillBar, 20);
    }

    function closeSearch() {
        document.body.classList.remove('mcqs-search-open');
        const wrapper = document.getElementById('searchWrapper');
        const suggestions = document.getElementById('searchSuggestions');
        if (wrapper) wrapper.classList.remove('active');
        if (suggestions) suggestions.style.display = 'none';
        setTimeout(alignFloatingCenterPillBar, 20);
    }

    function delayCloseSearch() {
        clearTimeout(_searchTimeout);
        if (_holdSearchNotice) return;
        _searchTimeout = setTimeout(() => {
            const wrapper = document.getElementById('searchWrapper');
            if (wrapper && !wrapper.contains(document.activeElement)) closeSearch();
        }, 250);
    }

    function _findMatchingTopicsForNavbar(qLower) {
        const topicMatchesMap = new Map();
        const deletedSet = new Set((typeof topicOverrides !== 'undefined' && topicOverrides && topicOverrides.deletedPaths) || []);

        function scanTopics(obj, pathArr = []) {
            if (!obj || typeof obj !== 'object') return;
            for (const k in obj) {
                if (k === 'Daily Quiz Challenge') continue;
                const nextPath = [...pathArr, k];
                const fullStr = nextPath.join(' > ');
                if (deletedSet.has(fullStr)) continue;
                const dispName = (typeof getTopicDisplayName === 'function' ? getTopicDisplayName(nextPath, k) : k).toLowerCase();
                if (k.toLowerCase().includes(qLower) || dispName.includes(qLower)) {
                    topicMatchesMap.set(fullStr, nextPath);
                }
                if (obj[k] && typeof obj[k] === 'object' && !Array.isArray(obj[k])) {
                    scanTopics(obj[k], nextPath);
                }
            }
        }
        if (typeof appData !== 'undefined') scanTopics(appData);

        if (typeof customTopicTypes !== 'undefined') {
            Object.keys(customTopicTypes).forEach((fullStr) => {
                if (deletedSet.has(fullStr) || fullStr.startsWith('Daily Quiz Challenge')) return;
                const parts = fullStr.split(' > ').filter(Boolean);
                const leafRaw = parts[parts.length - 1] || '';
                const leafDisp = (typeof getTopicDisplayName === 'function' ? getTopicDisplayName(parts, leafRaw) : leafRaw).toLowerCase();
                if ((leafRaw.toLowerCase().includes(qLower) || leafDisp.includes(qLower)) && !topicMatchesMap.has(fullStr)) {
                    topicMatchesMap.set(fullStr, parts);
                }
            });
        }
        return Array.from(topicMatchesMap.values());
    }

    function _isLikelyQuestionQuery(rawQuery, topicMatchCount = 0) {
        const q = String(rawQuery || '').trim();
        if (!q) return false;
        const words = q.split(/\s+/).filter(Boolean);
        const endsWithQMark = /\?\s*$/.test(q);
        const startsWithQuestionWord = /^(?:what|why|how|which|when|where|who|whom|whose|can|could|does|do|did|is|are|was|were|will|would|should|define|explain|describe|state|calculate|find|derive|prove|solve|compare|distinguish|differentiate|name|list|give|write|identify|select|choose|observe|according\s+to|in\s+which|if\s+a|a\s+body|an\s+object|assertion|statement)\b/i.test(q);
        const hasMcqOptions = /\([A-D]\)|\b[A-D]\)\s+/i.test(q);
        if (endsWithQMark && words.length >= 2) return true;
        if (hasMcqOptions) return true;
        if (startsWithQuestionWord && words.length >= 3) return true;
        if (topicMatchCount === 0 && (words.length >= 4 || q.length >= 26)) return true;
        return false;
    }

    function redirectSearchQueryToAskAI(encodedQuery) {
        const query = decodeURIComponent(encodedQuery || '').trim();
        _holdSearchNotice = false;
        const searchInp = document.getElementById('searchInput');
        if (searchInp) searchInp.value = '';
        closeSearch();

        const isMobWeb = window.McqsViewDispatcher && window.McqsViewDispatcher.getMode() === 'mobile-web';
        if (isMobWeb) {
            if (typeof window.handleMobileWebUniversalInstall === 'function') {
                window.handleMobileWebUniversalInstall();
            } else if (typeof showNotification === 'function') {
                showNotification('📲 Install the free MCQsPrep App to use Ask AI Tutor!');
            }
            return;
        }

        if (typeof window.openAIModal === 'function') {
            window.openAIModal();
            setTimeout(async () => {
                const aiInput = document.getElementById('aiTextInput');
                if (aiInput && query) {
                    aiInput.value = query;
                    if (typeof autoExpandTextarea === 'function') autoExpandTextarea(aiInput);
                    aiInput.focus();
                    if (typeof window.handleAIFuzzySuggestions === 'function') {
                        await window.handleAIFuzzySuggestions();
                    }
                }
            }, 120);
        }
    }

    function _showQuestionInAskAINotice(suggestionsEl, rawQuery) {
        const isMobWeb = window.McqsViewDispatcher && window.McqsViewDispatcher.getMode() === 'mobile-web';
        const safeQ = window.escapeHtml ? window.escapeHtml(rawQuery.length > 90 ? rawQuery.slice(0, 90) + '...' : rawQuery) : rawQuery;
        const encodedQ = encodeURIComponent(rawQuery);

        const cardBg = isMobWeb ? '#eff6ff' : 'rgba(253, 184, 19, 0.08)';
        const cardBorder = isMobWeb ? '#bfdbfe' : 'rgba(253, 184, 19, 0.45)';
        const titleColor = isMobWeb ? '#1d4ed8' : '#fdb813';
        const textColor = isMobWeb ? '#334155' : '#cbd5e1';
        const btnBg = isMobWeb ? 'linear-gradient(135deg, #2563eb, #1d4ed8)' : 'linear-gradient(135deg, #fdb813, #f59e0b)';
        const btnColor = isMobWeb ? '#ffffff' : '#000000';
        const btnLabel = isMobWeb ? '📲 Install App to Use Ask AI Tutor →' : '✨ Search Question in Ask AI Tutor →';

        _holdSearchNotice = true;
        clearTimeout(_searchTimeout);

        suggestionsEl.innerHTML = `
            <div style="padding:14px; background:${cardBg}; border-bottom:1px solid ${cardBorder};">
                <div style="font-size:12.5px; font-weight:900; color:${titleColor}; margin-bottom:5px;">✨ Looking for a Question? Use Ask AI Tutor!</div>
                <div style="font-size:12px; color:${textColor}; line-height:1.45; margin-bottom:10px;">
                    This search bar is for finding <b>exams, subjects &amp; chapters</b> only. Search <i>"${safeQ}"</i> inside <b>Ask AI Tutor</b> for live question suggestions &amp; step-by-step answers.
                </div>
                <button type="button"
                    onmousedown="event.preventDefault(); redirectSearchQueryToAskAI('${encodedQ}')"
                    onclick="redirectSearchQueryToAskAI('${encodedQ}')"
                    style="width:100%; background:${btnBg}; color:${btnColor}; border:none; border-radius:9px; padding:10px 12px; font-size:12.5px; font-weight:900; cursor:pointer; font-family:inherit;">
                    ${btnLabel}
                </button>
            </div>`;
        suggestionsEl.style.display = 'block';
        if (typeof showNotification === 'function') {
            showNotification('✨ Topic search only — please search questions in Ask AI Tutor!');
        }
    }

    function handleLiveSearchKeydown(event) {
        if (!event || (event.key !== 'Enter' && event.keyCode !== 13)) return;
        event.preventDefault();
        const inputEl = document.getElementById('searchInput');
        const suggestions = document.getElementById('searchSuggestions');
        if (!inputEl || !suggestions) return;

        const rawQuery = inputEl.value.trim();
        if (!rawQuery) return;
        clearTimeout(_liveSearchDebounceTimer);
        const topicMatches = _findMatchingTopicsForNavbar(rawQuery.toLowerCase());

        if (_isLikelyQuestionQuery(rawQuery, topicMatches.length)) {
            _showQuestionInAskAINotice(suggestions, rawQuery);
            return;
        }
        if (topicMatches.length > 0) {
            _holdSearchNotice = false;
            if (typeof jumpToSection === 'function') jumpToSection(topicMatches[0]);
            closeSearch();
            return;
        }
        _showQuestionInAskAINotice(suggestions, rawQuery);
    }

    function handleLiveSearch() {
        const inputEl = document.getElementById('searchInput');
        const suggestions = document.getElementById('searchSuggestions');
        if (!inputEl || !suggestions) return;

        _holdSearchNotice = false;
        const rawQuery = inputEl.value.trim();
        if (rawQuery.length < 2) {
            clearTimeout(_liveSearchDebounceTimer);
            suggestions.style.display = 'none';
            return;
        }

        clearTimeout(_liveSearchDebounceTimer);
        _liveSearchDebounceTimer = setTimeout(() => {
            const qLower = rawQuery.toLowerCase();
            if (_liveSearchMemoCache.has(qLower)) {
                suggestions.innerHTML = _liveSearchMemoCache.get(qLower);
                suggestions.style.display = 'block';
                return;
            }

            const topicMatches = _findMatchingTopicsForNavbar(qLower);
            let html = '';
            topicMatches.slice(0, 8).forEach((pathArr) => {
                const fullStr = pathArr.join(' > ');
                const leaf = typeof getTopicDisplayName === 'function' ? getTopicDisplayName(pathArr) : pathArr[pathArr.length - 1];
                const customIcon = typeof getTopicDisplayIcon === 'function' ? getTopicDisplayIcon(pathArr) : null;
                const smartIcon = customIcon && customIcon !== 'NONE' ? customIcon : (typeof getAutomaticIconForName === 'function' ? getAutomaticIconForName(leaf, null, fullStr) : '📘');
                const safeLeaf = window.escapeHtml ? window.escapeHtml(leaf) : leaf;
                const trailStr = typeof getTopicDisplayTrail === 'function' ? getTopicDisplayTrail(pathArr, ' > ') : pathArr.join(' > ');
                const safeTrail = window.escapeHtml ? window.escapeHtml(trailStr) : trailStr;
                const safeJson = window.escapeHtml ? window.escapeHtml(JSON.stringify(pathArr)) : JSON.stringify(pathArr);
                html += `<div class="search-result-item" data-mcqs-action="search-nav" data-mcqs-trigger="mousedown" data-path-json="${safeJson}">
                    <div style="font-size:13px; color:var(--primary-yellow); font-weight:700; margin-bottom:2px;">${smartIcon} ${safeLeaf}</div>
                    <div style="font-size:11px; color:var(--text-muted);">${safeTrail}</div>
                </div>`;
            });

            if (!html) {
                html = `<div style="padding:14px 16px; color:var(--text-muted); font-size:12.5px; line-height:1.45;">
                    No matching topics or chapters found.<br>
                    <span style="font-size:11.5px; opacity:0.85;">Searching a question? Press <b>Enter</b> to open in <b>✨ Ask AI Tutor</b>.</span>
                </div>`;
            }

            _liveSearchMemoCache.set(qLower, html);
            suggestions.innerHTML = html;
            suggestions.style.display = 'block';
        }, 220);
    }

    // ----------------------------------------------------------------------
    // 3. ACTIVE QUIZ EXIT GUARD, SLIDING PALETTE, FOOTER DECK & DOCK CONTROLLER
    // ----------------------------------------------------------------------
    window.__mcqsQuizGuardArmed = false;
    window.__mcqsAllowQuizExit = false;
    window.__mcqsQuizActiveUrl = '/quiz';
    window.__mcqsQuizPaletteExpanded = false;
    window.__mcqsLastPaletteScrollLeft = 0;
    window.__mcqsLastPaletteQuizKey = '';

    function isQuizPracticeActive() {
        if (window.McqsCbtSimulator && typeof window.McqsCbtSimulator.isExamRunning === 'function' && window.McqsCbtSimulator.isExamRunning()) {
            return true;
        }
        const dyn = document.getElementById('dynamic-content');
        if (!dyn) return false;
        return Boolean(dyn.querySelector('.quiz-option, .option-btn, .question-palette'));
    }

    function armQuizExitBackGuard() {
        if (!isQuizPracticeActive()) return;
        window.__mcqsAllowQuizExit = false;
        if (!window.__mcqsQuizGuardArmed) {
            window.__mcqsQuizGuardArmed = true;
            window.__mcqsQuizActiveUrl = window.location.pathname || '/quiz';
            try { history.pushState({ mcqsQuizGuard: true }, '', window.__mcqsQuizActiveUrl); } catch (e) {}
        }
    }

    function disarmQuizExitBackGuard() {
        window.__mcqsQuizGuardArmed = false;
        const modal = document.getElementById('mcqsExitQuizConfirmModal');
        if (modal) modal.style.display = 'none';
    }

    function closeQuizExitConfirmModal() {
        const modal = document.getElementById('mcqsExitQuizConfirmModal');
        if (modal) modal.style.display = 'none';
    }

    function openQuizExitConfirmModal() {
        let modal = document.getElementById('mcqsExitQuizConfirmModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'mcqsExitQuizConfirmModal';
            modal.className = 'mcqs-exit-confirm-overlay';
            modal.innerHTML = `
                <div class="mcqs-exit-confirm-card" onclick="event.stopPropagation()">
                    <div class="mcqs-exit-confirm-icon">⚠️</div>
                    <h3 class="mcqs-exit-confirm-title">Exit Practice Session?</h3>
                    <p class="mcqs-exit-confirm-desc">Are you sure you want to exit this practice session? Any unsubmitted answers in this active test will be lost.</p>
                    <div class="mcqs-exit-confirm-actions">
                        <button type="button" class="mcqs-exit-btn-cancel" onclick="closeQuizExitConfirmModal()">Stay in Practice</button>
                        <button type="button" class="mcqs-exit-btn-confirm" onclick="confirmExitActiveQuizPractice()">Yes, Exit</button>
                    </div>
                </div>`;
            modal.addEventListener('click', closeQuizExitConfirmModal);
            document.body.appendChild(modal);
        }
        const isCbt = Boolean(window.McqsCbtSimulator && typeof window.McqsCbtSimulator.isExamRunning === 'function' && window.McqsCbtSimulator.isExamRunning());
        const titleEl = modal.querySelector('.mcqs-exit-confirm-title');
        const descEl = modal.querySelector('.mcqs-exit-confirm-desc');
        const cancelEl = modal.querySelector('.mcqs-exit-btn-cancel');
        const confirmEl = modal.querySelector('.mcqs-exit-btn-confirm');
        if (titleEl) titleEl.textContent = isCbt ? 'Pause & Exit CBT Exam?' : 'Exit Practice Session?';
        if (descEl) descEl.textContent = isCbt
            ? 'Your remaining countdown timer and all marked responses are auto-saved so you can resume anytime from the CBT Arena.'
            : 'Are you sure you want to exit this practice session? Any unsubmitted answers in this active test will be lost.';
        if (cancelEl) cancelEl.textContent = isCbt ? 'Continue Exam' : 'Stay in Practice';
        if (confirmEl) confirmEl.textContent = isCbt ? 'Pause & Exit' : 'Yes, Exit';
        modal.style.display = 'flex';
    }

    function requestExitActiveQuiz() {
        if (isQuizPracticeActive()) openQuizExitConfirmModal();
        else confirmExitActiveQuizPractice();
    }

    function confirmExitActiveQuizPractice() {
        window.__mcqsAllowQuizExit = true;
        disarmQuizExitBackGuard();

        if (typeof currentTimer !== 'undefined' && currentTimer) clearInterval(currentTimer);
        if (window.McqsCbtSimulator && typeof window.McqsCbtSimulator.pauseAndPersistForExit === 'function') {
            window.McqsCbtSimulator.pauseAndPersistForExit();
        }
        if (typeof window.saveLiveQuizSessionProgress === 'function') {
            try { window.saveLiveQuizSessionProgress(); } catch (e) {}
        }

        document.body.classList.remove('mcqs-quiz-screen-active', 'mcqs-anti-cheat-active', 'hide-ai-btn', 'hide-bottom-bar');
        const dyn = document.getElementById('dynamic-content');
        if (dyn) dyn.innerHTML = '';

        const isCbtRoute = window.McqsRouter && window.McqsRouter.getRoute().type === 'cbt';
        const isCustomSession = typeof currentQuizPath === 'string' && currentQuizPath.includes('Custom Practice');
        if (isCbtRoute && window.McqsCbtSimulator && typeof window.McqsCbtSimulator.mountRoute === 'function') {
            window.McqsCbtSimulator.mountRoute();
        } else if (!isCustomSession && Array.isArray(currentPath) && currentPath.length > 0) {
            jumpToSection(currentPath.length > 1 ? currentPath.slice(0, -1) : currentPath);
        } else if (typeof goHome === 'function') {
            goHome();
        }

        setTimeout(() => {
            window.__mcqsAllowQuizExit = false;
            syncQuizScreenAndAntiCheatState();
            enforceNavigationBarsVisibility();
        }, 120);
    }

    function interceptQuizExit() {
        if (!isQuizPracticeActive() || window.__mcqsAllowQuizExit) return false;
        const activeUrl = window.__mcqsQuizActiveUrl || '/quiz';
        if (window.location.pathname !== activeUrl) {
            try { history.pushState({ mcqsQuizGuard: true }, '', activeUrl); } catch (e) {}
            openQuizExitConfirmModal();
            return true;
        }
        return false;
    }

    function ensureQuizTopBackBarInjected() {
        const dyn = document.getElementById('dynamic-content');
        if (!dyn) return false;
        const legacyBar = document.getElementById('mcqsGuaranteedQuizBackBar');
        if (legacyBar) legacyBar.remove();

        const hasActiveQuizOptions = isQuizPracticeActive();
        const hasWelcomeResumeCard = Boolean(dyn.querySelector('#btnResumeTopicPractice'));
        if (!hasActiveQuizOptions && !hasWelcomeResumeCard) {
            disarmQuizExitBackGuard();
            return false;
        }

        if (hasActiveQuizOptions) {
            armQuizExitBackGuard();
            if (!document.getElementById('mcqsPcQuizBackWrap')) {
                dyn.insertAdjacentHTML('afterbegin', `
                    <div id="mcqsPcQuizBackWrap" class="mcqs-pc-only-quiz-back-wrap">
                        <button type="button" class="mcqs-pc-only-quiz-back-btn" onclick="requestExitActiveQuiz()" title="Exit Practice">
                            <span>❮</span> <span>Back</span>
                        </button>
                    </div>`);
            }
        }
        return true;
    }

    function syncQuizScreenAndAntiCheatState() {
        const routeType = window.McqsRouter
            ? window.McqsRouter.getRoute().type
            : decodeURIComponent(window.location.hash.replace(/^#\/?/, '')).toLowerCase();
        const isQuizDomMounted = ensureQuizTopBackBarInjected();
        const dyn = document.getElementById('dynamic-content');
        const isReviewOrResult = Boolean(dyn && (dyn.querySelector('.review-tabs') || dyn.innerHTML.includes('Quiz Completed!')));
        const isCbtActive = routeType === 'cbt' && Boolean(window.McqsCbtSimulator && window.McqsCbtSimulator.isCbtScreenActive());
        const isQuizRoute = isCbtActive || isQuizDomMounted || (routeType === 'quiz' && !isReviewOrResult);

        document.body.classList.toggle('mcqs-quiz-screen-active', isQuizRoute);
        document.body.classList.toggle('mcqs-on-root-home', isStrictHomepageView() && !isQuizRoute);

        const isRestrictedRoute = routeType === 'custom-setup' || routeType === 'admin' || routeType === 'admin-panel';
        const shouldHideAi = isQuizRoute || isRestrictedRoute;
        const aiBtn = document.getElementById('ai-floating-btn');
        if (shouldHideAi) {
            document.body.classList.toggle('mcqs-anti-cheat-active', isQuizRoute);
            document.body.classList.add('hide-ai-btn', 'hide-bottom-bar');
            if (aiBtn) aiBtn.style.setProperty('display', 'none', 'important');
        } else {
            document.body.classList.remove('mcqs-anti-cheat-active', 'hide-ai-btn', 'hide-bottom-bar');
            if (aiBtn) aiBtn.style.removeProperty('display');
        }
        schedulePillBarAlign();
    }

    function isAnyOverlayModalOpen() {
        const modalIds = [
            'aiModal', 'authModal', 'streakModal', 'userReportsModal',
            'reportModal', 'feedbackModal', 'editTopicModal', 'editModal',
            'inAppPdfViewerModal', 'studentDiagramZoomModal', 'saRapidBlitzModal'
        ];
        for (const id of modalIds) {
            const el = document.getElementById(id);
            if (el) {
                const disp = window.getComputedStyle(el).display;
                if (disp && disp !== 'none') return true;
            }
        }
        return false;
    }

    function enforceNavigationBarsVisibility() {
        const isRootHome = isStrictHomepageView();
        const modalOpen = isAnyOverlayModalOpen();
        const quizActive = document.body.classList.contains('mcqs-quiz-screen-active');
        const adminActive = document.body.classList.contains('admin-mode');
        const isMobileInstalled = Boolean(window.McqsViewDispatcher && window.McqsViewDispatcher.getMode() === 'mobile-app');

        document.body.classList.toggle('mcqs-any-modal-open', modalOpen);
        document.body.classList.toggle('mcqs-is-installed-mobile-pwa', isMobileInstalled);

        const pillBar = document.getElementById('mcqsWebCenterNavPills');
        if (pillBar) {
            if (!isRootHome || modalOpen || quizActive || adminActive || window.innerWidth <= 860) {
                pillBar.style.setProperty('display', 'none', 'important');
                pillBar.style.setProperty('visibility', 'hidden', 'important');
                pillBar.style.setProperty('opacity', '0', 'important');
                pillBar.style.setProperty('pointer-events', 'none', 'important');
            } else {
                alignFloatingCenterPillBar();
            }
        }

        const dock = document.getElementById('mobileAppDock');
        if (dock) {
            const hideDock = !isMobileInstalled || quizActive || modalOpen || adminActive || document.body.classList.contains('hide-bottom-bar');
            if (hideDock) {
                dock.style.setProperty('display', 'none', 'important');
                dock.style.setProperty('visibility', 'hidden', 'important');
                dock.style.setProperty('opacity', '0', 'important');
                dock.style.setProperty('pointer-events', 'none', 'important');
            } else {
                dock.style.setProperty('display', 'flex', 'important');
                dock.style.setProperty('visibility', 'visible', 'important');
                dock.style.removeProperty('opacity');
                dock.style.removeProperty('transform');
                dock.style.removeProperty('pointer-events');
            }
        }
    }

    function syncPaletteSliderAndCenterActive(track, animateFromPrevious = true) {
        if (!track || window.__mcqsQuizPaletteExpanded) return;
        const sliderWrap = document.getElementById('mcqsPalettePcSliderWrap');
        const slider = document.getElementById('mcqsPalettePcSlider');
        const btns = track.querySelectorAll('button');
        const activeIdx = typeof currentIndex === 'number' && currentIndex >= 0 && currentIndex < btns.length ? currentIndex : 0;
        const activeBtn = btns[activeIdx];
        const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);

        if (sliderWrap && slider) {
            if (maxScroll > 4 && window.innerWidth > 860) {
                sliderWrap.style.display = 'flex';
                slider.min = '0';
                slider.max = String(maxScroll);
            } else {
                sliderWrap.style.display = 'none';
            }
        }

        if (activeBtn && maxScroll > 0) {
            const targetLeft = Math.min(maxScroll, Math.max(0, activeBtn.offsetLeft - track.clientWidth / 2 + activeBtn.offsetWidth / 2));
            if (animateFromPrevious) {
                const startLeft = Math.min(maxScroll, Math.max(0, window.__mcqsLastPaletteScrollLeft || 0));
                track.style.scrollBehavior = 'auto';
                track.scrollLeft = startLeft;
                requestAnimationFrame(() => {
                    track.style.scrollBehavior = 'smooth';
                    track.scrollLeft = targetLeft;
                    window.__mcqsLastPaletteScrollLeft = targetLeft;
                    if (slider) slider.value = String(Math.round(targetLeft));
                });
            } else {
                track.style.scrollBehavior = 'smooth';
                track.scrollLeft = targetLeft;
                window.__mcqsLastPaletteScrollLeft = targetLeft;
                if (slider) slider.value = String(Math.round(targetLeft));
            }
        } else if (slider) {
            slider.value = '0';
        }
    }

    function toggleQuizPaletteExpand() {
        window.__mcqsQuizPaletteExpanded = !window.__mcqsQuizPaletteExpanded;
        const shell = document.getElementById('mcqsPaletteShell');
        const btn = document.getElementById('mcqsPaletteToggleBtn');
        const track = shell ? shell.querySelector('.question-palette') : null;
        const sliderWrap = document.getElementById('mcqsPalettePcSliderWrap');
        if (!shell || !track) return;
        shell.classList.toggle('is-expanded', window.__mcqsQuizPaletteExpanded);
        if (btn) {
            btn.innerHTML = window.__mcqsQuizPaletteExpanded
                ? '<span>⊟</span> <span>1-Line View</span>'
                : '<span>⊞</span> <span>Expand All</span>';
        }
        if (window.__mcqsQuizPaletteExpanded) {
            if (sliderWrap) sliderWrap.style.display = 'none';
        } else {
            syncPaletteSliderAndCenterActive(track, false);
        }
    }

    function modernizeQuizQuestionPalette() {
        const dyn = document.getElementById('dynamic-content');
        if (!dyn) return;
        const track = dyn.querySelector('.question-palette');
        if (!track || track.dataset.mcqsPaletteEnhanced === 'true') return;
        track.dataset.mcqsPaletteEnhanced = 'true';

        const quizKey = `${typeof currentQuizPath === 'string' ? currentQuizPath : ''}__${Array.isArray(currentQuestions) ? currentQuestions.length : 0}`;
        if (window.__mcqsLastPaletteQuizKey !== quizKey) {
            window.__mcqsLastPaletteQuizKey = quizKey;
            window.__mcqsQuizPaletteExpanded = false;
            window.__mcqsLastPaletteScrollLeft = 0;
        }

        const totalCount = Array.isArray(currentQuestions) ? currentQuestions.length : track.querySelectorAll('button').length;
        const answeredCount = typeof userAnswers === 'object' && userAnswers ? Object.keys(userAnswers).length : 0;

        const shell = document.createElement('div');
        shell.id = 'mcqsPaletteShell';
        shell.className = 'mcqs-palette-shell' + (window.__mcqsQuizPaletteExpanded ? ' is-expanded' : '');

        const header = document.createElement('div');
        header.className = 'mcqs-palette-header';
        header.innerHTML = `
            <div class="mcqs-palette-meta">
                <span class="mcqs-palette-label">Questions</span>
                <span class="mcqs-palette-pill">${answeredCount} / ${totalCount} Answered</span>
            </div>
            <button type="button" id="mcqsPaletteToggleBtn" class="mcqs-palette-toggle-btn" onclick="toggleQuizPaletteExpand()">
                ${window.__mcqsQuizPaletteExpanded ? '<span>⊟</span> <span>1-Line View</span>' : '<span>⊞</span> <span>Expand All</span>'}
            </button>`;

        const sliderWrap = document.createElement('div');
        sliderWrap.id = 'mcqsPalettePcSliderWrap';
        sliderWrap.className = 'mcqs-palette-pc-slider-wrap';
        sliderWrap.style.display = 'none';
        sliderWrap.innerHTML = `
            <button type="button" class="mcqs-slider-step-btn" id="mcqsSliderStepLeft" title="Slide Left">❮</button>
            <input type="range" id="mcqsPalettePcSlider" class="mcqs-palette-pc-slider" min="0" max="100" value="0" aria-label="Slide through question numbers">
            <button type="button" class="mcqs-slider-step-btn" id="mcqsSliderStepRight" title="Slide Right">❯</button>`;

        track.parentNode.insertBefore(shell, track);
        shell.appendChild(header);
        shell.appendChild(track);
        shell.appendChild(sliderWrap);

        const slider = sliderWrap.querySelector('#mcqsPalettePcSlider');
        slider?.addEventListener('input', () => {
            const v = Number(slider.value) || 0;
            track.style.scrollBehavior = 'auto';
            track.scrollLeft = v;
            window.__mcqsLastPaletteScrollLeft = v;
        });
        sliderWrap.querySelector('#mcqsSliderStepLeft')?.addEventListener('click', () => track.scrollBy({ left: -240, behavior: 'smooth' }));
        sliderWrap.querySelector('#mcqsSliderStepRight')?.addEventListener('click', () => track.scrollBy({ left: 240, behavior: 'smooth' }));
        track.addEventListener('scroll', () => {
            if (window.__mcqsQuizPaletteExpanded) return;
            window.__mcqsLastPaletteScrollLeft = track.scrollLeft;
            if (slider) slider.value = String(Math.round(track.scrollLeft));
        }, { passive: true });
        track.addEventListener('wheel', (e) => {
            if (window.__mcqsQuizPaletteExpanded || window.innerWidth <= 860) return;
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                e.preventDefault();
                track.style.scrollBehavior = 'auto';
                track.scrollLeft += e.deltaY;
            }
        }, { passive: false });

        requestAnimationFrame(() => syncPaletteSliderAndCenterActive(track, true));
    }

    function upgradeNavbarSearchButtonLogo() {
        const searchBtn = document.querySelector('.navbar .search-icon-btn');
        if (!searchBtn || searchBtn.dataset.modernSvgApplied) return;
        searchBtn.dataset.modernSvgApplied = 'true';
        searchBtn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;" aria-hidden="true">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <span class="hide-on-mobile" style="font-size:12.5px; font-weight:700;">Search</span>`;
    }

    function syncMobileDockActiveTab() {
        const dock = document.getElementById('mobileAppDock');
        if (!dock) return;
        const r = window.McqsRouter ? window.McqsRouter.getRoute() : { type: 'home' };
        const t = r.type || 'home';
        const activeId = (t === 'cbt') ? 'cbt'
            : ((t === 'flashcards' || t === 'revision') ? 'revise'
                : (t === 'planner' ? 'planner'
                    : ((t === 'home' || t === 'path') ? 'home' : '')));
        dock.querySelectorAll('.app-tab[data-dock-tab]').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.dockTab === activeId);
        });
    }

    function repairAndEnhanceMobileAppDock() {
        const dock = document.getElementById('mobileAppDock');
        if (!dock) return;
        if (dock.dataset.mcqsDockV2 !== '1') {
            dock.dataset.mcqsDockV2 = '1';
            dock.innerHTML = `
                <button type="button" class="app-tab" data-dock-tab="home" onclick="goHome()" aria-label="Home">
                    <span class="app-tab-icon"><svg viewBox="0 0 24 24"><path d="M12 3l9 8h-3v9h-5v-6h-2v6H6v-9H3l9-8z"/></svg></span>
                    <span class="app-tab-label">Home</span>
                </button>
                <button type="button" class="app-tab" data-dock-tab="cbt" onclick="window.openCbtArena('tests')" aria-label="NTA CBT Mocks">
                    <span class="app-tab-icon"><svg viewBox="0 0 24 24"><path d="M3 4h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-7v2h3v2H7v-2h3v-2H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm1 2v10h16V6H4z"/></svg></span>
                    <span class="app-tab-label">CBT</span>
                </button>
                <button type="button" class="app-tab ai-tab-inner" data-dock-tab="ai" onclick="openAIModal()" aria-label="Ask AI Tutor">
                    <span class="app-tab-icon"><svg viewBox="0 0 24 24"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2zm7 14l1.1 2.9L23 20l-2.9 1.1L19 24l-1.1-2.9L15 20l2.9-1.1L19 16z"/></svg></span>
                    <span class="app-tab-label">Ask AI</span>
                </button>
                <button type="button" class="app-tab" data-dock-tab="revise" onclick="window.openRevisionHub('flashcards')" aria-label="Flashcards and SRS Revision">
                    <span class="app-tab-icon"><svg viewBox="0 0 24 24"><path d="M12 2L2 7l10 5 10-5-10-5zm0 8.5L4.5 6.8 2 8l10 5 10-5-2.5-1.2L12 10.5zm0 4.5L4.5 11.3 2 12.5l10 5 10-5-2.5-1.2L12 15z"/></svg></span>
                    <span class="app-tab-label">Revise</span>
                </button>
                <button type="button" class="app-tab" data-dock-tab="planner" onclick="window.openStudyPlanner()" aria-label="Study Planner and Focus Timer">
                    <span class="app-tab-icon"><svg viewBox="0 0 24 24"><path d="M9 1h6v2H9V1zm3 4a9 9 0 1 0 9 9 9 9 0 0 0-9-9zm0 16a7 7 0 1 1 7-7 7 7 0 0 1-7 7zm1-11h-2v5l4.2 2.5 1-1.7-3.2-1.8V10z"/></svg></span>
                    <span class="app-tab-label">Planner</span>
                </button>`;
        }
        syncMobileDockActiveTab();
    }

    let _dockLastY = 0;
    let _dockAccDelta = 0;
    let _dockScrollRaf = null;
    function initSmartScrollHideDock() {
        if (window._mcqsSmartScrollDockBound) return;
        window._mcqsSmartScrollDockBound = true;
        _dockLastY = window.scrollY || 0;

        window.addEventListener('scroll', () => {
            if (_dockScrollRaf) return;
            _dockScrollRaf = requestAnimationFrame(() => {
                _dockScrollRaf = null;
                const dock = document.getElementById('mobileAppDock');
                if (!dock || !document.body.classList.contains('mcqs-is-installed-mobile-pwa')) return;
                if (
                    document.body.classList.contains('mcqs-quiz-screen-active') ||
                    document.body.classList.contains('mcqs-any-modal-open') ||
                    document.body.classList.contains('hide-bottom-bar')
                ) {
                    return;
                }

                const currY = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);
                const dy = currY - _dockLastY;
                _dockLastY = currY;

                const nearBottom = (window.innerHeight + currY) >= (document.documentElement.scrollHeight - 40);
                if (currY <= 36 || nearBottom) {
                    _dockAccDelta = 0;
                    dock.classList.remove('dock-scroll-hidden');
                    return;
                }

                if ((dy > 0 && _dockAccDelta < 0) || (dy < 0 && _dockAccDelta > 0)) {
                    _dockAccDelta = 0;
                }
                _dockAccDelta += dy;

                if (_dockAccDelta > 20 && currY > 72) {
                    dock.classList.add('dock-scroll-hidden');
                    _dockAccDelta = 0;
                } else if (_dockAccDelta < -10) {
                    dock.classList.remove('dock-scroll-hidden');
                    _dockAccDelta = 0;
                }
            });
        }, { passive: true });
    }

    function runPostQuizRenderEnhancements() {
        try {
            syncQuizScreenAndAntiCheatState();
            modernizeQuizQuestionPalette();
            enforceNavigationBarsVisibility();
        } catch (err) {}
    }

    function installSafeQuizAndModalHooks() {
        ['renderQuizInterface', '_renderQuizResults', '_renderQuizReview'].forEach((fnName) => {
            if (typeof window[fnName] === 'function' && !window[fnName].__mcqsNavHooked) {
                const orig = window[fnName];
                const wrapped = function (...args) {
                    const out = orig.apply(this, args);
                    setTimeout(runPostQuizRenderEnhancements, 0);
                    return out;
                };
                wrapped.__mcqsNavHooked = true;
                window[fnName] = wrapped;
            }
        });

        if (typeof window._initiateQuizEngine === 'function' && !window._initiateQuizEngine.__mcqsNavHooked) {
            const origInit = window._initiateQuizEngine;
            const wrappedInit = function (...args) {
                const res = origInit.apply(this, args);
                if (res && typeof res.then === 'function') {
                    res.then(() => setTimeout(runPostQuizRenderEnhancements, 0), () => setTimeout(runPostQuizRenderEnhancements, 0));
                } else {
                    setTimeout(runPostQuizRenderEnhancements, 0);
                }
                return res;
            };
            wrappedInit.__mcqsNavHooked = true;
            window._initiateQuizEngine = wrappedInit;
        }
    }

    // ----------------------------------------------------------------------
    // 4. ASK AI QUESTION-ONLY LIVE SUGGESTIONS (ZERO TOPIC NAMES, 1-READ PACKS)
    // ----------------------------------------------------------------------
    const aiCache = { loaded: false, loading: false, loadingPromise: null, items: [] };
    let _currentAIFuzzyMatchedItems = [];

    function stripHtmlToCleanQuestionText(rawHtml) {
        if (!rawHtml) return '';
        return String(rawHtml)
            .replace(/<div[^>]*class="[^"]*mcq-diagram-caption[^"]*"[^>]*>[\s\S]*?<\/div>/gi, ' ')
            .replace(/<\/?(?:tr|th|td|table|thead|tbody)[^>]*>/gi, ' ')
            .replace(/<br\s*\/?>/gi, ' ')
            .replace(/<[^>]+>/g, ' ')
            .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"')
            .replace(/\s+/g, ' ').trim();
    }

    async function ensureAIQuestionsCacheLoaded() {
        if (typeof db === 'undefined') return aiCache.items;
        if (aiCache.loaded && aiCache.items.length > 0) return aiCache.items;
        if (aiCache.loadingPromise) return aiCache.loadingPromise;

        aiCache.loading = true;
        aiCache.loadingPromise = (async () => {
            try {
                const versions = typeof window.getLiveCacheVersions === 'function'
                    ? await window.getLiveCacheVersions()
                    : { contentVersion: 1, packsBuiltVersion: 0 };
                const targetVer = versions.packsBuiltVersion || versions.contentVersion || 1;
                const CACHE_KEY = 'ai_search_index_v2';

                if (window.McqsFastCache) {
                    const cached = await window.McqsFastCache.get(CACHE_KEY);
                    if (cached && Array.isArray(cached.data) && cached.data.length > 0 && cached.version === targetVer && (Date.now() - cached.savedAt) < 86400000) {
                        aiCache.items = cached.data;
                        aiCache.loaded = true;
                        return aiCache.items;
                    }
                }

                const packedList = [];
                try {
                    const packSnap = await db.collection('search_packs').get();
                    packSnap.forEach((doc) => {
                        const items = doc.data()?.items;
                        if (Array.isArray(items)) {
                            items.forEach((it) => {
                                const cleanQ = stripHtmlToCleanQuestionText(it?.q || '');
                                if (!cleanQ || cleanQ.length < 4) return;
                                packedList.push({ id: it.id, cleanQuestion: cleanQ, searchBlob: cleanQ.toLowerCase(), fullPromptForAI: cleanQ, path: it.p || '' });
                            });
                        }
                    });
                } catch (e) {}

                if (packedList.length > 0) {
                    aiCache.items = packedList;
                    aiCache.loaded = true;
                    if (window.McqsFastCache) await window.McqsFastCache.set(CACHE_KEY, packedList, targetVer);
                    return aiCache.items;
                }

                const snap = await db.collection('content').limit(150).get();
                const list = [];
                snap.forEach((doc) => {
                    const d = doc.data();
                    if (d.type && d.type !== 'mcq') return;
                    const cleanQ = stripHtmlToCleanQuestionText(d.rawQuestionText || d.question || '');
                    if (!cleanQ || cleanQ.length < 4) return;
                    const opts = d.options || {};
                    const cleanA = stripHtmlToCleanQuestionText(opts.A || '');
                    const cleanB = stripHtmlToCleanQuestionText(opts.B || '');
                    const cleanC = stripHtmlToCleanQuestionText(opts.C || '');
                    const cleanD = stripHtmlToCleanQuestionText(opts.D || '');
                    const fullPrompt = cleanA ? `${cleanQ}\nA) ${cleanA}\nB) ${cleanB}\nC) ${cleanC}\nD) ${cleanD}` : cleanQ;
                    list.push({ id: doc.id, cleanQuestion: cleanQ, searchBlob: `${cleanQ} ${cleanA} ${cleanB} ${cleanC} ${cleanD}`.toLowerCase(), fullPromptForAI: fullPrompt.trim(), path: d.path || '' });
                });

                aiCache.items = list;
                aiCache.loaded = true;
                if (window.McqsFastCache && list.length > 0) await window.McqsFastCache.set(CACHE_KEY, list, targetVer);
                return aiCache.items;
            } catch (e) {
                return aiCache.items;
            } finally {
                aiCache.loading = false;
                aiCache.loadingPromise = null;
            }
        })();
        return aiCache.loadingPromise;
    }

    async function selectAIUploadedQuestionSuggestion(idx) {
        const item = _currentAIFuzzyMatchedItems[idx];
        const inputEl = document.getElementById('aiTextInput');
        const box = document.getElementById('ai-fuzzy-box');
        if (box) { box.innerHTML = ''; box.style.display = 'none'; }
        if (!inputEl || !item) return;

        const instantText = item.fullPromptForAI || item.cleanQuestion || '';
        inputEl.value = instantText;
        if (typeof autoExpandTextarea === 'function') autoExpandTextarea(inputEl);
        inputEl.focus();

        if (!instantText.includes('\nA) ') && item.id) {
            try {
                let fullDoc = null;
                const examKey = String(item.path || '').split(' > ')[0];
                if (examKey && window.McqsFastCache) {
                    const cachedExam = await window.McqsFastCache.get(`exam_pool_v2::${examKey}`);
                    if (cachedExam && Array.isArray(cachedExam.data)) {
                        fullDoc = cachedExam.data.find((q) => q.id === item.id) || null;
                    }
                }
                if (!fullDoc && typeof db !== 'undefined') {
                    const snap = await db.collection('content').doc(item.id).get();
                    if (snap.exists) fullDoc = snap.data();
                }
                if (fullDoc && inputEl.value === instantText) {
                    const cleanQ = stripHtmlToCleanQuestionText(fullDoc.rawQuestionText || fullDoc.question || '');
                    const opts = fullDoc.options || {};
                    const optLines = ['A', 'B', 'C', 'D'].map((k) => {
                        const txt = stripHtmlToCleanQuestionText(opts[k] || '');
                        return txt ? `${k}) ${txt}` : '';
                    }).filter(Boolean);
                    const hydratedPrompt = optLines.length > 0 ? `${cleanQ}\n${optLines.join('\n')}` : cleanQ;
                    if (hydratedPrompt) {
                        inputEl.value = hydratedPrompt;
                        if (typeof autoExpandTextarea === 'function') autoExpandTextarea(inputEl);
                    }
                }
            } catch (e) {}
        }
    }

    async function renderQuestionOnlyAIFuzzySuggestions() {
        const inputEl = document.getElementById('aiTextInput');
        const box = document.getElementById('ai-fuzzy-box');
        if (!inputEl || !box) return;

        const rawQuery = inputEl.value.trim();
        if (rawQuery.length < 2 || rawQuery.includes('\nA) ')) {
            box.innerHTML = '';
            box.style.display = 'none';
            return;
        }

        let pool = aiCache.items;
        if (!aiCache.loaded || pool.length === 0) pool = await ensureAIQuestionsCacheLoaded();

        const qLower = rawQuery.toLowerCase();
        const tokens = qLower.split(/\s+/).filter(Boolean);
        if (tokens.length === 0) { box.innerHTML = ''; box.style.display = 'none'; return; }

        const scoredMatches = [];
        for (let i = 0; i < pool.length; i++) {
            const item = pool[i];
            if (!tokens.every((t) => item.searchBlob.includes(t))) continue;
            const qTextLower = item.cleanQuestion.toLowerCase();
            const score = qTextLower.startsWith(qLower) ? 100 : (qTextLower.includes(' ' + qLower) ? 60 : (qTextLower.includes(qLower) ? 35 : 10));
            scoredMatches.push({ item, score });
        }

        scoredMatches.sort((a, b) => b.score - a.score);
        const topMatches = scoredMatches.slice(0, 6).map((m) => m.item);
        if (topMatches.length === 0) { box.innerHTML = ''; box.style.display = 'none'; return; }

        _currentAIFuzzyMatchedItems = topMatches;
        const esc = (str) => String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const re = new RegExp(`(${rawQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig');

        box.innerHTML = topMatches.map((m, idx) => {
            const snippet = m.cleanQuestion.length > 115 ? m.cleanQuestion.slice(0, 115) + '...' : m.cleanQuestion;
            const highlighted = esc(snippet).replace(re, '<b style="color:#fdb813;">$1</b>');
            return `<div onmousedown="selectAIUploadedQuestionSuggestion(${idx})" onclick="selectAIUploadedQuestionSuggestion(${idx})" style="padding:11px 15px; border-bottom:1px solid rgba(255,255,255,0.07); cursor:pointer; display:flex; align-items:center; justify-content:space-between; gap:12px; background:#0d1527;">
                <div style="display:flex; align-items:flex-start; gap:10px; min-width:0; flex:1;">
                    <span style="color:#fdb813; font-size:15px; flex-shrink:0;">📝</span>
                    <div style="font-size:13px; color:#f1f5f9; line-height:1.45; overflow:hidden; text-overflow:ellipsis;">${highlighted}</div>
                </div>
                <span style="color:#fdb813; font-size:11.5px; font-weight:800; white-space:nowrap;">Ask AI &rarr;</span>
            </div>`;
        }).join('');
        const attachMenu = document.getElementById('ai-attach-menu');
        if (attachMenu) attachMenu.style.display = 'none';
        box.style.display = 'block';
    }

    // ----------------------------------------------------------------------
    // 5. LIFECYCLE BINDINGS & CLEAN GLOBAL EXPORTS
    // ----------------------------------------------------------------------
    function populateUnifiedLeftDrawerExams() {
        const wrap = document.getElementById('pcDrawerDynamicExamsWrap');
        if (!wrap) return;
        const exams = typeof window.getLiveActiveExamCategories === 'function' ? window.getLiveActiveExamCategories() : [];
        if (!exams.length) { wrap.innerHTML = ''; return; }
        const escFn = (s) => (window.escapeHtml ? window.escapeHtml(s) : String(s || ''));
        const itemsHtml = exams.map((exKey) => {
            const clean = typeof getTopicDisplayName === 'function' ? getTopicDisplayName([exKey], exKey) : exKey;
            const pathJson = escFn(JSON.stringify([exKey]));
            return `<button type="button" class="pc-left-drawer-item" data-mcqs-action="jump-path" data-path-json="${pathJson}" onclick="window.togglePcLeftDrawer(false)"><span><span class="mcqs-ic-slot mcqs-ic-accent" data-mcqs-ic="book-open" data-ic-size="16"></span>${escFn(clean)}</span><span class="pc-drawer-arrow">›</span></button>`;
        }).join('');
        wrap.innerHTML = `<div class="pc-drawer-section-label">Explore Exams</div>${itemsHtml}`;
        if (window.McqsIcons && typeof window.McqsIcons.hydrateChrome === 'function') {
            window.McqsIcons.hydrateChrome(wrap);
        }
    }

    function ensureUnifiedLeftDrawerController() {
        if (window._mcqsUnifiedDrawerControllerInstalled) return;
        window._mcqsUnifiedDrawerControllerInstalled = true;

        window.togglePcLeftDrawer = function (forceState) {
            const drawer = document.getElementById('pcLeftDrawer');
            const backdrop = document.getElementById('pcLeftDrawerBackdrop');
            const btn = document.getElementById('pcLeftMenuBtn');
            if (!drawer || !backdrop) return;
            const willOpen = typeof forceState === 'boolean' ? forceState : !drawer.classList.contains('open');
            if (willOpen) populateUnifiedLeftDrawerExams();
            drawer.classList.toggle('open', willOpen);
            backdrop.classList.toggle('open', willOpen);
            if (btn) btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
            document.body.style.overflow = willOpen ? 'hidden' : '';
            const pm = document.getElementById('profileMenu');
            if (willOpen && pm) pm.classList.remove('active');
        };
    }

    function bindAllNavListeners() {
        ensureUnifiedLeftDrawerController();
        populateUnifiedLeftDrawerExams();
        if (!window._mcqsNavControllerListenersBound) {
            window._mcqsNavControllerListenersBound = true;
            window.addEventListener('scroll', schedulePillBarAlign, { passive: true, capture: true });
            window.addEventListener('resize', schedulePillBarAlign, { passive: true });
            if (document.fonts && document.fonts.ready) {
                document.fonts.ready.then(schedulePillBarAlign).catch(() => {});
            }
            if (typeof ResizeObserver !== 'undefined') {
                const navRo = new ResizeObserver(schedulePillBarAlign);
                ['.navbar', '.navbar .nav-left', '.navbar .nav-right', '#searchWrapper'].forEach((sel) => {
                    const node = document.querySelector(sel);
                    if (node) navRo.observe(node);
                });
            }
            window.addEventListener('click', (e) => {
                if (_holdSearchNotice) {
                    const wrapper = document.getElementById('searchWrapper');
                    if (wrapper && !wrapper.contains(e.target)) { _holdSearchNotice = false; closeSearch(); }
                }
                const drop = document.getElementById('webCoursesDropWrap');
                if (drop && !drop.contains(e.target)) drop.classList.remove('open');
                const hubDrop = document.getElementById('webStudyHubDropWrap');
                if (hubDrop && !hubDrop.contains(e.target)) hubDrop.classList.remove('open');
            });
            initSmartScrollHideDock();
            const onRoute = () => {
                const dock = document.getElementById('mobileAppDock');
                if (dock) dock.classList.remove('dock-scroll-hidden');
                _dockLastY = 0;
                _dockAccDelta = 0;
                syncMobileDockActiveTab();
                installSafeQuizAndModalHooks();
                setTimeout(runPostQuizRenderEnhancements, 0);
                setTimeout(alignFloatingCenterPillBar, 60);
            };
            window.addEventListener('mcqs:routechange', onRoute);
            window.addEventListener('hashchange', onRoute);
            window.addEventListener('popstate', () => {
                if (isQuizPracticeActive() && !window.__mcqsAllowQuizExit) {
                    const activeUrl = window.__mcqsQuizActiveUrl || '/quiz';
                    try { history.pushState({ mcqsQuizGuard: true }, '', activeUrl); } catch (e) {}
                    openQuizExitConfirmModal();
                } else {
                    onRoute();
                }
            });
        }
        installSafeQuizAndModalHooks();
        upgradeNavbarSearchButtonLogo();
        repairAndEnhanceMobileAppDock();
    }

    window.openSearch = openSearch;
    window.closeSearch = closeSearch;
    window.delayCloseSearch = delayCloseSearch;
    window.handleLiveSearch = handleLiveSearch;
    window.handleLiveSearchKeydown = handleLiveSearchKeydown;
    window.redirectSearchQueryToAskAI = redirectSearchQueryToAskAI;

    window.alignFloatingCenterPillBar = alignFloatingCenterPillBar;
    window.__mcqsAlignCenterPillBar = alignFloatingCenterPillBar;
    window.syncWebsiteNavbarPills = syncWebsiteNavbarPills;
    window.scrollToWebsiteSection = scrollToWebsiteSection;

    window.isQuizPracticeActive = isQuizPracticeActive;
    window.closeQuizExitConfirmModal = closeQuizExitConfirmModal;
    window.openQuizExitConfirmModal = openQuizExitConfirmModal;
    window.requestExitActiveQuiz = requestExitActiveQuiz;
    window.confirmExitActiveQuizPractice = confirmExitActiveQuizPractice;
    window.exitActiveQuizPractice = requestExitActiveQuiz;
    window.__mcqsInterceptQuizExit = interceptQuizExit;
    window.__mcqsSyncQuizAndAntiCheatState = syncQuizScreenAndAntiCheatState;
    window.__mcqsEnforceNavBars = enforceNavigationBarsVisibility;
    window.toggleQuizPaletteExpand = toggleQuizPaletteExpand;
    window.__mcqsInstallSafeQuizHooks = installSafeQuizAndModalHooks;
    window.upgradeNavbarSearchButtonLogo = upgradeNavbarSearchButtonLogo;
    window.repairAndEnhanceMobileAppDock = repairAndEnhanceMobileAppDock;

    window.ensureAIQuestionsCacheLoaded = ensureAIQuestionsCacheLoaded;
    window.selectAIUploadedQuestionSuggestion = selectAIUploadedQuestionSuggestion;
    window.handleAIFuzzySuggestions = renderQuestionOnlyAIFuzzySuggestions;

    window.McqsNavController = {
        __version: 'P1.2.0',
        alignFloatingCenterPillBar,
        syncWebsiteNavbarPills,
        syncQuizScreenAndAntiCheatState,
        enforceNavigationBarsVisibility,
        upgradeNavbarSearchButtonLogo,
        repairAndEnhanceMobileAppDock
    };

    window.addEventListener('DOMContentLoaded', bindAllNavListeners);
    window.addEventListener('load', () => {
        bindAllNavListeners();
        window.handleAIFuzzySuggestions = renderQuestionOnlyAIFuzzySuggestions;
        syncQuizScreenAndAntiCheatState();
        enforceNavigationBarsVisibility();
    });
    if (document.readyState !== 'loading') bindAllNavListeners();
})();