import { useRoyalStore } from '../royalStore'
import { nextRoyalTourStep, stopRoyalTour } from '../tour'

/** Non-blocking banner shown during Royal India's grounded 6-stop elephant procession. */
export function RoyalTourBanner() {
  const tourActive = useRoyalStore((s) => s.tourActive)
  const stepIndex = useRoyalStore((s) => s.tourStepIndex)
  const totalSteps = useRoyalStore((s) => s.tourTotalSteps)
  const tourTitle = useRoyalStore((s) => s.tourTitle)
  const tourCaption = useRoyalStore((s) => s.tourCaption)

  if (!tourActive) return null

  const isLastStep = stepIndex + 1 >= totalSteps

  return (
    <aside className="royal-tour-banner" aria-label="Royal India Guided Tour">
      <div className="royal-tour-meta">
        <span className="royal-tour-count">
          Procession · {stepIndex + 1}/{totalSteps}
        </span>
        {tourTitle && <strong className="royal-tour-title">{tourTitle}</strong>}
      </div>
      {tourCaption && <p className="royal-tour-caption">{tourCaption}</p>}
      <div className="royal-tour-actions">
        <button type="button" className="royal-tour-btn" onClick={() => nextRoyalTourStep()}>
          {isLastStep ? 'Finish Tour →' : 'Next Stop →'}
        </button>
        <a
          href="/Ansh-Shukla-Resume.pdf"
          target="_blank"
          rel="noreferrer"
          className="royal-tour-btn is-resume"
        >
          Resume PDF
        </a>
        <button type="button" className="royal-tour-btn is-stop" onClick={() => stopRoyalTour(true)}>
          Stop Tour
        </button>
      </div>
    </aside>
  )
}
