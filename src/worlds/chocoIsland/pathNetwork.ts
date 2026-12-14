import { CatmullRomCurve3, Vector3 } from 'three'
import { SPAWN_POINT, SPAWN_YAW } from './islandConfig'
import { getDistrict, getAmbientLandmark } from './districtLayout'
import { getRiverChannelInfo } from './riverPath'

// Cookie / graham-cracker paths: ONE closed LOOP ringing the island's rim past
// all eight stops, plus one SHORT spur off the nearest loop point to each. The
// loop runs roughly N–S just west of the east-shore Station, so the traveller
// spawns FACING the isle with the trail at their feet. Counter-clockwise from
// there: N up the east side past the Academy -> NW past the Beanstalk -> SW
// arcing OUTSIDE the mountain's SW toe -> CROSS #1 near the plunge outflow
// (~z 18) -> the Candy Castle at the mountain's SW toe -> S down the west
// meadow past the Workshop and the Village -> curve E along the south -> CROSS
// #2 in the river's lower reach (~z -138) -> the Harbour -> NE past the
// Windmill hill -> back to the Station. Two crossings ~155 apart, each with a
// short straight landing run so the cookie deck and the auto-placed bridge
// stay collinear.

function hashMeander(x: number, z: number, seed: number): number {
  const n = Math.sin(x * 61.7 + z * 149.3 + seed * 23.1) * 39821.174
  return (n - Math.floor(n)) * 2 - 1
}

/** Inserts one offset midpoint between each consecutive waypoint pair so
 * CatmullRomCurve3 actually bends between them. The offset is clamped to a
 * fraction of the midpoint's real distance-to-riverbank, so a meander can
 * never wander a path segment into an unintended river crossing. */
function meander(points: [number, number][], amplitude: number, seed: number): [number, number][] {
  const out: [number, number][] = [points[0]]
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, z0] = points[i]
    const [x1, z1] = points[i + 1]
    const dx = x1 - x0
    const dz = z1 - z0
    const len = Math.hypot(dx, dz)
    if (len > 1) {
      const mxp = (x0 + x1) / 2
      const mzp = (z0 + z1) / 2
      const px = -dz / len
      const pz = dx / len
      const river = getRiverChannelInfo(mxp, mzp)
      const safeAmp = Math.min(amplitude, Math.max(0, river.distance - river.halfWidth) * 0.5)
      const offset = hashMeander(mxp, mzp, seed) * safeAmp
      out.push([mxp + px * offset, mzp + pz * offset])
    }
    out.push(points[i + 1])
  }
  return out
}

// The loop, counter-clockwise from the Arrival Station. Waypoints stay inside
// the coast, ARC OUTSIDE the Source Mountain's SE toe (never on its slope), and
// only enter the river's x-range at the two designated crossings (~z 15 and
// ~z -150) — never the steep cascade base pool.
// The trail meets the Station at a forecourt a few steps STRAIGHT AHEAD of the
// spawn point (the traveller faces into the isle; the station is behind them).
// `FC_LZ` is that distance along SPAWN_YAW, in the station's local frame.
const FC_LZ = 12
const STATION_FORECOURT: [number, number] = [
  SPAWN_POINT[0] + FC_LZ * Math.sin(SPAWN_YAW),
  SPAWN_POINT[1] + FC_LZ * Math.cos(SPAWN_YAW),
]

const LOOP_POINTS: [number, number][] = [
  STATION_FORECOURT, // a few steps W of spawn; the loop runs ~N–S past here
  [150, 18], // NW off the forecourt, up the east side
  [155, 55],
  [165, 92], // fork point for the Cupcake Academy (loop passes just S)
  [128, 108],
  [85, 110],
  [65, 100], // the Toffee Beanstalk (loop passes; spur trims short)
  [42, 78], // arcing SW, staying OUTSIDE the mountain's SW toe
  [24, 46],
  [12, 24], // dropping toward river crossing #1
  // --- river crossing #1: STRAIGHT landing run each side (deck ∥ bridge) ---
  [2, 18], // straight approach (E bank)
  [-12, 18], // enter crossing #1  (river ~x -30 here, halfWidth ~15)
  [-48, 18], // exit crossing #1
  [-62, 17], // straight departure (W bank)
  [-84, 26], // toward the Castle at the mountain's SW toe
  [-100, 30], // the Candy Castle (loop passes; spur trims short)
  [-102, 0], // S down the open west side
  [-100, -70], // the Toffee Tinker's Workshop (loop passes; spur trims short)
  [-112, -100],
  [-130, -128], // fork point for the Gingerbread Village (loop passes just NE)
  [-140, -138], // the Village (loop passes; spur trims short)
  [-118, -148], // curving E along the south
  [-88, -150],
  [-58, -146],
  // --- river crossing #2: same straight-landing treatment ---
  [-36, -142], // straight approach (W bank)
  [-22, -140], // enter crossing #2  (river ~x -8 here)
  [14, -138], // exit crossing #2  (E bank)
  [28, -136], // straight departure
  [52, -152],
  [78, -158], // fork point for the Project Harbour (loop passes just N)
  [106, -148],
  [130, -126],
  [150, -102], // fork point for the Candy Windmill (loop passes just S of the hill)
  [155, -80], // the Candy Windmill (loop passes; spur trims short)
  [152, -50],
  [158, -32], // back N up the east side to the station forecourt
]

