import { create } from 'zustand'

const VISITED_STORAGE_KEY = 'portfolio_visited_sections_v1'

function loadVisitedSections(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(VISITED_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is string => typeof item === 'string' && item.length > 0)
  } catch {
    return []
  }
}

function saveVisitedSections(ids: string[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(VISITED_STORAGE_KEY, JSON.stringify(ids))
  } catch {
    // Ignore restricted/full storage environments
  }
}

interface GameState {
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
  /** ids of sections the visitor has opened at least once, for minimap progress */
  visitedSectionIds: string[]
  resetVisitedSections: () => void
  /** flips true once the canvas has actually rendered a frame — see ReadySignal */
  appReady: boolean
  setAppReady: (ready: boolean) => void
}

export const useGameStore = create<GameState>((set, get) => ({
  controlsEnabled: true,
  setControlsEnabled: (enabled) => set({ controlsEnabled: enabled }),
  nearBuildingId: null,
  setNearBuilding: (id) => set({ nearBuildingId: id }),
  openSectionId: null,
  focusedProjectTitle: null,
  openPanel: (rawId) => {
    const [sectionId, focus] = rawId.split('::')
    const current = get().visitedSectionIds
    const nextVisited = current.includes(sectionId) ? current : [...current, sectionId]
    if (nextVisited !== current) saveVisitedSections(nextVisited)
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
  visitedSectionIds: loadVisitedSections(),
  resetVisitedSections: () => {
    saveVisitedSections([])
    set({ visitedSectionIds: [] })
  },
  appReady: false,
  setAppReady: (ready) => set({ appReady: ready }),
}))
