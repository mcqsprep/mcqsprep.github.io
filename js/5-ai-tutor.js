// ==========================================
// 7. NEXT-GEN ASK AI TUTOR STUDIO (PC + INSTALLED MOBILE PWA)
//    LaTeX-Safe Text Cleaner (Zero Raw \n Symbols), Structured Solution Cards,
//    Copy / Voice Listen / Follow-Up Chips, Photo Cropper & Doubt Diary Sync
// ==========================================
let aiBtn;
let pressTimer; let isDragging = false; let wasDragging = false; let startX, startY, initialX, initialY;
let cropper = null;
let aiChatHistory = [];
let lastExtractedQuestion = null;
let pendingBase64Image = null;
let _lastTypedPromptForSolve = '';
let _aiSavedWindowScrollY = 0;

const AI_MATH_DELIMS = [
    { left: '$$', right: '$$', display: true },
    { left: '$', right: '$', display: false },
    { left: '\\(', right: '\\)', display: false },
    { left: '\\[', right: '\\]', display: true }
];

// Injects complete next-gen AI Studio CSS & hard-hides PC pill bar / background scrollbars while Ask AI is open
(function injectNextGenAiStudioCss() {
    if (document.getElementById('mcqs-ai-studio-v2-css')) return;
    const st = document.createElement('style');
    st.id = 'mcqs-ai-studio-v2-css';
    st.textContent = `
        html.mcqs-ai-modal-open,
        html.mcqs-ai-modal-open body {
            overflow: hidden !important;
            height: 100% !important;
        }
        body.mcqs-ai-open #mcqsWebCenterNavPills,
        body.mcqs-ai-open .navbar,
        body.mcqs-ai-open #mobileAppDock,
        body.mcqs-ai-open #ai-floating-btn {
            display: none !important;
            opacity: 0 !important;
            visibility: hidden !important;
            pointer-events: none !important;
        }

        #aiModal.ai-studio-overlay {
            position: fixed !important;
            inset: 0 !important;
            z-index: 99990 !important;
            padding: 0 !important;
            background: #060913 !important;
        }
        .ai-studio-shell {
            position: relative;
            width: 100vw !important;
            height: 100dvh !important;
            max-width: 100vw !important;
            max-height: 100dvh !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            border-radius: 0 !important;
            display: flex !important;
            flex-direction: column !important;
            overflow: hidden !important;
            background:
                radial-gradient(620px 360px at 14% -8%, rgba(253, 184, 19, 0.08), transparent 65%),
                radial-gradient(560px 360px at 88% 8%, rgba(56, 189, 248, 0.08), transparent 68%),
                #060913 !important;
            color: #f1f5f9 !important;
        }

        /* Top Studio Bar */
        .ai-studio-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            padding: max(12px, env(safe-area-inset-top, 0px)) 18px 12px 18px;
            background: rgba(8, 13, 25, 0.86);
            backdrop-filter: blur(18px);
            -webkit-backdrop-filter: blur(18px);
            border-bottom: 1px solid rgba(148, 163, 184, 0.13);
            flex-shrink: 0;
            z-index: 15;
        }
        .ai-brand-cluster {
            display: flex;
            align-items: center;
            gap: 11px;
            min-width: 0;
        }
        .ai-brand-orb {
            width: 36px;
            height: 36px;
            border-radius: 12px;
            background: linear-gradient(135deg, rgba(253, 184, 19, 0.22), rgba(56, 189, 248, 0.18));
            border: 1px solid rgba(253, 184, 19, 0.48);
            color: #fdb813;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            box-shadow: 0 4px 16px rgba(253, 184, 19, 0.18);
        }
        .ai-brand-title {
            display: flex;
            align-items: center;
            gap: 6px;
            font-size: 15.5px;
            font-weight: 900;
            color: #ffffff;
            letter-spacing: -0.2px;
        }
        .ai-live-chip {
            display: inline-flex;
            align-items: center;
            gap: 5px;
            font-size: 10px;
            font-weight: 800;
            color: #34d399;
            background: rgba(16, 185, 129, 0.12);
            border: 1px solid rgba(16, 185, 129, 0.34);
            padding: 2px 7px;
            border-radius: 999px;
            letter-spacing: 0.2px;
        }
        .ai-live-dot {
            width: 6px;
            height: 6px;
            border-radius: 50%;
            background: #10b981;
            box-shadow: 0 0 8px #10b981;
        }
        .ai-brand-sub {
            font-size: 11px;
            color: #94a3b8;
            font-weight: 600;
            margin-top: 1px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
        .ai-header-actions {
            display: flex;
            align-items: center;
            gap: 8px;
            flex-shrink: 0;
        }
        .ai-hdr-btn {
            height: 34px;
            padding: 0 13px;
            border-radius: 999px;
            border: 1px solid rgba(148, 163, 184, 0.24);
            background: rgba(255, 255, 255, 0.05);
            color: #f1f5f9;
            font-size: 12px;
            font-weight: 800;
            display: inline-flex;
            align-items: center;
            gap: 6px;
            cursor: pointer;
            font-family: inherit;
            transition: 0.15s ease;
        }
        .ai-hdr-btn:hover {
            border-color: #fdb813;
            color: #fdb813;
            background: rgba(253, 184, 19, 0.1);
        }
        .ai-hdr-close {
            width: 34px;
            height: 34px;
            border-radius: 10px;
            border: 1px solid rgba(148, 163, 184, 0.22);
            background: rgba(255, 255, 255, 0.05);
            color: #cbd5e1;
            font-size: 16px;
            font-weight: 800;
            cursor: pointer;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            transition: 0.15s ease;
        }
        .ai-hdr-close:hover {
            border-color: rgba(239, 68, 68, 0.55);
            background: rgba(239, 68, 68, 0.15);
            color: #fca5a5;
        }

        /* Conversation Stream */
        .ai-chat-stream {
            flex: 1;
            min-height: 0;
            overflow-y: auto;
            padding: 20px 18px 26px 18px;
            display: flex;
            flex-direction: column;
            gap: 18px;
            width: 100%;
            max-width: 880px;
            margin: 0 auto;
            box-sizing: border-box;
            -webkit-overflow-scrolling: touch;
        }

        /* Hero Welcome Stage */
        .ai-welcome-stage {
            margin: auto;
            width: 100%;
            max-width: 680px;
            display: flex;
            flex-direction: column;
            align-items: center;
            text-align: center;
            padding: 12px 0 28px 0;
        }
        .ai-hero-emblem {
            width: 60px;
            height: 60px;
            border-radius: 20px;
            background: linear-gradient(145deg, rgba(253, 184, 19, 0.22), rgba(56, 189, 248, 0.2), rgba(168, 85, 247, 0.2));
            border: 1.5px solid rgba(253, 184, 19, 0.45);
            color: #fdb813;
            display: flex;
            align-items: center;
            justify-content: center;
            margin-bottom: 16px;
            box-shadow: 0 12px 34px rgba(253, 184, 19, 0.16);
        }
        .ai-welcome-title {
            margin: 0;
            font-size: clamp(22px, 3vw, 29px);
            font-weight: 900;
            letter-spacing: -0.025em;
            color: #ffffff;
        }
        .ai-welcome-sub {
            margin: 8px 0 22px 0;
            font-size: 13.5px;
            color: #94a3b8;
            line-height: 1.55;
            max-width: 490px;
        }
        .ai-starter-grid {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 10px;
            width: 100%;
        }
        .ai-starter-card {
            display: flex;
            align-items: flex-start;
            gap: 11px;
            padding: 13px 14px;
            border-radius: 14px;
            background: rgba(16, 24, 42, 0.78);
            border: 1px solid rgba(148, 163, 184, 0.16);
            color: #f8fafc;
            text-align: left;
            cursor: pointer;
            font-family: inherit;
            transition: transform 0.16s ease, border-color 0.16s ease, background 0.16s ease;
        }
        .ai-starter-card:hover {
            transform: translateY(-2px);
            border-color: rgba(253, 184, 19, 0.48);
            background: rgba(21, 31, 54, 0.94);
        }
        .ai-starter-ic {
            width: 36px;
            height: 36px;
            border-radius: 10px;
            border: 1px solid transparent;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 17px;
            flex-shrink: 0;
        }
        .ai-starter-body { min-width: 0; flex: 1; }
        .ai-starter-name { font-size: 13px; font-weight: 800; color: #ffffff; }
        .ai-starter-desc { font-size: 11.5px; color: #94a3b8; margin-top: 2px; line-height: 1.35; }

        /* User & AI Message Cards */
        .ai-user-row {
            align-self: flex-end;
            max-width: 84%;
            display: flex;
            align-items: flex-end;
            gap: 8px;
        }
        .ai-user-edit-btn {
            background: rgba(255, 255, 255, 0.07);
            border: 1px solid rgba(255, 255, 255, 0.12);
            color: #cbd5e1;
            width: 28px;
            height: 28px;
            border-radius: 50%;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 12px;
            opacity: 0.65;
            flex-shrink: 0;
            transition: 0.15s ease;
        }
        .ai-user-edit-btn:hover { opacity: 1; border-color: #fdb813; color: #fdb813; }
        .ai-user-bubble {
            background: linear-gradient(145deg, #1b2845 0%, #131d35 100%);
            color: #f8fafc;
            padding: 12px 16px;
            border-radius: 18px 18px 4px 18px;
            font-size: 14.2px;
            line-height: 1.55;
            border: 1px solid rgba(56, 189, 248, 0.25);
            box-shadow: 0 6px 20px rgba(0, 0, 0, 0.28);
            word-break: break-word;
        }

        .ai-model-row {
            align-self: stretch;
            width: 100%;
            display: flex;
            align-items: flex-start;
            gap: 11px;
        }
        .ai-model-avatar {
            width: 30px;
            height: 30px;
            border-radius: 10px;
            background: rgba(253, 184, 19, 0.14);
            border: 1px solid rgba(253, 184, 19, 0.42);
            color: #fdb813;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            margin-top: 2px;
        }
        .ai-model-body {
            flex: 1;
            min-width: 0;
            font-size: 14.8px;
            line-height: 1.72;
            color: #e2e8f0;
        }
        .ai-model-body p { margin: 0 0 10px 0; }
        .ai-model-body p:last-child { margin-bottom: 0; }
        .ai-model-body ul, .ai-model-body ol {
            margin: 6px 0 12px 0;
            padding-left: 20px;
        }
        .ai-model-body li { margin-bottom: 6px; }
        .ai-model-body strong { color: #ffffff; font-weight: 800; }
        .ai-model-body code {
            background: rgba(255, 255, 255, 0.08);
            padding: 1px 6px;
            border-radius: 5px;
            font-size: 13px;
            color: #fde68a;
        }

        /* Structured Solution Sections */
        .ai-sol-card {
            display: flex;
            flex-direction: column;
            gap: 12px;
        }
        .ai-sol-pill {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            font-size: 11px;
            font-weight: 800;
            padding: 4px 11px;
            border-radius: 999px;
            align-self: flex-start;
        }
        .ai-sol-section {
            background: rgba(15, 23, 42, 0.72);
            border: 1px solid rgba(148, 163, 184, 0.16);
            border-radius: 14px;
            padding: 13px 15px;
        }
        .ai-sol-section.is-concept {
            background: rgba(56, 189, 248, 0.07);
            border-color: rgba(56, 189, 248, 0.28);
            border-left: 3.5px solid #38bdf8;
        }
        .ai-sol-section.is-answer {
            background: rgba(16, 185, 129, 0.09);
            border-color: rgba(16, 185, 129, 0.36);
            border-left: 3.5px solid #10b981;
        }
        .ai-sol-sec-head {
            font-size: 10.5px;
            font-weight: 900;
            letter-spacing: 0.65px;
            text-transform: uppercase;
            margin-bottom: 6px;
            display: flex;
            align-items: center;
            gap: 6px;
        }
        .ai-sol-actions {
            display: flex;
            align-items: center;
            flex-wrap: wrap;
            gap: 7px;
            margin-top: 2px;
        }
        .ai-act-chip {
            height: 31px;
            padding: 0 11px;
            border-radius: 999px;
            border: 1px solid rgba(148, 163, 184, 0.22);
            background: rgba(255, 255, 255, 0.04);
            color: #cbd5e1;
            font-size: 11.5px;
            font-weight: 700;
            display: inline-flex;
            align-items: center;
            gap: 5px;
            cursor: pointer;
            font-family: inherit;
            transition: 0.14s ease;
        }
        .ai-act-chip:hover { border-color: #fdb813; color: #fdb813; background: rgba(253, 184, 19, 0.09); }
        .ai-act-chip.gold {
            border-color: rgba(253, 184, 19, 0.42);
            color: #fdb813;
            background: rgba(253, 184, 19, 0.1);
        }
        .ai-followups-row {
            display: flex;
            flex-wrap: wrap;
            gap: 6px;
            padding-top: 8px;
            border-top: 1px solid rgba(148, 163, 184, 0.12);
        }
        .ai-followup-btn {
            padding: 6px 11px;
            border-radius: 999px;
            border: 1px dashed rgba(148, 163, 184, 0.28);
            background: rgba(15, 23, 42, 0.55);
            color: #cbd5e1;
            font-size: 11.5px;
            font-weight: 700;
            cursor: pointer;
            font-family: inherit;
            transition: 0.14s ease;
        }
        .ai-followup-btn:hover {
            border-style: solid;
            border-color: #38bdf8;
            color: #38bdf8;
            background: rgba(56, 189, 248, 0.1);
        }

        /* Animated Thinking Shimmer */
        .ai-thinking-card {
            display: inline-flex;
            align-items: center;
            gap: 10px;
            padding: 10px 14px;
            border-radius: 14px;
            background: rgba(15, 23, 42, 0.85);
            border: 1px solid rgba(253, 184, 19, 0.28);
            font-size: 13px;
            font-weight: 700;
            color: #fde68a;
        }
        .ai-think-dots { display: inline-flex; gap: 4px; }
        .ai-think-dots span {
            width: 6px;
            height: 6px;
            border-radius: 50%;
            background: #fdb813;
            animation: aiThinkBounce 1.1s ease-in-out infinite;
        }
        .ai-think-dots span:nth-child(2) { animation-delay: 0.15s; background: #38bdf8; }
        .ai-think-dots span:nth-child(3) { animation-delay: 0.3s; background: #10b981; }
        @keyframes aiThinkBounce {
            0%, 80%, 100% { transform: scale(0.65); opacity: 0.45; }
            40% { transform: scale(1.15); opacity: 1; }
        }

        /* Floating Glass Composer Dock */
        .ai-composer-dock {
            padding: 10px 14px max(14px, env(safe-area-inset-bottom, 0px)) 14px;
            background: linear-gradient(180deg, rgba(6, 9, 19, 0) 0%, rgba(6, 9, 19, 0.96) 28%);
            flex-shrink: 0;
            z-index: 15;
            box-sizing: border-box;
            width: 100%;
        }
        .ai-composer-inner {
            position: relative;
            max-width: 840px;
            margin: 0 auto;
            width: 100%;
            box-sizing: border-box;
        }
        .ai-fuzzy-suggestions {
            display: none;
            position: absolute;
            bottom: calc(100% + 12px);
            left: 0;
            right: 0;
            background: rgba(13, 21, 39, 0.98);
            backdrop-filter: blur(16px);
            border: 1px solid rgba(148, 163, 184, 0.22);
            border-radius: 14px;
            z-index: 30;
            overflow: hidden;
            box-shadow: 0 14px 36px rgba(0, 0, 0, 0.72);
        }
        .ai-attach-popover {
            display: none;
            position: absolute;
            bottom: calc(100% + 12px);
            left: 0;
            background: rgba(13, 21, 39, 0.98);
            backdrop-filter: blur(16px);
            border-radius: 14px;
            padding: 6px;
            border: 1px solid rgba(253, 184, 19, 0.42);
            z-index: 60;
            box-shadow: 0 14px 36px rgba(0, 0, 0, 0.85);
            min-width: 215px;
        }
        .ai-attach-opt {
            width: 100%;
            background: transparent;
            border: none;
            padding: 10px 12px;
            color: #f8fafc;
            display: flex;
            align-items: center;
            gap: 10px;
            font-size: 13px;
            font-weight: 700;
            border-radius: 9px;
            cursor: pointer;
            font-family: inherit;
            text-align: left;
        }
        .ai-attach-opt:hover { background: rgba(253, 184, 19, 0.14); color: #fdb813; }

        .ai-composer-pill {
            display: flex;
            flex-direction: column;
            background: rgba(15, 23, 42, 0.92);
            border: 1.5px solid rgba(148, 163, 184, 0.22);
            border-radius: 26px;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.55);
            transition: border-color 0.18s ease, box-shadow 0.18s ease;
        }
        .ai-composer-pill:focus-within {
            border-color: rgba(253, 184, 19, 0.62);
            box-shadow: 0 0 0 3px rgba(253, 184, 19, 0.12), 0 12px 32px rgba(0, 0, 0, 0.65);
        }
        .ai-composer-row {
            display: flex;
            align-items: flex-end;
            gap: 8px;
            padding: 8px 10px;
        }
        .ai-comp-icon-btn {
            width: 38px;
            height: 38px;
            border-radius: 50%;
            border: 1px solid rgba(148, 163, 184, 0.22);
            background: rgba(255, 255, 255, 0.06);
            color: #e2e8f0;
            font-size: 20px;
            font-weight: 500;
            cursor: pointer;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            transition: 0.15s ease;
        }
        .ai-comp-icon-btn:hover { border-color: #fdb813; color: #fdb813; background: rgba(253, 184, 19, 0.12); }
        .ai-comp-textarea {
            flex: 1;
            min-width: 0;
            background: transparent !important;
            border: none !important;
            outline: none !important;
            box-shadow: none !important;
            color: #ffffff;
            font-size: 15px;
            line-height: 1.45;
            resize: none;
            max-height: 180px;
            padding: 8px 4px;
            margin: 0 !important;
            font-family: inherit;
            overflow-y: hidden;
        }
        .ai-comp-textarea::placeholder { color: #64748b; }
        .ai-comp-send-btn {
            width: 38px;
            height: 38px;
            border-radius: 50%;
            border: none;
            background: linear-gradient(135deg, #fdb813 0%, #f59e0b 100%);
            color: #090d16;
            cursor: pointer;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            box-shadow: 0 4px 14px rgba(253, 184, 19, 0.34);
            transition: transform 0.14s ease;
        }
        .ai-comp-send-btn:hover { transform: scale(1.05); }
        .ai-comp-send-btn:active { transform: scale(0.94); }
        .ai-composer-hint {
            text-align: center;
            font-size: 10.5px;
            color: #64748b;
            margin-top: 6px;
            font-weight: 600;
        }

        @media (max-width: 640px) {
            .ai-studio-header { padding: max(10px, env(safe-area-inset-top, 0px)) 12px 10px 12px; }
            .ai-brand-sub { display: none; }
            .ai-chat-stream { padding: 14px 11px 18px 11px; gap: 15px; }
            .ai-starter-grid { grid-template-columns: 1fr; gap: 8px; }
            .ai-user-row { max-width: 92%; }
            .ai-model-avatar { width: 26px; height: 26px; }
            .ai-model-body { font-size: 14.3px; }
            .ai-composer-hint { display: none; }
        }
    `;
    document.head.appendChild(st);
})();

