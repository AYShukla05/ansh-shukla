import { MathUtils } from 'three'
import { characterState } from './characterState'
import { SPAWN_YAW } from './islandConfig'
import { useGameStore } from '../../store/useGameStore'
import { LIGHTING_LABELS, useChocoStore } from './chocoStore'
import { resetBirdZoom } from './cameraZoom'

export type CameraMode = 'chase' | 'orbit' | 'topdown' | 'firstperson'

const MIN_PITCH = 0.12
const MAX_PITCH = 1.3
const MIN_FP_PITCH = -0.42
const MAX_FP_PITCH = 0.55
const DEFAULT_BIRD_PITCH = 0.54
const MIN_BIRD_PITCH = 0.28
const MAX_BIRD_PITCH = 1.38

const YAW_SPEED = 0.006
const PITCH_SPEED = 0.006

const DRAG_THRESHOLD = 5
const DOUBLE_TAP_MS = 350
const DOUBLE_TAP_DIST = 24

export const cameraModeState = {
  mode: 'chase' as CameraMode,
  previousMode: 'chase' as CameraMode,
  chaseYaw: SPAWN_YAW,
  orbitYaw: 0,
  orbitPitch: 0,
  birdYaw: SPAWN_YAW,
  birdPitch: DEFAULT_BIRD_PITCH,
  snapPending: true,
  dragVersion: 0,
}

export const cameraIntroState = {
  active: false,
  elapsed: 0,
  completed: false,
}

export function armCameraIntro(): void {
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (reduced) {
    cameraIntroState.active = false
    cameraIntroState.elapsed = 0
    cameraIntroState.completed = true
    return
  }
  cameraIntroState.active = true
  cameraIntroState.elapsed = 0
  cameraIntroState.completed = false
}

export function cancelCameraIntro(): void {
  if (!cameraIntroState.active) return
  cameraIntroState.active = false
  cameraIntroState.completed = true
}

let defaultPitch = 0.5344

export function setDefaultPitch(pitch: number) {
  defaultPitch = pitch
}

function clampOrbitPitch(pitch: number) {
  return MathUtils.clamp(pitch, MIN_PITCH, MAX_PITCH)
}

function clampFirstPersonPitch(pitch: number) {
  return MathUtils.clamp(pitch, MIN_FP_PITCH, MAX_FP_PITCH)
}

function clampBirdPitch(pitch: number) {
  return MathUtils.clamp(pitch, MIN_BIRD_PITCH, MAX_BIRD_PITCH)
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  )
}

function syncModeUI() {
  useChocoStore.getState().setCameraModeUI(cameraModeState.mode)
}

/** Back to the default chase cam, instantly. */
export function resetCameraMode(): void {
  cancelCameraIntro()
  cameraModeState.mode = 'chase'
  cameraModeState.previousMode = 'chase'
  cameraModeState.chaseYaw = characterState.yaw
  cameraModeState.orbitYaw = characterState.yaw
  cameraModeState.orbitPitch = defaultPitch
  cameraModeState.birdYaw = SPAWN_YAW
  cameraModeState.birdPitch = DEFAULT_BIRD_PITCH
  resetBirdZoom()
  cameraModeState.snapPending = true
  syncModeUI()
}

/** Toggles the angled Bird's-Eye aerial view, remembering the prior mode. */
export function toggleTopDown(): void {
  cancelCameraIntro()
  if (cameraModeState.mode === 'topdown') {
    cameraModeState.mode = cameraModeState.previousMode
  } else {
    const alignYaw =
      cameraModeState.mode === 'orbit' || cameraModeState.mode === 'firstperson'
        ? cameraModeState.orbitYaw
        : characterState.yaw
    cameraModeState.previousMode = cameraModeState.mode
    cameraModeState.birdYaw = alignYaw
    cameraModeState.birdPitch = DEFAULT_BIRD_PITCH
    cameraModeState.mode = 'topdown'
  }
  cameraModeState.snapPending = prefersReducedMotion()
  syncModeUI()
}

/** Toggles First-Person ("Candy POV") walking view, aligned with character facing. */
export function toggleFirstPerson(): void {
  cancelCameraIntro()
  if (cameraModeState.mode === 'firstperson') {
    cameraModeState.mode = cameraModeState.previousMode === 'firstperson' ? 'chase' : cameraModeState.previousMode
    cameraModeState.orbitPitch = defaultPitch
  } else {
    cameraModeState.previousMode = cameraModeState.mode
    cameraModeState.mode = 'firstperson'
    cameraModeState.orbitYaw = characterState.yaw
    cameraModeState.orbitPitch = 0.05
  }
  cameraModeState.snapPending = true
  syncModeUI()
}

