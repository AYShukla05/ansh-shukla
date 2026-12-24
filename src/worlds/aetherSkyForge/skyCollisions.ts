import { Vector3 } from 'three'
import {
  CENTRAL_ROCK_DEPTH,
  CENTRAL_ROCK_RADIUS,
  GREAT_HALL_DECK_Y,
  GREAT_HALL_POS,
  GREAT_HALL_RADIUS,
  OWLERY_DECK_Y,
  OWLERY_POS,
  OWLERY_RADIUS,
  PORTAL_GATE_POS,
  QUIDDITCH_DECK_Y,
  QUIDDITCH_POS,
  QUIDDITCH_RADIUS,
  SKY_DISTRICTS,
  SOUTH_PLAZA_DECK_Y,
  SOUTH_PLAZA_POS,
  SOUTH_PLAZA_RADIUS,
  VIADUCT_RING_RADIUS,
} from './islandLayout'

interface IslandSolid {
  x: number
  z: number
  r: number
  deckY: number
  depth: number
}

interface CylinderSolid {
  x: number
  z: number
  r: number
  baseY: number
  topY: number
}

interface SphereSolid {
  x: number
  y: number
  z: number
  r: number
}

const edu = SKY_DISTRICTS.find((d) => d.id === 'education')!
const skills = SKY_DISTRICTS.find((d) => d.id === 'skills')!
const exp = SKY_DISTRICTS.find((d) => d.id === 'experience')!
const proj = SKY_DISTRICTS.find((d) => d.id === 'project')!
const contact = SKY_DISTRICTS.find((d) => d.id === 'contact')!
const about = SKY_DISTRICTS.find((d) => d.id === 'about')!

const ISLANDS: IslandSolid[] = [
  { x: about.position[0], z: about.position[1], r: CENTRAL_ROCK_RADIUS, deckY: 0, depth: CENTRAL_ROCK_DEPTH },
  { x: SOUTH_PLAZA_POS[0], z: SOUTH_PLAZA_POS[1], r: SOUTH_PLAZA_RADIUS, deckY: SOUTH_PLAZA_DECK_Y, depth: 12 },
  { x: GREAT_HALL_POS[0], z: GREAT_HALL_POS[1], r: GREAT_HALL_RADIUS, deckY: GREAT_HALL_DECK_Y, depth: 28 },
  { x: QUIDDITCH_POS[0], z: QUIDDITCH_POS[1], r: QUIDDITCH_RADIUS, deckY: QUIDDITCH_DECK_Y, depth: 22 },
  { x: OWLERY_POS[0], z: OWLERY_POS[1], r: OWLERY_RADIUS, deckY: OWLERY_DECK_Y, depth: 26 },
  { x: exp.position[0], z: exp.position[1], r: exp.radius, deckY: exp.deckY, depth: exp.rockDepth },
  { x: proj.position[0], z: proj.position[1], r: proj.radius, deckY: proj.deckY, depth: proj.rockDepth },
  { x: contact.position[0], z: contact.position[1], r: contact.radius, deckY: contact.deckY, depth: contact.rockDepth },
]

// 6 Quidditch spectator house towers around the pitch perimeter (matched to HogwartsExpansion.tsx)
const QUIDDITCH_TOWERS: CylinderSolid[] = Array.from({ length: 6 }, (_, i) => {
  const ang = (i / 6) * Math.PI * 2 + Math.PI / 6
  const tr = QUIDDITCH_RADIUS - 3.0
  return {
    x: QUIDDITCH_POS[0] + Math.cos(ang) * tr,
    z: QUIDDITCH_POS[1] + Math.sin(ang) * tr,
    r: 2.8,
    baseY: QUIDDITCH_DECK_Y,
    topY: QUIDDITCH_DECK_Y + 18.0,
  }
})

// Solid architectural shafts & buildings (kept tight to actual visible meshes; portal & hoop centers remain open!)
const CYLINDERS: CylinderSolid[] = [
  // Grand Astral Clocktower
  { x: about.position[0], z: about.position[1], r: 6.1, baseY: 0, topY: 39.2 },
  // Spiral Starlight Observatory
  { x: skills.position[0], z: skills.position[1], r: 6.2, baseY: 0, topY: 22.8 },
  // Great Hall keep & flanking twin turrets
  { x: GREAT_HALL_POS[0], z: GREAT_HALL_POS[1], r: 10.6, baseY: GREAT_HALL_DECK_Y, topY: GREAT_HALL_DECK_Y + 31.0 },
  { x: GREAT_HALL_POS[0] - 11.4, z: GREAT_HALL_POS[1] + 1.5, r: 4.8, baseY: GREAT_HALL_DECK_Y, topY: GREAT_HALL_DECK_Y + 41.0 },
  { x: GREAT_HALL_POS[0] + 11.4, z: GREAT_HALL_POS[1] + 1.5, r: 4.8, baseY: GREAT_HALL_DECK_Y, topY: GREAT_HALL_DECK_Y + 39.0 },
  // High Owlery Spire
  { x: OWLERY_POS[0], z: OWLERY_POS[1], r: 5.5, baseY: OWLERY_DECK_Y, topY: OWLERY_DECK_Y + 34.0 },
  // Steam & Rune Foundry hall & copper smokestacks
  { x: exp.position[0], z: exp.position[1], r: 7.4, baseY: exp.deckY, topY: exp.deckY + 14.5 },
  { x: exp.position[0] - 2.4, z: exp.position[1] - 0.6, r: 1.8, baseY: exp.deckY, topY: exp.deckY + 18.8 },
  { x: exp.position[0] + 2.8, z: exp.position[1] + 0.8, r: 1.8, baseY: exp.deckY, topY: exp.deckY + 18.0 },
  // Celestial Brass Orrery pedestal core (rings stay swoopable around edges!)
  { x: proj.position[0], z: proj.position[1], r: 3.8, baseY: proj.deckY, topY: proj.deckY + 15.2 },
  // Viaduct Library Arcade vault hall
  { x: contact.position[0], z: contact.position[1], r: 7.0, baseY: contact.deckY, topY: contact.deckY + 12.6 },
  // South Portal flanking brass/stone pillars (center doorway wide open to fly through!)
  { x: PORTAL_GATE_POS[0] - 3.94, z: PORTAL_GATE_POS[2], r: 1.25, baseY: SOUTH_PLAZA_DECK_Y, topY: SOUTH_PLAZA_DECK_Y + 9.4 },
  { x: PORTAL_GATE_POS[0] + 3.94, z: PORTAL_GATE_POS[2], r: 1.25, baseY: SOUTH_PLAZA_DECK_Y, topY: SOUTH_PLAZA_DECK_Y + 9.4 },
  ...QUIDDITCH_TOWERS,
]

