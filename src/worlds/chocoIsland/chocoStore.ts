import { create } from 'zustand'
import type { SectionId } from './districtLayout'
import type { CameraMode } from './cameraMode'
import { generateRandomSugarStars, type SugarStarSpec } from './sugarPropsLayout'

export type LightingMode = 'morning' | 'golden' | 'twilight'
export type AvatarId = 'choco' | 'marshmallow' | 'chip' | 'puff' | 'berry'
export type MoveMode = 'camera' | 'classic'
export type HatId = 'none' | 'cherry' | 'crown'
export type PostcardFrame = 'classic' | 'polaroid' | 'vintage'
export type SummitActionKind = 'slide' | 'telescope' | 'postcard'

export interface AvatarOption {
  id: AvatarId
  name: string
}

export const AVATAR_OPTIONS: readonly AvatarOption[] = [
  { id: 'choco', name: 'Choco Sprite' },
  { id: 'marshmallow', name: 'Mallow Blob' },
  { id: 'chip', name: 'Chip Critter' },
  { id: 'puff', name: 'Puff Pal' },
  { id: 'berry', name: 'Berry Sprout' },
]

export const LIGHTING_LABELS: Record<LightingMode, string> = {
  morning: 'Morning Light',
  golden: 'Golden Hour',
  twilight: 'Starlight Twilight',
}

export const LIGHTING_SHORT_LABELS: Record<LightingMode, string> = {
  morning: 'Morning',
  golden: 'Golden',
  twilight: 'Starlight',
}

export function nextLightingMode(mode: LightingMode): LightingMode {
  if (mode === 'morning') return 'golden'
  if (mode === 'golden') return 'twilight'
  return 'morning'
}

const STORAGE_KEY = 'choco_island_state_v1'
const DEFAULT_STAR_COUNT = 5

interface PersistedChocoPrefs {
  collectedCount: number
  sugarRushUnlocked: boolean
  summitReached: boolean
  avatarId: AvatarId
  hatId: HatId
  moveMode: MoveMode
  lightingMode: LightingMode
  musicEnabled: boolean
}

const VALID_AVATARS = new Set<string>(AVATAR_OPTIONS.map((a) => a.id))
const VALID_LIGHTING = new Set<string>(['morning', 'golden', 'twilight'])
const VALID_HATS = new Set<string>(['none', 'cherry', 'crown'])

function loadPersisted(): PersistedChocoPrefs {
  const defaults: PersistedChocoPrefs = {
    collectedCount: 0,
    sugarRushUnlocked: false,
    summitReached: false,
    avatarId: 'choco',
    hatId: 'none',
    moveMode: 'camera',
    lightingMode: 'morning',
    musicEnabled: true,
  }
  if (typeof window === 'undefined') return defaults
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaults
    const parsed = JSON.parse(raw) as Partial<PersistedChocoPrefs & { collectedStars?: unknown[] }>
    const sugarRushUnlocked = parsed.sugarRushUnlocked === true
    const summitReached = parsed.summitReached === true
    const rawCount =
      typeof parsed.collectedCount === 'number'
        ? parsed.collectedCount
        : Array.isArray(parsed.collectedStars)
          ? parsed.collectedStars.length
          : 0
    const collectedCount = sugarRushUnlocked
      ? DEFAULT_STAR_COUNT
      : Math.max(0, Math.min(DEFAULT_STAR_COUNT, Math.floor(rawCount)))
    const avatarId =
      typeof parsed.avatarId === 'string' && VALID_AVATARS.has(parsed.avatarId)
        ? (parsed.avatarId as AvatarId)
        : 'choco'
    let hatId: HatId =
      typeof parsed.hatId === 'string' && VALID_HATS.has(parsed.hatId)
        ? (parsed.hatId as HatId)
        : 'none'
    if (hatId === 'cherry' && !summitReached) hatId = 'none'
    if (hatId === 'crown' && !sugarRushUnlocked) hatId = 'none'
    const moveMode: MoveMode = parsed.moveMode === 'classic' ? 'classic' : 'camera'
    const lightingMode: LightingMode =
      typeof parsed.lightingMode === 'string' && VALID_LIGHTING.has(parsed.lightingMode)
        ? (parsed.lightingMode as LightingMode)
        : 'morning'
    const musicEnabled = true
    return {
      collectedCount,
      sugarRushUnlocked,
      summitReached,
      avatarId,
      hatId,
      moveMode,
      lightingMode,
      musicEnabled,
    }
  } catch {
    return defaults
  }
}

