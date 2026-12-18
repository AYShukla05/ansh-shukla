import { useEffect, useState } from 'react'
import { cameraModeState, resetCameraMode, toggleTopDown } from '../cameraMode'
import { useGameStore } from '../../../store/useGameStore'
import { useGraphicsStore } from '../../../store/useGraphicsStore'

// cameraModeState is a plain mutable object (like carState/cameraZoomState),
// not zustand — mode changes are rare, discrete events rather than a
// per-frame value, so a cheap poll is enough to keep this button's label in
// sync without wiring a full subscription.
const POLL_MS = 150

export function CameraModeControls() {
  const [topdown, setTopdown] = useState(cameraModeState.mode === 'topdown')
  const openSectionId = useGameStore((s) => s.openSectionId)
  const quality = useGraphicsStore((s) => s.quality)
  const toggleQuality = useGraphicsStore((s) => s.toggleQuality)

  useEffect(() => {
    const id = setInterval(() => {
      setTopdown((prev) => {
        const next = cameraModeState.mode === 'topdown'
        return prev === next ? prev : next
      })
    }, POLL_MS)
    return () => clearInterval(id)
  }, [])

  if (openSectionId) return null

  return (
    <div className="camera-mode-controls">
      <button
        type="button"
        className="camera-mode-button"
        aria-pressed={topdown}
        onClick={() => toggleTopDown()}
      >
        {topdown ? 'Chase Cam' : 'Top-Down'}
      </button>
      <button type="button" className="camera-mode-button" onClick={() => resetCameraMode()}>
        Reset Cam
      </button>
      <button
        type="button"
        className="camera-mode-button"
        aria-pressed={quality === 'eco'}
        onClick={toggleQuality}
        title="Switch between High and Eco graphics quality"
      >
        {quality === 'eco' ? 'Quality: Eco' : 'Quality: High'}
      </button>
    </div>
  )
}
