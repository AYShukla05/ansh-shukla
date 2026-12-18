import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import type { WorldEntry } from '../../config/worldRegistry'
import { preloadWorld, worldRegistry } from '../../config/worldRegistry'
import { DEFAULT_THEME_ID } from '../../config/siteConfig'
import { GlassSphere } from '../../scene/preview/GlassSphere'
import { useInView } from '../../hooks/useInView'

const DEFAULT_MAX_LIVE_WEBGL = 3

interface WorldHubProps {
  onEnterWorld: (worldId: string) => void
  /** Cap how many featured worlds mount live WebGL canvases at rest; remaining
   *  worlds render a prebaked preview image and mount GlassSphere on hover/focus. */
  maxLiveGlobes?: number
}

function selectHighlightedIds(worlds: WorldEntry[], maxLiveGlobes: number): Set<string> {
  if (maxLiveGlobes <= 0) return new Set()
  const chosen: string[] = []
  for (const w of worlds) {
    if (w.highlighted && chosen.length < maxLiveGlobes) {
      chosen.push(w.id)
    }
  }
  for (const w of worlds) {
    if (chosen.length >= maxLiveGlobes) break
    if (!chosen.includes(w.id) && w.highlighted !== false) {
      chosen.push(w.id)
    }
  }
  return new Set(chosen)
}

function WorldCard({
  world,
  isHighlighted,
  onEnter,
}: {
  world: WorldEntry
  isHighlighted: boolean
  onEnter: () => void
}) {
  const { ref, isInView } = useInView<HTMLSpanElement>({ rootMargin: '120px' })
  const [isHovered, setIsHovered] = useState(false)
  const [isFocused, setIsFocused] = useState(false)
  const [posterFailed, setPosterFailed] = useState(false)
  const [sphereReady, setSphereReady] = useState(false)

  const PreviewScene = world.previewComponent
  const shouldMountWebGL = isInView && (isHighlighted || isHovered || isFocused)
  const previewSrc = world.previewImage ?? `/previews/${world.id}.png`

  useEffect(() => {
    if (!shouldMountWebGL) {
      setSphereReady(false)
    }
  }, [shouldMountWebGL])

  const style = {
    '--world-accent': world.accentColor,
    '--world-backdrop': world.backdropColor ?? '#0c1020',
  } as CSSProperties

  const webglMode = isHighlighted ? 'live' : shouldMountWebGL ? 'hover-live' : 'prebaked'

  return (
    <button
      type="button"
      className={`world-card${isHighlighted ? ' world-card--highlighted' : ' world-card--prebaked'}`}
      data-world={world.id}
      data-webgl-mode={webglMode}
      style={style}
      onClick={onEnter}
      onPointerEnter={() => {
        setIsHovered(true)
        preloadWorld(world.id)
      }}
      onPointerLeave={() => setIsHovered(false)}
      onFocus={() => {
        setIsFocused(true)
        preloadWorld(world.id)
      }}
      onBlur={() => setIsFocused(false)}
      onTouchStart={() => preloadWorld(world.id)}
      aria-label={`Enter ${world.name}: ${world.tagline}`}
    >
      <span className="world-card-preview" ref={ref}>
        <span className="world-card-preview-clip">
          {!posterFailed && (
            <img
              className="world-card-preview-poster"
              src={previewSrc}
              alt=""
              loading="lazy"
              decoding="async"
              draggable={false}
              onError={() => setPosterFailed(true)}
            />
          )}
          {posterFailed && !shouldMountWebGL && (
            <span className="world-card-preview-fallback" aria-hidden="true" />
          )}
          {shouldMountWebGL && (
            <span className={`world-card-sphere-layer${sphereReady ? ' is-ready' : ''}`}>
              <GlassSphere
                rimColor={world.accentColor}
                skyColor={world.backdropColor ?? '#0c1020'}
                daylight={world.id === 'choco-island'}
                eyeLevel={world.id === 'ice-island'}
                clearcoatGlass={world.id === 'ice-island'}
                onReady={() => setSphereReady(true)}
              >
                <PreviewScene />
              </GlassSphere>
            </span>
          )}
          {!isHighlighted && !shouldMountWebGL && (
            <span className="world-card-preview-hint" aria-hidden="true">
              Hover for 3D
            </span>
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

export function WorldHub({ onEnterWorld, maxLiveGlobes = DEFAULT_MAX_LIVE_WEBGL }: WorldHubProps) {
  const worlds = useMemo(
    () =>
      worldRegistry
        .filter((world) => world.featured && !world.comingSoon)
        .sort((a, b) => Number(b.id === DEFAULT_THEME_ID) - Number(a.id === DEFAULT_THEME_ID)),
    [],
  )

  const highlightedIds = useMemo(
    () => selectHighlightedIds(worlds, maxLiveGlobes),
    [worlds, maxLiveGlobes],
  )

  return (
    <section id="worlds" className="landing-section" aria-labelledby="worlds-heading">
      <div className="landing-card landing-card-worlds">
        <h2 id="worlds-heading">Explore My Worlds</h2>
        <p>
          Each world is a bespoke 3D interactive showcase built from this same profile, with its own
          terrain, architecture, and navigation experience. Drag a highlighted snow-globe to inspect
          it, or step inside.
        </p>
        {worlds.length > 0 ? (
          <div className="world-grid">
            {worlds.map((world) => (
              <WorldCard
                key={world.id}
                world={world}
                isHighlighted={highlightedIds.has(world.id)}
                onEnter={() => onEnterWorld(world.id)}
              />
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
