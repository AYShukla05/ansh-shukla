import { useEffect, useState } from 'react'
import { isTouchDevice, touchInput } from '../input/touchState'

const AUTO_DISMISS_MS = 6000
const DRIVE_KEYS = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
])

export function OnboardingHint() {
  const [visible, setVisible] = useState(true)
  const [touch, setTouch] = useState(false)

  useEffect(() => {
    setTouch(isTouchDevice())
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), AUTO_DISMISS_MS)

    function handleKeyDown(e: KeyboardEvent) {
      if (DRIVE_KEYS.has(e.code)) setVisible(false)
    }
    window.addEventListener('keydown', handleKeyDown)

    // Touch input doesn't fire keydown events, so poll the shared touch
    // state briefly instead.
    const pollId = setInterval(() => {
      if (touchInput.forward || touchInput.back || touchInput.left || touchInput.right) {
        setVisible(false)
      }
    }, 150)

    return () => {
      clearTimeout(timer)
      clearInterval(pollId)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  return (
    <div className={`onboarding-hint${visible ? '' : ' onboarding-hint-hidden'}`}>
      {touch ? (
        <p>
          Use the <strong>D-pad</strong> to drive &middot; tap <strong>ENTER</strong> to open a
          section
        </p>
      ) : (
        <p>
          <strong>WASD</strong> / arrows to drive &middot; <strong>E</strong> to enter a building
        </p>
      )}
    </div>
  )
}
