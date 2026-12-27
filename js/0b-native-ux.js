// ==========================================================================
// 0B. MCQsPrep NATIVE PWA IMMERSION, GESTURES, UPDATE TOAST & A11Y ENGINE
//     Milestone P4: Wake Lock, Haptics, View Transitions, Swipe Nav,
//     True App Update Toast, Modal Focus Trap & PC Practice Keyboard Shortcuts
// ==========================================================================
(function initMcqsNativeUXV1() {
    if (window.McqsNativeUX && window.McqsNativeUX.__version === 'P4.1.0') return;

    const prefersReducedMotion = () =>
        typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // =========================================================================
    // 1. SUBTLE HAPTIC FEEDBACK ENGINE (navigator.vibrate)
    // =========================================================================
    const HAPTIC_PATTERNS = {
        tap: [10],
        nav: [8],
        success: [14, 42, 22],
        warning: [24],
        submit: [16, 36, 16, 36, 30]
    };

    function vibrate(kind = 'tap') {
        try {
            if (prefersReducedMotion()) return;
            if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
            const pattern = Array.isArray(kind) ? kind : (HAPTIC_PATTERNS[kind] || HAPTIC_PATTERNS.tap);
            navigator.vibrate(pattern);
        } catch (e) {}
    }

    // =========================================================================
    // 2. SCREEN WAKE LOCK API (Quizzes, NTA CBT, Live AITS & Pomodoro Focus)
    // =========================================================================
    let _wakeLockSentinel = null;
    let _wakeLockPending = false;

    function _shouldHoldWakeLock() {
        if (document.visibilityState !== 'visible') return false;
        if (document.body.classList.contains('mcqs-quiz-screen-active')) return true;
        if (typeof window.isQuizPracticeActive === 'function' && window.isQuizPracticeActive()) return true;
        if (window.McqsCbtSimulator && typeof window.McqsCbtSimulator.isExamRunning === 'function' && window.McqsCbtSimulator.isExamRunning()) return true;
        if (window.McqsStudyPlanner && typeof window.McqsStudyPlanner.getPomodoroState === 'function') {
            const p = window.McqsStudyPlanner.getPomodoroState();
            if (p && p.running) return true;
        }
        return false;
    }

    async function syncWakeLock() {
        if (typeof navigator === 'undefined' || !('wakeLock' in navigator) || typeof navigator.wakeLock?.request !== 'function') return;
        const needLock = _shouldHoldWakeLock();

        if (needLock) {
            if (_wakeLockSentinel || _wakeLockPending) return;
            _wakeLockPending = true;
            try {
                const sentinel = await navigator.wakeLock.request('screen');
                _wakeLockSentinel = sentinel;
                sentinel.addEventListener('release', () => {
                    if (_wakeLockSentinel === sentinel) _wakeLockSentinel = null;
                });
            } catch (e) {
                // Ignored silently if battery saver or OS policy blocks wake lock
            } finally {
                _wakeLockPending = false;
            }
        } else if (_wakeLockSentinel) {
            try {
                const prev = _wakeLockSentinel;
                _wakeLockSentinel = null;
                await prev.release();
            } catch (e) {}
        }
    }

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
            syncWakeLock();
            _checkSwUpdateOnWake();
        }
    });

    // =========================================================================
    // 3. PROGRESSIVE VIEW TRANSITIONS (document.startViewTransition)
    // =========================================================================
    let _vtInFlight = false;

    function runViewTransition(renderFn) {
        if (typeof renderFn !== 'function') return;
        if (
            _vtInFlight ||
            document.hidden ||
            prefersReducedMotion() ||
            typeof document.startViewTransition !== 'function' ||
            document.body.classList.contains('admin-mode')
        ) {
            return renderFn();
        }
        _vtInFlight = true;
        try {
            const vt = document.startViewTransition(() => {
                renderFn();
            });
            Promise.resolve(vt?.finished).finally(() => {
                _vtInFlight = false;
            });
        } catch (e) {
            _vtInFlight = false;
            renderFn();
        }
    }

    function _hookViewDispatcherTransition() {
        if (!window.McqsViewDispatcher || window.McqsViewDispatcher.__p4TransitionWrapped) return;
        const origRender = window.McqsViewDispatcher.render;
        if (typeof origRender !== 'function') return;

        window.McqsViewDispatcher.render = function(...args) {
            let result;
            runViewTransition(() => {
                result = origRender.apply(this, args);
            });
            return result;
        };
        window.McqsViewDispatcher.__p4TransitionWrapped = true;
    }

    // =========================================================================
    // 4. TRUE APP UPDATE TOAST ("New version ready — Tap to Refresh")
    // =========================================================================
    let _waitingWorker = null;
    let _updateAvailable = false;
    let _reloadingForUpdate = false;
    let _lastSwCheckMs = Date.now();

    function _renderUpdateToast() {
        if (!_updateAvailable) return;
        // Never distract a student mid-exam; defer automatically until exam finishes
        if (document.body.classList.contains('mcqs-quiz-screen-active')) return;
        if (document.getElementById('mcqsAppUpdateToast')) return;

        const toast = document.createElement('div');
        toast.id = 'mcqsAppUpdateToast';
        toast.className = 'mcqs-update-toast';
        toast.setAttribute('role', 'status');
        toast.setAttribute('aria-live', 'polite');
        toast.innerHTML = `
            <span class="mcqs-update-dot" aria-hidden="true"></span>
            <span class="mcqs-update-msg">New version ready</span>
            <button type="button" class="mcqs-update-btn" id="mcqsUpdateNowBtn">Tap to Refresh</button>
            <button type="button" class="mcqs-update-dismiss" id="mcqsUpdateDismissBtn" aria-label="Dismiss update notice">✕</button>
        `;
        document.body.appendChild(toast);

        toast.querySelector('#mcqsUpdateNowBtn')?.addEventListener('click', () => {
            vibrate('tap');
            applyPendingUpdate();
        });
        toast.querySelector('#mcqsUpdateDismissBtn')?.addEventListener('click', () => {
            toast.remove();
        });
    }

    function applyPendingUpdate() {
        if (_reloadingForUpdate) return;
        _reloadingForUpdate = true;
        const btn = document.getElementById('mcqsUpdateNowBtn');
        if (btn) {
            btn.disabled = true;
            btn.textContent = 'Updating...';
        }
        if (_waitingWorker) {
            try {
                _waitingWorker.postMessage({ type: 'SKIP_WAITING' });
                setTimeout(() => window.location.reload(), 1200);
                return;
            } catch (e) {}
        }
        window.location.reload();
    }

    function _watchServiceWorkerUpdates() {
        if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
        const hadControllerAtBoot = Boolean(navigator.serviceWorker.controller);

        navigator.serviceWorker.addEventListener('controllerchange', () => {
            if (_reloadingForUpdate) {
                window.location.reload();
                return;
            }
            if (hadControllerAtBoot) {
                _updateAvailable = true;
                _renderUpdateToast();
            }
        });

        const inspectReg = (reg) => {
            if (!reg) return;
            if (reg.waiting && navigator.serviceWorker.controller) {
                _waitingWorker = reg.waiting;
                _updateAvailable = true;
                _renderUpdateToast();
            }
            reg.addEventListener('updatefound', () => {
                const installing = reg.installing;
                if (!installing) return;
                installing.addEventListener('statechange', () => {
                    if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                        _waitingWorker = installing;
                        _updateAvailable = true;
                        _renderUpdateToast();
                    }
                });
            });
        };

        navigator.serviceWorker.getRegistration().then(inspectReg).catch(() => {});
        navigator.serviceWorker.ready.then(inspectReg).catch(() => {});
    }

    function _checkSwUpdateOnWake() {
        if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
        if (Date.now() - _lastSwCheckMs < 15 * 60 * 1000) return;
        _lastSwCheckMs = Date.now();
        navigator.serviceWorker.getRegistration().then(reg => {
            if (reg && typeof reg.update === 'function') reg.update().catch(() => {});
        }).catch(() => {});
    }

    // =========================================================================
    // 5. MOBILE SWIPE-LEFT / SWIPE-RIGHT BETWEEN QUESTIONS (SAFE GESTURE GUARD)
    // =========================================================================
    function _findActiveQuizControl(kind) {
        const dyn = document.getElementById('dynamic-content');
        if (!dyn) return null;

        if (kind === 'next') {
            return (
                dyn.querySelector('.mcqs-quiz-nav-btn.nav-next:not(:disabled)') ||
                dyn.querySelector('button[onclick*="nextQuestion"]:not(:disabled)') ||
                document.querySelector('#cbtSaveNextBtn:not(:disabled)')
            );
        }
        if (kind === 'prev') {
            return (
                dyn.querySelector('.mcqs-quiz-nav-btn.nav-prev:not(:disabled)') ||
                dyn.querySelector('button[onclick*="prevQuestion"]:not(:disabled)') ||
                document.querySelector('#cbtPrevBtn:not(:disabled)')
            );
        }
        if (kind === 'bookmark') {
            return (
                dyn.querySelector('.mcqs-quiz-util-btn.util-save:not(:disabled)') ||
                dyn.querySelector('button[onclick*="bookmarkQuestion"]:not(:disabled)') ||
                document.querySelector('#cbtMarkReviewBtn:not(:disabled)')
            );
        }
        return null;
    }

    function _bindQuizSwipeNavigation() {
        let sx = 0, sy = 0, st = 0, tracking = false;

        document.addEventListener('touchstart', (e) => {
            if (!e.touches || e.touches.length !== 1) { tracking = false; return; }
            if (!(typeof window.isQuizPracticeActive === 'function' && window.isQuizPracticeActive())) { tracking = false; return; }
            if (document.body.classList.contains('mcqs-any-modal-open')) { tracking = false; return; }
            if (document.getElementById('mcqsScratchpadOverlay')?.style.display === 'flex') { tracking = false; return; }

            // Never hijack horizontal scrolling inside palette, KaTeX display formulas, tables, or inputs
            const target = e.target;
            if (target && target.closest && target.closest('.question-palette, .mcqs-palette-shell, .katex-display, table, input, textarea, select, .cbt-palette-grid')) {
                tracking = false;
                return;
            }

            const t = e.touches[0];
            sx = t.clientX;
            sy = t.clientY;
            st = Date.now();
            tracking = true;
        }, { passive: true });

        document.addEventListener('touchend', (e) => {
            if (!tracking || !e.changedTouches || !e.changedTouches.length) return;
            tracking = false;
            const dt = Date.now() - st;
            if (dt > 550) return;

            const t = e.changedTouches[0];
            const dx = t.clientX - sx;
            const dy = t.clientY - sy;
            if (Math.abs(dx) < 68 || Math.abs(dy) > 48 || Math.abs(dx) < Math.abs(dy) * 1.65) return;

            // Avoid conflict with text selection
            const sel = window.getSelection ? String(window.getSelection()).trim() : '';
            if (sel.length > 0) return;

            const btn = _findActiveQuizControl(dx < 0 ? 'next' : 'prev');
            if (btn) {
                vibrate('nav');
                btn.click();
            }
        }, { passive: true });
    }

    // =========================================================================
    // 6. FULL PC PRACTICE KEYBOARD SHORTCUTS (1-4 / A-D, N/P, Arrows, B)
    // =========================================================================
    function _isTypingElement(el) {
        if (!el) return false;
        const tag = (el.tagName || '').toUpperCase();
        return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    }

    function _getOpenModalOrDrawer() {
        const pcDrawer = document.getElementById('pcLeftDrawer');
        if (pcDrawer && pcDrawer.classList.contains('open')) return pcDrawer;
        const mwDrawer = document.getElementById('mwWebsiteNavDrawer');
        if (mwDrawer && mwDrawer.classList.contains('open')) return mwDrawer;

        const overlays = document.querySelectorAll('.modal-overlay, .mcqs-exit-confirm-overlay, #mcqsGoalSetupModal, #mcqsFormulaSheetModal, #mcqsBmFolderPickerModal, #mcqsAlreadyInstalledModal, #mcqsShareCardModal, #mwUniversalInstallModal, #inAppPdfViewerModal');
        for (let i = overlays.length - 1; i >= 0; i--) {
            const ov = overlays[i];
            if (window.getComputedStyle(ov).display !== 'none') return ov;
        }
        return null;
    }

    function _injectPcShortcutHint() {
        if (window.innerWidth <= 860) return;
        const dyn = document.getElementById('dynamic-content');
        if (!dyn || !(typeof window.isQuizPracticeActive === 'function' && window.isQuizPracticeActive())) return;
        if (document.getElementById('mcqsPcShortcutHintBar')) return;
        const deck = dyn.querySelector('.mcqs-quiz-command-deck, .mcqs-quiz-command-deck-native');
        if (!deck) return;

        deck.insertAdjacentHTML('afterend', `
            <div id="mcqsPcShortcutHintBar" class="mcqs-kbd-hint-bar" aria-label="Keyboard shortcuts">
                <span><kbd>1</kbd>–<kbd>4</kbd> or <kbd>A</kbd>–<kbd>D</kbd> Select Option</span>
                <span><kbd>N</kbd> / <kbd>→</kbd> Next</span>
                <span><kbd>P</kbd> / <kbd>←</kbd> Prev</span>
                <span><kbd>B</kbd> Bookmark</span>
            </div>
        `);
    }

    function _bindQuizKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            if (_isTypingElement(document.activeElement)) return;
            if (document.body.classList.contains('admin-mode')) return;
            if (_getOpenModalOrDrawer()) return;
            if (!(typeof window.isQuizPracticeActive === 'function' && window.isQuizPracticeActive())) return;

            const k = (e.key || '').toLowerCase();
            const optIdxMap = { '1': 0, '2': 1, '3': 2, '4': 3, 'a': 0, 'b': 1, 'c': 2, 'd': 3 };

            // 'b' is Bookmark if pressed on quiz without holding shift? Wait: B is also Option B!
            // Resolve cleanly: 1-4 and A-D select options; Shift+B or 'S' bookmarks; OR if numerical question (no options), 'b' bookmarks!
            const dyn = document.getElementById('dynamic-content');
            const optEls = dyn ? Array.from(dyn.querySelectorAll('.quiz-option, .option-btn, .cbt-option-row, .cbt-opt-btn')).filter(el => el.offsetParent !== null) : [];

            if (k === 'b' && (e.shiftKey || optEls.length === 0)) {
                const bmBtn = _findActiveQuizControl('bookmark');
                if (bmBtn) {
                    e.preventDefault();
                    bmBtn.click();
                }
                return;
            }

            // Explicit 's' shortcut also saves/bookmarks cleanly on MCQs where 'b' selects Option B
            if (k === 's') {
                const bmBtn = _findActiveQuizControl('bookmark');
                if (bmBtn) {
                    e.preventDefault();
                    bmBtn.click();
                }
                return;
            }

            if (Object.prototype.hasOwnProperty.call(optIdxMap, k) && optEls.length > 0) {
                const idx = optIdxMap[k];
                const targetOpt = optEls[idx];
                if (targetOpt && !targetOpt.disabled) {
                    e.preventDefault();
                    targetOpt.click();
                    targetOpt.focus?.();
                }
                return;
            }

            if (k === 'n' || e.key === 'ArrowRight') {
                const nextBtn = _findActiveQuizControl('next');
                if (nextBtn) {
                    e.preventDefault();
                    nextBtn.click();
                }
                return;
            }

            if (k === 'p' || e.key === 'ArrowLeft') {
                const prevBtn = _findActiveQuizControl('prev');
                if (prevBtn) {
                    e.preventDefault();
                    prevBtn.click();
                }
            }
        });
    }

    // =========================================================================
    // 7. UNIVERSAL ACCESSIBILITY: MODAL/DRAWER FOCUS TRAP, ESCAPE & KEYBOARD CARDS
    // =========================================================================
    let _lastTriggerEl = null;
    let _activeTrapContainer = null;

    function _getFocusable(container) {
        if (!container) return [];
        const sel = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
        return Array.from(container.querySelectorAll(sel)).filter(el => {
            const st = window.getComputedStyle(el);
            return st.display !== 'none' && st.visibility !== 'hidden' && el.offsetParent !== null;
        });
    }

    function _closeActiveModalOrDrawer(container) {
        if (!container) return;
        if (container.id === 'pcLeftDrawer' && typeof window.togglePcLeftDrawer === 'function') {
            window.togglePcLeftDrawer(false);
            return;
        }
        if (container.id === 'mwWebsiteNavDrawer' && typeof window.toggleMobileWebDrawer === 'function') {
            window.toggleMobileWebDrawer(false);
            return;
        }
        const closeBtn = container.querySelector('.close-modal, .pc-left-drawer-close, [aria-label*="Close" i]');
        if (closeBtn) {
            closeBtn.click();
        } else {
            container.style.display = 'none';
            if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
        }
    }

    function syncFocusTrapAndAria() {
        // Sync aria-expanded on PC Left Drawer & Profile Menu triggers
        const pcBtn = document.getElementById('pcLeftMenuBtn');
        const pcDrawer = document.getElementById('pcLeftDrawer');
        if (pcBtn && pcDrawer) {
            pcBtn.setAttribute('aria-expanded', pcDrawer.classList.contains('open') ? 'true' : 'false');
        }
        const userBadge = document.getElementById('userBadge');
        const profileMenu = document.getElementById('profileMenu');
        if (userBadge && profileMenu) {
            userBadge.setAttribute('aria-expanded', profileMenu.classList.contains('active') ? 'true' : 'false');
        }

        const openContainer = _getOpenModalOrDrawer();
        if (openContainer && openContainer !== _activeTrapContainer) {
            if (!_activeTrapContainer && document.activeElement && document.activeElement !== document.body) {
                _lastTriggerEl = document.activeElement;
            }
            _activeTrapContainer = openContainer;
            setTimeout(() => {
                const list = _getFocusable(openContainer);
                if (list.length > 0 && !openContainer.contains(document.activeElement)) {
                    list[0].focus({ preventScroll: true });
                }
            }, 30);
        } else if (!openContainer && _activeTrapContainer) {
            _activeTrapContainer = null;
            if (_lastTriggerEl && document.contains(_lastTriggerEl)) {
                try { _lastTriggerEl.focus({ preventScroll: true }); } catch (e) {}
            }
            _lastTriggerEl = null;
        }
    }

    function _bindFocusTrapAndDynamicA11y() {
        document.addEventListener('keydown', (e) => {
            const container = _getOpenModalOrDrawer();
            if (!container) return;

            if (e.key === 'Escape') {
                e.preventDefault();
                _closeActiveModalOrDrawer(container);
                setTimeout(syncFocusTrapAndAria, 40);
                return;
            }

            if (e.key === 'Tab') {
                const focusables = _getFocusable(container);
                if (!focusables.length) return;
                const first = focusables[0];
                const last = focusables[focusables.length - 1];
                if (e.shiftKey) {
                    if (document.activeElement === first || !container.contains(document.activeElement)) {
                        e.preventDefault();
                        last.focus();
                    }
                } else {
                    if (document.activeElement === last || !container.contains(document.activeElement)) {
                        e.preventDefault();
                        first.focus();
                    }
                }
            }
        }, true);

        // Make dynamic clickable cards & quiz options keyboard-accessible via Enter / Space
        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            const el = document.activeElement;
            if (!el || el.tagName === 'BUTTON' || el.tagName === 'A' || _isTypingElement(el)) return;
            if (el.getAttribute('role') === 'button' || el.matches('.quiz-option, .mcqs-modern-exam-card, .mcqs-modern-subtopic-card, .mcqs-modern-link-item, .mcqs-crumb-pill, .web-course-drop-item')) {
                e.preventDefault();
                el.click();
            }
        });
    }

    function hydrateInteractiveA11y(root = document) {
        if (!root || !root.querySelectorAll) return;
        const interactiveCards = root.querySelectorAll(
            '.mcqs-modern-exam-card, .mcqs-modern-subtopic-card, .mcqs-modern-link-item, .mcqs-crumb-pill, .mcqs-subfolder-chip, .quiz-option, .web-course-drop-item, .sa-study-row-card, .sa-quick-card, .mw-portal-dir-row, .mw-dir-link, .mw-drawer-item'
        );
        interactiveCards.forEach(el => {
            if (el.tagName === 'BUTTON' || el.tagName === 'A') return;
            if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
            if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
        });
        _injectPcShortcutHint();
    }

    // =========================================================================
    // 8. HAPTIC & WAKE-LOCK EVENT HOOKS
    // =========================================================================
    function _bindHapticsAndLifecycle() {
        document.addEventListener('click', (e) => {
            const t = e.target;
            if (!t || !t.closest) return;

            if (t.closest('.quiz-option, .option-btn, .cbt-option-row, .cbt-opt-btn')) {
                vibrate('tap');
            } else if (t.closest('.mcqs-quiz-nav-btn.nav-submit, #cbtFinalSubmitBtn')) {
                vibrate('submit');
            } else if (t.closest('#mobileAppDock .app-tab, #pcLeftMenuBtn, .mw-menu-btn')) {
                vibrate('tap');
            }
            setTimeout(() => {
                syncFocusTrapAndAria();
                syncWakeLock();
            }, 35);
        }, true);

        // Hook Pomodoro Start / Pause / Reset for Screen Wake Lock
        if (window.McqsStudyPlanner && !window.McqsStudyPlanner.__p4WakeHooked) {
            ['startPomodoro', 'pausePomodoro', 'resetPomodoro', 'finishPomodoroEarly'].forEach(fn => {
                if (typeof window.McqsStudyPlanner[fn] === 'function') {
                    const orig = window.McqsStudyPlanner[fn];
                    window.McqsStudyPlanner[fn] = function(...args) {
                        const out = orig.apply(this, args);
                        setTimeout(syncWakeLock, 20);
                        return out;
                    };
                }
            });
            window.McqsStudyPlanner.__p4WakeHooked = true;
        }

        // Hook Daily Streak Progress for celebratory subtle haptic
        if (typeof window.recordDailyStreakProgress === 'function' && !window.recordDailyStreakProgress.__p4HapticHooked) {
            const origStreak = window.recordDailyStreakProgress;
            const wrappedStreak = function(...args) {
                vibrate('success');
                return origStreak.apply(this, args);
            };
            wrappedStreak.__p4HapticHooked = true;
            window.recordDailyStreakProgress = wrappedStreak;
        }

        // Hook Quiz Render + View Dispatcher
        if (window.McqsViewDispatcher && typeof window.McqsViewDispatcher.register === 'function' && !window._mcqsNativeUxDispatcherBound) {
            window._mcqsNativeUxDispatcherBound = true;
            window.McqsViewDispatcher.register({
                afterRender: () => {
                    requestAnimationFrame(() => {
                        hydrateInteractiveA11y(document);
                        syncWakeLock();
                        syncFocusTrapAndAria();
                        if (_updateAvailable) _renderUpdateToast();
                    });
                }
            });
        }

        if (typeof window.renderQuizInterface === 'function' && !window.renderQuizInterface.__p4Hooked) {
            const origQ = window.renderQuizInterface;
            const wrappedQ = function(...args) {
                const res = origQ.apply(this, args);
                setTimeout(() => {
                    hydrateInteractiveA11y(document);
                    syncWakeLock();
                }, 25);
                return res;
            };
            wrappedQ.__p4Hooked = true;
            window.renderQuizInterface = wrappedQ;
        }
    }

    function _bootAll() {
        _hookViewDispatcherTransition();
        _bindHapticsAndLifecycle();
        hydrateInteractiveA11y(document);
        syncWakeLock();
        syncFocusTrapAndAria();
        _watchServiceWorkerUpdates();
    }

    _bindQuizSwipeNavigation();
    _bindQuizKeyboardShortcuts();
    _bindFocusTrapAndDynamicA11y();

    window.addEventListener('DOMContentLoaded', _bootAll);
    window.addEventListener('load', () => {
        _bootAll();
        setTimeout(() => {
            _bindHapticsAndLifecycle();
            hydrateInteractiveA11y(document);
            syncWakeLock();
        }, 450);
    });
    const onRoute = () => {
        setTimeout(() => {
            hydrateInteractiveA11y(document);
            syncWakeLock();
            syncFocusTrapAndAria();
            if (_updateAvailable) _renderUpdateToast();
        }, 80);
    };
    window.addEventListener('mcqs:routechange', onRoute);
    window.addEventListener('hashchange', onRoute);
    window.addEventListener('popstate', onRoute);

    window.McqsNativeUX = {
        __version: 'P4.1.0',
        vibrate,
        syncWakeLock,
        runViewTransition,
        applyPendingUpdate,
        syncFocusTrapAndAria,
        hydrateInteractiveA11y
    };

    if (document.readyState !== 'loading') {
        _bootAll();
    }
})();