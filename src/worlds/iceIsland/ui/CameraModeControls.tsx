import { useEffect, useState } from 'react'
import {
  cameraModeState,
  cancelArrivalIntro,
  resetCameraMode,
  subscribeCameraMode,
  toggleAuroraGaze,
  toggleTopDown,
  type CameraMode,
} from '../cameraMode'
import { resetPenguinSpawn } from '../penguinState'
import { useIceShowcaseStore } from '../iceShowcaseState'

export function CameraModeControls() {
  const [mode, setMode] = useState<CameraMode>(() => cameraModeState.mode)

  useEffect(() => {
    setMode(cameraModeState.mode)
    return subscribeCameraMode(setMode)
  }, [])

  return (
    <div className="ice-camera-controls">
      <button
        type="button"
        onClick={() => {
          cancelArrivalIntro()
          resetPenguinSpawn()
          resetCameraMode()
        }}
        title="Return to Basecamp overlook (R to recenter camera)"
      >
        Basecamp
      </button>
      <button
        type="button"
        className={mode === 'aurora' ? 'is-active' : undefined}
        onClick={toggleAuroraGaze}
        title="Tilt upward to frame the Aurora Australis"
      >
        {mode === 'aurora' ? 'Chase View' : 'Aurora Gaze'}
      </button>
      <button
        type="button"
        className={mode === 'topdown' ? 'is-active' : undefined}
        onClick={toggleTopDown}
        title="Toggle Bird's-Eye View (B)"
      >
        {mode === 'topdown' ? 'Waddle View' : "Bird's Eye"}
      </button>
      <button
        type="button"
        onClick={() => useIceShowcaseStore.getState().toggleHudHidden()}
        title="Hide HUD for clean screenshots (H)"
      >
        Hide HUD
      </button>
    </div>
  )
}
