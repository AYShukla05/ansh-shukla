import { useEffect, useRef, useState } from 'react'
import { touchInput, isTouchDevice } from '../input/touchState'
import { useGameStore } from '../store/useGameStore'

// A small dead zone before any direction registers, so a slightly-off tap
// (or the tiny jitter of a resting thumb) doesn't nudge the car — and the
// visual travel distance the nub is clamped to, independent of how far
// past that the finger actually drags. Past the dead zone, drag distance
// out to MAX_TRAVEL maps linearly to analog intensity (0..1) — a light
// drag now genuinely drives gently instead of snapping straight to full
// throttle/steering lock the instant it clears the dead zone.
const DEAD_ZONE = 10
const MAX_TRAVEL = 42

export function TouchControls() {
  const [visible, setVisible] = useState(false)
  const openSectionId = useGameStore((s) => s.openSectionId)
  const nubRef = useRef<HTMLDivElement>(null)
  const originRef = useRef<{ x: number; y: number } | null>(null)
  const pointerIdRef = useRef<number | null>(null)

  useEffect(() => {
    setVisible(isTouchDevice())
  }, [])

  useEffect(() => {
    return () => {
      touchInput.throttle = 0
      touchInput.steer = 0
    }
  }, [])

  function reset() {
    touchInput.throttle = 0
    touchInput.steer = 0
    originRef.current = null
    pointerIdRef.current = null
    if (nubRef.current) nubRef.current.style.transform = 'translate(-50%, -50%)'
  }

  // Dynamic origin, not a fixed-center joystick — the nub jumps to wherever
  // the thumb first lands (within the base circle) and tracks the drag
  // from there, so there's no small exact spot to hit before steering
  // starts working at all.
  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    pointerIdRef.current = e.pointerId
    originRef.current = { x: e.clientX, y: e.clientY }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerId !== pointerIdRef.current || !originRef.current) return
    e.stopPropagation()
    const dx = e.clientX - originRef.current.x
    const dy = e.clientY - originRef.current.y
    const distance = Math.hypot(dx, dy)

    if (nubRef.current) {
      const clamped = Math.min(distance, MAX_TRAVEL)
      const scale = distance > 0 ? clamped / distance : 0
      nubRef.current.style.transform = `translate(calc(-50% + ${dx * scale}px), calc(-50% + ${dy * scale}px))`
    }

    if (distance <= DEAD_ZONE) {
      touchInput.throttle = 0
      touchInput.steer = 0
      return
    }

    // Radial dead zone preserving exact thumb angle across all 360° directions,
    // with a smooth blended ramp for gentle low-speed nudges near center.
    const linear = Math.min(1, (distance - DEAD_ZONE) / (MAX_TRAVEL - DEAD_ZONE))
    const intensity = linear * (0.45 + 0.55 * linear)
    const dirX = dx / distance
    const dirY = dy / distance

    // dy negative (dragged up) is forward (+throttle);
    // dx negative (dragged left) is left (+steer), preserving existing convention.
    touchInput.throttle = -dirY * intensity
    touchInput.steer = -dirX * intensity
  }

  function handlePointerEnd(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerId !== pointerIdRef.current) return
    e.stopPropagation()
    reset()
  }

  // Driving is already suspended while a section panel is open
  // (openPanel sets controlsEnabled: false), and the panel's own footprint
  // (min(440px, 90vw)) physically overlaps the joystick's corner on a
  // narrow phone — hiding it removes a dead, visually colliding drag
  // surface instead of leaving an inert one under the panel.
  if (!visible || openSectionId) return null

  return (
    <div
      className="touch-joystick-base"
      aria-label="Drive — drag to steer"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
    >
      <div ref={nubRef} className="touch-joystick-nub" />
    </div>
  )
}
