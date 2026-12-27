import { create } from 'zustand'

export type CompanionMood = 'idle' | 'curious' | 'thinking' | 'happy' | 'acting' | 'listening'
export type CompanionSurface = 'landing' | 'choco-island' | 'ice-island' | 'origami-grove' | 'royal-india'

export interface CompanionToolTrace {
  id: string
  name: string
  label: string
  args: Record<string, unknown>
  result: Record<string, unknown>
}

export interface RoleFitCardData {
  kind: 'role_fit'
  roleFocus: string
  headline: string
  readyDayOne: Array<{ skill: string; evidence: string; source: string; tier: 'core' | 'proven' }>
  fastRampUp: Array<{ skill: string; note: string }>
  notYetListed: string[]
  coverageCount: number
  rampCount: number
  totalCount: number
  topProofPoints: string[]
}

export interface ProjectCardData {
  kind: 'project'
  title: string
  outcome: string
  previewImage: string
  previewAlt: string
  metrics: Array<{ value: string; label: string }>
  stack: string[]
  liveUrl: string | null
  liveLabel: string
}

export interface AiSolutionCardData {
  kind: 'ai_solution'
  goalTitle: string
  headline: string
  outcomes: string[]
  provenBlocks: string[]
  referenceProject: string
  referenceSummary: string
  kickoffQuestions: string[]
  citations: string[]
}

export interface ConciergeCardData {
  kind: 'concierge'
  reason: 'unconfigured' | 'quota_exhausted'
  title: string
  body: string
}

export type CompanionCard =
  | RoleFitCardData
  | ProjectCardData
  | AiSolutionCardData
  | ConciergeCardData

export interface CompanionReaction {
  key: string
  text: string
  prompt: string
  at: number
}

export interface CompanionMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  tools?: CompanionToolTrace[]
  cards?: CompanionCard[]
  citations?: string[]
  providerLabel?: string
  error?: boolean
  streaming?: boolean
}

export interface WorldCommand {
  id: number
  targetWorld: 'choco-island' | 'ice-island' | 'origami-grove' | 'royal-india'
  kind: 'start_tour' | 'stop_tour' | 'visit_district' | 'visit_summit' | 'set_lighting' | 'celebrate' | 'inspect_project'
  districtId?: string
  openPanel?: boolean
  lightingMode?: string
  projectTitle?: string
}

const REACTION_COOLDOWN_MS = 18_000

function getCardDedupKey(card: CompanionCard): string {
  if (card.kind === 'role_fit') return `role_fit:${card.roleFocus.toLowerCase()}`
  if (card.kind === 'project') return `project:${card.title.toLowerCase()}`
  if (card.kind === 'ai_solution') return `ai_solution:${card.goalTitle.toLowerCase()}`
  return `concierge:${card.reason}`
}

/** Lightweight shared mutable ref read at 60fps by the 3D companion without React re-renders. */
export const companionLiveRef = {
  mood: 'idle' as CompanionMood,
  isOpen: false,
  waveUntil: 0,
  spinBoostUntil: 0,
}

interface CompanionState {
  isOpen: boolean
  mood: CompanionMood
  greetingDismissed: boolean
  /** Server-issued opaque session token held strictly in JS memory (never localStorage). */
  sessionToken: string | null
  messages: CompanionMessage[]
  isSending: boolean
  /** True briefly when /api/chat/health takes >900ms (e.g. cold-starting container). */
  serverWaking: boolean
  /** Project card spotlighted on the landing page by Ansh.ai. */
  spotlightProject: { title: string; at: number } | null
  /** Pending world-side command consumed by the mounted world shell. */
  pendingWorldCommand: WorldCommand | null
  /** Optional transient banner text shown after Ansh.ai executes a quick helper (e.g. Copy email). */
  actionNotice: { text: string; at: number; href?: string; linkLabel?: string } | null
  /** Transient contextual nudge surfaced near 3D landmarks (cooldown-throttled). */
  activeReaction: CompanionReaction | null
  lastReactionAt: number
  seenReactionKeys: string[]
  /** Transient hide flag synced from the active 3D world (postcard/telescope/hudHidden). */
  worldHudHidden: boolean
  /** Current world lighting/sky mood synced by the active 3D world (keeps world stores off landing chunk). */
  activeAtmosphere: string | null

  setOpen: (open: boolean) => void
  toggleOpen: () => void
  setMood: (mood: CompanionMood) => void
  dismissGreeting: () => void
  setSessionToken: (token: string | null) => void
  setSending: (sending: boolean) => void
  setServerWaking: (waking: boolean) => void
  addMessage: (msg: CompanionMessage) => void
  appendAssistantDelta: (id: string, delta: string) => void
  addAssistantTool: (id: string, tool: CompanionToolTrace) => void
  addAssistantCard: (id: string, card: CompanionCard) => void
  finalizeAssistantMessage: (id: string, patch: Partial<CompanionMessage>) => void
  clearMessages: () => void
  triggerSpotlightProject: (title: string) => void
  clearSpotlightProject: () => void
  dispatchWorldCommand: (cmd: Omit<WorldCommand, 'id'>) => void
  consumeWorldCommand: (id: number) => void
  showActionNotice: (text: string, link?: { href: string; label: string }) => void
  clearActionNotice: () => void
  showReaction: (key: string, text: string, prompt: string) => void
  dismissReaction: () => void
  clearWorldReactions: () => void
  setWorldHudHidden: (hidden: boolean) => void
  setActiveAtmosphere: (atmosphere: string | null) => void
  triggerWave: (durationMs?: number) => void
}

