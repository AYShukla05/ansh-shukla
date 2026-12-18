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
import './landing.css'

interface LandingPageProps {
  onEnterWorld: (worldId: string) => void
}

export function LandingPage({ onEnterWorld }: LandingPageProps) {
  // Below the breakpoint, OrbitMap is swapped out for CometTrail entirely —
  // a real conditional mount, not a CSS display:none, so OrbitMap's rAF
  // orbital-motion loop and its two IntersectionObservers actually tear
  // down instead of running hidden. See CometTrail.tsx for why mobile gets
  // its own nav rather than a shrunk copy of the circular widget.
  const isCompact = useIsViewportBelow(COMPACT_LAYOUT_BREAKPOINT)

  return (
    <div className="landing-page">
      <SpaceBackground />
      <GrainOverlay />
      <CustomCursor />
      {/* Hero + OrbitMap share one bento row at the top — Orbit is its own
          tile (top-right), not a column that reserves space down the whole
          page; it docks itself as a small fixed widget once scrolled past
          (see landing.css / OrbitMap.tsx). Below COMPACT_LAYOUT_BREAKPOINT,
          OrbitMap is replaced by CometTrail, a fixed overlay rendered
          outside this row entirely (see below). */}
      <div className="hero-bento">
        <Hero />
        {!isCompact && <OrbitMap />}
      </div>
      {isCompact && <CometTrail />}
      {/* Each resume section gets a deliberate full-width bento row with balanced
          internal multi-column grids on desktop (2x2 skills, 2-col projects,
          2-col experience, compact 2-zone education) instead of forcing
          wildly uneven section heights side-by-side. */}
      <div className="resume-bento">
        <Reveal>
          <AboutSection />
        </Reveal>
        <Reveal>
          <SkillsSection />
        </Reveal>
        <Reveal>
          <ProjectSection />
        </Reveal>
        <Reveal>
          <ExperienceSection />
        </Reveal>
        <Reveal>
          <EducationSection />
        </Reveal>
      </div>
      <Reveal>
        <WorldHub onEnterWorld={onEnterWorld} />
      </Reveal>
      <Reveal>
        <ContactSection />
      </Reveal>
      <Reveal>
        <Footer />
      </Reveal>
    </div>
  )
}
