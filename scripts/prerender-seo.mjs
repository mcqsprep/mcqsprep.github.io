import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';

const DEFAULT_ORIGIN = 'https://mcqsprep.web.app';

// Crisp Lucide 24x24 vector paths for high-res 1200x630 PNG OG cards (zero emoji font issues on Linux CI)
const OG_ICON_PATHS = {
  stethoscope: '<path d="M11 2v2"/><path d="M5 2v2"/><path d="M5 3H4a2 2 0 0 0-2 2v4a6 6 0 0 0 12 0V5a2 2 0 0 0-2-2h-1"/><path d="M8 15a6 6 0 0 0 12 0v-3"/><circle cx="20" cy="10" r="2"/>',
  atom: '<circle cx="12" cy="12" r="1"/><path d="M20.2 20.2c2.04-2.03.02-7.36-4.5-11.9-4.54-4.52-9.87-6.54-11.9-4.5-2.04 2.03-.02 7.36 4.5 11.9 4.54 4.52 9.87 6.54 11.9 4.5Z"/><path d="M15.7 15.7c4.52-4.54 6.54-9.87 4.5-11.9-2.03-2.04-7.36-.02-11.9 4.5-4.52 4.54-6.54 9.87-4.5 11.9 2.03 2.04 7.36.02 11.9-4.5Z"/>',
  grad: '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
  globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  sigma: '<path d="M18 7V4H6l6 8-6 8h12v-3"/>',
  layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
  radio: '<path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/>'
};

// 12 Dedicated 1200x630 Social Preview Cards (WhatsApp, Telegram, Twitter/X, LinkedIn)
const OG_CARDS = {
  'home': {
    eyebrow: 'INDIA\'S FREE EXAM PREPARATION PLATFORM',
    titleLine1: 'NEET-UG, JEE Main,',
    titleLine2: 'Boards & GK Practice',
    subtitle: 'NCERT Line-by-Line MCQs  •  NTA CBT Mocks  •  PYQs  •  24/7 AI Tutor',
    accent: '#fdb813',
    badge: '100% FREE SUITE',
    icon: 'stethoscope',
    chips: ['180Q NTA CBT', '20-250 Custom Mocks', 'Deep Analytics', '3D Flashcards']
  },
  'neet-ug': {
    eyebrow: 'NEET-UG MEDICAL ENTRANCE SUITE',
    titleLine1: 'NEET-UG Free MCQs,',
    titleLine2: 'PYQs & 180Q CBT Mocks',
    subtitle: 'Botany  •  Zoology  •  Physics  •  Organic, Physical & Inorganic Chemistry',
    accent: '#10b981',
    badge: '720 MARKS PATTERN',
    icon: 'stethoscope',
    chips: ['NCERT Line-by-Line', '+4 / -1 Marking', 'Past Year Papers', 'MBBS Rank Predictor']
  },
  'jee': {
    eyebrow: 'JEE MAIN & ADVANCED ENGINEERING SUITE',
    titleLine1: 'JEE Main Free MCQs,',
    titleLine2: 'Numericals & CBT Mocks',
    subtitle: 'Physics  •  Chemistry  •  Mathematics  •  NTA 75-Question Pattern',
    accent: '#38bdf8',
    badge: '300 MARKS PATTERN',
    icon: 'atom',
    chips: ['Integer Numericals', 'Shift-Wise Percentile', 'Chapter PYQs', 'Formula Sheets']
  },
  'board': {
    eyebrow: 'CLASS 9 TO 12 BOARD EXAMS',
    titleLine1: 'CBSE, ICSE & State',
    titleLine2: 'Boards Study Portal',
    subtitle: 'Class 9  •  Class 10  •  Class 11  •  Class 12  •  AHSEC & SEBA Included',
    accent: '#a855f7',
    badge: 'NCERT & BOARD PDFS',
    icon: 'grad',
    chips: ['Chapter-Wise MCQs', 'Sample Papers', 'NCERT Books PDF', 'Quick Revision']
  },
  'general-knowledge': {
    eyebrow: 'COMPETITIVE GENERAL STUDIES & GK',
    titleLine1: 'General Knowledge',
    titleLine2: 'MCQs & Mock Tests',
    subtitle: 'History  •  Geography  •  Indian Polity  •  Economy  •  General Science',
    accent: '#f59e0b',
    badge: 'NO NEGATIVE MARKING',
    icon: 'globe',
    chips: ['Static GK Bank', 'Topic-Wise Drills', 'Daily 20-MCQ Quiz', 'Live Leaderboards']
  },
  'neet-rank-predictor': {
    eyebrow: 'FREE INSTANT RANK & CUTOFF TOOL',
    titleLine1: 'NEET-UG 2026 Rank &',
    titleLine2: 'MBBS Cutoff Predictor',
    subtitle: 'Enter Marks out of 720 for Expected All-India Rank & AIQ/State Cutoffs',
    accent: '#10b981',
    badge: 'NO LOGIN REQUIRED',
    icon: 'target',
    chips: ['Expected AIR Range', 'Percentile Score', 'AIQ Govt MBBS', 'Category Cutoffs']
  },
  'jee-percentile-predictor': {
    eyebrow: 'FREE NTA PERCENTILE & COLLEGE TOOL',
    titleLine1: 'JEE Main Percentile &',
    titleLine2: 'NIT/IIIT Rank Predictor',
    subtitle: 'Shift Difficulty Normalization  •  CRL Rank  •  JEE Advanced Qualification',
    accent: '#38bdf8',
    badge: 'NO LOGIN REQUIRED',
    icon: 'target',
    chips: ['Marks vs Percentile', 'Easy / Mod / Tough Shift', 'CRL Rank Estimate', 'NIT & IIIT Cutoffs']
  },
  'formulas': {
    eyebrow: 'HIGH-YIELD 3-MINUTE REVISION HUB',
    titleLine1: 'NEET, JEE & Boards',
    titleLine2: 'Formula Cheat-Sheets',
    subtitle: 'Physics Equations  •  Named Reactions  •  Biology Mnemonics  •  NCERT Lines',
    accent: '#38bdf8',
    badge: 'KATEX RENDERED',
    icon: 'sigma',
    chips: ['Chapter-Wise Sheets', 'Named Reactions', 'Key Exceptions', 'Pre-Quiz 3m Skim']
  },
  'flashcards': {
    eyebrow: 'ACTIVE RECALL SPACED REPETITION',
    titleLine1: '3D NCERT & Formula',
    titleLine2: 'Revision Flashcards',
    subtitle: 'Flip Interactive 3D Cards for Rapid Memory Retention Before Every Mock',
    accent: '#c084fc',
    badge: 'SRS POWERED',
    icon: 'layers',
    chips: ['3D Flip Cards', 'NCERT Highlighted', 'PYQ Tagged', '5-Minute Revision']
  },
  'live': {
    eyebrow: 'ALL-INDIA NATIONAL TEST SERIES',
    titleLine1: 'Live Sunday CBT',
    titleLine2: 'Mock Tests (AITS)',
    subtitle: 'Compete Nationwide in Synchronized Exam Windows for Official AIR Ranks',
    accent: '#ef4444',
    badge: 'LIVE NATIONAL RANK',
    icon: 'radio',
    chips: ['Official Exam Window', 'Percentile Certificate', 'Subject Breakdown', 'Free Registration']
  },
  'custom-setup': {
    eyebrow: 'TAILORED MULTI-CHAPTER GENERATOR',
    titleLine1: 'Custom Mock Test',
    titleLine2: 'Builder (20-250 MCQs)',
    subtitle: 'Combine Any Subjects & Chapters Across Easy, Medium, Hard & Mixed Tiers',
    accent: '#fdb813',
    badge: 'INSTANT MOCKS',
    icon: 'sliders',
    chips: ['Multi-Subject Mix', 'Chapter Picker', '4 Difficulty Tiers', 'Time Forensics']
  },
  'leaderboard': {
    eyebrow: 'NATIONAL ASPIRANT BENCHMARK',
    titleLine1: 'All-India Exam',
    titleLine2: 'Live Leaderboards',
    subtitle: 'Verified 100-MCQ Qualification Benchmark for Authentic Rank Comparison',
    accent: '#fdb813',
    badge: 'VERIFIED RANKS',
    icon: 'trophy',
    chips: ['NEET-UG Ranks', 'JEE Main Ranks', 'GK Rankings', 'Accuracy Tracking']
  }
};

function escXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildOgSvg(card) {
  const iconInner = OG_ICON_PATHS[card.icon] || OG_ICON_PATHS.stethoscope;
  const chipWidth = 248;
  const chipGap = 18;
  const chipsSvg = (card.chips || []).slice(0, 4).map((label, idx) => {
    const x = 68 + idx * (chipWidth + chipGap);
    return `
      <rect x="${x}" y="478" width="${chipWidth}" height="46" rx="10" fill="#141c2e" stroke="rgba(148,163,184,0.28)" stroke-width="1.2"/>
      <circle cx="${x + 20}" cy="501" r="4.5" fill="${card.accent}"/>
      <text x="${x + 34}" y="506" fill="#f8fafc" font-family="DejaVu Sans, Liberation Sans, Arial, sans-serif" font-size="16" font-weight="700">${escXml(label)}</text>
    `;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#070b13"/>
        <stop offset="58%" stop-color="#0e1422"/>
        <stop offset="100%" stop-color="#0a101d"/>
      </linearGradient>
      <linearGradient id="accentBar" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="${card.accent}"/>
        <stop offset="100%" stop-color="#38bdf8"/>
      </linearGradient>
    </defs>

    <!-- Background Surface -->
    <rect width="1200" height="630" fill="url(#bg)"/>
    <rect x="0" y="0" width="1200" height="7" fill="url(#accentBar)"/>

    <!-- Subtle Geometric Grid Accent -->
    <circle cx="1060" cy="120" r="220" fill="${card.accent}" opacity="0.06"/>
    <circle cx="1080" cy="520" r="170" fill="#38bdf8" opacity="0.05"/>
    <rect x="44" y="42" width="1112" height="546" rx="18" fill="none" stroke="rgba(148,163,184,0.18)" stroke-width="1.5"/>

    <!-- Top Brand Header -->
    <rect x="68" y="68" width="54" height="54" rx="12" fill="#141c2e" stroke="${card.accent}" stroke-width="2"/>
    <g transform="translate(81,81) scale(1.18)" fill="none" stroke="${card.accent}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      ${iconInner}
    </g>
    <text x="138" y="102" fill="#ffffff" font-family="DejaVu Sans, Liberation Sans, Arial, sans-serif" font-size="30" font-weight="800">MCQs<tspan fill="#fdb813">Prep</tspan><tspan fill="#38bdf8">.</tspan></text>
    <text x="138" y="122" fill="#94a3b8" font-family="DejaVu Sans, Liberation Sans, Arial, sans-serif" font-size="14" font-weight="600">mcqsprep.web.app</text>

    <!-- Top-Right Pill Badge -->
    <rect x="900" y="74" width="230" height="40" rx="20" fill="#141c2e" stroke="${card.accent}" stroke-width="1.5"/>
    <text x="1015" y="99" text-anchor="middle" fill="${card.accent}" font-family="DejaVu Sans, Liberation Sans, Arial, sans-serif" font-size="14" font-weight="800">${escXml(card.badge)}</text>

    <!-- Eyebrow + Main Title -->
    <text x="68" y="186" fill="${card.accent}" font-family="DejaVu Sans, Liberation Sans, Arial, sans-serif" font-size="16" font-weight="800" letter-spacing="1.4">${escXml(card.eyebrow)}</text>
    <text x="68" y="264" fill="#f8fafc" font-family="DejaVu Sans, Liberation Sans, Arial, sans-serif" font-size="56" font-weight="800">${escXml(card.titleLine1)}</text>
    <text x="68" y="334" fill="#f8fafc" font-family="DejaVu Sans, Liberation Sans, Arial, sans-serif" font-size="56" font-weight="800">${escXml(card.titleLine2)}</text>

    <!-- Subtitle -->
    <text x="68" y="402" fill="#cbd5e1" font-family="DejaVu Sans, Liberation Sans, Arial, sans-serif" font-size="22" font-weight="500">${escXml(card.subtitle)}</text>

    <!-- Divider -->
    <line x1="68" y1="444" x2="1132" y2="444" stroke="rgba(148,163,184,0.2)" stroke-width="1.2"/>

    <!-- Feature Chips -->
    ${chipsSvg}

    <!-- Bottom Footer Strip -->
    <text x="68" y="564" fill="#94a3b8" font-family="DejaVu Sans, Liberation Sans, Arial, sans-serif" font-size="15" font-weight="600">Free Online Practice  •  No Subscription Required  •  Installable Offline PWA</text>
  </svg>`;
}

// ============================================================================
// 24 HIGH-INTENT PRE-RENDERED ROUTES (SSG SNAPSHOTS + RICH JSON-LD SCHEMAS)
// ============================================================================
const SSG_ROUTES = [
  {
    route: '/',
    ogKey: 'home',
    title: 'MCQsPrep — Free NEET, JEE, Boards & GK Mock Test Platform',
    description: 'MCQsPrep is India’s free exam preparation platform for NEET-UG, JEE Main, Boards (Class 9–12) & GK. Practice chapter-wise MCQs, full-length custom mock tests, NTA CBT exams, NCERT PDFs, PYQs, deep analytics, and 24/7 AI Tutor.',
    h1: 'MCQsPrep — Free NEET-UG, JEE Main, Boards & GK Practice Platform',
    eyebrow: 'India\'s Free Exam Preparation Suite',
    intro: 'Master line-by-line NCERT MCQs, Previous Year Questions (PYQs), official NTA CBT simulations, chapter formula sheets, 3D flashcards, and deep weak-spot analytics across NEET-UG, JEE Main, Class 9–12 Boards, and General Knowledge.',
    breadcrumbs: [{ name: 'Home', path: '/' }],
    links: [
      { href: '/neet-ug', label: 'NEET-UG Preparation Suite', sub: 'Botany, Zoology, Physics, Chemistry, PYQs & 180Q CBT' },
      { href: '/jee', label: 'JEE Main & Advanced Suite', sub: 'Physics, Chemistry, Maths, Numericals & 75Q CBT' },
      { href: '/board', label: 'Class 9–12 Boards Portal', sub: 'CBSE, ICSE, AHSEC, SEBA & State Boards' },
      { href: '/general-knowledge', label: 'General Knowledge & GS', sub: 'History, Polity, Geography, Economy & Science' },
      { href: '/neet-rank-predictor', label: 'NEET-UG Rank Predictor', sub: 'Estimate AIR & Government MBBS Cutoff instantly' },
      { href: '/jee-percentile-predictor', label: 'JEE Percentile Predictor', sub: 'Shift-normalized NTA Percentile & NIT/IIIT branches' },
      { href: '/formulas', label: 'Formula & Cheat-Sheets', sub: '3-minute chapter revision with KaTeX math' },
      { href: '/flashcards', label: '3D NCERT Flashcards', sub: 'Active-recall flip cards & SRS revision queue' },
      { href: '/live', label: 'Live Sunday AITS Mocks', sub: 'Synchronized All-India CBT exams & certificates' },
      { href: '/custom-setup', label: 'Custom Mock Builder', sub: 'Mix multiple chapters (20–250 MCQs)' }
    ],
    faqs: [
      { q: 'Is MCQsPrep completely free for NEET-UG, JEE Main, and Board students?', a: 'Yes. All chapter-wise NCERT MCQs, custom 20–250 question mock tests, NTA CBT simulator exams, NCERT PDFs, formula sheets, 3D flashcards, and rank predictors on MCQsPrep are 100% free with no subscription paywalls.' },
      { q: 'Does MCQsPrep follow the latest NTA exam pattern and marking scheme?', a: 'Yes. NEET-UG tests use the official 180-question, 720-mark (+4 / -1) pattern and JEE Main tests use the 75-question, 300-mark (+4 / -1) pattern including numerical value questions.' },
      { q: 'Can I practice MCQs offline on my phone?', a: 'Yes. MCQsPrep is an installable Progressive Web App (PWA) under 2 MB. You can install it on Android, iOS, or PC and download chapters for offline Airplane Mode practice.' }
    ]
  },
  {
    route: '/neet-ug',
    ogKey: 'neet-ug',
    title: 'NEET-UG Free MCQs, NCERT PDFs, PYQs & 180Q Mock Tests | MCQsPrep',
    description: 'Prepare for NEET-UG with free line-by-line NCERT Botany, Zoology, Physics & Chemistry MCQs, chapter-wise PYQs, NCERT PDFs, 180-question NTA CBT mocks, and subject-wise weak-spot analytics on MCQsPrep.',
    h1: 'NEET-UG Free MCQs, PYQs, NCERT Books & NTA CBT Mock Tests',
    eyebrow: 'NEET-UG Medical Entrance Workspace',
    intro: 'Complete NCERT-aligned NEET-UG preparation covering Biology (Botany & Zoology), Physics, and Organic, Physical & Inorganic Chemistry across Easy, Medium, Hard, and Mixed difficulty tiers with +4/−1 marking and instant solutions.',
    breadcrumbs: [{ name: 'Home', path: '/' }, { name: 'NEET-UG', path: '/neet-ug' }],
    links: [
      { href: '/neet-ug/mcqs-practice', label: 'NEET-UG MCQs Practice', sub: 'All subjects & chapter-wise tiers' },
      { href: '/neet-ug/mcqs-practice/botany', label: 'NEET Botany MCQs', sub: 'Class 11 & 12 Plant Biology & Genetics' },
      { href: '/neet-ug/mcqs-practice/zoology', label: 'NEET Zoology MCQs', sub: 'Human Physiology, Reproduction & Biotech' },
      { href: '/neet-ug/mcqs-practice/physics', label: 'NEET Physics MCQs', sub: 'Mechanics, Electrostatics, Optics & Modern Physics' },
      { href: '/neet-ug/mcqs-practice/organic-chemistry', label: 'Organic Chemistry MCQs', sub: 'GOC, Named Reactions & Biomolecules' },
      { href: '/neet-ug/mcqs-practice/physical-chemistry', label: 'Physical Chemistry MCQs', sub: 'Equilibrium, Kinetics & Electrochemistry' },
      { href: '/neet-ug/mcqs-practice/inorganic-chemistry', label: 'Inorganic Chemistry MCQs', sub: 'Chemical Bonding, Coordination & Block Chemistry' },
      { href: '/neet-ug/pyqs', label: 'NEET Previous Year Questions (PYQs)', sub: 'Authentic chapter-wise solved past questions' },
      { href: '/neet-ug/ncert-book', label: 'NCERT Books & Study PDFs', sub: 'Read in-app or download chapter PDFs' },
      { href: '/neet-rank-predictor', label: 'NEET-UG Rank & MBBS Cutoff Predictor', sub: 'Predict All-India Rank out of 720 marks' }
    ],
    faqs: [
      { q: 'Are NEET-UG MCQs on MCQsPrep based strictly on NCERT textbooks?', a: 'Yes. Every Biology, Chemistry, and Physics chapter features line-by-line NCERT questions, assertion-reason statements, match-the-column tables, and diagram-based MCQs aligned with the latest NTA syllabus.' },
      { q: 'What is the NEET-UG full-length mock test pattern on MCQsPrep?', a: 'Full-length NEET-UG CBT mocks feature 180 timed questions (90 Biology, 45 Physics, 45 Chemistry) in 180 minutes with +4 for correct answers and -1 negative marking.' },
      { q: 'Can I filter only NEET PYQs or unattempted questions in a chapter?', a: 'Yes. Inside every chapter Launch Studio you can filter by Unattempted, Wrong/Skipped, PYQs Only, NCERT Tagged, or Difficulty Level before starting Instant Learning or Timed Test mode.' }
    ]
  },
  {
    route: '/jee',
    ogKey: 'jee',
    title: 'JEE Main & Advanced Free MCQs, Numericals, PYQs & CBT Mocks | MCQsPrep',
    description: 'Master JEE Main with free chapter-wise Physics, Chemistry & Mathematics MCQs, integer numerical value questions, PYQs, 75-question NTA CBT mocks, and percentile predictors on MCQsPrep.',
    h1: 'JEE Main & Advanced Free MCQs, Numericals & NTA CBT Mock Tests',
    eyebrow: 'JEE Engineering Entrance Workspace',
    intro: 'High-yield JEE Main preparation across Physics, Chemistry, and Mathematics with MCQ + integer numerical-value support, KaTeX-rendered derivations, NTA 75-question CBT simulations, and shift-aware percentile prediction.',
    breadcrumbs: [{ name: 'Home', path: '/' }, { name: 'JEE', path: '/jee' }],
    links: [
      { href: '/jee-percentile-predictor', label: 'JEE Main Percentile & NIT Predictor', sub: 'Check CRL Rank & NIT/IIIT branches by shift' },
      { href: '/custom-setup', label: 'Build Custom JEE Mock Test', sub: 'Mix Physics, Chemistry & Maths chapters' },
      { href: '/formulas', label: 'JEE Physics, Chem & Maths Formulas', sub: '3-minute KaTeX chapter cheat-sheets' },
      { href: '/flashcards', label: '3D JEE Formula Flashcards', sub: 'Active recall for key equations & reactions' },
      { href: '/live', label: 'All-India Live Sunday AITS', sub: 'Compete nationwide in live timed JEE mocks' },
      { href: '/leaderboard', label: 'JEE All-India Leaderboard', sub: 'Compare accuracy & cumulative score' }
    ],
    faqs: [
      { q: 'Does MCQsPrep support JEE Main numerical/integer-type questions?', a: 'Yes. Our quiz engine and NTA CBT simulator support both standard 4-option MCQs and exact numerical/integer-value questions with tolerance checking.' },
      { q: 'How does the JEE Main CBT Simulator mirror the real NTA interface?', a: 'It provides subject tabs (Physics, Chemistry, Mathematics), color-coded question status palettes, Mark for Review, 180-minute countdown timer, digital rough pad, and +4/-1 automated scoring.' },
      { q: 'Are JEE Main formula cheat-sheets available free?', a: 'Yes. You can skim chapter-wise Physics, Chemistry, and Mathematics formula sheets on /formulas before starting any chapter quiz.' }
    ]
  },
  {
    route: '/board',
    ogKey: 'board',
    title: 'Class 9, 10, 11 & 12 Boards Free MCQs, NCERT PDFs & Sample Papers | MCQsPrep',
    description: 'Free Class 9, Class 10, Class 11 & Class 12 Board Exam preparation for CBSE, ICSE, AHSEC, SEBA and Indian State Boards. Access chapter MCQs, NCERT books, and sample papers on MCQsPrep.',
    h1: 'Class 9–12 Board Exams — Free MCQs, NCERT Books & Sample Papers',
    eyebrow: 'Central & State Board Study Portal',
    intro: 'Structured chapter-wise MCQ practice, NCERT PDFs, and model question papers for Class 9, Class 10 (HSLC/Matric), Class 11 (HS 1st Year), and Class 12 (HS 2nd Year) across CBSE, ICSE, AHSEC, SEBA, and State Boards.',
    breadcrumbs: [{ name: 'Home', path: '/' }, { name: 'Board Exams', path: '/board' }],
    links: [
      { href: '/board/class-10', label: 'Class 10 Board Preparation', sub: 'CBSE, ICSE, SEBA & State Board Class 10' },
      { href: '/board/class-12', label: 'Class 12 Board Preparation', sub: 'CBSE, ISC, AHSEC & State Board Class 12' },
      { href: '/formulas', label: 'Class 11 & 12 Formula Sheets', sub: 'Quick pre-exam chapter summaries' },
      { href: '/flashcards', label: 'NCERT 3D Flashcards', sub: 'Memorize definitions, laws & reactions' },
      { href: '/neet-ug', label: 'NEET-UG Preparation', sub: 'Integrated NCERT Class 11–12 practice' },
      { href: '/jee', label: 'JEE Main Preparation', sub: 'Integrated Physics, Chemistry & Maths' }
    ],
    faqs: [
      { q: 'Which education boards are covered on MCQsPrep?', a: 'MCQsPrep covers CBSE, ICSE/ISC, AHSEC, SEBA, and major Indian State Boards for Classes 9, 10, 11, and 12 with chapter-wise MCQs and downloadable study PDFs.' },
      { q: 'Is there negative marking in Board Exam MCQ practice?', a: 'Board Exam practice displays clean +1 scoring with zero negative marking, matching actual CBSE and State Board objective paper rules.' },
      { q: 'Can I download NCERT chapter PDFs for Class 10 and Class 12?', a: 'Yes. Open your Class and Subject folder to read NCERT textbooks and notes directly inside our in-app PDF viewer or download them for offline study.' }
    ]
  },
  {
    route: '/general-knowledge',
    ogKey: 'general-knowledge',
    title: 'General Knowledge (GK) & General Studies Free MCQs & Mock Tests | MCQsPrep',
    description: 'Practice free General Knowledge (GK) and General Studies MCQs covering Indian History, Polity, Geography, Economy, Art & Culture, and General Science on MCQsPrep.',
    h1: 'General Knowledge (GK) & General Studies — Free MCQs & Quizzes',
    eyebrow: 'Competitive GK & Static GS Hub',
    intro: 'Sharpen your General Awareness across Ancient, Medieval & Modern History, Indian Polity & Constitution, Geography, Indian Economy, Art & Culture, and Everyday Science with timed quizzes and Daily 20-MCQ challenges.',
    breadcrumbs: [{ name: 'Home', path: '/' }, { name: 'General Knowledge', path: '/general-knowledge' }],
    links: [
      { href: '/custom-setup', label: 'Build Custom GK Mock Test', sub: 'Mix History, Polity, Geography & Economy' },
      { href: '/leaderboard', label: 'GK All-India Leaderboard', sub: 'Check your accuracy & national rank' },
      { href: '/flashcards', label: 'Quick Revision Flashcards', sub: 'Key articles, dates & static GK facts' },
      { href: '/', label: 'Explore All Exam Portals', sub: 'NEET-UG, JEE, Boards & GK' }
    ],
    faqs: [
      { q: 'Which GK subjects are included on MCQsPrep?', a: 'You can practice topic-wise MCQs in Indian History, Geography, Indian Polity & Constitution, Economy, Art & Culture, Environment, and General Science.' },
      { q: 'Are GK quizzes suitable for SSC, Railways, State PSC, and CUET?', a: 'Yes. Questions are curated across Easy, Medium, Hard, and Mixed tiers to match SSC, Railways, State PSC, Banking, and CUET General Test standards.' },
      { q: 'Can I track my daily GK streak?', a: 'Yes. Attempt at least 10 questions per day from any section or the Daily Quiz Challenge to keep your practice streak alive.' }
    ]
  },
  {
    route: '/neet-rank-predictor',
    ogKey: 'neet-rank-predictor',
    title: 'NEET-UG Rank Predictor & Government MBBS Cutoff Estimator (Free) | MCQsPrep',
    description: 'Free NEET-UG Marks vs Rank Predictor: estimate your expected All-India Rank (AIR), Percentile, and AIQ / State Quota Government MBBS cutoff chances instantly out of 720 marks without login.',
    h1: 'NEET-UG Rank Predictor & Government MBBS Cutoff Estimator',
    eyebrow: 'Free Instant Marks vs Rank Tool (No Login)',
    intro: 'Enter your expected NEET-UG score out of 720 and category (General, EWS, OBC, SC, ST) to estimate your expected All-India Rank (AIR), NTA Percentile, and 15% AIQ / 85% State Quota Government MBBS admission probability.',
    breadcrumbs: [{ name: 'Home', path: '/' }, { name: 'NEET-UG Rank Predictor', path: '/neet-rank-predictor' }],
    links: [
      { href: '/jee-percentile-predictor', label: 'JEE Main Percentile Predictor', sub: 'Estimate NTA Percentile & CRL Rank' },
      { href: '/neet-ug', label: 'NEET-UG Practice Suite', sub: 'Boost your score with NCERT MCQs & PYQs' },
      { href: '/live', label: 'Live Sunday NEET AITS', sub: 'Test your live All-India Rank' },
      { href: '/formulas', label: 'NEET Formula Cheat-Sheets', sub: 'Revise high-yield Physics & Chemistry formulas' }
    ],
    faqs: [
      { q: 'How accurate is the MCQsPrep NEET-UG Rank Predictor?', a: 'It uses historical NTA marks-vs-rank calibration curves across 720 marks and updates ranges by category (GEN, EWS, OBC-NCL, SC, ST) to give realistic AIQ and State Quota MBBS cutoff estimates.' },
      { q: 'Do I need to sign in or share my phone number to check my NEET rank?', a: 'No. The NEET-UG Rank Predictor is 100% free, instant, and requires zero login or phone number registration.' },
      { q: 'What score is generally safe for a Government MBBS seat under 15% AIQ?', a: 'Safe marks vary each year with paper difficulty and candidate volume, typically clustering in the top percentile brackets; use the interactive slider to test Easy, Moderate, and Tough paper scenarios.' }
    ]
  },
  {
    route: '/jee-percentile-predictor',
    ogKey: 'jee-percentile-predictor',
    title: 'JEE Main Percentile Predictor, CRL Rank & NIT/IIIT Branch Estimator | MCQsPrep',
    description: 'Free JEE Main Marks vs Percentile Predictor: check your expected NTA Percentile, CRL Rank, JEE Advanced qualification cutoff, and NIT/IIIT CSE/ECE branch chances by shift difficulty.',
    h1: 'JEE Main Percentile Predictor, CRL Rank & NIT/IIIT Estimator',
    eyebrow: 'Free Shift-Normalized NTA Predictor (No Login)',
    intro: 'Enter your expected JEE Main marks out of 300 and select your shift difficulty (Easy, Moderate, or Tough) to estimate your NTA Percentile, All-India CRL Rank, JEE Advanced cutoff status, and target NIT/IIIT branches.',
    breadcrumbs: [{ name: 'Home', path: '/' }, { name: 'JEE Percentile Predictor', path: '/jee-percentile-predictor' }],
    links: [
      { href: '/neet-rank-predictor', label: 'NEET-UG Rank Predictor', sub: 'Estimate AIR & Govt MBBS cutoffs' },
      { href: '/jee', label: 'JEE Main Practice Suite', sub: 'Practice MCQs, Numericals & CBT mocks' },
      { href: '/formulas', label: 'JEE Formula Sheets', sub: 'Physics, Chemistry & Maths quick revision' },
      { href: '/live', label: 'Live Sunday JEE AITS', sub: 'Compete nationwide in timed CBT' }
    ],
    faqs: [
      { q: 'Why does shift difficulty affect JEE Main Marks vs Percentile?', a: 'NTA normalizes raw scores within each individual shift. A score of 160 in a Tough shift typically produces a higher NTA percentile than the same raw score in an Easy shift.' },
      { q: 'Does this predictor estimate JEE Advanced qualification and NIT branches?', a: 'Yes. Along with your expected NTA Percentile and CRL Rank range, it shows category-wise JEE Advanced eligibility and indicative NIT/IIIT branch bands.' },
      { q: 'Is the JEE Main Percentile Predictor free without registration?', a: 'Yes. You can test unlimited score and shift combinations instantly without signing in.' }
    ]
  },
  {
    route: '/formulas',
    ogKey: 'formulas',
    title: 'NEET, JEE & Boards Formula Sheets & High-Yield Cheat-Sheets | MCQsPrep',
    description: 'Skim chapter-wise Physics, Chemistry, Biology & Maths formula sheets, NCERT high-yield lines, named reactions, exceptions, and mnemonics in 3 minutes before starting MCQs on MCQsPrep.',
    h1: 'NEET, JEE & Boards Formula & High-Yield Cheat-Sheets',
    eyebrow: '3-Minute Pre-Quiz Revision Hub',
    intro: 'Revise KaTeX-rendered Physics equations, Physical & Organic Chemistry named reactions, Inorganic exceptions, Mathematics identities, and NCERT Biology mnemonics right before solving chapter MCQs.',
    breadcrumbs: [{ name: 'Home', path: '/' }, { name: 'Formula Sheets', path: '/formulas' }],
    links: [
      { href: '/flashcards', label: '3D NCERT Flashcards', sub: 'Test your recall with interactive flip cards' },
      { href: '/neet-ug', label: 'NEET-UG Chapter MCQs', sub: 'Apply formulas directly in practice tests' },
      { href: '/jee', label: 'JEE Main Practice', sub: 'Solve numerical & conceptual problems' },
      { href: '/custom-setup', label: 'Custom Mock Builder', sub: 'Mix chapters into a timed test' }
    ],
    faqs: [
      { q: 'How are Formula Cheat-Sheets organized on MCQsPrep?', a: 'Cards are grouped chapter-by-chapter and tagged as Formula, Named Reaction, High-Yield NCERT Line, Mnemonic, or Important Exception for rapid 3-minute skimming.' },
      { q: 'Are mathematical and chemical equations cleanly formatted?', a: 'Yes. Every equation, integral, vector, and reaction arrow is rendered cleanly with KaTeX math typesetting for crisp readability on mobile and desktop.' }
    ]
  },
  {
    route: '/flashcards',
    ogKey: 'flashcards',
    title: 'NCERT Formula & High-Yield 3D Flashcards (NEET, JEE & Boards) | MCQsPrep',
    description: 'Revise high-yield NEET, JEE & Board formulas, chemical reactions, and NCERT lines in 5 minutes with interactive 3D flip-cards and Spaced Repetition (SRS) on MCQsPrep.',
    h1: 'NCERT Formula & High-Yield 3D Revision Flashcards',
    eyebrow: 'Active Recall & Spaced Repetition (SRS)',
    intro: 'Lock high-yield formulas, biological classifications, named reactions, and NCERT exceptions into long-term memory with 3D flip flashcards and an automated Spaced Repetition queue.',
    breadcrumbs: [{ name: 'Home', path: '/' }, { name: '3D Flashcards', path: '/flashcards' }],
    links: [
      { href: '/formulas', label: 'Chapter Formula Sheets', sub: 'Structured 3-minute chapter summaries' },
      { href: '/neet-ug', label: 'NEET-UG MCQs Practice', sub: 'Reinforce concepts with NCERT MCQs' },
      { href: '/jee', label: 'JEE Main MCQs & Numericals', sub: 'Test formula speed under exam timers' },
      { href: '/custom-setup', label: 'Custom Mock Test Builder', sub: 'Create targeted revision tests' }
    ],
    faqs: [
      { q: 'How does the Spaced Repetition (SRS) queue help exam scores?', a: 'Questions and flashcards you miss are scheduled automatically at optimal review intervals so weak concepts resurface right before you forget them.' },
      { q: 'Can I use 3D Flashcards on mobile and desktop?', a: 'Yes. Tap or click any card to flip smoothly in 3D, with full KaTeX equation and diagram support on both mobile PWA and desktop.' }
    ]
  },
  {
    route: '/live',
    ogKey: 'live',
    title: 'All-India Live Sunday CBT Mock Tests (AITS) — NEET & JEE | MCQsPrep',
    description: 'Pre-register and compete nationwide in scheduled All-India Live Sunday CBT Mock Tests (AITS) for NEET-UG and JEE Main with official All-India Rank Lists and Percentile Certificates.',
    h1: 'All-India Live Sunday CBT Mock Tests (AITS)',
    eyebrow: 'Synchronized National Test Series',
    intro: 'Pre-register for upcoming Sunday All-India Test Series (AITS) papers, attempt locked national mock exams in the official NTA CBT simulator, and unlock live All-India Ranks and shareable Percentile Certificates.',
    breadcrumbs: [{ name: 'Home', path: '/' }, { name: 'Live Sunday AITS', path: '/live' }],
    links: [
      { href: '/neet-rank-predictor', label: 'NEET-UG Rank Predictor', sub: 'Convert mock marks into expected AIR' },
      { href: '/jee-percentile-predictor', label: 'JEE Percentile Predictor', sub: 'Estimate NTA percentile & CRL rank' },
      { href: '/leaderboard', label: 'All-India Leaderboards', sub: 'View cumulative top performers' },
      { href: '/custom-setup', label: 'Custom Mock Builder', sub: 'Practice anytime on your own schedule' }
    ],
    faqs: [
      { q: 'Are Live Sunday AITS tests free to join?', a: 'Yes. Any signed-in student can pre-register and compete in All-India Live Sunday CBT Mock Tests completely free of cost.' },
      { q: 'When are Official Live Ranks and Percentile Certificates released?', a: 'Ranks, percentiles, and detailed solution reviews unlock automatically as soon as the synchronized test window closes.' }
    ]
  },
  {
    route: '/custom-setup',
    ogKey: 'custom-setup',
    title: 'Custom Mock Test Builder (20–250 MCQs) — NEET, JEE, Boards & GK | MCQsPrep',
    description: 'Create free multi-subject and multi-chapter NEET, JEE, Boards & GK custom mock tests (20 to 250 MCQs) across Easy, Medium, Hard & Mixed difficulty tiers on MCQsPrep.',
    h1: 'Custom Mock Test Builder (20 to 250 MCQs)',
    eyebrow: 'Multi-Subject & Multi-Chapter Test Generator',
    intro: 'Build personalized mock tests in seconds: choose your target exam, mix any combination of subjects and chapters, pick Easy, Medium, Hard, or Mixed difficulty, and select anywhere from 20 to 250 questions.',
    breadcrumbs: [{ name: 'Home', path: '/' }, { name: 'Custom Mock Builder', path: '/custom-setup' }],
    links: [
      { href: '/neet-ug', label: 'NEET-UG Chapter Bank', sub: 'Browse individual chapters & PYQs' },
      { href: '/jee', label: 'JEE Main Chapter Bank', sub: 'Physics, Chemistry & Maths practice' },
      { href: '/live', label: 'Live Sunday AITS', sub: 'Compete in scheduled national mocks' },
      { href: '/leaderboard', label: 'All-India Leaderboards', sub: 'Compare scores nationwide' }
    ],
    faqs: [
      { q: 'How many questions can I include in a Custom Mock Test?', a: 'You can generate any exact test size between 20 and 250 MCQs, including quick 25/45-question drills or full-length 180-question NEET mocks.' },
      { q: 'Can I mix chapters from Physics, Chemistry, and Biology in one test?', a: 'Yes. Select multiple subjects and hand-pick specific chapters with live search filtering before launching your timed test.' }
    ]
  },
  {
    route: '/leaderboard',
    ogKey: 'leaderboard',
    title: 'All-India Exam Leaderboards — NEET, JEE & GK | MCQsPrep',
    description: 'Compare your All-India rank, cumulative net score, and accuracy across NEET-UG, JEE Main, and General Knowledge with our verified 100-MCQ qualification benchmark on MCQsPrep.',
    h1: 'All-India Exam Live Leaderboards',
    eyebrow: 'Verified 100-MCQ National Rank Benchmark',
    intro: 'Track where you stand against serious aspirants across India. Our strict 100-MCQ qualification benchmark keeps rankings fair, authentic, and free from 1-question fluke scores.',
    breadcrumbs: [{ name: 'Home', path: '/' }, { name: 'All-India Leaderboards', path: '/leaderboard' }],
    links: [
      { href: '/neet-ug', label: 'Practice NEET-UG MCQs', sub: 'Complete 100+ MCQs to unlock NEET rank' },
      { href: '/jee', label: 'Practice JEE MCQs', sub: 'Complete 100+ MCQs to unlock JEE rank' },
      { href: '/general-knowledge', label: 'Practice GK MCQs', sub: 'Complete 100+ MCQs to unlock GK rank' },
      { href: '/live', label: 'Live Sunday AITS', sub: 'Compete in single-paper national tests' }
    ],
    faqs: [
      { q: 'Why do I need 100 attempted MCQs to unlock an exam leaderboard?', a: 'The 100-MCQ minimum benchmark ensures every ranked student has demonstrated consistent accuracy across a meaningful volume of questions rather than a single lucky attempt.' }
    ]
  },
  {
    route: '/about',
    ogKey: 'home',
    title: 'About MCQsPrep — Free NEET, JEE & Boards Preparation Platform',
    description: 'Learn about MCQsPrep, India’s free exam preparation platform offering NTA CBT mock tests, NCERT MCQs, PYQs, 3D flashcards, offline study, and 24/7 AI Tutor.',
    h1: 'About MCQsPrep — Empowering Every Indian Aspirant for Free',
    eyebrow: 'Mission, Quality Standards & Platform Overview',
    intro: 'MCQsPrep was built to give every NEET-UG, JEE Main, Class 9–12 Board, and GK aspirant access to premium-grade NTA CBT testing, NCERT line-by-line MCQs, diagnostic analytics, and AI doubt resolution without coaching paywalls.',
    breadcrumbs: [{ name: 'Home', path: '/' }, { name: 'About MCQsPrep', path: '/about' }],
    links: [
      { href: '/neet-ug', label: 'NEET-UG Suite', sub: 'Free Biology, Physics & Chemistry MCQs' },
      { href: '/jee', label: 'JEE Main Suite', sub: 'MCQs, Numericals & CBT Simulator' },
      { href: '/board', label: 'Class 9–12 Boards', sub: 'CBSE, ICSE & State Boards' },
      { href: '/', label: 'Return to Home', sub: 'Start practicing immediately' }
    ],
    faqs: [
      { q: 'Who maintains the question quality on MCQsPrep?', a: 'Every question goes through NCERT verification, student mistake-reporting workflows, and automated telemetry checks to keep explanations accurate and up to date.' }
    ]
  },

  // --- TOP HIGH-WEIGHTAGE SUBJECT & CHAPTER LANDING PAGES (11 PAGES) ---
  {
    route: '/neet-ug/mcqs-practice',
    ogKey: 'neet-ug',
    title: 'NEET-UG MCQs Practice — Botany, Zoology, Physics & Chemistry | MCQsPrep',
    description: 'Practice chapter-wise NEET-UG MCQs across Botany, Zoology, Physics, Organic, Physical, and Inorganic Chemistry with Easy, Medium, Hard & Mixed tiers and NCERT explanations.',
    h1: 'NEET-UG Chapter-Wise MCQs Practice (All Subjects)',
    eyebrow: 'NEET-UG › MCQs Practice',
    intro: 'Select your NEET-UG subject below to drill chapter-by-chapter NCERT MCQs, statement-based questions, match-the-column tables, and diagram problems with instant AI doubt support.',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'NEET-UG', path: '/neet-ug' },
      { name: 'MCQs Practice', path: '/neet-ug/mcqs-practice' }
    ],
    links: [
      { href: '/neet-ug/mcqs-practice/botany', label: 'Botany MCQs', sub: 'Genetics, Cell Cycle, Plant Physiology & Ecology' },
      { href: '/neet-ug/mcqs-practice/zoology', label: 'Zoology MCQs', sub: 'Human Physiology, Reproduction & Biotechnology' },
      { href: '/neet-ug/mcqs-practice/physics', label: 'Physics MCQs', sub: 'Mechanics, Electrodynamics, Optics & Modern Physics' },
      { href: '/neet-ug/mcqs-practice/organic-chemistry', label: 'Organic Chemistry MCQs', sub: 'GOC, Hydrocarbons, Aldehydes & Amines' },
      { href: '/neet-ug/mcqs-practice/physical-chemistry', label: 'Physical Chemistry MCQs', sub: 'Mole Concept, Thermodynamics, Kinetics & Solutions' },
      { href: '/neet-ug/mcqs-practice/inorganic-chemistry', label: 'Inorganic Chemistry MCQs', sub: 'Chemical Bonding, Coordination & Block Elements' }
    ],
    faqs: [
      { q: 'How many marks does Biology carry in NEET-UG?', a: 'Biology (Botany + Zoology combined) carries 360 out of 720 marks (90 questions), while Physics and Chemistry carry 180 marks (45 questions) each.' }
    ]
  },
  {
    route: '/neet-ug/mcqs-practice/botany',
    ogKey: 'neet-ug',
    title: 'NEET Botany Chapter-Wise NCERT MCQs & PYQs (Free) | MCQsPrep',
    description: 'Practice high-weightage NEET Botany NCERT MCQs covering Molecular Basis of Inheritance, Principles of Inheritance, Cell Cycle, Photosynthesis, and Plant Kingdom on MCQsPrep.',
    h1: 'NEET-UG Botany — Chapter-Wise NCERT MCQs & High-Yield Practice',
    eyebrow: 'NEET-UG › MCQs Practice › Botany',
    intro: 'Master high-weightage NEET Botany chapters including Genetics, Molecular Basis of Inheritance, Cell: The Unit of Life, Cell Cycle & Division, Photosynthesis, Plant Growth, and Morphology with line-by-line NCERT solutions.',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'NEET-UG', path: '/neet-ug' },
      { name: 'MCQs Practice', path: '/neet-ug/mcqs-practice' },
      { name: 'Botany', path: '/neet-ug/mcqs-practice/botany' }
    ],
    links: [
      { href: '/neet-ug/mcqs-practice/zoology', label: 'NEET Zoology MCQs', sub: 'Complete your 360/360 Biology preparation' },
      { href: '/neet-ug/pyqs', label: 'NEET Past Year Questions', sub: 'Previous year Botany & Biology questions' },
      { href: '/formulas', label: 'Biology Mnemonics & Cheat-Sheets', sub: 'High-yield NCERT tables & exceptions' },
      { href: '/neet-rank-predictor', label: 'NEET-UG Rank Predictor', sub: 'Check expected AIR & MBBS cutoffs' }
    ],
    faqs: [
      { q: 'Which Botany chapters have the highest weightage in NEET-UG?', a: 'Principles of Inheritance & Variation, Molecular Basis of Inheritance, Cell Cycle & Cell Division, Morphology of Flowering Plants, and Photosynthesis consistently contribute the highest question volume.' }
    ]
  },
  {
    route: '/neet-ug/mcqs-practice/zoology',
    ogKey: 'neet-ug',
    title: 'NEET Zoology Chapter-Wise NCERT MCQs & PYQs (Free) | MCQsPrep',
    description: 'Practice high-weightage NEET Zoology NCERT MCQs covering Human Reproduction, Biotechnology, Human Health & Disease, Animal Kingdom, and Human Physiology on MCQsPrep.',
    h1: 'NEET-UG Zoology — Chapter-Wise NCERT MCQs & PYQs',
    eyebrow: 'NEET-UG › MCQs Practice › Zoology',
    intro: 'Drill every high-yield NEET Zoology chapter — Biotechnology Principles & Applications, Human Reproduction, Body Fluids & Circulation, Breathing, Neural Control, Chemical Coordination, and Animal Kingdom — with instant NCERT explanations.',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'NEET-UG', path: '/neet-ug' },
      { name: 'MCQs Practice', path: '/neet-ug/mcqs-practice' },
      { name: 'Zoology', path: '/neet-ug/mcqs-practice/zoology' }
    ],
    links: [
      { href: '/neet-ug/mcqs-practice/botany', label: 'NEET Botany MCQs', sub: 'Complete Biology 360/360 mastery' },
      { href: '/neet-ug/pyqs', label: 'NEET Solved PYQs', sub: 'Year-wise NCERT tagged past questions' },
      { href: '/flashcards', label: '3D Biology Flashcards', sub: 'Rapid active recall before mocks' },
      { href: '/custom-setup', label: 'Custom Biology Mock', sub: 'Build a 90-question Biology test' }
    ],
    faqs: [
      { q: 'Which Zoology chapters are most scoring in NEET-UG?', a: 'Biotechnology (Principles & Applications), Human Reproduction, Human Health & Disease, Animal Kingdom, and Human Physiology chapters carry the highest predictable NCERT weightage.' }
    ]
  },
  {
    route: '/neet-ug/mcqs-practice/physics',
    ogKey: 'neet-ug',
    title: 'NEET Physics Chapter-Wise MCQs, Numericals & Formulas (Free) | MCQsPrep',
    description: 'Solve NEET-UG Physics MCQs with step-by-step KaTeX derivations across Electrostatics, Current Electricity, Ray Optics, Semiconductors, Modern Physics, and Mechanics on MCQsPrep.',
    h1: 'NEET-UG Physics — Chapter-Wise MCQs & Formula-Driven Practice',
    eyebrow: 'NEET-UG › MCQs Practice › Physics',
    intro: 'Overcome Physics fear with step-by-step KaTeX numerical solutions, digital rough-sheet practice, and high-weightage chapter drills covering Electrostatics, Current Electricity, Moving Charges, Ray Optics, Semiconductors, and Modern Physics.',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'NEET-UG', path: '/neet-ug' },
      { name: 'MCQs Practice', path: '/neet-ug/mcqs-practice' },
      { name: 'Physics', path: '/neet-ug/mcqs-practice/physics' }
    ],
    links: [
      { href: '/formulas', label: 'Physics Formula Cheat-Sheets', sub: 'Skim every chapter equation in 3 minutes' },
      { href: '/neet-ug/mcqs-practice/physical-chemistry', label: 'Physical Chemistry MCQs', sub: 'Strengthen numerical calculation speed' },
      { href: '/neet-ug/pyqs', label: 'NEET Physics PYQs', sub: 'Solve authentic past exam numericals' },
      { href: '/custom-setup', label: '45-Question Physics Mock', sub: 'Simulate real NEET Physics pacing' }
    ],
    faqs: [
      { q: 'Which Physics chapters are highest yield for NEET-UG?', a: 'Modern Physics (Atoms, Nuclei, Dual Nature), Semiconductor Electronics, Current Electricity, Electrostatics, Ray Optics, and Rotational Motion consistently contribute a major share of NEET Physics questions.' }
    ]
  },
  {
    route: '/neet-ug/mcqs-practice/organic-chemistry',
    ogKey: 'neet-ug',
    title: 'NEET Organic Chemistry Chapter-Wise MCQs & Named Reactions | MCQsPrep',
    description: 'Practice NEET Organic Chemistry NCERT MCQs across GOC, Hydrocarbons, Haloalkanes, Alcohols, Aldehydes, Ketones, Amines, and Biomolecules on MCQsPrep.',
    h1: 'NEET-UG Organic Chemistry — Named Reactions & NCERT MCQs',
    eyebrow: 'NEET-UG › MCQs Practice › Organic Chemistry',
    intro: 'Master GOC, Isomerism, Hydrocarbons, Haloalkanes & Haloarenes, Alcohols, Phenols & Ethers, Aldehydes, Ketones & Carboxylic Acids, Amines, and Biomolecules with crisp reaction-arrow equations and NCERT explanations.',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'NEET-UG', path: '/neet-ug' },
      { name: 'MCQs Practice', path: '/neet-ug/mcqs-practice' },
      { name: 'Organic Chemistry', path: '/neet-ug/mcqs-practice/organic-chemistry' }
    ],
    links: [
      { href: '/neet-ug/mcqs-practice/physical-chemistry', label: 'Physical Chemistry MCQs', sub: 'Thermodynamics, Kinetics & Equilibrium' },
      { href: '/neet-ug/mcqs-practice/inorganic-chemistry', label: 'Inorganic Chemistry MCQs', sub: 'Chemical Bonding & Coordination Compounds' },
      { href: '/formulas', label: 'Named Reactions Cheat-Sheets', sub: 'Revise reagents & mechanisms fast' },
      { href: '/flashcards', label: '3D Reaction Flashcards', sub: 'Active recall for NCERT conversions' }
    ],
    faqs: [
      { q: 'Are all NCERT named reactions covered in Organic Chemistry practice?', a: 'Yes. Questions systematically test Aldol, Cannizzaro, Reimer-Tiemann, Kolbe, Gabriel Phthalimide, Hofmann Bromamide, Sandmeyer, and every key NCERT reagent conversion.' }
    ]
  },
  {
    route: '/neet-ug/mcqs-practice/physical-chemistry',
    ogKey: 'neet-ug',
    title: 'NEET Physical Chemistry MCQs & Numericals (Free) | MCQsPrep',
    description: 'Practice NEET Physical Chemistry MCQs covering Mole Concept, Thermodynamics, Chemical & Ionic Equilibrium, Solutions, Electrochemistry, and Chemical Kinetics on MCQsPrep.',
    h1: 'NEET-UG Physical Chemistry — Chapter-Wise MCQs & Numericals',
    eyebrow: 'NEET-UG › MCQs Practice › Physical Chemistry',
    intro: 'Build rapid numerical accuracy across Some Basic Concepts of Chemistry, Atomic Structure, Thermodynamics, Equilibrium, Solutions, Electrochemistry, and Chemical Kinetics with step-by-step KaTeX calculations.',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'NEET-UG', path: '/neet-ug' },
      { name: 'MCQs Practice', path: '/neet-ug/mcqs-practice' },
      { name: 'Physical Chemistry', path: '/neet-ug/mcqs-practice/physical-chemistry' }
    ],
    links: [
      { href: '/formulas', label: 'Physical Chemistry Formulas', sub: 'Nernst, Raoult, Arrhenius & Gibbs equations' },
      { href: '/neet-ug/mcqs-practice/organic-chemistry', label: 'Organic Chemistry MCQs', sub: 'GOC, Named Reactions & Biomolecules' },
      { href: '/neet-ug/mcqs-practice/inorganic-chemistry', label: 'Inorganic Chemistry MCQs', sub: 'Bonding, Periodic Trends & Coordination' },
      { href: '/custom-setup', label: '45-Question Chemistry Mock', sub: 'Mix Physical, Organic & Inorganic' }
    ],
    faqs: [
      { q: 'Which Physical Chemistry chapters are most important for NEET-UG?', a: 'Electrochemistry, Chemical Kinetics, Solutions, Thermodynamics, and Equilibrium account for the bulk of Physical Chemistry questions every year.' }
    ]
  },
  {
    route: '/neet-ug/mcqs-practice/inorganic-chemistry',
    ogKey: 'neet-ug',
    title: 'NEET Inorganic Chemistry NCERT MCQs — Bonding & Coordination | MCQsPrep',
    description: 'Practice NEET Inorganic Chemistry NCERT MCQs across Chemical Bonding, Coordination Compounds, Periodic Classification, and d & f Block Elements on MCQsPrep.',
    h1: 'NEET-UG Inorganic Chemistry — NCERT Trends, Bonding & Coordination MCQs',
    eyebrow: 'NEET-UG › MCQs Practice › Inorganic Chemistry',
    intro: 'Score full marks in Inorganic Chemistry with focused NCERT trend, exception, hybridization, VSEPR, MOT, Coordination Compounds, and d/f-block element MCQs.',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'NEET-UG', path: '/neet-ug' },
      { name: 'MCQs Practice', path: '/neet-ug/mcqs-practice' },
      { name: 'Inorganic Chemistry', path: '/neet-ug/mcqs-practice/inorganic-chemistry' }
    ],
    links: [
      { href: '/neet-ug/mcqs-practice/organic-chemistry', label: 'Organic Chemistry MCQs', sub: 'GOC, Hydrocarbons & Carbonyls' },
      { href: '/neet-ug/mcqs-practice/physical-chemistry', label: 'Physical Chemistry MCQs', sub: 'Equilibrium, Solutions & Electrochemistry' },
      { href: '/flashcards', label: 'Inorganic Exceptions Flashcards', sub: 'Memorize anomalous trends fast' },
      { href: '/neet-ug/ncert-book', label: 'NCERT Chemistry PDFs', sub: 'Read NCERT lines directly in-app' }
    ],
    faqs: [
      { q: 'Which Inorganic Chemistry chapters carry maximum NEET weightage?', a: 'Chemical Bonding & Molecular Structure, Coordination Compounds, Classification of Elements & Periodicity, and d- & f-Block Elements are top-priority chapters.' }
    ]
  },
  {
    route: '/neet-ug/pyqs',
    ogKey: 'neet-ug',
    title: 'NEET-UG Previous Year Questions (PYQs) — Chapter-Wise Solved | MCQsPrep',
    description: 'Practice chapter-wise solved NEET-UG Previous Year Questions (PYQs) with detailed NCERT explanations, instant answer check, and time forensics on MCQsPrep.',
    h1: 'NEET-UG Previous Year Questions (PYQs) — Free Solved Practice',
    eyebrow: 'NEET-UG › Past Year Archive',
    intro: 'Master recurring NTA concepts and exam patterns by practicing authentic year-tagged NEET-UG & AIPMT Previous Year Questions with instant solutions and mistake tracking.',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'NEET-UG', path: '/neet-ug' },
      { name: 'PYQs', path: '/neet-ug/pyqs' }
    ],
    links: [
      { href: '/neet-ug/mcqs-practice', label: 'Chapter-Wise NEET MCQs', sub: 'Drill full NCERT chapters' },
      { href: '/neet-ug/ncert-book', label: 'NCERT Books PDF', sub: 'Verify every PYQ against NCERT text' },
      { href: '/neet-rank-predictor', label: 'NEET-UG Rank Predictor', sub: 'Estimate AIR from your mock score' },
      { href: '/live', label: 'Live Sunday AITS', sub: 'Test yourself in live national CBT' }
    ],
    faqs: [
      { q: 'How many years of NEET PYQs should I solve before the exam?', a: 'Solving the last 10–15 years of NEET-UG PYQs aligned with the current rationalized NCERT syllabus gives you clarity on high-frequency topics and NTA question framing.' }
    ]
  },
  {
    route: '/neet-ug/ncert-book',
    ogKey: 'neet-ug',
    title: 'NCERT Books PDF for NEET-UG (Class 11 & 12) — Free In-App Reader | MCQsPrep',
    description: 'Read and download Class 11 and Class 12 NCERT Biology, Physics, and Chemistry PDFs directly inside MCQsPrep for line-by-line NEET-UG preparation.',
    h1: 'NCERT Books & Study PDFs for NEET-UG (Class 11 & 12)',
    eyebrow: 'NEET-UG › NCERT Digital Library',
    intro: 'Access clean chapter-wise NCERT Biology, Chemistry, and Physics PDFs directly inside the MCQsPrep in-app reader or download them for seamless offline revision.',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'NEET-UG', path: '/neet-ug' },
      { name: 'NCERT Books', path: '/neet-ug/ncert-book' }
    ],
    links: [
      { href: '/neet-ug/mcqs-practice/botany', label: 'NCERT Botany MCQs', sub: 'Practice line-by-line after reading' },
      { href: '/neet-ug/mcqs-practice/zoology', label: 'NCERT Zoology MCQs', sub: 'Test NCERT diagram & table retention' },
      { href: '/formulas', label: 'Chapter Formula Sheets', sub: '3-minute chapter revision notes' },
      { href: '/flashcards', label: '3D NCERT Flashcards', sub: 'Active recall on NCERT lines' }
    ],
    faqs: [
      { q: 'Can I read NCERT PDFs without leaving MCQsPrep?', a: 'Yes. Tap Read PDF on any textbook or study material to open it inside our built-in viewer, or tap Download to save a copy to your device.' }
    ]
  },
  {
    route: '/board/class-10',
    ogKey: 'board',
    title: 'Class 10 Board Exam Free MCQs, NCERT PDFs & Sample Papers | MCQsPrep',
    description: 'Free Class 10 Board preparation for CBSE, ICSE, SEBA (HSLC) & State Boards. Practice chapter-wise Science, Maths & Social Science MCQs and download NCERT PDFs on MCQsPrep.',
    h1: 'Class 10 Board Exams — Free Chapter MCQs, NCERT PDFs & Papers',
    eyebrow: 'Board Exams › Class 10',
    intro: 'Score 95%+ in Class 10 Boards (CBSE, ICSE, SEBA HSLC & State Boards) with chapter-wise Science, Mathematics, Social Studies, and English MCQs plus downloadable study PDFs.',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Board Exams', path: '/board' },
      { name: 'Class 10', path: '/board/class-10' }
    ],
    links: [
      { href: '/board/class-12', label: 'Class 12 Board Portal', sub: 'CBSE, ISC, AHSEC & State Boards' },
      { href: '/board', label: 'All Board Classes (9–12)', sub: 'Switch between Class 9, 10, 11 & 12' },
      { href: '/formulas', label: 'Formula & Cheat-Sheets', sub: 'Quick Maths & Science formulas' },
      { href: '/flashcards', label: '3D Revision Flashcards', sub: 'Fast pre-exam memory drills' }
    ],
    faqs: [
      { q: 'Does Class 10 Board section include both CBSE and State Boards like SEBA?', a: 'Yes. Navigate inside Class 10 to select CBSE, ICSE, or your State Board (including SEBA Assam) with a built-in folder search bar.' }
    ]
  },
  {
    route: '/board/class-12',
    ogKey: 'board',
    title: 'Class 12 Board Exam Free MCQs, NCERT PDFs & PYQs | MCQsPrep',
    description: 'Free Class 12 Board preparation for CBSE, ISC, AHSEC (HS 2nd Year) & State Boards. Practice Physics, Chemistry, Biology & Maths MCQs and NCERT books on MCQsPrep.',
    h1: 'Class 12 Board Exams — Free MCQs, NCERT PDFs & Sample Papers',
    eyebrow: 'Board Exams › Class 12',
    intro: 'Prepare simultaneously for Class 12 Boards (CBSE, ISC, AHSEC HS 2nd Year & State Boards) and entrance exams with NCERT-aligned Physics, Chemistry, Biology, and Mathematics MCQs, formula sheets, and PYQs.',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Board Exams', path: '/board' },
      { name: 'Class 12', path: '/board/class-12' }
    ],
    links: [
      { href: '/neet-ug', label: 'NEET-UG Suite', sub: 'Integrated Class 12 Biology, Physics & Chem' },
      { href: '/jee', label: 'JEE Main Suite', sub: 'Integrated Class 12 PCM & Numericals' },
      { href: '/formulas', label: 'Class 12 Formula Cheat-Sheets', sub: 'Board & entrance formula bank' },
      { href: '/board/class-10', label: 'Class 10 Board Portal', sub: 'Browse Class 10 study resources' }
    ],
    faqs: [
      { q: 'Can Class 12 students use MCQsPrep for both Boards and NEET/JEE?', a: 'Yes. Because our question bank is NCERT-aligned, practicing Class 12 Physics, Chemistry, Biology, and Maths strengthens both board objective sections and competitive entrance scores.' }
    ]
  }
];

function buildRouteJsonLd(item, siteOrigin) {
  const canonicalUrl = item.route === '/' ? `${siteOrigin}/` : `${siteOrigin}${item.route}`;
  const ogImageUrl = `${siteOrigin}/og/${item.ogKey || 'home'}.png`;

  const graph = [
    {
      '@type': 'WebSite',
      '@id': `${siteOrigin}/#website`,
      name: 'MCQsPrep',
      alternateName: ['MCQs Prep', 'mcqsprep', 'MCQsPrep India'],
      url: `${siteOrigin}/`
    },
    {
      '@type': 'EducationalOrganization',
      '@id': `${siteOrigin}/#organization`,
      name: 'MCQsPrep',
      url: `${siteOrigin}/`,
      logo: {
        '@type': 'ImageObject',
        url: `${siteOrigin}/icon-512.png`,
        width: 512,
        height: 512
      },
      description: 'India’s free exam preparation platform for NEET-UG, JEE Main, Class 9–12 Boards, and General Knowledge offering NCERT line-by-line MCQs, NTA CBT mocks, PYQs, formula sheets, 3D flashcards, and diagnostic analytics.'
    },
    {
      '@type': 'WebApplication',
      '@id': `${canonicalUrl}#webapp`,
      name: item.h1,
      url: canonicalUrl,
      image: ogImageUrl,
      description: item.description,
      applicationCategory: 'EducationalApplication',
      operatingSystem: 'All',
      inLanguage: 'en-IN',
      isAccessibleForFree: true,
      publisher: { '@id': `${siteOrigin}/#organization` },
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'INR'
      }
    },
    {
      '@type': 'BreadcrumbList',
      '@id': `${canonicalUrl}#breadcrumb`,
      itemListElement: (item.breadcrumbs || [{ name: 'Home', path: '/' }]).map((b, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: b.name,
        item: b.path === '/' ? `${siteOrigin}/` : `${siteOrigin}${b.path}`
      }))
    }
  ];

  if (Array.isArray(item.faqs) && item.faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${canonicalUrl}#faq`,
      mainEntity: item.faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: f.a
        }
      }))
    });
  }

  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2);
}

