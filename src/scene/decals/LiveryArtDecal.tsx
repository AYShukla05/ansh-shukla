import { useEffect, useState } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'

// Two flat, sharp-edged vector graphics — clean canvas shapes with crisp
// bezier/polygon edges, no spray/dab/wobble texture. Kept out of the
// graffiti system entirely (see Car.tsx's own comment on that) since a
// spray-can renderer can't produce edges this clean.
//
// Each kind bakes TWO textures, not one: a color map (the full shape, every
// pixel opaque) and a separate, mostly-black emissive map that only lights
// up right at the hottest points — a flame's tip, a bolt's core vein. A
// single shared texture used for both (an earlier pass's approach) means
// any emissiveIntensity strong enough to make the tip actually glow lights
// the ENTIRE solid-filled shape by the same amount, and under this scene's
// aggressive Bloom (Scene.tsx: luminanceThreshold 0.15) that floods the
// whole thing to white — which is exactly what happened. Keeping intensity
// low enough to avoid that flood meant nothing glowed at all ("bland"). A
// masked glow sidesteps the tradeoff entirely: the mask is black almost
// everywhere, so intensity can go high (dramatic tip/core glow, actually
// bright enough to bloom the way real fire/lightning highlights do) while
// the base/mid color — carried by the separate, non-bloomed color map —
// stays fully legible.

type LiveryArtKind = 'flame' | 'bolt'

// Deterministic seeded PRNG (mulberry32 — a standard, public-domain
// algorithm, reimplemented fresh here rather than imported from
// graffitiTexture.ts, keeping this file's own dependency graph independent
// of the spray-can system per this file's opening comment) — used to give
// each flame tongue its own organic, non-cloned silhouette instead of every
// tongue being the exact same shape at a different scale, which is what
// made earlier passes read as mechanical/fake rather than like a real,
// hand-painted flame job (direct feedback, against real flame-job
// reference photos).
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return function rng() {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// A flame tongue's SPINE — a single cubic bezier from base (y=1) to tip
// (y≈0.05) that leans one way then curves back the other (an S-bend, not a
// straight line), which is what makes a tongue read as a flowing, licking
// flame instead of a rigid upright spike (the previous, straight-sided
// teardrop's problem, by direct feedback against real flame-job reference
// photos). Only the spine is randomized per `seed`; the color and glow
// passes each build a fresh `mulberry32(seed)` from the SAME seed and call
// this the same way, so their ribbons (see buildRibbon) always land in
// perfect alignment despite being randomized.
type Vec2 = [number, number]

function cubicPoint(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  const mt = 1 - t
  const a = mt * mt * mt
  const b = 3 * mt * mt * t
  const c = 3 * mt * t * t
  const d = t * t * t
  return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]]
}

function cubicTangent(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  const mt = 1 - t
  return [
    3 * mt * mt * (p1[0] - p0[0]) + 6 * mt * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]),
    3 * mt * mt * (p1[1] - p0[1]) + 6 * mt * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]),
  ]
}

function buildFlameSpine(rng: () => number, amt: number): [Vec2, Vec2, Vec2, Vec2] {
  const j = (mult = 1) => (rng() - 0.5) * amt * mult
  return [
    [0.3 + j(1.4), 1],
    [0.06 + j(1.8), 0.62 + j()],
    [0.58 + j(1.8), 0.3 + j()],
    [0.34 + j(1.4), 0.05 + j(0.6)],
  ]
}

interface RibbonOpts {
  baseHalf: number
  tipHalf: number
  humpCenter: number
  humpStrength: number
  /** Shifts the ribbon's centerline off the spine, as a fraction of the
   * local half-width, toward the spine's own normal direction — used to
   * pull the inner core (see INNER_RIBBON_OPTS) toward one edge instead of
   * riding dead-center, the same way a real flame job's hot highlight
   * streak runs along one edge of a lick rather than straight down its
   * middle. */
  centerOffset: number
}

const RIBBON_SAMPLES = 14

