// ==========================================================================
// 30. MCQsPrep ULTRA-MODERN PDF CHAPTER STUDY READER & DIRECT DOWNLOADER
//     Lazy-Loaded (0 KB on initial paint) • Native High-DPI pdf.js Canvas +
//     Smart Drive Fallback • Multiply Highlighter, Auto-Straight Underline,
//     Smooth Pen, Vector Stroke Eraser, Undo/Redo, Eye-Care Themes (Sepia/Night),
//     Bookmarks, Margin Notes & Persistent Normalized Annotations
// ==========================================================================
(function initMcqsPdfStudyReaderV1() {
    if (window.McqsPdfStudyReader && window.McqsPdfStudyReader.__version === '1.0.0') return;

    const PDFJS_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    const PDFJS_WORKER_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const STORE_PREFIX = 'mcqsprep_pdf_study_v1_';

    let _pdfJsReadyPromise = null;
    let _workerBlobUrl = null;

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
        theme: 'original', // 'original' | 'sepia' | 'night'
        tool: 'pan',       // 'pan' | 'highlight' | 'underline' | 'pen' | 'eraser'
        colors: {
            highlight: '#fde047',
            underline: '#ef4444',
            pen: '#2563eb'
        },
        penWidth: 3,
        showTools: true,
        showDrawer: false,
        drawerTab: 'bookmarks', // 'bookmarks' | 'notes'
        annotations: {},   // { [pageNum]: [ { type, color, size, pts: [[nx,ny],...] } ] }
        redoStacks: {},    // { [pageNum]: [ stroke, ... ] }
        bookmarks: [],     // [ pageNum, ... ]
        notes: '',
        renderedPages: new Set(),
        pageMeta: {},      // { [pageNum]: { w, h, canvas, annotCanvas, ctx, aCtx } }
        io: null,
        overlayDrawActive: false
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
        const base = String(title || 'MCQsPrep_Chapter')
            .replace(/[^a-zA-Z0-9 _-]+/g, ' ')
            .trim()
            .replace(/\s+/g, '_')
            .slice(0, 72) || 'MCQsPrep_Chapter';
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
        } catch (e) {
            if (typeof window.showNotification === 'function') {
                window.showNotification('⚠️ Storage nearly full — clear older PDF marks if needed.');
            }
        }
    }

    function getSavedPdfSummary(url) {
        const data = _readSavedDocData(_hashUrl(url));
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
    // 1. INSTANT SILENT DIRECT DOWNLOAD (ZERO EXTRA TABS)
    // =========================================================================
    async function downloadMaterialDirect(url, title, triggerBtn = null) {
        const cleanUrl = String(url || '').trim();
        if (!cleanUrl || (typeof window.isSafeHttpUrl === 'function' && !window.isSafeHttpUrl(cleanUrl))) {
            if (typeof window.showNotification === 'function') window.showNotification('⚠️ Invalid PDF link.');
            return;
        }

        const filename = _safeFileName(title);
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
            setTimeout(() => URL.revokeObjectURL(dlUrl), 60000);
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
            // Fast path: reuse already fetched ArrayBuffer if downloading from open Reader
            if (_st.open && _st.url === cleanUrl && _st.rawBuffer) {
                triggerBlobDownload(new Blob([_st.rawBuffer], { type: 'application/pdf' }));
                if (typeof window.showNotification === 'function') window.showNotification(`⬇️ Downloading ${filename}`);
                return;
            }

            // Google Drive direct silent download bridge (no extra tab)
            const driveId = _extractDriveId(cleanUrl);
            if (driveId) {
                const driveDlUrl = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(driveId)}`;
                triggerHiddenIframeDownload(driveDlUrl);
                if (typeof window.showNotification === 'function') window.showNotification(`⬇️ Download started: ${filename}`);
                return;
            }

            // Direct CORS fetch -> Blob -> exact chapter filename download
            const resp = await fetch(cleanUrl, { mode: 'cors', credentials: 'omit' });
            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            const buf = await resp.arrayBuffer();
            const contentType = resp.headers.get('content-type') || 'application/pdf';
            triggerBlobDownload(new Blob([buf], { type: contentType.includes('image/') ? contentType : 'application/pdf' }));
            if (typeof window.showNotification === 'function') window.showNotification(`⬇️ Downloaded ${filename}`);
        } catch (err) {
            // Fallback for Cloudinary attachment flag or non-CORS host (stays in-page, no blank tab)
            if (/res\.cloudinary\.com\//i.test(cleanUrl) && cleanUrl.includes('/upload/')) {
                const attachUrl = cleanUrl.replace('/upload/', '/upload/fl_attachment/');
                triggerHiddenIframeDownload(attachUrl);
                if (typeof window.showNotification === 'function') window.showNotification(`⬇️ Download started: ${filename}`);
            } else {
                const a = document.createElement('a');
                a.href = cleanUrl;
                a.download = filename;
                a.rel = 'noopener noreferrer';
                document.body.appendChild(a);
                a.click();
                a.remove();
            }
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
    // 2. LAZY-LOAD PDF.JS + SAME-ORIGIN BLOB WORKER (100% CSP SAFE)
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
                } catch (e) {
                    // Fallback gracefully without worker
                }
            }
            return window.pdfjsLib;
        })().catch((e) => {
            _pdfJsReadyPromise = null;
            throw e;
        });

        return _pdfJsReadyPromise;
    }

    // =========================================================================
    // 3. READER CSS INJECTION
    // =========================================================================
    function _injectReaderCss() {
        if (document.getElementById('mcqs-pdf-study-reader-css')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-pdf-study-reader-css';
        st.textContent = `
            #mcqsPdfReaderOverlay {
                position: fixed;
                inset: 0;
                z-index: 99996;
                background: #070b14;
                color: #f8fafc;
                display: none;
                flex-direction: column;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                overscroll-behavior: contain;
            }
            #mcqsPdfReaderOverlay.open { display: flex; }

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
                max-width: 42vw;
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

            /* Study Annotation Toolbar */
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

            /* Main Document Stage */
            .pr-stage-wrap {
                position: relative;
                flex: 1;
                min-height: 0;
                display: flex;
                overflow: hidden;
            }
            .pr-scroll-stage {
                flex: 1;
                overflow: auto;
                padding: 14px 10px 76px 10px;
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 14px;
                background: #0a101d;
                -webkit-overflow-scrolling: touch;
            }
            .pr-page-card {
                position: relative;
                background: #ffffff;
                border-radius: 8px;
                box-shadow: 0 10px 30px rgba(0, 0, 0, 0.55);
                overflow: hidden;
                flex-shrink: 0;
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
                touch-action: auto;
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

            /* Side Drawer for Bookmarks & Chapter Notes */
            .pr-side-drawer {
                position: absolute;
                top: 0;
                right: 0;
                bottom: 0;
                width: 310px;
                max-width: 86vw;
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

            /* Floating Bottom Page & Zoom Pill */
            .pr-bottom-bar {
                position: fixed;
                bottom: max(12px, env(safe-area-inset-bottom, 0px));
                left: 50%;
                transform: translateX(-50%);
                z-index: 24;
                display: inline-flex;
                align-items: center;
                gap: 6px;
                background: rgba(13, 21, 39, 0.96);
                backdrop-filter: blur(14px);
                border: 1px solid rgba(148, 163, 184, 0.26);
                border-radius: 999px;
                padding: 5px 10px;
                box-shadow: 0 10px 28px rgba(0, 0, 0, 0.65);
            }
            .pr-pill-btn {
                height: 28px;
                min-width: 28px;
                padding: 0 8px;
                border-radius: 999px;
                border: 1px solid rgba(148, 163, 184, 0.2);
                background: #16213a;
                color: #f8fafc;
                font-size: 11.5px;
                font-weight: 800;
                cursor: pointer;
                font-family: inherit;
            }
            .pr-pill-btn:hover { border-color: #fdb813; color: #fdb813; }

            /* Drive Fallback Container */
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

            @media (max-width: 640px) {
                .pr-hide-sm { display: none !important; }
                .pr-title { max-width: 36vw; font-size: 12.5px; }
                .pr-scroll-stage { padding: 10px 6px 74px 6px; gap: 10px; }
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
                const dx = pt[0] - nx;
                const dy = pt[1] - ny;
                if (Math.hypot(dx, dy) <= threshold) {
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
            if (_st.tool === 'pan') return;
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
            if (!drawing) return;
            ev.preventDefault();
            const [nx, ny] = getNormPt(ev);

            if (_st.tool === 'eraser') {
                if (_eraseStrokesNearPoint(pageNum, nx, ny)) erasedDuringDrag = true;
                return;
            }
            if (!activeStroke) return;

            if (activeStroke.type === 'underline') {
                // Keep underline perfectly straight along starting Y coordinate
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
            if (_st.tool !== 'eraser' || erasedDuringDrag) {
                _persistDocData();
            }
            erasedDuringDrag = false;
        };
        annotCanvas.addEventListener('pointerup', endStroke);
        annotCanvas.addEventListener('pointercancel', endStroke);
    }

    // =========================================================================
    // 5. PDF PAGE RENDERING (LAZY INTERSECTION OBSERVER + HIGH-DPI)
    // =========================================================================
    async function _renderSinglePdfPage(pageNum) {
        if (!_st.pdfDoc || _st.renderedPages.has(pageNum)) return;
        const meta = _st.pageMeta[pageNum];
        if (!meta || !meta.canvas) return;
        _st.renderedPages.add(pageNum);

        try {
            const page = await _st.pdfDoc.getPage(pageNum);
            const stageEl = document.getElementById('prScrollStage');
            const availW = Math.min(880, Math.max(290, (stageEl ? stageEl.clientWidth : window.innerWidth) - 20));
            const baseVp = page.getViewport({ scale: 1 });
            const fitScale = availW / baseVp.width;
            const scale = fitScale * _st.zoom;
            const vp = page.getViewport({ scale });
            const dpr = Math.min(2, window.devicePixelRatio || 1);

            meta.card.style.width = `${Math.round(vp.width)}px`;
            meta.card.style.height = `${Math.round(vp.height)}px`;

            meta.canvas.width = Math.round(vp.width * dpr);
            meta.canvas.height = Math.round(vp.height * dpr);
            meta.annotCanvas.width = Math.round(vp.width * dpr);
            meta.annotCanvas.height = Math.round(vp.height * dpr);
            meta.dpr = dpr;

            const ctx = meta.canvas.getContext('2d');
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            await page.render({ canvasContext: ctx, viewport: vp }).promise;
            _redrawAnnotationsOnPage(pageNum);
        } catch (e) {
            _st.renderedPages.delete(pageNum);
        }
    }

    async function _buildPdfJsStage() {
        const stage = document.getElementById('prScrollStage');
        if (!stage || !_st.pdfDoc) return;
        if (_st.io) { _st.io.disconnect(); _st.io = null; }
        _st.renderedPages.clear();
        _st.pageMeta = {};
        stage.innerHTML = '';

        const firstPage = await _st.pdfDoc.getPage(1);
        const availW = Math.min(880, Math.max(290, stage.clientWidth - 20));
        const baseVp = firstPage.getViewport({ scale: 1 });
        const estW = Math.round(availW * _st.zoom);
        const estH = Math.round((baseVp.height / baseVp.width) * estW);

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
            stage.appendChild(card);

            _st.pageMeta[p] = {
                card,
                canvas: pdfCanvas,
                annotCanvas,
                aCtx: annotCanvas.getContext('2d'),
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
            if (bestPage && bestPage !== _st.currentPage) {
                _st.currentPage = bestPage;
                _updatePageIndicatorDom();
                _persistDocData();
            }
        }, { root: stage, rootMargin: '420px 0px', threshold: [0.05, 0.35, 0.65] });

        stage.querySelectorAll('.pr-page-card').forEach((el) => _st.io.observe(el));

        // Render initial page + neighbor immediately
        const targetStart = Math.min(_st.numPages, Math.max(1, _st.currentPage));
        await _renderSinglePdfPage(targetStart);
        if (targetStart + 1 <= _st.numPages) _renderSinglePdfPage(targetStart + 1);
        if (targetStart > 1) {
            const targetCard = _st.pageMeta[targetStart]?.card;
            if (targetCard) targetCard.scrollIntoView({ behavior: 'auto', block: 'start' });
            if (typeof window.showNotification === 'function') {
                window.showNotification(`📖 Resumed at Page ${targetStart} of ${_st.numPages}`);
            }
        }
    }

    function _buildDriveFallbackStage(embedUrl) {
        const stage = document.getElementById('prScrollStage');
        if (!stage) return;
        stage.style.padding = '0';
        stage.innerHTML = `
            <div class="pr-drive-wrap" id="prDriveWrap">
                <iframe class="pr-drive-iframe" src="${_esc(embedUrl)}" title="${_esc(_st.title)}" allow="autoplay; fullscreen"></iframe>
                <canvas id="prDriveAnnotCanvas" class="pr-annot-canvas"></canvas>
            </div>
        `;
        const wrap = document.getElementById('prDriveWrap');
        const ac = document.getElementById('prDriveAnnotCanvas');
        if (wrap && ac) {
            const syncSize = () => {
                const dpr = Math.min(2, window.devicePixelRatio || 1);
                ac.width = Math.round(wrap.clientWidth * dpr);
                ac.height = Math.round(wrap.clientHeight * dpr);
                _st.pageMeta[1] = { annotCanvas: ac, aCtx: ac.getContext('2d'), dpr };
                _redrawAnnotationsOnPage(1);
            };
            syncSize();
            _bindAnnotationCanvasEvents(ac, 1);
        }
    }

    // =========================================================================
    // 6. READER UI SHELL & INTERACTIVE CONTROLS
    // =========================================================================
    function _updatePageIndicatorDom() {
        const lbl = document.getElementById('prPageCounterText');
        if (lbl) lbl.textContent = _st.mode === 'pdfjs' ? `${_st.currentPage} / ${_st.numPages}` : 'Drive View';
        const bmBtn = document.getElementById('prBookmarkToggleBtn');
        if (bmBtn) bmBtn.classList.toggle('active', _st.bookmarks.includes(_st.currentPage));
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
            </div>
        ` : '';

        const penSizeHtml = _st.tool === 'pen' ? `
            <span class="pr-tool-sep"></span>
            <div class="pr-tool-group">
                ${[{ v: 2, l: 'Fine' }, { v: 3.5, l: 'Med' }, { v: 6, l: 'Bold' }].map((sz) => `<button type="button" class="pr-tool-btn ${_st.penWidth === sz.v ? 'active' : ''}" onclick="window.McqsPdfStudyReader.setPenWidth(${sz.v})">${sz.l}</button>`).join('')}
            </div>
        ` : '';

        tb.innerHTML = `
            <div class="pr-tool-group">
                <button type="button" class="pr-tool-btn ${_st.tool === 'pan' ? 'active' : ''}" onclick="window.McqsPdfStudyReader.setTool('pan')" title="Scroll & Read">👆 Read</button>
                <button type="button" class="pr-tool-btn ${_st.tool === 'highlight' ? 'active' : ''}" onclick="window.McqsPdfStudyReader.setTool('highlight')" title="Translucent Highlighter">🖍️ Highlight</button>
                <button type="button" class="pr-tool-btn ${_st.tool === 'underline' ? 'active' : ''}" onclick="window.McqsPdfStudyReader.setTool('underline')" title="Auto-Straight Underline">📏 Underline</button>
                <button type="button" class="pr-tool-btn ${_st.tool === 'pen' ? 'active' : ''}" onclick="window.McqsPdfStudyReader.setTool('pen')" title="Smooth Pen">✏️ Pen</button>
                <button type="button" class="pr-tool-btn ${_st.tool === 'eraser' ? 'active' : ''}" onclick="window.McqsPdfStudyReader.setTool('eraser')" title="Erase Marks">🧹 Eraser</button>
                ${swatchesHtml}
                ${penSizeHtml}
            </div>
            <div class="pr-tool-group">
                <button type="button" class="pr-tool-btn" onclick="window.McqsPdfStudyReader.undo()" title="Undo">↩️</button>
                <button type="button" class="pr-tool-btn" onclick="window.McqsPdfStudyReader.redo()" title="Redo">↪️</button>
                <button type="button" class="pr-tool-btn" onclick="window.McqsPdfStudyReader.clearPage()" title="Clear current page marks">🗑️</button>
                <span class="pr-tool-sep"></span>
                <button type="button" class="pr-tool-btn ${_st.theme === 'original' ? 'active' : ''}" onclick="window.McqsPdfStudyReader.setTheme('original')" title="Original Paper">☀️</button>
                <button type="button" class="pr-tool-btn ${_st.theme === 'sepia' ? 'active' : ''}" onclick="window.McqsPdfStudyReader.setTheme('sepia')" title="Warm Eye-Care Sepia">📜</button>
                <button type="button" class="pr-tool-btn ${_st.theme === 'night' ? 'active' : ''}" onclick="window.McqsPdfStudyReader.setTheme('night')" title="Night Dark Paper">🌙</button>
            </div>
        `;
    }

    function _renderSideDrawerDom() {
        const dr = document.getElementById('prSideDrawer');
        if (!dr) return;
        dr.classList.toggle('open', _st.showDrawer);
        if (!_st.showDrawer) return;

        const bodyHtml = _st.drawerTab === 'bookmarks'
            ? (_st.bookmarks.length
                ? _st.bookmarks.sort((a, b) => a - b).map((p) => `
                    <div style="display:flex; justify-content:space-between; align-items:center; background:#131c31; border:1px solid rgba(148,163,184,0.2); border-radius:9px; padding:9px 11px; margin-bottom:7px;">
                        <button type="button" onclick="window.McqsPdfStudyReader.goToPage(${p}); window.McqsPdfStudyReader.toggleDrawer(false);" style="background:none; border:none; color:#f8fafc; font-weight:800; font-size:13px; cursor:pointer; font-family:inherit;">🔖 Page ${p}</button>
                        <button type="button" onclick="window.McqsPdfStudyReader.toggleBookmark(${p})" style="background:rgba(239,68,68,0.16); color:#f87171; border:none; border-radius:6px; padding:3px 7px; font-size:11px; font-weight:800; cursor:pointer;">✕</button>
                    </div>`).join('')
                : `<div style="text-align:center; padding:26px 10px; color:#94a3b8; font-size:12.5px;">No pages bookmarked yet.<br>Tap <b>🔖</b> at the top bar to pin important NCERT pages!</div>`)
            : `<div style="display:flex; flex-direction:column; height:100%;">
                    <div style="font-size:11.5px; color:#94a3b8; margin-bottom:8px;">Saved automatically for <b>${_esc(_st.title)}</b>:</div>
                    <textarea id="prChapterNotesArea" style="flex:1; width:100%; background:#090e1a; border:1px solid rgba(148,163,184,0.25); border-radius:10px; padding:11px; color:#f8fafc; font-size:13.5px; line-height:1.55; resize:none; font-family:inherit; box-sizing:border-box;" placeholder="Write key NCERT lines, formulas, exceptions or page reminders here..." oninput="window.McqsPdfStudyReader.saveNotes(this.value)">${_esc(_st.notes)}</textarea>
               </div>`;

        dr.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; padding-bottom:10px; border-bottom:1px solid rgba(148,163,184,0.18);">
                <div style="display:flex; gap:6px;">
                    <button type="button" class="pr-tool-btn ${_st.drawerTab === 'bookmarks' ? 'active' : ''}" onclick="window.McqsPdfStudyReader.setDrawerTab('bookmarks')">🔖 Pages (${_st.bookmarks.length})</button>
                    <button type="button" class="pr-tool-btn ${_st.drawerTab === 'notes' ? 'active' : ''}" onclick="window.McqsPdfStudyReader.setDrawerTab('notes')">📝 Notes</button>
                </div>
                <button type="button" class="pr-icon-btn" onclick="window.McqsPdfStudyReader.toggleDrawer(false)">✕</button>
            </div>
            <div style="flex:1; overflow-y:auto;">${bodyHtml}</div>
        `;
    }

    function _ensureOverlayDom() {
        _injectReaderCss();
        let ov = document.getElementById('mcqsPdfReaderOverlay');
        if (ov) return ov;
        ov = document.createElement('div');
        ov.id = 'mcqsPdfReaderOverlay';
        ov.innerHTML = `
            <div class="pr-topbar">
                <div class="pr-top-left">
                    <button type="button" class="pr-icon-btn" onclick="window.McqsPdfStudyReader.close()" aria-label="Close Reader">❮ <span class="pr-hide-sm">Back</span></button>
                    <div class="pr-title" id="prDocTitleEl">Chapter PDF</div>
                </div>
                <div class="pr-top-right">
                    <button type="button" id="prBookmarkToggleBtn" class="pr-icon-btn" onclick="window.McqsPdfStudyReader.toggleBookmark()" title="Bookmark Current Page">🔖</button>
                    <button type="button" class="pr-icon-btn" onclick="window.McqsPdfStudyReader.toggleDrawer()" title="Bookmarks & Notes">📝 <span class="pr-hide-sm">Notes</span></button>
                    <button type="button" id="prTopDownloadBtn" class="pr-icon-btn primary" onclick="window.McqsPdfStudyReader.downloadActive(this)" title="Download PDF Directly">⬇️ <span class="pr-hide-sm">Download</span></button>
                </div>
            </div>
            <div class="pr-toolbar" id="prStudyToolbar"></div>
            <div class="pr-stage-wrap">
                <div class="pr-scroll-stage" id="prScrollStage"></div>
                <aside class="pr-side-drawer" id="prSideDrawer"></aside>
            </div>
            <div class="pr-bottom-bar" id="prBottomBar">
                <button type="button" class="pr-pill-btn" onclick="window.McqsPdfStudyReader.stepPage(-1)" title="Previous Page">‹</button>
                <button type="button" class="pr-pill-btn" id="prPageCounterText" onclick="window.McqsPdfStudyReader.promptJumpPage()" style="min-width:64px;">1 / 1</button>
                <button type="button" class="pr-pill-btn" onclick="window.McqsPdfStudyReader.stepPage(1)" title="Next Page">›</button>
                <span class="pr-tool-sep"></span>
                <button type="button" class="pr-pill-btn" onclick="window.McqsPdfStudyReader.setZoom(-0.2)" title="Zoom Out">−</button>
                <button type="button" class="pr-pill-btn" id="prZoomPctBtn" onclick="window.McqsPdfStudyReader.setZoom(0)" title="Reset Zoom">100%</button>
                <button type="button" class="pr-pill-btn" onclick="window.McqsPdfStudyReader.setZoom(0.2)" title="Zoom In">+</button>
            </div>
        `;
        document.body.appendChild(ov);
        return ov;
    }

    async function openReader(url, title = 'Study Material PDF') {
        const cleanUrl = String(url || '').trim();
        if (!cleanUrl || (typeof window.isSafeHttpUrl === 'function' && !window.isSafeHttpUrl(cleanUrl))) {
            if (typeof window.showNotification === 'function') window.showNotification('⚠️ Invalid PDF URL.');
            return;
        }

        const ov = _ensureOverlayDom();
        _st.open = true;
        _st.url = cleanUrl;
        _st.title = String(title || 'Study Material PDF');
        _st.docHash = _hashUrl(cleanUrl);
        _st.rawBuffer = null;
        _st.pdfDoc = null;
        _st.zoom = 1.0;
        _st.tool = 'pan';
        _st.showDrawer = false;

        const saved = _readSavedDocData(_st.docHash);
        _st.annotations = saved.annotations;
        _st.redoStacks = {};
        _st.bookmarks = saved.bookmarks;
        _st.notes = saved.notes;
        _st.currentPage = saved.lastPage || 1;
        _st.theme = saved.theme || 'original';

        document.body.classList.add('mcqs-any-modal-open');
        document.body.style.overflow = 'hidden';
        ov.classList.add('open');

        const titleEl = document.getElementById('prDocTitleEl');
        if (titleEl) titleEl.textContent = _st.title;
        const zoomBtn = document.getElementById('prZoomPctBtn');
        if (zoomBtn) zoomBtn.textContent = '100%';
        _renderToolbarDom();
        _renderSideDrawerDom();

        const stage = document.getElementById('prScrollStage');
        if (stage) {
            stage.style.padding = '';
            stage.innerHTML = `<div style="margin:auto; text-align:center; padding:32px;">
                <div style="font-size:34px; margin-bottom:10px;">📖</div>
                <div style="font-size:15px; font-weight:800; color:#fdb813;">Opening Chapter Study Reader...</div>
                <div style="font-size:12px; color:#94a3b8; margin-top:5px;">Preparing crisp high-DPI pages &amp; your saved highlights</div>
            </div>`;
        }

        const driveId = _extractDriveId(cleanUrl);
        const isImageOnly = /\.(png|jpe?g|webp|gif)(\?|$)/i.test(cleanUrl);

        if (isImageOnly) {
            _st.mode = 'drive';
            _st.numPages = 1;
            _st.currentPage = 1;
            if (stage) {
                stage.innerHTML = `<div class="pr-page-card" style="max-width:96%; position:relative;"><img src="${_esc(cleanUrl)}" style="display:block; max-width:100%; height:auto;" class="pr-pdf-canvas"><canvas id="prImgAnnotCanvas" class="pr-annot-canvas"></canvas></div>`;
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

        // Native High-DPI pdf.js Engine (Cloudinary & Direct PDFs)
        try {
            const pdfjs = await _ensurePdfJsLoaded();
            const resp = await fetch(cleanUrl, { mode: 'cors', credentials: 'omit' });
            if (!resp.ok) throw new Error('Could not fetch PDF (' + resp.status + ')');
            const arrBuf = await resp.arrayBuffer();
            _st.rawBuffer = arrBuf.slice(0);

            const loadingTask = pdfjs.getDocument({
                data: arrBuf,
                disableWorker: !_workerBlobUrl
            });
            _st.pdfDoc = await loadingTask.promise;
            _st.mode = 'pdfjs';
            _st.numPages = _st.pdfDoc.numPages || 1;
            if (_st.currentPage > _st.numPages) _st.currentPage = 1;
            document.getElementById('prBottomBar').style.display = 'inline-flex';
            await _buildPdfJsStage();
            _updatePageIndicatorDom();
        } catch (err) {
            // Graceful fallback to Google Docs Viewer embed if remote host blocks CORS
            _st.mode = 'drive';
            _st.numPages = 1;
            _st.currentPage = 1;
            document.getElementById('prBottomBar').style.display = 'none';
            _buildDriveFallbackStage(`https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(cleanUrl)}`);
            _updatePageIndicatorDom();
        }
    }

    function closeReader() {
        _persistDocData();
        _st.open = false;
        if (_st.io) { _st.io.disconnect(); _st.io = null; }
        const ov = document.getElementById('mcqsPdfReaderOverlay');
        if (ov) ov.classList.remove('open');
        document.body.classList.remove('mcqs-any-modal-open');
        document.body.style.overflow = '';
        if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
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
        const meta = _st.pageMeta[target];
        if (meta && meta.card) {
            meta.card.scrollIntoView({ behavior: 'smooth', block: 'start' });
            _renderSinglePdfPage(target);
        }
        _persistDocData();
    }

    function stepPage(delta) {
        goToPage((_st.currentPage || 1) + delta);
    }

    function promptJumpPage() {
        if (_st.mode !== 'pdfjs') return;
        const ans = prompt(`Jump to page (1 – ${_st.numPages}):`, String(_st.currentPage));
        if (ans === null) return;
        const n = parseInt(ans, 10);
        if (Number.isFinite(n) && n >= 1 && n <= _st.numPages) goToPage(n);
    }

    async function setZoom(delta) {
        if (_st.mode !== 'pdfjs' || !_st.pdfDoc) return;
        _st.zoom = delta === 0 ? 1.0 : Math.min(2.2, Math.max(0.75, Number((_st.zoom + delta).toFixed(2))));
        const btn = document.getElementById('prZoomPctBtn');
        if (btn) btn.textContent = `${Math.round(_st.zoom * 100)}%`;
        const curP = _st.currentPage;
        await _buildPdfJsStage();
        goToPage(curP);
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

    function setDrawerTab(tab) {
        _st.drawerTab = tab;
        _renderSideDrawerDom();
    }

    function saveNotes(val) {
        _st.notes = String(val || '').slice(0, 6000);
        _persistDocData();
    }

    window.McqsPdfStudyReader = {
        __version: '1.0.0',
        openReader,
        close: closeReader,
        downloadMaterialDirect,
        downloadActive: (btn) => downloadMaterialDirect(_st.url, _st.title, btn),
        getSavedPdfSummary,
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
        setDrawerTab,
        saveNotes
    };

    window.openInAppMaterialViewer = openReader;
    window.downloadMaterialDirect = downloadMaterialDirect;
})();