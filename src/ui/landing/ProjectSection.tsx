import { getSection } from '../../content/sections'
import { SectionBody } from '../SectionBody'

export function ProjectSection() {
  const section = getSection('project')
  if (!section) return null

  return (
    <section id="project" className="landing-section" aria-labelledby="project-heading">
      <div className="landing-card">
        <h2 id="project-heading">{section.title}</h2>
        <SectionBody section={section} compactProjects />
      </div>
    </section>
  )
}
