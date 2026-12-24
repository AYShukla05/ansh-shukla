import { useEffect, useState } from 'react'
import { useGameStore } from '../../store/useGameStore'
import { isTouchDevice } from '../../input/touchState'

export interface PromptStop {
  id: string
  label: string
  subtitle?: string
}

/**
 * A fixed 2D button, not a 3D-projected world-space label. Desktop's real
 * entry path is the E/Enter key (useInteractionKeys.ts), which fires
 * regardless of whether this button is even on screen — this is only ever
 * a visible backup there. Touch has no keyboard at all, so on mobile this
 * button IS the entry path, which means it can't be allowed to depend on
 * camera angle, building height, or a Html-in-Canvas projection landing
 * somewhere sensible (or even on-screen) the way a 3D-anchored label would.
 * Plain fixed UI, same as the rest of the app's game-state-driven overlays
 * (AudioControl, CameraModeControls) — always exactly where the player
 * expects it, whenever nearBuildingId says they're close enough.
 */
export function ProximityPrompt({ stops, onEnter }: { stops: PromptStop[]; onEnter: (id: string) => void }) {
  const nearBuildingId = useGameStore((s) => s.nearBuildingId)
  const openSectionId = useGameStore((s) => s.openSectionId)
  const garagePortalOpen = useGameStore((s) => s.garagePortalOpen)
  const building = stops.find((b) => b.id === nearBuildingId)
  const [touch, setTouch] = useState(false)

  useEffect(() => {
    setTouch(isTouchDevice())
  }, [])

  if (!building || openSectionId || garagePortalOpen) return null

  const handleEnter = () => onEnter(building.id)

  return (
    <button type="button" className="enter-prompt" onClick={handleEnter}>
      <span>{building.label}</span>
      {building.subtitle && (
        <span style={{ fontSize: 11, opacity: 0.84, fontWeight: 500, letterSpacing: '0.01em' }}>
          {building.subtitle}
        </span>
      )}
      <strong>{touch ? 'Tap to enter' : 'Press E to enter ↵'}</strong>
    </button>
  )
}
