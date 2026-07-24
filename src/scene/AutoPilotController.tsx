import { useRef, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { carState } from './carState'
import { autopilotState, autopilotInput, stopAutopilot } from './autopilot'
import { controlsMap } from '../input/controls'
import { buildAutoDriveRoute, getBuildingAngle, type PathPoint } from '../world/nightIsland/pathNetwork'
import { MAX_SPEED } from './Car'

// Cruise speed for every waypoint except the door. Derived from MAX_SPEED
// (Car.tsx) rather than a separate hardcoded number — the previous fixed
// 2.6 silently stopped moving every time MAX_SPEED got bumped for the
// player's own manual driving, which is why "increase the speed" requests
// kept not actually changing anything felt while driving via minimap-click
// autopilot. Sized together with WAYPOINT_REACH_RADIUS below: Car.tsx's
// turn-rate-vs-speed curve gives a real turn radius at this speed, and the
// reach radius has to clear that with margin — chase a waypoint closer than
// the car can actually turn to reach and it orbits the point forever
// instead of ever advancing, which is exactly the "goes around in circles
// and never arrives" bug this network replaced.
//
// Ratio kept at 0.25 rather than pushed higher (0.35 was tried) for a
// second reason beyond turn radius: WAYPOINT_REACH_RADIUS is also, in
// effect, a look-ahead distance along a route sampled every ~0.8 units
// (pathNetwork.ts's SAMPLE_SPACING). A route is only ~16-17 units end to
// end, so a radius that's too large relative to that isn't just "loose
// tracking" — once the car is within one reach-radius of the final
// waypoint, the single-waypoint-advance-per-frame logic below ends up
// advancing on almost every frame regardless of how far the car has
// actually moved, so the "current" waypoint can race ahead to the door
// while the car is still genuinely a real distance away. That desync is
// what sent the car off toward the world's edge after a minimap click —
// once treated as "at the door," steering pointed at the building's fixed
// facing angle rather than its actual position, and from a real distance
// away that fixed compass heading doesn't lead to the building at all. The
// dist check on desiredHeading below is the actual fix for that; keeping
// this radius modest just makes the desync itself far less likely.
const CRUISE_SPEED = MAX_SPEED * 0.25
const WAYPOINT_REACH_RADIUS = 4.5

// The door needs real precision (parking against a specific point facing a
// specific direction) that WAYPOINT_REACH_RADIUS's looser tracking can't
// give — so the last waypoint gets its own, much slower speed. Turn radius
// at DOOR_SPEED is ~0.42, comfortably under DOOR_REACH_RADIUS.
const DOOR_SPEED = 1
const DOOR_REACH_RADIUS = 0.55
const HEADING_ALIGN_EPS = 0.25
// Safety backstop only. pathNetwork.ts's pre-door waypoint sits on the same
// straight line as the door (see getBuildingAngle), several units back down
// the spur — chasing that waypoint before the door is what actually turns
// the car onto the door's own facing direction ahead of time, so by the
// time it's chasing the door itself heading should already be close. This
// just guarantees autopilot can't strand the player if some edge case
// leaves it slightly further off than that.
const MAX_TIME_AT_DOOR = 6

// General safety net for any OTHER waypoint (MAX_TIME_AT_DOOR above only
// ever covers the last one): pure-pursuit toward a waypoint the car can't
// actually turn tightly enough to reach (the required turn radius exceeds
// what cruise speed/turn rate can deliver) settles into a stable circle
// around it instead of ever closing the distance — nothing else in the loop
// breaks out of that on its own. Forcing an advance past whatever waypoint
// has been current this long guarantees the route keeps moving instead of
// spinning forever.
const STUCK_TIMEOUT = 5

const STEER_EPS = 0.05
const CRUISE_HYSTERESIS = 0.3

const DRIVE_KEY_CODES = new Set(controlsMap.flatMap((c) => c.keys))

function normalizeAngle(a: number) {
  let n = a
  while (n > Math.PI) n -= Math.PI * 2
  while (n < -Math.PI) n += Math.PI * 2
  return n
}

interface RouteState {
  active: boolean
  targetId: string | null
  route: PathPoint[]
  index: number
  finalElapsed: number
  waypointElapsed: number
}

/**
 * Drives the car toward a minimap-selected building along the explicit,
 * predefined road network in pathNetwork.ts — the route is a fixed ordered
 * list of waypoints computed once when a target is picked, not recomputed
 * or interpolated per frame. Steering aims directly at whichever waypoint
 * is current in that list, using the same forward/left/right flags real
 * input produces (Car.tsx just ORs this in alongside keyboard/touch, so all
 * the existing accel/turn/collision physics apply unchanged), and advances
 * to the next waypoint once close enough — a straightforward "drive to
 * point, then the next, then the next" rather than a synthetic moving
 * target.
 */
export function AutoPilotController() {
  const routeState = useRef<RouteState>({
    active: false,
    targetId: null,
    route: [],
    index: 0,
    finalElapsed: 0,
    waypointElapsed: 0,
  })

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

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 1 / 30)
    const state = routeState.current

    if (!autopilotState.active || !autopilotState.targetId) {
      if (state.active) {
        state.active = false
      }
      return
    }

    const targetId = autopilotState.targetId
    if (!state.active || state.targetId !== targetId) {
      const route = buildAutoDriveRoute({ x: carState.position.x, z: carState.position.z }, targetId)
      state.route = route
      state.targetId = targetId
      state.index = 0
      state.active = true
      state.finalElapsed = 0
      state.waypointElapsed = 0
    }

    const route = state.route
    if (route.length === 0) {
      stopAutopilot()
      return
    }

    const carX = carState.position.x
    const carZ = carState.position.z

    let waypoint = route[state.index]
    let isFinal = state.index === route.length - 1
    let dx = waypoint.x - carX
    let dz = waypoint.z - carZ
    let dist = Math.hypot(dx, dz)

    if (isFinal) {
      state.finalElapsed += delta
    } else {
      state.waypointElapsed += delta
    }

    const reached = dist < (isFinal ? DOOR_REACH_RADIUS : WAYPOINT_REACH_RADIUS)
    const stuckOnWaypoint = !isFinal && state.waypointElapsed > STUCK_TIMEOUT

    if (reached || stuckOnWaypoint) {
      if (!isFinal) {
        state.index += 1
        state.waypointElapsed = 0
        waypoint = route[state.index]
        isFinal = state.index === route.length - 1
        dx = waypoint.x - carX
        dz = waypoint.z - carZ
        dist = Math.hypot(dx, dz)
      } else {
        const buildingAngle = getBuildingAngle(targetId)
        const headingErr = Math.abs(normalizeAngle(carState.yaw - buildingAngle))
        if (headingErr < HEADING_ALIGN_EPS || state.finalElapsed > MAX_TIME_AT_DOOR) {
          stopAutopilot()
          return
        }
        // Close enough but not yet facing the door — keep steering at it
        // rather than stopping; the small remaining approach is what
        // actually finishes the turn onto the right heading.
      }
    }

    // On the final/door leg, steer toward the building's own facing angle
    // rather than toward the waypoint's raw direction vector (dx, dz) —
    // but only within DOOR_REACH_RADIUS (matching the stop-check above),
    // not the whole final leg. atan2(dx, dz) only actually goes unstable
    // once dx/dz are near-zero, which is specifically this tight radius,
    // not the wider WAYPOINT_REACH_RADIUS — locking onto the fixed
    // compass heading any earlier than that means steering ignores the
    // car's real position for however much of that radius remains, which
    // is fine if the pre-door approach already lined it up (the usual
    // case) but not if `isFinal` ends up true while the car is genuinely
    // still far away (see WAYPOINT_REACH_RADIUS's comment above for how).
    // In that case dx/dz are a real, stable vector all the way down to
    // DOOR_REACH_RADIUS, so falling back to atan2 out here is what keeps
    // the car actually driving toward the door instead of in a fixed
    // compass direction from wherever it happened to be — which is what
    // sent the car off toward the world's edge. Only inside
    // DOOR_REACH_RADIUS does atan2 itself become the unstable one, which
    // is what made the car circle in place instead of ever settling onto
    // the door's heading — hence switching to the fixed angle only there.
    const nearDoor = isFinal && dist < DOOR_REACH_RADIUS
    const desiredHeading = nearDoor ? getBuildingAngle(targetId) : Math.atan2(dx, dz)
    const headingDiff = normalizeAngle(desiredHeading - carState.yaw)
    // Same guard as desiredHeading above: a premature isFinal shouldn't
    // also force the slow docking speed for whatever real distance is
    // still left — that'd have the heading fixed correctly (toward the
    // real door) but crawl there at DOOR_SPEED instead of cruising.
    const cruiseTarget = nearDoor ? DOOR_SPEED : CRUISE_SPEED

    autopilotInput.left = headingDiff > STEER_EPS
    autopilotInput.right = headingDiff < -STEER_EPS
    autopilotInput.forward = carState.speed < cruiseTarget - CRUISE_HYSTERESIS
    autopilotInput.back = carState.speed > cruiseTarget + CRUISE_HYSTERESIS
  })

  return null
}
