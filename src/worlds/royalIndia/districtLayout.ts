export type SectionId = 'about' | 'skills' | 'project' | 'experience' | 'education' | 'contact'

export interface RoyalDistrict {
  id: SectionId
  label: string
  landmark: string
  region: string
  position: [number, number]
  /** Direction (radians, Y-up) the landmark front faces. */
  facingYaw: number
  /** Distance where the proximity prompt & E-key trigger appear. */
  triggerRadius: number
  /** Distance where the elephant gently stops during Guided Tour / quick jump. */
  approachDist: number
  accentColor: string
}

export const districts: RoyalDistrict[] = [
  {
    id: 'about',
    label: 'About',
    landmark: 'Brihadeeswarar Temple',
    region: 'Thanjavur · Chola Tamil Nadu',
    position: [22, 76],
    facingYaw: -Math.PI * 0.72,
    triggerRadius: 18.5,
    approachDist: 16.5,
    accentColor: '#d89d54',
  },
  {
    id: 'skills',
    label: 'Skills',
    landmark: 'Jantar Mantar Observatory',
    region: 'Jaipur · Rajasthan Heritage Plaza',
    position: [-40, -28],
    facingYaw: Math.PI * 0.42,
    triggerRadius: 24,
    approachDist: 21,
    accentColor: '#0d9488',
  },
  {
    id: 'project',
    label: 'Projects',
    landmark: 'Hawa Mahal Palace',
    region: 'Jaipur · Rajasthan Heritage Plaza',
    position: [-68, -6],
    facingYaw: Math.PI * 0.5,
    triggerRadius: 24,
    approachDist: 17.5,
    accentColor: '#cf5847',
  },
  {
    id: 'experience',
    label: 'Experience',
    landmark: 'Konark Sun Temple',
    region: 'Odisha · Bay of Bengal Coast',
    position: [56, 40],
    facingYaw: -Math.PI * 0.72,
    triggerRadius: 22,
    approachDist: 16,
    accentColor: '#a8653e',
  },
  {
    id: 'education',
    label: 'Education',
    landmark: 'Kailasa Temple',
    region: 'Ellora Caves · Maharashtra',
    position: [-54, 40],
    facingYaw: Math.PI * 0.72,
    triggerRadius: 23,
    approachDist: 16.5,
    accentColor: '#6d5f57',
  },
  {
    id: 'contact',
    label: 'Contact',
    landmark: 'Meenakshi Gopuram Gate',
    region: 'Madurai · Dravidian South',
    position: [0, 104],
    facingYaw: 0,
    triggerRadius: 21,
    approachDist: 14,
    accentColor: '#be185d',
  },
]

export function getDistrict(id: SectionId): RoyalDistrict {
  return districts.find((d) => d.id === id) ?? districts[0]
}
