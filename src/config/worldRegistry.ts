import { lazy, type ComponentType } from 'react'
import { NightIslandPreview } from '../worlds/nightIsland/preview/NightIslandPreview'
import { ChocoIslandPreview } from '../worlds/chocoIsland/preview/ChocoIslandPreview'
import { CoralWayfarerPreview } from '../scene/preview/CoralWayfarerPreview'
import { IceIslandPreview } from '../worlds/iceIsland/preview/IceIslandPreview'

type WorldModule = Promise<{ default: ComponentType<WorldComponentProps> }>

const worldLoaders: Record<string, () => WorldModule> = {
  'choco-island': () =>
    import('../worlds/chocoIsland/ChocoIslandWorld').then((m) => ({ default: m.ChocoIslandWorld })),
  'ice-island': () =>
    import('../worlds/iceIsland/IceIslandWorld').then((m) => ({ default: m.IceIslandWorld })),
  'night-island': () =>
    import('../worlds/nightIsland/NightIslandWorld').then((m) => ({ default: m.NightIslandWorld })),
}

const preloadCache = new Map<string, WorldModule>()

function loadWorld(id: string): WorldModule {
  const cached = preloadCache.get(id)
  if (cached) return cached
  const pending = worldLoaders[id]()
  preloadCache.set(id, pending)
  pending.catch(() => {
    if (preloadCache.get(id) === pending) preloadCache.delete(id)
  })
  return pending
}

/** Warms a world's lazy chunk on hover/focus so entering feels instant. */
export function preloadWorld(id: string): void {
  if (!worldLoaders[id] || preloadCache.has(id)) return
  void loadWorld(id).catch(() => {})
}

const ChocoIslandWorld = lazy(() => loadWorld('choco-island'))
const IceIslandWorld = lazy(() => loadWorld('ice-island'))
const NightIslandWorld = lazy(() => loadWorld('night-island'))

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
  /** Prebaked poster image shown immediately and used as static preview when WebGL slots are capped. */
  previewImage?: string
  /** Pin this world into the live WebGL highlight budget (capped at 3 simultaneous globes). */
  highlighted?: boolean
  /** Short feature cues rotated during the WorldHub 3D Reel motion preview. */
  reelHighlights?: string[]
  loadingHint?: string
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
    backdropColor: '#a8d4fa',
    previewImage: '/previews/choco-island.png',
    highlighted: true,
    reelHighlights: ['Ansh Express Train Loop', 'Rainbow Frosting Slide', '1-Click Guided Tour'],
    loadingHint: 'Warming up the frosting & laying the cookie trail...',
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
    name: 'Aurora Isle',
    tagline: 'Waddle & belly-slide across a frozen aurora island on a penguin',
    accentColor: '#34f5c5',
    backdropColor: '#0a0b0f',
    previewImage: '/previews/ice-island.png',
    highlighted: true,
    reelHighlights: ['Belly-Slide & Glacier Chute', 'Live Space-Weather Aurora', '1-Click Guided Tour'],
    loadingHint: 'Sculpting the glaciers & igniting the aurora sky...',
    featured: true,
    component: IceIslandWorld,
    previewComponent: IceIslandPreview,
  },
  {
    id: 'night-island',
    name: 'Night Island',
    tagline: 'Drive a car through a neon-lit night city',
    accentColor: '#22d3c8',
    backdropColor: '#060911',
    reelHighlights: ['Drift Physics Night City', 'Interactive Garage Portal'],
    featured: false,
    component: NightIslandWorld,
    previewComponent: NightIslandPreview,
  },
]

export function getWorld(id: string): WorldEntry | undefined {
  return worldRegistry.find((w) => w.id === id)
}