let nextCmdId = 1

export const useCompanionStore = create<CompanionState>((set) => ({
  isOpen: false,
  mood: 'idle',
  greetingDismissed: false,
  sessionToken: null,
  messages: [],
  isSending: false,
  serverWaking: false,
  spotlightProject: null,
  pendingWorldCommand: null,
  actionNotice: null,
  activeReaction: null,
  lastReactionAt: 0,
  seenReactionKeys: [],
  worldHudHidden: false,
  activeAtmosphere: null,

  setOpen: (isOpen) => {
    companionLiveRef.isOpen = isOpen
    if (isOpen) companionLiveRef.waveUntil = performance.now() + 900
    set((s) => {
      const nextMood =
        isOpen && s.mood === 'idle'
          ? 'happy'
          : !isOpen && (s.mood === 'curious' || s.mood === 'listening')
            ? 'idle'
            : s.mood
      companionLiveRef.mood = nextMood
      return {
        isOpen,
        greetingDismissed: isOpen ? true : s.greetingDismissed,
        activeReaction: isOpen ? null : s.activeReaction,
        mood: nextMood,
      }
    })
  },
  toggleOpen: () =>
    set((s) => {
      const next = !s.isOpen
      const nextMood: CompanionMood = next ? 'happy' : 'idle'
      companionLiveRef.isOpen = next
      companionLiveRef.mood = nextMood
      if (next) companionLiveRef.waveUntil = performance.now() + 900
      return {
        isOpen: next,
        greetingDismissed: next ? true : s.greetingDismissed,
        activeReaction: next ? null : s.activeReaction,
        mood: nextMood,
      }
    }),
  setMood: (mood) => {
    companionLiveRef.mood = mood
    if (mood === 'acting' || mood === 'happy') {
      companionLiveRef.spinBoostUntil = performance.now() + 1200
    }
    set({ mood })
  },
  dismissGreeting: () => set({ greetingDismissed: true }),
  setSessionToken: (sessionToken) => set({ sessionToken }),
  setSending: (isSending) => set({ isSending }),
  setServerWaking: (serverWaking) => set({ serverWaking }),
  addMessage: (msg) => set((s) => ({ messages: [...s.messages, msg] })),
  appendAssistantDelta: (id, delta) =>
    set((s) => ({
      messages: s.messages.map((m) => (m.id === id ? { ...m, text: m.text + delta } : m)),
    })),
  addAssistantTool: (id, tool) =>
    set((s) => ({
      messages: s.messages.map((m) => (m.id === id ? { ...m, tools: [...(m.tools ?? []), tool] } : m)),
    })),
  addAssistantCard: (id, card) =>
    set((s) => {
      const nextKey = getCardDedupKey(card)
      return {
        messages: s.messages.map((m) => {
          if (m.id !== id) return m
          const existing = m.cards ?? []
          if (existing.some((c) => getCardDedupKey(c) === nextKey)) return m
          return { ...m, cards: [...existing, card] }
        }),
      }
    }),
  finalizeAssistantMessage: (id, patch) =>
    set((s) => ({
      messages: s.messages.map((m) => (m.id === id ? { ...m, ...patch, streaming: false } : m)),
    })),
  clearMessages: () => {
    companionLiveRef.mood = 'idle'
    set({ messages: [], sessionToken: null, mood: 'idle', actionNotice: null, isSending: false })
  },
  triggerSpotlightProject: (title) => set({ spotlightProject: { title, at: performance.now() } }),
  clearSpotlightProject: () => set({ spotlightProject: null }),
  dispatchWorldCommand: (cmd) => {
    const id = nextCmdId++
    set({ pendingWorldCommand: { ...cmd, id } })
  },
  consumeWorldCommand: (id) =>
    set((s) => (s.pendingWorldCommand?.id === id ? { pendingWorldCommand: null } : s)),
  showActionNotice: (text, link) =>
    set({ actionNotice: { text, at: performance.now(), href: link?.href, linkLabel: link?.label } }),
  clearActionNotice: () => set({ actionNotice: null }),
  showReaction: (key, text, prompt) =>
    set((s) => {
      const now = performance.now()
      if (s.isOpen || s.worldHudHidden) return s
      if (s.seenReactionKeys.includes(key)) return s
      if (s.lastReactionAt > 0 && now - s.lastReactionAt < REACTION_COOLDOWN_MS) return s
      companionLiveRef.waveUntil = now + 850
      return {
        activeReaction: { key, text, prompt, at: now },
        lastReactionAt: now,
        seenReactionKeys: [...s.seenReactionKeys, key],
      }
    }),
  dismissReaction: () => set({ activeReaction: null }),
  clearWorldReactions: () => set({ activeReaction: null, lastReactionAt: 0, seenReactionKeys: [] }),
  setWorldHudHidden: (worldHudHidden) =>
    set((s) => ({ worldHudHidden, activeReaction: worldHudHidden ? null : s.activeReaction })),
  setActiveAtmosphere: (activeAtmosphere) => set({ activeAtmosphere }),
  triggerWave: (durationMs = 950) => {
    companionLiveRef.waveUntil = performance.now() + durationMs
    companionLiveRef.spinBoostUntil = performance.now() + durationMs
  },
}))
