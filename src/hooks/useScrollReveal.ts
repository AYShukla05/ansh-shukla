import { useEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from './usePrefersReducedMotion'

// Same fire-once IntersectionObserver shape as useInView, but distinct from
// it: reduced motion here means "revealed immediately," not "never mount,"
// so this owns its own reduced-motion check rather than sharing that hook.
export function useScrollReveal<T extends Element>(options?: IntersectionObserverInit) {
  const ref = useRef<T>(null)
  const [isRevealed, setIsRevealed] = useState(false)
  const reducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    if (reducedMotion) {
      setIsRevealed(true)
      return
    }

    const node = ref.current
    if (!node) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsRevealed(true)
          observer.disconnect()
        }
      },
      { threshold: 0.04, rootMargin: '0px 0px -24px 0px', ...options },
    )

    observer.observe(node)
    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion])

  return { ref, isRevealed }
}
