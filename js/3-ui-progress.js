// ==========================================
// 3. CORE UI ENGINE: THEME/ICON REGISTRY, VIEW DISPATCHER,
//    SUBTOPIC SEARCH, DAILY QUIZ STATE & CUSTOM PRACTICE DATA ENGINE
//    (Milestone P1 Part 2B — Slim Modular Core)
// ==========================================

window.subtopicSearchConfig = window.subtopicSearchConfig || {
    enabledPaths: {},
    autoThreshold: 8
};

(async function initSubtopicSearchConfigCache() {
    try {
        const cached = localStorage.getItem('mcqs_subtopic_search_cfg_v1');
        if (cached) window.subtopicSearchConfig = JSON.parse(cached);
    } catch (e) {}
    setTimeout(async () => {
        try {
            if (typeof db !== 'undefined') {
                const doc = await db.collection('settings').doc('subtopic_search_config').get();
                if (doc.exists && doc.data()) {
                    window.subtopicSearchConfig = {
                        enabledPaths: doc.data().enabledPaths || {},
                        autoThreshold: doc.data().autoThreshold !== undefined ? Number(doc.data().autoThreshold) : 8
                    };
                    localStorage.setItem('mcqs_subtopic_search_cfg_v1', JSON.stringify(window.subtopicSearchConfig));
                    const isOnPath = window.McqsRouter ? window.McqsRouter.getRoute().type === 'path' : window.location.hash.startsWith('#/path/');
                    if (isOnPath && typeof _renderView === 'function') _renderView();
                }
            }
        } catch (e) {}
    }, 600);
})();

function forceStartQuiz() {
    document.body.classList.add('hide-ai-btn', 'hide-bottom-bar');
    if (window.McqsRouter) window.McqsRouter.navigate('/quiz');
    else window.location.hash = '#/quiz';
    setTimeout(() => { if (typeof _initiateQuizEngine === 'function') _initiateQuizEngine(); }, 50);
}

function forceCwStep1(e) {
    if (e) e.stopPropagation();
    document.body.classList.add('hide-ai-btn', 'hide-bottom-bar');
    if (window.McqsRouter) window.McqsRouter.navigate('/custom-setup');
    else window.location.hash = '#/custom-setup';
}

// ==========================================
// UNLIMITED TOPIC THEME & ICON ENGINE
// ==========================================
function makeTopicTheme(icon, hexColor) {
    const hex = (hexColor || '#fdb813').replace('#', '');
    const r = parseInt(hex.substring(0, 2), 16) || 253;
    const g = parseInt(hex.substring(2, 4), 16) || 184;
    const b = parseInt(hex.substring(4, 6), 16) || 19;
    return {
        i: icon || '📘',
        c: hexColor,
        bg: `rgba(${r}, ${g}, ${b}, 0.14)`,
        border: `rgba(${r}, ${g}, ${b}, 0.48)`,
        glow: `rgba(${r}, ${g}, ${b}, 0.22)`
    };
}

const TOPIC_COLOR_PALETTE = [
    '#f43f5e', '#38bdf8', '#10b981', '#a855f7', '#f97316', '#06b6d4',
    '#ec4899', '#eab308', '#6366f1', '#14b8a6', '#84cc16', '#ef4444',
    '#3b82f6', '#d946ef', '#f59e0b', '#2dd4bf', '#fb7185', '#0ea5e9'
];

const FALLBACK_TOPIC_ICONS = ['📘', '🧬', '⚛️', '🧪', '🌿', '📐', '🧠', '⚡', '🔬', '📖', '🎯', '💡', '📊', '🚀', '📝', '🏅', '🎓', '🌍'];

const UNLIMITED_SUBJECT_ICON_POOLS = {
    physics:   ['⚛️', '⚡', '🔭', '💡', '🚀', '🧭', '💻', '🔬'],
    chemistry: ['🧪', '⚗️', '🔥', '🔬', '⚖️', '🧬', '💧'],
    botany:    ['🌿', '🌱', '🍃', '🔬', '🧬', '🌍'],
    zoology:   ['🧬', '🫀', '🧠', '🔬', '🩺', '🛡️'],
    math:      ['📐', '📊', '📈', '🧮', '🎯', '🧠'],
    history:   ['🏛️', '📜', '⚔️', '🌍', '📖'],
    geography: ['🌍', '🗺️', '🧭', '🌿', '📈'],
    polity:    ['⚖️', '🏛️', '📜', '🛡️', '🌐'],
    economics: ['📈', '💰', '📊', '🌐', '🧮'],
    english:   ['📖', '📝', '📚', '🎓'],
    computer:  ['💻', '⚙️', '🌐', '📊'],
    boards:    ['🎓', '🏛️', '📘', '📚', '🏅', '📝'],
    pdf:       ['📄', '📚', '📖', '📘'],
    mcq:       ['📝', '🎯', '📋', '⚡', '🏆']
};

const STUDY_ICON_RULES = [
    { keys: ['easy'], i: '🟢', c: '#10b981' },
    { keys: ['medium'], i: '🟡', c: '#eab308' },
    { keys: ['hard', 'tough'], i: '🔴', c: '#f43f5e' },
    { keys: ['mixed', 'all levels'], i: '⚡', c: '#a855f7' },
    { keys: ['class 12', '12th', 'hs 2nd year'], i: '📕', c: '#f43f5e' },
    { keys: ['class 11', '11th', 'hs 1st year'], i: '📙', c: '#f97316' },
    { keys: ['class 10', '10th', 'hslc', 'matric'], i: '📘', c: '#38bdf8' },
    { keys: ['class 9', '9th'], i: '📗', c: '#10b981' },
    { keys: ['cbse', 'icse', 'isc', 'ahsec', 'seba', 'board', 'boards', 'state board'], i: '🎓', c: '#a855f7' },
    { keys: ['ncert book', 'ncert', 'textbook', 'ebook', 'book'], i: '📚', c: '#a855f7' },
    { keys: ['pyqs', 'pyq', 'previous year', 'past paper', 'solved paper'], i: '📜', c: '#ec4899' },
    { keys: ['practice paper', 'sample paper', 'model paper', 'question paper'], i: '📋', c: '#38bdf8' },
    { keys: ['mock test', 'mock', 'test series', 'grand test'], i: '⏱️', c: '#f97316' },
    { keys: ['daily quiz challenge', 'daily quiz'], i: '📅', c: '#fdb813' },
    { keys: ['formula sheet', 'formula', 'cheat sheet'], i: '🧮', c: '#14b8a6' },
    { keys: ['mcqs practice', 'mcq practice', 'mcqs', 'mcq', 'practice', 'quiz'], i: '📝', c: '#06b6d4' },
    { keys: ['neet ug', 'neet pg', 'neet', 'aiims', 'medical'], i: '🩺', c: '#f43f5e' },
    { keys: ['jee main', 'jee advanced', 'iit jee', 'jee', 'engineering'], i: '🚀', c: '#38bdf8' },
    { keys: ['general knowledge', 'general awareness', 'general studies', 'gk'], i: '🌍', c: '#10b981' },
    { keys: ['botany', 'plant', 'photosynthesis', 'morphology', 'anatomy'], i: '🌿', c: '#22c55e' },
    { keys: ['zoology', 'human physiology', 'digestion', 'circulation', 'neural', 'reproduction'], i: '🫀', c: '#f43f5e' },
    { keys: ['biology', 'genetics', 'inheritance', 'biotechnology', 'cell'], i: '🧬', c: '#f43f5e' },
    { keys: ['physics', 'mechanics', 'kinematics', 'optics', 'electrostatics', 'magnetism', 'thermodynamics', 'semiconductor', 'atoms', 'nuclei'], i: '⚛️', c: '#a855f7' },
    { keys: ['organic chemistry', 'inorganic chemistry', 'physical chemistry', 'chemistry', 'solutions', 'electrochemistry', 'kinetics', 'biomolecules', 'hydrocarbons'], i: '🧪', c: '#06b6d4' },
    { keys: ['mathematics', 'maths', 'algebra', 'calculus', 'trigonometry', 'matrices', 'probability', 'vectors', 'geometry'], i: '📐', c: '#3b82f6' },
    { keys: ['history', 'ancient', 'medieval', 'modern india', 'freedom struggle'], i: '🏛️', c: '#f97316' },
    { keys: ['geography', 'climate', 'rivers', 'environment'], i: '🌍', c: '#10b981' },
    { keys: ['polity', 'constitution', 'parliament', 'judiciary', 'civics'], i: '⚖️', c: '#a855f7' },
    { keys: ['economics', 'economy', 'banking', 'budget', 'commerce'], i: '📈', c: '#22c55e' },
    { keys: ['computer', 'programming', 'python', 'networking'], i: '💻', c: '#38bdf8' },
    { keys: ['english', 'grammar', 'vocabulary', 'hindi'], i: '📖', c: '#ec4899' }
];

