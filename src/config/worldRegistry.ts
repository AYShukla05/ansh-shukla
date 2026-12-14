import type { ComponentType } from 'react'
import { NightIslandWorld } from '../worlds/nightIsland/NightIslandWorld'
import { NightIslandPreview } from '../worlds/nightIsland/preview/NightIslandPreview'
import { ChocoIslandWorld } from '../worlds/chocoIsland/ChocoIslandWorld'
import { ChocoIslandPreview } from '../worlds/chocoIsland/preview/ChocoIslandPreview'

// Every world component gets both callbacks, not just onExitWorld — a world
// can offer its own in-scene way to jump straight to another world (Night
// Island's Garage does, via GaragePortal.tsx embedding WorldHub itself)
// rather than only ever being able to back out to the landing page first.
export interface WorldComponentProps {
  onExitWorld: () => void
  onEnterWorld: (worldId: string) => void
}

export interface WorldEntry {
  id: string
  name: string
  tagline: string
  /** Used for WorldHub card accents, so each world reads as visually distinct. */
  accentColor: string
  featured: boolean
  component: ComponentType<WorldComponentProps>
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
  {
    id: 'choco-island',
    name: 'Bonbon Isle',
    tagline: 'Step off the train and wander an isle of sweets — a portfolio to explore',
    accentColor: '#c47a3a',
    featured: true,
    component: ChocoIslandWorld,
    previewComponent: ChocoIslandPreview,
  },
]

export function getWorld(id: string): WorldEntry | undefined {
  return worldRegistry.find((w) => w.id === id)
}
