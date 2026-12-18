import { lazy, type ComponentType } from 'react'

type WorldModule = Promise<{ default: ComponentType<WorldComponentProps> }>
type PreviewModule = Promise<{ default: ComponentType }>
type GlassSphereModule = Promise<typeof import('../scene/preview/GlassSphere')>

const worldLoaders: Record<string, () => WorldModule> = {
  'choco-island': () =>
    import('../worlds/chocoIsland/ChocoIslandWorld').then((m) => ({ default: m.ChocoIslandWorld })),
  'ice-island': () =>
    import('../worlds/iceIsland/IceIslandWorld').then((m) => ({ default: m.IceIslandWorld })),
  'night-island': () =>
    import('../worlds/nightIsland/NightIslandWorld').then((m) => ({ default: m.NightIslandWorld })),
}

const previewLoaders: Record<string, () => PreviewModule> = {
  'choco-island': () =>
    import('../worlds/chocoIsland/preview/ChocoIslandPreview').then((m) => ({
      default: m.ChocoIslandPreview,
    })),
  'ice-island': () =>
    import('../worlds/iceIsland/preview/IceIslandPreview').then((m) => ({
      default: m.IceIslandPreview,
    })),
  'night-island': () =>
    import('../worlds/nightIsland/preview/NightIslandPreview').then((m) => ({
      default: m.NightIslandPreview,
    })),
  'coral-wayfarer': () =>
    import('../scene/preview/CoralWayfarerPreview').then((m) => ({
      default: m.CoralWayfarerPreview,
    })),
}

const preloadCache = new Map<string, WorldModule>()
const previewCache = new Map<string, PreviewModule>()
let glassSpherePromise: GlassSphereModule | null = null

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

/** Lazily loads the shared 3D snow-globe shell (kept out of the initial landing bundle). */
export function loadGlassSphere(): GlassSphereModule {
  if (glassSpherePromise) return glassSpherePromise
  const pending = import('../scene/preview/GlassSphere')
  glassSpherePromise = pending
  pending.catch(() => {
    if (glassSpherePromise === pending) glassSpherePromise = null
  })
  return pending
}

/** Lazily loads a single world's miniature diorama scene (cached, retries on failure). */
export function loadWorldPreview(id: string): PreviewModule {
  const loader = previewLoaders[id]
  if (!loader) return Promise.reject(new Error(`No preview loader for world: ${id}`))
  const cached = previewCache.get(id)
  if (cached) return cached
  const pending = loader()
  previewCache.set(id, pending)
  pending.catch(() => {
    if (previewCache.get(id) === pending) previewCache.delete(id)
  })
  return pending
}

/** Warms GlassSphere plus only featured playable world previews in the background. */
export async function preloadFeaturedDioramas(): Promise<{
  GlassSphere: Awaited<GlassSphereModule>['GlassSphere']
  previews: Record<string, ComponentType>
}> {
  const featuredIds = worldRegistry
    .filter((w) => w.featured && !w.comingSoon)
    .map((w) => w.id)

  const [sphereMod, ...previewMods] = await Promise.all([
    loadGlassSphere(),
    ...featuredIds.map((id) => loadWorldPreview(id)),
  ])

  const previews: Record<string, ComponentType> = {}
  featuredIds.forEach((id, idx) => {
    previews[id] = previewMods[idx].default
  })

  return { GlassSphere: sphereMod.GlassSphere, previews }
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
  /** Prebaked poster image shown as fallback or when WebGL slots are capped. */
  previewImage?: string
  /** Pin this world into the live WebGL highlight budget (capped at 3 simultaneous globes). */
  highlighted?: boolean
  /** Short feature metadata shown beneath the world title in WorldHub. */
  reelHighlights?: string[]
  loadingHint?: string
  featured: boolean
  comingSoon?: boolean
  component: ComponentType<WorldComponentProps>
}

const ComingSoonStub: ComponentType<WorldComponentProps> = () => null

export const worldRegistry: WorldEntry[] = [
  {
    id: 'choco-island',
    name: 'Bonbon Isle',
    tagline: 'Step off the train and wander an isle of sweets — a portfolio to explore',
    accentColor: '#ff7eb6',
    backdropColor: '#14132b',
    previewImage: '/previews/choco-island.png',
    highlighted: true,
    reelHighlights: ['Ansh Express', 'Rainbow Slide', 'Guided Tour'],
    loadingHint: 'Warming up the frosting & laying the cookie trail...',
    featured: true,
    component: ChocoIslandWorld,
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
  },
  {
    id: 'ice-island',
    name: 'Aurora Isle',
    tagline: 'Waddle & belly-slide across a frozen aurora island on a penguin',
    accentColor: '#34f5c5',
    backdropColor: '#0a0b0f',
    previewImage: '/previews/ice-island.png',
    highlighted: true,
    reelHighlights: ['Belly-Slide & Glacier Chute', 'Live Aurora', 'Guided Tour'],
    loadingHint: 'Sculpting the glaciers & igniting the aurora sky...',
    featured: true,
    component: IceIslandWorld,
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
  },
]

export function getWorld(id: string): WorldEntry | undefined {
  return worldRegistry.find((w) => w.id === id)
}