function getPaletteColorForText(text, offset = 0) {
    const str = String(text || 'topic');
    let hash = 0;
    for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
    return TOPIC_COLOR_PALETTE[(Math.abs(hash) + offset) % TOPIC_COLOR_PALETTE.length];
}

function isValidCustomEmojiIcon(customIcon) {
    if (!customIcon || typeof customIcon !== 'string') return false;
    const trimmed = customIcon.trim();
    if (!trimmed) return false;
    if (trimmed.toUpperCase() === 'NONE') return true;
    return !/^[a-zA-Z0-9]{1,3}$/.test(trimmed);
}

function cleanRawTopicLabel(rawText) {
    return String(rawText || '').replace(/^\d+\.\s*/, '').trim().replace(/\bCLass\b/g, 'Class').replace(/\bcLass\b/g, 'Class');
}

function getTopicDisplayName(fullPathOrArray, fallbackRawKey = '') {
    const pathStr = Array.isArray(fullPathOrArray) ? fullPathOrArray.filter(Boolean).join(' > ') : String(fullPathOrArray || '').trim();
    const rawLeaf = fallbackRawKey || (Array.isArray(fullPathOrArray) ? fullPathOrArray[fullPathOrArray.length - 1] : pathStr.split(' > ').pop()) || '';
    const editedMeta = (typeof topicOverrides !== 'undefined' && topicOverrides && topicOverrides.editedPaths && topicOverrides.editedPaths[pathStr]) || null;
    const customMeta = (typeof customTopicTypes !== 'undefined' && customTopicTypes && customTopicTypes[pathStr]) || null;
    const overridden = (editedMeta && (editedMeta.displayName || editedMeta.name)) || (customMeta && (customMeta.displayName || customMeta.name)) || '';
    return cleanRawTopicLabel(overridden || rawLeaf);
}

function getTopicDisplayTrail(pathArray, sep = ' / ') {
    if (!Array.isArray(pathArray) || pathArray.length === 0) return '';
    return pathArray.map((seg, idx) => getTopicDisplayName(pathArray.slice(0, idx + 1), seg)).join(sep);
}

function getTopicDisplayIcon(fullPathOrArray) {
    const pathStr = Array.isArray(fullPathOrArray) ? fullPathOrArray.filter(Boolean).join(' > ') : String(fullPathOrArray || '').trim();
    const editedMeta = (typeof topicOverrides !== 'undefined' && topicOverrides && topicOverrides.editedPaths && topicOverrides.editedPaths[pathStr]) || null;
    const customMeta = (typeof customTopicTypes !== 'undefined' && customTopicTypes && customTopicTypes[pathStr]) || null;
    return (editedMeta && editedMeta.icon) || (customMeta && customMeta.icon) || null;
}

function resolveAdminLinkTitle(item) {
    const rawPath = item && item.path ? String(item.path) : '';
    const parts = rawPath.split(' > ').filter(Boolean);
    let baseTitle = (item && item.title) ? String(item.title).trim() : '';
    if (!baseTitle && parts.length > 0) baseTitle = getTopicDisplayName(parts, parts[parts.length - 1]);
    if (parts.length > 0) {
        const rootRaw = parts[0];
        const rootDisp = getTopicDisplayName([rootRaw], rootRaw);
        if (rootDisp && rootDisp !== rootRaw) {
            const escRe = rootRaw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            baseTitle = baseTitle.replace(new RegExp(`\\(${escRe}\\)`, 'g'), `(${rootDisp})`);
            if (baseTitle === rootRaw) baseTitle = rootDisp;
        }
    }
    return cleanRawTopicLabel(baseTitle);
}

function formatCleanTopicTitle(rawText) {
    const raw = String(rawText || '').trim();
    if (!raw) return '';
    const editedMeta = (typeof topicOverrides !== 'undefined' && topicOverrides && topicOverrides.editedPaths && topicOverrides.editedPaths[raw]) || null;
    const customMeta = (typeof customTopicTypes !== 'undefined' && customTopicTypes && customTopicTypes[raw]) || null;
    const overridden = (editedMeta && (editedMeta.displayName || editedMeta.name)) || (customMeta && (customMeta.displayName || customMeta.name)) || '';
    return cleanRawTopicLabel(overridden || raw);
}