// ==========================================
// LATEX-SAFE AI RESPONSE CLEANER (ELIMINATES ALL RAW \n, \t & JUNK SYMBOLS)
// ==========================================
function cleanAiResponseText(rawInput) {
    if (!rawInput) return '';
    let str = String(rawInput);

    // Protect math blocks ($...$, $$...$$, \[...\], \(...\)) so real LaTeX commands (\neq, \nu, \nabla, \not) are NEVER touched
    const mathSlots = [];
    str = str.replace(/\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$(?!\s)([^$\n]+?)(?!\s)\$/g, (match) => {
        const idx = mathSlots.length;
        // Inside math blocks, only fix accidental literal "\n" followed by space/newline
        mathSlots.push(match.replace(/\\n(?=\s|$)/g, ' '));
        return `@@MCQS_MATH_${idx}@@`;
    });

    // Outside math blocks: unescape literal JSON newlines/tabs/quotes safely
    str = str
        .replace(/\\r\\n/g, '\n')
        .replace(/\\n(?!(?:eq\b|e\b|u\b|abla\b|eg\b|ot(?:in)?\b|i\b|less\b|gtr\b|leq\b|geq\b|mid\b|parallel\b|rightarrow\b|leftarrow\b|ewline\b|oindent\b|ormalsize\b|atural\b|warrow\b|earrow\b))/g, '\n')
        .replace(/\\t/g, '  ')
        .replace(/\\"/g, '"')
        .replace(/\\'/g, "'")
        .replace(/\r\n?/g, '\n');

    // Clean bullet & numbered-list spacing so Markdown renders crisp lists instead of run-on lines
    str = str
        .replace(/([^\n])\n[ \t]*[-•*][ \t]+/g, '$1\n\n- ')
        .replace(/\n[ \t]*[-•][ \t]+/g, '\n- ')
        .replace(/([^\n])\n(\d+\.\s+)/g, '$1\n\n$2')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

    // Restore protected LaTeX math spans
    str = str.replace(/@@MCQS_MATH_(\d+)@@/g, (_, idx) => mathSlots[Number(idx)] || '');
    return str;
}
window.cleanAiResponseText = cleanAiResponseText;

function _renderCleanAiMarkdown(rawText) {
    const cleaned = cleanAiResponseText(rawText);
    if (typeof formatTextWithMath === 'function') {
        return formatTextWithMath(cleaned);
    }
    if (typeof marked !== 'undefined' && typeof marked.parse === 'function') {
        const parsed = marked.parse(cleaned, { breaks: true });
        return typeof window.sanitizeHtml === 'function' ? window.sanitizeHtml(parsed) : parsed;
    }
    return (window.escapeHtml ? window.escapeHtml(cleaned) : cleaned).replace(/\n/g, '<br>');
}

function _aiPlainTextForCopy(rawText) {
    return cleanAiResponseText(rawText)
        .replace(/\*\*(.*?)\*\*/g, '$1')
        .replace(/__(.*?)__/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .trim();
}

// ==========================================
// DRAGGABLE FLOATING AI BUTTON
// ==========================================
function initAIButton() {
    aiBtn = document.getElementById('ai-floating-btn');
    if (aiBtn) {
        aiBtn.addEventListener('mousedown', startPress);
        aiBtn.addEventListener('touchstart', startPress, { passive: true });
        aiBtn.onclick = function (e) {
            if (wasDragging) {
                e.preventDefault();
                e.stopPropagation();
                wasDragging = false;
                return false;
            }
            openAIModal();
        };
    }
    document.addEventListener('mouseup', endPress);
    document.addEventListener('touchend', endPress);
    document.addEventListener('mousemove', drag);
    document.addEventListener('touchmove', drag, { passive: false });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAIButton);
else initAIButton();

function startPress(e) {
    if (!aiBtn) return;
    if (e.type === 'touchstart') {
        initialX = e.touches[0].clientX - aiBtn.getBoundingClientRect().left;
        initialY = e.touches[0].clientY - aiBtn.getBoundingClientRect().top;
    } else {
        initialX = e.clientX - aiBtn.getBoundingClientRect().left;
        initialY = e.clientY - aiBtn.getBoundingClientRect().top;
    }
    isDragging = false;
    wasDragging = false;
    pressTimer = setTimeout(() => {
        isDragging = true;
        aiBtn.classList.add('draggable');
    }, 200);
}

function drag(e) {
    if (!isDragging || !aiBtn) return;
    e.preventDefault();
    wasDragging = true;
    let currentX = e.type === 'touchmove' ? e.touches[0].clientX : e.clientX;
    let currentY = e.type === 'touchmove' ? e.touches[0].clientY : e.clientY;
    let newLeft = Math.max(0, Math.min(window.innerWidth - aiBtn.offsetWidth, currentX - initialX));
    let newTop = Math.max(0, Math.min(window.innerHeight - aiBtn.offsetHeight, currentY - initialY));
    aiBtn.style.left = newLeft + 'px';
    aiBtn.style.top = newTop + 'px';
    aiBtn.style.right = 'auto';
    aiBtn.style.bottom = 'auto';
}

function endPress() {
    clearTimeout(pressTimer);
    if (isDragging && aiBtn) {
        isDragging = false;
        aiBtn.classList.remove('draggable');
    }
}

// ==========================================
// STUDIO CONTROLS, COMPOSER & IMAGE CROPPER
// ==========================================
function autoExpandTextarea(field) {
    if (!field) return;
    field.style.height = 'auto';
    field.style.height = Math.min(field.scrollHeight, 180) + 'px';
    field.style.overflowY = field.scrollHeight > 180 ? 'auto' : 'hidden';
}

function toggleAttachMenu() {
    const menu = document.getElementById('ai-attach-menu');
    const fuzzyBox = document.getElementById('ai-fuzzy-box');
    if (!menu) return;
    const isOpening = window.getComputedStyle(menu).display === 'none';
    if (isOpening) {
        if (window.McqsPerf) window.McqsPerf.ensureCropper();
        if (fuzzyBox) fuzzyBox.style.display = 'none';
        menu.style.display = 'block';
    } else {
        menu.style.display = 'none';
    }
}

if (!window._aiAttachOutsideClickBound) {
    window._aiAttachOutsideClickBound = true;
    document.addEventListener('click', function (e) {
        const menu = document.getElementById('ai-attach-menu');
        if (!menu || menu.style.display === 'none') return;
        if (!menu.contains(e.target) && !e.target.closest('button[onclick*="toggleAttachMenu"]')) {
            menu.style.display = 'none';
        }
    });
    document.addEventListener('keydown', function (e) {
        const modal = document.getElementById('aiModal');
        if (e.key === 'Escape' && modal && modal.style.display !== 'none') {
            closeAIModal();
        }
    });
}

function handleAIPaste(e) {
    const items = (e.clipboardData || window.clipboardData).items;
    for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
            const file = items[i].getAsFile();
            if (!file) continue;
            e.preventDefault();
            _openImageInAiCropper(file);
            break;
        }
    }
}

function _openImageInAiCropper(file) {
    const reader = new FileReader();
    reader.onload = async function (event) {
        const idle = document.getElementById('ai-idle-view');
        if (idle) idle.style.display = 'none';
        Array.from(document.getElementById('gemini-chat-history').children).forEach((child) => {
            if (child.id !== 'ai-idle-view' && child.id !== 'ai-cropper-view') child.style.display = 'none';
        });
        document.getElementById('ai-cropper-view').style.display = 'flex';
        const imgNode = document.getElementById('aiCropperImage');
        imgNode.src = event.target.result;
        if (cropper) { cropper.destroy(); cropper = null; }
        if (typeof Cropper === 'undefined' && window.McqsPerf) await window.McqsPerf.ensureCropper();
        if (typeof Cropper !== 'undefined') {
            cropper = new Cropper(imgNode, { viewMode: 1, autoCropArea: 0.85, background: false });
        }
    };
    reader.readAsDataURL(file);
}

function openAIModal() {
    if (window.McqsPerf) {
        if (typeof window.McqsPerf.ensureMarked === 'function') window.McqsPerf.ensureMarked();
        if (typeof window.McqsPerf.ensureKatex === 'function') window.McqsPerf.ensureKatex();
    }

    const modal = document.getElementById('aiModal');
    if (modal && modal.style.display === 'none') {
        _aiSavedWindowScrollY = window.scrollY || 0;
    }

    document.documentElement.classList.add('mcqs-ai-modal-open');
    document.body.classList.add('hide-bottom-bar', 'mcqs-any-modal-open', 'mcqs-ai-open');
    if (modal) modal.style.display = 'flex';

    const idle = document.getElementById('ai-idle-view');
    const cropView = document.getElementById('ai-cropper-view');
    if (idle) idle.style.display = 'flex';
    if (cropView) cropView.style.display = 'none';

    const historyContainer = document.getElementById('gemini-chat-history');
    if (historyContainer) {
        Array.from(historyContainer.children).forEach((child) => {
            if (child.id !== 'ai-idle-view' && child.id !== 'ai-cropper-view') historyContainer.removeChild(child);
        });
    }

    const input = document.getElementById('aiTextInput');
    if (input) {
        input.value = '';
        autoExpandTextarea(input);
        if (window.innerWidth > 860) setTimeout(() => input.focus(), 60);
    }
    const fuzzy = document.getElementById('ai-fuzzy-box');
    const attach = document.getElementById('ai-attach-menu');
    if (fuzzy) fuzzy.style.display = 'none';
    if (attach) attach.style.display = 'none';
    clearPendingImage();

    aiChatHistory = [];
    lastExtractedQuestion = null;
    _lastTypedPromptForSolve = '';

    if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
}

function closeAIModal() {
    if (window.McqsVoiceTTS && typeof window.McqsVoiceTTS.stop === 'function') window.McqsVoiceTTS.stop();
    const modal = document.getElementById('aiModal');
    if (modal) modal.style.display = 'none';

    document.documentElement.classList.remove('mcqs-ai-modal-open');
    document.body.classList.remove('mcqs-ai-open', 'mcqs-any-modal-open');

    const routeType = window.McqsRouter ? window.McqsRouter.getRoute().type : window.location.hash.replace(/^#\/?/, '');
    const inActiveQuizUi = document.body.classList.contains('mcqs-quiz-screen-active');
    if (!inActiveQuizUi && routeType !== 'quiz' && routeType !== 'custom-setup' && routeType !== 'admin' && routeType !== 'admin-panel') {
        document.body.classList.remove('hide-bottom-bar');
    }
    if (cropper) { cropper.destroy(); cropper = null; }
    window.scrollTo(0, _aiSavedWindowScrollY);
    if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
}

function aiQuickPrompt(promptText) {
    const inp = document.getElementById('aiTextInput');
    if (!inp) return;
    inp.value = promptText;
    autoExpandTextarea(inp);
    handleAISend();
}

function askAiFollowUp(followUpText) {
    const inp = document.getElementById('aiTextInput');
    if (!inp) return;
    inp.value = followUpText;
    autoExpandTextarea(inp);
    handleAISend();
}

async function copyAiResponseText(copyId, btnEl) {
    const txt = (window._aiCopyStore && window._aiCopyStore[copyId]) || '';
    if (!txt) return;
    try {
        await navigator.clipboard.writeText(txt);
        const orig = btnEl ? btnEl.innerHTML : '';
        if (btnEl) {
            btnEl.innerHTML = '✅ Copied';
            setTimeout(() => { btnEl.innerHTML = orig; }, 1600);
        }
    } catch (e) {
        if (typeof showNotification === 'function') showNotification('⚠️ Clipboard blocked by browser.');
    }
}

function handleAIFuzzySuggestions() {
    const raw = (document.getElementById('aiTextInput')?.value || '').trim().toLowerCase();
    const box = document.getElementById('ai-fuzzy-box');
    if (!box) return;
    if (raw.length < 3) { box.style.display = 'none'; return; }
    const tokens = raw.split(/\s+/).filter((w) => w.length > 2);
    const matches = [];
    function scanTree(obj, path = []) {
        for (const k in obj) {
            if (k === 'Daily Quiz Challenge') continue;
            const full = [...path, k];
            const kLower = k.toLowerCase();
            if (tokens.some((t) => kLower.includes(t))) matches.push({ type: 'Topic', title: full.join(' > '), text: k });
            if (obj[k] && typeof obj[k] === 'object' && !Array.isArray(obj[k])) scanTree(obj[k], full);
        }
    }
    if (typeof appData !== 'undefined') scanTree(appData);
    if (!matches.length) {
        box.style.display = 'none';
        return;
    }
    box.innerHTML = matches.slice(0, 5).map((m) => `<div class="ai-fuzzy-item" onclick="insertAISuggestion('${m.text.replace(/'/g, "\\'")}')" style="padding:11px 15px; border-bottom:1px solid rgba(148,163,184,0.12); cursor:pointer; display:flex; justify-content:space-between; color:#f8fafc; font-size:13px;"><span>📚 <b>${window.escapeHtml ? window.escapeHtml(m.title) : m.title}</b></span><span style="color:#fdb813; font-weight:800;">Use &rarr;</span></div>`).join('');
    box.style.display = 'block';
}

function insertAISuggestion(text) {
    const input = document.getElementById('aiTextInput');
    if (!input) return;
    input.value = text + ': ';
    autoExpandTextarea(input);
    const box = document.getElementById('ai-fuzzy-box');
    if (box) box.style.display = 'none';
    input.focus();
}

function handleAIImageUpload(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    _openImageInAiCropper(file);
}

function cancelCropper() {
    if (cropper) { cropper.destroy(); cropper = null; }
    document.getElementById('ai-cropper-view').style.display = 'none';
    Array.from(document.getElementById('gemini-chat-history').children).forEach((child) => {
        if (child.id !== 'ai-idle-view' && child.id !== 'ai-cropper-view') child.style.display = '';
    });
    if (aiChatHistory.length === 0) document.getElementById('ai-idle-view').style.display = 'flex';
    const f1 = document.getElementById('aiImageInput');
    const f2 = document.getElementById('aiCameraInput');
    if (f1) f1.value = '';
    if (f2) f2.value = '';
}

function confirmCropAndSolve() {
    if (!cropper) return;
    const canvas = cropper.getCroppedCanvas();
    pendingBase64Image = canvas.toDataURL('image/jpeg', 0.88).split(',')[1];
    cancelCropper();
    document.getElementById('ai-input-image-preview').src = 'data:image/jpeg;base64,' + pendingBase64Image;
    document.getElementById('ai-image-preview-container').style.display = 'block';
    document.getElementById('aiTextInput').focus();
}

function clearPendingImage() {
    pendingBase64Image = null;
    const prevContainer = document.getElementById('ai-image-preview-container');
    if (prevContainer) prevContainer.style.display = 'none';
}

function editUserMessage(btn) {
    const rawText = btn.getAttribute('data-text') || '';
    const inputEl = document.getElementById('aiTextInput');
    if (!inputEl) return;
    inputEl.value = rawText;
    autoExpandTextarea(inputEl);
    inputEl.focus();
}

function appendChatBubble(role, htmlContent, rawText = '') {
    const historyContainer = document.getElementById('gemini-chat-history');
    if (!historyContainer) return;

    if (role === 'user') {
        const wrapper = document.createElement('div');
        wrapper.className = 'ai-user-row';

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'ai-user-edit-btn';
        editBtn.innerHTML = '✎';
        editBtn.title = 'Edit & resend';
        editBtn.setAttribute('data-text', rawText.replace(/"/g, '&quot;'));
        editBtn.onclick = () => editUserMessage(editBtn);

        const bubble = document.createElement('div');
        bubble.className = 'ai-chat-bubble ai-user-bubble';
        bubble.innerHTML = htmlContent;

        wrapper.appendChild(editBtn);
        wrapper.appendChild(bubble);
        historyContainer.appendChild(wrapper);
    } else if (role === 'loading') {
        const row = document.createElement('div');
        row.className = 'ai-model-row';
        row.id = 'ai-typing-indicator';
        row.innerHTML = `
            <div class="ai-model-avatar" aria-hidden="true">✨</div>
            <div class="ai-thinking-card">
                <span class="ai-think-dots"><span></span><span></span><span></span></span>
                <span id="loading-text-msg">${htmlContent}</span>
            </div>`;
        historyContainer.appendChild(row);
    } else {
        const row = document.createElement('div');
        row.className = 'ai-model-row';
        row.innerHTML = `
            <div class="ai-model-avatar" aria-hidden="true">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.1 5.9L20 10l-5.9 2.1L12 18l-2.1-5.9L4 10l5.9-2.1L12 2z"/></svg>
            </div>
            <div class="ai-chat-bubble ai-model-body">${htmlContent}</div>`;
        historyContainer.appendChild(row);

        const bodyEl = row.querySelector('.ai-model-body');
        if (bodyEl && typeof renderMathInElement === 'function') {
            renderMathInElement(bodyEl, { delimiters: AI_MATH_DELIMS, throwOnError: false, errorColor: '#fdb813' });
        }
    }

    historyContainer.scrollTo({ top: historyContainer.scrollHeight, behavior: 'smooth' });
}

async function handleAISend() {
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) || currentUser || window.currentUser;
    if (!activeUser) {
        showNotification('🔒 Please sign in with Google to use the AI Tutor.');
        if (typeof showAuthModal === 'function') showAuthModal();
        return;
    }

    const inputEl = document.getElementById('aiTextInput');
    let text = (inputEl?.value || '').trim();
    if (!text && !pendingBase64Image) return;
    if (!text && pendingBase64Image) text = 'Solve the question shown in this image step by step.';

    if (inputEl) {
        inputEl.value = '';
        autoExpandTextarea(inputEl);
    }
    const fuzzy = document.getElementById('ai-fuzzy-box');
    const idle = document.getElementById('ai-idle-view');
    if (fuzzy) fuzzy.style.display = 'none';
    if (idle) idle.style.display = 'none';

    const safeUserTextHtml = (window.escapeHtml ? window.escapeHtml(text) : text).replace(/\n/g, '<br>');
    let displayHtml = safeUserTextHtml;
    if (pendingBase64Image) {
        displayHtml = `<img src="data:image/jpeg;base64,${pendingBase64Image}" style="max-height:130px; border-radius:10px; margin-bottom:8px; display:block; border:1px solid rgba(255,255,255,0.2);">` + safeUserTextHtml;
    }

    appendChatBubble('user', displayHtml, text);

    const isVision = Boolean(pendingBase64Image);
    const currentImg = pendingBase64Image;
    _lastTypedPromptForSolve = isVision ? '' : text;
    clearPendingImage();

    if (aiChatHistory.length === 0 || isVision) {
        if (!isVision) {
            try {
                const cacheSnap = await db.collection('ai_doubt_diary')
                    .where('userId', '==', activeUser.uid)
                    .where('questionText', '==', text)
                    .limit(1)
                    .get();
                if (!cacheSnap.empty) {
                    const cachedData = cacheSnap.docs[0].data();
                    await renderAISolution({ extractedQuestion: cachedData.questionText, subject: cachedData.subject, solution: cachedData.solution, searchKeywords: [] }, true, false);
                    return;
                }
            } catch (e) {}
        }

        const payload = isVision
            ? { mode: 'solve', text, image: currentImg, mimeType: 'image/jpeg' }
            : { mode: 'solve', text };
        await callAIWorker(payload, 3, text, isVision);
    } else {
        aiChatHistory.push({ role: 'user', text });
        await callAIWorker({ mode: 'chat', text, conversationHistory: aiChatHistory.slice(0, -1) }, 3, text, false);
    }
}

async function callAIWorker(payload, retries = 3, originalUserText = '', isVision = false) {
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) || null;
    if (!activeUser) {
        showNotification('🔒 Session expired. Please sign in again.');
        if (typeof showAuthModal === 'function') showAuthModal();
        return;
    }

    appendChatBubble('loading', isVision ? 'Scanning image & verifying with NCERT...' : 'Analyzing with NCERT models...');

    const fetchToken = async (force = false) => {
        if (typeof window.getFreshFirebaseIdToken === 'function') return window.getFreshFirebaseIdToken(force);
        return activeUser.getIdToken(force);
    };

    let idToken = '';
    try {
        idToken = await fetchToken(false);
    } catch (tokenErr) {
        document.getElementById('ai-typing-indicator')?.remove();
        showNotification('❌ Auth token error. Please refresh and sign in again.');
        return;
    }

    let didForceRefreshToken = false;

    for (let attempt = 1; attempt <= retries; attempt++) {
        try {
            if (attempt > 1) {
                const indicatorText = document.getElementById('loading-text-msg');
                if (indicatorText) indicatorText.innerHTML = `<span style="color:#fbbf24;">High traffic — retrying (${attempt}/${retries})...</span>`;
            }

            const res = await fetch(AI_WORKER_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer ' + idToken
                },
                body: JSON.stringify(payload)
            });

            if (res.status === 401 && !didForceRefreshToken) {
                didForceRefreshToken = true;
                try {
                    idToken = await fetchToken(true);
                    if (idToken) { attempt--; continue; }
                } catch (refreshErr) {}
            }

            if (res.status === 401) throw new Error('Unauthorized: Please sign in with Google to use AI Tutor.');
            if (res.status === 429) throw new Error('Daily AI Tutor limit reached. Please try again tomorrow!');

            const data = await res.json();
            if (!res.ok || data.error) throw new Error(data.error || `Request failed (${res.status})`);

            if (window.McqsPerf) {
                await Promise.all([
                    typeof window.McqsPerf.ensureMarked === 'function' ? window.McqsPerf.ensureMarked() : Promise.resolve(),
                    typeof window.McqsPerf.ensureKatex === 'function' ? window.McqsPerf.ensureKatex() : Promise.resolve()
                ]);
            }

            if (payload.mode === 'solve') {
                await renderAISolution(data, false, isVision);
            } else {
                document.getElementById('ai-typing-indicator')?.remove();
                const cleanReply = cleanAiResponseText(data.reply || '');
                aiChatHistory.push({ role: 'model', text: cleanReply });

                const bubbleId = 'msg_' + Date.now();
                window.chatDoubts = window.chatDoubts || {};
                window.chatDoubts[bubbleId] = { q: originalUserText, a: cleanReply };
                window._aiCopyStore = window._aiCopyStore || {};
                window._aiCopyStore[bubbleId] = _aiPlainTextForCopy(cleanReply);

                const parsedHTML = _renderCleanAiMarkdown(cleanReply);
                const cardHtml = `
                    <div class="ai-sol-card">
                        <div class="ai-sol-section" id="aiReadBody_${bubbleId}">${parsedHTML}</div>
                        <div class="ai-sol-actions">
                            <button type="button" class="ai-act-chip" onclick="copyAiResponseText('${bubbleId}', this)">📋 Copy</button>
                            ${window.McqsVoiceTTS ? `<button type="button" class="ai-act-chip" onclick="window.McqsVoiceTTS.toggleElement('aiReadBody_${bubbleId}', this)">🔊 Listen</button>` : ''}
                            <button type="button" class="ai-act-chip gold" onclick="saveChatDoubt('${bubbleId}', this)">📔 Save to Diary</button>
                        </div>
                    </div>`;
                appendChatBubble('model', cardHtml);
            }
            return;
        } catch (e) {
            const errorMsg = (e.message || '').toLowerCase();
            const isHighDemand = errorMsg.includes('high demand') || errorMsg.includes('overloaded') || errorMsg.includes('503');
            if (isHighDemand && attempt < retries) {
                await new Promise((resolve) => setTimeout(resolve, 2400));
            } else {
                document.getElementById('ai-typing-indicator')?.remove();
                showNotification('❌ AI Error: ' + e.message);
                appendChatBubble('model', `<div class="ai-sol-section" style="border-color:rgba(239,68,68,0.45); background:rgba(239,68,68,0.08); color:#fca5a5;"><b>Could not complete request:</b> ${window.escapeHtml ? window.escapeHtml(e.message) : e.message}</div>`);
                return;
            }
        }
    }
}

