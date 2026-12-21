import { GoogleGenAI } from '@google/genai'
import type { Request, Response } from 'express'
import {
  buildProjectCard,
  buildSystemInstruction,
  CHOCO_LIGHTING_MODES,
  evaluateJobDescription,
  evaluateRoleFit,
  ICE_SKY_MOODS,
  matchProjectTitle,
  scopeAiSolution,
  VALID_PROJECT_TITLES,
  VALID_SECTION_IDS,
  VALID_SURFACE_IDS,
  VALID_WORLD_DISTRICTS,
  type AiSolutionCardPayload,
  type CompanionSurface,
  type ProjectCardPayload,
  type PromptBudget,
  type RoleFitEvaluation,
  type WorldGuideContext,
} from './knowledge.ts'
import {
  checkRateLimit,
  deleteSession,
  getCompactCanonicalSlice,
  getOrCreateSession,
  saveSessionTurn,
  type CanonicalMessage,
  type CanonicalToolCall,
} from './sessions.ts'

const MAX_MESSAGE_CHARS = 1500
const MAX_JD_CHARS = 6000
const MAX_TOOL_ROUNDS = 3
const ROUND_TIMEOUT_MS = 28_000

// Fixed, hardcoded card-free upstream endpoints (never accept URLs from client input).
const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions'
const OPENROUTER_CHAT_URL = 'https://openrouter.ai/api/v1/chat/completions'

interface ProviderStage {
  id: string
  kind: 'gemini' | 'openai-compat'
  model: string
  label: string
  envKey: 'GEMINI_API_KEY' | 'GROQ_API_KEY' | 'OPENROUTER_API_KEY'
  endpoint?: string
  budget: PromptBudget
}

const PROVIDER_STAGES: readonly ProviderStage[] = [
  {
    id: 'gemini-hydrogen',
    kind: 'gemini',
    model: 'gemini-4-hydrogen',
    label: 'Gemini',
    envKey: 'GEMINI_API_KEY',
    budget: 'full',
  },
  {
    id: 'gemini-lite',
    kind: 'gemini',
    model: 'gemini-3.5-flash-lite',
    label: 'Gemini Lite',
    envKey: 'GEMINI_API_KEY',
    budget: 'full',
  },
  {
    id: 'groq-gpt-oss',
    kind: 'openai-compat',
    model: 'openai/gpt-oss-20b',
    label: 'Groq',
    envKey: 'GROQ_API_KEY',
    endpoint: GROQ_CHAT_URL,
    budget: 'compact',
  },
  {
    id: 'groq-qwen',
    kind: 'openai-compat',
    model: 'qwen/qwen3.8-27b',
    label: 'Groq',
    envKey: 'GROQ_API_KEY',
    endpoint: GROQ_CHAT_URL,
    budget: 'compact',
  },
  {
    id: 'openrouter-free',
    kind: 'openai-compat',
    model: 'openrouter/free',
    label: 'OpenRouter',
    envKey: 'OPENROUTER_API_KEY',
    endpoint: OPENROUTER_CHAT_URL,
    budget: 'compact',
  },
]

// Short per-stage cooldowns so exhausted stages are skipped immediately until recovery.
const stageCooldownUntil = new Map<string, number>()

function isStageConfigured(stage: ProviderStage): boolean {
  return Boolean(process.env[stage.envKey]?.trim())
}

function isStageInCooldown(stage: ProviderStage, now = Date.now()): boolean {
  const until = stageCooldownUntil.get(stage.id)
  if (!until) return false
  if (now >= until) {
    stageCooldownUntil.delete(stage.id)
    return false
  }
  return true
}

function markStageCooldown(stage: ProviderStage, durationMs: number): void {
  stageCooldownUntil.set(stage.id, Date.now() + durationMs)
}

function getEligibleStages(): ProviderStage[] {
  const now = Date.now()
  return PROVIDER_STAGES.filter((s) => isStageConfigured(s) && !isStageInCooldown(s, now))
}

let cachedGemini: { key: string; ai: GoogleGenAI } | null = null

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim()
  if (!apiKey) return null
  if (!cachedGemini || cachedGemini.key !== apiKey) {
    cachedGemini = {
      key: apiKey,
      ai: new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      }),
    }
  }
  return cachedGemini.ai
}

interface ToolDef {
  name: string
  description: string
  compactDescription: string
  parameters: Record<string, unknown>
}

const TOOL_DEFS: readonly ToolDef[] = [
  {
    name: 'navigate_landing_section',
    description:
      'Smoothly scrolls the portfolio landing page to a section (or exits the 3D world back to that section).',
    compactDescription: 'Scroll to a landing section.',
    parameters: {
      type: 'object',
      properties: {
        section_id: { type: 'string', enum: [...VALID_SECTION_IDS] },
      },
      required: ['section_id'],
    },
  },
  {
    name: 'inspect_project',
    description:
      'Shows a plain-English project preview card and spotlights that project on the landing page or inside the active 3D world. Call for one specific project at a time.',
    compactDescription: 'Spotlight one project & show its card.',
    parameters: {
      type: 'object',
      properties: {
        project_title: { type: 'string', enum: VALID_PROJECT_TITLES },
      },
      required: ['project_title'],
    },
  },
  {
    name: 'enter_world',
    description: 'Opens a playable 3D world (choco-island, ice-island, or origami-grove) or returns to the landing overview.',
    compactDescription: 'Open a 3D world or return to landing.',
    parameters: {
      type: 'object',
      properties: {
        world_id: { type: 'string', enum: ['choco-island', 'ice-island', 'origami-grove', 'landing'] },
      },
      required: ['world_id'],
    },
  },
  {
    name: 'guide_in_world',
    description:
      'Controls live exploration inside the active 3D world: start/stop tour, visit a district, visit summit, change lighting/sky, or celebrate.',
    compactDescription: 'Guide visitor inside active 3D world.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['start_tour', 'stop_tour', 'visit_district', 'visit_summit', 'set_lighting', 'celebrate'],
        },
        district_id: { type: 'string', enum: [...VALID_WORLD_DISTRICTS] },
        open_panel: { type: 'boolean' },
        lighting_mode: { type: 'string', enum: [...CHOCO_LIGHTING_MODES, ...ICE_SKY_MOODS] },
      },
      required: ['action'],
    },
  },
  {
    name: 'evaluate_role_fit',
    description:
      'Checks a role and list of skills against Ansh Shukla’s verified resume & projects, rendering a positive Why Ansh Fits card with ready-day-one strengths and fast ramp-up notes.',
    compactDescription: 'Check role/skills fit & show fit card.',
    parameters: {
      type: 'object',
      properties: {
        role_focus: { type: 'string' },
        required_skills: { type: 'array', items: { type: 'string' } },
      },
      required: ['role_focus', 'required_skills'],
    },
  },
  {
    name: 'scope_ai_solution',
    description:
      'Maps a business owner or client’s goal (e.g., automating support, searchable docs, e-commerce AI, workflow automation, custom web app) to proven capabilities Ansh has shipped, showing a plain-English How Ansh Can Help card.',
    compactDescription: 'Map a client goal to proven AI capabilities.',
    parameters: {
      type: 'object',
      properties: {
        business_goal: { type: 'string' },
      },
      required: ['business_goal'],
    },
  },
  {
    name: 'open_contact_action',
    description: 'Copies Ansh’s email, highlights the downloadable resume PDF, or jumps to Contact.',
    compactDescription: 'Copy email, show resume, or open contact.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['copy_email', 'highlight_resume', 'open_contact'] },
      },
      required: ['action'],
    },
  },
]

