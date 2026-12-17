import { CatmullRomCurve3, Vector3 } from 'three'
import { MOUNTAIN_CENTER } from './islandConfig'
import { getTerrainHeight } from './terrainHeight'

export interface MountainTrailSample {
  x: number
  y: number
  z: number
  yaw: number
  pitch: number
  terrainY: number
  dist: number
}

export interface SummitOverlook {
  x: number
  y: number
  z: number
  radius: number
  entryAngle: number
  viewYaw: number
}

export interface MidTrailBalcony {
  id: string
  sampleIndex: number
  fraction: number
  x: number
  y: number
  z: number
  radius: number
  outAngle: number
  tierLabel: string
  elevationM: number
}

export interface SummitSkywalk {
  angle: number
  startX: number
  startZ: number
  endX: number
  endZ: number
  midX: number
  midZ: number
  length: number
  halfWidth: number
  y: number
}

export interface SummitStationPoint {
  x: number
  y: number
  z: number
  angle: number
}

export interface SummitStations {
  slideEntry: SummitStationPoint
  telescope: SummitStationPoint
  postcardSpot: SummitStationPoint
  wishBell: SummitStationPoint
  bench: SummitStationPoint
  sign: SummitStationPoint
}

const [MX, MZ] = MOUNTAIN_CENTER

export const MOUNTAIN_TRAIL_HALF_WIDTH = 4.2
const OVERLOOK_RADIUS = 9.8
const SAMPLE_COUNT = 220
const MAX_GRADE = 0.44
const BOUND_RADIUS = 148
export const SLIDE_DURATION = 4.6

// Smooth Catmull-Rom knots in polar coordinates [angleRad, radius] around
// MOUNTAIN_CENTER. Sweeps counterclockwise from the SE meadow near Toffee
// Beanstalk around the back (N/W) of Cake Mountain, finishing at the panoramic
// SW Cherry Summit overlook looking past the chocolate cascade across the island.
const KNOTS: readonly [number, number][] = [
  [-0.22, 118],
  [0.68, 102],
  [1.58, 89],
  [2.56, 67],
  [3.08, 33],
  [3.5, 28.2],
  [3.9, 30.8],
]

function evalPolarSpline(t: number): { a: number; r: number } {
  const n = KNOTS.length - 1
  const s = Math.max(0, Math.min(n - 1e-9, t * n))
  const i = Math.floor(s)
  const u = s - i
  const p0 = KNOTS[Math.max(0, i - 1)]
  const p1 = KNOTS[i]
  const p2 = KNOTS[i + 1]
  const p3 = KNOTS[Math.min(n, i + 2)]
  const cr = (a: number, b: number, c: number, d: number) =>
    0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u)
  return {
    a: cr(p0[0], p1[0], p2[0], p3[0]),
    r: cr(p0[1], p1[1], p2[1], p3[1]),
  }
}

