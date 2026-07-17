import { Hero } from './Hero'
import { OrbitMap } from './OrbitMap'
import { AboutSection } from './AboutSection'
import { SkillsSection } from './SkillsSection'
import { ProjectSection } from './ProjectSection'
import { ExperienceSection } from './ExperienceSection'
import { ContactSection } from './ContactSection'
import { Footer } from './Footer'
import { SpaceBackground } from './SpaceBackground'
import './landing.css'

export function LandingPage() {
  return (
    <div className="landing-page">
      <SpaceBackground />
      <div className="hero-bento">
        <Hero />
        <OrbitMap />
      </div>
      <div className="resume-bento">
        <AboutSection />
        <div className="resume-bento-trio">
          <SkillsSection />
          <ProjectSection />
          <ExperienceSection />
        </div>
      </div>
      <ContactSection />
      <Footer />
    </div>
  )
}
