import { getTerrainHeight } from '../terrainHeight'

// Exact uniform miniature scale derived from Ice Island's real world coordinates
// (islandConfig.ts + districtLayout.ts + terrainHeight.ts), framed inside the
// 1.7-radius GlassSphere collector pedestal (BASE_RADIUS = 1.48).
export const GROUND_Y = -0.56
export const BASE_RADIUS = 1.48
export const OCEAN_RADIUS = 1.44
export const OCEAN_Y = 0.002

export const SCALE = 0.008
export const Y_SCALE = 0.0142

// Interior 0..160 world units map 1:1 at SCALE (enclosing all 6 districts, Spawn,
// Frozen Lagoon, and Glacier Peak); outer 160..295 fjord rim tapers cleanly
// into the snow-globe pedestal ocean ring so real Fiordland cliffs remain intact.
export const INNER_RADIUS_MINI = 1.28
export const INNER_RADIUS_WORLD = INNER_RADIUS_MINI / SCALE // 160 world units

export function miniToWorldCoords(px: number, pz: number): [number, number] {
  const r = Math.hypot(px, pz)
  if (r <= INNER_RADIUS_MINI || r === 0) {
    return [px / SCALE, pz / SCALE]
  }
  const t = Math.min(1, (r - INNER_RADIUS_MINI) / (OCEAN_RADIUS - INNER_RADIUS_MINI))
  const worldR = INNER_RADIUS_WORLD + t * (300 - INNER_RADIUS_WORLD)
  const scaleRatio = worldR / r
  return [px * scaleRatio, pz * scaleRatio]
}

export function terrainY(wx: number, wz: number): number {
  return Math.max(0, getTerrainHeight(wx, wz) * Y_SCALE)
}