function buildTrail() {
  const rawX = new Float64Array(SAMPLE_COUNT)
  const rawZ = new Float64Array(SAMPLE_COUNT)
  const terrY = new Float64Array(SAMPLE_COUNT)
  const arcD = new Float64Array(SAMPLE_COUNT)
  const deckY = new Float64Array(SAMPLE_COUNT)

  const summitTerrainY = getTerrainHeight(MX, MZ)
  const overlookTargetY = summitTerrainY - 0.8

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const t = i / (SAMPLE_COUNT - 1)
    const { a, r } = evalPolarSpline(t)
    const x = MX + Math.cos(a) * r
    const z = MZ + Math.sin(a) * r
    rawX[i] = x
    rawZ[i] = z
    terrY[i] = getTerrainHeight(x, z)
    arcD[i] = i === 0 ? 0 : arcD[i - 1] + Math.hypot(x - rawX[i - 1], z - rawZ[i - 1])
  }

  const startY = terrY[0] + 0.04
  const totalLen = arcD[SAMPLE_COUNT - 1] || 1

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const frac = arcD[i] / totalLen
    const ramp = frac * frac * (3 - 2 * frac)
    const clearance = Math.min(1, frac / 0.055) * 0.95 + 0.04
    const guideY = startY + (overlookTargetY - startY) * (0.18 * frac + 0.82 * ramp)
    deckY[i] = Math.max(terrY[i] + clearance, guideY)
  }

  const endY = Math.max(overlookTargetY, deckY[SAMPLE_COUNT - 1], terrY[SAMPLE_COUNT - 1] + 2.0)
  for (let i = SAMPLE_COUNT - 5; i < SAMPLE_COUNT; i++) {
    deckY[i] = endY
  }

  for (let i = SAMPLE_COUNT - 1; i >= 1; i--) {
    const ds = arcD[i] - arcD[i - 1]
    const minPrev = deckY[i] - MAX_GRADE * ds
    if (deckY[i - 1] < minPrev) deckY[i - 1] = minPrev
  }

  for (let i = 1; i < SAMPLE_COUNT - 4; i++) {
    if (deckY[i] < deckY[i - 1]) deckY[i] = deckY[i - 1]
  }
  const tmp = new Float64Array(SAMPLE_COUNT)
  for (let pass = 0; pass < 4; pass++) {
    tmp.set(deckY)
    for (let i = 2; i < SAMPLE_COUNT - 5; i++) {
      const avg = (tmp[i - 2] + tmp[i - 1] * 2 + tmp[i] * 3 + tmp[i + 1] * 2 + tmp[i + 2]) / 9
      const frac = arcD[i] / totalLen
      const clearance = Math.min(1, frac / 0.055) * 0.85 + 0.04
      deckY[i] = Math.max(avg, terrY[i] + clearance)
    }
  }
  for (let i = 0; i < 6; i++) {
    const blend = i / 6
    const s = blend * blend * (3 - 2 * blend)
    deckY[i] = Math.max(terrY[i] + 0.02, startY * (1 - s) + deckY[i] * s)
  }
  for (let i = SAMPLE_COUNT - 5; i < SAMPLE_COUNT; i++) {
    deckY[i] = endY
  }

  const samples: MountainTrailSample[] = new Array(SAMPLE_COUNT)
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const i0 = Math.max(0, i - 1)
    const i1 = Math.min(SAMPLE_COUNT - 1, i + 1)
    const dx = rawX[i1] - rawX[i0]
    const dy = deckY[i1] - deckY[i0]
    const dz = rawZ[i1] - rawZ[i0]
    const horiz = Math.hypot(dx, dz) || 1
    samples[i] = {
      x: rawX[i],
      y: deckY[i],
      z: rawZ[i],
      yaw: Math.atan2(dx, dz),
      pitch: Math.atan2(dy, horiz),
      terrainY: terrY[i],
      dist: arcD[i],
    }
  }

  const last = samples[SAMPLE_COUNT - 1]
  const prev = samples[SAMPLE_COUNT - 5]
  const overlook: SummitOverlook = {
    x: last.x,
    y: last.y,
    z: last.z,
    radius: OVERLOOK_RADIUS,
    entryAngle: Math.atan2(prev.z - last.z, prev.x - last.x),
    viewYaw: Math.atan2(-last.x, -last.z),
  }

  // Three outward pull-out scenic balconies along the climb for pacing & vistas
  const balconySpecs: ReadonlyArray<{ id: string; frac: number; tier: string }> = [
    { id: 'balcony-1', frac: 0.35, tier: 'TIER 2' },
    { id: 'balcony-2', frac: 0.52, tier: 'TIER 3' },
    { id: 'balcony-3', frac: 0.68, tier: 'TIER 4' },
  ]
  const balconies: MidTrailBalcony[] = balconySpecs.map((spec) => {
    const idx = Math.round(spec.frac * (SAMPLE_COUNT - 1))
    const s = samples[idx]
    const rx = Math.cos(s.yaw)
    const rz = -Math.sin(s.yaw)
    const offset = MOUNTAIN_TRAIL_HALF_WIDTH + 0.95
    const bx = s.x + rx * offset
    const bz = s.z + rz * offset
    const elev = Math.max(10, Math.round(s.y))
    return {
      id: spec.id,
      sampleIndex: idx,
      fraction: spec.frac,
      x: bx,
      y: s.y,
      z: bz,
      radius: 5.5,
      outAngle: Math.atan2(rz, rx),
      tierLabel: `${spec.tier} · ${elev}M`,
      elevationM: elev,
    }
  })

  // Cantilevered translucent sugar-glass skywalk jutting straight toward the island panorama
  const skyAngle = -0.96
  const skyCos = Math.cos(skyAngle)
  const skySin = Math.sin(skyAngle)
  const skyLen = 11.4
  const skyHalfW = 2.05
  const skyStartR = overlook.radius - 0.35
  overlook.viewYaw = Math.atan2(skyCos, skySin)
  const skywalk: SummitSkywalk = {
    angle: skyAngle,
    startX: overlook.x + skyCos * skyStartR,
    startZ: overlook.z + skySin * skyStartR,
    endX: overlook.x + skyCos * (skyStartR + skyLen),
    endZ: overlook.z + skySin * (skyStartR + skyLen),
    midX: overlook.x + skyCos * (skyStartR + skyLen * 0.5),
    midZ: overlook.z + skySin * (skyStartR + skyLen * 0.5),
    length: skyLen,
    halfWidth: skyHalfW,
    y: overlook.y,
  }

  // Non-overlapping summit stations leaving the entire front panoramic half wide open
  const atDeck = (angle: number, r: number): SummitStationPoint => ({
    x: overlook.x + Math.cos(angle) * r,
    y: overlook.y,
    z: overlook.z + Math.sin(angle) * r,
    angle,
  })
  const slideAngle = skyAngle - 1.15
  const stations: SummitStations = {
    slideEntry: atDeck(slideAngle, overlook.radius - 1.25),
    telescope: atDeck(skyAngle + 0.56, overlook.radius - 1.8),
    postcardSpot: {
      x: overlook.x + skyCos * (skyStartR + skyLen - 1.95),
      y: overlook.y,
      z: overlook.z + skySin * (skyStartR + skyLen - 1.95),
      angle: skyAngle,
    },
    wishBell: atDeck(skyAngle + 1.16, overlook.radius - 2.55),
    bench: atDeck(overlook.entryAngle - 0.92, overlook.radius - 2.9),
    sign: atDeck(overlook.entryAngle + 0.82, overlook.radius - 1.45),
  }

  // Rainbow frosting slide sweeping smoothly down the open SW face onto the meadow
  // (well clear of the waterfall plunge pool [-32, 38], Candy Castle [-100, 30], and side-peaks).
  const sCos = Math.cos(slideAngle)
  const sSin = Math.sin(slideAngle)
  const launchX = overlook.x + sCos * (overlook.radius - 0.15)
  const launchZ = overlook.z + sSin * (overlook.radius - 0.15)
  const landX = -68
  const landZ = 58
  const landGroundY = getTerrainHeight(landX, landZ)

  const rawSlidePts: [number, number, number][] = [
    [launchX, overlook.y + 0.15, launchZ],
    [launchX + sCos * 9.5, overlook.y - 5.5, launchZ + sSin * 9.5],
    [-102, 76, 110],
    [-106, 48, 88],
    [-92, 24, 70],
    [-75, Math.max(8, landGroundY + 5.5), 61],
    [landX, landGroundY + 1.05, landZ],
  ]
  const slidePts = rawSlidePts.map(([px, py, pz], idx) => {
    if (idx === 0 || idx === rawSlidePts.length - 1) return new Vector3(px, py, pz)
    const minY = getTerrainHeight(px, pz) + (idx === 1 ? 2.2 : 4.2)
    return new Vector3(px, Math.max(py, minY), pz)
  })
  const slideCurve = new CatmullRomCurve3(slidePts, false, 'catmullrom', 0.45)

  return {
    samples,
    totalLen,
    overlook,
    balconies,
    skywalk,
    stations,
    slideCurve,
    slideLanding: { x: landX, y: landGroundY + 0.95, z: landZ },
  }
}

