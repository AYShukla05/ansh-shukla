import { create } from 'zustand'

interface GameState {
  controlsEnabled: boolean
  setControlsEnabled: (enabled: boolean) => void
}

export const useGameStore = create<GameState>((set) => ({
  controlsEnabled: true,
  setControlsEnabled: (enabled) => set({ controlsEnabled: enabled }),
}))
