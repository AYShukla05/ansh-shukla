import { getCoastDistance, getIslandAt, isInsideIndiaMainland, isOnCoastalBoardwalk } from './peninsulaShape'
import { fbm, getContinentalHeight, getOuterBiomeHeight, ridgedFbm, smoothstep } from './terrainBiomes'

/** Monument plazas, avenues & boardwalks kept smoothly flat so buildings never float or sink. */
const FLAT_PLAZAS: readonly { x: number; z: number; inner: number; outer: number }[] = [
  // Arrival Arch & Central Pushkarani Court
  { x: 0, z: 44, inner: 16, outer: 28 },
  { x: 0, z: 8, inner: 24, outer: 38 },
  // Relocated geographically accurate monuments
  { x: 22, z: 76, inner: 18, outer: 30 }, // Brihadeeswarar (Tamil Nadu South)
  { x: 0, z: 104, inner: 15, outer: 27 }, // Meenakshi Gopuram (Madurai South)
  { x: -38, z: -68, inner: 15, outer: 25 }, // Jantar Mantar (Jaipur, Rajasthan)
  { x: -30, z: -82, inner: 14, outer: 24 }, // Hawa Mahal (Jaipur, Rajasthan)
  { x: 56, z: 40, inner: 15, outer: 26 }, // Konark Sun Temple (Odisha East)
  { x: -54, z: 40, inner: 16, outer: 28 }, // Kailasa Temple (Ellora, Maharashtra)
  { x: 0, z: -68, inner: 15, outer: 27 }, // Kedarnath Shrine (North Himalayan Crown)
  { x: -2, z: -32, inner: 13, outer: 22 }, // Great Sanchi Stupa (Central Madhya Pradesh)
  { x: 74, z: -14, inner: 13, outer: 22 }, // Bishnupur Terracotta Temple (Bengal East)
  { x: -94, z: -34, inner: 11, outer: 17 }, // Great Rann of Kutch shimmering salt flat
  { x: -68, z: -28, inner: 10.5, outer: 17 }, // Modhera Sun Temple & Surya Kund (North Gujarat)
  { x: -84, z: 4, inner: 7.5, outer: 13 }, // Gir Forest Lion Sanctuary (Kathiawar, Gujarat)
  { x: -50, z: -8, inner: 6, outer: 11 }, // Monument of Unity (Kevadia, Narmada Bank)
  { x: 0, z: -102, inner: 9, outer: 17 }, // Rope bridge trailhead
  { x: 74, z: -56, inner: 10, outer: 18 }, // Sikkim Pagoda hillside terrace
  { x: 96, z: -72, inner: 12, outer: 22 }, // Darjeeling–Sikkim Himalayan Toy Train foothills
  { x: 180, z: -82, inner: 11, outer: 19 }, // Tawang Monastery (Arunachal Pradesh)
]

export interface IndiaLakeSpec {
  id: string
  name: string
  cx: number
  cz: number
  rx: number
  rz: number
  rot: number
  waterY: number
  color: string
}

/** Iconic lakes carved naturally into India's terrain: Himalayan alpine, desert oasis & coastal lagoon. */
export const INDIA_LAKES: readonly IndiaLakeSpec[] = [
  { id: 'pangong', name: 'Pangong & Dal Alpine Lake', cx: 14, cz: -96, rx: 7.4, rz: 4.4, rot: -0.22, waterY: 0.22, color: '#0ea5c6' },
  { id: 'pichola', name: 'Lake Pichola Oasis', cx: -56, cz: -50, rx: 6.8, rz: 4.5, rot: 0.28, waterY: 0.12, color: '#148ea8' },
  { id: 'chilika', name: 'Chilika Coastal Lagoon', cx: 64, cz: 16, rx: 7.8, rz: 4.8, rot: -0.42, waterY: 0.1, color: '#0f8c94' },
]

export interface IndiaRiverSpec {
  id: string
  name: string
  shortName: string
  sacred: boolean
  width: number
  waterY: number
  color: string
  points: readonly (readonly [number, number])[]
  /** Optional world position [x, z] & yaw for a carved sandstone riverbank plaque + map label. */
  labelAt: readonly [number, number]
  plaqueOffset: readonly [number, number]
  plaqueYaw: number
}

/**
 * The 7 Sacred Rivers of India (Sapta Nadi: Ganga, Yamuna, Saraswati, Sindhu, Narmada,
 * Godavari, Kaveri) plus Brahmaputra & Mahanadi — projected from real India geography.
 */
