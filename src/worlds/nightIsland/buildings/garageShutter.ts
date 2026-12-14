import { Vector3 } from 'three'
import { carState } from '../carState'
import { buildings } from './buildingLayout'
import { GARAGE_BACK_Z, GARAGE_FRONT_Z, GARAGE_HALF_WIDTH } from './garageGeometry'
import { playGarageShutterSound } from '../../../audio/audioEngine'

/**
 * Mutable, non-reactive shutter animation state — same rationale as
 * carState.ts: read every frame by two independent things (the door mesh
 * in Building.tsx, and Car.tsx's collision check), so it lives outside
 * zustand rather than causing a React re-render 60x/sec.
 */

const GARAGE_BUILDING_ID = 'garage'

// Beat before the motor kicks in, then how long the door takes to fully
// roll up/down — both by direct request ("~0.5-1s" beat, "smoothly...
// mechanical, not instant" lift). SHUTTER_DELAY (the first-open beat) is
// kept shorter than CameraRig's own 1.8s intro so the door is fully clear
// at roughly the same moment that intro sweep settles, without the two
// being wired together (CameraRig is off-limits to touch). Also reused as
// the travel duration for every later reactive open/close (see below) —
// the door doesn't move any faster just because it's already been seen
// once.
export const SHUTTER_DELAY = 0.6
export const SHUTTER_LIFT_DURATION = 1.3

// Guards against a huge first-frame delta (WebGL/shader init, exactly the
// same failure CameraRig.tsx's own intro comment already calls out) — an
// unclamped delta here would let a single slow first frame jump elapsed
// straight past SHUTTER_DELAY + SHUTTER_LIFT_DURATION, opening the door
// before it was ever visibly closed.
const MAX_FRAME_DELTA = 1 / 30

export const garageShutterState = {
  /** Counts up to SHUTTER_DELAY for the one-time spawn reveal only. */
  elapsed: 0,
  /** 0 = fully closed, 1 = fully open. */
  openness: 0,
  soundFired: false,
  /** True once the one-time closed->beat->open spawn reveal has finished. */
  revealed: false,
  /** Committed destination for the reactive door below: 0 closed, 1 open. */
  target: 0 as 0 | 1,
  /** openness at the start of the current move toward `target`. */
  motionBase: 0,
  /** 0..1 progress through the current move toward `target`. */
  motionT: 0,
  /** A new target has to hold for REACT_DEBOUNCE before it's committed —
   * see computeDesiredTarget's caller below. */
  pendingTarget: null as 0 | 1 | null,
  pendingElapsed: 0,
  /** Which side of the shutter's own plane the car was last resolved to be
   * on — see applyGarageWallCollision's use of this below. Needed because
   * the door now closes on both a departing AND a returning car: blocking
   * only exit-while-closed (the original one-way design) would let a
   * returning car drive straight through the mesh from the outside while
   * it's shut. */
  carWasInside: true,
}

/** Re-closes and re-arms the whole sequence — called once per world mount
 * (see NightIslandWorld.tsx), the same way resetCarSpawn() re-parks the
 * car, since this state would otherwise carry over from a previous visit. */
export function resetGarageShutter() {
  garageShutterState.elapsed = 0
  garageShutterState.openness = 0
  garageShutterState.soundFired = false
  garageShutterState.revealed = false
  garageShutterState.target = 0
  garageShutterState.motionBase = 0
  garageShutterState.motionT = 0
  garageShutterState.pendingTarget = null
  garageShutterState.pendingElapsed = 0
  garageShutterState.carWasInside = true
}

function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}

/** Advances the sequence. Called once per frame from the door mesh's own
 * useFrame in Building.tsx — it owns the animation, so nothing else needs
 * to tick this (and the sound below can't double-fire). */
