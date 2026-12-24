import { useEffect, useState } from 'react'
import { getSection, type SectionContent } from '../../../content/sections'
import { useGameStore } from '../../../store/useGameStore'
import { SKY_DISTRICTS, type SectionId } from '../islandLayout'

function DiscoveryBody({ section }: { section: SectionContent }) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  useEffect(() => {
    if (!copiedKey) return
    const t = window.setTimeout(() => setCopiedKey(null), 2000)
    return () => window.clearTimeout(t)
  }, [copiedKey])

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
          <div className="royal-tabs" role="tablist">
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
                <h3>{p.title}</h3>
                <p>{p.description}</p>
                {p.highlights && (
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
            <div className="royal-tabs" role="tablist">
              {timeline.map((e, idx) => (
                <button
                  key={e.title}
                  type="button"
                  role="tab"
                  aria-selected={activeIndex === idx}
                  className={`royal-tab${activeIndex === idx ? ' is-active' : ''}`}
                  onClick={() => setActiveIndex(idx)}
                >
                  {e.title.split(',')[0]}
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
      </div>
    </div>
  )
}

export function SkyForgeDiscoveryModal() {
  const openSectionId = useGameStore((s) => s.openSectionId)
  const visitedIds = useGameStore((s) => s.visitedSectionIds)
  const openPanel = useGameStore((s) => s.openPanel)
  const closePanel = useGameStore((s) => s.closePanel)

  useEffect(() => {
    if (!openSectionId) return
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') closePanel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openSectionId, closePanel])

  const section = openSectionId ? getSection(openSectionId) : undefined
  if (!openSectionId || !section) return null
  const district = SKY_DISTRICTS.find((d) => d.id === (openSectionId as SectionId))

  return (
    <div className="skyforge-modal-backdrop" onClick={closePanel}>
      <section
        className="skyforge-modal"
        style={{ '--sf-accent': district?.accentColor ?? '#ecc165' } as React.CSSProperties}
        role="dialog"
        aria-modal="true"
        aria-label={section.title}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="royal-modal-header">
          <div className="skyforge-modal-eyebrow">
            {district?.landmark ?? 'SKY-CITY LANDMARK'} · Aether Sky-Forge
          </div>
          <div className="royal-modal-title-row">
            <h2>{section.title}</h2>
            <button type="button" className="skyforge-btn" onClick={closePanel}>
              Close <kbd>Esc</kbd>
            </button>
          </div>
        </header>

        <DiscoveryBody key={section.id} section={section} />

        <nav className="royal-modal-rail" aria-label="Jump between landmarks">
          {SKY_DISTRICTS.map((d) => {
            const isCurrent = d.id === openSectionId
            const isVisited = visitedIds.includes(d.id)
            return (
              <button
                key={d.id}
                type="button"
                className={`skyforge-mini-btn${isCurrent ? ' is-active' : ''}`}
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
