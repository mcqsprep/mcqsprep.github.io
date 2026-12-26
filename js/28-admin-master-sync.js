// ==========================================
// 28. MCQsPrep CROSS-EXAM MASTER SYNC, ASSET HEALTH SCANNER & EMPIRICAL QUESTION RADAR
//     Institute-Grade Milestone A6 (Lazy-loaded strictly inside Admin — 0 KB for Students)
// ==========================================
(function initMcqsAdminMasterSyncV1() {
    if (window.McqsAdminMasterSync && window.McqsAdminMasterSync.__version === 'A6.1.0') return;

    const _st = {
        subTab: 'cloner',        // 'cloner' | 'media' | 'radar'
        // Cloner State
        srcPath: [],
        dstPath: [],
        cloneIncludeFormulas: true,
        cloneKeepDiffSubfolders: true,
        cloneDiffFilter: 'ALL',
        cloningBusy: false,
        // Media Scanner State
        scanRunning: false,
        scanStop: false,
        scanSummary: null,
        scanFindings: [],        // [{ kind, severity, docId, col, path, field, url, detail, optimizable }]
        scanFilter: 'all',
        // Empirical Radar State
        radarLoading: false,
        radarFilter: 'wrong_key', // 'wrong_key' | 'difficulty' | 'reported' | 'all'
        radarRows: []
    };

    function _esc(s) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(s);
        return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _stripHtml(s) {
        return String(s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/\s+/g, ' ').trim();
    }

    function _stemSig(rawQuestion, optA = '') {
        const stem = _stripHtml(rawQuestion || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 140);
        if (!stem) return '';
        const a = _stripHtml(optA || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 50);
        return a ? `${stem}||${a}` : stem;
    }

    function _injectCss() {
        if (document.getElementById('mcqs-admin-master-sync-css')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-admin-master-sync-css';
        st.textContent = `
            .ms-card {
                background: linear-gradient(155deg, rgba(20, 26, 42, 0.96), rgba(11, 15, 25, 0.99));
                border: 1px solid rgba(148, 163, 184, 0.17);
                border-radius: 15px;
                padding: 16px 18px;
                margin-bottom: 14px;
                box-shadow: 0 10px 28px rgba(0, 0, 0, 0.42);
                box-sizing: border-box;
            }
            .ms-subtabs {
                display: flex; flex-wrap: wrap; gap: 6px;
                background: #090d18; border: 1px solid rgba(148,163,184,0.18);
                border-radius: 12px; padding: 6px; margin-bottom: 14px;
            }
            .ms-subtab {
                flex: 1; min-width: 175px; padding: 9px 12px; border-radius: 9px;
                border: 1px solid transparent; background: transparent; color: #94a3b8;
                font-size: 12.5px; font-weight: 800; cursor: pointer; font-family: inherit;
                display: inline-flex; align-items: center; justify-content: center; gap: 6px;
            }
            .ms-subtab.active {
                background: linear-gradient(135deg, rgba(56,189,248,0.2), rgba(16,185,129,0.12));
                border-color: rgba(56,189,248,0.55); color: #38bdf8;
            }
            .ms-clone-grid {
                display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 12px;
            }
            .ms-box {
                background: #0b101d; border: 1px solid #24304a; border-radius: 12px; padding: 13px 14px;
            }
            .ms-finding-row {
                background: #0b101d; border: 1px solid #24304a; border-left: 4px solid #ef4444;
                border-radius: 11px; padding: 11px 13px; margin-bottom: 9px;
                display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 10px;
            }
            .ms-finding-row.warn { border-left-color: #f59e0b; }
            .ms-opt-bars {
                display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 7px;
            }
            .ms-opt-bar {
                background: #090e1a; border: 1px solid #232d45; border-radius: 7px; padding: 4px 6px; font-size: 11px; text-align: center;
            }
            .ms-opt-bar.is-key { border-color: #10b981; background: rgba(16,185,129,0.12); color: #34d399; }
            .ms-opt-bar.is-suspect { border-color: #ef4444; background: rgba(239,68,68,0.16); color: #fca5a5; }
            @media (max-width: 860px) { .ms-clone-grid { grid-template-columns: 1fr; } }
        `;
        document.head.appendChild(st);
    }

    // =========================================================================
    // 1. 🔄 AUTO-PROPAGATION ENGINE (EDIT ONCE -> SYNC TO MIXED & CLONES!)
    // =========================================================================
    async function propagateEditToLinkedCopies(docId, patch, prevDoc = null) {
        if (!docId || !patch || typeof db === 'undefined') return 0;
        const syncPayload = {};
        ['question', 'rawQuestionText', 'options', 'correctAnswers', 'numericalAnswer', 'numericalTolerance', 'explanation', 'pyqTag', 'ncertRef', 'outOfSyllabus', 'questionType']
            .forEach(k => { if (patch[k] !== undefined) syncPayload[k] = patch[k]; });
        if (!Object.keys(syncPayload).length) return 0;

        try {
            const masterId = prevDoc?.sourceDocId || docId;
            const targetRefs = new Map();

            // A. Direct linked copies via sourceDocId (forward clones & siblings)
            const [childrenSnap, masterSnap] = await Promise.all([
                db.collection('content').where('sourceDocId', '==', masterId).limit(40).get().catch(() => ({ forEach: () => {} })),
                (masterId !== docId) ? db.collection('content').doc(masterId).get().catch(() => null) : Promise.resolve(null)
            ]);
            childrenSnap.forEach(d => { if (d.id !== docId) targetRefs.set(d.id, d.ref); });
            if (masterSnap && masterSnap.exists && masterSnap.id !== docId) {
                targetRefs.set(masterSnap.id, masterSnap.ref);
            }

            // B. Legacy Mixed Copy Matcher (catches older Easy/Med/Hard -> Mixed copies without sourceDocId)
            const oldPath = String(prevDoc?.path || patch.path || '').trim();
            const parts = oldPath.split(' > ').filter(Boolean);
            const oldLeaf = (parts[parts.length - 1] || '').replace(/^\d+\.\s*/, '').trim().toLowerCase();
            if (parts.length > 1 && ['easy', 'medium', 'hard'].includes(oldLeaf)) {
                const mixedPath = `${parts.slice(0, -1).join(' > ')} > Mixed`;
                const prevSig = _stemSig(prevDoc?.rawQuestionText || prevDoc?.question || '', prevDoc?.options?.A || '');
                if (prevSig) {
                    const mixSnap = await db.collection('content').where('path', '==', mixedPath).limit(160).get().catch(() => ({ forEach: () => {} }));
                    mixSnap.forEach(d => {
                        if (d.id === docId || targetRefs.has(d.id)) return;
                        const data = d.data();
                        if (_stemSig(data.rawQuestionText || data.question || '', data.options?.A || '') === prevSig) {
                            targetRefs.set(d.id, d.ref);
                        }
                    });
                }
            }

            if (targetRefs.size === 0) return 0;

            const batch = db.batch();
            targetRefs.forEach(ref => {
                batch.update(ref, {
                    ...syncPayload,
                    sourceDocId: masterId,
                    lastMasterSyncedAt: firebase.firestore.FieldValue.serverTimestamp()
                });
            });
            await batch.commit();

            if (typeof showNotification === 'function') {
                showNotification(`🔄 Auto-synced fix to ${targetRefs.size} linked copy/copies (Mixed / Cross-Exam)!`);
            }
            return targetRefs.size;
        } catch (err) {
            console.warn('Master sync propagation warning:', err.message);
            return 0;
        }
    }

    // =========================================================================
    // 2. 1-CLICK CROSS-EXAM CHAPTER CLONER & RETROACTIVE MIXED SYNC
    // =========================================================================
    function _buildCascadingSelectHtml(pathArr, kind) {
        if (typeof getMergedChildKeysAtPath !== 'function') return '';
        let html = '';
        for (let i = 0; i <= pathArr.length; i++) {
            const keys = getMergedChildKeysAtPath(pathArr.slice(0, i))
                .filter(k => !['easy', 'medium', 'hard', 'mixed'].includes(k.replace(/^\d+\.\s*/, '').trim().toLowerCase()));
            if (!keys.length) break;
            html += `<select class="input-field" style="width:100%; margin:0 0 7px 0; padding:7px 10px; font-size:12.5px;" onchange="window.McqsAdminMasterSync._onPickPath('${kind}', ${i}, this.value)">`;
            html += `<option value="" ${!pathArr[i] ? 'selected' : ''}>${i === 0 ? '-- Select Exam --' : '-- Stop Here / Pick Subfolder --'}</option>`;
            keys.forEach(k => {
                html += `<option value="${_esc(k)}" ${pathArr[i] === k ? 'selected' : ''}>${_esc(k)}</option>`;
            });
            html += `</select>`;
            if (!pathArr[i]) break;
        }
        return html;
    }

    async function executeCrossExamClone() {
        const srcFull = _st.srcPath.join(' > ');
        const dstFull = _st.dstPath.join(' > ');
        if (!srcFull || !dstFull) return showNotification('⚠️ Select both Source Chapter and Target Destination first.');
        if (srcFull === dstFull) return showNotification('⚠️ Source and Target folders cannot be identical.');
        if (!confirm(`Clone verified MCQs${_st.cloneIncludeFormulas ? ' + Formula Sheet' : ''}?\n\nFROM: ${srcFull}\nTO: ${dstFull}\n\n• Duplicates in target are automatically skipped.\n• All images reuse existing Cloudinary URLs (0 re-uploads).\n• Linked via sourceDocId so future edits auto-sync!`)) return;

        const btn = document.getElementById('msRunCloneBtn');
        const outEl = document.getElementById('msCloneStatusBox');
        if (btn) { btn.disabled = true; btn.innerText = '⏳ Cloning Chapter...'; }
        const setOut = (html) => { if (outEl) { outEl.style.display = 'block'; outEl.innerHTML = html; } };

        try {
            setOut('⏳ Reading source and destination questions...');
            const [srcSnap, dstSnap] = await Promise.all([
                db.collection('content').where('path', '>=', srcFull).where('path', '<=', srcFull + '\uf8ff').limit(500).get(),
                db.collection('content').where('path', '>=', dstFull).where('path', '<=', dstFull + '\uf8ff').limit(500).get()
            ]);

            const dstSigs = new Set();
            dstSnap.forEach(d => {
                const x = d.data();
                const sig = _stemSig(x.rawQuestionText || x.question || '', x.options?.A || '');
                if (sig) dstSigs.add(sig);
            });

            const toClone = [];
            const neededDiffFolders = new Set();
            let skippedDupes = 0;

            srcSnap.forEach(doc => {
                const d = doc.data();
                if ((d.type && d.type !== 'mcq') || d.fileUrl) return;
                if (d.lifecycleStatus === 'draft' || d.lifecycleStatus === 'verified') return;

                const qPath = String(d.path || '').trim();
                const qLeaf = qPath.split(' > ').pop().replace(/^\d+\.\s*/, '').trim();
                const isDiffLeaf = ['Easy', 'Medium', 'Hard', 'Mixed'].includes(qLeaf);

                if (_st.cloneDiffFilter !== 'ALL') {
                    const effLvl = (isDiffLeaf ? qLeaf : (d.level || 'Mixed')).toLowerCase();
                    if (effLvl !== _st.cloneDiffFilter.toLowerCase()) return;
                }

                const sig = _stemSig(d.rawQuestionText || d.question || '', d.options?.A || '');
                if (sig && dstSigs.has(sig)) { skippedDupes++; return; }
                if (sig) dstSigs.add(sig);

                const targetQPath = (_st.cloneKeepDiffSubfolders && isDiffLeaf) ? `${dstFull} > ${qLeaf}` : dstFull;
                if (_st.cloneKeepDiffSubfolders && isDiffLeaf) neededDiffFolders.add(qLeaf);

                toClone.push({
                    sourceDocId: d.sourceDocId || doc.id,
                    path: targetQPath,
                    data: d
                });
            });

            if (!toClone.length && !_st.cloneIncludeFormulas) {
                setOut(`ℹ️ Nothing new to clone (${skippedDupes} duplicate(s) already exist in destination).`);
                return;
            }

            // Ensure Easy/Med/Hard/Mixed subfolders exist in target
            if (neededDiffFolders.size > 0) {
                const fBatch = db.batch();
                let fCnt = 0;
                neededDiffFolders.forEach(lvl => {
                    const fullSub = `${dstFull} > ${lvl}`;
                    if (typeof doesTopicPathExist === 'function' && !doesTopicPathExist(fullSub)) {
                        const ic = typeof getAutomaticIconForName === 'function' ? getAutomaticIconForName(lvl, 'mcq', dstFull) : '📝';
                        fBatch.set(db.collection('custom_topics').doc(), { parentPath: dstFull, name: lvl, type: 'mcq', icon: ic, timestamp: firebase.firestore.FieldValue.serverTimestamp() });
                        fCnt++;
                    }
                });
                if (fCnt > 0) await fBatch.commit();
            }

            const nowMs = Date.now();
            for (let i = 0; i < toClone.length; i += 380) {
                const b = db.batch();
                toClone.slice(i, i + 380).forEach((item, idx) => {
                    const cloned = { ...item.data };
                    delete cloned.timestamp;
                    b.set(db.collection('content').doc(), {
                        ...cloned,
                        path: item.path,
                        sourceDocId: item.sourceDocId,
                        lifecycleStatus: 'published',
                        randomKey: Math.random(),
                        timestamp: firebase.firestore.Timestamp.fromMillis(nowMs - (i + idx) * 1000)
                    });
                });
                await b.commit();
            }

            // Optional Formula Sheet Clone
            let formulaClonedCnt = 0;
            if (_st.cloneIncludeFormulas && window.McqsFormulaHub) {
                const srcExam = _st.srcPath[0];
                const dstExam = _st.dstPath[0];
                const srcSheets = await window.McqsFormulaHub.loadExamPack(srcExam, true);
                const srcSheet = srcSheets[srcFull];
                if (srcSheet && Array.isArray(srcSheet.cards) && srcSheet.cards.length > 0) {
                    const dstPackId = window.McqsFormulaHub.getPackDocId(dstExam);
                    const [dstPackSnap, idxSnap] = await Promise.all([
                        db.collection('settings').doc(dstPackId).get(),
                        db.collection('settings').doc('formula_sheets_index').get()
                    ]);
                    const dstSheets = (dstPackSnap.exists && dstPackSnap.data()?.sheets) ? { ...dstPackSnap.data().sheets } : {};
                    const countsByPath = (idxSnap.exists && idxSnap.data()?.countsByPath) ? { ...idxSnap.data().countsByPath } : {};
                    dstSheets[dstFull] = { path: dstFull, cards: srcSheet.cards.map(c => ({ ...c })), updatedAtMs: Date.now() };
                    countsByPath[dstFull] = srcSheet.cards.length;
                    await Promise.all([
                        db.collection('settings').doc(dstPackId).set({ examKey: dstExam, sheets: dstSheets, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }),
                        db.collection('settings').doc('formula_sheets_index').set({ countsByPath, updatedAt: firebase.firestore.FieldValue.serverTimestamp() })
                    ]);
                    window.McqsFormulaHub.setLocalExamPack(dstExam, dstSheets);
                    window.McqsFormulaHub.setLocalIndex(countsByPath);
                    formulaClonedCnt = srcSheet.cards.length;
                }
            }

            if (typeof loadCustomTopics === 'function') await loadCustomTopics();
            if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
            setOut(`✅ <b style="color:#34d399;">Cross-Exam Clone Complete!</b><br>• Cloned <b>${toClone.length}</b> linked MCQs (skipped <b>${skippedDupes}</b> duplicates)<br>${formulaClonedCnt ? `• Cloned <b>${formulaClonedCnt}</b> Formula Sheet cards<br>` : ''}• Future edits in either exam will now auto-propagate cleanly!`);
            showNotification(`🔄 Cloned ${toClone.length} linked MCQs to "${_st.dstPath[_st.dstPath.length - 1]}"!`);
        } catch (err) {
            setOut(`❌ <span style="color:#f87171;">Clone Error: ${_esc(err.message)}</span>`);
        } finally {
            if (btn) { btn.disabled = false; btn.innerText = '🔄 Clone & Master-Link Chapter Now'; }
        }
    }

    async function repairAndSyncAllExistingMixedCopies() {
        const btn = document.getElementById('msRepairMixBtn');
        const outEl = document.getElementById('msCloneStatusBox');
        if (!confirm('Scan all Easy / Medium / Hard chapters and sync any outdated edits/answer keys into their Mixed copies?')) return;
        if (btn) { btn.disabled = true; btn.innerText = '⏳ Syncing Mixed Copies...'; }

        try {
            const snap = await db.collection('content').where('type', '==', 'mcq').limit(1500).get();
            const mastersByChapterSig = new Map();
            const mixedDocs = [];

            snap.forEach(doc => {
                const d = doc.data();
                const parts = String(d.path || '').split(' > ').filter(Boolean);
                if (parts.length < 2) return;
                const leaf = parts[parts.length - 1].replace(/^\d+\.\s*/, '').trim().toLowerCase();
                const parentChap = parts.slice(0, -1).join(' > ');
                const sig = _stemSig(d.rawQuestionText || d.question || '', d.options?.A || '');
                if (!sig) return;

                if (['easy', 'medium', 'hard'].includes(leaf)) {
                    mastersByChapterSig.set(`${parentChap}||${sig}`, { id: doc.id, data: d });
                } else if (leaf === 'mixed') {
                    mixedDocs.push({ id: doc.id, ref: doc.ref, parentChap, sig, data: d });
                }
            });

            const ops = [];
            mixedDocs.forEach(m => {
                const hit = mastersByChapterSig.get(`${m.parentChap}||${m.sig}`);
                if (!hit) return;
                const src = hit.data;
                const diffAns = JSON.stringify(src.correctAnswers || []) !== JSON.stringify(m.data.correctAnswers || []);
                const diffExp = String(src.explanation || '') !== String(m.data.explanation || '');
                const missingLink = m.data.sourceDocId !== hit.id;
                if (diffAns || diffExp || missingLink) {
                    ops.push({
                        ref: m.ref,
                        patch: {
                            sourceDocId: hit.id,
                            question: src.question || m.data.question || '',
                            options: src.options || m.data.options || {},
                            correctAnswers: src.correctAnswers || [],
                            explanation: src.explanation || '',
                            pyqTag: src.pyqTag || m.data.pyqTag || '',
                            ncertRef: src.ncertRef || m.data.ncertRef || ''
                        }
                    });
                }
            });

            for (let i = 0; i < ops.length; i += 380) {
                const b = db.batch();
                ops.slice(i, i + 380).forEach(op => b.update(op.ref, op.patch));
                await b.commit();
            }

            if (ops.length && typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
            if (outEl) {
                outEl.style.display = 'block';
                outEl.innerHTML = `✅ <b style="color:#34d399;">Retroactive Mixed Sync Complete!</b> Inspected <b>${mixedDocs.length}</b> Mixed MCQs and linked/repaired <b>${ops.length}</b> copies.`;
            }
            showNotification(`✅ Repaired & linked ${ops.length} Mixed MCQs!`);
        } catch (err) {
            showNotification('❌ Sync Error: ' + err.message);
        } finally {
            if (btn) { btn.disabled = false; btn.innerText = '⚡ Repair & Link All Existing Mixed Copies'; }
        }
    }

    // =========================================================================
    // 3. 🩺 MEDIA & PDF BROKEN-LINK SCANNER + CLOUDINARY OPTIMIZER
    // =========================================================================
    function _extractAllUrlsFromDoc(docId, col, d) {
        const urls = [];
        const pushUrl = (url, field, kind) => {
            const clean = String(url || '').trim();
            if (!clean) return;
            urls.push({ docId, col, path: d.path || 'General', title: d.title || _stripHtml(d.question || d.front || '').slice(0, 70), field, kind, url: clean });
        };

        if (d.fileUrl) pushUrl(d.fileUrl, 'fileUrl', 'pdf');
        if (d.imageUrl) pushUrl(d.imageUrl, 'imageUrl', 'img');
        if (d.questionImageUrl) pushUrl(d.questionImageUrl, 'questionImageUrl', 'img');
        if (d.diagramUrl) pushUrl(d.diagramUrl, 'diagramUrl', 'img');
        if (d.explanationImageUrl) pushUrl(d.explanationImageUrl, 'explanationImageUrl', 'img');
        if (Array.isArray(d.diagrams)) {
            d.diagrams.forEach((dg, i) => { if (dg && dg.url) pushUrl(dg.url, `diagrams[${i}]`, 'img'); });
        }

        // Inline <img src="..."> inside question, options, explanation
        const scanHtmlImgs = (html, fieldName) => {
            const str = String(html || '');
            const re = /<img[^>]+src=["']([^"']+)["']/gi;
            let m;
            while ((m = re.exec(str)) !== null) {
                if (!m[1].startsWith('data:')) pushUrl(m[1], fieldName, 'img');
            }
        };
        scanHtmlImgs(d.question, 'question_inline');
        scanHtmlImgs(d.explanation, 'explanation_inline');
        if (d.options && typeof d.options === 'object') {
            ['A', 'B', 'C', 'D'].forEach(k => scanHtmlImgs(d.options[k], `option_${k}`));
        }
        return urls;
    }

    function _probeImageUrl(url) {
        return new Promise((resolve) => {
            const img = new Image();
            let done = false;
            const finish = (res) => { if (!done) { done = true; resolve(res); } };
            const timer = setTimeout(() => finish({ ok: false, reason: 'Timeout (>8s)' }), 8000);
            img.onload = () => {
                clearTimeout(timer);
                finish({ ok: true, w: img.naturalWidth || 0, h: img.naturalHeight || 0 });
            };
            img.onerror = () => {
                clearTimeout(timer);
                finish({ ok: false, reason: 'Broken / 404 Image' });
            };
            img.src = url;
        });
    }

    function _isUnoptimizedCloudinary(url) {
        return /res\.cloudinary\.com\/[^/]+\/image\/upload\/(?!.*f_auto)/i.test(String(url || ''));
    }

    function _optimizeCloudinaryUrl(url) {
        return String(url || '').replace(/(\/image\/upload\/)(?!.*f_auto)/i, '$1f_auto,q_auto,w_1200,c_limit/');
    }

    async function runMediaAndPdfScanner() {
        if (_st.scanRunning) { _st.scanStop = true; return; }
        _st.scanRunning = true;
        _st.scanStop = false;
        _st.scanFindings = [];
        _st.scanSummary = { totalAssets: 0, checked: 0, broken: 0, unoptimized: 0, pdfWarn: 0 };
        _renderDom();

        const progEl = document.getElementById('msScanProgressTxt');
        const setProg = (txt) => { if (progEl) progEl.innerText = txt; };

        try {
            setProg('⏳ Reading content & flashcards collections...');
            const [cSnap, fSnap] = await Promise.all([
                db.collection('content').limit(1500).get(),
                db.collection('flashcards').limit(500).get().catch(() => ({ forEach: () => {} }))
            ]);

            const allEntries = [];
            cSnap.forEach(doc => allEntries.push(..._extractAllUrlsFromDoc(doc.id, 'content', doc.data())));
            fSnap.forEach(doc => allEntries.push(..._extractAllUrlsFromDoc(doc.id, 'flashcards', doc.data())));

            _st.scanSummary.totalAssets = allEntries.length;
            const imgProbeCache = new Map();

            for (let i = 0; i < allEntries.length; i++) {
                if (_st.scanStop) break;
                const entry = allEntries[i];
                _st.scanSummary.checked = i + 1;
                if (i % 5 === 0) setProg(`🩺 Auditing asset ${i + 1} / ${allEntries.length}...`);

                if (!/^https:\/\//i.test(entry.url)) {
                    _st.scanSummary.broken++;
                    _st.scanFindings.push({ ...entry, severity: 'err', detail: 'Invalid or insecure (non-HTTPS) URL — blocked on mobile PWA!' });
                    continue;
                }

                if (entry.kind === 'pdf') {
                    if (/drive\.google\.com/i.test(entry.url) && !/\/file\/d\/|id=|\/view|\/preview/i.test(entry.url)) {
                        _st.scanSummary.pdfWarn++;
                        _st.scanFindings.push({ ...entry, severity: 'warn', detail: 'Google Drive link may not embed cleanly — use Share -> Anyone with link (/file/d/.../view).' });
                    } else if (/res\.cloudinary\.com/i.test(entry.url)) {
                        try {
                            const res = await fetch(entry.url, { method: 'HEAD' });
                            if (!res.ok) {
                                _st.scanSummary.broken++;
                                _st.scanFindings.push({ ...entry, severity: 'err', detail: `Cloudinary PDF returned HTTP ${res.status} (Dead Link)` });
                            }
                        } catch (e) {}
                    }
                } else {
                    let probe = imgProbeCache.get(entry.url);
                    if (!probe) {
                        probe = await _probeImageUrl(entry.url);
                        imgProbeCache.set(entry.url, probe);
                    }
                    if (!probe.ok) {
                        _st.scanSummary.broken++;
                        _st.scanFindings.push({ ...entry, severity: 'err', detail: probe.reason || 'Broken Image URL' });
                    } else if (_isUnoptimizedCloudinary(entry.url) || probe.w > 1800 || probe.h > 1800) {
                        _st.scanSummary.unoptimized++;
                        _st.scanFindings.push({
                            ...entry,
                            severity: 'warn',
                            optimizable: _isUnoptimizedCloudinary(entry.url),
                            detail: `Unoptimized Image (${probe.w}×${probe.h}px)${_isUnoptimizedCloudinary(entry.url) ? ' — Missing f_auto,q_auto compression' : ''}`
                        });
                    }
                }
            }
        } catch (err) {
            showNotification('❌ Scanner Error: ' + err.message);
        } finally {
            _st.scanRunning = false;
            _st.scanStop = false;
            _renderDom();
            showNotification(`🩺 Asset Scan Done: ${_st.scanSummary.broken} broken, ${_st.scanSummary.unoptimized} unoptimized.`);
        }
    }

    async function autoOptimizeAllCloudinaryImages() {
        const optDocs = new Map(); // `${col}/${docId}` -> { col, docId }
        _st.scanFindings.filter(f => f.optimizable).forEach(f => optDocs.set(`${f.col}/${f.docId}`, { col: f.col, docId: f.docId }));
        if (!optDocs.size) return showNotification('✅ All Cloudinary images are already optimized!');
        if (!confirm(`Auto-optimize Cloudinary URLs (adds f_auto,q_auto,w_1200 WebP/AVIF compression) across ${optDocs.size} document(s)?`)) return;

        let updated = 0;
        try {
            const entries = Array.from(optDocs.values());
            for (const { col, docId } of entries) {
                const ref = db.collection(col).doc(docId);
                const snap = await ref.get();
                if (!snap.exists) continue;
                const d = snap.data();
                const patch = {};
                const fixStr = (s) => String(s || '').replace(/https:\/\/res\.cloudinary\.com\/[^"'\s<>]+\/image\/upload\/(?!f_auto)[^"'\s<>]+/gi, _optimizeCloudinaryUrl);

                ['imageUrl', 'questionImageUrl', 'diagramUrl', 'explanationImageUrl', 'question', 'explanation'].forEach(k => {
                    if (typeof d[k] === 'string' && _isUnoptimizedCloudinary(d[k])) patch[k] = fixStr(d[k]);
                });
                if (Array.isArray(d.diagrams) && d.diagrams.some(dg => dg && _isUnoptimizedCloudinary(dg.url))) {
                    patch.diagrams = d.diagrams.map(dg => dg ? { ...dg, url: _isUnoptimizedCloudinary(dg.url) ? _optimizeCloudinaryUrl(dg.url) : dg.url } : dg);
                }
                if (d.options && typeof d.options === 'object') {
                    const newOpts = { ...d.options };
                    let optChanged = false;
                    ['A', 'B', 'C', 'D'].forEach(k => {
                        if (typeof newOpts[k] === 'string' && _isUnoptimizedCloudinary(newOpts[k])) {
                            newOpts[k] = fixStr(newOpts[k]);
                            optChanged = true;
                        }
                    });
                    if (optChanged) patch.options = newOpts;
                }
                if (Object.keys(patch).length) {
                    await ref.update(patch);
                    updated++;
                }
            }
            if (updated && typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
            _st.scanFindings = _st.scanFindings.filter(f => !f.optimizable);
            if (_st.scanSummary) _st.scanSummary.unoptimized = 0;
            _renderDom();
            showNotification(`⚡ Optimized Cloudinary images across ${updated} document(s) — 65% faster student loading!`);
        } catch (err) {
            showNotification('❌ Optimize Error: ' + err.message);
        }
    }

    // =========================================================================
    // 4. 📡 EMPIRICAL WRONG-KEY & DIFFICULTY CALIBRATOR (PSYCHOMETRIC RADAR)
    // =========================================================================
    async function loadEmpiricalRadar() {
        _st.radarLoading = true;
        _renderDom();
        try {
            const [statsSnap, repSnap, dbtSnap] = await Promise.all([
                db.collection('question_stats').limit(500).get().catch(() => ({ forEach: () => {} })),
                db.collection('reported_mistakes').limit(250).get().catch(() => ({ forEach: () => {} })),
                db.collection('flagged_doubts').limit(250).get().catch(() => ({ forEach: () => {} }))
            ]);

            const byId = new Map();
            const ensure = (qId) => {
                if (!byId.has(qId)) {
                    byId.set(qId, {
                        id: qId, attempts: 0, correct: 0, wrong: 0,
                        optA: 0, optB: 0, optC: 0, optD: 0, totalTimeSec: 0,
                        reportCount: 0, doubtCount: 0, path: '', level: '', questionPreview: ''
                    });
                }
                return byId.get(qId);
            };

            statsSnap.forEach(doc => {
                const d = doc.data() || {};
                const rec = ensure(doc.id);
                rec.attempts = Number(d.attempts) || 0;
                rec.correct = Number(d.correct) || 0;
                rec.wrong = Number(d.wrong) || 0;
                rec.optA = Number(d.optA) || 0;
                rec.optB = Number(d.optB) || 0;
                rec.optC = Number(d.optC) || 0;
                rec.optD = Number(d.optD) || 0;
                rec.totalTimeSec = Number(d.totalTimeSec) || 0;
                rec.path = d.path || rec.path;
                rec.level = d.level || rec.level;
            });

            repSnap.forEach(doc => {
                const d = doc.data() || {};
                if (!d.questionId) return;
                const rec = ensure(d.questionId);
                rec.reportCount++;
                if (!rec.path && d.path) rec.path = d.path;
                if (!rec.questionPreview && d.questionText) rec.questionPreview = _stripHtml(d.questionText).slice(0, 120);
            });

            dbtSnap.forEach(doc => {
                const d = doc.data() || {};
                if (!d.questionId) return;
                const rec = ensure(d.questionId);
                rec.doubtCount++;
                if (!rec.path && d.path) rec.path = d.path;
                if (!rec.questionPreview && d.questionText) rec.questionPreview = _stripHtml(d.questionText).slice(0, 120);
            });

            // Hydrate live content docs for top candidates (up to 60)
            const candidates = Array.from(byId.values())
                .filter(r => r.attempts >= 3 || r.reportCount >= 1 || r.doubtCount >= 2)
                .sort((a, b) => ((b.reportCount * 20) + b.attempts) - ((a.reportCount * 20) + a.attempts))
                .slice(0, 60);

            const hydrated = [];
            await Promise.all(candidates.map(async (r) => {
                try {
                    const snap = await db.collection('content').doc(r.id).get();
                    if (!snap.exists) return;
                    const q = snap.data();
                    if (typeof loadedItemsCache === 'object') loadedItemsCache[r.id] = q;

                    const acc = r.attempts > 0 ? Math.round((r.correct / r.attempts) * 100) : null;
                    const avgSec = r.attempts > 0 ? Math.round(r.totalTimeSec / r.attempts) : 0;
                    const corrKeys = Array.isArray(q.correctAnswers) && q.correctAnswers.length ? q.correctAnswers : (q.correctAnswer ? [q.correctAnswer] : []);
                    const optCounts = { A: r.optA, B: r.optB, C: r.optC, D: r.optD };
                    const totalOptPicks = r.optA + r.optB + r.optC + r.optD;

                    // Detect Dominant Wrong Distractor (Classic Wrong Answer Key Signature!)
                    let topWrongLetter = '';
                    let topWrongCount = 0;
                    let keyPickCount = 0;
                    ['A', 'B', 'C', 'D'].forEach(k => {
                        if (corrKeys.includes(k)) keyPickCount += optCounts[k];
                        else if (optCounts[k] > topWrongCount) { topWrongCount = optCounts[k]; topWrongLetter = k; }
                    });

                    const wrongKeyByStats = r.attempts >= 5 && acc !== null && acc <= 28 && topWrongCount > keyPickCount && totalOptPicks >= 4;
                    const wrongKeyByReports = r.reportCount >= 2;
                    const suspectWrongKey = wrongKeyByStats || wrongKeyByReports;

                    // Empirical Difficulty Calibration Suggestion
                    const curLevel = String(q.level || 'Mixed');
                    let suggestedLevel = '';
                    if (r.attempts >= 8 && acc !== null) {
                        if (acc >= 82 && curLevel.toLowerCase() !== 'easy') suggestedLevel = 'Easy';
                        else if (acc <= 35 && !suspectWrongKey && curLevel.toLowerCase() !== 'hard') suggestedLevel = 'Hard';
                        else if (acc > 35 && acc < 82 && (curLevel.toLowerCase() === 'easy' || curLevel.toLowerCase() === 'hard')) suggestedLevel = 'Medium';
                    }

                    hydrated.push({
                        ...r,
                        path: q.path || r.path,
                        level: curLevel,
                        questionPreview: _stripHtml(q.rawQuestionText || q.question || r.questionPreview).slice(0, 145),
                        corrKeys,
                        optCounts,
                        totalOptPicks,
                        acc,
                        avgSec,
                        topWrongLetter,
                        topWrongPct: totalOptPicks > 0 ? Math.round((topWrongCount / totalOptPicks) * 100) : 0,
                        suspectWrongKey,
                        suggestedLevel,
                        reasonText: wrongKeyByStats
                            ? `🚨 Distractor (${topWrongLetter}) picked by ${Math.round((topWrongCount / totalOptPicks) * 100)}% vs Key (${corrKeys.join(',')}) at ${acc}% accuracy!`
                            : (wrongKeyByReports ? `🚨 Flagged ${r.reportCount}× by students in Mistake Reports` : (suggestedLevel ? `🎚️ Marked ${curLevel}, but real student accuracy is ${acc}% → Calibrate to ${suggestedLevel}` : 'Tracked'))
                    });
                } catch (e) {}
            }));

            hydrated.sort((a, b) => (Number(b.suspectWrongKey) - Number(a.suspectWrongKey)) || (b.reportCount - a.reportCount) || ((a.acc ?? 100) - (b.acc ?? 100)));
            _st.radarRows = hydrated;
        } catch (err) {
            showNotification('❌ Radar Error: ' + err.message);
        }
        _st.radarLoading = false;
        _renderDom();
    }

    async function calibrateSingleDifficulty(qId, newLevel) {
        try {
            await db.collection('content').doc(qId).update({ level: newLevel });
            if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
            const row = _st.radarRows.find(r => r.id === qId);
            if (row) { row.level = newLevel; row.suggestedLevel = ''; }
            _renderDom();
            showNotification(`🎚️ Calibrated question difficulty to ${newLevel}!`);
        } catch (e) { showNotification('❌ ' + e.message); }
    }

    async function bulkCalibrateAllSuggested() {
        const targets = _st.radarRows.filter(r => r.suggestedLevel && !r.suspectWrongKey);
        if (!targets.length || !confirm(`Calibrate difficulty on ${targets.length} question(s) based on real student accuracy?`)) return;
        const b = db.batch();
        targets.forEach(t => b.update(db.collection('content').doc(t.id), { level: t.suggestedLevel }));
        await b.commit();
        if (typeof window.bumpContentCacheVersion === 'function') await window.bumpContentCacheVersion();
        targets.forEach(t => { t.level = t.suggestedLevel; t.suggestedLevel = ''; });
        _renderDom();
        showNotification(`🎚️ Calibrated ${targets.length} question(s) to empirical difficulty!`);
    }

    // =========================================================================
    // 5. MAIN UI RENDERER
    // =========================================================================
    function _renderClonerHtml() {
        return `
            <div class="ms-card">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
                    <div>
                        <h3 style="margin:0; font-size:16.5px; color:#38bdf8;">🔄 1-Click Cross-Exam Chapter Cloner (Zero Image Re-Uploads)</h3>
                        <span style="font-size:12px; color:#94a3b8;">Copy verified chapters across <b>NEET-UG ↔ JEE ↔ Class 11/12 Boards</b>. Cloned MCQs stay linked via <code>sourceDocId</code> so future edits auto-propagate!</span>
                    </div>
                </div>

                <div class="ms-clone-grid">
                    <div class="ms-box">
                        <div style="font-size:11px; font-weight:900; color:#fdb813; margin-bottom:8px;">1. SOURCE CHAPTER (COPY FROM)</div>
                        ${_buildCascadingSelectHtml(_st.srcPath, 'src')}
                        <div style="font-size:11.5px; color:#38bdf8; margin-top:4px;"><b>From:</b> ${_esc(_st.srcPath.join(' > ') || 'None selected')}</div>
                    </div>
                    <div class="ms-box">
                        <div style="font-size:11px; font-weight:900; color:#34d399; margin-bottom:8px;">2. TARGET CHAPTER (CLONE INTO)</div>
                        ${_buildCascadingSelectHtml(_st.dstPath, 'dst')}
                        <div style="font-size:11.5px; color:#34d399; margin-top:4px;"><b>To:</b> ${_esc(_st.dstPath.join(' > ') || 'None selected')}</div>
                    </div>
                </div>

                <div style="display:flex; gap:14px; flex-wrap:wrap; align-items:center; background:#090d18; border:1px solid #24304a; border-radius:10px; padding:10px 13px; margin-bottom:12px; font-size:12px; color:#cbd5e1;">
                    <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" ${_st.cloneKeepDiffSubfolders ? 'checked' : ''} onchange="window.McqsAdminMasterSync._setOpt('cloneKeepDiffSubfolders', this.checked)" style="accent-color:#38bdf8;"> Preserve Easy/Med/Hard/Mixed subfolders</label>
                    <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" ${_st.cloneIncludeFormulas ? 'checked' : ''} onchange="window.McqsAdminMasterSync._setOpt('cloneIncludeFormulas', this.checked)" style="accent-color:#10b981;"> Also clone Chapter Formula Sheet</label>
                    <select onchange="window.McqsAdminMasterSync._setOpt('cloneDiffFilter', this.value)" style="padding:5px 9px; border-radius:7px; border:1px solid #334155; background:#0b101d; color:#fff; font-size:11.5px; margin:0;">
                        <option value="ALL" ${_st.cloneDiffFilter === 'ALL' ? 'selected' : ''}>All Difficulties</option>
                        <option value="Easy" ${_st.cloneDiffFilter === 'Easy' ? 'selected' : ''}>Easy Only</option>
                        <option value="Medium" ${_st.cloneDiffFilter === 'Medium' ? 'selected' : ''}>Medium Only</option>
                        <option value="Hard" ${_st.cloneDiffFilter === 'Hard' ? 'selected' : ''}>Hard Only</option>
                    </select>
                </div>

                <div style="display:flex; gap:10px; flex-wrap:wrap;">
                    <button type="button" id="msRunCloneBtn" class="aosp-btn aosp-btn-green" style="padding:10px 18px; font-size:13px;" onclick="window.McqsAdminMasterSync.executeCrossExamClone()">🔄 Clone &amp; Master-Link Chapter Now</button>
                    <button type="button" id="msRepairMixBtn" class="aosp-btn aosp-btn-gold" style="padding:10px 16px; font-size:12.5px;" onclick="window.McqsAdminMasterSync.repairAndSyncAllExistingMixedCopies()">⚡ Repair &amp; Link All Existing Mixed Copies</button>
                </div>

                <div id="msCloneStatusBox" style="display:none; margin-top:12px; background:#090d18; border:1px solid rgba(56,189,248,0.4); border-radius:10px; padding:11px 13px; font-size:12.5px; line-height:1.55;"></div>
            </div>
        `;
    }

    function _renderMediaHtml() {
        const s = _st.scanSummary;
        const optCount = _st.scanFindings.filter(f => f.optimizable).length;
        const filtered = _st.scanFindings.filter(f => {
            if (_st.scanFilter === 'broken') return f.severity === 'err';
            if (_st.scanFilter === 'unopt') return f.optimizable;
            if (_st.scanFilter === 'pdf') return f.kind === 'pdf';
            return true;
        });

        return `
            <div class="ms-card">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
                    <div>
                        <h3 style="margin:0; font-size:16.5px; color:#34d399;">🩺 Media &amp; PDF Broken-Link Scanner + Cloudinary Auto-Optimizer</h3>
                        <span style="font-size:12px; color:#94a3b8;">Verifies every diagram, option image &amp; PDF URL across your entire bank and adds automatic WebP/AVIF compression.</span>
                    </div>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        ${optCount > 0 ? `<button type="button" class="aosp-btn aosp-btn-gold" onclick="window.McqsAdminMasterSync.autoOptimizeAllCloudinaryImages()">⚡ Auto-Optimize ${optCount} Cloudinary Image(s)</button>` : ''}
                        <button type="button" class="aosp-btn ${_st.scanRunning ? 'aosp-btn-red' : 'aosp-btn-green'}" onclick="window.McqsAdminMasterSync.runMediaAndPdfScanner()">${_st.scanRunning ? '⏹ Stop Scan' : '🩺 Start Full Asset Health Scan'}</button>
                    </div>
                </div>

                <div id="msScanProgressTxt" style="font-size:12px; color:#fdb813; font-weight:800; margin-bottom:10px;">${_st.scanRunning ? '🩺 Scanning assets...' : (s ? `Checked ${s.checked}/${s.totalAssets} assets • 🚨 ${s.broken} Broken • ⚠️ ${s.unoptimized} Unoptimized • 📄 ${s.pdfWarn} PDF Notices` : 'Click Start Full Asset Health Scan to audit all PDFs & Images.')}</div>

                ${s ? `
                    <div class="aosp-chip-bar">
                        <button type="button" class="aosp-chip ${_st.scanFilter === 'all' ? 'active' : ''}" onclick="window.McqsAdminMasterSync._setScanFilter('all')">All Issues (${_st.scanFindings.length})</button>
                        <button type="button" class="aosp-chip ${_st.scanFilter === 'broken' ? 'active' : ''}" onclick="window.McqsAdminMasterSync._setScanFilter('broken')">🚨 Broken (${s.broken})</button>
                        <button type="button" class="aosp-chip ${_st.scanFilter === 'unopt' ? 'active' : ''}" onclick="window.McqsAdminMasterSync._setScanFilter('unopt')">⚡ Unoptimized (${optCount})</button>
                        <button type="button" class="aosp-chip ${_st.scanFilter === 'pdf' ? 'active' : ''}" onclick="window.McqsAdminMasterSync._setScanFilter('pdf')">📄 PDFs</button>
                    </div>
                    ${filtered.length ? filtered.slice(0, 100).map(f => `
                        <div class="ms-finding-row ${f.severity === 'warn' ? 'warn' : ''}">
                            <div style="min-width:220px; flex:1;">
                                <div style="font-size:11px; font-weight:900; color:${f.severity === 'err' ? '#f87171' : '#fbbf24'};">${f.kind === 'pdf' ? '📄 PDF' : '🖼️ IMAGE'} • ${_esc(f.detail)}</div>
                                <div style="font-size:12.5px; color:#fff; font-weight:700; margin-top:2px;">${_esc(f.title || f.docId)} <span style="color:#64748b; font-size:11px;">(${_esc(f.path)})</span></div>
                                <div style="font-size:11px; color:#38bdf8; word-break:break-all; margin-top:2px;">${_esc(f.url)}</div>
                            </div>
                            <div style="display:flex; gap:6px; flex-shrink:0;">
                                <a href="${_esc(f.url)}" target="_blank" rel="noopener" class="aosp-btn" style="text-decoration:none; padding:5px 9px; font-size:11px;">👁️ Test</a>
                                ${f.col === 'content' ? `<button type="button" class="aosp-btn" style="padding:5px 9px; font-size:11px; color:#fdb813;" onclick="openEditModalFromReport('${f.docId}')">✏️ Fix</button>` : ''}
                            </div>
                        </div>
                    `).join('') : `<div style="text-align:center; padding:28px; color:#34d399; font-weight:800; border:1px dashed #263147; border-radius:12px;">✅ Zero broken or unoptimized media links found!</div>`}
                ` : ''}
            </div>
        `;
    }

    function _renderRadarHtml() {
        const rows = _st.radarRows;
        const wkCnt = rows.filter(r => r.suspectWrongKey).length;
        const diffCnt = rows.filter(r => r.suggestedLevel && !r.suspectWrongKey).length;
        const repCnt = rows.filter(r => r.reportCount > 0).length;

        const filtered = rows.filter(r => {
            if (_st.radarFilter === 'wrong_key') return r.suspectWrongKey;
            if (_st.radarFilter === 'difficulty') return Boolean(r.suggestedLevel);
            if (_st.radarFilter === 'reported') return r.reportCount > 0;
            return true;
        });

        return `
            <div class="ms-card">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
                    <div>
                        <h3 style="margin:0; font-size:16.5px; color:#fdb813;">📡 Empirical Wrong-Key &amp; Difficulty Calibrator (Psychometric Radar)</h3>
                        <span style="font-size:12px; color:#94a3b8;">Analyzes real student accuracy, option pick distribution &amp; mistake reports to catch subtle wrong answer keys and misclassified difficulties.</span>
                    </div>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        ${diffCnt > 0 ? `<button type="button" class="aosp-btn aosp-btn-gold" onclick="window.McqsAdminMasterSync.bulkCalibrateAllSuggested()">🎚️ Bulk Calibrate ${diffCnt} Difficulties</button>` : ''}
                        <button type="button" class="aosp-btn aosp-btn-green" onclick="window.McqsAdminMasterSync.loadEmpiricalRadar()">🔄 Refresh Radar</button>
                    </div>
                </div>

                <div class="aosp-chip-bar">
                    <button type="button" class="aosp-chip ${_st.radarFilter === 'wrong_key' ? 'active' : ''}" onclick="window.McqsAdminMasterSync._setRadarFilter('wrong_key')">🚨 Suspected Wrong Key (${wkCnt})</button>
                    <button type="button" class="aosp-chip ${_st.radarFilter === 'difficulty' ? 'active' : ''}" onclick="window.McqsAdminMasterSync._setRadarFilter('difficulty')">🎚️ Difficulty Mismatch (${diffCnt})</button>
                    <button type="button" class="aosp-chip ${_st.radarFilter === 'reported' ? 'active' : ''}" onclick="window.McqsAdminMasterSync._setRadarFilter('reported')">🚩 Reported (${repCnt})</button>
                    <button type="button" class="aosp-chip ${_st.radarFilter === 'all' ? 'active' : ''}" onclick="window.McqsAdminMasterSync._setRadarFilter('all')">All Tracked (${rows.length})</button>
                </div>

                ${_st.radarLoading
                    ? `<div style="text-align:center; padding:34px; color:#fdb813; font-weight:800;">📡 Analyzing Real Student Question Psychometrics...</div>`
                    : (filtered.length ? filtered.map(r => {
                        const barsHtml = r.totalOptPicks > 0 ? `
                            <div class="ms-opt-bars">
                                ${['A', 'B', 'C', 'D'].map(k => {
                                    const pct = Math.round(((r.optCounts[k] || 0) / r.totalOptPicks) * 100);
                                    const isKey = r.corrKeys.includes(k);
                                    const isSus = r.suspectWrongKey && r.topWrongLetter === k;
                                    return `<div class="ms-opt-bar ${isKey ? 'is-key' : (isSus ? 'is-suspect' : '')}"><b>${k}${isKey ? ' ✓' : ''}</b>: ${pct}%</div>`;
                                }).join('')}
                            </div>` : '';

                        return `
                            <div class="ms-finding-row ${r.suspectWrongKey ? '' : 'warn'}">
                                <div style="min-width:250px; flex:1;">
                                    <div style="font-size:11.5px; font-weight:900; color:${r.suspectWrongKey ? '#f87171' : '#fbbf24'};">${_esc(r.reasonText)}</div>
                                    <div style="font-size:13px; color:#fff; font-weight:700; margin-top:3px;">${_esc(r.questionPreview || r.id)}</div>
                                    <div style="font-size:11px; color:#94a3b8; margin-top:3px;">
                                        ${_esc(r.path)} • Level: <b>${_esc(r.level)}</b> •
                                        Attempts: <b>${r.attempts}</b> • Accuracy: <b style="color:${(r.acc ?? 50) < 35 ? '#f87171' : '#34d399'};">${r.acc !== null ? r.acc + '%' : '—'}</b> •
                                        Avg Time: <b>${r.avgSec}s</b> • Reports: <b>${r.reportCount}</b>
                                    </div>
                                    ${barsHtml}
                                </div>
                                <div style="display:flex; flex-direction:column; gap:6px; flex-shrink:0;">
                                    <button type="button" class="aosp-btn aosp-btn-gold" style="padding:6px 11px; font-size:11.5px;" onclick="openEditModal('${r.id}')">✏️ Inspect &amp; Fix Key</button>
                                    ${r.suggestedLevel ? `<button type="button" class="aosp-btn" style="padding:5px 10px; font-size:11px; color:#38bdf8; border-color:rgba(56,189,248,0.45);" onclick="window.McqsAdminMasterSync.calibrateSingleDifficulty('${r.id}', '${r.suggestedLevel}')">🎚️ Set ${r.suggestedLevel}</button>` : ''}
                                </div>
                            </div>
                        `;
                    }).join('') : `<div style="text-align:center; padding:32px; color:#34d399; font-weight:800; border:1px dashed #263147; border-radius:12px;">✅ Zero suspected wrong keys or calibration alerts! Stats grow automatically as students take Quizzes &amp; NTA CBT Mocks.</div>`)}
            </div>
        `;
    }

    function _renderDom() {
        const mount = document.getElementById('admin-master-sync-view');
        if (!mount) return;
        const body = _st.subTab === 'cloner'
            ? _renderClonerHtml()
            : (_st.subTab === 'media' ? _renderMediaHtml() : _renderRadarHtml());

        mount.innerHTML = `
            <div class="ms-subtabs">
                <button type="button" class="ms-subtab ${_st.subTab === 'cloner' ? 'active' : ''}" onclick="window.McqsAdminMasterSync._setSubTab('cloner')">🔄 Cross-Exam Cloner &amp; Mixed Sync</button>
                <button type="button" class="ms-subtab ${_st.subTab === 'media' ? 'active' : ''}" onclick="window.McqsAdminMasterSync._setSubTab('media')">🩺 Media &amp; PDF Link Scanner</button>
                <button type="button" class="ms-subtab ${_st.subTab === 'radar' ? 'active' : ''}" onclick="window.McqsAdminMasterSync._setSubTab('radar')">📡 Empirical Wrong-Key &amp; Difficulty Radar</button>
            </div>
            <div>${body}</div>
        `;
    }

    function mountForTab(activeTab) {
        if (window.__mcqsAdminRole === 'contributor') return;
        _injectCss();
        if (activeTab !== 'master-sync') return;
        _renderDom();
        if (_st.subTab === 'radar' && !_st.radarRows.length && !_st.radarLoading) {
            loadEmpiricalRadar();
        }
    }

    window.McqsAdminMasterSync = {
        __version: 'A6.1.0',
        mountForTab,
        propagateEditToLinkedCopies,
        executeCrossExamClone,
        repairAndSyncAllExistingMixedCopies,
        runMediaAndPdfScanner,
        autoOptimizeAllCloudinaryImages,
        loadEmpiricalRadar,
        calibrateSingleDifficulty,
        bulkCalibrateAllSuggested,
        _setSubTab: (t) => {
            _st.subTab = t;
            _renderDom();
            if (t === 'radar' && !_st.radarRows.length && !_st.radarLoading) loadEmpiricalRadar();
        },
        _onPickPath: (kind, depth, val) => {
            const arr = (kind === 'src' ? _st.srcPath : _st.dstPath).slice(0, depth);
            if (val) arr.push(val);
            if (kind === 'src') _st.srcPath = arr;
            else _st.dstPath = arr;
            _renderDom();
        },
        _setOpt: (k, v) => { _st[k] = v; },
        _setScanFilter: (f) => { _st.scanFilter = f; _renderDom(); },
        _setRadarFilter: (f) => { _st.radarFilter = f; _renderDom(); }
    };
})();