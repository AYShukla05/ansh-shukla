export type BuildingKind = 'house' | 'workshop' | 'pavilion' | 'tower' | 'lighthouse' | 'garage'

export interface BuildingConfig {
  /** Matches a SectionContent id in src/content/sections.ts */
  id: string
  label: string
  kind: BuildingKind
  position: [number, number, number]
  triggerRadius: number
  /** Soft collision radius so the car can't drive into/through the mesh. */
  collisionRadius: number
  color: string
  height: number
}

// 5 stops evenly spaced 72° apart, at radius ~15.3 (was ~9.5 — a 1.6x
// spacing pass so the drive between stops has real duration instead of
// feeling instant). 1.6x, not a flat 2x: the drivable radius has to grow
// with it (see Car.tsx's ISLAND_RADIUS), and that radius sets how far the
// chase camera can ever get from the origin at full zoom-out
// (ISLAND_RADIUS + CAM_DISTANCE*MAX_ZOOM). DistantSkyline.tsx's fog-safety
// margin — camera reach must stay far enough inside SKYLINE_RADIUS (54,
// raised alongside ISLAND_RADIUS's own 19->22 bump — see Car.tsx and
// DistantSkyline.tsx) that the fog's own near-plane (17, see Sky.tsx)
// still fully engages before the skyline, avoiding the "unfogged, looming
// skyline" bug DistantSkyline.tsx's own comment describes fixing. Kind/
// color/height/trigger/collision radii are all building-local footprint
// sizes, not distances between buildings, so none of them scale with this.
export const buildings: BuildingConfig[] = [
  {
    id: 'about',
    label: 'About House',
    kind: 'house',
    position: [7.68, 0, 13.12],
    triggerRadius: 3.2,
    collisionRadius: 2.2,
    color: '#f59e0b',
    height: 2.4,
  },
  {
    id: 'skills',
    label: 'Skills Workshop',
    kind: 'workshop',
    position: [14.88, 0, -3.2],
    triggerRadius: 3.2,
    collisionRadius: 2.2,
    color: '#22d3c8',
    height: 3,
  },
  {
    id: 'project',
    // Named for the current single occupant rather than the section itself —
    // when a second project is added, it gets its own dedicated monument
    // instead of this one growing into a shared "pavilion" again.
    label: 'SmartKart',
    kind: 'pavilion',
    position: [1.6, 0, -15.04],
    triggerRadius: 2.8,
    collisionRadius: 1.8,
    color: '#fb7185',
    height: 1.8,
  },
  {
    id: 'experience',
    label: 'Experience Tower',
    kind: 'tower',
    position: [-13.92, 0, -6.24],
    triggerRadius: 3.8,
    collisionRadius: 2.2,
    color: '#3b82f6',
    // Shorter than the original 8 — at this world's scale the chase camera
    // never tilts up, so a tower this tall meant the top (the second tier,
    // the beacon) was permanently out of frame during normal driving.
    height: 6,
  },
  {
    id: 'contact',
    label: 'Contact Lighthouse',
    kind: 'lighthouse',
    position: [-10.24, 0, 11.36],
    triggerRadius: 3.6,
    collisionRadius: 2.2,
    color: '#ef4444',
    height: 7,
  },
  // The 6th stop, not a 6th evenly-spaced slice — dropped into the one gap
  // between contact and about (the 5 originals are all true 72° apart, see
  // the comment above), splitting it roughly in half rather than
  // renumbering the other 5. Also the spawn point and portal hub (see
  // carState.ts, GaragePortal.tsx) — not a section, so it has no matching
  // entry in content/sections.ts and is deliberately excluded from the
  // section-completion tracking that reads that list instead of this one
  // (CompletionToast.tsx, CompassArrow.tsx, Minimap.tsx's progress count).
  {
    id: 'garage',
    label: 'Garage',
    kind: 'garage',
    position: [-1.55, 0, 15.17],
    triggerRadius: 3.6,
    collisionRadius: 2.4,
    color: '#8b5cf6',
    height: 3,
  },
]
