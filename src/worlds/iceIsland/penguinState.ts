import type { ThreeEvent } from '@react-three/fiber'
import { Vector3 } from 'three'
import { LAGOON_CENTER, SPAWN_POINT, SPAWN_YAW, SUMMIT_POINT } from './islandConfig'
import { getTerrainHeight } from './terrainHeight'

import { cancelArrivalIntro } from './cameraMode'
import { playPenguinChirp } from './polarAudio'
import { useGameStore } from '../../store/useGameStore'
import { useIceShowcaseStore } from './iceShowcaseState'

export type PenguinSurface = 'snow' | 'ice' | 'ocean'

export const penguinStats = {
  distanceMeters: 0,
  hopsCount: 0,
  summitReached: false,
}

export const walkTargetState = {
  active: false,
  x: 0,
  z: 0,
  y: 0,
  startedAt: 0,
}

export function setWalkTarget(x: number, z: number, explicitY?: number): void {
  walkTargetState.active = true
  walkTargetState.x = x
  walkTargetState.z = z
  walkTargetState.y = typeof explicitY === 'number' ? explicitY : getTerrainHeight(x, z)
  walkTargetState.startedAt = performance.now()
  cancelArrivalIntro()
}

export function clearWalkTarget(): void {
  walkTargetState.active = false
}

export function tryWalkToClick(e: ThreeEvent<MouseEvent>, minY = -0.35): boolean {
  if (e.delta > 5) return false
  if (!useGameStore.getState().controlsEnabled) return false
  const showcase = useIceShowcaseStore.getState()
  if (showcase.logbookOpen || showcase.portalOpen || showcase.telescopeOpen) return false
  const pt = e.point
  if (pt.y < minY) return false
  setWalkTarget(pt.x, pt.z, pt.y)
  return true
}

export const penguinState = {
  position: new Vector3(
    SPAWN_POINT[0],
    getTerrainHeight(SPAWN_POINT[0], SPAWN_POINT[1]),
    SPAWN_POINT[1],
  ),
  yaw: SPAWN_YAW,
  speed: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  /** true while gliding mid-air off a ramp or steep crest */
  airborne: false,
  /** 0..1 burst intensity decayed by wake/audio after touchdown */
  landingImpulse: 0,
  /** remaining joyful flipper-wave emote time after hopping */
  emoteTimer: 0,
  /** 0 = upright waddling, 1 = flat belly-sliding */
  slideAmount: 0,
  /** 0 = on snow/ice, 1 = swimming in arctic sea */
  swimAmount: 0,
  surface: 'snow' as PenguinSurface,
}

export function isPenguinAtSummit(): boolean {
  const d = Math.hypot(penguinState.position.x - SUMMIT_POINT[0], penguinState.position.z - SUMMIT_POINT[1])
  return penguinState.position.y > 54 && d < 20
}

export function triggerPenguinHop(): void {
  cancelArrivalIntro()
  clearWalkTarget()
  penguinState.emoteTimer = 0.65
  playPenguinChirp(true)
  if (!penguinState.airborne) {
    penguinState.airborne = true
    penguinState.vy = 8.4
    penguinState.position.y += 0.15
    penguinStats.hopsCount += 1
  }
}

export function resetPenguinSpawn(): void {
  clearWalkTarget()
  const [sx, sz] = SPAWN_POINT
  penguinState.position.set(sx, getTerrainHeight(sx, sz), sz)
  penguinState.yaw = SPAWN_YAW
  penguinState.speed = 0
  penguinState.vx = 0
  penguinState.vy = 0
  penguinState.vz = 0
  penguinState.airborne = false
  penguinState.landingImpulse = 0
  penguinState.emoteTimer = 0
  penguinState.slideAmount = 0
  penguinState.swimAmount = 0
  penguinState.surface = 'snow'
}

export function glideToLandmark(x: number, z: number, lagoonX: number, lagoonZ: number): void {
  clearWalkTarget()
  const dx = lagoonX - x
  const dz = lagoonZ - z
  const dist = Math.hypot(dx, dz) || 1
  const approachDist = Math.min(dist * 0.45, 13.5)
  const destX = x + (dx / dist) * approachDist
  const destZ = z + (dz / dist) * approachDist
  penguinState.position.set(destX, getTerrainHeight(destX, destZ), destZ)
  penguinState.yaw = Math.atan2(x - destX, z - destZ)
  penguinState.speed = 0
  penguinState.vx = 0
  penguinState.vy = 0
  penguinState.vz = 0
  penguinState.airborne = false
  penguinState.landingImpulse = 0
  penguinState.emoteTimer = 0
  penguinState.slideAmount = 0
  penguinState.swimAmount = 0
  penguinState.surface = 'snow'
}

export function glideToSummit(): void {
  clearWalkTarget()
  const [sx, sz] = SUMMIT_POINT
  const destX = sx
  const destZ = sz - 0.5
  penguinState.position.set(destX, getTerrainHeight(destX, destZ), destZ)
  penguinState.yaw = Math.atan2(LAGOON_CENTER[0] - destX, LAGOON_CENTER[1] - destZ)
  penguinState.speed = 0
  penguinState.vx = 0
  penguinState.vy = 0
  penguinState.vz = 0
  penguinState.airborne = false
  penguinState.landingImpulse = 0
  penguinState.emoteTimer = 0.65
  penguinState.slideAmount = 0
  penguinState.swimAmount = 0
  penguinState.surface = 'snow'
}
