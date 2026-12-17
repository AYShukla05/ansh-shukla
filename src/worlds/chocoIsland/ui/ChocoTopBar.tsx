import { useChocoStore } from '../chocoStore'
import { clearPostcardCamera, finishGlideNow } from '../navigation'

/** Compact top-left Bonbon Isle action bar (Postcard Mode). */
export function ChocoTopBar() {
  const setPostcardMode = useChocoStore((s) => s.setPostcardMode)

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
      </div>
    </div>
  )
}
