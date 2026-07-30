import { useEffect, useState } from 'react'

// The one point where the landing page switches from its desktop two-column
// hero (Hero + OrbitMap side by side) to a stacked mobile layout — shared by
// landing.css's own `@media (max-width: 900px)` rules and OrbitMap's
// DOCK_BREAKPOINT, so this is the single source of truth for that number
// instead of it being duplicated across CSS and JS.
export const COMPACT_LAYOUT_BREAKPOINT = 900

// matchMedia + its own `change` event, not a raw `resize` listener — only
// notifies on an actual breakpoint crossing rather than every pixel of a
// drag-resize, and (like usePrefersReducedMotion) reads the live value in
// the initial useState so first render is already correct.
export function useIsViewportBelow(breakpoint: number): boolean {
  const query = `(max-width: ${breakpoint}px)`
  const [isBelow, setIsBelow] = useState(() => window.matchMedia(query).matches)

  useEffect(() => {
    const mql = window.matchMedia(query)
    setIsBelow(mql.matches)
    const handleChange = (e: MediaQueryListEvent) => setIsBelow(e.matches)
    mql.addEventListener('change', handleChange)
    return () => mql.removeEventListener('change', handleChange)
  }, [query])

  return isBelow
}
