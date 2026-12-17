import { useState } from 'react'
import {
  cameraModeState,
  cancelArrivalIntro,
  resetCameraMode,
  toggleAuroraGaze,
  toggleTopDown,
  type CameraMode,
} from '../cameraMode'
import { resetPenguinSpawn } from '../penguinState'
import { useIceShowcaseStore } from '../iceShowcaseState'

export function CameraModeControls() {
  const [, forceRender] = useState(0)

  function refresh() {
    forceRender((n) => n + 1)
  }

  const mode: CameraMode = cameraModeState.mode

  return (
    <div className="ice-camera-controls">
      <button
        type="button"
        onClick={() => {
          cancelArrivalIntro()
          resetPenguinSpawn()
          resetCameraMode()
          refresh()
        }}
        title="Return to Basecamp overlook"
      >
        Basecamp
      </button>
      <button
        type="button"
        className={mode === 'aurora' ? 'is-active' : undefined}
        onClick={() => {
          toggleAuroraGaze()
          refresh()
        }}
        title="Tilt upward to frame the Aurora Australis"
      >
        {mode === 'aurora' ? 'Chase View' : 'Aurora Gaze'}
      </button>
      <button
        type="button"
        className={mode === 'topdown' ? 'is-active' : undefined}
        onClick={() => {
          toggleTopDown()
          refresh()
        }}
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
