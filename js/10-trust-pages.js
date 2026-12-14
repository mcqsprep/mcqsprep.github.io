// ==========================================
// 10. SEO-INDEXED TRUST, ABOUT & LEGAL PAGES (/about, /privacy-policy, /terms, /contact)
//     Phase 5 — Milestone 5.2 (Lazy-loaded on demand — 0 KB added to homepage/quizzes)
// ==========================================
(function initMcqsTrustPagesV1() {
    if (window.McqsTrustPages && window.McqsTrustPages.__version === '5.2.0') return;

    function _esc(str) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(str);
        return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function _getEmail() {
        return String(window.MCQS_SUPPORT_EMAIL || 'mcqsprepsupport@gmail.com').trim();
    }

    function _getOrigin() {
        return (window.McqsRouter && window.McqsRouter.SITE_ORIGIN) || window.location.origin || 'https://mcqsprep.web.app';
    }

    function _injectCss() {
        if (document.getElementById('mcqs-trust-pages-styles')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-trust-pages-styles';
        st.textContent = `
            #mcqsTrustRoot {
                width: 100%; max-width: 920px; margin: 0 auto; box-sizing: border-box;
                color: var(--text-primary); padding-bottom: 42px;
            }
            .tp-nav-bar {
                display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center;
                gap: 10px; margin-bottom: 16px;
            }
            .tp-tabs { display: flex; flex-wrap: wrap; gap: 7px; }
            .tp-tab {
                padding: 8px 13px; border-radius: 999px; font-size: 12.5px; font-weight: 800;
                border: 1px solid var(--border-strong); background: var(--bg-card); color: var(--text-secondary);
                text-decoration: none; cursor: pointer; transition: 0.16s ease;
            }
            .tp-tab.active {
                background: var(--accent-primary); color: var(--accent-on-primary); border-color: var(--accent-primary);
            }
            .tp-card {
                background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 18px;
                padding: 26px 24px; box-shadow: var(--shadow-card); line-height: 1.72;
            }
            .tp-card h1 { margin: 0 0 8px 0; font-size: clamp(22px, 3vw, 30px); font-weight: 900; line-height: 1.25; color: var(--text-primary); }
            .tp-card h2 { margin: 22px 0 8px 0; font-size: 17px; font-weight: 900; color: var(--accent-primary); }
            .tp-card p { margin: 0 0 12px 0; font-size: 14.5px; color: var(--text-secondary); }
            .tp-card ul { margin: 0 0 14px 0; padding-left: 20px; color: var(--text-secondary); font-size: 14px; }
            .tp-card li { margin-bottom: 6px; }
            .tp-card b, .tp-card strong { color: var(--text-primary); }
            .tp-feature-grid {
                display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
                gap: 12px; margin: 16px 0 20px 0;
            }
            .tp-feature-box {
                background: var(--bg-elevated); border: 1px solid var(--border-subtle);
                border-radius: 14px; padding: 14px 15px;
            }
            .tp-contact-box {
                background: var(--bg-elevated); border: 1.5px solid var(--accent-border);
                border-radius: 14px; padding: 18px; margin: 16px 0;
                display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;
            }
            .tp-btn {
                border-radius: 10px; padding: 9px 15px; font-size: 13px; font-weight: 800;
                cursor: pointer; border: 1px solid var(--border-strong); background: var(--bg-inset);
                color: var(--text-primary); font-family: inherit; text-decoration: none;
                display: inline-flex; align-items: center; gap: 6px;
            }
            .tp-btn-primary {
                background: var(--accent-primary); color: var(--accent-on-primary); border-color: var(--accent-primary);
            }
            @media (max-width: 860px) {
                #mcqsTrustRoot { padding-bottom: 92px; }
                .tp-card { padding: 18px 16px; border-radius: 14px; }
            }
        `;
        document.head.appendChild(st);
    }

    function _renderShell(activePage, breadcrumbLabel, bodyHtml) {
        _injectCss();
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = `Home / ${breadcrumbLabel}`;

        const tabs = [
            { id: 'about', href: '/about', label: 'ℹ️ About Us' },
            { id: 'privacy-policy', href: '/privacy-policy', label: '🔒 Privacy Policy' },
            { id: 'terms', href: '/terms', label: '📜 Terms of Use' },
            { id: 'contact', href: '/contact', label: '✉️ Contact & Support' }
        ];

        const tabsHtml = tabs.map(t => `
            <a href="${t.href}" class="tp-tab ${activePage === t.id ? 'active' : ''}" onclick="event.preventDefault(); if(window.McqsRouter) window.McqsRouter.navigate('${t.href}');">${t.label}</a>
        `).join('');

        mc.innerHTML = `
            <div id="mcqsTrustRoot" class="page-transition">
                <div class="tp-nav-bar">
                    <div class="tp-tabs">${tabsHtml}</div>
                    <button type="button" class="tp-btn" onclick="goHome()">❮ Back to Home</button>
                </div>
                <article class="tp-card">
                    ${bodyHtml}
                </article>
            </div>
        `;
        if (typeof window.__mcqsSyncQuizAndAntiCheatState === 'function') window.__mcqsSyncQuizAndAntiCheatState();
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function _renderAbout() {
        const email = _esc(_getEmail());
        _renderShell('about', 'About MCQsPrep', `
            <span style="display:inline-block; background:var(--accent-soft); color:var(--accent-primary); border:1px solid var(--accent-border); padding:3px 10px; border-radius:999px; font-size:11px; font-weight:900; margin-bottom:10px;">INDIA'S FREE EXAM PREP PLATFORM</span>
            <h1>About MCQsPrep</h1>
            <p><b>MCQsPrep</b> is an independent, free-to-use exam preparation platform built for Indian students preparing for <b>NEET-UG</b>, <b>JEE Main</b>, <b>Class 9–12 Board Exams (CBSE, ICSE &amp; State Boards)</b>, and <b>General Knowledge</b>.</p>
            <p>Our mission is simple: every serious student — regardless of city or coaching budget — deserves high-precision mock tests, authentic NTA exam simulation, smart revision tools, and instant AI doubt resolution completely free of charge.</p>

            <h2>What Makes MCQsPrep Different</h2>
            <div class="tp-feature-grid">
                <div class="tp-feature-box">
                    <div style="font-size:22px; margin-bottom:6px;">🖥️</div>
                    <b style="font-size:14px;">Real NTA CBT Exam Arena</b>
                    <p style="font-size:12.5px; margin:4px 0 0 0;">Timed NEET &amp; JEE mock exams with official 5-color question palette, section switching, numerical input pad &amp; rank estimates.</p>
                </div>
                <div class="tp-feature-box">
                    <div style="font-size:22px; margin-bottom:6px;">🧠</div>
                    <b style="font-size:14px;">Spaced Repetition &amp; 3D Flashcards</b>
                    <p style="font-size:12.5px; margin:4px 0 0 0;">Wrong answers automatically enter a 1 → 3 → 7 → 21 day mastery queue alongside quick NCERT formula flip-cards.</p>
                </div>
                <div class="tp-feature-box">
                    <div style="font-size:22px; margin-bottom:6px;">📥</div>
                    <b style="font-size:14px;">True Offline Chapter Study</b>
                    <p style="font-size:12.5px; margin:4px 0 0 0;">Save chapters and diagrams locally for low-network or travel practice with automatic cloud score sync when back online.</p>
                </div>
                <div class="tp-feature-box">
                    <div style="font-size:22px; margin-bottom:6px;">✨</div>
                    <b style="font-size:14px;">24/7 NCERT AI Tutor</b>
                    <p style="font-size:12.5px; margin:4px 0 0 0;">Snap a photo or type any tough Physics, Chemistry, Biology, or Maths problem for step-by-step explanations with LaTeX math.</p>
                </div>
            </div>

            <h2>Independent Educational Notice</h2>
            <p>MCQsPrep is built and maintained independently by the <b>MCQsPrep Team, India</b>. We are not affiliated with, endorsed by, or officially connected to the National Testing Agency (NTA), NCERT, CBSE, or any government examination authority. All exam names are used strictly for descriptive educational purposes.</p>

            <h2>Reach Out</h2>
            <p>Have syllabus suggestions, question corrections, or feature ideas? Write to us anytime at <b>${email}</b> or visit our <a href="/contact" onclick="event.preventDefault(); window.McqsRouter.navigate('/contact');" style="color:var(--accent-primary); font-weight:800;">Contact &amp; Support</a> page.</p>
        `);
    }

    function _renderPrivacy() {
        const email = _esc(_getEmail());
        const origin = _esc(_getOrigin());
        _renderShell('privacy-policy', 'Privacy Policy', `
            <span style="display:inline-block; background:var(--status-info-bg); color:var(--status-info); border:1px solid var(--status-info-border); padding:3px 10px; border-radius:999px; font-size:11px; font-weight:900; margin-bottom:10px;">LAST UPDATED: DECEMBER 2026</span>
            <h1>Privacy Policy</h1>
            <p>At <b>MCQsPrep</b> (<b>${origin}</b>), protecting student privacy is a core priority. This Privacy Policy explains what information we collect, why we collect it, and how you stay in full control of your data.</p>

            <h2>1. Information We Collect</h2>
            <ul>
                <li><b>Optional Google Sign-In Profile:</b> If you choose to sign in with Google (powered by Firebase Authentication), we receive your display name, email address, and profile photo to sync your progress across devices. You can also browse and practice many sections as a guest without signing in.</li>
                <li><b>Study Progress &amp; Preferences:</b> Quiz scores, accuracy analytics, daily streaks, bookmarks, spaced-repetition (SRS) mistake queues, saved doubt diary notes, and your selected target exam goal.</li>
                <li><b>Optional Push Notification Tokens:</b> Only if you explicitly turn ON Study Push Reminders, we store a Firebase Cloud Messaging (FCM) device token and basic device label (e.g., Android PWA / Windows Chrome) so scheduled 7:00 AM Daily Quiz &amp; 8:30 PM Streak Saver alerts can reach your devices.</li>
                <li><b>AI Tutor Queries &amp; Uploaded Question Photos:</b> Text or cropped textbook photos you submit to the AI Tutor are sent securely to our AI backend solely to generate your educational explanation.</li>
                <li><b>Anonymous Stability Telemetry:</b> If a technical JavaScript error occurs, we log the error message, page route, and browser type (without passwords or private notes) to fix bugs rapidly.</li>
            </ul>

            <h2>2. How We Use Your Data</h2>
            <ul>
                <li>To sync your scores, streaks, bookmarks, CBT mock history, and target exam countdown across your phone and PC.</li>
                <li>To display optional All-India Leaderboard rankings (using your display name and exam score).</li>
                <li>To deliver opt-in study reminders and resolve mistakes you report.</li>
                <li><b>We NEVER sell, rent, or trade student personal data or email addresses to third-party marketers or coaching institutes.</b></li>
            </ul>

            <h2>3. Local Device Storage &amp; Offline Caching</h2>
            <p>MCQsPrep uses browser <b>LocalStorage</b>, <b>IndexedDB</b>, and a <b>Service Worker cache</b> to load chapters instantaneously and enable offline practice without internet. You can clear offline chapters anytime from <b>Offline Chapters → Clear All</b>.</p>

            <h2>4. Third-Party Infrastructure Providers</h2>
            <p>We rely on trusted industry infrastructure solely to operate the service: <b>Google Firebase</b> (Authentication, Firestore Database, Hosting, Cloud Messaging) and <b>Cloudflare Workers</b> (secure AI Tutor gateway &amp; scheduled push delivery).</p>

            <h2>5. Your Control &amp; Account Deletion Rights</h2>
            <p>You can disconnect push notifications on any device in 1 tap from <b>Push Reminders</b>, sign out anytime, or request permanent deletion of your MCQsPrep account and associated cloud progress by emailing <b>${email}</b> from your signed-in Google email address. Deletion requests are completed within 7 business days.</p>

            <h2>6. Contact for Privacy Questions</h2>
            <p>If you have any questions about this Privacy Policy, email us at <b>${email}</b>.</p>
        `);
    }

    function _renderTerms() {
        const email = _esc(_getEmail());
        _renderShell('terms', 'Terms of Use', `
            <span style="display:inline-block; background:var(--status-warning-bg); color:var(--status-warning); border:1px solid var(--status-warning-border); padding:3px 10px; border-radius:999px; font-size:11px; font-weight:900; margin-bottom:10px;">EFFECTIVE: DECEMBER 2026</span>
            <h1>Terms of Use</h1>
            <p>Welcome to <b>MCQsPrep</b>. By accessing or using our website or installed Progressive Web App (PWA), you agree to these Terms of Use.</p>

            <h2>1. Educational Purpose &amp; Content Accuracy</h2>
            <p>MCQsPrep provides practice MCQs, simulated NTA CBT tests, NCERT-aligned flashcards, study PDFs, and AI-assisted explanations strictly for self-study and exam preparation. While we continuously verify questions and promptly review student error reports, MCQsPrep does not guarantee 100% error-free content or specific exam ranks. Students should always cross-check critical concepts with official NCERT textbooks and official exam agency bulletins.</p>

            <h2>2. AI Tutor Disclaimer</h2>
            <p>The integrated 24/7 AI Tutor uses automated language models to explain concepts and solve textbook problems. Automated AI explanations can occasionally contain mistakes; please verify important formulas and numerical steps against standard textbooks.</p>

            <h2>3. Fair Use &amp; Account Conduct</h2>
            <ul>
                <li>Do not attempt to automate, scrape, spam, or manipulate leaderboard scores, feedback ratings, or AI Tutor quotas.</li>
                <li>Do not upload illegal, abusive, or non-educational content through the AI Tutor or report forms.</li>
                <li>We reserve the right to reset manipulated leaderboard entries or restrict abusive accounts to keep rankings fair for honest students.</li>
            </ul>

            <h2>4. Independent Platform Disclaimer</h2>
            <p>MCQsPrep is an independent educational platform and is not officially affiliated with NTA, NEET, JEE, NCERT, CBSE, ICSE, or any state examination board. All trademarks and official exam names belong to their respective authorities.</p>

            <h2>5. Intellectual Property &amp; Copyright Concerns</h2>
            <p>Platform code, UI design, custom mock sets, and curated study workflows belong to MCQsPrep. If you are a copyright holder and believe any uploaded study material requires attribution or removal, please contact us at <b>${email}</b> with details and we will respond promptly.</p>

            <h2>6. Updates to These Terms</h2>
            <p>We may update these terms as new features launch. Continued use of MCQsPrep after updates indicates acceptance of the revised terms.</p>
        `);
    }

    function _renderContact() {
        const email = _getEmail();
        const safeEmail = _esc(email);
        const safeJsEmail = email.replace(/'/g, "\\'");
        _renderShell('contact', 'Contact & Support', `
            <span style="display:inline-block; background:var(--status-success-bg); color:var(--status-success); border:1px solid var(--status-success-border); padding:3px 10px; border-radius:999px; font-size:11px; font-weight:900; margin-bottom:10px;">WE READ EVERY MESSAGE</span>
            <h1>Contact &amp; Student Support</h1>
            <p>Need help with your account, spotted a typo in a question, want to request a specific chapter/exam, or have a copyright/privacy inquiry? Reach us directly using the options below.</p>

            <div class="tp-contact-box">
                <div>
                    <div style="font-size:11px; font-weight:900; color:var(--text-secondary); text-transform:uppercase; letter-spacing:0.6px;">Official Support Email</div>
                    <div style="font-size:18px; font-weight:900; color:var(--accent-primary); margin-top:2px; word-break:break-all;">${safeEmail}</div>
                    <div style="font-size:12px; color:var(--text-secondary); margin-top:3px;">Typical response time: 24–48 hours (MCQsPrep Team, India)</div>
                </div>
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                    <a href="mailto:${safeEmail}?subject=MCQsPrep%20Support" class="tp-btn tp-btn-primary">✉️ Send Email</a>
                    <button type="button" class="tp-btn" onclick="window.McqsTrustPages.copyEmail('${safeJsEmail}')">📋 Copy Email</button>
                </div>
            </div>

            <h2>Fastest Way to Get Help Inside MCQsPrep</h2>
            <div class="tp-feature-grid">
                <div class="tp-feature-box">
                    <div style="font-size:20px; margin-bottom:5px;">🚨</div>
                    <b style="font-size:14px;">Found a Wrong Answer?</b>
                    <p style="font-size:12.5px; margin:4px 0 10px 0;">Tap the <b>Report Mistake</b> button directly inside any MCQ review screen — it attaches the exact Question ID so our team fixes it fast.</p>
                    <button type="button" class="tp-btn" style="font-size:12px; padding:6px 11px;" onclick="if(typeof openUserReportsModal==='function') openUserReportsModal();">View My Reports</button>
                </div>
                <div class="tp-feature-box">
                    <div style="font-size:20px; margin-bottom:5px;">⭐</div>
                    <b style="font-size:14px;">Suggest a Feature or Chapter</b>
                    <p style="font-size:12.5px; margin:4px 0 10px 0;">Share feedback or tell us which NEET/JEE/Board chapter you want uploaded next using our in-app feedback box.</p>
                    <button type="button" class="tp-btn" style="font-size:12px; padding:6px 11px;" onclick="if(typeof openFeedbackModal==='function') openFeedbackModal();">Open Feedback Box</button>
                </div>
                <div class="tp-feature-box">
                    <div style="font-size:20px; margin-bottom:5px;">🔒</div>
                    <b style="font-size:14px;">Account / Data Deletion</b>
                    <p style="font-size:12.5px; margin:4px 0 10px 0;">Send an email to <b>${safeEmail}</b> with subject <i>"Delete My Account"</i> from your signed-in Google email.</p>
                    <a href="/privacy-policy" class="tp-btn" style="font-size:12px; padding:6px 11px;" onclick="event.preventDefault(); window.McqsRouter.navigate('/privacy-policy');">Read Privacy Policy</a>
                </div>
            </div>
        `);
    }

    function copyEmail(emailStr) {
        try {
            navigator.clipboard.writeText(emailStr).then(() => {
                if (typeof showNotification === 'function') showNotification('📋 Support email copied: ' + emailStr);
            }).catch(() => {
                if (typeof showNotification === 'function') showNotification('✉️ Email: ' + emailStr);
            });
        } catch (e) {
            if (typeof showNotification === 'function') showNotification('✉️ Email: ' + emailStr);
        }
    }

    function mountRoute(page) {
        if (page === 'privacy-policy') _renderPrivacy();
        else if (page === 'terms') _renderTerms();
        else if (page === 'contact') _renderContact();
        else _renderAbout();
    }

    window.McqsTrustPages = {
        __version: '5.2.0',
        mountRoute,
        copyEmail
    };
})();