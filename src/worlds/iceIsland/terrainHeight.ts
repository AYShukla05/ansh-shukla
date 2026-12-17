import { CatmullRomCurve3, Color, Vector3 } from 'three'
import {
  ISLAND_HALF_X,
  ISLAND_HALF_Z,
  LAGOON_Y,
  MOUNTAIN_BASE_RADIUS,
  MOUNTAIN_CENTER,
  MOUNTAIN_PEAK_HEIGHT,
  SPAWN_POINT,
  SUMMIT_POINT,
} from './islandConfig'
import { getIceChuteDistance, getLagoonMask, getSummitChuteProgress } from './iceZones'
import { clamp01, fbm01, fbm2D, smoothstep, smoothstepEdges } from './noise'
import { mixColor, terrainPalette as P } from './palette'

const [MX, MZ] = MOUNTAIN_CENTER
const [SX, SZ] = SPAWN_POINT
const [SUMX, SUMZ] = SUMMIT_POINT
const SUMMIT_PLATEAU_Y = 64.0

export const COAST_VARIATION = 0.25
const EFFECTIVE_RADIUS = Math.max(ISLAND_HALF_X, ISLAND_HALF_Z)
export const COAST_MAX_RADIUS = EFFECTIVE_RADIUS * (1 + COAST_VARIATION)

function coastFactor(angle: number): number {
  const nx = Math.cos(angle) * 1.45
  const nz = Math.sin(angle) * 1.45
  // Deep Fiordland-style inlets & coastal headlands
  const fjords = 0.16 * Math.sin(angle * 3 - 0.5) + 0.12 * Math.cos(angle * 5 + 1.1) + 0.06 * Math.sin(angle * 8 + 0.4)
  return 1 + fbm2D(nx, nz, 4) * COAST_VARIATION + fjords
}

export function islandOutline(segments = 96): [number, number][] {
  const out: [number, number][] = []
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2
    const cf = coastFactor(a)
    out.push([Math.cos(a) * ISLAND_HALF_X * cf, Math.sin(a) * ISLAND_HALF_Z * cf])
  }
  return out
}

function landMask(x: number, z: number): number {
  const ed = Math.hypot(x / ISLAND_HALF_X, z / ISLAND_HALF_Z)
  const coast = coastFactor(Math.atan2(z, x))
  // Sharper Milford-style sea cliff dropoff at shoreline
  return 1 - smoothstepEdges(coast - 0.15, coast, ed)
}

// Rolling sub-alpine moraines & tussock knolls between landmarks
export const HILLS: { x: number; z: number; r: number; h: number }[] = [
  { x: 96, z: 20, r: 28, h: 12.5 },
  { x: 102, z: -85, r: 30, h: 11.5 },
  { x: -30, z: -88, r: 27, h: 9.5 },
  { x: -130, z: -48, r: 25, h: 10.5 },
  { x: -94, z: 24, r: 24, h: 9.0 },
  { x: 14, z: 72, r: 22, h: 7.5 },
  { x: -165, z: -140, r: 26, h: 15.0 },
  { x: 175, z: 120, r: 24, h: 14.0 },
]

// Braided glacial meltwater stream descending from the northern glacier massif into the Frozen Lagoon
export const MELTWATER_CURVE = new CatmullRomCurve3([
  new Vector3(-22, 0, 74),
  new Vector3(-16, 0, 52),
  new Vector3(-24, 0, 32),
  new Vector3(-14, 0, 12),
])
const MELT_SAMPLES = MELTWATER_CURVE.getSpacedPoints(48)

export function getMeltwaterDistance(x: number, z: number): number {
  let minD = Infinity
  for (let i = 0; i < MELT_SAMPLES.length - 1; i++) {
    const a = MELT_SAMPLES[i]
    const b = MELT_SAMPLES[i + 1]
    const vx = b.x - a.x
    const vz = b.z - a.z
    const lenSq = vx * vx + vz * vz
    const t = Math.min(1, Math.max(0, ((x - a.x) * vx + (z - a.z) * vz) / lenSq))
    const px = a.x + vx * t
    const pz = a.z + vz * t
    const d = Math.hypot(x - px, z - pz)
    if (d < minD) minD = d
  }
  return minD
}

// Compacted alpine trail loop connecting spawn -> all 6 landmarks
const TRAIL_NODES: [number, number][] = [
  [148, -28],
  [142, 68],
  [58, 86],
  [-68, 72],
  [-128, 12],
  [-118, -105],
  [38, -128],
  [148, -28],
]

