import { worldRegistry } from '../../../config/worldRegistry'
import { useSkyForgeStore } from '../skyForgeStore'

export function SkyForgePortalModal({
  onEnterWorld,
  onExitWorld,
}: {
  onEnterWorld: (id: string) => void
  onExitWorld: () => void
}) {
  const portalOpen = useSkyForgeStore((s) => s.portalOpen)
  const setPortalOpen = useSkyForgeStore((s) => s.setPortalOpen)
  if (!portalOpen) return null

  return (
    <div className="skyforge-modal-backdrop" onClick={() => setPortalOpen(false)}>
      <section className="skyforge-modal skyforge-portal" role="dialog" aria-modal="true" aria-label="World Gateway" onClick={(e) => e.stopPropagation()}>
        <div className="royal-modal-title-row">
          <h2>World Gateway</h2>
          <button type="button" className="skyforge-btn" onClick={() => setPortalOpen(false)}>
            Close
          </button>
        </div>
        <p className="royal-modal-lead" style={{ marginTop: 8 }}>
          Chart a course from Aether Sky-Forge to another realm.
        </p>
        <div className="skyforge-portal-grid">
          {worldRegistry
            .filter((w) => w.id !== 'aether-sky-forge' && !w.comingSoon)
            .map((w) => (
              <button
                key={w.id}
                type="button"
                className="skyforge-portal-card"
                onClick={() => {
                  setPortalOpen(false)
                  onEnterWorld(w.id)
                }}
              >
                <strong>{w.name}</strong>
                <span>{w.tagline}</span>
              </button>
            ))}
          <button
            type="button"
            className="skyforge-portal-card"
            onClick={() => {
              setPortalOpen(false)
              onExitWorld()
            }}
          >
            <strong>Portfolio Overview</strong>
            <span>Return to the main landing page and globe hub</span>
          </button>
        </div>
      </section>
    </div>
  )
}
