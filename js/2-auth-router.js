// ==========================================
// 2. DATA LOADING, UNIVERSAL PDF RENDERER & AUTHENTICATION
// ==========================================

function removePathFromAppData(fullPathStr) {
    let parts = (fullPathStr || "").split(' > ').filter(Boolean);
    if (parts.length === 0) return;
    let curr = appData;
    for (let i = 0; i < parts.length - 1; i++) {
        if (!curr[parts[i]] || typeof curr[parts[i]] !== 'object') return;
        curr = curr[parts[i]];
    }
    delete curr[parts[parts.length - 1]];
    delete customTopicTypes[fullPathStr];
}

function isPdfSectionPath(fullPathStr) {
    let lower = (fullPathStr || "").toLowerCase();
    return (
        lower.includes("ncert book") ||
        lower.includes("pyq") ||
        lower.includes("pdf") ||
        lower.includes("study material") ||
        lower.includes("handwritten note") ||
        lower.includes("syllabus")
    );
}

async function loadCustomTopics() {
    try {
        // 1. Load Topic Overrides (Deleted & Edited Paths)
        try {
            const overrideDoc = await db.collection("settings").doc("topic_overrides").get();
            if (overrideDoc.exists) {
                topicOverrides = overrideDoc.data() || { deletedPaths: [], editedPaths: {} };
                topicOverrides.deletedPaths = Array.isArray(topicOverrides.deletedPaths) ? topicOverrides.deletedPaths : [];
                topicOverrides.editedPaths = topicOverrides.editedPaths || {};
            }
        } catch (e) {
            console.warn("Could not load topic_overrides:", e);
        }

        // 2. Load Sidebar & Custom Practice Configurations
        try {
            const sbDoc = await db.collection("settings").doc("sidebar_config").get();
            if (sbDoc.exists && sbDoc.data()) {
                window.sidebarConfig = {
                    quickLinks: Array.isArray(sbDoc.data().quickLinks) ? sbDoc.data().quickLinks : [],
                    essentialPractice: Array.isArray(sbDoc.data().essentialPractice) ? sbDoc.data().essentialPractice : []
                };
            }
        } catch (e) {}

        try {
            const cpDoc = await db.collection("settings").doc("custom_practice_config").get();
            if (cpDoc.exists && cpDoc.data()) {
                window.customPracticeConfig = cpDoc.data();
            }
        } catch (e) {}

        try {
            const ssDoc = await db.collection("settings").doc("subtopic_search_config").get();
            if (ssDoc.exists && ssDoc.data()) {
                window.subtopicSearchConfig = {
                    enabledPaths: ssDoc.data().enabledPaths || {},
                    autoThreshold: ssDoc.data().autoThreshold !== undefined ? Number(ssDoc.data().autoThreshold) : 8
                };
                localStorage.setItem('mcqs_subtopic_search_cfg_v1', JSON.stringify(window.subtopicSearchConfig));
            }
        } catch (e) {}

        try {
            if (window.McqsSyllabusPriority && typeof window.McqsSyllabusPriority.fetchFromCloud === 'function') {
                await window.McqsSyllabusPriority.fetchFromCloud(false);
            }
            if (window.McqsFormulaHub && typeof window.McqsFormulaHub.fetchIndex === 'function') {
                await window.McqsFormulaHub.fetchIndex(false);
            }
        } catch (e) {}

        // Keep an untouched snapshot of built-in appData so live reloads after Admin edits stay 100% synced
        if (!window.__mcqsBaseAppDataSnapshot && typeof appData === 'object') {
            window.__mcqsBaseAppDataSnapshot = JSON.parse(JSON.stringify(appData));
        } else if (window.__mcqsBaseAppDataSnapshot && typeof appData === 'object') {
            Object.keys(appData).forEach(k => delete appData[k]);
            Object.assign(appData, JSON.parse(JSON.stringify(window.__mcqsBaseAppDataSnapshot)));
        }

        // 3. Reset customTopicTypes and apply Edited Paths
        customTopicTypes = {};
        if (topicOverrides && topicOverrides.editedPaths) {
            Object.keys(topicOverrides.editedPaths).forEach(pathKey => {
                customTopicTypes[pathKey] = {
                    ...topicOverrides.editedPaths[pathKey]
                };
            });
        }

        const deletedSet = new Set((topicOverrides && topicOverrides.deletedPaths) || []);

        // 4. Remove any deleted built-in paths from appData
        deletedSet.forEach(delPath => {
            let parts = delPath.split(" > ").filter(Boolean);
            if (parts.length === 1) {
                if (appData[parts[0]]) delete appData[parts[0]];
            } else if (parts.length > 1) {
                let curr = appData;
                for (let i = 0; i < parts.length - 1; i++) {
                    if (curr && typeof curr === 'object') curr = curr[parts[i]];
                }
                if (curr && typeof curr === 'object' && curr[parts[parts.length - 1]] !== undefined) {
                    delete curr[parts[parts.length - 1]];
                }
            }
        });

        // 5. Fetch all Custom Topics from Firestore (NO auto-deletion of General Knowledge!)
        const snapshot = await db.collection("custom_topics").orderBy("timestamp", "asc").get();
        let rawTopics = [];
        snapshot.forEach(doc => {
            const data = doc.data();
            if (data && data.name) {
                rawTopics.push({ id: doc.id, ...data });
            }
        });

        // Sort by depth so parent folders are always built before child subtopics
        rawTopics.sort((a, b) => {
            let dA = a.parentPath ? a.parentPath.split(" > ").length : 0;
            let dB = b.parentPath ? b.parentPath.split(" > ").length : 0;
            return dA - dB;
        });

        rawTopics.forEach(item => {
            let pPath = (item.parentPath || "").trim();
            let fullPath = pPath ? `${pPath} > ${item.name}` : item.name;
            if (deletedSet.has(fullPath)) return;

            let editedMeta = (topicOverrides.editedPaths && topicOverrides.editedPaths[fullPath]) || {};
            customTopicTypes[fullPath] = {
                type: editedMeta.type || item.type || "both",
                icon: editedMeta.icon || item.icon || null,
                displayName: editedMeta.displayName || item.name,
                docId: item.id
            };

            // Inject into appData tree
            let allSegments = fullPath.split(" > ").filter(Boolean);
            let curr = appData;
            for (let idx = 0; idx < allSegments.length; idx++) {
                let seg = allSegments[idx];
                let partialPath = allSegments.slice(0, idx + 1).join(" > ");
                if (deletedSet.has(partialPath)) break;
                if (curr[seg] === undefined || typeof curr[seg] !== "object" || Array.isArray(curr[seg])) {
                    curr[seg] = {};
                }
                curr = curr[seg];
            }
        });

        // 6. Dynamically sync Daily Quiz Challenge with active Root Exam Categories (No Board, No Difficulty Levels)
        appData["Daily Quiz Challenge"] = {};
        Object.keys(appData).forEach(rootExam => {
            if (rootExam === "Daily Quiz Challenge" || deletedSet.has(rootExam)) return;
            const metaName = (customTopicTypes[rootExam] && customTopicTypes[rootExam].displayName)
                || (topicOverrides && topicOverrides.editedPaths && topicOverrides.editedPaths[rootExam] && topicOverrides.editedPaths[rootExam].displayName)
                || rootExam;
            const cleanRootLower = String(metaName || rootExam).replace(/^\d+\.\s*/, '').trim().toLowerCase();
            if (/\bboards?\b/i.test(cleanRootLower) || /\bboards?\b/i.test(String(rootExam).toLowerCase())) return;
            appData["Daily Quiz Challenge"][rootExam] = [];
        });

        window.__mcqsTopicsLoaded = true;
        if (typeof updateSidebarLinks === "function") {
            updateSidebarLinks();
        }
    } catch (error) {
        console.error("Error loading custom topics:", error);
    }
}

