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
import { siteMeta } from '../../content/sections'
import './landing.css'

const NAV_LINKS = [
  { id: 'about', label: 'About' },
  { id: 'worlds', label: 'Worlds' },
  { id: 'project', label: 'Projects' },
  { id: 'skills', label: 'Skills' },
  { id: 'experience', label: 'Experience' },
  { id: 'contact', label: 'Contact' },
] as const

interface LandingPageProps {
  onEnterWorld: (worldId: string) => void
}

export function LandingPage({ onEnterWorld }: LandingPageProps) {
  const isCompact = useIsViewportBelow(COMPACT_LAYOUT_BREAKPOINT)
  const reducedMotion = usePrefersReducedMotion()
  const initialWantsWorlds = typeof window !== 'undefined' && window.location.hash === '#worlds'
  const [priorityPreload, setPriorityPreload] = useState(initialWantsWorlds)
  const [activeSection, setActiveSection] = useState<string>('about')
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
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id)
          }
        }
      },
      { rootMargin: '-30% 0px -55% 0px', threshold: 0 },
    )
    NAV_LINKS.forEach(({ id }) => {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [])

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
      <header className="site-nav">
        <div className="site-nav-inner">
          <a
            href="#top"
            className="site-nav-brand"
            onClick={(e) => {
              e.preventDefault()
              window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' })
            }}
          >
            {siteMeta.name}
          </a>
          <nav className="site-nav-links" aria-label="Primary navigation">
            {NAV_LINKS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className={`site-nav-link${activeSection === item.id ? ' is-active' : ''}${
                  item.id === 'skills' || item.id === 'experience' ? ' site-nav-link--desktop' : ''
                }`}
                onClick={(e) => {
                  e.preventDefault()
                  if (item.id === 'worlds') {
                    handleJumpToWorlds()
                    return
                  }
                  document.getElementById(item.id)?.scrollIntoView({
                    behavior: reducedMotion ? 'auto' : 'smooth',
                    block: 'start',
                  })
                }}
              >
                {item.label}
              </a>
            ))}
          </nav>
          <a
            className="site-nav-resume"
            href={siteMeta.resumePath}
            target="_blank"
            rel="noreferrer"
          >
            Resume ↗
          </a>
        </div>
      </header>
      <div id="top" className="hero-bento">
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
        <Reveal immediate>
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