export const INDIA_RIVERS: readonly IndiaRiverSpec[] = [
  {
    id: 'sindhu',
    name: 'Sindhu (Indus)',
    shortName: 'SINDHU',
    sacred: true,
    width: 4.8,
    waterY: 0.16,
    color: '#1b9bb0',
    points: [
      [14, -152],
      [-7, -158],
      [-26, -152],
      [-37, -138],
      [-38, -124],
      [-52, -104],
      [-74, -92],
    ],
    labelAt: [-26, -158],
    plaqueOffset: [5.5, 2.5],
    plaqueYaw: 0.35,
  },
  {
    id: 'saraswati',
    name: 'Saraswati River (Vedic)',
    shortName: 'SARASWATI',
    sacred: true,
    width: 4.0,
    waterY: 0.16,
    color: '#38bdf8',
    points: [
      [-14, -108],
      [-22, -96],
      [-34, -84],
      [-48, -68],
      [-64, -52],
      [-80, -39],
      [-92, -33],
    ],
    labelAt: [-65, -45],
    plaqueOffset: [5.0, 4.0],
    plaqueYaw: 0.55,
  },
  {
    id: 'ganga',
    name: 'Sacred Ganga',
    shortName: 'GANGA',
    sacred: true,
    width: 6.4,
    waterY: 0.17,
    color: '#0ea5b7',
    points: [
      [8, -120],
      [12, -96],
      [24, -74],
      [41, -53],
      [54, -52],
      [78, -55],
      [98, -42],
      [112, -22],
      [116, -8],
    ],
    labelAt: [62, -31],
    plaqueOffset: [-6.8, -1.0],
    plaqueYaw: 0.35,
  },
  {
    id: 'yamuna',
    name: 'Sacred Yamuna',
    shortName: 'YAMUNA',
    sacred: true,
    width: 5.0,
    waterY: 0.16,
    color: '#0284c7',
    points: [
      [-6, -118],
      [-11, -92],
      [2, -74],
      [22, -62],
      [41, -53],
    ],
    labelAt: [-20, -110],
    plaqueOffset: [-5.8, 1.5],
    plaqueYaw: 0.25,
  },
  {
    id: 'narmada',
    name: 'Sacred Narmada',
    shortName: 'NARMADA',
    sacred: true,
    width: 5.4,
    waterY: 0.15,
    color: '#0d9488',
    points: [
      [38, -20],
      [12, -16],
      [-18, -13],
      [-46, -10],
      [-64, -7],
    ],
    labelAt: [-28, -9],
    plaqueOffset: [0, 6.2],
    plaqueYaw: 0.08,
  },
  {
    id: 'godavari',
    name: 'Sacred Godavari',
    shortName: 'GODAVARI',
    sacred: true,
    width: 5.0,
    waterY: 0.15,
    color: '#0f766e',
    points: [
      [-48, 12],
      [-22, 22],
      [8, 34],
      [38, 48],
      [54, 54],
    ],
    labelAt: [4, 32],
    plaqueOffset: [2.5, 6.0],
    plaqueYaw: -0.35,
  },
  {
    id: 'kaveri',
    name: 'Sacred Kaveri',
    shortName: 'KAVERI',
    sacred: true,
    width: 4.6,
    waterY: 0.15,
    color: '#0891b2',
    points: [
      [-28, 103],
      [-10, 114],
      [10, 123],
      [28, 127],
    ],
    labelAt: [28, 116],
    plaqueOffset: [-2.0, -5.6],
    plaqueYaw: 0.3,
  },
  {
    id: 'brahmaputra',
    name: 'Brahmaputra River',
    shortName: 'BRAHMAPUTRA',
    sacred: false,
    width: 5.4,
    waterY: 0.16,
    color: '#1396a6',
    points: [
      [194, -60],
      [176, -56],
      [152, -55],
      [130, -48],
      [118, -36],
      [114, -18],
    ],
    labelAt: [148, -53],
    plaqueOffset: [0, 6.4],
    plaqueYaw: -0.25,
  },
  {
    id: 'mahanadi',
    name: 'Mahanadi River',
    shortName: 'MAHANADI',
    sacred: false,
    width: 4.0,
    waterY: 0.14,
    color: '#118f9a',
    points: [
      [44, 6],
      [64, 12],
      [80, 10],
      [94, 12],
    ],
    labelAt: [68, 11],
    plaqueOffset: [0, 5.2],
    plaqueYaw: 0,
  },
]

/** Fast polyline distance helper used to carve shallow real riverbeds & sandy banks in terrain. */
export function getRiverBankFactor(x: number, z: number): { inChannel: number; bankWidth: number; waterY: number } {
  let bestChannel = 0
  let bestWidth = 0
  let bestWaterY = 0.15
  for (const r of INDIA_RIVERS) {
    const halfW = r.width * 0.58
    const bankOuter = halfW + 3.2
    for (let i = 0; i < r.points.length - 1; i++) {
      const [ax, az] = r.points[i]
      const [bx, bz] = r.points[i + 1]
      const vx = bx - ax
      const vz = bz - az
      const lenSq = vx * vx + vz * vz || 1
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / lenSq))
      const d = Math.hypot(x - (ax + vx * t), z - (az + vz * t))
      if (d < bankOuter) {
        const f = 1 - smoothstep(halfW * 0.45, bankOuter, d)
        if (f > bestChannel) {
          bestChannel = f
          bestWidth = halfW
          bestWaterY = r.waterY
        }
      }
    }
  }
  return { inChannel: bestChannel, bankWidth: bestWidth, waterY: bestWaterY }
}

