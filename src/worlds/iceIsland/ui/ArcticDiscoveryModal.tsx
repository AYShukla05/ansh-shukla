import { useEffect, useState } from 'react'
import { useGameStore } from '../../../store/useGameStore'
import { getSection, type SectionContent } from '../../../content/sections'
import { districts, type SectionId } from '../districtLayout'
import { LANDMARK_META } from '../LandmarkBeacons'
import { useIceShowcaseStore } from '../iceShowcaseState'

const STATION_META: Record<
  SectionId,
  {
    code: string
    coords: string
    landmark: string
    roleLabel: string
  }
> = {
  about: {
    code: '01',
    coords: '77°51′S · 166°40′E',
    landmark: 'Hearthfire Igloo Village',
    roleLabel: 'About Me',
  },
  skills: {
    code: '02',
    coords: '77°49′S · 166°12′E',
    landmark: 'Aurora Prism Observatory',
    roleLabel: 'Skills & Stack',
  },
  project: {
    code: '03',
    coords: '77°54′S · 166°55′E',
    landmark: 'Glacier Monolith Gallery',
    roleLabel: 'Projects',
  },
  experience: {
    code: '04',
    coords: '77°44′S · 167°08′E',
    landmark: 'Alpine Timber Chalet',
    roleLabel: 'Experience',
  },
  education: {
    code: '05',
    coords: '77°46′S · 167°28′E',
    landmark: 'Boreal Stone Circle',
    roleLabel: 'Education & Honors',
  },
  contact: {
    code: '06',
    coords: '77°45′S · 166°26′E',
    landmark: 'Polar Radio Outpost',
    roleLabel: 'Contact Beacon',
  },
}

