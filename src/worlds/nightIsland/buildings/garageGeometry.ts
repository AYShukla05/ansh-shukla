// Shared footprint constants for the Garage building — split out of
// Building.tsx so garageShutter.ts's collision/animation math can use the
// exact same numbers as the rendered geometry without duplicating them.
//
// GARAGE_FRONT_Z stays pinned near the door node (local z ≈
// collisionRadius + 0.3 = 2.7, see navGraph.ts's DOOR_STOP_MARGIN) — the
// shutter has to open onto the ring road at the same point every other
// building's door sits on, not somewhere pushed toward the plaza. Reaches
// slightly past that door node purely so the canopy actually roofs over
// the spawn point instead of stopping short of it.
//
// The car spawns facing the back wall (carState.ts's computeGarageSpawn),
// which means CameraRig.tsx's chase cam — trailing CAM_DISTANCE (5, at
// default zoom) BEHIND the car relative to its facing — rests on the
// shutter side, at local z ≈ 2.7 + 5 = 7.7. With the shutter fixed at 3.1,
// that's outside the building: while the shutter's still closed/lifting,
// the camera sits out on the approach road looking at the closed door
// (a deliberate "door, then it opens" reveal, not a collision issue — the
// door isn't something the camera can pass through, but it's also not
// something it needs to, since the reveal is what's on the other side of
// it opening). Once the shutter finishes opening — timed close to when
// CameraRig's own intro settles — the interior comes into view from just
// outside the doorway.
export const GARAGE_HALF_WIDTH = 1.6
export const GARAGE_WALL_THICKNESS = 0.15
export const GARAGE_BACK_Z = -4.6
export const GARAGE_FRONT_Z = 3.1
export const GARAGE_DEPTH = GARAGE_FRONT_Z - GARAGE_BACK_Z
export const GARAGE_MID_Z = (GARAGE_BACK_Z + GARAGE_FRONT_Z) / 2