function savePersisted(prefs: PersistedChocoPrefs): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs))
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

function starsForCount(stars: SugarStarSpec[], count: number): number[] {
  return stars.slice(0, Math.max(0, Math.min(stars.length, count))).map((s) => s.id)
}

export interface ChocoWorldState {
  cameraMode: CameraMode
  lightingMode: LightingMode
  avatarId: AvatarId
  hatId: HatId
  moveMode: MoveMode
  musicEnabled: boolean
  waypointId: SectionId | null
  sugarStars: SugarStarSpec[]
  collectedStars: number[]
  totalStars: number
  sugarRushUnlocked: boolean
  summitReached: boolean
  starCelebrationAt: number | null
  summitCelebrationAt: number | null
  mobileMapOpen: boolean
  mapExpanded: boolean
  tourActive: boolean
  tourStepIndex: number
  tourTotalSteps: number
  tourTitle: string | null
  tourCaption: string | null
  nearPortal: boolean
  portalOpen: boolean
  nearRaft: boolean
  ridingRaft: boolean
  sliding: boolean
  gliding: boolean
  glideLabel: string | null
  telescopeActive: boolean
  telescopeIndex: number
  nearSummitAction: SummitActionKind | null
  onSummit: boolean
  postcardMode: boolean
  postcardFrame: PostcardFrame
  postcardHideMascot: boolean
  postcardPoseAt: number
  postcardFov: number
  toastMessage: { text: string; at: number } | null
  setCameraModeUI: (mode: CameraMode) => void
  setLightingMode: (mode: LightingMode) => void
  toggleLightingMode: () => void
  setAvatarId: (id: AvatarId) => void
  setHatId: (id: HatId) => void
  setMoveMode: (mode: MoveMode) => void
  toggleMoveMode: () => void
  setMusicEnabled: (enabled: boolean) => void
  toggleMusicEnabled: () => void
  setWaypoint: (id: SectionId | null) => void
  toggleWaypoint: (id: SectionId) => void
  collectStar: (index: number) => void
  unlockSummit: () => void
  setTotalStars: (count: number) => void
  setMobileMapOpen: (open: boolean) => void
  setMapExpanded: (open: boolean) => void
  toggleMapExpanded: () => void
  setTourState: (payload: {
    active: boolean
    stepIndex: number
    totalSteps: number
    title: string | null
    caption: string | null
  }) => void
  clearTourState: () => void
  setNearPortal: (near: boolean) => void
  setPortalOpen: (open: boolean) => void
  setNearRaft: (near: boolean) => void
  setRidingRaft: (riding: boolean) => void
  setSliding: (sliding: boolean) => void
  setGliding: (gliding: boolean, label?: string | null) => void
  openTelescope: (index?: number) => void
  closeTelescope: () => void
  setTelescopeIndex: (index: number) => void
  setNearSummitAction: (action: SummitActionKind | null) => void
  setOnSummit: (onSummit: boolean) => void
  setPostcardMode: (active: boolean) => void
  setPostcardFrame: (frame: PostcardFrame) => void
  setPostcardHideMascot: (hide: boolean) => void
  triggerPostcardPose: () => void
  setPostcardFov: (fov: number) => void
  showToast: (text: string) => void
  resetChocoSession: () => void
  resetChocoProgress: () => void
}

const initialPrefs = loadPersisted()
const initialStars = generateRandomSugarStars(DEFAULT_STAR_COUNT)
const initialCollected = initialPrefs.sugarRushUnlocked
  ? initialStars.map((s) => s.id)
  : starsForCount(initialStars, initialPrefs.collectedCount)

type PersistableSlice = Pick<
  ChocoWorldState,
  | 'collectedStars'
  | 'sugarRushUnlocked'
  | 'summitReached'
  | 'avatarId'
  | 'hatId'
  | 'moveMode'
  | 'lightingMode'
  | 'musicEnabled'
>

