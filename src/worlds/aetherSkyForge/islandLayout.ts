export type SectionId = 'about' | 'skills' | 'project' | 'experience' | 'education' | 'contact'

export interface SkyIsletDef {
  id: SectionId
  label: string
  landmark: string
  zone: string
  accentColor: string
  /** Center of the landmark in world XZ */
  position: [number, number]
  /** Top deck surface Y height */
  deckY: number
  /** Walkable/solid radius for proximity/map */
  radius: number
  /** Hover height offset above deck */
  dockHoverY: number
  /** Distance from landmark center where prompt activates */
  triggerRadius: number
  /** Ideal approach offset distance from center (facing landmark) */
  approachDist: number
  /** Ideal yaw facing the landmark from approach point */
  facingYaw: number
  /** Bottom rock depth (used for separate crag islands) */
  rockDepth: number
  /** Whether this landmark sits on the grand central citadel rock */
  onCentral?: boolean
}

export interface ArchedFootbridge {
  from: [number, number, number]
  to: [number, number, number]
  width: number
  archHeight: number
}

export interface SkyVista {
  id: string
  label: string
  title: string
  note: string
  pos: [number, number, number]
  lookAt: [number, number, number]
}

export interface CrystalCollectible {
  id: string
  position: [number, number, number]
  color: string
}

export interface FlightRingSpec {
  id: string
  pos: [number, number, number]
  rotY: number
  label: string
}

export const FLIGHT_COURSE_RINGS: FlightRingSpec[] = [
  { id: 'r1', pos: [0, 26.0, 54.0], rotY: 0, label: 'Gateway Arc' },
  { id: 'r2', pos: [-62.0, 30.0, 9.0], rotY: 0.55, label: 'Foundry Pass' },
  { id: 'r3', pos: [0, 52.0, -68.0], rotY: 0, label: 'Spire Crown' },
  { id: 'r4', pos: [65.0, 36.0, -30.0], rotY: -0.55, label: 'Owlery Dive' },
  { id: 'r5', pos: [52.0, 34.0, 34.0], rotY: 0.85, label: 'Orrery Sweep' },
]

export const WORLD_RADIUS = 136
export const MIN_ALTITUDE = 4
export const MAX_ALTITUDE = 84
/** Grand sweeping 3/4 arrival framing the rider in open sky with clear separation between Clocktower, Great Hall spires, Conservatory left, and Orrery right */
export const SPAWN_POS: [number, number, number] = [-28, 28, 96]
export const SPAWN_YAW = Math.PI - 0.28
export const CENTRAL_ROCK_RADIUS = 31.5
export const CENTRAL_ROCK_DEPTH = 34.0
export const VIADUCT_RING_RADIUS = 74.0
export const PORTAL_GATE_POS: [number, number, number] = [0, 0, 36.8]

export const GREAT_HALL_POS: [number, number] = [0, -45.5]
export const GREAT_HALL_DECK_Y = 3.8
export const GREAT_HALL_RADIUS = 24.5

export const QUIDDITCH_POS: [number, number] = [-89.0, -28.0]
export const QUIDDITCH_DECK_Y = 4.8
export const QUIDDITCH_RADIUS = 20.5

export const OWLERY_POS: [number, number] = [87.0, -32.0]
export const OWLERY_DECK_Y = 10.2
export const OWLERY_RADIUS = 12.2