// Walks the spine and, at each sample, offsets perpendicular to its tangent
// by a width that tapers from `baseHalf` to `tipHalf` with a Gaussian bump
// around `humpCenter` (a secondary lobe partway up, echoing the way real
// flame licks fork rather than tapering to one clean point) — builds a
// simple, never-self-intersecting ribbon polygon around the curve, which
// hand-picked bezier control points kept crossing themselves into holes
// when tried directly.
function buildRibbon(spine: [Vec2, Vec2, Vec2, Vec2], opts: RibbonOpts): { left: Vec2[]; right: Vec2[] } {
  const [p0, p1, p2, p3] = spine
  const left: Vec2[] = []
  const right: Vec2[] = []
  for (let i = 0; i <= RIBBON_SAMPLES; i++) {
    const t = i / RIBBON_SAMPLES
    const [x, y] = cubicPoint(p0, p1, p2, p3, t)
    const [tx, ty] = cubicTangent(p0, p1, p2, p3, t)
    const len = Math.hypot(tx, ty) || 1
    const nx = -ty / len
    const ny = tx / len
    const hump = opts.humpStrength * Math.exp(-((t - opts.humpCenter) ** 2) / 0.04)
    const half = opts.baseHalf + (opts.tipHalf - opts.baseHalf) * t + hump
    const cx = x + nx * opts.centerOffset * half
    const cy = y + ny * opts.centerOffset * half
    right.push([cx + nx * half, cy + ny * half])
    left.push([cx - nx * half, cy - ny * half])
  }
  return { left, right }
}

function traceRibbon(ctx: CanvasRenderingContext2D, ribbon: { left: Vec2[]; right: Vec2[] }) {
  ctx.beginPath()
  ctx.moveTo(ribbon.left[0][0], ribbon.left[0][1])
  for (let i = 1; i < ribbon.left.length; i++) ctx.lineTo(ribbon.left[i][0], ribbon.left[i][1])
  for (let i = ribbon.right.length - 1; i >= 0; i--) ctx.lineTo(ribbon.right[i][0], ribbon.right[i][1])
  ctx.closePath()
}

// Outer (full silhouette) and inner (hot core) ribbon widths, shared by the
// color and glow passes so both always trace the identical polygon — the
// inner core rides toward one edge (`centerOffset`) rather than the
// spine's own centerline, so the brightest color/glow sits along one flank
// of each lick the way a photographed flame job's highlight streak does.
const OUTER_RIBBON_OPTS: RibbonOpts = { baseHalf: 0.24, tipHalf: 0.03, humpCenter: 0.52, humpStrength: 0.1, centerOffset: 0 }
const INNER_RIBBON_OPTS: RibbonOpts = { baseHalf: 0.12, tipHalf: 0.012, humpCenter: 0.58, humpStrength: 0.05, centerOffset: 0.4 }

const TONGUE_JITTER = 0.05

// One flame tongue's COLOR pass — a two-ribbon lick (see buildRibbon), each
// with a real 4-stop bottom-to-top gradient (deep -> base -> mid -> tip on
// the outer layer, mid -> tip on the inner core) rather than a flat fill or
// a simple 2-stop blend — that extra depth (a dark, almost-shadowed base
// easing through a saturated mid color before it ever reaches the bright
// tip) is what a photographed flame job's gradient actually looks like, and
// what a 2-stop version was missing. The outline is a soft, semi-transparent
// edge rather than a hard opaque stroke — a solid dark outline is what reads
// as a flat vector sticker; real airbrushed flames have soft edge shading,
// not a cartoon outline. Stamped at an arbitrary canvas position/scale/
// rotation via ctx.translate/rotate/scale, with its own seeded spine (see
// buildFlameSpine) so it doesn't look like a clone of every other tongue in
// the job.
function stampFlameTongue(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  rotate: number,
  seed: number,
  deep: string,
  base: string,
  mid: string,
  tip: string,
  outline: string,
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rotate)
  ctx.scale(scale, scale)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  const rng = mulberry32(seed)
  const spine = buildFlameSpine(rng, TONGUE_JITTER)

  // Stops pushed later than an even spread (was 0.38/0.72) — at that even
  // spread, SPRAY_YELLOW's own high luminance made yellow read as the
  // dominant color over roughly the top half of every tongue, crowding out
  // the orange a reference flame job is actually mostly made of (yellow
  // there is a narrow highlight band near the tip, not half the lick).
  const outerGradient = ctx.createLinearGradient(0, 1, 0, 0)
  outerGradient.addColorStop(0, deep)
  outerGradient.addColorStop(0.5, base)
  outerGradient.addColorStop(0.82, mid)
  outerGradient.addColorStop(1, tip)
  traceRibbon(ctx, buildRibbon(spine, OUTER_RIBBON_OPTS))
  ctx.fillStyle = outerGradient
  ctx.fill()
  ctx.globalAlpha = 0.35
  ctx.lineWidth = 0.01
  ctx.strokeStyle = outline
  ctx.stroke()
  ctx.globalAlpha = 1

  const innerGradient = ctx.createLinearGradient(0, 1, 0, 0)
  innerGradient.addColorStop(0, base)
  innerGradient.addColorStop(0.68, mid)
  innerGradient.addColorStop(1, tip)
  traceRibbon(ctx, buildRibbon(spine, INNER_RIBBON_OPTS))
  ctx.fillStyle = innerGradient
  ctx.fill()

  ctx.restore()
}

