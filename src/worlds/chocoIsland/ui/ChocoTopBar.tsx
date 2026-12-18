import { useChocoStore } from '../chocoStore'
import { useGraphicsStore } from '../../../store/useGraphicsStore'
import { clearPostcardCamera, finishGlideNow } from '../navigation'

/** Compact top-left Bonbon Isle action bar (Postcard Mode & Graphics Quality). */
export function ChocoTopBar() {
  const setPostcardMode = useChocoStore((s) => s.setPostcardMode)
  const quality = useGraphicsStore((s) => s.quality)
  const toggleQuality = useGraphicsStore((s) => s.toggleQuality)

  return (
    <div className="choco-topbar-wrap">
      <div className="choco-topbar" role="toolbar" aria-label="Bonbon Isle actions">
        <button
          type="button"
          className="choco-topbar-btn"
          onClick={() => {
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
