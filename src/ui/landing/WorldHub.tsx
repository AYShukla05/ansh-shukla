import {
  Component,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
} from 'react'
import type { WorldEntry } from '../../config/worldRegistry'
import {
  loadGlassSphere,
  loadWorldPreview,
  preloadFeaturedDioramas,
  preloadWorld,
  worldRegistry,
} from '../../config/worldRegistry'
import { DEFAULT_THEME_ID } from '../../config/siteConfig'
import { useInView } from '../../hooks/useInView'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { detectWebGLSupport } from '../../scene/webglUtils'

type GlassSphereComponent = Awaited<ReturnType<typeof loadGlassSphere>>['GlassSphere']

const DEFAULT_MAX_LIVE_WEBGL = 3

interface WorldHubProps {
  onEnterWorld: (worldId: string) => void
  /** Cap how many featured worlds mount live WebGL canvases at rest; remaining
   *  worlds render a prebaked preview image and mount GlassSphere on hover/focus. */
  maxLiveGlobes?: number
  /** Skip idle deferral and start fetching 3D diorama chunks immediately. */
  priorityPreload?: boolean
  /** Fired once every highlighted globe has rendered its first real frames (or
   *  its fallback poster has decoded when WebGL is unavailable). */
  onAllReady?: () => void
}

