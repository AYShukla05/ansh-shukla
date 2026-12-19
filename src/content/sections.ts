import { projects } from './projects.ts'

export interface ContentLink {
  label: string
  href: string
}

export interface Stat {
  label: string
  value: string
  /** Surfaced in Hero's compact credibility strip */
  heroVisible?: boolean
}

export interface TagGroup {
  label: string
  tags: string[]
  /** Primary daily stack highlighted ahead of secondary tools on landing cards. */
  coreTags?: string[]
}

export interface TimelineEntry {
  period: string
  title: string
  description: string
  highlights?: string[]
}

export interface ProjectArchitectureStep {
  stage: string
  detail: string
}

export interface ProjectEntry {
  title: string
  description: string
  previewImage?: string
  previewAlt?: string
  metrics?: Stat[]
  architecture?: ProjectArchitectureStep[]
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
  stats?: Stat[]
  tagGroups?: TagGroup[]
  timeline?: TimelineEntry[]
  highlights?: string[]
  projects?: ProjectEntry[]
}

// Single source of truth for landing page and all 3D worlds.
export const siteMeta = {
  name: 'Ansh Shukla',
  roleEyebrow: 'Open to full-time roles · Gujarat, India · Remote or relocation',
  tagline: 'Full-stack developer: Angular depth, Django/FastAPI backends, and agentic AI systems',
  availabilityTitle: 'Available for full-time Full-Stack & AI Engineer roles',
  availabilityDetail:
    'Ready to join product or AI teams immediately — remote or willing to relocate.',
  email: 'ayshukla2001@gmail.com',
  resumePath: '/Ansh-Shukla-Resume.pdf',
}

export const sections: SectionContent[] = [
  {
    id: 'about',
    title: 'About',
    description:
      'I build resilient Angular frontends, typed Python APIs, and grounded AI workflows — turning complex product and domain requirements into maintainable, well-tested software.',
    highlights: [
      '3+ years shipping production Angular across defense, automotive, healthcare, and multi-tenant SaaS',
      'Built and deployed SmartKart (Django + Angular 20) and LoreTrace (async FastAPI + Angular 21) with pgvector RAG, agentic tool-calling, and 380+ automated tests',
      'Hands-on AI orchestration architecture covering MCP integrations, context engineering, retrieval evals, and n8n workflow automation',
      'Open to relocation',
    ],
    tags: [],
    stats: [
      { label: 'Experience', value: '3+ yrs', heroVisible: true },
      { label: 'Automated Tests', value: '380+', heroVisible: true },
      { label: 'GATE 2025 (CS & DA)', value: 'Qualified', heroVisible: true },
      { label: 'Mentored', value: '4+' },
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
      'A frontend-leaning full-stack toolkit spanning Angular UI architecture, Django/FastAPI backends, vector search, and multi-agent AI orchestration.',
    tags: [],
    tagGroups: [
      {
        label: 'Frontend',
        coreTags: ['Angular v8-21', 'TypeScript', 'RxJS', 'Signals', 'NgRx', 'Tailwind CSS'],
        tags: [
          'Angular v8-21',
          'TypeScript',
          'RxJS',
          'Signals',
          'NgRx',
          'Tailwind CSS',
          'JavaScript',
          'OnPush Change Detection',
          'SCSS',
          'Cesium.js',
          'React',
          'React Three Fiber',
          'Three.js',
        ],
      },
      {
        label: 'Backend',
        coreTags: ['Python', 'Django', 'FastAPI', 'PostgreSQL', 'SQLAlchemy'],
        tags: [
          'Python',
          'Django',
          'FastAPI',
          'PostgreSQL',
          'SQLAlchemy',
          'Django REST Framework',
          'Alembic',
          'JWT & RBAC',
          'REST API Design',
        ],
      },
      {
        label: 'AI & Orchestration',
        coreTags: [
          'RAG Pipelines',
          'pgvector (HNSW)',
          'LLM APIs (Claude, Groq)',
          'Multi-Agent Orchestration',
          'Model Context Protocol (MCP)',
        ],
        tags: [
          'RAG Pipelines',
          'pgvector (HNSW)',
          'LLM APIs (Claude, Groq)',
          'Multi-Agent Orchestration',
          'Model Context Protocol (MCP)',
          'Voyage & BGE Embeddings',
          'Context Engineering',
          'Retrieval & Grounding Evals',
          'n8n Workflow Automation',
          'Conversational Voice Agents',
        ],
      },
      {
        label: 'Cloud & Tooling',
        coreTags: ['AWS S3', 'Cloudflare Pages', 'Git/GitHub'],
        tags: ['AWS S3', 'Cloudflare Pages', 'Git/GitHub', 'Render', 'Neon'],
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
    projects,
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
    id: 'education',
    title: 'Education & Achievements',
    description: '',
    tags: [],
    links: [],
    timeline: [
      {
        period: '2018 to 2022',
        title: 'B.Tech Computer Engineering, CGPIT — Uka Tarsadia University',
        description: '',
        highlights: ['CGPA 8.81/10'],
      },
    ],
    stats: [
      { label: 'CGPA', value: '8.81/10' },
      { label: 'GATE 2025 (CS & Data Analytics)', value: 'Qualified' },
    ],
  },
  {
    id: 'contact',
    title: 'Contact',
    description: 'Based in Gujarat, India, open to relocation. Reach out by email or connect below.',
    tags: [],
    links: [
      { label: 'Email', href: 'mailto:ayshukla2001@gmail.com' },
      { label: 'LinkedIn', href: 'https://linkedin.com/in/ansh-shukla05' },
      { label: 'GitHub', href: 'https://github.com/AYShukla05' },
    ],
  },
]

export function getSection(id: string): SectionContent | undefined {
  return sections.find((s) => s.id === id)
}
