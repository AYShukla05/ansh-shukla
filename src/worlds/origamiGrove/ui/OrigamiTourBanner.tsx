import { useOrigamiStore } from '../origamiStore'
import { origamiTourStops, nextOrigamiTourStop, prevOrigamiTourStop, stopOrigamiTour } from '../tour'
import { useGameStore } from '../../../store/useGameStore'

export function OrigamiTourBanner() {
  const tourActive = useOrigamiStore((s) => s.tourActive)
  const tourIndex = useOrigamiStore((s) => s.tourIndex)
  const tourLabel = useOrigamiStore((s) => s.tourLabel)

  if (!tourActive) return null
  const current = origamiTourStops[tourIndex]

  return (
    <div className="orig-tour-banner" role="region" aria-label="Guided tour controls">
      <span className="orig-tour-step">
        {tourIndex + 1}/{origamiTourStops.length}
      </span>
      <span className="orig-tour-label">{tourLabel ?? current?.label}</span>
      <button type="button" className="orig-btn" onClick={prevOrigamiTourStop}>
        Prev
      </button>
      {current?.openSection && (
        <button
          type="button"
          className="orig-btn is-active"
          onClick={() => useGameStore.getState().openPanel(current.openSection!)}
        >
          Read
        </button>
      )}
      <button type="button" className="orig-btn" onClick={nextOrigamiTourStop}>
        Next
      </button>
      <button type="button" className="orig-btn" onClick={() => stopOrigamiTour(true)}>
        End
      </button>
    </div>
  )
}
