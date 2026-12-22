import { Vector3 } from 'three'
import { SPAWN_POINT, SPAWN_YAW } from './islandConfig'
import { getTerrainHeight } from './terrainHeight'

export const elephantState = {
  position: new Vector3(SPAWN_POINT[0], 0, SPAWN_POINT[1]),
  yaw: SPAWN_YAW,
  speed: 0,
  walkPhase: 0,
  saluteTimer: 0, // Trunk-lift salute animation & trumpet cooldown
  hasWalkTarget: false,
  walkTarget: new Vector3(0, 0, 0),
  walkTargetAge: 0,
}

export function resetElephantSpawn(): void {
  elephantState.position.set(SPAWN_POINT[0], getTerrainHeight(SPAWN_POINT[0], SPAWN_POINT[1]), SPAWN_POINT[1])
  elephantState.yaw = SPAWN_YAW
  elephantState.speed = 0
  elephantState.saluteTimer = 0
  clearWalkTarget()
}

export function setWalkTarget(x: number, z: number): void {
  elephantState.walkTarget.set(x, getTerrainHeight(x, z), z)
  elephantState.hasWalkTarget = true
  elephantState.walkTargetAge = 0
}

export function clearWalkTarget(): void {
  elephantState.hasWalkTarget = false
}

export function triggerElephantSalute(): void {
  if (elephantState.saluteTimer <= 0.1) {
    elephantState.saluteTimer = 1.65
  }
}

/** Smoothly relocate the elephant onto the approach apron facing a landmark. */
export function moveElephantToLandmark(
  lx: number,
  lz: number,
  facingYaw: number,
  approachDist: number,
): void {
  const destX = lx + Math.sin(facingYaw) * approachDist
  const destZ = lz + Math.cos(facingYaw) * approachDist
  elephantState.position.set(destX, getTerrainHeight(destX, destZ), destZ)
  elephantState.yaw = Math.atan2(lx - destX, lz - destZ)
  elephantState.speed = 0
  clearWalkTarget()
}
