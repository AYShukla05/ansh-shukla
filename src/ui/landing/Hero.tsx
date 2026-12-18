import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { siteMeta, getSection } from '../../content/sections'
import { useMagnetic } from '../../hooks/useMagnetic'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'

// Resume header, not a game splash screen: role/availability eyebrow, name,
// pitch, quick-scan credibility strip, and primary actions (worlds + resume PDF).
interface HeroProps {
  worldsReady?: boolean
  pendingWorldsScroll?: boolean
  onPriorityPreload?: () => void
  onExploreWorlds?: () => void
}

export function Hero({
  worldsReady = true,
  pendingWorldsScroll = false,
  onPriorityPreload,
  onExploreWorlds,
}: HeroProps) {
  const stats = (getSection('about')?.stats ?? []).filter((stat) => stat.heroVisible)
  const words = siteMeta.name.split(' ')
  const headingRef = useRef<HTMLHeadingElement>(null)
  const ctaRef = useMagnetic<HTMLAnchorElement>(0.3)
  const resumeRef = useMagnetic<HTMLAnchorElement>(0.25)
  const reducedMotion = usePrefersReducedMotion()

  useLayoutEffect(() => {
    const node = headingRef.current
    if (!node || reducedMotion) return
    const wordEls = node.querySelectorAll('.hero-heading-word')
    gsap.fromTo(
      wordEls,
      { autoAlpha: 0, y: 28 },
      { autoAlpha: 1, y: 0, duration: 0.7, ease: 'power3.out', stagger: 0.12, delay: 0.1 },
    )
  }, [reducedMotion])

  return (
    <section className="hero" aria-label="Introduction">
      <div className="hero-content">
        <p className="hero-eyebrow">{siteMeta.roleEyebrow}</p>

        <h1 className="hero-heading" ref={headingRef} aria-label={siteMeta.name}>
          {words.map((word, i) => (
            <span key={word} className="hero-heading-word" aria-hidden="true">
              {word}
              {i < words.length - 1 ? '\u00a0' : ''}
            </span>
          ))}
        </h1>
        <p className="hero-tagline">{siteMeta.tagline}</p>

        {stats.length > 0 && (
          <div className="hero-stats">
            {stats.map((stat) => (
              <div key={stat.label} className="hero-stat">
                <span className="hero-stat-value">{stat.value}</span>
                <span className="hero-stat-label">{stat.label}</span>
              </div>
            ))}
          </div>
        )}

        <div className="hero-cta-row">
          <a
            className="hero-cta"
            href="#worlds"
            ref={ctaRef}
            aria-busy={!worldsReady && pendingWorldsScroll ? 'true' : undefined}
            onPointerEnter={onPriorityPreload}
            onFocus={onPriorityPreload}
            onClick={(e) => {
              if (!worldsReady && onExploreWorlds) {
                e.preventDefault()
                onExploreWorlds()
              }
            }}
          >
            {!worldsReady && pendingWorldsScroll
              ? 'Preparing 3D worlds…'
              : 'Explore my interactive worlds ↓'}
          </a>
          <a
            className="hero-cta hero-cta-secondary"
            href={siteMeta.resumePath}
            target="_blank"
            rel="noreferrer"
            ref={resumeRef}
          >
            Resume (PDF) ↗
          </a>
        </div>
      </div>
    </section>
  )
}
