import { create } from 'zustand'

export type GraphicsQuality = 'high' | 'eco'

const QUALITY_STORAGE_KEY = 'portfolio_graphics_quality_v1'

function detectDefaultQuality(): GraphicsQuality {
  if (typeof window === 'undefined') return 'high'
  if (typeof navigator !== 'undefined' && navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 2) {
    return 'eco'
  }
  if (typeof window.matchMedia === 'function') {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'eco'
    if (window.matchMedia('(max-width: 640px), (max-width: 767px) and (hover: none) and (pointer: coarse)').matches) {
      return 'eco'
    }
  }
  return 'high'
}

function readStoredQuality(): { quality: GraphicsQuality; hasManualOverride: boolean } {
  if (typeof window === 'undefined') return { quality: 'high', hasManualOverride: false }
  try {
    const raw = window.localStorage.getItem(QUALITY_STORAGE_KEY)
    if (raw === 'high' || raw === 'eco') {
      return { quality: raw, hasManualOverride: true }
    }
  } catch {
    // Ignore storage read restrictions
  }
  return { quality: detectDefaultQuality(), hasManualOverride: false }
}

function writeStoredQuality(quality: GraphicsQuality): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(QUALITY_STORAGE_KEY, quality)
  } catch {
    // Ignore storage quota/restrictions
  }
}

interface GraphicsState {
  quality: GraphicsQuality
  hasManualOverride: boolean
  setQuality: (quality: GraphicsQuality) => void
  toggleQuality: () => void
  applyAutoLowPerf: () => void
}

const initial = readStoredQuality()

export const useGraphicsStore = create<GraphicsState>((set, get) => ({
  quality: initial.quality,
  hasManualOverride: initial.hasManualOverride,
  setQuality: (quality) => {
    writeStoredQuality(quality)
    set({ quality, hasManualOverride: true })
  },
  toggleQuality: () => {
    const next: GraphicsQuality = get().quality === 'high' ? 'eco' : 'high'
    writeStoredQuality(next)
    set({ quality: next, hasManualOverride: true })
  },
  applyAutoLowPerf: () => {
    const cur = get()
    if (!cur.hasManualOverride && cur.quality !== 'eco') {
      set({ quality: 'eco' })
    }
  },
}))
