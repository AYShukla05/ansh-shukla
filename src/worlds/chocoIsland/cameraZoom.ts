import { useGameStore } from '../../store/useGameStore'

/**
 * Mutable, non-reactive camera zoom multiplier (1 = default). Scales both
 * the chase/orbit/bird's-eye distance and height together so zooming out is
 * a clean dolly back rather than a flatter/steeper angle. Gated on
 * controlsEnabled so scrolling inside an open ContentPanel never zooms behind it.
 */
export const cameraZoomState = { factor: 1, birdFactor: 1 }

const MIN_ZOOM = 0.6
const MAX_ZOOM = 3.2
const MIN_BIRD_ZOOM = 0.45
const MAX_BIRD_ZOOM = 2.2

function clampZoom(value: number) {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value))
}

function clampBirdZoom(value: number) {
  return Math.min(MAX_BIRD_ZOOM, Math.max(MIN_BIRD_ZOOM, value))
}

export function resetBirdZoom(): void {
  cameraZoomState.birdFactor = 1
}

export function initCameraZoomControls(isTopDown: () => boolean = () => false): () => void {
  function applyDelta(delta: number) {
    if (isTopDown()) {
      cameraZoomState.birdFactor = clampBirdZoom(cameraZoomState.birdFactor + delta)
    } else {
      cameraZoomState.factor = clampZoom(cameraZoomState.factor + delta)
    }
  }

  function handleWheel(e: WheelEvent) {
    if (!useGameStore.getState().controlsEnabled) return
    applyDelta(e.deltaY * 0.00045)
  }

  function handleKeyDown(e: KeyboardEvent) {
    if (!useGameStore.getState().controlsEnabled) return
    if (e.code === 'Equal' || e.code === 'NumpadAdd') {
      applyDelta(-0.15)
    } else if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
      applyDelta(0.15)
    }
  }

  window.addEventListener('wheel', handleWheel, { passive: true })
  window.addEventListener('keydown', handleKeyDown)

  return () => {
    window.removeEventListener('wheel', handleWheel)
    window.removeEventListener('keydown', handleKeyDown)
  }
}