/** Playable Himalayan summit terrace reachable on foot / Mountain Yak via a winding switchback trail. */
export const SUMMIT_PEAK = {
  x: -26,
  z: -145,
  height: 24.5,
  radius: 7.4,
} as const

/** Smooth switchback trail waypoints ascending from Kedarnath valley up to the Summit Terrace. */
export const SUMMIT_TRAIL: readonly (readonly [number, number, number])[] = [
  [-14, -96, 0.0],
  [-23, -110, 6.2],
  [-17, -124, 12.6],
  [-33, -136, 19.2],
  [SUMMIT_PEAK.x, SUMMIT_PEAK.z, SUMMIT_PEAK.height],
]

/** Blend a smooth walkable switchback ramp & flat summit crest into the surrounding Himalayan peak. */
function sampleSummitAndTrail(x: number, z: number): { y: number; weight: number } {
  let bestY = 0
  let bestW = 0

  // 1. Broad circular summit viewpoint terrace
  const ds = Math.hypot(x - SUMMIT_PEAK.x, z - SUMMIT_PEAK.z)
  if (ds < 34) {
    const peakBody = Math.exp(-Math.pow(Math.max(0, ds - 6.0) / 17.5, 2)) * SUMMIT_PEAK.height
    const capW = 1 - smoothstep(SUMMIT_PEAK.radius, SUMMIT_PEAK.radius + 7.5, ds)
    bestY = Math.max(bestY, peakBody)
    if (ds <= SUMMIT_PEAK.radius + 2.0) {
      bestY = SUMMIT_PEAK.height
    }
    bestW = Math.max(bestW, capW)
  }

  // 2. Wide switchback mountain trail ramp linking valley -> summit
  for (let i = 0; i < SUMMIT_TRAIL.length - 1; i++) {
    const [ax, az, ay] = SUMMIT_TRAIL[i]
    const [bx, bz, by] = SUMMIT_TRAIL[i + 1]
    const vx = bx - ax
    const vz = bz - az
    const lenSq = vx * vx + vz * vz || 1
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / lenSq))
    const d = Math.hypot(x - (ax + vx * t), z - (az + vz * t))
    if (d < 11.5) {
      const w = 1 - smoothstep(3.8, 10.5, d)
      const ty = ay + (by - ay) * t
      if (w > bestW || (w === bestW && ty > bestY)) {
        bestW = Math.max(bestW, w)
        bestY = ty
      }
    }
  }

  return { y: bestY, weight: bestW }
}

/** Smooth 0..1 mask where 0 = flat courtyard/avenue, 1 = open traversable mountain/hill country. */
export function getInteriorTerrainMask(x: number, z: number): number {
  let mask = 1
  // Keep central N-S promenade & Jaipur/South connecting avenues flat
  if (Math.abs(x) < 28 && z > -78 && z < 112) {
    const dAxis = smoothstep(20, 29, Math.abs(x))
    mask = Math.min(mask, dAxis)
  }
  if (Math.abs(z + 12) < 16 && x > -76 && x < 64) {
    mask = Math.min(mask, smoothstep(10, 16, Math.abs(z + 12)))
  }
  if (Math.abs(z - 40) < 14 && x > -62 && x < 64) {
    mask = Math.min(mask, smoothstep(9, 14, Math.abs(z - 40)))
  }
  if (Math.abs(z - 72) < 15 && x > -26 && x < 34) {
    mask = Math.min(mask, smoothstep(10, 15, Math.abs(z - 72)))
  }
  // Diagonal road connecting Jaipur Heritage Plaza to Central Court
  {
    const ax = -38
    const az = -68
    const bx = 0
    const bz = -10
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)))
    const d = Math.hypot(x - (ax + (bx - ax) * t), z - (az + (bz - az) * t))
    mask = Math.min(mask, smoothstep(7, 14, d))
  }
  // Short axial approach linking Modhera Sun Temple (North Gujarat) to Central Court
  {
    const ax = -68
    const az = -28
    const bx = -2
    const bz = -32
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)))
    const d = Math.hypot(x - (ax + (bx - ax) * t), z - (az + (bz - az) * t))
    mask = Math.min(mask, smoothstep(6, 13, d))
  }

  for (const p of FLAT_PLAZAS) {
    const d = Math.hypot(x - p.x, z - p.z)
    if (d < p.outer) {
      mask = Math.min(mask, smoothstep(p.inner, p.outer, d))
    }
  }
  return mask
}

