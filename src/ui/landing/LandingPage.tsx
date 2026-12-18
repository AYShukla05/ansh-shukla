import { useCallback, useEffect, useState } from 'react'
import { Hero } from './Hero'
import { OrbitMap } from './OrbitMap'
import { CometTrail } from './CometTrail'
import { AboutSection } from './AboutSection'
import { SkillsSection } from './SkillsSection'
import { ProjectSection } from './ProjectSection'
import { ExperienceSection } from './ExperienceSection'
import { EducationSection } from './EducationSection'
import { WorldHub } from './WorldHub'
import { ContactSection } from './ContactSection'
import { Footer } from './Footer'
import { Reveal } from './Reveal'
import { CustomCursor } from './CustomCursor'
import { SpaceBackground } from './SpaceBackground'
import { GrainOverlay } from './GrainOverlay'
import { COMPACT_LAYOUT_BREAKPOINT, useIsViewportBelow } from '../../hooks/useViewportBreakpoint'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import './landing.css'

interface LandingPageProps {
  onEnterWorld: (worldId: string) => void
}

export function LandingPage({ onEnterWorld }: LandingPageProps) {
  const isCompact = useIsViewportBelow(COMPACT_LAYOUT_BREAKPOINT)
  const reducedMotion = usePrefersReducedMotion()
  const initialWantsWorlds = typeof window !== 'undefined' && window.location.hash === '#worlds'
  const [worldsReady, setWorldsReady] = useState(false)
  const [priorityPreload, setPriorityPreload] = useState(initialWantsWorlds)
  const [pendingWorldsScroll, setPendingWorldsScroll] = useState(initialWantsWorlds)

  const handleWorldsReady = useCallback(() => {
    setWorldsReady(true)
  }, [])

  const handlePriorityPreload = useCallback(() => {
    setPriorityPreload(true)
  }, [])

  const handleJumpToWorlds = useCallback(() => {
    setPriorityPreload(true)
    if (worldsReady) {
      document.getElementById('worlds')?.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'start',
      })
    } else {
      setPendingWorldsScroll(true)
    }
  }, [worldsReady, reducedMotion])

  useEffect(() => {
    if (!worldsReady || !pendingWorldsScroll) return
    setPendingWorldsScroll(false)
    let raf2 = 0
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        document.getElementById('worlds')?.scrollIntoView({
          behavior: reducedMotion ? 'auto' : 'smooth',
          block: 'start',
        })
      })
    })
    return () => {
      window.cancelAnimationFrame(raf1)
      if (raf2) window.cancelAnimationFrame(raf2)
    }
  }, [worldsReady, pendingWorldsScroll, reducedMotion])

  return (
    <div className="landing-page">
      <SpaceBackground />
      <GrainOverlay />
      <CustomCursor />
      <div className="hero-bento">
        <Hero
          worldsReady={worldsReady}
          pendingWorldsScroll={pendingWorldsScroll}
          onPriorityPreload={handlePriorityPreload}
          onExploreWorlds={handleJumpToWorlds}
        />
        {!isCompact && (
          <OrbitMap worldsReady={worldsReady} onJumpToWorlds={handleJumpToWorlds} />
        )}
      </div>
      {isCompact && (
        <CometTrail worldsReady={worldsReady} onJumpToWorlds={handleJumpToWorlds} />
      )}
      <div className="resume-bento">
        <Reveal>
          <AboutSection />
        </Reveal>
        {/* Staged off-screen at real layout dimensions (not display:none, and outside
            Reveal so GSAP never fights staging) until both live snow-globe dioramas
            commit their first painted WebGL frames. */}
        <div
          className={`worlds-flow-shell ${worldsReady ? 'is-ready' : 'is-staging'}`}
          aria-hidden={!worldsReady}
        >
          <WorldHub
            onEnterWorld={onEnterWorld}
            priorityPreload={priorityPreload}
            onAllReady={handleWorldsReady}
          />
        </div>
        <Reveal>
          <ProjectSection />
        </Reveal>
        <Reveal>
          <SkillsSection />
        </Reveal>
        <Reveal>
          <ExperienceSection />
        </Reveal>
        <Reveal>
          <EducationSection />
        </Reveal>
        <Reveal>
          <ContactSection />
        </Reveal>
      </div>
      <Reveal>
        <Footer worldsReady={worldsReady} onJumpToWorlds={handleJumpToWorlds} />
      </Reveal>
    </div>
  )
}
