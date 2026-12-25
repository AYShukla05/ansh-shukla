import { create } from 'zustand'
import { SKYFORGE_MOOD_ORDER, type SkyForgeMood } from './palette'
import { AETHER_CRYSTALS, type SkyVista } from './islandLayout'

const PROGRESS_STORAGE_KEY = 'aether-skyforge-progress-v1'

interface SavedProgress {
  collectedCrystals: string[]
  ringsCleared: string[]
  housePoints: number
  snitchCaughtCount: number
}

function loadSavedProgress(): SavedProgress {
  try {
    if (typeof window === 'undefined') {
      return { collectedCrystals: [], ringsCleared: [], housePoints: 0, snitchCaughtCount: 0 }
    }
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY)
    if (!raw) return { collectedCrystals: [], ringsCleared: [], housePoints: 0, snitchCaughtCount: 0 }
    const parsed = JSON.parse(raw) as Partial<SavedProgress>
    return {
      collectedCrystals: Array.isArray(parsed.collectedCrystals) ? parsed.collectedCrystals : [],
      ringsCleared: Array.isArray(parsed.ringsCleared) ? parsed.ringsCleared : [],
      housePoints: typeof parsed.housePoints === 'number' ? parsed.housePoints : 0,
      snitchCaughtCount: typeof parsed.snitchCaughtCount === 'number' ? parsed.snitchCaughtCount : 0,
    }
  } catch {
    return { collectedCrystals: [], ringsCleared: [], housePoints: 0, snitchCaughtCount: 0 }
  }
}

function saveProgress(p: SavedProgress): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(p))
    }
  } catch {
    // ignore storage quota / privacy errors
  }
}

const initialProgress = loadSavedProgress()

interface SkyForgeState {
  mood: SkyForgeMood
  setMood: (mood: SkyForgeMood) => void
  cycleMood: () => void
  rideMode: 'broom' | 'airship'
  setRideMode: (mode: 'broom' | 'airship') => void
  toggleRideMode: () => void
  mapExpanded: boolean
  setMapExpanded: (open: boolean) => void
  toggleMapExpanded: () => void
  moreOpen: boolean
  setMoreOpen: (open: boolean) => void
  toggleMoreOpen: () => void
  dockCollapsed: boolean
  toggleDockCollapsed: () => void
  setDockCollapsed: (collapsed: boolean) => void
  hudHidden: boolean
  setHudHidden: (hidden: boolean) => void
  toggleHudHidden: () => void
  portalOpen: boolean
  setPortalOpen: (open: boolean) => void
  nearPortal: boolean
  setNearPortal: (near: boolean) => void
  tourActive: boolean
  setTourActive: (active: boolean) => void
  tourStopIndex: number
  setTourStopIndex: (idx: number) => void
  reelActive: boolean
  setReelActive: (active: boolean) => void
  activeVista: SkyVista | null
  setActiveVista: (vista: SkyVista | null) => void
  collectedCrystals: string[]
  collectCrystal: (id: string) => void
  crystalToastVisible: boolean
  dismissCrystalToast: () => void
  resetCrystals: () => void
  hornPulse: number
  triggerHorn: () => void
  housePoints: number
  ringsCleared: string[]
  clearRing: (id: string) => void
  hoopScorePulse: number
  addHoopPoints: (pts: number, label: string) => void
  snitchCaughtCount: number
  snitchRespawnAt: number
  catchSnitch: () => void
  spellPulse: number
  castSpell: () => void
  bellRingPulse: number
  ringBell: () => void
  barrelRollPulse: number
  triggerBarrelRoll: () => void
  speedBoostUntil: number
  grantSpeedBoost: (seconds: number) => void
  magicToast: string | null
  magicToastId: number
  setMagicToast: (msg: string | null) => void
  hoveredDistrict: { id: string; landmark: string; label: string; x: number; y: number } | null
  setHoveredDistrict: (d: { id: string; landmark: string; label: string; x: number; y: number } | null) => void
}

