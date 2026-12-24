import { PORTAL_GATE_POINT } from './islandConfig'
import { clampToWorldBounds } from './peninsulaShape'

interface CircleCollider {
  x: number
  z: number
  r: number
}

export interface CameraObstacle {
  x: number
  z: number
  r: number
  h: number
}

const CIRCLE_COLLIDERS: CircleCollider[] = [
  // Brihadeeswarar Temple (Thanjavur · Tamil Nadu South)
  { x: 22, z: 76, r: 12.6 },
  // Kedarnath Himalayan Shrine (Northern Crown)
  { x: 0, z: -68, r: 8.6 },
  // Jantar Mantar Observatory (Jaipur · Rajasthan)
  { x: -38, z: -68, r: 11.4 },
  // Hawa Mahal Palace (Jaipur · Rajasthan)
  { x: -30, z: -82, r: 10.6 },
  // Modhera Sun Temple & Surya Kund (North Gujarat)
  { x: -68, z: -28, r: 8.8 },
  // Bishnupur Terracotta Temple (Bengal East)
  { x: 74, z: -14, r: 7.4 },
  // Great Sanchi Stupa (Central Madhya Pradesh)
  { x: -2, z: -32, r: 9.8 },
  // Konark Sun Temple (Odisha East Coast)
  { x: 56, z: 40, r: 9.6 },
  // Meenakshi Gopuram Gate (Madurai · Tamil Nadu South)
  { x: 0, z: 104, r: 6.4 },
  // Kailasa Temple (Ellora · Maharashtra)
  { x: -54, z: 40, r: 11.2 },
  // North-East Landmarks: Sikkim Pagoda, Meghalaya Living-Root Bridge piers & Tawang Gompa
  { x: 74, z: -56, r: 7.8 },
  { x: 83, z: -33, r: 2.8 },
  { x: 101, z: -39, r: 2.8 },
  { x: 180, z: -82, r: 9.0 },
  // Solid Bengal & North-East coastal rock & boulder clusters so riders never pass through them
  { x: 92, z: -16, r: 3.8 },
  { x: 116, z: -24, r: 3.9 },
  { x: 148, z: -32, r: 4.2 },
  { x: 176, z: -54, r: 4.2 },
  { x: 184, z: -92, r: 4.6 },
  // Massive rocky cliff shoulders framing the Darjeeling viaduct tunnel portals (directly on approach before Tawang Gompa)
  { x: 131.5, z: -74.9, r: 4.5 },
  { x: 143.5, z: -73.4, r: 16.5 },
  { x: 154.0, z: -73.9, r: 14.5 },
  { x: 60.5, z: -74.9, r: 4.5 },
  { x: 48.5, z: -73.4, r: 13.5 },
  { x: 38.1, z: -73.9, r: 10.0 },
  // Arrival Painted Gopuram/Torana World Portal pillars
  { x: PORTAL_GATE_POINT[0] - 4.6, z: PORTAL_GATE_POINT[1], r: 1.6 },
  { x: PORTAL_GATE_POINT[0] + 4.6, z: PORTAL_GATE_POINT[1], r: 1.6 },
]

/** Volumetric obstacle bounds queried by CameraRig's spring-arm so temples never block the player. */
export const CAMERA_OBSTACLES: readonly CameraObstacle[] = [
  { x: 22, z: 76, r: 11.8, h: 30 }, // Brihadeeswarar Vimana
  { x: 0, z: -68, r: 8.8, h: 20 }, // Kedarnath North Crown
  { x: -38, z: -68, r: 10.6, h: 15 }, // Jantar Mantar (Jaipur)
  { x: -30, z: -82, r: 10.2, h: 19 }, // Hawa Mahal (Jaipur)
  { x: -68, z: -28, r: 8.2, h: 15 }, // Modhera Sun Temple (North Gujarat)
  { x: 74, z: -14, r: 7.4, h: 14 }, // Bishnupur Terracotta Temple
  { x: -2, z: -32, r: 9.4, h: 14 }, // Great Sanchi Stupa (MP)
  { x: 56, z: 40, r: 9.2, h: 18 }, // Konark Sun Temple
  { x: -54, z: 40, r: 10.6, h: 19 }, // Kailasa Temple
  { x: 0, z: 104, r: 6.8, h: 22 }, // Meenakshi Gopuram
  { x: 74, z: -56, r: 7.8, h: 17 }, // Sikkim Pagoda
  { x: 180, z: -82, r: 9.0, h: 18 }, // Tawang Monastery
  { x: -10.1, z: 44, r: 3.1, h: 21 }, // Sanchi Torana West Pillar
  { x: 10.1, z: 44, r: 3.1, h: 21 }, // Sanchi Torana East Pillar
  { x: -26, z: -30, r: 4.8, h: 12 }, // Vedic Mandapa NW
  { x: 26, z: -30, r: 4.8, h: 12 }, // Vedic Mandapa NE
]

