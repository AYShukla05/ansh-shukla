import type { SectionContent } from '../../content/sections'
import { HARBOUR_CENTER } from './islandConfig'

export type SectionId = SectionContent['id']

export interface DistrictAnchor {
  id: SectionId
  /** Landmark display name — surfaced on the world-space label and minimap. */
  label: string
  position: [number, number]
  triggerRadius: number
}

// Layout (mountain back-left; +Z is north; scene-left = world -X). The six
// landmarks + the Station + the Windmill are spread around the RIM of the
// island — roughly one per compass point — so the central meadow is the open
// space you cross between them, not a dead zone beside a cluster. The
// chocolate river runs mountain(NW) → sea(SW); three landmarks sit WEST of it,
// the rest EAST. The loop crosses it twice (auto-bridged).
//
//   Beanstalk  N  ·  Academy  NE  ·  Station (spawn)  E  ·  Windmill  SE
//   Harbour  S  ·  Village  SW  ·  Workshop  W  ·  Castle  NW (mountain toe)
export const districts: DistrictAnchor[] = [
  { id: 'about', label: 'Gingerbread Village', position: [-140, -138], triggerRadius: 13 },
  { id: 'skills', label: "Toffee Tinker's Workshop", position: [-100, -70], triggerRadius: 13 },
  { id: 'project', label: 'Project Harbour', position: [HARBOUR_CENTER[0], HARBOUR_CENTER[1]], triggerRadius: 30 },
  { id: 'experience', label: 'Toffee Beanstalk', position: [65, 100], triggerRadius: 11 },
  { id: 'education', label: 'Cupcake Academy', position: [165, 95], triggerRadius: 12 },
  { id: 'contact', label: 'Candy Castle', position: [-100, 30], triggerRadius: 18 },
]

export interface AmbientAnchor {
  id: string
  label: string
  position: [number, number]
}

export const ambientLandmarks: AmbientAnchor[] = [
  { id: 'windmill', label: 'Candy Windmill', position: [155, -80] },
]

// Non-interactive filler features (IslandDressing.tsx) that fill the empty
// coast / meadow. Listed here so AmbientScatter + AmbientDecor keep their
// footprints clear of scattered props and feature trees. Positions kept
// comfortably inside the elliptical coast (normalised radius <= ~0.85).
export const dressingAnchors: { id: string; x: number; z: number; r: number }[] = [
  // (the lighthouse is part of the Project Harbour now — see ProjectHarbour.tsx)
  { id: 'cottages', x: -158, z: -150, r: 24 }, // SW corner, by the Village
  { id: 'gazebo', x: -10, z: 60, r: 16 }, // bandstand on the north-central meadow
  { id: 'well', x: -45, z: -45, r: 10 }, // wishing well, central-west meadow
  { id: 'picnic', x: 95, z: 10, r: 10 }, // picnic blanket, central-east meadow
  { id: 'signpost-town', x: 62, z: -150, r: 8 }, // loop fork toward the Harbour
  { id: 'signpost-meadow', x: 10, z: 20, r: 8 }, // loop fork at the north river crossing
  // fillers for the open edges of the map:
  { id: 'grove', x: -40, z: -178, r: 22 }, // gumdrop grove + caramel pond, deep S
  { id: 'cove', x: 218, z: -44, r: 13 }, // little jetty + rowboat on the E shore by the Station
  { id: 'garden', x: 90, z: 135, r: 13 }, // jelly-flower field + scarecrow, far-N meadow
]

export function getDistrict(id: SectionId): DistrictAnchor | undefined {
  return districts.find((d) => d.id === id)
}

export function getAmbientLandmark(id: string): AmbientAnchor | undefined {
  return ambientLandmarks.find((a) => a.id === id)
}
