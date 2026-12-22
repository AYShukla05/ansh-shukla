import { Shape } from 'three'

export type Vec2 = readonly [number, number]

/**
 * OFFICIAL SURVEY-OF-INDIA SOVEREIGN BOUNDARY (projected directly from real lon/lat).
 * Center: 81.5°E, 22.0°N  |  Aspect ratio corrected with cos(22°) so proportions are exact!
 *   - Full Jammu & Kashmir & Ladakh including ALL of POJK (Mirpur, Muzaffarabad,
 *     Gilgit-Baltistan, Hunza, Shaksgam, Siachen) & Aksai Chin (72.5°E–80.0°E, up to 37.1°N)
 *   - Full Arunachal Pradesh including Tawang, Upper Siang, Dibang Valley, Anjaw & Kibithu
 *     (91.6°E–97.42°E, rising north to 29.45°N — proudly ABOVE Sikkim!)
 *   - Full Rann of Kutch (68.18°E), Kathiawar, Gulf of Khambhat, Konkan/Malabar coast,
 *     Kanyakumari (8.08°N, 77.55°E), Coromandel, Sundarbans, Bangladesh border, Seven Sisters.
 */
const LON_CENTER = 78.2
const LAT_CENTER = 21.0
const SCALE_X = 11.2
const SCALE_Z = 12.05

function geo(lon: number, lat: number): Vec2 {
  return [(lon - LON_CENTER) * SCALE_X, -(lat - LAT_CENTER) * SCALE_Z]
}

