// World-scale constants for Choco Island, derived fresh from the reference
// sheets' top-down maps. +Z is "north" — the mountain side. Character.tsx
// defines yaw 0 as facing +Z, so "yaw 0 looks toward the mountain" holds
// without re-deriving it.
//
// The island reads as an elongated, organic landmass (wider east-west than
// north-south) rather than a round blob — the reference top-down panels all
// show a lobed shape with real bays and a long southern approach. The
// elongation lives in terrainHeight.ts's directional falloff; the constants
// here are the shared anchors every other module reads.

export const SEA_LEVEL = 0

/** Nominal half-extents of the island footprint before coastline noise.
 * The real coastline (terrainHeight.ts) bulges/pulls around these by
 * COAST_VARIATION — they are not a hard wall. Trimmed only a little from
 * 305/250 (mostly the oversized east lobe); pulling in further dragged the
 * coast tuck-down over the E/NE landmarks. */
export const ISLAND_HALF_X = 296
export const ISLAND_HALF_Z = 250

/** Kept for the few places that still want a single scalar "island size"
 * (WorldHub preview scaling, minimap framing). */
export const ISLAND_RADIUS = 270

/** The ARRIVAL STATION on the east shore — you step off the train and turn to
 * explore the isle. SPAWN_YAW ≈ due WEST: the traveller faces the island
 * interior with the whole station (hall, canopy, train) BEHIND them, toward
 * the shore. The trail runs N–S just ahead of the spawn (pathNetwork). */
export const SPAWN_POINT: [number, number] = [176, -16]
export const SPAWN_YAW = -1.55

/** The Source Mountain anchors the north-west, not dead centre. */
export const MOUNTAIN_CENTER: [number, number] = [-58, 150]
export const MOUNTAIN_BASE_RADIUS = 122
export const MOUNTAIN_PEAK_HEIGHT = 108

/** Project Harbour — the Projects landmark. A candy PORT sitting right ON the
 * SE bay shoreline (see terrainHeight.ts's coastFactor — the coast pulls in to
 * a bay around this bearing): the landward plaza + PROJECTS gateway are on the
 * last of the solid ground, and the main pier + finger docks + moored galleons
 * project SE straight out over the REAL ocean (WHARF_DIR in ProjectHarbour.tsx
 * is the bay's seaward normal). One ship per entry in projects.ts. Shared here
 * so districtLayout, the component and the scatter exclusions agree on where it
 * sits. It does NOT carve terrainHeight; its own thin water sheet only shows
 * where the ground is already below sea level, so it never reads as blue on
 * grass. */
export const HARBOUR_CENTER: [number, number] = [80, -155]
export const HARBOUR_BASIN_R = 24

/** Distant, mist-shrouded uncharted island silhouette placed along Tier 2's
 *  NNW outward sightline — hints at a future world without revealing its theme. */
export const HORIZON_ISLAND_POS: [number, number] = [-330, 1020]

/** Companion misty twin sea-stacks visible along Tier 3's western sunset view. */
export const WEST_STACKS_POS: [number, number] = [-885, 30]
