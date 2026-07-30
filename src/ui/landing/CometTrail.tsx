import { useEffect, useState, type CSSProperties } from 'react'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { useActiveSection } from '../../hooks/useActiveSection'
import { SECTION_STOPS } from './sectionStops'

const STOP_IDS = SECTION_STOPS.map((stop) => stop.id)

// Mobile's own section navigator, replacing OrbitMap below
// COMPACT_LAYOUT_BREAKPOINT (see LandingPage.tsx) rather than shrinking it —
// a circular orbit doesn't fit a narrow, tall screen, and cramming five tiny
// orbiting planets into it would trade away exactly the "read the résumé by
// scrolling" flow the mobile pass is supposed to protect. This is a fixed
// vertical rail instead: same 5 stops, same planet identity (texture/color
// classes borrowed straight from OrbitMap.tsx), but a step-indicator you tap
// to jump, not a widget you have to dock/undock — there's no hero-row tile
// to convert out of, so none of OrbitMap's measure-then-transition machinery
// is needed here. No requestAnimationFrame loop either: unlike OrbitMap's
// continuously-orbiting planets, the active stop's glow is a plain CSS
// transition — one less permanent per-frame loop on a page whose render
// pipeline this session already had to de-risk once (see Scene.tsx).
export function CometTrail() {
  const [visited, setVisited] = useState<Set<string>>(new Set())
  const reducedMotion = usePrefersReducedMotion()
  const activeId = useActiveSection(STOP_IDS)

  // Same additive-Set "has this been scrolled past at least once" tracking
  // OrbitMap already implements inline (OrbitMap.tsx) — duplicated here
  // rather than extracted into a shared hook, so OrbitMap's own working
  // effect doesn't need to change shape just to be shared.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        setVisited((prev) => {
          let changed = false
          const next = new Set(prev)
          for (const entry of entries) {
            if (entry.isIntersecting && !next.has(entry.target.id)) {
              next.add(entry.target.id)
              changed = true
            }
          }
          return changed ? next : prev
        })
      },
      { threshold: 0.4 },
    )
    SECTION_STOPS.forEach((stop) => {
      const el = document.getElementById(stop.id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [])

  function handleJump(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })
  }

  return (
    <nav className="comet-trail" aria-label="Section navigator">
      <svg className="comet-trail-line" viewBox="0 0 20 400" preserveAspectRatio="none" aria-hidden="true">
        <path d="M10 0 C -6 80, 26 120, 10 200 C -6 280, 26 320, 10 400" />
      </svg>
      <div className="comet-trail-stops">
        {SECTION_STOPS.map((stop) => {
          const isActive = stop.id === activeId
          const isVisited = visited.has(stop.id)
          const planetStyle = { '--planet-color': stop.color } as CSSProperties
          return (
            <button
              key={stop.id}
              type="button"
              className={`comet-trail-stop${isActive ? ' comet-trail-stop-active' : ''}`}
              onClick={() => handleJump(stop.id)}
              aria-label={stop.label}
              aria-current={isActive ? 'true' : undefined}
            >
              <span
                className={`orbit-node-planet orbit-node-${stop.texture}${stop.ringed ? ' orbit-node-ringed' : ''}${isVisited ? ' orbit-node-visited' : ''}`}
                style={planetStyle}
              />
              <span className="comet-trail-stop-label">{stop.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