const built = buildTrail()

export const mountainTrailSamples: readonly MountainTrailSample[] = built.samples
export const MOUNTAIN_TRAIL_LENGTH: number = built.totalLen
export const SUMMIT_OVERLOOK: SummitOverlook = built.overlook
export const MID_BALCONIES: readonly MidTrailBalcony[] = built.balconies
export const SUMMIT_SKYWALK: SummitSkywalk = built.skywalk
export const SUMMIT_STATIONS: SummitStations = built.stations
export const SUMMIT_SLIDE_CURVE: CatmullRomCurve3 = built.slideCurve
export const SLIDE_LANDING: Readonly<{ x: number; y: number; z: number }> = built.slideLanding
export const TRAILHEAD_POINT: [number, number] = [built.samples[0].x, built.samples[0].z]
export const TRAILHEAD_YAW: number = built.samples[0].yaw

/** Lightweight polyline for rendering the spiral trail on the 2D minimap. */
export const mountainTrailMapPoints: readonly [number, number][] = built.samples
  .filter((_, i) => i % 4 === 0 || i === built.samples.length - 1)
  .map((s) => [s.x, s.z])

interface ClosestHit {
  distSq: number
  cx: number
  cy: number
  cz: number
  distAlong: number
}

const hitOut: ClosestHit = { distSq: Infinity, cx: 0, cy: 0, cz: 0, distAlong: 0 }

