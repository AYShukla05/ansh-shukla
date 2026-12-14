import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import gsap from 'gsap'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { COMPACT_LAYOUT_BREAKPOINT } from '../../hooks/useViewportBreakpoint'

// Must match .orbit-anchor / .orbit-widget's own width/height in landing.css
// — the docked size (and therefore the scale factor) is computed from it,
// and planet sizes below are resolved to real pixels against it (see the
// note on PlanetSize). Bumped again (400 -> 460) specifically to buy more
// absolute room for bigger planets without reopening the overlap problem —
// radius/size percentages below stay close to their previous, already
// non-overlapping proportions, so a bigger canvas is what actually grows
// the planets in real pixel terms rather than gambling on tighter spacing.
const EXPANDED_SIZE = 460

// Same 6 resume sections (about, skills, project, experience, education,
// contact) — Worlds isn't here on purpose, it's the payoff you launch into,
// not a resume stop you read.
//
// radius/size are both percent-of-stage, chosen together rather than
// independently: fitting 5 genuinely distinct, minimally-overlapping
// orbits around a sun is a tight budget regardless of canvas size (it's a
// relative, not absolute, constraint), and the planets that got it wrong
// the first time were sized like they had a whole ring to themselves (30%
// each) when the actual gap between adjacent orbits was under 10% —
// guaranteeing constant heavy overlap regardless of angle. Smaller,
// size-varied planets (Mercury/Mars-like inner worlds genuinely are
// smaller than the outer gas giants) both fixes that and adds the visual
// variety real planets have.
//
// angleFor() below starts every planet perfectly evenly spaced (72° apart,
// one roughly in each direction around the sun) — verified directly, that
// part was never the bug. duration (orbital period, seconds) is what
// actually needs to be generous: at the old 26s period, About alone moves
// ~14°/second, so within a few seconds of page load the "evenly spread"
// starting arrangement had already visibly drifted toward one side purely
// from how fast the innermost planet outran its neighbors. These periods
// are roughly 2.5-3x longer than the first pass specifically so that drift
// stays slow enough for the evenly-spread look to hold for most of a
// normal visit, while closer-is-faster is still clearly true, just gentler.
// texture picks a real-planet-inspired surface (see the .orbit-node-*
// rules in landing.css): mottled/rocky, banded/gas-giant, or smooth/
// ice-giant.
const STOPS = [
  {
    id: 'about',
    label: 'About',
    color: '#c1592e',
    radius: 14,
    size: 12.5,
    duration: 70,
    texture: 'mottled',
    ringed: false,
    moon: false,
  },
  {
    id: 'skills',
    label: 'Skills',
    color: '#3f9fae',
    radius: 21,
    size: 13.5,
    duration: 100,
    texture: 'mottled',
    ringed: false,
    moon: true,
  },
  {
    id: 'project',
    label: 'Projects',
    color: '#d9b970',
    radius: 28,
    size: 15,
    duration: 135,
    texture: 'banded',
    ringed: true,
    moon: false,
  },
  {
    id: 'experience',
    label: 'Experience',
    color: '#d99450',
    radius: 35,
    size: 18.5,
    duration: 175,
    texture: 'banded-spotted',
    ringed: false,
    moon: false,
  },
  {
    id: 'education',
    label: 'Education',
    color: '#8a6fd6',
    radius: 41,
    size: 14,
    duration: 200,
    texture: 'smooth',
    ringed: true,
    moon: false,
  },
  {
    id: 'contact',
    label: 'Contact',
    color: '#3f5fd6',
    radius: 47,
    size: 13,
    duration: 220,
    texture: 'smooth',
    ringed: false,
    moon: true,
  },
] as const

const DOCK_MARGIN = 16
const DOCK_GAP = 16
// Shared with LandingPage.tsx's OrbitMap/CometTrail swap and landing.css's
// own @media (max-width: 900px) rules — one source of truth instead of the
// same number duplicated across files.
const DOCK_BREAKPOINT = COMPACT_LAYOUT_BREAKPOINT

// Below DOCK_BREAKPOINT the widget never docks (see the resize/compact
// logic further down) and just sits at its natural EXPANDED_SIZE inline —
// fine down to tablet widths, but on an actual phone 460px alone is wider
// than the viewport, which is what was forcing the whole page into
// horizontal scroll. HERO_MARGIN mirrors .hero-bento's own side padding
// (56px 24px 24px in landing.css), so the scaled widget lines up with the
// same edges as everything else in the hero row instead of guessing at a
// separate figure.
const HERO_MARGIN = 24

function getInlineScale() {
  const available = window.innerWidth - HERO_MARGIN * 2
  return Math.min(1, available / EXPANDED_SIZE)
}

// Must mirror .resume-bento's padding-right in landing.css
// (clamp(270px, calc(20vw + 40px), 355px)) — that padding exists
// specifically to reserve room for this docked widget, so the docked size
// is derived from it directly rather than from an independent vw/vh ratio.
// The two used to be computed separately and only roughly agreed, which
// left a visible gap of dead space between the widget and the resume
// columns beside it (and made the widget smaller than it needed to be,
// leaving planet labels too small to read). Deriving one from the other
// means the widget always grows to fill exactly the space reserved for it,
// with only DOCK_GAP left over as a deliberate small breathing gap.
function resumeGutterWidth(viewportWidth: number) {
  return Math.min(Math.max(270, viewportWidth * 0.2 + 40), 355)
}