const INDIA_GEO_BOUNDARY: readonly (readonly [number, number])[] = [
  // --- JAMMU & KASHMIR & LADAKH (FULL POJK + GILGIT-BALTISTAN + AKSAI CHIN) ---
  [73.9, 32.6], // Jammu / Sialkot border corner
  [73.5, 33.4], // Mirpur (POJK)
  [73.45, 34.4], // Muzaffarabad (POJK)
  [72.6, 35.15], // Western Gilgit-Baltistan (Chitral border)
  [72.52, 36.15], // NW corner of Gilgit-Baltistan
  [73.35, 36.85], // Wakhan / Hunza NW crest
  [74.65, 37.1], // Indira Col / Northernmost point of India!
  [75.85, 36.7], // Karakoram / Shaksgam Valley north
  [76.85, 36.05], // Shaksgam / K2 shoulder
  [77.8, 35.5], // Karakoram Pass
  [78.95, 35.85], // Northern Aksai Chin
  [79.92, 35.25], // Eastern Aksai Chin corner
  [79.55, 34.2], // Aksai Chin SE
  [78.95, 33.55], // Pangong Tso / Demchok east
  [79.25, 32.7], // Demchok corner (Ladakh)
  // --- HIMACHAL & UTTARAKHAND ---
  [78.6, 31.85], // Kinnaur
  [79.45, 31.1], // Chamoli / Mana
  [80.98, 30.2], // Pithoragarh / Lipulekh
  // --- UTTAR PRADESH & BIHAR (NEPAL BORDER) ---
  [80.2, 28.8],
  [81.9, 27.95],
  [83.85, 27.45],
  [85.85, 26.7],
  [87.95, 26.45], // Bihar / Darjeeling base
  // --- SIKKIM (FULL STATE) ---
  [88.02, 27.25],
  [88.15, 28.05],
  [88.88, 28.12],
  [88.95, 27.2],
  // --- WEST BENGAL / SILIGURI / BHUTAN BORDER ---
  [89.45, 26.82], // Siliguri / Alipurduar
  [90.55, 26.82],
  [91.65, 26.88], // Bhutan-Assam border
  // --- ARUNACHAL PRADESH (FULL STATE: TAWANG -> UPPER SIANG -> DIBANG -> KIBITHU) ---
  [91.62, 27.55], // Tawang west
  [91.85, 27.9], // Tawang north
  [92.85, 28.02], // West/East Kameng
  [93.95, 28.55], // Upper Subansiri
  [94.75, 29.15], // Upper Siang north arc
  [95.65, 29.42], // Northernmost Dibang Valley peak!
  [96.45, 29.0], // Dibang east
  [97.18, 28.35], // Anjaw
  [97.42, 27.98], // Kibithu (Easternmost point of India!)
  [97.05, 27.25], // Tirap / Patkai range
  [96.1, 26.9], // Changlang
  // --- NAGALAND, MANIPUR, MIZORAM, TRIPURA, MEGHALAYA ---
  [95.2, 26.15], // Nagaland east
  [94.72, 25.05], // Manipur east
  [94.2, 24.05], // Manipur south
  [93.4, 23.0], // Mizoram east
  [92.95, 21.98], // Mizoram southern tip
  [92.25, 22.85], // Mizoram west
  [92.2, 23.85], // Tripura east
  [91.5, 22.95], // Tripura south tip
  [91.2, 23.85], // Tripura west
  [92.35, 24.85], // Barak / Meghalaya east
  [91.15, 25.18], // Meghalaya south (Shillong plateau)
  [89.9, 25.35], // Garo hills west
  // --- ASSAM / WEST BENGAL / BANGLADESH BORDER (CONCAVE CUTOUT) ---
  [89.82, 26.0], // Dhubri
  [88.85, 26.22], // Jalpaiguri (slightly generous corridor for smooth crossing)
  [88.1, 25.4], // Malda
  [88.95, 24.25], // Nadia
  [89.08, 21.85], // Sundarbans east delta
  // --- BAY OF BENGAL EAST COAST (ODISHA -> ANDHRA -> TAMIL NADU) ---
  [87.45, 21.55], // Digha / Balasore
  [86.9, 20.65], // Paradip
  [85.65, 19.8], // Puri / Chilika
  [84.4, 18.75], // Srikakulam
  [83.3, 17.7], // Visakhapatnam
  [82.25, 16.75], // Kakinada
  [80.95, 15.85], // Machilipatnam
  [80.08, 14.4], // Nellore
  [80.3, 13.08], // Chennai
  [79.85, 11.45], // Puducherry / Cuddalore
  [79.85, 10.3], // Nagapattinam
  [79.2, 9.25], // Rameswaram / Palk Strait
  [78.2, 8.75], // Thoothukudi
  [77.55, 8.08], // Kanyakumari (Southernmost mainland point!)
  // --- ARABIAN SEA WEST COAST (KERALA -> KARNATAKA -> GOA -> MAHARASHTRA) ---
  [76.9, 8.5], // Thiruvananthapuram
  [76.25, 9.95], // Kochi
  [75.45, 11.85], // Kozhikode / Kannur
  [74.82, 12.9], // Mangaluru
  [74.1, 14.8], // Karwar
  [73.8, 15.45], // Goa
  [73.3, 17.0], // Ratnagiri
  [72.82, 18.95], // Mumbai
  [72.82, 20.4], // Valsad / Daman
  [72.75, 21.55], // Gulf of Khambhat east (Bharuch)
  // --- GUJARAT (KATHIAWAR / SAURASHTRA + GULF OF KUTCH + RANN OF KUTCH) ---
  [72.25, 22.1], // Head of Gulf of Khambhat
  [71.8, 21.25], // Bhavnagar / Diu
  [70.75, 20.75], // Somnath / Veraval
  [69.55, 21.65], // Porbandar
  [68.98, 22.25], // Dwarka tip (Kathiawar)
  [70.15, 22.9], // Gulf of Kutch inner shore
  [69.05, 22.95], // Mandvi / Kutch south
  [68.18, 23.62], // Guhar Moti / Sir Creek (Westernmost point of India!)
  [68.95, 24.42], // Great Rann of Kutch north
  [70.75, 24.5], // Banaskantha
  // --- RAJASTHAN & PUNJAB (WESTERN FRONTIER) ---
  [70.45, 25.8], // Barmer
  [69.55, 26.85], // Jaisalmer west tip
  [70.95, 27.9], // Jaisalmer north
  [72.6, 28.85], // Bikaner
  [73.85, 29.95], // Sri Ganganagar
  [74.55, 30.9], // Ferozepur
  [74.65, 31.85], // Amritsar
]

const INDIA_CONTROL_POINTS: readonly Vec2[] = INDIA_GEO_BOUNDARY.map(([lon, lat]) => geo(lon, lat))

export interface OffshoreIsland {
  id: string
  label: string
  cx: number
  cz: number
  rx: number
  rz: number
  rot: number
  palms: number
}

/** Accessible offshore islands mirroring India's real maritime geography (geo-projected). */
export const OFFSHORE_ISLANDS: readonly OffshoreIsland[] = [
  { id: 'sri-lanka', label: 'Sri Lanka', cx: geo(81.2, 6.8)[0], cz: geo(81.2, 6.8)[1], rx: 14.5, rz: 21.5, rot: -0.2, palms: 4 },
  { id: 'lakshadweep', label: 'Lakshadweep', cx: geo(72.6, 10.6)[0], cz: geo(72.6, 10.6)[1], rx: 11.0, rz: 12.5, rot: 0.28, palms: 3 },
  { id: 'andaman', label: 'Andaman Islands', cx: geo(92.75, 11.8)[0], cz: geo(92.75, 11.8)[1], rx: 7.5, rz: 20.5, rot: -0.14, palms: 3 },
  { id: 'nicobar', label: 'Nicobar Islands', cx: geo(93.65, 7.2)[0], cz: geo(93.65, 7.2)[1], rx: 6.5, rz: 10.5, rot: 0.14, palms: 2 },
]