const GEMINI_TOOLS = TOOL_DEFS.map((t) => ({
  type: 'function' as const,
  name: t.name,
  description: t.description,
  parameters: t.parameters,
}))

const OPENAI_COMPACT_TOOLS = TOOL_DEFS.map((t) => ({
  type: 'function' as const,
  function: {
    name: t.name,
    description: t.compactDescription,
    parameters: t.parameters,
  },
}))

export interface ClientActionPayload {
  type: 'navigate_section' | 'inspect_project' | 'enter_world' | 'world_guide' | 'contact_action'
  sectionId?: string
  projectTitle?: string
  worldId?: string
  guideAction?: string
  districtId?: string
  openPanel?: boolean
  lightingMode?: string
  contactAction?: string
}

export type RoleFitCardPayload = { kind: 'role_fit' } & RoleFitEvaluation
export type InlineCardPayload = RoleFitCardPayload | ProjectCardPayload | AiSolutionCardPayload

interface ExecutedTool {
  label: string
  args: Record<string, unknown>
  result: Record<string, unknown>
  clientAction?: ClientActionPayload
  card?: InlineCardPayload
  cardKey?: string
  citations?: string[]
  moodHint?: 'acting' | 'happy'
}

function parseToolArgs(raw: unknown): Record<string, unknown> {
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {}
    } catch {
      return {}
    }
  }
  if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
    return raw as Record<string, unknown>
  }
  return {}
}

export function sanitizeString(value: unknown, maxLen = 80): string {
  if (typeof value !== 'string') return ''
  let out = ''
  for (let i = 0; i < value.length && out.length < maxLen + 8; i++) {
    const code = value.charCodeAt(i)
    if ((code <= 0x1f && code !== 0x09 && code !== 0x0a && code !== 0x0d) || code === 0x7f) continue
    out += value[i]
  }
  return out.trim().slice(0, maxLen)
}

function sanitizeContext(raw: unknown): WorldGuideContext {
  const obj = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}
  const rawSurface = sanitizeString(obj.surface, 32) as CompanionSurface
  const surface: CompanionSurface = VALID_SURFACE_IDS.has(rawSurface) ? rawSurface : 'landing'
  const rawSection = sanitizeString(obj.openSection, 32)
  const rawLandmark = sanitizeString(obj.nearLandmark, 48)
  const rawLighting = sanitizeString(obj.lightingMode, 24)
  const rawSky = sanitizeString(obj.skyMood, 24)
  const rawVisited =
    typeof obj.visitedCount === 'number' && Number.isFinite(obj.visitedCount)
      ? Math.max(0, Math.min(7, Math.floor(obj.visitedCount)))
      : undefined

  return {
    surface,
    openSection: (VALID_SECTION_IDS as readonly string[]).includes(rawSection) ? rawSection : null,
    nearLandmark: rawLandmark || null,
    visitedCount: rawVisited,
    lightingMode: (CHOCO_LIGHTING_MODES as readonly string[]).includes(rawLighting) ? rawLighting : null,
    skyMood: (ICE_SKY_MOODS as readonly string[]).includes(rawSky) ? rawSky : null,
  }
}

function toRoleFitCard(evaluation: RoleFitEvaluation): RoleFitCardPayload {
  return { kind: 'role_fit', ...evaluation }
}