async function renderAISolution(data, isCached = false, fromImage = false) {
    document.getElementById('ai-typing-indicator')?.remove();

    const cleanExtracted = cleanAiResponseText(data.extractedQuestion || '');
    const cleanConcept = cleanAiResponseText(data.solution?.keyConcept || '');
    const cleanSteps = cleanAiResponseText(data.solution?.stepByStep || '');
    const cleanAnswer = cleanAiResponseText(data.solution?.finalAnswer || '');

    const cleanData = {
        ...data,
        extractedQuestion: cleanExtracted,
        solution: {
            keyConcept: cleanConcept,
            stepByStep: cleanSteps,
            finalAnswer: cleanAnswer
        }
    };
    lastExtractedQuestion = cleanData;

    aiChatHistory = [{ role: 'user', text: 'Solve this: ' + cleanExtracted }];
    const solutionMarkdown = `**Core Concept:** ${cleanConcept}\n\n**Step-by-Step Explanation:**\n${cleanSteps}\n\n**Final Answer:** ${cleanAnswer}`;
    aiChatHistory.push({ role: 'model', text: solutionMarkdown });

    const copyId = 'sol_' + Date.now();
    window._aiCopyStore = window._aiCopyStore || {};
    window._aiCopyStore[copyId] = _aiPlainTextForCopy(solutionMarkdown);

    let statusPillHtml = '';
    if (isCached) {
        statusPillHtml = `<span class="ai-sol-pill" style="background:rgba(253,184,19,0.14); border:1px solid rgba(253,184,19,0.4); color:#fdb813;">⚡ Instant Doubt Diary Match</span>`;
    } else {
        const isFound = await checkDatabaseForQuestion(data.searchKeywords);
        if (isFound) {
            statusPillHtml = `<div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; background:rgba(16,185,129,0.1); border:1px solid rgba(16,185,129,0.38); padding:9px 12px; border-radius:12px;">
                <div style="font-size:12px;"><b style="color:#34d399;">✅ Verified in MCQsPrep Bank</b> <span style="color:#94a3b8;">• ${window.escapeHtml ? window.escapeHtml(isFound.path) : isFound.path}</span></div>
                <button type="button" onclick="closeAIModal(); jumpToSection(${JSON.stringify(isFound.path.split(' > ')).replace(/"/g, "'")}); window.location.hash='#/quiz';" style="background:#10b981; border:none; padding:5px 11px; color:#fff; border-radius:8px; cursor:pointer; font-weight:800; font-size:11.5px;">Practice Topic →</button>
            </div>`;
        } else {
            statusPillHtml = `<span class="ai-sol-pill" style="background:rgba(56,189,248,0.1); border:1px solid rgba(56,189,248,0.3); color:#38bdf8;">✨ Verified NCERT Solution${data.subject ? ` • ${window.escapeHtml ? window.escapeHtml(data.subject) : data.subject}` : ''}</span>`;
        }
    }

    // Only display Extracted Question card when scanned from an image (avoids repeating typed text back to user!)
    const extractedCardHtml = (fromImage && cleanExtracted)
        ? `<div class="ai-sol-section" style="padding:10px 13px; background:rgba(255,255,255,0.03);">
                <div class="ai-sol-sec-head" style="color:#94a3b8;">📸 Detected Question</div>
                <div style="font-size:13.5px; color:#cbd5e1;">${_renderCleanAiMarkdown(cleanExtracted)}</div>
           </div>`
        : '';

    const conceptCardHtml = cleanConcept
        ? `<div class="ai-sol-section is-concept">
                <div class="ai-sol-sec-head" style="color:#38bdf8;">💡 Core Concept</div>
                <div>${_renderCleanAiMarkdown(cleanConcept)}</div>
           </div>`
        : '';

    const stepsCardHtml = cleanSteps
        ? `<div class="ai-sol-section">
                <div class="ai-sol-sec-head" style="color:#fdb813;">🧭 Step-by-Step Explanation</div>
                <div>${_renderCleanAiMarkdown(cleanSteps)}</div>
           </div>`
        : '';

    const answerCardHtml = cleanAnswer
        ? `<div class="ai-sol-section is-answer">
                <div class="ai-sol-sec-head" style="color:#34d399;">✅ Final Answer</div>
                <div style="font-weight:700; color:#ffffff;">${_renderCleanAiMarkdown(cleanAnswer)}</div>
           </div>`
        : '';

    const fullCardHtml = `
        <div class="ai-sol-card">
            ${statusPillHtml}
            <div id="aiReadBody_${copyId}" style="display:flex; flex-direction:column; gap:10px;">
                ${extractedCardHtml}
                ${conceptCardHtml}
                ${stepsCardHtml}
                ${answerCardHtml}
            </div>
            <div class="ai-sol-actions">
                <button type="button" class="ai-act-chip" onclick="copyAiResponseText('${copyId}', this)">📋 Copy</button>
                ${window.McqsVoiceTTS ? `<button type="button" class="ai-act-chip" onclick="window.McqsVoiceTTS.toggleElement('aiReadBody_${copyId}', this)">🔊 Listen</button>` : ''}
                <button type="button" class="ai-act-chip gold" onclick="saveToDoubtDiary(this)">📔 Save to Doubt Diary</button>
            </div>
            <div class="ai-followups-row">
                <button type="button" class="ai-followup-btn" onclick="askAiFollowUp('Give me a crisp 1-line memory trick or mnemonic to remember this permanently.')">🧠 1-Line Memory Trick</button>
                <button type="button" class="ai-followup-btn" onclick="askAiFollowUp('Explain this even more simply like I am revising 1 day before the exam.')">⚡ Simpler Summary</button>
                <button type="button" class="ai-followup-btn" onclick="askAiFollowUp('Give me 1 high-yield NEET/JEE practice MCQ on this exact concept with options A-D.')">📝 Quiz Me 1 Similar MCQ</button>
            </div>
        </div>`;

    appendChatBubble('model', fullCardHtml);
}

