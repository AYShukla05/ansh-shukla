import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import {
  useCompanionStore,
  type CompanionCard,
  type CompanionMood,
  type CompanionSurface,
  type CompanionToolTrace,
  type ConciergeCardData,
  type RoleFitCardData,
} from '../../store/useCompanionStore'
import { useGameStore } from '../../store/useGameStore'
import { CompanionCardView } from './CompanionCards'
import { PipAvatar } from './PipAvatar'
import { SafeMarkdown } from './SafeMarkdown'
import { useVoiceInput } from './useVoiceInput'
import './companion.css'

const MAX_MESSAGE_CHARS = 1500
const MAX_JD_CHARS = 6000
const MIN_JD_CHARS = 15
const HEALTH_TTL_MS = 60_000
const REACTION_VISIBLE_MS = 4500
const EMAIL_ADDRESS = 'ayshukla2001@gmail.com'
const RESUME_PATH = '/Ansh-Shukla-Resume.pdf'
const PASTE_JD_STARTER = 'Paste a job description'

interface PipWidgetProps {
  surface: CompanionSurface
  onEnterWorld: (worldId: string) => void
  onExitWorld: (sectionId?: string) => void
  onNavigateLandingSection: (sectionId: string) => void
}

interface ClientActionPayload {
  type?: string
  sectionId?: string
  projectTitle?: string
  worldId?: string
  guideAction?: string
  districtId?: string
  openPanel?: boolean
  lightingMode?: string
  contactAction?: string
}

interface ChatHealthStatus {
  configured: boolean
  available: boolean
  checkedAt: number
}

const STARTERS_BY_SURFACE: Record<CompanionSurface, readonly string[]> = {
  landing: [
    'Why should we hire Ansh?',
    'How can Ansh help our business with AI?',
    PASTE_JD_STARTER,
    'Show me Ansh’s standout projects',
  ],
  'choco-island': [
    'Start the guided tour of Bonbon Isle',
    'Why should we hire Ansh?',
    'Switch the sky to twilight',
    'Show me SmartKart in the harbour',
  ],
  'ice-island': [
    'Start the guided expedition of Aurora Isle',
    'How can Ansh help our business with AI?',
    'Switch the sky to alpenglow',
    'Take me to the Southern Alps Summit',
  ],
  'origami-grove': [
    'Start the guided tour of Origami Grove',
    'Switch the lighting to dusk',
    'Take me to Crane Summit',
    'Show me Ansh’s standout projects',
  ],
  'royal-india': [
    'Why should we hire Ansh?',
    'How can Ansh help our business with AI?',
    PASTE_JD_STARTER,
    'Show me Ansh’s standout projects',
  ],
}

const SURFACE_LABELS: Record<CompanionSurface, string> = {
  landing: 'Ansh’s AI Representative',
  'choco-island': 'Ansh’s AI Representative · Bonbon Isle',
  'ice-island': 'Ansh’s AI Representative · Aurora Isle',
  'origami-grove': 'Ansh’s AI Representative · Origami Grove',
  'royal-india': 'Ansh’s AI Representative · Royal India',
}

const WELCOME_COPY: Record<CompanionSurface, string> = {
  landing:
    'Ask how Ansh can help your team or business, paste a job description for an instant fit check, or jump into a 3D world.',
  'choco-island':
    'Welcome to Bonbon Isle. Ask why teams hire Ansh, launch a guided tour, or shift the island sky.',
  'ice-island':
    'Welcome to Aurora Isle. Ask how Ansh delivers results, start the expedition tour, or change the polar sky.',
  'origami-grove':
    'Welcome to Origami Grove. Explore unfolding pavilions, cross the river as a paper boat, shift the light to dusk, or ask about Ansh.',
  'royal-india':
    'Welcome to Royal India. Ride across Bharat, explore each heritage monument, or ask about Ansh’s work and fit for your team.',
}

const GREETING_COPY: Record<CompanionSurface, string> = {
  landing: 'see why teams hire Ansh, paste a JD, or explore a 3D world.',
  'choco-island': 'start a guided tour, shift the sky, or ask about Ansh.',
  'ice-island': 'start the expedition, shift the sky, or ask about Ansh.',
  'origami-grove': 'unfold the grove, shift to golden hour, or ask about Ansh.',
  'royal-india': 'explore heritage landmarks, ask about Ansh, or paste a JD.',
}