function buildStaticSsgBodyHtml(item) {
  const crumbsHtml = (item.breadcrumbs || []).map((b, idx, arr) => {
    const isLast = idx === arr.length - 1;
    const sep = idx > 0 ? '<span style="color:var(--text-muted-soft,#64748b);margin:0 6px;">›</span>' : '';
    if (isLast) {
      return `${sep}<span aria-current="page" style="color:var(--accent-primary,#fdb813);font-weight:700;">${escHtml(b.name)}</span>`;
    }
    return `${sep}<a href="${escHtml(b.path)}" onclick="if(window.McqsRouter){event.preventDefault();window.McqsRouter.navigate('${escHtml(b.path)}');}" style="color:var(--text-secondary,#94a3b8);text-decoration:none;font-weight:600;">${escHtml(b.name)}</a>`;
  }).join('');

  const linksHtml = (item.links || []).map((l) => `
    <a href="${escHtml(l.href)}" onclick="if(window.McqsRouter){event.preventDefault();window.McqsRouter.navigate('${escHtml(l.href)}');}" style="display:block;padding:14px 16px;border-radius:12px;border:1px solid var(--border-subtle,rgba(148,163,184,0.18));background:var(--bg-elevated,#141c2e);color:var(--text-primary,#f8fafc);text-decoration:none;">
      <div style="font-weight:800;font-size:14.5px;margin-bottom:3px;">${escHtml(l.label)} &rarr;</div>
      <div style="font-size:12px;color:var(--text-secondary,#94a3b8);line-height:1.45;">${escHtml(l.sub || '')}</div>
    </a>
  `).join('');

  const faqsHtml = Array.isArray(item.faqs) && item.faqs.length > 0 ? `
    <section aria-label="Frequently Asked Questions" style="margin-top:24px;padding-top:18px;border-top:1px solid var(--border-subtle,rgba(148,163,184,0.18));">
      <h2 style="margin:0 0 12px 0;font-size:17px;font-weight:800;color:var(--text-primary,#f8fafc);">Frequently Asked Questions</h2>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${item.faqs.map((f) => `
          <details style="background:var(--bg-elevated,#141c2e);border:1px solid var(--border-subtle,rgba(148,163,184,0.18));border-radius:10px;padding:11px 14px;">
            <summary style="cursor:pointer;font-weight:700;font-size:13.5px;color:var(--text-primary,#f8fafc);">${escHtml(f.q)}</summary>
            <p style="margin:8px 0 0 0;font-size:13px;line-height:1.6;color:var(--text-secondary,#94a3b8);">${escHtml(f.a)}</p>
          </details>
        `).join('')}
      </div>
    </section>
  ` : '';

  return `<article class="card mcqs-ssg-snapshot" data-ssg-route="${escHtml(item.route)}" style="padding:24px;margin:12px 0;border-radius:12px;">
    <nav aria-label="Breadcrumb" style="font-size:12px;margin-bottom:12px;">${crumbsHtml}</nav>
    <div style="display:inline-block;font-size:11px;font-weight:800;letter-spacing:0.5px;text-transform:uppercase;color:var(--accent-primary,#fdb813);margin-bottom:8px;">${escHtml(item.eyebrow || 'MCQsPrep')}</div>
    <h1 style="margin:0 0 10px 0;font-size:clamp(22px,2.8vw,32px);line-height:1.2;font-weight:900;color:var(--text-primary,#f8fafc);">${escHtml(item.h1)}</h1>
    <p style="margin:0 0 20px 0;font-size:14.5px;line-height:1.65;color:var(--text-secondary,#94a3b8);max-width:78ch;">${escHtml(item.intro)}</p>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;">${linksHtml}</div>
    ${faqsHtml}
  </article>`;
}