// A ribbon much wider than OUTER_RIBBON_OPTS at every point along the
// spine, filled at low alpha behind the tongue's own glow — a soft aura
// bleeding well past the sharp silhouette onto the surrounding (unpainted)
// body, the way a real flame job's reference photos show firelight
// actually spilling onto the dark paint and chrome around each lick,
// especially pooling near the base/wheel arch, rather than the glow
// stopping dead at the color pass's own edge.
const HALO_RIBBON_OPTS: RibbonOpts = { baseHalf: 0.52, tipHalf: 0.1, humpCenter: 0.52, humpStrength: 0.2, centerOffset: 0 }

// The same tongue's GLOW pass — same spine (a fresh rng seeded identically
// keeps it pixel-aligned with the color pass) and the same ribbons, plus a
// wider HALO_RIBBON_OPTS pass for the aura. Earlier passes kept this pure
// black up through most of the tongue's height, only brightening at the
// very tip — but that meant the color pass's own orange/blue was carrying
// 100% of the mid-tongue brightness on its own, so the instant the car's
// body (and this decal sitting on it) rolled into a building's shadow, the
// whole flame dimmed right along with the paint around it — a "glowing
// flame job" going flat and dark like ordinary paint is exactly what real
// flame decals never do (by direct feedback). Now the bulk of each tongue
// carries a genuine, if modest, colored glow of its own (base/mid at low
// alpha rather than literally black) so the flame keeps reading as
// self-lit regardless of the scene's own lighting — while still ramping up
// to a fully bright tip and staying well short of a full-emissiveIntensity
// flood this file's own top comment warns about.
//
// `haloColor` is passed separately from `base`/`mid` and is ALWAYS the hot
// palette's own mid tone, even for a cool (blue) tongue — a reference flame
// job's ambient bleed onto the surrounding body reads as warm firelight
// everywhere, including around the blue licks, not tinted by each lick's
// own paint color. Only the tight inner-core brightening stays true to the
// tongue's own hue (a cool tongue's own hot spot is still cyan-white, not
// orange), since that's the paint itself glowing, not light spilling onto
// neighboring surfaces.
function stampFlameTongueGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  rotate: number,
  seed: number,
  base: string,
  mid: string,
  tipGlow: string,
  haloColor: string,
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rotate)
  ctx.scale(scale, scale)

  const rng = mulberry32(seed)
  const spine = buildFlameSpine(rng, TONGUE_JITTER)

  const haloGradient = ctx.createLinearGradient(0, 1, 0, 0)
  haloGradient.addColorStop(0, `${haloColor}00`)
  haloGradient.addColorStop(0.5, `${haloColor}30`)
  haloGradient.addColorStop(1, `${haloColor}55`)
  traceRibbon(ctx, buildRibbon(spine, HALO_RIBBON_OPTS))
  ctx.fillStyle = haloGradient
  ctx.fill()

  // Same later-stop push as the color pass's own gradients (see
  // stampFlameTongue) — keeps the glow's own mid-tongue tone orange-biased
  // instead of the brighter `mid` (yellow) crowding out `base` here too.
  const glowGradient = ctx.createLinearGradient(0, 1, 0, 0)
  glowGradient.addColorStop(0, `${base}22`)
  glowGradient.addColorStop(0.78, `${mid}55`)
  glowGradient.addColorStop(1, tipGlow)
  traceRibbon(ctx, buildRibbon(spine, OUTER_RIBBON_OPTS))
  ctx.fillStyle = glowGradient
  ctx.fill()

  const innerGlowGradient = ctx.createLinearGradient(0, 1, 0, 0)
  innerGlowGradient.addColorStop(0, `${mid}33`)
  innerGlowGradient.addColorStop(0.7, `${mid}88`)
  innerGlowGradient.addColorStop(1, tipGlow)
  traceRibbon(ctx, buildRibbon(spine, INNER_RIBBON_OPTS))
  ctx.fillStyle = innerGlowGradient
  ctx.fill()

  ctx.restore()
}

