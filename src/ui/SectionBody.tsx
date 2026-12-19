import { useEffect, useState } from 'react'
import type { SectionContent } from '../content/sections'
import { useCompanionStore } from '../store/useCompanionStore'

const COMPACT_HIGHLIGHT_LIMIT = 2

// Shared by ContentPanel (3D) and the landing page sections so they never
// drift out of sync on how the richer fields (stats/tagGroups/timeline)
// render — same content, same rendering rules, in one place.
export function SectionBody({
  section,
  focusedProjectTitle,
  onCopyProjectLink,
  copiedProjectTitle,
  compactProjects = false,
  highlightCoreTags = false,
}: {
  section: SectionContent
  focusedProjectTitle?: string | null
  onCopyProjectLink?: (title: string) => void
  copiedProjectTitle?: string | null
  /** Show top highlights with an expand toggle for fast landing-page scanning. */
  compactProjects?: boolean
  /** Emphasize primary daily stack ahead of secondary tools on landing cards. */
  highlightCoreTags?: boolean
}) {
  const [expandedProjects, setExpandedProjects] = useState<Record<string, boolean>>({})
  const [spotlightTitle, setSpotlightTitle] = useState<string | null>(null)
  const [backendStates, setBackendStates] = useState<
    Record<string, { status: 'awake' | 'sleeping' | 'waking' | 'unknown'; latencyMs: number | null }>
  >({})
  const spotlightProject = useCompanionStore((s) => (compactProjects ? s.spotlightProject : null))

  useEffect(() => {
    if (!compactProjects || !section.projects?.length) return
    const controller = new AbortController()
    fetch('/api/projects/health', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { backends?: Record<string, { status?: string; latencyMs?: number | null }> } | null) => {
        if (!data?.backends) return
        const next: Record<string, { status: 'awake' | 'sleeping' | 'waking' | 'unknown'; latencyMs: number | null }> = {}
        for (const [id, info] of Object.entries(data.backends)) {
          next[id] = {
            status: info.status === 'awake' ? 'awake' : info.status === 'sleeping' ? 'sleeping' : 'unknown',
            latencyMs: typeof info.latencyMs === 'number' ? info.latencyMs : null,
          }
        }
        setBackendStates(next)
      })
      .catch(() => {
        // Ignore transient offline check on initial load
      })
    return () => controller.abort()
  }, [compactProjects, section.projects])

  async function handleWakeBackend(backendId: 'smartkart' | 'loretrace') {
    setBackendStates((prev) => ({
      ...prev,
      [backendId]: { status: 'waking', latencyMs: prev[backendId]?.latencyMs ?? null },
    }))
    try {
      const resp = await fetch('/api/projects/wake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: backendId }),
      })
      const data = (await resp.json().catch(() => null)) as {
        backend?: { status?: string; latencyMs?: number | null }
      } | null
      const st = data?.backend?.status
      setBackendStates((prev) => ({
        ...prev,
        [backendId]: {
          status: st === 'awake' ? 'awake' : 'sleeping',
          latencyMs: typeof data?.backend?.latencyMs === 'number' ? data.backend.latencyMs : null,
        },
      }))
    } catch {
      setBackendStates((prev) => ({
        ...prev,
        [backendId]: { status: 'sleeping', latencyMs: null },
      }))
    }
  }

  useEffect(() => {
    if (!compactProjects || !spotlightProject || !section.projects) return
    const match = section.projects.find((p) => p.title === spotlightProject.title)
    if (!match) return
    setExpandedProjects((prev) => ({ ...prev, [match.title]: true }))
    setSpotlightTitle(match.title)
    const raf = window.requestAnimationFrame(() => {
      const escaped = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(match.title) : match.title.replace(/"/g, '\\"')
      const el = document.querySelector(`.project-entry[data-project-title="${escaped}"]`)
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      el?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' })
    })
    const timer = window.setTimeout(() => {
      setSpotlightTitle((cur) => (cur === match.title ? null : cur))
    }, 2800)
    return () => {
      window.cancelAnimationFrame(raf)
      window.clearTimeout(timer)
    }
  }, [compactProjects, spotlightProject, section.projects])

  const hasCoreTagTiering = Boolean(
    highlightCoreTags &&
      section.tagGroups?.some((group) => group.coreTags && group.coreTags.length > 0),
  )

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
        <>
          {hasCoreTagTiering && (
            <div className="skills-legend" aria-label="Skill tier legend">
              <span className="skills-legend-item">
                <span className="skills-legend-swatch skills-legend-swatch--core" aria-hidden="true" />
                Primary daily stack
              </span>
              <span className="skills-legend-item">
                <span className="skills-legend-swatch" aria-hidden="true" />
                Production &amp; supporting tools
              </span>
            </div>
          )}
          <div className="tag-group-list">
            {section.tagGroups.map((group) => {
              const coreSet = highlightCoreTags && group.coreTags ? new Set(group.coreTags) : null
              return (
                <div key={group.label} className="tag-group">
                  <div className="tag-group-label">{group.label}</div>
                  <div className="tag-row">
                    {group.tags.map((tag) => {
                      const tierClass = coreSet
                        ? coreSet.has(tag)
                          ? ' tag-chip--core'
                          : ' tag-chip--secondary'
                        : ''
                      return (
                        <span key={tag} className={`tag-chip${tierClass}`}>
                          {tag}
                        </span>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </>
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
            const allHighlights = project.highlights ?? []
            const isExpanded = !compactProjects || Boolean(expandedProjects[project.title])
            const visibleHighlights =
              isExpanded || allHighlights.length <= COMPACT_HIGHLIGHT_LIMIT
                ? allHighlights
                : allHighlights.slice(0, COMPACT_HIGHLIGHT_LIMIT)
            const hiddenCount = allHighlights.length - visibleHighlights.length
            const backendId: 'smartkart' | 'loretrace' | null =
              compactProjects && project.title === 'SmartKart'
                ? 'smartkart'
                : compactProjects && project.title === 'LoreTrace'
                  ? 'loretrace'
                  : null
            const backendState = backendId ? backendStates[backendId] : undefined

            return (
              <div
                key={project.title}
                data-project-title={project.title}
                className={`project-entry${isFocused ? ' project-entry--focused' : ''}${spotlightTitle === project.title ? ' is-spotlighted' : ''}`}
              >
                {compactProjects && project.previewImage && (
                  <div className="project-media">
                    <img
                      src={project.previewImage}
                      alt={project.previewAlt ?? `${project.title} preview`}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                )}
                <div className="project-entry-body">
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

                {visibleHighlights.length > 0 && (
                  <ul className="highlight-list">
                    {visibleHighlights.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                )}

                {compactProjects && allHighlights.length > COMPACT_HIGHLIGHT_LIMIT && (
                  <button
                    type="button"
                    className="project-highlights-toggle"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedProjects((prev) => ({
                        ...prev,
                        [project.title]: !prev[project.title],
                      }))
                    }
                  >
                    {isExpanded
                      ? 'Show fewer highlights'
                      : `Show ${hiddenCount} more architectural detail${hiddenCount === 1 ? '' : 's'}`}
                  </button>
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
                  {backendId && (
                    <div className="project-backend-bar" aria-live="polite">
                      <span className="project-backend-status">
                        <span
                          className={`project-backend-dot${backendState?.status === 'awake' ? ' is-awake' : backendState?.status === 'sleeping' ? ' is-sleeping' : ''}`}
                          aria-hidden="true"
                        />
                        {backendState?.status === 'awake'
                          ? `API awake${backendState.latencyMs ? ` (${backendState.latencyMs}ms)` : ''}`
                          : backendState?.status === 'waking'
                            ? 'Waking backend…'
                            : backendState?.status === 'sleeping'
                              ? 'API sleeping (free tier)'
                              : 'Checking API status…'}
                      </span>
                      <button
                        type="button"
                        className="project-wake-btn"
                        disabled={backendState?.status === 'waking'}
                        onClick={() => void handleWakeBackend(backendId)}
                      >
                        {backendState?.status === 'waking'
                          ? 'Pinging…'
                          : backendState?.status === 'awake'
                            ? 'Recheck'
                            : 'Wake API'}
                      </button>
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
