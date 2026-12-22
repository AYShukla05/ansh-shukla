import { useState } from 'react'
import { cameraModeState, setCameraMode, type CameraMode } from '../cameraMode'

export function RoyalCameraControls() {
  const [mode, setMode] = useState<CameraMode>(() => cameraModeState.mode)

  const toggle = () => {
    const next: CameraMode = mode === 'follow' ? 'orbit' : 'follow'
    setCameraMode(next)
    setMode(next)
  }

  return (
    <div className="royal-camera-controls">
      <button
        type="button"
        className="royal-topbar-btn"
        onClick={toggle}
        aria-pressed={mode === 'orbit'}
        title="Toggle follow or free orbit camera"
      >
        Cam: {mode === 'follow' ? 'Follow' : 'Orbit'}
      </button>
    </div>
  )
}
