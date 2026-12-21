import { worldRegistry } from '../../../config/worldRegistry'
import { useOrigamiStore } from '../origamiStore'

export function OrigamiWorldPortal({
  onEnterWorld,
  onExitWorld,
}: {
  onEnterWorld: (worldId: string) => void
  onExitWorld: () => void
}) {
  const open = useOrigamiStore((s) => s.portalOpen)
  if (!open) return null

  const otherWorlds = worldRegistry.filter((w) => w.id !== 'origami-grove' && !w.comingSoon)

  return (
    <div
      className="orig-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="orig-portal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) useOrigamiStore.getState().setPortalOpen(false)
      }}
    >
      <div className="orig-modal-card">
        <div className="orig-modal-header">
          <div>
            <div className="orig-modal-kicker">World Compass</div>
            <h2 id="orig-portal-title" className="orig-modal-title">
              Travel to Another World
            </h2>
          </div>
          <button
            type="button"
            className="orig-modal-close"
            onClick={() => useOrigamiStore.getState().setPortalOpen(false)}
            aria-label="Close world compass"
          >
            ×
          </button>
        </div>
        <div className="orig-portal-grid">
          {otherWorlds.map((w) => (
            <button
              key={w.id}
              type="button"
              className="orig-portal-card"
              onClick={() => {
                useOrigamiStore.getState().setPortalOpen(false)
                onEnterWorld(w.id)
              }}
            >
              <strong>{w.name}</strong>
              <span>{w.tagline}</span>
            </button>
          ))}
          <button
            type="button"
            className="orig-portal-card"
            onClick={() => {
              useOrigamiStore.getState().setPortalOpen(false)
              onExitWorld()
            }}
          >
            <strong>Portfolio Overview</strong>
            <span>Return to the main landing page and interactive contact tools.</span>
          </button>
        </div>
      </div>
    </div>
  )
}
