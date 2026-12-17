import { worldRegistry } from '../../../config/worldRegistry'
import { useIceShowcaseStore } from '../iceShowcaseState'

interface WorldPortalModalProps {
  onEnterWorld: (worldId: string) => void
  onExitWorld: () => void
}

export function WorldPortalModal({ onEnterWorld, onExitWorld }: WorldPortalModalProps) {
  const open = useIceShowcaseStore((s) => s.portalOpen)
  const setOpen = useIceShowcaseStore((s) => s.setPortalOpen)

  if (!open) return null

  const otherWorlds = worldRegistry.filter((w) => w.id !== 'ice-island' && !w.comingSoon)

  return (
    <div className="ice-discovery-backdrop" onClick={() => setOpen(false)}>
      <section
        className="ice-discovery-lens ice-portal-modal"
        role="dialog"
        aria-modal="true"
        aria-label="World Compass Gateway"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ice-discovery-glowline" />
        <header className="ice-discovery-header">
          <div className="ice-discovery-eyebrow">
            <span className="ice-discovery-code">BASECAMP COMPASS</span>
            <span className="ice-discovery-sep">·</span>
            <span>World Gateway</span>
          </div>
          <div className="ice-discovery-title-row">
            <h2>Travel to Another World</h2>
            <button type="button" className="ice-discovery-close" onClick={() => setOpen(false)}>
              Stay Here <kbd>Esc</kbd>
            </button>
          </div>
        </header>

        <div className="ice-discovery-body">
          <p className="ice-discovery-lead">
            Step through the polar compass gateway to explore the other interactive islands or return to the portfolio landing hub.
          </p>
          <div className="ice-portal-grid">
            {otherWorlds.map((w) => (
              <button
                key={w.id}
                type="button"
                className="ice-portal-card"
                style={{ '--portal-accent': w.accentColor } as React.CSSProperties}
                onClick={() => {
                  setOpen(false)
                  onEnterWorld(w.id)
                }}
              >
                <span className="ice-portal-dot" />
                <div>
                  <strong>{w.name}</strong>
                  <p>{w.tagline}</p>
                </div>
                <span className="ice-portal-go">Enter ↗</span>
              </button>
            ))}
          </div>
          <div className="ice-action-links">
            <button
              type="button"
              className="ice-action-link ice-copy-btn"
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