function persistFromState(s: PersistableSlice) {
  savePersisted({
    collectedCount: s.collectedStars.length,
    sugarRushUnlocked: s.sugarRushUnlocked,
    summitReached: s.summitReached,
    avatarId: s.avatarId,
    hatId: s.hatId,
    moveMode: s.moveMode,
    lightingMode: s.lightingMode,
    musicEnabled: s.musicEnabled,
  })
}

export const useChocoStore = create<ChocoWorldState>((set) => ({
  cameraMode: 'chase',
  lightingMode: initialPrefs.lightingMode,
  avatarId: initialPrefs.avatarId,
  hatId: initialPrefs.hatId,
  moveMode: initialPrefs.moveMode,
  musicEnabled: initialPrefs.musicEnabled,
  waypointId: null,
  sugarStars: initialStars,
  collectedStars: initialCollected,
  totalStars: initialStars.length,
  sugarRushUnlocked: initialPrefs.sugarRushUnlocked,
  summitReached: initialPrefs.summitReached,
  starCelebrationAt: null,
  summitCelebrationAt: null,
  mobileMapOpen: false,
  mapExpanded: false,
  tourActive: false,
  tourStepIndex: 0,
  tourTotalSteps: 4,
  tourTitle: null,
  tourCaption: null,
  nearPortal: false,
  portalOpen: false,
  nearRaft: false,
  ridingRaft: false,
  sliding: false,
  gliding: false,
  glideLabel: null,
  telescopeActive: false,
  telescopeIndex: 0,
  nearSummitAction: null,
  onSummit: false,
  postcardMode: false,
  postcardFrame: 'classic',
  postcardHideMascot: false,
  postcardPoseAt: 0,
  postcardFov: 55,
  toastMessage: null,
  setCameraModeUI: (mode) => set({ cameraMode: mode }),
  setLightingMode: (mode) =>
    set((state) => {
      persistFromState({ ...state, lightingMode: mode })
      return { lightingMode: mode }
    }),
  toggleLightingMode: () =>
    set((state) => {
      const lightingMode = nextLightingMode(state.lightingMode)
      persistFromState({ ...state, lightingMode })
      return { lightingMode }
    }),
  setAvatarId: (avatarId) =>
    set((state) => {
      persistFromState({ ...state, avatarId })
      return { avatarId }
    }),
  setHatId: (hatId) =>
    set((state) => {
      if (hatId === 'cherry' && !state.summitReached) return state
      if (hatId === 'crown' && !state.sugarRushUnlocked) return state
      persistFromState({ ...state, hatId })
      return { hatId }
    }),
  setMoveMode: (moveMode) =>
    set((state) => {
      persistFromState({ ...state, moveMode })
      return { moveMode }
    }),
  toggleMoveMode: () =>
    set((state) => {
      const moveMode: MoveMode = state.moveMode === 'camera' ? 'classic' : 'camera'
      persistFromState({ ...state, moveMode })
      return { moveMode }
    }),
  setMusicEnabled: (musicEnabled) =>
    set((state) => {
      persistFromState({ ...state, musicEnabled })
      return { musicEnabled }
    }),
  toggleMusicEnabled: () =>
    set((state) => {
      const musicEnabled = !state.musicEnabled
      persistFromState({ ...state, musicEnabled })
      return { musicEnabled }
    }),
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
      const firstCompletion = completed && !state.sugarRushUnlocked
      const sugarRushUnlocked = state.sugarRushUnlocked || completed
      const hatId: HatId = firstCompletion ? 'crown' : state.hatId
      persistFromState({ ...state, collectedStars: nextStars, sugarRushUnlocked, hatId })
      return {
        collectedStars: nextStars,
        sugarRushUnlocked,
        hatId,
        starCelebrationAt: firstCompletion ? performance.now() : state.starCelebrationAt,
      }
    }),
  unlockSummit: () =>
    set((state) => {
      if (state.summitReached) return state
      const hatId: HatId = 'cherry'
      persistFromState({ ...state, summitReached: true, hatId })
      return {
        summitReached: true,
        hatId,
        summitCelebrationAt: performance.now(),
      }
    }),
  setTotalStars: (count) => set({ totalStars: count }),
  setMobileMapOpen: (open) => set({ mobileMapOpen: open }),
  setMapExpanded: (mapExpanded) => set({ mapExpanded }),
  toggleMapExpanded: () => set((state) => ({ mapExpanded: !state.mapExpanded })),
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
  setNearPortal: (nearPortal) =>
    set((state) => (state.nearPortal === nearPortal ? state : { nearPortal })),
  setPortalOpen: (portalOpen) =>
    set({ portalOpen, mobileMapOpen: false, mapExpanded: false }),
  setNearRaft: (near) =>
    set((state) => (state.nearRaft === near ? state : { nearRaft: near })),
  setRidingRaft: (riding) =>
    set((state) => (state.ridingRaft === riding ? state : { ridingRaft: riding })),
  setSliding: (sliding) =>
    set((state) => (state.sliding === sliding ? state : { sliding })),
  setGliding: (gliding, label = null) =>
    set((state) => {
      const nextLabel = gliding ? label : null
      if (state.gliding === gliding && state.glideLabel === nextLabel) return state
      return {
        gliding,
        glideLabel: nextLabel,
        waypointId: gliding ? null : state.waypointId,
      }
    }),
  openTelescope: (index) =>
    set((state) => ({
      telescopeActive: true,
      telescopeIndex: typeof index === 'number' ? index : state.telescopeIndex,
      mobileMapOpen: false,
    })),
  closeTelescope: () => set({ telescopeActive: false }),
  setTelescopeIndex: (telescopeIndex) => set({ telescopeIndex }),
  setNearSummitAction: (action) =>
    set((state) => (state.nearSummitAction === action ? state : { nearSummitAction: action })),
  setOnSummit: (onSummit) =>
    set((state) => (state.onSummit === onSummit ? state : { onSummit })),
  setPostcardMode: (postcardMode) =>
    set((state) => ({
      postcardMode,
      mobileMapOpen: false,
      waypointId: postcardMode ? null : state.waypointId,
      gliding: postcardMode ? false : state.gliding,
      glideLabel: postcardMode ? null : state.glideLabel,
      telescopeActive: postcardMode ? false : state.telescopeActive,
      postcardHideMascot: postcardMode ? state.postcardHideMascot : false,
      postcardFov: postcardMode ? state.postcardFov : 55,
    })),
  setPostcardFrame: (postcardFrame) => set({ postcardFrame }),
  setPostcardHideMascot: (postcardHideMascot) => set({ postcardHideMascot }),
  triggerPostcardPose: () => set({ postcardPoseAt: performance.now() }),
  setPostcardFov: (fov) => set({ postcardFov: Math.max(24, Math.min(72, Math.round(fov))) }),
  showToast: (text) => set({ toastMessage: { text, at: performance.now() } }),
  resetChocoSession: () => {
    set((state) => {
      const sugarStars = generateRandomSugarStars(DEFAULT_STAR_COUNT)
      const collectedStars = state.sugarRushUnlocked
        ? sugarStars.map((s) => s.id)
        : starsForCount(sugarStars, state.collectedStars.length)
      return {
        cameraMode: 'chase',
        waypointId: null,
        sugarStars,
        collectedStars,
        totalStars: sugarStars.length,
        starCelebrationAt: null,
        summitCelebrationAt: null,
        mobileMapOpen: false,
        mapExpanded: false,
        tourActive: false,
        tourStepIndex: 0,
        tourTitle: null,
        tourCaption: null,
        nearPortal: false,
        portalOpen: false,
        nearRaft: false,
        ridingRaft: false,
        sliding: false,
        gliding: false,
        glideLabel: null,
        telescopeActive: false,
        telescopeIndex: 0,
        nearSummitAction: null,
        onSummit: false,
        postcardMode: false,
        postcardHideMascot: false,
        postcardFov: 55,
        toastMessage: null,
      }
    })
  },
  resetChocoProgress: () => {
    const sugarStars = generateRandomSugarStars(DEFAULT_STAR_COUNT)
    set((state) => {
      persistFromState({
        avatarId: state.avatarId,
        hatId: 'none',
        moveMode: state.moveMode,
        lightingMode: state.lightingMode,
        musicEnabled: state.musicEnabled,
        collectedStars: [],
        sugarRushUnlocked: false,
        summitReached: false,
      })
      return {
        sugarStars,
        collectedStars: [],
        totalStars: sugarStars.length,
        sugarRushUnlocked: false,
        summitReached: false,
        hatId: 'none',
        starCelebrationAt: null,
        summitCelebrationAt: null,
      }
    })
  },
}))
