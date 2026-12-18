import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import { projects } from '../../../content/projects'
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion'
import {
  HARBOUR_CENTER,
  MOUNTAIN_BASE_RADIUS,
  MOUNTAIN_CENTER,
  SPAWN_POINT,
  SPAWN_YAW,
} from '../islandConfig'
import { getAmbientLandmark, getDistrict } from '../districtLayout'
import {
  getGroundColor,
  getMountainHeight,
  getTerrainHeight,
  islandOutline,
} from '../terrainHeight'
import {
  WATERFALL_T_END,
  getRiverChannelInfo,
  getRiverWidthAt,
  riverCurve,
} from '../riverPath'
import { getPathDistance, mainPathCurve } from '../pathNetwork'
import { bridges } from '../bridgeLayout'
import { SUMMIT_OVERLOOK, mountainTrailSamples } from '../mountainTrailLayout'
import {
  candy,
  candyStripeMaterialProps,
  terrainColors,
} from '../materials/candyPalette'

// ---------------------------------------------------------------------------
// Snow-globe framing & real-world coordinate projection
// ---------------------------------------------------------------------------
// GlassSphere radius is 1.72 centered at (0, 0, 0); pedestal ocean disc is 1.29
// at GROUND_Y = -0.58. World coordinates use +Z = North, +X = East. Mapping
// mz = -(wz - cz) * S puts North toward the back (-Z) and East to the right
// (+X) — matching the minimap and the viewer's intuitive mental map of the isle.

const GROUND_Y = -0.56
const OCEAN_R = 1.44
const OCEAN_TOP_Y = 0.02
const OUTLINE_SEGS = 84
const DOME_CENTER_Y = 0.14
const SKY_DOME_R = 1.59
const LANDMARK_SCALE = 1.34

const RAW_OUTLINE: [number, number][] = islandOutline(OUTLINE_SEGS)

const { CENTER_X, CENTER_Z, WORLD_SCALE } = (() => {
  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  for (const [x, z] of RAW_OUTLINE) {
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (z < minZ) minZ = z
    if (z > maxZ) maxZ = z
  }
  const cx = (minX + maxX) * 0.5
  const cz = (minZ + maxZ) * 0.5
  let maxR = 1
  for (const [x, z] of RAW_OUTLINE) {
    const r = Math.hypot(x - cx, z - cz)
    if (r > maxR) maxR = r
  }
  // Fill the collector globe boldly while leaving a crisp coastal ocean ring inside OCEAN_R.
  return { CENTER_X: cx, CENTER_Z: cz, WORLD_SCALE: 1.3 / maxR }
})()

function worldToMini(wx: number, wz: number): [number, number] {
  return [(wx - CENTER_X) * WORLD_SCALE, -(wz - CENTER_Z) * WORLD_SCALE]
}

/** Converts a world-space Three.js Y-rotation (local +Z forward) into mini
 *  space after the Z-flip so local +Z points along the true compass bearing. */
function miniYaw(worldYaw: number): number {
  return Math.PI - worldYaw
}

/** Transforms a point in a real landmark's local frame (where +Z is forward and
 *  yaw is Three.js rotation.y) into mini XZ without introducing mirror chirality. */
function landmarkLocalToMini(
  cx: number,
  cz: number,
  yaw: number,
  lx: number,
  lz: number,
): [number, number] {
  const cos = Math.cos(yaw)
  const sin = Math.sin(yaw)
  return worldToMini(cx + lx * cos + lz * sin, cz - lx * sin + lz * cos)
}

function outlineRadiusAtWorldAngle(angle: number): number {
  let norm = angle / (Math.PI * 2)
  norm = norm - Math.floor(norm)
  const f = norm * OUTLINE_SEGS
  const i0 = Math.floor(f) % OUTLINE_SEGS
  const i1 = (i0 + 1) % OUTLINE_SEGS
  const t = f - Math.floor(f)
  const p0 = RAW_OUTLINE[i0]
  const p1 = RAW_OUTLINE[i1]
  return THREE.MathUtils.lerp(Math.hypot(p0[0], p0[1]), Math.hypot(p1[0], p1[1]), t)
}

const [MX, MZ] = MOUNTAIN_CENTER
const [MINI_MX, MINI_MZ] = worldToMini(MX, MZ)

// Slightly tightened visual footprint (matching the real FLAT_FRACTION riser
// face) so Cake Mountain leaves a clean scenic gap beside Candy Castle's toe.
const MTN_FOOTPRINT_SCALE = 0.86
const MTN_BASE_R = MOUNTAIN_BASE_RADIUS * WORLD_SCALE * MTN_FOOTPRINT_SCALE
const MTN_H = 0.84

// Exact 7 stacked tier proportions from terrainHeight.ts
const MTN_TIERS: readonly { rFrac: number; hFrac: number; riser: string | THREE.Color }[] = [
  { rFrac: 1.0, hFrac: 0.16, riser: terrainColors.spongePinkRich },
  { rFrac: 0.86, hFrac: 0.32, riser: candy.strawberryDeep },
  { rFrac: 0.72, hFrac: 0.47, riser: terrainColors.spongePinkRich },
  { rFrac: 0.58, hFrac: 0.62, riser: candy.strawberry },
  { rFrac: 0.44, hFrac: 0.76, riser: terrainColors.spongePinkRich },
  { rFrac: 0.29, hFrac: 0.9, riser: candy.strawberryDeep },
  { rFrac: 0.15, hFrac: 1.0, riser: candy.strawberry },
]

// Exact cotton-candy soft-serve side-peaks from HeroMountain.tsx (world angles)
const SIDE_PEAKS: readonly { angle: number; radiusFrac: number; color: string; scale: number }[] = [
  { angle: 2.2, radiusFrac: 0.34, color: candy.strawberry, scale: 1.0 },
  { angle: 3.5, radiusFrac: 0.42, color: candy.candyPink, scale: 0.82 },
  { angle: 0.7, radiusFrac: 0.3, color: candy.strawberryDeep, scale: 0.7 },
]

/** Smooth miniature meadow elevation (excluding the 7-tier cake mountain, which
 *  is rendered as crisp stacked tiers on top) with gentle heroic vertical pop. */
function miniLandHeightWorld(wx: number, wz: number): number {
  const edge = outlineRadiusAtWorldAngle(Math.atan2(wz, wx))
  const u = Math.min(1, Math.hypot(wx, wz) / Math.max(1, edge))
  const dome = Math.max(0, 1 - u * u)
  const smooth = dome * dome * (3 - 2 * dome)

  const rawH = getTerrainHeight(wx, wz)
  const mtnH = getMountainHeight(wx, wz)
  const distMtn = Math.hypot(wx - MX, wz - MZ)
  let meadowH = Math.max(0, rawH - mtnH * 1.05)
  if (distMtn < MOUNTAIN_BASE_RADIUS * 1.08) {
    const t = THREE.MathUtils.clamp((distMtn - MOUNTAIN_BASE_RADIUS * 0.86) / (MOUNTAIN_BASE_RADIUS * 0.22), 0, 1)
    meadowH = THREE.MathUtils.lerp(1.8, Math.min(meadowH, 4.5), t * t * (3 - 2 * t))
  }

  // Ease smoothly beneath ocean surface across the outer beach strip.
  const coastFade = u > 0.88 ? 1 - (u - 0.88) / 0.12 : 1
  const coastSmooth = coastFade * coastFade * (3 - 2 * coastFade)
  return -0.008 + (0.046 + 0.036 * smooth + meadowH * 0.0044) * coastSmooth
}

const MTN_BASE_Y = Math.max(OCEAN_TOP_Y + 0.035, miniLandHeightWorld(MX, MZ) - 0.012)

/** Returns the local Y of the stacked 7-tier cake cake-surface at mini radius `r`. */
function miniMountainLocalY(r: number): number {
  for (let i = MTN_TIERS.length - 1; i >= 0; i--) {
    const tier = MTN_TIERS[i]
    const topR = tier.rFrac * MTN_BASE_R * 0.96
    const botR = (i === 0 ? tier.rFrac * 1.05 : MTN_TIERS[i - 1].rFrac * 0.96) * MTN_BASE_R
    if (r <= topR) return tier.hFrac * MTN_H
    if (r < botR) {
      const prevH = i === 0 ? 0 : MTN_TIERS[i - 1].hFrac * MTN_H
      const t = (r - topR) / Math.max(1e-4, botR - topR)
      return THREE.MathUtils.lerp(tier.hFrac * MTN_H, prevH, t)
    }
  }
  return 0
}

/** Exact Project Harbour layout constants mirrored from ProjectHarbour.tsx so
 *  the hub preview stays decoupled from the 1,400-line full harbour bundle. */
const WHARF_DIR = 2.269
const PIER_P0: [number, number] = [-4, 6]
const PIER_P1: [number, number] = [24, 14]
const PIER_P2: [number, number] = [46, 34]
const SAIL_TINTS = [
  candy.candyPink,
  candy.candyBlue,
  candy.candyGreen,
  candy.candyPurple,
  candy.candyOrange,
  candy.candyTeal,
]

function harbourBez(t: number): [number, number] {
  const u = 1 - t
  return [
    u * u * PIER_P0[0] + 2 * u * t * PIER_P1[0] + t * t * PIER_P2[0],
    u * u * PIER_P0[1] + 2 * u * t * PIER_P1[1] + t * t * PIER_P2[1],
  ]
}

function harbourBezNormal(t: number): [number, number] {
  const dx = 2 * (1 - t) * (PIER_P1[0] - PIER_P0[0]) + 2 * t * (PIER_P2[0] - PIER_P1[0])
  const dz = 2 * (1 - t) * (PIER_P1[1] - PIER_P0[1]) + 2 * t * (PIER_P2[1] - PIER_P1[1])
  const len = Math.hypot(dx, dz) || 1
  let nx = dz / len
  let nz = -dx / len
  if (nz < 0) {
    nx = -nx
    nz = -nz
  }
  return [nx, nz]
}

const RAINBOW_COLORS = [
  candy.strawberryDeep,
  candy.candyOrange,
  candy.candyYellow,
  candy.mintRich,
  candy.candyLavender,
]

// Exact cluster anchor coordinates from Bonbons.tsx (table-scale meadow bonbons)
const BONBON_CLUSTERS: readonly [number, number][] = [
  [120, 25],
  [85, 65],
  [25, 95],
  [-45, 55],
  [-75, -15],
  [-55, -115],
  [-125, -95],
  [5, -95],
  [55, -35],
  [115, -105],
  [-15, -45],
  [140, -25],
  [-20, 18],
]
const BONBON_DOME_COLORS = [
  candy.chocolate,
  candy.chocolateMilk,
  candy.strawberryRich,
  candy.caramelDeep,
  candy.candyPink,
  candy.mintRich,
]
const BONBON_CUP_COLORS = [
  candy.cream,
  candy.vanilla,
  candy.strawberry,
  candy.mint,
  candy.candyLavender,
]
const SPRINKLE_COLORS = [
  candy.candyRed,
  candy.candyYellow,
  candy.candyBlue,
  candy.candyTeal,
  candy.candyOrange,
  candy.candyPurple,
  candy.candyPink,
]

const CASTLE_POS = getDistrict('contact')?.position ?? [-100, 30]
const WORKSHOP_POS = getDistrict('skills')?.position ?? [-100, -70]
const VILLAGE_POS = getDistrict('about')?.position ?? [-140, -138]
const ACADEMY_POS = getDistrict('education')?.position ?? [165, 95]
const BEANSTALK_POS = getDistrict('experience')?.position ?? [65, 100]
const WINDMILL_POS = getAmbientLandmark('windmill')?.position ?? [155, -80]
const HERO_BONBON_POS: [number, number] = [40, -10]
const GAZEBO_POS: [number, number] = [-10, 60]
const WELL_POS: [number, number] = [-45, -45]
const CARAMEL_POND_POS: [number, number] = [-40, -178]
const STAR_POS_WORLD: [number, number] = [88, 30]

// ---------------------------------------------------------------------------
// Deterministic hash helper
// ---------------------------------------------------------------------------
function hash01(seed: number): number {
  const n = Math.sin(seed * 127.1 + 311.7) * 43758.5453123
  return n - Math.floor(n)
}

function wrapAngleDiff(a: number, b: number): number {
  let d = a - b
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return Math.abs(d)
}

// ---------------------------------------------------------------------------
// Procedural geometry builders (all disposed cleanly on unmount)
// ---------------------------------------------------------------------------
function buildSkyDomeGeometry(): THREE.BufferGeometry {
  // Strictly inside GlassSphere's 1.66-radius dome and clipped at theta = 2.04 rad
  // (just below the plinth bezel at y = -0.56) so no sky leaks beneath the base.
  const geo = new THREE.SphereGeometry(SKY_DOME_R, 40, 26, 0, Math.PI * 2, 0, 2.04)
  const pos = geo.attributes.position
  const colors = new Float32Array(pos.count * 3)
  const zenith = new THREE.Color(candy.horizonMistTwilightDeep)
  const upper = new THREE.Color(candy.twilightSkyTop)
  const mid = new THREE.Color(candy.twilightSkyMid)
  const horizon = new THREE.Color(candy.twilightSkyHorizon)
  const dusk = new THREE.Color(candy.twilightSkyDusk)
  const moonDir = new THREE.Vector3(0.46, 0.52, -0.72).normalize()
  const moonGlow = new THREE.Color(candy.twilightMoonGlow)
  const c = new THREE.Color()
  const v = new THREE.Vector3()

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    v.set(x, y, z).normalize()
    // Normalized height from plinth floor (-0.44) up to zenith (+1.0)
    const t = THREE.MathUtils.clamp((v.y + 0.42) / 1.42, 0, 1)
    c.copy(dusk).lerp(horizon, THREE.MathUtils.clamp(t / 0.22, 0, 1))
    c.lerp(mid, THREE.MathUtils.clamp((t - 0.16) / 0.3, 0, 1))
    c.lerp(upper, THREE.MathUtils.clamp((t - 0.4) / 0.32, 0, 1))
    c.lerp(zenith, THREE.MathUtils.clamp((t - 0.68) / 0.32, 0, 1))

    // Darken the bottom sliver tucked into the plinth rim
    const floorShade = THREE.MathUtils.clamp((-0.3 - v.y) / 0.16, 0, 1)
    c.lerp(zenith, floorShade * 0.72)

    const d = Math.max(0, v.dot(moonDir))
    c.lerp(moonGlow, Math.pow(d, 26) * 0.48 + Math.pow(d, 6) * 0.14)

    colors[i * 3] = c.r
    colors[i * 3 + 1] = c.g
    colors[i * 3 + 2] = c.b
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geo
}

