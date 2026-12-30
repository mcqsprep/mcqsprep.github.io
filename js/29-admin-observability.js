// ==========================================================================
// 29. MCQsPrep ADMIN OBSERVABILITY SUITE (Milestone P7 Verified — Lazy Admin Only)
//     Core Web Vitals (LCP/INP/CLS by Device Mode), 6-Stage Conversion Funnel
//     with Drop-Off % & Today Activity, + Broken-Link / Asset Audit Scanner
// ==========================================================================
(function initMcqsAdminObservabilityV1() {
    if (window.McqsAdminObservability && window.McqsAdminObservability.__version === 'P7.1.1') return;

    function _esc(s) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(s);
        return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function _todayYmd() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function _gradeMetric(type, val) {
        if (val === null || val === undefined || isNaN(val)) {
            return { label: 'No Data', col: '#64748b', bg: 'rgba(100,116,139,0.14)', border: 'rgba(100,116,139,0.35)' };
        }
        if (type === 'lcp') {
            if (val <= 2500) return { label: 'Good', col: '#10b981', bg: 'rgba(16,185,129,0.14)', border: 'rgba(16,185,129,0.4)' };
            if (val <= 4000) return { label: 'Needs Work', col: '#f59e0b', bg: 'rgba(245,158,11,0.14)', border: 'rgba(245,158,11,0.4)' };
            return { label: 'Poor', col: '#ef4444', bg: 'rgba(239,68,68,0.16)', border: 'rgba(239,68,68,0.45)' };
        }
        if (type === 'inp') {
            if (val <= 200) return { label: 'Good', col: '#10b981', bg: 'rgba(16,185,129,0.14)', border: 'rgba(16,185,129,0.4)' };
            if (val <= 500) return { label: 'Needs Work', col: '#f59e0b', bg: 'rgba(245,158,11,0.14)', border: 'rgba(245,158,11,0.4)' };
            return { label: 'Poor', col: '#ef4444', bg: 'rgba(239,68,68,0.16)', border: 'rgba(239,68,68,0.45)' };
        }
        if (val <= 0.1) return { label: 'Good', col: '#10b981', bg: 'rgba(16,185,129,0.14)', border: 'rgba(16,185,129,0.4)' };
        if (val <= 0.25) return { label: 'Needs Work', col: '#f59e0b', bg: 'rgba(245,158,11,0.14)', border: 'rgba(245,158,11,0.4)' };
        return { label: 'Poor', col: '#ef4444', bg: 'rgba(239,68,68,0.16)', border: 'rgba(239,68,68,0.45)' };
    }

    function _ensureHealthDashboardShell() {
        const healthView = document.getElementById('admin-health-view');
        if (!healthView) return null;
        let mount = document.getElementById('admin-rum-funnel-suite');
        if (!mount) {
            mount = document.createElement('div');
            mount.id = 'admin-rum-funnel-suite';
            healthView.insertBefore(mount, healthView.firstChild);
        }
        return mount;
    }

    async function loadObservabilityDashboard() {
        const mount = _ensureHealthDashboardShell();
        if (!mount) return;
        mount.innerHTML = `<div class="admin-panel-card" style="text-align:center; padding:26px;"><span style="color:#38bdf8; font-weight:800;">📡 Loading Real-User Core Web Vitals &amp; Student Funnel Telemetry...</span></div>`;

        try {
            const todayKey = 'day_' + _todayYmd();
            const [pcDoc, mwDoc, appDoc, funnelDoc, funnelTodayDoc, metaDoc] = await Promise.all([
                db.collection('rum_vitals').doc('pc').get().catch(() => null),
                db.collection('rum_vitals').doc('mobile-web').get().catch(() => null),
                db.collection('rum_vitals').doc('mobile-app').get().catch(() => null),
                db.collection('funnel_metrics').doc('overall').get().catch(() => null),
                db.collection('funnel_metrics').doc(todayKey).get().catch(() => null),
                db.collection('settings').doc('health_meta').get().catch(() => null)
            ]);

            const modeEntries = [
                { key: 'pc', label: '💻 Desktop / PC', data: pcDoc && pcDoc.exists ? pcDoc.data() : {} },
                { key: 'mobile-web', label: '🌐 Mobile Web (4G)', data: mwDoc && mwDoc.exists ? mwDoc.data() : {} },
                { key: 'mobile-app', label: '📲 Installed PWA', data: appDoc && appDoc.exists ? appDoc.data() : {} }
            ];

            const cwvCardsHtml = modeEntries.map((m) => {
                const d = m.data || {};
                const sessions = Number(d.sessions) || 0;
                const avgLcp = Number(d.lcpCount) > 0 ? Math.round(Number(d.lcpSum) / Number(d.lcpCount)) : null;
                const avgInp = Number(d.inpCount) > 0 ? Math.round(Number(d.inpSum) / Number(d.inpCount)) : null;
                const avgCls = Number(d.clsCount) > 0 ? Number(((Number(d.clsSum) / Number(d.clsCount)) / 1000).toFixed(3)) : null;

                const lcpG = _gradeMetric('lcp', avgLcp);
                const inpG = _gradeMetric('inp', avgInp);
                const clsG = _gradeMetric('cls', avgCls);

                const lcpGoodPct = Number(d.lcpCount) > 0 ? Math.round(((Number(d.lcpGood) || 0) / Number(d.lcpCount)) * 100) : 0;
                const inpGoodPct = Number(d.inpCount) > 0 ? Math.round(((Number(d.inpGood) || 0) / Number(d.inpCount)) * 100) : 0;
                const clsGoodPct = Number(d.clsCount) > 0 ? Math.round(((Number(d.clsGood) || 0) / Number(d.clsCount)) * 100) : 0;

                const metricTile = (name, valStr, g, goodPct, sampleCount) => `
                    <div style="background:#090d17; border:1px solid ${g.border}; border-radius:10px; padding:10px 11px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; margin-bottom:4px;">
                            <span style="font-size:10.5px; font-weight:800; color:#94a3b8;">${name}</span>
                            <span style="font-size:9.5px; font-weight:900; color:${g.col}; background:${g.bg}; padding:1px 6px; border-radius:999px;">${g.label}</span>
                        </div>
                        <div style="font-size:20px; font-weight:900; color:#fff;">${valStr}</div>
                        <div style="font-size:10px; color:#64748b; margin-top:2px;">${sampleCount > 0 ? `${goodPct}% Good (${sampleCount})` : 'Awaiting traffic'}</div>
                    </div>`;

                return `
                    <div style="background:#111624; border:1px solid #263147; border-radius:12px; padding:14px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                            <b style="font-size:14px; color:#fff;">${m.label}</b>
                            <span style="font-size:11px; color:#94a3b8; font-weight:700;">${sessions} session${sessions === 1 ? '' : 's'}</span>
                        </div>
                        <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:8px;">
                            ${metricTile('LCP', avgLcp !== null ? `${(avgLcp / 1000).toFixed(2)}s` : '—', lcpG, lcpGoodPct, Number(d.lcpCount) || 0)}
                            ${metricTile('INP', avgInp !== null ? `${avgInp}ms` : '—', inpG, inpGoodPct, Number(d.inpCount) || 0)}
                            ${metricTile('CLS', avgCls !== null ? String(avgCls) : '—', clsG, clsGoodPct, Number(d.clsCount) || 0)}
                        </div>
                    </div>`;
            }).join('');

            // 6-Stage Student Conversion Funnel (All-Time + Today + Explicit Drop-Off %)
            const f = (funnelDoc && funnelDoc.exists) ? (funnelDoc.data() || {}) : {};
            const ft = (funnelTodayDoc && funnelTodayDoc.exists) ? (funnelTodayDoc.data() || {}) : {};
            const funnelStages = [
                { key: 'landing', label: '1. Landing Page Visit', col: '#38bdf8', count: Number(f.landing) || 0, today: Number(ft.landing) || 0 },
                { key: 'quizStarted', label: '2. First Quiz Started', col: '#a855f7', count: Number(f.quizStarted) || 0, today: Number(ft.quizStarted) || 0 },
                { key: 'quizFinished', label: '3. First Quiz Finished', col: '#10b981', count: Number(f.quizFinished) || 0, today: Number(ft.quizFinished) || 0 },
                { key: 'googleSignIn', label: '4. Google Sign-In', col: '#fdb813', count: Number(f.googleSignIn) || 0, today: Number(ft.googleSignIn) || 0 },
                { key: 'pwaInstalled', label: '5. PWA App Installed', col: '#f97316', count: Number(f.pwaInstalled) || 0, today: Number(ft.pwaInstalled) || 0 },
                { key: 'day7Return', label: '6. Day-7 Return Retention', col: '#22c55e', count: Number(f.day7Return) || 0, today: Number(ft.day7Return) || 0 }
            ];

            const topBase = Math.max(1, funnelStages[0].count, ...funnelStages.map((s) => s.count));
            const funnelRowsHtml = funnelStages.map((st, idx) => {
                const barPct = st.count > 0 ? Math.max(4, Math.min(100, Math.round((st.count / topBase) * 100))) : 0;
                const prevCnt = idx > 0 ? funnelStages[idx - 1].count : st.count;
                let stepMeta = '100% Entry';
                if (idx > 0) {
                    if (prevCnt > 0) {
                        const conv = Math.min(100, Math.round((st.count / prevCnt) * 100));
                        const drop = Math.max(0, 100 - conv);
                        stepMeta = `Conv: ${conv}% • Drop-off: ${drop}%`;
                    } else {
                        stepMeta = 'Awaiting step ' + idx;
                    }
                }
                return `
                    <div style="margin-bottom:10px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; font-size:12.5px; margin-bottom:4px;">
                            <span style="font-weight:800; color:#f1f5f9;">${st.label}${st.today > 0 ? ` <span style="font-size:10.5px; color:#34d399; font-weight:700;">(+${st.today} today)</span>` : ''}</span>
                            <span style="font-weight:800; color:${st.col};">${st.count.toLocaleString('en-IN')} <span style="font-size:11px; color:#94a3b8; font-weight:600;">(${stepMeta})</span></span>
                        </div>
                        <div style="width:100%; height:9px; background:#090d17; border:1px solid #1e293b; border-radius:999px; overflow:hidden;">
                            <div style="width:${barPct}%; height:100%; background:${st.col}; border-radius:999px; transition:width 0.35s ease;"></div>
                        </div>
                    </div>`;
            }).join('');

            const meta = (metaDoc && metaDoc.exists) ? (metaDoc.data() || {}) : {};
            const lastAuditTxt = meta.lastLinkAuditMs ? new Date(meta.lastLinkAuditMs).toLocaleString() : 'Never run';
            const lastBrokenCnt = Number(meta.brokenLinksCount) || 0;

            mount.innerHTML = `
                <!-- REAL-USER CORE WEB VITALS MATRIX -->
                <div class="admin-panel-card" style="border-color:rgba(56,189,248,0.45); background:linear-gradient(145deg, rgba(56,189,248,0.06), rgba(23,23,30,0.98));">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; border-bottom:1px solid rgba(56,189,248,0.22); padding-bottom:13px; margin-bottom:15px;">
                        <div>
                            <h3 style="margin:0; font-size:18px; color:#38bdf8;">⚡ Real-User Core Web Vitals (RUM)</h3>
                            <span style="font-size:12px; color:var(--text-muted);">Live student field telemetry segmented by device. Targets: <b>LCP ≤ 2.5s</b> • <b>INP ≤ 200ms</b> • <b>CLS ≤ 0.10</b>.</span>
                        </div>
                        <button type="button" class="btn-exam" onclick="window.McqsAdminObservability.loadObservabilityDashboard()" style="padding:6px 12px; font-size:12px;">🔄 Refresh RUM</button>
                    </div>
                    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(290px, 1fr)); gap:12px;">
                        ${cwvCardsHtml}
                    </div>
                </div>

                <!-- 6-STAGE STUDENT CONVERSION FUNNEL -->
                <div class="admin-panel-card" style="border-color:rgba(253,184,19,0.42);">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; border-bottom:1px solid rgba(253,184,19,0.22); padding-bottom:13px; margin-bottom:15px;">
                        <div>
                            <h3 style="margin:0; font-size:18px; color:#fdb813;">📊 Privacy-First Student Conversion Funnel</h3>
                            <span style="font-size:12px; color:var(--text-muted);">Deduplicated aggregate device milestones (zero PII) tracking drop-off from Landing through Day-7 Return.</span>
                        </div>
                        <span style="font-size:11px; color:#94a3b8; font-weight:700;">Overall Entry → Finish: <b style="color:#10b981;">${funnelStages[0].count > 0 ? Math.min(100, Math.round((funnelStages[2].count / funnelStages[0].count) * 100)) : 0}%</b></span>
                    </div>
                    ${funnelRowsHtml}
                </div>

                <!-- AUTOMATED BROKEN-LINK & ASSET AUDIT SCANNER -->
                <div class="admin-panel-card" style="border-color:rgba(168,85,247,0.42);">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; border-bottom:1px solid rgba(168,85,247,0.22); padding-bottom:13px; margin-bottom:14px;">
                        <div>
                            <h3 style="margin:0; font-size:18px; color:#c084fc;">🔗 Broken-Link &amp; Asset Integrity Scanner</h3>
                            <span style="font-size:12px; color:var(--text-muted);">Audits sidebar paths, uploaded PDFs, question/diagram/solution images &amp; HTTPS safety. Flags issues in Mission Control.</span>
                        </div>
                        <button type="button" id="btnRunBrokenLinkAudit" class="btn-exam btn-yellow-glow" onclick="window.McqsAdminObservability.runBrokenLinkAudit()" style="padding:8px 16px; font-size:12.5px;">🔎 Run Link &amp; Asset Audit Now</button>
                    </div>
                    <div id="adminBrokenLinkAuditStatus" style="font-size:12.5px; color:#cbd5e1; background:#090d17; border:1px solid #1e293b; border-radius:10px; padding:11px 14px; line-height:1.55;">
                        Last Audit: <b>${_esc(lastAuditTxt)}</b> &nbsp;•&nbsp; Broken Items Found: <b style="color:${lastBrokenCnt > 0 ? '#ef4444' : '#10b981'};">${lastBrokenCnt}</b>
                    </div>
                    <div id="adminBrokenLinkResultsList" style="margin-top:10px;"></div>
                </div>
            `;
        } catch (err) {
            mount.innerHTML = `<div class="admin-panel-card"><p style="color:#f87171;">⚠️ Could not load RUM/Funnel telemetry (${_esc(err.message)}). Ensure Firestore rules for <code>rum_vitals</code> and <code>funnel_metrics</code> are published.</p></div>`;
        }
    }

    async function runBrokenLinkAudit() {
        const btn = document.getElementById('btnRunBrokenLinkAudit');
        const statusEl = document.getElementById('adminBrokenLinkAuditStatus');
        const listEl = document.getElementById('adminBrokenLinkResultsList');
        if (btn) { btn.disabled = true; btn.innerText = '🔎 Scanning Links & Assets...'; }
        if (statusEl) statusEl.innerHTML = '⏳ Checking sidebar paths, uploaded PDFs, multi-diagrams &amp; solution images...';

        const issues = [];
        let checkedCount = 0;

        try {
            // 1. Validate Sidebar Quick Links & Essential Practice Paths
            const sb = window.sidebarConfig || {};
            const sbItems = [...(sb.quickLinks || []), ...(sb.essentialPractice || [])];
            sbItems.forEach((it) => {
                if (!it || !it.path || it.path === 'Daily Quiz Challenge') return;
                checkedCount++;
                if (typeof doesTopicPathExist === 'function' && !doesTopicPathExist(it.path)) {
                    issues.push({ kind: 'Sidebar Link', title: it.title || it.path, detail: `Target folder missing: ${it.path}` });
                }
            });

            // 2. Validate Uploaded PDFs, Diagrams (Single + Multi) & Solution Images
            const snap = await db.collection('content').limit(500).get();
            const imageSample = [];
            const seenImgUrls = new Set();

            snap.forEach((doc) => {
                const d = doc.data() || {};
                const docPath = d.path || 'Unknown';
                if (d.type === 'material' || d.type === 'pdf' || d.fileUrl) {
                    checkedCount++;
                    const u = String(d.fileUrl || '').trim();
                    if (!u || !/^https?:\/\/[^\s]+/i.test(u)) {
                        issues.push({ kind: 'PDF Link', title: d.title || doc.id, detail: `Invalid or empty URL (${u || 'blank'}) in ${docPath}` });
                    } else if (/^http:\/\//i.test(u)) {
                        issues.push({ kind: 'Insecure HTTP PDF', title: d.title || doc.id, detail: `Switch to https:// to prevent browser blocking: ${u}` });
                    }
                }

                const mediaUrls = [d.imageUrl, d.questionImageUrl, d.diagramUrl, d.explanationImageUrl].filter(Boolean);
                if (Array.isArray(d.diagrams)) {
                    d.diagrams.forEach((dg) => { if (dg && dg.url) mediaUrls.push(dg.url); });
                }

                mediaUrls.forEach((imgUrl) => {
                    checkedCount++;
                    const u = String(imgUrl).trim();
                    if (!/^https?:\/\/[^\s]+/i.test(u)) {
                        issues.push({ kind: 'Media URL', title: doc.id, detail: `Malformed image URL in ${docPath}` });
                    } else if (/^http:\/\//i.test(u)) {
                        issues.push({ kind: 'Insecure HTTP Image', title: doc.id, detail: `Use https:// in ${docPath}: ${u}` });
                    } else if (!seenImgUrls.has(u) && imageSample.length < 30) {
                        seenImgUrls.add(u);
                        imageSample.push({ id: doc.id, path: docPath, url: u });
                    }
                });
            });

            // 3. Live Cross-Origin Image Probe (up to 30 unique uploaded media URLs)
            const probeImage = (entry) => new Promise((resolve) => {
                const img = new Image();
                let settled = false;
                const finish = (ok) => {
                    if (settled) return;
                    settled = true;
                    resolve({ entry, ok });
                };
                const timer = setTimeout(() => finish(true), 6000);
                img.onload = () => { clearTimeout(timer); finish(true); };
                img.onerror = () => { clearTimeout(timer); finish(false); };
                img.src = entry.url;
            });

            const probeResults = await Promise.all(imageSample.map(probeImage));
            probeResults.forEach((r) => {
                if (!r.ok) {
                    issues.push({ kind: 'Broken Image', title: r.entry.id, detail: `Image failed to load in ${r.entry.path}: ${r.entry.url}` });
                }
            });

            // Persist audit summary to settings/health_meta for Mission Control
            await db.collection('settings').doc('health_meta').set({
                lastLinkAuditMs: Date.now(),
                brokenLinksCount: issues.length,
                checkedLinksCount: checkedCount,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });

            if (window.McqsAdminOS && typeof window.McqsAdminOS.invalidateTelemetry === 'function') {
                window.McqsAdminOS.invalidateTelemetry();
            }

            if (statusEl) {
                statusEl.innerHTML = issues.length === 0
                    ? `✅ <b style="color:#10b981;">All Clear!</b> Audited <b>${checkedCount}</b> links &amp; assets — <b>0 broken items found</b>.`
                    : `⚠️ <b style="color:#ef4444;">Found ${issues.length} broken link / asset issue${issues.length === 1 ? '' : 's'}</b> across ${checkedCount} checked items.`;
            }

            if (listEl) {
                listEl.innerHTML = issues.length === 0 ? '' : issues.slice(0, 30).map((iss) => `
                    <div style="background:#141824; border:1px solid rgba(239,68,68,0.4); border-left:4px solid #ef4444; border-radius:8px; padding:9px 12px; margin-bottom:7px; font-size:12px;">
                        <b style="color:#f87171;">[${_esc(iss.kind)}]</b> <span style="color:#fff; font-weight:700;">${_esc(iss.title)}</span>
                        <div style="color:#94a3b8; margin-top:3px; word-break:break-all;">${_esc(iss.detail)}</div>
                    </div>
                `).join('');
            }
            if (typeof showNotification === 'function') {
                showNotification(issues.length === 0 ? '✅ Link audit passed with 0 broken items!' : `⚠️ Link audit found ${issues.length} issue(s).`);
            }
        } catch (err) {
            if (statusEl) statusEl.innerHTML = `❌ <span style="color:#f87171;">Audit Error: ${_esc(err.message)}</span>`;
        } finally {
            if (btn) { btn.disabled = false; btn.innerText = '🔎 Run Link & Asset Audit Now'; }
        }
    }

    function mountForTab(activeTab) {
        if (activeTab === 'health') {
            loadObservabilityDashboard();
        }
    }

    window.McqsAdminObservability = {
        __version: 'P7.1.1',
        mountForTab,
        loadObservabilityDashboard,
        runBrokenLinkAudit
    };
})();