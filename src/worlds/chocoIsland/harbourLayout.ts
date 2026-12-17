import { projects } from '../../content/projects'
import { HARBOUR_CENTER } from './islandConfig'
import { getTerrainHeight } from './terrainHeight'

// Pure layout math for Project Harbour extracted from ProjectHarbour.tsx so
// navigation, minimap, proximity, and character grounding do not pull the
// large 3D harbour mesh bundle into the initial chunk.
export const [HARBOUR_CX, HARBOUR_CZ] = HARBOUR_CENTER
export const HARBOUR_GROUND = getTerrainHeight(HARBOUR_CX, HARBOUR_CZ)

const N = Math.max(1, projects.length)
export const BERTH_COUNT = N
/** local +Z is the bay's seaward normal; local -Z is the landward plaza. */
export const WHARF_DIR = 2.269
export const HARBOUR_WATER_Y = -1.2 - HARBOUR_GROUND
export const DECK_Y = 0.5
export const PLAZA_R = 12
export const HARBOUR_COLLIDER_RADIUS = 24

const P0: [number, number] = [-4, 6]
const P1: [number, number] = [24, 14]
const P2: [number, number] = [46, 34]

export function bezPier(t: number): [number, number] {
  const u = 1 - t
  return [
    u * u * P0[0] + 2 * u * t * P1[0] + t * t * P2[0],
    u * u * P0[1] + 2 * u * t * P1[1] + t * t * P2[1],
  ]
}

export function bezPierTan(t: number): [number, number] {
  const dx = 2 * (1 - t) * (P1[0] - P0[0]) + 2 * t * (P2[0] - P1[0])
  const dz = 2 * (1 - t) * (P1[1] - P0[1]) + 2 * t * (P2[1] - P1[1])
  const L = Math.hypot(dx, dz) || 1
  return [dx / L, dz / L]
}

export const PIER_PTS: [number, number][] = [[1, -2], ...Array.from({ length: 13 }, (_, i) => bezPier(i / 12))]
export const FINGER_LEN = 20
export const FINGER_W = 4.4

export interface Berth {
  root: [number, number]
  /** unit seaward normal of the pier at this berth (finger heads this way) */
  yaw: number
}

export const BERTHS: Berth[] = Array.from({ length: BERTH_COUNT }, (_, i) => {
  const t = BERTH_COUNT === 1 ? 0.44 : 0.12 + (i / (BERTH_COUNT - 1)) * 0.78
  const root = bezPier(t)
  const [tx, tz] = bezPierTan(t)
  let nx = tz
  let nz = -tx
  if (nz < 0) {
    nx = -nx
    nz = -nz
  }
  return { root, yaw: Math.atan2(nx, nz) }
})

const COS_WHARF = Math.cos(WHARF_DIR)
const SIN_WHARF = Math.sin(WHARF_DIR)
const PIER_DECK_TOP_Y = HARBOUR_GROUND + DECK_Y + 0.09
const PLAZA_DECK_TOP_Y = HARBOUR_GROUND + DECK_Y

export function harbourLocalToWorld(lx: number, lz: number): [number, number] {
  return [
    HARBOUR_CX + lx * COS_WHARF + lz * SIN_WHARF,
    HARBOUR_CZ - lx * SIN_WHARF + lz * COS_WHARF,
  ]
}

export function worldToHarbourLocal(wx: number, wz: number): [number, number] {
  const dx = wx - HARBOUR_CX
  const dz = wz - HARBOUR_CZ
  return [dx * COS_WHARF - dz * SIN_WHARF, dx * SIN_WHARF + dz * COS_WHARF]
}

function distToSegmentSq(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const abx = bx - ax
  const abz = bz - az
  const lenSq = abx * abx + abz * abz
  const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq)) : 0
  const dx = px - (ax + abx * t)
  const dz = pz - (az + abz * t)
  return dx * dx + dz * dz
}

export interface HarbourProjectStop {
  id: string
  projectTitle: string
  label: string
  position: [number, number]
  triggerRadius: number
}

/** One proximity trigger per berthed project galleon/finger dock so every ship
 *  opens the Projects panel directly to that project's details. */
export const HARBOUR_PROJECT_STOPS: HarbourProjectStop[] = BERTHS.flatMap((b, i) => {
  const project = projects[i]
  if (!project) return []
  const cosB = Math.cos(b.yaw)
  const sinB = Math.sin(b.yaw)
  const bx = 4.0
  const bz = FINGER_LEN * 0.5
  const lx = b.root[0] + bx * cosB + bz * sinB
  const lz = b.root[1] - bx * sinB + bz * cosB
  const [wx, wz] = harbourLocalToWorld(lx, lz)
  return [
    {
      id: `project::${project.title}`,
      projectTitle: project.title,
      label: `${project.title} · Project`,
      position: [wx, wz],
      triggerRadius: 24,
    },
  ]
})

/** Returns the walkable deck Y when standing on Project Harbour's plaza,
 *  curved main pier, or any finger dock (otherwise null). */
export function getHarbourDeckHeightAt(wx: number, wz: number): number | null {
  const dx = wx - HARBOUR_CX
  const dz = wz - HARBOUR_CZ
  if (dx * dx + dz * dz > 86 * 86) return null

  const [lx, lz] = worldToHarbourLocal(wx, wz)

  const pierHalfSq = 4.0 * 4.0
  for (let i = 0; i < PIER_PTS.length - 1; i++) {
    const [ax, az] = PIER_PTS[i]
    const [bx, bz] = PIER_PTS[i + 1]
    if (distToSegmentSq(lx, lz, ax, az, bx, bz) <= pierHalfSq) {
      return PIER_DECK_TOP_Y
    }
  }

  const fingerHalfX = FINGER_W * 0.5 + 0.65
  for (const b of BERTHS) {
    const rdx = lx - b.root[0]
    const rdz = lz - b.root[1]
    const cosB = Math.cos(b.yaw)
    const sinB = Math.sin(b.yaw)
    const fx = rdx * cosB - rdz * sinB
    const fz = rdx * sinB + rdz * cosB
    if (Math.abs(fx) <= fingerHalfX && fz >= -1.2 && fz <= FINGER_LEN + 0.7) {
      return PIER_DECK_TOP_Y
    }
  }

  const pdx = lx
  const pdz = lz + 3
  if (pdx * pdx + pdz * pdz <= (PLAZA_R + 1.2) * (PLAZA_R + 1.2)) {
    return PLAZA_DECK_TOP_Y
  }

  return null
}