function DiscoveryBody({ section }: { section: SectionContent }) {
  const [activeIndex, setActiveIndex] = useState(() => {
    if (section.id !== 'project') return 0
    const title = useGameStore.getState().focusedProjectTitle
    if (title && section.projects) {
      const idx = section.projects.findIndex((p) => p.title.toLowerCase() === title.toLowerCase())
      if (idx !== -1) return idx
    }
    return useIceShowcaseStore.getState().focusedProjectIndex
  })
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const liveWeather = useIceShowcaseStore((s) => s.liveWeather)

  useEffect(() => {
    if (!copiedKey) return
    const timer = window.setTimeout(() => setCopiedKey(null), 2000)
    return () => window.clearTimeout(timer)
  }, [copiedKey])

  const copyAuroraLink = (key: string, params: { section?: string; project?: string }) => {
    try {
      const url = new URL('/worlds/ice-island', window.location.origin)
      if (params.project) url.searchParams.set('project', params.project)
      else if (params.section) url.searchParams.set('section', params.section)
      void navigator.clipboard?.writeText(url.toString())
      setCopiedKey(key)
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  }

  const timeline = section.timeline ?? []
  const projects = section.projects ?? []
  const tagGroups = section.tagGroups ?? []
  const mailLink = section.links.find((l) => l.href.startsWith('mailto:'))
  const emailAddress = mailLink ? mailLink.href.replace(/^mailto:/, '').split('?')[0] : null

  return (
    <div className="ice-discovery-body">
      {section.description && <p className="ice-discovery-lead">{section.description}</p>}

      {section.id === 'contact' && liveWeather && (
        <div className="ice-stat-strip">
          <div className="ice-stat-card">
            <div className="ice-stat-value">{liveWeather.tempC.toFixed(1)}°C</div>
            <div className="ice-stat-label">Southern Alps Temp</div>
          </div>
          <div className="ice-stat-card">
            <div className="ice-stat-value">{Math.round(liveWeather.windKmh)} km/h</div>
            <div className="ice-stat-label">Ridge Wind (Live)</div>
          </div>
          <div className="ice-stat-card">
            <div className="ice-stat-value">{liveWeather.condition}</div>
            <div className="ice-stat-label">Aoraki Weather</div>
          </div>
        </div>
      )}

      {section.stats && section.stats.length > 0 && (
        <div className="ice-stat-strip">
          {section.stats.map((stat) => (
            <div key={stat.label} className="ice-stat-card">
              <div className="ice-stat-value">{stat.value}</div>
              <div className="ice-stat-label">{stat.label}</div>
            </div>
          ))}
        </div>
      )}

      {section.highlights && section.highlights.length > 0 && (
        <ul className="ice-bullet-list">
          {section.highlights.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}

      {tagGroups.length > 0 && (
        <div className="ice-constellation-grid">
          {tagGroups.map((group) => (
            <div key={group.label} className="ice-constellation-card">
              <div className="ice-constellation-title">{group.label}</div>
              <div className="ice-chip-wrap">
                {group.tags.map((tag) => (
                  <span key={tag} className="ice-chip">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {projects.length > 0 && (
        <div className="ice-tabbed-block">
          {projects.length > 1 && (
            <div className="ice-subtabs" role="tablist" aria-label="Projects">
              {projects.map((p, idx) => (
                <button
                  key={p.title}
                  type="button"
                  role="tab"
                  aria-selected={activeIndex === idx}
                  className={`ice-subtab${activeIndex === idx ? ' is-active' : ''}`}
                  onClick={() => setActiveIndex(idx)}
                >
                  {p.title.split('—')[0].split('-')[0].trim()}
                </button>
              ))}
            </div>
          )}
          {(() => {
            const p = projects[Math.min(activeIndex, projects.length - 1)]
            if (!p) return null
            return (
              <div className="ice-detail-card">
                <div className="ice-detail-head">
                  <h3>{p.title}</h3>
                  <div className="ice-inline-links">
                    <button
                      type="button"
                      className={`ice-copy-link-btn${copiedKey === `project::${p.title}` ? ' is-copied' : ''}`}
                      onClick={() => copyAuroraLink(`project::${p.title}`, { project: p.title })}
                    >
                      {copiedKey === `project::${p.title}` ? 'Copied Link ✓' : 'Copy Link'}
                    </button>
                    {p.links.map((link) => (
                      <a key={link.label} href={link.href} target="_blank" rel="noreferrer">
                        {link.label} ↗
                      </a>
                    ))}
                  </div>
                </div>
                <p className="ice-detail-desc">{p.description}</p>
                {p.metrics && p.metrics.length > 0 && (
                  <div className="ice-project-metrics" aria-label={`${p.title} key metrics`}>
                    {p.metrics.map((metric) => (
                      <div key={metric.label} className="ice-project-metric-tile">
                        <span className="ice-project-metric-value">{metric.value}</span>
                        <span className="ice-project-metric-label">{metric.label}</span>
                      </div>
                    ))}
                  </div>
                )}
                {p.architecture && p.architecture.length > 0 && (
                  <div className="ice-project-arch" aria-label={`${p.title} architecture flow`}>
                    {p.architecture.map((step, idx) => (
                      <div key={step.stage} className="ice-project-arch-step">
                        {idx > 0 && (
                          <span className="ice-project-arch-arrow" aria-hidden="true">
                            &rarr;
                          </span>
                        )}
                        <div className="ice-project-arch-node">
                          <span className="ice-project-arch-stage">{step.stage}</span>
                          <span className="ice-project-arch-detail">{step.detail}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {p.highlights && p.highlights.length > 0 && (
                  <ul className="ice-bullet-list">
                    {p.highlights.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                )}
                {p.tags.length > 0 && (
                  <div className="ice-chip-wrap">
                    {p.tags.map((tag) => (
                      <span key={tag} className="ice-chip">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )
          })()}
        </div>
      )}

      {timeline.length > 0 && (
        <div className="ice-tabbed-block">
          {timeline.length > 1 && (
            <div className="ice-subtabs" role="tablist" aria-label="Roles">
              {timeline.map((entry, idx) => (
                <button
                  key={entry.title}
                  type="button"
                  role="tab"
                  aria-selected={activeIndex === idx}
                  className={`ice-subtab${activeIndex === idx ? ' is-active' : ''}`}
                  onClick={() => setActiveIndex(idx)}
                >
                  <span>{entry.title.split(',')[0]}</span>
                  <small>{entry.period}</small>
                </button>
              ))}
            </div>
          )}
          {(() => {
            const entry = timeline[Math.min(activeIndex, timeline.length - 1)]
            if (!entry) return null
            return (
              <div className="ice-detail-card">
                <div className="ice-detail-head">
                  <h3>{entry.title}</h3>
                  <span className="ice-period-tag">{entry.period}</span>
                </div>
                {entry.description && <p className="ice-detail-desc">{entry.description}</p>}
                {entry.highlights && entry.highlights.length > 0 && (
                  <ul className="ice-bullet-list">
                    {entry.highlights.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                )}
              </div>
            )
          })()}
        </div>
      )}

      {section.tags.length > 0 && (
        <div className="ice-chip-wrap">
          {section.tags.map((tag) => (
            <span key={tag} className="ice-chip">
              {tag}
            </span>
          ))}
        </div>
      )}

      <div className="ice-action-links">
        {section.links.map((link) => (
          <a key={link.label} href={link.href} target="_blank" rel="noreferrer" className="ice-action-link">
            {link.label}
            <span aria-hidden="true">↗</span>
          </a>
        ))}
        {emailAddress && (
          <button
            type="button"
            className={`ice-action-link ice-copy-btn${copiedKey === 'email' ? ' is-copied' : ''}`}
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
          className={`ice-action-link ice-copy-btn${copiedKey === `section::${section.id}` ? ' is-copied' : ''}`}
          onClick={() => copyAuroraLink(`section::${section.id}`, { section: section.id })}
        >
          {copiedKey === `section::${section.id}` ? 'Copied Section Link ✓' : 'Copy Section Link'}
        </button>
      </div>
    </div>
  )
}

export function ArcticDiscoveryModal() {
  const openSectionId = useGameStore((s) => s.openSectionId)
  const focusedProjectTitle = useGameStore((s) => s.focusedProjectTitle)
  const visitedIds = useGameStore((s) => s.visitedSectionIds)
  const openPanel = useGameStore((s) => s.openPanel)
  const closePanel = useGameStore((s) => s.closePanel)

  useEffect(() => {
    if (!openSectionId) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.code !== 'ArrowLeft' && e.code !== 'ArrowRight') return
      const idx = districts.findIndex((d) => d.id === openSectionId)
      if (idx === -1) return
      e.preventDefault()
      const delta = e.code === 'ArrowRight' ? 1 : -1
      const next = districts[(idx + delta + districts.length) % districts.length]
      openPanel(next.id)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [openSectionId, openPanel])

  const section = openSectionId ? getSection(openSectionId) : undefined
  if (!openSectionId || !section) return null

  const id = openSectionId as SectionId
  const meta = STATION_META[id]
  const accent = LANDMARK_META[id]?.color ?? '#34f5c5'

  return (
    <div className="ice-discovery-backdrop" onClick={closePanel}>
      <section
        className="ice-discovery-lens"
        style={{ '--lens-accent': accent } as React.CSSProperties}
        role="dialog"
        aria-modal="true"
        aria-label={section.title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ice-discovery-glowline" />

        <header className="ice-discovery-header">
          <div className="ice-discovery-eyebrow">
            <span className="ice-discovery-code">STATION {meta?.code ?? '00'}</span>
            <span className="ice-discovery-sep">·</span>
            <span>{meta?.landmark ?? section.title}</span>
            <span className="ice-discovery-sep">·</span>
            <span className="ice-discovery-coords">{meta?.coords}</span>
          </div>

          <div className="ice-discovery-title-row">
            <div>
              <h2>{section.title}</h2>
            </div>
            <button type="button" className="ice-discovery-close" onClick={closePanel}>
              Return to Island <kbd>Esc</kbd>
            </button>
          </div>
        </header>

        <DiscoveryBody key={`${section.id}:${focusedProjectTitle ?? ''}`} section={section} />

        <nav className="ice-compass-rail" aria-label="Jump between polar landmarks">
          {districts.map((d) => {
            const dMeta = STATION_META[d.id]
            const dAccent = LANDMARK_META[d.id].color
            const isCurrent = d.id === openSectionId
            const isVisited = visitedIds.includes(d.id)
            return (
              <button
                key={d.id}
                type="button"
                className={`ice-rail-btn${isCurrent ? ' is-current' : ''}${isVisited ? ' is-visited' : ''}`}
                style={{ '--rail-accent': dAccent } as React.CSSProperties}
                onClick={() => openPanel(d.id)}
              >
                <span className="ice-rail-dot" />
                <span className="ice-rail-label">{dMeta.roleLabel}</span>
                {isVisited && !isCurrent && <span className="ice-rail-check">✓</span>}
              </button>
            )
          })}
        </nav>
      </section>
    </div>
  )
}
