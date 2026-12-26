import { SPAWN_POS, SPAWN_YAW, SUMMIT_POS } from './islandConfig'
import { getWalkSurfaceHeight, isOnWater } from './terrainHeight'

export interface TravelerRuntimeState {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  /** Character heading in radians (0 = +Z, PI = -Z). W moves along (sin(yaw), cos(yaw))! */
  yaw: number
  speed: number
  grounded: boolean
  onWater: boolean
  boatMorph: number
  gliderMorph: number
  walkCycle: number
  hopRequested: boolean
  glideHeld: boolean
  targetX: number | null
  targetZ: number | null
  /** Temporary camera orbit offset from mouse-dragging (relaxes smoothly behind character when steering!) */
  orbitYawOffset: number
  cameraYaw: number
  cameraPitch: number
  cameraDistance: number
  manualMoveActive: boolean
  lockChaseYaw: boolean
  moveRefYaw: number
  userDragging: boolean
  snapCameraPending: boolean
  arrivalIntroActive: boolean
  arrivalIntroT: number
  summitReachedOnce: boolean
}

export const travelerState: TravelerRuntimeState = {
  x: SPAWN_POS[0],
  y: getWalkSurfaceHeight(SPAWN_POS[0], SPAWN_POS[1]),
  z: SPAWN_POS[1],
  vx: 0,
  vy: 0,
  vz: 0,
  yaw: SPAWN_YAW,
  speed: 0,
  grounded: true,
  onWater: false,
  boatMorph: 0,
  gliderMorph: 0,
  walkCycle: 0,
  hopRequested: false,
  glideHeld: false,
  targetX: null,
  targetZ: null,
  orbitYawOffset: 0,
  cameraYaw: SPAWN_YAW + Math.PI,
  cameraPitch: 0.28,
  cameraDistance: 21,
  manualMoveActive: false,
  lockChaseYaw: false,
  moveRefYaw: SPAWN_YAW,
  userDragging: false,
  snapCameraPending: true,
  arrivalIntroActive: false,
  arrivalIntroT: 0,
  summitReachedOnce: false,
}

export function resetTravelerSpawn(): void {
  travelerState.x = SPAWN_POS[0]
  travelerState.z = SPAWN_POS[1]
  travelerState.y = getWalkSurfaceHeight(SPAWN_POS[0], SPAWN_POS[1])
  travelerState.vx = 0
  travelerState.vy = 0
  travelerState.vz = 0
  travelerState.yaw = SPAWN_YAW
  travelerState.speed = 0
  travelerState.grounded = true
  travelerState.onWater = isOnWater(SPAWN_POS[0], SPAWN_POS[1])
  travelerState.boatMorph = travelerState.onWater ? 1 : 0
  travelerState.gliderMorph = 0
  travelerState.walkCycle = 0
  travelerState.hopRequested = false
  travelerState.targetX = null
  travelerState.targetZ = null
  travelerState.orbitYawOffset = 0
  travelerState.cameraYaw = SPAWN_YAW + Math.PI
  travelerState.cameraPitch = 0.28
  travelerState.cameraDistance = 21
  travelerState.manualMoveActive = false
  travelerState.lockChaseYaw = false
  travelerState.moveRefYaw = SPAWN_YAW
  travelerState.userDragging = false
  travelerState.snapCameraPending = true
  travelerState.summitReachedOnce = false
}

export function triggerTravelerHop(): void {
  travelerState.hopRequested = true
}

export function setWalkTarget(x: number, z: number): void {
  travelerState.targetX = x
  travelerState.targetZ = z
}

export function clearWalkTarget(): void {
  travelerState.targetX = null
  travelerState.targetZ = null
}

export function teleportToSpot(x: number, z: number, lookAtX = 0, lookAtZ = 0): void {
  const dx = lookAtX - x
  const dz = lookAtZ - z
  const yaw = Math.hypot(dx, dz) > 0.1 ? Math.atan2(dx, dz) : SPAWN_YAW
  travelerState.x = x
  travelerState.z = z
  travelerState.y = getWalkSurfaceHeight(x, z)
  travelerState.vx = 0
  travelerState.vy = 0
  travelerState.vz = 0
  travelerState.yaw = yaw
  travelerState.speed = 0
  travelerState.grounded = true
  travelerState.onWater = isOnWater(x, z)
  travelerState.boatMorph = travelerState.onWater ? 1 : 0
  travelerState.gliderMorph = 0
  travelerState.targetX = null
  travelerState.targetZ = null
  travelerState.orbitYawOffset = 0
  travelerState.cameraYaw = yaw + Math.PI
  travelerState.snapCameraPending = true
}

export function teleportToSummit(): void {
  const sx = SUMMIT_POS[0] - 8.2
  const sz = SUMMIT_POS[1] + 5.2
  // Camera sits west of the Bell Shrine overlooking both the shrine, Grand Pagoda & lagoon!
  const lookYaw = Math.atan2(10, 52)
  travelerState.x = sx
  travelerState.z = sz
  travelerState.y = getWalkSurfaceHeight(sx, sz)
  travelerState.vx = 0
  travelerState.vy = 0
  travelerState.vz = 0
  travelerState.yaw = lookYaw
  travelerState.speed = 0
  travelerState.grounded = true
  travelerState.onWater = false
  travelerState.boatMorph = 0
  travelerState.gliderMorph = 0
  travelerState.targetX = null
  travelerState.targetZ = null
  travelerState.orbitYawOffset = 0
  travelerState.cameraYaw = lookYaw + Math.PI
  travelerState.cameraPitch = 0.28
  travelerState.cameraDistance = 17.5
  travelerState.snapCameraPending = true
}

export function startArrivalIntro(): void {
  travelerState.arrivalIntroActive = true
  travelerState.arrivalIntroT = 0
}

export function cancelArrivalIntro(): void {
  travelerState.arrivalIntroActive = false
}

export function shortestAngleDiff(current: number, target: number): number {
  let diff = (target - current + Math.PI) % (Math.PI * 2)
  if (diff < 0) diff += Math.PI * 2
  return diff - Math.PI
}
