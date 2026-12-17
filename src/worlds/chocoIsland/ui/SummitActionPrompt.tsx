import { useGameStore } from '../../../store/useGameStore'
import { useChocoStore, type SummitActionKind } from '../chocoStore'
import { enterTelescopeView, requestSummitPostcard, startRainbowSlide } from '../navigation'

export function triggerSummitAction(kind: SummitActionKind): void {
  if (kind === 'slide') startRainbowSlide()
  else if (kind === 'telescope') enterTelescopeView(0)
  else requestSummitPostcard()
}

function TelescopeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m10.5 6.5 8-3 2.5 6.5-8 3" />
      <path d="m4.5 9 6-2.5 2.5 6.5-6 2.5-2.5-6.5Z" />
      <path d="m2.5 11.5 2-1" />
      <path d="m12 13.5-3 7" />
      <path d="m12 13.5 3.5 7" />
      <path d="M12 13.5v7" />
    </svg>
  )
}

function SlideIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5c4 0 5.5 5 8 9s4.5 5 8 5" />
      <path d="m16.5 15.5 3.5 3.5-3.5 2" />
      <path d="M4 5v14" />
    </svg>
  )
}

function PhotoIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6H8l1.4-2h5.2L16 6h1.5A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5v-8Z" />
      <circle cx="12" cy="12.5" r="3" />
    </svg>
  )
}

/** Compact bottom-center Cherry Summit action dock shown whenever the player
 *  is on the summit deck so the Telescope and Rainbow Slide are immediately
 *  discoverable, highlighting whichever station is right beside them with E. */
export function SummitActionPrompt() {
  const action = useChocoStore((s) => s.nearSummitAction)
  const onSummit = useChocoStore((s) => s.onSummit)
  const sliding = useChocoStore((s) => s.sliding)
  const gliding = useChocoStore((s) => s.gliding)
  const telescopeActive = useChocoStore((s) => s.telescopeActive)
  const postcardMode = useChocoStore((s) => s.postcardMode)
  const controlsEnabled = useGameStore((s) => s.controlsEnabled)
  const openSectionId = useGameStore((s) => s.openSectionId)

  if ((!onSummit && !action) || sliding || gliding || telescopeActive || postcardMode || !controlsEnabled || openSectionId) {
    return null
  }

  return (
    <div className="choco-summit-dock" role="toolbar" aria-label="Cherry Summit actions">
      <button
        type="button"
        className={action === 'telescope' ? 'choco-summit-btn is-active' : 'choco-summit-btn'}
        onClick={() => triggerSummitAction('telescope')}
        title="Look through the Cherry Summit Telescope"
      >
        <TelescopeIcon />
        <span>Telescope</span>
        {action === 'telescope' && <kbd>E</kbd>}
      </button>
      <button
        type="button"
        className={action === 'slide' ? 'choco-summit-btn is-active' : 'choco-summit-btn'}
        onClick={() => triggerSummitAction('slide')}
        title="Ride the Rainbow Frosting Slide back down"
      >
        <SlideIcon />
        <span>Slide Down</span>
        {action === 'slide' && <kbd>E</kbd>}
      </button>
      {action === 'postcard' && (
        <button
          type="button"
          className="choco-summit-btn is-active"
          onClick={() => triggerSummitAction('postcard')}
          title="Frame a summit postcard photo"
        >
          <PhotoIcon />
          <span>Frame Photo</span>
          <kbd>E</kbd>
        </button>
      )}
    </div>
  )
}
