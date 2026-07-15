import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { siteMeta, getSection } from '../../content/sections'
import { useMagnetic } from '../../hooks/useMagnetic'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'

// Resume header, not a game splash screen: name, pitch, a quick-scan
// credibility strip, and a single anchor down to the worlds showcase. No
// diorama here and no CTA that names a specific world — every world is
// discovered through the WorldHub below, never defaulted into.
export function Hero() {
  const stats = (getSection('about')?.stats ?? []).filter((stat) => stat.heroVisible)
  const words = siteMeta.name.split(' ')
  const headingRef = useRef<HTMLHeadingElement>(null)
  const ctaRef = useMagnetic<HTMLAnchorElement>(0.3)
  const reducedMotion = usePrefersReducedMotion()

  // useLayoutEffect so the words are already invisible (see .hero-heading-word
  // in landing.css) before the browser paints the first frame — otherwise
  // there'd be a flash of the fully-assembled heading before the stagger-in
  // plays.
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
        <h1 className="hero-heading" ref={headingRef} aria-label={siteMeta.name}>
          {words.map((word, i) => (
            <span key={word} className="hero-heading-word" aria-hidden="true">
              {word}
              {i < words.length - 1 ? ' ' : ''}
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

        <a className="hero-cta" href="#worlds" ref={ctaRef}>
          Explore my interactive worlds ↓
        </a>
      </div>
    </section>
  )
}
