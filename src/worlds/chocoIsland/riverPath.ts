import { CatmullRomCurve3, Vector3 } from 'three'
import { MOUNTAIN_CENTER, MOUNTAIN_PEAK_HEIGHT } from './islandConfig'

// One curve for the whole waterway — the chocolate cascade down the mountain
// face AND the winding river it becomes, out to a sea delta. Modelling it as
// one continuous curve keeps terrain-carving, the water mesh and bridge
// placement reading from one source of truth with no seam to sync.

const [mx, mz] = MOUNTAIN_CENTER
const P = MOUNTAIN_PEAK_HEIGHT

const CONTROL_POINTS = [
  new Vector3(mx + 3, P * 0.92, mz - 12), // source, just below the summit cap
  new Vector3(mx + 7, P * 0.68, mz - 32), // shelf 1
  new Vector3(mx + 12, P * 0.44, mz - 54), // shelf 2
  new Vector3(mx + 18, P * 0.19, mz - 80), // shelf 3
  new Vector3(mx + 26, 2.2, mz - 112), // base plunge pool ≈ [-32, 38]
  // Meadow — a genuinely organic meander with uneven swings, curving south to
  // a delta that fans into the sea past the south-west coast. The surface Y
  // now sits ~1–2 BELOW meadow grade (~1.4) so the river reads as running IN
  // a carved channel — terrainHeight cuts the bed below this line and leaves
  // the natural meadow proud as the containing bank — easing to sea level by
  // the mouth so the delta meets the ocean cleanly.
  new Vector3(-30, 1.5, 14),
  new Vector3(-46, 1.35, -20), // west
  new Vector3(-14, 1.1, -58), // east (big swing)
  new Vector3(-40, 0.7, -108), // west
  new Vector3(-6, 0.2, -150), // east
  new Vector3(-38, 0.0, -206), // west
  // The narrow spawn peninsula (coastFactor) now juts due south, so a
  // straight-south river would end ON that finger. Curve the delta SW into
  // the bay west of the peninsula's base instead. Re-probed against the real
  // landMask: the true coast on this SW bearing is ~z -266..-274 (x -140..
  // -160) — the surface stays at/above sea level until there, then drops.
  new Vector3(-72, 0.1, -232),
  new Vector3(-108, 0.0, -250), // still inland — hold at sea level
  new Vector3(-140, -0.4, -266), // the coast edge — just dipping under
  new Vector3(-176, -3.5, -284), // past the coastline — the delta drops into the sea
  new Vector3(-206, -6.0, -298), // mouth — well out to sea
]

export const riverCurve = new CatmullRomCurve3(CONTROL_POINTS, false, 'catmullrom', 0.4)

/** The four cascade-shelf landing points (source excluded, base pool included). */
export const SHELF_LANDINGS: [number, number, number][] = CONTROL_POINTS.slice(1, 5).map((p) => [p.x, p.y, p.z])

/** Arc-length parametrised (0 = cascade source, 1 = river mouth). */
export function getRiverPointAt(t: number): Vector3 {
  return riverCurve.getPointAt(Math.min(1, Math.max(0, t)))
}

/** Roughly where the last shelf drop finishes and the river proper begins. */
export const WATERFALL_T_END = 0.22

// Width: the cascade is a broad glossy chocolate flow that foams white on
// each shelf, then necks into the river which fans into a sea delta.
const WIDTH_KEYFRAMES: [number, number][] = [
  // A SMOOTH swell — gently widening down the cake face, widest at the base
  // plunge, then necking into the river. No per-shelf in/out sawtooth (that
  // was making the falls silhouette zig-zag).
  [0, 26], // pour over the summit lip
  [0.06, 36], // fan across the upper face
  [0.14, 40],
  [0.22, 44], // base plunge pool — widest
  [0.28, 30], // neck into the river
  [0.45, 28],
  [0.68, 29],
  [0.85, 30],
  [1, 32], // delta
]

export function getRiverWidthAt(t: number): number {
  const c = Math.min(1, Math.max(0, t))
  for (let i = 0; i < WIDTH_KEYFRAMES.length - 1; i++) {
    const [t0, w0] = WIDTH_KEYFRAMES[i]
    const [t1, w1] = WIDTH_KEYFRAMES[i + 1]
    if (c >= t0 && c <= t1) {
      const f = t1 === t0 ? 0 : (c - t0) / (t1 - t0)
      return w0 + (w1 - w0) * f
    }
  }
  return WIDTH_KEYFRAMES[WIDTH_KEYFRAMES.length - 1][1]
}

const CHANNEL_SAMPLES = 400
const samplePoints = riverCurve.getSpacedPoints(CHANNEL_SAMPLES)

export interface RiverChannelInfo {
  /** Straight-line XZ distance from (x,z) to the nearest point on the curve. */
  distance: number
  /** Arc-length parameter (0..1) of that nearest point. */
  t: number
  halfWidth: number
  /** The river surface's own Y at that nearest point. */
  surfaceY: number
}

/** Brute-force nearest-sample lookup — cheap enough to call per frame. */
export function getRiverChannelInfo(x: number, z: number): RiverChannelInfo {
  let bestDistSq = Infinity
  let bestIndex = 0
  for (let i = 0; i <= CHANNEL_SAMPLES; i++) {
    const p = samplePoints[i]
    const dx = x - p.x
    const dz = z - p.z
    const distSq = dx * dx + dz * dz
    if (distSq < bestDistSq) {
      bestDistSq = distSq
      bestIndex = i
    }
  }
  const t = bestIndex / CHANNEL_SAMPLES
  const point = samplePoints[bestIndex]
  return {
    distance: Math.sqrt(bestDistSq),
    t,
    halfWidth: getRiverWidthAt(t) / 2,
    surfaceY: point.y,
  }
}
