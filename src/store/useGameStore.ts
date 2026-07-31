import { create } from 'zustand'

interface GameState {
  controlsEnabled: boolean
  setControlsEnabled: (enabled: boolean) => void
  /** id of the building the car is currently close enough to enter, or null */
  nearBuildingId: string | null
  setNearBuilding: (id: string | null) => void
  /** id of the section whose content panel is currently open, or null */
  openSectionId: string | null
  openPanel: (id: string) => void
  closePanel: () => void
  /** true while the Garage's portal-hub overlay (GaragePortal.tsx) is open */
  garagePortalOpen: boolean
  openGaragePortal: () => void
  closeGaragePortal: () => void
  /** ids of sections the visitor has opened at least once, for minimap progress */
  visitedSectionIds: string[]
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
  openPanel: (id) =>
    set({
      openSectionId: id,
      controlsEnabled: false,
      visitedSectionIds: get().visitedSectionIds.includes(id)
        ? get().visitedSectionIds
        : [...get().visitedSectionIds, id],
    }),
  closePanel: () => set({ openSectionId: null, controlsEnabled: true }),
  garagePortalOpen: false,
  openGaragePortal: () => set({ garagePortalOpen: true, controlsEnabled: false }),
  closeGaragePortal: () => set({ garagePortalOpen: false, controlsEnabled: true }),
  visitedSectionIds: [],
  appReady: false,
  setAppReady: (ready) => set({ appReady: ready }),
}))