export const mainPathCurve = new CatmullRomCurve3(
  // Gentle meander only — a big ±9u wobble on every midpoint read as a sloppy,
  // wandering path; ±3.5u keeps it organic without looking mis-drawn.
  meander(LOOP_POINTS, 3.5, 11).map(([x, z]) => new Vector3(x, 0, z)),
  true, // closed loop
  'catmullrom',
  0.4,
)

// One short spur off the nearest loop waypoint toward each landmark's ENTRANCE
// apron. `stopShort` (below) trims each so the deck stops at the forecourt, not
// under the structure. Castle + Academy are routed from a farther loop point
// aimed at the actual entrance side, because the loop passes right through
// their (large) platform footprints and a spur to their centre had nowhere to
// go.
const SPUR_VILLAGE: [number, number][] = [[-130, -128], getDistrict('about')!.position]
const SPUR_WORKSHOP: [number, number][] = [[-100, -70], [-92, -82]]
// The harbour's "door" is its LANDWARD entry under the PROJECTS gateway (the
// seaward side is the open mouth); the spur stops on the quay apron there.
const SPUR_HARBOUR: [number, number][] = [[78, -158], [80, -156], [80, -155]]
const SPUR_BEANSTALK: [number, number][] = [[65, 100], [58, 90]]
const SPUR_ACADEMY: [number, number][] = [[165, 92], [172, 104]] // up to the cupcake's south steps
const SPUR_CASTLE: [number, number][] = [[-100, 30], [-94, 18]] // out to the castle's SE-facing forecourt
const SPUR_WINDMILL: [number, number][] = [getAmbientLandmark('windmill')!.position, [148, -90]]

/** `stopShort` trims the last segment back by that many world units so the
 * spur ENDS at the landmark's forecourt / entrance apron rather than running
 * into (and under) the structure's raised platform. */
function buildPathCurve(
  points: [number, number][],
  seed: number,
  stopShort = 0,
): { curve: CatmullRomCurve3; samples: Vector3[] } {
  let pts = points
  if (stopShort > 0 && points.length >= 2) {
    const [ax, az] = points[points.length - 2]
    const [bx, bz] = points[points.length - 1]
    const len = Math.hypot(bx - ax, bz - az) || 1
    // keep at least 5u of the final segment so the spur never collapses
    const t = Math.min(1, Math.max(5 / len, (len - stopShort) / len))
    pts = [...points.slice(0, -1), [ax + (bx - ax) * t, az + (bz - az) * t]]
  }
  const curve = new CatmullRomCurve3(
    meander(pts, 2.5, seed).map(([x, z]) => new Vector3(x, 0, z)),
    false,
    'catmullrom',
    0.4,
  )
  return { curve, samples: curve.getSpacedPoints(60) }
}

export const allPathCurves = [
  // `samples` feeds getPathDistance (segment-distance, so this only needs to be
  // dense enough to track the curvature); PathRibbon re-samples the curve
  // itself for the deck geometry.
  { curve: mainPathCurve, samples: mainPathCurve.getSpacedPoints(320) },
  buildPathCurve(SPUR_VILLAGE, 201, 18),
  buildPathCurve(SPUR_WORKSHOP, 302, 14),
  buildPathCurve(SPUR_BEANSTALK, 403, 10),
  buildPathCurve(SPUR_ACADEMY, 504), // endpoint already at the steps
  buildPathCurve(SPUR_CASTLE, 605), // endpoint already at the forecourt
  buildPathCurve(SPUR_HARBOUR, 706), // already ends on the quay apron
  buildPathCurve(SPUR_WINDMILL, 807, 12),
]

export const PATH_HALF_WIDTH = 6

/** Perpendicular distance from (x,z) to the path polylines — measured to the
 * nearest SEGMENT, not the nearest sample vertex. Nearest-vertex distance
 * overestimates on the diagonal between samples, which let scatter props creep
 * right up to (and visually onto) the deck on curves. */
export function getPathDistance(x: number, z: number): number {
  let best = Infinity
  for (const { samples } of allPathCurves) {
    for (let i = 0; i < samples.length - 1; i++) {
      const a = samples[i]
      const b = samples[i + 1]
      const ex = b.x - a.x
      const ez = b.z - a.z
      const len2 = ex * ex + ez * ez || 1
      let t = ((x - a.x) * ex + (z - a.z) * ez) / len2
      t = t < 0 ? 0 : t > 1 ? 1 : t
      const dx = x - (a.x + ex * t)
      const dz = z - (a.z + ez * t)
      const d = dx * dx + dz * dz
      if (d < best) best = d
    }
  }
  return Math.sqrt(best)
}

export function getPathPointAt(t: number): Vector3 {
  return mainPathCurve.getPointAt(Math.min(1, Math.max(0, t)))
}
