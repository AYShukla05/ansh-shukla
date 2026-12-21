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
  WORLDS_CATALOG,
  type AiSolutionCardPayload,
  type CompanionSurface,
  type ProjectCardPayload,
  type PromptBudget,
  type RoleFitEvaluation,
  type WorldGuideContext,
} from '../../server/knowledge.ts'

export interface CfEnv {
  GEMINI_API_KEY?: string
  GROQ_API_KEY?: string
  OPENROUTER_API_KEY?: string
  PUBLIC_SITE_URL?: string
  ALLOWED_ORIGINS?: string
}

export interface CfPagesContext {
  request: Request
  env: CfEnv
}

interface CanonicalToolCall {
  id: string
  name: string
  args: Record<string, unknown>
}

type CanonicalMessage =
  | { role: 'user'; text: string }
  | { role: 'assistant'; text: string; toolCalls?: CanonicalToolCall[] }
  | { role: 'tool'; callId: string; name: string; result: string }

interface EdgeSession {
  token: string
  canonical: CanonicalMessage[]
  updatedAt: number
}

interface EdgeProviderStage {
  id: string
  model: string
  label: string
  envKey: 'GEMINI_API_KEY' | 'GROQ_API_KEY' | 'OPENROUTER_API_KEY'
  endpoint: string
  budget: PromptBudget
}

const MAX_MESSAGE_CHARS = 1500
const MAX_JD_CHARS = 6000
const MAX_TOOL_ROUNDS = 3
const ROUND_TIMEOUT_MS = 26_000
const MAX_SESSIONS = 150
const SESSION_TTL_MS = 30 * 60 * 1000
const MAX_CANONICAL_MESSAGES = 14
const MINUTE_MS = 60 * 1000
const HOUR_MS = 60 * MINUTE_MS
const MAX_PER_MINUTE = 12
const MAX_PER_HOUR = 50
const MAX_TRACKED_IPS = 1000

// Fixed, hardcoded card-free OpenAI-compatible endpoints (never accept URLs from client input).
const GEMINI_OPENAI_URL = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'
const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions'
const OPENROUTER_CHAT_URL = 'https://openrouter.ai/api/v1/chat/completions'

const PROVIDER_STAGES: readonly EdgeProviderStage[] = [
  {
    id: 'gemini-2.5-flash',
    model: 'gemini-2.5-flash',
    label: 'Gemini',
    envKey: 'GEMINI_API_KEY',
    endpoint: GEMINI_OPENAI_URL,
    budget: 'full',
  },
  {
    id: 'gemini-2.5-flash-lite',
    model: 'gemini-2.5-flash-lite',
    label: 'Gemini Lite',
    envKey: 'GEMINI_API_KEY',
    endpoint: GEMINI_OPENAI_URL,
    budget: 'compact',
  },
  {
    id: 'groq-gpt-oss',
    model: 'openai/gpt-oss-20b',
    label: 'Groq',
    envKey: 'GROQ_API_KEY',
    endpoint: GROQ_CHAT_URL,
    budget: 'compact',
  },
  {
    id: 'groq-qwen',
    model: 'qwen/qwen3.8-27b',
    label: 'Groq',
    envKey: 'GROQ_API_KEY',
    endpoint: GROQ_CHAT_URL,
    budget: 'compact',
  },
  {
    id: 'openrouter-free',
    model: 'openrouter/free',
    label: 'OpenRouter',
    envKey: 'OPENROUTER_API_KEY',
    endpoint: OPENROUTER_CHAT_URL,
    budget: 'compact',
  },
]

// Best-effort per-isolate cooldowns, session cache, and rate limits (zero KV cost).
const stageCooldownUntil = new Map<string, number>()
const sessions = new Map<string, EdgeSession>()
const ipHits = new Map<string, number[]>()

