import type { ComponentType } from 'react'
import { NightIslandWorld } from '../worlds/nightIsland/NightIslandWorld'
import { NightIslandPreview } from '../worlds/nightIsland/preview/NightIslandPreview'
import { ChocoIslandWorld } from '../worlds/chocoIsland/ChocoIslandWorld'
import { ChocoIslandPreview } from '../worlds/chocoIsland/preview/ChocoIslandPreview'
import { CoralWayfarerPreview } from '../scene/preview/CoralWayfarerPreview'
import { IceIslandPreview } from '../scene/preview/IceIslandPreview'

export interface WorldComponentProps {
  onExitWorld: () => void
  onEnterWorld: (worldId: string) => void
}

export interface WorldEntry {
  id: string
  name: string
  tagline: string
  /** Used for WorldHub card accents & Fresnel orb glow. */
  accentColor: string
  /** Inner sky tone inside the WorldHub glass orb. */
  backdropColor?: string
  featured: boolean
  comingSoon?: boolean
  component: ComponentType<WorldComponentProps>
  previewComponent: ComponentType
}

const ComingSoonStub: ComponentType<WorldComponentProps> = () => null

export const worldRegistry: WorldEntry[] = [
  {
    id: 'choco-island',
    name: 'Bonbon Isle',
    tagline: 'Step off the train and wander an isle of sweets — a portfolio to explore',
    accentColor: '#ff7eb6',
    backdropColor: '#2c1426',
    featured: true,
    component: ChocoIslandWorld,
    previewComponent: ChocoIslandPreview,
  },
  {
    id: 'coral-wayfarer',
    name: 'Coral Wayfarer',
    tagline: 'Swim through sunlit reefs and bioluminescent underwater trenches',
    accentColor: '#2dd4bf',
    backdropColor: '#07242e',
    featured: false,
    comingSoon: true,
    component: ComingSoonStub,
    previewComponent: CoralWayfarerPreview,
  },
  {
    id: 'ice-island',
    name: 'Ice Island',
    tagline: 'Belly-slide across crystal glaciers beneath an aurora sky',
    accentColor: '#7dd3fc',
    backdropColor: '#0c1b33',
    featured: false,
    comingSoon: true,
    component: ComingSoonStub,
    previewComponent: IceIslandPreview,
  },
  {
    id: 'night-island',
    name: 'Night Island',
    tagline: 'Drive a car through a neon-lit night city',
    accentColor: '#22d3c8',
    backdropColor: '#060911',
    featured: false,
    component: NightIslandWorld,
    previewComponent: NightIslandPreview,
  },
]

export function getWorld(id: string): WorldEntry | undefined {
  return worldRegistry.find((w) => w.id === id)
}
