import { useChocoStore } from '../chocoStore'
import { useGraphicsStore } from '../../../store/useGraphicsStore'
import { clearPostcardCamera, finishGlideNow } from '../navigation'
import { startChocoTour, stopChocoTour } from '../tour'

const COMPACT_MAP_QUERY = '(max-width: 640px), (max-height: 460px)'

/** Compact top-left Bonbon Isle action bar (Tour, Map, Worlds, Postcard & Quality). */
export function ChocoTopBar() {
  const setPostcardMode = useChocoStore((s) => s.setPostcardMode)
  const tourActive = useChocoStore((s) => s.tourActive)
  const mapExpanded = useChocoStore((s) => s.mapExpanded)
  const mobileMapOpen = useChocoStore((s) => s.mobileMapOpen)
  const portalOpen = useChocoStore((s) => s.portalOpen)
  const quality = useGraphicsStore((s) => s.quality)
  const toggleQuality = useGraphicsStore((s) => s.toggleQuality)

  const toggleMap = () => {
    stopChocoTour(false)
    const compact = typeof window !== 'undefined' && window.matchMedia(COMPACT_MAP_QUERY).matches
    const choco = useChocoStore.getState()
    if (compact) {
      choco.setMobileMapOpen(!choco.mobileMapOpen)
    } else {
      choco.toggleMapExpanded()
    }
  }

  return (
    <div className="choco-topbar-wrap">
      <div className="choco-topbar" role="toolbar" aria-label="Bonbon Isle actions">
        <button
          type="button"
          className={`choco-topbar-btn${tourActive ? ' is-active' : ''}`}
          onClick={() => {
            if (tourActive) stopChocoTour(true)
            else startChocoTour()
          }}
          title={tourActive ? 'Stop guided island tour' : 'Take an automated guided tour of key landmarks'}
          aria-pressed={tourActive}
        >
          {tourActive ? 'Stop Tour' : 'Guided Tour'}
        </button>
        <button
          type="button"
          className={`choco-topbar-btn${mapExpanded || mobileMapOpen ? ' is-active' : ''}`}
          onClick={toggleMap}
          title="Open interactive island map & express glide (M)"
          aria-pressed={mapExpanded || mobileMapOpen}
        >
          Map
        </button>
        <button
          type="button"
          className={`choco-topbar-btn${portalOpen ? ' is-active' : ''}`}
          onClick={() => {
            stopChocoTour(false)
            useChocoStore.getState().setPortalOpen(!portalOpen)
          }}
          title="Open World Portal to travel to another 3D world (G)"
          aria-pressed={portalOpen}
        >
          Worlds
        </button>
        <button
          type="button"
          className="choco-topbar-btn"
          onClick={() => {
            stopChocoTour(false)
            if (useChocoStore.getState().gliding) finishGlideNow()
            clearPostcardCamera()
            setPostcardMode(true)
          }}
          title="Hide HUD and snap a postcard photo (P)"
        >
          Postcard
        </button>
        <button
          type="button"
          className={`choco-topbar-btn${quality === 'eco' ? ' is-active' : ''}`}
          onClick={toggleQuality}
          title={
            quality === 'high'
              ? 'Switch to Eco graphics for smoother performance on battery or weaker devices'
              : 'Switch back to High graphics quality'
          }
          aria-pressed={quality === 'eco'}
        >
          {quality === 'eco' ? 'Quality: Eco' : 'Quality: High'}
        </button>
      </div>
    </div>
  )
}

