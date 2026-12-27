// ==========================================================================
// 0C. MCQsPrep SUB-SECOND PERFORMANCE ENGINE (Milestone P3)
//     On-Demand Lazy KaTeX / Cropper / Marked + Exact-Layout Shimmer Skeletons
// ==========================================================================
(function initMcqsPerfEngineV1() {
    if (window.McqsPerf && window.McqsPerf.__version === 'P3.1.0') return;

    const MATH_SYNTAX_RE = /\$\$|\$[^\s$][^$\n]*\$|\\\(|\\\[/;
    const _loadedScripts = new Map();
    const _loadedStyles = new Set();

    function loadStylesheet(href, id) {
        if (_loadedStyles.has(href) || (id && document.getElementById(id))) {
            _loadedStyles.add(href);
            return;
        }
        const link = document.createElement('link');
        if (id) link.id = id;
        link.rel = 'stylesheet';
        link.href = href;
        document.head.appendChild(link);
        _loadedStyles.add(href);
    }

    function loadScript(src, id) {
        if (_loadedScripts.has(src)) return _loadedScripts.get(src);
        const existing = id ? document.getElementById(id) : null;
        if (existing && existing.dataset.loaded === '1') {
            return Promise.resolve(true);
        }
        const p = new Promise((resolve, reject) => {
            const s = document.createElement('script');
            if (id) s.id = id;
            s.src = src;
            s.async = true;
            s.onload = () => {
                s.dataset.loaded = '1';
                resolve(true);
            };
            s.onerror = () => {
                _loadedScripts.delete(src);
                reject(new Error('Failed to load ' + src));
            };
            document.head.appendChild(s);
        });
        _loadedScripts.set(src, p);
        return p;
    }

    // =========================================================================
    // 1. TRANSPARENT ON-DEMAND KATEX PROXY (0 KB until LaTeX appears on screen)
    // =========================================================================
    let _katexPromise = null;
    let _realRenderMath = null;
    const _mathQueue = [];

    function hasMathSyntax(text) {
        return typeof text === 'string' && text.length > 1 && MATH_SYNTAX_RE.test(text);
    }

    function _smartRenderMath(el, opts) {
        if (!el || !hasMathSyntax(el.textContent || '')) return;
        if (_realRenderMath) {
            try { _realRenderMath(el, opts); } catch (e) {}
        }
    }

    function _flushMathQueue() {
        while (_mathQueue.length > 0) {
            const item = _mathQueue.shift();
            if (item && item.el && item.el.isConnected && _realRenderMath) {
                try { _realRenderMath(item.el, item.opts); } catch (e) {}
            }
        }
    }

    async function ensureKaTeX() {
        if (_realRenderMath) return true;
        if (_katexPromise) return _katexPromise;
        _katexPromise = (async () => {
            loadStylesheet('https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css', 'mcqs-lazy-katex-css');
            await loadScript('https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.js', 'mcqs-lazy-katex-js');
            await loadScript('https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/contrib/auto-render.min.js', 'mcqs-lazy-katex-ar');
            if (typeof window.renderMathInElement === 'function' && window.renderMathInElement !== _proxyRenderMath) {
                _realRenderMath = window.renderMathInElement;
                window.renderMathInElement = _smartRenderMath;
            }
            _flushMathQueue();
            return Boolean(_realRenderMath);
        })().catch(() => {
            _katexPromise = null;
            return false;
        });
        return _katexPromise;
    }

    function _proxyRenderMath(el, opts) {
        if (!el || !hasMathSyntax(el.textContent || '')) return;
        if (_realRenderMath) {
            try { _realRenderMath(el, opts); } catch (e) {}
            return;
        }
        _mathQueue.push({ el, opts });
        ensureKaTeX();
    }

    if (typeof window.renderMathInElement !== 'function') {
        window.renderMathInElement = _proxyRenderMath;
    }

    // =========================================================================
    // 2. ON-DEMAND CROPPER.JS & MARKED.JS LOADERS
    // =========================================================================
    let _cropperPromise = null;
    async function ensureCropper() {
        if (typeof window.Cropper !== 'undefined') return true;
        if (_cropperPromise) return _cropperPromise;
        _cropperPromise = (async () => {
            loadStylesheet('https://cdnjs.cloudflare.com/ajax/libs/cropperjs/1.5.13/cropper.min.css', 'mcqs-lazy-cropper-css');
            await loadScript('https://cdnjs.cloudflare.com/ajax/libs/cropperjs/1.5.13/cropper.min.js', 'mcqs-lazy-cropper-js');
            return typeof window.Cropper !== 'undefined';
        })().catch(() => {
            _cropperPromise = null;
            return false;
        });
        return _cropperPromise;
    }

    let _markedPromise = null;
    async function ensureMarked() {
        if (typeof window.marked !== 'undefined') return true;
        if (_markedPromise) return _markedPromise;
        _markedPromise = loadScript('https://cdn.jsdelivr.net/npm/marked/marked.min.js', 'mcqs-lazy-marked-js')
            .then(() => typeof window.marked !== 'undefined')
            .catch(() => {
                _markedPromise = null;
                return false;
            });
        return _markedPromise;
    }

    // =========================================================================
    // 3. EXACT-LAYOUT SHIMMER SKELETON TEMPLATES (CLS < 0.02)
    // =========================================================================
    function _esc(s) {
        return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    const Skeleton = {
        quiz(subtitle = 'Loading questions...') {
            return `
                <div class="card mcqs-skel-card" style="max-width:880px; margin:0 auto;" aria-busy="true" aria-label="${_esc(subtitle)}">
                    <div class="mcqs-skel-row" style="justify-content:space-between; margin-bottom:14px;">
                        <div class="mcqs-skel-bar" style="width:140px; height:22px;"></div>
                        <div class="mcqs-skel-bar" style="width:88px; height:26px; border-radius:999px;"></div>
                    </div>
                    <div class="mcqs-skel-row" style="gap:7px; margin-bottom:16px; overflow:hidden;">
                        ${Array(10).fill('<div class="mcqs-skel-bar" style="width:34px; height:32px; flex-shrink:0; border-radius:8px;"></div>').join('')}
                    </div>
                    <div class="mcqs-skel-block" style="height:104px; margin-bottom:16px;"></div>
                    <div style="display:flex; flex-direction:column; gap:10px; margin-bottom:18px;">
                        <div class="mcqs-skel-block" style="height:50px;"></div>
                        <div class="mcqs-skel-block" style="height:50px;"></div>
                        <div class="mcqs-skel-block" style="height:50px;"></div>
                        <div class="mcqs-skel-block" style="height:50px;"></div>
                    </div>
                    <div class="mcqs-skel-row" style="justify-content:space-between; gap:10px;">
                        <div class="mcqs-skel-bar" style="flex:1; height:42px; border-radius:10px;"></div>
                        <div class="mcqs-skel-bar" style="flex:1; height:42px; border-radius:10px;"></div>
                        <div class="mcqs-skel-bar" style="flex:1; height:42px; border-radius:10px;"></div>
                    </div>
                </div>`;
        },

        leaderboard(title = 'Leaderboard') {
            return `
                <div class="card mcqs-skel-card" aria-busy="true" aria-label="Loading ${_esc(title)}">
                    <div class="mcqs-skel-bar" style="width:220px; height:24px; margin-bottom:10px;"></div>
                    <div class="mcqs-skel-bar" style="width:65%; height:13px; margin-bottom:20px;"></div>
                    <div style="display:flex; flex-direction:column; gap:10px;">
                        ${Array(6).fill('<div class="mcqs-skel-block" style="height:64px;"></div>').join('')}
                    </div>
                </div>`;
        },

        dashboard(title = 'Diagnostics') {
            return `
                <div class="ad-compact-shell" aria-busy="true" aria-label="Loading ${_esc(title)}">
                    <div class="ad-top-bar">
                        <div class="mcqs-skel-row" style="gap:8px; margin-bottom:12px;">
                            <div class="mcqs-skel-bar" style="width:72px; height:28px; border-radius:999px;"></div>
                            <div class="mcqs-skel-bar" style="width:72px; height:28px; border-radius:999px;"></div>
                            <div class="mcqs-skel-bar" style="width:84px; height:28px; border-radius:999px;"></div>
                        </div>
                        <div class="mcqs-skel-bar" style="width:240px; height:22px;"></div>
                    </div>
                    <div class="ad-telemetry-hero">
                        <div class="mcqs-skel-bar" style="width:96px; height:96px; border-radius:50%;"></div>
                        <div class="ad-kpi-quad-grid">
                            <div class="mcqs-skel-block" style="height:62px;"></div>
                            <div class="mcqs-skel-block" style="height:62px;"></div>
                            <div class="mcqs-skel-block" style="height:62px;"></div>
                            <div class="mcqs-skel-block" style="height:62px;"></div>
                        </div>
                    </div>
                    <div class="ad-split-row">
                        <div class="mcqs-skel-block" style="height:190px;"></div>
                        <div class="mcqs-skel-block" style="height:190px;"></div>
                    </div>
                </div>`;
        },

        list(title = 'Content', rows = 4) {
            return `
                <div class="mv-shell" aria-busy="true" aria-label="Loading ${_esc(title)}">
                    <div class="mcqs-inner-command-header" style="margin-bottom:0;">
                        <div class="mcqs-skel-bar" style="width:180px; height:14px; margin-bottom:10px;"></div>
                        <div class="mcqs-skel-bar" style="width:260px; height:26px;"></div>
                    </div>
                    <div style="display:flex; flex-direction:column; gap:12px;">
                        ${Array(rows).fill('<div class="mcqs-skel-block" style="height:82px; border-radius:12px;"></div>').join('')}
                    </div>
                </div>`;
        }
    };

    window.McqsPerf = {
        __version: 'P3.1.0',
        hasMathSyntax,
        ensureKaTeX,
        ensureCropper,
        ensureMarked,
        loadScript,
        loadStylesheet
    };
    window.McqsSkeleton = Skeleton;
})();