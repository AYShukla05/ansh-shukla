import { BufferAttribute, BufferGeometry, Color } from 'three'

/** Deterministic fast 2D hash in [0, 1) */
function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123
  return s - Math.floor(s)
}

/** Smooth value noise in [0, 1] */
function noise2(x: number, y: number): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const a = hash2(ix, iy)
  const b = hash2(ix + 1, iy)
  const c = hash2(ix, iy + 1)
  const d = hash2(ix + 1, iy + 1)
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
}

/** Standard smooth FBM in [0, 1] */
export function fbm(x: number, y: number, octaves = 4): number {
  let val = 0
  let amp = 0.5
  let freq = 1
  let norm = 0
  for (let i = 0; i < octaves; i++) {
    val += amp * noise2(x * freq, y * freq)
    norm += amp
    amp *= 0.5
    freq *= 2.04
  }
  return val / norm
}

/** Sharp ridged multifractal noise in [0, 1] for knife-edge Himalayan arêtes */
export function ridgedFbm(x: number, y: number, octaves = 5): number {
  let val = 0
  let amp = 0.55
  let freq = 1
  let norm = 0
  let weight = 1
  for (let i = 0; i < octaves; i++) {
    let n = noise2(x * freq, y * freq)
    n = 1.0 - Math.abs(n * 2.0 - 1.0)
    n = n * n * weight
    weight = Math.min(1, Math.max(0.2, n * 1.6))
    val += n * amp
    norm += amp
    freq *= 2.12
    amp *= 0.48
  }
  return Math.min(1, val / norm)
}

export function clamp01(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t
}

export function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0))
  return t * t * (3 - 2 * t)
}

interface ArcGridOptions {
  centerAngle: number
  halfArc: number
  rInner: number
  rOuter: number
  segU: number
  segV: number
  baseY: number
  heightFn: (u: number, v: number, theta: number, r: number) => number
  colorFn: (
    h: number,
    u: number,
    v: number,
    ny: number,
    nx: number,
    nz: number,
    out: Color,
  ) => void
}

function buildCurvedArcTerrain(opts: ArcGridOptions): BufferGeometry {
  const { centerAngle, halfArc, rInner, rOuter, segU, segV, baseY, heightFn, colorFn } = opts
  const cols = segU + 1
  const rows = segV + 1
  const count = cols * rows

  const positions = new Float32Array(count * 3)
  const indices: number[] = []
  const heights = new Float32Array(count)
  const us = new Float32Array(count)
  const vs = new Float32Array(count)

  let ptr = 0
  for (let j = 0; j < rows; j++) {
    const v = j / segV
    const r = rInner + (rOuter - rInner) * v
    for (let i = 0; i < cols; i++) {
      const u = i / segU
      const theta = centerAngle + (u * 2 - 1) * halfArc
      const x = Math.sin(theta) * r
      const z = -Math.cos(theta) * r
      const h = heightFn(u, v, theta, r)
      const y = baseY + h
      positions[ptr * 3] = x
      positions[ptr * 3 + 1] = y
      positions[ptr * 3 + 2] = z
      heights[ptr] = h
      us[ptr] = u
      vs[ptr] = v
      ptr++
    }
  }

  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const a = j * cols + i
      const b = a + 1
      const c = a + cols
      const d = c + 1
      indices.push(a, b, c, b, d, c)
    }
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()

  const normals = geo.getAttribute('normal') as BufferAttribute
  const colors = new Float32Array(count * 3)
  const cTmp = new Color()

  for (let k = 0; k < count; k++) {
    colorFn(
      heights[k],
      us[k],
      vs[k],
      normals.getY(k),
      normals.getX(k),
      normals.getZ(k),
      cTmp,
    )
    colors[k * 3] = cTmp.r
    colors[k * 3 + 1] = cTmp.g
    colors[k * 3 + 2] = cTmp.b
  }
  geo.setAttribute('color', new BufferAttribute(colors, 3))
  return geo
}

/** Smooth V-valley pass factor centered behind Brihadeeswarar Temple (theta = 0) */
function valleyEnvelope(theta: number): number {
  const absT = Math.abs(theta)
  // Low glacial pass directly behind north temple (theta ~ 0)
  // Rising heroically to twin towering massifs around +/-0.42 rad, tapering smoothly at outer flanks
  const centerPass = 0.28 + 0.72 * smoothstep(0.08, 0.42, absT)
  const wingFade = 1 - smoothstep(0.72, 1.08, absT)
  return centerPass * wingFade
}

export interface ArcSpec {
  centerAngle: number
  halfArc: number
  rInner: number
  rOuter: number
}

/** Single source of truth shared by rendered meshes, landmark samplers, and collision height math.
 *  All inner radii sit safely outside sovereign India (Kashmir/Ladakh r<=198, Arunachal r<=231)
 *  so NO outer backdrop mountain ever buries playable terrain or forces the player inside a mesh. */