async function saveChatDoubt(bubbleId, btnEl) {
    if (!currentUser) { showAuthModal(); return; }
    const data = window.chatDoubts && window.chatDoubts[bubbleId];
    if (!data) return;

    if (btnEl) { btnEl.innerText = 'Saving...'; btnEl.disabled = true; }
    try {
        await db.collection('ai_doubt_diary').add({
            userId: currentUser.uid,
            questionText: cleanAiResponseText(data.q),
            subject: lastExtractedQuestion ? lastExtractedQuestion.subject : 'Follow-up Doubt',
            solution: {
                keyConcept: 'AI Chat Follow-Up',
                stepByStep: cleanAiResponseText(data.a),
                finalAnswer: 'Review steps above.'
            },
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });
        if (btnEl) {
            btnEl.innerHTML = '✅ Saved';
            btnEl.style.background = 'rgba(16,185,129,0.2)';
            btnEl.style.color = '#34d399';
            btnEl.style.borderColor = 'rgba(16,185,129,0.45)';
        }
        showNotification('📔 Saved to your Doubt Diary!');
    } catch (e) {
        if (btnEl) { btnEl.innerText = '❌ Failed'; btnEl.disabled = false; }
        showNotification('❌ Error: ' + e.message);
    }
}

async function checkDatabaseForQuestion(keywords) {
    if (!keywords || keywords.length === 0) return null;
    try {
        const snap = await db.collection('content').where('type', '==', 'mcq').limit(100).get();
        let foundDoc = null;
        snap.forEach((doc) => {
            const qText = (doc.data().question || '').toLowerCase();
            let matchCount = 0;
            keywords.forEach((k) => { if (qText.includes(String(k).toLowerCase())) matchCount++; });
            if (matchCount >= Math.min(3, keywords.length)) foundDoc = doc.data();
        });
        return foundDoc;
    } catch (e) { return null; }
}

