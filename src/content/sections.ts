export interface ContentLink {
  label: string
  href: string
}

export interface Stat {
  label: string
  value: string
  /** Also surfaced in the Hero's compact credibility strip, not just the
   * fuller stat grid (SectionBody / in-world panel) — only the
   * highest-signal facts belong right under the name, not every resume
   * detail. */
  heroVisible?: boolean
}

export interface TagGroup {
  label: string
  tags: string[]
}

export interface TimelineEntry {
  period: string
  title: string
  description: string
  /** Bullet points with the specific, scannable detail, kept separate from `description` so a role reads as a short line plus a real list, not one dense paragraph. */
  highlights?: string[]
}

export interface ProjectEntry {
  title: string
  description: string
  highlights?: string[]
  tags: string[]
  links: ContentLink[]
}

export interface SectionContent {
  id: string
  title: string
  description: string
  tags: string[]
  links: ContentLink[]
  /** A few label/value facts, used on About. */
  stats?: Stat[]
  /** Grouped tags with a label per group, used on Skills instead of the flat `tags` list. */
  tagGroups?: TagGroup[]
  /** Period/title/description entries, used on Experience instead of a single description. */
  timeline?: TimelineEntry[]
  /** Bullet points expanding on `description`, same reasoning as TimelineEntry.highlights. */
  highlights?: string[]
  /** Individual project write-ups, used on the Projects section instead of
   * treating the section itself as one project — SmartKart is the first
   * entry, not the section's own identity, so more can be added later
   * without renaming anything. */
  projects?: ProjectEntry[]
}

// This is the single source of truth for both the 3D content panels and
// the accessible fallback page. Do not duplicate this data elsewhere.
export const siteMeta = {
  name: 'Ansh Shukla',
  tagline: 'Full-stack developer: Angular depth, Django backend, LLM-powered features',
}

