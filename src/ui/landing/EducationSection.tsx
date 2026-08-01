import { getSection } from '../../content/sections'
import { SectionBody } from '../SectionBody'

export function EducationSection() {
  const section = getSection('education')
  if (!section) return null

  return (
    <section id="education" className="landing-section" aria-labelledby="education-heading">
      <div className="landing-card">
        <h2 id="education-heading">{section.title}</h2>
        <SectionBody section={section} />
      </div>
    </section>
  )
}