export function initCameraModeControls(domElement: HTMLElement): () => void {
  let pointerId: number | null = null
  let dragging = false
  let committed = false
  let startX = 0
  let startY = 0
  let lastX = 0
  let lastY = 0
  let lastReleaseTime = 0
  let lastReleaseX = 0
  let lastReleaseY = 0

  function controlsEnabled() {
    const game = useGameStore.getState()
    return game.controlsEnabled && game.appReady
  }

  function beginOrbitDrag() {
    if (cameraModeState.mode === 'chase') {
      cameraModeState.orbitYaw = cameraModeState.chaseYaw
      cameraModeState.orbitPitch = defaultPitch
      cameraModeState.mode = 'orbit'
      syncModeUI()
    }
  }

  function handlePointerDown(e: PointerEvent) {
    const choco = useChocoStore.getState()
    if (
      (!controlsEnabled() && !choco.postcardMode) ||
      choco.telescopeActive ||
      choco.sliding ||
      choco.gliding ||
      pointerId !== null
    )
      return
    pointerId = e.pointerId
    dragging = true
    committed = false
    startX = lastX = e.clientX
    startY = lastY = e.clientY
  }

  function handlePointerMove(e: PointerEvent) {
    if (!dragging || e.pointerId !== pointerId) return
    const dx = e.clientX - lastX
    const dy = e.clientY - lastY

    if (!committed) {
      const total = Math.hypot(e.clientX - startX, e.clientY - startY)
      if (total < DRAG_THRESHOLD) return
      committed = true
      cameraModeState.dragVersion += 1
    }

    if (cameraModeState.mode === 'topdown') {
      cameraModeState.birdYaw += dx * YAW_SPEED
      cameraModeState.birdPitch = clampBirdPitch(cameraModeState.birdPitch - dy * PITCH_SPEED)
    } else if (cameraModeState.mode === 'firstperson') {
      cameraModeState.orbitYaw -= dx * YAW_SPEED
      cameraModeState.orbitPitch = clampFirstPersonPitch(cameraModeState.orbitPitch - dy * PITCH_SPEED)
      characterState.yaw = cameraModeState.orbitYaw
    } else {
      beginOrbitDrag()
      cameraModeState.orbitYaw += dx * YAW_SPEED
      cameraModeState.orbitPitch = clampOrbitPitch(cameraModeState.orbitPitch - dy * PITCH_SPEED)
    }

    lastX = e.clientX
    lastY = e.clientY
  }

  function endDrag(e: PointerEvent) {
    if (e.pointerId !== pointerId) return

    if (!committed) {
      const now = performance.now()
      const dist = Math.hypot(e.clientX - lastReleaseX, e.clientY - lastReleaseY)
      if (now - lastReleaseTime < DOUBLE_TAP_MS && dist < DOUBLE_TAP_DIST) {
        resetCameraMode()
        lastReleaseTime = 0
      } else {
        lastReleaseTime = now
        lastReleaseX = e.clientX
        lastReleaseY = e.clientY
      }
    }

    dragging = false
    committed = false
    pointerId = null
  }

  function handleKeyDown(e: KeyboardEvent) {
    const choco = useChocoStore.getState()
    if (choco.telescopeActive || choco.sliding || choco.gliding) return
    if (e.code === 'KeyP' && (controlsEnabled() || choco.postcardMode) && !useGameStore.getState().openSectionId) {
      choco.setPostcardMode(!choco.postcardMode)
      return
    }
    if (!controlsEnabled()) return
    if (e.code === 'KeyT') {
      toggleTopDown()
    } else if (e.code === 'KeyV') {
      toggleFirstPerson()
    } else if (e.code === 'KeyR') {
      resetCameraMode()
    } else if (e.code === 'KeyG') {
      choco.toggleLightingMode()
      choco.showToast(`Sky: ${LIGHTING_LABELS[useChocoStore.getState().lightingMode]}`)
    } else if (e.code === 'KeyC') {
      choco.toggleMoveMode()
      const next = useChocoStore.getState().moveMode
      choco.showToast(next === 'camera' ? 'Walk steering: Camera-relative' : 'Walk steering: Classic turn')
    }
  }

  domElement.addEventListener('pointerdown', handlePointerDown)
  window.addEventListener('pointermove', handlePointerMove)
  window.addEventListener('pointerup', endDrag)
  window.addEventListener('pointercancel', endDrag)
  window.addEventListener('keydown', handleKeyDown)

  return () => {
    domElement.removeEventListener('pointerdown', handlePointerDown)
    window.removeEventListener('pointermove', handlePointerMove)
    window.removeEventListener('pointerup', endDrag)
    window.removeEventListener('pointercancel', endDrag)
    window.removeEventListener('keydown', handleKeyDown)
  }
}