function getDockedSize() {
  return resumeGutterWidth(window.innerWidth) - DOCK_MARGIN - DOCK_GAP
}

function angleFor(index: number, total: number) {
  return (index / total) * Math.PI * 2 - Math.PI / 2
}

function positionAt(angle: number, radiusPercent: number) {
  return {
    left: `${50 + radiusPercent * Math.cos(angle)}%`,
    top: `${50 + radiusPercent * Math.sin(angle)}%`,
  }
}

// A solar-system navigator: the hub is the sun, each stop is a planet
// genuinely orbiting it at its own radius and speed. Sits in the hero-bento
// row (LandingPage.tsx) at full size; once scrolled past, it detaches from
// that tile and docks as a small fixed widget in the viewport's top-right
// corner, so it's still usable while reading About/Skills/etc, not just at
// the very top of the page. The real, fully-readable <section>s still
// follow in normal order below: this is a navigator on top of that
// content, not the only way to reach it.
//
// "Visited" tracking mirrors the "X/5 visited" HUD already inside Night
// Island, so the landing page and the world it leads to finally share one
// system instead of two unrelated designs.
export function OrbitMap() {
  const anchorRef = useRef<HTMLDivElement>(null)
  const widgetRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const ringsRef = useRef<SVGSVGElement>(null)
  const [visited, setVisited] = useState<Set<string>>(new Set())
  const [compact, setCompact] = useState(false)
  const reducedMotion = usePrefersReducedMotion()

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
    STOPS.forEach((stop) => {
      const el = document.getElementById(stop.id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [])

  // Docked/compact state — driven by the anchor tile's own visibility, not
  // a scroll-position calculation, so it's correct regardless of what
  // scroll position the page happened to load at.
  useEffect(() => {
    const anchor = anchorRef.current
    if (!anchor) return
    const observer = new IntersectionObserver(
      ([entry]) => setCompact(!entry.isIntersecting && window.innerWidth > DOCK_BREAKPOINT),
      { threshold: 0 },
    )
    observer.observe(anchor)
    return () => observer.disconnect()
  }, [])

  // Keeps the widget's real rendered size (via a scale transform, same
  // technique the docked case below uses) matched to what getInlineScale()
  // says will actually fit beside the current viewport's edges — 1 on
  // anything wide enough for the natural EXPANDED_SIZE, shrinking below
  // that on phones. Also resizes the anchor box itself to match: scaling
  // only the widget would leave the anchor's own layout box at a full
  // 460px regardless, which is what was pushing the page into horizontal
  // scroll in the first place.
  function applyInlineScale() {
    const widget = widgetRef.current
    const anchor = anchorRef.current
    if (!widget || !anchor) return
    const scale = getInlineScale()
    anchor.style.width = `${EXPANDED_SIZE * scale}px`
    anchor.style.height = `${EXPANDED_SIZE * scale}px`
    widget.style.transform = `scale(${scale})`
  }

  // The actual dock/undock motion: a measure-then-transition handoff, not a
  // straight CSS class swap, because position: absolute -> fixed (or back)
  // can't be interpolated by a transition on its own — the browser needs an
  // explicit "from" value to animate away from. Reading the widget's exact
  // on-screen position right before flipping it to fixed (and forcing a
  // reflow before applying the docked target) is what turns that into a
  // smooth slide-and-shrink instead of a snap. Scale is set inline here
  // (not via the .orbit-docked CSS class) because the docked size is
  // viewport-relative and has to be recomputed on resize.
  useEffect(() => {
    const widget = widgetRef.current
    const anchor = anchorRef.current
    if (!widget || !anchor) return

    if (compact) {
      const start = widget.getBoundingClientRect()
      widget.style.position = 'fixed'
      widget.style.top = `${start.top}px`
      widget.style.left = `${start.left}px`
      widget.style.transform = 'scale(1)'
      void widget.offsetWidth
      const dockedSize = getDockedSize()
      widget.style.top = `${DOCK_MARGIN}px`
      widget.style.left = `${window.innerWidth - dockedSize - DOCK_MARGIN}px`
      widget.style.transform = `scale(${dockedSize / EXPANDED_SIZE})`
      widget.classList.add('orbit-docked')
      return
    }

    const rect = anchor.getBoundingClientRect()
    widget.style.top = `${rect.top}px`
    widget.style.left = `${rect.left}px`
    widget.classList.remove('orbit-docked')
    applyInlineScale()
    const timeout = setTimeout(() => {
      widget.style.position = ''
      widget.style.top = ''
      widget.style.left = ''
    }, 500)
    return () => clearTimeout(timeout)
  }, [compact])

  useEffect(() => {
    function handleResize() {
      if (!compact) {
        applyInlineScale()
        return
      }
      const widget = widgetRef.current
      if (!widget) return
      if (window.innerWidth <= DOCK_BREAKPOINT) {
        setCompact(false)
        return
      }
      const dockedSize = getDockedSize()
      widget.style.left = `${window.innerWidth - dockedSize - DOCK_MARGIN}px`
      widget.style.transform = `scale(${dockedSize / EXPANDED_SIZE})`
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [compact])

  // Real orbital motion: each planet's angle advances every frame at its
  // own angular speed (closer orbit = shorter period = faster), rather than
  // the earlier version where only the decorative ring lines drifted while
  // the "planets" sat frozen in place — which wasn't actually a solar
  // system, just a static diagram. Mutates each node's left/top directly
  // instead of going through React state, the same way SpaceBackground
  // drives its own canvas — five DOM writes a frame is cheap and doesn't
  // need a re-render. Skipped entirely under reduced motion, leaving every
  // planet at its initial (still individually radius'd) position.
  useEffect(() => {
    if (reducedMotion) return
    const stage = stageRef.current
    if (!stage) return
    const nodeEls = Array.from(stage.querySelectorAll<HTMLElement>('.orbit-node'))
    if (nodeEls.length === 0) return

    let raf = 0
    const startTime = performance.now()
    function frame(now: number) {
      const elapsed = (now - startTime) / 1000
      nodeEls.forEach((el, i) => {
        const stop = STOPS[i]
        const angle = angleFor(i, STOPS.length) + (elapsed / stop.duration) * Math.PI * 2
        const pos = positionAt(angle, stop.radius)
        el.style.left = pos.left
        el.style.top = pos.top
      })
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [reducedMotion])

  // Load-in choreography: the rings trace themselves in, then the sun and
  // planets scale/fade in one after another — a "power-on" moment rather
  // than everything appearing at once. Runs on mount, not on
  // scroll-into-view: Orbit sits directly beside the hero, so (like the
  // hero's own heading stagger) it can't rely on a scroll trigger that may
  // never fire before the visitor already sees it.
  useLayoutEffect(() => {
    if (reducedMotion) return
    const stage = stageRef.current
    const rings = ringsRef.current
    const hub = stage?.querySelector('.orbit-hub')
    const nodes = stage?.querySelectorAll('.orbit-node')
    if (!stage || !rings || !hub || !nodes) return

    const circles = rings.querySelectorAll('circle')
    circles.forEach((circle) => {
      const length = circle.getTotalLength()
      gsap.set(circle, { strokeDasharray: length, strokeDashoffset: length })
    })
    gsap.set([hub, ...nodes], { autoAlpha: 0, scale: 0.7 })

    const tl = gsap.timeline({ delay: 0.15 })
    tl.to(circles, { strokeDashoffset: 0, duration: 1.1, ease: 'power2.inOut', stagger: 0.1 })
      .to(hub, { autoAlpha: 1, scale: 1, duration: 0.5, ease: 'back.out(1.6)' }, '-=0.6')
      .to(nodes, { autoAlpha: 1, scale: 1, duration: 0.4, ease: 'back.out(1.8)', stagger: 0.08 }, '-=0.3')
  }, [reducedMotion])

  function handleJump(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })
  }

  return (
    <div className="orbit-anchor" ref={anchorRef}>
      <section className="orbit-widget" ref={widgetRef} aria-label="Resume overview">
        <div className="orbit-stage" ref={stageRef}>
          <svg className="orbit-rings" ref={ringsRef} viewBox="0 0 100 100" aria-hidden="true">
            {STOPS.map((stop) => (
              <circle key={stop.id} cx="50" cy="50" r={stop.radius} />
            ))}
          </svg>

          <button
            type="button"
            className="orbit-hub"
            onClick={() => handleJump('contact')}
            aria-label="Jump to contact section"
          >
            <span className="orbit-hub-label">
              Ansh
              <br />
              Shukla
            </span>
          </button>

          {STOPS.map((stop, i) => {
            const pos = positionAt(angleFor(i, STOPS.length), stop.radius)
            const isVisited = visited.has(stop.id)
            const planetPx = (stop.size / 100) * EXPANDED_SIZE
            const style = { ...pos } as CSSProperties
            const planetStyle = {
              width: `${planetPx}px`,
              height: `${planetPx}px`,
              '--planet-color': stop.color,
            } as CSSProperties
            return (
              <button
                key={stop.id}
                type="button"
                className="orbit-node"
                style={style}
                onClick={() => handleJump(stop.id)}
              >
                <span
                  className={`orbit-node-planet orbit-node-${stop.texture}${stop.ringed ? ' orbit-node-ringed' : ''}${isVisited ? ' orbit-node-visited' : ''}`}
                  style={planetStyle}
                >
                  {stop.moon && <span className="orbit-moon" aria-hidden="true" />}
                </span>
                <span className="orbit-node-label">{stop.label}</span>
              </button>
            )
          })}
        </div>
        <p className="orbit-progress">
          {visited.size}/{STOPS.length} visited
        </p>
      </section>
    </div>
  )
}