// ==========================================
// UNIVERSAL PDF & STUDY MATERIAL RENDERER + IN-APP READER
// ==========================================
function openInAppMaterialViewer(encodedUrl, encodedTitle) {
    const fileUrl = decodeURIComponent(encodedUrl);
    if (typeof window.isSafeHttpUrl === 'function' && !window.isSafeHttpUrl(fileUrl)) {
        showNotification("❌ Blocked unsafe file link.");
        return;
    }
    const title = window.escapeHtml ? window.escapeHtml(decodeURIComponent(encodedTitle || "Study Material")) : decodeURIComponent(encodedTitle || "Study Material");
    let existingModal = document.getElementById('inAppPdfViewerModal');
    if (existingModal) existingModal.remove();

    const isImage = /\.(png|jpe?g|webp|gif|svg)(\?|$)/i.test(fileUrl);
    const isGoogleDrive = fileUrl.includes('drive.google.com');

    let viewerEmbedUrl = fileUrl;
    if (isGoogleDrive && fileUrl.includes('/view')) {
        viewerEmbedUrl = fileUrl.replace(/\/view.*$/, '/preview');
    } else if (!isImage && !isGoogleDrive) {
        viewerEmbedUrl = `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(fileUrl)}`;
    }

    const modal = document.createElement('div');
    modal.id = 'inAppPdfViewerModal';
    modal.style.cssText = 'position:fixed; inset:0; background:rgba(5,8,17,0.96); z-index:99999; display:flex; flex-direction:column; backdrop-filter:blur(12px);';
    modal.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:12px 18px; background:#0d1527; border-bottom:1px solid rgba(253,184,19,0.3); gap:10px; flex-wrap:wrap;">
            <div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">
                <span style="font-size:20px;">📄</span>
                <b style="color:#fff; font-size:15px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${title}</b>
            </div>
            <div style="display:flex; align-items:center; gap:10px;">
                <a href="${fileUrl}" target="_blank" rel="noopener noreferrer" class="btn-exam" style="background:rgba(56,189,248,0.15); color:#38bdf8; border:1px solid rgba(56,189,248,0.4); padding:6px 12px; font-size:12px; text-decoration:none; border-radius:8px; font-weight:700;">↗️ Open Direct</a>
                <a href="${fileUrl}" download target="_blank" rel="noopener noreferrer" class="btn-exam btn-yellow-glow" style="padding:6px 12px; font-size:12px; text-decoration:none; border-radius:8px;">⬇️ Download</a>
                <button onclick="document.getElementById('inAppPdfViewerModal').remove()" style="background:rgba(239,68,68,0.2); border:1px solid rgba(239,68,68,0.5); color:#ef4444; width:34px; height:34px; border-radius:8px; font-size:18px; font-weight:bold; cursor:pointer; display:flex; align-items:center; justify-content:center;">✕</button>
            </div>
        </div>
        <div style="flex:1; width:100%; position:relative; overflow:auto; display:flex; align-items:center; justify-content:center;">
            ${isImage
                ? `<img src="${fileUrl}" alt="${title}" style="max-width:96%; max-height:94%; object-fit:contain; border-radius:8px;">`
                : `<iframe src="${viewerEmbedUrl}" style="width:100%; height:100%; border:none; background:#111522;" allowfullscreen></iframe>`
            }
        </div>
    `;
    document.body.appendChild(modal);
}

let _pdfRenderToken = 0;
async function ensureUploadedPdfsVisible(pathArray) {
    if (!Array.isArray(pathArray) || pathArray.length === 0) return;
    const activeRoute = window.McqsRouter ? window.McqsRouter.getRoute() : null;
    if (activeRoute && activeRoute.type !== 'path') return;

    const myToken = ++_pdfRenderToken;
    const fullPath = pathArray.join(' > ');

    try {
        // Single-field query so Firestore NEVER requires a composite index
        const snap = await db.collection("content").where("path", "==", fullPath).get();
        if (myToken !== _pdfRenderToken) return;

        let materials = [];
        snap.forEach(doc => {
            let d = doc.data();
            if (d.type === 'material' || d.type === 'pdf' || Boolean(d.fileUrl)) {
                materials.push({ id: doc.id, ...d });
            }
        });

        if (materials.length === 0) return;

        // Sort cleanly by title (supports 01., 02. numbering) or newest timestamp
        materials.sort((a, b) => {
            let tA = (a.title || "").trim();
            let tB = (b.title || "").trim();
            return tA.localeCompare(tB, undefined, { numeric: true, sensitivity: 'base' });
        });

        const mc = document.getElementById('dynamic-content');
        if (!mc) return;

        // Check if js/3-ui-progress.js already rendered these exact PDF links
        const firstUrl = materials[0].fileUrl;
        if (firstUrl && mc.innerHTML.includes(firstUrl) && !mc.querySelector('#universal-pdf-materials-box')) {
            return;
        }

        // Remove any previous injected box before rendering fresh
        const oldBox = document.getElementById('universal-pdf-materials-box');
        if (oldBox) oldBox.remove();

        const cardsHtml = materials.map((item, idx) => {
            const rawUrl = String(item.fileUrl || '').trim();
            if (typeof window.isSafeHttpUrl === 'function' && !window.isSafeHttpUrl(rawUrl)) return '';
            const safeTitleRaw = (item.title || `Study Material ${idx + 1}`).replace(/^\d+\.\s*/, '');
            const safeTitleEsc = window.escapeHtml(safeTitleRaw);
            const displayHeadingEsc = window.escapeHtml(item.title || safeTitleRaw);
            const safeUrlEsc = window.escapeHtml(rawUrl);
            const leafLabelEsc = window.escapeHtml(typeof getTopicDisplayName === 'function' ? getTopicDisplayName(pathArray) : pathArray[pathArray.length - 1].replace(/^\d+\.\s*/, ''));
            let theme = typeof getAutoTopicTheme === 'function'
                ? getAutoTopicTheme(safeTitleRaw, '📄', idx)
                : { i: '📄', c: '#fdb813', bg: 'rgba(253,184,19,0.15)', border: 'rgba(253,184,19,0.55)', glow: 'rgba(253,184,19,0.22)' };

            return `
            <div style="background:var(--bg-elevated); border:1.5px solid ${theme.border}; border-left:5px solid ${theme.c}; box-shadow:var(--shadow-card); border-radius:14px; padding:18px 20px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:14px; transition:transform 0.2s ease;">
                <div style="display:flex; align-items:center; gap:14px; min-width:200px; flex:1;">
                    <div style="width:46px; height:46px; border-radius:12px; background:${theme.bg}; border:1px solid ${theme.border}; color:${theme.c}; display:flex; align-items:center; justify-content:center; font-size:22px; flex-shrink:0;">📄</div>
                    <div>
                        <div style="font-size:16px; font-weight:800; color:var(--text-primary); line-height:1.35;">${displayHeadingEsc}</div>
                        <div style="font-size:12px; color:var(--text-secondary); margin-top:4px;">📚 ${leafLabelEsc} • PDF / Study Material</div>
                    </div>
                </div>
                <div style="display:flex; gap:10px; flex-wrap:wrap;">
                    <button type="button" class="btn-exam btn-yellow-glow" data-mcqs-action="open-pdf" data-url="${safeUrlEsc}" data-title="${safeTitleEsc}" style="background:var(--primary-yellow); color:#000; border:none; padding:9px 18px; font-size:13px; border-radius:10px;">📖 Read PDF</button>
                    <a href="${safeUrlEsc}" target="_blank" rel="noopener noreferrer" class="btn-exam" style="background:var(--status-info-bg); color:var(--status-info); border:1px solid var(--status-info-border); padding:9px 16px; font-size:13px; border-radius:10px; text-decoration:none; font-weight:700; display:inline-flex; align-items:center; gap:6px;">⬇️ Download</a>
                </div>
            </div>`;
        }).join('');

        const sectionHtml = `
            <div id="universal-pdf-materials-box" class="card page-transition" style="margin-top:16px; border:1px solid var(--accent-border);">
                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--border-subtle); padding-bottom:14px; margin-bottom:18px; flex-wrap:wrap; gap:10px;">
                    <h3 style="margin:0; font-size:18px; color:var(--text-primary); display:flex; align-items:center; gap:10px;">
                        <span>📚</span> <span>${typeof getTopicDisplayName === 'function' ? getTopicDisplayName(pathArray) : pathArray[pathArray.length - 1].replace(/^\d+\.\s*/, '')} — PDFs & Study Materials</span>
                    </h3>
                    <span style="font-size:12px; background:var(--status-warning-bg); color:var(--status-warning); border:1px solid var(--status-warning-border); padding:4px 12px; border-radius:20px; font-weight:700;">${materials.length} Document${materials.length > 1 ? 's' : ''}</span>
                </div>
                <div style="display:flex; flex-direction:column; gap:14px;">
                    ${cardsHtml}
                </div>
            </div>
        `;

        // If #dynamic-content has subfolder tiles (.category-tile), append the PDFs right below them;
        // Otherwise (if it was showing an "empty folder" or wrong MCQ screen), replace with the clean PDF section!
        const hasSubfolderTiles = mc.querySelector('.category-tile') !== null;
        if (hasSubfolderTiles) {
            mc.insertAdjacentHTML('beforeend', sectionHtml);
        } else {
            mc.innerHTML = sectionHtml;
        }
    } catch (err) {
        console.error("PDF Material load error:", err);
    }
}

function showAuthModal() { 
    const modal = document.getElementById('authModal');
    if (modal) modal.style.display = 'flex'; 
}
function skipSignIn() { 
    sessionStorage.setItem('auth_skipped', 'true'); 
    const modal = document.getElementById('authModal');
    if (modal) modal.style.display = 'none'; 
}
function toggleProfileMenu() { 
    const menu = document.getElementById('profileMenu');
    if (menu) menu.classList.toggle('active'); 
}

window.addEventListener('click', function(e) { 
    const badge = document.getElementById('userBadge');
    const menu = document.getElementById('profileMenu');
    if (badge && menu && !badge.contains(e.target) && !menu.contains(e.target)) { 
        menu.classList.remove('active'); 
    } 
});

async function checkUserNotifications() {
    if (!currentUser) return;
    try {
        const snap = await db.collection("reported_mistakes")
            .where("studentId", "==", currentUser.uid)
            .get();
        
        let hasUnseen = false;
        snap.forEach(doc => {
            if (doc.data().seenByStudent === false) hasUnseen = true;
        });

        const profileDot = document.getElementById('profileNotifDot');
        const reportDot = document.getElementById('reportMenuDot');
        if (profileDot) profileDot.style.display = hasUnseen ? 'block' : 'none';
        if (reportDot) reportDot.style.display = hasUnseen ? 'inline' : 'none';
    } catch (e) {
        console.log("Notification check skipped:", e.message);
    }
}

let _resolveInitialAuth;
const initialAuthReadyPromise = new Promise((resolve) => {
    _resolveInitialAuth = resolve;
});
let _bootSequenceComplete = false;
let _lastAuthUid = undefined;

auth.onAuthStateChanged(async (user) => {
    let newUid = user ? user.uid : null;
    let authChangedAfterBoot = _bootSequenceComplete && (newUid !== _lastAuthUid);
    _lastAuthUid = newUid;

    currentUser = user; 
    window.currentUser = user;
    const badge = document.getElementById('userBadge'); 
    const loginNavBtn = document.getElementById('loginNavBtn');
    if (user) {
        const nameEl = document.getElementById('userNameDisplay');
        if (nameEl) nameEl.innerText = user.displayName ? user.displayName.split(" ")[0] : "User";
        if (user.photoURL) { 
            const photoEl = document.getElementById('userPhotoDisplay');
            if (photoEl) {
                photoEl.src = user.photoURL; 
                photoEl.style.display = 'block'; 
            }
        }
        if (badge) badge.style.display = 'flex'; 
        if (loginNavBtn) loginNavBtn.style.display = 'none'; 
        const authModal = document.getElementById('authModal');
        if (authModal) authModal.style.display = 'none';

        const cachedStreak = localStorage.getItem('mcqs_user_streak_' + user.uid);
        if (cachedStreak !== null) {
            const streakEl = document.getElementById('nav-streak-display');
            if (streakEl) streakEl.innerText = cachedStreak;
        }
        
        try {
            const doc = await db.collection("users").doc(user.uid).get();
            if (doc.exists) {
                let d = doc.data();
                if (d.currentStreak !== undefined) {
                    const streakEl = document.getElementById('nav-streak-display');
                    if (streakEl) streakEl.innerText = d.currentStreak;
                    localStorage.setItem('mcqs_user_streak_' + user.uid, String(d.currentStreak));
                }
                if (d.rating && typeof syncUserRatingUI === 'function') {
                    syncUserRatingUI(d.rating, d.feedback || '');
                }
                if (d.studyGoal && window.McqsOnboarding && typeof window.McqsOnboarding.syncFromCloud === 'function') {
                    window.McqsOnboarding.syncFromCloud(d.studyGoal);
                }
            }
           const _devInfo = typeof getVisitorDeviceInfo === 'function'
                ? getVisitorDeviceInfo()
                : { label: 'Web', deviceType: 'pc', isPwa: false, isMobile: false };
            const _userPatch = {
                displayName: user.displayName,
                email: user.email,
                photoURL: user.photoURL,
                lastDevice: _devInfo.label,
                lastDeviceType: _devInfo.deviceType,
                lastLogin: firebase.firestore.FieldValue.serverTimestamp()
            };
            if (_devInfo.isPwa) {
                _userPatch.installedPwa = _devInfo.isMobile ? 'Mobile App' : 'PC App';
            }
            db.collection("users").doc(user.uid).set(_userPatch, { merge: true }).catch(() => {});
            if (typeof trackSignedInVisitorAnalytics === 'function') {
                trackSignedInVisitorAnalytics(user.uid);
            }
        } catch (e) {}
        
        checkUserNotifications();
        if (typeof loadUserBookmarks === 'function') await loadUserBookmarks();
        if (window.McqsMistakeBook && typeof window.McqsMistakeBook.syncFromCloud === 'function') window.McqsMistakeBook.syncFromCloud();
        if (window.McqsStudyPlanner && typeof window.McqsStudyPlanner.syncFromCloud === 'function') window.McqsStudyPlanner.syncFromCloud();
        if (typeof window.verifyAndSyncAccurateDailyStreak === 'function') {
            window.verifyAndSyncAccurateDailyStreak();
        }
    } else {
        if (badge) badge.style.display = 'none'; 
        if (loginNavBtn) loginNavBtn.style.display = 'flex'; 
        const notifDot = document.getElementById('profileNotifDot');
        if (notifDot) notifDot.style.display = 'none';
        const streakEl = document.getElementById('nav-streak-display');
        if (streakEl) streakEl.innerText = "0";
        userBookmarks = [];
        if (typeof window.verifyAndSyncAccurateDailyStreak === 'function') {
            window.verifyAndSyncAccurateDailyStreak();
        }
        const isAdmRoute = window.McqsRouter ? window.McqsRouter.isAdmin() : (window.location.hash === '#/admin' || window.location.hash === '#/admin-panel');
        const isBot = window.McqsRouter && typeof window.McqsRouter.isSearchBot === 'function' && window.McqsRouter.isSearchBot();
        const isOnHome = window.McqsRouter ? window.McqsRouter.isHome() : (!window.location.pathname || window.location.pathname === '/');
        if (!isAdmRoute && !isBot && isOnHome && !sessionStorage.getItem('auth_skipped')) {
            const authModal = document.getElementById('authModal');
            if (authModal) authModal.style.display = 'flex';
        }
    } 

    if (_resolveInitialAuth) {
        _resolveInitialAuth();
        _resolveInitialAuth = null;
    }

    if (authChangedAfterBoot && dataLoaded) {
        handleRouting();
    }
});

 // ==========================================
// SITE VISITOR ANALYTICS TRACKER (ALL VISITORS: GUEST + SIGNED-IN, MOBILE + PC, PWA + WEB)
// ==========================================
function getLocalYMDForAnalytics(dateObj = new Date()) {
    const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function getVisitorDeviceInfo() {
    const ua = navigator.userAgent || '';
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua) || window.innerWidth <= 860;
    const isPwa = window.matchMedia('(display-mode: standalone)').matches ||
                  window.matchMedia('(display-mode: fullscreen)').matches ||
                  window.navigator.standalone === true ||
                  document.referrer.indexOf('android-app://') !== -1;

    const deviceType = isMobile ? 'mobile' : 'pc';
    const modeType = isPwa ? 'pwa' : 'web';
    const label = isMobile ? (isPwa ? 'Mobile PWA' : 'Mobile Web') : (isPwa ? 'PC PWA' : 'PC Web');
    return { isMobile, isPwa, deviceType, modeType, label };
}

async function trackPwaInstallation(triggerSource = 'standalone') {
    try {
        if (typeof db === 'undefined' || typeof firebase === 'undefined') return;
        const installedKey = 'mcqs_va_pwa_installed_v1';
        if (localStorage.getItem(installedKey)) return;

        const dev = getVisitorDeviceInfo();
        if (triggerSource === 'standalone' && !dev.isPwa) return;

        const todayYMD = getLocalYMDForAnalytics();
        const inc = firebase.firestore.FieldValue.increment(1);

        const overallPatch = {
            type: 'overall',
            installedTotal: inc,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        const dailyPatch = {
            date: todayYMD,
            type: 'daily',
            newInstalls: inc,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        if (dev.isMobile) {
            overallPatch.installedMobile = inc;
            dailyPatch.newMobileInstalls = inc;
        } else {
            overallPatch.installedPc = inc;
            dailyPatch.newPcInstalls = inc;
        }

        await Promise.all([
            db.collection('site_analytics').doc('overall').set(overallPatch, { merge: true }),
            db.collection('site_analytics').doc(`day_${todayYMD}`).set(dailyPatch, { merge: true })
        ]);

        localStorage.setItem(installedKey, dev.isMobile ? 'mobile' : 'pc');
    } catch (e) {}
}

if (!window._mcqsPwaInstallListenerBound) {
    window._mcqsPwaInstallListenerBound = true;
    window.addEventListener('appinstalled', () => {
        trackPwaInstallation('appinstalled_event');
    });
}

async function trackSiteVisitorAnalytics() {
    try {
        if (typeof db === 'undefined' || typeof firebase === 'undefined') return;
        if (window.McqsRouter && (window.McqsRouter.isAdmin() || (typeof window.McqsRouter.isSearchBot === 'function' && window.McqsRouter.isSearchBot()))) return;

        const todayYMD = getLocalYMDForAnalytics();
        const dev = getVisitorDeviceInfo();
        const inc = firebase.firestore.FieldValue.increment(1);

        // Count real installed PWA device once (covers existing installs & iOS standalone too)
        if (dev.isPwa) {
            trackPwaInstallation('standalone');
        }

        const sessKey = `mcqs_va_sess_${todayYMD}`;
        const dayKey = `mcqs_va_day_${todayYMD}`;
        const allTimeKey = 'mcqs_va_alltime_v1';

        const isNewSession = !sessionStorage.getItem(sessKey);
        const isNewDailyUnique = !localStorage.getItem(dayKey);
        const isNewAllTimeUnique = !localStorage.getItem(allTimeKey);

        if (!isNewSession && !isNewDailyUnique && !isNewAllTimeUnique) return;
        const dailyUpdate = {
            date: todayYMD,
            type: 'daily',
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        const overallUpdate = {
            type: 'overall',
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        if (isNewSession) {
            dailyUpdate.totalVisits = inc;
            overallUpdate.totalVisits = inc;
            if (dev.isMobile) { dailyUpdate.mobileVisits = inc; overallUpdate.mobileVisits = inc; }
            else { dailyUpdate.pcVisits = inc; overallUpdate.pcVisits = inc; }
            if (dev.isPwa) { dailyUpdate.pwaVisits = inc; overallUpdate.pwaVisits = inc; }
            else { dailyUpdate.webVisits = inc; overallUpdate.webVisits = inc; }
        }

        if (isNewDailyUnique) {
            dailyUpdate.uniqueVisitors = inc;
            if (dev.isMobile) {
                dailyUpdate.mobileVisitors = inc;
                if (dev.isPwa) dailyUpdate.mobilePwaVisitors = inc;
                else dailyUpdate.mobileWebVisitors = inc;
            } else {
                dailyUpdate.pcVisitors = inc;
                if (dev.isPwa) dailyUpdate.pcPwaVisitors = inc;
                else dailyUpdate.pcWebVisitors = inc;
            }
            if (dev.isPwa) dailyUpdate.pwaVisitors = inc;
            else dailyUpdate.webVisitors = inc;
        }

        if (isNewAllTimeUnique) {
            overallUpdate.uniqueVisitors = inc;
            if (dev.isMobile) {
                overallUpdate.mobileUnique = inc;
                if (dev.isPwa) overallUpdate.mobilePwaUnique = inc;
                else overallUpdate.mobileWebUnique = inc;
            } else {
                overallUpdate.pcUnique = inc;
                if (dev.isPwa) overallUpdate.pcPwaUnique = inc;
                else overallUpdate.pcWebUnique = inc;
            }
            if (dev.isPwa) overallUpdate.pwaUnique = inc;
            else overallUpdate.webUnique = inc;
        }

        const writes = [];
        if (isNewSession || isNewDailyUnique) {
            writes.push(db.collection('site_analytics').doc(`day_${todayYMD}`).set(dailyUpdate, { merge: true }));
        }
        if (isNewSession || isNewAllTimeUnique) {
            writes.push(db.collection('site_analytics').doc('overall').set(overallUpdate, { merge: true }));
        }

        await Promise.all(writes);
        if (isNewSession) sessionStorage.setItem(sessKey, '1');
        if (isNewDailyUnique) localStorage.setItem(dayKey, '1');
        if (isNewAllTimeUnique) localStorage.setItem(allTimeKey, '1');
    } catch (e) {
        // Fails silently if offline or blocked by privacy shields
    }
}

async function trackSignedInVisitorAnalytics(uid) {
    try {
        if (!uid || typeof db === 'undefined' || typeof firebase === 'undefined') return;
        if (window.McqsRouter && (window.McqsRouter.isAdmin() || (typeof window.McqsRouter.isSearchBot === 'function' && window.McqsRouter.isSearchBot()))) return;

        const todayYMD = getLocalYMDForAnalytics();
        const signDayKey = `mcqs_va_signin_${todayYMD}_${uid}`;
        if (localStorage.getItem(signDayKey)) return;

        const dev = getVisitorDeviceInfo();
        const inc = firebase.firestore.FieldValue.increment(1);

        const dailyPatch = {
            date: todayYMD,
            type: 'daily',
            signedInVisitors: inc,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        if (dev.isMobile) dailyPatch.signedInMobile = inc;
        else dailyPatch.signedInPc = inc;

        await Promise.all([
            db.collection('site_analytics').doc(`day_${todayYMD}`).set(dailyPatch, { merge: true }),
            db.collection('site_analytics').doc('overall').set({
                type: 'overall',
                signedInDailyLogins: inc,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true })
        ]);

        localStorage.setItem(signDayKey, '1');
    } catch (e) {}
}

async function initApp() {
    dataLoaded = true;
    if (window.McqsRouter) {
        window.McqsRouter.migrateLegacyHashIfPresent(true);
    }
    trackSiteVisitorAnalytics();

    handleRouting();

    await Promise.allSettled([
        loadCustomTopics(),
        typeof loadGlobalRating === 'function' ? loadGlobalRating() : Promise.resolve(),
        Promise.race([initialAuthReadyPromise, new Promise(r => setTimeout(r, 1400))])
    ]);

    if (window.McqsRouter) {
        window.McqsRouter.canonicalizeCurrentUrl();
    }
    _bootSequenceComplete = true;
    handleRouting();

    if (typeof window.markAppContentReady === 'function') {
        window.markAppContentReady();
    }
}

if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initApp);
} else {
    setTimeout(initApp, 0);
}

// Keep currentUser synced on automatic v13.4.0 ID token refreshes
if (typeof auth !== 'undefined' && typeof auth.onIdTokenChanged === 'function') {
    auth.onIdTokenChanged((user) => {
        if (user) {
            currentUser = user;
            window.currentUser = user;
        }
    });
}

// Non-blocking resolution for redirect-based Google Sign-In (mobile browsers / strict popup blockers)
if (typeof auth !== 'undefined' && typeof auth.getRedirectResult === 'function') {
    auth.getRedirectResult().catch((err) => {
        const ignored = ['auth/no-auth-event', 'auth/popup-closed-by-user', 'auth/cancelled-popup-request'];
        if (err && !ignored.includes(err.code)) {
            showNotification("❌ Sign-in Error: " + err.message);
        }
    });
}

let _googleSignInInFlight = false;
window.performGoogleSignIn = async function() {
    if (_googleSignInInFlight) return null;
    _googleSignInInFlight = true;
    try {
        const cred = await auth.signInWithPopup(provider);
        return cred ? cred.user : auth.currentUser;
    } catch (err) {
        const code = err?.code || '';
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
            return null;
        }
        if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
            showNotification("🔄 Redirecting to Google Sign-In...");
            await auth.signInWithRedirect(provider);
            return null;
        }
        showNotification("❌ Sign-in Error: " + (err?.message || 'Unable to sign in'));
        throw err;
    } finally {
        _googleSignInInFlight = false;
    }
};

function signInWithGoogle() {
    window.performGoogleSignIn().catch(() => {});
}

function signOut() {
    if (confirm("Are you sure you want to sign out?")) {
        auth.signOut().catch(err => showNotification("❌ Sign-out Error: " + err.message));
    }
}

// ==========================================
// 3. HISTORY API SEO ROUTER, DYNAMIC META TAGS & SIDEBAR RENDERER (MILESTONE 3.5)
// ==========================================
window.McqsRouter = (function() {
    const SITE_ORIGIN = 'https://mcqsprep.web.app';
    const DEFAULT_TITLE = 'MCQsPrep — Free NEET, JEE, Boards & GK Mock Test Platform';
    const DEFAULT_DESC = 'MCQsPrep is India’s free exam preparation platform for NEET-UG, JEE Main, Boards (Class 9–12) & GK. Practice chapter-wise MCQs, full-length custom mock tests, NCERT PDFs, PYQs, deep subject-wise analytics, All-India leaderboards, and 24/7 AI Tutor.';

    const RESERVED_ROOTS = new Set([
        'home', 'index.html', 'custom-setup', 'leaderboard',
        'progress', 'bookmarks', 'diary', 'mistakes', 'syllabus', 'planner', 'formulas', 'challenge', 'live', 'neet-rank-predictor', 'jee-percentile-predictor', 'quiz', 'cbt', 'revision', 'flashcards', 'offline', 'reminders',
        'about', 'privacy-policy', 'terms', 'contact', 'admin', 'admin-panel', 'path'
    ]);

    function slugifySegment(str) {
        const cleaned = String(str || '')
            .replace(/^\d+\.\s*/, '')
            .normalize('NFKD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/&/g, ' and ')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');
        return cleaned || encodeURIComponent(String(str || '').trim().toLowerCase());
    }

    function getDisplayLabel(pathArr, fallbackKey) {
        if (typeof getTopicDisplayName === 'function') {
            return getTopicDisplayName(pathArr, fallbackKey);
        }
        const pathStr = Array.isArray(pathArr) ? pathArr.join(' > ') : String(pathArr || '');
        const edited = (typeof topicOverrides !== 'undefined' && topicOverrides?.editedPaths?.[pathStr]) || null;
        const custom = (typeof customTopicTypes !== 'undefined' && customTopicTypes?.[pathStr]) || null;
        const raw = edited?.displayName || edited?.name || custom?.displayName || custom?.name || fallbackKey || '';
        return String(raw).replace(/^\d+\.\s*/, '').trim();
    }

    function getAvailableChildren(parentArr) {
        const deletedSet = new Set((typeof topicOverrides !== 'undefined' && topicOverrides?.deletedPaths) || []);
        const prefix = parentArr.join(' > ');
        const keys = new Set();

        let node = typeof appData !== 'undefined' ? appData : {};
        for (const seg of parentArr) {
            node = (node && typeof node === 'object') ? node[seg] : null;
        }
        if (node && typeof node === 'object' && !Array.isArray(node)) {
            Object.keys(node).forEach(k => {
                const full = prefix ? `${prefix} > ${k}` : k;
                if (!deletedSet.has(full)) keys.add(k);
            });
        }
        if (typeof customTopicTypes !== 'undefined') {
            const prefArrow = prefix ? `${prefix} > ` : '';
            Object.keys(customTopicTypes).forEach(dbKey => {
                if (deletedSet.has(dbKey)) return;
                if (!prefix) {
                    const root = dbKey.split(' > ')[0];
                    if (root && !deletedSet.has(root)) keys.add(root);
                } else if (dbKey.startsWith(prefArrow)) {
                    const nextSeg = dbKey.slice(prefArrow.length).split(' > ')[0];
                    const nextFull = `${prefix} > ${nextSeg}`;
                    if (nextSeg && !deletedSet.has(nextFull)) keys.add(nextSeg);
                }
            });
        }
        return Array.from(keys);
    }

    function matchCandidateKey(rawSeg, candidates, parentArr) {
        let decoded = rawSeg;
        try { decoded = decodeURIComponent(rawSeg); } catch (e) {}
        const decodedLower = decoded.trim().toLowerCase();
        const targetSlug = slugifySegment(decoded);

        // 1. Exact raw key or display name match
        for (const key of candidates) {
            const disp = getDisplayLabel([...parentArr, key], key);
            if (key.toLowerCase() === decodedLower || disp.toLowerCase() === decodedLower) {
                return key;
            }
        }
        // 2. Slug match against display name or raw key
        for (const key of candidates) {
            const disp = getDisplayLabel([...parentArr, key], key);
            if (slugifySegment(disp) === targetSlug || slugifySegment(key) === targetSlug) {
                return key;
            }
        }
        // 3. Root exam friendly aliases (e.g. /neet <-> /neet-ug, /boards <-> /board, /gk <-> /general-knowledge)
        if (parentArr.length === 0) {
            const aliasGroups = [
                ['neet', 'neet-ug'],
                ['jee', 'jee-main', 'iit-jee'],
                ['board', 'boards', 'board-exam'],
                ['gk', 'general-knowledge', 'general-studies']
            ];
            const group = aliasGroups.find(g => g.includes(targetSlug));
            if (group) {
                for (const key of candidates) {
                    const dispSlug = slugifySegment(getDisplayLabel([key], key));
                    const rawSlug = slugifySegment(key);
                    if (group.includes(dispSlug) || group.includes(rawSlug)) return key;
                }
            }
        }
        return null;
    }

    function resolveSlugSegmentsToPath(rawSegments) {
        const resolved = [];
        let allMatched = true;
        for (let i = 0; i < rawSegments.length; i++) {
            const candidates = getAvailableChildren(resolved);
            const hit = matchCandidateKey(rawSegments[i], candidates, resolved);
            if (hit) {
                resolved.push(hit);
            } else {
                allMatched = false;
                let fallback = rawSegments[i];
                try { fallback = decodeURIComponent(rawSegments[i]); } catch (e) {}
                resolved.push(fallback);
            }
        }
        return { pathArray: resolved, allMatched };
    }

    function resolveExamCategorySlug(rawSlug) {
        const roots = getAvailableChildren([]).filter(k => k !== 'Daily Quiz Challenge');
        const hit = matchCandidateKey(rawSlug, roots, []);
        if (hit) return hit;
        try { return decodeURIComponent(rawSlug); } catch (e) { return rawSlug; }
    }

    function buildPathUrl(pathArray) {
        if (!Array.isArray(pathArray) || pathArray.length === 0) return '/';
        const slugs = pathArray.map((seg, idx) => {
            const label = getDisplayLabel(pathArray.slice(0, idx + 1), seg);
            return slugifySegment(label || seg);
        }).filter(Boolean);
        return slugs.length ? ('/' + slugs.join('/')) : '/';
    }

    function buildBoardUrl(examKey) {
        if (!examKey) return '/leaderboard';
        const label = getDisplayLabel([examKey], examKey);
        return '/leaderboard/' + slugifySegment(label || examKey);
    }

    function buildProgressUrl(examKey) {
        if (!examKey) return '/progress';
        const label = getDisplayLabel([examKey], examKey);
        return '/progress/' + slugifySegment(label || examKey);
    }

    function legacyHashToCleanUrl(rawHashStr) {
        const clean = String(rawHashStr || '').replace(/^#\/?/, '').trim();
        if (!clean || clean === 'home') return '/';

        const parts = clean.split('/').filter(Boolean);
        const head = (parts[0] || '').toLowerCase();

        if (head === 'custom-setup') return '/custom-setup';
        if (head === 'leaderboard') return parts[1] ? buildBoardUrl(resolveExamCategorySlug(parts[1])) : '/leaderboard';
        if (head === 'board' && parts[1]) return buildBoardUrl(resolveExamCategorySlug(parts[1]));
        if (head === 'progress') return parts[1] ? buildProgressUrl(resolveExamCategorySlug(parts[1])) : '/progress';
        if (head === 'bookmarks') return '/bookmarks';
        if (head === 'diary') return '/diary';
        if (head === 'mistakes') return '/mistakes';
        if (head === 'syllabus') return '/syllabus';
        if (head === 'planner') return '/planner';
        if (head === 'formulas') return '/formulas';
        if (head === 'challenge') return parts[1] ? ('/challenge/' + encodeURIComponent(parts[1].toUpperCase())) : '/challenge';
        if (head === 'live') return parts[1] ? ('/live/' + encodeURIComponent(parts[1])) : '/live';
        if (head === 'neet-rank-predictor') return '/neet-rank-predictor';
        if (head === 'jee-percentile-predictor') return '/jee-percentile-predictor';
        if (head === 'quiz') return '/quiz';
        if (head === 'cbt') return '/cbt';
        if (head === 'revision') return '/revision';
        if (head === 'flashcards') return '/flashcards';
        if (head === 'offline') return '/offline';
        if (head === 'reminders') return '/reminders';
        if (head === 'about' || head === 'privacy-policy' || head === 'terms' || head === 'contact') return '/' + head;
        if (head === 'admin') return '/admin';
        if (head === 'admin-panel') return '/admin-panel';

        if (head === 'path') {
            const rawSegs = parts.slice(1);
            const { pathArray } = resolveSlugSegmentsToPath(rawSegs);
            return buildPathUrl(pathArray);
        }

        const { pathArray } = resolveSlugSegmentsToPath(parts);
        return buildPathUrl(pathArray);
    }

    function migrateLegacyHashIfPresent(useReplace = true) {
        const hash = window.location.hash || '';
        if (!hash.startsWith('#/')) {
            if (window.location.pathname === '/index.html') {
                try { history.replaceState(null, '', '/'); } catch (e) {}
            }
            return false;
        }
        const targetUrl = legacyHashToCleanUrl(hash);
        try {
            if (useReplace) history.replaceState(null, '', targetUrl);
            else history.pushState(null, '', targetUrl);
        } catch (e) {}
        return true;
    }

    function parseLocation() {
        if (window.location.hash && window.location.hash.startsWith('#/')) {
            migrateLegacyHashIfPresent(true);
        }
        const rawPath = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
        if (rawPath === '/' || rawPath.toLowerCase() === '/index.html') {
            return { type: 'home', key: 'home', segments: [] };
        }

        const segs = rawPath.replace(/^\/+/, '').split('/').filter(Boolean);
        const head = (segs[0] || '').toLowerCase();

        if (head === 'home') return { type: 'home', key: 'home', segments: [] };
        if (head === 'custom-setup') return { type: 'custom-setup', key: 'custom-setup', segments: segs };
        if (head === 'leaderboard') {
            if (segs[1]) {
                const cat = resolveExamCategorySlug(segs[1]);
                return { type: 'board', category: cat, key: 'board/' + encodeURIComponent(cat), segments: segs };
            }
            return { type: 'leaderboard', key: 'leaderboard', segments: segs };
        }
        if (head === 'progress') {
            if (segs[1]) {
                const cat = resolveExamCategorySlug(segs[1]);
                return { type: 'progress-detail', category: cat, key: 'progress/' + encodeURIComponent(cat), segments: segs };
            }
            return { type: 'progress', key: 'progress', segments: segs };
        }
        if (head === 'bookmarks') return { type: 'bookmarks', key: 'bookmarks', segments: segs };
        if (head === 'diary') return { type: 'diary', key: 'diary', segments: segs };
        if (head === 'mistakes') return { type: 'mistakes', key: 'mistakes', segments: segs };
        if (head === 'syllabus') return { type: 'syllabus', key: 'syllabus', segments: segs };
        if (head === 'planner') return { type: 'planner', key: 'planner', segments: segs };
        if (head === 'formulas') return { type: 'formulas', key: 'formulas', segments: segs };
        if (head === 'challenge') {
            const code = segs[1] ? String(segs[1]).trim().toUpperCase() : '';
            return { type: 'challenge', code, key: code ? ('challenge/' + code) : 'challenge', segments: segs };
        }
        if (head === 'live') {
            const eventId = segs[1] ? decodeURIComponent(segs[1]) : '';
            return { type: 'live', eventId, key: eventId ? ('live/' + encodeURIComponent(eventId)) : 'live', segments: segs };
        }
        if (head === 'neet-rank-predictor') return { type: 'predictor', tool: 'neet', key: 'neet-rank-predictor', segments: segs };
        if (head === 'jee-percentile-predictor') return { type: 'predictor', tool: 'jee', key: 'jee-percentile-predictor', segments: segs };
        if (head === 'quiz') return { type: 'quiz', key: 'quiz', segments: segs };
        if (head === 'cbt') return { type: 'cbt', key: 'cbt', segments: segs };
        if (head === 'revision') return { type: 'revision', key: 'revision', segments: segs };
        if (head === 'flashcards') return { type: 'flashcards', key: 'flashcards', segments: segs };
        if (head === 'offline') return { type: 'offline', key: 'offline', segments: segs };
        if (head === 'reminders') return { type: 'reminders', key: 'reminders', segments: segs };
        if (head === 'about' || head === 'privacy-policy' || head === 'terms' || head === 'contact') {
            return { type: 'trust', page: head, key: head, segments: segs };
        }
        if (head === 'admin') return { type: 'admin', key: 'admin', segments: segs };
        if (head === 'admin-panel') return { type: 'admin-panel', key: 'admin-panel', segments: segs };

        const topicSegs = head === 'path' ? segs.slice(1) : segs;
        if (!topicSegs.length) return { type: 'home', key: 'home', segments: [] };

        const { pathArray, allMatched } = resolveSlugSegmentsToPath(topicSegs);
        return {
            type: 'path',
            pathArray,
            allMatched,
            key: 'path/' + pathArray.map(encodeURIComponent).join('/'),
            segments: topicSegs
        };
    }

    function canonicalizeCurrentUrl() {
        const route = parseLocation();
        let ideal = null;
        if (route.type === 'home' && window.location.pathname !== '/') ideal = '/';
        else if (route.type === 'path' && route.allMatched && window.__mcqsTopicsLoaded) ideal = buildPathUrl(route.pathArray);
        else if (route.type === 'board' && window.__mcqsTopicsLoaded) ideal = buildBoardUrl(route.category);
        else if (route.type === 'progress-detail' && window.__mcqsTopicsLoaded) ideal = buildProgressUrl(route.category);

        if (ideal && window.location.pathname !== ideal) {
            try { history.replaceState(null, '', ideal); } catch (e) {}
        }
    }

    function setMetaTag(selector, attrName, attrVal, content) {
        let el = document.querySelector(selector);
        if (!el) {
            el = document.createElement('meta');
            el.setAttribute(attrName, attrVal);
            document.head.appendChild(el);
        }
        el.setAttribute('content', content);
    }

    function updateBreadcrumbJsonLd(items) {
        let script = document.getElementById('mcqs-dynamic-breadcrumb-ld');
        if (!items || items.length === 0) {
            if (script) script.remove();
            return;
        }
        if (!script) {
            script = document.createElement('script');
            script.id = 'mcqs-dynamic-breadcrumb-ld';
            script.type = 'application/ld+json';
            document.head.appendChild(script);
        }
        const list = {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            'itemListElement': items.map((it, idx) => ({
                '@type': 'ListItem',
                'position': idx + 1,
                'name': it.name,
                'item': it.url
            }))
        };
        script.textContent = JSON.stringify(list);
    }

    function updateSeoMeta(route) {
        let title = DEFAULT_TITLE;
        let desc = DEFAULT_DESC;
        let canonicalPath = '/';
        let robots = 'index, follow';
        let crumbs = [{ name: 'Home', url: SITE_ORIGIN + '/' }];

        if (route.type === 'path' && Array.isArray(route.pathArray) && route.pathArray.length > 0) {
            const useLiveCanonical = Boolean(window.__mcqsTopicsLoaded && route.allMatched);
            const dispNames = route.pathArray.map((seg, i) => {
                const rawDisp = getDisplayLabel(route.pathArray.slice(0, i + 1), seg);
                const urlSeg = route.segments && route.segments[i];
                if (!window.__mcqsTopicsLoaded && urlSeg && slugifySegment(rawDisp) !== slugifySegment(urlSeg)) {
                    return formatSlugFallback(urlSeg);
                }
                return (!route.allMatched && rawDisp === rawDisp.toLowerCase())
                    ? formatSlugFallback(rawDisp)
                    : rawDisp;
            });
            const leaf = dispNames[dispNames.length - 1];
            const rootExam = dispNames[0];
            const fullTrail = dispNames.join(' — ');
            canonicalPath = useLiveCanonical
                ? buildPathUrl(route.pathArray)
                : '/' + (route.segments || []).map(slugifySegment).filter(Boolean).join('/');

            if (dispNames.length === 1) {
                title = `${rootExam} Free MCQs, NCERT PDFs, PYQs & Mock Tests | MCQsPrep`;
                desc = `Prepare for ${rootExam} with free chapter-wise NCERT MCQs, previous year questions (PYQs), downloadable PDFs, full-length mock tests, and live performance analytics on MCQsPrep.`;
            } else {
                title = `${leaf} (${rootExam}) — Free Practice & Study Material | MCQsPrep`;
                desc = `Access ${fullTrail} on MCQsPrep. Practice free exam-level MCQs, NCERT books, PYQs, detailed step-by-step explanations, and speed-vs-accuracy diagnostics.`;
            }

            if (route.pathArray[0] === 'Daily Quiz Challenge' || (_bootSequenceComplete && window.__mcqsTopicsLoaded && !route.allMatched)) {
                robots = 'noindex, follow';
            }

            dispNames.forEach((name, idx) => {
                const crumbPath = useLiveCanonical
                    ? buildPathUrl(route.pathArray.slice(0, idx + 1))
                    : '/' + (route.segments || []).slice(0, idx + 1).map(slugifySegment).filter(Boolean).join('/');
                crumbs.push({
                    name,
                    url: SITE_ORIGIN + crumbPath
                });
            });
        } else if (route.type === 'custom-setup') {
            title = 'Custom Mock Test Builder (20–250 MCQs) | MCQsPrep';
            desc = 'Create free multi-subject and multi-chapter NEET, JEE, Boards & GK mock tests with Easy, Medium, Hard & Mixed difficulty tiers on MCQsPrep.';
            canonicalPath = '/custom-setup';
            crumbs.push({ name: 'Custom Mock Test Builder', url: SITE_ORIGIN + '/custom-setup' });
        } else if (route.type === 'leaderboard') {
            title = 'All-India Exam Leaderboards — NEET, JEE, Boards & GK | MCQsPrep';
            desc = 'Compare your All-India rank and cumulative accuracy across NEET-UG, JEE, Boards, and General Knowledge on MCQsPrep.';
            canonicalPath = '/leaderboard';
            crumbs.push({ name: 'Leaderboards', url: SITE_ORIGIN + '/leaderboard' });
        } else if (route.type === 'board') {
            const catDisp = getDisplayLabel([route.category], route.category);
            title = `${catDisp} All-India Leaderboard | MCQsPrep`;
            desc = `View top performers and national rankings for ${catDisp} on MCQsPrep.`;
            canonicalPath = buildBoardUrl(route.category);
            crumbs.push({ name: 'Leaderboards', url: SITE_ORIGIN + '/leaderboard' });
            crumbs.push({ name: `${catDisp} Leaderboard`, url: SITE_ORIGIN + canonicalPath });
        } else if (route.type === 'progress' || route.type === 'progress-detail') {
            const catDisp = route.category ? getDisplayLabel([route.category], route.category) : '';
            title = catDisp ? `${catDisp} Performance Analytics | MCQsPrep` : 'Student Performance Analytics | MCQsPrep';
            canonicalPath = route.category ? buildProgressUrl(route.category) : '/progress';
            robots = 'noindex, nofollow';
            crumbs = [];
        } else if (route.type === 'bookmarks') {
            title = 'My Saved Bookmarks | MCQsPrep';
            canonicalPath = '/bookmarks';
            robots = 'noindex, nofollow';
            crumbs = [];
        } else if (route.type === 'diary') {
            title = 'Personal Doubt Diary | MCQsPrep';
            canonicalPath = '/diary';
            robots = 'noindex, nofollow';
            crumbs = [];
        } else if (route.type === 'mistakes') {
            title = 'Mistake & Revision Notebook | MCQsPrep';
            canonicalPath = '/mistakes';
            robots = 'noindex, nofollow';
            crumbs = [];
        } else if (route.type === 'syllabus') {
            title = 'Interactive Syllabus Mastery & High-Weightage Matrix | MCQsPrep';
            canonicalPath = '/syllabus';
            robots = 'noindex, nofollow';
            crumbs = [];
        } else if (route.type === 'planner') {
            title = 'Daily Study Planner & Pomodoro Focus Timer | MCQsPrep';
            canonicalPath = '/planner';
            robots = 'noindex, nofollow';
            crumbs = [];
        } else if (route.type === 'formulas') {
            title = 'NEET, JEE & Boards Formula Sheets & High-Yield Cheat-Sheets | MCQsPrep';
            desc = 'Skim chapter-wise Physics, Chemistry, Biology & Maths formula sheets, NCERT high-yield lines, reactions, and mnemonics in 3 minutes before starting MCQs on MCQsPrep.';
            canonicalPath = '/formulas';
            robots = 'index, follow';
            crumbs.push({ name: 'Formula Hub', url: SITE_ORIGIN + '/formulas' });
        } else if (route.type === 'challenge') {
            title = route.code
                ? `⚔️ 1v1 MCQ Battle Challenge (#${route.code}) | MCQsPrep`
                : '⚔️ 1v1 Friend Challenge Battles — NEET, JEE & Boards | MCQsPrep';
            desc = 'Challenge a friend to solve the exact same 10 exam MCQs head-to-head and compare Score, Accuracy & Speed on MCQsPrep.';
            canonicalPath = route.code ? ('/challenge/' + route.code) : '/challenge';
            robots = route.code ? 'noindex, follow' : 'index, follow';
            if (!route.code) crumbs.push({ name: '1v1 Battles', url: SITE_ORIGIN + '/challenge' });
        } else if (route.type === 'live') {
            title = 'All-India Live Sunday CBT Mock Tests (AITS) — NEET & JEE | MCQsPrep';
            desc = 'Pre-register and compete nationwide in scheduled All-India Live Sunday CBT Mock Tests (AITS) for NEET-UG & JEE Main with official All-India Rank Lists and Percentile Certificates.';
            canonicalPath = route.eventId ? ('/live/' + encodeURIComponent(route.eventId)) : '/live';
            robots = 'index, follow';
            crumbs.push({ name: 'All-India Live Tests', url: SITE_ORIGIN + '/live' });
        } else if (route.type === 'predictor') {
            const isNeet = route.tool !== 'jee';
            title = isNeet
                ? 'NEET-UG Rank Predictor & Government MBBS Cutoff Estimator (Free) | MCQsPrep'
                : 'JEE Main Percentile Predictor, CRL Rank & NIT/IIIT Branch Estimator | MCQsPrep';
            desc = isNeet
                ? 'Free NEET-UG Marks vs Rank Predictor: estimate your expected All-India Rank, Percentile, and AIQ / State Quota Government MBBS cutoff chances instantly without login.'
                : 'Free JEE Main Marks vs Percentile Predictor: check your expected NTA Percentile, CRL Rank, JEE Advanced cutoff & NIT/IIIT CSE/ECE branches by shift difficulty.';
            canonicalPath = isNeet ? '/neet-rank-predictor' : '/jee-percentile-predictor';
            robots = 'index, follow';
            crumbs.push({ name: isNeet ? 'NEET Rank Predictor' : 'JEE Percentile Predictor', url: SITE_ORIGIN + canonicalPath });
        } else if (route.type === 'quiz') {
            title = 'Live MCQ Practice Session | MCQsPrep';
            canonicalPath = '/quiz';
            robots = 'noindex, nofollow';
            crumbs = [];
        } else if (route.type === 'cbt') {
            title = 'NTA CBT Mock Test Simulator | MCQsPrep';
            canonicalPath = '/cbt';
            robots = 'noindex, nofollow';
            crumbs = [];
        } else if (route.type === 'revision') {
            title = 'Smart Spaced Repetition (SRS) Mistake Revision | MCQsPrep';
            canonicalPath = '/revision';
            robots = 'noindex, nofollow';
            crumbs = [];
        } else if (route.type === 'offline' || route.type === 'reminders') {
            title = 'Offline Chapters & Smart Study Reminders | MCQsPrep';
            canonicalPath = '/' + route.type;
            robots = 'noindex, nofollow';
            crumbs = [];
        } else if (route.type === 'flashcards') {
            title = 'NCERT Formula & High-Yield 3D Flashcards (NEET, JEE & Boards) | MCQsPrep';
            desc = 'Revise high-yield NEET, JEE & Board formulas, chemical reactions, and NCERT lines in 5 minutes with interactive 3D flip-cards on MCQsPrep.';
            canonicalPath = '/flashcards';
            robots = 'index, follow';
            crumbs.push({ name: '3D Flashcards', url: SITE_ORIGIN + '/flashcards' });
        } else if (route.type === 'trust') {
            const trustMeta = {
                'about': {
                    t: 'About MCQsPrep — Free NEET, JEE & Boards Preparation Platform',
                    d: 'Learn about MCQsPrep, India’s free exam preparation platform offering NTA CBT mock tests, NCERT MCQs, PYQs, 3D flashcards, offline study, and 24/7 AI Tutor.',
                    n: 'About Us'
                },
                'privacy-policy': {
                    t: 'Privacy Policy | MCQsPrep',
                    d: 'Read how MCQsPrep protects student privacy, handles optional Google Sign-In, local offline storage, push reminders, and account deletion rights.',
                    n: 'Privacy Policy'
                },
                'terms': {
                    t: 'Terms of Use & Educational Disclaimer | MCQsPrep',
                    d: 'Review MCQsPrep Terms of Use, fair leaderboard conduct, AI Tutor guidance, and independent educational platform disclaimer.',
                    n: 'Terms of Use'
                },
                'contact': {
                    t: 'Contact & Student Support | MCQsPrep',
                    d: 'Contact the MCQsPrep support team for account help, question corrections, syllabus requests, or privacy inquiries.',
                    n: 'Contact & Support'
                }
            };
            const m = trustMeta[route.page] || trustMeta.about;
            title = m.t;
            desc = m.d;
            canonicalPath = '/' + (route.page || 'about');
            robots = 'index, follow';
            crumbs.push({ name: m.n, url: SITE_ORIGIN + canonicalPath });
        } else if (route.type === 'admin' || route.type === 'admin-panel') {
            title = 'Admin Workspace | MCQsPrep';
            canonicalPath = '/' + route.type;
            robots = 'noindex, nofollow';
            crumbs = [];
        }

        const canonicalUrl = SITE_ORIGIN + canonicalPath;
        document.title = title;
        setMetaTag('meta[name="description"]', 'name', 'description', desc);
        setMetaTag('meta[name="robots"]', 'name', 'robots', robots);
        setMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
        setMetaTag('meta[property="og:description"]', 'property', 'og:description', desc);
        setMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);

        let canonEl = document.querySelector('link[rel="canonical"]');
        if (!canonEl) {
            canonEl = document.createElement('link');
            canonEl.setAttribute('rel', 'canonical');
            document.head.appendChild(canonEl);
        }
        canonEl.setAttribute('href', canonicalUrl);

        updateBreadcrumbJsonLd(route.type === 'home' ? [] : crumbs);
    }

    function navigate(targetUrl, opts = {}) {
        const cleanUrl = (targetUrl || '/').startsWith('#/')
            ? legacyHashToCleanUrl(targetUrl)
            : (targetUrl || '/');

        const currUrl = (window.location.pathname || '/') + (window.location.search || '');
        if (currUrl !== cleanUrl || window.location.hash) {
            try {
                if (opts.replace) history.replaceState(null, '', cleanUrl);
                else history.pushState(null, '', cleanUrl);
            } catch (e) {}
        }

        window.dispatchEvent(new CustomEvent('mcqs:routechange', { detail: { url: cleanUrl } }));
        if (typeof handleRouting === 'function') handleRouting();
    }

    function getRoute() {
        return parseLocation();
    }

    function isHome() {
        const r = parseLocation();
        return r.type === 'home' && (!Array.isArray(currentPath) || currentPath.length === 0);
    }

    function isAdmin() {
        const r = parseLocation();
        return r.type === 'admin' || r.type === 'admin-panel' || document.body.classList.contains('admin-mode');
    }

    function isSearchBot() {
        return /googlebot|google-inspectiontool|adsbot-google|bingbot|slurp|duckduckbot|baiduspider|yandexbot|lighthouse/i.test(navigator.userAgent || '');
    }

    function formatSlugFallback(raw) {
        const acronyms = {
            'neet': 'NEET', 'neet-ug': 'NEET-UG', 'jee': 'JEE', 'gk': 'GK',
            'pyq': 'PYQ', 'pyqs': 'PYQs', 'mcq': 'MCQ', 'mcqs': 'MCQs',
            'ncert': 'NCERT', 'cbse': 'CBSE', 'icse': 'ICSE', 'seba': 'SEBA', 'ahsec': 'AHSEC'
        };
        const clean = String(raw || '').trim();
        if (acronyms[clean.toLowerCase()]) return acronyms[clean.toLowerCase()];
        return clean.split('-').map(w => {
            const lw = w.toLowerCase();
            if (acronyms[lw]) return acronyms[lw];
            if (lw === 'and') return '&';
            return w ? (w.charAt(0).toUpperCase() + w.slice(1)) : '';
        }).join(' ');
    }

    return {
        SITE_ORIGIN,
        slugifySegment,
        buildPathUrl,
        buildBoardUrl,
        buildProgressUrl,
        legacyHashToCleanUrl,
        migrateLegacyHashIfPresent,
        canonicalizeCurrentUrl,
        getRoute,
        isHome,
        isAdmin,
        isSearchBot,
        navigate,
        updateSeoMeta
    };
})();

