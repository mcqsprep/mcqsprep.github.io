// ==========================================
// 4. MAIN VIEW RENDERER, SECONDARY SUBTOPIC SEARCH & UNLIMITED ICON ENGINE
// ==========================================

(function injectEmojiVisibilityAndSubSearchStyles() {
    if (window.__mcqsDesignSystem2Active || document.getElementById('mcqs-emoji-glow-style')) return;
    const st = document.createElement('style');
    st.id = 'mcqs-emoji-glow-style';
    st.textContent = `
        .logo-container, .cat-icon, .link-icon {
            filter: drop-shadow(0 0 6px rgba(255, 255, 255, 0.24));
        }
        .subtopic-search-container {
            position: relative;
            margin: 0 0 22px 0;
            max-width: 100%;
        }
        .subtopic-search-box {
            display: flex;
            align-items: center;
            background: var(--bg-inset);
            border: 1.5px solid var(--accent-border);
            border-radius: 14px;
            padding: 10px 16px;
            box-shadow: var(--shadow-card);
            transition: all 0.2s ease;
        }
        .subtopic-search-box:focus-within {
            border-color: var(--accent-primary);
            box-shadow: 0 0 0 3px var(--accent-soft);
        }
        .subtopic-search-icon {
            font-size: 18px;
            margin-right: 12px;
            color: var(--accent-primary);
            flex-shrink: 0;
        }
        .subtopic-search-input {
            width: 100%;
            background: transparent;
            border: none;
            color: var(--text-primary);
            font-size: 14.5px;
            font-weight: 500;
            outline: none;
            font-family: inherit;
        }
        .subtopic-search-input::placeholder {
            color: var(--text-secondary);
        }
        .subtopic-search-clear {
            background: var(--status-danger-bg);
            color: var(--status-danger);
            border: 1px solid var(--status-danger-border);
            border-radius: 50%;
            width: 26px;
            height: 26px;
            display: none;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            font-size: 12px;
            font-weight: bold;
            margin-left: 8px;
            flex-shrink: 0;
        }
        .subtopic-search-dropdown {
            display: none;
            position: absolute;
            top: calc(100% + 8px);
            left: 0;
            right: 0;
            background: var(--bg-card);
            border: 1px solid var(--accent-border);
            border-radius: 14px;
            max-height: 320px;
            overflow-y: auto;
            z-index: 950;
            box-shadow: var(--shadow-dropdown);
        }
        .subtopic-sug-item {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            padding: 12px 16px;
            border-bottom: 1px solid var(--border-subtle);
            cursor: pointer;
            transition: background 0.15s ease;
        }
        .subtopic-sug-item:last-child {
            border-bottom: none;
        }
        .subtopic-sug-item:hover {
            background: var(--accent-soft);
        }
    `;
    document.head.appendChild(st);
})();

// Global store for admin-configured secondary search bars
window.subtopicSearchConfig = window.subtopicSearchConfig || {
    enabledPaths: {},
    autoThreshold: 8 // Also shows automatically if a folder has 8+ items unless disabled
};

(async function initSubtopicSearchConfigCache() {
    try {
        const cached = localStorage.getItem('mcqs_subtopic_search_cfg_v1');
        if (cached) {
            window.subtopicSearchConfig = JSON.parse(cached);
        }
    } catch (e) {}
    setTimeout(async () => {
        try {
            if (typeof db !== 'undefined') {
                const doc = await db.collection("settings").doc("subtopic_search_config").get();
                if (doc.exists && doc.data()) {
                    window.subtopicSearchConfig = {
                        enabledPaths: doc.data().enabledPaths || {},
                        autoThreshold: doc.data().autoThreshold !== undefined ? Number(doc.data().autoThreshold) : 8
                    };
                    localStorage.setItem('mcqs_subtopic_search_cfg_v1', JSON.stringify(window.subtopicSearchConfig));
                    const isOnPath = window.McqsRouter ? window.McqsRouter.getRoute().type === 'path' : window.location.hash.startsWith('#/path/');
                    if (isOnPath && typeof _renderView === 'function') {
                        _renderView();
                    }
                }
            }
        } catch (e) {}
    }, 600);
})();

function forceStartQuiz() {
    document.body.classList.add('hide-ai-btn');
    document.body.classList.add('hide-bottom-bar');
    window.location.hash = '#/quiz';
    setTimeout(() => { if (typeof _initiateQuizEngine === 'function') _initiateQuizEngine(); }, 50);
}

function forceCwStep1(e) {
    if (e) e.stopPropagation();
    document.body.classList.add('hide-ai-btn');
    document.body.classList.add('hide-bottom-bar');
    window.location.hash = '#/custom-setup';
}

function makeTopicTheme(icon, hexColor) {
    let hex = (hexColor || "#fdb813").replace('#', '');
    let r = parseInt(hex.substring(0, 2), 16) || 253;
    let g = parseInt(hex.substring(2, 4), 16) || 184;
    let b = parseInt(hex.substring(4, 6), 16) || 19;
    return {
        i: icon || "📘",
        c: hexColor,
        bg: `rgba(${r}, ${g}, ${b}, 0.16)`,
        border: `rgba(${r}, ${g}, ${b}, 0.65)`,
        glow: `rgba(${r}, ${g}, ${b}, 0.28)`
    };
}

const TOPIC_COLOR_PALETTE = [
    "#f43f5e", "#38bdf8", "#10b981", "#a855f7",
    "#f97316", "#06b6d4", "#ec4899", "#eab308",
    "#6366f1", "#14b8a6", "#84cc16", "#ef4444",
    "#3b82f6", "#d946ef", "#f59e0b", "#2dd4bf",
    "#fb7185", "#0ea5e9", "#22c55e", "#c084fc",
    "#fb923c", "#34d399", "#f472b6", "#facc15"
];

// Master Universal Fallback Pool (120+ distinct educational & thematic emojis)
const FALLBACK_TOPIC_ICONS = [
    "📘", "🧬", "⚛️", "🧪", "🌿", "📐", "🧠", "⚡",
    "🔬", "📖", "🎯", "💡", "📗", "📙", "📕", "🔭",
    "📊", "🚀", "🌡️", "🧲", "🔋", "🌱", "🫀", "🪐",
    "🧮", "📝", "🏅", "🎓", "🧭", "⚙️", "💎", "🌊",
    "🏺", "⚔️", "📜", "🏰", "👑", "🛡️", "🗺️", "🏔️",
    "🌋", "🏝️", "🌾", "🌲", "⚖️", "🗳️", "🏦", "💰",
    "💹", "🪙", "💻", "🖥️", "🤖", "📡", "🛰️", "🔦",
    "🧬", "🦠", "🧫", "🦋", "🦁", "🐾", "🦌", "🐼",
    "🌸", "🌺", "🌻", "🍀", "🪴", "🍎", "🫁", "🦴",
    "👁️", "💉", "💊", "🏥", "🧪", "⚗️", "🔥", "🧊",
    "💧", "🫧", "⛏️", "🧱", "🧶", "⛽", "🍷", "🍋",
    "🥖", "📏", "📈", "📉", "🎲", "🧩", "🎭", "🎨",
    "🎬", "🎵", "🎻", "🏆", "🥇", "🎖️", "📰", "🌐",
    "🏛️", "🕌", "🕍", "⛩️", "🗽", "🗼", "🎡", "🎢"
];

// Expanded Subject-Aware Pools for Unlimited Subtopics
const UNLIMITED_SUBJECT_ICON_POOLS = {
    physics:   ["⚛️", "⚡", "🧲", "🔭", "🔋", "💡", "🌊", "📡", "🚀", "⚙️", "🌡️", "🔦", "🛰️", "🧭", "🔌", "🌀", "🌈", "☢️", "🏎️", "🏹", "🎡", "🪐", "⏱️", "🔊", "⚖️", "📏", "🧱", "💨", "☀️", "💻", "📶", "🔬"],
    chemistry: ["🧪", "⚗️", "🧫", "🔥", "💎", "🫧", "🌡️", "⚛️", "🧊", "💧", "🔬", "💊", "⚖️", "🔗", "💨", "🔋", "⛏️", "🪙", "🍷", "🍋", "🧶", "⛽", "🥖", "🗓️", "🔄", "🌱", "🕸️", "⌬", "🍶", "🧴", "🧯", "💠"],
    botany:    ["🌿", "🌱", "🍃", "🌻", "🌲", "🌾", "🍀", "🌺", "🌴", "🪴", "🍄", "🌳", "🌸", "☀️", "💧", "🍎", "🦠", "🔬", "🧬", "🚜", "🌵", "🌷", "🌼", "🍁", "🍂", "🎍", "🌰", "🍍", "🥭", "🍓"],
    zoology:   ["🧬", "🫀", "🧠", "🦴", "🩸", "🦠", "🔬", "🦋", "🐾", "👁️", "🫁", "🩺", "🦁", "🐸", "👶", "🏥", "🛡️", "🦕", "🦌", "🐼", "🦅", "🦉", "🐝", "🐞", "🐢", "🐍", "🐬", "🐋", "🦈", "🐅", "🐘", "🦘"],
    math:      ["📐", "📏", "📊", "📈", "🧮", "♾️", "🔺", "💠", "📉", "🔢", "🎯", "🧩", "🔗", "🔀", "⭕", "🧊", "↗️", "⛰️", "🎛️", "🎲", "➕", "➖", "✖️", "➗", "🟰", "💯", "🔶", "🔷", "🔘", "🔳"],
    history:   ["🏺", "⚔️", "📜", "🏰", "👑", "🗿", "🕰️", "🛡️", "🎖️", "🏹", "🪙", "🏛️", "🗽", "🕌", "🕍", "⛩️", "🗡️", "⚱️", "🧭", "🚩", "📯", "🛞", "🪔", "🪪"],
    geography: ["🌍", "🗺️", "🏔️", "🌋", "🌊", "🧭", "🌦️", "🪐", "🏝️", "🌾", "🌲", "🌏", "🌎", "⛰️", "🏕️", "🏜️", "🏞️", "🌅", "🌄", "🌠", "🌪️", "🌈", "☀️", "🌙", "🪨", "🪵"],
    polity:    ["⚖️", "🏛️", "📜", "🗳️", "🇮🇳", "🔨", "🤝", "🛡️", "🌐", "📋", "👑", "🎖️", "🏢", "📢", "🔔", "🪪", "📑", "🖋️", "🕊️", "🗽"],
    economics: ["📈", "💰", "🏦", "📊", "💹", "🪙", "💳", "🌐", "🏭", "🧮", "💵", "💎", "⚖️", "🛒", "📦", "🚜", "🏗️", "🚢", "✈️", "⛽"],
    english:   ["📖", "✍️", "🔤", "🗣️", "📚", "📝", "💬", "🎭", "🖋️", "📓", "📕", "📗", "📘", "📙", "📜", "🎙️", "📰", "💌", "🏷️", "🔖"],
    computer:  ["💻", "🖥️", "🤖", "🌐", "🔐", "📡", "💾", "⚙️", "📱", "📶", "⌨️", "🖱️", "🖨️", "🕹️", "💿", "🔋", "🔌", "🛰️", "🧮", "📊"],
    boards:    ["🎓", "🏛️", "📘", "📗", "📙", "📕", "📚", "🏅", "🎖️", "🏫", "✍️", "📝", "🌟", "🧭", "🏆", "📖", "🔖", "📋", "🇮🇳", "🌐", "🏔️", "🌿", "🦏", "🐅", "🦚", "🪷", "🕌", "🕍", "🏰", "🌊", "🌴", "🌾", "🎭", "💎", "☀️", "🦁"],
    pdf:       ["📘", "📗", "📙", "📕", "📚", "📖", "📑", "📄", "📓", "🗂️", "📒", "📋", "📜", "🗞️", "🔖"],
    mcq:       ["📝", "🎯", "📋", "⚡", "🏆", "✍️", "🧠", "🏅", "✅", "🔥", "⏱️", "💡", "🚀", "🌟", "🥇"]
};

function getPaletteColorForText(text, offset = 0) {
    let str = String(text || "topic");
    let hash = 0;
    for (let idx = 0; idx < str.length; idx++) {
        hash = str.charCodeAt(idx) + ((hash << 5) - hash);
    }
    let index = (Math.abs(hash) + offset) % TOPIC_COLOR_PALETTE.length;
    return TOPIC_COLOR_PALETTE[index];
}

function isValidCustomEmojiIcon(customIcon, displayKey = "") {
    if (!customIcon || typeof customIcon !== "string") return false;
    let trimmed = customIcon.trim();
    if (!trimmed) return false;
    if (trimmed.toUpperCase() === "NONE") return true; // Explicit "No Icon" marker
    // Reject only legacy single-letter/number auto-initials like "B", "9", "10", "11", "12"
    if (/^[a-zA-Z0-9]{1,3}$/.test(trimmed)) return false;
    return true;
}

function cleanRawTopicLabel(rawText) {
    let str = String(rawText || "").replace(/^\d+\.\s*/, '').trim();
    return str.replace(/\bCLass\b/g, "Class").replace(/\bcLass\b/g, "Class");
}

function getTopicDisplayName(fullPathOrArray, fallbackRawKey = "") {
    const pathStr = Array.isArray(fullPathOrArray)
        ? fullPathOrArray.filter(Boolean).join(" > ")
        : String(fullPathOrArray || "").trim();
    const rawLeaf = fallbackRawKey
        || (Array.isArray(fullPathOrArray) ? fullPathOrArray[fullPathOrArray.length - 1] : pathStr.split(" > ").pop())
        || "";
    const editedMeta = (typeof topicOverrides !== 'undefined' && topicOverrides && topicOverrides.editedPaths && topicOverrides.editedPaths[pathStr]) || null;
    const customMeta = (typeof customTopicTypes !== 'undefined' && customTopicTypes && customTopicTypes[pathStr]) || null;
    const overridden = (editedMeta && (editedMeta.displayName || editedMeta.name))
        || (customMeta && (customMeta.displayName || customMeta.name))
        || "";
    return cleanRawTopicLabel(overridden || rawLeaf);
}

function getTopicDisplayTrail(pathArray, sep = " / ") {
    if (!Array.isArray(pathArray) || pathArray.length === 0) return "";
    return pathArray.map((seg, idx) => getTopicDisplayName(pathArray.slice(0, idx + 1), seg)).join(sep);
}

function getTopicDisplayIcon(fullPathOrArray) {
    const pathStr = Array.isArray(fullPathOrArray)
        ? fullPathOrArray.filter(Boolean).join(" > ")
        : String(fullPathOrArray || "").trim();
    const editedMeta = (typeof topicOverrides !== 'undefined' && topicOverrides && topicOverrides.editedPaths && topicOverrides.editedPaths[pathStr]) || null;
    const customMeta = (typeof customTopicTypes !== 'undefined' && customTopicTypes && customTopicTypes[pathStr]) || null;
    if (editedMeta && editedMeta.icon) return editedMeta.icon;
    if (customMeta && customMeta.icon) return customMeta.icon;
    return null;
}

function resolveAdminLinkTitle(item) {
    const rawPath = item && item.path ? String(item.path) : "";
    const parts = rawPath.split(" > ").filter(Boolean);
    let baseTitle = (item && item.title) ? String(item.title).trim() : "";
    if (!baseTitle && parts.length > 0) {
        baseTitle = getTopicDisplayName(parts, parts[parts.length - 1]);
    }
    if (parts.length > 0) {
        const rootRaw = parts[0];
        const rootDisp = getTopicDisplayName([rootRaw], rootRaw);
        if (rootDisp && rootDisp !== rootRaw) {
            const esc = rootRaw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            baseTitle = baseTitle.replace(new RegExp(`\\(${esc}\\)`, 'g'), `(${rootDisp})`);
            if (baseTitle === rootRaw) baseTitle = rootDisp;
        }
    }
    return cleanRawTopicLabel(baseTitle);
}

function formatCleanTopicTitle(rawText) {
    const raw = String(rawText || "").trim();
    if (!raw) return "";
    const editedMeta = (typeof topicOverrides !== 'undefined' && topicOverrides && topicOverrides.editedPaths && topicOverrides.editedPaths[raw]) || null;
    const customMeta = (typeof customTopicTypes !== 'undefined' && customTopicTypes && customTopicTypes[raw]) || null;
    const overridden = (editedMeta && (editedMeta.displayName || editedMeta.name))
        || (customMeta && (customMeta.displayName || customMeta.name))
        || "";
    return cleanRawTopicLabel(overridden || raw);
}

// Complete Granular Icon Dictionary (Every subtopic, state, board & chapter has its own distinct icon)
const STUDY_ICON_RULES = [
    // 1. Difficulty Levels
    { keys: ["easy"], i: "🟢", c: "#10b981" },
    { keys: ["medium"], i: "🟡", c: "#eab308" },
    { keys: ["hard", "tough", "advanced level"], i: "🔴", c: "#f43f5e" },
    { keys: ["mixed", "all levels"], i: "⚡", c: "#a855f7" },

    // 2. Classes / Standards / Grades (Class 6 to Class 12)
    { keys: ["class 12", "12th class", "class xii", "grade 12", "hs 2nd year"], i: "📕", c: "#f43f5e" },
    { keys: ["class 11", "11th class", "class xi", "grade 11", "hs 1st year"], i: "📙", c: "#f97316" },
    { keys: ["class 10", "10th class", "class x", "grade 10", "hslc", "matric", "secondary"], i: "📘", c: "#38bdf8" },
    { keys: ["class 9", "9th class", "class ix", "grade 9"], i: "📗", c: "#10b981" },
    { keys: ["class 8", "8th class", "class viii", "grade 8"], i: "📓", c: "#a855f7" },
    { keys: ["class 7", "7th class", "class vii", "grade 7"], i: "📔", c: "#eab308" },
    { keys: ["class 6", "6th class", "class vi", "grade 6"], i: "🎒", c: "#06b6d4" },

    // 3. National & State Boards + All 28 Indian States & 8 UTs (Distinct icons for Board > Class -> State/Board)
    { keys: ["cbse", "central board"], i: "🏛️", c: "#38bdf8" },
    { keys: ["icse", "isc", "cisce"], i: "🎓", c: "#a855f7" },
    { keys: ["nios", "open school"], i: "🌐", c: "#06b6d4" },
    { keys: ["assam", "ahsec", "seba", "assam board", "assam gk", "assam history", "assam geography", "ahom", "brahmaputra", "kaziranga"], i: "🦏", c: "#10b981" },
    { keys: ["bihar", "bseb", "bihar board"], i: "🏺", c: "#f97316" },
    { keys: ["uttar pradesh", "up board", "upmsp"], i: "🕌", c: "#eab308" },
    { keys: ["maharashtra", "msbshse", "maharashtra board", "ssc board", "hsc board"], i: "🏰", c: "#f43f5e" },
    { keys: ["west bengal", "wbbse", "wbchse", "bengal board"], i: "🐅", c: "#38bdf8" },
    { keys: ["rajasthan", "rbse", "bser", "rajasthan board"], i: "🐪", c: "#f59e0b" },
    { keys: ["madhya pradesh", "mpbse", "mp board"], i: "🦌", c: "#22c55e" },
    { keys: ["tamil nadu", "tn board", "dge tn", "samacheer"], i: "🛕", c: "#ec4899" },
    { keys: ["kerala", "kerala board", "dhse", "kbpe"], i: "🌴", c: "#10b981" },
    { keys: ["karnataka", "kseab", "kseeb", "puc", "karnataka board"], i: "🐘", c: "#a855f7" },
    { keys: ["andhra pradesh", "ap board", "bseap", "bieap"], i: "💎", c: "#06b6d4" },
    { keys: ["telangana", "tsbie", "bset", "telangana board"], i: "🏛️", c: "#f97316" },
    { keys: ["gujarat", "gseb", "gshseb", "gujarat board"], i: "🦁", c: "#eab308" },
    { keys: ["punjab", "pseb", "punjab board"], i: "🌾", c: "#84cc16" },
    { keys: ["haryana", "hbse", "bseh", "haryana board"], i: "🏅", c: "#3b82f6" },
    { keys: ["odisha", "bse odisha", "chse odisha", "odisha board"], i: "🛞", c: "#f43f5e" },
    { keys: ["jharkhand", "jac", "jharkhand board"], i: "🌲", c: "#14b8a6" },
    { keys: ["chhattisgarh", "cgbse", "chhattisgarh board"], i: "🌿", c: "#22c55e" },
    { keys: ["himachal pradesh", "hpbose", "hp board"], i: "🏔️", c: "#38bdf8" },
    { keys: ["uttarakhand", "ubse", "uk board"], i: "⛰️", c: "#06b6d4" },
    { keys: ["jammu and kashmir", "jkbose", "jk board", "kashmir", "ladakh"], i: "❄️", c: "#6366f1" },
    { keys: ["goa", "gbshse", "goa board"], i: "🏖️", c: "#ec4899" },
    { keys: ["meghalaya", "mbose", "meghalaya board"], i: "🌧️", c: "#38bdf8" },
    { keys: ["manipur", "bsem", "cohsem", "manipur board"], i: "🪷", c: "#f43f5e" },
    { keys: ["tripura", "tbse", "tripura board"], i: "🎋", c: "#10b981" },
    { keys: ["nagaland", "nbse", "nagaland board"], i: "🦅", c: "#f97316" },
    { keys: ["mizoram", "mbse", "mizoram board"], i: "🏞️", c: "#14b8a6" },
    { keys: ["arunachal pradesh", "arunachal"], i: "🌅", c: "#eab308" },
    { keys: ["sikkim", "sikkim board"], i: "🌺", c: "#ec4899" },
    { keys: ["delhi", "dbse", "nct delhi"], i: "🇮🇳", c: "#f43f5e" },

    // 4. Study Materials, Books, Papers & Tests
    { keys: ["ncert book", "ncert", "textbook", "reference book", "ebook", "book"], i: "📚", c: "#a855f7" },
    { keys: ["pyqs", "pyq", "previous year", "past paper", "solved paper", "archive", "exam wise pyqs"], i: "📜", c: "#ec4899" },
    { keys: ["practice paper", "sample paper", "model paper", "question paper", "guess paper", "test paper"], i: "📋", c: "#38bdf8" },
    { keys: ["mock test", "mock", "grand test", "full test", "test series", "speed test", "part test"], i: "⏱️", c: "#f97316" },
    { keys: ["daily quiz challenge", "daily quiz", "daily challenge", "challenge"], i: "📅", c: "#fdb813" },
    { keys: ["formula sheet", "formulae", "formula", "cheat sheet", "handbook", "short trick"], i: "🧮", c: "#14b8a6" },
    { keys: ["mind map", "flowchart", "diagram", "infographic"], i: "🗺️", c: "#ec4899" },
    { keys: ["short notes", "revision notes", "handwritten notes", "lecture notes", "notes", "summary", "flashcard"], i: "📒", c: "#eab308" },
    { keys: ["syllabus", "blueprint", "curriculum", "weightage"], i: "📌", c: "#38bdf8" },
    { keys: ["mcqs practice", "mcq practice", "mcqs", "mcq", "practice", "quiz", "objective", "question bank", "dpp", "worksheet", "assignment"], i: "📝", c: "#06b6d4" },
    { keys: ["assertion", "reason", "statement based", "case study", "match the column"], i: "🔍", c: "#8b5cf6" },

    // 5. Root Exam Categories
    { keys: ["board", "boards", "board exam", "state board", "higher secondary"], i: "🎓", c: "#a855f7" },
    { keys: ["general knowledge", "general awareness", "general studies", "gk"], i: "🌍", c: "#10b981" },
    { keys: ["static gk", "evergreen facts", "superlatives", "first in india", "first in world", "important days"], i: "🌟", c: "#eab308" },
    { keys: ["regional gk", "state gk", "north east gk"], i: "🗺️", c: "#14b8a6" },
    { keys: ["neet ug", "neet pg", "neet", "aiims", "jipmer", "ssuhs", "paramedical", "medical entrance", "medical"], i: "🩺", c: "#f43f5e" },
    { keys: ["jee main", "jee advanced", "iit jee", "jee", "bitsat", "wbjee", "mht cet", "kcet", "cee", "vit", "engineering"], i: "🚀", c: "#38bdf8" },
    { keys: ["upsc", "civil services", "ias", "ips", "apsc", "state pcs", "psc", "adre"], i: "🏛️", c: "#eab308" },
    { keys: ["ssc cgl", "ssc chsl", "ssc mts", "ssc gd", "ssc", "staff selection"], i: "📋", c: "#06b6d4" },
    { keys: ["banking", "ibps", "sbi po", "sbi clerk", "rbi", "nabard"], i: "🏦", c: "#22c55e" },
    { keys: ["railway", "rrb ntpc", "rrb group d", "rrb"], i: "🚂", c: "#f59e0b" },
    { keys: ["defense", "defence", "nda", "cds", "afcat", "agniveer", "army", "navy", "air force"], i: "🛡️", c: "#f97316" },
    { keys: ["clat", "ailet", "judiciary", "llb", "legal studies"], i: "⚖️", c: "#a855f7" },
    { keys: ["gate", "csir net", "ugc net", "iit jam", "cuet", "cat", "mba", "ctet", "tet", "olympiad", "ntse", "kvpy", "bsc", "msc"], i: "🎖️", c: "#6366f1" },

    // 6. GRANULAR HISTORY SUBTOPICS (Fixes Ancient, Medieval, Modern India having the same icon!)
    { keys: ["ancient india", "ancient history", "indus valley", "harappa", "mohenjo daro", "vedic age", "rigveda", "mahajanapadas", "magadha", "maurya", "ashoka", "chandragupta", "gupta", "sangam age", "harshavardhana", "paleolithic", "neolithic", "chalcolithic", "stone age", "chola", "pallava", "chalukya", "rashtrakuta", "buddhism", "jainism"], i: "🏺", c: "#f59e0b" },
    { keys: ["medieval india", "medieval history", "delhi sultanate", "slave dynasty", "khilji", "tughlaq", "sayyid", "lodi", "mughal", "babur", "humayun", "akbar", "jahangir", "shah jahan", "aurangzeb", "vijayanagara", "bahmani", "maratha", "shivaji", "bhakti movement", "sufi", "rajput", "chauhans"], i: "⚔️", c: "#38bdf8" },
    { keys: ["modern india", "modern history", "freedom struggle", "indian national movement", "revolt of 1857", "1857", "gandhian era", "mahatma gandhi", "indian national congress", "british rule", "east india company", "governor general", "viceroy", "swadeshi", "non cooperation", "civil disobedience", "quit india", "subhas chandra bose", "ina", "bhagat singh", "revolutionary", "social reforms", "brahmo samaj", "arya samaj", "partition of india"], i: "📜", c: "#10b981" },
    { keys: ["world history", "french revolution", "russian revolution", "industrial revolution", "world war", "renaissance", "cold war", "american revolution", "unification"], i: "🌐", c: "#a855f7" },
    { keys: ["art", "culture", "heritage", "art and culture", "art culture", "classical dance", "folk dance", "music", "festivals", "temples", "unesco", "paintings", "architecture", "theatre", "martial arts", "handicrafts"], i: "🎭", c: "#ec4899" },
    { keys: ["books and authors", "autobiographies", "biographies", "famous books", "literature"], i: "📖", c: "#38bdf8" },
    { keys: ["history"], i: "🏛️", c: "#f97316" },

    // 7. GRANULAR GEOGRAPHY, POLITY, ECONOMY & GK SUBTOPICS
    { keys: ["physical geography", "geomorphology", "lithosphere", "landforms", "volcano", "earthquake", "rocks", "continents", "plate tectonics"], i: "🏔️", c: "#f97316" },
    { keys: ["climatology", "atmosphere", "climate", "monsoon", "winds", "cyclone", "humidity", "precipitation", "weather"], i: "🌦️", c: "#38bdf8" },
    { keys: ["oceanography", "oceans", "ocean currents", "tides", "coral reefs", "salinity", "hydrosphere", "straits"], i: "🌊", c: "#06b6d4" },
    { keys: ["rivers", "drainage system", "lakes", "waterfalls", "dams", "multipurpose projects"], i: "💧", c: "#3b82f6" },
    { keys: ["indian geography", "physiography of india", "himalayas", "northern plains", "peninsular plateau", "coastal plains", "islands", "passes"], i: "🗺️", c: "#10b981" },
    { keys: ["world geography", "solar system", "universe", "astronomy", "planets", "earth", "latitudes", "longitudes", "time zones", "eclipse"], i: "🪐", c: "#a855f7" },
    { keys: ["soils", "agriculture", "crops", "minerals", "industries", "transport", "census", "demographics", "tribes", "human geography"], i: "🌾", c: "#eab308" },
    { keys: ["geography", "environment", "atlas"], i: "🌍", c: "#10b981" },

    { keys: ["constitutional framework", "making of constitution", "constituent assembly", "preamble", "salient features", "schedules", "parts of constitution", "sources of constitution"], i: "📜", c: "#eab308" },
    { keys: ["fundamental rights", "directive principles", "dpsp", "fundamental duties", "citizenship", "writs", "amendments", "basic structure"], i: "🛡️", c: "#f43f5e" },
    { keys: ["parliament", "lok sabha", "rajya sabha", "president", "vice president", "prime minister", "council of ministers", "cabinet", "union executive", "legislature"], i: "🏛️", c: "#38bdf8" },
    { keys: ["supreme court", "high court", "judiciary", "judicial review", "pil", "tribunals", "attorney general", "advocate general"], i: "⚖️", c: "#a855f7" },
    { keys: ["state government", "governor", "chief minister", "state legislature", "vidhan sabha", "vidhan parishad", "centre state relations", "federalism", "emergency provisions"], i: "🏢", c: "#f97316" },
    { keys: ["panchayati raj", "municipalities", "local government", "73rd amendment", "74th amendment", "gram sabha"], i: "🤝", c: "#10b981" },
    { keys: ["constitutional bodies", "non constitutional bodies", "election commission", "upsc", "cag", "finance commission", "niti aayog", "nhrc", "cvc", "lokpal", "rti"], i: "🗳️", c: "#06b6d4" },
    { keys: ["polity", "indian polity", "constitution", "governance", "civics"], i: "⚖️", c: "#a855f7" },

    { keys: ["national income", "gdp", "gnp", "nnp", "economic growth", "economic development", "sectors of economy"], i: "📈", c: "#10b981" },
    { keys: ["money and banking", "rbi", "monetary policy", "repo rate", "commercial banks", "npas", "financial market", "stock market", "sebi", "inflation"], i: "🏦", c: "#38bdf8" },
    { keys: ["budget", "fiscal policy", "taxation", "gst", "direct tax", "indirect tax", "finance", "deficit", "public debt"], i: "💰", c: "#eab308" },
    { keys: ["economic planning", "five year plans", "poverty", "unemployment", "inclusive growth", "government schemes", "welfare schemes"], i: "📊", c: "#a855f7" },
    { keys: ["balance of payments", "foreign trade", "fdi", "exchange rate", "wto", "imf", "world bank", "international organizations"], i: "💹", c: "#06b6d4" },
    { keys: ["economics", "indian economy", "economy", "macroeconomics", "microeconomics", "commerce", "accountancy"], i: "🪙", c: "#22c55e" },

    { keys: ["current affairs", "daily news", "national affairs", "international affairs", "summits", "appointments", "obituaries"], i: "📰", c: "#38bdf8" },
    { keys: ["awards and honours", "awards", "nobel prize", "bharat ratna", "padma awards", "gallantry", "oscar", "grammy", "dadasaheb"], i: "🏆", c: "#fdb813" },
    { keys: ["sports", "cricket", "olympics", "commonwealth", "asian games", "football", "tennis", "trophies", "cups", "stadiums"], i: "🏅", c: "#10b981" },
    { keys: ["defence", "military exercises", "missiles", "drdo", "isro", "space technology", "satellites", "nuclear programme"], i: "🛰️", c: "#f43f5e" },
    { keys: ["general science", "everyday science", "inventions", "discoveries", "scientific instruments"], i: "🔬", c: "#84cc16" },

    // 8. NEET & NCERT Biology Chapters (Botany & Zoology - Class 11 & 12)
    { keys: ["the living world", "living world", "taxonomy", "systematics", "binomial nomenclature", "taxonomic", "herbarium"], i: "🌿", c: "#10b981" },
    { keys: ["biological classification", "monera", "protista", "fungi", "virus", "viroids", "prions", "lichens", "five kingdom", "archaebacteria", "eubacteria", "cyanobacteria", "mycoplasma", "protozoans"], i: "🦠", c: "#84cc16" },
    { keys: ["plant kingdom", "algae", "bryophytes", "bryophyta", "pteridophytes", "pteridophyta", "gymnosperms", "angiosperms", "chlorophyceae", "phaeophyceae", "rhodophyceae", "liverworts", "mosses"], i: "🌱", c: "#22c55e" },
    { keys: ["animal kingdom", "basis of classification", "porifera", "coelenterata", "cnidaria", "ctenophora", "platyhelminthes", "aschelminthes", "annelida", "arthropoda", "mollusca", "echinodermata", "hemichordata", "chordata", "vertebrata", "non chordates", "chordates", "amphibia", "reptilia", "aves", "mammalia"], i: "🦁", c: "#f59e0b" },
    { keys: ["morphology of flowering plants", "morphology", "inflorescence", "placentation", "aestivation", "fabaceae", "solanaceae", "liliaceae", "brassicaceae", "root system", "shoot system", "venation", "phyllotaxy", "floral formula"], i: "🌸", c: "#ec4899" },
    { keys: ["anatomy of flowering plants", "meristematic", "permanent tissue", "vascular bundle", "dicot", "monocot", "secondary growth", "plant anatomy", "parenchyma", "collenchyma", "sclerenchyma", "xylem", "phloem", "stomata", "cambium"], i: "🍃", c: "#10b981" },
    { keys: ["structural organisation in animals", "animal tissues", "epithelial", "connective tissue", "muscular tissue", "cockroach", "periplaneta", "frog", "rana tigrina", "earthworm", "pheretima", "adipose", "tendon", "ligament", "cartilage"], i: "🐸", c: "#84cc16" },
    { keys: ["cell the unit of life", "cell structure", "prokaryotic cell", "eukaryotic cell", "endomembrane", "mitochondria", "plastids", "ribosomes", "cytoskeleton", "cilia", "flagella", "centrosome", "vacuole", "cell organelle", "cell biology", "cytology", "plasma membrane", "cell wall", "golgi", "lysosomes", "nucleus"], i: "🔬", c: "#06b6d4" },
    { keys: ["cell cycle and cell division", "cell cycle", "cell division", "mitosis", "meiosis", "interphase", "cytokinesis", "karyokinesis", "prophase", "metaphase", "anaphase", "telophase", "crossing over", "chiasmata"], i: "🔄", c: "#ec4899" },
    { keys: ["transport in plants", "water potential", "osmosis", "plasmolysis", "imbibition", "transpiration", "guttation", "phloem transport", "mass flow", "apoplast", "symplast", "root pressure"], i: "💧", c: "#38bdf8" },
    { keys: ["mineral nutrition", "macronutrients", "micronutrients", "nitrogen cycle", "nitrogen fixation", "nodule", "hydroponics", "chlorosis", "necrosis", "nitrification", "denitrification"], i: "🌾", c: "#eab308" },
    { keys: ["photosynthesis in higher plants", "photosynthesis", "chloroplast", "light reaction", "photophosphorylation", "calvin cycle", "c3 pathway", "c4 pathway", "hatch and slack", "photorespiration", "cam plants", "chlorophyll", "photosystem", "rubisco", "kranz anatomy"], i: "☀️", c: "#22c55e" },
    { keys: ["respiration in plants", "cellular respiration", "glycolysis", "emp pathway", "fermentation", "krebs cycle", "tca cycle", "electron transport system", "oxidative phosphorylation", "amphibolic", "respiratory quotient"], i: "🍃", c: "#14b8a6" },
    { keys: ["plant growth and development", "plant growth", "phytohormones", "plant hormones", "auxin", "gibberellin", "cytokinin", "ethylene", "abscisic acid", "photoperiodism", "vernalisation", "seed dormancy", "apical dominance"], i: "🌻", c: "#f59e0b" },
    { keys: ["digestion and absorption", "digestive system", "alimentary canal", "digestive glands", "peristalsis", "malnutrition", "vitamins", "dentition", "gastric", "bile", "villi"], i: "🍎", c: "#f97316" },
    { keys: ["breathing and exchange of gases", "respiratory system", "human respiration", "lungs", "alveoli", "spirometry", "lung volumes", "oxygen dissociation", "bohr effect", "haldane effect", "tidal volume", "vital capacity", "trachea", "diaphragm", "asthma"], i: "🫁", c: "#38bdf8" },
    { keys: ["body fluids and circulation", "blood groups", "rh factor", "coagulation", "lymph", "circulatory pathways", "human heart", "cardiac cycle", "cardiac output", "electrocardiograph", "ecg", "double circulation", "erythrocytes", "leucocytes", "platelets", "pacemaker"], i: "🫀", c: "#ef4444" },
    { keys: ["excretory products and their elimination", "excretory system", "ammonotelism", "ureotelism", "uricotelism", "human kidney", "nephron", "urine formation", "counter current", "raas", "hemodialysis", "micturition", "glomerular", "gfr", "bowman", "henle"], i: "🫘", c: "#f43f5e" },
    { keys: ["locomotion and movement", "types of movement", "skeletal muscle", "contractile proteins", "actin", "myosin", "sliding filament", "skeletal system", "axial skeleton", "appendicular skeleton", "joints", "muscular disorders", "sarcomere", "cranium", "vertebrae", "ribs", "synovial"], i: "🦴", c: "#eab308" },
    { keys: ["neural control and coordination", "nervous system", "neuron", "nerve impulse", "synapse", "central nervous system", "human brain", "forebrain", "midbrain", "hindbrain", "spinal cord", "reflex action", "human eye", "human ear", "cerebrum", "thalamus", "cerebellum", "medulla", "retina", "cochlea"], i: "🧠", c: "#a855f7" },
    { keys: ["chemical coordination and integration", "endocrine system", "endocrine glands", "pituitary", "pineal", "thyroid", "parathyroid", "thymus", "adrenal", "pancreas", "insulin", "glucagon", "testis", "ovary", "hormone action", "oxytocin", "vasopressin", "melatonin", "thyroxine", "adrenaline", "cortisol"], i: "💉", c: "#d946ef" },
    { keys: ["reproduction in organisms", "asexual reproduction", "vegetative propagation", "sexual reproduction", "life span", "binary fission", "budding"], i: "🌱", c: "#10b981" },
    { keys: ["sexual reproduction in flowering plants", "microsporogenesis", "pollen grain", "megasporogenesis", "embryo sac", "pollination", "outbreeding", "pollen pistil", "double fertilisation", "endosperm", "embryogeny", "apomixis", "polyembryony", "tapetum", "sporopollenin"], i: "🌺", c: "#ec4899" },
    { keys: ["human reproduction", "male reproductive", "female reproductive", "gametogenesis", "spermatogenesis", "oogenesis", "menstrual cycle", "fertilisation", "implantation", "placenta", "pregnancy", "embryonic development", "parturition", "lactation", "sertoli", "leydig", "acrosome", "graafian", "corpus luteum", "blastocyst"], i: "👶", c: "#f43f5e" },
    { keys: ["reproductive health", "birth control", "contraception", "iud", "medical termination", "mtp", "sexually transmitted", "std", "infertility", "assisted reproductive technology", "ivf", "zift", "gift", "amniocentesis", "vasectomy", "tubectomy"], i: "🏥", c: "#06b6d4" },
    { keys: ["principles of inheritance and variation", "mendel", "monohybrid", "dihybrid", "incomplete dominance", "codominance", "multiple alleles", "pleiotropy", "polygenic", "chromosomal theory", "linkage", "recombination", "sex determination", "mutation", "pedigree", "mendelian disorders", "hemophilia", "sickle cell", "thalassemia", "down syndrome", "klinefelter", "turner syndrome", "genetics", "inheritance", "genes", "gene"], i: "🧬", c: "#f43f5e" },
    { keys: ["molecular basis of inheritance", "dna structure", "polynucleotide", "packaging of dna", "nucleosome", "transforming principle", "hershey and chase", "rna world", "dna replication", "meselson and stahl", "transcription", "genetic code", "trna", "translation", "gene expression", "lac operon", "human genome project", "dna fingerprinting", "dna", "rna", "codon", "operon"], i: "🧬", c: "#a855f7" },
    { keys: ["evolution", "origin of life", "miller experiment", "darwin", "natural selection", "homologous", "analogous", "adaptive radiation", "hardy weinberg", "genetic drift", "founder effect", "human evolution"], i: "🦕", c: "#f59e0b" },
    { keys: ["human health and disease", "common diseases", "typhoid", "pneumonia", "common cold", "malaria", "plasmodium", "amoebiasis", "ascariasis", "filariasis", "ringworm", "immunity", "innate immunity", "acquired immunity", "antibodies", "vaccination", "allergies", "auto immunity", "lymphoid organs", "aids", "hiv", "cancer", "oncogenes", "drug abuse", "adolescence"], i: "🛡️", c: "#ef4444" },
    { keys: ["strategies for enhancement in food production", "animal husbandry", "dairy", "poultry", "inbreeding", "outbreeding", "moet", "apiculture", "fisheries", "plant breeding", "green revolution", "biofortification", "single cell protein", "tissue culture", "somatic hybridisation"], i: "🚜", c: "#84cc16" },
    { keys: ["microbes in human welfare", "microbes in household", "lactic acid", "fermented", "antibiotics", "penicillin", "organic acids", "cyclosporin", "statins", "sewage treatment", "bod", "biogas", "methanogens", "biocontrol", "biofertilisers", "mycorrhiza"], i: "🧫", c: "#14b8a6" },
    { keys: ["biotechnology principles and processes", "genetic engineering", "restriction enzymes", "endonuclease", "gel electrophoresis", "cloning vectors", "plasmid", "pbr322", "competent host", "pcr", "polymerase chain reaction", "bioreactor", "downstream processing", "recombinant dna"], i: "🧪", c: "#06b6d4" },
    { keys: ["biotechnology and its applications", "bt cotton", "cry genes", "pest resistant", "rna interference", "genetically engineered insulin", "humulin", "gene therapy", "ada deficiency", "molecular diagnosis", "elisa", "transgenic animals", "ethical issues", "geac", "biopiracy", "biotechnology"], i: "🔬", c: "#38bdf8" },
    { keys: ["organisms and populations", "abiotic factors", "homeostasis", "conformers", "regulators", "migration", "hibernation", "adaptations", "population attributes", "age pyramid", "exponential growth", "logistic growth", "population interactions", "predation", "competition", "parasitism", "commensalism", "mutualism", "amensalism"], i: "🦌", c: "#f97316" },
    { keys: ["ecosystem", "stratification", "productivity", "gpp", "npp", "decomposition", "detritus", "energy flow", "food chain", "food web", "trophic level", "ecological pyramids", "ecological succession", "hydrarch", "xerarch", "nutrient cycling", "carbon cycle", "phosphorus cycle", "ecosystem services"], i: "🌲", c: "#10b981" },
    { keys: ["biodiversity and conservation", "genetic diversity", "species diversity", "ecological diversity", "latitudinal gradients", "species area relationship", "rivet popper", "loss of biodiversity", "evil quartet", "in situ conservation", "biosphere reserve", "national park", "sacred groves", "hotspots", "ex situ conservation", "cryopreservation", "red data book"], i: "🐼", c: "#22c55e" },
    { keys: ["environmental issues", "air pollution", "electrostatic precipitator", "scrubber", "catalytic converter", "cng", "water pollution", "algal bloom", "eutrophication", "biomagnification", "solid wastes", "radioactive waste", "greenhouse effect", "global warming", "ozone depletion", "deforestation", "chipko", "jfm"], i: "🌏", c: "#0ea5e9" },
    { keys: ["botany", "plant physiology", "plant science"], i: "🌿", c: "#22c55e" },
    { keys: ["zoology", "human physiology", "animal science"], i: "🦁", c: "#f59e0b" },
    { keys: ["biology", "life sciences", "bioscience"], i: "🧬", c: "#f43f5e" },

    // 9. NEET & JEE Physics Chapters (Class 11 & 12)
    { keys: ["physical world", "units and measurements", "units and dimensions", "dimensional analysis", "significant figures", "errors in measurement", "vernier callipers", "screw gauge", "measurement"], i: "📏", c: "#38bdf8" },
    { keys: ["motion in a straight line", "rectilinear motion", "kinematics", "distance and displacement", "relative velocity", "graphs of motion"], i: "🏎️", c: "#06b6d4" },
    { keys: ["motion in a plane", "projectile motion", "uniform circular motion", "vectors", "vector addition", "relative motion in 2d"], i: "🏹", c: "#10b981" },
    { keys: ["laws of motion", "newton laws", "inertia", "impulse", "conservation of momentum", "friction", "static friction", "kinetic friction", "banking of roads", "free body diagram", "pulley", "pseudo force"], i: "⚙️", c: "#f43f5e" },
    { keys: ["work energy and power", "work energy theorem", "conservative force", "potential energy", "vertical circular motion", "collisions", "elastic collision", "inelastic collision", "coefficient of restitution"], i: "⚡", c: "#eab308" },
    { keys: ["system of particles and rotational motion", "rotational motion", "centre of mass", "center of mass", "torque", "angular momentum", "moment of inertia", "parallel axis", "perpendicular axis", "radius of gyration", "rolling motion", "rigid body"], i: "🎡", c: "#a855f7" },
    { keys: ["gravitation", "kepler laws", "universal law of gravitation", "acceleration due to gravity", "gravitational potential", "escape velocity", "orbital velocity", "satellites", "geostationary", "weightlessness"], i: "🪐", c: "#6366f1" },
    { keys: ["mechanical properties of solids", "elasticity", "stress and strain", "hooke law", "young modulus", "bulk modulus", "shear modulus", "poisson ratio", "elastic potential energy"], i: "🧱", c: "#f97316" },
    { keys: ["mechanical properties of fluids", "fluid mechanics", "pascal law", "buoyancy", "archimedes", "streamline", "equation of continuity", "bernoulli theorem", "torricelli", "viscosity", "stokes law", "terminal velocity", "reynolds number", "surface tension", "capillarity", "excess pressure"], i: "🌊", c: "#0ea5e9" },
    { keys: ["thermal properties of matter", "thermometry", "thermal expansion", "calorimetry", "specific heat", "latent heat", "heat transfer", "thermal conduction", "convection", "radiation", "stefan law", "wien displacement", "newton law of cooling"], i: "🌡️", c: "#ef4444" },
    { keys: ["thermodynamics", "zeroth law", "first law of thermodynamics", "isothermal", "adiabatic", "isobaric", "isochoric", "heat engine", "refrigerator", "carnot engine", "second law of thermodynamics", "entropy"], i: "🔥", c: "#f97316" },
    { keys: ["kinetic theory", "kinetic theory of gases", "ideal gas", "rms speed", "degrees of freedom", "law of equipartition", "mean free path"], i: "💨", c: "#14b8a6" },
    { keys: ["oscillations", "simple harmonic motion", "shm", "simple pendulum", "spring mass", "damped oscillations", "forced oscillations"], i: "⏱️", c: "#ec4899" },
    { keys: ["waves", "wave motion", "transverse wave", "longitudinal wave", "speed of sound", "laplace correction", "superposition", "standing waves", "organ pipe", "sonometer", "beats", "doppler effect", "acoustics"], i: "🔊", c: "#06b6d4" },
    { keys: ["electric charges and fields", "electrostatics", "coulomb law", "electric field", "electric dipole", "electric flux", "gauss law"], i: "⚡", c: "#eab308" },
    { keys: ["electrostatic potential and capacitance", "electric potential", "equipotential", "dielectrics", "capacitors", "parallel plate capacitor", "van de graaff", "capacitance"], i: "🔋", c: "#10b981" },
    { keys: ["current electricity", "drift velocity", "mobility", "ohm law", "resistivity", "colour code", "combination of resistors", "emf", "internal resistance", "kirchhoff laws", "wheatstone bridge", "meter bridge", "potentiometer"], i: "🔌", c: "#f59e0b" },
    { keys: ["moving charges and magnetism", "magnetic effect of current", "biot savart law", "ampere circuital law", "solenoid", "toroid", "lorentz force", "cyclotron", "moving coil galvanometer", "ammeter", "voltmeter"], i: "🧲", c: "#ef4444" },
    { keys: ["magnetism and matter", "bar magnet", "earth magnetism", "magnetic declination", "angle of dip", "diamagnetic", "paramagnetic", "ferromagnetic", "hysteresis", "curie law"], i: "🧭", c: "#f43f5e" },
    { keys: ["electromagnetic induction", "magnetic flux", "faraday law", "lenz law", "motional emf", "eddy currents", "self induction", "mutual induction", "inductance"], i: "🌀", c: "#8b5cf6" },
    { keys: ["alternating current", "rms current", "phasor", "lcr circuit", "resonance", "power factor", "wattless current", "lc oscillations", "transformer", "ac generator"], i: "〰️", c: "#38bdf8" },
    { keys: ["electromagnetic waves", "displacement current", "maxwell equations", "electromagnetic spectrum", "em waves"], i: "📡", c: "#ec4899" },
    { keys: ["ray optics and optical instruments", "ray optics", "geometrical optics", "reflection", "spherical mirror", "refraction", "total internal reflection", "optical fibre", "lens maker formula", "prism", "dispersion", "microscope", "telescope", "optical instruments"], i: "🔭", c: "#06b6d4" },
    { keys: ["wave optics", "huygens principle", "coherent sources", "interference", "young double slit", "ydse", "diffraction", "resolving power", "polarization", "brewster law", "malus law"], i: "🌈", c: "#a855f7" },
    { keys: ["dual nature of radiation and matter", "dual nature", "photoelectric effect", "einstein photoelectric", "matter waves", "de broglie", "davisson and germer"], i: "💡", c: "#eab308" },
    { keys: ["atoms", "alpha particle scattering", "rutherford model", "bohr model", "hydrogen spectrum", "lyman", "balmer", "moseley law"], i: "⚛️", c: "#38bdf8" },
    { keys: ["nuclei", "nuclear physics", "mass defect", "binding energy", "nuclear force", "radioactivity", "half life", "mean life", "alpha decay", "beta decay", "gamma decay", "nuclear fission", "nuclear fusion"], i: "☢️", c: "#84cc16" },
    { keys: ["semiconductor electronics", "semiconductors", "energy bands", "intrinsic", "extrinsic", "pn junction", "semiconductor diode", "rectifier", "zener diode", "photodiode", "led", "solar cell", "transistor", "logic gates", "boolean algebra", "digital electronics"], i: "💻", c: "#10b981" },
    { keys: ["communication systems", "modulation", "amplitude modulation", "propagation of electromagnetic waves", "bandwidth"], i: "📶", c: "#6366f1" },
    { keys: ["experimental skills", "practical physics"], i: "🔬", c: "#14b8a6" },
    { keys: ["physics", "mechanics", "electrodynamics", "modern physics", "optics"], i: "⚛️", c: "#a855f7" },

    // 10. NEET & JEE Chemistry Chapters (Physical, Organic & Inorganic - Class 11 & 12)
    { keys: ["some basic concepts of chemistry", "mole concept", "stoichiometry", "limiting reagent", "empirical formula", "molarity", "molality", "normality", "equivalent weight"], i: "⚖️", c: "#06b6d4" },
    { keys: ["structure of atom", "atomic structure", "subatomic particles", "planck quantum", "bohr theory", "heisenberg uncertainty", "schrodinger", "quantum numbers", "aufbau", "pauli exclusion", "hund rule", "electronic configuration"], i: "⚛️", c: "#a855f7" },
    { keys: ["classification of elements and periodicity", "periodic table", "periodic properties", "atomic radius", "ionization enthalpy", "electron gain enthalpy", "electronegativity"], i: "🗓️", c: "#ec4899" },
    { keys: ["chemical bonding and molecular structure", "chemical bonding", "kossel lewis", "ionic bond", "lattice enthalpy", "fajan rule", "vsepr theory", "valence bond theory", "hybridisation", "molecular orbital theory", "bond order", "hydrogen bonding", "dipole moment"], i: "🔗", c: "#38bdf8" },
    { keys: ["states of matter", "gaseous state", "boyle law", "charles law", "avogadro law", "dalton law", "graham law", "van der waals", "compressibility factor", "liquefaction"], i: "💨", c: "#14b8a6" },
    { keys: ["chemical thermodynamics", "internal energy", "enthalpy", "hess law", "bond dissociation", "born haber", "spontaneity", "gibbs energy", "thermochemistry"], i: "🔥", c: "#f97316" },
    { keys: ["equilibrium", "chemical equilibrium", "law of mass action", "le chatelier", "ionic equilibrium", "arrhenius", "bronsted lowry", "lewis acid", "ph scale", "common ion effect", "buffer solutions", "salt hydrolysis", "solubility product"], i: "⚖️", c: "#eab308" },
    { keys: ["redox reactions", "oxidation number", "oxidising agent", "reducing agent", "balancing redox", "disproportionation"], i: "🔄", c: "#10b981" },
    { keys: ["hydrogen", "isotopes of hydrogen", "hydrides", "hard and soft water", "heavy water", "hydrogen peroxide"], i: "💧", c: "#38bdf8" },
    { keys: ["s block elements", "alkali metals", "alkaline earth metals", "diagonal relationship", "sodium carbonate", "sodium hydroxide", "plaster of paris", "cement"], i: "🧱", c: "#f43f5e" },
    { keys: ["p block elements", "boron family", "borax", "diborane", "carbon family", "allotropes of carbon", "silicones", "zeolites", "nitrogen family", "ammonia", "nitric acid", "phosphorus", "oxygen family", "ozone", "sulphuric acid", "halogens", "interhalogen", "noble gases", "xenon compounds"], i: "💎", c: "#a855f7" },
    { keys: ["organic chemistry some basic principles", "general organic chemistry", "goc", "iupac nomenclature", "isomerism", "structural isomerism", "stereoisomerism", "geometrical isomerism", "optical isomerism", "chirality", "inductive effect", "electromeric", "resonance", "mesomeric", "hyperconjugation", "carbocation", "carbanion", "free radical", "electrophile", "nucleophile", "purification of organic", "lassaigne", "dumas", "kjeldahl", "carius", "reaction mechanism"], i: "⌬", c: "#10b981" },
    { keys: ["hydrocarbons", "alkanes", "conformations", "newman", "wurtz", "alkenes", "markovnikov", "ozonolysis", "alkynes", "aromatic hydrocarbons", "benzene", "huckel rule", "electrophilic substitution", "friedel crafts"], i: "⛽", c: "#f59e0b" },
    { keys: ["environmental chemistry", "tropospheric", "stratospheric", "acid rain", "photochemical smog", "green chemistry"], i: "🌱", c: "#22c55e" },
    { keys: ["solid state", "crystalline", "amorphous", "unit cell", "bravais", "packing efficiency", "voids", "radius ratio", "schottky defect", "frenkel defect"], i: "🧊", c: "#38bdf8" },
    { keys: ["solutions", "henry law", "raoult law", "ideal and non ideal", "azeotropes", "colligative properties", "relative lowering", "elevation of boiling", "depression of freezing", "osmotic pressure", "van t hoff factor"], i: "🧪", c: "#06b6d4" },
    { keys: ["electrochemistry", "galvanic cell", "daniell cell", "standard electrode potential", "nernst equation", "molar conductivity", "kohlrausch law", "electrolysis", "faraday laws", "batteries", "fuel cell", "corrosion"], i: "🔋", c: "#eab308" },
    { keys: ["chemical kinetics", "rate of a reaction", "order and molecularity", "integrated rate equations", "zero order", "first order", "half life", "pseudo first order", "arrhenius equation", "activation energy", "collision theory"], i: "⏱️", c: "#f43f5e" },
    { keys: ["surface chemistry", "adsorption", "physisorption", "chemisorption", "freundlich", "catalysis", "colloids", "tyndall effect", "brownian movement", "zeta potential", "coagulation", "hardy schulze", "gold number", "emulsions", "micelles"], i: "🫧", c: "#14b8a6" },
    { keys: ["isolation of elements", "metallurgy", "concentration of ores", "froth floatation", "leaching", "calcination", "roasting", "ellingham diagram", "blast furnace", "electrolytic refining", "zone refining", "mond process", "van arkel"], i: "⛏️", c: "#f97316" },
    { keys: ["d and f block elements", "transition elements", "interstitial compounds", "potassium dichromate", "potassium permanganate", "lanthanoids", "lanthanoid contraction", "actinoids"], i: "🪙", c: "#eab308" },
    { keys: ["coordination compounds", "werner theory", "ligands", "chelation", "coordination number", "iupac of coordination", "crystal field theory", "cft", "spectrochemical series", "metal carbonyls"], i: "🕸️", c: "#8b5cf6" },
    { keys: ["haloalkanes and haloarenes", "alkyl halides", "aryl halides", "sn1", "sn2", "walden inversion", "saytzeff", "grignard reagent", "finkelstein", "swarts", "sandmeyer", "ddt", "freons", "chloroform"], i: "🧪", c: "#10b981" },
    { keys: ["alcohols phenols and ethers", "alcohols", "phenols", "ethers", "lucas test", "kolbe reaction", "reimer tiemann", "williamson synthesis"], i: "🍷", c: "#ec4899" },
    { keys: ["aldehydes ketones and carboxylic acids", "aldehydes", "ketones", "carboxylic acids", "carbonyl compounds", "rosenmund", "stephen", "etard", "gatterman koch", "clemmensen", "wolff kishner", "tollens", "fehling", "haloform", "aldol condensation", "cannizzaro", "hvz reaction"], i: "🍋", c: "#f59e0b" },
    { keys: ["amines", "diazonium salts", "gabriel phthalimide", "hoffmann bromamide", "carbylamine", "hinsberg", "coupling reaction", "nitrogen containing organic"], i: "🧬", c: "#06b6d4" },
    { keys: ["biomolecules", "carbohydrates", "monosaccharides", "glucose", "fructose", "disaccharides", "polysaccharides", "amino acids", "peptide bond", "structure of proteins", "denaturation", "enzymes", "nucleic acids"], i: "🥖", c: "#14b8a6" },
    { keys: ["polymers", "addition polymer", "condensation polymer", "polythene", "teflon", "pan", "nylon", "terylene", "dacron", "bakelite", "melamine", "vulcanisation", "neoprene", "buna", "biodegradable polymers", "phbv"], i: "🧶", c: "#a855f7" },
    { keys: ["chemistry in everyday life", "drugs and medicines", "antacids", "antihistamines", "tranquilizers", "analgesics", "antibiotics", "antiseptics", "disinfectants", "antifertility", "artificial sweeteners", "soaps and detergents"], i: "💊", c: "#f43f5e" },
    { keys: ["practical chemistry", "salt analysis", "qualitative analysis", "volumetric analysis", "titration", "functional group test"], i: "🔬", c: "#38bdf8" },
    { keys: ["organic chemistry"], i: "⌬", c: "#10b981" },
    { keys: ["inorganic chemistry"], i: "💎", c: "#ec4899" },
    { keys: ["physical chemistry", "chemistry"], i: "🧪", c: "#06b6d4" },

    // 11. JEE & Board Mathematics Chapters (Class 9 to 12)
    { keys: ["sets relations and functions", "sets", "relations and functions", "venn diagrams", "domain and range", "equivalence relation", "bijective", "composition of functions"], i: "🔗", c: "#38bdf8" },
    { keys: ["trigonometric functions", "inverse trigonometric functions", "trigonometry", "trigonometric equations", "heights and distances", "properties of triangles", "sine rule", "cosine rule"], i: "📐", c: "#06b6d4" },
    { keys: ["complex numbers and quadratic equations", "complex numbers", "argand plane", "modulus and argument", "de moivre", "cube roots of unity", "quadratic equations", "nature of roots"], i: "🔢", c: "#a855f7" },
    { keys: ["linear inequalities", "linear programming", "lpp", "feasible region"], i: "📊", c: "#14b8a6" },
    { keys: ["permutations and combinations", "permutation", "combination", "fundamental principle of counting", "circular permutation", "derangement"], i: "🔀", c: "#f97316" },
    { keys: ["binomial theorem", "mathematical induction", "general and middle term", "multinomial"], i: "🧮", c: "#eab308" },
    { keys: ["sequences and series", "arithmetic progression", "geometric progression", "harmonic progression", "agp", "am gm"], i: "📈", c: "#10b981" },
    { keys: ["straight lines", "pair of straight lines", "slope of a line", "angle between two lines", "distance of a point", "concurrency", "locus", "coordinate geometry"], i: "📏", c: "#3b82f6" },
    { keys: ["conic sections", "circles", "circle", "parabola", "ellipse", "hyperbola", "eccentricity", "latus rectum", "chord of contact", "director circle"], i: "⭕", c: "#ec4899" },
    { keys: ["three dimensional geometry", "3d geometry", "direction cosines", "direction ratios", "equation of a line in space", "equation of a plane", "shortest distance", "skew lines", "coplanarity"], i: "🧊", c: "#6366f1" },
    { keys: ["vector algebra", "scalar product", "dot product", "vector product", "cross product", "scalar triple product", "vector triple product"], i: "↗️", c: "#22c55e" },
    { keys: ["limits and derivatives", "continuity and differentiability", "limits", "continuity", "differentiability", "l hospital", "rolle theorem", "mean value theorem", "chain rule", "logarithmic differentiation", "parametric differentiation"], i: "📉", c: "#f43f5e" },
    { keys: ["applications of derivatives", "rate of change", "increasing and decreasing", "monotonicity", "tangents and normals", "approximations", "maxima and minima"], i: "⛰️", c: "#f59e0b" },
    { keys: ["integrals", "indefinite integrals", "definite integrals", "integration by substitution", "integration by parts", "partial fractions", "properties of definite integrals", "leibniz rule", "calculus"], i: "∫", c: "#6366f1" },
    { keys: ["applications of integrals", "area under curves", "area bounded by curves", "quadrature"], i: "📐", c: "#10b981" },
    { keys: ["differential equations", "order and degree", "variable separable", "homogeneous differential", "linear differential equation", "integrating factor"], i: "〰️", c: "#a855f7" },
    { keys: ["matrices", "determinants", "matrix", "determinant", "transpose", "symmetric", "skew symmetric", "adjoint", "inverse of a matrix", "cramer rule", "cayley hamilton"], i: "🎛️", c: "#38bdf8" },
    { keys: ["probability", "conditional probability", "multiplication theorem", "independent events", "bayes theorem", "random variable", "probability distribution", "bernoulli trials", "binomial distribution"], i: "🎲", c: "#ec4899" },
    { keys: ["statistics", "measures of dispersion", "range", "mean deviation", "variance", "standard deviation"], i: "📊", c: "#eab308" },
    { keys: ["mathematical reasoning", "tautology", "fallacy", "contrapositive", "quantifiers"], i: "🧠", c: "#14b8a6" },
    { keys: ["real numbers", "polynomials", "linear equations in two variables", "triangles", "quadrilaterals", "heron formula", "surface areas and volumes", "constructions", "euclid geometry", "number systems"], i: "📏", c: "#06b6d4" },
    { keys: ["mathematics", "maths", "algebra", "geometry", "mensuration"], i: "📐", c: "#3b82f6" },

    // 12. Computer, Reasoning, Aptitude & Languages
    { keys: ["tech and computers", "computer awareness", "computer science", "computers", "software", "hardware", "internet", "networking", "cyber security", "programming", "python", "java", "c++", "dbms", "operating system", "data structures", "artificial intelligence"], i: "💻", c: "#38bdf8" },
    { keys: ["reasoning", "logical reasoning", "analytical reasoning", "verbal reasoning", "non verbal reasoning", "puzzles", "syllogism", "blood relations", "coding decoding", "seating arrangement", "analogy", "number series", "direction sense", "clocks", "calendars", "dice"], i: "🧩", c: "#f97316" },
    { keys: ["quantitative aptitude", "aptitude", "arithmetic", "percentage", "profit and loss", "simple interest", "compound interest", "ratio and proportion", "time and work", "pipes and cisterns", "time speed and distance", "boats and streams", "mixture and alligation", "averages", "simplification", "hcf and lcm", "data interpretation"], i: "📈", c: "#14b8a6" },
    { keys: ["english", "english grammar", "vocabulary", "synonyms", "antonyms", "idioms and phrases", "one word substitution", "reading comprehension", "tenses", "active and passive", "direct and indirect", "prepositions", "spotting errors", "cloze test", "para jumbles"], i: "📖", c: "#ec4899" },
    { keys: ["hindi", "vyakaran", "sanskrit", "assamese", "bengali", "urdu", "nepali", "bodo", "manipuri"], i: "🔤", c: "#f97316" },
    { keys: ["psychology", "child development", "pedagogy", "teaching aptitude", "sociology", "philosophy", "ethics"], i: "🎓", c: "#8b5cf6" },
    { keys: ["nursing", "ayurveda", "bams", "bhms", "homeopathy", "pharmacy", "pharmacology", "pathology", "microbiology", "biochemistry", "forensic", "community medicine", "first aid", "clinical"], i: "🏥", c: "#f43f5e" }
];

function matchesStudyKeyword(normalizedPaddedText, rawKeyword) {
    let cleanKey = (rawKeyword || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (!cleanKey) return false;
    if (normalizedPaddedText.includes(" " + cleanKey + " ")) return true;
    if (normalizedPaddedText.includes(" " + cleanKey + "s ") || normalizedPaddedText.includes(" " + cleanKey + "es ")) return true;
    if (!cleanKey.includes(" ") && cleanKey.length >= 5) {
        return normalizedPaddedText.includes(" " + cleanKey);
    }
    return false;
}

function normalizeStudyTextForMatch(rawText) {
    let stripped = formatCleanTopicTitle(rawText).toLowerCase();
    let wordsOnly = stripped.replace(/[^a-z0-9]+/g, " ").trim();
    return " " + wordsOnly + " ";
}

function getContextPoolForPath(name, folderType = null, contextPathStr = "") {
    let ctx = (`${contextPathStr} ${name} ${(Array.isArray(currentPath) ? currentPath.join(" ") : "")}`).toLowerCase();
    if (folderType === 'pdf' || /ncert book|pdf|study material|ebook|notes/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.pdf;
    if (/board|class \d|grade \d|cbse|icse|ahsec|seba/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.boards;
    if (/physics|mechanics|optics|electrodynamics|thermodynamics/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.physics;
    if (/botany|plant/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.botany;
    if (/zoology|animal|medical|nursing|paramedical|ssuhs|aiims/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.zoology;
    if (/biology|life science/.test(ctx)) return [...UNLIMITED_SUBJECT_ICON_POOLS.botany, ...UNLIMITED_SUBJECT_ICON_POOLS.zoology];
    if (/chemistry|organic|inorganic/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.chemistry;
    if (/math|calculus|algebra|geometry|trigonometry|aptitude/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.math;
    if (/history|ancient|medieval|modern india|freedom struggle/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.history;
    if (/geography|atlas|earth|environment/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.geography;
    if (/polity|constitution|civics|law/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.polity;
    if (/econom|commerce|account|banking/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.economics;
    if (/english|grammar|vocab|hindi|assamese|bengali/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.english;
    if (/computer|coding|programming|tech/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.computer;
    if (folderType === 'mcq' || /mock test|pyq|practice paper|daily quiz/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.mcq;
    return FALLBACK_TOPIC_ICONS;
}

function getAutomaticIconForName(name, folderType = null, contextPathStr = "") {
    let padded = normalizeStudyTextForMatch(name);
    for (let rule of STUDY_ICON_RULES) {
        if (rule.keys.some(k => matchesStudyKeyword(padded, k))) {
            return rule.i;
        }
    }
    let pool = getContextPoolForPath(name, folderType, contextPathStr);
    let t = padded.trim() || "topic";
    let hash = 0;
    for (let i = 0; i < t.length; i++) hash = t.charCodeAt(i) + ((hash << 5) - hash);
    return pool[Math.abs(hash) % pool.length];
}

function getSmartIcon(text, customIcon = null) {
    let cleanText = formatCleanTopicTitle(text);
    let validCustom = isValidCustomEmojiIcon(customIcon, cleanText) ? String(customIcon).trim() : null;

    // If user explicitly deleted the icon ("NONE"), return "NONE"
    if (validCustom && validCustom.toUpperCase() === "NONE") {
        return makeTopicTheme("NONE", getPaletteColorForText(cleanText));
    }

    let primaryPart = cleanText.split('(')[0].trim();
    let paddedPrimary = normalizeStudyTextForMatch(primaryPart);
    let paddedFull = normalizeStudyTextForMatch(cleanText);

    let matchedRule = null;
    for (let rule of STUDY_ICON_RULES) {
        if (rule.keys.some(k => matchesStudyKeyword(paddedPrimary, k))) {
            matchedRule = rule;
            break;
        }
    }
    if (!matchedRule) {
        for (let rule of STUDY_ICON_RULES) {
            if (rule.keys.some(k => matchesStudyKeyword(paddedFull, k))) {
                matchedRule = rule;
                break;
            }
        }
    }

    // Manual customIcon ALWAYS overrides automatic STUDY_ICON_RULES!
    let finalIcon = validCustom ? validCustom : (matchedRule ? matchedRule.i : null);
    let finalColor = matchedRule ? matchedRule.c : getPaletteColorForText(cleanText);

    if (finalIcon) {
        return makeTopicTheme(finalIcon, finalColor);
    }
    return null;
}

function getAutoTopicTheme(displayKey, customIcon = null, index = 0, usedColorsSet = null, fallbackIcon = null, usedIconsSet = null, contextPathStr = "") {
    let cleanTitle = formatCleanTopicTitle(displayKey);
    let validCustom = isValidCustomEmojiIcon(customIcon, cleanTitle) ? String(customIcon).trim() : null;

    if (validCustom && validCustom.toUpperCase() === "NONE") {
        let noIconColor = getPaletteColorForText(cleanTitle, index);
        if (usedColorsSet && usedColorsSet.has(noIconColor) && usedColorsSet.size < TOPIC_COLOR_PALETTE.length) {
            for (let step = 0; step < TOPIC_COLOR_PALETTE.length; step++) {
                let candidate = TOPIC_COLOR_PALETTE[(index + step) % TOPIC_COLOR_PALETTE.length];
                if (!usedColorsSet.has(candidate)) { noIconColor = candidate; break; }
            }
        }
        if (usedColorsSet) usedColorsSet.add(noIconColor);
        return makeTopicTheme("NONE", noIconColor);
    }

    let baseTheme = getSmartIcon(cleanTitle, validCustom);
    let chosenIcon = validCustom
        ? validCustom
        : (baseTheme ? baseTheme.i : getAutomaticIconForName(cleanTitle, null, contextPathStr));

    // Sibling deduplication only for auto-assigned icons (never overrides a manual customIcon!)
    if (!validCustom && usedIconsSet && usedIconsSet instanceof Set) {
        if (usedIconsSet.has(chosenIcon)) {
            let subjectPool = getContextPoolForPath(cleanTitle, null, contextPathStr);
            let combinedPool = [...subjectPool, ...FALLBACK_TOPIC_ICONS];
            let hash = 0;
            for (let i = 0; i < cleanTitle.length; i++) hash = cleanTitle.charCodeAt(i) + ((hash << 5) - hash);
            for (let step = 0; step < combinedPool.length; step++) {
                let candidateIcon = combinedPool[(Math.abs(hash) + index + step) % combinedPool.length];
                if (!usedIconsSet.has(candidateIcon)) {
                    chosenIcon = candidateIcon;
                    break;
                }
            }
        }
        usedIconsSet.add(chosenIcon);
    } else if (validCustom && usedIconsSet && usedIconsSet instanceof Set) {
        usedIconsSet.add(chosenIcon);
    }

    let chosenColor = baseTheme ? baseTheme.c : getPaletteColorForText(cleanTitle, index);

    if (usedColorsSet && usedColorsSet.has(chosenColor) && usedColorsSet.size < TOPIC_COLOR_PALETTE.length) {
        for (let step = 0; step < TOPIC_COLOR_PALETTE.length; step++) {
            let candidate = TOPIC_COLOR_PALETTE[(index + step) % TOPIC_COLOR_PALETTE.length];
            if (!usedColorsSet.has(candidate)) {
                chosenColor = candidate;
                break;
            }
        }
    }
    if (usedColorsSet) usedColorsSet.add(chosenColor);

    return makeTopicTheme(chosenIcon, chosenColor);
}
// ==========================================
// SECONDARY SUBTOPIC SEARCH BAR ENGINE (SCOPED TO ACTIVE SUBTOPIC)
// ==========================================
function isSubtopicSearchEnabledForPath(checkPath, childCount = 0) {
    if (!checkPath) return false;
    const cfg = window.subtopicSearchConfig || { enabledPaths: {}, autoThreshold: 8 };
    const map = cfg.enabledPaths || {};

    // 1. Direct explicit setting from Admin Panel
    if (map[checkPath] !== undefined) {
        if (typeof map[checkPath] === 'object') {
            return map[checkPath].enabled !== false;
        }
        return Boolean(map[checkPath]);
    }

    // 2. Check if a parent folder enabled "Apply to all subtopics inside"
    const parts = checkPath.split(' > ').filter(Boolean);
    for (let i = parts.length - 1; i >= 1; i--) {
        const parentKey = parts.slice(0, i).join(' > ');
        const parentCfg = map[parentKey];
        if (parentCfg && typeof parentCfg === 'object' && parentCfg.enabled && parentCfg.includeChildren) {
            return true;
        }
    }

    // 3. Smart Auto-Enable for Board > Class 9/10/11/12 or folders exceeding threshold
    const lowerPath = checkPath.toLowerCase();
    if (lowerPath.startsWith('board > class') || lowerPath.includes('state') || lowerPath.includes('board')) {
        if (childCount >= 4) return true;
    }

    const threshold = cfg.autoThreshold !== undefined ? Number(cfg.autoThreshold) : 8;
    if (threshold > 0 && childCount >= threshold) {
        return true;
    }

    return false;
}

function getSubtopicSearchPlaceholder(checkPath, folderTitle) {
    const cfg = window.subtopicSearchConfig || { enabledPaths: {} };
    const entry = (cfg.enabledPaths || {})[checkPath];
    if (entry && typeof entry === 'object' && entry.placeholder) {
        return entry.placeholder;
    }
    const lower = checkPath.toLowerCase();
    if (lower.startsWith('board > class')) {
        return `Search State, Board or Subject in ${folderTitle} (e.g. Assam, AHSEC, SEBA, CBSE)...`;
    }
    return `Search topics & subtopics inside ${folderTitle}...`;
}

// Collects ONLY topics and nested subtopics inside the currently open folder (checkPath)
function collectScopedSubtopicsUnderPath(basePathArr) {
    if (!Array.isArray(basePathArr) || basePathArr.length === 0) return [];
    const basePrefix = basePathArr.join(' > ');
    const deletedSet = new Set((topicOverrides && topicOverrides.deletedPaths) || []);
    const scopedMap = new Map();

    // Traverse appData subtree starting at basePathArr
    let startNode = appData;
    for (let seg of basePathArr) {
        if (startNode && typeof startNode === 'object' && startNode[seg] !== undefined) {
            startNode = startNode[seg];
        } else {
            startNode = null;
            break;
        }
    }

    function walkSubtree(node, trail) {
        if (!node || typeof node !== 'object' || Array.isArray(node)) return;
        Object.keys(node).forEach(k => {
            const nextTrail = [...trail, k];
            const fullStr = nextTrail.join(' > ');
            if (deletedSet.has(fullStr)) return;

            const meta = customTopicTypes[fullStr] || {};
            const cleanName = formatCleanTopicTitle(meta.displayName || k);
            const relParts = nextTrail.slice(basePathArr.length).map(s => formatCleanTopicTitle(s));

            scopedMap.set(fullStr, {
                fullPath: fullStr,
                pathArr: nextTrail,
                rawKey: k,
                label: cleanName,
                relativeBreadcrumb: relParts.join(' › '),
                isDirectChild: nextTrail.length === basePathArr.length + 1,
                icon: meta.icon || null
            });

            if (node[k] && typeof node[k] === 'object') {
                walkSubtree(node[k], nextTrail);
            }
        });
    }
    if (startNode) walkSubtree(startNode, basePathArr);

    // Also include any custom_topics in Firestore under basePrefix + " > "
    const prefixWithArrow = basePrefix + ' > ';
    Object.keys(customTopicTypes).forEach(dbKey => {
        if (deletedSet.has(dbKey) || !dbKey.startsWith(prefixWithArrow)) return;
        const allParts = dbKey.split(' > ').filter(Boolean);
        // Register every intermediate and leaf level under basePathArr
        for (let len = basePathArr.length + 1; len <= allParts.length; len++) {
            const subArr = allParts.slice(0, len);
            const subFull = subArr.join(' > ');
            if (deletedSet.has(subFull) || scopedMap.has(subFull)) continue;
            const rawLeaf = subArr[subArr.length - 1];
            const meta = customTopicTypes[subFull] || {};
            const cleanName = formatCleanTopicTitle(meta.displayName || rawLeaf);
            const relParts = subArr.slice(basePathArr.length).map(s => formatCleanTopicTitle(s));

            scopedMap.set(subFull, {
                fullPath: subFull,
                pathArr: subArr,
                rawKey: rawLeaf,
                label: cleanName,
                relativeBreadcrumb: relParts.join(' › '),
                isDirectChild: subArr.length === basePathArr.length + 1,
                icon: meta.icon || null
            });
        }
    });

    return Array.from(scopedMap.values()).sort((a, b) => {
        if (a.isDirectChild !== b.isDirectChild) return a.isDirectChild ? -1 : 1;
        return a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: 'base' });
    });
}

function handleSubtopicLiveSearch() {
    const input = document.getElementById('subtopicSearchInput');
    const clearBtn = document.getElementById('subtopicSearchClearBtn');
    const dropdown = document.getElementById('subtopicSearchDropdown');
    const grid = document.getElementById('activeSubtopicCategoryGrid');
    if (!input) return;

    const query = input.value.trim();
    const qLower = query.toLowerCase();

    if (clearBtn) {
        clearBtn.style.display = query.length > 0 ? 'inline-flex' : 'none';
    }

    // 1. Live filter the visible tiles in the current grid
    if (grid) {
        const tiles = grid.querySelectorAll('.category-tile');
        let visibleCount = 0;
        tiles.forEach(tile => {
            const titleText = (tile.getAttribute('data-tile-title') || tile.innerText || '').toLowerCase();
            if (!qLower || titleText.includes(qLower)) {
                tile.style.display = '';
                visibleCount++;
            } else {
                tile.style.display = 'none';
            }
        });

        let emptyNotice = document.getElementById('subtopicGridNoMatchNotice');
        if (visibleCount === 0 && qLower) {
            if (!emptyNotice) {
                emptyNotice = document.createElement('div');
                emptyNotice.id = 'subtopicGridNoMatchNotice';
                emptyNotice.style.cssText = 'grid-column: 1 / -1; text-align: center; padding: 26px 16px; color: var(--text-muted); font-size: 13.5px; border: 1px dashed rgba(255,255,255,0.12); border-radius: 12px;';
                grid.appendChild(emptyNotice);
            }
            emptyNotice.innerHTML = `No direct folders matching <b style="color:var(--text-primary);">"${window.escapeHtml(query)}"</b> on this level. Check the live suggestions above for nested subtopics!`;
            emptyNotice.style.display = 'block';
        } else if (emptyNotice) {
            emptyNotice.style.display = 'none';
        }
    }

    // 2. Populate scoped live suggestion dropdown (only items inside currentPath)
    if (!dropdown) return;
    if (!qLower) {
        dropdown.style.display = 'none';
        dropdown.innerHTML = '';
        return;
    }

    const scopedItems = collectScopedSubtopicsUnderPath(currentPath);
    const matches = scopedItems.filter(item =>
        item.label.toLowerCase().includes(qLower) ||
        item.relativeBreadcrumb.toLowerCase().includes(qLower)
    ).slice(0, 12);

    const currentFolderClean = formatCleanTopicTitle(currentPath[currentPath.length - 1] || 'this section');

    if (matches.length === 0) {
        dropdown.innerHTML = `
            <div style="padding: 15px 18px; color: var(--text-muted); font-size: 13px; text-align: center;">
                No matching state, board, or subtopic found inside <b style="color:var(--primary-yellow);">${currentFolderClean}</b>.
            </div>`;
        dropdown.style.display = 'block';
        return;
    }

    let usedColors = new Set();
    let usedIcons = new Set();
    dropdown.innerHTML = matches.map((m, idx) => {
        const theme = getAutoTopicTheme(m.label, m.icon, idx, usedColors, "📘", usedIcons, m.fullPath);
        const levelBadge = m.isDirectChild ? 'Direct Folder' : 'Nested Subtopic';
        return `
        <div class="subtopic-sug-item" data-mcqs-action="select-subtopic" data-mcqs-trigger="mousedown" data-path="${window.escapeHtml(m.fullPath)}">
            <div style="display:flex; align-items:center; gap:12px; min-width:0; flex:1;">
                <span style="width:34px; height:34px; border-radius:9px; background:${theme.bg}; border:1px solid ${theme.border}; color:${theme.c}; display:flex; align-items:center; justify-content:center; font-size:18px; flex-shrink:0;">${theme.i}</span>
                <div style="min-width:0; flex:1;">
                    <div style="color:var(--text-primary); font-weight:700; font-size:14px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${window.escapeHtml(m.label)}</div>
                    <div style="color:var(--text-secondary); font-size:11.5px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${window.escapeHtml(currentFolderClean)} › ${window.escapeHtml(m.relativeBreadcrumb)}</div>
                </div>
            </div>
            <span style="font-size:10.5px; font-weight:700; color:${theme.c}; background:${theme.bg}; border:1px solid ${theme.border}; padding:3px 9px; border-radius:20px; white-space:nowrap;">${levelBadge} &rarr;</span>
        </div>`;
    }).join('');
    dropdown.style.display = 'block';
}

function clearSubtopicLiveSearch() {
    const input = document.getElementById('subtopicSearchInput');
    if (input) {
        input.value = '';
        handleSubtopicLiveSearch();
        input.focus();
    }
}

function selectSubtopicSearchResult(encodedFullPath) {
    const fullStr = decodeURIComponent(encodedFullPath);
    const parts = fullStr.split(' > ').filter(Boolean);
    const dropdown = document.getElementById('subtopicSearchDropdown');
    if (dropdown) dropdown.style.display = 'none';
    if (parts.length > 0) {
        jumpToSection(parts);
    }
}

// ==========================================
// PDF RESOURCES & MAIN VIEW RENDERER
// ==========================================
async function _renderPdfResources(checkPath, niceTitle) {
    const mc = document.getElementById('dynamic-content');
    if (!mc) return;
    mc.innerHTML = `
    <div class="card page-transition">
        <h2 class="section-title">📄 ${niceTitle} Resources</h2>
        <p style="color:var(--text-muted);">Loading study materials...</p>
    </div>`;

    try {
        const snap = await db.collection("content")
            .where("path", "==", checkPath)
            .get();

        let items = [];
        snap.forEach(doc => {
            let d = doc.data();
            if (d.type === "material" || d.type === "pdf" || d.fileUrl) {
                items.push({ id: doc.id, ...d });
            }
        });

        if (items.length === 0) {
            mc.innerHTML = `
            <div class="card page-transition">
                <h2 class="section-title">📄 ${niceTitle} Resources</h2>
                <p style="color:var(--text-muted);">No study materials uploaded to <b>${checkPath}</b> yet. Materials or subtopics will appear here once added via the Admin Panel.</p>
            </div>`;
            return;
        }

        items.sort((a, b) => ((b.timestamp?.toMillis() || 0) - (a.timestamp?.toMillis() || 0)));

        let usedColors = new Set();
        let usedIcons = new Set();
        let listHtml = items.map((item, idx) => {
            let theme = getAutoTopicTheme(item.title || niceTitle, "📄", idx, usedColors, "📄", usedIcons, checkPath);
            let encodedUrl = encodeURIComponent(item.fileUrl || '');
            let encodedTitle = encodeURIComponent(item.title || niceTitle || 'Study Material');
            let readBtnHtml = typeof openInAppMaterialViewer === 'function'
                ? `<button type="button" class="btn-exam" onclick="openInAppMaterialViewer('${encodedUrl}', '${encodedTitle}')" style="background:${theme.c} !important; color:#000 !important; border:none !important; font-weight:800;">📖 Read PDF</button>`
                : '';

            return `
            <div style="background:linear-gradient(135deg, ${theme.bg} 0%, #090e1a 85%); border:1.5px solid ${theme.border}; box-shadow:0 4px 15px${theme.glow}; border-radius:12px; padding:16px 20px; margin-bottom:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                <div style="display:flex; align-items:center; gap:12px;">
                    <div class="cat-icon" style="background:${theme.bg}; color:${theme.c}; border:1px solid ${theme.border};">${theme.i}</div>
                    <div>
                        <div style="font-weight:700; font-size:15px; color:#fff;">${item.title || 'Study Material'}</div>
                        <div style="font-size:12px; color:var(--text-muted);">${niceTitle}</div>
                    </div>
                </div>
                <div style="display:flex; gap:10px; flex-wrap:wrap;">
                    ${readBtnHtml}
                    <a href="${item.fileUrl}" target="_blank" rel="noopener noreferrer" class="btn-exam" style="background:rgba(255,255,255,0.08) !important; color:#fff !important; border:1px solid ${theme.border} !important; text-decoration:none; font-weight:800;">Open / Download ↗</a>
                </div>
            </div>`;
        }).join('');

        mc.innerHTML = `
        <div class="card page-transition">
            <h2 class="section-title">📄 ${niceTitle} Resources</h2>
            <div style="margin-top:15px;">${listHtml}</div>
        </div>`;
    } catch (e) {
        mc.innerHTML = `<div class="card"><h2 class="section-title">📄 ${niceTitle}</h2><p style="color:var(--wrong-red);">Error loading materials: ${e.message}</p></div>`;
    }
}

function _renderBaseViewFallback() {
    try {
        const mc = document.getElementById('dynamic-content');
        if(!mc) return;
        const bc = document.getElementById('breadcrumb-text');
        if(bc) bc.innerText = currentPath.length === 0 ? "Home" : "Home / " + currentPath.map(s => formatCleanTopicTitle(s)).join(" / "); 
        
        let currentLevel = appData;
        for (let node of currentPath) { 
            if(currentLevel[node] !== undefined) {
                currentLevel = currentLevel[node]; 
            } else {
                currentLevel = {}; 
            }
        }

        let checkPath = currentPath.join(" > ");
        let deletedSet = new Set((topicOverrides && topicOverrides.deletedPaths) || []);
        let hasDbChildren = Object.keys(customTopicTypes).some(k => k.startsWith(checkPath + " > ") && !deletedSet.has(k));
        
        let isEndpoint = false;
        if (typeof currentLevel === 'string' || Array.isArray(currentLevel) || (typeof currentLevel === 'object' && Object.keys(currentLevel).length === 0 && !hasDbChildren)) {
            isEndpoint = true;
        }

        if (currentPath.length === 0) {
            isEndpoint = false;
        }

        if (isEndpoint) {
            let topicNameRaw = currentPath[currentPath.length - 1]; 
            let niceTitle = formatCleanTopicTitle(topicNameRaw);
            let topicNameLower = niceTitle.toLowerCase(); 
            
            let isPdfOnly = false;
            let isContainer = false;

            const topicType = customTopicTypes[checkPath];
            const typeValue = topicType ? (typeof topicType === 'object' ? topicType.type : topicType) : null;

            if (currentPath.length === 1 && (!typeValue || typeValue === 'both')) {
                isContainer = true;
            } else if (typeValue === 'pdf') {
                isPdfOnly = true;
            } else if (typeValue === 'both') {
                let pdfPathTriggers = ["ncert", "book", "pyq", "previous", "pdf", "notes", "material", "syllabus"];
                let fullLower = checkPath.toLowerCase();
                if (pdfPathTriggers.some(t => fullLower.includes(t))) {
                    isPdfOnly = true;
                } else {
                    isContainer = true;
                }
            } else if (!typeValue || typeValue === 'mcq') {
                let pdfTriggers = ["ncert", "book", "pyq", "previous", "pdf", "notes", "material", "syllabus"];
                let isPdf = pdfTriggers.some(t => topicNameLower.includes(t) || checkPath.toLowerCase().includes(t));
                let mcqTriggers = ["mcq", "mock", "quiz", "test", "practice", "challenge", "paper"];
                let isMcq = mcqTriggers.some(t => topicNameLower.includes(t));

                if (isPdf && !isMcq && currentPath[0] !== "Daily Quiz Challenge") isPdfOnly = true;
            }
            
            let studentName = (currentUser && currentUser.displayName) ? currentUser.displayName.split(" ")[0] : "Student";
            
            if (isContainer) {
                mc.innerHTML = `
                <div class="card page-transition">
                    <h2 class="section-title">📂 ${niceTitle}</h2>
                    <p style="color:var(--text-muted);">This category has no subtopics yet. Subtopics will appear here once added via the Admin Panel.</p>
                </div>`;
            } else if (isPdfOnly) {
                _renderPdfResources(checkPath, niceTitle);
            } else {
                let isDaily = currentPath[0] === "Daily Quiz Challenge";
                let headerTitle = isDaily ? `📅 ${niceTitle} — Daily Quiz Challenge` : `📝 ${niceTitle} Practice`;
                let signPrompt = !currentUser ? "Sign in to track your scores on the leaderboard!" : `Ready for practice, <span style="color:var(--primary-yellow);">${studentName}</span>?`;
                mc.innerHTML = `
                <div class="card page-transition">
                    <h2 class="section-title">${headerTitle}</h2>
                    <p style="color:var(--text-muted); margin-bottom:25px;">${signPrompt}</p>
                    <button class="btn-exam btn-yellow-glow" onclick="forceStartQuiz()" style="background:var(--primary-yellow) !important; color:black !important; width:100%; max-width:250px; font-size:16px; font-weight:bold; border:none !important; box-shadow:0 4px 15px rgba(253,184,19,0.3) !important;">Start Quiz &rarr;</button>
                </div>`;
            }
            return;
        }

        let titleRaw = currentPath.length === 0 ? "Select Exam Category" : currentPath[currentPath.length - 1];
        let title = formatCleanTopicTitle(titleRaw);
        let h = ``;

        if (currentPath.length === 0) {
            h += `
            <div class="card setup-hero-card" onclick="forceCwStep1(event)">
                <div class="hero-badge">CUSTOM PRACTICE</div>
                <h2 class="hero-title">Practice smart with tailored mock tests.</h2>
                <p class="hero-desc">Mix multiple subjects & chapters, filter by difficulty, and build your ultimate personalized mock test (20–250 MCQs).</p>
                <button class="btn-exam hero-btn" onclick="forceCwStep1(event)">Launch Setup 🚀</button>
            </div>`;
        }

        let keys = new Set(Object.keys(currentLevel));
        Object.keys(customTopicTypes).forEach(dbKey => {
            if (deletedSet.has(dbKey)) return;
            let parts = dbKey.split(' > ');
            if (currentPath.length === 0) {
                if (!deletedSet.has(parts[0])) keys.add(parts[0]);
            } else if (dbKey.startsWith(checkPath + " > ")) {
                let nextLevel = dbKey.replace(checkPath + " > ", "").split(' > ')[0];
                let nextFull = checkPath + " > " + nextLevel;
                if (!deletedSet.has(nextFull)) keys.add(nextLevel);
            }
        });
        
        let keysArr = Array.from(keys).filter(k => !(currentPath.length === 0 && k === "Daily Quiz Challenge"));
        const difficultyOrder = ["Easy", "Medium", "Hard", "Mixed"];
        
        keysArr.sort((a, b) => {
            let cleanA = formatCleanTopicTitle(a);
            let cleanB = formatCleanTopicTitle(b);
            let idxA = difficultyOrder.indexOf(cleanA);
            let idxB = difficultyOrder.indexOf(cleanB);
            if (idxA !== -1 && idxB !== -1) return idxA - idxB;
            if (idxA !== -1) return -1;
            if (idxB !== -1) return 1;
            
            return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
        });

        // Secondary Subtopic Search Bar (Renders when enabled in Admin Panel or when folder has many items)
        let subSearchHtml = '';
        if (currentPath.length > 0 && isSubtopicSearchEnabledForPath(checkPath, keysArr.length)) {
            let placeholderText = getSubtopicSearchPlaceholder(checkPath, title).replace(/"/g, '&quot;');
            subSearchHtml = `
            <div class="subtopic-search-container">
                <div class="subtopic-search-box">
                    <span class="subtopic-search-icon">🔍</span>
                    <input type="text" id="subtopicSearchInput" class="subtopic-search-input" placeholder="${placeholderText}" oninput="handleSubtopicLiveSearch()" onfocus="handleSubtopicLiveSearch()" onblur="setTimeout(() => { const d = document.getElementById('subtopicSearchDropdown'); if(d) d.style.display='none'; }, 220)">
                    <button type="button" id="subtopicSearchClearBtn" class="subtopic-search-clear" onclick="clearSubtopicLiveSearch()" title="Clear search">✕</button>
                </div>
                <div id="subtopicSearchDropdown" class="subtopic-search-dropdown"></div>
            </div>`;
        }

        h += `<div class="card category-section"><h3 class="section-title">${title}</h3>${subSearchHtml}<div class="category-grid" id="activeSubtopicCategoryGrid">`;

        let colorIdx = 0;
        let usedColors = new Set();
        let usedIcons = new Set();

        for (let key of keysArr) { 
            let fullCheckPath = currentPath.join(" > ") + (currentPath.length > 0 ? " > " : "") + key;
            if (deletedSet.has(fullCheckPath)) continue;
            
            let typeLabel = "";
            const topicType = customTopicTypes[fullCheckPath];
            const typeValue = topicType ? (typeof topicType === 'object' ? topicType.type : topicType) : null;
            const customIcon = topicType ? (typeof topicType === 'object' ? topicType.icon : null) : null;

            if (typeValue === 'mcq') typeLabel = "📝";
            else if (typeValue === 'pdf') typeLabel = "📄";
            else if (typeValue === 'both') typeLabel = "📂";

            let safeKey = key.replace(/'/g, "\\'");
            let rawDisplay = (topicType && topicType.displayName) ? topicType.displayName : key;
            let displayKey = formatCleanTopicTitle(rawDisplay);
            let safeAttrTitle = displayKey.replace(/"/g, '&quot;');
            let fallbackIcon = typeLabel === '📄' ? "📄" : (typeLabel === '📝' ? "📝" : null);

            // Always pass customIcon so manual icons and "NONE" (no icon) are respected!
            let iconData = getAutoTopicTheme(displayKey, customIcon, colorIdx, usedColors, fallbackIcon, usedIcons, fullCheckPath);
            colorIdx++;

            let iconBoxHtml = (iconData.i === "NONE")
                ? ``
                : `<div class="cat-icon">${iconData.i}</div>`;

            h += `<button class="category-tile colored-tile" data-tile-title="${safeAttrTitle}" style="--topic-color:${iconData.c}; --topic-bg:${iconData.bg}; --topic-border:${iconData.border}; --topic-glow:${iconData.glow};" onclick="navigateTo('${safeKey}')">
                    ${iconBoxHtml}
                    <div class="cat-text">${displayKey}</div>
                  </button>`; 
        }
        
        h += `</div></div>`; 
        mc.innerHTML = `<div class="page-transition">${h}</div>`;
        window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch(err) { console.error("Render View Error:", err); }
}

// ==========================================
// PHASE 3.2: SINGLE CLEAN VIEW DISPATCHER (PC / MOBILE-APP / MOBILE-WEB)
// Replaces 4 stacked _renderView wrappers with one explicit, predictable router
// ==========================================
window.McqsViewDispatcher = (function() {
    const registry = {
        home: {
            'pc': null,
            'mobile-app': null,
            'mobile-web': null
        },
        innerFolder: null,
        baseFallback: _renderBaseViewFallback,
        upgradeEndpoint: null,
        dailyAppExclusive: null,
        beforeRender: [],
        afterRender: []
    };

    let lastRenderedMode = null;
    let resizeTimer = null;

    function isStandalonePwa() {
        return document.documentElement.classList.contains('is-standalone-pwa') ||
               window.matchMedia('(display-mode: standalone)').matches ||
               window.matchMedia('(display-mode: fullscreen)').matches ||
               window.navigator.standalone === true ||
               document.referrer.indexOf('android-app://') !== -1;
    }

    function isAdminRoute() {
        if (window.McqsRouter && typeof window.McqsRouter.isAdmin === 'function') {
            return window.McqsRouter.isAdmin();
        }
        const rawHash = decodeURIComponent(window.location.hash.replace(/^#\/?/, '')).trim().toLowerCase();
        return rawHash === 'admin' || rawHash === 'admin-panel' || document.body.classList.contains('admin-mode');
    }

    function getMode() {
        if (isAdminRoute()) return 'pc';
        if (window.innerWidth <= 860) {
            return isStandalonePwa() ? 'mobile-app' : 'mobile-web';
        }
        return 'pc';
    }

    function syncDocumentTheme(modeOverride) {
        const activeMode = modeOverride || getMode();
        const theme = activeMode === 'mobile-web' ? 'light' : 'dark';
        if (document.documentElement.getAttribute('data-theme') !== theme) {
            document.documentElement.setAttribute('data-theme', theme);
        }
        const themeMeta = document.querySelector('meta[name="theme-color"]');
        if (themeMeta) {
            if (!themeMeta.dataset.origColor) {
                themeMeta.dataset.origColor = themeMeta.getAttribute('content') || '#000000';
            }
            themeMeta.setAttribute('content', theme === 'light' ? '#ffffff' : themeMeta.dataset.origColor);
        }
        return theme;
    }

    function isRootHomeRoute() {
        if (window.McqsRouter && typeof window.McqsRouter.isHome === 'function') {
            return window.McqsRouter.isHome();
        }
        const rawHash = decodeURIComponent(window.location.hash.replace(/^#\/?/, '')).trim();
        return (!rawHash || rawHash === 'home') && (!Array.isArray(currentPath) || currentPath.length === 0);
    }

    function register(config) {
        if (!config || typeof config !== 'object') return;
        if (config.home) {
            Object.keys(config.home).forEach(modeKey => {
                if (typeof config.home[modeKey] === 'function') {
                    registry.home[modeKey] = config.home[modeKey];
                }
            });
        }
        if (typeof config.innerFolder === 'function') registry.innerFolder = config.innerFolder;
        if (typeof config.upgradeEndpoint === 'function') registry.upgradeEndpoint = config.upgradeEndpoint;
        if (typeof config.dailyAppExclusive === 'function') registry.dailyAppExclusive = config.dailyAppExclusive;
        if (typeof config.beforeRender === 'function') registry.beforeRender.push(config.beforeRender);
        if (typeof config.afterRender === 'function') registry.afterRender.push(config.afterRender);
    }

    function render() {
        try {
            const mode = getMode();
            syncDocumentTheme(mode);
            const isRootHome = isRootHomeRoute();
            const ctx = { mode, isRootHome, path: Array.isArray(currentPath) ? currentPath : [] };
            lastRenderedMode = mode;

            // 1. Pre-render lifecycle hooks (styles, mode sync, timer cleanup)
            for (const hook of registry.beforeRender) {
                try { hook(ctx); } catch (e) { console.error('View beforeRender error:', e); }
            }

            const bc = document.getElementById('breadcrumb-text');

            // 2. Explicit Mode-Aware Route Dispatch
            if (isRootHome) {
                document.body.classList.add('mcqs-on-root-home');
                document.body.classList.remove('mcqs-on-inner-path', 'mcqs-quiz-screen-active');
                if (bc) bc.innerText = 'Home';

                const homeRenderer = registry.home[mode] || registry.home['pc'] || registry.baseFallback;
                if (typeof homeRenderer === 'function') {
                    homeRenderer(ctx);
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
            } else if (mode === 'mobile-web' && ctx.path[0] === 'Daily Quiz Challenge' && typeof registry.dailyAppExclusive === 'function') {
                document.body.classList.remove('mcqs-on-root-home', 'mcqs-quiz-screen-active', 'mcqs-study-app-active');
                if (bc) bc.innerText = 'Home / Daily Quiz Challenge';
                registry.dailyAppExclusive(ctx);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            } else {
                document.body.classList.remove('mcqs-on-root-home');
                document.body.classList.add('mcqs-on-inner-path');
                if (bc) {
                    bc.innerText = 'Home / ' + (typeof getTopicDisplayTrail === 'function'
                        ? getTopicDisplayTrail(ctx.path, ' / ')
                        : ctx.path.map(s => formatCleanTopicTitle(s)).join(' / '));
                }

                const handledInner = typeof registry.innerFolder === 'function' ? registry.innerFolder(ctx) : false;
                if (handledInner) {
                    document.body.classList.remove('mcqs-quiz-screen-active');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                } else {
                    if (typeof registry.baseFallback === 'function') registry.baseFallback(ctx);
                    if (typeof registry.upgradeEndpoint === 'function') registry.upgradeEndpoint(ctx);
                }
            }

            // 3. Post-render lifecycle hooks (nav bars, dock, anti-cheat state)
            for (const hook of registry.afterRender) {
                try { hook(ctx); } catch (e) { console.error('View afterRender error:', e); }
            }
        } catch (err) {
            console.error('McqsViewDispatcher render error:', err);
        }
    }

    // Single centralized resize watcher: cleanly switches shell only when crossing pc <-> mobile-web <-> mobile-app
    if (!window._mcqsDispatcherResizeBound) {
        window._mcqsDispatcherResizeBound = true;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                const nextMode = getMode();
                if (lastRenderedMode && nextMode !== lastRenderedMode) {
                    const rType = window.McqsRouter ? window.McqsRouter.getRoute().type : 'home';
                    const isViewRoute = rType === 'home' || rType === 'path';
                    if (isViewRoute) {
                        render();
                    } else {
                        const ctx = { mode: nextMode, isRootHome: false, path: Array.isArray(currentPath) ? currentPath : [] };
                        lastRenderedMode = nextMode;
                        for (const hook of registry.beforeRender) {
                            try { hook(ctx); } catch (e) {}
                        }
                        for (const hook of registry.afterRender) {
                            try { hook(ctx); } catch (e) {}
                        }
                    }
                }
            }, 180);
        }, { passive: true });
    }

    window.addEventListener('hashchange', () => syncDocumentTheme());
    window.addEventListener('popstate', () => syncDocumentTheme());
    window.addEventListener('mcqs:routechange', () => syncDocumentTheme());
    syncDocumentTheme();

    return {
        isStandalonePwa,
        getMode,
        syncDocumentTheme,
        isRootHomeRoute,
        register,
        render
    };
})();

function _renderView() {
    return window.McqsViewDispatcher.render();
}

// ==========================================
// 6. SCALED TRACK PROGRESS & LEADERBOARDS
// ==========================================
function getDailyQuizCycleInfo(nowDate = new Date()) {
    const now = nowDate instanceof Date ? nowDate : new Date(nowDate);
    // New Daily Quiz unlocks at 12:01 AM local time (subtract 1 minute so 00:00:00–00:00:59 stays in previous day's cycle)
    const shifted = new Date(now.getTime() - 60000);
    const y = shifted.getFullYear();
    const m = String(shifted.getMonth() + 1).padStart(2, '0');
    const d = String(shifted.getDate()).padStart(2, '0');
    const cycleDate = `${y}-${m}-${d}`;

    // Next unlock is 12:01:00 AM the morning after cycleDate
    const nextUnlock = new Date(shifted.getFullYear(), shifted.getMonth(), shifted.getDate() + 1, 0, 1, 0, 0);
    const msRemaining = Math.max(0, nextUnlock.getTime() - now.getTime());
    return { cycleDate, nextUnlock, msRemaining };
}

function getDailyQuizLocalStoreKey() {
    const activeUser = (typeof currentUser !== 'undefined' && currentUser) || window.currentUser || null;
    return activeUser ? ('mcq_daily_state_v2_' + activeUser.uid) : 'mcq_daily_state_v2_guest';
}

function readDailyQuizLocalState(safePath) {
    try {
        const all = JSON.parse(localStorage.getItem(getDailyQuizLocalStoreKey()) || '{}');
        return all[safePath] || null;
    } catch (e) {
        return null;
    }
}

function writeDailyQuizLocalState(safePath, stateObj) {
    try {
        const key = getDailyQuizLocalStoreKey();
        const all = JSON.parse(localStorage.getItem(key) || '{}');
        if (stateObj === null) delete all[safePath];
        else all[safePath] = stateObj;
        localStorage.setItem(key, JSON.stringify(all));
    } catch (e) {}
}

function isDailyQuizDoneTodayLocally(safePath) {
    const localRec = readDailyQuizLocalState(safePath);
    if (!localRec || !localRec.lastCompletedCycle) return false;
    return localRec.lastCompletedCycle === getDailyQuizCycleInfo().cycleDate;
}

async function getDailyQuizState(safePath) {
    const localRec = readDailyQuizLocalState(safePath) || {};
    let cloudRec = {};
    const activeUser = (typeof currentUser !== 'undefined' && currentUser) || window.currentUser || null;

    if (activeUser) {
        try {
            const subDoc = await db.collection("users").doc(activeUser.uid).collection("progress").doc(encodeURIComponent(safePath)).get();
            if (subDoc.exists && subDoc.data()) {
                cloudRec = subDoc.data();
            }
        } catch (e) {}
    }

    // Legacy fallback: treat pre-update attemptedIds as correctIds only if correctIds wasn't tracked yet
    const legacyCorrect = (!Array.isArray(cloudRec.correctIds) && Array.isArray(cloudRec.attemptedIds))
        ? cloudRec.attemptedIds
        : [];

    const correctSet = new Set([
        ...(Array.isArray(localRec.correctIds) ? localRec.correctIds : []),
        ...(Array.isArray(cloudRec.correctIds) ? cloudRec.correctIds : legacyCorrect)
    ]);
    const wrongSet = new Set([
        ...(Array.isArray(localRec.wrongIds) ? localRec.wrongIds : []),
        ...(Array.isArray(cloudRec.wrongIds) ? cloudRec.wrongIds : [])
    ]);
    const skippedSet = new Set([
        ...(Array.isArray(localRec.skippedIds) ? localRec.skippedIds : []),
        ...(Array.isArray(cloudRec.skippedIds) ? cloudRec.skippedIds : [])
    ]);

    // Mastered (correct) questions take priority over wrong/skipped
    correctSet.forEach(id => { wrongSet.delete(id); skippedSet.delete(id); });
    wrongSet.forEach(id => { skippedSet.delete(id); });

    // Pick the newer completion cycle between local and cloud
    const localComp = localRec.lastCompletedCycle || '';
    const cloudComp = cloudRec.lastCompletedCycle || '';
    const lastCompletedCycle = cloudComp >= localComp ? cloudComp : localComp;
    const lastCompletedSummary = (cloudComp >= localComp && cloudRec.lastCompletedSummary)
        ? cloudRec.lastCompletedSummary
        : (localRec.lastCompletedSummary || cloudRec.lastCompletedSummary || null);

    // Same-day assigned 20-question set (prevents re-rolling on the same day before finishing)
    const todayCycle = getDailyQuizCycleInfo().cycleDate;
    let assignedCycle = '';
    let assignedIds = [];
    if (cloudRec.assignedCycle === todayCycle && Array.isArray(cloudRec.assignedIds) && cloudRec.assignedIds.length > 0) {
        assignedCycle = todayCycle;
        assignedIds = cloudRec.assignedIds;
    } else if (localRec.assignedCycle === todayCycle && Array.isArray(localRec.assignedIds) && localRec.assignedIds.length > 0) {
        assignedCycle = todayCycle;
        assignedIds = localRec.assignedIds;
    }

    const merged = {
        correctIds: Array.from(correctSet),
        wrongIds: Array.from(wrongSet),
        skippedIds: Array.from(skippedSet),
        lastCompletedCycle,
        lastCompletedSummary,
        assignedCycle,
        assignedIds
    };
    writeDailyQuizLocalState(safePath, merged);
    return merged;
}

async function saveDailyQuizState(safePath, statePatch) {
    const current = readDailyQuizLocalState(safePath) || {};
    const updated = { ...current, ...statePatch };
    writeDailyQuizLocalState(safePath, updated);

    const activeUser = (typeof currentUser !== 'undefined' && currentUser) || window.currentUser || null;
    if (activeUser) {
        try {
            await db.collection("users").doc(activeUser.uid).collection("progress").doc(encodeURIComponent(safePath)).set({
                path: safePath,
                ...updated,
                attemptedIds: Array.isArray(updated.correctIds) ? updated.correctIds : [],
                lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
        } catch (e) {}
    }
    return updated;
}

async function getAttemptedIdsForPath(safePath) {
    let docKey = encodeURIComponent(safePath);
    let activeUser = (typeof currentUser !== 'undefined' && currentUser) || window.currentUser || null;
    let localStorageKey = activeUser ? ('mcq_progress_' + activeUser.uid) : 'mcq_progress';
    let localProg = {};
    try { localProg = JSON.parse(localStorage.getItem(localStorageKey) || '{}'); } catch (e) {}
    let mergedSet = new Set(Array.isArray(localProg[safePath]) ? localProg[safePath] : []);

    if (activeUser) {
        try {
            const subDoc = await db.collection("users").doc(activeUser.uid).collection("progress").doc(docKey).get();
            if (subDoc.exists && Array.isArray(subDoc.data().attemptedIds)) {
                subDoc.data().attemptedIds.forEach(id => mergedSet.add(id));
            }
        } catch (e) {}
    }
    return Array.from(mergedSet);
}

async function saveAttemptedIdsForPath(safePath, newAttemptedIds) {
    if (!newAttemptedIds || newAttemptedIds.length === 0) return;
    let docKey = encodeURIComponent(safePath);
    let activeUser = (typeof currentUser !== 'undefined' && currentUser) || window.currentUser || null;
    let localStorageKey = activeUser ? ('mcq_progress_' + activeUser.uid) : 'mcq_progress';

    try {
        let localProg = JSON.parse(localStorage.getItem(localStorageKey) || '{}');
        localProg[safePath] = Array.from(new Set([...(localProg[safePath] || []), ...newAttemptedIds]));
        localStorage.setItem(localStorageKey, JSON.stringify(localProg));
    } catch (e) {}

    if (activeUser) {
        try {
            await db.collection("users").doc(activeUser.uid).collection("progress").doc(docKey).set({
                path: safePath,
                attemptedIds: firebase.firestore.FieldValue.arrayUnion(...newAttemptedIds),
                lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
        } catch (e) {}
    }
}

async function resetProgress(safePath) {
    if (!confirm("Are you sure you want to reset your progress for this section?")) return;
    let docKey = encodeURIComponent(safePath);
    let activeUser = (typeof currentUser !== 'undefined' && currentUser) || window.currentUser || null;
    let localStorageKey = activeUser ? ('mcq_progress_' + activeUser.uid) : 'mcq_progress';

    try {
        let localProg = JSON.parse(localStorage.getItem(localStorageKey) || '{}');
        delete localProg[safePath];
        localStorage.setItem(localStorageKey, JSON.stringify(localProg));
    } catch (e) {}

    writeDailyQuizLocalState(safePath, null);

    if (activeUser) {
        try { await db.collection("users").doc(activeUser.uid).collection("progress").doc(docKey).delete(); } catch (e) {}
    }
    showNotification("🔄 Progress reset for this section!");
    if (typeof _initiateQuizEngine === 'function') _initiateQuizEngine();
}

function _renderProgressSelection() {
    if (!currentUser) {
        document.getElementById('dynamic-content').innerHTML = `<div class="card page-transition" style="text-align:center;"><h2>⚠ Sign In Required</h2><p style="color:var(--text-muted); margin-bottom:20px;">Please sign in to view your personalized exam analytics.</p><button class="btn-exam btn-yellow-glow" onclick="showAuthModal()" style="background:var(--primary-yellow) !important; color:#000 !important; border:none;">Sign In</button></div>`;
        return;
    }
    document.getElementById('breadcrumb-text').innerText = "Home / Profile / Track Progress";
    
    let rootKeys = Object.keys(appData).filter(k => k !== "Daily Quiz Challenge");
    let optionsHtml = '';
    let usedColors = new Set();
    let usedIcons = new Set();
    
    rootKeys.forEach((k, idx) => {
        let cleanKey = formatCleanTopicTitle(k);
        const topicType = customTopicTypes[k];
        const customIcon = topicType ? (typeof topicType === 'object' ? topicType.icon : null) : null;
        let iconData = getAutoTopicTheme(cleanKey, customIcon, idx, usedColors, "📊", usedIcons, k);
        optionsHtml += `
        <button class="category-tile colored-tile" style="--topic-color:${iconData.c}; --topic-bg:${iconData.bg}; --topic-border:${iconData.border}; --topic-glow:${iconData.glow};" onclick="window.location.hash='#/progress/${encodeURIComponent(k)}'">
            <div class="cat-icon">${iconData.i}</div>
            <div class="cat-text">${cleanKey} Analytics</div>
        </button>`;
    });

    document.getElementById('dynamic-content').innerHTML = `
        <div class="card page-transition" style="padding: 30px 20px;">
            <h2 class="section-title" style="justify-content:center;">📊 Select Analytics Dashboard</h2>
            <p style="color:var(--text-muted); margin-bottom:25px; font-size:14px; text-align:center;">Choose an exam category to view your detailed performance metrics and weak spots.</p>
            <div class="category-grid">
                ${optionsHtml}
            </div>
        </div>
    `;
}

async function _renderProgressDashboard(category) {
    if (!currentUser) { _renderProgressSelection(); return; }
    
    let displayCategory = formatCleanTopicTitle(category);
    document.getElementById('breadcrumb-text').innerText = `Home / Profile / Progress / ${displayCategory}`;
    const mc = document.getElementById('dynamic-content'); 
    mc.innerHTML = `<div class="card page-transition"><h2>📊 Compiling Diagnostics...</h2></div>`;
    
    try {
        const snap = await db.collection("leaderboards").where("userId", "==", currentUser.uid).get();
        let validDocs = [];
        let tempDocs = [];
        
        snap.forEach(doc => { tempDocs.push(doc.data()); });

        tempDocs.sort((a, b) => {
            let tA = a.timestamp ? a.timestamp.toMillis() : 0;
            let tB = b.timestamp ? b.timestamp.toMillis() : 0;
            return tA - tB;
        });

        tempDocs.forEach(d => {
            if (d.examCategory === category || (d.quizPath && (d.quizPath.startsWith(category) || d.quizPath.startsWith("Daily Quiz Challenge > " + category)))) {
                validDocs.push(d);
            }
        });

        if (validDocs.length === 0) {
            mc.innerHTML = `<div class="card page-transition" style="text-align:center;"><h2>No Data Available</h2><p style="color:var(--text-muted); font-size:14px;">You haven't completed any quizzes in the ${displayCategory} category yet.</p></div>`;
            return;
        }

        let totalScore = 0; let totalQuestions = 0; let correctCount = 0; let wrongCount = 0;
        let aggregatedSubs = {}; let accuracyTrend = [];
        let totalAvgTimeC = 0; let countC = 0;
        let totalAvgTimeW = 0; let countW = 0;

        validDocs.forEach(d => {
            totalScore += (d.score || 0); 
            let qAttempted = d.attemptedQuestions !== undefined ? d.attemptedQuestions : ((d.correctCount || 0) + (d.wrongCount || 0));
            totalQuestions += qAttempted;
            
            let c = d.correctCount !== undefined ? d.correctCount : Math.round(((d.accuracy||0)/100) * qAttempted);
            let w = d.wrongCount !== undefined ? d.wrongCount : (qAttempted - c);
            
            correctCount += c;
            wrongCount += w;
            accuracyTrend.push(d.accuracy || 0);
            
            if (d.avgTimeCorrect) { totalAvgTimeC += d.avgTimeCorrect; countC++; }
            if (d.avgTimeWrong) { totalAvgTimeW += d.avgTimeWrong; countW++; }
            
            if (d.subjectBreakdown) {
                for(let s in d.subjectBreakdown) {
                    let cleanS = formatCleanTopicTitle(s);
                    if(!aggregatedSubs[cleanS]) aggregatedSubs[cleanS] = { attempts: 0, correct: 0 };
                    aggregatedSubs[cleanS].attempts += d.subjectBreakdown[s].attempts;
                    aggregatedSubs[cleanS].correct += d.subjectBreakdown[s].correct;
                }
            }
        });

        let overallAccuracy = (correctCount + wrongCount) > 0 ? Math.round((correctCount / (correctCount + wrongCount)) * 100) : 0;
        let recentTrend = accuracyTrend.slice(-10);
        let finalAvgTimeC = countC > 0 ? Math.round(totalAvgTimeC / countC) : 0;
        let finalAvgTimeW = countW > 0 ? Math.round(totalAvgTimeW / countW) : 0;

        let subjectHtml = '';
        let weakSubjects = [];
        let validSubjectsCount = 0;

        Object.keys(aggregatedSubs).sort().forEach(subj => {
            let sData = aggregatedSubs[subj];
            if(sData.attempts > 0) {
                validSubjectsCount++;
                let acc = Math.round((sData.correct / sData.attempts) * 100);
                let color = acc >= 70 ? 'var(--correct-green)' : (acc >= 50 ? 'var(--primary-yellow)' : 'var(--wrong-red)');
                
                if (acc < 50) weakSubjects.push(`${subj} (${acc}%)`);

                subjectHtml += `
                    <div style="margin-bottom:15px;">
                        <div style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:5px; font-weight:bold;">
                            <span style="color:var(--text-light);">${subj}</span>
                            <span style="color:${color};">${acc}% <span style="color:#666; font-size:10px; font-weight:normal;">(${sData.correct}/${sData.attempts})</span></span>
                        </div>
                        <div style="width:100%; background:#333; height:8px; border-radius:4px; overflow:hidden;">
                            <div style="width:${acc}%; background:${color}; height:100%; border-radius:4px;"></div>
                        </div>
                    </div>
                `;
            }
        });

        if (validSubjectsCount === 0) subjectHtml = `<p style="color:var(--text-muted); font-size:13px;">Detailed subject analytics generate for new quizzes.</p>`;
        
        let weakSpotsText = weakSubjects.length > 0 ? weakSubjects.join(' • ') : "<span style='color:var(--correct-green);'>✅ Excellent! All subjects are >50% accuracy. Keep it up!</span>";

        mc.innerHTML = `
        <div class="card page-transition" style="padding: 20px 15px;">
            <h2 class="section-title" style="margin-top:0; margin-bottom:15px; font-size:22px;">${displayCategory} Performance</h2>
            
            <div style="display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-bottom: 15px;">
                <div style="flex:1; min-width: 100px; max-width: 150px; background:#0d1527; padding: 15px 10px; border-radius: 8px; text-align:center; border:1px solid var(--border-color);">
                    <div style="font-size: 24px; color: white; font-weight: bold;">${totalQuestions}</div>
                    <div style="color: var(--text-muted); font-size: 11px; text-transform:uppercase; margin-top:4px;">Attempted</div>
                </div>
                <div style="flex:1; min-width: 100px; max-width: 150px; background:#0d1527; padding: 15px 10px; border-radius: 8px; text-align:center; border:1px solid var(--correct-green);">
                    <div style="font-size: 24px; color: var(--correct-green); font-weight: bold;">${correctCount}</div>
                    <div style="color: var(--text-muted); font-size: 11px; text-transform:uppercase; margin-top:4px;">Right</div>
                </div>
                <div style="flex:1; min-width: 100px; max-width: 150px; background:#0d1527; padding: 15px 10px; border-radius: 8px; text-align:center; border:1px solid var(--wrong-red);">
                    <div style="font-size: 24px; color: var(--wrong-red); font-weight: bold;">${wrongCount}</div>
                    <div style="color: var(--text-muted); font-size: 11px; text-transform:uppercase; margin-top:4px;">Wrong</div>
                </div>
                <div style="flex:1; min-width: 100px; max-width: 150px; background:#0d1527; padding: 15px 10px; border-radius: 8px; text-align:center; border:1px solid var(--primary-yellow);">
                    <div style="font-size: 24px; color: var(--primary-yellow); font-weight: bold;">${totalScore}</div>
                    <div style="color: var(--text-muted); font-size: 11px; text-transform:uppercase; margin-top:4px;">Overall Mark</div>
                </div>
                <div style="flex:1; min-width: 100px; max-width: 150px; background:#0d1527; padding: 15px 10px; border-radius: 8px; text-align:center; border:1px solid var(--border-color);">
                    <div style="font-size: 24px; color: white; font-weight: bold;">${overallAccuracy}%</div>
                    <div style="color: var(--text-muted); font-size: 11px; text-transform:uppercase; margin-top:4px;">Accuracy</div>
                </div>
            </div>

            <div style="background:rgba(239, 68, 68, 0.05); border-left:3px solid var(--wrong-red); padding:12px; border-radius:4px; margin-bottom:20px;">
                <div style="color:var(--wrong-red); font-size:11px; font-weight:bold; margin-bottom:5px; text-transform:uppercase;">Needs Improvement</div>
                <div style="font-size:13px; color:#d1d5db; line-height:1.4;">${weakSpotsText}</div>
            </div>
            
            <div style="background:#090e1a; border:1px solid var(--border-color); padding:15px; border-radius:6px; margin-bottom: 20px;">
                <h3 style="margin-top:0; color:white; border-bottom:1px solid #1a2744; padding-bottom:8px; margin-bottom:15px; font-size:15px;">⏱️ Time to Accuracy Insights</h3>
                <div style="display:flex; gap:15px; flex-wrap:wrap;">
                    <div style="flex:1; background:rgba(16, 185, 129, 0.1); border:1px solid var(--correct-green); padding:15px; border-radius:6px; text-align:center;">
                        <div style="font-size:24px; color:var(--correct-green); font-weight:bold;">${finalAvgTimeC}s</div>
                        <div style="color:var(--text-muted); font-size:12px; margin-top:5px;">Avg Time on Correct Answers</div>
                    </div>
                    <div style="flex:1; background:rgba(239, 68, 68, 0.1); border:1px solid var(--wrong-red); padding:15px; border-radius:6px; text-align:center;">
                        <div style="font-size:24px; color:var(--wrong-red); font-weight:bold;">${finalAvgTimeW}s</div>
                        <div style="color:var(--text-muted); font-size:12px; margin-top:5px;">Avg Time on Wrong Answers</div>
                    </div>
                </div>
            </div>

            <div style="display:flex; gap:15px; flex-wrap:wrap;">
                <div style="flex:1; min-width:280px; background:#090e1a; border:1px solid var(--border-color); padding:15px; border-radius:6px;">
                    <h3 style="margin-top:0; color:white; border-bottom:1px solid #1a2744; padding-bottom:8px; margin-bottom:15px; font-size:15px;">Subject-Wise Mastery</h3>
                    ${subjectHtml}
                </div>

                <div style="flex:1; min-width:280px; background:#090e1a; border:1px solid var(--border-color); padding:15px; border-radius:6px;">
                    <h3 style="margin-top:0; color:white; border-bottom:1px solid #1a2744; padding-bottom:8px; margin-bottom:15px; font-size:15px;">Accuracy Trajectory</h3>
                    <canvas id="accuracyChart" style="width:100%; height:160px;"></canvas>
                </div>
            </div>
        </div>`;

        setTimeout(() => drawAccuracyChart(recentTrend), 50);

    } catch(e) { mc.innerHTML = `<div class="card"><p>Error: ${e.message}</p></div>`; }
}

function drawAccuracyChart(dataPoints) {
    const canvas = document.getElementById('accuracyChart');
    if(!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width = canvas.parentElement.clientWidth;
    const h = canvas.height = 160;
    
    ctx.clearRect(0,0,w,h);
    if(dataPoints.length === 0) return;
    
    const padding = 20; const maxVal = 100;
    const stepX = (w - padding*2) / Math.max(1, dataPoints.length - 1);
    
    ctx.strokeStyle = '#1a2744'; ctx.lineWidth = 1;
    [0, 25, 50, 75, 100].forEach(val => {
        let y = h - padding - (val/maxVal)*(h - padding*2);
        ctx.beginPath(); ctx.moveTo(padding, y); ctx.lineTo(w-padding, y); ctx.stroke();
        ctx.fillStyle = '#8492a6'; ctx.font = '10px sans-serif'; ctx.fillText(val+'%', 0, y+3);
    });
    
    if(dataPoints.length > 1) {
        ctx.strokeStyle = '#fdb813'; ctx.lineWidth = 2; ctx.beginPath();
        dataPoints.forEach((val, i) => {
            let x = padding + i*stepX; let y = h - padding - (val/maxVal)*(h - padding*2);
            if(i===0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.stroke();
    }
    
    ctx.fillStyle = '#10b981';
    dataPoints.forEach((val, i) => {
        let x = padding + i*stepX; let y = h - padding - (val/maxVal)*(h - padding*2);
        ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI*2); ctx.fill();
    });
}

function _renderLeaderboardOptions() { 
    document.getElementById('breadcrumb-text').innerText = "Home / Leaderboard"; 
    const mc = document.getElementById('dynamic-content');

    if (!currentUser) {
        mc.innerHTML = `
        <div class="card page-transition" style="text-align:center; padding: 45px 20px; max-width: 520px; margin: 0 auto;">
            <div style="font-size: 42px; margin-bottom: 12px;">🔒</div>
            <h2 class="section-title" style="justify-content:center;">Sign In Required</h2>
            <p style="color:var(--text-muted); font-size:14px; line-height:1.6; margin-bottom: 25px;">
                Only signed-in students with at least <b>100 MCQs attempted</b> in their respective exam category can view official Leaderboard rankings.
            </p>
            <button class="btn-exam btn-yellow-glow" onclick="showAuthModal()" style="background:var(--primary-yellow) !important; color:#000 !important; border:none; padding:12px 24px; font-size:14px;">Sign In with Google</button>
        </div>`;
        return;
    }
    
    let rootKeys = Object.keys(appData).filter(k => k !== "Daily Quiz Challenge");
    let optionsHtml = '';
    let usedColors = new Set();
    let usedIcons = new Set();
    
    rootKeys.forEach((k, idx) => {
        let cleanKey = formatCleanTopicTitle(k);
        const topicType = customTopicTypes[k];
        const customIcon = topicType ? (typeof topicType === 'object' ? topicType.icon : null) : null;
        let smartData = getAutoTopicTheme(cleanKey, customIcon, idx, usedColors, "🥇", usedIcons, k);

        optionsHtml += `<button class="category-tile colored-tile" style="--topic-color:${smartData.c}; --topic-bg:${smartData.bg}; --topic-border:${smartData.border}; --topic-glow:${smartData.glow};" onclick="window.location.hash='#/board/${encodeURIComponent(k)}'">
            <div class="cat-icon">${smartData.i}</div>
            <div class="cat-text">${cleanKey} Leaderboard</div>
        </button>`;
    });
    
    mc.innerHTML = `
        <div class="card page-transition">
            <h2 class="section-title">🏆 Global Leaderboards</h2>
            <p style="color:var(--text-muted); margin-bottom: 20px;">Select a category to view top performers.</p>
            <div style="background: rgba(253, 184, 19, 0.08); border-left: 4px solid var(--primary-yellow); padding: 12px 15px; margin-bottom: 25px; border-radius: 4px;">
                <span style="color: var(--primary-yellow); font-weight: bold;">🎯 ELIGIBILITY RULE:</span>
                <span style="color: #d1d5db; font-size: 13px;"> You must be signed in and complete a minimum of <b>100 MCQs</b> in a category to unlock your rank on that Leaderboard.</span>
            </div>
            <div class="category-grid">
                ${optionsHtml}
            </div>
        </div>`; 
}

async function fetchLiveLeaderboard(category) {
    const mc = document.getElementById('dynamic-content');
    let cleanCategory = formatCleanTopicTitle(category);
    document.getElementById('breadcrumb-text').innerText = `Home / Leaderboard / ${cleanCategory}`;

    if (!currentUser) {
        _renderLeaderboardOptions();
        return;
    }

    mc.innerHTML = window.McqsSkeleton
        ? window.McqsSkeleton.leaderboard(cleanCategory + ' Leaderboard')
        : `<div class="card page-transition" style="text-align:center; padding:40px;"><h2 class="section-title" style="justify-content:center;">Loading ${cleanCategory} Ranks...</h2></div>`;

    try {
        const CACHE_KEY = `mcqs_lb_cache_v2_${category}`;
        const CACHE_TTL = 5 * 60 * 1000; // 5 minutes
        let allProfiles = null;
        let myProfile = null;

        // 1. Check 5-minute session cache first (0 Firestore reads on repeat tab visits)
        try {
            const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
            if (cached && cached.savedAt && (Date.now() - cached.savedAt) < CACHE_TTL && Array.isArray(cached.profiles)) {
                allProfiles = cached.profiles;
                myProfile = cached.myProfile || allProfiles.find(u => u.userId === currentUser.uid) || null;
            }
        } catch (e) {}

        // 2. Query pre-aggregated leaderboard_profiles (1 read for self + max 50 reads for top performers)
        if (!allProfiles) {
            const myDocId = `${encodeURIComponent(category)}__${currentUser.uid}`;
            try {
                const myDocSnap = await db.collection('leaderboard_profiles').doc(myDocId).get();
                if (myDocSnap.exists && myDocSnap.data()) {
                    myProfile = myDocSnap.data();
                }
            } catch (e) {}

            let snap;
            try {
                snap = await db.collection('leaderboard_profiles')
                    .where('examCategory', '==', category)
                    .orderBy('totalScore', 'desc')
                    .limit(50)
                    .get();
            } catch (idxErr) {
                // Graceful fallback while composite index is building in Firebase Console
                console.warn('Leaderboard index building, using fallback query:', idxErr.message);
                snap = await db.collection('leaderboard_profiles')
                    .where('examCategory', '==', category)
                    .limit(120)
                    .get();
            }

            allProfiles = [];
            snap.forEach(doc => {
                const d = doc.data();
                if (!d.userId) return;
                const totalAttempted = Number(d.totalAttempted) || 0;
                const totalCorrect = Number(d.totalCorrect) || 0;
                const profileObj = {
                    userId: d.userId,
                    userName: d.userName || 'Student',
                    totalScore: Number(d.totalScore) || 0,
                    totalAttempted,
                    totalCorrect,
                    quizzesPlayed: Number(d.totalQuizzes) || 1,
                    overallAccuracy: totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0
                };
                allProfiles.push(profileObj);
                if (d.userId === currentUser.uid) myProfile = profileObj;
            });

            try {
                sessionStorage.setItem(CACHE_KEY, JSON.stringify({ profiles: allProfiles, myProfile, savedAt: Date.now() }));
            } catch (e) {}
        }

        const myAttempted = Number(myProfile?.totalAttempted) || 0;

        if (myAttempted < 100) {
            let remaining = Math.max(0, 100 - myAttempted);
            let pct = Math.min(100, Math.round((myAttempted / 100) * 100));
            let safeCat = category.replace(/'/g, "\\'");

            mc.innerHTML = `
            <div class="card page-transition" style="text-align:center; padding: 40px 24px; max-width: 560px; margin: 0 auto;">
                <div style="font-size: 44px; margin-bottom: 10px;">🔒</div>
                <h2 class="section-title" style="justify-content:center;">${cleanCategory} Leaderboard Locked</h2>
                <p style="color:var(--text-muted); font-size:14px; line-height:1.6; margin-bottom: 22px;">
                    To view your rank on the <b>${cleanCategory}</b> Leaderboard, you must attempt at least <b>100 MCQs</b> in this category.
                </p>
                <div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:12px; padding:18px; margin-bottom:24px; text-align:left;">
                    <div style="display:flex; justify-content:space-between; font-size:13px; font-weight:700; margin-bottom:8px;">
                        <span style="color:var(--text-primary);">Your Progress (${cleanCategory})</span>
                        <span style="color:var(--status-warning);">${myAttempted} / 100 MCQs</span>
                    </div>
                    <div style="width:100%; background:var(--bg-track); height:10px; border-radius:5px; overflow:hidden;">
                        <div style="width:${pct}%; background:linear-gradient(90deg, var(--primary-yellow), var(--status-success)); height:100%; transition:width 0.3s;"></div>
                    </div>
                    <div style="font-size:12px; color:var(--text-muted); margin-top:8px;">
                        Attempt <b>${remaining} more MCQ${remaining === 1 ? '' : 's'}</b> in ${cleanCategory} to unlock your official rank!
                    </div>
                </div>
                <button class="btn-exam btn-yellow-glow" onclick="jumpToSection(['${safeCat}'])" style="background:var(--primary-yellow) !important; color:#000 !important; border:none; padding:12px 24px; font-size:14px;">Practice ${cleanCategory} Now 🚀</button>
            </div>`;
            return;
        }

        let qualifiedRankings = allProfiles
            .filter(u => u.totalAttempted >= 100)
            .sort((a, b) => (b.totalScore - a.totalScore) || (b.overallAccuracy - a.overallAccuracy));

        let myRankIndex = qualifiedRankings.findIndex(u => u.userId === currentUser.uid);
        let myRankLabel = myRankIndex >= 0 ? `#${myRankIndex + 1}` : 'Top 50+';
        let topRankings = qualifiedRankings.slice(0, 20);

        let rowsHtml = topRankings.map((r, idx) => {
            let rankBadge = idx === 0 ? "🥇" : (idx === 1 ? "🥈" : (idx === 2 ? "🥉" : `#${idx + 1}`));
            let isMe = r.userId === currentUser.uid;
            let rowBg = isMe ? "var(--accent-soft)" : "var(--bg-elevated)";
            let rowBorder = isMe ? "var(--accent-primary)" : "var(--border-subtle)";

            return `
            <div style="display:flex; align-items:center; justify-content:space-between; background:${rowBg}; border:1px solid ${rowBorder}; padding:14px 18px; border-radius:10px; margin-bottom:10px; gap:10px;">
                <div style="display:flex; align-items:center; gap:14px;">
                    <span style="font-size:18px; font-weight:800; min-width:32px; text-align:center; color:var(--status-warning);">${rankBadge}</span>
                    <div>
                        <div style="font-weight:700; color:var(--text-primary); font-size:15px;">${window.escapeHtml(r.userName)} ${isMe ? '<span style="font-size:11px; color:var(--accent-primary);">(You)</span>' : ''}</div>
                        <div style="font-size:11px; color:var(--text-secondary);">${r.totalAttempted} MCQs • ${r.quizzesPlayed} Quiz${r.quizzesPlayed > 1 ? 'zes' : ''} • Accuracy: ${r.overallAccuracy}%</div>
                    </div>
                </div>
                <div style="text-align:right;">
                    <div style="font-size:18px; font-weight:800; color:var(--status-success);">${r.totalScore} pts</div>
                    <div style="font-size:11px; color:var(--text-secondary);">${r.overallAccuracy}% Acc</div>
                </div>
            </div>`;
        }).join('');

        mc.innerHTML = `
        <div class="card page-transition">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:15px;">
                <h2 class="section-title" style="margin:0;">🏆 ${cleanCategory} Top Performers</h2>
                <span class="badge-path">Your Rank: ${myRankLabel} (${myAttempted} MCQs Attempted)</span>
            </div>
            <p style="color:var(--text-muted); font-size:13px; margin-bottom:20px;">Ranked by cumulative score among students with 100+ attempted MCQs in ${cleanCategory}.</p>
            <div>${rowsHtml}</div>
        </div>`;
    } catch (e) {
        mc.innerHTML = `<div class="card"><h2 class="section-title">Error</h2><p style="color:var(--wrong-red);">${window.escapeHtml ? window.escapeHtml(e.message) : e.message}</p></div>`;
    }
}
// ==========================================
// CUSTOM PRACTICE ENGINE
// ==========================================
let cwPath = "";
let cwSelectedSubjects = [];
let cwSelectedChapters = [];
let cwSubjectCatalog = [];
let cwAvailableChaptersCache = [];
let cwDiff = "Mixed";
let cwLimit = 25;

const CW_DIFFICULTY_FOLDERS = new Set(["easy", "medium", "hard", "mixed"]);
function isCwDifficultyFolder(name) {
    let clean = formatCleanTopicTitle(name).toLowerCase();
    return CW_DIFFICULTY_FOLDERS.has(clean);
}

function isExcludedSubjectOrPdfFolder(fullKey, name) {
    let tObj = customTopicTypes[fullKey];
    let tVal = tObj ? (typeof tObj === 'object' ? tObj.type : tObj) : null;
    if (tVal === 'pdf') return true;

    let lower = formatCleanTopicTitle(name).toLowerCase();
    const nonSubjectKeywords = [
        "practice paper", "sample paper", "model paper", "question paper", "paper",
        "ncert", "book", "pyq", "previous", "mock", "pdf", "note", "material", "syllabus"
    ];
    return nonSubjectKeywords.some(k => lower.includes(k));
}

function cwStep1() {
    document.body.classList.add('hide-ai-btn');
    document.body.classList.add('hide-bottom-bar');

    const mc = document.getElementById('dynamic-content');
    document.getElementById('breadcrumb-text').innerText = "Home / Custom Practice";
    let excludedSet = new Set((window.customPracticeConfig && Array.isArray(window.customPracticeConfig.excludedExams)) ? window.customPracticeConfig.excludedExams : []);
    let deletedSet = new Set((topicOverrides && topicOverrides.deletedPaths) || []);
    let rootKeys = Object.keys(appData).filter(k => k !== "Daily Quiz Challenge" && !excludedSet.has(k) && !deletedSet.has(k));
    let usedColors = new Set();
    let usedIcons = new Set();
    
    let html = `
    <div class="card page-transition cw-wide-card">
        <h2 class="section-title" style="margin-bottom: 12px; color:var(--primary-yellow); justify-content:center; font-size:20px;">⚙️ Custom Practice Setup</h2>
        <p style="color:var(--text-muted); margin-bottom: 28px; text-align:center; font-size:14px;">Step 1: Select your target examination category</p>
        
        <div class="cw-exam-grid">`;
        
        rootKeys.forEach((k, idx) => {
            let cleanKey = formatCleanTopicTitle(k);
            let safeKey = k.replace(/'/g, "\\'");
            const topicType = customTopicTypes[k];
            const customIcon = topicType ? (typeof topicType === 'object' ? topicType.icon : null) : null;
            let smartData = getAutoTopicTheme(cleanKey, customIcon, idx, usedColors, "📁", usedIcons, k);
            let iconHtml = smartData.i === "NONE" ? '' : `<div class="cat-icon">${smartData.i}</div>`;

            html += `
            <button class="category-tile colored-tile" style="width:100%; --topic-color:${smartData.c}; --topic-bg:${smartData.bg}; --topic-border:${smartData.border}; --topic-glow:${smartData.glow};" onclick="cwSetPath('${safeKey}')">
                ${iconHtml}
                <div class="cat-text">${cleanKey}</div>
            </button>`;
        });
        
    html += `</div></div>`;
    mc.innerHTML = html;
}

function cwSetPath(path) {
    cwPath = path;
    cwSelectedSubjects = [];
    cwSelectedChapters = [];
    cwStep2();
}

function buildCwCatalogForExam(examKey, ignoreManualOverride = false) {
    if (!ignoreManualOverride && window.customPracticeConfig && window.customPracticeConfig.exams && window.customPracticeConfig.exams[examKey] && Array.isArray(window.customPracticeConfig.exams[examKey].subjects)) {
        let manualSubjects = window.customPracticeConfig.exams[examKey].subjects;
        return manualSubjects.map(s => ({
            label: formatCleanTopicTitle(s.label || s.path.split(' > ').pop() || ''),
            fullPath: s.path,
            chapters: Array.isArray(s.chapters)
                ? s.chapters.map(c => ({
                    label: formatCleanTopicTitle(c.label || c.path.split(' > ').pop() || ''),
                    fullPath: c.path
                }))
                : []
        }));
    }

    let subjectsMap = new Map();
    let deletedSet = new Set((topicOverrides && topicOverrides.deletedPaths) || []);

    function registerSubject(fullPath, label, nodeObj) {
        if (deletedSet.has(fullPath)) return;
        if (isExcludedSubjectOrPdfFolder(fullPath, label)) return;
        if (isCwDifficultyFolder(label)) return;
        if (!subjectsMap.has(fullPath)) {
            subjectsMap.set(fullPath, {
                label: formatCleanTopicTitle(label),
                fullPath: fullPath,
                nodeObj: nodeObj || {},
                chaptersMap: new Map()
            });
        }
    }

    let examObj = appData[examKey] || {};
    let mcqPracticeObj = examObj["MCQs Practice"] || {};

    if (typeof mcqPracticeObj === 'object' && Object.keys(mcqPracticeObj).length > 0) {
        Object.keys(mcqPracticeObj).forEach(subjKey => {
            let subjFull = `${examKey} > MCQs Practice > ${subjKey}`;
            registerSubject(subjFull, subjKey, mcqPracticeObj[subjKey]);
        });
    }

    Object.keys(examObj).forEach(topKey => {
        if (topKey === "MCQs Practice" || topKey === "Mock Test") return;
        let fullTop = `${examKey} > ${topKey}`;
        registerSubject(fullTop, topKey, examObj[topKey]);
    });

    let examPrefix = examKey + " > ";
    Object.keys(customTopicTypes).forEach(dbKey => {
        if (deletedSet.has(dbKey) || !dbKey.startsWith(examPrefix)) return;
        let rel = dbKey.slice(examPrefix.length);
        let parts = rel.split(' > ').filter(Boolean);
        if (parts.length === 0) return;

        if (parts[0] === "MCQs Practice") {
            if (parts.length >= 2) {
                let sFull = `${examKey} > MCQs Practice > ${parts[1]}`;
                let nodeRef = (examObj["MCQs Practice"] && examObj["MCQs Practice"][parts[1]]) || {};
                registerSubject(sFull, parts[1], nodeRef);
            }
        } else if (parts[0] !== "Mock Test") {
            let sFull = `${examKey} > ${parts[0]}`;
            registerSubject(sFull, parts[0], examObj[parts[0]] || {});
        }
    });

    subjectsMap.forEach((subj) => {
        function collectChapters(obj, currentFullPath, prefixLabel = "") {
            if (!obj || typeof obj !== 'object') return;
            Object.keys(obj).forEach(k => {
                if (isCwDifficultyFolder(k)) return;
                let childFull = `${currentFullPath} > ${k}`;
                if (deletedSet.has(childFull) || isExcludedSubjectOrPdfFolder(childFull, k)) return;

                let cleanK = formatCleanTopicTitle(k);
                let disp = prefixLabel ? `${prefixLabel} / ${cleanK}` : cleanK;
                subj.chaptersMap.set(childFull, { label: disp, fullPath: childFull });

                if (obj[k] && typeof obj[k] === 'object' && Object.keys(obj[k]).length > 0) {
                    collectChapters(obj[k], childFull, disp);
                }
            });
        }
        collectChapters(subj.nodeObj, subj.fullPath);

        let sPref = subj.fullPath + " > ";
        Object.keys(customTopicTypes).forEach(dbKey => {
            if (deletedSet.has(dbKey) || !dbKey.startsWith(sPref)) return;
            let relParts = dbKey.slice(sPref.length).split(' > ').filter(Boolean);
            let validSegments = [];
            for (let seg of relParts) {
                if (isCwDifficultyFolder(seg)) break;
                validSegments.push(seg);
            }
            if (validSegments.length === 0) return;

            let chapFullPath = subj.fullPath + " > " + validSegments.join(" > ");
            let leafName = validSegments[validSegments.length - 1];
            if (!deletedSet.has(chapFullPath) && !isExcludedSubjectOrPdfFolder(chapFullPath, leafName) && !subj.chaptersMap.has(chapFullPath)) {
                let relLabel = validSegments.map(s => formatCleanTopicTitle(s)).join(' / ');
                subj.chaptersMap.set(chapFullPath, { label: relLabel, fullPath: chapFullPath });
            }
        });
    });

    return Array.from(subjectsMap.values()).map(s => ({
        label: s.label,
        fullPath: s.fullPath,
        chapters: Array.from(s.chaptersMap.values())
    }));
}

function cwStep2() {
    document.body.classList.add('hide-ai-btn');
    document.body.classList.add('hide-bottom-bar');

    const mc = document.getElementById('dynamic-content');

    if (!appData[cwPath]) {
        mc.innerHTML = `<div class="card page-transition cw-wide-card" style="text-align:center; padding: 40px 20px;"><h2 class="section-title" style="color:var(--wrong-red);">Error</h2><p style="color:var(--text-muted);">Selected exam category not found.</p><button class="btn-exam" onclick="cwStep1()" style="margin-top:20px;">&larr; Back</button></div>`;
        return;
    }

    cwSubjectCatalog = buildCwCatalogForExam(cwPath);
    if (cwSelectedSubjects.length === 0 && cwSubjectCatalog.length > 0) {
        cwSelectedSubjects = [cwSubjectCatalog[0].fullPath];
    }

    let usedSubjColors = new Set();
    let usedSubjIcons = new Set();
    let subjectsGridHtml = cwSubjectCatalog.map((s, idx) => {
        let isChecked = cwSelectedSubjects.includes(s.fullPath);
        let iconObj = getAutoTopicTheme(s.label, null, idx, usedSubjColors, "📘", usedSubjIcons, s.fullPath);
        return `
        <label class="cw-check-card ${isChecked ? 'selected' : ''}" id="cwSubjCard_${idx}" style="--topic-color:${iconObj.c}; --topic-bg:${iconObj.bg}; --topic-border:${iconObj.border}; --topic-glow:${iconObj.glow}; border-left: 4px solid ${iconObj.c};">
            <input type="checkbox" value="${s.fullPath.replace(/"/g, '&quot;')}" ${isChecked ? 'checked' : ''} onchange="cwToggleSubject(this, ${idx})">
            <span>${iconObj.i} ${s.label}</span>
        </label>`;
    }).join('');

    mc.innerHTML = `
    <div class="card page-transition cw-wide-card">
        <h2 class="section-title" style="margin-bottom: 24px; color:var(--primary-yellow); justify-content:center; font-size:20px;">🎯 Customize Your ${formatCleanTopicTitle(cwPath)} Test</h2>
        
        <div style="margin-bottom: 24px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-wrap:wrap; gap:8px;">
                <label style="color:var(--text-muted); font-size:12px; font-weight:bold; text-transform:uppercase;">1. Select Subject(s) (Multiple Allowed)</label>
                <div style="display:flex; gap:8px;">
                    <button type="button" onclick="cwSelectAllSubjects(true)" style="background:rgba(253,184,19,0.12); color:var(--primary-yellow); border:1px solid rgba(253,184,19,0.3); border-radius:6px; padding:4px 12px; font-size:11px; font-weight:700; cursor:pointer;">Select All</button>
                    <button type="button" onclick="cwSelectAllSubjects(false)" style="background:rgba(255,255,255,0.05); color:var(--text-muted); border:1px solid var(--border-color); border-radius:6px; padding:4px 12px; font-size:11px; font-weight:700; cursor:pointer;">Clear</button>
                </div>
            </div>
            <div class="cw-multi-grid" id="cwSubjectsContainer">
                ${subjectsGridHtml || '<p style="color:var(--text-muted); font-size:13px; margin:4px;">No subjects configured for this exam yet. Add subjects in Admin Panel &rarr; Custom Practice.</p>'}
            </div>
        </div>

        <div style="margin-bottom: 24px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-wrap:wrap; gap:8px;">
                <label style="color:var(--text-muted); font-size:12px; font-weight:bold; text-transform:uppercase;">
                    2. Select Chapters Under Selected Subject(s) <span id="cwSelectedChapCount" style="color:var(--primary-yellow); margin-left:6px;"></span>
                </label>
                <div style="display:flex; gap:8px;">
                    <button type="button" onclick="cwSelectAllChapters(true)" style="background:rgba(253,184,19,0.12); color:var(--primary-yellow); border:1px solid rgba(253,184,19,0.3); border-radius:6px; padding:4px 12px; font-size:11px; font-weight:700; cursor:pointer;">Select All Chapters</button>
                    <button type="button" onclick="cwSelectAllChapters(false)" style="background:rgba(255,255,255,0.05); color:var(--text-muted); border:1px solid var(--border-color); border-radius:6px; padding:4px 12px; font-size:11px; font-weight:700; cursor:pointer;">Clear</button>
                </div>
            </div>

            <div class="cw-chapter-search-wrap">
                <input type="text" id="cwChapterSearchInput" class="cw-chapter-search-input" placeholder="🔍 Search & select specific chapters (e.g. Biological Classification, Laws of Motion)..." oninput="cwFilterChaptersLive()" onfocus="cwFilterChaptersLive()" onblur="setTimeout(() => { const s = document.getElementById('cwChapterSuggestions'); if(s) s.style.display='none'; }, 200)">
                <div id="cwChapterSuggestions" class="cw-chapter-suggestions"></div>
            </div>

            <div class="cw-multi-grid" id="cwChaptersContainer"></div>
        </div>
        
        <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 20px; margin-bottom: 28px; align-items: start;">
            <div>
                <label style="display:block; color:var(--text-muted); margin-bottom:8px; font-size:12px; font-weight:bold; text-transform:uppercase;">3. Difficulty Level</label>
                <select id="cwDiffSelect" class="input-field" style="font-size:14px; padding:13px; margin-bottom:0;">
                    <option value="Mixed">Mixed (Real Exam Balance)</option>
                    <option value="Easy">Easy (Warmup)</option>
                    <option value="Medium">Medium (Standard)</option>
                    <option value="Hard">Hard (Challenge)</option>
                </select>
            </div>
            <div>
                <label style="display:block; color:var(--text-muted); margin-bottom:8px; font-size:12px; font-weight:bold; text-transform:uppercase;">4. Number of Questions (Min 20 • Max 250)</label>
                <input type="number" id="cwNum" class="input-field" style="font-size:14px; padding:13px; margin-bottom:0;" value="25" min="20" max="250" oninput="cwValidateLimit()">
                <div id="cwNumCaution" style="display:none; color:var(--wrong-red); background:rgba(239,68,68,0.1); border-left:3px solid var(--wrong-red); padding:8px 10px; border-radius:4px; font-size:12px; font-weight:600; margin-top:8px;">
                    ⚠️ Caution: Number of questions must be between 20 and 250.
                </div>
            </div>
        </div>

        <div style="display:flex; gap:15px; flex-wrap:wrap;">
            <button class="btn-exam" onclick="cwStep1()" style="flex:1; min-width:140px; background:#0d1527;">&larr; Change Exam</button>
            <button id="cwLaunchBtn" class="btn-exam btn-yellow-glow" onclick="cwLaunch()" style="flex:2; min-width:200px; background:var(--primary-yellow) !important; color:black !important; border:none; box-shadow: 0 4px 15px rgba(253,184,19,0.3); font-size:15px;">Launch Practice 🚀</button>
        </div>
    </div>`;

    cwBuildAvailableChapters();
    cwRenderChaptersList();
    cwValidateLimit();
}

function cwValidateLimit() {
    const inputEl = document.getElementById('cwNum');
    const cautionEl = document.getElementById('cwNumCaution');
    const launchBtn = document.getElementById('cwLaunchBtn');
    if (!inputEl || !cautionEl || !launchBtn) return true;

    let raw = inputEl.value.trim();
    let val = Number(raw);

    if (raw === "" || isNaN(val) || !Number.isInteger(val) || val < 20 || val > 250) {
        let msg = "⚠️ Caution: Please enter a valid number between 20 and 250.";
        if (raw !== "" && !isNaN(val)) {
            if (val < 20) msg = `⚠️ Caution: Minimum 20 questions required (you entered ${val}).`;
            else if (val > 250) msg = `⚠️ Caution: Maximum 250 questions allowed (you entered ${val}).`;
        }
        cautionEl.innerText = msg;
        cautionEl.style.display = 'block';
        inputEl.style.setProperty('border-color', 'var(--wrong-red)', 'important');
        launchBtn.disabled = true;
        return false;
    } else {
        cautionEl.style.display = 'none';
        inputEl.style.removeProperty('border-color');
        launchBtn.disabled = false;
        return true;
    }
}

function cwUpdateSelectedChapCounter() {
    const countEl = document.getElementById('cwSelectedChapCount');
    if (countEl) {
        countEl.innerText = `(${cwSelectedChapters.length} Selected)`;
    }
}

function cwToggleSubject(cbEl, idx) {
    let val = cbEl.value;
    let card = document.getElementById('cwSubjCard_' + idx);
    if (cbEl.checked) {
        if (!cwSelectedSubjects.includes(val)) cwSelectedSubjects.push(val);
        if (card) card.classList.add('selected');
        let subjObj = cwSubjectCatalog.find(s => s.fullPath === val);
        if (subjObj) {
            if (subjObj.chapters && subjObj.chapters.length > 0) {
                subjObj.chapters.forEach(c => {
                    if (!cwSelectedChapters.includes(c.fullPath)) cwSelectedChapters.push(c.fullPath);
                });
            } else if (!cwSelectedChapters.includes(subjObj.fullPath)) {
                cwSelectedChapters.push(subjObj.fullPath);
            }
        }
    } else {
        cwSelectedSubjects = cwSelectedSubjects.filter(p => p !== val);
        if (card) card.classList.remove('selected');
        cwSelectedChapters = cwSelectedChapters.filter(ch => !ch.startsWith(val + " > ") && ch !== val);
    }
    cwBuildAvailableChapters();
    cwRenderChaptersList();
}

function cwSelectAllSubjects(selectAll) {
    if (selectAll) {
        cwSelectedSubjects = cwSubjectCatalog.map(s => s.fullPath);
    } else {
        cwSelectedSubjects = [];
        cwSelectedChapters = [];
    }
    const container = document.getElementById('cwSubjectsContainer');
    if (container) {
        container.querySelectorAll('input[type="checkbox"]').forEach((cb, idx) => {
            cb.checked = selectAll;
            const card = document.getElementById('cwSubjCard_' + idx);
            if (card) card.classList.toggle('selected', selectAll);
        });
    }
    cwBuildAvailableChapters();
    if (selectAll) {
        cwSelectedChapters = cwAvailableChaptersCache.map(c => c.fullPath);
    }
    cwRenderChaptersList();
}

function cwBuildAvailableChapters() {
    cwAvailableChaptersCache = [];
    cwSubjectCatalog.forEach(subj => {
        if (!cwSelectedSubjects.includes(subj.fullPath)) return;
        if (subj.chapters && subj.chapters.length > 0) {
            subj.chapters.forEach(ch => {
                cwAvailableChaptersCache.push({
                    subjLabel: subj.label,
                    label: ch.label,
                    fullPath: ch.fullPath
                });
            });
        } else {
            cwAvailableChaptersCache.push({
                subjLabel: subj.label,
                label: `All ${subj.label} Questions`,
                fullPath: subj.fullPath
            });
        }
    });

    let validPaths = new Set(cwAvailableChaptersCache.map(c => c.fullPath));
    cwSelectedChapters = cwSelectedChapters.filter(p => validPaths.has(p));
    if (cwSelectedChapters.length === 0 && cwAvailableChaptersCache.length > 0) {
        cwSelectedChapters = cwAvailableChaptersCache.map(c => c.fullPath);
    }
}

function cwRenderChaptersList(searchQuery = "") {
    const chContainer = document.getElementById('cwChaptersContainer');
    if (!chContainer) return;

    if (cwSelectedSubjects.length === 0) {
        chContainer.innerHTML = `<div style="grid-column: 1 / -1; color:var(--text-muted); font-size:13px; padding:12px; text-align:center;">Please select at least one subject above to load its chapters.</div>`;
        cwUpdateSelectedChapCounter();
        return;
    }

    let q = (searchQuery || "").trim().toLowerCase();
    let listToRender = q
        ? cwAvailableChaptersCache.filter(ch => ch.label.toLowerCase().includes(q) || ch.subjLabel.toLowerCase().includes(q))
        : cwAvailableChaptersCache;

    if (listToRender.length === 0) {
        chContainer.innerHTML = `<div style="grid-column: 1 / -1; color:var(--text-muted); font-size:13px; padding:12px; text-align:center;">No chapters matching "${searchQuery}".</div>`;
        cwUpdateSelectedChapCounter();
        return;
    }

    let usedChapColors = new Set();
    let usedChapIcons = new Set();
    chContainer.innerHTML = listToRender.map((ch, idx) => {
        let isChecked = cwSelectedChapters.includes(ch.fullPath);
        let chapTheme = getAutoTopicTheme(ch.label, null, idx, usedChapColors, "📘", usedChapIcons, ch.fullPath);
        return `
        <label class="cw-check-card ${isChecked ? 'selected' : ''}" id="cwChapCard_${idx}" style="--topic-color:${chapTheme.c}; --topic-bg:${chapTheme.bg}; --topic-border:${chapTheme.border}; --topic-glow:${chapTheme.glow}; border-left: 4px solid ${chapTheme.c};">
            <input type="checkbox" value="${ch.fullPath.replace(/"/g, '&quot;')}" ${isChecked ? 'checked' : ''} onchange="cwToggleChapter(this, ${idx})">
            <div style="overflow:hidden; text-overflow:ellipsis;">
                <div style="font-size:10px; color:${chapTheme.c}; font-weight:800; text-transform:uppercase; letter-spacing:0.4px;">${ch.subjLabel}</div>
                <div style="font-size:12.5px;">${chapTheme.i} ${ch.label}</div>
            </div>
        </label>`;
    }).join('');

    cwUpdateSelectedChapCounter();
}

function cwFilterChaptersLive() {
    const input = document.getElementById('cwChapterSearchInput');
    const sugBox = document.getElementById('cwChapterSuggestions');
    if (!input) return;

    let raw = input.value.trim();
    let q = raw.toLowerCase();

    cwRenderChaptersList(raw);

    if (!sugBox) return;
    if (q.length < 1 || cwAvailableChaptersCache.length === 0) {
        sugBox.style.display = 'none';
        return;
    }

    let matches = cwAvailableChaptersCache.filter(ch =>
        ch.label.toLowerCase().includes(q) || ch.subjLabel.toLowerCase().includes(q)
    ).slice(0, 8);

    if (matches.length === 0) {
        sugBox.innerHTML = `<div style="padding:10px 14px; color:var(--text-muted); font-size:12px;">No matching chapter found in selected subject(s).</div>`;
    } else {
        sugBox.innerHTML = matches.map(m => {
            let isSel = cwSelectedChapters.includes(m.fullPath);
            let safePath = m.fullPath.replace(/'/g, "\\'");
            return `
            <div class="cw-chapter-sug-item" onmousedown="cwSelectChapterFromSuggestion('${safePath}')">
                <div>
                    <span style="font-size:10px; color:var(--primary-yellow); font-weight:700; text-transform:uppercase; margin-right:6px;">[${m.subjLabel}]</span>
                    <span>${m.label}</span>
                </div>
                <span style="font-size:11px; font-weight:700; color:${isSel ? 'var(--correct-green)' : 'var(--primary-yellow)'};">
                    ${isSel ? '✓ Selected (Tap to remove)' : '+ Select Only / Add'}
                </span>
            </div>`;
        }).join('');
    }
    sugBox.style.display = 'block';
}

function cwSelectChapterFromSuggestion(fullPath) {
    if (cwSelectedChapters.includes(fullPath)) {
        cwSelectedChapters = cwSelectedChapters.filter(p => p !== fullPath);
    } else {
        if (cwSelectedChapters.length === cwAvailableChaptersCache.length && cwAvailableChaptersCache.length > 1) {
            cwSelectedChapters = [fullPath];
        } else {
            cwSelectedChapters.push(fullPath);
        }
    }
    const input = document.getElementById('cwChapterSearchInput');
    if (input) input.value = '';
    const sugBox = document.getElementById('cwChapterSuggestions');
    if (sugBox) sugBox.style.display = 'none';
    cwRenderChaptersList('');
}

function cwToggleChapter(cbEl, idx) {
    let val = cbEl.value;
    let card = document.getElementById('cwChapCard_' + idx);
    if (cbEl.checked) {
        if (!cwSelectedChapters.includes(val)) cwSelectedChapters.push(val);
        if (card) card.classList.add('selected');
    } else {
        cwSelectedChapters = cwSelectedChapters.filter(p => p !== val);
        if (card) card.classList.remove('selected');
    }
    cwUpdateSelectedChapCounter();
}

function cwSelectAllChapters(selectAll) {
    const input = document.getElementById('cwChapterSearchInput');
    if (input) input.value = '';
    if (selectAll) {
        cwSelectedChapters = cwAvailableChaptersCache.map(c => c.fullPath);
    } else {
        cwSelectedChapters = [];
    }
    cwRenderChaptersList('');
}
window.getFastExamPoolForTools = async function(examKey, fallbackLimit = 0) {
    if (!examKey || typeof db === 'undefined') return [];
    const versions = typeof window.getLiveCacheVersions === 'function'
        ? await window.getLiveCacheVersions()
        : { contentVersion: 1, packsBuiltVersion: 0 };
    const cacheKey = `exam_pool_v2::${examKey}`;

    const filterValid = (list) => (list || []).filter(item => {
        if (!item || (item.type && item.type !== 'mcq') || item.fileUrl) return false;
        const p = String(item.path || '').trim();
        const inExam = (p === examKey) || p.startsWith(examKey + ' > ');
        const hasMcqOpts = Boolean(item.options && item.options.A && item.options.B);
        const isNumQ = item.questionType === 'numerical' && item.numericalAnswer !== undefined && String(item.numericalAnswer).trim() !== '';
        return inExam && (item.question || item.imageUrl) && (hasMcqOpts || isNumQ);
    });

    // Layer 1: IndexedDB local exam cache (0 Firestore reads)
    if (window.McqsFastCache) {
        const cached = await window.McqsFastCache.get(cacheKey);
        if (cached && Array.isArray(cached.data) && cached.data.length > 0 && cached.version === versions.contentVersion) {
            return filterValid(cached.data);
        }
    }

    // Layer 2: Pre-packed quiz_packs (1-3 reads for entire exam, then cached in IndexedDB)
    if (versions.packsBuiltVersion >= versions.contentVersion && versions.packsBuiltVersion > 0) {
        try {
            const packSnap = await db.collection('quiz_packs')
                .where('examKey', '==', examKey)
                .get();
            const unpacked = [];
            packSnap.forEach(doc => {
                const items = doc.data()?.items;
                if (Array.isArray(items)) unpacked.push(...items);
            });
            if (unpacked.length > 0) {
                if (window.McqsFastCache) {
                    await window.McqsFastCache.set(cacheKey, unpacked, versions.contentVersion);
                }
                return filterValid(unpacked);
            }
        } catch (e) {}
    }

    // Layer 3: Optional bounded fallback (does not overwrite full IndexedDB exam pool)
    if (fallbackLimit > 0) {
        try {
            const snap = await db.collection('content')
                .where('path', '>=', examKey)
                .where('path', '<=', examKey + '\uf8ff')
                .limit(fallbackLimit)
                .get();
            const list = [];
            snap.forEach(doc => list.push({ id: doc.id, ...doc.data() }));
            return filterValid(list);
        } catch (e) {}
    }
    return [];
};

async function cwLaunch() {
    if (!cwValidateLimit()) {
        return;
    }

    if (cwSelectedSubjects.length === 0) {
        showNotification("⚠️ Please select at least one Subject.");
        return;
    }

    if (cwSelectedChapters.length === 0) {
        showNotification("⚠️ Please select at least one Chapter.");
        return;
    }

    let targetPaths = [...cwSelectedChapters];

    const cwDiffEl = document.getElementById('cwDiffSelect');
    const cwNumEl = document.getElementById('cwNum');
    cwDiff = cwDiffEl ? cwDiffEl.value : "Mixed";
    cwLimit = parseInt(cwNumEl.value, 10);

    document.body.classList.add('hide-ai-btn');
    document.body.classList.add('hide-bottom-bar');

    const mc = document.getElementById('dynamic-content');
    mc.innerHTML = `<div class="card page-transition cw-wide-card" style="text-align:center; padding: 50px 20px;"><h2 class="section-title" style="justify-content:center;">🔍 Compiling Custom Practice...</h2><p style="color:var(--text-muted);">Fetching ${cwLimit} questions across ${targetPaths.length} selected chapter(s)...</p></div>`;

    try {
        let docsMap = new Map();
        let seenSigs = new Set();
        let targetDiffLower = cwDiff.toLowerCase();

        const addMatchingDoc = (d) => {
            if (!d || (d.type && d.type !== "mcq") || d.fileUrl) return;
            const docPath = String(d.path || "").trim();
            const matchesPath = targetPaths.some(p => docPath === p || docPath.startsWith(p + " > "));
            if (!matchesPath) return;

            const docLevelLower = (d.level || "").trim().toLowerCase();
            const sourceDiffLower = (d.sourceDifficulty || "").trim().toLowerCase();
            const pathLeafLower = docPath.split(' > ').pop().replace(/^\d+\.\s*/, '').trim().toLowerCase();
            const matchesDiff = (cwDiff === "Mixed") || (docLevelLower === targetDiffLower) || (sourceDiffLower === targetDiffLower) || (pathLeafLower === targetDiffLower);
            if (!matchesDiff) return;

            // Deduplicate identical questions across Easy/Medium/Hard & Mixed copies
            const rawQ = String(d.rawQuestionText || d.question || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
            const optA = String(d.options?.A || '').replace(/\s+/g, ' ').trim().toLowerCase();
            const sig = rawQ ? `${rawQ}||${optA}` : d.id;
            if (seenSigs.has(sig)) return;
            seenSigs.add(sig);
            docsMap.set(d.id, d);
        };

        // Layer 1 & 2: Read from IndexedDB or packed quiz_packs (0-2 reads total for any number of chapters!)
        let examPool = typeof window.getFastExamPoolForTools === 'function'
            ? await window.getFastExamPoolForTools(cwPath, 0)
            : [];

        if (examPool.length > 0) {
            examPool.forEach(addMatchingDoc);
        } else {
            // Layer 3: Safe fallback only if packs are not synced yet
            await Promise.all(targetPaths.map(async (p) => {
                const snap = await db.collection("content")
                    .where("path", ">=", p)
                    .where("path", "<=", p + "\uf8ff")
                    .limit(250)
                    .get();

                snap.forEach(doc => {
                    addMatchingDoc({ id: doc.id, ...doc.data() });
                });
            }));
        }

        let allDocs = Array.from(docsMap.values());

        if (allDocs.length === 0) {
            mc.innerHTML = `<div class="card page-transition cw-wide-card" style="text-align:center; padding: 40px 20px;"><h2 class="section-title" style="justify-content:center;">No Questions Found</h2><p style="color:var(--text-muted);">No MCQs found matching your selected chapters and difficulty (${cwDiff}).</p><button class="btn-exam" onclick="cwStep2()" style="margin-top:20px; background:#0d1527; border-color:var(--border-color);">&larr; Adjust Filters</button></div>`;
            return;
        }

        for (let i = allDocs.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [allDocs[i], allDocs[j]] = [allDocs[j], allDocs[i]];
        }
        allDocs = allDocs.slice(0, cwLimit);

        currentQuestions = allDocs; 
        currentQuizPath = `${cwPath} > Custom Practice`;
        currentIndex = 0;
        userAnswers = {};
        timeSpent = {};

        if(typeof renderQuizInterface === 'function') renderQuizInterface();
        if(typeof startQuestionTimer === 'function') startQuestionTimer();
    } catch(err) {
        mc.innerHTML = `<div class="card cw-wide-card"><h2 class="section-title" style="color:var(--wrong-red);">Error</h2><p>${err.message}</p><button class="btn-exam" onclick="cwStep2()">&larr; Back</button></div>`;
    }
}

// ==========================================
// BOOKMARK MANAGER
// ==========================================
async function loadUserBookmarks() {
    if(!currentUser) return;
    try {
        const doc = await db.collection("users").doc(currentUser.uid).collection("data").doc("bookmarks").get();
        if (doc.exists && doc.data()) {
            const d = doc.data();
            if (Array.isArray(d.list)) userBookmarks = d.list;
            if (window.McqsBookmarkFolders) window.McqsBookmarkFolders.hydrateFromDoc(d);
        }
    } catch(e){}
}

async function bookmarkQuestion(qId) {
    if(!currentUser) { showAuthModal(); return; }
    if (window.McqsBookmarkFolders && typeof window.McqsBookmarkFolders.openFolderPicker === 'function') {
        window.McqsBookmarkFolders.openFolderPicker(qId);
        return;
    }
}

async function removeBookmark(qId) {
    if(!currentUser) return;
    if (window.McqsBookmarkFolders) {
        window.McqsBookmarkFolders.removeQuestionCompletely(qId);
    } else {
        userBookmarks = (userBookmarks || []).filter(id => id !== qId);
    }
    let card = document.getElementById('bmCard_'+qId);
    if(card) card.remove();
    showNotification("🗑 Bookmark removed");
}

async function _initiateBookmarkQuiz() {
    const mc = document.getElementById('dynamic-content');
    document.getElementById('breadcrumb-text').innerText = "Home / Profile / My Bookmarks";
    
    if(!currentUser) { mc.innerHTML = `<div class="card page-transition" style="text-align:center;"><h2>⚠ Sign In Required</h2></div>`; return; }
    let savedBookmarks = userBookmarks || [];
    if(savedBookmarks.length === 0) { mc.innerHTML = `<div class="card page-transition" style="text-align:center;"><h2>🔖 No Bookmarks Yet</h2><p style="color:var(--text-muted);">Questions you bookmark during practice will appear here.</p></div>`; return; }

    mc.innerHTML = `<div class="card page-transition" style="text-align:center; padding:50px;"><h2 class="section-title" style="justify-content:center;">🔖 Loading Bookmarks...</h2></div>`;

    try {
        let allDocs = [];
        for(let i=0; i<savedBookmarks.length; i+=10) {
            let chunk = savedBookmarks.slice(i, i+10);
            let snap = await db.collection("content").where(firebase.firestore.FieldPath.documentId(), "in", chunk).get();
            snap.forEach(doc => allDocs.push({ id: doc.id, ...doc.data() }));
        }

        if(allDocs.length === 0) { mc.innerHTML = `<div class="card"><p>Bookmarks not found in database.</p></div>`; return; }

        let html = `<div class="card page-transition"><h2 class="section-title">🔖 My Bookmarked Questions</h2><div style="background: rgba(33, 150, 243, 0.1); border-left: 3px solid #2196F3; padding: 10px; margin-bottom: 20px; font-size: 13px; border-radius: 4px;"><span style="color: #2196F3;"><b>Tip:</b></span> Use the 'Ask AI' button to instantly resolve any lingering doubts about these saved questions.</div>`;
        
        allDocs.forEach((q) => {
            html += `
            <div class="review-item" id="bmCard_${q.id}">
                <div style="display:flex; justify-content:space-between; margin-bottom:10px;">
                    <span style="color:var(--text-muted); font-size:12px; font-weight:bold;">${formatCleanTopicTitle((q.path || '').split(' > ').pop())}</span>
                    <button onclick="removeBookmark('${q.id}')" style="background:none; border:none; color:var(--wrong-red); cursor:pointer; font-size:18px;" title="Remove">✕</button>
                </div>
                <div style="font-weight:500; font-size:15px; margin-bottom:15px; color:#fff;" id="bmQ_${q.id}">${q.question}</div>
                ${q.imageUrl ? `<img src="${q.imageUrl}" style="max-height:150px; border-radius:6px; margin-bottom:15px; display:block; border: 1px solid #333;">` : ''}
                
                <div style="display:grid; grid-template-columns:1fr; gap:8px; margin-bottom:15px;">
                    ${['A','B','C','D'].map(opt => {
                        let text = q.options ? q.options[opt] : ''; if(!text) return '';
                        let isTrueCorrect = (q.correctAnswers || []).includes(opt);
                        let bg = isTrueCorrect ? "rgba(16, 185, 129, 0.15)" : "rgba(255,255,255,0.03)";
                        let border = isTrueCorrect ? "var(--correct-green)" : "#1a2744";
                        let color = isTrueCorrect ? "#fff" : "#aaa";
                        return `<div style="background:${bg}; border:1px solid ${border}; color:${color}; padding:10px 14px; border-radius:6px; font-size:14px; display:flex; align-items:center; gap:10px;" id="bmOpt_${q.id}_${opt}">
                            <span style="font-weight:bold; font-size:12px; opacity:0.8;">${opt}</span>${text}
                        </div>`;
                    }).join('')}
                </div>
                
                <button onclick="toggleViewAnswer('bmSol_${q.id}')" style="background:#090e1a; color:white; border:1px solid var(--border-color); padding:8px 16px; border-radius:6px; cursor:pointer; font-size:12px; font-weight:bold;">👁 View Explanation</button>
                
                <div id="bmSol_${q.id}" class="quiz-explanation">
                    <strong style="color:var(--primary-yellow); display:block; margin-bottom:8px;">Explanation:</strong>
                    <span id="bmExp_${q.id}">${q.explanation || "No detailed explanation provided by the author."}</span>
                </div>
            </div>`;
        });
        
        html += `</div>`;
        mc.innerHTML = html;

        const mathDelims = [ {left: '$$', right: '$$', display: true}, {left: '$', right: '$', display: false}, {left: '\\(', right: '\\)', display: false}, {left: '[', right: ']', display: true} ];
        allDocs.forEach(q => {
            let elQ = document.getElementById('bmQ_'+q.id); if(elQ && typeof renderMathInElement === 'function') renderMathInElement(elQ, { delimiters: mathDelims, throwOnError: false });
            ['A','B','C','D'].forEach(opt => {
                let elO = document.getElementById(`bmOpt_${q.id}_${opt}`); if(elO && typeof renderMathInElement === 'function') renderMathInElement(elO, { delimiters: mathDelims, throwOnError: false });
            });
            let elE = document.getElementById('bmExp_'+q.id); if(elE && typeof renderMathInElement === 'function') renderMathInElement(elE, { delimiters: mathDelims, throwOnError: false });
        });

    } catch(e) { mc.innerHTML = `<div class="card"><p>Error: ${e.message}</p></div>`; }
}

// ==========================================
// MODAL, REPORTS, RATING & SEARCH FUNCTIONS
// ==========================================
let currentRating = 0;
let savedUserRating = 0;
let savedUserFeedback = "";

function syncUserRatingUI(rating, feedbackText = "") {
    let r = Number(rating);
    if (!r || r < 1 || r > 5) return;
    savedUserRating = r;
    savedUserFeedback = feedbackText || "";
    localStorage.setItem('mcqs_user_rating', String(r));
    if (feedbackText) localStorage.setItem('mcqs_user_feedback', feedbackText);

    updateStarUI(r);

    const rateBtn = document.querySelector('.nav-rating-badge .nav-rate-pill, .nav-rating-badge button');
    if (rateBtn) {
        rateBtn.innerText = `Rated ${r}★`;
    }
}

async function loadGlobalRating(forceRefresh = false) {
    const localR = Number(localStorage.getItem('mcqs_user_rating') || 0);
    const localFb = localStorage.getItem('mcqs_user_feedback') || '';
    if (localR >= 1 && localR <= 5) {
        syncUserRatingUI(localR, localFb);
    }

    const CACHE_KEY = 'mcqs_global_rating_cache_v2';
    const CACHE_TTL = 15 * 60 * 1000; // 15 minutes

    const applyRating = (avgStr) => {
        const el = document.getElementById('global-rating-display');
        if (el && avgStr) el.innerText = avgStr;
    };

    if (!forceRefresh) {
        try {
            const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
            if (cached && cached.savedAt && (Date.now() - cached.savedAt) < CACHE_TTL && cached.avgStr) {
                applyRating(cached.avgStr);
                return;
            }
        } catch (e) {}
    }

    try {
        // Phase 2: 1 single read from settings/global_stats instead of 400 reads
        let avgStr = '';
        const statsDoc = await db.collection("settings").doc("global_stats").get();
        if (statsDoc.exists && statsDoc.data()) {
            const d = statsDoc.data();
            const count = Number(d.ratingCount) || 0;
            const sum = Number(d.ratingSum) || 0;
            if (count > 0) avgStr = (sum / count).toFixed(1);
        } else {
            // Safe bounded fallback only until Admin runs Phase 2 Sync once
            const pfSnap = await db.collection("platform_feedback").limit(50).get();
            let sum = 0, count = 0;
            pfSnap.forEach(doc => {
                const r = Number(doc.data().rating);
                if (r >= 1 && r <= 5) { sum += r; count++; }
            });
            if (count > 0) avgStr = (sum / count).toFixed(1);
        }

        if (avgStr) {
            applyRating(avgStr);
            try {
                localStorage.setItem(CACHE_KEY, JSON.stringify({ avgStr, savedAt: Date.now() }));
            } catch (e) {}
        }
    } catch (e) {}
}

function openFeedbackModal() {
    if (savedUserRating > 0) {
        updateStarUI(savedUserRating);
        const fbInput = document.getElementById('platformFeedbackText');
        if (fbInput && !fbInput.value && savedUserFeedback) {
            fbInput.value = savedUserFeedback;
        }
        const submitBtn = document.getElementById('submitFeedbackBtn');
        if (submitBtn) submitBtn.innerText = "Update Rating & Feedback";
    }
    document.getElementById('feedbackModal').style.display = 'flex';
}

function closeFeedbackModal() {
    document.getElementById('feedbackModal').style.display = 'none';
}

function updateStarUI(rating) {
    currentRating = rating;
    for(let i=1; i<=5; i++) {
        const btn = document.getElementById('star-'+i);
        if(btn) {
            btn.classList.toggle('active', i <= rating);
            btn.style.color = i <= rating ? '#fdb813' : '#3b4961';
            btn.style.fontSize = i <= rating ? '34px' : '30px';
        }
    }
}

async function submitPlatformFeedback() {
    const text = document.getElementById('platformFeedbackText').value.trim();
    if(currentRating === 0) { showNotification("⚠️ Please select a star rating (1 to 5)"); return; }
    if(!text) { showNotification("⚠️ Please enter a short feedback message"); return; }

    const btn = document.getElementById('submitFeedbackBtn');
    if (btn) { btn.innerText = "Saving..."; btn.disabled = true; }

    try {
        let activeUser = currentUser || window.currentUser;
        let uid = activeUser ? activeUser.uid : ('guest_' + Date.now());
        const prevRating = Number(savedUserRating || localStorage.getItem('mcqs_user_rating') || 0);

        await db.collection("platform_feedback").doc(uid).set({
            rating: currentRating,
            feedback: text,
            text: text,
            studentId: uid,
            userId: uid,
            studentName: activeUser ? (activeUser.displayName || activeUser.email) : 'Guest Student',
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true });

        if (activeUser && activeUser.uid) {
            await db.collection("users").doc(activeUser.uid).set({
                rating: currentRating,
                feedback: text,
                feedbackUpdatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
        }

        // Phase 2: Atomically increment settings/global_stats (handles new votes & edited ratings)
        try {
            const hasPrev = prevRating >= 1 && prevRating <= 5;
            const ratingDelta = hasPrev ? (currentRating - prevRating) : currentRating;
            const countDelta = hasPrev ? 0 : 1;
            await db.collection("settings").doc("global_stats").update({
                ratingSum: firebase.firestore.FieldValue.increment(ratingDelta),
                ratingCount: firebase.firestore.FieldValue.increment(countDelta),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            localStorage.removeItem('mcqs_global_rating_cache_v2');
        } catch (statsErr) {}

        syncUserRatingUI(currentRating, text);
        await loadGlobalRating(true);

        showNotification("✅ Thank you! Your rating & feedback have been saved.");
        closeFeedbackModal();
    } catch(e) {
        showNotification("❌ Failed to submit feedback: " + e.message);
    }
    if (btn) { btn.innerText = savedUserRating > 0 ? "Update Rating & Feedback" : "Submit"; btn.disabled = false; }
}

let activeReportPayload = { questionId: '', questionText: '', path: '' };

function openReportModal(questionId, questionText = '', path = '') {
    if ((!questionText || !path) && typeof currentQuestions !== 'undefined') {
        let found = currentQuestions.find(q => q.id === questionId);
        if (found) {
            questionText = found.question || '';
            path = found.path || '';
        }
    }
    activeReportPayload = { questionId, questionText, path };
    const descEl = document.getElementById('reportDescription');
    if (descEl) descEl.value = '';
    const modal = document.getElementById('reportModal');
    if (modal) modal.style.display = 'flex';
}

function closeReportModal() {
    const modal = document.getElementById('reportModal');
    if (modal) modal.style.display = 'none';
}

let _lastReportSubmitMs = 0;
async function submitReport() {
    if (!activeReportPayload.questionId) { closeReportModal(); return; }
    if (Date.now() - _lastReportSubmitMs < 12000) {
        showNotification("⏳ Please wait a few seconds before submitting another report.");
        return;
    }
    const reason = String(document.getElementById('reportReason')?.value || 'Other').trim().slice(0, 120);
    const description = String(document.getElementById('reportDescription')?.value || '').trim().slice(0, 750);
    const activeAuthUser = (typeof auth !== 'undefined' && auth.currentUser) || currentUser || null;

    try {
        await db.collection("reported_mistakes").add({
            questionId: String(activeReportPayload.questionId).slice(0, 128),
            questionText: String(activeReportPayload.questionText || '').slice(0, 2200),
            path: String(activeReportPayload.path || '').slice(0, 250),
            reason: reason || 'Other',
            description: description,
            studentId: activeAuthUser ? activeAuthUser.uid : 'anonymous',
            studentName: activeAuthUser ? String(activeAuthUser.displayName || activeAuthUser.email || 'Student').slice(0, 110) : 'Guest Student',
            status: 'pending',
            seenByStudent: true,
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });
        _lastReportSubmitMs = Date.now();
        showNotification("🚨 Report submitted! Admin will review this question.");
        closeReportModal();
    } catch (e) {
        showNotification("❌ Failed to submit report: " + e.message);
    }
}

async function openUserReportsModal() {
    const modal = document.getElementById('userReportsModal');
    const listEl = document.getElementById('user-reports-list');
    if (!modal || !listEl) return;
    modal.style.display = 'flex';

    if (!currentUser) {
        listEl.innerHTML = `<p style="color:var(--text-muted); text-align:center; padding:20px;">Please sign in to track your submitted reports.</p>`;
        return;
    }

    listEl.innerHTML = `<p style="color:var(--primary-yellow); text-align:center; padding:20px;">Loading your reports...</p>`;
    try {
        const snap = await db.collection("reported_mistakes")
            .where("studentId", "==", currentUser.uid)
            .get();

        if (snap.empty) {
            listEl.innerHTML = `<p style="color:var(--text-muted); text-align:center; padding:20px;">You haven't reported any questions yet.</p>`;
            return;
        }

        let items = [];
        let unseenBatch = db.batch();
        let hasUnseen = false;

        snap.forEach(doc => {
            let d = doc.data();
            items.push({ id: doc.id, ...d });
            if (d.seenByStudent === false) {
                unseenBatch.update(doc.ref, { seenByStudent: true });
                hasUnseen = true;
            }
        });

        items.sort((a, b) => (b.timestamp?.toMillis() || 0) - (a.timestamp?.toMillis() || 0));

        listEl.innerHTML = items.map(r => {
            let isResolved = r.status === 'resolved';
            let statusBadge = isResolved
                ? `<span style="background:rgba(16,185,129,0.15); color:var(--correct-green); padding:3px 8px; border-radius:6px; font-size:11px; font-weight:bold;">✅ Resolved by Admin</span>`
                : `<span style="background:rgba(253,184,19,0.15); color:var(--primary-yellow); padding:3px 8px; border-radius:6px; font-size:11px; font-weight:bold;">⏳ Under Review</span>`;
            return `
            <div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:10px; padding:14px; margin-bottom:10px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                    <span style="font-size:11px; color:var(--text-secondary);">${window.escapeHtml(r.path || 'General')}</span>
                    ${statusBadge}
                </div>
                <div style="font-size:13px; color:var(--text-primary); font-weight:600; margin-bottom:6px;">${window.sanitizeHtml(r.questionText || 'Reported Question')}</div>
                <div style="font-size:12px; color:var(--status-danger);">Issue: ${window.escapeHtml(r.reason)} ${r.description ? `— ${window.escapeHtml(r.description)}` : ''}</div>
            </div>`;
        }).join('');

        if (hasUnseen) {
            await unseenBatch.commit();
            const profileDot = document.getElementById('profileNotifDot');
            const reportDot = document.getElementById('reportMenuDot');
            if (profileDot) profileDot.style.display = 'none';
            if (reportDot) reportDot.style.display = 'none';
        }
    } catch (e) {
        listEl.innerHTML = `<p style="color:var(--wrong-red); text-align:center;">Error loading reports: ${e.message}</p>`;
    }
}

function closeUserReportsModal() {
    const modal = document.getElementById('userReportsModal');
    if (modal) modal.style.display = 'none';
}

function openStreakModal() {
    const streakDisplay = document.getElementById('nav-streak-display');
    const modalCount = document.getElementById('modalStreakCount');
    if(streakDisplay && modalCount) modalCount.innerText = streakDisplay.innerText;
    document.getElementById('streakModal').style.display = 'flex';
}
function closeStreakModal() {
    document.getElementById('streakModal').style.display = 'none';
}

function openSearch() {
    const wrapper = document.getElementById('searchWrapper');
    if(wrapper) {
        wrapper.classList.add('active');
        const input = document.getElementById('searchInput');
        if (input) input.focus();
    }
}
function closeSearch() {
    const wrapper = document.getElementById('searchWrapper');
    const suggestions = document.getElementById('searchSuggestions');
    if(wrapper) wrapper.classList.remove('active');
    if(suggestions) suggestions.style.display = 'none';
}
let searchTimeout;
let _mcqsHoldSearchNotice = false;

function delayCloseSearch() {
    clearTimeout(searchTimeout);
    if (_mcqsHoldSearchNotice) return;
    searchTimeout = setTimeout(() => {
        const wrapper = document.getElementById('searchWrapper');
        if (wrapper && !wrapper.contains(document.activeElement)) {
            closeSearch();
        }
    }, 250);
}

let _liveSearchDebounceTimer = null;
const _liveSearchMemoCache = new Map();

function _findMatchingTopicsForNavbar(qLower) {
    const topicMatchesMap = new Map();
    const deletedSet = new Set((topicOverrides && topicOverrides.deletedPaths) || []);

    function scanTopics(obj, pathArr = []) {
        for (let k in obj) {
            if (k === "Daily Quiz Challenge") continue;
            let nextPath = [...pathArr, k];
            let fullStr = nextPath.join(' > ');
            if (deletedSet.has(fullStr)) continue;
            let dispName = getTopicDisplayName(nextPath, k).toLowerCase();
            if (k.toLowerCase().includes(qLower) || dispName.includes(qLower)) {
                topicMatchesMap.set(fullStr, nextPath);
            }
            if (obj[k] && typeof obj[k] === 'object' && !Array.isArray(obj[k])) {
                scanTopics(obj[k], nextPath);
            }
        }
    }
    scanTopics(appData);

    Object.keys(customTopicTypes).forEach(fullStr => {
        if (deletedSet.has(fullStr) || fullStr.startsWith("Daily Quiz Challenge")) return;
        let parts = fullStr.split(' > ').filter(Boolean);
        let leafRaw = parts[parts.length - 1] || '';
        let leafDisp = getTopicDisplayName(parts, leafRaw).toLowerCase();
        if ((leafRaw.toLowerCase().includes(qLower) || leafDisp.includes(qLower)) && !topicMatchesMap.has(fullStr)) {
            topicMatchesMap.set(fullStr, parts);
        }
    });

    return Array.from(topicMatchesMap.values());
}

function _isLikelyQuestionQuery(rawQuery, topicMatchCount = 0) {
    const q = String(rawQuery || '').trim();
    if (!q) return false;
    const words = q.split(/\s+/).filter(Boolean);
    const endsWithQMark = /\?\s*$/.test(q);
    const startsWithQuestionWord = /^(?:what|why|how|which|when|where|who|whom|whose|can|could|does|do|did|is|are|was|were|will|would|should|define|explain|describe|state|calculate|find|derive|prove|solve|compare|distinguish|differentiate|name|list|give|write|identify|select|choose|observe|according\s+to|in\s+which|if\s+a|a\s+body|an\s+object|assertion|statement)\b/i.test(q);
    const hasMcqOptions = /\([A-D]\)|\b[A-D]\)\s+/i.test(q);

    if (endsWithQMark && words.length >= 2) return true;
    if (hasMcqOptions) return true;
    if (startsWithQuestionWord && words.length >= 3) return true;
    if (topicMatchCount === 0 && (words.length >= 4 || q.length >= 26)) return true;
    return false;
}

window.redirectSearchQueryToAskAI = function(encodedQuery) {
    const query = decodeURIComponent(encodedQuery || '').trim();
    _mcqsHoldSearchNotice = false;
    const searchInp = document.getElementById('searchInput');
    if (searchInp) searchInp.value = '';
    closeSearch();

    // On Mobile Website (browser), Ask AI is an Installed App exclusive
    const isMobWeb = window.McqsViewDispatcher && window.McqsViewDispatcher.getMode() === 'mobile-web';
    if (isMobWeb) {
        if (typeof window.handleMobileWebUniversalInstall === 'function') {
            window.handleMobileWebUniversalInstall();
        } else if (typeof showNotification === 'function') {
            showNotification('📲 Install the free MCQsPrep App to use Ask AI Tutor!');
        }
        return;
    }

    if (typeof window.openAIModal === 'function') {
        window.openAIModal();
        setTimeout(async () => {
            const aiInput = document.getElementById('aiTextInput');
            if (aiInput && query) {
                aiInput.value = query;
                if (typeof autoExpandTextarea === 'function') autoExpandTextarea(aiInput);
                aiInput.focus();
                if (typeof window.handleAIFuzzySuggestions === 'function') {
                    await window.handleAIFuzzySuggestions();
                }
            }
        }, 120);
    }
};

function _showQuestionInAskAINotice(suggestionsEl, rawQuery) {
    const isMobWeb = window.McqsViewDispatcher && window.McqsViewDispatcher.getMode() === 'mobile-web';
    const safeQ = window.escapeHtml ? window.escapeHtml(rawQuery.length > 90 ? rawQuery.slice(0, 90) + '...' : rawQuery) : rawQuery;
    const encodedQ = encodeURIComponent(rawQuery);

    const cardBg = isMobWeb ? '#eff6ff' : 'rgba(253, 184, 19, 0.08)';
    const cardBorder = isMobWeb ? '#bfdbfe' : 'rgba(253, 184, 19, 0.45)';
    const titleColor = isMobWeb ? '#1d4ed8' : '#fdb813';
    const textColor = isMobWeb ? '#334155' : '#cbd5e1';
    const btnBg = isMobWeb ? 'linear-gradient(135deg, #2563eb, #1d4ed8)' : 'linear-gradient(135deg, #fdb813, #f59e0b)';
    const btnColor = isMobWeb ? '#ffffff' : '#000000';
    const btnLabel = isMobWeb ? '📲 Install App to Use Ask AI Tutor →' : '✨ Search Question in Ask AI Tutor →';

    _mcqsHoldSearchNotice = true;
    clearTimeout(searchTimeout);

    suggestionsEl.innerHTML = `
        <div style="padding:14px; background:${cardBg}; border-bottom:1px solid ${cardBorder};">
            <div style="font-size:12.5px; font-weight:900; color:${titleColor}; margin-bottom:5px;">
                ✨ Looking for a Question? Use Ask AI Tutor!
            </div>
            <div style="font-size:12px; color:${textColor}; line-height:1.45; margin-bottom:10px;">
                This search bar is for finding <b>exams, subjects &amp; chapters</b> only. Search <i>"${safeQ}"</i> inside <b>Ask AI Tutor</b> for live question suggestions &amp; step-by-step answers.
            </div>
            <button type="button"
                onmousedown="event.preventDefault(); redirectSearchQueryToAskAI('${encodedQ}')"
                onclick="redirectSearchQueryToAskAI('${encodedQ}')"
                style="width:100%; background:${btnBg}; color:${btnColor}; border:none; border-radius:9px; padding:10px 12px; font-size:12.5px; font-weight:900; cursor:pointer; font-family:inherit;">
                ${btnLabel}
            </button>
        </div>
    `;
    suggestionsEl.style.display = 'block';

    if (typeof showNotification === 'function') {
        showNotification('✨ Topic search only — please search questions in Ask AI Tutor!');
    }
}

window.handleLiveSearchKeydown = function(event) {
    if (!event || (event.key !== 'Enter' && event.keyCode !== 13)) return;
    event.preventDefault();

    const inputEl = document.getElementById('searchInput');
    const suggestions = document.getElementById('searchSuggestions');
    if (!inputEl || !suggestions) return;

    const rawQuery = inputEl.value.trim();
    if (!rawQuery) return;

    clearTimeout(_liveSearchDebounceTimer);
    const topicMatches = _findMatchingTopicsForNavbar(rawQuery.toLowerCase());

    if (_isLikelyQuestionQuery(rawQuery, topicMatches.length)) {
        _showQuestionInAskAINotice(suggestions, rawQuery);
        return;
    }

    if (topicMatches.length > 0) {
        _mcqsHoldSearchNotice = false;
        const encodedPath = topicMatches[0].map(encodeURIComponent).join('/');
        window.location.hash = '#/path/' + encodedPath;
        closeSearch();
        return;
    }

    // No matching topic on Enter: gently guide user to Ask AI Tutor
    _showQuestionInAskAINotice(suggestions, rawQuery);
};

// Close held Ask-AI search notice if user taps anywhere outside #searchWrapper
if (!window._mcqsSearchOutsideClickBound) {
    window._mcqsSearchOutsideClickBound = true;
    document.addEventListener('click', (e) => {
        if (!_mcqsHoldSearchNotice) return;
        const wrapper = document.getElementById('searchWrapper');
        if (wrapper && !wrapper.contains(e.target)) {
            _mcqsHoldSearchNotice = false;
            closeSearch();
        }
    });
}

function handleLiveSearch() {
    const inputEl = document.getElementById('searchInput');
    const suggestions = document.getElementById('searchSuggestions');
    if (!inputEl || !suggestions) return;

    _mcqsHoldSearchNotice = false;
    const rawQuery = inputEl.value.trim();
    if (rawQuery.length < 2) {
        clearTimeout(_liveSearchDebounceTimer);
        suggestions.style.display = 'none';
        return;
    }

    clearTimeout(_liveSearchDebounceTimer);
    _liveSearchDebounceTimer = setTimeout(() => {
        const qLower = rawQuery.toLowerCase();

        if (_liveSearchMemoCache.has(qLower)) {
            suggestions.innerHTML = _liveSearchMemoCache.get(qLower);
            suggestions.style.display = 'block';
            return;
        }

        // Strict Topic/Chapter-Only Live Suggestions (0 questions, 0 Firestore reads)
        const topicMatches = _findMatchingTopicsForNavbar(qLower);
        let html = '';

        topicMatches.slice(0, 8).forEach((pathArr) => {
            let fullStr = pathArr.join(' > ');
            let leaf = getTopicDisplayName(pathArr);
            let customIcon = getTopicDisplayIcon(pathArr);
            let smartIcon = (customIcon && customIcon !== 'NONE') ? customIcon : getAutomaticIconForName(leaf, null, fullStr);
            let safeLeaf = window.escapeHtml(leaf);
            let safeTrail = window.escapeHtml(getTopicDisplayTrail(pathArr, ' > '));
            let safeJson = window.escapeHtml(JSON.stringify(pathArr));
            html += `<div class="search-result-item" data-mcqs-action="search-nav" data-mcqs-trigger="mousedown" data-path-json="${safeJson}">
                <div style="font-size:13px; color:var(--primary-yellow); font-weight:700; margin-bottom:2px;">${smartIcon} ${safeLeaf}</div>
                <div style="font-size:11px; color:var(--text-muted);">${safeTrail}</div>
            </div>`;
        });

        if (!html) {
            html = `<div style="padding:14px 16px; color:var(--text-muted); font-size:12.5px; line-height:1.45;">
                No matching topics or chapters found.<br>
                <span style="font-size:11.5px; opacity:0.85;">Searching a question? Press <b>Enter</b> to open in <b>✨ Ask AI Tutor</b>.</span>
            </div>`;
        }

        _liveSearchMemoCache.set(qLower, html);
        suggestions.innerHTML = html;
        suggestions.style.display = 'block';
    }, 220);
}

// ==========================================
// 7. COMPLETE ARCHITECTURAL UI SUITE (QUIZ BACK-BAR, MODERNIZED ANALYTICS & LEADERBOARDS,
//    FLOATING CENTER PILL NAV, ANTI-CHEAT AI HIDER, COLOR-CODED DIAGNOSTICS & STREAK ENGINE)
// ==========================================
(function initMCQsPrepCompleteModernSuiteV10() {
    if (window._mcqsCompleteModernSuiteLoadedV10) return;
    window._mcqsCompleteModernSuiteLoadedV10 = true;

    function injectCompleteModernSuiteStyles() {
        if (window.__mcqsDesignSystem2Active || document.getElementById('mcqs-complete-modern-styles-v10')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-complete-modern-styles-v10';
        st.textContent = `
            /* ==========================================
               1. GLOBAL OVERFLOW GUARD & VIEWPORT FIXED RESET
               ========================================== */
            html, body {
                max-width: 100vw !important;
                overflow-x: hidden !important;
                box-sizing: border-box !important;
                transform: none !important;
                perspective: none !important;
                filter: none !important;
                backdrop-filter: none !important;
            }
            *, *::before, *::after {
                box-sizing: border-box;
            }

            /* ==========================================
               2. QUESTION PRACTICE PAGE: HIDE MAIN NAVBAR & ASK AI, SHOW QUIZ BACK BAR (FIXES IMAGE 1)
               ========================================== */
            body.mcqs-quiz-screen-active .navbar,
            body.mcqs-quiz-screen-active #mcqsWebCenterNavPills,
            body.mcqs-quiz-screen-active #breadcrumb-text,
            body.mcqs-quiz-screen-active .mobile-web-subnav,
            body.mcqs-quiz-screen-active #dynamic-back-container,
            body.mcqs-quiz-screen-active #ai-floating-btn,
            body.mcqs-quiz-screen-active #mobileAppDock {
                display: none !important;
                visibility: hidden !important;
                opacity: 0 !important;
                pointer-events: none !important;
            }
            body.mcqs-quiz-screen-active .container {
                padding-top: 14px !important;
            }

            /* Dedicated Quiz Top Navigation & Back Bar */
            .mcqs-quiz-top-backbar {
                display: flex;
                justify-content: space-between;
                align-items: center;
                flex-wrap: wrap;
                gap: 10px;
                background: linear-gradient(145deg, #0f1629, #090d18);
                border: 1.5px solid rgba(253, 184, 19, 0.38);
                border-radius: 14px;
                padding: 10px 16px;
                margin-bottom: 14px;
                box-shadow: 0 10px 28px rgba(0, 0, 0, 0.6);
            }
            .mcqs-quiz-exit-btn {
                background: rgba(253, 184, 19, 0.16);
                color: #fdb813;
                border: 1.5px solid rgba(253, 184, 19, 0.55);
                padding: 7px 14px;
                border-radius: 999px;
                font-size: 12.5px;
                font-weight: 900;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                gap: 6px;
                transition: all 0.18s ease;
                font-family: inherit;
            }
            .mcqs-quiz-exit-btn:hover {
                background: #fdb813;
                color: #000000;
                transform: translateX(-2px);
            }

            /* Hide Ask AI button in any Practice Paper / Mock Test folder */
            body.hide-ai-btn #ai-floating-btn,
            body.mcqs-anti-cheat-active #ai-floating-btn,
            html.is-standalone-pwa body.hide-ai-btn #ai-floating-btn,
            html.is-standalone-pwa body.mcqs-anti-cheat-active #ai-floating-btn {
                display: none !important;
                visibility: hidden !important;
                opacity: 0 !important;
                pointer-events: none !important;
            }
            body.mcqs-anti-cheat-active .ai-tab-inner {
                opacity: 0.25 !important;
                pointer-events: none !important;
            }

            /* ==========================================
               3. NORMAL SCROLLING TOP BAR + BODY-LEVEL FLOATING CENTER PILL BAR
               ========================================== */
            @media (min-width: 861px) {
                body {
                    padding-top: 0 !important;
                }
                .navbar {
                    position: relative !important;
                    top: auto !important;
                    left: auto !important;
                    right: auto !important;
                    z-index: 4000 !important;
                    display: flex !important;
                    align-items: center !important;
                    justify-content: space-between !important;
                    gap: 12px !important;
                    height: 62px !important;
                    padding: 0 22px !important;
                    width: 100% !important;
                    background: rgba(7, 10, 19, 0.92) !important;
                    border-bottom: 1px solid rgba(255, 255, 255, 0.07) !important;
                }
                .nav-left, .nav-right {
                    display: flex !important;
                    align-items: center !important;
                    gap: 8px !important;
                    flex-shrink: 0 !important;
                }
                .nav-badges-group {
                    display: flex !important;
                    align-items: center !important;
                    gap: 6px !important;
                    flex-shrink: 0 !important;
                }
                .nav-right > .nav-link-item {
                    display: none !important;
                }
                html.is-standalone-pwa .navbar .hide-in-app-mode:not(.nav-link-item):not(#installAppBtn),
                html.is-standalone-pwa body:not(.hide-ai-btn):not(.mcqs-anti-cheat-active):not(.mcqs-quiz-screen-active) #ai-floating-btn {
                    display: inline-flex !important;
                }

                /* Mounted directly on document.body so it floats 100% of the time on scroll */
                #mcqsWebCenterNavPills {
                    position: fixed !important;
                    top: 11px !important;
                    left: 50%;
                    transform: translateX(-50%);
                    transform-origin: center center;
                    z-index: 99990 !important;
                    display: inline-flex !important;
                    align-items: center !important;
                    gap: 2px !important;
                    background: rgba(13, 18, 30, 0.95) !important;
                    backdrop-filter: blur(18px) !important;
                    -webkit-backdrop-filter: blur(18px) !important;
                    border: 1.5px solid rgba(253, 184, 19, 0.42) !important;
                    border-radius: 999px !important;
                    padding: 4px 6px !important;
                    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.85), 0 0 20px rgba(253, 184, 19, 0.16) !important;
                    white-space: nowrap !important;
                    transition: left 0.12s ease, transform 0.12s ease, opacity 0.18s ease !important;
                }
                body.admin-mode #mcqsWebCenterNavPills {
                    display: none !important;
                }
                body.mcqs-search-open #mcqsWebCenterNavPills,
                body:has(#searchWrapper.active) #mcqsWebCenterNavPills {
                    display: none !important;
                    opacity: 0 !important;
                    visibility: hidden !important;
                    pointer-events: none !important;
                }
                #searchWrapper.active {
                    z-index: 5200 !important;
                }
            }

            /* Mobile Navbar Safety (Permanently Fixed on Scroll, Zero Top Gap) */
            @media (max-width: 860px) {
                html, body {
                    overflow-x: hidden !important;
                    overflow-x: clip !important;
                    max-width: 100vw !important;
                }
                html body:not(.mcqs-quiz-screen-active),
                html.is-standalone-pwa body:not(.mcqs-quiz-screen-active) {
                    padding-top: 56px !important;
                }
                html body.mcqs-quiz-screen-active,
                html.is-standalone-pwa body.mcqs-quiz-screen-active {
                    padding-top: 0 !important;
                }
                html body .navbar,
                html.is-standalone-pwa body .navbar {
                    position: fixed !important;
                    top: 0 !important;
                    left: 0 !important;
                    right: 0 !important;
                    margin: 0 !important;
                    transform: none !important;
                    z-index: 9900 !important;
                    width: 100vw !important;
                    max-width: 100vw !important;
                    height: 56px !important;
                    padding: 0 12px !important;
                    gap: 6px !important;
                    background: rgba(7, 10, 19, 0.96) !important;
                    backdrop-filter: blur(18px) !important;
                    -webkit-backdrop-filter: blur(18px) !important;
                    border-bottom: 1px solid rgba(253, 184, 19, 0.24) !important;
                    box-shadow: 0 6px 22px rgba(0, 0, 0, 0.75) !important;
                    box-sizing: border-box !important;
                }
                html body.mcqs-quiz-screen-active .navbar,
                html body.mcqs-any-modal-open .navbar,
                html.is-standalone-pwa body.mcqs-quiz-screen-active .navbar,
                html.is-standalone-pwa body.mcqs-any-modal-open .navbar {
                    display: none !important;
                    visibility: hidden !important;
                    opacity: 0 !important;
                    pointer-events: none !important;
                }
                .nav-left {
                    min-width: 0 !important;
                    flex-shrink: 1 !important;
                    gap: 6px !important;
                }
                .nav-right {
                    flex-shrink: 0 !important;
                    gap: 6px !important;
                }
                #mcqsWebCenterNavPills {
                    display: none !important;
                }
            }

            .web-nav-pill-btn {
                background: transparent;
                border: none;
                color: #cbd5e1;
                font-size: 12px;
                font-weight: 700;
                padding: 5px 10px;
                border-radius: 999px;
                cursor: pointer;
                transition: all 0.18s ease;
                display: inline-flex;
                align-items: center;
                gap: 4px;
                font-family: inherit;
                white-space: nowrap;
            }
            .web-nav-pill-btn:hover {
                color: #ffffff;
                background: rgba(255, 255, 255, 0.08);
            }
            .web-nav-pill-cta {
                background: linear-gradient(135deg, #fdb813, #f59e0b) !important;
                color: #000000 !important;
                font-weight: 800 !important;
                padding: 5px 12px !important;
                box-shadow: 0 0 14px rgba(253, 184, 19, 0.35);
            }
            .web-courses-dropdown-wrap {
                position: relative;
            }
            .web-courses-dropdown-menu {
                display: none;
                position: absolute;
                top: calc(100% + 10px);
                left: 0;
                min-width: 250px;
                background: #0d1322;
                border: 1px solid rgba(253, 184, 19, 0.45);
                border-radius: 14px;
                padding: 8px;
                box-shadow: 0 20px 45px rgba(0, 0, 0, 0.92);
                z-index: 99999;
            }
            .web-courses-dropdown-wrap:hover .web-courses-dropdown-menu,
            .web-courses-dropdown-wrap.open .web-courses-dropdown-menu {
                display: block;
            }
            .web-course-drop-item {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                padding: 10px 12px;
                border-radius: 10px;
                color: #f1f5f9;
                font-size: 13px;
                font-weight: 700;
                cursor: pointer;
                transition: background 0.15s ease;
            }
            .web-course-drop-item:hover {
                background: rgba(253, 184, 19, 0.15);
                color: #fdb813;
            }

            /* ==========================================
               4. COMPACT, SINGLE-BORDER SEARCH BAR
               ========================================== */
            #searchWrapper {
                position: relative !important;
                display: flex !important;
                align-items: center !important;
                background: transparent !important;
                border: none !important;
                padding: 0 !important;
                margin: 0 0 0 auto !important;
                box-shadow: none !important;
                width: auto !important;
                flex-shrink: 0 !important;
            }
            #searchWrapper.active .search-icon-btn {
                display: none !important;
            }
            #searchWrapper:not(.active) .search-input-container {
                display: none !important;
            }
            #searchWrapper.active .search-input-container {
                position: relative !important;
                top: auto !important;
                right: auto !important;
                left: auto !important;
                bottom: auto !important;
                transform: none !important;
                display: inline-flex !important;
                align-items: center !important;
                width: 210px !important;
                height: 34px !important;
                background: #0d1322 !important;
                border: 1.5px solid #fdb813 !important;
                border-radius: 999px !important;
                padding: 0 6px 0 12px !important;
                margin: 0 !important;
                box-shadow: 0 4px 16px rgba(0, 0, 0, 0.55) !important;
                box-sizing: border-box !important;
            }
            #searchWrapper.active #searchInput {
                flex: 1 1 auto !important;
                width: 100% !important;
                min-width: 0 !important;
                height: 100% !important;
                background: transparent !important;
                border: none !important;
                outline: none !important;
                box-shadow: none !important;
                color: #ffffff !important;
                font-size: 12.5px !important;
                font-weight: 500 !important;
                padding: 0 6px 0 0 !important;
                margin: 0 !important;
                border-radius: 0 !important;
            }
            #searchWrapper.active .search-close-btn {
                position: static !important;
                transform: none !important;
                background: rgba(239, 68, 68, 0.18) !important;
                color: #ef4444 !important;
                border: 1px solid rgba(239, 68, 68, 0.38) !important;
                width: 21px !important;
                height: 21px !important;
                border-radius: 50% !important;
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                cursor: pointer !important;
                flex-shrink: 0 !important;
                font-size: 10.5px !important;
                padding: 0 !important;
                margin: 0 !important;
            }
            #searchWrapper.active #searchSuggestions {
                position: absolute !important;
                top: calc(100% + 8px) !important;
                right: 0 !important;
                left: auto !important;
                width: 330px !important;
                max-width: 92vw !important;
                background: #0d1527 !important;
                border: 1px solid rgba(253, 184, 19, 0.45) !important;
                border-radius: 12px !important;
                box-shadow: 0 18px 45px rgba(0, 0, 0, 0.92) !important;
                max-height: 350px !important;
                overflow-y: auto !important;
                z-index: 9999 !important;
            }
            @media (max-width: 860px) {
                #searchWrapper.active {
                    position: fixed !important;
                    top: 9px !important;
                    left: 12px !important;
                    right: 12px !important;
                    width: calc(100vw - 24px) !important;
                    z-index: 99999 !important;
                }
                #searchWrapper.active .search-input-container {
                    width: 100% !important;
                    height: 38px !important;
                }
                #searchWrapper.active #searchSuggestions {
                    left: 0 !important;
                    right: 0 !important;
                    width: 100% !important;
                }
            }

            #loginNavBtn {
                white-space: nowrap !important;
                flex-shrink: 0 !important;
                padding: 7px 14px !important;
                border-radius: 999px !important;
                font-weight: 800 !important;
                font-size: 12.5px !important;
                background: #fdb813 !important;
                color: #000000 !important;
                border: none !important;
                box-shadow: 0 4px 14px rgba(253, 184, 19, 0.35) !important;
                align-items: center !important;
                gap: 6px !important;
                cursor: pointer !important;
            }
            #loginNavBtn img {
                width: 15px !important;
                height: 15px !important;
                background: #fff;
                border-radius: 50%;
                padding: 2px;
            }

            /* ==========================================
               5. CONTAINER & HOME / INNER WORKSPACE LAYOUT
               ========================================== */
            .container {
                width: 100% !important;
                max-width: 1400px !important;
                margin: 0 auto !important;
                padding: 0 24px 100px 24px !important;
                box-sizing: border-box !important;
                display: block !important;
            }
            .main-content, #dynamic-content {
                width: 100% !important;
                max-width: 100% !important;
                min-width: 0 !important;
                box-sizing: border-box !important;
            }
            #main-sidebar {
                display: none !important;
            }
            @media (max-width: 768px) {
                .container {
                    padding: 0 12px 105px 12px !important;
                }
            }

            .mcqs-home-master-stack {
                display: flex;
                flex-direction: column;
                gap: 22px;
                width: 100%;
                max-width: 100%;
            }
            .mcqs-tier-hero { order: 1; min-width: 0; width: 100%; }
            .mcqs-tier-workspaces { order: 2; min-width: 0; width: 100%; }
            .mcqs-tier-studios { order: 3; min-width: 0; width: 100%; }

            .mcqs-arch-surface {
                position: relative;
                width: 100%;
                max-width: 100%;
                min-width: 0;
                background-color: #080b12;
                background-image:
                    radial-gradient(circle at 78% 20%, rgba(253, 184, 19, 0.13) 0%, transparent 52%),
                    radial-gradient(circle at 16% 82%, rgba(56, 189, 248, 0.09) 0%, transparent 48%),
                    linear-gradient(to right, rgba(255, 255, 255, 0.026) 1px, transparent 1px),
                    linear-gradient(to bottom, rgba(255, 255, 255, 0.026) 1px, transparent 1px);
                background-size: 100% 100%, 100% 100%, 46px 46px, 46px 46px;
                border: 1px solid rgba(253, 184, 19, 0.28);
                border-radius: 20px;
                padding: 26px 28px;
                box-shadow: 0 18px 50px rgba(0, 0, 0, 0.65);
                box-sizing: border-box;
            }
            .mcqs-hero-grid {
                display: grid;
                grid-template-columns: minmax(0, 0.96fr) minmax(0, 1.04fr);
                gap: 26px;
                align-items: stretch;
                width: 100%;
            }
            .mcqs-hero-left-col {
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                min-width: 0;
            }
            .mcqs-status-pill {
                display: inline-flex;
                align-items: center;
                gap: 8px;
                background: rgba(255, 255, 255, 0.04);
                border: 1px solid rgba(253, 184, 19, 0.42);
                border-radius: 999px;
                padding: 5px 13px;
                font-size: 11.5px;
                font-weight: 800;
                color: #e2e8f0;
                margin-bottom: 12px;
                max-width: 100%;
                flex-wrap: wrap;
            }
            .mcqs-pulse-dot {
                width: 8px;
                height: 8px;
                border-radius: 50%;
                background: #fdb813;
                box-shadow: 0 0 10px #fdb813;
                flex-shrink: 0;
                animation: mcqsPulseAnim 1.5s infinite alternate;
            }
            .mcqs-hero-title {
                font-size: clamp(24px, 3.1vw, 42px);
                font-weight: 900;
                line-height: 1.1;
                letter-spacing: -0.6px;
                color: #ffffff;
                margin: 0 0 12px 0;
            }
            .mcqs-gold-word {
                color: #fdb813;
                text-shadow: 0 0 24px rgba(253, 184, 19, 0.35);
                display: inline-block;
                transition: opacity 0.24s ease, transform 0.24s ease;
            }
            .mcqs-hero-desc {
                color: #94a3b8;
                font-size: 13.8px;
                line-height: 1.6;
                margin: 0 0 18px 0;
            }
            .mcqs-cta-row {
                display: flex;
                flex-wrap: nowrap;
                gap: 8px;
                margin-bottom: 18px;
            }
            .mcqs-btn-gold {
                background: linear-gradient(135deg, #fdb813 0%, #f59e0b 100%);
                color: #000000;
                border: none;
                padding: 10px 15px;
                border-radius: 11px;
                font-size: 12.5px;
                font-weight: 900;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                white-space: nowrap;
                box-shadow: 0 8px 22px rgba(253, 184, 19, 0.3);
                transition: transform 0.18s ease, box-shadow 0.18s ease;
            }
            .mcqs-btn-gold:hover {
                transform: translateY(-2px);
                box-shadow: 0 12px 28px rgba(253, 184, 19, 0.45);
            }
            .mcqs-btn-glass {
                background: rgba(255, 255, 255, 0.05);
                color: #ffffff;
                border: 1px solid rgba(255, 255, 255, 0.16);
                padding: 10px 14px;
                border-radius: 11px;
                font-size: 12.5px;
                font-weight: 800;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                white-space: nowrap;
                transition: all 0.18s ease;
            }
            .mcqs-btn-glass:hover {
                border-color: #38bdf8;
                background: rgba(56, 189, 248, 0.12);
                color: #38bdf8;
            }
            .mcqs-kpi-strip {
                display: grid;
                grid-template-columns: repeat(4, minmax(0, 1fr));
                gap: 8px;
                padding-top: 14px;
                border-top: 1px solid rgba(255, 255, 255, 0.08);
            }
            .mcqs-kpi-box {
                background: rgba(15, 23, 42, 0.65);
                border: 1px solid rgba(255, 255, 255, 0.08);
                border-radius: 10px;
                padding: 8px 10px;
                min-width: 0;
            }
            .mcqs-kpi-val {
                font-size: 14.5px;
                font-weight: 900;
                color: #ffffff;
            }
            .mcqs-kpi-lbl {
                font-size: 10px;
                color: #94a3b8;
                margin-top: 2px;
                font-weight: 600;
            }

            /* Diagnostic Window */
            .mcqs-diag-window {
                position: relative;
                background: #0f131d;
                border: 1.5px solid rgba(253, 184, 19, 0.38);
                border-radius: 16px;
                padding: 20px 16px 16px 16px;
                box-shadow: 0 18px 45px rgba(0, 0, 0, 0.78);
                height: 100%;
                min-width: 0;
                max-width: 100%;
                box-sizing: border-box;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
            }
            .mcqs-diag-floating-badge {
                position: absolute;
                top: -12px;
                left: 16px;
                background: #171c2b;
                border: 1.5px solid #fdb813;
                border-radius: 999px;
                padding: 3px 12px;
                font-size: 11px;
                font-weight: 800;
                color: #f8fafc;
                display: inline-flex;
                align-items: center;
                gap: 6px;
                box-shadow: 0 8px 20px rgba(0, 0, 0, 0.8);
                z-index: 5;
                max-width: calc(100% - 32px);
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }
            .mcqs-exam-tab-row {
                display: flex;
                gap: 6px;
                flex-wrap: wrap;
                padding-bottom: 8px;
                margin: 6px 0 10px 0;
                border-bottom: 1px solid rgba(255, 255, 255, 0.08);
            }
            .mcqs-exam-tab-pill {
                background: rgba(255, 255, 255, 0.05);
                border: 1px solid rgba(255, 255, 255, 0.12);
                color: #94a3b8;
                padding: 5px 11px;
                border-radius: 7px;
                font-size: 11px;
                font-weight: 800;
                cursor: pointer;
                transition: 0.18s;
            }
            .mcqs-exam-tab-pill.active {
                background: rgba(253, 184, 19, 0.18);
                border-color: #fdb813;
                color: #fdb813;
            }
            .mcqs-diag-grid {
                display: grid;
                grid-template-columns: minmax(0, 1.12fr) minmax(0, 0.88fr);
                gap: 10px;
                width: 100%;
            }
            .mcqs-diag-subcard {
                background: #151a28;
                border: 1px solid rgba(255, 255, 255, 0.08);
                border-radius: 12px;
                padding: 12px;
                min-width: 0;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
            }

            /* Home Exam Workspaces + Quick Links */
            .mcqs-home-workspace-grid {
                display: grid;
                grid-template-columns: minmax(0, 1.42fr) minmax(0, 0.58fr);
                gap: 20px;
                align-items: stretch;
                width: 100%;
            }
            .mcqs-exam-cards-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 14px;
                width: 100%;
            }
            .mcqs-modern-exam-card {
                background: linear-gradient(155deg, rgba(21, 28, 46, 0.96), rgba(11, 15, 26, 0.98));
                border: 1.5px solid var(--exam-border, rgba(255, 255, 255, 0.12));
                border-left: 5px solid var(--exam-color, #fdb813);
                border-radius: 16px;
                padding: 16px;
                box-shadow: 0 8px 24px rgba(0, 0, 0, 0.42);
                transition: transform 0.18s ease, box-shadow 0.18s ease;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                cursor: pointer;
                min-width: 0;
                max-width: 100%;
                overflow: hidden;
            }
            .mcqs-modern-exam-card:hover {
                transform: translateY(-2px);
                box-shadow: 0 12px 28px var(--exam-glow, rgba(253, 184, 19, 0.22));
            }
            .mcqs-subfolder-chip-row {
                display: flex;
                flex-wrap: wrap;
                gap: 6px;
                width: 100%;
            }
            .mcqs-subfolder-chip {
                background: rgba(255, 255, 255, 0.06);
                border: 1px solid rgba(255, 255, 255, 0.14);
                color: #f1f5f9;
                padding: 5px 10px;
                border-radius: 8px;
                font-size: 11px;
                font-weight: 700;
                cursor: pointer;
                transition: all 0.15s ease;
                display: inline-flex;
                align-items: center;
                gap: 5px;
                max-width: 100%;
            }
            .mcqs-subfolder-chip:hover {
                background: var(--exam-bg, rgba(253, 184, 19, 0.18));
                border-color: var(--exam-color, #fdb813);
                color: #ffffff;
            }

            .mcqs-links-list-grid {
                display: flex;
                flex-direction: column;
                gap: 9px;
                width: 100%;
            }
            .mcqs-modern-link-item {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                background: linear-gradient(145deg, var(--link-bg, rgba(56,189,248,0.12)), rgba(13, 19, 34, 0.96));
                border: 1px solid var(--link-border, rgba(56,189,248,0.4));
                border-left: 4px solid var(--link-color, #38bdf8);
                border-radius: 12px;
                padding: 11px 14px;
                cursor: pointer;
                min-width: 0;
                width: 100%;
                transition: transform 0.15s ease, box-shadow 0.15s ease;
            }
            .mcqs-modern-link-item:hover {
                transform: translateX(3px);
                box-shadow: 0 6px 16px var(--link-glow, rgba(56,189,248,0.22));
            }

            /* Custom Mock Studio & Smart Mistake Clinic Split Grid */
            .mcqs-studios-split-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 20px;
                align-items: stretch;
                width: 100%;
                margin-bottom: 20px;
            }
            .mcqs-studio-box, .mcqs-clinic-box {
                background: linear-gradient(150deg, rgba(19, 25, 42, 0.98), rgba(10, 14, 24, 0.99));
                border: 1.5px solid rgba(253, 184, 19, 0.4);
                border-radius: 18px;
                padding: 20px;
                box-shadow: 0 14px 34px rgba(0, 0, 0, 0.52);
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                min-width: 0;
                max-width: 100%;
            }
            .mcqs-clinic-box {
                border-color: rgba(56, 189, 248, 0.42);
            }
            .mcqs-clinic-modes-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 10px;
                margin-bottom: 14px;
            }
            .mcqs-studio-pill-group {
                display: flex;
                gap: 6px;
                flex-wrap: wrap;
                margin-top: 6px;
            }
            .mcqs-studio-opt-pill {
                background: #0b101d;
                border: 1px solid rgba(255, 255, 255, 0.12);
                color: #cbd5e1;
                padding: 6px 11px;
                border-radius: 8px;
                font-size: 11.5px;
                font-weight: 800;
                cursor: pointer;
                transition: 0.15s;
            }
            .mcqs-studio-opt-pill.active {
                background: #fdb813;
                color: #000000;
                border-color: #fdb813;
            }

            /* ==========================================
6. INNER FOLDER COMMAND HEADER & SUBTOPIC CARDS (TOKENIZED)
               ========================================== */
            .mcqs-inner-command-header {
                background-color: var(--bg-card);
                border: 1px solid var(--accent-border);
                border-radius: 18px;
                padding: 20px 24px;
                margin-bottom: 18px;
                box-shadow: var(--shadow-card);
            }
            :root[data-theme="dark"] .mcqs-inner-command-header {
                background-color: #080b12;
                background-image:
                    radial-gradient(circle at 85% 20%, rgba(253, 184, 19, 0.14) 0%, transparent 50%),
                    linear-gradient(to right, rgba(255, 255, 255, 0.025) 1px, transparent 1px),
                    linear-gradient(to bottom, rgba(255, 255, 255, 0.025) 1px, transparent 1px);
                background-size: 100% 100%, 44px 44px, 44px 44px;
                box-shadow: 0 14px 36px rgba(0, 0, 0, 0.55);
            }
            .mcqs-crumb-bar {
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 6px;
                margin-bottom: 12px;
            }
            .mcqs-crumb-pill {
                background: var(--bg-inset);
                border: 1px solid var(--border-strong);
                color: var(--text-secondary);
                padding: 4px 10px;
                border-radius: 999px;
                font-size: 11.5px;
                font-weight: 700;
                cursor: pointer;
                transition: 0.15s;
                display: inline-flex;
                align-items: center;
                gap: 5px;
            }
            .mcqs-crumb-pill:hover {
                border-color: var(--accent-primary);
                color: var(--accent-primary);
                background: var(--accent-soft);
            }
            .mcqs-crumb-pill.active {
                background: var(--accent-soft);
                border-color: var(--accent-border);
                color: var(--accent-primary);
                font-weight: 800;
            }

            .mcqs-inner-subtopics-grid {
                display: grid;
                grid-template-columns: repeat(auto-fill, minmax(295px, 1fr));
                gap: 15px;
                width: 100%;
            }
            html .mcqs-inner-subtopics-grid .mcqs-modern-subtopic-card,
            html.is-standalone-pwa .mcqs-inner-subtopics-grid .mcqs-modern-subtopic-card,
            .mcqs-modern-subtopic-card {
                background: var(--bg-card) !important;
                border: 1.5px solid var(--border-subtle) !important;
                border-left: 5px solid var(--topic-color, var(--accent-primary)) !important;
                border-radius: 16px !important;
                padding: 16px 18px !important;
                box-shadow: var(--shadow-card) !important;
                display: flex !important;
                flex-direction: column !important;
                justify-content: space-between !important;
                align-items: stretch !important;
                text-align: left !important;
                cursor: pointer !important;
                min-width: 0 !important;
                width: 100% !important;
                height: auto !important;
                min-height: 0 !important;
                max-height: none !important;
                overflow: visible !important;
                box-sizing: border-box !important;
                color: var(--text-primary) !important;
                transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease !important;
            }
            .mcqs-modern-subtopic-card > div {
                width: 100% !important;
                box-sizing: border-box !important;
            }
            :root[data-theme="dark"] .mcqs-inner-subtopics-grid .mcqs-modern-subtopic-card,
            :root[data-theme="dark"] .mcqs-modern-subtopic-card {
                background: linear-gradient(155deg, rgba(20, 27, 45, 0.96) 0%, rgba(10, 14, 24, 0.99) 100%) !important;
                border-color: var(--topic-border, rgba(255, 255, 255, 0.12)) !important;
                border-left: 5px solid var(--topic-color, var(--accent-primary)) !important;
                box-shadow: 0 10px 26px rgba(0, 0, 0, 0.45) !important;
            }
            :root[data-theme="light"] .mcqs-inner-subtopics-grid .mcqs-modern-subtopic-card,
            :root[data-theme="light"] .mcqs-modern-subtopic-card {
                background: #ffffff !important;
                border: 1px solid #e2e8f0 !important;
                border-left: 5px solid var(--topic-color, #2563eb) !important;
                box-shadow: 0 3px 12px rgba(15, 23, 42, 0.06) !important;
            }
            .mcqs-modern-subtopic-card:hover {
                transform: translateY(-3px) !important;
                box-shadow: 0 14px 32px var(--topic-glow, var(--accent-glow)) !important;
            }
            :root[data-theme="light"] .mcqs-modern-subtopic-card:hover {
                box-shadow: 0 8px 20px rgba(15, 23, 42, 0.1) !important;
            }
            :root[data-theme="light"] .mcqs-subfolder-chip {
                color: #0f172a !important;
            }

            /* ==========================================
7. MODERNIZED MCQ PRACTICE QUESTION PRESENTATION (#/quiz — TOKENIZED)
               ========================================== */
            .quiz-header {
                background: var(--bg-elevated);
                border: 1px solid var(--border-subtle);
                border-radius: 14px;
                padding: 12px 16px;
                margin-bottom: 14px;
            }
            .question-text, #question-text, .quiz-question-text {
                background: var(--bg-card);
                border: 1px solid var(--border-subtle);
                border-left: 4px solid var(--accent-primary);
                border-radius: 14px;
                padding: 18px 20px;
                font-size: 16px;
                line-height: 1.7;
                color: var(--text-primary);
                margin-bottom: 16px;
                box-shadow: var(--shadow-card);
            }
            :root[data-theme="dark"] .question-text,
            :root[data-theme="dark"] #question-text,
            :root[data-theme="dark"] .quiz-question-text {
                background: linear-gradient(155deg, #111728 0%, #0b0f1a 100%);
            }
            .option-btn, .quiz-option {
                background: var(--bg-card);
                border: 1.5px solid var(--border-strong);
                border-radius: 13px;
                padding: 14px 16px;
                margin-bottom: 10px;
                font-size: 14.5px;
                line-height: 1.55;
                color: var(--text-primary);
                transition: transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;
                box-shadow: var(--shadow-card);
            }
            :root[data-theme="dark"] .option-btn,
            :root[data-theme="dark"] .quiz-option {
                background: linear-gradient(145deg, #131a2c, #0d1220);
            }
            @media (hover: hover) {
                .option-btn:hover:not(:disabled):not(.selected),
                .quiz-option:hover:not(:disabled):not(.selected) {
                    transform: translateX(4px);
                    border-color: var(--accent-primary);
                    box-shadow: 0 6px 20px var(--accent-glow);
                }
            }
            .option-btn.selected, .quiz-option.selected {
                background: var(--accent-soft);
                border: 2px solid var(--accent-primary);
                color: var(--text-primary);
                font-weight: 700;
                box-shadow: 0 0 0 1px var(--accent-border), 0 8px 24px var(--accent-glow);
            }
            .option-btn.selected::after, .quiz-option.selected::after {
                content: '✓';
                margin-left: 10px;
                width: 24px;
                height: 24px;
                border-radius: 50%;
                background: var(--accent-primary);
                color: var(--accent-on-primary);
                font-size: 13px;
                font-weight: 900;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            .option-btn.correct, .quiz-option.correct {
                background: var(--status-success-bg);
                border: 2px solid var(--status-success);
                color: var(--text-primary);
            }
            .option-btn.wrong, .quiz-option.wrong {
                background: var(--status-danger-bg);
                border: 2px solid var(--status-danger);
                color: var(--text-primary);
            }
            .quiz-explanation {
                background: var(--status-success-bg);
                border: 1.5px solid var(--status-success-border);
                border-left: 5px solid var(--status-success);
                border-radius: 14px;
                padding: 16px 18px;
                margin-top: 16px;
                color: var(--text-primary);
                line-height: 1.65;
                box-shadow: var(--shadow-card);
            }

            @keyframes mcqsPulseAnim {
                0% { transform: scale(0.9); opacity: 0.65; }
                100% { transform: scale(1.25); opacity: 1; }
            }

            @media (max-width: 860px) {
                body.mcqs-on-root-home #breadcrumb-text,
                body.mcqs-on-inner-path #breadcrumb-text {
                    display: none !important;
                }
                .mcqs-home-master-stack {
                    gap: 16px;
                }
                .mcqs-tier-workspaces { order: 1; }
                .mcqs-tier-studios { order: 2; }
                .mcqs-tier-hero { order: 3; }

                .mcqs-hero-left-col {
                    display: none !important;
                }
                .mcqs-arch-surface {
                    padding: 14px !important;
                    border-radius: 16px !important;
                    background: #0b0f1a !important;
                }
                .mcqs-hero-grid,
                .mcqs-home-workspace-grid,
                .mcqs-exam-cards-grid,
                .mcqs-studios-split-grid,
                .mcqs-clinic-modes-grid,
                .mcqs-diag-grid,
                .mcqs-inner-subtopics-grid {
                    grid-template-columns: 1fr !important;
                    gap: 12px !important;
                }
                .mcqs-modern-exam-card {
                    padding: 15px !important;
                    border-radius: 14px !important;
                }
                .mcqs-studio-box, .mcqs-clinic-box {
                    padding: 16px !important;
                    border-radius: 16px !important;
                }
                .mcqs-inner-command-header {
                    padding: 15px 14px !important;
                    border-radius: 15px !important;
                }
            }
        `;
        document.head.appendChild(st);
    }

    // ==========================================
    // COLLISION-PROOF FLOATING CENTER PILL BAR ALIGNMENT
    // ==========================================
    function isStrictHomepageView() {
        if (window.McqsRouter && typeof window.McqsRouter.isHome === 'function') {
            return window.McqsRouter.isHome();
        }
        const rawHash = decodeURIComponent(window.location.hash.replace(/^#\/?/, '')).trim();
        const isRootRoute = (!rawHash || rawHash === 'home');
        const isRootPath = (!Array.isArray(currentPath) || currentPath.length === 0);
        return isRootRoute && isRootPath;
    }

    function alignFloatingCenterPillBar() {
        const pillBar = document.getElementById('mcqsWebCenterNavPills');
        if (!pillBar) return;

        const streakBadge = document.querySelector('.nav-streak-badge');
        if (streakBadge && window.innerWidth > 860) {
            streakBadge.style.setProperty('display', 'inline-flex', 'important');
            streakBadge.style.setProperty('visibility', 'visible', 'important');
            streakBadge.style.setProperty('opacity', '1', 'important');
            streakBadge.style.setProperty('flex-shrink', '0', 'important');
        }

        const showOnHomeOnly = isStrictHomepageView() &&
            window.innerWidth > 860 &&
            !document.body.classList.contains('mcqs-quiz-screen-active') &&
            !document.body.classList.contains('mcqs-any-modal-open') &&
            !document.body.classList.contains('admin-mode');

        if (!showOnHomeOnly) {
            pillBar.style.setProperty('display', 'none', 'important');
            return;
        }

        pillBar.style.setProperty('display', 'inline-flex', 'important');

        const navbar = document.querySelector('.navbar');
        if (!navbar) return;

        const navRect = navbar.getBoundingClientRect();
        if (navRect.bottom <= 14) {
            pillBar.style.opacity = '1';
            pillBar.style.pointerEvents = 'auto';
            pillBar.style.left = '50%';
            pillBar.style.transform = 'translateX(-50%) scale(1)';
            return;
        }

        const vw = window.innerWidth;

        // Measure actual visible left widgets (never an expanded flex wrapper)
        let leftEdge = 24;
        document.querySelectorAll('.navbar .logo-container, .navbar .nav-rating-badge, .navbar .nav-streak-badge').forEach(el => {
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.right < vw * 0.55) {
                leftEdge = Math.max(leftEdge, r.right);
            }
        });
        leftEdge += 14;

        // Measure actual visible right widgets
        let rightEdge = vw - 24;
       document.querySelectorAll('#searchWrapper, #mcqsNotifBellWrap, #installAppBtn, #loginNavBtn, #userBadge').forEach(el => {
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.left > vw * 0.50) {
                rightEdge = Math.min(rightEdge, r.left);
            }
        });
        rightEdge -= 14;

        const isSearchOpen = document.body.classList.contains('mcqs-search-open') || Boolean(document.getElementById('searchWrapper')?.classList.contains('active'));
        if (isSearchOpen) {
            pillBar.style.setProperty('display', 'none', 'important');
            pillBar.style.setProperty('opacity', '0', 'important');
            pillBar.style.setProperty('visibility', 'hidden', 'important');
            pillBar.style.setProperty('pointer-events', 'none', 'important');
            return;
        }

        const availableGap = rightEdge - leftEdge;
        const naturalWidth = Math.max(pillBar.scrollWidth || 0, pillBar.offsetWidth || 0, 540);

        const scaleFactor = naturalWidth > availableGap
            ? Math.max(0.68, (availableGap - 14) / naturalWidth)
            : 1;
        const scaledWidth = naturalWidth * scaleFactor;

        // If viewport is still too narrow to fit cleanly without touching left/right widgets, hide cleanly instead of overlapping
        if (availableGap < 260 || scaledWidth > (availableGap - 4)) {
            pillBar.style.setProperty('opacity', '0', 'important');
            pillBar.style.setProperty('visibility', 'hidden', 'important');
            pillBar.style.setProperty('pointer-events', 'none', 'important');
            return;
        }

        pillBar.style.setProperty('opacity', '1', 'important');
        pillBar.style.setProperty('visibility', 'visible', 'important');
        pillBar.style.setProperty('pointer-events', 'auto', 'important');

        const scaledHalfW = scaledWidth / 2;
        const idealMid = Math.round(vw / 2);
        const minMid = Math.round(leftEdge + scaledHalfW);
        const maxMid = Math.round(rightEdge - scaledHalfW);
        const safeMid = minMid <= maxMid
            ? Math.max(minMid, Math.min(maxMid, idealMid))
            : Math.round((leftEdge + rightEdge) / 2);

        pillBar.style.left = safeMid + 'px';
        pillBar.style.transform = `translateX(-50%) scale(${scaleFactor.toFixed(3)})`;
    }
    window.__mcqsAlignCenterPillBar = alignFloatingCenterPillBar;

    let _pillAlignRaf = null;
    function schedulePillBarAlign() {
        if (_pillAlignRaf) return;
        _pillAlignRaf = requestAnimationFrame(() => {
            _pillAlignRaf = null;
            alignFloatingCenterPillBar();
        });
    }
    window.addEventListener('scroll', schedulePillBarAlign, { passive: true, capture: true });
    window.addEventListener('resize', schedulePillBarAlign, { passive: true });

    // ==========================================
    // ACTIVE QUIZ GUARD, PC-ONLY BACK BUTTON & EXIT CONFIRMATION POPUP
    // ==========================================
    window.__mcqsQuizGuardArmed = false;
    window.__mcqsAllowQuizExit = false;
    window.__mcqsQuizActiveUrl = '/quiz';

    window.isQuizPracticeActive = function() {
        if (window.McqsCbtSimulator && typeof window.McqsCbtSimulator.isExamRunning === 'function' && window.McqsCbtSimulator.isExamRunning()) {
            return true;
        }
        const dyn = document.getElementById('dynamic-content');
        if (!dyn) return false;
        return Boolean(
            dyn.querySelector('.quiz-option') ||
            dyn.querySelector('.option-btn') ||
            dyn.querySelector('.question-palette')
        );
    };

    function armQuizExitBackGuard() {
        if (!window.isQuizPracticeActive()) return;
        window.__mcqsAllowQuizExit = false;
        if (!window.__mcqsQuizGuardArmed) {
            window.__mcqsQuizGuardArmed = true;
            window.__mcqsQuizActiveUrl = window.location.pathname || '/quiz';
            try {
                history.pushState({ mcqsQuizGuard: true }, '', window.__mcqsQuizActiveUrl);
            } catch (e) {}
        }
    }

    function disarmQuizExitBackGuard() {
        window.__mcqsQuizGuardArmed = false;
        const modal = document.getElementById('mcqsExitQuizConfirmModal');
        if (modal) modal.style.display = 'none';
    }

    window.closeQuizExitConfirmModal = function() {
        const modal = document.getElementById('mcqsExitQuizConfirmModal');
        if (modal) modal.style.display = 'none';
    };

    window.openQuizExitConfirmModal = function() {
        let modal = document.getElementById('mcqsExitQuizConfirmModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'mcqsExitQuizConfirmModal';
            modal.className = 'mcqs-exit-confirm-overlay';
            modal.innerHTML = `
                <div class="mcqs-exit-confirm-card" onclick="event.stopPropagation()">
                    <div class="mcqs-exit-confirm-icon">⚠️</div>
                    <h3 class="mcqs-exit-confirm-title">Exit Practice Session?</h3>
                    <p class="mcqs-exit-confirm-desc">Are you sure you want to exit this practice session? Any unsubmitted answers in this active test will be lost.</p>
                    <div class="mcqs-exit-confirm-actions">
                        <button type="button" class="mcqs-exit-btn-cancel" onclick="closeQuizExitConfirmModal()">Stay in Practice</button>
                        <button type="button" class="mcqs-exit-btn-confirm" onclick="confirmExitActiveQuizPractice()">Yes, Exit</button>
                    </div>
                </div>
            `;
            modal.addEventListener('click', window.closeQuizExitConfirmModal);
            document.body.appendChild(modal);
        }
        modal.style.display = 'flex';
    };

    window.requestExitActiveQuiz = function() {
        if (window.isQuizPracticeActive()) {
            window.openQuizExitConfirmModal();
        } else {
            window.confirmExitActiveQuizPractice();
        }
    };

    window.confirmExitActiveQuizPractice = function() {
        window.__mcqsAllowQuizExit = true;
        disarmQuizExitBackGuard();

        if (typeof currentTimer !== 'undefined' && currentTimer) clearInterval(currentTimer);
        if (window.McqsCbtSimulator && typeof window.McqsCbtSimulator.pauseAndPersistForExit === 'function') {
            window.McqsCbtSimulator.pauseAndPersistForExit();
        }
        if (typeof window.saveLiveQuizSessionProgress === 'function') {
            try { window.saveLiveQuizSessionProgress(); } catch (e) {}
        }

        document.body.classList.remove('mcqs-quiz-screen-active');
        document.body.classList.remove('mcqs-anti-cheat-active');
        document.body.classList.remove('hide-ai-btn');
        document.body.classList.remove('hide-bottom-bar');

        const dyn = document.getElementById('dynamic-content');
        if (dyn) dyn.innerHTML = '';

        const isCbtRoute = window.McqsRouter && window.McqsRouter.getRoute().type === 'cbt';
        const isCustomSession = (typeof currentQuizPath === 'string' && currentQuizPath.includes('Custom Practice'));
        if (isCbtRoute && window.McqsCbtSimulator && typeof window.McqsCbtSimulator.mountRoute === 'function') {
            window.McqsCbtSimulator.mountRoute();
        } else if (!isCustomSession && Array.isArray(currentPath) && currentPath.length > 0) {
            if (currentPath.length > 1) {
                jumpToSection(currentPath.slice(0, -1));
            } else {
                jumpToSection(currentPath);
            }
        } else {
            goHome();
        }

        setTimeout(() => {
            window.__mcqsAllowQuizExit = false;
            syncQuizScreenAndAntiCheatState();
            if (typeof window.__mcqsEnforceNavBars === 'function') window.__mcqsEnforceNavBars();
        }, 120);
    };

    window.exitActiveQuizPractice = window.requestExitActiveQuiz;

    // Intercept Mobile & PC Hardware/Browser Back Button via popstate + hashchange belt-and-suspenders
    window.__mcqsInterceptQuizExit = function() {
        if (!window.isQuizPracticeActive() || window.__mcqsAllowQuizExit) return false;
        const activeUrl = window.__mcqsQuizActiveUrl || '/quiz';
        if (window.location.pathname !== activeUrl) {
            try {
                history.pushState({ mcqsQuizGuard: true }, '', activeUrl);
            } catch (e) {}
            window.openQuizExitConfirmModal();
            return true;
        }
        return false;
    };

    if (!window._mcqsQuizPopstateGuardBound) {
        window._mcqsQuizPopstateGuardBound = true;
        window.addEventListener('popstate', function() {
            if (window.isQuizPracticeActive() && !window.__mcqsAllowQuizExit) {
                const activeUrl = window.__mcqsQuizActiveUrl || '/quiz';
                try {
                    history.pushState({ mcqsQuizGuard: true }, '', activeUrl);
                } catch (e) {}
                window.openQuizExitConfirmModal();
            }
        });
    }

    function ensureQuizTopBackBarInjected() {
        const dyn = document.getElementById('dynamic-content');
        if (!dyn) return false;

        // Remove legacy yellow-marked top bar if present
        const legacyBar = document.getElementById('mcqsGuaranteedQuizBackBar');
        if (legacyBar) legacyBar.remove();

        const hasActiveQuizOptions = window.isQuizPracticeActive();
        const hasWelcomeResumeCard = Boolean(dyn.querySelector('#btnResumeTopicPractice'));

        if (!hasActiveQuizOptions && !hasWelcomeResumeCard) {
            disarmQuizExitBackGuard();
            return false;
        }

        if (hasActiveQuizOptions) {
            armQuizExitBackGuard();
            // PC-ONLY standalone Back button (strictly hidden on mobile via CSS)
            if (!document.getElementById('mcqsPcQuizBackWrap')) {
                dyn.insertAdjacentHTML('afterbegin', `
                    <div id="mcqsPcQuizBackWrap" class="mcqs-pc-only-quiz-back-wrap">
                        <button type="button" class="mcqs-pc-only-quiz-back-btn" onclick="requestExitActiveQuiz()" title="Exit Practice">
                            <span>❮</span> <span>Back</span>
                        </button>
                    </div>
                `);
            }
        } else if (hasWelcomeResumeCard && !dyn.querySelector('#mcqsWelcomeBackExitBtn')) {
            const resumeCard = dyn.querySelector('#btnResumeTopicPractice')?.closest('.q-resume-card, .admin-panel-card');
            if (resumeCard) {
                resumeCard.insertAdjacentHTML('afterbegin', `
                    <div class="mcqs-pc-only-quiz-back-wrap" style="margin-bottom:14px;">
                        <button type="button" id="mcqsWelcomeBackExitBtn" class="mcqs-pc-only-quiz-back-btn" onclick="confirmExitActiveQuizPractice()">
                            <span>❮</span> <span>Back</span>
                        </button>
                    </div>
                `);
            }
        }

        return true;
    }

    function syncQuizScreenAndAntiCheatState() {
        const routeType = window.McqsRouter ? window.McqsRouter.getRoute().type : decodeURIComponent(window.location.hash.replace(/^#\/?/, '')).toLowerCase();
        const isQuizDomMounted = ensureQuizTopBackBarInjected();
        const dyn = document.getElementById('dynamic-content');
        const isReviewOrResult = Boolean(
            dyn && (dyn.querySelector('.review-tabs') || dyn.innerHTML.includes('Quiz Completed!'))
        );
        const isCbtActive = routeType === 'cbt' && Boolean(window.McqsCbtSimulator && window.McqsCbtSimulator.isCbtScreenActive());
        const isQuizRoute = isCbtActive || isQuizDomMounted || (routeType === 'quiz' && !isReviewOrResult);

        document.body.classList.toggle('mcqs-quiz-screen-active', isQuizRoute);

        const onRootHome = isStrictHomepageView() && !isQuizRoute;
        document.body.classList.toggle('mcqs-on-root-home', onRootHome);

        const isRestrictedRoute = routeType === 'custom-setup' || routeType === 'admin' || routeType === 'admin-panel';
        const shouldHideAi = isQuizRoute || isRestrictedRoute;

        const aiBtn = document.getElementById('ai-floating-btn');
        if (shouldHideAi) {
            document.body.classList.toggle('mcqs-anti-cheat-active', isQuizRoute);
            document.body.classList.add('hide-ai-btn');
            document.body.classList.add('hide-bottom-bar');
            if (aiBtn) aiBtn.style.setProperty('display', 'none', 'important');
        } else {
            document.body.classList.remove('mcqs-anti-cheat-active');
            document.body.classList.remove('hide-ai-btn');
            document.body.classList.remove('hide-bottom-bar');
            if (aiBtn) aiBtn.style.removeProperty('display');
        }

        schedulePillBarAlign();
    }

    window.__mcqsSyncQuizAndAntiCheatState = syncQuizScreenAndAntiCheatState;

    function attachDynamicContentObserver() {
        if (typeof window.__mcqsInstallSafeQuizHooks === 'function') {
            window.__mcqsInstallSafeQuizHooks();
        }
    }

    // Search bar open/close hooks
    if (typeof openSearch === 'function' && !window._origOpenSearchWrappedV10) {
        window._origOpenSearchWrappedV10 = openSearch;
        openSearch = function() {
            document.body.classList.add('mcqs-search-open');
            window._origOpenSearchWrappedV10();
            setTimeout(alignFloatingCenterPillBar, 20);
            const inp = document.getElementById('searchInput');
            if (inp) setTimeout(() => inp.focus(), 30);
        };
    }
    if (typeof closeSearch === 'function' && !window._origCloseSearchWrappedV10) {
        window._origCloseSearchWrappedV10 = closeSearch;
        closeSearch = function() {
            document.body.classList.remove('mcqs-search-open');
            window._origCloseSearchWrappedV10();
            setTimeout(alignFloatingCenterPillBar, 20);
        };
    }

    // ==========================================
    // STRICT SUBTOPIC SEARCH BAR CHECKER (RESPECTS ADMIN DISABLES 100%)
    // ==========================================
    isSubtopicSearchEnabledForPath = function(checkPath, childCount = 0) {
        if (!checkPath) return false;
        const cfg = window.subtopicSearchConfig || { enabledPaths: {}, autoThreshold: 8 };
        const map = cfg.enabledPaths || {};

        if (map[checkPath] !== undefined) {
            if (typeof map[checkPath] === 'object') {
                return map[checkPath].enabled === true;
            }
            return Boolean(map[checkPath]);
        }

        const parts = checkPath.split(' > ').filter(Boolean);
        for (let i = parts.length - 1; i >= 1; i--) {
            const parentKey = parts.slice(0, i).join(' > ');
            const parentCfg = map[parentKey];
            if (parentCfg !== undefined) {
                if (typeof parentCfg === 'object') {
                    if (parentCfg.enabled === false) return false;
                    if (parentCfg.enabled === true && parentCfg.includeChildren) return true;
                } else if (parentCfg === false) {
                    return false;
                }
            }
        }

        if (parts.length <= 1) return false;

        const threshold = cfg.autoThreshold !== undefined ? Number(cfg.autoThreshold) : 0;
        if (threshold > 0 && childCount >= threshold) {
            return true;
        }

        return false;
    };

    // ==========================================
    // UNIFIED 10-QUESTION DAILY STREAK ENGINE (MOBILE + PC SYNCED)
    // ==========================================
    const DAILY_STREAK_MIN_QUESTIONS = 10;

    var verifiedStreakData = {
        trueStreak: 0,
        todayCount: 0,
        practicedToday: false,
        practicedYesterday: false,
        activeDateSet: new Set(),
        dayCountsMap: {},
        lastCheckedUid: undefined,
        hasSyncedOnce: false
    };

    function toLocalYMD(dateInput) {
        const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
        if (isNaN(d.getTime())) return '';
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    function getPastLocalYMD(daysAgo) {
        const d = new Date();
        d.setHours(12, 0, 0, 0);
        d.setDate(d.getDate() - daysAgo);
        return toLocalYMD(d);
    }

    function getStreakLocalStoreKey(uid) {
        return `mcqs_daily_streak_store_v3_${uid || 'guest'}`;
    }

    function readLocalDailyStreakStore(uid) {
        try {
            const raw = localStorage.getItem(getStreakLocalStoreKey(uid));
            const parsed = raw ? JSON.parse(raw) : {};
            return {
                counts: (parsed && parsed.counts && typeof parsed.counts === 'object') ? parsed.counts : {},
                idsByDate: (parsed && parsed.idsByDate && typeof parsed.idsByDate === 'object') ? parsed.idsByDate : {},
                qualifiedDates: Array.isArray(parsed && parsed.qualifiedDates) ? parsed.qualifiedDates : []
            };
        } catch (e) {
            return { counts: {}, idsByDate: {}, qualifiedDates: [] };
        }
    }

    function writeLocalDailyStreakStore(uid, storeObj) {
        try {
            const keepDates = new Set();
            for (let i = 0; i < 60; i++) keepDates.add(getPastLocalYMD(i));

            const trimmedCounts = {};
            Object.keys(storeObj.counts || {}).forEach(k => {
                if (keepDates.has(k)) trimmedCounts[k] = Number(storeObj.counts[k]) || 0;
            });

            const trimmedIds = {};
            Object.keys(storeObj.idsByDate || {}).forEach(k => {
                if (keepDates.has(k) && Array.isArray(storeObj.idsByDate[k])) {
                    trimmedIds[k] = Array.from(new Set(storeObj.idsByDate[k])).slice(-80);
                }
            });

            const trimmedQualified = Array.from(new Set(storeObj.qualifiedDates || [])).filter(d => keepDates.has(d)).sort();

            localStorage.setItem(getStreakLocalStoreKey(uid), JSON.stringify({
                counts: trimmedCounts,
                idsByDate: trimmedIds,
                qualifiedDates: trimmedQualified
            }));
        } catch (e) {}
    }

    function applyStreakDisplaysAcrossUI() {
        const valStr = String(verifiedStreakData.trueStreak || 0);
        const navStreakEl = document.getElementById('nav-streak-display');
        if (navStreakEl) navStreakEl.innerText = valStr;

        const modalStreakEl = document.getElementById('modalStreakCount');
        if (modalStreakEl) modalStreakEl.innerText = valStr;

        const homeStreakBadge = document.getElementById('mcqsHomeDailyStreakNum');
        if (homeStreakBadge) homeStreakBadge.innerText = valStr;

        document.querySelectorAll('.mcqs-synced-streak-num').forEach(el => {
            el.innerText = valStr;
        });

        const modal = document.getElementById('streakModal');
        if (modal && window.getComputedStyle(modal).display !== 'none') {
            renderStreakModalDetailsUI();
        }
    }

    function computeConsecutiveStreakFromSet(qualifiedSet) {
        const todayYMD = getPastLocalYMD(0);
        const yesterdayYMD = getPastLocalYMD(1);
        const practicedToday = qualifiedSet.has(todayYMD);
        const practicedYesterday = qualifiedSet.has(yesterdayYMD);
        let streak = 0;

        if (practicedToday || practicedYesterday) {
            const startOffset = practicedToday ? 0 : 1;
            for (let offset = startOffset; offset < 365; offset++) {
                if (qualifiedSet.has(getPastLocalYMD(offset))) streak++;
                else break;
            }
        }
        return { streak, practicedToday, practicedYesterday };
    }

    async function verifyAndSyncAccurateDailyStreak(firestoreLeaderboardDocs = null) {
        const uid = (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) ? currentUser.uid : null;
        const todayYMD = getPastLocalYMD(0);

        const localStore = readLocalDailyStreakStore(uid);
        const mergedCounts = { ...localStore.counts };
        const mergedIdsByDate = {};
        Object.keys(localStore.idsByDate).forEach(d => {
            mergedIdsByDate[d] = new Set(Array.isArray(localStore.idsByDate[d]) ? localStore.idsByDate[d] : []);
        });
        const qualifiedSet = new Set(localStore.qualifiedDates || []);

        // 1. Sum attempted questions per local day from Firestore leaderboards
        let lbDocs = firestoreLeaderboardDocs;
        if (!lbDocs && uid && typeof db !== 'undefined') {
            try {
                const snap = await db.collection('leaderboards').where('userId', '==', uid).get();
                lbDocs = [];
                snap.forEach(doc => lbDocs.push(doc.data()));
            } catch (e) {
                lbDocs = [];
            }
        }

        const lbSumByDate = {};
        (lbDocs || []).forEach(d => {
            if (!d || !d.timestamp || typeof d.timestamp.toDate !== 'function') return;
            const ymd = toLocalYMD(d.timestamp.toDate());
            if (!ymd) return;
            const attempted = d.attemptedQuestions !== undefined
                ? Number(d.attemptedQuestions)
                : ((Number(d.correctCount) || 0) + (Number(d.wrongCount) || 0));
            lbSumByDate[ymd] = (lbSumByDate[ymd] || 0) + Math.max(0, attempted);
        });
        Object.keys(lbSumByDate).forEach(ymd => {
            mergedCounts[ymd] = Math.max(Number(mergedCounts[ymd]) || 0, lbSumByDate[ymd]);
        });

        // 2. Merge persisted daily question counts, unique IDs & qualified dates from Firestore users/{uid}
        let userDocData = null;
        if (uid && typeof db !== 'undefined') {
            try {
                const uDoc = await db.collection('users').doc(uid).get();
                if (uDoc.exists) {
                    userDocData = uDoc.data() || {};
                    if (userDocData.dailyQuestionCounts && typeof userDocData.dailyQuestionCounts === 'object') {
                        Object.keys(userDocData.dailyQuestionCounts).forEach(ymd => {
                            mergedCounts[ymd] = Math.max(Number(mergedCounts[ymd]) || 0, Number(userDocData.dailyQuestionCounts[ymd]) || 0);
                        });
                    }
                    if (userDocData.dailyQuestionIds && typeof userDocData.dailyQuestionIds === 'object') {
                        Object.keys(userDocData.dailyQuestionIds).forEach(ymd => {
                            if (!mergedIdsByDate[ymd]) mergedIdsByDate[ymd] = new Set();
                            if (Array.isArray(userDocData.dailyQuestionIds[ymd])) {
                                userDocData.dailyQuestionIds[ymd].forEach(id => mergedIdsByDate[ymd].add(id));
                            }
                        });
                    }
                    if (Array.isArray(userDocData.streakQualifiedDates)) {
                        userDocData.streakQualifiedDates.forEach(ymd => {
                            if (ymd && /^\d{4}-\d{2}-\d{2}$/.test(ymd)) {
                                if ((mergedCounts[ymd] || 0) >= DAILY_STREAK_MIN_QUESTIONS || !lbSumByDate[ymd]) {
                                    qualifiedSet.add(ymd);
                                }
                            }
                        });
                    }
                }
            } catch (e) {}
        }

        // 3. Reconcile unique IDs per date and mark every day with >= 10 MCQs as qualified
        Object.keys(mergedIdsByDate).forEach(ymd => {
            mergedCounts[ymd] = Math.max(Number(mergedCounts[ymd]) || 0, mergedIdsByDate[ymd].size);
        });
        Object.keys(mergedCounts).forEach(ymd => {
            if ((Number(mergedCounts[ymd]) || 0) >= DAILY_STREAK_MIN_QUESTIONS) {
                qualifiedSet.add(ymd);
            }
        });

        const { streak: trueStreak, practicedToday, practicedYesterday } = computeConsecutiveStreakFromSet(qualifiedSet);
        const todayCount = Number(mergedCounts[todayYMD]) || 0;

        verifiedStreakData = {
            trueStreak,
            todayCount,
            practicedToday,
            practicedYesterday,
            activeDateSet: qualifiedSet,
            dayCountsMap: mergedCounts,
            lastCheckedUid: uid,
            hasSyncedOnce: true
        };

        // Persist cleanly to localStorage
        const serializedIds = {};
        Object.keys(mergedIdsByDate).forEach(d => { serializedIds[d] = Array.from(mergedIdsByDate[d]); });
        writeLocalDailyStreakStore(uid, {
            counts: mergedCounts,
            idsByDate: serializedIds,
            qualifiedDates: Array.from(qualifiedSet)
        });

        if (uid) {
            localStorage.setItem('mcqs_user_streak_' + uid, String(trueStreak));
        }

        applyStreakDisplaysAcrossUI();

        // Keep Firestore users/{uid} in sync so PC & Mobile always show the exact same streak & days
        if (uid && typeof db !== 'undefined') {
            const storedStreak = userDocData ? Number(userDocData.currentStreak) : -1;
            const storedTodayCount = (userDocData && userDocData.dailyQuestionCounts) ? Number(userDocData.dailyQuestionCounts[todayYMD] || 0) : -1;
            const storedQualLen = (userDocData && Array.isArray(userDocData.streakQualifiedDates)) ? userDocData.streakQualifiedDates.length : -1;

            if (storedStreak !== trueStreak || storedTodayCount !== todayCount || storedQualLen !== qualifiedSet.size) {
                const keepSet = new Set();
                for (let i = 0; i < 60; i++) keepSet.add(getPastLocalYMD(i));
                const fsCounts = {};
                Object.keys(mergedCounts).forEach(k => { if (keepSet.has(k) && mergedCounts[k] > 0) fsCounts[k] = mergedCounts[k]; });
                const fsQual = Array.from(qualifiedSet).filter(k => keepSet.has(k)).sort();
                const latestQual = fsQual.length ? fsQual[fsQual.length - 1] : '';

                db.collection('users').doc(uid).set({
                    currentStreak: trueStreak,
                    lastActiveDate: latestQual,
                    lastValidatedStreakDate: todayYMD,
                    dailyQuestionCounts: fsCounts,
                    streakQualifiedDates: fsQual
                }, { merge: true }).catch(() => {});
            }
        }
    }

    async function recordDailyStreakProgress(questionIdsOrCount, forceCloudSync = false) {
        const uid = (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) ? currentUser.uid : null;
        const todayYMD = getPastLocalYMD(0);
        const store = readLocalDailyStreakStore(uid);

        const prevQualified = verifiedStreakData.practicedToday || store.qualifiedDates.includes(todayYMD);
        const todayIdSet = new Set(Array.isArray(store.idsByDate[todayYMD]) ? store.idsByDate[todayYMD] : []);

        if (Array.isArray(questionIdsOrCount)) {
            questionIdsOrCount.forEach(id => { if (id) todayIdSet.add(String(id)); });
            store.counts[todayYMD] = Math.max(Number(store.counts[todayYMD]) || 0, todayIdSet.size);
        } else if (typeof questionIdsOrCount === 'number' && questionIdsOrCount > 0) {
            store.counts[todayYMD] = Math.max(Number(store.counts[todayYMD]) || 0, (Number(store.counts[todayYMD]) || 0) + questionIdsOrCount);
        }

        store.idsByDate[todayYMD] = Array.from(todayIdSet);
        const newTodayCount = Number(store.counts[todayYMD]) || 0;
        const justUnlockedToday = !prevQualified && newTodayCount >= DAILY_STREAK_MIN_QUESTIONS;

        if (newTodayCount >= DAILY_STREAK_MIN_QUESTIONS && !store.qualifiedDates.includes(todayYMD)) {
            store.qualifiedDates.push(todayYMD);
        }

        writeLocalDailyStreakStore(uid, store);

        const mergedQual = new Set([...Array.from(verifiedStreakData.activeDateSet || []), ...store.qualifiedDates]);
        const { streak: trueStreak, practicedToday, practicedYesterday } = computeConsecutiveStreakFromSet(mergedQual);

        verifiedStreakData.trueStreak = trueStreak;
        verifiedStreakData.todayCount = newTodayCount;
        verifiedStreakData.practicedToday = practicedToday;
        verifiedStreakData.practicedYesterday = practicedYesterday;
        verifiedStreakData.activeDateSet = mergedQual;
        verifiedStreakData.dayCountsMap[todayYMD] = newTodayCount;

        if (uid) localStorage.setItem('mcqs_user_streak_' + uid, String(trueStreak));
        applyStreakDisplaysAcrossUI();

        if (justUnlockedToday && typeof showNotification === 'function') {
            showNotification(`🔥 Daily Streak Unlocked! (${newTodayCount}/${DAILY_STREAK_MIN_QUESTIONS} MCQs Today — Day ${trueStreak})`);
        }

        if (uid && typeof db !== 'undefined' && (forceCloudSync || justUnlockedToday)) {
            const keepSet = new Set();
            for (let i = 0; i < 60; i++) keepSet.add(getPastLocalYMD(i));
            const fsCounts = {};
            Object.keys(verifiedStreakData.dayCountsMap).forEach(k => {
                if (keepSet.has(k) && verifiedStreakData.dayCountsMap[k] > 0) fsCounts[k] = verifiedStreakData.dayCountsMap[k];
            });
            const fsQual = Array.from(mergedQual).filter(k => keepSet.has(k)).sort();
            const latestQual = fsQual.length ? fsQual[fsQual.length - 1] : '';

            const payload = {
                currentStreak: trueStreak,
                lastActiveDate: latestQual,
                lastValidatedStreakDate: todayYMD,
                dailyQuestionCounts: fsCounts,
                streakQualifiedDates: fsQual
            };
            payload[`dailyQuestionIds.${todayYMD}`] = store.idsByDate[todayYMD].slice(-80);

            try {
         await db.collection('users').doc(uid).set(payload, { merge: true });
         // If user opted into Push Alerts & completed today's 10-MCQ streak, inform the 8:30 PM Cron Worker
         if (practicedToday) {
             const pushRaw = localStorage.getItem(`mcqsprep_push_prefs_v1_${uid}`);
             if (pushRaw && JSON.parse(pushRaw)?.enabled) {
                 const todayIst = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
                 await db.collection('push_subscriptions').doc(uid).set({
                     streakCompletedDate: todayIst,
                     updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                 }, { merge: true });
             }
         }
     } catch (e) {}
        }
    }

    window.verifyAndSyncAccurateDailyStreak = verifyAndSyncAccurateDailyStreak;
    window.recordDailyStreakProgress = recordDailyStreakProgress;

    // Safely hook selectOption so answering 10+ unique questions in ANY practice section counts live
    function hookSelectOptionForDailyStreak() {
        if (typeof window.selectOption === 'function' && !window.selectOption.__mcqsStreakHooked) {
            const origSelect = window.selectOption;
            const wrappedSelect = function(opt) {
                const res = origSelect.apply(this, arguments);
                try {
                    if (typeof currentQuestions !== 'undefined' && typeof currentIndex === 'number' && currentQuestions[currentIndex]) {
                        const q = currentQuestions[currentIndex];
                        if (q && q.id && typeof userAnswers === 'object' && userAnswers && userAnswers[q.id]) {
                            recordDailyStreakProgress([q.id], false);
                        }
                    }
                } catch (e) {}
                return res;
            };
            wrappedSelect.__mcqsStreakHooked = true;
            window.selectOption = wrappedSelect;
        }
    }
    window.addEventListener('load', hookSelectOptionForDailyStreak);
    setTimeout(hookSelectOptionForDailyStreak, 300);

    function renderStreakModalDetailsUI() {
        const modalCount = document.getElementById('modalStreakCount');
        if (modalCount) modalCount.innerText = String(verifiedStreakData.trueStreak || 0);

        const modal = document.getElementById('streakModal');
        if (!modal) return;
        const contentBox = modal.querySelector('.modal-content');
        if (!contentBox) return;

        const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const todayYMD = getPastLocalYMD(0);
        const todayCount = verifiedStreakData.todayCount || verifiedStreakData.dayCountsMap[todayYMD] || 0;
        const todayPct = Math.min(100, Math.round((todayCount / DAILY_STREAK_MIN_QUESTIONS) * 100));
        const remainingToday = Math.max(0, DAILY_STREAK_MIN_QUESTIONS - todayCount);

        const last7Html = [];
        for (let i = 6; i >= 0; i--) {
            const d = new Date();
            d.setHours(12, 0, 0, 0);
            d.setDate(d.getDate() - i);
            const ymd = toLocalYMD(d);
            const done = verifiedStreakData.activeDateSet.has(ymd);
            const dayQ = Number(verifiedStreakData.dayCountsMap[ymd]) || 0;
            const isToday = i === 0;
            const dayLbl = isToday ? 'Today' : dayNames[d.getDay()];
            const dateNum = d.getDate();

            const borderCol = done ? '#FF5722' : (isToday && dayQ > 0 ? '#fdb813' : '#1e293b');
            const bgCol = done ? 'rgba(255,87,34,0.2)' : (isToday && dayQ > 0 ? 'rgba(253,184,19,0.1)' : '#090d16');
            const iconHtml = done ? '🔥' : (dayQ > 0 ? '⏳' : '⚪');
            const subBadge = done
                ? `${dayQ >= DAILY_STREAK_MIN_QUESTIONS ? dayQ + 'Q' : '✓'}`
                : (dayQ > 0 ? `${dayQ}/${DAILY_STREAK_MIN_QUESTIONS}` : '—');

            last7Html.push(`
                <div style="flex:1; background:${bgCol}; border:1px solid ${borderCol}; border-radius:9px; padding:6px 2px; text-align:center; min-width:0;">
                    <div style="font-size:14px; line-height:1.1;">${iconHtml}</div>
                    <div style="font-size:9.5px; font-weight:800; color:${done ? '#FF5722' : (isToday ? '#fdb813' : '#94a3b8')}; margin-top:3px;">${dayLbl}</div>
                    <div style="font-size:8.5px; color:#64748b; font-weight:700;">${dateNum}</div>
                    <div style="font-size:8.5px; font-weight:800; color:${done ? '#10b981' : (dayQ > 0 ? '#fdb813' : '#475569')}; margin-top:2px;">${subBadge}</div>
                </div>
            `);
        }

        let statusMsg = '';
        if (verifiedStreakData.practicedToday) {
            statusMsg = `<span style="color:#10b981; font-weight:800;">✅ Today's Streak Unlocked!</span> You attempted <b>${todayCount} MCQs</b> today. Come back tomorrow for 10+ MCQs to extend your streak!`;
        } else if (verifiedStreakData.trueStreak > 0 && verifiedStreakData.practicedYesterday) {
            statusMsg = `<span style="color:#fdb813; font-weight:800;">⏳ Keep It Alive Today:</span> Attempt <b>${remainingToday} more MCQ${remainingToday === 1 ? '' : 's'}</b> from any section before midnight to extend your ${verifiedStreakData.trueStreak}-day streak!`;
        } else {
            statusMsg = `<span style="color:#ef4444; font-weight:800;">🎯 Unlock Day 1 Today:</span> Attempt <b>${remainingToday} more MCQ${remainingToday === 1 ? '' : 's'}</b> from any section today to start your streak!`;
        }

        let trackerEl = document.getElementById('mcqsStreak7DayTracker');
        if (!trackerEl) {
            trackerEl = document.createElement('div');
            trackerEl.id = 'mcqsStreak7DayTracker';
            const btn = contentBox.querySelector('button.btn-exam');
            if (btn) contentBox.insertBefore(trackerEl, btn);
            else contentBox.appendChild(trackerEl);
        }

        trackerEl.innerHTML = `
            <div style="margin-bottom:16px; text-align:left;">
                <div style="background:#090d16; border:1px solid ${verifiedStreakData.practicedToday ? 'rgba(16,185,129,0.45)' : 'rgba(253,184,19,0.38)'}; border-radius:10px; padding:10px 12px; margin-bottom:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; font-size:11.5px; font-weight:800; margin-bottom:6px;">
                        <span style="color:#e2e8f0;">🎯 Today's Unlock Progress (Any Section)</span>
                        <span style="color:${verifiedStreakData.practicedToday ? '#10b981' : '#fdb813'};">${Math.min(todayCount, DAILY_STREAK_MIN_QUESTIONS)} / ${DAILY_STREAK_MIN_QUESTIONS} MCQs${todayCount > DAILY_STREAK_MIN_QUESTIONS ? ` (${todayCount} total)` : ''}</span>
                    </div>
                    <div style="width:100%; height:7px; background:#162038; border-radius:999px; overflow:hidden;">
                        <div style="width:${todayPct}%; height:100%; background:${verifiedStreakData.practicedToday ? 'linear-gradient(90deg, #10b981, #34d399)' : 'linear-gradient(90deg, #FF5722, #fdb813)'}; border-radius:999px; transition:width 0.3s ease;"></div>
                    </div>
                </div>

                <div style="font-size:11px; font-weight:800; color:#94a3b8; text-transform:uppercase; margin-bottom:6px;">Last 7 Days Streak Calendar (Min 10 MCQs/Day):</div>
                <div style="display:flex; gap:5px; margin-bottom:10px;">${last7Html.join('')}</div>
                <div style="background:#090d16; border:1px solid #1e293b; border-radius:8px; padding:9px 11px; font-size:12px; color:#cbd5e1; line-height:1.45;">
                    ${statusMsg}
                </div>
            </div>
        `;
    }

    if (typeof openStreakModal === 'function' && !window._origOpenStreakModalHookV10) {
        window._origOpenStreakModalHookV10 = openStreakModal;
        openStreakModal = function() {
            window._origOpenStreakModalHookV10();
            renderStreakModalDetailsUI();
            const uid = (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) ? currentUser.uid : null;
            if (!verifiedStreakData.hasSyncedOnce || verifiedStreakData.lastCheckedUid !== uid) {
                verifyAndSyncAccurateDailyStreak();
            }
        };
    }

    // ==========================================
    // PLATFORM INVENTORY & REAL STUDENT DIAGNOSTICS ENGINE
    // ==========================================
    function getLiveActiveExamCategories() {
        const deletedSet = new Set((typeof topicOverrides !== 'undefined' && topicOverrides && topicOverrides.deletedPaths) || []);
        const keys = new Set(Object.keys(typeof appData !== 'undefined' ? appData : {}));
        if (typeof customTopicTypes !== 'undefined') {
            Object.keys(customTopicTypes).forEach(dbKey => {
                if (deletedSet.has(dbKey)) return;
                const root = dbKey.split(' > ')[0];
                if (root && !deletedSet.has(root)) keys.add(root);
            });
        }
        return Array.from(keys).filter(k => k && k !== 'Daily Quiz Challenge' && !deletedSet.has(k));
    }

    function getDirectChildrenOfPath(pathArr) {
        const deletedSet = new Set((typeof topicOverrides !== 'undefined' && topicOverrides && topicOverrides.deletedPaths) || []);
        const isDailyRoot = Array.isArray(pathArr) && pathArr[0] === 'Daily Quiz Challenge';
        if (isDailyRoot && pathArr.length >= 2) {
            return [];
        }

        const fullPrefix = pathArr.join(' > ');
        let currNode = typeof appData !== 'undefined' ? appData : {};
        for (let seg of pathArr) {
            if (currNode && typeof currNode === 'object' && currNode[seg] !== undefined) {
                currNode = currNode[seg];
            } else {
                currNode = null;
                break;
            }
        }
        const childSet = new Set();
        if (currNode && typeof currNode === 'object' && !Array.isArray(currNode)) {
            Object.keys(currNode).forEach(k => {
                const candidateFull = fullPrefix ? `${fullPrefix} > ${k}` : k;
                if (!deletedSet.has(candidateFull)) childSet.add(k);
            });
        }
        if (typeof customTopicTypes !== 'undefined' && !isDailyRoot) {
            const prefixWithArrow = fullPrefix ? (fullPrefix + ' > ') : '';
            Object.keys(customTopicTypes).forEach(dbKey => {
                if (deletedSet.has(dbKey)) return;
                if (!fullPrefix) {
                    const rootSeg = dbKey.split(' > ')[0];
                    if (rootSeg && !deletedSet.has(rootSeg)) childSet.add(rootSeg);
                } else if (dbKey.startsWith(prefixWithArrow)) {
                    const nextSeg = dbKey.slice(prefixWithArrow.length).split(' > ')[0];
                    const nextFull = `${fullPrefix} > ${nextSeg}`;
                    if (nextSeg && !deletedSet.has(nextFull)) childSet.add(nextSeg);
                }
            });
        }

        if (isDailyRoot) {
            Array.from(childSet).forEach(k => {
                const dispName = typeof getTopicDisplayName === 'function' ? getTopicDisplayName([k], k) : formatCleanTopicTitle(k);
                if (/\bboards?\b/i.test(String(k)) || /\bboards?\b/i.test(String(dispName))) {
                    childSet.delete(k);
                }
            });
        }

        const difficultyOrder = ['Easy', 'Medium', 'Hard', 'Mixed'];
        return Array.from(childSet).sort((a, b) => {
            const cA = formatCleanTopicTitle(a);
            const cB = formatCleanTopicTitle(b);
            const iA = difficultyOrder.indexOf(cA);
            const iB = difficultyOrder.indexOf(cB);
            if (iA !== -1 && iB !== -1) return iA - iB;
            if (iA !== -1) return -1;
            if (iB !== -1) return 1;
            return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
        });
    }
    function getLivePlatformInventory() {
        const exams = getLiveActiveExamCategories();
        const deletedSet = new Set((typeof topicOverrides !== 'undefined' && topicOverrides && topicOverrides.deletedPaths) || []);
        let totalSubfolders = 0;
        const subjectsByExam = {};
        const directChildrenByExam = {};

        exams.forEach(ex => {
            subjectsByExam[ex] = [];
            directChildrenByExam[ex] = getDirectChildrenOfPath([ex]);

            const catalog = typeof buildCwCatalogForExam === 'function' ? buildCwCatalogForExam(ex, true) : [];
            catalog.forEach(subjObj => {
                subjectsByExam[ex].push({
                    label: subjObj.label,
                    fullPath: subjObj.fullPath,
                    chapterCount: Array.isArray(subjObj.chapters) ? subjObj.chapters.length : 0,
                    chapters: subjObj.chapters || []
                });
            });
        });

        function countNodes(node, trail) {
            if (!node || typeof node !== 'object' || Array.isArray(node)) return;
            Object.keys(node).forEach(k => {
                const nextTrail = [...trail, k];
                if (deletedSet.has(nextTrail.join(' > '))) return;
                totalSubfolders++;
                countNodes(node[k], nextTrail);
            });
        }
        exams.forEach(ex => { if (appData && appData[ex]) countNodes(appData[ex], [ex]); });

        return {
            exams,
            examCount: Math.max(1, exams.length),
            totalSubfolders: Math.max(30, totalSubfolders),
            subjectsByExam,
            directChildrenByExam
        };
    }

    var realStudentDiagnosticsCache = {
        loadedUid: undefined,
        loading: false,
        byExam: {},
        allWrongIds: [],
        allSkippedIds: [],
        rawFirestoreDocs: []
    };

    function readLocalTopicProgressForCurrentUser() {
        try {
            const uid = (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) ? currentUser.uid : 'guest';
            const rawV2 = localStorage.getItem(`mcqsprep_topic_progress_v2_${uid}`);
            return rawV2 ? JSON.parse(rawV2) : {};
        } catch (e) {
            return {};
        }
    }

    function getRealStatsForPathPrefix(pathPrefix) {
        if (!pathPrefix) return { solved: 0, correct: 0, wrong: 0, skipped: 0, acc: 0 };
        const localMap = readLocalTopicProgressForCurrentUser();
        const corrSet = new Set();
        const wrongSet = new Set();
        const skipSet = new Set();

        Object.keys(localMap).forEach(pKey => {
            if (pKey === pathPrefix || pKey.startsWith(pathPrefix + ' > ')) {
                const rec = localMap[pKey] || {};
                (rec.correctIds || []).forEach(id => corrSet.add(id));
                (rec.wrongIds || []).forEach(id => { if (!corrSet.has(id)) wrongSet.add(id); });
                (rec.skippedIds || []).forEach(id => { if (!corrSet.has(id) && !wrongSet.has(id)) skipSet.add(id); });
            }
        });

        let solved = corrSet.size + wrongSet.size;
        let correct = corrSet.size;
        let wrong = wrongSet.size;

        if (solved === 0 && Array.isArray(realStudentDiagnosticsCache.rawFirestoreDocs)) {
            realStudentDiagnosticsCache.rawFirestoreDocs.forEach(d => {
                const qp = d.quizPath || d.examCategory || '';
                if (qp === pathPrefix || qp.startsWith(pathPrefix + ' > ')) {
                    const c = Number(d.correctCount) || 0;
                    const w = Number(d.wrongCount) || 0;
                    correct += c;
                    wrong += w;
                    solved += (c + w);
                }
            });
        }

        const acc = solved > 0 ? Math.round((correct / solved) * 100) : 0;
        return { solved, correct, wrong, skipped: skipSet.size, acc };
    }

    function computeExamStatsFromRealSources(examKey, firestoreDocs) {
        const localMap = readLocalTopicProgressForCurrentUser();
        let totalScore = 0;
        let totalAttempted = 0;
        let correctCount = 0;
        let wrongCount = 0;
        let skippedCount = 0;
        let quizzesPlayed = 0;
        let accuracyTrend = [];
        let totalAvgTimeC = 0, countC = 0;
        let totalAvgTimeW = 0, countW = 0;
        let subjectMap = {};
        const wrongIdSet = new Set();
        const skippedIdSet = new Set();

        (firestoreDocs || []).forEach(d => {
            const matchesExam = (d.examCategory === examKey) ||
                (d.quizPath && (d.quizPath.startsWith(examKey) || d.quizPath.startsWith('Daily Quiz Challenge > ' + examKey)));
            if (!matchesExam) return;

            quizzesPlayed++;
            totalScore += Number(d.score) || 0;
            const qAtt = d.attemptedQuestions !== undefined
                ? Number(d.attemptedQuestions)
                : ((Number(d.correctCount) || 0) + (Number(d.wrongCount) || 0));
            totalAttempted += qAtt;

            const c = d.correctCount !== undefined ? Number(d.correctCount) : Math.round(((Number(d.accuracy) || 0) / 100) * qAtt);
            const w = d.wrongCount !== undefined ? Number(d.wrongCount) : Math.max(0, qAtt - c);
            correctCount += c;
            wrongCount += w;
            accuracyTrend.push(Number(d.accuracy) || 0);

            if (d.avgTimeCorrect) { totalAvgTimeC += Number(d.avgTimeCorrect); countC++; }
            if (d.avgTimeWrong) { totalAvgTimeW += Number(d.avgTimeWrong); countW++; }

            if (d.subjectBreakdown && typeof d.subjectBreakdown === 'object') {
                Object.keys(d.subjectBreakdown).forEach(sKey => {
                    const cleanS = formatCleanTopicTitle(sKey);
                    if (!subjectMap[cleanS]) subjectMap[cleanS] = { attempts: 0, correct: 0 };
                    subjectMap[cleanS].attempts += Number(d.subjectBreakdown[sKey].attempts) || 0;
                    subjectMap[cleanS].correct += Number(d.subjectBreakdown[sKey].correct) || 0;
                });
            }
        });

        Object.keys(localMap).forEach(pathKey => {
            if (!pathKey.startsWith(examKey)) return;
            const rec = localMap[pathKey] || {};
            const cArr = Array.isArray(rec.correctIds) ? rec.correctIds : [];
            const wArr = Array.isArray(rec.wrongIds) ? rec.wrongIds : [];
            const sArr = Array.isArray(rec.skippedIds) ? rec.skippedIds : [];

            wArr.forEach(id => { if (!cArr.includes(id)) wrongIdSet.add(id); });
            sArr.forEach(id => { if (!cArr.includes(id) && !wArr.includes(id)) skippedIdSet.add(id); });

            if (quizzesPlayed === 0 && (cArr.length + wArr.length) > 0) {
                correctCount += cArr.length;
                wrongCount += wArr.length;
                totalAttempted += (cArr.length + wArr.length);
                totalScore += (cArr.length * 4) - wArr.length;

                const parts = pathKey.split(' > ').filter(Boolean);
                const subjGuess = formatCleanTopicTitle(parts[2] || parts[1] || examKey);
                if (!subjectMap[subjGuess]) subjectMap[subjGuess] = { attempts: 0, correct: 0 };
                subjectMap[subjGuess].attempts += (cArr.length + wArr.length);
                subjectMap[subjGuess].correct += cArr.length;
            }
        });

        skippedCount = skippedIdSet.size;
        const hasRealData = (totalAttempted > 0) || (quizzesPlayed > 0);
        const overallAccuracy = (correctCount + wrongCount) > 0
            ? Math.round((correctCount / (correctCount + wrongCount)) * 100)
            : 0;

        const subjectList = Object.keys(subjectMap)
            .filter(k => subjectMap[k].attempts > 0)
            .map(k => {
                const s = subjectMap[k];
                const pct = Math.round((s.correct / s.attempts) * 100);
                return {
                    name: k,
                    attempts: s.attempts,
                    correct: s.correct,
                    pct,
                    isWeak: pct < 50
                };
            })
            .sort((a, b) => b.pct - a.pct);

        return {
            hasRealData,
            quizzesPlayed,
            totalScore,
            totalAttempted,
            correctCount,
            wrongCount,
            skippedCount,
            wrongIds: Array.from(wrongIdSet),
            skippedIds: Array.from(skippedIdSet),
            overallAccuracy,
            recentTrend: accuracyTrend.slice(-8),
            avgTimeCorrect: countC > 0 ? Math.round(totalAvgTimeC / countC) : 0,
            avgTimeWrong: countW > 0 ? Math.round(totalAvgTimeW / countW) : 0,
            subjectList
        };
    }

    async function syncRealStudentDiagnostics(forceRefresh = false) {
        const uid = (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) ? currentUser.uid : null;
        if (!forceRefresh && realStudentDiagnosticsCache.loadedUid === uid && Object.keys(realStudentDiagnosticsCache.byExam).length > 0) {
            return;
        }
        if (realStudentDiagnosticsCache.loading) return;
        realStudentDiagnosticsCache.loading = true;

        let firestoreDocs = [];
        if (uid && typeof db !== 'undefined') {
            try {
                const snap = await db.collection('leaderboards').where('userId', '==', uid).get();
                snap.forEach(doc => firestoreDocs.push(doc.data()));
                firestoreDocs.sort((a, b) => (a.timestamp?.toMillis() || 0) - (b.timestamp?.toMillis() || 0));
            } catch (e) {}
        }

        realStudentDiagnosticsCache.rawFirestoreDocs = firestoreDocs;
        await verifyAndSyncAccurateDailyStreak(firestoreDocs);

        const exams = getLiveActiveExamCategories();
        const map = {};
        const globalWrong = new Set();
        const globalSkipped = new Set();

        exams.forEach(ex => {
            const st = computeExamStatsFromRealSources(ex, firestoreDocs);
            map[ex] = st;
            st.wrongIds.forEach(id => globalWrong.add(id));
            st.skippedIds.forEach(id => globalSkipped.add(id));
        });

        realStudentDiagnosticsCache.loadedUid = uid;
        realStudentDiagnosticsCache.byExam = map;
        realStudentDiagnosticsCache.allWrongIds = Array.from(globalWrong);
        realStudentDiagnosticsCache.allSkippedIds = Array.from(globalSkipped);
        realStudentDiagnosticsCache.loading = false;

        renderSim1DiagnosticDashboard();
        renderExamWorkspaceCardsGrid();
        renderSmartMistakeClinicCard();
    }

    // ==========================================
    // SIMULATION #1: REAL STUDENT DIAGNOSTIC WITH VIBRANT COLOR-CODED SYMBOLS
    // ==========================================
    var sim1ActiveExamIdx = 0;
    var sim1BlueprintTargetAcc = 85;

    window.selectSim1ExamTab = function(idx) {
        sim1ActiveExamIdx = idx;
        renderSim1DiagnosticDashboard();
        renderSmartMistakeClinicCard();
    };

    window.setSim1BlueprintTargetAcc = function(accVal) {
        sim1BlueprintTargetAcc = accVal;
        renderSim1DiagnosticDashboard();
    };

    function renderSim1DiagnosticDashboard() {
        const mount = document.getElementById('mcqsSim1DiagnosticMount');
        if (!mount) return;

        const inv = getLivePlatformInventory();
        const exams = inv.exams.length ? inv.exams : ['NEET', 'JEE', 'Board', 'General Knowledge'];
        const safeIdx = sim1ActiveExamIdx % exams.length;
        const activeExam = exams[safeIdx];
        const cleanExam = formatCleanTopicTitle(activeExam);
        const safeExamJs = activeExam.replace(/'/g, "\\'");

        const stats = (realStudentDiagnosticsCache.byExam && realStudentDiagnosticsCache.byExam[activeExam])
            || computeExamStatsFromRealSources(activeExam, []);

        const tabsHtml = exams.map((ex, i) => {
            const st = realStudentDiagnosticsCache.byExam?.[ex];
            const dot = (st && st.hasRealData) ? '<span style="color:#10b981;">●</span> ' : '';
            return `
                <button type="button" class="mcqs-exam-tab-pill ${i === safeIdx ? 'active' : ''}" onclick="selectSim1ExamTab(${i})">
                    ${dot}${formatCleanTopicTitle(ex)}
                </button>
            `;
        }).join('');

        if (stats.hasRealData) {
            const topSubj = stats.subjectList[0]
                ? `${stats.subjectList[0].name} · ${stats.subjectList[0].pct}%`
                : `${cleanExam} · ${stats.overallAccuracy}% Accuracy`;

            const pts = stats.recentTrend.length >= 2
                ? stats.recentTrend
                : [Math.max(0, stats.overallAccuracy - 10), stats.overallAccuracy];
            const svgW = 230, svgH = 54;
            const coords = pts.map((val, i) => {
                const x = 10 + (i / Math.max(1, pts.length - 1)) * (svgW - 20);
                const y = svgH - 7 - (Math.min(100, Math.max(0, val)) / 100) * (svgH - 16);
                return { x: Math.round(x), y: Math.round(y), val };
            });
            const polyPoints = coords.map(c => `${c.x},${c.y}`).join(' ');
            const areaPoints = `10,${svgH - 3} ${polyPoints} ${coords[coords.length - 1].x},${svgH - 3}`;

            const subjectBarsHtml = stats.subjectList.length > 0
                ? stats.subjectList.slice(0, 3).map(s => {
                    const col = s.pct >= 70 ? '#10b981' : (s.pct >= 50 ? '#fdb813' : '#ef4444');
                    const sIcon = getAutomaticIconForName(s.name, null, `${activeExam} > ${s.name}`);
                    return `
                        <div style="margin-bottom:7px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; font-size:11.5px; font-weight:800; margin-bottom:3px;">
                                <span style="color:#f8fafc; display:inline-flex; align-items:center; gap:5px;">
                                    <span>${sIcon}</span>
                                    <span>${s.name}</span>
                                    ${s.isWeak ? '<span style="color:#ef4444; font-size:10px;">(&lt;50% Weak)</span>' : ''}
                                </span>
                                <span style="display:inline-flex; align-items:center; gap:6px;">
                                    <span style="color:${col}; font-weight:900;">${s.pct}%</span>
                                    <span style="background:rgba(16,185,129,0.14); color:#cbd5e1; border:1px solid rgba(16,185,129,0.35); padding:1px 6px; border-radius:6px; font-size:9.5px; font-weight:800;">
                                        <span style="color:#10b981;">✔</span> ${s.correct}/${s.attempts}
                                    </span>
                                </span>
                            </div>
                            <div style="width:100%; height:6px; background:#090d16; border-radius:3px; overflow:hidden;">
                                <div style="width:${s.pct}%; height:100%; background:${col}; border-radius:3px;"></div>
                            </div>
                        </div>
                    `;
                }).join('')
                : `<div style="font-size:11px; color:#94a3b8;">Practice more chapters in ${cleanExam} to unlock subject bars.</div>`;

            let speedDiagnosisHtml = '';
            if (stats.avgTimeCorrect > 0 && stats.avgTimeWrong > 0) {
                if (stats.avgTimeWrong < stats.avgTimeCorrect) {
                    speedDiagnosisHtml = `<div style="margin-top:6px; background:rgba(245,158,11,0.12); border-left:3px solid #f59e0b; padding:5px 8px; border-radius:4px; font-size:10px; color:#fde68a; line-height:1.35;">⚡ <b>Impulse Trap:</b> You spent <b>${stats.avgTimeWrong}s</b> on Wrong vs <b>${stats.avgTimeCorrect}s</b> on Correct. Pause +5s before locking unsure options!</div>`;
                } else {
                    speedDiagnosisHtml = `<div style="margin-top:6px; background:rgba(56,189,248,0.12); border-left:3px solid #38bdf8; padding:5px 8px; border-radius:4px; font-size:10px; color:#bae6fd; line-height:1.35;">🧠 <b>Pacing Insight:</b> You spend <b>${stats.avgTimeWrong}s</b> on Wrong answers. Skip &amp; revisit tough MCQs on 2nd pass!</div>`;
                }
            }

            const grossMarks = stats.correctCount * 4;
            const negLost = stats.wrongCount;

            mount.innerHTML = `
                <div class="mcqs-diag-window">
                    <div class="mcqs-diag-floating-badge" onclick="window.location.hash='#/progress/${encodeURIComponent(activeExam)}'" style="cursor:pointer;">
                        <span style="color:#10b981; font-weight:900;">✔</span>
                        <span>Live Data: <b style="color:#fdb813;">${topSubj}</b></span>
                    </div>

                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                        <span style="font-size:10.5px; font-weight:800; color:#10b981;">🟢 LIVE STUDENT DIAGNOSTICS</span>
                        <div style="display:inline-flex; align-items:center; gap:6px; font-size:10.5px; font-weight:800;">
                            <span style="background:rgba(253,184,19,0.14); color:#fdb813; border:1px solid rgba(253,184,19,0.35); padding:2px 8px; border-radius:999px;">📋 ${stats.quizzesPlayed} Quiz${stats.quizzesPlayed === 1 ? '' : 'zes'}</span>
                            <span style="background:rgba(56,189,248,0.14); color:#38bdf8; border:1px solid rgba(56,189,248,0.35); padding:2px 8px; border-radius:999px;">📝 ${stats.totalAttempted} MCQs</span>
                        </div>
                    </div>

                    <div class="mcqs-exam-tab-row">${tabsHtml}</div>

                    <div class="mcqs-diag-grid">
                        <div class="mcqs-diag-subcard" onclick="window.location.hash='#/progress/${encodeURIComponent(activeExam)}'" style="cursor:pointer;">
                            <div>
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                                    <span style="font-size:10.5px; color:#38bdf8; font-weight:900; text-transform:uppercase;">📈 ${cleanExam} Score &amp; Trajectory</span>
                                    <span style="background:rgba(16,185,129,0.16); color:#10b981; border:1px solid rgba(16,185,129,0.4); padding:2px 8px; border-radius:999px; font-size:10.5px; font-weight:900;">🎯 ${stats.overallAccuracy}% Acc</span>
                                </div>

                                <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-top:6px; flex-wrap:wrap;">
                                    <div style="display:flex; align-items:baseline; gap:4px;">
                                        <span style="font-size:30px; font-weight:900; color:#fdb813; text-shadow:0 0 16px rgba(253,184,19,0.28);">${stats.totalScore}</span>
                                        <span style="font-size:11.5px; color:#e2e8f0; font-weight:800;">pts</span>
                                    </div>
                                    <span style="background:rgba(244,63,94,0.14); color:#f43f5e; border:1px solid rgba(244,63,94,0.38); padding:2px 8px; border-radius:7px; font-size:10px; font-weight:900;">🛡️ −${negLost} Neg Marks</span>
                                </div>

                                <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-top:6px;">
                                    <span style="background:rgba(16,185,129,0.16); border:1px solid rgba(16,185,129,0.45); color:#10b981; padding:3px 9px; border-radius:7px; font-size:11px; font-weight:900; display:inline-flex; align-items:center; gap:4px;">
                                        <span style="color:#10b981; font-size:12px;">✔</span> ${stats.correctCount} Correct (+${grossMarks})
                                    </span>
                                    <span style="background:rgba(239,68,68,0.16); border:1px solid rgba(239,68,68,0.45); color:#ef4444; padding:3px 9px; border-radius:7px; font-size:11px; font-weight:900; display:inline-flex; align-items:center; gap:4px;">
                                        <span style="color:#ef4444; font-size:12px;">✖</span> ${stats.wrongCount} Wrong (−${negLost})
                                    </span>
                                </div>
                            </div>

                            <div style="margin:8px 0 6px 0;">
                                <svg viewBox="0 0 ${svgW} ${svgH}" style="width:100%; height:50px; overflow:visible;">
                                    <polygon points="${areaPoints}" fill="rgba(16, 185, 129, 0.16)"/>
                                    <polyline points="${polyPoints}" fill="none" stroke="#10b981" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
                                    ${coords.map((c, idxC) => `<circle cx="${c.x}" cy="${c.y}" r="3.5" fill="${idxC === coords.length - 1 ? '#10b981' : '#fdb813'}" stroke="#000" stroke-width="1"/>`).join('')}
                                </svg>
                                <div style="display:flex; justify-content:space-between; font-size:9.5px; font-weight:800; margin-top:2px;">
                                    <span style="color:#fdb813;">● Start: ${coords[0].val}%</span>
                                    <span style="color:#10b981;">● Latest: ${stats.overallAccuracy}% Acc</span>
                                </div>
                            </div>

                            <div style="border-top:1px solid rgba(255,255,255,0.08); padding-top:7px;">
                                <div style="font-size:10px; font-weight:800; color:#cbd5e1; text-transform:uppercase; margin-bottom:5px;">📚 Your Subject Mastery:</div>
                                ${subjectBarsHtml}
                            </div>
                        </div>

                        <div style="display:flex; flex-direction:column; gap:8px;">
                            <div class="mcqs-diag-subcard" style="padding:10px;">
                                <div style="font-size:10px; color:#fdb813; font-weight:800; text-transform:uppercase; margin-bottom:5px;">⏱️ Speed-vs-Accuracy Autopsy</div>
                                <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
                                    <div style="background:rgba(16,185,129,0.12); border:1px solid rgba(16,185,129,0.4); border-radius:7px; padding:6px; text-align:center;">
                                        <div style="font-size:15px; font-weight:900; color:#10b981;">✔ ${stats.avgTimeCorrect ? stats.avgTimeCorrect + 's' : '--'}</div>
                                        <div style="font-size:9.5px; color:#e2e8f0; font-weight:700;">Avg on Correct</div>
                                    </div>
                                    <div style="background:rgba(239,68,68,0.12); border:1px solid rgba(239,68,68,0.4); border-radius:7px; padding:6px; text-align:center;">
                                        <div style="font-size:15px; font-weight:900; color:#ef4444;">✖ ${stats.avgTimeWrong ? stats.avgTimeWrong + 's' : '--'}</div>
                                        <div style="font-size:9.5px; color:#e2e8f0; font-weight:700;">Avg on Wrong</div>
                                    </div>
                                </div>
                                ${speedDiagnosisHtml}
                            </div>

                            <div class="mcqs-diag-subcard" style="padding:10px;">
                                <div style="display:flex; justify-content:space-between; align-items:center;">
                                    <span style="font-size:10px; color:#38bdf8; font-weight:800; text-transform:uppercase;">🛡️ Negative-Mark Shield</span>
                                    <span style="font-size:10.5px; color:#10b981; font-weight:900;">+${grossMarks} Gross</span>
                                </div>
                                <div style="font-size:11px; color:#cbd5e1; margin-top:3px; line-height:1.35;">
                                    Fixing your <b style="color:#ef4444;">${stats.wrongIds.length || stats.wrongCount} Wrong MCQs</b> in the Mistake Clinic recovers <b style="color:#10b981;">+${(stats.wrongIds.length || stats.wrongCount) * 5} marks</b>!
                                </div>
                                <button type="button" onclick="window.location.hash='#/progress/${encodeURIComponent(activeExam)}'" style="margin-top:8px; width:100%; background:#fdb813; color:#000; border:none; padding:7px 10px; border-radius:8px; font-size:11.5px; font-weight:900; cursor:pointer; display:flex; justify-content:space-between; align-items:center;">
                                    <span>Open Full ${cleanExam} Analytics</span>
                                    <span>&rarr;</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            `;
            return;
        }

        const realSubjs = (inv.subjectsByExam && inv.subjectsByExam[activeExam]) || [];
        const totalQuestionsBase = cleanExam.toLowerCase().includes('neet') ? 180 : (cleanExam.toLowerCase().includes('jee') ? 75 : 100);
        const maxMarks = totalQuestionsBase * 4;
        const simCorrect = Math.round((sim1BlueprintTargetAcc / 100) * totalQuestionsBase);
        const simWrong = totalQuestionsBase - simCorrect;
        const simNetScore = (simCorrect * 4) - simWrong;

        const syllabusPreviewHtml = realSubjs.length > 0
            ? realSubjs.slice(0, 3).map(s => {
                const safeSubjPath = s.fullPath.split(' > ').map(encodeURIComponent).join('/');
                return `
                    <div onclick="window.location.hash='#/path/${safeSubjPath}'" style="display:flex; justify-content:space-between; align-items:center; background:#0b0f19; border:1px solid rgba(255,255,255,0.07); padding:6px 10px; border-radius:7px; margin-bottom:4px; cursor:pointer; font-size:11.5px;">
                        <span style="color:#e2e8f0; font-weight:700;">📘 ${s.label}</span>
                        <span style="color:#38bdf8; font-size:10.5px; font-weight:800;">${s.chapterCount > 0 ? `${s.chapterCount} Chapters` : 'Open'} &rarr;</span>
                    </div>
                `;
            }).join('')
            : `<div style="font-size:11px; color:#94a3b8;">Tap below to start practicing ${cleanExam}.</div>`;

        mount.innerHTML = `
            <div class="mcqs-diag-window">
                <div class="mcqs-diag-floating-badge">
                    <span style="color:#fdb813;">✨</span>
                    <span>${cleanExam} Live Diagnostics — Ready to Activate</span>
                </div>

                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                    <span style="font-size:10.5px; font-weight:800; color:#fdb813;">⚡ 0 ${cleanExam.toUpperCase()} QUIZZES ATTEMPTED YET</span>
                    <span style="font-size:10px; color:#94a3b8;">Take 1 quiz to unlock your live stats</span>
                </div>

                <div class="mcqs-exam-tab-row">${tabsHtml}</div>

                <div class="mcqs-diag-grid">
                    <div class="mcqs-diag-subcard">
                        <div>
                            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:4px; margin-bottom:6px;">
                                <span style="font-size:10px; color:#94a3b8; font-weight:800; text-transform:uppercase;">🎯 ${cleanExam} Target Calculator:</span>
                                <div style="display:flex; gap:4px;">
                                    ${[75, 85, 95].map(acc => `
                                        <button type="button" onclick="setSim1BlueprintTargetAcc(${acc})" style="background:${sim1BlueprintTargetAcc === acc ? '#fdb813' : '#0b0f19'}; color:${sim1BlueprintTargetAcc === acc ? '#000' : '#94a3b8'}; border:1px solid ${sim1BlueprintTargetAcc === acc ? '#fdb813' : '#334155'}; border-radius:5px; padding:2px 7px; font-size:10px; font-weight:800; cursor:pointer;">${acc}%</button>
                                    `).join('')}
                                </div>
                            </div>

                            <div style="background:#0b0f19; border:1px solid rgba(255,255,255,0.07); border-radius:9px; padding:8px 10px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                                <div>
                                    <div style="font-size:9.5px; color:#94a3b8; font-weight:700;">AT ${sim1BlueprintTargetAcc}% ACCURACY</div>
                                    <div style="font-size:22px; font-weight:900; color:#10b981;">${simNetScore} <span style="font-size:11px; color:#94a3b8;">/ ${maxMarks}</span></div>
                                </div>
                                <div style="font-size:10.5px; text-align:right;">
                                    <div style="color:#10b981; font-weight:800;">✔ ${simCorrect} (+${simCorrect * 4})</div>
                                    <div style="color:#ef4444; font-weight:800;">✖ ${simWrong} (−${simWrong})</div>
                                </div>
                            </div>
                        </div>

                        <div>
                            <div style="font-size:10px; font-weight:800; color:#94a3b8; text-transform:uppercase; margin-bottom:4px;">${cleanExam} Subjects Ready:</div>
                            ${syllabusPreviewHtml}
                        </div>
                    </div>

                    <div style="display:flex; flex-direction:column; gap:8px;">
                        <div class="mcqs-diag-subcard" style="padding:10px;">
                            <div style="font-size:10px; color:#38bdf8; font-weight:800; text-transform:uppercase; margin-bottom:3px;">🧬 Zero Fake Data Policy</div>
                            <div style="font-size:11px; color:#cbd5e1; line-height:1.4;">Complete your 1st quiz in <b>${cleanExam}</b> to unlock your real <b>Score Trajectory, Impulse-Trap Speed Autopsy &amp; Weak-Spot Bars</b>.</div>
                        </div>

                        <div class="mcqs-diag-subcard" style="padding:10px;">
                            <div style="font-size:10px; color:#10b981; font-weight:800; text-transform:uppercase; margin-bottom:4px;">🚀 Unlock Your Live Stats</div>
                            <button type="button" onclick="jumpToSection(['${safeExamJs}'])" style="width:100%; background:linear-gradient(135deg, #fdb813, #f59e0b); color:#000; border:none; padding:8px 10px; border-radius:8px; font-size:11.5px; font-weight:900; cursor:pointer; display:flex; justify-content:space-between; align-items:center;">
                                <span>Start 1st ${cleanExam} Quiz</span>
                                <span>&rarr;</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    // ==========================================
    // SMART MISTAKE CLINIC
    // ==========================================
    var clinicMode = 'WRONG';

    window.setSmartClinicMode = function(mode) {
        clinicMode = mode;
        renderSmartMistakeClinicCard();
    };

    window.launchSmartMistakeClinicSession = async function() {
        const inv = getLivePlatformInventory();
        const exams = inv.exams.length ? inv.exams : ['NEET'];
        const activeExam = exams[sim1ActiveExamIdx % exams.length];
        const st = realStudentDiagnosticsCache.byExam?.[activeExam];

        const btn = document.getElementById('btnLaunchSmartClinic');
        if (btn) { btn.disabled = true; btn.innerText = '⏳ Building Session...'; }

        try {
            let targetIds = [];
            let sessionTitle = `${formatCleanTopicTitle(activeExam)} > Smart Clinic`;

            if (clinicMode === 'WRONG') {
                targetIds = (st && st.wrongIds && st.wrongIds.length > 0) ? st.wrongIds : realStudentDiagnosticsCache.allWrongIds;
                sessionTitle = `${formatCleanTopicTitle(activeExam)} > Mistake Clinic (Wrong MCQs)`;
            } else if (clinicMode === 'SKIPPED') {
                targetIds = (st && st.skippedIds && st.skippedIds.length > 0) ? st.skippedIds : realStudentDiagnosticsCache.allSkippedIds;
                sessionTitle = `${formatCleanTopicTitle(activeExam)} > Skipped Recovery`;
            } else if (clinicMode === 'BOOKMARKS') {
                targetIds = Array.isArray(userBookmarks) ? [...userBookmarks] : [];
                sessionTitle = `Saved Bookmarks Practice`;
            }

            let questionsToLaunch = [];

            if (clinicMode !== 'SPRINT' && targetIds.length > 0 && typeof db !== 'undefined') {
                const sliceIds = targetIds.slice(0, 30);
                for (let i = 0; i < sliceIds.length; i += 10) {
                    const chunk = sliceIds.slice(i, i + 10);
                    const snap = await db.collection('content').where(firebase.firestore.FieldPath.documentId(), 'in', chunk).get();
                    snap.forEach(doc => {
                        const d = doc.data();
                        if (!d.type || d.type === 'mcq') questionsToLaunch.push({ id: doc.id, ...d });
                    });
                }
            }

            if (questionsToLaunch.length === 0 && typeof db !== 'undefined') {
                sessionTitle = `${formatCleanTopicTitle(activeExam)} > ⚡ 5-Min Rapid Sprint`;
                const pool = typeof window.getFastExamPoolForTools === 'function'
                    ? [...(await window.getFastExamPoolForTools(activeExam, 40))]
                    : [];
                for (let i = pool.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [pool[i], pool[j]] = [pool[j], pool[i]];
                }
                questionsToLaunch = pool.slice(0, 10);
            }

            if (questionsToLaunch.length === 0) {
                showNotification('⚠️ Select an exam folder to start practicing!');
                jumpToSection([activeExam]);
                return;
            }

            document.body.classList.add('hide-ai-btn');
            document.body.classList.add('mcqs-anti-cheat-active');
            document.body.classList.add('mcqs-quiz-screen-active');
            document.body.classList.add('hide-bottom-bar');
            document.body.classList.remove('mcqs-on-root-home');

            currentQuestions = questionsToLaunch;
            currentQuizPath = sessionTitle;
            currentIndex = 0;
            userAnswers = {};
            timeSpent = {};
            window.location.hash = '#/quiz';
            setTimeout(() => {
                if (typeof renderQuizInterface === 'function') renderQuizInterface();
                if (typeof startQuestionTimer === 'function') startQuestionTimer();
                syncQuizScreenAndAntiCheatState();
            }, 60);
        } catch (e) {
            showNotification('⚠️ Error launching session: ' + e.message);
        } finally {
            if (btn) { btn.disabled = false; btn.innerText = '⚡ Launch Selected Clinic Session'; }
        }
    };

    function renderSmartMistakeClinicCard() {
        const mount = document.getElementById('mcqsSmartClinicMount');
        if (!mount) return;

        const inv = getLivePlatformInventory();
        const exams = inv.exams.length ? inv.exams : ['NEET'];
        const activeExam = exams[sim1ActiveExamIdx % exams.length];
        const cleanExam = formatCleanTopicTitle(activeExam);
        const st = realStudentDiagnosticsCache.byExam?.[activeExam];

        const wrongCnt = (st && st.wrongIds && st.wrongIds.length > 0) ? st.wrongIds.length : realStudentDiagnosticsCache.allWrongIds.length;
        const skipCnt = (st && st.skippedIds && st.skippedIds.length > 0) ? st.skippedIds.length : realStudentDiagnosticsCache.allSkippedIds.length;
        const bmCnt = Array.isArray(userBookmarks) ? userBookmarks.length : 0;

        if (clinicMode === 'WRONG' && wrongCnt === 0 && skipCnt === 0 && bmCnt === 0) {
            clinicMode = 'SPRINT';
        }

        const modes = [
            { id: 'WRONG', icon: '❌', color: '#ef4444', bg: 'rgba(239,68,68,0.16)', title: 'Fix My Wrong MCQs', count: `${wrongCnt} MCQs`, desc: 'Re-attempt questions you got wrong & turn −1 into +4' },
            { id: 'SKIPPED', icon: '⏭️', color: '#eab308', bg: 'rgba(234,179,8,0.16)', title: 'Clear Skipped Queue', count: `${skipCnt} MCQs`, desc: 'Practice questions you left unattempted in past tests' },
            { id: 'BOOKMARKS', icon: '🔖', color: '#c084fc', bg: 'rgba(168,85,247,0.16)', title: 'Saved Bookmarks', count: `${bmCnt} MCQs`, desc: 'Test yourself on your bookmarked high-yield questions' },
            { id: 'SPRINT', icon: '⚡', color: '#38bdf8', bg: 'rgba(56,189,248,0.16)', title: `5-Min ${cleanExam} Sprint`, count: '10 Rapid MCQs', desc: `Instant 10-question reflex booster from ${cleanExam}` }
        ];

        const modeCardsHtml = modes.map(m => {
            const active = clinicMode === m.id;
            return `
                <div onclick="setSmartClinicMode('${m.id}')" style="background:${active ? m.bg : '#0b101d'}; border:1.5px solid ${active ? m.color : 'rgba(255,255,255,0.09)'}; border-radius:10px; padding:10px 12px; cursor:pointer; transition:0.15s;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
                        <span style="font-size:12.5px; font-weight:800; color:#fff;">${m.icon} ${m.title}</span>
                        <span style="font-size:10.5px; font-weight:900; color:${m.color}; background:${m.bg}; border:1px solid ${m.color}; padding:2px 8px; border-radius:999px;">${m.count}</span>
                    </div>
                    <div style="font-size:11px; color:#94a3b8; margin-top:4px; line-height:1.35;">${m.desc}</div>
                </div>
            `;
        }).join('');

        mount.innerHTML = `
            <div class="mcqs-clinic-box" id="mcqs-mistake-clinic-anchor">
                <div>
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
                        <span style="background:rgba(56,189,248,0.18); color:#38bdf8; border:1px solid rgba(56,189,248,0.45); font-size:10px; font-weight:900; padding:3px 9px; border-radius:999px;">🧬 ZERO-REPEAT MISTAKE CLINIC</span>
                        <span style="font-size:11px; color:#94a3b8; font-weight:700;">Active: <b style="color:#fdb813;">${cleanExam}</b></span>
                    </div>
                    <h3 style="margin:0 0 4px 0; font-size:18px; font-weight:900; color:#ffffff;">Smart Mistake Clinic &amp; Rapid Sprint</h3>
                    <p style="margin:0 0 12px 0; font-size:12.5px; color:#94a3b8;">Convert your personal weak spots into guaranteed marks or run a 5-minute reflex sprint.</p>

                    <div class="mcqs-clinic-modes-grid">
                        ${modeCardsHtml}
                    </div>
                </div>

                <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:9px;">
                    <button type="button" onclick="window.openRevisionHub('srs')" style="background:rgba(16,185,129,0.15); color:#10b981; border:1px solid rgba(16,185,129,0.45); padding:9px 10px; border-radius:10px; font-size:12px; font-weight:900; cursor:pointer;">
                        🧠 SRS Queue (${typeof window.getMcqsSrsDueCount === 'function' ? window.getMcqsSrsDueCount().due : 0} Due)
                    </button>
                    <button type="button" onclick="window.openRevisionHub('flashcards')" style="background:rgba(168,85,247,0.16); color:#c084fc; border:1px solid rgba(168,85,247,0.45); padding:9px 10px; border-radius:10px; font-size:12px; font-weight:900; cursor:pointer;">
                        🃏 3D NCERT Flashcards
                    </button>
                </div>
                <div style="display:flex; gap:10px; flex-wrap:wrap;">
                    <button type="button" id="btnLaunchSmartClinic" onclick="launchSmartMistakeClinicSession()" style="flex:2; min-width:180px; background:linear-gradient(135deg, #38bdf8, #0284c7); color:#fff; border:none; padding:11px 16px; border-radius:10px; font-size:13px; font-weight:900; cursor:pointer; box-shadow:0 6px 20px rgba(56,189,248,0.3);">
                        ⚡ Launch Selected Clinic Session &rarr;
                    </button>
                    <button type="button" onclick="window.openMistakeNotebook()" style="flex:1; min-width:130px; background:rgba(239,68,68,0.14); color:#fca5a5; border:1px solid rgba(239,68,68,0.4); padding:11px 12px; border-radius:10px; font-size:12px; font-weight:800; cursor:pointer;">
                        📓 Mistake Book (${window.McqsMistakeBook ? window.McqsMistakeBook.getCount() : 0})
                    </button>
                    <button type="button" onclick="window.location.hash='#/diary'" style="flex:1; min-width:110px; background:rgba(255,255,255,0.06); color:#cbd5e1; border:1px solid rgba(255,255,255,0.14); padding:11px 12px; border-radius:10px; font-size:12px; font-weight:800; cursor:pointer;">
                        📔 Doubt Diary
                    </button>
                </div>
            </div>
        `;
    }

    // ==========================================
    // CUSTOM MOCK STUDIO & EXAM WORKSPACE CARDS
    // ==========================================
    var homeStudioState = {
        exam: '',
        diff: 'Mixed',
        limit: 45
    };

    window.setHomeStudioOption = function(field, val) {
        homeStudioState[field] = val;
        renderCustomMockStudioCard();
    };

    window.launchCustomStudioWithPreselection = function(optionalExamKey) {
        const inv = getLivePlatformInventory();
        const chosenExam = optionalExamKey || homeStudioState.exam || inv.exams[0] || '';
        if (!chosenExam) {
            forceCwStep1();
            return;
        }
        cwPath = chosenExam;
        cwDiff = homeStudioState.diff || 'Mixed';
        cwLimit = Number(homeStudioState.limit) || 45;
        cwSelectedSubjects = [];
        cwSelectedChapters = [];
        window.location.hash = '#/custom-setup';
        setTimeout(() => {
            if (typeof cwStep2 === 'function') {
                cwStep2();
                const diffEl = document.getElementById('cwDiffSelect');
                if (diffEl) diffEl.value = cwDiff;
                const numEl = document.getElementById('cwNum');
                if (numEl) numEl.value = String(cwLimit);
            }
        }, 60);
    };

    function renderCustomMockStudioCard() {
        const mount = document.getElementById('mcqsCustomStudioMount');
        if (!mount) return;

        const inv = getLivePlatformInventory();
        let excludedSet = new Set((window.customPracticeConfig && Array.isArray(window.customPracticeConfig.excludedExams)) ? window.customPracticeConfig.excludedExams : []);
        const validExams = inv.exams.filter(k => !excludedSet.has(k));
        if (!homeStudioState.exam || !validExams.includes(homeStudioState.exam)) {
            homeStudioState.exam = validExams[0] || inv.exams[0] || 'NEET';
        }

        const examPills = validExams.map(ex => {
            const clean = formatCleanTopicTitle(ex);
            const active = homeStudioState.exam === ex;
            const safe = ex.replace(/'/g, "\\'");
            return `<button type="button" class="mcqs-studio-opt-pill ${active ? 'active' : ''}" onclick="setHomeStudioOption('exam', '${safe}')">${clean}</button>`;
        }).join('');

        const diffPills = [
            { id: 'Mixed', lbl: '⚡ Mixed' },
            { id: 'Easy', lbl: '🟢 Easy' },
            { id: 'Medium', lbl: '🟡 Med' },
            { id: 'Hard', lbl: '🔴 Hard' }
        ].map(d => `
            <button type="button" class="mcqs-studio-opt-pill ${homeStudioState.diff === d.id ? 'active' : ''}" onclick="setHomeStudioOption('diff', '${d.id}')">${d.lbl}</button>
        `).join('');

        const countPills = [25, 45, 90, 180, 250].map(n => `
            <button type="button" class="mcqs-studio-opt-pill ${Number(homeStudioState.limit) === n ? 'active' : ''}" onclick="setHomeStudioOption('limit', ${n})">${n}</button>
        `).join('');

        mount.innerHTML = `
            <div class="mcqs-studio-box">
                <div>
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
                        <span style="background:rgba(253,184,19,0.2); color:#fdb813; border:1px solid rgba(253,184,19,0.5); font-size:10px; font-weight:900; padding:3px 9px; border-radius:999px;">🎯 CUSTOM MOCK BUILDER (20–250 MCQS)</span>
                        <span style="font-size:11px; color:#94a3b8; font-weight:700;">Multi-Chapter</span>
                    </div>
                    <h3 style="margin:0 0 4px 0; font-size:18px; font-weight:900; color:#ffffff;">Build Tailored Multi-Subject Mock Test</h3>
                    <p style="margin:0 0 12px 0; font-size:12.5px; color:#94a3b8;">Pick your exam, difficulty tier, and question count, then select chapters.</p>

                    <div style="display:flex; flex-direction:column; gap:10px; margin-bottom:14px;">
                        <div>
                            <div style="font-size:10px; font-weight:800; color:#94a3b8; text-transform:uppercase;">1. Target Exam</div>
                            <div class="mcqs-studio-pill-group">${examPills}</div>
                        </div>
                        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(140px, 1fr)); gap:10px;">
                            <div>
                                <div style="font-size:10px; font-weight:800; color:#94a3b8; text-transform:uppercase;">2. Difficulty</div>
                                <div class="mcqs-studio-pill-group">${diffPills}</div>
                            </div>
                            <div>
                                <div style="font-size:10px; font-weight:800; color:#94a3b8; text-transform:uppercase;">3. MCQs Count</div>
                                <div class="mcqs-studio-pill-group">${countPills}</div>
                            </div>
                        </div>
                    </div>
                </div>

                <button type="button" class="mcqs-btn-gold" onclick="launchCustomStudioWithPreselection()" style="width:100%;">
                    Select Chapters &amp; Launch (${homeStudioState.limit} MCQs) 🚀
                </button>
            </div>
        `;
    }

    function renderExamWorkspaceCardsGrid() {
        const mount = document.getElementById('mcqsExamWorkspacesMount');
        if (!mount) return;

        const inv = getLivePlatformInventory();
        let usedColors = new Set();
        let usedIcons = new Set();

        const cardsHtml = inv.exams.map((exKey, idx) => {
            const cleanEx = getTopicDisplayName([exKey], exKey);
            const safeEx = exKey.replace(/'/g, "\\'");
            const customIcon = getTopicDisplayIcon([exKey]);
            const th = getAutoTopicTheme(cleanEx, customIcon, idx, usedColors, '📘', usedIcons, exKey);

            const st = realStudentDiagnosticsCache.byExam?.[exKey];
            const statusBadge = (st && st.hasRealData)
                ? `<span style="font-size:10.5px; font-weight:800; background:rgba(16,185,129,0.16); color:#10b981; border:1px solid rgba(16,185,129,0.4); padding:3px 9px; border-radius:999px;">🟢 ${st.totalAttempted} Solved • ${st.overallAccuracy}%</span>`
                : `<span style="font-size:10.5px; font-weight:800; background:${th.bg}; color:${th.c}; border:1px solid ${th.border}; padding:3px 9px; border-radius:999px;">⚡ Open Suite</span>`;

            const directFolders = inv.directChildrenByExam[exKey] || [];
            let folderChipsHtml = '';
            if (directFolders.length > 0) {
                let chipColorSet = new Set();
                const visibleFolders = directFolders.slice(0, 6);
                folderChipsHtml = visibleFolders.map((childKey, cIdx) => {
                    const childFull = `${exKey} > ${childKey}`;
                    const cleanChild = getTopicDisplayName([exKey, childKey], childKey);
                    const childCustomIcon = getTopicDisplayIcon([exKey, childKey]);
                    const chipTheme = getAutoTopicTheme(cleanChild, childCustomIcon, cIdx, chipColorSet, '📘', null, childFull);
                    const safeChild = childKey.replace(/'/g, "\\'");
                    return `
                        <span class="mcqs-subfolder-chip" style="border-color:${chipTheme.border}; background:${chipTheme.bg};" onclick="event.stopPropagation(); jumpToSection(['${safeEx}', '${safeChild}'])">
                            ${chipTheme.i === 'NONE' ? '' : `<span style="color:${chipTheme.c};">${chipTheme.i}</span>`} <span>${cleanChild}</span>
                        </span>
                    `;
                }).join('');
                if (directFolders.length > 6) {
                    folderChipsHtml += `<span class="mcqs-subfolder-chip" style="border-color:${th.border}; background:${th.bg}; color:${th.c};">+${directFolders.length - 6} more &rarr;</span>`;
                }
            } else {
                folderChipsHtml = `
                    <span class="mcqs-subfolder-chip" style="border-color:rgba(6,182,212,0.5); background:rgba(6,182,212,0.12);" onclick="event.stopPropagation(); jumpToSection(['${safeEx}'])">📝 Practice MCQs</span>
                    <span class="mcqs-subfolder-chip" style="border-color:rgba(253,184,19,0.5); background:rgba(253,184,19,0.12);" onclick="event.stopPropagation(); launchCustomStudioWithPreselection('${safeEx}')">🎯 Custom ${cleanEx} Mock</span>
                    <span class="mcqs-subfolder-chip" style="border-color:rgba(16,185,129,0.5); background:rgba(16,185,129,0.12);" onclick="event.stopPropagation(); window.location.hash='#/progress/${encodeURIComponent(exKey)}'">📊 ${cleanEx} Analytics</span>
                `;
            }

            const subjCount = (inv.subjectsByExam[exKey] || []).length;

            return `
                <div class="mcqs-modern-exam-card" style="--exam-color:${th.c}; --exam-bg:${th.bg}; --exam-border:${th.border}; --exam-glow:${th.glow};" onclick="jumpToSection(['${safeEx}'])">
                    <div>
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
                            <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                                ${th.i === 'NONE' ? '' : `<div style="width:40px; height:40px; border-radius:11px; background:${th.bg}; border:1px solid ${th.border}; color:${th.c}; display:flex; align-items:center; justify-content:center; font-size:20px; flex-shrink:0;">${th.i}</div>`}
                                <div style="min-width:0;">
                                    <h4 style="margin:0; font-size:16.5px; font-weight:900; color:#ffffff;">${cleanEx}</h4>
                                    <div style="font-size:11px; color:#94a3b8; margin-top:1px;">${subjCount > 0 ? `${subjCount} Subjects • ` : ''}${directFolders.length || 'Complete'} Suite</div>
                                </div>
                            </div>
                            ${statusBadge}
                        </div>

                        <div style="margin-bottom:12px;">
                            <div style="font-size:10px; font-weight:800; color:#94a3b8; text-transform:uppercase; margin-bottom:6px;">Direct Jump Inside ${cleanEx}:</div>
                            <div class="mcqs-subfolder-chip-row">${folderChipsHtml}</div>
                        </div>
                    </div>

                    <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid rgba(255,255,255,0.07); padding-top:9px; font-size:12px; font-weight:800; color:${th.c};">
                        <span>Open ${cleanEx} Workspace</span>
                        <span>&rarr;</span>
                    </div>
                </div>
            `;
        }).join('');

        mount.innerHTML = `<div class="mcqs-exam-cards-grid">${cardsHtml}</div>`;
    }

    function buildRemadeQuickLinksAndEssentialHtml() {
        const quickLinksList = (window.sidebarConfig && Array.isArray(window.sidebarConfig.quickLinks)) ? window.sidebarConfig.quickLinks : [];
        const essentialList = (window.sidebarConfig && Array.isArray(window.sidebarConfig.essentialPractice)) ? window.sidebarConfig.essentialPractice : [];
        const streakVal = verifiedStreakData.trueStreak || 0;

        let usedColorsQ = new Set();
        const qHtml = quickLinksList.map((item, idx) => {
            const displayTitle = resolveAdminLinkTitle(item);
            const encodedPath = encodeURIComponent(item.path);
            const th = getAutoTopicTheme(displayTitle, item.icon || getTopicDisplayIcon(item.path), idx, usedColorsQ, '📚', null, item.path);
            return `
                <div class="mcqs-modern-link-item" style="--link-color:${th.c}; --link-bg:${th.bg}; --link-border:${th.border}; --link-glow:${th.glow};" onclick="openSidebarItem('${encodedPath}')">
                    <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                        <span style="width:32px; height:32px; border-radius:8px; background:${th.bg}; border:1px solid ${th.border}; display:flex; align-items:center; justify-content:center; font-size:16px; flex-shrink:0;">${th.i}</span>
                        <div style="font-size:13px; font-weight:800; color:#ffffff; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${displayTitle}</div>
                    </div>
                    <span style="color:${th.c}; font-weight:900; font-size:14px; flex-shrink:0;">&rsaquo;</span>
                </div>
            `;
        }).join('');

        let usedColorsE = new Set(['#fdb813']);
        let eHtml = `
            <div class="mcqs-modern-link-item" style="--link-color:#fdb813; --link-bg:rgba(253,184,19,0.16); --link-border:rgba(253,184,19,0.55); --link-glow:rgba(253,184,19,0.25);" onclick="jumpToSection(['Daily Quiz Challenge'])">
                <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                    <span style="width:32px; height:32px; border-radius:8px; background:rgba(253,184,19,0.2); border:1px solid rgba(253,184,19,0.55); display:flex; align-items:center; justify-content:center; font-size:16px; flex-shrink:0;">📅</span>
                    <div style="min-width:0;">
                        <div style="font-size:13px; font-weight:900; color:#fdb813;">Daily Quiz Challenge</div>
                        <div style="font-size:10.5px; color:#cbd5e1;">🔥 <span id="mcqsHomeDailyStreakNum">${streakVal}</span> Day Streak</div>
                    </div>
                </div>
                <span style="color:#fdb813; font-weight:900; font-size:14px; flex-shrink:0;">&rsaquo;</span>
            </div>
        `;

        essentialList.forEach((item, idx) => {
            if (item.path === 'Daily Quiz Challenge') return;
            const displayTitle = resolveAdminLinkTitle(item);
            const encodedPath = encodeURIComponent(item.path);
            const th = getAutoTopicTheme(displayTitle, item.icon || getTopicDisplayIcon(item.path), idx + 4, usedColorsE, '📝', null, item.path);
            eHtml += `
                <div class="mcqs-modern-link-item" style="--link-color:${th.c}; --link-bg:${th.bg}; --link-border:${th.border}; --link-glow:${th.glow};" onclick="openSidebarItem('${encodedPath}')">
                    <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                        <span style="width:32px; height:32px; border-radius:8px; background:${th.bg}; border:1px solid ${th.border}; display:flex; align-items:center; justify-content:center; font-size:16px; flex-shrink:0;">${th.i}</span>
                        <div style="font-size:13px; font-weight:800; color:#ffffff; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${displayTitle}</div>
                    </div>
                    <span style="color:${th.c}; font-weight:900; font-size:14px; flex-shrink:0;">&rsaquo;</span>
                </div>
            `;
        });

        return `
            <div style="background:#0d121f; border:1px solid rgba(255,255,255,0.09); border-radius:16px; padding:16px; height:100%; box-sizing:border-box; display:flex; flex-direction:column; justify-content:space-between; gap:16px;">
                <div>
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                        <h3 style="margin:0; font-size:13.5px; font-weight:900; color:#fff; text-transform:uppercase; letter-spacing:0.5px; border-left:3px solid #a855f7; padding-left:8px;">📚 Quick Links</h3>
                        <span style="font-size:10.5px; color:#c084fc; font-weight:800;">Instant Access</span>
                    </div>
                    <div class="mcqs-links-list-grid">${qHtml || '<span style="color:#64748b; font-size:12px;">No quick links added.</span>'}</div>
                </div>

                <div>
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                        <h3 style="margin:0; font-size:13.5px; font-weight:900; color:#fff; text-transform:uppercase; letter-spacing:0.5px; border-left:3px solid #fdb813; padding-left:8px;">⚡ Essential Practice</h3>
                        <span style="font-size:10.5px; color:#fdb813; font-weight:800;">Daily &amp; PYQs</span>
                    </div>
                    <div class="mcqs-links-list-grid">${eHtml}</div>
                </div>
            </div>
        `;
    }

    // ==========================================
    // MODERNIZED INNER FOLDER VIEW
    // ==========================================
    function classifySubtopicModuleBadge(cleanName, fullCheckPath, typeValue, childKeys) {
        if (String(fullCheckPath || '').startsWith('Daily Quiz Challenge > ')) {
            return { badge: '📅 Daily Mix', desc: 'Fresh mix of all subjects & difficulty levels' };
        }
        const lower = cleanName.toLowerCase();
        if (lower === 'easy') return { badge: '🟢 Warmup Tier', desc: 'NCERT direct & foundational concepts' };
        if (lower === 'medium') return { badge: '🟡 Standard Tier', desc: 'Exam-level conceptual & statement MCQs' };
        if (lower === 'hard') return { badge: '🔴 Rank Booster', desc: 'Multi-concept, assertion & analytical MCQs' };
        if (lower === 'mixed') return { badge: '⚡ Shuffled Mix', desc: 'Balanced combination of Easy, Medium & Hard' };

        if (typeValue === 'pdf' || /ncert book|ebook|textbook|notes|syllabus|formula/.test(lower)) {
            return { badge: '📚 PDF Library', desc: 'Read in-app or download high-res study material' };
        }
        if (/pyq|previous year|past paper|archive/.test(lower)) {
            return { badge: '📜 Past Papers', desc: 'Authentic exam-wise & year-wise solved questions' };
        }
        if (/mock test|test series|all india test|grand test|full test/.test(lower)) {
            return { badge: '⏱️ Test Series', desc: 'Full-syllabus & part-syllabus timed mock exams' };
        }
        if (/practice paper|sample paper|model paper|guess paper/.test(lower)) {
            return { badge: '📋 Practice Papers', desc: 'Curated exam-pattern practice question sets' };
        }
        if (/mcqs practice|mcq practice|question bank/.test(lower)) {
            return { badge: '📝 Chapter-Wise MCQs', desc: 'Subject & chapter-wise NCERT line-by-line practice' };
        }
        if (childKeys.length > 0) {
            const hasDiffChildren = childKeys.some(k => ['easy', 'medium', 'hard', 'mixed'].includes(formatCleanTopicTitle(k).toLowerCase()));
            if (hasDiffChildren) {
                return { badge: '🎯 Chapter Practice', desc: 'Tap a difficulty pill below or open chapter' };
            }
            return { badge: `📂 ${childKeys.length} Subtopics`, desc: `Explore ${childKeys.length} modules inside ${cleanName}` };
        }
        return { badge: '📝 Practice Module', desc: `Launch ${cleanName} practice questions` };
    }

    function renderModernizedInnerFolderView() {
        const mc = document.getElementById('dynamic-content');
        if (!mc) return false;

        const checkPath = currentPath.join(' > ');
        const keysArr = getDirectChildrenOfPath(currentPath);

        if (keysArr.length === 0) {
            return false;
        }

        const folderRaw = currentPath[currentPath.length - 1];
        const folderClean = getTopicDisplayName(currentPath, folderRaw);
        const rootExam = currentPath[0];
        const cleanRootExam = getTopicDisplayName([rootExam], rootExam);
        const safeRootExamJs = rootExam.replace(/'/g, "\\'");

        const folderTheme = getAutoTopicTheme(folderClean, getTopicDisplayIcon(currentPath), 0, null, '📂', null, checkPath);
        const pathStats = getRealStatsForPathPrefix(checkPath);

        let crumbsHtml = `<span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span>`;
        currentPath.forEach((seg, idx) => {
            const cleanSeg = getTopicDisplayName(currentPath.slice(0, idx + 1), seg);
            const isLast = idx === currentPath.length - 1;
            const subTrail = currentPath.slice(0, idx + 1).map(s => `'${s.replace(/'/g, "\\'")}'`).join(', ');
            crumbsHtml += `<span style="color:#475569; font-size:12px;">›</span>`;
            crumbsHtml += `<span class="mcqs-crumb-pill ${isLast ? 'active' : ''}" onclick="jumpToSection([${subTrail}])">${cleanSeg}</span>`;
        });

        let subSearchHtml = '';
        if (isSubtopicSearchEnabledForPath(checkPath, keysArr.length)) {
            const placeholderText = getSubtopicSearchPlaceholder(checkPath, folderClean).replace(/"/g, '&quot;');
            subSearchHtml = `
                <div class="subtopic-search-container" style="margin:14px 0 0 0;">
                    <div class="subtopic-search-box">
                        <span class="subtopic-search-icon">🔍</span>
                        <input type="text" id="subtopicSearchInput" class="subtopic-search-input" placeholder="${placeholderText}" oninput="handleSubtopicLiveSearch()" onfocus="handleSubtopicLiveSearch()" onblur="setTimeout(() => { const d = document.getElementById('subtopicSearchDropdown'); if(d) d.style.display='none'; }, 220)">
                        <button type="button" id="subtopicSearchClearBtn" class="subtopic-search-clear" onclick="clearSubtopicLiveSearch()" title="Clear search">✕</button>
                    </div>
                    <div id="subtopicSearchDropdown" class="subtopic-search-dropdown"></div>
                </div>
            `;
        }

        let colorIdx = 0;
        let usedColors = new Set();
        let usedIcons = new Set();

        const cardsHtml = keysArr.map(key => {
            const fullChildPath = `${checkPath} > ${key}`;
            const topicMeta = customTopicTypes[fullChildPath];
            const typeValue = topicMeta ? (typeof topicMeta === 'object' ? topicMeta.type : topicMeta) : null;
            const isDailyChild = checkPath === 'Daily Quiz Challenge';
            const customIcon = (topicMeta && typeof topicMeta === 'object' && topicMeta.icon)
                ? topicMeta.icon
                : (isDailyChild && typeof getTopicDisplayIcon === 'function' ? getTopicDisplayIcon([key]) : null);
            const rawDisplay = (topicMeta && topicMeta.displayName)
                ? topicMeta.displayName
                : (isDailyChild && typeof getTopicDisplayName === 'function' ? getTopicDisplayName([key], key) : key);
            const displayKey = formatCleanTopicTitle(rawDisplay);
            const safeAttrTitle = displayKey.replace(/"/g, '&quot;');
            const safeKey = key.replace(/'/g, "\\'");

            const fallbackIcon = typeValue === 'pdf' ? '📄' : (typeValue === 'mcq' ? '📝' : null);
            const iconData = getAutoTopicTheme(displayKey, customIcon, colorIdx++, usedColors, fallbackIcon, usedIcons, fullChildPath);

            const grandChildren = getDirectChildrenOfPath([...currentPath, key]);
            const info = classifySubtopicModuleBadge(displayKey, fullChildPath, typeValue, grandChildren);
            const childStats = getRealStatsForPathPrefix(fullChildPath);

            const topRightBadge = childStats.solved > 0
                ? `<span style="font-size:10.5px; font-weight:800; background:var(--status-success-bg); color:var(--status-success); border:1px solid var(--status-success-border); padding:3px 9px; border-radius:999px; white-space:nowrap;">🟢 ${childStats.solved} Solved • ${childStats.acc}%</span>`
                : `<span style="font-size:10.5px; font-weight:800; background:${iconData.bg}; color:${iconData.c}; border:1px solid ${iconData.border}; padding:3px 9px; border-radius:999px; white-space:nowrap;">${info.badge}</span>`;

            let nestedChipsHtml = '';
            if (grandChildren.length > 0) {
                const isDifficultySet = grandChildren.every(gk => ['easy', 'medium', 'hard', 'mixed'].includes(formatCleanTopicTitle(gk).toLowerCase()));
                const currentTrailJs = currentPath.map(s => `'${s.replace(/'/g, "\\'")}'`).join(', ');

                if (isDifficultySet) {
                    const diffColors = { easy: '#10b981', medium: '#eab308', hard: '#f43f5e', mixed: '#a855f7' };
                    const pills = grandChildren.map(gk => {
                        const cleanG = formatCleanTopicTitle(gk);
                        const dCol = diffColors[cleanG.toLowerCase()] || '#38bdf8';
                        const chipJson = window.escapeHtml(JSON.stringify([...currentPath, key, gk]));
                        return `
                            <span data-mcqs-action="jump-path" data-mcqs-stop="1" data-path-json="${chipJson}" style="background:var(--bg-elevated); border:1px solid ${dCol}; color:var(--text-primary); padding:4px 9px; border-radius:7px; font-size:10.5px; font-weight:800; cursor:pointer;">
                                ${window.escapeHtml(cleanG)} &rarr;
                            </span>
                        `;
                    }).join('');
                    nestedChipsHtml = `<div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:10px;">${pills}</div>`;
                } else {
                    let subChipColors = new Set();
                    const previewChips = grandChildren.slice(0, 4).map((gk, gIdx) => {
                        const gFull = `${fullChildPath} > ${gk}`;
                        const cleanG = getTopicDisplayName(gFull, gk);
                        const gTheme = getAutoTopicTheme(cleanG, getTopicDisplayIcon(gFull), gIdx, subChipColors, '📘', null, gFull);
                        const chipJson = window.escapeHtml(JSON.stringify([...currentPath, key, gk]));
                        return `
                            <span class="mcqs-subfolder-chip" style="border-color:${gTheme.border}; background:${gTheme.bg};" data-mcqs-action="jump-path" data-mcqs-stop="1" data-path-json="${chipJson}">
                                ${gTheme.i === 'NONE' ? '' : `<span style="color:${gTheme.c};">${gTheme.i}</span>`} <span>${window.escapeHtml(cleanG)}</span>
                            </span>
                        `;
                    }).join('');
                    const moreCount = grandChildren.length > 4 ? `<span style="font-size:10.5px; color:var(--text-secondary); align-self:center; font-weight:700;">+${grandChildren.length - 4} more</span>` : '';
                    nestedChipsHtml = `<div class="mcqs-subfolder-chip-row" style="margin-top:10px;">${previewChips}${moreCount}</div>`;
                }
            }

            return `
                <div class="category-tile mcqs-modern-subtopic-card" data-tile-title="${safeAttrTitle}" style="--topic-color:${iconData.c}; --topic-bg:${iconData.bg}; --topic-border:${iconData.border}; --topic-glow:${iconData.glow};" data-mcqs-action="navigate-to" data-key="${window.escapeHtml(key)}">
                    <div>
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:8px;">
                            <div style="display:flex; align-items:center; gap:11px; min-width:0;">
                                ${iconData.i === 'NONE' ? '' : `<div style="width:42px; height:42px; border-radius:12px; background:${iconData.bg}; border:1px solid ${iconData.border}; color:${iconData.c}; display:flex; align-items:center; justify-content:center; font-size:21px; flex-shrink:0;">${iconData.i}</div>`}
                                <div style="min-width:0;">
                                    <div style="font-size:16px; font-weight:900; color:var(--text-primary); line-height:1.25; display:flex; align-items:center; gap:6px; flex-wrap:wrap;"><span>${displayKey}</span>${window.McqsSyllabusPriority ? window.McqsSyllabusPriority.renderBadgeHtml(fullChildPath, true) : ''}${window.McqsFormulaHub ? window.McqsFormulaHub.renderChapterBadgeHtml(fullChildPath) : ''}</div>
                                    <div style="font-size:11.5px; color:var(--text-secondary); margin-top:3px;">${info.desc}</div>
                                </div>
                            </div>
                            ${topRightBadge}
                        </div>
                        ${nestedChipsHtml}
                    </div>

                    <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid var(--border-subtle); padding-top:9px; margin-top:12px; font-size:12px; font-weight:800; color:${iconData.c};">
                        <span>${isDailyChild ? (isDailyQuizDoneTodayLocally(`Daily Quiz Challenge > ${key}`) ? '✅ Done Today • Next at 12:01 AM' : '20 MCQs • Exam Weightage') : (grandChildren.length > 0 ? `${grandChildren.length} Modules Inside` : 'Open &amp; Practice')}</span>
                        <span>${isDailyChild ? (isDailyQuizDoneTodayLocally(`Daily Quiz Challenge > ${key}`) ? 'View Status &rarr;' : 'Start Quiz &rarr;') : 'Explore &rarr;'}</span>
                    </div>
                </div>
            `;
        }).join('');

        mc.innerHTML = `
            <div class="page-transition">
                <div class="mcqs-inner-command-header">
                    <div class="mcqs-crumb-bar">${crumbsHtml}</div>

                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                        <div style="display:flex; align-items:center; gap:12px; min-width:0;">
                            <div style="width:48px; height:48px; border-radius:14px; background:${folderTheme.bg}; border:1.5px solid ${folderTheme.border}; color:${folderTheme.c}; display:flex; align-items:center; justify-content:center; font-size:24px; flex-shrink:0;">
                                ${folderTheme.i === 'NONE' ? '📂' : folderTheme.i}
                            </div>
                            <div style="min-width:0;">
                                <h1 style="margin:0; font-size:clamp(20px, 2.6vw, 28px); font-weight:900; color:var(--text-primary); line-height:1.15;">${folderClean}</h1>
                                <div style="font-size:12.5px; color:var(--text-secondary); margin-top:3px;">
                                    <b style="color:var(--status-warning);">${keysArr.length} Modules</b> available${pathStats.solved > 0 ? ` • Your Progress: <b style="color:var(--status-success);">✔ ${pathStats.solved} Solved (${pathStats.acc}% Accuracy)</b>` : ''}
                                </div>
                            </div>
                        </div>

                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            ${(window.McqsFormulaHub && window.McqsFormulaHub.getSheetCountForPath(checkPath) > 0) ? `
                                <button type="button" onclick="window.McqsFormulaHub.openChapterSheetModal('${encodeURIComponent(checkPath)}')" style="background:linear-gradient(135deg, #38bdf8, #2563eb); color:#fff; border:none; padding:8px 14px; border-radius:10px; font-size:12px; font-weight:900; cursor:pointer; display:inline-flex; align-items:center; gap:6px; box-shadow:0 4px 15px rgba(56,189,248,0.28);">
                                    📐 Formula Sheet (${window.McqsFormulaHub.getSheetCountForPath(checkPath)})
                                </button>
                            ` : ''}
                            ${rootExam !== 'Daily Quiz Challenge' ? `
                                <button type="button" onclick="launchCustomStudioWithPreselection('${safeRootExamJs}')" style="background:linear-gradient(135deg, #fdb813, #f59e0b); color:#000; border:none; padding:8px 14px; border-radius:10px; font-size:12px; font-weight:900; cursor:pointer; display:inline-flex; align-items:center; gap:6px; box-shadow:0 4px 15px rgba(253,184,19,0.28);">
                                    🎯 Custom ${cleanRootExam} Mock
                                </button>
                                <button type="button" onclick="window.location.hash='#/progress/${encodeURIComponent(rootExam)}'" style="background:var(--status-info-bg); color:var(--status-info); border:1px solid var(--status-info-border); padding:8px 13px; border-radius:10px; font-size:12px; font-weight:800; cursor:pointer;">
                                    📊 ${cleanRootExam} Stats
                                </button>
                            ` : ''}
                        </div>
                    </div>

                    ${subSearchHtml}
                </div>

                <div class="mcqs-inner-subtopics-grid" id="activeSubtopicCategoryGrid">
                    ${cardsHtml}
                </div>
            </div>
        `;
        return true;
    }

    // ==========================================
    // MODERNIZED ANALYTICS SELECTION & DASHBOARD (#/progress — FIXES IMAGE 3)
    // ==========================================
    _renderProgressSelection = function() {
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;

        if (!currentUser) {
            mc.innerHTML = `
                <div class="card page-transition" style="text-align:center; max-width:540px; margin:20px auto; padding:38px 24px;">
                    <div style="font-size:44px; margin-bottom:10px;">📊</div>
                    <h2 style="margin:0 0 8px 0; color:var(--text-primary); font-size:22px; font-weight:900;">Sign In to View Personal Analytics</h2>
                    <p style="color:var(--text-secondary); font-size:14px; line-height:1.6; margin-bottom:22px;">Track your subject-wise mastery, speed-vs-accuracy autopsy, and longitudinal score trajectory across all exams.</p>
                    <button class="mcqs-btn-gold" onclick="showAuthModal()">🔑 Sign In with Google</button>
                </div>`;
            return;
        }

        document.getElementById('breadcrumb-text').innerText = 'Home / Profile / Track Progress';
        syncRealStudentDiagnostics(false);

        const rootKeys = getLiveActiveExamCategories();
        let usedColors = new Set();
        let usedIcons = new Set();

        const cardsHtml = rootKeys.map((k, idx) => {
            const cleanKey = formatCleanTopicTitle(k);
            const topicType = customTopicTypes[k];
            const customIcon = topicType ? (typeof topicType === 'object' ? topicType.icon : null) : null;
            const th = getAutoTopicTheme(cleanKey, customIcon, idx, usedColors, '📊', usedIcons, k);
            const st = realStudentDiagnosticsCache.byExam?.[k] || computeExamStatsFromRealSources(k, realStudentDiagnosticsCache.rawFirestoreDocs || []);

            return `
                <div class="mcqs-modern-subtopic-card" style="--topic-color:${th.c}; --topic-bg:${th.bg}; --topic-border:${th.border}; --topic-glow:${th.glow};" onclick="window.location.hash='#/progress/${encodeURIComponent(k)}'">
                    <div>
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:12px;">
                            <div style="display:flex; align-items:center; gap:12px;">
                                <div style="width:44px; height:44px; border-radius:12px; background:${th.bg}; border:1px solid ${th.border}; color:${th.c}; display:flex; align-items:center; justify-content:center; font-size:22px;">${th.i === 'NONE' ? '📊' : th.i}</div>
                                <div>
                                    <div style="font-size:17px; font-weight:900; color:var(--text-primary);">${cleanKey} Analytics</div>
                                    <div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;">${st.hasRealData ? `📋 ${st.quizzesPlayed} Quizzes • 📝 ${st.totalAttempted} MCQs` : '0 Quizzes Attempted Yet'}</div>
                                </div>
                            </div>
                            ${st.hasRealData
                                ? `<span style="background:var(--status-success-bg); color:var(--status-success); border:1px solid var(--status-success-border); font-size:11px; font-weight:900; padding:3px 10px; border-radius:999px;">🎯 ${st.overallAccuracy}% Acc</span>`
                                : `<span style="background:var(--bg-inset); color:var(--text-secondary); font-size:10.5px; font-weight:800; padding:3px 9px; border-radius:999px;">Ready to Activate</span>`
                            }
                        </div>

                        ${st.hasRealData ? `
                            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:10px; padding:8px; text-align:center;">
                                <div><div style="font-size:14px; font-weight:900; color:var(--status-warning);">${st.totalScore} pts</div><div style="font-size:9.5px; color:var(--text-secondary);">Net Score</div></div>
                                <div><div style="font-size:14px; font-weight:900; color:var(--status-success);">✔ ${st.correctCount}</div><div style="font-size:9.5px; color:var(--text-secondary);">Correct</div></div>
                                <div><div style="font-size:14px; font-weight:900; color:var(--status-danger);">✖ ${st.wrongCount}</div><div style="font-size:9.5px; color:var(--text-secondary);">Wrong</div></div>
                            </div>
                        ` : `<div style="font-size:12px; color:var(--text-secondary);">Complete 1 quiz in ${cleanKey} to unlock deep performance diagnostics.</div>`}
                    </div>

                    <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid var(--border-subtle); padding-top:10px; margin-top:12px; font-size:12px; font-weight:800; color:${th.c};">
                        <span>Open Diagnostic Report</span>
                        <span>&rarr;</span>
                    </div>
                </div>
            `;
        }).join('');

        mc.innerHTML = `
            <div class="page-transition">
                <div class="mcqs-inner-command-header">
                    <div class="mcqs-crumb-bar">
                        <span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span>
                        <span style="color:var(--text-muted-soft);">›</span>
                        <span class="mcqs-crumb-pill active">📊 Analytics Command Center</span>
                    </div>
                    <h1 style="margin:0; font-size:clamp(20px, 2.6vw, 28px); font-weight:900; color:var(--text-primary);">📊 Select Exam Analytics Dashboard</h1>
                    <p style="margin:4px 0 0 0; font-size:13px; color:var(--text-secondary);">Choose an exam suite below to inspect your subject-wise mastery, weak-spot alerts (&lt;50%), speed autopsy, and accuracy trajectory.</p>
                </div>
                <div class="mcqs-inner-subtopics-grid">${cardsHtml}</div>
            </div>
        `;
    };

    _renderProgressDashboard = async function(category) {
        if (!currentUser) { _renderProgressSelection(); return; }
        const displayCategory = formatCleanTopicTitle(category);
        const safeCatJs = category.replace(/'/g, "\\'");
        document.getElementById('breadcrumb-text').innerText = `Home / Profile / Progress / ${displayCategory}`;
        const mc = document.getElementById('dynamic-content');
        mc.innerHTML = `<div class="mcqs-arch-surface page-transition" style="text-align:center; padding:45px;"><h2>📊 Compiling ${displayCategory} Diagnostics...</h2></div>`;

        try {
            const snap = await db.collection('leaderboards').where('userId', '==', currentUser.uid).get();
            const tempDocs = [];
            snap.forEach(doc => tempDocs.push(doc.data()));
            tempDocs.sort((a, b) => (a.timestamp?.toMillis() || 0) - (b.timestamp?.toMillis() || 0));

            const st = computeExamStatsFromRealSources(category, tempDocs);

            if (!st.hasRealData) {
                mc.innerHTML = `
                    <div class="mcqs-arch-surface page-transition" style="text-align:center; max-width:560px; margin:20px auto; padding:40px 24px;">
                        <div style="font-size:46px; margin-bottom:10px;">📈</div>
                        <h2 style="margin:0 0 8px 0; color:#fff;">No ${displayCategory} Quizzes Attempted Yet</h2>
                        <p style="color:#94a3b8; font-size:14px; line-height:1.6; margin-bottom:24px;">Complete your first practice quiz in <b>${displayCategory}</b> to unlock your live score trajectory, weak-spot detection, and speed-vs-accuracy autopsy.</p>
                        <div style="display:flex; justify-content:center; gap:10px; flex-wrap:wrap;">
                            <button class="mcqs-btn-glass" onclick="window.location.hash='#/progress'">❮ Back to Analytics</button>
                            <button class="mcqs-btn-gold" onclick="jumpToSection(['${safeCatJs}'])">🚀 Start First ${displayCategory} Quiz</button>
                        </div>
                    </div>
                `;
                return;
            }

            const weakSubjects = st.subjectList.filter(s => s.isWeak).map(s => `${s.name} (${s.pct}%)`);
            const weakBannerHtml = weakSubjects.length > 0
                ? `<div style="background:rgba(239,68,68,0.1); border:1px solid rgba(239,68,68,0.4); border-left:4px solid #ef4444; border-radius:12px; padding:14px 16px; margin-bottom:18px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                        <div>
                            <div style="font-size:11px; font-weight:900; color:#ef4444; text-transform:uppercase;">🚨 Priority Weak-Spot Alert (&lt;50% Accuracy)</div>
                            <div style="font-size:13.5px; color:#f1f5f9; font-weight:700; margin-top:3px;">${weakSubjects.join(' • ')}</div>
                        </div>
                        <button type="button" onclick="launchCustomStudioWithPreselection('${safeCatJs}')" style="background:#ef4444; color:#fff; border:none; padding:8px 14px; border-radius:8px; font-size:12px; font-weight:800; cursor:pointer;">🎯 Practice Weak Chapters</button>
                   </div>`
                : `<div style="background:rgba(16,185,129,0.1); border:1px solid rgba(16,185,129,0.4); border-left:4px solid #10b981; border-radius:12px; padding:12px 16px; margin-bottom:18px; font-size:13px; color:#d1fae5; font-weight:700;">
                        ✅ Strong Mastery! All practiced subjects in ${displayCategory} are at 50% accuracy or above.
                   </div>`;

            const subjectBarsHtml = st.subjectList.length > 0
                ? st.subjectList.map(s => {
                    const col = s.pct >= 70 ? '#10b981' : (s.pct >= 50 ? '#fdb813' : '#ef4444');
                    const sIcon = getAutomaticIconForName(s.name, null, `${category} > ${s.name}`);
                    return `
                        <div style="background:#0d1322; border:1px solid rgba(255,255,255,0.07); border-radius:10px; padding:11px 14px; margin-bottom:10px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; font-size:13px; font-weight:800;">
                                <span style="color:#fff;">${sIcon} ${s.name}</span>
                                <span style="color:${col};">${s.pct}% <span style="color:#cbd5e1; font-size:11px; font-weight:700;">(<span style="color:#10b981;">✔ ${s.correct}</span> / ${s.attempts})</span></span>
                            </div>
                            <div style="width:100%; height:8px; background:#070a12; border-radius:4px; overflow:hidden;">
                                <div style="width:${s.pct}%; height:100%; background:${col}; border-radius:4px;"></div>
                            </div>
                        </div>
                    `;
                }).join('')
                : `<p style="color:#94a3b8; font-size:13px;">Complete chapter-wise quizzes to generate subject breakdown bars.</p>`;

            mc.innerHTML = `
                <div class="page-transition">
                    <div class="mcqs-inner-command-header">
                        <div class="mcqs-crumb-bar">
                            <span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span>
                            <span style="color:#475569;">›</span>
                            <span class="mcqs-crumb-pill" onclick="window.location.hash='#/progress'">📊 Analytics</span>
                            <span style="color:#475569;">›</span>
                            <span class="mcqs-crumb-pill active">${displayCategory}</span>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                            <div>
                                <h1 style="margin:0; font-size:clamp(20px, 2.6vw, 28px); font-weight:900; color:#fff;">📊 ${displayCategory} Diagnostic Command Center</h1>
                                <div style="font-size:12.5px; color:#94a3b8; margin-top:3px;">Compiled from <b style="color:#fdb813;">${st.quizzesPlayed} completed quizzes</b> and <b style="color:#38bdf8;">${st.totalAttempted} attempted MCQs</b></div>
                            </div>
                            <div style="display:flex; gap:8px; flex-wrap:wrap;">
                                <button type="button" class="mcqs-btn-gold" onclick="launchCustomStudioWithPreselection('${safeCatJs}')" style="padding:9px 15px; font-size:12px;">🎯 Custom ${displayCategory} Mock</button>
                                <button type="button" class="mcqs-btn-glass" onclick="window.location.hash='#/board/${encodeURIComponent(category)}'" style="padding:9px 14px; font-size:12px;">🏆 ${displayCategory} Leaderboard</button>
                            </div>
                        </div>
                    </div>

                    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:12px; margin-bottom:18px;">
                        <div style="background:#0d1322; border:1px solid rgba(56,189,248,0.35); border-radius:14px; padding:16px; text-align:center;">
                            <div style="font-size:11px; color:#94a3b8; font-weight:800; text-transform:uppercase;">📝 Attempted</div>
                            <div style="font-size:28px; font-weight:900; color:#38bdf8; margin-top:4px;">${st.totalAttempted}</div>
                        </div>
                        <div style="background:#0d1322; border:1px solid rgba(16,185,129,0.4); border-radius:14px; padding:16px; text-align:center;">
                            <div style="font-size:11px; color:#94a3b8; font-weight:800; text-transform:uppercase;">✔ Correct (+4)</div>
                            <div style="font-size:28px; font-weight:900; color:#10b981; margin-top:4px;">✔ ${st.correctCount}</div>
                        </div>
                        <div style="background:#0d1322; border:1px solid rgba(239,68,68,0.4); border-radius:14px; padding:16px; text-align:center;">
                            <div style="font-size:11px; color:#94a3b8; font-weight:800; text-transform:uppercase;">✖ Wrong (−1)</div>
                            <div style="font-size:28px; font-weight:900; color:#ef4444; margin-top:4px;">✖ ${st.wrongCount}</div>
                        </div>
                        <div style="background:#0d1322; border:1px solid rgba(253,184,19,0.45); border-radius:14px; padding:16px; text-align:center;">
                            <div style="font-size:11px; color:#94a3b8; font-weight:800; text-transform:uppercase;">⭐ Net Score</div>
                            <div style="font-size:28px; font-weight:900; color:#fdb813; margin-top:4px;">${st.totalScore}</div>
                        </div>
                        <div style="background:#0d1322; border:1px solid rgba(168,85,247,0.4); border-radius:14px; padding:16px; text-align:center;">
                            <div style="font-size:11px; color:#94a3b8; font-weight:800; text-transform:uppercase;">🎯 Accuracy</div>
                            <div style="font-size:28px; font-weight:900; color:#c084fc; margin-top:4px;">${st.overallAccuracy}%</div>
                        </div>
                    </div>

                    ${weakBannerHtml}

                    <div style="background:#0c111d; border:1px solid rgba(255,255,255,0.09); border-radius:16px; padding:18px; margin-bottom:18px;">
                        <h3 style="margin:0 0 12px 0; font-size:15px; font-weight:900; color:#fff; display:flex; align-items:center; gap:8px;">
                            <span>⏱️</span> <span>Time-to-Accuracy Behavioral Autopsy</span>
                        </h3>
                        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:12px;">
                            <div style="background:rgba(16,185,129,0.1); border:1px solid rgba(16,185,129,0.4); border-radius:12px; padding:14px; text-align:center;">
                                <div style="font-size:26px; font-weight:900; color:#10b981;">✔ ${st.avgTimeCorrect}s</div>
                                <div style="font-size:12px; color:#cbd5e1; font-weight:700; margin-top:4px;">Avg Time on Correct Answers</div>
                            </div>
                            <div style="background:rgba(239,68,68,0.1); border:1px solid rgba(239,68,68,0.4); border-radius:12px; padding:14px; text-align:center;">
                                <div style="font-size:26px; font-weight:900; color:#ef4444;">✖ ${st.avgTimeWrong}s</div>
                                <div style="font-size:12px; color:#cbd5e1; font-weight:700; margin-top:4px;">Avg Time on Wrong Answers</div>
                            </div>
                        </div>
                    </div>

                    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(300px, 1fr)); gap:18px;">
                        <div style="background:#0c111d; border:1px solid rgba(255,255,255,0.09); border-radius:16px; padding:18px;">
                            <h3 style="margin:0 0 14px 0; font-size:15px; font-weight:900; color:#fff;">📚 Subject-Wise Mastery</h3>
                            ${subjectBarsHtml}
                        </div>
                        <div style="background:#0c111d; border:1px solid rgba(255,255,255,0.09); border-radius:16px; padding:18px;">
                            <h3 style="margin:0 0 14px 0; font-size:15px; font-weight:900; color:#fff;">📈 Accuracy Trajectory (Last ${st.recentTrend.length} Tests)</h3>
                            <canvas id="accuracyChart" style="width:100%; height:180px;"></canvas>
                        </div>
                    </div>
                </div>
            `;

            setTimeout(() => { if (typeof drawAccuracyChart === 'function') drawAccuracyChart(st.recentTrend); }, 60);
        } catch (e) {
            mc.innerHTML = `<div class="card"><p style="color:#ef4444;">Error loading analytics: ${e.message}</p></div>`;
        }
    };

    // ==========================================
    // MODERNIZED GLOBAL LEADERBOARDS (#/leaderboard & #/board/... — FIXES IMAGE 2)
    // ==========================================
    _renderLeaderboardOptions = function() {
        document.getElementById('breadcrumb-text').innerText = 'Home / Leaderboard';
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;

        if (!currentUser) {
            mc.innerHTML = `
                <div class="card page-transition" style="text-align:center; max-width:520px; margin:20px auto; padding:42px 24px;">
                    <div style="font-size:44px; margin-bottom:10px;">🏆</div>
                    <h2 style="margin:0 0 8px 0; color:var(--text-primary);">Sign In to View All-India Leaderboards</h2>
                    <p style="color:var(--text-secondary); font-size:14px; line-height:1.6; margin-bottom:24px;">Only signed-in aspirants with at least <b>100 MCQs attempted</b> in an exam category can unlock official national rankings.</p>
                    <button class="mcqs-btn-gold" onclick="showAuthModal()">🔑 Sign In with Google</button>
                </div>`;
            return;
        }

        syncRealStudentDiagnostics(false);
        const rootKeys = getLiveActiveExamCategories();
        let usedColors = new Set();
        let usedIcons = new Set();

        const cardsHtml = rootKeys.map((k, idx) => {
            const cleanKey = formatCleanTopicTitle(k);
            const topicType = customTopicTypes[k];
            const customIcon = topicType ? (typeof topicType === 'object' ? topicType.icon : null) : null;
            const th = getAutoTopicTheme(cleanKey, customIcon, idx, usedColors, '🏆', usedIcons, k);
            const st = realStudentDiagnosticsCache.byExam?.[k] || { totalAttempted: 0 };
            const attempted = st.totalAttempted || 0;
            const pct = Math.min(100, Math.round((attempted / 100) * 100));
            const unlocked = attempted >= 100;

            return `
                <div class="mcqs-modern-subtopic-card" style="--topic-color:${th.c}; --topic-bg:${th.bg}; --topic-border:${th.border}; --topic-glow:${th.glow};" onclick="window.location.hash='#/board/${encodeURIComponent(k)}'">
                    <div>
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:12px;">
                            <div style="display:flex; align-items:center; gap:12px;">
                                <div style="width:44px; height:44px; border-radius:12px; background:${th.bg}; border:1px solid ${th.border}; color:${th.c}; display:flex; align-items:center; justify-content:center; font-size:22px;">${th.i === 'NONE' ? '🏆' : th.i}</div>
                                <div>
                                    <div style="font-size:17px; font-weight:900; color:var(--text-primary);">${cleanKey} Leaderboard</div>
                                    <div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;">100-MCQ Qualification Benchmark</div>
                                </div>
                            </div>
                            ${unlocked
                                ? `<span style="background:var(--status-success-bg); color:var(--status-success); border:1px solid var(--status-success-border); font-size:10.5px; font-weight:900; padding:3px 9px; border-radius:999px;">🔓 Unlocked</span>`
                                : `<span style="background:var(--status-warning-bg); color:var(--status-warning); border:1px solid var(--status-warning-border); font-size:10.5px; font-weight:800; padding:3px 9px; border-radius:999px;">🔒 ${attempted}/100 MCQs</span>`
                            }
                        </div>

                        <div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:10px; padding:9px 11px;">
                            <div style="display:flex; justify-content:space-between; font-size:11px; font-weight:700; margin-bottom:5px;">
                                <span style="color:var(--text-secondary);">Your Eligibility Progress</span>
                                <span style="color:${unlocked ? 'var(--status-success)' : 'var(--status-warning)'};">${pct}%</span>
                            </div>
                            <div style="width:100%; height:6px; background:var(--bg-track); border-radius:3px; overflow:hidden;">
                                <div style="width:${pct}%; height:100%; background:${unlocked ? 'var(--status-success)' : 'var(--accent-primary)'};"></div>
                            </div>
                        </div>
                    </div>

                    <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid var(--border-subtle); padding-top:10px; margin-top:12px; font-size:12px; font-weight:800; color:${th.c};">
                        <span>${unlocked ? 'View National Rankings' : `Solve ${Math.max(0, 100 - attempted)} More MCQs to Unlock`}</span>
                        <span>&rarr;</span>
                    </div>
                </div>
            `;
        }).join('');

        mc.innerHTML = `
            <div class="page-transition">
                <div class="mcqs-inner-command-header">
                    <div class="mcqs-crumb-bar">
                        <span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span>
                        <span style="color:var(--text-muted-soft);">›</span>
                        <span class="mcqs-crumb-pill active">🏆 Global Leaderboards</span>
                    </div>
                    <h1 style="margin:0; font-size:clamp(20px, 2.6vw, 28px); font-weight:900; color:var(--text-primary);">🏆 All-India Exam Leaderboards</h1>
                    <p style="margin:4px 0 0 0; font-size:13px; color:var(--text-secondary);">Complete 100+ MCQs in any exam category to unlock your live national rank and compete with top performers.</p>
                </div>
                <div class="mcqs-inner-subtopics-grid">${cardsHtml}</div>
            </div>
        `;
    };

    const _origFetchLiveLeaderboardV10 = fetchLiveLeaderboard;
    fetchLiveLeaderboard = async function(category) {
        await _origFetchLiveLeaderboardV10(category);
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const cleanCategory = formatCleanTopicTitle(category);
        const card = mc.querySelector('.card');
        if (card && !card.querySelector('.mcqs-crumb-bar')) {
            card.style.background = 'var(--bg-card)';
            card.style.border = '1px solid var(--accent-border)';
            card.style.borderRadius = '18px';
            card.insertAdjacentHTML('afterbegin', `
                <div class="mcqs-crumb-bar" style="margin-bottom:14px;">
                    <span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span>
                    <span style="color:var(--text-muted-soft);">›</span>
                    <span class="mcqs-crumb-pill" onclick="window.location.hash='#/leaderboard'">🏆 Leaderboards</span>
                    <span style="color:var(--text-muted-soft);">›</span>
                    <span class="mcqs-crumb-pill active">${cleanCategory}</span>
                </div>
            `);
        }
    };

    // ==========================================
    // BODY-LEVEL FLOATING CENTER NAVBAR PILLS & HOME RENDERER
    // ==========================================
    function syncWebsiteNavbarPills() {
        let pillBar = document.getElementById('mcqsWebCenterNavPills');
        if (!pillBar) {
            pillBar = document.createElement('div');
            pillBar.id = 'mcqsWebCenterNavPills';
            pillBar.className = 'web-center-nav-pills';
            document.body.appendChild(pillBar);
        } else if (pillBar.parentElement !== document.body) {
            document.body.appendChild(pillBar);
        }

        const exams = getLiveActiveExamCategories();
        let usedColors = new Set();
        let usedIcons = new Set();

        const dropdownItemsHtml = exams.map((exKey, idx) => {
            const clean = formatCleanTopicTitle(exKey);
            const safeKey = exKey.replace(/'/g, "\\'");
            const tMeta = (typeof customTopicTypes !== 'undefined' && customTopicTypes[exKey]) || null;
            const cIcon = tMeta ? tMeta.icon : null;
            const th = getAutoTopicTheme(clean, cIcon, idx, usedColors, '📘', usedIcons, exKey);
            return `
                <div class="web-course-drop-item" onclick="jumpToSection(['${safeKey}'])">
                    <span>${th.i === 'NONE' ? '📘' : th.i} ${clean}</span>
                    <span style="font-size:11px; opacity:0.75;">Open &rarr;</span>
                </div>
            `;
        }).join('');

        pillBar.innerHTML = `
            <div class="web-courses-dropdown-wrap" id="webCoursesDropWrap">
                <button type="button" class="web-nav-pill-btn" onclick="document.getElementById('webCoursesDropWrap').classList.toggle('open')">
                    Courses &amp; Exams <span style="font-size:10px;">▾</span>
                </button>
                <div class="web-courses-dropdown-menu">
                    <div style="font-size:10.5px; font-weight:800; color:#94a3b8; text-transform:uppercase; padding:4px 10px 6px 10px; border-bottom:1px solid rgba(255,255,255,0.07); margin-bottom:4px;">Live Exam Categories</div>
                    ${dropdownItemsHtml}
                    <div class="web-course-drop-item" style="border-top:1px solid rgba(255,255,255,0.08); margin-top:4px; color:#fdb813;" onclick="forceCwStep1(event)">
                        <span>🎯 Custom Mock Builder</span>
                        <span style="font-size:11px;">20–250 MCQs</span>
                    </div>
                </div>
            </div>
            <button type="button" class="web-nav-pill-btn" style="color:#fdb813; font-weight:800;" onclick="window.openCbtArena('tests')">🖥️ NTA CBT</button>
            <div class="web-courses-dropdown-wrap" id="webStudyHubDropWrap">
                <button type="button" class="web-nav-pill-btn" onclick="document.getElementById('webStudyHubDropWrap').classList.toggle('open')">
                    🧭 Study Hub <span style="font-size:10px;">▾</span>
                </button>
                <div class="web-courses-dropdown-menu" style="min-width:230px;">
                    <div style="font-size:10.5px; font-weight:800; color:#94a3b8; text-transform:uppercase; padding:4px 10px 6px 10px; border-bottom:1px solid rgba(255,255,255,0.07); margin-bottom:4px;">Smart Study Tools</div>
                    <div class="web-course-drop-item" onclick="window.openLiveAits()"><span>🔴 All-India Live AITS</span><span style="font-size:11px; color:#ef4444;">LIVE</span></div>
                    <div class="web-course-drop-item" onclick="window.openChallengeHub()"><span>⚔️ 1v1 Friend Battles</span><span style="font-size:11px; color:#f97316;">1v1</span></div>
                    <div class="web-course-drop-item" onclick="window.openStudyPlanner()"><span>🍅 Study Planner &amp; Timer</span><span style="font-size:11px; color:#f97316;">Goals</span></div>
                    <div class="web-course-drop-item" onclick="window.openSyllabusTracker()"><span>🗺️ Syllabus Mastery</span><span style="font-size:11px; color:#10b981;">P-A/B/C</span></div>
                    <div class="web-course-drop-item" onclick="window.openFormulaHub()"><span>📐 Formula &amp; Cheat-Sheets</span><span style="font-size:11px; color:#38bdf8;">3m Skim</span></div>
                    <div class="web-course-drop-item" onclick="window.openRevisionHub('srs')"><span>🧠 SRS Revision Queue</span><span style="font-size:11px; opacity:0.75;">&rarr;</span></div>
                    <div class="web-course-drop-item" onclick="window.openRevisionHub('flashcards')"><span>🃏 3D Flashcards</span><span style="font-size:11px; opacity:0.75;">&rarr;</span></div>
                    <div class="web-course-drop-item" onclick="window.openMistakeNotebook()"><span>📓 Mistake Notebook</span><span style="font-size:11px; opacity:0.75;">&rarr;</span></div>
                    <div class="web-course-drop-item" style="border-top:1px solid rgba(255,255,255,0.08); margin-top:4px; color:#10b981;" onclick="window.openRankPredictor('neet')"><span>🎯 NEET / JEE Predictors</span><span style="font-size:11px;">Free</span></div>
                </div>
            </div>
            <button type="button" class="web-nav-pill-btn" onclick="window.location.hash='#/progress'">📊 Analytics</button>
            <button type="button" class="web-nav-pill-btn" onclick="showLeaderboardOptions()">🏆 Ranks</button>
            <button type="button" class="web-nav-pill-btn web-nav-pill-cta" onclick="scrollToWebsiteSection('mcqs-home-categories-anchor')">Start Practicing</button>
        `;

        setTimeout(alignFloatingCenterPillBar, 15);
    }

    window.scrollToWebsiteSection = function(anchorId) {
        const isHome = window.McqsRouter ? window.McqsRouter.isHome() : (!window.location.hash || window.location.hash === '#/home');
        if (!isHome) {
            if (window.McqsRouter) window.McqsRouter.navigate('/');
            else window.location.hash = '#/home';
            setTimeout(() => {
                const el = document.getElementById(anchorId);
                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 180);
            return;
        }
        const el = document.getElementById(anchorId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    var _heroRotatorInterval = null;
    function startHeroDynamicAnimations(inv) {
        if (_heroRotatorInterval) clearInterval(_heroRotatorInterval);
        let examIdx = 0;

        _heroRotatorInterval = setInterval(() => {
            const rotEl = document.getElementById('mcqsHeroRotatingExam');
            if (rotEl && inv.exams.length > 1) {
                examIdx = (examIdx + 1) % inv.exams.length;
                rotEl.style.opacity = '0';
                rotEl.style.transform = 'translateY(6px)';
                setTimeout(() => {
                    if (rotEl) {
                        rotEl.innerText = `${formatCleanTopicTitle(inv.exams[examIdx])} aspirants.`;
                        rotEl.style.opacity = '1';
                        rotEl.style.transform = 'translateY(0)';
                    }
                }, 240);
            }
        }, 3400);
    }

    function renderPriorityHomeWorkspace() {
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;

        document.getElementById('mcqs-fullwidth-top-band')?.remove();
        document.getElementById('mcqs-fullwidth-bottom-band')?.remove();

        const inv = getLivePlatformInventory();
        const examListText = inv.exams.map(e => formatCleanTopicTitle(e)).join(' • ') || 'NEET • JEE • Boards • GK';
        const firstExamClean = formatCleanTopicTitle(inv.exams[0] || 'NEET');

        mc.innerHTML = `
            <div class="page-transition mcqs-home-master-stack">
                <!-- TIER 1 (PC Top / Mobile 3rd): HERO & LIVE STUDENT DIAGNOSTIC + SPEED AUTOPSY -->
                <section class="mcqs-arch-surface mcqs-tier-hero">
                    <div class="mcqs-hero-grid">
                        <div class="mcqs-hero-left-col">
                            <div>
                                <div class="mcqs-status-pill">
                                    <span class="mcqs-pulse-dot"></span>
                                    <span>Live Exam Suite: <b style="color:#fdb813;">${examListText}</b></span>
                                </div>
                                <h1 class="mcqs-hero-title">
                                    Smart MCQ practice &amp; testing for serious <span id="mcqsHeroRotatingExam" class="mcqs-gold-word">${firstExamClean} aspirants.</span>
                                </h1>
                                <p class="mcqs-hero-desc">
                                    Master line-by-line NCERT &amp; PYQ questions across <b>Easy, Medium, Hard &amp; Mixed</b> tiers, build full-length <b>20–250 MCQ custom mock tests</b>, fix mistakes with our Speed-vs-Accuracy Autopsy, and solve doubts 24/7 with AI Tutor.
                                </p>
                                <div class="mcqs-cta-row">
                                    <button type="button" class="mcqs-btn-gold" onclick="scrollToWebsiteSection('mcqs-home-categories-anchor')">
                                        📂 Explore Workspaces &darr;
                                    </button>
                                    <button type="button" class="mcqs-btn-glass" onclick="scrollToWebsiteSection('mcqs-mistake-clinic-anchor')">
                                        🧬 Mistake Clinic
                                    </button>
                                    <button type="button" class="mcqs-btn-glass" onclick="openAIModal()">
                                        ✨ Ask AI
                                    </button>
                                </div>
                            </div>

                            <div class="mcqs-kpi-strip">
                                <div class="mcqs-kpi-box">
                                    <div class="mcqs-kpi-val" style="color:#fdb813;">${inv.examCount} Exams</div>
                                    <div class="mcqs-kpi-lbl">Active Suites</div>
                                </div>
                                <div class="mcqs-kpi-box">
                                    <div class="mcqs-kpi-val" style="color:#38bdf8;">${inv.totalSubfolders}+</div>
                                    <div class="mcqs-kpi-lbl">Chapters &amp; Topics</div>
                                </div>
                                <div class="mcqs-kpi-box">
                                    <div class="mcqs-kpi-val" style="color:#10b981;">20–250</div>
                                    <div class="mcqs-kpi-lbl">Custom Mock MCQs</div>
                                </div>
                                <div class="mcqs-kpi-box">
                                    <div class="mcqs-kpi-val" style="color:#c084fc;">4 Tiers</div>
                                    <div class="mcqs-kpi-lbl">Easy • Med • Hard • Mixed</div>
                                </div>
                            </div>
                        </div>

                        <div id="mcqsSim1DiagnosticMount"></div>
                    </div>
                </section>

                <!-- TIER 2 (Mobile Priority #1 Top of Screen / PC Middle): EXAM WORKSPACES + QUICK LINKS & ESSENTIAL PRACTICE -->
                <section id="mcqs-home-categories-anchor" class="mcqs-home-workspace-grid mcqs-tier-workspaces">
                    <div style="background:#0d121f; border:1px solid rgba(255,255,255,0.09); border-radius:16px; padding:16px; box-shadow:0 12px 30px rgba(0,0,0,0.48); min-width:0; max-width:100%;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:14px; border-bottom:1px solid rgba(255,255,255,0.07); padding-bottom:10px;">
                            <div>
                                <h2 style="margin:0; font-size:17px; font-weight:900; color:#ffffff; display:flex; align-items:center; gap:7px;">
                                    <span style="color:#fdb813;">▎</span> Select Exam Workspace
                                </h2>
                                <span style="font-size:11.5px; color:#94a3b8;">Tap any exam card or jump directly to MCQs, NCERT Books &amp; PYQs</span>
                            </div>
                            <button type="button" onclick="window.location.hash='#/progress'" style="background:rgba(56,189,248,0.14); color:#38bdf8; border:1px solid rgba(56,189,248,0.4); padding:6px 12px; border-radius:8px; font-size:11px; font-weight:800; cursor:pointer;">📊 My Analytics &rarr;</button>
                        </div>
                        <div id="mcqsExamWorkspacesMount"></div>
                    </div>

                    <div style="min-width:0; max-width:100%;">
                        ${buildRemadeQuickLinksAndEssentialHtml()}
                    </div>
                </section>

                <!-- DEDICATED HIGHLIGHTED SECTION: ALL-INDIA NTA CBT MOCK ARENA (PC THEME) -->
                <section class="mcqs-tier-workspaces" style="background:linear-gradient(135deg, rgba(253,184,19,0.13) 0%, rgba(11,16,30,0.98) 46%, rgba(37,99,235,0.16) 100%); border:1.5px solid rgba(253,184,19,0.52); border-radius:20px; padding:22px 24px; box-shadow:0 16px 42px rgba(0,0,0,0.58), 0 0 26px rgba(253,184,19,0.12);">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:14px; margin-bottom:16px; border-bottom:1px solid rgba(255,255,255,0.08); padding-bottom:14px;">
                        <div>
                            <div style="display:inline-flex; align-items:center; gap:7px; background:rgba(253,184,19,0.18); border:1px solid rgba(253,184,19,0.5); color:#fdb813; padding:4px 11px; border-radius:999px; font-size:10.5px; font-weight:900; letter-spacing:0.5px; margin-bottom:8px;">
                                🖥️ OFFICIAL NTA CBT SIMULATOR • ${currentUser ? '✅ UNLOCKED' : '🔐 SIGN-IN REQUIRED'}
                            </div>
                            <h2 style="margin:0; font-size:21px; font-weight:900; color:#ffffff;">All-India NTA CBT Mock Test Arena</h2>
                            <p style="margin:4px 0 0 0; font-size:12.5px; color:#94a3b8; max-width:680px;">
                                Fixed exam-day timers, official subject weightage, authentic Easy/Medium/Hard difficulty mix, <b>zero repeated correct questions</b>, and dedicated CBT AIR Leaderboards.
                            </p>
                        </div>
                        <div style="display:flex; gap:9px; flex-wrap:wrap; align-items:center;">
                            <button type="button" class="mcqs-btn-gold" onclick="window.openCbtArena('tests')" style="padding:10px 18px; font-size:13px;">🖥️ Enter CBT Arena &rarr;</button>
                            <button type="button" class="mcqs-btn-glass" onclick="window.openCbtArena('leaderboard')" style="padding:10px 15px; font-size:12.5px; border-color:rgba(253,184,19,0.45); color:#fdb813;">🏆 CBT AIR Leaderboard</button>
                        </div>
                    </div>

                    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:12px;">
                        ${inv.exams.filter(ex => {
                            const lbl = formatCleanTopicTitle(ex).toLowerCase();
                            return !/\bboards?\b|general\s*knowledge|\bgk\b/i.test(`${ex} ${lbl}`);
                        }).map(ex => {
                            const clean = formatCleanTopicTitle(ex);
                            const isNeet = /neet/i.test(clean);
                            const isJee = /jee/i.test(clean);
                            const safeEx = ex.replace(/'/g, "\\'");
                            const spec = isNeet
                                ? '180 Fixed Qs • 180 Min • 720 Marks • Phy/Chem/Bot/Zoo (45 each)'
                                : (isJee ? '75 Fixed Qs • 180 Min • 300 Marks • 20 MCQ + 5 Numerical/Subj' : 'Official Timed CBT • Exam Weightage • Zero Repeats');
                            return `
                                <div onclick="window.openCbtArena('tests', '${safeEx}')" style="background:rgba(10,14,26,0.92); border:1px solid rgba(255,255,255,0.12); border-left:4px solid ${isNeet ? '#10b981' : (isJee ? '#38bdf8' : '#fdb813')}; border-radius:14px; padding:14px 16px; cursor:pointer; display:flex; justify-content:space-between; align-items:center; gap:12px; transition:transform 0.16s ease;">
                                    <div style="min-width:0;">
                                        <div style="font-size:15.5px; font-weight:900; color:#ffffff;">${isNeet ? '🩺' : (isJee ? '🚀' : '🎯')} ${clean} Official CBT</div>
                                        <div style="font-size:11.5px; color:#94a3b8; margin-top:3px;">${spec}</div>
                                    </div>
                                    <span style="background:rgba(253,184,19,0.16); color:#fdb813; border:1px solid rgba(253,184,19,0.4); padding:6px 11px; border-radius:9px; font-size:11.5px; font-weight:900; white-space:nowrap;">Start &rarr;</span>
                                </div>`;
                        }).join('')}
                    </div>
                </section>

                <!-- TIER 3 (Mobile Priority #2 / PC Bottom Split): CUSTOM MOCK STUDIO + SMART MISTAKE CLINIC -->
                <section class="mcqs-studios-split-grid mcqs-tier-studios">
                    <div id="mcqsCustomStudioMount" style="min-width:0;"></div>
                    <div id="mcqsSmartClinicMount" style="min-width:0;"></div>
                </section>
            </div>
        `;

        renderSim1DiagnosticDashboard();
        renderExamWorkspaceCardsGrid();
        renderCustomMockStudioCard();
        renderSmartMistakeClinicCard();
        startHeroDynamicAnimations(inv);
        syncRealStudentDiagnostics(false);
    }

    window.McqsViewDispatcher.register({
        beforeRender: (ctx) => {
            injectCompleteModernSuiteStyles();
            syncWebsiteNavbarPills();
            attachDynamicContentObserver();
            if (!(ctx.mode === 'pc' && ctx.isRootHome) && _heroRotatorInterval) {
                clearInterval(_heroRotatorInterval);
                _heroRotatorInterval = null;
            }
        },
        home: {
            'pc': renderPriorityHomeWorkspace
        },
        innerFolder: renderModernizedInnerFolderView,
        afterRender: (ctx) => {
            syncQuizScreenAndAntiCheatState();
            if (!ctx.isRootHome) {
                setTimeout(syncQuizScreenAndAntiCheatState, 60);
                setTimeout(syncQuizScreenAndAntiCheatState, 350);
            }
        }
    });

    if (typeof updateBottomNav === 'function' && !window._origUpdateBottomNavWrappedV10) {
        window._origUpdateBottomNavWrappedV10 = updateBottomNav;
        updateBottomNav = function(hash) {
            window._origUpdateBottomNavWrappedV10(hash);
            syncQuizScreenAndAntiCheatState();
        };
    }

    if (typeof updateSidebarLinks === 'function' && !window._origUpdateSidebarLinksWrappedV10) {
        window._origUpdateSidebarLinksWrappedV10 = updateSidebarLinks;
        updateSidebarLinks = function() {
            window._origUpdateSidebarLinksWrappedV10();
            const sidebar = document.getElementById('main-sidebar');
            if (sidebar) sidebar.style.display = 'none';
        };
    }

    const onModernSuiteRouteChange = () => {
        if (!isStrictHomepageView()) {
            document.body.classList.remove('mcqs-on-root-home');
        }
        syncQuizScreenAndAntiCheatState();
        setTimeout(syncQuizScreenAndAntiCheatState, 200);
        setTimeout(syncQuizScreenAndAntiCheatState, 650);
    };
    window.addEventListener('hashchange', onModernSuiteRouteChange);
    window.addEventListener('popstate', onModernSuiteRouteChange);
    window.addEventListener('mcqs:routechange', onModernSuiteRouteChange);

    window.addEventListener('click', function(e) {
        const drop = document.getElementById('webCoursesDropWrap');
        if (drop && !drop.contains(e.target)) drop.classList.remove('open');
        const hubDrop = document.getElementById('webStudyHubDropWrap');
        if (hubDrop && !hubDrop.contains(e.target)) hubDrop.classList.remove('open');
    });

    window.addEventListener('load', () => {
        attachDynamicContentObserver();
        syncQuizScreenAndAntiCheatState();
        alignFloatingCenterPillBar();
    });

    if (document.readyState === 'complete' || document.readyState === 'interactive') {
        setTimeout(() => {
            injectCompleteModernSuiteStyles();
            syncWebsiteNavbarPills();
            attachDynamicContentObserver();
            verifyAndSyncAccurateDailyStreak();
            syncQuizScreenAndAntiCheatState();
        }, 120);
    }
})();

// ==========================================
// 8. INSTALLED MOBILE APP, FIXED MOBILE TOP BAR, MODERNIZED QUIZ ACTION DECK,
//    APP-ONLY BOTTOM DOCK LOCK, EXAM-ACCURATE ANALYTICS & AI QUESTION SUGGESTIONS
// ==========================================
(function initStudyInstalledMobileAppV6() {
    if (window._mcqsStudyMobileAppLoadedV6) return;
    window._mcqsStudyMobileAppLoadedV6 = true;

    const SVG_CHECK_GREEN = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px; flex-shrink:0;"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
    const SVG_CROSS_RED = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px; flex-shrink:0;"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;

    // Strictly detects Installed Standalone Mobile App via single McqsViewDispatcher source of truth
    function isInstalledMobileAppMode() {
        return window.McqsViewDispatcher.getMode() === 'mobile-app';
    }

    // ==========================================
    // 1. STRICT MODAL, TOP BAR & APP-ONLY BOTTOM DOCK VISIBILITY CONTROLLER
    // ==========================================
    function isAnyOverlayModalOpen() {
        const modalIds = [
            'aiModal', 'authModal', 'streakModal', 'userReportsModal',
            'reportModal', 'feedbackModal', 'editTopicModal', 'editModal',
            'inAppPdfViewerModal', 'studentDiagramZoomModal', 'saRapidBlitzModal'
        ];
        for (const id of modalIds) {
            const el = document.getElementById(id);
            if (el) {
                const disp = window.getComputedStyle(el).display;
                if (disp && disp !== 'none') return true;
            }
        }
        return false;
    }

    function enforceNavigationBarsVisibility() {
        const isRootHome = window.McqsRouter
            ? window.McqsRouter.isHome()
            : ((!window.location.hash || window.location.hash === '#/home') && (!Array.isArray(currentPath) || currentPath.length === 0));
        const modalOpen = isAnyOverlayModalOpen();
        const quizActive = document.body.classList.contains('mcqs-quiz-screen-active');
        const adminActive = document.body.classList.contains('admin-mode');
        const isMobileInstalled = isInstalledMobileAppMode();

        document.body.classList.toggle('mcqs-any-modal-open', modalOpen);
        document.body.classList.toggle('mcqs-is-installed-mobile-pwa', isMobileInstalled);

        const pillBar = document.getElementById('mcqsWebCenterNavPills');
        if (pillBar) {
            if (!isRootHome || modalOpen || quizActive || adminActive || window.innerWidth <= 860) {
                pillBar.style.setProperty('display', 'none', 'important');
                pillBar.style.setProperty('visibility', 'hidden', 'important');
                pillBar.style.setProperty('opacity', '0', 'important');
                pillBar.style.setProperty('pointer-events', 'none', 'important');
            } else if (typeof window.__mcqsAlignCenterPillBar === 'function') {
                window.__mcqsAlignCenterPillBar();
            } else {
                pillBar.style.setProperty('display', 'inline-flex', 'important');
                pillBar.style.setProperty('visibility', 'visible', 'important');
                pillBar.style.setProperty('opacity', '1', 'important');
                pillBar.style.setProperty('pointer-events', 'auto', 'important');
            }
        }

        // Bottom App Dock: Strictly for Installed Mobile PWA, always restored at full opacity/color outside quiz
        const dock = document.getElementById('mobileAppDock');
        if (dock) {
            const hideDock = !isMobileInstalled || quizActive || modalOpen || adminActive || document.body.classList.contains('hide-bottom-bar');
            if (hideDock) {
                dock.style.setProperty('display', 'none', 'important');
                dock.style.setProperty('visibility', 'hidden', 'important');
                dock.style.setProperty('opacity', '0', 'important');
                dock.style.setProperty('pointer-events', 'none', 'important');
            } else {
                dock.style.setProperty('display', 'flex', 'important');
                dock.style.setProperty('visibility', 'visible', 'important');
                dock.style.setProperty('opacity', '1', 'important');
                dock.style.setProperty('transform', 'translateX(-50%)', 'important');
                dock.style.setProperty('pointer-events', 'auto', 'important');

                const aiTab = dock.querySelector('.ai-tab-inner');
                if (aiTab) {
                    aiTab.style.setProperty('opacity', '1', 'important');
                    aiTab.style.setProperty('pointer-events', 'auto', 'important');
                }
            }
        }
    }

    window.__mcqsEnforceNavBars = enforceNavigationBarsVisibility;

    // ==========================================
    // 2A. 1-LINE AUTO-SLIDING QUESTION PALETTE + PC SLIDE BAR + EXPAND/HIDE TOGGLE
    // ==========================================
    window.__mcqsQuizPaletteExpanded = false;
    window.__mcqsLastPaletteScrollLeft = 0;
    window.__mcqsLastPaletteQuizKey = '';

    window.toggleQuizPaletteExpand = function() {
        window.__mcqsQuizPaletteExpanded = !window.__mcqsQuizPaletteExpanded;
        const shell = document.getElementById('mcqsPaletteShell');
        const btn = document.getElementById('mcqsPaletteToggleBtn');
        const track = shell ? shell.querySelector('.question-palette') : null;
        const sliderWrap = document.getElementById('mcqsPalettePcSliderWrap');

        if (!shell || !track) return;
        shell.classList.toggle('is-expanded', window.__mcqsQuizPaletteExpanded);

        if (btn) {
            btn.innerHTML = window.__mcqsQuizPaletteExpanded
                ? '<span>⊟</span> <span>1-Line View</span>'
                : '<span>⊞</span> <span>Expand All</span>';
        }

        if (window.__mcqsQuizPaletteExpanded) {
            if (sliderWrap) sliderWrap.style.display = 'none';
        } else {
            syncPaletteSliderAndCenterActive(track, false);
        }
    };

    function syncPaletteSliderAndCenterActive(track, animateFromPrevious = true) {
        if (!track || window.__mcqsQuizPaletteExpanded) return;

        const sliderWrap = document.getElementById('mcqsPalettePcSliderWrap');
        const slider = document.getElementById('mcqsPalettePcSlider');
        const btns = track.querySelectorAll('button');
        const activeIdx = (typeof currentIndex === 'number' && currentIndex >= 0 && currentIndex < btns.length) ? currentIndex : 0;
        const activeBtn = btns[activeIdx];

        const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);

        if (sliderWrap && slider) {
            if (maxScroll > 4 && window.innerWidth > 860) {
                sliderWrap.style.display = 'flex';
                slider.min = '0';
                slider.max = String(maxScroll);
            } else {
                sliderWrap.style.display = 'none';
            }
        }

        if (activeBtn && maxScroll > 0) {
            const targetLeft = Math.min(
                maxScroll,
                Math.max(0, activeBtn.offsetLeft - (track.clientWidth / 2) + (activeBtn.offsetWidth / 2))
            );

            if (animateFromPrevious) {
                const startLeft = Math.min(maxScroll, Math.max(0, window.__mcqsLastPaletteScrollLeft || 0));
                track.style.scrollBehavior = 'auto';
                track.scrollLeft = startLeft;
                requestAnimationFrame(() => {
                    track.style.scrollBehavior = 'smooth';
                    track.scrollLeft = targetLeft;
                    window.__mcqsLastPaletteScrollLeft = targetLeft;
                    if (slider) slider.value = String(Math.round(targetLeft));
                });
            } else {
                track.style.scrollBehavior = 'smooth';
                track.scrollLeft = targetLeft;
                window.__mcqsLastPaletteScrollLeft = targetLeft;
                if (slider) slider.value = String(Math.round(targetLeft));
            }
        } else if (slider) {
            slider.value = '0';
        }
    }

    function modernizeQuizQuestionPalette() {
        const dyn = document.getElementById('dynamic-content');
        if (!dyn) return;
        const track = dyn.querySelector('.question-palette');
        if (!track || track.dataset.mcqsPaletteEnhanced === 'true') return;
        track.dataset.mcqsPaletteEnhanced = 'true';

        // Reset expand/scroll state when a brand-new quiz starts
        const quizKey = `${typeof currentQuizPath === 'string' ? currentQuizPath : ''}__${Array.isArray(currentQuestions) ? currentQuestions.length : 0}`;
        if (window.__mcqsLastPaletteQuizKey !== quizKey) {
            window.__mcqsLastPaletteQuizKey = quizKey;
            window.__mcqsQuizPaletteExpanded = false;
            window.__mcqsLastPaletteScrollLeft = 0;
        }

        const totalCount = Array.isArray(currentQuestions) ? currentQuestions.length : track.querySelectorAll('button').length;
        const answeredCount = (typeof userAnswers === 'object' && userAnswers) ? Object.keys(userAnswers).length : 0;

        const shell = document.createElement('div');
        shell.id = 'mcqsPaletteShell';
        shell.className = 'mcqs-palette-shell' + (window.__mcqsQuizPaletteExpanded ? ' is-expanded' : '');

        const header = document.createElement('div');
        header.className = 'mcqs-palette-header';
        header.innerHTML = `
            <div class="mcqs-palette-meta">
                <span class="mcqs-palette-label">Questions</span>
                <span class="mcqs-palette-pill">${answeredCount} / ${totalCount} Answered</span>
            </div>
            <button type="button" id="mcqsPaletteToggleBtn" class="mcqs-palette-toggle-btn" onclick="toggleQuizPaletteExpand()">
                ${window.__mcqsQuizPaletteExpanded ? '<span>⊟</span> <span>1-Line View</span>' : '<span>⊞</span> <span>Expand All</span>'}
            </button>
        `;

        const sliderWrap = document.createElement('div');
        sliderWrap.id = 'mcqsPalettePcSliderWrap';
        sliderWrap.className = 'mcqs-palette-pc-slider-wrap';
        sliderWrap.style.display = 'none';
        sliderWrap.innerHTML = `
            <button type="button" class="mcqs-slider-step-btn" id="mcqsSliderStepLeft" title="Slide Left">❮</button>
            <input type="range" id="mcqsPalettePcSlider" class="mcqs-palette-pc-slider" min="0" max="100" value="0" aria-label="Slide through question numbers">
            <button type="button" class="mcqs-slider-step-btn" id="mcqsSliderStepRight" title="Slide Right">❯</button>
        `;

        track.parentNode.insertBefore(shell, track);
        shell.appendChild(header);
        shell.appendChild(track);
        shell.appendChild(sliderWrap);

        // Bind PC slide bar + scroll sync + PC wheel horizontal slide
        const slider = sliderWrap.querySelector('#mcqsPalettePcSlider');
        const stepLeft = sliderWrap.querySelector('#mcqsSliderStepLeft');
        const stepRight = sliderWrap.querySelector('#mcqsSliderStepRight');

        if (slider) {
            slider.addEventListener('input', () => {
                const v = Number(slider.value) || 0;
                track.style.scrollBehavior = 'auto';
                track.scrollLeft = v;
                window.__mcqsLastPaletteScrollLeft = v;
            });
        }
        if (stepLeft) {
            stepLeft.addEventListener('click', () => {
                track.style.scrollBehavior = 'smooth';
                track.scrollBy({ left: -240, behavior: 'smooth' });
            });
        }
        if (stepRight) {
            stepRight.addEventListener('click', () => {
                track.style.scrollBehavior = 'smooth';
                track.scrollBy({ left: 240, behavior: 'smooth' });
            });
        }

        track.addEventListener('scroll', () => {
            if (window.__mcqsQuizPaletteExpanded) return;
            window.__mcqsLastPaletteScrollLeft = track.scrollLeft;
            if (slider) slider.value = String(Math.round(track.scrollLeft));
        }, { passive: true });

        track.addEventListener('wheel', (e) => {
            if (window.__mcqsQuizPaletteExpanded || window.innerWidth <= 860) return;
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                e.preventDefault();
                track.style.scrollBehavior = 'auto';
                track.scrollLeft += e.deltaY;
            }
        }, { passive: false });

        // Auto-slide to active question number cleanly
        requestAnimationFrame(() => syncPaletteSliderAndCenterActive(track, true));
    }

    // ==========================================
    // 2B. MODERNIZE QUIZ FOOTER ACTION BUTTONS
    // ==========================================
    function modernizeQuizFooterCommandBar() {
        const dyn = document.getElementById('dynamic-content');
        if (!dyn) return;
        if (dyn.querySelector('.mcqs-quiz-command-deck-native')) return;

        const allBtns = Array.from(dyn.querySelectorAll('button'));
        const prevBtn = allBtns.find(b => /prevQuestion/i.test(b.getAttribute('onclick') || '') || /←\s*PREV/i.test(b.innerText || ''));
        const nextBtn = allBtns.find(b => /nextQuestion/i.test(b.getAttribute('onclick') || '') || /NEXT\s*→/i.test(b.innerText || ''));
        const submitBtn = allBtns.find(b => /submitQuiz/i.test(b.getAttribute('onclick') || '') || /SUBMIT/i.test(b.innerText || ''));

        if (!prevBtn && !nextBtn && !submitBtn) return;

        const saveBtn = allBtns.find(b => /bookmarkQuestion/i.test(b.getAttribute('onclick') || '') || /\bSAVE\b|\bSAVED\b/i.test(b.innerText || ''));
        const doubtBtn = allBtns.find(b => /flagQuestionDoubt|Doubt/i.test(b.getAttribute('onclick') || '') || /\bDOUBT\b/i.test(b.innerText || ''));
        const reportBtn = allBtns.find(b => /openReportModal/i.test(b.getAttribute('onclick') || '') || /\bREPORT\b/i.test(b.innerText || ''));

        const footerContainer = (prevBtn && prevBtn.parentElement) || (nextBtn && nextBtn.parentElement?.parentElement);
        if (!footerContainer || footerContainer === dyn || footerContainer.classList.contains('card')) return;
        if (footerContainer.dataset.mcqsDeckModernized === 'true') return;

        footerContainer.dataset.mcqsDeckModernized = 'true';
        footerContainer.className = 'mcqs-quiz-command-deck';
        footerContainer.removeAttribute('style');

        const utilRow = document.createElement('div');
        utilRow.className = 'mcqs-quiz-utility-row';

        if (saveBtn) {
            saveBtn.className = 'mcqs-quiz-util-btn util-save';
            saveBtn.removeAttribute('style');
            utilRow.appendChild(saveBtn);
        }
        if (doubtBtn) {
            doubtBtn.className = 'mcqs-quiz-util-btn util-doubt';
            doubtBtn.removeAttribute('style');
            utilRow.appendChild(doubtBtn);
        }
        if (reportBtn) {
            reportBtn.className = 'mcqs-quiz-util-btn util-report';
            reportBtn.removeAttribute('style');
            utilRow.appendChild(reportBtn);
        }

        const navRow = document.createElement('div');
        navRow.className = 'mcqs-quiz-primary-nav-row';

        if (prevBtn) {
            prevBtn.className = 'mcqs-quiz-nav-btn nav-prev';
            prevBtn.removeAttribute('style');
            navRow.appendChild(prevBtn);
        }
        if (nextBtn) {
            nextBtn.className = 'mcqs-quiz-nav-btn nav-next';
            nextBtn.removeAttribute('style');
            navRow.appendChild(nextBtn);
        }
        if (submitBtn) {
            submitBtn.className = 'mcqs-quiz-nav-btn nav-submit';
            submitBtn.removeAttribute('style');
            navRow.appendChild(submitBtn);
        }

        footerContainer.innerHTML = '';
        if (utilRow.children.length > 0) footerContainer.appendChild(utilRow);
        footerContainer.appendChild(navRow);
    }

    function runPostQuizRenderEnhancements() {
        try {
            if (typeof window.__mcqsSyncQuizAndAntiCheatState === 'function') {
                window.__mcqsSyncQuizAndAntiCheatState();
            }
            modernizeQuizQuestionPalette();
            modernizeQuizFooterCommandBar();
            enforceNavigationBarsVisibility();
        } catch (err) {
            console.error('Post-quiz UI enhancement error:', err);
        }
    }
    function installSafeQuizAndModalHooks() {
        // 1. Safe non-looping hook on renderQuizInterface (uses setTimeout 0 after DOM settles)
        if (typeof window.renderQuizInterface === 'function' && !window.renderQuizInterface.__mcqsSafeHooked) {
            const origRenderQuiz = window.renderQuizInterface;
            const wrappedRenderQuiz = function(...args) {
                const result = origRenderQuiz.apply(this, args);
                setTimeout(runPostQuizRenderEnhancements, 0);
                return result;
            };
            wrappedRenderQuiz.__mcqsSafeHooked = true;
            window.renderQuizInterface = wrappedRenderQuiz;
        }

        // 2. Safe hook on _initiateQuizEngine (covers loading / resume screens rendered before first question)
        if (typeof window._initiateQuizEngine === 'function' && !window._initiateQuizEngine.__mcqsSafeHooked) {
            const origInitQuiz = window._initiateQuizEngine;
            const wrappedInitQuiz = function(...args) {
                const res = origInitQuiz.apply(this, args);
                if (res && typeof res.then === 'function') {
                    res.then(() => setTimeout(runPostQuizRenderEnhancements, 0), () => setTimeout(runPostQuizRenderEnhancements, 0));
                } else {
                    setTimeout(runPostQuizRenderEnhancements, 0);
                }
                return res;
            };
            wrappedInitQuiz.__mcqsSafeHooked = true;
            window._initiateQuizEngine = wrappedInitQuiz;
        }

        // 3. Safe hooks for quiz results & review transitions
        ['_renderQuizResults', '_renderQuizReview'].forEach(fnName => {
            if (typeof window[fnName] === 'function' && !window[fnName].__mcqsSafeHooked) {
                const origFn = window[fnName];
                const wrappedFn = function(...args) {
                    const res = origFn.apply(this, args);
                    setTimeout(runPostQuizRenderEnhancements, 0);
                    return res;
                };
                wrappedFn.__mcqsSafeHooked = true;
                window[fnName] = wrappedFn;
            }
        });

        // 4. Safe hooks for modal open/close functions (replaces body/modal MutationObserver)
        [
            'showAuthModal', 'skipSignIn',
            'openStreakModal', 'closeStreakModal',
            'openFeedbackModal', 'closeFeedbackModal',
            'openReportModal', 'closeReportModal',
            'openUserReportsModal', 'closeUserReportsModal',
            'closeEditTopicModal', 'closeEditModal',
            'openInAppMaterialViewer', 'closeInAppMaterialViewer'
        ].forEach(fnName => {
            if (typeof window[fnName] === 'function' && !window[fnName].__mcqsSafeHooked) {
                const origFn = window[fnName];
                const wrappedFn = function(...args) {
                    const res = origFn.apply(this, args);
                    setTimeout(enforceNavigationBarsVisibility, 0);
                    return res;
                };
                wrappedFn.__mcqsSafeHooked = true;
                window[fnName] = wrappedFn;
            }
        });
    }

    window.__mcqsInstallSafeQuizHooks = installSafeQuizAndModalHooks;

    function attachGlobalObservers() {
        // Always check idempotently in case 4-quiz-engine.js or 6-admin.js loaded/wrapped after us
        installSafeQuizAndModalHooks();

        if (window._mcqsV6ListenersAttached) return;
        window._mcqsV6ListenersAttached = true;

        let _visRaf = null;
        const scheduleVisibilitySync = () => {
            if (_visRaf) return;
            _visRaf = requestAnimationFrame(() => {
                _visRaf = null;
                enforceNavigationBarsVisibility();
            });
        };

        const onV6RouteChange = () => {
            installSafeQuizAndModalHooks();
            setTimeout(runPostQuizRenderEnhancements, 0);
        };
        window.addEventListener('hashchange', onV6RouteChange);
        window.addEventListener('popstate', onV6RouteChange);
        window.addEventListener('mcqs:routechange', onV6RouteChange);
        window.addEventListener('resize', scheduleVisibilitySync, { passive: true });
        window.addEventListener('scroll', scheduleVisibilitySync, { passive: true, capture: true });

        // Lightweight click sync for any modal close buttons/overlays without using MutationObserver
        document.addEventListener('click', (e) => {
            if (e.target && (e.target.closest('.modal-overlay') || e.target.closest('.close-modal'))) {
                setTimeout(enforceNavigationBarsVisibility, 0);
            }
        }, true);
    }

    // ==========================================
    // 3. ASK AI TUTOR: 100% QUESTION-ONLY LIVE SUGGESTIONS (ZERO TOPIC NAMES)
    // ==========================================
    var aiUploadedQuestionsCache = {
        loaded: false,
        loading: false,
        lastFetchTime: 0,
        items: []
    };

    function stripHtmlToCleanQuestionText(rawHtml) {
        if (!rawHtml) return '';
        let s = String(rawHtml);
        s = s.replace(/<div[^>]*class="[^"]*mcq-diagram-caption[^"]*"[^>]*>[\s\S]*?<\/div>/gi, ' ');
        s = s.replace(/<\/?(?:tr|th|td|table|thead|tbody)[^>]*>/gi, ' ');
        s = s.replace(/<br\s*\/?>/gi, ' ');
        s = s.replace(/<[^>]+>/g, ' ');
        s = s.replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"');
        return s.replace(/\s+/g, ' ').trim();
    }

    async function ensureAIQuestionsCacheLoaded() {
        if (typeof db === 'undefined') return aiUploadedQuestionsCache.items;
        if (aiUploadedQuestionsCache.loaded && aiUploadedQuestionsCache.items.length > 0) {
            return aiUploadedQuestionsCache.items;
        }
        if (aiUploadedQuestionsCache.loadingPromise) {
            return aiUploadedQuestionsCache.loadingPromise;
        }

        aiUploadedQuestionsCache.loading = true;
        aiUploadedQuestionsCache.loadingPromise = (async () => {
            try {
                const versions = typeof window.getLiveCacheVersions === 'function'
                    ? await window.getLiveCacheVersions()
                    : { contentVersion: 1, packsBuiltVersion: 0 };
                const targetVer = versions.packsBuiltVersion || versions.contentVersion || 1;
                const CACHE_KEY = 'ai_search_index_v2';
                const MAX_AGE_MS = 24 * 60 * 60 * 1000;

                // 1. Check IndexedDB first (0 Firestore reads, <10ms)
                if (window.McqsFastCache) {
                    const cached = await window.McqsFastCache.get(CACHE_KEY);
                    if (cached && Array.isArray(cached.data) && cached.data.length > 0) {
                        const isFresh = cached.version === targetVer && (Date.now() - cached.savedAt) < MAX_AGE_MS;
                        if (isFresh) {
                            aiUploadedQuestionsCache.items = cached.data;
                            aiUploadedQuestionsCache.loaded = true;
                            aiUploadedQuestionsCache.lastFetchTime = Date.now();
                            return aiUploadedQuestionsCache.items;
                        }
                    }
                }

                // 2. Load packed search index from search_packs (1–2 Firestore reads instead of 1,500)
                const packedList = [];
                try {
                    const packSnap = await db.collection('search_packs').get();
                    packSnap.forEach(doc => {
                        const items = doc.data()?.items;
                        if (Array.isArray(items)) {
                            items.forEach(it => {
                                const cleanQ = stripHtmlToCleanQuestionText(it?.q || '');
                                if (!cleanQ || cleanQ.length < 4) return;
                                packedList.push({
                                    id: it.id,
                                    cleanQuestion: cleanQ,
                                    searchBlob: cleanQ.toLowerCase(),
                                    fullPromptForAI: cleanQ,
                                    path: it.p || ''
                                });
                            });
                        }
                    });
                } catch (packErr) {}

                if (packedList.length > 0) {
                    aiUploadedQuestionsCache.items = packedList;
                    aiUploadedQuestionsCache.loaded = true;
                    aiUploadedQuestionsCache.lastFetchTime = Date.now();
                    if (window.McqsFastCache) await window.McqsFastCache.set(CACHE_KEY, packedList, targetVer);
                    return aiUploadedQuestionsCache.items;
                }

                // 3. Safe bounded fallback (150 docs instead of 1,500) only until Admin clicks Sync once
                const snap = await db.collection('content').limit(150).get();
                const list = [];
                snap.forEach(doc => {
                    const d = doc.data();
                    if (d.type && d.type !== 'mcq') return;
                    const cleanQ = stripHtmlToCleanQuestionText(d.rawQuestionText || d.question || '');
                    if (!cleanQ || cleanQ.length < 4) return;

                    const opts = d.options || {};
                    const cleanA = stripHtmlToCleanQuestionText(opts.A || '');
                    const cleanB = stripHtmlToCleanQuestionText(opts.B || '');
                    const cleanC = stripHtmlToCleanQuestionText(opts.C || '');
                    const cleanD = stripHtmlToCleanQuestionText(opts.D || '');

                    const fullPrompt = cleanA
                        ? `${cleanQ}\nA) ${cleanA}\nB) ${cleanB}\nC) ${cleanC}\nD) ${cleanD}`
                        : cleanQ;

                    list.push({
                        id: doc.id,
                        cleanQuestion: cleanQ,
                        searchBlob: `${cleanQ} ${cleanA} ${cleanB} ${cleanC} ${cleanD}`.toLowerCase(),
                        fullPromptForAI: fullPrompt.trim(),
                        path: d.path || ''
                    });
                });

                aiUploadedQuestionsCache.items = list;
                aiUploadedQuestionsCache.loaded = true;
                aiUploadedQuestionsCache.lastFetchTime = Date.now();
                if (window.McqsFastCache && list.length > 0) {
                    await window.McqsFastCache.set(CACHE_KEY, list, targetVer);
                }
                return aiUploadedQuestionsCache.items;
            } catch (e) {
                return aiUploadedQuestionsCache.items;
            } finally {
                aiUploadedQuestionsCache.loading = false;
                aiUploadedQuestionsCache.loadingPromise = null;
            }
        })();

        return aiUploadedQuestionsCache.loadingPromise;
    }
    window.ensureAIQuestionsCacheLoaded = ensureAIQuestionsCacheLoaded;
    var _currentAIFuzzyMatchedItems = [];

    window.selectAIUploadedQuestionSuggestion = async function(idx) {
        const item = _currentAIFuzzyMatchedItems[idx];
        const inputEl = document.getElementById('aiTextInput');
        const box = document.getElementById('ai-fuzzy-box');
        if (box) {
            box.innerHTML = '';
            box.style.display = 'none';
        }
        if (!inputEl || !item) return;

        const instantText = item.fullPromptForAI || item.cleanQuestion || '';
        inputEl.value = instantText;
        if (typeof autoExpandTextarea === 'function') autoExpandTextarea(inputEl);
        inputEl.focus();

        // If suggestion came from compact 1-read search_packs (no A/B/C/D yet), hydrate full question + options
        if (!instantText.includes('\nA) ') && item.id) {
            try {
                let fullDoc = null;

                // 1. Check IndexedDB exam pool first (0 Firestore reads, instant)
                const examKey = String(item.path || '').split(' > ')[0];
                if (examKey && window.McqsFastCache) {
                    const cachedExam = await window.McqsFastCache.get(`exam_pool_v2::${examKey}`);
                    if (cachedExam && Array.isArray(cachedExam.data)) {
                        fullDoc = cachedExam.data.find(q => q.id === item.id) || null;
                    }
                }

                // 2. Fallback to a single 1-document fetch if not yet in IndexedDB
                if (!fullDoc && typeof db !== 'undefined') {
                    const snap = await db.collection('content').doc(item.id).get();
                    if (snap.exists) fullDoc = snap.data();
                }

                if (fullDoc && inputEl.value === instantText) {
                    const cleanQ = stripHtmlToCleanQuestionText(fullDoc.rawQuestionText || fullDoc.question || '');
                    const opts = fullDoc.options || {};
                    const optLines = ['A', 'B', 'C', 'D']
                        .map(k => {
                            const txt = stripHtmlToCleanQuestionText(opts[k] || '');
                            return txt ? `${k}) ${txt}` : '';
                        })
                        .filter(Boolean);
                    const hydratedPrompt = optLines.length > 0 ? `${cleanQ}\n${optLines.join('\n')}` : cleanQ;
                    if (hydratedPrompt) {
                        inputEl.value = hydratedPrompt;
                        if (typeof autoExpandTextarea === 'function') autoExpandTextarea(inputEl);
                    }
                }
            } catch (e) {}
        }
    };

    async function renderQuestionOnlyAIFuzzySuggestions() {
        const inputEl = document.getElementById('aiTextInput');
        const box = document.getElementById('ai-fuzzy-box');
        if (!inputEl || !box) return;

        const rawQuery = inputEl.value.trim();
        if (rawQuery.length < 2 || rawQuery.includes('\nA) ')) {
            box.innerHTML = '';
            box.style.display = 'none';
            return;
        }

        let pool = aiUploadedQuestionsCache.items;
        if (!aiUploadedQuestionsCache.loaded || pool.length === 0) {
            pool = await ensureAIQuestionsCacheLoaded();
        }

        const qLower = rawQuery.toLowerCase();
        const tokens = qLower.split(/\s+/).filter(Boolean);
        if (tokens.length === 0) {
            box.innerHTML = '';
            box.style.display = 'none';
            return;
        }

        const scoredMatches = [];
        for (let i = 0; i < pool.length; i++) {
            const item = pool[i];
            if (!tokens.every(t => item.searchBlob.includes(t))) continue;

            const qTextLower = item.cleanQuestion.toLowerCase();
            let score = 0;
            if (qTextLower.startsWith(qLower)) score += 100;
            else if (qTextLower.includes(' ' + qLower)) score += 60;
            else if (qTextLower.includes(qLower)) score += 35;
            else score += 10;

            scoredMatches.push({ item, score });
        }

        scoredMatches.sort((a, b) => b.score - a.score);
        const topMatches = scoredMatches.slice(0, 6).map(m => m.item);

        if (topMatches.length === 0) {
            box.innerHTML = '';
            box.style.display = 'none';
            return;
        }

        _currentAIFuzzyMatchedItems = topMatches;

        const escHtml = (str) => String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const escapedQueryRe = new RegExp(`(${rawQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig');

        box.innerHTML = topMatches.map((m, idx) => {
            const snippet = m.cleanQuestion.length > 115
                ? m.cleanQuestion.slice(0, 115) + '...'
                : m.cleanQuestion;
            const highlighted = escHtml(snippet).replace(escapedQueryRe, '<b style="color:#fdb813;">$1</b>');

            return `
                <div onmousedown="selectAIUploadedQuestionSuggestion(${idx})" onclick="selectAIUploadedQuestionSuggestion(${idx})" style="padding:11px 15px; border-bottom:1px solid rgba(255,255,255,0.07); cursor:pointer; display:flex; align-items:center; justify-content:space-between; gap:12px; background:#0d1527; transition:background 0.15s ease;" onmouseover="this.style.background='rgba(253,184,19,0.1)'" onmouseout="this.style.background='#0d1527'">
                    <div style="display:flex; align-items:flex-start; gap:10px; min-width:0; flex:1;">
                        <span style="color:#fdb813; font-size:15px; flex-shrink:0; margin-top:1px;">📝</span>
                        <div style="font-size:13px; color:#f1f5f9; line-height:1.45; overflow:hidden; text-overflow:ellipsis;">${highlighted}</div>
                    </div>
                    <span style="color:#fdb813; font-size:11.5px; font-weight:800; white-space:nowrap; flex-shrink:0;">Ask AI &rarr;</span>
                </div>
            `;
        }).join('');
        const attachMenu = document.getElementById('ai-attach-menu');
        if (attachMenu) attachMenu.style.display = 'none';
        box.style.display = 'block';
    }

    function bindQuestionOnlyAISuggestions() {
        window.handleAIFuzzySuggestions = renderQuestionOnlyAIFuzzySuggestions;

        const aiInput = document.getElementById('aiTextInput');
        if (aiInput && !aiInput.dataset.questionOnlyBoundV6) {
            aiInput.dataset.questionOnlyBoundV6 = 'true';
            aiInput.addEventListener('focus', () => {
                window.handleAIFuzzySuggestions = renderQuestionOnlyAIFuzzySuggestions;
                ensureAIQuestionsCacheLoaded();
            }, true);
            aiInput.addEventListener('input', () => {
                window.handleAIFuzzySuggestions = renderQuestionOnlyAIFuzzySuggestions;
            }, true);
        }

        if (typeof window.openAIModal === 'function' && !window._origOpenAIModalWrappedV6) {
            window._origOpenAIModalWrappedV6 = window.openAIModal;
            window.openAIModal = function() {
                window.handleAIFuzzySuggestions = renderQuestionOnlyAIFuzzySuggestions;
                window._origOpenAIModalWrappedV6();
                enforceNavigationBarsVisibility();
                ensureAIQuestionsCacheLoaded();
            };
        }

        if (typeof window.closeAIModal === 'function' && !window._origCloseAIModalWrappedV6) {
            window._origCloseAIModalWrappedV6 = window.closeAIModal;
            window.closeAIModal = function() {
                window._origCloseAIModalWrappedV6();
                enforceNavigationBarsVisibility();
            };
        }
    }

    // ==========================================
    // 4. EXAM-ACCURATE MARKING SCHEME DETECTOR (+1/0 for GK & Board, +4/-1 for NEET & JEE)
    // ==========================================
    function getExamMarkingScheme(categoryOrPath, statsObj = null) {
        const raw = String(categoryOrPath || '').split(' > ')[0].trim();
        const lower = formatCleanTopicTitle(raw).toLowerCase();

        if (statsObj && statsObj.correctCount > 0 && statsObj.totalScore !== undefined) {
            const expected1_0 = statsObj.correctCount * 1;
            const expected4_1 = (statsObj.correctCount * 4) - (statsObj.wrongCount || 0);
            if (statsObj.wrongCount > 0) {
                if (statsObj.totalScore === expected1_0 && statsObj.totalScore !== expected4_1) {
                    return {
                        pos: 1, neg: 0, hasNeg: false, posLabel: '+1', negLabel: '0',
                        schemeBadge: '✔ +1 Mark • No Neg', paperSizes: [25, 50, 100], defaultPaper: 50
                    };
                }
                if (statsObj.totalScore === expected4_1) {
                    const isNeet = lower.includes('neet');
                    return {
                        pos: 4, neg: 1, hasNeg: true, posLabel: '+4', negLabel: '−1',
                        schemeBadge: '✔ +4 Marks • ✖ −1 Neg', paperSizes: isNeet ? [45, 90, 180] : [25, 50, 75], defaultPaper: isNeet ? 180 : 75
                    };
                }
            } else if (statsObj.totalScore === statsObj.correctCount) {
                return {
                    pos: 1, neg: 0, hasNeg: false, posLabel: '+1', negLabel: '0',
                    schemeBadge: '✔ +1 Mark • No Neg', paperSizes: [25, 50, 100], defaultPaper: 50
                };
            }
        }

        if (lower.includes('neet')) {
            return {
                pos: 4, neg: 1, hasNeg: true, posLabel: '+4', negLabel: '−1',
                schemeBadge: '✔ +4 Marks • ✖ −1 Neg', paperSizes: [45, 90, 180], defaultPaper: 180
            };
        }
        if (lower.includes('jee')) {
            return {
                pos: 4, neg: 1, hasNeg: true, posLabel: '+4', negLabel: '−1',
                schemeBadge: '✔ +4 Marks • ✖ −1 Neg', paperSizes: [25, 50, 75], defaultPaper: 75
            };
        }

        return {
            pos: 1, neg: 0, hasNeg: false, posLabel: '+1', negLabel: '0',
            schemeBadge: '✔ +1 Mark • No Neg', paperSizes: [25, 50, 100], defaultPaper: 50
        };
    }

    function injectStudyMobileAppStyles() {
        if (window.__mcqsDesignSystem2Active || document.getElementById('mcqs-study-mobile-app-styles-v6')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-study-mobile-app-styles-v6';
        st.textContent = `
            /* Strictly hide PC floating center pill bar when any modal is open or when not on Root Home */
            body.mcqs-any-modal-open #mcqsWebCenterNavPills,
            body:not(.mcqs-on-root-home) #mcqsWebCenterNavPills,
            body.mcqs-quiz-screen-active #mcqsWebCenterNavPills,
            body.admin-mode #mcqsWebCenterNavPills {
                display: none !important;
                visibility: hidden !important;
                opacity: 0 !important;
                pointer-events: none !important;
            }
            @media (min-width: 861px) {
                #mcqsWebCenterNavPills {
                 z-index: 4500 !important;
             }
            }

            /* ==========================================
               1. MOBILE TOP BAR FIXED ON SCROLL (HIGH SPECIFICITY — ZERO TOP GAP)
               ========================================== */
            @media (max-width: 860px) {
                html body:not(.mcqs-quiz-screen-active),
                html.is-standalone-pwa body:not(.mcqs-quiz-screen-active) {
                    padding-top: 56px !important;
                }
                html body.mcqs-quiz-screen-active,
                html.is-standalone-pwa body.mcqs-quiz-screen-active {
                    padding-top: 0 !important;
                }
                html body .navbar,
                html.is-standalone-pwa body .navbar {
                    position: fixed !important;
                    top: 0 !important;
                    left: 0 !important;
                    right: 0 !important;
                    margin: 0 !important;
                    transform: none !important;
                    width: 100vw !important;
                    max-width: 100vw !important;
                    height: 56px !important;
                    padding: 0 12px !important;
                    gap: 6px !important;
                    z-index: 9900 !important;
                    background: var(--bg-nav) !important;
                    backdrop-filter: blur(18px) !important;
                    -webkit-backdrop-filter: blur(18px) !important;
                    border-bottom: 1px solid var(--border-subtle) !important;
                    box-shadow: var(--shadow-card) !important;
                    box-sizing: border-box !important;
                }
                html body.mcqs-quiz-screen-active .navbar,
                html body.mcqs-any-modal-open .navbar,
                html.is-standalone-pwa body.mcqs-quiz-screen-active .navbar,
                html.is-standalone-pwa body.mcqs-any-modal-open .navbar {
                    display: none !important;
                    visibility: hidden !important;
                    opacity: 0 !important;
                    pointer-events: none !important;
                }
            }

            /* Modernized Search Button & Zero-Bleed Mobile Search Bar */
            .navbar .search-icon-btn {
                background: var(--bg-inset) !important;
                border: 1.5px solid var(--accent-border) !important;
                color: var(--text-primary) !important;
                border-radius: 999px !important;
                padding: 7px 12px !important;
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                gap: 6px !important;
                box-shadow: var(--shadow-card) !important;
                cursor: pointer !important;
                transition: all 0.18s ease !important;
            }
            .navbar .search-icon-btn:hover {
                border-color: var(--accent-primary) !important;
                background: var(--accent-soft) !important;
            }
            .navbar .search-icon-btn svg {
                stroke: var(--accent-primary) !important;
            }

            @media (max-width: 860px) {
                body.mcqs-search-open .navbar .nav-left,
                body.mcqs-search-open .navbar .nav-right {
                    opacity: 0 !important;
                    visibility: hidden !important;
                    pointer-events: none !important;
                }
                #searchWrapper.active {
                    position: fixed !important;
                    top: 0 !important;
                    left: 0 !important;
                    right: 0 !important;
                    width: 100vw !important;
                    height: 56px !important;
                    background: var(--bg-nav) !important;
                    padding: 8px 12px !important;
                    margin: 0 !important;
                    z-index: 99999 !important;
                    display: flex !important;
                    align-items: center !important;
                    border-bottom: 1px solid var(--border-strong) !important;
                    box-shadow: var(--shadow-dropdown) !important;
                }
                #searchWrapper.active .search-input-container {
                    width: 100% !important;
                    height: 40px !important;
                    background: var(--bg-inset) !important;
                    border: 1.5px solid var(--accent-primary) !important;
                    border-radius: 999px !important;
                    padding: 0 8px 0 14px !important;
                    display: flex !important;
                    align-items: center !important;
                    box-shadow: 0 0 12px var(--accent-glow) !important;
                }
                #searchWrapper.active #searchInput {
                    font-size: 14px !important;
                    color: var(--text-primary) !important;
                }
                #searchWrapper.active #searchSuggestions {
                    top: 56px !important;
                    left: 8px !important;
                    right: 8px !important;
                    width: calc(100vw - 16px) !important;
                    background: var(--bg-card) !important;
                    border: 1px solid var(--border-strong) !important;
                    box-shadow: var(--shadow-dropdown) !important;
                    border-radius: 14px !important;
                }
            }

            /* ==========================================
2. MODERNIZED QUIZ FOOTER COMMAND DECK (TOKENIZED DARK + LIGHT)
               ========================================== */
            .mcqs-quiz-command-deck {
                display: flex !important;
                flex-direction: column !important;
                gap: 10px !important;
                margin-top: 18px !important;
                padding-top: 14px !important;
                border-top: 1px solid var(--border-subtle) !important;
                width: 100% !important;
            }
            .mcqs-quiz-utility-row {
                display: grid !important;
                grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
                gap: 8px !important;
                width: 100% !important;
            }
            .mcqs-quiz-util-btn {
                height: 36px !important;
                border-radius: 10px !important;
                font-size: 11.5px !important;
                font-weight: 800 !important;
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                gap: 5px !important;
                cursor: pointer !important;
                padding: 0 8px !important;
                white-space: nowrap !important;
                transition: all 0.16s ease !important;
                font-family: inherit !important;
            }
            .mcqs-quiz-util-btn.util-save {
                background: var(--status-info-bg) !important;
                border: 1px solid var(--status-info-border) !important;
                color: var(--status-info) !important;
            }
            .mcqs-quiz-util-btn.util-doubt {
                background: var(--status-warning-bg) !important;
                border: 1px solid var(--status-warning-border) !important;
                color: var(--status-warning) !important;
            }
            .mcqs-quiz-util-btn.util-report {
                background: var(--status-danger-bg) !important;
                border: 1px solid var(--status-danger-border) !important;
                color: var(--status-danger) !important;
            }
            .mcqs-quiz-primary-nav-row {
                display: flex !important;
                gap: 9px !important;
                width: 100% !important;
                align-items: center !important;
            }
            .mcqs-quiz-nav-btn {
                flex: 1 1 0 !important;
                height: 44px !important;
                min-height: 44px !important;
                max-height: 44px !important;
                border-radius: 12px !important;
                font-size: 13px !important;
                font-weight: 900 !important;
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                gap: 6px !important;
                cursor: pointer !important;
                padding: 0 12px !important;
                white-space: nowrap !important;
                transition: transform 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease !important;
                font-family: inherit !important;
                margin: 0 !important;
            }
            .mcqs-quiz-nav-btn.nav-prev {
                background: var(--bg-inset) !important;
                border: 1.5px solid var(--border-strong) !important;
                color: var(--text-primary) !important;
                box-shadow: var(--shadow-card) !important;
            }
            .mcqs-quiz-nav-btn.nav-prev:disabled {
                background: var(--bg-elevated) !important;
                border: 1.5px solid var(--border-subtle) !important;
                color: var(--text-muted-soft) !important;
                opacity: 0.72 !important;
                cursor: not-allowed !important;
            }
            .mcqs-quiz-nav-btn.nav-next {
                background: var(--accent-primary) !important;
                border: none !important;
                color: var(--accent-on-primary) !important;
                box-shadow: 0 6px 18px var(--accent-glow) !important;
            }
            .mcqs-quiz-nav-btn.nav-submit {
                background: linear-gradient(135deg, #10b981 0%, #059669 100%) !important;
                border: none !important;
                color: #ffffff !important;
                box-shadow: 0 6px 18px rgba(16, 185, 129, 0.32) !important;
            }

            @media (min-width: 769px) {
                .mcqs-quiz-command-deck {
                    flex-direction: row !important;
                    justify-content: space-between !important;
                    align-items: center !important;
                }
                .mcqs-quiz-utility-row {
                    width: auto !important;
                    display: flex !important;
                    gap: 8px !important;
                }
                .mcqs-quiz-util-btn {
                    padding: 0 14px !important;
                    height: 40px !important;
                }
                .mcqs-quiz-primary-nav-row {
                    width: auto !important;
                    display: flex !important;
                    gap: 10px !important;
                }
                .mcqs-quiz-nav-btn {
                    padding: 0 18px !important;
                    height: 42px !important;
                    min-height: 42px !important;
                    max-height: 42px !important;
                }
            }

            /* ==========================================
               3. APP-ONLY FLOATING BOTTOM DOCK (STRICTLY HIDDEN ON MOBILE WEBSITE — FIXES IMAGE 3)
               ========================================== */
            body:not(.mcqs-is-installed-mobile-pwa) #mobileAppDock,
            html:not(.is-standalone-pwa) body:not(.mcqs-is-installed-mobile-pwa) #mobileAppDock {
                display: none !important;
                visibility: hidden !important;
                opacity: 0 !important;
                pointer-events: none !important;
            }

            @media (max-width: 860px) {
                body.mcqs-is-installed-mobile-pwa:not(.mcqs-quiz-screen-active):not(.hide-bottom-bar):not(.mcqs-any-modal-open) #mobileAppDock {
                    position: fixed !important;
                    bottom: max(4px, env(safe-area-inset-bottom)) !important;
                    left: 50% !important;
                    right: auto !important;
                    transform: translateX(-50%) !important;
                    width: calc(100vw - 52px) !important;
                    max-width: 336px !important;
                    margin: 0 !important;
                    height: 54px !important;
                    background: rgba(14, 19, 32, 0.96) !important;
                    backdrop-filter: blur(20px) !important;
                    -webkit-backdrop-filter: blur(20px) !important;
                    border: 1.5px solid rgba(253, 184, 19, 0.42) !important;
                    border-radius: 18px !important;
                    padding: 4px 6px !important;
                    display: flex !important;
                    align-items: center !important;
                    justify-content: space-around !important;
                    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.9), 0 0 18px rgba(253, 184, 19, 0.14) !important;
                    z-index: 9400 !important;
                }
                #mobileAppDock .app-tab {
                    flex: 1 !important;
                    display: flex !important;
                    flex-direction: column !important;
                    align-items: center !important;
                    justify-content: center !important;
                    gap: 2px !important;
                    cursor: pointer !important;
                    padding: 1px 0 !important;
                    color: #94a3b8 !important;
                    min-width: 0 !important;
                }
                #mobileAppDock .app-tab:not(.ai-tab-inner) .app-tab-icon {
                    width: 36px !important;
                    height: 22px !important;
                    padding: 0 !important;
                    margin: 0 !important;
                    border-radius: 999px !important;
                    display: flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                    background: transparent !important;
                    transition: all 0.2s ease !important;
                }
                #mobileAppDock .app-tab:not(.ai-tab-inner) .app-tab-icon svg {
                    width: 18px !important;
                    height: 18px !important;
                    min-width: 18px !important;
                    min-height: 18px !important;
                    display: block !important;
                    fill: #94a3b8 !important;
                    transition: fill 0.2s ease, transform 0.2s ease !important;
                }
                #mobileAppDock .app-tab.active:not(.ai-tab-inner) .app-tab-icon {
                    background: rgba(253, 184, 19, 0.2) !important;
                    border: 1px solid rgba(253, 184, 19, 0.45) !important;
                }
                #mobileAppDock .app-tab.active:not(.ai-tab-inner) .app-tab-icon svg {
                    fill: #fdb813 !important;
                    transform: scale(1.05) !important;
                }
                #mobileAppDock .app-tab .app-tab-label {
                    font-size: 9.5px !important;
                    font-weight: 700 !important;
                    color: #94a3b8 !important;
                    line-height: 1 !important;
                    white-space: nowrap !important;
                }
                #mobileAppDock .app-tab.active:not(.ai-tab-inner) .app-tab-label {
                    color: #fdb813 !important;
                    font-weight: 900 !important;
                }
                #mobileAppDock .app-tab.ai-tab-inner {
                    background: linear-gradient(135deg, #fdb813, #f59e0b) !important;
                    color: #000000 !important;
                    border-radius: 13px !important;
                    padding: 4px 10px !important;
                    margin: 0 3px !important;
                    flex: 0 0 auto !important;
                    box-shadow: 0 4px 14px rgba(253, 184, 19, 0.38) !important;
                }
                #mobileAppDock .app-tab.ai-tab-inner .app-tab-icon {
                    width: 19px !important;
                    height: 19px !important;
                    padding: 0 !important;
                    display: flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                }
                #mobileAppDock .app-tab.ai-tab-inner .app-tab-icon svg {
                    width: 17px !important;
                    height: 17px !important;
                    fill: #000000 !important;
                    display: block !important;
                }
                #mobileAppDock .app-tab.ai-tab-inner .app-tab-label {
                    color: #000000 !important;
                    font-weight: 900 !important;
                    font-size: 9.5px !important;
                }
            }

            /* ==========================================
               4. INSTALLED MOBILE APP STUDY WORKSPACE (WITH EQUAL-HEIGHT EXAM CARDS)
               ========================================== */
            body.mcqs-study-app-active {
                background-color: #080b12 !important;
            }
            body.mcqs-study-app-active .container {
                padding: 0 0 90px 0 !important;
                max-width: 100vw !important;
            }
            body.mcqs-study-app-active #breadcrumb-text {
                display: none !important;
            }

            .sa-carousel-section {
                padding: 12px 0 6px 0;
            }
            .sa-carousel-track {
                display: flex;
                align-items: stretch !important;
                gap: 12px;
                overflow-x: auto;
                scroll-snap-type: x mandatory;
                scroll-behavior: smooth;
                padding: 0 14px 8px 14px;
                scrollbar-width: none;
                -webkit-overflow-scrolling: touch;
            }
            .sa-carousel-track::-webkit-scrollbar { display: none; }
            .sa-exam-slide {
                flex: 0 0 90%;
                max-width: 90%;
                scroll-snap-align: center;
                user-select: none;
                display: flex !important;
                flex-direction: column !important;
                height: 232px !important;
            }
            .sa-exam-banner-card {
                position: relative;
                height: 232px !important;
                min-height: 232px !important;
                max-height: 232px !important;
                flex: 1 1 232px !important;
                border-radius: 20px;
                overflow: hidden;
                padding: 14px 15px !important;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                border: 1.5px solid var(--sa-border, rgba(253, 184, 19, 0.4));
                background: var(--sa-grad, linear-gradient(140deg, #1e1b4b, #090d16));
                box-shadow: 0 14px 34px rgba(0, 0, 0, 0.7);
                box-sizing: border-box !important;
            }
            .sa-banner-wave {
                position: absolute;
                left: 0;
                right: 0;
                bottom: 0;
                height: 80px;
                pointer-events: none;
                opacity: 0.75;
            }
            .sa-banner-orb {
                position: absolute;
                top: -30px;
                right: -25px;
                width: 130px;
                height: 130px;
                border-radius: 50%;
                background: var(--sa-orb, rgba(253, 184, 19, 0.25));
                filter: blur(24px);
                pointer-events: none;
            }
            .sa-uploaded-chips-wrap {
                position: relative;
                z-index: 2;
                display: grid !important;
                grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
                grid-auto-rows: 28px !important;
                gap: 6px !important;
                height: 96px !important;
                min-height: 96px !important;
                max-height: 96px !important;
                margin: 8px 0 !important;
                align-content: start !important;
                overflow: hidden !important;
            }
            .sa-uploaded-chip {
                background: rgba(9, 13, 22, 0.72);
                backdrop-filter: blur(8px);
                border: 1px solid rgba(255, 255, 255, 0.18);
                color: #f8fafc;
                width: 100% !important;
                height: 28px !important;
                padding: 0 9px !important;
                border-radius: 8px !important;
                font-size: 11px !important;
                font-weight: 700 !important;
                display: inline-flex !important;
                align-items: center !important;
                gap: 5px !important;
                white-space: nowrap !important;
                overflow: hidden !important;
                text-overflow: ellipsis !important;
                cursor: pointer;
                box-sizing: border-box !important;
            }
            .sa-uploaded-chip span:last-child {
                overflow: hidden !important;
                text-overflow: ellipsis !important;
                white-space: nowrap !important;
            }
            .sa-uploaded-chip:active {
                transform: scale(0.96);
            }
            .sa-carousel-dots {
                display: flex;
                justify-content: center;
                gap: 6px;
                margin-top: 4px;
            }
            .sa-carousel-dot {
                width: 6px;
                height: 6px;
                border-radius: 999px;
                background: rgba(255, 255, 255, 0.22);
                transition: all 0.25s ease;
            }
            .sa-carousel-dot.active {
                width: 20px;
                background: #fdb813;
            }

            .sa-section-block {
                margin-top: 16px;
                padding: 0 14px;
            }
            .sa-section-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                margin-bottom: 10px;
            }
            .sa-section-title {
                font-size: 16px;
                font-weight: 900;
                color: #ffffff;
                margin: 0;
                display: flex;
                align-items: center;
                gap: 7px;
            }
            .sa-cat-tabs-row {
                display: flex;
                gap: 6px;
                overflow-x: auto;
                padding-bottom: 10px;
                scrollbar-width: none;
                -webkit-overflow-scrolling: touch;
            }
            .sa-cat-tabs-row::-webkit-scrollbar { display: none; }
            .sa-cat-tab-btn {
                background: #121826;
                border: 1px solid rgba(255, 255, 255, 0.1);
                color: #94a3b8;
                padding: 6px 13px;
                border-radius: 999px;
                font-size: 12px;
                font-weight: 800;
                white-space: nowrap;
                cursor: pointer;
                flex-shrink: 0;
                transition: 0.18s;
            }
            .sa-cat-tab-btn.active {
                background: rgba(253, 184, 19, 0.18);
                border-color: #fdb813;
                color: #fdb813;
            }

            .sa-modules-Redesign-track {
                display: flex;
                gap: 12px;
                overflow-x: auto;
                scroll-snap-type: x mandatory;
                padding-bottom: 6px;
                scrollbar-width: none;
                -webkit-overflow-scrolling: touch;
            }
            .sa-modules-Redesign-track::-webkit-scrollbar { display: none; }
            .sa-module-column {
                flex: 0 0 88%;
                max-width: 88%;
                scroll-snap-align: start;
                display: flex;
                flex-direction: column;
                gap: 10px;
            }
            .sa-module-column-single {
                flex: 0 0 100%;
                max-width: 100%;
            }
            .sa-study-row-card {
                background: linear-gradient(145deg, #131929, #0c101c);
                border: 1px solid rgba(255, 255, 255, 0.09);
                border-left: 4px solid var(--mod-color, #fdb813);
                border-radius: 14px;
                padding: 11px 12px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 11px;
                cursor: pointer;
                box-shadow: 0 6px 18px rgba(0, 0, 0, 0.4);
            }
            .sa-study-row-icon {
                width: 46px;
                height: 46px;
                border-radius: 12px;
                background: var(--mod-bg, rgba(253, 184, 19, 0.15));
                border: 1px solid var(--mod-border, rgba(253, 184, 19, 0.4));
                color: var(--mod-color, #fdb813);
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 22px;
                flex-shrink: 0;
            }

            .sa-feature-full-card {
                background: linear-gradient(155deg, #131a2c 0%, #0b0f1a 100%);
                border: 1.5px solid rgba(255, 255, 255, 0.11);
                border-radius: 18px;
                padding: 16px;
                margin-bottom: 14px;
                box-shadow: 0 12px 30px rgba(0, 0, 0, 0.55);
            }

            .sa-quick-horiz-track {
                display: flex;
                gap: 10px;
                overflow-x: auto;
                scroll-snap-type: x mandatory;
                padding-bottom: 6px;
                scrollbar-width: none;
                -webkit-overflow-scrolling: touch;
            }
            .sa-quick-horiz-track::-webkit-scrollbar { display: none; }
            .sa-quick-card {
                flex: 0 0 72%;
                max-width: 72%;
                scroll-snap-align: start;
                background: linear-gradient(145deg, #13192a, #0b0f19);
                border: 1px solid rgba(255, 255, 255, 0.1);
                border-radius: 14px;
                padding: 12px 13px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                cursor: pointer;
                box-shadow: 0 6px 18px rgba(0, 0, 0, 0.4);
            }
            .sa-quick-card-single {
                flex: 0 0 100%;
                max-width: 100%;
            }

            /* 5. COMPACT LIVE-SIMULATION ANALYTICS DASHBOARD STYLES */
            .ad-compact-shell {
                display: flex;
                flex-direction: column;
                gap: 12px;
                max-width: 1100px;
                margin: 0 auto;
            }
            .ad-top-bar {
                background: var(--bg-card);
                border: 1px solid var(--border-subtle);
                border-radius: 16px;
                padding: 13px 15px;
                box-shadow: var(--shadow-card);
            }
            .ad-telemetry-hero {
                display: grid;
                grid-template-columns: auto 1fr;
                gap: 14px;
                align-items: center;
                background: var(--bg-card);
                border: 1px solid var(--border-subtle);
                border-radius: 16px;
                padding: 14px;
                box-shadow: var(--shadow-card);
            }
            .ad-ring-box {
                position: relative;
                width: 96px;
                height: 96px;
                display: flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            .ad-kpi-quad-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 8px;
                width: 100%;
            }
            .ad-kpi-mini-pill {
                background: var(--bg-elevated);
                border: 1px solid var(--border-subtle);
                border-radius: 11px;
                padding: 8px 10px;
                display: flex;
                flex-direction: column;
                justify-content: center;
                min-width: 0;
            }
            .ad-sim-card {
                background: var(--bg-card);
                border: 1.5px solid var(--accent-border);
                border-radius: 16px;
                padding: 14px;
                box-shadow: var(--shadow-card);
            }
            .ad-split-row {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 12px;
            }
            @media (max-width: 680px) {
                .ad-split-row { grid-template-columns: 1fr; }
            }
            @media (max-width: 380px) {
                .ad-telemetry-hero { grid-template-columns: 1fr; justify-items: center; }
            }

            /* 6. PC-ONLY QUIZ BACK BUTTON & EXIT CONFIRMATION POPUP */
            .mcqs-pc-only-quiz-back-wrap {
                display: flex;
                align-items: center;
                margin-bottom: 12px;
            }
            .mcqs-pc-only-quiz-back-btn {
                background: var(--bg-card);
                color: var(--accent-primary);
                border: 1.5px solid var(--accent-border);
                padding: 8px 16px;
                border-radius: 999px;
                font-size: 13px;
                font-weight: 800;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                gap: 7px;
                box-shadow: var(--shadow-card);
                transition: all 0.18s ease;
                font-family: inherit;
            }
            .mcqs-pc-only-quiz-back-btn:hover {
                background: var(--accent-primary);
                color: var(--accent-on-primary);
                transform: translateX(-2px);
            }
            @media (max-width: 860px) {
                .mcqs-pc-only-quiz-back-wrap { display: none !important; }
            }

            .mcqs-exit-confirm-overlay {
                position: fixed;
                inset: 0;
                background: var(--bg-overlay);
                backdrop-filter: blur(10px);
                -webkit-backdrop-filter: blur(10px);
                z-index: 999999;
                display: none;
                align-items: center;
                justify-content: center;
                padding: 18px;
            }
            .mcqs-exit-confirm-card {
                width: 100%;
                max-width: 380px;
                background: var(--bg-card);
                border: 1.5px solid var(--accent-border);
                border-radius: 18px;
                padding: 24px 20px;
                text-align: center;
                box-shadow: var(--shadow-dropdown);
                color: var(--text-primary);
            }
            .mcqs-exit-confirm-icon { font-size: 36px; margin-bottom: 8px; }
            .mcqs-exit-confirm-title { margin: 0 0 8px 0; font-size: 19px; font-weight: 900; color: var(--text-primary); }
            .mcqs-exit-confirm-desc { margin: 0 0 20px 0; font-size: 13px; color: var(--text-secondary); line-height: 1.55; }
            .mcqs-exit-confirm-actions { display: flex; gap: 10px; }
            .mcqs-exit-btn-cancel {
                flex: 1;
                padding: 11px 14px;
                border-radius: 11px;
                border: 1px solid var(--border-strong);
                background: var(--bg-inset);
                color: var(--text-primary);
                font-size: 13px;
                font-weight: 800;
                cursor: pointer;
                font-family: inherit;
            }
            .mcqs-exit-btn-confirm {
                flex: 1;
                padding: 11px 14px;
                border-radius: 11px;
                border: none;
                background: linear-gradient(135deg, #ef4444, #dc2626);
                color: #ffffff;
                font-size: 13px;
                font-weight: 900;
                cursor: pointer;
                box-shadow: 0 6px 18px rgba(239, 68, 68, 0.35);
                font-family: inherit;
            }

            /* 7. 1-LINE SLIDING QUESTION PALETTE (TOKENIZED) */
            .mcqs-palette-shell {
                background: var(--bg-elevated);
                border: 1px solid var(--border-subtle);
                border-radius: 12px;
                padding: 10px 12px;
                margin-bottom: 16px;
                box-sizing: border-box;
                width: 100%;
            }
            .mcqs-palette-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 8px;
                margin-bottom: 8px;
            }
            .mcqs-palette-meta { display: flex; align-items: center; gap: 8px; min-width: 0; }
            .mcqs-palette-label { font-size: 11px; font-weight: 800; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.5px; }
            .mcqs-palette-pill {
                font-size: 10.5px;
                font-weight: 800;
                color: var(--status-success);
                background: var(--status-success-bg);
                border: 1px solid var(--status-success-border);
                padding: 2px 8px;
                border-radius: 999px;
                white-space: nowrap;
            }
            .mcqs-palette-toggle-btn {
                background: var(--accent-soft);
                color: var(--accent-primary);
                border: 1px solid var(--accent-border);
                border-radius: 999px;
                padding: 4px 11px;
                font-size: 11px;
                font-weight: 800;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                gap: 5px;
                white-space: nowrap;
                transition: all 0.16s ease;
                font-family: inherit;
            }
            .mcqs-palette-toggle-btn:hover {
                background: var(--accent-primary);
                color: var(--accent-on-primary);
            }

            .mcqs-palette-shell:not(.is-expanded) .question-palette {
                display: flex !important;
                flex-wrap: nowrap !important;
                align-items: center !important;
                gap: 7px !important;
                overflow-x: auto !important;
                overflow-y: hidden !important;
                background: transparent !important;
                border: none !important;
                padding: 2px 2px 4px 2px !important;
                margin: 0 !important;
                -webkit-overflow-scrolling: touch !important;
                touch-action: pan-x !important;
                scrollbar-width: none !important;
            }
            .mcqs-palette-shell:not(.is-expanded) .question-palette::-webkit-scrollbar { display: none !important; }
            .mcqs-palette-shell .question-palette button {
                flex: 0 0 34px !important;
                width: 34px !important;
                height: 34px !important;
                min-width: 34px !important;
                border-radius: 8px !important;
                font-size: 12px !important;
                font-weight: 800 !important;
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                padding: 0 !important;
                transition: transform 0.14s ease !important;
            }
            .mcqs-palette-shell.is-expanded .question-palette {
                display: flex !important;
                flex-wrap: wrap !important;
                gap: 7px !important;
                max-height: 220px !important;
                overflow-y: auto !important;
                overflow-x: hidden !important;
                background: transparent !important;
                border: none !important;
                padding: 4px 2px !important;
                margin: 0 !important;
            }

            .mcqs-palette-pc-slider-wrap {
                display: none;
                align-items: center;
                gap: 8px;
                margin-top: 8px;
                padding-top: 7px;
                border-top: 1px solid var(--border-subtle);
            }
            .mcqs-slider-step-btn {
                width: 24px;
                height: 24px;
                border-radius: 6px;
                background: var(--bg-inset);
                border: 1px solid var(--border-strong);
                color: var(--text-secondary);
                font-size: 11px;
                font-weight: 800;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            .mcqs-slider-step-btn:hover { border-color: var(--accent-primary); color: var(--accent-primary); }
            .mcqs-palette-pc-slider {
                -webkit-appearance: none;
                appearance: none;
                flex: 1;
                height: 6px;
                background: var(--bg-track);
                border-radius: 999px;
                outline: none;
                cursor: pointer;
                margin: 0;
                padding: 0;
                border: none !important;
            }
            .mcqs-palette-pc-slider::-webkit-slider-thumb {
                -webkit-appearance: none;
                appearance: none;
                width: 34px;
                height: 12px;
                border-radius: 999px;
                background: var(--accent-primary);
                cursor: grab;
                box-shadow: 0 0 10px var(--accent-glow);
            }
            .mcqs-palette-pc-slider::-moz-range-thumb {
                width: 34px;
                height: 12px;
                border: none;
                border-radius: 999px;
                background: var(--accent-primary);
                cursor: grab;
                box-shadow: 0 0 10px var(--accent-glow);
            }
            @media (max-width: 860px) {
                .mcqs-palette-pc-slider-wrap { display: none !important; }
            }

            /* 8. LOCK BOTTOM DOCK & ASK AI TAB AT 100% BRIGHTNESS OUTSIDE ACTIVE QUIZ */
            body:not(.mcqs-quiz-screen-active) #mobileAppDock { opacity: 1 !important; }
            body:not(.mcqs-quiz-screen-active) #mobileAppDock .app-tab.ai-tab-inner {
                opacity: 1 !important;
                pointer-events: auto !important;
                filter: none !important;
                background: linear-gradient(135deg, #fdb813, #f59e0b) !important;
            }
            body:not(.mcqs-quiz-screen-active) #mobileAppDock .app-tab.ai-tab-inner .app-tab-icon svg { fill: #000000 !important; }
            body:not(.mcqs-quiz-screen-active) #mobileAppDock .app-tab.ai-tab-inner .app-tab-label { color: #000000 !important; }

            /* 9. MOBILE TOP CLEARANCE & TOKENIZED CARD VISIBILITY */
            @media (max-width: 860px) {
                html body:not(.mcqs-quiz-screen-active),
                html.is-standalone-pwa body:not(.mcqs-quiz-screen-active) {
                    padding-top: calc(56px + env(safe-area-inset-top, 0px)) !important;
                }
                html body:not(.mcqs-quiz-screen-active):not(.mcqs-study-app-active) .container,
                html.is-standalone-pwa body:not(.mcqs-quiz-screen-active):not(.mcqs-study-app-active) .container {
                    padding: 16px 14px 108px 14px !important;
                }
                html body.mcqs-study-app-active:not(.mcqs-quiz-screen-active) .container {
                    padding: 6px 0 96px 0 !important;
                }
                html body.mcqs-quiz-screen-active .container {
                    padding: 14px 12px 40px 12px !important;
                }
                html body #dynamic-content .card,
                html.is-standalone-pwa body #dynamic-content .card {
                    background: var(--bg-card) !important;
                    border: 1px solid var(--border-subtle) !important;
                    border-radius: 16px !important;
                    padding: 20px 16px !important;
                    margin-top: 4px !important;
                    margin-bottom: 16px !important;
                    box-shadow: var(--shadow-card) !important;
                }
                html body #dynamic-content .card .section-title,
                html.is-standalone-pwa body #dynamic-content .card .section-title {
                    color: var(--text-primary) !important;
                    font-size: 18px !important;
                    font-weight: 900 !important;
                    line-height: 1.3 !important;
                    margin-top: 0 !important;
                    margin-bottom: 12px !important;
                    margin-left: 0 !important;
                }
            }
        `;
        document.head.appendChild(st);
    }

    function upgradeNavbarSearchButtonLogo() {
        const searchBtn = document.querySelector('.navbar .search-icon-btn');
        if (!searchBtn || searchBtn.dataset.modernSvgApplied) return;
        searchBtn.dataset.modernSvgApplied = 'true';
        searchBtn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fdb813" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <span class="hide-on-mobile" style="font-size:12.5px; font-weight:800; color:#f8fafc;">Search</span>
        `;
    }

    function repairAndEnhanceMobileAppDock() {
        const dock = document.getElementById('mobileAppDock');
        if (!dock) return;
        const tabs = dock.querySelectorAll('.app-tab');
        const svgPaths = [
            'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
            'M19 5h-2V3H7v2H5c-1.1 0-2 .9-2 2v1c0 2.55 1.92 4.63 4.39 4.94A5.01 5.01 0 0011 15.9V19H7v2h10v-2h-4v-3.1a5.01 5.01 0 003.61-2.96C19.08 12.63 21 10.55 21 8V7c0-1.1-.9-2-2-2zM7 10.82C5.84 10.4 5 9.3 5 8V7h2v3.82zM19 8c0 1.3-.84 2.4-2 2.82V7h2v1z',
            'M19 9l1.25-2.75L23 5l-2.75-1.25L19 1l-1.25 2.75L15 5l2.75 1.25L19 9zm-7.5.5L9 4 6.5 9.5 1 12l5.5 2.5L9 20l2.5-5.5L17 12l-5.5-2.5zM19 15l-1.25 2.75L15 19l2.75 1.25L19 23l1.25-2.75L23 19l-2.75-1.25L19 15z',
            'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z',
            'M17 3H7c-1.1 0-1.99.9-1.99 2L5 21l7-3 7 3V5c0-1.1-.9-2-2-2z'
        ];
        const tabLabels = ['Home', 'Ranks', 'Ask AI', 'Stats', 'Saved'];

        tabs.forEach((tab, idx) => {
            let iconBox = tab.querySelector('.app-tab-icon');
            if (!iconBox) {
                iconBox = document.createElement('div');
                iconBox.className = 'app-tab-icon';
                tab.prepend(iconBox);
            }
            if (!iconBox.querySelector('svg') && svgPaths[idx]) {
                iconBox.innerHTML = `<svg viewBox="0 0 24 24"><path d="${svgPaths[idx]}"/></svg>`;
            }
            const lbl = tab.querySelector('.app-tab-label');
            if (lbl && tabLabels[idx]) {
                if (idx === 4 && Array.isArray(userBookmarks) && userBookmarks.length > 0) {
                    lbl.innerText = `Saved (${userBookmarks.length})`;
                } else {
                    lbl.innerText = tabLabels[idx];
                }
            }
        });
    }

    // ==========================================
    // STATE & ADMIN-PANEL DATA READERS
    // ==========================================
    var saState = {
        selectedCategory: 'ALL',
        activeSlideIdx: 0,
        carouselTimer: null,
        isTouchingCarousel: false,
        blitzExam: '',
        blitzBestScore: Number(localStorage.getItem('mcqs_app_blitz_best_v1') || 0),
        blitzBestAcc: Number(localStorage.getItem('mcqs_app_blitz_best_acc_v1') || 0),
        analyticsSimMode: 'CURRENT',
        analyticsSimQuestions: 50,
        lastAnalyticsData: null,
        lastAnalyticsCategory: '',
        lastAnalyticsScheme: null
    };

    function getActiveExamCategoriesFromAdmin() {
        const deletedSet = new Set((typeof topicOverrides !== 'undefined' && topicOverrides && topicOverrides.deletedPaths) || []);
        const keys = new Set(Object.keys(typeof appData !== 'undefined' ? appData : {}));
        if (typeof customTopicTypes !== 'undefined') {
            Object.keys(customTopicTypes).forEach(dbKey => {
                if (deletedSet.has(dbKey)) return;
                const root = dbKey.split(' > ')[0];
                if (root && !deletedSet.has(root)) keys.add(root);
            });
        }
        return Array.from(keys).filter(k => k && k !== 'Daily Quiz Challenge' && !deletedSet.has(k));
    }

    function getDirectChildKeysFromAdmin(pathArr) {
        const deletedSet = new Set((typeof topicOverrides !== 'undefined' && topicOverrides && topicOverrides.deletedPaths) || []);
        const fullPrefix = pathArr.join(' > ');
        let currNode = typeof appData !== 'undefined' ? appData : {};
        for (let seg of pathArr) {
            if (currNode && typeof currNode === 'object' && currNode[seg] !== undefined) {
                currNode = currNode[seg];
            } else {
                currNode = null;
                break;
            }
        }
        const childSet = new Set();
        if (currNode && typeof currNode === 'object' && !Array.isArray(currNode)) {
            Object.keys(currNode).forEach(k => {
                const candidateFull = fullPrefix ? `${fullPrefix} > ${k}` : k;
                if (!deletedSet.has(candidateFull)) childSet.add(k);
            });
        }
        if (typeof customTopicTypes !== 'undefined') {
            const prefixWithArrow = fullPrefix ? (fullPrefix + ' > ') : '';
            Object.keys(customTopicTypes).forEach(dbKey => {
                if (deletedSet.has(dbKey)) return;
                if (!fullPrefix) {
                    const rootSeg = dbKey.split(' > ')[0];
                    if (rootSeg && !deletedSet.has(rootSeg)) childSet.add(rootSeg);
                } else if (dbKey.startsWith(prefixWithArrow)) {
                    const nextSeg = dbKey.slice(prefixWithArrow.length).split(' > ')[0];
                    const nextFull = `${fullPrefix} > ${nextSeg}`;
                    if (nextSeg && !deletedSet.has(nextFull)) childSet.add(nextSeg);
                }
            });
        }
        const difficultyOrder = ['Easy', 'Medium', 'Hard', 'Mixed'];
        return Array.from(childSet).sort((a, b) => {
            const cA = cleanRawTopicLabel(a);
            const cB = cleanRawTopicLabel(b);
            const iA = difficultyOrder.indexOf(cA);
            const iB = difficultyOrder.indexOf(cB);
            if (iA !== -1 && iB !== -1) return iA - iB;
            if (iA !== -1) return -1;
            if (iB !== -1) return 1;
            return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
        });
    }

function getStudentProgressSummaryForApp(examPrefix = '') {
        try {
            const uid = (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) ? currentUser.uid : 'guest';
            const localMap = JSON.parse(localStorage.getItem(`mcqsprep_topic_progress_v2_${uid}`) || '{}');
            const corrSet = new Set();
            const wrongSet = new Set();
            const skipSet = new Set();
            let lastActivePath = '';
            let lastActiveTime = 0;
            let lastActiveAnswered = 0;

            Object.keys(localMap).forEach(pathKey => {
                const rec = localMap[pathKey] || {};
                const isResumableTopic = pathKey &&
                    !pathKey.includes('Custom Practice') &&
                    !pathKey.includes('Mistake Clinic') &&
                    !pathKey.includes('Skipped Recovery') &&
                    !pathKey.includes('Rapid Sprint') &&
                    pathKey !== 'Daily Quiz Challenge';

                if (isResumableTopic && rec.inProgress && rec.inProgress.userAnswers) {
                    const ansCount = Object.keys(rec.inProgress.userAnswers).length;
                    if (ansCount > 0 && (rec.inProgress.updatedAt || 0) > lastActiveTime) {
                        lastActiveTime = rec.inProgress.updatedAt || 0;
                        lastActivePath = pathKey;
                        lastActiveAnswered = ansCount;
                    }
                }
                if (examPrefix && !pathKey.startsWith(examPrefix)) return;
                (rec.correctIds || []).forEach(id => corrSet.add(id));
                (rec.wrongIds || []).forEach(id => { if (!corrSet.has(id)) wrongSet.add(id); });
                (rec.skippedIds || []).forEach(id => { if (!corrSet.has(id) && !wrongSet.has(id)) skipSet.add(id); });
            });

            const solved = corrSet.size + wrongSet.size;
            const acc = solved > 0 ? Math.round((corrSet.size / solved) * 100) : 0;
            return {
                solved,
                correct: corrSet.size,
                wrong: wrongSet.size,
                skipped: skipSet.size,
                wrongIds: Array.from(wrongSet),
                skippedIds: Array.from(skipSet),
                acc,
                lastActivePath,
                lastActiveAnswered
            };
        } catch (e) {
            return { solved: 0, correct: 0, wrong: 0, skipped: 0, wrongIds: [], skippedIds: [], acc: 0, lastActivePath: '', lastActiveAnswered: 0 };
        }
    }

    // Installed Mobile App: 1-Tap Resume Last Unfinished Chapter
    window.saResumeLastActiveChapter = function(encodedJsonArr) {
        try {
            const arr = JSON.parse(decodeURIComponent(encodedJsonArr));
            if (!Array.isArray(arr) || arr.length === 0) return;
            currentPath = arr;
            document.body.classList.add('hide-ai-btn');
            document.body.classList.add('hide-bottom-bar');
            window.location.hash = '#/quiz';
        } catch (e) {}
    };

    // Installed Mobile App: Interactive Custom Mock Builder (Updates in-place without resetting carousel)
    window.saSetAppMockOption = function(field, val) {
        if (field === 'exam') saState.mockExam = val;
        else if (field === 'diff') saState.mockDiff = val;
        else if (field === 'limit') saState.mockLimit = Number(val) || 45;
        renderSaAppCustomMockCard();
    };

    window.saLaunchAppCustomMock = function() {
        const exams = getActiveExamCategoriesFromAdmin();
        const excludedSet = new Set((window.customPracticeConfig && Array.isArray(window.customPracticeConfig.excludedExams)) ? window.customPracticeConfig.excludedExams : []);
        const validExams = exams.filter(k => !excludedSet.has(k));
        const chosenExam = saState.mockExam || validExams[0] || exams[0] || '';
        if (!chosenExam) {
            forceCwStep1();
            return;
        }
        cwPath = chosenExam;
        cwDiff = saState.mockDiff || 'Mixed';
        cwLimit = Number(saState.mockLimit) || 45;
        cwSelectedSubjects = [];
        cwSelectedChapters = [];
        document.body.classList.add('hide-ai-btn');
        document.body.classList.add('hide-bottom-bar');
        window.location.hash = '#/custom-setup';
        setTimeout(() => {
            if (typeof cwStep2 === 'function') {
                cwStep2();
                const diffEl = document.getElementById('cwDiffSelect');
                if (diffEl) diffEl.value = cwDiff;
                const numEl = document.getElementById('cwNum');
                if (numEl) numEl.value = String(cwLimit);
                if (typeof cwValidateLimit === 'function') cwValidateLimit();
            }
        }, 60);
    };

    function renderSaAppCustomMockCard() {
        const mount = document.getElementById('saAppCustomMockMount');
        if (!mount) return;

        const allExams = getActiveExamCategoriesFromAdmin();
        const excludedSet = new Set((window.customPracticeConfig && Array.isArray(window.customPracticeConfig.excludedExams)) ? window.customPracticeConfig.excludedExams : []);
        const validExams = allExams.filter(k => !excludedSet.has(k));
        const examList = validExams.length ? validExams : allExams;

        if (!saState.mockExam || !examList.includes(saState.mockExam)) {
            saState.mockExam = examList[0] || 'NEET';
        }
        if (!saState.mockDiff) saState.mockDiff = 'Mixed';
        if (!saState.mockLimit) saState.mockLimit = 45;

        const examPills = examList.map(ex => {
            const clean = formatCleanTopicTitle(ex);
            const active = saState.mockExam === ex;
            const safe = ex.replace(/'/g, "\\'");
            return `<button type="button" onclick="saSetAppMockOption('exam', '${safe}')" style="background:${active ? '#fdb813' : '#0b0f19'}; color:${active ? '#000' : '#cbd5e1'}; border:1px solid ${active ? '#fdb813' : 'rgba(255,255,255,0.14)'}; padding:5px 11px; border-radius:8px; font-size:11.5px; font-weight:800; cursor:pointer;">${clean}</button>`;
        }).join('');

        const diffPills = [
            { id: 'Mixed', lbl: '⚡ Mixed' },
            { id: 'Easy', lbl: '🟢 Easy' },
            { id: 'Medium', lbl: '🟡 Med' },
            { id: 'Hard', lbl: '🔴 Hard' }
        ].map(d => {
            const active = saState.mockDiff === d.id;
            return `<button type="button" onclick="saSetAppMockOption('diff', '${d.id}')" style="flex:1; background:${active ? 'rgba(56,189,248,0.2)' : '#0b0f19'}; color:${active ? '#38bdf8' : '#cbd5e1'}; border:1px solid ${active ? '#38bdf8' : 'rgba(255,255,255,0.12)'}; padding:6px 4px; border-radius:8px; font-size:11px; font-weight:800; cursor:pointer; white-space:nowrap;">${d.lbl}</button>`;
        }).join('');

        const countPills = [25, 45, 90, 180, 250].map(n => {
            const active = Number(saState.mockLimit) === n;
            return `<button type="button" onclick="saSetAppMockOption('limit', ${n})" style="flex:1; background:${active ? '#fdb813' : '#0b0f19'}; color:${active ? '#000' : '#cbd5e1'}; border:1px solid ${active ? '#fdb813' : 'rgba(255,255,255,0.12)'}; padding:6px 4px; border-radius:8px; font-size:11.5px; font-weight:900; cursor:pointer;">${n}</button>`;
        }).join('');

        mount.innerHTML = `
            <div class="sa-feature-full-card" style="border-color:rgba(253,184,19,0.42);">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
                    <span style="background:rgba(253,184,19,0.18); color:#fdb813; border:1px solid rgba(253,184,19,0.45); padding:3px 9px; border-radius:999px; font-size:10px; font-weight:900;">🎯 CUSTOM MOCK BUILDER</span>
                    <span style="font-size:10.5px; font-weight:800; color:#94a3b8;">20–250 MCQs</span>
                </div>

                <h3 style="margin:0 0 4px 0; font-size:16.5px; font-weight:900; color:#ffffff;">Build Your Own Mock Test</h3>
                <p style="margin:0 0 11px 0; font-size:12px; color:#94a3b8; line-height:1.4;">Mix multiple subjects &amp; chapters with your chosen exam, difficulty, and question count.</p>

                <div style="display:flex; flex-direction:column; gap:9px; margin-bottom:13px;">
                    <div>
                        <div style="font-size:10px; font-weight:800; color:#94a3b8; text-transform:uppercase; margin-bottom:5px;">1. Target Exam</div>
                        <div style="display:flex; gap:6px; flex-wrap:wrap;">${examPills}</div>
                    </div>
                    <div>
                        <div style="font-size:10px; font-weight:800; color:#94a3b8; text-transform:uppercase; margin-bottom:5px;">2. Difficulty</div>
                        <div style="display:flex; gap:6px;">${diffPills}</div>
                    </div>
                    <div>
                        <div style="font-size:10px; font-weight:800; color:#94a3b8; text-transform:uppercase; margin-bottom:5px;">3. Number of Questions</div>
                        <div style="display:flex; gap:6px;">${countPills}</div>
                    </div>
                </div>

                <button type="button" onclick="saLaunchAppCustomMock()" style="width:100%; background:linear-gradient(135deg, #fdb813, #f59e0b); color:#000; border:none; padding:11px 14px; border-radius:12px; font-size:13px; font-weight:900; cursor:pointer; box-shadow:0 6px 18px rgba(253,184,19,0.28);">
                    Select Chapters &amp; Launch (${saState.mockLimit} MCQs) &rarr;
                </button>
            </div>
        `;
    }

    // Installed Mobile App: Strict Mistake & Skipped Recovery Launcher (No silent unrelated sprint, zero #/quiz race)
    window.saLaunchMobileClinicMode = async function(mode) {
        const prog = getStudentProgressSummaryForApp('');
        const targetIds = mode === 'WRONG' ? prog.wrongIds : prog.skippedIds;

        if (!targetIds || targetIds.length === 0) {
            if (mode === 'WRONG') {
                showNotification('✅ 0 pending Wrong MCQs! Submit any quiz to track mistakes here.');
            } else {
                showNotification('✅ 0 Skipped MCQs waiting right now!');
            }
            return;
        }

        if (typeof db === 'undefined') return;
        showNotification(`⏳ Loading ${Math.min(30, targetIds.length)} ${mode === 'WRONG' ? 'Wrong' : 'Skipped'} MCQs...`);

        try {
            const sliceIds = targetIds.slice(0, 30);
            const questionsToLaunch = [];
            for (let i = 0; i < sliceIds.length; i += 10) {
                const chunk = sliceIds.slice(i, i + 10);
                const snap = await db.collection('content').where(firebase.firestore.FieldPath.documentId(), 'in', chunk).get();
                snap.forEach(doc => {
                    const d = doc.data();
                    if (!d.type || d.type === 'mcq') questionsToLaunch.push({ id: doc.id, ...d });
                });
            }

            if (questionsToLaunch.length === 0) {
                showNotification('⚠️ Those saved questions are no longer in the question bank.');
                return;
            }

            currentQuestions = questionsToLaunch;
            currentQuizPath = mode === 'WRONG' ? 'Mistake Clinic > Wrong MCQs' : 'Mistake Clinic > Skipped Recovery';
            currentIndex = 0;
            userAnswers = {};
            timeSpent = {};

            document.body.classList.add('hide-ai-btn');
            document.body.classList.add('hide-bottom-bar');
            document.body.classList.add('mcqs-quiz-screen-active');
            document.body.classList.remove('mcqs-study-app-active');

            if (typeof renderQuizInterface === 'function') renderQuizInterface();
            if (typeof startQuestionTimer === 'function') startQuestionTimer();
        } catch (err) {
            showNotification('❌ Could not load clinic questions: ' + err.message);
        }
    };

    // ==========================================
    // COMPACT, 100% TRUE-DATA ANALYTICS COMMAND CENTER
    // ==========================================
    function buildPrecisionSvgTrajectoryHtml(trendArr) {
        const pts = (Array.isArray(trendArr) && trendArr.length > 0) ? trendArr.slice(-10) : [100];
        const displayPts = pts.length === 1 ? [pts[0], pts[0]] : pts;

        const svgW = 330;
        const svgH = 118;
        const padLeft = 36;
        const padRight = 16;
        const padTop = 14;
        const padBottom = 22;
        const plotW = svgW - padLeft - padRight;
        const plotH = svgH - padTop - padBottom;

        const coords = displayPts.map((val, idx) => {
            const clamped = Math.min(100, Math.max(0, Number(val) || 0));
            const x = padLeft + (idx / Math.max(1, displayPts.length - 1)) * plotW;
            const y = padTop + (1 - clamped / 100) * plotH;
            return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), val: Math.round(clamped), idx };
        });

        let pathD = `M ${coords[0].x} ${coords[0].y}`;
        for (let i = 0; i < coords.length - 1; i++) {
            const p0 = coords[i];
            const p1 = coords[i + 1];
            const midX = ((p0.x + p1.x) / 2).toFixed(1);
            pathD += ` C ${midX} ${p0.y}, ${midX} ${p1.y}, ${p1.x} ${p1.y}`;
        }
        const areaD = `${pathD} L ${coords[coords.length - 1].x} ${padTop + plotH} L ${coords[0].x} ${padTop + plotH} Z`;

        const gridLinesHtml = [100, 75, 50, 25, 0].map(gVal => {
            const gy = (padTop + (1 - gVal / 100) * plotH).toFixed(1);
            return `
                <line x1="${padLeft}" y1="${gy}" x2="${svgW - padRight}" y2="${gy}" stroke="var(--border-subtle)" stroke-dasharray="3 3" stroke-width="1"/>
                <text x="${padLeft - 7}" y="${Number(gy) + 3.5}" text-anchor="end" fill="var(--text-muted-soft)" font-size="9.5" font-weight="700">${gVal}%</text>
            `;
        }).join('');

        const dotsHtml = coords.map((c, i) => {
            const isFirst = i === 0;
            const isLast = i === coords.length - 1;
            const showLabel = isFirst || isLast || (pts.length > 2 && i === Math.floor(coords.length / 2));
            return `
                <circle cx="${c.x}" cy="${c.y}" r="${isLast ? 4.5 : 3.5}" fill="${isLast ? 'var(--status-success)' : 'var(--accent-primary)'}" stroke="var(--bg-card)" stroke-width="1.8"/>
                ${showLabel ? `<text x="${c.x}" y="${svgH - 4}" text-anchor="${isFirst ? 'start' : (isLast ? 'end' : 'middle')}" fill="${isLast ? 'var(--status-success)' : 'var(--text-secondary)'}" font-size="9" font-weight="800">${pts.length === 1 ? (isLast ? `Quiz 1 (${c.val}%)` : '') : `T${i + 1} (${c.val}%)`}</text>` : ''}
            `;
        }).join('');

        return `
            <svg viewBox="0 0 ${svgW} ${svgH}" style="width:100%; height:118px; display:block; overflow:visible;">
                <defs>
                    <linearGradient id="adTrajAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#10b981" stop-opacity="0.32"/>
                        <stop offset="100%" stop-color="#10b981" stop-opacity="0.0"/>
                    </linearGradient>
                </defs>
                ${gridLinesHtml}
                <path d="${areaD}" fill="url(#adTrajAreaGrad)"/>
                <path d="${pathD}" fill="none" stroke="var(--accent-primary)" stroke-width="2.6" stroke-linecap="round"/>
                ${dotsHtml}
            </svg>
        `;
    }

    window.setAnalyticsLiveSimOption = function(mode, qCount) {
        if (mode) saState.analyticsSimMode = mode;
        if (qCount) saState.analyticsSimQuestions = Number(qCount);
        renderAnalyticsLiveSimulatorBox();
    };

    function renderAnalyticsLiveSimulatorBox() {
        const mount = document.getElementById('adLiveSimulatorMount');
        if (!mount || !saState.lastAnalyticsData || !saState.lastAnalyticsScheme) return;

        const st = saState.lastAnalyticsData;
        const scheme = saState.lastAnalyticsScheme;
        const catClean = formatCleanTopicTitle(saState.lastAnalyticsCategory || 'Exam');
        const qTotal = saState.analyticsSimQuestions || scheme.defaultPaper;
        const maxMarks = qTotal * scheme.pos;

        const exactRatio = st.totalAttempted > 0 ? (st.correctCount / st.totalAttempted) : (st.overallAccuracy / 100);
        const baseRight = Math.round(exactRatio * qTotal);
        const baseWrong = qTotal - baseRight;
        const baseScore = (baseRight * scheme.pos) - (baseWrong * scheme.neg);

        let projCorrect = baseRight;
        let projWrong = baseWrong;
        let projScore = baseScore;
        let simNote = '';

        if (saState.analyticsSimMode === 'CURRENT') {
            simNote = `Based on your real ${st.correctCount}/${st.totalAttempted} (${st.overallAccuracy}%) accuracy across a ${qTotal}-question ${catClean} paper (${scheme.posLabel} Correct, ${scheme.negLabel} Wrong).`;
        } else if (saState.analyticsSimMode === 'FIX_WRONG') {
            const improvedWrong = Math.floor(baseWrong / 2);
            projCorrect = qTotal - improvedWrong;
            projWrong = improvedWrong;
            projScore = (projCorrect * scheme.pos) - (projWrong * scheme.neg);
            simNote = `Fixing 50% of your wrong answers on a ${qTotal}-question ${catClean} paper raises your score from ${baseScore} pts → ${projScore} pts!`;
        } else if (saState.analyticsSimMode === 'FULL_TARGET') {
            projCorrect = qTotal;
            projWrong = 0;
            projScore = maxMarks;
            simNote = `100% Mastery Target: Answering all ${qTotal} questions correctly in ${catClean} yields the maximum ${maxMarks} / ${maxMarks} pts.`;
        }

        const scoreGain = Math.max(0, projScore - baseScore);
        const barPct = Math.min(100, Math.max(4, Math.round((Math.max(0, projScore) / Math.max(1, maxMarks)) * 100)));

        let timeLineHtml = st.avgTimeCorrect > 0
            ? `<div style="color:var(--status-info); font-weight:700; margin-top:2px;">⏱️ Real Pace (${st.avgTimeCorrect}s/Q): ~${Math.max(1, Math.round((qTotal * st.avgTimeCorrect) / 60))} mins for ${qTotal} Q</div>`
            : `<div style="color:var(--text-secondary); font-weight:700; margin-top:2px;">⏱️ Recorded Avg Time: ${st.avgTimeCorrect}s/Q • Marking: ${scheme.posLabel} / ${scheme.negLabel}</div>`;

        mount.innerHTML = `
            <div class="ad-sim-card">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
                    <span style="background:var(--status-warning-bg); color:var(--status-warning); border:1px solid var(--status-warning-border); padding:2px 9px; border-radius:999px; font-size:10px; font-weight:900;">🎛️ LIVE ${catClean.toUpperCase()} SCORE SIMULATOR (${scheme.posLabel}/${scheme.negLabel})</span>
                    <div style="display:flex; gap:4px;">
                        ${scheme.paperSizes.map(qNum => `
                            <button type="button" onclick="setAnalyticsLiveSimOption(null, ${qNum})" style="background:${qTotal === qNum ? 'var(--accent-primary)' : 'var(--bg-inset)'}; color:${qTotal === qNum ? 'var(--accent-on-primary)' : 'var(--text-secondary)'}; border:1px solid ${qTotal === qNum ? 'var(--accent-primary)' : 'var(--border-strong)'}; border-radius:6px; padding:2px 7px; font-size:10px; font-weight:800; cursor:pointer;">${qNum} Q (${qNum * scheme.pos} pts)</button>
                        `).join('')}
                    </div>
                </div>

                <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; margin-bottom:10px;">
                    <button type="button" onclick="setAnalyticsLiveSimOption('CURRENT', null)" style="background:${saState.analyticsSimMode === 'CURRENT' ? 'var(--status-info-bg)' : 'var(--bg-inset)'}; color:${saState.analyticsSimMode === 'CURRENT' ? 'var(--status-info)' : 'var(--text-secondary)'}; border:1px solid ${saState.analyticsSimMode === 'CURRENT' ? 'var(--status-info-border)' : 'var(--border-subtle)'}; border-radius:8px; padding:6px 4px; font-size:10.5px; font-weight:800; cursor:pointer;">📊 Current (${st.overallAccuracy}%)</button>
                    <button type="button" onclick="setAnalyticsLiveSimOption('FIX_WRONG', null)" style="background:${saState.analyticsSimMode === 'FIX_WRONG' ? 'var(--status-success-bg)' : 'var(--bg-inset)'}; color:${saState.analyticsSimMode === 'FIX_WRONG' ? 'var(--status-success)' : 'var(--text-secondary)'}; border:1px solid ${saState.analyticsSimMode === 'FIX_WRONG' ? 'var(--status-success-border)' : 'var(--border-subtle)'}; border-radius:8px; padding:6px 4px; font-size:10.5px; font-weight:800; cursor:pointer;">🛡️ Mistake Shield</button>
                    <button type="button" onclick="setAnalyticsLiveSimOption('FULL_TARGET', null)" style="background:${saState.analyticsSimMode === 'FULL_TARGET' ? 'var(--status-warning-bg)' : 'var(--bg-inset)'}; color:${saState.analyticsSimMode === 'FULL_TARGET' ? 'var(--status-warning)' : 'var(--text-secondary)'}; border:1px solid ${saState.analyticsSimMode === 'FULL_TARGET' ? 'var(--status-warning-border)' : 'var(--border-subtle)'}; border-radius:8px; padding:6px 4px; font-size:10.5px; font-weight:800; cursor:pointer;">🎯 100% Target</button>
                </div>

                <div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:11px; padding:10px 12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
                        <div>
                            <div style="font-size:9.5px; color:var(--text-secondary); font-weight:800; text-transform:uppercase;">PROJECTED ${qTotal}-Q SCORE (${maxMarks} MAX PTS)</div>
                            <div style="display:flex; align-items:baseline; gap:6px;">
                                <span style="font-size:24px; font-weight:900; color:var(--status-warning);">${projScore}</span>
                                <span style="font-size:11.5px; color:var(--text-secondary); font-weight:800;">/ ${maxMarks} pts</span>
                                ${scoreGain > 0 ? `<span style="background:var(--status-success-bg); color:var(--status-success); padding:1px 6px; border-radius:5px; font-size:10px; font-weight:900;">↑ +${scoreGain} pts Lift</span>` : ''}
                            </div>
                        </div>
                        <div style="text-align:right; font-size:10.5px;">
                            <div style="color:var(--status-success); font-weight:800;">${SVG_CHECK_GREEN} ${projCorrect} Right (+${projCorrect * scheme.pos}) • <span style="color:var(--status-danger);">${SVG_CROSS_RED} ${projWrong} Wrong (${scheme.hasNeg ? `−${projWrong * scheme.neg}` : '0'})</span></div>
                            ${timeLineHtml}
                        </div>
                    </div>

                    <div style="width:100%; height:6px; background:var(--bg-track); border-radius:3px; overflow:hidden; margin-bottom:6px;">
                        <div style="width:${barPct}%; height:100%; background:linear-gradient(90deg, var(--accent-primary), var(--status-success)); border-radius:3px; transition:width 0.35s ease;"></div>
                    </div>
                    <div style="font-size:10.5px; color:var(--text-secondary); line-height:1.35;">💡 ${simNote}</div>
                </div>
            </div>
        `;
    }

    _renderProgressDashboard = async function(category) {
        if (!currentUser) { _renderProgressSelection(); return; }
        const displayCategory = formatCleanTopicTitle(category);
        const safeCatJs = category.replace(/'/g, "\\'");
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = `Home / Profile / Progress / ${displayCategory}`;

        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        mc.innerHTML = window.McqsSkeleton
            ? window.McqsSkeleton.dashboard(displayCategory + ' Diagnostics')
            : `<div class="ad-top-bar page-transition" style="text-align:center; padding:32px;"><h3 style="color:var(--text-primary);">Loading ${displayCategory} Diagnostics...</h3></div>`;

        try {
            const snap = await db.collection('leaderboards').where('userId', '==', currentUser.uid).get();
            const tempDocs = [];
            snap.forEach(doc => tempDocs.push(doc.data()));
            tempDocs.sort((a, b) => (a.timestamp?.toMillis() || 0) - (b.timestamp?.toMillis() || 0));

            let totalScore = 0, totalAttempted = 0, correctCount = 0, wrongCount = 0, quizzesPlayed = 0;
            let accuracyTrend = [], totalAvgTimeC = 0, countC = 0, totalAvgTimeW = 0, countW = 0;
            const subjectMap = {};

            tempDocs.forEach(d => {
                const matches = (d.examCategory === category) ||
                    (d.quizPath && (d.quizPath.startsWith(category) || d.quizPath.startsWith('Daily Quiz Challenge > ' + category)));
                if (!matches) return;
                quizzesPlayed++;
                totalScore += Number(d.score) || 0;
                const qAtt = d.attemptedQuestions !== undefined ? Number(d.attemptedQuestions) : ((Number(d.correctCount) || 0) + (Number(d.wrongCount) || 0));
                totalAttempted += qAtt;
                const c = d.correctCount !== undefined ? Number(d.correctCount) : Math.round(((Number(d.accuracy) || 0) / 100) * qAtt);
                const w = d.wrongCount !== undefined ? Number(d.wrongCount) : Math.max(0, qAtt - c);
                correctCount += c;
                wrongCount += w;
                accuracyTrend.push(Number(d.accuracy) || 0);
                if (d.avgTimeCorrect) { totalAvgTimeC += Number(d.avgTimeCorrect); countC++; }
                if (d.avgTimeWrong) { totalAvgTimeW += Number(d.avgTimeWrong); countW++; }
                if (d.subjectBreakdown && typeof d.subjectBreakdown === 'object') {
                    Object.keys(d.subjectBreakdown).forEach(sKey => {
                        const cleanS = formatCleanTopicTitle(sKey);
                        if (!subjectMap[cleanS]) subjectMap[cleanS] = { attempts: 0, correct: 0 };
                        subjectMap[cleanS].attempts += Number(d.subjectBreakdown[sKey].attempts) || 0;
                        subjectMap[cleanS].correct += Number(d.subjectBreakdown[sKey].correct) || 0;
                    });
                }
            });

            const exams = getActiveExamCategoriesFromAdmin();
            const examTabsHtml = exams.map(ex => {
                const cleanEx = formatCleanTopicTitle(ex);
                const isAct = ex === category;
                return `
                    <button type="button" class="sa-cat-tab-btn ${isAct ? 'active' : ''}" onclick="window.location.hash='#/progress/${encodeURIComponent(ex)}'">
                        ${cleanEx}
                    </button>
                `;
            }).join('');

            if (quizzesPlayed === 0 && totalAttempted === 0) {
                mc.innerHTML = `
                    <div class="ad-compact-shell page-transition">
                        <div class="ad-top-bar">
                            <div class="sa-cat-tabs-row" style="padding-bottom:6px;">${examTabsHtml}</div>
                            <h2 style="margin:4px 0 0 0; font-size:18px; font-weight:900; color:var(--text-primary);">📊 ${displayCategory} Diagnostics</h2>
                        </div>
                        <div class="ad-top-bar" style="text-align:center; padding:32px 18px;">
                            <div style="font-size:40px; margin-bottom:8px;">📈</div>
                            <h3 style="margin:0 0 6px 0; color:var(--text-primary); font-size:18px;">No ${displayCategory} Quizzes Completed Yet</h3>
                            <p style="color:var(--text-secondary); font-size:12.5px; margin:0 0 18px 0;">Complete 1 quiz in ${displayCategory} to activate your live telemetry ring, speed radar, and score simulator.</p>
                            <button class="mcqs-btn-gold" onclick="jumpToSection(['${safeCatJs}'])">🚀 Start First ${displayCategory} Quiz</button>
                        </div>
                    </div>
                `;
                return;
            }

            const overallAccuracy = (correctCount + wrongCount) > 0 ? Math.round((correctCount / (correctCount + wrongCount)) * 100) : 0;
            const avgTimeCorrect = countC > 0 ? Math.round(totalAvgTimeC / countC) : 0;
            const avgTimeWrong = countW > 0 ? Math.round(totalAvgTimeW / countW) : 0;
            const recentTrend = accuracyTrend.slice(-10);

            const subjectList = Object.keys(subjectMap)
                .filter(k => subjectMap[k].attempts > 0)
                .map(k => {
                    const s = subjectMap[k];
                    const pct = Math.round((s.correct / s.attempts) * 100);
                    return { name: k, attempts: s.attempts, correct: s.correct, pct, isWeak: pct < 50 };
                })
                .sort((a, b) => b.pct - a.pct);

            const statsData = {
                quizzesPlayed, totalScore, totalAttempted, correctCount, wrongCount,
                overallAccuracy, avgTimeCorrect, avgTimeWrong, recentTrend, subjectList
            };
            const scheme = getExamMarkingScheme(category, statsData);

            saState.lastAnalyticsData = statsData;
            saState.lastAnalyticsCategory = category;
            saState.lastAnalyticsScheme = scheme;
            saState.analyticsSimQuestions = scheme.defaultPaper;
            saState.analyticsSimMode = 'CURRENT';

            const maxAttemptedMarks = totalAttempted * scheme.pos;
            const ringCircum = 238;
            const ringOffset = Math.round(ringCircum - (overallAccuracy / 100) * ringCircum);
            const ringColor = overallAccuracy >= 75 ? '#10b981' : (overallAccuracy >= 50 ? '#fdb813' : '#ef4444');

            const weakSubjs = subjectList.filter(s => s.isWeak);
            const statusBannerHtml = weakSubjs.length > 0
                ? `<div style="background:var(--status-danger-bg); border:1px solid var(--status-danger-border); border-left:4px solid var(--status-danger); border-radius:12px; padding:9px 12px; font-size:12px; color:var(--status-danger); display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <span>🚨 <b>Weak Spot (&lt;50%):</b> ${weakSubjs.map(w => `${w.name} (${w.pct}%)`).join(', ')}</span>
                        <button type="button" onclick="launchCustomStudioWithPreselection('${safeCatJs}')" style="background:#ef4444; color:#fff; border:none; padding:4px 10px; border-radius:6px; font-size:11px; font-weight:800; cursor:pointer; flex-shrink:0;">Fix Now</button>
                   </div>`
                : `<div style="background:var(--status-success-bg); border:1px solid var(--status-success-border); border-left:4px solid var(--status-success); border-radius:12px; padding:9px 12px; font-size:12px; color:var(--status-success); font-weight:700; display:flex; align-items:center; gap:7px;">
                        ${SVG_CHECK_GREEN} <span><b>Strong Mastery!</b> All practiced subjects in ${displayCategory} are ≥ 50% accuracy.</span>
                   </div>`;

            const subjectRowsHtml = subjectList.length > 0
                ? subjectList.map(s => {
                    const col = s.pct >= 70 ? 'var(--status-success)' : (s.pct >= 50 ? 'var(--status-warning)' : 'var(--status-danger)');
                    const sIcon = getAutomaticIconForName(s.name, null, `${category} > ${s.name}`);
                    return `
                        <div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:10px; padding:8px 11px; margin-bottom:7px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; font-weight:800; margin-bottom:4px;">
                                <span style="color:var(--text-primary);">${sIcon} ${s.name}</span>
                                <span style="display:inline-flex; align-items:center; gap:6px;">
                                    <span style="color:${col}; font-weight:900;">${s.pct}%</span>
                                    <span style="background:var(--status-success-bg); color:var(--text-primary); border:1px solid var(--status-success-border); padding:1px 6px; border-radius:6px; font-size:10px;">
                                        ${SVG_CHECK_GREEN} ${s.correct}/${s.attempts}
                                    </span>
                                </span>
                            </div>
                            <div style="width:100%; height:5px; background:var(--bg-track); border-radius:3px; overflow:hidden;">
                                <div style="width:${s.pct}%; height:100%; background:${col}; border-radius:3px;"></div>
                            </div>
                        </div>
                    `;
                }).join('')
                : `<div style="font-size:12px; color:var(--text-secondary);">Practice chapter quizzes to populate subject mastery bars.</div>`;

            let speedDiagText = avgTimeCorrect > 0
                ? `⚡ Recorded Pace: ${avgTimeCorrect}s avg on Correct vs ${avgTimeWrong}s on Wrong.`
                : `⏱️ Per-question timer data will update automatically on your next timed quiz.`;
            if (avgTimeWrong > 0 && avgTimeCorrect > 0) {
                speedDiagText = avgTimeWrong < avgTimeCorrect
                    ? `⚠️ Impulse Alert: You spent ${avgTimeWrong}s on Wrong vs ${avgTimeCorrect}s on Correct. Pause +5s before locking!`
                    : `🧠 Time Sink: You spent ${avgTimeWrong}s on Wrong answers. Skip tough MCQs on 1st pass!`;
            }

            mc.innerHTML = `
                <div class="ad-compact-shell page-transition">
                    <div class="ad-top-bar">
                        <div class="mcqs-crumb-bar" style="margin-bottom:8px;">
                            <span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span>
                            <span style="color:var(--text-muted-soft);">›</span>
                            <span class="mcqs-crumb-pill" onclick="window.location.hash='#/progress'">📊 Analytics</span>
                            <span style="color:var(--text-muted-soft);">›</span>
                            <span class="mcqs-crumb-pill active">${displayCategory}</span>
                        </div>

                        <div class="sa-cat-tabs-row" style="padding-bottom:8px; margin-bottom:8px; border-bottom:1px solid var(--border-subtle);">
                            ${examTabsHtml}
                        </div>

                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                            <div>
                                <h1 style="margin:0; font-size:18px; font-weight:900; color:var(--text-primary);">📊 ${displayCategory} Diagnostic Center</h1>
                                <div style="font-size:11.5px; color:var(--text-secondary); margin-top:2px;">
                                    Compiled from <b style="color:var(--status-warning);">${quizzesPlayed} Quiz${quizzesPlayed === 1 ? '' : 'zes'}</b> • <b style="color:var(--status-info);">${totalAttempted} MCQs</b> (<span style="color:var(--status-success);">${scheme.schemeBadge}</span>)
                                </div>
                            </div>
                            <div style="display:flex; gap:6px;">
                                <button type="button" onclick="launchCustomStudioWithPreselection('${safeCatJs}')" style="background:var(--primary-yellow); color:#000; border:none; padding:7px 12px; border-radius:9px; font-size:11.5px; font-weight:900; cursor:pointer;">🎯 Custom Mock</button>
                                <button type="button" onclick="window.location.hash='#/board/${encodeURIComponent(category)}'" style="background:var(--bg-inset); color:var(--text-primary); border:1px solid var(--border-strong); padding:7px 11px; border-radius:9px; font-size:11.5px; font-weight:800; cursor:pointer;">🏆 Rank</button>
                            </div>
                        </div>
                    </div>

                    <div class="ad-telemetry-hero">
                        <div class="ad-ring-box">
                            <svg width="96" height="96" viewBox="0 0 96 96" style="transform:rotate(-90deg);">
                                <circle cx="48" cy="48" r="38" fill="none" stroke="var(--bg-track)" stroke-width="8"/>
                                <circle cx="48" cy="48" r="38" fill="none" stroke="${ringColor}" stroke-width="8" stroke-dasharray="${ringCircum}" stroke-dashoffset="${ringOffset}" stroke-linecap="round" style="transition:stroke-dashoffset 0.8s ease;"/>
                            </svg>
                            <div style="position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center;">
                                <span style="font-size:20px; font-weight:900; color:var(--text-primary); line-height:1;">${overallAccuracy}%</span>
                                <span style="font-size:9px; font-weight:800; color:${ringColor}; text-transform:uppercase; margin-top:2px;">Accuracy</span>
                            </div>
                        </div>

                        <div class="ad-kpi-quad-grid">
                            <div class="ad-kpi-mini-pill" style="border-color:var(--status-warning-border);">
                                <span style="font-size:9.5px; font-weight:800; color:var(--text-secondary); text-transform:uppercase;">⭐ Net Score</span>
                                <span style="font-size:20px; font-weight:900; color:var(--status-warning); margin-top:1px;">${totalScore} <small style="font-size:10px; color:var(--text-secondary);">/ ${maxAttemptedMarks} pts</small></span>
                            </div>
                            <div class="ad-kpi-mini-pill" style="border-color:var(--status-info-border);">
                                <span style="font-size:9.5px; font-weight:800; color:var(--text-secondary); text-transform:uppercase;">📝 Attempted</span>
                                <span style="font-size:20px; font-weight:900; color:var(--status-info); margin-top:1px;">${totalAttempted} <small style="font-size:10px; color:var(--text-secondary);">MCQs</small></span>
                            </div>
                            <div class="ad-kpi-mini-pill" style="border-color:var(--status-success-border);">
                                <span style="font-size:9.5px; font-weight:800; color:var(--text-secondary); text-transform:uppercase;">Correct (${scheme.posLabel})</span>
                                <span style="font-size:18px; font-weight:900; color:var(--status-success); margin-top:1px; display:inline-flex; align-items:center; gap:4px;">${SVG_CHECK_GREEN} ${correctCount} <small style="font-size:10px; color:var(--status-success);">(+${correctCount * scheme.pos})</small></span>
                            </div>
                            <div class="ad-kpi-mini-pill" style="border-color:var(--status-danger-border);">
                                <span style="font-size:9.5px; font-weight:800; color:var(--text-secondary); text-transform:uppercase;">Wrong (${scheme.negLabel})</span>
                                <span style="font-size:18px; font-weight:900; color:var(--status-danger); margin-top:1px; display:inline-flex; align-items:center; gap:4px;">${SVG_CROSS_RED} ${wrongCount} <small style="font-size:10px; color:var(--text-secondary);">(${scheme.hasNeg ? `−${wrongCount * scheme.neg}` : '0'})</small></span>
                            </div>
                        </div>
                    </div>

                    ${statusBannerHtml}

                    <div id="adLiveSimulatorMount"></div>

                    <div class="ad-split-row">
                        <div class="ad-top-bar" style="display:flex; flex-direction:column; justify-content:space-between; gap:12px;">
                            <div>
                                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                                    <span style="font-size:12.5px; font-weight:900; color:var(--text-primary);">⏱️ Speed-vs-Accuracy Radar</span>
                                    <span style="font-size:10px; color:var(--status-warning); font-weight:800;">Recorded Pacing</span>
                                </div>
                                <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:7px;">
                                    <div style="background:var(--status-success-bg); border:1px solid var(--status-success-border); border-radius:10px; padding:8px; text-align:center;">
                                        <div style="font-size:18px; font-weight:900; color:var(--status-success); display:inline-flex; align-items:center; gap:4px;">${SVG_CHECK_GREEN} ${avgTimeCorrect}s</div>
                                        <div style="font-size:10px; color:var(--text-secondary); font-weight:700; margin-top:2px;">Avg on Correct</div>
                                    </div>
                                    <div style="background:var(--status-danger-bg); border:1px solid var(--status-danger-border); border-radius:10px; padding:8px; text-align:center;">
                                        <div style="font-size:18px; font-weight:900; color:var(--status-danger); display:inline-flex; align-items:center; gap:4px;">${SVG_CROSS_RED} ${avgTimeWrong}s</div>
                                        <div style="font-size:10px; color:var(--text-secondary); font-weight:700; margin-top:2px;">Avg on Wrong</div>
                                    </div>
                                </div>
                                <div style="font-size:10.5px; color:var(--text-secondary); line-height:1.35;">${speedDiagText}</div>
                            </div>

                            <div style="border-top:1px solid var(--border-subtle); padding-top:10px;">
                                <div style="font-size:12.5px; font-weight:900; color:var(--text-primary); margin-bottom:8px;">📚 Subject-Wise Mastery</div>
                                ${subjectRowsHtml}
                            </div>
                        </div>

                        <div class="ad-top-bar" style="display:flex; flex-direction:column; justify-content:space-between;">
                            <div>
                                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                                    <span style="font-size:12.5px; font-weight:900; color:var(--text-primary);">📈 Accuracy Trajectory (${recentTrend.length} Quiz${recentTrend.length === 1 ? '' : 'zes'})</span>
                                    <span style="background:var(--status-success-bg); color:var(--status-success); padding:2px 8px; border-radius:999px; font-size:10px; font-weight:900;">Now: ${overallAccuracy}%</span>
                                </div>
                                <div style="background:var(--bg-elevated); border:1px solid var(--border-subtle); border-radius:12px; padding:10px 8px 6px 6px;">
                                    ${buildPrecisionSvgTrajectoryHtml(recentTrend)}
                                </div>
                            </div>
                            <div style="font-size:10.5px; color:var(--text-secondary); margin-top:8px; display:flex; justify-content:space-between;">
                                <span>● First Quiz: <b style="color:var(--status-warning);">${recentTrend[0] || overallAccuracy}%</b></span>
                                <span>● Best Accuracy: <b style="color:var(--status-success);">${Math.max(...recentTrend, overallAccuracy)}%</b></span>
                            </div>
                        </div>
                    </div>
                </div>
            `;

            renderAnalyticsLiveSimulatorBox();
        } catch (e) {
            mc.innerHTML = `<div class="card"><p style="color:var(--status-danger);">Error loading analytics: ${e.message}</p></div>`;
        }
    };

    // ==========================================
    // ADMIN-DRIVEN SLIDES & MODULES FOR INSTALLED MOBILE APP
    // ==========================================
    function getAdminDrivenExamSlideData(examKey, idx) {
        const clean = getTopicDisplayName([examKey], examKey);
        const cIcon = getTopicDisplayIcon([examKey]);
        const th = getAutoTopicTheme(clean, cIcon, idx, null, '📘', null, examKey);

        const directModules = getDirectChildKeysFromAdmin([examKey]);
        const subTopicsList = [];
        directModules.forEach(mKey => {
            const children = getDirectChildKeysFromAdmin([examKey, mKey]);
            children.forEach(ch => {
                const cleanCh = getTopicDisplayName([examKey, mKey, ch], ch);
                if (!['easy', 'medium', 'hard', 'mixed'].includes(cleanCh.toLowerCase())) {
                    subTopicsList.push(cleanCh);
                }
            });
        });

        const uniqueSubTopics = Array.from(new Set(subTopicsList));
        const prog = getStudentProgressSummaryForApp(examKey);

        const bannerGradients = [
            'linear-gradient(140deg, #271352 0%, #0d1324 58%, #073b32 100%)',
            'linear-gradient(140deg, #0c3b5e 0%, #0d1324 58%, #341056 100%)',
            'linear-gradient(140deg, #430a22 0%, #0d1324 58%, #172e6e 100%)',
            'linear-gradient(140deg, #113e28 0%, #0d1324 58%, #5b2210 100%)'
        ];

        return {
            examKey,
            cleanName: clean,
            icon: th.i === 'NONE' ? '📘' : th.i,
            color: th.c,
            bg: th.bg,
            border: th.border,
            grad: bannerGradients[idx % bannerGradients.length],
            directModules,
            uniqueSubTopics,
            prog
        };
    }

    function collectUploadedStudyModules(selectedCat) {
        const exams = getActiveExamCategoriesFromAdmin();
        const targetExams = (selectedCat && selectedCat !== 'ALL') ? [selectedCat] : exams;
        const items = [];
        let colorCounter = 0;

        targetExams.forEach(exKey => {
            const cleanEx = getTopicDisplayName([exKey], exKey);
            const directChildren = getDirectChildKeysFromAdmin([exKey]);

            directChildren.forEach(childKey => {
                const fullPath = `${exKey} > ${childKey}`;
                const cleanChild = getTopicDisplayName([exKey, childKey], childKey);
                const th = getAutoTopicTheme(cleanChild, getTopicDisplayIcon([exKey, childKey]), colorCounter++, null, '📘', null, fullPath);
                const grandChildren = getDirectChildKeysFromAdmin([exKey, childKey]);
                const modProg = getStudentProgressSummaryForApp(fullPath);

                items.push({
                    title: selectedCat === 'ALL' ? `${cleanChild} (${cleanEx})` : cleanChild,
                    subtitle: grandChildren.length > 0
                        ? grandChildren.slice(0, 4).map(g => getTopicDisplayName([exKey, childKey, g], g)).join(' • ')
                        : `${cleanEx} Uploaded Module`,
                    statusBadge: modProg.solved > 0
                        ? `${SVG_CHECK_GREEN} ${modProg.solved} Solved (${modProg.acc}%)`
                        : (grandChildren.length > 0 ? `● ${grandChildren.length} Sections` : '● Open Module'),
                    statusColor: modProg.solved > 0 ? '#10b981' : th.c,
                    icon: th.i === 'NONE' ? '📘' : th.i,
                    color: th.c,
                    bg: th.bg,
                    border: th.border,
                    pathArr: [exKey, childKey]
                });

                grandChildren.slice(0, 6).forEach(gKey => {
                    const gFull = `${fullPath} > ${gKey}`;
                    const cleanG = getTopicDisplayName([exKey, childKey, gKey], gKey);
                    if (['easy', 'medium', 'hard', 'mixed'].includes(cleanG.toLowerCase())) return;
                    const gTh = getAutoTopicTheme(cleanG, getTopicDisplayIcon([exKey, childKey, gKey]), colorCounter++, null, '📘', null, gFull);
                    const leafChildren = getDirectChildKeysFromAdmin([exKey, childKey, gKey])
                        .filter(lk => !['easy', 'medium', 'hard', 'mixed'].includes(cleanRawTopicLabel(lk).toLowerCase()));
                    const gProg = getStudentProgressSummaryForApp(gFull);

                    items.push({
                        title: cleanG,
                        subtitle: `${cleanEx} › ${cleanChild}${leafChildren.length > 0 ? ` • ${leafChildren.slice(0, 2).map(l => getTopicDisplayName([exKey, childKey, gKey, l], l)).join(', ')}` : ''}`,
                        statusBadge: gProg.solved > 0
                            ? `${SVG_CHECK_GREEN} ${gProg.solved} Solved (${gProg.acc}%)`
                            : (leafChildren.length > 0 ? `● ${leafChildren.length} Chapters` : '● Practice MCQs'),
                        statusColor: gProg.solved > 0 ? '#10b981' : gTh.c,
                        icon: gTh.i === 'NONE' ? '📘' : gTh.i,
                        color: gTh.c,
                        bg: gTh.bg,
                        border: gTh.border,
                        pathArr: [exKey, childKey, gKey]
                    });
                });
            });
        });

        return items;
    }

    function startStudyHeroCarousel() {
        if (saState.carouselTimer) clearInterval(saState.carouselTimer);
        saState.carouselTimer = setInterval(() => {
            if (saState.isTouchingCarousel) return;
            const track = document.getElementById('saHeroCarouselTrack');
            if (!track) return;
            const slides = track.querySelectorAll('.sa-exam-slide');
            if (slides.length <= 1) return;

            saState.activeSlideIdx = (saState.activeSlideIdx + 1) % slides.length;
            const targetSlide = slides[saState.activeSlideIdx];
            if (targetSlide) {
                track.scrollTo({ left: targetSlide.offsetLeft - 14, behavior: 'smooth' });
            }
            updateSaCarouselDots(saState.activeSlideIdx);
        }, 3600);
    }

    function updateSaCarouselDots(activeIdx) {
        const dots = document.querySelectorAll('.sa-carousel-dot');
        dots.forEach((d, i) => d.classList.toggle('active', i === activeIdx));
    }

    window.saSelectModuleCategory = function(catKey) {
        saState.selectedCategory = catKey;
        renderStudyMobileAppHome();
    };

    window.saSelectBlitzExam = function(examKey) {
        saState.blitzExam = examKey;
        renderStudyMobileAppHome();
    };

    window.saJumpToPathEncoded = function(encodedJsonArr, ev) {
        if (ev) ev.stopPropagation();
        try {
            const arr = JSON.parse(decodeURIComponent(encodedJsonArr));
            if (Array.isArray(arr) && arr.length > 0) {
                jumpToSection(arr);
            }
        } catch (e) {}
    };

    // ==========================================
    // ORGANIZED 60-SECOND SPEED BLITZ ENGINE
    // ==========================================
    var saBlitzGame = {
        questions: [],
        answeredIds: [],
        examName: '',
        idx: 0,
        score: 0,
        correct: 0,
        attempted: 0,
        streak: 0,
        timeLeft: 60,
        timer: null
    };

    window.launchOrganized60sBlitz = async function() {
        const exams = getActiveExamCategoriesFromAdmin();
        const targetExam = saState.blitzExam || exams[0] || 'NEET';
        const cleanEx = formatCleanTopicTitle(targetExam);

        const btn = document.getElementById('btnStartOrganizedBlitz');
        if (btn) { btn.disabled = true; btn.innerText = `⏳ Loading ${cleanEx} Blitz...`; }

        let pool = [];
        try {
            if (typeof window.getFastExamPoolForTools === 'function') {
                pool = [...(await window.getFastExamPoolForTools(targetExam, 45))];
            }
        } catch (e) {}

        if (btn) { btn.disabled = false; btn.innerText = `⚡ Start 60s ${cleanEx} Blitz Now`; }

        if (pool.length === 0) {
            showNotification(`⚠️ Open ${cleanEx} workspace to practice!`);
            jumpToSection([targetExam]);
            return;
        }

        saBlitzGame.questions = pool.sort(() => Math.random() - 0.5);
        saBlitzGame.answeredIds = [];
        saBlitzGame.examName = cleanEx;
        saBlitzGame.idx = 0;
        saBlitzGame.score = 0;
        saBlitzGame.correct = 0;
        saBlitzGame.attempted = 0;
        saBlitzGame.streak = 0;
        saBlitzGame.timeLeft = 60;

        let modal = document.getElementById('saRapidBlitzModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'saRapidBlitzModal';
            modal.style.cssText = 'position:fixed; inset:0; background:rgba(7,10,18,0.98); z-index:99999; display:flex; flex-direction:column; justify-content:space-between; padding:16px; box-sizing:border-box;';
            document.body.appendChild(modal);
        }
        const isCbt = Boolean(window.McqsCbtSimulator && typeof window.McqsCbtSimulator.isExamRunning === 'function' && window.McqsCbtSimulator.isExamRunning());
        const titleEl = modal.querySelector('.mcqs-exit-confirm-title');
        const descEl = modal.querySelector('.mcqs-exit-confirm-desc');
        const cancelEl = modal.querySelector('.mcqs-exit-btn-cancel');
        const confirmEl = modal.querySelector('.mcqs-exit-btn-confirm');
        if (titleEl) titleEl.textContent = isCbt ? 'Pause & Exit CBT Exam?' : 'Exit Practice Session?';
        if (descEl) descEl.textContent = isCbt
            ? 'Your remaining countdown timer and all marked responses are auto-saved so you can resume anytime from the CBT Arena.'
            : 'Are you sure you want to exit this practice session? Any unsubmitted answers in this active test will be lost.';
        if (cancelEl) cancelEl.textContent = isCbt ? 'Continue Exam' : 'Stay in Practice';
        if (confirmEl) confirmEl.textContent = isCbt ? 'Pause & Exit' : 'Yes, Exit';
        modal.style.display = 'flex';
        enforceNavigationBarsVisibility();
        renderSaBlitzFrame();

        if (saBlitzGame.timer) clearInterval(saBlitzGame.timer);
        saBlitzGame.timer = setInterval(() => {
            saBlitzGame.timeLeft--;
            const tEl = document.getElementById('saBlitzClockPill');
            if (tEl) tEl.innerText = `⏱️ ${saBlitzGame.timeLeft}s`;
            if (saBlitzGame.timeLeft <= 0) {
                finishSaBlitzGame();
            }
        }, 1000);
    };

    window.closeSaBlitzModal = function() {
        if (saBlitzGame.timer) clearInterval(saBlitzGame.timer);
        const modal = document.getElementById('saRapidBlitzModal');
        if (modal) modal.style.display = 'none';
        enforceNavigationBarsVisibility();
        renderStudyMobileAppHome();
    };

    function finishSaBlitzGame() {
        if (saBlitzGame.timer) clearInterval(saBlitzGame.timer);
        if (typeof window.recordDailyStreakProgress === 'function' && saBlitzGame.answeredIds.length > 0) {
            window.recordDailyStreakProgress(saBlitzGame.answeredIds, true);
        }
        const acc = saBlitzGame.attempted > 0 ? Math.round((saBlitzGame.correct / saBlitzGame.attempted) * 100) : 0;
        if (saBlitzGame.score > saState.blitzBestScore) {
            saState.blitzBestScore = saBlitzGame.score;
            localStorage.setItem('mcqs_app_blitz_best_v1', String(saBlitzGame.score));
        }
        if (acc > saState.blitzBestAcc) {
            saState.blitzBestAcc = acc;
            localStorage.setItem('mcqs_app_blitz_best_acc_v1', String(acc));
        }

        const modal = document.getElementById('saRapidBlitzModal');
        if (!modal) return;
        modal.innerHTML = `
            <div style="margin:auto; width:100%; max-width:360px; background:#121828; border:1.5px solid #fdb813; border-radius:20px; padding:24px 18px; text-align:center;">
                <div style="font-size:44px; margin-bottom:6px;">🏆</div>
                <h2 style="margin:0; color:#fff; font-size:21px; font-weight:900;">${saBlitzGame.examName} 60s Blitz Complete!</h2>
                <div style="font-size:36px; font-weight:900; color:#fdb813; margin:10px 0;">${saBlitzGame.score} pts</div>

                <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; background:#090d16; border:1px solid rgba(255,255,255,0.08); border-radius:12px; padding:10px; margin-bottom:18px;">
                    <div><div style="font-size:15px; font-weight:900; color:#10b981;">${SVG_CHECK_GREEN} ${saBlitzGame.correct}</div><div style="font-size:10px; color:#94a3b8;">Correct</div></div>
                    <div><div style="font-size:15px; font-weight:900; color:#38bdf8;">${acc}%</div><div style="font-size:10px; color:#94a3b8;">Accuracy</div></div>
                    <div><div style="font-size:15px; font-weight:900; color:#fdb813;">${saState.blitzBestScore}</div><div style="font-size:10px; color:#94a3b8;">Best Score</div></div>
                </div>

                <div style="display:flex; gap:10px;">
                    <button type="button" onclick="launchOrganized60sBlitz()" style="flex:1; background:#fdb813; color:#000; border:none; padding:11px; border-radius:12px; font-weight:900; font-size:13px;">🔄 Play Again</button>
                    <button type="button" onclick="closeSaBlitzModal()" style="flex:1; background:#1e293b; color:#fff; border:none; padding:11px; border-radius:12px; font-weight:800; font-size:13px;">✓ Done</button>
                </div>
            </div>
        `;
    }

    window.answerSaBlitzOption = function(letter) {
        const q = saBlitzGame.questions[saBlitzGame.idx % saBlitzGame.questions.length];
        const corr = Array.isArray(q.correctAnswers) ? q.correctAnswers : ['A'];
        saBlitzGame.attempted++;
        saBlitzGame.answeredIds.push(q.id || (`blitz_${Date.now()}_${saBlitzGame.idx}`));
        if (corr.includes(letter)) {
            saBlitzGame.correct++;
            saBlitzGame.streak++;
            const mult = saBlitzGame.streak >= 3 ? 2 : 1;
            saBlitzGame.score += (10 * mult);
        } else {
            saBlitzGame.streak = 0;
            saBlitzGame.score = Math.max(0, saBlitzGame.score - 2);
        }
        saBlitzGame.idx++;
        renderSaBlitzFrame();
    };

    function renderSaBlitzFrame() {
        const modal = document.getElementById('saRapidBlitzModal');
        if (!modal) return;
        const q = saBlitzGame.questions[saBlitzGame.idx % saBlitzGame.questions.length];
        const multBadge = saBlitzGame.streak >= 3
            ? `<span style="background:#f59e0b; color:#000; padding:3px 9px; border-radius:999px; font-size:11px; font-weight:900;">🔥 2x COMBO</span>`
            : `<span style="background:rgba(56,189,248,0.15); color:#38bdf8; padding:3px 9px; border-radius:999px; font-size:11px; font-weight:800;">${SVG_CHECK_GREEN} ${saBlitzGame.correct}/${saBlitzGame.attempted}</span>`;

        modal.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; padding-bottom:10px; border-bottom:1px solid rgba(255,255,255,0.1);">
                <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                    <span id="saBlitzClockPill" style="background:#ef4444; color:#fff; padding:5px 11px; border-radius:999px; font-size:13px; font-weight:900;">⏱️ ${saBlitzGame.timeLeft}s</span>
                    <span style="color:#fdb813; font-size:15px; font-weight:900;">⚡ ${saBlitzGame.score} pts</span>
                    ${multBadge}
                </div>
                <button type="button" onclick="closeSaBlitzModal()" style="background:rgba(255,255,255,0.1); color:#fff; border:none; width:32px; height:32px; border-radius:50%; font-size:15px; font-weight:800;">✕</button>
            </div>

            <div style="flex:1; overflow-y:auto; padding:14px 0;">
                <div style="font-size:11px; color:#fdb813; font-weight:800; text-transform:uppercase; margin-bottom:6px;">${saBlitzGame.examName} Speed Challenge • Q #${saBlitzGame.idx + 1}</div>
                <div style="font-size:15px; color:#fff; font-weight:700; line-height:1.5; margin-bottom:14px; background:#111728; border-left:3px solid #fdb813; padding:12px; border-radius:10px;">${q.question}</div>
                <div style="display:flex; flex-direction:column; gap:9px;">
                    ${['A', 'B', 'C', 'D'].map(letKey => q.options?.[letKey] ? `
                        <button type="button" onclick="answerSaBlitzOption('${letKey}')" style="background:#151c2e; border:1.5px solid rgba(255,255,255,0.14); color:#f8fafc; padding:12px 14px; border-radius:12px; text-align:left; font-size:13.5px; font-weight:600; display:flex; align-items:center; gap:10px;">
                            <span style="width:26px; height:26px; border-radius:7px; background:rgba(253,184,19,0.18); color:#fdb813; display:inline-flex; align-items:center; justify-content:center; font-weight:900; font-size:12px; flex-shrink:0;">${letKey}</span>
                            <span style="flex:1;">${q.options[letKey]}</span>
                        </button>
                    ` : '').join('')}
                </div>
            </div>

            <div style="text-align:center; font-size:11px; color:#64748b; padding-top:8px; border-top:1px solid rgba(255,255,255,0.06);">Tap the correct option • 3 Correct in a row activates 🔥 2x Points!</div>
        `;

        if (typeof renderMathInElement === 'function') {
            renderMathInElement(modal, {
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

    // ==========================================
    // MAIN STUDY-OPTIMIZED INSTALLED MOBILE APP RENDERER
    // ==========================================
    function renderStudyMobileAppHome() {
        if (!isInstalledMobileAppMode()) return false;
        const mc = document.getElementById('dynamic-content');
        if (!mc) return false;

        document.body.classList.add('mcqs-study-app-active');
        upgradeNavbarSearchButtonLogo();
        repairAndEnhanceMobileAppDock();
        enforceNavigationBarsVisibility();

        const exams = getActiveExamCategoriesFromAdmin();
        const activeCat = saState.selectedCategory || 'ALL';
        if (!saState.blitzExam || !exams.includes(saState.blitzExam)) {
            saState.blitzExam = exams[0] || 'NEET';
        }

        // 1. CONTINUOUS SLIDING EXAM CATEGORY BANNERS (100% Equal Height 232px & Uniform 2x3 Chip Grid)
        const heroSlidesHtml = exams.map((exKey, idx) => {
            const slide = getAdminDrivenExamSlideData(exKey, idx);
            const encodedExArr = encodeURIComponent(JSON.stringify([exKey]));

           const hasOverflowMods = slide.directModules.length > 6;
            const shownMods = hasOverflowMods ? slide.directModules.slice(0, 5) : slide.directModules.slice(0, 6);
            let uploadedChipsHtml = shownMods.map(mKey => {
                const cleanM = getTopicDisplayName([exKey, mKey], mKey);
                const cModIcon = getTopicDisplayIcon([exKey, mKey]);
                const mIcon = (cModIcon && cModIcon !== 'NONE') ? cModIcon : getAutomaticIconForName(cleanM, null, `${exKey} > ${mKey}`);
                const encodedModArr = encodeURIComponent(JSON.stringify([exKey, mKey]));
                return `
                    <span class="sa-uploaded-chip" onclick="saJumpToPathEncoded('${encodedModArr}', event)">
                        ${cModIcon === 'NONE' ? '' : `<span style="flex-shrink:0;">${mIcon}</span>`}
                        <span>${cleanM}</span>
                    </span>
                `;
            }).join('');
            if (hasOverflowMods) {
                uploadedChipsHtml += `
                    <span class="sa-uploaded-chip" style="border-color:${slide.border}; color:${slide.color};" onclick="saJumpToPathEncoded('${encodedExArr}', event)">
                        <span>+${slide.directModules.length - 5} more &rarr;</span>
                    </span>
                `;
            }

            const subTopicsLine = slide.uniqueSubTopics.length > 0
                ? slide.uniqueSubTopics.slice(0, 5).join(' • ')
                : (slide.directModules.map(m => getTopicDisplayName([exKey, m], m)).join(' • ') || 'Complete Study & Practice Suite');

            const progressPill = slide.prog.solved > 0
                ? `<span style="background:rgba(16,185,129,0.22); color:#10b981; border:1px solid rgba(16,185,129,0.5); padding:4px 9px; border-radius:999px; font-size:10px; font-weight:900; display:inline-flex; align-items:center; gap:4px; white-space:nowrap; flex-shrink:0;">${SVG_CHECK_GREEN} ${slide.prog.solved} Solved (${slide.prog.acc}%)</span>`
                : `<span style="background:rgba(255,255,255,0.1); color:#f8fafc; border:1px solid rgba(255,255,255,0.2); padding:4px 9px; border-radius:999px; font-size:10px; font-weight:800; white-space:nowrap; flex-shrink:0;">📂 ${slide.directModules.length} Sections</span>`;

            return `
                <div class="sa-exam-slide" onclick="saJumpToPathEncoded('${encodedExArr}', event)">
                    <div class="sa-exam-banner-card" style="--sa-grad:${slide.grad}; --sa-border:${slide.border}; --sa-orb:${slide.bg};">
                        <div class="sa-banner-orb"></div>

                        <svg class="sa-banner-wave" viewBox="0 0 320 80" preserveAspectRatio="none">
                            <defs>
                                <linearGradient id="saWave_${idx}" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stop-color="${slide.color}" stop-opacity="0.38"/>
                                    <stop offset="100%" stop-color="${slide.color}" stop-opacity="0.0"/>
                                </linearGradient>
                            </defs>
                            <path d="M 0 62 Q 80 24, 160 46 T 320 14 L 320 80 L 0 80 Z" fill="url(#saWave_${idx})"/>
                            <path d="M 0 62 Q 80 24, 160 46 T 320 14" fill="none" stroke="${slide.color}" stroke-width="2.5" stroke-linecap="round"/>
                        </svg>

                        <div style="position:relative; z-index:2; display:flex; justify-content:space-between; align-items:center; gap:8px; height:44px;">
                            <div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">
                                <div style="width:42px; height:42px; border-radius:12px; background:rgba(9,13,22,0.75); border:1.5px solid ${slide.border}; color:${slide.color}; display:flex; align-items:center; justify-content:center; font-size:21px; flex-shrink:0; box-shadow:0 6px 16px rgba(0,0,0,0.5);">
                                    ${slide.icon}
                                </div>
                                <div style="min-width:0; flex:1;">
                                    <h2 style="margin:0; font-size:17.5px; font-weight:900; color:#ffffff; line-height:1.15; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${slide.cleanName}</h2>
                                    <div style="font-size:11px; color:#cbd5e1; margin-top:2px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${subTopicsLine}</div>
                                </div>
                            </div>
                            ${progressPill}
                        </div>

                        <div class="sa-uploaded-chips-wrap">
                            ${uploadedChipsHtml}
                        </div>

                        <div style="position:relative; z-index:2; display:flex; justify-content:space-between; align-items:center; gap:8px; border-top:1px solid rgba(255,255,255,0.12); padding-top:7px; font-size:11.5px; font-weight:800; color:${slide.color}; white-space:nowrap;">
                            <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">Tap any module or open ${slide.cleanName}</span>
                            <span style="flex-shrink:0;">Explore &rarr;</span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        const dotsHtml = exams.map((_, i) => `<span class="sa-carousel-dot ${i === 0 ? 'active' : ''}"></span>`).join('');

        // 2. ORGANISED CATEGORY-WISE STUDY MODULES SHELF
        const catTabsHtml = [
            `<button type="button" class="sa-cat-tab-btn ${activeCat === 'ALL' ? 'active' : ''}" onclick="saSelectModuleCategory('ALL')">All Categories</button>`,
            ...exams.map(exKey => {
                const clean = formatCleanTopicTitle(exKey);
                const safeEx = exKey.replace(/'/g, "\\'");
                return `<button type="button" class="sa-cat-tab-btn ${activeCat === exKey ? 'active' : ''}" onclick="saSelectModuleCategory('${safeEx}')">${clean}</button>`;
            })
        ].join('');

        const allModules = collectUploadedStudyModules(activeCat);
        const moduleColumns = [];
        const colClass = allModules.length <= 3 ? 'sa-module-column sa-module-column-single' : 'sa-module-column';
        for (let i = 0; i < allModules.length; i += 3) {
            const slice = allModules.slice(i, i + 3);
            const rowsHtml = slice.map(item => {
                const encodedArr = encodeURIComponent(JSON.stringify(item.pathArr));
                return `
                    <div class="sa-study-row-card" style="--mod-color:${item.color}; --mod-bg:${item.bg}; --mod-border:${item.border};" onclick="saJumpToPathEncoded('${encodedArr}', event)">
                        <div style="display:flex; align-items:center; gap:11px; min-width:0; flex:1;">
                            <div class="sa-study-row-icon">${item.icon}</div>
                            <div style="min-width:0; flex:1;">
                                <div style="font-size:14.5px; font-weight:800; color:#ffffff; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${item.title}</div>
                                <div style="font-size:11.5px; color:#94a3b8; margin-top:2px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${item.subtitle}</div>
                                <div style="font-size:10.5px; font-weight:800; color:${item.statusColor}; margin-top:3px; display:inline-flex; align-items:center; gap:4px;">${item.statusBadge}</div>
                            </div>
                        </div>
                        <span style="color:${item.color}; font-size:18px; font-weight:900; flex-shrink:0;">&rsaquo;</span>
                    </div>
                `;
            }).join('');
            moduleColumns.push(`<div class="${colClass}">${rowsHtml}</div>`);
        }

        // 3. SMART REVISION & WEAK-SPOT DOCTOR + 60s SPEED BLITZ
        const globalProg = getStudentProgressSummaryForApp('');
        const bmCount = Array.isArray(userBookmarks) ? userBookmarks.length : 0;
        const lastPathClean = globalProg.lastActivePath
            ? globalProg.lastActivePath.split(' > ').map(s => formatCleanTopicTitle(s)).slice(-2).join(' › ')
            : '';
        const lastPathEncoded = globalProg.lastActivePath
            ? encodeURIComponent(JSON.stringify(globalProg.lastActivePath.split(' > ').filter(Boolean)))
            : '';

        const blitzExamPillsHtml = exams.map(exKey => {
            const clean = formatCleanTopicTitle(exKey);
            const isSel = saState.blitzExam === exKey;
            const safeEx = exKey.replace(/'/g, "\\'");
            return `
                <button type="button" onclick="saSelectBlitzExam('${safeEx}')" style="background:${isSel ? '#fdb813' : '#0b0f19'}; color:${isSel ? '#000' : '#cbd5e1'}; border:1px solid ${isSel ? '#fdb813' : 'rgba(255,255,255,0.14)'}; padding:5px 11px; border-radius:8px; font-size:11.5px; font-weight:800; cursor:pointer;">
                    ${clean}
                </button>
            `;
        }).join('');
        const cleanBlitzExam = formatCleanTopicTitle(saState.blitzExam);

        // 4. SEPARATED QUICK LINKS & ESSENTIAL PRACTICE SECTIONS
        const quickLinksList = (window.sidebarConfig && Array.isArray(window.sidebarConfig.quickLinks)) ? window.sidebarConfig.quickLinks : [];
        const essentialList = (window.sidebarConfig && Array.isArray(window.sidebarConfig.essentialPractice)) ? window.sidebarConfig.essentialPractice : [];
        const streakNum = document.getElementById('nav-streak-display')?.innerText || '0';

        let usedColorsQ = new Set();
        const qCardCls = quickLinksList.length <= 1 ? 'sa-quick-card sa-quick-card-single' : 'sa-quick-card';
        const quickLinksCardsHtml = quickLinksList.map((item, idx) => {
            const displayTitle = resolveAdminLinkTitle(item);
            const parentExam = getTopicDisplayName([item.path.split(' > ')[0]], item.path.split(' > ')[0] || 'Resource');
            const encodedPath = encodeURIComponent(item.path);
            const th = getAutoTopicTheme(displayTitle, item.icon || getTopicDisplayIcon(item.path), idx, usedColorsQ, '📚', null, item.path);
            return `
                <div class="${qCardCls}" style="border-left:4px solid ${th.c};" onclick="openSidebarItem('${encodedPath}')">
                    <div style="display:flex; align-items:center; gap:11px; min-width:0; flex:1;">
                        <span style="width:42px; height:42px; border-radius:11px; background:${th.bg}; border:1px solid ${th.border}; color:${th.c}; display:flex; align-items:center; justify-content:center; font-size:20px; flex-shrink:0;">${th.i}</span>
                        <div style="min-width:0; flex:1;">
                            <div style="font-size:14px; font-weight:800; color:#ffffff; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${displayTitle}</div>
                            <div style="font-size:11px; color:#94a3b8; margin-top:2px;">${parentExam} • Quick Link</div>
                        </div>
                    </div>
                    <span style="color:${th.c}; font-weight:900; font-size:18px; flex-shrink:0;">&rsaquo;</span>
                </div>
            `;
        }).join('');

        let usedColorsE = new Set(['#fdb813']);
        const essentialItemsFiltered = essentialList.filter(e => e.path !== 'Daily Quiz Challenge');
        const eCardCls = essentialItemsFiltered.length === 0 ? 'sa-quick-card sa-quick-card-single' : 'sa-quick-card';

        let essentialCardsHtml = `
            <div class="${eCardCls}" style="border-left:4px solid #fdb813;" onclick="jumpToSection(['Daily Quiz Challenge'])">
                <div style="display:flex; align-items:center; gap:11px; min-width:0; flex:1;">
                    <span style="width:42px; height:42px; border-radius:11px; background:rgba(253,184,19,0.18); border:1px solid rgba(253,184,19,0.5); color:#fdb813; display:flex; align-items:center; justify-content:center; font-size:20px; flex-shrink:0;">📅</span>
                    <div style="min-width:0; flex:1;">
                        <div style="font-size:14px; font-weight:900; color:#fdb813; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">Daily Quiz Challenge</div>
                        <div style="font-size:11px; color:#cbd5e1; margin-top:2px;">🔥 <span class="mcqs-synced-streak-num">${streakNum}</span> Day Streak • Play Daily</div>
                    </div>
                </div>
                <span style="color:#fdb813; font-weight:900; font-size:18px; flex-shrink:0;">&rsaquo;</span>
            </div>
        `;

        essentialItemsFiltered.forEach((item, idx) => {
            const displayTitle = resolveAdminLinkTitle(item);
            const parentExam = getTopicDisplayName([item.path.split(' > ')[0]], item.path.split(' > ')[0] || 'Practice');
            const encodedPath = encodeURIComponent(item.path);
            const th = getAutoTopicTheme(displayTitle, item.icon || getTopicDisplayIcon(item.path), idx + 4, usedColorsE, '📝', null, item.path);
            essentialCardsHtml += `
                <div class="sa-quick-card" style="border-left:4px solid ${th.c};" onclick="openSidebarItem('${encodedPath}')">
                    <div style="display:flex; align-items:center; gap:11px; min-width:0; flex:1;">
                        <span style="width:42px; height:42px; border-radius:11px; background:${th.bg}; border:1px solid ${th.border}; color:${th.c}; display:flex; align-items:center; justify-content:center; font-size:20px; flex-shrink:0;">${th.i}</span>
                        <div style="min-width:0; flex:1;">
                            <div style="font-size:14px; font-weight:800; color:#ffffff; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${displayTitle}</div>
                            <div style="font-size:11px; color:#94a3b8; margin-top:2px;">${parentExam} • Essential Practice</div>
                        </div>
                    </div>
                    <span style="color:${th.c}; font-weight:900; font-size:18px; flex-shrink:0;">&rsaquo;</span>
                </div>
            `;
        });

        mc.innerHTML = `
            <div class="page-transition">
                <!-- 1. CONTINUOUS SLIDING EXAM SUITE CAROUSEL -->
                <div class="sa-carousel-section">
                    <div class="sa-carousel-track" id="saHeroCarouselTrack">
                        ${heroSlidesHtml}
                    </div>
                    <div class="sa-carousel-dots">${dotsHtml}</div>
                </div>

                <!-- 1B. DEDICATED HIGHLIGHTED NTA CBT ARENA (MOBILE APP THEME) -->
                <div class="sa-section-block">
                    <div class="sa-feature-full-card" style="background:linear-gradient(150deg, rgba(253,184,19,0.15) 0%, #0e1424 52%, rgba(37,99,235,0.18) 100%); border:1.5px solid rgba(253,184,19,0.55); margin-bottom:4px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; flex-wrap:wrap;">
                            <span style="background:rgba(253,184,19,0.2); color:#fdb813; border:1px solid rgba(253,184,19,0.5); padding:3px 9px; border-radius:999px; font-size:10px; font-weight:900;">🖥️ OFFICIAL NTA CBT ARENA</span>
                            <span style="font-size:10.5px; font-weight:800; color:${currentUser ? '#10b981' : '#f59e0b'};">${currentUser ? '✅ Ready • Signed In' : '🔐 Sign-In Required'}</span>
                        </div>
                        <h3 style="margin:0 0 4px 0; font-size:17px; font-weight:900; color:#ffffff;">Full-Length NTA CBT Mock Exams</h3>
                        <p style="margin:0 0 11px 0; font-size:12px; color:#cbd5e1; line-height:1.45;">
                            Exact NEET (180Q/180m) &amp; JEE (75Q/180m) weightage, real Easy/Med/Hard mix, 5-color palette, zero repeated correct Qs &amp; AIR Leaderboard.
                        </p>
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:11px;">
                            ${exams.filter(ex => !/\bboards?\b|general\s*knowledge|\bgk\b/i.test(`${ex} ${formatCleanTopicTitle(ex)}`)).slice(0, 2).map(ex => {
                                const clean = formatCleanTopicTitle(ex);
                                const isNeet = /neet/i.test(clean);
                                const safeEx = ex.replace(/'/g, "\\'");
                                return `
                                    <div onclick="window.openCbtArena('tests', '${safeEx}')" style="background:rgba(9,13,22,0.85); border:1px solid ${isNeet ? 'rgba(16,185,129,0.45)' : 'rgba(56,189,248,0.45)'}; border-radius:11px; padding:10px; cursor:pointer;">
                                        <div style="font-size:13px; font-weight:900; color:#ffffff;">${isNeet ? '🩺' : '🚀'} ${clean}</div>
                                        <div style="font-size:10.5px; color:${isNeet ? '#10b981' : '#38bdf8'}; font-weight:800; margin-top:2px;">${isNeet ? '180Q • 180m • 720M' : (/jee/i.test(clean) ? '75Q • 180m • 300M' : '100Q • 120m • 400M')}</div>
                                    </div>`;
                            }).join('')}
                        </div>
                        <div style="display:flex; gap:8px;">
                            <button type="button" onclick="window.openCbtArena('tests')" style="flex:1.5; background:linear-gradient(135deg, #fdb813, #f59e0b); color:#000; border:none; padding:10px 12px; border-radius:11px; font-size:12.5px; font-weight:900; cursor:pointer;">🖥️ Open CBT Arena &rarr;</button>
                            <button type="button" onclick="window.openCbtArena('leaderboard')" style="flex:1; background:rgba(56,189,248,0.16); color:#38bdf8; border:1px solid rgba(56,189,248,0.45); padding:10px 10px; border-radius:11px; font-size:12px; font-weight:800; cursor:pointer;">🏆 AIR Board</button>
                        </div>
                    </div>
                </div>

                <!-- 2. ORGANISED CATEGORY-WISE STUDY MODULES -->
                <div class="sa-section-block">
                    <div class="sa-section-header">
                        <h3 class="sa-section-title">
                            <span style="color:#fdb813;">▎</span> Explore Study Modules
                        </h3>
                        <button type="button" onclick="document.getElementById('saModulesSwipeTrack')?.scrollBy({left: 280, behavior: 'smooth'})" style="background:#151c2c; color:#fdb813; border:1px solid rgba(253,184,19,0.35); border-radius:999px; padding:4px 11px; font-size:11px; font-weight:800;">Swipe &rarr;</button>
                    </div>
                    <div class="sa-cat-tabs-row">${catTabsHtml}</div>
                    <div class="sa-modules-Redesign-track" id="saModulesSwipeTrack">
                        ${moduleColumns.join('')}
                    </div>
                </div>

                <!-- 3. ORGANISED STUDY TOOLS (CONTINUE BANNER + CUSTOM MOCK BUILDER + MISTAKE CLINIC + 60s BLITZ) -->
                <div class="sa-section-block">
                    ${lastPathClean ? `
                        <div onclick="saResumeLastActiveChapter('${lastPathEncoded}')" style="background:linear-gradient(145deg, rgba(16,185,129,0.16), #0d1524); border:1.5px solid rgba(16,185,129,0.45); border-radius:16px; padding:12px 14px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center; gap:10px; cursor:pointer; box-shadow:0 8px 22px rgba(0,0,0,0.45);">
                            <div style="min-width:0; flex:1;">
                                <div style="font-size:10px; font-weight:900; color:#10b981; text-transform:uppercase; letter-spacing:0.4px;">▶️ Continue Where You Left Off</div>
                                <div style="font-size:13.5px; font-weight:800; color:#ffffff; margin-top:2px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${lastPathClean}</div>
                                <div style="font-size:11px; color:#94a3b8; margin-top:1px;">${globalProg.lastActiveAnswered} question${globalProg.lastActiveAnswered === 1 ? '' : 's'} saved in session</div>
                            </div>
                            <span style="background:#10b981; color:#000000; padding:7px 13px; border-radius:10px; font-size:11.5px; font-weight:900; flex-shrink:0;">Resume &rarr;</span>
                        </div>
                    ` : ''}

                    <!-- CARD A: DEDICATED CUSTOM MOCK BUILDER -->
                    <div id="saAppCustomMockMount"></div>

                    <!-- CARD B: DEDICATED MISTAKE & REVISION CLINIC (ONLY REVISION TOOLS) -->
                    <div class="sa-feature-full-card" style="border-color:rgba(56,189,248,0.42);">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
                            <span style="background:rgba(56,189,248,0.16); color:#38bdf8; border:1px solid rgba(56,189,248,0.45); padding:3px 9px; border-radius:999px; font-size:10px; font-weight:900;">🩺 MISTAKE &amp; REVISION CLINIC</span>
                            <span style="font-size:11px; font-weight:800; color:#10b981; display:inline-flex; align-items:center; gap:4px;">${SVG_CHECK_GREEN} ${globalProg.solved} Tracked (${globalProg.acc}%)</span>
                        </div>

                        <h3 style="margin:0 0 4px 0; font-size:16.5px; font-weight:900; color:#ffffff;">Fix Weak Spots &amp; Revise</h3>
                        <p style="margin:0 0 12px 0; font-size:12px; color:#94a3b8; line-height:1.4;">Re-attempt questions you got wrong or skipped in submitted quizzes, or review your personal Doubt Diary.</p>

                        <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:8px;">
                            <div onclick="saLaunchMobileClinicMode('WRONG')" style="background:#0b0f19; border:1px solid rgba(239,68,68,0.42); border-radius:12px; padding:10px 6px; text-align:center; cursor:pointer;">
                                <div style="font-size:16px; font-weight:900; color:#ef4444; display:inline-flex; align-items:center; gap:4px;">${SVG_CROSS_RED} ${globalProg.wrong}</div>
                                <div style="font-size:10.5px; font-weight:800; color:#e2e8f0; margin-top:3px;">Wrong MCQs</div>
                                <div style="font-size:9.5px; color:#ef4444; margin-top:2px; font-weight:700;">${globalProg.wrong > 0 ? 'Fix Now →' : 'All Clear'}</div>
                            </div>
                            <div onclick="saLaunchMobileClinicMode('SKIPPED')" style="background:#0b0f19; border:1px solid rgba(234,179,8,0.42); border-radius:12px; padding:10px 6px; text-align:center; cursor:pointer;">
                                <div style="font-size:16px; font-weight:900; color:#eab308;">⏭️ ${globalProg.skipped}</div>
                                <div style="font-size:10.5px; font-weight:800; color:#e2e8f0; margin-top:3px;">Skipped</div>
                                <div style="font-size:9.5px; color:#eab308; margin-top:2px; font-weight:700;">${globalProg.skipped > 0 ? 'Retry →' : 'None Left'}</div>
                            </div>
                            <div onclick="window.location.hash='#/diary'" style="background:#0b0f19; border:1px solid rgba(56,189,248,0.42); border-radius:12px; padding:10px 6px; text-align:center; cursor:pointer;">
                                <div style="font-size:16px; font-weight:900; color:#38bdf8;">📔</div>
                                <div style="font-size:10.5px; font-weight:800; color:#e2e8f0; margin-top:3px;">Doubt Diary</div>
                                <div style="font-size:9.5px; color:#38bdf8; margin-top:2px; font-weight:700;">Open Notes &rarr;</div>
                            </div>
                        </div>
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:10px;">
                            <button type="button" onclick="window.openRevisionHub('srs')" style="background:rgba(16,185,129,0.16); color:#10b981; border:1px solid rgba(16,185,129,0.45); padding:9px 8px; border-radius:10px; font-size:11.5px; font-weight:900; cursor:pointer;">
                                🧠 SRS (${typeof window.getMcqsSrsDueCount === 'function' ? window.getMcqsSrsDueCount().due : 0} Due)
                            </button>
                            <button type="button" onclick="window.openRevisionHub('flashcards')" style="background:rgba(168,85,247,0.18); color:#c084fc; border:1px solid rgba(168,85,247,0.45); padding:9px 8px; border-radius:10px; font-size:11.5px; font-weight:900; cursor:pointer;">
                                🃏 3D Flashcards
                            </button>
                        </div>
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:8px;">
                            <button type="button" onclick="window.openLiveAits()" style="background:rgba(239,68,68,0.2); color:#fca5a5; border:1px solid rgba(239,68,68,0.52); padding:9px 8px; border-radius:10px; font-size:11.5px; font-weight:900; cursor:pointer;">
                                🔴 Live Sunday AITS
                            </button>
                            <button type="button" onclick="window.openChallengeHub()" style="background:rgba(249,115,22,0.18); color:#fdba74; border:1px solid rgba(249,115,22,0.48); padding:9px 8px; border-radius:10px; font-size:11.5px; font-weight:900; cursor:pointer;">
                                ⚔️ 1v1 Friend Battle
                            </button>
                        </div>
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:8px;">
                            <button type="button" onclick="window.openStudyPlanner()" style="background:rgba(249,115,22,0.18); color:#fb923c; border:1px solid rgba(249,115,22,0.48); padding:9px 8px; border-radius:10px; font-size:11.5px; font-weight:900; cursor:pointer;">
                                🍅 Focus Planner
                            </button>
                            <button type="button" onclick="window.openFormulaHub()" style="background:rgba(56,189,248,0.16); color:#38bdf8; border:1px solid rgba(56,189,248,0.45); padding:9px 8px; border-radius:10px; font-size:11.5px; font-weight:900; cursor:pointer;">
                                📐 Formula Hub
                            </button>
                        </div>
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:8px;">
                            <button type="button" onclick="window.openRankPredictor('neet')" style="background:rgba(16,185,129,0.14); color:#34d399; border:1px solid rgba(16,185,129,0.42); padding:9px 8px; border-radius:10px; font-size:11.5px; font-weight:900; cursor:pointer;">
                                🩺 NEET Rank Predictor
                            </button>
                            <button type="button" onclick="window.openRankPredictor('jee')" style="background:rgba(56,189,248,0.14); color:#38bdf8; border:1px solid rgba(56,189,248,0.42); padding:9px 8px; border-radius:10px; font-size:11.5px; font-weight:900; cursor:pointer;">
                                🚀 JEE %ile Predictor
                            </button>
                        </div>
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:8px;">
                            <button type="button" onclick="window.openSyllabusTracker()" style="background:rgba(16,185,129,0.16); color:#34d399; border:1px solid rgba(16,185,129,0.45); padding:9px 8px; border-radius:10px; font-size:11.5px; font-weight:900; cursor:pointer;">
                                🗺️ Syllabus Matrix
                            </button>
                            <button type="button" onclick="window.openMistakeNotebook()" style="background:rgba(239,68,68,0.14); color:#fca5a5; border:1px solid rgba(239,68,68,0.42); padding:9px 8px; border-radius:10px; font-size:11.5px; font-weight:900; cursor:pointer;">
                                📓 Mistake Book (${window.McqsMistakeBook ? window.McqsMistakeBook.getCount() : 0})
                            </button>
                        </div>
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:8px;">
                            <button type="button" onclick="window.openOfflineHub('offline')" style="background:rgba(56,189,248,0.14); color:#38bdf8; border:1px solid rgba(56,189,248,0.42); padding:9px 8px; border-radius:10px; font-size:11.5px; font-weight:900; cursor:pointer;">
                                📥 Offline (${typeof window.getOfflineChaptersManifest === 'function' ? Object.keys(window.getOfflineChaptersManifest()).length : 0})
                            </button>
                            <button type="button" onclick="window.openOfflineHub('reminders')" style="background:rgba(253,184,19,0.14); color:#fdb813; border:1px solid rgba(253,184,19,0.42); padding:9px 8px; border-radius:10px; font-size:11.5px; font-weight:900; cursor:pointer;">
                                🔔 Push Alerts
                            </button>
                        </div>
                    </div>

                    <!-- CARD C: 60-SECOND SPEED BLITZ -->
                    <div class="sa-feature-full-card" style="border-color:rgba(253,184,19,0.42); margin-bottom:4px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                            <span style="background:rgba(253,184,19,0.18); color:#fdb813; border:1px solid rgba(253,184,19,0.45); padding:3px 9px; border-radius:999px; font-size:10px; font-weight:900;">⚡ 60-SECOND SPEED CHALLENGE</span>
                            <span style="font-size:11px; font-weight:900; color:#fdb813;">🏆 Best: ${saState.blitzBestScore} pts (${saState.blitzBestAcc}% Acc)</span>
                        </div>

                        <h3 style="margin:0 0 4px 0; font-size:16.5px; font-weight:900; color:#ffffff;">60-Second Rapid Reflex Blitz</h3>
                        <p style="margin:0 0 10px 0; font-size:12px; color:#94a3b8; line-height:1.4;">Select your target exam below and solve as many MCQs as you can in 60 seconds. 3 correct answers in a row unlocks 🔥 2x Combo Points!</p>

                        <div style="margin-bottom:12px;">
                            <div style="font-size:10px; font-weight:800; color:#94a3b8; text-transform:uppercase; margin-bottom:6px;">Select Exam for 60s Blitz:</div>
                            <div style="display:flex; gap:6px; flex-wrap:wrap;">${blitzExamPillsHtml}</div>
                        </div>

                        <button type="button" id="btnStartOrganizedBlitz" onclick="launchOrganized60sBlitz()" style="width:100%; background:linear-gradient(135deg, #fdb813, #f59e0b); color:#000; border:none; padding:11px 16px; border-radius:12px; font-size:13px; font-weight:900; cursor:pointer; box-shadow:0 6px 18px rgba(253,184,19,0.3);">
                            ⚡ Start 60s ${cleanBlitzExam} Blitz Now &rarr;
                        </button>
                    </div>
                </div>

                <!-- 4. PART A: QUICK LINKS (Strictly Separated as per Admin Panel!) -->
                <div class="sa-section-block">
                    <div class="sa-section-header">
                        <h3 class="sa-section-title">
                            <span style="color:#a855f7;">▎</span> 📚 Quick Links
                        </h3>
                        <span style="font-size:10.5px; color:#c084fc; font-weight:800;">Direct Study Material</span>
                    </div>
                    <div class="sa-quick-horiz-track">
                        ${quickLinksCardsHtml || '<div style="color:#64748b; font-size:12px; padding:6px;">No quick links configured in Admin Panel.</div>'}
                    </div>
                </div>

                <!-- 5. PART B: ESSENTIAL PRACTICE (Strictly Separated as per Admin Panel!) -->
                <div class="sa-section-block">
                    <div class="sa-section-header">
                        <h3 class="sa-section-title">
                            <span style="color:#fdb813;">▎</span> ⚡ Essential Practice
                        </h3>
                        <span style="font-size:10.5px; color:#fdb813; font-weight:800;">Daily Quiz &amp; PYQs</span>
                    </div>
                    <div class="sa-quick-horiz-track">
                        ${essentialCardsHtml}
                    </div>
                </div>
            </div>
        `;

        const track = document.getElementById('saHeroCarouselTrack');
        if (track) {
            track.addEventListener('touchstart', () => { saState.isTouchingCarousel = true; }, { passive: true });
            track.addEventListener('touchend', () => {
                setTimeout(() => { saState.isTouchingCarousel = false; }, 1400);
            }, { passive: true });
           track.addEventListener('scroll', () => {
                const slideW = track.querySelector('.sa-exam-slide')?.offsetWidth || 290;
                const idx = Math.round(track.scrollLeft / (slideW + 12));
                saState.activeSlideIdx = idx;
                updateSaCarouselDots(idx);
            }, { passive: true });
        }

renderSaAppCustomMockCard();
        startStudyHeroCarousel();
        return true;
    }

   window.McqsViewDispatcher.register({
        beforeRender: (ctx) => {
            injectStudyMobileAppStyles();
            upgradeNavbarSearchButtonLogo();
            repairAndEnhanceMobileAppDock();
            attachGlobalObservers();
            bindQuestionOnlyAISuggestions();
            if (!(ctx.mode === 'mobile-app' && ctx.isRootHome)) {
                document.body.classList.remove('mcqs-study-app-active');
                if (saState.carouselTimer) {
                    clearInterval(saState.carouselTimer);
                    saState.carouselTimer = null;
                }
            }
        },
        home: {
            'mobile-app': renderStudyMobileAppHome
        },
        afterRender: () => {
            repairAndEnhanceMobileAppDock();
            enforceNavigationBarsVisibility();
            setTimeout(modernizeQuizFooterCommandBar, 60);
        }
    });

    window.addEventListener('DOMContentLoaded', () => {
        injectStudyMobileAppStyles();
        attachGlobalObservers();
        bindQuestionOnlyAISuggestions();
        enforceNavigationBarsVisibility();
        modernizeQuizFooterCommandBar();
    });

    window.addEventListener('load', () => {
        attachGlobalObservers();
        bindQuestionOnlyAISuggestions();
        enforceNavigationBarsVisibility();
        modernizeQuizFooterCommandBar();
    });

    if (document.readyState === 'complete' || document.readyState === 'interactive') {
        setTimeout(() => {
            injectStudyMobileAppStyles();
            upgradeNavbarSearchButtonLogo();
            repairAndEnhanceMobileAppDock();
            attachGlobalObservers();
            bindQuestionOnlyAISuggestions();
            enforceNavigationBarsVisibility();
            modernizeQuizFooterCommandBar();
        }, 140);
    }
})();
// ==========================================
// 9. COMPLETE UI MODERNIZATION SUITE (PC + MOBILE)
//    Modernizes: Custom Practice (Step 1 & 2), Start Quiz / Empty Folder Screens,
//    PDF Resources, Bookmarks, Doubt Diary, Results/Review & Modals
// ==========================================
(function initMCQsPrepRemainingViewsModernizerV1() {
    if (window._mcqsRemainingViewsModernizerV1) return;
    window._mcqsRemainingViewsModernizerV1 = true;

    function injectModernizedRemainingViewsCSS() {
        if (window.__mcqsDesignSystem2Active || document.getElementById('mcqs-modern-remaining-views-css')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-modern-remaining-views-css';
        st.textContent = `
            .mv-shell {
                display: flex;
                flex-direction: column;
                gap: 16px;
                width: 100%;
                max-width: 1120px;
                margin: 0 auto;
                box-sizing: border-box;
            }
            .mv-stepper {
                display: inline-flex;
                align-items: center;
                gap: 8px;
                flex-wrap: wrap;
                margin-top: 10px;
            }
            .mv-step-chip {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                padding: 4px 11px;
                border-radius: 999px;
                font-size: 11px;
                font-weight: 800;
                background: var(--bg-inset);
                border: 1px solid var(--border-strong);
                color: var(--text-secondary);
            }
            .mv-step-chip.active {
                background: var(--accent-soft);
                border-color: var(--accent-border);
                color: var(--accent-primary);
            }
            .mv-step-chip.done {
                background: var(--status-success-bg);
                border-color: var(--status-success-border);
                color: var(--status-success);
            }
            .mv-panel {
                background: var(--bg-card);
                border: 1px solid var(--border-subtle);
                border-radius: 18px;
                padding: 20px;
                box-shadow: var(--shadow-card);
                box-sizing: border-box;
                color: var(--text-primary);
            }
            .mv-subcard {
                background: var(--bg-elevated);
                border: 1px solid var(--border-subtle);
                border-radius: 12px;
                padding: 12px 14px;
            }
            .mv-panel-head {
                display: flex;
                justify-content: space-between;
                align-items: center;
                flex-wrap: wrap;
                gap: 10px;
                margin-bottom: 14px;
                padding-bottom: 10px;
                border-bottom: 1px solid var(--border-subtle);
            }
            .mv-panel-title {
                margin: 0;
                font-size: 13.5px;
                font-weight: 900;
                color: var(--text-primary);
                text-transform: uppercase;
                letter-spacing: 0.5px;
                display: inline-flex;
                align-items: center;
                gap: 8px;
            }
            .mv-action-pill {
                background: var(--bg-inset);
                border: 1px solid var(--border-strong);
                color: var(--text-primary);
                border-radius: 999px;
                padding: 5px 12px;
                font-size: 11.5px;
                font-weight: 800;
                cursor: pointer;
                transition: all 0.16s ease;
                font-family: inherit;
            }
            .mv-action-pill:hover {
                border-color: var(--accent-primary);
                color: var(--accent-primary);
            }
            .mv-action-pill.gold {
                background: var(--accent-soft);
                border-color: var(--accent-border);
                color: var(--accent-primary);
            }
            :root[data-theme="light"] .mcqs-btn-glass {
                background: var(--bg-inset);
                color: var(--text-primary);
                border-color: var(--border-strong);
            }

            /* Custom Practice Step 2 Grids & Cards */
            .cw-multi-grid {
                display: grid !important;
                grid-template-columns: repeat(auto-fill, minmax(225px, 1fr)) !important;
                gap: 10px !important;
                max-height: 310px;
                overflow-y: auto;
                padding-right: 4px;
            }
            .cw-check-card {
                display: flex !important;
                align-items: center !important;
                gap: 10px !important;
                background: var(--bg-elevated) !important;
                border: 1.5px solid var(--border-subtle) !important;
                border-radius: 12px !important;
                padding: 11px 13px !important;
                cursor: pointer !important;
                color: var(--text-primary) !important;
                font-size: 13px !important;
                font-weight: 700 !important;
                transition: all 0.16s ease !important;
                user-select: none !important;
                box-sizing: border-box !important;
            }
            .cw-check-card:hover {
                border-color: var(--accent-border) !important;
                background: var(--bg-hover) !important;
            }
            .cw-check-card.selected {
                background: var(--accent-soft) !important;
                border-color: var(--accent-primary) !important;
                color: var(--text-primary) !important;
                box-shadow: 0 4px 14px var(--accent-glow) !important;
            }
            .cw-check-card input[type="checkbox"] {
                width: 17px !important;
                height: 17px !important;
                accent-color: var(--accent-primary) !important;
                flex-shrink: 0 !important;
                margin: 0 !important;
                cursor: pointer !important;
            }
            .cw-chapter-search-wrap { position: relative; margin-bottom: 12px; }
            .cw-chapter-search-input {
                width: 100% !important;
                background: var(--bg-inset) !important;
                border: 1.5px solid var(--border-strong) !important;
                border-radius: 12px !important;
                padding: 11px 14px !important;
                color: var(--text-primary) !important;
                font-size: 13.5px !important;
                outline: none !important;
                box-sizing: border-box !important;
                margin-bottom: 0 !important;
            }
            .cw-chapter-search-input:focus {
                border-color: var(--accent-primary) !important;
                box-shadow: 0 0 0 3px var(--accent-soft) !important;
            }
            .cw-chapter-suggestions {
                display: none;
                position: absolute;
                top: calc(100% + 6px);
                left: 0;
                right: 0;
                background: var(--bg-card);
                border: 1px solid var(--accent-border);
                border-radius: 12px;
                max-height: 260px;
                overflow-y: auto;
                z-index: 950;
                box-shadow: var(--shadow-dropdown);
            }
            .cw-chapter-sug-item {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 10px;
                padding: 11px 14px;
                border-bottom: 1px solid var(--border-subtle);
                cursor: pointer;
                font-size: 13px;
                color: var(--text-primary);
            }
            .cw-chapter-sug-item:hover { background: var(--accent-soft); }
            .mv-quick-pills-row { display: flex; gap: 7px; flex-wrap: wrap; margin-bottom: 10px; }
            .mv-quick-pill {
                flex: 1;
                min-width: 58px;
                background: var(--bg-inset);
                border: 1px solid var(--border-strong);
                color: var(--text-secondary);
                border-radius: 10px;
                padding: 8px 10px;
                font-size: 12px;
                font-weight: 800;
                cursor: pointer;
                text-align: center;
                transition: all 0.15s ease;
                font-family: inherit;
            }
            .mv-quick-pill.active {
                background: var(--accent-primary);
                color: var(--accent-on-primary);
                border-color: var(--accent-primary);
                box-shadow: 0 4px 14px var(--accent-glow);
            }
            .mv-sticky-launch-bar {
                display: flex;
                gap: 12px;
                flex-wrap: wrap;
                padding-top: 14px;
                border-top: 1px solid var(--border-subtle);
            }
            .mv-endpoint-actions {
                display: flex;
                gap: 10px;
                align-items: stretch;
                width: 100%;
                box-sizing: border-box;
            }
            .mv-endpoint-actions .mv-btn-primary {
                flex: 2;
                min-width: 0;
                max-width: 100%;
                padding: 13px 16px;
                font-size: 14.5px;
                white-space: normal;
                text-align: center;
                line-height: 1.25;
                box-sizing: border-box;
            }
            .mv-endpoint-actions .mv-btn-secondary {
                flex: 1;
                min-width: 108px;
                max-width: 100%;
                padding: 13px 14px;
                font-size: 13.5px;
                white-space: nowrap;
                box-sizing: border-box;
            }
            .mv-compact-two-col { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
            .mv-weightage-bar {
                display: flex;
                width: 100%;
                height: 7px;
                border-radius: 999px;
                overflow: hidden;
                background: var(--bg-track);
                margin-top: 9px;
                gap: 2px;
            }
            @media (max-width: 480px) {
                .mv-endpoint-actions { flex-direction: column; }
                .mv-endpoint-actions .mv-btn-primary,
                .mv-endpoint-actions .mv-btn-secondary { width: 100%; flex: none; }
            }
            @media (max-width: 768px) {
                .mv-panel { padding: 15px 14px; border-radius: 15px; }
                .cw-multi-grid { grid-template-columns: 1fr !important; max-height: 260px; }
                .review-item { padding: 14px !important; }
            }
        `;
        document.head.appendChild(st);
    }

    const MODERN_MATH_DELIMS = [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\(', right: '\\)', display: false },
        { left: '\\[', right: '\\]', display: true }
    ];

    function safeRenderMath(el) {
        if (el && typeof renderMathInElement === 'function') {
            renderMathInElement(el, { delimiters: MODERN_MATH_DELIMS, throwOnError: false });
        }
    }

    function getModernMarkingMeta(rootExam) {
        const lower = String(rootExam || '').toLowerCase();
        if (lower.includes('neet') || lower.includes('jee')) {
            return { badge: '✔ +4 Correct • ✖ −1 Negative', color: 'var(--status-warning)' };
        }
        return { badge: '✔ +1 Correct • No Negative Marking', color: 'var(--status-success)' };
    }

    function getActiveRootExamsForModernUI() {
        const deletedSet = new Set((typeof topicOverrides !== 'undefined' && topicOverrides && topicOverrides.deletedPaths) || []);
        const keys = new Set(Object.keys(typeof appData !== 'undefined' ? appData : {}));
        if (typeof customTopicTypes !== 'undefined') {
            Object.keys(customTopicTypes).forEach(dbKey => {
                if (deletedSet.has(dbKey)) return;
                const root = dbKey.split(' > ')[0];
                if (root && !deletedSet.has(root)) keys.add(root);
            });
        }
        return Array.from(keys).filter(k => k && k !== 'Daily Quiz Challenge' && !deletedSet.has(k));
    }

    // 1. MODERNIZED CUSTOM PRACTICE STEP 1
    cwStep1 = function() {
        injectModernizedRemainingViewsCSS();
        document.body.classList.add('hide-ai-btn');
        document.body.classList.add('hide-bottom-bar');

        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = 'Home / Custom Practice';

        const excludedSet = new Set((window.customPracticeConfig && Array.isArray(window.customPracticeConfig.excludedExams)) ? window.customPracticeConfig.excludedExams : []);
        const rootKeys = getActiveRootExamsForModernUI().filter(k => !excludedSet.has(k));

        let usedColors = new Set();
        let usedIcons = new Set();

        const examCardsHtml = rootKeys.map((k, idx) => {
            const cleanKey = typeof getTopicDisplayName === 'function' ? getTopicDisplayName([k], k) : formatCleanTopicTitle(k);
            const customIcon = typeof getTopicDisplayIcon === 'function' ? getTopicDisplayIcon([k]) : null;
            const safeKey = k.replace(/'/g, "\\'");
            const th = getAutoTopicTheme(cleanKey, customIcon, idx, usedColors, '🎯', usedIcons, k);
            const catalog = typeof buildCwCatalogForExam === 'function' ? buildCwCatalogForExam(k) : [];
            const subjCount = catalog.length;
            const chapCount = catalog.reduce((acc, s) => acc + (Array.isArray(s.chapters) ? s.chapters.length : 0), 0);
            const subjPreview = catalog.slice(0, 4).map(s => {
                const sLabel = typeof getTopicDisplayName === 'function' ? getTopicDisplayName(s.fullPath, s.label) : formatCleanTopicTitle(s.label);
                return `<span class="mcqs-subfolder-chip" style="border-color:${th.border}; background:${th.bg}; pointer-events:none;">${sLabel}</span>`;
            }).join('');

            return `
                <div class="mcqs-modern-subtopic-card" style="--topic-color:${th.c}; --topic-bg:${th.bg}; --topic-border:${th.border}; --topic-glow:${th.glow};" onclick="cwSetPath('${safeKey}')">
                    <div>
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:10px;">
                            <div style="display:flex; align-items:center; gap:12px; min-width:0;">
                                ${th.i === 'NONE' ? '' : `<div style="width:46px; height:46px; border-radius:13px; background:${th.bg}; border:1.5px solid ${th.border}; color:${th.c}; display:flex; align-items:center; justify-content:center; font-size:22px; flex-shrink:0;">${th.i}</div>`}
                                <div style="min-width:0;">
                                    <div style="font-size:17.5px; font-weight:900; color:var(--text-primary); line-height:1.2;">${cleanKey}</div>
                                    <div style="font-size:11.5px; color:var(--text-secondary); margin-top:3px;">${subjCount > 0 ? `${subjCount} Subject${subjCount === 1 ? '' : 's'} • ${chapCount || 'All'} Chapters` : 'Custom Mock Test Ready'}</div>
                                </div>
                            </div>
                            <span style="font-size:10.5px; font-weight:800; background:${th.bg}; color:${th.c}; border:1px solid ${th.border}; padding:3px 9px; border-radius:999px; white-space:nowrap;">20–250 MCQs</span>
                        </div>
                        ${subjPreview ? `<div class="mcqs-subfolder-chip-row" style="margin-top:8px;">${subjPreview}${subjCount > 4 ? `<span style="font-size:10.5px; color:var(--text-secondary); align-self:center; font-weight:700;">+${subjCount - 4} more</span>` : ''}</div>` : ''}
                    </div>

                    <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid var(--border-subtle); padding-top:10px; margin-top:14px; font-size:12px; font-weight:900; color:${th.c};">
                        <span>Configure ${cleanKey} Mock Test</span>
                        <span>Select &rarr;</span>
                    </div>
                </div>
            `;
        }).join('');

        mc.innerHTML = `
            <div class="mv-shell page-transition">
                <div class="mcqs-inner-command-header" style="margin-bottom:0;">
                    <div class="mcqs-crumb-bar">
                        <span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span>
                        <span style="color:var(--text-muted-soft); font-size:12px;">›</span>
                        <span class="mcqs-crumb-pill active">🎯 Custom Practice Studio</span>
                    </div>

                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                        <div style="display:flex; align-items:center; gap:13px;">
                            <div style="width:48px; height:48px; border-radius:14px; background:var(--status-warning-bg); border:1.5px solid var(--status-warning-border); display:flex; align-items:center; justify-content:center; font-size:24px; flex-shrink:0;">🎯</div>
                            <div>
                                <h1 style="margin:0; font-size:clamp(20px, 2.5vw, 27px); font-weight:900; color:var(--text-primary); line-height:1.15;">Custom Practice Setup</h1>
                                <div style="font-size:12.5px; color:var(--text-secondary); margin-top:3px;">Mix multiple subjects &amp; chapters, choose your difficulty tier, and generate a tailored 20–250 MCQ mock test.</div>
                            </div>
                        </div>
                        <button type="button" class="mv-action-pill" onclick="goHome()">❮ Back to Home</button>
                    </div>

                    <div class="mv-stepper">
                        <span class="mv-step-chip active">1. Select Target Exam</span>
                        <span style="color:var(--text-muted-soft);">›</span>
                        <span class="mv-step-chip">2. Subjects, Chapters &amp; Launch</span>
                    </div>
                </div>

                <div class="mcqs-inner-subtopics-grid">
                    ${examCardsHtml || `<div class="mv-panel" style="grid-column:1 / -1; text-align:center; color:var(--text-secondary);">No exams enabled for Custom Practice yet.</div>`}
                </div>
            </div>
        `;
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    // 2. MODERNIZED CUSTOM PRACTICE STEP 2
    window.cwSetQuickDiff = function(diffVal) {
        const sel = document.getElementById('cwDiffSelect');
        if (sel) sel.value = diffVal;
        document.querySelectorAll('.cw-diff-quick-pill').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.diff === diffVal);
        });
    };

    window.cwSetQuickCount = function(numVal) {
        const inp = document.getElementById('cwNum');
        if (inp) inp.value = String(numVal);
        document.querySelectorAll('.cw-count-quick-pill').forEach(btn => {
            btn.classList.toggle('active', Number(btn.dataset.count) === Number(numVal));
        });
        if (typeof cwValidateLimit === 'function') cwValidateLimit();
    };

    cwStep2 = function() {
        injectModernizedRemainingViewsCSS();
        document.body.classList.add('hide-ai-btn');
        document.body.classList.add('hide-bottom-bar');

        const mc = document.getElementById('dynamic-content');
        if (!mc) return;

        const cleanExam = typeof getTopicDisplayName === 'function' ? getTopicDisplayName([cwPath], cwPath) : formatCleanTopicTitle(cwPath);
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = `Home / Custom Practice / ${cleanExam}`;

        if (!appData[cwPath]) {
            mc.innerHTML = `
                <div class="mv-shell page-transition">
                    <div class="mv-panel" style="text-align:center; padding:38px 20px;">
                        <div style="font-size:40px; margin-bottom:8px;">⚠️</div>
                        <h2 style="margin:0 0 8px 0; color:var(--text-primary);">Exam Category Not Found</h2>
                        <p style="color:var(--text-secondary); margin-bottom:20px;">Please pick an active exam category to configure your custom mock test.</p>
                        <button class="mcqs-btn-gold" onclick="cwStep1()">❮ Back to Exam Selection</button>
                    </div>
                </div>`;
            return;
        }

        cwSubjectCatalog = buildCwCatalogForExam(cwPath).map(s => ({
            ...s,
            label: typeof getTopicDisplayName === 'function' ? getTopicDisplayName(s.fullPath, s.label) : formatCleanTopicTitle(s.label),
            chapters: Array.isArray(s.chapters)
                ? s.chapters.map(c => ({
                    ...c,
                    label: typeof getTopicDisplayName === 'function' ? getTopicDisplayName(c.fullPath, c.label) : formatCleanTopicTitle(c.label)
                }))
                : []
        }));

        if (cwSelectedSubjects.length === 0 && cwSubjectCatalog.length > 0) {
            cwSelectedSubjects = [cwSubjectCatalog[0].fullPath];
        }

        const examIcon = typeof getTopicDisplayIcon === 'function' ? getTopicDisplayIcon([cwPath]) : null;
        const examTheme = getAutoTopicTheme(cleanExam, examIcon, 0, null, '🎯', null, cwPath);

        let usedSubjColors = new Set();
        let usedSubjIcons = new Set();
        const subjectsGridHtml = cwSubjectCatalog.map((s, idx) => {
            const isChecked = cwSelectedSubjects.includes(s.fullPath);
            const cIcon = typeof getTopicDisplayIcon === 'function' ? getTopicDisplayIcon(s.fullPath) : null;
            const iconObj = getAutoTopicTheme(s.label, cIcon, idx, usedSubjColors, '📘', usedSubjIcons, s.fullPath);
            const chapCount = Array.isArray(s.chapters) ? s.chapters.length : 0;
            return `
                <label class="cw-check-card ${isChecked ? 'selected' : ''}" id="cwSubjCard_${idx}" style="--topic-color:${iconObj.c}; --topic-bg:${iconObj.bg}; --topic-border:${iconObj.border}; --topic-glow:${iconObj.glow}; border-left:4px solid ${iconObj.c} !important;">
                    <input type="checkbox" value="${s.fullPath.replace(/"/g, '&quot;')}" ${isChecked ? 'checked' : ''} onchange="cwToggleSubject(this, ${idx})">
                    <div style="min-width:0; flex:1;">
                        <div style="font-size:13.5px; font-weight:800; color:var(--text-primary); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${iconObj.i === 'NONE' ? '' : `${iconObj.i} `}${s.label}</div>
                        <div style="font-size:10.5px; color:var(--text-secondary); margin-top:2px;">${chapCount > 0 ? `${chapCount} Chapters` : 'Direct Practice'}</div>
                    </div>
                </label>`;
        }).join('');

        const activeDiff = cwDiff || 'Mixed';
        const activeLimit = Number(cwLimit) >= 20 && Number(cwLimit) <= 250 ? Number(cwLimit) : 45;

        mc.innerHTML = `
            <div class="mv-shell page-transition">
                <div class="mcqs-inner-command-header" style="margin-bottom:0;">
                    <div class="mcqs-crumb-bar">
                        <span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span>
                        <span style="color:var(--text-muted-soft); font-size:12px;">›</span>
                        <span class="mcqs-crumb-pill" onclick="cwStep1()">🎯 Custom Practice</span>
                        <span style="color:var(--text-muted-soft); font-size:12px;">›</span>
                        <span class="mcqs-crumb-pill active">${cleanExam}</span>
                    </div>

                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                        <div style="display:flex; align-items:center; gap:12px;">
                            <div style="width:46px; height:46px; border-radius:13px; background:${examTheme.bg}; border:1.5px solid ${examTheme.border}; color:${examTheme.c}; display:flex; align-items:center; justify-content:center; font-size:22px; flex-shrink:0;">
                                ${examTheme.i === 'NONE' ? '🎯' : examTheme.i}
                            </div>
                            <div>
                                <h1 style="margin:0; font-size:clamp(19px, 2.4vw, 26px); font-weight:900; color:var(--text-primary);">Customize Your ${cleanExam} Mock Test</h1>
                                <div style="font-size:12px; color:var(--text-secondary); margin-top:3px;">Pick one or more subjects, filter chapters, set difficulty &amp; question count.</div>
                            </div>
                        </div>
                        <button type="button" class="mv-action-pill" onclick="cwStep1()">❮ Change Exam</button>
                    </div>

                    <div class="mv-stepper">
                        <span class="mv-step-chip done" onclick="cwStep1()" style="cursor:pointer;">✔ 1. ${cleanExam}</span>
                        <span style="color:var(--text-muted-soft);">›</span>
                        <span class="mv-step-chip active">2. Configure &amp; Launch</span>
                    </div>
                </div>

                <div class="mv-panel">
                    <div class="mv-panel-head">
                        <h3 class="mv-panel-title"><span style="color:var(--status-warning);">1.</span> Select Subject(s)</h3>
                        <div style="display:flex; gap:7px;">
                            <button type="button" class="mv-action-pill gold" onclick="cwSelectAllSubjects(true)">Select All</button>
                            <button type="button" class="mv-action-pill" onclick="cwSelectAllSubjects(false)">Clear</button>
                        </div>
                    </div>
                    <div class="cw-multi-grid" id="cwSubjectsContainer">
                        ${subjectsGridHtml || '<p style="color:var(--text-secondary); font-size:13px; margin:4px;">No subjects configured for this exam yet.</p>'}
                    </div>
                </div>

                <div class="mv-panel">
                    <div class="mv-panel-head">
                        <h3 class="mv-panel-title">
                            <span style="color:var(--status-info);">2.</span> Select Chapters
                            <span id="cwSelectedChapCount" style="background:var(--accent-soft); color:var(--accent-primary); border:1px solid var(--accent-border); padding:2px 9px; border-radius:999px; font-size:11px; font-weight:800;"></span>
                        </h3>
                        <div style="display:flex; gap:7px;">
                            <button type="button" class="mv-action-pill gold" onclick="cwSelectAllChapters(true)">All Chapters</button>
                            <button type="button" class="mv-action-pill" onclick="cwSelectAllChapters(false)">Clear</button>
                        </div>
                    </div>

                    <div class="cw-chapter-search-wrap">
                        <input type="text" id="cwChapterSearchInput" class="cw-chapter-search-input" placeholder="🔍 Search &amp; select specific chapters..." oninput="cwFilterChaptersLive()" onfocus="cwFilterChaptersLive()" onblur="setTimeout(() => { const s = document.getElementById('cwChapterSuggestions'); if(s) s.style.display='none'; }, 200)">
                        <div id="cwChapterSuggestions" class="cw-chapter-suggestions"></div>
                    </div>

                    <div class="cw-multi-grid" id="cwChaptersContainer"></div>
                </div>

                <div class="mv-panel">
                    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:20px; margin-bottom:18px;">
                        <div>
                            <div style="font-size:12px; font-weight:900; color:var(--text-primary); text-transform:uppercase; letter-spacing:0.4px; margin-bottom:9px;"><span style="color:var(--status-purple);">3.</span> Difficulty Level</div>
                            <div class="mv-quick-pills-row">
                                ${[
                                    { v: 'Mixed', l: '⚡ Mixed' },
                                    { v: 'Easy', l: '🟢 Easy' },
                                    { v: 'Medium', l: '🟡 Med' },
                                    { v: 'Hard', l: '🔴 Hard' }
                                ].map(d => `<button type="button" class="mv-quick-pill cw-diff-quick-pill ${activeDiff === d.v ? 'active' : ''}" data-diff="${d.v}" onclick="cwSetQuickDiff('${d.v}')">${d.l}</button>`).join('')}
                            </div>
                            <select id="cwDiffSelect" class="input-field" style="font-size:13px; padding:10px 12px; margin-bottom:0;" onchange="cwSetQuickDiff(this.value)">
                                <option value="Mixed" ${activeDiff === 'Mixed' ? 'selected' : ''}>Mixed (Real Exam Balance)</option>
                                <option value="Easy" ${activeDiff === 'Easy' ? 'selected' : ''}>Easy (Warmup)</option>
                                <option value="Medium" ${activeDiff === 'Medium' ? 'selected' : ''}>Medium (Standard)</option>
                                <option value="Hard" ${activeDiff === 'Hard' ? 'selected' : ''}>Hard (Challenge)</option>
                            </select>
                        </div>

                        <div>
                            <div style="font-size:12px; font-weight:900; color:var(--text-primary); text-transform:uppercase; letter-spacing:0.4px; margin-bottom:9px;"><span style="color:var(--status-success);">4.</span> Number of Questions (20–250)</div>
                            <div class="mv-quick-pills-row">
                                ${[25, 45, 90, 180, 250].map(n => `<button type="button" class="mv-quick-pill cw-count-quick-pill ${activeLimit === n ? 'active' : ''}" data-count="${n}" onclick="cwSetQuickCount(${n})">${n}</button>`).join('')}
                            </div>
                            <input type="number" id="cwNum" class="input-field" style="font-size:13.5px; padding:10px 12px; margin-bottom:0;" value="${activeLimit}" min="20" max="250" oninput="cwValidateLimit(); document.querySelectorAll('.cw-count-quick-pill').forEach(b => b.classList.toggle('active', Number(b.dataset.count) === Number(this.value)));">
                            <div id="cwNumCaution" style="display:none; color:var(--status-danger); background:var(--status-danger-bg); border-left:3px solid var(--status-danger); padding:8px 10px; border-radius:6px; font-size:12px; font-weight:700; margin-top:8px;">
                                ⚠️ Caution: Number of questions must be between 20 and 250.
                            </div>
                        </div>
                    </div>

                    <div class="mv-sticky-launch-bar">
                        <button type="button" class="mcqs-btn-glass" onclick="cwStep1()" style="flex:1; min-width:140px;">❮ Change Exam</button>
                        <button type="button" id="cwLaunchBtn" class="mcqs-btn-gold" onclick="cwLaunch()" style="flex:2; min-width:210px; padding:13px 20px; font-size:14.5px;">🚀 Launch Custom Practice</button>
                    </div>
                </div>
            </div>
        `;

        cwBuildAvailableChapters();
        cwRenderChaptersList();
        cwValidateLimit();
        setTimeout(() => {
            const dEl = document.getElementById('cwDiffSelect');
            const nEl = document.getElementById('cwNum');
            if (dEl) cwSetQuickDiff(dEl.value);
            if (nEl) cwSetQuickCount(nEl.value);
        }, 90);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    // 3. MODERNIZED PDF RESOURCES VIEW
    _renderPdfResources = async function(checkPath, niceTitle) {
        injectModernizedRemainingViewsCSS();
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;

        const cleanTitle = typeof getTopicDisplayName === 'function' ? getTopicDisplayName(currentPath, niceTitle) : formatCleanTopicTitle(niceTitle);
        let crumbsHtml = `<span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span>`;
        (currentPath || []).forEach((seg, idx) => {
            const cleanSeg = typeof getTopicDisplayName === 'function' ? getTopicDisplayName(currentPath.slice(0, idx + 1), seg) : formatCleanTopicTitle(seg);
            const isLast = idx === currentPath.length - 1;
            const subTrail = currentPath.slice(0, idx + 1).map(s => `'${s.replace(/'/g, "\\'")}'`).join(', ');
            crumbsHtml += `<span style="color:var(--text-muted-soft); font-size:12px;">›</span><span class="mcqs-crumb-pill ${isLast ? 'active' : ''}" onclick="jumpToSection([${subTrail}])">${cleanSeg}</span>`;
        });

        mc.innerHTML = `
            <div class="mv-shell page-transition">
                <div class="mcqs-inner-command-header" style="margin-bottom:0;">
                    <div class="mcqs-crumb-bar">${crumbsHtml}</div>
                    <h1 style="margin:0; font-size:clamp(20px, 2.5vw, 26px); font-weight:900; color:var(--text-primary);">📚 ${cleanTitle} Library</h1>
                    <div style="font-size:12.5px; color:var(--text-secondary); margin-top:4px;">Loading PDF study materials...</div>
                </div>
            </div>`;

        try {
            const snap = await db.collection('content').where('path', '==', checkPath).get();
            const items = [];
            snap.forEach(doc => {
                const d = doc.data();
                if (d.type === 'material' || d.type === 'pdf' || d.fileUrl) items.push({ id: doc.id, ...d });
            });

            if (items.length === 0) {
                mc.innerHTML = `
                    <div class="mv-shell page-transition">
                        <div class="mcqs-inner-command-header" style="margin-bottom:0;">
                            <div class="mcqs-crumb-bar">${crumbsHtml}</div>
                            <h1 style="margin:0; font-size:clamp(20px, 2.5vw, 26px); font-weight:900; color:var(--text-primary);">📚 ${cleanTitle}</h1>
                        </div>
                        <div class="mv-panel" style="text-align:center; padding:38px 20px;">
                            <div style="font-size:40px; margin-bottom:8px;">📄</div>
                            <h3 style="margin:0 0 6px 0; color:var(--text-primary);">No PDFs Uploaded Yet</h3>
                            <p style="color:var(--text-secondary); font-size:13px; margin:0 0 18px 0;">Study materials added to this folder via the Admin Panel will appear here automatically.</p>
                            <button class="mcqs-btn-glass" onclick="goBack()">❮ Go Back</button>
                        </div>
                    </div>`;
                return;
            }

            items.sort((a, b) => (a.title || '').localeCompare(b.title || '', undefined, { numeric: true, sensitivity: 'base' }));

            let usedColors = new Set();
            const cardsHtml = items.map((item, idx) => {
                const rawUrl = String(item.fileUrl || '').trim();
                if (typeof window.isSafeHttpUrl === 'function' && !window.isSafeHttpUrl(rawUrl)) return '';
                const th = getAutoTopicTheme(item.title || cleanTitle, '📄', idx, usedColors, '📄', null, checkPath);
                const safeTitleEsc = window.escapeHtml(item.title || cleanTitle || 'Study Material');
                const safeUrlEsc = window.escapeHtml(rawUrl);
                const readBtn = typeof openInAppMaterialViewer === 'function'
                    ? `<button type="button" class="mcqs-btn-gold" data-mcqs-action="open-pdf" data-url="${safeUrlEsc}" data-title="${safeTitleEsc}" style="padding:9px 16px; font-size:12.5px;">📖 Read PDF</button>`
                    : '';
                return `
                    <div class="mv-panel" style="padding:16px 18px; border-color:${th.border}; border-left:5px solid ${th.c}; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:14px;">
                        <div style="display:flex; align-items:center; gap:13px; min-width:200px; flex:1;">
                            <div style="width:44px; height:44px; border-radius:12px; background:${th.bg}; border:1px solid ${th.border}; color:${th.c}; display:flex; align-items:center; justify-content:center; font-size:21px; flex-shrink:0;">📄</div>
                            <div style="min-width:0;">
                                <div style="font-weight:800; font-size:15px; color:var(--text-primary); line-height:1.3;">${safeTitleEsc}</div>
                                <div style="font-size:11.5px; color:var(--text-secondary); margin-top:3px;">${window.escapeHtml(cleanTitle)} • In-App Reader Ready</div>
                            </div>
                        </div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            ${readBtn}
                            <a href="${safeUrlEsc}" target="_blank" rel="noopener noreferrer" class="mcqs-btn-glass" style="padding:9px 14px; font-size:12.5px; text-decoration:none;">⬇️ Download ↗</a>
                        </div>
                    </div>`;
            }).join('');

            mc.innerHTML = `
                <div class="mv-shell page-transition">
                    <div class="mcqs-inner-command-header" style="margin-bottom:0;">
                        <div class="mcqs-crumb-bar">${crumbsHtml}</div>
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                            <div>
                                <h1 style="margin:0; font-size:clamp(20px, 2.5vw, 26px); font-weight:900; color:var(--text-primary);">📚 ${cleanTitle} Resources</h1>
                                <div style="font-size:12.5px; color:var(--text-secondary); margin-top:3px;"><b style="color:var(--status-warning);">${items.length} Document${items.length === 1 ? '' : 's'}</b> available for instant reading or download.</div>
                            </div>
                            <button class="mv-action-pill" onclick="goBack()">❮ Back</button>
                        </div>
                    </div>
                    <div style="display:flex; flex-direction:column; gap:12px;">${cardsHtml}</div>
                </div>`;
        } catch (e) {
            mc.innerHTML = `<div class="mv-shell"><div class="mv-panel"><p style="color:var(--status-danger);">Error loading materials: ${e.message}</p></div></div>`;
        }
    };

    // 4. MODERNIZED BOOKMARKS VIEW
    _initiateBookmarkQuiz = async function() {
        injectModernizedRemainingViewsCSS();
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const bc = document.getElementById('breadcrumb-text');
        if (bc) bc.innerText = 'Home / Profile / My Bookmarks';
        if (window.McqsBookmarkFolders && typeof window.McqsBookmarkFolders.renderBookmarksPage === 'function') {
            return window.McqsBookmarkFolders.renderBookmarksPage();
        }

        const headerHtml = (countLabel) => `
            <div class="mcqs-inner-command-header" style="margin-bottom:0;">
                <div class="mcqs-crumb-bar">
                    <span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span>
                    <span style="color:var(--text-muted-soft); font-size:12px;">›</span>
                    <span class="mcqs-crumb-pill active">🔖 My Bookmarks</span>
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                    <div style="display:flex; align-items:center; gap:12px;">
                        <div style="width:46px; height:46px; border-radius:13px; background:var(--status-purple-bg); border:1.5px solid var(--status-purple-border); display:flex; align-items:center; justify-content:center; font-size:22px; flex-shrink:0;">🔖</div>
                        <div>
                            <h1 style="margin:0; font-size:clamp(20px, 2.5vw, 26px); font-weight:900; color:var(--text-primary);">Saved Bookmarks</h1>
                            <div style="font-size:12.5px; color:var(--text-secondary); margin-top:3px;">${countLabel}</div>
                        </div>
                    </div>
                    <button type="button" class="mcqs-btn-glass" onclick="openAIModal()" style="padding:8px 14px; font-size:12px;">✨ Ask AI Tutor</button>
                </div>
            </div>`;

        if (!currentUser) {
            mc.innerHTML = `
                <div class="mv-shell page-transition">
                    ${headerHtml('Sign in to sync your bookmarked questions across devices.')}
                    <div class="mv-panel" style="text-align:center; padding:38px 20px;">
                        <div style="font-size:42px; margin-bottom:10px;">🔒</div>
                        <h3 style="margin:0 0 8px 0; color:var(--text-primary);">Sign In Required</h3>
                        <p style="color:var(--text-secondary); font-size:13.5px; margin:0 0 20px 0;">Sign in with Google to save and revise high-yield questions.</p>
                        <button class="mcqs-btn-gold" onclick="showAuthModal()">🔑 Sign In with Google</button>
                    </div>
                </div>`;
            return;
        }

        const savedBookmarks = userBookmarks || [];
        if (savedBookmarks.length === 0) {
            mc.innerHTML = `
                <div class="mv-shell page-transition">
                    ${headerHtml('0 questions bookmarked yet.')}
                    <div class="mv-panel" style="text-align:center; padding:40px 20px;">
                        <div style="font-size:44px; margin-bottom:10px;">🔖</div>
                        <h3 style="margin:0 0 8px 0; color:var(--text-primary);">No Bookmarks Yet</h3>
                        <p style="color:var(--text-secondary); font-size:13.5px; margin:0 0 20px 0;">Tap <b>🔖 Save</b> on any tricky question during practice to build your personal revision deck here.</p>
                        <button class="mcqs-btn-gold" onclick="goHome()">🚀 Explore Workspaces</button>
                    </div>
                </div>`;
            return;
        }

        mc.innerHTML = window.McqsSkeleton
            ? window.McqsSkeleton.list('Saved Bookmarks', Math.min(4, savedBookmarks.length))
            : `<div class="mv-shell page-transition">${headerHtml('Loading saved questions...')}</div>`;

        try {
            const allDocs = [];
            for (let i = 0; i < savedBookmarks.length; i += 10) {
                const chunk = savedBookmarks.slice(i, i + 10);
                const snap = await db.collection('content').where(firebase.firestore.FieldPath.documentId(), 'in', chunk).get();
                snap.forEach(doc => allDocs.push({ id: doc.id, ...doc.data() }));
            }

            if (allDocs.length === 0) {
                mc.innerHTML = `<div class="mv-shell"><div class="mv-panel" style="text-align:center; color:var(--text-secondary);">Saved questions were not found in the question bank.</div></div>`;
                return;
            }

            const cardsHtml = allDocs.map((q, idx) => {
                const trailArr = (q.path || '').split(' > ').filter(Boolean);
                const topicLbl = trailArr.length && typeof getTopicDisplayTrail === 'function'
                    ? getTopicDisplayTrail(trailArr, ' › ')
                    : formatCleanTopicTitle(trailArr.pop() || 'Saved Question');

                return `
                    <div class="review-item" id="bmCard_${q.id}">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:12px;">
                            <span style="background:var(--status-purple-bg); color:var(--status-purple); border:1px solid var(--status-purple-border); padding:3px 10px; border-radius:999px; font-size:11px; font-weight:800;">#${idx + 1} • ${topicLbl}</span>
                            <button onclick="removeBookmark('${q.id}')" style="background:var(--status-danger-bg); border:1px solid var(--status-danger-border); color:var(--status-danger); border-radius:8px; padding:4px 10px; cursor:pointer; font-size:11.5px; font-weight:800;">✕ Remove</button>
                        </div>
                        ${typeof window.renderMcqsTrustBadgesHtml === 'function' ? window.renderMcqsTrustBadgesHtml(q) : ''}
                        <div style="font-weight:600; font-size:15px; line-height:1.6; margin-bottom:14px; color:var(--text-primary);" id="bmQ_${q.id}">${window.sanitizeHtml(q.question)}</div>
                        ${q.imageUrl ? `<img src="${q.imageUrl}" style="max-height:180px; max-width:100%; border-radius:10px; margin-bottom:14px; display:block; border:1px solid var(--border-subtle);">` : ''}

                        <div style="display:grid; grid-template-columns:1fr; gap:8px; margin-bottom:14px;">
                            ${['A', 'B', 'C', 'D'].map(opt => {
                                const text = q.options ? q.options[opt] : '';
                                if (!text) return '';
                                const isCorr = (q.correctAnswers || []).includes(opt);
                                return `<div class="q-review-opt ${isCorr ? 'is-correct' : ''}" id="bmOpt_${q.id}_${opt}">
                                    <span style="width:24px; height:24px; border-radius:6px; background:${isCorr ? 'var(--status-success)' : 'var(--bg-inset)'}; color:${isCorr ? '#ffffff' : 'var(--text-secondary)'}; display:inline-flex; align-items:center; justify-content:center; font-weight:900; font-size:11.5px; flex-shrink:0;">${opt}</span>
                                    <span style="flex:1;">${window.sanitizeHtml(text)}</span>
                                    ${isCorr ? '<span style="color:var(--status-success); font-weight:900; font-size:12px;">✔ Correct</span>' : ''}
                                </div>`;
                            }).join('')}
                        </div>

                        <button onclick="toggleViewAnswer('bmSol_${q.id}')" class="mv-action-pill gold">👁 View Explanation</button>

                        <div id="bmSol_${q.id}" class="quiz-explanation">
                            <strong style="color:var(--status-warning); display:block; margin-bottom:6px;">Explanation:</strong>
                            <span id="bmExp_${q.id}">${window.sanitizeHtml(q.explanation || 'No detailed explanation provided by the author.')}</span>
                        </div>
                    </div>`;
            }).join('');

            mc.innerHTML = `
                <div class="mv-shell page-transition">
                    ${headerHtml(`<b style="color:var(--status-purple);">${allDocs.length} Saved Question${allDocs.length === 1 ? '' : 's'}</b> ready for rapid revision.`)}
                    <div>${cardsHtml}</div>
                </div>`;

            allDocs.forEach(q => {
                safeRenderMath(document.getElementById('bmQ_' + q.id));
                ['A', 'B', 'C', 'D'].forEach(opt => safeRenderMath(document.getElementById(`bmOpt_${q.id}_${opt}`)));
                safeRenderMath(document.getElementById('bmExp_' + q.id));
            });
        } catch (e) {
            mc.innerHTML = `<div class="mv-shell"><div class="mv-panel"><p style="color:var(--status-danger);">Error loading bookmarks: ${e.message}</p></div></div>`;
        }
    };

    // 5. MODERNIZED LEAF TOPIC "START QUIZ" & EMPTY FOLDER SCREENS
    function upgradeOldEndpointCardIfRendered() {
        const mc = document.getElementById('dynamic-content');
        if (!mc || !Array.isArray(currentPath) || currentPath.length === 0) return;

        const card = mc.querySelector(':scope > .card');
        if (!card || card.dataset.mvEndpointModernized === 'true') return;
        const startBtn = card.querySelector('button[onclick="forceStartQuiz()"]');
        const isEmptyNotice = !startBtn && card.innerText.includes('no subtopics yet');
        if (!startBtn && !isEmptyNotice) return;

        const isDaily = currentPath[0] === 'Daily Quiz Challenge' && currentPath.length >= 2;
        const targetPathForMeta = isDaily ? [currentPath[1]] : currentPath;
        const dailyPathKey = isDaily ? `Daily Quiz Challenge > ${currentPath[1]}` : '';

        const cleanTitle = typeof getTopicDisplayName === 'function'
            ? getTopicDisplayName(targetPathForMeta, targetPathForMeta[targetPathForMeta.length - 1])
            : formatCleanTopicTitle(targetPathForMeta[targetPathForMeta.length - 1]);
        const rootExamClean = isDaily
            ? cleanTitle
            : (typeof getTopicDisplayName === 'function'
                ? getTopicDisplayName([currentPath[0]], currentPath[0])
                : formatCleanTopicTitle(currentPath[0]));
        const customIcon = typeof getTopicDisplayIcon === 'function' ? getTopicDisplayIcon(targetPathForMeta) : null;
        const theme = getAutoTopicTheme(cleanTitle, customIcon, 0, null, isEmptyNotice ? '📂' : '📝', null, targetPathForMeta.join(' > '));
        const marking = getModernMarkingMeta(rootExamClean);

        const dailyDoneToday = isDaily && typeof isDailyQuizDoneTodayLocally === 'function' && isDailyQuizDoneTodayLocally(dailyPathKey);
        const dailyLocalRec = (isDaily && typeof readDailyQuizLocalState === 'function') ? readDailyQuizLocalState(dailyPathKey) : null;
        const todayCycleStr = (isDaily && typeof getDailyQuizCycleInfo === 'function') ? getDailyQuizCycleInfo().cycleDate : '';
        const dailyHasInProgress = Boolean(
            dailyLocalRec && !dailyDoneToday &&
            dailyLocalRec.assignedCycle === todayCycleStr &&
            Array.isArray(dailyLocalRec.assignedIds) && dailyLocalRec.assignedIds.length > 0
        );
        const dailyRetryCount = dailyLocalRec
            ? ((Array.isArray(dailyLocalRec.wrongIds) ? dailyLocalRec.wrongIds.length : 0) +
               (Array.isArray(dailyLocalRec.skippedIds) ? dailyLocalRec.skippedIds.length : 0))
            : 0;
        const dailyMasteredCount = (dailyLocalRec && Array.isArray(dailyLocalRec.correctIds)) ? dailyLocalRec.correctIds.length : 0;

        let todayStreakMcqs = 0;
        try {
            const uid = (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) ? currentUser.uid : 'guest';
            const streakRaw = JSON.parse(localStorage.getItem(`mcqs_daily_streak_store_v3_${uid}`) || '{}');
            const nowD = new Date();
            const todayYmd = `${nowD.getFullYear()}-${String(nowD.getMonth() + 1).padStart(2, '0')}-${String(nowD.getDate()).padStart(2, '0')}`;
            todayStreakMcqs = Number(streakRaw?.counts?.[todayYmd]) || 0;
        } catch (e) {}

        let weightageCardHtml = '';
        if (isDaily) {
            const lowEx = rootExamClean.toLowerCase();
            let segments = lowEx.includes('neet')
                ? [
                    { label: 'Bio 50%', qs: '10Q', pct: 50, color: '#10b981' },
                    { label: 'Phy 25%', qs: '5Q', pct: 25, color: '#38bdf8' },
                    { label: 'Chem 25%', qs: '5Q', pct: 25, color: '#a855f7' }
                ]
                : (lowEx.includes('jee')
                    ? [
                        { label: 'Phy 33%', qs: '7Q', pct: 34, color: '#38bdf8' },
                        { label: 'Chem 33%', qs: '7Q', pct: 33, color: '#a855f7' },
                        { label: 'Math 33%', qs: '6Q', pct: 33, color: '#fdb813' }
                    ]
                    : [{ label: 'All Subjects Balanced', qs: '20Q', pct: 100, color: '#10b981' }]);

            const legendHtml = segments.map(seg => `
                <span style="display:inline-flex; align-items:center; gap:5px; font-size:12px; font-weight:800; color:var(--text-primary);">
                    <span style="width:8px; height:8px; border-radius:50%; background:${seg.color}; flex-shrink:0;"></span>
                    <span>${seg.label}</span>
                    <span style="color:var(--text-secondary); font-weight:700; font-size:11px;">(${seg.qs})</span>
                </span>
            `).join('');
            const barHtml = segments.map(seg => `<div style="width:${seg.pct}%; height:100%; background:${seg.color}; border-radius:999px;"></div>`).join('');

            weightageCardHtml = `
                <div class="mv-subcard">
                    <div style="font-size:10.5px; color:var(--text-secondary); font-weight:800; text-transform:uppercase; margin-bottom:6px;">⚖️ Exam Subject Weightage</div>
                    <div style="display:flex; flex-wrap:wrap; gap:8px 14px; align-items:center;">${legendHtml}</div>
                    <div class="mv-weightage-bar">${barHtml}</div>
                </div>`;
        }

        let dailyReadinessBannerHtml = '';
        if (isDaily) {
            if (dailyDoneToday) {
                const sum = dailyLocalRec?.lastCompletedSummary || {};
                dailyReadinessBannerHtml = `
                    <div style="background:var(--status-success-bg); border:1px solid var(--status-success-border); border-left:4px solid var(--status-success); border-radius:11px; padding:10px 13px; font-size:12px; color:var(--text-primary); line-height:1.5;">
                        ✅ <b>Completed Today!</b>${sum.totalQuestions ? ` Score: <b style="color:var(--status-warning);">${sum.score ?? 0}</b> (${sum.accuracy ?? 0}% Acc).` : ''} Next 20 fresh questions unlock at <b>12:01 AM</b>.
                    </div>`;
            } else {
                const revisionText = dailyRetryCount > 0
                    ? `🧬 <b>Smart Revision Active:</b> Includes your <b>${dailyRetryCount}</b> wrong/skipped MCQ${dailyRetryCount === 1 ? '' : 's'} mixed with fresh questions.`
                    : `✨ <b>Fresh Pool Ready:</b> 20 unattempted MCQs across all subjects &amp; difficulties${dailyMasteredCount > 0 ? ` (${dailyMasteredCount} mastered so far)` : ''}.`;
                const streakNote = todayStreakMcqs >= 10
                    ? `<span style="color:var(--status-success); font-weight:800;">🔥 Today's streak unlocked (${todayStreakMcqs} MCQs)!</span>`
                    : `<span style="color:var(--status-warning); font-weight:700;">🔥 Solve ${10 - todayStreakMcqs} more MCQ${(10 - todayStreakMcqs) === 1 ? '' : 's'} to unlock today's streak!</span>`;

                dailyReadinessBannerHtml = `
                    <div style="background:var(--status-info-bg); border:1px solid var(--status-info-border); border-left:4px solid var(--status-info); border-radius:11px; padding:10px 13px; font-size:12px; color:var(--text-primary); line-height:1.55;">
                        ${dailyHasInProgress ? '▶️ <b style="color:var(--status-warning);">Session Saved:</b> Today\'s 20-MCQ set is ready to continue.<br>' : ''}${revisionText}<br>${streakNote}
                    </div>`;
            }
        }

        let crumbsHtml = `<span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span>`;
        currentPath.forEach((seg, idx) => {
            const cleanSeg = (isDaily && idx === 1 && typeof getTopicDisplayName === 'function')
                ? getTopicDisplayName([seg], seg)
                : (typeof getTopicDisplayName === 'function' ? getTopicDisplayName(currentPath.slice(0, idx + 1), seg) : formatCleanTopicTitle(seg));
            const isLast = idx === currentPath.length - 1;
            const subTrail = currentPath.slice(0, idx + 1).map(s => `'${s.replace(/'/g, "\\'")}'`).join(', ');
            crumbsHtml += `<span style="color:var(--text-muted-soft); font-size:12px;">›</span><span class="mcqs-crumb-pill ${isLast ? 'active' : ''}" onclick="jumpToSection([${subTrail}])">${cleanSeg}</span>`;
        });

        const studentName = (currentUser && currentUser.displayName) ? currentUser.displayName.split(' ')[0] : 'Student';

        if (isEmptyNotice) {
            mc.innerHTML = `
                <div class="mv-shell page-transition">
                    <div class="mcqs-inner-command-header" style="margin-bottom:0;">
                        <div class="mcqs-crumb-bar">${crumbsHtml}</div>
                        <div style="display:flex; align-items:center; gap:12px;">
                            <div style="width:46px; height:46px; border-radius:13px; background:${theme.bg}; border:1.5px solid ${theme.border}; color:${theme.c}; display:flex; align-items:center; justify-content:center; font-size:22px; flex-shrink:0;">${theme.i === 'NONE' ? '📂' : theme.i}</div>
                            <div>
                                <h1 style="margin:0; font-size:clamp(20px, 2.5vw, 26px); font-weight:900; color:var(--text-primary);">${cleanTitle}</h1>
                                <div style="font-size:12px; color:var(--text-secondary); margin-top:2px;">${rootExamClean} Module</div>
                            </div>
                        </div>
                    </div>
                    <div class="mv-panel" style="text-align:center; padding:40px 20px;">
                        <div style="font-size:40px; margin-bottom:10px;">📂</div>
                        <h3 style="margin:0 0 8px 0; color:var(--text-primary);">Coming Soon</h3>
                        <p style="color:var(--text-secondary); font-size:13.5px; max-width:420px; margin:0 auto 20px auto; line-height:1.55;">This section has no subtopics or files uploaded yet. Content added from the Admin Panel will show up here immediately.</p>
                        <button class="mcqs-btn-glass" onclick="goBack()">❮ Go Back</button>
                    </div>
                </div>`;
            return;
        }

        const primaryCtaLabel = isDaily
            ? (dailyDoneToday ? '⏰ View Result &amp; Timer' : (dailyHasInProgress ? '▶️ Resume Daily Quiz &rarr;' : '🚀 Start Daily Quiz &rarr;'))
            : '🚀 Start Practice &rarr;';

        mc.innerHTML = `
            <div class="mv-shell page-transition">
                <div class="mcqs-inner-command-header" style="margin-bottom:0;">
                    <div class="mcqs-crumb-bar">${crumbsHtml}</div>
                    <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px;">
                        <div style="display:flex; align-items:center; gap:13px;">
                            <div style="width:48px; height:48px; border-radius:14px; background:${theme.bg}; border:1.5px solid ${theme.border}; color:${theme.c}; display:flex; align-items:center; justify-content:center; font-size:24px; flex-shrink:0;">${theme.i === 'NONE' ? '📝' : theme.i}</div>
                            <div>
                                <h1 style="margin:0; font-size:clamp(19px, 2.5vw, 26px); font-weight:900; color:var(--text-primary); line-height:1.2;">${isDaily ? `${cleanTitle} Daily Quiz` : `${cleanTitle} Practice`}</h1>
                                <div style="font-size:12.5px; color:var(--text-secondary); margin-top:3px;">${!currentUser ? 'Sign in to sync scores &amp; leaderboard rank.' : `Ready for practice, <b style="color:var(--status-warning);">${studentName}</b>?`}</div>
                            </div>
                        </div>
                        <div style="display:flex; gap:7px; flex-wrap:wrap; align-items:center;">
                            ${isDaily ? `<span style="background:var(--status-info-bg); border:1px solid var(--status-info-border); color:var(--status-info); padding:4px 10px; border-radius:999px; font-size:11px; font-weight:800;">📝 20 MCQs</span>` : ''}
                            <span style="background:var(--bg-inset); border:1px solid var(--border-strong); color:${marking.color}; padding:4px 11px; border-radius:999px; font-size:11px; font-weight:800;">${marking.badge}</span>
                        </div>
                    </div>
                </div>

                <div class="mv-panel" style="display:flex; flex-direction:column; gap:12px;">
                    ${isDaily ? `
                        ${weightageCardHtml}
                        <div class="mv-compact-two-col">
                            <div class="mv-subcard">
                                <div style="font-size:10px; color:var(--text-secondary); font-weight:800; text-transform:uppercase;">🎯 Question Mix</div>
                                <div style="font-size:13px; font-weight:800; color:var(--status-info); margin-top:4px;">All Difficulties</div>
                            </div>
                            <div class="mv-subcard">
                                <div style="font-size:10px; color:var(--text-secondary); font-weight:800; text-transform:uppercase;">⏰ Next Reset</div>
                                <div style="font-size:13px; font-weight:800; color:var(--status-success); margin-top:4px;">Daily 12:01 AM</div>
                            </div>
                        </div>
                        ${dailyReadinessBannerHtml}
                    ` : `
                        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:10px;">
                            <div class="mv-subcard">
                                <div style="font-size:10.5px; color:var(--text-secondary); font-weight:800; text-transform:uppercase;">📚 Exam Suite</div>
                                <div style="font-size:14px; font-weight:800; color:var(--text-primary); margin-top:4px;">${rootExamClean}</div>
                            </div>
                            <div class="mv-subcard">
                                <div style="font-size:10.5px; color:var(--text-secondary); font-weight:800; text-transform:uppercase;">⏱️ Live Analytics</div>
                                <div style="font-size:14px; font-weight:800; color:var(--status-info); margin-top:4px;">Auto-Tracked</div>
                            </div>
                            <div class="mv-subcard">
                                <div style="font-size:10.5px; color:var(--text-secondary); font-weight:800; text-transform:uppercase;">📖 Solutions</div>
                                <div style="font-size:14px; font-weight:800; color:var(--status-success); margin-top:4px;">After Submit</div>
                            </div>
                        </div>
                    `}

                    ${(!isDaily && window.McqsFormulaHub) ? window.McqsFormulaHub.renderPreQuizSkimBannerHtml(currentPath.join(' > ')) : ''}
                    <div class="mv-endpoint-actions" style="margin-top:4px;">
                        <button type="button" class="mcqs-btn-gold mv-btn-primary" onclick="forceStartQuiz()">${primaryCtaLabel}</button>
                        ${!isDaily ? (() => {
                            const chapPath = currentPath.join(' > ');
                            const escChap = chapPath.replace(/'/g, "\\'");
                            const isSavedOff = typeof window.isChapterDownloadedOffline === 'function' && window.isChapterDownloadedOffline(chapPath);
                            return `<button type="button" id="btnEndpointOfflineToggle" class="mcqs-btn-glass mv-btn-secondary" style="${isSavedOff ? 'border-color:var(--status-success-border); color:var(--status-success); background:var(--status-success-bg);' : 'border-color:var(--status-info-border); color:var(--status-info);'}" onclick="(async(btn)=>{ btn.disabled=true; if(window.isChapterDownloadedOffline('${escChap}')){ if(confirm('This chapter is already saved offline. Remove it from offline storage?')){ await window.removeOfflineChapter('${escChap}'); btn.innerHTML='⬇ Download Offline'; btn.style.color='var(--status-info)'; btn.style.borderColor='var(--status-info-border)'; btn.style.background=''; } } else { btn.innerHTML='⏳ Downloading...'; const ok=await window.downloadChapterForOffline('${escChap}'); btn.innerHTML=ok?'✅ Saved Offline':'⬇ Download Offline'; if(ok){ btn.style.color='var(--status-success)'; btn.style.borderColor='var(--status-success-border)'; btn.style.background='var(--status-success-bg)'; } } btn.disabled=false; })(this)">${isSavedOff ? '✅ Saved Offline' : '⬇ Download Offline'}</button>`;
                        })() : ''}
                        <button type="button" class="mcqs-btn-glass mv-btn-secondary" onclick="goBack()">❮ Go Back</button>
                    </div>
                </div>
            </div>`;
    }

    window.McqsViewDispatcher.register({
        beforeRender: injectModernizedRemainingViewsCSS,
        upgradeEndpoint: upgradeOldEndpointCardIfRendered
    });

    // 6. MODERNIZED DOUBT DIARY
    function installModernDoubtDiaryHook() {
        if (window._mcqsModernDoubtDiaryInstalled) return;
        window._mcqsModernDoubtDiaryInstalled = true;

        window._renderDoubtDiary = async function() {
            injectModernizedRemainingViewsCSS();
            const mc = document.getElementById('dynamic-content');
            if (!mc) return;
            const bc = document.getElementById('breadcrumb-text');
            if (bc) bc.innerText = 'Home / Profile / Doubt Diary';

            const head = (sub) => `
                <div class="mcqs-inner-command-header" style="margin-bottom:0;">
                    <div class="mcqs-crumb-bar">
                        <span class="mcqs-crumb-pill" onclick="goHome()">🏠 Home</span>
                        <span style="color:var(--text-muted-soft); font-size:12px;">›</span>
                        <span class="mcqs-crumb-pill active">📔 Doubt Diary</span>
                    </div>
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                        <div style="display:flex; align-items:center; gap:12px;">
                            <div style="width:46px; height:46px; border-radius:13px; background:var(--status-warning-bg); border:1.5px solid var(--status-warning-border); display:flex; align-items:center; justify-content:center; font-size:22px; flex-shrink:0;">📔</div>
                            <div>
                                <h1 style="margin:0; font-size:clamp(20px, 2.5vw, 26px); font-weight:900; color:var(--text-primary);">Personal Doubt Diary</h1>
                                <div style="font-size:12.5px; color:var(--text-secondary); margin-top:3px;">${sub}</div>
                            </div>
                        </div>
                        <button type="button" class="mcqs-btn-gold" onclick="openAIModal()" style="padding:9px 15px; font-size:12px;">✨ Ask New Doubt</button>
                    </div>
                </div>`;

            if (!currentUser) {
                mc.innerHTML = `
                    <div class="mv-shell page-transition">
                        ${head('Sign in to access your saved AI explanations.')}
                        <div class="mv-panel" style="text-align:center; padding:38px 20px;">
                            <div style="font-size:42px; margin-bottom:10px;">🔒</div>
                            <h3 style="margin:0 0 8px 0; color:var(--text-primary);">Sign In Required</h3>
                            <p style="color:var(--text-secondary); font-size:13.5px; margin:0 0 20px 0;">Sign in to store step-by-step AI solutions in your personal Doubt Diary.</p>
                            <button class="mcqs-btn-gold" onclick="showAuthModal()">🔑 Sign In with Google</button>
                        </div>
                    </div>`;
                return;
            }

            mc.innerHTML = window.McqsSkeleton
                ? window.McqsSkeleton.list('Personal Doubt Diary', 3)
                : `<div class="mv-shell page-transition">${head('Loading your saved AI explanations...')}</div>`;

            try {
                if (window.McqsPerf) await window.McqsPerf.ensureMarked();
                const snap = await db.collection('ai_doubt_diary').where('userId', '==', currentUser.uid).limit(50).get();
                const items = [];
                snap.forEach(doc => items.push({ id: doc.id, ...doc.data() }));
                items.sort((a, b) => (b.timestamp?.toMillis() || 0) - (a.timestamp?.toMillis() || 0));

                if (items.length === 0) {
                    mc.innerHTML = `
                        <div class="mv-shell page-transition">
                            ${head('0 doubts saved yet.')}
                            <div class="mv-panel" style="text-align:center; padding:40px 20px;">
                                <div style="font-size:44px; margin-bottom:10px;">📔</div>
                                <h3 style="margin:0 0 8px 0; color:var(--text-primary);">Your Doubt Diary is Empty</h3>
                                <p style="color:var(--text-secondary); font-size:13.5px; max-width:420px; margin:0 auto 20px auto; line-height:1.55;">Ask the AI Tutor any textbook question and tap <b>Save to Doubt Diary</b> to keep it here for quick revision.</p>
                                <button class="mcqs-btn-gold" onclick="openAIModal()">✨ Open AI Tutor</button>
                            </div>
                        </div>`;
                    return;
                }

                const cardsHtml = items.map((d, idx) => {
                    const dateStr = d.timestamp ? new Date(d.timestamp.toMillis()).toLocaleDateString() : '';
                    const sol = d.solution || {};
                    const md = `**Core Concept:** ${sol.keyConcept || ''}\n\n**Step-by-Step:**\n${sol.stepByStep || ''}\n\n**Final Answer:** ${sol.finalAnswer || ''}`;
                    const formattedSol = typeof formatTextWithMath === 'function' ? formatTextWithMath(md) : md;
                    return `
                        <div class="review-item">
                            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                                <span style="background:var(--status-warning-bg); color:var(--status-warning); border:1px solid var(--status-warning-border); padding:3px 10px; border-radius:999px; font-size:11px; font-weight:800;">#${idx + 1} • ${d.subject || 'General'}</span>
                                <span style="font-size:11.5px; color:var(--text-secondary); font-weight:700;">📅 ${dateStr}</span>
                            </div>
                            <div style="font-weight:700; font-size:15px; color:var(--text-primary); line-height:1.55; margin-bottom:12px;">${d.questionText}</div>
                            <button onclick="toggleViewAnswer('diary_sol_${d.id}')" class="mv-action-pill gold">👁 View Step-by-Step Solution</button>
                            <div id="diary_sol_${d.id}" class="quiz-explanation katex-render-target">${formattedSol}</div>
                        </div>`;
                }).join('');

                mc.innerHTML = `
                    <div class="mv-shell page-transition">
                        ${head(`<b style="color:var(--status-warning);">${items.length} Saved Explanation${items.length === 1 ? '' : 's'}</b> synced to your account.`)}
                        <div>${cardsHtml}</div>
                    </div>`;

                document.querySelectorAll('.katex-render-target').forEach(safeRenderMath);
            } catch (e) {
                mc.innerHTML = `<div class="mv-shell"><div class="mv-panel"><p style="color:var(--status-danger);">Error loading Doubt Diary: ${e.message}</p></div></div>`;
            }
        };
    }

    injectModernizedRemainingViewsCSS();
    window.addEventListener('DOMContentLoaded', installModernDoubtDiaryHook);
    window.addEventListener('load', installModernDoubtDiaryHook);
    if (document.readyState === 'complete' || document.readyState === 'interactive') {
        setTimeout(installModernDoubtDiaryHook, 150);
    }
})();

// ==========================================
// 10. DEDICATED MOBILE WEBSITE UI (100% ISOLATED WHITE EDITORIAL WEBSITE + UNIVERSAL INSTALLER)
//     Strictly scoped to Mobile Browser (!standalone && width <= 860 && !admin).
//     Zero impact on PC Website, PC Installed App, Mobile Installed App, or Admin Panel.
// ==========================================
(function initDedicatedMobileWebsiteUIV2() {
    if (window._mcqsDedicatedMobileWebLoadedV2) return;
    window._mcqsDedicatedMobileWebLoadedV2 = true;

    let backupDeferredPrompt = null;
    window.addEventListener('beforeinstallprompt', (e) => {
        backupDeferredPrompt = e;
    });
    window.addEventListener('appinstalled', () => {
        backupDeferredPrompt = null;
        const m = document.getElementById('mwUniversalInstallModal');
        if (m) m.style.display = 'none';
        if (typeof showNotification === 'function') {
            showNotification('🎉 MCQsPrep App Installed! Open it from your Home Screen.');
        }
    });

    function isStandaloneAppEnv() {
        return window.McqsViewDispatcher.isStandalonePwa();
    }

    function isMobileWebsiteMode() {
        return window.McqsViewDispatcher.getMode() === 'mobile-web';
    }

    function escHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function getCleanSafeIcon(displayName, rawCustomIcon, contextPath) {
        const hasValidCustom = typeof isValidCustomEmojiIcon === 'function'
            ? isValidCustomEmojiIcon(rawCustomIcon, displayName)
            : Boolean(rawCustomIcon && !/^[a-zA-Z0-9]{1,3}$/.test(String(rawCustomIcon).trim()));
        if (hasValidCustom) {
            const trimmed = String(rawCustomIcon).trim();
            if (trimmed.toUpperCase() === 'NONE') return '📘';
            return trimmed;
        }
        return typeof getAutomaticIconForName === 'function'
            ? getAutomaticIconForName(displayName, null, contextPath)
            : '📘';
    }

    function getAvailableInstallPrompt() {
        if (typeof deferredPrompt !== 'undefined' && deferredPrompt) return deferredPrompt;
        if (backupDeferredPrompt) return backupDeferredPrompt;
        return null;
    }

    function detectDeviceInstallProfile() {
        const ua = navigator.userAgent || '';
        const isIOS = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        const isAndroid = /Android/i.test(ua);
        const isInAppBrowser = /FBAN|FBAV|Instagram|WhatsApp|Telegram|Line\/|Snapchat|Twitter|LinkedInApp|GSA\/|; wv\)/i.test(ua);
        const isSamsung = /SamsungBrowser/i.test(ua);
        const isFirefox = /Firefox|FxiOS/i.test(ua);
        const isEdge = /EdgA|EdgiOS|Edg\//i.test(ua);
        const isOpera = /OPR|OPT|Opera/i.test(ua);
        const isChromeIOS = isIOS && /CriOS/i.test(ua);
        const isSafariIOS = isIOS && !isChromeIOS && !isFirefox && !isEdge && /Safari/i.test(ua);

        let defaultTab = 'android';
        if (isInAppBrowser) defaultTab = 'inapp';
        else if (isIOS) defaultTab = 'ios';

        let browserLabel = 'Mobile Browser';
        if (isInAppBrowser) browserLabel = 'In-App Browser (WhatsApp / Insta / FB)';
        else if (isSafariIOS) browserLabel = 'iPhone / iPad Safari';
        else if (isChromeIOS) browserLabel = 'iPhone / iPad Chrome';
        else if (isSamsung) browserLabel = 'Samsung Internet';
        else if (isFirefox) browserLabel = 'Firefox Mobile';
        else if (isEdge) browserLabel = 'Microsoft Edge';
        else if (isOpera) browserLabel = 'Opera Mobile';
        else if (isAndroid) browserLabel = 'Android Chrome';

        return { isIOS, isAndroid, isInAppBrowser, isSamsung, isFirefox, isEdge, isOpera, isChromeIOS, isSafariIOS, defaultTab, browserLabel };
    }

    function injectMobileWebsiteWhiteThemeCSS() {
        if (window.__mcqsDesignSystem2Active || document.getElementById('mcqs-mobile-web-white-theme-css')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-mobile-web-white-theme-css';
        st.textContent = `
            /* =====================================================================
               STRICTLY SCOPED MOBILE WEBSITE WHITE THEME (body.mcqs-mobile-web-mode)
               Zero leakage to PC Website, PC App, or Mobile Installed App
               ===================================================================== */
            @media (max-width: 860px) {
                body.mcqs-mobile-web-mode {
                    background-color: #f4f6fb !important;
                    background-image: none !important;
                    color: #0f172a !important;
                    padding-bottom: 24px !important;
                }

                /* 1. REMOVE ASK AI, MISTAKE CLINIC, STREAK & APP DOCK ON MOBILE WEBSITE */
                body.mcqs-mobile-web-mode #ai-floating-btn,
                body.mcqs-mobile-web-mode #mobileAppDock,
                body.mcqs-mobile-web-mode .nav-streak-badge,
                body.mcqs-mobile-web-mode #streakModal,
                body.mcqs-mobile-web-mode #mcqs-mistake-clinic-anchor,
                body.mcqs-mobile-web-mode #mcqsSmartClinicMount,
                body.mcqs-mobile-web-mode .mcqs-clinic-box,
                body.mcqs-mobile-web-mode button[onclick*="openAIModal"],
                body.mcqs-mobile-web-mode [onclick*="openAIModal"] {
                    display: none !important;
                    visibility: hidden !important;
                    pointer-events: none !important;
                }

                /* 2. WHITE WEBSITE TOP HEADER */
                body.mcqs-mobile-web-mode .navbar {
                    background: #ffffff !important;
                    border-bottom: 1px solid #e2e8f0 !important;
                    box-shadow: 0 2px 12px rgba(15, 23, 42, 0.06) !important;
                    backdrop-filter: none !important;
                    -webkit-backdrop-filter: none !important;
                }
                body.mcqs-mobile-web-mode .logo-container {
                    color: #0f172a !important;
                    filter: none !important;
                    font-weight: 900 !important;
                }
                body.mcqs-mobile-web-mode .logo-container span {
                    color: #2563eb !important;
                }
                body.mcqs-mobile-web-mode .pc-back-btn {
                    background: #f1f5f9 !important;
                    border: 1px solid #cbd5e1 !important;
                    color: #0f172a !important;
                }
                body.mcqs-mobile-web-mode .nav-rating-badge {
                    background: #fffbeb !important;
                    border: 1px solid #fde68a !important;
                }
                body.mcqs-mobile-web-mode .nav-rating-badge span {
                    color: #92400e !important;
                }
                body.mcqs-mobile-web-mode .navbar .search-icon-btn {
                    background: #f1f5f9 !important;
                    border: 1px solid #cbd5e1 !important;
                    color: #0f172a !important;
                    box-shadow: none !important;
                }
                body.mcqs-mobile-web-mode .navbar .search-icon-btn svg {
                    stroke: #2563eb !important;
                }
                body.mcqs-mobile-web-mode #loginNavBtn {
                    background: #2563eb !important;
                    color: #ffffff !important;
                    border: none !important;
                    box-shadow: 0 3px 10px rgba(37, 99, 235, 0.25) !important;
                }
                body.mcqs-mobile-web-mode #userBadge {
                    border: 2px solid #2563eb !important;
                    background: #eff6ff !important;
                    color: #0f172a !important;
                }
                body.mcqs-mobile-web-mode #profileMenu {
                    background: #ffffff !important;
                    border: 1px solid #cbd5e1 !important;
                    box-shadow: 0 14px 36px rgba(15, 23, 42, 0.16) !important;
                }
                body.mcqs-mobile-web-mode .profile-menu-item {
                    color: #0f172a !important;
                    border-bottom: 1px solid #f1f5f9 !important;
                    font-weight: 600 !important;
                }
                body.mcqs-mobile-web-mode .profile-menu-item:hover {
                    background: #eff6ff !important;
                    color: #1d4ed8 !important;
                }

                /* 3. WHITE WEBSITE SECONDARY NAVIGATION BAR */
                body.mcqs-mobile-web-mode .mobile-web-subnav {
                    display: flex !important;
                    align-items: center !important;
                    justify-content: space-between !important;
                    background: #ffffff !important;
                    border-bottom: 1px solid #e2e8f0 !important;
                    padding: 8px 12px !important;
                    gap: 8px !important;
                    box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04) !important;
                }
                body.mcqs-mobile-web-mode.mcqs-quiz-screen-active .mobile-web-subnav {
                    display: none !important;
                }
                body.mcqs-mobile-web-mode .mw-subnav-left {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    min-width: 0;
                    overflow-x: auto;
                    scrollbar-width: none;
                }
                body.mcqs-mobile-web-mode .mw-subnav-left::-webkit-scrollbar { display: none; }
                body.mcqs-mobile-web-mode .mw-menu-btn {
                    background: #f1f5f9;
                    border: 1px solid #cbd5e1;
                    color: #0f172a;
                    padding: 6px 10px;
                    border-radius: 8px;
                    font-size: 12px;
                    font-weight: 800;
                    display: inline-flex;
                    align-items: center;
                    gap: 5px;
                    cursor: pointer;
                    flex-shrink: 0;
                    font-family: inherit;
                }
                body.mcqs-mobile-web-mode .mw-subnav-link {
                    color: #334155 !important;
                    font-size: 12px !important;
                    font-weight: 700 !important;
                    text-transform: none !important;
                    white-space: nowrap;
                    cursor: pointer;
                    padding: 4px 2px;
                }
                body.mcqs-mobile-web-mode .mw-subnav-install-btn {
                    background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%) !important;
                    color: #ffffff !important;
                    border: none !important;
                    border-radius: 999px !important;
                    padding: 6px 12px !important;
                    font-size: 11px !important;
                    font-weight: 800 !important;
                    display: inline-flex !important;
                    align-items: center !important;
                    gap: 5px !important;
                    white-space: nowrap !important;
                    flex-shrink: 0 !important;
                    box-shadow: 0 3px 10px rgba(37, 99, 235, 0.28) !important;
                    cursor: pointer !important;
                    font-family: inherit !important;
                }

                /* Search Overlay (White Theme) */
                body.mcqs-mobile-web-mode #searchWrapper.active {
                    background: #ffffff !important;
                    border-bottom: 1px solid #cbd5e1 !important;
                    box-shadow: 0 6px 20px rgba(15, 23, 42, 0.1) !important;
                }
                body.mcqs-mobile-web-mode #searchWrapper.active .search-input-container {
                    background: #f1f5f9 !important;
                    border: 1.5px solid #2563eb !important;
                    box-shadow: none !important;
                }
                body.mcqs-mobile-web-mode #searchWrapper.active #searchInput {
                    color: #0f172a !important;
                    background: transparent !important;
                }
                body.mcqs-mobile-web-mode #searchWrapper.active #searchSuggestions {
                    background: #ffffff !important;
                    border: 1px solid #cbd5e1 !important;
                    box-shadow: 0 14px 36px rgba(15, 23, 42, 0.16) !important;
                }
                body.mcqs-mobile-web-mode .search-result-item {
                    color: #0f172a !important;
                    border-bottom: 1px solid #f1f5f9 !important;
                }
                body.mcqs-mobile-web-mode .search-result-item div[style*="color:var(--primary-yellow)"] {
                    color: #1d4ed8 !important;
                }
                body.mcqs-mobile-web-mode .search-result-item div[style*="color:#fff"] {
                    color: #0f172a !important;
                }

                body.mcqs-mobile-web-mode:not(.mcqs-quiz-screen-active) .container {
                    padding: 12px 12px 28px 12px !important;
                }
                body.mcqs-mobile-web-mode.mcqs-quiz-screen-active .container {
                    padding: 12px 12px 32px 12px !important;
                }

                /* =====================================================================
                   4. MOBILE WEBSITE HOMEPAGE (CLEAN WHITE EDITORIAL PORTAL ARCHITECTURE)
                   ===================================================================== */
                .mw-home-wrap {
                    display: flex;
                    flex-direction: column;
                    gap: 16px;
                    width: 100%;
                }
                .mw-hero-section {
                    background: #ffffff;
                    border: 1px solid #e2e8f0;
                    border-radius: 16px;
                    padding: 20px 16px 18px 16px;
                    box-shadow: 0 3px 14px rgba(15, 23, 42, 0.04);
                }
                .mw-hero-eyebrow {
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    background: #eff6ff;
                    color: #1d4ed8;
                    border: 1px solid #dbeafe;
                    font-size: 11px;
                    font-weight: 800;
                    padding: 4px 10px;
                    border-radius: 999px;
                    margin-bottom: 10px;
                }
                .mw-hero-h1 {
                    margin: 0 0 8px 0;
                    font-size: 23px;
                    font-weight: 900;
                    line-height: 1.22;
                    letter-spacing: -0.4px;
                    color: #0f172a;
                }
                .mw-hero-h1 span {
                    color: #2563eb;
                }
                .mw-hero-sub {
                    margin: 0 0 16px 0;
                    font-size: 13.5px;
                    line-height: 1.55;
                    color: #475569;
                }
                .mw-hero-actions {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 9px;
                    margin-bottom: 16px;
                }
                .mw-btn-primary {
                    background: #2563eb !important;
                    color: #ffffff !important;
                    border: none !important;
                    border-radius: 10px !important;
                    padding: 11px 12px !important;
                    font-size: 13px !important;
                    font-weight: 800 !important;
                    cursor: pointer !important;
                    display: inline-flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                    gap: 6px !important;
                    box-shadow: 0 4px 12px rgba(37, 99, 235, 0.22) !important;
                    font-family: inherit !important;
                }
                .mw-btn-outline {
                    background: #ffffff !important;
                    color: #0f172a !important;
                    border: 1.5px solid #cbd5e1 !important;
                    border-radius: 10px !important;
                    padding: 11px 12px !important;
                    font-size: 13px !important;
                    font-weight: 800 !important;
                    cursor: pointer !important;
                    display: inline-flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                    gap: 6px !important;
                    font-family: inherit !important;
                }
                .mw-trust-grid {
                    display: grid;
                    grid-template-columns: repeat(3, minmax(0, 1fr));
                    gap: 8px;
                    padding-top: 14px;
                    border-top: 1px solid #f1f5f9;
                }
                .mw-trust-item {
                    background: #f8fafc;
                    border: 1px solid #e2e8f0;
                    border-radius: 10px;
                    padding: 8px 6px;
                    text-align: center;
                }
                .mw-trust-val {
                    font-size: 13.5px;
                    font-weight: 900;
                    color: #0f172a;
                }
                .mw-trust-lbl {
                    font-size: 10px;
                    font-weight: 700;
                    color: #64748b;
                    margin-top: 2px;
                }

                /* Editorial Section Container */
                .mw-section-card {
                    background: #ffffff;
                    border: 1px solid #e2e8f0;
                    border-radius: 16px;
                    padding: 16px;
                    box-shadow: 0 3px 12px rgba(15, 23, 42, 0.04);
                }
                .mw-sec-head {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 8px;
                    margin-bottom: 12px;
                    padding-bottom: 10px;
                    border-bottom: 1px solid #f1f5f9;
                }
                .mw-sec-title {
                    margin: 0;
                    font-size: 16px;
                    font-weight: 900;
                    color: #0f172a;
                    letter-spacing: -0.2px;
                }
                .mw-sec-sub {
                    font-size: 11.5px;
                    color: #64748b;
                    margin-top: 2px;
                }

                /* =====================================================================
                   NEW EDITORIAL EXAM PORTAL (COMPLETELY DIFFERENT FROM INSTALLED APP)
                   Tab Selector + Structured Directory Table — 100% Future-Proof
                   ===================================================================== */
                .mw-portal-selector-grid {
                    display: grid;
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 8px;
                    margin-bottom: 14px;
                }
                .mw-portal-selector-rail {
                    display: flex;
                    gap: 8px;
                    overflow-x: auto;
                    padding-bottom: 8px;
                    margin-bottom: 12px;
                    scrollbar-width: none;
                }
                .mw-portal-selector-rail::-webkit-scrollbar { display: none; }
                .mw-portal-tab {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 8px;
                    padding: 10px 11px;
                    border-radius: 11px;
                    background: #f8fafc;
                    border: 1.5px solid #e2e8f0;
                    color: #334155;
                    cursor: pointer;
                    text-align: left;
                    transition: all 0.16s ease;
                    min-width: 0;
                    font-family: inherit;
                }
                .mw-portal-tab.rail-item {
                    flex: 0 0 auto;
                    padding: 9px 13px;
                }
                .mw-portal-tab.span-full {
                    grid-column: 1 / -1;
                }
                .mw-portal-tab.active {
                    background: #0f172a;
                    border-color: #0f172a;
                    color: #ffffff;
                    box-shadow: 0 6px 16px rgba(15, 23, 42, 0.16);
                }
                .mw-portal-tab-name {
                    font-size: 13px;
                    font-weight: 800;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }
                .mw-portal-tab-cnt {
                    font-size: 10px;
                    font-weight: 800;
                    padding: 2px 6px;
                    border-radius: 999px;
                    background: #e2e8f0;
                    color: #475569;
                    flex-shrink: 0;
                }
                .mw-portal-tab.active .mw-portal-tab-cnt {
                    background: rgba(255, 255, 255, 0.18);
                    color: #ffffff;
                }

                .mw-portal-panel {
                    background: #f8fafc;
                    border: 1px solid #e2e8f0;
                    border-radius: 14px;
                    overflow: hidden;
                }
                .mw-portal-panel-head {
                    background: #ffffff;
                    padding: 13px 14px;
                    border-bottom: 1px solid #e2e8f0;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 10px;
                }
                .mw-portal-open-link {
                    background: #eff6ff;
                    color: #1d4ed8;
                    border: 1px solid #bfdbfe;
                    border-radius: 8px;
                    padding: 6px 10px;
                    font-size: 11.5px;
                    font-weight: 800;
                    white-space: nowrap;
                    cursor: pointer;
                    flex-shrink: 0;
                    font-family: inherit;
                }
                .mw-portal-filter-bar {
                    padding: 10px 12px 2px 12px;
                }
                .mw-portal-filter-input {
                    width: 100% !important;
                    background: #ffffff !important;
                    border: 1px solid #cbd5e1 !important;
                    border-radius: 9px !important;
                    padding: 8px 12px !important;
                    font-size: 12.5px !important;
                    color: #0f172a !important;
                    margin: 0 !important;
                    box-sizing: border-box !important;
                }
                .mw-portal-dir-table {
                    display: flex;
                    flex-direction: column;
                    padding: 8px 10px 10px 10px;
                    gap: 6px;
                }
                .mw-portal-dir-row {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 10px;
                    background: #ffffff;
                    border: 1px solid #e2e8f0;
                    border-radius: 10px;
                    padding: 10px 12px;
                    cursor: pointer;
                    transition: background 0.14s ease, border-color 0.14s ease;
                }
                .mw-portal-dir-row:active {
                    background: #eff6ff;
                    border-color: #93c5fd;
                }
                .mw-portal-mod-tag {
                    font-size: 10px;
                    font-weight: 800;
                    padding: 2px 7px;
                    border-radius: 6px;
                    white-space: nowrap;
                    flex-shrink: 0;
                }
                .mw-portal-expand-btn {
                    width: 100%;
                    margin-top: 4px;
                    background: #ffffff;
                    border: 1px dashed #cbd5e1;
                    color: #1d4ed8;
                    border-radius: 9px;
                    padding: 9px 12px;
                    font-size: 12px;
                    font-weight: 800;
                    cursor: pointer;
                    font-family: inherit;
                }

                /* HIGHLIGHTED APP BENEFITS SPOTLIGHT SECTION */
                .mw-app-spotlight {
                    background: linear-gradient(160deg, #fffbeb 0%, #ffffff 48%, #eff6ff 100%);
                    border: 2px solid #f59e0b;
                    border-radius: 18px;
                    padding: 18px 16px;
                    box-shadow: 0 10px 28px rgba(245, 158, 11, 0.14);
                }
                .mw-app-ribbon {
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    background: #f59e0b;
                    color: #0f172a;
                    font-size: 10.5px;
                    font-weight: 900;
                    padding: 4px 10px;
                    border-radius: 999px;
                    letter-spacing: 0.4px;
                    margin-bottom: 10px;
                }
                .mw-benefit-grid {
                    display: grid;
                    grid-template-columns: 1fr;
                    gap: 9px;
                    margin: 14px 0;
                }
                .mw-benefit-row {
                    display: flex;
                    align-items: flex-start;
                    gap: 10px;
                    background: #ffffff;
                    border: 1px solid #e2e8f0;
                    border-radius: 11px;
                    padding: 10px 12px;
                }
                .mw-benefit-ic {
                    width: 34px;
                    height: 34px;
                    border-radius: 9px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-size: 17px;
                    flex-shrink: 0;
                }
                .mw-compare-table {
                    width: 100%;
                    border-collapse: collapse;
                    background: #ffffff;
                    border: 1px solid #e2e8f0;
                    border-radius: 10px;
                    overflow: hidden;
                    font-size: 11.5px;
                    margin-bottom: 14px;
                }
                .mw-compare-table th {
                    background: #f8fafc;
                    color: #334155;
                    font-weight: 800;
                    padding: 8px 9px;
                    text-align: left;
                    border-bottom: 1px solid #e2e8f0;
                }
                .mw-compare-table td {
                    padding: 7px 9px;
                    color: #334155;
                    border-bottom: 1px solid #f1f5f9;
                    font-weight: 600;
                }
                .mw-compare-table tr:last-child td {
                    border-bottom: none;
                }
                .mw-install-cta-main {
                    width: 100%;
                    background: linear-gradient(135deg, #1d4ed8 0%, #2563eb 100%) !important;
                    color: #ffffff !important;
                    border: none !important;
                    border-radius: 12px !important;
                    padding: 13px 16px !important;
                    font-size: 14px !important;
                    font-weight: 900 !important;
                    cursor: pointer !important;
                    display: flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                    gap: 8px !important;
                    box-shadow: 0 6px 18px rgba(37, 99, 235, 0.3) !important;
                    font-family: inherit !important;
                }

                /* Website Directory Link Row & Footer */
                .mw-dir-link {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 10px;
                    background: #f8fafc;
                    border: 1px solid #e2e8f0;
                    border-radius: 11px;
                    padding: 11px 12px;
                    cursor: pointer;
                }
                .mw-site-footer {
                    background: #ffffff;
                    border: 1px solid #e2e8f0;
                    border-radius: 16px;
                    padding: 18px 16px;
                    color: #475569;
                    font-size: 12px;
                }
                .mw-footer-links {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 8px 14px;
                    margin: 12px 0 14px 0;
                    padding: 12px 0;
                    border-top: 1px solid #f1f5f9;
                    border-bottom: 1px solid #f1f5f9;
                }
                .mw-footer-link {
                    color: #334155;
                    font-weight: 700;
                    cursor: pointer;
                }

                /* Website Slide-Out Menu Drawer */
                #mwWebsiteNavDrawer {
                    display: none;
                    position: fixed;
                    inset: 0;
                    background: rgba(15, 23, 42, 0.45);
                    backdrop-filter: blur(4px);
                    z-index: 99995;
                    justify-content: flex-start;
                }
                #mwWebsiteNavDrawer.open {
                    display: flex;
                }
                .mw-drawer-panel {
                    width: 82vw;
                    max-width: 310px;
                    height: 100%;
                    background: #ffffff;
                    box-shadow: 8px 0 30px rgba(15, 23, 42, 0.18);
                    display: flex;
                    flex-direction: column;
                    padding: 16px;
                    box-sizing: border-box;
                    overflow-y: auto;
                }
                .mw-drawer-item {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    padding: 11px 12px;
                    border-radius: 10px;
                    color: #0f172a;
                    font-size: 13.5px;
                    font-weight: 700;
                    cursor: pointer;
                    margin-bottom: 4px;
                }
                .mw-drawer-item:hover, .mw-drawer-item:active {
                    background: #eff6ff;
                    color: #1d4ed8;
                }

      /* =====================================================================
5. CLEAN LIGHT-MODE ACCENT REFINEMENTS (ZERO [style*="..."] HACKS)
                   All surfaces, borders, text, palette & review views now run natively
                   off <html data-theme="light"> CSS tokens in style.css!
                   ===================================================================== */
                :root[data-theme="light"] .mcqs-modern-subtopic-card {
                    border-radius: 12px;
                    padding: 14px;
                }
                :root[data-theme="light"] .mcq-diagram-card.bg-dark {
                    background: #0f172a;
                    border: 1.5px solid #334155;
                    color: #f8fafc;
                }
                :root[data-theme="light"] .mcq-diagram-card.bg-dark .mcq-diagram-caption,
                :root[data-theme="light"] .mcq-diagram-card.bg-dark .mcq-diagram-caption * {
                    color: #f8fafc;
                }
                :root[data-theme="light"] .cat-icon {
                    filter: none;
                }
            }
        `;
        document.head.appendChild(st);
    }          

    // ==========================================
    // SAFE FUTURE-PROOF PATH NAVIGATION HELPER (IMMUNE TO SPECIAL CHARACTERS)
    // ==========================================
    window.mwGoPath = function(encodedJsonArr) {
        try {
            const arr = JSON.parse(decodeURIComponent(encodedJsonArr));
            if (Array.isArray(arr) && arr.length > 0) jumpToSection(arr);
        } catch (e) {}
    };

    // ==========================================
    // UNIVERSAL ANY-DEVICE APP INSTALLER (ANDROID, IOS, SAFARI, FIREFOX, SAMSUNG, IN-APP BROWSERS)
    // ==========================================
    window.mwSwitchInstallTab = function(tabKey) {
        document.querySelectorAll('.mw-inst-tab-btn').forEach(b => {
            const active = b.dataset.tab === tabKey;
            b.style.background = active ? '#2563eb' : '#f1f5f9';
            b.style.color = active ? '#ffffff' : '#334155';
            b.style.borderColor = active ? '#2563eb' : '#cbd5e1';
        });
        document.querySelectorAll('.mw-inst-tab-pane').forEach(p => {
            p.style.display = p.dataset.pane === tabKey ? 'block' : 'none';
        });
    };

    window.mwCopySiteUrlForInstall = async function() {
        const url = window.location.origin + '/';
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(url);
            } else {
                const ta = document.createElement('textarea');
                ta.value = url;
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                ta.remove();
            }
            showNotification('✅ Link copied! Paste it in Chrome or Safari to install.');
        } catch (e) {
            showNotification('📋 URL: ' + url);
        }
    };

    window.mwOpenInAndroidChrome = function() {
        const cleanHostPath = window.location.host + window.location.pathname;
        window.location.href = `intent://${cleanHostPath}#Intent;scheme=https;package=com.android.chrome;end`;
    };

    window.openUniversalInstallGuideModal = function() {
        const prof = detectDeviceInstallProfile();
        let modal = document.getElementById('mwUniversalInstallModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'mwUniversalInstallModal';
            modal.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.68); backdrop-filter:blur(6px); z-index:99998; display:none; align-items:center; justify-content:center; padding:14px; box-sizing:border-box;';
            modal.addEventListener('click', () => { modal.style.display = 'none'; });
            document.body.appendChild(modal);
        }

        const androidBrowserTip = prof.isSamsung
            ? `Tap the <b>⬇ Download icon</b> in Samsung Internet's bottom address bar (or tap <b>≡ Menu → Add page to → Home screen</b>).`
            : (prof.isFirefox
                ? `Tap <b>⋮ Menu</b> at the top/bottom right of Firefox and tap <b>"Install"</b> (or <b>"Add to Home screen"</b>).`
                : `Tap <b>⋮ Menu</b> at the top-right of your browser and select <b>"Install app"</b> or <b>"Add to Home screen"</b>.`);

        const iosBrowserTip = prof.isChromeIOS
            ? `In iPhone Chrome, tap the <b>Share icon (⬆)</b> inside the top-right address bar, scroll down, and tap <b>"Add to Home Screen"</b>.`
            : `In Safari, tap the <b>Share icon (⬆)</b> at the bottom bar, scroll down, and tap <b>"Add to Home Screen"</b>.`;

        modal.innerHTML = `
            <div onclick="event.stopPropagation()" style="width:100%; max-width:410px; background:#ffffff; border-radius:18px; border:1px solid #cbd5e1; padding:20px 18px; box-shadow:0 24px 60px rgba(15,23,42,0.3); color:#0f172a; max-height:88vh; overflow-y:auto; box-sizing:border-box;">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:12px;">
                    <div style="display:flex; align-items:center; gap:10px;">
                        <img src="/icon-192.png" alt="MCQsPrep" alt="MCQsPrep" style="width:42px; height:42px; border-radius:11px; border:1px solid #e2e8f0;">
                        <div>
                            <h3 style="margin:0; font-size:17px; font-weight:900; color:#0f172a;">Install MCQsPrep App</h3>
                            <div style="font-size:11.5px; color:#2563eb; font-weight:700;">Detected: ${prof.browserLabel}</div>
                        </div>
                    </div>
                    <button type="button" onclick="document.getElementById('mwUniversalInstallModal').style.display='none'" style="background:#f1f5f9; border:1px solid #cbd5e1; color:#334155; width:30px; height:30px; border-radius:8px; font-size:15px; font-weight:800; cursor:pointer;">✕</button>
                </div>

                <div style="background:#fffbeb; border:1px solid #fde68a; border-radius:10px; padding:9px 11px; font-size:11.5px; color:#92400e; margin-bottom:13px; line-height:1.45;">
                    ✨ <b>Unlock App Exclusives:</b> Daily 20-MCQ Quiz (12:01 AM), Daily Streak Tracker, 24/7 AI Photo Tutor, Mistake Clinic &amp; 60s Blitz (&lt;2MB, Free).
                </div>

                <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:6px; margin-bottom:14px;">
                    <button type="button" class="mw-inst-tab-btn" data-tab="android" onclick="mwSwitchInstallTab('android')" style="padding:7px 4px; border-radius:8px; border:1px solid #cbd5e1; font-size:11.5px; font-weight:800; cursor:pointer; font-family:inherit;">🤖 Android</button>
                    <button type="button" class="mw-inst-tab-btn" data-tab="ios" onclick="mwSwitchInstallTab('ios')" style="padding:7px 4px; border-radius:8px; border:1px solid #cbd5e1; font-size:11.5px; font-weight:800; cursor:pointer; font-family:inherit;">🍎 iPhone/iPad</button>
                    <button type="button" class="mw-inst-tab-btn" data-tab="inapp" onclick="mwSwitchInstallTab('inapp')" style="padding:7px 4px; border-radius:8px; border:1px solid #cbd5e1; font-size:11.5px; font-weight:800; cursor:pointer; font-family:inherit;">💬 WhatsApp/IG</button>
                </div>

                <div class="mw-inst-tab-pane" data-pane="android" style="display:none;">
                    <div style="display:flex; flex-direction:column; gap:9px; font-size:12.5px; color:#334155; line-height:1.5;">
                        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px 12px;">
                            <b style="color:#0f172a;">Step 1:</b> ${androidBrowserTip}
                        </div>
                        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px 12px;">
                            <b style="color:#0f172a;">Step 2:</b> Tap <b>"Install"</b> in the popup. The <b>MCQsPrep</b> icon will appear on your Home Screen in 2 seconds!
                        </div>
                    </div>
                </div>

                <div class="mw-inst-tab-pane" data-pane="ios" style="display:none;">
                    <div style="display:flex; flex-direction:column; gap:9px; font-size:12.5px; color:#334155; line-height:1.5;">
                        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px 12px;">
                            <b style="color:#0f172a;">Step 1:</b> ${iosBrowserTip}
                        </div>
                        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px 12px;">
                            <b style="color:#0f172a;">Step 2:</b> Scroll down the share sheet and tap <b>➕ Add to Home Screen</b>.
                        </div>
                        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px 12px;">
                            <b style="color:#0f172a;">Step 3:</b> Tap <b>"Add"</b> (top-right) and launch <b>MCQsPrep</b> directly from your iPhone Home Screen!
                        </div>
                    </div>
                </div>

                <div class="mw-inst-tab-pane" data-pane="inapp" style="display:none;">
                    <div style="background:#fef2f2; border:1px solid #fecaca; border-radius:10px; padding:10px 12px; font-size:12px; color:#991b1b; margin-bottom:10px; line-height:1.45;">
                        ⚠️ Apps like <b>WhatsApp, Instagram, Facebook &amp; Telegram</b> open links inside a mini-browser that blocks app installation.
                    </div>
                    <div style="display:flex; flex-direction:column; gap:8px; font-size:12.5px; color:#334155; line-height:1.5; margin-bottom:12px;">
                        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:9px 11px;">
                            <b style="color:#0f172a;">Step 1:</b> Tap <b>⋮</b> or <b>⋯</b> in the top-right corner and choose <b>"Open in Chrome"</b> or <b>"Open in Safari"</b>.
                        </div>
                        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:9px 11px;">
                            <b style="color:#0f172a;">Step 2:</b> Once opened in Chrome/Safari, tap <b>Install App</b>!
                        </div>
                    </div>
                    ${prof.isAndroid ? `<button type="button" onclick="mwOpenInAndroidChrome()" style="width:100%; background:#2563eb; color:#ffffff; border:none; border-radius:10px; padding:11px; font-size:13px; font-weight:800; cursor:pointer; margin-bottom:8px; font-family:inherit;">🚀 Open Directly in Chrome</button>` : ''}
                </div>

                <div style="display:flex; gap:8px; margin-top:14px;">
                    <button type="button" onclick="mwCopySiteUrlForInstall()" style="flex:1; background:#f1f5f9; color:#0f172a; border:1px solid #cbd5e1; border-radius:10px; padding:10px; font-size:12.5px; font-weight:800; cursor:pointer; font-family:inherit;">📋 Copy App Link</button>
                    <button type="button" onclick="document.getElementById('mwUniversalInstallModal').style.display='none'" style="flex:1; background:#0f172a; color:#ffffff; border:none; border-radius:10px; padding:10px; font-size:12.5px; font-weight:800; cursor:pointer; font-family:inherit;">Got It ✓</button>
                </div>
            </div>
        `;

        modal.style.display = 'flex';
        window.mwSwitchInstallTab(prof.defaultTab);
    };

    window.handleMobileWebUniversalInstall = async function() {
        if (typeof window.detectIfPwaAlreadyInstalled === 'function') {
            const alreadyInstalled = await window.detectIfPwaAlreadyInstalled();
            if (alreadyInstalled && typeof window.openAlreadyInstalledConfirmModal === 'function') {
                window.openAlreadyInstalledConfirmModal();
                return;
            }
        }

        const promptEvt = getAvailableInstallPrompt();
        if (promptEvt) {
            try {
                promptEvt.prompt();
                const res = await promptEvt.userChoice;
                if (res && res.outcome === 'accepted') {
                    showNotification('🎉 Installing MCQsPrep App! Check your Home Screen.');
                    backupDeferredPrompt = null;
                    if (typeof deferredPrompt !== 'undefined') deferredPrompt = null;
                    if (typeof window.syncAllInstallButtonsUI === 'function') window.syncAllInstallButtonsUI();
                    return;
                }
            } catch (e) {}
        }
        window.openUniversalInstallGuideModal();
    };
    if (typeof window.installPWA === 'function' && !window._origInstallPWAForMobileWeb) {
        window._origInstallPWAForMobileWeb = window.installPWA;
        window.installPWA = function() {
            if (isMobileWebsiteMode()) {
                window.handleMobileWebUniversalInstall();
                return;
            }
            return window._origInstallPWAForMobileWeb();
        };
    }

    // ==========================================
    // FUTURE-PROOF DYNAMIC DATA COLLECTORS
    // ==========================================
    function getLiveExamsForMobileWeb() {
        const deletedSet = new Set((typeof topicOverrides !== 'undefined' && topicOverrides && topicOverrides.deletedPaths) || []);
        const keys = new Set(Object.keys(typeof appData !== 'undefined' ? appData : {}));
        if (typeof customTopicTypes !== 'undefined') {
            Object.keys(customTopicTypes).forEach(dbKey => {
                if (deletedSet.has(dbKey)) return;
                const root = dbKey.split(' > ')[0];
                if (root && !deletedSet.has(root)) keys.add(root);
            });
        }
        return Array.from(keys)
            .filter(k => k && k !== 'Daily Quiz Challenge' && !deletedSet.has(k))
            .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
    }

    function getDirectChildrenForMobileWeb(pathArr) {
        const deletedSet = new Set((typeof topicOverrides !== 'undefined' && topicOverrides && topicOverrides.deletedPaths) || []);
        const fullPrefix = pathArr.join(' > ');
        let curr = typeof appData !== 'undefined' ? appData : {};
        for (let seg of pathArr) {
            curr = (curr && typeof curr === 'object') ? curr[seg] : null;
        }
        const set = new Set();
        if (curr && typeof curr === 'object' && !Array.isArray(curr)) {
            Object.keys(curr).forEach(k => {
                const full = fullPrefix ? `${fullPrefix} > ${k}` : k;
                if (!deletedSet.has(full)) set.add(k);
            });
        }
        if (typeof customTopicTypes !== 'undefined') {
            const pref = fullPrefix ? fullPrefix + ' > ' : '';
            Object.keys(customTopicTypes).forEach(dbKey => {
                if (deletedSet.has(dbKey)) return;
                if (pref && dbKey.startsWith(pref)) {
                    const seg = dbKey.slice(pref.length).split(' > ')[0];
                    if (seg && !deletedSet.has(pref + seg)) set.add(seg);
                }
            });
        }
        const diffOrder = ['Easy', 'Medium', 'Hard', 'Mixed'];
        return Array.from(set).sort((a, b) => {
            const cA = formatCleanTopicTitle(a);
            const cB = formatCleanTopicTitle(b);
            const iA = diffOrder.indexOf(cA);
            const iB = diffOrder.indexOf(cB);
            if (iA !== -1 && iB !== -1) return iA - iB;
            if (iA !== -1) return -1;
            if (iB !== -1) return 1;
            return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
        });
    }

    function classifyModuleTagForMobileWeb(cleanName, fullPath) {
        const meta = (typeof customTopicTypes !== 'undefined' && customTopicTypes[fullPath]) || null;
        const typeVal = meta ? (typeof meta === 'object' ? meta.type : meta) : null;
        const lower = String(cleanName || '').toLowerCase();

        if (typeVal === 'pdf' || /ncert|book|pdf|note|syllabus|formula|ebook/.test(lower)) {
            return { label: 'PDFs', bg: '#f3e8ff', color: '#7e22ce' };
        }
        if (/pyq|previous year|past paper/.test(lower)) {
            return { label: 'PYQs', bg: '#fce7f3', color: '#be185d' };
        }
        if (/mock|test series|grand test|practice paper|sample paper|model paper/.test(lower)) {
            return { label: 'Tests', bg: '#ffedd5', color: '#c2410c' };
        }
        if (/^class\s*\d+|grade\s*\d+/.test(lower)) {
            return { label: 'Class', bg: '#e0f2fe', color: '#0369a1' };
        }
        if (/mcq|practice|quiz|question bank/.test(lower)) {
            return { label: 'MCQs', bg: '#dcfce7', color: '#047857' };
        }
        return { label: 'Module', bg: '#f1f5f9', color: '#334155' };
    }

    // ==========================================
    // FUTURE-PROOF EDITORIAL EXAM PORTAL (TABBED DIRECTORY ARCHITECTURE)
    // ==========================================
    const mwPortalState = {
        activeExam: '',
        expanded: false,
        moduleFilter: ''
    };

    window.mwSelectPortalExam = function(encodedExamKey) {
        const examKey = decodeURIComponent(encodedExamKey);
        mwPortalState.activeExam = examKey;
        mwPortalState.expanded = false;
        mwPortalState.moduleFilter = '';
        renderMobileWebExamPortal();
    };

    window.mwTogglePortalExpand = function() {
        mwPortalState.expanded = !mwPortalState.expanded;
        renderMobileWebPortalModulesOnly();
    };

    window.mwFilterPortalModules = function(val) {
        mwPortalState.moduleFilter = (val || '').trim().toLowerCase();
        renderMobileWebPortalModulesOnly();
    };

    function renderMobileWebPortalModulesOnly() {
        const listMount = document.getElementById('mwPortalModulesList');
        if (!listMount) return;

        const exKey = mwPortalState.activeExam;
        if (!exKey) return;
        const cleanEx = typeof getTopicDisplayName === 'function' ? getTopicDisplayName([exKey], exKey) : formatCleanTopicTitle(exKey);
        const allMods = getDirectChildrenForMobileWeb([exKey]);

        // Future-proof empty state (e.g. if a new exam has no subfolders yet)
        if (allMods.length === 0) {
            const encodedRoot = encodeURIComponent(JSON.stringify([exKey]));
            listMount.innerHTML = `
                <div class="mw-portal-dir-row" onclick="mwGoPath('${encodedRoot}')">
                    <div style="display:flex; align-items:center; gap:9px; min-width:0;">
                        <span style="font-size:17px;">📝</span>
                        <div style="min-width:0;">
                            <div style="font-size:13px; font-weight:800; color:#0f172a;">Explore ${escHtml(cleanEx)} Content</div>
                            <div style="font-size:11px; color:#64748b;">Open available practice sets &amp; materials</div>
                        </div>
                    </div>
                    <span style="color:#2563eb; font-weight:900;">›</span>
                </div>
                <div class="mw-portal-dir-row" onclick="mwMockState.exam='${exKey.replace(/'/g, "\\'")}'; mwLaunchCustomMock()">
                    <div style="display:flex; align-items:center; gap:9px; min-width:0;">
                        <span style="font-size:17px;">🎯</span>
                        <div style="min-width:0;">
                            <div style="font-size:13px; font-weight:800; color:#0f172a;">Build Custom ${escHtml(cleanEx)} Mock Test</div>
                            <div style="font-size:11px; color:#64748b;">Create a custom 20–250 MCQ practice paper</div>
                        </div>
                    </div>
                    <span style="color:#2563eb; font-weight:900;">›</span>
                </div>
                <div class="mw-portal-dir-row" onclick="window.location.hash='#/progress/${encodeURIComponent(exKey)}'">
                    <div style="display:flex; align-items:center; gap:9px; min-width:0;">
                        <span style="font-size:17px;">📊</span>
                        <div style="min-width:0;">
                            <div style="font-size:13px; font-weight:800; color:#0f172a;">${escHtml(cleanEx)} Performance Analytics</div>
                            <div style="font-size:11px; color:#64748b;">View subject accuracy &amp; progress history</div>
                        </div>
                    </div>
                    <span style="color:#2563eb; font-weight:900;">›</span>
                </div>
            `;
            return;
        }

        const q = mwPortalState.moduleFilter;
        const filtered = allMods.filter(modKey => {
            if (!q) return true;
            const modName = typeof getTopicDisplayName === 'function' ? getTopicDisplayName([exKey, modKey], modKey) : formatCleanTopicTitle(modKey);
            return modName.toLowerCase().includes(q) || modKey.toLowerCase().includes(q);
        });

        if (filtered.length === 0) {
            listMount.innerHTML = `<div style="padding:18px 10px; text-align:center; font-size:12.5px; color:#64748b;">No topics matching "<b>${escHtml(q)}</b>" inside ${escHtml(cleanEx)}.</div>`;
            return;
        }

        const VISIBLE_LIMIT = 6;
        const showSlice = (q || mwPortalState.expanded) ? filtered : filtered.slice(0, VISIBLE_LIMIT);

        const rowsHtml = showSlice.map(modKey => {
            const fullPath = `${exKey} > ${modKey}`;
            const modName = typeof getTopicDisplayName === 'function' ? getTopicDisplayName([exKey, modKey], modKey) : formatCleanTopicTitle(modKey);
            const rawIcon = typeof getTopicDisplayIcon === 'function' ? getTopicDisplayIcon([exKey, modKey]) : null;
            const modIcon = getCleanSafeIcon(modName, rawIcon, fullPath);
            const subKids = getDirectChildrenForMobileWeb([exKey, modKey]);
            const tag = classifyModuleTagForMobileWeb(modName, fullPath);
            const encodedTarget = encodeURIComponent(JSON.stringify([exKey, modKey]));

            const subPreview = subKids.length > 0
                ? subKids.slice(0, 3).map(sk => typeof getTopicDisplayName === 'function' ? getTopicDisplayName([exKey, modKey, sk], sk) : formatCleanTopicTitle(sk)).join(' · ') + (subKids.length > 3 ? ` (+${subKids.length - 3})` : '')
                : `Direct ${cleanEx} practice & resources`;

            return `
                <div class="mw-portal-dir-row" onclick="mwGoPath('${encodedTarget}')">
                    <div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">
                        <span style="width:32px; height:32px; border-radius:8px; background:#f8fafc; border:1px solid #e2e8f0; display:flex; align-items:center; justify-content:center; font-size:16px; flex-shrink:0;">${modIcon}</span>
                        <div style="min-width:0; flex:1;">
                            <div style="font-size:13.5px; font-weight:800; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escHtml(modName)}</div>
                            <div style="font-size:11px; color:#64748b; margin-top:1px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escHtml(subPreview)}</div>
                        </div>
                    </div>
                    <div style="display:flex; align-items:center; gap:7px; flex-shrink:0;">
                        <span class="mw-portal-mod-tag" style="background:${tag.bg}; color:${tag.color};">${tag.label}</span>
                        <span style="color:#94a3b8; font-weight:900; font-size:16px;">›</span>
                    </div>
                </div>
            `;
        }).join('');

        const expandBtnHtml = (!q && filtered.length > VISIBLE_LIMIT)
            ? `<button type="button" class="mw-portal-expand-btn" onclick="mwTogglePortalExpand()">
                   ${mwPortalState.expanded ? 'Show fewer topics ▴' : `View all ${filtered.length} topics in ${escHtml(cleanEx)} ▾`}
               </button>`
            : '';

        listMount.innerHTML = rowsHtml + expandBtnHtml;
    }

    function renderMobileWebExamPortal() {
        const mount = document.getElementById('mwExamPortalMount');
        if (!mount) return;

        const exams = getLiveExamsForMobileWeb();
        if (exams.length === 0) {
            mount.innerHTML = `<div style="padding:18px; text-align:center; color:#64748b; font-size:13px;">Exam categories will appear here automatically once added.</div>`;
            return;
        }

        if (!mwPortalState.activeExam || !exams.includes(mwPortalState.activeExam)) {
            mwPortalState.activeExam = exams[0];
        }

        // Future-proof selector: 2-col balanced grid for <= 6 exams, scrollable rail if > 6 exams
        const useRail = exams.length > 6;
        const isOddGrid = !useRail && (exams.length % 2 === 1);

        const tabsHtml = exams.map((exKey, idx) => {
            const cleanEx = typeof getTopicDisplayName === 'function' ? getTopicDisplayName([exKey], exKey) : formatCleanTopicTitle(exKey);
            const rawIcon = typeof getTopicDisplayIcon === 'function' ? getTopicDisplayIcon([exKey]) : null;
            const ic = getCleanSafeIcon(cleanEx, rawIcon, exKey);
            const modCount = getDirectChildrenForMobileWeb([exKey]).length;
            const active = mwPortalState.activeExam === exKey;
            const spanCls = (isOddGrid && idx === exams.length - 1) ? ' span-full' : '';
            const railCls = useRail ? ' rail-item' : '';

            return `
                <button type="button" class="mw-portal-tab${active ? ' active' : ''}${spanCls}${railCls}" onclick="mwSelectPortalExam('${encodeURIComponent(exKey)}')">
                    <div style="display:flex; align-items:center; gap:7px; min-width:0;">
                        <span style="font-size:16px; flex-shrink:0;">${ic}</span>
                        <span class="mw-portal-tab-name">${escHtml(cleanEx)}</span>
                    </div>
                    <span class="mw-portal-tab-cnt">${modCount > 0 ? modCount : 'All'}</span>
                </button>
            `;
        }).join('');

        const activeKey = mwPortalState.activeExam;
        const activeClean = typeof getTopicDisplayName === 'function' ? getTopicDisplayName([activeKey], activeKey) : formatCleanTopicTitle(activeKey);
        const activeRawIcon = typeof getTopicDisplayIcon === 'function' ? getTopicDisplayIcon([activeKey]) : null;
        const activeIcon = getCleanSafeIcon(activeClean, activeRawIcon, activeKey);
        const activeMods = getDirectChildrenForMobileWeb([activeKey]);
        const encodedActiveArr = encodeURIComponent(JSON.stringify([activeKey]));

        mount.innerHTML = `
            <div class="${useRail ? 'mw-portal-selector-rail' : 'mw-portal-selector-grid'}">
                ${tabsHtml}
            </div>

            <div class="mw-portal-panel">
                <div class="mw-portal-panel-head">
                    <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                        <div style="width:38px; height:38px; border-radius:10px; background:#eff6ff; border:1px solid #dbeafe; display:flex; align-items:center; justify-content:center; font-size:20px; flex-shrink:0;">${activeIcon}</div>
                        <div style="min-width:0;">
                            <div style="font-size:15px; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escHtml(activeClean)} Directory</div>
                            <div style="font-size:11px; color:#64748b;">${activeMods.length > 0 ? `${activeMods.length} organized modules available` : 'Complete exam workspace'}</div>
                        </div>
                    </div>
                    <button type="button" class="mw-portal-open-link" onclick="mwGoPath('${encodedActiveArr}')">Open All &rarr;</button>
                </div>

                ${activeMods.length >= 8 ? `
                    <div class="mw-portal-filter-bar">
                        <input type="text" id="mwPortalModFilter" class="mw-portal-filter-input" placeholder="🔍 Filter topics inside ${escHtml(activeClean)}..." value="${escHtml(mwPortalState.moduleFilter)}" oninput="mwFilterPortalModules(this.value)">
                    </div>
                ` : ''}

                <div id="mwPortalModulesList" class="mw-portal-dir-table"></div>
            </div>
        `;

        renderMobileWebPortalModulesOnly();
    }

    // ==========================================
    // SLIDE-OUT WEBSITE MENU DRAWER & SUBNAV BAR (NO DAILY QUIZ / NO STREAK)
    // ==========================================
    window.toggleMobileWebDrawer = function(forceOpen) {
        let drawer = document.getElementById('mwWebsiteNavDrawer');
        if (!drawer) {
            drawer = document.createElement('div');
            drawer.id = 'mwWebsiteNavDrawer';
            drawer.addEventListener('click', () => drawer.classList.remove('open'));
            document.body.appendChild(drawer);
        }

        const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : !drawer.classList.contains('open');
        if (!shouldOpen) {
            drawer.classList.remove('open');
            return;
        }

        const exams = getLiveExamsForMobileWeb();
        const examLinksHtml = exams.map(ex => {
            const clean = typeof getTopicDisplayName === 'function' ? getTopicDisplayName([ex], ex) : formatCleanTopicTitle(ex);
            const rawIcon = typeof getTopicDisplayIcon === 'function' ? getTopicDisplayIcon([ex]) : null;
            const ic = getCleanSafeIcon(clean, rawIcon, ex);
            const encodedArr = encodeURIComponent(JSON.stringify([ex]));
            return `<div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); mwGoPath('${encodedArr}')"><span>${ic} ${escHtml(clean)}</span><span style="color:#94a3b8;">›</span></div>`;
        }).join('');

        drawer.innerHTML = `
            <div class="mw-drawer-panel" onclick="event.stopPropagation()">
                <div style="display:flex; justify-content:space-between; align-items:center; padding-bottom:12px; margin-bottom:12px; border-bottom:1px solid #e2e8f0;">
                    <div style="font-size:18px; font-weight:900; color:#0f172a;">🩺 MCQsPrep<span style="color:#2563eb;">.</span></div>
                    <button type="button" onclick="toggleMobileWebDrawer(false)" style="background:#f1f5f9; border:1px solid #cbd5e1; color:#334155; width:30px; height:30px; border-radius:8px; font-weight:800; cursor:pointer;">✕</button>
                </div>

                <div style="font-size:10.5px; font-weight:800; color:#64748b; text-transform:uppercase; padding:0 12px 6px 12px;">Website Navigation</div>
                <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); goHome()"><span>🏠 Home</span><span style="color:#94a3b8;">›</span></div>
                <div class="mw-drawer-item" style="color:#1d4ed8; background:#eff6ff;" onclick="toggleMobileWebDrawer(false); window.openCbtArena('tests')"><span>🖥️ All-India NTA CBT Arena</span><span style="color:#2563eb;">›</span></div>
                <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); forceCwStep1()"><span>🎯 Custom Mock Builder</span><span style="color:#94a3b8;">›</span></div>
                <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); window.openRevisionHub('flashcards')"><span>🃏 3D NCERT Flashcards</span><span style="color:#94a3b8;">›</span></div>
                <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); window.openOfflineHub('offline')"><span>📥 Offline &amp; Push Alerts</span><span style="color:#94a3b8;">›</span></div>
                <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); showLeaderboardOptions()"><span>🏆 All-India Leaderboards</span><span style="color:#94a3b8;">›</span></div>
                <div class="mw-drawer-item" style="color:#dc2626; background:#fef2f2;" onclick="toggleMobileWebDrawer(false); window.openLiveAits()"><span>🔴 All-India Live Tests (AITS)</span><span style="color:#dc2626;">›</span></div>
                <div class="mw-drawer-item" style="color:#ea580c;" onclick="toggleMobileWebDrawer(false); window.openChallengeHub()"><span>⚔️ 1v1 Friend Battles</span><span style="color:#ea580c;">›</span></div>
                <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); window.openStudyPlanner()"><span>🍅 Study Planner &amp; Timer</span><span style="color:#94a3b8;">›</span></div>
                <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); window.openSyllabusTracker()"><span>🗺️ Syllabus Mastery</span><span style="color:#94a3b8;">›</span></div>
                <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); window.openFormulaHub()"><span>📐 Formula &amp; Cheat-Sheets</span><span style="color:#94a3b8;">›</span></div>
                <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); window.openRankPredictor('neet')"><span>🩺 NEET Rank Predictor</span><span style="color:#94a3b8;">›</span></div>
                <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); window.openRankPredictor('jee')"><span>🚀 JEE Percentile Predictor</span><span style="color:#94a3b8;">›</span></div>
                <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); window.location.hash='#/progress'"><span>📊 Track Progress</span><span style="color:#94a3b8;">›</span></div>
                <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); window.openMistakeNotebook()"><span>📓 Mistake Notebook</span><span style="color:#94a3b8;">›</span></div>
                <div class="mw-drawer-item" onclick="toggleMobileWebDrawer(false); window.location.hash='#/bookmarks'"><span>🔖 Saved Bookmarks</span><span style="color:#94a3b8;">›</span></div>

                <div style="font-size:10.5px; font-weight:800; color:#64748b; text-transform:uppercase; padding:12px 12px 6px 12px; border-top:1px solid #f1f5f9; margin-top:8px;">Exam Categories</div>
                ${examLinksHtml}

                <div style="margin-top:auto; padding-top:14px; border-top:1px solid #e2e8f0;">
                    <div style="background:#fffbeb; border:1px solid #fde68a; border-radius:12px; padding:12px;">
                        <div style="font-size:12px; font-weight:900; color:#92400e; margin-bottom:4px;">📲 Unlock App-Only Features</div>
                        <div style="font-size:11px; color:#78350f; line-height:1.45; margin-bottom:10px;">Install free to unlock <b>Daily 20-MCQ Quiz, Streak Tracker, 24/7 AI Photo Tutor &amp; Mistake Clinic</b>!</div>
                        <button type="button" onclick="toggleMobileWebDrawer(false); handleMobileWebUniversalInstall()" class="mw-install-cta-main" style="padding:10px 12px !important; font-size:12.5px !important;">⬇ Install Free App</button>
                    </div>
                </div>
            </div>
        `;
        drawer.classList.add('open');
    };

    function syncMobileWebsiteSubnavBar() {
        const subnav = document.querySelector('.mobile-web-subnav');
        if (!subnav) return;

        if (!isMobileWebsiteMode()) {
            if (subnav.dataset.mwOrigHtml) {
                subnav.innerHTML = subnav.dataset.mwOrigHtml;
                delete subnav.dataset.mwOrigHtml;
                delete subnav.dataset.mwUpgraded;
            }
            return;
        }

        if (!subnav.dataset.mwOrigHtml) {
            subnav.dataset.mwOrigHtml = subnav.innerHTML;
        }
        if (subnav.dataset.mwUpgraded === 'true') return;
        subnav.dataset.mwUpgraded = 'true';

        subnav.innerHTML = `
            <div class="mw-subnav-left">
                <button type="button" class="mw-menu-btn" onclick="toggleMobileWebDrawer(true)">☰ Menu</button>
                <a class="mw-subnav-link" onclick="goHome()">Home</a>
                <a class="mw-subnav-link" onclick="forceCwStep1()">Mock Test</a>
                <a class="mw-subnav-link" onclick="showLeaderboardOptions()">Ranks</a>
            </div>
            <button type="button" class="mw-subnav-install-btn" onclick="handleMobileWebUniversalInstall()">⬇ Install App</button>
        `;
        if (typeof window.syncAllInstallButtonsUI === 'function') window.syncAllInstallButtonsUI();
    }

    // ==========================================
    // MOBILE WEBSITE CUSTOM MOCK MINI-BUILDER
    // ==========================================
    const mwMockState = { exam: '', diff: 'Mixed', limit: 45 };
    window.mwMockState = mwMockState;

    window.mwSetMockOpt = function(key, val) {
        mwMockState[key] = val;
        renderMobileWebCustomMockCard();
    };

    window.mwLaunchCustomMock = function() {
        const exams = getLiveExamsForMobileWeb();
        const excluded = new Set((window.customPracticeConfig && Array.isArray(window.customPracticeConfig.excludedExams)) ? window.customPracticeConfig.excludedExams : []);
        const valid = exams.filter(e => !excluded.has(e));
        const chosen = mwMockState.exam || valid[0] || exams[0] || '';
        if (!chosen) { forceCwStep1(); return; }

        cwPath = chosen;
        cwDiff = mwMockState.diff || 'Mixed';
        cwLimit = Number(mwMockState.limit) || 45;
        cwSelectedSubjects = [];
        cwSelectedChapters = [];
        window.location.hash = '#/custom-setup';
        setTimeout(() => {
            if (typeof cwStep2 === 'function') {
                cwStep2();
                const dEl = document.getElementById('cwDiffSelect');
                if (dEl) dEl.value = cwDiff;
                const nEl = document.getElementById('cwNum');
                if (nEl) nEl.value = String(cwLimit);
                if (typeof cwValidateLimit === 'function') cwValidateLimit();
            }
        }, 60);
    };

    function renderMobileWebCustomMockCard() {
        const mount = document.getElementById('mwCustomMockMount');
        if (!mount) return;
        const exams = getLiveExamsForMobileWeb();
        const excluded = new Set((window.customPracticeConfig && Array.isArray(window.customPracticeConfig.excludedExams)) ? window.customPracticeConfig.excludedExams : []);
        const valid = exams.filter(e => !excluded.has(e));
        const list = valid.length ? valid : exams;
        if (!mwMockState.exam || !list.includes(mwMockState.exam)) mwMockState.exam = list[0] || 'NEET';

        const pillStyle = (active) => active
            ? 'background:#2563eb; color:#ffffff; border:1px solid #2563eb; padding:6px 11px; border-radius:8px; font-size:11.5px; font-weight:800; cursor:pointer; font-family:inherit;'
            : 'background:#f8fafc; color:#334155; border:1px solid #cbd5e1; padding:6px 11px; border-radius:8px; font-size:11.5px; font-weight:700; cursor:pointer; font-family:inherit;';

        const examBtns = list.map(ex => {
            const clean = typeof getTopicDisplayName === 'function' ? getTopicDisplayName([ex], ex) : formatCleanTopicTitle(ex);
            return `<button type="button" style="${pillStyle(mwMockState.exam === ex)}" onclick="mwSetMockOpt('exam', '${ex.replace(/'/g, "\\'")}')">${escHtml(clean)}</button>`;
        }).join('');

        const diffBtns = ['Mixed', 'Easy', 'Medium', 'Hard'].map(d =>
            `<button type="button" style="${pillStyle(mwMockState.diff === d)} flex:1;" onclick="mwSetMockOpt('diff', '${d}')">${d}</button>`
        ).join('');

        const countBtns = [25, 45, 90, 180].map(n =>
            `<button type="button" style="${pillStyle(Number(mwMockState.limit) === n)} flex:1;" onclick="mwSetMockOpt('limit', ${n})">${n} Q</button>`
        ).join('');

        mount.innerHTML = `
            <div class="mw-section-card">
                <div class="mw-sec-head">
                    <div>
                        <h2 class="mw-sec-title">🎯 Custom Mock Test Builder</h2>
                        <div class="mw-sec-sub">Mix subjects &amp; chapters (20–250 MCQs)</div>
                    </div>
                    <span style="background:#eff6ff; color:#1d4ed8; font-size:10.5px; font-weight:800; padding:3px 8px; border-radius:999px;">Free</span>
                </div>

                <div style="display:flex; flex-direction:column; gap:10px; margin-bottom:13px;">
                    <div>
                        <div style="font-size:10.5px; font-weight:800; color:#64748b; text-transform:uppercase; margin-bottom:5px;">1. Target Exam</div>
                        <div style="display:flex; flex-wrap:wrap; gap:6px;">${examBtns}</div>
                    </div>
                    <div>
                        <div style="font-size:10.5px; font-weight:800; color:#64748b; text-transform:uppercase; margin-bottom:5px;">2. Difficulty</div>
                        <div style="display:flex; gap:6px;">${diffBtns}</div>
                    </div>
                    <div>
                        <div style="font-size:10.5px; font-weight:800; color:#64748b; text-transform:uppercase; margin-bottom:5px;">3. Questions</div>
                        <div style="display:flex; gap:6px;">${countBtns}</div>
                    </div>
                </div>

                <button type="button" class="mw-btn-primary" style="width:100%;" onclick="mwLaunchCustomMock()">
                    Configure Chapters &amp; Start (${mwMockState.limit} MCQs) &rarr;
                </button>
            </div>
        `;
    }

    // ==========================================
    // APP-EXCLUSIVE FALLBACK IF DAILY QUIZ ROUTE OPENED DIRECTLY ON MOBILE WEB
    // ==========================================
    function renderMobileWebDailyQuizAppExclusiveCard() {
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        mc.innerHTML = `
            <div class="mw-home-wrap page-transition">
                <section class="mw-app-spotlight" style="text-align:center; padding:26px 18px;">
                    <div class="mw-app-ribbon">📲 INSTALLED APP EXCLUSIVE</div>
                    <div style="font-size:44px; margin:6px 0 8px 0;">📅 🔥</div>
                    <h1 style="margin:0 0 8px 0; font-size:21px; font-weight:900; color:#0f172a;">Daily Quiz &amp; Streak Tracker Are Exclusive to the App</h1>
                    <p style="margin:0 0 18px 0; font-size:13px; color:#475569; line-height:1.55;">
                        Install the free MCQsPrep App (&lt;2 MB) to unlock <b>20 exam-weighted Daily MCQs every morning at 12:01 AM</b>, automatic <b>Daily Streaks</b>, <b>24/7 AI Photo Tutor</b>, and the <b>Zero-Repeat Mistake Clinic</b>.
                    </p>
                    <button type="button" class="mw-install-cta-main" onclick="handleMobileWebUniversalInstall()" style="margin-bottom:10px;">
                        📲 Install Free App Now
                    </button>
                    <button type="button" class="mw-btn-outline" style="width:100%;" onclick="goHome()">
                        ❮ Back to Website Home
                    </button>
                </section>
            </div>
        `;
    }

    // ==========================================
    // DEDICATED MOBILE WEBSITE HOMEPAGE RENDERER
    // ==========================================
    function renderMobileWebsiteHome() {
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;

        const exams = getLiveExamsForMobileWeb();

        // Filter Quick Links & Essential Practice (Strictly exclude Daily Quiz Challenge on Mobile Website)
        const quickLinks = ((window.sidebarConfig && Array.isArray(window.sidebarConfig.quickLinks)) ? window.sidebarConfig.quickLinks : [])
            .filter(item => item && item.path && !String(item.path).startsWith('Daily Quiz Challenge'));
        const essentialLinks = ((window.sidebarConfig && Array.isArray(window.sidebarConfig.essentialPractice)) ? window.sidebarConfig.essentialPractice : [])
            .filter(item => item && item.path && !String(item.path).startsWith('Daily Quiz Challenge'));
        const combinedResourceLinks = [...quickLinks, ...essentialLinks];

        const resourcesSectionHtml = combinedResourceLinks.length > 0 ? `
            <section class="mw-section-card">
                <div class="mw-sec-head">
                    <div>
                        <h2 class="mw-sec-title">📖 Quick Study Resources</h2>
                        <div class="mw-sec-sub">Direct shortcuts to NCERT PDFs, PYQs &amp; practice sets</div>
                    </div>
                </div>
                <div style="display:flex; flex-direction:column; gap:8px;">
                    ${combinedResourceLinks.map(item => {
                        const title = typeof resolveAdminLinkTitle === 'function' ? resolveAdminLinkTitle(item) : (item.title || item.path.split(' > ').pop());
                        const ic = getCleanSafeIcon(title, item.icon, item.path);
                        return `
                            <div class="mw-dir-link" onclick="openSidebarItem('${encodeURIComponent(item.path)}')">
                                <span style="font-size:13px; font-weight:700; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${ic} ${escHtml(title)}</span>
                                <span style="color:#2563eb; font-weight:900; font-size:15px;">›</span>
                            </div>`;
                    }).join('')}
                </div>
            </section>
        ` : '';

        mc.innerHTML = `
            <div class="mw-home-wrap page-transition">
                <!-- 1. CLEAN WHITE EDITORIAL WEBSITE HERO (NO DAILY QUIZ / NO STREAK) -->
                <section class="mw-hero-section">
                    <div class="mw-hero-eyebrow">🇮🇳 India's Free Exam Preparation Website</div>
                    <h1 class="mw-hero-h1">Practice <span>NEET, JEE, Boards &amp; GK</span> MCQs Online for Free.</h1>
                    <p class="mw-hero-sub">
                        Solve chapter-wise NCERT MCQs, build custom full-length mock tests, read NCERT PDFs &amp; PYQs, and compare your All-India rank.
                    </p>
                    <div class="mw-hero-actions">
                        <button type="button" class="mw-btn-primary" onclick="document.getElementById('mwExamsAnchor')?.scrollIntoView({behavior:'smooth'})">
                            📚 Browse Exams &darr;
                        </button>
                        <button type="button" class="mw-btn-outline" onclick="forceCwStep1()">
                            🎯 Custom Mock
                        </button>
                    </div>
                    <div class="mw-trust-grid">
                        <div class="mw-trust-item">
                            <div class="mw-trust-val" style="color:#2563eb;">${exams.length} Exams</div>
                            <div class="mw-trust-lbl">Active Portals</div>
                        </div>
                        <div class="mw-trust-item">
                            <div class="mw-trust-val" style="color:#059669;">100% Free</div>
                            <div class="mw-trust-lbl">MCQs &amp; PDFs</div>
                        </div>
                        <div class="mw-trust-item">
                            <div class="mw-trust-val" style="color:#7c3aed;">20–250 Q</div>
                            <div class="mw-trust-lbl">Custom Mocks</div>
                        </div>
                    </div>
                </section>

                <!-- 2. MODERN TABBED EXAM PORTAL (COMPLETELY DIFFERENT FROM APP + FUTURE-PROOF) -->
                <section id="mwExamsAnchor" class="mw-section-card">
                    <div class="mw-sec-head">
                        <div>
                            <h2 class="mw-sec-title">🏛️ Exam Preparation Portals</h2>
                            <div class="mw-sec-sub">Pick your exam tab to browse organized subjects &amp; resources</div>
                        </div>
                        <button type="button" onclick="window.location.hash='#/progress'" style="background:#f1f5f9; border:1px solid #cbd5e1; color:#1d4ed8; padding:5px 10px; border-radius:8px; font-size:11px; font-weight:800; cursor:pointer; font-family:inherit;">📊 My Stats</button>
                    </div>
                    <div id="mwExamPortalMount"></div>
                </section>

                <!-- 2B. DEDICATED HIGHLIGHTED NTA CBT ARENA (WHITE EDITORIAL MOBILE WEBSITE THEME) -->
                <section class="mw-section-card" style="background:linear-gradient(160deg, #eff6ff 0%, #ffffff 55%, #f0fdf4 100%); border:2px solid #2563eb; box-shadow:0 8px 24px rgba(37,99,235,0.12);">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; flex-wrap:wrap;">
                        <span style="background:#2563eb; color:#ffffff; font-size:10px; font-weight:900; padding:3px 10px; border-radius:999px; letter-spacing:0.4px;">🖥️ OFFICIAL NTA CBT ARENA</span>
                        <span style="font-size:11px; font-weight:800; color:${currentUser ? '#059669' : '#b45309'};">${currentUser ? '✅ Signed In' : '🔐 Sign-In Required'}</span>
                    </div>
                    <h2 style="margin:0 0 5px 0; font-size:18px; font-weight:900; color:#0f172a; line-height:1.25;">All-India NTA CBT Mock Tests &amp; AIR Board</h2>
                    <p style="margin:0 0 12px 0; font-size:12.5px; color:#475569; line-height:1.5;">
                        Attempt full-length timed NEET (180Q/180m) &amp; JEE Main (75Q/180m) papers with official subject weightage, Easy/Med/Hard balance, 5-color palette, and <b>zero repeated correct questions</b>.
                    </p>
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:12px;">
                        ${exams.filter(ex => !/\bboards?\b|general\s*knowledge|\bgk\b/i.test(`${ex} ${formatCleanTopicTitle(ex)}`)).slice(0, 2).map(ex => {
                            const clean = formatCleanTopicTitle(ex);
                            const isNeet = /neet/i.test(clean);
                            const safeEx = ex.replace(/'/g, "\\'");
                            return `
                                <div onclick="window.openCbtArena('tests', '${safeEx}')" style="background:#ffffff; border:1.5px solid ${isNeet ? '#86efac' : '#93c5fd'}; border-radius:11px; padding:10px; cursor:pointer;">
                                    <div style="font-size:13px; font-weight:900; color:#0f172a;">${isNeet ? '🩺' : '🚀'} ${escHtml(clean)} CBT</div>
                                    <div style="font-size:10.5px; color:${isNeet ? '#047857' : '#1d4ed8'}; font-weight:800; margin-top:2px;">${isNeet ? '180Q • 180m • 720M' : (/jee/i.test(clean) ? '75Q • 180m • 300M' : '100Q • 120m • 400M')}</div>
                                </div>`;
                        }).join('')}
                    </div>
                    <div style="display:grid; grid-template-columns:1.4fr 1fr; gap:8px;">
                        <button type="button" class="mw-btn-primary" onclick="window.openCbtArena('tests')" style="width:100%;">🖥️ Open CBT Arena &rarr;</button>
                        <button type="button" class="mw-btn-outline" onclick="window.openCbtArena('leaderboard')" style="width:100%; border-color:#2563eb !important; color:#1d4ed8 !important;">🏆 AIR Board</button>
                    </div>
                </section>

                <!-- 3. HIGHLIGHTED INSTALLED APP BENEFITS (INCLUDES DAILY QUIZ & STREAKS) -->
                <section class="mw-app-spotlight" id="mwAppBenefitsAnchor">
                    <div class="mw-app-ribbon">⭐ RECOMMENDED FOR STUDENTS • FREE APP</div>
                    <h2 style="margin:0 0 6px 0; font-size:19px; font-weight:900; color:#0f172a; line-height:1.25;">
                        Install the MCQsPrep App to Unlock 5 Exclusive Study Tools!
                    </h2>
                    <p style="margin:0; font-size:12.5px; color:#475569; line-height:1.5;">
                        Free, under 2 MB, works on Android &amp; iPhone — get powerful daily preparation tools available <b>only in the installed app</b>.
                    </p>

                    <div class="mw-benefit-grid">
                        <div class="mw-benefit-row">
                            <div class="mw-benefit-ic" style="background:#ffedd5;">📅</div>
                            <div>
                                <div style="font-size:13px; font-weight:800; color:#0f172a;">Daily Quiz (20 Weighted MCQs) &amp; 🔥 Streaks <span style="background:#ffedd5; color:#c2410c; font-size:9.5px; padding:2px 6px; border-radius:999px; margin-left:4px;">APP ONLY</span></div>
                                <div style="font-size:11.5px; color:#475569; margin-top:2px;">Fresh 20-MCQ exam-weightage test every morning at 12:01 AM with wrong/skipped revision &amp; daily streak tracking.</div>
                            </div>
                        </div>
                        <div class="mw-benefit-row">
                            <div class="mw-benefit-ic" style="background:#fef3c7;">✨</div>
                            <div>
                                <div style="font-size:13px; font-weight:800; color:#0f172a;">24/7 NCERT AI Photo Tutor <span style="background:#fef3c7; color:#b45309; font-size:9.5px; padding:2px 6px; border-radius:999px; margin-left:4px;">APP ONLY</span></div>
                                <div style="font-size:11.5px; color:#475569; margin-top:2px;">Snap or crop any textbook question for instant step-by-step solutions &amp; Doubt Diary.</div>
                            </div>
                        </div>
                        <div class="mw-benefit-row">
                            <div class="mw-benefit-ic" style="background:#e0f2fe;">🩺</div>
                            <div>
                                <div style="font-size:13px; font-weight:800; color:#0f172a;">Zero-Repeat Mistake Clinic &amp; 60s Blitz <span style="background:#e0f2fe; color:#0369a1; font-size:9.5px; padding:2px 6px; border-radius:999px; margin-left:4px;">APP ONLY</span></div>
                                <div style="font-size:11.5px; color:#475569; margin-top:2px;">Automatically collects your wrong &amp; skipped MCQs + 60-second rapid reflex challenges.</div>
                            </div>
                        </div>
                        <div class="mw-benefit-row">
                            <div class="mw-benefit-ic" style="background:#dcfce7;">⚡</div>
                            <div>
                                <div style="font-size:13px; font-weight:800; color:#0f172a;">Distraction-Free Fullscreen &amp; 0ms Launch</div>
                                <div style="font-size:11.5px; color:#475569; margin-top:2px;">No browser address bar, native bottom dock, 1-tap Home Screen access &amp; offline-cached speed.</div>
                            </div>
                        </div>
                    </div>

                    <table class="mw-compare-table">
                        <thead>
                            <tr>
                                <th>Feature</th>
                                <th style="text-align:center;">Website</th>
                                <th style="text-align:center; color:#1d4ed8;">Installed App</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td>Chapter MCQs, PDFs &amp; Custom Mocks</td>
                                <td style="text-align:center; color:#059669;">✓ Free</td>
                                <td style="text-align:center; color:#059669; font-weight:800;">✓ Free</td>
                            </tr>
                            <tr>
                                <td>Daily 20-MCQ Quiz &amp; 🔥 Streak Tracker</td>
                                <td style="text-align:center; color:#94a3b8;">—</td>
                                <td style="text-align:center; color:#1d4ed8; font-weight:800;">✓ Unlocked</td>
                            </tr>
                            <tr>
                                <td>24/7 AI Photo &amp; Text Tutor</td>
                                <td style="text-align:center; color:#94a3b8;">—</td>
                                <td style="text-align:center; color:#1d4ed8; font-weight:800;">✓ Unlocked</td>
                            </tr>
                            <tr>
                                <td>Mistake Clinic &amp; 60s Speed Blitz</td>
                                <td style="text-align:center; color:#94a3b8;">—</td>
                                <td style="text-align:center; color:#1d4ed8; font-weight:800;">✓ Unlocked</td>
                            </tr>
                            <tr>
                                <td>Fullscreen Focus &amp; Instant Launch</td>
                                <td style="text-align:center; color:#94a3b8;">—</td>
                                <td style="text-align:center; color:#1d4ed8; font-weight:800;">✓ Unlocked</td>
                            </tr>
                        </tbody>
                    </table>

                    <button type="button" class="mw-install-cta-main" onclick="handleMobileWebUniversalInstall()">
                        <span>📲</span> <span>Install Free MCQsPrep App Now</span>
                    </button>
                    <div style="text-align:center; font-size:11px; color:#64748b; margin-top:8px; font-weight:600;">
                        Works on Android • iPhone / iPad • Chrome • Safari • Samsung • Edge
                    </div>
                </section>

                <!-- 3B. 5-MINUTE 3D NCERT FLASHCARDS & SRS CARD (MOBILE WEBSITE WHITE THEME) -->
                <section class="mw-section-card" style="background:linear-gradient(155deg, #f5f3ff 0%, #ffffff 55%, #ecfdf5 100%); border:1.5px solid #c4b5fd;">
                    <div class="mw-sec-head" style="border-bottom-color:#ede9fe;">
                        <div>
                            <h2 class="mw-sec-title">🃏 5-Min 3D NCERT &amp; Formula Flashcards</h2>
                            <div class="mw-sec-sub">Flip-card revision for formulas, reactions &amp; high-yield NCERT lines</div>
                        </div>
                        <span style="background:#ede9fe; color:#6d28d9; font-size:10px; font-weight:900; padding:3px 8px; border-radius:999px;">NEW</span>
                    </div>
                    <div style="display:grid; grid-template-columns:1.3fr 1fr; gap:8px;">
                        <button type="button" class="mw-btn-primary" style="background:#7c3aed !important; width:100%;" onclick="window.openRevisionHub('flashcards')">🃏 Open Flashcards &rarr;</button>
                        <button type="button" class="mw-btn-outline" style="width:100%; border-color:#10b981 !important; color:#047857 !important;" onclick="window.openRevisionHub('srs')">🧠 SRS Queue</button>
                    </div>
                </section>

                <!-- 4. CUSTOM MOCK TEST BUILDER -->
                <div id="mwCustomMockMount"></div>

                <!-- 5. QUICK STUDY RESOURCES (AUTOMATICALLY HIDES IF EMPTY, NO DAILY QUIZ) -->
                ${resourcesSectionHtml}

                <!-- 6. GENUINE WEBSITE FOOTER (NO DAILY QUIZ LINK) -->
                <footer class="mw-site-footer">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <div style="font-size:16px; font-weight:900; color:#0f172a;">🩺 MCQsPrep<span style="color:#2563eb;">.</span></div>
                        <span style="font-size:11px; background:#eff6ff; color:#1d4ed8; padding:3px 8px; border-radius:999px; font-weight:800;">Web Edition</span>
                    </div>
                    <p style="margin:6px 0 0 0; font-size:12px; color:#64748b; line-height:1.5;">
                        Free Indian exam preparation website for NEET-UG, JEE Main, Class 9–12 Boards &amp; General Knowledge.
                    </p>
                    <div class="mw-footer-links">
                        <span class="mw-footer-link" onclick="goHome()">Home</span>
                        <span class="mw-footer-link" onclick="forceCwStep1()">Custom Mock Test</span>
                        <span class="mw-footer-link" onclick="showLeaderboardOptions()">Leaderboards</span>
                        <span class="mw-footer-link" onclick="window.location.hash='#/progress'">Track Progress</span>
                        <span class="mw-footer-link" onclick="window.location.hash='#/bookmarks'">Saved Bookmarks</span>
                        <span class="mw-footer-link" onclick="window.openRankPredictor('neet')">NEET Rank Predictor</span>
                        <span class="mw-footer-link" onclick="window.openRankPredictor('jee')">JEE %ile Predictor</span>
                        <span class="mw-footer-link" onclick="window.openLiveAits()">All-India Live AITS</span>
                        <span class="mw-footer-link" onclick="openFeedbackModal()">Rate Platform</span>
                        <span class="mw-footer-link" style="color:#2563eb; grid-column: 1 / -1;" onclick="handleMobileWebUniversalInstall()">📲 Install Free App (Daily Quiz, Streaks &amp; AI Tutor)</span>
                    </div>
                    <div style="text-align:center; font-size:11px; color:#94a3b8;">
                        © ${new Date().getFullYear()} MCQsPrep • All Rights Reserved
                    </div>
                </footer>
            </div>
        `;

        renderMobileWebExamPortal();
        renderMobileWebCustomMockCard();
        if (typeof window.syncAllInstallButtonsUI === 'function') window.syncAllInstallButtonsUI();
    }

    function syncMobileWebsiteModeState() {
        const active = isMobileWebsiteMode();
        document.body.classList.toggle('mcqs-mobile-web-mode', active);
        if (window.McqsViewDispatcher && typeof window.McqsViewDispatcher.syncDocumentTheme === 'function') {
            window.McqsViewDispatcher.syncDocumentTheme(active ? 'mobile-web' : undefined);
        }
        syncMobileWebsiteSubnavBar();
        return active;
    }

    window.McqsViewDispatcher.register({
        beforeRender: () => {
            injectMobileWebsiteWhiteThemeCSS();
            syncMobileWebsiteModeState();
        },
        home: {
            'mobile-web': renderMobileWebsiteHome
        },
        dailyAppExclusive: renderMobileWebDailyQuizAppExclusiveCard,
        afterRender: () => {
            syncMobileWebsiteModeState();
        }
    });

    window.addEventListener('hashchange', syncMobileWebsiteModeState);
    window.addEventListener('popstate', syncMobileWebsiteModeState);
    window.addEventListener('mcqs:routechange', syncMobileWebsiteModeState);

    injectMobileWebsiteWhiteThemeCSS();
    syncMobileWebsiteModeState();
})();
