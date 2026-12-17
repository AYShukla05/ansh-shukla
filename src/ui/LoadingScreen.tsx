import { useGameStore } from '../store/useGameStore'

/** Masks the brief real stall between page load and the first rendered
 * frame (shader compilation, mostly) with something branded instead of a
 * blank canvas. Hides itself the moment ReadySignal fires — no artificial
 * minimum display time, so a fast machine just doesn't see it linger. */
export function LoadingScreen({
  kicker,
  hint = 'Loading the island...',
  forceVisible = false,
}: {
  kicker?: string
  hint?: string
  forceVisible?: boolean
} = {}) {
  const appReady = useGameStore((s) => s.appReady)
  const hidden = !forceVisible && appReady

  return (
    <div className={`loading-screen${hidden ? ' loading-screen-hidden' : ''}`} aria-hidden={hidden}>
      {kicker && <div className="loading-screen-kicker">{kicker}</div>}
      <div className="loading-screen-name">Ansh Shukla</div>
      <div className="loading-screen-bar">
        <div className="loading-screen-bar-fill" />
      </div>
      <div className="loading-screen-hint">{hint}</div>
    </div>
  )
}
