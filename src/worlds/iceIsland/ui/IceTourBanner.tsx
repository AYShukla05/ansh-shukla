import { useIceShowcaseStore } from '../iceShowcaseState'
import { nextIceTourStep, stopIceTour } from '../tour'

/** Non-blocking floating HUD banner shown during Aurora Isle Guided Tour. */
export function IceTourBanner() {
  const tourActive = useIceShowcaseStore((s) => s.tourActive)
  const stepIndex = useIceShowcaseStore((s) => s.tourStepIndex)
  const totalSteps = useIceShowcaseStore((s) => s.tourTotalSteps)
  const tourTitle = useIceShowcaseStore((s) => s.tourTitle)
  const tourCaption = useIceShowcaseStore((s) => s.tourCaption)

  if (!tourActive) return null

  const isLastStep = stepIndex + 1 >= totalSteps

  return (
    <aside className="ice-tour-banner" aria-label="Aurora Isle Guided Tour">
      <div className="ice-tour-meta">
        <span className="ice-tour-pill">
          <span className="ice-tour-dot" aria-hidden="true" />
          Guided Tour · {stepIndex + 1}/{totalSteps}
        </span>
        {tourTitle && <strong className="ice-tour-title">{tourTitle}</strong>}
      </div>
      {tourCaption && <p className="ice-tour-caption">{tourCaption}</p>}
      <div className="ice-tour-actions">
        <button
          type="button"
          className="ice-tour-btn"
          onClick={() => nextIceTourStep()}
        >
          {isLastStep ? 'Chute / Finish →' : 'Next Stop →'}
        </button>
        <button
          type="button"
          className="ice-tour-btn is-stop"
          onClick={() => stopIceTour(true)}
        >
          Stop Tour
        </button>
      </div>
    </aside>
  )
}
