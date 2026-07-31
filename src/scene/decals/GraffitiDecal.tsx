import { useEffect, useState } from 'react'
import { CanvasTexture } from 'three'
import { createGraffitiTexture, type GraffitiIconVariant, type GraffitiKind } from './graffitiTexture'
import { registerDecalPending, resolveDecalPending } from './decalLoadTracker'

// Canvas text doesn't wait for web fonts on its own — if "Permanent
// Marker" (loaded via index.html) isn't downloaded yet the moment
// createGraffitiTexture bakes its canvas, fillText silently falls back to
// a system font and, since the texture is a one-shot bake rather than
// something redrawn every frame, it would stay that way for the rest of
// the session. document.fonts.load()/.ready guards against that — cheap
// and typically already resolved by the time a player has clicked through
// the landing page and driven up to a decal anyway.
let markerFontReady: Promise<unknown> | null = null
function loadMarkerFont() {
  if (!markerFontReady) {
    markerFontReady = document.fonts ? document.fonts.load('400 100px "Permanent Marker"').catch(() => undefined) : Promise.resolve()
  }
  return markerFontReady
}

// Every building mounts its own handful of these at once (34 across the
// island as of this world's current layout) and each bake is genuinely
// expensive — a 512x512 grain pass alone is 16k+ fillRect calls, on top of
// a hundred-plus spray dabs/strokes each building their own radial
// gradient. Baking all of them the instant their font-load promises
// resolve means every decal's effect fires in the same React commit, so
// all 34 synchronous bakes run back-to-back in one JS turn — a multi-
// second freeze right as the camera's own intro sweep (CameraRig.tsx)
// needs requestAnimationFrame to keep firing, which is the "stuck on the
// first frame" stall.
//
// A time-budgeted queue spreads the bakes out instead — but pumping it
// from requestAnimationFrame (the first thing tried here) just traded that
// freeze for laggy, stepped early motion: R3F's own render already runs
// inside the same rAF callback, so a few added ms of canvas work per tick
// was stealing straight from the frame budget the intro sweep and Car.tsx
// need to feel smooth, right when they matter most. requestIdleCallback
// instead only runs a job once the browser has already finished a frame's
// layout/paint and genuinely has spare time before the next one, so this
// stops competing with rendering at all (falls back to a short setTimeout
// on Safari, which doesn't implement it).
const requestIdle: (cb: (deadline: { timeRemaining(): number }) => void) => void =
  typeof requestIdleCallback === 'function'
    ? (cb) => requestIdleCallback(cb, { timeout: 200 })
    : (cb) => setTimeout(() => cb({ timeRemaining: () => 1 }), 32)

const textureJobQueue: (() => void)[] = []
let pumpingTextureJobs = false

function pumpTextureJobs() {
  requestIdle((deadline) => {
    while (textureJobQueue.length > 0 && deadline.timeRemaining() > 0) {
      textureJobQueue.shift()!()
    }
    if (textureJobQueue.length > 0) {
      pumpTextureJobs()
    } else {
      pumpingTextureJobs = false
    }
  })
}

function scheduleTextureJob(job: () => void) {
  textureJobQueue.push(job)
  if (!pumpingTextureJobs) {
    pumpingTextureJobs = true
    pumpTextureJobs()
  }
}

interface GraffitiDecalProps {
  kind: GraffitiKind
  /** Pass a module-level constant array, not an inline literal — this is
   * the useMemo dependency below, so a fresh array identity every render
   * would rebuild the canvas texture every render too. */
  colors: string[]
  seed?: number
  position: [number, number, number]
  rotation: [number, number, number]
  width?: number
  height?: number
  opacity?: number
  /** 'arrow'/'portal' only — see graffitiTexture.ts's GraffitiOptions.text.
   * Same rule as `colors`: pass a stable (module-level or memoized) array. */
  text?: string[]
  /** 'icon' kind only — see graffitiTexture.ts's GraffitiOptions.variant. */
  variant?: GraffitiIconVariant
  /** Canvas resolution the texture is baked at (default 384, see
   * graffitiTexture.ts). Denser pieces read crisper at a higher size. */
  size?: number
  /** For a wall that's a curved surface (the Lighthouse's tapered shaft)
   * rather than a flat one — a flat PlaneGeometry floats visibly off a
   * cylinder/cone, showing a gap at the edges instead of reading as paint
   * on the surface. Passing the wall's own local radius at the top/bottom
   * of this decal's height span (equal if the wall doesn't taper over that
   * span) swaps in a curved partial-cylinder segment sized to hug it
   * exactly instead. When set, `position` is the wall's AXIS point at the
   * decal's vertical center (x=0, z=0 in the building's local space) rather
   * than an outward-offset surface point, and `rotation`'s Y component is
   * the arc's center angle around that axis — the same Y-rotation a flat
   * decal at a second/third angle already uses, just without also needing
   * to hand-compute an offset position, since the curved geometry bakes
   * the radius in directly. */
  curve?: { radiusTop: number; radiusBottom: number }
}

// Reusable spray-paint surface: a transparent canvas texture (see
// graffitiTexture.ts) on a plane, so the underlying wall/panel color shows
// through everywhere the art doesn't paint over it, the way real spray
// paint sits on a surface rather than replacing it with a printed panel.
export function GraffitiDecal({
  kind,
  colors,
  seed = 1,
  position,
  rotation,
  width = 1.6,
  height = 1.6,
  opacity = 1,
  text,
  size,
  variant,
  curve,
}: GraffitiDecalProps) {
  const [texture, setTexture] = useState<CanvasTexture | null>(null)

  useEffect(() => {
    let cancelled = false
    let settled = false
    // Counted from the moment this effect fires, not from when the bake
    // actually starts — the font-load promise (and then the idle-callback
    // queue) both delay the real work, and ReadySignal.tsx needs to see
    // this decal as outstanding for that whole span, not just its final
    // synchronous burst.
    registerDecalPending()
    const settle = () => {
      if (settled) return
      settled = true
      resolveDecalPending()
    }
    loadMarkerFont().finally(() => {
      if (cancelled) {
        settle()
        return
      }
      scheduleTextureJob(() => {
        if (!cancelled) setTexture(createGraffitiTexture({ kind, colors, seed, text, size, variant }))
        settle()
      })
    })
    return () => {
      cancelled = true
      settle()
    }
  }, [kind, colors, seed, text, size, variant])

  if (!texture) return null

  const material = (
    <meshStandardMaterial
      map={texture}
      transparent
      opacity={opacity}
      emissive="#ffffff"
      emissiveMap={texture}
      emissiveIntensity={0.75}
      roughness={0.75}
      metalness={0}
      depthWrite={false}
      polygonOffset
      polygonOffsetFactor={-1}
    />
  )

  if (curve) {
    // thetaLength is an angle, not a length — width (an arc length in
    // world units) divides by the radius at the arc's mid-height to get
    // the angle that arc length actually sweeps at this wall's curve.
    const midRadius = (curve.radiusTop + curve.radiusBottom) / 2
    const thetaLength = width / midRadius
    return (
      <mesh position={position} rotation={rotation}>
        <cylinderGeometry args={[curve.radiusTop, curve.radiusBottom, height, 32, 1, true, -thetaLength / 2, thetaLength]} />
        {material}
      </mesh>
    )
  }

  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[width, height]} />
      {material}
    </mesh>
  )
}
