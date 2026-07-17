import { getSection } from '../../content/sections'

// Deliberately not SectionBody — the brief is a couple of scannable
// sentences, not a copy of the full in-world panel (stats/highlights stay
// there so there's a reason to actually enter the world).
export function AboutSection() {
  const section = getSection('about')
  if (!section) return null

  return (
    <section id="about" className="landing-section" aria-labelledby="about-heading">
      <div className="landing-card landing-card-about">
        <h2 id="about-heading">{section.title}</h2>
        <p>{section.description}</p>
      </div>
    </section>
  )
}
