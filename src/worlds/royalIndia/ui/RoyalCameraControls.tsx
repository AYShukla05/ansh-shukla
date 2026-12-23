import { useState } from 'react'
import { useGameStore } from '../../../store/useGameStore'
import { cameraModeState, cancelArrivalIntro, setCameraMode, type CameraMode } from '../cameraMode'
import { useRoyalStore } from '../royalStore'
import { stopRoyalTour } from '../tour'

export function RoyalCameraControls() {
  const [mode, setMode] = useState<CameraMode>(() => cameraModeState.mode)
  const reelActive = useRoyalStore((s) => s.reelActive)
  const passportOpen = useRoyalStore((s) => s.passportOpen)
  const visitedCount = useGameStore((s) => s.visitedSectionIds.length)

  const toggleCam = () => {
    const next: CameraMode = mode === 'follow' ? 'orbit' : 'follow'
    setCameraMode(next)
    setMode(next)
  }

  const toggleReel = () => {
    const st = useRoyalStore.getState()
    stopRoyalTour(false)
    cancelArrivalIntro()
    const next = !st.reelActive
    st.setReelActive(next)
    if (!next) st.setActiveVista(null)
  }

  return (
    <div className="royal-camera-controls">
      <button
        type="button"
        className="royal-topbar-btn"
        onClick={toggleCam}
        aria-pressed={mode === 'orbit'}
        title="Toggle follow or free orbit camera"
      >
        Cam: {mode === 'follow' ? 'Follow' : 'Orbit'}
      </button>
      <button
        type="button"
        className={`royal-topbar-btn${reelActive ? ' is-active' : ''}`}
        onClick={toggleReel}
        aria-pressed={reelActive}
        title="Play sweeping tourism-film reel across India's highs & lows (R)"
      >
        {reelActive ? 'Stop Reel' : '60s Tour'}
      </button>
      <button
        type="button"
        className={`royal-topbar-btn${passportOpen ? ' is-active' : ''}`}
        onClick={() => useRoyalStore.getState().togglePassportOpen()}
        aria-expanded={passportOpen}
        title="Open Incredible India Explorer Passport & Travel Stamps"
      >
        Passport · {visitedCount}/6
      </button>
    </div>
  )
}
