/**
 * Mutable, non-reactive camera zoom multiplier (1 = default). Scales both
 * the chase/orbit distance and height together so zooming out is a clean
 * dolly back rather than a flatter/steeper angle. Mirrors nightIsland's
 * cameraZoom.ts exactly — same module shape, ported so Choco Island's
 * camera controls behave the same way.
 */
export const cameraZoomState = { factor: 1 }

const MIN_ZOOM = 0.6
const MAX_ZOOM = 2.4

function clampZoom(value: number) {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value))
}

export function initCameraZoomControls(): () => void {
  function handleWheel(e: WheelEvent) {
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