// A tiny radial-gradient "ember" dot. Used on both the color pass (so it's
// visible even without Bloom) and the glow pass at full brightness — small
// and isolated enough that it doesn't flood the way a large solid fill
// does, so it can stay bright without desaturating anything around it.
function drawSpark(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  const grad = ctx.createRadialGradient(x, y, 0, x, y, r)
  grad.addColorStop(0, color)
  grad.addColorStop(1, `${color}00`)
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

// A small tapering drip hanging down from a tongue's base — the "wet paint"
// detail real airbrushed flame jobs (and the reference photo this pass is
// matching) always have, pooling right at the bottom edge near the tires.
function drawDrip(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, width: number, color: string) {
  const grad = ctx.createLinearGradient(x, y, x, y + len)
  grad.addColorStop(0, `${color}cc`)
  grad.addColorStop(0.7, `${color}66`)
  grad.addColorStop(1, `${color}00`)
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.moveTo(x - width / 2, y)
  ctx.quadraticCurveTo(x - width * 0.3, y + len * 0.6, x, y + len)
  ctx.quadraticCurveTo(x + width * 0.3, y + len * 0.6, x + width / 2, y)
  ctx.closePath()
  ctx.fill()
}

// A wide, gently wavy band hugging the bottom edge, drawn before any
// tongue — ties every tongue's base into one continuous sheet of fire (what
// a photographed flame job's rocker-panel base actually looks like) instead
// of each tongue reading as its own separate spike planted on bare paint.
function drawFlameBase(ctx: CanvasRenderingContext2D, w: number, h: number, deep: string, base: string) {
  const topY = h * 0.87
  const waveH = h * 0.09
  ctx.beginPath()
  ctx.moveTo(0, h)
  const segments = 24
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const y = topY - Math.sin(t * Math.PI * 2.6 + 1.1) * waveH - Math.sin(t * Math.PI * 6.4) * waveH * 0.35
    ctx.lineTo(t * w, y)
  }
  ctx.lineTo(w, h)
  ctx.closePath()
  const gradient = ctx.createLinearGradient(0, h, 0, topY - waveH)
  gradient.addColorStop(0, deep)
  gradient.addColorStop(1, base)
  ctx.fillStyle = gradient
  ctx.fill()
}

// The GLOW pass's own base band — same wavy bottom edge as drawFlameBase,
// but taller and fading to transparent rather than stopping at a hard top
// edge, so the panel right around the tongues' own base picks up a soft
// warm bleed (reference flame-job photos show real firelight pooling onto
// the surrounding paint/chrome right where the licks meet the rocker panel/
// wheel arch, not just the licks themselves glowing).
function drawFlameBaseGlow(ctx: CanvasRenderingContext2D, w: number, h: number, glow: string) {
  const topY = h * 0.6
  const waveH = h * 0.09
  ctx.beginPath()
  ctx.moveTo(0, h)
  const segments = 24
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const y = topY - Math.sin(t * Math.PI * 2.6 + 1.1) * waveH - Math.sin(t * Math.PI * 6.4) * waveH * 0.35
    ctx.lineTo(t * w, y)
  }
  ctx.lineTo(w, h)
  ctx.closePath()
  const gradient = ctx.createLinearGradient(0, h, 0, topY - waveH)
  gradient.addColorStop(0, `${glow}66`)
  gradient.addColorStop(1, `${glow}00`)
  ctx.fillStyle = gradient
  ctx.fill()
}

