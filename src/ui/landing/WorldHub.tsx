import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import type { WorldEntry } from '../../config/worldRegistry'
import { preloadWorld, worldRegistry } from '../../config/worldRegistry'
import { DEFAULT_THEME_ID } from '../../config/siteConfig'
import { GlassSphere } from '../../scene/preview/GlassSphere'
import { useInView } from '../../hooks/useInView'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'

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
  reelActive,
  onEnter,
}: {
  world: WorldEntry
  isHighlighted: boolean
  reelActive: boolean
  onEnter: () => void
}) {
  const { ref, isInView } = useInView<HTMLSpanElement>({ rootMargin: '120px' })
  const [isHovered, setIsHovered] = useState(false)
  const [isFocused, setIsFocused] = useState(false)
  const [posterFailed, setPosterFailed] = useState(false)
  const [sphereReady, setSphereReady] = useState(false)
  const [cueIndex, setCueIndex] = useState(0)

  const PreviewScene = world.previewComponent
  const shouldMountWebGL = isInView && (isHighlighted || isHovered || isFocused)
  const previewSrc = world.previewImage ?? `/previews/${world.id}.png`
  const highlights = world.reelHighlights ?? []

  useEffect(() => {
    if (!shouldMountWebGL) {
      setSphereReady(false)
    }
  }, [shouldMountWebGL])

  useEffect(() => {
    if (!reelActive || !isInView || highlights.length <= 1) return
    const timer = window.setInterval(() => {
      setCueIndex((i) => (i + 1) % highlights.length)
    }, 3200)
    return () => window.clearInterval(timer)
  }, [reelActive, isInView, highlights.length])

  const style = {
    '--world-accent': world.accentColor,
    '--world-backdrop': world.backdropColor ?? '#0c1020',
  } as CSSProperties

  const webglMode = isHighlighted ? 'live' : shouldMountWebGL ? 'hover-live' : 'prebaked'
  const activeCue = highlights[cueIndex % Math.max(1, highlights.length)]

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
                motionReel={reelActive}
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
      {activeCue && (
        <span className="world-card-reel-cue">
          <span className={`world-card-reel-dot${reelActive ? ' is-live' : ''}`} aria-hidden="true" />
          <span>{activeCue}</span>
        </span>
      )}
      <span className="world-card-tagline">{world.tagline}</span>
      <span className="world-card-enter">Enter →</span>
    </button>
  )
}

export function WorldHub({ onEnterWorld, maxLiveGlobes = DEFAULT_MAX_LIVE_WEBGL }: WorldHubProps) {
  const reducedMotion = usePrefersReducedMotion()
  const [reelEnabled, setReelEnabled] = useState(true)
  const reelActive = reelEnabled && !reducedMotion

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
        <div className="world-hub-header">
          <h2 id="worlds-heading">Explore My Worlds</h2>
          {!reducedMotion && (
            <button
              type="button"
              className={`world-reel-toggle${reelActive ? ' is-live' : ''}`}
              onClick={() => setReelEnabled((v) => !v)}
              aria-pressed={reelActive}
              title={
                reelActive
                  ? 'Pause automated multi-angle 3D showcase reel'
                  : 'Resume automated multi-angle 3D showcase reel'
              }
            >
              <span className={`world-card-reel-dot${reelActive ? ' is-live' : ''}`} aria-hidden="true" />
              <span>{reelActive ? '3D Reel: Live' : '3D Reel: Paused'}</span>
            </button>
          )}
        </div>
        <p>
          Each world is a bespoke 3D interactive showcase built from this same profile, with its own
          terrain, architecture, and navigation experience. Watch the live multi-angle showcase reel,
          drag a snow-globe to inspect it, or step inside for a 1-click Guided Tour.
        </p>
        {worlds.length > 0 ? (
          <div className="world-grid">
            {worlds.map((world) => (
              <WorldCard
                key={world.id}
                world={world}
                isHighlighted={highlightedIds.has(world.id)}
                reelActive={reelActive}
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
