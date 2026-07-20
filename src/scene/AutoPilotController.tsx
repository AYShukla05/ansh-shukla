import { useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { carState } from './carState'
import { buildings } from './buildings/buildingLayout'
import { autopilotState, autopilotInput, stopAutopilot } from './autopilot'
import { controlsMap } from '../input/controls'

// Matches the road's own center radius (see RoadLoop.tsx) — waypoints
// during the "still circling" phase are pulled toward this radius so the
// path reads as following the actual road, not cutting across the plaza.
const ROAD_RADIUS = 8.8
const MAX_ANGLE_STEP = 0.35
const STOP_DISTANCE = 2.6
const ALIGN_ANGLE_EPS = 0.12
const ALIGN_RADIUS_EPS = 1.2
const STEER_EPS = 0.05

// The nominal ring-following path doesn't nominally intersect any
// building's collision radius, but pursuit steering doesn't track the
// waypoint exactly (turn-rate lag, radius correction is only ever a
// fraction of the way there per frame) — in practice the car does clip
// buildings it passes on the way to a farther one, then rams the same
// wall repeatedly since the seek target never accounted for what it just
// hit. This adds real repulsion away from every *other* building's
// collision zone, blended with the seek direction, so the path actually
// curves around an obstacle instead of steering through it and grinding
// along the edge.
const AVOID_MARGIN = 2.0
const AVOID_STRENGTH = 1.6

const DRIVE_KEY_CODES = new Set(controlsMap.flatMap((c) => c.keys))

function normalizeAngle(a: number) {
  let n = a
  while (n > Math.PI) n -= Math.PI * 2
  while (n < -Math.PI) n += Math.PI * 2
  return n
}

/**
 * Drives the car toward a minimap-selected building using the same
 * forward/left/right flags real input produces — Car.tsx just ORs this in
 * alongside keyboard/touch, so all the existing accel/turn/collision
 * physics apply unchanged. Steering is pure pursuit: chase a waypoint
 * that walks around the ring toward the target's angle, then peel off
 * toward the building itself once roughly lined up.
 */
export function AutoPilotController() {
  useEffect(() => {
    // Any real drive input immediately hands control back — an autopilot
    // that fights the player's own steering would feel broken, not smart.
    function handleKeyDown(e: KeyboardEvent) {
      if (autopilotState.active && DRIVE_KEY_CODES.has(e.code)) {
        stopAutopilot()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  useFrame(() => {
    if (!autopilotState.active || !autopilotState.targetId) return
    const target = buildings.find((b) => b.id === autopilotState.targetId)
    if (!target) {
      stopAutopilot()
      return
    }

    const carX = carState.position.x
    const carZ = carState.position.z
    const carAngle = Math.atan2(carX, carZ)
    const carRadius = Math.hypot(carX, carZ)
    const buildingAngle = Math.atan2(target.position[0], target.position[2])
    const distToBuilding = Math.hypot(carX - target.position[0], carZ - target.position[2])

    if (distToBuilding < STOP_DISTANCE) {
      stopAutopilot()
      return
    }

    const angleDiff = normalizeAngle(buildingAngle - carAngle)
    const aligned =
      Math.abs(angleDiff) < ALIGN_ANGLE_EPS && Math.abs(carRadius - ROAD_RADIUS) < ALIGN_RADIUS_EPS

    let targetX: number
    let targetZ: number
    if (aligned || distToBuilding < STOP_DISTANCE * 2.2) {
      targetX = target.position[0]
      targetZ = target.position[2]
    } else {
      const step = Math.max(-MAX_ANGLE_STEP, Math.min(MAX_ANGLE_STEP, angleDiff))
      const waypointAngle = carAngle + step
      const waypointRadius = carRadius + (ROAD_RADIUS - carRadius) * 0.15
      targetX = Math.sin(waypointAngle) * waypointRadius
      targetZ = Math.cos(waypointAngle) * waypointRadius
    }

    let seekX = targetX - carX
    let seekZ = targetZ - carZ
    const seekLen = Math.hypot(seekX, seekZ) || 1
    seekX /= seekLen
    seekZ /= seekLen

    let avoidX = 0
    let avoidZ = 0
    for (const obstacle of buildings) {
      if (obstacle.id === target.id) continue
      const ox = carX - obstacle.position[0]
      const oz = carZ - obstacle.position[2]
      const oDist = Math.hypot(ox, oz)
      const danger = obstacle.collisionRadius + AVOID_MARGIN
      if (oDist > 0.001 && oDist < danger) {
        const push = (danger - oDist) / danger
        avoidX += (ox / oDist) * push
        avoidZ += (oz / oDist) * push
      }
    }
    const desiredX = seekX + avoidX * AVOID_STRENGTH
    const desiredZ = seekZ + avoidZ * AVOID_STRENGTH
    const desiredHeading = Math.atan2(desiredX, desiredZ)
    const headingDiff = normalizeAngle(desiredHeading - carState.yaw)

    autopilotInput.left = headingDiff > STEER_EPS
    autopilotInput.right = headingDiff < -STEER_EPS
    // Forward stays on even while dodging — braking here was tried and
    // made things worse: starting (or getting pushed) inside another
    // building's danger zone meant constant braking with nothing actually
    // driving the car back out of it, a stall that only resolved by luck.
    // The avoidance vector already steers away from the obstacle; moving
    // is what actually carries the car clear of it.
    autopilotInput.forward = true
    autopilotInput.back = false
  })

  return null
}