/**
 * Traversable interior mountains & undulating terrain across India:
 * - Playable Himalayan foothills, green Kashmir valleys & alpine ridges (north of Kedarnath)
 * - Eastern Arunachal & Seven Sisters mountain spurs
 * - Western Ghats coastal escarpment (flanking Maharashtra/Karnataka/Kerala)
 * - Aravalli rocky ridges beside Rajasthan
 * - Gentle Thar sand dunes across open western Rajasthan
 *
 * Synced identically between the vertex-colored terrain mesh and character/camera ground height!
 */
export function getInteriorMountainHeight(x: number, z: number): number {
  const inside = isInsideIndiaMainland(x, z)
  if (!inside) return 0

  const mask = getInteriorTerrainMask(x, z)
  if (mask <= 0.001) return 0

  // Taper down smoothly near the coastline so golden beach skirts stay crisp
  const { dist } = getCoastDistance(x, z)
  const coastFade = smoothstep(2.5, 16.0, dist)

  // Keep suspension rope bridge corridor open without terrain poking through planks
  let bridgeClear = 1
  if (Math.abs(x) < 10 && z < -98 && z > -154) {
    bridgeClear = smoothstep(5.5, 11.5, Math.abs(x))
  }

  let h = 0

  // 1. North Himalayan interior ridges (Kashmir, POJK, Ladakh, Himachal, Uttarakhand — NEVER Rajasthan/Thar!)
  if (z < -92 && x > -78) {
    const westFade = z < -138 ? smoothstep(-78, -52, x) * smoothstep(-134, -154, z) : smoothstep(-46, -26, x)
    const northT = smoothstep(-92, -148, z)
    // Broad natural alpine ridge noise — sharper peaks framing deep verdant green valleys!
    const ridge = ridgedFbm(x * 0.02 + 3.1, z * 0.022 + 1.4, 4)
    const valley = fbm(x * 0.017 + 7.2, z * 0.017 + 2.8, 3)
    const peakShape = Math.pow(ridge, 1.28) * 26.0 + valley * 5.2
    h = Math.max(h, peakShape * northT * westFade * bridgeClear)
  }

  // 2. Eastern Arunachal Pradesh & North-East highland ridges (gentler frequency matches grid tightly!)
  if (x > 96 && z < -24) {
    const neT = smoothstep(96, 138, x) * smoothstep(-24, -64, z)
    const ridge = ridgedFbm(x * 0.017 + 11.4, z * 0.017 + 5.7, 3)
    const roll = fbm(x * 0.016 + 2.1, z * 0.016 + 9.3, 3)
    h = Math.max(h, (Math.pow(ridge, 1.08) * 18.0 + roll * 4.5) * neT)
  }

  // 3. Western Ghats lush escarpment ridge (Maharashtra -> Karnataka -> Kerala)
  if (x < -16 && x > -76 && z > 18 && z < 118) {
    const ghatBand = Math.exp(-Math.pow((x + 38 - (z - 55) * 0.14) / 14, 2))
    const southFade = smoothstep(18, 34, z) * (1 - smoothstep(104, 118, z))
    const ridge = fbm(x * 0.032 + 4.3, z * 0.028 + 6.1, 4)
    h = Math.max(h, (ridge * 13.2 + 1.8) * ghatBand * southFade)
  }

  // 4. Aravalli rocky hills flanking Rajasthan Heritage Plaza
  if (x < -28 && x > -92 && z > -104 && z < 12) {
    const aravalliBand = Math.exp(-Math.pow((x + 56 + (z + 40) * 0.25) / 13, 2))
    const lenFade = smoothstep(-104, -84, z) * (1 - smoothstep(-8, 12, z))
    const hill = ridgedFbm(x * 0.035 + 1.7, z * 0.032 + 8.9, 3)
    h = Math.max(h, hill * 10.2 * aravalliBand * lenFade)
  }

  // 5. Rolling walkable barchan sand dunes strictly north of Rann of Kutch (Thar Desert, Rajasthan)
  if (x < -52 && x > -104 && z < -48 && z > -108) {
    const desertT = smoothstep(-52, -70, x) * smoothstep(-48, -62, z)
    const warp = fbm(x * 0.045, z * 0.045, 2) * 2.5
    const dune = Math.pow(Math.sin(x * 0.145 + warp) * 0.5 + 0.5, 1.35) * 5.4
    h = Math.max(h, dune * desertT)
  }

  // 6. Eastern Ghats / Vindhya rolling greenery
  if (x > 20 && x < 86 && z > -64 && z < 70) {
    const roll = fbm(x * 0.028 + 9.1, z * 0.028 + 3.4, 3)
    const eastEnv = smoothstep(20, 40, x) * (1 - smoothstep(72, 86, x))
    h = Math.max(h, Math.max(0, roll - 0.32) * 8.6 * eastEnv)
  }

  let baseHeight = h * mask * coastFade

  // Carve smooth bowl depressions for iconic highland, oasis & lagoon lakes so water rests organically
  for (const lake of INDIA_LAKES) {
    const dx = x - lake.cx
    const dz = z - lake.cz
    const c = Math.cos(-lake.rot)
    const s = Math.sin(-lake.rot)
    const lx = (dx * c - dz * s) / lake.rx
    const lz = (dx * s + dz * c) / lake.rz
    const norm = Math.hypot(lx, lz)
    if (norm < 1.35) {
      const bowl = 1 - smoothstep(0.68, 1.32, norm)
      const bedY = lake.waterY - 0.85 * (1 - smoothstep(0, 0.92, norm))
      baseHeight = baseHeight * (1 - bowl) + Math.min(baseHeight, bedY) * bowl
    }
  }

  // Gently depress hills along real riverbeds so India's 7 great rivers cut visibly across valleys & plains
  if (baseHeight > 0.25) {
    const river = getRiverBankFactor(x, z)
    if (river.inChannel > 0.01) {
      const targetBed = river.waterY - 0.14
      baseHeight = baseHeight * (1 - river.inChannel * 0.78) + Math.min(baseHeight, targetBed) * (river.inChannel * 0.78)
    }
  }

  // 7. Heroic climbable Indira Col Summit Peak & smooth switchback trail (NW of Rope Bridge)
  if (x > -66 && x < 4 && z < -86 && z > -182) {
    const summit = sampleSummitAndTrail(x, z)
    // Broad sculpted mountain cone backing the summit plateau so slopes feel monumental
    const ds = Math.hypot(x - SUMMIT_PEAK.x, z - SUMMIT_PEAK.z)
    const peakShoulder = Math.exp(-Math.pow(Math.max(0, ds - 5.8) / 18.0, 2)) * SUMMIT_PEAK.height
    const combined = Math.max(baseHeight, peakShoulder * bridgeClear)
    if (summit.weight > 0.001) {
      // Blend smoothly onto the flat stone terrace & gentle switchback ramp
      return combined * (1 - summit.weight) + summit.y * summit.weight
    }
    baseHeight = combined
  }

  return baseHeight
}

