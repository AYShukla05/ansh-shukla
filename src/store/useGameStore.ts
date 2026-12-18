import { create } from 'zustand'

const VISITED_KEY_PREFIX = 'portfolio_visited_'

function visitedStorageKey(worldId: string): string {
  return `${VISITED_KEY_PREFIX}${worldId}_v1`
}

function loadVisitedSections(worldId: string): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(visitedStorageKey(worldId))
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is string => typeof item === 'string' && item.length > 0)
  } catch {
    return []
  }
}

function saveVisitedSections(worldId: string, ids: string[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(visitedStorageKey(worldId), JSON.stringify(ids))
  } catch {
    // Ignore restricted/full storage environments
  }
}

interface GameState {
  activeWorldId: string
  setActiveWorld: (worldId: string) => void
  controlsEnabled: boolean
  setControlsEnabled: (enabled: boolean) => void
  /** id of the building the car is currently close enough to enter, or null */
  nearBuildingId: string | null
  setNearBuilding: (id: string | null) => void
  /** id of the section whose content panel is currently open, or null */
  openSectionId: string | null
  /** optional project title to highlight and scroll to when opening the projects section */
  focusedProjectTitle: string | null
  openPanel: (id: string) => void
  closePanel: () => void
  /** true while the Garage's portal-hub overlay (GaragePortal.tsx) is open */
  garagePortalOpen: boolean
  openGaragePortal: () => void
  closeGaragePortal: () => void
  /** ids of sections the visitor has opened in the active world */
  visitedSectionIds: string[]
  resetVisitedSections: () => void
  /** flips true once the canvas has actually rendered a frame — see ReadySignal */
  appReady: boolean
  setAppReady: (ready: boolean) => void
}

export const useGameStore = create<GameState>((set, get) => ({
  activeWorldId: 'default',
  setActiveWorld: (worldId) => {
    set({
      activeWorldId: worldId,
      visitedSectionIds: loadVisitedSections(worldId),
      openSectionId: null,
      focusedProjectTitle: null,
      nearBuildingId: null,
      garagePortalOpen: false,
      controlsEnabled: true,
      appReady: false,
    })
  },
  controlsEnabled: true,
  setControlsEnabled: (enabled) => set({ controlsEnabled: enabled }),
  nearBuildingId: null,
  setNearBuilding: (id) => set({ nearBuildingId: id }),
  openSectionId: null,
  focusedProjectTitle: null,
  openPanel: (rawId) => {
    const [sectionId, focus] = rawId.split('::')
    const { visitedSectionIds: current, activeWorldId } = get()
    const nextVisited = current.includes(sectionId) ? current : [...current, sectionId]
    if (nextVisited !== current) saveVisitedSections(activeWorldId, nextVisited)
    set({
      openSectionId: sectionId,
      focusedProjectTitle: focus ?? null,
      controlsEnabled: false,
      visitedSectionIds: nextVisited,
    })
  },
  closePanel: () => set({ openSectionId: null, focusedProjectTitle: null, controlsEnabled: true }),
  garagePortalOpen: false,
  openGaragePortal: () => set({ garagePortalOpen: true, controlsEnabled: false }),
  closeGaragePortal: () => set({ garagePortalOpen: false, controlsEnabled: true }),
  visitedSectionIds: [],
  resetVisitedSections: () => {
    saveVisitedSections(get().activeWorldId, [])
    set({ visitedSectionIds: [] })
  },
  appReady: false,
  setAppReady: (ready) => set({ appReady: ready }),
}))