function applyRouteMetadataToHtml(baseHtml, item, siteOrigin) {
  const canonicalUrl = item.route === '/' ? `${siteOrigin}/` : `${siteOrigin}${item.route}`;
  const ogImageUrl = `${siteOrigin}/og/${item.ogKey || 'home'}.png`;
  const jsonLdStr = buildRouteJsonLd(item, siteOrigin);
  const ssgBody = buildStaticSsgBodyHtml(item);

  let out = baseHtml;

  // Stamp route on <html> so 0ms client SEO script preserves exact pre-rendered metadata
  out = out.replace(
    /<html\b([^>]*)>/i,
    (m, attrs) => `<html${attrs.replace(/\sdata-ssg-route="[^"]*"/g, '')} data-ssg-route="${escHtml(item.route)}">`
  );

  // Title, Description & Canonical
  out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escHtml(item.title)}</title>`);
  out = out.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escHtml(item.description)}">`
  );
  out = out.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${escHtml(canonicalUrl)}">`
  );

  // OpenGraph & Twitter Social Preview Tags
  out = out.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escHtml(item.title)}">`
  );
  out = out.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escHtml(item.description)}">`
  );
  out = out.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${escHtml(canonicalUrl)}">`
  );
  out = out.replace(
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image" content="${escHtml(ogImageUrl)}">`
  );
  out = out.replace(
    /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image:alt" content="${escHtml(item.title)}">`
  );
  out = out.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${escHtml(item.title)}">`
  );
  out = out.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${escHtml(item.description)}">`
  );
  out = out.replace(
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:image" content="${escHtml(ogImageUrl)}">`
  );

  // Replace JSON-LD structured data block
  out = out.replace(
    /<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/i,
    `<script type="application/ld+json">\n${jsonLdStr}\n    </script>`
  );

  // Inject visible pre-rendered HTML snapshot directly inside #dynamic-content
  out = out.replace(
    /<div\s+class="main-content"\s+id="dynamic-content"><\/div>/i,
    `<div class="main-content" id="dynamic-content">${ssgBody}</div>`
  );

  return out;
}