export function tickGarageShutter(rawDelta: number) {
  const delta = Math.min(rawDelta, MAX_FRAME_DELTA)
  const s = garageShutterState

  // The one-time spawn reveal: closed, a beat, then open — unchanged from
  // the original sequence. Once it finishes, `target` starts at 1 (matching
  // the openness it just reached) and the reactive logic below takes over.
  if (!s.revealed) {
    s.elapsed += delta
    if (s.elapsed < SHUTTER_DELAY) return
    if (!s.soundFired) {
      s.soundFired = true
      playGarageShutterSound()
    }
    const t = Math.min((s.elapsed - SHUTTER_DELAY) / SHUTTER_LIFT_DURATION, 1)
    s.openness = easeInOutCubic(t)
    if (t >= 1) {
      s.revealed = true
      s.target = 1
    }
    return
  }

  const desired = computeDesiredTarget()
  if (desired !== null && desired !== s.target) {
    if (s.pendingTarget !== desired) {
      s.pendingTarget = desired
      s.pendingElapsed = 0
    } else {
      s.pendingElapsed += delta
      if (s.pendingElapsed >= REACT_DEBOUNCE) {
        s.target = desired
        s.motionBase = s.openness
        s.motionT = 0
        s.soundFired = false
        s.pendingTarget = null
      }
    }
  } else {
    s.pendingTarget = null
    s.pendingElapsed = 0
  }

  if (s.openness !== s.target) {
    if (!s.soundFired) {
      s.soundFired = true
      playGarageShutterSound()
    }
    s.motionT = Math.min(s.motionT + delta / SHUTTER_LIFT_DURATION, 1)
    s.openness = s.motionBase + (s.target - s.motionBase) * easeInOutCubic(s.motionT)
  }
}

// Precomputed once from the garage's own buildingLayout entry — the same
// atan2(-x, -z) "face the plaza" formula Building.tsx uses for the whole
// group's rotation, applied here so this module can independently place
// the garage's walls in world space without importing anything from
// Building.tsx (which would create an import cycle, since Building.tsx
// needs tickGarageShutter from this file).
const garageConfig = buildings.find((b) => b.id === GARAGE_BUILDING_ID)!
const facing = Math.atan2(-garageConfig.position[0], -garageConfig.position[2])
const garageForward = new Vector3(Math.sin(facing), 0, Math.cos(facing))
const garageRight = new Vector3(Math.cos(facing), 0, -Math.sin(facing))
const garageOrigin = new Vector3(garageConfig.position[0], 0, garageConfig.position[2])
const doorWorldPos = garageOrigin.clone().addScaledVector(garageForward, GARAGE_FRONT_Z)

// Real automatic garage doors don't just open once and stay that way —
// they close again behind the car once it's actually parked, and reopen
// when the car comes back to leave. Distance from the car to the shutter's
// own world position (doorWorldPos, not an inside/outside flag) is what
// drives that: it's small while the car is transiting the doorway in
// either direction, and grows both when the car parks deeper inside
// (toward the back wall, GARAGE_BACK_Z) and when it's driven away outside
// — exactly the two "should close" cases from direct feedback ("if the car
// goes fully inside, or a certain distance away"), as one continuous
// measure instead of two separately-tuned zones.
const REOPEN_DIST = 2.2
const CLOSE_DIST = 3.2
// How long a new desired target has to hold before it's acted on — without
// this, the car idling exactly on the boundary between REOPEN_DIST and
// CLOSE_DIST (or a quick pass through it) would set the door twitching
// instead of committing to one clean move.
const REACT_DEBOUNCE = 0.35

const doorRelVec = new Vector3()

/** null = inside the REOPEN_DIST..CLOSE_DIST dead zone — no opinion, keep
 * whatever the door is already doing. */
function computeDesiredTarget(): 0 | 1 | null {
  doorRelVec.copy(carState.position).sub(doorWorldPos)
  const doorDist = doorRelVec.length()
  if (doorDist < REOPEN_DIST) return 1
  if (doorDist > CLOSE_DIST) return 0
  return null
}

// How much clearance the car's own body gets from a wall surface before
// getting clamped — an approximation of half its width/length, the same
// "soft, not pixel-perfect" spirit as the building collisionRadius circles
// elsewhere in this codebase.
const CAR_CLEARANCE = 0.5
// How far past the doorway's own width still counts as "in front of the
// shutter" rather than beside the building (where the side wall, not the
// shutter, is the thing blocking the car).
const DOORWAY_SIDE_MARGIN = 0.3
// Bounding check so this doesn't do any work for a car nowhere near the
// garage — cheap early-out before the real clamp math. Deliberately tied to
// DOORWAY_SIDE_MARGIN (not some larger, independently-chosen number): the
// side-wall clamp below only applies once localForward <= GARAGE_FRONT_Z,
// and the front-wall clamp only applies once abs(localRight) <=
// GARAGE_HALF_WIDTH + DOORWAY_SIDE_MARGIN — a wider margin here used to
// leave a real gap outside BOTH of those (right just past the doorway
// width, forward just past the front) where the car was skipped
// entirely, then, the moment it drifted into the side wall's own range,
// got snapped straight from that gap to the side wall's clamp target in
// one frame — a visible "teleport through the wall" a player could
// reliably trigger by reversing in at that corner. Matching this margin to
// DOORWAY_SIDE_MARGIN closes that gap: anywhere this function actually
// runs, at least one of the side/front checks is guaranteed to apply.
const BOUNDS_MARGIN = DOORWAY_SIDE_MARGIN

