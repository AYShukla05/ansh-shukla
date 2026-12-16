import { create } from 'zustand'
import type { SectionId } from './districtLayout'
import type { CameraMode } from './cameraMode'

export interface ChocoWorldState {
  cameraMode: CameraMode
  waypointId: SectionId | null
  collectedStars: number[]
  totalStars: number
  sugarRushUnlocked: boolean
  starCelebrationAt: number | null
  mobileMapOpen: boolean
  nearRaft: boolean
  ridingRaft: boolean
  setCameraModeUI: (mode: CameraMode) => void
  setWaypoint: (id: SectionId | null) => void
  toggleWaypoint: (id: SectionId) => void
  collectStar: (index: number) => void
  setTotalStars: (count: number) => void
  setMobileMapOpen: (open: boolean) => void
  setNearRaft: (near: boolean) => void
  setRidingRaft: (riding: boolean) => void
  resetChocoSession: () => void
}

export const useChocoStore = create<ChocoWorldState>((set) => ({
  cameraMode: 'chase',
  waypointId: null,
  collectedStars: [],
  totalStars: 5,
  sugarRushUnlocked: false,
  starCelebrationAt: null,
  mobileMapOpen: false,
  nearRaft: false,
  ridingRaft: false,
  setCameraModeUI: (mode) => set({ cameraMode: mode }),
  setWaypoint: (id) => set({ waypointId: id }),
  toggleWaypoint: (id) =>
    set((state) => ({
      waypointId: state.waypointId === id ? null : id,
    })),
  collectStar: (index) =>
    set((state) => {
      if (state.collectedStars.includes(index)) return state
      const nextStars = [...state.collectedStars, index]
      const completed = nextStars.length >= state.totalStars
      return {
        collectedStars: nextStars,
        sugarRushUnlocked: state.sugarRushUnlocked || completed,
        starCelebrationAt: completed && !state.sugarRushUnlocked ? performance.now() : state.starCelebrationAt,
      }
    }),
  setTotalStars: (count) => set({ totalStars: count }),
  setMobileMapOpen: (open) => set({ mobileMapOpen: open }),
  setNearRaft: (near) =>
    set((state) => (state.nearRaft === near ? state : { nearRaft: near })),
  setRidingRaft: (riding) =>
    set((state) => (state.ridingRaft === riding ? state : { ridingRaft: riding })),
  resetChocoSession: () =>
    set({
      cameraMode: 'chase',
      waypointId: null,
      collectedStars: [],
      sugarRushUnlocked: false,
      starCelebrationAt: null,
      mobileMapOpen: false,
      nearRaft: false,
      ridingRaft: false,
    }),
}))