class SphereErrorBoundary extends Component<
  { onError: () => void; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true }
  }

  componentDidCatch(): void {
    this.props.onError()
  }

  render(): ReactNode {
    return this.state.hasError ? null : this.props.children
  }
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
  webglSupported,
  loadFailed,
  GlassSphere,
  PreviewScene,
  onRequestHoverLoad,
  onCardReady,
  onEnter,
}: {
  world: WorldEntry
  isHighlighted: boolean
  reelActive: boolean
  webglSupported: boolean
  loadFailed: boolean
  GlassSphere: GlassSphereComponent | null
  PreviewScene: ComponentType | null
  onRequestHoverLoad: (worldId: string) => void
  onCardReady: (worldId: string) => void
  onEnter: () => void
}) {
  const { ref, isInView } = useInView<HTMLSpanElement>({ rootMargin: '240px' })
  const imgRef = useRef<HTMLImageElement>(null)
  const reportedReadyRef = useRef(false)
  const [isHovered, setIsHovered] = useState(false)
  const [isFocused, setIsFocused] = useState(false)
  const [posterFailed, setPosterFailed] = useState(false)
  const [posterLoaded, setPosterLoaded] = useState(false)
  const [sphereReady, setSphereReady] = useState(false)
  const [sphereFailed, setSphereFailed] = useState(false)

  const useCollector = world.id === 'choco-island' || world.id === 'ice-island'
  const plinthTheme = world.id === 'choco-island' ? 'cocoa' : 'obsidian'
  const chunksReady = Boolean(GlassSphere && PreviewScene)
  const canUseWebGL = webglSupported && !loadFailed && !sphereFailed

  // Highlighted cards mount immediately (without waiting for isInView) so the
  // off-screen landing staging wrapper finishes rendering before reveal.
  const shouldMountWebGL =
    canUseWebGL && chunksReady && (isHighlighted || (isInView && (isHovered || isFocused)))
  const usingPosterFallback = isHighlighted && !canUseWebGL
  const showPoster = !isHighlighted || usingPosterFallback
  const previewSrc = world.previewImage ?? `/previews/${world.id}.png`
  const highlights = world.reelHighlights ?? []

  const reportReady = useCallback(() => {
    if (reportedReadyRef.current) return
    reportedReadyRef.current = true
    onCardReady(world.id)
  }, [onCardReady, world.id])

  useEffect(() => {
    if (!shouldMountWebGL) {
      setSphereReady(false)
    }
  }, [shouldMountWebGL])

  // If WebGL is unavailable or fails for a highlighted card, gate readiness on
  // the decoded static poster (or immediately if the poster also fails).
  useEffect(() => {
    if (!usingPosterFallback) return
    if (posterFailed || posterLoaded) {
      reportReady()
      return
    }
    const img = imgRef.current
    if (img && img.complete) {
      if (img.naturalWidth > 0) setPosterLoaded(true)
      else setPosterFailed(true)
      reportReady()
    }
  }, [usingPosterFallback, posterFailed, posterLoaded, reportReady])

  const handleSphereReady = useCallback(() => {
    setSphereReady(true)
    reportReady()
  }, [reportReady])

  const handleSphereError = useCallback(() => {
    setSphereFailed(true)
  }, [])

  const style = {
    '--world-accent': world.accentColor,
    '--world-backdrop': world.backdropColor ?? '#0c1020',
  } as CSSProperties

  const webglMode = isHighlighted
    ? canUseWebGL
      ? 'live'
      : 'prebaked'
    : shouldMountWebGL
      ? 'hover-live'
      : 'prebaked'

  const dioramaReady = sphereReady || (usingPosterFallback && (posterLoaded || posterFailed))

  const triggerHoverLoad = () => {
    if (!isHighlighted && canUseWebGL) {
      onRequestHoverLoad(world.id)
    }
    preloadWorld(world.id)
  }

  return (
    <button
      type="button"
      className={`world-card${isHighlighted ? ' world-card--highlighted' : ' world-card--prebaked'}${useCollector ? ' world-card--collector' : ''}`}
      data-world={world.id}
      data-webgl-mode={webglMode}
      data-diorama-ready={dioramaReady ? 'true' : 'false'}
      style={style}
      onClick={onEnter}
      onPointerEnter={() => {
        setIsHovered(true)
        triggerHoverLoad()
      }}
      onPointerLeave={() => setIsHovered(false)}
      onFocus={() => {
        setIsFocused(true)
        triggerHoverLoad()
      }}
      onBlur={() => setIsFocused(false)}
      onTouchStart={() => triggerHoverLoad()}
      aria-label={`Enter ${world.name}: ${world.tagline}`}
    >
      <span
        className={`world-card-preview${useCollector ? ' world-card-preview--collector' : ''}`}
        ref={ref}
      >
        <span className="world-card-preview-clip">
          {showPoster && !posterFailed && (
            <img
              ref={imgRef}
              className={`world-card-preview-poster${sphereReady ? ' is-hidden' : ''}`}
              src={previewSrc}
              alt=""
              loading={usingPosterFallback ? 'eager' : 'lazy'}
              decoding="async"
              draggable={false}
              onLoad={() => {
                setPosterLoaded(true)
                if (usingPosterFallback) reportReady()
              }}
              onError={() => {
                setPosterFailed(true)
                if (usingPosterFallback) reportReady()
              }}
            />
          )}
          {posterFailed && !shouldMountWebGL && (
            <span className="world-card-preview-fallback" aria-hidden="true" />
          )}
          {shouldMountWebGL && GlassSphere && PreviewScene && (
            <span className={`world-card-sphere-layer${sphereReady ? ' is-ready' : ''}`}>
              <SphereErrorBoundary onError={handleSphereError}>
                <GlassSphere
                  rimColor={world.accentColor}
                  skyColor={world.backdropColor ?? '#0c1020'}
                  daylight={world.id === 'choco-island'}
                  eyeLevel={world.id === 'ice-island'}
                  clearcoatGlass={world.id === 'ice-island'}
                  collectorPlinth={useCollector}
                  plinthTheme={plinthTheme}
                  motionReel={reelActive}
                  paused={sphereReady && !isInView && !isHovered && !isFocused}
                  onReady={handleSphereReady}
                  onContextError={handleSphereError}
                >
                  <PreviewScene />
                </GlassSphere>
              </SphereErrorBoundary>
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
      {highlights.length > 0 && (
        <span className="world-card-meta">{highlights.join(' · ')}</span>
      )}
      <span className="world-card-tagline">{world.tagline}</span>
      <span className="world-card-enter">Enter →</span>
    </button>
  )
}

export function WorldHub({
  onEnterWorld,
  maxLiveGlobes = DEFAULT_MAX_LIVE_WEBGL,
  priorityPreload = false,
  onAllReady,
}: WorldHubProps) {
  const reducedMotion = usePrefersReducedMotion()
  const [webglSupported] = useState(() => detectWebGLSupport())
  const [reelEnabled, setReelEnabled] = useState(true)
  const [sphereComp, setSphereComp] = useState<GlassSphereComponent | null>(null)
  const [previews, setPreviews] = useState<Record<string, ComponentType>>({})
  const [loadFailed, setLoadFailed] = useState(false)
  const [readyIds, setReadyIds] = useState<Set<string>>(() => new Set())
  const allReadyFiredRef = useRef(false)
  const onAllReadyRef = useRef(onAllReady)
  onAllReadyRef.current = onAllReady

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

  // Background-preload GlassSphere + featured playable diorama chunks once the
  // landing page has painted (or immediately when priorityPreload is active).
  useEffect(() => {
    if (maxLiveGlobes <= 0 || !webglSupported) return
    if (sphereComp && [...highlightedIds].every((id) => Boolean(previews[id]))) return

    let cancelled = false
    const startLoad = () => {
      preloadFeaturedDioramas()
        .then(({ GlassSphere, previews: loaded }) => {
          if (cancelled) return
          setSphereComp(() => GlassSphere)
          setPreviews((prev) => ({ ...prev, ...loaded }))
        })
        .catch(() => {
          if (cancelled) return
          setLoadFailed(true)
        })
    }

    if (priorityPreload) {
      startLoad()
      return () => {
        cancelled = true
      }
    }

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
      cancelIdleCallback?: (id: number) => void
    }
    if (typeof win.requestIdleCallback === 'function') {
      const idleId = win.requestIdleCallback(startLoad, { timeout: 250 })
      return () => {
        cancelled = true
        win.cancelIdleCallback?.(idleId)
      }
    }
    const timer = window.setTimeout(startLoad, 80)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [maxLiveGlobes, webglSupported, priorityPreload, sphereComp, previews, highlightedIds])

  const handleRequestHoverLoad = useCallback((worldId: string) => {
    if (!webglSupported) return
    void Promise.all([loadGlassSphere(), loadWorldPreview(worldId)])
      .then(([sphereMod, previewMod]) => {
        setSphereComp((prev: GlassSphereComponent | null) => prev ?? sphereMod.GlassSphere)
        setPreviews((prev) => (prev[worldId] ? prev : { ...prev, [worldId]: previewMod.default }))
      })
      .catch(() => {})
  }, [webglSupported])

  const handleCardReady = useCallback((worldId: string) => {
    setReadyIds((prev) => {
      if (prev.has(worldId)) return prev
      const next = new Set(prev)
      next.add(worldId)
      return next
    })
  }, [])

  useEffect(() => {
    if (allReadyFiredRef.current) return
    if (maxLiveGlobes <= 0 || highlightedIds.size === 0) {
      allReadyFiredRef.current = true
      onAllReadyRef.current?.()
      return
    }
    for (const id of highlightedIds) {
      if (!readyIds.has(id)) return
    }
    allReadyFiredRef.current = true
    onAllReadyRef.current?.()
  }, [maxLiveGlobes, highlightedIds, readyIds])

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
                  ? 'Pause automatic snow-globe rotation'
                  : 'Resume automatic snow-globe rotation'
              }
            >
              {reelActive ? 'Pause spin' : 'Resume spin'}
            </button>
          )}
        </div>
        <p>
          Each snow-globe opens a full interactive 3D world built from this same profile. Drag to
          inspect, or step inside for a 1-click guided tour.
        </p>
        {worlds.length > 0 ? (
          <div className="world-grid">
            {worlds.map((world) => (
              <WorldCard
                key={world.id}
                world={world}
                isHighlighted={highlightedIds.has(world.id)}
                reelActive={reelActive}
                webglSupported={webglSupported}
                loadFailed={loadFailed}
                GlassSphere={sphereComp}
                PreviewScene={previews[world.id] ?? null}
                onRequestHoverLoad={handleRequestHoverLoad}
                onCardReady={handleCardReady}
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