const relVec = new Vector3()

/** Keeps the car inside the Garage's three solid walls, and additionally
 * blocks the fourth (shutter) side while it's still closed/lifting — a
 * spatial clamp, not a controlsEnabled gate, since CameraRig's own intro
 * can be skipped by an immediate drive-key press, handing control back
 * before the door has visually cleared. The side/back walls are always
 * solid (previously nothing collided with them at all — only the generic
 * circular building collisionRadius applied, which doesn't reach most of
 * this footprint). Call once per frame from Car.tsx, after its existing
 * per-building push-back loop. */
export function applyGarageWallCollision() {
  relVec.copy(carState.position).sub(garageOrigin)
  const localRight = relVec.dot(garageRight)
  const localForward = relVec.dot(garageForward)

  if (
    localForward < GARAGE_BACK_Z - BOUNDS_MARGIN ||
    localForward > GARAGE_FRONT_Z + BOUNDS_MARGIN ||
    Math.abs(localRight) > GARAGE_HALF_WIDTH + BOUNDS_MARGIN
  ) {
    return
  }

  const halfWidthLimit = GARAGE_HALF_WIDTH - CAR_CLEARANCE
  const backLimit = GARAGE_BACK_Z + CAR_CLEARANCE
  const frontLimit = GARAGE_FRONT_Z - CAR_CLEARANCE
  const shutterOpen = garageShutterState.openness >= 1

  let clampedRight = localRight
  let clampedForward = localForward
  let hit = false

  // Side walls only physically exist for the depth of the box — outside
  // that range (already out on the ring road) there's nothing there.
  if (localForward >= GARAGE_BACK_Z && localForward <= GARAGE_FRONT_Z) {
    if (clampedRight > halfWidthLimit) {
      clampedRight = halfWidthLimit
      hit = true
    } else if (clampedRight < -halfWidthLimit) {
      clampedRight = -halfWidthLimit
      hit = true
    }
  }

  // Back wall is always solid.
  if (clampedForward < backLimit) {
    clampedForward = backLimit
    hit = true
  }

  // Front is only solid while the shutter hasn't fully opened, and only
  // across the doorway's own width — outside that width the side-wall
  // clamp above is already the thing doing the blocking. Blocks BOTH
  // directions now that the door can re-close on a car that's already
  // outside (see garageShutterState.carWasInside): a car approaching from
  // outside gets stopped just shy of the shutter's own plane the same way
  // a car inside gets stopped just shy of it trying to leave, rather than
  // only the old one-way "can't exit while closed" check, which would let
  // a returning car drive straight through the mesh from outside.
  if (!shutterOpen && Math.abs(localRight) <= GARAGE_HALF_WIDTH + DOORWAY_SIDE_MARGIN) {
    if (garageShutterState.carWasInside) {
      if (clampedForward > frontLimit) {
        clampedForward = frontLimit
        hit = true
      }
    } else {
      const outsideLimit = GARAGE_FRONT_Z + CAR_CLEARANCE
      if (clampedForward < outsideLimit) {
        clampedForward = outsideLimit
        hit = true
      }
    }
  }

  // Remembered for next frame's check above — updated unconditionally
  // (not just while hit/closed) so it stays accurate for whenever the
  // door next closes, regardless of how long it's been open.
  garageShutterState.carWasInside = clampedForward < GARAGE_FRONT_Z

  if (!hit) return

  carState.position.x = garageOrigin.x + garageRight.x * clampedRight + garageForward.x * clampedForward
  carState.position.z = garageOrigin.z + garageRight.z * clampedRight + garageForward.z * clampedForward
  carState.speed *= 0.6
}

// How far out the chase/orbit camera stays clear of the Garage's solid
// faces from the OUTSIDE — matches CameraRig.tsx's own
// CAMERA_BUILDING_CLEARANCE (the margin it gives every *other* building)
// without importing a constant from that file, which is off-limits to
// touch.
const CAMERA_CLEARANCE = 1.4
// How far the camera stays clear of the walls from the INSIDE — much
// tighter than the outside clearance above: the box's own interior is
// only ~3.2 units wide and ~7.7 deep, nowhere near CAM_DISTANCE (5, in the
// off-limits CameraRig.tsx), so holding it to the same generous outside
// margin would leave the camera almost permanently pinned to a wall,
// fighting the car's own follow distance constantly. This is just enough
// to keep the camera's near clip plane from poking through a wall it's
// nose-to-nose with, not a real "give the car room" margin.
const CAMERA_INSIDE_CLEARANCE = 0.35

