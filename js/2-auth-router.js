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
    let rawHash = window.location.hash.replace(/^#\/?/, '');
    if (!rawHash.startsWith('path/')) return;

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
            let safeTitle = (item.title || `Study Material ${idx + 1}`).replace(/^\d+\.\s*/, '');
            let encodedUrl = encodeURIComponent(item.fileUrl || '');
            let encodedTitle = encodeURIComponent(safeTitle);
            let theme = typeof getAutoTopicTheme === 'function'
                ? getAutoTopicTheme(safeTitle, '📄', idx)
                : { i: '📄', c: '#fdb813', bg: 'rgba(253,184,19,0.15)', border: 'rgba(253,184,19,0.55)', glow: 'rgba(253,184,19,0.22)' };

            return `
            <div style="background:var(--bg-elevated); border:1.5px solid ${theme.border}; border-left:5px solid ${theme.c}; box-shadow:var(--shadow-card); border-radius:14px; padding:18px 20px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:14px; transition:transform 0.2s ease;">
                <div style="display:flex; align-items:center; gap:14px; min-width:200px; flex:1;">
                    <div style="width:46px; height:46px; border-radius:12px; background:${theme.bg}; border:1px solid ${theme.border}; color:${theme.c}; display:flex; align-items:center; justify-content:center; font-size:22px; flex-shrink:0;">📄</div>
                    <div>
                        <div style="font-size:16px; font-weight:800; color:var(--text-primary); line-height:1.35;">${item.title || safeTitle}</div>
                        <div style="font-size:12px; color:var(--text-secondary); margin-top:4px;">📚 ${typeof getTopicDisplayName === 'function' ? getTopicDisplayName(pathArray) : pathArray[pathArray.length - 1].replace(/^\d+\.\s*/, '')} • PDF / Study Material</div>
                    </div>
                </div>
                <div style="display:flex; gap:10px; flex-wrap:wrap;">
                    <button type="button" class="btn-exam btn-yellow-glow" onclick="openInAppMaterialViewer('${encodedUrl}', '${encodedTitle}')" style="background:var(--primary-yellow); color:#000; border:none; padding:9px 18px; font-size:13px; border-radius:10px;">📖 Read PDF</button>
                    <a href="${item.fileUrl}" target="_blank" rel="noopener noreferrer" class="btn-exam" style="background:var(--status-info-bg); color:var(--status-info); border:1px solid var(--status-info-border); padding:9px 16px; font-size:13px; border-radius:10px; text-decoration:none; font-weight:700; display:inline-flex; align-items:center; gap:6px;">⬇️ Download</a>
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
        if (window.location.hash !== '#/admin' && window.location.hash !== '#/admin-panel' && !sessionStorage.getItem('auth_skipped')) {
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
        const rawHash = (window.location.hash || '').toLowerCase();
        if (rawHash === '#/admin' || rawHash === '#/admin-panel') return;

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
        const rawHash = (window.location.hash || '').toLowerCase();
        if (rawHash === '#/admin' || rawHash === '#/admin-panel') return;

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
    if (!window.location.hash) window.location.hash = '#/home'; 
    trackSiteVisitorAnalytics();
    
    handleRouting(); 
    
    await Promise.allSettled([
        loadCustomTopics(),
        typeof loadGlobalRating === 'function' ? loadGlobalRating() : Promise.resolve(),
        Promise.race([initialAuthReadyPromise, new Promise(r => setTimeout(r, 1400))])
    ]);

    handleRouting();
    _bootSequenceComplete = true;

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
// 3. ROUTING ENGINE & SIDEBAR RENDERER
// ==========================================
window.addEventListener('hashchange', handleRouting);

function openSidebarItem(encodedPath) {
    let fullPath = decodeURIComponent(encodedPath);
    let pathArr = fullPath.split(' > ').filter(Boolean);
    if (pathArr.length > 0) {
        jumpToSection(pathArr);
    }
}

function updateBottomNav(hash) {
    document.querySelectorAll('.app-tab').forEach(tab => tab.classList.remove('active'));
    
    if (hash === 'quiz' || hash === 'custom-setup' || hash === 'admin' || hash === 'admin-panel') {
        document.body.classList.add('hide-bottom-bar');
        document.body.classList.add('hide-ai-btn');
    } else {
        document.body.classList.remove('hide-bottom-bar');
        document.body.classList.remove('hide-ai-btn');
    }

    if (hash === 'admin' || hash === 'admin-panel') {
        document.body.classList.add('admin-mode');
    } else {
        document.body.classList.remove('admin-mode');
    }

    if (!hash || hash === 'home') {
        const homeTab = document.querySelector('.app-tab[onclick="goHome()"]');
        if(homeTab) homeTab.classList.add('active');
    } else if (hash.includes('leaderboard') || hash.includes('board/')) {
        const rankTab = document.querySelector('.app-tab[onclick="window.location.hash=\'#/leaderboard\'"]');
        if(rankTab) rankTab.classList.add('active');
    } else if (hash.startsWith('progress')) {
        const statsTab = document.querySelector('.app-tab[onclick="window.location.hash=\'#/progress\'"]');
        if(statsTab) statsTab.classList.add('active');
    } else if (hash === 'bookmarks') {
        const savedTab = document.querySelector('.app-tab[onclick="window.location.hash=\'#/bookmarks\'"]');
        if(savedTab) savedTab.classList.add('active');
    }
}

function updateSidebarLinks() {
    const sidebar = document.getElementById('main-sidebar');
    if (!sidebar) return;

    let hash = window.location.hash.replace(/^#\/?/, '');
    let isRootHome = (!hash || hash === 'home') && (!currentPath || currentPath.length === 0);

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
        let encodedPath = encodeURIComponent(item.path);
        let theme = typeof getAutoTopicTheme === 'function'
            ? getAutoTopicTheme(displayTitle, item.icon || null, idx, usedColorsQ)
            : { i: "📚", c: "#a855f7", bg: "rgba(168,85,247,0.16)", border: "rgba(168,85,247,0.6)", glow: "rgba(168,85,247,0.24)" };

        quickLinksHtml += `
            <a class="action-link colored-link" style="--topic-color:${theme.c}; --topic-border:${theme.border}; --topic-glow:${theme.glow}; --topic-bg:${theme.bg};" onclick="openSidebarItem('${encodedPath}')">
                <span class="link-icon" style="color: ${theme.c};">${theme.i}</span>
                <span class="link-text">${displayTitle}</span>
            </a>`;
    });

    let essentialPracticeHtml = '';
    let usedColorsE = new Set(["#fdb813"]);

    essentialPracticeHtml += `
        <a class="action-link colored-link" style="--topic-color:#fdb813; --topic-border:rgba(253,184,19,0.65); --topic-glow:rgba(253,184,19,0.28); --topic-bg:rgba(253,184,19,0.16);" onclick="jumpToSection(['Daily Quiz Challenge'])">
            <span class="link-icon" style="color: #fdb813;">📅</span>
            <span class="link-text">Daily Quiz Challenge</span>
        </a>`;

    essentialList.forEach((item, idx) => {
        if (item.path === 'Daily Quiz Challenge') return;
        let displayTitle = (item.title || item.path.split(' > ').pop() || '').replace(/^\d+\.\s*/, '');
        let encodedPath = encodeURIComponent(item.path);
        let theme = typeof getAutoTopicTheme === 'function'
            ? getAutoTopicTheme(displayTitle, item.icon || null, idx + 4, usedColorsE)
            : { i: "📝", c: "#06b6d4", bg: "rgba(6,182,212,0.16)", border: "rgba(6,182,212,0.6)", glow: "rgba(6,182,212,0.24)" };

        essentialPracticeHtml += `
            <a class="action-link colored-link" style="--topic-color:${theme.c}; --topic-border:${theme.border}; --topic-glow:${theme.glow}; --topic-bg:${theme.bg};" onclick="openSidebarItem('${encodedPath}')">
                <span class="link-icon" style="color: ${theme.c};">${theme.i}</span>
                <span class="link-text">${displayTitle}</span>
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
// PHASE 3.1: ON-DEMAND LAZY LOADER FOR ADMIN MODULE
// ==========================================
window.__mcqsAdminLoadPromise = null;
let _adminRouteRenderToken = 0;

function _getAppBundleVersion() {
    const el = document.querySelector('script[src*="js/1-config.js"]');
    if (el) {
        const m = (el.getAttribute('src') || '').match(/[?&]v=([^&]+)/);
        if (m && m[1]) return m[1];
    }
    return '107';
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
        script.src = `js/6-admin.js?v=${encodeURIComponent(_getAppBundleVersion())}`;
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

        // Abort render if the user navigated away while the script was downloading
        const currentHash = decodeURIComponent(window.location.hash.replace(/^#\/?/, ''));
        if (currentHash !== 'admin' && currentHash !== 'admin-panel') return;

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

function handleRouting() {
    try {
        if (!dataLoaded) return;
        if (typeof window.__mcqsInterceptQuizExit === 'function' && window.__mcqsInterceptQuizExit()) {
            return;
        }
        let rawHash = window.location.hash.replace(/^#\/?/, ''); 
        let hash = decodeURIComponent(rawHash);
        
        const isAdminRoute = (hash === 'admin' || hash === 'admin-panel');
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
        
        let isRootHome = (!hash || hash === 'home');
        
        const bottomBackBtn = document.getElementById('dynamic-back-container');
        if (bottomBackBtn) bottomBackBtn.style.display = 'none';
        
        if (typeof handlePCBackButton === 'function') handlePCBackButton();
        updateBottomNav(rawHash);
        
        if (isRootHome) {
            currentPath = [];
            if (typeof _renderView === 'function') _renderView();
        } else if (hash === 'custom-setup') {
            if (typeof cwStep1 === 'function') cwStep1();
        } else if (hash.startsWith('path/')) {
            currentPath = hash.replace('path/', '').split('/').filter(Boolean);
            if (typeof _renderView === 'function') _renderView();
            // Automatically check & render any uploaded PDFs at this path (even in parent categories like NCERT Book!)
            ensureUploadedPdfsVisible(currentPath);
        } else if (hash === 'leaderboard') {
            if (typeof _renderLeaderboardOptions === 'function') _renderLeaderboardOptions();
        } else if (hash.startsWith('board/')) {
            if (typeof fetchLiveLeaderboard === 'function') fetchLiveLeaderboard(decodeURIComponent(hash.replace('board/', '')));
        } else if (hash === 'quiz') {
            if (typeof _initiateQuizEngine === 'function') _initiateQuizEngine();
        } else if (hash === 'progress') {
            if (typeof _renderProgressSelection === 'function') _renderProgressSelection();
        } else if (hash.startsWith('progress/')) {
            if (typeof _renderProgressDashboard === 'function') _renderProgressDashboard(decodeURIComponent(hash.split('/')[1]));
        } else if (hash === 'bookmarks') {
            if (typeof _initiateBookmarkQuiz === 'function') _initiateBookmarkQuiz();
        } else if (hash === 'diary') {
            if (typeof _renderDoubtDiary === 'function') _renderDoubtDiary();
        } else if (hash === 'admin') {
            openAdminRoute('login');
        } else if (hash === 'admin-panel') {
            openAdminRoute('panel');
        }
        
        updateSidebarLinks();
    } catch (err) { console.error("Routing Error:", err); }
}

function goHome() { 
    if (typeof currentTimer !== 'undefined' && currentTimer) clearInterval(currentTimer);
    document.body.classList.remove('hide-ai-btn');
    document.body.classList.remove('hide-bottom-bar');
    if (window.location.hash === '#/home' || window.location.hash === '') {
        currentPath = [];
        if (typeof _renderView === 'function') _renderView();
        updateSidebarLinks();
        if (typeof handlePCBackButton === 'function') handlePCBackButton();
    } else {
        window.location.hash = '#/home';
    }
}

function navigateTo(key) { window.location.hash = '#/path/' + [...currentPath, key].map(encodeURIComponent).join('/'); }
function jumpToSection(pathArray) { window.location.hash = '#/path/' + pathArray.map(encodeURIComponent).join('/'); }
function showLeaderboardOptions() { window.location.hash = '#/leaderboard'; }

function goBack() { 
    if (typeof currentTimer !== 'undefined' && currentTimer) clearInterval(currentTimer);
    let rawHash = window.location.hash.replace(/^#\/?/, '');
    let hash = decodeURIComponent(rawHash);

    if (hash.startsWith('path/')) {
        let parts = hash.replace('path/', '').split('/').filter(Boolean);
        if (parts.length > 1) {
            parts.pop();
            jumpToSection(parts);
        } else {
            goHome();
        }
    } else if (hash === 'quiz') {
        if (currentPath && currentPath.length > 0) {
            jumpToSection(currentPath);
        } else {
            goHome();
        }
    } else if (hash.startsWith('board/')) {
        window.location.hash = '#/leaderboard';
    } else if (hash.startsWith('progress/')) {
        window.location.hash = '#/progress';
    } else {
        goHome();
    }
}
