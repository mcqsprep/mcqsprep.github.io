// ==========================================
// 19. MCQsPrep ADMIN OS 2050 — MILESTONE 2 PRO WORKSPACES
//     1. Unified Syllabus Architect (VS Code Tree + Live All-in-One Inspector)
//     2. Content Power-Table (Audit Filters, Duplicate Finder & Bulk Move/Tag/Delete)
//     3. Split-Screen Student Triage Inbox (Reports + Doubts + 1-Click Inline Fix & Resolve)
//     (Lazy-loaded strictly inside Admin — 0 KB for Students)
// ==========================================
(function initMcqsAdminOsProV2() {
    if (window.McqsAdminOSPro && window.McqsAdminOSPro.__version === '2050.2.0') return;

    const MATH_DELIMS = [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\(', right: '\\)', display: false },
        { left: '\\[', right: '\\]', display: true }
    ];

    function _esc(s) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(s);
        return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _san(s) {
        if (typeof window.sanitizeHtml === 'function') return window.sanitizeHtml(s);
        return String(s ?? '');
    }

    function _stripHtml(s) {
        return String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    }

    function _injectProCss() {
        if (document.getElementById('mcqs-admin-os-pro-css')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-admin-os-pro-css';
        st.textContent = `
            /* Shared Pro Surfaces */
            .aosp-split {
                display: grid;
                grid-template-columns: minmax(290px, 380px) minmax(0, 1fr);
                gap: 14px;
                align-items: start;
            }
            .aosp-pane {
                background: linear-gradient(155deg, rgba(20, 26, 42, 0.96), rgba(11, 15, 25, 0.99));
                border: 1px solid rgba(148, 163, 184, 0.16);
                border-radius: 15px;
                padding: 15px 16px;
                box-shadow: 0 10px 28px rgba(0, 0, 0, 0.42);
                box-sizing: border-box;
            }
            .aosp-tree-scroll {
                max-height: 68vh;
                overflow-y: auto;
                padding-right: 4px;
            }
            .aosp-tree-node {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                padding: 6px 8px;
                border-radius: 8px;
                cursor: pointer;
                font-size: 12.5px;
                font-weight: 700;
                color: #cbd5e1;
                border: 1px solid transparent;
                margin-bottom: 2px;
                transition: 0.12s ease;
            }
            .aosp-tree-node:hover { background: rgba(255, 255, 255, 0.05); color: #fff; }
            .aosp-tree-node.selected {
                background: rgba(253, 184, 19, 0.16);
                border-color: rgba(253, 184, 19, 0.5);
                color: #fdb813;
            }
            .aosp-caret {
                width: 18px;
                height: 18px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border-radius: 5px;
                font-size: 10px;
                color: #94a3b8;
                flex-shrink: 0;
            }
            .aosp-caret:hover { background: rgba(255, 255, 255, 0.1); color: #fff; }
            .aosp-mini-tag {
                font-size: 9.5px;
                font-weight: 900;
                padding: 1px 6px;
                border-radius: 999px;
                white-space: nowrap;
            }
            .aosp-chip-bar {
                display: flex;
                flex-wrap: wrap;
                gap: 6px;
                margin: 10px 0 12px 0;
            }
            .aosp-chip {
                padding: 6px 11px;
                border-radius: 999px;
                font-size: 11.5px;
                font-weight: 800;
                border: 1px solid #334155;
                background: #0d1322;
                color: #94a3b8;
                cursor: pointer;
                font-family: inherit;
                transition: 0.13s ease;
            }
            .aosp-chip:hover { color: #fff; border-color: #fdb813; }
            .aosp-chip.active {
                background: rgba(253, 184, 19, 0.18);
                border-color: #fdb813;
                color: #fdb813;
            }
            .aosp-bulk-bar {
                position: sticky;
                top: 66px;
                z-index: 40;
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 8px;
                background: linear-gradient(135deg, rgba(253, 184, 19, 0.18), rgba(14, 19, 32, 0.98));
                border: 1.5px solid rgba(253, 184, 19, 0.55);
                border-radius: 12px;
                padding: 10px 14px;
                margin-bottom: 12px;
                box-shadow: 0 12px 28px rgba(0, 0, 0, 0.65);
            }
            .aosp-table-wrap {
                overflow-x: auto;
                border: 1px solid #263147;
                border-radius: 12px;
                background: #0b0f19;
            }
            .aosp-table {
                width: 100%;
                border-collapse: collapse;
                font-size: 12.5px;
                text-align: left;
                min-width: 780px;
            }
            .aosp-table th {
                background: #121829;
                color: #94a3b8;
                font-size: 11px;
                font-weight: 800;
                text-transform: uppercase;
                padding: 10px 11px;
                border-bottom: 1px solid #263147;
                white-space: nowrap;
            }
            .aosp-table td {
                padding: 10px 11px;
                border-bottom: 1px solid #1b2338;
                vertical-align: top;
                color: #e2e8f0;
            }
            .aosp-table tr:hover td { background: rgba(255, 255, 255, 0.025); }
            .aosp-table tr.is-checked td { background: rgba(253, 184, 19, 0.07); }
            .aosp-inbox-item {
                background: #0b101d;
                border: 1px solid #232d45;
                border-left: 4px solid #ef4444;
                border-radius: 11px;
                padding: 10px 12px;
                margin-bottom: 8px;
                cursor: pointer;
                transition: 0.14s ease;
            }
            .aosp-inbox-item.is-doubt { border-left-color: #f59e0b; }
            .aosp-inbox-item.is-resolved { border-left-color: #10b981; opacity: 0.68; }
            .aosp-inbox-item.selected {
                background: rgba(56, 189, 248, 0.12);
                border-color: rgba(56, 189, 248, 0.55);
            }
            .aosp-btn {
                border-radius: 9px;
                padding: 7px 12px;
                font-size: 12px;
                font-weight: 800;
                border: 1px solid #334155;
                background: #141a29;
                color: #e2e8f0;
                cursor: pointer;
                font-family: inherit;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 5px;
                transition: 0.13s ease;
            }
            .aosp-btn:hover:not(:disabled) { border-color: #fdb813; color: #fff; }
            .aosp-btn:disabled { opacity: 0.45; cursor: not-allowed; }
            .aosp-btn-green { background: linear-gradient(135deg, #10b981, #059669); color: #fff; border: none; }
            .aosp-btn-gold { background: linear-gradient(135deg, #fdb813, #f59e0b); color: #000; border: none; }
            .aosp-btn-red { background: rgba(239, 68, 68, 0.18); color: #f87171; border-color: rgba(239, 68, 68, 0.45); }
            @media (max-width: 980px) {
                .aosp-split { grid-template-columns: 1fr; }
                .aosp-tree-scroll { max-height: 44vh; }
            }
        `;
        document.head.appendChild(st);
    }

    // =========================================================================
    // 1. 🌳 UNIFIED SYLLABUS ARCHITECT (VS CODE TREE + LIVE ALL-IN-ONE INSPECTOR)
    // =========================================================================
    const _arch = {
        expanded: new Set(),
        selectedPath: '',
        search: '',
        allPathsCache: []
    };

    function _archGetNodeInfo(fullPath) {
        const parts = fullPath.split(' > ').filter(Boolean);
        const rawLeaf = parts[parts.length - 1] || '';
        const children = typeof getMergedChildKeysAtPath === 'function' ? getMergedChildKeysAtPath(parts) : [];
        const meta = (typeof customTopicTypes !== 'undefined' && customTopicTypes[fullPath]) || {};
        const editMeta = (typeof topicOverrides !== 'undefined' && topicOverrides?.editedPaths?.[fullPath]) || {};
        const displayName = editMeta.displayName || meta.displayName || rawLeaf;
        const type = editMeta.type || meta.type || (typeof inferTopicType === 'function' ? inferTopicType(fullPath, displayName, children.length > 0) : (children.length ? 'both' : 'mcq'));
        const icon = editMeta.icon || meta.icon || '';
        const prio = window.McqsSyllabusPriority ? window.McqsSyllabusPriority.getPriority(fullPath) : null;
        const fmCount = window.McqsFormulaHub ? window.McqsFormulaHub.getSheetCountForPath(fullPath) : 0;
        const ssEntry = window.subtopicSearchConfig?.enabledPaths?.[fullPath];
        const searchOn = Boolean(ssEntry && (ssEntry === true || ssEntry.enabled !== false));
        const inQuick = Boolean((window.sidebarConfig?.quickLinks || []).some(x => x.path === fullPath));
        const inEssential = Boolean((window.sidebarConfig?.essentialPractice || []).some(x => x.path === fullPath));
        return { parts, rawLeaf, displayName, type, icon, children, prio, fmCount, searchOn, inQuick, inEssential, docId: meta.docId || null };
    }

    function _archRenderTreeHtml() {
        const q = _arch.search.trim().toLowerCase();
        const roots = typeof getMergedChildKeysAtPath === 'function' ? getMergedChildKeysAtPath([]) : [];
        const lines = [];
        _arch.allPathsCache = [];

        function walk(pathArr, depth) {
            const kids = getMergedChildKeysAtPath(pathArr);
            kids.forEach(k => {
                if (depth === 0 && k === 'Daily Quiz Challenge') return;
                const next = [...pathArr, k];
                const full = next.join(' > ');
                _arch.allPathsCache.push(full);
                const info = _archGetNodeInfo(full);
                const hasKids = info.children.length > 0;
                const matchesSelf = !q || full.toLowerCase().includes(q) || info.displayName.toLowerCase().includes(q);
                const subLines = [];

                if (hasKids && (q || _arch.expanded.has(full))) {
                    const prevLen = lines.length;
                    walk(next, depth + 1);
                    while (lines.length > prevLen) subLines.push(lines.pop());
                    subLines.reverse();
                }

                if (matchesSelf || subLines.length > 0) {
                    const enc = encodeURIComponent(full);
                    const isSel = _arch.selectedPath === full;
                    const isOpen = q ? subLines.length > 0 : _arch.expanded.has(full);
                    const autoIc = (info.icon && info.icon !== 'NONE')
                        ? info.icon
                        : (info.icon === 'NONE' ? '' : (typeof getAutomaticIconForName === 'function' ? getAutomaticIconForName(info.displayName, info.type, full) : '📁'));

                    const badges = [
                        info.prio ? `<span class="aosp-mini-tag" style="background:${info.prio.tier === 'A' ? 'rgba(239,68,68,0.2)' : (info.prio.tier === 'B' ? 'rgba(245,158,11,0.2)' : 'rgba(56,189,248,0.18)')}; color:${info.prio.tier === 'A' ? '#f87171' : (info.prio.tier === 'B' ? '#fbbf24' : '#38bdf8')};">${info.prio.tier}</span>` : '',
                        info.fmCount > 0 ? `<span class="aosp-mini-tag" style="background:rgba(56,189,248,0.16); color:#38bdf8;">📐${info.fmCount}</span>` : '',
                        info.searchOn ? `<span title="Subtopic Search ON" style="font-size:10px;">🔍</span>` : '',
                        (info.inQuick || info.inEssential) ? `<span title="Pinned to Sidebar" style="font-size:10px;">🔗</span>` : ''
                    ].join('');

                    lines.push(`
                        <div class="aosp-tree-node ${isSel ? 'selected' : ''}" style="padding-left:${8 + depth * 15}px;" onclick="window.McqsAdminOSPro._archSelect('${enc}')">
                            <div style="display:flex; align-items:center; gap:5px; min-width:0; flex:1;">
                                <span class="aosp-caret" onclick="event.stopPropagation(); window.McqsAdminOSPro._archToggle('${enc}')">${hasKids ? (isOpen ? '▾' : '▸') : '•'}</span>
                                ${autoIc ? `<span style="font-size:13.5px; flex-shrink:0;">${autoIc}</span>` : ''}
                                <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${_esc(info.displayName.replace(/^\d+\.\s*/, ''))}</span>
                            </div>
                            <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">${badges}</div>
                        </div>
                    `);
                    subLines.forEach(sl => lines.push(sl));
                }
            });
        }

        if (!_arch.selectedPath && roots.length > 0) {
            _arch.selectedPath = roots[0];
            _arch.expanded.add(roots[0]);
        }
        walk([], 0);
        return lines.join('') || `<div style="text-align:center; padding:24px; color:#64748b; font-size:12.5px;">No matching folders found.</div>`;
    }

    function _archRenderInspectorHtml() {
        if (!_arch.selectedPath) {
            return `<div style="text-align:center; padding:48px 18px; color:#64748b;">
                <div style="font-size:38px; margin-bottom:8px;">🌳</div>
                <div style="font-size:15px; font-weight:800; color:#cbd5e1;">Select any Exam, Subject, or Chapter on the left</div>
                <div style="font-size:12.5px; margin-top:4px;">Edit its Name, Icon, Priority A/B/C, Search Bar, Quick Links, or add Subfolders in 1 click.</div>
            </div>`;
        }

        const full = _arch.selectedPath;
        const enc = encodeURIComponent(full);
        const info = _archGetNodeInfo(full);
        const encArr = encodeURIComponent(JSON.stringify(info.parts));
        const tier = info.prio?.tier || '';
        const prioNote = info.prio?.note || '';

        const tierBtn = (t, label, col, bg) => `
            <button type="button" onclick="window.McqsAdminOSPro._archSetPriority('${enc}', '${t}')" style="flex:1; min-width:68px; padding:7px 8px; border-radius:9px; font-size:12px; font-weight:900; cursor:pointer; font-family:inherit; border:1.5px solid ${tier === t ? col : '#334155'}; background:${tier === t ? bg : '#0b101d'}; color:${tier === t ? col : '#94a3b8'};">${label}</button>
        `;

        return `
            <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px; padding-bottom:12px; margin-bottom:14px; border-bottom:1px solid rgba(255,255,255,0.08);">
                <div style="min-width:0; flex:1;">
                    <div style="font-size:11px; font-weight:800; color:#38bdf8; word-break:break-word;">${_esc(full)}</div>
                    <h3 style="margin:3px 0 0 0; font-size:19px; font-weight:900; color:#fff;">${_esc(info.displayName.replace(/^\d+\.\s*/, ''))} <span style="font-size:11px; color:#94a3b8; font-weight:700;">(${info.children.length} subfolders)</span></h3>
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    <button type="button" class="aosp-btn aosp-btn-green" onclick="window.McqsAdminOS.jumpUploadTo('${encArr}')">➕ Upload MCQs</button>
                    <button type="button" class="aosp-btn" onclick="window.McqsAdminOS.jumpManageTo('${encArr}')">⚡ Power-Table</button>
                    <button type="button" class="aosp-btn" style="color:#38bdf8; border-color:rgba(56,189,248,0.4);" onclick="window.McqsAdminOS.jumpFormulaTo('${encArr}')">📐 Formulas (${info.fmCount})</button>
                </div>
            </div>

            <!-- 1. IDENTITY & TYPE -->
            <div style="background:#0b101d; border:1px solid #232d45; border-radius:12px; padding:13px 14px; margin-bottom:12px;">
                <div style="font-size:11px; font-weight:900; color:#fdb813; text-transform:uppercase; margin-bottom:9px;">1. Folder Identity, Icon &amp; Type</div>
                <div style="display:grid; grid-template-columns:1.5fr 0.9fr 1fr; gap:9px; margin-bottom:9px;">
                    <div>
                        <label class="admin-label" style="margin-bottom:4px;">Display Name</label>
                        <input type="text" id="archNameInp" class="input-field" value="${_esc(info.displayName)}" style="margin:0; padding:8px 10px; font-size:13px;">
                    </div>
                    <div>
                        <label class="admin-label" style="margin-bottom:4px;">Icon (or NONE)</label>
                        <input type="text" id="archIconInp" class="input-field" value="${_esc(info.icon)}" placeholder="Auto" maxlength="16" style="margin:0; padding:8px 10px; font-size:13px; text-align:center;">
                    </div>
                    <div>
                        <label class="admin-label" style="margin-bottom:4px;">Folder Type</label>
                        <select id="archTypeSel" class="input-field" style="margin:0; padding:8px 10px; font-size:12.5px;">
                            <option value="both" ${info.type === 'both' ? 'selected' : ''}>📂 Parent Category</option>
                            <option value="mcq" ${info.type === 'mcq' ? 'selected' : ''}>📝 MCQs Practice</option>
                            <option value="pdf" ${info.type === 'pdf' ? 'selected' : ''}>📄 PDF Library</option>
                        </select>
                    </div>
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                    <div style="display:flex; gap:6px;">
                        <button type="button" class="aosp-btn" style="padding:5px 10px; font-size:11px;" onclick="document.getElementById('archIconInp').value='';">✨ Auto Icon</button>
                        <button type="button" class="aosp-btn" style="padding:5px 10px; font-size:11px;" onclick="document.getElementById('archIconInp').value='NONE';">🚫 No Icon</button>
                    </div>
                    <button type="button" class="aosp-btn aosp-btn-gold" onclick="window.McqsAdminOSPro._archSaveIdentity('${enc}')">💾 Save Identity</button>
                </div>
            </div>

            <!-- 2. SYLLABUS PRIORITY A/B/C + WEIGHTAGE -->
            <div style="background:#0b101d; border:1px solid #232d45; border-radius:12px; padding:13px 14px; margin-bottom:12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:9px; flex-wrap:wrap; gap:6px;">
                    <span style="font-size:11px; font-weight:900; color:#10b981; text-transform:uppercase;">2. Syllabus Priority &amp; Exam Weightage Badge</span>
                    <span style="font-size:11px; color:#64748b;">Syncs live to /syllabus &amp; chapter cards</span>
                </div>
                <div style="display:flex; gap:7px; flex-wrap:wrap; margin-bottom:9px;">
                    ${tierBtn('A', '🔥 Priority A', '#ef4444', 'rgba(239,68,68,0.18)')}
                    ${tierBtn('B', '⚡ Priority B', '#f59e0b', 'rgba(245,158,11,0.18)')}
                    ${tierBtn('C', '📌 Priority C', '#38bdf8', 'rgba(56,189,248,0.18)')}
                    ${tierBtn('', '— Clear', '#cbd5e1', 'rgba(148,163,184,0.16)')}
                </div>
                <div style="display:flex; gap:8px;">
                    <input type="text" id="archPrioNoteInp" class="input-field" value="${_esc(prioNote)}" placeholder="Weightage note (e.g. 3–4 Qs/yr, High Yield)" maxlength="32" style="margin:0; flex:1; padding:7px 10px; font-size:12.5px;">
                    <button type="button" class="aosp-btn" onclick="window.McqsAdminOSPro._archSetPriority('${enc}', '${tier || 'A'}')">💾 Save Note</button>
                </div>
            </div>

            <!-- 3. SMART SWITCHES (SEARCH BAR, SIDEBAR PINS, DIFFICULTY INJECTOR) -->
            <div style="background:#0b101d; border:1px solid #232d45; border-radius:12px; padding:13px 14px; margin-bottom:12px;">
                <div style="font-size:11px; font-weight:900; color:#c084fc; text-transform:uppercase; margin-bottom:9px;">3. 1-Click Smart Controls</div>
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:8px;">
                    <button type="button" class="aosp-btn" style="border-color:${info.searchOn ? '#10b981' : '#334155'}; color:${info.searchOn ? '#34d399' : '#94a3b8'};" onclick="window.McqsAdminOSPro._archToggleSearch('${enc}')">
                        🔍 Search Bar: ${info.searchOn ? 'ON' : 'OFF'}
                    </button>
                    <button type="button" class="aosp-btn" style="border-color:${info.inQuick ? '#c084fc' : '#334155'}; color:${info.inQuick ? '#c084fc' : '#94a3b8'};" onclick="window.McqsAdminOSPro._archToggleSidebarPin('${enc}', 'quickLinks')">
                        🔗 Quick Links: ${info.inQuick ? 'PINNED' : 'OFF'}
                    </button>
                    <button type="button" class="aosp-btn" style="border-color:${info.inEssential ? '#fdb813' : '#334155'}; color:${info.inEssential ? '#fdb813' : '#94a3b8'};" onclick="window.McqsAdminOSPro._archToggleSidebarPin('${enc}', 'essentialPractice')">
                        ⚡ Essential: ${info.inEssential ? 'PINNED' : 'OFF'}
                    </button>
                    <button type="button" class="aosp-btn" style="border-color:rgba(253,184,19,0.45); color:#fdb813;" onclick="window.McqsAdminOSPro._archAddDiffSet('${enc}')">
                        🟢🟡🔴⚡ + 4 Difficulty Tiers
                    </button>
                </div>
            </div>

            <!-- 4. QUICK BATCH ADD SUBFOLDERS INSIDE SELECTED -->
            <div style="background:#0b101d; border:1px solid #232d45; border-radius:12px; padding:13px 14px; margin-bottom:12px;">
                <div style="font-size:11px; font-weight:900; color:#38bdf8; text-transform:uppercase; margin-bottom:7px;">4. Quick Batch Create Subfolders Inside "${_esc(info.displayName.replace(/^\d+\.\s*/, ''))}"</div>
                <textarea id="archQuickKidsTxt" class="input-field" style="min-height:66px; font-size:12.5px; margin-bottom:8px;" placeholder="Type 1 folder name per line (e.g.&#10;01. Electrostatics&#10;02. Current Electricity)"></textarea>
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                    <label style="display:flex; align-items:center; gap:7px; font-size:12px; color:#cbd5e1; cursor:pointer;">
                        <input type="checkbox" id="archQuickKidsDiffCb" style="accent-color:#fdb813;">
                        <span>Auto-add Easy/Med/Hard/Mixed inside each</span>
                    </label>
                    <button type="button" class="aosp-btn aosp-btn-green" onclick="window.McqsAdminOSPro._archCreateQuickKids('${enc}')">+ Create Subfolders</button>
                </div>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding-top:4px;">
                <button type="button" class="aosp-btn" onclick="jumpToSection(${JSON.stringify(info.parts).replace(/"/g, '&quot;')})">👁️ Open Live Student View ↗</button>
                <button type="button" class="aosp-btn aosp-btn-red" onclick="window.McqsAdminOSPro._archDeleteNode('${enc}')">🗑️ Delete Folder</button>
            </div>
        `;
    }

    async function renderSyllabusArchitect() {
        _injectProCss();
        const mount = document.getElementById('admin-architect-view');
        if (!mount) return;

        if (window.McqsSyllabusPriority) await window.McqsSyllabusPriority.fetchFromCloud(false);
        if (window.McqsFormulaHub) await window.McqsFormulaHub.fetchIndex(false);

        mount.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
                <div style="display:flex; gap:7px; flex-wrap:wrap;">
                    <button type="button" class="aosp-btn aosp-btn-gold" onclick="window.McqsAdminOSPro._archNewRootExam()">+ New Exam</button>
                    <button type="button" class="aosp-btn" onclick="window.McqsAdminOSPro._archExpandCollapseAll(true)">⊞ Expand All</button>
                    <button type="button" class="aosp-btn" onclick="window.McqsAdminOSPro._archExpandCollapseAll(false)">⊟ Collapse</button>
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    <button type="button" class="aosp-btn" style="font-size:11px; padding:5px 10px;" onclick="switchAdminTab('syllabus-priority')">🗺️ Bulk Priority Matrix</button>
                    <button type="button" class="aosp-btn" style="font-size:11px; padding:5px 10px;" onclick="switchAdminTab('sidebar-links')">🔗 All Sidebar Links</button>
                    <button type="button" class="aosp-btn" style="font-size:11px; padding:5px 10px;" onclick="switchAdminTab('edit-topics')">🗂️ Classic Topic List</button>
                </div>
            </div>

            <div class="aosp-split">
                <section class="aosp-pane">
                    <input type="text" id="archTreeSearchInp" class="input-field" value="${_esc(_arch.search)}" placeholder="🔍 Filter exams, subjects, chapters..." oninput="window.McqsAdminOSPro._archSearch(this.value)" style="margin:0 0 10px 0; padding:8px 11px; font-size:12.5px;">
                    <div id="archTreeContainer" class="aosp-tree-scroll">${_archRenderTreeHtml()}</div>
                </section>

                <section class="aosp-pane" id="archInspectorPane">${_archRenderInspectorHtml()}</section>
            </div>
        `;
    }

    function _archRefreshDom() {
        const t = document.getElementById('archTreeContainer');
        const ins = document.getElementById('archInspectorPane');
        if (t) t.innerHTML = _archRenderTreeHtml();
        if (ins) ins.innerHTML = _archRenderInspectorHtml();
    }

    // =========================================================================
    // 2. ⚡ CONTENT POWER-TABLE (AUDIT FILTERS, DUPLICATE CLEANER & BULK OPS)
    // =========================================================================
    const _pt = {
        items: [],
        lastDoc: null,
        hasMore: false,
        loading: false,
        filterChip: 'all', // 'all'|'mcq'|'pdf'|'no_exp'|'no_pyq'|'no_ncert'|'numerical'|'dupes'
        search: '',
        selectedIds: new Set(),
        dupeIds: new Set(),
        extraDupeIds: new Set()
    };

    function _ptComputeDuplicates() {
        _pt.dupeIds = new Set();
        _pt.extraDupeIds = new Set();
        const sigMap = new Map();
        _pt.items.forEach(item => {
            if (item.isPdf) return;
            const stem = _stripHtml(item.rawQuestionText || item.question || '').toLowerCase().slice(0, 140);
            const optA = _stripHtml(item.options?.A || '').toLowerCase().slice(0, 60);
            if (!stem) return;
            const sig = `${stem}||${optA}`;
            if (sigMap.has(sig)) {
                _pt.dupeIds.add(sigMap.get(sig));
                _pt.dupeIds.add(item.id);
                _pt.extraDupeIds.add(item.id);
            } else {
                sigMap.set(sig, item.id);
            }
        });
    }

    function _ptGetFilteredItems() {
        const q = _pt.search.trim().toLowerCase();
        return _pt.items.filter(it => {
            if (_pt.filterChip === 'mcq' && it.isPdf) return false;
            if (_pt.filterChip === 'pdf' && !it.isPdf) return false;
            if (_pt.filterChip === 'no_exp' && (it.isPdf || _stripHtml(it.explanation).length > 3)) return false;
            if (_pt.filterChip === 'no_pyq' && (it.isPdf || String(it.pyqTag || '').trim())) return false;
            if (_pt.filterChip === 'no_ncert' && (it.isPdf || String(it.ncertRef || '').trim())) return false;
            if (_pt.filterChip === 'numerical' && it.questionType !== 'numerical') return false;
            if (_pt.filterChip === 'drafts' && it.lifecycleStatus !== 'draft' && it.lifecycleStatus !== 'verified') return false;
            if (_pt.filterChip === 'dupes' && !_pt.dupeIds.has(it.id)) return false;

            if (q) {
                const hay = `${it.path || ''} ${it.title || ''} ${_stripHtml(it.question)} ${it.pyqTag || ''} ${it.ncertRef || ''} ${it.level || ''}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }

    async function _ptFetch(isLoadMore = false) {
        if (_pt.loading) return;
        _pt.loading = true;
        const bodyMount = document.getElementById('ptTableBodyMount');
        if (!isLoadMore) {
            _pt.items = [];
            _pt.lastDoc = null;
            _pt.selectedIds.clear();
            if (bodyMount) bodyMount.innerHTML = `<div style="text-align:center; padding:34px; color:#fdb813; font-weight:800;">⚡ Scanning Content Bank...</div>`;
        }

        try {
            let qRef = db.collection('content');
            const selPath = Array.isArray(adminManageSelectedPath) ? adminManageSelectedPath.join(' > ') : '';
            if (selPath) {
                qRef = qRef.where('path', '>=', selPath).where('path', '<=', selPath + '\uf8ff');
            } else {
                qRef = qRef.orderBy('timestamp', 'desc');
            }
            if (isLoadMore && _pt.lastDoc) qRef = qRef.startAfter(_pt.lastDoc);
            const snap = await qRef.limit(200).get();

            _pt.hasMore = snap.docs.length >= 200;
            if (snap.docs.length > 0) _pt.lastDoc = snap.docs[snap.docs.length - 1];

            snap.forEach(doc => {
                const d = doc.data();
                if (typeof loadedItemsCache === 'object') loadedItemsCache[doc.id] = d;
                const isPdf = d.type === 'material' || d.type === 'pdf' || Boolean(d.fileUrl);
                _pt.items.push({ id: doc.id, isPdf, ...d });
            });
            _ptComputeDuplicates();
        } catch (e) {
            if (typeof showNotification === 'function') showNotification('❌ Fetch error: ' + e.message);
        }
        _pt.loading = false;
        _ptRenderRowsAndChips();
    }

    function _ptRenderRowsAndChips() {
        const chipMount = document.getElementById('ptChipsMount');
        const bulkMount = document.getElementById('ptBulkBarMount');
        const bodyMount = document.getElementById('ptTableBodyMount');
        if (!bodyMount) return;

        const counts = {
            all: _pt.items.length,
            mcq: _pt.items.filter(x => !x.isPdf).length,
            pdf: _pt.items.filter(x => x.isPdf).length,
            no_exp: _pt.items.filter(x => !x.isPdf && _stripHtml(x.explanation).length <= 3).length,
            no_pyq: _pt.items.filter(x => !x.isPdf && !String(x.pyqTag || '').trim()).length,
            no_ncert: _pt.items.filter(x => !x.isPdf && !String(x.ncertRef || '').trim()).length,
            numerical: _pt.items.filter(x => x.questionType === 'numerical').length,
            dupes: _pt.dupeIds.size
        };

        if (chipMount) {
            const defs = [
                { id: 'all', lbl: `All (${counts.all})` },
                { id: 'mcq', lbl: `📝 MCQs (${counts.mcq})` },
                { id: 'pdf', lbl: `📄 PDFs (${counts.pdf})` },
                { id: 'no_exp', lbl: `⚠️ Missing Exp (${counts.no_exp})` },
                { id: 'no_pyq', lbl: `🏆 No PYQ (${counts.no_pyq})` },
                { id: 'no_ncert', lbl: `📖 No NCERT (${counts.no_ncert})` },
                { id: 'numerical', lbl: `🔢 Numerical (${counts.numerical})` },
                { id: 'drafts', lbl: `📝 Drafts (${_pt.items.filter(x => x.lifecycleStatus === 'draft' || x.lifecycleStatus === 'verified').length})` },
                { id: 'dupes', lbl: `🔁 Duplicates (${counts.dupes})` }
            ];
            chipMount.innerHTML = defs.map(c =>
                `<button type="button" class="aosp-chip ${_pt.filterChip === c.id ? 'active' : ''}" onclick="window.McqsAdminOSPro._ptSetChip('${c.id}')">${c.lbl}</button>`
            ).join('') + (_pt.extraDupeIds.size > 0
                ? `<button type="button" class="aosp-chip" style="border-color:#ef4444; color:#f87171;" onclick="window.McqsAdminOSPro._ptSelectExtraDupes()">🧹 Auto-Select ${_pt.extraDupeIds.size} Redundant Copies</button>`
                : '');
        }

        const filtered = _ptGetFilteredItems();

        if (bulkMount) {
            if (_pt.selectedIds.size > 0) {
                bulkMount.style.display = 'flex';
                bulkMount.innerHTML = `
                    <div style="display:flex; align-items:center; gap:8px;">
                        <b style="color:#fdb813; font-size:13px;">☑️ ${_pt.selectedIds.size} Selected</b>
                        <button type="button" class="aosp-btn" style="padding:4px 9px; font-size:11px;" onclick="window.McqsAdminOSPro._ptSelectAllShown(false)">Clear</button>
                    </div>
                    <div style="display:flex; gap:7px; flex-wrap:wrap;">
                        <button type="button" class="aosp-btn aosp-btn-green" onclick="window.McqsAdminOSPro._ptBulkPublish()">🚀 Publish</button>
                        <button type="button" class="aosp-btn" onclick="window.McqsAdminOSPro._ptBulkMove()">📦 Move Folder</button>
                        <select onchange="if(this.value){ window.McqsAdminOSPro._ptBulkDiff(this.value); this.value=''; }" style="padding:6px 9px; border-radius:8px; border:1px solid #334155; background:#0d1322; color:#fff; font-size:11.5px; font-weight:800; margin:0;">
                            <option value="">🎯 Set Difficulty...</option>
                            <option value="Easy">🟢 Easy</option>
                            <option value="Medium">🟡 Medium</option>
                            <option value="Hard">🔴 Hard</option>
                            <option value="Mixed">⚡ Mixed</option>
                        </select>
                        <button type="button" class="aosp-btn" onclick="window.McqsAdminOSPro._ptBulkTag('pyqTag', 'PYQ Tag (e.g. NEET 2024)')">🏆 Tag PYQ</button>
                        <button type="button" class="aosp-btn" onclick="window.McqsAdminOSPro._ptBulkTag('ncertRef', 'NCERT Ref (e.g. Class 11 • Pg 42)')">📖 Tag NCERT</button>
                        <button type="button" class="aosp-btn aosp-btn-red" onclick="window.McqsAdminOSPro._ptBulkDelete()">🗑️ Delete (${_pt.selectedIds.size})</button>
                    </div>
                `;
            } else {
                bulkMount.style.display = 'none';
            }
        }

        if (!filtered.length) {
            bodyMount.innerHTML = `<div style="text-align:center; padding:34px; color:#64748b; border:1px dashed #263147; border-radius:12px;">No items match your current folder or audit filter.</div>`;
            return;
        }

        const rowsHtml = filtered.map((it, idx) => {
            const isCk = _pt.selectedIds.has(it.id);
            const titleSnippet = it.isPdf
                ? `📄 ${_esc(it.title || 'Study Material PDF')}`
                : _esc(_stripHtml(it.rawQuestionText || it.question || 'Image Question').slice(0, 145));
            const ansText = it.isPdf
                ? `<a href="${_esc(it.fileUrl)}" target="_blank" rel="noopener" style="color:#fdb813; font-weight:800; text-decoration:none;">Open ↗</a>`
                : (it.questionType === 'numerical'
                    ? `<span style="color:#c084fc; font-weight:900;">🔢 ${_esc(it.numericalAnswer)}</span>`
                    : `<span style="color:#10b981; font-weight:900;">${_esc((it.correctAnswers || []).join(', ') || '—')}</span>`);
            const shortPath = String(it.path || 'Uncategorized').split(' > ').slice(-3).join(' › ');
            const hasExp = !it.isPdf && _stripHtml(it.explanation).length > 3;

            const badges = [
                !it.isPdf && it.level ? `<span class="aosp-mini-tag" style="background:#1e293b; color:#cbd5e1;">${_esc(it.level)}</span>` : '',
                it.pyqTag ? `<span class="aosp-mini-tag" style="background:rgba(253,184,19,0.16); color:#fdb813;">🏆 ${_esc(it.pyqTag)}</span>` : '',
                it.ncertRef ? `<span class="aosp-mini-tag" style="background:rgba(56,189,248,0.16); color:#38bdf8;">📖 ${_esc(it.ncertRef)}</span>` : '',
                (!it.isPdf && !hasExp) ? `<span class="aosp-mini-tag" style="background:rgba(239,68,68,0.16); color:#f87171;">No Exp</span>` : '',
                _pt.extraDupeIds.has(it.id) ? `<span class="aosp-mini-tag" style="background:rgba(239,68,68,0.22); color:#fca5a5;">🔁 Dupe</span>` : ''
            ].join(' ');

            return `
                <tr class="${isCk ? 'is-checked' : ''}">
                    <td style="width:32px;"><input type="checkbox" ${isCk ? 'checked' : ''} onchange="window.McqsAdminOSPro._ptToggleSelect('${it.id}', this.checked)" style="accent-color:#fdb813; width:16px; height:16px; cursor:pointer;"></td>
                    <td style="width:34px; color:#64748b; font-weight:800;">${idx + 1}</td>
                    <td style="min-width:260px;">
                        <div style="font-weight:700; color:#fff; line-height:1.45; margin-bottom:4px;">${titleSnippet}</div>
                        <div style="display:flex; gap:5px; flex-wrap:wrap; align-items:center;">
                            <span style="font-size:10.5px; color:#64748b;">${_esc(shortPath)}</span>
                            ${badges}
                        </div>
                    </td>
                    <td style="white-space:nowrap;">${ansText}</td>
                    <td style="white-space:nowrap;">
                        <button type="button" class="aosp-btn" style="padding:4px 9px; font-size:11px; color:#38bdf8;" onclick="${it.isPdf ? `promptEditPdfMaterial('${it.id}')` : `openEditModal('${it.id}')`}">✏️</button>
                        <button type="button" class="aosp-btn aosp-btn-red" style="padding:4px 9px; font-size:11px;" onclick="window.McqsAdminOSPro._ptDeleteOne('${it.id}')">🗑️</button>
                    </td>
                </tr>
            `;
        }).join('');

        bodyMount.innerHTML = `
            <div class="aosp-table-wrap">
                <table class="aosp-table">
                    <thead>
                        <tr>
                            <th><input type="checkbox" onchange="window.McqsAdminOSPro._ptSelectAllShown(this.checked)" style="accent-color:#fdb813; width:16px; height:16px; cursor:pointer;"></th>
                            <th>#</th>
                            <th>Question / PDF &amp; Metadata</th>
                            <th>Ans / Link</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
            ${_pt.hasMore ? `<div style="text-align:center; margin-top:12px;"><button type="button" class="aosp-btn aosp-btn-gold" onclick="window.McqsAdminOSPro._ptLoadMore()">⬇️ Load Next 200 Items</button></div>` : ''}
        `;
    }

    function renderPowerTable() {
        _injectProCss();
        const mount = document.getElementById('admin-manage-view');
        if (!mount) return;

        mount.innerHTML = `
            <div class="aosp-pane" style="margin-bottom:14px;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                    <h3 style="margin:0; font-size:16px; color:#fff;">⚡ Content Power-Table &amp; Audit Studio</h3>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <input type="text" id="ptSearchInp" class="input-field" value="${_esc(_pt.search)}" placeholder="🔍 Instant search loaded MCQs/PDFs..." oninput="window.McqsAdminOSPro._ptSetSearch(this.value)" style="margin:0; width:240px; padding:7px 11px; font-size:12.5px;">
                        <button type="button" class="aosp-btn aosp-btn-gold" onclick="window.McqsAdminOSPro._ptRefetch()">🔄 Fetch Folder</button>
                    </div>
                </div>
                <div id="manage-path-selectors" style="display:flex; gap:10px; flex-wrap:wrap;"></div>
                <div id="ptChipsMount" class="aosp-chip-bar"></div>
            </div>

            <div id="ptBulkBarMount" class="aosp-bulk-bar" style="display:none;"></div>
            <div id="ptTableBodyMount"></div>
        `;
        if (typeof _buildManageSelectors === 'function') _buildManageSelectors();
        _ptFetch(false);
    }

    // =========================================================================
    // 3. 📥 SPLIT-SCREEN STUDENT TRIAGE INBOX (REPORTS + DOUBTS + 1-CLICK FIX)
    // =========================================================================
    const _tr = {
        items: [],
        filter: 'pending', // 'pending' | 'reports' | 'doubts' | 'resolved' | 'all'
        selectedKey: '',
        loadedMcq: null,
        loadingMcq: false
    };

    async function _trLoadAll() {
        const listEl = document.getElementById('trInboxListMount');
        if (listEl) listEl.innerHTML = `<div style="text-align:center; padding:26px; color:#fdb813; font-weight:800;">Loading student reports &amp; doubts...</div>`;
        try {
            const [repSnap, dbtSnap] = await Promise.all([
                db.collection('reported_mistakes').orderBy('timestamp', 'desc').limit(80).get(),
                db.collection('flagged_doubts').orderBy('timestamp', 'desc').limit(80).get()
            ]);
            const merged = [];
            repSnap.forEach(doc => {
                const d = doc.data();
                merged.push({ key: 'rep_' + doc.id, id: doc.id, col: 'reported_mistakes', kind: 'report', tsMs: d.timestamp?.toMillis?.() || 0, ...d });
            });
            dbtSnap.forEach(doc => {
                const d = doc.data();
                merged.push({ key: 'dbt_' + doc.id, id: doc.id, col: 'flagged_doubts', kind: 'doubt', tsMs: d.timestamp?.toMillis?.() || 0, ...d });
            });
            merged.sort((a, b) => b.tsMs - a.tsMs);
            _tr.items = merged;

            const filtered = _trGetFiltered();
            if (filtered.length > 0 && !filtered.some(x => x.key === _tr.selectedKey)) {
                await _trSelectItem(filtered[0].key, false);
            } else if (!filtered.length) {
                _tr.selectedKey = '';
                _tr.loadedMcq = null;
            }
            _trRenderDom();
        } catch (e) {
            if (listEl) listEl.innerHTML = `<p style="color:#f87171;">Error: ${_esc(e.message)}</p>`;
        }
    }

    function _trGetFiltered() {
        return _tr.items.filter(it => {
            const isRes = it.status === 'resolved';
            if (_tr.filter === 'pending') return !isRes;
            if (_tr.filter === 'resolved') return isRes;
            if (_tr.filter === 'reports') return it.kind === 'report';
            if (_tr.filter === 'doubts') return it.kind === 'doubt';
            return true;
        });
    }

    async function _trSelectItem(key, rerender = true) {
        _tr.selectedKey = key;
        _tr.loadedMcq = null;
        const item = _tr.items.find(x => x.key === key);
        if (!item) { if (rerender) _trRenderDom(); return; }

        _tr.loadingMcq = true;
        if (rerender) _trRenderDom();
        if (item.questionId) {
            try {
                const snap = await db.collection('content').doc(item.questionId).get();
                if (snap.exists) _tr.loadedMcq = { id: snap.id, ...snap.data() };
            } catch (e) {}
        }
        _tr.loadingMcq = false;
        if (rerender) _trRenderDom();
    }

    function _trRenderDom() {
        const listEl = document.getElementById('trInboxListMount');
        const workEl = document.getElementById('trWorkbenchMount');
        const chipsEl = document.getElementById('trFilterChipsMount');
        if (!listEl || !workEl) return;

        const pendCnt = _tr.items.filter(x => x.status !== 'resolved').length;
        const repCnt = _tr.items.filter(x => x.kind === 'report' && x.status !== 'resolved').length;
        const dbtCnt = _tr.items.filter(x => x.kind === 'doubt' && x.status !== 'resolved').length;

        if (chipsEl) {
            const defs = [
                { id: 'pending', lbl: `⏳ Pending (${pendCnt})` },
                { id: 'reports', lbl: `🚨 Reports (${repCnt} open)` },
                { id: 'doubts', lbl: `🚩 Doubts (${dbtCnt} open)` },
                { id: 'resolved', lbl: '✅ Resolved' },
                { id: 'all', lbl: `All (${_tr.items.length})` }
            ];
            chipsEl.innerHTML = defs.map(c => `<button type="button" class="aosp-chip ${_tr.filter === c.id ? 'active' : ''}" onclick="window.McqsAdminOSPro._trSetFilter('${c.id}')">${c.lbl}</button>`).join('');
        }

        const filtered = _trGetFiltered();
        if (!filtered.length) {
            listEl.innerHTML = `<div style="text-align:center; padding:30px 12px; color:#10b981; font-weight:800;">✅ Inbox Zero! Nothing pending here.</div>`;
        } else {
            listEl.innerHTML = filtered.map(it => {
                const isRes = it.status === 'resolved';
                const sel = it.key === _tr.selectedKey;
                const when = it.tsMs ? new Date(it.tsMs).toLocaleDateString() : '';
                return `
                    <div class="aosp-inbox-item ${it.kind === 'doubt' ? 'is-doubt' : ''} ${isRes ? 'is-resolved' : ''} ${sel ? 'selected' : ''}" onclick="window.McqsAdminOSPro._trSelect('${it.key}')">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
                            <span style="font-size:10.5px; font-weight:900; color:${it.kind === 'report' ? '#f87171' : '#fbbf24'};">${it.kind === 'report' ? '🚨 MISTAKE REPORT' : '🚩 FLAGGED DOUBT'}</span>
                            <span style="font-size:10px; color:#64748b;">${isRes ? '✅ Done' : when}</span>
                        </div>
                        <div style="font-size:12.5px; font-weight:800; color:#fff; margin-bottom:3px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${_esc(_stripHtml(it.questionText || 'Reported Question').slice(0, 85))}</div>
                        <div style="font-size:11px; color:#94a3b8;">${_esc(it.studentName || 'Student')}${it.reason ? ` • <b style="color:#fca5a5;">${_esc(it.reason)}</b>` : ''}</div>
                    </div>
                `;
            }).join('');
        }

        const active = _tr.items.find(x => x.key === _tr.selectedKey);
        if (!active) {
            workEl.innerHTML = `<div style="text-align:center; padding:54px 18px; color:#64748b;"><div style="font-size:40px; margin-bottom:8px;">📥</div><b style="color:#cbd5e1;">Select a student report or doubt on the left</b><div style="font-size:12.5px; margin-top:4px;">Edit the live MCQ right here and resolve in 1 click.</div></div>`;
            return;
        }

        const q = _tr.loadedMcq;
        const headerBox = `
            <div style="background:${active.kind === 'report' ? 'rgba(239,68,68,0.1)' : 'rgba(245,158,11,0.1)'}; border:1px solid ${active.kind === 'report' ? 'rgba(239,68,68,0.4)' : 'rgba(245,158,11,0.4)'}; border-radius:11px; padding:11px 13px; margin-bottom:13px;">
                <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:6px; margin-bottom:4px;">
                    <span style="font-size:11.5px; font-weight:900; color:${active.kind === 'report' ? '#f87171' : '#fbbf24'};">${active.kind === 'report' ? `🚨 Issue: ${_esc(active.reason || 'Mistake Reported')}` : '🚩 Student Flagged Doubt'}</span>
                    <span style="font-size:11px; color:#94a3b8;">By <b>${_esc(active.studentName || 'Student')}</b> • ${_esc(active.path || 'General')}</span>
                </div>
                ${active.description ? `<div style="font-size:12.5px; color:#f1f5f9;">"${_esc(active.description)}"</div>` : ''}
            </div>
        `;

        if (_tr.loadingMcq) {
            workEl.innerHTML = headerBox + `<div style="text-align:center; padding:34px; color:#fdb813;">Loading live MCQ document...</div>`;
            return;
        }

        if (!q) {
            workEl.innerHTML = headerBox + `
                <div style="background:#0b101d; border:1px solid #263147; border-radius:11px; padding:14px; margin-bottom:12px;">
                    <div style="font-size:12px; color:#f87171; font-weight:800; margin-bottom:6px;">⚠️ Original MCQ document was already deleted or not found in database.</div>
                    <div style="font-size:13px; color:#cbd5e1;">${_san(active.questionText || '')}</div>
                </div>
                <button type="button" class="aosp-btn aosp-btn-green" onclick="window.McqsAdminOSPro._trResolveOnly('${active.key}')">✅ Mark Ticket Resolved</button>
            `;
            return;
        }

        const corr = Array.isArray(q.correctAnswers) ? q.correctAnswers : [];
        workEl.innerHTML = headerBox + `
            <div style="display:flex; flex-direction:column; gap:9px;">
                <div>
                    <label class="admin-label" style="margin-bottom:4px;">Live Question Text</label>
                    <textarea id="trEditQ" class="input-field" style="min-height:74px; margin:0; font-size:13.5px;">${_esc(q.question || '')}</textarea>
                </div>
                ${q.questionType === 'numerical' ? `
                    <div>
                        <label class="admin-label" style="margin-bottom:4px;">Numerical Answer</label>
                        <input type="text" id="trEditNum" class="input-field" value="${_esc(q.numericalAnswer ?? '')}" style="margin:0;">
                    </div>
                ` : `
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                        ${['A', 'B', 'C', 'D'].map(l => `
                            <div style="display:flex; align-items:center; gap:6px; background:#0b101d; border:1px solid ${corr.includes(l) ? '#10b981' : '#263147'}; border-radius:9px; padding:4px 8px;">
                                <label style="display:flex; align-items:center; gap:4px; font-weight:900; color:${corr.includes(l) ? '#10b981' : '#94a3b8'}; cursor:pointer;">
                                    <input type="checkbox" class="trCorrCb" value="${l}" ${corr.includes(l) ? 'checked' : ''} style="accent-color:#10b981;"> ${l}
                                </label>
                                <input type="text" id="trEditOpt_${l}" class="input-field" value="${_esc(q.options?.[l] || '')}" style="margin:0; border:none; background:transparent; padding:5px 4px; font-size:12.5px;">
                            </div>
                        `).join('')}
                    </div>
                `}
                <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px;">
                    <select id="trEditDiff" class="input-field" style="margin:0; padding:7px 9px; font-size:12px;">
                        ${['Easy', 'Medium', 'Hard', 'Mixed'].map(d => `<option value="${d}" ${(q.level || 'Mixed') === d ? 'selected' : ''}>${d}</option>`).join('')}
                    </select>
                    <input type="text" id="trEditPyq" class="input-field" value="${_esc(q.pyqTag || '')}" placeholder="PYQ Tag" style="margin:0; padding:7px 9px; font-size:12px;">
                    <input type="text" id="trEditNcert" class="input-field" value="${_esc(q.ncertRef || '')}" placeholder="NCERT Ref" style="margin:0; padding:7px 9px; font-size:12px;">
                </div>
                <div>
                    <label class="admin-label" style="margin-bottom:4px;">Explanation</label>
                    <textarea id="trEditExp" class="input-field" style="min-height:66px; margin:0; font-size:13px;">${_esc(q.explanation || '')}</textarea>
                </div>
                <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:4px; padding-top:10px; border-top:1px solid rgba(255,255,255,0.08);">
                    <button type="button" id="trSaveFixBtn" class="aosp-btn aosp-btn-green" style="flex:1.5; min-width:190px; padding:10px 14px;" onclick="window.McqsAdminOSPro._trSaveFixAndResolve('${active.key}')">💾 Save Fix &amp; Resolve Ticket &rarr;</button>
                    <button type="button" class="aosp-btn" onclick="window.McqsAdminOSPro._trResolveOnly('${active.key}')">✅ Resolve (No Edit)</button>
                    <button type="button" class="aosp-btn aosp-btn-red" onclick="window.McqsAdminOSPro._trDeleteMcqAndResolve('${active.key}')">🗑️ Delete MCQ</button>
                </div>
            </div>
        `;
    }

    function renderTriageInbox(initialFilter = '') {
        _injectProCss();
        if (initialFilter) _tr.filter = initialFilter;
        const mount = document.getElementById('admin-triage-view');
        if (!mount) return;

        mount.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                <div id="trFilterChipsMount" class="aosp-chip-bar" style="margin:0;"></div>
                <button type="button" class="aosp-btn" onclick="window.McqsAdminOSPro._trRefresh()">🔄 Refresh Inbox</button>
            </div>
            <div class="aosp-split">
                <section class="aosp-pane">
                    <div id="trInboxListMount" class="aosp-tree-scroll"></div>
                </section>
                <section class="aosp-pane" id="trWorkbenchMount"></section>
            </div>
        `;
        _trLoadAll();
    }

    // =========================================================================
    // PUBLIC API & ACTION HANDLERS
    // =========================================================================
    window.McqsAdminOSPro = {
        __version: '2050.2.0',
        renderSyllabusArchitect,
        renderPowerTable,
        renderTriageInbox,

        // Syllabus Architect Actions
        _archSelect: (enc) => {
            _arch.selectedPath = decodeURIComponent(enc);
            _arch.expanded.add(_arch.selectedPath);
            _archRefreshDom();
        },
        _archToggle: (enc) => {
            const p = decodeURIComponent(enc);
            if (_arch.expanded.has(p)) _arch.expanded.delete(p);
            else _arch.expanded.add(p);
            _archRefreshDom();
        },
        _archSearch: (val) => { _arch.search = val; _archRefreshDom(); },
        _archExpandCollapseAll: (expand) => {
            if (expand) _arch.allPathsCache.forEach(p => _arch.expanded.add(p));
            else _arch.expanded.clear();
            _archRefreshDom();
        },
        _archNewRootExam: async () => {
            const name = prompt('Enter new Root Exam Category name (e.g. CUET-UG):');
            if (!name || !name.trim()) return;
            const clean = name.trim();
            const ic = typeof getAutomaticIconForName === 'function' ? getAutomaticIconForName(clean, 'both', '') : '📘';
            await db.collection('custom_topics').add({ parentPath: '', name: clean, type: 'both', icon: ic, timestamp: firebase.firestore.FieldValue.serverTimestamp() });
            await loadCustomTopics();
            _arch.selectedPath = clean;
            _archRefreshDom();
            showNotification(`✅ Created exam "${clean}"!`);
        },
        _archSaveIdentity: async (enc) => {
            const full = decodeURIComponent(enc);
            const info = _archGetNodeInfo(full);
            const name = String(document.getElementById('archNameInp')?.value || '').trim();
            const rawIcon = String(document.getElementById('archIconInp')?.value || '').trim();
            const type = String(document.getElementById('archTypeSel')?.value || 'both');
            if (!name) return showNotification('⚠️ Folder name cannot be empty.');
            const finalIcon = rawIcon.toUpperCase() === 'NONE'
                ? 'NONE'
                : (rawIcon || (typeof getAutomaticIconForName === 'function' ? getAutomaticIconForName(name, type, full) : '📘'));
            try {
                if (info.docId) await db.collection('custom_topics').doc(info.docId).update({ name, type, icon: finalIcon });
                topicOverrides.editedPaths = topicOverrides.editedPaths || {};
                topicOverrides.editedPaths[full] = { displayName: name, type, icon: finalIcon };
                await db.collection('settings').doc('topic_overrides').set(topicOverrides, { merge: true });
                await loadCustomTopics();
                _archRefreshDom();
                showNotification('✅ Folder identity saved!');
            } catch (e) { showNotification('❌ ' + e.message); }
        },
        _archSetPriority: async (enc, tier) => {
            const full = decodeURIComponent(enc);
            const note = String(document.getElementById('archPrioNoteInp')?.value || '').trim().slice(0, 32);
            const map = { ...((window.McqsSyllabusPriority && window.McqsSyllabusPriority.getMap()) || {}) };
            if (!tier) delete map[full];
            else map[full] = { tier, note };
            try {
                await db.collection('settings').doc('syllabus_priority_config').set({
                    priorities: map,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                });
                if (window.McqsSyllabusPriority) window.McqsSyllabusPriority.setMap(map);
                _archRefreshDom();
                showNotification(tier ? `✅ Set Priority ${tier} live!` : '🧹 Cleared Priority badge.');
            } catch (e) { showNotification('❌ ' + e.message); }
        },
        _archToggleSearch: async (enc) => {
            const full = decodeURIComponent(enc);
            if (typeof quickToggleSubtopicSearchOnCard === 'function') {
                await quickToggleSubtopicSearchOnCard(full);
                _archRefreshDom();
            }
        },
        _archToggleSidebarPin: async (enc, sec) => {
            const full = decodeURIComponent(enc);
            const list = window.sidebarConfig[sec] || [];
            const exists = list.some(x => x.path === full);
            if (exists) {
                window.sidebarConfig[sec] = list.filter(x => x.path !== full);
            } else {
                const parts = full.split(' > ').filter(Boolean);
                const leaf = parts[parts.length - 1].replace(/^\d+\.\s*/, '');
                const title = parts.length > 1 ? `${leaf} (${parts[0].replace(/^\d+\.\s*/, '')})` : leaf;
                list.push({ id: 'sb_' + Date.now(), title, path: full });
                window.sidebarConfig[sec] = list;
            }
            await db.collection('settings').doc('sidebar_config').set(window.sidebarConfig, { merge: true });
            _archRefreshDom();
            showNotification(exists ? '🗑️ Unpinned from Sidebar.' : '🔗 Pinned to Home Sidebar!');
        },
        _archAddDiffSet: async (enc) => {
            const full = decodeURIComponent(enc);
            const levels = ['Easy', 'Medium', 'Hard', 'Mixed'];
            const batch = db.batch();
            let added = 0;
            levels.forEach(lvl => {
                const combined = `${full} > ${lvl}`;
                if (!doesTopicPathExist(combined)) {
                    const ic = typeof getAutomaticIconForName === 'function' ? getAutomaticIconForName(lvl, 'mcq', full) : '📝';
                    batch.set(db.collection('custom_topics').doc(), { parentPath: full, name: lvl, type: 'mcq', icon: ic, timestamp: firebase.firestore.FieldValue.serverTimestamp() });
                    added++;
                }
            });
            if (!added) return showNotification('✅ All 4 difficulty folders already exist here.');
            await batch.commit();
            await loadCustomTopics();
            _arch.expanded.add(full);
            _archRefreshDom();
            showNotification(`⚡ Added ${added} difficulty folder(s)!`);
        },
        _archCreateQuickKids: async (enc) => {
            const full = decodeURIComponent(enc);
            const raw = String(document.getElementById('archQuickKidsTxt')?.value || '').trim();
            const addDiff = Boolean(document.getElementById('archQuickKidsDiffCb')?.checked);
            const names = raw.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
            if (!names.length) return showNotification('⚠️ Enter at least one folder name.');
            const batch = db.batch();
            let count = 0;
            names.forEach(n => {
                const f = `${full} > ${n}`;
                if (!doesTopicPathExist(f)) {
                    const ic = typeof getAutomaticIconForName === 'function' ? getAutomaticIconForName(n, addDiff ? 'both' : 'mcq', full) : '📁';
                    batch.set(db.collection('custom_topics').doc(), { parentPath: full, name: n, type: addDiff ? 'both' : 'mcq', icon: ic, timestamp: firebase.firestore.FieldValue.serverTimestamp() });
                    count++;
                }
                if (addDiff) {
                    ['Easy', 'Medium', 'Hard', 'Mixed'].forEach(d => {
                        const df = `${f} > ${d}`;
                        if (!doesTopicPathExist(df)) {
                            const dic = typeof getAutomaticIconForName === 'function' ? getAutomaticIconForName(d, 'mcq', f) : '📝';
                            batch.set(db.collection('custom_topics').doc(), { parentPath: f, name: d, type: 'mcq', icon: dic, timestamp: firebase.firestore.FieldValue.serverTimestamp() });
                            count++;
                        }
                    });
                }
            });
            if (count > 0) await batch.commit();
            await loadCustomTopics();
            _arch.expanded.add(full);
            _archRefreshDom();
            showNotification(`✅ Created ${count} folder(s)!`);
        },
        _archDeleteNode: async (enc) => {
            const full = decodeURIComponent(enc);
            const info = _archGetNodeInfo(full);
            const idTok = info.docId ? `doc:${info.docId}` : `builtin:${full}`;
            await deleteUnifiedTopic(idTok, full);
            _arch.selectedPath = '';
            _archRefreshDom();
        },

        // Power-Table Actions
        _ptRefetch: () => _ptFetch(false),
        _ptLoadMore: () => _ptFetch(true),
        _ptSetChip: (c) => { _pt.filterChip = c; _ptRenderRowsAndChips(); },
        _ptSetSearch: (q) => { _pt.search = q; _ptRenderRowsAndChips(); },
        _ptToggleSelect: (id, ck) => {
            if (ck) _pt.selectedIds.add(id);
            else _pt.selectedIds.delete(id);
            _ptRenderRowsAndChips();
        },
        _ptSelectAllShown: (all) => {
            if (all) _ptGetFilteredItems().forEach(x => _pt.selectedIds.add(x.id));
            else _pt.selectedIds.clear();
            _ptRenderRowsAndChips();
        },
        _ptSelectExtraDupes: () => {
            _pt.filterChip = 'dupes';
            _pt.selectedIds = new Set(_pt.extraDupeIds);
            _ptRenderRowsAndChips();
            showNotification(`🧹 Selected ${_pt.selectedIds.size} duplicate copies (kept 1 original of each)! Click 🗑️ Delete to clean.`);
        },
        _ptDeleteOne: async (id) => {
            if (!confirm('Permanently delete this item?')) return;
            await db.collection('content').doc(id).delete();
            if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
            _pt.items = _pt.items.filter(x => x.id !== id);
            _pt.selectedIds.delete(id);
            _ptComputeDuplicates();
            _ptRenderRowsAndChips();
            showNotification('🗑️ Item deleted!');
        },
        _ptBulkPublish: async () => {
            const ids = Array.from(_pt.selectedIds);
            if (!ids.length) return;
            for (let i = 0; i < ids.length; i += 400) {
                const b = db.batch();
                ids.slice(i, i + 400).forEach(id => b.update(db.collection('content').doc(id), { lifecycleStatus: 'published' }));
                await b.commit();
            }
            if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
            _pt.items.forEach(x => { if (_pt.selectedIds.has(x.id)) x.lifecycleStatus = 'published'; });
            _pt.selectedIds.clear();
            _ptRenderRowsAndChips();
            showNotification(`🚀 Published ${ids.length} item(s) live!`);
        },
        _ptBulkMove: async () => {
            const ids = Array.from(_pt.selectedIds);
            if (!ids.length) return;
            const current = _pt.items.find(x => x.id === ids[0])?.path || '';
            const dest = prompt(`Move ${ids.length} selected item(s) to exact folder path (use " > " separator):`, current);
            if (!dest || !dest.trim()) return;
            const cleanDest = dest.trim();
            for (let i = 0; i < ids.length; i += 400) {
                const b = db.batch();
                ids.slice(i, i + 400).forEach(id => b.update(db.collection('content').doc(id), { path: cleanDest }));
                await b.commit();
            }
            if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
            _pt.items.forEach(x => { if (_pt.selectedIds.has(x.id)) x.path = cleanDest; });
            _pt.selectedIds.clear();
            _ptRenderRowsAndChips();
            showNotification(`📦 Moved ${ids.length} item(s) to "${cleanDest}"!`);
        },
        _ptBulkDiff: async (level) => {
            const ids = Array.from(_pt.selectedIds);
            if (!ids.length) return;
            for (let i = 0; i < ids.length; i += 400) {
                const b = db.batch();
                ids.slice(i, i + 400).forEach(id => b.update(db.collection('content').doc(id), { level }));
                await b.commit();
            }
            if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
            _pt.items.forEach(x => { if (_pt.selectedIds.has(x.id)) x.level = level; });
            _pt.selectedIds.clear();
            _ptRenderRowsAndChips();
            showNotification(`🎯 Updated ${ids.length} item(s) to ${level}!`);
        },
        _ptBulkTag: async (field, label) => {
            const ids = Array.from(_pt.selectedIds);
            if (!ids.length) return;
            const val = prompt(`Enter ${label} for ${ids.length} selected item(s) (leave blank to clear):`, '');
            if (val === null) return;
            const clean = val.trim();
            for (let i = 0; i < ids.length; i += 400) {
                const b = db.batch();
                ids.slice(i, i + 400).forEach(id => b.update(db.collection('content').doc(id), { [field]: clean }));
                await b.commit();
            }
            if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
            _pt.items.forEach(x => { if (_pt.selectedIds.has(x.id)) x[field] = clean; });
            _pt.selectedIds.clear();
            _ptRenderRowsAndChips();
            showNotification(`🏷️ Updated ${ids.length} item(s)!`);
        },
        _ptBulkDelete: async () => {
            const ids = Array.from(_pt.selectedIds);
            if (!ids.length || !confirm(`Permanently DELETE ${ids.length} selected item(s)? This cannot be undone.`)) return;
            for (let i = 0; i < ids.length; i += 400) {
                const b = db.batch();
                ids.slice(i, i + 400).forEach(id => b.delete(db.collection('content').doc(id)));
                await b.commit();
            }
            if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
            const delSet = new Set(ids);
            _pt.items = _pt.items.filter(x => !delSet.has(x.id));
            _pt.selectedIds.clear();
            _ptComputeDuplicates();
            _ptRenderRowsAndChips();
            showNotification(`🗑️ Permanently deleted ${ids.length} item(s)!`);
        },

        // Triage Inbox Actions
        _trRefresh: () => _trLoadAll(),
        _trSetFilter: (f) => {
            _tr.filter = f;
            const list = _trGetFiltered();
            if (list.length > 0) _trSelectItem(list[0].key, true);
            else { _tr.selectedKey = ''; _tr.loadedMcq = null; _trRenderDom(); }
        },
        _trSelect: (key) => _trSelectItem(key, true),
        _trSaveFixAndResolve: async (key) => {
            const active = _tr.items.find(x => x.key === key);
            const q = _tr.loadedMcq;
            if (!active || !q) return;
            const btn = document.getElementById('trSaveFixBtn');
            if (btn) { btn.disabled = true; btn.innerText = '💾 Saving Fix...'; }
            try {
                const question = String(document.getElementById('trEditQ')?.value || '').trim();
                const explanation = String(document.getElementById('trEditExp')?.value || '').trim();
                const level = String(document.getElementById('trEditDiff')?.value || 'Mixed');
                const pyqTag = String(document.getElementById('trEditPyq')?.value || '').trim();
                const ncertRef = String(document.getElementById('trEditNcert')?.value || '').trim();
                const patch = { question, explanation, level, pyqTag, ncertRef };
                if (q.questionType === 'numerical') {
                    patch.numericalAnswer = String(document.getElementById('trEditNum')?.value || '').trim();
                } else {
                    patch.options = {
                        A: String(document.getElementById('trEditOpt_A')?.value || '').trim(),
                        B: String(document.getElementById('trEditOpt_B')?.value || '').trim(),
                        C: String(document.getElementById('trEditOpt_C')?.value || '').trim(),
                        D: String(document.getElementById('trEditOpt_D')?.value || '').trim()
                    };
                    patch.correctAnswers = Array.from(document.querySelectorAll('.trCorrCb:checked')).map(c => c.value);
                    if (!patch.correctAnswers.length) throw new Error('Select at least one Correct Answer.');
                }
                await Promise.all([
                    db.collection('content').doc(q.id).update(patch),
                    db.collection(active.col).doc(active.id).update({ status: 'resolved', seenByStudent: false })
                ]);
                if (window.McqsAdminMasterSync && typeof window.McqsAdminMasterSync.propagateEditToLinkedCopies === 'function') {
                    await window.McqsAdminMasterSync.propagateEditToLinkedCopies(q.id, patch, q);
                }
                if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
                active.status = 'resolved';
                showNotification('✅ MCQ fixed & student ticket resolved!');
                if (window.McqsAdminOS) window.McqsAdminOS.onAdminPanelRendered(adminCurrentTab);
                const nextPending = _trGetFiltered().find(x => x.key !== key);
                if (nextPending) await _trSelectItem(nextPending.key, true);
                else { _tr.selectedKey = ''; _tr.loadedMcq = null; _trRenderDom(); }
            } catch (e) {
                showNotification('❌ ' + e.message);
                if (btn) { btn.disabled = false; btn.innerText = '💾 Save Fix & Resolve Ticket →'; }
            }
        },
        _trResolveOnly: async (key) => {
            const active = _tr.items.find(x => x.key === key);
            if (!active) return;
            await db.collection(active.col).doc(active.id).update({ status: 'resolved', seenByStudent: false });
            active.status = 'resolved';
            showNotification('✅ Ticket marked resolved!');
            const nextPending = _trGetFiltered().find(x => x.key !== key);
            if (nextPending) await _trSelectItem(nextPending.key, true);
            else { _tr.selectedKey = ''; _tr.loadedMcq = null; _trRenderDom(); }
        },
        _trDeleteMcqAndResolve: async (key) => {
            const active = _tr.items.find(x => x.key === key);
            const q = _tr.loadedMcq;
            if (!active || !q || !confirm('Permanently delete this faulty MCQ and resolve the student report?')) return;
            await Promise.all([
                db.collection('content').doc(q.id).delete(),
                db.collection(active.col).doc(active.id).update({ status: 'resolved', seenByStudent: false })
            ]);
            if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
            active.status = 'resolved';
            showNotification('🗑️ Faulty MCQ deleted & ticket resolved!');
            const nextPending = _trGetFiltered().find(x => x.key !== key);
            if (nextPending) await _trSelectItem(nextPending.key, true);
            else { _tr.selectedKey = ''; _tr.loadedMcq = null; _trRenderDom(); }
        }
    };
})();