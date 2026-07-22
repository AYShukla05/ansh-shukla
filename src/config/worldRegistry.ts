import type { ComponentType } from 'react'
import { NightIslandWorld } from '../world/NightIslandWorld'
import { NightIslandPreview } from '../scene/preview/NightIslandPreview'

export interface WorldEntry {
  id: string
  name: string
  tagline: string
  /** Used for WorldHub card accents, so each world reads as visually distinct. */
  accentColor: string
  featured: boolean
  component: ComponentType
  /** The tiny scene rendered inside this world's WorldHub glass sphere. */
  previewComponent: ComponentType
}

export const worldRegistry: WorldEntry[] = [
  {
    id: 'night-island',
    name: 'Night Island',
    tagline: 'Drive a car through a neon-lit night city',
    accentColor: '#22d3c8',
    featured: true,
    component: NightIslandWorld,
    previewComponent: NightIslandPreview,
  },
]

export function getWorld(id: string): WorldEntry | undefined {
  return worldRegistry.find((w) => w.id === id)
}
