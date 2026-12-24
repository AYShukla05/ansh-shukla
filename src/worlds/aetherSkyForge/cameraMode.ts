import { SPAWN_YAW } from './islandLayout'

export type SkyCameraMode = 'follow' | 'overview'

export const skyCameraState = {
  mode: 'follow' as SkyCameraMode,
  orbitYaw: SPAWN_YAW,
  orbitPitch: 0.08,
  orbitDistance: 12.5,
  snapPending: true,
  introActive: true,
  introElapsed: 0,
  introDuration: 2.6,
  /** Optional override for Scenic Vista / Cinema Reel */
  vistaPos: null as [number, number, number] | null,
  vistaLookAt: null as [number, number, number] | null,
}

export function startSkyArrivalIntro(): void {
  skyCameraState.mode = 'follow'
  skyCameraState.orbitYaw = SPAWN_YAW
  skyCameraState.orbitPitch = 0.08
  skyCameraState.orbitDistance = 12.5
  skyCameraState.snapPending = true
  skyCameraState.introActive = true
  skyCameraState.introElapsed = 0
  skyCameraState.vistaPos = null
  skyCameraState.vistaLookAt = null
}

export function cancelSkyArrivalIntro(): void {
  skyCameraState.introActive = false
}

export function resetSkyCameraBehindShip(): void {
  skyCameraState.mode = 'follow'
  skyCameraState.orbitPitch = 0.08
  skyCameraState.orbitDistance = 12.5
  skyCameraState.snapPending = false
  skyCameraState.vistaPos = null
  skyCameraState.vistaLookAt = null
}