/** Ground height across the Map of India mainland, interior walkable mountains,
 *  coastal beaches, Kochi pier, Rama Setu sandbar, offshore islands, Himalayan lookout deck,
 *  and actual outer sculpted Himalayan / Thar / Ghats mountains. */
export function getTerrainHeight(x: number, z: number): number {
  // Walkable Himachali suspension rope bridge & snow-edge lookout terrace (north of Kedarnath)
  if (Math.hypot(x, z + 146) <= 9.4 && z <= -137.0) {
    return 4.4
  }
  if (Math.abs(x) <= 4.6 && z <= -101.0 && z >= -140.5) {
    const clampedZ = Math.max(-138, Math.min(-102, z))
    const t = (-102 - clampedZ) / 36
    return t * 4.4 - Math.sin(t * Math.PI) * 0.55
  }

  let h = -0.88

  // Accessible offshore islands (Sri Lanka, Lakshadweep, Andaman & Nicobar)
  const island = getIslandAt(x, z, 2.5)
  if (island) {
    const dx = x - island.cx
    const dz = z - island.cz
    const norm = Math.min(1, Math.hypot(dx / island.rx, dz / island.rz))
    if (island.id === 'andaman' || island.id === 'nicobar') {
      // Volcanic emerald island hills sloping down to crescent white beaches
      h = norm < 0.78 ? 0.14 + (1 - norm / 0.78) * 1.45 : 0.14 - (norm - 0.78) * 1.6
    } else if (island.id === 'lakshadweep') {
      // Low sandy coral atoll ring surrounding a shallow turquoise lagoon
      const ring = Math.exp(-Math.pow((norm - 0.62) / 0.24, 2))
      h = norm < 0.36 ? -0.35 : -0.18 + ring * 0.42
    } else {
      h = norm < 0.72 ? 0.12 : 0.12 - (norm - 0.72) * 1.4
    }
  } else if (isOnCoastalBoardwalk(x, z)) {
    h = 0.08
  } else if (isInsideIndiaMainland(x, z)) {
    h = getInteriorMountainHeight(x, z)
  } else {
    const { dist } = getCoastDistance(x, z)
    if (dist <= 6.2) {
      const t = dist / 6.2
      h = -0.28 * t * t
    }
  }

  // Respect BOTH the solid continental landmass (Tibet, Kashmir/Ladakh borderlands, NE hills)
  // AND outer sculpted mountain layers so riders NEVER drop through a mesh north of Kashmir!
  const contY = getContinentalHeight(x, z)
  const outerY = getOuterBiomeHeight(x, z)
  if (!isInsideIndiaMainland(x, z) && !island && !isOnCoastalBoardwalk(x, z)) {
    return Math.max(h, contY, outerY)
  }
  // Along far-north Kashmir/Ladakh & NE border edges, prevent riders dipping below adjacent continental border quads
  const { dist: borderDist } = getCoastDistance(x, z)
  if (borderDist < 4.5 && (z < -138 || x > 110)) {
    const edgeW = 1 - smoothstep(0.0, 4.5, borderDist)
    const safeBorderY = Math.max(h, contY * edgeW)
    return Math.max(safeBorderY, outerY)
  }
  return Math.max(h, outerY)
}

