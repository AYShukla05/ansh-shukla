import { getSection } from '../../content/sections'
import { SectionBody } from '../SectionBody'

export function SkillsSection() {
  const section = getSection('skills')
  if (!section) return null

  return (
    <section id="skills" className="landing-section" aria-labelledby="skills-heading">
      <div className="landing-card">
        <h2 id="skills-heading">{section.title}</h2>
        <SectionBody section={section} highlightCoreTags />
      </div>
    </section>
  )
}
