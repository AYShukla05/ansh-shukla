export type CameraMode = 'follow' | 'orbit'

export const cameraModeState = {
  mode: 'follow' as CameraMode,
  orbitYaw: Math.PI, // Match spawn looking North
  orbitPitch: 0.29,
  orbitDistance: 15.8,
  snapPending: false,
  introActive: false,
  introStartedAt: 0,
}

export function startArrivalIntro(): void {
  cameraModeState.mode = 'follow'
  cameraModeState.orbitYaw = Math.PI
  cameraModeState.orbitPitch = 0.29
  cameraModeState.orbitDistance = 15.8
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
  }
}
