import { useGameStore } from '../../../store/useGameStore'
import { SKY_DISTRICTS } from '../islandLayout'
import { useSkyForgeStore } from '../skyForgeStore'
import { goToTourStop, stopSkyTour } from '../tour'

export function SkyForgeTourBanner() {
  const tourActive = useSkyForgeStore((s) => s.tourActive)
  const stopIdx = useSkyForgeStore((s) => s.tourStopIndex)
  if (!tourActive) return null
  const stop = SKY_DISTRICTS[stopIdx] ?? SKY_DISTRICTS[0]

  return (
    <div className="skyforge-tour-banner" role="status">
      <div className="skyforge-tour-text">
        <span>
          Stop {stopIdx + 1} of {SKY_DISTRICTS.length}
        </span>
        <strong>{stop.landmark}</strong>
      </div>
      <div className="skyforge-tour-actions">
        <button type="button" className="skyforge-mini-btn" onClick={() => goToTourStop((stopIdx - 1 + SKY_DISTRICTS.length) % SKY_DISTRICTS.length)}>
          Prev
        </button>
        <button type="button" className="skyforge-mini-btn is-active" onClick={() => useGameStore.getState().openPanel(stop.id)}>
          Open
        </button>
        <button type="button" className="skyforge-mini-btn" onClick={() => goToTourStop((stopIdx + 1) % SKY_DISTRICTS.length)}>
          Next
        </button>
        <button type="button" className="skyforge-mini-btn" onClick={stopSkyTour}>
          End
        </button>
      </div>
    </div>
  )
}