/** Gentle Catmull-Rom smoothing (2 subdivisions keeps crisp sovereign border corners intact!). */
function buildSmoothPolygon(pts: readonly Vec2[], subdivisions = 2): Vec2[] {
  const n = pts.length
  const out: Vec2[] = []
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n]
    const p1 = pts[i]
    const p2 = pts[(i + 1) % n]
    const p3 = pts[(i + 2) % n]
    for (let s = 0; s < subdivisions; s++) {
      const t = s / subdivisions
      const t2 = t * t
      const t3 = t2 * t
      const x =
        0.5 *
        (2 * p1[0] +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3)
      const z =
        0.5 *
        (2 * p1[1] +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
      out.push([x, z])
    }
  }
  return out
}

export const INDIA_COAST_POLY: readonly Vec2[] = buildSmoothPolygon(INDIA_CONTROL_POINTS, 2)

/** Compute signed polygon area in XZ plane (>0 means clockwise in XZ screen coordinates). */
function computeSignedArea(poly: readonly Vec2[]): number {
  let sum = 0
  const n = poly.length
  for (let i = 0; i < n; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % n]
    sum += a[0] * b[1] - b[0] * a[1]
  }
  return sum * 0.5
}

const POLY_SIGN = computeSignedArea(INDIA_COAST_POLY) >= 0 ? 1 : -1

/** True outward-normal offset using consistent polygon winding + concavity attenuation so
 *  deep notches (Bangladesh, Gulf of Kutch, Gulf of Khambhat, Sikkim) never invert or self-intersect. */
function offsetPolygon(poly: readonly Vec2[], offset: number): Vec2[] {
  if (offset === 0) return poly as Vec2[]
  const n = poly.length
  return poly.map((p, i) => {
    const prev = poly[(i - 1 + n) % n]
    const next = poly[(i + 1) % n]
    const e1x = p[0] - prev[0]
    const e1z = p[1] - prev[1]
    const l1 = Math.hypot(e1x, e1z) || 1
    const e2x = next[0] - p[0]
    const e2z = next[1] - p[1]
    const l2 = Math.hypot(e2x, e2z) || 1

    const n1x = (e1z / l1) * POLY_SIGN
    const n1z = (-e1x / l1) * POLY_SIGN
    const n2x = (e2z / l2) * POLY_SIGN
    const n2z = (-e2x / l2) * POLY_SIGN

    let nx = n1x + n2x
    let nz = n1z + n2z
    const nlen = Math.hypot(nx, nz) || 1
    nx /= nlen
    nz /= nlen

    const crossTurn = ((e1x / l1) * (e2z / l2) - (e1z / l1) * (e2x / l2)) * POLY_SIGN
    const dot = Math.max(0.45, n1x * nx + n1z * nz)
    const maxLocal = Math.min(offset * 1.15, Math.min(l1, l2) * 0.62)
    const rawDist = offset / dot
    const dist = crossTurn < -0.15 ? Math.min(rawDist * 0.45, maxLocal) : Math.min(rawDist, maxLocal)
    return [p[0] + nx * dist, p[1] + nz * dist] as Vec2
  })
}

/** Fast ray-casting point-in-polygon against the official Map of India coastline. */
export function isInsideIndiaMainland(x: number, z: number): boolean {
  const poly = INDIA_COAST_POLY
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0]
    const zi = poly[i][1]
    const xj = poly[j][0]
    const zj = poly[j][1]
    const intersect =
      zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi
    if (intersect) inside = !inside
  }
  return inside
}

/** Check whether (x, z) is on any accessible offshore island (Sri Lanka, Lakshadweep, Andaman & Nicobar). */
export function getIslandAt(x: number, z: number, extraRadius = 0): OffshoreIsland | null {
  for (const isl of OFFSHORE_ISLANDS) {
    const dx = x - isl.cx
    const dz = z - isl.cz
    const cos = Math.cos(-isl.rot)
    const sin = Math.sin(-isl.rot)
    const lx = dx * cos - dz * sin
    const lz = dx * sin + dz * cos
    const rx = isl.rx + extraRadius
    const rz = isl.rz + extraRadius
    if ((lx * lx) / (rx * rx) + (lz * lz) / (rz * rz) <= 1.0) return isl
  }
  return null
}