const WORLD_IDS: string[] = Array.from(VALID_SURFACE_IDS).filter((id) => id !== 'landing')
const WORLD_LIGHTING_MODES: string[] = Array.from(
  new Set(
    WORLDS_CATALOG.flatMap((w) =>
      'lightingModes' in w ? [...w.lightingModes] : 'skyMoods' in w ? [...w.skyMoods] : [],
    ),
  ),
)
const WORLD_NAME_MAP = new Map<string, string>(WORLDS_CATALOG.map((w) => [w.id, w.name]))
const WORLD_SUMMIT_MAP: Record<string, string> = {
  'choco-island': 'Cherry Summit',
  'ice-island': 'Southern Alps Summit',
  'origami-grove': 'Crane Summit',
}

const TOOL_DEFS = [
  {
    name: 'navigate_landing_section',
    description: 'Scroll to a landing section.',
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
    description: 'Spotlight one project & show its card.',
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
    description: 'Open a 3D world or return to landing.',
    parameters: {
      type: 'object',
      properties: {
        world_id: { type: 'string', enum: [...WORLD_IDS, 'landing'] },
      },
      required: ['world_id'],
    },
  },
  {
    name: 'guide_in_world',
    description: 'Guide visitor inside active 3D world.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['start_tour', 'stop_tour', 'visit_district', 'visit_summit', 'set_lighting', 'celebrate'],
        },
        district_id: { type: 'string', enum: [...VALID_WORLD_DISTRICTS] },
        open_panel: { type: 'boolean' },
        lighting_mode: { type: 'string', enum: WORLD_LIGHTING_MODES },
      },
      required: ['action'],
    },
  },
  {
    name: 'evaluate_role_fit',
    description: 'Check role/skills fit & show fit card.',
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
    description: 'Map a client goal to proven AI capabilities.',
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
    description: 'Copy email, show resume, or open contact.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['copy_email', 'highlight_resume', 'open_contact'] },
      },
      required: ['action'],
    },
  },
] as const

const OPENAI_TOOLS = TOOL_DEFS.map((t) => ({
  type: 'function' as const,
  function: {
    name: t.name,
    description: t.description,
    parameters: t.parameters,
  },
}))

interface ClientActionPayload {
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

type RoleFitCardPayload = { kind: 'role_fit' } & RoleFitEvaluation
type InlineCardPayload = RoleFitCardPayload | ProjectCardPayload | AiSolutionCardPayload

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

function securityHeaders(extra: Record<string, string> = {}): Headers {
  const h = new Headers({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(self), geolocation=()',
    ...extra,
  })
  return h
}

function jsonResponse(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: securityHeaders({
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    }),
  })
}