// Tongue layout shared by the color and glow passes — pulled out to a
// constant so the two can never end up with different tongues in different
// places, each with its own `seed` for the spine jitter (see
// buildFlameSpine). A dense, heavily overlapping row (10 tongues, each
// bigger than the gap to its neighbor so their silhouettes interlace rather
// than standing apart like a row of spikes — a first pass's problem),
// biggest near the start and tapering down toward the end (the way a real
// flame paint job erupts big off the front fender and trails off toward
// the rear), with much more rotation variance than that first pass had (up
// to ~16° either way) so neighboring tongues visibly cross rather than all
// leaning the same slight amount, and three of the ten (not two, and no
// longer clustered together) swapped to a cool blue palette so hot and cool
// licks interlace throughout the job instead of the cool ones reading as an
// isolated aside — all by direct feedback against real flame-job reference
// photos.
const FLAME_TONGUES = [
  { xFrac: 0.05, scaleFrac: 1.4, baseFrac: 0, rotate: -0.2, cool: false, seed: 11 },
  { xFrac: 0.15, scaleFrac: 1.24, baseFrac: 0.02, rotate: 0.26, cool: true, seed: 23 },
  { xFrac: 0.26, scaleFrac: 1.12, baseFrac: -0.015, rotate: -0.14, cool: false, seed: 37 },
  { xFrac: 0.36, scaleFrac: 1.0, baseFrac: 0.015, rotate: 0.28, cool: false, seed: 47 },
  { xFrac: 0.46, scaleFrac: 0.88, baseFrac: 0, rotate: -0.24, cool: true, seed: 59 },
  { xFrac: 0.56, scaleFrac: 0.76, baseFrac: 0.02, rotate: 0.18, cool: false, seed: 71 },
  { xFrac: 0.66, scaleFrac: 0.62, baseFrac: -0.01, rotate: -0.26, cool: false, seed: 83 },
  { xFrac: 0.76, scaleFrac: 0.5, baseFrac: 0.015, rotate: 0.22, cool: true, seed: 97 },
  { xFrac: 0.86, scaleFrac: 0.38, baseFrac: 0, rotate: -0.18, cool: false, seed: 109 },
  { xFrac: 0.95, scaleFrac: 0.27, baseFrac: 0.01, rotate: 0.12, cool: false, seed: 131 },
] as const

const FLAME_SPARKS = [
  { xFrac: 0.09, yFrac: 0.05, rFrac: 0.11, hot: true },
  { xFrac: 0.22, yFrac: 0.02, rFrac: 0.08, hot: true },
  { xFrac: 0.35, yFrac: 0.08, rFrac: 0.06, hot: false },
  { xFrac: 0.5, yFrac: 0.12, rFrac: 0.06, hot: true },
  { xFrac: 0.63, yFrac: 0.18, rFrac: 0.05, hot: true },
  { xFrac: 0.74, yFrac: 0.24, rFrac: 0.045, hot: false },
] as const

// A few drips hanging from tongue bases near the bottom edge — the "wet
// paint pooling near the tire" detail the reference photo has. `xFrac` is
// deliberately near a couple of the FLAME_TONGUES' own xFrac values so
// they read as dripping off those specific licks rather than floating
// independently.
const FLAME_DRIPS = [
  { xFrac: 0.06, lenFrac: 0.22, widthFrac: 0.05, hot: true },
  { xFrac: 0.15, lenFrac: 0.14, widthFrac: 0.035, hot: true },
  { xFrac: 0.3, lenFrac: 0.18, widthFrac: 0.04, hot: false },
  { xFrac: 0.44, lenFrac: 0.1, widthFrac: 0.03, hot: true },
] as const

