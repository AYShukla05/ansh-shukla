import { getMountainHeight, getTerrainHeight } from './terrainHeight'
import { getBridgeHeightAt, bridges } from './bridgeLayout'
import { getRiverChannelInfo } from './riverPath'
import { getPathDistance } from './pathNetwork'
import { MID_BALCONIES, getMountainTrailHeightAt } from './mountainTrailLayout'
import { SPAWN_POINT, SPAWN_YAW } from './islandConfig'
import { candy } from './materials/candyPalette'

export interface BouncePadSpec {
  id: number
  x: number
  y: number
  z: number
  radius: number
  color: string
}

export interface SugarStarSpec {
  id: number
  x: number
  y: number
  z: number
  label: string
  clue: string
}

/** Shared hover height above the terrain/bridge surface for collectible Sugar Stars. */
export const STAR_HOVER_Y = 3.8

const PAD_COORDS: [number, number, string][] = [
  // Just past Arrival forecourt on the meadow side
  [
    SPAWN_POINT[0] + Math.sin(SPAWN_YAW) * 16 + Math.cos(SPAWN_YAW) * 8,
    SPAWN_POINT[1] + Math.cos(SPAWN_YAW) * 16 - Math.sin(SPAWN_YAW) * 8,
    candy.strawberry,
  ],
  // Cupcake Academy south lawn
  [148, 86, candy.candyLavender],
  // Toffee Beanstalk meadow
  [78, 84, candy.mintDeep],
  // Candy Castle SE lawn
  [-84, 12, candy.candyPink],
  // Gazebo central meadow
  [-12, 46, candy.candyYellow],
  // Project Harbour promenade overlook
  [58, -140, candy.candyTeal],
]

export const BOUNCE_PADS: BouncePadSpec[] = PAD_COORDS.map(([x, z, color], id) => ({
  id,
  x,
  y: getTerrainHeight(x, z),
  z,
  radius: 3.1,
  color,
}))

// Active bounce squash timestamps (module-level so SugarRushProps animates without React re-renders)
export const bouncePadPulse: Record<number, number> = {}

export function triggerBouncePad(id: number): void {
  bouncePadPulse[id] = performance.now()
}

const NORTH_BRIDGE = bridges.reduce(
  (best, b) => (b.z > best.z ? b : best),
  bridges[0] ?? { x: -30, z: 18 },
)

const SOUTH_BRIDGE = bridges.reduce(
  (best, b) => (b.z < best.z ? b : best),
  bridges[bridges.length - 1] ?? { x: -4, z: -139 },
)

interface StarCandidate {
  x: number
  z: number
  label: string
  clue: string
  /** Optional jitter radius (kept inside the cleared path corridor). */
  jitter?: number
  onBridge?: boolean
  onTrail?: boolean
}

