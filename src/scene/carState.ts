import { Vector3 } from 'three'

/**
 * Mutable, non-reactive per-frame car transform shared between Car and
 * CameraRig. Deliberately outside zustand/React state — this is written
 * and read every frame, and routing it through React would cause 60/sec
 * re-renders of every subscriber for no benefit.
 */
// Spawn a short distance from the plaza monument (which sits at the origin)
// facing it, rather than directly on top of it. The 5 buildings are spread
// evenly around the island, leaving a gap centered roughly on yaw 0 —
// facing dead-on at the plaza pointed the initial view straight into that
// gap, with nothing beyond the monument but empty sky. A small yaw offset
// brings About House (the nearest building, ~19° away) into frame
// alongside the plaza instead.
export const SPAWN_YAW = 0.16

export const carState = {
  position: new Vector3(0, 0, -6),
  yaw: SPAWN_YAW,
  speed: 0,
  /** True while the drift key is held, turning, and moving fast enough to
   * matter — read by TireTrails to widen/darken the marks it lays down. */
  drifting: false,
}
