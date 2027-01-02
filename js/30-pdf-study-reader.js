// ==========================================================================
// 30. MCQsPrep ULTRA-MODERN PDF CHAPTER STUDY READER & DIRECT DOWNLOADER
//     v3.0.0 — Isolated PDF-Only Zoom (Mouse Ctrl+Wheel, Trackpad Pinch,
//     Mobile 2-Finger Pinch — Toolbar/Buttons NEVER Scale), Single Clean
//     Scrollbar (Locks <html> & <body>), Zero-Flicker In-Place High-DPI Zoom,
//     Silky 60fps Page Glide + 3-Page Pre-Rendering, Search, Highlighter,
//     Straight Underline, Pen, Eraser, Eye-Care Themes, Bookmarks & Notes
// ==========================================================================
(function initMcqsPdfStudyReaderV3() {
    if (window.McqsPdfStudyReader && window.McqsPdfStudyReader.__version === '3.1.0') return;

    const PDFJS_BASE = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174';
    const PDFJS_CDN = `${PDFJS_BASE}/pdf.min.js`;
    const PDFJS_WORKER_CDN = `${PDFJS_BASE}/pdf.worker.min.js`;
    const STORE_PREFIX = 'mcqsprep_pdf_study_v1_';

    let _pdfJsReadyPromise = null;
    let _workerBlobUrl = null;
    let _kbdBound = false;
    let _savedWindowScrollY = 0;
    let _wheelZoomCommitTimer = null;
    let _wheelBaseZoom = 1;
    let _wheelPendingZoom = 1;
    let _scrollAnimRaf = null;

    const _st = {
        open: false,
        url: '',
        title: '',
        docHash: '',
        mode: 'pdfjs', // 'pdfjs' | 'drive'
        pdfDoc: null,
        rawBuffer: null,
        numPages: 1,
        currentPage: 1,
        zoom: 1.0,
        baseFitW: 720,
        baseAspect: 1.414,
        theme: 'original',
        tool: 'pan',
        colors: {
            highlight: '#fde047',
            underline: '#ef4444',
            pen: '#2563eb'
        },
        penWidth: 3,
        focusMode: false,
        showDrawer: false,
        drawerTab: 'bookmarks',
        annotations: {},
        redoStacks: {},
        bookmarks: [],
        notes: '',
        searchQuery: '',
        searchResults: [],
        pageTextCache: {},
        renderedPages: new Set(),
        renderingPages: new Set(),
        renderEpoch: 0,
        pageMeta: {},
        io: null,
        scrollLockUntil: 0,
        pinchActive: false
    };

    const HIGHLIGHT_COLORS = [
        { hex: '#fde047', name: 'Yellow' },
        { hex: '#4ade80', name: 'Mint' },
        { hex: '#f472b6', name: 'Pink' },
        { hex: '#38bdf8', name: 'Sky' }
    ];
    const INK_COLORS = [
        { hex: '#ef4444', name: 'Red' },
        { hex: '#2563eb', name: 'Blue' },
        { hex: '#10b981', name: 'Green' },
        { hex: '#f59e0b', name: 'Amber' },
        { hex: '#111827', name: 'Ink' }
    ];

    function _esc(s) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(s);
        return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function _smartDecodeUrl(rawUrl) {
        let out = String(rawUrl || '').trim();
        for (let i = 0; i < 3; i++) {
            if (/^https?%3A/i.test(out)) {
                try { out = decodeURIComponent(out); } catch (e) { break; }
            } else {
                break;
            }
        }
        return out.trim();
    }

    function _smartDecodeTitle(rawTitle) {
        let out = String(rawTitle || '').trim();
        for (let i = 0; i < 2; i++) {
            if (/%[0-9A-Fa-f]{2}/.test(out)) {
                try {
                    const dec = decodeURIComponent(out);
                    if (dec === out) break;
                    out = dec;
                } catch (e) { break; }
            } else { break; }
        }
        return out.trim() || 'Study Material PDF';
    }

    function _hasPdfSignature(arrayBuffer) {
        if (!arrayBuffer || arrayBuffer.byteLength < 8) return false;
        const headBytes = new Uint8Array(arrayBuffer.slice(0, Math.min(1024, arrayBuffer.byteLength)));
        let ascii = '';
        for (let i = 0; i < headBytes.length; i++) ascii += String.fromCharCode(headBytes[i]);
        return ascii.includes('%PDF-');
    }

    function _hashUrl(url) {
        let h = 2166136261;
        const str = String(url || '');
        for (let i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return 'p_' + (h >>> 0).toString(36);
    }

    function _extractDriveId(url) {
        const u = String(url || '');
        const m1 = u.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/);
        if (m1) return m1[1];
        const m2 = u.match(/drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([a-zA-Z0-9_-]{10,})/);
        if (m2) return m2[1];
        return '';
    }

    function _safeFileName(title) {
        const base = _smartDecodeTitle(title)
            .replace(/[^a-zA-Z0-9 _-]+/g, ' ')
            .trim()
            .replace(/\s+/g, '_')
            .slice(0, 76) || 'MCQsPrep_Chapter';
        return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
    }

    function _readSavedDocData(docHash) {
        try {
            const raw = JSON.parse(localStorage.getItem(STORE_PREFIX + docHash) || '{}');
            return {
                annotations: raw.annotations && typeof raw.annotations === 'object' ? raw.annotations : {},
                bookmarks: Array.isArray(raw.bookmarks) ? raw.bookmarks : [],
                notes: typeof raw.notes === 'string' ? raw.notes : '',
                lastPage: Number(raw.lastPage) || 1,
                theme: raw.theme || 'original'
            };
        } catch (e) {
            return { annotations: {}, bookmarks: [], notes: '', lastPage: 1, theme: 'original' };
        }
    }

    function _persistDocData() {
        if (!_st.docHash) return;
        try {
            localStorage.setItem(STORE_PREFIX + _st.docHash, JSON.stringify({
                annotations: _st.annotations,
                bookmarks: _st.bookmarks,
                notes: _st.notes,
                lastPage: _st.currentPage,
                theme: _st.theme,
                updatedAt: Date.now()
            }));
        } catch (e) {}
    }

    function getSavedPdfSummary(url) {
        const cleanUrl = _smartDecodeUrl(url);
        const data = _readSavedDocData(_hashUrl(cleanUrl));
        let strokeCount = 0;
        Object.values(data.annotations || {}).forEach((arr) => {
            if (Array.isArray(arr)) strokeCount += arr.length;
        });
        return {
            lastPage: data.lastPage || 1,
            strokeCount,
            bookmarkCount: (data.bookmarks || []).length,
            hasNotes: Boolean((data.notes || '').trim())
        };
    }

    // =========================================================================
    // 1. VERIFIED DIRECT SILENT DOWNLOAD (PC & MOBILE)
    // =========================================================================
    async function downloadMaterialDirect(rawUrl, rawTitle, triggerBtn = null) {
        const cleanUrl = _smartDecodeUrl(rawUrl);
        const cleanTitle = _smartDecodeTitle(rawTitle);
        if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl)) {
            if (typeof window.showNotification === 'function') window.showNotification('⚠️ Invalid PDF link.');
            return;
        }

        const filename = _safeFileName(cleanTitle);
        const origHtml = triggerBtn ? triggerBtn.innerHTML : '';
        if (triggerBtn) {
            triggerBtn.disabled = true;
            triggerBtn.innerHTML = '⏳ Downloading...';
        }

        const triggerBlobDownload = (blob) => {
            const dlUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = dlUrl;
            a.download = filename;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(dlUrl), 90000);
        };

        const triggerHiddenIframeDownload = (dlHref) => {
            let ifr = document.getElementById('mcqsSilentDownloadFrame');
            if (!ifr) {
                ifr = document.createElement('iframe');
                ifr.id = 'mcqsSilentDownloadFrame';
                ifr.style.cssText = 'position:fixed; width:1px; height:1px; left:-9999px; top:-9999px; opacity:0; border:none; pointer-events:none;';
                document.body.appendChild(ifr);
            }
            ifr.src = dlHref;
        };

        try {
            if (_st.open && _st.url === cleanUrl && _st.rawBuffer && _hasPdfSignature(_st.rawBuffer)) {
                triggerBlobDownload(new Blob([_st.rawBuffer], { type: 'application/pdf' }));
                if (typeof window.showNotification === 'function') window.showNotification(`⬇️ Downloaded ${filename}`);
                return;
            }

            const driveId = _extractDriveId(cleanUrl);
            if (driveId) {
                triggerHiddenIframeDownload(`https://drive.google.com/uc?export=download&id=${encodeURIComponent(driveId)}`);
                if (typeof window.showNotification === 'function') window.showNotification(`⬇️ Download started: ${filename}`);
                return;
            }

            const resp = await fetch(cleanUrl, { mode: 'cors', credentials: 'omit', cache: 'no-store' });
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const buf = await resp.arrayBuffer();
            const contentType = (resp.headers.get('content-type') || '').toLowerCase();
            const isImg = contentType.includes('image/') || /\.(png|jpe?g|webp|gif)(\?|$)/i.test(cleanUrl);

            if (!isImg && !_hasPdfSignature(buf)) {
                throw new Error('Remote response was not a valid PDF binary');
            }

            triggerBlobDownload(new Blob([buf], { type: isImg ? (contentType || 'image/png') : 'application/pdf' }));
            if (typeof window.showNotification === 'function') window.showNotification(`⬇️ Downloaded ${filename}`);
        } catch (err) {
            if (/res\.cloudinary\.com\/[^/]+\/image\/upload\//i.test(cleanUrl)) {
                triggerHiddenIframeDownload(cleanUrl.replace('/image/upload/', '/image/upload/fl_attachment/'));
            } else {
                const a = document.createElement('a');
                a.href = cleanUrl;
                a.download = filename;
                a.rel = 'noopener noreferrer';
                document.body.appendChild(a);
                a.click();
                a.remove();
            }
            if (typeof window.showNotification === 'function') window.showNotification(`⬇️ Download started: ${filename}`);
        } finally {
            if (triggerBtn) {
                setTimeout(() => {
                    triggerBtn.disabled = false;
                    triggerBtn.innerHTML = origHtml;
                }, 900);
            }
        }
    }

    // =========================================================================
    // 2. LAZY-LOAD PDF.JS + BLOB WORKER
    // =========================================================================
    function _ensurePdfJsLoaded() {
        if (window.pdfjsLib && _workerBlobUrl) return Promise.resolve(window.pdfjsLib);
        if (_pdfJsReadyPromise) return _pdfJsReadyPromise;

        _pdfJsReadyPromise = (async () => {
            if (!window.pdfjsLib) {
                await new Promise((resolve, reject) => {
                    const sc = document.createElement('script');
                    sc.src = PDFJS_CDN;
                    sc.async = true;
                    sc.onload = resolve;
                    sc.onerror = () => reject(new Error('Failed to load PDF engine'));
                    document.head.appendChild(sc);
                });
            }
            if (!window.pdfjsLib) throw new Error('pdfjsLib unavailable');

            if (!_workerBlobUrl) {
                try {
                    const wResp = await fetch(PDFJS_WORKER_CDN, { mode: 'cors' });
                    if (wResp.ok) {
                        const wCode = await wResp.text();
                        _workerBlobUrl = URL.createObjectURL(new Blob([wCode], { type: 'application/javascript' }));
                        window.pdfjsLib.GlobalWorkerOptions.workerSrc = _workerBlobUrl;
                    }
                } catch (e) {}
            }
            return window.pdfjsLib;
        })().catch((e) => {
            _pdfJsReadyPromise = null;
            throw e;
        });

        return _pdfJsReadyPromise;
    }

    // =========================================================================
    // 3. READER CSS (LOCKS ROOT SCROLLBAR + ISOLATED TOUCH-ACTION ZOOM GUARD)
    // =========================================================================
    function _injectReaderCss() {
        const old = document.getElementById('mcqs-pdf-study-reader-css');
        if (old) old.remove();
        const st = document.createElement('style');
        st.id = 'mcqs-pdf-study-reader-css';
        st.textContent = `
            /* Lock BOTH <html> and <body> so PC NEVER shows a second outer website scrollbar */
            html.mcqs-pdf-reader-open,
            html.mcqs-pdf-reader-open body {
                overflow: hidden !important;
                height: 100% !important;
                max-height: 100dvh !important;
                overscroll-behavior: none !important;
            }

            #mcqsPdfReaderOverlay {
                position: fixed;
                inset: 0;
                width: 100vw;
                height: 100dvh;
                z-index: 99996;
                background: #070b14;
                color: #f8fafc;
                display: none;
                flex-direction: column;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                overscroll-behavior: none;
                touch-action: manipulation;
                overflow: hidden;
            }
            #mcqsPdfReaderOverlay.open { display: flex; }

            .pr-progress-rail {
                width: 100%;
                height: 3px;
                background: rgba(148, 163, 184, 0.16);
                flex-shrink: 0;
            }
            .pr-progress-fill {
                height: 100%;
                width: 0%;
                background: linear-gradient(90deg, #fdb813, #10b981);
                transition: width 0.25s ease;
            }

            .pr-topbar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: max(8px, env(safe-area-inset-top, 0px)) 12px 8px 12px;
                background: rgba(12, 18, 32, 0.98);
                border-bottom: 1px solid rgba(148, 163, 184, 0.18);
                flex-shrink: 0;
                z-index: 20;
                touch-action: manipulation;
            }
            .pr-top-left, .pr-top-right {
                display: flex;
                align-items: center;
                gap: 6px;
                min-width: 0;
            }
            .pr-title {
                font-size: 13.5px;
                font-weight: 800;
                color: #f8fafc;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
                max-width: 44vw;
            }
            .pr-icon-btn {
                height: 34px;
                min-width: 34px;
                padding: 0 9px;
                border-radius: 9px;
                border: 1px solid rgba(148, 163, 184, 0.24);
                background: #131c31;
                color: #e2e8f0;
                font-size: 12px;
                font-weight: 800;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 5px;
                font-family: inherit;
                flex-shrink: 0;
                transition: 0.14s ease;
                touch-action: manipulation;
            }
            .pr-icon-btn:hover { border-color: #fdb813; color: #ffffff; }
            .pr-icon-btn.active {
                background: rgba(253, 184, 19, 0.18);
                border-color: #fdb813;
                color: #fdb813;
            }
            .pr-icon-btn.primary {
                background: #fdb813;
                border-color: #fdb813;
                color: #090d16;
            }

            .pr-toolbar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                padding: 7px 12px;
                background: #0d1527;
                border-bottom: 1px solid rgba(148, 163, 184, 0.15);
                overflow-x: auto;
                scrollbar-width: none;
                flex-shrink: 0;
                z-index: 19;
                touch-action: pan-x;
            }
            .pr-toolbar::-webkit-scrollbar { display: none; }
            .pr-tool-group {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                flex-shrink: 0;
            }
            .pr-tool-sep {
                width: 1px;
                height: 22px;
                background: rgba(148, 163, 184, 0.22);
                margin: 0 3px;
                flex-shrink: 0;
            }
            .pr-tool-btn {
                height: 32px;
                padding: 0 10px;
                border-radius: 8px;
                border: 1px solid rgba(148, 163, 184, 0.2);
                background: #141e35;
                color: #cbd5e1;
                font-size: 11.5px;
                font-weight: 800;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                gap: 5px;
                white-space: nowrap;
                font-family: inherit;
                transition: 0.14s ease;
                touch-action: manipulation;
            }
            .pr-tool-btn.active {
                background: #fdb813;
                border-color: #fdb813;
                color: #090d16;
                box-shadow: 0 3px 10px rgba(253, 184, 19, 0.28);
            }
            .pr-swatch {
                width: 22px;
                height: 22px;
                border-radius: 50%;
                border: 2px solid rgba(255, 255, 255, 0.22);
                cursor: pointer;
                padding: 0;
                flex-shrink: 0;
                transition: transform 0.12s ease;
            }
            .pr-swatch.active {
                border-color: #ffffff;
                transform: scale(1.18);
                box-shadow: 0 0 0 2px #fdb813;
            }

            .pr-stage-wrap {
                position: relative;
                flex: 1;
                min-height: 0;
                display: flex;
                overflow: hidden;
            }
            /* pan-x pan-y allows normal 1-finger scroll while blocking browser-level pinch zoom! */
            .pr-scroll-stage {
                flex: 1;
                overflow: auto;
                padding: 14px 10px 92px 10px;
                background: #0a101d;
                -webkit-overflow-scrolling: touch;
                touch-action: pan-x pan-y;
                overscroll-behavior: contain;
                box-sizing: border-box;
            }
            .pr-pages-wrap {
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 14px;
                width: max-content;
                min-width: 100%;
                transform-origin: center top;
                will-change: transform;
            }
            .pr-page-card {
                position: relative;
                background: #ffffff;
                border-radius: 8px;
                box-shadow: 0 10px 30px rgba(0, 0, 0, 0.55);
                overflow: hidden;
                flex-shrink: 0;
                transition: box-shadow 0.22s ease;
            }
            .pr-page-card.pr-active-page {
                box-shadow: 0 12px 34px rgba(0, 0, 0, 0.65), 0 0 0 2px rgba(253, 184, 19, 0.45);
            }
            .pr-pdf-canvas {
                display: block;
                width: 100%;
                height: 100%;
            }
            #mcqsPdfReaderOverlay[data-read-theme="sepia"] .pr-pdf-canvas,
            #mcqsPdfReaderOverlay[data-read-theme="sepia"] .pr-drive-iframe {
                filter: sepia(0.32) contrast(0.96) brightness(0.97);
            }
            #mcqsPdfReaderOverlay[data-read-theme="night"] .pr-pdf-canvas,
            #mcqsPdfReaderOverlay[data-read-theme="night"] .pr-drive-iframe {
                filter: invert(0.89) hue-rotate(180deg) contrast(0.95);
            }
            #mcqsPdfReaderOverlay[data-read-theme="night"] .pr-page-card {
                background: #141821;
            }
            .pr-annot-canvas {
                position: absolute;
                inset: 0;
                width: 100%;
                height: 100%;
                z-index: 5;
                touch-action: pan-x pan-y;
                pointer-events: none;
            }
            #mcqsPdfReaderOverlay.is-drawing .pr-annot-canvas {
                pointer-events: auto;
                touch-action: none;
                cursor: crosshair;
            }
            .pr-page-badge {
                position: absolute;
                right: 8px;
                bottom: 8px;
                z-index: 6;
                background: rgba(9, 13, 22, 0.78);
                color: #e2e8f0;
                font-size: 10.5px;
                font-weight: 800;
                padding: 3px 8px;
                border-radius: 999px;
                pointer-events: none;
            }

            .pr-side-drawer {
                position: absolute;
                top: 0;
                right: 0;
                bottom: 0;
                width: 320px;
                max-width: 88vw;
                background: #0d1527;
                border-left: 1px solid rgba(148, 163, 184, 0.2);
                box-shadow: -12px 0 36px rgba(0, 0, 0, 0.65);
                z-index: 25;
                display: none;
                flex-direction: column;
                padding: 14px;
                box-sizing: border-box;
            }
            .pr-side-drawer.open { display: flex; }

            .pr-bottom-bar {
                position: fixed;
                bottom: max(12px, env(safe-area-inset-bottom, 0px));
                left: 50%;
                transform: translateX(-50%);
                z-index: 24;
                display: inline-flex;
                align-items: center;
                gap: 6px;
                background: rgba(13, 21, 39, 0.94);
                backdrop-filter: blur(16px);
                -webkit-backdrop-filter: blur(16px);
                border: 1px solid rgba(148, 163, 184, 0.26);
                border-radius: 999px;
                padding: 5px 10px;
                box-shadow: 0 10px 28px rgba(0, 0, 0, 0.68);
                touch-action: manipulation;
            }
            .pr-pill-btn {
                height: 29px;
                min-width: 29px;
                padding: 0 9px;
                border-radius: 999px;
                border: 1px solid rgba(148, 163, 184, 0.2);
                background: #16213a;
                color: #f8fafc;
                font-size: 11.5px;
                font-weight: 800;
                cursor: pointer;
                font-family: inherit;
                transition: 0.14s ease;
                touch-action: manipulation;
            }
            .pr-pill-btn:hover { border-color: #fdb813; color: #fdb813; }
            .pr-pill-btn:active { transform: scale(0.92); }

            .pr-drive-wrap {
                position: relative;
                width: 100%;
                height: 100%;
                flex: 1;
            }
            .pr-drive-iframe {
                width: 100%;
                height: 100%;
                border: none;
                background: #ffffff;
            }

            /* Distraction-Free Full-Screen Focus Mode (PC & Mobile) */
            #mcqsPdfReaderOverlay.is-focus-mode .pr-progress-rail,
            #mcqsPdfReaderOverlay.is-focus-mode .pr-topbar,
            #mcqsPdfReaderOverlay.is-focus-mode .pr-toolbar,
            #mcqsPdfReaderOverlay.is-focus-mode .pr-side-drawer,
            #mcqsPdfReaderOverlay.is-focus-mode .pr-bottom-bar {
                display: none !important;
            }
            #mcqsPdfReaderOverlay.is-focus-mode .pr-scroll-stage {
                padding: max(8px, env(safe-area-inset-top, 0px)) 6px max(18px, env(safe-area-inset-bottom, 0px)) 6px;
            }
            .pr-exit-focus-pill {
                display: none;
                position: fixed;
                top: max(12px, env(safe-area-inset-top, 0px));
                right: 12px;
                z-index: 35;
                height: 34px;
                padding: 0 12px;
                border-radius: 999px;
                border: 1px solid rgba(255, 255, 255, 0.22);
                background: rgba(9, 13, 22, 0.62);
                backdrop-filter: blur(12px);
                -webkit-backdrop-filter: blur(12px);
                color: #f8fafc;
                font-size: 11.5px;
                font-weight: 800;
                cursor: pointer;
                align-items: center;
                gap: 6px;
                font-family: inherit;
                opacity: 0.56;
                box-shadow: 0 6px 20px rgba(0, 0, 0, 0.48);
                transition: opacity 0.18s ease, transform 0.18s ease, border-color 0.18s ease;
                touch-action: manipulation;
            }
            .pr-exit-focus-pill:hover,
            .pr-exit-focus-pill:active {
                opacity: 1;
                border-color: #fdb813;
                color: #fdb813;
            }
            #mcqsPdfReaderOverlay.is-focus-mode .pr-exit-focus-pill {
                display: inline-flex;
            }

            @media (max-width: 640px) {
                .pr-hide-sm { display: none !important; }
                .pr-title { max-width: 34vw; font-size: 12.5px; }
                .pr-scroll-stage { padding: 10px 6px 90px 6px; }
                .pr-pages-wrap { gap: 10px; }
            }
        `;
        document.head.appendChild(st);
    }

    // =========================================================================
    // 4. VECTOR ANNOTATION RENDERING & POINTER ENGINE
    // =========================================================================
    function _redrawAnnotationsOnPage(pageNum) {
        const meta = _st.pageMeta[pageNum];
        if (!meta || !meta.aCtx || !meta.annotCanvas) return;
        const ctx = meta.aCtx;
        const w = meta.annotCanvas.width;
        const h = meta.annotCanvas.height;
        const dpr = meta.dpr || 1;
        ctx.clearRect(0, 0, w, h);

        const strokes = _st.annotations[pageNum] || [];
        strokes.forEach((s) => {
            if (!s || !Array.isArray(s.pts) || s.pts.length < 2) return;
            ctx.save();
            ctx.lineCap = s.type === 'highlight' ? 'butt' : 'round';
            ctx.lineJoin = 'round';
            ctx.strokeStyle = s.color || '#fde047';

            if (s.type === 'highlight') {
                ctx.globalAlpha = 0.38;
                ctx.globalCompositeOperation = 'multiply';
                ctx.lineWidth = Math.max(12, (s.size || 18) * dpr * (_st.zoom || 1));
            } else if (s.type === 'underline') {
                ctx.globalAlpha = 0.92;
                ctx.lineWidth = Math.max(2.5, (s.size || 3) * dpr * (_st.zoom || 1));
            } else {
                ctx.globalAlpha = 0.95;
                ctx.lineWidth = Math.max(2, (s.size || 3) * dpr * (_st.zoom || 1));
            }

            ctx.beginPath();
            const p0x = s.pts[0][0] * w;
            const p0y = s.pts[0][1] * h;
            ctx.moveTo(p0x, p0y);

            if (s.type === 'underline') {
                const last = s.pts[s.pts.length - 1];
                ctx.lineTo(last[0] * w, p0y);
            } else if (s.pts.length === 2) {
                ctx.lineTo(s.pts[1][0] * w, s.pts[1][1] * h);
            } else {
                for (let i = 1; i < s.pts.length - 1; i++) {
                    const cx = s.pts[i][0] * w;
                    const cy = s.pts[i][1] * h;
                    const nx = (cx + s.pts[i + 1][0] * w) / 2;
                    const ny = (cy + s.pts[i + 1][1] * h) / 2;
                    ctx.quadraticCurveTo(cx, cy, nx, ny);
                }
                const last = s.pts[s.pts.length - 1];
                ctx.lineTo(last[0] * w, last[1] * h);
            }
            ctx.stroke();
            ctx.restore();
        });
    }

    function _eraseStrokesNearPoint(pageNum, nx, ny) {
        const list = _st.annotations[pageNum];
        if (!Array.isArray(list) || !list.length) return false;
        const threshold = 0.028;
        let removed = false;
        const remaining = [];
        list.forEach((s) => {
            let hit = false;
            for (const pt of (s.pts || [])) {
                if (Math.hypot(pt[0] - nx, pt[1] - ny) <= threshold) {
                    hit = true;
                    break;
                }
            }
            if (hit) removed = true;
            else remaining.push(s);
        });
        if (removed) {
            _st.annotations[pageNum] = remaining;
            _redrawAnnotationsOnPage(pageNum);
        }
        return removed;
    }

    function _bindAnnotationCanvasEvents(annotCanvas, pageNum) {
        let drawing = false;
        let activeStroke = null;
        let erasedDuringDrag = false;

        const getNormPt = (ev) => {
            const rect = annotCanvas.getBoundingClientRect();
            const nx = Math.min(1, Math.max(0, (ev.clientX - rect.left) / Math.max(1, rect.width)));
            const ny = Math.min(1, Math.max(0, (ev.clientY - rect.top) / Math.max(1, rect.height)));
            return [Number(nx.toFixed(4)), Number(ny.toFixed(4))];
        };

        annotCanvas.addEventListener('pointerdown', (ev) => {
            if (_st.tool === 'pan' || _st.pinchActive || !ev.isPrimary) return;
            ev.preventDefault();
            annotCanvas.setPointerCapture(ev.pointerId);
            drawing = true;
            _st.currentPage = pageNum;
            _updatePageIndicatorDom();

            const [nx, ny] = getNormPt(ev);
            if (_st.tool === 'eraser') {
                erasedDuringDrag = _eraseStrokesNearPoint(pageNum, nx, ny);
                return;
            }

            if (!_st.annotations[pageNum]) _st.annotations[pageNum] = [];
            _st.redoStacks[pageNum] = [];

            const size = _st.tool === 'highlight' ? 18 : (_st.tool === 'underline' ? 3 : _st.penWidth);
            activeStroke = {
                type: _st.tool,
                color: _st.colors[_st.tool] || '#fde047',
                size,
                pts: [[nx, ny], [nx, ny]]
            };
            _st.annotations[pageNum].push(activeStroke);
            _redrawAnnotationsOnPage(pageNum);
        });

        annotCanvas.addEventListener('pointermove', (ev) => {
            if (!drawing || _st.pinchActive) return;
            ev.preventDefault();
            const [nx, ny] = getNormPt(ev);

            if (_st.tool === 'eraser') {
                if (_eraseStrokesNearPoint(pageNum, nx, ny)) erasedDuringDrag = true;
                return;
            }
            if (!activeStroke) return;

            if (activeStroke.type === 'underline') {
                activeStroke.pts[1] = [nx, activeStroke.pts[0][1]];
            } else {
                const prev = activeStroke.pts[activeStroke.pts.length - 1];
                if (Math.hypot(nx - prev[0], ny - prev[1]) >= 0.0025) {
                    activeStroke.pts.push([nx, ny]);
                }
            }
            _redrawAnnotationsOnPage(pageNum);
        });

        const endStroke = () => {
            if (!drawing) return;
            drawing = false;
            activeStroke = null;
            if (_st.tool !== 'eraser' || erasedDuringDrag) _persistDocData();
            erasedDuringDrag = false;
        };
        annotCanvas.addEventListener('pointerup', endStroke);
        annotCanvas.addEventListener('pointercancel', endStroke);
    }

    // =========================================================================
    // 5. ZERO-FLICKER HIGH-DPI RENDERING, 3-PAGE LOOKAHEAD & ISOLATED ZOOM
    // =========================================================================
    async function _renderSinglePdfPage(pageNum, epoch = _st.renderEpoch) {
        if (!_st.pdfDoc || pageNum < 1 || pageNum > _st.numPages) return;
        if (_st.renderedPages.has(pageNum) || _st.renderingPages.has(pageNum)) return;
        const meta = _st.pageMeta[pageNum];
        if (!meta || !meta.canvas) return;

        _st.renderingPages.add(pageNum);
        try {
            const page = await _st.pdfDoc.getPage(pageNum);
            if (epoch !== _st.renderEpoch || !_st.open) return;

            const baseVp = page.getViewport({ scale: 1 });
            meta.aspect = baseVp.height / Math.max(1, baseVp.width);
            const scale = (_st.baseFitW / baseVp.width) * _st.zoom;
            const vp = page.getViewport({ scale });
            const dpr = Math.min(2, window.devicePixelRatio || 1);

            meta.card.style.width = `${Math.round(vp.width)}px`;
            meta.card.style.height = `${Math.round(vp.height)}px`;

            // Render to an offscreen buffer first so existing page pixels NEVER flash white during zoom!
            const offCanvas = document.createElement('canvas');
            offCanvas.width = Math.round(vp.width * dpr);
            offCanvas.height = Math.round(vp.height * dpr);
            const offCtx = offCanvas.getContext('2d');
            offCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
            await page.render({ canvasContext: offCtx, viewport: vp }).promise;

            if (epoch !== _st.renderEpoch || !_st.open) return;

            meta.canvas.width = offCanvas.width;
            meta.canvas.height = offCanvas.height;
            meta.canvas.getContext('2d').drawImage(offCanvas, 0, 0);

            meta.annotCanvas.width = offCanvas.width;
            meta.annotCanvas.height = offCanvas.height;
            meta.dpr = dpr;

            _st.renderedPages.add(pageNum);
            _redrawAnnotationsOnPage(pageNum);
        } catch (e) {
            // Allow retry on next intersection
        } finally {
            _st.renderingPages.delete(pageNum);
        }
    }

    function _prerenderNeighbors(centerPage) {
        const ep = _st.renderEpoch;
        _renderSinglePdfPage(centerPage, ep);
        if (centerPage + 1 <= _st.numPages) _renderSinglePdfPage(centerPage + 1, ep);
        if (centerPage - 1 >= 1) _renderSinglePdfPage(centerPage - 1, ep);
    }

    // Zero-flicker in-place zoom: resizes cards smoothly without wiping the DOM, keeps focal scroll position!
    function _applyZoomInPlace(nextZoom) {
        if (_st.mode !== 'pdfjs' || !_st.pdfDoc) return;
        const stage = document.getElementById('prScrollStage');
        const pagesWrap = document.getElementById('prPagesWrap');
        if (!stage) return;

        const clamped = Number(Math.min(2.6, Math.max(0.65, nextZoom)).toFixed(2));
        if (Math.abs(clamped - _st.zoom) < 0.01 && (!pagesWrap || !pagesWrap.style.transform)) return;

        const prevScrollH = Math.max(1, stage.scrollHeight);
        const prevCenterY = (stage.scrollTop + stage.clientHeight / 2) / prevScrollH;
        const prevScrollW = Math.max(1, stage.scrollWidth);
        const prevCenterX = (stage.scrollLeft + stage.clientWidth / 2) / prevScrollW;

        if (pagesWrap) {
            pagesWrap.style.transition = '';
            pagesWrap.style.transform = '';
            pagesWrap.style.transformOrigin = 'center top';
        }

        _st.zoom = clamped;
        _st.renderEpoch++;
        _st.renderedPages.clear();
        _st.renderingPages.clear();

        const btn = document.getElementById('prZoomPctBtn');
        if (btn) btn.textContent = `${Math.round(_st.zoom * 100)}%`;

        for (let p = 1; p <= _st.numPages; p++) {
            const meta = _st.pageMeta[p];
            if (!meta || !meta.card) continue;
            const w = Math.round(_st.baseFitW * _st.zoom);
            const h = Math.round(w * (meta.aspect || _st.baseAspect));
            meta.card.style.width = `${w}px`;
            meta.card.style.height = `${h}px`;
        }

        stage.scrollTop = Math.max(0, Math.round(prevCenterY * stage.scrollHeight - stage.clientHeight / 2));
        stage.scrollLeft = Math.max(0, Math.round(prevCenterX * stage.scrollWidth - stage.clientWidth / 2));

        _prerenderNeighbors(_st.currentPage);
    }

    function _smoothScrollStageTo(targetTop, durationMs = 300) {
        const stage = document.getElementById('prScrollStage');
        if (!stage) return;
        if (_scrollAnimRaf) cancelAnimationFrame(_scrollAnimRaf);

        const startTop = stage.scrollTop;
        const maxTop = Math.max(0, stage.scrollHeight - stage.clientHeight);
        const clampedTarget = Math.min(maxTop, Math.max(0, targetTop));
        const dist = clampedTarget - startTop;
        if (Math.abs(dist) < 2) {
            stage.scrollTop = clampedTarget;
            return;
        }

        const startTime = performance.now();
        _st.scrollLockUntil = startTime + durationMs + 120;

        const step = (now) => {
            const t = Math.min(1, (now - startTime) / durationMs);
            const ease = 1 - Math.pow(1 - t, 3); // Silky easeOutCubic
            stage.scrollTop = startTop + dist * ease;
            if (t < 1 && _st.open) {
                _scrollAnimRaf = requestAnimationFrame(step);
            } else {
                _scrollAnimRaf = null;
                stage.scrollTop = clampedTarget;
            }
        };
        _scrollAnimRaf = requestAnimationFrame(step);
    }

    function _bindIsolatedPdfZoomGestures(overlayEl) {
        if (!overlayEl || overlayEl.dataset.zoomGesturesBound === '1') return;
        overlayEl.dataset.zoomGesturesBound = '1';

        // 1. Desktop Ctrl + Mouse Wheel & Laptop Trackpad Pinch (NEVER zooms UI buttons)
        overlayEl.addEventListener('wheel', (ev) => {
            if (!_st.open) return;
            if (!(ev.ctrlKey || ev.metaKey)) return;
            ev.preventDefault();
            if (_st.mode !== 'pdfjs') return;

            const pagesWrap = document.getElementById('prPagesWrap');
            if (!_wheelZoomCommitTimer) {
                _wheelBaseZoom = _st.zoom;
                _wheelPendingZoom = _st.zoom;
            }
            const factor = Math.min(1.18, Math.max(0.84, Math.exp(-ev.deltaY * 0.0028)));
            _wheelPendingZoom = Math.min(2.6, Math.max(0.65, _wheelPendingZoom * factor));

            const ratio = _wheelPendingZoom / Math.max(0.1, _wheelBaseZoom);
            if (pagesWrap) {
                pagesWrap.style.transformOrigin = 'center top';
                pagesWrap.style.transform = `scale(${ratio.toFixed(4)})`;
            }
            const btn = document.getElementById('prZoomPctBtn');
            if (btn) btn.textContent = `${Math.round(_wheelPendingZoom * 100)}%`;

            clearTimeout(_wheelZoomCommitTimer);
            _wheelZoomCommitTimer = setTimeout(() => {
                _wheelZoomCommitTimer = null;
                _applyZoomInPlace(_wheelPendingZoom);
            }, 130);
        }, { passive: false });

        // 2. Safari Non-Standard Pinch Gesture Blocker
        ['gesturestart', 'gesturechange', 'gestureend'].forEach((evtName) => {
            overlayEl.addEventListener(evtName, (ev) => {
                if (_st.open) ev.preventDefault();
            }, { passive: false });
        });

        // 3. Mobile Two-Finger Pinch-to-Zoom (Scales ONLY the PDF Pages, NEVER Buttons!)
        let pinchStartDist = 0;
        let pinchStartZoom = 1;
        let pinchPreviewScale = 1;

        overlayEl.addEventListener('touchstart', (ev) => {
            if (!_st.open || ev.touches.length < 2) return;
            ev.preventDefault();
            if (_st.mode !== 'pdfjs') return;
            _st.pinchActive = true;
            const t0 = ev.touches[0];
            const t1 = ev.touches[1];
            pinchStartDist = Math.max(10, Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY));
            pinchStartZoom = _st.zoom;
            pinchPreviewScale = 1;
        }, { passive: false });

        overlayEl.addEventListener('touchmove', (ev) => {
            if (!_st.open || ev.touches.length < 2) return;
            ev.preventDefault();
            if (!_st.pinchActive || _st.mode !== 'pdfjs') return;
            const t0 = ev.touches[0];
            const t1 = ev.touches[1];
            const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
            const rawTarget = pinchStartZoom * (dist / pinchStartDist);
            const clamped = Math.min(2.6, Math.max(0.65, rawTarget));
            pinchPreviewScale = clamped / Math.max(0.1, pinchStartZoom);

            const pagesWrap = document.getElementById('prPagesWrap');
            if (pagesWrap) {
                pagesWrap.style.transformOrigin = 'center top';
                pagesWrap.style.transform = `scale(${pinchPreviewScale.toFixed(4)})`;
            }
            const btn = document.getElementById('prZoomPctBtn');
            if (btn) btn.textContent = `${Math.round(clamped * 100)}%`;
        }, { passive: false });

        const finishPinch = (ev) => {
            if (!_st.pinchActive) return;
            if (ev.touches && ev.touches.length >= 2) return;
            _st.pinchActive = false;
            const finalZoom = Number(Math.min(2.6, Math.max(0.65, pinchStartZoom * pinchPreviewScale)).toFixed(2));
            _applyZoomInPlace(finalZoom);
        };
        overlayEl.addEventListener('touchend', finishPinch, { passive: true });
        overlayEl.addEventListener('touchcancel', finishPinch, { passive: true });
    }

    async function _buildPdfJsStage() {
        const stage = document.getElementById('prScrollStage');
        if (!stage || !_st.pdfDoc) return;
        if (_st.io) { _st.io.disconnect(); _st.io = null; }
        _st.renderEpoch++;
        _st.renderedPages.clear();
        _st.renderingPages.clear();
        _st.pageMeta = {};
        stage.innerHTML = '';

        const pagesWrap = document.createElement('div');
        pagesWrap.id = 'prPagesWrap';
        pagesWrap.className = 'pr-pages-wrap';
        stage.appendChild(pagesWrap);

        const firstPage = await _st.pdfDoc.getPage(1);
        const availW = Math.min(880, Math.max(290, stage.clientWidth - 20));
        const baseVp = firstPage.getViewport({ scale: 1 });
        _st.baseFitW = availW;
        _st.baseAspect = baseVp.height / Math.max(1, baseVp.width);

        const estW = Math.round(_st.baseFitW * _st.zoom);
        const estH = Math.round(estW * _st.baseAspect);

        for (let p = 1; p <= _st.numPages; p++) {
            const card = document.createElement('div');
            card.className = 'pr-page-card';
            card.dataset.pageNum = String(p);
            card.style.width = `${estW}px`;
            card.style.height = `${estH}px`;

            const pdfCanvas = document.createElement('canvas');
            pdfCanvas.className = 'pr-pdf-canvas';

            const annotCanvas = document.createElement('canvas');
            annotCanvas.className = 'pr-annot-canvas';

            const badge = document.createElement('div');
            badge.className = 'pr-page-badge';
            badge.textContent = `${p} / ${_st.numPages}`;

            card.appendChild(pdfCanvas);
            card.appendChild(annotCanvas);
            card.appendChild(badge);
            pagesWrap.appendChild(card);

            _st.pageMeta[p] = {
                card,
                canvas: pdfCanvas,
                annotCanvas,
                aCtx: annotCanvas.getContext('2d'),
                aspect: _st.baseAspect,
                dpr: Math.min(2, window.devicePixelRatio || 1)
            };
            _bindAnnotationCanvasEvents(annotCanvas, p);
        }

        _st.io = new IntersectionObserver((entries) => {
            let bestPage = null;
            let bestRatio = 0;
            entries.forEach((en) => {
                const pNum = Number(en.target.dataset.pageNum);
                if (en.isIntersecting) {
                    _renderSinglePdfPage(pNum);
                    if (en.intersectionRatio > bestRatio) {
                        bestRatio = en.intersectionRatio;
                        bestPage = pNum;
                    }
                }
            });
            if (bestPage && bestPage !== _st.currentPage && performance.now() > _st.scrollLockUntil) {
                _st.currentPage = bestPage;
                _updatePageIndicatorDom();
                _prerenderNeighbors(bestPage);
                _persistDocData();
            }
        }, { root: stage, rootMargin: '550px 0px', threshold: [0.05, 0.35, 0.65] });

        pagesWrap.querySelectorAll('.pr-page-card').forEach((el) => _st.io.observe(el));

        const targetStart = Math.min(_st.numPages, Math.max(1, _st.currentPage));
        await _renderSinglePdfPage(targetStart);
        _prerenderNeighbors(targetStart);
        if (targetStart > 1) {
            const targetCard = _st.pageMeta[targetStart]?.card;
            if (targetCard) stage.scrollTop = Math.max(0, targetCard.offsetTop - 12);
            if (typeof window.showNotification === 'function') {
                window.showNotification(`📖 Resumed at Page ${targetStart} of ${_st.numPages}`);
            }
        }
        _updatePageIndicatorDom();
    }

    async function searchInChapter(queryStr) {
        const q = String(queryStr || '').trim();
        _st.searchQuery = q;
        const resMount = document.getElementById('prSearchResultsMount');
        if (!resMount) return;
        if (!q || q.length < 2) {
            _st.searchResults = [];
            resMount.innerHTML = `<div style="color:#94a3b8; font-size:12px; padding:12px 2px;">Type at least 2 characters (e.g. "xylem", "enzyme", "Theorem") to search across all ${_st.numPages} pages.</div>`;
            return;
        }
        if (!_st.pdfDoc || _st.mode !== 'pdfjs') {
            resMount.innerHTML = `<div style="color:#94a3b8; font-size:12px; padding:12px 2px;">In-chapter text search is available for directly hosted PDFs.</div>`;
            return;
        }

        resMount.innerHTML = `<div style="color:#fdb813; font-size:12px; padding:12px 2px;">🔎 Searching ${_st.numPages} pages...</div>`;
        const qLower = q.toLowerCase();
        const hits = [];

        for (let p = 1; p <= _st.numPages; p++) {
            if (_st.searchQuery !== q) return;
            if (_st.pageTextCache[p] === undefined) {
                try {
                    const page = await _st.pdfDoc.getPage(p);
                    const tc = await page.getTextContent();
                    _st.pageTextCache[p] = tc.items.map((it) => it.str || '').join(' ').replace(/\s+/g, ' ');
                } catch (e) {
                    _st.pageTextCache[p] = '';
                }
            }
            const text = _st.pageTextCache[p] || '';
            const idx = text.toLowerCase().indexOf(qLower);
            if (idx !== -1) {
                const start = Math.max(0, idx - 32);
                const end = Math.min(text.length, idx + q.length + 52);
                const snippet = (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
                hits.push({ page: p, snippet });
            }
        }

        _st.searchResults = hits;
        if (!hits.length) {
            resMount.innerHTML = `<div style="color:#94a3b8; font-size:12.5px; padding:16px 4px; text-align:center;">No matches for "<b>${_esc(q)}</b>" in this chapter.</div>`;
            return;
        }
        resMount.innerHTML = `<div style="font-size:11px; color:#10b981; font-weight:800; margin-bottom:8px;">Found on ${hits.length} page${hits.length === 1 ? '' : 's'}:</div>` +
            hits.map((h) => `
                <button type="button" onclick="window.McqsPdfStudyReader.goToPage(${h.page}); window.McqsPdfStudyReader.toggleDrawer(false);" style="width:100%; text-align:left; background:#131c31; border:1px solid rgba(148,163,184,0.22); border-radius:9px; padding:9px 11px; margin-bottom:7px; cursor:pointer; font-family:inherit; color:#f8fafc;">
                    <div style="font-size:12px; font-weight:900; color:#fdb813; margin-bottom:3px;">Page ${h.page} →</div>
                    <div style="font-size:11.5px; color:#cbd5e1; line-height:1.4;">${_esc(h.snippet)}</div>
                </button>`).join('');
    }

    function _buildDriveFallbackStage(embedUrl) {
        const stage = document.getElementById('prScrollStage');
        if (!stage) return;
        stage.style.padding = '0';
        stage.innerHTML = `
            <div class="pr-drive-wrap" id="prDriveWrap">
                <iframe class="pr-drive-iframe" src="${_esc(embedUrl)}" title="${_esc(_st.title)}" allow="autoplay; fullscreen"></iframe>
                <canvas id="prDriveAnnotCanvas" class="pr-annot-canvas"></canvas>
            </div>`;
        const wrap = document.getElementById('prDriveWrap');
        const ac = document.getElementById('prDriveAnnotCanvas');
        if (wrap && ac) {
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            ac.width = Math.round(wrap.clientWidth * dpr);
            ac.height = Math.round(wrap.clientHeight * dpr);
            _st.pageMeta[1] = { annotCanvas: ac, aCtx: ac.getContext('2d'), dpr };
            _redrawAnnotationsOnPage(1);
            _bindAnnotationCanvasEvents(ac, 1);
        }
    }

    // =========================================================================
    // 6. READER UI SHELL, PROGRESS BAR & KEYBOARD SHORTCUTS
    // =========================================================================
    function _updatePageIndicatorDom() {
        const pageStr = _st.mode === 'pdfjs' ? `${_st.currentPage} / ${_st.numPages}` : 'Drive View';
        const lbl = document.getElementById('prPageCounterText');
        if (lbl) lbl.textContent = pageStr;
        const focusPg = document.getElementById('prFocusPageMeta');
        if (focusPg) focusPg.textContent = _st.mode === 'pdfjs' ? pageStr : '';
        const bmBtn = document.getElementById('prBookmarkToggleBtn');
        if (bmBtn) bmBtn.classList.toggle('active', _st.bookmarks.includes(_st.currentPage));
        const progFill = document.getElementById('prProgressFill');
        if (progFill) {
            const pct = _st.numPages > 0 ? Math.min(100, Math.round((_st.currentPage / _st.numPages) * 100)) : 0;
            progFill.style.width = `${pct}%`;
        }
        Object.keys(_st.pageMeta).forEach((pKey) => {
            const meta = _st.pageMeta[pKey];
            if (meta && meta.card) meta.card.classList.toggle('pr-active-page', Number(pKey) === _st.currentPage);
        });
    }

    function _renderToolbarDom() {
        const tb = document.getElementById('prStudyToolbar');
        const ov = document.getElementById('mcqsPdfReaderOverlay');
        if (!tb || !ov) return;

        ov.classList.toggle('is-drawing', _st.tool !== 'pan');
        ov.setAttribute('data-read-theme', _st.theme);

        const activePalette = _st.tool === 'highlight' ? HIGHLIGHT_COLORS : INK_COLORS;
        const activeColor = _st.colors[_st.tool] || '';
        const showSwatches = ['highlight', 'underline', 'pen'].includes(_st.tool);

        const swatchesHtml = showSwatches ? `
            <span class="pr-tool-sep"></span>
            <div class="pr-tool-group">
                ${activePalette.map((c) => `<button type="button" class="pr-swatch ${activeColor === c.hex ? 'active' : ''}" style="background:${c.hex};" title="${c.name}" onclick="window.McqsPdfStudyReader.setColor('${c.hex}')"></button>`).join('')}
            </div>` : '';

        const penSizeHtml = _st.tool === 'pen' ? `
            <span class="pr-tool-sep"></span>
            <div class="pr-tool-group">
                ${[{ v: 2, l: 'Fine' }, { v: 3.5, l: 'Med' }, { v: 6, l: 'Bold' }].map((sz) => `<button type="button" class="pr-tool-btn ${_st.penWidth === sz.v ? 'active' : ''}" onclick="window.McqsPdfStudyReader.setPenWidth(${sz.v})">${sz.l}</button>`).join('')}
            </div>` : '';

        tb.innerHTML = `
            <div class="pr-tool-group">
                <button type="button" class="pr-tool-btn ${_st.tool === 'pan' ? 'active' : ''}" onclick="window.McqsPdfStudyReader.setTool('pan')" title="Scroll & Read (R)">👆 Read</button>
                <button type="button" class="pr-tool-btn ${_st.tool === 'highlight' ? 'active' : ''}" onclick="window.McqsPdfStudyReader.setTool('highlight')" title="Translucent Highlighter (H)">🖍️ Highlight</button>
                <button type="button" class="pr-tool-btn ${_st.tool === 'underline' ? 'active' : ''}" onclick="window.McqsPdfStudyReader.setTool('underline')" title="Auto-Straight Underline (U)">📏 Underline</button>
                <button type="button" class="pr-tool-btn ${_st.tool === 'pen' ? 'active' : ''}" onclick="window.McqsPdfStudyReader.setTool('pen')" title="Smooth Pen (P)">✏️ Pen</button>
                <button type="button" class="pr-tool-btn ${_st.tool === 'eraser' ? 'active' : ''}" onclick="window.McqsPdfStudyReader.setTool('eraser')" title="Erase Marks (E)">🧹 Eraser</button>
                ${swatchesHtml}
                ${penSizeHtml}
            </div>
            <div class="pr-tool-group">
                <button type="button" class="pr-tool-btn" onclick="window.McqsPdfStudyReader.undo()" title="Undo (Ctrl+Z)">↩️</button>
                <button type="button" class="pr-tool-btn" onclick="window.McqsPdfStudyReader.redo()" title="Redo (Ctrl+Y)">↪️</button>
                <button type="button" class="pr-tool-btn" onclick="window.McqsPdfStudyReader.clearPage()" title="Clear current page marks">🗑️</button>
                <span class="pr-tool-sep"></span>
                <button type="button" class="pr-tool-btn ${_st.theme === 'original' ? 'active' : ''}" onclick="window.McqsPdfStudyReader.setTheme('original')" title="Original Paper">☀️</button>
                <button type="button" class="pr-tool-btn ${_st.theme === 'sepia' ? 'active' : ''}" onclick="window.McqsPdfStudyReader.setTheme('sepia')" title="Warm Eye-Care Sepia">📜</button>
                <button type="button" class="pr-tool-btn ${_st.theme === 'night' ? 'active' : ''}" onclick="window.McqsPdfStudyReader.setTheme('night')" title="Night Dark Paper">🌙</button>
            </div>`;
    }

    function _renderSideDrawerDom() {
        const dr = document.getElementById('prSideDrawer');
        if (!dr) return;
        dr.classList.toggle('open', _st.showDrawer);
        if (!_st.showDrawer) return;

        let bodyHtml = '';
        if (_st.drawerTab === 'search') {
            bodyHtml = `
                <div style="display:flex; gap:6px; margin-bottom:10px;">
                    <input type="text" id="prChapterSearchInput" value="${_esc(_st.searchQuery)}" placeholder="Search word in chapter..." onkeydown="if(event.key==='Enter') window.McqsPdfStudyReader.searchInChapter(this.value)" style="flex:1; background:#090e1a; border:1px solid rgba(148,163,184,0.3); border-radius:8px; padding:8px 10px; color:#fff; font-size:13px; margin:0;">
                    <button type="button" class="pr-icon-btn primary" onclick="window.McqsPdfStudyReader.searchInChapter(document.getElementById('prChapterSearchInput').value)">Go</button>
                </div>
                <div id="prSearchResultsMount"></div>`;
        } else if (_st.drawerTab === 'bookmarks') {
            bodyHtml = _st.bookmarks.length
                ? [..._st.bookmarks].sort((a, b) => a - b).map((p) => `
                    <div style="display:flex; justify-content:space-between; align-items:center; background:#131c31; border:1px solid rgba(148,163,184,0.2); border-radius:9px; padding:9px 11px; margin-bottom:7px;">
                        <button type="button" onclick="window.McqsPdfStudyReader.goToPage(${p}); window.McqsPdfStudyReader.toggleDrawer(false);" style="background:none; border:none; color:#f8fafc; font-weight:800; font-size:13px; cursor:pointer; font-family:inherit;">🔖 Page ${p}</button>
                        <button type="button" onclick="window.McqsPdfStudyReader.toggleBookmark(${p})" style="background:rgba(239,68,68,0.16); color:#f87171; border:none; border-radius:6px; padding:3px 7px; font-size:11px; font-weight:800; cursor:pointer;">✕</button>
                    </div>`).join('')
                : `<div style="text-align:center; padding:26px 10px; color:#94a3b8; font-size:12.5px;">No pages bookmarked yet.<br>Tap <b>🔖</b> at the top bar to pin important NCERT pages!</div>`;
        } else {
            bodyHtml = `<div style="display:flex; flex-direction:column; height:100%;">
                    <div style="font-size:11.5px; color:#94a3b8; margin-bottom:8px;">Saved automatically for <b>${_esc(_st.title)}</b>:</div>
                    <textarea id="prChapterNotesArea" style="flex:1; width:100%; background:#090e1a; border:1px solid rgba(148,163,184,0.25); border-radius:10px; padding:11px; color:#f8fafc; font-size:13.5px; line-height:1.55; resize:none; font-family:inherit; box-sizing:border-box;" placeholder="Write key NCERT lines, formulas, exceptions or page reminders here..." oninput="window.McqsPdfStudyReader.saveNotes(this.value)">${_esc(_st.notes)}</textarea>
               </div>`;
        }

        dr.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:10px; padding-bottom:10px; border-bottom:1px solid rgba(148,163,184,0.18);">
                <div style="display:flex; gap:5px; flex-wrap:wrap;">
                    <button type="button" class="pr-tool-btn ${_st.drawerTab === 'search' ? 'active' : ''}" onclick="window.McqsPdfStudyReader.setDrawerTab('search')">🔎 Find</button>
                    <button type="button" class="pr-tool-btn ${_st.drawerTab === 'bookmarks' ? 'active' : ''}" onclick="window.McqsPdfStudyReader.setDrawerTab('bookmarks')">🔖 (${_st.bookmarks.length})</button>
                    <button type="button" class="pr-tool-btn ${_st.drawerTab === 'notes' ? 'active' : ''}" onclick="window.McqsPdfStudyReader.setDrawerTab('notes')">📝 Notes</button>
                </div>
                <button type="button" class="pr-icon-btn" onclick="window.McqsPdfStudyReader.toggleDrawer(false)">✕</button>
            </div>
            <div style="flex:1; overflow-y:auto;">${bodyHtml}</div>`;

        if (_st.drawerTab === 'search') {
            const inp = document.getElementById('prChapterSearchInput');
            if (inp) inp.focus();
            if (_st.searchQuery) searchInChapter(_st.searchQuery);
        }
    }

    function _bindKeyboardShortcutsOnce() {
        if (_kbdBound) return;
        _kbdBound = true;
        document.addEventListener('keydown', (e) => {
            if (!_st.open) return;
            const tag = (e.target && e.target.tagName || '').toUpperCase();
            if (tag === 'INPUT' || tag === 'TEXTAREA') return;

            if (e.key === 'Escape') {
                if (_st.focusMode) toggleFocusMode(false);
                else closeReader();
                return;
            }
            if ((e.ctrlKey || e.metaKey)) {
                const lk = e.key.toLowerCase();
                if (lk === 'z') { e.preventDefault(); undo(); return; }
                if (lk === 'y') { e.preventDefault(); redo(); return; }
                if (e.key === '+' || e.key === '=') { e.preventDefault(); setZoom(0.2); return; }
                if (e.key === '-' || e.key === '_') { e.preventDefault(); setZoom(-0.2); return; }
                if (e.key === '0') { e.preventDefault(); setZoom(0); return; }
                return;
            }
            if (e.altKey) return;
            const k = e.key.toLowerCase();
            if (k === 'f') { e.preventDefault(); toggleFocusMode(); return; }
            if (k === 'r') setTool('pan');
            else if (k === 'h') setTool('highlight');
            else if (k === 'u') setTool('underline');
            else if (k === 'p') setTool('pen');
            else if (k === 'e') setTool('eraser');
            else if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); stepPage(1); }
            else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); stepPage(-1); }
            else if (e.key === '+' || e.key === '=') setZoom(0.2);
            else if (e.key === '-') setZoom(-0.2);
        });
    }

    function _ensureOverlayDom() {
        _injectReaderCss();
        _bindKeyboardShortcutsOnce();
        let ov = document.getElementById('mcqsPdfReaderOverlay');
        if (!ov) {
            ov = document.createElement('div');
            ov.id = 'mcqsPdfReaderOverlay';
            ov.innerHTML = `
                <div class="pr-progress-rail"><div class="pr-progress-fill" id="prProgressFill"></div></div>
                <div class="pr-topbar">
                    <div class="pr-top-left">
                        <button type="button" class="pr-icon-btn" onclick="window.McqsPdfStudyReader.close()" aria-label="Close Reader">❮ <span class="pr-hide-sm">Back</span></button>
                        <div class="pr-title" id="prDocTitleEl">Chapter PDF</div>
                    </div>
                    <div class="pr-top-right">
                        <button type="button" class="pr-icon-btn" onclick="window.McqsPdfStudyReader.openDrawerTab('search')" title="Find in Chapter">🔎</button>
                        <button type="button" id="prBookmarkToggleBtn" class="pr-icon-btn" onclick="window.McqsPdfStudyReader.toggleBookmark()" title="Bookmark Page">🔖</button>
                        <button type="button" class="pr-icon-btn" onclick="window.McqsPdfStudyReader.openDrawerTab('notes')" title="Chapter Notes">📝 <span class="pr-hide-sm">Notes</span></button>
                        <button type="button" id="prFocusToggleBtn" class="pr-icon-btn" onclick="window.McqsPdfStudyReader.toggleFocusMode(true)" title="Focus Reading Mode (Hide All Tools — Shortcut: F)">⛶ <span class="pr-hide-sm">Focus</span></button>
                        <button type="button" id="prTopDownloadBtn" class="pr-icon-btn primary" onclick="window.McqsPdfStudyReader.downloadActive(this)" title="Download PDF Directly">⬇️ <span class="pr-hide-sm">Download</span></button>
                    </div>
                </div>
                <div class="pr-toolbar" id="prStudyToolbar"></div>
                <div class="pr-stage-wrap">
                    <div class="pr-scroll-stage" id="prScrollStage"></div>
                    <aside class="pr-side-drawer" id="prSideDrawer"></aside>
                </div>
                <button type="button" class="pr-exit-focus-pill" id="prExitFocusBtn" onclick="window.McqsPdfStudyReader.toggleFocusMode(false)" aria-label="Exit Focus Mode">
                    <span>✕ Exit Focus</span>
                    <span id="prFocusPageMeta" style="opacity:0.8;"></span>
                </button>
                <div class="pr-bottom-bar" id="prBottomBar">
                    <button type="button" class="pr-pill-btn" onclick="window.McqsPdfStudyReader.stepPage(-1)" title="Previous Page">‹</button>
                    <button type="button" class="pr-pill-btn" id="prPageCounterText" onclick="window.McqsPdfStudyReader.promptJumpPage()" style="min-width:64px;">1 / 1</button>
                    <button type="button" class="pr-pill-btn" onclick="window.McqsPdfStudyReader.stepPage(1)" title="Next Page">›</button>
                    <span class="pr-tool-sep"></span>
                    <button type="button" class="pr-pill-btn" onclick="window.McqsPdfStudyReader.setZoom(-0.2)" title="Zoom Out">−</button>
                    <button type="button" class="pr-pill-btn" id="prZoomPctBtn" onclick="window.McqsPdfStudyReader.setZoom(0)" title="Reset Zoom">100%</button>
                    <button type="button" class="pr-pill-btn" onclick="window.McqsPdfStudyReader.setZoom(0.2)" title="Zoom In">+</button>
                </div>`;
            document.body.appendChild(ov);
        }
        _bindIsolatedPdfZoomGestures(ov);
        return ov;
    }

    async function openReader(rawUrl, rawTitle = 'Study Material PDF') {
        const cleanUrl = _smartDecodeUrl(rawUrl);
        const cleanTitle = _smartDecodeTitle(rawTitle);

        if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl)) {
            if (typeof window.showNotification === 'function') window.showNotification('⚠️ Invalid PDF URL.');
            return;
        }

        const ov = _ensureOverlayDom();
        _savedWindowScrollY = window.scrollY || 0;
        _st.open = true;
        _st.url = cleanUrl;
        _st.title = cleanTitle;
        _st.docHash = _hashUrl(cleanUrl);
        _st.rawBuffer = null;
        _st.pdfDoc = null;
        _st.zoom = 1.0;
        _st.tool = 'pan';
        _st.focusMode = false;
        _st.showDrawer = false;
        ov.classList.remove('is-focus-mode');
        _st.searchQuery = '';
        _st.searchResults = [];
        _st.pageTextCache = {};
        _st.pinchActive = false;

        const saved = _readSavedDocData(_st.docHash);
        _st.annotations = saved.annotations;
        _st.redoStacks = {};
        _st.bookmarks = saved.bookmarks;
        _st.notes = saved.notes;
        _st.currentPage = saved.lastPage || 1;
        _st.theme = saved.theme || 'original';

        document.documentElement.classList.add('mcqs-pdf-reader-open');
        document.body.classList.add('mcqs-any-modal-open');
        ov.classList.add('open');

        const titleEl = document.getElementById('prDocTitleEl');
        if (titleEl) titleEl.textContent = cleanTitle;
        const zoomBtn = document.getElementById('prZoomPctBtn');
        if (zoomBtn) zoomBtn.textContent = '100%';
        _renderToolbarDom();
        _renderSideDrawerDom();

        const stage = document.getElementById('prScrollStage');
        if (stage) {
            stage.style.padding = '';
            stage.innerHTML = `<div style="margin:auto; text-align:center; padding:42px 20px;">
                <div style="font-size:36px; margin-bottom:10px;">📖</div>
                <div style="font-size:15px; font-weight:800; color:#fdb813;">Loading ${_esc(cleanTitle)}...</div>
                <div style="font-size:12px; color:#94a3b8; margin-top:5px;">Rendering crisp high-DPI pages &amp; restoring your highlights</div>
            </div>`;
        }

        const driveId = _extractDriveId(cleanUrl);
        const isImageOnly = /\.(png|jpe?g|webp|gif)(\?|$)/i.test(cleanUrl);

        if (isImageOnly) {
            _st.mode = 'drive';
            _st.numPages = 1;
            _st.currentPage = 1;
            document.getElementById('prBottomBar').style.display = 'none';
            if (stage) {
                stage.innerHTML = `<div class="pr-pages-wrap"><div class="pr-page-card" style="max-width:96%; position:relative;"><img src="${_esc(cleanUrl)}" style="display:block; max-width:100%; height:auto;" class="pr-pdf-canvas"><canvas id="prImgAnnotCanvas" class="pr-annot-canvas"></canvas></div></div>`;
                const imgEl = stage.querySelector('img');
                const ac = document.getElementById('prImgAnnotCanvas');
                if (imgEl && ac) {
                    const bindImg = () => {
                        const dpr = Math.min(2, window.devicePixelRatio || 1);
                        ac.width = Math.round(imgEl.clientWidth * dpr);
                        ac.height = Math.round(imgEl.clientHeight * dpr);
                        _st.pageMeta[1] = { annotCanvas: ac, aCtx: ac.getContext('2d'), dpr };
                        _redrawAnnotationsOnPage(1);
                    };
                    if (imgEl.complete) bindImg();
                    else imgEl.onload = bindImg;
                    _bindAnnotationCanvasEvents(ac, 1);
                }
            }
            _updatePageIndicatorDom();
            return;
        }

        if (driveId) {
            _st.mode = 'drive';
            _st.numPages = 1;
            _st.currentPage = 1;
            document.getElementById('prBottomBar').style.display = 'none';
            _buildDriveFallbackStage(`https://drive.google.com/file/d/${encodeURIComponent(driveId)}/preview`);
            _updatePageIndicatorDom();
            return;
        }

        try {
            const pdfjs = await _ensurePdfJsLoaded();
            const resp = await fetch(cleanUrl, { mode: 'cors', credentials: 'omit', cache: 'no-store' });
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const arrBuf = await resp.arrayBuffer();
            if (!_hasPdfSignature(arrBuf)) throw new Error('Invalid PDF binary signature');

            _st.rawBuffer = arrBuf.slice(0);
            const loadingTask = pdfjs.getDocument({
                data: arrBuf,
                cMapUrl: `${PDFJS_BASE}/cmaps/`,
                cMapPacked: true,
                standardFontDataUrl: `${PDFJS_BASE}/standard_fonts/`,
                disableWorker: !_workerBlobUrl
            });
            _st.pdfDoc = await loadingTask.promise;
            _st.mode = 'pdfjs';
            _st.numPages = _st.pdfDoc.numPages || 1;
            if (_st.currentPage > _st.numPages) _st.currentPage = 1;
            document.getElementById('prBottomBar').style.display = 'inline-flex';
            await _buildPdfJsStage();
        } catch (err) {
            const errMsg = String(err && err.message || 'Unable to render PDF');
            document.getElementById('prBottomBar').style.display = 'none';
            if (/401|403/.test(errMsg) && stage) {
                stage.innerHTML = `<div style="margin:auto; max-width:440px; background:#0d1527; border:1px solid rgba(239,68,68,0.45); border-radius:14px; padding:24px 20px; text-align:center;">
                    <div style="font-size:34px; margin-bottom:8px;">🔒</div>
                    <h3 style="margin:0 0 8px 0; color:#f8fafc;">Cloudinary PDF Delivery Restricted (${_esc(errMsg)})</h3>
                    <p style="font-size:13px; color:#94a3b8; line-height:1.55; margin:0 0 16px 0;">Enable <b>"Allow delivery of PDF and ZIP files"</b> in Cloudinary Console → Settings → Security, then tap Retry.</p>
                    <button type="button" class="pr-icon-btn primary" onclick="window.McqsPdfStudyReader.openReader('${_esc(cleanUrl)}', '${_esc(cleanTitle)}')">🔄 Retry</button>
                </div>`;
            } else {
                _st.mode = 'drive';
                _st.numPages = 1;
                _st.currentPage = 1;
                _buildDriveFallbackStage(`https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(cleanUrl)}`);
                _updatePageIndicatorDom();
            }
        }
    }

    function closeReader() {
        _persistDocData();
        _st.open = false;
        _st.pinchActive = false;
        if (_scrollAnimRaf) { cancelAnimationFrame(_scrollAnimRaf); _scrollAnimRaf = null; }
        if (_wheelZoomCommitTimer) { clearTimeout(_wheelZoomCommitTimer); _wheelZoomCommitTimer = null; }
        if (_st.io) { _st.io.disconnect(); _st.io = null; }
        const ov = document.getElementById('mcqsPdfReaderOverlay');
        _st.focusMode = false;
        if (ov) ov.classList.remove('open', 'is-focus-mode');
        document.documentElement.classList.remove('mcqs-pdf-reader-open');
        document.body.classList.remove('mcqs-any-modal-open');
        window.scrollTo(0, _savedWindowScrollY);
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
    }

    function toggleFocusMode(forceState) {
        const ov = document.getElementById('mcqsPdfReaderOverlay');
        if (!ov) return;
        const next = typeof forceState === 'boolean' ? forceState : !_st.focusMode;
        _st.focusMode = next;
        if (next) {
            _st.showDrawer = false;
            _renderSideDrawerDom();
            if (_st.tool !== 'pan') {
                _st.tool = 'pan';
                _renderToolbarDom();
            }
        }
        ov.classList.toggle('is-focus-mode', next);
        _updatePageIndicatorDom();
    }

    function setTool(tool) {
        _st.tool = tool;
        _renderToolbarDom();
        if (tool !== 'pan' && _st.mode === 'drive' && typeof window.showNotification === 'function') {
            window.showNotification('✏️ Annotation mode ON — tap "👆 Read" to scroll pages.');
        }
    }

    function setColor(hex) {
        if (['highlight', 'underline', 'pen'].includes(_st.tool)) {
            _st.colors[_st.tool] = hex;
            _renderToolbarDom();
        }
    }

    function setPenWidth(w) {
        _st.penWidth = Number(w) || 3;
        _renderToolbarDom();
    }

    function setTheme(themeName) {
        _st.theme = themeName;
        _renderToolbarDom();
        _persistDocData();
    }

    function undo() {
        const p = _st.currentPage || 1;
        const list = _st.annotations[p];
        if (!Array.isArray(list) || !list.length) return;
        if (!_st.redoStacks[p]) _st.redoStacks[p] = [];
        _st.redoStacks[p].push(list.pop());
        _redrawAnnotationsOnPage(p);
        _persistDocData();
    }

    function redo() {
        const p = _st.currentPage || 1;
        const stack = _st.redoStacks[p];
        if (!Array.isArray(stack) || !stack.length) return;
        if (!_st.annotations[p]) _st.annotations[p] = [];
        _st.annotations[p].push(stack.pop());
        _redrawAnnotationsOnPage(p);
        _persistDocData();
    }

    function clearPage() {
        const p = _st.currentPage || 1;
        const list = _st.annotations[p];
        if (!Array.isArray(list) || !list.length) return;
        if (!confirm(`Clear all highlights, underlines & pen marks on Page ${p}?`)) return;
        _st.annotations[p] = [];
        _st.redoStacks[p] = [];
        _redrawAnnotationsOnPage(p);
        _persistDocData();
    }

    function goToPage(pageNum) {
        const target = Math.min(_st.numPages, Math.max(1, Number(pageNum) || 1));
        _st.currentPage = target;
        _updatePageIndicatorDom();
        _prerenderNeighbors(target);
        const meta = _st.pageMeta[target];
        if (meta && meta.card) {
            _smoothScrollStageTo(Math.max(0, meta.card.offsetTop - 12), 300);
        }
        _persistDocData();
    }

    function stepPage(delta) { goToPage((_st.currentPage || 1) + delta); }

    function promptJumpPage() {
        if (_st.mode !== 'pdfjs') return;
        const ans = prompt(`Jump to page (1 – ${_st.numPages}):`, String(_st.currentPage));
        if (ans === null) return;
        const n = parseInt(ans, 10);
        if (Number.isFinite(n) && n >= 1 && n <= _st.numPages) goToPage(n);
    }

    function setZoom(delta) {
        if (_st.mode !== 'pdfjs' || !_st.pdfDoc) return;
        const target = delta === 0 ? 1.0 : Number((_st.zoom + delta).toFixed(2));
        _applyZoomInPlace(target);
    }

    function toggleBookmark(optPage) {
        const p = Number(optPage) || _st.currentPage || 1;
        if (_st.bookmarks.includes(p)) {
            _st.bookmarks = _st.bookmarks.filter((x) => x !== p);
            if (typeof window.showNotification === 'function') window.showNotification(`Removed bookmark on Page ${p}`);
        } else {
            _st.bookmarks.push(p);
            if (typeof window.showNotification === 'function') window.showNotification(`🔖 Bookmarked Page ${p}`);
        }
        _persistDocData();
        _updatePageIndicatorDom();
        _renderSideDrawerDom();
    }

    function toggleDrawer(force) {
        _st.showDrawer = typeof force === 'boolean' ? force : !_st.showDrawer;
        _renderSideDrawerDom();
    }

    function openDrawerTab(tab) {
        _st.drawerTab = tab;
        _st.showDrawer = true;
        _renderSideDrawerDom();
    }

    function setDrawerTab(tab) {
        _st.drawerTab = tab;
        _renderSideDrawerDom();
    }

    function saveNotes(val) {
        _st.notes = String(val || '').slice(0, 6000);
        _persistDocData();
    }

    window.McqsPdfStudyReader = {
        __version: '3.1.0',
        openReader,
        close: closeReader,
        toggleFocusMode,
        downloadMaterialDirect,
        downloadActive: (btn) => downloadMaterialDirect(_st.url, _st.title, btn),
        getSavedPdfSummary,
        searchInChapter,
        setTool,
        setColor,
        setPenWidth,
        setTheme,
        undo,
        redo,
        clearPage,
        goToPage,
        stepPage,
        promptJumpPage,
        setZoom,
        toggleBookmark,
        toggleDrawer,
        openDrawerTab,
        setDrawerTab,
        saveNotes
    };

    window.openInAppMaterialViewer = openReader;
    window.downloadMaterialDirect = downloadMaterialDirect;
})();