function findClosestOnPolyline(x: number, z: number): ClosestHit {
  let bestDistSq = Infinity
  let bestX = 0
  let bestY = 0
  let bestZ = 0
  let bestAlong = 0
  const samples = mountainTrailSamples
  const len = samples.length - 1
  for (let i = 0; i < len; i++) {
    const a = samples[i]
    const b = samples[i + 1]
    const abx = b.x - a.x
    const abz = b.z - a.z
    const abLenSq = abx * abx + abz * abz
    let u = abLenSq > 1e-8 ? ((x - a.x) * abx + (z - a.z) * abz) / abLenSq : 0
    if (u < 0) u = 0
    else if (u > 1) u = 1
    const cx = a.x + abx * u
    const cz = a.z + abz * u
    const dx = x - cx
    const dz = z - cz
    const dSq = dx * dx + dz * dz
    if (dSq < bestDistSq) {
      bestDistSq = dSq
      bestX = cx
      bestY = a.y + (b.y - a.y) * u
      bestZ = cz
      bestAlong = a.dist + (b.dist - a.dist) * u
    }
  }
  hitOut.distSq = bestDistSq
  hitOut.cx = bestX
  hitOut.cy = bestY
  hitOut.cz = bestZ
  hitOut.distAlong = bestAlong
  return hitOut
}

function inMountainBounds(x: number, z: number): boolean {
  const dx = x - MX
  const dz = z - MZ
  return dx * dx + dz * dz <= BOUND_RADIUS * BOUND_RADIUS
}

const SKY_COS = Math.cos(SUMMIT_SKYWALK.angle)
const SKY_SIN = Math.sin(SUMMIT_SKYWALK.angle)

function isOnSkywalk(x: number, z: number, margin = 0): boolean {
  const dx = x - SUMMIT_SKYWALK.startX
  const dz = z - SUMMIT_SKYWALK.startZ
  const along = dx * SKY_COS + dz * SKY_SIN
  const across = -dx * SKY_SIN + dz * SKY_COS
  return (
    along >= -0.6 &&
    along <= SUMMIT_SKYWALK.length - margin &&
    Math.abs(across) <= SUMMIT_SKYWALK.halfWidth - margin
  )
}

/** Returns 0..1 fraction along the mountain spiral trail closest to (x, z), or null if off-trail. */
export function getMountainTrailFractionAt(x: number, z: number): number | null {
  if (!inMountainBounds(x, z)) return null
  const hit = findClosestOnPolyline(x, z)
  if (hit.distSq <= (MOUNTAIN_TRAIL_HALF_WIDTH + 5) * (MOUNTAIN_TRAIL_HALF_WIDTH + 5)) {
    return Math.max(0, Math.min(1, hit.distAlong / MOUNTAIN_TRAIL_LENGTH))
  }
  return null
}

/** Returns the walkable boardwalk/balcony/overlook/skywalk elevation at (x, z), or null if off-trail. */
export function getMountainTrailHeightAt(x: number, z: number): number | null {
  if (!inMountainBounds(x, z)) return null
  const odx = x - SUMMIT_OVERLOOK.x
  const odz = z - SUMMIT_OVERLOOK.z
  if (odx * odx + odz * odz <= SUMMIT_OVERLOOK.radius * SUMMIT_OVERLOOK.radius) {
    return SUMMIT_OVERLOOK.y
  }
  if (isOnSkywalk(x, z, 0)) {
    return SUMMIT_SKYWALK.y
  }
  const hit = findClosestOnPolyline(x, z)
  const onTrail = hit.distSq <= MOUNTAIN_TRAIL_HALF_WIDTH * MOUNTAIN_TRAIL_HALF_WIDTH
  for (let i = 0; i < MID_BALCONIES.length; i++) {
    const b = MID_BALCONIES[i]
    const bdx = x - b.x
    const bdz = z - b.z
    const dSq = bdx * bdx + bdz * bdz
    if (dSq <= b.radius * b.radius) {
      if (onTrail) {
        // Dual-boundary blend: 0 on the balcony inner rim, 1 on the trail outer edge (no step on either side)
        const dInBalc = Math.max(0, b.radius - Math.sqrt(dSq))
        const dInTrail = Math.max(0, MOUNTAIN_TRAIL_HALF_WIDTH - Math.sqrt(hit.distSq))
        const raw = dInBalc + dInTrail > 1e-5 ? dInBalc / (dInBalc + dInTrail) : 1
        const blend = raw * raw * (3 - 2 * raw)
        return hit.cy + (b.y - hit.cy) * blend
      }
      return b.y
    }
  }
  if (onTrail) {
    return hit.cy
  }
  return null
}

