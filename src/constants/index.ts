import type {
  TArenaConfig,
  TLiveAppLink,
  TNavLink,
  TProject,
  TService,
  TTechnology,
} from "../types";

import {
  mobile,
  backend,
  creator,
  web,
  javascript,
  typescript,
  html,
  css,
  reactjs,
  redux,
  tailwind,
  nodejs,
  mongodb,
  git,
  figma,
  docker,
  threejs,
} from "../assets";

export const navLinks: TNavLink[] = [
  {
    id: "about",
    title: "About",
  },
  {
    id: "tech",
    title: "Tech",
  },
  {
    id: "projects",
    title: "Projects",
  },
  {
    id: "arena",
    title: "Arena",
  },
  {
    id: "contact",
    title: "Contact",
  },
];

export const ARENA_CONFIG: TArenaConfig = {
  leetcode: {
    handle: "raghvendrasingh-01",
    profileUrl: "https://leetcode.com/u/raghvendrasingh-01/",
    rankTitle: "100 Days Badge",
    totalSolved: 198,
    easy: 125,
    medium: 57,
    hard: 16,
    contests: 1,
    rating: 1560,
    ratingHistory: [],
    calendar: {},
  },
  codeforces: {
    handle: "raghvendrasingh_01",
    profileUrl: "https://codeforces.com/profile/raghvendrasingh_01",
    rankTitle: "Newbie",
    rating: 425,
    maxRating: 425,
    totalSolved: 90,
    contests: 1,
    difficultyBuckets: {
      low: 89,
      mid: 1,
      high: 0,
    },
    ratingHistory: [],
    calendar: {},
  },
  github: {
    handle: "raghvendrasingh-01",
    profileUrl: "https://github.com/raghvendrasingh-01",
    totalContributions: 544,
    publicRepos: 13,
    totalStars: 55,
    followers: 8,
    topLanguages: [
      { name: "TypeScript", count: 5, percentage: 50 },
      { name: "C++", count: 2, percentage: 20 },
      { name: "C", count: 1, percentage: 10 },
      { name: "Java", count: 1, percentage: 10 },
    ],
    calendar: {},
  },
};

export const PROJECT_LIVE_URLS = {
  pulse: "https://github.com/raghvendrasingh-01/pulse",
  resume: "https://github.com/raghvendrasingh-01/resume-screening-system",
  speed: "https://github.com/raghvendrasingh-01/typing-speed-test",
  grade: "https://github.com/raghvendrasingh-01/grade-flow",
  study: "https://github.com/raghvendrasingh-01/ai-study-planner",
  tax: "https://github.com/raghvendrasingh-01/tax-calculator",
} as const;

export const liveApps: TLiveAppLink[] = [
  {
    id: "pulse",
    title: "Pulse — AI Chief of Staff",
    subtitle: "Deadline radar & smart scheduler",
    route: "/pulse",
    liveUrl: PROJECT_LIVE_URLS.pulse,
    badge: "AI",
    command: "pulse",
    accent: "#915EFF",
  },
  {
    id: "resume",
    title: "AI Resume Screener",
    subtitle: "FastAPI + semantic NLP matching",
    route: "/resume-screener",
    liveUrl: PROJECT_LIVE_URLS.resume,
    badge: "NLP",
    command: "resume",
    accent: "#00cea8",
  },
  {
    id: "speed",
    title: "Adaptive Typing Trainer",
    subtitle: "3D mechanical keyboard + WPM",
    route: "/speed",
    liveUrl: PROJECT_LIVE_URLS.speed,
    badge: "3D",
    command: "speed",
    accent: "#38bdf8",
  },
  {
    id: "grade",
    title: "GradeFlow",
    subtitle: "CGPA calculator & predictor",
    route: "/grade-flow",
    liveUrl: PROJECT_LIVE_URLS.grade,
    badge: "UI",
    command: "grade",
    accent: "#f472b6",
  },
  {
    id: "study",
    title: "AI Study Planner",
    subtitle: "Adaptive exam scheduling",
    route: "/study-planner",
    liveUrl: PROJECT_LIVE_URLS.study,
    badge: "Auth",
    command: "study",
    accent: "#f59e0b",
  },
  {
    id: "tax",
    title: "Tax Calculator",
    subtitle: "FY 25-26 Old vs New regime",
    route: "/tax-calculator",
    liveUrl: PROJECT_LIVE_URLS.tax,
    badge: "FinTech",
    command: "tax",
    accent: "#34d399",
  },
];

