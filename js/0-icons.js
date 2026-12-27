// ==========================================================================
// 0. MCQsPrep UNIFIED LUCIDE SVG ICON SYSTEM (1.75px Stroke, Zero-CDN, Offline-Ready)
//    Milestone P2 (Part 2): Crisp Monochrome Chrome + Strict Semantic Status Tints
// ==========================================================================
(function initMcqsLucideIconsV1() {
    if (window.McqsIcons && window.McqsIcons.__version === 'P2.2.0') return;

    const PATHS = {
        'stethoscope': '<path d="M11 2v2"/><path d="M5 2v2"/><path d="M5 3H4a2 2 0 0 0-2 2v4a6 6 0 0 0 12 0V5a2 2 0 0 0-2-2h-1"/><path d="M8 15a6 6 0 0 0 12 0v-3"/><circle cx="20" cy="10" r="2"/>',
        'star': '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
        'flame': '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
        'bell': '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
        'sparkles': '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>',
        'search': '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
        'bar-chart-2': '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
        'bookmark': '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
        'book-open': '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
        'notebook-pen': '<path d="M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4"/><path d="M2 6h4"/><path d="M2 10h4"/><path d="M2 14h4"/><path d="M2 18h4"/><path d="M18.4 2.6a2.17 2.17 0 0 1 3 3L16 11l-4 1 1-4Z"/>',
        'map': '<polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/>',
        'timer': '<line x1="10" y1="2" x2="14" y2="2"/><line x1="12" y1="14" x2="15" y2="11"/><circle cx="12" cy="14" r="8"/>',
        'clock': '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
        'sigma': '<path d="M18 7V4H6l6 8-6 8h12v-3"/>',
        'radio': '<path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"/>',
        'swords': '<polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" y1="19" x2="19" y2="13"/><line x1="16" y1="16" x2="20" y2="20"/><line x1="19" y1="21" x2="21" y2="19"/><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5"/><line x1="5" y1="14" x2="9" y2="18"/><line x1="7" y1="17" x2="4" y2="20"/><line x1="3" y1="19" x2="5" y2="21"/>',
        'target': '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
        'cloud-download': '<path d="M12 13v8l-4-4"/><path d="m12 21 4-4"/><path d="M4.393 15.269A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.436 8.284"/>',
        'download': '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
        'flag': '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
        'info': '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
        'log-out': '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
        'monitor': '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>',
        'compass': '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
        'trophy': '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
        'layers': '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
        'brain': '<path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z"/><path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z"/><path d="M15 13a4.5 4.5 0 0 1-3-4 4.5 4.5 0 0 1-3 4"/>',
        'home': '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
        'zap': '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
        'rocket': '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>',
        'graduation-cap': '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
        'globe': '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
        'atom': '<circle cx="12" cy="12" r="1"/><path d="M20.2 20.2c2.04-2.03.02-7.36-4.5-11.9-4.54-4.52-9.87-6.54-11.9-4.5-2.04 2.03-.02 7.36 4.5 11.9 4.54 4.52 9.87 6.54 11.9 4.5Z"/><path d="M15.7 15.7c4.52-4.54 6.54-9.87 4.5-11.9-2.03-2.04-7.36-.02-11.9 4.5-4.52 4.54-6.54 9.87-4.5 11.9 2.03 2.04 7.36.02 11.9-4.5Z"/>',
        'flask-conical': '<path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/>',
        'leaf': '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
        'dna': '<path d="M2 15c6.667-6 13.333 0 20-6"/><path d="M9 22c1.798-1.998 2.518-3.995 2.807-5.993"/><path d="M15 2c-1.798 1.998-2.518 3.995-2.807 5.993"/><path d="m17 6-2.5-2.5"/><path d="m14 8-1-1"/><path d="m7 18 2.5 2.5"/><path d="m3.5 14.5.5.5"/><path d="m20 9 .5.5"/><path d="m6.5 12.5 1 1"/><path d="m16.5 10.5 1 1"/><path d="m10 16 1.5 1.5"/>',
        'file-text': '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><line x1="10" y1="9" x2="8" y2="9"/>',
        'clipboard-list': '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
        'scroll-text': '<path d="M8 21h12a2 2 0 0 0 2-2v-2H10v2a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v3h4"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/><path d="M15 8h-5"/><path d="M15 12h-5"/>',
        'folder': '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
        'calendar': '<rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
        'pencil': '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
        'plus-circle': '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>',
        'inbox': '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
        'refresh-cw': '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
        'activity': '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
        'megaphone': '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
        'settings': '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
        'shield-check': '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="m9 12 2 2 4-4"/>',
        'check-circle-2': '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
        'alert-triangle': '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
        'x-circle': '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>',
        'calculator': '<rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="16" y1="14" x2="16" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/>',
        'landmark': '<line x1="3" y1="22" x2="21" y2="22"/><line x1="6" y1="18" x2="6" y2="11"/><line x1="10" y1="18" x2="10" y2="11"/><line x1="14" y1="18" x2="14" y2="11"/><line x1="18" y1="18" x2="18" y2="11"/><polygon points="12 2 20 7 4 7"/>',
        'users': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
        'lock': '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
        'file-spreadsheet': '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><path d="M8 13h2"/><path d="M8 17h2"/><path d="M14 13h2"/><path d="M14 17h2"/>',
        'cpu': '<rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9" rx="1"/><path d="M15 2v2"/><path d="M15 20v2"/><path d="M2 15h2"/><path d="M2 9h2"/><path d="M20 15h2"/><path d="M20 9h2"/><path d="M9 2v2"/><path d="M9 20v2"/>',
        'scale': '<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
        'coins': '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
        'microscope': '<path d="M6 18h8"/><path d="M3 22h18"/><path d="M14 22a7 7 0 1 0 0-14h-1"/><path d="M9 14h2"/><path d="M9 12a2 2 0 0 1-2-2V6h6v4a2 2 0 0 1-2 2Z"/><path d="M12 6V3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3"/>',
        'lightbulb': '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
        'heart-pulse': '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/>',
        'smartphone': '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/>'
    };

    // Strip variation selector (\uFE0F) on keys so both "⚔️" and "⚔" match cleanly
    const EMOJI_MAP = {
        '🩺': { name: 'stethoscope' },
        '⭐': { name: 'star', cls: 'mcqs-ic-warning', fill: true },
        '🔥': { name: 'flame', cls: 'mcqs-ic-warning' },
        '🔔': { name: 'bell' },
        '✨': { name: 'sparkles', cls: 'mcqs-ic-accent' },
        '🔍': { name: 'search' },
        '🔎': { name: 'search' },
        '📊': { name: 'bar-chart-2' },
        '📈': { name: 'activity', cls: 'mcqs-ic-success' },
        '🔖': { name: 'bookmark' },
        '📔': { name: 'book-open' },
        '📓': { name: 'notebook-pen' },
        '🗺': { name: 'map' },
        '🍅': { name: 'timer', cls: 'mcqs-ic-warning' },
        '⏱': { name: 'timer' },
        '⏳': { name: 'clock', cls: 'mcqs-ic-warning' },
        '📐': { name: 'sigma' },
        '🔴': { name: 'radio', cls: 'mcqs-ic-danger' },
        '⚔': { name: 'swords' },
        '🎯': { name: 'target' },
        '📥': { name: 'cloud-download' },
        '⬇': { name: 'download' },
        '🚨': { name: 'flag', cls: 'mcqs-ic-danger' },
        '🚩': { name: 'flag', cls: 'mcqs-ic-danger' },
        'ℹ': { name: 'info', cls: 'mcqs-ic-info' },
        '🚪': { name: 'log-out' },
        '🖥': { name: 'monitor' },
        '🧭': { name: 'compass' },
        '🏆': { name: 'trophy', cls: 'mcqs-ic-warning' },
        '🥇': { name: 'trophy', cls: 'mcqs-ic-warning' },
        '🏅': { name: 'trophy', cls: 'mcqs-ic-warning' },
        '🃏': { name: 'layers' },
        '🧠': { name: 'brain' },
        '🏠': { name: 'home' },
        '⚡': { name: 'zap', cls: 'mcqs-ic-accent' },
        '🚀': { name: 'rocket' },
        '🎓': { name: 'graduation-cap' },
        '🌍': { name: 'globe' },
        '🌏': { name: 'globe' },
        '🌐': { name: 'globe' },
        '⚛': { name: 'atom' },
        '🧪': { name: 'flask-conical' },
        '⚗': { name: 'flask-conical' },
        '🌿': { name: 'leaf' },
        '🌱': { name: 'leaf' },
        '🍃': { name: 'leaf' },
        '🧬': { name: 'dna' },
        '🔬': { name: 'microscope' },
        '📄': { name: 'file-text' },
        '📑': { name: 'file-text' },
        '📝': { name: 'notebook-pen' },
        '📋': { name: 'clipboard-list' },
        '📜': { name: 'scroll-text' },
        '📚': { name: 'book-open' },
        '📖': { name: 'book-open' },
        '📘': { name: 'book-open' },
        '📗': { name: 'book-open' },
        '📙': { name: 'book-open' },
        '📕': { name: 'book-open' },
        '📂': { name: 'folder' },
        '📁': { name: 'folder' },
        '📅': { name: 'calendar' },
        '✏': { name: 'pencil' },
        '➕': { name: 'plus-circle' },
        '🔄': { name: 'refresh-cw' },
        '📡': { name: 'activity' },
        '📢': { name: 'megaphone' },
        '⚙': { name: 'settings' },
        '🛡': { name: 'shield-check', cls: 'mcqs-ic-success' },
        '✅': { name: 'check-circle-2', cls: 'mcqs-ic-success' },
        '⚠': { name: 'alert-triangle', cls: 'mcqs-ic-warning' },
        '❌': { name: 'x-circle', cls: 'mcqs-ic-danger' },
        '🧮': { name: 'calculator' },
        '🏛': { name: 'landmark' },
        '👥': { name: 'users' },
        '🔒': { name: 'lock' },
        '🧾': { name: 'file-spreadsheet' },
        '💻': { name: 'cpu' },
        '⚖': { name: 'scale' },
        '💰': { name: 'coins' },
        '💡': { name: 'lightbulb' },
        '🫀': { name: 'heart-pulse' },
        '📱': { name: 'smartphone' },
        '📲': { name: 'smartphone' },
        '🟢': { name: 'check-circle-2', cls: 'mcqs-ic-success' },
        '🟡': { name: 'alert-triangle', cls: 'mcqs-ic-warning' }
    };

    const ESC_KEYS = Object.keys(EMOJI_MAP)
        .sort((a, b) => b.length - a.length)
        .map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const LEADING_EMOJI_RE = new RegExp('^\\s*(' + ESC_KEYS.join('|') + ')\\uFE0F?\\s*');

    function svg(name, opts = {}) {
        const inner = PATHS[name] || PATHS['folder'];
        const size = Number(opts.size) || 16;
        const fill = opts.fill ? 'currentColor' : 'none';
        const extraCls = opts.cls ? (' ' + opts.cls) : '';
        return `<svg class="mcqs-ic${extraCls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
    }

    function _createSvgNode(name, opts) {
        const tpl = document.createElement('template');
        tpl.innerHTML = svg(name, opts);
        return tpl.content.firstChild;
    }

    function fromEmoji(rawEmoji, opts = {}) {
        const clean = String(rawEmoji || '').replace(/\uFE0F/g, '').trim();
        const hit = EMOJI_MAP[clean];
        if (!hit) return null;
        return svg(hit.name, {
            size: opts.size || 16,
            cls: opts.cls || hit.cls || '',
            fill: opts.fill !== undefined ? opts.fill : Boolean(hit.fill)
        });
    }

    function hydrateSlots(root = document) {
        if (!root || !root.querySelectorAll) return;
        root.querySelectorAll('[data-mcqs-ic]').forEach(slot => {
            if (slot.dataset.mcqsIcReady === '1') return;
            const name = slot.getAttribute('data-mcqs-ic');
            if (!name || !PATHS[name]) return;
            const size = Number(slot.getAttribute('data-ic-size')) || 16;
            const fill = slot.getAttribute('data-ic-fill') === '1';
            slot.innerHTML = svg(name, { size, fill });
            slot.dataset.mcqsIcReady = '1';
        });
    }

    function _upgradeLeadingTextNode(el, size = 15, preserveSemanticColor = true) {
        if (!el || el.dataset.mcqsIcHydrated === '1') return;
        if (el.closest('.quiz-question-text, .quiz-option, .quiz-explanation, #gemini-chat-history, select, textarea, input, code, pre')) return;

        // Find first non-empty direct text node
        let targetNode = null;
        for (let i = 0; i < el.childNodes.length; i++) {
            const n = el.childNodes[i];
            if (n.nodeType === 3 && n.nodeValue && n.nodeValue.trim().length > 0) {
                targetNode = n;
                break;
            }
        }
        if (!targetNode) return;

        const m = targetNode.nodeValue.match(LEADING_EMOJI_RE);
        if (!m) return;
        const spec = EMOJI_MAP[m[1]];
        if (!spec) return;

        const svgNode = _createSvgNode(spec.name, {
            size,
            cls: preserveSemanticColor ? (spec.cls || '') : '',
            fill: Boolean(spec.fill)
        });
        const remainder = targetNode.nodeValue.slice(m[0].length);
        el.insertBefore(svgNode, targetNode);
        if (remainder.length > 0) {
            targetNode.nodeValue = remainder;
        } else {
            el.removeChild(targetNode);
        }
        el.dataset.mcqsIcHydrated = '1';
    }

    function _upgradeSoloEmojiBox(el, size = 19) {
        if (!el || el.dataset.mcqsIcHydrated === '1') return;
        if (el.children.length > 0) return;
        const raw = (el.textContent || '').replace(/\uFE0F/g, '').trim();
        if (!raw || raw.length > 4) return;
        const spec = EMOJI_MAP[raw];
        if (!spec) return;
        el.innerHTML = svg(spec.name, { size, fill: Boolean(spec.fill) });
        el.dataset.mcqsIcHydrated = '1';
    }

    function hydrateChrome(root = document) {
        if (!root || !root.querySelectorAll) return;
        hydrateSlots(root);

        // 1. PC Floating Center Pill Bar & Dropdowns
        root.querySelectorAll('#mcqsWebCenterNavPills .web-nav-pill-btn, #mcqsWebCenterNavPills .web-course-drop-item > span:first-child').forEach(el => _upgradeLeadingTextNode(el, 15, true));

        // 2. Mobile Web Drawer & Subnav
        root.querySelectorAll('#mwWebsiteNavDrawer .mw-drawer-item > span:first-child, .mobile-web-subnav a, .mw-footer-link').forEach(el => _upgradeLeadingTextNode(el, 15, true));

        // 3. Compact Top Goal & Daily Focus Strip
        root.querySelectorAll('#mcqsGoalCountdownBanner .goal-banner-icon').forEach(el => _upgradeSoloEmojiBox(el, 20));
        root.querySelectorAll('#mcqsGoalCountdownBanner .goal-cta-btn, #mcqsGoalCountdownBanner .goal-edit-btn, #mcqsGoalCountdownBanner .goal-days-pill, #mcqsDailyGoalStrip .daily-strip-cta').forEach(el => _upgradeLeadingTextNode(el, 14, false));

        // 4. Hero CTAs, Buttons & Navigation Crumbs
        root.querySelectorAll('.mcqs-cta-row button, .mcqs-crumb-pill, .mv-action-pill, .mw-hero-actions button, .mw-btn-primary, .mw-btn-outline, .mw-install-cta-main').forEach(el => _upgradeLeadingTextNode(el, 15, false));

        // 5. Cards, Icon Tiles, Chips & Quick Links (PC, Mobile Web & Mobile App)
        root.querySelectorAll('.cat-icon, .link-icon, .sa-study-row-icon, .mw-benefit-ic').forEach(el => _upgradeSoloEmojiBox(el, 20));
        root.querySelectorAll('.mcqs-modern-exam-card div[style*="border-radius:11px"], .mcqs-modern-subtopic-card div[style*="border-radius:12px"], .mcqs-modern-link-item span[style*="border-radius:8px"], .mw-portal-dir-row span[style*="border-radius:8px"], .sa-exam-banner-card div[style*="border-radius:12px"], .sa-quick-card span[style*="border-radius:11px"]').forEach(el => _upgradeSoloEmojiBox(el, 18));
        root.querySelectorAll('.mcqs-subfolder-chip > span:first-child, .sa-uploaded-chip > span:first-child').forEach(el => _upgradeSoloEmojiBox(el, 13));
        root.querySelectorAll('.mw-portal-tab span[style*="font-size:16px"]').forEach(el => _upgradeSoloEmojiBox(el, 16));
        root.querySelectorAll('.mw-dir-link > span:first-child, .mcqs-studio-opt-pill').forEach(el => _upgradeLeadingTextNode(el, 14, true));

        // 6. Admin OS Left Command Rail & Workspace Headers
        root.querySelectorAll('.aos-rail-item-left > span:first-child').forEach(el => _upgradeSoloEmojiBox(el, 16));
        root.querySelectorAll('.aos-topbar-btn, .aos-cmd-item-icon').forEach(el => _upgradeLeadingTextNode(el, 15, true));
    }

    function _watchAdminRailBriefly() {
        let tries = 0;
        const tick = () => {
            tries++;
            const rail = document.querySelector('.aos-rail, #aosLeftRail');
            if (rail) {
                hydrateChrome(document);
                return;
            }
            if (tries < 15) setTimeout(tick, 220);
        };
        setTimeout(tick, 120);
    }

    function _bindLifecycle() {
        hydrateChrome(document);

        if (window.McqsViewDispatcher && typeof window.McqsViewDispatcher.register === 'function' && !window._mcqsIconsDispatcherBound) {
            window._mcqsIconsDispatcherBound = true;
            window.McqsViewDispatcher.register({
                afterRender: () => {
                    requestAnimationFrame(() => hydrateChrome(document));
                }
            });
        }

        // Re-hydrate when drawers, modals, or Admin tabs open
        if (!window._mcqsIconsClickHookBound) {
            window._mcqsIconsClickHookBound = true;
            document.addEventListener('click', (e) => {
                if (!e.target || !e.target.closest) return;
                if (e.target.closest('.mw-menu-btn, .aos-rail-item, .mcqs-exam-tab-pill, .sa-cat-tab-btn, .mw-portal-tab, .mcqs-studio-opt-pill')) {
                    setTimeout(() => hydrateChrome(document), 40);
                }
            });
        }
    }

    window.addEventListener('DOMContentLoaded', _bindLifecycle);
    window.addEventListener('load', () => {
        _bindLifecycle();
        setTimeout(() => hydrateChrome(document), 300);
        setTimeout(() => hydrateChrome(document), 900);
    });
    const onRoute = () => {
        setTimeout(() => hydrateChrome(document), 60);
        if (window.location.pathname.indexOf('/admin') === 0 || (window.location.hash || '').indexOf('#/admin') === 0) {
            _watchAdminRailBriefly();
        }
    };
    window.addEventListener('mcqs:routechange', onRoute);
    window.addEventListener('hashchange', onRoute);
    window.addEventListener('popstate', onRoute);

    window.McqsIcons = {
        __version: 'P2.2.0',
        svg,
        fromEmoji,
        hydrateSlots,
        hydrateChrome,
        has: (name) => Boolean(PATHS[name])
    };

    if (document.readyState !== 'loading') {
        _bindLifecycle();
    }
})();