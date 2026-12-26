import { Vector3 } from 'three'
import { getBuildingAngle } from './navGraph'
import { buildings } from './buildings/buildingLayout'
import { GARAGE_MID_Z } from './buildings/garageGeometry'

/**
 * Mutable, non-reactive per-frame car transform shared between Car and
 * CameraRig. Deliberately outside zustand/React state — this is written
 * and read every frame, and routing it through React would cause 60/sec
 * re-renders of every subscriber for no benefit.
 */

const GARAGE_BUILDING_ID = 'garage'

// The car always starts parked inside the Garage — at GARAGE_MID_Z, deep
// enough into the box to read as genuinely enclosed rather than idling
// right at the shutter. Deliberately NOT navGraph.ts's DOOR_NODES point:
// that node is the *outside* approach point AutoPilotController parks any
// car at (right at the threshold, for the other 5 open-fronted buildings
// where that's the only sensible "arrived" spot) — reusing it here put the
// car almost touching the shutter instead of inside the box it encloses.
// Computed from the garage's own local forward axis (the same "face the
// plaza" formula every building's group rotation uses, and the same axis
// garageShutter.ts's collision/proximity math derives independently) since
// DOOR_NODES has no interior equivalent to source from.
// A door-parked car normally faces INTO the building (see navGraph.ts's
// getBuildingAngle comment) — the Garage keeps that default (unlike
// treating it as an exception to face back out toward the hub/road) so
// the driver faces the back-wall mural on spawn, with the shutter (and the
// road beyond it) behind them. Getting back out means a brief reverse/
// turn once the shutter's open, the same as backing out of a real garage —
// see garageGeometry.ts for how the garage's own depth/door placement was
// tuned to give the chase camera room to sit behind the car for this
// without landing outside the building.
function computeGarageSpawn(): { position: Vector3; yaw: number } {
  const config = buildings.find((b) => b.id === GARAGE_BUILDING_ID)!
  const angle = getBuildingAngle(GARAGE_BUILDING_ID)
  const forward = new Vector3(Math.sin(angle), 0, Math.cos(angle))
  const position = new Vector3(config.position[0], 0, config.position[2]).addScaledVector(forward, GARAGE_MID_Z)
  return { position, yaw: angle }
}

const initialSpawn = computeGarageSpawn()

// Also the rotation basis Minimap.tsx reads for "which way is up" on the
// map — see its own comment for why that has to track wherever the car
// actually starts facing.
export const SPAWN_YAW = initialSpawn.yaw

export const carState = {
  position: initialSpawn.position,
  yaw: SPAWN_YAW,
  speed: 0,
  /** True while the drift key is held, turning, and moving fast enough to
   * matter — read by TireTrails to widen/darken the marks it lays down. */
  drifting: false,
  /** True while joystick drives diagonally/laterally so chase camera stays rock-steady. */
  lockChaseYaw: false,
  /** Chase camera reference yaw kept steady during diagonal joystick holds. */
  chaseYaw: SPAWN_YAW,
  /** Locked world-direction yaw captured at start of a joystick drag. */
  moveRefYaw: SPAWN_YAW,
}

/** Re-parks the car at the Garage. carState is a module-level singleton
 * that otherwise persists for the whole SPA session — WorldManager.tsx
 * unmounts/remounts a world's subtree on exit/re-entry, but that alone
 * doesn't reset this, so whichever world mounts it calls this once so
 * every entry (fresh load or returning from WorldHub alike) starts from
 * the same place. */
export function resetCarSpawn() {
  const spawn = computeGarageSpawn()
  carState.position.copy(spawn.position)
  carState.yaw = spawn.yaw
  carState.speed = 0
  carState.drifting = false
  carState.lockChaseYaw = false
  carState.chaseYaw = spawn.yaw
  carState.moveRefYaw = spawn.yaw
}
