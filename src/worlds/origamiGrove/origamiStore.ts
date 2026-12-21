import { create } from 'zustand'
import { MOOD_ORDER, type OrigamiMood } from './palette'

export type CameraMode = 'follow' | 'orbit' | 'overview'

interface OrigamiState {
  mood: OrigamiMood
  cameraMode: CameraMode
  tourActive: boolean
  tourIndex: number
  tourLabel: string | null
  hudHidden: boolean
  mapExpanded: boolean
  portalOpen: boolean
  nearPortal: boolean
  nearProjectIndex: number | null
  nearProjectTitle: string | null
  collectedCranes: string[]
  cranesToastVisible: boolean
  summitToastVisible: boolean
  isBoatMode: boolean
  isGliding: boolean
  speedBoostActive: boolean
  unfoldAllOverride: boolean

  setMood: (mood: OrigamiMood) => void
  cycleMood: () => void
  setCameraMode: (mode: CameraMode) => void
  setTourState: (active: boolean, index?: number, label?: string | null) => void
  setHudHidden: (hidden: boolean) => void
  toggleHudHidden: () => void
  setMapExpanded: (expanded: boolean) => void
  setPortalOpen: (open: boolean) => void
  setNearPortal: (near: boolean) => void
  setNearProject: (index: number | null, title: string | null) => void
  collectCrane: (id: string, total: number) => boolean
  dismissCranesToast: () => void
  showSummitToast: () => void
  dismissSummitToast: () => void
  setBoatMode: (inWater: boolean) => void
  setGliding: (gliding: boolean) => void
  toggleUnfoldAll: () => void
  resetTransientState: () => void
}

export const useOrigamiStore = create<OrigamiState>((set, get) => ({
  mood: 'morning',
  cameraMode: 'follow',
  tourActive: false,
  tourIndex: 0,
  tourLabel: null,
  hudHidden: false,
  mapExpanded: false,
  portalOpen: false,
  nearPortal: false,
  nearProjectIndex: null,
  nearProjectTitle: null,
  collectedCranes: [],
  cranesToastVisible: false,
  summitToastVisible: false,
  isBoatMode: false,
  isGliding: false,
  speedBoostActive: false,
  unfoldAllOverride: false,

  setMood: (mood) => set({ mood }),
  cycleMood: () => {
    const cur = get().mood
    const idx = MOOD_ORDER.indexOf(cur)
    set({ mood: MOOD_ORDER[(idx + 1) % MOOD_ORDER.length] })
  },
  setCameraMode: (cameraMode) => set({ cameraMode }),
  setTourState: (tourActive, tourIndex = 0, tourLabel = null) =>
    set({ tourActive, tourIndex, tourLabel }),
  setHudHidden: (hudHidden) => set({ hudHidden }),
  toggleHudHidden: () => set((s) => ({ hudHidden: !s.hudHidden })),
  setMapExpanded: (mapExpanded) => set({ mapExpanded }),
  setPortalOpen: (portalOpen) => set({ portalOpen }),
  setNearPortal: (nearPortal) => set({ nearPortal }),
  setNearProject: (nearProjectIndex, nearProjectTitle) =>
    set({ nearProjectIndex, nearProjectTitle }),
  collectCrane: (id, total) => {
    const cur = get().collectedCranes
    if (cur.includes(id)) return false
    const next = [...cur, id]
    const allFound = next.length >= total
    set({
      collectedCranes: next,
      speedBoostActive: allFound,
      cranesToastVisible: allFound,
    })
    return true
  },
  dismissCranesToast: () => set({ cranesToastVisible: false }),
  showSummitToast: () => set({ summitToastVisible: true }),
  dismissSummitToast: () => set({ summitToastVisible: false }),
  setBoatMode: (isBoatMode) => set({ isBoatMode }),
  setGliding: (isGliding) => set({ isGliding }),
  toggleUnfoldAll: () => set((s) => ({ unfoldAllOverride: !s.unfoldAllOverride })),
  resetTransientState: () =>
    set({
      mood: 'morning',
      cameraMode: 'follow',
      tourActive: false,
      tourIndex: 0,
      tourLabel: null,
      hudHidden: false,
      mapExpanded: false,
      portalOpen: false,
      nearPortal: false,
      nearProjectIndex: null,
      nearProjectTitle: null,
      collectedCranes: [],
      cranesToastVisible: false,
      summitToastVisible: false,
      isBoatMode: false,
      isGliding: false,
      speedBoostActive: false,
      unfoldAllOverride: false,
    }),
}))
