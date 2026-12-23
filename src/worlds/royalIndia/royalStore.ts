import { create } from 'zustand'
import { ROYAL_LOTUS_POINTS } from './islandConfig'
import type { ScenicVista } from './scenicVistas'

export type WeatherMood = 'morning' | 'sunset' | 'monsoon' | 'holi' | 'diwali'
export type RideMode = 'elephant' | 'tuktuk' | 'peacock' | 'tiger' | 'camel' | 'yak' | 'dolphin'

const MOOD_ORDER: WeatherMood[] = ['morning', 'sunset', 'monsoon', 'holi', 'diwali']
const RIDE_ORDER: RideMode[] = ['elephant', 'tuktuk', 'peacock', 'tiger', 'camel', 'yak', 'dolphin']

export const WEATHER_MOOD_LABELS: Record<WeatherMood, string> = {
  morning: 'Morning',
  sunset: 'Sunset',
  monsoon: 'Monsoon',
  holi: 'Holi Festival',
  diwali: 'Diwali Night',
}

export const RIDE_MODE_LABELS: Record<RideMode, string> = {
  elephant: 'Elephant',
  tuktuk: 'Tuk-Tuk',
  peacock: 'Peacock Glide',
  tiger: 'Bengal Tiger',
  camel: 'Desert Camel',
  yak: 'Himalayan Yak',
  dolphin: 'Spinner Dolphin',
}

export interface FloatingDiya {
  id: number
  x: number
  z: number
  seed: number
}

interface RoyalStoreState {
  weatherMood: WeatherMood
  rideMode: RideMode
  hudHidden: boolean
  dockCollapsed: boolean
  festivalsOpen: boolean
  mapExpanded: boolean
  portalOpen: boolean
  nearPortal: boolean
  nearProjectIndex: number | null
  nearProjectTitle: string | null
  collectedLotuses: string[]
  totalLotuses: number
  royalBlessing: boolean
  lotusToastVisible: boolean
  tourActive: boolean
  tourStepIndex: number
  tourTotalSteps: number
  tourTitle: string
  tourCaption: string
  tourToast: string | null
  reelActive: boolean
  followTrain: boolean
  activeVista: ScenicVista | null
  sunHour: number | null
  holiTrigger: number
  aartiActive: boolean
  fireworksTrigger: number
  bellSwingTrigger: number
  netsLowered: boolean
  floatingDiyas: FloatingDiya[]
  rideZoneNotice: string | null
  passportOpen: boolean
  stampedVistas: string[]

  cycleWeatherMood: () => void
  setWeatherMood: (mood: WeatherMood) => void
  cycleRideMode: () => void
  setRideMode: (ride: RideMode) => void
  toggleHudHidden: () => void
  setHudHidden: (hidden: boolean) => void
  toggleDockCollapsed: () => void
  setDockCollapsed: (collapsed: boolean) => void
  setFestivalsOpen: (open: boolean) => void
  toggleFestivalsOpen: () => void
  toggleMapExpanded: () => void
  setMapExpanded: (expanded: boolean) => void
  setPortalOpen: (open: boolean) => void
  setNearPortal: (near: boolean) => void
  setNearProject: (index: number | null, title: string | null) => void
  collectLotus: (id: string) => void
  resetLotuses: () => void
  dismissLotusToast: () => void
  setTourState: (payload: {
    active: boolean
    stepIndex: number
    totalSteps: number
    title: string
    caption: string
  }) => void
  clearTourState: () => void
  setTourToast: (msg: string | null) => void
  setReelActive: (active: boolean) => void
  setFollowTrain: (follow: boolean) => void
  setActiveVista: (vista: ScenicVista | null) => void
  setSunHour: (hour: number | null) => void
  triggerHoli: () => void
  toggleAarti: () => void
  setAartiActive: (active: boolean) => void
  triggerFireworks: () => void
  triggerBellRing: () => void
  toggleNetsLowered: () => void
  setNetsLowered: (lowered: boolean) => void
  addFloatingDiya: (x: number, z: number) => void
  resetFloatingDiyas: () => void
  setRideZoneNotice: (notice: string | null) => void
  setPassportOpen: (open: boolean) => void
  togglePassportOpen: () => void
  addStamp: (id: string) => void
}

let nextDiyaId = 1