const RIDER_RADIUS = 2.15

/** Resolve horizontal collisions cleanly against monument plinths & the Lotus Reflecting Pool,
 *  while keeping EVERY Indian beach, Kanyakumari tip, boardwalk, and offshore island freely accessible! */
export function resolveElephantCollisions(x: number, z: number): { x: number; z: number } {
  let nx = x
  let nz = z

  // 1. Keep inside the wide scenic world bounding frame (India + Sri Lanka + Lakshadweep + Andamans)
  // Allow seamless bidirectional travel on the Himachali/Kashmir suspension bridge & lookout deck!
  const onBridgeSpan = Math.abs(nx) <= 4.4 && nz <= -102.5 && nz >= -139.0
  const clamped = clampToWorldBounds(nx, nz)
  nx = clamped.x
  nz = clamped.z
  if (onBridgeSpan) {
    // Only guard the left/right side cables so riders can freely exit south onto Kedarnath OR north onto the lookout & mountain!
    nx = Math.max(-2.8, Math.min(2.8, nx))
  }

  // 2. Push grounded rides softly outside the compact circular Golden Sun-Chariot dais (radius 6.2m)
  const daisX = 0
  const daisZ = 3
  const daisMin = 6.2 + RIDER_RADIUS
  const ddx = nx - daisX
  const ddz = nz - daisZ
  const dDist = Math.hypot(ddx, ddz)
  if (dDist < daisMin && dDist > 0.001) {
    nx = daisX + (ddx / dDist) * daisMin
    nz = daisZ + (ddz / dDist) * daisMin
  }

  // 3. Two-pass push outside circular landmark plinths & overlapping rock/cliff clusters
  for (let pass = 0; pass < 2; pass++) {
    for (const col of CIRCLE_COLLIDERS) {
      const cdx = nx - col.x
      const cdz = nz - col.z
      const dist = Math.hypot(cdx, cdz)
      const minDist = col.r + RIDER_RADIUS
      if (dist < minDist && dist > 0.001) {
        nx = col.x + (cdx / dist) * minDist
        nz = col.z + (cdz / dist) * minDist
      }
    }
  }

  return { x: nx, z: nz }
}

/** Lightweight tangential steering deflection so click-to-walk smoothly skirts
 *  around the Pushkarani pool and monument plinths instead of pushing head-on. */
export function steerAroundObstacles(x: number, z: number, tx: number, tz: number): [number, number] {
  const dirX = tx - x
  const dirZ = tz - z
  const dist = Math.hypot(dirX, dirZ)
  if (dist < 2.5) return [tx, tz]

  const lookDist = Math.min(dist, 12)
  const probeX = x + (dirX / dist) * lookDist
  const probeZ = z + (dirZ / dist) * lookDist

  // Skirt gently around the compact circular Golden Sun-Chariot dais
  const dd = Math.hypot(probeX, probeZ - 3)
  if (dd < 8.4) {
    const ang = Math.atan2(z - 3, x)
    const perpSign = x * (tz - z) - (z - 3) * (tx - x) >= 0 ? 1 : -1
    const dodgeA = ang + perpSign * 0.9
    return [Math.cos(dodgeA) * 10.6, 3 + Math.sin(dodgeA) * 10.6]
  }

  // Skirt tangentially around circular landmark plinths
  for (const col of CIRCLE_COLLIDERS) {
    const cdx = probeX - col.x
    const cdz = probeZ - col.z
    const cdist = Math.hypot(cdx, cdz)
    if (cdist < col.r + 3.6) {
      const ang = Math.atan2(z - col.z, x - col.x)
      const perpSign = (x - col.x) * (tz - z) - (z - col.z) * (tx - x) >= 0 ? 1 : -1
      const dodgeA = ang + perpSign * 0.9
      return [col.x + Math.cos(dodgeA) * (col.r + 5.8), col.z + Math.sin(dodgeA) * (col.r + 5.8)]
    }
  }

  return [tx, tz]
}
