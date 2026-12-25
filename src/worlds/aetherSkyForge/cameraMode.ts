import { SPAWN_YAW } from './islandLayout'

export type SkyCameraMode = 'follow' | 'overview'

export const BROOM_ORBIT_DIST = 14.5
export const BROOM_ORBIT_PITCH = 0.11
export const AIRSHIP_ORBIT_DIST = 25.0
export const AIRSHIP_ORBIT_PITCH = 0.22

export function getDefaultOrbitDistance(mode: 'broom' | 'airship'): number {
  return mode === 'airship' ? AIRSHIP_ORBIT_DIST : BROOM_ORBIT_DIST
}

export function getDefaultOrbitPitch(mode: 'broom' | 'airship'): number {
  return mode === 'airship' ? AIRSHIP_ORBIT_PITCH : BROOM_ORBIT_PITCH
}

export const skyCameraState = {
  mode: 'follow' as SkyCameraMode,
  orbitYaw: SPAWN_YAW,
  orbitPitch: BROOM_ORBIT_PITCH,
  orbitDistance: BROOM_ORBIT_DIST,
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
  skyCameraState.orbitPitch = BROOM_ORBIT_PITCH
  skyCameraState.orbitDistance = BROOM_ORBIT_DIST
  skyCameraState.snapPending = true
  skyCameraState.introActive = true
  skyCameraState.introElapsed = 0
  skyCameraState.vistaPos = null
  skyCameraState.vistaLookAt = null
}

export function cancelSkyArrivalIntro(): void {
  skyCameraState.introActive = false
}

export function resetSkyCameraBehindShip(rideMode: 'broom' | 'airship' = 'broom', yaw?: number): void {
  skyCameraState.mode = 'follow'
  if (typeof yaw === 'number') skyCameraState.orbitYaw = yaw
  skyCameraState.orbitPitch = getDefaultOrbitPitch(rideMode)
  skyCameraState.orbitDistance = getDefaultOrbitDistance(rideMode)
  skyCameraState.snapPending = false
  skyCameraState.vistaPos = null
  skyCameraState.vistaLookAt = null
}
