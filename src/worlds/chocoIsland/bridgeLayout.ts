import { Vector2 } from 'three'
import { allPathCurves } from './pathNetwork'
import { getRiverChannelInfo } from './riverPath'

// Auto-placed bridges: scan every path curve for where it crosses the
// chocolate river, and emit an arched deck spec there aligned to the path's
// heading. The bridge is a segment OF the path — terrainHeight.ts ramps the
// trail/ground up to the deck ends (getBridgeApproachHeight) so you walk the
// path straight onto the bridge, and Character.tsx rides getBridgeHeightAt()
// over the span (full height, not swimming).
//
// NOTE: this module must NOT import terrainHeight (terrainHeight imports it).
// The deck height is derived from the river surface + a fixed clearance, and
// the terrain conforms to the deck — not the other way around.

export interface BridgeSpec {
  x: number
  z: number
  /** deck heading (radians), = the crossing path's tangent */
  yaw: number
  /** total deck length: the water span plus embankment overlap at both ends */
  length: number
  width: number
  /** river half-width at the crossing (wetted span = 2·halfW) */
  halfW: number
  /** deck-top Y at the ends, level with the embankment the path ramps up to */
  deckY: number
  /** how far the arched deck crown rises above deckY at mid-span */
  rise: number
}

/** Clearance of the deck ends above the river surface — the path ramps up to
 * this on each bank, and the deck arches higher still over the water. */
const DECK_CLEARANCE = 2.4

function buildBridges(): BridgeSpec[] {
  const raw: BridgeSpec[] = []
  for (const { curve } of allPathCurves) {
    const pts = curve.getSpacedPoints(220)
    let i = 1
    while (i < pts.length) {
      const prev = getRiverChannelInfo(pts[i - 1].x, pts[i - 1].z)
      const cur = getRiverChannelInfo(pts[i].x, pts[i].z)
      if (!(prev.distance >= prev.halfWidth && cur.distance < cur.halfWidth)) {
        i++
        continue
      }
      // Entered the wetted channel at ~pts[i]; walk forward to where the path
      // leaves it again, so the crossing centre is the MIDDLE of the water
      // span and the heading is the path's own chord across it.
      let j = i
      while (j < pts.length) {
        const r = getRiverChannelInfo(pts[j].x, pts[j].z)
        if (r.distance >= r.halfWidth) break
        j++
      }
      // Centre the bridge on the PATH CURVE itself at the crossing midpoint,
      // and take its heading from the path's local tangent there (averaged over
      // a few samples) — not the enter->exit chord. The path keeps curving past
      // the wetted edge, so a chord-derived yaw left the straight bridge deck
      // kinked away from the cookie deck at the abutment.
      const midIdx = Math.min(Math.floor((i + j) / 2), pts.length - 1)
      const mid = pts[midIdx]
      const ta = pts[Math.max(0, midIdx - 3)]
      const tb = pts[Math.min(pts.length - 1, midIdx + 3)]
      const mx = mid.x
      const mz = mid.z
      const info = getRiverChannelInfo(mx, mz)
      const yaw = Math.atan2(tb.x - ta.x, tb.z - ta.z)

      const halfW = info.halfWidth
      raw.push({
        x: mx,
        z: mz,
        yaw,
        length: halfW * 2 + 30,
        width: 9,
        halfW,
        deckY: info.surfaceY + DECK_CLEARANCE,
        rise: Math.max(2.6, Math.min(5, halfW * 0.34 + 1.4)),
      })
      i = j + 1
    }
  }
  // De-dupe crossings that are basically the same spot. Wider than the water
  // is — a meandered path can wobble in and out of the wetted channel more
  // than once right around one real crossing (especially on the closed
  // perimeter loop), which used to leave a SECOND bridge + its own approach
  // embankment a few units downstream, punching the ground up through the
  // river there and breaking it visually. All of this world's real crossings
  // are deliberately spaced 60+ apart, so a 50u merge radius only ever
  // collapses spurious double-detections, never two intended bridges.
  const merged: BridgeSpec[] = []
  for (const b of raw) {
    if (merged.some((m) => new Vector2(m.x - b.x, m.z - b.z).length() < 50)) continue
    merged.push(b)
  }
  return merged
}

export const bridges: BridgeSpec[] = buildBridges()

/** Local (along, across) of (x,z) in a bridge's deck frame. */
function localFrame(b: BridgeSpec, x: number, z: number): { along: number; across: number } {
  const dx = x - b.x
  const dz = z - b.z
  const s = Math.sin(b.yaw)
  const c = Math.cos(b.yaw)
  return { along: dx * s + dz * c, across: dx * c - dz * s }
}

/** Deck-top Y if (x,z) is on a bridge span, else null — follows the arched
 * profile so the walker rides up and over the hump. */
export function getBridgeHeightAt(x: number, z: number): number | null {
  for (const b of bridges) {
    const { along, across } = localFrame(b, x, z)
    // stop a few units short of the visible deck ends so the walker steps
    // off onto the embankment rather than off the tip of the deck
    if (Math.abs(along) < b.length / 2 - 3 && Math.abs(across) < b.width / 2 + 1.5) {
      const arch = Math.cos((along / b.length) * Math.PI) // 1 at centre → 0 at the ends
      return b.deckY + b.rise * Math.max(0, arch)
    }
  }
  return null
}

/** How strongly, and toward what height, the ground at (x,z) should be pulled
 * to form the bridge's approach embankment — so the trail rises to meet the
 * deck instead of diving into the channel beside it. Returns `{ y, weight }`
 * (weight 0 = leave terrain alone, 1 = force to `y`), or null if not near a
 * bridge approach. terrainHeight.ts applies this AFTER the river carve. */
export function getBridgeApproach(x: number, z: number): { y: number; weight: number } | null {
  let best: { y: number; weight: number } | null = null
  const APPROACH = 16
  for (const b of bridges) {
    const { along, across } = localFrame(b, x, z)
    const a = Math.abs(along)
    const inner = b.halfW + 6 // embankment starts just outside the wetted edge
    const deckEnd = b.length / 2 - 3
    const outer = b.length / 2 + APPROACH
    if (a < inner || a > outer || Math.abs(across) > b.width / 2 + 7) continue
    // 1 from the embankment start through the deck end, easing to 0 by `outer`
    let w = a <= deckEnd ? 1 : 1 - smooth((a - deckEnd) / (outer - deckEnd))
    // hold full width across the deck, then fade out sideways
    w *= 1 - smooth((Math.abs(across) - (b.width / 2 + 1)) / 6)
    if (!best || w > best.weight) best = { y: b.deckY, weight: w }
  }
  return best
}

function smooth(t: number): number {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}