window.addEventListener('popstate', () => {
    window.dispatchEvent(new CustomEvent('mcqs:routechange', { detail: { url: window.location.pathname } }));
    handleRouting();
});

window.addEventListener('hashchange', () => {
    if (window.location.hash && window.location.hash.startsWith('#/')) {
        window.McqsRouter.migrateLegacyHashIfPresent(true);
    }
    window.dispatchEvent(new CustomEvent('mcqs:routechange', { detail: { url: window.location.pathname } }));
    handleRouting();
});

function openSidebarItem(encodedPath) {
    let fullPath = decodeURIComponent(encodedPath);
    let pathArr = fullPath.split(' > ').filter(Boolean);
    if (pathArr.length > 0) {
        jumpToSection(pathArr);
    }
}

function updateBottomNav(routeKey) {
    document.querySelectorAll('.app-tab').forEach(tab => tab.classList.remove('active'));
    const key = String(routeKey || '').replace(/^\/+/, '');

    if (key === 'quiz' || key === 'cbt' || key === 'custom-setup' || key === 'admin' || key === 'admin-panel') {
        document.body.classList.add('hide-bottom-bar');
        document.body.classList.add('hide-ai-btn');
    } else {
        document.body.classList.remove('hide-bottom-bar');
        document.body.classList.remove('hide-ai-btn');
    }

    if (key === 'admin' || key === 'admin-panel') {
        document.body.classList.add('admin-mode');
    } else {
        document.body.classList.remove('admin-mode');
    }

    if (!key || key === 'home') {
        const homeTab = document.querySelector('.app-tab[onclick="goHome()"]');
        if (homeTab) homeTab.classList.add('active');
    } else if (key === 'leaderboard' || key.startsWith('board/')) {
        const rankTab = document.querySelector('.app-tab[onclick*="leaderboard"]');
        if (rankTab) rankTab.classList.add('active');
    } else if (key.startsWith('progress')) {
        const statsTab = document.querySelector('.app-tab[onclick*="progress"]');
        if (statsTab) statsTab.classList.add('active');
    } else if (key === 'bookmarks') {
        const savedTab = document.querySelector('.app-tab[onclick*="bookmarks"]');
        if (savedTab) savedTab.classList.add('active');
    }
}