function buildIslandGeometry(): THREE.BufferGeometry {
  const rings = 20
  const segs = OUTLINE_SEGS
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []

  const sand = new THREE.Color(candy.cream)
  const mtnApron = new THREE.Color(candy.dreamStrawberryCore)
  const tmp = new THREE.Color()

  const sampleColor = (wx: number, wz: number, u: number) => {
    const mtnH = getMountainHeight(wx, wz)
    if (mtnH >= 3.5) {
      tmp.copy(terrainColors.dreamStrawberry).lerp(mtnApron, 0.52)
    } else {
      const realH = Math.max(1.2, getTerrainHeight(wx, wz))
      tmp.copy(getGroundColor(wx, wz, realH))
    }
    if (u > 0.8) {
      tmp.lerp(sand, THREE.MathUtils.clamp((u - 0.8) / 0.2, 0, 1) * 0.58)
    }
    return tmp
  }

  // Center vertex at world (0, 0)
  const [cMx, cMz] = worldToMini(0, 0)
  positions.push(cMx, miniLandHeightWorld(0, 0), cMz)
  const cc = sampleColor(0, 0, 0)
  colors.push(cc.r, cc.g, cc.b)

  for (let ri = 1; ri <= rings; ri++) {
    const u = ri / rings
    for (let si = 0; si < segs; si++) {
      const [ox, oz] = RAW_OUTLINE[si]
      const wx = ox * u
      const wz = oz * u
      const [mx, mz] = worldToMini(wx, wz)
      const y = ri === rings ? -0.015 : miniLandHeightWorld(wx, wz)
      positions.push(mx, y, mz)
      const col = sampleColor(wx, wz, u)
      colors.push(col.r, col.g, col.b)
    }
  }

  // RAW_OUTLINE runs CCW after the Z-flip, so (0, i, next) points normals +Y.
  for (let si = 0; si < segs; si++) {
    const next = (si + 1) % segs
    indices.push(0, 1 + si, 1 + next)
  }
  for (let ri = 1; ri < rings; ri++) {
    const rowA = 1 + (ri - 1) * segs
    const rowB = 1 + ri * segs
    for (let si = 0; si < segs; si++) {
      const next = (si + 1) % segs
      indices.push(rowA + si, rowB + si, rowB + next)
      indices.push(rowA + si, rowB + next, rowA + next)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function buildShallowLagoonGeometry(): THREE.BufferGeometry {
  const segs = OUTLINE_SEGS
  const positions: number[] = []
  const indices: number[] = []
  const [cMx, cMz] = worldToMini(0, 0)
  positions.push(cMx, OCEAN_TOP_Y + 0.001, cMz)

  for (let i = 0; i < segs; i++) {
    const [ox, oz] = RAW_OUTLINE[i]
    let [mx, mz] = worldToMini(ox * 1.15, oz * 1.15)
    const r = Math.hypot(mx, mz)
    const limit = OCEAN_R - 0.025
    if (r > limit) {
      mx *= limit / r
      mz *= limit / r
    }
    positions.push(mx, OCEAN_TOP_Y + 0.001, mz)
  }
  for (let i = 0; i < segs; i++) {
    const next = (i + 1) % segs
    indices.push(0, 1 + i, 1 + next)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function buildFoamRingGeometry(): THREE.BufferGeometry {
  const segs = OUTLINE_SEGS
  const positions: number[] = []
  const indices: number[] = []
  const limit = OCEAN_R - 0.018

  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2
    const [ox, oz] = RAW_OUTLINE[i]
    const ripple = 1.035 + 0.018 * Math.sin(a * 14)
    const [ix, iz] = worldToMini(ox * 0.90, oz * 0.90)
    let [px, pz] = worldToMini(ox * ripple, oz * ripple)
    const pr = Math.hypot(px, pz)
    if (pr > limit) {
      px *= limit / pr
      pz *= limit / pr
    }
    positions.push(ix, OCEAN_TOP_Y + 0.004, iz)
    positions.push(px, OCEAN_TOP_Y + 0.0025, pz)
  }
  for (let i = 0; i < segs; i++) {
    const next = (i + 1) % segs
    const a0 = i * 2
    const b0 = next * 2
    indices.push(a0, a0 + 1, b0 + 1)
    indices.push(a0, b0 + 1, b0)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function buildRibbon3D(
  points: THREE.Vector3[],
  halfWidthAt: (frac: number) => number,
  closed = false,
): THREE.BufferGeometry {
  const count = points.length
  const positions: number[] = []
  const indices: number[] = []
  const up = new THREE.Vector3(0, 1, 0)
  const tan = new THREE.Vector3()
  const side = new THREE.Vector3()

  for (let i = 0; i < count; i++) {
    const frac = i / Math.max(1, count - 1)
    const hw = halfWidthAt(frac)
    const prev = points[closed ? (i - 1 + count) % count : Math.max(0, i - 1)]
    const next = points[closed ? (i + 1) % count : Math.min(count - 1, i + 1)]
    tan.subVectors(next, prev)
    tan.y = 0
    if (tan.lengthSq() < 1e-8) tan.set(1, 0, 0)
    else tan.normalize()
    side.crossVectors(up, tan).normalize()
    const p = points[i]
    positions.push(p.x + side.x * hw, p.y, p.z + side.z * hw)
    positions.push(p.x - side.x * hw, p.y, p.z - side.z * hw)
  }

  const segCount = closed ? count : count - 1
  for (let i = 0; i < segCount; i++) {
    const nextI = (i + 1) % count
    const a = i * 2
    const b = nextI * 2
    indices.push(a, a + 1, b + 1)
    indices.push(a, b + 1, b)
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function buildWaterfallRibbon(
  points: THREE.Vector3[],
  widthStart: number,
  widthEnd: number,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.45)
  const pts = curve.getSpacedPoints(38)
  const positions: number[] = []
  const indices: number[] = []
  const up = new THREE.Vector3(0, 1, 0)
  const tan = new THREE.Vector3()
  const side = new THREE.Vector3()
  const out = new THREE.Vector3()
  const cols = 5

  for (let i = 0; i < pts.length; i++) {
    const t = i / (pts.length - 1)
    const prev = pts[Math.max(0, i - 1)]
    const next = pts[Math.min(pts.length - 1, i + 1)]
    tan.subVectors(next, prev).normalize()
    side.crossVectors(up, tan)
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0)
    else side.normalize()
    out.crossVectors(tan, side).normalize()
    const halfW = THREE.MathUtils.lerp(widthStart, widthEnd, Math.pow(t, 0.72))
    const p = pts[i]
    for (let c = 0; c <= cols; c++) {
      const u = (c / cols) * 2 - 1
      const bulge = Math.sqrt(Math.max(0, 1 - u * u)) * 0.018
      positions.push(
        p.x + side.x * u * halfW + out.x * bulge,
        p.y + out.y * bulge,
        p.z + side.z * u * halfW + out.z * bulge,
      )
    }
  }
  const stride = cols + 1
  for (let i = 0; i < pts.length - 1; i++) {
    for (let c = 0; c < cols; c++) {
      const a = i * stride + c
      const b = a + stride
      indices.push(a, a + 1, b + 1)
      indices.push(a, b + 1, b)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** Shared unit soft-serve swirl-cone lathe (radius ~1 at base, height 1). */
function buildSwirlConeGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = []
  const steps = 22
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const taper = Math.pow(1 - t, 0.78)
    const ridge = 1 + 0.13 * Math.sin(t * Math.PI * 7) * (1 - t * 0.4)
    const r = Math.max(0.01, taper * ridge)
    pts.push(new THREE.Vector2(r, t))
  }
  pts.push(new THREE.Vector2(0, 1.03))
  return new THREE.LatheGeometry(pts, 14)
}

function buildTriangleGableGeometry(width: number, rise: number, depth: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape()
  s.moveTo(-width / 2, 0)
  s.lineTo(width / 2, 0)
  s.lineTo(0, rise)
  s.closePath()
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false })
  geo.translate(0, 0, -depth / 2)
  geo.computeVertexNormals()
  return geo
}

function buildMiniStarGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape()
  const pts = 5
  for (let i = 0; i < pts * 2; i++) {
    const r = i % 2 === 0 ? 0.082 : 0.036
    const a = (i / (pts * 2)) * Math.PI * 2 + Math.PI / 2
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.006,
    bevelSegments: 1,
  })
  geo.center()
  return geo
}

// ---------------------------------------------------------------------------
// Reusable lightweight miniature props
// ---------------------------------------------------------------------------
function CloudPuff({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.018, 0]}>
        <sphereGeometry args={[0.1, 12, 10]} />
        <meshStandardMaterial color={candy.cloudLight} roughness={0.95} metalness={0} />
      </mesh>
      <mesh position={[-0.088, -0.014, 0.01]}>
        <sphereGeometry args={[0.074, 10, 10]} />
        <meshStandardMaterial color={candy.cloudPink} roughness={0.95} metalness={0} />
      </mesh>
      <mesh position={[0.09, -0.01, -0.01]}>
        <sphereGeometry args={[0.078, 10, 10]} />
        <meshStandardMaterial color={candy.cloudLight} roughness={0.95} metalness={0} />
      </mesh>
      <mesh position={[0.018, -0.022, 0.055]}>
        <sphereGeometry args={[0.062, 10, 8]} />
        <meshStandardMaterial color={candy.cloudPink} roughness={0.95} metalness={0} />
      </mesh>
    </group>
  )
}

function MiniHotAirBalloon({
  position,
  color,
  stripeColor,
  scale = 1,
}: {
  position: [number, number, number]
  color: string
  stripeColor: string
  scale?: number
}) {
  return (
    <group position={position} scale={scale}>
      <mesh scale={[1, 1.12, 1]}>
        <sphereGeometry args={[0.068, 14, 12]} />
        <meshStandardMaterial color={color} roughness={0.38} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
        <torusGeometry args={[0.066, 0.01, 6, 16]} />
        <meshStandardMaterial color={stripeColor} roughness={0.36} />
      </mesh>
      <mesh position={[0, -0.088, 0]}>
        <cylinderGeometry args={[0.022, 0.017, 0.028, 8]} />
        <meshStandardMaterial color={candy.grahamDeep} roughness={0.75} />
      </mesh>
      <mesh position={[0, -0.116, 0]}>
        <boxGeometry args={[0.032, 0.026, 0.032]} />
        <meshStandardMaterial color={candy.gingerbread} roughness={0.8} />
      </mesh>
    </group>
  )
}

function MiniCastleTower({
  position,
  radius,
  height,
  roofColor,
  roofHeight,
  swirlGeo,
}: {
  position: [number, number, number]
  radius: number
  height: number
  roofColor: string
  roofHeight: number
  swirlGeo: THREE.LatheGeometry
}) {
  return (
    <group position={position}>
      <mesh position={[0, height * 0.5, 0]} castShadow>
        <cylinderGeometry args={[radius, radius * 1.08, height, 10]} />
        <meshStandardMaterial color={candy.cream} roughness={0.48} />
      </mesh>
      <mesh position={[0, height * 0.56, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radius * 1.06, radius * 0.14, 6, 12]} />
        <meshStandardMaterial color={candy.gold} roughness={0.3} metalness={0.25} />
      </mesh>
      <mesh position={[0, height, 0]} geometry={swirlGeo} scale={[radius * 1.38, roofHeight, radius * 1.38]} castShadow>
        <meshStandardMaterial color={roofColor} roughness={0.32} />
      </mesh>
      <mesh position={[0, height + roofHeight + 0.009, 0]}>
        <sphereGeometry args={[radius * 0.36, 6, 6]} />
        <meshStandardMaterial color={candy.candleFlameCore} emissive={candy.gold} emissiveIntensity={1.2} />
      </mesh>
    </group>
  )
}

function MiniCottage({
  position,
  rotY,
  w,
  h,
  d,
  roofColor,
  bodyColor = candy.gingerbread,
}: {
  position: [number, number, number]
  rotY: number
  w: number
  h: number
  d: number
  roofColor: string
  bodyColor?: string
}) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh position={[0, h * 0.5, 0]}>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={bodyColor} roughness={0.76} />
      </mesh>
      <mesh position={[0, h + h * 0.36, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[Math.max(w, d) * 0.84, h * 0.78, 4]} />
        <meshStandardMaterial color={roofColor} roughness={0.42} />
      </mesh>
      <mesh position={[0, h * 0.5, d * 0.5 + 0.0015]}>
        <boxGeometry args={[w * 0.32, h * 0.4, 0.002]} />
        <meshStandardMaterial color={candy.candleFlameCore} emissive={candy.candleFlame} emissiveIntensity={2.3} />
      </mesh>
      <mesh position={[w * 0.5 + 0.0015, h * 0.52, 0]}>
        <boxGeometry args={[0.002, h * 0.32, d * 0.28]} />
        <meshStandardMaterial color={candy.candleFlameCore} emissive={candy.candleFlame} emissiveIntensity={2.0} />
      </mesh>
    </group>
  )
}

function MiniGear({
  r,
  color,
}: {
  r: number
  color: string
}) {
  return (
    <group>
      <mesh>
        <circleGeometry args={[r * 0.82, 10]} />
        <meshStandardMaterial color={candy.candleFlameCore} emissive={candy.candleFlame} emissiveIntensity={1.65} />
      </mesh>
      <mesh position={[0, 0, 0.0015]}>
        <torusGeometry args={[r, r * 0.22, 6, 12]} />
        <meshStandardMaterial color={color} roughness={0.28} metalness={0.18} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} rotation={[0, 0, (i / 3) * Math.PI]} position={[0, 0, 0.002]}>
          <boxGeometry args={[r * 2.45, r * 0.26, 0.0025]} />
          <meshStandardMaterial color={candy.gold} roughness={0.28} metalness={0.25} />
        </mesh>
      ))}
    </group>
  )
}

// ---------------------------------------------------------------------------
// Deterministic tree placement inside the real lobed coastline
// ---------------------------------------------------------------------------
interface MiniTreeSpec {
  mx: number
  my: number
  mz: number
  color: string
  lollipop: boolean
  scale: number
  rotY: number
}

function generateTrees(): MiniTreeSpec[] {
  const exclusions: { x: number; z: number; r: number }[] = [
    { x: MX, z: MZ, r: MOUNTAIN_BASE_RADIUS * 0.92 },
    { x: CASTLE_POS[0], z: CASTLE_POS[1], r: 44 },
    { x: WORKSHOP_POS[0], z: WORKSHOP_POS[1], r: 38 },
    { x: VILLAGE_POS[0], z: VILLAGE_POS[1], r: 42 },
    { x: ACADEMY_POS[0], z: ACADEMY_POS[1], r: 40 },
    { x: BEANSTALK_POS[0], z: BEANSTALK_POS[1], r: 32 },
    { x: WINDMILL_POS[0], z: WINDMILL_POS[1], r: 28 },
    { x: HARBOUR_CENTER[0], z: HARBOUR_CENTER[1], r: 48 },
    { x: SPAWN_POINT[0] + 18, z: SPAWN_POINT[1], r: 46 },
    { x: HERO_BONBON_POS[0], z: HERO_BONBON_POS[1], r: 26 },
    { x: GAZEBO_POS[0], z: GAZEBO_POS[1], r: 22 },
    { x: WELL_POS[0], z: WELL_POS[1], r: 18 },
    { x: CARAMEL_POND_POS[0], z: CARAMEL_POND_POS[1], r: 28 },
    { x: STAR_POS_WORLD[0], z: STAR_POS_WORLD[1], r: 26 },
  ]
  const palette = [
    candy.strawberry,
    candy.mintDeep,
    candy.candyLavender,
    candy.candyPink,
    candy.candyYellow,
    candy.candyBlue,
  ]
  const out: MiniTreeSpec[] = []
  const placedWorld: [number, number][] = []

  for (let i = 0; i < 160 && out.length < 28; i++) {
    const a = hash01(i * 3.1 + 1) * Math.PI * 2
    const edge = outlineRadiusAtWorldAngle(a)
    const u = 0.22 + Math.sqrt(hash01(i * 5.7 + 2)) * 0.58
    const r = edge * u
    const wx = Math.cos(a) * r
    const wz = Math.sin(a) * r

    if (exclusions.some((e) => Math.hypot(wx - e.x, wz - e.z) < e.r)) continue
    const rv = getRiverChannelInfo(wx, wz)
    if (rv.distance < rv.halfWidth + 15) continue
    if (getPathDistance(wx, wz) < 13) continue
    if (placedWorld.some(([px, pz]) => Math.hypot(wx - px, wz - pz) < 34)) continue

    placedWorld.push([wx, wz])
    const [mx, mz] = worldToMini(wx, wz)
    out.push({
      mx,
      my: miniLandHeightWorld(wx, wz) - 0.004,
      mz,
      color: palette[i % palette.length],
      lollipop: hash01(i * 9.3 + 4) > 0.58,
      scale: 0.72 + hash01(i * 11.1 + 5) * 0.36,
      rotY: hash01(i * 13.7 + 6) * Math.PI * 2,
    })
  }
  return out
}