function executeTool(name: string, rawArgs: unknown, ctx: WorldGuideContext): ExecutedTool {
  const args = parseToolArgs(rawArgs)

  if (name === 'navigate_landing_section') {
    const sectionId = sanitizeString(args.section_id, 32)
    if (!(VALID_SECTION_IDS as readonly string[]).includes(sectionId)) {
      return { label: 'Section lookup', args, result: { ok: false, error: 'Unknown section_id' } }
    }
    const labelMap: Record<string, string> = {
      about: 'About',
      worlds: 'Interactive Worlds',
      project: 'Projects',
      skills: 'Skills',
      experience: 'Experience',
      education: 'Education',
      contact: 'Contact',
    }
    return {
      label: `Scrolled to ${labelMap[sectionId] ?? sectionId}`,
      args: { section_id: sectionId },
      result: { ok: true, navigated_to: sectionId, exited_world: ctx.surface !== 'landing' },
      clientAction: { type: 'navigate_section', sectionId },
      citations: [sectionId],
      moodHint: 'acting',
    }
  }

  if (name === 'inspect_project') {
    const matched = matchProjectTitle(sanitizeString(args.project_title, 80))
    if (!matched) {
      return {
        label: 'Project lookup',
        args,
        result: { ok: false, error: `Unknown project. Available: ${VALID_PROJECT_TITLES.join(', ')}` },
      }
    }
    const card = buildProjectCard(matched)
    return {
      label: ctx.surface === 'landing' ? `Highlighted ${matched}` : `Opened ${matched} on the island`,
      args: { project_title: matched },
      result: { ok: true, project: matched, surface: ctx.surface, outcome: card?.outcome },
      clientAction: { type: 'inspect_project', projectTitle: matched },
      card: card ?? undefined,
      cardKey: `project:${matched}`,
      citations: [`project:${matched}`],
      moodHint: 'acting',
    }
  }

  if (name === 'enter_world') {
    const worldId = sanitizeString(args.world_id, 32)
    if (!VALID_SURFACE_IDS.has(worldId as CompanionSurface)) {
      return { label: 'World lookup', args, result: { ok: false, error: 'Unknown world_id' } }
    }
    const worldName =
      worldId === 'choco-island'
        ? 'Bonbon Isle'
        : worldId === 'ice-island'
          ? 'Aurora Isle'
          : worldId === 'origami-grove'
            ? 'Origami Grove'
            : 'Landing Overview'
    return {
      label: worldId === 'landing' ? 'Returned to portfolio page' : `Opened ${worldName}`,
      args: { world_id: worldId },
      result: { ok: true, destination: worldId, name: worldName },
      clientAction: { type: 'enter_world', worldId },
      moodHint: 'happy',
    }
  }

  if (name === 'guide_in_world') {
    if (ctx.surface === 'landing') {
      return {
        label: 'World guide',
        args,
        result: {
          ok: false,
          error: 'Visitor is on the main page. Call enter_world (choco-island, ice-island, or origami-grove) first.',
        },
      }
    }
    const action = sanitizeString(args.action, 32)
    const districtId = sanitizeString(args.district_id, 32)
    const openPanel = args.open_panel === true
    const lightingMode = sanitizeString(args.lighting_mode, 24)

    if (action === 'start_tour') {
      return {
        label: 'Started guided tour',
        args: { action },
        result: { ok: true, action, world: ctx.surface },
        clientAction: { type: 'world_guide', guideAction: 'start_tour' },
        moodHint: 'happy',
      }
    }
    if (action === 'stop_tour') {
      return {
        label: 'Paused guided tour',
        args: { action },
        result: { ok: true, action, world: ctx.surface },
        clientAction: { type: 'world_guide', guideAction: 'stop_tour' },
        moodHint: 'acting',
      }
    }
    if (action === 'visit_summit') {
      const summit =
        ctx.surface === 'choco-island'
          ? 'Cherry Summit'
          : ctx.surface === 'origami-grove'
            ? 'Crane Summit'
            : 'Southern Alps Summit'
      return {
        label: `Headed to ${summit}`,
        args: { action },
        result: { ok: true, action, destination: summit },
        clientAction: { type: 'world_guide', guideAction: 'visit_summit' },
        moodHint: 'happy',
      }
    }
    if (action === 'celebrate') {
      return {
        label: 'Quick celebration hop',
        args: { action },
        result: { ok: true, action },
        clientAction: { type: 'world_guide', guideAction: 'celebrate' },
        moodHint: 'happy',
      }
    }
    if (action === 'visit_district') {
      if (!(VALID_WORLD_DISTRICTS as readonly string[]).includes(districtId)) {
        return { label: 'Landmark lookup', args, result: { ok: false, error: 'Unknown district_id' } }
      }
      const nice = districtId.charAt(0).toUpperCase() + districtId.slice(1)
      return {
        label: `Headed to ${nice}`,
        args: { action, district_id: districtId, open_panel: openPanel },
        result: { ok: true, action, district_id: districtId, open_panel: openPanel },
        clientAction: { type: 'world_guide', guideAction: 'visit_district', districtId, openPanel },
        citations: [districtId],
        moodHint: 'acting',
      }
    }
    if (action === 'set_lighting') {
      if (ctx.surface === 'choco-island') {
        const mapped = lightingMode === 'midnight' ? 'twilight' : lightingMode === 'alpenglow' ? 'golden' : lightingMode
        if (!(CHOCO_LIGHTING_MODES as readonly string[]).includes(mapped)) {
          return {
            label: 'Sky lighting',
            args,
            result: { ok: false, error: 'Bonbon Isle supports morning, golden, or twilight.' },
          }
        }
        return {
          label: `Shifted sky to ${mapped}`,
          args: { action, lighting_mode: mapped },
          result: { ok: true, world: 'choco-island', lighting_mode: mapped },
          clientAction: { type: 'world_guide', guideAction: 'set_lighting', lightingMode: mapped },
          moodHint: 'happy',
        }
      }
      if (ctx.surface === 'origami-grove') {
        const mapped =
          lightingMode === 'twilight' || lightingMode === 'midnight'
            ? 'dusk'
            : lightingMode === 'alpenglow'
              ? 'golden'
              : lightingMode
        if (!['morning', 'golden', 'dusk'].includes(mapped)) {
          return {
            label: 'Sky lighting',
            args,
            result: { ok: false, error: 'Origami Grove supports morning, golden, or dusk.' },
          }
        }
        return {
          label: `Shifted lighting to ${mapped}`,
          args: { action, lighting_mode: mapped },
          result: { ok: true, world: 'origami-grove', lighting_mode: mapped },
          clientAction: { type: 'world_guide', guideAction: 'set_lighting', lightingMode: mapped },
          moodHint: 'happy',
        }
      }
      const mapped =
        lightingMode === 'golden' || lightingMode === 'morning'
          ? 'alpenglow'
          : lightingMode === 'twilight'
            ? 'midnight'
            : lightingMode
      if (!(ICE_SKY_MOODS as readonly string[]).includes(mapped)) {
        return {
          label: 'Sky lighting',
          args,
          result: { ok: false, error: 'Aurora Isle supports midnight or alpenglow.' },
        }
      }
      return {
        label: `Shifted sky to ${mapped}`,
        args: { action, lighting_mode: mapped },
        result: { ok: true, world: 'ice-island', sky_mood: mapped },
        clientAction: { type: 'world_guide', guideAction: 'set_lighting', lightingMode: mapped },
        moodHint: 'happy',
      }
    }
    return { label: 'World guide', args, result: { ok: false, error: 'Unsupported world action' } }
  }

  if (name === 'evaluate_role_fit') {
    const roleFocus = sanitizeString(args.role_focus, 110)
    const rawSkills = Array.isArray(args.required_skills)
      ? args.required_skills.map((s) => sanitizeString(s, 60)).filter(Boolean)
      : []
    const evaluation = evaluateRoleFit(roleFocus, rawSkills)
    return {
      label: 'Checked fit against Ansh’s resume',
      args: { role_focus: evaluation.roleFocus, required_skills: rawSkills },
      result: {
        roleFocus: evaluation.roleFocus,
        headline: evaluation.headline,
        readyDayOne: evaluation.readyDayOne.map((r) => r.skill),
        fastRampUp: evaluation.fastRampUp.map((r) => `${r.skill}: ${r.note}`),
        notYetListed: evaluation.notYetListed,
      },
      card: toRoleFitCard(evaluation),
      cardKey: `role_fit:${evaluation.roleFocus.toLowerCase()}`,
      citations: ['skills', 'experience', 'project:SmartKart', 'project:LoreTrace'],
      moodHint: 'happy',
    }
  }

  if (name === 'scope_ai_solution') {
    const goal = sanitizeString(args.business_goal, 240)
    const card = scopeAiSolution(goal || 'custom web app and AI workflow')
    return {
      label: 'Mapped how Ansh can help',
      args: { business_goal: goal },
      result: {
        goalTitle: card.goalTitle,
        headline: card.headline,
        referenceProject: card.referenceProject,
        referenceSummary: card.referenceSummary,
      },
      card,
      cardKey: `ai_solution:${card.goalTitle}`,
      citations: card.citations,
      moodHint: 'happy',
    }
  }

  if (name === 'open_contact_action') {
    const action = sanitizeString(args.action, 32)
    if (!['copy_email', 'highlight_resume', 'open_contact'].includes(action)) {
      return { label: 'Contact helper', args, result: { ok: false, error: 'Unknown contact action' } }
    }
    const label =
      action === 'copy_email'
        ? 'Copied Ansh’s email'
        : action === 'highlight_resume'
          ? 'Opened resume link'
          : 'Scrolled to Contact'
    return {
      label,
      args: { action },
      result: {
        ok: true,
        action,
        email: 'ayshukla2001@gmail.com',
        resume_url: '/Ansh-Shukla-Resume.pdf',
      },
      clientAction: { type: 'contact_action', contactAction: action },
      citations: ['contact'],
      moodHint: 'happy',
    }
  }

  return { label: 'Action check', args, result: { ok: false, error: `Unknown tool: ${name}` } }
}

