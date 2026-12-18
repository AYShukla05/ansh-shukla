export interface SectionStop {
  id: string
  label: string
  color: string
  texture: 'mottled' | 'banded' | 'banded-spotted' | 'smooth'
  ringed: boolean
}

// A small, deliberately duplicated (not derived) copy of OrbitMap.tsx's own
// STOPS array — same id/label/color/texture/ringed per stop, so CometTrail's
// planet swatches read as the same solar system at a smaller size.
// OrbitMap's STOPS is left untouched: it's already tuned, working code, and
// not worth refactoring for four shared fields.
export const SECTION_STOPS: SectionStop[] = [
  { id: 'about', label: 'About', color: '#c1592e', texture: 'mottled', ringed: false },
  { id: 'worlds', label: 'Worlds', color: '#34f5c5', texture: 'smooth', ringed: true },
  { id: 'skills', label: 'Skills', color: '#3f9fae', texture: 'mottled', ringed: false },
  { id: 'project', label: 'Projects', color: '#d9b970', texture: 'banded', ringed: true },
  { id: 'experience', label: 'Experience', color: '#d99450', texture: 'banded-spotted', ringed: false },
  { id: 'education', label: 'Education', color: '#8a6fd6', texture: 'smooth', ringed: true },
  { id: 'contact', label: 'Contact', color: '#3f5fd6', texture: 'smooth', ringed: false },
]