export const GREATER_HIMALAYA_ARC: ArcSpec = { centerAngle: 0, halfArc: 1.04, rInner: 308, rOuter: 485 }
export const LESSER_HIMALAYA_ARC: ArcSpec = { centerAngle: 0, halfArc: 0.96, rInner: 236, rOuter: 350 }
export const SHIVALIK_ARC: ArcSpec = { centerAngle: 0, halfArc: 0.88, rInner: 204, rOuter: 274 }
// Strictly NW Rajasthan border (theta in [-1.28, -0.72] -> z <= -42, north of Rann of Kutch!)
export const THAR_DUNES_ARC: ArcSpec = { centerAngle: -1.0, halfArc: 0.28, rInner: 146, rOuter: 274 }
export const GHATS_HILLS_ARC: ArcSpec = { centerAngle: Math.PI * 0.36, halfArc: 0.38, rInner: 244, rOuter: 356 }

export interface HimalayaLayerSpec {
  layer: 'greater' | 'lesser' | 'shivalik'
}

export function buildHimalayaLayerGeometry({ layer }: HimalayaLayerSpec): BufferGeometry {
  const cSnowBright = new Color('#f4f8ff')
  const cSnowShadow = new Color('#c9dbf2')
  const cGraniteLight = new Color('#697791')
  const cGraniteDark = new Color('#3b465c')
  const cAlpineScree = new Color('#5b6475')
  const cDeodar = new Color('#264f3a')
  const cDeodarLight = new Color('#356a4b')
  const cMistySlate = new Color('#596c87')
  const cBaseEarth = new Color('#47574c')

  if (layer === 'greater') {
    return buildCurvedArcTerrain({
      centerAngle: GREATER_HIMALAYA_ARC.centerAngle,
      halfArc: GREATER_HIMALAYA_ARC.halfArc,
      rInner: GREATER_HIMALAYA_ARC.rInner,
      rOuter: GREATER_HIMALAYA_ARC.rOuter,
      segU: 132,
      segV: 30,
      baseY: -4.0,
      heightFn: (u, v, theta) => {
        const arcEnv = Math.sin(v * Math.PI)
        const ridgeShape = Math.pow(arcEnv, 0.72)
        const env = valleyEnvelope(theta)
        // Secondary dramatic peaks flanking the central pass
        const mainRidge = ridgedFbm(u * 6.5 + 1.3, v * 3.8 + 0.4, 5)
        const microCrag = ridgedFbm(u * 14.5 + 7.1, v * 9.0 + 2.2, 3)
        // Slight asymmetric twin peak emphasis (NW higher than NE like Nanda Devi / Kanchenjunga)
        const twinBoost =
          Math.exp(-Math.pow((theta + 0.36) / 0.16, 2)) * 48 +
          Math.exp(-Math.pow((theta - 0.38) / 0.17, 2)) * 42 +
          Math.exp(-Math.pow((theta + 0.64) / 0.18, 2)) * 26 +
          Math.exp(-Math.pow((theta - 0.66) / 0.17, 2)) * 24
        const basePass = 38 * smoothstep(0.0, 0.25, arcEnv) * (1 - smoothstep(0.75, 1.05, Math.abs(theta)))
        return (basePass + (mainRidge * 148 + microCrag * 34 + twinBoost) * env) * ridgeShape
      },
      colorFn: (h, u, _v, ny, nx, _nz, out) => {
        const nJit = fbm(u * 18, h * 0.05, 2) * 0.14 - 0.07
        // Steep sheer cliffs expose dark slate granite even at high altitude
        const snowLine = 74 + nJit * 52
        const snowMask = smoothstep(snowLine - 18, snowLine + 24, h) * smoothstep(0.46, 0.76, ny)
        // Sun-facing eastern facets get crisp icy white; western facets cool blue-shadow snow
        const litSlope = clamp01(0.5 + nx * 0.65)
        if (snowMask > 0.02) {
          out.copy(cGraniteDark).lerp(cGraniteLight, clamp01(ny * 1.1))
          const snowCol = cSnowShadow.clone().lerp(cSnowBright, litSlope * 0.75 + 0.25)
          out.lerp(snowCol, snowMask)
        } else {
          const elevT = smoothstep(10, 95, h)
          out.copy(cMistySlate).lerp(cGraniteDark, elevT * 0.65)
          out.lerp(cGraniteLight, smoothstep(0.55, 0.85, ny) * 0.45)
        }
      },
    })
  }

  if (layer === 'lesser') {
    return buildCurvedArcTerrain({
      centerAngle: LESSER_HIMALAYA_ARC.centerAngle,
      halfArc: LESSER_HIMALAYA_ARC.halfArc,
      rInner: LESSER_HIMALAYA_ARC.rInner,
      rOuter: LESSER_HIMALAYA_ARC.rOuter,
      segU: 108,
      segV: 24,
      baseY: -3.2,
      heightFn: (u, v, theta) => {
        const arcEnv = Math.sin(v * Math.PI)
        const env = (0.34 + 0.66 * smoothstep(0.06, 0.38, Math.abs(theta))) * (1 - smoothstep(0.7, 0.98, Math.abs(theta)))
        const n = ridgedFbm(u * 5.8 + 4.2, v * 3.4 + 1.9, 4)
        const detail = fbm(u * 12.0 + 0.8, v * 6.0, 3)
        // Dramatic shoulder platform near theta ~ -0.44 for Ladakh cliffside monastery
        const shoulderBoost = Math.exp(-Math.pow((theta + 0.41) / 0.14, 2) - Math.pow((v - 0.36) / 0.18, 2)) * 22
        return (n * 76 + detail * 18 + shoulderBoost) * Math.pow(arcEnv, 0.82) * env
      },
      colorFn: (h, u, _v, ny, _nx, _nz, out) => {
        const treeLine = 42 + fbm(u * 15, h * 0.08, 2) * 14
        const snowDust = smoothstep(58, 86, h) * smoothstep(0.56, 0.82, ny)
        const greenMask = 1 - smoothstep(treeLine - 10, treeLine + 12, h)
        out.copy(cAlpineScree).lerp(cGraniteLight, smoothstep(0.45, 0.8, ny) * 0.35)
        out.lerp(cDeodar.clone().lerp(cDeodarLight, smoothstep(0.5, 0.9, ny) * 0.6), greenMask * 0.78)
        out.lerp(cSnowShadow, snowDust * 0.82)
      },
    })
  }

  // Shivalik low green foothills wrapping directly behind the prayer flags
  return buildCurvedArcTerrain({
    centerAngle: SHIVALIK_ARC.centerAngle,
    halfArc: SHIVALIK_ARC.halfArc,
    rInner: SHIVALIK_ARC.rInner,
    rOuter: SHIVALIK_ARC.rOuter,
    segU: 84,
    segV: 18,
    baseY: -2.4,
    heightFn: (u, v, theta) => {
      const arcEnv = Math.sin(v * Math.PI)
      // Open low notch directly behind Brihadeeswarar for the glacial waterfall cascade
      const notch = 0.25 + 0.75 * smoothstep(0.05, 0.22, Math.abs(theta))
      const edgeFade = 1 - smoothstep(0.68, 0.92, Math.abs(theta))
      const n = fbm(u * 7.2 + 2.7, v * 3.1 + 5.1, 4)
      const r = ridgedFbm(u * 5.0 + 1.1, v * 2.5, 3)
      return (n * 24 + r * 18) * arcEnv * notch * edgeFade
    },
    colorFn: (h, _u, _v, ny, _nx, _nz, out) => {
      const rock = smoothstep(22, 38, h) * (1 - smoothstep(0.55, 0.82, ny))
      out.copy(cBaseEarth).lerp(cDeodarLight, smoothstep(4, 18, h) * 0.75)
      out.lerp(cDeodar, 1 - smoothstep(0.58, 0.9, ny))
      out.lerp(cAlpineScree, rock * 0.85)
    },
  })
}

