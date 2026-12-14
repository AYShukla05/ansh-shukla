import type { ProjectEntry } from './sections'

// The array Choco Island's Project Harbour loops over to moor one candy ship
// per entry (each at its own numbered berth, name on the hull) — SmartKart is
// the only one today, but adding a second project later means appending here,
// nothing else. The harbour also keeps a couple of empty berths visible.
export const projects: ProjectEntry[] = [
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
]
