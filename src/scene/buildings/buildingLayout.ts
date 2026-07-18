export type BuildingKind = 'house' | 'workshop' | 'pavilion' | 'tower' | 'lighthouse'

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

// 5 stops evenly spaced 72° apart at radius ~9.5 — sized for what's actually
// here (About, Skills, one Project, Experience, Contact) rather than the
// older 7-stop layout with three clustered project pavilions.
export const buildings: BuildingConfig[] = [
  {
    id: 'about',
    label: 'About House',
    kind: 'house',
    position: [4.8, 0, 8.2],
    triggerRadius: 3.2,
    collisionRadius: 2.2,
    color: '#f59e0b',
    height: 2.4,
  },
  {
    id: 'skills',
    label: 'Skills Workshop',
    kind: 'workshop',
    position: [9.3, 0, -2.0],
    triggerRadius: 3.2,
    collisionRadius: 2.2,
    color: '#22d3c8',
    height: 3,
  },
  {
    id: 'project',
    label: 'Projects Pavilion',
    kind: 'pavilion',
    position: [1.0, 0, -9.4],
    triggerRadius: 2.8,
    collisionRadius: 1.8,
    color: '#fb7185',
    height: 1.8,
  },
  {
    id: 'experience',
    label: 'Experience Tower',
    kind: 'tower',
    position: [-8.7, 0, -3.9],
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
    position: [-6.4, 0, 7.1],
    triggerRadius: 3.6,
    collisionRadius: 2.2,
    color: '#ef4444',
    height: 7,
  },
]
