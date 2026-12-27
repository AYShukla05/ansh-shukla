import { portfolioBuildNote } from '../../content/projects'

export function BuildNotesSection() {
  return (
    <section id="build-notes" className="landing-section build-notes-section" aria-labelledby="build-notes-heading">
      <div className="landing-card build-notes-card">
        <div className="build-notes-header">
          <div>
            <p className="build-notes-eyebrow">{portfolioBuildNote.eyebrow}</p>
            <h2 id="build-notes-heading">{portfolioBuildNote.title}</h2>
          </div>
          <a
            className="build-notes-source-link"
            href={portfolioBuildNote.sourceUrl}
            target="_blank"
            rel="noreferrer"
          >
            {portfolioBuildNote.sourceLabel}
          </a>
        </div>
        <p className="build-notes-description">{portfolioBuildNote.description}</p>
        <div className="build-notes-metrics">
          {portfolioBuildNote.metrics.map((m) => (
            <div key={m.label} className="build-notes-metric">
              <strong>{m.value}</strong>
              <span>{m.label}</span>
            </div>
          ))}
        </div>
        <ul className="build-notes-highlights">
          {portfolioBuildNote.highlights.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <div className="build-notes-tags" aria-label="Architecture technologies">
          {portfolioBuildNote.tags.map((tag) => (
            <span key={tag} className="build-notes-tag">
              {tag}
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}
