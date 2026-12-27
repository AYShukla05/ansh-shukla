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
import { BuildNotesSection } from './BuildNotesSection'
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
  const [priorityPreload, setPriorityPreload] = useState(initialWantsWorlds)
  const worldsReady = true

  const handlePriorityPreload = useCallback(() => {
    setPriorityPreload(true)
  }, [])

  const handleJumpToWorlds = useCallback(() => {
    setPriorityPreload(true)
    document.getElementById('worlds')?.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'start',
    })
  }, [reducedMotion])

  useEffect(() => {
    if (!initialWantsWorlds) return
    const raf = window.requestAnimationFrame(() => {
      document.getElementById('worlds')?.scrollIntoView({
        behavior: 'auto',
        block: 'start',
      })
    })
    return () => window.cancelAnimationFrame(raf)
  }, [initialWantsWorlds])

  useEffect(() => {
    const onJumpWorlds = () => handleJumpToWorlds()
    window.addEventListener('pip:jump-worlds', onJumpWorlds)
    return () => window.removeEventListener('pip:jump-worlds', onJumpWorlds)
  }, [handleJumpToWorlds])

  return (
    <div className="landing-page">
      <SpaceBackground />
      <GrainOverlay />
      <CustomCursor />
      <div className="hero-bento">
        <Hero
          worldsReady={worldsReady}
          pendingWorldsScroll={false}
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
        <div className="worlds-flow-shell is-ready">
          <WorldHub
            onEnterWorld={onEnterWorld}
            priorityPreload={priorityPreload}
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
        <Reveal>
          <BuildNotesSection />
        </Reveal>
      </div>
      <Reveal>
        <Footer worldsReady={worldsReady} onJumpToWorlds={handleJumpToWorlds} />
      </Reveal>
    </div>
  )
}
