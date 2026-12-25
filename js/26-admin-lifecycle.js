// ==========================================
// 26. MCQsPrep DRAFT -> VERIFY -> PUBLISH LIFECYCLE, RAPID FLASH-VERIFY QC & FACULTY CONTRIBUTOR MODE
//     Institute-Grade Milestone A4 (Lazy-loaded strictly inside Admin — 0 KB for Students)
// ==========================================
(function initMcqsAdminLifecycleV1() {
    if (window.McqsAdminLifecycle && window.McqsAdminLifecycle.__version === 'A4.1.0') return;

    const UPLOAD_MODE_KEY = 'mcqsprep_admin_upload_lifecycle_v1';
    const MATH_DELIMS = [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\(', right: '\\)', display: false },
        { left: '\\[', right: '\\]', display: true }
    ];

    const _st = {
        subTab: 'queue',            // 'queue' | 'assets' | 'team'
        uploadMode: localStorage.getItem(UPLOAD_MODE_KEY) === 'draft' ? 'draft' : 'published',
        queueFilter: 'all_pending', // 'all_pending' | 'draft' | 'verified'
        examFilter: 'ALL',
        authorFilter: 'ALL',
        autoAiOnNext: false,
        items: [],
        idx: 0,
        inlineEditing: false,
        aiVerdicts: {},             // { [docId]: auditObj }
        sessionStats: { published: 0, verified: 0, rejected: 0 },
        loading: false,
        // Pending Flashcard & Formula Drafts
        fcDrafts: [],
        fmDrafts: [],
        // Contributor Team State
        contributors: [],           // [{ uid, name, email, subject, addedAtMs }]
        registeredUsersCache: []
    };

    function _esc(s) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(s);
        return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _san(s) {
        if (typeof window.sanitizeHtml === 'function') return window.sanitizeHtml(s);
        return String(s ?? '');
    }

    function _stripHtml(s) {
        return String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/\s+/g, ' ').trim();
    }

    function _renderMath(el) {
        if (!el || typeof renderMathInElement !== 'function') return;
        try { renderMathInElement(el, { delimiters: MATH_DELIMS, throwOnError: false }); } catch (e) {}
    }

    function isContributorMode() {
        return window.__mcqsAdminRole === 'contributor';
    }

    function getUploadStatus() {
        if (isContributorMode()) return 'draft';
        return _st.uploadMode === 'draft' ? 'draft' : 'published';
    }

    function getAuthorMeta() {
        const u = (typeof auth !== 'undefined' && auth.currentUser) || window.currentUser || null;
        return {
            createdBy: u ? u.uid : 'admin',
            createdByName: u ? (u.displayName || u.email || 'Faculty') : 'Admin',
            createdByRole: isContributorMode() ? 'contributor' : 'admin'
        };
    }

    function _injectCss() {
        if (document.getElementById('mcqs-admin-lifecycle-css')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-admin-lifecycle-css';
        st.textContent = `
            .lc-card {
                background: linear-gradient(155deg, rgba(20, 26, 42, 0.96), rgba(11, 15, 25, 0.99));
                border: 1px solid rgba(148, 163, 184, 0.17);
                border-radius: 15px;
                padding: 16px 18px;
                margin-bottom: 14px;
                box-shadow: 0 10px 28px rgba(0, 0, 0, 0.42);
                box-sizing: border-box;
            }
            .lc-subtabs {
                display: flex; flex-wrap: wrap; gap: 6px;
                background: #090d18; border: 1px solid rgba(148,163,184,0.18);
                border-radius: 12px; padding: 6px; margin-bottom: 14px;
            }
            .lc-subtab {
                flex: 1; min-width: 155px; padding: 8px 12px; border-radius: 9px;
                border: 1px solid transparent; background: transparent; color: #94a3b8;
                font-size: 12.5px; font-weight: 800; cursor: pointer; font-family: inherit;
                display: inline-flex; align-items: center; justify-content: center; gap: 6px;
            }
            .lc-subtab.active {
                background: linear-gradient(135deg, rgba(253,184,19,0.2), rgba(16,185,129,0.12));
                border-color: rgba(253,184,19,0.55); color: #fdb813;
            }
            .lc-split {
                display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(320px, 0.85fr);
                gap: 15px; align-items: start;
            }
            .lc-dock {
                display: flex; align-items: center; justify-content: space-between;
                flex-wrap: wrap; gap: 8px; background: #090d18;
                border: 1.5px solid rgba(253, 184, 19, 0.42); border-radius: 13px;
                padding: 10px 13px; margin-top: 14px;
            }
            .lc-kbd {
                background: rgba(0, 0, 0, 0.35); border: 1px solid rgba(255,255,255,0.22);
                padding: 1px 6px; border-radius: 5px; font-size: 10px; font-weight: 900;
                font-family: ui-monospace, monospace; margin-left: 4px;
            }
            .lc-upload-pill {
                display: inline-flex; align-items: center; gap: 4px;
                background: #090d18; border: 1px solid #2b3954; border-radius: 10px; padding: 3px;
            }
            .lc-up-opt {
                padding: 5px 10px; border-radius: 7px; border: none; background: transparent;
                color: #94a3b8; font-size: 11.5px; font-weight: 800; cursor: pointer; font-family: inherit;
            }
            .lc-up-opt.active-draft { background: rgba(245,158,11,0.22); color: #fbbf24; }
            .lc-up-opt.active-pub   { background: rgba(16,185,129,0.22); color: #34d399; }
            @media (max-width: 980px) { .lc-split { grid-template-columns: 1fr; } }
        `;
        document.head.appendChild(st);
    }

    // =========================================================================
    // 1. ⚡ RAPID FLASH-VERIFY QC WORKBENCH (SPACE / E / V / A / X HOTKEYS)
    // =========================================================================
    function _getFilteredQueue() {
        return _st.items.filter(it => {
            if (_st.queueFilter === 'draft' && it.lifecycleStatus !== 'draft') return false;
            if (_st.queueFilter === 'verified' && it.lifecycleStatus !== 'verified') return false;
            if (_st.examFilter !== 'ALL' && String(it.path || '').split(' > ')[0] !== _st.examFilter) return false;
            if (_st.authorFilter !== 'ALL' && (it.createdByName || 'Admin') !== _st.authorFilter) return false;
            return true;
        });
    }

    async function _loadFlashVerifyQueue() {
        _st.loading = true;
        const body = document.getElementById('lcMainStageMount');
        if (body) body.innerHTML = `<div class="lc-card" style="text-align:center; padding:42px; color:#fdb813; font-weight:800;">⚡ Loading Draft &amp; Verification Queue...</div>`;

        try {
            const [mcqSnap, fcSnap, fmSnap] = await Promise.all([
                db.collection('content').where('lifecycleStatus', 'in', ['draft', 'verified']).limit(250).get(),
                db.collection('flashcards').where('lifecycleStatus', 'in', ['draft', 'verified']).limit(100).get().catch(() => ({ forEach: () => {} })),
                db.collection('formula_drafts').where('status', '==', 'draft').limit(50).get().catch(() => ({ forEach: () => {} }))
            ]);

            const list = [];
            mcqSnap.forEach(doc => {
                const d = doc.data();
                if (!d.type || d.type === 'mcq') {
                    list.push({ id: doc.id, tsMs: d.timestamp?.toMillis?.() || 0, ...d });
                }
            });
            list.sort((a, b) => a.tsMs - b.tsMs); // Oldest draft first (FIFO)
            _st.items = list;

            const fcs = [];
            fcSnap.forEach(doc => fcs.push({ id: doc.id, ...doc.data() }));
            _st.fcDrafts = fcs;

            const fms = [];
            fmSnap.forEach(doc => fms.push({ id: doc.id, ...doc.data() }));
            _st.fmDrafts = fms;

            _st.idx = 0;
            _st.inlineEditing = false;
        } catch (err) {
            if (typeof showNotification === 'function') showNotification('❌ Queue Load Error: ' + err.message);
        }
        _st.loading = false;
        _renderWorkspaceDom();
    }

    function _renderQueueStageHtml() {
        const filtered = _getFilteredQueue();
        if (_st.idx >= filtered.length) _st.idx = Math.max(0, filtered.length - 1);

        const draftCnt = _st.items.filter(x => x.lifecycleStatus === 'draft').length;
        const verCnt = _st.items.filter(x => x.lifecycleStatus === 'verified').length;
        const exams = Array.from(new Set(_st.items.map(x => String(x.path || '').split(' > ')[0]).filter(Boolean))).sort();
        const authors = Array.from(new Set(_st.items.map(x => x.createdByName || 'Admin'))).sort();

        const topControls = `
            <div class="lc-card" style="padding:12px 15px;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                    <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
                        <button type="button" class="aosp-chip ${_st.queueFilter === 'all_pending' ? 'active' : ''}" onclick="window.McqsAdminLifecycle._setQFilter('all_pending')">All Pending (${_st.items.length})</button>
                        <button type="button" class="aosp-chip ${_st.queueFilter === 'draft' ? 'active' : ''}" onclick="window.McqsAdminLifecycle._setQFilter('draft')">📝 Drafts (${draftCnt})</button>
                        <button type="button" class="aosp-chip ${_st.queueFilter === 'verified' ? 'active' : ''}" onclick="window.McqsAdminLifecycle._setQFilter('verified')">☑️ Verified (${verCnt})</button>
                        <select onchange="window.McqsAdminLifecycle._setExamFilter(this.value)" style="padding:5px 9px; border-radius:8px; border:1px solid #334155; background:#0b101d; color:#fff; font-size:11.5px; margin:0;">
                            <option value="ALL">All Exams</option>
                            ${exams.map(e => `<option value="${_esc(e)}" ${_st.examFilter === e ? 'selected' : ''}>${_esc(e.replace(/^\d+\.\s*/, ''))}</option>`).join('')}
                        </select>
                        ${authors.length > 1 ? `
                        <select onchange="window.McqsAdminLifecycle._setAuthorFilter(this.value)" style="padding:5px 9px; border-radius:8px; border:1px solid #334155; background:#0b101d; color:#fff; font-size:11.5px; margin:0;">
                            <option value="ALL">All Authors</option>
                            ${authors.map(a => `<option value="${_esc(a)}" ${_st.authorFilter === a ? 'selected' : ''}>${_esc(a)}</option>`).join('')}
                        </select>` : ''}
                    </div>
                    <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                        <span style="font-size:11.5px; color:#94a3b8;">Session: <b style="color:#34d399;">🚀${_st.sessionStats.published}</b> · <b style="color:#38bdf8;">☑️${_st.sessionStats.verified}</b> · <b style="color:#f87171;">🗑️${_st.sessionStats.rejected}</b></span>
                        ${verCnt > 0 ? `<button type="button" class="aosp-btn aosp-btn-green" onclick="window.McqsAdminLifecycle.bulkPublishAllVerified()">🚀 Publish All ${verCnt} Verified</button>` : ''}
                        <button type="button" class="aosp-btn" onclick="window.McqsAdminLifecycle.refreshQueue()">🔄</button>
                    </div>
                </div>
            </div>
        `;

        if (!filtered.length) {
            return topControls + `
                <div class="lc-card" style="text-align:center; padding:52px 20px;">
                    <div style="font-size:48px; margin-bottom:8px;">🎉</div>
                    <h3 style="margin:0 0 6px 0; color:#34d399; font-size:20px;">QC Queue 100% Clear!</h3>
                    <p style="color:#94a3b8; font-size:13px; max-width:460px; margin:0 auto 16px auto;">Zero unverified draft MCQs waiting. Switch Rapid Upload to <b>📝 Save as Draft</b> (or invite Faculty Contributors) to stage batches safely here before publishing.</p>
                    <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
                        <button type="button" class="aosp-btn aosp-btn-gold" onclick="switchAdminTab('upload')">➕ Go to Rapid Upload</button>
                        <button type="button" class="aosp-btn" onclick="window.McqsAdminOS.runQuickCacheSync()">⚡ Sync Live Packs</button>
                    </div>
                </div>
            `;
        }

        const q = filtered[_st.idx];
        const isNum = q.questionType === 'numerical';
        const corr = Array.isArray(q.correctAnswers) ? q.correctAnswers : [];
        const statusBadge = q.lifecycleStatus === 'verified'
            ? `<span style="background:rgba(56,189,248,0.18); color:#38bdf8; border:1px solid rgba(56,189,248,0.45); padding:2px 9px; border-radius:999px; font-size:10.5px; font-weight:900;">☑️ VERIFIED (HOLD)</span>`
            : `<span style="background:rgba(245,158,11,0.18); color:#fbbf24; border:1px solid rgba(245,158,11,0.45); padding:2px 9px; border-radius:999px; font-size:10.5px; font-weight:900;">📝 DRAFT</span>`;

        // Deterministic 0ms check (reuses Studio 2050 if loaded, else quick check)
        const quickAudit = _runBasicDetCheck(q);
        const aiVerdict = _st.aiVerdicts[q.id] || null;

        let leftBodyHtml = '';
        if (_st.inlineEditing) {
            const brToNl = (s) => String(s || '').replace(/<br\s*\/?>/gi, '\n');
            leftBodyHtml = `
                <div style="display:flex; flex-direction:column; gap:9px;">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <b style="color:#fdb813; font-size:13px;">✏️ Quick Inline Fix</b>
                        <button type="button" class="aosp-btn" style="padding:4px 9px; font-size:11px;" onclick="window.McqsAdminLifecycle._toggleInlineEdit(false)">Cancel</button>
                    </div>
                    <textarea id="lcEdQ" class="input-field" style="min-height:84px; margin:0; font-size:13.5px;">${_esc(brToNl(q.question || ''))}</textarea>
                    ${isNum ? `
                        <input type="text" id="lcEdNum" class="input-field" value="${_esc(q.numericalAnswer ?? '')}" placeholder="Numerical Answer" style="margin:0;">
                    ` : `
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:7px;">
                            ${['A', 'B', 'C', 'D'].map(k => `
                                <div style="display:flex; align-items:center; gap:6px; background:#090e1a; border:1px solid ${corr.includes(k) ? '#10b981' : '#263147'}; border-radius:8px; padding:4px 8px;">
                                    <label style="display:flex; align-items:center; gap:4px; font-weight:900; color:${corr.includes(k) ? '#10b981' : '#94a3b8'}; cursor:pointer;">
                                        <input type="checkbox" class="lcEdCorrCb" value="${k}" ${corr.includes(k) ? 'checked' : ''} style="accent-color:#10b981;"> ${k}
                                    </label>
                                    <input type="text" id="lcEdOpt_${k}" class="input-field" value="${_esc(q.options?.[k] || '')}" style="margin:0; border:none; background:transparent; padding:5px 4px; font-size:12.5px;">
                                </div>
                            `).join('')}
                        </div>
                    `}
                    <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:7px;">
                        <select id="lcEdDiff" class="input-field" style="margin:0; padding:6px 8px; font-size:12px;">
                            ${['Easy', 'Medium', 'Hard', 'Mixed'].map(d => `<option value="${d}" ${(q.level || 'Mixed') === d ? 'selected' : ''}>${d}</option>`).join('')}
                        </select>
                        <input type="text" id="lcEdPyq" class="input-field" value="${_esc(q.pyqTag || '')}" placeholder="PYQ Tag" style="margin:0; padding:6px 8px; font-size:12px;">
                        <input type="text" id="lcEdNcert" class="input-field" value="${_esc(q.ncertRef || '')}" placeholder="NCERT Ref" style="margin:0; padding:6px 8px; font-size:12px;">
                    </div>
                    <textarea id="lcEdExp" class="input-field" style="min-height:70px; margin:0; font-size:13px;" placeholder="Explanation...">${_esc(brToNl(q.explanation || ''))}</textarea>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <button type="button" class="aosp-btn aosp-btn-green" style="flex:1;" onclick="window.McqsAdminLifecycle.saveInlineFix(true)">💾 Save &amp; Publish Live →</button>
                        <button type="button" class="aosp-btn aosp-btn-gold" onclick="window.McqsAdminLifecycle.saveInlineFix(false)">💾 Save Draft Only</button>
                    </div>
                </div>
            `;
        } else {
            const optsHtml = isNum
                ? `<div style="background:rgba(16,185,129,0.12); border:1.5px solid #10b981; border-radius:9px; padding:10px 12px; font-size:14px; font-weight:900; color:#34d399; margin:10px 0;">🔢 Correct Numerical Answer: ${_esc(q.numericalAnswer ?? '—')}${Number(q.numericalTolerance) > 0 ? ` (±${q.numericalTolerance})` : ''}</div>`
                : ['A', 'B', 'C', 'D'].map(k => {
                    const txt = q.options?.[k];
                    if (!txt) return '';
                    const ok = corr.includes(k);
                    return `<div class="st25-preview-opt ${ok ? 'is-correct' : ''}" style="margin-bottom:7px;">
                        <span class="st25-opt-dot">${k}</span>
                        <span style="flex:1; word-break:break-word;">${_san(txt)}</span>
                        ${ok ? '<span style="color:#10b981; font-weight:900; font-size:11.5px;">✓ KEY</span>' : ''}
                    </div>`;
                }).join('');

            leftBodyHtml = `
                <div class="st25-student-card" id="lcStudentCardPreview">
                    <div style="font-size:15px; line-height:1.65; color:#fff; margin-bottom:10px;">${_san(q.question || '')}</div>
                    ${q.imageUrl ? `<img src="${_esc(q.imageUrl)}" style="max-height:160px; border-radius:8px; margin-bottom:10px; display:block;">` : ''}
                    <div>${optsHtml}</div>
                    <div style="margin-top:11px; padding:10px 12px; background:#090e1a; border:1px solid rgba(253,184,19,0.3); border-left:3px solid #fdb813; border-radius:9px; font-size:13px; line-height:1.6; color:#cbd5e1;">
                        <strong style="color:#fdb813; display:block; margin-bottom:4px;">📖 Explanation:</strong>
                        ${q.explanation ? _san(q.explanation) : '<i style="color:#f87171;">No explanation provided! Press E to add or A for AI Fact-Check.</i>'}
                    </div>
                </div>
            `;
        }

        const aiBoxHtml = aiVerdict ? `
            <div style="margin-top:10px; background:${aiVerdict.isAccurate ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.15)'}; border:1.5px solid ${aiVerdict.isAccurate ? '#10b981' : '#ef4444'}; border-radius:11px; padding:11px 12px; font-size:12px; line-height:1.5;">
                <b style="color:${aiVerdict.isAccurate ? '#34d399' : '#fca5a5'};">${aiVerdict.isAccurate ? '✅ AI VERIFIED: 100% SCIENTIFICALLY ACCURATE' : (aiVerdict.keyMismatch ? `🚨 KEY MISMATCH! Verified: (${_esc(aiVerdict.verifiedAnswerStr)})` : '⚠️ MISCONCEPTION / CLARITY FIX NEEDED')}</b>
                <div style="color:#f1f5f9; margin-top:4px;">${_esc(aiVerdict.misconceptions)}</div>
                ${aiVerdict.ncertRef ? `<div style="color:#38bdf8; margin-top:4px;">📖 ${_esc(aiVerdict.ncertRef)}</div>` : ''}
                ${(!aiVerdict.isAccurate || !q.explanation) ? `<button type="button" class="aosp-btn aosp-btn-gold" style="width:100%; margin-top:8px;" onclick="window.McqsAdminLifecycle.applyAiFixAndSave()">✨ Apply Verified AI Fix</button>` : ''}
            </div>
        ` : '';

        return topControls + `
            <div class="lc-split">
                <section class="lc-card" style="margin-bottom:0;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; padding-bottom:10px; margin-bottom:12px; border-bottom:1px solid rgba(255,255,255,0.08);">
                        <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                            <span style="background:#fdb813; color:#000; padding:2px 9px; border-radius:7px; font-size:12px; font-weight:900;">#${_st.idx + 1} / ${filtered.length}</span>
                            ${statusBadge}
                            <span style="font-size:11.5px; color:#94a3b8;">By <b style="color:#fff;">${_esc(q.createdByName || 'Admin')}</b></span>
                        </div>
                        <span style="font-size:11px; color:#38bdf8; font-weight:800;">${_esc(q.path || 'Uncategorized')}</span>
                    </div>
                    ${leftBodyHtml}
                </section>

                <section class="lc-card" style="margin-bottom:0;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                        <span style="font-size:11px; font-weight:900; color:#fdb813; text-transform:uppercase;">🛡️ Instant QC Firewall</span>
                        <span style="font-size:11px; font-weight:900; color:${quickAudit.ok ? '#34d399' : '#f87171'};">${quickAudit.ok ? 'PASS ✓' : 'CHECK ISSUES'}</span>
                    </div>
                    ${quickAudit.items.map(m => `<div class="st25-check-row ${m.lvl}"><span>${m.icon}</span><span>${_esc(m.text)}</span></div>`).join('')}

                    <div style="margin-top:10px; padding-top:10px; border-top:1px solid rgba(255,255,255,0.08);">
                        <button type="button" id="lcAiAuditBtn" class="st25-btn st25-btn-ai" style="width:100%; padding:10px;" onclick="window.McqsAdminLifecycle.runAiAuditCurrent()">🧠 AI Fact &amp; Misconception Check <span class="lc-kbd">A</span></button>
                        <label style="display:flex; align-items:center; gap:7px; font-size:11.5px; color:#94a3b8; margin-top:8px; cursor:pointer;">
                            <input type="checkbox" ${_st.autoAiOnNext ? 'checked' : ''} onchange="window.McqsAdminLifecycle._setAutoAi(this.checked)" style="accent-color:#7c3aed;">
                            <span>Auto-run AI Audit on each draft card</span>
                        </label>
                        ${aiBoxHtml}
                    </div>
                </section>
            </div>

            <div class="lc-dock">
                <div style="display:flex; gap:7px; flex-wrap:wrap;">
                    <button type="button" class="aosp-btn" ${_st.idx <= 0 ? 'disabled' : ''} onclick="window.McqsAdminLifecycle.step(-1)">❮ Prev <span class="lc-kbd">←</span></button>
                    <button type="button" class="aosp-btn" ${_st.idx >= filtered.length - 1 ? 'disabled' : ''} onclick="window.McqsAdminLifecycle.step(1)">Skip ❯ <span class="lc-kbd">→</span></button>
                    <button type="button" class="aosp-btn aosp-btn-red" onclick="window.McqsAdminLifecycle.rejectCurrent()">🗑️ Reject <span class="lc-kbd">X</span></button>
                </div>
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                    <button type="button" class="aosp-btn" style="color:#38bdf8; border-color:rgba(56,189,248,0.45);" onclick="window.McqsAdminLifecycle._toggleInlineEdit()">✏️ Quick Fix <span class="lc-kbd">E</span></button>
                    <button type="button" class="aosp-btn aosp-btn-gold" onclick="window.McqsAdminLifecycle.markVerifiedCurrent()">☑️ Verify (Hold) <span class="lc-kbd">V</span></button>
                    <button type="button" class="aosp-btn aosp-btn-green" style="padding:9px 18px; font-size:13px;" onclick="window.McqsAdminLifecycle.approveAndPublishCurrent()">🚀 Approve &amp; Publish → Next <span class="lc-kbd">Space</span></button>
                </div>
            </div>
        `;
    }

    function _runBasicDetCheck(q) {
        const items = [];
        const isNum = q.questionType === 'numerical';
        const qTxt = _stripHtml(q.question || '');
        const expTxt = _stripHtml(q.explanation || '');
        const corr = Array.isArray(q.correctAnswers) ? q.correctAnswers : [];

        if (!qTxt) items.push({ lvl: 'crit', icon: '🚨', text: 'Question text is empty.' });
        if (isNum) {
            if (String(q.numericalAnswer ?? '').trim() === '' || isNaN(Number(q.numericalAnswer))) items.push({ lvl: 'crit', icon: '🚨', text: 'Missing valid numerical answer.' });
        } else {
            if (!q.options?.A || !q.options?.B) items.push({ lvl: 'crit', icon: '🚨', text: 'Missing Option A or B.' });
            if (!corr.length) items.push({ lvl: 'crit', icon: '🚨', text: 'No Correct Answer selected.' });
            if (expTxt && corr.length) {
                const m = expTxt.match(/(?:correct\s+(?:option|answer)\s+is|answer\s*[:\-]\s*)\(?([A-D])\)?(?:\s|$|\.|,)/i);
                if (m && !corr.includes(m[1].toUpperCase())) {
                    items.push({ lvl: 'crit', icon: '🚨', text: `Explanation mentions Option (${m[1].toUpperCase()}) vs Key (${corr.join(', ')})!` });
                }
            }
        }
        if (!expTxt) items.push({ lvl: 'warn', icon: '⚠️', text: 'Explanation is blank.' });
        if (!items.length) items.push({ lvl: 'ok', icon: '✅', text: 'Clean structure, valid key & explanation present.' });
        return { ok: !items.some(x => x.lvl === 'crit'), items };
    }

    // =========================================================================
    // 2. 📐 & 🃏 PENDING FORMULA & FLASHCARD DRAFTS REVIEW
    // =========================================================================
    function _renderAssetDraftsHtml() {
        const fmHtml = _st.fmDrafts.length ? _st.fmDrafts.map(d => `
            <div style="background:#0b101d; border:1px solid #263147; border-left:4px solid #38bdf8; border-radius:11px; padding:12px 14px; margin-bottom:9px;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
                    <div>
                        <b style="color:#fff; font-size:14px;">📐 ${_esc(d.path)}</b>
                        <span style="font-size:11.5px; color:#94a3b8; margin-left:6px;">(${(d.cards || []).length} cards • by ${_esc(d.createdByName || 'Faculty')})</span>
                    </div>
                    <div style="display:flex; gap:6px;">
                        <button type="button" class="aosp-btn aosp-btn-green" onclick="window.McqsAdminLifecycle.approveFormulaDraft('${d.id}')">✅ Approve &amp; Publish Live</button>
                        <button type="button" class="aosp-btn aosp-btn-red" onclick="window.McqsAdminLifecycle.deleteFormulaDraft('${d.id}')">🗑️</button>
                    </div>
                </div>
                <div style="font-size:12px; color:#cbd5e1;">${(d.cards || []).slice(0, 4).map(c => `• <b>${_esc(c.title)}</b>: ${_esc(_stripHtml(c.body).slice(0, 90))}`).join('<br>')}</div>
            </div>
        `).join('') : `<div style="color:#64748b; font-size:12.5px; padding:14px; text-align:center; border:1px dashed #263147; border-radius:10px;">No pending Formula Sheet drafts.</div>`;

        const fcHtml = _st.fcDrafts.length ? _st.fcDrafts.map(fc => `
            <div style="background:#0b101d; border:1px solid #263147; border-left:4px solid #a855f7; border-radius:11px; padding:11px 13px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                <div style="min-width:220px; flex:1; font-size:12.5px;">
                    <div style="font-size:10.5px; color:#94a3b8; margin-bottom:2px;">${_esc(fc.path)} • by ${_esc(fc.createdByName || 'Faculty')}</div>
                    <div style="color:#fff; font-weight:800;">Front: ${_san(fc.front || '')}</div>
                    <div style="color:#34d399; margin-top:2px;">Back: ${_san(fc.back || '')}</div>
                </div>
                <div style="display:flex; gap:6px;">
                    <button type="button" class="aosp-btn aosp-btn-green" onclick="window.McqsAdminLifecycle.approveFlashcardDraft('${fc.id}')">✅ Publish</button>
                    <button type="button" class="aosp-btn aosp-btn-red" onclick="window.McqsAdminLifecycle.deleteFlashcardDraft('${fc.id}')">🗑️</button>
                </div>
            </div>
        `).join('') : `<div style="color:#64748b; font-size:12.5px; padding:14px; text-align:center; border:1px dashed #263147; border-radius:10px;">No pending Flashcard drafts.</div>`;

        return `
            <div class="lc-card">
                <h3 style="margin:0 0 10px 0; font-size:16px; color:#38bdf8;">📐 Pending Formula Sheet Drafts (${_st.fmDrafts.length})</h3>
                ${fmHtml}
            </div>
            <div class="lc-card">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                    <h3 style="margin:0; font-size:16px; color:#c084fc;">🃏 Pending 3D Flashcard Drafts (${_st.fcDrafts.length})</h3>
                    ${_st.fcDrafts.length > 0 ? `<button type="button" class="aosp-btn aosp-btn-green" onclick="window.McqsAdminLifecycle.approveAllFlashcardDrafts()">🚀 Approve All ${_st.fcDrafts.length} Cards</button>` : ''}
                </div>
                ${fcHtml}
            </div>
        `;
    }

    // =========================================================================
    // 3. 👥 FACULTY CONTRIBUTOR TEAM MANAGER (SUPER ADMIN ONLY)
    // =========================================================================
    async function _loadTeamData() {
        try {
            const [roleSnap, uSnap] = await Promise.all([
                db.collection('settings').doc('contributor_roles').get(),
                _st.registeredUsersCache.length ? Promise.resolve(null) : db.collection('users').orderBy('lastLogin', 'desc').limit(150).get().catch(() => null)
            ]);
            const data = (roleSnap.exists && roleSnap.data()) ? roleSnap.data() : {};
            const members = (data.members && typeof data.members === 'object') ? data.members : {};
            const uids = Array.isArray(data.uids) ? data.uids : Object.keys(members);
            _st.contributors = uids.map(uid => ({ uid, ...(members[uid] || { name: 'Faculty Teacher', email: '', subject: 'General' }) }));

            if (uSnap && typeof uSnap.forEach === 'function') {
                const users = [];
                uSnap.forEach(doc => {
                    const d = doc.data() || {};
                    users.push({ uid: doc.id, name: d.displayName || 'User', email: d.email || '' });
                });
                _st.registeredUsersCache = users;
            }
        } catch (e) {}
    }

    function _renderTeamHtml() {
        const origin = (window.McqsRouter && window.McqsRouter.SITE_ORIGIN) || window.location.origin;
        const userOpts = _st.registeredUsersCache.map(u =>
            `<option value="${_esc(u.uid)}" data-name="${_esc(u.name)}" data-email="${_esc(u.email)}">${_esc(u.name)} (${_esc(u.email || u.uid.slice(0, 8))})</option>`
        ).join('');

        const membersHtml = _st.contributors.length ? _st.contributors.map(c => `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; background:#0b101d; border:1px solid #263147; border-left:4px solid #38bdf8; border-radius:11px; padding:11px 14px; margin-bottom:8px;">
                <div>
                    <div style="font-size:14px; font-weight:900; color:#fff;">🎓 ${_esc(c.name)} <span style="font-size:11px; background:rgba(56,189,248,0.16); color:#38bdf8; padding:2px 8px; border-radius:999px; margin-left:6px;">${_esc(c.subject || 'All Subjects')}</span></div>
                    <div style="font-size:11.5px; color:#94a3b8; margin-top:2px;">${_esc(c.email || '')} • UID: <code>${_esc(c.uid)}</code></div>
                </div>
                <button type="button" class="aosp-btn aosp-btn-red" onclick="window.McqsAdminLifecycle.removeContributor('${_esc(c.uid)}')">🚫 Revoke Access</button>
            </div>
        `).join('') : `<div style="text-align:center; padding:24px; color:#64748b; border:1px dashed #263147; border-radius:10px;">No Faculty Contributors added yet. Add trusted subject teachers below — they can ONLY submit Drafts and can never delete or publish live!</div>`;

        return `
            <div class="lc-card" style="border-color:rgba(56,189,248,0.4);">
                <h3 style="margin:0 0 6px 0; font-size:17px; color:#38bdf8;">👥 Add Faculty Contributor (Safe Draft-Only Role)</h3>
                <p style="margin:0 0 14px 0; font-size:12px; color:#94a3b8;">Have your Physics/Chem/Bio teacher sign into MCQsPrep with Google once, then pick them below (or paste their Firebase UID). Share <code>${_esc(origin)}/admin</code> with them!</p>

                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:10px; margin-bottom:10px;">
                    <div>
                        <label class="admin-label" style="margin-bottom:4px;">Pick Registered User (Optional)</label>
                        <select id="lcPickUserSel" class="input-field" style="margin:0; padding:8px 10px; font-size:12.5px;" onchange="window.McqsAdminLifecycle._onPickRegisteredUser(this)">
                            <option value="">-- Select from signed-in users --</option>
                            ${userOpts}
                        </select>
                    </div>
                    <div>
                        <label class="admin-label" style="margin-bottom:4px;">Teacher Firebase UID *</label>
                        <input type="text" id="lcContribUid" class="input-field" placeholder="Paste Firebase Auth UID" style="margin:0; padding:8px 10px; font-size:12.5px;">
                    </div>
                    <div>
                        <label class="admin-label" style="margin-bottom:4px;">Teacher Name *</label>
                        <input type="text" id="lcContribName" class="input-field" placeholder="e.g. Dr. Sharma" style="margin:0; padding:8px 10px; font-size:12.5px;">
                    </div>
                    <div>
                        <label class="admin-label" style="margin-bottom:4px;">Assigned Subject</label>
                        <select id="lcContribSubj" class="input-field" style="margin:0; padding:8px 10px; font-size:12.5px;">
                            <option value="Physics">Physics</option>
                            <option value="Chemistry">Chemistry</option>
                            <option value="Botany">Botany</option>
                            <option value="Zoology">Zoology</option>
                            <option value="Mathematics">Mathematics</option>
                            <option value="General Knowledge">General Knowledge</option>
                            <option value="All Subjects">All Subjects</option>
                        </select>
                    </div>
                </div>
                <input type="hidden" id="lcContribEmail">
                <button type="button" class="aosp-btn aosp-btn-green" onclick="window.McqsAdminLifecycle.addContributor()">➕ Grant Safe Draft-Only Contributor Access</button>
            </div>

            <div class="lc-card">
                <h3 style="margin:0 0 12px 0; font-size:16px; color:#fff;">🎓 Active Faculty Contributors (${_st.contributors.length})</h3>
                ${membersHtml}
            </div>
        `;
    }

    // =========================================================================
    // 4. CONTRIBUTOR'S OWN "MY DRAFTS" VIEW
    // =========================================================================
    async function renderContributorMyDrafts() {
        const mount = document.getElementById('admin-flash-verify-view');
        if (!mount) return;
        const uid = auth.currentUser?.uid;
        if (!uid) return;
        mount.innerHTML = `<div class="lc-card" style="text-align:center; padding:34px; color:#fdb813;">Loading your submitted drafts...</div>`;

        try {
            const snap = await db.collection('content').where('createdBy', '==', uid).limit(120).get();
            const mine = [];
            snap.forEach(doc => mine.push({ id: doc.id, tsMs: doc.data().timestamp?.toMillis?.() || 0, ...doc.data() }));
            mine.sort((a, b) => b.tsMs - a.tsMs);

            const pubCnt = mine.filter(x => !x.lifecycleStatus || x.lifecycleStatus === 'published').length;
            const pendCnt = mine.length - pubCnt;

            mount.innerHTML = `
                <div class="lc-card">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:14px;">
                        <div>
                            <h3 style="margin:0; font-size:17px; color:#fff;">📋 My Submitted Questions (${mine.length})</h3>
                            <span style="font-size:12px; color:#94a3b8;"><b style="color:#fbbf24;">${pendCnt}</b> Pending Super Admin QC • <b style="color:#34d399;">${pubCnt}</b> Approved &amp; Live</span>
                        </div>
                        <button type="button" class="aosp-btn aosp-btn-gold" onclick="switchAdminTab('upload')">➕ Upload More Drafts</button>
                    </div>
                    ${mine.length ? mine.map(q => {
                        const isLive = !q.lifecycleStatus || q.lifecycleStatus === 'published';
                        return `<div style="background:#0b101d; border:1px solid #263147; border-left:4px solid ${isLive ? '#10b981' : '#f59e0b'}; border-radius:10px; padding:10px 13px; margin-bottom:8px;">
                            <div style="display:flex; justify-content:space-between; gap:8px; font-size:11px; margin-bottom:4px;">
                                <span style="color:#38bdf8; font-weight:800;">${_esc(q.path || '')}</span>
                                <span style="font-weight:900; color:${isLive ? '#34d399' : '#fbbf24'};">${isLive ? '✅ PUBLISHED LIVE' : '⏳ PENDING REVIEW'}</span>
                            </div>
                            <div style="font-size:13px; color:#fff; font-weight:700;">${_esc(_stripHtml(q.question).slice(0, 140))}</div>
                        </div>`;
                    }).join('') : `<p style="text-align:center; color:#64748b; padding:24px;">You haven't uploaded any drafts yet. Use <b>➕ Rapid Upload</b> to submit your first batch!</p>`}
                </div>
            `;
        } catch (err) {
            mount.innerHTML = `<div class="lc-card"><p style="color:#f87171;">Error: ${_esc(err.message)}</p></div>`;
        }
    }

    function _renderWorkspaceDom() {
        const mount = document.getElementById('admin-flash-verify-view');
        if (!mount) return;
        if (isContributorMode()) {
            renderContributorMyDrafts();
            return;
        }

        const assetCnt = _st.fcDrafts.length + _st.fmDrafts.length;
        const bodyHtml = _st.subTab === 'queue'
            ? _renderQueueStageHtml()
            : (_st.subTab === 'assets' ? _renderAssetDraftsHtml() : _renderTeamHtml());

        mount.innerHTML = `
            <div class="lc-subtabs">
                <button type="button" class="lc-subtab ${_st.subTab === 'queue' ? 'active' : ''}" onclick="window.McqsAdminLifecycle._setSubTab('queue')">⚡ MCQ Flash-Verify Queue (${_st.items.length})</button>
                <button type="button" class="lc-subtab ${_st.subTab === 'assets' ? 'active' : ''}" onclick="window.McqsAdminLifecycle._setSubTab('assets')">📐 Formula &amp; Flashcard Drafts (${assetCnt})</button>
                <button type="button" class="lc-subtab ${_st.subTab === 'team' ? 'active' : ''}" onclick="window.McqsAdminLifecycle._setSubTab('team')">👥 Faculty Contributor Team (${_st.contributors.length})</button>
            </div>
            <div id="lcMainStageMount">${bodyHtml}</div>
        `;
        _renderMath(document.getElementById('lcStudentCardPreview'));
    }

    // =========================================================================
    // 5. UPLOAD MODE SELECTOR + CONTRIBUTOR FORMULA DRAFT WRAPPER
    // =========================================================================
    function _mountUploadLifecycleSwitch() {
        const modeBar = document.querySelector('.st25-mode-bar');
        if (!modeBar || document.getElementById('lcUploadLifecyclePill')) return;

        const wrap = document.createElement('div');
        wrap.id = 'lcUploadLifecyclePill';
        if (isContributorMode()) {
            wrap.innerHTML = `<span style="background:rgba(245,158,11,0.18); color:#fbbf24; border:1px solid rgba(245,158,11,0.5); padding:5px 11px; border-radius:999px; font-size:11px; font-weight:900;">🎓 Contributor Mode: All Uploads Save as Safe Draft</span>`;
        } else {
            wrap.className = 'lc-upload-pill';
            wrap.innerHTML = `
                <button type="button" id="lcUpBtnDraft" class="lc-up-opt ${_st.uploadMode === 'draft' ? 'active-draft' : ''}" onclick="window.McqsAdminLifecycle.setUploadMode('draft')" title="Hidden from students until verified in Flash-Verify QC">📝 Save as Draft</button>
                <button type="button" id="lcUpBtnPub" class="lc-up-opt ${_st.uploadMode === 'published' ? 'active-pub' : ''}" onclick="window.McqsAdminLifecycle.setUploadMode('published')" title="Goes live directly">🚀 Publish Live</button>
            `;
        }
        modeBar.appendChild(wrap);
    }

    function _wrapFormulaSaveForContributors() {
        if (typeof window.saveAdminCurrentFormulaSheet === 'function' && !window.saveAdminCurrentFormulaSheet.__lcWrapped) {
            const orig = window.saveAdminCurrentFormulaSheet;
            const wrapped = async function(...args) {
                if (!isContributorMode()) return orig.apply(this, args);
                const fullPath = Array.isArray(adminFmPickPath) ? adminFmPickPath.join(' > ') : '';
                if (!fullPath || !Array.isArray(adminFmDraftCards) || !adminFmDraftCards.length) {
                    return showNotification('⚠️ Select a chapter and add at least 1 formula card.');
                }
                const meta = getAuthorMeta();
                await db.collection('formula_drafts').add({
                    path: fullPath,
                    examKey: adminFmPickPath[0],
                    cards: adminFmDraftCards,
                    status: 'draft',
                    ...meta,
                    timestamp: firebase.firestore.FieldValue.serverTimestamp()
                });
                adminFmDirty = false;
                if (typeof renderAdminFormulaCardsList === 'function') renderAdminFormulaCardsList();
                showNotification('📝 Formula Sheet submitted as Draft for Super Admin approval!');
            };
            wrapped.__lcWrapped = true;
            window.saveAdminCurrentFormulaSheet = wrapped;
        }
    }

    // Global Keyboard Shortcuts Strictly Active on Flash-Verify MCQ Queue
    if (!window._lcFlashVerifyKeysBound) {
        window._lcFlashVerifyKeysBound = true;
        document.addEventListener('keydown', (e) => {
            const fvView = document.getElementById('admin-flash-verify-view');
            if (!fvView || fvView.style.display === 'none' || _st.subTab !== 'queue' || isContributorMode()) return;
            if (document.getElementById('aosCmdOverlay')?.classList.contains('open')) return;
            if (document.getElementById('st25EditModalOverlay')?.classList.contains('open')) return;
            const tag = (e.target && e.target.tagName || '').toUpperCase();
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
            if (e.ctrlKey || e.metaKey || e.altKey) return;

            const k = String(e.key || '').toLowerCase();
            if (e.code === 'Space' || k === ' ') {
                e.preventDefault();
                window.McqsAdminLifecycle.approveAndPublishCurrent();
            } else if (k === 'e') {
                e.preventDefault();
                window.McqsAdminLifecycle._toggleInlineEdit();
            } else if (k === 'x') {
                e.preventDefault();
                window.McqsAdminLifecycle.rejectCurrent();
            } else if (k === 'v') {
                e.preventDefault();
                window.McqsAdminLifecycle.markVerifiedCurrent();
            } else if (k === 'a') {
                e.preventDefault();
                window.McqsAdminLifecycle.runAiAuditCurrent();
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                window.McqsAdminLifecycle.step(1);
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                window.McqsAdminLifecycle.step(-1);
            }
        });
    }

    async function _advanceAfterAction(removedId) {
        _st.items = _st.items.filter(x => x.id !== removedId);
        _st.inlineEditing = false;
        _renderWorkspaceDom();
        if (_st.autoAiOnNext && _getFilteredQueue().length > 0) {
            setTimeout(() => window.McqsAdminLifecycle.runAiAuditCurrent(), 120);
        }
    }

    function mountForTab(activeTab) {
        _injectCss();
        _wrapFormulaSaveForContributors();
        if (activeTab === 'upload') {
            setTimeout(_mountUploadLifecycleSwitch, 140);
        } else if (activeTab === 'flash-verify') {
            if (isContributorMode()) {
                renderContributorMyDrafts();
            } else {
                _loadTeamData().then(() => _loadFlashVerifyQueue());
            }
        }
    }

    window.McqsAdminLifecycle = {
        __version: 'A4.1.0',
        mountForTab,
        isContributorMode,
        getUploadStatus,
        getAuthorMeta,
        refreshQueue: _loadFlashVerifyQueue,
        setUploadMode: (mode) => {
            if (isContributorMode()) return;
            _st.uploadMode = mode === 'draft' ? 'draft' : 'published';
            try { localStorage.setItem(UPLOAD_MODE_KEY, _st.uploadMode); } catch (e) {}
            const bD = document.getElementById('lcUpBtnDraft');
            const bP = document.getElementById('lcUpBtnPub');
            if (bD) bD.classList.toggle('active-draft', _st.uploadMode === 'draft');
            if (bP) bP.classList.toggle('active-pub', _st.uploadMode === 'published');
            showNotification(_st.uploadMode === 'draft' ? '📝 Upload Mode: Safe Draft (QC Queue)' : '🚀 Upload Mode: Publish Live Directly');
        },
        step: (delta) => {
            const list = _getFilteredQueue();
            const next = _st.idx + delta;
            if (next < 0 || next >= list.length) return;
            _st.idx = next;
            _st.inlineEditing = false;
            _renderWorkspaceDom();
            if (_st.autoAiOnNext) setTimeout(() => window.McqsAdminLifecycle.runAiAuditCurrent(), 120);
        },
        approveAndPublishCurrent: async () => {
            const q = _getFilteredQueue()[_st.idx];
            if (!q) return;
            try {
                await db.collection('content').doc(q.id).update({
                    lifecycleStatus: 'published',
                    approvedAt: firebase.firestore.FieldValue.serverTimestamp(),
                    approvedBy: auth.currentUser?.uid || 'admin'
                });
                if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
                _st.sessionStats.published++;
                showNotification('🚀 Approved & Published Live!');
                await _advanceAfterAction(q.id);
            } catch (e) { showNotification('❌ ' + e.message); }
        },
        markVerifiedCurrent: async () => {
            const q = _getFilteredQueue()[_st.idx];
            if (!q) return;
            try {
                await db.collection('content').doc(q.id).update({ lifecycleStatus: 'verified' });
                q.lifecycleStatus = 'verified';
                _st.sessionStats.verified++;
                showNotification('☑️ Marked Verified (Held for Batch Publish)');
                if (_st.idx < _getFilteredQueue().length - 1) _st.idx++;
                _renderWorkspaceDom();
            } catch (e) { showNotification('❌ ' + e.message); }
        },
        rejectCurrent: async () => {
            const q = _getFilteredQueue()[_st.idx];
            if (!q || !confirm('Reject and permanently delete this draft question?')) return;
            try {
                await db.collection('content').doc(q.id).delete();
                _st.sessionStats.rejected++;
                showNotification('🗑️ Draft rejected & deleted.');
                await _advanceAfterAction(q.id);
            } catch (e) { showNotification('❌ ' + e.message); }
        },
        bulkPublishAllVerified: async () => {
            const targets = _st.items.filter(x => x.lifecycleStatus === 'verified');
            if (!targets.length || !confirm(`Publish all ${targets.length} verified question(s) live now?`)) return;
            try {
                for (let i = 0; i < targets.length; i += 400) {
                    const b = db.batch();
                    targets.slice(i, i + 400).forEach(t => b.update(db.collection('content').doc(t.id), {
                        lifecycleStatus: 'published',
                        approvedAt: firebase.firestore.FieldValue.serverTimestamp()
                    }));
                    await b.commit();
                }
                if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
                _st.sessionStats.published += targets.length;
                showNotification(`🚀 Published ${targets.length} verified MCQs live!`);
                _loadFlashVerifyQueue();
            } catch (e) { showNotification('❌ ' + e.message); }
        },
        saveInlineFix: async (andPublish = false) => {
            const q = _getFilteredQueue()[_st.idx];
            if (!q) return;
            const isNum = q.questionType === 'numerical';
            const qRaw = String(document.getElementById('lcEdQ')?.value || '').trim();
            const expRaw = String(document.getElementById('lcEdExp')?.value || '').trim();
            const patch = {
                question: typeof formatMultilineTextToHtml === 'function' ? formatMultilineTextToHtml(qRaw) : qRaw,
                rawQuestionText: _stripHtml(qRaw),
                explanation: typeof formatMultilineTextToHtml === 'function' ? formatMultilineTextToHtml(expRaw) : expRaw,
                level: String(document.getElementById('lcEdDiff')?.value || 'Mixed'),
                pyqTag: String(document.getElementById('lcEdPyq')?.value || '').trim(),
                ncertRef: String(document.getElementById('lcEdNcert')?.value || '').trim()
            };
            if (isNum) {
                patch.numericalAnswer = String(document.getElementById('lcEdNum')?.value || '').trim();
            } else {
                patch.options = {
                    A: String(document.getElementById('lcEdOpt_A')?.value || '').trim(),
                    B: String(document.getElementById('lcEdOpt_B')?.value || '').trim(),
                    C: String(document.getElementById('lcEdOpt_C')?.value || '').trim(),
                    D: String(document.getElementById('lcEdOpt_D')?.value || '').trim()
                };
                patch.correctAnswers = Array.from(document.querySelectorAll('.lcEdCorrCb:checked')).map(c => c.value);
                if (!patch.correctAnswers.length) return showNotification('⚠️ Tick at least one Correct Answer.');
            }
            if (andPublish) patch.lifecycleStatus = 'published';

            try {
                await db.collection('content').doc(q.id).update(patch);
                Object.assign(q, patch);
                if (andPublish) {
                    if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
                    _st.sessionStats.published++;
                    showNotification('💾 Saved & Published Live!');
                    await _advanceAfterAction(q.id);
                } else {
                    _st.inlineEditing = false;
                    showNotification('💾 Draft updated!');
                    _renderWorkspaceDom();
                }
            } catch (e) { showNotification('❌ ' + e.message); }
        },
        runAiAuditCurrent: async () => {
            const q = _getFilteredQueue()[_st.idx];
            if (!q) return;
            const btn = document.getElementById('lcAiAuditBtn');
            if (btn) { btn.disabled = true; btn.innerHTML = '🧠 Auditing Facts & NCERT...'; }
            try {
                if (!window.McqsAdminStudio2050) throw new Error('Studio 2050 AI engine not loaded.');
                const user = auth.currentUser;
                const token = await user.getIdToken(false);
                const isNum = q.questionType === 'numerical';
                const optsBlock = isNum
                    ? `(Numerical — Marked: ${q.numericalAnswer})`
                    : ['A', 'B', 'C', 'D'].map(k => `${k}) ${_stripHtml(q.options?.[k] || '')}`).join('\n');
                const prompt = `Independently solve and audit this Indian NEET/JEE exam question against NCERT.\nTopic: ${q.path}\nQuestion: ${_stripHtml(q.question)}\nOptions:\n${optsBlock}\nMarked Answer: ${isNum ? q.numericalAnswer : (q.correctAnswers || []).join(', ')}\nExplanation: ${_stripHtml(q.explanation)}\n\nRespond STRICTLY:\nVERDICT: ACCURATE or FIX_NEEDED\nVERIFIED_ANSWER: ${isNum ? '<number>' : '<A, B, C, or D>'}\nKEY_MATCH: YES or NO\nMISCONCEPTIONS: None OR crisp 1-2 line error explanation\nNCERT_REF: <short ref or General>\nVERIFIED_EXPLANATION: <2-4 line accurate NCERT explanation with $LaTeX$>`;

                const res = await fetch(AI_WORKER_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
                    body: JSON.stringify({ mode: 'chat', text: prompt, conversationHistory: [] })
                });
                const data = await res.json();
                if (!res.ok || data.error) throw new Error(data.error || 'AI Audit failed');
                const clean = String(data.reply || '').replace(/\*\*/g, '');
                const getF = (n, next) => {
                    const m = clean.match(new RegExp(`${n}\\s*:\\s*([\\s\\S]*?)${next.length ? `(?=\\n\\s*(?:${next.join('|')})\\s*:|$)` : '$'}`, 'i'));
                    return m ? m[1].trim() : '';
                };
                const vRaw = getF('VERDICT', ['VERIFIED_ANSWER', 'KEY_MATCH']);
                const ansRaw = getF('VERIFIED_ANSWER', ['KEY_MATCH', 'MISCONCEPTIONS']);
                const kmRaw = getF('KEY_MATCH', ['MISCONCEPTIONS', 'NCERT_REF']);
                const misc = getF('MISCONCEPTIONS', ['NCERT_REF', 'VERIFIED_EXPLANATION']) || 'None';
                const nRef = getF('NCERT_REF', ['VERIFIED_EXPLANATION']);
                const vExp = getF('VERIFIED_EXPLANATION', []);
                const vArr = isNum ? [ansRaw.replace(/[^0-9.\-]/g, '')] : [...new Set((ansRaw.toUpperCase().match(/\b[A-D]\b/g) || []))];
                const keyMismatch = /^no/i.test(kmRaw);
                const hasMisc = !/^none\b/i.test(misc) && misc.length > 4;

                _st.aiVerdicts[q.id] = {
                    isAccurate: /ACCURATE/i.test(vRaw) && !keyMismatch && !hasMisc,
                    keyMismatch,
                    verifiedAnswers: vArr,
                    verifiedAnswerStr: vArr.join(', '),
                    misconceptions: hasMisc ? misc : 'Verified 100% accurate against NCERT.',
                    ncertRef: /^(none|n\/a|general)$/i.test(nRef) ? '' : nRef.slice(0, 48),
                    verifiedExplanation: vExp
                };
                _renderWorkspaceDom();
            } catch (e) {
                showNotification('❌ AI Audit: ' + e.message);
                if (btn) { btn.disabled = false; btn.innerHTML = '🧠 AI Fact &amp; Misconception Check'; }
            }
        },
        applyAiFixAndSave: async () => {
            const q = _getFilteredQueue()[_st.idx];
            const a = q ? _st.aiVerdicts[q.id] : null;
            if (!q || !a) return;
            const patch = {};
            if (q.questionType === 'numerical' && a.verifiedAnswerStr) patch.numericalAnswer = a.verifiedAnswerStr;
            else if (a.verifiedAnswers?.length) patch.correctAnswers = a.verifiedAnswers;
            if (a.verifiedExplanation) patch.explanation = typeof formatMultilineTextToHtml === 'function' ? formatMultilineTextToHtml(a.verifiedExplanation) : a.verifiedExplanation;
            if (a.ncertRef) patch.ncertRef = a.ncertRef;
            await db.collection('content').doc(q.id).update(patch);
            Object.assign(q, patch);
            _st.aiVerdicts[q.id] = { ...a, isAccurate: true, keyMismatch: false, misconceptions: 'Applied verified AI fix!' };
            _renderWorkspaceDom();
            showNotification('✨ Applied verified AI fix to draft — press Space to Publish!');
        },
        // Asset Drafts Approval
        approveFormulaDraft: async (draftId) => {
            const d = _st.fmDrafts.find(x => x.id === draftId);
            if (!d || !window.McqsFormulaHub) return;
            try {
                const packDocId = window.McqsFormulaHub.getPackDocId(d.examKey);
                const [packSnap, idxSnap] = await Promise.all([
                    db.collection('settings').doc(packDocId).get(),
                    db.collection('settings').doc('formula_sheets_index').get()
                ]);
                const sheets = (packSnap.exists && packSnap.data()?.sheets) ? { ...packSnap.data().sheets } : {};
                const countsByPath = (idxSnap.exists && idxSnap.data()?.countsByPath) ? { ...idxSnap.data().countsByPath } : {};
                const existingCards = sheets[d.path]?.cards || [];
                const mergedCards = [...existingCards, ...(d.cards || [])];
                sheets[d.path] = { path: d.path, cards: mergedCards, updatedAtMs: Date.now() };
                countsByPath[d.path] = mergedCards.length;

                await Promise.all([
                    db.collection('settings').doc(packDocId).set({ examKey: d.examKey, sheets, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }),
                    db.collection('settings').doc('formula_sheets_index').set({ countsByPath, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }),
                    db.collection('formula_drafts').doc(draftId).delete()
                ]);
                window.McqsFormulaHub.setLocalExamPack(d.examKey, sheets);
                window.McqsFormulaHub.setLocalIndex(countsByPath);
                _st.fmDrafts = _st.fmDrafts.filter(x => x.id !== draftId);
                _renderWorkspaceDom();
                showNotification(`✅ Published Formula Sheet draft for "${d.path}"!`);
            } catch (e) { showNotification('❌ ' + e.message); }
        },
        deleteFormulaDraft: async (draftId) => {
            if (!confirm('Reject and delete this Formula Sheet draft?')) return;
            await db.collection('formula_drafts').doc(draftId).delete();
            _st.fmDrafts = _st.fmDrafts.filter(x => x.id !== draftId);
            _renderWorkspaceDom();
        },
        approveFlashcardDraft: async (fcId) => {
            await db.collection('flashcards').doc(fcId).update({ lifecycleStatus: 'published' });
            if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
            _st.fcDrafts = _st.fcDrafts.filter(x => x.id !== fcId);
            _renderWorkspaceDom();
            showNotification('✅ Flashcard published!');
        },
        approveAllFlashcardDrafts: async () => {
            if (!_st.fcDrafts.length) return;
            const b = db.batch();
            _st.fcDrafts.forEach(fc => b.update(db.collection('flashcards').doc(fc.id), { lifecycleStatus: 'published' }));
            await b.commit();
            if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
            const n = _st.fcDrafts.length;
            _st.fcDrafts = [];
            _renderWorkspaceDom();
            showNotification(`🚀 Published all ${n} draft flashcards!`);
        },
        deleteFlashcardDraft: async (fcId) => {
            await db.collection('flashcards').doc(fcId).delete();
            _st.fcDrafts = _st.fcDrafts.filter(x => x.id !== fcId);
            _renderWorkspaceDom();
        },
        // Faculty Team Actions
        _onPickRegisteredUser: (sel) => {
            const opt = sel.options[sel.selectedIndex];
            if (!opt || !opt.value) return;
            document.getElementById('lcContribUid').value = opt.value;
            document.getElementById('lcContribName').value = opt.getAttribute('data-name') || '';
            document.getElementById('lcContribEmail').value = opt.getAttribute('data-email') || '';
        },
        addContributor: async () => {
            const uid = String(document.getElementById('lcContribUid')?.value || '').trim();
            const name = String(document.getElementById('lcContribName')?.value || '').trim();
            const email = String(document.getElementById('lcContribEmail')?.value || '').trim();
            const subject = String(document.getElementById('lcContribSubj')?.value || 'All Subjects');
            if (!uid || !name) return showNotification('⚠️ Provide both Teacher UID and Name.');
            const nextList = _st.contributors.filter(c => c.uid !== uid);
            nextList.push({ uid, name, email, subject, addedAtMs: Date.now() });
            const members = {};
            nextList.forEach(c => { members[c.uid] = { name: c.name, email: c.email || '', subject: c.subject || 'All Subjects', addedAtMs: c.addedAtMs || Date.now() }; });
            try {
                await db.collection('settings').doc('contributor_roles').set({
                    uids: nextList.map(c => c.uid),
                    members,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                });
                _st.contributors = nextList;
                _renderWorkspaceDom();
                showNotification(`🎓 Added ${name} as Safe Draft-Only Contributor!`);
            } catch (e) { showNotification('❌ ' + e.message); }
        },
        removeContributor: async (uid) => {
            if (!confirm('Revoke this teacher\'s Contributor access?')) return;
            const nextList = _st.contributors.filter(c => c.uid !== uid);
            const members = {};
            nextList.forEach(c => { members[c.uid] = { name: c.name, email: c.email || '', subject: c.subject || 'All Subjects', addedAtMs: c.addedAtMs || Date.now() }; });
            await db.collection('settings').doc('contributor_roles').set({
                uids: nextList.map(c => c.uid),
                members,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            _st.contributors = nextList;
            _renderWorkspaceDom();
            showNotification('🚫 Contributor access revoked.');
        },
        _setSubTab: (t) => { _st.subTab = t; _renderWorkspaceDom(); },
        _setQFilter: (f) => { _st.queueFilter = f; _st.idx = 0; _renderWorkspaceDom(); },
        _setExamFilter: (e) => { _st.examFilter = e; _st.idx = 0; _renderWorkspaceDom(); },
        _setAuthorFilter: (a) => { _st.authorFilter = a; _st.idx = 0; _renderWorkspaceDom(); },
        _setAutoAi: (on) => { _st.autoAiOnNext = Boolean(on); },
        _toggleInlineEdit: (forceVal) => {
            _st.inlineEditing = typeof forceVal === 'boolean' ? forceVal : !_st.inlineEditing;
            _renderWorkspaceDom();
        }
    };
})();