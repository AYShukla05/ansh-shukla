import { initAudio, isMuted } from '../../audio/audioEngine'
import { useGameStore } from '../../store/useGameStore'
import { useChocoStore } from './chocoStore'
import type { SectionId } from './districtLayout'
import {
  clearPostcardCamera,
  finishGlideNow,
  glideState,
  glideToDistrict,
  glideToProjectShip,
  glideToSpot,
  slideState,
  startRainbowSlide,
} from './navigation'

export type ChocoTourStop =
  | { kind: 'district'; id: SectionId; title: string; caption: string }
  | { kind: 'ship'; projectTitle: string; title: string; caption: string }
  | { kind: 'summit-slide'; title: string; caption: string }

export const CHOCO_TOUR_STOPS: readonly ChocoTourStop[] = [
  {
    kind: 'district',
    id: 'about',
    title: 'Gingerbread Village',
    caption: 'Start here · 3+ yrs shipping production Angular, Python & AI systems',
  },
  {
    kind: 'district',
    id: 'skills',
    title: "Toffee Tinker's Workshop",
    caption: 'Full-stack craft · Angular 20, TypeScript, FastAPI, Django & RAG',
  },
  {
    kind: 'ship',
    projectTitle: 'SmartKart',
    title: 'Project Harbour',
    caption: 'SmartKart & LoreTrace · AI-powered apps moored along the cocoa quay',
  },
  {
    kind: 'summit-slide',
    title: 'Cherry Summit & Rainbow Slide',
    caption: 'Panoramic overlook · Launching down the Rainbow Frosting Slide!',
  },
]

const CANCEL_KEYS = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
])

const NORMAL_DWELL_MS = 2400
const SUMMIT_DWELL_MS = 1600

interface ChocoTourRuntime {
  active: boolean
  stepIndex: number
  phase: 'idle' | 'gliding' | 'dwelling' | 'sliding'
  dwellStartedAt: number
  slideStartedAt: number
  timerId: number | null
  keyHandler: ((e: KeyboardEvent) => void) | null
}

const runtime: ChocoTourRuntime = {
  active: false,
  stepIndex: 0,
  phase: 'idle',
  dwellStartedAt: 0,
  slideStartedAt: 0,
  timerId: null,
  keyHandler: null,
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
  const stop = CHOCO_TOUR_STOPS[idx]
  if (!stop) {
    stopChocoTour(false, true)
    return
  }

  runtime.stepIndex = idx
  runtime.phase = 'gliding'
  runtime.dwellStartedAt = 0

  useChocoStore.getState().setTourState({
    active: true,
    stepIndex: idx,
    totalSteps: CHOCO_TOUR_STOPS.length,
    title: stop.title,
    caption: stop.caption,
  })

  if (stop.kind === 'district') {
    glideToDistrict(stop.id, true)
  } else if (stop.kind === 'ship') {
    glideToProjectShip(stop.projectTitle, true)
  } else {
    glideToSpot('summit', true)
  }
}

export function isChocoTourActive(): boolean {
  return runtime.active
}

export function startChocoTour(): void {
  if (runtime.active) return

  if (!isMuted()) initAudio()

  const game = useGameStore.getState()
  if (game.openSectionId) game.closePanel()

  const choco = useChocoStore.getState()
  if (choco.portalOpen) choco.setPortalOpen(false)
  if (choco.mapExpanded) choco.setMapExpanded(false)
  if (choco.mobileMapOpen) choco.setMobileMapOpen(false)
  if (choco.telescopeActive) choco.closeTelescope()
  if (choco.postcardMode) {
    clearPostcardCamera()
    choco.setPostcardMode(false)
  }

  cleanupListeners()
  runtime.active = true

  const onKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null
    if (
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)
    ) {
      return
    }
    if (!runtime.active) return
    if (CANCEL_KEYS.has(e.code)) {
      stopChocoTour(false)
    }
  }
  runtime.keyHandler = onKeyDown
  window.addEventListener('keydown', onKeyDown)

  launchStep(0)

  runtime.timerId = window.setInterval(() => {
    if (!runtime.active) return
    const curGame = useGameStore.getState()
    const curChoco = useChocoStore.getState()

    // Stop cleanly if the visitor opens a panel, map, portal, telescope, or postcard
    if (
      !curChoco.tourActive ||
      curGame.openSectionId ||
      curChoco.portalOpen ||
      curChoco.mapExpanded ||
      curChoco.telescopeActive ||
      curChoco.postcardMode
    ) {
      stopChocoTour(false)
      return
    }

    const stop = CHOCO_TOUR_STOPS[runtime.stepIndex]
    if (!stop) {
      stopChocoTour(false, true)
      return
    }

    if (runtime.phase === 'gliding') {
      if (!glideState.active && !curChoco.gliding) {
        runtime.phase = 'dwelling'
        runtime.dwellStartedAt = performance.now()
      }
      return
    }

    if (runtime.phase === 'dwelling') {
      const elapsed = performance.now() - runtime.dwellStartedAt
      const targetDwell = stop.kind === 'summit-slide' ? SUMMIT_DWELL_MS : NORMAL_DWELL_MS
      if (elapsed >= targetDwell) {
        if (stop.kind === 'summit-slide') {
          startRainbowSlide()
          runtime.phase = 'sliding'
          runtime.slideStartedAt = performance.now()
        } else {
          launchStep(runtime.stepIndex + 1)
        }
      }
      return
    }

    if (runtime.phase === 'sliding') {
      if ((!slideState.active && !curChoco.sliding) || performance.now() - runtime.slideStartedAt > 14000) {
        stopChocoTour(false, true)
      }
    }
  }, 120)
}

export function nextChocoTourStep(): void {
  if (!runtime.active) return
  if (glideState.active || useChocoStore.getState().gliding) {
    finishGlideNow()
  }
  const stop = CHOCO_TOUR_STOPS[runtime.stepIndex]
  if (stop?.kind === 'summit-slide') {
    if (runtime.phase !== 'sliding') {
      startRainbowSlide()
      runtime.phase = 'sliding'
      runtime.slideStartedAt = performance.now()
    } else {
      stopChocoTour(false, true)
    }
    return
  }
  launchStep(runtime.stepIndex + 1)
}

export function stopChocoTour(landNow = true, completed = false): void {
  if (!runtime.active && !useChocoStore.getState().tourActive) return
  runtime.active = false
  runtime.phase = 'idle'
  cleanupListeners()
  useChocoStore.getState().clearTourState()
  if (landNow && (glideState.active || useChocoStore.getState().gliding)) {
    finishGlideNow()
  }
  if (completed) {
    useChocoStore.getState().showToast('Guided tour complete — explore freely or press E at any landmark!')
  }
}
