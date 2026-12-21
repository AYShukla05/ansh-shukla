import { UNFOLD_FAR_DIST, UNFOLD_NEAR_DIST } from './islandConfig'

/** Computes smooth target unfold ratio [0..1] based on player proximity.
 *  When overrideOpen is true (e.g. photo mode or tour overview), everything opens cleanly. */
export function computeUnfoldTarget(
  distToPlayer: number,
  nearDist = UNFOLD_NEAR_DIST,
  farDist = UNFOLD_FAR_DIST,
  overrideOpen = false,
  minRest = 0.14,
): number {
  if (overrideOpen) return 1
  if (distToPlayer <= nearDist) return 1
  if (distToPlayer >= farDist) return minRest
  const t = 1 - (distToPlayer - nearDist) / (farDist - nearDist)
  // Smooth ease-out cubic so structures blossom crisply as you approach
  const eased = 1 - Math.pow(1 - t, 2.4)
  return minRest + (1 - minRest) * eased
}

/** Deterministic PRNG for procedural foliage placement */
export function seededHash(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123
  return x - Math.floor(x)
}

/** Returns a smooth [0..1] ramp over sub-range [start..end] of an unfold progress. */
export function subUnfold(progress: number, start: number, end: number): number {
  const t = Math.max(0, Math.min(1, (progress - start) / Math.max(0.001, end - start)))
  return t * t * (3 - 2 * t)
}