interface RawInteractionStep {
  type?: string
  id?: string
  name?: string
  arguments?: unknown
}

class StageFailureError extends Error {
  status: number
  retryable: boolean
  cooldownMs: number
  constructor(message: string, status: number, retryable: boolean, cooldownMs: number) {
    super(message)
    this.status = status
    this.retryable = retryable
    this.cooldownMs = cooldownMs
  }
}

function classifyStageError(err: unknown): StageFailureError {
  if (err instanceof StageFailureError) return err
  const rec = typeof err === 'object' && err !== null ? (err as Record<string, unknown>) : {}
  const status = typeof rec.status === 'number' ? rec.status : typeof rec.code === 'number' ? rec.code : 0
  const msg = String(rec.message ?? err ?? '')

  if (status === 429 || /RESOURCE_EXHAUSTED|quota|rate limit|tokens per minute/i.test(msg)) {
    return new StageFailureError('Rate or quota limit reached', 429, true, 65_000)
  }
  if (status === 401 || status === 403 || /PERMISSION_DENIED|API_KEY_INVALID|invalid api key/i.test(msg)) {
    return new StageFailureError('Provider authentication failed', status || 401, true, 5 * 60_000)
  }
  if (status === 404 || /NOT_FOUND|model.*not found/i.test(msg)) {
    return new StageFailureError('Model unavailable', 404, true, 5 * 60_000)
  }
  if (status === 413 || /context length|too large|request too large/i.test(msg)) {
    return new StageFailureError('Prompt exceeded stage limit', 413, true, 10_000)
  }
  if (status >= 500 || status === 0 || /timeout|aborted|fetch failed|ECONNRESET|unavailable/i.test(msg)) {
    return new StageFailureError('Upstream provider temporarily unavailable', status || 503, true, 35_000)
  }
  return new StageFailureError('Request rejected by provider', status || 400, false, 0)
}

/** Rebuilds Gemini Interactions input from the portable canonical transcript after a failover turn. */
function buildGeminiStepsFromCanonical(canonical: CanonicalMessage[]): unknown[] {
  const steps: unknown[] = []
  let pendingNotes: string[] = []
  for (const msg of canonical) {
    if (msg.role === 'user') {
      if (pendingNotes.length > 0) {
        pendingNotes = []
      }
      steps.push({ type: 'user_input', content: [{ type: 'text', text: msg.text }] })
    } else if (msg.role === 'tool') {
      pendingNotes.push(`[${msg.name}] ${msg.result.slice(0, 260)}`)
    } else if (msg.role === 'assistant') {
      const combined =
        pendingNotes.length > 0 && msg.text
          ? `${msg.text}`
          : msg.text || (pendingNotes.length > 0 ? pendingNotes.join(' | ') : '')
      if (combined) {
        steps.push({ type: 'model_output', content: [{ type: 'text', text: combined }] })
      }
      pendingNotes = []
    }
  }
  return steps
}

function toOpenAiMessages(
  systemInstruction: string,
  canonical: CanonicalMessage[],
  includeToolMessages: boolean,
): Array<Record<string, unknown>> {
  const out: Array<Record<string, unknown>> = [{ role: 'system', content: systemInstruction }]
  for (const msg of canonical) {
    if (msg.role === 'user') {
      out.push({ role: 'user', content: msg.text })
    } else if (msg.role === 'assistant') {
      if (includeToolMessages && msg.toolCalls && msg.toolCalls.length > 0) {
        out.push({
          role: 'assistant',
          content: msg.text || null,
          tool_calls: msg.toolCalls.map((tc) => ({
            id: tc.id,
            type: 'function',
            function: { name: tc.name, arguments: JSON.stringify(tc.args) },
          })),
        })
      } else if (msg.text) {
        out.push({ role: 'assistant', content: msg.text })
      }
    } else if (msg.role === 'tool' && includeToolMessages) {
      out.push({
        role: 'tool',
        tool_call_id: msg.callId,
        content: msg.result.slice(0, 1200),
      })
    }
  }
  return out
}

interface StreamTurnCallbacks {
  isClosed: () => boolean
  signal: AbortSignal
  onDelta: (text: string) => void
  onToolExecuted: (id: string, name: string, exec: ExecutedTool) => void
  onThinking: () => void
  hasEmittedDelta: () => boolean
}

interface StreamTurnResult {
  canonical: CanonicalMessage[]
  geminiSteps: unknown[] | null
  geminiModel: string | null
  emittedText: boolean
}

