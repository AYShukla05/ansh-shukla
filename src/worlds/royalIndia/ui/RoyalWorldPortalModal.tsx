import { worldRegistry } from '../../../config/worldRegistry'
import { useRoyalStore } from '../royalStore'

interface RoyalWorldPortalModalProps {
  onEnterWorld: (worldId: string) => void
  onExitWorld: () => void
}

/** Royal Torana World Gateway with visual preview thumbnails so visitors see
 *  each destination world before stepping through. */
export function RoyalWorldPortalModal({ onEnterWorld, onExitWorld }: RoyalWorldPortalModalProps) {
  const open = useRoyalStore((s) => s.portalOpen)
  const setOpen = useRoyalStore((s) => s.setPortalOpen)

  if (!open) return null

  const otherWorlds = worldRegistry.filter((w) => w.id !== 'royal-india' && !w.comingSoon)

  return (
    <div className="royal-modal-backdrop" onClick={() => setOpen(false)}>
      <section
        className="royal-modal royal-portal-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Royal Torana World Gateway"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="royal-modal-accent-bar" />
        <header className="royal-modal-header">
          <div className="royal-modal-eyebrow">TORANA GATEWAY · PORTALS</div>
          <div className="royal-modal-title-row">
            <h2>Travel to Another World</h2>
            <button type="button" className="royal-modal-close" onClick={() => setOpen(false)}>
              Stay Here <kbd>Esc</kbd>
            </button>
          </div>
        </header>

        <div className="royal-modal-body">
          <p className="royal-modal-lead">
            Step through the carved sandstone Torana arch to visit the other interactive worlds, or return to the portfolio overview.
          </p>
          <div className="royal-portal-grid">
            {otherWorlds.map((w) => (
              <button
                key={w.id}
                type="button"
                className="royal-portal-card"
                style={{ '--portal-accent': w.accentColor } as React.CSSProperties}
                onClick={() => {
                  setOpen(false)
                  onEnterWorld(w.id)
                }}
              >
                {w.previewImage ? (
                  <img
                    className="royal-portal-thumb"
                    src={w.previewImage}
                    alt=""
                    loading="lazy"
                  />
                ) : (
                  <span
                    className="royal-portal-thumb royal-portal-thumb--fallback"
                    style={{ background: w.backdropColor ?? '#1e2c52' }}
                    aria-hidden="true"
                  />
                )}
                <div className="royal-portal-info">
                  <strong>{w.name}</strong>
                  <p>{w.tagline}</p>
                </div>
                <span className="royal-portal-go">Enter ↗</span>
              </button>
            ))}
          </div>
          <div className="royal-modal-links">
            <button
              type="button"
              className="royal-action-link"
              onClick={() => {
                setOpen(false)
                onExitWorld()
              }}
            >
              ← Return to Portfolio Overview
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