/** Graceful undulating ocean height for riding Spinner Dolphins across coastal waters. */
export function getDolphinRideHeight(time: number): number {
  return -0.26 + Math.sin(time * 2.1) * 0.22
}

/** Safe Peacock Glide altitude floor clearing every cliff, hill, mountain slope,
 *  Toy Train viaduct, and major monument dome/spire with zero geometry clipping. */
export function getFlightFloorHeight(x: number, z: number): number {
  let floor = Math.max(getTerrainHeight(x, z), 0.2)

  // Clear Darjeeling–Sikkim Himalayan Toy Train viaduct deck, cars & steam plume generously
  if (x >= 56 && x <= 132 && z <= -54 && z >= -92) {
    floor = Math.max(floor, 22.0)
  }

  // Clear relocated monuments smoothly
  if (Math.hypot(x - 22, z - 76) < 16) floor = Math.max(floor, 30) // Brihadeeswarar spire (South)
  if (Math.hypot(x, z + 68) < 14) floor = Math.max(floor, 22) // Kedarnath Shrine (North Crown)
  if (Math.hypot(x + 30, z + 82) < 15) floor = Math.max(floor, 19) // Hawa Mahal (Jaipur)
  if (Math.hypot(x + 38, z + 68) < 14) floor = Math.max(floor, 18) // Jantar Mantar (Jaipur)
  if (Math.hypot(x - 56, z - 40) < 13) floor = Math.max(floor, 17) // Konark (Odisha East)
  if (Math.hypot(x + 54, z - 40) < 14) floor = Math.max(floor, 18) // Kailasa (Ellora West)
  if (Math.hypot(x, z - 104) < 12) floor = Math.max(floor, 22) // Meenakshi Gopuram (Madurai South)
  if (Math.hypot(x + 2, z + 32) < 13) floor = Math.max(floor, 16) // Great Sanchi Stupa (MP)
  if (Math.hypot(x - 74, z + 14) < 12) floor = Math.max(floor, 15) // Bishnupur Terracotta Temple (Bengal)
  if (Math.hypot(x, z - 44) < 12) floor = Math.max(floor, 19) // Ceremonial Arrival Arch

  // Clear nearby cliffs ahead in an 8m radius so wings never graze sloping walls
  const sampleOffsets: [number, number][] = [
    [8, 0],
    [-8, 0],
    [0, 8],
    [0, -8],
    [6, 6],
    [-6, 6],
    [6, -6],
    [-6, -6],
  ]
  for (const [ox, oz] of sampleOffsets) {
    const sy = Math.max(getOuterBiomeHeight(x + ox, z + oz), getInteriorMountainHeight(x + ox, z + oz))
    if (sy > floor) floor = sy
  }

  return floor + 5.8
}

export function getSurfaceType(x: number, z: number): 'wood' | 'marble' | 'sand' | 'grass' {
  if (Math.abs(x) <= 4.6 && z <= -101.0 && z >= -140.5) return 'wood'
  if (isOnCoastalBoardwalk(x, z)) return 'wood'
  if (isOnPromenade(x, z)) return 'marble'
  if (getIslandAt(x, z, 2.5)) return 'sand'
  const { dist, signedDist } = getCoastDistance(x, z)
  if (signedDist <= 10 || dist <= 6.5) return 'sand'
  if (x < -46 && z < -44) return 'sand'
  if (z > 92) return 'sand'
  return 'grass'
}

export function isInsidePool(_x: number, _z: number, _padding = 0): boolean {
  // Rectangular central water pond was removed in favor of India's 7 sacred flowing rivers.
  return false
}

