export type CameraMode = 'follow' | 'orbit' | 'birdseye'
export type InputSource = 'none' | 'keyboard' | 'touch'

export const BIRDSEYE_CENTER_X = 12
export const BIRDSEYE_CENTER_Z = 6
export const BIRDSEYE_DEFAULT_YAW = Math.PI
export const BIRDSEYE_DEFAULT_PITCH = 0.94
export const BIRDSEYE_DEFAULT_DIST = 312
export const BIRDSEYE_MIN_PITCH = 0.42
export const BIRDSEYE_MAX_PITCH = 1.42
export const BIRDSEYE_MIN_DIST = 95
export const BIRDSEYE_MAX_DIST = 390

const listeners = new Set<(mode: CameraMode) => void>()

function emitMode() {
  for (const cb of listeners) cb(cameraModeState.mode)
}

export function subscribeCameraMode(cb: (mode: CameraMode) => void): () => void {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

export const cameraModeState = {
  mode: 'follow' as CameraMode,
  previousMode: 'follow' as 'follow' | 'orbit',
  orbitYaw: Math.PI + 0.14, // Soft 8 deg heroic 3/4 arrival angle keeping left pillar & blue city clear
  orbitPitch: 0.305,
  orbitDistance: 16.2,
  birdYaw: BIRDSEYE_DEFAULT_YAW,
  birdPitch: BIRDSEYE_DEFAULT_PITCH,
  birdDistance: BIRDSEYE_DEFAULT_DIST,
  snapPending: false,
  introActive: false,
  introStartedAt: 0,
  manualMoveActive: false,
  lastInputSource: 'none' as InputSource,
  manualForwardInput: 0,
  manualTurnInput: 0,
  moveRefYaw: Math.PI + 0.14,
  userDragging: false,
  recenterPending: false,
}

export function startArrivalIntro(): void {
  cameraModeState.mode = 'follow'
  cameraModeState.previousMode = 'follow'
  cameraModeState.orbitYaw = Math.PI + 0.14
  cameraModeState.orbitPitch = 0.305
  cameraModeState.orbitDistance = 16.2
  cameraModeState.birdYaw = BIRDSEYE_DEFAULT_YAW
  cameraModeState.birdPitch = BIRDSEYE_DEFAULT_PITCH
  cameraModeState.birdDistance = BIRDSEYE_DEFAULT_DIST
  cameraModeState.manualMoveActive = false
  cameraModeState.lastInputSource = 'none'
  cameraModeState.manualForwardInput = 0
  cameraModeState.manualTurnInput = 0
  cameraModeState.moveRefYaw = Math.PI + 0.14
  cameraModeState.userDragging = false
  cameraModeState.recenterPending = false
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (prefersReduced) {
    cameraModeState.introActive = false
    cameraModeState.snapPending = true
    emitMode()
    return
  }
  cameraModeState.introActive = true
  cameraModeState.introStartedAt = performance.now()
  emitMode()
}

export function cancelArrivalIntro(): void {
  cameraModeState.introActive = false
}

export function setCameraMode(mode: CameraMode): void {
  if (mode === 'follow' || mode === 'orbit') {
    cameraModeState.previousMode = mode
  } else if (cameraModeState.mode === 'follow' || cameraModeState.mode === 'orbit') {
    cameraModeState.previousMode = cameraModeState.mode
  }
  cameraModeState.mode = mode
  if (mode === 'orbit') {
    cancelArrivalIntro()
    cameraModeState.recenterPending = false
  } else if (mode === 'birdseye') {
    cancelArrivalIntro()
    cameraModeState.recenterPending = false
  } else {
    cameraModeState.recenterPending = true
  }
  emitMode()
}

export function toggleBirdseyeView(): void {
  if (cameraModeState.mode === 'birdseye') {
    setCameraMode(cameraModeState.previousMode)
  } else {
    cameraModeState.birdYaw = BIRDSEYE_DEFAULT_YAW
    cameraModeState.birdPitch = BIRDSEYE_DEFAULT_PITCH
    cameraModeState.birdDistance = BIRDSEYE_DEFAULT_DIST
    setCameraMode('birdseye')
  }
}