function updateSidebarLinks() {
    const sidebar = document.getElementById('main-sidebar');
    if (!sidebar) return;

    const isRootHome = window.McqsRouter.isHome();
    if (!isRootHome) {
        sidebar.style.display = 'none';
        return;
    }

    sidebar.style.display = 'block';

    let quickLinksList = (window.sidebarConfig && Array.isArray(window.sidebarConfig.quickLinks))
        ? window.sidebarConfig.quickLinks
        : [];

    let essentialList = (window.sidebarConfig && Array.isArray(window.sidebarConfig.essentialPractice))
        ? window.sidebarConfig.essentialPractice
        : [];

    let quickLinksHtml = '';
    let usedColorsQ = new Set();

    quickLinksList.forEach((item, idx) => {
        let displayTitle = (item.title || item.path.split(' > ').pop() || '').replace(/^\d+\.\s*/, '');
        let theme = typeof getAutoTopicTheme === 'function'
            ? getAutoTopicTheme(displayTitle, item.icon || null, idx, usedColorsQ)
            : { i: "📚", c: "#a855f7", bg: "rgba(168,85,247,0.16)", border: "rgba(168,85,247,0.6)", glow: "rgba(168,85,247,0.24)" };

        quickLinksHtml += `
            <a class="action-link colored-link" style="--topic-color:${theme.c}; --topic-border:${theme.border}; --topic-glow:${theme.glow}; --topic-bg:${theme.bg};" data-mcqs-action="open-sidebar" data-path="${window.escapeHtml(item.path || '')}">
                <span class="link-icon" style="color: ${theme.c};">${theme.i}</span>
                <span class="link-text">${window.escapeHtml(displayTitle)}</span>
            </a>`;
    });

    let essentialPracticeHtml = '';
    let usedColorsE = new Set(["#fdb813"]);

    essentialPracticeHtml += `
        <a class="action-link colored-link" style="--topic-color:#fdb813; --topic-border:rgba(253,184,19,0.65); --topic-glow:rgba(253,184,19,0.28); --topic-bg:rgba(253,184,19,0.16);" data-mcqs-action="jump-path" data-path-json='["Daily Quiz Challenge"]'>
            <span class="link-icon" style="color: #fdb813;">📅</span>
            <span class="link-text">Daily Quiz Challenge</span>
        </a>`;

    essentialList.forEach((item, idx) => {
        if (item.path === 'Daily Quiz Challenge') return;
        let displayTitle = (item.title || item.path.split(' > ').pop() || '').replace(/^\d+\.\s*/, '');
        let theme = typeof getAutoTopicTheme === 'function'
            ? getAutoTopicTheme(displayTitle, item.icon || null, idx + 4, usedColorsE)
            : { i: "📝", c: "#06b6d4", bg: "rgba(6,182,212,0.16)", border: "rgba(6,182,212,0.6)", glow: "rgba(6,182,212,0.24)" };

        essentialPracticeHtml += `
            <a class="action-link colored-link" style="--topic-color:${theme.c}; --topic-border:${theme.border}; --topic-glow:${theme.glow}; --topic-bg:${theme.bg};" data-mcqs-action="open-sidebar" data-path="${window.escapeHtml(item.path || '')}">
                <span class="link-icon" style="color: ${theme.c};">${theme.i}</span>
                <span class="link-text">${window.escapeHtml(displayTitle)}</span>
            </a>`;
    });

    sidebar.innerHTML = `
    <div class="card sidebar-card">
        <h3 class="section-title">Quick Links</h3>
        ${quickLinksHtml || '<p style="color:var(--text-muted); font-size:12.5px; margin:0;">No quick links added yet.</p>'}
    </div>
    <div class="card sidebar-card">
        <h3 class="section-title">Essential Practice</h3>
        ${essentialPracticeHtml}
    </div>`;
}

