import { MathUtils } from 'three'
import { isPenguinAtSummit, penguinState } from './penguinState'
import { useGameStore } from '../../store/useGameStore'

export type CameraMode = 'chase' | 'orbit' | 'topdown' | 'aurora'

const MIN_PITCH = 0.12
const SUMMIT_MIN_PITCH = -0.32
const MAX_PITCH = 1.3
const YAW_SPEED = 0.006
const PITCH_SPEED = 0.006
const DRAG_THRESHOLD = 5
const DOUBLE_TAP_MS = 350
const DOUBLE_TAP_DIST = 24

const modeListeners = new Set<(mode: CameraMode) => void>()

function emitCameraMode() {
  for (const cb of modeListeners) cb(cameraModeState.mode)
}

export function subscribeCameraMode(cb: (mode: CameraMode) => void): () => void {
  modeListeners.add(cb)
  return () => {
    modeListeners.delete(cb)
  }
}

export const cameraModeState = {
  mode: 'chase' as CameraMode,
  previousMode: 'chase' as CameraMode,
  chaseYaw: 0,
  orbitYaw: 0,
  orbitPitch: 0,
  moveRefYaw: 0,
  manualMoveActive: false,
  lockChaseYaw: false,
  userDragging: false,
  snapPending: true,
  introActive: false,
  introProgress: 0,
}

let defaultPitch = 0.51

export function setDefaultPitch(pitch: number) {
  defaultPitch = pitch
}

function clampPitch(pitch: number) {
  const minP = isPenguinAtSummit() ? SUMMIT_MIN_PITCH : MIN_PITCH
  return MathUtils.clamp(pitch, minP, MAX_PITCH)
}

export function startArrivalIntro(): void {
  cameraModeState.mode = 'chase'
  emitCameraMode()
  cameraModeState.previousMode = 'chase'
  cameraModeState.chaseYaw = penguinState.yaw
  cameraModeState.orbitYaw = penguinState.yaw
  cameraModeState.moveRefYaw = penguinState.yaw
  cameraModeState.manualMoveActive = false
  cameraModeState.lockChaseYaw = false
  cameraModeState.orbitPitch = defaultPitch
  cameraModeState.snapPending = false
  cameraModeState.introActive = true
  cameraModeState.introProgress = 0
}

export function cancelArrivalIntro(): void {
  cameraModeState.introActive = false
}

export function resetCameraMode(): void {
  cameraModeState.introActive = false
  cameraModeState.mode = 'chase'
  emitCameraMode()
  cameraModeState.previousMode = 'chase'
  cameraModeState.chaseYaw = penguinState.yaw
  cameraModeState.orbitYaw = penguinState.yaw
  cameraModeState.moveRefYaw = penguinState.yaw
  cameraModeState.manualMoveActive = false
  cameraModeState.lockChaseYaw = false
  cameraModeState.orbitPitch = defaultPitch
  cameraModeState.snapPending = true
}

export function toggleTopDown(): void {
  cameraModeState.introActive = false
  if (cameraModeState.mode === 'topdown') {
    cameraModeState.mode = cameraModeState.previousMode
  emitCameraMode()
  } else {
    cameraModeState.previousMode = cameraModeState.mode
    cameraModeState.mode = 'topdown'
  emitCameraMode()
  }
  cameraModeState.snapPending = true
}

export function toggleAuroraGaze(): void {
  cameraModeState.introActive = false
  if (cameraModeState.mode === 'aurora') {
    cameraModeState.mode = 'chase'
  emitCameraMode()
  } else {
    cameraModeState.previousMode = cameraModeState.mode
    cameraModeState.mode = 'aurora'
  emitCameraMode()
  }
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
    return useGameStore.getState().controlsEnabled
  }

  function beginOrbitDrag() {
    cameraModeState.introActive = false
    if (cameraModeState.mode === 'chase' || cameraModeState.mode === 'aurora') {
      cameraModeState.orbitYaw = cameraModeState.chaseYaw
      cameraModeState.orbitPitch = isPenguinAtSummit() ? 0.22 : defaultPitch
    }
    if (cameraModeState.mode !== 'topdown') {
      cameraModeState.mode = 'orbit'
  emitCameraMode()
    }
  }

  function handlePointerDown(e: PointerEvent) {
    if (!controlsEnabled() || pointerId !== null) return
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
      cameraModeState.userDragging = true
    }

    if (cameraModeState.mode !== 'topdown') {
      beginOrbitDrag()
      cameraModeState.orbitYaw += dx * YAW_SPEED
      cameraModeState.moveRefYaw = cameraModeState.orbitYaw
      cameraModeState.orbitPitch = clampPitch(cameraModeState.orbitPitch - dy * PITCH_SPEED)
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
    cameraModeState.userDragging = false
  }

  function handleKeyDown(e: KeyboardEvent) {
    if (!controlsEnabled()) return
    if (e.code === 'KeyB') toggleTopDown()
    else if (e.code === 'KeyR') resetCameraMode()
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