/**
 * Sample the exact height of the Lesser Himalayan shoulder (for grounding
 * the cliffside Ladakh monastery & deodar cedars with zero floating gaps).
 */
export function getLesserRidgePoint(theta: number, v: number): [number, number, number] {
  const { rInner, rOuter, halfArc } = LESSER_HIMALAYA_ARC
  const r = rInner + (rOuter - rInner) * v
  const u = (theta / halfArc + 1) * 0.5
  const arcEnv = Math.sin(v * Math.PI)
  const env = (0.34 + 0.66 * smoothstep(0.06, 0.38, Math.abs(theta))) * (1 - smoothstep(0.7, 0.98, Math.abs(theta)))
  const n = ridgedFbm(u * 5.8 + 4.2, v * 3.4 + 1.9, 4)
  const detail = fbm(u * 12.0 + 0.8, v * 6.0, 3)
  const shoulderBoost = Math.exp(-Math.pow((theta + 0.41) / 0.14, 2) - Math.pow((v - 0.36) / 0.18, 2)) * 22
  const h = (n * 76 + detail * 18 + shoulderBoost) * Math.pow(arcEnv, 0.82) * env
  return [Math.sin(theta) * r, -3.2 + h, -Math.cos(theta) * r]
}

/**
 * Sample the Shivalik low foothill height for grounding deodar cedar clusters.
 */
