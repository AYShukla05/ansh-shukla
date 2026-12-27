import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import gsap from 'gsap'
import { useScrollReveal } from '../../hooks/useScrollReveal'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'

interface RevealProps {
  children: ReactNode
  className?: string
  immediate?: boolean
}

// Anything list-like/repeated inside a section — the elements that actually
// benefit from appearing one after another rather than as a single flat
// block. Headings/paragraphs still just ride the outer .reveal fade (see
// landing.css) since staggering a single line of text isn't meaningful.
const STAGGER_SELECTOR =
  '.project-entry, .timeline-entry, .stat-tile, .tag-group, .about-highlights li, .world-card'

// Thin wrapping div around each landing section — costs nothing layout-wise
// (block element, animates only opacity/transform) and keeps the reveal
// concern out of every individual section file.
export function Reveal({ children, className, immediate = false }: RevealProps) {
  const { ref, isRevealed } = useScrollReveal<HTMLDivElement>(undefined, immediate)
  const reducedMotion = usePrefersReducedMotion()
  const parallaxRef = useRef<HTMLDivElement>(null)

  // Scroll-linked parallax, layered on a *separate* inner wrapper from the
  // one-time reveal fade above: the outer .reveal div's transform is fully
  // owned by the CSS reveal/reveal-visible classes, so writing to it here
  // too would fight that transition. This inner div instead lags slightly
  // behind normal scroll — a small counter-shift proportional to how far
  // the section sits from viewport center — giving cards a sense of
  // floating at a different depth than the page itself as you scroll.
  useEffect(() => {
    if (reducedMotion) return
    const el = parallaxRef.current
    if (!el) return
    let raf = 0
    const update = () => {
      raf = 0
      const rect = el.getBoundingClientRect()
      const distance = rect.top + rect.height / 2 - window.innerHeight / 2
      const shift = Math.max(-22, Math.min(22, distance * -0.035))
      el.style.transform = `translateY(${shift}px)`
    }
    const onScroll = () => {
      if (raf) return
      raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [reducedMotion])

  useLayoutEffect(() => {
    if (immediate || !isRevealed || reducedMotion || !ref.current) return
    const items = ref.current.querySelectorAll(STAGGER_SELECTOR)
    if (items.length === 0) return
    // clearProps: 'transform' — without it, GSAP leaves a permanent inline
    // transform: translate3d(0,0,0) on each item once the tween settles,
    // which (being inline) would outrank any CSS :hover{ transform: ... }
    // rule forever after, even though the rule itself is correct — cards
    // like .project-entry/.timeline-entry lift on hover and need that
    // cleared to actually work post-reveal.
    gsap.fromTo(
      items,
      { autoAlpha: 0, y: 12 },
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.38,
        ease: 'power2.out',
        stagger: { amount: Math.min(0.24, Math.max(0, items.length - 1) * 0.055) },
        delay: 0.04,
        clearProps: 'transform,opacity,visibility',
      },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRevealed, reducedMotion])

  return (
    <div ref={ref} className={`reveal${isRevealed ? ' reveal-visible' : ''}${className ? ` ${className}` : ''}`}>
      <div ref={parallaxRef} className="reveal-parallax">
        {children}
      </div>
    </div>
  )
}
