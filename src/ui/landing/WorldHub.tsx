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
import { skyForgePreviewState } from '../../worlds/aetherSkyForge/preview/skyForgePreviewState'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { detectWebGLSupport } from '../../scene/webglUtils'

type GlassSphereComponent = Awaited<ReturnType<typeof loadGlassSphere>>['GlassSphere']

const DEFAULT_MAX_LIVE_WEBGL = 4
const POSTER_RETRY_DELAYS_MS = [800, 2000]
const STAGGER_SETTLE_TIMEOUT_MS = 8000
const READY_SAFETY_TIMEOUT_MS = 2500

interface WorldHubProps {
  onEnterWorld: (worldId: string) => void
  /** Cap how many featured worlds mount live WebGL canvases at rest; remaining
   *  worlds render a prebaked preview image and mount GlassSphere on hover/focus. */
  maxLiveGlobes?: number
  /** Skip idle deferral and start fetching 3D diorama chunks immediately. */
  priorityPreload?: boolean
  /** Fired once highlighted cards have decoded their crisp snow-globe posters
   *  (or rendered their live WebGL frames). */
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
  canStaggerMount,
  reelActive,
  webglSupported,
  loadFailed,
  GlassSphere,
  PreviewScene,
  onRequestHoverLoad,
  onCardReady,
  onLiveSettled,
  onLiveActiveChange,
  onEnter,
}: {
  world: WorldEntry
  isHighlighted: boolean
  canStaggerMount: boolean
  reelActive: boolean
  webglSupported: boolean
  loadFailed: boolean
  GlassSphere: GlassSphereComponent | null
  PreviewScene: ComponentType | null
  onRequestHoverLoad: (worldId: string) => void
  onCardReady: (worldId: string) => void
  onLiveSettled: (worldId: string) => void
  onLiveActiveChange: (worldId: string, active: boolean) => void
  onEnter: () => void
}) {
  const { ref, isInView } = useInView<HTMLSpanElement>({ rootMargin: '180px' })
  const imgRef = useRef<HTMLImageElement>(null)
  const retryTimerRef = useRef<number | null>(null)
  const reportedReadyRef = useRef(false)
  const settledRef = useRef(false)

  const [isHovered, setIsHovered] = useState(false)
  const [isFocused, setIsFocused] = useState(false)
  const [liveActivated, setLiveActivated] = useState(false)
  const [posterRetry, setPosterRetry] = useState(0)
  const [posterFailed, setPosterFailed] = useState(false)
  const [posterLoaded, setPosterLoaded] = useState(false)
  const [sphereReady, setSphereReady] = useState(false)
  const [sphereLost, setSphereLost] = useState(false)
  const [sphereFailed, setSphereFailed] = useState(false)

  const useCollector = world.id === 'choco-island' || world.id === 'ice-island' || world.id === 'aether-sky-forge'
  const plinthTheme = world.id === 'choco-island' ? 'cocoa' : 'obsidian'
  const chunksReady = Boolean(GlassSphere && PreviewScene)
  const canUseWebGL = webglSupported && !loadFailed && !sphereFailed

  // Activate live WebGL immediately on hover/focus (via event handlers), or after
  // a brief 180ms settle when a highlighted globe is actually near the viewport.
  // Once activated, keep the context mounted and pause via frameloop="demand" off-screen.
  useEffect(() => {
    if (liveActivated || !canUseWebGL || !chunksReady) return
    if (isHighlighted && isInView && canStaggerMount) {
      const timer = window.setTimeout(() => setLiveActivated(true), 180)
      return () => window.clearTimeout(timer)
    }
  }, [liveActivated, canUseWebGL, chunksReady, isHighlighted, isInView, canStaggerMount])

  // Always show the crisp finished collector snow-globe PNG immediately as the
  // base layer, then cross-fade once real 3D frames are committed.
  const shouldMountWebGL = canUseWebGL && chunksReady && (liveActivated || isHovered || isFocused)
  const isLiveVisible = shouldMountWebGL && sphereReady && !sphereLost
  const showPoster = !posterFailed

  const basePreviewSrc = world.previewImage ?? `/previews/${world.id}.png`
  const previewSrc = posterRetry > 0 ? `${basePreviewSrc}?r=${posterRetry}` : basePreviewSrc
  const highlights = world.reelHighlights ?? []

  const reportReady = useCallback(() => {
    if (reportedReadyRef.current) return
    reportedReadyRef.current = true
    onCardReady(world.id)
  }, [onCardReady, world.id])

  const reportSettled = useCallback(() => {
    if (settledRef.current) return
    settledRef.current = true
    onLiveSettled(world.id)
  }, [onLiveSettled, world.id])

  // Clean up any pending poster retry timer on unmount.
  useEffect(() => {
    return () => {
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current)
        retryTimerRef.current = null
      }
    }
  }, [])

  // Detect already-cached poster images without locking failures synchronously.
  useEffect(() => {
    const img = imgRef.current
    if (img && img.complete && img.naturalWidth > 0) {
      setPosterLoaded(true)
      reportReady()
    }
  }, [previewSrc, reportReady])

  // Safety timeout so readiness is never stalled indefinitely by a slow network.
  useEffect(() => {
    if (!isHighlighted || reportedReadyRef.current) return
    const timer = window.setTimeout(() => reportReady(), READY_SAFETY_TIMEOUT_MS)
    return () => window.clearTimeout(timer)
  }, [isHighlighted, reportReady])

  // If WebGL cannot mount on a highlighted card, settle immediately so siblings aren't gated.
  useEffect(() => {
    if (!isHighlighted) return
    if (!canUseWebGL) {
      reportSettled()
    }
  }, [isHighlighted, canUseWebGL, reportSettled])

  // Prevent a slow software-GL first globe from blocking the second globe forever.
  useEffect(() => {
    if (!shouldMountWebGL || settledRef.current) return
    const timer = window.setTimeout(() => reportSettled(), STAGGER_SETTLE_TIMEOUT_MS)
    return () => window.clearTimeout(timer)
  }, [shouldMountWebGL, reportSettled])


  useEffect(() => {
    onLiveActiveChange(world.id, isLiveVisible)
  }, [world.id, isLiveVisible, onLiveActiveChange])

  useEffect(() => {
    return () => {
      onLiveActiveChange(world.id, false)
    }
  }, [world.id, onLiveActiveChange])

  const handlePosterLoad = useCallback(() => {
    setPosterFailed(false)
    setPosterLoaded(true)
    reportReady()
  }, [reportReady])

  const handlePosterError = useCallback(() => {
    if (posterRetry < POSTER_RETRY_DELAYS_MS.length) {
      const delay = POSTER_RETRY_DELAYS_MS[posterRetry]
      if (retryTimerRef.current !== null) window.clearTimeout(retryTimerRef.current)
      retryTimerRef.current = window.setTimeout(() => {
        retryTimerRef.current = null
        setPosterRetry((r) => r + 1)
      }, delay)
      return
    }
    setPosterFailed(true)
    reportReady()
  }, [posterRetry, reportReady])

  const handleSphereReady = useCallback(() => {
    setSphereLost(false)
    setSphereReady(true)
    reportReady()
    reportSettled()
  }, [reportReady, reportSettled])

  const handleBoundaryError = useCallback(() => {
    setSphereReady(false)
    setSphereFailed(true)
    reportSettled()
  }, [reportSettled])

  const handleContextLost = useCallback(() => {
    setSphereReady(false)
    setSphereLost(true)
    reportSettled()
  }, [reportSettled])

  const handleContextRestored = useCallback(() => {
    // Keep the crisp poster visible until ReadyNotifier commits 2 fresh frames.
    setSphereLost(false)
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

  const dioramaReady = posterLoaded || isLiveVisible || posterFailed

  const triggerHoverLoad = () => {
    if (canUseWebGL && chunksReady && !liveActivated) {
      setLiveActivated(true)
    }
    if (webglSupported && (!chunksReady || loadFailed)) {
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
      data-live-3d={isLiveVisible ? 'true' : 'false'}
      data-diorama-ready={dioramaReady ? 'true' : 'false'}
      style={style}
      onClick={onEnter}
      onPointerEnter={() => {
        setIsHovered(true)
        if (world.id === 'aether-sky-forge') skyForgePreviewState.hovered = true
        triggerHoverLoad()
      }}
      onPointerLeave={() => {
        setIsHovered(false)
        if (world.id === 'aether-sky-forge') skyForgePreviewState.hovered = false
      }}
      onFocus={() => {
        setIsFocused(true)
        if (world.id === 'aether-sky-forge') skyForgePreviewState.hovered = true
        triggerHoverLoad()
      }}
      onBlur={() => {
        setIsFocused(false)
        if (world.id === 'aether-sky-forge') skyForgePreviewState.hovered = false
      }}
      onTouchStart={() => triggerHoverLoad()}
      aria-label={`Enter ${world.name}: ${world.tagline}`}
    >
      <span
        className={`world-card-preview${useCollector ? ' world-card-preview--collector' : ''}`}
        ref={ref}
      >
        <span className="world-card-preview-clip">
          {showPoster && (
            <img
              ref={imgRef}
              className={`world-card-preview-poster${isLiveVisible ? ' is-hidden' : ''}`}
              src={previewSrc}
              alt=""
              loading={isHighlighted ? 'eager' : 'lazy'}
              decoding="async"
              draggable={false}
              onLoad={handlePosterLoad}
              onError={handlePosterError}
            />
          )}
          {posterFailed && !isLiveVisible && (
            <span className="world-card-preview-fallback" aria-hidden="true" />
          )}
          {shouldMountWebGL && GlassSphere && PreviewScene && (
            <span className={`world-card-sphere-layer${isLiveVisible ? ' is-ready' : ''}`}>
              <SphereErrorBoundary onError={handleBoundaryError}>
                <GlassSphere
                  rimColor={world.accentColor}
                  skyColor={world.backdropColor ?? '#0c1020'}
                  daylight={world.id === 'choco-island' || world.id === 'aether-sky-forge'}
                  lightingMood={
                    world.id === 'choco-island'
                      ? 'morning'
                      : world.id === 'aether-sky-forge'
                        ? 'daytime'
                        : 'aurora'
                  }
                  eyeLevel={world.id === 'ice-island'}
                  clearcoatGlass={true}
                  collectorPlinth={useCollector}
                  plinthTheme={plinthTheme}
                  motionReel={reelActive}
                  paused={isLiveVisible && !isInView && !isHovered && !isFocused}
                  onReady={handleSphereReady}
                  onContextError={handleContextLost}
                  onContextRestored={handleContextRestored}
                >
                  <PreviewScene />
                </GlassSphere>
              </SphereErrorBoundary>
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
  const [settledIds, setSettledIds] = useState<Set<string>>(() => new Set())
  const [liveActiveIds, setLiveActiveIds] = useState<Set<string>>(() => new Set())
  const allReadyFiredRef = useRef(false)
  const onAllReadyRef = useRef(onAllReady)
  useEffect(() => {
    onAllReadyRef.current = onAllReady
  }, [onAllReady])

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

  const highlightedOrder = useMemo(
    () => worlds.filter((w) => highlightedIds.has(w.id)).map((w) => w.id),
    [worlds, highlightedIds],
  )

  // Background-preload GlassSphere + featured playable diorama chunks once the
  // landing page has painted (or immediately when priorityPreload is active).
  useEffect(() => {
    if (maxLiveGlobes <= 0 || !webglSupported || loadFailed) return
    if (sphereComp && [...highlightedIds].every((id) => Boolean(previews[id]))) return

    let cancelled = false
    const startLoad = () => {
      preloadFeaturedDioramas()
        .then(({ GlassSphere, previews: loaded }) => {
          if (cancelled) return
          setLoadFailed(false)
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
      const idleId = win.requestIdleCallback(startLoad, { timeout: 350 })
      return () => {
        cancelled = true
        win.cancelIdleCallback?.(idleId)
      }
    }
    const timer = window.setTimeout(startLoad, 120)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [maxLiveGlobes, webglSupported, loadFailed, priorityPreload, sphereComp, previews, highlightedIds])

  const handleRequestHoverLoad = useCallback(
    (worldId: string) => {
      if (!webglSupported) return
      setLoadFailed(false)
      void Promise.all([loadGlassSphere(), loadWorldPreview(worldId)])
        .then(([sphereMod, previewMod]) => {
          setSphereComp((prev: GlassSphereComponent | null) => prev ?? sphereMod.GlassSphere)
          setPreviews((prev) => (prev[worldId] ? prev : { ...prev, [worldId]: previewMod.default }))
        })
        .catch(() => {})
    },
    [webglSupported],
  )

  const handleCardReady = useCallback((worldId: string) => {
    setReadyIds((prev) => {
      if (prev.has(worldId)) return prev
      const next = new Set(prev)
      next.add(worldId)
      return next
    })
  }, [])

  const handleLiveSettled = useCallback((worldId: string) => {
    setSettledIds((prev) => {
      if (prev.has(worldId)) return prev
      const next = new Set(prev)
      next.add(worldId)
      return next
    })
  }, [])

  const handleLiveActiveChange = useCallback((worldId: string, active: boolean) => {
    setLiveActiveIds((prev) => {
      if (prev.has(worldId) === active) return prev
      const next = new Set(prev)
      if (active) next.add(worldId)
      else next.delete(worldId)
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

  const hasLiveGlobe = liveActiveIds.size > 0

  return (
    <section id="worlds" className="landing-section" aria-labelledby="worlds-heading">
      <div className="landing-card landing-card-worlds">
        <div className="world-hub-header">
          <h2 id="worlds-heading">Explore My Worlds</h2>
          {!reducedMotion && hasLiveGlobe && (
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
        {!webglSupported && (
          <p className="world-hub-fallback-note">
            Showing crisp snow-globe artwork — interactive 3D preview requires WebGL on this device.
          </p>
        )}
        {worlds.length > 0 ? (
          <div className="world-grid">
            {worlds.map((world) => {
              const highlightIndex = highlightedOrder.indexOf(world.id)
              const canStaggerMount =
                highlightIndex <= 0 || settledIds.has(highlightedOrder[highlightIndex - 1])
              return (
                <WorldCard
                  key={world.id}
                  world={world}
                  isHighlighted={highlightIndex !== -1}
                  canStaggerMount={canStaggerMount}
                  reelActive={reelActive}
                  webglSupported={webglSupported}
                  loadFailed={loadFailed}
                  GlassSphere={sphereComp}
                  PreviewScene={previews[world.id] ?? null}
                  onRequestHoverLoad={handleRequestHoverLoad}
                  onCardReady={handleCardReady}
                  onLiveSettled={handleLiveSettled}
                  onLiveActiveChange={handleLiveActiveChange}
                  onEnter={() => onEnterWorld(world.id)}
                />
              )
            })}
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
