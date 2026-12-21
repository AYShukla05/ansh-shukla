import { MOOD_PALETTES } from '../palette'
import { goldenCranes } from '../districtLayout'
import { useOrigamiStore } from '../origamiStore'
import { startOrigamiTour, stopOrigamiTour } from '../tour'
import { teleportToSummit } from '../travelerState'
import { playKotoChime } from '../origamiAudio'

export function OrigamiTopBar() {
  const mood = useOrigamiStore((s) => s.mood)
  const tourActive = useOrigamiStore((s) => s.tourActive)
  const cameraMode = useOrigamiStore((s) => s.cameraMode)
  const collectedCount = useOrigamiStore((s) => s.collectedCranes.length)
  const unfoldAll = useOrigamiStore((s) => s.unfoldAllOverride)

  const moodInfo = MOOD_PALETTES[mood]

  return (
    <div className="orig-topbar" role="toolbar" aria-label="Origami Grove controls">
      <div className="orig-brand">
        <span className="orig-brand-seal" aria-hidden="true">
          <span>折</span>
        </span>
        <span>Origami Grove</span>
      </div>
      <span className="orig-divider" aria-hidden="true" />
      <button
        type="button"
        className={`orig-btn${tourActive ? ' is-active' : ''}`}
        onClick={() => (tourActive ? stopOrigamiTour(true) : startOrigamiTour())}
      >
        {tourActive ? 'Stop Tour' : 'Guided Tour'}
      </button>
      <button
        type="button"
        className="orig-btn"
        onClick={() => {
          useOrigamiStore.getState().cycleMood()
          playKotoChime(2, false)
        }}
        title="Cycle lighting mood (T)"
      >
        {moodInfo.label}
      </button>
      <button
        type="button"
        className={`orig-btn${cameraMode === 'overview' ? ' is-active' : ''}`}
        onClick={() =>
          useOrigamiStore
            .getState()
            .setCameraMode(cameraMode === 'overview' ? 'follow' : 'overview')
        }
        title="Toggle aerial overview"
      >
        {cameraMode === 'overview' ? 'Follow' : 'Overview'}
      </button>
      <button
        type="button"
        className={`orig-btn${unfoldAll ? ' is-active' : ''}`}
        onClick={() => useOrigamiStore.getState().toggleUnfoldAll()}
        title="Unfold every bridge and pavilion simultaneously"
      >
        {unfoldAll ? 'Proximity Fold' : 'Unfold All'}
      </button>
      <button
        type="button"
        className="orig-btn"
        onClick={() => {
          stopOrigamiTour(false)
          teleportToSummit()
        }}
        title="Visit Crane Summit overlook"
      >
        Summit
      </button>
      <span className="orig-stat" title="Golden Paper Cranes collected">
        Cranes {collectedCount}/{goldenCranes.length}
      </span>
      <button
        type="button"
        className="orig-btn"
        onClick={() => useOrigamiStore.getState().setPortalOpen(true)}
        title="Switch worlds (G)"
      >
        Worlds
      </button>
    </div>
  )
}
