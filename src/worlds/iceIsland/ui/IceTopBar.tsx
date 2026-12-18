import { useIceShowcaseStore } from '../iceShowcaseState'
import { useGraphicsStore } from '../../../store/useGraphicsStore'
import { captureExpeditionPostcard } from '../postcard'
import { startIceTour, stopIceTour } from '../tour'

/** Compact top-left Aurora Isle action bar (Tour, Map, Worlds, Logbook, Sky, Postcard, Quality & Shards). */
export function IceTopBar() {
  const skyMood = useIceShowcaseStore((s) => s.skyMood)
  const tourActive = useIceShowcaseStore((s) => s.tourActive)
  const mapExpanded = useIceShowcaseStore((s) => s.mapExpanded)
  const portalOpen = useIceShowcaseStore((s) => s.portalOpen)
  const crystalCount = useIceShowcaseStore((s) => s.collectedCrystals.length)
  const totalCrystals = useIceShowcaseStore((s) => s.totalCrystals)
  const auroraRush = useIceShowcaseStore((s) => s.auroraRush)
  const quality = useGraphicsStore((s) => s.quality)
  const toggleQuality = useGraphicsStore((s) => s.toggleQuality)

  return (
    <div className="ice-topbar-wrap">
      <div className="ice-topbar" role="toolbar" aria-label="Aurora Isle actions">
        <button
          type="button"
          className={`ice-topbar-btn${tourActive ? ' is-active' : ''}`}
          onClick={() => {
            if (tourActive) stopIceTour(true)
            else startIceTour()
          }}
          title={tourActive ? 'Stop guided island tour' : 'Take an automated guided tour of key landmarks'}
          aria-pressed={tourActive}
        >
          {tourActive ? 'Stop Tour' : 'Guided Tour'}
        </button>
        <button
          type="button"
          className={`ice-topbar-btn${mapExpanded ? ' is-active' : ''}`}
          onClick={() => {
            stopIceTour(false)
            useIceShowcaseStore.getState().toggleMapExpanded()
          }}
          title="Open interactive island map & quick jump (M)"
          aria-pressed={mapExpanded}
        >
          Map
        </button>
        <button
          type="button"
          className={`ice-topbar-btn${portalOpen ? ' is-active' : ''}`}
          onClick={() => {
            stopIceTour(false)
            useIceShowcaseStore.getState().setPortalOpen(!portalOpen)
          }}
          title="Open World Compass Gateway to switch worlds (G)"
          aria-pressed={portalOpen}
        >
          Worlds
        </button>
        <button
          type="button"
          className="ice-topbar-btn"
          onClick={() => {
            stopIceTour(false)
            useIceShowcaseStore.getState().setLogbookOpen(true)
          }}
          title="Open Expedition Logbook (L)"
        >
          Logbook
        </button>
        <button
          type="button"
          className={`ice-topbar-btn${skyMood === 'alpenglow' ? ' is-active' : ''}`}
          onClick={() => useIceShowcaseStore.getState().toggleSkyMood()}
          title="Switch between Polar Night and Alpenglow (T)"
        >
          {skyMood === 'alpenglow' ? 'Polar Night' : 'Alpenglow'}
        </button>
        <button
          type="button"
          className="ice-topbar-btn"
          onClick={() => captureExpeditionPostcard()}
          title="Save Expedition Postcard PNG (P)"
        >
          Postcard
        </button>
        <button
          type="button"
          className={`ice-topbar-btn${quality === 'eco' ? ' is-active' : ''}`}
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
        <span
          className={`ice-topbar-shards${auroraRush ? ' is-complete' : ''}`}
          title={
            auroraRush
              ? 'All 5 Aurora Shards collected — +20% Dash unlocked!'
              : 'Find 5 Aurora Shards across snowy passes to unlock Aurora Dash'
          }
        >
          ◆ {crystalCount}/{totalCrystals}
        </span>
      </div>
    </div>
  )
}

