import { useEffect, useState } from 'react'
import { getSection, type SectionContent } from '../../../content/sections'
import { useGameStore } from '../../../store/useGameStore'
import { districts, type SectionId } from '../districtLayout'
import { useRoyalStore } from '../royalStore'

function RoyalDiscoveryBody({ section }: { section: SectionContent }) {
  const [activeIndex, setActiveIndex] = useState(() => {
    if (section.id !== 'project') return 0
    const title = useGameStore.getState().focusedProjectTitle
    if (title && section.projects) {
      const idx = section.projects.findIndex((p) => p.title.toLowerCase() === title.toLowerCase())
      if (idx !== -1) return idx
    }
    return useRoyalStore.getState().nearProjectIndex ?? 0
  })
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  useEffect(() => {
    if (!copiedKey) return
    const timer = window.setTimeout(() => setCopiedKey(null), 2000)
    return () => window.clearTimeout(timer)
  }, [copiedKey])

  const copyLink = (key: string, params: { section?: string; project?: string }) => {
    try {
      const url = new URL('/worlds/royal-india', window.location.origin)
      if (params.project) url.searchParams.set('project', params.project)
      else if (params.section) url.searchParams.set('section', params.section)
      void navigator.clipboard?.writeText(url.toString())
      setCopiedKey(key)
    } catch {
      // Ignore clipboard failures
    }
  }

  const projects = section.projects ?? []
  const timeline = section.timeline ?? []
  const tagGroups = section.tagGroups ?? []
  const mailLink = section.links.find((l) => l.href.startsWith('mailto:'))
  const emailAddress = mailLink ? mailLink.href.replace(/^mailto:/, '').split('?')[0] : null

  return (
    <div className="royal-modal-body">
      {section.description && <p className="royal-modal-lead">{section.description}</p>}

      {section.stats && section.stats.length > 0 && (
        <div className="royal-stat-grid">
          {section.stats.map((s) => (
            <div key={s.label} className="royal-stat-tile">
              <strong>{s.value}</strong>
              <span>{s.label}</span>
            </div>
          ))}
        </div>
      )}

      {section.highlights && section.highlights.length > 0 && (
        <ul className="royal-list">
          {section.highlights.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}

      {tagGroups.length > 0 && (
        <div className="royal-skill-grid">
          {tagGroups.map((g) => (
            <div key={g.label} className="royal-skill-card">
              <h3>{g.label}</h3>
              <div className="royal-chip-wrap">
                {g.tags.map((t) => (
                  <span key={t} className="royal-chip">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {projects.length > 0 && (
        <div className="royal-tabbed">
          <div className="royal-tabs" role="tablist" aria-label="Projects">
            {projects.map((p, idx) => (
              <button
                key={p.title}
                type="button"
                role="tab"
                aria-selected={activeIndex === idx}
                className={`royal-tab${activeIndex === idx ? ' is-active' : ''}`}
                onClick={() => setActiveIndex(idx)}
              >
                {p.title}
              </button>
            ))}
          </div>
          {(() => {
            const p = projects[Math.min(activeIndex, projects.length - 1)]
            if (!p) return null
            return (
              <div className="royal-detail-card">
                <div className="royal-detail-head">
                  <h3>{p.title}</h3>
                  <button
                    type="button"
                    className="royal-mini-btn"
                    onClick={() => copyLink(`proj:${p.title}`, { project: p.title })}
                  >
                    {copiedKey === `proj:${p.title}` ? 'Copied ✓' : 'Copy Link'}
                  </button>
                </div>
                <p>{p.description}</p>
                {p.metrics && p.metrics.length > 0 && (
                  <div className="royal-stat-grid royal-project-metrics">
                    {p.metrics.map((m) => (
                      <div key={m.label} className="royal-stat-tile">
                        <strong>{m.value}</strong>
                        <span>{m.label}</span>
                      </div>
                    ))}
                  </div>
                )}
                {p.architecture && p.architecture.length > 0 && (
                  <div className="royal-arch-row royal-project-arch">
                    {p.architecture.map((step) => (
                      <div key={step.stage} className="royal-arch-step">
                        <span className="royal-arch-stage">{step.stage}</span>
                        <span className="royal-arch-detail">{step.detail}</span>
                      </div>
                    ))}
                  </div>
                )}
                {p.highlights && p.highlights.length > 0 && (
                  <ul className="royal-list">
                    {p.highlights.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                )}
                <div className="royal-modal-links">
                  {p.links.map((l) => (
                    <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className="royal-action-link">
                      {l.label} ↗
                    </a>
                  ))}
                </div>
              </div>
            )
          })()}
        </div>
      )}

      {timeline.length > 0 && (
        <div className="royal-tabbed">
          {timeline.length > 1 && (
            <div className="royal-tabs" role="tablist" aria-label="Experience timeline">
              {timeline.map((e, idx) => (
                <button
                  key={e.title}
                  type="button"
                  role="tab"
                  aria-selected={activeIndex === idx}
                  className={`royal-tab${activeIndex === idx ? ' is-active' : ''}`}
                  onClick={() => setActiveIndex(idx)}
                >
                  {e.title.split(',')[0]} · {e.period}
                </button>
              ))}
            </div>
          )}
          {(() => {
            const entry = timeline[Math.min(activeIndex, timeline.length - 1)]
            if (!entry) return null
            return (
              <div className="royal-detail-card">
                <div className="royal-detail-head">
                  <h3>{entry.title}</h3>
                  <span className="royal-period">{entry.period}</span>
                </div>
                {entry.description && <p>{entry.description}</p>}
                {entry.highlights && (
                  <ul className="royal-list">
                    {entry.highlights.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                )}
              </div>
            )
          })()}
        </div>
      )}

      <div className="royal-modal-links">
        {section.links.map((l) => (
          <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className="royal-action-link">
            {l.label} ↗
          </a>
        ))}
        {emailAddress && (
          <button
            type="button"
            className="royal-action-link"
            onClick={() => {
              navigator.clipboard?.writeText(emailAddress).catch(() => {})
              setCopiedKey('email')
            }}
          >
            {copiedKey === 'email' ? 'Copied Email ✓' : 'Copy Email'}
          </button>
        )}
        <button
          type="button"
          className="royal-action-link"
          onClick={() => copyLink(`sec:${section.id}`, { section: section.id })}
        >
          {copiedKey === `sec:${section.id}` ? 'Copied Link ✓' : 'Copy Section Link'}
        </button>
      </div>
    </div>
  )
}

export function RoyalDiscoveryModal() {
  const openSectionId = useGameStore((s) => s.openSectionId)
  const focusedProjectTitle = useGameStore((s) => s.focusedProjectTitle)
  const visitedIds = useGameStore((s) => s.visitedSectionIds)
  const openPanel = useGameStore((s) => s.openPanel)
  const closePanel = useGameStore((s) => s.closePanel)

  useEffect(() => {
    if (!openSectionId) return
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        closePanel()
        return
      }
      if (e.code !== 'ArrowLeft' && e.code !== 'ArrowRight') return
      const idx = districts.findIndex((d) => d.id === openSectionId)
      if (idx === -1) return
      e.preventDefault()
      const next = districts[(idx + (e.code === 'ArrowRight' ? 1 : -1) + districts.length) % districts.length]
      openPanel(next.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openSectionId, openPanel, closePanel])

  const section = openSectionId ? getSection(openSectionId) : undefined
  if (!openSectionId || !section) return null

  const district = districts.find((d) => d.id === (openSectionId as SectionId))

  return (
    <div className="royal-modal-backdrop" onClick={closePanel}>
      <section
        className="royal-modal"
        style={{ '--portal-accent': district?.accentColor ?? '#e0a534' } as React.CSSProperties}
        role="dialog"
        aria-modal="true"
        aria-label={section.title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="royal-modal-accent-bar" />
        <header className="royal-modal-header">
          <div className="royal-modal-eyebrow">
            {district?.landmark ?? 'PALACE PAVILION'} · ROYAL INDIA
          </div>
          <div className="royal-modal-title-row">
            <h2>{section.title}</h2>
            <button type="button" className="royal-modal-close" onClick={closePanel}>
              Return to Palace <kbd>Esc</kbd>
            </button>
          </div>
        </header>

        <RoyalDiscoveryBody key={`${section.id}:${focusedProjectTitle ?? ''}`} section={section} />

        <nav className="royal-modal-rail" aria-label="Jump between palace pavilions">
          {districts.map((d) => {
            const isCurrent = d.id === openSectionId
            const isVisited = visitedIds.includes(d.id)
            return (
              <button
                key={d.id}
                type="button"
                className={`royal-rail-btn${isCurrent ? ' is-current' : ''}${isVisited ? ' is-visited' : ''}`}
                onClick={() => openPanel(d.id)}
              >
                {d.label}
                {isVisited && !isCurrent ? ' ✓' : ''}
              </button>
            )
          })}
        </nav>
      </section>
    </div>
  )
}
