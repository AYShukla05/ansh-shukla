import { useEffect, useState } from 'react'
import { cameraModeState, resetCameraMode, toggleTopDown } from '../scene/cameraMode'
import { useGameStore } from '../store/useGameStore'

// cameraModeState is a plain mutable object (like carState/cameraZoomState),
// not zustand — mode changes are rare, discrete events rather than a
// per-frame value, so a cheap poll is enough to keep this button's label in
// sync without wiring a full subscription.
const POLL_MS = 150

export function CameraModeControls() {
  const [topdown, setTopdown] = useState(cameraModeState.mode === 'topdown')
  const openSectionId = useGameStore((s) => s.openSectionId)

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
    </div>
  )
}