export function getShivalikPoint(theta: number, v: number): [number, number, number] {
  const { rInner, rOuter, halfArc } = SHIVALIK_ARC
  const r = rInner + (rOuter - rInner) * v
  const u = (theta / halfArc + 1) * 0.5
  const arcEnv = Math.sin(v * Math.PI)
  const notch = 0.25 + 0.75 * smoothstep(0.05, 0.22, Math.abs(theta))
  const edgeFade = 1 - smoothstep(0.68, 0.92, Math.abs(theta))
  const n = fbm(u * 7.2 + 2.7, v * 3.1 + 5.1, 4)
  const rN = ridgedFbm(u * 5.0 + 1.1, v * 2.5, 3)
  const h = (n * 24 + rN * 18) * arcEnv * notch * edgeFade
  return [Math.sin(theta) * r, -2.4 + h, -Math.cos(theta) * r]
}

/**
 * Sculpted Thar Desert crescent barchan dunes replacing smooth sphere blobs
 * along the western horizon (sharp wind-carved sand crests + warm slip-face shades).
 */
export function buildTharDunesGeometry(): BufferGeometry {
  const cSunCrest = new Color('#edd08e')
  const cWarmSand = new Color('#dfb06c')
  const cSlipFace = new Color('#be8441')
  const cDeepShade = new Color('#9e6931')

  return buildCurvedArcTerrain({
    centerAngle: THAR_DUNES_ARC.centerAngle,
    halfArc: THAR_DUNES_ARC.halfArc,
    rInner: THAR_DUNES_ARC.rInner,
    rOuter: THAR_DUNES_ARC.rOuter,
    segU: 72,
    segV: 26,
    baseY: -2.2,
    heightFn: (u, v) => {
      const arcEnv = Math.sin(v * Math.PI)
      const uFade = Math.sin(u * Math.PI)
      // Asymmetric sinuous barchan dune waves (curved by desert winds)
      const warp = fbm(u * 3.5 + 1.2, v * 2.8 + 0.5, 3) * 0.55
      const duneA = Math.pow(1 - Math.abs(Math.sin((u * 3.6 + warp) * Math.PI)), 1.55)
      const duneB = Math.pow(1 - Math.abs(Math.sin((v * 2.5 - warp * 0.8 + u * 0.9) * Math.PI)), 1.8)
      const roll = fbm(u * 6.0, v * 4.5, 2) * 8
      return (duneA * 22 + duneB * 18 + roll) * Math.pow(arcEnv, 0.72) * Math.pow(uFade, 0.55)
    },
    colorFn: (h, _u, _v, ny, nx, _nz, out) => {
      const slipT = clamp01(0.5 - nx * 0.95)
      const crest = smoothstep(14, 34, h)
      out.copy(cWarmSand).lerp(cSlipFace, slipT * 0.72)
      out.lerp(cDeepShade, (1 - smoothstep(0.65, 0.96, ny)) * 0.45)
      out.lerp(cSunCrest, crest * (1 - slipT * 0.55) * 0.65)
    },
  })
}

/**
 * Sculpted Western Ghats / Munnar emerald tea-plantation hills along the
 * eastern horizon with subtle terraced contour ridges & misty forest crowns.
 */
export function buildGhatsHillsGeometry(): BufferGeometry {
  const cLush = new Color('#2e6c3b')
  const cBrightTea = new Color('#4d8e46')
  const cDarkForest = new Color('#1f4c30')
  const cMistCrown = new Color('#36685b')

  return buildCurvedArcTerrain({
    centerAngle: GHATS_HILLS_ARC.centerAngle,
    halfArc: GHATS_HILLS_ARC.halfArc,
    rInner: GHATS_HILLS_ARC.rInner,
    rOuter: GHATS_HILLS_ARC.rOuter,
    segU: 72,
    segV: 26,
    baseY: -2.2,
    heightFn: (u, v) => {
      const arcEnv = Math.sin(v * Math.PI)
      const uFade = Math.sin(u * Math.PI)
      const base = fbm(u * 4.8 + 3.1, v * 3.2 + 2.2, 4)
      const rolling = fbm(u * 9.5, v * 6.5, 3) * 0.35
      const raw = (base * 38 + rolling * 18) * Math.pow(arcEnv, 0.75) * Math.pow(uFade, 0.55)
      // Subtle stepped tea-estate contour terraces along lower/mid slopes
      const terrace = Math.round(raw / 3.8) * 3.8
      return raw * 0.78 + terrace * 0.22
    },
    colorFn: (h, _u, _v, ny, _nx, _nz, out) => {
      // Subtle alternating light/dark tea row bands by height
      const band = Math.sin(h * 1.45) * 0.5 + 0.5
      out.copy(cDarkForest).lerp(cLush, smoothstep(4, 24, h))
      out.lerp(cBrightTea, band * 0.28 * smoothstep(0.6, 0.94, ny))
      out.lerp(cMistCrown, smoothstep(28, 44, h) * 0.52)
    },
  })
}