// Which end is "the front" once mounted is handled entirely by Car.tsx's
// FLAME_PLACEMENTS (position + rotation + flip); everything here only
// cares about local canvas space.
function drawFlameJobColor(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  hotDeep: string,
  hotBase: string,
  hotMid: string,
  hotTip: string,
  coolDeep: string,
  coolBase: string,
  coolTip: string,
  outline: string,
) {
  const baseY = h * 0.97
  drawFlameBase(ctx, w, h, hotDeep, hotBase)
  for (const t of FLAME_TONGUES) {
    const scale = t.scaleFrac * h
    const tongueBaseY = baseY + t.baseFrac * h
    // (x, y) passed to stampFlameTongue is where LOCAL (0,0) lands — the
    // tip, not the base (the base is at local y=1, i.e. y+scale after
    // scaling) — so the translate has to back off by `scale` to keep the
    // base pinned near tongueBaseY regardless of this tongue's size.
    if (t.cool) {
      stampFlameTongue(ctx, t.xFrac * w, tongueBaseY - scale, scale, t.rotate, t.seed, coolDeep, coolBase, coolTip, hotTip, outline)
    } else {
      stampFlameTongue(ctx, t.xFrac * w, tongueBaseY - scale, scale, t.rotate, t.seed, hotDeep, hotBase, hotMid, hotTip, outline)
    }
  }
  for (const s of FLAME_SPARKS) {
    drawSpark(ctx, w * s.xFrac, h * s.yFrac, h * s.rFrac, s.hot ? hotTip : coolTip)
  }
  for (const d of FLAME_DRIPS) {
    drawDrip(ctx, w * d.xFrac, baseY, h * d.lenFrac, h * d.widthFrac, d.hot ? hotBase : coolBase)
  }
}

function drawFlameJobGlow(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  hotBase: string,
  hotMid: string,
  hotTip: string,
  coolBase: string,
  coolTip: string,
) {
  const baseY = h * 0.97
  drawFlameBaseGlow(ctx, w, h, hotMid)
  for (const t of FLAME_TONGUES) {
    const scale = t.scaleFrac * h
    const tongueBaseY = baseY + t.baseFrac * h
    if (t.cool) {
      stampFlameTongueGlow(ctx, t.xFrac * w, tongueBaseY - scale, scale, t.rotate, t.seed, coolBase, coolTip, hotTip, hotMid)
    } else {
      stampFlameTongueGlow(ctx, t.xFrac * w, tongueBaseY - scale, scale, t.rotate, t.seed, hotBase, hotMid, hotTip, hotMid)
    }
  }
  for (const s of FLAME_SPARKS) {
    drawSpark(ctx, w * s.xFrac, h * s.yFrac, h * s.rFrac, s.hot ? hotTip : coolTip)
  }
}

// A classic 7-point zigzag bolt polygon — deliberately not a curved shape
// (unlike the flame) since a bolt's whole visual identity is sharp angles.
const BOLT_POINTS: [number, number][] = [
  [0.58, 0.02],
  [0.22, 0.52],
  [0.42, 0.52],
  [0.18, 0.98],
  [0.78, 0.4],
  [0.56, 0.4],
]

function tracePolygon(ctx: CanvasRenderingContext2D, pts: [number, number][], size: number) {
  ctx.beginPath()
  ctx.moveTo(pts[0][0] * size, pts[0][1] * size)
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] * size, pts[i][1] * size)
  ctx.closePath()
}

function polygonCentroid(pts: [number, number][]): [number, number] {
  const cx = pts.reduce((sum, p) => sum + p[0], 0) / pts.length
  const cy = pts.reduce((sum, p) => sum + p[1], 0) / pts.length
  return [cx, cy]
}

const BOLT_CENTROID = polygonCentroid(BOLT_POINTS)
// Covers the farthest BOLT_POINTS vertex from the centroid (≈0.58 in unit
// space) with a little headroom, so `deep` actually reaches the shape's own
// corners instead of the gradient maxing out at `primary` short of the edge.
const BOLT_GRADIENT_RADIUS = 0.62

// A real bolt of lightning photographs as a blinding white-hot core that
// fades outward through yellow and gold before it ever reaches its own
// silhouette edge — a flat single-color fill (an earlier pass's approach)
// reads as a flat vector sticker next to that. A radial gradient centered
// on the polygon's own centroid gives that same core-to-edge falloff
// without needing a second nested shape the way the flame's outer/inner
// ribbons do — a bolt's zigzag silhouette is already dramatic on its own.
function drawBoltColor(ctx: CanvasRenderingContext2D, size: number, deep: string, primary: string, secondary: string, highlight: string, outline: string) {
  tracePolygon(ctx, BOLT_POINTS, size)
  const [cx, cy] = BOLT_CENTROID
  const gradient = ctx.createRadialGradient(cx * size, cy * size, 0, cx * size, cy * size, size * BOLT_GRADIENT_RADIUS)
  gradient.addColorStop(0, highlight)
  gradient.addColorStop(0.35, secondary)
  gradient.addColorStop(0.7, primary)
  gradient.addColorStop(1, deep)
  ctx.fillStyle = gradient
  ctx.fill()
  ctx.lineJoin = 'miter'
  ctx.lineWidth = size * 0.022
  ctx.strokeStyle = outline
  ctx.stroke()
}