export const useRoyalStore = create<RoyalStoreState>((set) => ({
  weatherMood: 'morning',
  rideMode: 'elephant',
  hudHidden: false,
  dockCollapsed: false,
  festivalsOpen: false,
  mapExpanded: false,
  portalOpen: false,
  nearPortal: false,
  nearProjectIndex: null,
  nearProjectTitle: null,
  collectedLotuses: [],
  totalLotuses: ROYAL_LOTUS_POINTS.length,
  royalBlessing: false,
  lotusToastVisible: false,
  tourActive: false,
  tourStepIndex: 0,
  tourTotalSteps: 6,
  tourTitle: '',
  tourCaption: '',
  tourToast: null,
  reelActive: false,
  followTrain: false,
  activeVista: null,
  sunHour: null,
  holiTrigger: 0,
  aartiActive: false,
  fireworksTrigger: 0,
  bellSwingTrigger: 0,
  netsLowered: false,
  floatingDiyas: [],
  rideZoneNotice: null,
  passportOpen: false,
  stampedVistas: [],

  cycleWeatherMood: () =>
    set((s) => {
      const idx = MOOD_ORDER.indexOf(s.weatherMood)
      return { weatherMood: MOOD_ORDER[(idx + 1) % MOOD_ORDER.length], sunHour: null }
    }),
  setWeatherMood: (weatherMood) => set({ weatherMood, sunHour: null }),
  cycleRideMode: () =>
    set((s) => {
      const idx = RIDE_ORDER.indexOf(s.rideMode)
      return { rideMode: RIDE_ORDER[(idx + 1) % RIDE_ORDER.length] }
    }),
  setRideMode: (rideMode) => set({ rideMode }),
  toggleHudHidden: () => set((s) => ({ hudHidden: !s.hudHidden })),
  setHudHidden: (hudHidden) => set({ hudHidden }),
  toggleDockCollapsed: () => set((s) => ({ dockCollapsed: !s.dockCollapsed, festivalsOpen: false })),
  setDockCollapsed: (dockCollapsed) => set({ dockCollapsed }),
  setFestivalsOpen: (festivalsOpen) => set({ festivalsOpen }),
  toggleFestivalsOpen: () => set((s) => ({ festivalsOpen: !s.festivalsOpen })),
  toggleMapExpanded: () => set((s) => ({ mapExpanded: !s.mapExpanded, festivalsOpen: false })),
  setMapExpanded: (mapExpanded) => set({ mapExpanded }),
  setPortalOpen: (portalOpen) => set({ portalOpen, festivalsOpen: false }),
  setNearPortal: (nearPortal) => set({ nearPortal }),
  setNearProject: (nearProjectIndex, nearProjectTitle) =>
    set({ nearProjectIndex, nearProjectTitle }),
  collectLotus: (id) =>
    set((s) => {
      if (s.collectedLotuses.includes(id)) return s
      const next = [...s.collectedLotuses, id]
      const complete = next.length >= s.totalLotuses
      return {
        collectedLotuses: next,
        royalBlessing: complete || s.royalBlessing,
        lotusToastVisible: complete ? true : s.lotusToastVisible,
      }
    }),
  resetLotuses: () =>
    set({ collectedLotuses: [], royalBlessing: false, lotusToastVisible: false }),
  dismissLotusToast: () => set({ lotusToastVisible: false }),
  setTourState: ({ active, stepIndex, totalSteps, title, caption }) =>
    set({
      tourActive: active,
      tourStepIndex: stepIndex,
      tourTotalSteps: totalSteps,
      tourTitle: title,
      tourCaption: caption,
    }),
  clearTourState: () =>
    set({
      tourActive: false,
      tourStepIndex: 0,
      tourTitle: '',
      tourCaption: '',
    }),
  setTourToast: (tourToast) => set({ tourToast }),
  setReelActive: (reelActive) =>
    set((s) => ({ reelActive, followTrain: reelActive ? false : s.followTrain })),
  setFollowTrain: (followTrain) =>
    set((s) => ({ followTrain, reelActive: followTrain ? false : s.reelActive })),
  setActiveVista: (activeVista) => set({ activeVista }),
  setSunHour: (sunHour) => set({ sunHour }),
  triggerHoli: () => set(() => ({ holiTrigger: Date.now() })),
  toggleAarti: () => set((s) => ({ aartiActive: !s.aartiActive })),
  setAartiActive: (aartiActive) => set({ aartiActive }),
  triggerFireworks: () => set(() => ({ fireworksTrigger: Date.now() })),
  triggerBellRing: () => set(() => ({ bellSwingTrigger: Date.now() })),
  toggleNetsLowered: () => set((s) => ({ netsLowered: !s.netsLowered })),
  setNetsLowered: (netsLowered) => set({ netsLowered }),
  addFloatingDiya: (x, z) =>
    set((s) => {
      const id = nextDiyaId++
      const next = [...s.floatingDiyas, { id, x, z, seed: (id * 1.73) % 6.283 }]
      return { floatingDiyas: next.slice(-16) }
    }),
  resetFloatingDiyas: () => set({ floatingDiyas: [] }),
  setRideZoneNotice: (rideZoneNotice) => set({ rideZoneNotice }),
  setPassportOpen: (passportOpen) => set({ passportOpen, festivalsOpen: false }),
  togglePassportOpen: () =>
    set((s) => ({ passportOpen: !s.passportOpen, festivalsOpen: false, mapExpanded: false })),
  addStamp: (id) =>
    set((s) => (s.stampedVistas.includes(id) ? s : { stampedVistas: [...s.stampedVistas, id] })),
}))
