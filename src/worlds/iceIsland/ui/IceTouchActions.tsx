import { useEffect, useState } from 'react'
import { isTouchDevice, touchInput } from '../../../input/touchState'
import { useGameStore } from '../../../store/useGameStore'
import { triggerPenguinHop } from '../penguinState'

export function IceTouchActions() {
  const [touch] = useState(() => (typeof window !== 'undefined' ? isTouchDevice() : false))
  const [sliding, setSliding] = useState(false)
  const openSectionId = useGameStore((s) => s.openSectionId)

  useEffect(() => {
    return () => {
      touchInput.drift = false
    }
  }, [])

  if (!touch || openSectionId) return null

  return (
    <div className="ice-touch-actions">
      <button
        type="button"
        className={`ice-touch-btn${sliding ? ' is-active' : ''}`}
        aria-pressed={sliding}
        onClick={() => {
          const next = !sliding
          touchInput.drift = next
          setSliding(next)
        }}
      >
        {sliding ? 'Sliding ✓' : 'Belly Slide'}
      </button>
      <button
        type="button"
        className="ice-touch-btn"
        onClick={() => triggerPenguinHop()}
      >
        Hop
      </button>
    </div>
  )
}
