import { initAudio, isMuted } from '../../audio/audioEngine'
import { useGameStore } from '../../store/useGameStore'
import { cancelArrivalIntro, cameraModeState } from './cameraMode'
import { getDistrict, type SectionId } from './districtLayout'
import { clearWalkTarget, elephantState, moveElephantToLandmark, triggerElephantSalute } from './elephantState'
import { playElephantTrumpet } from './royalAudio'
import { useRoyalStore } from './royalStore'

export interface RoyalTourStop {
  id: SectionId
  title: string
  caption: string
  /** Optional intermediate courtyard waypoints so the elephant stays strictly on
   *  the ground promenades and gracefully skirts around the Lotus Reflecting Pool. */
  waypoints: [number, number][]
  /** Optional subtle tourism-film time-of-day applied during the Guided Tour */
  sunHour: number
}

export const ROYAL_TOUR_STOPS: readonly RoyalTourStop[] = [
  {
    id: 'about',
    title: 'Brihadeeswarar Temple · About',
    caption: 'Thanjavur, Tamil Nadu — 3+ years shipping resilient Angular frontends, typed Python APIs & grounded AI systems',
    waypoints: [
      [18, 62],
      [8, 66],
    ],
    sunHour: 9.5,
  },
  {
    id: 'skills',
    title: 'Jantar Mantar Observatory · Skills',
    caption: 'Jaipur Heritage Plaza, Rajasthan — Angular v8–21, TypeScript, Django, FastAPI, PostgreSQL + pgvector & agentic AI',
    waypoints: [
      [-14, 24],
      [-24, -44],
      [-32, -56],
    ],
    sunHour: 11.5,
  },
  {
    id: 'project',
    title: 'Hawa Mahal Palace · Projects',
    caption: 'Jaipur Pink City, Rajasthan — SmartKart, LoreTrace & Interactive Portfolio Worlds right beside Jantar Mantar',
    waypoints: [
      [-42, -74],
      [-38, -80],
    ],
    sunHour: 16.0,
  },
  {
    id: 'experience',
    title: 'Konark Sun Temple · Experience',
    caption: 'Odisha East Coast — multi-tenant SaaS, Angular 8→20 migrations, defense Cesium.js globes & mentoring',
    waypoints: [
      [-10, -28],
      [26, 22],
      [42, 30],
    ],
    sunHour: 17.2,
  },
  {
    id: 'education',
    title: 'Kailasa Temple · Education',
    caption: 'Ellora Caves, Maharashtra — B.Tech Computer Engineering (CGPA 8.81/10) · GATE 2025 Qualified (CS & DA)',
    waypoints: [
      [20, 42],
      [-24, 42],
      [-40, 31],
    ],
    sunHour: 15.0,
  },
  {
    id: 'contact',
    title: 'Meenakshi Gopuram Gate · Contact',
    caption: 'Madurai, Tamil Nadu South — based in Gujarat, India · Open to relocation via email, LinkedIn or GitHub',
    waypoints: [
      [-18, 64],
      [0, 88],
    ],
    sunHour: 10.0,
  },
]

/** Grounded waypoint autopilot read every frame by ElephantCharacter (never flies!). */
export const royalTourWalkState = {
  active: false,
  queue: [] as [number, number][],
  finalLookX: 22,
  finalLookZ: 76,
}

const CANCEL_KEYS = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
])

const DWELL_MS = 2800

interface RuntimeState {
  active: boolean
  stepIndex: number
  phase: 'idle' | 'walking' | 'dwelling'
  dwellStartedAt: number
  timerId: number | null
  keyHandler: ((e: KeyboardEvent) => void) | null
}

const runtime: RuntimeState = {
  active: false,
  stepIndex: 0,
  phase: 'idle',
  dwellStartedAt: 0,
  timerId: null,
  keyHandler: null,
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  )
}

function cleanupListeners() {
  if (runtime.timerId !== null) {
    window.clearInterval(runtime.timerId)
    runtime.timerId = null
  }
  if (runtime.keyHandler) {
    window.removeEventListener('keydown', runtime.keyHandler)
    runtime.keyHandler = null
  }
}