export const SKY_DISTRICTS: SkyIsletDef[] = [
  {
    id: 'about',
    label: 'About',
    landmark: 'Grand Astral Clocktower',
    zone: 'Central Citadel',
    accentColor: '#ecc165',
    position: [0, -2.5],
    deckY: 0,
    radius: CENTRAL_ROCK_RADIUS,
    dockHoverY: 20.5,
    triggerRadius: 15.0,
    approachDist: 30,
    facingYaw: Math.PI,
    rockDepth: CENTRAL_ROCK_DEPTH,
    onCentral: true,
  },
  {
    id: 'education',
    label: 'Education',
    landmark: 'Glass Botanical Conservatory',
    zone: 'West Conservatory',
    accentColor: '#4cb5ab',
    position: [-20.0, 8.2],
    deckY: 0,
    radius: 10.2,
    dockHoverY: 13.5,
    triggerRadius: 13.0,
    approachDist: 23,
    facingYaw: Math.PI * 0.78,
    rockDepth: 0,
    onCentral: true,
  },
  {
    id: 'skills',
    label: 'Skills',
    landmark: 'Spiral Starlight Observatory',
    zone: 'East Observatory',
    accentColor: '#7c9cf5',
    position: [20.0, -2.6],
    deckY: 0,
    radius: 9.8,
    dockHoverY: 16.5,
    triggerRadius: 13.0,
    approachDist: 23,
    facingYaw: -Math.PI * 0.76,
    rockDepth: 0,
    onCentral: true,
  },
  {
    id: 'experience',
    label: 'Experience',
    landmark: 'Steam & Rune Foundry',
    zone: 'West Forge Crag',
    accentColor: '#e08b4f',
    position: [-56.0, 7.5],
    deckY: 1.6,
    radius: 14.6,
    dockHoverY: 15.5,
    triggerRadius: 18.0,
    approachDist: 26,
    facingYaw: Math.PI * 0.42,
    rockDepth: 22.0,
  },
  {
    id: 'project',
    label: 'Projects',
    landmark: 'Celestial Brass Orrery',
    zone: 'East Orrery Crag',
    accentColor: '#f4c75c',
    position: [56.0, 4.5],
    deckY: 2.0,
    radius: 14.6,
    dockHoverY: 17.0,
    triggerRadius: 18.0,
    approachDist: 26,
    facingYaw: -Math.PI * 0.42,
    rockDepth: 23.0,
  },
  {
    id: 'contact',
    label: 'Contact',
    landmark: 'Viaduct Library Arcade',
    zone: 'South Arcade Station',
    accentColor: '#d9777f',
    position: [-26.0, 49.0],
    deckY: 0.6,
    radius: 12.8,
    dockHoverY: 13.5,
    triggerRadius: 16.5,
    approachDist: 22,
    facingYaw: Math.PI * 0.85,
    rockDepth: 18.0,
  },
]

export function getSkyDistrict(id: SectionId): SkyIsletDef {
  return SKY_DISTRICTS.find((d) => d.id === id) ?? SKY_DISTRICTS[0]
}

export const SOUTH_PLAZA_POS: [number, number] = [0, 36.8]
export const SOUTH_PLAZA_DECK_Y = -0.2
export const SOUTH_PLAZA_RADIUS = 8.4

/** Ornate arched brass truss footbridges linking the central rock to flanking crags & castle wings */
export const ARCHED_FOOTBRIDGES: ArchedFootbridge[] = [
  { from: [-29.0, 0.2, 4.2], to: [-43.0, 1.6, 6.2], width: 3.8, archHeight: 3.8 },
  { from: [29.0, 0.2, 2.0], to: [43.0, 2.0, 3.4], width: 3.8, archHeight: 3.8 },
  { from: [-6.8, 0.0, 33.2], to: [-17.5, 0.6, 42.0], width: 3.4, archHeight: 2.5 },
  // Grand north stone-and-brass gallery bridge up to the Great Hall terrace
  { from: [0, 0.5, -26.5], to: [0, 3.8, -32.0], width: 6.4, archHeight: 2.8 },
  // Sky-bridges connecting flanking crags out to Quidditch Pitch & Owlery Spire
  { from: [-65.0, 1.8, -1.5], to: [-78.0, 4.8, -15.5], width: 3.5, archHeight: 4.4 },
  { from: [64.0, 2.2, -4.5], to: [78.0, 10.2, -24.5], width: 3.2, archHeight: 5.2 },
]

