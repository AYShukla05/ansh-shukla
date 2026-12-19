import assert from 'node:assert/strict'
import {
  buildProjectCard,
  buildSystemInstruction,
  evaluateJobDescription,
  evaluateRoleFit,
  scopeAiSolution,
} from '../server/knowledge.ts'

const cases = [
  {
    name: 'Full-stack Angular + Django + AI JD scores strong day-one match',
    run() {
      const res = evaluateJobDescription(
        'Senior Full-Stack Engineer: Angular 20, TypeScript, Django, PostgreSQL, pgvector, RAG, AWS S3, Playwright',
      )
      assert.ok(res.coverageCount >= 5, `expected >=5 day-one matches, got ${res.coverageCount}`)
      assert.match(res.headline, /standout|day one/i)
      assert.ok(res.readyDayOne.every((r) => r.source && r.evidence.length > 10))
    },
  },
  {
    name: 'AI orchestration & automation JD cites MCP, n8n, RAG & evals',
    run() {
      const res = evaluateJobDescription(
        'AI Engineer: Model Context Protocol (MCP), n8n workflow automation, RAG, FastAPI, Claude, LLM evals',
      )
      const matched = new Set(res.readyDayOne.map((r) => r.skill))
      assert.ok(matched.has('MCP'), 'missing MCP')
      assert.ok(matched.has('Workflow Automation (n8n)'), 'missing n8n')
      assert.ok(matched.has('FastAPI'), 'missing FastAPI')
      assert.ok(matched.has('AI Evals'), 'missing AI Evals')
    },
  },
  {
    name: 'Adjacent stack (React/Next.js/Node/OpenAI) lands in fast ramp-up constructively',
    run() {
      const res = evaluateJobDescription('Frontend & AI role using Next.js, OpenAI API, LangChain, Redis, Docker')
      assert.ok(res.rampCount >= 3, `expected >=3 adjacent ramp-up skills, got ${res.rampCount}`)
      assert.ok(res.fastRampUp.every((r) => r.note.length > 20))
    },
  },
  {
    name: 'Unrelated stack (Swift/iOS/Rust/Go) handled honestly without fabricating skills',
    run() {
      const res = evaluateJobDescription('Mobile Systems Engineer: Swift, iOS, Kotlin, Rust, Go')
      assert.equal(res.coverageCount, 0, 'should not claim unverified mobile/systems skills')
      assert.ok(res.notYetListed.length >= 3, 'should transparently list unlisted skills')
    },
  },
  {
    name: 'Empty / minimal JD falls back smoothly to general strengths',
    run() {
      const res = evaluateJobDescription('Hiring a strong builder for our growing product team')
      assert.ok(res.readyDayOne.length >= 3)
      assert.ok(res.topProofPoints.length >= 2)
    },
  },
  {
    name: 'evaluateRoleFit deduplicates case-insensitive skills cleanly',
    run() {
      const res = evaluateRoleFit('Full-Stack Dev', ['angular', 'Angular', 'TypeScript', 'typescript'])
      assert.equal(res.totalCount, 2)
    },
  },
  {
    name: 'scopeAiSolution routes docs/RAG question to LoreTrace',
    run() {
      const card = scopeAiSolution('Help us build a searchable internal docs & FAQ assistant with citations')
      assert.equal(card.referenceProject, 'LoreTrace')
      assert.ok(card.outcomes.length >= 2)
      assert.ok(card.citations.includes('project:LoreTrace'))
    },
  },
  {
    name: 'scopeAiSolution routes e-commerce goal to SmartKart',
    run() {
      const card = scopeAiSolution('Upgrade our online store catalog search and seller product listings')
      assert.equal(card.referenceProject, 'SmartKart')
      assert.ok(card.citations.includes('project:SmartKart'))
    },
  },
  {
    name: 'scopeAiSolution routes workflow/automation goal to practical automation',
    run() {
      const card = scopeAiSolution('Automate lead email triage, booking, and n8n workflows')
      assert.match(card.goalTitle, /Automation/i)
      assert.ok(card.provenBlocks.length >= 3)
    },
  },
  {
    name: 'Project cards resolve verified preview images and live URLs',
    run() {
      for (const title of ['SmartKart', 'LoreTrace', 'Interactive Portfolio Worlds']) {
        const card = buildProjectCard(title)
        assert.ok(card, `missing card for ${title}`)
        assert.ok(card.previewImage.startsWith('/projects/'), `invalid image for ${title}`)
        assert.ok(card.metrics.length >= 2, `missing metrics for ${title}`)
        assert.ok(card.liveUrl && card.liveUrl.startsWith('https://'), `missing https link for ${title}`)
      }
    },
  },
  {
    name: 'Full system instruction includes verified proof & never leaks phone numbers',
    run() {
      const full = buildSystemInstruction({ surface: 'landing' }, 'full')
      assert.ok(full.includes('380+'), 'missing test count')
      assert.ok(full.includes('GATE 2025'), 'missing GATE 2025')
      assert.ok(full.includes('75%'), 'missing LoreTrace eval metric')
      assert.ok(!/\+?\d[\d\s()-]{8,}\d/.test(full.replace(/2018–2022|2018 to 2022/g, '')), 'unexpected phone-like digits in prompt')
    },
  },
  {
    name: 'Compact system instruction stays tight for free-tier TPM limits',
    run() {
      const compact = buildSystemInstruction({ surface: 'choco-island', lightingMode: 'golden' }, 'compact')
      assert.ok(compact.length < 7500, `compact prompt too large: ${compact.length} chars`)
      assert.ok(compact.includes('Bonbon Isle'))
      assert.ok(compact.includes('ayshukla2001@gmail.com'))
    },
  },
  {
    name: 'System instruction prohibits inventing certificates or revenue metrics',
    run() {
      const full = buildSystemInstruction({ surface: 'landing' }, 'full')
      assert.match(full, /never invent/i)
      assert.match(full, /verified record/i)
    },
  },
  {
    name: 'Role-fit citation sources always map to valid portfolio sections or projects',
    run() {
      const res = evaluateJobDescription('Angular, FastAPI, Django, PostgreSQL, pgvector, RAG, Celery, n8n')
      const validPrefixes = new Set(['about', 'skills', 'experience', 'education', 'contact', 'project'])
      for (const hit of res.readyDayOne) {
        const root = hit.source.split(':')[0]
        assert.ok(validPrefixes.has(root), `unexpected citation source: ${hit.source}`)
      }
    },
  },
]

let passed = 0
let failed = 0
for (const test of cases) {
  try {
    test.run()
    console.log(`PASS  ${test.name}`)
    passed++
  } catch (err) {
    console.error(`FAIL  ${test.name}`)
    console.error('      ', err instanceof Error ? err.message : err)
    failed++
  }
}

console.log(`\nEval summary: ${passed}/${cases.length} passed, ${failed} failed.`)
if (failed > 0) process.exit(1)