export function isOnPromenade(x: number, z: number): boolean {
  const ax = Math.abs(x)
  if (ax <= 24 && z >= -74 && z <= 106) return true
  if (Math.abs(z + 12) <= 9.5 && x >= -72 && x <= 60) return true
  if (Math.abs(z - 70) <= 12 && ax <= 44) return true
  if (Math.abs(z - 40) <= 8 && ax <= 58) return true
  if (Math.hypot(x + 38, z + 68) < 15) return true
  if (Math.hypot(x + 30, z + 82) < 14) return true
  if (Math.hypot(x + 2, z + 32) < 14) return true
  if (Math.hypot(x - 74, z + 14) < 13) return true
  return false
}

/** True ONLY along real oceanic shorelines (Arabian Sea, Indian Ocean & Bay of Bengal),
 *  NEVER along northern/western/eastern continental land borders, Jaipur, or inland Gujarat. */
function isRealOceanCoast(x: number, z: number, dist: number): boolean {
  if (dist > 12) return false
  if (z > 96) return true
  if (x <= 0 && z > 10) return true // Arabian Sea Konkan/Malabar beaches south of Gulf of Khambhat
  if (x > 0 && z > 6) return true // Bay of Bengal coast south of Sundarbans
  return false
}

/** True strictly inside the real Himalayan / Karakoram / Trans-Himalayan / Eastern Himalayan arc (NEVER Thar or Punjab!). */
function isInHimalayanRange(x: number, z: number): boolean {
  // ENTIRE far-north Kashmir, POJK, Gilgit-Baltistan, Karakoram, Ladakh, Aksai Chin & Tibetan Plateau
  if (z < -138) return true
  // Himachal Pradesh & Uttarakhand Himalayas (east of Amritsar/Punjab plains)
  if (x >= -28 && z < -102) return true
  // Eastern Himalayas: Sikkim, Darjeeling & Arunachal Pradesh
  if (x >= 88 && z < -54) return true
  return false
}

/** Automatic context-aware regional Indian ride selector. */
export function getAutoRideForPosition(
  x: number,
  z: number,
): 'elephant' | 'tuktuk' | 'peacock' | 'tiger' | 'camel' | 'yak' | 'dolphin' {
  if (isInsidePool(x, z, -0.5)) return 'peacock'
  // Mountain Yak carries visitors across the Himachali/Kashmir suspension bridge & lookout terrace!
  if (Math.hypot(x, z + 146) <= 9.6 && z <= -137) return 'yak'
  if (Math.abs(x) <= 4.6 && z <= -101 && z >= -140.5) return 'yak'
  // Keep Modhera Sun Temple (North Gujarat) & Sanchi Stupa (MP) plazas on Royal Elephant
  if (Math.hypot(x + 68, z + 28) < 13) return 'elephant'
  if (Math.hypot(x + 2, z + 32) < 14) return 'elephant'
  if (isOnCoastalBoardwalk(x, z)) return 'tuktuk'
  if (getIslandAt(x, z, 1.5)) return 'tuktuk'
  // Keep Mountain Yak grounded far across the Tibetan foothills — lift to Peacock only near outer edge
  if (z < -260) return 'peacock'

  const inside = isInsideIndiaMainland(x, z)
  const { dist } = getCoastDistance(x, z)

  // Warm offshore coastal & open ocean waters (incl. Bay of Bengal around Andaman, Nicobar & Barren Island,
  // Sri Lanka & Lakshadweep) -> ALWAYS leaping Spinner Dolphins, never an elephant on the ocean!
  if (!inside && dist > 5.8) {
    const isOceanWater = (x <= 0 && z > 0) || (x > 0 && z > 2) || z > 90
    if (isOceanWater) return 'dolphin'
    const groundY = getTerrainHeight(x, z)
    if (groundY < -0.15) return 'dolphin'
    // Northern/NW/NE continental borderlands stay grounded on their proper regional land animal
    if (isInHimalayanRange(x, z)) return 'yak'
    if (x >= -50 && x <= -24 && z <= -110 && z >= -140) return 'elephant' // Punjab fertile five-river borderlands
    if (x < -44 && z <= -30) return 'camel' // Entire Thar Desert frontier incl. Kumbhalgarh & Jodhpur!
    if (x > 88 && z >= -54 && z <= -8) return 'tiger'
    return 'elephant'
  }

  // Snowy Himalayan belt ONLY (ALL north of z=-138 incl. NW Kashmir/Tibet + Himachal/Uttarakhand + Sikkim & Arunachal)
  if (isInHimalayanRange(x, z)) return 'yak'

  // Central India Sal forests, Meghalaya hills & Sundarbans Mangroves
  if ((x > 18 && x < 92 && z > -86 && z < -22) || (x > 88 && z >= -54 && z <= -6)) {
    return 'tiger'
  }

  // Thar Desert (Rajasthan) & Great Rann of Kutch salt flats (west Gujarat) — strictly camel territory!
  if ((x < -42 && z < -44 && z > -138) || (x < -80 && z >= -44 && z <= -22)) return 'camel'

  // Punjab fertile five-river wheat & mustard plains (strictly east of Thar border forts, west of Himachal)
  if (x >= -50 && x <= -24 && z <= -110 && z >= -140) return 'elephant'

  // Gir Sanctuary & Monument of Unity inland Gujarat stay on Royal Elephant
  if (Math.hypot(x + 84, z - 4) < 10) return 'elephant'
  if (Math.hypot(x + 50, z + 8) < 11) return 'elephant'

  // Real ocean golden beaches & southern tip ONLY (never Jaipur, Gujarat inland, or land borders!)
  if (isRealOceanCoast(x, z, dist) || z > 96) return 'tuktuk'

  // Fertile Indo-Gangetic plains, Deccan plateau & heritage temple courtyards
  return 'elephant'
}

