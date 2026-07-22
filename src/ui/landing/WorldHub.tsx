import type { CSSProperties } from 'react'
import type { WorldEntry } from '../../config/worldRegistry'
import { worldRegistry } from '../../config/worldRegistry'
import { DEFAULT_THEME_ID } from '../../config/siteConfig'
import { GlassSphere } from '../../scene/preview/GlassSphere'
import { useInView } from '../../hooks/useInView'

interface WorldHubProps {
  onEnterWorld: (worldId: string) => void
}

function WorldCard({ world, onEnter }: { world: WorldEntry; onEnter: () => void }) {
  // Each card mounts its own GlassSphere <Canvas> only once scrolled into
  // view — with one world today that's not urgent, but it's what keeps this
  // affordable once the roster grows past a couple of featured worlds.
  const { ref, isInView } = useInView<HTMLSpanElement>({ rootMargin: '100px' })
  const PreviewScene = world.previewComponent

  return (
    <button
      className="world-card"
      style={{ '--world-accent': world.accentColor } as CSSProperties}
      onClick={onEnter}
      aria-label={`Enter ${world.name}: ${world.tagline}`}
    >
      <span className="world-card-preview" ref={ref}>
        <span className="world-card-preview-clip">
          {isInView && (
            <GlassSphere>
              <PreviewScene />
            </GlassSphere>
          )}
        </span>
        <span className="world-card-preview-frame" aria-hidden="true" />
      </span>
      <span className="world-card-name">{world.name}</span>
      <span className="world-card-tagline">{world.tagline}</span>
      <span className="world-card-enter">Enter →</span>
    </button>
  )
}

// The only place a specific world ever gets entered from — always an
// explicit pick out of this grid, never a default. Reads worldRegistry
// directly, so a future world needs one registry entry here, nothing
// hand-wired per card. DEFAULT_THEME_ID just pins which card sorts first,
// it doesn't auto-enter anything.
export function WorldHub({ onEnterWorld }: WorldHubProps) {
  const worlds = worldRegistry
    .filter((world) => world.featured)
    .sort((a, b) => Number(b.id === DEFAULT_THEME_ID) - Number(a.id === DEFAULT_THEME_ID))

  return (
    <section id="worlds" className="landing-section" aria-labelledby="worlds-heading">
      <div className="landing-card landing-card-worlds">
        <h2 id="worlds-heading">Explore My Worlds</h2>
        <p>
          Each world is a small interactive 3D showcase built from this same profile. Pick one to
          step inside.
        </p>
        <div className="world-grid">
          {worlds.map((world) => (
            <WorldCard key={world.id} world={world} onEnter={() => onEnterWorld(world.id)} />
          ))}
        </div>
      </div>
    </section>
  )
}
