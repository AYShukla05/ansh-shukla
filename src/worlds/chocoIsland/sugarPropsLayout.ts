import { getTerrainHeight } from './terrainHeight'
import { getBridgeHeightAt, bridges } from './bridgeLayout'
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

interface StarSeed {
  x: number
  z: number
  label: string
  clue: string
  extraY?: number
}

const STAR_SPOTS: StarSeed[] = [
  {
    x: -10,
    z: 60,
    label: 'Bandstand Gazebo',
    clue: 'Inside the Bandstand Gazebo',
    extraY: 2.8,
  },
  {
    x: NORTH_BRIDGE.x,
    z: NORTH_BRIDGE.z,
    label: 'Chocolate Bridge',
    clue: 'Over the North Chocolate Bridge',
    extraY: 2.5,
  },
  {
    x: 95,
    z: 10,
    label: 'Picnic Meadow',
    clue: 'On the Striped Picnic Meadow',
    extraY: 2.5,
  },
  {
    x: 64,
    z: -148,
    label: 'Harbour Overlook',
    clue: 'By the Harbour Promenade',
    extraY: 2.5,
  },
  {
    x: -38,
    z: -45,
    label: 'Wishing Well',
    clue: 'Beside the Wishing Well',
    extraY: 2.5,
  },
]

export const SUGAR_STARS: SugarStarSpec[] = STAR_SPOTS.map((spot, id) => {
  const bridgeY = getBridgeHeightAt(spot.x, spot.z)
  const groundY = bridgeY ?? getTerrainHeight(spot.x, spot.z)
  return {
    id,
    x: spot.x,
    y: groundY + (spot.extraY ?? 2.5),
    z: spot.z,
    label: spot.label,
    clue: spot.clue,
  }
})

