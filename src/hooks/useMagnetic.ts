import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { usePrefersReducedMotion } from './usePrefersReducedMotion'

// Subtle cursor-attraction on hover: the element leans toward the pointer,
// then eases back to rest on mouseleave. Skipped entirely under reduced
// motion and on touch/coarse-pointer devices (no hover to attract toward).
export function useMagnetic<T extends HTMLElement>(strength = 0.35) {
  const ref = useRef<T>(null)
  const reducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    const node = ref.current
    if (!node || reducedMotion) return
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return

    const quickX = gsap.quickTo(node, 'x', { duration: 0.4, ease: 'power3.out' })
    const quickY = gsap.quickTo(node, 'y', { duration: 0.4, ease: 'power3.out' })

    function handleMove(event: MouseEvent) {
      const rect = node!.getBoundingClientRect()
      quickX((event.clientX - (rect.left + rect.width / 2)) * strength)
      quickY((event.clientY - (rect.top + rect.height / 2)) * strength)
    }

    function handleLeave() {
      quickX(0)
      quickY(0)
    }

    node.addEventListener('mousemove', handleMove)
    node.addEventListener('mouseleave', handleLeave)
    return () => {
      node.removeEventListener('mousemove', handleMove)
      node.removeEventListener('mouseleave', handleLeave)
      gsap.set(node, { x: 0, y: 0 })
    }
  }, [reducedMotion, strength])

  return ref
}