// ==========================================
// PHASE 3.1: ON-DEMAND LAZY LOADER FOR ADMIN MODULE (ROOT-RELATIVE FOR NESTED URLS)
// ==========================================
window.__mcqsAdminLoadPromise = null;
let _adminRouteRenderToken = 0;

function _getAppBundleVersion() {
    const el = document.querySelector('script[src*="js/1-config.js"]');
    if (el) {
        const m = (el.getAttribute('src') || '').match(/[?&]v=([^&]+)/);
        if (m && m[1]) return m[1];
    }
    return '116';
}

window.loadAdminModule = function() {
    if (typeof window._renderAdminPanel === 'function' && typeof window._renderAdminLogin === 'function') {
        return Promise.resolve(true);
    }
    if (window.__mcqsAdminLoadPromise) {
        return window.__mcqsAdminLoadPromise;
    }

    window.__mcqsAdminLoadPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `/js/6-admin.js?v=${encodeURIComponent(_getAppBundleVersion())}`;
        script.async = true;
        script.onload = () => resolve(true);
        script.onerror = () => {
            window.__mcqsAdminLoadPromise = null;
            reject(new Error('Failed to load Admin Workspace script. Check your internet connection.'));
        };
        document.body.appendChild(script);
    });

    return window.__mcqsAdminLoadPromise;
};