function matchesStudyKeyword(normalizedPaddedText, rawKeyword) {
    const cleanKey = (rawKeyword || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (!cleanKey) return false;
    if (normalizedPaddedText.includes(' ' + cleanKey + ' ')) return true;
    if (normalizedPaddedText.includes(' ' + cleanKey + 's ') || normalizedPaddedText.includes(' ' + cleanKey + 'es ')) return true;
    return !cleanKey.includes(' ') && cleanKey.length >= 5 && normalizedPaddedText.includes(' ' + cleanKey);
}

function normalizeStudyTextForMatch(rawText) {
    return ' ' + formatCleanTopicTitle(rawText).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
}

function getContextPoolForPath(name, folderType = null, contextPathStr = '') {
    const ctx = `${contextPathStr} ${name} ${(Array.isArray(currentPath) ? currentPath.join(' ') : '')}`.toLowerCase();
    if (folderType === 'pdf' || /ncert book|pdf|study material|notes/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.pdf;
    if (/board|class \d|cbse|icse|ahsec|seba/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.boards;
    if (/physics|mechanics|optics/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.physics;
    if (/botany|plant/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.botany;
    if (/zoology|medical/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.zoology;
    if (/biology/.test(ctx)) return [...UNLIMITED_SUBJECT_ICON_POOLS.botany, ...UNLIMITED_SUBJECT_ICON_POOLS.zoology];
    if (/chemistry/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.chemistry;
    if (/math|calculus|algebra|geometry/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.math;
    if (/history/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.history;
    if (/geography/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.geography;
    if (/polity|constitution/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.polity;
    if (/econom|banking/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.economics;
    if (/english|hindi/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.english;
    if (/computer/.test(ctx)) return UNLIMITED_SUBJECT_ICON_POOLS.computer;
    return FALLBACK_TOPIC_ICONS;
}

function getAutomaticIconForName(name, folderType = null, contextPathStr = '') {
    const padded = normalizeStudyTextForMatch(name);
    for (const rule of STUDY_ICON_RULES) {
        if (rule.keys.some((k) => matchesStudyKeyword(padded, k))) return rule.i;
    }
    const pool = getContextPoolForPath(name, folderType, contextPathStr);
    const t = padded.trim() || 'topic';
    let hash = 0;
    for (let i = 0; i < t.length; i++) hash = t.charCodeAt(i) + ((hash << 5) - hash);
    return pool[Math.abs(hash) % pool.length];
}

function getSmartIcon(text, customIcon = null) {
    const cleanText = formatCleanTopicTitle(text);
    const validCustom = isValidCustomEmojiIcon(customIcon) ? String(customIcon).trim() : null;
    if (validCustom && validCustom.toUpperCase() === 'NONE') return makeTopicTheme('NONE', getPaletteColorForText(cleanText));

    const paddedPrimary = normalizeStudyTextForMatch(cleanText.split('(')[0].trim());
    const paddedFull = normalizeStudyTextForMatch(cleanText);
    let matchedRule = STUDY_ICON_RULES.find((r) => r.keys.some((k) => matchesStudyKeyword(paddedPrimary, k)))
        || STUDY_ICON_RULES.find((r) => r.keys.some((k) => matchesStudyKeyword(paddedFull, k)));

    const finalIcon = validCustom || (matchedRule ? matchedRule.i : null);
    const finalColor = matchedRule ? matchedRule.c : getPaletteColorForText(cleanText);
    return finalIcon ? makeTopicTheme(finalIcon, finalColor) : null;
}

function getAutoTopicTheme(displayKey, customIcon = null, index = 0, usedColorsSet = null, fallbackIcon = null, usedIconsSet = null, contextPathStr = '') {
    const cleanTitle = formatCleanTopicTitle(displayKey);
    const validCustom = isValidCustomEmojiIcon(customIcon) ? String(customIcon).trim() : null;

    if (validCustom && validCustom.toUpperCase() === 'NONE') {
        const col = getPaletteColorForText(cleanTitle, index);
        if (usedColorsSet) usedColorsSet.add(col);
        return makeTopicTheme('NONE', col);
    }

    const baseTheme = getSmartIcon(cleanTitle, validCustom);
    let chosenIcon = validCustom || (baseTheme ? baseTheme.i : getAutomaticIconForName(cleanTitle, null, contextPathStr));
    if (!validCustom && usedIconsSet instanceof Set) {
        if (usedIconsSet.has(chosenIcon)) {
            const combined = [...getContextPoolForPath(cleanTitle, null, contextPathStr), ...FALLBACK_TOPIC_ICONS];
            let hash = 0;
            for (let i = 0; i < cleanTitle.length; i++) hash = cleanTitle.charCodeAt(i) + ((hash << 5) - hash);
            for (let step = 0; step < combined.length; step++) {
                const cand = combined[(Math.abs(hash) + index + step) % combined.length];
                if (!usedIconsSet.has(cand)) { chosenIcon = cand; break; }
            }
        }
        usedIconsSet.add(chosenIcon);
    }

    let chosenColor = baseTheme ? baseTheme.c : getPaletteColorForText(cleanTitle, index);
    if (usedColorsSet && usedColorsSet.has(chosenColor) && usedColorsSet.size < TOPIC_COLOR_PALETTE.length) {
        for (let step = 0; step < TOPIC_COLOR_PALETTE.length; step++) {
            const cand = TOPIC_COLOR_PALETTE[(index + step) % TOPIC_COLOR_PALETTE.length];
            if (!usedColorsSet.has(cand)) { chosenColor = cand; break; }
        }
    }
    if (usedColorsSet) usedColorsSet.add(chosenColor);
    return makeTopicTheme(chosenIcon, chosenColor);
}

// ==========================================
// SECONDARY SUBTOPIC SEARCH BAR ENGINE
// ==========================================
function isSubtopicSearchEnabledForPath(checkPath, childCount = 0) {
    if (!checkPath) return false;
    const cfg = window.subtopicSearchConfig || { enabledPaths: {}, autoThreshold: 8 };
    const map = cfg.enabledPaths || {};

    if (map[checkPath] !== undefined) {
        return typeof map[checkPath] === 'object' ? map[checkPath].enabled === true : Boolean(map[checkPath]);
    }
    const parts = checkPath.split(' > ').filter(Boolean);
    for (let i = parts.length - 1; i >= 1; i--) {
        const parentCfg = map[parts.slice(0, i).join(' > ')];
        if (parentCfg !== undefined) {
            if (typeof parentCfg === 'object') {
                if (parentCfg.enabled === false) return false;
                if (parentCfg.enabled === true && parentCfg.includeChildren) return true;
            } else if (parentCfg === false) return false;
        }
    }
    if (parts.length <= 1) return false;
    const threshold = cfg.autoThreshold !== undefined ? Number(cfg.autoThreshold) : 0;
    return threshold > 0 && childCount >= threshold;
}

function getSubtopicSearchPlaceholder(checkPath, folderTitle) {
    const entry = ((window.subtopicSearchConfig || {}).enabledPaths || {})[checkPath];
    if (entry && typeof entry === 'object' && entry.placeholder) return entry.placeholder;
    if (checkPath.toLowerCase().startsWith('board > class')) {
        return `Search State, Board or Subject in ${folderTitle} (e.g. Assam, AHSEC, SEBA, CBSE)...`;
    }
    return `Search topics & subtopics inside ${folderTitle}...`;
}

function collectScopedSubtopicsUnderPath(basePathArr) {
    if (!Array.isArray(basePathArr) || basePathArr.length === 0) return [];
    const basePrefix = basePathArr.join(' > ');
    const deletedSet = new Set((topicOverrides && topicOverrides.deletedPaths) || []);
    const scopedMap = new Map();

    let startNode = appData;
    for (const seg of basePathArr) {
        startNode = startNode && typeof startNode === 'object' && startNode[seg] !== undefined ? startNode[seg] : null;
    }

    function walkSubtree(node, trail) {
        if (!node || typeof node !== 'object' || Array.isArray(node)) return;
        Object.keys(node).forEach((k) => {
            const nextTrail = [...trail, k];
            const fullStr = nextTrail.join(' > ');
            if (deletedSet.has(fullStr)) return;
            const meta = customTopicTypes[fullStr] || {};
            scopedMap.set(fullStr, {
                fullPath: fullStr,
                pathArr: nextTrail,
                label: formatCleanTopicTitle(meta.displayName || k),
                relativeBreadcrumb: nextTrail.slice(basePathArr.length).map((s) => formatCleanTopicTitle(s)).join(' › '),
                isDirectChild: nextTrail.length === basePathArr.length + 1,
                icon: meta.icon || null
            });
            if (node[k] && typeof node[k] === 'object') walkSubtree(node[k], nextTrail);
        });
    }
    if (startNode) walkSubtree(startNode, basePathArr);

    const prefixWithArrow = basePrefix + ' > ';
    Object.keys(customTopicTypes).forEach((dbKey) => {
        if (deletedSet.has(dbKey) || !dbKey.startsWith(prefixWithArrow)) return;
        const allParts = dbKey.split(' > ').filter(Boolean);
        for (let len = basePathArr.length + 1; len <= allParts.length; len++) {
            const subArr = allParts.slice(0, len);
            const subFull = subArr.join(' > ');
            if (deletedSet.has(subFull) || scopedMap.has(subFull)) continue;
            const meta = customTopicTypes[subFull] || {};
            scopedMap.set(subFull, {
                fullPath: subFull,
                pathArr: subArr,
                label: formatCleanTopicTitle(meta.displayName || subArr[subArr.length - 1]),
                relativeBreadcrumb: subArr.slice(basePathArr.length).map((s) => formatCleanTopicTitle(s)).join(' › '),
                isDirectChild: subArr.length === basePathArr.length + 1,
                icon: meta.icon || null
            });
        }
    });

    return Array.from(scopedMap.values()).sort((a, b) => (a.isDirectChild !== b.isDirectChild ? (a.isDirectChild ? -1 : 1) : a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: 'base' })));
}

function handleSubtopicLiveSearch() {
    const input = document.getElementById('subtopicSearchInput');
    const clearBtn = document.getElementById('subtopicSearchClearBtn');
    const dropdown = document.getElementById('subtopicSearchDropdown');
    const grid = document.getElementById('activeSubtopicCategoryGrid');
    if (!input) return;

    const query = input.value.trim();
    const qLower = query.toLowerCase();
    if (clearBtn) clearBtn.style.display = query.length > 0 ? 'inline-flex' : 'none';

    if (grid) {
        let visibleCount = 0;
        grid.querySelectorAll('.category-tile').forEach((tile) => {
            const titleText = (tile.getAttribute('data-tile-title') || tile.innerText || '').toLowerCase();
            const show = !qLower || titleText.includes(qLower);
            tile.style.display = show ? '' : 'none';
            if (show) visibleCount++;
        });
        let emptyNotice = document.getElementById('subtopicGridNoMatchNotice');
        if (visibleCount === 0 && qLower) {
            if (!emptyNotice) {
                emptyNotice = document.createElement('div');
                emptyNotice.id = 'subtopicGridNoMatchNotice';
                emptyNotice.style.cssText = 'grid-column: 1 / -1; text-align: center; padding: 24px 16px; color: var(--text-secondary); font-size: 13.5px; border: 1px dashed var(--border-strong); border-radius: 12px;';
                grid.appendChild(emptyNotice);
            }
            emptyNotice.innerHTML = `No direct folders matching <b style="color:var(--text-primary);">"${window.escapeHtml(query)}"</b> on this level.`;
            emptyNotice.style.display = 'block';
        } else if (emptyNotice) {
            emptyNotice.style.display = 'none';
        }
    }

    if (!dropdown) return;
    if (!qLower) { dropdown.style.display = 'none'; dropdown.innerHTML = ''; return; }

    const matches = collectScopedSubtopicsUnderPath(currentPath)
        .filter((item) => item.label.toLowerCase().includes(qLower) || item.relativeBreadcrumb.toLowerCase().includes(qLower))
        .slice(0, 12);
    const currentFolderClean = formatCleanTopicTitle(currentPath[currentPath.length - 1] || 'this section');

    if (matches.length === 0) {
        dropdown.innerHTML = `<div style="padding: 15px 18px; color: var(--text-secondary); font-size: 13px; text-align: center;">No matching subtopic inside <b>${window.escapeHtml(currentFolderClean)}</b>.</div>`;
        dropdown.style.display = 'block';
        return;
    }

    const usedColors = new Set(), usedIcons = new Set();
    dropdown.innerHTML = matches.map((m, idx) => {
        const theme = getAutoTopicTheme(m.label, m.icon, idx, usedColors, '📘', usedIcons, m.fullPath);
        return `<div class="subtopic-sug-item" data-mcqs-action="select-subtopic" data-mcqs-trigger="mousedown" data-path="${window.escapeHtml(m.fullPath)}">
            <div style="display:flex; align-items:center; gap:12px; min-width:0; flex:1;">
                <span style="width:34px; height:34px; border-radius:9px; background:var(--bg-elevated); border:1px solid var(--border-subtle); color:${theme.c}; display:flex; align-items:center; justify-content:center; font-size:17px; flex-shrink:0;">${theme.i}</span>
                <div style="min-width:0; flex:1;">
                    <div style="color:var(--text-primary); font-weight:700; font-size:14px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${window.escapeHtml(m.label)}</div>
                    <div style="color:var(--text-secondary); font-size:11.5px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${window.escapeHtml(currentFolderClean)} › ${window.escapeHtml(m.relativeBreadcrumb)}</div>
                </div>
            </div>
            <span style="font-size:10.5px; font-weight:700; color:${theme.c}; white-space:nowrap;">${m.isDirectChild ? 'Folder' : 'Subtopic'} &rarr;</span>
        </div>`;
    }).join('');
    dropdown.style.display = 'block';
}

function clearSubtopicLiveSearch() {
    const input = document.getElementById('subtopicSearchInput');
    if (input) { input.value = ''; handleSubtopicLiveSearch(); input.focus(); }
}

function selectSubtopicSearchResult(encodedFullPath) {
    const parts = decodeURIComponent(encodedFullPath).split(' > ').filter(Boolean);
    const dropdown = document.getElementById('subtopicSearchDropdown');
    if (dropdown) dropdown.style.display = 'none';
    if (parts.length > 0) jumpToSection(parts);
}

// ==========================================
// BASE LEAF RENDERER & SINGLE VIEW DISPATCHER
// ==========================================
function _renderBaseViewFallback() {
    try {
        const mc = document.getElementById('dynamic-content');
        if (!mc) return;
        const checkPath = currentPath.join(' > ');
        const niceTitle = formatCleanTopicTitle(currentPath[currentPath.length - 1] || 'Practice');
        const topicNameLower = niceTitle.toLowerCase();
        const topicType = customTopicTypes[checkPath];
        const typeValue = topicType ? (typeof topicType === 'object' ? topicType.type : topicType) : null;

        let isPdfOnly = false;
        let isContainer = false;
        if (currentPath.length === 1 && (!typeValue || typeValue === 'both')) isContainer = true;
        else if (typeValue === 'pdf') isPdfOnly = true;
        else if (typeValue === 'both') {
            if (['ncert', 'book', 'pyq', 'previous', 'pdf', 'notes', 'material', 'syllabus'].some((t) => checkPath.toLowerCase().includes(t))) isPdfOnly = true;
            else isContainer = true;
        } else {
            const isPdf = ['ncert', 'book', 'pyq', 'previous', 'pdf', 'notes', 'material', 'syllabus'].some((t) => topicNameLower.includes(t) || checkPath.toLowerCase().includes(t));
            const isMcq = ['mcq', 'mock', 'quiz', 'test', 'practice', 'challenge', 'paper'].some((t) => topicNameLower.includes(t));
            if (isPdf && !isMcq && currentPath[0] !== 'Daily Quiz Challenge') isPdfOnly = true;
        }

        if (isContainer) {
            mc.innerHTML = `<div class="card page-transition"><h2 class="section-title">${window.escapeHtml(niceTitle)}</h2><p style="color:var(--text-secondary);">This category has no subtopics yet.</p></div>`;
        } else if (isPdfOnly && typeof window._renderPdfResources === 'function') {
            window._renderPdfResources(checkPath, niceTitle);
        } else {
            mc.innerHTML = `<div class="card page-transition"><h2 class="section-title">${window.escapeHtml(niceTitle)} Practice</h2><button class="btn-exam btn-yellow-glow" onclick="forceStartQuiz()">Start Quiz &rarr;</button></div>`;
        }
    } catch (err) {
        console.error('Render View Error:', err);
    }
}

window.McqsViewDispatcher = (function () {
    const registry = {
        home: { pc: null, 'mobile-app': null, 'mobile-web': null },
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
        if (window.McqsRouter && typeof window.McqsRouter.isAdmin === 'function') return window.McqsRouter.isAdmin();
        const rawHash = decodeURIComponent(window.location.hash.replace(/^#\/?/, '')).trim().toLowerCase();
        return rawHash === 'admin' || rawHash === 'admin-panel' || document.body.classList.contains('admin-mode');
    }

    function getMode() {
        if (isAdminRoute()) return 'pc';
        if (window.innerWidth <= 860) return isStandalonePwa() ? 'mobile-app' : 'mobile-web';
        return 'pc';
    }

    function syncDocumentTheme(modeOverride) {
        const theme = (modeOverride || getMode()) === 'mobile-web' ? 'light' : 'dark';
        if (document.documentElement.getAttribute('data-theme') !== theme) {
            document.documentElement.setAttribute('data-theme', theme);
        }
        const themeMeta = document.querySelector('meta[name="theme-color"]');
        if (themeMeta) {
            if (!themeMeta.dataset.origColor) themeMeta.dataset.origColor = themeMeta.getAttribute('content') || '#000000';
            themeMeta.setAttribute('content', theme === 'light' ? '#ffffff' : themeMeta.dataset.origColor);
        }
        return theme;
    }

    function isRootHomeRoute() {
        if (window.McqsRouter && typeof window.McqsRouter.isHome === 'function') return window.McqsRouter.isHome();
        const rawHash = decodeURIComponent(window.location.hash.replace(/^#\/?/, '')).trim();
        return (!rawHash || rawHash === 'home') && (!Array.isArray(currentPath) || currentPath.length === 0);
    }

    function register(config) {
        if (!config || typeof config !== 'object') return;
        if (config.home) {
            Object.keys(config.home).forEach((k) => {
                if (typeof config.home[k] === 'function') registry.home[k] = config.home[k];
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

            for (const hook of registry.beforeRender) {
                try { hook(ctx); } catch (e) {}
            }

            const bc = document.getElementById('breadcrumb-text');
            if (isRootHome) {
                document.body.classList.add('mcqs-on-root-home');
                document.body.classList.remove('mcqs-on-inner-path', 'mcqs-quiz-screen-active');
                if (bc) bc.innerText = 'Home';
                const homeRenderer = registry.home[mode] || registry.home.pc || registry.baseFallback;
                if (typeof homeRenderer === 'function') homeRenderer(ctx);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            } else if (mode === 'mobile-web' && ctx.path[0] === 'Daily Quiz Challenge' && typeof registry.dailyAppExclusive === 'function') {
                document.body.classList.remove('mcqs-on-root-home', 'mcqs-quiz-screen-active', 'mcqs-study-app-active');
                if (bc) bc.innerText = 'Home / Daily Quiz Challenge';
                registry.dailyAppExclusive(ctx);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            } else {
                document.body.classList.remove('mcqs-on-root-home');
                document.body.classList.add('mcqs-on-inner-path');
                if (bc) bc.innerText = 'Home / ' + getTopicDisplayTrail(ctx.path, ' / ');
                const handledInner = typeof registry.innerFolder === 'function' ? registry.innerFolder(ctx) : false;
                if (handledInner) {
                    document.body.classList.remove('mcqs-quiz-screen-active');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                } else {
                    registry.baseFallback(ctx);
                    if (typeof registry.upgradeEndpoint === 'function') registry.upgradeEndpoint(ctx);
                }
            }

            for (const hook of registry.afterRender) {
                try { hook(ctx); } catch (e) {}
            }
        } catch (err) {
            console.error('McqsViewDispatcher render error:', err);
        }
    }

    if (!window._mcqsDispatcherResizeBound) {
        window._mcqsDispatcherResizeBound = true;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                const nextMode = getMode();
                if (lastRenderedMode && nextMode !== lastRenderedMode) {
                    const rType = window.McqsRouter ? window.McqsRouter.getRoute().type : 'home';
                    if (rType === 'home' || rType === 'path') render();
                }
            }, 180);
        }, { passive: true });
    }

    window.addEventListener('hashchange', () => syncDocumentTheme());
    window.addEventListener('popstate', () => syncDocumentTheme());
    window.addEventListener('mcqs:routechange', () => syncDocumentTheme());
    syncDocumentTheme();

    return { isStandalonePwa, getMode, syncDocumentTheme, isRootHomeRoute, register, render };
})();

function _renderView() {
    return window.McqsViewDispatcher.render();
}

// ==========================================
// DAILY QUIZ STATE & TOPIC PROGRESS HELPERS
// ==========================================
function getDailyQuizCycleInfo(nowDate = new Date()) {
    const now = nowDate instanceof Date ? nowDate : new Date(nowDate);
    const shifted = new Date(now.getTime() - 60000);
    const cycleDate = `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, '0')}-${String(shifted.getDate()).padStart(2, '0')}`;
    const nextUnlock = new Date(shifted.getFullYear(), shifted.getMonth(), shifted.getDate() + 1, 0, 1, 0, 0);
    return { cycleDate, nextUnlock, msRemaining: Math.max(0, nextUnlock.getTime() - now.getTime()) };
}

function getDailyQuizLocalStoreKey() {
    const activeUser = window.currentUser || (typeof currentUser !== 'undefined' ? currentUser : null);
    return activeUser ? ('mcq_daily_state_v2_' + activeUser.uid) : 'mcq_daily_state_v2_guest';
}

function readDailyQuizLocalState(safePath) {
    try { return (JSON.parse(localStorage.getItem(getDailyQuizLocalStoreKey()) || '{}'))[safePath] || null; } catch (e) { return null; }
}

function writeDailyQuizLocalState(safePath, stateObj) {
    try {
        const key = getDailyQuizLocalStoreKey();
        const all = JSON.parse(localStorage.getItem(key) || '{}');
        if (stateObj === null) delete all[safePath]; else all[safePath] = stateObj;
        localStorage.setItem(key, JSON.stringify(all));
    } catch (e) {}
}

function isDailyQuizDoneTodayLocally(safePath) {
    const rec = readDailyQuizLocalState(safePath);
    return Boolean(rec && rec.lastCompletedCycle && rec.lastCompletedCycle === getDailyQuizCycleInfo().cycleDate);
}

async function getDailyQuizState(safePath) {
    const localRec = readDailyQuizLocalState(safePath) || {};
    let cloudRec = {};
    const activeUser = window.currentUser || (typeof currentUser !== 'undefined' ? currentUser : null);
    if (activeUser) {
        try {
            const subDoc = await db.collection('users').doc(activeUser.uid).collection('progress').doc(encodeURIComponent(safePath)).get();
            if (subDoc.exists && subDoc.data()) cloudRec = subDoc.data();
        } catch (e) {}
    }

    const legacyCorrect = !Array.isArray(cloudRec.correctIds) && Array.isArray(cloudRec.attemptedIds) ? cloudRec.attemptedIds : [];
    const correctSet = new Set([...(localRec.correctIds || []), ...(cloudRec.correctIds || legacyCorrect)]);
    const wrongSet = new Set([...(localRec.wrongIds || []), ...(cloudRec.wrongIds || [])]);
    const skippedSet = new Set([...(localRec.skippedIds || []), ...(cloudRec.skippedIds || [])]);
    correctSet.forEach((id) => { wrongSet.delete(id); skippedSet.delete(id); });
    wrongSet.forEach((id) => skippedSet.delete(id));

    const localComp = localRec.lastCompletedCycle || '';
    const cloudComp = cloudRec.lastCompletedCycle || '';
    const lastCompletedCycle = cloudComp >= localComp ? cloudComp : localComp;
    const todayCycle = getDailyQuizCycleInfo().cycleDate;
    let assignedCycle = '', assignedIds = [];
    if (cloudRec.assignedCycle === todayCycle && Array.isArray(cloudRec.assignedIds) && cloudRec.assignedIds.length) {
        assignedCycle = todayCycle; assignedIds = cloudRec.assignedIds;
    } else if (localRec.assignedCycle === todayCycle && Array.isArray(localRec.assignedIds) && localRec.assignedIds.length) {
        assignedCycle = todayCycle; assignedIds = localRec.assignedIds;
    }

    const merged = {
        correctIds: Array.from(correctSet),
        wrongIds: Array.from(wrongSet),
        skippedIds: Array.from(skippedSet),
        lastCompletedCycle,
        lastCompletedSummary: cloudComp >= localComp && cloudRec.lastCompletedSummary ? cloudRec.lastCompletedSummary : (localRec.lastCompletedSummary || cloudRec.lastCompletedSummary || null),
        assignedCycle,
        assignedIds
    };
    writeDailyQuizLocalState(safePath, merged);
    return merged;
}

async function saveDailyQuizState(safePath, statePatch) {
    const updated = { ...(readDailyQuizLocalState(safePath) || {}), ...statePatch };
    writeDailyQuizLocalState(safePath, updated);
    const activeUser = window.currentUser || (typeof currentUser !== 'undefined' ? currentUser : null);
    if (activeUser) {
        try {
            await db.collection('users').doc(activeUser.uid).collection('progress').doc(encodeURIComponent(safePath)).set({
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
    const activeUser = window.currentUser || (typeof currentUser !== 'undefined' ? currentUser : null);
    const key = activeUser ? ('mcq_progress_' + activeUser.uid) : 'mcq_progress';
    let localProg = {};
    try { localProg = JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) {}
    const mergedSet = new Set(Array.isArray(localProg[safePath]) ? localProg[safePath] : []);
    if (activeUser) {
        try {
            const subDoc = await db.collection('users').doc(activeUser.uid).collection('progress').doc(encodeURIComponent(safePath)).get();
            if (subDoc.exists && Array.isArray(subDoc.data().attemptedIds)) subDoc.data().attemptedIds.forEach((id) => mergedSet.add(id));
        } catch (e) {}
    }
    return Array.from(mergedSet);
}

async function saveAttemptedIdsForPath(safePath, newAttemptedIds) {
    if (!newAttemptedIds || newAttemptedIds.length === 0) return;
    const activeUser = window.currentUser || (typeof currentUser !== 'undefined' ? currentUser : null);
    const key = activeUser ? ('mcq_progress_' + activeUser.uid) : 'mcq_progress';
    try {
        const localProg = JSON.parse(localStorage.getItem(key) || '{}');
        localProg[safePath] = Array.from(new Set([...(localProg[safePath] || []), ...newAttemptedIds]));
        localStorage.setItem(key, JSON.stringify(localProg));
    } catch (e) {}
    if (activeUser) {
        try {
            await db.collection('users').doc(activeUser.uid).collection('progress').doc(encodeURIComponent(safePath)).set({
                path: safePath,
                attemptedIds: firebase.firestore.FieldValue.arrayUnion(...newAttemptedIds),
                lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
        } catch (e) {}
    }
}

async function resetProgress(safePath) {
    if (!confirm('Are you sure you want to reset your progress for this section?')) return;
    const activeUser = window.currentUser || (typeof currentUser !== 'undefined' ? currentUser : null);
    const key = activeUser ? ('mcq_progress_' + activeUser.uid) : 'mcq_progress';
    try {
        const localProg = JSON.parse(localStorage.getItem(key) || '{}');
        delete localProg[safePath];
        localStorage.setItem(key, JSON.stringify(localProg));
        const v2Key = `mcqsprep_topic_progress_v2_${activeUser ? activeUser.uid : 'guest'}`;
        const v2Prog = JSON.parse(localStorage.getItem(v2Key) || '{}');
        delete v2Prog[safePath];
        localStorage.setItem(v2Key, JSON.stringify(v2Prog));
    } catch (e) {}
    writeDailyQuizLocalState(safePath, null);
    if (activeUser) {
        try { await db.collection('users').doc(activeUser.uid).collection('progress').doc(encodeURIComponent(safePath)).delete(); } catch (e) {}
    }
    showNotification('🔄 Progress reset for this section!');
    if (typeof _initiateQuizEngine === 'function') _initiateQuizEngine();
}

// ==========================================
// CUSTOM PRACTICE DATA & LAUNCH ENGINE
// ==========================================
var cwPath = '';
var cwSelectedSubjects = [];
var cwSelectedChapters = [];
var cwSubjectCatalog = [];
var cwAvailableChaptersCache = [];
var cwDiff = 'Mixed';
var cwLimit = 25;

const CW_DIFFICULTY_FOLDERS = new Set(['easy', 'medium', 'hard', 'mixed']);
function isCwDifficultyFolder(name) {
    return CW_DIFFICULTY_FOLDERS.has(formatCleanTopicTitle(name).toLowerCase());
}

function isExcludedSubjectOrPdfFolder(fullKey, name) {
    const tObj = customTopicTypes[fullKey];
    const tVal = tObj ? (typeof tObj === 'object' ? tObj.type : tObj) : null;
    if (tVal === 'pdf') return true;
    const lower = formatCleanTopicTitle(name).toLowerCase();
    return ['practice paper', 'sample paper', 'model paper', 'question paper', 'paper', 'ncert', 'book', 'pyq', 'previous', 'mock', 'pdf', 'note', 'material', 'syllabus'].some((k) => lower.includes(k));
}

function cwSetPath(path) {
    cwPath = path;
    cwSelectedSubjects = [];
    cwSelectedChapters = [];
    if (typeof window.cwStep2 === 'function') window.cwStep2();
}

function buildCwCatalogForExam(examKey, ignoreManualOverride = false) {
    if (!ignoreManualOverride && window.customPracticeConfig?.exams?.[examKey]?.subjects) {
        return window.customPracticeConfig.exams[examKey].subjects.map((s) => ({
            label: formatCleanTopicTitle(s.label || s.path.split(' > ').pop() || ''),
            fullPath: s.path,
            chapters: Array.isArray(s.chapters) ? s.chapters.map((c) => ({ label: formatCleanTopicTitle(c.label || c.path.split(' > ').pop() || ''), fullPath: c.path })) : []
        }));
    }

    const subjectsMap = new Map();
    const deletedSet = new Set((topicOverrides && topicOverrides.deletedPaths) || []);
    const registerSubject = (fullPath, label, nodeObj) => {
        if (deletedSet.has(fullPath) || isExcludedSubjectOrPdfFolder(fullPath, label) || isCwDifficultyFolder(label)) return;
        if (!subjectsMap.has(fullPath)) subjectsMap.set(fullPath, { label: formatCleanTopicTitle(label), fullPath, nodeObj: nodeObj || {}, chaptersMap: new Map() });
    };

    const examObj = appData[examKey] || {};
    const mcqPracticeObj = examObj['MCQs Practice'] || {};
    if (typeof mcqPracticeObj === 'object') {
        Object.keys(mcqPracticeObj).forEach((s) => registerSubject(`${examKey} > MCQs Practice > ${s}`, s, mcqPracticeObj[s]));
    }
    Object.keys(examObj).forEach((topKey) => {
        if (topKey !== 'MCQs Practice' && topKey !== 'Mock Test') registerSubject(`${examKey} > ${topKey}`, topKey, examObj[topKey]);
    });

    const examPrefix = examKey + ' > ';
    Object.keys(customTopicTypes).forEach((dbKey) => {
        if (deletedSet.has(dbKey) || !dbKey.startsWith(examPrefix)) return;
        const parts = dbKey.slice(examPrefix.length).split(' > ').filter(Boolean);
        if (!parts.length) return;
        if (parts[0] === 'MCQs Practice' && parts.length >= 2) registerSubject(`${examKey} > MCQs Practice > ${parts[1]}`, parts[1], (examObj['MCQs Practice'] || {})[parts[1]] || {});
        else if (parts[0] !== 'MCQs Practice' && parts[0] !== 'Mock Test') registerSubject(`${examKey} > ${parts[0]}`, parts[0], examObj[parts[0]] || {});
    });

    subjectsMap.forEach((subj) => {
        const collectChapters = (obj, currentFullPath, prefixLabel = '') => {
            if (!obj || typeof obj !== 'object') return;
            Object.keys(obj).forEach((k) => {
                if (isCwDifficultyFolder(k)) return;
                const childFull = `${currentFullPath} > ${k}`;
                if (deletedSet.has(childFull) || isExcludedSubjectOrPdfFolder(childFull, k)) return;
                const disp = prefixLabel ? `${prefixLabel} / ${formatCleanTopicTitle(k)}` : formatCleanTopicTitle(k);
                subj.chaptersMap.set(childFull, { label: disp, fullPath: childFull });
                if (obj[k] && typeof obj[k] === 'object' && Object.keys(obj[k]).length > 0) collectChapters(obj[k], childFull, disp);
            });
        };
        collectChapters(subj.nodeObj, subj.fullPath);

        const sPref = subj.fullPath + ' > ';
        Object.keys(customTopicTypes).forEach((dbKey) => {
            if (deletedSet.has(dbKey) || !dbKey.startsWith(sPref)) return;
            const validSegments = [];
            for (const seg of dbKey.slice(sPref.length).split(' > ').filter(Boolean)) {
                if (isCwDifficultyFolder(seg)) break;
                validSegments.push(seg);
            }
            if (!validSegments.length) return;
            const chapFullPath = subj.fullPath + ' > ' + validSegments.join(' > ');
            if (!deletedSet.has(chapFullPath) && !isExcludedSubjectOrPdfFolder(chapFullPath, validSegments[validSegments.length - 1]) && !subj.chaptersMap.has(chapFullPath)) {
                subj.chaptersMap.set(chapFullPath, { label: validSegments.map((s) => formatCleanTopicTitle(s)).join(' / '), fullPath: chapFullPath });
            }
        });
    });

    return Array.from(subjectsMap.values()).map((s) => ({ label: s.label, fullPath: s.fullPath, chapters: Array.from(s.chaptersMap.values()) }));
}

function cwValidateLimit() {
    const inputEl = document.getElementById('cwNum');
    const cautionEl = document.getElementById('cwNumCaution');
    const launchBtn = document.getElementById('cwLaunchBtn');
    if (!inputEl || !cautionEl || !launchBtn) return true;
    const raw = inputEl.value.trim();
    const val = Number(raw);
    if (raw === '' || isNaN(val) || !Number.isInteger(val) || val < 20 || val > 250) {
        cautionEl.innerText = '⚠️ Please enter a whole number between 20 and 250.';
        cautionEl.style.display = 'block';
        launchBtn.disabled = true;
        return false;
    }
    cautionEl.style.display = 'none';
    launchBtn.disabled = false;
    return true;
}

function cwUpdateSelectedChapCounter() {
    const el = document.getElementById('cwSelectedChapCount');
    if (el) el.innerText = `(${cwSelectedChapters.length} Selected)`;
}

function cwToggleSubject(cbEl, idx) {
    const val = cbEl.value;
    const card = document.getElementById('cwSubjCard_' + idx);
    if (cbEl.checked) {
        if (!cwSelectedSubjects.includes(val)) cwSelectedSubjects.push(val);
        if (card) card.classList.add('selected');
        const subjObj = cwSubjectCatalog.find((s) => s.fullPath === val);
        if (subjObj) {
            (subjObj.chapters?.length ? subjObj.chapters.map((c) => c.fullPath) : [subjObj.fullPath]).forEach((p) => {
                if (!cwSelectedChapters.includes(p)) cwSelectedChapters.push(p);
            });
        }
    } else {
        cwSelectedSubjects = cwSelectedSubjects.filter((p) => p !== val);
        if (card) card.classList.remove('selected');
        cwSelectedChapters = cwSelectedChapters.filter((ch) => !ch.startsWith(val + ' > ') && ch !== val);
    }
    cwBuildAvailableChapters();
    cwRenderChaptersList();
}

function cwSelectAllSubjects(selectAll) {
    cwSelectedSubjects = selectAll ? cwSubjectCatalog.map((s) => s.fullPath) : [];
    if (!selectAll) cwSelectedChapters = [];
    const container = document.getElementById('cwSubjectsContainer');
    if (container) {
        container.querySelectorAll('input[type="checkbox"]').forEach((cb, idx) => {
            cb.checked = selectAll;
            document.getElementById('cwSubjCard_' + idx)?.classList.toggle('selected', selectAll);
        });
    }
    cwBuildAvailableChapters();
    if (selectAll) cwSelectedChapters = cwAvailableChaptersCache.map((c) => c.fullPath);
    cwRenderChaptersList();
}

function cwBuildAvailableChapters() {
    cwAvailableChaptersCache = [];
    cwSubjectCatalog.forEach((subj) => {
        if (!cwSelectedSubjects.includes(subj.fullPath)) return;
        if (subj.chapters && subj.chapters.length > 0) {
            subj.chapters.forEach((ch) => cwAvailableChaptersCache.push({ subjLabel: subj.label, label: ch.label, fullPath: ch.fullPath }));
        } else {
            cwAvailableChaptersCache.push({ subjLabel: subj.label, label: `All ${subj.label} Questions`, fullPath: subj.fullPath });
        }
    });
    const valid = new Set(cwAvailableChaptersCache.map((c) => c.fullPath));
    cwSelectedChapters = cwSelectedChapters.filter((p) => valid.has(p));
    if (cwSelectedChapters.length === 0 && cwAvailableChaptersCache.length > 0) cwSelectedChapters = cwAvailableChaptersCache.map((c) => c.fullPath);
}

function cwRenderChaptersList(searchQuery = '') {
    const chContainer = document.getElementById('cwChaptersContainer');
    if (!chContainer) return;
    if (cwSelectedSubjects.length === 0) {
        chContainer.innerHTML = `<div style="grid-column:1/-1; color:var(--text-secondary); font-size:13px; padding:12px; text-align:center;">Select at least one subject above.</div>`;
        cwUpdateSelectedChapCounter();
        return;
    }
    const q = (searchQuery || '').trim().toLowerCase();
    const list = q ? cwAvailableChaptersCache.filter((c) => c.label.toLowerCase().includes(q) || c.subjLabel.toLowerCase().includes(q)) : cwAvailableChaptersCache;
    if (!list.length) {
        chContainer.innerHTML = `<div style="grid-column:1/-1; color:var(--text-secondary); font-size:13px; padding:12px; text-align:center;">No matching chapters.</div>`;
        cwUpdateSelectedChapCounter();
        return;
    }
    const usedColors = new Set(), usedIcons = new Set();
    chContainer.innerHTML = list.map((ch, idx) => {
        const isChecked = cwSelectedChapters.includes(ch.fullPath);
        const th = getAutoTopicTheme(ch.label, null, idx, usedColors, '📘', usedIcons, ch.fullPath);
        return `<label class="cw-check-card ${isChecked ? 'selected' : ''}" id="cwChapCard_${idx}" style="border-left:3px solid ${th.c};">
            <input type="checkbox" value="${window.escapeHtml(ch.fullPath)}" ${isChecked ? 'checked' : ''} onchange="cwToggleChapter(this, ${idx})">
            <div style="min-width:0;"><div style="font-size:10px; color:${th.c}; font-weight:800; text-transform:uppercase;">${window.escapeHtml(ch.subjLabel)}</div><div style="font-size:12.5px;">${window.escapeHtml(ch.label)}</div></div>
        </label>`;
    }).join('');
    cwUpdateSelectedChapCounter();
}

function cwFilterChaptersLive() {
    const input = document.getElementById('cwChapterSearchInput');
    const sugBox = document.getElementById('cwChapterSuggestions');
    if (!input) return;
    const raw = input.value.trim();
    cwRenderChaptersList(raw);
    if (!sugBox) return;
    const q = raw.toLowerCase();
    if (!q || !cwAvailableChaptersCache.length) { sugBox.style.display = 'none'; return; }
    const matches = cwAvailableChaptersCache.filter((c) => c.label.toLowerCase().includes(q) || c.subjLabel.toLowerCase().includes(q)).slice(0, 8);
    sugBox.innerHTML = matches.length
        ? matches.map((m) => `<div class="cw-chapter-sug-item" onmousedown="cwSelectChapterFromSuggestion('${m.fullPath.replace(/'/g, "\\'")}')"><span>[${window.escapeHtml(m.subjLabel)}] ${window.escapeHtml(m.label)}</span><span style="font-size:11px; font-weight:700; color:var(--accent-primary);">${cwSelectedChapters.includes(m.fullPath) ? '✓ Selected' : '+ Select'}</span></div>`).join('')
        : `<div style="padding:10px 14px; color:var(--text-secondary); font-size:12px;">No matching chapter found.</div>`;
    sugBox.style.display = 'block';
}

function cwSelectChapterFromSuggestion(fullPath) {
    if (cwSelectedChapters.includes(fullPath)) cwSelectedChapters = cwSelectedChapters.filter((p) => p !== fullPath);
    else cwSelectedChapters = cwSelectedChapters.length === cwAvailableChaptersCache.length && cwAvailableChaptersCache.length > 1 ? [fullPath] : [...cwSelectedChapters, fullPath];
    const inp = document.getElementById('cwChapterSearchInput');
    if (inp) inp.value = '';
    const sugBox = document.getElementById('cwChapterSuggestions');
    if (sugBox) sugBox.style.display = 'none';
    cwRenderChaptersList('');
}

function cwToggleChapter(cbEl, idx) {
    const val = cbEl.value;
    if (cbEl.checked) { if (!cwSelectedChapters.includes(val)) cwSelectedChapters.push(val); }
    else cwSelectedChapters = cwSelectedChapters.filter((p) => p !== val);
    document.getElementById('cwChapCard_' + idx)?.classList.toggle('selected', cbEl.checked);
    cwUpdateSelectedChapCounter();
}

function cwSelectAllChapters(selectAll) {
    const inp = document.getElementById('cwChapterSearchInput');
    if (inp) inp.value = '';
    cwSelectedChapters = selectAll ? cwAvailableChaptersCache.map((c) => c.fullPath) : [];
    cwRenderChaptersList('');
}

window.getFastExamPoolForTools = async function (examKey, fallbackLimit = 0) {
    if (!examKey || typeof db === 'undefined') return [];
    const versions = typeof window.getLiveCacheVersions === 'function' ? await window.getLiveCacheVersions() : { contentVersion: 1, packsBuiltVersion: 0 };
    const cacheKey = `exam_pool_v2::${examKey}`;

    const filterValid = (list) => (list || []).filter((item) => {
        if (!item || (item.type && item.type !== 'mcq') || item.fileUrl) return false;
        if (item.lifecycleStatus === 'draft' || item.lifecycleStatus === 'verified') return false;
        const p = String(item.path || '').trim();
        const inExam = p === examKey || p.startsWith(examKey + ' > ');
        const hasOpts = Boolean(item.options && item.options.A && item.options.B);
        const isNum = item.questionType === 'numerical' && item.numericalAnswer !== undefined && String(item.numericalAnswer).trim() !== '';
        return inExam && (item.question || item.imageUrl) && (hasOpts || isNum);
    });

    if (window.McqsFastCache) {
        const cached = await window.McqsFastCache.get(cacheKey);
        if (cached && Array.isArray(cached.data) && cached.data.length > 0 && cached.version === versions.contentVersion) return filterValid(cached.data);
    }
    if (versions.packsBuiltVersion >= versions.contentVersion && versions.packsBuiltVersion > 0) {
        try {
            const packSnap = await db.collection('quiz_packs').where('examKey', '==', examKey).get();
            const unpacked = [];
            packSnap.forEach((doc) => { if (Array.isArray(doc.data()?.items)) unpacked.push(...doc.data().items); });
            if (unpacked.length > 0) {
                if (window.McqsFastCache) await window.McqsFastCache.set(cacheKey, unpacked, versions.contentVersion);
                return filterValid(unpacked);
            }
        } catch (e) {}
    }
    if (fallbackLimit > 0) {
        try {
            const snap = await db.collection('content').where('path', '>=', examKey).where('path', '<=', examKey + '\uf8ff').limit(fallbackLimit).get();
            const list = [];
            snap.forEach((doc) => list.push({ id: doc.id, ...doc.data() }));
            return filterValid(list);
        } catch (e) {}
    }
    return [];
};

async function cwLaunch() {
    if (!cwValidateLimit()) return;
    if (!cwSelectedSubjects.length) { showNotification('⚠️ Please select at least one Subject.'); return; }
    if (!cwSelectedChapters.length) { showNotification('⚠️ Please select at least one Chapter.'); return; }

    const targetPaths = [...cwSelectedChapters];
    cwDiff = document.getElementById('cwDiffSelect')?.value || 'Mixed';
    cwLimit = parseInt(document.getElementById('cwNum')?.value || '25', 10);
    document.body.classList.add('hide-ai-btn', 'hide-bottom-bar');

    const mc = document.getElementById('dynamic-content');
    mc.innerHTML = window.McqsSkeleton ? window.McqsSkeleton.quiz('Compiling Custom Practice...') : `<div class="card">Compiling Custom Practice...</div>`;

    try {
        const docsMap = new Map(), seenSigs = new Set();
        const targetDiffLower = cwDiff.toLowerCase();
        const addDoc = (d) => {
            if (!d || (d.type && d.type !== 'mcq') || d.fileUrl) return;
            if (d.lifecycleStatus === 'draft' || d.lifecycleStatus === 'verified') return;
            const docPath = String(d.path || '').trim();
            if (!targetPaths.some((p) => docPath === p || docPath.startsWith(p + ' > '))) return;
            const leaf = docPath.split(' > ').pop().replace(/^\d+\.\s*/, '').trim().toLowerCase();
            if (cwDiff !== 'Mixed' && (d.level || '').trim().toLowerCase() !== targetDiffLower && (d.sourceDifficulty || '').trim().toLowerCase() !== targetDiffLower && leaf !== targetDiffLower) return;
            const rawQ = String(d.rawQuestionText || d.question || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
            const sig = rawQ ? `${rawQ}||${String(d.options?.A || '').trim().toLowerCase()}` : d.id;
            if (seenSigs.has(sig)) return;
            seenSigs.add(sig);
            docsMap.set(d.id, d);
        };

        const examPool = await window.getFastExamPoolForTools(cwPath, 0);
        if (examPool.length > 0) examPool.forEach(addDoc);
        else {
            await Promise.all(targetPaths.map(async (p) => {
                const snap = await db.collection('content').where('path', '>=', p).where('path', '<=', p + '\uf8ff').limit(250).get();
                snap.forEach((doc) => addDoc({ id: doc.id, ...doc.data() }));
            }));
        }

        let allDocs = Array.from(docsMap.values());
        if (!allDocs.length) {
            mc.innerHTML = `<div class="card" style="text-align:center; padding:36px 20px;"><h2>No Questions Found</h2><p style="color:var(--text-secondary);">No MCQs matched your selected chapters and difficulty (${window.escapeHtml(cwDiff)}).</p><button class="mcqs-btn-glass" onclick="cwStep2()">&larr; Adjust Filters</button></div>`;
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
        if (typeof currentPracticeMode !== 'undefined') currentPracticeMode = 'timed';
        if (typeof instantRevealedMap !== 'undefined') instantRevealedMap = {};
        if (typeof renderQuizInterface === 'function') renderQuizInterface();
        if (typeof startQuestionTimer === 'function') startQuestionTimer();
    } catch (err) {
        mc.innerHTML = `<div class="card"><p style="color:var(--status-danger);">${window.escapeHtml(err.message)}</p><button class="mcqs-btn-glass" onclick="cwStep2()">&larr; Back</button></div>`;
    }
}