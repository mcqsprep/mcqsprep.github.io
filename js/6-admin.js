// ==========================================
// 10. SMART ADMIN PANEL, BULK CREATOR, PDF MANAGER, SIDEBAR & CUSTOM PRACTICE
// ==========================================
// ==========================================
// ADMIN LIFECYCLE EVENT & HOOK REGISTRY (Milestone P1 Part 3)
// Clean hooks: AdminHooks.beforeUpload / afterUpload / afterEdit /
//              onSelectorsBuilt / onPathChange / onFormClear
// ==========================================
window.AdminHooks = window.AdminHooks || (function createAdminHooksRegistry() {
    const channels = {
        beforeUpload: [],
        afterUpload: [],
        afterEdit: [],
        onSelectorsBuilt: [],
        onPathChange: [],
        onFormClear: []
    };

    function register(channel, handler) {
        if (typeof handler !== 'function') return () => {};
        if (!channels[channel]) channels[channel] = [];
        if (!channels[channel].includes(handler)) channels[channel].push(handler);
        return () => {
            channels[channel] = channels[channel].filter((fn) => fn !== handler);
        };
    }

    async function runAsync(channel, payload) {
        const list = channels[channel] || [];
        let current = payload;
        for (const fn of list) {
            const res = await fn(current);
            if (res === false) return { cancelled: true, payload: current };
            if (res !== undefined) current = res;
        }
        return { cancelled: false, payload: current };
    }

    function runSync(channel, payload) {
        const list = channels[channel] || [];
        for (const fn of list) {
            try { fn(payload); } catch (e) { console.warn(`[AdminHooks:${channel}]`, e); }
        }
    }

    return {
        __version: 'P1.3.0',
        register,
        runAsync,
        runSync,
        beforeUpload: (fn) => register('beforeUpload', fn),
        afterUpload: (fn) => register('afterUpload', fn),
        afterEdit: (fn) => register('afterEdit', fn),
        onSelectorsBuilt: (fn) => register('onSelectorsBuilt', fn),
        onPathChange: (fn) => register('onPathChange', fn),
        onFormClear: (fn) => register('onFormClear', fn)
    };
})();

let adminCurrentTab = 'mission';

let _adminOsLoadPromise = null;
async function resolveAdminWorkspaceRole() {
    if (typeof window.isCurrentUserAdmin === 'function' && window.isCurrentUserAdmin()) {
        window.__mcqsAdminRole = 'admin';
        return 'admin';
    }
    const u = (typeof auth !== 'undefined' && auth.currentUser) || null;
    if (!u) {
        window.__mcqsAdminRole = 'none';
        return 'none';
    }
    try {
        const snap = await db.collection('settings').doc('contributor_roles').get();
        const uids = (snap.exists && Array.isArray(snap.data()?.uids)) ? snap.data().uids : [];
        if (uids.includes(u.uid)) {
            window.__mcqsAdminRole = 'contributor';
            return 'contributor';
        }
    } catch (e) {}
    window.__mcqsAdminRole = 'none';
    return 'none';
}

function ensureAdminOsLoaded() {
    if (window.McqsAdminOS && window.McqsAdminOSPro && window.McqsAdminOSTurbo && window.McqsAdminOSIntel && window.McqsAdminStudio2050 && window.McqsAdminIngestion && window.McqsAdminArchetypes && window.McqsAdminBlueprint && window.McqsAdminLifecycle && window.McqsAdminPaperAssembler && window.McqsAdminMasterSync && window.McqsAdminObservability) {
        return Promise.resolve(true);
    }
    if (_adminOsLoadPromise) return _adminOsLoadPromise;
    const ver = typeof _getAppBundleVersion === 'function' ? _getAppBundleVersion() : '155';
    const loadOne = (src) => new Promise((resolve) => {
        const s = document.createElement('script');
        s.src = typeof _resolveLazyAssetUrl === 'function'
            ? _resolveLazyAssetUrl(src)
            : `${src}?v=${encodeURIComponent(ver)}`;
        s.async = true;
        s.onload = () => resolve(true);
        s.onerror = () => resolve(false);
        document.body.appendChild(s);
    });
    _adminOsLoadPromise = Promise.all([
        window.McqsAdminOS ? Promise.resolve(true) : loadOne('/js/18-admin-os.js'),
        window.McqsAdminOSPro ? Promise.resolve(true) : loadOne('/js/19-admin-os-pro.js'),
        window.McqsAdminOSTurbo ? Promise.resolve(true) : loadOne('/js/20-admin-os-turbo.js'),
        window.McqsAdminOSIntel ? Promise.resolve(true) : loadOne('/js/21-admin-os-intel.js'),
        window.McqsAdminStudio2050 ? Promise.resolve(true) : loadOne('/js/22-admin-studio-2050.js'),
        window.McqsAdminIngestion ? Promise.resolve(true) : loadOne('/js/23-admin-ingestion.js'),
        window.McqsAdminArchetypes ? Promise.resolve(true) : loadOne('/js/24-admin-archetypes.js'),
        window.McqsAdminBlueprint ? Promise.resolve(true) : loadOne('/js/25-admin-blueprint.js'),
        window.McqsAdminLifecycle ? Promise.resolve(true) : loadOne('/js/26-admin-lifecycle.js'),
        window.McqsAdminPaperAssembler ? Promise.resolve(true) : loadOne('/js/27-admin-paper-assembler.js'),
        window.McqsAdminMasterSync ? Promise.resolve(true) : loadOne('/js/28-admin-master-sync.js'),
        window.McqsAdminObservability ? Promise.resolve(true) : loadOne('/js/29-admin-observability.js')
    ]).then(() => true);
    return _adminOsLoadPromise;
}
let adminNewTopicPath = [];
let adminMultiTargetChildren = [];
let adminSelectedPath = [];
let adminManageSelectedPath = [];
let adminManageContentTypeFilter = 'ALL'; // 'ALL' | 'mcq' | 'material'

// Folder Split Mode: 'LINE' (Default: keeps commas inside single topic names like "Art, Culture & Heritage") | 'COMMA'
let adminFolderSplitMode = 'LINE';

// State for Edit / Delete Topics Filter & Bulk Actions
let adminTopicFilterPath = [];
let adminTopicScopeFilter = 'ALL'; // 'ALL' | 'MAIN' | 'SUB'
let adminTopicTypeFilter = 'ALL';  // 'ALL' | 'both' | 'mcq' | 'pdf'
let unifiedAdminTopics = [];
let adminBulkSelectedPaths = new Set();

// State for Manual Quick Links & Essential Practice Manager
let adminSidebarPickPath = [];

// State for Manual Custom Practice (Subjects & Chapters) Manager
let adminCpSelectedExam = '';
let adminCpSubjectPickPath = [];
let adminCpTargetSubjectPath = '';
let adminCpChapterPickPath = [];

let lastManageDoc = null;
let isFetchingManageContent = false;

// Patch STUDY_ICON_RULES so "Art", "Art, Culture & Heritage", and "Art, Heritage & Culture" get 🎭 instead of 🏥
(function patchArtAndCultureIconRule() {
    if (typeof STUDY_ICON_RULES === 'undefined' || !Array.isArray(STUDY_ICON_RULES)) return;
    STUDY_ICON_RULES.forEach(rule => {
        if (rule.i === "🏥" && Array.isArray(rule.keys)) {
            rule.keys = rule.keys.map(k => k === "art" ? "assisted reproductive technology" : k);
        }
        if (rule.i === "🎭" && Array.isArray(rule.keys)) {
            ["art", "culture", "heritage", "art culture", "art heritage", "culture heritage"].forEach(k => {
                if (!rule.keys.includes(k)) rule.keys.unshift(k);
            });
        }
    });
})();

const adminStyles = `
<style>
    .admin-nav-pills {
        display: flex;
        gap: 10px;
        overflow-x: auto;
        padding-bottom: 14px;
        margin-bottom: 25px;
        scrollbar-width: thin;
        scrollbar-color: #fdb813 #12121a;
    }
    .admin-nav-pills::-webkit-scrollbar { height: 8px; display: block; }
    .admin-nav-pills::-webkit-scrollbar-track { background: #12121a; border-radius: 10px; border: 1px solid #2b2b36; }
    .admin-nav-pills::-webkit-scrollbar-thumb { background: linear-gradient(90deg, #fdb813, #f97316); border-radius: 10px; box-shadow: 0 0 10px rgba(253, 184, 19, 0.45); cursor: pointer; }
    .admin-nav-pills::-webkit-scrollbar-thumb:hover { background: #fdb813; }

    .admin-pill { background: #1c1c24; border: 1px solid #2b2b36; color: #9e9ea7; padding: 10px 18px; border-radius: 30px; cursor: pointer; white-space: nowrap; font-size: 13.5px; font-weight: 600; transition: all 0.2s ease; display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
    .admin-pill:hover { background: #252530; color: #fff; border-color: #444; }
    .admin-pill.active { background: rgba(253, 184, 19, 0.15); border-color: #fdb813; color: #fdb813; box-shadow: 0 0 12px rgba(253,184,19,0.2); }
    
    .admin-panel-card { background: #17171e; border: 1px solid #2b2b36; border-radius: 16px; padding: 25px; margin-bottom: 25px; box-shadow: 0 10px 30px rgba(0,0,0,0.3); }
    .admin-section-header { font-size: 18px; color: #fff; margin-top: 0; margin-bottom: 20px; display: flex; align-items: center; gap: 10px; border-bottom: 1px solid #2b2b36; padding-bottom: 15px; font-weight: 600; }
    
    .admin-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
    .admin-label { display: block; color: #9e9ea7; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px; }
    
    .admin-checkbox-group { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 20px; }
    .admin-cb-label { flex: 1; min-width: 60px; background: #23232c; border: 1px solid #2b2b36; text-align: center; padding: 12px; border-radius: 10px; cursor: pointer; color: #fff; font-size: 16px; font-weight: bold; transition: 0.2s; display: flex; align-items: center; justify-content: center; gap: 8px; }
    .admin-cb-label:hover { border-color: #555; background: #2a2a35; }
    .admin-cb-label:has(input:checked) { background: rgba(76, 175, 80, 0.15); border-color: #4CAF50; color: #4CAF50; }
    .admin-cb-label input { display: none; }

    .admin-preset-bar { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; }
    .admin-preset-chip { background: rgba(253, 184, 19, 0.1); border: 1px solid rgba(253, 184, 19, 0.35); color: #fdb813; padding: 6px 12px; border-radius: 20px; font-size: 11.5px; font-weight: 700; cursor: pointer; transition: 0.2s; display: inline-flex; align-items: center; gap: 5px; }
    .admin-preset-chip:hover { background: rgba(253, 184, 19, 0.22); transform: translateY(-1px); box-shadow: 0 2px 10px rgba(253,184,19,0.2); }

    .admin-split-mode-toggle { display: inline-flex; background: #111420; border: 1px solid #2b354f; border-radius: 8px; padding: 3px; gap: 4px; }
    .admin-split-mode-btn { border: none; background: transparent; color: #94a3b8; padding: 4px 10px; border-radius: 6px; font-size: 11px; font-weight: 700; cursor: pointer; transition: 0.15s; }
    .admin-split-mode-btn.active { background: rgba(253, 184, 19, 0.2); color: #fdb813; border: 1px solid rgba(253, 184, 19, 0.45); }

    .admin-multi-target-box { background: #111420; border: 1px solid #2b354f; border-radius: 12px; padding: 14px 16px; margin-top: 14px; margin-bottom: 18px; }
    .admin-multi-target-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 8px; max-height: 210px; overflow-y: auto; padding-top: 8px; }
    .admin-target-item { display: flex; align-items: center; gap: 8px; background: #181d2f; border: 1px solid #2b354f; padding: 8px 11px; border-radius: 8px; cursor: pointer; font-size: 12.5px; color: #d1d5db; font-weight: 600; user-select: none; transition: 0.15s; }
    .admin-target-item:hover { border-color: #fdb813; color: #fff; }
    .admin-target-item.checked { background: rgba(253, 184, 19, 0.15); border-color: #fdb813; color: #fff; box-shadow: 0 0 10px rgba(253,184,19,0.18); }
    .admin-target-item input { accent-color: #fdb813; width: 15px; height: 15px; margin: 0; cursor: pointer; flex-shrink: 0; }

    .admin-scope-bar { display: flex; gap: 8px; flex-wrap: wrap; background: #111117; padding: 6px; border-radius: 12px; border: 1px solid #2b2b36; }
    .admin-scope-btn { flex: 1; min-width: 130px; padding: 10px 14px; border-radius: 8px; border: none; background: transparent; color: #9e9ea7; font-size: 13px; font-weight: 700; cursor: pointer; transition: 0.2s; text-align: center; }
    .admin-scope-btn:hover { color: #fff; }
    .admin-scope-btn.active { background: var(--primary-yellow); color: #000; box-shadow: 0 2px 10px rgba(253,184,19,0.3); }

    .admin-topic-group-header { display: flex; justify-content: space-between; align-items: center; padding: 12px 18px; background: rgba(253, 184, 19, 0.08); border: 1px solid rgba(253,184,19,0.25); border-left: 4px solid var(--primary-yellow); border-radius: 10px; margin: 22px 0 14px 0; font-size: 15px; font-weight: 700; color: #fff; }
    .admin-topic-group-count { font-size: 12px; background: rgba(255,255,255,0.08); color: var(--primary-yellow); padding: 4px 12px; border-radius: 20px; font-weight: 700; }

    .admin-bulk-toolbar { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; background: linear-gradient(135deg, rgba(253,184,19,0.12), rgba(56,189,248,0.1)); border: 1px solid rgba(253,184,19,0.4); padding: 12px 18px; border-radius: 12px; margin-bottom: 16px; }

    .admin-chip-list { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
    .admin-chap-chip { display: inline-flex; align-items: center; gap: 8px; background: #121829; border: 1px solid #2b3954; color: #e2e8f0; padding: 6px 12px; border-radius: 8px; font-size: 12.5px; font-weight: 600; }
    .admin-chap-chip button { background: rgba(239,68,68,0.18); border: none; color: #ef4444; width: 20px; height: 20px; border-radius: 50%; cursor: pointer; font-size: 11px; font-weight: bold; display: inline-flex; align-items: center; justify-content: center; }
    .admin-chap-chip button:hover { background: #ef4444; color: #fff; }
    
    @media (max-width: 768px) { 
        .admin-grid-2 { grid-template-columns: 1fr; gap: 15px; } 
        .admin-panel-card { padding: 18px; }
    }
</style>
`;

function waitForFirebaseAuthUser(timeoutMs = 2500) {
    return new Promise((resolve) => {
        if (typeof auth !== 'undefined' && auth.currentUser) {
            resolve(auth.currentUser);
            return;
        }
        let settled = false;
        const done = (user) => {
            if (settled) return;
            settled = true;
            if (unsub) unsub();
            resolve(user || null);
        };
        const timer = setTimeout(() => done(auth?.currentUser || null), timeoutMs);
        const unsub = (typeof auth !== 'undefined')
            ? auth.onAuthStateChanged((u) => { clearTimeout(timer); done(u); })
            : null;
    });
}

async function _renderAdminLogin() {
    document.getElementById('breadcrumb-text').innerText = "Security / Admin Access";

    if (typeof window.isCurrentUserAdmin === 'function' && window.isCurrentUserAdmin()) {
        window.location.hash = '#/admin-panel';
        return;
    }

    if (typeof auth !== 'undefined' && !auth.currentUser) {
        await waitForFirebaseAuthUser(1800);
    }
    const roleCheck = await resolveAdminWorkspaceRole();
    if (roleCheck === 'admin' || roleCheck === 'contributor') {
        if (roleCheck === 'contributor') adminCurrentTab = 'upload';
        window.location.hash = '#/admin-panel';
        return;
    }

    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) || window.currentUser || null;
    const isSignedInNonAdmin = Boolean(activeUser && !window.isCurrentUserAdmin());

    document.getElementById('dynamic-content').innerHTML = `
    <div class="card page-transition" style="max-width: 430px; margin: 40px auto; text-align: center; padding: 36px 22px; border-top: 4px solid var(--primary-yellow);">
        <div style="font-size: 42px; margin-bottom: 12px;">${isSignedInNonAdmin ? '⛔' : '🔐'}</div>
        <h2 style="margin-top: 0;">${isSignedInNonAdmin ? 'Admin Access Denied' : 'Admin Authentication'}</h2>
        ${isSignedInNonAdmin
            ? `<p style="color: var(--text-muted); margin-bottom: 18px; font-size: 13.5px; line-height: 1.6;">
                   Signed in as <b style="color:#fff;">${window.escapeHtml(activeUser.email || 'Unknown')}</b>, which is not authorized as an Admin.<br>
                   Sign out and sign in with your verified Admin Google account.
               </p>
               <div style="display:flex; flex-direction:column; gap:10px; max-width:300px; margin:0 auto;">
                   <button id="loginBtn" class="btn-exam btn-yellow-glow" onclick="switchToAdminGoogleAccount()" style="width:100%; font-size:14.5px;">🔄 Switch Google Account</button>
                   <button class="btn-exam" onclick="goHome()" style="width:100%; background:#1c1c24; border:1px solid #333;">🏠 Return Home</button>
               </div>`
            : `<p style="color: var(--text-muted); margin-bottom: 24px; font-size: 13.5px; line-height: 1.6;">
                   Admin access is protected by Firebase Authentication &amp; Firestore Security Rules. Sign in with your authorized Admin Google account.
               </p>
               <button id="loginBtn" class="btn-exam btn-yellow-glow" onclick="verifyAdmin()" style="width: 100%; max-width: 300px; font-size: 15px; display:inline-flex; align-items:center; justify-content:center; gap:10px;">
                   <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="G" style="width:18px; background:#fff; border-radius:50%; padding:2px;">
                   <span>Sign In as Admin</span>
               </button>`
        }
    </div>`;
}

async function verifyAdmin() {
    const btn = document.getElementById('loginBtn');
    if (btn) { btn.innerText = "Verifying with Firebase Auth..."; btn.disabled = true; }
    try {
        let user = (typeof auth !== 'undefined' && auth.currentUser) || null;
        if (!user) {
            if (typeof window.performGoogleSignIn === 'function') {
                user = await window.performGoogleSignIn();
            } else {
                const cred = await auth.signInWithPopup(provider);
                user = cred.user;
            }
        }
        if (!user) {
            if (btn) { btn.innerText = "Sign In as Admin"; btn.disabled = false; }
            return;
        }
        await user.getIdToken(true).catch(() => {});
        const verifiedRole = await resolveAdminWorkspaceRole();
        if (verifiedRole === 'admin' || verifiedRole === 'contributor') {
            if (verifiedRole === 'contributor') adminCurrentTab = 'upload';
            window.location.hash = '#/admin-panel';
            showNotification(verifiedRole === 'admin' ? "✅ Verified Admin Access Granted" : "🎓 Faculty Contributor Access Granted (Drafts Mode)");
        } else {
            showNotification("⛔ Access Denied: This Google account is not an Admin.");
            _renderAdminLogin();
        }
    } catch (e) {
        showNotification("❌ Auth Error: " + e.message);
        if (btn) { btn.innerText = "Sign In as Admin"; btn.disabled = false; }
    }
}

async function switchToAdminGoogleAccount() {
    try {
        await auth.signOut();
        const user = typeof window.performGoogleSignIn === 'function'
            ? await window.performGoogleSignIn()
            : (await auth.signInWithPopup(provider)).user;
        if (!user) return;
        await user.getIdToken(true).catch(() => {});
        if (window.isCurrentUserAdmin()) {
            window.location.hash = '#/admin-panel';
            showNotification("✅ Verified Admin Access Granted");
        } else {
            showNotification("⛔ Access Denied: Not an Admin account.");
            _renderAdminLogin();
        }
    } catch (e) {
        showNotification("❌ Auth Error: " + e.message);
    }
}

function logoutAdmin() {
    sessionStorage.removeItem('admin_verified');
    showNotification("🔒 Exited Admin Workspace");
    goHome();
}

function setAdminFolderSplitMode(mode) {
    adminFolderSplitMode = (mode === 'COMMA') ? 'COMMA' : 'LINE';
    const btnLine = document.getElementById('splitModeBtnLine');
    const btnComma = document.getElementById('splitModeBtnComma');
    const tipEl = document.getElementById('folderSplitModeTip');
    if (btnLine) btnLine.classList.toggle('active', adminFolderSplitMode === 'LINE');
    if (btnComma) btnComma.classList.toggle('active', adminFolderSplitMode === 'COMMA');
    if (tipEl) {
        tipEl.innerText = adminFolderSplitMode === 'LINE'
            ? '*Commas stay inside your topic name (e.g. "Art, Culture & Heritage" stays 1 folder). Press Enter (new line) or use ; to add multiple folders!'
            : '*Comma Batch Mode: Splits on commas, while still keeping "X, Y & Z" titles (like "Art, Culture & Heritage") together!';
    }
    updateLiveAutoIconPreview();
}

function parseFolderNamesList(rawInput) {
    if (!rawInput) return [];
    let lines = rawInput.split(/[\r\n;]+/).map(s => s.trim()).filter(Boolean);
    if (adminFolderSplitMode !== 'COMMA') {
        return lines;
    }

    let finalNames = [];
    lines.forEach(line => {
        if (/,\s*[^,]+(?:\s+and\s+|\s*&\s*)/i.test(line)) {
            finalNames.push(line);
        } else {
            line.split(',').map(s => s.trim()).filter(Boolean).forEach(part => finalNames.push(part));
        }
    });
    return finalNames;
}

function setCreateTopicIconMode(mode) {
    const customOverride = document.getElementById('newFolderIcon');
    if (!customOverride) return;
    if (mode === 'AUTO') {
        customOverride.value = '';
    } else if (mode === 'NONE') {
        customOverride.value = 'NONE';
    }
    updateLiveAutoIconPreview();
}

function updateLiveAutoIconPreview() {
    const nameInput = document.getElementById('newFolderName');
    const typeSelect = document.getElementById('newFolderType');
    const customOverride = document.getElementById('newFolderIcon');
    const previewBox = document.getElementById('autoIconPreviewBadge');
    const previewText = document.getElementById('autoIconPreviewName');
    if (!previewBox) return;

    // Automatically upgrade the pink-circled #newFolderIcon input so it accepts any pasted multi-byte emoji/icon + adds Auto & No-Icon buttons
    if (customOverride && !customOverride.dataset.upgraded) {
        customOverride.dataset.upgraded = 'true';
        customOverride.removeAttribute('maxlength');
        customOverride.setAttribute('maxlength', '16');
        customOverride.placeholder = 'Paste Icon';
        customOverride.style.width = '92px';
        customOverride.style.fontSize = '15px';
        customOverride.style.borderColor = '#fdb813';

        const btnWrap = document.createElement('div');
        btnWrap.style.cssText = 'display:flex; flex-direction:column; gap:4px; flex-shrink:0;';
        btnWrap.innerHTML = `
            <button type="button" onclick="setCreateTopicIconMode('AUTO')" style="background:rgba(56,189,248,0.15); color:#38bdf8; border:1px solid rgba(56,189,248,0.4); border-radius:6px; padding:3px 8px; font-size:10.5px; font-weight:700; cursor:pointer;">✨ Auto</button>
            <button type="button" onclick="setCreateTopicIconMode('NONE')" style="background:rgba(239,68,68,0.15); color:#ef4444; border:1px solid rgba(239,68,68,0.4); border-radius:6px; padding:3px 8px; font-size:10.5px; font-weight:700; cursor:pointer;">🚫 No Icon</button>
        `;
        customOverride.parentNode.appendChild(btnWrap);
    }

    let rawName = nameInput ? nameInput.value.trim() : "";
    let namesArr = parseFolderNamesList(rawName);
    let folderType = typeSelect ? typeSelect.value : "both";
    let manualEmoji = customOverride ? customOverride.value.trim() : "";
    let isNoIcon = manualEmoji.toUpperCase() === "NONE";

    let sampleName = namesArr[0] || "New Study Topic";
    let fallbackIcon = folderType === 'pdf' ? '📄' : (folderType === 'mcq' ? '📝' : '📘');
    let parentCtx = adminNewTopicPath.join(' > ');
    let theme = typeof getAutoTopicTheme === 'function'
        ? getAutoTopicTheme(sampleName, manualEmoji || null, 0, null, fallbackIcon, null, parentCtx)
        : { i: manualEmoji || fallbackIcon, c: '#fdb813', bg: 'rgba(253,184,19,0.16)', border: 'rgba(253,184,19,0.6)', glow: 'rgba(253,184,19,0.28)' };

    previewBox.style.background = theme.bg;
    previewBox.style.color = theme.c;
    previewBox.style.borderColor = theme.border;
    previewBox.style.boxShadow = `0 0 14px ${theme.glow}`;
    previewBox.innerText = isNoIcon ? "🚫" : theme.i;

    let modeLabel = isNoIcon
        ? 'No Icon Mode'
        : (manualEmoji ? 'Custom Pasted Icon' : 'Auto-assigned');

    if (previewText) {
        if (namesArr.length === 0) {
            previewText.innerHTML = manualEmoji
                ? `<b style="color:${theme.c};">${isNoIcon ? '🚫 No Icon' : manualEmoji}</b> <span style="color:#38bdf8; font-size:11px;">(${modeLabel} active — type folder name)</span>`
                : `<span style="color:#aaa;">Type folder name(s) or paste any icon in the box on the right!</span>`;
        } else if (namesArr.length === 1) {
            let shownIcon = isNoIcon ? '' : `${theme.i} `;
            previewText.innerHTML = `<b style="color:${theme.c};">${shownIcon}${namesArr[0].replace(/^\d+\.\s*/, '')}</b> <span style="color:#888; font-size:11px;">(1 Folder • ${modeLabel})</span>`;
        } else {
            let usedIcons = new Set();
            let usedColors = new Set();
            let previewChips = namesArr.slice(0, 6).map((n, idx) => {
                let t = typeof getAutoTopicTheme === 'function'
                    ? getAutoTopicTheme(n, manualEmoji || null, idx, usedColors, fallbackIcon, usedIcons, parentCtx)
                    : theme;
                let chipIcon = t.i === "NONE" ? '' : `${t.i} `;
                return `<span style="display:inline-flex; align-items:center; gap:4px; background:${t.bg}; color:${t.c}; border:1px solid ${t.border}; padding:2px 8px; border-radius:6px; font-size:11.5px; font-weight:700; margin:2px;">${chipIcon}${n.replace(/^\d+\.\s*/, '')}</span>`;
            }).join('');
            let extra = namesArr.length > 6 ? `<span style="font-size:11px; color:#aaa; margin-left:4px;">+${namesArr.length - 6} more</span>` : '';
            previewText.innerHTML = `<div style="font-size:11px; color:var(--primary-yellow); font-weight:700; margin-bottom:4px;">⚡ Batch Mode: Creating ${namesArr.length} Folders (${modeLabel})</div><div>${previewChips}${extra}</div>`;
        }
    }
}

function applyFolderPreset(presetType) {
    const nameInput = document.getElementById('newFolderName');
    const typeSelect = document.getElementById('newFolderType');
    if (!nameInput) return;

    if (presetType === 'DIFF_4') {
        nameInput.value = ["Easy", "Medium", "Hard", "Mixed"].join('\n');
        if (typeSelect) typeSelect.value = "mcq";
    } else if (presetType === 'DIFF_3') {
        nameInput.value = ["Easy", "Medium", "Hard"].join('\n');
        if (typeSelect) typeSelect.value = "mcq";
    } else if (presetType === 'NEET_SUBJ') {
        nameInput.value = ["Botany", "Zoology", "Physics", "Organic Chemistry", "Physical Chemistry", "Inorganic Chemistry"].join('\n');
        if (typeSelect) typeSelect.value = "both";
    } else if (presetType === 'JEE_SUBJ') {
        nameInput.value = ["Physics", "Mathematics", "Organic Chemistry", "Physical Chemistry", "Inorganic Chemistry"].join('\n');
        if (typeSelect) typeSelect.value = "both";
    } else if (presetType === 'EXAM_SECTIONS') {
        nameInput.value = ["NCERT Book", "PYQs", "Practice Paper", "MCQs Practice", "Mock Test"].join('\n');
        if (typeSelect) typeSelect.value = "both";
    } else if (presetType === 'AUTO_NUM') {
        let list = parseFolderNamesList(nameInput.value);
        if (list.length === 0) {
            showNotification("⚠️ Type or paste folder names (one per line) first.");
            return;
        }
        nameInput.value = list.map((name, i) => {
            let clean = name.replace(/^\d+\.\s*/, '');
            return `${String(i + 1).padStart(2, '0')}. ${clean}`;
        }).join('\n');
    }
    updateLiveAutoIconPreview();
}

// parseQuickPasteMCQ is defined once below with full single + bulk + match-table detection

async function _renderAdminPanel() {
    const mcCheck = document.getElementById('dynamic-content');
    let activeRole = await resolveAdminWorkspaceRole();
    if (activeRole === 'none') {
        if (mcCheck) {
            mcCheck.innerHTML = `<div class="card" style="text-align:center; padding:45px;"><p style="color:var(--primary-yellow); font-weight:700;">🔐 Verifying Admin / Faculty Credentials...</p></div>`;
        }
        await waitForFirebaseAuthUser(2500);
        activeRole = await resolveAdminWorkspaceRole();
        if (activeRole === 'none') {
            window.location.hash = '#/admin';
            return;
        }
    }
    if (activeRole === 'contributor' && !['upload', 'formula-sheets', 'flashcards', 'flash-verify'].includes(adminCurrentTab)) {
        adminCurrentTab = 'upload';
    }
    document.getElementById('breadcrumb-text').innerText = "Admin Workspace";
    
    const mc = document.getElementById('dynamic-content');
    if (!mc) return;

    await ensureAdminOsLoaded();
    const aosOpen = (window.McqsAdminOS && typeof window.McqsAdminOS.renderShellOpening === 'function')
        ? window.McqsAdminOS.renderShellOpening(adminCurrentTab)
        : `<div class="page-transition">`;
    const aosClose = (window.McqsAdminOS && typeof window.McqsAdminOS.renderShellClosing === 'function')
        ? window.McqsAdminOS.renderShellClosing()
        : `</div>`;

    mc.innerHTML = adminStyles + aosOpen + `
            
           <!-- 1. UPLOAD TAB -->
            <div id="admin-upload-view" style="display:${adminCurrentTab === 'upload' ? 'block' : 'none'};">
                <div class="admin-panel-card">
                    <h3 class="admin-section-header"><span>🎯</span> 1. Select Target Destination</h3>
                    <div id="dynamic-path-selectors" style="display:flex; gap:15px; flex-wrap:wrap;"></div>
                    <div id="upload-path-display" style="margin-top:15px; font-size:14px; background: rgba(76, 175, 80, 0.1); border: 1px solid rgba(76, 175, 80, 0.3); padding: 12px; border-radius: 8px; color:var(--correct-green); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                        <div><b>Uploading To:</b> <span id="upload-path-text" style="color:white;">None</span></div>
                        <button type="button" class="btn-exam" onclick="jumpToUploadedFolderLive()" style="background:#1c1c24; border:1px solid rgba(76,175,80,0.5); color:var(--correct-green); padding:5px 12px; font-size:11.5px;">👁️ View This Folder Live &rarr;</button>
                    </div>
                </div>
                
                <div id="upload-form-area" style="display:none;">
                    <!-- 🎲 AUTO-GENERATE MIXED LEVEL QUESTIONS PANEL -->
                    <div class="admin-panel-card" style="border-color:rgba(168,85,247,0.45); background:linear-gradient(145deg, rgba(168,85,247,0.06), rgba(23,23,30,0.98));">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; border-bottom:1px solid rgba(168,85,247,0.25); padding-bottom:12px; margin-bottom:16px;">
                            <div>
                                <h3 style="margin:0; font-size:17px; color:#c084fc; display:flex; align-items:center; gap:8px;">🎲 Auto-Generate "Mixed" Level Questions (Randomly Shuffled)</h3>
                                <span style="font-size:12px; color:var(--text-muted);">Automatically pull questions from <b>Easy</b>, <b>Medium</b> &amp; <b>Hard</b> of this subtopic and combine them in true random order (never serially arranged).</span>
                            </div>
                            <button type="button" class="btn-exam" onclick="refreshAutoMixAvailableCounts()" style="background:#1c1c24; border:1px solid #c084fc; color:#c084fc; padding:6px 12px; font-size:11.5px;">🔄 Check Available Counts</button>
                        </div>

                        <div id="autoMixSubtopicStatusBar" style="background:#111522; border:1px solid #2b354f; border-radius:10px; padding:10px 14px; margin-bottom:14px; font-size:12.5px; color:#cbd5e1; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                            <div><b>Target Subtopic:</b> <span id="autoMixDetectedSubtopicText" style="color:var(--primary-yellow);">Detecting...</span></div>
                            <div id="autoMixLiveCountsBadges" style="display:flex; gap:8px; flex-wrap:wrap;"></div>
                        </div>

                        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:12px; margin-bottom:14px;">
                            <div style="background:#121624; border:1px solid rgba(16,185,129,0.35); border-left:4px solid #10b981; padding:10px 12px; border-radius:10px;">
                                <label class="admin-label" style="color:#10b981; margin-bottom:6px;">🟢 From Easy Level</label>
                                <input type="number" id="autoMixEasyCount" class="input-field" value="10" min="0" max="200" style="margin-bottom:0; padding:8px 10px; font-size:14px; font-weight:700;">
                            </div>
                            <div style="background:#121624; border:1px solid rgba(234,179,8,0.35); border-left:4px solid #eab308; padding:10px 12px; border-radius:10px;">
                                <label class="admin-label" style="color:#eab308; margin-bottom:6px;">🟡 From Medium Level</label>
                                <input type="number" id="autoMixMediumCount" class="input-field" value="10" min="0" max="200" style="margin-bottom:0; padding:8px 10px; font-size:14px; font-weight:700;">
                            </div>
                            <div style="background:#121624; border:1px solid rgba(244,63,94,0.35); border-left:4px solid #f43f5e; padding:10px 12px; border-radius:10px;">
                                <label class="admin-label" style="color:#f43f5e; margin-bottom:6px;">🔴 From Hard Level</label>
                                <input type="number" id="autoMixHardCount" class="input-field" value="10" min="0" max="200" style="margin-bottom:0; padding:8px 10px; font-size:14px; font-weight:700;">
                            </div>
                        </div>

                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                            <label style="display:flex; align-items:center; gap:8px; cursor:pointer; font-size:12.5px; color:#cbd5e1; user-select:none;">
                                <input type="checkbox" id="autoMixReplaceExisting" checked style="accent-color:#c084fc; width:16px; height:16px; cursor:pointer;">
                                <span>Replace previous Mixed questions in this subtopic (prevents duplicates)</span>
                            </label>
                            <button type="button" id="btnRunAutoMix" class="btn-exam btn-yellow-glow" onclick="generateAutoMixedQuestionsForSubtopic()" style="background:linear-gradient(135deg, #a855f7, #ec4899) !important; color:#fff !important; border:none !important; padding:10px 20px; font-size:13.5px; font-weight:800;">🎲 Auto-Combine &amp; Shuffle into Mixed Level</button>
                        </div>
                    </div>

                    <div class="admin-panel-card">
                        <h3 class="admin-section-header" style="justify-content: space-between; flex-wrap:wrap; gap:10px;">
                            <div style="display:flex; align-items:center; gap:10px;"><span>📝</span> 2. Draft Content</div>
                            <select id="admResourceType" class="input-field" onchange="toggleAdminFormType()" style="margin: 0; width: auto; min-width: 190px; padding: 7px 14px; font-weight:700; border-color:var(--primary-yellow);">
                                <option value="mcq">📝 MCQ Format</option>
                                <option value="pdf">📄 PDF / Study Material</option>
                            </select>
                        </h3>
                        
                        <div id="admin-mcq-form">
                            <!-- ⚡ SMART SINGLE & BULK MULTI-QUESTION AUTO-PARSER -->
                            <div style="background:linear-gradient(145deg, #111522, #151a2e); border:1.5px dashed rgba(253,184,19,0.55); border-radius:12px; padding:15px; margin-bottom:18px;">
                                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-wrap:wrap; gap:10px;">
                                    <div>
                                        <span style="font-size:13px; font-weight:800; color:var(--primary-yellow); display:flex; align-items:center; gap:6px;">⚡ 1-CLICK SINGLE &amp; BULK MULTI-QUESTION SMART PARSER</span>
                                        <span style="font-size:11.5px; color:#94a3b8;">Paste <b>1 question</b> OR <b>multiple questions at once</b>. Automatically detects &amp; fills the <b>Correct Option</b>, keeps <i>italics</i>/formulas, and lets you edit any question manually before saving!</span>
                                    </div>
                                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                                        <button type="button" class="btn-exam" onclick="parseQuickPasteMCQ('single')" style="background:rgba(56,189,248,0.15); color:#38bdf8; border:1px solid rgba(56,189,248,0.45); padding:7px 13px; font-size:12px; font-weight:700;">✨ Fill Single Form Below</button>
                                        <button type="button" class="btn-exam btn-yellow-glow" onclick="parseQuickPasteMCQ('bulk')" style="padding:7px 16px; font-size:12.5px; font-weight:800;">📚 Read &amp; Place Multiple Questions (Auto-Detect Answers)</button>
                                        <button type="button" class="btn-exam" onclick="document.getElementById('admSmartPasteInput').value=''; clearBulkStagedQueue();" style="background:rgba(239,68,68,0.12); color:#ef4444; border:1px solid rgba(239,68,68,0.35); padding:7px 11px; font-size:11.5px;">✕ Clear</button>
                                    </div>
                                </div>
                                <textarea id="admSmartPasteInput" class="input-field" style="min-height:105px; margin-bottom:0; font-size:13px; line-height:1.5;" placeholder="Paste 1 or multiple MCQs here (Q1... (A)... (B)... (C)... (D)... Correct Option: (C) Explanation: ...) and click '📚 Read & Place Multiple Questions'!"></textarea>

                                <!-- 📚 INTERACTIVE BULK STAGING, MANUAL EDITING & 1-CLICK UPLOAD QUEUE -->
                                <div id="admBulkStagingPanel" style="display:none; margin-top:16px; border-top:1px solid #2b3954; padding-top:16px;">
                                    <div style="background:#0b0f19; border:1px solid #2b3954; border-radius:10px; padding:12px 14px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; position:sticky; top:68px; z-index:40; box-shadow:0 10px 25px rgba(0,0,0,0.75);">
                                        <div id="admBulkQueueSummaryBadges" style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;"></div>
                                        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                                            <select id="admBulkGlobalDifficulty" class="input-field" onchange="applyBulkGlobalDifficulty(this.value)" style="margin:0; width:auto; padding:6px 10px; font-size:12px; font-weight:700; border-color:#38bdf8;">
                                                <option value="">🎯 Set All Difficulty...</option>
                                                <option value="Easy">🟢 Set All: Easy</option>
                                                <option value="Medium">🟡 Set All: Medium</option>
                                                <option value="Hard">🔴 Set All: Hard</option>
                                                <option value="Mixed">⚡ Set All: Mixed</option>
                                            </select>
                                            <button type="button" class="btn-exam" onclick="bulkAutoSplitAllStatements()" style="background:rgba(168,85,247,0.16); color:#c084fc; border:1px solid rgba(168,85,247,0.4); padding:6px 11px; font-size:11.5px; font-weight:700;">📑 Split All Statements</button>
                                            <button type="button" class="btn-exam" onclick="bulkAutoFormatAllChemistry()" style="background:rgba(16,185,129,0.15); color:#10b981; border:1px solid rgba(16,185,129,0.4); padding:6px 11px; font-size:11.5px; font-weight:700;">🪄 Format All Reactions</button>
                                            <button type="button" class="btn-exam" onclick="addBlankQuestionToBulkQueue()" style="background:#1e293b; color:#fff; border:1px solid #334155; padding:6px 11px; font-size:11.5px;">➕ Add Blank Question</button>
                                            <button type="button" id="btnUploadAllBulkMCQs" class="btn-exam btn-green-glow" onclick="uploadAllBulkStagedMCQs()" style="padding:8px 18px; font-size:13px; font-weight:800;">☁️ Upload All Questions Now</button>
                                        </div>
                                    </div>
                                    <div id="admBulkCardsList" style="display:flex; flex-direction:column; gap:16px;"></div>
                                </div>
                            </div>

                            <!-- 🧪 1-CLICK TEXT STYLE, LINE SPACING, CHEMICAL REACTION & MATH FORMULA BAR -->
                            <div style="background:#101626; border:1px solid #2b3954; border-radius:12px; padding:12px 14px; margin-bottom:16px;">
                                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
                                    <span style="font-size:11.5px; font-weight:800; color:#38bdf8; text-transform:uppercase;">✍️ Text Styles, Statement Line-Breaks, Reactions &amp; Math Toolbar (Works in Single Form &amp; Bulk Cards!)</span>
                                    <div style="display:flex; gap:6px; flex-wrap:wrap;">
                                        <button type="button" onclick="autoSeparateStatementsInActiveInput()" style="background:rgba(168,85,247,0.18); color:#c084fc; border:1px solid rgba(168,85,247,0.45); border-radius:6px; padding:4px 10px; font-size:11px; font-weight:700; cursor:pointer;" title="Automatically puts I., II., III., IV., Statement I/II, Assertion/Reason on separate lines">📑 Auto-Split Statements (I, II, III)</button>
                                        <button type="button" onclick="formatPlainChemistryToLatex()" style="background:rgba(16,185,129,0.15); color:#10b981; border:1px solid rgba(16,185,129,0.4); border-radius:6px; padding:4px 10px; font-size:11px; font-weight:700; cursor:pointer;" title="Automatically converts H2SO4, ->, <=>, ^2+ in active box into clean formulas">🪄 Auto-Format Reaction / Formula</button>
                                    </div>
                                </div>
                                <!-- Row 1: Text Styling & Line Spacing -->
                                <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:8px; padding-bottom:8px; border-bottom:1px solid rgba(255,255,255,0.08);">
                                    <button type="button" class="admin-preset-chip" style="color:#f472b6; border-color:rgba(244,114,182,0.45); background:rgba(244,114,182,0.12);" onclick="applyAdminTextStyleTag('i')" title="Shortcut: Ctrl+I"><i>𝐼 Italic</i></button>
                                    <button type="button" class="admin-preset-chip" style="color:#f472b6; border-color:rgba(244,114,182,0.45); background:rgba(244,114,182,0.12);" onclick="applyAdminTextStyleTag('b')" title="Shortcut: Ctrl+B"><b>𝐁 Bold</b></button>
                                    <button type="button" class="admin-preset-chip" style="color:#f472b6; border-color:rgba(244,114,182,0.45); background:rgba(244,114,182,0.12);" onclick="applyAdminTextStyleTag('u')" title="Shortcut: Ctrl+U"><u>U Underline</u></button>
                                    <button type="button" class="admin-preset-chip" style="color:#f472b6; border-color:rgba(244,114,182,0.45); background:rgba(244,114,182,0.12);" onclick="applyAdminTextStyleTag('sub')">X<sub>2</sub> Subscript</button>
                                    <button type="button" class="admin-preset-chip" style="color:#f472b6; border-color:rgba(244,114,182,0.45); background:rgba(244,114,182,0.12);" onclick="applyAdminTextStyleTag('sup')">X<sup>2</sup> Superscript</button>
                                    <button type="button" class="admin-preset-chip" style="color:#a855f7; border-color:rgba(168,85,247,0.45); background:rgba(168,85,247,0.12);" onclick="insertBlankLineSpacingInActiveInput()" title="Insert an empty line space at cursor">↕️ + Blank Line Space</button>
                                    <button type="button" class="admin-preset-chip" style="color:#94a3b8; border-color:rgba(148,163,184,0.35); background:rgba(148,163,184,0.1);" onclick="stripHtmlStyleTagsFromActiveInput()" title="Remove style tags from selected text">🧹 Clear Style Tags</button>
                                </div>
                                <!-- Row 2: Chemistry Reactions -->
                                <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:6px;">
                                    <button type="button" class="admin-preset-chip" onclick="insertAdminFormulaAtCursor('$\\rightarrow$')">→ Reaction</button>
                                    <button type="button" class="admin-preset-chip" onclick="insertAdminFormulaAtCursor('$\\rightleftharpoons$')">⇌ Equilibrium</button>
                                    <button type="button" class="admin-preset-chip" onclick="insertAdminFormulaAtCursor('$\\xrightarrow{\\Delta}$')">—Δ→ Heat</button>
                                    <button type="button" class="admin-preset-chip" onclick="insertAdminFormulaAtCursor('$\\xrightarrow{\\text{cat.}}$')">—cat→ Catalyst</button>
                                    <button type="button" class="admin-preset-chip" onclick="insertAdminFormulaAtCursor('$\\xrightarrow[\\text{temp}]{\\text{reagent}}$')">—[Reagent]→</button>
                                    <button type="button" class="admin-preset-chip" onclick="insertAdminFormulaAtCursor('$_2$')">X₂ Math Sub</button>
                                    <button type="button" class="admin-preset-chip" onclick="insertAdminFormulaAtCursor('$^{2+}$')">X²⁺ Ion/Power</button>
                                    <button type="button" class="admin-preset-chip" onclick="insertAdminFormulaAtCursor('$\\uparrow$')">↑ Gas</button>
                                    <button type="button" class="admin-preset-chip" onclick="insertAdminFormulaAtCursor('$\\downarrow$')">↓ Precipitate</button>
                                    <button type="button" class="admin-preset-chip" onclick="insertAdminFormulaAtCursor('$\\Delta H^\\circ$')">ΔH°</button>
                                    <button type="button" class="admin-preset-chip" onclick="insertAdminFormulaAtCursor('$\\Delta G^\\circ$')">ΔG°</button>
                                    <button type="button" class="admin-preset-chip" onclick="insertAdminFormulaAtCursor('⌬')">⌬ Benzene</button>
                                </div>
                                <!-- Row 3: Physics & Math Symbols -->
                                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                                    <button type="button" class="admin-preset-chip" style="color:#38bdf8; border-color:rgba(56,189,248,0.35); background:rgba(56,189,248,0.08);" onclick="insertAdminFormulaAtCursor('$\\frac{a}{b}$')">a/b Fraction</button>
                                    <button type="button" class="admin-preset-chip" style="color:#38bdf8; border-color:rgba(56,189,248,0.35); background:rgba(56,189,248,0.08);" onclick="insertAdminFormulaAtCursor('$\\sqrt{x}$')">√x Root</button>
                                    <button type="button" class="admin-preset-chip" style="color:#38bdf8; border-color:rgba(56,189,248,0.35); background:rgba(56,189,248,0.08);" onclick="insertAdminFormulaAtCursor('$\\int_{a}^{b}$')">∫ Integral</button>
                                    <button type="button" class="admin-preset-chip" style="color:#38bdf8; border-color:rgba(56,189,248,0.35); background:rgba(56,189,248,0.08);" onclick="insertAdminFormulaAtCursor('$\\sum$')">∑ Sum</button>
                                    <button type="button" class="admin-preset-chip" style="color:#38bdf8; border-color:rgba(56,189,248,0.35); background:rgba(56,189,248,0.08);" onclick="insertAdminFormulaAtCursor('$\\vec{A}$')">vec(A)</button>
                                    <button type="button" class="admin-preset-chip" style="color:#38bdf8; border-color:rgba(56,189,248,0.35); background:rgba(56,189,248,0.08);" onclick="insertAdminFormulaAtCursor('$\\times 10^{-6}$')">×10⁻ⁿ</button>
                                    <button type="button" class="admin-preset-chip" style="color:#38bdf8; border-color:rgba(56,189,248,0.35); background:rgba(56,189,248,0.08);" onclick="insertAdminFormulaAtCursor('$\\theta$')">θ</button>
                                    <button type="button" class="admin-preset-chip" style="color:#38bdf8; border-color:rgba(56,189,248,0.35); background:rgba(56,189,248,0.08);" onclick="insertAdminFormulaAtCursor('$\\lambda$')">λ</button>
                                    <button type="button" class="admin-preset-chip" style="color:#38bdf8; border-color:rgba(56,189,248,0.35); background:rgba(56,189,248,0.08);" onclick="insertAdminFormulaAtCursor('$\\mu$')">μ</button>
                                    <button type="button" class="admin-preset-chip" style="color:#38bdf8; border-color:rgba(56,189,248,0.35); background:rgba(56,189,248,0.08);" onclick="insertAdminFormulaAtCursor('$\\Omega$')">Ω</button>
                                    <button type="button" class="admin-preset-chip" style="color:#38bdf8; border-color:rgba(56,189,248,0.35); background:rgba(56,189,248,0.08);" onclick="insertAdminFormulaAtCursor('$\\pi$')">π</button>
                                    <button type="button" class="admin-preset-chip" style="color:#38bdf8; border-color:rgba(56,189,248,0.35); background:rgba(56,189,248,0.08);" onclick="insertAdminFormulaAtCursor('$\\pm$')">±</button>
                                </div>
                            </div>

                            <!-- QUESTION TEXT + SCREENSHOT PASTE / FILE UPLOAD -->
                            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
                                <label class="admin-label" style="margin-bottom:0;">Question Text (Optional if you upload/paste a Question Screenshot below)</label>
                                <span style="font-size:11px; color:#10b981;">💡 Supports $LaTeX$, chemical reactions &amp; Ctrl+V screenshot paste!</span>
                            </div>
                            <textarea id="admQuestion" class="input-field" style="min-height: 95px; font-size: 15px; margin-bottom:10px;" placeholder="Type question or chemical reaction here... OR press Ctrl+V / click Paste Screenshot below!" onfocus="setLastFocusedFormulaInput(this)" oninput="updateAdminLiveFormulaPreview()" onpaste="handleUniversalImagePaste(event, 'QUESTION')"></textarea>

                            <!-- 📸 QUESTION SCREENSHOT PASTE & UPLOAD BAR -->
                            <div style="background:#111522; border:1px solid rgba(56,189,248,0.35); border-left:4px solid #38bdf8; border-radius:10px; padding:12px 14px; margin-bottom:16px;" onpaste="handleUniversalImagePaste(event, 'QUESTION')">
                                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                                    <div>
                                        <div style="font-size:12.5px; font-weight:800; color:#38bdf8;">📸 Question Image / Screenshot (Upload File OR Paste Screenshot)</div>
                                        <div style="font-size:11.5px; color:#94a3b8; margin-top:2px;">Take a screenshot on desktop or mobile and click <b>📋 Paste Screenshot</b> (or press <b>Ctrl+V</b>), or upload from device.</div>
                                    </div>
                                    <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                                        <input type="file" id="admQTextImageFile" accept="image/*" style="display:none;" onchange="handleUniversalFileSelect(this, 'QUESTION')">
                                        <button type="button" class="btn-exam" onclick="triggerClipboardImagePaste('QUESTION')" style="background:rgba(16,185,129,0.16); color:#10b981; border:1px solid rgba(16,185,129,0.45); padding:7px 13px; font-size:12px; font-weight:800;">📋 Paste Screenshot</button>
                                        <button type="button" class="btn-exam" onclick="document.getElementById('admQTextImageFile').click()" style="background:rgba(56,189,248,0.15); color:#38bdf8; border:1px solid rgba(56,189,248,0.4); padding:7px 13px; font-size:12px;">📁 Upload Image</button>
                                        <button type="button" class="btn-exam" onclick="clearUniversalImageSlot('QUESTION')" id="btnClearQTextImg" style="display:none; background:rgba(239,68,68,0.15); color:#ef4444; border:1px solid rgba(239,68,68,0.4); padding:7px 12px; font-size:12px;">✕ Remove</button>
                                    </div>
                                </div>
                                <div id="admQTextImgPreviewWrap" style="display:none; margin-top:12px; background:#fff; padding:10px; border-radius:8px; text-align:center; max-width:100%; overflow:hidden;">
                                    <img id="admQTextImgPreview" src="" style="max-height:170px; max-width:100%; object-fit:contain; display:block; margin:0 auto; border-radius:4px;">
                                </div>
                            </div>

                            <!-- 📊 MATCH-THE-COLUMN / CUSTOM TABLE BUILDER (DISPLAYS JUST UNDER QUESTION) -->
                            <div style="background:#111522; border:1px solid rgba(168,85,247,0.4); border-left:4px solid #a855f7; border-radius:10px; padding:12px 14px; margin-bottom:18px;">
                                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                                    <label style="display:flex; align-items:center; gap:10px; cursor:pointer; font-size:13px; font-weight:800; color:#c084fc; user-select:none;">
                                        <input type="checkbox" id="admEnableMatchTable" onchange="toggleAdminMatchTableBuilder(this.checked)" style="accent-color:#a855f7; width:17px; height:17px; cursor:pointer;">
                                        <span>📊 Add Match-the-Column / Custom Table (Displays Just Under Question)</span>
                                    </label>
                                    <span style="font-size:11px; color:#94a3b8;">Customize rows &amp; columns • Supports text, formulas &amp; reactions</span>
                                </div>

                                <div id="admMatchTableBuilderWrap" style="display:none; margin-top:14px; border-top:1px solid #2b354f; padding-top:14px;">
                                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
                                        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                                            <span style="font-size:11.5px; color:#cbd5e1; font-weight:700;">Rows:</span>
                                            <button type="button" onclick="resizeAdminMatchTable(-1, 0)" style="background:#1e293b; color:#fff; border:1px solid #334155; border-radius:6px; width:28px; height:28px; cursor:pointer; font-weight:bold;">−</button>
                                            <span id="admTableRowsBadge" style="font-size:13px; font-weight:800; color:#fdb813; min-width:20px; text-align:center;">4</span>
                                            <button type="button" onclick="resizeAdminMatchTable(1, 0)" style="background:#1e293b; color:#fff; border:1px solid #334155; border-radius:6px; width:28px; height:28px; cursor:pointer; font-weight:bold;">+</button>

                                            <span style="font-size:11.5px; color:#cbd5e1; font-weight:700; margin-left:10px;">Columns:</span>
                                            <button type="button" onclick="resizeAdminMatchTable(0, -1)" style="background:#1e293b; color:#fff; border:1px solid #334155; border-radius:6px; width:28px; height:28px; cursor:pointer; font-weight:bold;">−</button>
                                            <span id="admTableColsBadge" style="font-size:13px; font-weight:800; color:#38bdf8; min-width:20px; text-align:center;">2</span>
                                            <button type="button" onclick="resizeAdminMatchTable(0, 1)" style="background:#1e293b; color:#fff; border:1px solid #334155; border-radius:6px; width:28px; height:28px; cursor:pointer; font-weight:bold;">+</button>
                                        </div>

                                        <div style="display:flex; gap:6px; flex-wrap:wrap;">
                                            <button type="button" class="admin-preset-chip" onclick="applyMatchTablePrefixPreset('abcd_roman')">🔤 a, b, c, d + i, ii, iii, iv</button>
                                            <button type="button" class="admin-preset-chip" onclick="applyMatchTablePrefixPreset('ABCD_1234')">🔠 A, B, C, D + 1, 2, 3, 4</button>
                                            <button type="button" class="admin-preset-chip" onclick="applyMatchTablePrefixPreset('PQRS_1234')">🔢 P, Q, R, S + 1, 2, 3, 4</button>
                                            <button type="button" class="admin-preset-chip" style="color:#ef4444; border-color:rgba(239,68,68,0.35); background:rgba(239,68,68,0.1);" onclick="resetAdminMatchTableCells()">🧹 Clear Cells</button>
                                        </div>
                                    </div>

                                    <div id="admMatchTableInputsContainer" style="overflow-x:auto;"></div>
                                </div>
                            </div>

                            <!-- 📐 DEDICATED DIAGRAM SECTION (UPLOAD FILE + PASTE SCREENSHOT) -->
                            <div class="admin-grid-2" style="margin-bottom: 15px;">
                                <div style="background:#111522; border:1px solid rgba(253,184,19,0.4); border-left:4px solid #fdb813; border-radius:10px; padding:12px 14px;" onpaste="handleUniversalImagePaste(event, 'DIAGRAM')">
                                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
                                        <label class="admin-label" style="color:var(--primary-yellow); margin-bottom:0;">📐 Dedicated Diagram / Figure / Circuit (Optional)</label>
                                        <div style="display:flex; gap:6px; flex-wrap:wrap;">
                                            <button type="button" onclick="triggerClipboardImagePaste('DIAGRAM')" style="background:rgba(16,185,129,0.16); color:#10b981; border:1px solid rgba(16,185,129,0.45); border-radius:6px; padding:4px 10px; font-size:11px; font-weight:800; cursor:pointer;">📋 Paste Screenshot</button>
                                            <button type="button" onclick="document.getElementById('admQImage').click()" style="background:rgba(253,184,19,0.15); color:#fdb813; border:1px solid rgba(253,184,19,0.4); border-radius:6px; padding:4px 10px; font-size:11px; font-weight:700; cursor:pointer;">📁 Upload File</button>
                                            <button type="button" onclick="clearUniversalImageSlot('DIAGRAM')" id="btnClearDiagramImg" style="display:none; background:rgba(239,68,68,0.15); color:#ef4444; border:1px solid rgba(239,68,68,0.4); border-radius:6px; padding:4px 9px; font-size:11px; font-weight:700; cursor:pointer;">✕ Remove</button>
                                        </div>
                                    </div>
                                    <input type="file" id="admQImage" class="input-field" accept="image/*" style="padding: 7px 10px; margin-bottom:8px; font-size:12px;" onchange="handleUniversalFileSelect(this, 'DIAGRAM')">
                                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                                        <input type="text" id="admDiagramCaption" class="input-field" placeholder="Diagram Label/Caption (or click here & press Ctrl+V to paste diagram)" style="flex:2; min-width:140px; margin-bottom:0; padding:8px 10px; font-size:12px;" onpaste="handleUniversalImagePaste(event, 'DIAGRAM')">
                                        <select id="admDiagramBgMode" class="input-field" style="flex:1; min-width:130px; margin-bottom:0; padding:8px 10px; font-size:12px;" onchange="updateAdminDiagramPreviewBg()">
                                            <option value="light">☀️ Crisp White Backing</option>
                                            <option value="dark">🌙 Dark Backing</option>
                                        </select>
                                    </div>
                                    <div id="admDiagramPreviewWrap" style="display:none; margin-top:10px; background:#ffffff; padding:10px; border-radius:8px; text-align:center; border:1px solid #334155;">
                                        <img id="admDiagramPreviewImg" src="" style="max-height:160px; max-width:100%; object-fit:contain; display:block; margin:0 auto;">
                                    </div>
                                </div>
                                <div>
                                    <label class="admin-label">Difficulty Level</label>
                                    <select id="admDifficulty" class="input-field">
                                        <option value="Mixed">Mixed (Default)</option>
                                        <option value="Easy">Easy</option>
                                        <option value="Medium">Medium</option>
                                        <option value="Hard">Hard</option>
                                    </select>
                                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:10px;">
                                        <div>
                                            <label class="admin-label" style="color:#fdb813; margin-bottom:4px;">🏆 PYQ Year Tag (Optional)</label>
                                            <input type="text" id="admPyqTag" class="input-field" placeholder="e.g. NEET 2024" style="margin:0; padding:8px 10px; font-size:12.5px;">
                                        </div>
                                        <div>
                                            <label class="admin-label" style="color:#38bdf8; margin-bottom:4px;">📖 NCERT Ref (Optional)</label>
                                            <input type="text" id="admNcertRef" class="input-field" placeholder="e.g. Class 11 • Pg 42" style="margin:0; padding:8px 10px; font-size:12.5px;">
                                        </div>
                                    </div>
                                    <div style="background:#111522; border:1px solid #2b2b36; border-radius:10px; padding:10px 12px; font-size:12px; color:#94a3b8; line-height:1.5;">
                                        💡 <b>Tip:</b> Upload your questions into <b>Easy</b>, <b>Medium</b>, and <b>Hard</b> folders, then use the <b>🎲 Auto-Generate Mixed Level</b> box above to build your <b>Mixed</b> set automatically!
                                    </div>
                                </div>
                            </div>
                            
                            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-top:20px; margin-bottom:10px;">
                                <label class="admin-label" style="margin:0;">Question Format</label>
                                <select id="admQuestionFormat" class="input-field" style="width:auto; min-width:230px; margin:0; padding:7px 12px; font-weight:700; border-color:#38bdf8;" onchange="document.getElementById('admMcqOptsWrap').style.display=this.value==='numerical'?'none':'block'; document.getElementById('admNumericalWrap').style.display=this.value==='numerical'?'block':'none';">
                                    <option value="mcq">🔘 Multiple Choice (A / B / C / D)</option>
                                    <option value="numerical">🔢 JEE Numerical / Integer Value</option>
                                </select>
                            </div>

                            <div id="admMcqOptsWrap">
                                <label class="admin-label">Multiple Choice Options (Supports Formulas &amp; Reactions)</label>
                                <div class="admin-grid-2">
                                    <input type="text" id="admOptA" class="input-field" placeholder="Option A (e.g. a-iii, b-iv, c-i, d-ii)" onfocus="setLastFocusedFormulaInput(this)" oninput="updateAdminLiveFormulaPreview()">
                                    <input type="text" id="admOptB" class="input-field" placeholder="Option B" onfocus="setLastFocusedFormulaInput(this)" oninput="updateAdminLiveFormulaPreview()">
                                    <input type="text" id="admOptC" class="input-field" placeholder="Option C" onfocus="setLastFocusedFormulaInput(this)" oninput="updateAdminLiveFormulaPreview()">
                                    <input type="text" id="admOptD" class="input-field" placeholder="Option D" onfocus="setLastFocusedFormulaInput(this)" oninput="updateAdminLiveFormulaPreview()">
                                </div>
                                <label class="admin-label" style="margin-top: 15px;">Select Correct Answer(s)</label>
                                <div class="admin-checkbox-group">
                                    <label class="admin-cb-label"><input type="checkbox" value="A" class="admCorrectCb"> A</label>
                                    <label class="admin-cb-label"><input type="checkbox" value="B" class="admCorrectCb"> B</label>
                                    <label class="admin-cb-label"><input type="checkbox" value="C" class="admCorrectCb"> C</label>
                                    <label class="admin-cb-label"><input type="checkbox" value="D" class="admCorrectCb"> D</label>
                                </div>
                            </div>

                            <div id="admNumericalWrap" style="display:none; background:#111522; border:1px solid rgba(168,85,247,0.45); border-left:4px solid #a855f7; border-radius:10px; padding:14px; margin-bottom:16px;">
                                <div class="admin-grid-2">
                                    <div>
                                        <label class="admin-label" style="color:#c084fc;">Exact Numerical / Integer Answer</label>
                                        <input type="text" id="admNumericalAns" class="input-field" placeholder="e.g. 42 or 3.14 or -5" style="margin-bottom:0;">
                                    </div>
                                    <div>
                                        <label class="admin-label" style="color:#94a3b8;">Tolerance (± Optional, default 0)</label>
                                        <input type="number" step="0.01" id="admNumericalTol" class="input-field" value="0" placeholder="e.g. 0.05" style="margin-bottom:0;">
                                    </div>
                                </div>
                            </div>
                            
                            <!-- EXPLANATION TEXT + SCREENSHOT PASTE & UPLOAD -->
                            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
                                <label class="admin-label" style="margin-bottom:0;">Explanation (Optional — Type Text/Formulas AND/OR Paste/Upload Solution Image)</label>
                                <span style="font-size:11px; color:#10b981;">💡 Press Ctrl+V inside box or click Paste Screenshot to attach handwritten/printed solution!</span>
                            </div>
                            <textarea id="admExplanation" class="input-field" style="min-height: 80px; margin-bottom:10px;" placeholder="Explain why the answer is correct... OR press Ctrl+V / click Paste Screenshot below to attach a solution image!" onfocus="setLastFocusedFormulaInput(this)" oninput="updateAdminLiveFormulaPreview()" onpaste="handleUniversalImagePaste(event, 'EXPLANATION')"></textarea>

                            <!-- 📸 EXPLANATION SCREENSHOT PASTE & UPLOAD BAR -->
                            <div style="background:#111522; border:1px solid rgba(16,185,129,0.35); border-left:4px solid #10b981; border-radius:10px; padding:12px 14px; margin-bottom:14px;" onpaste="handleUniversalImagePaste(event, 'EXPLANATION')">
                                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                                    <div>
                                        <div style="font-size:12.5px; font-weight:800; color:#10b981;">🖼️ Explanation / Solution Image (Upload File OR Paste Screenshot)</div>
                                        <div style="font-size:11.5px; color:#94a3b8; margin-top:2px;">Attach a screenshot of a step-by-step derivation, mechanism, or NCERT solution paragraph.</div>
                                    </div>
                                    <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                                        <input type="file" id="admExpImageFile" accept="image/*" style="display:none;" onchange="handleUniversalFileSelect(this, 'EXPLANATION')">
                                        <button type="button" class="btn-exam" onclick="triggerClipboardImagePaste('EXPLANATION')" style="background:rgba(16,185,129,0.16); color:#10b981; border:1px solid rgba(16,185,129,0.45); padding:7px 13px; font-size:12px; font-weight:800;">📋 Paste Screenshot</button>
                                        <button type="button" class="btn-exam" onclick="document.getElementById('admExpImageFile').click()" style="background:rgba(56,189,248,0.15); color:#38bdf8; border:1px solid rgba(56,189,248,0.4); padding:7px 13px; font-size:12px;">📁 Upload Image</button>
                                        <button type="button" class="btn-exam" onclick="clearUniversalImageSlot('EXPLANATION')" id="btnClearExpImg" style="display:none; background:rgba(239,68,68,0.15); color:#ef4444; border:1px solid rgba(239,68,68,0.4); padding:7px 12px; font-size:12px;">✕ Remove</button>
                                    </div>
                                </div>
                                <div id="admExpImgPreviewWrap" style="display:none; margin-top:12px; background:#fff; padding:10px; border-radius:8px; text-align:center; max-width:100%; overflow:hidden;">
                                    <img id="admExpImgPreview" src="" style="max-height:170px; max-width:100%; object-fit:contain; display:block; margin:0 auto; border-radius:4px;">
                                </div>
                            </div>

                            <!-- 👁️ LIVE STUDENT VIEW & FORMULA / TABLE / REACTION PREVIEW -->
                            <div id="admLiveFormulaPreviewCard" style="display:none; background:#090e1a; border:1px solid rgba(253,184,19,0.35); border-radius:12px; padding:14px 16px; margin-top:14px;">
                                <div style="font-size:11px; font-weight:800; color:var(--primary-yellow); text-transform:uppercase; margin-bottom:8px;">👁️ Live Student Preview (Question + Match Table + Options + Explanation)</div>
                                <div id="admLiveFormulaPreviewContent" style="font-size:14.5px; color:#fff; line-height:1.6;"></div>
                            </div>
                        </div>
                        
                        <div id="admin-pdf-form" style="display:none;">
                            <div style="background:rgba(56,189,248,0.08); border:1px solid rgba(56,189,248,0.3); border-radius:10px; padding:12px 15px; margin-bottom:18px; font-size:12.5px; color:#cbd5e1;">
                                💡 <b>Smart PDF Uploader:</b> Upload one or multiple PDF/Image files from your device, <b>OR</b> paste a direct PDF / Google Drive link below. Uploaded PDFs appear immediately inside this folder on both Website &amp; App!
                            </div>

                            <label class="admin-label">Document Title (Optional if uploading multiple files — uses file names automatically)</label>
                            <input type="text" id="admPdfTitle" class="input-field" placeholder="e.g. 01. Class 11 NCERT Chapter 1 - The Living World">

                            <div class="admin-grid-2" style="margin-top: 10px;">
                                <div>
                                    <label class="admin-label">Option A: Select File(s) from Device (PDF or Image)</label>
                                    <input type="file" id="admPdfFile" class="input-field" accept=".pdf,application/pdf,image/*" multiple style="padding: 9px 14px;" onchange="autoFillPdfTitleFromFile(this)">
                                    <span style="font-size:11px; color:#888;">*You can select 1 or multiple PDF files at once!</span>
                                </div>
                                <div>
                                    <label class="admin-label">Option B: Or Paste Direct PDF / Google Drive Link</label>
                                    <input type="url" id="admPdfDirectUrl" class="input-field" placeholder="https://drive.google.com/... or direct .pdf link">
                                    <span style="font-size:11px; color:#888;">*Great for large NCERT books (&gt;10 MB) hosted on Google Drive!</span>
                                </div>
                            </div>
                        </div>
                        
                        <div style="display: flex; gap: 15px; margin-top: 30px; border-top: 1px solid #2b2b36; padding-top: 20px;">
                            <button id="uploadBtn" class="btn-exam btn-green-glow" onclick="processAdminUpload()" style="flex: 2; font-size: 16px;">☁️ Upload &amp; Save</button>
                            <button class="btn-exam" onclick="clearAdminUploadForm(false)" style="background-color: transparent; color: var(--wrong-red); border: 1px solid var(--wrong-red); flex: 1;">Clear Fields</button>
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- 2. SMART CREATE TOPIC TAB -->
            <div id="admin-topics-view" style="display:${adminCurrentTab === 'topics' ? 'block' : 'none'};">
                <div class="admin-panel-card" style="border-color: rgba(253, 184, 19, 0.4); background: rgba(253, 184, 19, 0.02);">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; border-bottom: 1px solid rgba(253, 184, 19, 0.2); padding-bottom: 15px; margin-bottom: 20px;">
                        <div>
                            <h3 style="color:var(--primary-yellow); margin:0; font-size:18px; display:flex; align-items:center; gap:10px;">📁 Smart Batch Topic & Subtopic Creator</h3>
                            <span style="font-size:12px; color:var(--text-muted);">Create single topics (even with commas like "Art, Culture & Heritage") or multiple folders in a single click.</span>
                        </div>
                        <button class="btn-exam" onclick="switchAdminTab('edit-topics')" style="background:#1c1c24; border:1px solid var(--primary-yellow); color:var(--primary-yellow); padding:7px 14px; font-size:12px;">🗂️ Manage Existing Topics &rarr;</button>
                    </div>

                    <label class="admin-label">1. Select Base Parent Path (Leave at Root to create a Main Exam Category)</label>
                    <div id="dynamic-new-path-selectors" style="display:flex; gap:15px; flex-wrap:wrap;"></div>
                    <div id="new-topic-path-display" style="margin-top:10px; font-size:13px; color:var(--primary-yellow); margin-bottom: 14px;">
                        <b>Active Base Path:</b> <span id="new-topic-path-text" style="color:white;">Root (Main Menu)</span>
                    </div>

                    <div id="admin-multi-target-container"></div>
                    
                    <div class="admin-grid-2">
                        <div>
                            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
                                <label class="admin-label" style="margin-bottom:0;">2. Folder Name(s)</label>
                                <div class="admin-split-mode-toggle">
                                    <button type="button" id="splitModeBtnLine" class="admin-split-mode-btn ${adminFolderSplitMode === 'LINE' ? 'active' : ''}" onclick="setAdminFolderSplitMode('LINE')">↵ 1 Topic Per Line (Commas Kept)</button>
                                    <button type="button" id="splitModeBtnComma" class="admin-split-mode-btn ${adminFolderSplitMode === 'COMMA' ? 'active' : ''}" onclick="setAdminFolderSplitMode('COMMA')">➗ Split by Comma</button>
                                </div>
                            </div>
                            <div class="admin-preset-bar">
                                <button type="button" class="admin-preset-chip" onclick="applyFolderPreset('DIFF_4')">🟢🟡🔴⚡ + Difficulty Set (4)</button>
                                <button type="button" class="admin-preset-chip" onclick="applyFolderPreset('DIFF_3')">🟢🟡🔴 + Easy/Med/Hard</button>
                                <button type="button" class="admin-preset-chip" onclick="applyFolderPreset('NEET_SUBJ')">🩺 + NEET Subjects</button>
                                <button type="button" class="admin-preset-chip" onclick="applyFolderPreset('JEE_SUBJ')">🚀 + JEE Subjects</button>
                                <button type="button" class="admin-preset-chip" onclick="applyFolderPreset('EXAM_SECTIONS')">📂 + Exam Sections</button>
                                <button type="button" class="admin-preset-chip" style="color:#38bdf8; border-color:rgba(56,189,248,0.4); background:rgba(56,189,248,0.1);" onclick="applyFolderPreset('AUTO_NUM')">🔢 Auto-Number List</button>
                            </div>
                            <textarea id="newFolderName" class="input-field" style="min-height:76px; font-size:14px; margin-bottom:4px;" placeholder="Type a folder name (e.g. Art, Culture & Heritage). Press Enter (new line) to add multiple folders at once..." oninput="updateLiveAutoIconPreview()"></textarea>
                            <span id="folderSplitModeTip" style="font-size: 11px; color: #38bdf8;">*Commas stay inside your topic name (e.g. "Art, Culture & Heritage" stays 1 folder). Press Enter (new line) or use ; to add multiple folders!</span>
                        </div>
                        <div>
                            <label class="admin-label">3. Automatic Study Icon & Glow Preview (No Typing Needed!)</label>
                            <div style="display:flex; align-items:center; gap:12px; background:#111522; border:1px solid #2b2b36; padding:12px 14px; border-radius:10px; min-height:76px; box-sizing:border-box;">
                                <div id="autoIconPreviewBadge" style="width:42px; height:42px; border-radius:10px; display:flex; align-items:center; justify-content:center; font-size:20px; border:1px solid rgba(253,184,19,0.5); background:rgba(253,184,19,0.15); flex-shrink:0;">📘</div>
                                <div style="flex:1; font-size:13px;" id="autoIconPreviewName">
                                    <span style="color:#aaa;">Type folder name(s) or click a preset chip — icons & colors assign automatically!</span>
                                </div>
                                <input type="text" id="newFolderIcon" class="input-field" placeholder="Auto" maxlength="2" title="Optional manual emoji override" oninput="updateLiveAutoIconPreview()" style="width:62px; margin:0; padding:8px; text-align:center; font-size:14px;">
                            </div>
                            <span style="font-size: 11px; color: var(--correct-green); display:block; margin-top:6px;">✅ 100% Automatic — recognizes 200+ study subjects, chapters & exams automatically.</span>
                        </div>
                    </div>

                    <div class="admin-grid-2" style="margin-top: 16px; align-items: center;">
                        <div>
                            <label class="admin-label">4. Expected Content Type</label>
                            <select id="newFolderType" class="input-field" style="margin-bottom:0;" onchange="updateLiveAutoIconPreview()">
                                <option value="both">📂 Parent Category (To hold sub-folders inside)</option>
                                <option value="mcq">📝 MCQs Practice (End Topic)</option>
                                <option value="pdf">📄 PDF / Image Material (End Topic)</option>
                            </select>
                        </div>
                        <div style="background:#111522; border:1px solid #2b354f; padding:12px 15px; border-radius:10px; margin-top:18px;">
                            <label style="display:flex; align-items:center; gap:10px; cursor:pointer; font-size:13px; color:#fff; font-weight:600; user-select:none;">
                                <input type="checkbox" id="autoAddDiffInsideToggle" style="accent-color:#fdb813; width:17px; height:17px; cursor:pointer;">
                                <span>⚡ Also auto-create <b>Easy, Medium, Hard, Mixed</b> inside each new folder created above</span>
                            </label>
                        </div>
                    </div>

                    <button id="createFolderBtn" class="btn-exam btn-yellow-glow" onclick="createCustomTopic()" style="width:100%; max-width:320px; margin-top: 20px; font-size:15px; padding:13px 20px;">+ Create Folder(s)</button>
                </div>
            </div>

            <!-- 3. CLEAN EDIT & DELETE TOPICS / SUBTOPICS TAB -->
            <div id="admin-edit-topics-view" style="display:${adminCurrentTab === 'edit-topics' ? 'block' : 'none'};">
                <div class="admin-panel-card">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; border-bottom:1px solid #2b2b36; padding-bottom:15px; margin-bottom:20px;">
                        <div>
                            <h3 style="margin:0; font-size:18px; color:#fff;">🗂️ Filter & Bulk Manage Topics / Subtopics</h3>
                            <span style="font-size:12px; color:var(--text-muted);">Filter by hierarchy, edit individual folders, or select multiple folders to bulk-add difficulty levels or bulk-delete.</span>
                        </div>
                        <div style="display:flex; gap:10px;">
                            <button class="btn-exam" onclick="resetAdminTopicFilters()" style="background:#23232c; border:1px solid #444; color:#fff; padding:7px 14px; font-size:12px;">🔄 Reset Filters</button>
                            <button class="btn-exam" onclick="switchAdminTab('topics')" style="background:rgba(253,184,19,0.15); border:1px solid var(--primary-yellow); color:var(--primary-yellow); padding:7px 14px; font-size:12px;">+ New Folder</button>
                        </div>
                    </div>

                    <div class="admin-grid-2" style="margin-bottom: 18px; align-items: end;">
                        <div>
                            <label class="admin-label">1. View Level</label>
                            <div class="admin-scope-bar">
                                <button type="button" class="admin-scope-btn ${adminTopicScopeFilter === 'ALL' ? 'active' : ''}" onclick="setAdminTopicScope('ALL')">All Topics</button>
                                <button type="button" class="admin-scope-btn ${adminTopicScopeFilter === 'MAIN' ? 'active' : ''}" onclick="setAdminTopicScope('MAIN')">🌟 Main Topics</button>
                                <button type="button" class="admin-scope-btn ${adminTopicScopeFilter === 'SUB' ? 'active' : ''}" onclick="setAdminTopicScope('SUB')">📂 Subtopics</button>
                            </div>
                        </div>
                        <div>
                            <label class="admin-label">2. Content Type</label>
                            <select id="adminTopicTypeSelect" class="input-field" style="margin-bottom:0;" onchange="handleAdminTopicTypeChange(this.value)">
                                <option value="ALL" ${adminTopicTypeFilter === 'ALL' ? 'selected' : ''}>All Content Types</option>
                                <option value="both" ${adminTopicTypeFilter === 'both' ? 'selected' : ''}>📂 Parent Category</option>
                                <option value="mcq" ${adminTopicTypeFilter === 'mcq' ? 'selected' : ''}>📝 MCQs Practice</option>
                                <option value="pdf" ${adminTopicTypeFilter === 'pdf' ? 'selected' : ''}>📄 PDF Material</option>
                            </select>
                        </div>
                    </div>

                    <div id="admin-subtopic-path-filter-box" style="display:${adminTopicScopeFilter === 'MAIN' ? 'none' : 'block'}; background:#121218; padding:16px; border-radius:12px; border:1px solid #2b2b36;">
                        <label class="admin-label" style="margin-bottom:10px;">3. Drill Down by Exam Category & Parent Folder</label>
                        <div id="admin-topic-filter-selectors" style="display:flex; gap:12px; flex-wrap:wrap;"></div>
                        <div style="margin-top:10px; font-size:12.5px; color:var(--text-muted);">
                            <b>Showing Folders Under:</b> <span id="admin-topic-filter-path-text" style="color:var(--primary-yellow); font-weight:700;">All Exam Categories</span>
                        </div>
                    </div>
                </div>

                <div class="admin-bulk-toolbar">
                    <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                        <button type="button" class="btn-exam" onclick="toggleSelectAllFilteredTopics(true)" style="background:#1c1c24; border:1px solid #444; padding:6px 12px; font-size:12px;">☑️ Select All Shown</button>
                        <button type="button" class="btn-exam" onclick="toggleSelectAllFilteredTopics(false)" style="background:#1c1c24; border:1px solid #444; padding:6px 12px; font-size:12px;">Clear</button>
                        <span id="adminBulkSelectedCount" style="font-size:13px; font-weight:700; color:var(--primary-yellow);">0 Folders Selected</span>
                    </div>
                    <div style="display:flex; gap:10px; flex-wrap:wrap;">
                        <button type="button" class="btn-exam btn-yellow-glow" onclick="bulkInjectDifficultyToSelectedTopics()" style="padding:7px 14px; font-size:12px;">⚡ Add Difficulty Set (Easy/Med/Hard/Mixed) to Selected</button>
                        <button type="button" class="btn-exam" onclick="bulkDeleteSelectedTopics()" style="background:rgba(239,68,68,0.18); color:var(--wrong-red); border:1px solid rgba(239,68,68,0.45); padding:7px 14px; font-size:12px;">🗑️ Delete Selected</button>
                    </div>
                </div>

                <div id="admin-topic-list-container"></div>
            </div>

            <!-- 4. SUBTOPIC SEARCH BARS MANAGER TAB -->
            <div id="admin-subtopic-search-view" style="display:${adminCurrentTab === 'subtopic-search' ? 'block' : 'none'};">
                <div class="admin-panel-card" style="border-color: rgba(56, 189, 248, 0.4); background: rgba(56, 189, 248, 0.02);">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; border-bottom: 1px solid rgba(56, 189, 248, 0.2); padding-bottom: 15px; margin-bottom: 20px;">
                        <div>
                            <h3 style="color:#38bdf8; margin:0; font-size:18px; display:flex; align-items:center; gap:10px;">🔍 Subtopic Search Bars Manager</h3>
                            <span style="font-size:12px; color:var(--text-muted);">Enable secondary search bars inside large folders (like Class 9–12 State/Board lists) so students can instantly find their state or board.</span>
                        </div>
                    </div>

                    <div class="admin-grid-2" style="margin-bottom: 20px;">
                        <div>
                            <label class="admin-label">1. Select Folder to Configure Search Bar</label>
                            <div id="admin-subsearch-pick-selectors" style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:12px;"></div>
                            <div style="font-size:13px; color:#38bdf8; background:rgba(56,189,248,0.08); border:1px solid rgba(56,189,248,0.25); padding:10px 14px; border-radius:8px;">
                                <b>Selected Folder Path:</b> <span id="admin-subsearch-pick-text" style="color:#fff;">None selected</span>
                            </div>
                        </div>
                        <div>
                            <label class="admin-label">2. Search Bar Settings</label>
                            <div style="background:#121218; border:1px solid #2b2b36; padding:15px; border-radius:12px; display:flex; flex-direction:column; gap:12px;">
                                <label style="display:flex; align-items:center; gap:10px; cursor:pointer; font-size:13.5px; color:#fff; font-weight:600;">
                                    <input type="checkbox" id="subSearchToggleState" style="accent-color:#38bdf8; width:18px; height:18px; cursor:pointer;">
                                    <span>Enable Secondary Search Bar on this Folder</span>
                                </label>
                                <label style="display:flex; align-items:center; gap:10px; cursor:pointer; font-size:13px; color:#cbd5e1;">
                                    <input type="checkbox" id="subSearchIncludeChildrenToggle" style="accent-color:#38bdf8; width:16px; height:16px; cursor:pointer;">
                                    <span>Apply automatically to all subfolders inside this path</span>
                                </label>
                                <div>
                                    <label class="admin-label" style="font-size:11px; margin-bottom:4px;">Custom Placeholder Text (Optional)</label>
                                    <input type="text" id="subSearchPlaceholderInput" class="input-field" placeholder="e.g. Search State or Board (Assam, CBSE)..." style="margin-bottom:0; font-size:13px; padding:9px 12px;">
                                </div>
                            </div>
                        </div>
                    </div>

                    <div style="display:flex; gap:15px; align-items:center; flex-wrap:wrap;">
                        <button class="btn-exam btn-yellow-glow" onclick="saveSubtopicSearchConfigForSelectedPath()" style="background:#38bdf8 !important; color:#000 !important; border:none; padding:12px 24px; font-size:14px; font-weight:800;">💾 Save Search Bar Config</button>
                        <button class="btn-exam" onclick="disableSubtopicSearchForSelectedPath()" style="background:rgba(239,68,68,0.15); color:var(--wrong-red); border:1px solid rgba(239,68,68,0.35); padding:12px 20px; font-size:14px;">🚫 Disable on Folder</button>
                    </div>
                </div>

                <div class="admin-panel-card">
                    <h3 class="admin-section-header">📋 Currently Active Subtopic Search Bars</h3>
                    <div id="admin-active-subsearch-list"></div>
                </div>
            </div>
            <!-- 5. MANUAL QUICK LINKS & ESSENTIAL PRACTICE MANAGER TAB -->
            <div id="admin-sidebar-links-view" style="display:${adminCurrentTab === 'sidebar-links' ? 'block' : 'none'};">
                <div class="admin-panel-card" style="border-color:rgba(168,85,247,0.4);">
                    <h3 class="admin-section-header" style="color:#c084fc;">🔗 Add Existing Topic / Subtopic to Home Sidebar</h3>
                    <label class="admin-label">1. Select Existing Topic or Subtopic Folder</label>
                    <div id="admin-sidebar-pick-selectors" style="display:flex; gap:12px; flex-wrap:wrap; margin-bottom:12px;"></div>
                    <div style="font-size:13px; color:var(--correct-green); background:rgba(16,185,129,0.08); border:1px solid rgba(16,185,129,0.25); padding:10px 14px; border-radius:8px; margin-bottom:18px;">
                        <b>Selected Folder Path:</b> <span id="admin-sidebar-pick-text" style="color:#fff;">None selected</span>
                    </div>

                    <div class="admin-grid-2">
                        <div>
                            <label class="admin-label">2. Target Sidebar Section</label>
                            <select id="adminSidebarSectionType" class="input-field">
                                <option value="quickLinks">📚 Quick Links Section</option>
                                <option value="essentialPractice">⚡ Essential Practice Section</option>
                            </select>
                        </div>
                        <div>
                            <label class="admin-label">3. Display Title (Optional Override)</label>
                            <input type="text" id="adminSidebarCustomTitle" class="input-field" placeholder="Leave blank to use folder name">
                        </div>
                    </div>

                    <button class="btn-exam btn-yellow-glow" onclick="addTopicToSidebarSection()" style="padding:12px 24px; font-size:14px;">+ Add to Sidebar Section</button>
                </div>

                <div class="admin-grid-2">
                    <div class="admin-panel-card">
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #2b2b36; padding-bottom:12px; margin-bottom:16px;">
                            <h3 style="margin:0; font-size:16px; color:#c084fc;">📚 Active Quick Links</h3>
                            <button class="btn-exam" onclick="clearAllSidebarSection('quickLinks')" style="background:rgba(239,68,68,0.15); color:var(--wrong-red); border:1px solid rgba(239,68,68,0.35); padding:5px 12px; font-size:11px;">🗑️ Delete All</button>
                        </div>
                        <div id="admin-quick-links-list"></div>
                    </div>

                    <div class="admin-panel-card">
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #2b2b36; padding-bottom:12px; margin-bottom:16px;">
                            <h3 style="margin:0; font-size:16px; color:#38bdf8;">⚡ Active Essential Practice</h3>
                            <button class="btn-exam" onclick="clearAllSidebarSection('essentialPractice')" style="background:rgba(239,68,68,0.15); color:var(--wrong-red); border:1px solid rgba(239,68,68,0.35); padding:5px 12px; font-size:11px;">🗑️ Delete Manual Links</button>
                        </div>
                        <div style="background:rgba(253,184,19,0.1); border:1px solid rgba(253,184,19,0.35); border-left:4px solid #fdb813; border-radius:10px; padding:12px 15px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center;">
                            <div>
                                <div style="font-weight:700; color:#fdb813; font-size:14px;">📅 Daily Quiz Challenge</div>
                                <div style="font-size:11px; color:var(--text-muted); margin-top:2px;">Automatic System Hub — Auto-includes NEET, JEE, GK & all future exams</div>
                            </div>
                            <span style="font-size:10.5px; background:rgba(16,185,129,0.2); color:var(--correct-green); padding:4px 8px; border-radius:6px; font-weight:700;">AUTO ACTIVE</span>
                        </div>
                        <div id="admin-essential-practice-list"></div>
                    </div>
                </div>
            </div>

            <!-- 6. MANUAL CUSTOM PRACTICE MANAGER TAB -->
            <div id="admin-custom-practice-view" style="display:${adminCurrentTab === 'custom-practice' ? 'block' : 'none'};">
                <div class="admin-panel-card" style="border-color:rgba(253,184,19,0.4);">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; border-bottom:1px solid #2b2b36; padding-bottom:15px; margin-bottom:20px;">
                        <div>
                            <h3 style="margin:0; font-size:18px; color:var(--primary-yellow);">🎯 Custom Practice — Subjects & Chapters Manager</h3>
                            <span style="font-size:12px; color:var(--text-muted);">Manually add or delete existing Subjects and Chapters for each Exam Category in Custom Practice.</span>
                        </div>
                        <div style="display:flex; gap:10px; flex-wrap:wrap;">
                            <button class="btn-exam" onclick="autoImportExamToCustomPractice()" style="background:rgba(16,185,129,0.15); color:var(--correct-green); border:1px solid rgba(16,185,129,0.4); padding:7px 14px; font-size:12px;">⚡ Auto-Import Existing Subjects & Chapters</button>
                            <button class="btn-exam" onclick="clearExamCustomPracticeConfig()" style="background:rgba(239,68,68,0.15); color:var(--wrong-red); border:1px solid rgba(239,68,68,0.4); padding:7px 14px; font-size:12px;">🗑️ Delete All for Exam</button>
                        </div>
                    </div>

                    <div style="margin-bottom:20px;">
                        <label class="admin-label">1. Select Exam Category to Configure</label>
                        <select id="adminCpExamSelect" class="input-field" style="max-width:360px; margin-bottom:0;" onchange="handleAdminCpExamChange(this.value)"></select>
                    </div>

                    <div class="admin-grid-2">
                        <div style="background:#121218; border:1px solid #2b2b36; border-radius:12px; padding:18px;">
                            <label class="admin-label" style="color:var(--primary-yellow);">2A. Add Existing Subject Folder</label>
                            <div id="admin-cp-subj-selectors" style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:12px;"></div>
                            <div style="font-size:12px; color:#ccc; margin-bottom:12px;"><b>Selected Subject Path:</b> <span id="admin-cp-subj-path-text" style="color:var(--primary-yellow);">None</span></div>
                            <div style="display:flex; gap:10px; flex-wrap:wrap;">
                                <button class="btn-exam btn-yellow-glow" onclick="addSubjectToCustomPractice(false)" style="padding:9px 16px; font-size:12.5px;">+ Add Subject Only</button>
                                <button class="btn-exam" onclick="addSubjectToCustomPractice(true)" style="background:rgba(253,184,19,0.15); color:var(--primary-yellow); border:1px solid var(--primary-yellow); padding:9px 16px; font-size:12.5px;">+ Add Subject & Its Chapters</button>
                            </div>
                        </div>

                        <div style="background:#121218; border:1px solid #2b2b36; border-radius:12px; padding:18px;">
                            <label class="admin-label" style="color:#38bdf8;">2B. Add Existing Chapter Under a Subject</label>
                            <label class="admin-label" style="margin-top:8px;">Target Subject in Custom Practice</label>
                            <select id="adminCpTargetSubjSelect" class="input-field" style="margin-bottom:12px;" onchange="handleAdminCpTargetSubjChange(this.value)"></select>

                            <label class="admin-label">Select Existing Chapter Folder</label>
                            <div id="admin-cp-chap-selectors" style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:12px;"></div>
                            <div style="font-size:12px; color:#ccc; margin-bottom:12px;"><b>Selected Chapter Path:</b> <span id="admin-cp-chap-path-text" style="color:#38bdf8;">None</span></div>
                            <button class="btn-exam" onclick="addChapterToCustomPractice()" style="background:#38bdf8; color:#000; border:none; padding:9px 18px; font-size:12.5px; font-weight:800; box-shadow:0 2px 10px rgba(56,189,248,0.3);">+ Add Chapter to Subject</button>
                        </div>
                    </div>
                </div>

                <div id="admin-cp-configured-list"></div>
            </div>

            <!-- 6B. FLASHCARDS STUDIO TAB (PHASE 4.2 COMPLETE) -->
            <div id="admin-flashcards-view" style="display:${adminCurrentTab === 'flashcards' ? 'block' : 'none'};">
                <div class="admin-panel-card" style="border-color:rgba(168,85,247,0.45);">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; border-bottom:1px solid rgba(168,85,247,0.25); padding-bottom:14px; margin-bottom:16px;">
                        <div>
                            <h3 style="margin:0; font-size:18px; color:#c084fc;">🃏 Formula &amp; NCERT Flashcards Studio</h3>
                            <span style="font-size:12px; color:var(--text-muted);">Create 3D active-recall cards for formulas, reactions, diagrams &amp; 1-line NCERT facts.</span>
                        </div>
                        <button type="button" class="btn-exam" onclick="switchAdminTab('settings')" style="background:rgba(16,185,129,0.14); color:#10b981; border:1px solid rgba(16,185,129,0.4); padding:7px 13px; font-size:12px;">⚡ Sync Flashcard Packs &rarr;</button>
                    </div>

                    <label class="admin-label">1. Select Target Exam / Subject / Chapter Path</label>
                    <div id="admin-fc-path-selectors" style="display:flex; gap:12px; flex-wrap:wrap; margin-bottom:10px;"></div>
                    <div style="font-size:12.5px; color:#c084fc; background:rgba(168,85,247,0.08); border:1px solid rgba(168,85,247,0.28); padding:9px 13px; border-radius:8px; margin-bottom:16px;">
                        <b>Flashcard Path:</b> <span id="admin-fc-path-text" style="color:#fff;">None selected</span>
                    </div>

                    <div class="admin-grid-2">
                        <div>
                            <label class="admin-label">Front Side (Formula Name / Prompt / Concept — Supports $LaTeX$)</label>
                            <textarea id="admFcFront" class="input-field" style="min-height:85px;" placeholder="e.g. State the Nernst Equation at 298 K." oninput="updateAdminFcLivePreview()" onpaste="handleAdminFcImagePaste(event)"></textarea>
                        </div>
                        <div>
                            <label class="admin-label">Back Side (Formula / Mnemonic / NCERT Line — Supports $LaTeX$)</label>
                            <textarea id="admFcBack" class="input-field" style="min-height:85px;" placeholder="e.g. $E_{cell} = E^\\circ_{cell} - \\frac{0.0591}{n}\\log Q$" oninput="updateAdminFcLivePreview()" onpaste="handleAdminFcImagePaste(event)"></textarea>
                        </div>
                    </div>

                    <div style="background:#111522; border:1px solid rgba(56,189,248,0.35); border-left:4px solid #38bdf8; border-radius:10px; padding:11px 14px; margin-bottom:14px;" onpaste="handleAdminFcImagePaste(event)">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                            <div>
                                <div style="font-size:12px; font-weight:800; color:#38bdf8;">📐 Optional Diagram / Reaction Image (Front Side)</div>
                                <div style="font-size:11px; color:#94a3b8;">Upload an image or press Ctrl+V inside Front/Back box to attach a diagram.</div>
                            </div>
                            <div style="display:flex; gap:8px; flex-wrap:wrap;">
                                <input type="file" id="admFcImageFile" accept="image/*" style="display:none;" onchange="handleAdminFcFileSelect(this)">
                                <button type="button" class="btn-exam" onclick="document.getElementById('admFcImageFile').click()" style="background:rgba(56,189,248,0.15); color:#38bdf8; border:1px solid rgba(56,189,248,0.4); padding:6px 12px; font-size:11.5px;">📁 Upload Diagram</button>
                                <button type="button" id="btnClearAdmFcImg" class="btn-exam" onclick="clearAdminFcImage()" style="display:none; background:rgba(239,68,68,0.15); color:#ef4444; border:1px solid rgba(239,68,68,0.4); padding:6px 10px; font-size:11.5px;">✕ Remove</button>
                            </div>
                        </div>
                        <div id="admFcImgPreviewWrap" style="display:none; margin-top:10px; background:#fff; padding:8px; border-radius:8px; text-align:center;">
                            <img id="admFcImgPreview" src="" style="max-height:140px; max-width:100%; object-fit:contain; display:block; margin:0 auto;">
                        </div>
                    </div>

                    <div class="admin-grid-2">
                        <div>
                            <label class="admin-label">🏆 PYQ Year Tag (Optional)</label>
                            <input type="text" id="admFcPyq" class="input-field" placeholder="e.g. NEET 2024 / JEE Main 2025">
                        </div>
                        <div>
                            <label class="admin-label">📖 NCERT Page Ref (Optional)</label>
                            <input type="text" id="admFcNcert" class="input-field" placeholder="e.g. NCERT Class 12 • Pg 71">
                        </div>
                    </div>

                    <div id="admFcLivePreviewBox" style="display:none; background:#090e1a; border:1px solid rgba(168,85,247,0.4); border-radius:10px; padding:12px 14px; margin-bottom:14px;">
                        <div style="font-size:10.5px; font-weight:800; color:#c084fc; text-transform:uppercase; margin-bottom:6px;">👁️ Live KaTeX Flashcard Preview</div>
                        <div id="admFcLivePreviewContent" style="font-size:13.5px; line-height:1.55;"></div>
                    </div>

                    <button type="button" id="btnSaveSingleFc" class="btn-exam btn-green-glow" onclick="saveAdminSingleFlashcard()" style="padding:11px 22px; font-size:13.5px;">☁️ Save Flashcard</button>

                    <div style="margin-top:20px; padding-top:16px; border-top:1px dashed #334155;">
                        <label class="admin-label" style="color:#38bdf8;">⚡ Bulk Quick-Add Flashcards (1 card per line: Front || Back || Optional NCERT Ref || Optional PYQ Tag)</label>
                        <textarea id="admFcBulkInput" class="input-field" style="min-height:95px; font-size:12.5px;" placeholder="Powerhouse of Cell || Mitochondria (Site of aerobic respiration & ATP synthesis) || NCERT Class 11 • Pg 134&#10;Escape Velocity Formula || $v_e = \\sqrt{\\frac{2GM}{R}} = \\sqrt{2gR}$ || NCERT Class 11 • Pg 193 || NEET 2022"></textarea>
                        <button type="button" id="btnSaveBulkFc" class="btn-exam btn-yellow-glow" onclick="saveAdminBulkFlashcards()" style="padding:10px 20px; font-size:13px;">📚 Upload All Bulk Flashcards</button>
                    </div>
                </div>

                <div class="admin-panel-card">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
                        <h3 style="margin:0; font-size:16px; color:#fff;">📋 Uploaded Flashcards <span id="adminFcTotalBadge" style="font-size:11.5px; color:#c084fc; margin-left:6px;"></span></h3>
                        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                            <input type="text" id="adminFcSearchInput" class="input-field" placeholder="🔍 Search cards..." oninput="renderFilteredAdminFlashcards()" style="margin:0; width:190px; padding:7px 10px; font-size:12px;">
                            <label style="display:inline-flex; align-items:center; gap:5px; font-size:12px; color:#cbd5e1; cursor:pointer;">
                                <input type="checkbox" id="adminFcFilterByPathCb" onchange="renderFilteredAdminFlashcards()" style="accent-color:#c084fc;">
                                <span>Selected path only</span>
                            </label>
                            <button type="button" class="btn-exam" onclick="loadAdminFlashcardsList()" style="padding:6px 12px; font-size:12px;">🔄 Refresh</button>
                        </div>
                    </div>
                    <div id="admin-fc-list-mount"></div>
                </div>
            </div>

            <!-- 7. MANAGE CONTENT TAB -->
            <div id="admin-manage-view" style="display:${adminCurrentTab === 'manage' ? 'block' : 'none'};">
                <div class="admin-panel-card">
                    <h3 class="admin-section-header">🔍 Filter & Fetch MCQs / PDFs</h3>
                    <div id="manage-path-selectors" style="display:flex; gap:15px; flex-wrap:wrap; margin-bottom:16px;"></div>
                    <div style="display:flex; gap:14px; align-items:center; flex-wrap:wrap;">
                        <select id="admManageTypeFilter" class="input-field" style="width:auto; min-width:200px; margin-bottom:0;" onchange="adminManageContentTypeFilter = this.value; loadContentForManagement(false);">
                            <option value="ALL" ${adminManageContentTypeFilter === 'ALL' ? 'selected' : ''}>📂 All Items (MCQs + PDFs)</option>
                            <option value="mcq" ${adminManageContentTypeFilter === 'mcq' ? 'selected' : ''}>📝 MCQs Only</option>
                            <option value="material" ${adminManageContentTypeFilter === 'material' ? 'selected' : ''}>📄 PDFs / Study Materials Only</option>
                        </select>
                        <button class="btn-exam btn-yellow-glow" onclick="loadContentForManagement(false)" style="padding:12px 24px; font-size:14px;">🔍 Fetch Content</button>
                    </div>
                </div>
                <div id="manage-content-list">
                    <p style="color:var(--text-muted); text-align: center; padding: 40px; border: 1px dashed #333; border-radius: 12px;">Select a folder above and click Fetch to load items.</p>
                </div>
            </div>

            <!-- 8. REPORTS TAB -->
            <div id="admin-reports-view" style="display:${adminCurrentTab === 'reports' ? 'block' : 'none'};">
                <button class="btn-exam btn-yellow-glow" onclick="loadAdminReports()" style="margin-bottom:20px;">🔄 Refresh Reports</button>
                <div id="reports-list-container"></div>
            </div>

            <!-- 9. USERS TAB -->
            <div id="admin-users-view" style="display:${adminCurrentTab === 'users' ? 'block' : 'none'};">
                <button class="btn-exam btn-yellow-glow" onclick="loadAdminUsers()" style="margin-bottom:20px;">🔄 Refresh Students List</button>
                <div id="users-table-container" class="admin-panel-card" style="overflow-x:auto; padding: 0;"></div>
            </div>

            <!-- 10. DOUBTS TAB -->
            <div id="admin-doubts-view" style="display:${adminCurrentTab === 'doubts' ? 'block' : 'none'};">
                <button class="btn-exam btn-yellow-glow" onclick="loadAdminDoubts()" style="margin-bottom:20px;">🔄 Refresh Flagged Doubts</button>
                <div id="doubts-list-container"></div>
            </div>

            <!-- 10B. SYSTEM HEALTH, CRASH TELEMETRY & BACKUPS TAB (PHASE 4.4) -->
            <div id="admin-health-view" style="display:${adminCurrentTab === 'health' ? 'block' : 'none'};">
                <div class="admin-panel-card" style="border-color:rgba(16,185,129,0.45); background:linear-gradient(145deg, rgba(16,185,129,0.06), rgba(23,23,30,0.98));">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; border-bottom:1px solid rgba(16,185,129,0.25); padding-bottom:14px; margin-bottom:16px;">
                        <div>
                            <h3 style="margin:0; font-size:18px; color:#10b981;">💾 Full Database Backup &amp; Safe Restore</h3>
                            <span style="font-size:12px; color:var(--text-muted);">Exports all MCQs, PDFs, Folders, Flashcards &amp; Site Settings into a portable JSON snapshot. Take a 1-click snapshot before major bulk edits!</span>
                        </div>
                    </div>

                    <div id="adminBackupStatusBox" style="font-size:12.5px; color:#cbd5e1; background:#090d17; border:1px solid #1e293b; border-radius:10px; padding:12px 14px; margin-bottom:14px; line-height:1.55;">
                        Ready to download a full Firestore backup or restore from a previous <code>.json</code> snapshot.
                    </div>

                    <div style="display:flex; gap:12px; flex-wrap:wrap; align-items:center; margin-bottom:18px;">
                        <button type="button" id="btnAdminDownloadBackup" class="btn-exam btn-green-glow" onclick="downloadFullFirestoreBackupJson()" style="padding:11px 20px; font-size:13.5px;">⬇️ Download Full JSON Backup Now</button>
                        <input type="file" id="adminRestoreFileInput" accept=".json,application/json" style="display:none;" onchange="handleAdminRestoreFileSelect(this)">
                        <button type="button" class="btn-exam" onclick="document.getElementById('adminRestoreFileInput').click()" style="background:rgba(56,189,248,0.14); color:#38bdf8; border:1px solid rgba(56,189,248,0.45); padding:11px 18px; font-size:13.5px;">♻️ Restore from Backup JSON...</button>
                    </div>

                    <div id="adminRestorePreviewBox" style="display:none; background:#111522; border:1.5px solid rgba(253,184,19,0.5); border-radius:12px; padding:14px; margin-top:8px;"></div>
                </div>

                <div class="admin-panel-card" style="border-color:rgba(239,68,68,0.4);">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; border-bottom:1px solid rgba(239,68,68,0.22); padding-bottom:14px; margin-bottom:14px;">
                        <div>
                            <h3 style="margin:0; font-size:18px; color:#f87171;">🚨 Live Student Crash &amp; Error Monitor</h3>
                            <span style="font-size:12px; color:var(--text-muted);">Automatically groups runtime JS errors across PC, Mobile App &amp; Mobile Web with exact line numbers &amp; routes.</span>
                        </div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <button type="button" class="btn-exam" onclick="triggerTelemetryTestError()" style="background:rgba(253,184,19,0.14); color:#fdb813; border:1px solid rgba(253,184,19,0.4); padding:6px 12px; font-size:12px;">🧪 Test Logger</button>
                            <button type="button" class="btn-exam" onclick="loadAdminErrorLogs()" style="padding:6px 12px; font-size:12px;">🔄 Refresh</button>
                            <button type="button" class="btn-exam" onclick="clearAllAdminErrorLogs()" style="background:rgba(239,68,68,0.15); color:#ef4444; border:1px solid rgba(239,68,68,0.4); padding:6px 12px; font-size:12px;">🧹 Clear All</button>
                        </div>
                    </div>
                    <div id="admin-error-logs-mount"></div>
                </div>
            </div>

            <!-- 10C. ADMIN ANNOUNCEMENT BROADCAST STUDIO (PHASE 5.1) -->
            <div id="admin-broadcasts-view" style="display:${adminCurrentTab === 'broadcasts' ? 'block' : 'none'};">
                <div class="admin-panel-card" style="border-color:rgba(56,189,248,0.45); background:linear-gradient(145deg, rgba(56,189,248,0.06), rgba(23,23,30,0.98));">
                    <div style="border-bottom:1px solid rgba(56,189,248,0.22); padding-bottom:12px; margin-bottom:16px;">
                        <h3 style="margin:0; font-size:18px; color:#38bdf8;">📢 Publish In-App Broadcast Announcement</h3>
                        <span style="font-size:12px; color:var(--text-muted);">Appears instantly inside the 🔔 Notification Bell for 100% of students across PC, Mobile App &amp; Mobile Web (even Brave &amp; iOS Safari) — costs max 1 Firestore read per session!</span>
                    </div>

                    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:12px; margin-bottom:10px;">
                        <div>
                            <label style="display:block; font-size:11.5px; color:#94a3b8; font-weight:800; margin-bottom:5px;">ANNOUNCEMENT TITLE *</label>
                            <input type="text" id="admBcTitle" class="input-field" placeholder="e.g. NEET 2026 Biology PYQs Added!" maxlength="110" style="margin-bottom:0;">
                        </div>
                        <div>
                            <label style="display:block; font-size:11.5px; color:#94a3b8; font-weight:800; margin-bottom:5px;">BADGE TYPE</label>
                            <select id="admBcType" class="input-field" style="margin-bottom:0;">
                                <option value="update">📢 Announcement</option>
                                <option value="content">🆕 New Content / PYQs</option>
                                <option value="live">🔥 Live Mock / Event</option>
                                <option value="alert">⚡ Important Notice</option>
                            </select>
                        </div>
                    </div>

                    <div style="margin-bottom:10px;">
                        <label style="display:block; font-size:11.5px; color:#94a3b8; font-weight:800; margin-bottom:5px;">MESSAGE DETAILS</label>
                        <textarea id="admBcBody" class="input-field" rows="3" maxlength="380" placeholder="Short, clear note for students (e.g. Practice 180 fresh NCERT-tagged questions in NTA CBT mode now!)" style="margin-bottom:0;"></textarea>
                    </div>

                    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:12px; margin-bottom:14px;">
                        <div>
                            <label style="display:block; font-size:11.5px; color:#94a3b8; font-weight:800; margin-bottom:5px;">OPTIONAL BUTTON LABEL</label>
                            <input type="text" id="admBcCtaLabel" class="input-field" placeholder="e.g. Take CBT Mock →" maxlength="40" style="margin-bottom:0;">
                        </div>
                        <div>
                            <label style="display:block; font-size:11.5px; color:#94a3b8; font-weight:800; margin-bottom:5px;">OPTIONAL BUTTON ROUTE</label>
                            <input type="text" id="admBcCtaRoute" class="input-field" placeholder="e.g. /cbt or /neet-ug or /flashcards" maxlength="140" style="margin-bottom:0;">
                        </div>
                    </div>

                    <button type="button" id="btnPublishBroadcast" class="btn-exam btn-yellow-glow" onclick="publishAdminBroadcast()" style="padding:11px 22px; font-size:13.5px;">🚀 Publish Announcement Now</button>
                </div>

                <div class="admin-panel-card">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
                        <h3 style="margin:0; font-size:17px;">📋 Active Broadcast History (Latest 20)</h3>
                        <button type="button" class="btn-exam" onclick="loadAdminBroadcastsList()" style="padding:6px 12px; font-size:12px;">🔄 Refresh</button>
                    </div>
                    <div id="admin-broadcasts-list"></div>
                </div>
            </div>

            <!-- 10D. ADMIN SYLLABUS PRIORITY A/B/C WEIGHTAGE MATRIX (PHASE 7.1) -->
            <div id="admin-syllabus-priority-view" style="display:${adminCurrentTab === 'syllabus-priority' ? 'block' : 'none'};">
                <div class="admin-panel-card" style="border-color:rgba(16,185,129,0.45); background:linear-gradient(145deg, rgba(16,185,129,0.06), rgba(23,23,30,0.98));">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; border-bottom:1px solid rgba(16,185,129,0.22); padding-bottom:14px; margin-bottom:16px;">
                        <div>
                            <h3 style="margin:0; font-size:18px; color:#10b981;">🗺️ Syllabus Priority A / B / C Weightage Matrix</h3>
                            <span style="font-size:12px; color:var(--text-muted);">Tag chapters as <b>🔥 Priority A (High Yield)</b>, <b>⚡ Priority B (Medium)</b>, or <b>📌 Priority C (Low)</b> with optional weightage notes (e.g. <code>3–4 Qs/yr</code>). Syncs live to <code>/syllabus</code> and chapter folders!</span>
                        </div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <button type="button" class="btn-exam" onclick="autoTagHighWeightagePresetForExam()" style="background:rgba(253,184,19,0.16); color:#fdb813; border:1px solid rgba(253,184,19,0.45); padding:8px 14px; font-size:12px; font-weight:800;">⚡ Auto-Tag NTA High-Weightage Preset</button>
                            <button type="button" id="btnSaveAdminSylPriorities" class="btn-exam btn-green-glow" onclick="saveAdminSyllabusPrioritiesToCloud()" style="padding:8px 18px; font-size:13px;">💾 Save Priority Matrix</button>
                        </div>
                    </div>

                    <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center; margin-bottom:14px;">
                        <select id="admSylExamSelect" class="input-field" style="width:auto; min-width:190px; margin:0;" onchange="adminSylPrioExam=this.value; adminSylPrioSubj='ALL'; renderAdminSyllabusPriorityList();"></select>
                        <select id="admSylSubjSelect" class="input-field" style="width:auto; min-width:190px; margin:0;" onchange="adminSylPrioSubj=this.value; renderAdminSyllabusPriorityList();"></select>
                        <input type="text" id="admSylSearchInput" class="input-field" placeholder="🔍 Filter chapter name..." oninput="renderAdminSyllabusPriorityList()" style="flex:1; min-width:180px; margin:0;">
                    </div>

                    <div id="admSylPrioSummaryBar" style="font-size:12px; color:#cbd5e1; background:#090d17; border:1px solid #1e293b; border-radius:10px; padding:10px 14px; margin-bottom:14px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px;"></div>
                    <div id="admin-syl-priority-list"></div>
                </div>
            </div>

            <!-- 10E. ADMIN CHAPTER FORMULA & CHEAT-SHEET STUDIO (PHASE 7.3) -->
            <div id="admin-formula-sheets-view" style="display:${adminCurrentTab === 'formula-sheets' ? 'block' : 'none'};">
                <div class="admin-panel-card" style="border-color:rgba(56,189,248,0.45); background:linear-gradient(145deg, rgba(56,189,248,0.06), rgba(23,23,30,0.98));">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; border-bottom:1px solid rgba(56,189,248,0.22); padding-bottom:14px; margin-bottom:16px;">
                        <div>
                            <h3 style="margin:0; font-size:18px; color:#38bdf8;">📐 Chapter Formula &amp; High-Yield Cheat-Sheet Studio</h3>
                            <span style="font-size:12px; color:var(--text-muted);">Attach KaTeX formulas, reactions, exceptions &amp; NCERT mnemonics to any chapter. Students see a <b>📐 3-Min Formula Cheat-Sheet</b> right inside that chapter &amp; on <code>/formulas</code>!</span>
                        </div>
                        <button type="button" id="btnSaveAdminFormulaSheet" class="btn-exam btn-green-glow" onclick="saveAdminCurrentFormulaSheet()" style="padding:9px 18px; font-size:13px;">💾 Save Chapter Sheet Live</button>
                    </div>

                    <label class="admin-label">1. Select Target Chapter Folder</label>
                    <div id="admin-formula-path-selectors" style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:10px;"></div>
                    <div style="font-size:12.5px; color:#38bdf8; background:rgba(56,189,248,0.08); border:1px solid rgba(56,189,248,0.28); padding:9px 13px; border-radius:8px; margin-bottom:16px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px;">
                        <span><b>Selected Chapter:</b> <span id="admin-formula-path-text" style="color:#fff;">None selected</span></span>
                        <span id="admin-formula-dirty-badge" style="font-weight:800; color:#10b981;"></span>
                    </div>

                    <div id="admin-formula-editor-area" style="display:none;">
                        <div class="admin-grid-2" style="margin-bottom:10px;">
                            <div>
                                <label class="admin-label">Card Title *</label>
                                <input type="text" id="admFmCardTitle" class="input-field" placeholder="e.g. Coulomb's Law / Hardy-Weinberg Equation" oninput="updateAdminFormulaCardPreview()" style="margin-bottom:0;">
                            </div>
                            <div>
                                <label class="admin-label">Card Type Badge</label>
                                <select id="admFmCardTag" class="input-field" style="margin-bottom:0;">
                                    <option value="formula">📐 Formula</option>
                                    <option value="mnemonic">🧠 Mnemonic / Trick</option>
                                    <option value="ncert">📖 High-Yield NCERT Line</option>
                                    <option value="reaction">🧪 Named Reaction</option>
                                    <option value="exception">⚠️ Important Exception</option>
                                </select>
                            </div>
                        </div>

                        <label class="admin-label">Formula / Mnemonic Content * (Full $LaTeX$ &amp; Multi-line Supported)</label>
                        <textarea id="admFmCardBody" class="input-field" style="min-height:80px; margin-bottom:10px;" placeholder="e.g. $F = \\frac{1}{4\\pi\\varepsilon_0} \\frac{q_1 q_2}{r^2}$ where $\\frac{1}{4\\pi\\varepsilon_0} = 9 \\times 10^9\\ \\text{N m}^2\\text{C}^{-2}$" oninput="updateAdminFormulaCardPreview()"></textarea>

                        <div id="admFmLivePreviewBox" style="display:none; background:#090d17; border:1px solid rgba(56,189,248,0.4); border-radius:10px; padding:11px 14px; margin-bottom:12px;">
                            <div style="font-size:10.5px; font-weight:800; color:#38bdf8; text-transform:uppercase; margin-bottom:4px;">👁️ Live KaTeX Preview</div>
                            <div id="admFmLivePreviewContent" style="font-size:14px; color:#fff; line-height:1.6;"></div>
                        </div>

                        <div style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:18px;">
                            <button type="button" id="btnAddFormulaCard" class="btn-exam btn-yellow-glow" onclick="addOrUpdateAdminFormulaCard()" style="padding:9px 18px; font-size:13px;">➕ Add Card to Sheet</button>
                            <button type="button" id="btnCancelFormulaEdit" class="btn-exam" onclick="cancelAdminFormulaCardEdit()" style="display:none; padding:9px 14px; font-size:12.5px;">Cancel Edit</button>
                        </div>

                        <div style="border-top:1px dashed #334155; padding-top:14px; margin-bottom:18px;">
                            <label class="admin-label" style="color:#c084fc;">⚡ Bulk Quick-Add Cards (1 per line: Title || Formula / Note || Optional Tag: formula / mnemonic / ncert / reaction / exception)</label>
                            <textarea id="admFmBulkInput" class="input-field" style="min-height:86px; font-size:12.5px; margin-bottom:8px;" placeholder="Gauss's Law || $\\Phi_E = \\oint \\vec{E}\\cdot d\\vec{A} = \\frac{q_{enc}}{\\varepsilon_0}$ || formula&#10;Essential Amino Acids Trick || PVT TIM HALL (Phe, Val, Thr, Trp, Ile, Met, His, Arg, Leu, Lys) || mnemonic"></textarea>
                            <button type="button" class="btn-exam" onclick="bulkAppendAdminFormulaCards()" style="background:rgba(168,85,247,0.16); color:#c084fc; border:1px solid rgba(168,85,247,0.45); padding:8px 16px; font-size:12.5px; font-weight:800;">📚 Add Bulk Lines to Draft Sheet</button>
                        </div>

                        <h4 style="margin:0 0 10px 0; font-size:15px; color:#fff;">📋 Cards in This Chapter Sheet (<span id="admFmCardCountSpan">0</span>)</h4>
                        <div id="admin-formula-cards-list"></div>
                    </div>
                </div>
            </div>

            <!-- 10F. ADMIN ALL-INDIA LIVE SUNDAY CBT SCHEDULER (PHASE 8.2) -->
            <div id="admin-live-aits-view" style="display:${adminCurrentTab === 'live-aits' ? 'block' : 'none'};">
                <div class="admin-panel-card" style="border-color:rgba(239,68,68,0.45); background:linear-gradient(145deg, rgba(239,68,68,0.07), rgba(23,23,30,0.98));">
                    <div style="border-bottom:1px solid rgba(239,68,68,0.22); padding-bottom:13px; margin-bottom:16px;">
                        <h3 style="margin:0; font-size:18px; color:#f87171;">🔴 Schedule All-India Live CBT Mock Test (AITS)</h3>
                        <span style="font-size:12px; color:var(--text-muted);">Auto-assembles a locked national paper, triggers the Home <b>Pre-Register ("Notify Me")</b> banner, enforces the synchronized test window, and releases Official Live Ranks + Percentile Certificates automatically when the window ends.</span>
                    </div>

                    <div class="admin-grid-2" style="margin-bottom:10px;">
                        <div>
                            <label class="admin-label">Event Title *</label>
                            <input type="text" id="admAitsTitle" class="input-field" placeholder="e.g. All-India Sunday NEET-UG Live Mock #1" style="margin:0;">
                        </div>
                        <div>
                            <label class="admin-label">Target Exam Category *</label>
                            <select id="admAitsExam" class="input-field" onchange="syncAdminAitsPatternDefaults()" style="margin:0;"></select>
                        </div>
                    </div>

                    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:10px; margin-bottom:12px;">
                        <div>
                            <label class="admin-label">Start Date &amp; Time (Local/IST) *</label>
                            <input type="datetime-local" id="admAitsStartDt" class="input-field" style="margin:0;">
                        </div>
                        <div>
                            <label class="admin-label">Questions Count</label>
                            <select id="admAitsQCount" class="input-field" style="margin:0;">
                                <option value="180">180 Qs (NEET Full)</option>
                                <option value="75">75 Qs (JEE Full)</option>
                                <option value="90">90 Qs (Half-Length)</option>
                                <option value="60">60 Qs (Sprint AITS)</option>
                                <option value="45">45 Qs (Mini AITS)</option>
                                <option value="30">30 Qs (Rapid Live)</option>
                            </select>
                        </div>
                        <div>
                            <label class="admin-label">Exam Duration (Min)</label>
                            <input type="number" id="admAitsDuration" class="input-field" value="180" min="10" max="240" style="margin:0;">
                        </div>
                        <div>
                            <label class="admin-label">Late-Entry Buffer (Min)</label>
                            <input type="number" id="admAitsBuffer" class="input-field" value="20" min="0" max="180" style="margin:0;" title="e.g. 180m + 20m buffer = 2:00 PM to 5:20 PM window">
                        </div>
                        <div>
                            <label class="admin-label">Marking Scheme</label>
                            <select id="admAitsMarking" class="input-field" style="margin:0;">
                                <option value="4_1">+4 Correct / −1 Wrong (NEET/JEE)</option>
                                <option value="1_0">+1 Correct / 0 Wrong (GK/Boards)</option>
                            </select>
                        </div>
                    </div>

                    <button type="button" id="btnPublishLiveAits" class="btn-exam btn-yellow-glow" onclick="publishAdminLiveAitsEvent()" style="padding:11px 22px; font-size:13.5px;">🚀 Assemble Paper &amp; Schedule Live Event</button>
                </div>

                <div class="admin-panel-card">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
                        <h3 style="margin:0; font-size:16.5px;">📋 Scheduled &amp; Completed Live Events</h3>
                        <button type="button" class="btn-exam" onclick="loadAdminLiveAitsList()" style="padding:6px 12px; font-size:12px;">🔄 Refresh</button>
                    </div>
                    <div id="admin-live-aits-list"></div>
                </div>
            </div>

            <!-- 11. SETTINGS TAB -->
            <div id="admin-settings-view" style="display:${adminCurrentTab === 'settings' ? 'block' : 'none'};">
                <div class="admin-panel-card" style="border-color: rgba(16, 185, 129, 0.45); background: linear-gradient(145deg, rgba(16,185,129,0.06), rgba(23,23,30,0.98));">
                    <h3 class="admin-section-header" style="color:#10b981; border-color: rgba(16, 185, 129, 0.25);">⚡ Phase 2 Fast Cache &amp; Pack Sync (95%+ Read Savings)</h3>
                    <p style="color:var(--text-muted); font-size:13px; line-height:1.6; margin-bottom:14px;">
                        Rebuilds <b>Global Rating Stats</b> (1 read), <b>Cumulative Leaderboard Profiles</b> (max 50 reads), <b>Exam Quiz Packs</b> (1–3 reads for entire exams), and <b>AI &amp; Live Search Index</b> (1–2 reads). Run once now, and whenever you finish a bulk upload session.
                    </p>
                    <div id="phase2SyncStatus" style="font-size:12.5px; color:#94a3b8; background:#090d17; border:1px solid #1e293b; border-radius:10px; padding:12px 14px; margin-bottom:14px; line-height:1.6;">
                        Ready to build Phase 2 read-optimized packs.
                    </div>
                    <button id="btnRunPhase2Sync" class="btn-exam btn-green-glow" onclick="syncAllPhase2Caches()" style="width:100%; max-width:340px; font-size:14.5px; padding:12px 20px;">⚡ Sync All Fast Caches Now</button>
                </div>

<div class="admin-panel-card" style="border-color: rgba(56, 189, 248, 0.45); background: linear-gradient(145deg, rgba(56,189,248,0.06), rgba(23,23,30,0.98));">
                    <h3 class="admin-section-header" style="color:#38bdf8; border-color: rgba(56, 189, 248, 0.25);">🗺️ SEO Sitemap &amp; Domain Studio (<code>sitemap.xml</code> + <code>robots.txt</code>)</h3>
                    <p style="color:var(--text-muted); font-size:13px; line-height:1.6; margin-bottom:14px;">
                        Generates Google Search Console–ready <b>sitemap.xml</b> and <b>robots.txt</b> using your exact live routes, including <b>3D Flashcards</b>, <b>Exam Leaderboards</b>, and all <b>Trust/Legal pages</b> — automatically excluding private <code>noindex</code> routes &amp; thin difficulty leaves.
                    </p>

                    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:10px; margin-bottom:12px;">
                        <div>
                            <label style="display:block; font-size:11px; font-weight:800; color:#94a3b8; margin-bottom:5px;">CANONICAL SITE DOMAIN</label>
                            <input type="text" id="admSeoSiteOrigin" class="input-field" value="${window.escapeHtml(localStorage.getItem('mcqs_seo_custom_origin_v1') || (window.McqsRouter && window.McqsRouter.SITE_ORIGIN) || 'https://mcqsprep.web.app')}" placeholder="https://mcqsprep.web.app" style="margin-bottom:0;">
                        </div>
                        <div>
                            <label style="display:block; font-size:11px; font-weight:800; color:#94a3b8; margin-bottom:5px;">SITEMAP FILTER MODE</label>
                            <select id="admSeoSitemapScope" class="input-field" style="margin-bottom:0;">
                                <option value="priority">🎯 Priority SEO (Recommended — Skips Empty State Leaves)</option>
                                <option value="active_only">🔥 Strictly Filled Folders Only (Scans Live Content)</option>
                                <option value="full">🌐 Complete Syllabus Tree (All Public Folders)</option>
                            </select>
                        </div>
                    </div>

                    <div id="adminSitemapGenStatus" style="font-size:12.5px; color:#94a3b8; background:#090d17; border:1px solid #1e293b; border-radius:10px; padding:12px 14px; margin-bottom:14px; line-height:1.55;">
                        Ready to generate fresh <code>sitemap.xml</code> &amp; <code>robots.txt</code>. Re-run whenever you upload major new chapters or switch to a custom domain.
                    </div>

                    <div style="display:flex; gap:9px; flex-wrap:wrap;">
                        <button type="button" class="btn-exam btn-yellow-glow" onclick="runAdminSeoStudioExport('sitemap', 'download')" style="padding:10px 16px; font-size:12.5px;">⬇️ Download sitemap.xml</button>
                        <button type="button" class="btn-exam" onclick="runAdminSeoStudioExport('sitemap', 'copy')" style="background:rgba(56,189,248,0.16); color:#38bdf8; border:1px solid rgba(56,189,248,0.45); padding:10px 16px; font-size:12.5px; font-weight:800;">📋 Copy sitemap.xml</button>
                        <button type="button" class="btn-exam" onclick="runAdminSeoStudioExport('robots', 'download')" style="background:rgba(16,185,129,0.14); color:#10b981; border:1px solid rgba(16,185,129,0.42); padding:10px 16px; font-size:12.5px; font-weight:800;">⬇️ Download robots.txt</button>
                        <button type="button" class="btn-exam" onclick="runAdminSeoStudioExport('robots', 'copy')" style="background:rgba(148,163,184,0.12); color:#e2e8f0; border:1px solid rgba(148,163,184,0.35); padding:10px 16px; font-size:12.5px; font-weight:800;">📋 Copy robots.txt</button>
                    </div>
                </div>                

                <div class="admin-grid-2">
                    <div class="admin-panel-card" style="margin-bottom: 0; border-color: rgba(56, 189, 248, 0.4);">
                        <h3 class="admin-section-header" style="color:#38bdf8;">🛡️ Firebase Auth Admin Security</h3>
                        <p style="color:var(--text-muted); font-size:13px; line-height:1.6; margin-bottom:14px;">
                            Password login has been retired. Admin writes are now enforced directly by <b>Firebase Authentication</b> and <b>Firestore Security Rules</b>.
                        </p>
                        <div style="background:#111522; border:1px solid #2b354f; border-radius:8px; padding:10px 12px; font-size:12px; color:#cbd5e1; word-break:break-all;">
                            <div><b>Active Admin:</b> ${window.escapeHtml(auth.currentUser?.email || '')}</div>
                            <div style="margin-top:4px; color:#94a3b8;"><b>UID:</b> ${window.escapeHtml(auth.currentUser?.uid || '')}</div>
                        </div>
                    </div>

                    <div class="admin-panel-card" style="margin-bottom: 0; border-color: rgba(76, 175, 80, 0.4);">
                        <h3 class="admin-section-header" style="color:var(--correct-green); border-color: rgba(76, 175, 80, 0.2);">⚡ Database Scalability</h3>
                        <p style="color:var(--text-muted); font-size:13px; line-height:1.6; margin-bottom:25px;">
                            Batch indexes existing MCQs with <code>randomKey</code> attributes so the custom quiz engine can perform sub-second random selections at massive scale.
                        </p>
                        <button id="btnMigrateKeys" class="btn-exam btn-green-glow" onclick="runRandomKeyMigration()" style="width:100%;">Run Index Migration</button>
                    </div>
                </div>
            </div>` + aosClose;

    if (window.McqsAdminOS && typeof window.McqsAdminOS.onAdminPanelRendered === 'function') {
        window.McqsAdminOS.onAdminPanelRendered(adminCurrentTab);
    }

    if (adminCurrentTab === 'upload') { _buildAdminSelectors(); }
    else if (adminCurrentTab === 'topics') { _buildAdminNewTopicSelectors(); updateLiveAutoIconPreview(); }
    else if (adminCurrentTab === 'edit-topics') { _buildAdminTopicFilterSelectors(); loadAdminTopicsList(); }
    else if (adminCurrentTab === 'subtopic-search') { initAdminSubtopicSearchTab(); }
    else if (adminCurrentTab === 'sidebar-links') { initAdminSidebarLinksTab(); }
    else if (adminCurrentTab === 'custom-practice') { initAdminCustomPracticeTab(); }
    else if (adminCurrentTab === 'syllabus-priority') { initAdminSyllabusPriorityTab(); }
    else if (adminCurrentTab === 'formula-sheets') { initAdminFormulaSheetsTab(); }
    else if (adminCurrentTab === 'live-aits') { initAdminLiveAitsTab(); }
    else if (adminCurrentTab === 'flashcards') { initAdminFlashcardsTab(); }
    else if (adminCurrentTab === 'health') { initAdminHealthTab(); }
    else if (adminCurrentTab === 'broadcasts') { initAdminBroadcastsTab(); }
    else if (adminCurrentTab === 'manage') {
        if (window.McqsAdminOSPro && typeof window.McqsAdminOSPro.renderPowerTable === 'function') {
            window.McqsAdminOSPro.renderPowerTable();
        } else {
            _buildManageSelectors(); loadContentForManagement(false);
        }
    }
    else if (adminCurrentTab === 'reports') loadAdminReports();
    else if (adminCurrentTab === 'users') loadAdminUsers();
    else if (adminCurrentTab === 'doubts') loadAdminDoubts();
}

function switchAdminTab(tab) { adminCurrentTab = tab; _renderAdminPanel(); }

function toggleAdminFormType() {
    let el = document.getElementById('admResourceType');
    if (!el) return;
    let val = el.value;
    const mcqForm = document.getElementById('admin-mcq-form');
    const pdfForm = document.getElementById('admin-pdf-form');
    if (mcqForm) mcqForm.style.display = val === 'mcq' ? 'block' : 'none';
    if (pdfForm) pdfForm.style.display = val === 'pdf' ? 'block' : 'none';
}

function autoFillPdfTitleFromFile(fileInput) {
    const titleInput = document.getElementById('admPdfTitle');
    if (!fileInput || !fileInput.files || fileInput.files.length === 0 || !titleInput) return;
    if (fileInput.files.length === 1 && !titleInput.value.trim()) {
        let rawName = fileInput.files[0].name.replace(/\.[^/.]+$/, "");
        titleInput.value = rawName;
    }
}

function jumpToUploadedFolderLive() {
    if (!adminSelectedPath || adminSelectedPath.length === 0) {
        showNotification("⚠️ Select a target folder first.");
        return;
    }
    jumpToSection(adminSelectedPath);
}

function clearAdminUploadForm(isSmartClear = false) {
    if(!isSmartClear && !confirm("Are you sure you want to clear all typed fields?")) return;
    
    if (document.getElementById('admQuestion')) document.getElementById('admQuestion').value = ""; 
    if (document.getElementById('admQImage')) document.getElementById('admQImage').value = ""; 
    if (document.getElementById('admExplanation')) document.getElementById('admExplanation').value = "";
    if (document.getElementById('admOptA')) document.getElementById('admOptA').value = ""; 
    if (document.getElementById('admOptB')) document.getElementById('admOptB').value = ""; 
    if (document.getElementById('admOptC')) document.getElementById('admOptC').value = ""; 
    if (document.getElementById('admOptD')) document.getElementById('admOptD').value = "";
    if (document.getElementById('admSmartPasteInput')) document.getElementById('admSmartPasteInput').value = "";
    if (document.getElementById('admNumericalAns')) document.getElementById('admNumericalAns').value = "";
    if (document.getElementById('admNumericalTol')) document.getElementById('admNumericalTol').value = "0";
    if (document.getElementById('admPyqTag')) document.getElementById('admPyqTag').value = "";
    if (document.getElementById('admNcertRef')) document.getElementById('admNcertRef').value = "";
    document.querySelectorAll('.admCorrectCb').forEach(cb => cb.checked = false); 
    if (document.getElementById('admPdfTitle')) document.getElementById('admPdfTitle').value = ""; 
    if (document.getElementById('admPdfFile')) document.getElementById('admPdfFile').value = ""; 
    if (document.getElementById('admPdfDirectUrl')) document.getElementById('admPdfDirectUrl').value = "";
    
    if(!isSmartClear) {
        if (document.getElementById('admDifficulty')) document.getElementById('admDifficulty').value = "Mixed";
        showNotification("🧹 Form cleared!");
    }
    if (window.AdminHooks) window.AdminHooks.runSync('onFormClear', { isSmartClear });
}

function getMergedChildKeysAtPath(pathArr) {
    let deletedSet = new Set((topicOverrides && topicOverrides.deletedPaths) || []);
    let keys = new Set();

    let curr = appData;
    for (let seg of pathArr) {
        curr = (curr && typeof curr === 'object') ? curr[seg] : null;
    }
    if (curr && typeof curr === 'object' && !Array.isArray(curr)) {
        Object.keys(curr).forEach(k => {
            if (pathArr.length === 0 && k === "Daily Quiz Challenge") return;
            let full = pathArr.length > 0 ? `${pathArr.join(' > ')} > ${k}` : k;
            if (!deletedSet.has(full)) keys.add(k);
        });
    }

    let prefix = pathArr.length > 0 ? (pathArr.join(' > ') + ' > ') : '';
    Object.keys(customTopicTypes).forEach(dbKey => {
        if (deletedSet.has(dbKey)) return;
        if (pathArr.length === 0) {
            let root = dbKey.split(' > ')[0];
            if (root && root !== "Daily Quiz Challenge" && !deletedSet.has(root)) keys.add(root);
        } else if (dbKey.startsWith(prefix)) {
            let nextSeg = dbKey.slice(prefix.length).split(' > ')[0];
            let nextFull = prefix + nextSeg;
            if (nextSeg && !deletedSet.has(nextFull)) keys.add(nextSeg);
        }
    });

    return Array.from(keys).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
}

function doesTopicPathExist(fullPathStr) {
    let deletedSet = new Set((topicOverrides && topicOverrides.deletedPaths) || []);
    if (deletedSet.has(fullPathStr)) return false;
    if (customTopicTypes[fullPathStr]) return true;
    let parts = fullPathStr.split(' > ').filter(Boolean);
    let curr = appData;
    for (let p of parts) {
        if (!curr || typeof curr !== 'object' || curr[p] === undefined) return false;
        curr = curr[p];
    }
    return true;
}

// ==========================================
// UNIFIED TOPIC & SUBTOPIC FILTER, EDIT, DELETE & BULK ACTIONS
// ==========================================
function inferTopicType(fullPath, name, hasChildren) {
    const meta = customTopicTypes[fullPath];
    if (meta && meta.type) return meta.type;
    if (hasChildren) return 'both';
    const lower = (name || '').toLowerCase();
    const pdfTags = ['ncert', 'book', 'pyq', 'previous', 'pdf', 'note', 'material', 'syllabus'];
    if (pdfTags.some(t => lower.includes(t)) && !lower.includes('mcq') && !lower.includes('practice')) {
        return 'pdf';
    }
    return 'mcq';
}

function _buildAdminTopicFilterSelectors() {
    const box = document.getElementById('admin-topic-filter-selectors');
    if (!box) return;

    let markup = '';
    for (let depth = 0; depth <= adminTopicFilterPath.length; depth++) {
        const slice = adminTopicFilterPath.slice(0, depth);
        const childKeys = getMergedChildKeysAtPath(slice);
        if (!childKeys.length) break;

        const label = depth === 0
            ? '-- All Exam Categories --'
            : `-- All Subfolders Under ${adminTopicFilterPath[depth - 1].replace(/^\d+\.\s*/, '')} --`;

        markup += `<select class="input-field" style="flex:1; min-width:180px; margin-bottom:0;" onchange="handleAdminTopicFilterPathChange(event, ${depth})">`;
        markup += `<option value="" ${!adminTopicFilterPath[depth] ? 'selected' : ''}>${label}</option>`;
        childKeys.forEach(k => {
            const sel = adminTopicFilterPath[depth] === k ? 'selected' : '';
            markup += `<option value="${k.replace(/"/g, '&quot;')}" ${sel}>${k}</option>`;
        });
        markup += `</select>`;

        if (!adminTopicFilterPath[depth]) break;
    }
    box.innerHTML = markup;

    const summaryEl = document.getElementById('admin-topic-filter-path-text');
    if (summaryEl) {
        summaryEl.innerText = adminTopicFilterPath.length ? adminTopicFilterPath.join(' > ') : 'All Exam Categories';
    }
}

function handleAdminTopicFilterPathChange(event, depth) {
    const chosen = event.target.value;
    adminTopicFilterPath = adminTopicFilterPath.slice(0, depth);
    if (chosen !== '') adminTopicFilterPath.push(chosen);
    _buildAdminTopicFilterSelectors();
    filterAdminTopics();
}

function setAdminTopicScope(scopeVal) {
    adminTopicScopeFilter = scopeVal;
    _renderAdminPanel();
}

function handleAdminTopicTypeChange(typeVal) {
    adminTopicTypeFilter = typeVal;
    filterAdminTopics();
}

function resetAdminTopicFilters() {
    adminTopicFilterPath = [];
    adminTopicScopeFilter = 'ALL';
    adminTopicTypeFilter = 'ALL';
    adminBulkSelectedPaths.clear();
    _renderAdminPanel();
}

async function loadAdminTopicsList() {
    const holder = document.getElementById('admin-topic-list-container');
    if (!holder) return;
    holder.innerHTML = `<p style="color:#777; text-align:center; padding:25px;">Loading all topics and subtopics...</p>`;

    try {
        await loadCustomTopics();
        const topicMap = new Map();
        const removedSet = new Set((topicOverrides && topicOverrides.deletedPaths) || []);

        const walkTree = (node, trail = []) => {
            if (!node || typeof node !== 'object') return;
            Object.keys(node).forEach(k => {
                if (trail.length === 0 && k === 'Daily Quiz Challenge') return;
                const nextTrail = [...trail, k];
                const fullKey = nextTrail.join(' > ');
                if (removedSet.has(fullKey)) return;

                const parentStr = trail.join(' > ');
                const subNode = node[k];
                const hasSub = subNode && typeof subNode === 'object' && Object.keys(subNode).length > 0;
                const info = customTopicTypes[fullKey] || {};
                const shownTitle = info.displayName || k;

                topicMap.set(fullKey, {
                    fullPath: fullKey,
                    parentPath: parentStr,
                    name: shownTitle,
                    rawKey: k,
                    type: inferTopicType(fullKey, shownTitle, hasSub),
                    icon: info.icon || null,
                    docId: info.docId || null
                });

                if (hasSub) walkTree(subNode, nextTrail);
            });
        };
        walkTree(appData, []);

        const snap = await db.collection('custom_topics').get();
        snap.forEach(doc => {
            const d = doc.data();
            const pStr = (d.parentPath || '').trim();
            const fKey = pStr ? `${pStr} > ${d.name}` : d.name;
            if (removedSet.has(fKey)) return;

            const prev = topicMap.get(fKey);
            topicMap.set(fKey, {
                fullPath: fKey,
                parentPath: pStr,
                name: (prev && prev.name) || d.name,
                rawKey: d.name,
                type: d.type || (prev ? prev.type : 'both'),
                icon: d.icon || (prev ? prev.icon : null),
                docId: doc.id
            });
        });

        unifiedAdminTopics = Array.from(topicMap.values()).sort((a, b) => {
            const cmp = (a.parentPath || '').localeCompare(b.parentPath || '', undefined, { numeric: true, sensitivity: 'base' });
            return cmp !== 0 ? cmp : (a.name || '').localeCompare(b.name || '', undefined, { numeric: true, sensitivity: 'base' });
        });

        _buildAdminTopicFilterSelectors();
        filterAdminTopics();
    } catch (err) {
        holder.innerHTML = `<p style="color:var(--wrong-red);">Error loading topics: ${err.message}</p>`;
    }
}

let currentFilteredAdminTopics = [];
function filterAdminTopics() {
    const prefix = adminTopicFilterPath.join(' > ');
    currentFilteredAdminTopics = unifiedAdminTopics.filter(item => {
        const isRoot = !item.parentPath;
        if (adminTopicScopeFilter === 'MAIN' && !isRoot) return false;
        if (adminTopicScopeFilter === 'SUB' && isRoot) return false;
        if (adminTopicTypeFilter !== 'ALL' && item.type !== adminTopicTypeFilter) return false;

        if (prefix && adminTopicScopeFilter !== 'MAIN') {
            if (isRoot) return item.rawKey === adminTopicFilterPath[0];
            return item.parentPath === prefix || item.parentPath.startsWith(prefix + ' > ') || item.fullPath === prefix;
        }
        return true;
    });

    renderAdminTopicsList(currentFilteredAdminTopics);
    updateAdminBulkSelectedCounter();
}

function updateAdminBulkSelectedCounter() {
    const badge = document.getElementById('adminBulkSelectedCount');
    if (badge) badge.innerText = `${adminBulkSelectedPaths.size} Folder${adminBulkSelectedPaths.size === 1 ? '' : 's'} Selected`;
}

function toggleAdminBulkTopicSelect(fullPath, checked) {
    if (checked) adminBulkSelectedPaths.add(fullPath);
    else adminBulkSelectedPaths.delete(fullPath);
    updateAdminBulkSelectedCounter();
}

function toggleSelectAllFilteredTopics(selectAll) {
    if (selectAll) currentFilteredAdminTopics.forEach(t => adminBulkSelectedPaths.add(t.fullPath));
    else adminBulkSelectedPaths.clear();
    renderAdminTopicsList(currentFilteredAdminTopics);
    updateAdminBulkSelectedCounter();
}

async function bulkInjectDifficultyToSelectedTopics() {
    if (!adminBulkSelectedPaths.size) return showNotification('⚠️ Select at least one folder first.');
    const levels = ['Easy', 'Medium', 'Hard', 'Mixed'];
    const targets = Array.from(adminBulkSelectedPaths);
    if (!confirm(`Add Easy, Medium, Hard, Mixed inside ${targets.length} selected folder(s)?`)) return;

    try {
        const pending = [];
        targets.forEach(pPath => {
            levels.forEach(lvl => {
                const combined = `${pPath} > ${lvl}`;
                if (!doesTopicPathExist(combined)) {
                    const ic = typeof getAutomaticIconForName === 'function' ? getAutomaticIconForName(lvl, 'mcq', pPath) : '📝';
                    pending.push({ parentPath: pPath, name: lvl, type: 'mcq', icon: ic });
                }
            });
        });

        for (let i = 0; i < pending.length; i += 400) {
            const batch = db.batch();
            pending.slice(i, i + 400).forEach(entry => {
                batch.set(db.collection('custom_topics').doc(), {
                    ...entry,
                    timestamp: firebase.firestore.FieldValue.serverTimestamp()
                });
            });
            await batch.commit();
        }

        showNotification(`✅ Added ${pending.length} difficulty folder(s)!`);
        adminBulkSelectedPaths.clear();
        await loadAdminTopicsList();
    } catch (e) {
        showNotification('❌ Bulk error: ' + e.message);
    }
}

async function bulkDeleteSelectedTopics() {
    if (!adminBulkSelectedPaths.size) return showNotification('⚠️ Select at least one folder first.');
    const targets = Array.from(adminBulkSelectedPaths);
    if (!confirm(`Delete ${targets.length} selected folder(s)?`)) return;

    try {
        const snap = await db.collection('custom_topics').get();
        const batch = db.batch();
        let count = 0;
        snap.forEach(doc => {
            const d = doc.data();
            const p = (d.parentPath || '').trim();
            const f = p ? `${p} > ${d.name}` : d.name;
            if (targets.some(t => f === t || p === t || p.startsWith(t + ' > '))) {
                batch.delete(doc.ref);
                count++;
            }
        });
        if (count > 0) await batch.commit();

        topicOverrides.deletedPaths = Array.from(new Set([...(topicOverrides.deletedPaths || []), ...targets]));
        await db.collection('settings').doc('topic_overrides').set(topicOverrides, { merge: true });

        adminBulkSelectedPaths.clear();
        showNotification(`🗑️ Deleted ${targets.length} folder(s)!`);
        await loadAdminTopicsList();
    } catch (e) {
        showNotification('❌ Delete error: ' + e.message);
    }
}

function buildAdminTopicCardHtml(item, idx, usedIconsSet = null, usedColorsSet = null) {
    const idToken = item.docId ? `doc:${item.docId}` : `builtin:${item.fullPath}`;
    const escId = idToken.replace(/'/g, "\\'");
    const escPath = item.fullPath.replace(/'/g, "\\'");
    const escName = (item.name || '').replace(/'/g, "\\'");
    const escIcon = item.icon ? item.icon.replace(/'/g, "\\'") : '';
    const badge = item.type === 'both' ? 'PARENT CATEGORY' : (item.type || 'mcq').toUpperCase();
    const pText = item.parentPath || 'Root (Main Menu)';
    const checked = adminBulkSelectedPaths.has(item.fullPath);
    const th = typeof getAutoTopicTheme === 'function'
        ? getAutoTopicTheme(item.name || '', item.icon, idx, usedColorsSet, '📁', usedIconsSet, item.fullPath)
        : { i: item.icon || '📁', c: '#fdb813' };

    const cfgMap = (window.subtopicSearchConfig && window.subtopicSearchConfig.enabledPaths) || {};
    const searchEntry = cfgMap[item.fullPath];
    const isSearchOn = searchEntry && (searchEntry === true || searchEntry.enabled !== false);

    return `
    <div style="background:#1c1c24; border:1px solid ${checked ? '#fdb813' : '#2b2b36'}; border-left:4px solid ${th.c}; border-radius:12px; padding:14px 18px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:15px;">
        <div style="display:flex; align-items:center; gap:14px; flex:1; min-width:220px;">
            <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleAdminBulkTopicSelect('${escPath}', this.checked)" style="accent-color:#fdb813; width:18px; height:18px; cursor:pointer;">
            <div>
                <span style="color:var(--text-muted); font-size:12px; display:block; margin-bottom:4px;">Path: ${pText}</span>
                <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                    <b style="font-size:15.5px; color:#fff;">${th.i} ${item.name}</b>
                    <span style="font-size:10.5px; background:#2b2b36; color:#ccc; padding:3px 9px; border-radius:6px; font-weight:700;">${badge}</span>
                </div>
            </div>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
            <button onclick="quickToggleSubtopicSearchOnCard('${escPath}')" style="background:${isSearchOn ? 'rgba(16,185,129,0.18)' : 'rgba(255,255,255,0.06)'}; border:1px solid ${isSearchOn ? '#10b981' : '#3b3b48'}; color:${isSearchOn ? '#10b981' : '#94a3b8'}; padding:8px 13px; border-radius:8px; cursor:pointer; font-weight:bold; font-size:12px;" title="Toggle Secondary Search Bar inside this folder">🔍 Search: ${isSearchOn ? 'ON' : 'OFF'}</button>
            <button onclick="openEditTopicModal('${escId}', '${escName}', '${item.type}', '${escIcon}', '${escPath}')" style="background:rgba(33,150,243,0.15); border:1px solid rgba(33,150,243,0.4); color:#38bdf8; padding:8px 16px; border-radius:8px; cursor:pointer; font-weight:bold;">Edit</button>
            <button onclick="deleteUnifiedTopic('${escId}', '${escPath}')" style="background:rgba(244,67,54,0.15); border:1px solid rgba(244,67,54,0.4); color:var(--wrong-red); padding:8px 16px; border-radius:8px; cursor:pointer; font-weight:bold;">Delete</button>
        </div>
    </div>`;
}

function renderAdminTopicsList(list) {
    const holder = document.getElementById('admin-topic-list-container');
    if (!holder) return;
    if (!list.length) {
        holder.innerHTML = `<div class="admin-panel-card" style="text-align:center; color:#888; padding:35px;">No folders match the selected filters.</div>`;
        return;
    }

    const mains = list.filter(t => !t.parentPath);
    const subs = list.filter(t => Boolean(t.parentPath));
    let out = '';

    if (adminTopicScopeFilter !== 'SUB' && mains.length) {
        let usedMainIcons = new Set();
        let usedMainColors = new Set();
        out += `<div class="admin-topic-group-header"><span>🌟 Main Topics</span><span class="admin-topic-group-count">${mains.length}</span></div>`;
        mains.forEach((d, i) => { out += buildAdminTopicCardHtml(d, i, usedMainIcons, usedMainColors); });
    }
    if (adminTopicScopeFilter !== 'MAIN' && subs.length) {
        let lastParent = null;
        let usedSubIcons = new Set();
        let usedSubColors = new Set();
        out += `<div class="admin-topic-group-header" style="border-left-color:#38bdf8; background:rgba(56,189,248,0.08); border-color:rgba(56,189,248,0.25);"><span>📂 Subtopics & Chapters</span><span class="admin-topic-group-count" style="color:#38bdf8;">${subs.length}</span></div>`;
        subs.forEach((d, i) => {
            if (d.parentPath !== lastParent) {
                usedSubIcons = new Set();
                usedSubColors = new Set();
                lastParent = d.parentPath;
            }
            out += buildAdminTopicCardHtml(d, i + 4, usedSubIcons, usedSubColors);
        });
    }
    holder.innerHTML = out;
}

let activeEditFullPath = '';

function updateEditModalIconHelperUI() {
    const nameEl = document.getElementById('editTopicName');
    const typeEl = document.getElementById('editTopicType');
    const iconEl = document.getElementById('editTopicIcon');
    const badgeEl = document.getElementById('editModalLiveIconBadge');
    const statusEl = document.getElementById('editModalLiveIconStatus');
    if (!iconEl || !badgeEl || !statusEl) return;

    const folderName = (nameEl ? nameEl.value.trim() : '') || 'Folder';
    const folderType = typeEl ? typeEl.value : 'both';
    const rawIcon = iconEl.value.trim();

    if (rawIcon.toUpperCase() === 'NONE') {
        badgeEl.innerText = '🚫';
        badgeEl.style.opacity = '0.5';
        statusEl.innerHTML = `<span style="color:#ef4444; font-weight:700;">🚫 No Icon</span> (This folder will display without any icon)`;
    } else if (rawIcon) {
        badgeEl.innerText = rawIcon;
        badgeEl.style.opacity = '1';
        statusEl.innerHTML = `<span style="color:#10b981; font-weight:700;">✍️ Manual Icon: ${rawIcon}</span> (Overrides auto icon)`;
    } else {
        const autoIc = typeof getAutomaticIconForName === 'function'
            ? getAutomaticIconForName(folderName, folderType, activeEditFullPath)
            : '📘';
        badgeEl.innerText = autoIc;
        badgeEl.style.opacity = '1';
        statusEl.innerHTML = `<span style="color:#38bdf8; font-weight:700;">✨ Auto Icon: ${autoIc}</span> (Matched from folder name)`;
    }
}

function setEditModalIconAction(action) {
    const nameEl = document.getElementById('editTopicName');
    const typeEl = document.getElementById('editTopicType');
    const iconEl = document.getElementById('editTopicIcon');
    if (!iconEl) return;

    if (action === 'AUTO') {
        const folderName = (nameEl ? nameEl.value.trim() : '') || 'Folder';
        const folderType = typeEl ? typeEl.value : 'both';
        iconEl.value = typeof getAutomaticIconForName === 'function'
            ? getAutomaticIconForName(folderName, folderType, activeEditFullPath)
            : '📘';
    } else if (action === 'NONE') {
        iconEl.value = 'NONE';
    }
    updateEditModalIconHelperUI();
}

function openEditTopicModal(idToken, name, type, icon = '', fullPath = '') {
    activeEditFullPath = fullPath;
    document.getElementById('editTopicId').value = idToken;
    const nameEl = document.getElementById('editTopicName');
    const typeEl = document.getElementById('editTopicType');
    const iconEl = document.getElementById('editTopicIcon');

    if (nameEl) {
        nameEl.value = name;
        nameEl.oninput = updateEditModalIconHelperUI;
    }
    if (typeEl) {
        typeEl.value = type || 'both';
        typeEl.onchange = updateEditModalIconHelperUI;
    }
    if (iconEl) {
        iconEl.removeAttribute('maxlength');
        iconEl.setAttribute('maxlength', '16');
        iconEl.placeholder = 'Paste any icon/emoji here, or click Auto / Delete Icon below';
        iconEl.value = icon || '';
        iconEl.oninput = updateEditModalIconHelperUI;

        if (!document.getElementById('editModalIconControlBar')) {
            const bar = document.createElement('div');
            bar.id = 'editModalIconControlBar';
            bar.style.cssText = 'background:#111522; border:1px solid #2b354f; border-radius:10px; padding:10px 12px; margin-bottom:14px;';
            bar.innerHTML = `
                <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
                    <div style="display:flex; align-items:center; gap:10px;">
                        <div id="editModalLiveIconBadge" style="width:36px; height:36px; border-radius:8px; background:rgba(253,184,19,0.15); border:1px solid rgba(253,184,19,0.5); display:flex; align-items:center; justify-content:center; font-size:19px;">📘</div>
                        <div id="editModalLiveIconStatus" style="font-size:12px; color:#cbd5e1;"></div>
                    </div>
                    <div style="display:flex; gap:6px;">
                        <button type="button" onclick="setEditModalIconAction('AUTO')" style="background:rgba(56,189,248,0.15); color:#38bdf8; border:1px solid rgba(56,189,248,0.4); border-radius:6px; padding:6px 10px; font-size:11.5px; font-weight:700; cursor:pointer;">✨ Auto Icon</button>
                        <button type="button" onclick="setEditModalIconAction('NONE')" style="background:rgba(239,68,68,0.15); color:#ef4444; border:1px solid rgba(239,68,68,0.4); border-radius:6px; padding:6px 10px; font-size:11.5px; font-weight:700; cursor:pointer;">🚫 Delete Icon (No Icon)</button>
                    </div>
                </div>
            `;
            iconEl.parentNode.insertBefore(bar, iconEl.nextSibling);
        }
    }

    updateEditModalIconHelperUI();
    document.getElementById('editTopicModal').style.display = 'flex';
}

function closeEditTopicModal() {
    document.getElementById('editTopicModal').style.display = 'none';
}

async function saveEditedTopic() {
    const idToken = document.getElementById('editTopicId').value;
    const name = document.getElementById('editTopicName').value.trim();
    const type = document.getElementById('editTopicType').value;
    let rawIcon = document.getElementById('editTopicIcon').value.trim();
    if (!name) return alert('Folder name is required.');

    let finalIcon;
    if (rawIcon.toUpperCase() === 'NONE') {
        finalIcon = 'NONE';
    } else if (rawIcon) {
        finalIcon = rawIcon;
    } else {
        finalIcon = typeof getAutomaticIconForName === 'function'
            ? getAutomaticIconForName(name, type, activeEditFullPath)
            : '📘';
    }

    try {
        if (idToken.startsWith('doc:')) {
            await db.collection('custom_topics').doc(idToken.slice(4)).update({ name, type, icon: finalIcon });
        }
        if (activeEditFullPath) {
            topicOverrides.editedPaths = topicOverrides.editedPaths || {};
            topicOverrides.editedPaths[activeEditFullPath] = { displayName: name, type, icon: finalIcon };
            await db.collection('settings').doc('topic_overrides').set(topicOverrides, { merge: true });
        }
        closeEditTopicModal();
        showNotification(finalIcon === 'NONE' ? '✅ Saved without icon!' : `✅ Folder updated (${finalIcon})!`);
        await loadAdminTopicsList();
    } catch (e) {
        alert('Error: ' + e.message);
    }
}

async function deleteUnifiedTopic(idToken, fullPath) {
    if (!confirm(`Delete "${fullPath}" from the menu?`)) return;
    try {
        if (idToken.startsWith('doc:')) {
            await db.collection('custom_topics').doc(idToken.slice(4)).delete();
        }
        const snap = await db.collection('custom_topics').get();
        const batch = db.batch();
        let count = 0;
        snap.forEach(doc => {
            const d = doc.data();
            const p = (d.parentPath || '').trim();
            const f = p ? `${p} > ${d.name}` : d.name;
            if (f === fullPath || p === fullPath || p.startsWith(fullPath + ' > ')) {
                batch.delete(doc.ref);
                count++;
            }
        });
        if (count > 0) await batch.commit();

        topicOverrides.deletedPaths = Array.from(new Set([...(topicOverrides.deletedPaths || []), fullPath]));
        await db.collection('settings').doc('topic_overrides').set(topicOverrides, { merge: true });
        adminBulkSelectedPaths.delete(fullPath);
        showNotification('🗑️ Topic deleted!');
        await loadAdminTopicsList();
    } catch (e) {
        showNotification('❌ Delete error: ' + e.message);
    }
}

// ==========================================
// SIDEBAR & CUSTOM PRACTICE MANAGERS
// ==========================================
function initAdminSidebarLinksTab() {
    _buildAdminSidebarPickSelectors();
    renderAdminSidebarConfigLists();
}

function _buildAdminSidebarPickSelectors() {
    const box = document.getElementById('admin-sidebar-pick-selectors');
    if (!box) return;
    let html = '';
    for (let i = 0; i <= adminSidebarPickPath.length; i++) {
        const keys = getMergedChildKeysAtPath(adminSidebarPickPath.slice(0, i));
        if (!keys.length) break;
        html += `<select class="input-field" style="flex:1; min-width:170px; margin-bottom:0;" onchange="handleAdminSidebarPickChange(event, ${i})">`;
        html += `<option value="" ${!adminSidebarPickPath[i] ? 'selected' : ''}>${i === 0 ? '-- Select Main Topic --' : '-- Stop Here / Select Subtopic --'}</option>`;
        keys.forEach(k => {
            html += `<option value="${k.replace(/"/g, '&quot;')}" ${adminSidebarPickPath[i] === k ? 'selected' : ''}>${k}</option>`;
        });
        html += `</select>`;
        if (!adminSidebarPickPath[i]) break;
    }
    box.innerHTML = html;
    const txt = document.getElementById('admin-sidebar-pick-text');
    if (txt) txt.innerText = adminSidebarPickPath.length ? adminSidebarPickPath.join(' > ') : 'None selected';
}

function handleAdminSidebarPickChange(event, depth) {
    adminSidebarPickPath = adminSidebarPickPath.slice(0, depth);
    if (event.target.value !== '') adminSidebarPickPath.push(event.target.value);
    _buildAdminSidebarPickSelectors();
}

async function addTopicToSidebarSection() {
    if (!adminSidebarPickPath.length) return showNotification('⚠️ Select a folder first.');
    const sec = document.getElementById('adminSidebarSectionType').value;
    const customInput = document.getElementById('adminSidebarCustomTitle');
    const fullPath = adminSidebarPickPath.join(' > ');
    const leaf = adminSidebarPickPath[adminSidebarPickPath.length - 1].replace(/^\d+\.\s*/, '');
    const defaultTitle = adminSidebarPickPath.length > 1 ? `${leaf} (${adminSidebarPickPath[0].replace(/^\d+\.\s*/, '')})` : leaf;
    const title = (customInput && customInput.value.trim()) ? customInput.value.trim() : defaultTitle;

    const list = window.sidebarConfig[sec] || [];
    if (list.some(x => x.path === fullPath)) return showNotification('⚠️ Already in that section.');
    list.push({ id: 'sb_' + Date.now(), title, path: fullPath });
    window.sidebarConfig[sec] = list;

    await db.collection('settings').doc('sidebar_config').set(window.sidebarConfig, { merge: true });
    if (customInput) customInput.value = '';
    showNotification('✅ Added to Sidebar!');
    renderAdminSidebarConfigLists();
    if (typeof updateSidebarLinks === 'function') updateSidebarLinks();
}

async function removeSidebarConfigItem(sec, itemId) {
    window.sidebarConfig[sec] = (window.sidebarConfig[sec] || []).filter(x => x.id !== itemId);
    await db.collection('settings').doc('sidebar_config').set(window.sidebarConfig, { merge: true });
    showNotification('🗑️ Removed!');
    renderAdminSidebarConfigLists();
    if (typeof updateSidebarLinks === 'function') updateSidebarLinks();
}

async function clearAllSidebarSection(sec) {
    if (!confirm('Delete all manual items in this section?')) return;
    window.sidebarConfig[sec] = [];
    await db.collection('settings').doc('sidebar_config').set(window.sidebarConfig, { merge: true });
    renderAdminSidebarConfigLists();
    if (typeof updateSidebarLinks === 'function') updateSidebarLinks();
}

function renderAdminSidebarConfigLists() {
    const qEl = document.getElementById('admin-quick-links-list');
    const eEl = document.getElementById('admin-essential-practice-list');
    if (!qEl || !eEl) return;

    const draw = (arr, sec, col) => {
        if (!arr || !arr.length) return `<p style="color:#777; font-size:13px; text-align:center; padding:18px; border:1px dashed #2b2b36; border-radius:10px; margin:0;">No manual links added.</p>`;
        let usedIcons = new Set();
        let usedColors = new Set();
        return arr.map((it, idx) => {
            const th = typeof getAutoTopicTheme === 'function' ? getAutoTopicTheme(it.title, null, idx, usedColors, '📂', usedIcons, it.path) : { i: '📂', c: col };
            return `<div style="background:#1c1c24; border:1px solid #2b2b36; border-left:4px solid ${th.c}; border-radius:10px; padding:12px 15px; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center;">
                <div><div style="font-weight:700; color:#fff; font-size:14px;">${th.i} ${it.title}</div><div style="font-size:11px; color:var(--text-muted);">${it.path}</div></div>
                <button onclick="removeSidebarConfigItem('${sec}', '${it.id}')" style="background:rgba(239,68,68,0.15); border:1px solid rgba(239,68,68,0.4); color:var(--wrong-red); padding:6px 12px; border-radius:6px; cursor:pointer; font-weight:bold;">Delete</button>
            </div>`;
        }).join('');
    };
    qEl.innerHTML = draw(window.sidebarConfig.quickLinks, 'quickLinks', '#a855f7');
    eEl.innerHTML = draw(window.sidebarConfig.essentialPractice, 'essentialPractice', '#38bdf8');
}

function getAllCandidateSubjectsForExam(examKey) {
    if (!examKey) return [];
    const map = new Map();
    (window.customPracticeConfig?.exams?.[examKey]?.subjects || []).forEach(s => {
        map.set(s.path, { path: s.path, label: (s.label || s.path.split(' > ').pop()).replace(/^\d+\.\s*/, '') });
    });
    if (typeof buildCwCatalogForExam === 'function') {
        buildCwCatalogForExam(examKey, true).forEach(s => {
            if (!map.has(s.fullPath)) map.set(s.fullPath, { path: s.fullPath, label: s.label });
        });
    }
    getMergedChildKeysAtPath([examKey]).forEach(k => {
        if (k === 'MCQs Practice' || k === 'Mock Test') {
            getMergedChildKeysAtPath([examKey, k]).forEach(sc => {
                const f = `${examKey} > ${k} > ${sc}`;
                if (!map.has(f)) map.set(f, { path: f, label: sc.replace(/^\d+\.\s*/, '') });
            });
        } else {
            const f = `${examKey} > ${k}`;
            if (!map.has(f)) map.set(f, { path: f, label: k.replace(/^\d+\.\s*/, '') });
        }
    });
    return Array.from(map.values());
}

async function toggleExamInCustomPractice(examKey, removeExam) {
    window.customPracticeConfig = window.customPracticeConfig || { exams: {}, excludedExams: [] };
    let excluded = new Set(Array.isArray(window.customPracticeConfig.excludedExams) ? window.customPracticeConfig.excludedExams : []);
    if (removeExam) {
        if (!confirm(`Remove "${examKey.replace(/^\d+\.\s*/, '')}" from Custom Practice Setup? (It will stay on the Home page, just hidden from Custom Practice)`)) return;
        excluded.add(examKey);
    } else {
        excluded.delete(examKey);
    }
    window.customPracticeConfig.excludedExams = Array.from(excluded);
    await saveAdminCustomPracticeConfig();
    showNotification(removeExam ? `🗑️ Removed "${examKey}" from Custom Practice!` : `✅ Restored "${examKey}" to Custom Practice!`);
    initAdminCustomPracticeTab();
}

function initAdminCustomPracticeTab() {
    const sel = document.getElementById('adminCpExamSelect');
    if (!sel) return;
    window.customPracticeConfig = window.customPracticeConfig || { exams: {}, excludedExams: [] };
    const excludedSet = new Set(Array.isArray(window.customPracticeConfig.excludedExams) ? window.customPracticeConfig.excludedExams : []);
    const allExams = getMergedChildKeysAtPath([]);
    const activeExams = allExams.filter(k => !excludedSet.has(k));
    const removedExams = allExams.filter(k => excludedSet.has(k));

    if (!adminCpSelectedExam || !activeExams.includes(adminCpSelectedExam)) {
        adminCpSelectedExam = activeExams[0] || '';
    }

    sel.innerHTML = activeExams.length
        ? activeExams.map(k => `<option value="${k.replace(/"/g, '&quot;')}" ${k === adminCpSelectedExam ? 'selected' : ''}>${k.replace(/^\d+\.\s*/, '')}</option>`).join('')
        : `<option value="">-- No Active Exams in Custom Practice --</option>`;

    // Inject a clean Exam Category Manager Bar right next to the dropdown so Admin can delete "Board" (or any exam) from Custom Practice in 1 click!
    let examMgrBar = document.getElementById('adminCpExamCategoryControlBar');
    if (!examMgrBar) {
        examMgrBar = document.createElement('div');
        examMgrBar.id = 'adminCpExamCategoryControlBar';
        examMgrBar.style.marginTop = '12px';
        sel.parentNode.appendChild(examMgrBar);
    }

    let activeChips = activeExams.map(k => {
        let esc = k.replace(/'/g, "\\'");
        let clean = k.replace(/^\d+\.\s*/, '');
        let isCur = k === adminCpSelectedExam;
        return `<div style="display:inline-flex; align-items:center; gap:8px; background:${isCur ? 'rgba(253,184,19,0.16)' : '#181c2a'}; border:1px solid ${isCur ? '#fdb813' : '#2b354f'}; padding:6px 12px; border-radius:20px; font-size:12.5px; font-weight:700; color:#fff;">
            <span style="cursor:pointer;" onclick="handleAdminCpExamChange('${esc}')">${clean}</span>
            <button type="button" onclick="toggleExamInCustomPractice('${esc}', true)" title="Remove ${clean} from Custom Practice" style="background:rgba(239,68,68,0.2); border:none; color:#ef4444; border-radius:50%; width:20px; height:20px; cursor:pointer; font-weight:bold; font-size:11px;">✕</button>
        </div>`;
    }).join('');

    let removedChips = removedExams.map(k => {
        let esc = k.replace(/'/g, "\\'");
        let clean = k.replace(/^\d+\.\s*/, '');
        return `<button type="button" onclick="toggleExamInCustomPractice('${esc}', false)" style="background:rgba(16,185,129,0.12); border:1px dashed rgba(16,185,129,0.45); color:#10b981; padding:5px 11px; border-radius:20px; font-size:11.5px; font-weight:700; cursor:pointer;">+ Restore ${clean}</button>`;
    }).join('');

    examMgrBar.innerHTML = `
        <div style="background:#111522; border:1px solid #2b354f; border-radius:12px; padding:12px 15px;">
            <div style="font-size:11.5px; color:#94a3b8; font-weight:700; margin-bottom:8px; text-transform:uppercase;">Active Exam Categories in Custom Practice (Click ✕ to remove an exam like "Board"):</div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                ${activeChips || '<span style="color:#888; font-size:12px;">None active</span>'}
                ${removedChips}
            </div>
        </div>
    `;

    // If current exam hasn't been saved in customPracticeConfig yet, auto-populate its subjects once so you can see & delete individual subjects immediately!
    if (adminCpSelectedExam && (!window.customPracticeConfig.exams || !window.customPracticeConfig.exams[adminCpSelectedExam])) {
        const scanned = typeof buildCwCatalogForExam === 'function' ? buildCwCatalogForExam(adminCpSelectedExam, true) : [];
        if (scanned.length > 0) {
            window.customPracticeConfig.exams = window.customPracticeConfig.exams || {};
            window.customPracticeConfig.exams[adminCpSelectedExam] = {
                subjects: scanned.map(s => ({
                    path: s.fullPath,
                    label: s.label,
                    chapters: (s.chapters || []).map(c => ({ path: c.fullPath, label: c.label }))
                }))
            };
        }
    }

    adminCpSubjectPickPath = [];
    adminCpChapterPickPath = [];
    _buildAdminCpSubjectPickSelectors();
    _syncAdminCpTargetSubjectDropdown();
    _buildAdminCpChapterPickSelectors();
    renderAdminCpConfiguredList();
}

function handleAdminCpExamChange(examKey) {
    adminCpSelectedExam = examKey;
    const sel = document.getElementById('adminCpExamSelect');
    if (sel) sel.value = examKey;
    initAdminCustomPracticeTab();
}

function _buildAdminCpSubjectPickSelectors() {
    const box = document.getElementById('admin-cp-subj-selectors');
    const txt = document.getElementById('admin-cp-subj-path-text');
    if (!box) return;
    if (!adminCpSelectedExam) {
        box.innerHTML = `<span style="color:#888; font-size:12px;">Select or restore an exam above first.</span>`;
        return;
    }
    let html = '';
    for (let i = 0; i <= adminCpSubjectPickPath.length; i++) {
        const keys = getMergedChildKeysAtPath([adminCpSelectedExam, ...adminCpSubjectPickPath.slice(0, i)]);
        if (!keys.length) break;
        html += `<select class="input-field" style="flex:1; min-width:160px; margin-bottom:0;" onchange="handleAdminCpSubjPickChange(event, ${i})">`;
        html += `<option value="" ${!adminCpSubjectPickPath[i] ? 'selected' : ''}>-- Select Folder --</option>`;
        keys.forEach(k => {
            html += `<option value="${k.replace(/"/g, '&quot;')}" ${adminCpSubjectPickPath[i] === k ? 'selected' : ''}>${k}</option>`;
        });
        html += `</select>`;
        if (!adminCpSubjectPickPath[i]) break;
    }
    box.innerHTML = html || `<span style="color:#f59e0b; font-size:12px;">No subfolders under ${adminCpSelectedExam} yet.</span>`;
    if (txt) txt.innerText = adminCpSubjectPickPath.length ? `${adminCpSelectedExam} > ${adminCpSubjectPickPath.join(' > ')}` : 'None';
}

function handleAdminCpSubjPickChange(event, depth) {
    adminCpSubjectPickPath = adminCpSubjectPickPath.slice(0, depth);
    if (event.target.value !== '') adminCpSubjectPickPath.push(event.target.value);
    _buildAdminCpSubjectPickSelectors();
}

function _syncAdminCpTargetSubjectDropdown() {
    const sel = document.getElementById('adminCpTargetSubjSelect');
    if (!sel) return;
    const configured = window.customPracticeConfig?.exams?.[adminCpSelectedExam]?.subjects || [];
    const cands = configured.length > 0 ? configured : getAllCandidateSubjectsForExam(adminCpSelectedExam);
    if (!cands.length) {
        adminCpTargetSubjectPath = '';
        sel.innerHTML = `<option value="">-- No Subjects Yet --</option>`;
        return;
    }
    if (!adminCpTargetSubjectPath || !cands.some(s => s.path === adminCpTargetSubjectPath)) {
        adminCpTargetSubjectPath = cands[0].path;
    }
    sel.innerHTML = cands.map(s => `<option value="${s.path.replace(/"/g, '&quot;')}" ${s.path === adminCpTargetSubjectPath ? 'selected' : ''}>📘 ${s.label} (${s.path})</option>`).join('');
}

function handleAdminCpTargetSubjChange(subjPath) {
    adminCpTargetSubjectPath = subjPath;
    adminCpChapterPickPath = [];
    _buildAdminCpChapterPickSelectors();
}

function _buildAdminCpChapterPickSelectors() {
    const box = document.getElementById('admin-cp-chap-selectors');
    const txt = document.getElementById('admin-cp-chap-path-text');
    if (!box || !adminCpTargetSubjectPath) return;
    const base = adminCpTargetSubjectPath.split(' > ').filter(Boolean);
    let html = '';
    for (let i = 0; i <= adminCpChapterPickPath.length; i++) {
        const keys = getMergedChildKeysAtPath([...base, ...adminCpChapterPickPath.slice(0, i)]).filter(k => typeof isCwDifficultyFolder === 'function' ? !isCwDifficultyFolder(k) : true);
        if (!keys.length) break;
        html += `<select class="input-field" style="flex:1; min-width:160px; margin-bottom:0;" onchange="handleAdminCpChapPickChange(event, ${i})">`;
        html += `<option value="" ${!adminCpChapterPickPath[i] ? 'selected' : ''}>-- Select Chapter --</option>`;
        keys.forEach(k => {
            html += `<option value="${k.replace(/"/g, '&quot;')}" ${adminCpChapterPickPath[i] === k ? 'selected' : ''}>${k}</option>`;
        });
        html += `</select>`;
        if (!adminCpChapterPickPath[i]) break;
    }
    box.innerHTML = html || `<span style="color:#f59e0b; font-size:12px;">No chapters inside selected subject yet.</span>`;
    if (txt) txt.innerText = adminCpChapterPickPath.length ? `${adminCpTargetSubjectPath} > ${adminCpChapterPickPath.join(' > ')}` : 'None';
}

function handleAdminCpChapPickChange(event, depth) {
    adminCpChapterPickPath = adminCpChapterPickPath.slice(0, depth);
    if (event.target.value !== '') adminCpChapterPickPath.push(event.target.value);
    _buildAdminCpChapterPickSelectors();
}

async function saveAdminCustomPracticeConfig() {
    await db.collection('settings').doc('custom_practice_config').set(window.customPracticeConfig, { merge: true });
}

function collectDirectChaptersFromAppData(subjPath) {
    const base = subjPath.split(' > ').filter(Boolean);
    return getMergedChildKeysAtPath(base)
        .filter(k => typeof isCwDifficultyFolder === 'function' ? !isCwDifficultyFolder(k) : true)
        .map(k => ({ path: `${subjPath} > ${k}`, label: k.replace(/^\d+\.\s*/, '') }));
}

async function addSubjectToCustomPractice(withChaps = false) {
    if (!adminCpSelectedExam || !adminCpSubjectPickPath.length) return showNotification('⚠️ Select a Subject folder first.');
    const full = `${adminCpSelectedExam} > ${adminCpSubjectPickPath.join(' > ')}`;
    const lbl = adminCpSubjectPickPath[adminCpSubjectPickPath.length - 1].replace(/^\d+\.\s*/, '');
    window.customPracticeConfig.exams = window.customPracticeConfig.exams || {};
    window.customPracticeConfig.exams[adminCpSelectedExam] = window.customPracticeConfig.exams[adminCpSelectedExam] || { subjects: [] };
    const list = window.customPracticeConfig.exams[adminCpSelectedExam].subjects;
    if (list.some(s => s.path === full)) return showNotification('⚠️ Subject already added.');
    list.push({ path: full, label: lbl, chapters: withChaps ? collectDirectChaptersFromAppData(full) : [] });
    adminCpTargetSubjectPath = full;
    await saveAdminCustomPracticeConfig();
    showNotification(`✅ Subject "${lbl}" added!`);
    _syncAdminCpTargetSubjectDropdown();
    _buildAdminCpChapterPickSelectors();
    renderAdminCpConfiguredList();
}

async function addChapterToCustomPractice() {
    if (!adminCpSelectedExam || !adminCpTargetSubjectPath || !adminCpChapterPickPath.length) return showNotification('⚠️ Select a Subject and Chapter first.');
    const fullChap = `${adminCpTargetSubjectPath} > ${adminCpChapterPickPath.join(' > ')}`;
    const lbl = adminCpChapterPickPath[adminCpChapterPickPath.length - 1].replace(/^\d+\.\s*/, '');
    window.customPracticeConfig.exams = window.customPracticeConfig.exams || {};
    window.customPracticeConfig.exams[adminCpSelectedExam] = window.customPracticeConfig.exams[adminCpSelectedExam] || { subjects: [] };
    const list = window.customPracticeConfig.exams[adminCpSelectedExam].subjects;
    let subj = list.find(s => s.path === adminCpTargetSubjectPath);
    if (!subj) {
        subj = { path: adminCpTargetSubjectPath, label: adminCpTargetSubjectPath.split(' > ').pop().replace(/^\d+\.\s*/, ''), chapters: [] };
        list.push(subj);
    }
    subj.chapters = subj.chapters || [];
    if (subj.chapters.some(c => c.path === fullChap)) return showNotification('⚠️ Chapter already added.');
    subj.chapters.push({ path: fullChap, label: lbl });
    await saveAdminCustomPracticeConfig();
    showNotification(`✅ Chapter "${lbl}" added!`);
    renderAdminCpConfiguredList();
}

async function addAllChaptersForConfiguredSubject(subjPath) {
    const list = window.customPracticeConfig.exams?.[adminCpSelectedExam]?.subjects || [];
    const subj = list.find(s => s.path === subjPath);
    if (!subj) return;
    const existing = new Set((subj.chapters || []).map(c => c.path));
    collectDirectChaptersFromAppData(subjPath).forEach(ch => {
        if (!existing.has(ch.path)) subj.chapters.push(ch);
    });
    await saveAdminCustomPracticeConfig();
    showNotification('✅ Imported chapters!');
    renderAdminCpConfiguredList();
}

async function removeSubjectFromCustomPractice(subjPath) {
    if (!confirm('Remove this Subject from Custom Practice?')) return;
    const list = window.customPracticeConfig.exams?.[adminCpSelectedExam]?.subjects || [];
    window.customPracticeConfig.exams[adminCpSelectedExam].subjects = list.filter(s => s.path !== subjPath);
    await saveAdminCustomPracticeConfig();
    _syncAdminCpTargetSubjectDropdown();
    renderAdminCpConfiguredList();
}

async function removeChapterFromCustomPractice(subjPath, chapPath) {
    const subj = (window.customPracticeConfig.exams?.[adminCpSelectedExam]?.subjects || []).find(s => s.path === subjPath);
    if (!subj) return;
    subj.chapters = (subj.chapters || []).filter(c => c.path !== chapPath);
    await saveAdminCustomPracticeConfig();
    renderAdminCpConfiguredList();
}

async function autoImportExamToCustomPractice() {
    if (!adminCpSelectedExam) return;
    if (window.customPracticeConfig.exams) delete window.customPracticeConfig.exams[adminCpSelectedExam];
    const scanned = typeof buildCwCatalogForExam === 'function' ? buildCwCatalogForExam(adminCpSelectedExam, true) : [];
    window.customPracticeConfig.exams = window.customPracticeConfig.exams || {};
    window.customPracticeConfig.exams[adminCpSelectedExam] = {
        subjects: scanned.map(s => ({
            path: s.fullPath,
            label: s.label,
            chapters: (s.chapters || []).map(c => ({ path: c.fullPath, label: c.label }))
        }))
    };
    await saveAdminCustomPracticeConfig();
    showNotification(`✅ Imported ${scanned.length} subject(s)!`);
    _syncAdminCpTargetSubjectDropdown();
    _buildAdminCpChapterPickSelectors();
    renderAdminCpConfiguredList();
}

async function clearExamCustomPracticeConfig() {
    if (!adminCpSelectedExam || !confirm(`Clear all Custom Practice subjects for ${adminCpSelectedExam}?`)) return;
    window.customPracticeConfig.exams = window.customPracticeConfig.exams || {};
    window.customPracticeConfig.exams[adminCpSelectedExam] = { subjects: [] };
    await saveAdminCustomPracticeConfig();
    _syncAdminCpTargetSubjectDropdown();
    renderAdminCpConfiguredList();
}

function renderAdminCpConfiguredList() {
    const box = document.getElementById('admin-cp-configured-list');
    if (!box) return;
    if (!adminCpSelectedExam) {
        box.innerHTML = `<div class="admin-panel-card" style="text-align:center; color:#888; padding:30px;">No Exam Category selected.</div>`;
        return;
    }
    const subjects = window.customPracticeConfig.exams?.[adminCpSelectedExam]?.subjects || [];
    if (!subjects.length) {
        box.innerHTML = `<div class="admin-panel-card" style="text-align:center; color:#888; padding:30px;">No Subjects configured for <b>${adminCpSelectedExam}</b>. Click <b>⚡ Auto-Import</b> above or add a Subject folder.</div>`;
        return;
    }
    let usedSubjIcons = new Set();
    let usedSubjColors = new Set();
    box.innerHTML = subjects.map((s, i) => {
        const th = typeof getAutoTopicTheme === 'function' ? getAutoTopicTheme(s.label, null, i, usedSubjColors, '📘', usedSubjIcons, s.path) : { i: '📘', c: '#fdb813' };
        const escS = s.path.replace(/'/g, "\\'");
        const chaps = s.chapters || [];
        const chips = chaps.length
            ? chaps.map(c => `<div class="admin-chap-chip"><span>${c.label}</span><button onclick="removeChapterFromCustomPractice('${escS}', '${c.path.replace(/'/g, "\\'")}')">✕</button></div>`).join('')
            : `<span style="color:#777; font-size:12px;">Uses all questions under ${s.label}.</span>`;
        return `<div class="admin-panel-card" style="border-left:4px solid ${th.c}; padding:20px; margin-bottom:16px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; border-bottom:1px solid #2b2b36; padding-bottom:12px;">
                <div><b style="font-size:17px; color:#fff;">${th.i} ${s.label}</b> <span style="font-size:11px; color:#888;">(${chaps.length} Chapters)</span></div>
                <div style="display:flex; gap:8px;">
                    <button class="btn-exam" onclick="addAllChaptersForConfiguredSubject('${escS}')" style="background:rgba(56,189,248,0.12); color:#38bdf8; border:1px solid rgba(56,189,248,0.35); padding:6px 12px; font-size:11.5px;">+ Import Chapters</button>
                    <button class="btn-exam" onclick="removeSubjectFromCustomPractice('${escS}')" style="background:rgba(239,68,68,0.15); color:var(--wrong-red); border:1px solid rgba(239,68,68,0.35); padding:6px 12px; font-size:11.5px;">🗑️ Delete Subject</button>
                </div>
            </div>
            <div class="admin-chip-list">${chips}</div>
        </div>`;
    }).join('');
}
// ==========================================
// SUBTOPIC SEARCH BARS MANAGER (SCOPED SECONDARY SEARCH)
// ==========================================
let adminSubSearchPickPath = [];

async function initAdminSubtopicSearchTab() {
    try {
        const doc = await db.collection('settings').doc('subtopic_search_config').get();
        if (doc.exists && doc.data()) {
            window.subtopicSearchConfig = {
                enabledPaths: doc.data().enabledPaths || {},
                autoThreshold: doc.data().autoThreshold !== undefined ? Number(doc.data().autoThreshold) : 8
            };
            localStorage.setItem('mcqs_subtopic_search_cfg_v1', JSON.stringify(window.subtopicSearchConfig));
        }
    } catch (e) {}
    _buildAdminSubSearchPickSelectors();
    renderAdminActiveSubSearchList();
}

function _buildAdminSubSearchPickSelectors() {
    const box = document.getElementById('admin-subsearch-pick-selectors');
    if (!box) return;
    let html = '';
    for (let i = 0; i <= adminSubSearchPickPath.length; i++) {
        const keys = getMergedChildKeysAtPath(adminSubSearchPickPath.slice(0, i));
        if (!keys.length) break;
        html += `<select class="input-field" style="flex:1; min-width:170px; margin-bottom:0;" onchange="handleAdminSubSearchPickChange(event, ${i})">`;
        html += `<option value="" ${!adminSubSearchPickPath[i] ? 'selected' : ''}>${i === 0 ? '-- Select Main Exam / Category --' : '-- Stop Here / Select Subtopic --'}</option>`;
        keys.forEach(k => {
            html += `<option value="${k.replace(/"/g, '&quot;')}" ${adminSubSearchPickPath[i] === k ? 'selected' : ''}>${k}</option>`;
        });
        html += `</select>`;
        if (!adminSubSearchPickPath[i]) break;
    }
    box.innerHTML = html;

    const fullPath = adminSubSearchPickPath.join(' > ');
    const txt = document.getElementById('admin-subsearch-pick-text');
    if (txt) txt.innerText = fullPath || 'None selected';

    syncSubSearchFormInputsForSelectedPath();
}

function handleAdminSubSearchPickChange(event, depth) {
    adminSubSearchPickPath = adminSubSearchPickPath.slice(0, depth);
    if (event.target.value !== '') adminSubSearchPickPath.push(event.target.value);
    _buildAdminSubSearchPickSelectors();
}

function syncSubSearchFormInputsForSelectedPath() {
    const fullPath = adminSubSearchPickPath.join(' > ');
    const enableCb = document.getElementById('subSearchToggleState');
    const childrenCb = document.getElementById('subSearchIncludeChildrenToggle');
    const phInput = document.getElementById('subSearchPlaceholderInput');
    if (!enableCb || !childrenCb || !phInput) return;

    const map = (window.subtopicSearchConfig && window.subtopicSearchConfig.enabledPaths) || {};
    const entry = map[fullPath];

    if (entry && typeof entry === 'object') {
        enableCb.checked = entry.enabled !== false;
        childrenCb.checked = Boolean(entry.includeChildren);
        phInput.value = entry.placeholder || '';
    } else if (typeof entry === 'boolean') {
        enableCb.checked = entry;
        childrenCb.checked = false;
        phInput.value = '';
    } else {
        enableCb.checked = true;
        childrenCb.checked = false;
        phInput.value = '';
    }
}

async function saveSubtopicSearchConfigToFirestore() {
    window.subtopicSearchConfig = window.subtopicSearchConfig || { enabledPaths: {}, autoThreshold: 8 };
    await db.collection('settings').doc('subtopic_search_config').set(window.subtopicSearchConfig, { merge: true });
    try {
        localStorage.setItem('mcqs_subtopic_search_cfg_v1', JSON.stringify(window.subtopicSearchConfig));
    } catch (e) {}
}

async function saveSubtopicSearchConfigForSelectedPath() {
    if (!adminSubSearchPickPath.length) {
        return showNotification('⚠️ Select a folder path first.');
    }
    const fullPath = adminSubSearchPickPath.join(' > ');
    const enabled = document.getElementById('subSearchToggleState')?.checked ?? true;
    const includeChildren = document.getElementById('subSearchIncludeChildrenToggle')?.checked ?? false;
    const placeholder = (document.getElementById('subSearchPlaceholderInput')?.value || '').trim();

    window.subtopicSearchConfig = window.subtopicSearchConfig || { enabledPaths: {}, autoThreshold: 8 };
    window.subtopicSearchConfig.enabledPaths = window.subtopicSearchConfig.enabledPaths || {};
    window.subtopicSearchConfig.enabledPaths[fullPath] = {
        enabled: enabled,
        includeChildren: includeChildren,
        placeholder: placeholder,
        updatedAt: Date.now()
    };

    try {
        await saveSubtopicSearchConfigToFirestore();
        showNotification(`✅ Secondary Search Bar ${enabled ? 'enabled' : 'updated'} for "${fullPath}"!`);
        renderAdminActiveSubSearchList();
    } catch (e) {
        showNotification('❌ Error saving search bar config: ' + e.message);
    }
}

async function disableSubtopicSearchForSelectedPath() {
    if (!adminSubSearchPickPath.length) {
        return showNotification('⚠️ Select a folder path first.');
    }
    const fullPath = adminSubSearchPickPath.join(' > ');
    window.subtopicSearchConfig = window.subtopicSearchConfig || { enabledPaths: {}, autoThreshold: 8 };
    window.subtopicSearchConfig.enabledPaths = window.subtopicSearchConfig.enabledPaths || {};
    window.subtopicSearchConfig.enabledPaths[fullPath] = {
        enabled: false,
        includeChildren: false,
        placeholder: '',
        updatedAt: Date.now()
    };

    try {
        await saveSubtopicSearchConfigToFirestore();
        syncSubSearchFormInputsForSelectedPath();
        showNotification(`🚫 Search bar disabled on "${fullPath}".`);
        renderAdminActiveSubSearchList();
    } catch (e) {
        showNotification('❌ Error: ' + e.message);
    }
}

async function removeSubtopicSearchRule(fullPath) {
    if (!window.subtopicSearchConfig || !window.subtopicSearchConfig.enabledPaths) return;
    delete window.subtopicSearchConfig.enabledPaths[fullPath];
    try {
        await saveSubtopicSearchConfigToFirestore();
        showNotification('🗑️ Search bar rule removed.');
        renderAdminActiveSubSearchList();
    } catch (e) {
        showNotification('❌ Error: ' + e.message);
    }
}

async function quickToggleSubtopicSearchOnCard(fullPath) {
    window.subtopicSearchConfig = window.subtopicSearchConfig || { enabledPaths: {}, autoThreshold: 8 };
    window.subtopicSearchConfig.enabledPaths = window.subtopicSearchConfig.enabledPaths || {};
    const current = window.subtopicSearchConfig.enabledPaths[fullPath];
    const currentlyOn = current && (current === true || current.enabled !== false);

    if (currentlyOn) {
        window.subtopicSearchConfig.enabledPaths[fullPath] = { enabled: false, includeChildren: false, placeholder: '' };
    } else {
        window.subtopicSearchConfig.enabledPaths[fullPath] = { enabled: true, includeChildren: true, placeholder: '' };
    }

    try {
        await saveSubtopicSearchConfigToFirestore();
        showNotification(`🔍 Secondary Search Bar ${!currentlyOn ? 'ENABLED' : 'DISABLED'} on "${fullPath}"!`);
        renderAdminTopicsList(currentFilteredAdminTopics);
    } catch (e) {
        showNotification('❌ Error toggling search bar: ' + e.message);
    }
}

function renderAdminActiveSubSearchList() {
    const listEl = document.getElementById('admin-active-subsearch-list');
    if (!listEl) return;

    const map = (window.subtopicSearchConfig && window.subtopicSearchConfig.enabledPaths) || {};
    const keys = Object.keys(map);

    if (keys.length === 0) {
        listEl.innerHTML = `<p style="color:#888; font-size:13px; text-align:center; padding:22px; border:1px dashed #2b2b36; border-radius:10px; margin:0;">No custom folder search rules saved yet. Note: <b>Board &gt; Class 9–12</b> folders automatically display a search bar once 4+ states/boards are added inside them!</p>`;
        return;
    }

    let usedIcons = new Set();
    let usedColors = new Set();
    listEl.innerHTML = keys.map((pathStr, idx) => {
        const cfg = map[pathStr];
        const isEnabled = cfg === true || (cfg && cfg.enabled !== false);
        const incChildren = cfg && cfg.includeChildren;
        const leaf = pathStr.split(' > ').pop() || pathStr;
        const th = typeof getAutoTopicTheme === 'function'
            ? getAutoTopicTheme(leaf, null, idx, usedColors, '🔍', usedIcons, pathStr)
            : { i: '🔍', c: '#38bdf8' };
        const escPath = pathStr.replace(/'/g, "\\'");

        return `
        <div style="background:#1c1c24; border:1px solid #2b2b36; border-left:4px solid ${isEnabled ? th.c : '#ef4444'}; border-radius:10px; padding:14px 18px; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
            <div>
                <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                    <b style="color:#fff; font-size:15px;">${th.i} ${pathStr}</b>
                    <span style="font-size:10.5px; padding:3px 9px; border-radius:20px; font-weight:800; background:${isEnabled ? 'rgba(16,185,129,0.18)' : 'rgba(239,68,68,0.18)'}; color:${isEnabled ? '#10b981' : '#ef4444'};">${isEnabled ? 'SEARCH BAR ON' : 'DISABLED'}</span>
                    ${incChildren ? `<span style="font-size:10.5px; padding:3px 9px; border-radius:20px; font-weight:700; background:rgba(56,189,248,0.15); color:#38bdf8;">+ Includes Subfolders</span>` : ''}
                </div>
                ${cfg && cfg.placeholder ? `<div style="font-size:12px; color:#94a3b8; margin-top:4px;">Placeholder: "${cfg.placeholder}"</div>` : ''}
            </div>
            <div style="display:flex; gap:8px;">
                <button onclick="removeSubtopicSearchRule('${escPath}')" style="background:rgba(239,68,68,0.15); border:1px solid rgba(239,68,68,0.4); color:var(--wrong-red); padding:7px 14px; border-radius:8px; cursor:pointer; font-weight:bold; font-size:12px;">Delete Rule</button>
            </div>
        </div>`;
    }).join('');
}

// ==========================================
// MULTI-TARGET CREATE TOPIC & RAPID UPLOAD ENGINE
// ==========================================
function _buildAdminNewTopicSelectors() {
    const box = document.getElementById('dynamic-new-path-selectors');
    if (!box) return;
    let html = '';
    for (let i = 0; i <= adminNewTopicPath.length; i++) {
        const keys = getMergedChildKeysAtPath(adminNewTopicPath.slice(0, i));
        if (!keys.length) break;
        html += `<select class="input-field" style="flex:1; min-width:160px; margin-bottom:0;" onchange="handleAdminNewTopicPathChange(event, ${i})">`;
        html += `<option value="">-- Stop Here / Select Child --</option>`;
        keys.forEach(k => {
            html += `<option value="${k.replace(/"/g, '&quot;')}" ${adminNewTopicPath[i] === k ? 'selected' : ''}>${k}</option>`;
        });
        html += `</select>`;
        if (!adminNewTopicPath[i]) break;
    }
    box.innerHTML = html;
    renderAdminMultiTargetSelector();
    updateAdminDestinationSummaryText();
    updateLiveAutoIconPreview();
}

function renderAdminMultiTargetSelector() {
    const box = document.getElementById('admin-multi-target-container');
    if (!box) return;
    const children = getMergedChildKeysAtPath(adminNewTopicPath);
    adminMultiTargetChildren = adminMultiTargetChildren.filter(c => children.includes(c));
    if (!children.length) { box.innerHTML = ''; return; }

    const parentPathStr = adminNewTopicPath.join(' > ');
    const parentName = adminNewTopicPath.length ? adminNewTopicPath[adminNewTopicPath.length - 1].replace(/^\d+\.\s*/, '') : 'Root';
    let usedIcons = new Set();
    let usedColors = new Set();
    const grid = children.map((c, idx) => {
        const ck = adminMultiTargetChildren.includes(c);
        const childFull = parentPathStr ? `${parentPathStr} > ${c}` : c;
        const th = typeof getAutoTopicTheme === 'function'
            ? getAutoTopicTheme(c, null, idx, usedColors, '📁', usedIcons, childFull)
            : { i: '📁' };
        return `<label class="admin-target-item ${ck ? 'checked' : ''}" id="admTargetItem_${idx}">
            <input type="checkbox" ${ck ? 'checked' : ''} onchange="toggleAdminMultiTargetChild('${c.replace(/'/g, "\\'")}', this.checked, ${idx})">
            <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${th.i} ${c.replace(/^\d+\.\s*/, '')}</span>
        </label>`;
    }).join('');

    box.innerHTML = `<div class="admin-multi-target-box">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
            <span style="font-size:12px; font-weight:800; color:#38bdf8;">🎯 1B. Multi-Target Batch Selector Inside "${parentName}" (Optional)</span>
            <div style="display:flex; gap:8px;">
                <button type="button" onclick="selectAllAdminMultiTargetChildren(true)" style="background:rgba(56,189,248,0.15); color:#38bdf8; border:1px solid rgba(56,189,248,0.4); border-radius:6px; padding:4px 10px; font-size:11px; font-weight:700; cursor:pointer;">☑️ Select All (${children.length})</button>
                <button type="button" onclick="selectAllAdminMultiTargetChildren(false)" style="background:rgba(255,255,255,0.06); color:#aaa; border:1px solid #333; border-radius:6px; padding:4px 10px; font-size:11px; font-weight:700; cursor:pointer;">Clear</button>
            </div>
        </div>
        <div class="admin-multi-target-grid">${grid}</div>
    </div>`;
}

function toggleAdminMultiTargetChild(key, checked, idx) {
    if (checked && !adminMultiTargetChildren.includes(key)) adminMultiTargetChildren.push(key);
    else if (!checked) adminMultiTargetChildren = adminMultiTargetChildren.filter(c => c !== key);
    const el = document.getElementById('admTargetItem_' + idx);
    if (el) el.classList.toggle('checked', checked);
    updateAdminDestinationSummaryText();
}

function selectAllAdminMultiTargetChildren(all) {
    adminMultiTargetChildren = all ? [...getMergedChildKeysAtPath(adminNewTopicPath)] : [];
    renderAdminMultiTargetSelector();
    updateAdminDestinationSummaryText();
}

function updateAdminDestinationSummaryText() {
    const el = document.getElementById('new-topic-path-text');
    if (!el) return;
    const base = adminNewTopicPath.length ? adminNewTopicPath.join(' > ') : 'Root (Main Menu)';
    el.innerHTML = adminMultiTargetChildren.length
        ? `<span style="color:#38bdf8; font-weight:800;">${adminMultiTargetChildren.length} Selected Folders under ${base}</span>`
        : `<span style="color:#fff;">${base}</span>`;
}

function handleAdminNewTopicPathChange(event, depth) {
    adminNewTopicPath = adminNewTopicPath.slice(0, depth);
    if (event.target.value !== '') adminNewTopicPath.push(event.target.value);
    adminMultiTargetChildren = [];
    _buildAdminNewTopicSelectors();
}

async function createCustomTopic() {
    const input = document.getElementById('newFolderName');
    const names = parseFolderNamesList(input ? input.value.trim() : '');
    if (!names.length) return showNotification('⚠️ Enter at least one folder name.');

    const fType = document.getElementById('newFolderType').value;
    const customIc = document.getElementById('newFolderIcon')?.value.trim() || '';
    const autoDiff = document.getElementById('autoAddDiffInsideToggle')?.checked || false;
    const btn = document.getElementById('createFolderBtn');
    if (btn) { btn.innerText = 'Creating...'; btn.disabled = true; }

    try {
        const base = adminNewTopicPath.join(' > ');
        const parents = adminMultiTargetChildren.length
            ? adminMultiTargetChildren.map(c => base ? `${base} > ${c}` : c)
            : [base];

        const queue = [];
        const restorePaths = [];

        parents.forEach(pStr => {
            let siblingIcons = new Set();
            let siblingColors = new Set();
            names.forEach((n, idx) => {
                const full = pStr ? `${pStr} > ${n}` : n;
                restorePaths.push(full);
                const effType = autoDiff ? 'both' : fType;
                let ic = customIc;
                if (!ic) {
                    if (typeof getAutoTopicTheme === 'function') {
                        ic = getAutoTopicTheme(n, null, idx, siblingColors, '📘', siblingIcons, full).i;
                    } else if (typeof getAutomaticIconForName === 'function') {
                        ic = getAutomaticIconForName(n, effType, pStr);
                    } else {
                        ic = '📘';
                    }
                }
                if (!doesTopicPathExist(full)) queue.push({ parentPath: pStr, name: n, type: effType, icon: ic });

                if (autoDiff) {
                    ['Easy', 'Medium', 'Hard', 'Mixed'].forEach(d => {
                        const df = `${full} > ${d}`;
                        restorePaths.push(df);
                        if (!doesTopicPathExist(df)) {
                            const dic = typeof getAutomaticIconForName === 'function' ? getAutomaticIconForName(d, 'mcq', full) : '📝';
                            queue.push({ parentPath: full, name: d, type: 'mcq', icon: dic });
                        }
                    });
                }
            });
        });

        if (topicOverrides && Array.isArray(topicOverrides.deletedPaths)) {
            const rSet = new Set(restorePaths);
            topicOverrides.deletedPaths = topicOverrides.deletedPaths.filter(p => !rSet.has(p));
            await db.collection('settings').doc('topic_overrides').set(topicOverrides, { merge: true });
        }

        for (let i = 0; i < queue.length; i += 400) {
            const batch = db.batch();
            queue.slice(i, i + 400).forEach(item => {
                batch.set(db.collection('custom_topics').doc(), {
                    ...item,
                    timestamp: firebase.firestore.FieldValue.serverTimestamp()
                });
            });
            await batch.commit();
        }

        showNotification(`✅ Created ${queue.length} folder(s)!`);
        if (input) input.value = '';
        adminMultiTargetChildren = [];
        await loadCustomTopics();
        _buildAdminNewTopicSelectors();
        updateLiveAutoIconPreview();
    } catch (e) {
        showNotification('❌ Error: ' + e.message);
    }
    if (btn) { btn.innerText = '+ Create Folder(s)'; btn.disabled = false; }
}

function _buildAdminSelectors() {
    const box = document.getElementById('dynamic-path-selectors');
    if (!box) return;
    let html = '';
    for (let i = 0; i <= adminSelectedPath.length; i++) {
        const keys = getMergedChildKeysAtPath(adminSelectedPath.slice(0, i));
        if (!keys.length) break;
        html += `<select class="input-field" style="flex:1; min-width:160px; margin-bottom:0;" onchange="handleAdminPathChange(event, ${i})"><option value="" ${!adminSelectedPath[i] ? 'selected' : ''}>-- Upload Here / Select Child --</option>`;
        keys.forEach(k => {
            html += `<option value="${k.replace(/"/g, '&quot;')}" ${adminSelectedPath[i] === k ? 'selected' : ''}>${k}</option>`;
        });
        html += `</select>`;
        if (!adminSelectedPath[i]) break;
    }
    box.innerHTML = html;

    const area = document.getElementById('upload-form-area');
    if (area) area.style.display = adminSelectedPath.length ? 'block' : 'none';

    const fullStr = adminSelectedPath.join(' > ');
    const txt = document.getElementById('upload-path-text');
    if (txt) txt.innerText = fullStr || 'Please select a destination above';

    const typeSel = document.getElementById('admResourceType');
    if (typeSel && fullStr) {
        const lower = fullStr.toLowerCase();
        const metaType = customTopicTypes[fullStr]?.type;
        if (metaType === 'pdf' || lower.includes('ncert book') || lower.includes('pyq') || lower.includes('pdf')) {
            typeSel.value = 'pdf';
        } else {
            typeSel.value = 'mcq';
        }
        toggleAdminFormType();
    }
    if (window.AdminHooks) window.AdminHooks.runSync('onSelectorsBuilt', { path: adminSelectedPath });
}

function handleAdminPathChange(event, depth) {
    adminSelectedPath = adminSelectedPath.slice(0, depth);
    if (event.target.value !== '') adminSelectedPath.push(event.target.value);
    _buildAdminSelectors();
    if (window.AdminHooks) window.AdminHooks.runSync('onPathChange', { path: adminSelectedPath, depth });
}

// ==========================================
// MANAGE CONTENT, CLOUDINARY & PDF UPLOADER
// ==========================================
function _buildManageSelectors() {
    const box = document.getElementById('manage-path-selectors');
    if (!box) return;
    let html = '';
    for (let i = 0; i <= adminManageSelectedPath.length; i++) {
        const keys = getMergedChildKeysAtPath(adminManageSelectedPath.slice(0, i));
        if (!keys.length) break;
        html += `<select class="input-field" style="flex:1; min-width:160px; margin-bottom:0;" onchange="handleManagePathChange(event, ${i})"><option value="" ${!adminManageSelectedPath[i] ? 'selected' : ''}>-- All Folders --</option>`;
        keys.forEach(k => {
            html += `<option value="${k.replace(/"/g, '&quot;')}" ${adminManageSelectedPath[i] === k ? 'selected' : ''}>${k}</option>`;
        });
        html += `</select>`;
        if (!adminManageSelectedPath[i]) break;
    }
    box.innerHTML = html;
}

function handleManagePathChange(event, depth) {
    adminManageSelectedPath = adminManageSelectedPath.slice(0, depth);
    if (event.target.value !== '') adminManageSelectedPath.push(event.target.value);
    _buildManageSelectors();
}

async function uploadFileToCloudinary(file) {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('upload_preset', CLOUDINARY_PRESET);
    const isPdf = file && (file.type === 'application/pdf' || /\.pdf$/i.test(file.name));
    const uploadEndpoint = isPdf ? CLOUDINARY_URL.replace('/auto/upload', '/raw/upload') : CLOUDINARY_URL;
    const res = await fetch(uploadEndpoint, { method: 'POST', body: fd });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'File upload failed');
    return data.secure_url;
}

// ==========================================
// FORMULA TOOLBAR, BULK SMART PARSER, UNIVERSAL MATCH-TABLE DETECTOR & QUIZ ENGINE UPGRADES
// ==========================================

var lastFocusedFormulaInput = null;

var adminImageSlots = {
    QUESTION: null,
    DIAGRAM: null,
    EXPLANATION: null
};

// State for extra diagrams (#2, #3, #4...) in the Single Question Form
var adminExtraSingleDiagrams = [
    { blob: null, previewUrl: '', caption: '', bgMode: 'light' }
];

function createEmptyDiagramSlotObj() {
    return { blob: null, previewUrl: '', caption: '', bgMode: 'light' };
}

function getNormalizedItemDiagrams(item) {
    if (!item) return [createEmptyDiagramSlotObj(), createEmptyDiagramSlotObj()];
    if (!Array.isArray(item.diagrams) || item.diagrams.length === 0) {
        item.diagrams = [
            {
                blob: item.diagramBlob || null,
                previewUrl: item.diagramPreviewUrl || '',
                caption: item.diagramCaption || '',
                bgMode: item.diagramBgMode || 'light'
            },
            createEmptyDiagramSlotObj()
        ];
    } else if (item.diagrams.length === 1) {
        item.diagrams.push(createEmptyDiagramSlotObj());
    }
    // Keep legacy properties synced with slot #0
    item.diagramBlob = item.diagrams[0].blob || null;
    item.diagramPreviewUrl = item.diagrams[0].previewUrl || '';
    item.diagramCaption = item.diagrams[0].caption || '';
    item.diagramBgMode = item.diagrams[0].bgMode || 'light';
    return item.diagrams;
}

function buildSingleDiagramCardHtml(url, caption, bgMode, isPreview = false) {
    if (!url) return '';
    const safeCapAttr = window.escapeHtml(caption || 'Diagram');
    const safeCapText = window.escapeHtml(caption || '');
    const bgClass = bgMode === 'dark' ? 'bg-dark' : 'bg-light';
    const maxH = isPreview ? '160px' : '230px';
    const capHtml = caption
        ? `<div class="mcq-diagram-caption">📐 ${safeCapText}${isPreview ? '' : ' <span style="font-size:10.5px; opacity:0.7;">(Tap to zoom)</span>'}</div>`
        : (isPreview ? '' : `<div class="mcq-diagram-caption" style="font-size:11px; opacity:0.7;">🔍 Tap diagram to zoom</div>`);
    return `<div class="mcq-diagram-card ${bgClass}"><img src="${window.escapeHtml(url)}" alt="${safeCapAttr}" data-zoom-caption="${safeCapAttr}" style="max-height:${maxH};">${capHtml}</div>`;
}
function buildMultiDiagramsHtmlFromList(diagList, isPreview = false) {
    if (!Array.isArray(diagList)) return '';
    const cards = diagList
        .filter(d => d && d.url)
        .map(d => buildSingleDiagramCardHtml(d.url, d.caption, d.bgMode, isPreview))
        .filter(Boolean);
    if (cards.length === 0) return '';
    if (cards.length === 1) return cards[0];
    return `<div class="mcq-diagrams-row">${cards.join('')}</div>`;
}

// Injects dynamic Multi-Diagram manager (#2, #3, #4...) into the Main Single Question Form
function ensureMultiDiagramSlotsInSingleForm() {
    const diag1Wrap = document.getElementById('admDiagramPreviewWrap');
    if (!diag1Wrap) return;
    const diag1Card = diag1Wrap.parentElement;
    if (!diag1Card) return;

    const cap1 = document.getElementById('admDiagramCaption');
    if (cap1 && !cap1.dataset.liveBound) {
        cap1.dataset.liveBound = 'true';
        cap1.addEventListener('input', updateAdminLiveFormulaPreview);
    }

    let container = document.getElementById('admExtraDiagramsContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'admExtraDiagramsContainer';
        container.style.cssText = 'margin-top:12px; padding-top:12px; border-top:1px dashed rgba(253,184,19,0.35);';
        diag1Card.appendChild(container);
    }
    renderSingleFormExtraDiagrams();
}

function renderSingleFormExtraDiagrams() {
    const container = document.getElementById('admExtraDiagramsContainer');
    if (!container) return;
    if (!Array.isArray(adminExtraSingleDiagrams) || adminExtraSingleDiagrams.length === 0) {
        adminExtraSingleDiagrams = [createEmptyDiagramSlotObj()];
    }

    const escAttr = (s) => String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;');

    const slotsHtml = adminExtraSingleDiagrams.map((slot, sIdx) => {
        const num = sIdx + 2;
        return `
            <div style="background:#0d1322; border:1px solid rgba(56,189,248,0.35); border-radius:8px; padding:10px; margin-bottom:10px;" onpaste="handleSingleExtraDiagramPaste(event, ${sIdx})">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:6px;">
                    <span style="font-size:11.5px; font-weight:800; color:#38bdf8;">📐 Diagram #${num} (Side-by-Side)</span>
                    <div style="display:flex; gap:6px; flex-wrap:wrap;">
                        <input type="file" id="admExtraDiagFile_${sIdx}" accept="image/*" style="display:none;" onchange="handleSingleExtraDiagramFile(this, ${sIdx})">
                        <button type="button" onclick="triggerSingleExtraDiagramClipboardPaste(${sIdx})" style="background:rgba(16,185,129,0.16); color:#10b981; border:1px solid rgba(16,185,129,0.45); border-radius:5px; padding:3px 9px; font-size:11px; font-weight:800; cursor:pointer;">📋 Paste</button>
                        <button type="button" onclick="document.getElementById('admExtraDiagFile_${sIdx}').click()" style="background:rgba(56,189,248,0.15); color:#38bdf8; border:1px solid rgba(56,189,248,0.4); border-radius:5px; padding:3px 9px; font-size:11px; font-weight:700; cursor:pointer;">📁 Upload</button>
                        ${(slot.previewUrl || adminExtraSingleDiagrams.length > 1) ? `<button type="button" onclick="removeOrClearSingleExtraDiagram(${sIdx})" style="background:rgba(239,68,68,0.15); color:#ef4444; border:1px solid rgba(239,68,68,0.4); border-radius:5px; padding:3px 8px; font-size:11px; font-weight:700; cursor:pointer;">✕</button>` : ''}
                    </div>
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    <input type="text" class="input-field" placeholder="Diagram #${num} Caption (or click here & press Ctrl+V)" value="${escAttr(slot.caption)}" oninput="updateSingleExtraDiagramField(${sIdx}, 'caption', this.value)" onpaste="handleSingleExtraDiagramPaste(event, ${sIdx})" style="flex:2; min-width:130px; margin:0; padding:6px 9px; font-size:12px;">
                    <select class="input-field" onchange="updateSingleExtraDiagramField(${sIdx}, 'bgMode', this.value)" style="flex:1; min-width:110px; margin:0; padding:6px 8px; font-size:12px;">
                        <option value="light" ${slot.bgMode === 'light' ? 'selected' : ''}>☀️ White</option>
                        <option value="dark" ${slot.bgMode === 'dark' ? 'selected' : ''}>🌙 Dark</option>
                    </select>
                </div>
                ${slot.previewUrl ? `
                    <div style="margin-top:8px; background:${slot.bgMode === 'dark' ? '#0d1527' : '#ffffff'}; padding:8px; border-radius:6px; text-align:center; border:1px solid #334155;">
                        <img src="${slot.previewUrl}" style="max-height:140px; max-width:100%; object-fit:contain; display:block; margin:0 auto;">
                    </div>
                ` : ''}
            </div>
        `;
    }).join('');

    container.innerHTML = `
        ${slotsHtml}
        <button type="button" onclick="addAnotherSingleExtraDiagramSlot()" style="width:100%; background:rgba(168,85,247,0.14); color:#c084fc; border:1px dashed rgba(168,85,247,0.5); border-radius:8px; padding:7px 12px; font-size:12px; font-weight:800; cursor:pointer;">➕ Add Another Diagram Under This Question</button>
    `;
}

function addAnotherSingleExtraDiagramSlot() {
    adminExtraSingleDiagrams.push(createEmptyDiagramSlotObj());
    renderSingleFormExtraDiagrams();
}

function removeOrClearSingleExtraDiagram(sIdx) {
    if (adminExtraSingleDiagrams.length > 1 && !adminExtraSingleDiagrams[sIdx].previewUrl) {
        adminExtraSingleDiagrams.splice(sIdx, 1);
    } else if (adminExtraSingleDiagrams[sIdx].previewUrl && adminExtraSingleDiagrams.length === 1) {
        adminExtraSingleDiagrams[0] = createEmptyDiagramSlotObj();
    } else {
        adminExtraSingleDiagrams.splice(sIdx, 1);
    }
    renderSingleFormExtraDiagrams();
    updateAdminLiveFormulaPreview();
}

function updateSingleExtraDiagramField(sIdx, field, val) {
    if (!adminExtraSingleDiagrams[sIdx]) return;
    adminExtraSingleDiagrams[sIdx][field] = val;
    if (field === 'bgMode') renderSingleFormExtraDiagrams();
    updateAdminLiveFormulaPreview();
}

function applySingleExtraDiagramBlob(sIdx, blob) {
    if (!blob || !adminExtraSingleDiagrams[sIdx]) return;
    adminExtraSingleDiagrams[sIdx].blob = blob;
    adminExtraSingleDiagrams[sIdx].previewUrl = URL.createObjectURL(blob);
    renderSingleFormExtraDiagrams();
    updateAdminLiveFormulaPreview();
    showNotification(`📸 Diagram #${sIdx + 2} attached!`);
}

function handleSingleExtraDiagramFile(inputEl, sIdx) {
    if (!inputEl || !inputEl.files || !inputEl.files[0]) return;
    applySingleExtraDiagramBlob(sIdx, inputEl.files[0]);
}

function handleSingleExtraDiagramPaste(event, sIdx) {
    const items = event.clipboardData?.items;
    if (!items) return;
    for (let it of items) {
        if (it.type && it.type.indexOf('image') !== -1) {
            event.preventDefault();
            event.stopPropagation();
            applySingleExtraDiagramBlob(sIdx, it.getAsFile());
            return;
        }
    }
}

async function triggerSingleExtraDiagramClipboardPaste(sIdx) {
    try {
        if (navigator.clipboard && typeof navigator.clipboard.read === 'function') {
            const clipItems = await navigator.clipboard.read();
            for (const clipItem of clipItems) {
                const imgType = clipItem.types.find(t => t.startsWith('image/'));
                if (imgType) {
                    const blob = await clipItem.getType(imgType);
                    applySingleExtraDiagramBlob(sIdx, blob);
                    return;
                }
            }
            showNotification('⚠️ No screenshot found on clipboard. Take a screenshot first!');
        } else {
            throw new Error('Clipboard read unsupported');
        }
    } catch (e) {
        showNotification(`📋 Click inside the Diagram #${sIdx + 2} Caption box and press Ctrl+V to paste screenshot!`);
    }
}

var adminMatchTableState = {
    enabled: false,
    rows: 4,
    cols: 2,
    headers: ['Column I', 'Column II', 'Column III', 'Column IV', 'Column V'],
    cells: Array.from({ length: 15 }, (_, i) => [
        `${String.fromCharCode(97 + i)}. `,
        `${['i','ii','iii','iv','v','vi','vii','viii','ix','x','xi','xii','xiii','xiv','xv'][i]}. `,
        '', '', ''
    ])
};

function setLastFocusedFormulaInput(el) {
    if (el) lastFocusedFormulaInput = el;
}

function formatMultilineTextToHtml(rawText) {
    if (!rawText) return '';
    let str = String(rawText).replace(/\r\n?/g, '\n');
    str = str.replace(/ {2,}/g, match => ' ' + '&nbsp;'.repeat(match.length - 1));
    str = str.replace(/\n/g, '<br>');
    return str;
}

function autoSeparateStatementsInActiveInput() {
    let target = (lastFocusedFormulaInput && lastFocusedFormulaInput.tagName === 'TEXTAREA')
        ? lastFocusedFormulaInput
        : document.getElementById('admQuestion');
    if (!target || !target.value.trim()) {
        return showNotification('⚠️ Click inside a Question Text box first.');
    }

    let s = target.value;
    s = s.replace(/([^\n])\s+(\b(?:I|II|III|IV|V|VI|VII)\.\s+)/g, '$1\n$2');
    s = s.replace(/([^\n])\s+(\((?:i|ii|iii|iv|v|vi|I|II|III|IV|V|VI)\)\s+)/g, '$1\n$2');
    s = s.replace(/([^\n])\s+(\b(?:Statement\s*(?:I|II|III|IV|1|2|3|4)|Assertion\s*\(?A\)?|Reason\s*\(?R\)?)\s*[:\-])/gi, '$1\n$2');
    s = s.replace(/([^\n])\s+((?:Which\s+of\s+the\s+(?:above|following)|Select\s+the\s+correct|Choose\s+the\s+correct|In\s+the\s+light\s+of|How\s+many\s+of\s+the\s+above)\b)/gi, '$1\n\n$2');

    target.value = s;
    target.dispatchEvent(new Event('input', { bubbles: true }));
    updateAdminLiveFormulaPreview();
    showNotification('📑 Statements separated onto clean lines!');
}

function insertBlankLineSpacingInActiveInput() {
    let target = lastFocusedFormulaInput || document.getElementById('admQuestion');
    if (!target) return;
    target.focus();
    const start = target.selectionStart !== undefined ? target.selectionStart : target.value.length;
    const end = target.selectionEnd !== undefined ? target.selectionEnd : target.value.length;
    const text = target.value;
    const prefix = (start > 0 && text[start - 1] !== '\n') ? '\n\n' : '\n';
    target.value = text.substring(0, start) + prefix + text.substring(end);
    target.selectionStart = target.selectionEnd = start + prefix.length;
    target.dispatchEvent(new Event('input', { bubbles: true }));
    updateAdminLiveFormulaPreview();
}

function applyAdminTextStyleTag(tag) {
    let target = lastFocusedFormulaInput || document.getElementById('admQuestion');
    if (!target) return;
    target.focus();

    const start = target.selectionStart !== undefined ? target.selectionStart : target.value.length;
    const end = target.selectionEnd !== undefined ? target.selectionEnd : target.value.length;
    const text = target.value;
    const selected = text.substring(start, end);
    const openTag = `<${tag}>`;
    const closeTag = `</${tag}>`;

    if (selected.startsWith(openTag) && selected.endsWith(closeTag)) {
        const unwrapped = selected.slice(openTag.length, selected.length - closeTag.length);
        target.value = text.substring(0, start) + unwrapped + text.substring(end);
        target.selectionStart = start;
        target.selectionEnd = start + unwrapped.length;
    } else {
        const replacement = `${openTag}${selected}${closeTag}`;
        target.value = text.substring(0, start) + replacement + text.substring(end);
        if (selected.length > 0) {
            target.selectionStart = start;
            target.selectionEnd = start + replacement.length;
        } else {
            target.selectionStart = target.selectionEnd = start + openTag.length;
        }
    }
    target.dispatchEvent(new Event('input', { bubbles: true }));
    updateAdminLiveFormulaPreview();
}

function stripHtmlStyleTagsFromActiveInput() {
    let target = lastFocusedFormulaInput || document.getElementById('admQuestion');
    if (!target || !target.value) return;
    const start = target.selectionStart || 0;
    const end = target.selectionEnd || 0;
    if (start !== end) {
        const cleaned = target.value.substring(start, end).replace(/<\/?(?:i|em|b|strong|u|sub|sup|s)>/gi, '');
        target.value = target.value.substring(0, start) + cleaned + target.value.substring(end);
    } else {
        target.value = target.value.replace(/<\/?(?:i|em|b|strong|u|sub|sup|s)>/gi, '');
    }
    target.dispatchEvent(new Event('input', { bubbles: true }));
    updateAdminLiveFormulaPreview();
    showNotification('🧹 Style tags cleared!');
}

function convertUnicodeMathStylesToHtml(str) {
    if (!str) return '';
    let out = '';
    let currentMode = null;

    for (const ch of str) {
        const cp = ch.codePointAt(0);
        let mappedChar = null;
        let mode = null;

        if (cp >= 0x1D434 && cp <= 0x1D44D) { mappedChar = String.fromCharCode(65 + (cp - 0x1D434)); mode = 'i'; }
        else if (cp === 0x210E) { mappedChar = 'h'; mode = 'i'; }
        else if (cp >= 0x1D44E && cp <= 0x1D467) { mappedChar = String.fromCharCode(97 + (cp - 0x1D44E)); mode = 'i'; }
        else if (cp >= 0x1D608 && cp <= 0x1D621) { mappedChar = String.fromCharCode(65 + (cp - 0x1D608)); mode = 'i'; }
        else if (cp >= 0x1D622 && cp <= 0x1D63B) { mappedChar = String.fromCharCode(97 + (cp - 0x1D622)); mode = 'i'; }
        else if (cp >= 0x1D468 && cp <= 0x1D481) { mappedChar = String.fromCharCode(65 + (cp - 0x1D468)); mode = 'i'; }
        else if (cp >= 0x1D482 && cp <= 0x1D49B) { mappedChar = String.fromCharCode(97 + (cp - 0x1D482)); mode = 'i'; }
        else if (cp >= 0x1D63C && cp <= 0x1D655) { mappedChar = String.fromCharCode(65 + (cp - 0x1D63C)); mode = 'i'; }
        else if (cp >= 0x1D656 && cp <= 0x1D66F) { mappedChar = String.fromCharCode(97 + (cp - 0x1D656)); mode = 'i'; }

        if (mode !== currentMode) {
            if (currentMode) out += `</${currentMode}>`;
            if (mode) out += `<${mode}>`;
            currentMode = mode;
        }
        out += mappedChar !== null ? mappedChar : ch;
    }
    if (currentMode) out += `</${currentMode}>`;
    return out;
}

function extractStyledTextFromClipboardHtml(htmlStr, plainFallback, preserveLineBreaks = true) {
    const cleanPlain = convertUnicodeMathStylesToHtml(plainFallback || '').replace(/\r\n?/g, '\n').replace(/[ \t]*\bPDF(?:\s*\+\s*\d+)?\b/g, '');
    if (!htmlStr || typeof DOMParser === 'undefined') {
        return cleanPlain;
    }

    try {
        const parser = new DOMParser();
        const doc = parser.parseFromString(htmlStr, 'text/html');

        doc.querySelectorAll('script, style, button, svg, sup.citation, a[href*="pdf"]').forEach(el => el.remove());

        doc.querySelectorAll('table').forEach(tbl => {
            const rows = Array.from(tbl.querySelectorAll('tr'));
            if (!rows.length) return;
            let mdRows = [];
            rows.forEach((tr) => {
                const cells = Array.from(tr.querySelectorAll('th, td'));
                if (!cells.length) return;
                const rowStr = '| ' + cells.map(c => (c.innerHTML || '').replace(/<\/?(?:p|div|br)[^>]*>/gi, ' ').replace(/\s+/g, ' ').trim()).join(' | ') + ' |';
                mdRows.push(rowStr);
            });
            const textMarker = doc.createTextNode('\n' + mdRows.join('\n') + '\n');
            tbl.parentNode.replaceChild(textMarker, tbl);
        });

        const blockTags = new Set(['P', 'DIV', 'LI', 'TR', 'UL', 'OL', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE']);

        function serializeNode(node) {
            if (node.nodeType === Node.TEXT_NODE) {
                let txt = node.nodeValue || '';
                if (!preserveLineBreaks) {
                    return convertUnicodeMathStylesToHtml(txt.replace(/\s+/g, ' '));
                }
                return convertUnicodeMathStylesToHtml(txt.replace(/\r\n?/g, '\n'));
            }
            if (node.nodeType !== Node.ELEMENT_NODE) return '';

            const tag = node.tagName.toUpperCase();
            if (tag === 'BR') return preserveLineBreaks ? '\n' : ' ';

            const rawText = (node.textContent || '').trim();
            if (/^PDF(?:\s*\+\s*\d+)?$/i.test(rawText) && rawText.length <= 12) {
                return '';
            }

            const styleAttr = (node.getAttribute('style') || '').toLowerCase();
            const isItalic = tag === 'I' || tag === 'EM' || /font-style\s*:\s*italic/.test(styleAttr);
            const isUnderline = tag === 'U' || /text-decoration[^;]*underline/.test(styleAttr);
            const isSub = tag === 'SUB' || /vertical-align\s*:\s*sub/.test(styleAttr);
            const isSup = tag === 'SUP' || /vertical-align\s*:\s*super/.test(styleAttr);
            const isBold = (tag === 'B' || tag === 'STRONG' || /font-weight\s*:\s*(bold|[6789]00)/.test(styleAttr)) &&
                           !/^(?:Q\d*|(?:Correct\s*)?(?:Option|Answer|Ans)|(?:NCERT\s*)?(?:Explanation|Exp|Solution)|[\(\[]?[A-D][\)\]\.])\b/i.test(rawText);

            let inner = '';
            node.childNodes.forEach(child => {
                inner += serializeNode(child);
            });

            if (!inner.trim()) {
                return (preserveLineBreaks && blockTags.has(tag)) ? '\n' : inner;
            }

            if (isSub) inner = `<sub>${inner}</sub>`;
            if (isSup) inner = `<sup>${inner}</sup>`;
            if (isUnderline) inner = `<u>${inner}</u>`;
            if (isItalic) inner = `<i>${inner}</i>`;
            if (isBold && inner.length < 120) inner = `<b>${inner}</b>`;

            if (preserveLineBreaks && blockTags.has(tag)) {
                return (inner.endsWith('\n') ? inner : inner + '\n');
            }
            return inner;
        }

        let result = serializeNode(doc.body);
        result = result
            .replace(/[ \t]*\bPDF(?:\s*\+\s*\d+)?\b/g, '')
            .replace(/<i>\s*<i>/g, '<i>').replace(/<\/i>\s*<\/i>/g, '</i>')
            .replace(/<b>\s*<b>/g, '<b>').replace(/<\/b>\s*<\/b>/g, '</b>')
            .replace(/<\/i>([ \t]*)<i>/g, '$1')
            .replace(/<\/b>([ \t]*)<b>/g, '$1');

        if (preserveLineBreaks) {
            result = result.replace(/[ \t]+\n/g, '\n').replace(/\n[ \t]+/g, '\n').trim();
            const plainLines = cleanPlain.trim().split('\n').filter(Boolean);
            const htmlLines = result.split('\n').filter(Boolean);
            if (plainLines.length > 1 && htmlLines.length <= 1) {
                plainLines.forEach((pLine, idx) => {
                    if (idx === 0) return;
                    const probe = pLine.trim().slice(0, 18).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                    if (probe.length >= 3) {
                        result = result.replace(new RegExp(`[ \\t]+(?=(?:<[iIbBuU]>)*${probe})`), '\n');
                    }
                });
            }
        } else {
            result = result.replace(/\s+/g, ' ').trim();
        }

        return result || cleanPlain;
    } catch (e) {
        return cleanPlain;
    }
}

(function attachAdminRichStylePasteAndShortcuts() {
    if (window._adminRichStylePasteAttached) return;
    window._adminRichStylePasteAttached = true;

    const richFieldIds = new Set([
        'admSmartPasteInput', 'admQuestion', 'admOptA', 'admOptB', 'admOptC', 'admOptD', 'admExplanation',
        'editQuestion', 'editOptA', 'editOptB', 'editOptC', 'editOptD', 'editExplanation'
    ]);

    function isRichAdminField(el) {
        if (!el || (el.tagName !== 'TEXTAREA' && el.tagName !== 'INPUT')) return false;
        if (richFieldIds.has(el.id)) return true;
        if (el.closest && (el.closest('#admMatchTableInputsContainer') || el.closest('#admBulkCardsList'))) return true;
        return false;
    }

    document.addEventListener('paste', function(event) {
        const target = event.target;
        if (!isRichAdminField(target)) return;

        const cb = event.clipboardData;
        if (!cb) return;

        if (cb.items) {
            for (let item of cb.items) {
                if (item.type && item.type.indexOf('image') !== -1) return;
            }
        }

        const htmlData = cb.getData('text/html');
        const plainData = cb.getData('text/plain');

        const hasRichTags = htmlData && /<(?:i|em|b|strong|u|sub|sup|table)\b|font-style\s*:\s*italic|text-decoration[^;]*underline|vertical-align\s*:\s*(?:sub|super)/i.test(htmlData);
        const hasUnicodeMath = plainData && /[\u{1D400}-\u{1D7FF}\u210E]/u.test(plainData);
        const hasPdfBadge = plainData && /\bPDF(?:\s*\+\s*\d+)?\b/.test(plainData);

        if (!hasRichTags && !hasUnicodeMath && !hasPdfBadge) {
            setTimeout(updateAdminLiveFormulaPreview, 20);
            return;
        }

        event.preventDefault();
        const isMultiline = target.tagName === 'TEXTAREA';
        const styledText = extractStyledTextFromClipboardHtml(htmlData, plainData, isMultiline);

        const start = target.selectionStart !== undefined ? target.selectionStart : target.value.length;
        const end = target.selectionEnd !== undefined ? target.selectionEnd : target.value.length;
        target.value = target.value.substring(0, start) + styledText + target.value.substring(end);
        const nextCursor = start + styledText.length;
        target.selectionStart = target.selectionEnd = nextCursor;

        target.dispatchEvent(new Event('input', { bubbles: true }));
        updateAdminLiveFormulaPreview();
    }, true);

    document.addEventListener('keydown', function(event) {
        const target = event.target;
        if (!isRichAdminField(target)) return;
        if (!(event.ctrlKey || event.metaKey) || event.altKey) return;

        const key = (event.key || '').toLowerCase();
        if (key === 'i' || key === 'b' || key === 'u') {
            event.preventDefault();
            lastFocusedFormulaInput = target;
            applyAdminTextStyleTag(key);
        }
    });
})();

// ==========================================
// 📊 UNIVERSAL MATCH-THE-COLUMN AUTO-DETECTOR (2 TO 15 ROWS, UNEQUAL ROWS, INLINE, STACKED, ALTERNATING & SIDE-BY-SIDE)
// ==========================================

const ROMAN_LOWER_PAT = '(?:xv|xiv|xiii|xii|xi|viii|vii|vi|iv|ix|x|v|iii|ii|i)';
const ROMAN_UPPER_PAT = '(?:XV|XIV|XIII|XII|XI|VIII|VII|VI|IV|IX|X|V|III|II|I)';
const ANY_ITEM_TOKEN_PAT = `(?:${ROMAN_LOWER_PAT}|${ROMAN_UPPER_PAT}|1[0-5]|[1-9]|[a-oA-Op-zP-Z])`;

function classifyRowMarkerFamily(line) {
    const clean = String(line || '').replace(/^\s*(?:<\/?[bBiIuU]>\s*)*/, '').trim();
    const m = clean.match(/^(?:\(([a-zA-Z0-9]+)\)|([a-zA-Z0-9]+)[\.\)\:])\s+/);
    if (!m) return null;
    const rawTok = m[1] || m[2];
    const lower = rawTok.toLowerCase();

    if (/^\d+$/.test(rawTok)) {
        const n = parseInt(rawTok, 10);
        if (n >= 1 && n <= 15) return { family: 'NUM', token: rawTok };
    }
    if (/^(?:xv|xiv|xiii|xii|xi|viii|vii|vi|iv|ix|x|v|iii|ii|i)$/.test(rawTok)) {
        return { family: 'ROMAN_L', token: rawTok };
    }
    if (/^(?:XV|XIV|XIII|XII|XI|VIII|VII|VI|IV|IX|X|V|III|II|I)$/.test(rawTok)) {
        return { family: 'ROMAN_U', token: rawTok };
    }
    if (/^[p-z]$/.test(rawTok)) return { family: 'PQRS_L', token: rawTok };
    if (/^[P-Z]$/.test(rawTok)) return { family: 'PQRS_U', token: rawTok };
    if (/^[a-o]$/.test(rawTok)) return { family: 'ALPHA_L', token: rawTok };
    if (/^[A-O]$/.test(rawTok)) return { family: 'ALPHA_U', token: rawTok };
    return null;
}

// Splits a column body into individual row items (supports 2 to 15 items)
function splitColumnContentIntoRowItems(rawColStr) {
    if (!rawColStr) return [];
    let s = String(rawColStr)
        .replace(/\r\n?/g, '\n')
        .replace(/^[\s:;\-–—]+/, '')
        .trim();
    if (!s) return [];

    // Insert a newline before inline markers like (a), (b), (i), (ii), (1), (2), a., b., i., ii., 1., 2., P., Q., etc.
    const inlineSplitRegex = new RegExp(
        `(?:[,;]\\s*|\\s{2,}|\\s+)(?=(?:<[bBiI]>\\s*)*(?:\\(${ANY_ITEM_TOKEN_PAT}\\)|(?:${ROMAN_LOWER_PAT}|1[0-5]|[1-9]|[a-oP-Zp-z])[\\.\\)])(?:\\s*<\\/[bBiI]>)*\\s+)`,
        'g'
    );
    s = s.replace(inlineSplitRegex, '\n');

    // Also split uppercase A., B., C... or I., II., III... when preceded by comma, semicolon, or 2+ spaces
    const upperSplitRegex = new RegExp(
        `(?:[,;]\\s*|\\s{2,})(?=(?:<[bBiI]>\\s*)*(?:[A-OP-Z]|${ROMAN_UPPER_PAT})[\\.\\)](?:\\s*<\\/[bBiI]>)*\\s+)`,
        'g'
    );
    s = s.replace(upperSplitRegex, '\n');

    return s
        .split('\n')
        .map(item => item.replace(/[,;]\s*$/, '').trim())
        .filter(Boolean);
}

function autoExtractUniversalMatchTableFromQuestionStem(rawQuestionStem) {
    let text = String(rawQuestionStem || '').replace(/\r\n?/g, '\n').trim();
    if (!text) return { cleanQuestion: '', matchTable: null };

    const makeTableObj = (headers, rowsArr) => {
        const numCols = Math.min(5, Math.max(2, headers.length || 2));
        const numRows = Math.min(15, Math.max(2, rowsArr.length));
        const paddedHeaders = ['Column I', 'Column II', 'Column III', 'Column IV', 'Column V'];
        for (let c = 0; c < numCols; c++) {
            if (headers[c] && headers[c].trim()) {
                paddedHeaders[c] = headers[c].replace(/<\/?(?:b|strong|i|em|u)>/gi, '').replace(/[:\-–—]\s*$/, '').trim();
            }
        }
        const paddedCells = [];
        for (let r = 0; r < Math.max(6, numRows); r++) {
            const row = ['', '', '', '', ''];
            if (rowsArr[r]) {
                for (let c = 0; c < numCols; c++) {
                    row[c] = (rowsArr[r][c] || '').trim();
                }
            }
            paddedCells.push(row);
        }
        return {
            enabled: true,
            rows: numRows,
            cols: numCols,
            headers: paddedHeaders,
            cells: paddedCells
        };
    };

    // Pre-split if "Column II:" was pasted on the same line right after Column I's items
    text = text.replace(
        /([^\n])\s+(?=(?:<[bBiI]>\s*)*(?:Column|List|Group|Set|Part|Section|Table)\s*[\-\s]*(?:II|III|2|3|B|C)(?:\s*\([^)\n]*\))?\s*(?:<\/[bBiI]>\s*)*[:\-–—]\s*(?:<[bBiI]>\s*)*\(?)/gi,
        '$1\n'
    );

    const lines = text.split('\n');
    const trailingPromptLineRegex = /^\s*(?:Which\s+of\s+the|Select\s+the|Choose\s+the|In\s+the\s+light\s+of|Match\s+the\s+columns?\s+and|Find\s+the\s+correct|The\s+correct\s+match|Codes?\s*[:\-]|Options?\s*[:\-])/i;

    // ---------------------------------------------------------
    // STYLE 1: Markdown Pipe Table (| Column I | Column II |) - 2 to 15 rows
    // ---------------------------------------------------------
    let pipeStart = -1, pipeEnd = -1;
    for (let i = 0; i < lines.length; i++) {
        const t = lines[i].trim();
        if (t.startsWith('|') && t.endsWith('|') && t.split('|').length >= 4) {
            if (pipeStart === -1) pipeStart = i;
            pipeEnd = i;
        } else if (pipeStart !== -1) {
            break;
        }
    }
    if (pipeStart !== -1 && (pipeEnd - pipeStart + 1) >= 2) {
        const pipeLines = lines
            .slice(pipeStart, pipeEnd + 1)
            .map(l => l.trim())
            .filter(l => !/^\|[\s\-:|]+\|$/.test(l));
        if (pipeLines.length >= 2) {
            const firstRow = pipeLines[0].slice(1, -1).split('|').map(c => c.trim());
            const isHeader = /column|list|group|set|part|table|item|feature|organism|phylum|order|family|class|term|function|name|type|example/i.test(firstRow.join(' '));
            const headers = isHeader ? firstRow : ['Column I', 'Column II'];
            const dataLines = isHeader ? pipeLines.slice(1) : pipeLines;
            const rowsArr = dataLines.map(l => l.slice(1, -1).split('|').map(c => c.trim()));
            if (rowsArr.length >= 2) {
                const cleanQ = [...lines.slice(0, pipeStart), ...lines.slice(pipeEnd + 1)].join('\n').trim();
                return {
                    cleanQuestion: cleanQ || 'Match the columns and select the correct option:',
                    matchTable: makeTableObj(headers, rowsArr)
                };
            }
        }
    }

    // ---------------------------------------------------------
    // STYLE 2: Side-by-Side Rows on the Same Line (2 to 15 rows)
    // e.g. "(a) Sycon   (i) Scypha" or "A. Primata - I. Mammalia" or "1. Item   a. Match"
    // ---------------------------------------------------------
    const markerWrapPat = `(?:(?:<[bBiI]>\\s*)*(?:\\(${ANY_ITEM_TOKEN_PAT}\\)|${ANY_ITEM_TOKEN_PAT}[\\.\\)\\:])(?:\\s*<\\/[bBiI]>)*\\s+)`;
    const sideBySideWideRegex = new RegExp(`^\\s*(${markerWrapPat}.+?)\\s*(?:\\t|\\s{2,}|\\s+[–—\\-]\\s+)(${markerWrapPat}.+)$`, 'i');
    const sideBySideSingleSpaceRegex = new RegExp(`^\\s*(${markerWrapPat}\\S.+?)\\s+((?:\\((?:${ROMAN_LOWER_PAT}|${ROMAN_UPPER_PAT}|1[0-5]|[1-9]|[p-zP-Z])\\)|(?:${ROMAN_LOWER_PAT}|${ROMAN_UPPER_PAT}|1[0-5]|[1-9]|[p-zP-Z])[\\.\\)])\\s+.+)$`);
    const dualHeaderLineRegex = /^\s*(?:<\/?(?:b|strong|i|em|u)>\s*)*((?:Column|List|Group|Set|Part|Section|Table)\s*[\-\s]*(?:I|1|A)\b(?:\s*\([^)\n]+\))?)\s+(?:<\/?(?:b|strong|i|em|u)>\s*)*((?:Column|List|Group|Set|Part|Section|Table)\s*[\-\s]*(?:II|2|B)\b(?:\s*\([^)\n]+\))?)\s*$/i;

    let sbsIndices = [];
    let sbsPairs = [];
    for (let i = 0; i < lines.length; i++) {
        const ln = lines[i].trim();
        if (!ln || trailingPromptLineRegex.test(ln)) continue;
        let m = ln.match(sideBySideWideRegex) || ln.match(sideBySideSingleSpaceRegex);
        if (m) {
            sbsIndices.push(i);
            sbsPairs.push([m[1].trim(), m[2].trim()]);
        }
    }
    if (sbsPairs.length >= 2) {
        let headers = ['Column I', 'Column II'];
        const removeSet = new Set(sbsIndices);
        for (let i = 0; i <= sbsIndices[0]; i++) {
            const prevClean = lines[i].trim().replace(/<\/?(?:b|strong|i|em|u)>/gi, '');
            const hm = prevClean.match(dualHeaderLineRegex);
            if (hm) {
                headers = [hm[1].trim(), hm[2].trim()];
                removeSet.add(i);
            }
        }
        const cleanQ = lines.filter((_, idx) => !removeSet.has(idx)).join('\n').trim();
        return {
            cleanQuestion: cleanQ || 'Match the following columns:',
            matchTable: makeTableObj(headers, sbsPairs)
        };
    }

    // ---------------------------------------------------------
    // STYLE 3: Explicit Column / List / Group / Set / Part Headers
    // Handles:
    //  - Stacked ("Column I: ... Column II: ...") with 2 to 15 rows or unequal rows (e.g. 4 vs 5)
    //  - Inline ("Column I: (a)..., (b)... \n Column II: (i)..., (ii)...")
    //  - Top-Header Pair ("Column I" then "Column II" right at top, followed by items below)
    // ---------------------------------------------------------
    const colStartLineRegex = /^\s*(?:<(?:b|strong|i|em|u)>\s*)*((?:Column|List|Group|Set|Part|Section|Table)\s*[\-\s]*(?:I{1,3}|IV|1|2|3|4|A|B|C)(?:\s*\([^)\n]+\))?)\s*(?:<\/(?:b|strong|i|em|u)>\s*)*(?:[:\-–—]\s*(.*))?$/i;
    const itemLineTestRegex = new RegExp(`^(?:<[bBiI]>\\s*)*(?:\\(${ANY_ITEM_TOKEN_PAT}\\)|${ANY_ITEM_TOKEN_PAT}[\\.\\)\\:])\\s+`, 'i');

    let colSections = [];
    let currentSection = null;
    let consumedLineIndices = new Set();

    for (let i = 0; i < lines.length; i++) {
        const rawLine = lines[i];
        const trimmed = rawLine.trim();
        if (!trimmed) continue;

        const cleanForDual = trimmed.replace(/<\/?(?:b|strong|i|em|u)>/gi, '');
        const dualMatch = cleanForDual.match(dualHeaderLineRegex);
        if (dualMatch) {
            const sec1 = { header: dualMatch[1].trim(), rawParts: [], lineIndices: [i] };
            const sec2 = { header: dualMatch[2].trim(), rawParts: [], lineIndices: [i] };
            colSections.push(sec1, sec2);
            currentSection = sec2;
            consumedLineIndices.add(i);
            continue;
        }

        const colMatch = trimmed.match(colStartLineRegex);
        if (colMatch && !/\b(?:with|and|to|from|in|between)\s+(?:Column|List|Group|Set|Part)/i.test(trimmed)) {
            const headerTitle = colMatch[1].trim();
            const inlineRest = (colMatch[2] || '').trim();
            currentSection = {
                header: headerTitle,
                rawParts: inlineRest ? [inlineRest] : [],
                lineIndices: [i]
            };
            colSections.push(currentSection);
            consumedLineIndices.add(i);
            continue;
        }

        if (currentSection) {
            if (trailingPromptLineRegex.test(trimmed)) {
                currentSection = null;
                continue;
            }
            const looksLikeItem = itemLineTestRegex.test(trimmed);
            if (looksLikeItem || currentSection.rawParts.length < 15) {
                currentSection.rawParts.push(trimmed);
                currentSection.lineIndices.push(i);
                consumedLineIndices.add(i);
            } else {
                currentSection = null;
            }
        }
    }

    if (colSections.length >= 2) {
        let parsedCols = colSections.map(sec => splitColumnContentIntoRowItems(sec.rawParts.join('\n')));

        // Special Case: "Column I" and "Column II" headers were both at the top, so all items landed in colSections[1]!
        if (parsedCols[0].length === 0 && parsedCols[1].length >= 4) {
            const allItems = parsedCols[1];
            const firstFam = classifyRowMarkerFamily(allItems[0])?.family;
            let leftList = [];
            let rightList = [];

            if (firstFam) {
                allItems.forEach(it => {
                    const f = classifyRowMarkerFamily(it)?.family;
                    if (f === firstFam) leftList.push(it);
                    else rightList.push(it);
                });
            }
            if (leftList.length < 2 || rightList.length < 2) {
                const half = Math.ceil(allItems.length / 2);
                leftList = allItems.slice(0, half);
                rightList = allItems.slice(half);
            }
            parsedCols = [leftList, rightList];
        }

        if (parsedCols[0].length >= 2 && parsedCols[1].length >= 2) {
            const maxRows = Math.max(...parsedCols.map(c => c.length));
            const rowsArr = [];
            for (let r = 0; r < maxRows; r++) {
                rowsArr.push(parsedCols.map(colItems => colItems[r] || ''));
            }
            const headers = colSections.map(s => s.header);
            const cleanQ = lines.filter((_, idx) => !consumedLineIndices.has(idx)).join('\n').trim();
            return {
                cleanQuestion: cleanQ || 'Match Column I with Column II and select the correct option:',
                matchTable: makeTableObj(headers, rowsArr)
            };
        }
    }

    // ---------------------------------------------------------
    // STYLE 4: Unheaded Stacked, Inline, or Alternating Lists (2 to 15 rows, equal or unequal)
    // Works for ANY pair of marker families (e.g. a,b,c vs i,ii,iii OR A,B,C vs 1,2,3 OR 1,2,3 vs a,b,c)
    // ---------------------------------------------------------
    let expandedLines = [];
    lines.forEach((rawLn, lineIdx) => {
        const t = rawLn.trim();
        if (!t || trailingPromptLineRegex.test(t)) return;
        const subItems = splitColumnContentIntoRowItems(t);
        if (subItems.length > 1) {
            subItems.forEach(sub => expandedLines.push({ text: sub, lineIdx }));
        } else {
            expandedLines.push({ text: t, lineIdx });
        }
    });

    let leftFamily = null;
    let rightFamily = null;
    let leftItems = [];
    let rightItems = [];
    let usedOrigLineIndices = new Set();

    for (const entry of expandedLines) {
        const info = classifyRowMarkerFamily(entry.text);
        if (!info) continue;

        if (!leftFamily) {
            leftFamily = info.family;
            leftItems.push(entry.text);
            usedOrigLineIndices.add(entry.lineIdx);
        } else if (info.family === leftFamily) {
            leftItems.push(entry.text);
            usedOrigLineIndices.add(entry.lineIdx);
        } else if (!rightFamily) {
            rightFamily = info.family;
            rightItems.push(entry.text);
            usedOrigLineIndices.add(entry.lineIdx);
        } else if (info.family === rightFamily) {
            rightItems.push(entry.text);
            usedOrigLineIndices.add(entry.lineIdx);
        }
    }

    if (leftItems.length >= 2 && rightItems.length >= 2) {
        const maxR = Math.max(leftItems.length, rightItems.length);
        const paired = [];
        for (let r = 0; r < maxR; r++) {
            paired.push([leftItems[r] || '', rightItems[r] || '']);
        }
        const cleanQ = lines.filter((_, idx) => !usedOrigLineIndices.has(idx)).join('\n').trim();
        return {
            cleanQuestion: cleanQ || 'Match the following:',
            matchTable: makeTableObj(['Column I', 'Column II'], paired)
        };
    }

    return { cleanQuestion: text, matchTable: null };
}

// ==========================================
// 📚 200% ACCURATE MULTI-QUESTION BULK PARSER (SUPPORTS 60 to 250+ QUESTIONS AT ONCE)
// ==========================================
var adminBulkStagedQuestions = [];

function splitRawTextIntoMCQBlocks(rawText) {
    let cleaned = String(rawText || '')
        .replace(/\r\n?/g, '\n')
        .replace(/[ \t]*\bPDF(?:\s*\+\s*\d+)?\b/g, '')
        .trim();
    if (!cleaned) return [];

    cleaned = cleaned.replace(/([^\n])\s+((?:Q(?:uestion|ue|ns)?\s*[\.\:\-]?\s*\d+[\.\:\)\-]\s+))/gi, '$1\n$2');

    const lines = cleaned.split('\n');
    const blocks = [];
    let currentLines = [];
    let currentOptionLettersSeen = new Set();
    let hasSeenAnswerLine = false;
    let hasSeenExpLine = false;
    let insideMatchTableZone = false;

    const explicitQHeaderRegex = /^\s*(?:<[bBiI]>\s*)?(?:Q(?:uestion|ue|ns)?\s*[\.\:\-#]?\s*\d+[\.\:\)\-]?|Question\s*#\d+|\[\s*Q\d+\s*\])/i;
    const numberedLineRegex = /^\s*(?:<[bBiI]>\s*)?(?:\d{1,3}[\.\)\:]|\(\d{1,3}\))\s+\S+/;
    const dividerLineRegex = /^\s*(?:\-{3,}|={3,}|\*{3,})\s*$/;

    const optionLineRegex = /(?:^|\s{2,})\(?([A-D])[\)\.\:]\s+\S+/g;
    const ansDetectionRegex = /^\s*(?:[•○◦o\-\*👉✓✔]\s*)?(?:<[bBiI]>\s*)?(?:Correct\s*(?:Option|Options|Answer|Answers|Ans|Choice)?|Right\s*(?:Option|Answer)|Answer|Ans|Key)\s*[\.\:\-\=]/i;
    const expDetectionRegex = /^\s*(?:[•○◦o\-\*💡]\s*)?(?:<[bBiI]>\s*)?(?:NCERT\s+)?(?:Explanation|Exp|Solution|Sol|Hint|Reason\s+for\s+Answer)\s*[\.\:\-]/i;

    const flushCurrentBlock = () => {
        if (currentLines.length > 0) {
            const joined = currentLines.join('\n').trim();
            if (joined.length > 5) blocks.push(joined);
        }
        currentLines = [];
        currentOptionLettersSeen = new Set();
        hasSeenAnswerLine = false;
        hasSeenExpLine = false;
        insideMatchTableZone = false;
    };

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmed = line.trim();

        if (dividerLineRegex.test(trimmed)) {
            if (currentLines.length > 0 && (currentOptionLettersSeen.size >= 2 || hasSeenAnswerLine || hasSeenExpLine)) {
                flushCurrentBlock();
                continue;
            }
        }

        if (/\b(?:Match\s+(?:the\s+)?(?:Column|List|following)|Column\s*[\-\s]*(?:I|1|A)|List\s*[\-\s]*(?:I|1|A))\b/i.test(trimmed)) {
            insideMatchTableZone = true;
        }
        if (/\b(?:Choose\s+the\s+correct|Select\s+the\s+correct|Which\s+of\s+the\s+following\s+options|Codes?\s*[:\-])/i.test(trimmed)) {
            insideMatchTableZone = false;
        }

        const isExplicitQ = explicitQHeaderRegex.test(trimmed);
        const isNumberedStart = numberedLineRegex.test(trimmed);

        if (currentLines.length > 0 && (
            isExplicitQ ||
            (isNumberedStart && (hasSeenAnswerLine || hasSeenExpLine || (!insideMatchTableZone && currentOptionLettersSeen.size >= 4)))
        )) {
            flushCurrentBlock();
            currentLines.push(line);
            continue;
        }

        currentLines.push(line);

        if (!insideMatchTableZone && !/Assertion\s*\(A\)|Statement\s*\(A\)|Column\s*I|List\s*I/i.test(trimmed)) {
            const optMatches = [...trimmed.matchAll(optionLineRegex)];
            optMatches.forEach(m => currentOptionLettersSeen.add(m[1].toUpperCase()));
        }
        if (ansDetectionRegex.test(trimmed)) hasSeenAnswerLine = true;
        if (expDetectionRegex.test(trimmed)) hasSeenExpLine = true;
    }

    flushCurrentBlock();
    return blocks;
}

function extractAnswerLettersFromString(rawAnsStr) {
    if (!rawAnsStr) return [];
    const clean = String(rawAnsStr).replace(/<\/?(?:b|strong|i|em|u)>/gi, '').trim();

    const leadingMatch = clean.match(/^(?:Option\s+|Choice\s+)?[\(\[]?([A-Da-d1-4])[\)\]\.\:\-]?(?:\s|$)/i);
    if (leadingMatch && !/^[A-Da-d1-4]\s*[,&\/]\s*[A-Da-d1-4]/i.test(clean)) {
        const tok = leadingMatch[1].toUpperCase();
        const numToLet = { '1': 'A', '2': 'B', '3': 'C', '4': 'D' };
        return [numToLet[tok] || tok];
    }

    const multiMatch = clean.match(/^(?:[\([]?[A-Da-d][\)]]?\s*(?:[,&\/]|\band\b)\s*)+[\([]?[A-Da-d][\)]]?$/i);
    if (multiMatch) {
        return [...new Set([...clean.matchAll(/[A-Da-d]/g)].map(m => m[0].toUpperCase()))];
    }

    const parenMatch = clean.match(/(?:Option\s+|Choice\s+)?[\(\[]([A-Da-d])[\)\]]/i);
    if (parenMatch) return [parenMatch[1].toUpperCase()];

    const wordMatch = clean.match(/\b(?:Option|Choice|Ans|Answer)\s+([A-Da-d])\b/i);
    if (wordMatch) return [wordMatch[1].toUpperCase()];

    return [];
}

// Extracts ONLY the final sequential option block (A, B, C, D) from the bottom of the question so Column I items (A., B., C., D. or a., b., c., d.) are NEVER touched!
function extractBottomMCQOptionsSafely(text) {
    // Find all candidate option starts across the text
    const extractWithCase = (caseSensitiveUpper) => {
        const markerRe = caseSensitiveUpper
            ? /(?:^|\n|\s{2,})(?!(?:Assertion|Statement|Column|List|Part|Section|Group|Fig)\s*)(\(?([A-D])[\)\.\:]\s+)/g
            : /(?:^|\n|\s{2,})(?!(?:Assertion|Statement|Column|List|Part|Section|Group|Fig)\s*)(\(?([A-Da-d])[\)\.\:]\s+)/g;

        const tokens = [];
        for (const m of text.matchAll(markerRe)) {
            const fullMatch = m[0];
            const markerPart = m[1];
            const letter = m[2].toUpperCase();
            const markerStartIdx = m.index + (fullMatch.length - markerPart.length);
            const contentStartIdx = m.index + fullMatch.length;
            tokens.push({ letter, markerStartIdx, contentStartIdx });
        }

        // Search from the END of tokens backwards for a valid sequential A -> B -> C -> D (or A -> B) chain
        for (let i = tokens.length - 1; i >= 0; i--) {
            if (tokens[i].letter !== 'A') continue;
            const chain = [tokens[i]];
            const expectedOrder = ['B', 'C', 'D'];
            let nextExpectedIdx = 0;

            for (let j = i + 1; j < tokens.length && nextExpectedIdx < expectedOrder.length; j++) {
                const cand = tokens[j];
                if (cand.letter === expectedOrder[nextExpectedIdx]) {
                    chain.push(cand);
                    nextExpectedIdx++;
                } else if (cand.letter === 'A') {
                    // A later 'A' existed, so this earlier 'A' was inside the question stem/table!
                    chain.length = 0;
                    break;
                }
            }

            if (chain.length >= 2) {
                const extracted = [];
                for (let k = 0; k < chain.length; k++) {
                    const start = chain[k].contentStartIdx;
                    const end = (k + 1 < chain.length) ? chain[k + 1].markerStartIdx : text.length;
                    extracted.push({
                        letter: chain[k].letter,
                        markerStartIdx: chain[k].markerStartIdx,
                        val: text.slice(start, end).trim()
                    });
                }
                return extracted;
            }
        }
        return null;
    };

    return extractWithCase(true) || extractWithCase(false) || [];
}

function parseSingleMCQBlockAccurate(rawBlock, defaultDifficulty = 'Mixed') {
    let text = String(rawBlock || '').trim();

    let explanation = '';
    let correctAnswers = [];
    let options = { A: '', B: '', C: '', D: '' };

    // 1. Extract Explanation
    const expRegex = /(?:^|\n)\s*(?:[•○◦o\-\*💡]\s*)?(?:<[bBiI]>\s*)?(?:NCERT\s+)?(?:Explanation|Exp|Solution|Sol|Hint)\s*[\.\:\-]\s*(?:<\/[bBiI]>\s*)?([\s\S]+)$/i;
    const expMatch = text.match(expRegex);
    if (expMatch) {
        explanation = expMatch[1]
            .replace(/^\s*<\/(?:b|strong|i|em)>\s*/i, '')
            .replace(/\s*<\/(?:b|strong)>\s*$/i, '')
            .trim();
        text = text.slice(0, expMatch.index).trim();
    }

    // 2. Check if Answer line was inside Explanation
    const ansInsideExpRegex = /(?:^|\n)\s*(?:[•○◦o\-\*👉✓✔]\s*)?(?:<[bBiI]>\s*)?(?:Correct\s*(?:Option|Options|Answer|Answers|Ans|Choice)?|Right\s*(?:Option|Answer)|Answer|Ans|Key)\s*[\.\:\-\=]\s*(?:<\/[bBiI]>\s*)?([^\n]+)/i;
    if (explanation) {
        const ansInExp = explanation.match(ansInsideExpRegex);
        if (ansInExp) {
            const extracted = extractAnswerLettersFromString(ansInExp[1]);
            if (extracted.length > 0) correctAnswers = extracted;
            explanation = explanation.replace(ansInExp[0], '').trim();
        }
    }

    // 3. Extract Explicit Answer Line from main text
    const ansRegex = /(?:^|\n)\s*(?:[•○◦o\-\*👉✓✔]\s*)?(?:<[bBiI]>\s*)?(?:Correct\s*(?:Option|Options|Answer|Answers|Ans|Choice)?|Right\s*(?:Option|Answer)|Answer|Ans|Key)\s*[\.\:\-\=]\s*(?:<\/[bBiI]>\s*)?([^\n]+)$/i;
    const ansMatch = text.match(ansRegex);
    if (ansMatch) {
        const extracted = extractAnswerLettersFromString(ansMatch[1]);
        if (extracted.length > 0) correctAnswers = extracted;
        text = text.slice(0, ansMatch.index).trim();
    }

    const inlineAnsEndRegex = /[\(\[]?\b(?:Correct\s*(?:Option|Answer|Ans)|Answer|Ans)\s*[\.\:\-\=]\s*[\(\[]?([A-Da-d])[\)\]]?[\)\]]?\s*$/i;
    const inlineEndMatch = text.match(inlineAnsEndRegex);
    if (inlineEndMatch) {
        const letter = inlineEndMatch[1].toUpperCase();
        if (!correctAnswers.includes(letter)) correctAnswers.push(letter);
        text = text.slice(0, inlineEndMatch.index).trim();
    }

    // 4. Extract Options A, B, C, D strictly from the final sequential A->B->C->D block at the bottom of the question
    const optChain = extractBottomMCQOptionsSafely(text);
    let questionStem = text;
    if (optChain.length >= 2) {
        questionStem = text.slice(0, optChain[0].markerStartIdx).trim();
        optChain.forEach(item => {
            let optVal = item.val.replace(/[ \t]*\bPDF(?:\s*\+\s*\d+)?\b/g, '').trim();
            if (/[✅✔☑]/.test(optVal) || /\(\s*correct\s*\)/i.test(optVal)) {
                optVal = optVal.replace(/[✅✔☑]|\(\s*correct\s*\)/gi, '').trim();
                if (!correctAnswers.includes(item.letter)) correctAnswers.push(item.letter);
            }
            options[item.letter] = optVal;
        });
    }

    // 5. Fallback answer check inside Explanation
    if (correctAnswers.length === 0 && explanation) {
        const expHintMatch = explanation.match(/(?:option|answer|choice)\s+\(?([A-Da-d])\)?\s+is\s+correct|correct\s+(?:option|answer|choice)\s+is\s+\(?([A-Da-d])\)?|hence\s*,?\s*\(?([A-Da-d])\)?\s+is\s+correct/i);
        if (expHintMatch) {
            const detectedLetter = (expHintMatch[1] || expHintMatch[2] || expHintMatch[3] || '').toUpperCase();
            if (['A', 'B', 'C', 'D'].includes(detectedLetter)) {
                correctAnswers.push(detectedLetter);
            }
        }
    }

    // Strip leading Q1. / 1.
    questionStem = questionStem
        .replace(/^\s*(?:<[bBiI]>\s*)?(?:Q(?:uestion|ue|ns)?\s*[\.\:\-#]?\s*\d*[\.\:\)\-]\s*|\d{1,3}[\.\)\:]\s+|\(\d{1,3}\)\s+)(?:<\/[bBiI]>\s*)?/i, '')
        .trim();

    // 6. Automatically detect Match-the-Column written in ANY style (2 to 15 rows) and build the table!
    let detectedPyqTag = '';
    let detectedNcertRef = '';
    const pyqRe = /[\[\(]\s*((?:NEET|AIPMT|AIIMS|JEE\s*(?:Main|Adv(?:anced)?)?|CBSE|Board|CUET|KVPY)[^\]\)]{0,28}\b(?:19|20)\d{2}[^\]\)]{0,20})\s*[\]\)]/i;
    const pyqHit = questionStem.match(pyqRe);
    if (pyqHit) {
        detectedPyqTag = pyqHit[1].trim();
        questionStem = questionStem.replace(pyqHit[0], ' ').replace(/\s{2,}/g, ' ').trim();
    }
    const ncertRe = /[\[\(]\s*(NCERT[^\]\)]{1,36})\s*[\]\)]/i;
    const ncertHit = (questionStem + ' ' + explanation).match(ncertRe);
    if (ncertHit) detectedNcertRef = ncertHit[1].trim();

    const matchDetection = autoExtractUniversalMatchTableFromQuestionStem(questionStem);
    questionStem = matchDetection.cleanQuestion;

    const defaultMatchTable = matchDetection.matchTable || {
        enabled: false,
        rows: 4,
        cols: 2,
        headers: ['Column I', 'Column II', 'Column III', 'Column IV', 'Column V'],
        cells: Array.from({ length: 15 }, (_, i) => [
            `${String.fromCharCode(97 + i)}. `,
            `${['i','ii','iii','iv','v','vi','vii','viii','ix','x','xi','xii','xiii','xiv','xv'][i]}. `,
            '', '', ''
        ])
    };

    return {
        id: 'bulk_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
        question: questionStem.trim(),
        options,
        correctAnswers,
        explanation: explanation.trim(),
        level: defaultDifficulty,
        pyqTag: detectedPyqTag,
        ncertRef: detectedNcertRef,
        showTools: Boolean(matchDetection.matchTable),
        questionImageBlob: null,
        questionImagePreviewUrl: '',
        diagramBlob: null,
        diagramPreviewUrl: '',
        diagramCaption: '',
        diagramBgMode: 'light',
        diagrams: [
            createEmptyDiagramSlotObj(),
            createEmptyDiagramSlotObj()
        ],
        explanationImageBlob: null,
        explanationImagePreviewUrl: '',
        matchTable: defaultMatchTable
    };
}

function parseQuickPasteMCQ(mode = 'auto') {
    const rawEl = document.getElementById('admSmartPasteInput');
    if (!rawEl || !rawEl.value.trim()) {
        showNotification('⚠️ Paste 1 or multiple questions with options first.');
        return;
    }

    const blocks = splitRawTextIntoMCQBlocks(rawEl.value);
    const defaultDiff = document.getElementById('admDifficulty')?.value || 'Mixed';

    if (mode === 'single' && blocks.length === 1) {
        const parsed = parseSingleMCQBlockAccurate(blocks[0], defaultDiff);
        document.getElementById('admQuestion').value = parsed.question;
        document.getElementById('admOptA').value = parsed.options.A || '';
        document.getElementById('admOptB').value = parsed.options.B || '';
        document.getElementById('admOptC').value = parsed.options.C || '';
        document.getElementById('admOptD').value = parsed.options.D || '';
        document.getElementById('admExplanation').value = parsed.explanation || '';
        document.querySelectorAll('.admCorrectCb').forEach(cb => {
            cb.checked = parsed.correctAnswers.includes(cb.value);
        });

        if (parsed.matchTable && parsed.matchTable.enabled) {
            adminMatchTableState.enabled = true;
            adminMatchTableState.rows = parsed.matchTable.rows;
            adminMatchTableState.cols = parsed.matchTable.cols;
            adminMatchTableState.headers = [...parsed.matchTable.headers];
            adminMatchTableState.cells = parsed.matchTable.cells.map(r => [...r]);
            const tblCb = document.getElementById('admEnableMatchTable');
            if (tblCb) tblCb.checked = true;
            toggleAdminMatchTableBuilder(true);
        }

        updateAdminLiveFormulaPreview();
        showNotification(`✨ Single Question${parsed.matchTable?.enabled ? ` + Auto Match-Table (${parsed.matchTable.rows} rows)` : ''} & Answer (${parsed.correctAnswers.join(', ') || 'None'}) filled!`);
        return;
    }

    adminBulkStagedQuestions = blocks.map(b => parseSingleMCQBlockAccurate(b, defaultDiff));
    renderAdminBulkStagingQueue();
    const autoAnsCount = adminBulkStagedQuestions.filter(q => q.correctAnswers.length > 0).length;
    const autoTblCount = adminBulkStagedQuestions.filter(q => q.matchTable && q.matchTable.enabled).length;
    showNotification(`📚 Placed ${adminBulkStagedQuestions.length} MCQs (${autoAnsCount} Answers & ${autoTblCount} Match-Tables auto-built)!`);
};

function loadBulkCardIntoMainSingleForm(idx) {
    const item = adminBulkStagedQuestions[idx];
    if (!item) return;
    ensureMultiDiagramSlotsInSingleForm();
    const diags = getNormalizedItemDiagrams(item);

    document.getElementById('admQuestion').value = item.question || '';
    document.getElementById('admOptA').value = item.options.A || '';
    document.getElementById('admOptB').value = item.options.B || '';
    document.getElementById('admOptC').value = item.options.C || '';
    document.getElementById('admOptD').value = item.options.D || '';
    document.getElementById('admExplanation').value = item.explanation || '';
    const diffEl = document.getElementById('admDifficulty');
    if (diffEl) diffEl.value = item.level || 'Mixed';
    document.querySelectorAll('.admCorrectCb').forEach(cb => {
        cb.checked = item.correctAnswers.includes(cb.value);
    });

    if (diags[0] && diags[0].blob) {
        applyBlobOrFileToSlot('DIAGRAM', diags[0].blob);
    } else {
        clearUniversalImageSlot('DIAGRAM');
    }
    if (document.getElementById('admDiagramCaption')) document.getElementById('admDiagramCaption').value = (diags[0] && diags[0].caption) || '';
    if (document.getElementById('admDiagramBgMode')) document.getElementById('admDiagramBgMode').value = (diags[0] && diags[0].bgMode) || 'light';
    updateAdminDiagramPreviewBg();

    adminExtraSingleDiagrams = diags.slice(1).map(d => ({
        blob: d.blob || null,
        previewUrl: d.previewUrl || '',
        caption: d.caption || '',
        bgMode: d.bgMode || 'light'
    }));
    if (adminExtraSingleDiagrams.length === 0) adminExtraSingleDiagrams.push(createEmptyDiagramSlotObj());
    renderSingleFormExtraDiagrams();

    if (item.matchTable && item.matchTable.enabled) {
        adminMatchTableState.enabled = true;
        adminMatchTableState.rows = item.matchTable.rows;
        adminMatchTableState.cols = item.matchTable.cols;
        adminMatchTableState.headers = [...item.matchTable.headers];
        adminMatchTableState.cells = item.matchTable.cells.map(r => [...r]);
        const tblCb = document.getElementById('admEnableMatchTable');
        if (tblCb) tblCb.checked = true;
        toggleAdminMatchTableBuilder(true);
    }
    updateAdminLiveFormulaPreview();
    const qBox = document.getElementById('admQuestion');
    if (qBox) {
        qBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        qBox.focus();
    }
    showNotification(`✏️ Loaded Question #${idx + 1} into the Main Editor below!`);
}

function clearBulkStagedQueue() {
    adminBulkStagedQuestions = [];
    const panel = document.getElementById('admBulkStagingPanel');
    const list = document.getElementById('admBulkCardsList');
    if (list) list.innerHTML = '';
    if (panel) panel.style.display = 'none';
}

function buildBulkItemMatchTableHtml(item) {
    if (!item || !item.matchTable || !item.matchTable.enabled) return '';
    const mt = item.matchTable;
    let hasContent = false;
    let thead = '<tr>';
    for (let c = 0; c < mt.cols; c++) {
        thead += `<th>${(mt.headers[c] || `Column ${c + 1}`).trim()}</th>`;
    }
    thead += '</tr>';

    let tbody = '';
    for (let r = 0; r < mt.rows; r++) {
        let rowCells = [];
        let rowHas = false;
        for (let c = 0; c < mt.cols; c++) {
            const val = (mt.cells[r] && mt.cells[r][c]) ? mt.cells[r][c].trim() : '';
            if (val) rowHas = true;
            rowCells.push(`<td>${formatCellWithBoldPrefix(val)}</td>`);
        }
        if (rowHas) {
            hasContent = true;
            tbody += `<tr>${rowCells.join('')}</tr>`;
        }
    }
    if (!hasContent) return '';
    return `<div class="mcq-match-table-wrap"><table class="mcq-match-table"><thead>${thead}</thead><tbody>${tbody}</tbody></table></div>`;
}

function isBulkItemReady(item) {
    const diags = getNormalizedItemDiagrams(item);
    const hasAnyDiag = diags.some(d => Boolean(d.blob || d.previewUrl));
    const hasQ = Boolean(item.question.trim() || item.questionImageBlob || hasAnyDiag || (item.matchTable && item.matchTable.enabled));
    if (item.questionType === 'numerical') {
        const numVal = String(item.numericalAnswer ?? '').trim();
        return hasQ && numVal !== '' && !isNaN(Number(numVal));
    }
    const hasOptA = Boolean(item.options.A.trim() || item.optionImages?.A?.blob || item.optionImages?.A?.previewUrl);
    const hasOptB = Boolean(item.options.B.trim() || item.optionImages?.B?.blob || item.optionImages?.B?.previewUrl);
    const hasOpts = hasOptA && hasOptB;
    const hasAns = Array.isArray(item.correctAnswers) && item.correctAnswers.length > 0;
    return hasQ && hasOpts && hasAns;
}

function updateBulkQueueSummaryHeader() {
    const badgeWrap = document.getElementById('admBulkQueueSummaryBadges');
    const uploadBtn = document.getElementById('btnUploadAllBulkMCQs');
    if (!badgeWrap) return;

    const total = adminBulkStagedQuestions.length;
    const readyCount = adminBulkStagedQuestions.filter(isBulkItemReady).length;
    const missingCount = total - readyCount;
    const tableCount = adminBulkStagedQuestions.filter(q => q.matchTable && q.matchTable.enabled).length;

    badgeWrap.innerHTML = `
        <span style="background:rgba(56,189,248,0.16); color:#38bdf8; border:1px solid rgba(56,189,248,0.4); padding:5px 12px; border-radius:20px; font-size:12px; font-weight:800;">📚 Total Staged: ${total} MCQs</span>
        <span style="background:rgba(16,185,129,0.16); color:#10b981; border:1px solid rgba(16,185,129,0.4); padding:5px 12px; border-radius:20px; font-size:12px; font-weight:800;">🟢 Ready: ${readyCount}</span>
        ${tableCount > 0 ? `<span style="background:rgba(168,85,247,0.18); color:#c084fc; border:1px solid rgba(168,85,247,0.45); padding:5px 12px; border-radius:20px; font-size:12px; font-weight:800;">📊 Auto Match-Tables: ${tableCount}</span>` : ''}
        ${missingCount > 0 ? `<span style="background:rgba(239,68,68,0.18); color:#ef4444; border:1px solid rgba(239,68,68,0.45); padding:5px 12px; border-radius:20px; font-size:12px; font-weight:800;">⚠️ Needs Manual Check: ${missingCount}</span>` : `<span style="background:rgba(16,185,129,0.18); color:#10b981; border:1px solid rgba(16,185,129,0.45); padding:5px 12px; border-radius:20px; font-size:12px; font-weight:800;">✨ All Answers Verified</span>`}
    `;
    if (uploadBtn) {
        uploadBtn.innerText = `☁️ Upload All ${total} Question${total === 1 ? '' : 's'} Now (1-Click)`;
    }
}

function refreshSingleBulkCardPreview(idx) {
    const item = adminBulkStagedQuestions[idx];
    if (!item) return;
    const prevEl = document.getElementById(`bulkCardLivePreview_${idx}`);
    const statusBadge = document.getElementById(`bulkCardStatusBadge_${idx}`);
    const cardEl = document.getElementById(`bulkStagedCard_${idx}`);

    const ready = isBulkItemReady(item);
    if (statusBadge) {
        statusBadge.style.background = ready ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.18)';
        statusBadge.style.color = ready ? '#10b981' : '#ef4444';
        statusBadge.style.borderColor = ready ? 'rgba(16,185,129,0.4)' : 'rgba(239,68,68,0.45)';
        statusBadge.innerHTML = ready
            ? `🟢 Correct Option Auto-Filled: (${item.correctAnswers.join(', ')})${item.matchTable?.enabled ? ` • 📊 Table (${item.matchTable.rows} rows)` : ''}`
            : '⚠️ Click A / B / C / D below to select Correct Answer';
    }
    if (cardEl) {
        cardEl.style.borderColor = ready ? 'rgba(56,189,248,0.35)' : 'rgba(239,68,68,0.65)';
    }

    if (prevEl) {
        const qHtml = formatMultilineTextToHtml(item.question);
        const tblHtml = buildBulkItemMatchTableHtml(item);
        const diags = getNormalizedItemDiagrams(item);
        const diagramsHtml = buildMultiDiagramsHtmlFromList(
            diags.map(d => ({ url: d.previewUrl, caption: d.caption, bgMode: d.bgMode })),
            true
        );
        const expHtml = formatMultilineTextToHtml(item.explanation);
        prevEl.innerHTML = `
            <div style="font-size:10.5px; font-weight:800; color:var(--primary-yellow); text-transform:uppercase; margin-bottom:6px;">👁️ Live Student Preview (#${idx + 1})</div>
            ${qHtml ? `<div style="margin-bottom:8px; line-height:1.65; color:#fff;"><b>Q${idx + 1}:</b> ${qHtml}</div>` : ''}
            ${item.questionImagePreviewUrl ? `<div class="mcq-question-text-img-wrap"><img src="${item.questionImagePreviewUrl}" style="max-height:160px;"></div>` : ''}
            ${tblHtml}
            ${diagramsHtml}
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; font-size:12.5px; color:#cbd5e1; margin-top:6px;">
                <div style="${item.correctAnswers.includes('A') ? 'color:#10b981; font-weight:700;' : ''}"><b>A)</b> ${item.options.A || '-'} ${item.correctAnswers.includes('A') ? '✓' : ''}</div>
                <div style="${item.correctAnswers.includes('B') ? 'color:#10b981; font-weight:700;' : ''}"><b>B)</b> ${item.options.B || '-'} ${item.correctAnswers.includes('B') ? '✓' : ''}</div>
                <div style="${item.correctAnswers.includes('C') ? 'color:#10b981; font-weight:700;' : ''}"><b>C)</b> ${item.options.C || '-'} ${item.correctAnswers.includes('C') ? '✓' : ''}</div>
                <div style="${item.correctAnswers.includes('D') ? 'color:#10b981; font-weight:700;' : ''}"><b>D)</b> ${item.options.D || '-'} ${item.correctAnswers.includes('D') ? '✓' : ''}</div>
            </div>
            ${(expHtml || item.explanationImagePreviewUrl) ? `<div style="margin-top:8px; font-size:12px; color:#94a3b8; border-top:1px solid #1e293b; padding-top:6px; line-height:1.6;"><b>Exp:</b> ${expHtml}${item.explanationImagePreviewUrl ? `<div class="mcq-explanation-img-wrap"><img src="${item.explanationImagePreviewUrl}" style="max-height:140px;"></div>` : ''}</div>` : ''}
        `;
        if (typeof renderMathInElement === 'function') {
            renderMathInElement(prevEl, {
                delimiters: [
                    { left: '$$', right: '$$', display: true },
                    { left: '$', right: '$', display: false },
                    { left: '\\(', right: '\\)', display: false },
                    { left: '\\[', right: '\\]', display: true }
                ],
                throwOnError: false
            });
        }
    }
    updateBulkQueueSummaryHeader();
}

function updateBulkItemField(idx, field, value) {
    const item = adminBulkStagedQuestions[idx];
    if (!item) return;
    if (field === 'A' || field === 'B' || field === 'C' || field === 'D') {
        item.options[field] = value;
    } else {
        item[field] = value;
    }
    refreshSingleBulkCardPreview(idx);
}

// Multi-Diagram handlers for Bulk Staging Cards
function addAnotherBulkCardDiagramSlot(idx) {
    const item = adminBulkStagedQuestions[idx];
    if (!item) return;
    const diags = getNormalizedItemDiagrams(item);
    diags.push(createEmptyDiagramSlotObj());
    item.showTools = true;
    renderAdminBulkStagingQueue();
}

function updateBulkCardDiagramSubField(idx, diagIdx, field, val) {
    const item = adminBulkStagedQuestions[idx];
    if (!item) return;
    const diags = getNormalizedItemDiagrams(item);
    if (!diags[diagIdx]) return;
    diags[diagIdx][field] = val;
    if (diagIdx === 0) {
        item.diagramCaption = diags[0].caption || '';
        item.diagramBgMode = diags[0].bgMode || 'light';
    }
    refreshSingleBulkCardPreview(idx);
}

function removeOrClearBulkCardDiagramSlot(idx, diagIdx) {
    const item = adminBulkStagedQuestions[idx];
    if (!item) return;
    const diags = getNormalizedItemDiagrams(item);
    if (diags.length <= 2) {
        diags[diagIdx] = createEmptyDiagramSlotObj();
    } else {
        diags.splice(diagIdx, 1);
    }
    getNormalizedItemDiagrams(item);
    renderAdminBulkStagingQueue();
}

function toggleBulkItemCorrectAns(idx, letter, checked) {
    const item = adminBulkStagedQuestions[idx];
    if (!item) return;
    if (checked && !item.correctAnswers.includes(letter)) {
        item.correctAnswers.push(letter);
    } else if (!checked) {
        item.correctAnswers = item.correctAnswers.filter(x => x !== letter);
    }
    renderAdminBulkStagingQueue();
}

function toggleBulkCardExtraTools(idx) {
    const item = adminBulkStagedQuestions[idx];
    if (!item) return;
    item.showTools = !item.showTools;
    const drawer = document.getElementById(`bulkCardToolsDrawer_${idx}`);
    if (drawer) drawer.style.display = item.showTools ? 'block' : 'none';
}

function handleBulkCardImageBlob(idx, slot, blob) {
    const item = adminBulkStagedQuestions[idx];
    if (!item || !blob) return;
    const url = URL.createObjectURL(blob);
    item.showTools = true;

    if (typeof slot === 'string' && slot.startsWith('DIAGRAM_')) {
        const dIdx = parseInt(slot.split('_')[1], 10) || 0;
        const diags = getNormalizedItemDiagrams(item);
        while (diags.length <= dIdx) diags.push(createEmptyDiagramSlotObj());
        diags[dIdx].blob = blob;
        diags[dIdx].previewUrl = url;
        getNormalizedItemDiagrams(item);
        renderAdminBulkStagingQueue();
        showNotification(`📸 Attached Diagram #${dIdx + 1} to Question #${idx + 1}!`);
        return;
    }

    if (slot === 'QUESTION') {
        item.questionImageBlob = blob;
        item.questionImagePreviewUrl = url;
    } else if (slot === 'DIAGRAM') {
        const diags = getNormalizedItemDiagrams(item);
        diags[0].blob = blob;
        diags[0].previewUrl = url;
        getNormalizedItemDiagrams(item);
    } else if (slot === 'EXPLANATION') {
        item.explanationImageBlob = blob;
        item.explanationImagePreviewUrl = url;
    }
    renderAdminBulkStagingQueue();
    showNotification(`📸 Attached ${slot.toLowerCase()} image to Question #${idx + 1}!`);
}

function handleBulkCardFileSelect(inputEl, idx, slot) {
    if (!inputEl || !inputEl.files || !inputEl.files.length) return;
    // If multiple files were selected in a Diagram input, place each into consecutive diagram slots!
    if (typeof slot === 'string' && slot.startsWith('DIAGRAM_') && inputEl.files.length > 1) {
        const startDIdx = parseInt(slot.split('_')[1], 10) || 0;
        const item = adminBulkStagedQuestions[idx];
        if (!item) return;
        const diags = getNormalizedItemDiagrams(item);
        Array.from(inputEl.files).forEach((file, offset) => {
            const targetIdx = startDIdx + offset;
            while (diags.length <= targetIdx) diags.push(createEmptyDiagramSlotObj());
            diags[targetIdx].blob = file;
            diags[targetIdx].previewUrl = URL.createObjectURL(file);
        });
        getNormalizedItemDiagrams(item);
        item.showTools = true;
        renderAdminBulkStagingQueue();
        showNotification(`📸 Attached ${inputEl.files.length} diagrams to Question #${idx + 1}!`);
        return;
    }
    handleBulkCardImageBlob(idx, slot, inputEl.files[0]);
}

function handleBulkCardPasteImage(event, idx, slot) {
    const items = event.clipboardData?.items;
    if (!items) return;
    for (let it of items) {
        if (it.type && it.type.indexOf('image') !== -1) {
            event.preventDefault();
            event.stopPropagation();
            handleBulkCardImageBlob(idx, slot, it.getAsFile());
            return;
        }
    }
}

async function triggerBulkCardClipboardPaste(idx, slot) {
    try {
        if (navigator.clipboard && typeof navigator.clipboard.read === 'function') {
            const clipItems = await navigator.clipboard.read();
            for (const clipItem of clipItems) {
                const imgType = clipItem.types.find(t => t.startsWith('image/'));
                if (imgType) {
                    const blob = await clipItem.getType(imgType);
                    handleBulkCardImageBlob(idx, slot, blob);
                    return;
                }
            }
            showNotification('⚠️ No screenshot found on clipboard. Take a screenshot first!');
        } else {
            throw new Error('Clipboard read unsupported');
        }
    } catch (e) {
        showNotification('📋 Click inside the Caption or Question box on this card and press Ctrl+V to paste screenshot!');
    }
}

function clearBulkCardImageSlot(idx, slot) {
    const item = adminBulkStagedQuestions[idx];
    if (!item) return;
    if (slot === 'QUESTION') {
        item.questionImageBlob = null;
        item.questionImagePreviewUrl = '';
    } else if (slot === 'DIAGRAM') {
        removeOrClearBulkCardDiagramSlot(idx, 0);
        return;
    } else if (slot === 'EXPLANATION') {
        item.explanationImageBlob = null;
        item.explanationImagePreviewUrl = '';
    }
    renderAdminBulkStagingQueue();
}

function toggleBulkCardMatchTable(idx, enabled) {
    const item = adminBulkStagedQuestions[idx];
    if (!item) return;
    item.matchTable.enabled = Boolean(enabled);
    renderAdminBulkStagingQueue();
}

function resizeBulkCardMatchTable(idx, dRows, dCols) {
    const item = adminBulkStagedQuestions[idx];
    if (!item) return;
    item.matchTable.rows = Math.min(15, Math.max(1, item.matchTable.rows + dRows));
    item.matchTable.cols = Math.min(5, Math.max(1, item.matchTable.cols + dCols));
    while (item.matchTable.cells.length < item.matchTable.rows) {
        item.matchTable.cells.push(['', '', '', '', '']);
    }
    renderAdminBulkStagingQueue();
}

function updateBulkCardMatchHeader(idx, colIdx, val) {
    const item = adminBulkStagedQuestions[idx];
    if (!item) return;
    item.matchTable.headers[colIdx] = val;
    refreshSingleBulkCardPreview(idx);
}

function updateBulkCardMatchCell(idx, rowIdx, colIdx, val) {
    const item = adminBulkStagedQuestions[idx];
    if (!item) return;
    if (!item.matchTable.cells[rowIdx]) item.matchTable.cells[rowIdx] = ['', '', '', '', ''];
    item.matchTable.cells[rowIdx][colIdx] = val;
    refreshSingleBulkCardPreview(idx);
}

function removeBulkStagedCard(idx) {
    adminBulkStagedQuestions.splice(idx, 1);
    if (adminBulkStagedQuestions.length === 0) {
        clearBulkStagedQueue();
    } else {
        renderAdminBulkStagingQueue();
    }
}

function addBlankQuestionToBulkQueue() {
    const defaultDiff = document.getElementById('admDifficulty')?.value || 'Mixed';
    adminBulkStagedQuestions.push(parseSingleMCQBlockAccurate('', defaultDiff));
    renderAdminBulkStagingQueue();
}

function applyBulkGlobalDifficulty(level) {
    if (!level) return;
    adminBulkStagedQuestions.forEach(q => { q.level = level; });
    renderAdminBulkStagingQueue();
    showNotification(`🎯 Set difficulty of all ${adminBulkStagedQuestions.length} questions to ${level}!`);
}

function bulkAutoSplitAllStatements() {
    adminBulkStagedQuestions.forEach(item => {
        if (!item.matchTable || !item.matchTable.enabled) {
            const det = autoExtractUniversalMatchTableFromQuestionStem(item.question);
            if (det.matchTable) {
                item.question = det.cleanQuestion;
                item.matchTable = det.matchTable;
                item.showTools = true;
            }
        }
        let s = item.question || '';
        s = s.replace(/([^\n])\s+(\b(?:I|II|III|IV|V|VI|VII)\.\s+)/g, '$1\n$2');
        s = s.replace(/([^\n])\s+(\((?:i|ii|iii|iv|v|vi|I|II|III|IV|V|VI)\)\s+)/g, '$1\n$2');
        s = s.replace(/([^\n])\s+(\b(?:Statement\s*(?:I|II|III|IV|1|2|3|4)|Assertion\s*\(?A\)?|Reason\s*\(?R\)?)\s*[:\-])/gi, '$1\n$2');
        s = s.replace(/([^\n])\s+((?:Which\s+of\s+the\s+(?:above|following)|Select\s+the\s+correct|Choose\s+the\s+correct|In\s+the\s+light\s+of|How\s+many\s+of\s+the\s+above)\b)/gi, '$1\n\n$2');
        item.question = s;
    });
    renderAdminBulkStagingQueue();
    showNotification('📑 Statements separated & Match Tables checked across all staged questions!');
}

function bulkAutoFormatAllChemistry() {
    const fmt = (str) => {
        if (!str) return '';
        return str
            .replace(/<=>|<-->/g, '$\\rightleftharpoons$')
            .replace(/-->|->/g, '$\\rightarrow$')
            .replace(/\b([A-Z][a-z]?)(\d+)\b/g, '$1$_$2$')
            .replace(/\^(\d+[+\-]|[+\-]\d*)/g, '$^{$1}$');
    };
    adminBulkStagedQuestions.forEach(item => {
        item.question = fmt(item.question);
        item.options.A = fmt(item.options.A);
        item.options.B = fmt(item.options.B);
        item.options.C = fmt(item.options.C);
        item.options.D = fmt(item.options.D);
        item.explanation = fmt(item.explanation);
    });
    renderAdminBulkStagingQueue();
    showNotification('🪄 Formatted chemical reactions & subscripts across all staged questions!');
}

function renderAdminBulkStagingQueue() {
    const panel = document.getElementById('admBulkStagingPanel');
    const list = document.getElementById('admBulkCardsList');
    if (!panel || !list) return;

    if (!adminBulkStagedQuestions.length) {
        panel.style.display = 'none';
        list.innerHTML = '';
        return;
    }

    panel.style.display = 'block';
    updateBulkQueueSummaryHeader();

    const escAttr = (s) => String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;');

    list.innerHTML = adminBulkStagedQuestions.map((item, idx) => {
        const ready = isBulkItemReady(item);
        const mt = item.matchTable;
        const diags = getNormalizedItemDiagrams(item);
        const attachedDiagCount = diags.filter(d => Boolean(d.blob || d.previewUrl)).length;

        let matchTableGridHtml = '';
        if (mt.enabled) {
            let ths = '';
            for (let c = 0; c < mt.cols; c++) {
                ths += `<th style="padding:4px;"><input type="text" class="input-field" value="${escAttr(mt.headers[c] || `Column ${c + 1}`)}" onfocus="setLastFocusedFormulaInput(this)" oninput="updateBulkCardMatchHeader(${idx}, ${c}, this.value)" style="margin:0; padding:6px 8px; font-size:12px; font-weight:800; color:#fdb813; background:#0f1523;"></th>`;
            }
            let trs = '';
            for (let r = 0; r < mt.rows; r++) {
                let tds = '';
                for (let c = 0; c < mt.cols; c++) {
                    const cellVal = (mt.cells[r] && mt.cells[r][c]) || '';
                    tds += `<td style="padding:4px;"><input type="text" class="input-field" value="${escAttr(cellVal)}" onfocus="setLastFocusedFormulaInput(this)" oninput="updateBulkCardMatchCell(${idx}, ${r}, ${c}, this.value)" style="margin:0; padding:6px 8px; font-size:12px;"></td>`;
                }
                trs += `<tr>${tds}</tr>`;
            }
            matchTableGridHtml = `
                <div style="margin-top:8px; background:#0d1322; border:1px solid #2b3954; border-radius:8px; padding:10px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; flex-wrap:wrap; gap:8px;">
                        <span style="font-size:11.5px; color:#c084fc; font-weight:800;">📊 Auto-Built Match-the-Column Table (#${idx + 1} • ${mt.rows} Rows)</span>
                        <div style="display:flex; gap:6px; align-items:center;">
                            <span style="font-size:11px; color:#94a3b8;">Rows: ${mt.rows}</span>
                            <button type="button" onclick="resizeBulkCardMatchTable(${idx}, -1, 0)" style="background:#1e293b; color:#fff; border:1px solid #334155; border-radius:4px; padding:2px 7px; cursor:pointer;">−</button>
                            <button type="button" onclick="resizeBulkCardMatchTable(${idx}, 1, 0)" style="background:#1e293b; color:#fff; border:1px solid #334155; border-radius:4px; padding:2px 7px; cursor:pointer;">+</button>
                            <span style="font-size:11px; color:#94a3b8; margin-left:6px;">Cols: ${mt.cols}</span>
                            <button type="button" onclick="resizeBulkCardMatchTable(${idx}, 0, -1)" style="background:#1e293b; color:#fff; border:1px solid #334155; border-radius:4px; padding:2px 7px; cursor:pointer;">−</button>
                            <button type="button" onclick="resizeBulkCardMatchTable(${idx}, 0, 1)" style="background:#1e293b; color:#fff; border:1px solid #334155; border-radius:4px; padding:2px 7px; cursor:pointer;">+</button>
                        </div>
                    </div>
                    <div style="overflow-x:auto;"><table style="width:100%; border-collapse:collapse;"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>
                </div>
            `;
        }

        const multiDiagramSlotsHtml = diags.map((dSlot, dIdx) => `
            <div style="background:#0b0f19; border:1px solid ${dIdx === 0 ? 'rgba(253,184,19,0.45)' : 'rgba(168,85,247,0.45)'}; border-radius:8px; padding:9px;" onpaste="handleBulkCardPasteImage(event, ${idx}, 'DIAGRAM_${dIdx}')">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                    <span style="font-size:11.5px; font-weight:800; color:${dIdx === 0 ? '#fdb813' : '#c084fc'};">📐 Diagram #${dIdx + 1}</span>
                    ${(dSlot.previewUrl || diags.length > 2) ? `<button type="button" onclick="removeOrClearBulkCardDiagramSlot(${idx}, ${dIdx})" style="background:rgba(239,68,68,0.15); color:#ef4444; border:none; border-radius:5px; padding:2px 7px; font-size:11px; font-weight:700; cursor:pointer;">✕</button>` : ''}
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:6px;">
                    <input type="file" id="bulkDiagFile_${idx}_${dIdx}" accept="image/*" multiple style="display:none;" onchange="handleBulkCardFileSelect(this, ${idx}, 'DIAGRAM_${dIdx}')">
                    <button type="button" onclick="triggerBulkCardClipboardPaste(${idx}, 'DIAGRAM_${dIdx}')" style="background:rgba(16,185,129,0.15); color:#10b981; border:1px solid rgba(16,185,129,0.4); border-radius:5px; padding:4px 8px; font-size:11px; font-weight:700; cursor:pointer;">📋 Paste</button>
                    <button type="button" onclick="document.getElementById('bulkDiagFile_${idx}_${dIdx}').click()" style="background:rgba(253,184,19,0.15); color:#fdb813; border:1px solid rgba(253,184,19,0.4); border-radius:5px; padding:4px 8px; font-size:11px; cursor:pointer;">📁 Upload</button>
                </div>
                <div style="display:flex; gap:5px;">
                    <input type="text" class="input-field" placeholder="Caption #${dIdx + 1} (or Ctrl+V here)" value="${escAttr(dSlot.caption)}" oninput="updateBulkCardDiagramSubField(${idx}, ${dIdx}, 'caption', this.value)" onpaste="handleBulkCardPasteImage(event, ${idx}, 'DIAGRAM_${dIdx}')" style="margin:0; padding:4px 7px; font-size:11px; flex:1;">
                    <select class="input-field" onchange="updateBulkCardDiagramSubField(${idx}, ${dIdx}, 'bgMode', this.value)" style="margin:0; padding:4px 6px; font-size:11px; width:auto;">
                        <option value="light" ${dSlot.bgMode === 'light' ? 'selected' : ''}>☀️ White</option>
                        <option value="dark" ${dSlot.bgMode === 'dark' ? 'selected' : ''}>🌙 Dark</option>
                    </select>
                </div>
            </div>
        `).join('');

        return `
            <div id="bulkStagedCard_${idx}" style="background:#0d121f; border:1.5px solid ${ready ? 'rgba(56,189,248,0.35)' : 'rgba(239,68,68,0.65)'}; border-radius:12px; padding:14px; transition:0.2s;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px; padding-bottom:8px; border-bottom:1px solid #1e293b;">
                    <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                        <span style="background:var(--primary-yellow); color:#000; font-weight:900; font-size:12px; padding:3px 10px; border-radius:6px;">Q #${idx + 1}</span>
                        <span id="bulkCardStatusBadge_${idx}" style="background:${ready ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.18)'}; color:${ready ? '#10b981' : '#ef4444'}; border:1px solid ${ready ? 'rgba(16,185,129,0.4)' : 'rgba(239,68,68,0.45)'}; padding:3px 10px; border-radius:20px; font-size:11px; font-weight:800;">
                            ${ready ? `🟢 Correct Option Auto-Filled: (${item.correctAnswers.join(', ')})${mt.enabled ? ` • 📊 Table (${mt.rows} rows)` : ''}` : '⚠️ Click A / B / C / D below to select Correct Answer'}
                        </span>
                    </div>
                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <button type="button" onclick="loadBulkCardIntoMainSingleForm(${idx})" style="background:rgba(56,189,248,0.15); color:#38bdf8; border:1px solid rgba(56,189,248,0.4); border-radius:6px; padding:5px 10px; font-size:11px; font-weight:700; cursor:pointer;">⬆️ Edit in Main Form</button>
                        <button type="button" onclick="toggleBulkCardExtraTools(${idx})" style="background:rgba(168,85,247,0.15); color:#c084fc; border:1px solid rgba(168,85,247,0.4); border-radius:6px; padding:5px 10px; font-size:11px; font-weight:700; cursor:pointer;">
                            🖼️ + Multi-Diagrams ${attachedDiagCount > 0 ? `(${attachedDiagCount})` : ''} / Table ${(item.questionImageBlob || attachedDiagCount > 0 || item.explanationImageBlob || mt.enabled) ? '●' : ''}
                        </button>
                        <select class="input-field" onchange="updateBulkItemField(${idx}, 'level', this.value)" style="margin:0; width:auto; padding:4px 9px; font-size:11.5px; font-weight:700;">
                            <option value="Mixed" ${item.level === 'Mixed' ? 'selected' : ''}>Mixed</option>
                            <option value="Easy" ${item.level === 'Easy' ? 'selected' : ''}>Easy</option>
                            <option value="Medium" ${item.level === 'Medium' ? 'selected' : ''}>Medium</option>
                            <option value="Hard" ${item.level === 'Hard' ? 'selected' : ''}>Hard</option>
                        </select>
                        <button type="button" onclick="removeBulkStagedCard(${idx})" style="background:rgba(239,68,68,0.15); color:#ef4444; border:1px solid rgba(239,68,68,0.35); border-radius:6px; padding:4px 9px; font-size:11px; font-weight:700; cursor:pointer;">🗑️ Remove</button>
                    </div>
                </div>

                <div style="font-size:11px; color:#94a3b8; margin-bottom:4px; font-weight:700;">✏️ Edit Question Text Manually (if needed):</div>
                <textarea class="input-field" style="min-height:68px; font-size:13.5px; margin-bottom:8px;" placeholder="Question #${idx + 1} text (or paste screenshot with Ctrl+V)..." onfocus="setLastFocusedFormulaInput(this)" oninput="updateBulkItemField(${idx}, 'question', this.value)" onpaste="handleBulkCardPasteImage(event, ${idx}, 'QUESTION')">${item.question}</textarea>

                <div id="bulkCardToolsDrawer_${idx}" style="display:${item.showTools ? 'block' : 'none'}; background:#111729; border:1px dashed #334155; border-radius:10px; padding:12px; margin-bottom:10px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
                        <span style="font-size:11.5px; font-weight:800; color:#fdb813;">📐 Attach 1, 2, or Multiple Diagrams Under Q #${idx + 1}:</span>
                        <button type="button" onclick="addAnotherBulkCardDiagramSlot(${idx})" style="background:rgba(168,85,247,0.18); color:#c084fc; border:1px solid rgba(168,85,247,0.45); border-radius:6px; padding:4px 10px; font-size:11px; font-weight:800; cursor:pointer;">➕ Add Another Diagram Slot</button>
                    </div>

                    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(205px, 1fr)); gap:10px;">
                        <div style="background:#0b0f19; border:1px solid rgba(56,189,248,0.35); border-radius:8px; padding:9px;" onpaste="handleBulkCardPasteImage(event, ${idx}, 'QUESTION')">
                            <div style="font-size:11.5px; font-weight:800; color:#38bdf8; margin-bottom:6px;">📸 Question Image / Screenshot</div>
                            <div style="display:flex; gap:6px; flex-wrap:wrap;">
                                <input type="file" id="bulkQImgFile_${idx}" accept="image/*" style="display:none;" onchange="handleBulkCardFileSelect(this, ${idx}, 'QUESTION')">
                                <button type="button" onclick="triggerBulkCardClipboardPaste(${idx}, 'QUESTION')" style="background:rgba(16,185,129,0.15); color:#10b981; border:1px solid rgba(16,185,129,0.4); border-radius:5px; padding:4px 8px; font-size:11px; font-weight:700; cursor:pointer;">📋 Paste</button>
                                <button type="button" onclick="document.getElementById('bulkQImgFile_${idx}').click()" style="background:rgba(56,189,248,0.15); color:#38bdf8; border:1px solid rgba(56,189,248,0.4); border-radius:5px; padding:4px 8px; font-size:11px; cursor:pointer;">📁 Upload</button>
                                ${item.questionImagePreviewUrl ? `<button type="button" onclick="clearBulkCardImageSlot(${idx}, 'QUESTION')" style="background:rgba(239,68,68,0.15); color:#ef4444; border:none; border-radius:5px; padding:4px 8px; font-size:11px; cursor:pointer;">✕</button>` : ''}
                            </div>
                        </div>

                        ${multiDiagramSlotsHtml}

                        <div style="background:#0b0f19; border:1px solid rgba(16,185,129,0.35); border-radius:8px; padding:9px;" onpaste="handleBulkCardPasteImage(event, ${idx}, 'EXPLANATION')">
                            <div style="font-size:11.5px; font-weight:800; color:#10b981; margin-bottom:6px;">🖼️ Explanation Solution Image</div>
                            <div style="display:flex; gap:6px; flex-wrap:wrap;">
                                <input type="file" id="bulkExpFile_${idx}" accept="image/*" style="display:none;" onchange="handleBulkCardFileSelect(this, ${idx}, 'EXPLANATION')">
                                <button type="button" onclick="triggerBulkCardClipboardPaste(${idx}, 'EXPLANATION')" style="background:rgba(16,185,129,0.15); color:#10b981; border:1px solid rgba(16,185,129,0.4); border-radius:5px; padding:4px 8px; font-size:11px; font-weight:700; cursor:pointer;">📋 Paste</button>
                                <button type="button" onclick="document.getElementById('bulkExpFile_${idx}').click()" style="background:rgba(56,189,248,0.15); color:#38bdf8; border:1px solid rgba(56,189,248,0.4); border-radius:5px; padding:4px 8px; font-size:11px; cursor:pointer;">📁 Upload</button>
                                ${item.explanationImagePreviewUrl ? `<button type="button" onclick="clearBulkCardImageSlot(${idx}, 'EXPLANATION')" style="background:rgba(239,68,68,0.15); color:#ef4444; border:none; border-radius:5px; padding:4px 8px; font-size:11px; cursor:pointer;">✕</button>` : ''}
                            </div>
                        </div>
                    </div>

                    <div style="margin-top:8px;">
                        <label style="display:inline-flex; align-items:center; gap:7px; font-size:12px; color:#c084fc; font-weight:700; cursor:pointer;">
                            <input type="checkbox" ${mt.enabled ? 'checked' : ''} onchange="toggleBulkCardMatchTable(${idx}, this.checked)" style="accent-color:#a855f7;">
                            <span>📊 Enable Custom Match-the-Column Table for Q #${idx + 1}</span>
                        </label>
                        ${matchTableGridHtml}
                    </div>
                </div>

                <div style="font-size:11px; color:#94a3b8; margin-bottom:4px; font-weight:700;">✅ Options &amp; Auto-Detected Correct Answer (Click checkbox A/B/C/D or edit option text anytime):</div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:8px;">
                    ${['A', 'B', 'C', 'D'].map(letter => `
                        <div style="display:flex; align-items:center; gap:6px; background:${item.correctAnswers.includes(letter) ? 'rgba(16,185,129,0.12)' : '#13192a'}; border:1.5px solid ${item.correctAnswers.includes(letter) ? '#10b981' : '#263147'}; border-radius:8px; padding:4px 8px;">
                            <label style="display:flex; align-items:center; gap:5px; cursor:pointer; font-weight:900; font-size:13px; color:${item.correctAnswers.includes(letter) ? '#10b981' : '#94a3b8'}; user-select:none;" title="Mark ${letter} as Correct Answer">
                                <input type="checkbox" ${item.correctAnswers.includes(letter) ? 'checked' : ''} onchange="toggleBulkItemCorrectAns(${idx}, '${letter}', this.checked)" style="accent-color:#10b981; width:16px; height:16px; cursor:pointer;">
                                ${letter}
                            </label>
                            <input type="text" class="input-field" value="${escAttr(item.options[letter])}" placeholder="Option ${letter}" onfocus="setLastFocusedFormulaInput(this)" oninput="updateBulkItemField(${idx}, '${letter}', this.value)" style="margin:0; border:none; background:transparent; padding:5px 4px; font-size:13px; color:#fff;">
                        </div>
                    `).join('')}
                </div>

                <textarea class="input-field" style="min-height:48px; font-size:12.5px; margin-bottom:8px;" placeholder="Explanation (Optional — edit text or press Ctrl+V to paste solution screenshot)..." onfocus="setLastFocusedFormulaInput(this)" oninput="updateBulkItemField(${idx}, 'explanation', this.value)" onpaste="handleBulkCardPasteImage(event, ${idx}, 'EXPLANATION')">${item.explanation}</textarea>

                <div id="bulkCardLivePreview_${idx}" style="background:#080c15; border:1px solid rgba(253,184,19,0.28); border-radius:8px; padding:10px 12px; font-size:13px;"></div>
            </div>
        `;
    }).join('');

    adminBulkStagedQuestions.forEach((_, idx) => refreshSingleBulkCardPreview(idx));
}

// Ensures any folder where MCQs are uploaded is marked as 'mcq' (End Topic) instead of 'both' (Empty Category)
async function markTargetPathAsMcqTopic(targetPath) {
    if (!targetPath) return;
    try {
        const parts = targetPath.split(' > ').filter(Boolean);
        if (getMergedChildKeysAtPath(parts).length === 0) {
            topicOverrides.editedPaths = topicOverrides.editedPaths || {};
            topicOverrides.editedPaths[targetPath] = {
                ...(topicOverrides.editedPaths[targetPath] || {}),
                displayName: parts[parts.length - 1],
                type: 'mcq'
            };
            customTopicTypes[targetPath] = { ...(customTopicTypes[targetPath] || {}), type: 'mcq' };
            await db.collection('settings').doc('topic_overrides').set(topicOverrides, { merge: true });
        }
    } catch (e) {}
}

async function uploadAllBulkStagedMCQs() {
    if (!adminBulkStagedQuestions.length) return showNotification('⚠️ No questions in the bulk queue.');
    const targetPath = adminSelectedPath.join(' > ');
    if (!targetPath) return showNotification('⚠️ Select a Target Destination folder in Step 1 first.');

    const incompleteIdx = adminBulkStagedQuestions.findIndex(q => !isBulkItemReady(q));
    if (incompleteIdx !== -1) {
        const card = document.getElementById(`bulkStagedCard_${incompleteIdx}`);
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return alert(`⚠️ Question #${incompleteIdx + 1} is missing a Correct Answer or Option A/B. Please check card #${incompleteIdx + 1} and tick its Correct Answer checkbox before uploading!`);
    }

    const btn = document.getElementById('btnUploadAllBulkMCQs');
    if (btn) { btn.disabled = true; btn.innerText = '⏳ Uploading Batch...'; }

    try {
        const leaf = (adminSelectedPath[adminSelectedPath.length - 1] || '').replace(/^\d+\.\s*/, '').trim();
        const total = adminBulkStagedQuestions.length;
        const preparedDocs = [];

        for (let i = 0; i < total; i++) {
            const item = adminBulkStagedQuestions[i];
            if (btn) btn.innerText = `⏳ Processing Q ${i + 1} of ${total}...`;

            let questionImageUrl = null;
            if (item.questionImageBlob) {
                if (btn) btn.innerText = `☁️ Uploading Q#${i + 1} Image...`;
                questionImageUrl = await uploadFileToCloudinary(item.questionImageBlob);
            }

            const diags = getNormalizedItemDiagrams(item);
            const uploadedDiagrams = [];
            for (let dIdx = 0; dIdx < diags.length; dIdx++) {
                const dSlot = diags[dIdx];
                if (dSlot && dSlot.blob) {
                    if (btn) btn.innerText = `☁️ Uploading Q#${i + 1} Diagram #${dIdx + 1}...`;
                    const uUrl = await uploadFileToCloudinary(dSlot.blob);
                    uploadedDiagrams.push({
                        url: uUrl,
                        caption: dSlot.caption || '',
                        bgMode: dSlot.bgMode || 'light'
                    });
                }
            }

            let explanationImageUrl = null;
            if (item.explanationImageBlob) {
                if (btn) btn.innerText = `☁️ Uploading Q#${i + 1} Solution Image...`;
                explanationImageUrl = await uploadFileToCloudinary(item.explanationImageBlob);
            }

            let finalQuestionHtml = formatMultilineTextToHtml(item.question.trim());
            const matchTableHtml = buildBulkItemMatchTableHtml(item);
            const diagramsHtml = buildMultiDiagramsHtmlFromList(uploadedDiagrams, false);

            if (questionImageUrl) {
                const safeQUrl = questionImageUrl.replace(/'/g, "\\'");
                const qImgBlock = `<div class="mcq-question-text-img-wrap"><img src="${questionImageUrl}" alt="Question" onclick="openStudentDiagramLightbox('${safeQUrl}', 'Question Image')" title="Tap to zoom"></div>`;
                finalQuestionHtml = finalQuestionHtml ? `${finalQuestionHtml}${qImgBlock}` : qImgBlock;
            }
            if (matchTableHtml) {
                finalQuestionHtml = `${finalQuestionHtml}${matchTableHtml}`;
            }
            if (diagramsHtml) {
                finalQuestionHtml = `${finalQuestionHtml}${diagramsHtml}`;
            }

            let finalExplanationHtml = formatMultilineTextToHtml(item.explanation.trim());
            if (explanationImageUrl) {
                const safeEUrl = explanationImageUrl.replace(/'/g, "\\'");
                const expImgBlock = `<div class="mcq-explanation-img-wrap"><img src="${explanationImageUrl}" alt="Explanation Solution" onclick="openStudentDiagramLightbox('${safeEUrl}', 'Solution / Explanation')" title="Tap to zoom"></div>`;
                finalExplanationHtml = finalExplanationHtml ? `${finalExplanationHtml}${expImgBlock}` : expImgBlock;
            }

            let level = item.level || 'Mixed';
            if (['Easy', 'Medium', 'Hard', 'Mixed'].includes(leaf) && level === 'Mixed') level = leaf;

            const isNumBulk = item.questionType === 'numerical';
            const lcBulkStatus = window.McqsAdminLifecycle ? window.McqsAdminLifecycle.getUploadStatus() : 'published';
            const lcBulkAuthor = window.McqsAdminLifecycle ? window.McqsAdminLifecycle.getAuthorMeta() : { createdBy: auth.currentUser?.uid || 'admin', createdByName: auth.currentUser?.displayName || 'Admin' };
            preparedDocs.push({
                type: 'mcq',
                lifecycleStatus: lcBulkStatus,
                ...lcBulkAuthor,
                questionType: isNumBulk ? 'numerical' : 'mcq',
                numericalAnswer: isNumBulk ? String(item.numericalAnswer ?? '').trim() : null,
                numericalTolerance: isNumBulk ? (Number.isFinite(Number(item.numericalTolerance)) ? Number(item.numericalTolerance) : 0) : 0,
                path: targetPath,
                level,
                question: finalQuestionHtml,
                rawQuestionText: item.question.trim(),
                options: isNumBulk ? {} : {
                    A: item.options.A.trim(),
                    B: item.options.B.trim(),
                    C: item.options.C.trim(),
                    D: item.options.D.trim()
                },
                correctAnswers: isNumBulk ? [] : item.correctAnswers,
                explanation: finalExplanationHtml,
                pyqTag: (item.pyqTag || '').trim(),
                ncertRef: (item.ncertRef || '').trim(),
                imageUrl: null,
                questionImageUrl,
                diagramUrl: uploadedDiagrams[0]?.url || null,
                diagramCaption: uploadedDiagrams[0]?.caption || '',
                diagrams: uploadedDiagrams,
                explanationImageUrl,
                randomKey: Math.random()
            });
        }

        const beforeBulk = window.AdminHooks
            ? await window.AdminHooks.runAsync('beforeUpload', { mode: 'bulk', type: 'mcq', targetPath, docs: preparedDocs })
            : { cancelled: false, payload: { docs: preparedDocs } };
        if (beforeBulk.cancelled) {
            if (btn) { btn.disabled = false; btn.innerText = '☁️ Upload All Questions Now'; }
            return;
        }
        const docsToCommit = Array.isArray(beforeBulk.payload?.docs) ? beforeBulk.payload.docs : preparedDocs;

        const nowMs = Date.now();
        for (let i = 0; i < docsToCommit.length; i += 400) {
            const batch = db.batch();
            docsToCommit.slice(i, i + 400).forEach((docData, idx) => {
                const ref = db.collection('content').doc();
                batch.set(ref, {
                    ...docData,
                    timestamp: firebase.firestore.Timestamp.fromMillis(nowMs - (i + idx) * 1000)
                });
            });
            await batch.commit();
        }
        if (window.AdminHooks) {
            await window.AdminHooks.runAsync('afterUpload', { mode: 'bulk', type: 'mcq', targetPath, count: docsToCommit.length });
        }

        const wasDraftBatch = (window.McqsAdminLifecycle && window.McqsAdminLifecycle.getUploadStatus() === 'draft');
        if (window.__mcqsAdminRole !== 'contributor') {
            await markTargetPathAsMcqTopic(targetPath);
            if (!wasDraftBatch && typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
        }
        document.getElementById('admSmartPasteInput').value = '';
        clearBulkStagedQueue();
        showNotification(wasDraftBatch
            ? `📝 Staged all ${preparedDocs.length} questions safely as Drafts in Flash-Verify QC!`
            : `🎉 Successfully published all ${preparedDocs.length} questions live!`);
        refreshAutoMixAvailableCounts();
    } catch (err) {
        alert('⚠️ Bulk Upload Error: ' + err.message);
    }
    if (btn) {
        btn.disabled = false;
        btn.innerText = '☁️ Upload All Questions Now';
    }
}

function insertAdminFormulaAtCursor(snippet) {
    let target = lastFocusedFormulaInput || document.getElementById('admQuestion');
    if (!target) return;
    target.focus();
    const start = target.selectionStart !== undefined ? target.selectionStart : target.value.length;
    const end = target.selectionEnd !== undefined ? target.selectionEnd : target.value.length;
    const text = target.value;
    target.value = text.substring(0, start) + snippet + text.substring(end);
    const nextPos = start + snippet.length;
    target.selectionStart = target.selectionEnd = nextPos;
    target.dispatchEvent(new Event('input', { bubbles: true }));
    updateAdminLiveFormulaPreview();
}

function formatPlainChemistryToLatex() {
    let target = lastFocusedFormulaInput || document.getElementById('admQuestion');
    if (!target || !target.value.trim()) {
        return showNotification('⚠️ Click inside Question, Table Cell, Option, or Explanation with text first.');
    }
    let s = target.value;
    s = s.replace(/<=>|<-->/g, '$\\rightleftharpoons$');
    s = s.replace(/-->|->/g, '$\\rightarrow$');
    s = s.replace(/\b([A-Z][a-z]?)(\d+)\b/g, '$1$_$2$');
    s = s.replace(/\^(\d+[+\-]|[+\-]\d*)/g, '$^{$1}$');
    target.value = s;
    target.dispatchEvent(new Event('input', { bubbles: true }));
    updateAdminLiveFormulaPreview();
    showNotification('✨ Reactions & subscripts formatted!');
}

// ==========================================
// 📊 MATCH-THE-COLUMN / CUSTOM TABLE BUILDER FUNCTIONS (UP TO 15 ROWS)
// ==========================================
function toggleAdminMatchTableBuilder(checked) {
    adminMatchTableState.enabled = Boolean(checked);
    const wrap = document.getElementById('admMatchTableBuilderWrap');
    if (wrap) wrap.style.display = adminMatchTableState.enabled ? 'block' : 'none';
    if (adminMatchTableState.enabled) {
        renderAdminMatchTableInputs();
    }
    updateAdminLiveFormulaPreview();
}

function resizeAdminMatchTable(deltaRows, deltaCols) {
    adminMatchTableState.rows = Math.min(15, Math.max(1, adminMatchTableState.rows + deltaRows));
    adminMatchTableState.cols = Math.min(5, Math.max(1, adminMatchTableState.cols + deltaCols));
    while (adminMatchTableState.cells.length < adminMatchTableState.rows) {
        adminMatchTableState.cells.push(['', '', '', '', '']);
    }
    renderAdminMatchTableInputs();
    updateAdminLiveFormulaPreview();
}

function updateAdminMatchTableHeader(colIdx, val) {
    adminMatchTableState.headers[colIdx] = val;
    updateAdminLiveFormulaPreview();
}

function updateAdminMatchTableCell(rowIdx, colIdx, val) {
    if (!adminMatchTableState.cells[rowIdx]) adminMatchTableState.cells[rowIdx] = ['', '', '', '', ''];
    adminMatchTableState.cells[rowIdx][colIdx] = val;
    updateAdminLiveFormulaPreview();
}

function applyMatchTablePrefixPreset(preset) {
    const roman = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv'];
    const lower = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o'];
    const upper = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O'];
    const pqrs  = ['P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', 'A', 'B', 'C', 'D'];

    for (let r = 0; r < adminMatchTableState.rows; r++) {
        if (!adminMatchTableState.cells[r]) adminMatchTableState.cells[r] = ['', '', '', '', ''];
        let c0 = (adminMatchTableState.cells[r][0] || '').replace(/^[a-zA-Z0-9\(\)\.\-]+\s*/, '');
        let c1 = (adminMatchTableState.cells[r][1] || '').replace(/^[a-zA-Z0-9\(\)\.\-]+\s*/, '');
        if (preset === 'abcd_roman') {
            adminMatchTableState.cells[r][0] = `${lower[r]}. ${c0}`;
            if (adminMatchTableState.cols >= 2) adminMatchTableState.cells[r][1] = `${roman[r]}. ${c1}`;
        } else if (preset === 'ABCD_1234') {
            adminMatchTableState.cells[r][0] = `${upper[r]}. ${c0}`;
            if (adminMatchTableState.cols >= 2) adminMatchTableState.cells[r][1] = `${r + 1}. ${c1}`;
        } else if (preset === 'PQRS_1234') {
            adminMatchTableState.cells[r][0] = `${pqrs[r]}. ${c0}`;
            if (adminMatchTableState.cols >= 2) adminMatchTableState.cells[r][1] = `${r + 1}. ${c1}`;
        }
    }
    renderAdminMatchTableInputs();
    updateAdminLiveFormulaPreview();
}

function resetAdminMatchTableCells() {
    for (let r = 0; r < 15; r++) {
        adminMatchTableState.cells[r] = ['', '', '', '', ''];
    }
    renderAdminMatchTableInputs();
    updateAdminLiveFormulaPreview();
}

function renderAdminMatchTableInputs() {
    const container = document.getElementById('admMatchTableInputsContainer');
    const rBadge = document.getElementById('admTableRowsBadge');
    const cBadge = document.getElementById('admTableColsBadge');
    if (rBadge) rBadge.innerText = adminMatchTableState.rows;
    if (cBadge) cBadge.innerText = adminMatchTableState.cols;
    if (!container) return;

    const cols = adminMatchTableState.cols;
    const rows = adminMatchTableState.rows;

    let html = `<table style="width:100%; border-collapse:collapse; min-width:420px;"><thead><tr>`;
    for (let c = 0; c < cols; c++) {
        const hVal = (adminMatchTableState.headers[c] || `Column ${c + 1}`).replace(/"/g, '&quot;');
        html += `<th style="padding:6px; background:#1a2234; border:1px solid #2b3954;">
            <input type="text" class="input-field" value="${hVal}" placeholder="Column Header ${c + 1} (e.g. Column I (Order))" onfocus="setLastFocusedFormulaInput(this)" oninput="updateAdminMatchTableHeader(${c}, this.value)" style="margin:0; padding:8px 10px; font-weight:800; font-size:13px; color:#fdb813; background:#0f1523; border-color:#334155;">
        </th>`;
    }
    html += `</tr></thead><tbody>`;

    for (let r = 0; r < rows; r++) {
        html += `<tr>`;
        for (let c = 0; c < cols; c++) {
            const cVal = ((adminMatchTableState.cells[r] && adminMatchTableState.cells[r][c]) || '').replace(/"/g, '&quot;');
            html += `<td style="padding:5px; background:#131824; border:1px solid #263147;">
                <input type="text" class="input-field" value="${cVal}" placeholder="Row ${r + 1}, Col ${c + 1}" onfocus="setLastFocusedFormulaInput(this)" oninput="updateAdminMatchTableCell(${r}, ${c}, this.value)" style="margin:0; padding:8px 10px; font-size:13px; color:#fff; background:#0b0f19;">
            </td>`;
        }
        html += `</tr>`;
    }
    html += `</tbody></table>`;
    container.innerHTML = html;
}

function formatCellWithBoldPrefix(rawCell) {
    let safe = String(rawCell || '').trim();
    if (!safe) return '';
    return safe.replace(/^([a-zA-Z0-9\(\)]{1,6}[\.\)])(\s+)/, '<b>$1</b>$2');
}

function buildMatchTableHtmlForQuestion() {
    if (!adminMatchTableState.enabled) return '';
    const cols = adminMatchTableState.cols;
    const rows = adminMatchTableState.rows;

    let hasAnyContent = false;
    let theadHtml = '<tr>';
    for (let c = 0; c < cols; c++) {
        let hText = (adminMatchTableState.headers[c] || '').trim();
        theadHtml += `<th>${hText || `Column ${c + 1}`}</th>`;
    }
    theadHtml += '</tr>';

    let tbodyHtml = '';
    for (let r = 0; r < rows; r++) {
        let rowCells = [];
        let rowHasText = false;
        for (let c = 0; c < cols; c++) {
            let val = (adminMatchTableState.cells[r] && adminMatchTableState.cells[r][c]) ? adminMatchTableState.cells[r][c].trim() : '';
            if (val) rowHasText = true;
            rowCells.push(`<td>${formatCellWithBoldPrefix(val)}</td>`);
        }
        if (rowHasText) {
            hasAnyContent = true;
            tbodyHtml += `<tr>${rowCells.join('')}</tr>`;
        }
    }

    if (!hasAnyContent) return '';
    return `<div class="mcq-match-table-wrap"><table class="mcq-match-table"><thead>${theadHtml}</thead><tbody>${tbodyHtml}</tbody></table></div>`;
}

// ==========================================
// 📸 UNIVERSAL SCREENSHOT PASTE & FILE UPLOAD (QUESTION, DIAGRAMS, EXPLANATION)
// ==========================================
function getSlotDomIds(slot) {
    if (slot === 'QUESTION') {
        return { fileId: 'admQTextImageFile', wrapId: 'admQTextImgPreviewWrap', imgId: 'admQTextImgPreview', clrId: 'btnClearQTextImg', label: 'Question Image' };
    } else if (slot === 'DIAGRAM') {
        return { fileId: 'admQImage', wrapId: 'admDiagramPreviewWrap', imgId: 'admDiagramPreviewImg', clrId: 'btnClearDiagramImg', label: 'Diagram #1 Image' };
    } else {
        return { fileId: 'admExpImageFile', wrapId: 'admExpImgPreviewWrap', imgId: 'admExpImgPreview', clrId: 'btnClearExpImg', label: 'Explanation Image' };
    }
}

function applyBlobOrFileToSlot(slot, blobOrFile) {
    if (!blobOrFile) return;
    adminImageSlots[slot] = blobOrFile;
    const { wrapId, imgId, clrId, label } = getSlotDomIds(slot);
    const url = URL.createObjectURL(blobOrFile);
    const wrap = document.getElementById(wrapId);
    const img = document.getElementById(imgId);
    const clr = document.getElementById(clrId);
    if (img) img.src = url;
    if (wrap) wrap.style.display = 'block';
    if (clr) clr.style.display = 'inline-block';
    if (slot === 'DIAGRAM') updateAdminDiagramPreviewBg();
    updateAdminLiveFormulaPreview();
    showNotification(`📸 ${label} attached!`);
}

function handleUniversalFileSelect(inputEl, slot) {
    if (!inputEl || !inputEl.files || !inputEl.files[0]) return;
    applyBlobOrFileToSlot(slot, inputEl.files[0]);
}

function handleUniversalImagePaste(event, slot) {
    const items = event.clipboardData?.items;
    if (!items) return;
    for (let item of items) {
        if (item.type && item.type.indexOf('image') !== -1) {
            event.preventDefault();
            event.stopPropagation();
            const blob = item.getAsFile();
            applyBlobOrFileToSlot(slot, blob);
            return;
        }
    }
}

async function triggerClipboardImagePaste(slot) {
    try {
        if (navigator.clipboard && typeof navigator.clipboard.read === 'function') {
            const clipboardItems = await navigator.clipboard.read();
            for (const item of clipboardItems) {
                const imgType = item.types.find(t => t.startsWith('image/'));
                if (imgType) {
                    const blob = await item.getType(imgType);
                    applyBlobOrFileToSlot(slot, blob);
                    return;
                }
            }
            showNotification('⚠️ No screenshot found on clipboard. Take a screenshot first, then click Paste Screenshot!');
        } else {
            throw new Error('Clipboard read API not supported');
        }
    } catch (e) {
        const focusId = slot === 'QUESTION' ? 'admQuestion' : (slot === 'DIAGRAM' ? 'admDiagramCaption' : 'admExplanation');
        const el = document.getElementById(focusId);
        if (el) el.focus();
        showNotification('📋 Box focused! Now press Ctrl+V (Desktop) or Long-Press -> Paste (Mobile) to paste your screenshot.');
    }
}

function clearUniversalImageSlot(slot) {
    adminImageSlots[slot] = null;
    const { fileId, wrapId, imgId, clrId } = getSlotDomIds(slot);
    const f = document.getElementById(fileId);
    const wrap = document.getElementById(wrapId);
    const img = document.getElementById(imgId);
    const clr = document.getElementById(clrId);
    if (f) f.value = '';
    if (img) img.src = '';
    if (wrap) wrap.style.display = 'none';
    if (clr) clr.style.display = 'none';
    if (slot === 'DIAGRAM') {
        const cap = document.getElementById('admDiagramCaption');
        if (cap) cap.value = '';
    }
    updateAdminLiveFormulaPreview();
}

function updateAdminDiagramPreviewBg() {
    const mode = document.getElementById('admDiagramBgMode')?.value || 'light';
    const wrap = document.getElementById('admDiagramPreviewWrap');
    if (wrap) wrap.style.background = mode === 'dark' ? '#0d1527' : '#ffffff';
}

function updateAdminLiveFormulaPreview() {
    const card = document.getElementById('admLiveFormulaPreviewCard');
    const content = document.getElementById('admLiveFormulaPreviewContent');
    if (!card || !content) return;

    const qRaw = document.getElementById('admQuestion')?.value.trim() || '';
    const qFormatted = formatMultilineTextToHtml(qRaw);
    const tableHtml = buildMatchTableHtmlForQuestion();

    const d1Src = document.getElementById('admDiagramPreviewImg')?.getAttribute('src') || '';
    const d1Cap = document.getElementById('admDiagramCaption')?.value.trim() || '';
    const d1Bg  = document.getElementById('admDiagramBgMode')?.value || 'light';

    const previewDiagList = [];
    if (d1Src) previewDiagList.push({ url: d1Src, caption: d1Cap, bgMode: d1Bg });
    (adminExtraSingleDiagrams || []).forEach(slot => {
        if (slot && slot.previewUrl) {
            previewDiagList.push({ url: slot.previewUrl, caption: slot.caption || '', bgMode: slot.bgMode || 'light' });
        }
    });
    const diagramsHtml = buildMultiDiagramsHtmlFromList(previewDiagList, true);

    const a = document.getElementById('admOptA')?.value.trim() || '';
    const b = document.getElementById('admOptB')?.value.trim() || '';
    const c = document.getElementById('admOptC')?.value.trim() || '';
    const d = document.getElementById('admOptD')?.value.trim() || '';
    const expRaw = document.getElementById('admExplanation')?.value.trim() || '';
    const expFormatted = formatMultilineTextToHtml(expRaw);

    if (!qFormatted && !tableHtml && !diagramsHtml && !a && !b && !c && !d && !expFormatted) {
        card.style.display = 'none';
        return;
    }
    card.style.display = 'block';
    content.innerHTML = `
        ${qFormatted ? `<div style="margin-bottom:10px; line-height:1.7;"><b>Q:</b> ${qFormatted}</div>` : ''}
        ${tableHtml}
        ${diagramsHtml}
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; font-size:13px; color:#cbd5e1; margin-top:8px;">
            ${a ? `<div><b>A)</b> ${a}</div>` : ''}
            ${b ? `<div><b>B)</b> ${b}</div>` : ''}
            ${c ? `<div><b>C)</b> ${c}</div>` : ''}
            ${d ? `<div><b>D)</b> ${d}</div>` : ''}
        </div>
        ${expFormatted ? `<div style="margin-top:10px; font-size:12.5px; color:#94a3b8; border-top:1px solid #1e293b; padding-top:8px; line-height:1.65;"><b>Exp:</b> ${expFormatted}</div>` : ''}
    `;

    if (typeof renderMathInElement === 'function') {
        renderMathInElement(content, {
            delimiters: [
                { left: '$$', right: '$$', display: true },
                { left: '$', right: '$', display: false },
                { left: '\\(', right: '\\)', display: false },
                { left: '\\[', right: '\\]', display: true }
            ],
            throwOnError: false
        });
    }
}

function getBaseSubtopicPathForMixed() {
    if (!Array.isArray(adminSelectedPath) || adminSelectedPath.length === 0) return '';
    const last = adminSelectedPath[adminSelectedPath.length - 1].replace(/^\d+\.\s*/, '').trim().toLowerCase();
    if (['easy', 'medium', 'hard', 'mixed'].includes(last) && adminSelectedPath.length > 1) {
        return adminSelectedPath.slice(0, -1).join(' > ');
    }
    return adminSelectedPath.join(' > ');
}

async function fetchSubtopicDifficultyPools(baseSubtopicPath) {
    const snap = await db.collection('content')
        .where('path', '>=', baseSubtopicPath)
        .where('path', '<=', baseSubtopicPath + '\uf8ff')
        .get();

    const pools = { Easy: [], Medium: [], Hard: [], MixedDocs: [] };
    const seenSig = { Easy: new Set(), Medium: new Set(), Hard: new Set() };

    snap.forEach(doc => {
        const d = doc.data();
        if (d.type && d.type !== 'mcq') return;
        if (d.lifecycleStatus === 'draft' || d.lifecycleStatus === 'verified') return;
        const p = (d.path || '').trim();
        const leaf = p.split(' > ').pop().replace(/^\d+\.\s*/, '').trim().toLowerCase();
        const lvl = (d.level || '').trim().toLowerCase();

        if (p === `${baseSubtopicPath} > Mixed` || leaf === 'mixed') {
            pools.MixedDocs.push({ id: doc.id, ref: doc.ref, data: d });
            return;
        }

        let targetBucket = null;
        if (leaf === 'easy' || lvl === 'easy') targetBucket = 'Easy';
        else if (leaf === 'medium' || lvl === 'medium') targetBucket = 'Medium';
        else if (leaf === 'hard' || lvl === 'hard') targetBucket = 'Hard';

        if (targetBucket) {
            const sig = `${d.question || ''}_${d.options?.A || ''}`;
            if (!seenSig[targetBucket].has(sig)) {
                seenSig[targetBucket].add(sig);
                pools[targetBucket].push({ id: doc.id, ...d, sourceLevel: targetBucket });
            }
        }
    });
    return pools;
}

async function refreshAutoMixAvailableCounts() {
    const baseSub = getBaseSubtopicPathForMixed();
    const txtEl = document.getElementById('autoMixDetectedSubtopicText');
    const badgesEl = document.getElementById('autoMixLiveCountsBadges');
    if (txtEl) txtEl.innerText = baseSub || 'Select a Subtopic above';
    if (!baseSub || !badgesEl) return;

    badgesEl.innerHTML = `<span style="color:#94a3b8; font-size:11.5px;">Checking...</span>`;
    try {
        const pools = await fetchSubtopicDifficultyPools(baseSub);
        badgesEl.innerHTML = `
            <span style="background:rgba(16,185,129,0.15); color:#10b981; border:1px solid rgba(16,185,129,0.4); padding:3px 9px; border-radius:20px; font-size:11px; font-weight:800;">🟢 Easy: ${pools.Easy.length}</span>
            <span style="background:rgba(234,179,8,0.15); color:#eab308; border:1px solid rgba(234,179,8,0.4); padding:3px 9px; border-radius:20px; font-size:11px; font-weight:800;">🟡 Medium: ${pools.Medium.length}</span>
            <span style="background:rgba(244,63,94,0.15); color:#f43f5e; border:1px solid rgba(244,63,94,0.4); padding:3px 9px; border-radius:20px; font-size:11px; font-weight:800;">🔴 Hard: ${pools.Hard.length}</span>
            <span style="background:rgba(168,85,247,0.18); color:#c084fc; border:1px solid rgba(168,85,247,0.4); padding:3px 9px; border-radius:20px; font-size:11px; font-weight:800;">⚡ In Mixed: ${pools.MixedDocs.length}</span>
        `;
    } catch (e) {
        badgesEl.innerHTML = `<span style="color:#ef4444; font-size:11px;">Could not load counts</span>`;
    }
}

async function generateAutoMixedQuestionsForSubtopic() {
    const baseSub = getBaseSubtopicPathForMixed();
    if (!baseSub) return showNotification('⚠️ Select a subtopic folder in Step 1 first.');

    const nEasy = Math.max(0, parseInt(document.getElementById('autoMixEasyCount')?.value || '0', 10));
    const nMed = Math.max(0, parseInt(document.getElementById('autoMixMediumCount')?.value || '0', 10));
    const nHard = Math.max(0, parseInt(document.getElementById('autoMixHardCount')?.value || '0', 10));
    const replaceExisting = document.getElementById('autoMixReplaceExisting')?.checked ?? true;

    if (nEasy + nMed + nHard === 0) {
        return showNotification('⚠️ Enter at least 1 question count for Easy, Medium, or Hard.');
    }

    const btn = document.getElementById('btnRunAutoMix');
    if (btn) { btn.innerText = '🎲 Shuffling & Building Mixed Set...'; btn.disabled = true; }

    try {
        const pools = await fetchSubtopicDifficultyPools(baseSub);
        const pickedEasy = shuffleArrayNonSerial(pools.Easy).slice(0, nEasy);
        const pickedMed = shuffleArrayNonSerial(pools.Medium).slice(0, nMed);
        const pickedHard = shuffleArrayNonSerial(pools.Hard).slice(0, nHard);

        const combined = shuffleArrayNonSerial([...pickedEasy, ...pickedMed, ...pickedHard]);
        if (combined.length === 0) {
            throw new Error(`No Easy, Medium, or Hard questions found under "${baseSub}" yet. Upload questions to Easy, Medium, or Hard first!`);
        }

        const mixedPath = `${baseSub} > Mixed`;
        if (!doesTopicPathExist(mixedPath)) {
            await db.collection('custom_topics').add({
                parentPath: baseSub,
                name: 'Mixed',
                type: 'mcq',
                icon: '⚡',
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
            await loadCustomTopics();
        }
        await markTargetPathAsMcqTopic(mixedPath);

        if (replaceExisting && pools.MixedDocs.length > 0) {
            for (let i = 0; i < pools.MixedDocs.length; i += 400) {
                const delBatch = db.batch();
                pools.MixedDocs.slice(i, i + 400).forEach(m => delBatch.delete(m.ref));
                await delBatch.commit();
            }
        }

        const nowMs = Date.now();
        for (let i = 0; i < combined.length; i += 400) {
            const addBatch = db.batch();
            combined.slice(i, i + 400).forEach((q, idx) => {
                const newDocRef = db.collection('content').doc();
                addBatch.set(newDocRef, {
                    type: 'mcq',
                    sourceDocId: q.sourceDocId || q.id,
                    path: mixedPath,
                    level: 'Mixed',
                    sourceDifficulty: q.sourceLevel || q.level || 'Mixed',
                    questionType: q.questionType || 'mcq',
                    numericalAnswer: q.numericalAnswer ?? null,
                    numericalTolerance: q.numericalTolerance ?? 0,
                    pyqTag: q.pyqTag || '',
                    ncertRef: q.ncertRef || '',
                    question: q.question || '',
                    options: q.options || {},
                    correctAnswers: q.correctAnswers || [],
                    explanation: q.explanation || '',
                    imageUrl: q.imageUrl || null,
                    questionImageUrl: q.questionImageUrl || null,
                    diagramUrl: q.diagramUrl || null,
                    diagramCaption: q.diagramCaption || '',
                    diagrams: q.diagrams || [],
                    explanationImageUrl: q.explanationImageUrl || null,
                    randomKey: Math.random(),
                    timestamp: firebase.firestore.Timestamp.fromMillis(nowMs - (i + idx) * 1000)
                });
            });
            await addBatch.commit();
        }

        if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
        showNotification(`✅ Created ${combined.length} randomly shuffled Mixed questions (${pickedEasy.length} Easy, ${pickedMed.length} Medium, ${pickedHard.length} Hard)!`);
        await refreshAutoMixAvailableCounts();
    } catch (err) {
        alert('⚠️ Auto-Mix Error: ' + err.message);
    }
    if (btn) { btn.innerText = '🎲 Auto-Combine & Shuffle into Mixed Level'; btn.disabled = false; }
}

// Milestone P1 Part 3: Clean declarative AdminHooks subscriptions (zero monkey-patching)
if (!window.__mcqsAdminBaseHooksRegistered && window.AdminHooks) {
    window.__mcqsAdminBaseHooksRegistered = true;

    window.AdminHooks.onSelectorsBuilt(() => {
        ensureMultiDiagramSlotsInSingleForm();
    });

    window.AdminHooks.onPathChange(() => {
        ensureMultiDiagramSlotsInSingleForm();
        setTimeout(refreshAutoMixAvailableCounts, 80);
    });

    window.AdminHooks.onFormClear(() => {
        clearUniversalImageSlot('QUESTION');
        clearUniversalImageSlot('DIAGRAM');
        clearUniversalImageSlot('EXPLANATION');
        adminExtraSingleDiagrams = [createEmptyDiagramSlotObj()];
        renderSingleFormExtraDiagrams();
        const tblCb = document.getElementById('admEnableMatchTable');
        if (tblCb) tblCb.checked = false;
        toggleAdminMatchTableBuilder(false);
        updateAdminLiveFormulaPreview();
    });

    window.AdminHooks.afterEdit(async ({ docId, patch, prevDoc }) => {
        if (window.McqsAdminMasterSync && typeof window.McqsAdminMasterSync.propagateEditToLinkedCopies === 'function') {
            await window.McqsAdminMasterSync.propagateEditToLinkedCopies(docId, patch, prevDoc);
        }
    });
}

// Self-Healing Guard: Ensures refreshing #/admin-panel never leaves a blank screen
(function ensureAdminPanelRendersOnRefresh() {
    function checkAndRenderAdmin() {
        const isAdmPanel = window.McqsRouter ? window.McqsRouter.getRoute().type === 'admin-panel' : window.location.hash === '#/admin-panel';
        if (isAdmPanel) {
            const dyn = document.getElementById('dynamic-content');
            if (dyn && !dyn.innerHTML.trim() && typeof _renderAdminPanel === 'function') {
                _renderAdminPanel();
            }
        }
    }
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => setTimeout(checkAndRenderAdmin, 150));
    } else {
        setTimeout(checkAndRenderAdmin, 150);
    }
    window.addEventListener('load', () => setTimeout(checkAndRenderAdmin, 300));
})();

async function processAdminUpload() {
    const type = document.getElementById('admResourceType').value;
    const targetPath = adminSelectedPath.join(' > ');
    const btn = document.getElementById('uploadBtn');
    btn.innerText = 'Uploading... Please wait';
    btn.disabled = true;

    try {
        if (type === 'mcq') {
            ensureMultiDiagramSlotsInSingleForm();
            let questionTextRaw = document.getElementById('admQuestion').value.trim();

            if (!adminMatchTableState.enabled && questionTextRaw) {
                const autoMatch = autoExtractUniversalMatchTableFromQuestionStem(questionTextRaw);
                if (autoMatch.matchTable && autoMatch.matchTable.enabled) {
                    questionTextRaw = autoMatch.cleanQuestion;
                    adminMatchTableState.enabled = true;
                    adminMatchTableState.rows = autoMatch.matchTable.rows;
                    adminMatchTableState.cols = autoMatch.matchTable.cols;
                    adminMatchTableState.headers = [...autoMatch.matchTable.headers];
                    adminMatchTableState.cells = autoMatch.matchTable.cells.map(r => [...r]);
                }
            }

            let questionTextFormatted = formatMultilineTextToHtml(questionTextRaw);
            const matchTableHtml = buildMatchTableHtmlForQuestion();
            const options = {
                A: document.getElementById('admOptA').value.trim(),
                B: document.getElementById('admOptB').value.trim(),
                C: document.getElementById('admOptC').value.trim(),
                D: document.getElementById('admOptD').value.trim()
            };
            const correctAnswers = Array.from(document.querySelectorAll('.admCorrectCb:checked')).map(cb => cb.value);
            let explanationTextRaw = document.getElementById('admExplanation').value.trim();
            let explanationTextFormatted = formatMultilineTextToHtml(explanationTextRaw);

            const qTextImgFile = adminImageSlots.QUESTION || document.getElementById('admQTextImageFile')?.files?.[0] || null;
            const diagram1File = adminImageSlots.DIAGRAM || document.getElementById('admQImage')?.files?.[0] || null;
            const expImgFile = adminImageSlots.EXPLANATION || document.getElementById('admExpImageFile')?.files?.[0] || null;

            const diagram1Caption = document.getElementById('admDiagramCaption')?.value.trim() || '';
            const diagram1BgMode = document.getElementById('admDiagramBgMode')?.value || 'light';

            const hasExtraDiag = (adminExtraSingleDiagrams || []).some(d => Boolean(d && d.blob));

            let level = document.getElementById('admDifficulty').value;
            const leaf = (adminSelectedPath[adminSelectedPath.length - 1] || '').replace(/^\d+\.\s*/, '').trim();
            if (['Easy', 'Medium', 'Hard', 'Mixed'].includes(leaf) && level === 'Mixed') level = leaf;

            const qFormat = document.getElementById('admQuestionFormat')?.value || 'mcq';
            const numAnsVal = document.getElementById('admNumericalAns')?.value.trim() || '';
            const numTolVal = Number(document.getElementById('admNumericalTol')?.value || 0);
            const hasStem = Boolean(questionTextFormatted || qTextImgFile || matchTableHtml || diagram1File || hasExtraDiag);
            if (qFormat === 'numerical') {
                if (!hasStem || numAnsVal === '' || isNaN(Number(numAnsVal))) {
                    throw new Error('Provide the Question stem and a valid Numerical/Integer Answer.');
                }
            } else if (!hasStem || !options.A || !options.B || !correctAnswers.length) {
                throw new Error('Provide Question Text, Question Screenshot, Diagram, or Match Table, plus Option A, Option B, and Correct Answer.');
            }

            let questionImageUrl = null;
            if (qTextImgFile) {
                btn.innerText = 'Uploading Question Image...';
                questionImageUrl = await uploadFileToCloudinary(qTextImgFile);
            }

            const uploadedDiagrams = [];
            if (diagram1File) {
                btn.innerText = 'Uploading Diagram #1...';
                const u1 = await uploadFileToCloudinary(diagram1File);
                uploadedDiagrams.push({ url: u1, caption: diagram1Caption, bgMode: diagram1BgMode });
            }

            for (let sIdx = 0; sIdx < (adminExtraSingleDiagrams || []).length; sIdx++) {
                const slot = adminExtraSingleDiagrams[sIdx];
                if (slot && slot.blob) {
                    btn.innerText = `Uploading Diagram #${sIdx + 2}...`;
                    const uExtra = await uploadFileToCloudinary(slot.blob);
                    uploadedDiagrams.push({
                        url: uExtra,
                        caption: (slot.caption || '').trim(),
                        bgMode: slot.bgMode || 'light'
                    });
                }
            }

            let explanationImageUrl = null;
            if (expImgFile) {
                btn.innerText = 'Uploading Explanation Image...';
                explanationImageUrl = await uploadFileToCloudinary(expImgFile);
            }

            let finalQuestionHtml = questionTextFormatted;
            if (questionImageUrl) {
                const safeQUrl = questionImageUrl.replace(/'/g, "\\'");
                const qImgBlock = `<div class="mcq-question-text-img-wrap"><img src="${questionImageUrl}" alt="Question" onclick="openStudentDiagramLightbox('${safeQUrl}', 'Question Image')" title="Tap to zoom"></div>`;
                finalQuestionHtml = finalQuestionHtml ? `${finalQuestionHtml}${qImgBlock}` : qImgBlock;
            }
            if (matchTableHtml) {
                finalQuestionHtml = `${finalQuestionHtml}${matchTableHtml}`;
            }

            const diagramsHtml = buildMultiDiagramsHtmlFromList(uploadedDiagrams, false);
            if (diagramsHtml) {
                finalQuestionHtml = `${finalQuestionHtml}${diagramsHtml}`;
            }

            let finalExplanationHtml = explanationTextFormatted;
            if (explanationImageUrl) {
                const safeEUrl = explanationImageUrl.replace(/'/g, "\\'");
                const expImgBlock = `<div class="mcq-explanation-img-wrap"><img src="${explanationImageUrl}" alt="Explanation Solution" onclick="openStudentDiagramLightbox('${safeEUrl}', 'Solution / Explanation')" title="Tap to zoom"></div>`;
                finalExplanationHtml = finalExplanationHtml ? `${finalExplanationHtml}${expImgBlock}` : expImgBlock;
            }

            const lcStatus = window.McqsAdminLifecycle ? window.McqsAdminLifecycle.getUploadStatus() : 'published';
            const lcAuthor = window.McqsAdminLifecycle ? window.McqsAdminLifecycle.getAuthorMeta() : { createdBy: auth.currentUser?.uid || 'admin', createdByName: auth.currentUser?.displayName || 'Admin' };
            const singleDocPayload = {
                type: 'mcq',
                lifecycleStatus: lcStatus,
                ...lcAuthor,
                path: targetPath,
                level,
                question: finalQuestionHtml,
                rawQuestionText: questionTextRaw,
                questionType: qFormat,
                numericalAnswer: qFormat === 'numerical' ? numAnsVal : null,
                numericalTolerance: qFormat === 'numerical' ? (Number.isFinite(numTolVal) ? numTolVal : 0) : 0,
                options: qFormat === 'numerical' ? {} : options,
                correctAnswers: qFormat === 'numerical' ? [] : correctAnswers,
                explanation: finalExplanationHtml,
                pyqTag: (document.getElementById('admPyqTag')?.value || '').trim(),
                ncertRef: (document.getElementById('admNcertRef')?.value || '').trim(),
                imageUrl: null,
                questionImageUrl,
                diagramUrl: uploadedDiagrams[0]?.url || null,
                diagramCaption: uploadedDiagrams[0]?.caption || '',
                diagrams: uploadedDiagrams,
                explanationImageUrl,
                randomKey: Math.random(),
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            };
            const beforeSingle = window.AdminHooks
                ? await window.AdminHooks.runAsync('beforeUpload', { mode: 'single', type: 'mcq', targetPath, docData: singleDocPayload })
                : { cancelled: false, payload: { docData: singleDocPayload } };
            if (beforeSingle.cancelled) {
                btn.innerText = '☁️ Upload & Save';
                btn.disabled = false;
                return;
            }
            const finalDocData = beforeSingle.payload?.docData || singleDocPayload;
            const addedRef = await db.collection('content').add(finalDocData);
            if (window.AdminHooks) {
                await window.AdminHooks.runAsync('afterUpload', { mode: 'single', type: 'mcq', targetPath, docId: addedRef.id, docData: finalDocData });
            }

            if (window.__mcqsAdminRole !== 'contributor') {
                await markTargetPathAsMcqTopic(targetPath);
                if (lcStatus === 'published' && typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
            }
            clearAdminUploadForm(true);
            showNotification(lcStatus === 'draft' ? '📝 Saved safely as Draft in Flash-Verify QC Queue!' : '✅ MCQ Published Live Successfully!');
            refreshAutoMixAvailableCounts();
        } else {
            const customTitle = document.getElementById('admPdfTitle').value.trim();
            const files = document.getElementById('admPdfFile').files;
            const directUrl = document.getElementById('admPdfDirectUrl')?.value.trim() || '';

            if ((!files || files.length === 0) && !directUrl) {
                throw new Error('Please select at least one PDF/Image file OR paste a direct link.');
            }

            if (files && files.length > 0) {
                for (let i = 0; i < files.length; i++) {
                    const f = files[i];
                    btn.innerText = `Uploading file ${i + 1} of ${files.length}...`;
                    const uploadedUrl = await uploadFileToCloudinary(f);
                    const docTitle = (files.length === 1 && customTitle) ? customTitle : f.name.replace(/\.[^/.]+$/, '');
                    await db.collection('content').add({
                        type: 'material',
                        path: targetPath,
                        title: docTitle,
                        fileUrl: uploadedUrl,
                        timestamp: firebase.firestore.FieldValue.serverTimestamp()
                    });
                }
            } else if (directUrl) {
                const docTitle = customTitle || 'Study Material PDF';
                await db.collection('content').add({
                    type: 'material',
                    path: targetPath,
                    title: docTitle,
                    fileUrl: directUrl,
                    timestamp: firebase.firestore.FieldValue.serverTimestamp()
                });
            }

            if (getMergedChildKeysAtPath(adminSelectedPath).length === 0) {
                topicOverrides.editedPaths = topicOverrides.editedPaths || {};
                topicOverrides.editedPaths[targetPath] = {
                    ...(topicOverrides.editedPaths[targetPath] || {}),
                    displayName: adminSelectedPath[adminSelectedPath.length - 1],
                    type: 'pdf'
                };
                customTopicTypes[targetPath] = { ...(customTopicTypes[targetPath] || {}), type: 'pdf' };
                await db.collection('settings').doc('topic_overrides').set(topicOverrides, { merge: true });
            }

            clearAdminUploadForm(true);
            showNotification('✅ PDF Material Uploaded & Live!');
        }
    } catch (err) {
        alert('⚠️ ERROR: ' + err.message);
    }
    btn.innerText = '☁️ Upload & Save';
    btn.disabled = false;
}

let loadedItemsCache = {};
async function loadContentForManagement(isNextPage = false) {
    if (isFetchingManageContent) return;
    const listEl = document.getElementById('manage-content-list');
    if (!listEl) return;

    if (!isNextPage) {
        listEl.innerHTML = `<p style="color:var(--primary-yellow); padding:20px; text-align:center;">Fetching items...</p>`;
        loadedItemsCache = {};
        lastManageDoc = null;
    }
    isFetchingManageContent = true;

    try {
        let q = db.collection('content');
        if (adminManageSelectedPath.length > 0) {
            const p = adminManageSelectedPath.join(' > ');
            q = q.where('path', '>=', p).where('path', '<=', p + '\uf8ff');
        } else {
            q = q.orderBy('timestamp', 'desc');
        }
        if (isNextPage && lastManageDoc) q = q.startAfter(lastManageDoc);
        const snap = await q.limit(30).get();

        if (snap.empty) {
            if (!isNextPage) listEl.innerHTML = `<p style="color:#888; text-align:center; padding:40px; border:1px dashed #333; border-radius:12px;">No items found in this folder.</p>`;
            isFetchingManageContent = false;
            return;
        }
        lastManageDoc = snap.docs[snap.docs.length - 1];

        let html = '';
        snap.forEach(doc => {
            const d = doc.data();
            loadedItemsCache[doc.id] = d;
            const isPdf = d.type === 'material' || d.type === 'pdf' || Boolean(d.fileUrl);
            if (adminManageContentTypeFilter === 'mcq' && isPdf) return;
            if (adminManageContentTypeFilter === 'material' && !isPdf) return;

            if (!isPdf) {
                const ans = (d.correctAnswers || []).join(', ');
                html += `<div class="content-item-card" id="item_${doc.id}" style="background:#1c1c24; border:1px solid #2b2b36; border-radius:12px; padding:20px; margin-bottom:15px;">
                    <div style="display:flex; justify-content:space-between; margin-bottom:12px; border-bottom:1px solid #333; padding-bottom:10px; flex-wrap:wrap; gap:8px;">
                        <span class="badge-path">${d.path || 'Uncategorized'}</span>
                        <div style="display:flex; gap:10px;">
                            <button class="btn-exam" onclick="openEditModal('${doc.id}')" style="padding:6px 12px; font-size:13px; background:rgba(33,150,243,0.15); color:#38bdf8; border:1px solid rgba(33,150,243,0.3);">✏️ Edit</button>
                            <button class="btn-exam" onclick="deleteContentItem('${doc.id}')" style="padding:6px 12px; font-size:13px; background:rgba(244,67,54,0.15); color:var(--wrong-red); border:1px solid rgba(244,67,54,0.3);">🗑️ Delete</button>
                        </div>
                    </div>
                    <div style="font-weight:bold; margin-bottom:10px;">${d.question}</div>
                    <div style="font-size:13px; color:var(--correct-green); font-weight:bold;">✅ Correct: ${ans}</div>
                </div>`;
            } else {
                html += `<div class="content-item-card" id="item_${doc.id}" style="background:#1c1c24; border:1px solid rgba(253,184,19,0.4); border-left:4px solid #fdb813; border-radius:12px; padding:20px; margin-bottom:15px;">
                    <div style="display:flex; justify-content:space-between; margin-bottom:12px; border-bottom:1px solid #333; padding-bottom:10px; flex-wrap:wrap; gap:8px;">
                        <span class="badge-path">${d.path || 'Uncategorized'}</span>
                        <div style="display:flex; gap:10px;">
                            <button class="btn-exam" onclick="promptEditPdfMaterial('${doc.id}')" style="padding:6px 12px; font-size:13px; background:rgba(33,150,243,0.15); color:#38bdf8; border:1px solid rgba(33,150,243,0.3);">✏️ Rename / Edit Link</button>
                            <button class="btn-exam" onclick="deleteContentItem('${doc.id}')" style="padding:6px 12px; font-size:13px; background:rgba(244,67,54,0.15); color:var(--wrong-red); border:1px solid rgba(244,67,54,0.3);">🗑️ Delete</button>
                        </div>
                    </div>
                    <div style="font-weight:bold; margin-bottom:10px; font-size:16px; color:#fff;">📄 ${d.title || 'Study Material'}</div>
                    <a href="${d.fileUrl}" target="_blank" style="color:var(--primary-yellow); font-size:13.5px; font-weight:bold; text-decoration:none;">📖 Open PDF / File &rarr;</a>
                </div>`;
            }
        });

        listEl.innerHTML = html || `<p style="color:#888; text-align:center; padding:30px;">No matching items in this view.</p>`;
    } catch (e) {
        listEl.innerHTML = `<p style="color:var(--wrong-red); padding:20px;">Error: ${e.message}</p>`;
    }
    isFetchingManageContent = false;
}

async function promptEditPdfMaterial(docId) {
    const d = loadedItemsCache[docId];
    if (!d) return;
    const newTitle = prompt('Edit Document Title:', d.title || '');
    if (newTitle === null) return;
    const newUrl = prompt('Edit Document URL:', d.fileUrl || '');
    if (newUrl === null) return;
    try {
        await db.collection('content').doc(docId).update({
            title: newTitle.trim() || d.title,
            fileUrl: newUrl.trim() || d.fileUrl
        });
        showNotification('✅ PDF Material updated!');
        loadContentForManagement(false);
    } catch (e) {
        showNotification('❌ Failed: ' + e.message);
    }
}

async function runRandomKeyMigration() {
    if (!confirm('Index MCQs with randomKey for fast selection?')) return;
    const btn = document.getElementById('btnMigrateKeys');
    if (btn) { btn.innerText = 'Indexing...'; btn.disabled = true; }
    try {
        const snap = await db.collection('content').limit(400).get();
        const batch = db.batch();
        let count = 0;
        snap.forEach(doc => {
            const d = doc.data();
            if ((!d.type || d.type === 'mcq') && d.randomKey === undefined) {
                batch.update(doc.ref, { randomKey: Math.random() });
                count++;
            }
        });
        if (count > 0) await batch.commit();
        showNotification(`✅ Indexed ${count} MCQs!`);
    } catch (e) {
        showNotification('❌ Error: ' + e.message);
    }
    if (btn) { btn.innerText = 'Run Index Migration'; btn.disabled = false; }
}

async function deleteContentItem(docId) {
    if (!confirm('Permanently delete this item?')) return;
    try {
        await db.collection('content').doc(docId).delete();
        if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
        document.getElementById('item_' + docId)?.remove();
        showNotification('🗑️ Deleted!');
    } catch (e) {
        showNotification('❌ Error: ' + e.message);
    }
}

function openEditModal(docId) {
    const d = loadedItemsCache[docId];
    if (!d) return;
    document.getElementById('editDocId').value = docId;
    document.getElementById('editQuestion').value = d.question || '';
    document.getElementById('editOptA').value = d.options?.A || '';
    document.getElementById('editOptB').value = d.options?.B || '';
    document.getElementById('editOptC').value = d.options?.C || '';
    document.getElementById('editOptD').value = d.options?.D || '';
    document.getElementById('editExplanation').value = d.explanation || '';
    document.getElementById('editDifficulty').value = d.level || 'Mixed';
    if (document.getElementById('editPyqTag')) document.getElementById('editPyqTag').value = d.pyqTag || '';
    if (document.getElementById('editNcertRef')) document.getElementById('editNcertRef').value = d.ncertRef || '';
    const corr = d.correctAnswers || [];
    document.querySelectorAll('.editCorrectCb').forEach(cb => { cb.checked = corr.includes(cb.value); });
    document.getElementById('editModal').style.display = 'flex';
}

function closeEditModal() {
    document.getElementById('editModal').style.display = 'none';
}

async function saveEditedMCQ() {
    const docId = document.getElementById('editDocId').value;
    const question = document.getElementById('editQuestion').value.trim();
    const options = {
        A: document.getElementById('editOptA').value.trim(),
        B: document.getElementById('editOptB').value.trim(),
        C: document.getElementById('editOptC').value.trim(),
        D: document.getElementById('editOptD').value.trim()
    };
    const correctAnswers = Array.from(document.querySelectorAll('.editCorrectCb:checked')).map(cb => cb.value);
    const explanation = document.getElementById('editExplanation').value.trim();
    const level = document.getElementById('editDifficulty').value;
    if (!question || !options.A || !options.B || !correctAnswers.length) return alert('Fill required fields.');

   const pyqTag = (document.getElementById('editPyqTag')?.value || '').trim();
    const ncertRef = (document.getElementById('editNcertRef')?.value || '').trim();
    const prevDoc = (typeof loadedItemsCache === 'object' && loadedItemsCache[docId]) ? { ...loadedItemsCache[docId] } : null;
    const editPatch = { question, options, correctAnswers, explanation, level, pyqTag, ncertRef };
    await db.collection('content').doc(docId).update(editPatch);
    if (window.AdminHooks) {
        await window.AdminHooks.runAsync('afterEdit', { docId, patch: editPatch, prevDoc });
    }
    if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
    closeEditModal();
    showNotification('✅ Saved!');
    if (adminCurrentTab === 'manage') loadContentForManagement(false);
}

async function changeAdminPassword() {
    const p1 = document.getElementById('newAdminPass').value;
    const p2 = document.getElementById('confirmAdminPass').value;
    if (p1.length < 6 || p1 !== p2) return showNotification('⚠️ Check password requirements.');
    await db.collection('settings').doc('admin_auth').set({ password: p1 });
    showNotification('✅ Password updated!');
}

async function loadAdminReports() {
    const box = document.getElementById('reports-list-container');
    if (!box) return;
    box.innerHTML = `<p style="color:var(--primary-yellow); padding:20px;">Loading reports...</p>`;
    try {
        const snap = await db.collection('reported_mistakes').orderBy('timestamp', 'desc').limit(50).get();
        if (snap.empty) { box.innerHTML = `<div class="admin-panel-card"><p style="color:var(--correct-green); text-align:center;">✅ No mistakes reported!</p></div>`; return; }
        let html = '';
        snap.forEach(doc => {
            const d = doc.data();
            html += `<div class="admin-panel-card" style="border-left:4px solid var(--wrong-red); padding:20px;">
                <span class="badge-path">${window.escapeHtml(d.path || 'Unknown')}</span>
                <p style="color:var(--wrong-red); font-weight:bold;">Issue: ${window.escapeHtml(d.reason || 'Reported')}</p>
                <p style="color:#ccc; font-size:13.5px;">${window.escapeHtml(d.description || '')}</p>
                <div style="background:#131318; padding:12px; border-radius:8px; margin:10px 0;">${window.sanitizeHtml(d.questionText || '')}</div>
                <div style="display:flex; gap:10px;">
                    <button class="btn-exam" onclick="openEditModalFromReport('${d.questionId}')" style="background:rgba(33,150,243,0.15); color:#38bdf8; padding:8px 14px;">✏️ Edit MCQ</button>
                    <button class="btn-exam" onclick="resolveReport('${doc.id}')" style="background:rgba(76,175,80,0.15); color:var(--correct-green); padding:8px 14px;" ${d.status === 'resolved' ? 'disabled' : ''}>✅ Resolve</button>
                </div>
            </div>`;
        });
        box.innerHTML = html;
    } catch (e) { box.innerHTML = `<p style="color:red;">${e.message}</p>`; }
}

async function resolveReport(id) {
    await db.collection('reported_mistakes').doc(id).update({ status: 'resolved', seenByStudent: false });
    loadAdminReports();
    if (window.McqsAdminOS && typeof window.McqsAdminOS.renderMissionControl === 'function') window.McqsAdminOS.onAdminPanelRendered(adminCurrentTab);
    showNotification('✅ Resolved!');
}

async function openEditModalFromReport(qId) {
    const doc = await db.collection('content').doc(qId).get();
    if (doc.exists) { loadedItemsCache[qId] = doc.data(); openEditModal(qId); }
    else showNotification('❌ Question not found.');
}

let adminAnalyticsState = {
    range: '30',
    customDate: '',
    searchQuery: '',
    overall: {},
    dailyMap: {},
    dailyList: [],
    usersList: [],
    totalQuizzes: 0,
    todayQuizzes: 0,
    analyticsPermError: ''
};

function setAdminAnalyticsRange(rangeVal) {
    adminAnalyticsState.range = rangeVal;
    adminAnalyticsState.customDate = '';
    const dateInp = document.getElementById('adminAnalyticsDatePicker');
    if (dateInp) dateInp.value = '';
    renderAdminUsersAndTrafficDashboard();
}

function setAdminAnalyticsCustomDate(dateStr) {
    adminAnalyticsState.customDate = dateStr || '';
    if (dateStr) adminAnalyticsState.range = 'CUSTOM';
    renderAdminUsersAndTrafficDashboard();
}

function filterAdminUsersTableLive(q) {
    adminAnalyticsState.searchQuery = (q || '').trim().toLowerCase();
    renderAdminRegisteredStudentsTableOnly();
}

function buildCalendarDateSequence(daysCount) {
    const list = [];
    for (let i = 0; i < daysCount; i++) {
        const d = new Date();
        d.setHours(12, 0, 0, 0);
        d.setDate(d.getDate() - i);
        const ymd = typeof getLocalYMDForAnalytics === 'function'
            ? getLocalYMDForAnalytics(d)
            : d.toISOString().slice(0, 10);
        list.push(ymd);
    }
    return list;
}

function renderAdminRegisteredStudentsTableOnly() {
    const mount = document.getElementById('adminRegisteredStudentsTableMount');
    if (!mount) return;
    const q = adminAnalyticsState.searchQuery;
    const filtered = adminAnalyticsState.usersList.filter(u => {
        if (!q) return true;
        return (u.displayName || '').toLowerCase().includes(q) ||
               (u.email || '').toLowerCase().includes(q) ||
               (u.lastDevice || '').toLowerCase().includes(q) ||
               (u.installedPwa || '').toLowerCase().includes(q);
    });

    if (!filtered.length) {
        mount.innerHTML = `<div style="padding:28px; text-align:center; color:#888; font-size:13px;">No matching signed-in users found.</div>`;
        return;
    }

    const rowsHtml = filtered.map((u, idx) => {
        const devLabel = u.lastDevice || '—';
        const isMob = /mobile/i.test(devLabel);
        const devColor = devLabel === '—' ? '#64748b' : (isMob ? '#38bdf8' : '#c084fc');
        const devIcon = devLabel === '—' ? '' : (isMob ? '📱 ' : '💻 ');
        const pwaBadge = u.installedPwa
            ? `<span style="background:rgba(253,184,19,0.16); border:1px solid rgba(253,184,19,0.45); color:#fdb813; padding:2px 8px; border-radius:999px; font-size:10.5px; font-weight:800; margin-left:6px; white-space:nowrap;">📲 ${u.installedPwa}</span>`
            : '';
        const streakNum = Number(u.currentStreak) || 0;
        const lastLoginStr = u.lastLoginMs ? new Date(u.lastLoginMs).toLocaleString() : '—';
        return `
            <tr style="border-bottom:1px solid #232738;">
                <td style="padding:12px 14px; color:#64748b; font-weight:700; font-size:12px;">#${idx + 1}</td>
                <td style="padding:12px 14px; font-weight:700; color:#fff;">${window.escapeHtml(u.displayName || 'User')}</td>
                <td style="padding:12px 14px; color:#94a3b8; font-size:13px;">${window.escapeHtml(u.email || '-')}</td>
                <td style="padding:12px 14px; white-space:nowrap;">
                    <span style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.1); color:${devColor}; padding:3px 9px; border-radius:999px; font-size:11.5px; font-weight:700;">${devIcon}${devLabel}</span>${pwaBadge}
                </td>
                <td style="padding:12px 14px; color:${streakNum > 0 ? '#FF5722' : '#64748b'}; font-weight:800; font-size:13px;">🔥 ${streakNum}</td>
                <td style="padding:12px 14px; color:#cbd5e1; font-size:12.5px; white-space:nowrap;">${lastLoginStr}</td>
            </tr>
        `;
    }).join('');

    mount.innerHTML = `
        <table style="width:100%; text-align:left; border-collapse:collapse; min-width:700px;">
            <thead>
                <tr style="background:#111522; border-bottom:1px solid #2b354f; color:#94a3b8; font-size:11.5px; text-transform:uppercase;">
                    <th style="padding:12px 14px;">#</th>
                    <th style="padding:12px 14px;">Name</th>
                    <th style="padding:12px 14px;">Email</th>
                    <th style="padding:12px 14px;">Last Device / App</th>
                    <th style="padding:12px 14px;">Streak</th>
                    <th style="padding:12px 14px;">Last Login</th>
                </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
        </table>
    `;
}

function renderAdminUsersAndTrafficDashboard() {
    const box = document.getElementById('users-table-container');
    if (!box) return;

    const ov = adminAnalyticsState.overall || {};
    const dailyMap = adminAnalyticsState.dailyMap || {};
    const dailyAll = adminAnalyticsState.dailyList || [];
    const users = adminAnalyticsState.usersList || [];

    const todayYMD = typeof getLocalYMDForAnalytics === 'function'
        ? getLocalYMDForAnalytics()
        : new Date().toISOString().slice(0, 10);

    const todayRec = dailyMap[todayYMD] || {};

    // Build exact date list for selected range (7 Days = all 7 dates, 30 Days = all 30 dates — 100% real 0s on quiet days)
    let displayDates = [];
    if (adminAnalyticsState.range === 'CUSTOM' && adminAnalyticsState.customDate) {
        displayDates = [adminAnalyticsState.customDate];
    } else if (adminAnalyticsState.range === '1') {
        displayDates = [todayYMD];
    } else if (adminAnalyticsState.range === '7') {
        displayDates = buildCalendarDateSequence(7);
    } else if (adminAnalyticsState.range === '30') {
        displayDates = buildCalendarDateSequence(30);
    } else {
        displayDates = dailyAll.map(d => d.date);
        if (!displayDates.includes(todayYMD)) displayDates.unshift(todayYMD);
    }

    const filteredDaily = displayDates.map(ymd => dailyMap[ymd] || { date: ymd });

    // Overall Totals (strictly real Firestore counters)
    const sumDailyVisits = dailyAll.reduce((a, d) => a + (Number(d.totalVisits) || 0), 0);
    const sumDailyMob = dailyAll.reduce((a, d) => a + (Number(d.mobileVisitors) || 0), 0);
    const sumDailyPc = dailyAll.reduce((a, d) => a + (Number(d.pcVisitors) || 0), 0);
    const sumDailyMobPwa = dailyAll.reduce((a, d) => a + (Number(d.mobilePwaVisitors) || 0), 0);
    const sumDailyPcPwa = dailyAll.reduce((a, d) => a + (Number(d.pcPwaVisitors) || 0), 0);
    const sumDailyWeb = dailyAll.reduce((a, d) => a + (Number(d.webVisitors) || 0), 0);

    const overallTotalVisits = Math.max(Number(ov.totalVisits) || 0, sumDailyVisits);
    const overallUnique = Number(ov.uniqueVisitors) || 0;
    const overallMobUnique = Number(ov.mobileUnique) || sumDailyMob;
    const overallPcUnique = Number(ov.pcUnique) || sumDailyPc;
    const overallMobVisits = Number(ov.mobileVisits) || sumDailyMob;
    const overallPcVisits = Number(ov.pcVisits) || sumDailyPc;

    // 100% Real Installed PWA Counts (Mobile App vs PC App — deduplicated per device)
    const installedMobileCount = Math.max(
        Number(ov.installedMobile) || 0,
        Number(ov.mobilePwaUnique) || 0,
        sumDailyMobPwa > 0 ? 1 : 0
    );
    const installedPcCount = Math.max(
        Number(ov.installedPc) || 0,
        Number(ov.pcPwaUnique) || 0,
        sumDailyPcPwa > 0 ? 1 : 0
    );
    const installedTotalCount = installedMobileCount + installedPcCount;
    const installedBase = Math.max(1, installedTotalCount);
    const instMobPct = installedTotalCount > 0 ? Math.round((installedMobileCount / installedBase) * 100) : 0;
    const instPcPct = installedTotalCount > 0 ? (100 - instMobPct) : 0;

    const todayMobPwa = Number(todayRec.mobilePwaVisitors) || 0;
    const todayPcPwa = Number(todayRec.pcPwaVisitors) || 0;
    const todayNewMobInst = Number(todayRec.newMobileInstalls) || 0;
    const todayNewPcInst = Number(todayRec.newPcInstalls) || 0;

    const overallPwaUnique = Math.max(Number(ov.pwaUnique) || 0, installedTotalCount);
    const overallWebUnique = Number(ov.webUnique) || sumDailyWeb;

    const totalSignedInUsers = users.length;
    const signedInMobPwaUsers = users.filter(u => u.installedPwa === 'Mobile App' || u.lastDevice === 'Mobile PWA').length;
    const signedInPcPwaUsers = users.filter(u => u.installedPwa === 'PC App' || u.lastDevice === 'PC PWA').length;

    const signedInTodayFromUsers = users.filter(u => u.lastLoginDate === todayYMD).length;
    const todayUnique = Math.max(Number(todayRec.uniqueVisitors) || 0, signedInTodayFromUsers);
    const todayVisits = Math.max(Number(todayRec.totalVisits) || 0, todayUnique);
    const todaySignedIn = Math.max(Number(todayRec.signedInVisitors) || 0, signedInTodayFromUsers);
    const todayGuests = Math.max(0, todayUnique - todaySignedIn);
    const todayMob = Number(todayRec.mobileVisitors) || 0;
    const todayPc = Number(todayRec.pcVisitors) || 0;

    const overallGuestApprox = Math.max(0, overallUnique - totalSignedInUsers);
    const devTotal = Math.max(1, overallMobUnique + overallPcUnique);
    const mobPct = (overallMobUnique + overallPcUnique) > 0 ? Math.round((overallMobUnique / devTotal) * 100) : 0;
    const pcPct = (overallMobUnique + overallPcUnique) > 0 ? (100 - mobPct) : 0;

    const modeTotal = Math.max(1, overallPwaUnique + overallWebUnique);
    const pwaPct = (overallPwaUnique + overallWebUnique) > 0 ? Math.round((overallPwaUnique / modeTotal) * 100) : 0;
    const webPct = (overallPwaUnique + overallWebUnique) > 0 ? (100 - pwaPct) : 0;

    const signBase = Math.max(1, overallUnique || totalSignedInUsers);
    const signPct = Math.min(100, Math.round((totalSignedInUsers / signBase) * 100));

    // Range Totals & Rows for Date-Wise Table
    let activeDaysCount = 0;
    let rangeUnique = 0, rangeVisits = 0, rangeMob = 0, rangeMobPwa = 0, rangeMobWeb = 0;
    let rangePc = 0, rangePcPwa = 0, rangePcWeb = 0, rangeSignedIn = 0, rangeGuests = 0;
    let rangeInstMob = 0, rangeInstPc = 0;

    const dateRowsHtml = filteredDaily.map(d => {
        const u = Math.max(Number(d.uniqueVisitors) || 0, Number(d.signedInVisitors) || 0);
        const v = Math.max(Number(d.totalVisits) || 0, u);
        const m = Number(d.mobileVisitors) || 0;
        const mPwa = Number(d.mobilePwaVisitors) || 0;
        const mWeb = Number(d.mobileWebVisitors) || Math.max(0, m - mPwa);
        const pc = Number(d.pcVisitors) || 0;
        const pcPwa = Number(d.pcPwaVisitors) || 0;
        const pcWeb = Number(d.pcWebVisitors) || Math.max(0, pc - pcPwa);
        const si = Number(d.signedInVisitors) || 0;
        const g = Math.max(0, u - si);
        const nMobInst = Number(d.newMobileInstalls) || 0;
        const nPcInst = Number(d.newPcInstalls) || 0;

        const hasActivity = u > 0 || v > 0 || nMobInst > 0 || nPcInst > 0;
        if (hasActivity) activeDaysCount++;

        rangeUnique += u; rangeVisits += v; rangeMob += m; rangeMobPwa += mPwa; rangeMobWeb += mWeb;
        rangePc += pc; rangePcPwa += pcPwa; rangePcWeb += pcWeb; rangeSignedIn += si; rangeGuests += g;
        rangeInstMob += nMobInst; rangeInstPc += nPcInst;

        const isTodayRow = d.date === todayYMD;
        const rowOpacity = hasActivity || isTodayRow ? '1' : '0.45';

        return `
            <tr style="border-bottom:1px solid #232738; background:${isTodayRow ? 'rgba(253,184,19,0.07)' : 'transparent'}; opacity:${rowOpacity};">
                <td style="padding:10px 12px; font-weight:800; color:${isTodayRow ? '#fdb813' : (hasActivity ? '#fff' : '#64748b')}; white-space:nowrap;">
                    ${d.date}${isTodayRow ? ' <span style="font-size:10px; background:rgba(253,184,19,0.18); color:#fdb813; padding:2px 6px; border-radius:4px; margin-left:4px;">TODAY</span>' : ''}
                </td>
                <td style="padding:10px 12px; font-weight:900; color:${u > 0 ? '#fff' : '#64748b'};">${u}</td>
                <td style="padding:10px 12px; color:${v > 0 ? '#cbd5e1' : '#64748b'};">${v}</td>
                <td style="padding:10px 12px; color:${m > 0 ? '#38bdf8' : '#64748b'}; font-weight:700; white-space:nowrap;">${m} <span style="font-size:10.5px; color:#94a3b8; font-weight:500;">(App: ${mPwa} • Web: ${mWeb})</span></td>
                <td style="padding:10px 12px; color:${pc > 0 ? '#c084fc' : '#64748b'}; font-weight:700; white-space:nowrap;">${pc} <span style="font-size:10.5px; color:#94a3b8; font-weight:500;">(App: ${pcPwa} • Web: ${pcWeb})</span></td>
                <td style="padding:10px 12px; color:${(nMobInst + nPcInst) > 0 ? '#fdb813' : '#64748b'}; font-weight:700; white-space:nowrap;">${nMobInst + nPcInst} <span style="font-size:10.5px; color:#94a3b8; font-weight:500;">(📱${nMobInst} • 💻${nPcInst})</span></td>
                <td style="padding:10px 12px; color:${si > 0 ? '#10b981' : '#64748b'}; font-weight:800;">${si}</td>
                <td style="padding:10px 12px; color:${g > 0 ? '#f59e0b' : '#64748b'}; font-weight:700;">${g}</td>
            </tr>
        `;
    }).join('');

    const permBanner = adminAnalyticsState.analyticsPermError ? `
        <div style="background:rgba(239,68,68,0.12); border:1px solid rgba(239,68,68,0.45); border-left:4px solid #ef4444; border-radius:12px; padding:12px 16px; margin-bottom:18px; font-size:12.5px; color:#fecaca;">
            ⚠️ <b>Firestore Rule Notice:</b> Could not read <code>site_analytics</code> (${adminAnalyticsState.analyticsPermError}). Ensure Firestore Rules allow read/write on <code>site_analytics</code>.
        </div>
    ` : '';

    box.style.background = 'transparent';
    box.style.border = 'none';
    box.style.boxShadow = 'none';
    box.style.padding = '0';

    box.innerHTML = `
        ${permBanner}

        <!-- 1. OVERALL & TODAY TRAFFIC KPI CARDS -->
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(185px, 1fr)); gap:14px; margin-bottom:20px;">
            <div class="admin-panel-card" style="margin:0; padding:16px 18px; border-left:4px solid #fdb813;">
                <div style="font-size:11px; font-weight:800; color:#94a3b8; text-transform:uppercase;">🌐 Overall Traffic</div>
                <div style="font-size:28px; font-weight:900; color:#fdb813; margin-top:4px;">${overallTotalVisits} <span style="font-size:12px; color:#94a3b8; font-weight:700;">Visits</span></div>
                <div style="font-size:12px; color:#cbd5e1; margin-top:4px;">Unique Devices: <b style="color:#fff;">${overallUnique}</b></div>
            </div>

            <div class="admin-panel-card" style="margin:0; padding:16px 18px; border-left:4px solid #10b981;">
                <div style="font-size:11px; font-weight:800; color:#94a3b8; text-transform:uppercase;">📅 Today (${todayYMD})</div>
                <div style="font-size:28px; font-weight:900; color:#10b981; margin-top:4px;">${todayUnique} <span style="font-size:12px; color:#94a3b8; font-weight:700;">People</span></div>
                <div style="font-size:12px; color:#cbd5e1; margin-top:4px;">Sessions: <b style="color:#fff;">${todayVisits}</b> • Signed-In: <b style="color:#10b981;">${todaySignedIn}</b></div>
            </div>

            <div class="admin-panel-card" style="margin:0; padding:16px 18px; border-left:4px solid #38bdf8;">
                <div style="font-size:11px; font-weight:800; color:#94a3b8; text-transform:uppercase;">📱 Mobile Visitors</div>
                <div style="font-size:28px; font-weight:900; color:#38bdf8; margin-top:4px;">${overallMobUnique} <span style="font-size:12px; color:#94a3b8; font-weight:700;">(${mobPct}%)</span></div>
                <div style="font-size:12px; color:#cbd5e1; margin-top:4px;">Today: <b style="color:#38bdf8;">${todayMob}</b> • Total Visits: <b style="color:#fff;">${overallMobVisits}</b></div>
            </div>

            <div class="admin-panel-card" style="margin:0; padding:16px 18px; border-left:4px solid #c084fc;">
                <div style="font-size:11px; font-weight:800; color:#94a3b8; text-transform:uppercase;">💻 PC / Desktop Visitors</div>
                <div style="font-size:28px; font-weight:900; color:#c084fc; margin-top:4px;">${overallPcUnique} <span style="font-size:12px; color:#94a3b8; font-weight:700;">(${pcPct}%)</span></div>
                <div style="font-size:12px; color:#cbd5e1; margin-top:4px;">Today: <b style="color:#c084fc;">${todayPc}</b> • Total Visits: <b style="color:#fff;">${overallPcVisits}</b></div>
            </div>

            <div class="admin-panel-card" style="margin:0; padding:16px 18px; border-left:4px solid #22c55e;">
                <div style="font-size:11px; font-weight:800; color:#94a3b8; text-transform:uppercase;">🔐 Signed-In Students</div>
                <div style="font-size:28px; font-weight:900; color:#22c55e; margin-top:4px;">${totalSignedInUsers}</div>
                <div style="font-size:12px; color:#cbd5e1; margin-top:4px;">Guests Today: <b style="color:#f59e0b;">${todayGuests}</b> • All-Time Guests: <b style="color:#f59e0b;">${overallGuestApprox}</b></div>
            </div>

            <div class="admin-panel-card" style="margin:0; padding:16px 18px; border-left:4px solid #f43f5e;">
                <div style="font-size:11px; font-weight:800; color:#94a3b8; text-transform:uppercase;">📝 Quizzes Submitted</div>
                <div style="font-size:28px; font-weight:900; color:#f43f5e; margin-top:4px;">${adminAnalyticsState.totalQuizzes}</div>
                <div style="font-size:12px; color:#cbd5e1; margin-top:4px;">Submitted Today: <b style="color:#fff;">${adminAnalyticsState.todayQuizzes}</b></div>
            </div>
        </div>

        <!-- 2. DEDICATED PWA APP INSTALLATIONS SECTION (MOBILE APP vs PC APP — 100% REAL) -->
        <div class="admin-panel-card" style="padding:20px; margin-bottom:20px; border:1px solid rgba(253,184,19,0.35);">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px; border-bottom:1px solid #2b2b36; padding-bottom:12px;">
                <div>
                    <h3 style="margin:0; font-size:17px; color:#fff;">📲 Installed App Tracker (Mobile PWA vs PC PWA)</h3>
                    <span style="font-size:12px; color:#94a3b8;">Counts real unique devices that installed or launched the standalone Mobile/PC app (deduplicated per device).</span>
                </div>
                <span style="background:rgba(253,184,19,0.16); color:#fdb813; border:1px solid rgba(253,184,19,0.45); padding:4px 12px; border-radius:999px; font-size:12px; font-weight:900;">
                    Total Installed: ${installedTotalCount} Device${installedTotalCount === 1 ? '' : 's'}
                </span>
            </div>

            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:14px; margin-bottom:16px;">
                <div style="background:#0b101d; border:1px solid rgba(56,189,248,0.35); border-radius:12px; padding:14px 16px;">
                    <div style="font-size:11px; font-weight:800; color:#38bdf8; text-transform:uppercase;">📱 Mobile App Installed</div>
                    <div style="font-size:26px; font-weight:900; color:#fff; margin-top:4px;">${installedMobileCount} <span style="font-size:12px; color:#38bdf8; font-weight:800;">(${instMobPct}%)</span></div>
                    <div style="font-size:11.5px; color:#94a3b8; margin-top:4px;">Active Today: <b style="color:#fff;">${todayMobPwa}</b> • New Today: <b style="color:#10b981;">+${todayNewMobInst}</b></div>
                    <div style="font-size:11px; color:#64748b; margin-top:2px;">Signed-In on Mobile App: <b style="color:#cbd5e1;">${signedInMobPwaUsers}</b></div>
                </div>

                <div style="background:#0b101d; border:1px solid rgba(192,132,252,0.35); border-radius:12px; padding:14px 16px;">
                    <div style="font-size:11px; font-weight:800; color:#c084fc; text-transform:uppercase;">💻 PC App Installed</div>
                    <div style="font-size:26px; font-weight:900; color:#fff; margin-top:4px;">${installedPcCount} <span style="font-size:12px; color:#c084fc; font-weight:800;">(${instPcPct}%)</span></div>
                    <div style="font-size:11.5px; color:#94a3b8; margin-top:4px;">Active Today: <b style="color:#fff;">${todayPcPwa}</b> • New Today: <b style="color:#10b981;">+${todayNewPcInst}</b></div>
                    <div style="font-size:11px; color:#64748b; margin-top:2px;">Signed-In on PC App: <b style="color:#cbd5e1;">${signedInPcPwaUsers}</b></div>
                </div>

                <div style="background:#0b101d; border:1px solid rgba(255,255,255,0.1); border-radius:12px; padding:14px 16px;">
                    <div style="font-size:11px; font-weight:800; color:#94a3b8; text-transform:uppercase;">🌐 Web Browser Only</div>
                    <div style="font-size:26px; font-weight:900; color:#fff; margin-top:4px;">${overallWebUnique} <span style="font-size:12px; color:#94a3b8; font-weight:800;">(${webPct}%)</span></div>
                    <div style="font-size:11.5px; color:#94a3b8; margin-top:4px;">App Share of Traffic: <b style="color:#fdb813;">${pwaPct}%</b></div>
                    <div style="font-size:11px; color:#64748b; margin-top:2px;">Mobile + PC PWA Devices: <b style="color:#cbd5e1;">${installedTotalCount}</b></div>
                </div>
            </div>

            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:16px;">
                <div>
                    <div style="display:flex; justify-content:space-between; font-size:11.5px; font-weight:800; margin-bottom:5px;">
                        <span style="color:#38bdf8;">📱 Mobile Installs: ${instMobPct}% (${installedMobileCount})</span>
                        <span style="color:#c084fc;">💻 PC Installs: ${instPcPct}% (${installedPcCount})</span>
                    </div>
                    <div style="width:100%; height:8px; background:${installedTotalCount > 0 ? '#c084fc' : '#1e293b'}; border-radius:999px; overflow:hidden;">
                        <div style="width:${instMobPct}%; height:100%; background:#38bdf8;"></div>
                    </div>
                </div>
                <div>
                    <div style="display:flex; justify-content:space-between; font-size:11.5px; font-weight:800; margin-bottom:5px;">
                        <span style="color:#38bdf8;">📱 All Mobile: ${mobPct}% (${overallMobUnique})</span>
                        <span style="color:#c084fc;">💻 All PC: ${pcPct}% (${overallPcUnique})</span>
                    </div>
                    <div style="width:100%; height:8px; background:${(overallMobUnique + overallPcUnique) > 0 ? '#c084fc' : '#1e293b'}; border-radius:999px; overflow:hidden;">
                        <div style="width:${mobPct}%; height:100%; background:#38bdf8;"></div>
                    </div>
                </div>
                <div>
                    <div style="display:flex; justify-content:space-between; font-size:11.5px; font-weight:800; margin-bottom:5px;">
                        <span style="color:#10b981;">🔐 Signed-In Ratio: ${signPct}%</span>
                        <span style="color:#cbd5e1;">${totalSignedInUsers} Registered</span>
                    </div>
                    <div style="width:100%; height:8px; background:#1e293b; border-radius:999px; overflow:hidden;">
                        <div style="width:${signPct}%; height:100%; background:#10b981;"></div>
                    </div>
                </div>
            </div>
        </div>

        <!-- 3. DATE-WISE VISITOR LOG TABLE (FULL 7 / 30 DAY CALENDAR) -->
        <div class="admin-panel-card" style="padding:20px; margin-bottom:20px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:14px; border-bottom:1px solid #2b2b36; padding-bottom:14px;">
                <div>
                    <h3 style="margin:0; font-size:17px; color:#fff; display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <span>📊 Date-Wise Visitor Breakdown (Guest + Signed-In)</span>
                        <span style="font-size:11px; background:rgba(56,189,248,0.14); color:#38bdf8; border:1px solid rgba(56,189,248,0.35); padding:2px 9px; border-radius:999px; font-weight:800;">${filteredDaily.length} Day${filteredDaily.length === 1 ? '' : 's'} Shown • ${activeDaysCount} Active</span>
                    </h3>
                    <span style="font-size:11.5px; color:#94a3b8;">100% real data — live guest, device &amp; install tracking logs automatically from enable date; earlier dates reflect real historical Firebase login &amp; quiz records only.</span>
                </div>
                <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                    <button type="button" onclick="setAdminAnalyticsRange('1')" style="background:${adminAnalyticsState.range === '1' ? '#fdb813' : '#1c1c24'}; color:${adminAnalyticsState.range === '1' ? '#000' : '#cbd5e1'}; border:1px solid ${adminAnalyticsState.range === '1' ? '#fdb813' : '#334155'}; border-radius:8px; padding:6px 11px; font-size:12px; font-weight:800; cursor:pointer;">Today</button>
                    <button type="button" onclick="setAdminAnalyticsRange('7')" style="background:${adminAnalyticsState.range === '7' ? '#fdb813' : '#1c1c24'}; color:${adminAnalyticsState.range === '7' ? '#000' : '#cbd5e1'}; border:1px solid ${adminAnalyticsState.range === '7' ? '#fdb813' : '#334155'}; border-radius:8px; padding:6px 11px; font-size:12px; font-weight:800; cursor:pointer;">7 Days</button>
                    <button type="button" onclick="setAdminAnalyticsRange('30')" style="background:${adminAnalyticsState.range === '30' ? '#fdb813' : '#1c1c24'}; color:${adminAnalyticsState.range === '30' ? '#000' : '#cbd5e1'}; border:1px solid ${adminAnalyticsState.range === '30' ? '#fdb813' : '#334155'}; border-radius:8px; padding:6px 11px; font-size:12px; font-weight:800; cursor:pointer;">30 Days</button>
                    <button type="button" onclick="setAdminAnalyticsRange('ALL')" style="background:${adminAnalyticsState.range === 'ALL' ? '#fdb813' : '#1c1c24'}; color:${adminAnalyticsState.range === 'ALL' ? '#000' : '#cbd5e1'}; border:1px solid ${adminAnalyticsState.range === 'ALL' ? '#fdb813' : '#334155'}; border-radius:8px; padding:6px 11px; font-size:12px; font-weight:800; cursor:pointer;">All Active</button>
                    <input type="date" id="adminAnalyticsDatePicker" value="${adminAnalyticsState.customDate}" onchange="setAdminAnalyticsCustomDate(this.value)" style="background:#0d1322; color:#fff; border:1px solid #334155; border-radius:8px; padding:5px 10px; font-size:12px; margin:0; width:auto;">
                </div>
            </div>

            <div style="overflow:auto; max-height:460px; border:1px solid #1e273d; border-radius:10px;">
                <table style="width:100%; text-align:left; border-collapse:collapse; min-width:860px;">
                    <thead style="position:sticky; top:0; z-index:3;">
                        <tr style="background:#111522; border-bottom:1px solid #2b354f; color:#94a3b8; font-size:11px; text-transform:uppercase;">
                            <th style="padding:11px 12px;">Date</th>
                            <th style="padding:11px 12px;">Unique</th>
                            <th style="padding:11px 12px;">Visits</th>
                            <th style="padding:11px 12px;">📱 Mobile (App / Web)</th>
                            <th style="padding:11px 12px;">💻 PC (App / Web)</th>
                            <th style="padding:11px 12px;">📲 New Installs</th>
                            <th style="padding:11px 12px;">🔐 Signed-In</th>
                            <th style="padding:11px 12px;">👤 Guests</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${dateRowsHtml}
                    </tbody>
                    <tfoot style="position:sticky; bottom:0; z-index:3;">
                        <tr style="background:#111829; border-top:2px solid rgba(253,184,19,0.45); font-weight:900;">
                            <td style="padding:12px; color:#fdb813; white-space:nowrap;">Range Total (${filteredDaily.length}d)</td>
                            <td style="padding:12px; color:#fff;">${rangeUnique}</td>
                            <td style="padding:12px; color:#cbd5e1;">${rangeVisits}</td>
                            <td style="padding:12px; color:#38bdf8; white-space:nowrap;">${rangeMob} <span style="font-size:10.5px; color:#94a3b8; font-weight:600;">(App: ${rangeMobPwa} • Web: ${rangeMobWeb})</span></td>
                            <td style="padding:12px; color:#c084fc; white-space:nowrap;">${rangePc} <span style="font-size:10.5px; color:#94a3b8; font-weight:600;">(App: ${rangePcPwa} • Web: ${rangePcWeb})</span></td>
                            <td style="padding:12px; color:#fdb813; white-space:nowrap;">${rangeInstMob + rangeInstPc} <span style="font-size:10.5px; color:#94a3b8; font-weight:600;">(📱${rangeInstMob} • 💻${rangeInstPc})</span></td>
                            <td style="padding:12px; color:#10b981;">${rangeSignedIn}</td>
                            <td style="padding:12px; color:#f59e0b;">${rangeGuests}</td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        </div>

        <!-- 4. REGISTERED SIGNED-IN STUDENTS DIRECTORY -->
        <div class="admin-panel-card" style="padding:20px; margin-bottom:0;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:14px;">
                <h3 style="margin:0; font-size:17px; color:#fff;">👥 Registered Signed-In Students <span style="font-size:12px; background:rgba(16,185,129,0.16); color:#10b981; border:1px solid rgba(16,185,129,0.4); padding:3px 10px; border-radius:20px; margin-left:6px;">${totalSignedInUsers} Total</span></h3>
                <input type="text" class="input-field" placeholder="🔍 Search name, email, device or app..." value="${adminAnalyticsState.searchQuery.replace(/"/g, '&quot;')}" oninput="filterAdminUsersTableLive(this.value)" style="margin:0; width:270px; max-width:100%; padding:8px 12px; font-size:13px;">
            </div>
            <div id="adminRegisteredStudentsTableMount" style="overflow-x:auto;"></div>
        </div>
    `;

    renderAdminRegisteredStudentsTableOnly();
}

async function loadAdminUsers() {
    const box = document.getElementById('users-table-container');
    if (!box) return;
    box.innerHTML = `<div style="padding:35px; text-align:center; color:var(--primary-yellow); font-weight:700;">📊 Loading Visitor Traffic, App Installs &amp; Students Analytics...</div>`;

    const todayYMD = typeof getLocalYMDForAnalytics === 'function'
        ? getLocalYMDForAnalytics()
        : new Date().toISOString().slice(0, 10);

    adminAnalyticsState.analyticsPermError = '';

    // 1. Load Registered Signed-In Users
    const usersList = [];
    const historicalUsersByDate = {};
    const addHistUid = (ymd, uid) => {
        if (!ymd || !uid) return;
        if (!historicalUsersByDate[ymd]) historicalUsersByDate[ymd] = new Set();
        historicalUsersByDate[ymd].add(uid);
    };

    try {
        const uSnap = await db.collection('users').orderBy('lastLogin', 'desc').limit(500).get();
        uSnap.forEach(doc => {
            const d = doc.data() || {};
            const ms = d.lastLogin && typeof d.lastLogin.toMillis === 'function' ? d.lastLogin.toMillis() : 0;
            const loginYMD = ms && typeof getLocalYMDForAnalytics === 'function'
                ? getLocalYMDForAnalytics(new Date(ms))
                : '';
            if (loginYMD) addHistUid(loginYMD, doc.id);

            usersList.push({
                id: doc.id,
                displayName: d.displayName || 'User',
                email: d.email || '-',
                lastDevice: d.lastDevice || '',
                installedPwa: d.installedPwa || '',
                currentStreak: d.currentStreak || 0,
                lastLoginMs: ms,
                lastLoginDate: loginYMD
            });
        });
    } catch (e) {
        console.warn('Users fetch warning:', e);
    }

    // 2. Load Historical Quiz Activity (also recovers true past active signed-in dates)
    let totalQuizzes = 0;
    let todayQuizzes = 0;
    try {
        const lbSnap = await db.collection('leaderboards').limit(1500).get();
        totalQuizzes = lbSnap.size;
        lbSnap.forEach(doc => {
            const d = doc.data();
            if (d && d.timestamp && typeof d.timestamp.toDate === 'function') {
                const ymd = typeof getLocalYMDForAnalytics === 'function'
                    ? getLocalYMDForAnalytics(d.timestamp.toDate())
                    : '';
                if (ymd) {
                    if (ymd === todayYMD) todayQuizzes++;
                    if (d.userId) addHistUid(ymd, d.userId);
                }
            }
        });
    } catch (e) {}

    // 3. Load Visitor & Install Analytics (Overall + Date-Wise)
    let overallDoc = {};
    const dailyMapObj = {};
    try {
        const aSnap = await db.collection('site_analytics').get();
        aSnap.forEach(doc => {
            const d = doc.data() || {};
            if (doc.id === 'overall' || d.type === 'overall') {
                overallDoc = d;
            } else if (doc.id.startsWith('day_') || d.date) {
                const dateKey = d.date || doc.id.replace(/^day_/, '');
                dailyMapObj[dateKey] = { date: dateKey, ...d };
            }
        });
    } catch (e) {
        adminAnalyticsState.analyticsPermError = e.message || 'Permission denied';
    }

    // Merge real historical signed-in user counts per date (deduplicated via Set)
    Object.keys(historicalUsersByDate).forEach(ymd => {
        const existing = dailyMapObj[ymd] || { date: ymd };
        const trueHistCount = historicalUsersByDate[ymd].size;
        existing.signedInVisitors = Math.max(Number(existing.signedInVisitors) || 0, trueHistCount);
        dailyMapObj[ymd] = existing;
    });

    const dailyList = Object.values(dailyMapObj).sort((a, b) => b.date.localeCompare(a.date));

    adminAnalyticsState.overall = overallDoc;
    adminAnalyticsState.dailyMap = dailyMapObj;
    adminAnalyticsState.dailyList = dailyList;
    adminAnalyticsState.usersList = usersList;
    adminAnalyticsState.totalQuizzes = totalQuizzes;
    adminAnalyticsState.todayQuizzes = todayQuizzes;

    renderAdminUsersAndTrafficDashboard();
}

async function loadAdminDoubts() {
    const box = document.getElementById('doubts-list-container');
    if (!box) return;
    const snap = await db.collection('flagged_doubts').orderBy('timestamp', 'desc').limit(50).get();
    if (snap.empty) { box.innerHTML = `<div class="admin-panel-card"><p style="color:var(--correct-green); text-align:center;">✅ No flagged doubts!</p></div>`; return; }
    let html = '';
    snap.forEach(doc => {
        const d = doc.data();
        html += `<div class="admin-panel-card" style="padding:20px;">
            <span class="badge-path">${window.escapeHtml(d.path || 'General')}</span>
            <p style="color:var(--primary-yellow);"><b>Student:</b> ${window.escapeHtml(d.studentName || 'Student')}</p>
            <div style="background:#131318; padding:12px; border-radius:8px; margin:10px 0;">${window.sanitizeHtml(d.questionText || '')}</div> 
            <button class="btn-exam" onclick="resolveDoubt('${doc.id}')" style="background:rgba(76,175,80,0.15); color:var(--correct-green); padding:8px 14px;" ${d.status === 'resolved' ? 'disabled' : ''}>✅ Mark Reviewed</button>
        </div>`;
    });
    box.innerHTML = html;
}

async function resolveDoubt(id) {
    await db.collection('flagged_doubts').doc(id).update({ status: 'resolved', seenByStudent: false });
    loadAdminDoubts();
}

// ==========================================
// PHASE 2 ADMIN TOOL: 1-CLICK PACK & AGGREGATE BUILDER
// ==========================================
async function _commitBatchedFirestoreOps(ops) {
    const CHUNK = 400; // Safe margin below Firestore's 500-op batch limit
    for (let i = 0; i < ops.length; i += CHUNK) {
        const batch = db.batch();
        ops.slice(i, i + CHUNK).forEach(op => {
            if (op.type === 'set') batch.set(op.ref, op.data, op.opts || {});
            else if (op.type === 'delete') batch.delete(op.ref);
        });
        await batch.commit();
    }
}

async function syncAllPhase2Caches() {
    if (typeof window.isCurrentUserAdmin !== 'function' || !window.isCurrentUserAdmin()) {
        showNotification('⛔ Admin access required.');
        return;
    }

    const btn = document.getElementById('btnRunPhase2Sync');
    const statusEl = document.getElementById('phase2SyncStatus');
    const setStatus = (msg) => {
        if (statusEl) statusEl.innerHTML = msg;
    };

    if (btn) { btn.disabled = true; btn.innerText = '⚙️ Syncing... Please wait'; }

    try {
        const encoder = new TextEncoder();
        const MAX_CHUNK_BYTES = 550000; // Safe ~550 KB ceiling (well under Firestore's 1 MiB doc limit)

        // 1. Aggregate Global Platform Ratings (deduplicated across platform_feedback & legacy users ratings)
        setStatus('1/4 Aggregating platform ratings into settings/global_stats...');
        const ratingsMap = new Map();
        const fbSnap = await db.collection('platform_feedback').get();
        fbSnap.forEach(doc => {
            const d = doc.data();
            const uid = d.studentId || d.userId || doc.id;
            const r = Number(d.rating);
            if (r >= 1 && r <= 5) ratingsMap.set(uid, r);
        });
        const usersRatingSnap = await db.collection('users').get();
        usersRatingSnap.forEach(doc => {
            const r = Number(doc.data()?.rating);
            if (r >= 1 && r <= 5 && !ratingsMap.has(doc.id)) {
                ratingsMap.set(doc.id, r);
            }
        });
        let ratingSum = 0;
        ratingsMap.forEach(val => { ratingSum += val; });
        const ratingCount = ratingsMap.size;

        await db.collection('settings').doc('global_stats').set({
            ratingSum,
            ratingCount,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        // 2. Backfill Cumulative Leaderboard Profiles -> leaderboard_profiles
        setStatus('2/4 Rebuilding cumulative leaderboard profiles...');
        const lbSnap = await db.collection('leaderboards').get();
        const aggMap = new Map();
        const addScoreToAgg = (catKey, d) => {
            if (!d.userId || !catKey) return;
            const key = `${encodeURIComponent(catKey)}__${d.userId}`;
            if (!aggMap.has(key)) {
                aggMap.set(key, {
                    userId: d.userId,
                    userName: d.userName || 'Student',
                    examCategory: catKey,
                    totalScore: 0,
                    totalQuizzes: 0,
                    totalCorrect: 0,
                    totalAttempted: 0
                });
            }
            const rec = aggMap.get(key);
            if (d.userName) rec.userName = d.userName;
            rec.totalScore += Number(d.score) || 0;
            rec.totalQuizzes += 1;
            rec.totalCorrect += Number(d.correctCount) || 0;
            rec.totalAttempted += d.attemptedQuestions !== undefined
                ? Number(d.attemptedQuestions)
                : ((Number(d.correctCount) || 0) + (Number(d.wrongCount) || 0));
        };
        lbSnap.forEach(doc => {
            const d = doc.data();
            const qpParts = String(d.quizPath || '').split(' > ').filter(Boolean);
            const fallbackCat = (qpParts[0] === 'Daily Quiz Challenge' && qpParts.length > 1)
                ? qpParts[1]
                : (qpParts[0] || 'General');
            const cat = d.examCategory || fallbackCat;
            addScoreToAgg(cat, d);
            addScoreToAgg('ALL', d);
        });

        const lbOps = [];
        aggMap.forEach((val, docId) => {
            lbOps.push({
                type: 'set',
                ref: db.collection('leaderboard_profiles').doc(docId),
                data: { ...val, lastUpdated: firebase.firestore.FieldValue.serverTimestamp() }
            });
        });
        await _commitBatchedFirestoreOps(lbOps);

        // 3. Build Exam Quiz Packs & Compact Search Index Packs
        setStatus('3/4 Packing exam MCQs & search index into fast chunks...');
        const contentSnap = await db.collection('content').get();
        const examBuckets = {};
        const searchItems = [];
        let totalMcqs = 0;

        contentSnap.forEach(doc => {
            const d = doc.data();
            const isNumQ = d.questionType === 'numerical' && d.numericalAnswer !== undefined && String(d.numericalAnswer).trim() !== '';
            const hasOpts = Boolean(d.options && d.options.A && d.options.B);
            const isValidMcq = (!d.type || d.type === 'mcq') && !d.fileUrl && (d.question || d.imageUrl) && (hasOpts || isNumQ);
            if (!isValidMcq || d.lifecycleStatus === 'draft' || d.lifecycleStatus === 'verified') return;

            totalMcqs++;
            const fullPath = String(d.path || '').trim();
            const examKey = fullPath.split(' > ')[0] || 'General';
            if (!examBuckets[examKey]) examBuckets[examKey] = [];

            examBuckets[examKey].push({
                id: doc.id,
                type: 'mcq',
                questionType: d.questionType || 'mcq',
                numericalAnswer: d.numericalAnswer ?? null,
                numericalTolerance: d.numericalTolerance ?? 0,
                path: fullPath,
                question: d.question || '',
                options: d.options || {},
                correctAnswers: d.correctAnswers || [],
                explanation: d.explanation || '',
                imageUrl: d.imageUrl || null,
                rawQuestionText: d.rawQuestionText || '',
                sourceDifficulty: d.sourceDifficulty || '',
                pyqTag: d.pyqTag || '',
                ncertRef: d.ncertRef || '',
                outOfSyllabus: Boolean(d.outOfSyllabus),
                level: d.level || ''
            });

            const plainQ = String(d.rawQuestionText || d.question || '')
                .replace(/<[^>]+>/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();
            if (plainQ) {
                searchItems.push({ id: doc.id, q: plainQ.slice(0, 140), p: fullPath });
            }
        });

        // Remove stale quiz_packs & search_packs before writing fresh chunks
        const oldQuizPacks = await db.collection('quiz_packs').get();
        const oldSearchPacks = await db.collection('search_packs').get();
        const cleanupOps = [];
        oldQuizPacks.forEach(d => cleanupOps.push({ type: 'delete', ref: d.ref }));
        oldSearchPacks.forEach(d => cleanupOps.push({ type: 'delete', ref: d.ref }));
        await _commitBatchedFirestoreOps(cleanupOps);

        const packOps = [];
        let quizPackCount = 0;

        Object.keys(examBuckets).forEach(examKey => {
            const list = examBuckets[examKey];
            const safePrefix = encodeURIComponent(examKey).replace(/%/g, '_');
            let chunk = [];
            let chunkBytes = 0;
            let chunkIdx = 0;

            const flushChunk = () => {
                if (!chunk.length) return;
                packOps.push({
                    type: 'set',
                    ref: db.collection('quiz_packs').doc(`${safePrefix}__c${chunkIdx}`),
                    data: {
                        examKey,
                        chunkIndex: chunkIdx,
                        itemCount: chunk.length,
                        items: chunk,
                        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                    }
                });
                quizPackCount++;
                chunkIdx++;
                chunk = [];
                chunkBytes = 0;
            };

            list.forEach(item => {
                const itemBytes = encoder.encode(JSON.stringify(item)).length + 16;
                if (chunk.length > 0 && (chunkBytes + itemBytes) > MAX_CHUNK_BYTES) {
                    flushChunk();
                }
                chunk.push(item);
                chunkBytes += itemBytes;
            });
            flushChunk();
        });

        let searchPackCount = 0;
        let sChunk = [];
        let sBytes = 0;
        let sIdx = 0;
        const flushSearchChunk = () => {
            if (!sChunk.length) return;
            packOps.push({
                type: 'set',
                ref: db.collection('search_packs').doc(`chunk_${sIdx}`),
                data: {
                    chunkIndex: sIdx,
                    itemCount: sChunk.length,
                    items: sChunk,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                }
            });
            searchPackCount++;
            sIdx++;
            sChunk = [];
            sBytes = 0;
        };
        searchItems.forEach(item => {
            const b = encoder.encode(JSON.stringify(item)).length + 12;
            if (sChunk.length > 0 && (sBytes + b) > MAX_CHUNK_BYTES) flushSearchChunk();
            sChunk.push(item);
            sBytes += b;
        });
        flushSearchChunk();

        // Pack custom flashcards into 1-read flashcard_packs chunks
        let fcPackCount = 0;
        try {
            const oldFcPacks = await db.collection('flashcard_packs').get();
            const fcCleanup = [];
            oldFcPacks.forEach(d => fcCleanup.push({ type: 'delete', ref: d.ref }));
            if (fcCleanup.length) await _commitBatchedFirestoreOps(fcCleanup);

            const fcSnap = await db.collection('flashcards').get();
            let fcChunk = [], fcBytes = 0, fcIdx = 0;
            const flushFc = () => {
                if (!fcChunk.length) return;
                packOps.push({
                    type: 'set',
                    ref: db.collection('flashcard_packs').doc(`fc_chunk_${fcIdx}`),
                    data: { chunkIndex: fcIdx, itemCount: fcChunk.length, items: fcChunk, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }
                });
                fcPackCount++; fcIdx++; fcChunk = []; fcBytes = 0;
            };
            fcSnap.forEach(doc => {
                const f = { id: doc.id, ...doc.data() };
                if (f.lifecycleStatus === 'draft' || f.lifecycleStatus === 'verified') return;
                delete f.timestamp;
                const b = encoder.encode(JSON.stringify(f)).length + 12;
                if (fcChunk.length > 0 && (fcBytes + b) > MAX_CHUNK_BYTES) flushFc();
                fcChunk.push(f); fcBytes += b;
            });
            flushFc();
        } catch (fcErr) {}

        await _commitBatchedFirestoreOps(packOps);

        // 4. Publish cache_versions manifest so all connected students refresh cleanly
        setStatus('4/4 Publishing cache version manifest...');
        const newVer = Date.now();
        await db.collection('settings').doc('cache_versions').set({
            contentVersion: newVer,
            topicsVersion: newVer,
            packsBuiltVersion: newVer,
            totalMcqs,
            quizPackCount,
            searchPackCount,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true });

        sessionStorage.removeItem('mcqs_cache_versions_v2');
        localStorage.removeItem('mcqs_global_rating_cache_v2');
        if (window.McqsFastCache) await window.McqsFastCache.clearAll();

        setStatus(
            `✅ <b style="color:#10b981;">Phase 2 Sync Complete!</b><br>` +
            `• Global Ratings: <b>${ratingCount}</b> votes (Avg <b>${ratingCount ? (ratingSum / ratingCount).toFixed(1) : '5.0'}</b>)<br>` +
            `• Leaderboard Profiles: <b>${aggMap.size}</b> synced<br>` +
            `• MCQs Packed: <b>${totalMcqs}</b> MCQs into <b>${quizPackCount}</b> exam pack(s) &amp; <b>${searchPackCount}</b> search pack(s)<br>` +
            `• Flashcards Packed: <b>${fcPackCount}</b> fast pack(s)`
        );
        showNotification('✅ Phase 2 Fast Caches synced successfully!');
    } catch (err) {
        console.error('Phase 2 sync error:', err);
        setStatus(`❌ <span style="color:#ef4444;">Sync Error: ${window.escapeHtml ? window.escapeHtml(err.message) : err.message}</span>`);
        showNotification('❌ Sync Failed: ' + err.message);
    } finally {
        if (btn) { btn.disabled = false; btn.innerText = '⚡ Sync All Fast Caches Now'; }
    }
}

// ==========================================
// MILESTONE 3.5: 1-CLICK DYNAMIC SITEMAP.XML GENERATOR FOR GOOGLE SEARCH CONSOLE
// ==========================================
async function generateAndDownloadSitemapXml(action = 'download') {
    const statusEl = document.getElementById('adminSitemapGenStatus');
    const setStatus = (msg) => { if (statusEl) statusEl.innerHTML = msg; };

    try {
        setStatus('⏳ Scanning live Exams, Subjects, Chapters, PYQs &amp; PDF folders...');
        if (typeof loadCustomTopics === 'function') await loadCustomTopics();

        const origin = (window.McqsRouter && window.McqsRouter.SITE_ORIGIN) || 'https://mcqsprep.web.app';
        const today = new Date().toISOString().slice(0, 10);
        const deletedSet = new Set((topicOverrides && topicOverrides.deletedPaths) || []);
        const skipLeaves = new Set(['easy', 'medium', 'hard', 'mixed']);

        const urlMap = new Map();
        const addUrl = (pathStr, changefreq, priority) => {
            const clean = pathStr.startsWith('/') ? pathStr : '/' + pathStr;
            const full = origin + clean;
            if (!urlMap.has(full)) urlMap.set(full, { loc: full, changefreq, priority });
        };

        addUrl('/', 'daily', '1.0');
        addUrl('/custom-setup', 'weekly', '0.80');
        addUrl('/leaderboard', 'daily', '0.75');

        const walkForSitemap = (trail) => {
            const children = getMergedChildKeysAtPath(trail);
            children.forEach(key => {
                if (trail.length === 0 && key === 'Daily Quiz Challenge') return;
                const nextTrail = [...trail, key];
                const fullPathStr = nextTrail.join(' > ');
                if (deletedSet.has(fullPathStr)) return;

                const cleanLeaf = key.replace(/^\d+\.\s*/, '').trim().toLowerCase();
                if (skipLeaves.has(cleanLeaf)) return;

                const urlPath = window.McqsRouter
                    ? window.McqsRouter.buildPathUrl(nextTrail)
                    : '/' + nextTrail.map(encodeURIComponent).join('/');

                const depth = nextTrail.length;
                const prio = depth === 1 ? '0.95' : (depth === 2 ? '0.88' : (depth === 3 ? '0.80' : '0.72'));
                const freq = depth <= 2 ? 'daily' : 'weekly';
                addUrl(urlPath, freq, prio);

                if (depth < 5) walkForSitemap(nextTrail);
            });
        };
        walkForSitemap([]);

        const escXml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const entries = Array.from(urlMap.values()).map(u =>
            `  <url>\n    <loc>${escXml(u.loc)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
        ).join('\n');

        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;

        if (action === 'copy' && navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(xml);
            setStatus(`✅ <b style="color:#10b981;">Copied ${urlMap.size} clean SEO URLs</b> to clipboard! Paste into <code>sitemap.xml</code> on GitHub.`);
            showNotification(`📋 Copied sitemap.xml (${urlMap.size} URLs)!`);
        } else {
            const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
            const dlUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = dlUrl;
            a.download = 'sitemap.xml';
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(dlUrl);
            setStatus(`✅ <b style="color:#10b981;">Downloaded sitemap.xml with ${urlMap.size} clean SEO URLs!</b> Upload it to your repo root to update Google Search.`);
            showNotification(`⬇️ Downloaded sitemap.xml (${urlMap.size} URLs)!`);
        }
    } catch (err) {
        setStatus(`❌ <span style="color:#ef4444;">Error: ${window.escapeHtml ? window.escapeHtml(err.message) : err.message}</span>`);
    }
}

// ==========================================
// PHASE 4.2: ADMIN FLASHCARDS STUDIO FUNCTIONS (COMPLETE)
// ==========================================
let adminFcPickPath = [];
let adminFcPendingImageBlob = null;
let adminFcLoadedList = [];
let adminFcEditingId = null;

function initAdminFlashcardsTab() {
    adminFcPendingImageBlob = null;
    adminFcEditingId = null;
    _buildAdminFcPathSelectors();
    loadAdminFlashcardsList();
}

function _buildAdminFcPathSelectors() {
    const box = document.getElementById('admin-fc-path-selectors');
    if (!box) return;
    let html = '';
    for (let i = 0; i <= adminFcPickPath.length; i++) {
        const keys = getMergedChildKeysAtPath(adminFcPickPath.slice(0, i));
        if (!keys.length) break;
        html += `<select class="input-field" style="flex:1; min-width:165px; margin-bottom:0;" onchange="handleAdminFcPathChange(event, ${i})">`;
        html += `<option value="" ${!adminFcPickPath[i] ? 'selected' : ''}>${i === 0 ? '-- Select Exam --' : '-- Stop Here / Select Subtopic --'}</option>`;
        keys.forEach(k => {
            html += `<option value="${k.replace(/"/g, '&quot;')}" ${adminFcPickPath[i] === k ? 'selected' : ''}>${k}</option>`;
        });
        html += `</select>`;
        if (!adminFcPickPath[i]) break;
    }
    box.innerHTML = html;
    const txt = document.getElementById('admin-fc-path-text');
    if (txt) txt.innerText = adminFcPickPath.length ? adminFcPickPath.join(' > ') : 'None selected';
    if (document.getElementById('adminFcFilterByPathCb')?.checked) renderFilteredAdminFlashcards();
}

function handleAdminFcPathChange(event, depth) {
    adminFcPickPath = adminFcPickPath.slice(0, depth);
    if (event.target.value !== '') adminFcPickPath.push(event.target.value);
    _buildAdminFcPathSelectors();
}

function _applyAdminFcImageBlob(blob) {
    if (!blob) return;
    adminFcPendingImageBlob = blob;
    const url = URL.createObjectURL(blob);
    const img = document.getElementById('admFcImgPreview');
    const wrap = document.getElementById('admFcImgPreviewWrap');
    const clr = document.getElementById('btnClearAdmFcImg');
    if (img) img.src = url;
    if (wrap) wrap.style.display = 'block';
    if (clr) clr.style.display = 'inline-block';
    showNotification('📸 Diagram attached to flashcard!');
}

function handleAdminFcFileSelect(inputEl) {
    if (inputEl && inputEl.files && inputEl.files[0]) _applyAdminFcImageBlob(inputEl.files[0]);
}

function handleAdminFcImagePaste(event) {
    const items = event.clipboardData?.items;
    if (!items) return;
    for (let it of items) {
        if (it.type && it.type.indexOf('image') !== -1) {
            event.preventDefault();
            event.stopPropagation();
            _applyAdminFcImageBlob(it.getAsFile());
            return;
        }
    }
}

function clearAdminFcImage() {
    adminFcPendingImageBlob = null;
    const f = document.getElementById('admFcImageFile');
    const img = document.getElementById('admFcImgPreview');
    const wrap = document.getElementById('admFcImgPreviewWrap');
    const clr = document.getElementById('btnClearAdmFcImg');
    if (f) f.value = '';
    if (img) img.src = '';
    if (wrap) wrap.style.display = 'none';
    if (clr) clr.style.display = 'none';
}

function updateAdminFcLivePreview() {
    const box = document.getElementById('admFcLivePreviewBox');
    const out = document.getElementById('admFcLivePreviewContent');
    if (!box || !out) return;
    const f = (document.getElementById('admFcFront')?.value || '').trim();
    const b = (document.getElementById('admFcBack')?.value || '').trim();
    if (!f && !b) { box.style.display = 'none'; return; }
    box.style.display = 'block';
    out.innerHTML = `
        <div style="color:#fff; margin-bottom:6px;"><b style="color:#fdb813;">Front:</b> ${formatMultilineTextToHtml(f)}</div>
        <div style="color:#10b981;"><b>Back:</b> ${formatMultilineTextToHtml(b)}</div>
    `;
    if (typeof renderMathInElement === 'function') {
        renderMathInElement(out, {
            delimiters: [
                { left: '$$', right: '$$', display: true },
                { left: '$', right: '$', display: false },
                { left: '\\(', right: '\\)', display: false },
                { left: '\\[', right: '\\]', display: true }
            ],
            throwOnError: false
        });
    }
}

async function saveAdminSingleFlashcard() {
    const targetPath = adminFcPickPath.join(' > ');
    const front = (document.getElementById('admFcFront')?.value || '').trim();
    const back = (document.getElementById('admFcBack')?.value || '').trim();
    const pyqTag = (document.getElementById('admFcPyq')?.value || '').trim();
    const ncertRef = (document.getElementById('admFcNcert')?.value || '').trim();
    if (!targetPath || !front || !back) return showNotification('⚠️ Select a path and fill both Front and Back sides.');

    const btn = document.getElementById('btnSaveSingleFc');
    if (btn) { btn.disabled = true; btn.innerText = 'Saving...'; }
    try {
        let imageUrl = null;
        if (adminFcPendingImageBlob) {
            if (btn) btn.innerText = '☁️ Uploading Diagram...';
            imageUrl = await uploadFileToCloudinary(adminFcPendingImageBlob);
        }
        const fcLc = window.McqsAdminLifecycle ? window.McqsAdminLifecycle.getUploadStatus() : 'published';
        const fcAuth = window.McqsAdminLifecycle ? window.McqsAdminLifecycle.getAuthorMeta() : { createdBy: auth.currentUser?.uid || 'admin', createdByName: 'Admin' };
        await db.collection('flashcards').add({
            lifecycleStatus: fcLc,
            ...fcAuth,
            path: targetPath,
            front: formatMultilineTextToHtml(front),
            back: formatMultilineTextToHtml(back),
            imageUrl,
            pyqTag,
            ncertRef,
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });
        if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
        document.getElementById('admFcFront').value = '';
        document.getElementById('admFcBack').value = '';
        document.getElementById('admFcPyq').value = '';
        document.getElementById('admFcNcert').value = '';
        clearAdminFcImage();
        updateAdminFcLivePreview();
        showNotification('✅ Flashcard saved! Run Phase 2 Sync after finishing uploads.');
        loadAdminFlashcardsList();
    } catch (e) {
        showNotification('❌ Error: ' + e.message);
    } finally {
        if (btn) { btn.disabled = false; btn.innerText = '☁️ Save Flashcard'; }
    }
}

async function saveAdminBulkFlashcards() {
    const targetPath = adminFcPickPath.join(' > ');
    const raw = (document.getElementById('admFcBulkInput')?.value || '').trim();
    if (!targetPath || !raw) return showNotification('⚠️ Select a path and paste at least one Front || Back line.');

    const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const items = [];
    lines.forEach(line => {
        const parts = line.split('||').map(s => s.trim());
        if (parts.length >= 2 && parts[0] && parts[1]) {
            items.push({
                path: targetPath,
                front: formatMultilineTextToHtml(parts[0]),
                back: formatMultilineTextToHtml(parts[1]),
                imageUrl: null,
                ncertRef: parts[2] || '',
                pyqTag: parts[3] || ''
            });
        }
    });
    if (!items.length) return showNotification('⚠️ Use format: Front || Back (1 card per line).');

    const btn = document.getElementById('btnSaveBulkFc');
    if (btn) { btn.disabled = true; btn.innerText = 'Uploading...'; }
    try {
        const fcBulkLc = window.McqsAdminLifecycle ? window.McqsAdminLifecycle.getUploadStatus() : 'published';
        const fcBulkAuth = window.McqsAdminLifecycle ? window.McqsAdminLifecycle.getAuthorMeta() : { createdBy: auth.currentUser?.uid || 'admin', createdByName: 'Admin' };
        for (let i = 0; i < items.length; i += 400) {
            const batch = db.batch();
            items.slice(i, i + 400).forEach(it => {
                batch.set(db.collection('flashcards').doc(), { ...it, lifecycleStatus: fcBulkLc, ...fcBulkAuth, timestamp: firebase.firestore.FieldValue.serverTimestamp() });
            });
            await batch.commit();
        }
        if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
        document.getElementById('admFcBulkInput').value = '';
        showNotification(`🎉 Uploaded ${items.length} flashcards!`);
        loadAdminFlashcardsList();
    } catch (e) {
        showNotification('❌ Bulk error: ' + e.message);
    } finally {
        if (btn) { btn.disabled = false; btn.innerText = '📚 Upload All Bulk Flashcards'; }
    }
}

async function loadAdminFlashcardsList() {
    const mount = document.getElementById('admin-fc-list-mount');
    if (!mount) return;
    mount.innerHTML = `<p style="color:#94a3b8; text-align:center;">Loading flashcards...</p>`;
    try {
        const snap = await db.collection('flashcards').orderBy('timestamp', 'desc').limit(150).get();
        adminFcLoadedList = [];
        snap.forEach(doc => adminFcLoadedList.push({ id: doc.id, ...doc.data() }));
        renderFilteredAdminFlashcards();
    } catch (e) {
        mount.innerHTML = `<p style="color:var(--wrong-red);">Error: ${window.escapeHtml(e.message)}</p>`;
    }
}

function renderFilteredAdminFlashcards() {
    const mount = document.getElementById('admin-fc-list-mount');
    const badge = document.getElementById('adminFcTotalBadge');
    if (!mount) return;

    const q = (document.getElementById('adminFcSearchInput')?.value || '').trim().toLowerCase();
    const filterByPath = Boolean(document.getElementById('adminFcFilterByPathCb')?.checked);
    const activePath = adminFcPickPath.join(' > ');

    const filtered = adminFcLoadedList.filter(d => {
        if (filterByPath && activePath) {
            const p = String(d.path || '');
            if (p !== activePath && !p.startsWith(activePath + ' > ')) return false;
        }
        if (q) {
            const hay = `${d.front || ''} ${d.back || ''} ${d.path || ''} ${d.pyqTag || ''} ${d.ncertRef || ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
        }
        return true;
    });

    if (badge) badge.innerText = `(${filtered.length} of ${adminFcLoadedList.length})`;
    if (!filtered.length) {
        mount.innerHTML = `<p style="color:#888; text-align:center; padding:24px;">No matching flashcards found.</p>`;
        return;
    }

    const brToNl = (s) => String(s || '').replace(/<br\s*\/?>/gi, '\n');

    mount.innerHTML = filtered.map(d => {
        if (adminFcEditingId === d.id) {
            return `<div style="background:#151926; border:1.5px solid #fdb813; border-radius:10px; padding:14px; margin-bottom:10px;">
                <div style="font-size:11.5px; color:#fdb813; font-weight:800; margin-bottom:8px;">✏️ Editing Flashcard — ${window.escapeHtml(d.path || 'General')}</div>
                <textarea id="editFcFront_${d.id}" class="input-field" style="min-height:60px; margin-bottom:8px;" placeholder="Front">${window.escapeHtml(brToNl(d.front))}</textarea>
                <textarea id="editFcBack_${d.id}" class="input-field" style="min-height:60px; margin-bottom:8px;" placeholder="Back">${window.escapeHtml(brToNl(d.back))}</textarea>
                <div class="admin-grid-2" style="margin-bottom:10px;">
                    <input type="text" id="editFcPyq_${d.id}" class="input-field" value="${window.escapeHtml(d.pyqTag || '')}" placeholder="PYQ Tag" style="margin:0;">
                    <input type="text" id="editFcNcert_${d.id}" class="input-field" value="${window.escapeHtml(d.ncertRef || '')}" placeholder="NCERT Ref" style="margin:0;">
                </div>
                <div style="display:flex; gap:8px;">
                    <button type="button" onclick="saveEditedAdminFlashcard('${d.id}')" class="btn-exam btn-green-glow" style="padding:7px 16px; font-size:12px;">💾 Save Changes</button>
                    <button type="button" onclick="adminFcEditingId=null; renderFilteredAdminFlashcards();" class="btn-exam" style="padding:7px 14px; font-size:12px;">Cancel</button>
                </div>
            </div>`;
        }
        return `<div style="background:#1c1c24; border:1px solid #2b2b36; border-left:4px solid #a855f7; border-radius:10px; padding:12px 15px; margin-bottom:10px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px; flex-wrap:wrap;">
                <span class="badge-path">${window.escapeHtml(d.path || 'General')}</span>
                <div style="display:flex; gap:6px;">
                    <button type="button" onclick="adminFcEditingId='${d.id}'; renderFilteredAdminFlashcards();" style="background:rgba(56,189,248,0.15); border:1px solid rgba(56,189,248,0.4); color:#38bdf8; padding:4px 10px; border-radius:6px; cursor:pointer; font-size:11.5px; font-weight:700;">✏️ Edit</button>
                    <button type="button" onclick="deleteAdminFlashcard('${d.id}')" style="background:rgba(239,68,68,0.15); border:1px solid rgba(239,68,68,0.4); color:var(--wrong-red); padding:4px 10px; border-radius:6px; cursor:pointer; font-size:11.5px; font-weight:700;">🗑️ Delete</button>
                </div>
            </div>
            <div style="font-size:13.5px; color:#fff; font-weight:700; margin-bottom:4px;">Front: ${window.sanitizeHtml(d.front || '')}</div>
            ${d.imageUrl ? `<img src="${window.escapeHtml(d.imageUrl)}" style="max-height:95px; border-radius:6px; margin:6px 0; display:block; background:#fff; padding:4px;">` : ''}
            <div style="font-size:12.5px; color:#10b981;">Back: ${window.sanitizeHtml(d.back || '')}</div>
            ${(d.pyqTag || d.ncertRef) ? `<div style="font-size:11px; color:#fdb813; margin-top:5px;">${window.escapeHtml([d.pyqTag, d.ncertRef].filter(Boolean).join(' • '))}</div>` : ''}
        </div>`;
    }).join('');

    if (typeof renderMathInElement === 'function') {
        renderMathInElement(mount, {
            delimiters: [
                { left: '$$', right: '$$', display: true },
                { left: '$', right: '$', display: false },
                { left: '\\(', right: '\\)', display: false },
                { left: '\\[', right: '\\]', display: true }
            ],
            throwOnError: false
        });
    }
}

async function saveEditedAdminFlashcard(docId) {
    const front = (document.getElementById('editFcFront_' + docId)?.value || '').trim();
    const back = (document.getElementById('editFcBack_' + docId)?.value || '').trim();
    const pyqTag = (document.getElementById('editFcPyq_' + docId)?.value || '').trim();
    const ncertRef = (document.getElementById('editFcNcert_' + docId)?.value || '').trim();
    if (!front || !back) return showNotification('⚠️ Front and Back cannot be empty.');
    try {
        await db.collection('flashcards').doc(docId).update({
            front: formatMultilineTextToHtml(front),
            back: formatMultilineTextToHtml(back),
            pyqTag,
            ncertRef
        });
        if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
        adminFcEditingId = null;
        showNotification('✅ Flashcard updated!');
        loadAdminFlashcardsList();
    } catch (e) { showNotification('❌ Update error: ' + e.message); }
}

async function deleteAdminFlashcard(docId) {
    if (!confirm('Delete this flashcard?')) return;
    try {
        await db.collection('flashcards').doc(docId).delete();
        if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
        showNotification('🗑️ Flashcard deleted!');
        loadAdminFlashcardsList();
    } catch (e) { showNotification('❌ Error: ' + e.message); }
}

// ==========================================
// PHASE 4.4: ADMIN TELEMETRY MONITOR, JSON BACKUP & SAFE RESTORE
// ==========================================
let _adminPendingRestoreData = null;

function initAdminHealthTab() {
    loadAdminErrorLogs();
}

async function loadAdminErrorLogs() {
    const mount = document.getElementById('admin-error-logs-mount');
    if (!mount) return;
    mount.innerHTML = `<p style="color:#94a3b8; text-align:center; padding:16px;">Loading telemetry logs...</p>`;

    try {
        const snap = await db.collection('error_logs').orderBy('lastSeenAt', 'desc').limit(50).get();
        if (snap.empty) {
            mount.innerHTML = `
                <div style="text-align:center; padding:30px 14px; background:#0b0f19; border:1px dashed rgba(16,185,129,0.4); border-radius:12px;">
                    <div style="font-size:34px; margin-bottom:6px;">✅</div>
                    <div style="font-size:15px; font-weight:800; color:#10b981;">Zero Unresolved Crashes!</div>
                    <div style="font-size:12px; color:#94a3b8; margin-top:4px;">All student sessions across PC, Mobile App &amp; Mobile Web are running cleanly.</div>
                </div>`;
            return;
        }

        const rows = [];
        snap.forEach(doc => rows.push({ id: doc.id, ...doc.data() }));

        mount.innerHTML = rows.map(r => {
            const isResolved = r.status === 'resolved';
            const when = r.lastSeenAt && typeof r.lastSeenAt.toDate === 'function'
                ? r.lastSeenAt.toDate().toLocaleString()
                : 'Just now';
            const safeMsg = window.escapeHtml(r.message || 'Unknown error');
            const safeSrc = window.escapeHtml(r.source || 'unknown');
            const safeRoute = window.escapeHtml(r.route || '/');
            const safeStack = window.escapeHtml(r.stack || 'No stack trace captured.');
            const safeMode = window.escapeHtml(r.mode || 'unknown');
            const safeVer = window.escapeHtml(r.appVersion || '-');

            return `
                <div style="background:#141824; border:1px solid ${isResolved ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.42)'}; border-left:4px solid ${isResolved ? '#10b981' : '#ef4444'}; border-radius:10px; padding:12px 14px; margin-bottom:10px; opacity:${isResolved ? '0.68' : '1'};">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; flex-wrap:wrap; margin-bottom:6px;">
                        <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
                            <span style="background:${isResolved ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.18)'}; color:${isResolved ? '#10b981' : '#f87171'}; padding:2px 8px; border-radius:999px; font-size:11px; font-weight:900;">×${Number(r.count) || 1} hit${(Number(r.count) || 1) === 1 ? '' : 's'}</span>
                            <span style="background:#1e293b; color:#38bdf8; padding:2px 8px; border-radius:6px; font-size:11px; font-weight:800;">${safeMode} • ${safeVer}</span>
                            <span style="font-size:11px; color:#94a3b8;">Route: <b style="color:#e2e8f0;">${safeRoute}</b></span>
                        </div>
                        <div style="display:flex; gap:6px;">
                            ${!isResolved ? `<button type="button" onclick="resolveAdminErrorLog('${r.id}')" style="background:rgba(16,185,129,0.15); border:1px solid rgba(16,185,129,0.4); color:#10b981; padding:4px 9px; border-radius:6px; cursor:pointer; font-size:11px; font-weight:800;">✅ Mark Fixed</button>` : ''}
                            <button type="button" onclick="deleteAdminErrorLog('${r.id}')" style="background:rgba(239,68,68,0.15); border:1px solid rgba(239,68,68,0.4); color:#f87171; padding:4px 9px; border-radius:6px; cursor:pointer; font-size:11px; font-weight:800;">🗑️</button>
                        </div>
                    </div>
                    <div style="font-size:13.5px; font-weight:800; color:#fff; margin-bottom:4px; word-break:break-word;">${safeMsg}</div>
                    <div style="font-size:11.5px; color:#fdb813; margin-bottom:6px;">📍 ${safeSrc} &nbsp;•&nbsp; 🕒 ${window.escapeHtml(when)}</div>
                    <details style="font-size:11px; color:#94a3b8;">
                        <summary style="cursor:pointer; font-weight:700; color:#cbd5e1;">Inspect Stack Trace &amp; Device Info</summary>
                        <pre style="white-space:pre-wrap; word-break:break-all; background:#090d17; border:1px solid #1e293b; border-radius:8px; padding:10px; margin-top:6px; color:#94a3b8; font-size:11px; max-height:180px; overflow:auto;">${safeStack}\n\nUA: ${window.escapeHtml(r.userAgent || '')}</pre>
                    </details>
                </div>`;
        }).join('');
    } catch (e) {
        mount.innerHTML = `<p style="color:var(--wrong-red); font-size:13px;">⚠️ Error loading logs: ${window.escapeHtml(e.message)}</p>`;
    }
}

async function resolveAdminErrorLog(docId) {
    try {
        await db.collection('error_logs').doc(docId).update({ status: 'resolved' });
        showNotification('✅ Marked error as resolved.');
        loadAdminErrorLogs();
    } catch (e) { showNotification('❌ ' + e.message); }
}

async function deleteAdminErrorLog(docId) {
    try {
        await db.collection('error_logs').doc(docId).delete();
        loadAdminErrorLogs();
    } catch (e) { showNotification('❌ ' + e.message); }
}

async function clearAllAdminErrorLogs() {
    if (!confirm('Clear all logged telemetry errors?')) return;
    try {
        const snap = await db.collection('error_logs').limit(400).get();
        const batch = db.batch();
        snap.forEach(d => batch.delete(d.ref));
        await batch.commit();
        showNotification('🧹 All telemetry logs cleared.');
        loadAdminErrorLogs();
    } catch (e) { showNotification('❌ ' + e.message); }
}

function triggerTelemetryTestError() {
    if (window.McqsTelemetry && typeof window.McqsTelemetry.reportError === 'function') {
        window.McqsTelemetry.reportError({
            message: 'Admin Telemetry Test Event — Monitoring Operational',
            source: 'js/6-admin.js:test:1',
            stack: 'TestError: Verified by Admin from System Health dashboard',
            forceTest: true
        });
        showNotification('🧪 Test error sent! Refreshing log list...');
        setTimeout(loadAdminErrorLogs, 900);
    }
}

function _serializeBackupValue(val) {
    if (val === null || val === undefined) return val;
    if (typeof val.toDate === 'function') {
        return { __mcqsTsMs: val.toDate().getTime() };
    }
    if (Array.isArray(val)) return val.map(_serializeBackupValue);
    if (typeof val === 'object') {
        const out = {};
        Object.keys(val).forEach(k => { out[k] = _serializeBackupValue(val[k]); });
        return out;
    }
    return val;
}

function _deserializeBackupValue(val) {
    if (val === null || val === undefined) return val;
    if (Array.isArray(val)) return val.map(_deserializeBackupValue);
    if (typeof val === 'object') {
        if (Object.keys(val).length === 1 && typeof val.__mcqsTsMs === 'number') {
            return firebase.firestore.Timestamp.fromMillis(val.__mcqsTsMs);
        }
        const out = {};
        Object.keys(val).forEach(k => { out[k] = _deserializeBackupValue(val[k]); });
        return out;
    }
    return val;
}

async function downloadFullFirestoreBackupJson() {
    const btn = document.getElementById('btnAdminDownloadBackup');
    const statusBox = document.getElementById('adminBackupStatusBox');
    const setStatus = (html) => { if (statusBox) statusBox.innerHTML = html; };

    if (btn) { btn.disabled = true; btn.innerText = '⏳ Exporting Database...'; }
    const collections = ['content', 'custom_topics', 'flashcards', 'settings'];
    const backupObj = {
        format: 'mcqsprep-firestore-backup-v1',
        exportedAt: new Date().toISOString(),
        collections: {}
    };

    try {
        let totalDocs = 0;
        const summaryParts = [];
        for (const colName of collections) {
            setStatus(`⏳ Reading collection <b>${colName}</b>...`);
            const snap = await db.collection(colName).get();
            const docsMap = {};
            snap.forEach(doc => {
                if (colName === 'settings' && doc.id === 'admin_auth') return;
                docsMap[doc.id] = _serializeBackupValue(doc.data());
                totalDocs++;
            });
            backupObj.collections[colName] = docsMap;
            summaryParts.push(`${colName}: <b>${Object.keys(docsMap).length}</b>`);
        }

        const dateTag = new Date().toISOString().slice(0, 10);
        const jsonText = JSON.stringify(backupObj);
        const blob = new Blob([jsonText], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `mcqsprep-backup-${dateTag}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);

        const nowBkMs = Date.now();
        try { localStorage.setItem('mcqsprep_aos_last_backup_ms_v1', String(nowBkMs)); } catch (e) {}
        db.collection('settings').doc('health_meta').set({
            lastBackupMs: nowBkMs,
            lastBackupDocs: totalDocs,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true }).catch(() => {});

        const nowBkMs = Date.now();
        try { localStorage.setItem('mcqsprep_aos_last_backup_ms_v1', String(nowBkMs)); } catch (e) {}
        db.collection('settings').doc('health_meta').set({
            lastBackupMs: nowBkMs,
            lastBackupDocs: totalDocs,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true }).catch(() => {});
        if (window.McqsAdminOS && typeof window.McqsAdminOS.invalidateTelemetry === 'function') {
            window.McqsAdminOS.invalidateTelemetry();
        }

        const sizeMb = (blob.size / (1024 * 1024)).toFixed(2);
        setStatus(`✅ <b style="color:#10b981;">Backup Downloaded!</b> (${sizeMb} MB • <b>${totalDocs}</b> total docs)<br>${summaryParts.join(' &nbsp;•&nbsp; ')}`);
        showNotification(`💾 Full backup downloaded (${totalDocs} docs)!`);
    } catch (e) {
        setStatus(`❌ <span style="color:#f87171;">Backup Error: ${window.escapeHtml(e.message)}</span>`);
    } finally {
        if (btn) { btn.disabled = false; btn.innerText = '⬇️ Download Full JSON Backup Now'; }
    }
}

function handleAdminRestoreFileSelect(inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        try {
            const parsed = JSON.parse(String(reader.result || '{}'));
            if (!parsed || !parsed.collections || typeof parsed.collections !== 'object') {
                throw new Error('Invalid MCQsPrep backup JSON structure.');
            }
            _adminPendingRestoreData = parsed;
            const cols = Object.keys(parsed.collections);
            const countsHtml = cols.map(c => `<li><b>${window.escapeHtml(c)}</b>: ${Object.keys(parsed.collections[c] || {}).length} document(s)</li>`).join('');
            const box = document.getElementById('adminRestorePreviewBox');
            if (box) {
                box.style.display = 'block';
                box.innerHTML = `
                    <div style="font-size:13px; font-weight:900; color:#fdb813; margin-bottom:6px;">♻️ Backup File Loaded: ${window.escapeHtml(file.name)}</div>
                    <div style="font-size:11.5px; color:#94a3b8; margin-bottom:8px;">Exported: ${window.escapeHtml(parsed.exportedAt || 'Unknown')}</div>
                    <ul style="margin:0 0 12px 18px; padding:0; font-size:12.5px; color:#e2e8f0; line-height:1.6;">${countsHtml}</ul>
                    <label style="display:flex; align-items:center; gap:8px; font-size:12px; color:#cbd5e1; margin-bottom:12px; cursor:pointer;">
                        <input type="checkbox" id="admRestoreOverwriteCb" style="accent-color:#ef4444;">
                        <span>Overwrite existing documents with the same ID (leave unchecked to <b>safely restore deleted/missing docs only</b>)</span>
                    </label>
                    <div style="display:flex; gap:10px; flex-wrap:wrap;">
                        <button type="button" id="btnExecAdminRestore" class="btn-exam btn-yellow-glow" onclick="executeAdminBackupRestore()" style="padding:9px 18px; font-size:13px;">🚀 Start Restore</button>
                        <button type="button" class="btn-exam" onclick="_adminPendingRestoreData=null; document.getElementById('adminRestorePreviewBox').style.display='none'; document.getElementById('adminRestoreFileInput').value='';" style="padding:9px 14px; font-size:12.5px;">Cancel</button>
                    </div>`;
            }
        } catch (err) {
            showNotification('❌ Could not read backup file: ' + err.message);
        }
    };
    reader.readAsText(file);
}

async function executeAdminBackupRestore() {
    if (!_adminPendingRestoreData || !_adminPendingRestoreData.collections) return;
    const overwrite = Boolean(document.getElementById('admRestoreOverwriteCb')?.checked);
    const modeLabel = overwrite ? 'OVERWRITE EXISTING + RESTORE MISSING' : 'RESTORE MISSING DOCS ONLY (SAFE)';
    if (!confirm(`Proceed with database restore?\n\nMode: ${modeLabel}`)) return;

    const btn = document.getElementById('btnExecAdminRestore');
    const statusBox = document.getElementById('adminBackupStatusBox');
    if (btn) { btn.disabled = true; btn.innerText = '⏳ Restoring...'; }

    try {
        const allowedCols = ['content', 'custom_topics', 'flashcards', 'settings'];
        let written = 0, skipped = 0;

        for (const colName of allowedCols) {
            const colMap = _adminPendingRestoreData.collections[colName];
            if (!colMap || typeof colMap !== 'object') continue;

            const existingIds = new Set();
            if (!overwrite) {
                const existSnap = await db.collection(colName).get();
                existSnap.forEach(d => existingIds.add(d.id));
            }

            const docIds = Object.keys(colMap).filter(id => !(colName === 'settings' && id === 'admin_auth'));
            const toWrite = [];
            docIds.forEach(id => {
                if (!overwrite && existingIds.has(id)) { skipped++; return; }
                toWrite.push({ id, data: _deserializeBackupValue(colMap[id]) });
            });

            for (let i = 0; i < toWrite.length; i += 350) {
                const batch = db.batch();
                toWrite.slice(i, i + 350).forEach(entry => {
                    batch.set(db.collection(colName).doc(entry.id), entry.data, { merge: false });
                });
                await batch.commit();
                written += Math.min(350, toWrite.length - i);
            }
        }

        if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
        _adminPendingRestoreData = null;
        document.getElementById('adminRestorePreviewBox').style.display = 'none';
        document.getElementById('adminRestoreFileInput').value = '';
        if (statusBox) {
            statusBox.innerHTML = `✅ <b style="color:#10b981;">Restore Complete!</b> Restored <b>${written}</b> doc(s), skipped <b>${skipped}</b> already-present doc(s). Run <b>⚡ Sync All Fast Caches Now</b> in Settings next.`;
        }
        showNotification(`♻️ Restored ${written} document(s) successfully!`);
    } catch (e) {
        showNotification('❌ Restore Error: ' + e.message);
    } finally {
        if (btn) { btn.disabled = false; btn.innerText = '🚀 Start Restore'; }
    }
}

// ==========================================
// PHASE 5.1: ADMIN BROADCAST STUDIO (settings/announcements)
// ==========================================
function initAdminBroadcastsTab() {
    loadAdminBroadcastsList();
}

async function loadAdminBroadcastsList() {
    const mount = document.getElementById('admin-broadcasts-list');
    if (!mount) return;
    mount.innerHTML = `<p style="color:#94a3b8; text-align:center; padding:14px;">Loading broadcasts...</p>`;
    try {
        const snap = await db.collection('settings').doc('announcements').get();
        const items = (snap.exists && Array.isArray(snap.data()?.items)) ? snap.data().items : [];
        if (!items.length) {
            mount.innerHTML = `<div style="text-align:center; padding:24px; color:#94a3b8; background:#0b0f19; border:1px dashed #334155; border-radius:10px;">No announcements published yet. Create your first broadcast above!</div>`;
            return;
        }
        const sorted = [...items].sort((a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0));
        mount.innerHTML = sorted.map(it => {
            const safeId = String(it.id || '').replace(/'/g, "\\'");
            const dateTxt = it.createdAtMs ? new Date(it.createdAtMs).toLocaleString() : '';
            return `
                <div style="background:#141824; border:1px solid #263147; border-left:4px solid #38bdf8; border-radius:10px; padding:12px 14px; margin-bottom:10px;">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; flex-wrap:wrap; margin-bottom:4px;">
                        <div style="font-size:14px; font-weight:900; color:#fff;">${window.escapeHtml(it.title || '')}</div>
                        <button type="button" onclick="deleteAdminBroadcast('${safeId}')" style="background:rgba(239,68,68,0.15); border:1px solid rgba(239,68,68,0.4); color:#f87171; padding:4px 9px; border-radius:6px; cursor:pointer; font-size:11px; font-weight:800;">🗑️ Delete</button>
                    </div>
                    ${it.body ? `<div style="font-size:12.5px; color:#cbd5e1; margin-bottom:6px; line-height:1.45;">${window.escapeHtml(it.body)}</div>` : ''}
                    <div style="font-size:11px; color:#94a3b8;">
                        Type: <b style="color:#38bdf8;">${window.escapeHtml(it.type || 'update')}</b>
                        ${it.ctaRoute ? ` • Button: <b style="color:#fdb813;">${window.escapeHtml(it.ctaLabel || 'Open')}</b> (${window.escapeHtml(it.ctaRoute)})` : ''}
                        • ${window.escapeHtml(dateTxt)}
                    </div>
                </div>
            `;
        }).join('');
    } catch (e) {
        mount.innerHTML = `<p style="color:var(--wrong-red); font-size:13px;">❌ ${window.escapeHtml(e.message)}</p>`;
    }
}

async function publishAdminBroadcast() {
    const title = String(document.getElementById('admBcTitle')?.value || '').trim();
    const body = String(document.getElementById('admBcBody')?.value || '').trim();
    const type = String(document.getElementById('admBcType')?.value || 'update').trim();
    const ctaLabel = String(document.getElementById('admBcCtaLabel')?.value || '').trim();
    const ctaRoute = String(document.getElementById('admBcCtaRoute')?.value || '').trim();

    if (!title) { showNotification('⚠️ Enter an announcement title first.'); return; }
    if (ctaRoute && !ctaRoute.startsWith('/') && !(typeof window.isSafeHttpUrl === 'function' && window.isSafeHttpUrl(ctaRoute))) {
        showNotification('⚠️ Button Route must start with / (e.g. /cbt or /neet-ug) or https://');
        return;
    }

    const btn = document.getElementById('btnPublishBroadcast');
    if (btn) { btn.disabled = true; btn.innerText = '⏳ Publishing...'; }

    try {
        const docRef = db.collection('settings').doc('announcements');
        const snap = await docRef.get();
        const existing = (snap.exists && Array.isArray(snap.data()?.items)) ? snap.data().items : [];
        const newItem = {
            id: 'bc_' + Date.now().toString(36),
            title,
            body,
            type,
            ctaLabel: ctaRoute ? (ctaLabel || 'Open Now →') : '',
            ctaRoute,
            createdAtMs: Date.now()
        };
        const updated = [newItem, ...existing].slice(0, 20);
        await docRef.set({
            items: updated,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        ['admBcTitle', 'admBcBody', 'admBcCtaLabel', 'admBcCtaRoute'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });
        sessionStorage.removeItem('mcqs_announcements_cache_v1');
        if (window.McqsNotifCenter) await window.McqsNotifCenter.refresh();
        showNotification('📢 Broadcast published live to all students!');
        loadAdminBroadcastsList();
    } catch (e) {
        showNotification('❌ Broadcast Error: ' + e.message);
    } finally {
        if (btn) { btn.disabled = false; btn.innerText = '🚀 Publish Announcement Now'; }
    }
}

async function deleteAdminBroadcast(bcId) {
    if (!confirm('Delete this announcement from the student Notification Bell?')) return;
    try {
        const docRef = db.collection('settings').doc('announcements');
        const snap = await docRef.get();
        const existing = (snap.exists && Array.isArray(snap.data()?.items)) ? snap.data().items : [];
        const updated = existing.filter(it => it && it.id !== bcId);
        await docRef.set({
            items: updated,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        sessionStorage.removeItem('mcqs_announcements_cache_v1');
        if (window.McqsNotifCenter) await window.McqsNotifCenter.refresh();
        showNotification('🗑️ Broadcast deleted.');
        loadAdminBroadcastsList();
    } catch (e) {
        showNotification('❌ ' + e.message);
    }
}

// ==========================================
// PHASE 5.3: SMART SEO SITEMAP & ROBOTS STUDIO (ZERO-404, THIN-CONTENT SAFE)
// ==========================================
function _seoEscapeXml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

function _seoGetCleanOrigin() {
    const raw = String(document.getElementById('admSeoSiteOrigin')?.value || (window.McqsRouter && window.McqsRouter.SITE_ORIGIN) || 'https://mcqsprep.web.app').trim();
    const normalized = raw.replace(/\/+$/, '');
    if (!/^https?:\/\/[a-z0-9.-]+/i.test(normalized)) {
        return 'https://mcqsprep.web.app';
    }
    try { localStorage.setItem('mcqs_seo_custom_origin_v1', normalized); } catch (e) {}
    return normalized;
}

function _seoBuildRobotsTxt(origin) {
    return [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /admin-panel',
        'Disallow: /quiz',
        'Disallow: /cbt',
        'Disallow: /revision',
        'Disallow: /offline',
        'Disallow: /reminders',
        'Disallow: /bookmarks',
        'Disallow: /diary',
        'Disallow: /mistakes',
        'Disallow: /syllabus',
        'Disallow: /planner',
        'Disallow: /progress',
        'Disallow: /daily-quiz-challenge',
        '',
        `Sitemap: ${origin}/sitemap.xml`,
        ''
    ].join('\n');
}

function _seoTriggerDownload(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function runAdminSeoStudioExport(fileType = 'sitemap', action = 'download') {
    const statusEl = document.getElementById('adminSitemapGenStatus');
    const setStatus = (html) => { if (statusEl) statusEl.innerHTML = html; };

    const origin = _seoGetCleanOrigin();
    const today = new Date().toISOString().slice(0, 10);

    // 1. Robots.txt Export
    if (fileType === 'robots') {
        const robotsTxt = _seoBuildRobotsTxt(origin);
        if (action === 'copy') {
            try {
                await navigator.clipboard.writeText(robotsTxt);
                setStatus(`✅ <b style="color:#10b981;">Copied fresh robots.txt</b> for <code>${window.escapeHtml(origin)}</code>. Paste into <code>robots.txt</code> on GitHub.`);
                showNotification('📋 robots.txt copied to clipboard!');
            } catch (e) {
                _seoTriggerDownload('robots.txt', robotsTxt, 'text/plain;charset=utf-8');
                showNotification('⬇️ Downloaded robots.txt');
            }
        } else {
            _seoTriggerDownload('robots.txt', robotsTxt, 'text/plain;charset=utf-8');
            setStatus(`✅ <b style="color:#10b981;">Downloaded robots.txt</b> for <code>${window.escapeHtml(origin)}</code>.`);
            showNotification('⬇️ robots.txt downloaded!');
        }
        return;
    }

    // 2. Smart Sitemap.xml Export
    const scope = String(document.getElementById('admSeoSitemapScope')?.value || 'priority');
    setStatus('⚙️ Scanning live syllabus tree &amp; building Google-ready sitemap.xml...');

    try {
        const deletedSet = new Set((typeof topicOverrides !== 'undefined' && topicOverrides?.deletedPaths) || []);
        const DIFF_LEAVES = new Set(['easy', 'medium', 'hard', 'mixed']);
        const urlEntries = new Map();

        const addEntry = (pathUrl, changefreq, priority, group) => {
            if (!pathUrl || !pathUrl.startsWith('/')) return;
            const cleanUrl = pathUrl === '/' ? '/' : pathUrl.replace(/\/+$/, '');
            const loc = `${origin}${cleanUrl === '/' ? '/' : cleanUrl}`;
            if (!urlEntries.has(loc)) {
                urlEntries.set(loc, { loc, lastmod: today, changefreq, priority, group });
            }
        };

        // A. Core High-Value Public Pages & Trust Pages
        addEntry('/', 'daily', '1.0', 'core');
        addEntry('/custom-setup', 'weekly', '0.85', 'core');
        addEntry('/flashcards', 'weekly', '0.85', 'core');
        addEntry('/formulas', 'weekly', '0.88', 'core');
        addEntry('/challenge', 'weekly', '0.85', 'core');
        addEntry('/live', 'daily', '0.90', 'core');
        addEntry('/neet-rank-predictor', 'weekly', '0.95', 'core');
        addEntry('/jee-percentile-predictor', 'weekly', '0.95', 'core');
        addEntry('/leaderboard', 'daily', '0.75', 'core');
        addEntry('/about', 'monthly', '0.60', 'trust');
        addEntry('/privacy-policy', 'monthly', '0.40', 'trust');
        addEntry('/terms', 'monthly', '0.40', 'trust');
        addEntry('/contact', 'monthly', '0.55', 'trust');

        // B. Per-Exam Public Leaderboards (skip Boards)
        const rootExams = typeof getMergedChildKeysAtPath === 'function'
            ? getMergedChildKeysAtPath([])
            : Object.keys(typeof appData !== 'undefined' ? appData : {}).filter(k => k !== 'Daily Quiz Challenge' && !deletedSet.has(k));

        rootExams.forEach(exKey => {
            const disp = typeof getTopicDisplayName === 'function' ? getTopicDisplayName([exKey], exKey) : exKey;
            if (/\bboards?\b/i.test(exKey) || /\bboards?\b/i.test(disp)) return;
            const boardUrl = window.McqsRouter && typeof window.McqsRouter.buildBoardUrl === 'function'
                ? window.McqsRouter.buildBoardUrl(exKey)
                : '';
            if (boardUrl) addEntry(boardUrl, 'daily', '0.70', 'core');
        });

        // C. Optional Live-Content Active Path Set (for 'active_only' mode)
        let activePathSet = null;
        if (scope === 'active_only') {
            setStatus('🔎 Scanning Firestore content collection for populated chapters &amp; PDFs...');
            activePathSet = new Set();
            const contentSnap = await db.collection('content').get();
            contentSnap.forEach(doc => {
                const p = String(doc.data()?.path || '').trim();
                if (!p) return;
                const parts = p.split(' > ').map(s => s.trim()).filter(Boolean);
                for (let i = 1; i <= parts.length; i++) {
                    activePathSet.add(parts.slice(0, i).join(' > '));
                }
            });
        }

        // D. Recursive Syllabus Tree Walk (Matches McqsRouter Slugs 100%)
        let skippedThinCount = 0;

        const walkTree = (pathArr) => {
            const children = typeof getMergedChildKeysAtPath === 'function' ? getMergedChildKeysAtPath(pathArr) : [];
            children.forEach(childKey => {
                const nextArr = [...pathArr, childKey];
                const fullPath = nextArr.join(' > ');
                if (deletedSet.has(fullPath)) return;
                if (nextArr[0] === 'Daily Quiz Challenge') return;

                const cleanLeaf = (typeof getTopicDisplayName === 'function'
                    ? getTopicDisplayName(nextArr, childKey)
                    : childKey).replace(/^\d+\.\s*/, '').trim().toLowerCase();

                // Never include thin Easy/Medium/Hard/Mixed quiz-leaf folders
                if (DIFF_LEAVES.has(cleanLeaf)) {
                    skippedThinCount++;
                    return;
                }

                // In 'priority' mode, skip empty individual State Board leaves under /board/class-X/state-boards/<state>
                const cleanUrl = window.McqsRouter && typeof window.McqsRouter.buildPathUrl === 'function'
                    ? window.McqsRouter.buildPathUrl(nextArr)
                    : '';
                if (scope === 'priority' && /^\/board\/class-\d+\/state-boards\/[^/]+$/i.test(cleanUrl)) {
                    skippedThinCount++;
                    return;
                }

                // In 'active_only' mode, include root exams + only paths that have actual uploaded MCQs or PDFs
                if (scope === 'active_only' && nextArr.length > 1 && activePathSet && !activePathSet.has(fullPath)) {
                    skippedThinCount++;
                    return;
                }

                const depth = nextArr.length;
                const priority = depth === 1 ? '0.95' : (depth === 2 ? '0.88' : (depth === 3 ? '0.80' : '0.72'));
                const freq = depth <= 2 ? 'daily' : 'weekly';
                if (cleanUrl && cleanUrl !== '/') {
                    addEntry(cleanUrl, freq, priority, 'syllabus');
                }

                if (depth < 5) walkTree(nextArr);
            });
        };

        walkTree([]);

        // E. Serialize Valid Sitemap 0.9 XML
        const entriesArr = Array.from(urlEntries.values());
        const xmlLines = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        ];
        entriesArr.forEach(e => {
            xmlLines.push(
                '  <url>',
                `    <loc>${_seoEscapeXml(e.loc)}</loc>`,
                `    <lastmod>${e.lastmod}</lastmod>`,
                `    <changefreq>${e.changefreq}</changefreq>`,
                `    <priority>${e.priority}</priority>`,
                '  </url>'
            );
        });
        xmlLines.push('</urlset>', '');
        const xmlOutput = xmlLines.join('\n');

        const coreCnt = entriesArr.filter(e => e.group === 'core' || e.group === 'trust').length;
        const sylCnt = entriesArr.filter(e => e.group === 'syllabus').length;

        if (action === 'copy') {
            try {
                await navigator.clipboard.writeText(xmlOutput);
                showNotification(`📋 Copied sitemap.xml (${entriesArr.length} URLs)!`);
            } catch (copyErr) {
                _seoTriggerDownload('sitemap.xml', xmlOutput, 'application/xml;charset=utf-8');
                showNotification(`⬇️ Downloaded sitemap.xml (${entriesArr.length} URLs)`);
            }
        } else {
            _seoTriggerDownload('sitemap.xml', xmlOutput, 'application/xml;charset=utf-8');
            showNotification(`⬇️ Downloaded sitemap.xml (${entriesArr.length} URLs)!`);
        }

        setStatus(
            `✅ <b style="color:#10b981;">Generated sitemap.xml (${entriesArr.length} Clean URLs)</b> • Date: <b>${today}</b><br>` +
            `• Domain: <code>${window.escapeHtml(origin)}</code> • Mode: <b>${window.escapeHtml(scope)}</b><br>` +
            `• Breakdown: <b>${coreCnt}</b> Core/Trust/Leaderboard pages + <b>${sylCnt}</b> Exam/Chapter pages (Skipped <b>${skippedThinCount}</b> thin/empty leaves)<br>` +
            `👉 Replace <code>sitemap.xml</code> in GitHub, push, then click <b>Submit</b> in Google Search Console.`
        );
    } catch (err) {
        setStatus(`❌ <span style="color:#ef4444;">Sitemap Error: ${window.escapeHtml(err.message)}</span>`);
        showNotification('❌ Sitemap generation failed: ' + err.message);
    }
}

// ==========================================
// PHASE 7.1: ADMIN SYLLABUS PRIORITY A/B/C WEIGHTAGE MANAGER
// ==========================================
let adminSylPrioExam = '';
let adminSylPrioSubj = 'ALL';
let adminSylPrioDraft = {};
let adminSylPrioDirty = false;

async function initAdminSyllabusPriorityTab() {
    if (window.McqsSyllabusPriority && typeof window.McqsSyllabusPriority.fetchFromCloud === 'function') {
        await window.McqsSyllabusPriority.fetchFromCloud(true);
    }
    adminSylPrioDraft = JSON.parse(JSON.stringify((window.McqsSyllabusPriority && window.McqsSyllabusPriority.getMap()) || {}));
    adminSylPrioDirty = false;

    const exams = getMergedChildKeysAtPath([]);
    if (!adminSylPrioExam || !exams.includes(adminSylPrioExam)) {
        adminSylPrioExam = exams[0] || '';
        adminSylPrioSubj = 'ALL';
    }
    const exSel = document.getElementById('admSylExamSelect');
    if (exSel) {
        exSel.innerHTML = exams.map(k => `<option value="${k.replace(/"/g, '&quot;')}" ${k === adminSylPrioExam ? 'selected' : ''}>${k.replace(/^\d+\.\s*/, '')}</option>`).join('');
    }
    renderAdminSyllabusPriorityList();
}

function setAdminChapterPriorityTier(encodedPath, tier) {
    const fullPath = decodeURIComponent(encodedPath);
    if (!tier) {
        delete adminSylPrioDraft[fullPath];
    } else {
        const prev = adminSylPrioDraft[fullPath] || {};
        adminSylPrioDraft[fullPath] = { tier, note: prev.note || '' };
    }
    adminSylPrioDirty = true;
    renderAdminSyllabusPriorityList();
}

function setAdminChapterPriorityNote(encodedPath, noteVal) {
    const fullPath = decodeURIComponent(encodedPath);
    const cleaned = String(noteVal || '').trim().slice(0, 32);
    if (!adminSylPrioDraft[fullPath]) {
        if (!cleaned) return;
        adminSylPrioDraft[fullPath] = { tier: 'B', note: cleaned };
    } else {
        adminSylPrioDraft[fullPath].note = cleaned;
    }
    adminSylPrioDirty = true;
}

function autoTagHighWeightagePresetForExam() {
    if (!adminSylPrioExam || typeof buildCwCatalogForExam !== 'function') return;
    const catalog = buildCwCatalogForExam(adminSylPrioExam, true);

    const PRIO_A_RE = /genetics|inheritance|molecular basis|biotechnology|human reproduction|cell cycle|cell the unit|photosynthesis|plant growth|body fluids|neural control|chemical coordination|breathing|electrostatics|electric charges|current electricity|moving charges|ray optics|semiconductor|modern physics|atoms|nuclei|chemical bonding|coordination compounds|equilibrium|thermodynamics|electrochemistry|aldehydes|ketones|goc|organic chemistry some basic|hydrocarbons|matrices|determinants|vectors|three dimensional|3d geometry|integrals|differential equations|sequences and series|modern india|polity|constitution/i;
    const PRIO_B_RE = /plant kingdom|animal kingdom|morphology|anatomy|biological classification|evolution|human health|ecosystem|biodiversity|locomotion|excretory|laws of motion|rotational|gravitation|work energy|oscillations|waves|wave optics|electromagnetic|alternating current|solutions|chemical kinetics|d and f block|p block|haloalkanes|alcohols|amines|biomolecules|atomic structure|mole concept|probability|conic|straight lines|limits|continuity|derivatives|binomial|permutations|ancient india|medieval india|geography|economics/i;

    let taggedCount = 0;
    catalog.forEach(s => {
        const chaps = (Array.isArray(s.chapters) && s.chapters.length) ? s.chapters : [{ label: s.label, fullPath: s.fullPath }];
        chaps.forEach(ch => {
            const lbl = String(ch.label || '');
            if (PRIO_A_RE.test(lbl)) {
                adminSylPrioDraft[ch.fullPath] = { tier: 'A', note: adminSylPrioDraft[ch.fullPath]?.note || 'High Yield' };
                taggedCount++;
            } else if (PRIO_B_RE.test(lbl)) {
                adminSylPrioDraft[ch.fullPath] = { tier: 'B', note: adminSylPrioDraft[ch.fullPath]?.note || 'Med Yield' };
                taggedCount++;
            } else if (!adminSylPrioDraft[ch.fullPath]) {
                adminSylPrioDraft[ch.fullPath] = { tier: 'C', note: '' };
                taggedCount++;
            }
        });
    });

    adminSylPrioDirty = true;
    renderAdminSyllabusPriorityList();
    showNotification(`⚡ Auto-tagged ${taggedCount} chapters! Review & click 💾 Save Priority Matrix.`);
}

async function saveAdminSyllabusPrioritiesToCloud() {
    const btn = document.getElementById('btnSaveAdminSylPriorities');
    if (btn) { btn.disabled = true; btn.innerText = '💾 Saving...'; }
    try {
        await db.collection('settings').doc('syllabus_priority_config').set({
            priorities: adminSylPrioDraft,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        if (window.McqsSyllabusPriority) window.McqsSyllabusPriority.setMap(adminSylPrioDraft);
        adminSylPrioDirty = false;
        showNotification('✅ Syllabus Priority A/B/C Matrix saved live!');
        renderAdminSyllabusPriorityList();
    } catch (e) {
        showNotification('❌ Save Error: ' + e.message);
    } finally {
        if (btn) { btn.disabled = false; btn.innerText = '💾 Save Priority Matrix'; }
    }
}

function renderAdminSyllabusPriorityList() {
    const mount = document.getElementById('admin-syl-priority-list');
    const subjSel = document.getElementById('admSylSubjSelect');
    const sumBar = document.getElementById('admSylPrioSummaryBar');
    if (!mount || !adminSylPrioExam) return;

    const catalog = typeof buildCwCatalogForExam === 'function' ? buildCwCatalogForExam(adminSylPrioExam, true) : [];
    if (subjSel) {
        const subjOpts = [`<option value="ALL" ${adminSylPrioSubj === 'ALL' ? 'selected' : ''}>All Subjects (${catalog.length})</option>`]
            .concat(catalog.map(s => `<option value="${s.fullPath.replace(/"/g, '&quot;')}" ${adminSylPrioSubj === s.fullPath ? 'selected' : ''}>${window.escapeHtml(s.label)}</option>`));
        subjSel.innerHTML = subjOpts.join('');
    }

    const q = String(document.getElementById('admSylSearchInput')?.value || '').trim().toLowerCase();
    const rows = [];
    let cA = 0, cB = 0, cC = 0, totalCh = 0;

    catalog.forEach(s => {
        const chaps = (Array.isArray(s.chapters) && s.chapters.length) ? s.chapters : [{ label: `All ${s.label}`, fullPath: s.fullPath }];
        chaps.forEach(ch => {
            totalCh++;
            const cur = adminSylPrioDraft[ch.fullPath];
            if (cur?.tier === 'A') cA++;
            else if (cur?.tier === 'B') cB++;
            else if (cur?.tier === 'C') cC++;

            if (adminSylPrioSubj !== 'ALL' && s.fullPath !== adminSylPrioSubj) return;
            if (q && !`${ch.label} ${s.label}`.toLowerCase().includes(q)) return;
            rows.push({ subjLabel: s.label, label: ch.label, fullPath: ch.fullPath, cur });
        });
    });

    if (sumBar) {
        sumBar.innerHTML = `
            <div><b>${totalCh}</b> Chapters in ${window.escapeHtml(adminSylPrioExam)} &nbsp;•&nbsp; <span style="color:#f87171;">🔥 A: ${cA}</span> &nbsp;•&nbsp; <span style="color:#fbbf24;">⚡ B: ${cB}</span> &nbsp;•&nbsp; <span style="color:#38bdf8;">📌 C: ${cC}</span></div>
            <div style="color:${adminSylPrioDirty ? '#fdb813' : '#10b981'}; font-weight:800;">${adminSylPrioDirty ? '● Unsaved Changes — Click Save Above' : '✓ Synced Live'}</div>
        `;
    }

    if (!rows.length) {
        mount.innerHTML = `<div style="text-align:center; padding:26px; color:#888; border:1px dashed #334155; border-radius:10px;">No chapters found for this filter.</div>`;
        return;
    }

    mount.innerHTML = rows.map(r => {
        const encP = encodeURIComponent(r.fullPath);
        const tier = r.cur?.tier || '';
        const note = r.cur?.note || '';
        const btnStyle = (t, col, bg) => `padding:5px 11px; border-radius:8px; font-size:11.5px; font-weight:900; cursor:pointer; border:1.5px solid ${tier === t ? col : '#334155'}; background:${tier === t ? bg : '#0f172a'}; color:${tier === t ? col : '#94a3b8'};`;

        return `
            <div style="background:#141824; border:1px solid #263147; border-radius:10px; padding:10px 13px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                <div style="min-width:200px; flex:1;">
                    <div style="font-size:10.5px; color:#94a3b8; font-weight:700;">${window.escapeHtml(r.subjLabel)}</div>
                    <div style="font-size:13.5px; font-weight:800; color:#fff;">${window.escapeHtml(r.label)}</div>
                </div>
                <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                    <button type="button" style="${btnStyle('A', '#ef4444', 'rgba(239,68,68,0.18)')}" onclick="setAdminChapterPriorityTier('${encP}', 'A')">🔥 A</button>
                    <button type="button" style="${btnStyle('B', '#f59e0b', 'rgba(245,158,11,0.18)')}" onclick="setAdminChapterPriorityTier('${encP}', 'B')">⚡ B</button>
                    <button type="button" style="${btnStyle('C', '#38bdf8', 'rgba(56,189,248,0.18)')}" onclick="setAdminChapterPriorityTier('${encP}', 'C')">📌 C</button>
                    <button type="button" style="${btnStyle('', '#cbd5e1', 'rgba(148,163,184,0.15)')}" onclick="setAdminChapterPriorityTier('${encP}', '')" title="Clear Priority">—</button>
                    <input type="text" value="${window.escapeHtml(note)}" placeholder="e.g. 3–4 Qs/yr" maxlength="32" oninput="setAdminChapterPriorityNote('${encP}', this.value)" style="width:125px; padding:5px 9px; border-radius:8px; border:1px solid #334155; background:#090d17; color:#fff; font-size:11.5px; margin:0;">
                </div>
            </div>
        `;
    }).join('');
}

// ==========================================
// PHASE 7.3: ADMIN CHAPTER FORMULA & CHEAT-SHEET STUDIO LOGIC
// ==========================================
let adminFmPickPath = [];
let adminFmDraftCards = [];
let adminFmEditingIdx = -1;
let adminFmDirty = false;

async function initAdminFormulaSheetsTab() {
    if (window.McqsFormulaHub && typeof window.McqsFormulaHub.fetchIndex === 'function') {
        await window.McqsFormulaHub.fetchIndex(true);
    }
    _buildAdminFormulaPathSelectors();
    if (adminFmPickPath.length > 0) await _loadAdminFormulaSheetForActivePath();
}

function _buildAdminFormulaPathSelectors() {
    const box = document.getElementById('admin-formula-path-selectors');
    if (!box) return;
    let html = '';
    for (let i = 0; i <= adminFmPickPath.length; i++) {
        const keys = getMergedChildKeysAtPath(adminFmPickPath.slice(0, i))
            .filter(k => !['easy', 'medium', 'hard', 'mixed'].includes(k.replace(/^\d+\.\s*/, '').trim().toLowerCase()));
        if (!keys.length) break;
        html += `<select class="input-field" style="flex:1; min-width:165px; margin-bottom:0;" onchange="handleAdminFormulaPathChange(event, ${i})">`;
        html += `<option value="" ${!adminFmPickPath[i] ? 'selected' : ''}>${i === 0 ? '-- Select Exam --' : '-- Stop Here / Select Subtopic --'}</option>`;
        keys.forEach(k => {
            html += `<option value="${k.replace(/"/g, '&quot;')}" ${adminFmPickPath[i] === k ? 'selected' : ''}>${k}</option>`;
        });
        html += `</select>`;
        if (!adminFmPickPath[i]) break;
    }
    box.innerHTML = html;

    const fullPath = adminFmPickPath.join(' > ');
    const txt = document.getElementById('admin-formula-path-text');
    if (txt) txt.innerText = fullPath || 'None selected';
    const ed = document.getElementById('admin-formula-editor-area');
    if (ed) ed.style.display = fullPath ? 'block' : 'none';
}

async function handleAdminFormulaPathChange(event, depth) {
    if (adminFmDirty && !confirm('You have unsaved formula card changes on this chapter. Switch anyway?')) {
        _buildAdminFormulaPathSelectors();
        return;
    }
    adminFmPickPath = adminFmPickPath.slice(0, depth);
    if (event.target.value !== '') adminFmPickPath.push(event.target.value);
    adminFmEditingIdx = -1;
    adminFmDirty = false;
    _buildAdminFormulaPathSelectors();
    await _loadAdminFormulaSheetForActivePath();
}

async function _loadAdminFormulaSheetForActivePath() {
    const fullPath = adminFmPickPath.join(' > ');
    if (!fullPath || !window.McqsFormulaHub) return;
    const examKey = adminFmPickPath[0];
    const sheets = await window.McqsFormulaHub.loadExamPack(examKey, true);
    const existing = sheets[fullPath];
    adminFmDraftCards = (existing && Array.isArray(existing.cards)) ? existing.cards.map(c => ({ ...c })) : [];
    adminFmDirty = false;
    adminFmEditingIdx = -1;
    renderAdminFormulaCardsList();
}

function updateAdminFormulaCardPreview() {
    const box = document.getElementById('admFmLivePreviewBox');
    const out = document.getElementById('admFmLivePreviewContent');
    if (!box || !out) return;
    const title = (document.getElementById('admFmCardTitle')?.value || '').trim();
    const body = (document.getElementById('admFmCardBody')?.value || '').trim();
    if (!title && !body) { box.style.display = 'none'; return; }
    box.style.display = 'block';
    out.innerHTML = `
        <div style="font-weight:900; color:#fdb813; margin-bottom:4px;">${window.escapeHtml(title)}</div>
        <div>${formatMultilineTextToHtml(body)}</div>
    `;
    if (typeof renderMathInElement === 'function') {
        renderMathInElement(out, {
            delimiters: [
                { left: '$$', right: '$$', display: true },
                { left: '$', right: '$', display: false },
                { left: '\\(', right: '\\)', display: false },
                { left: '\\[', right: '\\]', display: true }
            ],
            throwOnError: false
        });
    }
}

function addOrUpdateAdminFormulaCard() {
    const title = (document.getElementById('admFmCardTitle')?.value || '').trim();
    const bodyRaw = (document.getElementById('admFmCardBody')?.value || '').trim();
    const tag = (document.getElementById('admFmCardTag')?.value || 'formula').trim();
    if (!title || !bodyRaw) return showNotification('⚠️ Enter both Card Title and Formula/Content.');

    const cardObj = {
        id: adminFmEditingIdx >= 0 && adminFmDraftCards[adminFmEditingIdx]?.id
            ? adminFmDraftCards[adminFmEditingIdx].id
            : ('fm_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5)),
        title,
        body: formatMultilineTextToHtml(bodyRaw),
        tag
    };

    if (adminFmEditingIdx >= 0) {
        adminFmDraftCards[adminFmEditingIdx] = cardObj;
        adminFmEditingIdx = -1;
    } else {
        adminFmDraftCards.push(cardObj);
    }

    adminFmDirty = true;
    cancelAdminFormulaCardEdit();
    renderAdminFormulaCardsList();
    showNotification('✅ Card added to draft — click 💾 Save Chapter Sheet Live when done!');
}

function editAdminFormulaCard(idx) {
    const c = adminFmDraftCards[idx];
    if (!c) return;
    adminFmEditingIdx = idx;
    document.getElementById('admFmCardTitle').value = c.title || '';
    document.getElementById('admFmCardBody').value = String(c.body || '').replace(/<br\s*\/?>/gi, '\n');
    document.getElementById('admFmCardTag').value = c.tag || 'formula';
    const addBtn = document.getElementById('btnAddFormulaCard');
    const canBtn = document.getElementById('btnCancelFormulaEdit');
    if (addBtn) addBtn.innerText = '💾 Update Card';
    if (canBtn) canBtn.style.display = 'inline-flex';
    updateAdminFormulaCardPreview();
}

function cancelAdminFormulaCardEdit() {
    adminFmEditingIdx = -1;
    const t = document.getElementById('admFmCardTitle');
    const b = document.getElementById('admFmCardBody');
    const addBtn = document.getElementById('btnAddFormulaCard');
    const canBtn = document.getElementById('btnCancelFormulaEdit');
    if (t) t.value = '';
    if (b) b.value = '';
    if (addBtn) addBtn.innerText = '➕ Add Card to Sheet';
    if (canBtn) canBtn.style.display = 'none';
    updateAdminFormulaCardPreview();
}

function moveAdminFormulaCard(idx, delta) {
    const next = idx + delta;
    if (next < 0 || next >= adminFmDraftCards.length) return;
    const [moved] = adminFmDraftCards.splice(idx, 1);
    adminFmDraftCards.splice(next, 0, moved);
    adminFmDirty = true;
    renderAdminFormulaCardsList();
}

function deleteAdminFormulaCard(idx) {
    adminFmDraftCards.splice(idx, 1);
    adminFmDirty = true;
    renderAdminFormulaCardsList();
}

function bulkAppendAdminFormulaCards() {
    const inp = document.getElementById('admFmBulkInput');
    const raw = (inp?.value || '').trim();
    if (!raw) return showNotification('⚠️ Paste at least one "Title || Formula" line.');
    const validTags = new Set(['formula', 'mnemonic', 'ncert', 'reaction', 'exception']);
    let added = 0;

    raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean).forEach(line => {
        const parts = line.split('||').map(s => s.trim());
        if (parts.length >= 2 && parts[0] && parts[1]) {
            const rawTag = (parts[2] || 'formula').toLowerCase();
            adminFmDraftCards.push({
                id: 'fm_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
                title: parts[0],
                body: formatMultilineTextToHtml(parts[1]),
                tag: validTags.has(rawTag) ? rawTag : 'formula'
            });
            added++;
        }
    });

    if (!added) return showNotification('⚠️ Use format: Title || Formula / Note || optional tag');
    if (inp) inp.value = '';
    adminFmDirty = true;
    renderAdminFormulaCardsList();
    showNotification(`📚 Added ${added} cards to draft! Click 💾 Save Chapter Sheet Live.`);
}

function renderAdminFormulaCardsList() {
    const mount = document.getElementById('admin-formula-cards-list');
    const cntEl = document.getElementById('admFmCardCountSpan');
    const dirtyEl = document.getElementById('admin-formula-dirty-badge');
    if (cntEl) cntEl.innerText = String(adminFmDraftCards.length);
    if (dirtyEl) {
        dirtyEl.style.color = adminFmDirty ? '#fdb813' : '#10b981';
        dirtyEl.innerText = adminFmDirty ? '● Unsaved Changes' : '✓ Synced Live';
    }
    if (!mount) return;

    if (!adminFmDraftCards.length) {
        mount.innerHTML = `<div style="text-align:center; padding:24px; color:#888; border:1px dashed #334155; border-radius:10px;">No formula cards in this chapter yet. Add single or bulk cards above!</div>`;
        return;
    }

    mount.innerHTML = adminFmDraftCards.map((c, idx) => {
        const tm = window.McqsFormulaHub ? window.McqsFormulaHub.getTagMeta(c.tag) : { icon: '📐', label: 'Formula', color: '#38bdf8', bg: 'rgba(56,189,248,0.15)', border: 'rgba(56,189,248,0.4)' };
        return `
            <div style="background:#141824; border:1px solid #263147; border-left:4px solid ${tm.color}; border-radius:10px; padding:11px 14px; margin-bottom:9px;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
                    <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                        <span style="font-size:10.5px; font-weight:900; padding:2px 8px; border-radius:999px; background:${tm.bg}; color:${tm.color}; border:1px solid ${tm.border};">${tm.icon} ${tm.label}</span>
                        <b style="color:#fff; font-size:14px;">#${idx + 1}. ${window.escapeHtml(c.title || '')}</b>
                    </div>
                    <div style="display:flex; gap:5px;">
                        <button type="button" onclick="moveAdminFormulaCard(${idx}, -1)" ${idx === 0 ? 'disabled' : ''} style="background:#1e293b; border:1px solid #334155; color:#fff; border-radius:6px; padding:3px 7px; cursor:pointer; font-size:11px;">↑</button>
                        <button type="button" onclick="moveAdminFormulaCard(${idx}, 1)" ${idx === adminFmDraftCards.length - 1 ? 'disabled' : ''} style="background:#1e293b; border:1px solid #334155; color:#fff; border-radius:6px; padding:3px 7px; cursor:pointer; font-size:11px;">↓</button>
                        <button type="button" onclick="editAdminFormulaCard(${idx})" style="background:rgba(56,189,248,0.15); border:1px solid rgba(56,189,248,0.4); color:#38bdf8; border-radius:6px; padding:3px 9px; cursor:pointer; font-size:11px; font-weight:700;">✏️ Edit</button>
                        <button type="button" onclick="deleteAdminFormulaCard(${idx})" style="background:rgba(239,68,68,0.15); border:1px solid rgba(239,68,68,0.4); color:#f87171; border-radius:6px; padding:3px 8px; cursor:pointer; font-size:11px; font-weight:700;">🗑️</button>
                    </div>
                </div>
                <div class="adm-fm-math" style="font-size:13.5px; color:#e2e8f0; line-height:1.6;">${window.sanitizeHtml(c.body || '')}</div>
            </div>
        `;
    }).join('');

    if (typeof renderMathInElement === 'function') {
        mount.querySelectorAll('.adm-fm-math').forEach(el => {
            renderMathInElement(el, {
                delimiters: [
                    { left: '$$', right: '$$', display: true },
                    { left: '$', right: '$', display: false },
                    { left: '\\(', right: '\\)', display: false },
                    { left: '\\[', right: '\\]', display: true }
                ],
                throwOnError: false
            });
        });
    }
}

async function saveAdminCurrentFormulaSheet() {
    const fullPath = adminFmPickPath.join(' > ');
    if (!fullPath || !window.McqsFormulaHub) return showNotification('⚠️ Select a chapter folder first.');
    const examKey = adminFmPickPath[0];
    const btn = document.getElementById('btnSaveAdminFormulaSheet');
    if (btn) { btn.disabled = true; btn.innerText = '💾 Saving...'; }

    try {
        const packDocId = window.McqsFormulaHub.getPackDocId(examKey);
        const [packSnap, idxSnap] = await Promise.all([
            db.collection('settings').doc(packDocId).get(),
            db.collection('settings').doc('formula_sheets_index').get()
        ]);

        const sheets = (packSnap.exists && packSnap.data()?.sheets) ? { ...packSnap.data().sheets } : {};
        const countsByPath = (idxSnap.exists && idxSnap.data()?.countsByPath) ? { ...idxSnap.data().countsByPath } : {};

        if (adminFmDraftCards.length > 0) {
            sheets[fullPath] = { path: fullPath, cards: adminFmDraftCards, updatedAtMs: Date.now() };
            countsByPath[fullPath] = adminFmDraftCards.length;
        } else {
            delete sheets[fullPath];
            delete countsByPath[fullPath];
        }

        await Promise.all([
            db.collection('settings').doc(packDocId).set({
                examKey,
                sheets,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }),
            db.collection('settings').doc('formula_sheets_index').set({
                countsByPath,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            })
        ]);

        window.McqsFormulaHub.setLocalExamPack(examKey, sheets);
        window.McqsFormulaHub.setLocalIndex(countsByPath);
        adminFmDirty = false;
        renderAdminFormulaCardsList();
        showNotification(`✅ Saved ${adminFmDraftCards.length} formula card(s) live for "${adminFmPickPath[adminFmPickPath.length - 1]}"!`);
    } catch (e) {
        showNotification('❌ Save Error: ' + e.message);
    } finally {
        if (btn) { btn.disabled = false; btn.innerText = '💾 Save Chapter Sheet Live'; }
    }
}

// ==========================================
// PHASE 8.2: ADMIN ALL-INDIA LIVE SUNDAY CBT SCHEDULER LOGIC
// ==========================================
function _getNextSunday2PmLocalIso() {
    const d = new Date();
    const daysToSun = (7 - d.getDay()) % 7 || 7;
    d.setDate(d.getDate() + daysToSun);
    d.setHours(14, 0, 0, 0);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function initAdminLiveAitsTab() {
    const exSel = document.getElementById('admAitsExam');
    const exams = getMergedChildKeysAtPath([]);
    if (exSel) {
        exSel.innerHTML = exams.map(k => `<option value="${k.replace(/"/g, '&quot;')}">${k.replace(/^\d+\.\s*/, '')}</option>`).join('');
    }
    const dtInp = document.getElementById('admAitsStartDt');
    if (dtInp && !dtInp.value) dtInp.value = _getNextSunday2PmLocalIso();
    syncAdminAitsPatternDefaults();
    loadAdminLiveAitsList();
}

function syncAdminAitsPatternDefaults() {
    const ex = String(document.getElementById('admAitsExam')?.value || '').toLowerCase();
    const qSel = document.getElementById('admAitsQCount');
    const durInp = document.getElementById('admAitsDuration');
    const markSel = document.getElementById('admAitsMarking');
    if (!qSel || !durInp || !markSel) return;
    if (ex.includes('neet')) {
        qSel.value = '180'; durInp.value = '180'; markSel.value = '4_1';
    } else if (ex.includes('jee')) {
        qSel.value = '75'; durInp.value = '180'; markSel.value = '4_1';
    } else {
        qSel.value = '60'; durInp.value = '60'; markSel.value = '1_0';
    }
}

async function publishAdminLiveAitsEvent() {
    const title = String(document.getElementById('admAitsTitle')?.value || '').trim();
    const examKey = String(document.getElementById('admAitsExam')?.value || '').trim();
    const startIso = String(document.getElementById('admAitsStartDt')?.value || '').trim();
    const targetQ = Math.max(5, parseInt(document.getElementById('admAitsQCount')?.value || '60', 10));
    const durationMin = Math.max(10, parseInt(document.getElementById('admAitsDuration')?.value || '180', 10));
    const bufferMin = Math.max(0, parseInt(document.getElementById('admAitsBuffer')?.value || '20', 10));
    const markingVal = String(document.getElementById('admAitsMarking')?.value || '4_1');
    const [posMark, negMark] = markingVal.split('_').map(Number);

    if (!title) return showNotification('⚠️ Enter an Event Title first.');
    if (!examKey) return showNotification('⚠️ Select an Exam Category.');
    const startTimeMs = new Date(startIso).getTime();
    if (!Number.isFinite(startTimeMs)) return showNotification('⚠️ Pick a valid Start Date & Time.');
    const endTimeMs = startTimeMs + (durationMin + bufferMin) * 60 * 1000;

    const btn = document.getElementById('btnPublishLiveAits');
    if (btn) { btn.disabled = true; btn.innerText = '⏳ Assembling National Paper...'; }

    try {
        let pool = typeof window.getFastExamPoolForTools === 'function'
            ? await window.getFastExamPoolForTools(examKey, 800)
            : [];
        if (!pool.length) {
            const snap = await db.collection('content')
                .where('path', '>=', examKey)
                .where('path', '<=', examKey + '\uf8ff')
                .limit(800)
                .get();
            snap.forEach(doc => {
                const d = doc.data();
                const isNum = d.questionType === 'numerical' && d.numericalAnswer !== undefined && String(d.numericalAnswer).trim() !== '';
                const hasOpts = Boolean(d.options && d.options.A && d.options.B);
                if ((!d.type || d.type === 'mcq') && !d.fileUrl && (d.question || d.imageUrl) && (hasOpts || isNum)) {
                    pool.push({ id: doc.id, ...d });
                }
            });
        }

        // Deduplicate & assign clean subject section
        const seen = new Set();
        const unique = [];
        const wrappers = new Set(['mcqs practice', 'mcq practice', 'mock test', 'practice paper', 'pyqs', 'pyq']);
        const diffs = new Set(['easy', 'medium', 'hard', 'mixed']);

        pool.forEach(q => {
            const sig = String(q.rawQuestionText || q.question || q.id).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 120);
            if (seen.has(sig)) return;
            seen.add(sig);
            const parts = String(q.path || '').split(' > ').map(s => s.replace(/^\d+\.\s*/, '').trim()).filter(Boolean);
            let sec = 'General';
            for (let i = 1; i < parts.length; i++) {
                if (!wrappers.has(parts[i].toLowerCase()) && !diffs.has(parts[i].toLowerCase())) {
                    sec = parts[i];
                    break;
                }
            }
            unique.push({ ...q, __sec: sec });
        });

        if (!unique.length) throw new Error(`No MCQs found under "${examKey}" yet.`);

        // Group by section and pick round-robin shuffled for balanced subject weightage
        const bySec = {};
        unique.forEach(q => {
            if (!bySec[q.__sec]) bySec[q.__sec] = [];
            bySec[q.__sec].push(q);
        });
        Object.keys(bySec).forEach(k => { bySec[k] = shuffleArrayNonSerial(bySec[k]); });

        const secKeys = Object.keys(bySec).sort();
        const picked = [];
        while (picked.length < targetQ) {
            let added = false;
            for (const sk of secKeys) {
                if (bySec[sk].length > 0 && picked.length < targetQ) {
                    picked.push(bySec[sk].pop());
                    added = true;
                }
            }
            if (!added) break;
        }

        // Sort picked by section so NTA section tabs stay organized
        picked.sort((a, b) => a.__sec.localeCompare(b.__sec));

        const compactQuestions = picked.map(q => ({
            id: q.id,
            section: q.__sec,
            path: q.path || examKey,
            questionType: q.questionType || 'mcq',
            question: String(q.question || '').slice(0, 1500),
            options: q.questionType === 'numerical' ? {} : {
                A: String(q.options?.A || '').slice(0, 380),
                B: String(q.options?.B || '').slice(0, 380),
                C: String(q.options?.C || '').slice(0, 380),
                D: String(q.options?.D || '').slice(0, 380)
            },
            correctAnswers: Array.isArray(q.correctAnswers) && q.correctAnswers.length ? q.correctAnswers : (q.correctAnswer ? [q.correctAnswer] : ['A']),
            numericalAnswer: q.numericalAnswer ?? null,
            numericalTolerance: Number(q.numericalTolerance) || 0,
            explanation: String(q.explanation || '').slice(0, 900),
            imageUrl: q.imageUrl || null,
            pyqTag: q.pyqTag || '',
            ncertRef: q.ncertRef || ''
        }));

        const examLabel = typeof getTopicDisplayName === 'function' ? getTopicDisplayName([examKey], examKey) : examKey.replace(/^\d+\.\s*/, '');
        const eventId = 'aits_' + Date.now().toString(36);

        await db.collection('live_events').doc(eventId).set({
            id: eventId,
            title,
            examKey,
            examLabel,
            startTimeMs,
            endTimeMs,
            durationMin,
            bufferMin,
            posMark,
            negMark,
            totalQuestions: compactQuestions.length,
            status: 'scheduled',
            questions: compactQuestions,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        document.getElementById('admAitsTitle').value = '';
        if (window.McqsLiveAitsBanner && typeof window.McqsLiveAitsBanner.refresh === 'function') {
            await window.McqsLiveAitsBanner.refresh();
        }
        showNotification(`🔴 Scheduled "${title}" (${compactQuestions.length} Qs) — Pre-Register Banner is LIVE!`);
        loadAdminLiveAitsList();
    } catch (e) {
        showNotification('❌ AITS Error: ' + e.message);
    } finally {
        if (btn) { btn.disabled = false; btn.innerText = '🚀 Assemble Paper & Schedule Live Event'; }
    }
}

async function loadAdminLiveAitsList() {
    const mount = document.getElementById('admin-live-aits-list');
    if (!mount) return;
    mount.innerHTML = `<p style="color:#94a3b8; text-align:center; padding:14px;">Loading scheduled events...</p>`;
    try {
        const snap = await db.collection('live_events').orderBy('startTimeMs', 'desc').limit(25).get();
        if (snap.empty) {
            mount.innerHTML = `<div style="text-align:center; padding:24px; color:#888; border:1px dashed #334155; border-radius:10px;">No live events scheduled yet. Create your first Sunday All-India Test above!</div>`;
            return;
        }

        const now = Date.now();
        const rows = [];
        for (const doc of snap.docs) {
            const d = doc.data();
            const [regSnap, subSnap] = await Promise.all([
                doc.ref.collection('registrations').limit(500).get().catch(() => ({ size: 0 })),
                doc.ref.collection('submissions').limit(500).get().catch(() => ({ size: 0 }))
            ]);
            rows.push({ id: doc.id, ...d, regCount: regSnap.size || 0, subCount: subSnap.size || 0 });
        }

        mount.innerHTML = rows.map(r => {
            const st = r.status === 'cancelled' ? 'CANCELLED' : (now < r.startTimeMs ? 'UPCOMING' : (now < r.endTimeMs ? 'LIVE NOW' : 'COMPLETED'));
            const col = st === 'LIVE NOW' ? '#ef4444' : (st === 'UPCOMING' ? '#fdb813' : (st === 'COMPLETED' ? '#10b981' : '#64748b'));
            const escId = r.id.replace(/'/g, "\\'");
            return `
                <div style="background:#141824; border:1px solid #263147; border-left:4px solid ${col}; border-radius:10px; padding:12px 14px; margin-bottom:10px;">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:8px; margin-bottom:5px;">
                        <div>
                            <span style="font-size:10.5px; font-weight:900; color:${col}; margin-right:6px;">● ${st}</span>
                            <b style="color:#fff; font-size:14.5px;">${window.escapeHtml(r.title)}</b>
                        </div>
                        <div style="display:flex; gap:6px;">
                            <button type="button" onclick="window.openLiveAits('${escId}')" style="background:rgba(56,189,248,0.15); border:1px solid rgba(56,189,248,0.4); color:#38bdf8; border-radius:6px; padding:4px 9px; font-size:11px; font-weight:800; cursor:pointer;">👁️ Open</button>
                            <button type="button" onclick="deleteAdminLiveAitsEvent('${escId}')" style="background:rgba(239,68,68,0.15); border:1px solid rgba(239,68,68,0.4); color:#f87171; border-radius:6px; padding:4px 9px; font-size:11px; font-weight:800; cursor:pointer;">🗑️ Delete</button>
                        </div>
                    </div>
                    <div style="font-size:12px; color:#94a3b8;">
                        ${window.escapeHtml(r.examLabel || r.examKey)} • <b>${r.totalQuestions} Qs</b> (${r.durationMin}m) •
                        🗓️ ${new Date(r.startTimeMs).toLocaleString()} → ${new Date(r.endTimeMs).toLocaleTimeString()} •
                        🔔 <b style="color:#fdb813;">${r.regCount}</b> Registered • 📝 <b style="color:#10b981;">${r.subCount}</b> Submitted
                    </div>
                </div>
            `;
        }).join('');
    } catch (e) {
        mount.innerHTML = `<p style="color:var(--wrong-red);">Error: ${window.escapeHtml(e.message)}</p>`;
    }
}

async function deleteAdminLiveAitsEvent(eventId) {
    if (!confirm('Delete this Live AITS event from the schedule?')) return;
    try {
        await db.collection('live_events').doc(eventId).delete();
        if (window.McqsLiveAitsBanner && typeof window.McqsLiveAitsBanner.refresh === 'function') {
            await window.McqsLiveAitsBanner.refresh();
        }
        showNotification('🗑️ Live event deleted.');
        loadAdminLiveAitsList();
    } catch (e) {
        showNotification('❌ ' + e.message);
    }
}