function launchStep(idx: number) {
  const stop = ROYAL_TOUR_STOPS[idx]
  if (!stop) {
    stopRoyalTour(false, true)
    return
  }
  const district = getDistrict(stop.id)
  runtime.stepIndex = idx
  runtime.phase = 'walking'
  runtime.dwellStartedAt = 0
  clearWalkTarget()
  cancelArrivalIntro()

  const tourStore = useRoyalStore.getState()
  tourStore.setSunHour(stop.sunHour)
  tourStore.setTourState({
    active: true,
    stepIndex: idx,
    totalSteps: ROYAL_TOUR_STOPS.length,
    title: stop.title,
    caption: stop.caption,
  })

  if (prefersReducedMotion()) {
    moveElephantToLandmark(district.position[0], district.position[1], district.facingYaw, district.approachDist)
    cameraModeState.snapPending = true
    runtime.phase = 'dwelling'
    runtime.dwellStartedAt = performance.now()
    return
  }

  royalTourWalkState.queue = stop.waypoints.map(([wx, wz]) => [wx, wz])
  royalTourWalkState.finalLookX = district.position[0]
  royalTourWalkState.finalLookZ = district.position[1]
  royalTourWalkState.active = true
}

export function startRoyalTour(): void {
  if (runtime.active) return
  if (!isMuted()) initAudio()

  const game = useGameStore.getState()
  if (game.openSectionId) game.closePanel()

  const store = useRoyalStore.getState()
  if (store.portalOpen) store.setPortalOpen(false)
  if (store.mapExpanded) store.setMapExpanded(false)
  if (store.hudHidden) store.setHudHidden(false)

  cleanupListeners()
  runtime.active = true

  const onKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
    ) {
      return
    }
    if (!runtime.active) return
    if (CANCEL_KEYS.has(e.code)) {
      stopRoyalTour(false)
    }
  }
  runtime.keyHandler = onKeyDown
  window.addEventListener('keydown', onKeyDown)

  triggerElephantSalute()
  playElephantTrumpet()
  launchStep(0)

  runtime.timerId = window.setInterval(() => {
    if (!runtime.active) return
    const curGame = useGameStore.getState()
    const curStore = useRoyalStore.getState()
    if (curGame.openSectionId || curStore.portalOpen || curStore.mapExpanded) {
      stopRoyalTour(false)
      return
    }

    if (runtime.phase === 'walking') {
      if (!royalTourWalkState.active) {
        runtime.phase = 'dwelling'
        runtime.dwellStartedAt = performance.now()
      }
      return
    }

    if (runtime.phase === 'dwelling' && performance.now() - runtime.dwellStartedAt >= DWELL_MS) {
      launchStep(runtime.stepIndex + 1)
    }
  }, 120)
}

export function nextRoyalTourStep(): void {
  if (!runtime.active) return
  const stop = ROYAL_TOUR_STOPS[runtime.stepIndex]
  if (royalTourWalkState.active && stop) {
    royalTourWalkState.active = false
    royalTourWalkState.queue = []
    const district = getDistrict(stop.id)
    moveElephantToLandmark(district.position[0], district.position[1], district.facingYaw, district.approachDist)
    cameraModeState.snapPending = true
    elephantState.speed = 0
  }
  launchStep(runtime.stepIndex + 1)
}

export function stopRoyalTour(snapToCurrentStop = false, completed = false): void {
  if (!runtime.active && !useRoyalStore.getState().tourActive) return
  runtime.active = false
  runtime.phase = 'idle'
  cleanupListeners()
  royalTourWalkState.active = false
  royalTourWalkState.queue = []
  elephantState.speed = 0

  if (snapToCurrentStop) {
    clearWalkTarget()
  }

  useRoyalStore.getState().setSunHour(null)
  useRoyalStore.getState().clearTourState()
  if (completed) {
    triggerElephantSalute()
    playElephantTrumpet()
    useRoyalStore
      .getState()
      .setTourToast('Royal Procession complete — ride freely or press E at any pavilion!')
  }
}