export async function runSeoPrerender({ distDir, baseHtml, siteOrigin = DEFAULT_ORIGIN }) {
  const ogDir = path.join(distDir, 'og');
  fs.mkdirSync(ogDir, { recursive: true });

  // 1. Render all 12 crisp 1200x630 PNG social preview cards
  let ogCount = 0;
  for (const [key, cardSpec] of Object.entries(OG_CARDS)) {
    const svgStr = buildOgSvg(cardSpec);
    const resvg = new Resvg(svgStr, {
      fitTo: { mode: 'width', value: 1200 },
      font: {
        loadSystemFonts: true,
        defaultFontFamily: 'DejaVu Sans'
      }
    });
    const pngData = resvg.render().asPng();
    fs.writeFileSync(path.join(ogDir, `${key}.png`), pngData);
    ogCount++;
  }

  // 2. Emit 24 static pre-rendered HTML pages (Firebase Hosting cleanUrls: true compatible)
  let pageCount = 0;
  for (const routeItem of SSG_ROUTES) {
    const renderedHtml = applyRouteMetadataToHtml(baseHtml, routeItem, siteOrigin);
    let outFile;
    if (routeItem.route === '/') {
      outFile = path.join(distDir, 'index.html');
    } else {
      const cleanRel = routeItem.route.replace(/^\/+/, '').replace(/\/+$/, '');
      outFile = path.join(distDir, `${cleanRel}.html`);
    }
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, renderedHtml, 'utf8');
    pageCount++;
  }

  console.log(`   SSG Pre-Rendered: ${pageCount} static SEO HTML pages`);
  console.log(`   Social OG Cards : ${ogCount} high-res 1200x630 PNG cards in /og/`);
  return { pageCount, ogCount };
}

export { SSG_ROUTES, OG_CARDS };