import { create } from 'zustand'

export type SkyMood = 'midnight' | 'alpenglow'

export interface SouthernAlpsWeather {
  tempC: number
  windKmh: number
  condition: string
}

const PEAK_SPEED_KEY = 'ice-island-peak-kmh'
const BEST_SLALOM_KEY = 'ice-island-best-slalom'

function readStoredNumber(key: string): number | null {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return null
    const parsed = Number(raw)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null
  } catch {
    return null
  }
}

function writeStoredNumber(key: string, value: number): void {
  try {
    window.localStorage.setItem(key, String(value))
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

interface IceShowcaseState {
  focusedProjectIndex: number
  nearProjectTitle: string | null
  hudHidden: boolean
  logbookOpen: boolean
  mapExpanded: boolean
  portalOpen: boolean
  nearPortal: boolean
  telescopeOpen: boolean
  nearTelescope: boolean
  tourActive: boolean
  tourStepIndex: number
  tourTotalSteps: number
  tourTitle: string | null
  tourCaption: string | null
  summitReached: boolean
  summitToastVisible: boolean
  liveKpIndex: number | null
  liveWeather: SouthernAlpsWeather | null
  descentToast: string | null
  peakGlacierKmh: number
  slalomGateIndex: number
  bestSlalomSec: number | null
  skyMood: SkyMood
  collectedCrystals: string[]
  totalCrystals: number
  auroraRush: boolean
  crystalToastVisible: boolean
  setNearProject: (idx: number | null, title: string | null) => void
  toggleHudHidden: () => void
  setHudHidden: (hidden: boolean) => void
  setLogbookOpen: (open: boolean) => void
  setMapExpanded: (open: boolean) => void
  toggleMapExpanded: () => void
  setPortalOpen: (open: boolean) => void
  setNearPortal: (near: boolean) => void
  setTelescopeOpen: (open: boolean) => void
  setNearTelescope: (near: boolean) => void
  setTourState: (payload: {
    active: boolean
    stepIndex: number
    totalSteps: number
    title: string | null
    caption: string | null
  }) => void
  clearTourState: () => void
  triggerSummitDiscovery: () => void
  dismissSummitToast: () => void
  setLiveKpIndex: (kp: number) => void
  setLiveWeather: (weather: SouthernAlpsWeather) => void
  setDescentToast: (msg: string | null) => void
  recordGlacierSpeed: (kmh: number) => void
  setSlalomGateIndex: (idx: number) => void
  recordSlalomFinish: (sec: number) => boolean
  toggleSkyMood: () => void
  setSkyMood: (mood: SkyMood) => void
  collectCrystal: (id: string) => void
  dismissCrystalToast: () => void
  resetCrystals: () => void
}

export const useIceShowcaseStore = create<IceShowcaseState>((set, get) => ({
  focusedProjectIndex: 0,
  nearProjectTitle: null,
  hudHidden: false,
  logbookOpen: false,
  mapExpanded: false,
  portalOpen: false,
  nearPortal: false,
  telescopeOpen: false,
  nearTelescope: false,
  tourActive: false,
  tourStepIndex: 0,
  tourTotalSteps: 4,
  tourTitle: null,
  tourCaption: null,
  summitReached: false,
  summitToastVisible: false,
  liveKpIndex: null,
  liveWeather: null,
  descentToast: null,
  peakGlacierKmh: readStoredNumber(PEAK_SPEED_KEY) ?? 0,
  slalomGateIndex: 0,
  bestSlalomSec: readStoredNumber(BEST_SLALOM_KEY),
  skyMood: 'midnight',
  collectedCrystals: [],
  totalCrystals: 5,
  auroraRush: false,
  crystalToastVisible: false,
  setNearProject: (idx, title) => {
    const cur = get()
    if (idx === null) {
      if (cur.nearProjectTitle !== null || cur.focusedProjectIndex !== 0) {
        set({ focusedProjectIndex: 0, nearProjectTitle: null })
      }
      return
    }
    if (cur.focusedProjectIndex !== idx || cur.nearProjectTitle !== title) {
      set({ focusedProjectIndex: idx, nearProjectTitle: title })
    }
  },
  toggleHudHidden: () => set((s) => ({ hudHidden: !s.hudHidden })),
  setHudHidden: (hudHidden) => set({ hudHidden }),
  setLogbookOpen: (logbookOpen) => set({ logbookOpen }),
  setMapExpanded: (mapExpanded) => set({ mapExpanded }),
  toggleMapExpanded: () => set((s) => ({ mapExpanded: !s.mapExpanded })),
  setPortalOpen: (portalOpen) => set({ portalOpen, mapExpanded: false }),
  setNearPortal: (nearPortal) => {
    if (get().nearPortal !== nearPortal) set({ nearPortal })
  },
  setTelescopeOpen: (telescopeOpen) => set({ telescopeOpen }),
  setNearTelescope: (nearTelescope) => {
    if (get().nearTelescope !== nearTelescope) set({ nearTelescope })
  },
  setTourState: (payload) =>
    set({
      tourActive: payload.active,
      tourStepIndex: payload.stepIndex,
      tourTotalSteps: payload.totalSteps,
      tourTitle: payload.title,
      tourCaption: payload.caption,
    }),
  clearTourState: () =>
    set({
      tourActive: false,
      tourStepIndex: 0,
      tourTitle: null,
      tourCaption: null,
    }),
  triggerSummitDiscovery: () => {
    if (!get().summitReached) {
      set({ summitReached: true, summitToastVisible: true })
    }
  },
  dismissSummitToast: () => {
    if (get().summitToastVisible) set({ summitToastVisible: false })
  },
  setLiveKpIndex: (liveKpIndex) => {
    if (get().liveKpIndex !== liveKpIndex) set({ liveKpIndex })
  },
  setLiveWeather: (liveWeather) => set({ liveWeather }),
  setDescentToast: (descentToast) => {
    if (get().descentToast !== descentToast) set({ descentToast })
  },
  recordGlacierSpeed: (kmh) => {
    const rounded = Math.round(kmh)
    if (rounded > get().peakGlacierKmh) {
      writeStoredNumber(PEAK_SPEED_KEY, rounded)
      set({ peakGlacierKmh: rounded })
    }
  },
  setSlalomGateIndex: (slalomGateIndex) => {
    if (get().slalomGateIndex !== slalomGateIndex) set({ slalomGateIndex })
  },
  recordSlalomFinish: (sec) => {
    const rounded = Math.round(sec * 10) / 10
    const prev = get().bestSlalomSec
    const isNewBest = prev === null || rounded < prev
    if (isNewBest) {
      writeStoredNumber(BEST_SLALOM_KEY, rounded)
      set({ bestSlalomSec: rounded })
    }
    return isNewBest
  },
  toggleSkyMood: () => set((s) => ({ skyMood: s.skyMood === 'midnight' ? 'alpenglow' : 'midnight' })),
  setSkyMood: (skyMood) => set({ skyMood }),
  collectCrystal: (id) => {
    const cur = get()
    if (cur.collectedCrystals.includes(id)) return
    const next = [...cur.collectedCrystals, id]
    const completed = next.length >= cur.totalCrystals
    set({
      collectedCrystals: next,
      auroraRush: completed,
      crystalToastVisible: completed ? true : cur.crystalToastVisible,
      descentToast: completed ? null : `Aurora Shard Found (${next.length}/${cur.totalCrystals})`,
    })
  },
  dismissCrystalToast: () => {
    if (get().crystalToastVisible) set({ crystalToastVisible: false })
  },
  resetCrystals: () =>
    set({
      collectedCrystals: [],
      auroraRush: false,
      crystalToastVisible: false,
    }),
}))