/** Sample exact world point on the sculpted western Thar / Aravalli ridge */
export function getTharPoint(u: number, v: number): [number, number, number] {
  const { centerAngle, halfArc, rInner, rOuter } = THAR_DUNES_ARC
  const theta = centerAngle + (u * 2 - 1) * halfArc
  const r = rInner + (rOuter - rInner) * v
  const arcEnv = Math.sin(v * Math.PI)
  const uFade = Math.sin(u * Math.PI)
  const warp = fbm(u * 3.5 + 1.2, v * 2.8 + 0.5, 3) * 0.55
  const duneA = Math.pow(1 - Math.abs(Math.sin((u * 3.6 + warp) * Math.PI)), 1.55)
  const duneB = Math.pow(1 - Math.abs(Math.sin((v * 2.5 - warp * 0.8 + u * 0.9) * Math.PI)), 1.8)
  const roll = fbm(u * 6.0, v * 4.5, 2) * 8
  const h = (duneA * 22 + duneB * 18 + roll) * Math.pow(arcEnv, 0.72) * Math.pow(uFade, 0.55)
  return [Math.sin(theta) * r, -2.2 + h, -Math.cos(theta) * r]
}

/** Sample exact world point on the sculpted eastern Western Ghats / tea-estate hills */
export function getGhatsPoint(u: number, v: number): [number, number, number] {
  const { centerAngle, halfArc, rInner, rOuter } = GHATS_HILLS_ARC
  const theta = centerAngle + (u * 2 - 1) * halfArc
  const r = rInner + (rOuter - rInner) * v
  const arcEnv = Math.sin(v * Math.PI)
  const uFade = Math.sin(u * Math.PI)
  const base = fbm(u * 4.8 + 3.1, v * 3.2 + 2.2, 4)
  const rolling = fbm(u * 9.5, v * 6.5, 3) * 0.35
  const raw = (base * 38 + rolling * 18) * Math.pow(arcEnv, 0.75) * Math.pow(uFade, 0.55)
  const terrace = Math.round(raw / 3.8) * 3.8
  const h = raw * 0.78 + terrace * 0.22
  return [Math.sin(theta) * r, -2.2 + h, -Math.cos(theta) * r]
}

/** Exact analytical terrain height across the sculpted Shivalik, Lesser/Greater Himalayas,
 *  western Thar barchan dunes, and eastern Ghats hills — synced identically via ARC_SPECS! */