async function openAdminRoute(mode) {
    const token = ++_adminRouteRenderToken;
    const mc = document.getElementById('dynamic-content');
    const isLoaded = typeof window._renderAdminPanel === 'function' && typeof window._renderAdminLogin === 'function';

    if (!isLoaded && mc) {
        mc.innerHTML = `
            <div class="card page-transition" style="max-width:440px; margin:45px auto; text-align:center; padding:36px 22px;">
                <div style="font-size:34px; margin-bottom:10px;">🔐</div>
                <p style="color:var(--primary-yellow); font-weight:800; margin:0;">Loading Admin Workspace...</p>
                <p style="color:var(--text-muted); font-size:12.5px; margin-top:6px;">Fetching secure admin tools on demand</p>
            </div>`;
    }

    try {
        await window.loadAdminModule();
        if (token !== _adminRouteRenderToken) return;

        const r = window.McqsRouter.getRoute();
        if (r.type !== 'admin' && r.type !== 'admin-panel') return;

        if (mode === 'panel' && typeof window._renderAdminPanel === 'function') {
            window._renderAdminPanel();
        } else if (typeof window._renderAdminLogin === 'function') {
            window._renderAdminLogin();
        }
    } catch (err) {
        if (token !== _adminRouteRenderToken || !mc) return;
        const safeMsg = window.escapeHtml ? window.escapeHtml(err.message) : err.message;
        mc.innerHTML = `
            <div class="card page-transition" style="max-width:440px; margin:45px auto; text-align:center; padding:32px 20px;">
                <div style="font-size:36px; margin-bottom:10px;">⚠️</div>
                <h3 style="margin:0 0 8px 0;">Could Not Load Admin Module</h3>
                <p style="color:var(--wrong-red); font-size:13px; margin-bottom:18px;">${safeMsg}</p>
                <button class="btn-exam btn-yellow-glow" onclick="handleRouting()">🔄 Retry</button>
            </div>`;
    }
}

// ==========================================
// PHASE 4.1: ON-DEMAND LAZY LOADER FOR NTA CBT SIMULATOR
// ==========================================
window.__mcqsCbtLoadPromise = null;
window.__mcqsPendingCbtAction = null;

window.loadCbtModule = function() {
    if (window.McqsCbtSimulator && typeof window.McqsCbtSimulator.mountRoute === 'function') {
        return Promise.resolve(true);
    }
    if (window.__mcqsCbtLoadPromise) return window.__mcqsCbtLoadPromise;

    window.__mcqsCbtLoadPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `/js/7-cbt-simulator.js?v=${encodeURIComponent(_getAppBundleVersion())}`;
        script.async = true;
        script.onload = () => resolve(true);
        script.onerror = () => {
            window.__mcqsCbtLoadPromise = null;
            reject(new Error('Failed to load NTA CBT Arena. Check your internet connection.'));
        };
        document.body.appendChild(script);
    });
    return window.__mcqsCbtLoadPromise;
};

window.openCbtArena = function(tab = 'tests', examKey = '') {
    window.__mcqsPendingCbtAction = { tab, examKey };
    if (window.McqsRouter) {
        window.McqsRouter.navigate('/cbt');
    } else {
        window.location.hash = '#/cbt';
    }
};

async function openCbtRoute() {
    const mc = document.getElementById('dynamic-content');
    if (mc && !(window.McqsCbtSimulator && typeof window.McqsCbtSimulator.mountRoute === 'function')) {
        mc.innerHTML = `<div class="card page-transition" style="max-width:460px; margin:45px auto; text-align:center; padding:36px 22px;">
            <div style="font-size:36px; margin-bottom:10px;">🖥️</div>
            <p style="color:var(--primary-yellow); font-weight:800; margin:0;">Opening All-India NTA CBT Arena...</p>
        </div>`;
    }
    try {
        await window.loadCbtModule();
        if (window.McqsRouter.getRoute().type !== 'cbt') return;
        const pending = window.__mcqsPendingCbtAction;
        window.__mcqsPendingCbtAction = null;

        if (pending && pending.tab === 'leaderboard') {
            window.McqsCbtSimulator.openLeaderboard(pending.examKey || '');
        } else if (pending && pending.examKey) {
            const disp = typeof getTopicDisplayName === 'function'
                ? getTopicDisplayName([pending.examKey], pending.examKey)
                : String(pending.examKey).replace(/^\d+\.\s*/, '').trim();
            window.McqsCbtSimulator.launchOfficialExam(pending.examKey, disp);
        } else {
            window.McqsCbtSimulator.mountRoute();
        }
    } catch (err) {
        if (mc) {
            mc.innerHTML = `<div class="card" style="text-align:center; padding:32px;"><h3>Could Not Load CBT Arena</h3><p style="color:var(--wrong-red);">${window.escapeHtml ? window.escapeHtml(err.message) : err.message}</p><button class="btn-exam" onclick="goHome()">🏠 Home</button></div>`;
        }
    }
}

// ==========================================
// PHASE 4.2: ON-DEMAND LAZY LOADER FOR SRS & 3D FLASHCARDS
// ==========================================
window.__mcqsSrsLoadPromise = null;
window.__mcqsPendingSrsTab = null;

window.loadSrsModule = function() {
    if (window.McqsSrsHub && typeof window.McqsSrsHub.mountRoute === 'function') {
        return Promise.resolve(true);
    }
    if (window.__mcqsSrsLoadPromise) return window.__mcqsSrsLoadPromise;

    window.__mcqsSrsLoadPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `/js/8-srs-flashcards.js?v=${encodeURIComponent(_getAppBundleVersion())}`;
        script.async = true;
        script.onload = () => resolve(true);
        script.onerror = () => {
            window.__mcqsSrsLoadPromise = null;
            reject(new Error('Failed to load Smart Revision & Flashcards module. Check your internet connection.'));
        };
        document.body.appendChild(script);
    });
    return window.__mcqsSrsLoadPromise;
};

window.openRevisionHub = function(tab = 'srs') {
    window.__mcqsPendingSrsTab = tab === 'flashcards' ? 'flashcards' : 'srs';
    const targetUrl = tab === 'flashcards' ? '/flashcards' : '/revision';
    if (window.McqsRouter) window.McqsRouter.navigate(targetUrl);
    else window.location.hash = '#' + targetUrl;
};

async function openRevisionRoute(defaultTab) {
    const mc = document.getElementById('dynamic-content');
    if (mc && !(window.McqsSrsHub && typeof window.McqsSrsHub.mountRoute === 'function')) {
        mc.innerHTML = `<div class="card page-transition" style="max-width:460px; margin:45px auto; text-align:center; padding:36px 22px;">
            <div style="font-size:36px; margin-bottom:10px;">🧠</div>
            <p style="color:var(--primary-yellow); font-weight:800; margin:0;">Loading Smart Revision &amp; Flashcards...</p>
        </div>`;
    }
    try {
        await window.loadSrsModule();
        const rType = window.McqsRouter.getRoute().type;
        if (rType !== 'revision' && rType !== 'flashcards') return;
        const tab = window.__mcqsPendingSrsTab || defaultTab || (rType === 'flashcards' ? 'flashcards' : 'srs');
        window.__mcqsPendingSrsTab = null;
        window.McqsSrsHub.mountRoute(tab);
    } catch (err) {
        if (mc) {
            mc.innerHTML = `<div class="card" style="text-align:center; padding:32px;"><h3>Could Not Load Revision Hub</h3><p style="color:var(--wrong-red);">${window.escapeHtml ? window.escapeHtml(err.message) : err.message}</p><button class="btn-exam" onclick="goHome()">🏠 Home</button></div>`;
        }
    }
}

// ==========================================
// PHASE 4.3: ON-DEMAND LAZY LOADER FOR OFFLINE CHAPTERS & PUSH REMINDERS
// ==========================================
window.__mcqsOfflineLoadPromise = null;
window.__mcqsPendingOfflineTab = null;

window.loadOfflineModule = function() {
    if (window.McqsOfflineHub && typeof window.McqsOfflineHub.mountRoute === 'function') {
        return Promise.resolve(true);
    }
    if (window.__mcqsOfflineLoadPromise) return window.__mcqsOfflineLoadPromise;

    window.__mcqsOfflineLoadPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `/js/9-offline-reminders.js?v=${encodeURIComponent(_getAppBundleVersion())}`;
        script.async = true;
        script.onload = () => resolve(true);
        script.onerror = () => {
            window.__mcqsOfflineLoadPromise = null;
            reject(new Error('Failed to load Offline & Reminders module.'));
        };
        document.body.appendChild(script);
    });
    return window.__mcqsOfflineLoadPromise;
};