const SECTION_LABELS: Record<string, string> = {
  about: 'About',
  worlds: '3D Worlds',
  project: 'Projects',
  skills: 'Skills',
  experience: 'Experience',
  education: 'Education',
  contact: 'Contact',
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function formatCitationLabel(citation: string): string {
  if (citation.startsWith('project:')) return citation.slice('project:'.length)
  return SECTION_LABELS[citation] ?? citation
}

function makeConciergeCard(reason: 'unconfigured' | 'quota_exhausted'): ConciergeCardData {
  if (reason === 'unconfigured') {
    return {
      kind: 'concierge',
      reason,
      title: 'Live AI chat is currently offline',
      body: 'You can still run an instant job-description fit check, open Ansh’s resume, browse his standout projects, or reach him directly below.',
    }
  }
  return {
    kind: 'concierge',
    reason,
    title: 'Live AI chat is taking a brief breather',
    body: 'Ansh.ai’s live reply limit resets automatically. Meanwhile, you can run an instant role-fit check, grab Ansh’s resume, or message him directly right here.',
  }
}

function isCompanionCard(value: unknown): value is CompanionCard {
  if (typeof value !== 'object' || value === null) return false
  const kind = (value as { kind?: unknown }).kind
  return kind === 'role_fit' || kind === 'project' || kind === 'ai_solution' || kind === 'concierge'
}

async function copyEmailToClipboard(): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(EMAIL_ADDRESS)
      return true
    }
  } catch {
    // Fallback below
  }
  try {
    const area = document.createElement('textarea')
    area.value = EMAIL_ADDRESS
    area.setAttribute('readonly', '')
    area.className = 'sr-only'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}

function pulseResumeLinks(): void {
  const links = document.querySelectorAll<HTMLAnchorElement>(`a[href="${RESUME_PATH}"]`)
  links.forEach((el) => el.classList.add('pip-resume-pulse'))
  if (links.length > 0) {
    links[0].scrollIntoView({ behavior: 'smooth', block: 'center' })
    window.setTimeout(() => {
      links.forEach((el) => el.classList.remove('pip-resume-pulse'))
    }, 2800)
  }
}