function sanitizeString(value: unknown, maxLen = 80): string {
  if (typeof value !== 'string') return ''
  let out = ''
  for (let i = 0; i < value.length && out.length < maxLen + 8; i++) {
    const code = value.charCodeAt(i)
    if ((code <= 0x1f && code !== 0x09 && code !== 0x0a && code !== 0x0d) || code === 0x7f) continue
    out += value[i]
  }
  return out.trim().slice(0, maxLen)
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

function getAllowedOriginSet(env: CfEnv): Set<string> {
  const allowed = new Set<string>()
  const rawList = [env.PUBLIC_SITE_URL, ...(env.ALLOWED_ORIGINS ?? '').split(',')]
  for (const item of rawList) {
    if (!item) continue
    try {
      const parsed = new URL(item.trim())
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') allowed.add(parsed.origin)
    } catch {
      // Ignore malformed env entries
    }
  }
  return allowed
}

function isAllowedOrigin(request: Request, env: CfEnv): boolean {
  const originHeader = request.headers.get('origin')
  if (!originHeader || !originHeader.trim()) return true
  let originUrl: URL
  try {
    originUrl = new URL(originHeader.trim())
  } catch {
    return false
  }
  if (originUrl.protocol !== 'http:' && originUrl.protocol !== 'https:') return false

  const reqUrl = new URL(request.url)
  const originHost = originUrl.host.toLowerCase()
  if (originHost === reqUrl.host.toLowerCase()) {
    return true
  }
  const reqIsLocal = reqUrl.hostname === 'localhost' || reqUrl.hostname === '127.0.0.1'
  const originIsLocal = originUrl.hostname === 'localhost' || originUrl.hostname === '127.0.0.1'
  if (reqIsLocal && originIsLocal) {
    return true
  }
  return getAllowedOriginSet(env).has(originUrl.origin)
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now()
  const key = ip || 'unknown'
  const prev = (ipHits.get(key) ?? []).filter((ts) => now - ts < HOUR_MS)
  const recentMinute = prev.filter((ts) => now - ts < MINUTE_MS)
  if (recentMinute.length >= MAX_PER_MINUTE) {
    const retryAfterSec = Math.max(1, Math.ceil((MINUTE_MS - (now - recentMinute[0])) / 1000))
    ipHits.set(key, prev)
    return { allowed: false, retryAfterSec }
  }
  if (prev.length >= MAX_PER_HOUR) {
    const retryAfterSec = Math.max(1, Math.ceil((HOUR_MS - (now - prev[0])) / 1000))
    ipHits.set(key, prev)
    return { allowed: false, retryAfterSec }
  }
  prev.push(now)
  ipHits.delete(key)
  ipHits.set(key, prev)
  while (ipHits.size > MAX_TRACKED_IPS) {
    const oldest = ipHits.keys().next().value
    if (!oldest) break
    ipHits.delete(oldest)
  }
  return { allowed: true }
}

function makeSessionToken(): string {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  let str = ''
  for (const b of bytes) str += b.toString(16).padStart(2, '0')
  return str
}

function getOrCreateSession(rawToken: string | null): EdgeSession {
  const now = Date.now()
  for (const [token, s] of sessions) {
    if (now - s.updatedAt > SESSION_TTL_MS) sessions.delete(token)
  }
  while (sessions.size > MAX_SESSIONS) {
    const oldest = sessions.keys().next().value
    if (!oldest) break
    sessions.delete(oldest)
  }
  if (rawToken && /^[A-Za-z0-9_-]{24,64}$/.test(rawToken)) {
    const existing = sessions.get(rawToken)
    if (existing) {
      existing.updatedAt = now
      sessions.delete(rawToken)
      sessions.set(rawToken, existing)
      return existing
    }
  }
  const created: EdgeSession = { token: makeSessionToken(), canonical: [], updatedAt: now }
  sessions.set(created.token, created)
  return created
}

function trimCanonical(messages: CanonicalMessage[]): CanonicalMessage[] {
  const startIdx = messages.length > MAX_CANONICAL_MESSAGES ? messages.length - MAX_CANONICAL_MESSAGES : 0
  const boundary = messages.findIndex((msg, idx) => idx >= startIdx && msg.role === 'user')
  return boundary >= 0 ? messages.slice(boundary) : []
}

function isStageConfigured(stage: EdgeProviderStage, env: CfEnv): boolean {
  return Boolean(env[stage.envKey]?.trim())
}

function getEligibleStages(env: CfEnv): EdgeProviderStage[] {
  const now = Date.now()
  return PROVIDER_STAGES.filter((stage) => {
    if (!isStageConfigured(stage, env)) return false
    const until = stageCooldownUntil.get(stage.id)
    if (until && now < until) return false
    if (until) stageCooldownUntil.delete(stage.id)
    return true
  })
}

function classifyStageError(err: unknown): StageFailureError {
  if (err instanceof StageFailureError) return err
  const rec = typeof err === 'object' && err !== null ? (err as Record<string, unknown>) : {}
  const status = typeof rec.status === 'number' ? rec.status : 0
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
  if (status === 413 || /context length|too large/i.test(msg)) {
    return new StageFailureError('Prompt exceeded stage limit', 413, true, 10_000)
  }
  if (status >= 500 || status === 0 || /timeout|aborted|fetch failed|unavailable/i.test(msg)) {
    return new StageFailureError('Upstream provider temporarily unavailable', status || 503, true, 35_000)
  }
  return new StageFailureError('Request rejected by provider', status || 400, false, 0)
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
    const worldName = worldId === 'landing' ? 'Landing Overview' : WORLD_NAME_MAP.get(worldId) ?? worldId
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
          error: `Visitor is on the main page. Call enter_world (${WORLD_IDS.join(', ')}) first.`,
        },
      }
    }
    const action = sanitizeString(args.action, 32)
    const districtId = sanitizeString(args.district_id, 32)
    const openPanel = args.open_panel === true
    const lightingMode = sanitizeString(args.lighting_mode, 24)
    const surfaceKey: string = ctx.surface

    if (action === 'start_tour') {
      return {
        label: 'Started guided tour',
        args: { action },
        result: { ok: true, action, world: surfaceKey },
        clientAction: { type: 'world_guide', guideAction: 'start_tour' },
        moodHint: 'happy',
      }
    }
    if (action === 'stop_tour') {
      return {
        label: 'Paused guided tour',
        args: { action },
        result: { ok: true, action, world: surfaceKey },
        clientAction: { type: 'world_guide', guideAction: 'stop_tour' },
        moodHint: 'acting',
      }
    }
    if (action === 'visit_summit') {
      const summit = WORLD_SUMMIT_MAP[surfaceKey] ?? 'Summit'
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
      if (surfaceKey === 'choco-island') {
        const mapped = lightingMode === 'midnight' || lightingMode === 'dusk' ? 'twilight' : lightingMode === 'alpenglow' ? 'golden' : lightingMode
        if (!(CHOCO_LIGHTING_MODES as readonly string[]).includes(mapped)) {
          return { label: 'Sky lighting', args, result: { ok: false, error: 'Bonbon Isle supports morning, golden, or twilight.' } }
        }
        return {
          label: `Shifted sky to ${mapped}`,
          args: { action, lighting_mode: mapped },
          result: { ok: true, world: 'choco-island', lighting_mode: mapped },
          clientAction: { type: 'world_guide', guideAction: 'set_lighting', lightingMode: mapped },
          moodHint: 'happy',
        }
      }
      if (surfaceKey === 'ice-island') {
        const mapped = lightingMode === 'golden' || lightingMode === 'morning' ? 'alpenglow' : lightingMode === 'twilight' || lightingMode === 'dusk' ? 'midnight' : lightingMode
        if (!(ICE_SKY_MOODS as readonly string[]).includes(mapped)) {
          return { label: 'Sky lighting', args, result: { ok: false, error: 'Aurora Isle supports midnight or alpenglow.' } }
        }
        return {
          label: `Shifted sky to ${mapped}`,
          args: { action, lighting_mode: mapped },
          result: { ok: true, world: 'ice-island', sky_mood: mapped },
          clientAction: { type: 'world_guide', guideAction: 'set_lighting', lightingMode: mapped },
          moodHint: 'happy',
        }
      }
      const catalogEntry = WORLDS_CATALOG.find((w) => w.id === surfaceKey)
      const validModes: string[] =
        catalogEntry && 'lightingModes' in catalogEntry ? [...catalogEntry.lightingModes] : ['morning', 'golden', 'dusk']
      const mapped =
        lightingMode === 'twilight' || lightingMode === 'midnight'
          ? validModes.includes('dusk')
            ? 'dusk'
            : lightingMode
          : lightingMode === 'alpenglow'
            ? 'golden'
            : lightingMode
      if (!validModes.includes(mapped)) {
        return {
          label: 'Sky lighting',
          args,
          result: { ok: false, error: `${WORLD_NAME_MAP.get(surfaceKey) ?? surfaceKey} supports ${validModes.join(', ')}.` },
        }
      }
      return {
        label: `Shifted lighting to ${mapped}`,
        args: { action, lighting_mode: mapped },
        result: { ok: true, world: surfaceKey, lighting_mode: mapped },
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
      out.push({ role: 'tool', tool_call_id: msg.callId, content: msg.result.slice(0, 1200) })
    }
  }
  return out
}