/** Horizontal distance from (x, z) to the nearest point on the trail centerline,
 *  balconies, skywalk, or summit overlook rim. */
export function getMountainTrailDistance(x: number, z: number): number {
  if (!inMountainBounds(x, z)) return Infinity
  let best = Math.max(
    0,
    Math.hypot(x - SUMMIT_OVERLOOK.x, z - SUMMIT_OVERLOOK.z) -
      (SUMMIT_OVERLOOK.radius - MOUNTAIN_TRAIL_HALF_WIDTH),
  )
  const sdx = x - SUMMIT_SKYWALK.startX
  const sdz = z - SUMMIT_SKYWALK.startZ
  const along = Math.max(0, Math.min(SUMMIT_SKYWALK.length, sdx * SKY_COS + sdz * SKY_SIN))
  const scx = SUMMIT_SKYWALK.startX + SKY_COS * along
  const scz = SUMMIT_SKYWALK.startZ + SKY_SIN * along
  best = Math.min(best, Math.hypot(x - scx, z - scz))
  for (let i = 0; i < MID_BALCONIES.length; i++) {
    const b = MID_BALCONIES[i]
    const d = Math.max(0, Math.hypot(x - b.x, z - b.z) - (b.radius - 1.2))
    if (d < best) best = d
  }
  const hit = findClosestOnPolyline(x, z)
  return Math.min(best, Math.sqrt(hit.distSq))
}

const clampedOut = { x: 0, z: 0 }

/** Pulls an off-edge point smoothly back inside the boardwalk railing, balcony,
 *  skywalk spur, or summit overlook perimeter so the character slides cleanly. */
export function clampToMountainTrail(x: number, z: number, margin = 0.5): { x: number; z: number } {
  let bestExcess = Infinity
  let bestX = x
  let bestZ = z

  const considerCircle = (cx: number, cz: number, r: number) => {
    const dx = x - cx
    const dz = z - cz
    const dist = Math.hypot(dx, dz)
    const maxR = Math.max(0.5, r - margin)
    const excess = dist - maxR
    if (excess < bestExcess) {
      bestExcess = excess
      if (dist <= maxR || dist < 1e-6) {
        bestX = x
        bestZ = z
      } else {
        const s = maxR / dist
        bestX = cx + dx * s
        bestZ = cz + dz * s
      }
    }
  }

  considerCircle(SUMMIT_OVERLOOK.x, SUMMIT_OVERLOOK.z, SUMMIT_OVERLOOK.radius)
  for (let i = 0; i < MID_BALCONIES.length; i++) {
    const b = MID_BALCONIES[i]
    considerCircle(b.x, b.z, b.radius)
  }

  // Skywalk oriented rectangle
  {
    const dx = x - SUMMIT_SKYWALK.startX
    const dz = z - SUMMIT_SKYWALK.startZ
    const along = dx * SKY_COS + dz * SKY_SIN
    const across = -dx * SKY_SIN + dz * SKY_COS
    const minAlong = -0.6
    const maxAlong = SUMMIT_SKYWALK.length - margin
    const maxAcross = Math.max(0.4, SUMMIT_SKYWALK.halfWidth - margin)
    const cAlong = Math.max(minAlong, Math.min(maxAlong, along))
    const cAcross = Math.max(-maxAcross, Math.min(maxAcross, across))
    const dAlong = along - cAlong
    const dAcross = across - cAcross
    const excess = Math.hypot(dAlong, dAcross)
    if (excess === 0) {
      clampedOut.x = x
      clampedOut.z = z
      return clampedOut
    }
    if (excess < bestExcess) {
      bestExcess = excess
      bestX = SUMMIT_SKYWALK.startX + SKY_COS * cAlong - SKY_SIN * cAcross
      bestZ = SUMMIT_SKYWALK.startZ + SKY_SIN * cAlong + SKY_COS * cAcross
    }
  }

  const hit = findClosestOnPolyline(x, z)
  const pDist = Math.sqrt(hit.distSq)
  const maxPR = Math.max(0.5, MOUNTAIN_TRAIL_HALF_WIDTH - margin)
  const pExcess = pDist - maxPR
  if (pExcess < bestExcess) {
    if (pDist <= maxPR || pDist < 1e-6) {
      bestX = x
      bestZ = z
    } else {
      const s = maxPR / pDist
      bestX = hit.cx + (x - hit.cx) * s
      bestZ = hit.cz + (z - hit.cz) * s
    }
  }

  clampedOut.x = bestX
  clampedOut.z = bestZ
  return clampedOut
}
