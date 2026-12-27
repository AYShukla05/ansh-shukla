export const PALACE_RADIUS = 112
export const MOAT_OUTER_RADIUS = 230
export const TERRAIN_SIZE = 760

export const SPAWN_POINT: [number, number] = [0, 68]
export const SPAWN_YAW = Math.PI // Facing North toward the Lotus Pool & Diwan-i-Khas

export const POOL_CENTER: [number, number] = [0, 4]
export const POOL_HALF_W = 15
export const POOL_HALF_L = 29
export const POOL_WATER_Y = 0.08
export const POOL_RIM_HEIGHT = 0.34

export const PORTAL_GATE_POINT: [number, number] = [-28, 72]
export const PORTAL_TRIGGER_RADIUS = 12.5
export const DIWAN_POINT: [number, number] = [0, -62]

export const WORLD_MIN_R = 110
export const ROYAL_LOTUS_POINTS: { id: string; x: number; z: number; label: string }[] = [
  { id: 'north-east-garden', x: 34, z: -48, label: 'North-East Jasmine Garden' },
  { id: 'north-west-garden', x: -34, z: -48, label: 'North-West Rose Terrace' },
  { id: 'east-cypress-walk', x: 34, z: 16, label: 'East Cypress Walk' },
  { id: 'west-cypress-walk', x: -34, z: 16, label: 'West Cypress Walk' },
  { id: 'south-terrace', x: 0, z: 46, label: 'Lotus Pool Overlook' },
]