const services: TService[] = [
  {
    title: "Web Developer",
    icon: web,
    summary:
      "Architecting full-stack web experiences with crisp motion choreography, 3D WebGL viewports, and responsive design systems.",
    stack: ["TypeScript", "React", "Tailwind CSS"],
  },
  {
    title: "AI Developer",
    icon: mobile,
    summary:
      "Building applied intelligence systems combining deterministic scheduling engines, semantic embeddings, and grounded RAG workflows.",
    stack: ["FastAPI", "NLP / RAG", "Python"],
  },
  {
    title: "Programmer",
    icon: backend,
    summary:
      "Shipping reliable end-to-end software with clean architecture, predictable state machines, and pragmatic systems tooling.",
    stack: ["Java", "Node.js", "Docker"],
  },
  {
    title: "DSA Enthusiast",
    icon: creator,
    summary:
      "Applying algorithmic problem solving, graph traversal, and complexity optimization across scheduling and real-time UI engines.",
    stack: ["Graphs", "Dynamic Prog", "C++ / Java"],
  },
];

const technologies: TTechnology[] = [
  {
    name: "HTML 5",
    icon: html,
    category: "Frontend",
    color: "#E34F26",
    summary:
      "Semantic markup, accessible document structure, and canvas/DOM integration.",
  },
  {
    name: "CSS 3",
    icon: css,
    category: "Frontend",
    color: "#264DE4",
    summary:
      "Custom glassmorphism, responsive grids, keyframe choreography, and GPU transforms.",
  },
  {
    name: "JavaScript",
    icon: javascript,
    category: "Frontend",
    color: "#F7DF1E",
    summary:
      "Modern ES2023+ async orchestration, Web Audio synthesis, and browser APIs.",
  },
  {
    name: "TypeScript",
    icon: typescript,
    category: "Frontend",
    color: "#3178C6",
    summary:
      "End-to-end strict type safety across React UI, state machines, and API payloads.",
  },
  {
    name: "React JS",
    icon: reactjs,
    category: "Frontend",
    color: "#61DAFB",
    summary:
      "Component-driven SPAs, custom hooks, Suspense boundaries, and React Three Fiber scenes.",
  },
  {
    name: "Redux Toolkit",
    icon: redux,
    category: "Frontend",
    color: "#764ABC",
    summary:
      "Predictable state slices and normalized client caching for multi-view applications.",
  },
  {
    name: "Tailwind CSS",
    icon: tailwind,
    category: "3D & Motion",
    color: "#38BDF8",
    summary:
      "Utility-first design systems, responsive HUD layouts, and dark-first visual polish.",
  },
  {
    name: "Three JS",
    icon: threejs,
    category: "3D & Motion",
    color: "#915EFF",
    summary:
      "Real-time WebGL scenes, GLTF model pipelines, custom camera rigs, and 3D interactions.",
  },
  {
    name: "figma",
    icon: figma,
    category: "3D & Motion",
    color: "#F24E1E",
    summary:
      "Interface wireframing, spatial hierarchy, and component token prototyping.",
  },
  {
    name: "Node JS",
    icon: nodejs,
    category: "Backend & Data",
    color: "#339933",
    summary:
      "Serverless API proxies, build tooling, and JavaScript backend integrations.",
  },
  {
    name: "MongoDB",
    icon: mongodb,
    category: "Backend & Data",
    color: "#47A248",
    summary:
      "Document schema modeling and aggregation pipelines alongside relational Postgres.",
  },
  {
    name: "git",
    icon: git,
    category: "Tooling",
    color: "#F05032",
    summary:
      "Branch workflows, clean commit history, and collaborative release management.",
  },
  {
    name: "docker",
    icon: docker,
    category: "Tooling",
    color: "#2496ED",
    summary:
      "Containerized FastAPI + ML inference microservices for reproducible cloud deploys.",
  },
];

