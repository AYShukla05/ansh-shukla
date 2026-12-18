import { useIceShowcaseStore } from '../iceShowcaseState'
import { useGraphicsStore } from '../../../store/useGraphicsStore'
import { captureExpeditionPostcard } from '../postcard'

/** Compact top-left Aurora Isle action bar (Logbook, Sky Mood, Postcard, Quality & Shard count). */
export function IceTopBar() {
  const skyMood = useIceShowcaseStore((s) => s.skyMood)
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
          className="ice-topbar-btn"
          onClick={() => useIceShowcaseStore.getState().setLogbookOpen(true)}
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
