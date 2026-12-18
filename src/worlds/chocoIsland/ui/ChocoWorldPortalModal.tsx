import { worldRegistry } from '../../../config/worldRegistry'
import { useChocoStore } from '../chocoStore'

interface ChocoWorldPortalModalProps {
  onEnterWorld: (worldId: string) => void
  onExitWorld: () => void
}

export function ChocoWorldPortalModal({ onEnterWorld, onExitWorld }: ChocoWorldPortalModalProps) {
  const open = useChocoStore((s) => s.portalOpen)
  const setOpen = useChocoStore((s) => s.setPortalOpen)

  if (!open) return null

  const otherWorlds = worldRegistry.filter((w) => w.id !== 'choco-island' && !w.comingSoon)

  return (
    <div className="ice-discovery-backdrop choco-portal-backdrop" onClick={() => setOpen(false)}>
      <section
        className="choco-portal-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Arrival Station World Portal"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="choco-portal-header">
          <div>
            <div className="choco-portal-kicker">Arrival Station Gateway</div>
            <h2>Travel to Another World</h2>
          </div>
          <button type="button" className="choco-portal-close" onClick={() => setOpen(false)}>
            Stay Here <kbd>Esc</kbd>
          </button>
        </header>

        <p className="choco-portal-lead">
          Step straight from Bonbon Isle into another interactive 3D world, or return to the portfolio overview.
        </p>

        <div className="choco-portal-grid">
          {otherWorlds.map((w) => (
            <button
              key={w.id}
              type="button"
              className="choco-portal-card"
              style={{ '--portal-accent': w.accentColor } as React.CSSProperties}
              onClick={() => {
                setOpen(false)
                onEnterWorld(w.id)
              }}
            >
              <span className="choco-portal-dot" />
              <div>
                <strong>{w.name}</strong>
                <p>{w.tagline}</p>
              </div>
              <span className="choco-portal-go">Enter ↗</span>
            </button>
          ))}
        </div>

        <div className="choco-portal-footer">
          <button
            type="button"
            className="choco-portal-return-btn"
            onClick={() => {
              setOpen(false)
              onExitWorld()
            }}
          >
            ← Return to Portfolio Overview
          </button>
        </div>
      </section>
    </div>
  )
}