async function runGeminiStage(
  stage: ProviderStage,
  context: WorldGuideContext,
  baseCanonical: CanonicalMessage[],
  cachedGeminiSteps: unknown[] | null,
  cachedGeminiModel: string | null,
  promptForModel: string,
  cb: StreamTurnCallbacks,
): Promise<StreamTurnResult> {
  const ai = getGeminiClient()
  if (!ai) throw new StageFailureError('Gemini key missing', 401, true, 60_000)

  const systemInstruction = buildSystemInstruction(context, stage.budget)
  const workingCanonical: CanonicalMessage[] = [...baseCanonical, { role: 'user', text: promptForModel }]
  const workingSteps: unknown[] =
    cachedGeminiSteps && cachedGeminiSteps.length > 0 && cachedGeminiModel === stage.model
      ? [...cachedGeminiSteps, { type: 'user_input', content: [{ type: 'text', text: promptForModel }] }]
      : buildGeminiStepsFromCanonical(workingCanonical)

  let emittedText = false

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    if (cb.isClosed()) {
      return { canonical: workingCanonical, geminiSteps: workingSteps, geminiModel: stage.model, emittedText }
    }

    const roundController = new AbortController()
    const timer = setTimeout(() => roundController.abort(), ROUND_TIMEOUT_MS)
    const onOuterAbort = () => roundController.abort()
    cb.signal.addEventListener('abort', onOuterAbort, { once: true })

    try {
      const stream = await ai.interactions.create(
        {
          model: stage.model,
          input: workingSteps as never,
          system_instruction: systemInstruction,
          tools: GEMINI_TOOLS as never,
          generation_config: { thinking_level: 'low' },
          store: false,
          stream: true,
        },
        { signal: roundController.signal },
      )

      let roundText = ''
      let completedSteps: RawInteractionStep[] | null = null
      let completedOutputText: string | undefined
      const stepsByIndex = new Map<number, RawInteractionStep & Record<string, unknown>>()
      const argBuffers = new Map<number, string>()

      for await (const event of stream) {
        if (cb.isClosed()) break
        const ev = event as {
          event_type?: string
          index?: number
          delta?: { type?: string; text?: string; arguments?: string; signature?: string }
          step?: RawInteractionStep
          error?: unknown
          interaction?: { steps?: RawInteractionStep[]; output_text?: string }
        }
        if (ev.event_type === 'error') {
          throw classifyStageError(ev.error ?? new Error('Upstream interaction stream error'))
        }
        if (ev.event_type === 'step.start' && typeof ev.index === 'number' && ev.step) {
          stepsByIndex.set(ev.index, { ...(ev.step as RawInteractionStep & Record<string, unknown>) })
        } else if (ev.event_type === 'step.delta' && ev.delta) {
          if (ev.delta.type === 'text' && ev.delta.text) {
            emittedText = true
            roundText += ev.delta.text
            cb.onDelta(ev.delta.text)
            if (typeof ev.index === 'number') {
              const entry = stepsByIndex.get(ev.index) ?? { type: 'text' }
              entry.text = (typeof entry.text === 'string' ? entry.text : '') + ev.delta.text
              stepsByIndex.set(ev.index, entry)
            }
          } else if (ev.delta.type === 'arguments_delta' && ev.delta.arguments && typeof ev.index === 'number') {
            argBuffers.set(ev.index, (argBuffers.get(ev.index) ?? '') + ev.delta.arguments)
          } else if (ev.delta.type === 'thought_signature' && ev.delta.signature && typeof ev.index === 'number') {
            const entry = stepsByIndex.get(ev.index)
            if (entry) entry.signature = ev.delta.signature
          }
        } else if (ev.event_type === 'interaction.completed' && ev.interaction) {
          completedSteps = ev.interaction.steps ?? null
          completedOutputText = ev.interaction.output_text
        }
      }

      if (cb.isClosed()) break

      for (const [idx, buf] of argBuffers.entries()) {
        const entry = stepsByIndex.get(idx)
        if (entry && entry.type === 'function_call') {
          entry.arguments = parseToolArgs(buf)
        }
      }

      const fallbackSteps = Array.from(stepsByIndex.entries())
        .sort(([a], [b]) => a - b)
        .map(([, step]) => step)
      const rawRoundSteps = completedSteps && completedSteps.length > 0 ? completedSteps : fallbackSteps
      const stepsThisRound = rawRoundSteps.filter((s) => s.type !== 'user_input')

      if (stepsThisRound.length > 0) {
        workingSteps.push(...stepsThisRound)
      }

      const alreadyAnsweredIds = new Set(
        workingSteps
          .filter((s): s is { type: string; call_id: string } => {
            const r = s as Record<string, unknown>
            return r?.type === 'function_result' && typeof r?.call_id === 'string'
          })
          .map((s) => s.call_id),
      )

      const functionCalls = stepsThisRound.filter(
        (s): s is RawInteractionStep & { id: string; name: string } =>
          s.type === 'function_call' &&
          typeof s.id === 'string' &&
          typeof s.name === 'string' &&
          !alreadyAnsweredIds.has(s.id),
      )

      if (functionCalls.length === 0) {
        const finalText = roundText || completedOutputText || ''
        if (!roundText && completedOutputText) {
          emittedText = true
          cb.onDelta(completedOutputText)
        }
        if (finalText) {
          workingCanonical.push({ role: 'assistant', text: finalText })
        }
        break
      }

      const canonicalCalls: CanonicalToolCall[] = []
      const resultSteps: Array<{ type: 'function_result'; call_id: string; name: string; result: string }> = []
      const toolCanonicalMsgs: CanonicalMessage[] = []

      for (const call of functionCalls) {
        const exec = executeTool(call.name, call.arguments, context)
        cb.onToolExecuted(call.id, call.name, exec)
        const serialized = JSON.stringify(exec.result)
        canonicalCalls.push({ id: call.id, name: call.name, args: exec.args })
        resultSteps.push({ type: 'function_result', call_id: call.id, name: call.name, result: serialized })
        toolCanonicalMsgs.push({ role: 'tool', callId: call.id, name: call.name, result: serialized })
      }

      workingCanonical.push({ role: 'assistant', text: roundText, toolCalls: canonicalCalls })
      workingCanonical.push(...toolCanonicalMsgs)
      workingSteps.push(...resultSteps)
      cb.onThinking()
    } finally {
      clearTimeout(timer)
      cb.signal.removeEventListener('abort', onOuterAbort)
    }
  }

  return { canonical: workingCanonical, geminiSteps: workingSteps, geminiModel: stage.model, emittedText }
}

function getSafeOpenRouterReferer(): string | null {
  const raw = process.env.APP_URL?.trim()
  if (!raw) return null
  try {
    const parsed = new URL(raw)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.origin : null
  } catch {
    return null
  }
}

