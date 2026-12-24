import { Vector3 } from 'three'
import { SPAWN_POS, SPAWN_YAW } from './islandLayout'

export interface AirshipTarget {
  x: number
  y: number
  z: number
  yaw?: number
}

export const airshipState = {
  position: new Vector3(SPAWN_POS[0], SPAWN_POS[1], SPAWN_POS[2]),
  velocity: new Vector3(0, 0, 0),
  yaw: SPAWN_YAW,
  yawVelocity: 0,
  pitch: 0,
  roll: 0,
  speed: 0,
  propAngle: 0,
  bobPhase: 0,
  target: null as AirshipTarget | null,
}

/** Shared live input from on-screen Climb / Dive / Boost buttons (read in useFrame, zero re-renders) */
export const flightInput = {
  climb: 0,
  boost: false,
}

export function resetAirshipSpawn(): void {
  airshipState.position.set(SPAWN_POS[0], SPAWN_POS[1], SPAWN_POS[2])
  airshipState.velocity.set(0, 0, 0)
  airshipState.yaw = SPAWN_YAW
  airshipState.yawVelocity = 0
  airshipState.pitch = 0
  airshipState.roll = 0
  airshipState.speed = 0
  airshipState.target = null
}

export function clearAirshipTarget(): void {
  airshipState.target = null
}

export function flyAirshipToLandmark(x: number, z: number, deckY: number, facingYaw: number, approachDist: number, hoverY: number): void {
  const tx = x - Math.sin(facingYaw) * approachDist
  const tz = z - Math.cos(facingYaw) * approachDist
  const ty = deckY + hoverY
  airshipState.position.set(tx, ty, tz)
  airshipState.velocity.set(0, 0, 0)
  airshipState.yaw = facingYaw
  airshipState.yawVelocity = 0
  airshipState.pitch = 0
  airshipState.roll = 0
  airshipState.speed = 0
  airshipState.target = null
}

export function autopilotAirshipTo(x: number, y: number, z: number, yaw?: number): void {
  airshipState.target = { x, y, z, yaw }
}
