// ==========================================
// 10. SEO-INDEXED TRUST, ABOUT & FUTURE-PROOF LEGAL CENTER
//     Routes: /about, /privacy-policy, /terms, /contact
//     Phase 5.2 (v5.2.1) — Lazy-loaded on demand (0 KB on homepage/quizzes)
// ==========================================
(function initMcqsTrustPagesV2() {
    if (window.McqsTrustPages && window.McqsTrustPages.__version === '5.2.1') return;

    function _esc(str) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(str);
        return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _getEmail() {
        return String(window.MCQS_SUPPORT_EMAIL || 'mcqsprepsupport@gmail.com').trim();
    }

    function _getOrigin() {
        return (window.McqsRouter && window.McqsRouter.SITE_ORIGIN) || window.location.origin || 'https://mcqsprep.web.app';
    }

    function _injectCss() {
        const old = document.getElementById('mcqs-trust-pages-styles');
        if (old) old.remove();
        const st = document.createElement('style');
        st.id = 'mcqs-trust-pages-styles';
        st.textContent = `
            #mcqsTrustRoot {
                width: 100%; max-width: 940px; margin: 0 auto; box-sizing: border-box;
                color: var(--text-primary); padding: 4px 0 48px 0;
            }
            .tp-topbar {
                display: flex; justify-content: space-between; align-items: center; gap: 10px;
                margin-bottom: 12px;
            }
            .tp-back-btn {
                display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px;
                border-radius: 10px; border: 1px solid var(--border-strong); background: var(--bg-card);
                color: var(--text-primary); font-size: 12.5px; font-weight: 800; cursor: pointer;
                font-family: inherit; transition: 0.15s ease;
            }
            .tp-back-btn:hover { border-color: var(--accent-primary); color: var(--accent-primary); }
            .tp-center-tag {
                font-size: 11px; font-weight: 900; letter-spacing: 0.6px; text-transform: uppercase;
                color: var(--text-secondary); padding: 5px 10px; border-radius: 999px;
                background: var(--bg-elevated); border: 1px solid var(--border-subtle);
            }

            /* Symmetrical 4-col desktop / 2x2 mobile segmented switcher */
            .tp-tabs-grid {
                display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px;
                background: var(--bg-elevated); border: 1px solid var(--border-subtle);
                border-radius: 14px; padding: 6px; margin-bottom: 16px;
            }
            .tp-tab-item {
                display: flex; align-items: center; justify-content: center; gap: 6px;
                padding: 10px 8px; border-radius: 10px; font-size: 12.5px; font-weight: 800;
                color: var(--text-secondary); text-decoration: none; text-align: center;
                border: 1px solid transparent; transition: 0.16s ease; white-space: nowrap;
            }
            .tp-tab-item:hover { color: var(--text-primary); background: var(--bg-card); }
            .tp-tab-item.active {
                background: var(--accent-primary); color: var(--accent-on-primary);
                box-shadow: 0 4px 14px var(--accent-glow);
            }

            .tp-shell-card {
                background: var(--bg-card); border: 1px solid var(--border-subtle);
                border-radius: 20px; overflow: hidden; box-shadow: var(--shadow-card);
            }
            .tp-hero {
                padding: 24px 24px 20px 24px;
                border-bottom: 1px solid var(--border-subtle);
                background: var(--bg-elevated);
            }
            :root[data-theme="dark"] .tp-hero {
                background: linear-gradient(145deg, rgba(253,184,19,0.10) 0%, #0d1527 60%, rgba(56,189,248,0.09) 100%);
            }
            :root[data-theme="light"] .tp-hero,
            body.mcqs-mobile-web-mode .tp-hero {
                background: linear-gradient(145deg, #eff6ff 0%, #ffffff 60%, #f8fafc 100%) !important;
            }
            .tp-eyebrow {
                display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px;
                border-radius: 999px; font-size: 10.5px; font-weight: 900; letter-spacing: 0.5px;
                text-transform: uppercase; background: var(--accent-soft); color: var(--accent-primary);
                border: 1px solid var(--accent-border); margin-bottom: 10px;
            }
            .tp-hero h1 {
                margin: 0 0 8px 0; font-size: clamp(22px, 3vw, 30px); font-weight: 900;
                line-height: 1.22; color: var(--text-primary);
            }
            .tp-hero-sub {
                margin: 0; font-size: 14px; line-height: 1.65; color: var(--text-secondary);
            }
            .tp-meta-strip {
                display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px;
            }
            .tp-meta-pill {
                font-size: 11px; font-weight: 800; color: var(--text-secondary);
                background: var(--bg-card); border: 1px solid var(--border-subtle);
                padding: 4px 10px; border-radius: 8px;
            }

            .tp-toc-bar {
                display: flex; flex-wrap: wrap; gap: 6px; padding: 12px 24px;
                border-bottom: 1px solid var(--border-subtle); background: var(--bg-card);
            }
            .tp-toc-chip {
                padding: 5px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 800;
                background: var(--bg-elevated); border: 1px solid var(--border-subtle);
                color: var(--text-secondary); cursor: pointer; font-family: inherit; transition: 0.14s ease;
            }
            .tp-toc-chip:hover { border-color: var(--accent-primary); color: var(--accent-primary); }

            .tp-body { padding: 22px 24px 28px 24px; display: flex; flex-direction: column; gap: 14px; }
            .tp-section {
                background: var(--bg-elevated); border: 1px solid var(--border-subtle);
                border-radius: 14px; padding: 16px 18px; scroll-margin-top: 84px;
            }
            .tp-section-head {
                display: flex; align-items: center; gap: 10px; margin-bottom: 8px;
            }
            .tp-num {
                display: inline-flex; align-items: center; justify-content: center;
                min-width: 28px; height: 26px; padding: 0 6px; border-radius: 8px;
                background: var(--accent-soft); color: var(--accent-primary);
                border: 1px solid var(--accent-border); font-size: 11.5px; font-weight: 900; flex-shrink: 0;
            }
            .tp-section h2 {
                margin: 0; font-size: 15.5px; font-weight: 900; color: var(--text-primary); line-height: 1.3;
            }
            .tp-section p {
                margin: 0 0 9px 0; font-size: 13.8px; line-height: 1.68; color: var(--text-secondary);
            }
            .tp-section p:last-child, .tp-section ul:last-child { margin-bottom: 0; }
            .tp-section ul {
                margin: 4px 0 10px 0; padding-left: 18px; color: var(--text-secondary); font-size: 13.6px; line-height: 1.65;
            }
            .tp-section li { margin-bottom: 6px; }
            .tp-section b, .tp-section strong { color: var(--text-primary); }

            .tp-callout {
                border-radius: 12px; padding: 13px 15px; font-size: 13px; line-height: 1.6;
                background: var(--status-info-bg); border: 1px solid var(--status-info-border);
                border-left: 4px solid var(--status-info); color: var(--text-primary);
            }
            .tp-callout.warn {
                background: var(--status-warning-bg); border-color: var(--status-warning-border);
                border-left-color: var(--status-warning);
            }
            .tp-callout.success {
                background: var(--status-success-bg); border-color: var(--status-success-border);
                border-left-color: var(--status-success);
            }

            .tp-grid-2 {
                display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px;
            }
            .tp-mini-card {
                background: var(--bg-card); border: 1px solid var(--border-subtle);
                border-radius: 13px; padding: 14px 15px; display: flex; flex-direction: column; gap: 5px;
            }
            .tp-btn {
                border-radius: 10px; padding: 9px 15px; font-size: 12.5px; font-weight: 800;
                cursor: pointer; border: 1px solid var(--border-strong); background: var(--bg-card);
                color: var(--text-primary); font-family: inherit; text-decoration: none;
                display: inline-flex; align-items: center; justify-content: center; gap: 6px; transition: 0.15s ease;
            }
            .tp-btn:hover { transform: translateY(-1px); border-color: var(--accent-primary); }
            .tp-btn-primary {
                background: var(--accent-primary); color: var(--accent-on-primary); border-color: var(--accent-primary);
                box-shadow: 0 4px 14px var(--accent-glow);
            }
            .tp-select {
                width: 100%; padding: 10px 12px; border-radius: 10px; font-size: 13px; font-weight: 700;
                border: 1px solid var(--border-strong); background: var(--bg-card); color: var(--text-primary);
                font-family: inherit; box-sizing: border-box;
            }

            .tp-bottom-bar {
                display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;
                padding: 14px 24px; border-top: 1px solid var(--border-subtle); background: var(--bg-elevated);
                font-size: 12px; color: var(--text-secondary);
            }

            @media (max-width: 680px) {
                #mcqsTrustRoot { padding-bottom: 94px; }
                .tp-tabs-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; padding: 5px; }
                .tp-tab-item { padding: 9px 6px; font-size: 12px; }
                .tp-hero { padding: 18px 16px 16px 16px; }
                .tp-toc-bar { padding: 10px 16px; }
                .tp-body { padding: 16px; gap: 12px; }
                .tp-section { padding: 14px; }
                .tp-grid-2 { grid-template-columns: 1fr; }
                .tp-bottom-bar { padding: 12px 16px; }
            }
        `;
        document.head.appendChild(st);
    }

    function _scrollToSec(id) {
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function _renderShell(activePage, breadcrumbLabel, heroHtml, tocItems, bodyHtml) {
        _injectCss();
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = `Home / ${breadcrumbLabel}`;

        const tabs = [
            { id: 'about', href: '/about', label: 'ℹ️ About Us' },
            { id: 'privacy-policy', href: '/privacy-policy', label: '🔒 Privacy' },
            { id: 'terms', href: '/terms', label: '📜 Terms' },
            { id: 'contact', href: '/contact', label: '✉️ Contact' }
        ];

        const tabsHtml = tabs.map(t => `
            <a href="${t.href}" class="tp-tab-item ${activePage === t.id ? 'active' : ''}" onclick="event.preventDefault(); if(window.McqsRouter) window.McqsRouter.navigate('${t.href}');">${t.label}</a>
        `).join('');

        const tocHtml = (Array.isArray(tocItems) && tocItems.length > 0) ? `
            <nav class="tp-toc-bar" aria-label="Section Quick Jump">
                ${tocItems.map(item => `<button type="button" class="tp-toc-chip" onclick="window.McqsTrustPages.scrollTo('${item.id}')">${_esc(item.label)}</button>`).join('')}
            </nav>
        ` : '';

        const email = _esc(_getEmail());

        mc.innerHTML = `
            <div id="mcqsTrustRoot" class="page-transition">
                <div class="tp-topbar">
                    <button type="button" class="tp-back-btn" onclick="goHome()">❮ Back to Home</button>
                    <span class="tp-center-tag">🛡️ Trust &amp; Legal Center</span>
                </div>

                <div class="tp-tabs-grid" role="tablist">${tabsHtml}</div>

                <article class="tp-shell-card">
                    <header class="tp-hero">${heroHtml}</header>
                    ${tocHtml}
                    <div class="tp-body">${bodyHtml}</div>
                    <footer class="tp-bottom-bar">
                        <span>Questions about this page? Contact <b>${email}</b></span>
                        <span>MCQsPrep • Independent Educational Platform (India)</span>
                    </footer>
                </article>
            </div>
        `;
        if (typeof window.__mcqsSyncQuizAndAntiCheatState === 'function') window.__mcqsSyncQuizAndAntiCheatState();
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // ==========================================
    // 1. ABOUT US (/about)
    // ==========================================
    function _renderAbout() {
        const email = _esc(_getEmail());
        const hero = `
            <div class="tp-eyebrow">🇮🇳 India's Free Exam Prep Suite</div>
            <h1>About MCQsPrep</h1>
            <p class="tp-hero-sub">
                An independent, student-first online practice and testing platform built for aspirants preparing for <b>NEET-UG</b>, <b>JEE Main</b>, <b>Class 9–12 Boards (CBSE, ICSE &amp; State Boards)</b>, and <b>General Knowledge</b>.
            </p>
            <div class="tp-meta-strip">
                <span class="tp-meta-pill">🎯 100% Free Core Practice</span>
                <span class="tp-meta-pill">📚 Actively Expanding Syllabus</span>
                <span class="tp-meta-pill">📱 Web + Installable PWA App</span>
            </div>
        `;

        const body = `
            <section class="tp-section">
                <div class="tp-section-head"><span class="tp-num">01</span><h2>Our Mission</h2></div>
                <p>Quality exam testing shouldn't depend on city or coaching fees. <b>MCQsPrep</b> is engineered to give every serious student across India access to authentic exam-pattern mock tests, deep performance diagnostics, spaced-repetition mistake tracking, and instant AI doubt guidance — fast, distraction-free, and accessible even on low-end phones or weak mobile networks.</p>
            </section>

            <section class="tp-section">
                <div class="tp-section-head"><span class="tp-num">02</span><h2>Core Platform Capabilities</h2></div>
                <div class="tp-grid-2" style="margin-top:10px;">
                    <div class="tp-mini-card">
                        <div style="font-size:20px;">🖥️</div>
                        <b style="font-size:14px;">Real NTA CBT Exam Arena</b>
                        <p style="font-size:12.5px; margin:0;">Timed NEET &amp; JEE exam simulation with official 5-color question palette, section navigation, numerical input pad &amp; All-India rank estimates.</p>
                    </div>
                    <div class="tp-mini-card">
                        <div style="font-size:20px;">🧠</div>
                        <b style="font-size:14px;">Smart SRS Revision &amp; 3D Flashcards</b>
                        <p style="font-size:12.5px; margin:0;">Missed questions enter an automatic 1 → 3 → 7 → 21 day spaced-repetition mastery schedule alongside quick NCERT formula flip-cards.</p>
                    </div>
                    <div class="tp-mini-card">
                        <div style="font-size:20px;">📥</div>
                        <b style="font-size:14px;">True Offline Chapter Study</b>
                        <p style="font-size:12.5px; margin:0;">Save chapters and diagrams locally to practice during travel or low-network hours, with automatic score &amp; streak sync when back online.</p>
                    </div>
                    <div class="tp-mini-card">
                        <div style="font-size:20px;">✨</div>
                        <b style="font-size:14px;">24/7 NCERT AI Tutor &amp; Analytics</b>
                        <p style="font-size:12.5px; margin:0;">Upload textbook photos or type doubts for step-by-step LaTeX math solutions, paired with subject-wise accuracy and speed diagnostics.</p>
                    </div>
                </div>
            </section>

            <section class="tp-section">
                <div class="tp-section-head"><span class="tp-num">03</span><h2>Continuous Growth &amp; Transparency</h2></div>
                <p>MCQsPrep is actively growing every week — new chapters, previous year questions (PYQs), NCERT materials, and analytics tools are continuously added and reviewed based on student feedback and question reports.</p>
                <div class="tp-callout warn" style="margin-top:10px;">
                    <b>Independent Platform Notice:</b> MCQsPrep is operated independently by the <b>MCQsPrep Team, India</b>. We are <b>not affiliated with, endorsed by, or connected to</b> the National Testing Agency (NTA), NCERT, CBSE, ICSE, or any central or state examination board. All exam names are used strictly to describe syllabus alignment.
                </div>
            </section>

            <section class="tp-section">
                <div class="tp-section-head"><span class="tp-num">04</span><h2>Connect With Us</h2></div>
                <p>Have a chapter request, spotted an error, or want to share suggestions? Write to <b>${email}</b> or use our dedicated <a href="/contact" onclick="event.preventDefault(); window.McqsRouter.navigate('/contact');" style="color:var(--accent-primary); font-weight:800;">Contact &amp; Support</a> page.</p>
            </section>
        `;

        _renderShell('about', 'About Us', hero, [], body);
    }

    // ==========================================
    // 2. PRIVACY POLICY (/privacy-policy) — FUTURE-PROOF (DPDP, PLAY STORE, ADSENSE)
    // ==========================================
    function _renderPrivacy() {
        const email = _esc(_getEmail());
        const origin = _esc(_getOrigin());
        const hero = `
            <div class="tp-eyebrow">🔒 Privacy &amp; Data Safety</div>
            <h1>Privacy Policy</h1>
            <p class="tp-hero-sub">
                Clear, transparent rules on how <b>MCQsPrep</b> (<b>${origin}</b>) collects, protects, stores, and deletes your information across our website, Progressive Web App (PWA), and future mobile apps.
            </p>
            <div class="tp-meta-strip">
                <span class="tp-meta-pill">📅 Last Updated: December 2026</span>
                <span class="tp-meta-pill">🇮🇳 DPDP Act &amp; IT Rules Ready</span>
                <span class="tp-meta-pill">🚫 Zero Data Selling</span>
            </div>
        `;

        const toc = [
            { id: 'pp-collect', label: '01 Data Collected' },
            { id: 'pp-use', label: '02 How We Use It' },
            { id: 'pp-storage', label: '03 Cookies & Offline' },
            { id: 'pp-third', label: '04 Third-Party Services' },
            { id: 'pp-youth', label: '05 Student & Minor Safety' },
            { id: 'pp-rights', label: '06 Deletion & Rights' },
            { id: 'pp-grievance', label: '07 Grievance Officer' }
        ];

        const body = `
            <div class="tp-callout success">
                <b>Plain-English Summary:</b> You can browse and practice without signing in. If you sign in with Google, we only store your name, email, photo, and study progress to sync your scores and streaks. <b>We never sell or rent student data to coaching centers, marketers, or data brokers.</b>
            </div>

            <section class="tp-section" id="pp-collect">
                <div class="tp-section-head"><span class="tp-num">01</span><h2>Information We Collect</h2></div>
                <ul>
                    <li><b>Account Information (Optional Google Sign-In):</b> When you choose to sign in via Google (Firebase Authentication), we receive your display name, email address, unique user ID (UID), and profile picture URL. We never see or store your Google password.</li>
                    <li><b>Learning &amp; Performance Data:</b> Quiz scores, attempted question IDs, accuracy statistics, time spent per question, daily practice streaks, saved bookmarks, personal doubt diary entries, SRS revision boxes, and your selected Target Exam goal.</li>
                    <li><b>Opt-In Push Notification Tokens:</b> Only if you explicitly turn ON Push Reminders, we store a Firebase Cloud Messaging (FCM) device token and a basic browser/OS label (e.g., <i>Android App</i> or <i>Windows Chrome</i>) to deliver your scheduled study alerts.</li>
                    <li><b>AI Tutor Submissions:</b> Text queries or cropped textbook photos you voluntarily submit to the AI Tutor are processed transiently to generate educational explanations. Please avoid uploading personal IDs, phone numbers, or sensitive personal photos.</li>
                    <li><b>Diagnostics &amp; Crash Telemetry:</b> When an unexpected technical error occurs, we automatically record the error message, page route, app version, and browser user-agent string (without private notes or credentials) to fix bugs quickly.</li>
                    <li><b>Voluntary Communications:</b> Information you provide when reporting a question mistake, submitting a platform rating/feedback, or emailing <b>${email}</b>.</li>
                </ul>
            </section>

            <section class="tp-section" id="pp-use">
                <div class="tp-section-head"><span class="tp-num">02</span><h2>How We Use Your Information</h2></div>
                <ul>
                    <li>To provide, maintain, and synchronize your exam progress, mock tests, streaks, and preferences across all your devices.</li>
                    <li>To calculate and display optional All-India Leaderboard rankings (showing your display name and exam score).</li>
                    <li>To send opt-in study reminders, in-app announcements, and updates when questions you reported are fixed.</li>
                    <li>To monitor platform reliability, prevent abuse or leaderboard manipulation, and improve syllabus coverage.</li>
                </ul>
            </section>

            <section class="tp-section" id="pp-storage">
                <div class="tp-section-head"><span class="tp-num">03</span><h2>Local Storage, Offline Cache &amp; Future Advertising/Cookies</h2></div>
                <p><b>Essential Device Storage:</b> MCQsPrep uses browser <b>LocalStorage</b>, <b>IndexedDB</b>, and a <b>Service Worker cache</b> to deliver fast page loads, retain your dark/light mode, and allow offline chapter practice without internet. You can clear downloaded offline chapters anytime from <b>Offline Chapters → Clear All</b>.</p>
                <p><b>Analytics &amp; Advertising Notice (Future-Proof):</b> To keep MCQsPrep free as traffic grows, we may in the future integrate privacy-respecting analytics or third-party ad networks (such as Google AdSense). If advertising cookies are introduced, third-party vendors may use cookies to serve relevant ads based on prior visits; users will be able to opt out of personalized advertising through Google Ads Settings or browser cookie controls, and this policy will be updated accordingly.</p>
            </section>

            <section class="tp-section" id="pp-third">
                <div class="tp-section-head"><span class="tp-num">04</span><h2>Trusted Infrastructure &amp; Third-Party Processors</h2></div>
                <p>We do not sell personal data. We share data strictly with essential cloud providers needed to run MCQsPrep securely:</p>
                <ul>
                    <li><b>Google Firebase</b> (Authentication, Cloud Firestore Database, Hosting, Cloud Messaging) — encrypted in transit via HTTPS/TLS.</li>
                    <li><b>Cloudflare Workers</b> — secure API gateway for authenticated AI Tutor requests and scheduled push notification delivery.</li>
                    <li><b>Cloudinary &amp; Public CDNs</b> — delivery of educational diagrams, mathematical rendering libraries (KaTeX), and static assets.</li>
                </ul>
            </section>

            <section class="tp-section" id="pp-youth">
                <div class="tp-section-head"><span class="tp-num">05</span><h2>Student &amp; Minor Privacy (Under-18 Protection)</h2></div>
                <p>Because MCQsPrep serves school and competitive exam students (including Class 9–12 learners under age 18), we minimize data collection to strictly educational fields, avoid invasive behavioral profiling, and do not knowingly collect unnecessary personal information from children under 13 without parental/guardian consent. Parents or guardians may contact <b>${email}</b> at any time to review or delete a minor's account data in accordance with India's <b>Digital Personal Data Protection (DPDP) Act, 2023</b>.</p>
            </section>

            <section class="tp-section" id="pp-rights">
                <div class="tp-section-head"><span class="tp-num">06</span><h2>Your Control, Data Retention &amp; Account Deletion</h2></div>
                <p>You remain in control of your data at all times:</p>
                <ul>
                    <li><b>Push Alerts:</b> Disconnect any individual phone or PC in 1 tap under <b>Push Reminders → Connected Devices</b>.</li>
                    <li><b>Offline &amp; Browser Data:</b> Clear offline chapters inside the app or clear site storage in your browser settings.</li>
                    <li><b>Permanent Account &amp; Cloud Data Deletion:</b> Email <b>${email}</b> from your signed-in Google email address with the subject <i>"Account Deletion Request"</i>. We will verify ownership and permanently delete your profile, saved progress, push tokens, and leaderboard entries within <b>7 business days</b> (excluding minimal anonymized aggregate counters required for system stability).</li>
                </ul>
            </section>

            <section class="tp-section" id="pp-grievance">
                <div class="tp-section-head"><span class="tp-num">07</span><h2>Grievance Officer &amp; Policy Updates</h2></div>
                <p>In accordance with the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021 (India), any privacy complaint, data correction request, or grievance may be addressed to:</p>
                <p><b>Grievance &amp; Privacy Desk:</b> MCQsPrep Support Team, India<br><b>Email:</b> ${email} • <b>Response Target:</b> Within 48 hours (resolution within 15 days).</p>
                <p>We may revise this Privacy Policy as new features (such as Android Play Store apps, live tests, or new learning tools) are added. The updated date at the top of this page always reflects the latest version.</p>
            </section>
        `;

        _renderShell('privacy-policy', 'Privacy Policy', hero, toc, body);
    }

    // ==========================================
    // 3. TERMS OF USE (/terms) — FUTURE-PROOF
    // ==========================================
    function _renderTerms() {
        const email = _esc(_getEmail());
        const hero = `
            <div class="tp-eyebrow">📜 Legal Terms &amp; Disclaimers</div>
            <h1>Terms of Use</h1>
            <p class="tp-hero-sub">
                Please read these Terms of Use carefully before using the MCQsPrep website, Progressive Web App (PWA), or future mobile applications. By accessing MCQsPrep, you agree to these terms.
            </p>
            <div class="tp-meta-strip">
                <span class="tp-meta-pill">📅 Effective: December 2026</span>
                <span class="tp-meta-pill">⚖️ Jurisdiction: India</span>
                <span class="tp-meta-pill">🎓 Self-Study Educational Use</span>
            </div>
        `;

        const toc = [
            { id: 'tm-use', label: '01 Eligibility & Access' },
            { id: 'tm-accuracy', label: '02 Content & AI Disclaimer' },
            { id: 'tm-nonaffil', label: '03 Non-Affiliation' },
            { id: 'tm-conduct', label: '04 Fair Play Rules' },
            { id: 'tm-pricing', label: '05 Free & Future Plans' },
            { id: 'tm-ip', label: '06 Copyright / DMCA' },
            { id: 'tm-law', label: '07 Liability & Law' }
        ];

        const body = `
            <section class="tp-section" id="tm-use">
                <div class="tp-section-head"><span class="tp-num">01</span><h2>Eligibility &amp; Permitted Educational Use</h2></div>
                <p>MCQsPrep grants you a personal, non-exclusive, non-transferable, revocable license to access our practice questions, mock tests, flashcards, study materials, and analytics strictly for non-commercial personal study. If you are under 18 years of age, you confirm that you are using MCQsPrep with the consent and guidance of a parent or legal guardian.</p>
            </section>

            <section class="tp-section" id="tm-accuracy">
                <div class="tp-section-head"><span class="tp-num">02</span><h2>Educational Accuracy, Ongoing Updates &amp; AI Tutor Disclaimer</h2></div>
                <p><b>Content Updates:</b> MCQsPrep is an actively growing platform where chapters, PYQs, and features are continuously uploaded, revised, and improved. While we strive for high academic accuracy and review student-submitted mistake reports promptly, we cannot guarantee that every question, answer key, or rank estimate is 100% error-free or guarantees specific examination scores.</p>
                <div class="tp-callout warn" style="margin-top:8px;">
                    <b>AI Tutor Automated Output Notice:</b> The 24/7 AI Tutor uses automated AI models to explain concepts and solve textbook problems. AI responses may occasionally contain calculation slips or conceptual inaccuracies. Always verify important formulas, exceptions, and medical/scientific facts against official NCERT textbooks and authorized exam syllabi.
                </div>
            </section>

            <section class="tp-section" id="tm-nonaffil">
                <div class="tp-section-head"><span class="tp-num">03</span><h2>Independent Platform &amp; Non-Affiliation Disclaimer</h2></div>
                <p>MCQsPrep is an independent private educational initiative and is <b>not affiliated with, sponsored by, or officially endorsed by</b> the National Testing Agency (NTA), NEET-UG, JEE Main/Advanced, NCERT, CBSE, ICSE, SEBA, AHSEC, or any central/state government body. All exam names, acronyms, and syllabus references belong to their respective authorities and are used purely for descriptive educational identification.</p>
            </section>

            <section class="tp-section" id="tm-conduct">
                <div class="tp-section-head"><span class="tp-num">04</span><h2>Fair Use &amp; Account Conduct</h2></div>
                <p>To keep MCQsPrep fast, free, and fair for genuine students, you agree NOT to:</p>
                <ul>
                    <li>Use bots, automated scrapers, scripts, or bulk-download tools to copy our question bank, packs, or user interfaces.</li>
                    <li>Manipulate leaderboard scores, streaks, platform ratings, or bypass AI Tutor daily usage quotas.</li>
                    <li>Upload abusive, unlawful, harmful, or non-educational content through the AI Tutor, feedback, or report tools.</li>
                    <li>Attempt unauthorized access to administrative panels, databases, or security endpoints.</li>
                </ul>
                <p>We reserve the right to reset tampered scores, limit abusive traffic, or suspend accounts violating these fair-play rules without prior notice.</p>
            </section>

            <section class="tp-section" id="tm-pricing">
                <div class="tp-section-head"><span class="tp-num">05</span><h2>Free Access &amp; Future Optional Paid Features</h2></div>
                <p>Core MCQ practice, study tools, and mock test features on MCQsPrep are currently provided free of charge. In the future, we may introduce optional sponsorships, non-intrusive educational ads, or optional paid test series / premium upgrades to support server and content costs. Any future paid offering will always clearly display its price, duration, and transparent cancellation/refund policy prior to purchase — you will never be charged automatically without explicit consent.</p>
            </section>

            <section class="tp-section" id="tm-ip">
                <div class="tp-section-head"><span class="tp-num">06</span><h2>Intellectual Property &amp; Copyright Takedown Notice</h2></div>
                <p>All MCQsPrep software code, brand name, interface design, custom test compilations, and original explanations are the intellectual property of MCQsPrep. Submitting feedback or question corrections grants MCQsPrep permission to incorporate improvements for the benefit of all students.</p>
                <p><b>Copyright Concerns:</b> We respect intellectual property rights. If you are a copyright owner or authorized representative and believe any uploaded question, diagram, or study PDF infringes your copyright, please email <b>${email}</b> with: (a) description of the copyrighted work, (b) exact page URL or chapter path on MCQsPrep, and (c) proof of ownership. Valid requests are reviewed and removed promptly.</p>
            </section>

            <section class="tp-section" id="tm-law">
                <div class="tp-section-head"><span class="tp-num">07</span><h2>Service Availability, Limitation of Liability &amp; Governing Law</h2></div>
                <p>MCQsPrep is provided on an <b>"as-is" and "as-available"</b> basis without warranties of uninterrupted uptime or error-free operation. To the maximum extent permitted by applicable law, MCQsPrep and its team shall not be liable for any indirect, incidental, or consequential damages arising from use of the platform, temporary downtime, or examination outcomes.</p>
                <p>These Terms are governed by and construed in accordance with the <b>laws of India</b>. Continued use of MCQsPrep following any published updates to these Terms constitutes acceptance of the revised Terms.</p>
            </section>
        `;

        _renderShell('terms', 'Terms of Use', hero, toc, body);
    }

    // ==========================================
    // 4. CONTACT & SUPPORT (/contact) — STRUCTURED ANTI-SPAM EMAIL COMPOSER
    // ==========================================
    function _renderContact() {
        const email = _getEmail();
        const safeEmail = _esc(email);
        const safeJsEmail = email.replace(/'/g, "\\'");

        const hero = `
            <div class="tp-eyebrow">✉️ Official Student Support</div>
            <h1>Contact &amp; Support</h1>
            <p class="tp-hero-sub">
                Have a question, found a typo in an MCQ, want a specific chapter uploaded, or need privacy/legal assistance? Reach the <b>MCQsPrep Support Team</b> directly below.
            </p>
            <div class="tp-meta-strip">
                <span class="tp-meta-pill">⏱ Typical Reply: 24–48 Hours</span>
                <span class="tp-meta-pill">🇮🇳 MCQsPrep Support Desk</span>
            </div>
        `;

        const body = `
            <section class="tp-section" style="border-color:var(--accent-border);">
                <div class="tp-section-head"><span class="tp-num">01</span><h2>Email Support (Recommended)</h2></div>
                <p>Select your topic below so your email opens with a structured subject and template — this helps us prioritize your request and respond faster.</p>

                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:12px; margin:12px 0 14px 0; align-items:end;">
                    <div>
                        <label style="display:block; font-size:11px; font-weight:900; color:var(--text-secondary); text-transform:uppercase; margin-bottom:5px;">Select Support Topic</label>
                        <select id="tpContactTopic" class="tp-select">
                            <option value="General Support / Account Help">General Support / Account Help</option>
                            <option value="Question or Answer Correction">Question or Answer Correction</option>
                            <option value="Chapter / Exam Syllabus Request">Chapter / Exam Syllabus Request</option>
                            <option value="Bug or Technical Issue Report">Bug or Technical Issue Report</option>
                            <option value="Privacy / Account Deletion Request">Privacy / Account Deletion Request</option>
                            <option value="Copyright / Legal Inquiry">Copyright / Legal Inquiry</option>
                        </select>
                    </div>
                    <div style="background:var(--bg-card); border:1px solid var(--border-subtle); border-radius:10px; padding:9px 12px;">
                        <div style="font-size:10px; font-weight:900; color:var(--text-secondary); text-transform:uppercase;">Official Email Address</div>
                        <div style="font-size:14.5px; font-weight:900; color:var(--accent-primary); word-break:break-all; margin-top:2px;">${safeEmail}</div>
                    </div>
                </div>

                <div style="display:flex; gap:10px; flex-wrap:wrap;">
                    <button type="button" class="tp-btn tp-btn-primary" onclick="window.McqsTrustPages.openStructuredMail()">✉️ Compose Support Email</button>
                    <button type="button" class="tp-btn" onclick="window.McqsTrustPages.copyEmail('${safeJsEmail}')">📋 Copy Email Address</button>
                </div>
            </section>

            <section class="tp-section">
                <div class="tp-section-head"><span class="tp-num">02</span><h2>Instant Self-Service Options Inside MCQsPrep</h2></div>
                <div class="tp-grid-2" style="margin-top:10px;">
                    <div class="tp-mini-card">
                        <div style="font-size:20px;">🚨</div>
                        <b style="font-size:14px;">Report a Wrong Question or Typo</b>
                        <p style="font-size:12.5px; margin:0 0 8px 0;">Use the <b>🚨 Report</b> button inside any quiz or solution screen — it automatically attaches the exact Question ID for rapid correction.</p>
                        <div><button type="button" class="tp-btn" style="padding:7px 12px; font-size:12px;" onclick="if(typeof openUserReportsModal==='function') openUserReportsModal();">View My Reports</button></div>
                    </div>
                    <div class="tp-mini-card">
                        <div style="font-size:20px;">⭐</div>
                        <b style="font-size:14px;">Suggest Features or Chapters</b>
                        <p style="font-size:12.5px; margin:0 0 8px 0;">Tell us which NEET, JEE, or Board chapters you need uploaded next or rate your experience using the in-app feedback box.</p>
                        <div><button type="button" class="tp-btn" style="padding:7px 12px; font-size:12px;" onclick="if(typeof openFeedbackModal==='function') openFeedbackModal();">Open Feedback Box</button></div>
                    </div>
                </div>
            </section>

            <section class="tp-section">
                <div class="tp-section-head"><span class="tp-num">03</span><h2>Data Privacy, Deletion &amp; Grievance Redressal</h2></div>
                <p>For permanent account deletion, parental inquiries, or copyright takedown notices, email <b>${safeEmail}</b> directly from your registered Google email address. See our <a href="/privacy-policy" onclick="event.preventDefault(); window.McqsRouter.navigate('/privacy-policy');" style="color:var(--accent-primary); font-weight:800;">Privacy Policy</a> and <a href="/terms" onclick="event.preventDefault(); window.McqsRouter.navigate('/terms');" style="color:var(--accent-primary); font-weight:800;">Terms of Use</a> for full details.</p>
            </section>
        `;

        _renderShell('contact', 'Contact & Support', hero, [], body);
    }

    function openStructuredMail() {
        const email = _getEmail();
        const topic = document.getElementById('tpContactTopic')?.value || 'General Support';
        const user = (typeof auth !== 'undefined' && auth.currentUser) || window.currentUser || null;
        const nameLine = user && user.displayName ? user.displayName : '';
        const subject = `[MCQsPrep] ${topic}`;
        const bodyLines = [
            `Hello MCQsPrep Support Team,`,
            ``,
            `Topic: ${topic}`,
            nameLine ? `Student Name: ${nameLine}` : `Student Name: `,
            `Exam / Chapter (if applicable): `,
            ``,
            `Message Details:`,
            `(Please describe your question or request here)`
        ].join('\n');

        window.location.href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyLines)}`;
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
        __version: '5.2.1',
        mountRoute,
        copyEmail,
        openStructuredMail,
        scrollTo: _scrollToSec
    };
})();