async function runOpenAiCompatStage(
  stage: ProviderStage,
  context: WorldGuideContext,
  baseCanonical: CanonicalMessage[],
  promptForModel: string,
  cb: StreamTurnCallbacks,
): Promise<StreamTurnResult> {
  const apiKey = process.env[stage.envKey]?.trim()
  if (!apiKey || !stage.endpoint) {
    throw new StageFailureError('Provider key missing', 401, true, 60_000)
  }

  const systemInstruction = buildSystemInstruction(context, stage.budget)
  // Trim history tightly for Groq's 8,000 TPM ceiling while preserving the full canonical record for storage.
  const trimmedPrior = getCompactCanonicalSlice(baseCanonical, 10)
  const localMessages: CanonicalMessage[] = [...trimmedPrior, { role: 'user', text: promptForModel }]
  const fullNextCanonical: CanonicalMessage[] = [...baseCanonical, { role: 'user', text: promptForModel }]

  let emittedText = false
  let allowTools = true

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    if (cb.isClosed()) {
      return { canonical: fullNextCanonical, geminiSteps: null, geminiModel: null, emittedText }
    }

    const roundController = new AbortController()
    const timer = setTimeout(() => roundController.abort(), ROUND_TIMEOUT_MS)
    const onOuterAbort = () => roundController.abort()
    cb.signal.addEventListener('abort', onOuterAbort, { once: true })

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      }
      if (stage.envKey === 'OPENROUTER_API_KEY') {
        const referer = getSafeOpenRouterReferer()
        if (referer) headers['HTTP-Referer'] = referer
        headers['X-Title'] = 'Ansh.ai'
      }

      const payload: Record<string, unknown> = {
        model: stage.model,
        messages: toOpenAiMessages(systemInstruction, localMessages, allowTools),
        stream: true,
        max_tokens: 460,
      }
      if (allowTools) {
        payload.tools = OPENAI_COMPACT_TOOLS
        payload.tool_choice = 'auto'
      }

      const response = await fetch(stage.endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: roundController.signal,
      })

      if (!response.ok || !response.body) {
        const errBody = await response.text().catch(() => '')
        // Some rotating free models do not support tool calling; retry once without tools if nothing streamed yet.
        if (
          allowTools &&
          round === 0 &&
          !cb.hasEmittedDelta() &&
          (response.status === 400 || response.status === 404) &&
          /tool|function/i.test(errBody)
        ) {
          allowTools = false
          continue
        }
        throw classifyStageError({ status: response.status, message: errBody || response.statusText })
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let roundText = ''
      const toolCallsByIndex = new Map<number, { id: string; name: string; argsBuf: string }>()

      const processLine = (rawLine: string) => {
        const line = rawLine.trim()
        if (!line.startsWith('data:')) return
        const dataStr = line.slice(5).trim()
        if (!dataStr || dataStr === '[DONE]') return
        let parsed: {
          error?: { message?: string; code?: number }
          choices?: Array<{
            delta?: {
              content?: string | null
              tool_calls?: Array<{
                index?: number
                id?: string
                function?: { name?: string; arguments?: string }
              }>
            }
          }>
        }
        try {
          parsed = JSON.parse(dataStr)
        } catch {
          return
        }
        if (parsed.error) {
          throw classifyStageError({ status: parsed.error.code ?? 502, message: parsed.error.message ?? 'Stream error' })
        }
        const delta = parsed.choices?.[0]?.delta
        if (!delta) return
        if (typeof delta.content === 'string' && delta.content) {
          emittedText = true
          roundText += delta.content
          cb.onDelta(delta.content)
        }
        if (Array.isArray(delta.tool_calls)) {
          for (const tc of delta.tool_calls) {
            const idx = typeof tc.index === 'number' ? tc.index : 0
            const existing = toolCallsByIndex.get(idx) ?? {
              id: tc.id || `call_${round}_${idx}`,
              name: '',
              argsBuf: '',
            }
            if (tc.id) existing.id = tc.id
            if (tc.function?.name) existing.name += tc.function.name
            if (tc.function?.arguments) existing.argsBuf += tc.function.arguments
            toolCallsByIndex.set(idx, existing)
          }
        }
      }

      while (true) {
        const { done, value } = await reader.read()
        if (done || cb.isClosed()) break
        buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n')
        let nlIdx: number
        while ((nlIdx = buffer.indexOf('\n')) !== -1) {
          const line = buffer.slice(0, nlIdx)
          buffer = buffer.slice(nlIdx + 1)
          processLine(line)
        }
      }
      if (buffer.trim()) processLine(buffer)
      if (cb.isClosed()) break

      const collectedCalls = Array.from(toolCallsByIndex.entries())
        .sort(([a], [b]) => a - b)
        .map(([, tc]) => tc)
        .filter((tc) => tc.name.length > 0)

      if (collectedCalls.length === 0) {
        if (roundText) {
          localMessages.push({ role: 'assistant', text: roundText })
          fullNextCanonical.push({ role: 'assistant', text: roundText })
        }
        break
      }

      const canonicalCalls: CanonicalToolCall[] = []
      const toolMsgs: CanonicalMessage[] = []
      for (const call of collectedCalls) {
        const exec = executeTool(call.name, call.argsBuf, context)
        cb.onToolExecuted(call.id, call.name, exec)
        const serialized = JSON.stringify(exec.result)
        canonicalCalls.push({ id: call.id, name: call.name, args: exec.args })
        toolMsgs.push({ role: 'tool', callId: call.id, name: call.name, result: serialized })
      }

      localMessages.push({ role: 'assistant', text: roundText, toolCalls: canonicalCalls }, ...toolMsgs)
      fullNextCanonical.push({ role: 'assistant', text: roundText, toolCalls: canonicalCalls }, ...toolMsgs)
      cb.onThinking()
    } finally {
      clearTimeout(timer)
      cb.signal.removeEventListener('abort', onOuterAbort)
    }
  }

  // Non-Gemini turn invalidates cached Gemini thought steps so returning to Gemini rebuilds cleanly.
  return { canonical: fullNextCanonical, geminiSteps: null, geminiModel: null, emittedText }
}

function buildConciergePayload(reason: 'unconfigured' | 'quota_exhausted') {
  if (reason === 'unconfigured') {
    return {
      kind: 'concierge' as const,
      reason,
      title: 'Live AI chat is currently offline',
      body: 'You can still run an instant job-description fit check, open Ansh’s resume, browse his standout projects, or reach him directly below.',
    }
  }
  return {
    kind: 'concierge' as const,
    reason,
    title: 'Live AI chat is taking a brief breather',
    body: 'Ansh.ai’s live reply limit resets automatically. Meanwhile, you can run an instant role-fit check, grab Ansh’s resume, or message him directly right here.',
  }
}

export function handleChatHealth(_req: Request, res: Response): void {
  const configuredStages = PROVIDER_STAGES.filter(isStageConfigured)
  const uniqueProviders = new Set(configuredStages.map((s) => s.envKey))
  const availableStages = getEligibleStages()
  res.json({
    ok: true,
    configured: configuredStages.length > 0,
    available: availableStages.length > 0,
    providersConfigured: uniqueProviders.size,
  })
}

export function handleDeleteSession(req: Request, res: Response): void {
  const token = typeof req.headers['x-chat-session'] === 'string' ? req.headers['x-chat-session'] : undefined
  deleteSession(token)
  res.status(204).end()
}

function getAllowedOriginSet(): Set<string> {
  const allowed = new Set<string>()
  const rawList = [
    process.env.PUBLIC_SITE_URL,
    process.env.RENDER_EXTERNAL_URL,
    ...(process.env.ALLOWED_ORIGINS ?? '').split(','),
  ]
  for (const item of rawList) {
    if (!item) continue
    try {
      const parsed = new URL(item.trim())
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        allowed.add(parsed.origin)
      }
    } catch {
      // Ignore malformed env entries
    }
  }
  return allowed
}