export function handleEdgeChatHealth({ env }: CfPagesContext): Response {
  const configuredStages = PROVIDER_STAGES.filter((s) => isStageConfigured(s, env))
  const uniqueProviders = new Set(configuredStages.map((s) => s.envKey))
  const availableStages = getEligibleStages(env)
  return jsonResponse({
    ok: true,
    runtime: 'cloudflare-pages-functions',
    configured: configuredStages.length > 0,
    available: availableStages.length > 0,
    providersConfigured: uniqueProviders.size,
  })
}

export function handleEdgeDeleteSession({ request }: CfPagesContext): Response {
  const token = request.headers.get('x-chat-session')
  if (token) sessions.delete(token)
  return new Response(null, { status: 204, headers: securityHeaders() })
}

export async function handleEdgeRoleFit({ request, env }: CfPagesContext): Promise<Response> {
  if (!isAllowedOrigin(request, env)) {
    return jsonResponse({ code: 'FORBIDDEN_ORIGIN', message: 'Request origin is not allowed.' }, 403)
  }
  const contentType = request.headers.get('content-type') ?? ''
  if (!contentType.includes('application/json')) {
    return jsonResponse({ code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Expected application/json.' }, 415)
  }
  const clientIp = request.headers.get('cf-connecting-ip') ?? 'unknown'
  const limit = checkRateLimit(clientIp)
  if (!limit.allowed) {
    return jsonResponse(
      { code: 'RATE_LIMITED', message: `Please wait ${limit.retryAfterSec ?? 30}s before running another check.` },
      429,
      { 'Retry-After': String(limit.retryAfterSec ?? 30) },
    )
  }
  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return jsonResponse({ code: 'BAD_REQUEST', message: 'Invalid JSON request body.' }, 400)
  }
  const jdText = sanitizeString(body.jobDescription, MAX_JD_CHARS + 1)
  if (!jdText || jdText.length < 15) {
    return jsonResponse({ code: 'EMPTY_JD', message: 'Please paste a short job description (at least 15 characters).' }, 400)
  }
  if (jdText.length > MAX_JD_CHARS) {
    return jsonResponse({ code: 'JD_TOO_LONG', message: `Please keep job descriptions under ${MAX_JD_CHARS} characters.` }, 400)
  }
  return jsonResponse({ ok: true, card: toRoleFitCard(evaluateJobDescription(jdText)) })
}

export async function handleEdgeChatStream({ request, env }: CfPagesContext): Promise<Response> {
  if (!isAllowedOrigin(request, env)) {
    return jsonResponse({ code: 'FORBIDDEN_ORIGIN', message: 'Request origin is not allowed.' }, 403)
  }
  const contentType = request.headers.get('content-type') ?? ''
  if (!contentType.includes('application/json')) {
    return jsonResponse({ code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Expected application/json.' }, 415)
  }
  const clientIp = request.headers.get('cf-connecting-ip') ?? 'unknown'
  const limit = checkRateLimit(clientIp)
  if (!limit.allowed) {
    return jsonResponse(
      { code: 'RATE_LIMITED', message: `Too many messages — please wait ${limit.retryAfterSec ?? 30}s before chatting again.` },
      429,
      { 'Retry-After': String(limit.retryAfterSec ?? 30) },
    )
  }

  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return jsonResponse({ code: 'BAD_REQUEST', message: 'Invalid JSON request body.' }, 400)
  }

  const rawJd = typeof body.jobDescription === 'string' ? sanitizeString(body.jobDescription, MAX_JD_CHARS + 1) : ''
  const rawMsg = typeof body.message === 'string' ? sanitizeString(body.message, MAX_MESSAGE_CHARS + 1) : ''
  if (rawJd && rawJd.length > MAX_JD_CHARS) {
    return jsonResponse({ code: 'JD_TOO_LONG', message: `Please keep job descriptions under ${MAX_JD_CHARS} characters.` }, 400)
  }
  if (!rawJd && !rawMsg) {
    return jsonResponse({ code: 'EMPTY_MESSAGE', message: 'Please type a message for Ansh.ai.' }, 400)
  }
  if (!rawJd && rawMsg.length > MAX_MESSAGE_CHARS) {
    return jsonResponse({ code: 'MESSAGE_TOO_LONG', message: `Please keep messages under ${MAX_MESSAGE_CHARS} characters.` }, 400)
  }

  const context = sanitizeContext(body.context)
  const precomputedJd = rawJd ? evaluateJobDescription(rawJd) : null
  const anyConfigured = PROVIDER_STAGES.some((s) => isStageConfigured(s, env))
  const eligibleStages = getEligibleStages(env)

  if (!anyConfigured || eligibleStages.length === 0) {
    const reason = anyConfigured ? 'quota_exhausted' : 'unconfigured'
    const concierge = buildConciergePayload(reason)
    return jsonResponse(
      {
        code: reason === 'unconfigured' ? 'MISSING_API_KEY' : 'QUOTA_EXHAUSTED',
        concierge,
        card: precomputedJd ? toRoleFitCard(precomputedJd) : undefined,
        message: concierge.body,
      },
      503,
    )
  }

  const session = getOrCreateSession(request.headers.get('x-chat-session'))
  const encoder = new TextEncoder()

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false
      const sendEvent = (event: string, data: unknown) => {
        if (closed) return
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`))
        } catch {
          closed = true
        }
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

      let promptForModel = rawMsg
      if (precomputedJd) {
        const dayOneList = precomputedJd.readyDayOne.map((r) => r.skill).join(', ') || 'full-stack & AI delivery'
        const rampList = precomputedJd.fastRampUp.map((r) => r.skill).join(', ') || 'none'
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

        let completedCanonical: CanonicalMessage[] | null = null
        let completedUserIdx = -1
        let lastError: StageFailureError | null = null
        let hitQuotaOrAuth = false

        for (const stage of eligibleStages) {
          if (closed) return
          const apiKey = env[stage.envKey]?.trim()
          if (!apiKey) continue

          try {
            const systemInstruction = buildSystemInstruction(context, stage.budget)
            const localMessages: CanonicalMessage[] = [
              ...trimCanonical(session.canonical.slice(-10)),
              { role: 'user', text: promptForModel },
            ]
            const currentUserIdx = localMessages.length - 1
            let allowTools = true

            for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
              const roundCtrl = new AbortController()
              const timer = setTimeout(() => roundCtrl.abort(), ROUND_TIMEOUT_MS)
              try {
                const headers: Record<string, string> = {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${apiKey}`,
                }
                if (stage.envKey === 'OPENROUTER_API_KEY') {
                  if (env.PUBLIC_SITE_URL) {
                    try {
                      headers['HTTP-Referer'] = new URL(env.PUBLIC_SITE_URL).origin
                    } catch {
                      // Ignore invalid PUBLIC_SITE_URL
                    }
                  }
                  headers['X-Title'] = 'Ansh.ai'
                }

                const payload: Record<string, unknown> = {
                  model: stage.model,
                  messages: toOpenAiMessages(systemInstruction, localMessages, allowTools),
                  stream: true,
                  max_tokens: 460,
                }
                if (allowTools) {
                  payload.tools = OPENAI_TOOLS
                  payload.tool_choice = 'auto'
                }

                const resp = await fetch(stage.endpoint, {
                  method: 'POST',
                  headers,
                  body: JSON.stringify(payload),
                  signal: roundCtrl.signal,
                })

                if (!resp.ok || !resp.body) {
                  const errBody = await resp.text().catch(() => '')
                  if (
                    allowTools &&
                    round === 0 &&
                    !emittedAnyDelta &&
                    (resp.status === 400 || resp.status === 404) &&
                    /tool|function/i.test(errBody)
                  ) {
                    allowTools = false
                    continue
                  }
                  throw classifyStageError({ status: resp.status, message: errBody || resp.statusText })
                }

                const reader = resp.body.getReader()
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
                    emittedAnyDelta = true
                    roundText += delta.content
                    sendEvent('delta', { text: delta.content })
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
                  if (done || closed) break
                  buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n')
                  let nlIdx: number
                  while ((nlIdx = buffer.indexOf('\n')) !== -1) {
                    const line = buffer.slice(0, nlIdx)
                    buffer = buffer.slice(nlIdx + 1)
                    processLine(line)
                  }
                }
                if (buffer.trim()) processLine(buffer)
                if (closed) break

                const collectedCalls = Array.from(toolCallsByIndex.entries())
                  .sort(([a], [b]) => a - b)
                  .map(([, tc]) => tc)
                  .filter((tc) => tc.name.length > 0)

                if (collectedCalls.length === 0) {
                  if (roundText) localMessages.push({ role: 'assistant', text: roundText })
                  break
                }

                const canonicalCalls: CanonicalToolCall[] = []
                const toolMsgs: CanonicalMessage[] = []
                for (const call of collectedCalls) {
                  const exec = executeTool(call.name, call.argsBuf, context)
                  if (exec.moodHint === 'acting' || exec.moodHint === 'happy') {
                    finalMood = exec.moodHint
                    sendEvent('mood', { mood: exec.moodHint })
                  }
                  for (const c of exec.citations ?? []) citations.add(c)
                  sendEvent('tool', { id: call.id, name: call.name, label: exec.label, args: exec.args, result: exec.result })
                  if (exec.card && exec.cardKey) emitCardOnce(exec.cardKey, exec.card)
                  if (exec.clientAction) sendEvent('action', exec.clientAction)
                  const serialized = JSON.stringify(exec.result)
                  canonicalCalls.push({ id: call.id, name: call.name, args: exec.args })
                  toolMsgs.push({ role: 'tool', callId: call.id, name: call.name, result: serialized })
                }

                localMessages.push({ role: 'assistant', text: roundText, toolCalls: canonicalCalls }, ...toolMsgs)
                sendEvent('mood', { mood: 'thinking' })
              } finally {
                clearTimeout(timer)
              }
            }

            completedCanonical = localMessages
            completedUserIdx = currentUserIdx
            usedProviderLabel = stage.label
            break
          } catch (err) {
            const classified = classifyStageError(err)
            lastError = classified
            if (classified.status === 429 || classified.status === 401 || classified.status === 403) {
              hitQuotaOrAuth = true
            }
            if (classified.cooldownMs > 0) {
              stageCooldownUntil.set(stage.id, Date.now() + classified.cooldownMs)
            }
            if (emittedAnyDelta || !classified.retryable) throw classified
          }
        }

        if (!completedCanonical || !emittedAnyDelta) {
          if (hitQuotaOrAuth || !lastError || lastError.status === 503 || lastError.status === 404) {
            sendEvent('concierge', buildConciergePayload('quota_exhausted'))
            sendEvent('done', { sessionToken: session.token, mood: 'idle', citations: Array.from(citations) })
          } else {
            sendEvent('error', { code: 'UPSTREAM_ERROR', message: 'Ansh.ai hit a quick hiccup — please try sending that again.' })
          }
          return
        }

        const storedCanonical = precomputedJd
          ? completedCanonical.map((m, idx) =>
              idx === completedUserIdx && m.role === 'user'
                ? { role: 'user' as const, text: `Shared a job description for ${precomputedJd.roleFocus}.` }
                : m,
            )
          : completedCanonical

        session.canonical = trimCanonical(storedCanonical)
        session.updatedAt = Date.now()
        sessions.delete(session.token)
        sessions.set(session.token, session)

        sendEvent('done', {
          sessionToken: session.token,
          mood: finalMood,
          providerLabel: usedProviderLabel,
          citations: Array.from(citations),
        })
      } catch (err) {
        const classified = classifyStageError(err)
        if (!emittedAnyDelta && (classified.status === 429 || classified.status === 503)) {
          sendEvent('concierge', buildConciergePayload('quota_exhausted'))
          sendEvent('done', { sessionToken: session.token, mood: 'idle', citations: Array.from(citations) })
        } else {
          sendEvent('error', { code: 'UPSTREAM_ERROR', message: 'Connection hiccup before Ansh.ai finished replying. Please retry.' })
        }
      } finally {
        if (!closed) {
          closed = true
          try {
            controller.close()
          } catch {
            // Stream already closed
          }
        }
      }
    },
  })

  return new Response(stream, {
    status: 200,
    headers: securityHeaders({
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    }),
  })
}