// Real lightning photographs almost always show a blindingly white-hot
// core vein with a softer colored corona around it — this is that, rather
// than lighting the whole bolt evenly: BOLT_POINTS scaled in toward the
// shape's own centroid traces a smaller, similarly-shaped bolt nested
// inside the full one, filled bright white on an otherwise black canvas.
function insetPolygon(pts: [number, number][], factor: number): [number, number][] {
  const [cx, cy] = polygonCentroid(pts)
  return pts.map(([x, y]) => [cx + (x - cx) * factor, cy + (y - cy) * factor])
}

const BOLT_CORE_POINTS = insetPolygon(BOLT_POINTS, 0.55)

// The core vein glows at full brightness as before, but now the full bolt
// silhouette also throws a soft, low-alpha corona behind it — a grander,
// more electric bloom around the whole zigzag rather than just its tight
// core, while staying faint enough not to flood the shape to white the way
// this file's own top comment warns a shared/overbright glow map would.
function drawBoltGlow(ctx: CanvasRenderingContext2D, size: number, corona: string, core: string) {
  tracePolygon(ctx, BOLT_POINTS, size)
  ctx.globalAlpha = 0.3
  ctx.fillStyle = corona
  ctx.fill()
  ctx.globalAlpha = 1

  tracePolygon(ctx, BOLT_CORE_POINTS, size)
  ctx.fillStyle = core
  ctx.fill()
}

// See this file's own top comment for why color and glow are always two
// separate canvases rather than one texture reused for both map and
// emissiveMap. Ratio matches Car.tsx's FLAME_PLACEMENTS decal size
// (width=0.8, height=0.26, bounded to the real chassis panel => ~3.1:1).
const FLAME_CANVAS_WIDTH = 740
const FLAME_CANVAS_HEIGHT = 240
const BOLT_CANVAS_SIZE = 320

function createLiveryArtTextures(
  kind: LiveryArtKind,
  deep: string,
  primary: string,
  secondary: string,
  highlight: string,
  coolDeep: string,
  coolPrimary: string,
  coolTip: string,
  outline: string,
): { map: CanvasTexture; emissiveMap: CanvasTexture } {
  const colorCanvas = document.createElement('canvas')
  const glowCanvas = document.createElement('canvas')
  const colorCtx = colorCanvas.getContext('2d')
  const glowCtx = glowCanvas.getContext('2d')

  if (kind === 'flame') {
    colorCanvas.width = glowCanvas.width = FLAME_CANVAS_WIDTH
    colorCanvas.height = glowCanvas.height = FLAME_CANVAS_HEIGHT
    if (colorCtx) drawFlameJobColor(colorCtx, FLAME_CANVAS_WIDTH, FLAME_CANVAS_HEIGHT, deep, primary, secondary, highlight, coolDeep, coolPrimary, coolTip, outline)
    if (glowCtx) drawFlameJobGlow(glowCtx, FLAME_CANVAS_WIDTH, FLAME_CANVAS_HEIGHT, primary, secondary, highlight, coolPrimary, coolTip)
  } else {
    colorCanvas.width = glowCanvas.width = BOLT_CANVAS_SIZE
    colorCanvas.height = glowCanvas.height = BOLT_CANVAS_SIZE
    if (colorCtx) drawBoltColor(colorCtx, BOLT_CANVAS_SIZE, deep, primary, secondary, highlight, outline)
    if (glowCtx) drawBoltGlow(glowCtx, BOLT_CANVAS_SIZE, secondary, highlight)
  }

  const map = new CanvasTexture(colorCanvas)
  map.colorSpace = SRGBColorSpace
  map.needsUpdate = true
  const emissiveMap = new CanvasTexture(glowCanvas)
  emissiveMap.colorSpace = SRGBColorSpace
  emissiveMap.needsUpdate = true
  return { map, emissiveMap }
}