async function saveToDoubtDiary(btnEl) {
    if (!currentUser) { showAuthModal(); return; }
    if (!lastExtractedQuestion) return;
    if (btnEl) { btnEl.innerText = 'Saving...'; btnEl.disabled = true; }
    try {
        await db.collection('ai_doubt_diary').add({
            userId: currentUser.uid,
            questionText: cleanAiResponseText(lastExtractedQuestion.extractedQuestion),
            subject: lastExtractedQuestion.subject || 'General',
            solution: {
                keyConcept: cleanAiResponseText(lastExtractedQuestion.solution?.keyConcept || ''),
                stepByStep: cleanAiResponseText(lastExtractedQuestion.solution?.stepByStep || ''),
                finalAnswer: cleanAiResponseText(lastExtractedQuestion.solution?.finalAnswer || '')
            },
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });
        if (btnEl) {
            btnEl.innerHTML = '✅ Saved to Diary';
            btnEl.style.background = 'rgba(16,185,129,0.2)';
            btnEl.style.color = '#34d399';
            btnEl.style.borderColor = 'rgba(16,185,129,0.45)';
        }
        showNotification('📔 Saved to your Doubt Diary!');
    } catch (e) {
        if (btnEl) { btnEl.innerText = '📔 Save to Doubt Diary'; btnEl.disabled = false; }
        showNotification('❌ Failed to save: ' + e.message);
    }
}