export const sections: SectionContent[] = [
  {
    id: 'about',
    title: 'About',
    description: 'Full-stack developer with frontend depth, based in Gujarat, India.',
    highlights: [
      '3+ years shipping production Angular across defense, automotive, healthcare, and e-commerce',
      'Designed and deployed a live full-stack e-commerce platform with a four-phase AI feature set: semantic search, agentic tool-calling, and multi-turn conversation memory',
      'Open to relocation',
    ],
    tags: [],
    stats: [
      { label: 'Experience', value: '3+ yrs', heroVisible: true },
      { label: 'Mentored', value: '4+', heroVisible: true },
      { label: 'GATE 2025 (CS & DA)', value: 'Qualified', heroVisible: true },
      { label: 'CGPA', value: '8.81/10' },
      { label: 'Tests Written', value: '179' },
    ],
    links: [
      { label: 'LinkedIn', href: 'https://linkedin.com/in/ansh-shukla05' },
      { label: 'GitHub', href: 'https://github.com/AYShukla05' },
    ],
  },
  {
    id: 'skills',
    title: 'Skills',
    description:
      'A frontend-leaning full-stack toolkit, spanning Angular UI architecture and state management through Django REST APIs to LLM-powered features.',
    tags: [],
    tagGroups: [
      {
        label: 'Frontend',
        tags: [
          'Angular v8-20',
          'TypeScript',
          'JavaScript',
          'RxJS',
          'Signals',
          'NgRx',
          'OnPush Change Detection',
          'SCSS',
          'Tailwind CSS',
          'Cesium.js',
        ],
      },
      {
        label: 'Backend',
        tags: ['Python', 'Django', 'Django REST Framework', 'JWT', 'PostgreSQL', 'REST API Design', 'RBAC'],
      },
      {
        label: 'AI',
        tags: [
          'Voyage Embeddings',
          'pgvector',
          'HNSW Indexing',
          'RAG Pipelines',
          'LLM API Integration',
          'Function Calling',
          'Agentic Tool Loops',
          'Multi-Turn Conversation Memory',
          'Streaming',
        ],
      },
      {
        label: 'Cloud',
        tags: ['AWS S3', 'Cloudflare Pages', 'Render', 'Neon', 'Git/GitHub'],
      },
    ],
    links: [],
  },
  {
    id: 'project',
    title: 'Projects',
    description: '',
    tags: [],
    links: [],
    projects: [
      {
        title: 'SmartKart',
        description: 'A full-stack, multi-role e-commerce platform built on Django and Angular 20.',
        highlights: [
          'Multi-role access for Buyer, Seller, and Admin across 6 Django apps and 20+ REST endpoints, with role-aware API responses',
          'Concurrency-safe checkout using transaction.atomic() and select_for_update(), with price snapshotted at purchase time and 404 (not 403) responses preserving ownership isolation',
          'Presigned S3 uploads with client-side WebP conversion',
          'JWT-claim-based RBAC with isolated data access per role',
          '100% standalone Angular components with OnPush change detection and lazy loading, an auth interceptor queuing concurrent 401s during token refresh, and signal-based cart rollback on error',
          'LLM-powered description generation with streaming responses',
          'Semantic search via Voyage embeddings and pgvector HNSW indexing, tuned against a 15-case eval harness',
          'Agentic seller assistant with 11 read tools and propose-confirm mutations',
          'Multi-turn buyer assistant composing RAG, tool-calling, and conversation memory',
          'Verified against 179 tests (138 backend, 41 frontend), covering auth, concurrency, role isolation, tool-calling loops, and multi-turn conversation integrity',
        ],
        tags: ['Django', 'Angular 20', 'PostgreSQL', 'JWT / RBAC', 'Voyage Embeddings', 'pgvector', 'Agentic AI'],
        links: [
          { label: 'Live Site', href: 'https://smartkart-frontend.pages.dev' },
          { label: 'Frontend Repo', href: 'https://github.com/AYShukla05/smartkart-frontend' },
          { label: 'Backend Repo', href: 'https://github.com/AYShukla05/smartkart-backend' },
        ],
      },
    ],
  },
  {
    id: 'experience',
    title: 'Experience',
    description:
      '3+ years across a freelance multi-tenant SaaS platform and a full-time role spanning defense, automotive, and mentorship.',
    tags: [],
    timeline: [
      {
        period: 'Oct 2024 to Present',
        title: 'Freelance Software Developer',
        description:
          'Built and maintained a multi-tenant Angular platform across 15+ regional sites from a single codebase.',
        highlights: [
          'Thousands of active users, with individual sites exceeding 5,700',
          'Owned the Angular 15-to-20 migration end-to-end, including dependency conflicts, deprecated API refactors, and feature parity across tenants',
          'Delivered Google Maps integration, FullCalendar scheduling, drag-and-drop UI, and real-time search',
          'Built RBAC admin dashboards',
          'Built a Python/Flask wellness platform covering fitness tracking and mental health features',
        ],
      },
      {
        period: 'Jun 2022 to Aug 2024',
        title: 'Software Developer, LANet Team Software Solutions',
        description: 'Software developer across defense, automotive, and mentorship work.',
        highlights: [
          'Built real-time 3D globe visualization with Cesium.js for a defense application, with dynamic entity tracking on a live world map in a data-intensive Angular frontend',
          'Led Angular architecture on an automotive project: state management decisions (NgRx vs. services/subjects), module boundaries, and component structure, adopted team-wide',
          'Drove an Angular 8-to-14 migration, achieving about 30% rendering performance improvement through change detection optimization and trackBy on large dynamic lists',
          'Mentored 4+ junior developers through structured code reviews in an agile environment, raising team-wide consistency in component design and API error handling',
        ],
      },
    ],
    links: [],
  },
  {
    id: 'contact',
    title: 'Contact',
    description: 'Based in Gujarat, India, open to relocation. Reach out by email or connect below.',
    tags: [],
    links: [
      { label: 'Email (ayshukla2001@gmail.com)', href: 'mailto:ayshukla2001@gmail.com' },
      { label: 'Phone (+91-7490973468)', href: 'tel:+917490973468' },
      { label: 'LinkedIn', href: 'https://linkedin.com/in/ansh-shukla05' },
      { label: 'GitHub', href: 'https://github.com/AYShukla05' },
    ],
  },
]

export function getSection(id: string): SectionContent | undefined {
  return sections.find((s) => s.id === id)
}
