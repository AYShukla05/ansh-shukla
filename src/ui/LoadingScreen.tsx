import { useGameStore } from '../store/useGameStore'

/** Masks the brief real stall between page load and the first rendered
 * frame (shader compilation, mostly) with something branded instead of a
 * blank canvas. Hides itself the moment ReadySignal fires — no artificial
 * minimum display time, so a fast machine just doesn't see it linger. */
export function LoadingScreen() {
  const appReady = useGameStore((s) => s.appReady)

  return (
    <div className={`loading-screen${appReady ? ' loading-screen-hidden' : ''}`} aria-hidden={appReady}>
      <div className="loading-screen-name">Ansh Shukla</div>
      <div className="loading-screen-bar">
        <div className="loading-screen-bar-fill" />
      </div>
      <div className="loading-screen-hint">Loading the island...</div>
    </div>
  )
}
