import { initAudio, isMuted } from '../../audio/audioEngine'
import { useGameStore } from '../../store/useGameStore'
import { cameraModeState, cancelArrivalIntro } from './cameraMode'
import { districts, type SectionId } from './districtLayout'
import { useIceShowcaseStore } from './iceShowcaseState'
import { SUMMIT_CHUTE_POINTS } from './iceZones'
import { LAGOON_CENTER, SUMMIT_POINT } from './islandConfig'
import { clearWalkTarget, glideToLandmark, glideToSummit, penguinState } from './penguinState'
import { playPenguinChirp } from './polarAudio'
import { getTerrainHeight } from './terrainHeight'

export type IceTourStop =
  | { kind: 'district'; id: SectionId; title: string; caption: string }
  | { kind: 'summit-chute'; title: string; caption: string }

export const ICE_TOUR_STOPS: readonly IceTourStop[] = [
  {
    kind: 'district',
    id: 'about',
    title: 'Hearthfire Igloo Village',
    caption: 'Start here · 3+ yrs shipping production Angular, Python & AI systems',
  },
  {
    kind: 'district',
    id: 'project',
    title: 'Glacier Monolith Gallery',
    caption: 'SmartKart & LoreTrace · Interactive architecture carved across the glacier',
  },
  {
    kind: 'district',
    id: 'skills',
    title: 'Aurora Prism Observatory',
    caption: 'Full-stack toolkit · TypeScript, Angular 20, FastAPI, PostgreSQL & pgvector',
  },
  {
    kind: 'summit-chute',
    title: 'Southern Alps Summit & Chute',
    caption: 'Aurora vista overhead — belly-sliding down the Glacier Chute!',
  },
]

/** Smooth point-to-point penguin flight read every frame by PenguinCharacter. */
export const iceTourGlideState = {
  active: false,
  sx: 0,
  sy: 0,
  sz: 0,
  tx: 0,
  ty: 0,
  tz: 0,
  targetYaw: 0,
  arcHeight: 8,
  duration: 2.3,
  startedAt: 0,
}

/** Downhill chute slide autopilot read every frame by PenguinCharacter. */
export const iceTourSlideState = {
  active: false,
  waypointIndex: 0,
  startedAt: 0,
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
  'Space',
])

const NORMAL_DWELL_MS = 2400
const SUMMIT_DWELL_MS = 1600

interface IceTourRuntime {
  active: boolean
  stepIndex: number
  phase: 'idle' | 'gliding' | 'dwelling' | 'sliding'
  dwellStartedAt: number
  timerId: number | null
  keyHandler: ((e: KeyboardEvent) => void) | null
}

