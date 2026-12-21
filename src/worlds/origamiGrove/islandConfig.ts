export const TERRAIN_SIZE = 320
export const TERRAIN_SEGMENTS = 132
export const WATER_LEVEL = 0.0

// Sweeping diagonal canyon & terraced archipelago bounds
export const WORLD_PLAY_HALF_X = 88
export const WORLD_PLAY_HALF_Z = 78

// Arrival boardwalk dock (South-West overlooking the lagoon, zigzag bridge, pagoda & waterfall!)
export const SPAWN_POS: [number, number] = [-36, 44]
// Look north-east across the lantern lagoon toward the Great Pagoda Mesa (atan2(dx, dz))
export const SPAWN_YAW = Math.atan2(38, -88)

// Highest scenic cliff overlook beside the animated paper waterfall
export const SUMMIT_POS: [number, number] = [20, -54]
export const SUMMIT_HEIGHT = 21.5

// Cascading waterfall drop location (spills south-west off the north cliff directly into the lagoon)
export const WATERFALL_TOP: [number, number, number] = [12, 20.5, -40]
export const WATERFALL_BOTTOM_Z = -27.5

// Traveler movement & physics tuning (heading-relative steering!)
export const TRAVELER_SPEED = 16.5
export const BOAT_SPEED = 19.0
export const TURN_SPEED = 2.65 // radians/sec for A/D heading steering
export const GLIDE_FALL_SPEED = 4.6
export const GRAVITY = 28
export const JUMP_SPEED = 11.8
export const GLIDE_BOOST_MULT = 1.22

export const INTERACT_RADIUS = 13.0
export const UNFOLD_NEAR_DIST = 26
export const UNFOLD_FAR_DIST = 66