window.openOfflineHub = function(tab = 'offline') {
    window.__mcqsPendingOfflineTab = tab === 'reminders' ? 'reminders' : 'offline';
    const targetUrl = tab === 'reminders' ? '/reminders' : '/offline';
    if (window.McqsRouter) window.McqsRouter.navigate(targetUrl);
    else window.location.hash = '#' + targetUrl;
};

async function openOfflineRoute(defaultTab) {
    const mc = document.getElementById('dynamic-content');
    if (mc && !(window.McqsOfflineHub && typeof window.McqsOfflineHub.mountRoute === 'function')) {
        mc.innerHTML = `<div class="card page-transition" style="max-width:460px; margin:45px auto; text-align:center; padding:36px 22px;">
            <div style="font-size:36px; margin-bottom:10px;">📥</div>
            <p style="color:var(--primary-yellow); font-weight:800; margin:0;">Opening Offline Library &amp; Smart Alerts...</p>
        </div>`;
    }
    try {
        await window.loadOfflineModule();
        const rType = window.McqsRouter.getRoute().type;
        if (rType !== 'offline' && rType !== 'reminders') return;
        const tab = window.__mcqsPendingOfflineTab || defaultTab || (rType === 'reminders' ? 'reminders' : 'offline');
        window.__mcqsPendingOfflineTab = null;
        window.McqsOfflineHub.mountRoute(tab);
    } catch (err) {
        if (mc) {
            mc.innerHTML = `<div class="card" style="text-align:center; padding:32px;"><h3>Could Not Load Offline Hub</h3><p style="color:var(--wrong-red);">${window.escapeHtml ? window.escapeHtml(err.message) : err.message}</p><button class="btn-exam" onclick="goHome()">🏠 Home</button></div>`;
        }
    }
}

// ==========================================
// PHASE 5.2: ON-DEMAND LAZY LOADER FOR TRUST & LEGAL PAGES
// ==========================================
window.__mcqsTrustLoadPromise = null;

window.loadTrustModule = function() {
    if (window.McqsTrustPages && typeof window.McqsTrustPages.mountRoute === 'function') {
        return Promise.resolve(true);
    }
    if (window.__mcqsTrustLoadPromise) return window.__mcqsTrustLoadPromise;

    window.__mcqsTrustLoadPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `/js/10-trust-pages.js?v=${encodeURIComponent(_getAppBundleVersion())}`;
        script.async = true;
        script.onload = () => resolve(true);
        script.onerror = () => {
            window.__mcqsTrustLoadPromise = null;
            reject(new Error('Failed to load page. Check your internet connection.'));
        };
        document.body.appendChild(script);
    });
    return window.__mcqsTrustLoadPromise;
};

async function openTrustRoute(page) {
    const mc = document.getElementById('dynamic-content');
    if (mc && !(window.McqsTrustPages && typeof window.McqsTrustPages.mountRoute === 'function')) {
        mc.innerHTML = `<div class="card page-transition" style="max-width:460px; margin:45px auto; text-align:center; padding:32px 20px;">
            <p style="color:var(--primary-yellow); font-weight:800; margin:0;">Loading page...</p>
        </div>`;
    }
    try {
        await window.loadTrustModule();
        const r = window.McqsRouter.getRoute();
        if (r.type !== 'trust') return;
        window.McqsTrustPages.mountRoute(page || r.page || 'about');
    } catch (err) {
        if (mc) {
            mc.innerHTML = `<div class="card" style="text-align:center; padding:32px;"><h3>Could Not Load Page</h3><p style="color:var(--wrong-red);">${window.escapeHtml ? window.escapeHtml(err.message) : err.message}</p><button class="btn-exam" onclick="goHome()">🏠 Home</button></div>`;
        }
    }
}

// ==========================================
// PHASE 6.2: ON-DEMAND LAZY LOADER FOR MISTAKE & REVISION NOTEBOOK (/mistakes)
// ==========================================
window.__mcqsMistakeNotebookLoadPromise = null;

window.loadMistakeNotebookModule = function() {
    if (window.McqsMistakeNotebookPage && typeof window.McqsMistakeNotebookPage.mountRoute === 'function') {
        return Promise.resolve(true);
    }
    if (window.__mcqsMistakeNotebookLoadPromise) return window.__mcqsMistakeNotebookLoadPromise;
    window.__mcqsMistakeNotebookLoadPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `/js/11-mistake-notebook.js?v=${encodeURIComponent(_getAppBundleVersion())}`;
        script.async = true;
        script.onload = () => resolve(true);
        script.onerror = () => {
            window.__mcqsMistakeNotebookLoadPromise = null;
            reject(new Error('Failed to load Mistake Notebook module.'));
        };
        document.body.appendChild(script);
    });
    return window.__mcqsMistakeNotebookLoadPromise;
};

window.openMistakeNotebook = function() {
    if (window.McqsRouter) window.McqsRouter.navigate('/mistakes');
    else window.location.hash = '#/mistakes';
};

async function openMistakeNotebookRoute() {
    const mc = document.getElementById('dynamic-content');
    if (mc && !(window.McqsMistakeNotebookPage && typeof window.McqsMistakeNotebookPage.mountRoute === 'function')) {
        mc.innerHTML = `<div class="card page-transition" style="max-width:460px; margin:45px auto; text-align:center; padding:32px 20px;">
            <p style="color:var(--primary-yellow); font-weight:800; margin:0;">📓 Loading Mistake &amp; Revision Notebook...</p>
        </div>`;
    }
    try {
        await window.loadMistakeNotebookModule();
        if (window.McqsRouter.getRoute().type !== 'mistakes') return;
        window.McqsMistakeNotebookPage.mountRoute();
    } catch (err) {
        if (mc) mc.innerHTML = `<div class="card" style="text-align:center; padding:32px;"><h3>Could Not Load Mistake Notebook</h3><p style="color:var(--wrong-red);">${window.escapeHtml ? window.escapeHtml(err.message) : err.message}</p><button class="btn-exam" onclick="goHome()">🏠 Home</button></div>`;
    }
}

// ==========================================
// PHASE 7.1: ON-DEMAND LAZY LOADER FOR SYLLABUS MASTERY MATRIX (/syllabus)
// ==========================================
window.__mcqsSyllabusLoadPromise = null;
window.__mcqsPendingSyllabusExam = '';

window.loadSyllabusModule = function() {
    if (window.McqsSyllabusMasteryPage && typeof window.McqsSyllabusMasteryPage.mountRoute === 'function') {
        return Promise.resolve(true);
    }
    if (window.__mcqsSyllabusLoadPromise) return window.__mcqsSyllabusLoadPromise;
    window.__mcqsSyllabusLoadPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `/js/12-syllabus-mastery.js?v=${encodeURIComponent(_getAppBundleVersion())}`;
        script.async = true;
        script.onload = () => resolve(true);
        script.onerror = () => {
            window.__mcqsSyllabusLoadPromise = null;
            reject(new Error('Failed to load Syllabus Mastery module.'));
        };
        document.body.appendChild(script);
    });
    return window.__mcqsSyllabusLoadPromise;
};

window.openSyllabusTracker = function(examKey = '') {
    window.__mcqsPendingSyllabusExam = examKey || '';
    if (window.McqsRouter) window.McqsRouter.navigate('/syllabus');
    else window.location.hash = '#/syllabus';
};

async function openSyllabusRoute() {
    const mc = document.getElementById('dynamic-content');
    if (mc && !(window.McqsSyllabusMasteryPage && typeof window.McqsSyllabusMasteryPage.mountRoute === 'function')) {
        mc.innerHTML = `<div class="card page-transition" style="max-width:460px; margin:45px auto; text-align:center; padding:32px 20px;">
            <p style="color:var(--primary-yellow); font-weight:800; margin:0;">🗺️ Loading Syllabus Mastery Matrix...</p>
        </div>`;
    }
    try {
        await window.loadSyllabusModule();
        if (window.McqsRouter.getRoute().type !== 'syllabus') return;
        const ex = window.__mcqsPendingSyllabusExam || '';
        window.__mcqsPendingSyllabusExam = '';
        window.McqsSyllabusMasteryPage.mountRoute(ex);
    } catch (err) {
        if (mc) mc.innerHTML = `<div class="card" style="text-align:center; padding:32px;"><h3>Could Not Load Syllabus Tracker</h3><p style="color:var(--wrong-red);">${window.escapeHtml ? window.escapeHtml(err.message) : err.message}</p><button class="btn-exam" onclick="goHome()">🏠 Home</button></div>`;
    }
}

// ==========================================
// PHASE 7.2: ON-DEMAND LAZY LOADER FOR STUDY PLANNER & POMODORO TIMER (/planner)
// ==========================================
window.__mcqsPlannerLoadPromise = null;

window.loadStudyPlannerModule = function() {
    if (window.McqsStudyPlannerPage && typeof window.McqsStudyPlannerPage.mountRoute === 'function') {
        return Promise.resolve(true);
    }
    if (window.__mcqsPlannerLoadPromise) return window.__mcqsPlannerLoadPromise;
    window.__mcqsPlannerLoadPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `/js/13-study-planner.js?v=${encodeURIComponent(_getAppBundleVersion())}`;
        script.async = true;
        script.onload = () => resolve(true);
        script.onerror = () => {
            window.__mcqsPlannerLoadPromise = null;
            reject(new Error('Failed to load Study Planner module.'));
        };
        document.body.appendChild(script);
    });
    return window.__mcqsPlannerLoadPromise;
};

window.openStudyPlanner = function() {
    if (window.McqsRouter) window.McqsRouter.navigate('/planner');
    else window.location.hash = '#/planner';
};

async function openStudyPlannerRoute() {
    const mc = document.getElementById('dynamic-content');
    if (mc && !(window.McqsStudyPlannerPage && typeof window.McqsStudyPlannerPage.mountRoute === 'function')) {
        mc.innerHTML = `<div class="card page-transition" style="max-width:460px; margin:45px auto; text-align:center; padding:32px 20px;">
            <p style="color:var(--primary-yellow); font-weight:800; margin:0;">🍅 Loading Daily Study Planner &amp; Focus Timer...</p>
        </div>`;
    }
    try {
        await window.loadStudyPlannerModule();
        if (window.McqsRouter.getRoute().type !== 'planner') return;
        window.McqsStudyPlannerPage.mountRoute();
    } catch (err) {
        if (mc) mc.innerHTML = `<div class="card" style="text-align:center; padding:32px;"><h3>Could Not Load Study Planner</h3><p style="color:var(--wrong-red);">${window.escapeHtml ? window.escapeHtml(err.message) : err.message}</p><button class="btn-exam" onclick="goHome()">🏠 Home</button></div>`;
    }
}

// ==========================================
// PHASE 7.3: ON-DEMAND LAZY LOADER FOR FORMULA & CHEAT-SHEET HUB (/formulas)
// ==========================================
window.__mcqsFormulaHubLoadPromise = null;
window.__mcqsPendingFormulaExam = '';

window.loadFormulaHubModule = function() {
    if (window.McqsFormulaHubPage && typeof window.McqsFormulaHubPage.mountRoute === 'function') {
        return Promise.resolve(true);
    }
    if (window.__mcqsFormulaHubLoadPromise) return window.__mcqsFormulaHubLoadPromise;
    window.__mcqsFormulaHubLoadPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `/js/14-formula-hub.js?v=${encodeURIComponent(_getAppBundleVersion())}`;
        script.async = true;
        script.onload = () => resolve(true);
        script.onerror = () => {
            window.__mcqsFormulaHubLoadPromise = null;
            reject(new Error('Failed to load Formula Hub module.'));
        };
        document.body.appendChild(script);
    });
    return window.__mcqsFormulaHubLoadPromise;
};

window.openFormulaHub = function(examKey = '') {
    window.__mcqsPendingFormulaExam = examKey || '';
    if (window.McqsRouter) window.McqsRouter.navigate('/formulas');
    else window.location.hash = '#/formulas';
};

async function openFormulaHubRoute() {
    const mc = document.getElementById('dynamic-content');
    if (mc && !(window.McqsFormulaHubPage && typeof window.McqsFormulaHubPage.mountRoute === 'function')) {
        mc.innerHTML = `<div class="card page-transition" style="max-width:460px; margin:45px auto; text-align:center; padding:32px 20px;">
            <p style="color:var(--primary-yellow); font-weight:800; margin:0;">📐 Loading Formula &amp; Cheat-Sheet Hub...</p>
        </div>`;
    }
    try {
        await window.loadFormulaHubModule();
        if (window.McqsRouter.getRoute().type !== 'formulas') return;
        const ex = window.__mcqsPendingFormulaExam || '';
        window.__mcqsPendingFormulaExam = '';
        window.McqsFormulaHubPage.mountRoute(ex);
    } catch (err) {
        if (mc) mc.innerHTML = `<div class="card" style="text-align:center; padding:32px;"><h3>Could Not Load Formula Hub</h3><p style="color:var(--wrong-red);">${window.escapeHtml ? window.escapeHtml(err.message) : err.message}</p><button class="btn-exam" onclick="goHome()">🏠 Home</button></div>`;
    }
}

// ==========================================
// PHASE 8.1: ON-DEMAND LAZY LOADER FOR 1v1 FRIEND CHALLENGE BATTLES (/challenge)
// ==========================================
window.__mcqsChallengeLoadPromise = null;
window.__mcqsPendingChallengePrefill = '';