const projects: TProject[] = [
  {
    id: "pulse",
    name: "Pulse — AI Chief of Staff",
    badge: "Agentic AI App",
    category: "AI / ML",
    previewId: "pulse",
    accentColor: "#915EFF",
    description:
      "An AI Chief of Staff that actively plans your week, scores task miss-risk with Deadline Radar, bin-packs focus blocks around calendar events, and adapts schedules in real time.",
    tags: [
      { name: "Next.js", color: "blue-text-gradient" },
      { name: "FastAPI", color: "green-text-gradient" },
      { name: "TypeScript", color: "blue-text-gradient" },
      { name: "Supabase", color: "pink-text-gradient" },
    ],
    techStack: ["TypeScript", "React JS", "Tailwind CSS", "Node JS", "docker", "git"],
    liveUrl: PROJECT_LIVE_URLS.pulse,
    sourceCodeLink: PROJECT_LIVE_URLS.pulse,
    architecture: {
      problem:
        "Traditional to-do apps passively store tasks until deadlines are missed without accounting for free calendar bandwidth.",
      systemDesign: [
        "Dual-parity deterministic intelligence engine running in both TypeScript (Next.js) and Python (FastAPI) so scheduling and risk scoring never fail offline.",
        "Deadline Radar computes miss-risk by comparing remaining effort hours against actual unbooked calendar intervals.",
        "Stateless /ai/* endpoints accept tasks & calendar events and return bin-packed focus schedules, priority explanations, and optional LLM-enhanced breakdowns.",
        "Supabase Postgres schema with Row-Level Security (pulse_* tables) plus Clerk-ready auth and FCM push notification hooks.",
      ],
      stackBreakdown: [
        { layer: "Frontend", detail: "Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Framer Motion, Recharts" },
        { layer: "AI & Engine", detail: "Deterministic priority/risk/scheduler engine + optional OpenAI GPT adapter" },
        { layer: "Backend & Data", detail: "FastAPI (Python 3.12), Supabase Postgres + RLS, Clerk-ready auth" },
      ],
    },
  },
  {
    id: "resume-screener",
    name: "AI Resume Screening System",
    badge: "Semantic NLP + RAG",
    category: "AI / ML",
    previewId: "resume",
    accentColor: "#00cea8",
    description:
      "Full-stack AI tool (FastAPI + React) that screens a résumé PDF/DOCX against a job description. Computes semantic similarity via sentence-transformers, highlights ranked skill gaps, and includes a grounded RAG career coach.",
    tags: [
      { name: "FastAPI", color: "green-text-gradient" },
      { name: "React", color: "blue-text-gradient" },
      { name: "NLP", color: "pink-text-gradient" },
      { name: "Embeddings", color: "orange-text-gradient" },
    ],
    techStack: ["React JS", "TypeScript", "CSS 3", "HTML 5", "docker", "git"],
    liveUrl: PROJECT_LIVE_URLS.resume,
    sourceCodeLink: PROJECT_LIVE_URLS.resume,
    architecture: {
      problem:
        "Keyword-only ATS filters miss semantically equivalent experience and give candidates zero actionable guidance on bridging missing skills.",
      systemDesign: [
        "Upload guardrails validate PDF/DOCX size (5 MB cap) before multipart submission to FastAPI POST /analyze.",
        "pdfminer.six extracts structured text with safeguards for corrupt or image-only files.",
        "sentence-transformers (all-MiniLM-L6-v2) encodes résumé sections and JD into dense vectors for cosine semantic match scoring.",
        "Curated skill bank + frequency ranker isolates matched skills, missing skills, and quick wins, feeding an optional OpenRouter LLM & retrieval-grounded RAG chatbot.",
      ],
      stackBreakdown: [
        { layer: "Inference API", detail: "Python 3.12, FastAPI, Uvicorn, Pydantic schemas, 39 pytest tests" },
        { layer: "NLP & Retrieval", detail: "sentence-transformers (all-MiniLM-L6-v2), pdfminer.six, cosine RAG" },
        { layer: "Client UI", detail: "React + TypeScript embedded route with live score breakdown & interactive chat" },
      ],
    },
  },
  {
    id: "speed",
    name: "Adaptive Typing Trainer",
    badge: "Real-Time 3D WebGL",
    category: "Interactive 3D",
    previewId: "typing",
    accentColor: "#38bdf8",
    description:
      "A keybr-inspired typing practice app with an adaptive learning algorithm. Features per-character accuracy tracking, progressive character unlocking, WPM consistency analytics, and an interactive 3D mechanical keyboard.",
    tags: [
      { name: "Three.js", color: "blue-text-gradient" },
      { name: "React", color: "green-text-gradient" },
      { name: "TypeScript", color: "blue-text-gradient" },
      { name: "Web Audio", color: "pink-text-gradient" },
    ],
    techStack: ["Three JS", "React JS", "TypeScript", "Tailwind CSS", "HTML 5"],
    liveUrl: PROJECT_LIVE_URLS.speed,
    sourceCodeLink: PROJECT_LIVE_URLS.speed,
    architecture: {
      problem:
        "Static typing drills waste time on already-mastered keys instead of isolating weak keystrokes and finger transitions.",
      systemDesign: [
        "Adaptive word generator weights prompt selection toward characters with lower accuracy or slower inter-keystroke latency.",
        "Progressive character unlock state machine tracks confidence thresholds and unlocks new letters dynamically.",
        "Synchronized Keyboard3DCanvas renders a live 3D mechanical keyboard in React Three Fiber where physical keystrokes depress and illuminate individual 3D keycaps.",
        "Zero-asset Web Audio synthesis provides tactile keystroke/error/unlock audio cues alongside Supabase cloud sync.",
      ],
      stackBreakdown: [
        { layer: "3D Scene", detail: "React Three Fiber, @react-three/drei RoundedBox + Html keycaps, OrbitControls" },
        { layer: "Adaptive Engine", detail: "Per-key telemetry, consistency metrics, progressive unlock engine" },
        { layer: "Persistence", detail: "Local storage prefs + Supabase Auth & session history sync" },
      ],
    },
  },
  {
    id: "grade-flow",
    name: "GradeFlow",
    badge: "3D Motion Analytics",
    category: "Interactive 3D",
    previewId: "gradeflow",
    accentColor: "#f472b6",
    description:
      "A comprehensive CGPA calculator and target predictor implementing IIIT Bhubaneswar's continuous grading formula. Features 3D motion-reactive semester cards, what-if target forecasting, and instant persistence.",
    tags: [
      { name: "React", color: "blue-text-gradient" },
      { name: "Framer Motion", color: "pink-text-gradient" },
      { name: "TypeScript", color: "blue-text-gradient" },
      { name: "Tailwind", color: "green-text-gradient" },
    ],
    techStack: ["React JS", "TypeScript", "Tailwind CSS", "JavaScript", "figma"],
    liveUrl: PROJECT_LIVE_URLS.grade,
    sourceCodeLink: PROJECT_LIVE_URLS.grade,
    architecture: {
      problem:
        "Standard GPA tools round to discrete letter steps and cannot model continuous intra-slab grade points or future semester recovery targets.",
      systemDesign: [
        "Implements the continuous slab formula GP = LGPg + ((AM - LMg) * 0.99) / (HMg - LMg) with 95-mark capping and lab/theory credit weighting.",
        "Tracks pass/back status per subject and aggregates semester SGPA into cumulative CGPA dynamically.",
        "Interactive prediction engine solves required upcoming SGPA to reach a user's target graduation CGPA.",
        "3D perspective tilt cards powered by Framer Motion useMotionValue & useTransform with localStorage state recovery.",
      ],
      stackBreakdown: [
        { layer: "Math Engine", detail: "Continuous grade-point interpolation, credit-weighted SGPA/CGPA solver" },
        { layer: "Interactive UI", detail: "Framer Motion 3D motion values, AnimatePresence, glassmorphic HUD" },
        { layer: "Storage", detail: "Instant client-side JSON persistence (gradeFlow_iiitbh_v1)" },
      ],
    },
  },
  {
    id: "study-planner",
    name: "AI Study Planner",
    badge: "Supabase Auth + PDF",
    category: "Productivity",
    previewId: "study",
    accentColor: "#f59e0b",
    description:
      "Multi-user study planner with adaptive scheduling, streak tracking, and syllabus PDF attachments. Generates balanced daily learn and revision blocks from exam deadlines, subject difficulty, and daily study budget.",
    tags: [
      { name: "Supabase", color: "green-text-gradient" },
      { name: "React", color: "blue-text-gradient" },
      { name: "TypeScript", color: "blue-text-gradient" },
      { name: "Framer Motion", color: "pink-text-gradient" },
    ],
    techStack: ["React JS", "TypeScript", "Tailwind CSS", "Node JS", "figma"],
    liveUrl: PROJECT_LIVE_URLS.study,
    sourceCodeLink: PROJECT_LIVE_URLS.study,
    architecture: {
      problem:
        "Students cram unevenly before exams because manual timetables ignore subject difficulty multipliers and spaced revision intervals.",
      systemDesign: [
        "Protected via Supabase OAuth (Google sign-in) with AuthContext session synchronization and ProtectedRoute gating.",
        "Weighted scheduling algorithm allocates daily minutes across topics using difficulty multipliers (0.7x / 1.0x / 1.5x) and interleaves learn + revision sessions.",
        "Supports syllabus PDF uploads stored in Supabase Storage and active plan switching from the user Dashboard.",
        "Tracks consecutive study streaks, completion ratios, and dynamic replanning when tasks are skipped.",
      ],
      stackBreakdown: [
        { layer: "Auth & Storage", detail: "Supabase Auth (Google OAuth), Postgres multi-user study plans, PDF bucket" },
        { layer: "Scheduler", detail: "Difficulty-weighted topic allocator with spaced revision generation" },
        { layer: "Frontend", detail: "React Router protected routes, Framer Motion, Tailwind CSS" },
      ],
    },
  },
  {
    id: "tax-calculator",
    name: "Tax Calculator",
    badge: "FY 25-26 FinTech",
    category: "Productivity",
    previewId: "tax",
    accentColor: "#34d399",
    description:
      "Interactive FY 25-26 Indian Income Tax calculator comparing Old vs New Tax Regimes, standard deductions, Section 87A rebates, and 4% Health & Education Cess inside a retro-inspired LCD calculator chassis.",
    tags: [
      { name: "React", color: "blue-text-gradient" },
      { name: "TypeScript", color: "blue-text-gradient" },
      { name: "Three.js", color: "pink-text-gradient" },
      { name: "Tailwind", color: "green-text-gradient" },
    ],
    techStack: ["React JS", "TypeScript", "Three JS", "Tailwind CSS", "JavaScript"],
    liveUrl: PROJECT_LIVE_URLS.tax,
    sourceCodeLink: PROJECT_LIVE_URLS.tax,
    architecture: {
      problem:
        "Evaluating FY 25-26 slab thresholds, updated standard deductions, and Section 87A zero-tax eligibility across regimes is error-prone manually.",
      systemDesign: [
        "Dual-regime slab engine computes Old Regime (Rs. 50,000 standard deduction, 5L rebate) and FY 25-26 New Regime (Rs. 75,000 standard deduction, 12L taxable rebate).",
        "Applies marginal slab calculations plus 4% Health & Education Cess and formats an itemized tax breakdown.",
        "Mounted atop a live Three.js StarsCanvas backdrop with tactile physical-calculator visual affordances.",
      ],
      stackBreakdown: [
        { layer: "Tax Engine", detail: "Pure TypeScript slab calculators for Old & New FY 25-26 regimes + Section 87A" },
        { layer: "UI & 3D Backdrop", detail: "Tactile LCD calculator interface layered over StarsCanvas WebGL field" },
      ],
    },
  },
];

export { services, technologies, projects };