export function PipWidget({
  surface,
  onEnterWorld,
  onExitWorld,
  onNavigateLandingSection,
}: PipWidgetProps) {
  const isOpen = useCompanionStore((s) => s.isOpen)
  const mood = useCompanionStore((s) => s.mood)
  const greetingDismissed = useCompanionStore((s) => s.greetingDismissed)
  const messages = useCompanionStore((s) => s.messages)
  const isSending = useCompanionStore((s) => s.isSending)
  const serverWaking = useCompanionStore((s) => s.serverWaking)
  const actionNotice = useCompanionStore((s) => s.actionNotice)
  const activeReaction = useCompanionStore((s) => s.activeReaction)
  const worldHudHidden = useCompanionStore((s) => s.worldHudHidden)
  const activeAtmosphere = useCompanionStore((s) => s.activeAtmosphere)

  const setOpen = useCompanionStore((s) => s.setOpen)
  const toggleOpen = useCompanionStore((s) => s.toggleOpen)
  const setMood = useCompanionStore((s) => s.setMood)
  const setServerWaking = useCompanionStore((s) => s.setServerWaking)
  const dismissGreeting = useCompanionStore((s) => s.dismissGreeting)
  const dismissReaction = useCompanionStore((s) => s.dismissReaction)
  const clearMessages = useCompanionStore((s) => s.clearMessages)
  const clearActionNotice = useCompanionStore((s) => s.clearActionNotice)

  const appReady = useGameStore((s) => s.appReady)

  const [draft, setDraft] = useState('')
  const [jdOpen, setJdOpen] = useState(false)
  const [jdDraft, setJdDraft] = useState('')
  const [greetingReady, setGreetingReady] = useState(false)
  const [lastFailedPrompt, setLastFailedPrompt] = useState<{ message?: string; jobDescription?: string } | null>(null)

  const scrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const jdTextareaRef = useRef<HTMLTextAreaElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const healthRef = useRef<ChatHealthStatus | null>(null)
  const healthInFlightRef = useRef<Promise<ChatHealthStatus | null> | null>(null)
  const inputFocusedRef = useRef(false)
  const surfaceRef = useRef(surface)
  const draftRef = useRef(draft)

  useEffect(() => {
    surfaceRef.current = surface
  }, [surface])

  useEffect(() => {
    draftRef.current = draft
  }, [draft])

  // Clear one-shot world landmark reactions whenever switching surfaces.
  useEffect(() => {
    useCompanionStore.getState().clearWorldReactions()
  }, [surface])

  // Allow page CTAs (e.g. Contact section) to open Ansh.ai directly into the Paste-a-JD panel.
  useEffect(() => {
    const onOpenJd = () => {
      setOpen(true)
      setJdOpen(true)
    }
    window.addEventListener('ansh:open-jd', onOpenJd)
    return () => window.removeEventListener('ansh:open-jd', onOpenJd)
  }, [setOpen])

  const voice = useVoiceInput({
    getBaseText: () => draftRef.current,
    onTranscript: (text) => setDraft(text),
    onListeningChange: (listening) => {
      const store = useCompanionStore.getState()
      if (listening) {
        store.setMood('listening')
      } else if (store.mood === 'listening') {
        store.setMood('idle')
      }
    },
    maxChars: MAX_MESSAGE_CHARS,
  })
  const { stop: stopVoice, clearError: clearVoiceError } = voice

  const isHiddenInWorld = surface !== 'landing' && (!appReady || worldHudHidden)
  const showReaction = !isHiddenInWorld && !isOpen && activeReaction !== null
  const showGreeting =
    !showReaction && greetingReady && !isHiddenInWorld && !isOpen && !greetingDismissed && messages.length === 0

  // Auto-fade transient contextual 3D landmark reactions after 4.5s.
  useEffect(() => {
    if (!showReaction || !activeReaction) return
    const timer = window.setTimeout(() => {
      if (useCompanionStore.getState().activeReaction?.at === activeReaction.at) {
        dismissReaction()
      }
    }, REACTION_VISIBLE_MS)
    return () => window.clearTimeout(timer)
  }, [showReaction, activeReaction, dismissReaction])

  // Gently present a single dismissible greeting once on desktop after initial paint settles.
  useEffect(() => {
    if (isHiddenInWorld || isOpen || greetingDismissed || messages.length > 0 || greetingReady) {
      return
    }
    const isDesktop = typeof window !== 'undefined' && window.matchMedia('(min-width: 901px)').matches
    if (!isDesktop) return
    const timer = window.setTimeout(() => setGreetingReady(true), 1900)
    return () => window.clearTimeout(timer)
  }, [isHiddenInWorld, isOpen, greetingDismissed, messages.length, greetingReady])

  // Cold-start warm-up ping when opening the drawer (throttled to once per 60s).
  useEffect(() => {
    if (!isOpen) return
    const cached = healthRef.current
    if (cached && Date.now() - cached.checkedAt < HEALTH_TTL_MS) return

    let cancelled = false
    const wakeTimer = window.setTimeout(() => {
      if (!cancelled) setServerWaking(true)
    }, 900)

    const req = fetch('/api/chat/health')
      .then(async (res) => {
        if (!res.ok) return null
        const data = (await res.json()) as { configured?: boolean; available?: boolean }
        const status: ChatHealthStatus = {
          configured: Boolean(data.configured),
          available: Boolean(data.available),
          checkedAt: Date.now(),
        }
        healthRef.current = status
        return status
      })
      .catch(() => null)
      .finally(() => {
        window.clearTimeout(wakeTimer)
        if (!cancelled) setServerWaking(false)
        if (healthInFlightRef.current === req) {
          healthInFlightRef.current = null
        }
      })

    healthInFlightRef.current = req
    return () => {
      cancelled = true
      window.clearTimeout(wakeTimer)
      setServerWaking(false)
    }
  }, [isOpen, setServerWaking])

  // Stop active voice recording if the drawer closes or JD panel opens.
  useEffect(() => {
    if (!isOpen || jdOpen) {
      stopVoice()
    }
  }, [isOpen, jdOpen, stopVoice])

  // Auto-ease excited moods back to calm idle after finishing an action.
  useEffect(() => {
    if (mood !== 'happy' && mood !== 'acting') return
    const timer = window.setTimeout(() => {
      if (useCompanionStore.getState().mood === mood) {
        setMood('idle')
      }
    }, 2600)
    return () => window.clearTimeout(timer)
  }, [mood, setMood])

  // Auto-clear transient inline action notice.
  useEffect(() => {
    if (!actionNotice) return
    const timer = window.setTimeout(() => clearActionNotice(), 5200)
    return () => window.clearTimeout(timer)
  }, [actionNotice, clearActionNotice])

  // Keep newest streamed tokens scrolled into view; keep welcome state pinned to the top.
  useEffect(() => {
    const el = scrollRef.current
    if (!el || !isOpen) return
    el.scrollTop = messages.length === 0 ? 0 : el.scrollHeight
  }, [messages, isOpen])

  // Focus appropriate input shortly after opening on desktop pointers.
  useEffect(() => {
    if (!isOpen) return
    const isCoarse = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
    if (isCoarse) return
    const timer = window.setTimeout(() => {
      if (jdOpen) jdTextareaRef.current?.focus()
      else textareaRef.current?.focus()
    }, 60)
    return () => window.clearTimeout(timer)
  }, [isOpen, jdOpen])

  const lockWorldInput = useCallback(() => {
    inputFocusedRef.current = true
    if (surfaceRef.current !== 'landing') {
      useGameStore.getState().setControlsEnabled(false)
    }
  }, [])

  const releaseWorldInputLock = useCallback(() => {
    if (!inputFocusedRef.current) return
    inputFocusedRef.current = false
    if (surfaceRef.current !== 'landing' && !useGameStore.getState().openSectionId) {
      useGameStore.getState().setControlsEnabled(true)
    }
  }, [])

  useEffect(() => {
    if (!isOpen || isHiddenInWorld || surface === 'landing') {
      releaseWorldInputLock()
    }
  }, [isOpen, isHiddenInWorld, surface, releaseWorldInputLock])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
      releaseWorldInputLock()
    }
  }, [releaseWorldInputLock])

  // Capture Escape first while drawer is open (closes Paste-a-JD panel first, then drawer).
  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        if (jdOpen) {
          setJdOpen(false)
        } else {
          setOpen(false)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [isOpen, jdOpen, setOpen])

  const executeClientAction = useCallback(
    (action: ClientActionPayload) => {
      const store = useCompanionStore.getState()
      const currentSurface = surfaceRef.current

      if (action.type === 'navigate_section' && action.sectionId) {
        if (currentSurface === 'landing') {
          onNavigateLandingSection(action.sectionId)
        } else {
          onExitWorld(action.sectionId)
        }
        return
      }

      if (action.type === 'inspect_project' && action.projectTitle) {
        if (currentSurface === 'landing') {
          store.triggerSpotlightProject(action.projectTitle)
          onNavigateLandingSection('project')
        } else {
          textareaRef.current?.blur()
          releaseWorldInputLock()
          store.dispatchWorldCommand({
            targetWorld: currentSurface,
            kind: 'inspect_project',
            projectTitle: action.projectTitle,
          })
        }
        return
      }

      if (action.type === 'enter_world' && action.worldId) {
        if (action.worldId === 'landing') {
          onExitWorld()
        } else if (action.worldId !== currentSurface) {
          onEnterWorld(action.worldId)
        }
        return
      }

      if (action.type === 'world_guide' && action.guideAction && currentSurface !== 'landing') {
        const kind = action.guideAction as
          | 'start_tour'
          | 'stop_tour'
          | 'visit_district'
          | 'visit_summit'
          | 'set_lighting'
          | 'celebrate'

        if (kind === 'start_tour' || kind === 'visit_district' || kind === 'visit_summit' || kind === 'celebrate') {
          textareaRef.current?.blur()
          releaseWorldInputLock()
        }
        store.dispatchWorldCommand({
          targetWorld: currentSurface,
          kind,
          districtId: action.districtId,
          openPanel: action.openPanel,
          lightingMode: action.lightingMode,
        })
        return
      }

      if (action.type === 'contact_action') {
        if (action.contactAction === 'copy_email') {
          void copyEmailToClipboard().then((copied) => {
            store.showActionNotice(copied ? `Copied ${EMAIL_ADDRESS}` : `Email: ${EMAIL_ADDRESS}`)
          })
        } else if (action.contactAction === 'highlight_resume') {
          store.showActionNotice('Resume ready to view:', {
            href: RESUME_PATH,
            label: 'Open Resume PDF',
          })
          if (currentSurface === 'landing') {
            pulseResumeLinks()
          }
        } else if (action.contactAction === 'open_contact') {
          if (currentSurface === 'landing') {
            onNavigateLandingSection('contact')
          } else {
            textareaRef.current?.blur()
            releaseWorldInputLock()
            store.dispatchWorldCommand({
              targetWorld: currentSurface,
              kind: 'visit_district',
              districtId: 'contact',
              openPanel: true,
            })
          }
        }
      }
    },
    [onEnterWorld, onExitWorld, onNavigateLandingSection, releaseWorldInputLock],
  )

  const handleCitationClick = useCallback(
    (citation: string) => {
      if (citation.startsWith('project:')) {
        executeClientAction({ type: 'inspect_project', projectTitle: citation.slice('project:'.length) })
      } else if (surfaceRef.current === 'landing') {
        executeClientAction({ type: 'navigate_section', sectionId: citation })
      } else if (citation === 'worlds') {
        executeClientAction({ type: 'navigate_section', sectionId: 'worlds' })
      } else {
        executeClientAction({ type: 'world_guide', guideAction: 'visit_district', districtId: citation, openPanel: true })
      }
    },
    [executeClientAction],
  )

  const cardHandlers = useMemo(
    () => ({
      surface,
      onCite: handleCitationClick,
      onCopyEmail: () => executeClientAction({ type: 'contact_action', contactAction: 'copy_email' }),
      onSpotlightProject: (title: string) => executeClientAction({ type: 'inspect_project', projectTitle: title }),
      onOpenJd: () => setJdOpen(true),
      onShowProjects: () => {
        if (surfaceRef.current === 'landing') {
          executeClientAction({ type: 'navigate_section', sectionId: 'project' })
        } else {
          executeClientAction({ type: 'world_guide', guideAction: 'visit_district', districtId: 'project', openPanel: true })
        }
      },
      onPrimaryWorldAction: () => {
        if (surfaceRef.current === 'landing') {
          executeClientAction({ type: 'navigate_section', sectionId: 'worlds' })
        } else {
          executeClientAction({ type: 'world_guide', guideAction: 'start_tour' })
        }
      },
    }),
    [surface, handleCitationClick, executeClientAction],
  )

  const resolveFreshHealth = useCallback(async (): Promise<ChatHealthStatus | null> => {
    const cached = healthRef.current
    if (cached && Date.now() - cached.checkedAt < HEALTH_TTL_MS) {
      return cached
    }
    if (healthInFlightRef.current) {
      return Promise.race([
        healthInFlightRef.current,
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 250)),
      ])
    }
    return null
  }, [])

  const submitTurn = useCallback(
    async (opts: { message?: string; jobDescription?: string }) => {
      const trimmedMsg = opts.message?.trim() ?? ''
      const trimmedJd = opts.jobDescription?.trim() ?? ''
      if ((!trimmedMsg && !trimmedJd) || useCompanionStore.getState().isSending) return

      stopVoice()
      clearVoiceError()

      const store = useCompanionStore.getState()
      const game = useGameStore.getState()

      if (trimmedJd) {
        setJdOpen(false)
        setJdDraft('')
      } else {
        setDraft('')
        if (textareaRef.current) textareaRef.current.rows = 1
      }
      setLastFailedPrompt(null)

      const userLabel = trimmedJd
        ? `Shared a job description (${trimmedJd.length.toLocaleString()} chars)`
        : trimmedMsg

      const userId = makeId('u')
      const assistantId = makeId('a')

      store.addMessage({ id: userId, role: 'user', text: userLabel })
      store.addMessage({ id: assistantId, role: 'assistant', text: '', streaming: true })
      store.setSending(true)
      store.setMood('thinking')

      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      let finalized = false

      try {
        // When health confirms live LLM providers are offline or cooling down,
        // route JDs through /api/chat/role-fit (200 OK) and show the honest concierge card
        // cleanly without surfacing red error bubbles or spurious 503 console errors.
        const health = await resolveFreshHealth()
        if (health && (!health.configured || !health.available)) {
          const reason = health.configured ? 'quota_exhausted' : 'unconfigured'
          const cards: CompanionCard[] = []
          let citations: string[] | undefined

          if (trimmedJd) {
            const fitRes = await fetch('/api/chat/role-fit', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ jobDescription: trimmedJd }),
              signal: controller.signal,
            })
            if (!fitRes.ok) {
              const errData = (await fitRes.json().catch(() => ({}))) as { message?: string }
              useCompanionStore.getState().finalizeAssistantMessage(assistantId, {
                text: errData.message ?? 'Could not check that job description right now.',
                error: true,
              })
              useCompanionStore.getState().setMood('idle')
              finalized = true
              return
            }
            const fitJson = (await fitRes.json()) as { card?: RoleFitCardData }
            if (fitJson.card && fitJson.card.kind === 'role_fit') {
              cards.push(fitJson.card)
              citations = ['skills', 'experience', 'project:SmartKart', 'project:LoreTrace']
            }
          }

          cards.push(makeConciergeCard(reason))
          useCompanionStore.getState().finalizeAssistantMessage(assistantId, {
            text: '',
            cards,
            citations,
          })
          useCompanionStore.getState().setMood(trimmedJd ? 'happy' : 'idle')
          finalized = true
          return
        }

        const currentSurface = surfaceRef.current
        const contextPayload = {
          surface: currentSurface,
          openSection: game.openSectionId,
          nearLandmark: game.nearBuildingId,
          visitedCount: game.visitedSectionIds.length,
          lightingMode: currentSurface === 'choco-island' ? activeAtmosphere : null,
          skyMood: currentSurface === 'ice-island' ? activeAtmosphere : null,
        }

        const headers: Record<string, string> = { 'Content-Type': 'application/json' }
        if (store.sessionToken) {
          headers['X-Chat-Session'] = store.sessionToken
        }

        const requestBody = trimmedJd
          ? { jobDescription: trimmedJd, context: contextPayload }
          : { message: trimmedMsg, context: contextPayload }

        const response = await fetch('/api/chat', {
          method: 'POST',
          headers,
          body: JSON.stringify(requestBody),
          signal: controller.signal,
        })

        if (!response.ok || !response.body) {
          let payload: {
            code?: string
            message?: string
            concierge?: unknown
            card?: unknown
          } = {}
          try {
            payload = (await response.json()) as typeof payload
          } catch {
            // Keep empty payload
          }

          if (response.status === 503 && isCompanionCard(payload.concierge)) {
            healthRef.current = {
              configured: payload.code !== 'MISSING_API_KEY',
              available: false,
              checkedAt: Date.now(),
            }
            const cards: CompanionCard[] = []
            if (isCompanionCard(payload.card)) cards.push(payload.card)
            cards.push(payload.concierge)
            useCompanionStore.getState().finalizeAssistantMessage(assistantId, {
              text: '',
              cards,
              citations:
                isCompanionCard(payload.card) && payload.card.kind === 'role_fit'
                  ? ['skills', 'experience', 'project:SmartKart', 'project:LoreTrace']
                  : undefined,
            })
            useCompanionStore.getState().setMood(isCompanionCard(payload.card) ? 'happy' : 'idle')
            finalized = true
            return
          }

          const errMsg = payload.message || 'Ansh.ai could not reach the server right now. Please try again.'
          setLastFailedPrompt(trimmedJd ? { jobDescription: trimmedJd } : { message: trimmedMsg })
          useCompanionStore.getState().finalizeAssistantMessage(assistantId, {
            text: errMsg,
            error: true,
          })
          useCompanionStore.getState().setMood('idle')
          finalized = true
          return
        }

        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''

        const handleSseBlock = (block: string) => {
          const lines = block.split('\n')
          let eventName = 'message'
          const dataLines: string[] = []
          for (const line of lines) {
            if (line.startsWith('event:')) {
              eventName = line.slice(6).trim()
            } else if (line.startsWith('data:')) {
              dataLines.push(line.slice(5).trimStart())
            }
          }
          if (dataLines.length === 0) return

          let data: Record<string, unknown>
          try {
            data = JSON.parse(dataLines.join('\n')) as Record<string, unknown>
          } catch {
            return
          }

          const s = useCompanionStore.getState()
          if (eventName === 'session' && typeof data.sessionToken === 'string') {
            s.setSessionToken(data.sessionToken)
          } else if (eventName === 'mood' && typeof data.mood === 'string') {
            s.setMood(data.mood as CompanionMood)
          } else if (eventName === 'delta' && typeof data.text === 'string') {
            s.appendAssistantDelta(assistantId, data.text)
          } else if (eventName === 'tool' && typeof data.id === 'string' && typeof data.name === 'string') {
            const tool: CompanionToolTrace = {
              id: data.id,
              name: data.name,
              label: typeof data.label === 'string' ? data.label : data.name,
              args: (typeof data.args === 'object' && data.args !== null ? data.args : {}) as Record<string, unknown>,
              result: (typeof data.result === 'object' && data.result !== null ? data.result : {}) as Record<string, unknown>,
            }
            s.addAssistantTool(assistantId, tool)
          } else if (eventName === 'card' && isCompanionCard(data)) {
            s.addAssistantCard(assistantId, data)
          } else if (eventName === 'concierge' && isCompanionCard(data)) {
            s.addAssistantCard(assistantId, data)
            healthRef.current = {
              configured: data.kind === 'concierge' ? data.reason !== 'unconfigured' : true,
              available: false,
              checkedAt: Date.now(),
            }
          } else if (eventName === 'action') {
            executeClientAction(data as ClientActionPayload)
          } else if (eventName === 'done') {
            if (typeof data.sessionToken === 'string') s.setSessionToken(data.sessionToken)
            const citations = Array.isArray(data.citations)
              ? data.citations.filter((c): c is string => typeof c === 'string')
              : undefined
            const providerLabel = typeof data.providerLabel === 'string' ? data.providerLabel : undefined
            s.finalizeAssistantMessage(assistantId, { citations, providerLabel })
            const nextMood = typeof data.mood === 'string' ? (data.mood as CompanionMood) : 'happy'
            s.setMood(nextMood)
            finalized = true
          } else if (eventName === 'error') {
            const msg = typeof data.message === 'string' ? data.message : 'Something went wrong while replying.'
            setLastFailedPrompt(trimmedJd ? { jobDescription: trimmedJd } : { message: trimmedMsg })
            s.finalizeAssistantMessage(assistantId, { text: msg, error: true })
            s.setMood('idle')
            finalized = true
          }
        }

        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n')
          let splitIdx: number
          while ((splitIdx = buffer.indexOf('\n\n')) !== -1) {
            const block = buffer.slice(0, splitIdx).trim()
            buffer = buffer.slice(splitIdx + 2)
            if (block) handleSseBlock(block)
          }
        }

        const trailing = buffer.trim()
        if (trailing) handleSseBlock(trailing)

        if (!finalized) {
          useCompanionStore.getState().finalizeAssistantMessage(assistantId, {})
          useCompanionStore.getState().setMood('idle')
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          useCompanionStore.getState().finalizeAssistantMessage(assistantId, { streaming: false })
          return
        }
        setLastFailedPrompt(trimmedJd ? { jobDescription: trimmedJd } : { message: trimmedMsg })
        useCompanionStore.getState().finalizeAssistantMessage(assistantId, {
          text: 'Connection dropped before Ansh.ai finished replying. Please retry.',
          error: true,
        })
        useCompanionStore.getState().setMood('idle')
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null
        }
        useCompanionStore.getState().setSending(false)
      }
    },
    [activeAtmosphere, executeClientAction, resolveFreshHealth, clearVoiceError, stopVoice],
  )

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    void submitTurn({ message: draft })
  }

  const handleJdSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (jdDraft.trim().length < MIN_JD_CHARS) return
    void submitTurn({ jobDescription: jdDraft })
  }

  const handleStarterClick = (prompt: string) => {
    if (prompt === PASTE_JD_STARTER) {
      setJdOpen(true)
      return
    }
    void submitTurn({ message: prompt })
  }

  const handleReactionClick = () => {
    if (!activeReaction) return
    const prompt = activeReaction.prompt
    dismissReaction()
    setOpen(true)
    void submitTurn({ message: prompt })
  }

  const handleComposerKeyDown = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    e.stopPropagation()
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void submitTurn({ message: draft })
    }
  }

  const handleReset = () => {
    abortRef.current?.abort()
    abortRef.current = null
    voice.stop()
    voice.clearError()
    const token = useCompanionStore.getState().sessionToken
    if (token) {
      void fetch('/api/chat/session', {
        method: 'DELETE',
        headers: { 'X-Chat-Session': token },
      }).catch(() => {})
    }
    healthRef.current = null
    setJdOpen(false)
    setLastFailedPrompt(null)
    clearMessages()
  }

  if (isHiddenInWorld) return null

  const starters = STARTERS_BY_SURFACE[surface]
  const lastMsg = messages.length > 0 ? messages[messages.length - 1] : null
  const isSpeaking = Boolean(lastMsg && lastMsg.role === 'assistant' && lastMsg.streaming && lastMsg.text.length > 0)

  const statusSubtitle = voice.isListening
    ? 'Listening...'
    : serverWaking
      ? 'Waking assistant...'
      : isSending
        ? 'Thinking...'
        : mood === 'acting'
          ? 'Running action...'
          : SURFACE_LABELS[surface]

  const lineCount = Math.min(4, Math.max(1, draft.split('\n').length))

  return (
    <aside
      className={`pip-root pip-root--${surface}${isOpen ? ' is-open' : ''}`}
      aria-label="Ansh.ai interactive representative"
    >
      {isOpen && (
        <section
          className="pip-drawer"
          role="dialog"
          aria-modal="false"
          aria-labelledby="pip-drawer-title"
          onKeyDown={(e) => e.stopPropagation()}
          onKeyUp={(e) => e.stopPropagation()}
        >
          <header className="pip-header">
            <div className="pip-header-id">
              <PipAvatar mood={mood} surface={surface} speaking={isSpeaking} size={40} trackCursor />
              <div className="pip-header-copy">
                <h2 id="pip-drawer-title" className="pip-title">Ansh.ai</h2>
                <span className="pip-subtitle">{statusSubtitle}</span>
              </div>
            </div>
            <div className="pip-header-actions">
              {messages.length > 0 && (
                <button
                  type="button"
                  className="pip-icon-btn"
                  onClick={handleReset}
                  title="Start a new conversation"
                >
                  New
                </button>
              )}
              <button
                type="button"
                className="pip-icon-btn"
                onClick={() => setOpen(false)}
                aria-label="Close Ansh.ai chat"
                title="Close (Esc)"
              >
                <svg width="15" height="15" viewBox="0 0 15 15" fill="none" aria-hidden="true">
                  <path d="M3 3L12 12M12 3L3 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          </header>

          <div ref={scrollRef} className="pip-messages" aria-live="polite" aria-relevant="additions text">
            {messages.length === 0 ? (
              <div className="pip-welcome">
                <PipAvatar mood={mood} surface={surface} size={74} trackCursor />
                <p className="pip-welcome-heading">Hi, I’m Ansh.ai</p>
                <p className="pip-welcome-copy">{WELCOME_COPY[surface]}</p>
                <div className="pip-starters">
                  {starters.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      className="pip-starter"
                      onClick={() => handleStarterClick(prompt)}
                    >
                      <span>{prompt}</span>
                      <span className="pip-starter-arrow" aria-hidden="true">&rarr;</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg, idx) => {
                const isLastError = msg.error && idx === messages.length - 1 && Boolean(lastFailedPrompt)
                const hasCards = Boolean(msg.cards && msg.cards.length > 0)
                const hasTools = Boolean(msg.tools && msg.tools.length > 0)
                const showBubble = msg.role === 'user' || msg.text.length > 0 || msg.streaming || msg.error

                return (
                  <div
                    key={msg.id}
                    className={`pip-msg pip-msg--${msg.role}${msg.error ? ' pip-msg--error' : ''}`}
                  >
                    {hasTools && msg.tools && (
                      <div className="pip-tools">
                        {msg.tools.map((tool, tIdx) => (
                          <details key={tool.id} className="pip-tool-trace">
                            <summary className="pip-tool-summary">
                              <span className="pip-tool-label">
                                <span className="pip-tool-glyph" aria-hidden="true">↵</span>
                                <span>{tool.label}</span>
                              </span>
                              <span className="pip-tool-caret">details</span>
                            </summary>
                            <div className="pip-tool-body">
                              <div className="pip-tool-name">{tool.name}()</div>
                              <pre className="pip-tool-json">
                                {JSON.stringify({ input: tool.args, output: tool.result }, null, 2)}
                              </pre>
                              {msg.providerLabel && tIdx === msg.tools!.length - 1 && (
                                <div className="pip-tool-provider">Routed via {msg.providerLabel}</div>
                              )}
                            </div>
                          </details>
                        ))}
                      </div>
                    )}

                    {hasCards && msg.cards && (
                      <div className="pip-cards">
                        {msg.cards.map((card, cIdx) => (
                          <CompanionCardView
                            key={`${card.kind}-${cIdx}`}
                            card={card}
                            handlers={cardHandlers}
                          />
                        ))}
                      </div>
                    )}

                    {showBubble && (
                      <div className="pip-bubble">
                        {msg.role === 'user' ? (
                          msg.text
                        ) : msg.streaming && !msg.text ? (
                          <span className="pip-typing" aria-label="Ansh.ai is composing a reply">
                            <span />
                            <span />
                            <span />
                          </span>
                        ) : (
                          <SafeMarkdown text={msg.text} />
                        )}

                        {isLastError && lastFailedPrompt && (
                          <button
                            type="button"
                            className="pip-retry"
                            onClick={() => void submitTurn(lastFailedPrompt)}
                          >
                            Retry
                          </button>
                        )}
                      </div>
                    )}

                    {msg.citations && msg.citations.length > 0 && !msg.streaming && (
                      <div className="pip-citations" aria-label="Referenced sections">
                        {msg.citations.slice(0, 4).map((citation) => (
                          <button
                            key={citation}
                            type="button"
                            className="pip-citation"
                            onClick={() => handleCitationClick(citation)}
                          >
                            {formatCitationLabel(citation)} ↗
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>

          {actionNotice && (
            <div className="pip-notice" role="status">
              <span>{actionNotice.text}</span>
              {actionNotice.href && actionNotice.linkLabel && (
                <a
                  href={actionNotice.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pip-notice-link"
                >
                  {actionNotice.linkLabel}
                </a>
              )}
            </div>
          )}

          {jdOpen && (
            <form className="pip-jd-panel" onSubmit={handleJdSubmit}>
              <div className="pip-jd-head">
                <label htmlFor="ansh-jd-input" className="pip-jd-label">
                  Paste a job description
                </label>
                <span className="pip-jd-count">
                  {jdDraft.length.toLocaleString()} / {MAX_JD_CHARS.toLocaleString()}
                </span>
              </div>
              <textarea
                id="ansh-jd-input"
                ref={jdTextareaRef}
                className="pip-jd-textarea"
                rows={4}
                maxLength={MAX_JD_CHARS}
                value={jdDraft}
                onChange={(e) => setJdDraft(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                onFocus={lockWorldInput}
                onBlur={releaseWorldInputLock}
                placeholder="Paste role title and requirements here..."
                disabled={isSending}
              />
              <div className="pip-jd-foot">
                <span className="pip-jd-privacy">Avoid pasting confidential NDA or private salary details.</span>
                <div className="pip-jd-actions">
                  <button
                    type="button"
                    className="pip-card-btn"
                    onClick={() => setJdOpen(false)}
                    disabled={isSending}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="pip-send"
                    disabled={isSending || jdDraft.trim().length < MIN_JD_CHARS}
                  >
                    Check Fit
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="pip-composer-wrap">
            <form className="pip-composer" onSubmit={handleSubmit}>
              <textarea
                ref={textareaRef}
                className="pip-input"
                rows={lineCount}
                maxLength={MAX_MESSAGE_CHARS}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value)
                  if (voice.error) voice.clearError()
                }}
                onKeyDown={handleComposerKeyDown}
                onFocus={lockWorldInput}
                onBlur={releaseWorldInputLock}
                placeholder="Ask about Ansh’s work, fit, or AI services..."
                aria-label="Message Ansh.ai"
                disabled={isSending}
              />
              {voice.supported && (
                <button
                  type="button"
                  className={`pip-mic-btn${voice.isListening ? ' is-listening' : ''}`}
                  onClick={voice.toggle}
                  disabled={isSending}
                  aria-label={voice.isListening ? 'Stop voice input' : 'Speak your question'}
                  aria-pressed={voice.isListening}
                  title={voice.isListening ? 'Stop listening' : 'Voice input'}
                >
                  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <rect x="5.5" y="1.8" width="5" height="8" rx="2.5" stroke="currentColor" strokeWidth="1.5" />
                    <path
                      d="M3.2 7.6C3.2 10.25 5.35 12.4 8 12.4C10.65 12.4 12.8 10.25 12.8 7.6M8 12.4V14.5M5.8 14.5H10.2"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              )}
              <button
                type="submit"
                className="pip-send"
                disabled={isSending || draft.trim().length === 0}
              >
                {isSending ? '...' : 'Send'}
              </button>
            </form>
            {voice.error && (
              <p className="pip-voice-err" role="alert">
                {voice.error}
              </p>
            )}
            <div className="pip-composer-foot">
              <div className="pip-composer-meta">
                <button
                  type="button"
                  className={`pip-jd-toggle${jdOpen ? ' is-active' : ''}`}
                  onClick={() => setJdOpen((v) => !v)}
                  disabled={isSending}
                >
                  Paste JD
                </button>
                <span aria-hidden="true">&middot;</span>
                <span>Grounded in resume &amp; projects</span>
              </div>
              {draft.length > 1200 && (
                <span className="pip-char-count">
                  {draft.length}/{MAX_MESSAGE_CHARS}
                </span>
              )}
            </div>
          </div>
        </section>
      )}

      {showReaction && activeReaction && (
        <div className="pip-greeting pip-greeting--reaction" role="status">
          <button
            type="button"
            className="pip-greeting-body"
            onClick={handleReactionClick}
          >
            <strong>Ansh.ai</strong> — {activeReaction.text}
          </button>
          <button
            type="button"
            className="pip-greeting-close"
            onClick={() => dismissReaction()}
            aria-label="Dismiss note"
          >
            &times;
          </button>
        </div>
      )}

      {showGreeting && (
        <div className="pip-greeting" role="status">
          <button
            type="button"
            className="pip-greeting-body"
            onClick={() => setOpen(true)}
          >
            <strong>Ask Ansh.ai</strong> — {GREETING_COPY[surface]}
          </button>
          <button
            type="button"
            className="pip-greeting-close"
            onClick={() => dismissGreeting()}
            aria-label="Dismiss greeting"
          >
            &times;
          </button>
        </div>
      )}

      {!isOpen && (
        <div className="pip-dock">
          <button
            type="button"
            className="pip-trigger"
            onClick={toggleOpen}
            onMouseEnter={() => {
              if (useCompanionStore.getState().mood === 'idle') setMood('curious')
            }}
            onMouseLeave={() => {
              if (useCompanionStore.getState().mood === 'curious') setMood('idle')
            }}
            aria-label="Open Ansh.ai, Ansh’s AI representative"
            aria-expanded={isOpen}
          >
            <PipAvatar mood={mood} surface={surface} size={58} trackCursor />
          </button>
          <span className="pip-dock-label" aria-hidden="true">Ansh.ai</span>
        </div>
      )}
    </aside>
  )
}