const runtime: IceTourRuntime = {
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

function finishGlideImmediately() {
  if (!iceTourGlideState.active) return
  iceTourGlideState.active = false
  penguinState.position.set(iceTourGlideState.tx, iceTourGlideState.ty, iceTourGlideState.tz)
  penguinState.yaw = iceTourGlideState.targetYaw
  penguinState.speed = 0
  penguinState.vx = 0
  penguinState.vz = 0
  penguinState.vy = 0
  penguinState.airborne = false
  penguinState.slideAmount = 0
}

function computeDistrictLanding(id: SectionId): { x: number; y: number; z: number; yaw: number } | null {
  const target = districts.find((d) => d.id === id)
  if (!target) return null
  const [lx, lz] = target.position
  const dx = LAGOON_CENTER[0] - lx
  const dz = LAGOON_CENTER[1] - lz
  const dist = Math.hypot(dx, dz) || 1
  const approachDist = Math.min(dist * 0.45, 13.5)
  const destX = lx + (dx / dist) * approachDist
  const destZ = lz + (dz / dist) * approachDist
  const destY = getTerrainHeight(destX, destZ)
  const yaw = Math.atan2(lx - destX, lz - destZ)
  return { x: destX, y: destY, z: destZ, yaw }
}

function startChuteBellySlide() {
  iceTourGlideState.active = false
  clearWalkTarget()
  // Align cleanly onto summit rim toward the Glacier Chute entry
  const [entryX, entryZ] = SUMMIT_CHUTE_POINTS[0]
  penguinState.yaw = Math.atan2(entryX - penguinState.position.x, entryZ - penguinState.position.z)
  penguinState.airborne = false
  penguinState.vy = 0
  iceTourSlideState.active = true
  iceTourSlideState.waypointIndex = 0
  iceTourSlideState.startedAt = performance.now()
  playPenguinChirp(true)
}

function launchStep(idx: number) {
  const stop = ICE_TOUR_STOPS[idx]
  if (!stop) {
    stopIceTour(false, true)
    return
  }

  runtime.stepIndex = idx
  runtime.phase = 'gliding'
  runtime.dwellStartedAt = 0
  iceTourSlideState.active = false
  clearWalkTarget()
  cancelArrivalIntro()

  useIceShowcaseStore.getState().setTourState({
    active: true,
    stepIndex: idx,
    totalSteps: ICE_TOUR_STOPS.length,
    title: stop.title,
    caption: stop.caption,
  })

  if (prefersReducedMotion()) {
    if (stop.kind === 'district') {
      const target = districts.find((d) => d.id === stop.id)
      if (target) {
        glideToLandmark(target.position[0], target.position[1], LAGOON_CENTER[0], LAGOON_CENTER[1])
        cameraModeState.snapPending = true
      }
    } else {
      glideToSummit()
      cameraModeState.snapPending = true
    }
    runtime.phase = 'dwelling'
    runtime.dwellStartedAt = performance.now()
    return
  }

  let tx = 0
  let ty = 0
  let tz = 0
  let targetYaw = 0

  if (stop.kind === 'district') {
    const landing = computeDistrictLanding(stop.id)
    if (!landing) return
    tx = landing.x
    ty = landing.y
    tz = landing.z
    targetYaw = landing.yaw
  } else {
    tx = SUMMIT_POINT[0]
    tz = SUMMIT_POINT[1] - 0.5
    ty = getTerrainHeight(tx, tz)
    targetYaw = Math.atan2(LAGOON_CENTER[0] - tx, LAGOON_CENTER[1] - tz)
  }

  const sx = penguinState.position.x
  const sy = penguinState.position.y
  const sz = penguinState.position.z
  const dist = Math.hypot(tx - sx, tz - sz)

  iceTourGlideState.sx = sx
  iceTourGlideState.sy = sy
  iceTourGlideState.sz = sz
  iceTourGlideState.tx = tx
  iceTourGlideState.ty = ty
  iceTourGlideState.tz = tz
  iceTourGlideState.targetYaw = targetYaw
  iceTourGlideState.arcHeight = stop.kind === 'summit-chute' ? 14 : Math.max(5.5, Math.min(13, dist * 0.055))
  iceTourGlideState.duration = Math.max(1.7, Math.min(3.0, 1.3 + dist / 145))
  iceTourGlideState.startedAt = performance.now()
  iceTourGlideState.active = true
  playPenguinChirp(false)
}

export function isIceTourActive(): boolean {
  return runtime.active
}

export function startIceTour(): void {
  if (runtime.active) return
  if (!isMuted()) initAudio()

  const game = useGameStore.getState()
  if (game.openSectionId) game.closePanel()

  const showcase = useIceShowcaseStore.getState()
  if (showcase.portalOpen) showcase.setPortalOpen(false)
  if (showcase.logbookOpen) showcase.setLogbookOpen(false)
  if (showcase.telescopeOpen) showcase.setTelescopeOpen(false)
  if (showcase.mapExpanded) showcase.setMapExpanded(false)
  if (showcase.hudHidden) showcase.setHudHidden(false)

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
      stopIceTour(false)
    }
  }
  runtime.keyHandler = onKeyDown
  window.addEventListener('keydown', onKeyDown)

  launchStep(0)

  runtime.timerId = window.setInterval(() => {
    if (!runtime.active) return
    const curGame = useGameStore.getState()
    const curIce = useIceShowcaseStore.getState()

    if (
      curGame.openSectionId ||
      curIce.portalOpen ||
      curIce.logbookOpen ||
      curIce.telescopeOpen ||
      curIce.mapExpanded
    ) {
      stopIceTour(false)
      return
    }

    const stop = ICE_TOUR_STOPS[runtime.stepIndex]
    if (!stop) {
      stopIceTour(false, true)
      return
    }

    if (runtime.phase === 'gliding') {
      if (!iceTourGlideState.active) {
        runtime.phase = 'dwelling'
        runtime.dwellStartedAt = performance.now()
      }
      return
    }

    if (runtime.phase === 'dwelling') {
      const elapsed = performance.now() - runtime.dwellStartedAt
      const targetDwell = stop.kind === 'summit-chute' ? SUMMIT_DWELL_MS : NORMAL_DWELL_MS
      if (elapsed >= targetDwell) {
        if (stop.kind === 'summit-chute') {
          startChuteBellySlide()
          runtime.phase = 'sliding'
        } else {
          launchStep(runtime.stepIndex + 1)
        }
      }
      return
    }

    if (runtime.phase === 'sliding') {
      if (!iceTourSlideState.active || performance.now() - iceTourSlideState.startedAt > 11000) {
        stopIceTour(false, true)
      }
    }
  }, 120)
}

export function nextIceTourStep(): void {
  if (!runtime.active) return
  if (iceTourGlideState.active) {
    finishGlideImmediately()
  }
  const stop = ICE_TOUR_STOPS[runtime.stepIndex]
  if (stop?.kind === 'summit-chute') {
    if (runtime.phase !== 'sliding') {
      startChuteBellySlide()
      runtime.phase = 'sliding'
    } else {
      stopIceTour(false, true)
    }
    return
  }
  launchStep(runtime.stepIndex + 1)
}

export function stopIceTour(landImmediately = true, completed = false): void {
  if (!runtime.active && !useIceShowcaseStore.getState().tourActive) return
  runtime.active = false
  runtime.phase = 'idle'
  cleanupListeners()
  iceTourSlideState.active = false
  if (landImmediately) {
    finishGlideImmediately()
  } else if (iceTourGlideState.active) {
    iceTourGlideState.active = false
    const yNow = getTerrainHeight(penguinState.position.x, penguinState.position.z)
    if (penguinState.position.y > yNow + 0.5) {
      penguinState.airborne = true
    }
  }
  useIceShowcaseStore.getState().clearTourState()
  if (completed) {
    useIceShowcaseStore
      .getState()
      .setDescentToast('Guided tour complete — explore freely or press E at any landmark!')
  }
}
