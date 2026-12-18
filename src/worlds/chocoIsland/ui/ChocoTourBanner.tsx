import { useChocoStore } from '../chocoStore'
import { nextChocoTourStep, stopChocoTour } from '../tour'

/** Non-blocking floating HUD banner shown during Bonbon Isle Guided Tour. */
export function ChocoTourBanner() {
  const tourActive = useChocoStore((s) => s.tourActive)
  const stepIndex = useChocoStore((s) => s.tourStepIndex)
  const totalSteps = useChocoStore((s) => s.tourTotalSteps)
  const tourTitle = useChocoStore((s) => s.tourTitle)
  const tourCaption = useChocoStore((s) => s.tourCaption)

  if (!tourActive) return null

  const isLastStep = stepIndex + 1 >= totalSteps

  return (
    <aside className="choco-tour-banner" aria-label="Bonbon Isle Guided Tour">
      <div className="choco-tour-meta">
        <span className="choco-tour-pill">
          <span className="choco-tour-dot" aria-hidden="true" />
          Guided Tour · {stepIndex + 1}/{totalSteps}
        </span>
        {tourTitle && <strong className="choco-tour-title">{tourTitle}</strong>}
      </div>
      {tourCaption && <p className="choco-tour-caption">{tourCaption}</p>}
      <div className="choco-tour-actions">
        <button
          type="button"
          className="choco-tour-btn"
          onClick={() => nextChocoTourStep()}
        >
          {isLastStep ? 'Slide / Finish →' : 'Next Stop →'}
        </button>
        <button
          type="button"
          className="choco-tour-btn is-stop"
          onClick={() => stopChocoTour(true)}
        >
          Stop Tour
        </button>
      </div>
    </aside>
  )
}
