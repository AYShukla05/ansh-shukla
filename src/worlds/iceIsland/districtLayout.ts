import type { SectionContent } from '../../content/sections'
import { GALLERY_CENTER } from './islandConfig'

export type SectionId = SectionContent['id']

export interface DistrictAnchor {
  id: SectionId
  label: string
  position: [number, number]
  triggerRadius: number
}

// Six distinct silhouettes ringing the central Frozen Lagoon:
// - About: Hearthfire Igloo Village (SW)
// - Skills: Aurora Prism Observatory (W)
// - Projects: Glacier Monolith Gallery (S)
// - Experience: Alpine Timber Chalet (N-NE)
// - Education: Boreal Stone Circle (E-NE)
// - Contact: Polar Radio Outpost (NW)
export const districts: DistrictAnchor[] = [
  { id: 'about', label: 'Hearthfire Igloo Village', position: [-118, -105], triggerRadius: 15 },
  { id: 'skills', label: 'Aurora Prism Observatory', position: [-128, 12], triggerRadius: 14 },
  { id: 'project', label: 'Glacier Monolith Gallery', position: [GALLERY_CENTER[0], GALLERY_CENTER[1]], triggerRadius: 22 },
  { id: 'experience', label: 'Alpine Timber Chalet', position: [58, 86], triggerRadius: 16 },
  { id: 'education', label: 'Boreal Stone Circle', position: [142, 68], triggerRadius: 15 },
  { id: 'contact', label: 'Polar Radio Outpost', position: [-68, 72], triggerRadius: 14 },
]
