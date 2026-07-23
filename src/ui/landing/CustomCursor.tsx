import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'

// A small dot (tracks exactly) plus a trailing ring (eases behind) that
// swells over links/buttons — replaces the system arrow only on the landing
// page, only when the device actually has a hoverable, fine pointer (a
// custom cursor on touch is meaningless, and reduced-motion visitors get
// the plain system cursor instead of something that eases toward them).
export function CustomCursor() {
  const dotRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(false)
  const [enabled, setEnabled] = useState(false)
  const reducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    setEnabled(!reducedMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches)
  }, [reducedMotion])

  useEffect(() => {
    if (!enabled) return
    document.documentElement.classList.add('custom-cursor-active')
    return () => document.documentElement.classList.remove('custom-cursor-active')
  }, [enabled])

  useEffect(() => {
    if (!enabled) return
    const dot = dotRef.current
    const ring = ringRef.current
    if (!dot || !ring) return

    const quickRingX = gsap.quickTo(ring, 'x', { duration: 0.35, ease: 'power3.out' })
    const quickRingY = gsap.quickTo(ring, 'y', { duration: 0.35, ease: 'power3.out' })

    function handleMove(event: MouseEvent) {
      gsap.set(dot, { x: event.clientX, y: event.clientY })
      quickRingX(event.clientX)
      quickRingY(event.clientY)
    }

    function handleOver(event: MouseEvent) {
      setActive(!!(event.target as HTMLElement).closest('a, button'))
    }

    window.addEventListener('mousemove', handleMove)
    window.addEventListener('mouseover', handleOver)
    return () => {
      window.removeEventListener('mousemove', handleMove)
      window.removeEventListener('mouseover', handleOver)
    }
  }, [enabled])

  if (!enabled) return null

  return (
    <>
      <div ref={dotRef} className="custom-cursor-dot" aria-hidden="true" />
      <div ref={ringRef} className={`custom-cursor-ring${active ? ' custom-cursor-ring-active' : ''}`} aria-hidden="true" />
    </>
  )
}