export function isAllowedOrigin(req: Request): boolean {
  const originHeader = req.headers.origin
  if (typeof originHeader !== 'string' || !originHeader.trim()) {
    // Non-browser / same-origin CLI requests without Origin header remain allowed.
    return true
  }
  let originUrl: URL
  try {
    originUrl = new URL(originHeader.trim())
  } catch {
    return false
  }
  if (originUrl.protocol !== 'http:' && originUrl.protocol !== 'https:') return false

  const forwardedHost =
    typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0].trim().toLowerCase()
      : ''
  const hostHeader = typeof req.headers.host === 'string' ? req.headers.host.trim().toLowerCase() : ''
  const originHost = originUrl.host.toLowerCase()
  if ((forwardedHost && originHost === forwardedHost) || (hostHeader && originHost === hostHeader)) {
    return true
  }
  if (
    process.env.NODE_ENV !== 'production' &&
    (originUrl.hostname === 'localhost' || originUrl.hostname === '127.0.0.1')
  ) {
    return true
  }
  return getAllowedOriginSet().has(originUrl.origin)
}

/** Direct deterministic role-fit endpoint (works even when all free live LLM quotas are exhausted). */
export function handleDirectRoleFit(req: Request, res: Response): void {
  if (!isAllowedOrigin(req)) {
    res.status(403).json({ code: 'FORBIDDEN_ORIGIN', message: 'Request origin is not allowed.' })
    return
  }
  const contentType = req.headers['content-type'] ?? ''
  if (!contentType.includes('application/json')) {
    res.status(415).json({ code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Expected application/json.' })
    return
  }

  const clientIp = req.ip || req.socket.remoteAddress || 'unknown'
  const limit = checkRateLimit(clientIp)
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec ?? 30))
    res.status(429).json({
      code: 'RATE_LIMITED',
      message: `Please wait ${limit.retryAfterSec ?? 30}s before running another check.`,
    })
    return
  }

  const body = typeof req.body === 'object' && req.body !== null ? (req.body as Record<string, unknown>) : {}
  const jdText = sanitizeString(body.jobDescription, MAX_JD_CHARS + 1)
  if (!jdText || jdText.length < 15) {
    res.status(400).json({ code: 'EMPTY_JD', message: 'Please paste a short job description (at least 15 characters).' })
    return
  }
  if (jdText.length > MAX_JD_CHARS) {
    res.status(400).json({ code: 'JD_TOO_LONG', message: `Please keep job descriptions under ${MAX_JD_CHARS} characters.` })
    return
  }

  const evaluation = evaluateJobDescription(jdText)
  res.json({
    ok: true,
    card: toRoleFitCard(evaluation),
  })
}

