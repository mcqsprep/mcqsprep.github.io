// ==========================================
// 18. MCQsPrep ADMIN OS 2050 — MILESTONE 1
//     Command Center Shell, Collapsible Rail, Ctrl+K Omni-Palette,
//     Smart Cache Drift Tracker & Mission Control Cockpit (0 KB for Students)
// ==========================================
(function initMcqsAdminOs2050V1() {
    if (window.McqsAdminOS && window.McqsAdminOS.__version === '2050.1.0') return;

    const RAIL_KEY = 'mcqsprep_aos_rail_collapsed_v1';
    const RECENT_PATHS_KEY = 'mcqsprep_aos_recent_paths_v1';
    const DRIFT_KEY = 'mcqsprep_aos_cache_drift_v1';
    const LAST_SYNC_KEY = 'mcqsprep_aos_last_sync_ms_v1';
    const LAST_BACKUP_KEY = 'mcqsprep_aos_last_backup_ms_v1';

    const WORKSPACE_GROUPS = [
        {
            label: 'OVERVIEW',
            items: [
                { id: 'mission', icon: '⚡', label: 'Mission Control', hint: 'Executive Cockpit & Health' },
                { id: 'intel', icon: '📡', label: 'Content Intelligence', hint: 'Gap Radar & Coverage Heatmap' },
                { id: 'master-sync', icon: '🔄', label: 'Master Sync & Radar', hint: 'Cross-Exam Clone, Link Audit & Wrong-Key Radar' }
            ]
        },
        {
            label: 'CONTENT ENGINE',
            items: [
                { id: 'upload', icon: '➕', label: 'Rapid Upload', hint: 'Single, Bulk & Auto-Mix' },
                { id: 'flash-verify', icon: '⚡', label: 'Flash-Verify QC', hint: 'Draft → Verify → Publish & Team', badgeKey: 'drafts' },
                { id: 'manage', icon: '📋', label: 'Content Power-Table', hint: 'Audit Filters, Dedupe & Bulk Ops' },
                { id: 'triage', icon: '📥', label: 'Triage Inbox', hint: 'Reports + Doubts 1-Click Fix', badgeKey: 'triage' }
            ]
        },
        {
            label: 'SYLLABUS ARCHITECT',
            items: [
                { id: 'blueprint', icon: '🏛️', label: 'Exam Blueprints', hint: 'Official Syllabus & Completeness' },
                { id: 'architect', icon: '🌳', label: 'Syllabus Architect', hint: 'Visual Tree, Priority, Search & Pins' },
                { id: 'topics', icon: '📁', label: 'Batch Topic Creator', hint: 'Multi-Target Folder Generator' },
                { id: 'custom-practice', icon: '🎯', label: 'Custom Practice', hint: 'Exam & Subject Config' }
            ]
        },
        {
            label: 'STUDY ASSETS',
            items: [
                { id: 'formula-sheets', icon: '📐', label: 'Formula Sheets', hint: '3-Min Chapter Cheat-Sheets' },
                { id: 'flashcards', icon: '🃏', label: '3D Flashcards', hint: 'Active Recall Decks' }
            ]
        },
        {
            label: 'LIVE OPS & SYSTEM',
            items: [
                { id: 'paper-assembler', icon: '🧾', label: 'Paper Assembler', hint: 'Part-Syllabus AITS, Mocks & Printable PDF' },
                { id: 'live-aits', icon: '🔴', label: 'Live AITS', hint: 'Sunday All-India CBT Scheduler' },
                { id: 'broadcasts', icon: '📢', label: 'Broadcasts', hint: 'In-App Bell Announcements' },
                { id: 'users', icon: '👥', label: 'Users & Traffic', hint: 'Visitors, Installs & Students' },
                { id: 'health', icon: '🛡️', label: 'Health & Backups', hint: 'Crashes & JSON Snapshots', badgeKey: 'crashes' },
                { id: 'settings', icon: '🛠️', label: 'Settings & SEO', hint: 'Pack Sync, Sitemap & Security' }
            ]
        }
    ];

    const ALL_TABS = WORKSPACE_GROUPS.flatMap(g => g.items);

    const _st = {
        railCollapsed: localStorage.getItem(RAIL_KEY) === '1',
        mobDrawerOpen: false,
        badges: { reports: 0, doubts: 0, crashes: 0 },
        telemetry: null,
        telemetryFetchedAt: 0,
        telemetryLoading: false,
        cmdOpen: false,
        cmdQuery: '',
        cmdSelIdx: 0,
        cmdResults: []
    };

    function _esc(s) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(s);
        return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _getDriftCount() { return Math.max(0, Number(localStorage.getItem(DRIFT_KEY) || 0)); }
    function _setDriftCount(n) {
        try { localStorage.setItem(DRIFT_KEY, String(Math.max(0, Number(n) || 0))); } catch (e) {}
        _refreshTopDriftPill();
    }
    function incrementDrift(by = 1) { _setDriftCount(_getDriftCount() + by); }
    function clearDriftAndMarkSync() {
        try {
            localStorage.setItem(DRIFT_KEY, '0');
            localStorage.setItem(LAST_SYNC_KEY, String(Date.now()));
        } catch (e) {}
        _refreshTopDriftPill();
    }
    function markBackupDone() {
        try { localStorage.setItem(LAST_BACKUP_KEY, String(Date.now())); } catch (e) {}
    }

    function _readRecentPaths() {
        try {
            const arr = JSON.parse(localStorage.getItem(RECENT_PATHS_KEY) || '[]');
            return Array.isArray(arr) ? arr.filter(x => Array.isArray(x) && x.length > 0) : [];
        } catch (e) { return []; }
    }

    function recordRecentFolder(pathArr) {
        if (!Array.isArray(pathArr) || pathArr.length === 0) return;
        const key = pathArr.join(' > ');
        const list = _readRecentPaths().filter(p => p.join(' > ') !== key);
        list.unshift([...pathArr]);
        try { localStorage.setItem(RECENT_PATHS_KEY, JSON.stringify(list.slice(0, 6))); } catch (e) {}
    }

    function _ageLabel(ms) {
        if (!ms) return 'Never';
        const diff = Math.max(0, Date.now() - ms);
        const mins = Math.floor(diff / 60000);
        if (mins < 1) return 'Just now';
        if (mins < 60) return `${mins}m ago`;
        const hrs = Math.floor(mins / 60);
        if (hrs < 24) return `${hrs}h ago`;
        return `${Math.floor(hrs / 24)}d ago`;
    }

    function injectCss() {
        if (document.getElementById('mcqs-admin-os-2050-css')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-admin-os-2050-css';
        st.textContent = `
            /* True Full-Screen Admin OS: Hide Redundant Student Navbar, Search, Subnav & Floating Dock */
            html body.admin-mode,
            html.is-standalone-pwa body.admin-mode {
                padding-top: 0 !important;
            }
            html body.admin-mode .navbar,
            html.is-standalone-pwa body.admin-mode .navbar,
            body.admin-mode .mobile-web-subnav,
            body.admin-mode #mcqsWebCenterNavPills,
            body.admin-mode #breadcrumb-text,
            body.admin-mode #dynamic-back-container,
            body.admin-mode #ai-floating-btn,
            body.admin-mode #mobileAppDock {
                display: none !important;
                visibility: hidden !important;
                opacity: 0 !important;
                pointer-events: none !important;
            }
            body.admin-mode .container {
                max-width: 1580px !important;
                padding: 14px 18px 80px 18px !important;
            }

            .aos-shell {
                display: grid;
                grid-template-columns: 236px minmax(0, 1fr);
                gap: 16px;
                align-items: start;
                width: 100%;
                box-sizing: border-box;
                transition: grid-template-columns 0.18s ease;
            }
            .aos-shell.rail-collapsed {
                grid-template-columns: 68px minmax(0, 1fr);
            }

            /* Left Command Rail */
            .aos-rail {
                position: sticky;
                top: 14px;
                max-height: calc(100vh - 28px);
                overflow-y: auto;
                background: linear-gradient(180deg, rgba(14, 19, 32, 0.98) 0%, rgba(9, 13, 22, 0.99) 100%);
                border: 1px solid rgba(148, 163, 184, 0.16);
                border-radius: 16px;
                padding: 12px 10px;
                box-shadow: 0 14px 36px rgba(0, 0, 0, 0.55);
                scrollbar-width: thin;
                scrollbar-color: rgba(253, 184, 19, 0.35) transparent;
                box-sizing: border-box;
            }
            .aos-rail-brand {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 4px 6px 12px 6px;
                margin-bottom: 10px;
                border-bottom: 1px solid rgba(255, 255, 255, 0.07);
            }
            .aos-rail-group-title {
                font-size: 10px;
                font-weight: 900;
                letter-spacing: 0.9px;
                color: #64748b;
                padding: 10px 8px 4px 8px;
                text-transform: uppercase;
                white-space: nowrap;
                overflow: hidden;
            }
            .aos-shell.rail-collapsed .aos-rail-group-title,
            .aos-shell.rail-collapsed .aos-rail-label,
            .aos-shell.rail-collapsed .aos-brand-text {
                display: none !important;
            }
            .aos-shell.rail-collapsed .aos-rail-item {
                justify-content: center;
                padding: 9px 0;
            }
            .aos-shell.rail-collapsed .aos-rail-badge {
                position: absolute;
                top: 3px;
                right: 6px;
                padding: 1px 5px;
                font-size: 9px;
            }
            .aos-rail-item {
                position: relative;
                width: 100%;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 9px;
                padding: 8px 10px;
                margin-bottom: 3px;
                border-radius: 10px;
                border: 1px solid transparent;
                background: transparent;
                color: #94a3b8;
                font-size: 12.5px;
                font-weight: 700;
                cursor: pointer;
                text-align: left;
                font-family: inherit;
                transition: all 0.14s ease;
                box-sizing: border-box;
            }
            .aos-rail-item:hover {
                background: rgba(255, 255, 255, 0.05);
                color: #ffffff;
            }
            .aos-rail-item.active {
                background: linear-gradient(135deg, rgba(253, 184, 19, 0.18), rgba(56, 189, 248, 0.10));
                border-color: rgba(253, 184, 19, 0.48);
                color: #fdb813;
                font-weight: 800;
                box-shadow: 0 4px 14px rgba(253, 184, 19, 0.14);
            }
            .aos-rail-item-left {
                display: flex;
                align-items: center;
                gap: 9px;
                min-width: 0;
            }
            .aos-rail-badge {
                background: #ef4444;
                color: #ffffff;
                font-size: 10px;
                font-weight: 900;
                padding: 1px 7px;
                border-radius: 999px;
                flex-shrink: 0;
            }
            .aos-rail-badge.amber { background: #f59e0b; color: #000; }

            /* Right Main Workspace Column */
            .aos-stage {
                min-width: 0;
                width: 100%;
                display: flex;
                flex-direction: column;
                gap: 14px;
            }

            /* Sticky Futuristic Top Command Bar */
            .aos-topbar {
                position: sticky;
                top: 10px;
                z-index: 90;
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 10px;
                background: rgba(13, 18, 30, 0.94);
                backdrop-filter: blur(16px);
                -webkit-backdrop-filter: blur(16px);
                border: 1px solid rgba(148, 163, 184, 0.18);
                border-radius: 14px;
                padding: 9px 14px;
                box-shadow: 0 10px 28px rgba(0, 0, 0, 0.52);
            }
            .aos-cmd-trigger {
                flex: 1;
                min-width: 210px;
                max-width: 440px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                background: #080c16;
                border: 1px solid rgba(56, 189, 248, 0.35);
                border-radius: 10px;
                padding: 7px 11px;
                color: #94a3b8;
                font-size: 12.5px;
                font-weight: 600;
                cursor: pointer;
                font-family: inherit;
                transition: border-color 0.15s ease, box-shadow 0.15s ease;
            }
            .aos-cmd-trigger:hover {
                border-color: #fdb813;
                color: #e2e8f0;
                box-shadow: 0 0 0 3px rgba(253, 184, 19, 0.12);
            }
            .aos-kbd {
                background: #172033;
                border: 1px solid #334155;
                color: #e2e8f0;
                padding: 2px 6px;
                border-radius: 5px;
                font-size: 10.5px;
                font-weight: 800;
                font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            }
            .aos-top-btn {
                border-radius: 9px;
                padding: 7px 12px;
                font-size: 12px;
                font-weight: 800;
                border: 1px solid rgba(148, 163, 184, 0.22);
                background: #141a29;
                color: #e2e8f0;
                cursor: pointer;
                font-family: inherit;
                display: inline-flex;
                align-items: center;
                gap: 5px;
                white-space: nowrap;
                transition: 0.14s ease;
            }
            .aos-top-btn:hover { border-color: #fdb813; color: #fff; }
            .aos-drift-btn.has-drift {
                background: rgba(245, 158, 11, 0.18);
                border-color: rgba(245, 158, 11, 0.65);
                color: #fbbf24;
                animation: aosGlowPulse 1.8s infinite alternate;
            }
            .aos-drift-btn.is-clean {
                background: rgba(16, 185, 129, 0.12);
                border-color: rgba(16, 185, 129, 0.4);
                color: #34d399;
            }
            @keyframes aosGlowPulse {
                0% { box-shadow: 0 0 0 rgba(245, 158, 11, 0.15); }
                100% { box-shadow: 0 0 14px rgba(245, 158, 11, 0.42); }
            }

            /* Compact Mission Control Grid */
            .aos-mc-hero {
                display: grid;
                grid-template-columns: minmax(0, 1.35fr) minmax(0, 0.65fr);
                gap: 14px;
                margin-bottom: 14px;
            }
            .aos-glass-card {
                background: linear-gradient(150deg, rgba(20, 26, 42, 0.96), rgba(11, 15, 25, 0.99));
                border: 1px solid rgba(148, 163, 184, 0.16);
                border-radius: 15px;
                padding: 16px 18px;
                box-shadow: 0 10px 28px rgba(0, 0, 0, 0.42);
                box-sizing: border-box;
            }
            .aos-kpi-grid {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
                gap: 11px;
                margin-bottom: 14px;
            }
            .aos-kpi-tile {
                background: #0d1322;
                border: 1px solid rgba(148, 163, 184, 0.14);
                border-left: 4px solid #38bdf8;
                border-radius: 13px;
                padding: 13px 14px;
                cursor: pointer;
                transition: transform 0.14s ease, border-color 0.14s ease;
                text-align: left;
                font-family: inherit;
                color: #fff;
            }
            .aos-kpi-tile:hover { transform: translateY(-2px); border-color: rgba(253, 184, 19, 0.5); }
            .aos-action-grid {
                display: grid;
                grid-template-columns: repeat(auto-fill, minmax(175px, 1fr));
                gap: 9px;
            }
            .aos-quick-act {
                background: #0b101d;
                border: 1px solid rgba(148, 163, 184, 0.18);
                border-radius: 11px;
                padding: 11px 12px;
                color: #f1f5f9;
                font-size: 12.5px;
                font-weight: 800;
                cursor: pointer;
                text-align: left;
                font-family: inherit;
                display: flex;
                align-items: center;
                gap: 9px;
                transition: 0.14s ease;
            }
            .aos-quick-act:hover {
                border-color: #fdb813;
                background: rgba(253, 184, 19, 0.1);
                transform: translateY(-1px);
            }

            /* Global Ctrl+K Omni-Command Palette Modal */
            #aosCmdOverlay {
                display: none;
                position: fixed;
                inset: 0;
                background: rgba(4, 7, 15, 0.78);
                backdrop-filter: blur(8px);
                -webkit-backdrop-filter: blur(8px);
                z-index: 99999;
                align-items: flex-start;
                justify-content: center;
                padding: 10vh 14px 14px 14px;
                box-sizing: border-box;
            }
            #aosCmdOverlay.open { display: flex; }
            .aos-cmd-box {
                width: 100%;
                max-width: 650px;
                background: #0d1322;
                border: 1.5px solid rgba(253, 184, 19, 0.55);
                border-radius: 16px;
                box-shadow: 0 28px 70px rgba(0, 0, 0, 0.85);
                overflow: hidden;
            }
            .aos-cmd-input-row {
                display: flex;
                align-items: center;
                gap: 10px;
                padding: 13px 16px;
                border-bottom: 1px solid rgba(255, 255, 255, 0.08);
                background: #090d18;
            }
            #aosCmdInput {
                flex: 1;
                background: transparent;
                border: none;
                outline: none;
                color: #ffffff;
                font-size: 15px;
                font-weight: 600;
                font-family: inherit;
                margin: 0;
                padding: 0;
            }
            #aosCmdResults {
                max-height: 58vh;
                overflow-y: auto;
                padding: 8px;
            }
            .aos-cmd-row {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                padding: 10px 12px;
                border-radius: 10px;
                cursor: pointer;
                color: #e2e8f0;
                font-size: 13px;
                font-weight: 700;
                border: 1px solid transparent;
            }
            .aos-cmd-row.selected, .aos-cmd-row:hover {
                background: rgba(253, 184, 19, 0.14);
                border-color: rgba(253, 184, 19, 0.42);
                color: #ffffff;
            }

            /* Mobile Responsive Rail Drawer */
            .aos-mob-menu-btn { display: none; }
            .aos-mob-backdrop { display: none; }
            @media (max-width: 960px) {
                body.admin-mode .container { padding: 8px 10px 80px 10px !important; }
                .aos-shell, .aos-shell.rail-collapsed { grid-template-columns: 1fr !important; }
                .aos-mob-menu-btn { display: inline-flex; }
                .aos-rail {
                    position: fixed;
                    top: 0;
                    left: 0;
                    bottom: 0;
                    width: 265px;
                    max-height: 100vh;
                    border-radius: 0 16px 16px 0;
                    z-index: 99980;
                    transform: translateX(-110%);
                    transition: transform 0.2s ease;
                }
                .aos-shell.mob-drawer-open .aos-rail { transform: translateX(0); }
                .aos-shell.mob-drawer-open .aos-mob-backdrop {
                    display: block;
                    position: fixed;
                    inset: 0;
                    background: rgba(0, 0, 0, 0.65);
                    z-index: 99970;
                }
                .aos-mc-hero { grid-template-columns: 1fr; }
                .aos-cmd-trigger { min-width: 140px; }
                .aos-hide-mob { display: none !important; }
            }
        `;
        document.head.appendChild(st);
    }

    function _renderBadgeHtml(badgeKey) {
        if (!badgeKey) return '';
        const val = Number(_st.badges[badgeKey]) || 0;
        if (val <= 0) return '';
        const cls = badgeKey === 'doubts' ? ' amber' : '';
        return `<span class="aos-rail-badge${cls}" data-aos-badge="${badgeKey}">${val > 99 ? '99+' : val}</span>`;
    }

    function _refreshRailBadgesDom() {
        _st.badges.triage = (Number(_st.badges.reports) || 0) + (Number(_st.badges.doubts) || 0);
        ['drafts', 'triage', 'reports', 'doubts', 'crashes'].forEach(key => {
            const btn = document.querySelector(`.aos-rail-item[data-badge-key="${key}"]`);
            if (!btn) return;
            const existing = btn.querySelector('.aos-rail-badge');
            const val = Number(_st.badges[key]) || 0;
            if (val <= 0) {
                if (existing) existing.remove();
            } else if (existing) {
                existing.textContent = val > 99 ? '99+' : String(val);
            } else {
                btn.insertAdjacentHTML('beforeend', _renderBadgeHtml(key));
            }
        });
    }

    function _refreshTopDriftPill() {
        const btn = document.getElementById('aosTopDriftBtn');
        if (!btn) return;
        const drift = _getDriftCount();
        btn.classList.toggle('has-drift', drift > 0);
        btn.classList.toggle('is-clean', drift === 0);
        btn.innerHTML = drift > 0
            ? `⚡ ${drift} Unsynced → Sync`
            : `✓ Caches Synced`;
    }

    function renderShellOpening(activeTab) {
        injectCss();
        const curTabMeta = ALL_TABS.find(t => t.id === activeTab) || ALL_TABS[0];
        const drift = _getDriftCount();

        const isContrib = window.__mcqsAdminRole === 'contributor';
        const contribAllowed = new Set(['upload', 'flash-verify', 'formula-sheets', 'flashcards']);
        const groupsHtml = WORKSPACE_GROUPS.map(g => {
            const visibleItems = isContrib ? g.items.filter(it => contribAllowed.has(it.id)) : g.items;
            if (!visibleItems.length) return '';
            return `
            <div class="aos-rail-group-title">${g.label}</div>
            ${visibleItems.map(it => {
                const lbl = (isContrib && it.id === 'flash-verify') ? 'My Submitted Drafts' : it.label;
                return `
                <button type="button"
                    class="aos-rail-item ${activeTab === it.id ? 'active' : ''}"
                    ${(!isContrib && it.badgeKey) ? `data-badge-key="${it.badgeKey}"` : ''}
                    title="${_esc(lbl + ' — ' + it.hint)}"
                    onclick="window.McqsAdminOS.selectTab('${it.id}')">
                    <span class="aos-rail-item-left">
                        <span style="font-size:15px; flex-shrink:0;">${it.icon}</span>
                        <span class="aos-rail-label" style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${_esc(lbl)}</span>
                    </span>
                    ${!isContrib ? _renderBadgeHtml(it.badgeKey) : ''}
                </button>`;
            }).join('')}`;
        }).join('');

        return `
            <div id="aosShellRoot" class="aos-shell ${_st.railCollapsed ? 'rail-collapsed' : ''} ${_st.mobDrawerOpen ? 'mob-drawer-open' : ''}">
                <div class="aos-mob-backdrop" onclick="window.McqsAdminOS.toggleMobDrawer(false)"></div>

                <aside class="aos-rail" aria-label="Admin Command Rail">
                    <div class="aos-rail-brand">
                        <div class="aos-brand-text" style="min-width:0;">
                            <div style="font-size:14.5px; font-weight:900; color:#fff; letter-spacing:0.2px;">🩺 MCQsPrep <span style="color:#fdb813;">OS</span></div>
                            <div style="font-size:10px; font-weight:800; color:#38bdf8; letter-spacing:0.8px;">COMMAND CENTER 2050</div>
                        </div>
                        <button type="button" onclick="window.McqsAdminOS.toggleRail()" title="Collapse / Expand Rail" style="background:#151d2e; border:1px solid rgba(148,163,184,0.25); color:#cbd5e1; width:28px; height:28px; border-radius:8px; cursor:pointer; font-size:12px; font-weight:900; flex-shrink:0;">${_st.railCollapsed ? '❯' : '❮'}</button>
                    </div>
                    ${groupsHtml}
                </aside>

                <main class="aos-stage">
                    <header class="aos-topbar">
                        <div style="display:flex; align-items:center; gap:9px; min-width:0;">
                            <button type="button" class="aos-top-btn aos-mob-menu-btn" onclick="window.McqsAdminOS.toggleMobDrawer(true)">☰</button>
                            <div style="min-width:0;">
                                <div style="font-size:15px; font-weight:900; color:#fff; display:flex; align-items:center; gap:6px; white-space:nowrap;">
                                    <span>${curTabMeta.icon}</span>
                                    <span>${_esc(curTabMeta.label)}</span>
                                </div>
                                <div class="aos-hide-mob" style="font-size:11px; color:#94a3b8;">${_esc(curTabMeta.hint)}</div>
                            </div>
                        </div>

                        <button type="button" class="aos-cmd-trigger" onclick="window.McqsAdminOS.openCommandPalette()">
                            <span>🔍 Jump to tool, chapter, or action...</span>
                            <span class="aos-kbd aos-hide-mob">Ctrl K</span>
                        </button>

                        <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                            <button type="button" id="aosTopDriftBtn" class="aos-top-btn aos-drift-btn ${drift > 0 ? 'has-drift' : 'is-clean'}" onclick="window.McqsAdminOS.runQuickCacheSync()" title="Sync Phase 2 Fast Exam & Search Packs">
                                ${drift > 0 ? `⚡ ${drift} Unsynced → Sync` : '✓ Caches Synced'}
                            </button>
                            <button type="button" class="aos-top-btn" onclick="goHome()" title="View Live Student Site">🏠 <span class="aos-hide-mob">Live</span></button>
                            <button type="button" class="aos-top-btn" onclick="logoutAdmin()" style="border-color:rgba(239,68,68,0.4); color:#f87171;" title="Lock Admin Workspace">🔒</button>
                        </div>
                    </header>

                    <!-- 0. MISSION CONTROL EXECUTIVE COCKPIT -->
                    <div id="admin-mission-view" style="display:${activeTab === 'mission' ? 'block' : 'none'};"></div>
                    <!-- 0B. UNIFIED SYLLABUS ARCHITECT (MILESTONE 2) -->
                    <div id="admin-architect-view" style="display:${activeTab === 'architect' ? 'block' : 'none'};"></div>
                    <!-- 0C. SPLIT-SCREEN STUDENT TRIAGE INBOX (MILESTONE 2) -->
                    <div id="admin-triage-view" style="display:${activeTab === 'triage' ? 'block' : 'none'};"></div>
                    <!-- 0D. CONTENT GAP RADAR & COVERAGE HEATMAP (MILESTONE 4) -->
                    <div id="admin-intel-view" style="display:${activeTab === 'intel' ? 'block' : 'none'};"></div>
                    <!-- 0E. OFFICIAL EXAM BLUEPRINT MANAGER (MILESTONE A1) -->
                    <div id="admin-blueprint-view" style="display:${activeTab === 'blueprint' ? 'block' : 'none'};"></div>
                    <!-- 0F. FLASH-VERIFY QC & FACULTY CONTRIBUTOR HUB (MILESTONE A4) -->
                    <div id="admin-flash-verify-view" style="display:${activeTab === 'flash-verify' ? 'block' : 'none'};"></div>
                    <!-- 0G. VISUAL PAPER BLUEPRINT ASSEMBLER (MILESTONE A5) -->
                    <div id="admin-paper-assembler-view" style="display:${activeTab === 'paper-assembler' ? 'block' : 'none'};"></div>
                    <!-- 0H. CROSS-EXAM MASTER SYNC, ASSET SCANNER & EMPIRICAL RADAR (MILESTONE A6) -->
                    <div id="admin-master-sync-view" style="display:${activeTab === 'master-sync' ? 'block' : 'none'};"></div>
        `;
    }

    function renderShellClosing() {
        return `
                </main>
            </div>
        `;
    }

    // ==========================================
    // LIVE TELEMETRY & MISSION CONTROL COCKPIT
    // ==========================================
    async function fetchTelemetry(force = false) {
        if (!force && _st.telemetry && (Date.now() - _st.telemetryFetchedAt) < 4 * 60 * 1000) {
            return _st.telemetry;
        }
        if (_st.telemetryLoading) return _st.telemetry;
        _st.telemetryLoading = true;

        try {
            const todayYmd = typeof getLocalYMDForAnalytics === 'function'
                ? getLocalYMDForAnalytics()
                : new Date().toISOString().slice(0, 10);

            const [cacheSnap, todaySnap, overallSnap, repSnap, dbtSnap, errSnap, aitsSnap, draftSnap, rumSnap, healthMetaSnap] = await Promise.all([
                db.collection('settings').doc('cache_versions').get().catch(() => null),
                db.collection('site_analytics').doc('day_' + todayYmd).get().catch(() => null),
                db.collection('site_analytics').doc('overall').get().catch(() => null),
                db.collection('reported_mistakes').where('status', '==', 'pending').limit(100).get().catch(() => ({ size: 0 })),
                db.collection('flagged_doubts').where('status', '==', 'pending').limit(100).get().catch(() => ({ size: 0 })),
                db.collection('error_logs').limit(100).get().catch(() => null),
                db.collection('live_events').where('endTimeMs', '>', Date.now()).orderBy('endTimeMs', 'asc').limit(3).get().catch(() => null),
                db.collection('content').where('lifecycleStatus', 'in', ['draft', 'verified']).limit(100).get().catch(() => ({ size: 0 })),
                db.collection('rum_vitals').get().catch(() => null),
                db.collection('settings').doc('health_meta').get().catch(() => null)
            ]);

            let unresolvedCrashes = 0;
            let totalCrashHits = 0;
            if (errSnap && typeof errSnap.forEach === 'function') {
                errSnap.forEach(d => {
                    const ed = d.data();
                    if (ed?.status !== 'resolved') {
                        unresolvedCrashes++;
                        totalCrashHits += Number(ed?.count) || 1;
                    }
                });
            }

            const cwvAlerts = [];
            if (rumSnap && typeof rumSnap.forEach === 'function') {
                const modeLabels = { 'pc': 'PC', 'mobile-web': 'Mobile Web', 'mobile-app': 'Installed PWA' };
                rumSnap.forEach(doc => {
                    const rd = doc.data() || {};
                    const lbl = modeLabels[doc.id] || doc.id;
                    const avgLcp = Number(rd.lcpCount) > 0 ? Math.round(Number(rd.lcpSum) / Number(rd.lcpCount)) : 0;
                    const avgInp = Number(rd.inpCount) > 0 ? Math.round(Number(rd.inpSum) / Number(rd.inpCount)) : 0;
                    const avgCls = Number(rd.clsCount) > 0 ? (Number(rd.clsSum) / Number(rd.clsCount)) / 1000 : 0;
                    if (avgLcp > 2500) cwvAlerts.push(`${lbl} LCP ${(avgLcp / 1000).toFixed(2)}s`);
                    if (avgInp > 200) cwvAlerts.push(`${lbl} INP ${avgInp}ms`);
                    if (avgCls > 0.1) cwvAlerts.push(`${lbl} CLS ${avgCls.toFixed(3)}`);
                });
            }
            const healthMeta = (healthMetaSnap && healthMetaSnap.exists) ? (healthMetaSnap.data() || {}) : {};

            let nextAits = null;
            if (aitsSnap && typeof aitsSnap.forEach === 'function') {
                aitsSnap.forEach(d => {
                    const data = d.data();
                    if (!nextAits && data && data.status !== 'cancelled') nextAits = { id: d.id, ...data };
                });
            }

            const cacheData = (cacheSnap && cacheSnap.exists) ? cacheSnap.data() : {};
            const todayData = (todaySnap && todaySnap.exists) ? todaySnap.data() : {};
            const ovData = (overallSnap && overallSnap.exists) ? overallSnap.data() : {};

            _st.badges = {
                drafts: draftSnap ? (draftSnap.size || 0) : 0,
                reports: repSnap ? (repSnap.size || 0) : 0,
                doubts: dbtSnap ? (dbtSnap.size || 0) : 0,
                crashes: unresolvedCrashes
            };

            _st.telemetry = {
                todayYmd,
                totalMcqs: Number(cacheData.totalMcqs) || 0,
                quizPackCount: Number(cacheData.quizPackCount) || 0,
                todayUnique: Number(todayData.uniqueVisitors) || 0,
                todayVisits: Number(todayData.totalVisits) || 0,
                todaySignedIn: Number(todayData.signedInVisitors) || 0,
                totalInstalls: (Number(ovData.installedMobile) || 0) + (Number(ovData.installedPc) || 0),
                totalVisitsAllTime: Number(ovData.totalVisits) || 0,
                pendingReports: _st.badges.reports,
                pendingDoubts: _st.badges.doubts,
                unresolvedCrashes,
                totalCrashHits,
                cwvAlerts,
                cloudLastBackupMs: Number(healthMeta.lastBackupMs) || 0,
                brokenLinksCount: Number(healthMeta.brokenLinksCount) || 0,
                lastLinkAuditMs: Number(healthMeta.lastLinkAuditMs) || 0,
                nextAits
            };
            _st.telemetryFetchedAt = Date.now();
            _refreshRailBadgesDom();
        } catch (e) {}
        _st.telemetryLoading = false;
        return _st.telemetry;
    }

    function _computeCoverageSnapshot() {
        const exams = typeof getMergedChildKeysAtPath === 'function' ? getMergedChildKeysAtPath([]) : [];
        let totalChapters = 0;
        let prioA = 0, prioTagged = 0;
        let formulaChapters = 0;
        const prioMap = (window.McqsSyllabusPriority && window.McqsSyllabusPriority.getMap()) || {};

        exams.forEach(ex => {
            const cat = typeof buildCwCatalogForExam === 'function' ? buildCwCatalogForExam(ex, true) : [];
            cat.forEach(s => {
                const chaps = (Array.isArray(s.chapters) && s.chapters.length) ? s.chapters : [{ fullPath: s.fullPath }];
                chaps.forEach(c => {
                    totalChapters++;
                    const p = prioMap[c.fullPath];
                    if (p && p.tier) {
                        prioTagged++;
                        if (p.tier === 'A') prioA++;
                    }
                    if (window.McqsFormulaHub && window.McqsFormulaHub.getSheetCountForPath(c.fullPath) > 0) {
                        formulaChapters++;
                    }
                });
            });
        });
        return { examCount: exams.length, totalChapters, prioA, prioTagged, formulaChapters };
    }

    async function renderMissionControl(forceRefresh = false) {
        const mount = document.getElementById('admin-mission-view');
        if (!mount) return;
        if (!_st.telemetry || forceRefresh) {
            mount.innerHTML = `<div class="aos-glass-card" style="text-align:center; padding:40px;"><p style="color:#fdb813; font-weight:800; margin:0;">⚡ Booting Mission Control Telemetry...</p></div>`;
        }

        const t = (await fetchTelemetry(forceRefresh)) || {
            totalMcqs: 0, quizPackCount: 0, todayUnique: 0, todayVisits: 0, todaySignedIn: 0,
            totalInstalls: 0, totalVisitsAllTime: 0, pendingReports: 0, pendingDoubts: 0, unresolvedCrashes: 0, nextAits: null
        };
        const cov = _computeCoverageSnapshot();
        const drift = _getDriftCount();
        const lastSyncMs = Number(localStorage.getItem(LAST_SYNC_KEY) || 0);
        const lastBackupMs = Math.max(Number(localStorage.getItem(LAST_BACKUP_KEY) || 0), Number(t.cloudLastBackupMs) || 0);
        const backupOldDays = lastBackupMs ? Math.floor((Date.now() - lastBackupMs) / 86400000) : 999;
        const linkAuditOldDays = t.lastLinkAuditMs ? Math.floor((Date.now() - t.lastLinkAuditMs) / 86400000) : 999;
        const cwvAlerts = Array.isArray(t.cwvAlerts) ? t.cwvAlerts : [];

        // Calculate Live Platform Health Score (0-100)
        let healthScore = 100;
        healthScore -= Math.min(30, t.unresolvedCrashes * 10);
        healthScore -= Math.min(20, t.pendingReports * 3);
        healthScore -= Math.min(10, t.pendingDoubts * 2);
        if (cwvAlerts.length > 0) healthScore -= Math.min(15, cwvAlerts.length * 5);
        if ((Number(t.brokenLinksCount) || 0) > 0) healthScore -= 10;
        if (drift > 0) healthScore -= 12;
        if (backupOldDays >= 7) healthScore -= 10;
        healthScore = Math.max(10, Math.min(100, healthScore));
        const hCol = healthScore >= 85 ? '#10b981' : (healthScore >= 60 ? '#fdb813' : '#ef4444');
        const hCircum = 251;
        const hOffset = Math.round(hCircum - (healthScore / 100) * hCircum);

        // Action Required Queue
        const alerts = [];
        if (drift > 0) {
            alerts.push({ col: '#f59e0b', txt: `⚡ <b>${drift} unsynced content change${drift === 1 ? '' : 's'}</b> — rebuild fast student packs`, btn: 'Sync Now', fn: "window.McqsAdminOS.runQuickCacheSync()" });
        }
        if (t.unresolvedCrashes > 0) {
            alerts.push({ col: '#ef4444', txt: `🛡️ <b>${t.unresolvedCrashes} unresolved JS crash${t.unresolvedCrashes === 1 ? '' : 'es'}</b> detected in telemetry`, btn: 'Inspect', fn: "window.McqsAdminOS.selectTab('health')" });
        }
        if (t.pendingReports > 0) {
            alerts.push({ col: '#ef4444', txt: `🚨 <b>${t.pendingReports} student mistake report${t.pendingReports === 1 ? '' : 's'}</b> waiting for review`, btn: 'Fix Now', fn: "window.McqsAdminOS.selectTab('triage')" });
        }
        if (t.pendingDoubts > 0) {
            alerts.push({ col: '#fdb813', txt: `🚩 <b>${t.pendingDoubts} flagged doubt${t.pendingDoubts === 1 ? '' : 's'}</b> waiting for faculty check`, btn: 'Triage', fn: "window.McqsAdminOS.selectTab('triage')" });
        }
        if (cwvAlerts.length > 0) {
            alerts.push({ col: '#f59e0b', txt: `⚡ <b>Core Web Vitals Dip:</b> ${_esc(cwvAlerts.slice(0, 3).join(' • '))}`, btn: 'View RUM', fn: "window.McqsAdminOS.selectTab('health')" });
        }
        if ((Number(t.totalCrashHits) || 0) >= 5) {
            alerts.push({ col: '#ef4444', txt: `🚨 <b>Error Spike Detected:</b> <b>${t.totalCrashHits}</b> total unresolved crash hits across students`, btn: 'Inspect', fn: "window.McqsAdminOS.selectTab('health')" });
        }
        if ((Number(t.brokenLinksCount) || 0) > 0) {
            alerts.push({ col: '#ef4444', txt: `🔗 <b>Broken Links Flagged:</b> <b>${t.brokenLinksCount}</b> broken PDF/image/path link(s) found`, btn: 'Fix Links', fn: "window.McqsAdminOS.selectTab('health')" });
        } else if (linkAuditOldDays >= 7) {
            alerts.push({ col: '#c084fc', txt: `🔗 <b>Weekly Link Audit Due:</b> Last broken-link scan was <b>${_ageLabel(t.lastLinkAuditMs)}</b>`, btn: 'Run Audit', fn: "window.McqsAdminOS.selectTab('health')" });
        }
        if (backupOldDays >= 7) {
            alerts.push({ col: '#38bdf8', txt: `💾 <b>Weekly Backup Overdue (&gt;7d):</b> Last snapshot was <b>${_ageLabel(lastBackupMs)}</b>`, btn: 'Backup Now', fn: "window.McqsAdminOS.runQuickBackup()" });
        }

        const alertsHtml = alerts.length > 0 ? alerts.map(a => `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; background:#090d18; border:1px solid rgba(255,255,255,0.08); border-left:4px solid ${a.col}; border-radius:10px; padding:9px 12px; margin-bottom:7px; font-size:12.5px;">
                <span style="color:#e2e8f0;">${a.txt}</span>
                <button type="button" onclick="${a.fn}" style="background:rgba(255,255,255,0.08); border:1px solid ${a.col}; color:${a.col}; border-radius:7px; padding:4px 10px; font-size:11.5px; font-weight:800; cursor:pointer; white-space:nowrap;">${a.btn} →</button>
            </div>
        `).join('') : `
            <div style="background:rgba(16,185,129,0.1); border:1px solid rgba(16,185,129,0.35); border-radius:10px; padding:12px 14px; color:#34d399; font-size:13px; font-weight:800;">
                ✅ All systems nominal! Zero pending alerts, zero unresolved crashes, and caches are synced.
            </div>
        `;

        const recentPaths = _readRecentPaths();
        const recentHtml = recentPaths.length > 0 ? recentPaths.map(pArr => {
            const enc = encodeURIComponent(JSON.stringify(pArr));
            const shortLbl = pArr.map(s => s.replace(/^\d+\.\s*/, '')).slice(-2).join(' › ');
            const fullLbl = pArr.join(' > ');
            return `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; background:#0b101d; border:1px solid rgba(148,163,184,0.16); border-radius:10px; padding:8px 11px; margin-bottom:7px;">
                    <div style="min-width:0;">
                        <div style="font-size:12.5px; font-weight:800; color:#fff; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">📁 ${_esc(shortLbl)}</div>
                        <div style="font-size:10.5px; color:#64748b; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${_esc(fullLbl)}</div>
                    </div>
                    <div style="display:flex; gap:5px; flex-shrink:0;">
                        <button type="button" onclick="window.McqsAdminOS.jumpUploadTo('${enc}')" style="background:rgba(16,185,129,0.16); color:#34d399; border:1px solid rgba(16,185,129,0.4); border-radius:7px; padding:4px 9px; font-size:11px; font-weight:800; cursor:pointer;">➕ Upload</button>
                        <button type="button" onclick="window.McqsAdminOS.jumpManageTo('${enc}')" style="background:rgba(56,189,248,0.14); color:#38bdf8; border:1px solid rgba(56,189,248,0.4); border-radius:7px; padding:4px 9px; font-size:11px; font-weight:800; cursor:pointer;">📋 Edit</button>
                    </div>
                </div>
            `;
        }).join('') : `<div style="color:#64748b; font-size:12px; padding:12px; border:1px dashed #263147; border-radius:10px; text-align:center;">Open any folder in <b>Rapid Upload</b> or press <b>Ctrl+K</b> to pin recent folders here automatically.</div>`;

        const aitsStatusTxt = t.nextAits
            ? (Date.now() >= t.nextAits.startTimeMs ? '🔴 LIVE NOW' : new Date(t.nextAits.startTimeMs).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }))
            : 'None Scheduled';

        mount.innerHTML = `
            <div class="aos-kpi-grid">
                <button type="button" class="aos-kpi-tile" style="border-left-color:#38bdf8;" onclick="window.McqsAdminOS.selectTab('manage')">
                    <div style="font-size:10.5px; font-weight:800; color:#94a3b8; text-transform:uppercase;">📝 Packed MCQs</div>
                    <div style="font-size:26px; font-weight:900; color:#38bdf8; margin-top:4px;">${t.totalMcqs.toLocaleString('en-IN')}</div>
                    <div style="font-size:11px; color:#64748b; margin-top:2px;">${t.quizPackCount} fast packs • Last sync ${_ageLabel(lastSyncMs)}</div>
                </button>
                <button type="button" class="aos-kpi-tile" style="border-left-color:#10b981;" onclick="window.McqsAdminOS.selectTab('users')">
                    <div style="font-size:10.5px; font-weight:800; color:#94a3b8; text-transform:uppercase;">👥 Traffic Today</div>
                    <div style="font-size:26px; font-weight:900; color:#10b981; margin-top:4px;">${t.todayUnique} <small style="font-size:12px; color:#94a3b8;">users</small></div>
                    <div style="font-size:11px; color:#64748b; margin-top:2px;">📲 ${t.totalInstalls} App Installs • ${t.totalVisitsAllTime} total visits</div>
                </button>
                <button type="button" class="aos-kpi-tile" style="border-left-color:${t.pendingReports > 0 ? '#ef4444' : '#10b981'};" onclick="window.McqsAdminOS.selectTab('reports')">
                    <div style="font-size:10.5px; font-weight:800; color:#94a3b8; text-transform:uppercase;">🚨 Pending Reports</div>
                    <div style="font-size:26px; font-weight:900; color:${t.pendingReports > 0 ? '#f87171' : '#10b981'}; margin-top:4px;">${t.pendingReports}</div>
                    <div style="font-size:11px; color:#64748b; margin-top:2px;">Tap to inspect &amp; resolve</div>
                </button>
                <button type="button" class="aos-kpi-tile" style="border-left-color:${t.pendingDoubts > 0 ? '#fdb813' : '#10b981'};" onclick="window.McqsAdminOS.selectTab('doubts')">
                    <div style="font-size:10.5px; font-weight:800; color:#94a3b8; text-transform:uppercase;">🚩 Flagged Doubts</div>
                    <div style="font-size:26px; font-weight:900; color:${t.pendingDoubts > 0 ? '#fdb813' : '#10b981'}; margin-top:4px;">${t.pendingDoubts}</div>
                    <div style="font-size:11px; color:#64748b; margin-top:2px;">Student doubt queue</div>
                </button>
                <button type="button" class="aos-kpi-tile" style="border-left-color:${t.unresolvedCrashes > 0 ? '#ef4444' : '#10b981'};" onclick="window.McqsAdminOS.selectTab('health')">
                    <div style="font-size:10.5px; font-weight:800; color:#94a3b8; text-transform:uppercase;">🛡️ Live Crashes</div>
                    <div style="font-size:26px; font-weight:900; color:${t.unresolvedCrashes > 0 ? '#f87171' : '#10b981'}; margin-top:4px;">${t.unresolvedCrashes}</div>
                    <div style="font-size:11px; color:#64748b; margin-top:2px;">Backup: ${_ageLabel(lastBackupMs)}</div>
                </button>
                <button type="button" class="aos-kpi-tile" style="border-left-color:#f97316;" onclick="window.McqsAdminOS.selectTab('live-aits')">
                    <div style="font-size:10.5px; font-weight:800; color:#94a3b8; text-transform:uppercase;">🔴 All-India AITS</div>
                    <div style="font-size:18px; font-weight:900; color:#fb923c; margin-top:9px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${_esc(aitsStatusTxt)}</div>
                    <div style="font-size:11px; color:#64748b; margin-top:4px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${t.nextAits ? _esc(t.nextAits.title) : 'Click to schedule Sunday test'}</div>
                </button>
            </div>

            <div class="aos-mc-hero">
                <section class="aos-glass-card">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:11px;">
                        <h3 style="margin:0; font-size:15px; font-weight:900; color:#fff;">🎯 Action Required &amp; System Radar</h3>
                        <button type="button" class="aos-top-btn" style="padding:4px 10px; font-size:11px;" onclick="window.McqsAdminOS.renderMissionControl(true)">🔄 Refresh Live</button>
                    </div>
                    ${alertsHtml}

                    <div style="margin-top:14px; padding-top:12px; border-top:1px solid rgba(255,255,255,0.07);">
                        <div style="font-size:11px; font-weight:900; color:#94a3b8; text-transform:uppercase; margin-bottom:9px;">⚡ 1-Click Command Deck</div>
                        <div class="aos-action-grid">
                            <button type="button" class="aos-quick-act" onclick="window.McqsAdminOS.selectTab('upload')"><span>➕</span><span>Rapid Upload MCQ</span></button>
                            <button type="button" class="aos-quick-act" onclick="window.McqsAdminOS.selectTab('live-aits')"><span>🔴</span><span>Schedule Sunday AITS</span></button>
                            <button type="button" class="aos-quick-act" onclick="window.McqsAdminOS.selectTab('formula-sheets')"><span>📐</span><span>Add Formula Sheet</span></button>
                            <button type="button" class="aos-quick-act" onclick="window.McqsAdminOS.selectTab('broadcasts')"><span>📢</span><span>Send Bell Broadcast</span></button>
                            <button type="button" class="aos-quick-act" onclick="window.McqsAdminOS.runQuickCacheSync()"><span>⚡</span><span>Sync Fast Caches</span></button>
                            <button type="button" class="aos-quick-act" onclick="window.McqsAdminOS.runQuickBackup()"><span>💾</span><span>Download JSON Backup</span></button>
                        </div>
                    </div>
                </section>

                <section class="aos-glass-card" style="display:flex; flex-direction:column; justify-content:space-between; align-items:center; text-align:center;">
                    <div style="font-size:11px; font-weight:900; color:#94a3b8; text-transform:uppercase; letter-spacing:0.6px;">PLATFORM HEALTH INDEX</div>
                    <div style="position:relative; width:108px; height:108px; margin:10px 0;">
                        <svg width="108" height="108" viewBox="0 0 108 108" style="transform:rotate(-90deg);">
                            <circle cx="54" cy="54" r="40" fill="none" stroke="rgba(148,163,184,0.16)" stroke-width="9"/>
                            <circle cx="54" cy="54" r="40" fill="none" stroke="${hCol}" stroke-width="9" stroke-dasharray="${hCircum}" stroke-dashoffset="${hOffset}" stroke-linecap="round"/>
                        </svg>
                        <div style="position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center;">
                            <span style="font-size:28px; font-weight:900; color:${hCol}; line-height:1;">${healthScore}</span>
                            <span style="font-size:10px; font-weight:800; color:#94a3b8;">/ 100</span>
                        </div>
                    </div>
                    <div style="width:100%; display:grid; grid-template-columns:1fr 1fr; gap:7px; text-align:center; font-size:11.5px;">
                        <div style="background:#090d18; border:1px solid rgba(255,255,255,0.07); border-radius:9px; padding:7px;">
                            <div style="font-weight:900; color:#fdb813;">${cov.prioTagged}/${cov.totalChapters}</div>
                            <div style="font-size:10px; color:#64748b;">Priority Tagged (${cov.prioA} P-A)</div>
                        </div>
                        <div style="background:#090d18; border:1px solid rgba(255,255,255,0.07); border-radius:9px; padding:7px;">
                            <div style="font-weight:900; color:#38bdf8;">${cov.formulaChapters}/${cov.totalChapters}</div>
                            <div style="font-size:10px; color:#64748b;">Formula Sheets Live</div>
                        </div>
                    </div>
                </section>
            </div>

            <div class="admin-grid-2">
                <section class="aos-glass-card">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                        <h3 style="margin:0; font-size:15px; font-weight:900; color:#fff;">📌 Pinned Recent Upload Folders</h3>
                        <span style="font-size:11px; color:#64748b;">1-click resume</span>
                    </div>
                    ${recentHtml}
                </section>

                <section class="aos-glass-card">
                    <h3 style="margin:0 0 10px 0; font-size:15px; font-weight:900; color:#fff;">⌨️ Pro Speed Shortcuts</h3>
                    <div style="display:flex; flex-direction:column; gap:8px; font-size:12.5px; color:#cbd5e1;">
                        <div style="display:flex; justify-content:space-between; padding:7px 10px; background:#090d18; border-radius:8px;"><span>Open Global Omni-Search &amp; Chapter Jumper</span><span class="aos-kbd">Ctrl + K</span></div>
                        <div style="display:flex; justify-content:space-between; padding:7px 10px; background:#090d18; border-radius:8px;"><span>Italic / Bold / Underline inside MCQ Editors</span><span class="aos-kbd">Ctrl + I / B / U</span></div>
                        <div style="display:flex; justify-content:space-between; padding:7px 10px; background:#090d18; border-radius:8px;"><span>Instant Screenshot Paste into Question/Diagram</span><span class="aos-kbd">Ctrl + V</span></div>
                        <div style="display:flex; justify-content:space-between; padding:7px 10px; background:#090d18; border-radius:8px;"><span>Close Command Palette or Any Modal</span><span class="aos-kbd">Esc</span></div>
                    </div>
                </section>
            </div>
        `;
    }

    // ==========================================
    // GLOBAL CTRL+K OMNI-COMMAND PALETTE
    // ==========================================
    function _collectQuickSyllabusPaths() {
        const out = [];
        if (typeof getMergedChildKeysAtPath !== 'function') return out;
        const skipDiff = new Set(['easy', 'medium', 'hard', 'mixed']);
        const walk = (trail) => {
            if (trail.length >= 4) return;
            const kids = getMergedChildKeysAtPath(trail);
            kids.forEach(k => {
                if (trail.length === 0 && k === 'Daily Quiz Challenge') return;
                const next = [...trail, k];
                const cleanLeaf = k.replace(/^\d+\.\s*/, '').trim();
                if (!skipDiff.has(cleanLeaf.toLowerCase())) {
                    out.push({ pathArr: next, fullPath: next.join(' > '), label: cleanLeaf });
                    walk(next);
                }
            });
        };
        walk([]);
        return out;
    }

    function _buildCommandItems(rawQuery) {
        const q = String(rawQuery || '').trim().toLowerCase();
        const items = [];

        // 1. Power Actions
        const actions = [
            { group: 'ACTION', icon: '⚡', title: 'Sync All Fast Caches Now', sub: 'Rebuild Phase 2 exam, search & flashcard packs', run: () => runQuickCacheSync() },
            { group: 'ACTION', icon: '💾', title: 'Download Full JSON Database Backup', sub: 'Export MCQs, Topics, Flashcards & Settings', run: () => runQuickBackup() },
            { group: 'ACTION', icon: '🗺️', title: 'Export sitemap.xml (SEO Studio)', sub: 'Download fresh Google Search Console sitemap', run: () => { selectTab('settings'); setTimeout(() => { if (typeof runAdminSeoStudioExport === 'function') runAdminSeoStudioExport('sitemap', 'download'); }, 150); } },
            { group: 'ACTION', icon: '🤖', title: 'Export robots.txt (SEO Studio)', sub: 'Download fresh robots.txt', run: () => { selectTab('settings'); setTimeout(() => { if (typeof runAdminSeoStudioExport === 'function') runAdminSeoStudioExport('robots', 'download'); }, 150); } },
            { group: 'ACTION', icon: '🏠', title: 'View Live Student Site', sub: 'Exit to homepage', run: () => { if (typeof goHome === 'function') goHome(); } }
        ];
        actions.forEach(a => {
            if (!q || `${a.title} ${a.sub}`.toLowerCase().includes(q)) items.push(a);
        });

        // 2. Admin Tabs
        ALL_TABS.forEach(tab => {
            if (!q || `${tab.label} ${tab.hint} ${tab.id}`.toLowerCase().includes(q)) {
                items.push({
                    group: 'WORKSPACE',
                    icon: tab.icon,
                    title: tab.label,
                    sub: tab.hint,
                    run: () => selectTab(tab.id)
                });
            }
        });

        // 3. Direct Chapter Deep-Jumps (when typing 2+ chars)
        if (q.length >= 2) {
            const syllabus = _collectQuickSyllabusPaths();
            const matchedFolders = syllabus.filter(f => f.fullPath.toLowerCase().includes(q)).slice(0, 7);
            matchedFolders.forEach(f => {
                const enc = encodeURIComponent(JSON.stringify(f.pathArr));
                items.push({
                    group: 'UPLOAD',
                    icon: '➕',
                    title: `Upload to: ${f.label}`,
                    sub: f.fullPath,
                    run: () => jumpUploadTo(enc)
                });
                items.push({
                    group: 'MANAGE',
                    icon: '📋',
                    title: `Manage MCQs: ${f.label}`,
                    sub: f.fullPath,
                    run: () => jumpManageTo(enc)
                });
                items.push({
                    group: 'FORMULA',
                    icon: '📐',
                    title: `Formula Sheet: ${f.label}`,
                    sub: f.fullPath,
                    run: () => jumpFormulaTo(enc)
                });
            });
        }

        return items.slice(0, 18);
    }

    function _renderCommandResults() {
        const listEl = document.getElementById('aosCmdResults');
        if (!listEl) return;
        _st.cmdResults = _buildCommandItems(_st.cmdQuery);
        if (_st.cmdSelIdx >= _st.cmdResults.length) _st.cmdSelIdx = 0;

        if (!_st.cmdResults.length) {
            listEl.innerHTML = `<div style="text-align:center; padding:28px; color:#64748b; font-size:13px;">No matching tools, actions, or chapters for "${_esc(_st.cmdQuery)}".</div>`;
            return;
        }

        listEl.innerHTML = _st.cmdResults.map((it, idx) => `
            <div class="aos-cmd-row ${idx === _st.cmdSelIdx ? 'selected' : ''}" onmouseenter="window.McqsAdminOS._hoverCmd(${idx})" onclick="window.McqsAdminOS._execCmd(${idx})">
                <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                    <span style="font-size:16px; flex-shrink:0;">${it.icon}</span>
                    <div style="min-width:0;">
                        <div style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${_esc(it.title)}</div>
                        <div style="font-size:11px; color:#64748b; font-weight:600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${_esc(it.sub)}</div>
                    </div>
                </div>
                <span style="font-size:9.5px; font-weight:900; padding:2px 7px; border-radius:6px; background:rgba(255,255,255,0.06); color:#94a3b8; flex-shrink:0;">${it.group}</span>
            </div>
        `).join('');
    }

    function _ensureCmdModal() {
        let ov = document.getElementById('aosCmdOverlay');
        if (ov) return ov;
        ov = document.createElement('div');
        ov.id = 'aosCmdOverlay';
        ov.addEventListener('click', closeCommandPalette);
        ov.innerHTML = `
            <div class="aos-cmd-box" onclick="event.stopPropagation()">
                <div class="aos-cmd-input-row">
                    <span style="font-size:16px; color:#fdb813;">⚡</span>
                    <input type="text" id="aosCmdInput" placeholder="Type a module, chapter name (e.g. Electrostatics), or action..." autocomplete="off">
                    <span class="aos-kbd">ESC</span>
                </div>
                <div id="aosCmdResults"></div>
                <div style="display:flex; justify-content:space-between; padding:8px 14px; border-top:1px solid rgba(255,255,255,0.07); background:#090d18; font-size:11px; color:#64748b;">
                    <span>↑↓ Navigate • ↵ Execute</span>
                    <span>MCQsPrep Admin OS 2050</span>
                </div>
            </div>
        `;
        document.body.appendChild(ov);
        const inp = ov.querySelector('#aosCmdInput');
        inp.addEventListener('input', () => {
            _st.cmdQuery = inp.value;
            _st.cmdSelIdx = 0;
            _renderCommandResults();
        });
        inp.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                _st.cmdSelIdx = (_st.cmdSelIdx + 1) % Math.max(1, _st.cmdResults.length);
                _renderCommandResults();
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                _st.cmdSelIdx = (_st.cmdSelIdx - 1 + Math.max(1, _st.cmdResults.length)) % Math.max(1, _st.cmdResults.length);
                _renderCommandResults();
            } else if (e.key === 'Enter') {
                e.preventDefault();
                _execCmd(_st.cmdSelIdx);
            } else if (e.key === 'Escape') {
                e.preventDefault();
                closeCommandPalette();
            }
        });
        return ov;
    }

    function openCommandPalette() {
        const ov = _ensureCmdModal();
        _st.cmdOpen = true;
        _st.cmdQuery = '';
        _st.cmdSelIdx = 0;
        ov.classList.add('open');
        const inp = document.getElementById('aosCmdInput');
        if (inp) { inp.value = ''; setTimeout(() => inp.focus(), 20); }
        _renderCommandResults();
    }

    function closeCommandPalette() {
        _st.cmdOpen = false;
        const ov = document.getElementById('aosCmdOverlay');
        if (ov) ov.classList.remove('open');
    }

    function _execCmd(idx) {
        const item = _st.cmdResults[idx];
        closeCommandPalette();
        if (item && typeof item.run === 'function') item.run();
    }

    // ==========================================
    // NAVIGATION & 1-CLICK DEEP JUMPS
    // ==========================================
    function selectTab(tabId) {
        _st.mobDrawerOpen = false;
        if (typeof switchAdminTab === 'function') switchAdminTab(tabId);
    }

    function toggleRail() {
        _st.railCollapsed = !_st.railCollapsed;
        try { localStorage.setItem(RAIL_KEY, _st.railCollapsed ? '1' : '0'); } catch (e) {}
        const root = document.getElementById('aosShellRoot');
        if (root) root.classList.toggle('rail-collapsed', _st.railCollapsed);
        const btn = root?.querySelector('.aos-rail-brand button');
        if (btn) btn.textContent = _st.railCollapsed ? '❯' : '❮';
    }

    function toggleMobDrawer(open) {
        _st.mobDrawerOpen = Boolean(open);
        const root = document.getElementById('aosShellRoot');
        if (root) root.classList.toggle('mob-drawer-open', _st.mobDrawerOpen);
    }

    function jumpUploadTo(encodedArr) {
        try {
            const arr = JSON.parse(decodeURIComponent(encodedArr));
            if (!Array.isArray(arr) || !arr.length) return;
            adminSelectedPath = arr;
            recordRecentFolder(arr);
            selectTab('upload');
            setTimeout(() => { if (typeof refreshAutoMixAvailableCounts === 'function') refreshAutoMixAvailableCounts(); }, 100);
        } catch (e) {}
    }

    function jumpManageTo(encodedArr) {
        try {
            const arr = JSON.parse(decodeURIComponent(encodedArr));
            if (!Array.isArray(arr) || !arr.length) return;
            adminManageSelectedPath = arr;
            selectTab('manage');
        } catch (e) {}
    }

    function jumpFormulaTo(encodedArr) {
        try {
            const arr = JSON.parse(decodeURIComponent(encodedArr));
            if (!Array.isArray(arr) || !arr.length) return;
            adminFmPickPath = arr;
            selectTab('formula-sheets');
        } catch (e) {}
    }

    function runQuickCacheSync() {
        selectTab('settings');
        setTimeout(() => {
            if (typeof syncAllPhase2Caches === 'function') syncAllPhase2Caches();
        }, 120);
    }

    function runQuickBackup() {
        selectTab('health');
        setTimeout(() => {
            if (typeof downloadFullFirestoreBackupJson === 'function') downloadFullFirestoreBackupJson();
        }, 120);
    }

    // ==========================================
    // GLOBAL SHORTCUT & AUTOMATIC HOOKS
    // ==========================================
    if (!window._mcqsAosKeyBound) {
        window._mcqsAosKeyBound = true;
        document.addEventListener('keydown', (e) => {
            if (!document.getElementById('aosShellRoot')) return;
            if ((e.ctrlKey || e.metaKey) && String(e.key || '').toLowerCase() === 'k') {
                e.preventDefault();
                if (_st.cmdOpen) closeCommandPalette();
                else openCommandPalette();
            } else if (e.key === 'Escape' && _st.cmdOpen) {
                e.preventDefault();
                closeCommandPalette();
            }
        });
    }

    function installNonDestructiveAdminHooks() {
        // Track Cache Drift automatically on any bumpContentCacheVersion call
        if (typeof window.bumpContentCacheVersion === 'function' && !window.bumpContentCacheVersion.__aosWrapped) {
            const origBump = window.bumpContentCacheVersion;
            const wrapped = async function(...args) {
                incrementDrift(1);
                return origBump.apply(this, args);
            };
            wrapped.__aosWrapped = true;
            window.bumpContentCacheVersion = wrapped;
        }
        // Reset Drift automatically after syncAllPhase2Caches succeeds
        if (typeof window.syncAllPhase2Caches === 'function' && !window.syncAllPhase2Caches.__aosWrapped) {
            const origSync = window.syncAllPhase2Caches;
            const wrapped = async function(...args) {
                const res = await origSync.apply(this, args);
                clearDriftAndMarkSync();
                return res;
            };
            wrapped.__aosWrapped = true;
            window.syncAllPhase2Caches = wrapped;
        }
        // Record Backup timestamp automatically after JSON backup downloads
        if (typeof window.downloadFullFirestoreBackupJson === 'function' && !window.downloadFullFirestoreBackupJson.__aosWrapped) {
            const origBk = window.downloadFullFirestoreBackupJson;
            const wrapped = async function(...args) {
                const res = await origBk.apply(this, args);
                markBackupDone();
                return res;
            };
            wrapped.__aosWrapped = true;
            window.downloadFullFirestoreBackupJson = wrapped;
        }
        // Record recent upload folders automatically
        if (typeof window.handleAdminPathChange === 'function' && !window.handleAdminPathChange.__aosWrapped) {
            const origPath = window.handleAdminPathChange;
            const wrapped = function(...args) {
                const res = origPath.apply(this, args);
                if (Array.isArray(adminSelectedPath) && adminSelectedPath.length >= 2) {
                    recordRecentFolder(adminSelectedPath);
                }
                return res;
            };
            wrapped.__aosWrapped = true;
            window.handleAdminPathChange = wrapped;
        }
    }

    if (!window._mcqsAosModeGuardBound) {
        window._mcqsAosModeGuardBound = true;
        const syncAdminBodyClass = () => {
            const isAdm = window.McqsRouter
                ? (window.McqsRouter.getRoute().type === 'admin-panel')
                : (window.location.hash === '#/admin-panel' || window.location.pathname === '/admin-panel');
            if (!isAdm) document.body.classList.remove('admin-mode');
        };
        window.addEventListener('mcqs:routechange', syncAdminBodyClass);
        window.addEventListener('popstate', syncAdminBodyClass);
        window.addEventListener('hashchange', syncAdminBodyClass);
    }

    function onAdminPanelRendered(activeTab) {
        document.body.classList.add('admin-mode');
        installNonDestructiveAdminHooks();
        _refreshTopDriftPill();
        if (activeTab === 'mission') {
            renderMissionControl(false);
        } else {
            fetchTelemetry(false); // Silently keeps rail badges fresh
        }
        if (activeTab === 'architect' && window.McqsAdminOSPro) {
            window.McqsAdminOSPro.renderSyllabusArchitect();
        } else if (activeTab === 'triage' && window.McqsAdminOSPro) {
            window.McqsAdminOSPro.renderTriageInbox('pending');
        }
        if (window.McqsAdminOSTurbo && typeof window.McqsAdminOSTurbo.mountForTab === 'function') {
            window.McqsAdminOSTurbo.mountForTab(activeTab);
        }
        if (window.McqsAdminOSIntel && typeof window.McqsAdminOSIntel.mountForTab === 'function') {
            window.McqsAdminOSIntel.mountForTab(activeTab);
        }
        if (window.McqsAdminStudio2050 && typeof window.McqsAdminStudio2050.mountForTab === 'function') {
            window.McqsAdminStudio2050.mountForTab(activeTab);
        }
        if (window.McqsAdminIngestion && typeof window.McqsAdminIngestion.mountForTab === 'function') {
            window.McqsAdminIngestion.mountForTab(activeTab);
        }
        if (window.McqsAdminArchetypes && typeof window.McqsAdminArchetypes.mountForTab === 'function') {
            window.McqsAdminArchetypes.mountForTab(activeTab);
        }
        if (window.McqsAdminBlueprint && typeof window.McqsAdminBlueprint.mountForTab === 'function') {
            window.McqsAdminBlueprint.mountForTab(activeTab);
        }
        if (window.McqsAdminLifecycle && typeof window.McqsAdminLifecycle.mountForTab === 'function') {
            window.McqsAdminLifecycle.mountForTab(activeTab);
        }
        if (window.McqsAdminPaperAssembler && typeof window.McqsAdminPaperAssembler.mountForTab === 'function') {
            window.McqsAdminPaperAssembler.mountForTab(activeTab);
        }
        if (window.McqsAdminMasterSync && typeof window.McqsAdminMasterSync.mountForTab === 'function') {
            window.McqsAdminMasterSync.mountForTab(activeTab);
        }
        if (window.McqsAdminObservability && typeof window.McqsAdminObservability.mountForTab === 'function') {
            window.McqsAdminObservability.mountForTab(activeTab);
        }
    }

    window.McqsAdminOS = {
        __version: '2050.1.0',
        invalidateTelemetry: () => { _st.telemetryFetchedAt = 0; },
        renderShellOpening,
        renderShellClosing,
        onAdminPanelRendered,
        renderMissionControl,
        selectTab,
        toggleRail,
        toggleMobDrawer,
        openCommandPalette,
        closeCommandPalette,
        jumpUploadTo,
        jumpManageTo,
        jumpFormulaTo,
        runQuickCacheSync,
        runQuickBackup,
        recordRecentFolder,
        incrementDrift,
        clearDriftAndMarkSync,
        markBackupDone,
        _hoverCmd: (idx) => { _st.cmdSelIdx = idx; _renderCommandResults(); },
        _execCmd
    };
})();