const camRelVec = new Vector3()

/** Keeps the chase/orbit camera out of the Garage's solid volume — from
 * the outside while the car isn't inside (see CAMERA_CLEARANCE), and from
 * the inside once it is (see CAMERA_INSIDE_CLEARANCE), rather than the
 * previous "skip entirely while the car's inside" version. That version
 * fixed the camera clipping into the box's OUTER faces while the car just
 * drove past outside (the Garage's own back wall sits closer to the
 * world's edge than Car.tsx's ISLAND_RADIUS soft boundary keeps the car —
 * that boundary is a gentle push, not a hard stop, so a car hugging the
 * edge can get close enough to matter), but left the opposite problem
 * once the car really was inside: CAM_DISTANCE trailing the car by a full
 * 5 units, inside a box only ~3.2 units wide, means the "ideal" chase
 * position is routinely on the far side of a side or back wall from the
 * car — a wall then sits between camera and car, blocking the view
 * entirely, from angles a driver can hit just by turning around inside
 * the box. Applies to CameraRig.tsx's own `desiredPos` every frame either
 * way (never skipped now), pushing it toward whichever face is nearest
 * rather than leaving it wherever the chase-cam math alone would put it. */
export function clampCameraOutOfGarage(pos: Vector3) {
  const carInside = garageShutterState.carWasInside
  const clearance = carInside ? CAMERA_INSIDE_CLEARANCE : CAMERA_CLEARANCE

  camRelVec.copy(pos).sub(garageOrigin)
  const localRight = camRelVec.dot(garageRight)
  const localForward = camRelVec.dot(garageForward)

  const shutterOpen = garageShutterState.openness >= 1
  // From the inside, pull the camera back in toward the walls (a smaller
  // box than the room itself); from the outside, push it away from them
  // (a bigger box) — same shape either way, just which side of each face
  // counts as "safe" flips.
  const rightLimit = carInside ? GARAGE_HALF_WIDTH - clearance : GARAGE_HALF_WIDTH + clearance
  const backLimit = carInside ? GARAGE_BACK_Z + clearance : GARAGE_BACK_Z - clearance
  const frontLimit = carInside ? GARAGE_FRONT_Z - clearance : GARAGE_FRONT_Z + clearance

  if (carInside) {
    // Interior box: right is always held in; forward is held off the back
    // wall always, and off the front only while the shutter's shut — once
    // it's open there's nothing there to hold back from, and the camera
    // needs to be free to follow the car straight out through it.
    let clampedRight = localRight
    let clampedForward = localForward
    let changed = false

    if (Math.abs(localRight) > rightLimit) {
      clampedRight = Math.sign(localRight) * rightLimit
      changed = true
    }
    if (clampedForward < backLimit) {
      clampedForward = backLimit
      changed = true
    }
    if (!shutterOpen && clampedForward > frontLimit) {
      clampedForward = frontLimit
      changed = true
    }

    if (!changed) return
    pos.x = garageOrigin.x + garageRight.x * clampedRight + garageForward.x * clampedForward
    pos.z = garageOrigin.z + garageRight.z * clampedRight + garageForward.z * clampedForward
    return
  }

  if (localForward < backLimit || localForward > frontLimit || Math.abs(localRight) > rightLimit) {
    return
  }

  // While the shutter's open, the front face isn't solid — the camera
  // resting just outside a CLOSED door is the deliberate reveal moment
  // (see garageGeometry.ts), but once open there's nothing there to push
  // out of, so the front face drops out of consideration and the push
  // only ever resolves toward whichever side or the back is nearer.
  const distRight = rightLimit - Math.abs(localRight)
  const distBack = localForward - backLimit
  const distFront = frontLimit - localForward
  const minDist = shutterOpen ? Math.min(distRight, distBack) : Math.min(distRight, distBack, distFront)

  let clampedRight = localRight
  let clampedForward = localForward

  if (minDist === distRight) {
    clampedRight = (Math.sign(localRight) || 1) * rightLimit
  } else if (minDist === distBack) {
    clampedForward = backLimit
  } else {
    clampedForward = frontLimit
  }

  pos.x = garageOrigin.x + garageRight.x * clampedRight + garageForward.x * clampedForward
  pos.z = garageOrigin.z + garageRight.z * clampedRight + garageForward.z * clampedForward
}
