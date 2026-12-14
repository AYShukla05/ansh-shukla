import { useState } from 'react'
import { cameraModeState, toggleTopDown, resetCameraMode, type CameraMode } from '../cameraMode'

/** Camera-mode toggle buttons — styled via the already-established
 * `.choco-camera-controls` block in index.css (shared site CSS, untouched
 * by this rebuild). Reads cameraModeState directly on each click rather
 * than subscribing to it (it's a plain module singleton, not React state).
 * Free-look itself isn't a button here — like nightIsland, it's entered by
 * dragging the view directly (see cameraMode.ts's drag-to-orbit); these two
 * buttons just cover the two things a drag can't do: hop to the dedicated
 * top-down view, and snap back to the default chase cam. */
export function CameraModeControls() {
  const [, forceRender] = useState(0)

  function refresh() {
    forceRender((n) => n + 1)
  }

  const mode: CameraMode = cameraModeState.mode

  return (
    <div className="choco-camera-controls">
      <button
        onClick={() => {
          toggleTopDown()
          refresh()
        }}
      >
        {mode === 'topdown' ? 'Walk View' : "Bird's Eye"}
      </button>
      <button
        onClick={() => {
          resetCameraMode()
          refresh()
        }}
      >
        Reset Cam
      </button>
    </div>
  )
}
