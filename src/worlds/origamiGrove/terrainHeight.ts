import { WATER_LEVEL } from './islandConfig'
import { getBridgeDeckHeight, type BridgeDeckBox } from './riverPath'

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function plateau(
  x: number,
  z: number,
  cx: number,
  cz: number,
  rx: number,
  rz: number,
  height: number,
  softness = 9,
  angle = 0,
): number {
  const dx0 = x - cx
  const dz0 = z - cz
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const dx = dx0 * cos + dz0 * sin
  const dz = -dx0 * sin + dz0 * cos
  // Crisp faceted octagonal-ish distance feel for sculpted paper cliff terraces
  const d = Math.hypot(dx / rx, dz / rz)
  const fade = 1 - smoothstep(1.0, 1.0 + softness / Math.min(rx, rz), d)
  // Subtle micro terrace ridges
  const top = height + Math.sin(x * 0.08 + z * 0.06) * 0.16 * (1 - smoothstep(0.0, 0.7, d))
  return -3.2 + (top - -3.2) * fade
}

/**
 * Pure, deterministic, single-source-of-truth terrain heightfield for the
 * Terraced Lacquer Canyon & Floating Archipelago!
 * Default floor is a submerged lake bed (-3.2) rising into dramatic asymmetric cliff mesas.
 */
export function getTerrainHeight(x: number, z: number): number {
  // Deep Prussian lagoon bed everywhere between cliffs & floating islands
  let h = -3.2 + Math.sin(x * 0.05) * Math.cos(z * 0.05) * 0.35

  // 1. SW Arrival Pier Headland (Spawn!)
  h = Math.max(h, plateau(x, z, -39, 44, 15, 13, 2.35, 6.5, 0.35))

  // 2. West Lagoon Cliff Terrace — About Tea House
  h = Math.max(h, plateau(x, z, -47, 7, 15, 16, 6.4, 7.5, -0.18))

  // 3. NW Bamboo & Torii Ridge — Skills Sanctuary
  h = Math.max(h, plateau(x, z, -28, -32, 16, 14, 10.6, 8.0, 0.25))

  // 4. Center-North High Mesa — Experience Grand Pagoda Citadel
  h = Math.max(h, plateau(x, z, 2, -45, 21, 16, 14.8, 9.0, -0.08))

  // 5. Far-North Waterfall Overlook Cliff — Education Shrine & Summit Glider Launch!
  h = Math.max(h, plateau(x, z, 21, -55, 15, 13, 21.2, 7.5, 0.15))
  // Secondary rock shoulder beside the waterfall drop
  h = Math.max(h, plateau(x, z, 11, -43, 8, 6, 19.6, 4.5, 0.1))

  // 6. SE Lantern Market Terrace — Contact & World Compass Gate
  h = Math.max(h, plateau(x, z, 20, 44, 18, 13, 4.2, 7.5, -0.22))

  // 7. Dramatic flanking scenic canyon backdrop crags (framing the north & west skyline)
  h = Math.max(h, plateau(x, z, -68, -56, 22, 18, 28.0, 12.0, 0.4))
  h = Math.max(h, plateau(x, z, 54, -64, 24, 17, 25.0, 13.0, -0.3))
  h = Math.max(h, plateau(x, z, -76, 18, 16, 26, 17.5, 11.0, 0.2))
  h = Math.max(h, plateau(x, z, 72, -32, 15, 20, 14.0, 10.0, -0.25))

  // Scenic tiered switchback landing terraces (break up the climb with resting overlooks!)
  h = Math.max(h, plateau(x, z, -12, 24, 6.8, 6.4, 1.8, 3.6, 0.1))     // Central Lotus Landing
  h = Math.max(h, plateau(x, z, 5.5, -6.5, 8.0, 6.6, 6.45, 4.2, -0.22)) // Mid-Canyon Waterfall Viewing Terrace
  h = Math.max(h, plateau(x, z, -18, -26, 7.6, 6.4, 10.55, 4.2, 0.2))   // Lower Pagoda Gate Landing

  // Scenic lagoon sea-stacks ringing east & south sightlines so 360° views feel lush and complete
  h = Math.max(h, plateau(x, z, 58, 36, 7.5, 6.5, 9.2, 4.5, 0.35))
  h = Math.max(h, plateau(x, z, 68, -4, 6.8, 5.8, 12.8, 4.2, -0.25))
  h = Math.max(h, plateau(x, z, 40, -18, 6.4, 5.2, 2.8, 3.4, -0.3))
  h = Math.max(h, plateau(x, z, 38, 62, 7.2, 6.0, 7.4, 4.5, 0.2))
  h = Math.max(h, plateau(x, z, -8, 62, 6.5, 5.5, 5.6, 4.0, -0.4))
  h = Math.max(h, plateau(x, z, -60, 32, 7.0, 6.2, 8.4, 4.2, 0.15))

  return h
}

// Dynamic barge & bridge deck zones populated by districtLayout once computed
let extraPlatformDecks: Array<{ x: number; z: number; radius: number; y: number }> = []
let extraBridgeDecks: BridgeDeckBox[] = []

export function registerWalkablePlatforms(
  barges: Array<{ x: number; z: number; radius: number; y: number }>,
  bridges: BridgeDeckBox[],
): void {
  extraPlatformDecks = barges
  extraBridgeDecks = bridges
}

/** True when standing directly over open lagoon water (not on a cliff, bridge, or barge). */
export function isOnWater(x: number, z: number): boolean {
  if (getBridgeDeckHeight(x, z, extraBridgeDecks) !== null) return false
  for (const b of extraPlatformDecks) {
    if (Math.hypot(x - b.x, z - b.z) <= b.radius) return false
  }
  return getTerrainHeight(x, z) < WATER_LEVEL - 0.1
}

/** Exact walkable surface elevation (checks bridges & floating project barges first, then cliffs, then water). */
export function getWalkSurfaceHeight(x: number, z: number): number {
  let y = Math.max(getTerrainHeight(x, z), WATER_LEVEL)
  const bridgeY = getBridgeDeckHeight(x, z, extraBridgeDecks)
  if (bridgeY !== null && bridgeY > y) {
    y = bridgeY
  }
  for (const b of extraPlatformDecks) {
    if (Math.hypot(x - b.x, z - b.z) <= b.radius && b.y > y) {
      y = b.y
    }
  }
  return y
}