export function getOuterBiomeHeight(x: number, z: number): number {
  const r = Math.hypot(x, z)
  if (r < 144) return -2
  const theta = Math.atan2(x, -z) // 0 = North (-Z), +PI/2 = East (+X), -PI/2 = West (-X)
  let maxH = -2

  // 1. Shivalik Foothills (north arc)
  if (
    r >= SHIVALIK_ARC.rInner &&
    r <= SHIVALIK_ARC.rOuter &&
    Math.abs(theta - SHIVALIK_ARC.centerAngle) <= SHIVALIK_ARC.halfArc
  ) {
    const v = (r - SHIVALIK_ARC.rInner) / (SHIVALIK_ARC.rOuter - SHIVALIK_ARC.rInner)
    const u = ((theta - SHIVALIK_ARC.centerAngle) / SHIVALIK_ARC.halfArc + 1) * 0.5
    const arcEnv = Math.sin(v * Math.PI)
    const notch = 0.25 + 0.75 * smoothstep(0.05, 0.22, Math.abs(theta))
    const edgeFade = 1 - smoothstep(0.68, 0.92, Math.abs(theta))
    const n = fbm(u * 7.2 + 2.7, v * 3.1 + 5.1, 4)
    const rN = ridgedFbm(u * 5.0 + 1.1, v * 2.5, 3)
    const h = -2.4 + (n * 24 + rN * 18) * arcEnv * notch * edgeFade
    if (h > maxH) maxH = h
  }

  // 2. Lesser Himalayas (mid north arc)
  if (
    r >= LESSER_HIMALAYA_ARC.rInner &&
    r <= LESSER_HIMALAYA_ARC.rOuter &&
    Math.abs(theta - LESSER_HIMALAYA_ARC.centerAngle) <= LESSER_HIMALAYA_ARC.halfArc
  ) {
    const v = (r - LESSER_HIMALAYA_ARC.rInner) / (LESSER_HIMALAYA_ARC.rOuter - LESSER_HIMALAYA_ARC.rInner)
    const u = ((theta - LESSER_HIMALAYA_ARC.centerAngle) / LESSER_HIMALAYA_ARC.halfArc + 1) * 0.5
    const arcEnv = Math.sin(v * Math.PI)
    const env = (0.34 + 0.66 * smoothstep(0.06, 0.38, Math.abs(theta))) * (1 - smoothstep(0.7, 0.98, Math.abs(theta)))
    const n = ridgedFbm(u * 5.8 + 4.2, v * 3.4 + 1.9, 4)
    const detail = fbm(u * 12.0 + 0.8, v * 6.0, 3)
    const shoulderBoost = Math.exp(-Math.pow((theta + 0.41) / 0.14, 2) - Math.pow((v - 0.36) / 0.18, 2)) * 22
    const h = -3.2 + (n * 76 + detail * 18 + shoulderBoost) * Math.pow(arcEnv, 0.82) * env
    if (h > maxH) maxH = h
  }

  // 3. Greater Himalayas (far north massif)
  if (
    r >= GREATER_HIMALAYA_ARC.rInner &&
    r <= GREATER_HIMALAYA_ARC.rOuter &&
    Math.abs(theta - GREATER_HIMALAYA_ARC.centerAngle) <= GREATER_HIMALAYA_ARC.halfArc
  ) {
    const v = (r - GREATER_HIMALAYA_ARC.rInner) / (GREATER_HIMALAYA_ARC.rOuter - GREATER_HIMALAYA_ARC.rInner)
    const u = ((theta - GREATER_HIMALAYA_ARC.centerAngle) / GREATER_HIMALAYA_ARC.halfArc + 1) * 0.5
    const arcEnv = Math.sin(v * Math.PI)
    const ridgeShape = Math.pow(arcEnv, 0.72)
    const env = valleyEnvelope(theta)
    const mainRidge = ridgedFbm(u * 6.5 + 1.3, v * 3.8 + 0.4, 5)
    const microCrag = ridgedFbm(u * 14.5 + 7.1, v * 9.0 + 2.2, 3)
    const twinBoost =
      Math.exp(-Math.pow((theta + 0.36) / 0.16, 2)) * 48 +
      Math.exp(-Math.pow((theta - 0.38) / 0.17, 2)) * 42 +
      Math.exp(-Math.pow((theta + 0.64) / 0.18, 2)) * 26 +
      Math.exp(-Math.pow((theta - 0.66) / 0.17, 2)) * 24
    const basePass = 38 * smoothstep(0.0, 0.25, arcEnv) * (1 - smoothstep(0.75, 1.05, Math.abs(theta)))
    const h = -4.0 + (basePass + (mainRidge * 148 + microCrag * 34 + twinBoost) * env) * ridgeShape
    if (h > maxH) maxH = h
  }

  // 4. Western Thar Desert dunes
  const dWest = theta - THAR_DUNES_ARC.centerAngle
  if (r >= THAR_DUNES_ARC.rInner && r <= THAR_DUNES_ARC.rOuter && Math.abs(dWest) <= THAR_DUNES_ARC.halfArc) {
    const v = (r - THAR_DUNES_ARC.rInner) / (THAR_DUNES_ARC.rOuter - THAR_DUNES_ARC.rInner)
    const u = (dWest / THAR_DUNES_ARC.halfArc + 1) * 0.5
    const arcEnv = Math.sin(v * Math.PI)
    const uFade = Math.sin(u * Math.PI)
    const warp = fbm(u * 3.5 + 1.2, v * 2.8 + 0.5, 3) * 0.55
    const duneA = Math.pow(1 - Math.abs(Math.sin((u * 3.6 + warp) * Math.PI)), 1.55)
    const duneB = Math.pow(1 - Math.abs(Math.sin((v * 2.5 - warp * 0.8 + u * 0.9) * Math.PI)), 1.8)
    const roll = fbm(u * 6.0, v * 4.5, 2) * 8
    const h = -2.2 + (duneA * 22 + duneB * 18 + roll) * Math.pow(arcEnv, 0.72) * Math.pow(uFade, 0.55)
    if (h > maxH) maxH = h
  }

  // 5. Eastern Ghats / North-East misty hills (cleanly east of Arunachal border!)
  const dEast = theta - GHATS_HILLS_ARC.centerAngle
  if (r >= GHATS_HILLS_ARC.rInner && r <= GHATS_HILLS_ARC.rOuter && Math.abs(dEast) <= GHATS_HILLS_ARC.halfArc) {
    const v = (r - GHATS_HILLS_ARC.rInner) / (GHATS_HILLS_ARC.rOuter - GHATS_HILLS_ARC.rInner)
    const u = (dEast / GHATS_HILLS_ARC.halfArc + 1) * 0.5
    const arcEnv = Math.sin(v * Math.PI)
    const uFade = Math.sin(u * Math.PI)
    const base = fbm(u * 4.8 + 3.1, v * 3.2 + 2.2, 4)
    const rolling = fbm(u * 9.5, v * 6.5, 3) * 0.35
    const raw = (base * 38 + rolling * 18) * Math.pow(arcEnv, 0.75) * Math.pow(uFade, 0.55)
    const terrace = Math.round(raw / 3.8) * 3.8
    const h = -2.2 + (raw * 0.78 + terrace * 0.22)
    if (h > maxH) maxH = h
  }

  return maxH
}

/**
 * Shared analytical height for the Eurasian / South Asian continent north of Sir Creek & Sundarbans.
 * Used identically by both `buildContinentalLandGeometry` AND `getTerrainHeight` so riding across
 * Kashmir, Ladakh, Aksai Chin, Tibet foothills, and Arunachal NEVER drops through the mesh!
 */