export const useSkyForgeStore = create<SkyForgeState>((set) => ({
  mood: 'day',
  setMood: (mood) => set({ mood }),
  cycleMood: () =>
    set((s) => {
      const idx = SKYFORGE_MOOD_ORDER.indexOf(s.mood)
      return { mood: SKYFORGE_MOOD_ORDER[(idx + 1) % SKYFORGE_MOOD_ORDER.length] }
    }),
  rideMode: 'broom',
  setRideMode: (rideMode) => set({ rideMode }),
  toggleRideMode: () => set((s) => ({ rideMode: s.rideMode === 'broom' ? 'airship' : 'broom' })),
  mapExpanded: false,
  setMapExpanded: (open) => set({ mapExpanded: open }),
  toggleMapExpanded: () => set((s) => ({ mapExpanded: !s.mapExpanded })),
  moreOpen: false,
  setMoreOpen: (open) => set({ moreOpen: open }),
  toggleMoreOpen: () => set((s) => ({ moreOpen: !s.moreOpen })),
  dockCollapsed: false,
  toggleDockCollapsed: () => set((s) => ({ dockCollapsed: !s.dockCollapsed })),
  setDockCollapsed: (collapsed) => set({ dockCollapsed: collapsed }),
  hudHidden: false,
  setHudHidden: (hidden) => set({ hudHidden: hidden }),
  toggleHudHidden: () => set((s) => ({ hudHidden: !s.hudHidden })),
  portalOpen: false,
  setPortalOpen: (open) => set({ portalOpen: open }),
  nearPortal: false,
  setNearPortal: (near) => set({ nearPortal: near }),
  tourActive: false,
  setTourActive: (active) => set({ tourActive: active }),
  tourStopIndex: 0,
  setTourStopIndex: (idx) => set({ tourStopIndex: idx }),
  reelActive: false,
  setReelActive: (active) => set({ reelActive: active }),
  activeVista: null,
  setActiveVista: (vista) => set({ activeVista: vista }),
  collectedCrystals: initialProgress.collectedCrystals,
  collectCrystal: (id) =>
    set((s) => {
      if (s.collectedCrystals.includes(id)) return s
      const next = [...s.collectedCrystals, id]
      const done = next.length >= AETHER_CRYSTALS.length
      const nextPoints = s.housePoints + 25
      saveProgress({
        collectedCrystals: next,
        ringsCleared: s.ringsCleared,
        housePoints: nextPoints,
        snitchCaughtCount: s.snitchCaughtCount,
      })
      return {
        collectedCrystals: next,
        crystalToastVisible: done ? true : s.crystalToastVisible,
        housePoints: nextPoints,
        magicToast: done ? 'All Aether Crystals Awakened! +25 pts' : 'Aether Crystal Collected! +25 pts',
        magicToastId: s.magicToastId + 1,
      }
    }),
  crystalToastVisible: false,
  dismissCrystalToast: () => set({ crystalToastVisible: false }),
  resetCrystals: () => set({ collectedCrystals: [], crystalToastVisible: false }),
  hornPulse: 0,
  triggerHorn: () => set((s) => ({ hornPulse: s.hornPulse + 1 })),
  housePoints: initialProgress.housePoints,
  ringsCleared: initialProgress.ringsCleared,
  clearRing: (id) =>
    set((s) => {
      if (s.ringsCleared.includes(id)) return s
      const next = [...s.ringsCleared, id]
      const nextPoints = s.housePoints + 20
      saveProgress({
        collectedCrystals: s.collectedCrystals,
        ringsCleared: next,
        housePoints: nextPoints,
        snitchCaughtCount: s.snitchCaughtCount,
      })
      return {
        ringsCleared: next,
        housePoints: nextPoints,
        speedBoostUntil: performance.now() + 2800,
        magicToast: next.length >= 5 ? 'All 5 Sky-Course Rings Cleared! +20 pts' : `Rune Ring ${next.length}/5 Cleared! Speed Surge`,
        magicToastId: s.magicToastId + 1,
      }
    }),
  hoopScorePulse: 0,
  addHoopPoints: (pts, label) =>
    set((s) => {
      const nextPoints = s.housePoints + pts
      saveProgress({
        collectedCrystals: s.collectedCrystals,
        ringsCleared: s.ringsCleared,
        housePoints: nextPoints,
        snitchCaughtCount: s.snitchCaughtCount,
      })
      return {
        housePoints: nextPoints,
        hoopScorePulse: s.hoopScorePulse + 1,
        speedBoostUntil: performance.now() + 2200,
        magicToast: `${label} +${pts} pts`,
        magicToastId: s.magicToastId + 1,
      }
    }),
  snitchCaughtCount: initialProgress.snitchCaughtCount,
  snitchRespawnAt: 0,
  catchSnitch: () =>
    set((s) => {
      const nextSnitch = s.snitchCaughtCount + 1
      const nextPoints = s.housePoints + 150
      saveProgress({
        collectedCrystals: s.collectedCrystals,
        ringsCleared: s.ringsCleared,
        housePoints: nextPoints,
        snitchCaughtCount: nextSnitch,
      })
      return {
        snitchCaughtCount: nextSnitch,
        snitchRespawnAt: performance.now() + 9000,
        housePoints: nextPoints,
        speedBoostUntil: performance.now() + 4000,
        magicToast: 'Caught the Golden Snitch! +150 pts',
        magicToastId: s.magicToastId + 1,
      }
    }),
  spellPulse: 0,
  castSpell: () => set((s) => ({ spellPulse: s.spellPulse + 1 })),
  bellRingPulse: 0,
  ringBell: () =>
    set((s) => ({
      bellRingPulse: s.bellRingPulse + 1,
      magicToast: 'The Grand Clocktower Bell Tolls!',
      magicToastId: s.magicToastId + 1,
    })),
  barrelRollPulse: 0,
  triggerBarrelRoll: () => set((s) => ({ barrelRollPulse: s.barrelRollPulse + 1 })),
  speedBoostUntil: 0,
  grantSpeedBoost: (seconds) => set({ speedBoostUntil: performance.now() + seconds * 1000 }),
  magicToast: null,
  magicToastId: 0,
  setMagicToast: (magicToast) => set({ magicToast }),
  hoveredDistrict: null,
  setHoveredDistrict: (hoveredDistrict) => set({ hoveredDistrict }),
}))
