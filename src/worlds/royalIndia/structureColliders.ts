import { POOL_CENTER, POOL_HALF_L, POOL_HALF_W, PORTAL_GATE_POINT } from './islandConfig'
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
  // Jantar Mantar Observatory (Jaipur · Rajasthan West)
  { x: -40, z: -28, r: 11.4 },
  // Hawa Mahal Palace (Jaipur · Rajasthan)
  { x: -34, z: -56, r: 11.2 },
  // Bishnupur Terracotta Temple (East Heartland)
  { x: 56, z: -10, r: 7.4 },
  // Great Sanchi Stupa (Madhya Pradesh Central)
  { x: 32, z: -38, r: 9.8 },
  // Konark Sun Temple (Odisha East Coast)
  { x: 56, z: 40, r: 9.6 },
  // Meenakshi Gopuram Gate (Madurai · Tamil Nadu South)
  { x: 0, z: 104, r: 6.4 },
  // Kailasa Temple (Ellora · Maharashtra)
  { x: -54, z: 40, r: 11.2 },
  // Arrival Painted Gopuram/Torana World Portal pillars
  { x: PORTAL_GATE_POINT[0] - 4.6, z: PORTAL_GATE_POINT[1], r: 1.6 },
  { x: PORTAL_GATE_POINT[0] + 4.6, z: PORTAL_GATE_POINT[1], r: 1.6 },
]

/** Volumetric obstacle bounds queried by CameraRig's spring-arm so temples never block the player. */
export const CAMERA_OBSTACLES: readonly CameraObstacle[] = [
  { x: 22, z: 76, r: 11.8, h: 30 }, // Brihadeeswarar Vimana
  { x: 0, z: -68, r: 8.8, h: 20 }, // Kedarnath North Crown
  { x: -40, z: -28, r: 10.6, h: 15 }, // Jantar Mantar
  { x: -34, z: -56, r: 10.5, h: 19 }, // Hawa Mahal (Jaipur)
  { x: 56, z: -10, r: 7.4, h: 14 }, // Bishnupur Terracotta Temple
  { x: 32, z: -38, r: 9.4, h: 14 }, // Great Sanchi Stupa
  { x: 56, z: 40, r: 9.2, h: 18 }, // Konark Sun Temple
  { x: -54, z: 40, r: 10.6, h: 19 }, // Kailasa Temple
  { x: 0, z: 104, r: 6.8, h: 22 }, // Meenakshi Gopuram
  { x: -10.1, z: 44, r: 3.1, h: 21 }, // Sanchi Torana West Pillar
  { x: 10.1, z: 44, r: 3.1, h: 21 }, // Sanchi Torana East Pillar
  { x: -26, z: -30, r: 4.8, h: 12 }, // Vedic Mandapa NW
  { x: 26, z: -30, r: 4.8, h: 12 }, // Vedic Mandapa NE
  { x: -26, z: 36, r: 4.8, h: 12 }, // Vedic Mandapa SW
  { x: 26, z: 36, r: 4.8, h: 12 }, // Vedic Mandapa SE
]

const RIDER_RADIUS = 2.15

/** Resolve horizontal collisions cleanly against monument plinths & the Lotus Reflecting Pool,
 *  while keeping EVERY Indian beach, Kanyakumari tip, boardwalk, and offshore island freely accessible! */
export function resolveElephantCollisions(x: number, z: number): { x: number; z: number } {
  let nx = x
  let nz = z

  // 1. Keep inside the wide scenic world bounding frame (India + Sri Lanka + Lakshadweep + Andamans)
  const deckDx = nx
  const deckDz = nz + 146
  const deckDist = Math.hypot(deckDx, deckDz)
  const onDeck = deckDist <= 9.2 && nz <= -137.0
  const onBridge = !onDeck && Math.abs(nx) <= 4.4 && nz <= -101.0 && nz >= -140.5

  if (onDeck) {
    if (deckDist > 7.4 && !(nz >= -140.2 && Math.abs(nx) <= 2.9)) {
      nx = (deckDx / deckDist) * 7.4
      nz = -146 + (deckDz / deckDist) * 7.4
    }
  } else if (onBridge) {
    nx = Math.max(-2.8, Math.min(2.8, nx))
    if (nz < -138.2) nz = -138.2
  } else {
    const clamped = clampToWorldBounds(nx, nz)
    nx = clamped.x
    nz = clamped.z
  }

  // 2. Push grounded rides outside central Lotus Reflecting Pool AABB
  const hw = POOL_HALF_W + RIDER_RADIUS * 0.85
  const hl = POOL_HALF_L + RIDER_RADIUS * 0.85
  const dx = nx - POOL_CENTER[0]
  const dz = nz - POOL_CENTER[1]
  if (Math.abs(dx) < hw && Math.abs(dz) < hl) {
    const penX = hw - Math.abs(dx)
    const penZ = hl - Math.abs(dz)
    if (penX < penZ) {
      nx = POOL_CENTER[0] + Math.sign(dx || 1) * hw
    } else {
      nz = POOL_CENTER[1] + Math.sign(dz || 1) * hl
    }
  }

  // 3. Push outside circular landmark plinths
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

  // Skirt around the Lotus Reflecting Pool rectangle
  const padX = POOL_HALF_W + 4.4
  const padZ = POOL_HALF_L + 4.4
  if (
    Math.abs(probeX - POOL_CENTER[0]) < padX &&
    Math.abs(probeZ - POOL_CENTER[1]) < padZ
  ) {
    const side = x >= POOL_CENTER[0] ? 1 : -1
    return [POOL_CENTER[0] + side * (padX + 2.5), Math.abs(z - POOL_CENTER[1]) > padZ ? z : tz]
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