window.loadChallengeModule = function() {
    if (window.McqsChallengeHub && typeof window.McqsChallengeHub.mountRoute === 'function') {
        return Promise.resolve(true);
    }
    if (window.__mcqsChallengeLoadPromise) return window.__mcqsChallengeLoadPromise;
    window.__mcqsChallengeLoadPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `/js/15-challenge-battles.js?v=${encodeURIComponent(_getAppBundleVersion())}`;
        script.async = true;
        script.onload = () => resolve(true);
        script.onerror = () => {
            window.__mcqsChallengeLoadPromise = null;
            reject(new Error('Failed to load 1v1 Challenge Battles module.'));
        };
        document.body.appendChild(script);
    });
    return window.__mcqsChallengeLoadPromise;
};

window.openChallengeHub = function(prefillPath = '') {
    window.__mcqsPendingChallengePrefill = String(prefillPath || '').trim();
    if (window.McqsRouter) window.McqsRouter.navigate('/challenge');
    else window.location.hash = '#/challenge';
};

async function openChallengeRoute(code = '') {
    const mc = document.getElementById('dynamic-content');
    if (mc && !(window.McqsChallengeHub && typeof window.McqsChallengeHub.mountRoute === 'function')) {
        mc.innerHTML = `<div class="card page-transition" style="max-width:460px; margin:45px auto; text-align:center; padding:32px 20px;">
            <p style="color:var(--primary-yellow); font-weight:800; margin:0;">⚔️ Loading 1v1 Challenge Arena...</p>
        </div>`;
    }
    try {
        await window.loadChallengeModule();
        const r = window.McqsRouter.getRoute();
        if (r.type !== 'challenge') return;
        const prefill = window.__mcqsPendingChallengePrefill || '';
        window.__mcqsPendingChallengePrefill = '';
        window.McqsChallengeHub.mountRoute(code || r.code || '', prefill);
    } catch (err) {
        if (mc) mc.innerHTML = `<div class="card" style="text-align:center; padding:32px;"><h3>Could Not Load 1v1 Battle</h3><p style="color:var(--wrong-red);">${window.escapeHtml ? window.escapeHtml(err.message) : err.message}</p><button class="btn-exam" onclick="goHome()">🏠 Home</button></div>`;
    }
}

// ==========================================
// PHASE 8.2: ON-DEMAND LAZY LOADER FOR ALL-INDIA LIVE AITS (/live)
// ==========================================
window.__mcqsLiveAitsLoadPromise = null;

window.loadLiveAitsModule = function() {
    if (window.McqsLiveAits && typeof window.McqsLiveAits.mountRoute === 'function') {
        return Promise.resolve(true);
    }
    if (window.__mcqsLiveAitsLoadPromise) return window.__mcqsLiveAitsLoadPromise;
    window.__mcqsLiveAitsLoadPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `/js/16-live-aits.js?v=${encodeURIComponent(_getAppBundleVersion())}`;
        script.async = true;
        script.onload = () => resolve(true);
        script.onerror = () => {
            window.__mcqsLiveAitsLoadPromise = null;
            reject(new Error('Failed to load All-India Live AITS module.'));
        };
        document.body.appendChild(script);
    });
    return window.__mcqsLiveAitsLoadPromise;
};

window.openLiveAits = function(eventId = '') {
    const url = eventId ? ('/live/' + encodeURIComponent(eventId)) : '/live';
    if (window.McqsRouter) window.McqsRouter.navigate(url);
    else window.location.hash = '#' + url;
};

async function openLiveAitsRoute(eventId = '') {
    const mc = document.getElementById('dynamic-content');
    if (mc && !(window.McqsLiveAits && typeof window.McqsLiveAits.mountRoute === 'function')) {
        mc.innerHTML = `<div class="card page-transition" style="max-width:460px; margin:45px auto; text-align:center; padding:32px 20px;">
            <p style="color:var(--primary-yellow); font-weight:800; margin:0;">🔴 Opening All-India Live CBT Arena...</p>
        </div>`;
    }
    try {
        await window.loadLiveAitsModule();
        const r = window.McqsRouter.getRoute();
        if (r.type !== 'live') return;
        window.McqsLiveAits.mountRoute(eventId || r.eventId || '');
    } catch (err) {
        if (mc) mc.innerHTML = `<div class="card" style="text-align:center; padding:32px;"><h3>Could Not Load Live Arena</h3><p style="color:var(--wrong-red);">${window.escapeHtml ? window.escapeHtml(err.message) : err.message}</p><button class="btn-exam" onclick="goHome()">🏠 Home</button></div>`;
    }
}

// ==========================================
// PHASE 8.3: ON-DEMAND LAZY LOADER FOR PUBLIC SEO RANK & PERCENTILE PREDICTORS
// ==========================================
window.__mcqsPredictorsLoadPromise = null;

window.loadSeoPredictorsModule = function() {
    if (window.McqsSeoPredictors && typeof window.McqsSeoPredictors.mountRoute === 'function') {
        return Promise.resolve(true);
    }
    if (window.__mcqsPredictorsLoadPromise) return window.__mcqsPredictorsLoadPromise;
    window.__mcqsPredictorsLoadPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `/js/17-seo-predictors.js?v=${encodeURIComponent(_getAppBundleVersion())}`;
        script.async = true;
        script.onload = () => resolve(true);
        script.onerror = () => {
            window.__mcqsPredictorsLoadPromise = null;
            reject(new Error('Failed to load Rank Predictor module.'));
        };
        document.body.appendChild(script);
    });
    return window.__mcqsPredictorsLoadPromise;
};

window.openRankPredictor = function(tool = 'neet') {
    const url = tool === 'jee' ? '/jee-percentile-predictor' : '/neet-rank-predictor';
    if (window.McqsRouter) window.McqsRouter.navigate(url);
    else window.location.hash = '#' + url;
};

async function openPredictorRoute(tool = 'neet') {
    const mc = document.getElementById('dynamic-content');
    if (mc && !(window.McqsSeoPredictors && typeof window.McqsSeoPredictors.mountRoute === 'function')) {
        mc.innerHTML = `<div class="card page-transition" style="max-width:460px; margin:45px auto; text-align:center; padding:32px 20px;">
            <p style="color:var(--primary-yellow); font-weight:800; margin:0;">🎯 Loading Free Rank &amp; College Predictor...</p>
        </div>`;
    }
    try {
        await window.loadSeoPredictorsModule();
        const r = window.McqsRouter.getRoute();
        if (r.type !== 'predictor') return;
        window.McqsSeoPredictors.mountRoute(tool || r.tool || 'neet');
    } catch (err) {
        if (mc) mc.innerHTML = `<div class="card" style="text-align:center; padding:32px;"><h3>Could Not Load Predictor</h3><p style="color:var(--wrong-red);">${window.escapeHtml ? window.escapeHtml(err.message) : err.message}</p><button class="btn-exam" onclick="goHome()">🏠 Home</button></div>`;
    }
}

function handleRouting() {
    try {
        if (!dataLoaded) return;
        if (typeof window.__mcqsInterceptQuizExit === 'function' && window.__mcqsInterceptQuizExit()) {
            return;
        }

        const route = window.McqsRouter.getRoute();
        const isAdminRoute = (route.type === 'admin' || route.type === 'admin-panel');

        if (isAdminRoute) {
            window.__mcqsWasInAdminWorkspace = true;
            document.body.classList.add('admin-mode');
        } else {
            document.body.classList.remove('admin-mode');
            if (window.__mcqsWasInAdminWorkspace && !window.__mcqsRefreshingFromAdmin) {
                window.__mcqsWasInAdminWorkspace = false;
                window.__mcqsRefreshingFromAdmin = true;
                loadCustomTopics().finally(() => {
                    window.__mcqsRefreshingFromAdmin = false;
                    handleRouting();
                });
                return;
            }
        }

        const bottomBackBtn = document.getElementById('dynamic-back-container');
        if (bottomBackBtn) bottomBackBtn.style.display = 'none';

        if (typeof handlePCBackButton === 'function') handlePCBackButton();
        updateBottomNav(route.key);
        window.McqsRouter.updateSeoMeta(route);

        if (route.type === 'home') {
            currentPath = [];
            if (typeof _renderView === 'function') _renderView();
        } else if (route.type === 'custom-setup') {
            if (typeof cwStep1 === 'function') cwStep1();
        } else if (route.type === 'path') {
            if (_bootSequenceComplete && !route.allMatched && route.pathArray.length === 1) {
                const mc = document.getElementById('dynamic-content');
                if (mc) {
                    mc.innerHTML = `
                        <div class="card page-transition" style="text-align:center; max-width:540px; margin:28px auto; padding:40px 22px;">
                            <div style="font-size:44px; margin-bottom:10px;">🔎</div>
                            <h2 style="margin:0 0 8px 0; color:var(--text-primary);">Page Not Found</h2>
                            <p style="color:var(--text-secondary); font-size:14px; line-height:1.6; margin-bottom:22px;">
                                The exam or chapter URL you opened doesn't match an active section on MCQsPrep.
                            </p>
                            <button class="btn-exam btn-yellow-glow" onclick="goHome()" style="padding:11px 22px;">🏠 Back to MCQsPrep Home</button>
                        </div>`;
                }
                return;
            }
            currentPath = route.pathArray;
            if (typeof _renderView === 'function') _renderView();
            ensureUploadedPdfsVisible(currentPath);
        } else if (route.type === 'leaderboard') {
            if (typeof _renderLeaderboardOptions === 'function') _renderLeaderboardOptions();
        } else if (route.type === 'board') {
            if (typeof fetchLiveLeaderboard === 'function') fetchLiveLeaderboard(route.category);
        } else if (route.type === 'quiz') {
            if (typeof _initiateQuizEngine === 'function') _initiateQuizEngine();
        } else if (route.type === 'cbt') {
            openCbtRoute();
        } else if (route.type === 'revision') {
            openRevisionRoute('srs');
        } else if (route.type === 'flashcards') {
            openRevisionRoute('flashcards');
        } else if (route.type === 'offline') {
            openOfflineRoute('offline');
        } else if (route.type === 'reminders') {
            openOfflineRoute('reminders');
        } else if (route.type === 'trust') {
            openTrustRoute(route.page);
        } else if (route.type === 'progress') {
            if (typeof _renderProgressSelection === 'function') _renderProgressSelection();
        } else if (route.type === 'progress-detail') {
            if (typeof _renderProgressDashboard === 'function') _renderProgressDashboard(route.category);
        } else if (route.type === 'bookmarks') {
            if (typeof _initiateBookmarkQuiz === 'function') _initiateBookmarkQuiz();
        } else if (route.type === 'diary') {
            if (typeof _renderDoubtDiary === 'function') _renderDoubtDiary();
        } else if (route.type === 'mistakes') {
            openMistakeNotebookRoute();
        } else if (route.type === 'syllabus') {
            openSyllabusRoute();
        } else if (route.type === 'planner') {
            openStudyPlannerRoute();
        } else if (route.type === 'formulas') {
            openFormulaHubRoute();
        } else if (route.type === 'challenge') {
            openChallengeRoute(route.code);
        } else if (route.type === 'live') {
            openLiveAitsRoute(route.eventId);
        } else if (route.type === 'predictor') {
            openPredictorRoute(route.tool);
        } else if (route.type === 'admin') {
            openAdminRoute('login');
        } else if (route.type === 'admin-panel') {
            openAdminRoute('panel');
        }

        updateSidebarLinks();
    } catch (err) { console.error("Routing Error:", err); }
}

function goHome() {
    if (typeof currentTimer !== 'undefined' && currentTimer) clearInterval(currentTimer);
    document.body.classList.remove('hide-ai-btn');
    document.body.classList.remove('hide-bottom-bar');
    currentPath = [];
    if (window.McqsRouter.isHome()) {
        if (typeof _renderView === 'function') _renderView();
        updateSidebarLinks();
        if (typeof handlePCBackButton === 'function') handlePCBackButton();
    } else {
        window.McqsRouter.navigate('/');
    }
}

function navigateTo(key) {
    const nextArr = [...currentPath, key];
    window.McqsRouter.navigate(window.McqsRouter.buildPathUrl(nextArr));
}

function jumpToSection(pathArray) {
    window.McqsRouter.navigate(window.McqsRouter.buildPathUrl(pathArray));
}

function showLeaderboardOptions() {
    window.McqsRouter.navigate('/leaderboard');
}

function goBack() {
    if (typeof currentTimer !== 'undefined' && currentTimer) clearInterval(currentTimer);
    const route = window.McqsRouter.getRoute();

    if (route.type === 'path') {
        const parts = [...(route.pathArray || [])];
        if (parts.length > 1) {
            parts.pop();
            jumpToSection(parts);
        } else {
            goHome();
        }
    } else if (route.type === 'quiz') {
        if (currentPath && currentPath.length > 0) {
            jumpToSection(currentPath);
        } else {
            goHome();
        }
    } else if (route.type === 'board') {
        window.McqsRouter.navigate('/leaderboard');
    } else if (route.type === 'progress-detail') {
        window.McqsRouter.navigate('/progress');
    } else {
        goHome();
    }
}
