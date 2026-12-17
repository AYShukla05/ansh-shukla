import type { SectionContent } from '../content/sections'

// Shared by ContentPanel (3D) and the landing page sections so they never
// drift out of sync on how the richer fields (stats/tagGroups/timeline)
// render — same content, same rendering rules, in one place.
export function SectionBody({
  section,
  focusedProjectTitle,
  onCopyProjectLink,
  copiedProjectTitle,
}: {
  section: SectionContent
  focusedProjectTitle?: string | null
  onCopyProjectLink?: (title: string) => void
  copiedProjectTitle?: string | null
}) {
  return (
    <>
      {section.description && <p>{section.description}</p>}

      {section.highlights && section.highlights.length > 0 && (
        <ul className="highlight-list">
          {section.highlights.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      )}

      {section.stats && section.stats.length > 0 && (
        <div className="stat-grid">
          {section.stats.map((stat) => (
            <div key={stat.label} className="stat-tile">
              <div className="stat-value">{stat.value}</div>
              <div className="stat-label">{stat.label}</div>
            </div>
          ))}
        </div>
      )}

      {section.tagGroups && section.tagGroups.length > 0 ? (
        <div className="tag-group-list">
          {section.tagGroups.map((group) => (
            <div key={group.label} className="tag-group">
              <div className="tag-group-label">{group.label}</div>
              <div className="tag-row">
                {group.tags.map((tag) => (
                  <span key={tag} className="tag-chip">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        section.tags.length > 0 && (
          <div className="tag-row">
            {section.tags.map((tag) => (
              <span key={tag} className="tag-chip">
                {tag}
              </span>
            ))}
          </div>
        )
      )}

      {section.projects && section.projects.length > 0 && (
        <div className="project-list">
          {section.projects.map((project) => {
            const isFocused = focusedProjectTitle === project.title
            const isCopied = copiedProjectTitle === project.title
            return (
              <div
                key={project.title}
                data-project-title={project.title}
                className={isFocused ? 'project-entry project-entry--focused' : 'project-entry'}
              >
                <div className="project-title-row">
                  <h3 className="project-title">{project.title}</h3>
                  {onCopyProjectLink && (
                    <button
                      type="button"
                      className="choco-copy-link-btn choco-copy-link-btn--sm"
                      onClick={() => onCopyProjectLink(project.title)}
                    >
                      {isCopied ? 'Copied!' : 'Copy Link'}
                    </button>
                  )}
                </div>
                <p>{project.description}</p>

                {project.metrics && project.metrics.length > 0 && (
                  <div className="project-metrics" aria-label={`${project.title} key metrics`}>
                    {project.metrics.map((metric) => (
                      <div key={metric.label} className="project-metric-tile">
                        <span className="project-metric-value">{metric.value}</span>
                        <span className="project-metric-label">{metric.label}</span>
                      </div>
                    ))}
                  </div>
                )}

                {project.architecture && project.architecture.length > 0 && (
                  <div className="project-arch" aria-label={`${project.title} architecture flow`}>
                    {project.architecture.map((step, idx) => (
                      <div key={step.stage} className="project-arch-step">
                        {idx > 0 && (
                          <span className="project-arch-arrow" aria-hidden="true">
                            &rarr;
                          </span>
                        )}
                        <div className="project-arch-node">
                          <span className="project-arch-stage">{step.stage}</span>
                          <span className="project-arch-detail">{step.detail}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {project.highlights && project.highlights.length > 0 && (
                  <ul className="highlight-list">
                    {project.highlights.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                )}
                {project.tags.length > 0 && (
                  <div className="tag-row">
                    {project.tags.map((tag) => (
                      <span key={tag} className="tag-chip">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
                {project.links.length > 0 && (
                  <div className="link-row">
                    {project.links.map((link) => (
                      <a key={link.label} href={link.href} target="_blank" rel="noreferrer">
                        {link.label}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {section.timeline && section.timeline.length > 0 && (
        <div className="timeline">
          {section.timeline.map((entry) => (
            <div key={entry.title} className="timeline-entry">
              <div className="timeline-period">{entry.period}</div>
              <div className="timeline-title">{entry.title}</div>
              <p className="timeline-description">{entry.description}</p>
              {entry.highlights && entry.highlights.length > 0 && (
                <ul className="highlight-list">
                  {entry.highlights.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}

      {section.links.length > 0 && (
        <div className="link-row">
          {section.links.map((link) => (
            <a key={link.label} href={link.href} target="_blank" rel="noreferrer">
              {link.label}
            </a>
          ))}
        </div>
      )}
    </>
  )
}