export function getContinentalHeight(x: number, z: number): number {
  // Curved southern shoreline limit marking the REAL ocean boundary:
  // west of India (Sir Creek z ~ -32) -> north of mainland -> east of India (Sundarbans z ~ -10)
  const westT = smoothstep(-24, 140, x)
  const coastZLimit = -32 + westT * 22
  if (z >= coastZLimit) {
    return -1.35
  }

  const landFade = smoothstep(coastZLimit, coastZLimit - 14, z)
  // Solid continental base always safely above sea level (-0.88) to eliminate water peeking under mountains
  let h = 0.08 + fbm(x * 0.014 + 1.2, z * 0.014 + 3.4, 3) * 1.15

  // 1. NW Rajasthan / Sindh continuous golden Thar Desert dunes (strictly north of Rann of Kutch!)
  if (x < -82 && z < -42) {
    const desertW = smoothstep(-82, -118, x) * smoothstep(-42, -62, z)
    const warp = fbm(x * 0.025, z * 0.025, 2) * 3.0
    const dune = Math.pow(Math.sin(x * 0.075 + warp) * 0.5 + 0.5, 1.4) * 8.5
    const farLift = smoothstep(-150, -340, x) * 14.0
    h = Math.max(h, (dune + farLift) * desertW)
  }

  // 2. Northern Himalayan continuous foothills & SOLID elevated Tibetan Plateau (zero water beneath!)
  if (z < -92 && x > -185 && x < 310) {
    const northT = smoothstep(-92, -148, z)
    const ridge = ridgedFbm(x * 0.016 + 2.3, z * 0.018 + 1.7, 4)
    const foot = fbm(x * 0.013 + 5.1, z * 0.013 + 4.3, 3)
    const tibetRamp = smoothstep(-165, -245, z) * 9.5
    const mtn = (tibetRamp + Math.pow(ridge, 1.22) * 28.0 + foot * 7.5) * northT
    h = Math.max(h, mtn)
  }

  // 3. Solid Tibetan high steppe & Trans-Himalayan floor across the ENTIRE far north/NE border
  if (z < -150) {
    const plateauT = smoothstep(-150, -210, z)
    const steppe = fbm(x * 0.01 + 4.4, z * 0.01 + 2.1, 3) * 6.5
    h = Math.max(h, 4.2 + plateauT * 10.5 + steppe)
  }

  // 4. Far-west / NW mountains (Balochistan / Hindu Kush behind Punjab)
  if (x < -120 && z < -130) {
    const nwT = smoothstep(-120, -210, x) * smoothstep(-130, -190, z)
    const nwRidge = ridgedFbm(x * 0.018 + 9.2, z * 0.018 + 4.1, 4)
    h = Math.max(h, nwRidge * 38.0 * nwT)
  }

  // 5. NE forested hills (Myanmar / Bhutan / eastern Tibet borderlands — zero ocean gap east of Arunachal!)
  if (x > 110 && z < -10) {
    const neFloor = smoothstep(110, 148, x) * smoothstep(-10, -28, z) * 1.6
    const neT = smoothstep(154, 206, x) * smoothstep(-10, -38, z)
    const hill = fbm(x * 0.018 + 3.7, z * 0.018 + 8.1, 3)
    const ridge = ridgedFbm(x * 0.02 + 1.4, z * 0.02 + 2.9, 3)
    h = Math.max(h, neFloor + (hill * 16.0 + ridge * 14.0) * neT)
  }

  // 6. Lush flat Punjab five-river plains (keep low & fertile for mustard fields & rivers!)
  const punjabMask =
    Math.exp(-Math.pow((x + 84) / 46, 2) - Math.pow((z + 110) / 34, 2))
  if (punjabMask > 0.35 && z > -152) {
    h = h * (1 - punjabMask * 0.65) + 0.14 * (punjabMask * 0.65)
  }

  // Smooth drop to sea level ONLY along the southern Gujarat/Bengal ocean border
  return -1.35 * (1 - landFade) + h * landFade
}

/**
 * Continuous Eurasian / South Asian continental landmass spanning north of
 * Sir Creek (Gujarat coast z ~ -32) and Sundarbans (Bengal coast z ~ -10).
 * Solid across Tibet, Kashmir, Ladakh, Nepal, Bhutan, Arunachal & Myanmar —
 * zero water bodies peeking underneath the Himalayas!
 */