// ==========================================
// PHASE 6.1: 1-TAP "ASK AI WHY I GOT THIS WRONG" SURGICAL BRIDGE
// ==========================================
function _aiStripHtmlKeepMath(dirtyStr) {
    if (!dirtyStr) return '';
    return String(dirtyStr)
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
        .replace(/<td[^>]*>/gi, ' | ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;/gi, "'")
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .replace(/[ \t]{2,}/g, ' ')
        .trim();
}

window.askAiAboutQuestion = async function (qObj, userAnswerVal = null, opts = {}) {
    if (!qObj || typeof qObj !== 'object') return;
    const activeUser = (typeof auth !== 'undefined' && auth.currentUser) || currentUser || window.currentUser;
    if (!activeUser) {
        if (typeof showNotification === 'function') showNotification('🔒 Sign in with Google to ask the 24/7 AI Tutor.');
        if (typeof showAuthModal === 'function') showAuthModal();
        return;
    }

    const qText = _aiStripHtmlKeepMath(qObj.rawQuestionText || qObj.question || 'Untitled Question');
    const isNumerical = qObj.questionType === 'numerical';
    const hasUserAns = userAnswerVal !== undefined && userAnswerVal !== null && String(userAnswerVal).trim() !== '';
    const isCorrect = typeof window.evaluateMcqsQuestionAnswer === 'function'
        ? (hasUserAns && window.evaluateMcqsQuestionAnswer(qObj, userAnswerVal))
        : Boolean(opts.isCorrect);

    let optionsBlock = '';
    let correctDisplay = '';
    let userPickDisplay = hasUserAns ? String(userAnswerVal).trim() : 'Skipped (Not Attempted)';

    if (isNumerical) {
        const tol = Number(qObj.numericalTolerance) || 0;
        correctDisplay = String(qObj.numericalAnswer ?? '') + (tol > 0 ? ` (±${tol})` : '');
        optionsBlock = '(Numerical / Integer Type Question)';
    } else {
        const optLines = [];
        ['A', 'B', 'C', 'D'].forEach((letter) => {
            const rawOpt = qObj.options ? qObj.options[letter] : '';
            if (rawOpt) optLines.push(`${letter}) ${_aiStripHtmlKeepMath(rawOpt)}`);
        });
        optionsBlock = optLines.join('\n');

        const correctKeys = Array.isArray(qObj.correctAnswers) && qObj.correctAnswers.length ? qObj.correctAnswers : [qObj.correctAnswer || 'A'];
        correctDisplay = correctKeys.map((k) => {
            const txt = qObj.options && qObj.options[k] ? _aiStripHtmlKeepMath(qObj.options[k]) : '';
            return txt ? `${k}) ${txt}` : k;
        }).join(' / ');

        if (hasUserAns) {
            const pickedKey = String(userAnswerVal).trim().toUpperCase();
            const pickedTxt = qObj.options && qObj.options[pickedKey] ? _aiStripHtmlKeepMath(qObj.options[pickedKey]) : '';
            userPickDisplay = pickedTxt ? `${pickedKey}) ${pickedTxt}` : pickedKey;
        }
    }

    const officialExp = _aiStripHtmlKeepMath(qObj.explanation || '');
    const pathMeta = String(qObj.path || opts.quizPath || '').trim();
    const tagsLine = [qObj.pyqTag ? `PYQ: ${qObj.pyqTag}` : '', qObj.ncertRef ? `NCERT: ${qObj.ncertRef}` : ''].filter(Boolean).join(' | ');

    let instructionBlock = '';
    if (hasUserAns && !isCorrect) {
        instructionBlock = [
            'Please diagnose my mistake concisely and clearly for exam preparation:',
            '1. **Why My Choice Is Wrong:** Pinpoint the exact conceptual trap or calculation error in my chosen answer.',
            '2. **Correct Step-by-Step Solution:** Walk through the cleanest NCERT-aligned reasoning (use LaTeX math where needed).',
            '3. **1-Line Exam Shortcut / Memory Hook:** Give one crisp takeaway so I never fall for this trap again.'
        ].join('\n');
    } else if (!hasUserAns) {
        instructionBlock = [
            'I skipped this question during practice. Please teach me how to solve it fast in an exam:',
            '1. **Core Concept / Formula:** State the exact NCERT rule or formula needed.',
            '2. **Step-by-Step Solution:** Walk through the solution clearly (with LaTeX math if applicable).',
            '3. **Quick Elimination / Memory Tip:** One line to recognize and solve this type quickly next time.'
        ].join('\n');
    } else {
        instructionBlock = [
            'I answered this correctly, but want deeper conceptual mastery:',
            '1. **Key Concept Breakdown:** Briefly confirm why the correct option works and why the main distractor fails.',
            '2. **Exam Twist to Watch For:** Mention one common variation examiners ask on this exact topic.'
        ].join('\n');
    }

    const surgicalPrompt = [
        pathMeta ? `Topic: ${pathMeta}` : '',
        tagsLine ? `Reference: ${tagsLine}` : '',
        `Question:\n${qText}`,
        optionsBlock ? `Options:\n${optionsBlock}` : '',
        `My Answer: ${userPickDisplay}`,
        `Official Correct Answer: ${correctDisplay}`,
        officialExp ? `Official Solution Note: ${officialExp}` : '',
        '',
        instructionBlock
    ].filter(Boolean).join('\n\n');

    openAIModal();
    const idleView = document.getElementById('ai-idle-view');
    if (idleView) idleView.style.display = 'none';

    const subjectLabel = pathMeta ? pathMeta.split(' > ').map((s) => s.replace(/^\d+\.\s*/, '')).slice(0, 3).join(' › ') : 'Quiz Doubt';
    lastExtractedQuestion = { extractedQuestion: qText.slice(0, 260), subject: subjectLabel };

    const statusBadge = (hasUserAns && !isCorrect)
        ? `<span style="background:rgba(239,68,68,0.2); color:#fca5a5; border:1px solid rgba(239,68,68,0.45); padding:2px 8px; border-radius:999px; font-size:10.5px; font-weight:800;">❌ Wrong Pick — Diagnose Mistake</span>`
        : (!hasUserAns
            ? `<span style="background:rgba(253,184,19,0.2); color:#fde68a; border:1px solid rgba(253,184,19,0.45); padding:2px 8px; border-radius:999px; font-size:10.5px; font-weight:800;">⏭️ Skipped — Teach Solution</span>`
            : `<span style="background:rgba(16,185,129,0.2); color:#6ee7b7; border:1px solid rgba(16,185,129,0.45); padding:2px 8px; border-radius:999px; font-size:10.5px; font-weight:800;">✅ Deep Concept Check</span>`);

    const safeSnippet = window.escapeHtml ? window.escapeHtml(qText.slice(0, 175) + (qText.length > 175 ? '…' : '')) : qText.slice(0, 175);
    const safeUserPick = window.escapeHtml ? window.escapeHtml(userPickDisplay.slice(0, 90)) : userPickDisplay.slice(0, 90);
    const safeCorrect = window.escapeHtml ? window.escapeHtml(correctDisplay.slice(0, 90)) : correctDisplay.slice(0, 90);

    const compactCardHtml = `
        <div style="display:flex; flex-direction:column; gap:6px;">
            <div>${statusBadge}</div>
            <div style="font-weight:700; color:#fff; line-height:1.45;">${safeSnippet}</div>
            <div style="font-size:12px; color:#cbd5e1; border-top:1px solid rgba(255,255,255,0.12); padding-top:6px;">
                <div><b>Your Answer:</b> ${safeUserPick}</div>
                <div style="color:#6ee7b7; margin-top:2px;"><b>Correct:</b> ${safeCorrect}</div>
            </div>
        </div>`;

    appendChatBubble('user', compactCardHtml, qText);
    aiChatHistory = [{ role: 'user', text: surgicalPrompt }];

    await callAIWorker({ mode: 'chat', text: surgicalPrompt, conversationHistory: [] }, 3, qText.slice(0, 220), false);
};