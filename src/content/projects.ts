import type { ProjectEntry } from './sections.ts'

// Single source of truth for standalone flagship Projects across the landing page
// and every 3D world gallery (one display spawns dynamically per entry).
export const projects: ProjectEntry[] = [
  {
    title: 'SmartKart',
    description:
      'A full-stack, multi-role e-commerce platform built on Django and Angular 20 with semantic search, agentic seller workflows, and a multi-turn buyer assistant.',
    previewImage: '/projects/smartkart.jpg',
    previewAlt: 'Live SmartKart storefront homepage featuring product search, category filters, currency selector, and Browse All Products button',
    metrics: [
      { value: '208', label: 'Automated Tests' },
      { value: '20+', label: 'REST Endpoints' },
      { value: '11', label: 'AI Read Tools' },
      { value: '3 Roles', label: 'JWT RBAC' },
    ],
    architecture: [
      { stage: 'Frontend', detail: 'Angular 20 · Signals · OnPush' },
      { stage: 'API', detail: '6 Django Apps · Atomic Checkout' },
      { stage: 'Data', detail: 'PostgreSQL · pgvector · S3' },
      { stage: 'AI', detail: 'Voyage · Claude Haiku 4.5' },
    ],
    highlights: [
      'Multi-role access for Buyer, Seller, and Admin across 6 Django apps and 20+ REST endpoints, with role-aware API responses and JWT RBAC',
      'Concurrency-safe checkout using transaction.atomic() and select_for_update(), price snapshotting at purchase time, and multi-currency INR display conversion',
      'Presigned AWS S3 uploads with client-side WebP conversion and 100% standalone OnPush Angular 20 components with signal-based cart rollback',
      'Semantic search via Voyage embeddings and pgvector HNSW indexing tuned against a 15-case eval harness',
      'Agentic seller assistant (Claude Haiku 4.5, 11 read tools + propose-confirm mutations) and multi-turn buyer assistant combining RAG, tool calling, and conversation memory',
      'Verified by 208 automated tests (167 backend, 41 frontend) covering auth, concurrency, role isolation, and tool loops',
    ],
    tags: [
      'Django',
      'Angular 20',
      'PostgreSQL',
      'pgvector',
      'Voyage Embeddings',
      'Claude Haiku 4.5',
      'Agentic AI',
    ],
    links: [
      { label: 'Live Site', href: 'https://smartkart.pages.dev' },
      { label: 'API Docs', href: 'https://smartkart-backend-p74d.onrender.com/api/docs/' },
      { label: 'Frontend Repo', href: 'https://github.com/AYShukla05/smartkart-frontend' },
      { label: 'Backend Repo', href: 'https://github.com/AYShukla05/smartkart-backend' },
    ],
  },
  {
    title: 'LoreTrace',
    description:
      'An async worldbuilding & story-lore consistency platform powered by FastAPI, PostgreSQL + pgvector, and Angular 21 with grounded RAG Q&A and contradiction detection.',
    previewImage: '/projects/loretrace.jpg',
    previewAlt: 'Live LoreTrace light-mode interface displaying Buddhist, Celtic, Egyptian, and Greek source collections with a grounded Ask a question bar',
    metrics: [
      { value: '180+', label: 'Backend Tests' },
      { value: 'HNSW', label: 'Hybrid RAG' },
      { value: 'Skip-Lock', label: 'Async Queue' },
      { value: 'Cited', label: 'Q&A & Checks' },
    ],
    architecture: [
      { stage: 'Frontend', detail: 'Angular 21 · Graphs & Timelines' },
      { stage: 'API', detail: 'Async FastAPI · SQLAlchemy 2.0' },
      { stage: 'Queue & DB', detail: 'Postgres Skip-Locked · pgvector' },
      { stage: 'AI', detail: 'BGE-small · Groq Inference' },
    ],
    highlights: [
      'Async FastAPI + SQLAlchemy 2.0 + Alembic backend with background worker queue using PostgreSQL SELECT ... FOR UPDATE SKIP LOCKED',
      'Hybrid lore indexing and semantic retrieval with BGE-small embeddings and pgvector HNSW similarity search',
      'Grounded Q&A and automated lore contradiction detection powered by Groq LLM inference with strict source citations',
      'Modular standalone Angular 21 frontend with universe/timeline workspaces, character & faction graphs, and live ingestion status',
      '180+ automated backend tests validating ingestion pipelines, queue locking semantics, and retrieval grounding',
    ],
    tags: [
      'FastAPI',
      'Angular 21',
      'SQLAlchemy',
      'Alembic',
      'PostgreSQL',
      'pgvector',
      'BGE Embeddings',
      'Groq',
    ],
    links: [
      { label: 'Live Site', href: 'https://loretrace.pages.dev' },
      { label: 'Frontend Repo', href: 'https://github.com/AYShukla05/loretrace-frontend' },
      { label: 'Backend Repo', href: 'https://github.com/AYShukla05/loretrace-backend' },
    ],
  },
]

export interface BuildNote {
  eyebrow: string
  title: string
  description: string
  metrics: { value: string; label: string }[]
  highlights: string[]
  tags: string[]
  sourceUrl: string
  sourceLabel: string
}

// Rendered separately in BuildNotesSection ("About This Build") below Contact,
// keeping the flagship Projects section strictly focused on standalone products.
export const portfolioBuildNote: BuildNote = {
  eyebrow: 'Architecture & Craft',
  title: 'About This Build',
  description:
    'Built as a fast, readable React 19 + TypeScript portfolio shell paired with three lazy-loaded procedural WebGL worlds (Bonbon Isle, Aurora Isle, and Aether Sky-Forge), custom GLSL shaders, synthesized Web Audio, and a live AI representative.',
  metrics: [
    { value: '3', label: 'Playable Worlds' },
    { value: '100%', label: 'Procedural Assets' },
    { value: 'GLSL', label: 'Custom Shaders' },
    { value: 'E2E', label: 'Playwright Suite' },
  ],
  highlights: [
    'Code-split Three.js and diorama chunks stay off the initial landing bundle, preloading in the background and staging off-screen until live WebGL frames commit',
    'Single-source typed profile schema drives both the readable landing page and every 3D world landmark without duplicated copy',
    'Procedural Web Audio unlocked strictly on user gesture with zone-reactive ambience, plus on-demand voice dictation triggered only when clicking the mic button',
    'Verified end-to-end by an automated Playwright smoke suite checking layout, console cleanliness, accessibility targets, and world entry',
  ],
  tags: [
    'React 19',
    'TypeScript',
    'Three.js',
    'React Three Fiber',
    'GLSL',
    'Web Audio API',
    'GSAP',
    'Playwright',
  ],
  sourceUrl: 'https://github.com/AYShukla05/ansh-shukla',
  sourceLabel: 'View Source ↗',
}