// Verified open-air, tree-free candidate zones placed along the cleared cookie
// road corridor (29u tree-free strip), arched bridges, mid-trail balconies, and
// open lawns outside any gazebo/well roof so stars never hide inside canopies.
const STAR_CANDIDATES: StarCandidate[] = [
  ...MID_BALCONIES.map((b) => ({
    x: b.x,
    z: b.z,
    label: `${b.tierLabel} Balcony`,
    clue: `Resting on the ${b.tierLabel} scenic pull-out`,
    onTrail: true,
  })),
  {
    x: NORTH_BRIDGE.x,
    z: NORTH_BRIDGE.z,
    label: 'North Bridge',
    clue: 'Over the North Chocolate Bridge',
    onBridge: true,
  },
  {
    x: SOUTH_BRIDGE.x,
    z: SOUTH_BRIDGE.z,
    label: 'South Bridge',
    clue: 'Over the South Chocolate Bridge',
    onBridge: true,
  },
  {
    x: 155,
    z: 55,
    label: 'Academy Road',
    clue: 'On the east trail south of Cupcake Academy',
    jitter: 4,
  },
  {
    x: 142,
    z: 102,
    label: 'Academy Arch',
    clue: 'Along the path between Academy & Beanstalk',
    jitter: 4,
  },
  {
    x: 92,
    z: 112,
    label: 'Beanstalk Bend',
    clue: 'On the north trail beside Toffee Beanstalk',
    jitter: 3.5,
  },
  {
    x: 90,
    z: 138,
    label: 'Jelly-Flower Field',
    clue: 'In the open Jelly-Flower Field up north',
  },
  {
    x: 40,
    z: 74,
    label: 'Mountain Curve',
    clue: 'Along the meadow bend below Cake Mountain',
    jitter: 4,
  },
  {
    x: 16,
    z: 26,
    label: 'Meadow Crossing',
    clue: 'On the trail just east of North Bridge',
    jitter: 3.5,
  },
  {
    x: 3,
    z: 58,
    label: 'Gazebo Lawn',
    clue: 'On the sunny lawn east of the Bandstand Gazebo',
  },
  {
    x: -74,
    z: 22,
    label: 'Castle Approach',
    clue: 'On the cookie road approaching Candy Castle',
    jitter: 3.5,
  },
  {
    x: -102,
    z: -16,
    label: 'West Meadow Road',
    clue: 'Along the west road south of Candy Castle',
    jitter: 4,
  },
  {
    x: -100,
    z: -44,
    label: 'Workshop Lane',
    clue: "On the sunny road north of Tinker's Workshop",
    jitter: 3.5,
  },
  {
    x: -37,
    z: -45,
    label: 'Wishing Well Lawn',
    clue: 'On the open lawn beside the Wishing Well',
  },
  {
    x: -118,
    z: -108,
    label: 'Village Lane',
    clue: 'On the cookie lane above Gingerbread Village',
    jitter: 4,
  },
  {
    x: -94,
    z: -150,
    label: 'South Meadow Road',
    clue: 'Along the south road east of Gingerbread Village',
    jitter: 4,
  },
  {
    x: -60,
    z: -146,
    label: 'Grove Overlook',
    clue: 'On the south trail near Gumdrop Grove',
    jitter: 3.5,
  },
  {
    x: 34,
    z: -142,
    label: 'Harbour Road',
    clue: 'Along the road east of South Bridge',
    jitter: 4,
  },
  {
    x: 58,
    z: -152,
    label: 'Harbour Promenade',
    clue: 'By the Project Harbour promenade fork',
  },
  {
    x: 122,
    z: -134,
    label: 'Coastal Bend',
    clue: 'On the path between Harbour & Windmill',
    jitter: 4,
  },
  {
    x: 95,
    z: 10,
    label: 'Picnic Meadow',
    clue: 'Above the Striped Picnic Meadow',
  },
  {
    x: 154,
    z: -56,
    label: 'Windmill Road',
    clue: 'On the trail between the Windmill and Station',
    jitter: 3.5,
  },
  {
    x: 214,
    z: -44,
    label: 'East Cove',
    clue: 'Overlooking the East Cove jetty',
  },
]

function isValidStarSpot(x: number, z: number, onBridge: boolean, onTrail = false): boolean {
  if (Math.hypot(x - SPAWN_POINT[0], z - SPAWN_POINT[1]) < 40) return false
  if (BOUNCE_PADS.some((p) => Math.hypot(x - p.x, z - p.z) < 7.5)) return false
  if (onBridge) return getBridgeHeightAt(x, z) !== null
  if (onTrail) return getMountainTrailHeightAt(x, z) !== null

  const terrainY = getTerrainHeight(x, z)
  if (terrainY < 1.2) return false
  if (getMountainHeight(x, z) >= 3.0) return false
  const river = getRiverChannelInfo(x, z)
  if (river.distance < river.halfWidth + 5.5) return false
  return true
}

function shuffleInPlace<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = items[i]
    items[i] = items[j]
    items[j] = tmp
  }
  return items
}

/** Generates a fresh, widely spaced, tree-free set of randomized Sugar Stars
 *  every time a visitor enters Bonbon Isle. */
export function generateRandomSugarStars(count = 5): SugarStarSpec[] {
  const pool = shuffleInPlace([...STAR_CANDIDATES]).flatMap((spot) => {
    let x = spot.x
    let z = spot.z
    if (spot.jitter && !spot.onBridge && !spot.onTrail) {
      for (let attempt = 0; attempt < 6; attempt++) {
        const angle = Math.random() * Math.PI * 2
        const dist = Math.random() * spot.jitter
        const jx = spot.x + Math.cos(angle) * dist
        const jz = spot.z + Math.sin(angle) * dist
        if (getPathDistance(jx, jz) <= 8 && isValidStarSpot(jx, jz, false)) {
          x = jx
          z = jz
          break
        }
      }
    }
    if (!isValidStarSpot(x, z, Boolean(spot.onBridge), Boolean(spot.onTrail))) return []
    const bridgeY = getBridgeHeightAt(x, z)
    const trailY = spot.onTrail ? getMountainTrailHeightAt(x, z) : null
    const groundY = trailY ?? bridgeY ?? getTerrainHeight(x, z)
    return [{ x, y: groundY + STAR_HOVER_Y, z, label: spot.label, clue: spot.clue }]
  })

  const chosen: typeof pool = []
  const thresholds = [105, 80, 55, 0]
  for (const minDist of thresholds) {
    for (const candidate of pool) {
      if (chosen.length >= count) break
      if (chosen.includes(candidate)) continue
      if (chosen.every((c) => Math.hypot(c.x - candidate.x, c.z - candidate.z) >= minDist)) {
        chosen.push(candidate)
      }
    }
    if (chosen.length >= count) break
  }

  return chosen.map((spot, id) => ({ id, ...spot }))
}