// ---------------------------------------------------------------------------
// Main faithful miniature component
// ---------------------------------------------------------------------------
/** Faithful, dreamy storybook snow-globe miniature of Bonbon Isle driven directly
 *  by the real coastline, vertex-colored pastel frosting terrain, chocolate river,
 *  two wafer bridges, golden cookie loop, 7-tier Cake Mountain with its spiral
 *  boardwalk & Cherry Summit overlook, all six portfolio landmarks, Windmill,
 *  Ansh Express Arrival Station, and real-aligned Rainbow Frosting Arch. */
export function ChocoIslandPreview() {
  const reducedMotion = usePrefersReducedMotion()
  const balloonsRef = useRef<THREE.Group>(null)
  const cloudsRef = useRef<THREE.Group>(null)
  const windmillBladesRef = useRef<THREE.Group>(null)
  const starRef = useRef<THREE.Group>(null)
  const trainSteamRef = useRef<THREE.Group>(null)
  const workshopSteamRef = useRef<THREE.Group>(null)
  const academyStarsRef = useRef<THREE.Group>(null)
  const gearRefs = useRef<(THREE.Group | null)[]>([])
  const shipRefs = useRef<(THREE.Group | null)[]>([])
  const lighthouseBeamRef = useRef<THREE.Group>(null)

  const pearlsRef = useRef<THREE.InstancedMesh>(null)
  const sprinklesRef = useRef<THREE.InstancedMesh>(null)
  const bonbonCupsRef = useRef<THREE.InstancedMesh>(null)
  const bonbonDomesRef = useRef<THREE.InstancedMesh>(null)

  const windmillStripe = useMemo(() => candyStripeMaterialProps(candy.cream, candy.candyRed, 5), [])
  const lighthouseStripe = useMemo(() => candyStripeMaterialProps(candy.marshmallow, candy.candyRed, 4), [])
  const stationCanopyStripe = useMemo(() => candyStripeMaterialProps(candy.cream, candy.candyRed, 5), [])
  const hutRoofStripe = useMemo(() => candyStripeMaterialProps(candy.cream, candy.strawberryRich, 4), [])
  const workshopAwningStripe = useMemo(() => candyStripeMaterialProps(candy.cream, candy.candyTeal, 4), [])

  const trees = useMemo(() => generateTrees(), [])

  const castleMini = useMemo(() => {
    const [mx, mz] = worldToMini(CASTLE_POS[0], CASTLE_POS[1])
    return { mx, my: miniLandHeightWorld(CASTLE_POS[0], CASTLE_POS[1]) - 0.008, mz }
  }, [])
  const workshopMini = useMemo(() => {
    const [mx, mz] = worldToMini(WORKSHOP_POS[0], WORKSHOP_POS[1])
    return { mx, my: miniLandHeightWorld(WORKSHOP_POS[0], WORKSHOP_POS[1]) - 0.008, mz }
  }, [])
  const villageMini = useMemo(() => {
    const [mx, mz] = worldToMini(VILLAGE_POS[0], VILLAGE_POS[1])
    return { mx, my: miniLandHeightWorld(VILLAGE_POS[0], VILLAGE_POS[1]) - 0.007, mz }
  }, [])
  const academyMini = useMemo(() => {
    const [mx, mz] = worldToMini(ACADEMY_POS[0], ACADEMY_POS[1])
    return { mx, my: miniLandHeightWorld(ACADEMY_POS[0], ACADEMY_POS[1]) - 0.008, mz }
  }, [])
  const beanstalkMini = useMemo(() => {
    const [mx, mz] = worldToMini(BEANSTALK_POS[0], BEANSTALK_POS[1])
    return { mx, my: miniLandHeightWorld(BEANSTALK_POS[0], BEANSTALK_POS[1]) - 0.007, mz }
  }, [])
  const windmillMini = useMemo(() => {
    const [mx, mz] = worldToMini(WINDMILL_POS[0], WINDMILL_POS[1])
    return { mx, my: miniLandHeightWorld(WINDMILL_POS[0], WINDMILL_POS[1]) - 0.007, mz }
  }, [])
  const stationMini = useMemo(() => {
    const [mx, mz] = worldToMini(SPAWN_POINT[0], SPAWN_POINT[1])
    return { mx, my: miniLandHeightWorld(SPAWN_POINT[0], SPAWN_POINT[1]) - 0.004, mz }
  }, [])
  const harbourMini = useMemo(() => {
    const [hx, hz] = HARBOUR_CENTER
    const plaza = landmarkLocalToMini(hx, hz, WHARF_DIR, 1, 0)
    const plazaY = Math.max(OCEAN_TOP_Y + 0.01, miniLandHeightWorld(hx, hz) - 0.004)
    const lighthouse = landmarkLocalToMini(hx, hz, WHARF_DIR, -20, 3)
    const lighthouseY = Math.max(OCEAN_TOP_Y + 0.008, miniLandHeightWorld(hx + 15.2, hz + 13.4) - 0.004)
    const hut = landmarkLocalToMini(hx, hz, WHARF_DIR, 13, -7)
    const gate = landmarkLocalToMini(hx, hz, WHARF_DIR, 0, -13)
    const ships = projects.slice(0, 3)
    const berths = ships.map((proj, i) => {
      const t = ships.length === 1 ? 0.44 : 0.09 + (i / (ships.length - 1)) * 0.84
      const [rx, rz] = harbourBez(t)
      const [nx, nz] = harbourBezNormal(t)
      const root = landmarkLocalToMini(hx, hz, WHARF_DIR, rx, rz)
      const tip = landmarkLocalToMini(hx, hz, WHARF_DIR, rx + nx * 24, rz + nz * 24)
      const shipPos = landmarkLocalToMini(hx, hz, WHARF_DIR, rx + nx * 25, rz + nz * 25)
      const heading = Math.atan2(tip[0] - root[0], tip[1] - root[1])
      return { proj, root, tip, shipPos, heading, sailColor: SAIL_TINTS[i % SAIL_TINTS.length] }
    })
    return { plaza, plazaY, lighthouse, lighthouseY, hut, gate, berths }
  }, [])

  const scenicMini = useMemo(() => {
    const bonbon = worldToMini(HERO_BONBON_POS[0], HERO_BONBON_POS[1])
    const gazebo = worldToMini(GAZEBO_POS[0], GAZEBO_POS[1])
    const well = worldToMini(WELL_POS[0], WELL_POS[1])
    const pond = worldToMini(CARAMEL_POND_POS[0], CARAMEL_POND_POS[1])
    const star = worldToMini(STAR_POS_WORLD[0], STAR_POS_WORLD[1])
    const plunge = riverCurve.getPointAt(WATERFALL_T_END)
    const plungeMini = worldToMini(plunge.x, plunge.z)
    const mouth = riverCurve.getPointAt(0.885)
    const mouthMini = worldToMini(mouth.x, mouth.z)
    return {
      bonbon: [bonbon[0], miniLandHeightWorld(HERO_BONBON_POS[0], HERO_BONBON_POS[1]) - 0.005, bonbon[1]] as [number, number, number],
      gazebo: [gazebo[0], miniLandHeightWorld(GAZEBO_POS[0], GAZEBO_POS[1]) - 0.004, gazebo[1]] as [number, number, number],
      well: [well[0], miniLandHeightWorld(WELL_POS[0], WELL_POS[1]) - 0.004, well[1]] as [number, number, number],
      pond: [pond[0], miniLandHeightWorld(CARAMEL_POND_POS[0], CARAMEL_POND_POS[1]) + 0.005, pond[1]] as [number, number, number],
      starBase: [star[0], miniLandHeightWorld(STAR_POS_WORLD[0], STAR_POS_WORLD[1]) + 0.25, star[1]] as [number, number, number],
      plunge: [plungeMini[0], Math.max(OCEAN_TOP_Y + 0.012, miniLandHeightWorld(plunge.x, plunge.z) + 0.01), plungeMini[1]] as [number, number, number],
      mouth: [mouthMini[0], OCEAN_TOP_Y + 0.005, mouthMini[1]] as [number, number, number],
    }
  }, [])

  // Project the real Cake Mountain spiral boardwalk + Cherry Summit overlook
  // directly onto our crisp 7-tier miniature cake surface.
  const mountainTrailData = useMemo(() => {
    const stride = 4
    const pts: THREE.Vector3[] = []
    const railPts: THREE.Vector3[] = []
    let prevY = 0
    for (let i = 0; i < mountainTrailSamples.length; i += stride) {
      const s = mountainTrailSamples[i]
      const dx = (s.x - MX) * MTN_FOOTPRINT_SCALE * WORLD_SCALE
      const dz = -(s.z - MZ) * MTN_FOOTPRINT_SCALE * WORLD_SCALE
      const r = Math.hypot(dx, dz)
      const frac = i / Math.max(1, mountainTrailSamples.length - 1)
      const tierY = MTN_BASE_Y + miniMountainLocalY(r) + 0.012
      const guideY = MTN_BASE_Y + (s.y / 98.4) * MTN_H + 0.009
      const rawY = Math.max(tierY, guideY)
      const y = i === 0 ? Math.max(miniLandHeightWorld(s.x, s.z) + 0.006, tierY - 0.004) : Math.max(prevY + 0.001, rawY)
      prevY = y
      pts.push(new THREE.Vector3(MINI_MX + dx, y, MINI_MZ + dz))
      const outScale = r > 1e-4 ? (r + 0.012) / r : 1
      railPts.push(new THREE.Vector3(MINI_MX + dx * outScale, y + 0.014, MINI_MZ + dz * outScale))
      if (i + stride >= mountainTrailSamples.length && i !== mountainTrailSamples.length - 1) {
        // Include exact summit overlook arrival sample
        const last = mountainTrailSamples[mountainTrailSamples.length - 1]
        const ldx = (last.x - MX) * MTN_FOOTPRINT_SCALE * WORLD_SCALE
        const ldz = -(last.z - MZ) * MTN_FOOTPRINT_SCALE * WORLD_SCALE
        const lr = Math.hypot(ldx, ldz)
        const ly = Math.max(prevY + 0.002, MTN_BASE_Y + miniMountainLocalY(lr) + 0.014, MTN_BASE_Y + (last.y / 98.4) * MTN_H + 0.01)
        pts.push(new THREE.Vector3(MINI_MX + ldx, ly, MINI_MZ + ldz))
        const lOut = lr > 1e-4 ? (lr + 0.012) / lr : 1
        railPts.push(new THREE.Vector3(MINI_MX + ldx * lOut, ly + 0.014, MINI_MZ + ldz * lOut))
      }
      if (frac > 1) break
    }
    const ovDx = (SUMMIT_OVERLOOK.x - MX) * MTN_FOOTPRINT_SCALE * WORLD_SCALE
    const ovDz = -(SUMMIT_OVERLOOK.z - MZ) * MTN_FOOTPRINT_SCALE * WORLD_SCALE
    const lastPt = pts[pts.length - 1]
    const headPt = pts[0]
    const headNext = pts[1] ?? headPt
    const headYaw = Math.atan2(headNext.x - headPt.x, headNext.z - headPt.z)
    return {
      pts,
      railPts,
      overlook: [MINI_MX + ovDx, lastPt.y, MINI_MZ + ovDz] as [number, number, number],
      trailhead: [headPt.x, headPt.y, headPt.z] as [number, number, number],
      trailheadYaw: headYaw,
    }
  }, [])

  // Precompute waterfall cascade control points hugging the 7-tier cake face
  const waterfallData = useMemo(() => {
    const samples = 22
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= samples; i++) {
      const u = i / samples
      const t = u * WATERFALL_T_END
      const rp = riverCurve.getPointAt(t)
      const radBlend = THREE.MathUtils.lerp(MTN_FOOTPRINT_SCALE * 0.96, 1.0, Math.pow(u, 1.45))
      const dx = (rp.x - MX) * radBlend * WORLD_SCALE
      const dz = -(rp.z - MZ) * radBlend * WORLD_SCALE
      const r = Math.hypot(dx, dz)
      const pushOut = (1 - u) * 0.014
      const scaleOut = r > 1e-4 ? (r + pushOut) / r : 1
      const mx = MINI_MX + dx * scaleOut
      const mz = MINI_MZ + dz * scaleOut
      const surfY = MTN_BASE_Y + miniMountainLocalY(r)
      const groundY = miniLandHeightWorld(rp.x, rp.z)
      const y = THREE.MathUtils.lerp(surfY + 0.018, Math.max(OCEAN_TOP_Y + 0.012, groundY + 0.01), Math.pow(u, 2.2))
      pts.push(new THREE.Vector3(mx, Math.max(OCEAN_TOP_Y + 0.012, y), mz))
    }
    return { pts, spout: pts[0] }
  }, [])

  const geometries = useMemo(() => {
    const sky = buildSkyDomeGeometry()
    const island = buildIslandGeometry()
    const shallowLagoon = buildShallowLagoonGeometry()
    const foam = buildFoamRingGeometry()
    const star = buildMiniStarGeometry()
    const swirlCone = buildSwirlConeGeometry()
    const workshopGable = buildTriangleGableGeometry(0.068, 0.028, 0.052)

    // Real winding chocolate river from plunge pool to the SW bay mouth
    const riverSegs = 60
    const riverPts: THREE.Vector3[] = []
    for (let i = 0; i <= riverSegs; i++) {
      const frac = i / riverSegs
      const t = THREE.MathUtils.lerp(WATERFALL_T_END, 0.895, frac)
      const rp = riverCurve.getPointAt(t)
      const [mx, mz] = worldToMini(rp.x, rp.z)
      const y = Math.max(OCEAN_TOP_Y + 0.006, miniLandHeightWorld(rp.x, rp.z) + 0.009)
      riverPts.push(new THREE.Vector3(mx, y, mz))
    }
    const river = buildRibbon3D(riverPts, (frac) => {
      const t = THREE.MathUtils.lerp(WATERFALL_T_END, 0.895, frac)
      const baseW = getRiverWidthAt(t) * WORLD_SCALE * 0.56
      const taper = frac > 0.85 ? 1 - ((frac - 0.85) / 0.15) * 0.48 : 1
      return Math.max(0.016, Math.min(0.052, baseW)) * taper
    })

    // Real closed golden cookie trail loop
    const trailWorld = mainPathCurve.getSpacedPoints(128)
    const trailPts = trailWorld.slice(0, -1).map((p) => {
      const [mx, mz] = worldToMini(p.x, p.z)
      return new THREE.Vector3(mx, Math.max(OCEAN_TOP_Y + 0.005, miniLandHeightWorld(p.x, p.z) + 0.006), mz)
    })
    const trail = buildRibbon3D(trailPts, () => 0.018, true)

    // Poured-chocolate waterfall cascade
    const cascade = buildWaterfallRibbon(waterfallData.pts, 0.032, 0.062)

    // Cake Mountain spiral boardwalk + outer peppermint handrail
    const mountainBoardwalk = buildRibbon3D(mountainTrailData.pts, () => 0.0135)
    const mountainRail = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(mountainTrailData.railPts),
      72,
      0.0032,
      6,
      false,
    )

    // Project Harbour curved main pier (deck + cream icing rim)
    const [hx, hz] = HARBOUR_CENTER
    const pierDeckY = OCEAN_TOP_Y + 0.014
    const pierPts: THREE.Vector3[] = []
    for (let i = 0; i <= 14; i++) {
      const [lx, lz] = harbourBez(i / 14)
      const [mx, mz] = landmarkLocalToMini(hx, hz, WHARF_DIR, lx, lz)
      pierPts.push(new THREE.Vector3(mx, pierDeckY, mz))
    }
    const harbourPier = buildRibbon3D(pierPts, () => 0.018)
    const harbourPierCurve = new THREE.CatmullRomCurve3(pierPts)
    const harbourPierRim = new THREE.TubeGeometry(harbourPierCurve, 28, 0.0045, 6, false)

    // Real-aligned 5-band pastel Rainbow Frosting Arch (from NW mountain shoulder
    // across the valley toward Cupcake Academy, per RainbowArch.tsx)
    const rbCtrlWorld: [number, number, number][] = [
      [-118, 0.36, 108],
      [-62, 0.94, 88],
      [10, 1.18, 68],
      [78, 0.9, 62],
      [132, 0.28, 62],
    ]
    const rainbowBands = RAINBOW_COLORS.map((_, idx) => {
      const lift = idx * 0.03
      const curve = new THREE.CatmullRomCurve3(
        rbCtrlWorld.map(([wx, y, wz], ci) => {
          const [mx, mz] = worldToMini(wx, wz)
          const factor = ci === 0 || ci === 4 ? 0.18 : ci === 2 ? 1.0 : 0.85
          return new THREE.Vector3(mx, y + lift * factor, mz)
        }),
      )
      return new THREE.TubeGeometry(curve, 44, 0.017, 7, false)
    })

    // Toffee Beanstalk double-helix vines (toffee + spun gold) + wafer spiral ramp
    const mainVinePts: THREE.Vector3[] = []
    const goldVinePts: THREE.Vector3[] = []
    const rampPts: THREE.Vector3[] = []
    for (let i = 0; i <= 28; i++) {
      const t = i / 28
      const a = t * Math.PI * 3.8
      const y = t * 0.36
      const rMain = 0.022 * (1 - t * 0.52)
      const rGold = 0.028 * (1 - t * 0.5)
      const rRamp = 0.038 * (1 - t * 0.42)
      mainVinePts.push(new THREE.Vector3(Math.cos(a) * rMain, y, Math.sin(a) * rMain))
      goldVinePts.push(new THREE.Vector3(Math.cos(a + Math.PI) * rGold, y, Math.sin(a + Math.PI) * rGold))
      rampPts.push(new THREE.Vector3(Math.cos(a * 1.15) * rRamp, y + 0.008, Math.sin(a * 1.15) * rRamp))
    }
    const beanstalkMainVine = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(mainVinePts), 34, 0.014, 7, false)
    const beanstalkGoldVine = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(goldVinePts), 34, 0.0085, 6, false)
    const beanstalkRamp = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rampPts), 34, 0.005, 5, false)

    // Shared tree & bonbon/pearl/sprinkle primitives
    const treeTrunk = new THREE.CylinderGeometry(0.009, 0.013, 0.068, 6)
    const treeCanopy = new THREE.SphereGeometry(0.04, 9, 8)
    const treeCanopySide = new THREE.SphereGeometry(0.028, 8, 8)
    const lolliStick = new THREE.CylinderGeometry(0.006, 0.008, 0.095, 6)
    const lolliDisc = new THREE.CylinderGeometry(0.038, 0.038, 0.015, 12)
    const lolliRim = new THREE.TorusGeometry(0.035, 0.0065, 6, 14)
    const pearlUnit = new THREE.SphereGeometry(1, 7, 7)
    const sprinkleUnit = new THREE.CapsuleGeometry(0.0032, 0.011, 3, 5)
    const bonbonCupUnit = new THREE.CylinderGeometry(0.013, 0.0095, 0.009, 8)
    const bonbonDomeUnit = new THREE.SphereGeometry(0.012, 8, 7)

    return {
      sky,
      island,
      shallowLagoon,
      foam,
      river,
      trail,
      cascade,
      mountainBoardwalk,
      mountainRail,
      harbourPier,
      harbourPierRim,
      rainbowBands,
      beanstalkMainVine,
      beanstalkGoldVine,
      beanstalkRamp,
      star,
      swirlCone,
      workshopGable,
      treeTrunk,
      treeCanopy,
      treeCanopySide,
      lolliStick,
      lolliDisc,
      lolliRim,
      pearlUnit,
      sprinkleUnit,
      bonbonCupUnit,
      bonbonDomeUnit,
    }
  }, [mountainTrailData, waterfallData])

  useEffect(() => {
    return () => {
      geometries.sky.dispose()
      geometries.island.dispose()
      geometries.shallowLagoon.dispose()
      geometries.foam.dispose()
      geometries.river.dispose()
      geometries.trail.dispose()
      geometries.cascade.dispose()
      geometries.mountainBoardwalk.dispose()
      geometries.mountainRail.dispose()
      geometries.harbourPier.dispose()
      geometries.harbourPierRim.dispose()
      geometries.beanstalkMainVine.dispose()
      geometries.beanstalkGoldVine.dispose()
      geometries.beanstalkRamp.dispose()
      geometries.star.dispose()
      geometries.swirlCone.dispose()
      geometries.workshopGable.dispose()
      geometries.treeTrunk.dispose()
      geometries.treeCanopy.dispose()
      geometries.treeCanopySide.dispose()
      geometries.lolliStick.dispose()
      geometries.lolliDisc.dispose()
      geometries.lolliRim.dispose()
      geometries.pearlUnit.dispose()
      geometries.sprinkleUnit.dispose()
      geometries.bonbonCupUnit.dispose()
      geometries.bonbonDomeUnit.dispose()
      geometries.rainbowBands.forEach((g) => g.dispose())
    }
  }, [geometries])

  // Populate instanced frosting pearls on Cake Mountain's 7 tier lips (skipping the waterfall chute)
  const pearlSpecs = useMemo(() => {
    const out: { x: number; y: number; z: number; r: number }[] = []
    const counts = [22, 19, 17, 15, 13, 10, 7]
    const cascadeMiniAngle = 1.34 // SSE facing waterfall bearing in mini space
    MTN_TIERS.forEach((tier, ti) => {
      const ringR = tier.rFrac * MTN_BASE_R * 0.96
      const y = tier.hFrac * MTN_H + 0.002
      const count = counts[ti]
      const beadR = THREE.MathUtils.lerp(0.015, 0.0095, ti / (MTN_TIERS.length - 1))
      const skipHalf = THREE.MathUtils.lerp(0.32, 0.44, ti / (MTN_TIERS.length - 1))
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2
        if (ti < 6 && wrapAngleDiff(a, cascadeMiniAngle) < skipHalf) continue
        out.push({ x: Math.cos(a) * ringR, y, z: Math.sin(a) * ringR, r: beadR })
      }
    })
    return out
  }, [])

  // Populate instanced rainbow sprinkles on Cake Mountain summit dome + Cupcake Academy dome
  const sprinkleSpecs = useMemo(() => {
    const out: { pos: THREE.Vector3; rot: THREE.Euler; color: string }[] = []
    for (let i = 0; i < 42; i++) {
      const a = hash01(i * 4.1 + 10) * Math.PI * 2
      const rr = Math.sqrt(hash01(i * 6.3 + 11)) * 0.044
      const domeR = 0.05
      const dy = Math.sqrt(Math.max(0, 1 - (rr / domeR) * (rr / domeR))) * 0.036
      out.push({
        pos: new THREE.Vector3(MINI_MX + Math.cos(a) * rr, MTN_BASE_Y + MTN_H + 0.008 + dy, MINI_MZ + Math.sin(a) * rr),
        rot: new THREE.Euler(hash01(i * 7.1) * Math.PI, hash01(i * 8.2) * Math.PI, hash01(i * 9.3) * Math.PI),
        color: SPRINKLE_COLORS[i % SPRINKLE_COLORS.length],
      })
    }
    for (let i = 0; i < 24; i++) {
      const a = hash01(i * 5.2 + 70) * Math.PI * 2
      const rr = (0.015 + hash01(i * 7.7 + 71) * 0.048) * LANDMARK_SCALE
      const hFrac = 1 - rr / (0.072 * LANDMARK_SCALE)
      out.push({
        pos: new THREE.Vector3(
          academyMini.mx + Math.cos(a) * rr,
          academyMini.my + (0.1 + hFrac * 0.095) * LANDMARK_SCALE,
          academyMini.mz + Math.sin(a) * rr,
        ),
        rot: new THREE.Euler(hash01(i * 3.3 + 72) * Math.PI, hash01(i * 4.4 + 73) * Math.PI, hash01(i * 5.5 + 74) * Math.PI),
        color: SPRINKLE_COLORS[(i + 2) % SPRINKLE_COLORS.length],
      })
    }
    return out
  }, [academyMini])

  // Populate instanced miniature bonbons from real Bonbons.tsx cluster locations
  const bonbonSpecs = useMemo(() => {
    const out: { x: number; y: number; z: number; s: number; cup: string; dome: string }[] = []
    let seed = 1
    for (const [cx, cz] of BONBON_CLUSTERS) {
      if (getPathDistance(cx, cz) < 12) continue
      const n = 3 + (seed % 2)
      for (let j = 0; j < n; j++) {
        const a = hash01(seed * 7.1 + j) * Math.PI * 2
        const r = 2 + hash01(seed * 11.3 + j) * 7
        const wx = cx + Math.cos(a) * r
        const wz = cz + Math.sin(a) * r
        const [mx, mz] = worldToMini(wx, wz)
        out.push({
          x: mx,
          y: miniLandHeightWorld(wx, wz) + 0.002,
          z: mz,
          s: 0.72 + hash01(seed * 13.7 + j) * 0.42,
          cup: BONBON_CUP_COLORS[(seed + j) % BONBON_CUP_COLORS.length],
          dome: BONBON_DOME_COLORS[(seed * 2 + j) % BONBON_DOME_COLORS.length],
        })
      }
      seed++
    }
    return out
  }, [])

  useEffect(() => {
    const dummy = new THREE.Object3D()
    const col = new THREE.Color()

    if (pearlsRef.current) {
      pearlSpecs.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.setScalar(p.r)
        dummy.updateMatrix()
        pearlsRef.current!.setMatrixAt(i, dummy.matrix)
      })
      pearlsRef.current.instanceMatrix.needsUpdate = true
      pearlsRef.current.computeBoundingSphere()
    }

    if (sprinklesRef.current) {
      sprinkleSpecs.forEach((sp, i) => {
        dummy.position.copy(sp.pos)
        dummy.rotation.copy(sp.rot)
        dummy.scale.setScalar(1)
        dummy.updateMatrix()
        sprinklesRef.current!.setMatrixAt(i, dummy.matrix)
        sprinklesRef.current!.setColorAt(i, col.set(sp.color))
      })
      sprinklesRef.current.instanceMatrix.needsUpdate = true
      if (sprinklesRef.current.instanceColor) sprinklesRef.current.instanceColor.needsUpdate = true
      sprinklesRef.current.computeBoundingSphere()
    }

    if (bonbonCupsRef.current && bonbonDomesRef.current) {
      bonbonSpecs.forEach((b, i) => {
        dummy.position.set(b.x, b.y + 0.004 * b.s, b.z)
        dummy.rotation.set(0, i * 1.1, 0)
        dummy.scale.setScalar(b.s)
        dummy.updateMatrix()
        bonbonCupsRef.current!.setMatrixAt(i, dummy.matrix)
        bonbonCupsRef.current!.setColorAt(i, col.set(b.cup))

        dummy.position.set(b.x, b.y + 0.011 * b.s, b.z)
        dummy.scale.set(b.s, b.s * 0.86, b.s)
        dummy.updateMatrix()
        bonbonDomesRef.current!.setMatrixAt(i, dummy.matrix)
        bonbonDomesRef.current!.setColorAt(i, col.set(b.dome))
      })
      bonbonCupsRef.current.instanceMatrix.needsUpdate = true
      bonbonDomesRef.current.instanceMatrix.needsUpdate = true
      if (bonbonCupsRef.current.instanceColor) bonbonCupsRef.current.instanceColor.needsUpdate = true
      if (bonbonDomesRef.current.instanceColor) bonbonDomesRef.current.instanceColor.needsUpdate = true
      bonbonCupsRef.current.computeBoundingSphere()
      bonbonDomesRef.current.computeBoundingSphere()
    }
  }, [pearlSpecs, sprinkleSpecs, bonbonSpecs])

  useFrame(({ clock }, delta) => {
    if (reducedMotion) return
    const t = clock.elapsedTime

    if (balloonsRef.current) {
      balloonsRef.current.children.forEach((b, idx) => {
        const baseY = [0.98, 1.14, 0.88][idx] ?? 0.96
        b.position.y = baseY + Math.sin(t * 1.15 + idx * 2.1) * 0.04
      })
    }
    if (cloudsRef.current) {
      cloudsRef.current.position.y = Math.sin(t * 0.55) * 0.022
    }
    if (windmillBladesRef.current) {
      windmillBladesRef.current.rotation.z -= delta * 1.05
    }
    if (academyStarsRef.current) {
      academyStarsRef.current.rotation.y = t * 0.95
    }
    const gearSpeeds = [1.1, -1.65, 1.35]
    gearRefs.current.forEach((g, idx) => {
      if (g) g.rotation.z += delta * (gearSpeeds[idx] ?? 1.0)
    })
    if (starRef.current) {
      starRef.current.rotation.y = t * 1.6
      starRef.current.position.y = scenicMini.starBase[1] + Math.sin(t * 2.4) * 0.028
    }
    if (trainSteamRef.current) {
      trainSteamRef.current.children.forEach((puff, i) => {
        const phase = (t * 0.95 + i * 0.5) % 1
        puff.position.y = 0.048 + phase * 0.068
        puff.scale.setScalar(0.5 + phase * 0.9)
      })
    }
    if (workshopSteamRef.current) {
      workshopSteamRef.current.children.forEach((puff, i) => {
        const phase = (t * 0.65 + i * 0.5) % 1
        puff.position.y = 0.115 + phase * 0.055
        puff.scale.setScalar(0.55 + phase * 0.85)
      })
    }
    shipRefs.current.forEach((ship, i) => {
      if (ship) {
        ship.position.y = OCEAN_TOP_Y + 0.012 + Math.sin(t * 1.8 + i * 1.9) * 0.004
        ship.rotation.z = Math.sin(t * 1.4 + i * 1.3) * 0.055
      }
    })
    if (lighthouseBeamRef.current) {
      lighthouseBeamRef.current.rotation.y = t * 0.85
    }
  })

  // Anchor cloud coordinates matching RainbowArch.tsx
  const rainbowLeftCloud = useMemo(() => worldToMini(-118, 108), [])
  const rainbowRightCloud = useMemo(() => worldToMini(132, 62), [])

  return (
    <>
      {/* Enchanted twilight-dusk sky dome clipped cleanly inside the glass shell + warm crescent moon */}
      <mesh geometry={geometries.sky} position={[0, DOME_CENTER_Y, 0]} renderOrder={-4}>
        <meshBasicMaterial vertexColors side={THREE.BackSide} depthWrite={false} />
      </mesh>
      <mesh position={[0.64, 0.86, -1.04]} renderOrder={-2}>
        <sphereGeometry args={[0.13, 20, 20]} />
        <meshBasicMaterial color={candy.twilightMoon} transparent opacity={0.94} depthWrite={false} />
      </mesh>
      <mesh position={[0.64, 0.86, -1.06]} renderOrder={-3}>
        <sphereGeometry args={[0.24, 18, 18]} />
        <meshBasicMaterial color={candy.twilightMoonGlow} transparent opacity={0.22} depthWrite={false} />
      </mesh>

      {/* Soft drifting golden sugar-dust & starlight sparkles filling the upper snow-globe */}
      <Sparkles
        count={56}
        scale={[2.25, 1.75, 2.25]}
        position={[0, 0.42, 0]}
        size={2.1}
        speed={0.2}
        opacity={0.82}
        color={candy.twilightStar}
      />

      {/* Oriented so Cake Mountain, Waterfall, Castle, Workshop, Village, River,
          2 Bridges, Project Harbour, Station, and Rainbow Arch frame the first glance */}
      <group position={[0, GROUND_Y, 0]} rotation={[0, -0.14, 0]}>
        {/* Subtle piped-cream & brass-seated inner collar nesting flush on CollectorPlinth */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.018, 0]}>
          <torusGeometry args={[OCEAN_R + 0.006, 0.016, 10, 64]} />
          <meshStandardMaterial color={candy.cocoaDark} roughness={0.46} metalness={0.18} />
        </mesh>
        {Array.from({ length: 32 }, (_, i) => {
          const a = (i / 32) * Math.PI * 2
          return (
            <mesh key={i} position={[Math.cos(a) * (OCEAN_R + 0.006), 0.032, Math.sin(a) * (OCEAN_R + 0.006)]}>
              <sphereGeometry args={[0.02, 8, 6]} />
              <meshStandardMaterial color={candy.cream} roughness={0.34} />
            </mesh>
          )
        })}

        {/* Warm glowing amber pools bringing the twilight candy village to life */}
        <pointLight
          position={[castleMini.mx, castleMini.my + 0.28, castleMini.mz + 0.08]}
          color={candy.candleFlame}
          intensity={0.38}
          distance={0.95}
          decay={2}
        />
        <pointLight
          position={[villageMini.mx, villageMini.my + 0.2, villageMini.mz + 0.1]}
          color={candy.starGlow}
          intensity={0.32}
          distance={0.85}
          decay={2}
        />
        <pointLight
          position={[workshopMini.mx, workshopMini.my + 0.22, workshopMini.mz + 0.1]}
          color={candy.candleFlame}
          intensity={0.3}
          distance={0.85}
          decay={2}
        />
        <pointLight
          position={[stationMini.mx, stationMini.my + 0.24, stationMini.mz]}
          color={candy.candleFlame}
          intensity={0.28}
          distance={0.85}
          decay={2}
        />

        {/* Deep glossy sapphire-candy ocean + turquoise shallow lagoon + foamy shoreline */}
        <mesh position={[0, 0.007, 0]} receiveShadow>
          <cylinderGeometry args={[OCEAN_R, OCEAN_R + 0.006, 0.024, 64]} />
          <meshPhysicalMaterial color={candy.oceanDeep} roughness={0.28} clearcoat={0.72} clearcoatRoughness={0.2} />
        </mesh>
        <mesh geometry={geometries.shallowLagoon} receiveShadow>
          <meshStandardMaterial color={candy.ocean} roughness={0.3} transparent opacity={0.78} />
        </mesh>
        <mesh geometry={geometries.foam}>
          <meshBasicMaterial color={candy.cream} transparent opacity={0.82} depthWrite={false} />
        </mesh>

        {/* Real lobed Bonbon Isle coastline with true pastel frosting vertex colors */}
        <mesh geometry={geometries.island} receiveShadow>
          <meshStandardMaterial vertexColors roughness={0.76} metalness={0} />
        </mesh>

        {/* Real closed golden cookie loop */}
        <mesh geometry={geometries.trail} receiveShadow>
          <meshStandardMaterial color={candy.pathCookie} roughness={0.72} />
        </mesh>

        {/* Real winding chocolate river + poured-chocolate cascade + spout + froth */}
        <mesh geometry={geometries.river} receiveShadow>
          <meshPhysicalMaterial color={candy.chocolateMilk} roughness={0.14} clearcoat={0.9} />
        </mesh>
        <mesh geometry={geometries.cascade}>
          <meshPhysicalMaterial color={candy.chocolate} roughness={0.12} clearcoat={1} side={THREE.DoubleSide} />
        </mesh>
        {/* Top waterfall melted-chocolate crown dollop + whipped-cream curls */}
        <group position={[waterfallData.spout.x, waterfallData.spout.y - 0.006, waterfallData.spout.z]}>
          <mesh scale={[1.2, 0.65, 1.15]}>
            <sphereGeometry args={[0.038, 10, 8]} />
            <meshPhysicalMaterial color={candy.chocolate} roughness={0.12} clearcoat={1} />
          </mesh>
          <mesh position={[-0.03, 0.01, 0.008]}>
            <sphereGeometry args={[0.019, 8, 8]} />
            <meshStandardMaterial color={candy.marshmallow} roughness={0.36} />
          </mesh>
          <mesh position={[0.03, 0.008, -0.006]}>
            <sphereGeometry args={[0.018, 8, 8]} />
            <meshStandardMaterial color={candy.marshmallow} roughness={0.36} />
          </mesh>
        </group>
        {/* Plunge pool whipped-cream froth */}
        <group position={scenicMini.plunge}>
          {[
            [0, 0.004, 0, 0.056],
            [-0.045, -0.003, 0.016, 0.04],
            [0.045, -0.003, 0.014, 0.042],
            [-0.012, -0.004, 0.044, 0.036],
            [0.026, -0.005, 0.038, 0.032],
          ].map(([fx, fy, fz, r], i) => (
            <mesh key={i} position={[fx, fy, fz]}>
              <sphereGeometry args={[r, 9, 8]} />
              <meshStandardMaterial color={candy.marshmallow} roughness={0.4} />
            </mesh>
          ))}
        </group>
        {/* Soft SW river-mouth foam puffs blending into the turquoise bay */}
        <group position={scenicMini.mouth}>
          {[
            [0, 0, 0, 0.036],
            [-0.034, -0.002, 0.016, 0.026],
            [0.034, -0.002, -0.014, 0.028],
          ].map(([fx, fy, fz, r], i) => (
            <mesh key={i} position={[fx, fy, fz]} scale={[1.25, 0.42, 1.15]}>
              <sphereGeometry args={[r, 8, 8]} />
              <meshStandardMaterial color={candy.cream} roughness={0.42} />
            </mesh>
          ))}
        </group>

        {/* Both real auto-placed arched wafer bridges crossing the chocolate river */}
        {bridges.map((b, idx) => {
          const [bx, bz] = worldToMini(b.x, b.z)
          const by = Math.max(OCEAN_TOP_Y + 0.011, miniLandHeightWorld(b.x, b.z) + 0.008)
          const span = Math.max(0.115, b.length * WORLD_SCALE * 0.88)
          const width = 0.052
          const archFlat = 0.3
          return (
            <group key={idx} position={[bx, by, bz]} rotation={[0, miniYaw(b.yaw), 0]}>
              {/* Arched graham wafer deck (Rz +90° lifts +X apex to +Y, spans ±Z, width along ±X) */}
              <mesh rotation={[0, 0, Math.PI / 2]} scale={[archFlat, 1, 1]}>
                <cylinderGeometry args={[span * 0.5, span * 0.5, width, 14, 1, false, 0, Math.PI]} />
                <meshStandardMaterial color={candy.graham} roughness={0.62} />
              </mesh>
              {/* Twin arched piped rails & red gumdrop newels */}
              {[-width * 0.48, width * 0.48].map((rx, ri) => (
                <group key={ri}>
                  <mesh position={[rx, 0.008, 0]} rotation={[0, Math.PI / 2, 0]} scale={[1, archFlat, 1]}>
                    <torusGeometry args={[span * 0.5, 0.0046, 6, 16, Math.PI]} />
                    <meshStandardMaterial color={candy.marshmallow} roughness={0.35} />
                  </mesh>
                  {[-span * 0.47, span * 0.47].map((ez, ei) => (
                    <mesh key={ei} position={[rx, 0.012, ez]}>
                      <sphereGeometry args={[0.0085, 6, 6]} />
                      <meshStandardMaterial color={candy.candyRed} roughness={0.25} />
                    </mesh>
                  ))}
                </group>
              ))}
            </group>
          )
        })}

        {/* Hero 7-tier Strawberry Wedding-Cake Mountain (matching terrainHeight + HeroMountain) */}
        <group position={[MINI_MX, MTN_BASE_Y, MINI_MZ]}>
          {MTN_TIERS.map((tier, ti) => {
            const prevH = ti === 0 ? 0 : MTN_TIERS[ti - 1].hFrac * MTN_H
            const h = tier.hFrac * MTN_H - prevH + 0.01
            const topR = tier.rFrac * MTN_BASE_R * 0.96
            const botR = (ti === 0 ? 1.04 : MTN_TIERS[ti - 1].rFrac * 0.95) * MTN_BASE_R
            return (
              <group key={ti}>
                {/* Bold rose-pink buttercream tier riser */}
                <mesh position={[0, prevH + h * 0.5 - 0.005, 0]} castShadow receiveShadow>
                  <cylinderGeometry args={[topR, botR, h, 28]} />
                  <meshStandardMaterial color={tier.riser} roughness={0.5} />
                </mesh>
                {/* Warm pink-tinted cream tier plateau top */}
                <mesh position={[0, tier.hFrac * MTN_H, 0]}>
                  <cylinderGeometry args={[topR * 0.99, topR * 1.01, 0.009, 28]} />
                  <meshStandardMaterial color={terrainColors.mtnTierCream} roughness={0.44} />
                </mesh>
              </group>
            )
          })}

          {/* Instanced piped white frosting pearls ringing all 7 tier lips */}
          <instancedMesh ref={pearlsRef} args={[geometries.pearlUnit, undefined, pearlSpecs.length]}>
            <meshStandardMaterial color={candy.marshmallow} roughness={0.32} />
          </instancedMesh>

          {/* Subtle gold filigree railing arcs on upper tiers (clear of cascade) */}
          {[2, 4, 5].map((ti) => {
            const tier = MTN_TIERS[ti]
            const r = tier.rFrac * MTN_BASE_R * 0.92
            return (
              <mesh
                key={ti}
                position={[0, tier.hFrac * MTN_H + 0.014, 0]}
                rotation={[Math.PI / 2, 0, -2.55]}
              >
                <torusGeometry args={[r, 0.0036, 5, 22, Math.PI * 1.15]} />
                <meshStandardMaterial color={candy.gold} roughness={0.28} metalness={0.3} />
              </mesh>
            )
          })}

          {/* 3 cotton-candy soft-serve side-peaks at exact HeroMountain bearings */}
          {SIDE_PEAKS.map((p, i) => {
            const r = p.radiusFrac * MTN_BASE_R
            const miniA = -p.angle
            const py = miniMountainLocalY(r) - 0.01
            return (
              <mesh
                key={i}
                position={[Math.cos(miniA) * r, py, Math.sin(miniA) * r]}
                geometry={geometries.swirlCone}
                scale={[0.044 * p.scale, 0.092 * p.scale, 0.044 * p.scale]}
              >
                <meshStandardMaterial color={p.color} roughness={0.58} />
              </mesh>
            )
          })}

          {/* 3-layer summit frosting dome: cream collar -> vanilla dome -> strawberry blush cap */}
          <mesh position={[0, MTN_H + 0.004, 0]} scale={[0.056, 0.018, 0.056]}>
            <sphereGeometry args={[1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={candy.cream} roughness={0.44} />
          </mesh>
          <mesh position={[0, MTN_H + 0.008, 0]} scale={[0.048, 0.036, 0.048]}>
            <sphereGeometry args={[1, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={candy.vanilla} roughness={0.42} />
          </mesh>
          <mesh position={[0, MTN_H + 0.028, 0]} scale={[0.031, 0.028, 0.031]}>
            <sphereGeometry args={[1, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={candy.strawberry} roughness={0.42} />
          </mesh>

          {/* Giant glossy summit cherry + stem + mint leaf + gold pennant */}
          <mesh position={[0, MTN_H + 0.072, 0]}>
            <sphereGeometry args={[0.038, 14, 12]} />
            <meshPhysicalMaterial color={candy.candyRed} roughness={0.12} clearcoat={1} />
          </mesh>
          <mesh position={[0.012, MTN_H + 0.114, 0]} rotation={[0, 0, -0.35]}>
            <cylinderGeometry args={[0.0038, 0.0052, 0.054, 6]} />
            <meshStandardMaterial color={candy.chocolateDeep} roughness={0.6} />
          </mesh>
          <mesh position={[-0.016, MTN_H + 0.104, 0.008]} rotation={[0.2, 0.3, 0.65]} scale={[1.3, 0.45, 0.7]}>
            <sphereGeometry args={[0.017, 7, 7]} />
            <meshStandardMaterial color={candy.candyGreen} roughness={0.4} />
          </mesh>
          <group position={[0.024, MTN_H + 0.044, -0.014]}>
            <mesh position={[0, 0.028, 0]}>
              <cylinderGeometry args={[0.0022, 0.0028, 0.056, 5]} />
              <meshStandardMaterial color={candy.gold} roughness={0.3} metalness={0.3} />
            </mesh>
            <mesh position={[0.013, 0.047, 0]} rotation={[0, 0, -Math.PI / 2]}>
              <coneGeometry args={[0.009, 0.026, 3]} />
              <meshStandardMaterial color={candy.goldBright} roughness={0.28} />
            </mesh>
          </group>
        </group>

        {/* Climbable Cake Mountain spiral wafer boardwalk + peppermint rail + Cherry Summit overlook */}
        <mesh geometry={geometries.mountainBoardwalk}>
          <meshStandardMaterial color={candy.graham} roughness={0.68} side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={geometries.mountainRail}>
          <meshStandardMaterial color={candy.candyRed} roughness={0.34} />
        </mesh>
        {/* Tiny trailhead arch at the SE base */}
        <group position={mountainTrailData.trailhead} rotation={[0, mountainTrailData.trailheadYaw, 0]}>
          {[-0.015, 0.015].map((px, i) => (
            <mesh key={i} position={[px, 0.018, 0]}>
              <cylinderGeometry args={[0.0032, 0.0035, 0.036, 6]} />
              <meshStandardMaterial color={candy.candyRed} roughness={0.34} />
            </mesh>
          ))}
          <mesh position={[0, 0.036, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.0038, 0.0038, 0.034, 6]} />
            <meshStandardMaterial color={candy.cream} roughness={0.36} />
          </mesh>
        </group>
        {/* Cherry Summit Overlook circular viewing deck */}
        <group position={mountainTrailData.overlook}>
          <mesh position={[0, -0.004, 0]}>
            <cylinderGeometry args={[0.026, 0.022, 0.012, 14]} />
            <meshStandardMaterial color={candy.graham} roughness={0.64} />
          </mesh>
          <mesh position={[0, 0.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.024, 0.0032, 6, 16]} />
            <meshStandardMaterial color={candy.candyRed} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0.015, 0.022]}>
            <sphereGeometry args={[0.0055, 6, 6]} />
            <meshStandardMaterial color={candy.goldBright} emissive={candy.gold} emissiveIntensity={0.45} />
          </mesh>
        </group>

        {/* Instanced rainbow sprinkles (Cake Mountain summit + Cupcake Academy dome) */}
        <instancedMesh ref={sprinklesRef} args={[geometries.sprinkleUnit, undefined, sprinkleSpecs.length]}>
          <meshStandardMaterial roughness={0.28} />
        </instancedMesh>

        {/* Sweeping 5-band pastel Rainbow Frosting Arch (real RainbowArch.tsx alignment) + anchor clouds */}
        <group>
          {geometries.rainbowBands.map((geo, idx) => (
            <mesh key={idx} geometry={geo}>
              <meshStandardMaterial
                color={RAINBOW_COLORS[idx]}
                emissive={RAINBOW_COLORS[idx]}
                emissiveIntensity={0.28}
                roughness={0.26}
                transparent
                opacity={0.78}
                depthWrite={false}
              />
            </mesh>
          ))}
        </group>
        <CloudPuff position={[rainbowLeftCloud[0], 0.37, rainbowLeftCloud[1]]} scale={0.9} />
        <CloudPuff position={[rainbowRightCloud[0], 0.29, rainbowRightCloud[1]]} scale={0.92} />

        {/* Fluffy drifting clouds across the upper sky */}
        <group ref={cloudsRef}>
          <CloudPuff position={[-0.42, 1.06, -0.58]} scale={0.82} />
          <CloudPuff position={[0.48, 1.02, -0.44]} scale={0.78} />
          <CloudPuff position={[0.14, 0.92, 0.5]} scale={0.68} />
          <CloudPuff position={[-0.68, 0.84, 0.22]} scale={0.72} />
        </group>

        {/* 1. CANDY CASTLE (Contact) — [-100, 30] */}
        <group position={[castleMini.mx, castleMini.my, castleMini.mz]} rotation={[0, miniYaw(0.6), 0]} scale={LANDMARK_SCALE}>
          {/* Raised round platform + forecourt apron */}
          <mesh position={[0, 0.004, 0]} receiveShadow>
            <cylinderGeometry args={[0.078, 0.086, 0.022, 20]} />
            <meshStandardMaterial color={candy.vanillaDeep} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.016, 0]}>
            <cylinderGeometry args={[0.074, 0.076, 0.005, 20]} />
            <meshStandardMaterial color={candy.cream} roughness={0.44} />
          </mesh>
          <group position={[0, 0.008, -0.09]}>
            <mesh>
              <cylinderGeometry args={[0.036, 0.04, 0.012, 14]} />
              <meshStandardMaterial color={candy.cream} roughness={0.46} />
            </mesh>
            {/* Forecourt chocolate fountain */}
            <mesh position={[0, 0.012, 0]}>
              <cylinderGeometry args={[0.014, 0.016, 0.012, 10]} />
              <meshStandardMaterial color={candy.marshmallow} roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.02, 0]}>
              <sphereGeometry args={[0.01, 8, 8]} />
              <meshPhysicalMaterial color={candy.chocolateMilk} roughness={0.14} clearcoat={0.95} />
            </mesh>
          </group>

          {/* Curtain walls */}
          <mesh position={[0, 0.046, 0.048]}>
            <boxGeometry args={[0.096, 0.056, 0.012]} />
            <meshStandardMaterial color={candy.cream} roughness={0.5} />
          </mesh>
          <mesh position={[0.048, 0.046, 0]}>
            <boxGeometry args={[0.012, 0.056, 0.096]} />
            <meshStandardMaterial color={candy.cream} roughness={0.5} />
          </mesh>
          <mesh position={[-0.048, 0.046, 0]}>
            <boxGeometry args={[0.012, 0.056, 0.096]} />
            <meshStandardMaterial color={candy.cream} roughness={0.5} />
          </mesh>
          {/* Gatehouse (-Z) */}
          <mesh position={[0, 0.044, -0.048]}>
            <boxGeometry args={[0.05, 0.052, 0.016]} />
            <meshStandardMaterial color={candy.cream} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.036, -0.057]}>
            <boxGeometry args={[0.022, 0.036, 0.005]} />
            <meshStandardMaterial color={candy.chocolateMilk} roughness={0.5} />
          </mesh>
          <MiniCastleTower position={[-0.02, 0.018, -0.05]} radius={0.011} height={0.068} roofColor={candy.candyRed} roofHeight={0.04} swirlGeo={geometries.swirlCone} />
          <MiniCastleTower position={[0.02, 0.018, -0.05]} radius={0.011} height={0.068} roofColor={candy.candyRed} roofHeight={0.04} swirlGeo={geometries.swirlCone} />

          {/* 2-drum central keep */}
          <mesh position={[0, 0.078, 0.004]} castShadow>
            <cylinderGeometry args={[0.034, 0.036, 0.12, 14]} />
            <meshStandardMaterial color={candy.cream} roughness={0.46} />
          </mesh>
          <mesh position={[0, 0.168, 0.004]} castShadow>
            <cylinderGeometry args={[0.024, 0.026, 0.072, 12]} />
            <meshStandardMaterial color={candy.cream} roughness={0.46} />
          </mesh>
          {/* Warm glowing keep windows around the drum */}
          {[0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].map((a, i) => (
            <mesh key={i} position={[Math.cos(a) * 0.0355, 0.092, 0.004 + Math.sin(a) * 0.0355]}>
              <sphereGeometry args={[0.0075, 7, 6]} />
              <meshStandardMaterial color={candy.candleFlameCore} emissive={candy.candleFlame} emissiveIntensity={2.3} />
            </mesh>
          ))}
          <mesh position={[0, 0.138, 0.004]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.035, 0.0045, 6, 14]} />
            <meshStandardMaterial color={candy.gold} roughness={0.28} metalness={0.3} />
          </mesh>
          <mesh position={[0, 0.204, 0.004]} geometry={geometries.swirlCone} scale={[0.034, 0.088, 0.034]}>
            <meshStandardMaterial color={candy.strawberryDeep} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.302, 0.004]}>
            <sphereGeometry args={[0.01, 7, 7]} />
            <meshStandardMaterial color={candy.goldBright} emissive={candy.gold} emissiveIntensity={0.45} />
          </mesh>

          {/* 4 corner towers + 2 mid-wall towers (exact CandyCastle.tsx ROOF_COLORS) */}
          <MiniCastleTower position={[-0.048, 0.018, -0.048]} radius={0.014} height={0.095} roofColor={candy.candyBlue} roofHeight={0.056} swirlGeo={geometries.swirlCone} />
          <MiniCastleTower position={[0.048, 0.018, -0.048]} radius={0.014} height={0.095} roofColor={candy.strawberryDeep} roofHeight={0.056} swirlGeo={geometries.swirlCone} />
          <MiniCastleTower position={[0.048, 0.018, 0.048]} radius={0.014} height={0.095} roofColor={candy.candyPurple} roofHeight={0.056} swirlGeo={geometries.swirlCone} />
          <MiniCastleTower position={[-0.048, 0.018, 0.048]} radius={0.014} height={0.095} roofColor={candy.candyOrange} roofHeight={0.056} swirlGeo={geometries.swirlCone} />
          <MiniCastleTower position={[-0.048, 0.018, 0]} radius={0.011} height={0.078} roofColor={candy.candyYellow} roofHeight={0.044} swirlGeo={geometries.swirlCone} />
          <MiniCastleTower position={[0.048, 0.018, 0]} radius={0.011} height={0.078} roofColor={candy.candyTeal} roofHeight={0.044} swirlGeo={geometries.swirlCone} />
        </group>

        {/* 2. TOFFEE TINKER'S WORKSHOP (Skills) — [-100, -70] (previously missing!) */}
        <group position={[workshopMini.mx, workshopMini.my, workshopMini.mz]} rotation={[0, miniYaw(-0.3), 0]} scale={LANDMARK_SCALE}>
          {/* Broad round graham foundation */}
          <mesh position={[0, 0.005, 0]} receiveShadow>
            <cylinderGeometry args={[0.076, 0.084, 0.02, 20]} />
            <meshStandardMaterial color={candy.grahamDeep} roughness={0.74} />
          </mesh>
          <mesh position={[0, 0.016, 0]}>
            <cylinderGeometry args={[0.072, 0.074, 0.004, 20]} />
            <meshStandardMaterial color={candy.graham} roughness={0.7} />
          </mesh>

          {/* Left wing (negated X for Z-flip): copper-caramel boiler vat + strawberry glaze */}
          <group position={[0.048, 0.018, -0.004]}>
            <mesh position={[0, 0.018, 0]}>
              <cylinderGeometry args={[0.018, 0.016, 0.03, 12]} />
              <meshStandardMaterial color={candy.toffee} roughness={0.34} metalness={0.14} />
            </mesh>
            <mesh position={[0, 0.034, 0]}>
              <cylinderGeometry args={[0.016, 0.016, 0.004, 10]} />
              <meshStandardMaterial color={candy.strawberryDeep} emissive={candy.strawberryRich} emissiveIntensity={0.28} roughness={0.22} />
            </mesh>
          </group>
          {/* Steaming caramel chimney */}
          <group position={[0.026, 0.018, -0.026]}>
            <mesh position={[0, 0.052, 0]}>
              <cylinderGeometry args={[0.008, 0.01, 0.104, 10]} />
              <meshStandardMaterial color={candy.caramelDeep} roughness={0.42} />
            </mesh>
            <group ref={workshopSteamRef}>
              {[0, 1].map((i) => (
                <mesh key={i} position={[0, 0.115 + i * 0.028, 0]}>
                  <sphereGeometry args={[0.013, 7, 7]} />
                  <meshStandardMaterial color={candy.cloudLight} roughness={0.92} transparent opacity={0.85} />
                </mesh>
              ))}
            </group>
          </group>

          {/* Center vaulted conservatory hall (caramel walls + mintRich pitched roof + gumball rack) */}
          <group position={[-0.002, 0.018, -0.006]}>
            <mesh position={[0, 0.021, 0]}>
              <boxGeometry args={[0.068, 0.042, 0.052]} />
              <meshStandardMaterial color={candy.caramel} roughness={0.62} />
            </mesh>
            <mesh geometry={geometries.workshopGable} position={[0, 0.042, 0]}>
              <meshStandardMaterial color={candy.caramel} roughness={0.62} />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * 0.02, 0.056, 0]} rotation={[0, 0, s * -0.66]}>
                <boxGeometry args={[0.05, 0.006, 0.06]} />
                <meshStandardMaterial color={candy.mintRich} roughness={0.46} />
              </mesh>
            ))}
            {/* Teal-striped porch awning */}
            <mesh position={[0, 0.026, 0.032]} rotation={[0.25, 0, 0]}>
              <boxGeometry args={[0.038, 0.005, 0.02]} />
              <meshStandardMaterial {...workshopAwningStripe} />
            </mesh>
            {/* Glowing front windows */}
            {[-0.022, 0.022].map((wx, i) => (
              <mesh key={i} position={[wx, 0.02, 0.027]}>
                <boxGeometry args={[0.011, 0.016, 0.002]} />
                <meshStandardMaterial color={candy.candleFlameCore} emissive={candy.candleFlame} emissiveIntensity={2.3} />
              </mesh>
            ))}
            {/* Rooftop rainbow gumball spectrum */}
            {SPRINKLE_COLORS.slice(0, 6).map((c, i) => (
              <mesh key={i} position={[-0.022 + i * 0.0088, 0.075, 0]}>
                <sphereGeometry args={[0.0052, 6, 6]} />
                <meshStandardMaterial color={c} roughness={0.2} />
              </mesh>
            ))}
          </group>

          {/* Right/front tall toffee clockwork tower + 3 spinning gears + teal swirl-cone roof */}
          <group position={[-0.038, 0.018, 0.02]}>
            <mesh position={[0, 0.056, 0]}>
              <boxGeometry args={[0.03, 0.112, 0.03]} />
              <meshStandardMaterial color={candy.toffee} roughness={0.38} />
            </mesh>
            {/* 3 interlocking spinning gears */}
            {[
              { pos: [0.007, 0.05, 0.016] as [number, number, number], r: 0.01, c: candy.toffee },
              { pos: [-0.008, 0.064, 0.016] as [number, number, number], r: 0.0075, c: candy.caramelDeep },
              { pos: [0.001, 0.08, 0.016] as [number, number, number], r: 0.0085, c: candy.toffee },
            ].map((g, i) => (
              <group
                key={i}
                position={g.pos}
                ref={(el) => {
                  gearRefs.current[i] = el
                }}
              >
                <MiniGear r={g.r} color={g.c} />
              </group>
            ))}
            <mesh position={[0, 0.112, 0]} geometry={geometries.swirlCone} scale={[0.024, 0.044, 0.024]}>
              <meshStandardMaterial color={candy.candyTeal} roughness={0.32} />
            </mesh>
            <mesh position={[0, 0.158, 0]}>
              <sphereGeometry args={[0.006, 6, 6]} />
              <meshPhysicalMaterial color={candy.candyRed} roughness={0.14} clearcoat={1} />
            </mesh>
          </group>
        </group>

        {/* 3. GINGERBREAD VILLAGE (About) — [-140, -138] */}
        <group position={[villageMini.mx, villageMini.my, villageMini.mz]} scale={LANDMARK_SCALE}>
          {/* Round mint-icing village green with cream piped kerb */}
          <mesh position={[0, 0.004, 0]} receiveShadow>
            <cylinderGeometry args={[0.082, 0.09, 0.016, 22]} />
            <meshStandardMaterial color={candy.graham} roughness={0.72} />
          </mesh>
          <mesh position={[0, 0.013, 0]}>
            <cylinderGeometry args={[0.078, 0.08, 0.004, 22]} />
            <meshStandardMaterial color={candy.mint} roughness={0.48} />
          </mesh>
          <mesh position={[0, 0.016, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.078, 0.0038, 6, 22]} />
            <meshStandardMaterial color={candy.cream} roughness={0.4} />
          </mesh>
          {/* Central larger bakery with strawberryRich roof & chimney */}
          <MiniCottage position={[0, 0.015, -0.004]} rotY={0.1} w={0.048} h={0.042} d={0.04} roofColor={candy.strawberryRich} />
          <mesh position={[0.018, 0.064, -0.008]}>
            <cylinderGeometry args={[0.0065, 0.008, 0.028, 7]} />
            <meshStandardMaterial color={candy.grahamDeep} roughness={0.72} />
          </mesh>
          <mesh position={[0, 0.076, -0.004]} geometry={geometries.swirlCone} scale={[0.012, 0.018, 0.012]}>
            <meshStandardMaterial color={candy.cream} roughness={0.4} />
          </mesh>
          {/* 4 surrounding cottages (exact GingerbreadVillage.tsx roof tints) */}
          <MiniCottage position={[-0.046, 0.015, -0.024]} rotY={0.55} w={0.032} h={0.028} d={0.026} roofColor={candy.strawberryDeep} />
          <MiniCottage position={[0.044, 0.015, -0.02]} rotY={-0.65} w={0.028} h={0.026} d={0.024} roofColor={candy.candyPurple} bodyColor={candy.gingerbreadDeep} />
          <MiniCottage position={[-0.044, 0.015, 0.028]} rotY={0.9} w={0.03} h={0.027} d={0.024} roofColor={candy.candyBlue} />
          <MiniCottage position={[0.042, 0.015, 0.028]} rotY={-0.9} w={0.028} h={0.026} d={0.024} roofColor={candy.mintRich} bodyColor={candy.gingerbreadDeep} />
          {/* 2 tiny candy market stalls */}
          <mesh position={[-0.016, 0.024, 0.038]} rotation={[0.15, 0.2, 0]}>
            <boxGeometry args={[0.02, 0.012, 0.014]} />
            <meshStandardMaterial color={candy.candyTeal} roughness={0.42} />
          </mesh>
          <mesh position={[0.018, 0.024, 0.04]} rotation={[0.15, -0.2, 0]}>
            <boxGeometry args={[0.02, 0.012, 0.014]} />
            <meshStandardMaterial color={candy.candyPink} roughness={0.42} />
          </mesh>
        </group>

        {/* 4. CUPCAKE ACADEMY (Education) — [165, 95] (vanilla/cream dome + orbiting stars!) */}
        <group position={[academyMini.mx, academyMini.my, academyMini.mz]} scale={LANDMARK_SCALE}>
          <mesh position={[0, 0.005, 0]} receiveShadow>
            <cylinderGeometry args={[0.088, 0.095, 0.018, 22]} />
            <meshStandardMaterial color={candy.vanillaDeep} roughness={0.5} />
          </mesh>
          {/* Flared lavender wrapper + purple vertical flutes */}
          <mesh position={[0, 0.056, 0]}>
            <cylinderGeometry args={[0.078, 0.058, 0.088, 16]} />
            <meshStandardMaterial color={candy.candyLavender} roughness={0.52} />
          </mesh>
          {Array.from({ length: 10 }, (_, i) => {
            const a = (i / 10) * Math.PI * 2
            return (
              <mesh
                key={i}
                position={[Math.cos(a) * 0.068, 0.056, Math.sin(a) * 0.068]}
                rotation={[0, -a, 0.22]}
              >
                <cylinderGeometry args={[0.006, 0.005, 0.086, 6]} />
                <meshStandardMaterial color={candy.candyPurple} roughness={0.5} />
              </mesh>
            )
          })}
          {/* Tiny glowing arched windows around the wrapper */}
          {[0.4, 1.5, 2.7, 3.9, 5.1].map((a, i) => (
            <mesh key={i} position={[Math.cos(a) * 0.069, 0.054, Math.sin(a) * 0.069]}>
              <sphereGeometry args={[0.0095, 7, 6]} />
              <meshStandardMaterial color={candy.candleFlameCore} emissive={candy.candleFlame} emissiveIntensity={2.3} />
            </mesh>
          ))}
          {/* Gold-framed chocolate door + cream open-book crest (facing south/+Z) */}
          <mesh position={[0, 0.036, 0.066]}>
            <boxGeometry args={[0.024, 0.034, 0.008]} />
            <meshStandardMaterial color={candy.gold} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.034, 0.07]}>
            <boxGeometry args={[0.017, 0.028, 0.004]} />
            <meshStandardMaterial color={candy.chocolate} roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.062, 0.072]}>
            <boxGeometry args={[0.024, 0.011, 0.004]} />
            <meshStandardMaterial color={candy.cream} roughness={0.4} />
          </mesh>
          {/* Cream collar + tall VANILLA swirled frosting dome (matches CupcakeAcademy.tsx) */}
          <mesh position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.078, 0.011, 8, 20]} />
            <meshStandardMaterial color={candy.cream} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.102, 0]} scale={[1.02, 0.65, 1.02]}>
            <sphereGeometry args={[0.076, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={candy.cream} roughness={0.42} />
          </mesh>
          <mesh position={[0, 0.108, 0]} geometry={geometries.swirlCone} scale={[0.068, 0.108, 0.068]}>
            <meshStandardMaterial color={candy.vanilla} roughness={0.4} />
          </mesh>
          {/* Glossy cherry finial */}
          <mesh position={[0, 0.222, 0]}>
            <sphereGeometry args={[0.02, 10, 10]} />
            <meshPhysicalMaterial color={candy.candyRed} roughness={0.14} clearcoat={1} />
          </mesh>
          {/* 5 orbiting golden scholar stars */}
          <group ref={academyStarsRef} position={[0, 0.195, 0]}>
            {Array.from({ length: 5 }, (_, i) => {
              const a = (i / 5) * Math.PI * 2
              return (
                <mesh key={i} position={[Math.cos(a) * 0.072, Math.sin(i * 1.7) * 0.014, Math.sin(a) * 0.072]}>
                  <octahedronGeometry args={[0.01, 0]} />
                  <meshStandardMaterial color={candy.goldBright} emissive={candy.gold} emissiveIntensity={0.65} roughness={0.22} />
                </mesh>
              )
            })}
          </group>
        </group>

        {/* 5. TOFFEE BEANSTALK (Experience) — [65, 100] (double-helix toffee & gold!) */}
        <group position={[beanstalkMini.mx, beanstalkMini.my, beanstalkMini.mz]} scale={1.26}>
          <mesh position={[0, 0.005, 0]} receiveShadow>
            <cylinderGeometry args={[0.044, 0.052, 0.016, 16]} />
            <meshStandardMaterial color={candy.gingerbreadDeep} roughness={0.78} />
          </mesh>
          <mesh position={[0, 0.014, 0]}>
            <cylinderGeometry args={[0.04, 0.042, 0.004, 16]} />
            <meshStandardMaterial color={candy.mint} roughness={0.48} />
          </mesh>
          {/* Double-helix intertwined caramel & spun-gold vines + wafer ramp */}
          <mesh geometry={geometries.beanstalkMainVine}>
            <meshStandardMaterial color={candy.toffee} roughness={0.3} metalness={0.08} />
          </mesh>
          <mesh geometry={geometries.beanstalkGoldVine}>
            <meshStandardMaterial color={candy.gold} roughness={0.24} metalness={0.28} />
          </mesh>
          <mesh geometry={geometries.beanstalkRamp}>
            <meshStandardMaterial color={candy.graham} roughness={0.65} />
          </mesh>
          {/* Sweeping sugar-leaves */}
          {[0.08, 0.13, 0.18, 0.23, 0.28, 0.32].map((ly, i) => {
            const a = i * 1.95
            return (
              <mesh
                key={i}
                position={[Math.cos(a) * 0.045, ly, Math.sin(a) * 0.045]}
                rotation={[0.25, -a, 0.45]}
                scale={[1.45, 0.28, 0.8]}
              >
                <sphereGeometry args={[0.032, 8, 7]} />
                <meshStandardMaterial color={i % 2 === 0 ? candy.candyGreen : candy.mintDeep} roughness={0.44} />
              </mesh>
            )
          })}
          {/* Tiny hanging glowing jelly-pea pods */}
          {[
            { pos: [0.044, 0.15, 0.018] as [number, number, number], c: candy.candyYellow },
            { pos: [-0.04, 0.21, -0.022] as [number, number, number], c: candy.candyPink },
            { pos: [0.02, 0.27, -0.036] as [number, number, number], c: candy.candyTeal },
          ].map((pod, i) => (
            <mesh key={i} position={pod.pos}>
              <sphereGeometry args={[0.011, 7, 7]} />
              <meshStandardMaterial color={pod.c} emissive={pod.c} emissiveIntensity={0.85} roughness={0.26} />
            </mesh>
          ))}
          {/* Layered blossom & cloud-icing summit crown */}
          <group position={[0, 0.365, 0]}>
            <mesh position={[0, -0.008, 0]} scale={[1.25, 0.65, 1.25]}>
              <sphereGeometry args={[0.03, 10, 8]} />
              <meshStandardMaterial color={candy.cloudLight} roughness={0.88} />
            </mesh>
            {Array.from({ length: 6 }, (_, i) => {
              const a = (i / 6) * Math.PI * 2
              return (
                <mesh
                  key={i}
                  position={[Math.cos(a) * 0.03, 0.008, Math.sin(a) * 0.03]}
                  rotation={[0.45, -a, 0]}
                  scale={[1.1, 0.38, 0.72]}
                >
                  <sphereGeometry args={[0.024, 8, 7]} />
                  <meshStandardMaterial color={i % 2 === 0 ? candy.strawberryDeep : candy.candyOrange} roughness={0.38} />
                </mesh>
              )
            })}
            <mesh position={[0, 0.018, 0]}>
              <sphereGeometry args={[0.02, 10, 8]} />
              <meshStandardMaterial color={candy.candyYellow} emissive={candy.gold} emissiveIntensity={0.5} roughness={0.26} />
            </mesh>
            <mesh position={[0, 0.04, 0]}>
              <sphereGeometry args={[0.01, 7, 7]} />
              <meshPhysicalMaterial color={candy.candyRed} roughness={0.14} clearcoat={1} />
            </mesh>
          </group>
        </group>

        {/* 6. CANDY WINDMILL — [155, -80] (candy-cane striped tower + caramel waffle-cone roof!) */}
        <group position={[windmillMini.mx, windmillMini.my, windmillMini.mz]} rotation={[0, miniYaw(-0.6) + Math.PI, 0]} scale={LANDMARK_SCALE}>
          <mesh position={[0, 0.005, 0]} receiveShadow>
            <cylinderGeometry args={[0.044, 0.052, 0.016, 16]} />
            <meshStandardMaterial color={candy.grahamDeep} roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.088, 0]}>
            <cylinderGeometry args={[0.028, 0.044, 0.16, 16]} />
            <meshStandardMaterial {...windmillStripe} />
          </mesh>
          {[0.28, 0.62].map((f) => (
            <mesh key={f} position={[0, 0.01 + 0.16 * f, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[THREE.MathUtils.lerp(0.044, 0.028, f) + 0.002, 0.0038, 6, 16]} />
              <meshStandardMaterial color={candy.gold} roughness={0.26} metalness={0.3} />
            </mesh>
          ))}
          {/* Caramel waffle-cone roof + cherry finial */}
          <mesh position={[0, 0.2, 0]}>
            <coneGeometry args={[0.042, 0.072, 14]} />
            <meshStandardMaterial color={candy.caramel} roughness={0.62} />
          </mesh>
          <mesh position={[0, 0.166, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.04, 0.0045, 6, 16]} />
            <meshStandardMaterial color={candy.cream} roughness={0.38} />
          </mesh>
          <mesh position={[0, 0.24, 0]}>
            <sphereGeometry args={[0.011, 8, 8]} />
            <meshPhysicalMaterial color={candy.candyRed} roughness={0.14} clearcoat={1} />
          </mesh>
          {/* 4 spinning multi-accent wafer sails */}
          <group ref={windmillBladesRef} position={[0, 0.118, 0.038]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.009, 0.009, 0.016, 8]} />
              <meshStandardMaterial color={candy.candyRed} roughness={0.3} />
            </mesh>
            {[candy.candyTeal, candy.strawberryDeep, candy.candyYellow, candy.candyPurple].map((accent, i) => (
              <group key={i} rotation={[0, 0, (i / 4) * Math.PI * 2]}>
                <mesh position={[0, 0.056, 0.002]}>
                  <boxGeometry args={[0.018, 0.104, 0.005]} />
                  <meshStandardMaterial color={candy.vanillaDeep} roughness={0.55} />
                </mesh>
                <mesh position={[0.012, 0.056, 0.004]}>
                  <boxGeometry args={[0.008, 0.104, 0.004]} />
                  <meshStandardMaterial color={accent} roughness={0.42} />
                </mesh>
              </group>
            ))}
          </group>
        </group>

        {/* 7. ARRIVAL STATION & ANSH EXPRESS — SPAWN_POINT [176, -16] */}
        <group position={[stationMini.mx, stationMini.my, stationMini.mz]} rotation={[0, miniYaw(SPAWN_YAW), 0]} scale={1.22}>
          {/* Platform running back (-Z) toward the east shore */}
          <mesh position={[0, 0.006, -0.056]} receiveShadow>
            <boxGeometry args={[0.04, 0.012, 0.14]} />
            <meshStandardMaterial color={candy.graham} roughness={0.7} />
          </mesh>
          {/* Striped canopy roof over the platform */}
          <mesh position={[0, 0.038, -0.054]}>
            <boxGeometry args={[0.044, 0.007, 0.11]} />
            <meshStandardMaterial {...stationCanopyStripe} />
          </mesh>
          {/* Gingerbread station hall behind the platform */}
          <group position={[0, 0.012, -0.132]}>
            <mesh position={[0, 0.02, 0]}>
              <boxGeometry args={[0.054, 0.04, 0.034]} />
              <meshStandardMaterial color={candy.gingerbread} roughness={0.74} />
            </mesh>
            <mesh position={[0, 0.052, 0]} rotation={[0, Math.PI / 4, 0]}>
              <coneGeometry args={[0.044, 0.032, 4]} />
              <meshStandardMaterial color={candy.strawberryDeep} roughness={0.42} />
            </mesh>
            <mesh position={[0, 0.02, 0.018]}>
              <boxGeometry args={[0.018, 0.02, 0.002]} />
              <meshStandardMaterial color={candy.candleFlameCore} emissive={candy.candleFlame} emissiveIntensity={2.3} />
            </mesh>
          </group>

          {/* Track + Ansh Express locomotive + 3 candy coaches (negated X = true world-left/south side!) */}
          <group position={[0.044, 0.006, 0]}>
            <mesh position={[0, 0.001, -0.068]}>
              <boxGeometry args={[0.026, 0.004, 0.25]} />
              <meshStandardMaterial color={candy.gingerbreadDeep} roughness={0.8} />
            </mesh>
            {/* Locomotive facing +Z (west into the isle) */}
            <group position={[0, 0.004, -0.006]}>
              <mesh position={[0, 0.016, 0]}>
                <boxGeometry args={[0.03, 0.026, 0.056]} />
                <meshStandardMaterial color={candy.strawberryRich} roughness={0.34} />
              </mesh>
              <mesh position={[0, 0.036, -0.012]}>
                <boxGeometry args={[0.028, 0.02, 0.026]} />
                <meshStandardMaterial color={candy.cream} roughness={0.4} />
              </mesh>
              <mesh position={[0, 0.038, 0.016]}>
                <cylinderGeometry args={[0.008, 0.006, 0.022, 8]} />
                <meshStandardMaterial color={candy.goldBright} roughness={0.28} metalness={0.32} />
              </mesh>
              <mesh position={[0, 0.018, 0.03]}>
                <sphereGeometry args={[0.007, 7, 7]} />
                <meshStandardMaterial color={candy.candyYellow} emissive={candy.candyYellow} emissiveIntensity={1.4} />
              </mesh>
              <group ref={trainSteamRef} position={[0, 0, 0.016]}>
                {[0, 1].map((i) => (
                  <mesh key={i} position={[0, 0.052 + i * 0.028, -i * 0.01]}>
                    <sphereGeometry args={[0.011, 7, 7]} />
                    <meshStandardMaterial color={candy.marshmallow} roughness={0.9} transparent opacity={0.86} />
                  </mesh>
                ))}
              </group>
            </group>
            {/* 3 candy coaches (exact ArrivalStation colors: strawberry, candyTeal, candyPurple) */}
            {[candy.strawberry, candy.candyTeal, candy.candyPurple].map((col, i) => (
              <group key={i} position={[0, 0.004, -0.064 - i * 0.05]}>
                <mesh position={[0, 0.015, 0]}>
                  <boxGeometry args={[0.028, 0.024, 0.042]} />
                  <meshStandardMaterial color={col} roughness={0.38} />
                </mesh>
                <mesh position={[0, 0.03, 0]}>
                  <boxGeometry args={[0.03, 0.007, 0.044]} />
                  <meshStandardMaterial color={candy.cream} roughness={0.36} />
                </mesh>
              </group>
            ))}
          </group>

          {/* Storybook Welcome Arch straight ahead of spawn (+Z) */}
          <group position={[0, 0.008, 0.038]}>
            {[-0.026, 0.026].map((px, i) => (
              <mesh key={i} position={[px, 0.028, 0]}>
                <cylinderGeometry args={[0.0055, 0.006, 0.056, 7]} />
                <meshStandardMaterial color={candy.candyRed} roughness={0.34} />
              </mesh>
            ))}
            <mesh position={[0, 0.054, 0]}>
              <torusGeometry args={[0.026, 0.006, 7, 14, Math.PI]} />
              <meshStandardMaterial color={candy.strawberryDeep} roughness={0.36} />
            </mesh>
            <mesh position={[0, 0.062, 0]}>
              <boxGeometry args={[0.038, 0.012, 0.006]} />
              <meshStandardMaterial color={candy.cream} roughness={0.38} />
            </mesh>
          </group>
        </group>

        {/* 8. PROJECT HARBOUR (Projects) — [80, -155] inside the real SE turquoise bay */}
        <group>
          {/* Landward sugar-sand quay plaza */}
          <mesh position={[harbourMini.plaza[0], harbourMini.plazaY, harbourMini.plaza[1]]} receiveShadow>
            <cylinderGeometry args={[0.06, 0.068, 0.016, 18]} />
            <meshStandardMaterial color={candy.vanillaDeep} roughness={0.6} />
          </mesh>
          {/* PROJECTS twin-post gateway */}
          <group position={[harbourMini.gate[0], harbourMini.plazaY + 0.008, harbourMini.gate[1]]} rotation={[0, miniYaw(WHARF_DIR), 0]}>
            {[
              { x: -0.022, c: candy.candyTeal },
              { x: 0.022, c: candy.candyPink },
            ].map((p, i) => (
              <group key={i} position={[p.x, 0, 0]}>
                <mesh position={[0, 0.022, 0]}>
                  <cylinderGeometry args={[0.004, 0.0045, 0.044, 6]} />
                  <meshStandardMaterial color={candy.candyRed} roughness={0.34} />
                </mesh>
                <mesh position={[0, 0.046, 0]}>
                  <sphereGeometry args={[0.007, 6, 6]} />
                  <meshStandardMaterial color={p.c} roughness={0.28} />
                </mesh>
              </group>
            ))}
            <mesh position={[0, 0.04, 0]}>
              <boxGeometry args={[0.05, 0.01, 0.005]} />
              <meshStandardMaterial color={candy.cream} roughness={0.4} />
            </mesh>
          </group>
          {/* Harbour Hut */}
          <group position={[harbourMini.hut[0], harbourMini.plazaY + 0.008, harbourMini.hut[1]]}>
            <mesh position={[0, 0.015, 0]}>
              <boxGeometry args={[0.032, 0.028, 0.028]} />
              <meshStandardMaterial color={candy.gingerbread} roughness={0.74} />
            </mesh>
            <mesh position={[0, 0.038, 0]} rotation={[0, Math.PI / 4, 0]}>
              <coneGeometry args={[0.028, 0.024, 4]} />
              <meshStandardMaterial {...hutRoofStripe} />
            </mesh>
            <mesh position={[0, 0.053, 0]}>
              <sphereGeometry args={[0.006, 6, 6]} />
              <meshPhysicalMaterial color={candy.candyRed} roughness={0.14} clearcoat={1} />
            </mesh>
          </group>
          {/* Candy-cane Lighthouse at exact real bearing */}
          <group position={[harbourMini.lighthouse[0], harbourMini.lighthouseY, harbourMini.lighthouse[1]]}>
            <mesh position={[0, 0.01, 0]}>
              <cylinderGeometry args={[0.028, 0.034, 0.02, 12]} />
              <meshStandardMaterial color={candy.strawberry} roughness={0.48} />
            </mesh>
            <mesh position={[0, 0.072, 0]}>
              <cylinderGeometry args={[0.016, 0.024, 0.11, 14]} />
              <meshStandardMaterial {...lighthouseStripe} />
            </mesh>
            <mesh position={[0, 0.128, 0]}>
              <cylinderGeometry args={[0.024, 0.024, 0.007, 12]} />
              <meshStandardMaterial color={candy.cream} roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.144, 0]}>
              <cylinderGeometry args={[0.015, 0.016, 0.026, 10]} />
              <meshStandardMaterial color={candy.candyYellow} emissive={candy.candyYellow} emissiveIntensity={1.6} />
            </mesh>
            <group ref={lighthouseBeamRef} position={[0, 0.144, 0]}>
              <mesh position={[0.055, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                <coneGeometry args={[0.022, 0.11, 6, 1, true]} />
                <meshBasicMaterial color={candy.candyYellow} transparent opacity={0.18} depthWrite={false} side={THREE.DoubleSide} />
              </mesh>
            </group>
            <mesh position={[0, 0.158, 0]} scale={[1, 0.85, 1]}>
              <sphereGeometry args={[0.018, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial color={candy.candyRed} roughness={0.28} />
            </mesh>
          </group>
          {/* Curved main pier + cream icing rim */}
          <mesh geometry={geometries.harbourPier}>
            <meshStandardMaterial color={candy.graham} roughness={0.65} side={THREE.DoubleSide} />
          </mesh>
          <mesh geometry={geometries.harbourPierRim}>
            <meshStandardMaterial color={candy.cream} roughness={0.42} />
          </mesh>
          {/* Finger docks + gently bobbing Project Galleons */}
          {harbourMini.berths.map((berth, idx) => {
            const midX = (berth.root[0] + berth.tip[0]) * 0.5
            const midZ = (berth.root[1] + berth.tip[1]) * 0.5
            const len = Math.hypot(berth.tip[0] - berth.root[0], berth.tip[1] - berth.root[1])
            return (
              <group key={berth.proj.title}>
                <mesh position={[midX, OCEAN_TOP_Y + 0.012, midZ]} rotation={[0, berth.heading, 0]}>
                  <boxGeometry args={[0.016, 0.008, len]} />
                  <meshStandardMaterial color={candy.grahamDeep} roughness={0.68} />
                </mesh>
                <group
                  ref={(el) => {
                    shipRefs.current[idx] = el
                  }}
                  position={[berth.shipPos[0], OCEAN_TOP_Y + 0.012, berth.shipPos[1]]}
                  rotation={[0, berth.heading + Math.PI * 0.5, 0]}
                >
                  {/* Fat gingerbread hull + scalloped cream gunwale */}
                  <mesh scale={[1, 0.62, 1.42]}>
                    <sphereGeometry args={[0.025, 10, 8]} />
                    <meshStandardMaterial color={candy.gingerbread} roughness={0.55} />
                  </mesh>
                  <mesh position={[0, 0.01, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1.4, 1]}>
                    <torusGeometry args={[0.022, 0.004, 6, 12]} />
                    <meshStandardMaterial color={candy.cream} roughness={0.38} />
                  </mesh>
                  {/* Chocolate mast + puffed fondant sail + pennant */}
                  <mesh position={[0, 0.048, 0]}>
                    <cylinderGeometry args={[0.0038, 0.0048, 0.082, 6]} />
                    <meshStandardMaterial color={candy.chocolateDeep} roughness={0.5} />
                  </mesh>
                  <mesh position={[0, 0.054, 0.007]} scale={[1, 1, 0.45]}>
                    <sphereGeometry args={[0.026, 8, 8]} />
                    <meshStandardMaterial color={berth.sailColor} roughness={0.36} />
                  </mesh>
                  <mesh position={[0.008, 0.09, 0]} rotation={[0, 0, -Math.PI / 2]}>
                    <coneGeometry args={[0.006, 0.018, 3]} />
                    <meshStandardMaterial color={candy.candyYellow} roughness={0.3} />
                  </mesh>
                </group>
              </group>
            )
          })}
        </group>

        {/* Signature scenic details matching districtLayout.ts & Bonbons.tsx */}
        {/* Giant Hero Bonbon crowning the central meadow hill [40, -10] */}
        <group position={scenicMini.bonbon}>
          <mesh position={[0, 0.012, 0]}>
            <cylinderGeometry args={[0.044, 0.034, 0.024, 14]} />
            <meshStandardMaterial color={candy.vanillaDeep} roughness={0.48} />
          </mesh>
          <mesh position={[0, 0.032, 0]} scale={[1, 0.85, 1]}>
            <sphereGeometry args={[0.04, 14, 10]} />
            <meshPhysicalMaterial color={candy.chocolate} roughness={0.14} clearcoat={0.95} />
          </mesh>
          <mesh position={[0, 0.064, 0]}>
            <sphereGeometry args={[0.012, 8, 8]} />
            <meshStandardMaterial color={candy.cream} roughness={0.36} />
          </mesh>
          <mesh position={[0, 0.078, 0]}>
            <sphereGeometry args={[0.0085, 7, 7]} />
            <meshPhysicalMaterial color={candy.candyRed} roughness={0.14} clearcoat={1} />
          </mesh>
        </group>

        {/* North-central Gazebo bandstand [-10, 60] */}
        <group position={scenicMini.gazebo} scale={0.72}>
          <mesh position={[0, 0.006, 0]}>
            <cylinderGeometry args={[0.032, 0.036, 0.012, 10]} />
            <meshStandardMaterial color={candy.cream} roughness={0.48} />
          </mesh>
          {[0, 1, 2, 3].map((i) => {
            const a = (i / 4) * Math.PI * 2 + Math.PI / 4
            return (
              <mesh key={i} position={[Math.cos(a) * 0.024, 0.024, Math.sin(a) * 0.024]}>
                <cylinderGeometry args={[0.003, 0.0032, 0.032, 5]} />
                <meshStandardMaterial color={candy.marshmallow} roughness={0.4} />
              </mesh>
            )
          })}
          <mesh position={[0, 0.042, 0]} scale={[1, 0.72, 1]}>
            <sphereGeometry args={[0.034, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={candy.strawberry} roughness={0.4} />
          </mesh>
        </group>

        {/* Central-west Wishing Well [-45, -45] */}
        <group position={scenicMini.well}>
          <mesh position={[0, 0.008, 0]}>
            <cylinderGeometry args={[0.016, 0.018, 0.016, 10]} />
            <meshStandardMaterial color={candy.graham} roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.03, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[0.022, 0.018, 4]} />
            <meshStandardMaterial color={candy.candyTeal} roughness={0.42} />
          </mesh>
        </group>

        {/* Southern Caramel Pond + Gumdrop ring [-40, -178] */}
        <group position={scenicMini.pond}>
          <mesh rotation={[-Math.PI / 2, 0, 0.25]} scale={[1.25, 0.9, 1]}>
            <circleGeometry args={[0.046, 16]} />
            <meshPhysicalMaterial color={candy.caramelDeep} roughness={0.14} clearcoat={0.95} />
          </mesh>
          {Array.from({ length: 7 }, (_, i) => {
            const a = (i / 7) * Math.PI * 2
            return (
              <mesh key={i} position={[Math.cos(a) * 0.056, 0.007, Math.sin(a) * 0.042]}>
                <sphereGeometry args={[0.01, 7, 7]} />
                <meshStandardMaterial color={SPRINKLE_COLORS[i % SPRINKLE_COLORS.length]} roughness={0.24} />
              </mesh>
            )
          })}
        </group>

        {/* Instanced meadow bonbon clusters */}
        <instancedMesh ref={bonbonCupsRef} args={[geometries.bonbonCupUnit, undefined, bonbonSpecs.length]}>
          <meshStandardMaterial roughness={0.5} />
        </instancedMesh>
        <instancedMesh ref={bonbonDomesRef} args={[geometries.bonbonDomeUnit, undefined, bonbonSpecs.length]}>
          <meshStandardMaterial roughness={0.24} metalness={0.05} />
        </instancedMesh>

        {/* Cotton-candy & lollipop trees placed inside the real coastline, clear of every landmark */}
        {trees.map((tree, i) =>
          tree.lollipop ? (
            <group key={i} position={[tree.mx, tree.my, tree.mz]} rotation={[0, tree.rotY, 0]} scale={tree.scale}>
              <mesh position={[0, 0.048, 0]} geometry={geometries.lolliStick}>
                <meshStandardMaterial color={candy.cream} roughness={0.35} />
              </mesh>
              <mesh position={[0, 0.104, 0]} rotation={[Math.PI / 2, 0, 0]} geometry={geometries.lolliDisc}>
                <meshStandardMaterial color={tree.color} roughness={0.22} />
              </mesh>
              <mesh position={[0, 0.104, 0]} geometry={geometries.lolliRim}>
                <meshStandardMaterial color={candy.cream} roughness={0.3} />
              </mesh>
            </group>
          ) : (
            <group key={i} position={[tree.mx, tree.my, tree.mz]} rotation={[0, tree.rotY, 0]} scale={tree.scale}>
              <mesh position={[0, 0.034, 0]} geometry={geometries.treeTrunk}>
                <meshStandardMaterial color={candy.gingerbreadDeep} roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.082, 0]} geometry={geometries.treeCanopy}>
                <meshStandardMaterial color={tree.color} roughness={0.62} />
              </mesh>
              <mesh position={[-0.024, 0.072, 0.015]} geometry={geometries.treeCanopySide}>
                <meshStandardMaterial color={candy.cloudPink} roughness={0.68} />
              </mesh>
              <mesh position={[0.023, 0.074, -0.014]} geometry={geometries.treeCanopySide}>
                <meshStandardMaterial color={tree.color} roughness={0.62} />
              </mesh>
            </group>
          ),
        )}

        {/* Signature floating golden Sugar Star with berry-magenta outline rim */}
        <group ref={starRef} position={scenicMini.starBase}>
          <mesh geometry={geometries.star}>
            <meshStandardMaterial
              color={candy.starCore}
              emissive={candy.starGlow}
              emissiveIntensity={1.45}
              roughness={0.16}
              metalness={0.22}
              toneMapped={false}
            />
          </mesh>
          <mesh geometry={geometries.star} scale={1.24}>
            <meshBasicMaterial color={candy.starRim} side={THREE.BackSide} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.115, 0.01, 6, 20]} />
            <meshBasicMaterial color={candy.starBeamTop} transparent opacity={0.85} />
          </mesh>
        </group>

        {/* Drifting pastel hot-air candy balloons */}
        <group ref={balloonsRef}>
          <MiniHotAirBalloon position={[-0.64, 0.96, -0.08]} color={candy.candyPink} stripeColor={candy.cream} scale={1.12} />
          <MiniHotAirBalloon position={[0.08, 1.16, 0.16]} color={candy.candyBlue} stripeColor={candy.candyYellow} scale={1.06} />
          <MiniHotAirBalloon position={[0.58, 0.88, 0.32]} color={candy.candyYellow} stripeColor={candy.strawberryDeep} scale={0.98} />
        </group>
      </group>
    </>
  )
}
