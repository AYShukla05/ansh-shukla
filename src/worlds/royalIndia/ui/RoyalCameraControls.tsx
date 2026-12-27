import { useEffect, useState } from 'react'
import { useGameStore } from '../../../store/useGameStore'
import {
  cameraModeState,
  cancelArrivalIntro,
  setCameraMode,
  subscribeCameraMode,
  toggleBirdseyeView,
  type CameraMode,
} from '../cameraMode'
import { useRoyalStore } from '../royalStore'
import { stopRoyalTour } from '../tour'

export function RoyalCameraControls() {
  const [mode, setMode] = useState<CameraMode>(() => cameraModeState.mode)
  const reelActive = useRoyalStore((s) => s.reelActive)
  const passportOpen = useRoyalStore((s) => s.passportOpen)
  const visitedCount = useGameStore((s) => s.visitedSectionIds.length)

  useEffect(() => {
    setMode(cameraModeState.mode)
    return subscribeCameraMode(setMode)
  }, [])

  const toggleCam = () => {
    const next: CameraMode = mode === 'follow' ? 'orbit' : 'follow'
    setCameraMode(next)
  }

  const toggleBirdsEye = () => {
    const st = useRoyalStore.getState()
    stopRoyalTour(false)
    cancelArrivalIntro()
    st.setReelActive(false)
    st.setFollowTrain(false)
    st.setActiveVista(null)
    toggleBirdseyeView()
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
        Cam: {mode === 'orbit' ? 'Orbit' : 'Follow'}
      </button>
      <button
        type="button"
        className={`royal-topbar-btn${mode === 'birdseye' ? ' is-active' : ''}`}
        onClick={toggleBirdsEye}
        aria-pressed={mode === 'birdseye'}
        title="Toggle elevated Bird's-Eye View over all of India (B)"
      >
        Bird&apos;s-Eye
      </button>
      <button
        type="button"
        className={`royal-topbar-btn${reelActive ? ' is-active' : ''}`}
        onClick={toggleReel}
        aria-pressed={reelActive}
        title="Play sweeping tourism-film reel across India's highs & lows (V)"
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
