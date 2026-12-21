import { Fragment, useState } from 'react'
import type {
  AiSolutionCardData,
  CompanionCard,
  CompanionSurface,
  ConciergeCardData,
  ProjectCardData,
  RoleFitCardData,
} from '../../store/useCompanionStore'
import { sanitizeHref, sanitizeImageSrc } from './SafeMarkdown'

const RESUME_PATH = '/Ansh-Shukla-Resume.pdf'

const SOURCE_LABELS: Record<string, string> = {
  about: 'About',
  skills: 'Skills',
  experience: 'Experience',
  education: 'Education',
  contact: 'Contact',
  project: 'Projects',
}

function formatSourceLabel(source: string): string {
  if (source.startsWith('project:')) return source.slice('project:'.length)
  return SOURCE_LABELS[source] ?? source
}

export interface CompanionCardHandlers {
  surface: CompanionSurface
  onCite: (citation: string) => void
  onCopyEmail: () => void
  onSpotlightProject: (title: string) => void
  onOpenJd: () => void
  onShowProjects: () => void
  onPrimaryWorldAction: () => void
}

function WhyAnshFitsCard({
  card,
  onCite,
  onCopyEmail,
}: {
  card: RoleFitCardData
  onCite: (citation: string) => void
  onCopyEmail: () => void
}) {
  const [showAll, setShowAll] = useState(false)
  const total = Math.max(card.totalCount, card.coverageCount + card.rampCount, 1)
  const readyPct = Math.round((card.coverageCount / total) * 100)
  const rampPct = Math.round((card.rampCount / total) * 100)
  const visibleReady = showAll ? card.readyDayOne : card.readyDayOne.slice(0, 6)
  const hiddenCount = card.readyDayOne.length - visibleReady.length

  return (
    <article className="pip-card pip-card--fit" aria-label={`Why Ansh fits ${card.roleFocus}`}>
      <div className="pip-card-head">
        <span className="pip-card-kicker">Why Ansh Fits</span>
        <span className="pip-card-stat">
          {card.totalCount > 0
            ? `${card.coverageCount} of ${card.totalCount} ready day one`
            : 'Strong match'}
        </span>
      </div>
      <h3 className="pip-card-title">{card.roleFocus}</h3>
      <p className="pip-card-lead">{card.headline}</p>

      {card.totalCount > 0 && (
        <div className="pip-fit-bar" aria-hidden="true">
          {readyPct > 0 && <span className="pip-fit-bar-ready" style={{ width: `${readyPct}%` }} />}
          {rampPct > 0 && <span className="pip-fit-bar-ramp" style={{ width: `${rampPct}%` }} />}
        </div>
      )}

      {visibleReady.length > 0 && (
        <div className="pip-card-group">
          <div className="pip-card-subhead">Ready day one</div>
          <ul className="pip-fit-list">
            {visibleReady.map((item) => (
              <li key={item.skill} className="pip-fit-row">
                <button
                  type="button"
                  className="pip-fit-link"
                  onClick={() => onCite(item.source)}
                >
                  <span className="pip-fit-skill">{item.skill}</span>
                  <span className="pip-fit-source">{formatSourceLabel(item.source)} ↗</span>
                </button>
              </li>
            ))}
          </ul>
          {hiddenCount > 0 && (
            <button
              type="button"
              className="pip-text-btn"
              onClick={() => setShowAll(true)}
            >
              Show {hiddenCount} more
            </button>
          )}
        </div>
      )}

      {card.fastRampUp.length > 0 && (
        <div className="pip-card-group">
          <div className="pip-card-subhead">Fast ramp-up</div>
          <ul className="pip-fit-ramp">
            {card.fastRampUp.slice(0, 4).map((item) => (
              <li key={item.skill}>
                <strong>{item.skill}</strong> — {item.note}
              </li>
            ))}
          </ul>
        </div>
      )}

      {card.readyDayOne.length === 0 && card.fastRampUp.length === 0 && card.topProofPoints.length > 0 && (
        <ul className="pip-card-list">
          {card.topProofPoints.slice(0, 3).map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      )}

      {card.notYetListed.length > 0 && (
        <p className="pip-fit-footnote">
          Not yet listed on resume: {card.notYetListed.slice(0, 5).join(', ')}
          {card.notYetListed.length > 5 ? ` +${card.notYetListed.length - 5}` : ''}.
        </p>
      )}

      <div className="pip-card-actions">
        <a
          href={RESUME_PATH}
          target="_blank"
          rel="noopener noreferrer"
          className="pip-card-btn pip-card-btn--primary"
        >
          Resume PDF ↗
        </a>
        <button type="button" className="pip-card-btn" onClick={onCopyEmail}>
          Copy Email
        </button>
      </div>
    </article>
  )
}

function ProjectShowcaseCard({
  card,
  onSpotlightProject,
}: {
  card: ProjectCardData
  onSpotlightProject: (title: string) => void
}) {
  const safeImg = sanitizeImageSrc(card.previewImage)
  const safeUrl = card.liveUrl ? sanitizeHref(card.liveUrl) : null

  return (
    <article className="pip-card pip-card--project" aria-label={`Project highlight: ${card.title}`}>
      {safeImg && (
        <div className="pip-proj-media">
          <img
            src={safeImg}
            alt={card.previewAlt || `${card.title} preview`}
            className="pip-proj-img"
            loading="lazy"
            decoding="async"
          />
        </div>
      )}
      <div className="pip-proj-body">
        <h3 className="pip-card-title">{card.title}</h3>
        <p className="pip-card-lead">{card.outcome}</p>
        {card.metrics.length > 0 && (
          <p className="pip-proj-metrics">
            {card.metrics.slice(0, 3).map((m, i) => (
              <Fragment key={`${m.value}-${m.label}`}>
                {i > 0 && <span className="pip-sep" aria-hidden="true"> &middot; </span>}
                <span>
                  <strong>{m.value}</strong> {m.label}
                </span>
              </Fragment>
            ))}
          </p>
        )}
        {card.stack.length > 0 && (
          <p className="pip-proj-stack">{card.stack.join(' · ')}</p>
        )}
        <div className="pip-card-actions">
          <button
            type="button"
            className="pip-card-btn pip-card-btn--primary"
            onClick={() => onSpotlightProject(card.title)}
          >
            Spotlight
          </button>
          {safeUrl && (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="pip-card-btn"
            >
              {card.liveLabel || 'Live site'} ↗
            </a>
          )}
        </div>
      </div>
    </article>
  )
}

function AiSolutionCard({
  card,
  onCopyEmail,
  onSpotlightProject,
}: {
  card: AiSolutionCardData
  onCopyEmail: () => void
  onSpotlightProject: (title: string) => void
}) {
  return (
    <article className="pip-card pip-card--solution" aria-label={`How Ansh can help: ${card.goalTitle}`}>
      <div className="pip-card-head">
        <span className="pip-card-kicker">How Ansh Can Help</span>
      </div>
      <h3 className="pip-card-title">{card.goalTitle}</h3>
      <p className="pip-card-lead">{card.headline}</p>

      {card.outcomes.length > 0 && (
        <ul className="pip-card-list">
          {card.outcomes.slice(0, 3).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}

      {card.provenBlocks.length > 0 && (
        <p className="pip-proj-stack">
          <span className="pip-card-inline-label">Proven:</span> {card.provenBlocks.join(' · ')}
        </p>
      )}

      {card.referenceSummary && <p className="pip-fit-footnote">{card.referenceSummary}</p>}

      {card.kickoffQuestions.length > 0 && (
        <div className="pip-card-group">
          <div className="pip-card-subhead">Good starting questions</div>
          <ul className="pip-card-list pip-card-list--quiet">
            {card.kickoffQuestions.slice(0, 2).map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="pip-card-actions">
        <button
          type="button"
          className="pip-card-btn pip-card-btn--primary"
          onClick={onCopyEmail}
        >
          Copy Email
        </button>
        {card.referenceProject && (
          <button
            type="button"
            className="pip-card-btn"
            onClick={() => onSpotlightProject(card.referenceProject)}
          >
            See {card.referenceProject}
          </button>
        )}
      </div>
    </article>
  )
}

function ConciergeCard({
  card,
  surface,
  onOpenJd,
  onCopyEmail,
  onShowProjects,
  onPrimaryWorldAction,
}: {
  card: ConciergeCardData
  surface: CompanionSurface
  onOpenJd: () => void
  onCopyEmail: () => void
  onShowProjects: () => void
  onPrimaryWorldAction: () => void
}) {
  return (
    <article className="pip-card pip-card--concierge" aria-label={card.title}>
      <div className="pip-card-head">
        <span className="pip-card-kicker">Direct Concierge</span>
      </div>
      <h3 className="pip-card-title">{card.title}</h3>
      <p className="pip-card-lead">{card.body}</p>
      <div className="pip-card-actions pip-card-actions--wrap">
        <button
          type="button"
          className="pip-card-btn pip-card-btn--primary"
          onClick={onOpenJd}
        >
          Check JD Fit
        </button>
        <a
          href={RESUME_PATH}
          target="_blank"
          rel="noopener noreferrer"
          className="pip-card-btn"
        >
          Resume PDF ↗
        </a>
        <button type="button" className="pip-card-btn" onClick={onCopyEmail}>
          Copy Email
        </button>
        <button type="button" className="pip-card-btn" onClick={onShowProjects}>
          Top Projects
        </button>
        <button type="button" className="pip-card-btn" onClick={onPrimaryWorldAction}>
          {surface === 'landing' ? 'Explore 3D Worlds' : 'Start Guided Tour'}
        </button>
      </div>
    </article>
  )
}

export function CompanionCardView({
  card,
  handlers,
}: {
  card: CompanionCard
  handlers: CompanionCardHandlers
}) {
  if (card.kind === 'role_fit') {
    return (
      <WhyAnshFitsCard
        card={card}
        onCite={handlers.onCite}
        onCopyEmail={handlers.onCopyEmail}
      />
    )
  }
  if (card.kind === 'project') {
    return (
      <ProjectShowcaseCard
        card={card}
        onSpotlightProject={handlers.onSpotlightProject}
      />
    )
  }
  if (card.kind === 'ai_solution') {
    return (
      <AiSolutionCard
        card={card}
        onCopyEmail={handlers.onCopyEmail}
        onSpotlightProject={handlers.onSpotlightProject}
      />
    )
  }
  return (
    <ConciergeCard
      card={card}
      surface={handlers.surface}
      onOpenJd={handlers.onOpenJd}
      onCopyEmail={handlers.onCopyEmail}
      onShowProjects={handlers.onShowProjects}
      onPrimaryWorldAction={handlers.onPrimaryWorldAction}
    />
  )
}