/** Accurate real-world Indian regional biome label paired with the current position across India. */
export function getRegionLabelForPosition(x: number, z: number): string {
  const island = getIslandAt(x, z, 3.0)
  if (island?.id === 'lakshadweep') return 'Lakshadweep Coral Atoll'
  if (island?.id === 'andaman' || island?.id === 'nicobar') return 'Andaman & Nicobar Islands'
  if (island?.id === 'sri-lanka') return 'Sri Lanka · Palk Strait'

  const inside = isInsideIndiaMainland(x, z)
  const { dist } = getCoastDistance(x, z)
  if (!inside && dist > 5.8) {
    const isOceanWater = (x <= 0 && z > 0) || (x > 0 && z > 2) || z > 90
    if (isOceanWater) {
      if (z > 132) return 'Indian Ocean · Kanyakumari'
      if (x < 0) return 'Arabian Sea'
      return 'Bay of Bengal'
    }
    if (z < -196) return 'Trans-Himalayan Tibetan Plateau'
    if (x < -105 && z < -62 && z > -136) return 'Kumbhalgarh Fort · Aravalli Hills'
    if (x < -68 && z < -42) return 'Thar Desert · Marwar Frontier'
    if (x > 130 && z < -20) return 'Eastern Himalayan Hills'
  }
  if (Math.hypot(x - SUMMIT_PEAK.x, z - SUMMIT_PEAK.z) < 11.5) return 'Indira Col Summit · 5,764 m'
  if (Math.hypot(x + 114, z + 82) < 16) return 'Kumbhalgarh Fort · Aravalli Hills'
  if (Math.hypot(x + 68, z + 28) < 15.5) return 'Modhera Sun Temple · North Gujarat'
  if (Math.hypot(x + 38, z + 68) < 16 || Math.hypot(x + 30, z + 82) < 14) return 'Jaipur Heritage Plaza · Rajasthan'
  if (Math.hypot(x + 2, z + 32) < 15) return 'Sanchi Stupa · Madhya Pradesh'
  if (x > 108 && z < -52) return 'Arunachal & Eastern Himalayas'
  if (Math.hypot(x - 74, z + 56) < 16) return 'Sikkim & Eastern Himalayas'
  if (Math.hypot(x - 92, z + 36) < 16) return 'Meghalaya · Khasi Hills'
  if (isInHimalayanRange(x, z) && z < -136) return 'Kashmir & Ladakh Himalayas'
  if (isInHimalayanRange(x, z)) return 'Himachal & Uttarakhand Himalayas'
  if (x > 88 && z > -38 && z < -2) return 'Sundarbans · Bengal'
  if (x > 46 && z >= -28 && z <= 56) return 'Bengal & Odisha East'
  if (Math.hypot(x - 41, z + 53) < 9.5) return 'Triveni Sangam · Ganga & Yamuna'
  if (x > 18 && x < 92 && z > -86 && z < -22) return 'Central India · Madhya Pradesh'
  if (x < -80 && z >= -44 && z <= -22) return 'Great Rann of Kutch · Gujarat'
  if (x < -46 && z > -22 && z < 16) return 'Gujarat · Gir & Narmada'
  if (x >= -50 && x <= -24 && z <= -110 && z > -140) return 'Punjab · Five-River Plains'
  if (x < -30 && z < -44 && z > -138) return 'Rajasthan · Thar Desert'
  if (z > 62 && x > -16) return 'Tamil Nadu · Chola South'
  if (z > 88 && x <= -16) return 'Kerala · Malabar Coast'
  if (dist <= 12 && isRealOceanCoast(x, z, dist)) return x < 0 ? 'Goa & Konkan Coast' : 'Coromandel Coast'
  if (z < -18) return 'Indo-Gangetic Plains'
  if (x < -6 && z < 10) return 'Malwa & Vindhya Plateau'
  if (z <= 64) return 'Deccan Plateau'
  return 'Chota Nagpur & East Plains'
}