export async function handleChatStream(req: Request, res: Response): Promise<void> {
  if (!isAllowedOrigin(req)) {
    res.status(403).json({ code: 'FORBIDDEN_ORIGIN', message: 'Request origin is not allowed.' })
    return
  }
  const contentType = req.headers['content-type'] ?? ''
  if (!contentType.includes('application/json')) {
    res.status(415).json({ code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Expected application/json.' })
    return
  }

  const clientIp = req.ip || req.socket.remoteAddress || 'unknown'
  const limit = checkRateLimit(clientIp)
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec ?? 30))
    res.status(429).json({
      code: 'RATE_LIMITED',
      message: `Too many messages — please wait ${limit.retryAfterSec ?? 30}s before chatting again.`,
    })
    return
  }

  const body = typeof req.body === 'object' && req.body !== null ? (req.body as Record<string, unknown>) : {}
  const rawJd = typeof body.jobDescription === 'string' ? sanitizeString(body.jobDescription, MAX_JD_CHARS + 1) : ''
  const rawMsg = typeof body.message === 'string' ? sanitizeString(body.message, MAX_MESSAGE_CHARS + 1) : ''

  if (rawJd && rawJd.length > MAX_JD_CHARS) {
    res.status(400).json({ code: 'JD_TOO_LONG', message: `Please keep job descriptions under ${MAX_JD_CHARS} characters.` })
    return
  }
  if (!rawJd && !rawMsg) {
    res.status(400).json({ code: 'EMPTY_MESSAGE', message: 'Please type a message for Ansh.ai.' })
    return
  }
  if (!rawJd && rawMsg.length > MAX_MESSAGE_CHARS) {
    res.status(400).json({ code: 'MESSAGE_TOO_LONG', message: `Please keep messages under ${MAX_MESSAGE_CHARS} characters.` })
    return
  }

  const context = sanitizeContext(body.context)
  const precomputedJd = rawJd ? evaluateJobDescription(rawJd) : null

  const anyConfigured = PROVIDER_STAGES.some(isStageConfigured)
  const eligibleStages = getEligibleStages()

  if (!anyConfigured || eligibleStages.length === 0) {
    const reason = anyConfigured ? 'quota_exhausted' : 'unconfigured'
    res.status(503).json({
      code: reason === 'unconfigured' ? 'MISSING_API_KEY' : 'QUOTA_EXHAUSTED',
      concierge: buildConciergePayload(reason),
      card: precomputedJd ? toRoleFitCard(precomputedJd) : undefined,
      message: buildConciergePayload(reason).body,
    })
    return
  }

  const rawToken = typeof req.headers['x-chat-session'] === 'string' ? req.headers['x-chat-session'] : undefined
  const session = getOrCreateSession(rawToken)

  res.status(200)
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
  res.setHeader('Cache-Control', 'no-cache, no-transform')
  res.setHeader('Connection', 'keep-alive')
  res.setHeader('X-Accel-Buffering', 'no')
  res.flushHeaders?.()

  const outerController = new AbortController()
  let closed = false
  req.on('close', () => {
    closed = true
    outerController.abort()
  })

  const sendEvent = (event: string, data: unknown) => {
    if (closed || res.writableEnded) return
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
  }

  const citations = new Set<string>()
  const emittedCardKeys = new Set<string>()
  let finalMood: 'happy' | 'acting' | 'idle' = 'happy'
  let emittedAnyDelta = false
  let usedProviderLabel: string | undefined

  const emitCardOnce = (key: string, card: InlineCardPayload) => {
    if (emittedCardKeys.has(key)) return
    emittedCardKeys.add(key)
    sendEvent('card', card)
  }

  // Keep JD prompt lean so even Groq's 8,000 TPM tier writes a smooth, tailored wrap-up effortlessly.
  let promptForModel = rawMsg
  if (precomputedJd) {
    const dayOneList = precomputedJd.readyDayOne.map((r) => r.skill).join(', ') || 'full-stack & AI delivery'
    const rampList = precomputedJd.fastRampUp.map((r) => `${r.skill}`).join(', ') || 'none'
    const otherList = precomputedJd.notYetListed.slice(0, 4).join(', ') || 'none'
    const excerpt = rawJd.slice(0, 700).replace(/\s+/g, ' ')
    promptForModel = [
      `A recruiter just pasted a job description for "${precomputedJd.roleFocus}".`,
      `The Why Ansh Fits visual card is ALREADY displayed to them, so DO NOT call evaluate_role_fit again and DO NOT repeat the list of skills.`,
      `Verified summary — Ready day one: ${dayOneList}. Fast ramp-up: ${rampList}. Not yet listed: ${otherList}.`,
      `Brief JD excerpt: "${excerpt}"`,
      `Write 2–3 smooth, warm, plain-English sentences acting as Ansh’s representative explaining why Ansh is a strong, reliable hire for this specific role, framing any unlisted item lightly and positively if relevant, and ending with a gentle nudge to grab his resume or email.`,
    ].join('\n')
  }

  try {
    sendEvent('session', { sessionToken: session.token })
    sendEvent('mood', { mood: 'thinking' })

    if (precomputedJd) {
      const jdCard = toRoleFitCard(precomputedJd)
      sendEvent('tool', {
        id: `jd-${Date.now()}`,
        name: 'evaluate_role_fit',
        label: 'Checked job description against Ansh’s resume',
        args: { role_focus: precomputedJd.roleFocus, chars: rawJd.length },
        result: {
          roleFocus: precomputedJd.roleFocus,
          readyDayOne: precomputedJd.readyDayOne.map((r) => r.skill),
          fastRampUp: precomputedJd.fastRampUp.map((r) => r.skill),
          notYetListed: precomputedJd.notYetListed,
        },
      })
      emitCardOnce(`role_fit:${precomputedJd.roleFocus.toLowerCase()}`, jdCard)
      citations.add('skills')
      citations.add('experience')
      citations.add('project:SmartKart')
      citations.add('project:LoreTrace')
    }

    let turnResult: StreamTurnResult | null = null
    let lastError: StageFailureError | null = null
    let hitQuotaOrAuth = false

    for (let stageIdx = 0; stageIdx < eligibleStages.length; stageIdx++) {
      const stage = eligibleStages[stageIdx]
      if (closed) return
      const stageStartedAt = Date.now()
      try {
        const callbacks: StreamTurnCallbacks = {
          isClosed: () => closed,
          signal: outerController.signal,
          onDelta: (text) => {
            emittedAnyDelta = true
            sendEvent('delta', { text })
          },
          onToolExecuted: (id, name, exec) => {
            if (exec.moodHint === 'acting' || exec.moodHint === 'happy') {
              finalMood = exec.moodHint
              sendEvent('mood', { mood: exec.moodHint })
            }
            for (const c of exec.citations ?? []) citations.add(c)
            sendEvent('tool', {
              id,
              name,
              label: exec.label,
              args: exec.args,
              result: exec.result,
            })
            if (exec.card && exec.cardKey) {
              emitCardOnce(exec.cardKey, exec.card)
            }
            if (exec.clientAction) {
              sendEvent('action', exec.clientAction)
            }
          },
          onThinking: () => sendEvent('mood', { mood: 'thinking' }),
          hasEmittedDelta: () => emittedAnyDelta,
        }

        turnResult =
          stage.kind === 'gemini'
            ? await runGeminiStage(
                stage,
                context,
                session.canonical,
                session.geminiSteps,
                session.geminiModel,
                promptForModel,
                callbacks,
              )
            : await runOpenAiCompatStage(stage, context, session.canonical, promptForModel, callbacks)

        usedProviderLabel = stage.label
        if (stageIdx > 0) {
          console.info(
            `[api/chat] served via fallback stage=${stage.id} durationMs=${Date.now() - stageStartedAt} attempt=${stageIdx + 1}/${eligibleStages.length}`,
          )
        }
        break
      } catch (err) {
        if (closed) return
        const classified = classifyStageError(err)
        lastError = classified
        if (classified.status === 429 || classified.status === 401 || classified.status === 403) {
          hitQuotaOrAuth = true
        }
        if (classified.cooldownMs > 0) {
          markStageCooldown(stage, classified.cooldownMs)
        }
        console.warn(
          `[api/chat] stage=${stage.id} failed status=${classified.status} durationMs=${Date.now() - stageStartedAt} remaining=${eligibleStages.length - stageIdx - 1} retryable=${classified.retryable}`,
        )
        // Only fail over cleanly before any text delta has been emitted to the visitor.
        if (emittedAnyDelta || !classified.retryable) {
          throw classified
        }
      }
    }

    if (closed) return

    if (!turnResult) {
      if (hitQuotaOrAuth || lastError?.status === 503 || lastError?.status === 404) {
        sendEvent('concierge', buildConciergePayload('quota_exhausted'))
        sendEvent('done', {
          sessionToken: session.token,
          mood: 'idle',
          citations: Array.from(citations),
        })
      } else {
        sendEvent('error', {
          code: 'UPSTREAM_ERROR',
          message: 'Ansh.ai hit a quick hiccup — please try sending that again.',
        })
      }
      return
    }

    if (!emittedAnyDelta && !turnResult.emittedText) {
      sendEvent('concierge', buildConciergePayload('quota_exhausted'))
      sendEvent('done', {
        sessionToken: session.token,
        mood: 'idle',
        citations: Array.from(citations),
      })
      return
    }

    // Store clean compact user text in canonical history for JD submissions.
    const storedCanonical = precomputedJd
      ? turnResult.canonical.map((m, idx) =>
          idx === session.canonical.length && m.role === 'user'
            ? { role: 'user' as const, text: `Shared a job description for ${precomputedJd.roleFocus}.` }
            : m,
        )
      : turnResult.canonical

    saveSessionTurn(session, storedCanonical, turnResult.geminiSteps, turnResult.geminiModel)
    sendEvent('done', {
      sessionToken: session.token,
      mood: finalMood,
      providerLabel: usedProviderLabel,
      citations: Array.from(citations),
    })
  } catch (err) {
    if (closed) return
    const classified = classifyStageError(err)
    console.error('[api/chat] fatal error:', classified.status, classified.message)
    if (!emittedAnyDelta && (classified.status === 429 || classified.status === 503)) {
      sendEvent('concierge', buildConciergePayload('quota_exhausted'))
      sendEvent('done', { sessionToken: session.token, mood: 'idle', citations: Array.from(citations) })
    } else {
      sendEvent('error', {
        code: 'UPSTREAM_ERROR',
        message: 'Connection hiccup before Ansh.ai finished replying. Please retry.',
      })
    }
  } finally {
    if (!res.writableEnded) res.end()
  }
}
