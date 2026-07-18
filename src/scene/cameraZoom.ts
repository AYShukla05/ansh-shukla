/**
 * Mutable, non-reactive camera zoom multiplier (1 = default). Scales both
 * the chase distance and height together so zooming out is a clean dolly
 * back rather than a flatter/steeper angle.
 */
export const cameraZoomState = { factor: 1 }

const MIN_ZOOM = 0.75
// Past this, the camera pulls back far enough that buildings on opposite
// sides of the island can visually line up with each other (and with the
// plaza) even though they're nowhere near each other in world space.
const MAX_ZOOM = 2.2

function clampZoom(value: number) {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value))
}

export function initCameraZoomControls(): () => void {
  function handleWheel(e: WheelEvent) {
    // The scene fills the whole viewport, so any ordinary "scroll the page"
    // reflex also fires this — keep it gentle so a stray scroll or two
    // can't yank the view drastically closer.
    cameraZoomState.factor = clampZoom(cameraZoomState.factor + e.deltaY * 0.0004)
  }

  function handleKeyDown(e: KeyboardEvent) {
    if (e.code === 'Equal' || e.code === 'NumpadAdd') {
      cameraZoomState.factor = clampZoom(cameraZoomState.factor - 0.15)
    } else if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
      cameraZoomState.factor = clampZoom(cameraZoomState.factor + 0.15)
    }
  }

  window.addEventListener('wheel', handleWheel, { passive: true })
  window.addEventListener('keydown', handleKeyDown)

  return () => {
    window.removeEventListener('wheel', handleWheel)
    window.removeEventListener('keydown', handleKeyDown)
  }
}
