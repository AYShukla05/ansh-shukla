import { LAGOON_CENTER, LAGOON_RX, LAGOON_RZ } from './islandConfig'
import { fbm2D, smoothstepEdges } from './noise'

// Defines the slick frozen ice zones on Ice Island where the penguin
// automatically drops onto its belly for fast momentum-based sliding.

const [LX, LZ] = LAGOON_CENTER

/** Normalized distance (< 1 means inside the central Frozen Lagoon). */
export function lagoonDistanceFactor(x: number, z: number): number {
  const dx = x - LX
  const dz = z - LZ
  const angle = Math.atan2(dz, dx)
  const wobble = 1 + 0.14 * Math.sin(angle * 3 + 0.6) + fbm2D(Math.cos(angle) * 1.4, Math.sin(angle) * 1.4, 3) * 0.12
  return Math.hypot(dx / (LAGOON_RX * wobble), dz / (LAGOON_RZ * wobble))
}

/** 1 on the frozen lagoon ice sheet, fading smoothly to 0 at the snowy shore. */
export function getLagoonMask(x: number, z: number): number {
  const d = lagoonDistanceFactor(x, z)
  return 1 - smoothstepEdges(0.84, 1.04, d)
}

// A secondary curved ice chute leading down from the Alpine Timber Chalet
// (experience landmark at [58, 86]) straight into the northeastern lagoon edge.
const CHUTE_POINTS: [number, number][] = [
  [54, 72],
  [44, 48],
  [30, 26],
  [18, 8],
]

// High-speed Glacier Express Chute dropping down the west flank from the
// Southern Alps Summit terrace straight onto the Frozen Lagoon ice sheet.
export const SUMMIT_CHUTE_POINTS: [number, number][] = [
  [-31, 113],
  [-38, 88],
  [-36, 58],
  [-29, 32],
  [-18, 12],
]

function closestPolylinePoint(
  x: number,
  z: number,
  points: [number, number][],
): { dist: number; progress: number } {
  let minD = Infinity
  let bestProg = 0
  const segCount = points.length - 1
  for (let i = 0; i < segCount; i++) {
    const [ax, az] = points[i]
    const [bx, bz] = points[i + 1]
    const vx = bx - ax
    const vz = bz - az
    const lenSq = vx * vx + vz * vz
    const t = Math.min(1, Math.max(0, ((x - ax) * vx + (z - az) * vz) / lenSq))
    const px = ax + vx * t
    const pz = az + vz * t
    const d = Math.hypot(x - px, z - pz)
    if (d < minD) {
      minD = d
      bestProg = (i + t) / segCount
    }
  }
  return { dist: minD, progress: bestProg }
}

export function getIceChuteDistance(x: number, z: number): number {
  return closestPolylinePoint(x, z, CHUTE_POINTS).dist
}

export function getSummitChuteProgress(x: number, z: number): { dist: number; progress: number } {
  return closestPolylinePoint(x, z, SUMMIT_CHUTE_POINTS)
}

export function getSummitChuteMask(x: number, z: number): number {
  const { dist } = getSummitChuteProgress(x, z)
  return 1 - smoothstepEdges(4.2, 8.2, dist)
}

/** Returns 0..1 ice slickness at (x, z) for belly-slide physics & terrain shading. */
export function getIceFactor(x: number, z: number): number {
  const lagoon = getLagoonMask(x, z)
  const chuteD = getIceChuteDistance(x, z)
  const chute = 1 - smoothstepEdges(5.5, 9.5, chuteD)
  const glacierChute = getSummitChuteMask(x, z)
  return Math.max(lagoon, chute, glacierChute)
}

export function isOnIce(x: number, z: number): boolean {
  return getIceFactor(x, z) > 0.45
}
