import { useEffect, useRef, useState } from 'react'
import { touchInput, isTouchDevice } from '../input/touchState'
import { useGameStore } from '../store/useGameStore'

// Small radial dead zone so a resting thumb doesn't nudge the character,
// with responsive analog scaling scaled to the actual rendered joystick ring.
const DEAD_ZONE = 8

export function TouchControls() {
  const [visible, setVisible] = useState(false)
  const [dragging, setDragging] = useState(false)
  const openSectionId = useGameStore((s) => s.openSectionId)
  const nubRef = useRef<HTMLDivElement>(null)
  const originRef = useRef<{ x: number; y: number; maxTravel: number } | null>(null)
  const pointerIdRef = useRef<number | null>(null)

  useEffect(() => {
    setVisible(isTouchDevice())
  }, [])

  useEffect(() => {
    return () => {
      touchInput.throttle = 0
      touchInput.steer = 0
      touchInput.active = false
    }
  }, [])

  function reset() {
    touchInput.throttle = 0
    touchInput.steer = 0
    touchInput.active = false
    originRef.current = null
    pointerIdRef.current = null
    setDragging(false)
    if (nubRef.current) nubRef.current.style.transform = 'translate(-50%, -50%)'
  }

  // Dynamic origin: touch anywhere inside the ring and drag straight in any 360° direction.
  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    const rect = e.currentTarget.getBoundingClientRect()
    const maxTravel = Math.max(28, Math.min(38, rect.width * 0.34))
    pointerIdRef.current = e.pointerId
    originRef.current = { x: e.clientX, y: e.clientY, maxTravel }
    touchInput.active = true
    setDragging(true)
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const origin = originRef.current
    if (e.pointerId !== pointerIdRef.current || !origin) return
    e.stopPropagation()
    const dx = e.clientX - origin.x
    const dy = e.clientY - origin.y
    const distance = Math.hypot(dx, dy)

    if (nubRef.current) {
      const clamped = Math.min(distance, origin.maxTravel)
      const scale = distance > 0 ? clamped / distance : 0
      nubRef.current.style.transform = `translate(calc(-50% + ${dx * scale}px), calc(-50% + ${dy * scale}px))`
    }

    if (distance <= DEAD_ZONE) {
      touchInput.throttle = 0
      touchInput.steer = 0
      return
    }

    // Pure radial dead zone preserves the exact 360° drag angle (e.g. top-right = true diagonal).
    const linear = Math.min(1, (distance - DEAD_ZONE) / Math.max(1, origin.maxTravel - DEAD_ZONE))
    const intensity = linear * (0.55 + 0.45 * linear)
    const dirX = dx / distance
    const dirY = dy / distance

    // dy negative (up) => +throttle; dx negative (left) => +steer (dx positive/right => -steer)
    touchInput.throttle = -dirY * intensity
    touchInput.steer = -dirX * intensity
  }

  function handlePointerEnd(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerId !== pointerIdRef.current) return
    e.stopPropagation()
    reset()
  }

  if (!visible || openSectionId) return null

  return (
    <div
      className={`touch-joystick-base${dragging ? ' is-dragging' : ''}`}
      role="application"
      aria-label="Move — drag in any direction"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
    >
      {/* Subtle 4-way directional chevrons cue 360° movement with zero text clutter */}
      <svg className="touch-joystick-arrows" viewBox="0 0 100 100" aria-hidden="true">
        <path d="M45 14 L50 9 L55 14" />
        <path d="M45 86 L50 91 L55 86" />
        <path d="M14 45 L9 50 L14 55" />
        <path d="M86 45 L91 50 L86 55" />
      </svg>
      <div ref={nubRef} className="touch-joystick-nub" />
    </div>
  )
}
