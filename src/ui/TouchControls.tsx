import { useEffect, useState } from 'react'
import { touchInput, isTouchDevice } from '../input/touchState'

type Direction = 'forward' | 'back' | 'left' | 'right' | 'drift'

function bind(direction: Direction) {
  return {
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault()
      ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
      touchInput[direction] = true
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault()
      touchInput[direction] = false
    },
    onPointerCancel: () => {
      touchInput[direction] = false
    },
    onPointerLeave: () => {
      touchInput[direction] = false
    },
  }
}

export function TouchControls() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    setVisible(isTouchDevice())
  }, [])

  useEffect(() => {
    return () => {
      touchInput.forward = false
      touchInput.back = false
      touchInput.left = false
      touchInput.right = false
      touchInput.drift = false
    }
  }, [])

  if (!visible) return null

  return (
    <>
      <div className="touch-controls">
        <div className="touch-dpad">
          <button
            className="touch-btn touch-btn-up"
            tabIndex={-1}
            aria-label="Drive forward"
            {...bind('forward')}
          >
            ▲
          </button>
          <button
            className="touch-btn touch-btn-left"
            tabIndex={-1}
            aria-label="Steer left"
            {...bind('left')}
          >
            ◀
          </button>
          <button
            className="touch-btn touch-btn-right"
            tabIndex={-1}
            aria-label="Steer right"
            {...bind('right')}
          >
            ▶
          </button>
          <button
            className="touch-btn touch-btn-down"
            tabIndex={-1}
            aria-label="Reverse"
            {...bind('back')}
          >
            ▼
          </button>
        </div>
      </div>
      <button
        className="touch-btn touch-btn-drift"
        tabIndex={-1}
        aria-label="Drift"
        {...bind('drift')}
      >
        DRIFT
      </button>
    </>
  )
}
