import crypto from 'node:crypto'

export interface CanonicalToolCall {
  id: string
  name: string
  args: Record<string, unknown>
}

export type CanonicalMessage =
  | { role: 'user'; text: string }
  | { role: 'assistant'; text: string; toolCalls?: CanonicalToolCall[] }
  | { role: 'tool'; callId: string; name: string; result: string }

export interface ChatSession {
  token: string
  /** Provider-agnostic transcript enabling seamless mid-conversation failover. */
  canonical: CanonicalMessage[]
  /** Latest Gemini Interactions steps (preserves thought signatures across consecutive Gemini turns). */
  geminiSteps: unknown[] | null
  /** Model ID associated with `geminiSteps` so cross-model switches rebuild cleanly if needed. */
  geminiModel: string | null
  updatedAt: number
}

const MAX_SESSIONS = 250
const SESSION_TTL_MS = 30 * 60 * 1000
const MAX_CANONICAL_MESSAGES = 24
const MAX_GEMINI_STEPS = 40

const sessions = new Map<string, ChatSession>()

function pruneExpired(now: number): void {
  for (const [token, session] of sessions) {
    if (now - session.updatedAt > SESSION_TTL_MS) {
      sessions.delete(token)
    }
  }
  while (sessions.size > MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value
    if (!oldestKey) break
    sessions.delete(oldestKey)
  }
}

export function getOrCreateSession(rawToken: string | undefined): ChatSession {
  const now = Date.now()
  pruneExpired(now)

  if (rawToken && /^[A-Za-z0-9_-]{24,64}$/.test(rawToken)) {
    const existing = sessions.get(rawToken)
    if (existing) {
      existing.updatedAt = now
      sessions.delete(rawToken)
      sessions.set(rawToken, existing)
      return existing
    }
  }

  const token = crypto.randomBytes(24).toString('base64url')
  const created: ChatSession = {
    token,
    canonical: [],
    geminiSteps: null,
    geminiModel: null,
    updatedAt: now,
  }
  sessions.set(token, created)
  return created
}

function trimCanonical(messages: CanonicalMessage[], maxItems = MAX_CANONICAL_MESSAGES): CanonicalMessage[] {
  if (messages.length <= maxItems) return messages
  const startIdx = messages.length - maxItems
  const boundary = messages.findIndex((msg, idx) => idx >= startIdx && msg.role === 'user')
  return boundary >= 0 ? messages.slice(boundary) : messages.slice(startIdx)
}

/** Returns a compact recent slice of canonical messages (for tighter TPM budgets like Groq). */
export function getCompactCanonicalSlice(messages: CanonicalMessage[], maxMessages = 14): CanonicalMessage[] {
  return trimCanonical(messages, maxMessages)
}

function trimGeminiSteps(steps: unknown[]): unknown[] {
  if (steps.length <= MAX_GEMINI_STEPS) return steps
  const startIdx = steps.length - MAX_GEMINI_STEPS
  const boundary = steps.findIndex(
    (step, idx) =>
      idx >= startIdx &&
      typeof step === 'object' &&
      step !== null &&
      (step as { type?: string }).type === 'user_input',
  )
  return boundary >= 0 ? steps.slice(boundary) : steps.slice(startIdx)
}

export function saveSessionTurn(
  session: ChatSession,
  nextCanonical: CanonicalMessage[],
  nextGeminiSteps: unknown[] | null,
  geminiModel: string | null,
): void {
  session.canonical = trimCanonical(nextCanonical)
  session.geminiSteps = nextGeminiSteps ? trimGeminiSteps(nextGeminiSteps) : null
  session.geminiModel = nextGeminiSteps ? geminiModel : null
  session.updatedAt = Date.now()
  sessions.delete(session.token)
  sessions.set(session.token, session)
}

export function deleteSession(rawToken: string | undefined): void {
  if (!rawToken) return
  sessions.delete(rawToken)
}

// Per-IP sliding-window rate limiter with bounded memory (protects free daily quotas)
const MAX_TRACKED_IPS = 2000
const MINUTE_MS = 60 * 1000
const HOUR_MS = 60 * MINUTE_MS
const MAX_PER_MINUTE = 12
const MAX_PER_HOUR = 50

const ipHits = new Map<string, number[]>()

export function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec?: number } {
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

const scopedIpHits = new Map<string, number[]>()

export function checkScopedRateLimit(
  scope: string,
  ip: string,
  maxPerMinute: number,
  maxPerHour: number,
): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now()
  const key = `${scope}:${ip || 'unknown'}`
  const prev = (scopedIpHits.get(key) ?? []).filter((ts) => now - ts < HOUR_MS)

  const recentMinute = prev.filter((ts) => now - ts < MINUTE_MS)
  if (recentMinute.length >= maxPerMinute) {
    const retryAfterSec = Math.max(1, Math.ceil((MINUTE_MS - (now - recentMinute[0])) / 1000))
    scopedIpHits.set(key, prev)
    return { allowed: false, retryAfterSec }
  }
  if (prev.length >= maxPerHour) {
    const retryAfterSec = Math.max(1, Math.ceil((HOUR_MS - (now - prev[0])) / 1000))
    scopedIpHits.set(key, prev)
    return { allowed: false, retryAfterSec }
  }

  prev.push(now)
  scopedIpHits.delete(key)
  scopedIpHits.set(key, prev)

  while (scopedIpHits.size > MAX_TRACKED_IPS) {
    const oldest = scopedIpHits.keys().next().value
    if (!oldest) break
    scopedIpHits.delete(oldest)
  }

  return { allowed: true }
}
