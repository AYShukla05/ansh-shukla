import { toggleTopDown, toggleFirstPerson, resetCameraMode } from '../cameraMode'
import { LIGHTING_LABELS, LIGHTING_SHORT_LABELS, useChocoStore } from '../chocoStore'

/** Camera-mode and 3-way lighting toggle controls for Bonbon Isle. */
export function CameraModeControls() {
  const mode = useChocoStore((s) => s.cameraMode)
  const lightingMode = useChocoStore((s) => s.lightingMode)
  const toggleLightingMode = useChocoStore((s) => s.toggleLightingMode)

  const moodClass =
    lightingMode === 'golden'
      ? 'is-golden'
      : lightingMode === 'twilight'
        ? 'is-twilight'
        : undefined

  return (
    <div className="choco-camera-controls" role="group" aria-label="Camera views and lighting">
      <button
        type="button"
        className={moodClass}
        onClick={() => {
          toggleLightingMode()
          const next = useChocoStore.getState().lightingMode
          useChocoStore.getState().showToast(`Sky: ${LIGHTING_LABELS[next]}`)
        }}
        aria-pressed={lightingMode !== 'morning'}
        title="Cycle Morning, Golden Hour, and Starlight Twilight lighting (G)"
      >
        {LIGHTING_SHORT_LABELS[lightingMode]} <kbd>G</kbd>
      </button>
      <button
        type="button"
        className={mode === 'firstperson' ? 'is-active' : undefined}
        onClick={toggleFirstPerson}
        aria-pressed={mode === 'firstperson'}
        title="Toggle First-Person POV (V)"
      >
        {mode === 'firstperson' ? 'Exit POV' : 'First Person'} <kbd>V</kbd>
      </button>
      <button
        type="button"
        className={mode === 'topdown' ? 'is-active' : undefined}
        onClick={toggleTopDown}
        aria-pressed={mode === 'topdown'}
        title="Toggle Bird's-Eye View (T) — drag to orbit & tilt, scroll to zoom"
      >
        {mode === 'topdown' ? 'Walk View' : "Bird's Eye"} <kbd>T</kbd>
      </button>
      <button
        type="button"
        className={mode === 'chase' ? 'is-active' : undefined}
        onClick={resetCameraMode}
        title="Reset to Follow Cam (R)"
      >
        Reset <kbd>R</kbd>
      </button>
    </div>
  )
}
