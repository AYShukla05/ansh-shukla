import { getSection } from '../../content/sections'

// Concise executive intro + quick profile links on the landing page; deeper
// bullet breakdowns stay inside the interactive 3D worlds.
export function AboutSection() {
  const section = getSection('about')
  if (!section) return null

  const highlights = (section.highlights ?? []).filter(
    (point) => point.trim().toLowerCase() !== 'open to relocation',
  )

  return (
    <section id="about" className="landing-section" aria-labelledby="about-heading">
      <div className="landing-card landing-card-about">
        <div className="about-header-row">
          <h2 id="about-heading">{section.title}</h2>
          {section.links.length > 0 && (
            <div className="about-links">
              {section.links.map((link) => (
                <a key={link.label} href={link.href} target="_blank" rel="noreferrer">
                  {link.label} ↗
                </a>
              ))}
            </div>
          )}
        </div>
        <p>{section.description}</p>
        {highlights.length > 0 && (
          <ul className="highlight-list about-highlights">
            {highlights.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
