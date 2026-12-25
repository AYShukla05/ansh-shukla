export type CameraMode = 'follow' | 'orbit'

export const cameraModeState = {
  mode: 'follow' as CameraMode,
  orbitYaw: Math.PI + 0.14, // Soft 8 deg heroic 3/4 arrival angle keeping left pillar & blue city clear
  orbitPitch: 0.305,
  orbitDistance: 16.2,
  snapPending: false,
  introActive: false,
  introStartedAt: 0,
  manualMoveActive: false,
  moveRefYaw: Math.PI + 0.14,
  userDragging: false,
  recenterPending: false,
}

export function startArrivalIntro(): void {
  cameraModeState.mode = 'follow'
  cameraModeState.orbitYaw = Math.PI + 0.14
  cameraModeState.orbitPitch = 0.305
  cameraModeState.orbitDistance = 16.2
  cameraModeState.manualMoveActive = false
  cameraModeState.moveRefYaw = Math.PI + 0.14
  cameraModeState.userDragging = false
  cameraModeState.recenterPending = false
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (prefersReduced) {
    cameraModeState.introActive = false
    cameraModeState.snapPending = true
    return
  }
  cameraModeState.introActive = true
  cameraModeState.introStartedAt = performance.now()
}

export function cancelArrivalIntro(): void {
  cameraModeState.introActive = false
}

export function setCameraMode(mode: CameraMode): void {
  cameraModeState.mode = mode
  if (mode === 'orbit') {
    cancelArrivalIntro()
    cameraModeState.recenterPending = false
  } else {
    cameraModeState.recenterPending = true
  }
}
