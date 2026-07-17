import { getSection } from '../../content/sections'
import { SectionBody } from '../SectionBody'

export function ExperienceSection() {
  const section = getSection('experience')
  if (!section) return null

  return (
    <section id="experience" className="landing-section" aria-labelledby="experience-heading">
      <div className="landing-card">
        <h2 id="experience-heading">{section.title}</h2>
        <SectionBody section={section} />
      </div>
    </section>
  )
}
