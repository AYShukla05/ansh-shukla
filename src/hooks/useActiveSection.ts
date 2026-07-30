import { useEffect, useState } from 'react'

// Unlike useInView/useScrollReveal (both fire once and disconnect — correct
// for a one-time lazy-mount or reveal), this needs to keep answering "which
// section is active" for as long as the visitor keeps scrolling, up or down.
// The IntersectionObserver here is only a trigger to recompute, never
// disconnected: each callback re-measures every candidate section's own
// getBoundingClientRect() and picks whichever one's vertical center is
// closest to the viewport's, which stays correct even while two sections'
// bounds briefly overlap the observer's own threshold bands during a fast
// scroll.
export function useActiveSection(ids: string[]): string | null {
  const [activeId, setActiveId] = useState<string | null>(null)
  const key = ids.join(',')

  useEffect(() => {
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null)
    if (elements.length === 0) return

    function pickClosest() {
      const viewportCenter = window.innerHeight / 2
      let closestId: string | null = null
      let closestDistance = Infinity
      for (const el of elements) {
        const rect = el.getBoundingClientRect()
        const distance = Math.abs(rect.top + rect.height / 2 - viewportCenter)
        if (distance < closestDistance) {
          closestDistance = distance
          closestId = el.id
        }
      }
      setActiveId(closestId)
    }

    pickClosest()
    const observer = new IntersectionObserver(pickClosest, {
      threshold: [0, 0.25, 0.5, 0.75, 1],
    })
    elements.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return activeId
}
