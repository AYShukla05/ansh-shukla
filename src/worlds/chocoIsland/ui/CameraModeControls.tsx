import { cameraModeState, toggleTopDown, toggleFirstPerson, resetCameraMode } from '../cameraMode'
import { useChocoStore } from '../chocoStore'

/** Camera-mode toggle pills for Bonbon Isle (Walk/Chase, First-Person POV,
 *  Bird's-Eye Aerial, and Reset Cam) with active state & shortcut badges. */
export function CameraModeControls() {
  const mode = useChocoStore((s) => s.cameraMode)

  return (
    <div className="choco-camera-controls" role="group" aria-label="Camera views">
      <button
        type="button"
        className={mode === 'firstperson' ? 'is-active' : undefined}
        onClick={toggleFirstPerson}
        title="Toggle First-Person POV (V)"
      >
        {mode === 'firstperson' ? 'Exit POV' : 'First Person'} <kbd>V</kbd>
      </button>
      <button
        type="button"
        className={mode === 'topdown' ? 'is-active' : undefined}
        onClick={toggleTopDown}
        title="Toggle Bird's-Eye View (T)"
      >
        {mode === 'topdown' ? 'Walk View' : "Bird's Eye"} <kbd>T</kbd>
      </button>
      <button
        type="button"
        className={cameraModeState.mode === 'chase' ? 'is-active' : undefined}
        onClick={resetCameraMode}
        title="Reset to Follow Cam (R)"
      >
        Reset <kbd>R</kbd>
      </button>
    </div>
  )
}
