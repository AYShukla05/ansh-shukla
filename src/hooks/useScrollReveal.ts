import { useEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from './usePrefersReducedMotion'

// Same fire-once IntersectionObserver shape as useInView, but distinct from
// it: reduced motion here means "revealed immediately," not "never mount,"
// so this owns its own reduced-motion check rather than sharing that hook.
export function useScrollReveal<T extends Element>(
  options?: IntersectionObserverInit,
  immediate = false,
) {
  const ref = useRef<T>(null)
  const reducedMotion = usePrefersReducedMotion()
  const [isRevealed, setIsRevealed] = useState(immediate)

  useEffect(() => {
    if (immediate || reducedMotion) {
      setIsRevealed(true)
      return
    }

    const node = ref.current
    if (!node) return

    const rect = node.getBoundingClientRect()
    if (rect.top < window.innerHeight * 1.05 && rect.bottom > 0) {
      setIsRevealed(true)
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsRevealed(true)
          observer.disconnect()
        }
      },
      { threshold: 0.04, rootMargin: '0px 0px 40px 0px', ...options },
    )

    observer.observe(node)
    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [immediate, reducedMotion])

  return { ref, isRevealed: immediate || reducedMotion || isRevealed }
}