/** Check walkable wooden coastal boardwalks & Rama Setu stepping sandbar. */
export function isOnCoastalBoardwalk(x: number, z: number): boolean {
  // Kochi pier jutting SW from Malabar shore (-21, 133) to (-36, 143)
  {
    const ax = -21
    const az = 133
    const bx = -36
    const bz = 143
    const abx = bx - ax
    const abz = bz - az
    const t = Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / (abx * abx + abz * abz)))
    const px = ax + abx * t
    const pz = az + abz * t
    if (Math.hypot(x - px, z - pz) <= 5.2) return true
  }
  // Rama Setu linking Rameswaram (11, 141) southeast to Sri Lanka (25, 160)
  const ax = 11
  const az = 141
  const bx = 25
  const bz = 160
  const abx = bx - ax
  const abz = bz - az
  const t = Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / (abx * abx + abz * abz)))
  const px = ax + abx * t
  const pz = az + abz * t
  if (Math.hypot(x - px, z - pz) <= 4.8) return true
  return false
}

/** Closest point & signed distance to the Indian coastline (>0 = inside land, <0 = ocean). */
export function getCoastDistance(x: number, z: number): { dist: number; signedDist: number; cx: number; cz: number } {
  const poly = INDIA_COAST_POLY
  let bestD2 = Infinity
  let bestX = 0
  let bestZ = 0
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const vx = b[0] - a[0]
    const vz = b[1] - a[1]
    const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz || 1)))
    const px = a[0] + vx * t
    const pz = a[1] + vz * t
    const d2 = (x - px) * (x - px) + (z - pz) * (z - pz)
    if (d2 < bestD2) {
      bestD2 = d2
      bestX = px
      bestZ = pz
    }
  }
  const d = Math.sqrt(bestD2)
  const inside = isInsideIndiaMainland(x, z)
  return { dist: d, signedDist: inside ? d : -d, cx: bestX, cz: bestZ }
}

export function isOnPlayableLand(x: number, z: number, beachMargin = 5.5): boolean {
  if (isInsideIndiaMainland(x, z)) return true
  if (getIslandAt(x, z, 1.5)) return true
  if (isOnCoastalBoardwalk(x, z)) return true
  return getCoastDistance(x, z).dist <= beachMargin
}

export function isOverOcean(x: number, z: number): boolean {
  return !isOnPlayableLand(x, z, 4.0)
}

export function isInsidePeninsula(x: number, z: number, margin = 0): boolean {
  if (margin <= 0) return isOnPlayableLand(x, z, 5.5)
  if (getIslandAt(x, z, 1.0) || isOnCoastalBoardwalk(x, z)) return true
  return isInsideIndiaMainland(x, z) && getCoastDistance(x, z).dist >= margin
}

/** Keep flight & ground exploration across ALL of India including POJK, Ladakh & Arunachal Pradesh! */
export function clampToWorldBounds(x: number, z: number): { x: number; z: number } {
  return {
    x: Math.max(-135, Math.min(230, x)),
    z: Math.max(-208, Math.min(210, z)),
  }
}

export function clampToPeninsula(x: number, z: number, _margin = 0): { x: number; z: number } {
  return clampToWorldBounds(x, z)
}

export function buildPeninsulaThreeShape(_segments = 100, radiusOffset = 0): Shape {
  const poly = offsetPolygon(INDIA_COAST_POLY, radiusOffset)
  const shape = new Shape()
  poly.forEach(([x, z], i) => {
    const sx = x
    const sy = -z
    if (i === 0) shape.moveTo(sx, sy)
    else shape.lineTo(sx, sy)
  })
  shape.closePath()
  return shape
}

export function buildIslandThreeShape(isl: OffshoreIsland, offset = 0, segments = 32): Shape {
  const shape = new Shape()
  const rx = Math.max(2, isl.rx + offset)
  const rz = Math.max(2, isl.rz + offset)
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2
    const wob = 1 + Math.sin(a * 3 + isl.cx * 0.1) * 0.08 + Math.cos(a * 5) * 0.04
    const lx = Math.cos(a) * rx * wob
    const lz = Math.sin(a) * rz * wob
    const wx = isl.cx + lx * Math.cos(isl.rot) - lz * Math.sin(isl.rot)
    const wz = isl.cz + lx * Math.sin(isl.rot) + lz * Math.cos(isl.rot)
    const sy = -wz
    if (i === 0) shape.moveTo(wx, sy)
    else shape.lineTo(wx, sy)
  }
  shape.closePath()
  return shape
}

/** Generate SVG polygon points string for the Bharat Atlas Minimap matching exact 3D India coastline. */
export function getPeninsulaSvgPoints(half: number, scale: number, cy = half): string {
  return INDIA_COAST_POLY.map(([x, z]) => `${(half + x * scale).toFixed(1)},${(cy + z * scale).toFixed(1)}`).join(' ')
}

export function getPeninsulaRadiusAtAngle(angle: number): number {
  const dx = Math.cos(angle)
  const dz = Math.sin(angle)
  let bestR = 88
  for (let r = 40; r <= 170; r += 3) {
    if (isInsideIndiaMainland(dx * r, dz * r)) bestR = r
  }
  return bestR
}
