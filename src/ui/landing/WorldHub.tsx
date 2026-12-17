import type { CSSProperties } from 'react'
import type { WorldEntry } from '../../config/worldRegistry'
import { preloadWorld, worldRegistry } from '../../config/worldRegistry'
import { DEFAULT_THEME_ID } from '../../config/siteConfig'
import { GlassSphere } from '../../scene/preview/GlassSphere'
import { useInView } from '../../hooks/useInView'

interface WorldHubProps {
  onEnterWorld: (worldId: string) => void
}

function WorldCard({ world, onEnter }: { world: WorldEntry; onEnter: () => void }) {
  const { ref, isInView } = useInView<HTMLSpanElement>({ rootMargin: '120px' })
  const PreviewScene = world.previewComponent
  const style = {
    '--world-accent': world.accentColor,
    '--world-backdrop': world.backdropColor ?? '#0c1020',
  } as CSSProperties

  return (
    <button
      type="button"
      className="world-card"
      data-world={world.id}
      style={style}
      onClick={onEnter}
      onPointerEnter={() => preloadWorld(world.id)}
      onFocus={() => preloadWorld(world.id)}
      onTouchStart={() => preloadWorld(world.id)}
      aria-label={`Enter ${world.name}: ${world.tagline}`}
    >
      <span className="world-card-preview" ref={ref}>
        <span className="world-card-preview-clip">
          {isInView && (
            <GlassSphere
              rimColor={world.accentColor}
              skyColor={world.backdropColor ?? '#0c1020'}
              daylight={world.id === 'choco-island'}
              eyeLevel={world.id === 'ice-island'}
              clearcoatGlass={world.id === 'ice-island'}
            >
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

export function WorldHub({ onEnterWorld }: WorldHubProps) {
  const worlds = worldRegistry
    .filter((world) => world.featured && !world.comingSoon)
    .sort((a, b) => Number(b.id === DEFAULT_THEME_ID) - Number(a.id === DEFAULT_THEME_ID))

  return (
    <section id="worlds" className="landing-section" aria-labelledby="worlds-heading">
      <div className="landing-card landing-card-worlds">
        <h2 id="worlds-heading">Explore My Worlds</h2>
        <p>
          Each world is a bespoke 3D interactive showcase built from this same profile, with its own
          terrain, architecture, and navigation experience. Drag a snow-globe to inspect it, or
          step inside.
        </p>
        {worlds.length > 0 ? (
          <div className="world-grid">
            {worlds.map((world) => (
              <WorldCard key={world.id} world={world} onEnter={() => onEnterWorld(world.id)} />
            ))}
          </div>
        ) : (
          <p className="world-hub-empty">
            No playable 3D worlds are currently enabled in this branch.
          </p>
        )}
      </div>
    </section>
  )
}