export function buildContinentalLandGeometry(
  isInsideIndia: (x: number, z: number) => boolean,
): BufferGeometry {
  const segX = 128
  const segZ = 96
  const minX = -540
  const maxX = 540
  const minZ = -520
  const maxZ = 10

  const cols = segX + 1
  const rows = segZ + 1
  const count = cols * rows
  const positions = new Float32Array(count * 3)
  const heights = new Float32Array(count)
  const indices: number[] = []

  let ptr = 0
  for (let j = 0; j < rows; j++) {
    const vz = j / segZ
    const z = minZ + (maxZ - minZ) * vz
    for (let i = 0; i < cols; i++) {
      const vx = i / segX
      const x = minX + (maxX - minX) * vx

      const westT = smoothstep(-24, 140, x)
      const coastZLimit = -32 + westT * 22

      let y = -1.35
      if (z < coastZLimit) {
        const contH = getContinentalHeight(x, z)
        // Inside India's playable heartland, keep continental mesh safely recessed under flatland
        // AND avoid tall border ramp walls adjacent to Bengal/Assam/NE terrain
        const inNE = x > 100 && z > -76
        y = isInsideIndia(x, z) ? Math.min(contH, -0.22) : inNE ? Math.min(contH, 1.8) : contH
      }

      positions[ptr * 3] = x
      positions[ptr * 3 + 1] = y
      positions[ptr * 3 + 2] = z
      heights[ptr] = y
      ptr++
    }
  }

  for (let j = 0; j < segZ; j++) {
    for (let i = 0; i < segX; i++) {
      const a = j * cols + i
      const b = a + 1
      const c = a + cols
      const d = c + 1
      // Keep every continental quad above seafloor so NO water gap can ever open under Tibet/Himalayas/NE
      if (heights[a] > -0.92 || heights[b] > -0.92 || heights[c] > -0.92 || heights[d] > -0.92) {
        indices.push(a, c, b, b, c, d)
      }
    }
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()

  const normals = geo.getAttribute('normal') as BufferAttribute
  const colors = new Float32Array(count * 3)

  const cGrass = new Color('#3f7843')
  const cPunjabCrop = new Color('#7ba34b')
  const cMustard = new Color('#d9b44a')
  const cThar = new Color('#dfb06c')
  const cTharCrest = new Color('#edd08e')
  const cTibetSteppe = new Color('#8d8473')
  const cDeodar = new Color('#26543a')
  const cForestNE = new Color('#235c36')
  const cRock = new Color('#5f6b7a')
  const cSnow = new Color('#eef4fb')
  const cTmp = new Color()

  for (let k = 0; k < count; k++) {
    const x = positions[k * 3]
    const y = positions[k * 3 + 1]
    const z = positions[k * 3 + 2]
    const ny = Math.max(0, normals.getY(k))
    const n = fbm(x * 0.03 + 1.5, z * 0.03 + 2.7, 2)

    cTmp.copy(cGrass).lerp(cDeodar, n * 0.35)

    // Punjab fertile agricultural patchwork: emerald wheat + golden mustard stripes!
    const punjab = Math.exp(-Math.pow((x + 84) / 50, 2) - Math.pow((z + 110) / 36, 2))
    if (punjab > 0.12) {
      const fieldStripe = Math.sin(x * 0.16 + Math.cos(z * 0.12) * 1.4) * 0.5 + 0.5
      const cropCol = cPunjabCrop.clone().lerp(cMustard, fieldStripe * 0.58)
      cTmp.lerp(cropCol, punjab * 0.88)
    }

    // NW Thar Desert continuous warm ochre sand & bright wind-swept crests (strictly north of Rann!)
    const desert = (1 - smoothstep(-105, -62, x)) * smoothstep(-42, -66, z) * (1 - punjab * 0.6)
    if (desert > 0.02) {
      const sandCol = cThar.clone().lerp(cTharCrest, smoothstep(2.5, 11.0, y) * 0.65)
      cTmp.lerp(sandCol, clamp01(desert))
    }

    // Arid high-altitude Tibetan Plateau ochre-slate steppe north of the Himalayas
    const tibetMask = smoothstep(-168, -225, z) * smoothstep(-120, -40, x) * (1 - smoothstep(180, 280, x))
    if (tibetMask > 0.02) {
      cTmp.lerp(cTibetSteppe, tibetMask * 0.72)
    }

    // NE misty emerald forest hills (Myanmar, Bhutan & eastern borders)
    const eastHills = smoothstep(104, 148, x) * smoothstep(-8, -32, z)
    if (eastHills > 0.02) {
      cTmp.lerp(cForestNE, eastHills * 0.82)
    }

    // Himalayan elevation ramp: pine foothills -> slate granite -> snow crests
    if (y > 3.5) {
      cTmp.lerp(cDeodar, smoothstep(3.5, 11.0, y) * 0.72 * (1 - tibetMask * 0.6))
      cTmp.lerp(cRock, smoothstep(11.0, 21.0, y) * (0.45 + 0.55 * (1 - smoothstep(0.58, 0.86, ny))))
      cTmp.lerp(cSnow, smoothstep(22.0, 31.0, y) * smoothstep(0.52, 0.82, ny) * 0.92)
    }

    colors[k * 3] = cTmp.r
    colors[k * 3 + 1] = cTmp.g
    colors[k * 3 + 2] = cTmp.b
  }
  geo.setAttribute('color', new BufferAttribute(colors, 3))
  return geo
}
