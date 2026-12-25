// ==========================================
// 25. MCQsPrep OFFICIAL EXAM BLUEPRINT MANAGER & COMPLETENESS MATRIX
//     Institute-Grade Milestone A1 (Lazy-loaded strictly inside Admin — 0 KB for Students)
// ==========================================
(function initMcqsAdminBlueprintV1() {
    if (window.McqsAdminBlueprint && window.McqsAdminBlueprint.__version === 'A1.1.0') return;

    const QUOTA_STORE_KEY = 'mcqsprep_blueprint_quotas_v1';
    const DEFAULT_QUOTAS = { easy: 20, medium: 20, hard: 15, mixed: 15, pyq: 10, formula: 3, flashcard: 5, pdf: 1 };

    // Official NTA NEET-UG, JEE Main, CBSE Class 9-12 & GK Blueprints
    // Format: [Chapter Title, Priority Tier ('A'|'B'|'C'), Weightage Note, isRationalizedDeleted]
    const BLUEPRINTS = {
        'NEET-UG': {
            label: 'NTA NEET-UG (Complete 2026 Blueprint)',
            defaultRoot: 'NEET-UG',
            defaultWrapper: 'MCQs Practice',
            subjects: {
                'Botany': [
                    ['The Living World', 'C', '1 Q/yr', false],
                    ['Biological Classification', 'B', '2-3 Qs/yr', false],
                    ['Plant Kingdom', 'B', '2-3 Qs/yr', false],
                    ['Morphology of Flowering Plants', 'B', '2-3 Qs/yr', false],
                    ['Anatomy of Flowering Plants', 'B', '2 Qs/yr', false],
                    ['Cell: The Unit of Life', 'A', '3-4 Qs/yr', false],
                    ['Cell Cycle and Cell Division', 'A', '3-4 Qs/yr', false],
                    ['Photosynthesis in Higher Plants', 'A', '3 Qs/yr', false],
                    ['Respiration in Plants', 'B', '2 Qs/yr', false],
                    ['Plant Growth and Development', 'A', '3 Qs/yr', false],
                    ['Sexual Reproduction in Flowering Plants', 'A', '3-4 Qs/yr', false],
                    ['Principles of Inheritance and Variation', 'A', '4-5 Qs/yr', false],
                    ['Molecular Basis of Inheritance', 'A', '5-6 Qs/yr', false],
                    ['Microbes in Human Welfare', 'B', '2 Qs/yr', false],
                    ['Organisms and Populations', 'B', '2-3 Qs/yr', false],
                    ['Ecosystem', 'B', '2-3 Qs/yr', false],
                    ['Biodiversity and Conservation', 'B', '2-3 Qs/yr', false],
                    ['Transport in Plants', 'C', 'Deleted NTA', true],
                    ['Mineral Nutrition', 'C', 'Deleted NTA', true],
                    ['Reproduction in Organisms', 'C', 'Deleted NTA', true],
                    ['Strategies for Enhancement in Food Production', 'C', 'Deleted NTA', true],
                    ['Environmental Issues', 'C', 'Deleted NTA', true]
                ],
                'Zoology': [
                    ['Animal Kingdom', 'A', '3-4 Qs/yr', false],
                    ['Structural Organisation in Animals', 'B', '2-3 Qs/yr', false],
                    ['Biomolecules', 'A', '3-4 Qs/yr', false],
                    ['Breathing and Exchange of Gases', 'B', '2 Qs/yr', false],
                    ['Body Fluids and Circulation', 'A', '2-3 Qs/yr', false],
                    ['Excretory Products and Their Elimination', 'B', '2 Qs/yr', false],
                    ['Locomotion and Movement', 'B', '2-3 Qs/yr', false],
                    ['Neural Control and Coordination', 'B', '2 Qs/yr', false],
                    ['Chemical Coordination and Integration', 'A', '2-3 Qs/yr', false],
                    ['Human Reproduction', 'A', '3-4 Qs/yr', false],
                    ['Reproductive Health', 'B', '2 Qs/yr', false],
                    ['Evolution', 'B', '2-3 Qs/yr', false],
                    ['Human Health and Disease', 'A', '3-4 Qs/yr', false],
                    ['Biotechnology: Principles and Processes', 'A', '4-5 Qs/yr', false],
                    ['Biotechnology and Its Applications', 'A', '3-4 Qs/yr', false],
                    ['Digestion and Absorption', 'C', 'Deleted NTA', true]
                ],
                'Physics': [
                    ['Units and Measurements', 'A', '2-3 Qs/yr', false],
                    ['Motion in a Straight Line', 'B', '1-2 Qs/yr', false],
                    ['Motion in a Plane', 'B', '1-2 Qs/yr', false],
                    ['Laws of Motion', 'A', '2-3 Qs/yr', false],
                    ['Work, Energy and Power', 'B', '2 Qs/yr', false],
                    ['System of Particles and Rotational Motion', 'A', '2-3 Qs/yr', false],
                    ['Gravitation', 'B', '2 Qs/yr', false],
                    ['Mechanical Properties of Solids', 'C', '1 Q/yr', false],
                    ['Mechanical Properties of Fluids', 'B', '1-2 Qs/yr', false],
                    ['Thermal Properties of Matter', 'B', '1-2 Qs/yr', false],
                    ['Thermodynamics', 'A', '2-3 Qs/yr', false],
                    ['Kinetic Theory', 'B', '1-2 Qs/yr', false],
                    ['Oscillations', 'B', '1-2 Qs/yr', false],
                    ['Waves', 'B', '1-2 Qs/yr', false],
                    ['Electric Charges and Fields', 'A', '2 Qs/yr', false],
                    ['Electrostatic Potential and Capacitance', 'A', '2-3 Qs/yr', false],
                    ['Current Electricity', 'A', '3-4 Qs/yr', false],
                    ['Moving Charges and Magnetism', 'A', '2-3 Qs/yr', false],
                    ['Magnetism and Matter', 'C', '1 Q/yr', false],
                    ['Electromagnetic Induction', 'B', '1-2 Qs/yr', false],
                    ['Alternating Current', 'B', '2 Qs/yr', false],
                    ['Electromagnetic Waves', 'C', '1 Q/yr', false],
                    ['Ray Optics and Optical Instruments', 'A', '2-3 Qs/yr', false],
                    ['Wave Optics', 'B', '2 Qs/yr', false],
                    ['Dual Nature of Radiation and Matter', 'A', '2 Qs/yr', false],
                    ['Atoms', 'B', '1-2 Qs/yr', false],
                    ['Nuclei', 'B', '1-2 Qs/yr', false],
                    ['Semiconductor Electronics', 'A', '3 Qs/yr', false]
                ],
                'Physical Chemistry': [
                    ['Some Basic Concepts of Chemistry', 'B', '1-2 Qs/yr', false],
                    ['Structure of Atom', 'B', '2 Qs/yr', false],
                    ['Chemical Thermodynamics', 'A', '2-3 Qs/yr', false],
                    ['Equilibrium', 'A', '2-3 Qs/yr', false],
                    ['Redox Reactions', 'C', '1 Q/yr', false],
                    ['Solutions', 'A', '2 Qs/yr', false],
                    ['Electrochemistry', 'A', '2-3 Qs/yr', false],
                    ['Chemical Kinetics', 'A', '2 Qs/yr', false],
                    ['States of Matter', 'C', 'Deleted NTA', true],
                    ['The Solid State', 'C', 'Deleted NTA', true],
                    ['Surface Chemistry', 'C', 'Deleted NTA', true]
                ],
                'Inorganic Chemistry': [
                    ['Classification of Elements and Periodicity', 'B', '1-2 Qs/yr', false],
                    ['Chemical Bonding and Molecular Structure', 'A', '3-4 Qs/yr', false],
                    ['The p-Block Elements', 'A', '3 Qs/yr', false],
                    ['The d- and f-Block Elements', 'A', '2-3 Qs/yr', false],
                    ['Coordination Compounds', 'A', '3 Qs/yr', false],
                    ['Hydrogen', 'C', 'Deleted NTA', true],
                    ['The s-Block Elements', 'C', 'Deleted NTA', true],
                    ['Metallurgy (Isolation of Elements)', 'C', 'Deleted NTA', true],
                    ['Environmental Chemistry', 'C', 'Deleted NTA', true]
                ],
                'Organic Chemistry': [
                    ['Organic Chemistry: Basic Principles & Techniques (GOC)', 'A', '3-4 Qs/yr', false],
                    ['Hydrocarbons', 'A', '2-3 Qs/yr', false],
                    ['Haloalkanes and Haloarenes', 'B', '2 Qs/yr', false],
                    ['Alcohols, Phenols and Ethers', 'A', '2-3 Qs/yr', false],
                    ['Aldehydes, Ketones and Carboxylic Acids', 'A', '3 Qs/yr', false],
                    ['Amines', 'B', '2 Qs/yr', false],
                    ['Biomolecules (Chemistry)', 'B', '1-2 Qs/yr', false],
                    ['Principles Related to Practical Chemistry', 'B', '1-2 Qs/yr', false],
                    ['Polymers', 'C', 'Deleted NTA', true],
                    ['Chemistry in Everyday Life', 'C', 'Deleted NTA', true]
                ]
            }
        },
        'JEE': {
            label: 'NTA JEE Main (Complete 2026 Blueprint)',
            defaultRoot: 'JEE',
            defaultWrapper: 'MCQs Practice',
            subjects: {
                'Physics': [
                    ['Units and Measurements', 'A', '1-2 Qs/shift', false],
                    ['Kinematics', 'B', '1-2 Qs/shift', false],
                    ['Laws of Motion', 'B', '1 Q/shift', false],
                    ['Work, Energy and Power', 'B', '1 Q/shift', false],
                    ['Rotational Motion', 'A', '1-2 Qs/shift', false],
                    ['Gravitation', 'A', '1-2 Qs/shift', false],
                    ['Properties of Solids and Liquids', 'B', '1-2 Qs/shift', false],
                    ['Thermodynamics & KTG', 'A', '2-3 Qs/shift', false],
                    ['Oscillations and Waves', 'B', '1-2 Qs/shift', false],
                    ['Electrostatics', 'A', '2 Qs/shift', false],
                    ['Current Electricity', 'A', '2-3 Qs/shift', false],
                    ['Magnetic Effects of Current and Magnetism', 'A', '2 Qs/shift', false],
                    ['Electromagnetic Induction and AC', 'A', '1-2 Qs/shift', false],
                    ['Electromagnetic Waves', 'B', '1 Q/shift', false],
                    ['Optics (Ray & Wave)', 'A', '2 Qs/shift', false],
                    ['Dual Nature, Atoms & Nuclei', 'A', '2-3 Qs/shift', false],
                    ['Electronic Devices (Semiconductors)', 'A', '1-2 Qs/shift', false],
                    ['Experimental Skills (Physics)', 'B', '1 Q/shift', false],
                    ['Communication Systems', 'C', 'Deleted NTA', true]
                ],
                'Physical Chemistry': [
                    ['Some Basic Concepts in Chemistry', 'B', '1 Q/shift', false],
                    ['Atomic Structure', 'A', '1-2 Qs/shift', false],
                    ['Chemical Thermodynamics', 'A', '1-2 Qs/shift', false],
                    ['Solutions', 'A', '1-2 Qs/shift', false],
                    ['Equilibrium', 'B', '1 Q/shift', false],
                    ['Redox Reactions and Electrochemistry', 'A', '1-2 Qs/shift', false],
                    ['Chemical Kinetics', 'A', '1-2 Qs/shift', false],
                    ['States of Matter', 'C', 'Deleted NTA', true],
                    ['Solid State', 'C', 'Deleted NTA', true],
                    ['Surface Chemistry', 'C', 'Deleted NTA', true]
                ],
                'Inorganic Chemistry': [
                    ['Classification of Elements and Periodicity', 'B', '1 Q/shift', false],
                    ['Chemical Bonding and Molecular Structure', 'A', '2 Qs/shift', false],
                    ['p-Block Elements', 'B', '1-2 Qs/shift', false],
                    ['d- and f-Block Elements', 'A', '1-2 Qs/shift', false],
                    ['Coordination Compounds', 'A', '2-3 Qs/shift', false],
                    ['Hydrogen & s-Block Elements', 'C', 'Deleted NTA', true],
                    ['Metallurgy', 'C', 'Deleted NTA', true]
                ],
                'Organic Chemistry': [
                    ['Purification and Characterisation of Organic Compounds', 'B', '1 Q/shift', false],
                    ['Some Basic Principles of Organic Chemistry (GOC)', 'A', '2 Qs/shift', false],
                    ['Hydrocarbons', 'A', '1-2 Qs/shift', false],
                    ['Organic Compounds Containing Halogens', 'B', '1 Q/shift', false],
                    ['Alcohols, Phenols and Ethers', 'A', '1-2 Qs/shift', false],
                    ['Aldehydes, Ketones and Carboxylic Acids', 'A', '2 Qs/shift', false],
                    ['Organic Compounds Containing Nitrogen (Amines)', 'B', '1 Q/shift', false],
                    ['Biomolecules', 'A', '1-2 Qs/shift', false],
                    ['Practical Organic Chemistry', 'B', '1 Q/shift', false],
                    ['Polymers & Chemistry in Everyday Life', 'C', 'Deleted NTA', true]
                ],
                'Mathematics': [
                    ['Sets, Relations and Functions', 'A', '2 Qs/shift', false],
                    ['Complex Numbers and Quadratic Equations', 'A', '2 Qs/shift', false],
                    ['Matrices and Determinants', 'A', '2-3 Qs/shift', false],
                    ['Permutations and Combinations', 'B', '1-2 Qs/shift', false],
                    ['Binomial Theorem', 'A', '1-2 Qs/shift', false],
                    ['Sequence and Series', 'A', '2 Qs/shift', false],
                    ['Limit, Continuity and Differentiability', 'A', '2-3 Qs/shift', false],
                    ['Integral Calculus', 'A', '2-3 Qs/shift', false],
                    ['Differential Equations', 'A', '1-2 Qs/shift', false],
                    ['Coordinate Geometry (Lines & Circles)', 'A', '2 Qs/shift', false],
                    ['Conic Sections', 'B', '1-2 Qs/shift', false],
                    ['Three Dimensional Geometry', 'A', '2-3 Qs/shift', false],
                    ['Vector Algebra', 'A', '2 Qs/shift', false],
                    ['Statistics and Probability', 'A', '2 Qs/shift', false],
                    ['Trigonometry', 'B', '1 Q/shift', false],
                    ['Mathematical Reasoning', 'C', 'Deleted NTA', true],
                    ['Mathematical Induction', 'C', 'Deleted NTA', true]
                ]
            }
        },
        'BOARD_10': {
            label: 'CBSE Class 10 Boards Blueprint',
            defaultRoot: 'Board',
            defaultWrapper: 'Class 10',
            subjects: {
                'Science': [
                    ['Chemical Reactions and Equations', 'A', 'High Yield', false],
                    ['Acids, Bases and Salts', 'A', 'High Yield', false],
                    ['Metals and Non-metals', 'A', 'High Yield', false],
                    ['Carbon and its Compounds', 'A', 'High Yield', false],
                    ['Life Processes', 'A', 'High Yield', false],
                    ['Control and Coordination', 'B', 'Med Yield', false],
                    ['How do Organisms Reproduce?', 'A', 'High Yield', false],
                    ['Heredity', 'B', 'Med Yield', false],
                    ['Light: Reflection and Refraction', 'A', 'High Yield', false],
                    ['The Human Eye and the Colourful World', 'B', 'Med Yield', false],
                    ['Electricity', 'A', 'High Yield', false],
                    ['Magnetic Effects of Electric Current', 'B', 'Med Yield', false],
                    ['Our Environment', 'C', 'Scoring', false]
                ],
                'Mathematics': [
                    ['Real Numbers', 'B', 'Scoring', false],
                    ['Polynomials', 'B', 'Scoring', false],
                    ['Pair of Linear Equations in Two Variables', 'A', 'High Yield', false],
                    ['Quadratic Equations', 'A', 'High Yield', false],
                    ['Arithmetic Progressions', 'A', 'High Yield', false],
                    ['Triangles', 'A', 'High Yield', false],
                    ['Coordinate Geometry', 'B', 'Med Yield', false],
                    ['Introduction to Trigonometry', 'A', 'High Yield', false],
                    ['Applications of Trigonometry', 'B', 'Med Yield', false],
                    ['Circles', 'A', 'High Yield', false],
                    ['Areas Related to Circles', 'B', 'Med Yield', false],
                    ['Surface Areas and Volumes', 'A', 'High Yield', false],
                    ['Statistics', 'A', 'Scoring', false],
                    ['Probability', 'B', 'Scoring', false]
                ]
            }
        },
        'BOARD_12': {
            label: 'CBSE Class 12 Boards Blueprint',
            defaultRoot: 'Board',
            defaultWrapper: 'Class 12',
            subjects: {
                'Physics': [
                    ['Electric Charges and Fields', 'A', 'High Yield', false],
                    ['Electrostatic Potential and Capacitance', 'A', 'High Yield', false],
                    ['Current Electricity', 'A', 'High Yield', false],
                    ['Moving Charges and Magnetism', 'A', 'High Yield', false],
                    ['Magnetism and Matter', 'C', 'Low Yield', false],
                    ['Electromagnetic Induction', 'B', 'Med Yield', false],
                    ['Alternating Current', 'A', 'High Yield', false],
                    ['Electromagnetic Waves', 'C', 'Scoring', false],
                    ['Ray Optics and Optical Instruments', 'A', 'High Yield', false],
                    ['Wave Optics', 'A', 'High Yield', false],
                    ['Dual Nature of Radiation and Matter', 'B', 'Scoring', false],
                    ['Atoms', 'B', 'Scoring', false],
                    ['Nuclei', 'B', 'Scoring', false],
                    ['Semiconductor Electronics', 'A', 'High Yield', false]
                ],
                'Chemistry': [
                    ['Solutions', 'A', 'High Yield', false],
                    ['Electrochemistry', 'A', 'High Yield', false],
                    ['Chemical Kinetics', 'A', 'High Yield', false],
                    ['The d- and f-Block Elements', 'A', 'High Yield', false],
                    ['Coordination Compounds', 'A', 'High Yield', false],
                    ['Haloalkanes and Haloarenes', 'B', 'Med Yield', false],
                    ['Alcohols, Phenols and Ethers', 'A', 'High Yield', false],
                    ['Aldehydes, Ketones and Carboxylic Acids', 'A', 'High Yield', false],
                    ['Amines', 'B', 'Med Yield', false],
                    ['Biomolecules', 'B', 'Scoring', false]
                ],
                'Biology': [
                    ['Sexual Reproduction in Flowering Plants', 'A', 'High Yield', false],
                    ['Human Reproduction', 'A', 'High Yield', false],
                    ['Reproductive Health', 'B', 'Scoring', false],
                    ['Principles of Inheritance and Variation', 'A', 'High Yield', false],
                    ['Molecular Basis of Inheritance', 'A', 'High Yield', false],
                    ['Evolution', 'B', 'Med Yield', false],
                    ['Human Health and Disease', 'A', 'High Yield', false],
                    ['Microbes in Human Welfare', 'B', 'Scoring', false],
                    ['Biotechnology: Principles and Processes', 'A', 'High Yield', false],
                    ['Biotechnology and Its Applications', 'A', 'High Yield', false],
                    ['Organisms and Populations', 'B', 'Med Yield', false],
                    ['Ecosystem', 'B', 'Med Yield', false],
                    ['Biodiversity and Conservation', 'B', 'Scoring', false]
                ],
                'Mathematics': [
                    ['Relations and Functions', 'B', 'Med Yield', false],
                    ['Inverse Trigonometric Functions', 'C', 'Scoring', false],
                    ['Matrices', 'A', 'Scoring', false],
                    ['Determinants', 'A', 'High Yield', false],
                    ['Continuity and Differentiability', 'A', 'High Yield', false],
                    ['Application of Derivatives', 'A', 'High Yield', false],
                    ['Integrals', 'A', 'High Yield', false],
                    ['Application of Integrals', 'B', 'Med Yield', false],
                    ['Differential Equations', 'A', 'High Yield', false],
                    ['Vector Algebra', 'A', 'Scoring', false],
                    ['Three Dimensional Geometry', 'A', 'High Yield', false],
                    ['Linear Programming', 'B', 'Scoring', false],
                    ['Probability', 'A', 'High Yield', false]
                ]
            }
        },
        'GK': {
            label: 'General Knowledge & Competitive GS Blueprint',
            defaultRoot: 'General Knowledge',
            defaultWrapper: '',
            subjects: {
                'Core GS': [
                    ['Indian Polity & Constitution', 'A', 'High Yield', false],
                    ['Modern Indian History', 'A', 'High Yield', false],
                    ['Ancient & Medieval History', 'B', 'Med Yield', false],
                    ['Indian & World Geography', 'A', 'High Yield', false],
                    ['Indian Economy', 'A', 'High Yield', false],
                    ['General Science (Phy, Chem, Bio)', 'A', 'High Yield', false],
                    ['Art, Culture & Heritage', 'B', 'Med Yield', false],
                    ['Environment & Ecology', 'B', 'Med Yield', false],
                    ['Science, Space & Defence Tech', 'B', 'Med Yield', false],
                    ['Static GK, Books & Awards', 'A', 'Scoring', false],
                    ['Current Affairs & National Events', 'A', 'High Yield', false]
                ]
            }
        }
    };

    const _st = {
        blueprintKey: 'NEET-UG',
        subjectFilter: 'ALL',
        statusFilter: 'all', // 'all' | 'missing' | 'incomplete' | 'ready' | 'rationalized'
        search: '',
        includeDeletedOnDeploy: false,
        addDiffTiersOnDeploy: true,
        autoPriorityOnDeploy: true,
        quotas: _loadQuotas(),
        rows: [],
        pdfDocsCache: null,
        pdfFetchedAt: 0,
        fcCache: null,
        fcFetchedAt: 0
    };

    function _loadQuotas() {
        try {
            const raw = JSON.parse(localStorage.getItem(QUOTA_STORE_KEY) || 'null');
            if (raw && typeof raw === 'object') return { ...DEFAULT_QUOTAS, ...raw };
        } catch (e) {}
        return { ...DEFAULT_QUOTAS };
    }

    function _esc(s) {
        if (typeof window.escapeHtml === 'function') return window.escapeHtml(s);
        return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _cleanKey(s) {
        return String(s || '')
            .replace(/^\d+\.\s*/, '')
            .toLowerCase()
            .replace(/&/g, ' and ')
            .replace(/[^a-z0-9]+/g, ' ')
            .trim();
    }

    function _injectCss() {
        if (document.getElementById('mcqs-admin-blueprint-css')) return;
        const st = document.createElement('style');
        st.id = 'mcqs-admin-blueprint-css';
        st.textContent = `
            .bp-card {
                background: linear-gradient(155deg, rgba(20, 26, 42, 0.96), rgba(11, 15, 25, 0.99));
                border: 1px solid rgba(148, 163, 184, 0.17);
                border-radius: 15px;
                padding: 16px 18px;
                margin-bottom: 14px;
                box-shadow: 0 10px 28px rgba(0, 0, 0, 0.42);
                box-sizing: border-box;
            }
            .bp-progress-rail {
                width: 100%; height: 11px; background: #161f33; border-radius: 999px;
                overflow: hidden; border: 1px solid rgba(255,255,255,0.08);
            }
            .bp-progress-fill {
                height: 100%; border-radius: 999px;
                background: linear-gradient(90deg, #fdb813, #10b981, #38bdf8);
                transition: width 0.35s ease;
            }
            .bp-subj-grid {
                display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 9px; margin-top: 12px;
            }
            .bp-subj-tile {
                background: #0b101d; border: 1px solid #24304a; border-radius: 11px;
                padding: 10px 12px; cursor: pointer; transition: 0.14s ease;
            }
            .bp-subj-tile:hover, .bp-subj-tile.active {
                border-color: #fdb813; background: rgba(253,184,19,0.08);
            }
            .bp-quota-pill {
                display: inline-flex; align-items: center; justify-content: center;
                padding: 2px 7px; border-radius: 7px; font-size: 10.5px; font-weight: 800;
                white-space: nowrap; font-variant-numeric: tabular-nums;
            }
            .bp-q-zero { background: rgba(239,68,68,0.16); color: #f87171; border: 1px solid rgba(239,68,68,0.35); }
            .bp-q-mid  { background: rgba(245,158,11,0.16); color: #fbbf24; border: 1px solid rgba(245,158,11,0.38); }
            .bp-q-hit  { background: rgba(16,185,129,0.16); color: #34d399; border: 1px solid rgba(16,185,129,0.42); }
            .bp-row-missing td { background: rgba(239, 68, 68, 0.055); }
            .bp-row-deleted td { opacity: 0.72; background: rgba(245, 158, 11, 0.045); }
        `;
        document.head.appendChild(st);
    }

    function _resolveLiveExamRoot(bp) {
        const roots = typeof getMergedChildKeysAtPath === 'function' ? getMergedChildKeysAtPath([]) : [];
        const want = _cleanKey(bp.defaultRoot);
        const exact = roots.find(r => _cleanKey(r) === want);
        if (exact) return exact;
        const fuzzy = roots.find(r => _cleanKey(r).includes(want) || want.includes(_cleanKey(r)));
        return fuzzy || bp.defaultRoot;
    }

    function _resolveLiveBaseArr(bp, rootExam) {
        if (!bp.defaultWrapper) return [rootExam];
        const kids = typeof getMergedChildKeysAtPath === 'function' ? getMergedChildKeysAtPath([rootExam]) : [];
        const want = _cleanKey(bp.defaultWrapper);
        const hit = kids.find(k => _cleanKey(k) === want || _cleanKey(k).includes(want));
        return [rootExam, hit || bp.defaultWrapper];
    }

    function _findMatchingLiveChapterPath(liveTreeFlat, subjName, chapName) {
        const wantChap = _cleanKey(chapName);
        const wantSubj = _cleanKey(subjName);
        const wantTokens = wantChap.split(' ').filter(w => w.length > 2 && !['and', 'the', 'for', 'with', 'its'].includes(w));

        let best = null;
        let bestScore = 0;

        liveTreeFlat.forEach(node => {
            if (['easy', 'medium', 'hard', 'mixed'].includes(node.cleanLeaf)) return;
            const leaf = node.cleanLeaf;
            const parentClean = node.cleanFull;

            let score = 0;
            if (leaf === wantChap) score = 100;
            else if (leaf.includes(wantChap) || wantChap.includes(leaf)) score = 75;
            else if (wantTokens.length >= 2) {
                const overlap = wantTokens.filter(t => leaf.includes(t)).length;
                if (overlap / wantTokens.length >= 0.7) score = 60 + overlap * 4;
            }
            if (score > 0 && parentClean.includes(wantSubj.split(' ')[0])) score += 12;

            if (score > bestScore) {
                bestScore = score;
                best = node;
            }
        });
        return bestScore >= 60 ? best : null;
    }

    function _walkLiveTreeUnder(rootExam) {
        const out = [];
        if (typeof getMergedChildKeysAtPath !== 'function') return out;
        const walk = (trail) => {
            if (trail.length > 5) return;
            const kids = getMergedChildKeysAtPath(trail);
            kids.forEach(k => {
                const next = [...trail, k];
                const full = next.join(' > ');
                out.push({
                    pathArr: next,
                    fullPath: full,
                    cleanLeaf: _cleanKey(k),
                    cleanFull: _cleanKey(full)
                });
                walk(next);
            });
        };
        walk([rootExam]);
        return out;
    }

    async function _loadPdfsAndFlashcards(force = false) {
        const now = Date.now();
        const promises = [];

        if (force || !_st.pdfDocsCache || (now - _st.pdfFetchedAt) > 5 * 60 * 1000) {
            promises.push(
                db.collection('content').where('type', '==', 'material').limit(500).get()
                    .then(snap => {
                        const arr = [];
                        snap.forEach(d => arr.push({ id: d.id, ...d.data() }));
                        _st.pdfDocsCache = arr;
                        _st.pdfFetchedAt = Date.now();
                    }).catch(() => { _st.pdfDocsCache = _st.pdfDocsCache || []; })
            );
        }

        if (force || !_st.fcCache || (now - _st.fcFetchedAt) > 5 * 60 * 1000) {
            promises.push(
                db.collection('flashcard_packs').get().then(async snap => {
                    const arr = [];
                    if (!snap.empty) {
                        snap.forEach(doc => {
                            const items = doc.data()?.items;
                            if (Array.isArray(items)) arr.push(...items);
                        });
                    } else {
                        const rawSnap = await db.collection('flashcards').limit(500).get();
                        rawSnap.forEach(doc => arr.push({ id: doc.id, ...doc.data() }));
                    }
                    _st.fcCache = arr;
                    _st.fcFetchedAt = Date.now();
                }).catch(() => { _st.fcCache = _st.fcCache || []; })
            );
        }

        if (promises.length) await Promise.all(promises);
    }

    async function _computeBlueprintRows(force = false) {
        const bp = BLUEPRINTS[_st.blueprintKey] || BLUEPRINTS['NEET-UG'];
        const liveRoot = _resolveLiveExamRoot(bp);
        const liveBaseArr = _resolveLiveBaseArr(bp, liveRoot);
        const liveFlat = _walkLiveTreeUnder(liveRoot);

        if (window.McqsSyllabusPriority) await window.McqsSyllabusPriority.fetchFromCloud(false);
        if (window.McqsFormulaHub) await window.McqsFormulaHub.fetchIndex(false);

        const [examMcqs] = await Promise.all([
            typeof window.getFastExamPoolForTools === 'function' ? window.getFastExamPoolForTools(liveRoot, 1500) : Promise.resolve([]),
            _loadPdfsAndFlashcards(force)
        ]);

        // Pre-index MCQs by normalized chapter prefix -> Easy/Med/Hard/Mixed/PYQ counts
        const mcqStatsByNorm = new Map();
        const getBucket = (k) => {
            if (!mcqStatsByNorm.has(k)) mcqStatsByNorm.set(k, { easy: 0, medium: 0, hard: 0, mixed: 0, pyq: 0, total: 0 });
            return mcqStatsByNorm.get(k);
        };

        (examMcqs || []).forEach(q => {
            const parts = String(q.path || '').split(' > ').map(s => s.trim()).filter(Boolean);
            if (!parts.length) return;
            const leafLow = _cleanKey(parts[parts.length - 1]);
            const lvlLow = String(q.level || q.sourceDifficulty || '').toLowerCase();
            const isEasy = leafLow === 'easy' || lvlLow === 'easy';
            const isMed = leafLow === 'medium' || lvlLow === 'medium';
            const isHard = leafLow === 'hard' || lvlLow === 'hard';
            const isMixed = leafLow === 'mixed' || (!isEasy && !isMed && !isHard);
            const isPyq = Boolean(String(q.pyqTag || '').trim()) || /\bpyqs?\b/i.test(String(q.path || ''));

            const normSegs = parts.map(_cleanKey);
            for (let i = 1; i <= normSegs.length; i++) {
                const pref = normSegs.slice(0, i).join(' > ');
                const b = getBucket(pref);
                b.total++;
                if (isEasy) b.easy++;
                else if (isMed) b.medium++;
                else if (isHard) b.hard++;
                else if (isMixed) b.mixed++;
                if (isPyq) b.pyq++;
            }
        });

        // Pre-index Flashcards & PDFs by normalized text
        const fcByNorm = new Map();
        (_st.fcCache || []).forEach(fc => {
            const segs = String(fc.path || '').split(' > ').map(_cleanKey).filter(Boolean);
            for (let i = 1; i <= segs.length; i++) {
                const pref = segs.slice(0, i).join(' > ');
                fcByNorm.set(pref, (fcByNorm.get(pref) || 0) + 1);
            }
        });

        const pdfList = (_st.pdfDocsCache || []).map(p => ({
            cleanPath: _cleanKey(p.path || ''),
            cleanTitle: _cleanKey(p.title || '')
        }));

        const q = _st.quotas;
        const rows = [];

        Object.keys(bp.subjects).forEach(subjName => {
            const subjKids = typeof getMergedChildKeysAtPath === 'function' ? getMergedChildKeysAtPath(liveBaseArr) : [];
            const matchedSubjKey = subjKids.find(k => _cleanKey(k) === _cleanKey(subjName) || _cleanKey(k).includes(_cleanKey(subjName).split(' ')[0])) || subjName;

            bp.subjects[subjName].forEach(([chapTitle, defTier, defNote, isBpDeleted], cIdx) => {
                const matchedNode = _findMatchingLiveChapterPath(liveFlat, subjName, chapTitle);
                const exists = Boolean(matchedNode);
                const plannedPathArr = [...liveBaseArr, matchedSubjKey, `${String(cIdx + 1).padStart(2, '0')}. ${chapTitle}`];
                const fullPath = exists ? matchedNode.fullPath : plannedPathArr.join(' > ');
                const pathArr = exists ? matchedNode.pathArr : plannedPathArr;
                const normFull = pathArr.map(_cleanKey).join(' > ');

                const stats = exists ? (mcqStatsByNorm.get(normFull) || { easy: 0, medium: 0, hard: 0, mixed: 0, pyq: 0, total: 0 }) : { easy: 0, medium: 0, hard: 0, mixed: 0, pyq: 0, total: 0 };
                const formulaCount = exists && window.McqsFormulaHub ? window.McqsFormulaHub.getSheetCountForPath(fullPath) : 0;
                const fcCount = exists ? (fcByNorm.get(normFull) || 0) : 0;
                const chapClean = _cleanKey(chapTitle);
                const pdfCount = pdfList.filter(p => p.cleanPath.includes(_cleanKey(liveRoot)) && (p.cleanPath.includes(chapClean) || p.cleanTitle.includes(chapClean))).length;

                const isMarkedOut = window.McqsSyllabusRationalizer
                    ? window.McqsSyllabusRationalizer.isPathOutOfSyllabus(fullPath)
                    : false;
                const isRationalized = isBpDeleted || isMarkedOut;

                const livePrio = exists && window.McqsSyllabusPriority ? window.McqsSyllabusPriority.getPriority(fullPath) : null;
                const tier = livePrio?.tier || defTier;
                const note = livePrio?.note || defNote;

                // Weighted Completeness % (Easy 20%, Med 20%, Hard 15%, Mixed 10%, PYQ 15%, Formula 10%, Flashcards 5%, PDF 5%)
                const pct = exists ? Math.round(
                    Math.min(1, stats.easy / Math.max(1, q.easy)) * 20 +
                    Math.min(1, stats.medium / Math.max(1, q.medium)) * 20 +
                    Math.min(1, stats.hard / Math.max(1, q.hard)) * 15 +
                    Math.min(1, stats.mixed / Math.max(1, q.mixed)) * 10 +
                    Math.min(1, stats.pyq / Math.max(1, q.pyq)) * 15 +
                    Math.min(1, formulaCount / Math.max(1, q.formula)) * 10 +
                    Math.min(1, fcCount / Math.max(1, q.flashcard)) * 5 +
                    Math.min(1, pdfCount / Math.max(1, q.pdf)) * 5
                ) : 0;

                rows.push({
                    subject: subjName,
                    matchedSubjKey,
                    chapter: chapTitle,
                    exists,
                    fullPath,
                    pathArr,
                    plannedPathArr,
                    tier,
                    note,
                    isBpDeleted,
                    isMarkedOut,
                    isRationalized,
                    easy: stats.easy,
                    medium: stats.medium,
                    hard: stats.hard,
                    mixed: stats.mixed,
                    pyq: stats.pyq,
                    formula: formulaCount,
                    flashcard: fcCount,
                    pdf: pdfCount,
                    readinessPct: pct
                });
            });
        });

        _st.rows = rows;
        return { bp, liveRoot, liveBaseArr, rows };
    }

    function _getFilteredRows() {
        const q = _st.search.trim().toLowerCase();
        return _st.rows.filter(r => {
            if (_st.subjectFilter !== 'ALL' && r.subject !== _st.subjectFilter) return false;
            if (_st.statusFilter === 'missing' && (r.exists || r.isRationalized)) return false;
            if (_st.statusFilter === 'incomplete' && (!r.exists || r.readinessPct >= 85 || r.isRationalized)) return false;
            if (_st.statusFilter === 'ready' && r.readinessPct < 85) return false;
            if (_st.statusFilter === 'rationalized' && !r.isRationalized) return false;
            if (q && !`${r.subject} ${r.chapter} ${r.tier} ${r.note}`.toLowerCase().includes(q)) return false;
            return true;
        });
    }

    function _qPill(val, target) {
        const cls = val <= 0 ? 'bp-q-zero' : (val >= target ? 'bp-q-hit' : 'bp-q-mid');
        return `<span class="bp-quota-pill ${cls}">${val}/${target}</span>`;
    }

    function _renderBlueprintMatrixDom() {
        const bp = BLUEPRINTS[_st.blueprintKey] || BLUEPRINTS['NEET-UG'];
        const summaryEl = document.getElementById('bpSummaryMount');
        const chipsEl = document.getElementById('bpChipsMount');
        const tableEl = document.getElementById('bpTableMount');
        if (!tableEl) return;

        const activeRows = _st.rows.filter(r => !r.isRationalized);
        const totalActive = activeRows.length;
        const deployedActive = activeRows.filter(r => r.exists).length;
        const missingActive = totalActive - deployedActive;
        const missingDeleted = _st.rows.filter(r => r.isRationalized && !r.exists).length;
        const avgReadiness = totalActive > 0
            ? Math.round(activeRows.reduce((s, r) => s + r.readinessPct, 0) / totalActive)
            : 0;

        // Subject readiness tiles
        const subjKeys = Object.keys(bp.subjects);
        const subjTilesHtml = subjKeys.map(sk => {
            const subRows = activeRows.filter(r => r.subject === sk);
            const dep = subRows.filter(r => r.exists).length;
            const rPct = subRows.length ? Math.round(subRows.reduce((s, r) => s + r.readinessPct, 0) / subRows.length) : 0;
            const act = _st.subjectFilter === sk;
            return `
                <div class="bp-subj-tile ${act ? 'active' : ''}" onclick="window.McqsAdminBlueprint._setSubject('${sk.replace(/'/g, "\\'")}')">
                    <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; font-weight:900; color:#fff;">
                        <span>${_esc(sk)}</span>
                        <span style="color:${rPct >= 75 ? '#34d399' : '#fdb813'};">${rPct}%</span>
                    </div>
                    <div style="font-size:10.5px; color:#94a3b8; margin:3px 0 6px 0;">${dep}/${subRows.length} chapters deployed</div>
                    <div class="bp-progress-rail" style="height:6px;"><div class="bp-progress-fill" style="width:${rPct}%;"></div></div>
                </div>
            `;
        }).join('');

        if (summaryEl) {
            const toDeployCount = missingActive + (_st.includeDeletedOnDeploy ? missingDeleted : 0);
            summaryEl.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:8px;">
                    <div>
                        <span style="font-size:11px; font-weight:900; color:#fdb813; text-transform:uppercase;">🚀 EXAM LAUNCH READINESS — ${_esc(bp.label)}</span>
                        <div style="font-size:13px; color:#cbd5e1; margin-top:2px;">
                            <b style="color:#fff;">${deployedActive}/${totalActive}</b> Official Active Chapters Created •
                            <b style="color:${missingActive > 0 ? '#f87171' : '#34d399'};">${missingActive}</b> Missing •
                            <b style="color:#38bdf8;">${avgReadiness}%</b> Overall Asset Completion
                        </div>
                    </div>
                    <div style="display:flex; gap:7px; flex-wrap:wrap; align-items:center;">
                        ${toDeployCount > 0
                            ? `<button type="button" id="bpDeployMissingBtn" class="aosp-btn aosp-btn-green" style="padding:9px 15px;" onclick="window.McqsAdminBlueprint.deployMissingChapters()">+ Deploy ${toDeployCount} Missing Chapter${toDeployCount === 1 ? '' : 's'} (1-Click)</button>`
                            : `<span style="background:rgba(16,185,129,0.16); color:#34d399; border:1px solid rgba(16,185,129,0.45); padding:6px 12px; border-radius:9px; font-size:12px; font-weight:900;">✅ 100% Official Chapters Deployed</span>`}
                        <button type="button" class="aosp-btn" onclick="window.McqsAdminBlueprint.promptEditQuotas()">⚙️ Targets</button>
                        <button type="button" class="aosp-btn aosp-btn-gold" onclick="window.McqsAdminBlueprint.exportBlueprintCsv()">⬇️ CSV</button>
                    </div>
                </div>

                <div class="bp-progress-rail"><div class="bp-progress-fill" style="width:${avgReadiness}%;"></div></div>

                <div style="display:flex; gap:14px; flex-wrap:wrap; margin-top:10px; font-size:11.5px; color:#94a3b8;">
                    <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" ${_st.addDiffTiersOnDeploy ? 'checked' : ''} onchange="window.McqsAdminBlueprint._toggleOpt('addDiffTiersOnDeploy', this.checked)" style="accent-color:#fdb813;"> Auto-create Easy/Med/Hard/Mixed</label>
                    <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" ${_st.autoPriorityOnDeploy ? 'checked' : ''} onchange="window.McqsAdminBlueprint._toggleOpt('autoPriorityOnDeploy', this.checked)" style="accent-color:#10b981;"> Auto-set Priority A/B/C</label>
                    <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" ${_st.includeDeletedOnDeploy ? 'checked' : ''} onchange="window.McqsAdminBlueprint._toggleOpt('includeDeletedOnDeploy', this.checked)" style="accent-color:#f59e0b;"> Include Rationalized/Deleted Chapters (${missingDeleted})</label>
                </div>

                <div class="bp-subj-grid">
                    <div class="bp-subj-tile ${_st.subjectFilter === 'ALL' ? 'active' : ''}" onclick="window.McqsAdminBlueprint._setSubject('ALL')">
                        <div style="display:flex; justify-content:space-between; font-size:12px; font-weight:900; color:#fff;"><span>🌐 All Subjects</span><span style="color:#38bdf8;">${avgReadiness}%</span></div>
                        <div style="font-size:10.5px; color:#94a3b8; margin:3px 0 6px 0;">${deployedActive}/${totalActive} chapters</div>
                        <div class="bp-progress-rail" style="height:6px;"><div class="bp-progress-fill" style="width:${avgReadiness}%;"></div></div>
                    </div>
                    ${subjTilesHtml}
                </div>
            `;
        }

        if (chipsEl) {
            const ratCnt = _st.rows.filter(r => r.isRationalized).length;
            const incCnt = activeRows.filter(r => r.exists && r.readinessPct < 85).length;
            const rdyCnt = activeRows.filter(r => r.readinessPct >= 85).length;
            const defs = [
                { id: 'all', lbl: `All (${_st.rows.length})` },
                { id: 'missing', lbl: `🚨 Missing Folders (${missingActive})` },
                { id: 'incomplete', lbl: `⏳ Needs Content (${incCnt})` },
                { id: 'ready', lbl: `✅ Ready ≥85% (${rdyCnt})` },
                { id: 'rationalized', lbl: `⚠️ Out of Current NTA (${ratCnt})` }
            ];
            chipsEl.innerHTML = defs.map(c =>
                `<button type="button" class="aosp-chip ${_st.statusFilter === c.id ? 'active' : ''}" onclick="window.McqsAdminBlueprint._setStatus('${c.id}')">${c.lbl}</button>`
            ).join('');
        }

        const filtered = _getFilteredRows();
        const q = _st.quotas;
        if (!filtered.length) {
            tableEl.innerHTML = `<div style="text-align:center; padding:32px; color:#34d399; font-weight:800; border:1px dashed #263147; border-radius:12px;">✅ Nothing matches this filter!</div>`;
            return;
        }

        const rowsHtml = filtered.map(r => {
            const encArr = encodeURIComponent(JSON.stringify(r.pathArr));
            const encPath = encodeURIComponent(r.fullPath);
            const rowCls = !r.exists ? 'bp-row-missing' : (r.isRationalized ? 'bp-row-deleted' : '');
            const tierBadge = r.tier === 'A'
                ? `<span class="aosp-mini-tag" style="background:rgba(239,68,68,0.2); color:#f87171;">🔥 A</span>`
                : (r.tier === 'B'
                    ? `<span class="aosp-mini-tag" style="background:rgba(245,158,11,0.2); color:#fbbf24;">⚡ B</span>`
                    : `<span class="aosp-mini-tag" style="background:rgba(56,189,248,0.18); color:#38bdf8;">📌 C</span>`);

            return `
                <tr class="${rowCls}">
                    <td style="min-width:215px;">
                        <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                            ${tierBadge}
                            <span style="font-size:10.5px; color:#94a3b8; font-weight:700;">${_esc(r.subject)}</span>
                            ${!r.exists ? `<span class="aosp-mini-tag" style="background:rgba(239,68,68,0.22); color:#fca5a5;">MISSING</span>` : ''}
                            ${r.isRationalized ? `<span class="aosp-mini-tag" style="background:rgba(245,158,11,0.22); color:#fde68a;">⚠️ OUT OF NTA</span>` : ''}
                        </div>
                        <div style="font-size:13px; font-weight:800; color:#fff; margin-top:3px;">${_esc(r.chapter)}</div>
                    </td>
                    <td>${r.exists ? _qPill(r.easy, q.easy) : '—'}</td>
                    <td>${r.exists ? _qPill(r.medium, q.medium) : '—'}</td>
                    <td>${r.exists ? _qPill(r.hard, q.hard) : '—'}</td>
                    <td>${r.exists ? _qPill(r.mixed, q.mixed) : '—'}</td>
                    <td>${r.exists ? _qPill(r.pyq, q.pyq) : '—'}</td>
                    <td>${r.exists ? _qPill(r.formula, q.formula) : '—'}</td>
                    <td>${r.exists ? _qPill(r.flashcard, q.flashcard) : '—'}</td>
                    <td>${r.exists ? _qPill(r.pdf, q.pdf) : '—'}</td>
                    <td style="font-weight:900; color:${r.readinessPct >= 85 ? '#34d399' : (r.readinessPct >= 40 ? '#fbbf24' : '#f87171')};">${r.readinessPct}%</td>
                    <td style="white-space:nowrap;">
                        ${r.exists ? `
                            <div style="display:flex; gap:4px;">
                                <button type="button" class="aosp-btn" style="padding:4px 7px; font-size:11px; color:#34d399;" onclick="window.McqsAdminOS.jumpUploadTo('${encArr}')" title="Upload MCQs">➕</button>
                                <button type="button" class="aosp-btn" style="padding:4px 7px; font-size:11px; color:#38bdf8;" onclick="window.McqsAdminOS.jumpFormulaTo('${encArr}')" title="Formula Sheet">📐</button>
                                <button type="button" class="aosp-btn" style="padding:4px 7px; font-size:11px; color:${r.isMarkedOut ? '#fbbf24' : '#94a3b8'}; border-color:${r.isMarkedOut ? '#f59e0b' : '#334155'};" onclick="window.McqsAdminBlueprint.toggleChapterOutOfSyllabus('${encPath}')" title="Toggle ⚠️ Out of Current NTA Syllabus Flag">⚠️</button>
                            </div>
                        ` : `
                            <button type="button" class="aosp-btn aosp-btn-green" style="padding:4px 9px; font-size:11px;" onclick="window.McqsAdminBlueprint.deploySingleChapter('${encPath}')">+ Create</button>
                        `}
                    </td>
                </tr>
            `;
        }).join('');

        tableEl.innerHTML = `
            <div class="aosp-table-wrap">
                <table class="aosp-table" style="min-width:980px;">
                    <thead>
                        <tr>
                            <th>Official Chapter</th>
                            <th>Easy</th>
                            <th>Med</th>
                            <th>Hard</th>
                            <th>Mixed</th>
                            <th>PYQs</th>
                            <th>Formulas</th>
                            <th>Cards</th>
                            <th>PDF</th>
                            <th>Ready</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
        `;
    }

    async function _deployRowList(targetRows) {
        if (!targetRows.length) return showNotification('✅ All selected blueprint chapters are already deployed!');
        const bp = BLUEPRINTS[_st.blueprintKey] || BLUEPRINTS['NEET-UG'];
        const liveRoot = _resolveLiveExamRoot(bp);
        const liveBaseArr = _resolveLiveBaseArr(bp, liveRoot);

        const queue = [];
        const ensureFolder = (parentStr, name, type) => {
            const full = parentStr ? `${parentStr} > ${name}` : name;
            if (!doesTopicPathExist(full) && !queue.some(q => (q.parentPath ? `${q.parentPath} > ${q.name}` : q.name) === full)) {
                const ic = typeof getAutomaticIconForName === 'function' ? getAutomaticIconForName(name, type, parentStr) : '📁';
                queue.push({ parentPath: parentStr, name, type, icon: ic });
            }
        };

        // Ensure Exam Root & Wrapper exist
        ensureFolder('', liveRoot, 'both');
        if (liveBaseArr.length > 1) ensureFolder(liveRoot, liveBaseArr[1], 'both');
        const baseStr = liveBaseArr.join(' > ');

        const prioMap = { ...((window.McqsSyllabusPriority && window.McqsSyllabusPriority.getMap()) || {}) };
        const outSet = new Set((topicOverrides && Array.isArray(topicOverrides.outOfSyllabusPaths)) ? topicOverrides.outOfSyllabusPaths : []);
        let prioUpdated = false;
        let outUpdated = false;

        targetRows.forEach(r => {
            ensureFolder(baseStr, r.matchedSubjKey, 'both');
            const subjFull = `${baseStr} > ${r.matchedSubjKey}`;
            const chapLeaf = r.plannedPathArr[r.plannedPathArr.length - 1];
            const chapFull = `${subjFull} > ${chapLeaf}`;
            ensureFolder(subjFull, chapLeaf, _st.addDiffTiersOnDeploy ? 'both' : 'mcq');

            if (_st.addDiffTiersOnDeploy) {
                ['Easy', 'Medium', 'Hard', 'Mixed'].forEach(lvl => ensureFolder(chapFull, lvl, 'mcq'));
            }
            if (_st.autoPriorityOnDeploy && r.tier) {
                prioMap[chapFull] = { tier: r.tier, note: r.note || '' };
                prioUpdated = true;
            }
            if (r.isBpDeleted) {
                outSet.add(chapFull);
                outUpdated = true;
            }
        });

        for (let i = 0; i < queue.length; i += 380) {
            const b = db.batch();
            queue.slice(i, i + 380).forEach(item => {
                b.set(db.collection('custom_topics').doc(), {
                    ...item,
                    timestamp: firebase.firestore.FieldValue.serverTimestamp()
                });
            });
            await b.commit();
        }

        if (prioUpdated) {
            await db.collection('settings').doc('syllabus_priority_config').set({
                priorities: prioMap,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
            if (window.McqsSyllabusPriority) window.McqsSyllabusPriority.setMap(prioMap);
        }
        if (outUpdated) {
            topicOverrides.outOfSyllabusPaths = Array.from(outSet);
            await db.collection('settings').doc('topic_overrides').set({ outOfSyllabusPaths: topicOverrides.outOfSyllabusPaths }, { merge: true });
        }

        await loadCustomTopics();
        showNotification(`🏛️ Deployed ${targetRows.length} official chapter(s) (${queue.length} total folders created)!`);
        await renderBlueprintWorkspace(true);
    }

    async function deployMissingChapters() {
        const targets = _st.rows.filter(r => !r.exists && (_st.includeDeletedOnDeploy || !r.isBpDeleted));
        if (!targets.length) return showNotification('✅ Zero missing chapters to deploy!');
        if (!confirm(`Deploy ${targets.length} missing official chapter(s) into Firestore?\n\n• Difficulty Tiers (Easy/Med/Hard/Mixed): ${_st.addDiffTiersOnDeploy ? 'YES' : 'NO'}\n• Auto Priority A/B/C: ${_st.autoPriorityOnDeploy ? 'YES' : 'NO'}`)) return;

        const btn = document.getElementById('bpDeployMissingBtn');
        if (btn) { btn.disabled = true; btn.innerText = '⏳ Deploying Blueprint...'; }
        try {
            await _deployRowList(targets);
        } catch (err) {
            showNotification('❌ Deploy Error: ' + err.message);
            if (btn) { btn.disabled = false; btn.innerText = `+ Deploy ${targets.length} Missing Chapters`; }
        }
    }

    async function deploySingleChapter(encPath) {
        const full = decodeURIComponent(encPath);
        const row = _st.rows.find(r => r.fullPath === full);
        if (!row) return;
        try {
            await _deployRowList([row]);
        } catch (err) {
            showNotification('❌ Deploy Error: ' + err.message);
        }
    }

    async function toggleChapterOutOfSyllabus(encPath) {
        const full = decodeURIComponent(encPath);
        const set = new Set((topicOverrides && Array.isArray(topicOverrides.outOfSyllabusPaths)) ? topicOverrides.outOfSyllabusPaths : []);
        const nowOut = !set.has(full);
        if (nowOut) set.add(full);
        else set.delete(full);
        topicOverrides.outOfSyllabusPaths = Array.from(set);
        try {
            await db.collection('settings').doc('topic_overrides').set({ outOfSyllabusPaths: topicOverrides.outOfSyllabusPaths }, { merge: true });
            showNotification(nowOut ? '⚠️ Marked chapter as Out of Current NTA Syllabus!' : '✅ Restored chapter to Current NTA Syllabus!');
            await _computeBlueprintRows(false);
            _renderBlueprintMatrixDom();
        } catch (err) {
            showNotification('❌ ' + err.message);
        }
    }

    function promptEditQuotas() {
        const cur = _st.quotas;
        const val = prompt(
            'Customize per-chapter targets (comma-separated: Easy,Med,Hard,Mixed,PYQ,Formula,Flashcard,PDF):',
            `${cur.easy},${cur.medium},${cur.hard},${cur.mixed},${cur.pyq},${cur.formula},${cur.flashcard},${cur.pdf}`
        );
        if (!val) return;
        const nums = val.split(',').map(s => Math.max(1, parseInt(s.trim(), 10) || 1));
        if (nums.length < 8) return showNotification('⚠️ Enter all 8 numbers separated by commas.');
        _st.quotas = {
            easy: nums[0], medium: nums[1], hard: nums[2], mixed: nums[3],
            pyq: nums[4], formula: nums[5], flashcard: nums[6], pdf: nums[7]
        };
        try { localStorage.setItem(QUOTA_STORE_KEY, JSON.stringify(_st.quotas)); } catch (e) {}
        renderBlueprintWorkspace(false);
        showNotification('✅ Updated chapter completeness targets!');
    }

    function exportBlueprintCsv() {
        const rows = _getFilteredRows();
        if (!rows.length) return showNotification('⚠️ No rows to export.');
        const escC = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const headers = ['Subject', 'Chapter', 'Exists', 'Priority', 'Out of NTA', 'Easy', 'Medium', 'Hard', 'Mixed', 'PYQs', 'Formulas', 'Flashcards', 'PDFs', 'Readiness %', 'Path'];
        const lines = [headers.map(escC).join(',')];
        rows.forEach(r => {
            lines.push([r.subject, r.chapter, r.exists ? 'YES' : 'MISSING', r.tier, r.isRationalized ? 'YES' : 'NO', r.easy, r.medium, r.hard, r.mixed, r.pyq, r.formula, r.flashcard, r.pdf, r.readinessPct, r.fullPath].map(escC).join(','));
        });
        const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `mcqsprep-blueprint-${_st.blueprintKey.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        showNotification('⬇️ Exported Official Blueprint Completeness CSV!');
    }

    async function renderBlueprintWorkspace(force = false) {
        _injectCss();
        const mount = document.getElementById('admin-blueprint-view');
        if (!mount) return;

        const bpOpts = Object.keys(BLUEPRINTS).map(k =>
            `<option value="${k}" ${_st.blueprintKey === k ? 'selected' : ''}>${_esc(BLUEPRINTS[k].label)}</option>`
        ).join('');

        mount.innerHTML = `
            <div class="bp-card">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
                    <div>
                        <h3 style="margin:0; font-size:17.5px; color:#fff;">🏛️ Official Exam Blueprint Manager &amp; Completeness Matrix</h3>
                        <span style="font-size:12px; color:#94a3b8;">Compare your live folders against official NTA/CBSE blueprints, deploy missing chapters in 1 click, and track every chapter's exact MCQ/PYQ/Formula/Flashcard/PDF quotas.</span>
                    </div>
                    <div style="display:flex; gap:7px; flex-wrap:wrap; align-items:center;">
                        <select class="input-field" style="width:auto; min-width:230px; margin:0; padding:7px 10px; font-size:12.5px; border-color:#fdb813;" onchange="window.McqsAdminBlueprint._setBlueprint(this.value)">${bpOpts}</select>
                        <input type="text" class="input-field" value="${_esc(_st.search)}" placeholder="🔍 Search chapter..." oninput="window.McqsAdminBlueprint._setSearch(this.value)" style="width:175px; margin:0; padding:7px 10px; font-size:12.5px;">
                        <button type="button" class="aosp-btn" onclick="window.McqsAdminBlueprint.renderBlueprintWorkspace(true)">🔄 Rescan</button>
                    </div>
                </div>

                <div id="bpSummaryMount" style="margin-bottom:14px;"></div>
                <div id="bpChipsMount" class="aosp-chip-bar"></div>
                <div id="bpTableMount"><div style="text-align:center; padding:34px; color:#fdb813; font-weight:800;">🏛️ Auditing Official Syllabus Blueprint &amp; Quotas...</div></div>
            </div>
        `;

        await _computeBlueprintRows(force);
        _renderBlueprintMatrixDom();
    }

    function mountForTab(activeTab) {
        _injectCss();
        if (activeTab === 'blueprint') {
            renderBlueprintWorkspace(false);
        }
    }

    window.McqsAdminBlueprint = {
        __version: 'A1.1.0',
        mountForTab,
        renderBlueprintWorkspace,
        deployMissingChapters,
        deploySingleChapter,
        toggleChapterOutOfSyllabus,
        promptEditQuotas,
        exportBlueprintCsv,
        _setBlueprint: (k) => { _st.blueprintKey = k; _st.subjectFilter = 'ALL'; _st.statusFilter = 'all'; renderBlueprintWorkspace(false); },
        _setSubject: (s) => { _st.subjectFilter = s; _renderBlueprintMatrixDom(); },
        _setStatus: (st) => { _st.statusFilter = st; _renderBlueprintMatrixDom(); },
        _setSearch: (q) => { _st.search = q; _renderBlueprintMatrixDom(); },
        _toggleOpt: (key, val) => { _st[key] = Boolean(val); _renderBlueprintMatrixDom(); }
    };
})();