// Botanical Conservatory rounded glass dome
const SPHERES: SphereSolid[] = [
  { x: edu.position[0], y: edu.deckY + 1.2, z: edu.position[1], r: 8.4 },
]

/** Gently pushes the rider/airship out of solid decks, tapered cliff undersides, towers, domes & aqueduct parapet without snagging */
export function resolveSkyForgeCollisions(pos: Vector3, vel: Vector3, craftRadius: number): void {
  // 1. Solid island decks & cliff rocks
  for (const isl of ISLANDS) {
    const dx = pos.x - isl.x
    const dz = pos.z - isl.z
    const dist = Math.hypot(dx, dz)

    if (pos.y >= isl.deckY - 4.0) {
      // Keep above the deck surface when over the island footprint
      const deckClear = isl.deckY + 1.9 + (craftRadius > 2.2 ? 0.6 : 0)
      if (dist < isl.r + craftRadius * 0.45 && pos.y < deckClear) {
        pos.y = deckClear
        if (vel.y < 0) vel.y = 0
      }
    } else if (pos.y > isl.deckY - isl.depth) {
      // Tapered underside cliff rock volume
      const depthFrac = (isl.deckY - pos.y) / Math.max(1, isl.depth)
      const rockR = isl.r * (1 - depthFrac * 0.68) + craftRadius
      if (dist < rockR) {
        const nx = dist > 0.001 ? dx / dist : 1
        const nz = dist > 0.001 ? dz / dist : 0
        pos.x = isl.x + nx * rockR
        pos.z = isl.z + nz * rockR
        const vn = vel.x * nx + vel.z * nz
        if (vn < 0) {
          vel.x -= nx * vn
          vel.z -= nz * vn
        }
      }
    }
  }

  // 2. Solid vertical tower / building cylinders (smooth wall slide or glide over roof)
  for (const cyl of CYLINDERS) {
    if (pos.y < cyl.baseY - craftRadius || pos.y > cyl.topY + craftRadius) continue
    const dx = pos.x - cyl.x
    const dz = pos.z - cyl.z
    const dist = Math.hypot(dx, dz)
    const minR = cyl.r + craftRadius
    if (dist < minR) {
      const aboveRoof = pos.y > cyl.topY - 1.6
      if (aboveRoof) {
        pos.y = cyl.topY + craftRadius
        if (vel.y < 0) vel.y = 0
      } else {
        const nx = dist > 0.001 ? dx / dist : 1
        const nz = dist > 0.001 ? dz / dist : 0
        pos.x = cyl.x + nx * minR
        pos.z = cyl.z + nz * minR
        const vn = vel.x * nx + vel.z * nz
        if (vn < 0) {
          vel.x -= nx * vn
          vel.z -= nz * vn
        }
      }
    }
  }

  // 3. Rounded glass dome sphere collision (smoothly deflects upward & around!)
  for (const sp of SPHERES) {
    const dx = pos.x - sp.x
    const dy = pos.y - sp.y
    const dz = pos.z - sp.z
    const dist = Math.hypot(dx, dy, dz)
    const minR = sp.r + craftRadius
    if (dist < minR && dy >= -2.5) {
      const nx = dist > 0.001 ? dx / dist : 0
      const ny = dist > 0.001 ? dy / dist : 1
      const nz = dist > 0.001 ? dz / dist : 0
      pos.x = sp.x + nx * minR
      pos.y = Math.max(sp.y + 0.5, sp.y + ny * minR)
      pos.z = sp.z + nz * minR
      const vn = vel.x * nx + vel.y * ny + vel.z * nz
      if (vn < 0) {
        vel.x -= nx * vn
        vel.y -= ny * vn
        vel.z -= nz * vn
      }
    }
  }

  // 4. Sweeping viaduct deck wall arc (north semicircle ~angles PI..2*PI, y 0..6.5)
  const ang = Math.atan2(pos.z, pos.x)
  const normAng = ang < 0 ? ang + Math.PI * 2 : ang
  if (normAng >= 3.1 && normAng <= 6.28 && pos.y >= -2.0 && pos.y <= 5.8 + craftRadius) {
    const vr = Math.hypot(pos.x, pos.z)
    const wallHalfW = 2.6 + craftRadius
    const diff = vr - VIADUCT_RING_RADIUS
    if (Math.abs(diff) < wallHalfW) {
      if (pos.y > 4.2) {
        pos.y = 5.8 + craftRadius
        if (vel.y < 0) vel.y = 0
      } else {
        const pushR = VIADUCT_RING_RADIUS + (diff >= 0 ? wallHalfW : -wallHalfW)
        const s = pushR / Math.max(0.001, vr)
        pos.x *= s
        pos.z *= s
      }
    }
  }
}