export const AETHER_CRYSTALS: CrystalCollectible[] = [
  { id: 'c1', position: [-36.0, 14.5, 5.2], color: '#38bdf8' },
  { id: 'c2', position: [-89.0, 24.0, -28.0], color: '#ecc165' },
  { id: 'c3', position: [0, 42.0, -72.0], color: '#a78bfa' },
  { id: 'c4', position: [87.0, 36.0, -32.0], color: '#38bdf8' },
  { id: 'c5', position: [36.0, 15.0, 2.8], color: '#ecc165' },
]

export const SKY_VISTAS: SkyVista[] = [
  {
    id: 'citadel-hero',
    label: 'Citadel',
    title: 'Grand Astral Citadel',
    note: 'Colossal Clocktower, Botanical Conservatory, Starlight Observatory, and the soaring Great Hall behind.',
    pos: [16, 36, 126],
    lookAt: [0, 16, -14],
  },
  {
    id: 'great-hall',
    label: 'Great Hall',
    title: 'Candlelit Great Hall & Spires',
    note: 'Soaring slate-blue conical turrets, Gothic rose window, and glowing lantern eaves above the north crag.',
    pos: [40, 34, -84],
    lookAt: [0, 22, -45],
  },
  {
    id: 'quidditch-pitch',
    label: 'Pitch',
    title: 'Sky-Pitch Quidditch Arena',
    note: 'Four-house spectator towers, towering brass hoops, and a streaking golden snitch above the clouds.',
    pos: [-122, 34, 6],
    lookAt: [-89, 13, -28],
  },
  {
    id: 'owlery-spire',
    label: 'Owlery',
    title: 'High Owlery Spire',
    note: 'Windswept pinnacle stone tower circled by snowy owls overlooking the aqueduct ring.',
    pos: [120, 38, -2],
    lookAt: [87, 24, -32],
  },
  {
    id: 'viaduct-arc',
    label: 'Viaduct',
    title: 'Amphitheater Sky-Viaduct',
    note: 'A sweeping stone aqueduct ring anchored by twin Gothic gatehouses.',
    pos: [-78, 44, -104],
    lookAt: [0, 14, -12],
  },
  {
    id: 'orrery-orbit',
    label: 'Orrery',
    title: 'Celestial Brass Orrery',
    note: 'Colossal golden armillary rings orbiting a glowing solar sphere above hanging lanterns.',
    pos: [88, 25, 36],
    lookAt: [56, 13, 4.5],
  },
  {
    id: 'forge-steam',
    label: 'Foundry',
    title: 'Steam & Rune Foundry',
    note: 'Warm brick gables and towering copper smokestacks venting pearly clouds.',
    pos: [-88, 24, 38],
    lookAt: [-56, 9, 7.5],
  },
  {
    id: 'arcade-station',
    label: 'Arcade',
    title: 'Viaduct Library Arcade',
    note: 'Verdigris barrel-vault gallery glowing amber along the southern sky-bridge.',
    pos: [-48, 17, 78],
    lookAt: [-26, 6, 46],
  },
]

export function getSkyZoneLabel(x: number, z: number): string {
  if (Math.hypot(x - QUIDDITCH_POS[0], z - QUIDDITCH_POS[1]) < QUIDDITCH_RADIUS + 16) return 'Sky-Pitch Arena'
  if (Math.hypot(x - OWLERY_POS[0], z - OWLERY_POS[1]) < OWLERY_RADIUS + 16) return 'High Owlery Spire'
  if (Math.hypot(x - GREAT_HALL_POS[0], z - GREAT_HALL_POS[1]) < GREAT_HALL_RADIUS + 14) return 'Great Hall Terrace'
  let closest = SKY_DISTRICTS[0]
  let best = Math.hypot(x - closest.position[0], z - closest.position[1])
  for (let i = 1; i < SKY_DISTRICTS.length; i++) {
    const d = SKY_DISTRICTS[i]
    const dist = Math.hypot(x - d.position[0], z - d.position[1])
    if (dist < best) {
      best = dist
      closest = d
    }
  }
  if (best < closest.radius + 14) return closest.zone
  return 'Open Skyways'
}