interface LiveryArtDecalProps {
  kind: LiveryArtKind
  /** The darkest gradient stop: 'flame''s shadowed tongue base, or the
   * outer edge a bolt's radial gradient fades down to. A photographed flame
   * job (or a real bolt's own corona falloff) runs dark-to-bright over
   * several stops, not a flat color or a 2-stop blend; this is the first of
   * those stops. Defaults to `primary` (no distinct dark edge/base) if
   * omitted. */
  deep?: string
  primary: string
  /** The gradient's middle stop: 'flame''s hot tip/inner-base color, or a
   * bolt's ring between its white-hot core and its outer edge. */
  secondary?: string
  /** The hottest stop (white core) and the glow color both hot and cool
   * flame tongue tips bloom with, or a bolt's own white-hot core (both its
   * color-pass center and its glow-pass core vein). */
  highlight?: string
  /** 'flame' only — the cool tongues' own dark base stop, mirroring `deep`.
   * Defaults to `coolPrimary` if omitted. Ignored for 'bolt'. */
  coolDeep?: string
  /** 'flame' only — base color for the cool-toned tongues mixed into the
   * job (see FLAME_TONGUES). Defaults to `primary` (no cool tongues
   * visually distinct) if omitted. Ignored for 'bolt'. */
  coolPrimary?: string
  /** 'flame' only — tip color for the cool-toned tongues. Defaults to
   * `highlight`. Ignored for 'bolt'. */
  coolTip?: string
  outline: string
  position: [number, number, number]
  rotation: [number, number, number]
  width?: number
  height?: number
  /** Mirrors the plane on local X. The flame's lean is a deliberate world-
   * space direction (both flanks should sweep the same way, toward the
   * tail) — a plain rotation can't flip that on its own, only a mirror can,
   * so whichever flank would otherwise lean the wrong way needs this. */
  flip?: boolean
}

export function LiveryArtDecal({
  kind,
  deep,
  primary,
  secondary = primary,
  highlight = secondary,
  coolDeep,
  coolPrimary = primary,
  coolTip = highlight,
  outline,
  position,
  rotation,
  width = 0.4,
  height = 0.4,
  flip = false,
}: LiveryArtDecalProps) {
  const resolvedDeep = deep ?? primary
  const resolvedCoolDeep = coolDeep ?? coolPrimary
  const [textures, setTextures] = useState<{ map: CanvasTexture; emissiveMap: CanvasTexture } | null>(null)

  useEffect(() => {
    setTextures(createLiveryArtTextures(kind, resolvedDeep, primary, secondary, highlight, resolvedCoolDeep, coolPrimary, coolTip, outline))
  }, [kind, resolvedDeep, primary, secondary, highlight, resolvedCoolDeep, coolPrimary, coolTip, outline])

  if (!textures) return null

  return (
    <mesh position={position} rotation={rotation} scale={[flip ? -1 : 1, 1, 1]}>
      <planeGeometry args={[width, height]} />
      {/* emissiveMap is the separate, mostly-black glow texture (see this
          file's top comment) — not the same texture as `map` — which is
          what lets emissiveIntensity go this high (grand, actually-bright
          tip/core glow) without flooding the whole solid-filled shape to
          white the way a shared texture did under this scene's aggressive
          Bloom (Scene.tsx: luminanceThreshold 0.15). */}
      <meshStandardMaterial
        map={textures.map}
        transparent
        emissive="#ffffff"
        emissiveMap={textures.emissiveMap}
        // Flame kept modest — the glow gradient now lights up most of each
        // tongue (see stampFlameTongueGlow's own comment), not just the
        // tip, so the old 2.6 pushed that whole colored area toward blown-
        // out white under Bloom instead of reading as a warm, colored
        // glow, and even 1.4 still read too bright/washed once stacked on
        // top of the color pass's own already-bright diffuse response in
        // direct light. 1.0 keeps the tip the clear brightest point and the
        // rest of the tongue a genuine medium glow rather than crowding
        // toward white.
        emissiveIntensity={kind === 'flame' ? 1.0 : 2.4}
        roughness={0.75}
        metalness={0}
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-1}
      />
    </mesh>
  )
}