export function getTrailDistance(x: number, z: number): number {
  let minD = Infinity
  for (let i = 0; i < TRAIL_NODES.length - 1; i++) {
    const [ax, az] = TRAIL_NODES[i]
    const [bx, bz] = TRAIL_NODES[i + 1]
    const vx = bx - ax
    const vz = bz - az
    const lenSq = vx * vx + vz * vz
    const t = Math.min(1, Math.max(0, ((x - ax) * vx + (z - az) * vz) / lenSq))
    const px = ax + vx * t
    const pz = az + vz * t
    const d = Math.hypot(x - px, z - pz)
    if (d < minD) minD = d
  }
  return minD
}

// Gentle walkable alpine ridge spur climbing from near Alpine Chalet up to the Summit Overlook
export const SUMMIT_TRAIL_NODES: [number, number][] = [
  [44, 84],
  [30, 91],
  [16, 99],
  [3, 107],
  [-9, 113],
  [SUMX, SUMZ],
]

function getSummitRidgeProgress(x: number, z: number): { dist: number; progress: number } {
  let minD = Infinity
  let bestProg = 0
  const segCount = SUMMIT_TRAIL_NODES.length - 1
  for (let i = 0; i < segCount; i++) {
    const [ax, az] = SUMMIT_TRAIL_NODES[i]
    const [bx, bz] = SUMMIT_TRAIL_NODES[i + 1]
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

function glacierMassifHeight(x: number, z: number): { height: number; ridgeSharpness: number } {
  const dx = x - MX
  const dz = z - MZ
  const dist = Math.hypot(dx, dz)
  if (dist >= MOUNTAIN_BASE_RADIUS * 1.24) return { height: 0, ridgeSharpness: 0 }

  const angle = Math.atan2(dz, dx)
  // Ridged multifractal spine for Southern Alps Aoraki-like jagged arêtes & sub-peaks
  const rawRidges = 1 - Math.abs(fbm2D(x * 0.022 + 4.1, z * 0.022 - 1.7, 4))
  const arete = 0.78 + 0.28 * Math.pow(rawRidges, 1.5) + 0.14 * Math.sin(angle * 3 + 0.8)
  const u = clamp01(1 - dist / (MOUNTAIN_BASE_RADIUS * arete))

  // Main towering peak + two dramatic flank buttresses (east & west)
  const mainPeak = Math.pow(u, 1.38) * MOUNTAIN_PEAK_HEIGHT
  const westShoulder = Math.exp(-(Math.hypot(x - (MX - 46), z - (MZ - 14)) ** 2) / 920) * 44
  const eastShoulder = Math.exp(-(Math.hypot(x - (MX + 48), z - (MZ - 10)) ** 2) / 960) * 42
  const crags = rawRidges * 7.5 * smoothstepEdges(0.08, 0.75, u)

  // Carve dramatic cirque bowl facing south (-Z) where the icefall & meltwater originate
  const cirqueDist = Math.hypot(x - (MX + 2), z - (MZ - 42))
  const cirqueCarve = (1 - smoothstepEdges(14, 38, cirqueDist)) * 12

  const h = Math.max(0, Math.max(mainPeak, westShoulder, eastShoulder) + crags - cirqueCarve)
  return { height: h, ridgeSharpness: rawRidges }
}

function baseSnowHeight(x: number, z: number): number {
  const swell = fbm2D(x * 0.006, z * 0.006, 4) * 3.1 + fbm2D(x * 0.017 + 18, z * 0.017, 3) * 1.2
  // Subtle wind-carved sastrugi ribs across open snowfields
  const sastrugi = Math.sin(x * 0.22 + fbm2D(x * 0.04, z * 0.04, 2) * 3.5) * 0.14
  let hills = 0
  for (const hill of HILLS) {
    const d = Math.hypot(x - hill.x, z - hill.z) / hill.r
    if (d < 1.55) hills += hill.h * Math.exp(-d * d * 1.55)
  }
  return 2.7 + swell + sastrugi + hills
}

export function getTerrainHeight(x: number, z: number): number {
  const land = landMask(x, z)
  if (land <= 0) {
    const past = Math.hypot(x / ISLAND_HALF_X, z / ISLAND_HALF_Z) - 1
    return -2.0 - clamp01(past * 3.2) * 6.0
  }

  let h = baseSnowHeight(x, z)
  const gl = glacierMassifHeight(x, z)
  if (gl.height > 0) {
    h = Math.max(h, gl.height + 1.8)
  }

  // Smooth walkable ascent corridor leading up to the Summit Overlook
  const ridge = getSummitRidgeProgress(x, z)
  if (ridge.dist < 10.5) {
    const w = 1 - smoothstepEdges(3.2, 10.5, ridge.dist)
    const rampY = 7.5 + Math.pow(ridge.progress, 1.08) * (SUMMIT_PLATEAU_Y - 7.5)
    h = h + (rampY - h) * w * 0.92
  }

  // Level panoramic Summit Terrace at the top of the ridge
  const summitD = Math.hypot(x - SUMX, z - SUMZ)
  if (summitD < 15.5) {
    const sw = 1 - smoothstepEdges(6.4, 15.5, summitD)
    h = h + (SUMMIT_PLATEAU_Y - h) * sw
  }

  // Steep coastal fjord bluff rim
  h *= 0.24 + 0.76 * smoothstep(land)

  // Flat mirror-smooth Frozen Lagoon basin
  const lagoon = getLagoonMask(x, z)
  if (lagoon > 0.001) {
    h = h + (LAGOON_Y - h) * lagoon
  }

  // Shallow rocky meltwater gorge feeding north edge of Frozen Lagoon
  const meltD = getMeltwaterDistance(x, z)
  if (meltD < 8.5 && lagoon < 0.7) {
    const mw = (1 - smoothstepEdges(3.2, 8.5, meltD)) * (1 - lagoon)
    const targetBed = Math.max(LAGOON_Y + 0.15, h * 0.52)
    h = h + (targetBed - h) * mw * 0.72
  }

  // Geothermal volcanic tarn right next to Spawn ([160, -34])
  const springD = Math.hypot(x - (SX + 12), z - (SZ - 6))
  if (springD < 12) {
    const pool = 1 - smoothstepEdges(6.5, 11, springD)
    const rim = smoothstepEdges(7.5, 10.5, springD) * (1 - smoothstepEdges(10.5, 12.8, springD))
    h += (1.05 - h) * pool + rim * 0.95
  }

  // Smooth the compacted trail loop gently
  const td = getTrailDistance(x, z)
  if (td < 6.5 && gl.height < 2) {
    const w = (1 - smoothstep(td / 6.5)) * 0.5
    const smoothed = baseSnowHeight(x, z) - fbm2D(x * 0.017 + 18, z * 0.017, 3) * 0.7
    h += (smoothed - h) * w * (1 - lagoon)
  }

  // Smooth banked ice chute from Chalet to Frozen Lagoon
  const chuteD = getIceChuteDistance(x, z)
  if (chuteD < 10 && gl.height < 4) {
    const centerCarve = 1 - smoothstepEdges(2.0, 5.2, chuteD)
    const sideBerm = smoothstepEdges(4.8, 6.8, chuteD) * (1 - smoothstepEdges(6.8, 9.6, chuteD))
    h = h * (1 - centerCarve * 0.42) + (LAGOON_Y + 0.65) * (centerCarve * 0.42) + sideBerm * 1.1
  }

  // High-speed banked Glacier Express chute from Summit Overlook west rim down to Frozen Lagoon
  const sChute = getSummitChuteProgress(x, z)
  if (sChute.dist < 10.5) {
    const trough = 1 - smoothstepEdges(3.4, 7.6, sChute.dist)
    const endWindow = Math.sin(sChute.progress * Math.PI)
    const berm = smoothstepEdges(4.8, 6.8, sChute.dist) * (1 - smoothstepEdges(6.8, 10.2, sChute.dist)) * endWindow
    const targetChuteY = LAGOON_Y + 0.15 + Math.pow(1 - sChute.progress, 1.35) * (SUMMIT_PLATEAU_Y - 1.8 - LAGOON_Y)
    h = h + (targetChuteY - h) * trough * 0.94 + berm * 1.45
  }

  return h
}

export function getGroundColor(x: number, z: number, height: number): Color {
  const land = landMask(x, z)
  if (height <= 0.35 || land < 0.08) {
    const t = clamp01((0.35 - height) / 4.5)
    return mixColor(P.basaltDark, P.oceanBed, t)
  }

  // Steep dark basalt coastal fjord rim
  if (land < 0.45 && height < 4.5) {
    const cliffNoise = fbm01(x * 0.08, z * 0.08, 3)
    return mixColor(P.basaltDark, P.basaltMid, cliffNoise * 0.8)
  }

  // Frozen Lagoon, Chalet Chute & Summit Glacier Express Chute: translucent glacial cyan ice
  const lagoon = getLagoonMask(x, z)
  const chute = 1 - smoothstepEdges(4.2, 7.2, getIceChuteDistance(x, z))
  const glacierChute = 1 - smoothstepEdges(3.8, 6.8, getSummitChuteProgress(x, z).dist)
  const iceMix = Math.max(lagoon, chute, glacierChute)
  if (iceMix > 0.05) {
    const vein = fbm01(x * 0.045, z * 0.045, 3)
    const iceCol = mixColor(P.lagoonIce, P.lagoonCore, vein * 0.7)
    if (iceMix > 0.96) return iceCol
    return mixColor(P.snowSoft, iceCol, iceMix)
  }

  // Braided meltwater gravel & turquoise ice bed
  const meltD = getMeltwaterDistance(x, z)
  if (meltD < 6.8) {
    const m = 1 - smoothstepEdges(2.6, 6.8, meltD)
    const bed = mixColor(P.basaltMid, P.meltwater, 1 - smoothstepEdges(1.5, 4.5, meltD))
    return mixColor(P.snowSoft, bed, m * 0.92)
  }

  // Geothermal volcanic basalt collar near spawn
  const springD = Math.hypot(x - (SX + 12), z - (SZ - 6))
  if (springD < 12.5) {
    const ring = 1 - smoothstepEdges(7.5, 12.5, springD)
    return mixColor(P.snowSoft, P.basaltDark, ring * 0.95)
  }

  // Summit terrace & alpine ridge ascent path: crisp wind-packed snow ribbon
  const summitD = Math.hypot(x - SUMX, z - SUMZ)
  const ridge = getSummitRidgeProgress(x, z)
  if (summitD < 8.5 || ridge.dist < 4.2) {
    const trailW = Math.max(1 - smoothstepEdges(5.5, 8.5, summitD), 1 - smoothstepEdges(1.6, 4.2, ridge.dist))
    return mixColor(P.snowSoft, P.trailPacked, trailW * 0.78)
  }

  // Southern Alps Massif: dramatic exposed dark schist/basalt arêtes + glacial blue ice + ridge snow
  const gl = glacierMassifHeight(x, z)
  if (gl.height > 2.5) {
    const hf = clamp01(gl.height / MOUNTAIN_PEAK_HEIGHT)
    const strata = fbm01(x * 0.05, z * 0.05, 4)
    const rock = mixColor(P.basaltDark, P.basaltMid, strata)
    const iceFace = mixColor(P.glacierDeep, P.glacierIce, strata * 0.7 + hf * 0.3)
    const baseRockIce = mixColor(rock, iceFace, smoothstepEdges(0.28, 0.72, strata + hf * 0.25))
    const snowMask = smoothstepEdges(0.38, 0.78, gl.ridgeSharpness * 0.65 + hf * 0.45)
    return mixColor(baseRockIce, P.snowBright, snowMask)
  }

  // Compacted snow trail
  const td = getTrailDistance(x, z)
  if (td < 4.5) {
    const edge = smoothstep(td / 4.5)
    return mixColor(P.trailPacked, P.trailEdge, edge * 0.65)
  }

  // Sub-alpine golden tussock & dark schist patches peeking on mid-hill moraines
  const drift = fbm01(x * 0.016, z * 0.016, 4)
  const fine = fbm01(x * 0.085, z * 0.085, 3)
  let col = mixColor(P.snowSoft, P.snowBright, smoothstepEdges(0.32, 0.76, drift))
  col = mixColor(col, P.snowShadow, (1 - fine) * 0.2)

  // Wind-swept tussock/basalt accents on elevated ridges away from snow paths
  if (height > 5.4 && td > 9) {
    const patch = smoothstepEdges(0.58, 0.82, fbm01(x * 0.032 + 7.2, z * 0.032 - 3.4, 3))
    const tussockCol = mixColor(P.tussockOlive, P.tussockGold, fine)
    const rockyTussock = mixColor(P.basaltMid, tussockCol, 0.62)
    col = mixColor(col, rockyTussock, patch * 0.78)
  }

  return col
}
