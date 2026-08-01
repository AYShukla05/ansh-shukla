import { CanvasTexture, SRGBColorSpace } from 'three'

// Shared cool/neon spray-paint palette, pulled from the colors already used
// across Night Island (buildingLayout.ts's teal/blue, the ambient
// lavender/violet accents in Ambience.tsx/AchievementsPlaque.tsx) plus one
// neon magenta added for a true "spray can" pop — kept cool-toned rather
// than warm so it doesn't fight the world's established mood.
export const SPRAY_TEAL = '#22d3c8'
export const SPRAY_BLUE = '#3b82f6'
export const SPRAY_VIOLET = '#8b5cf6'
export const SPRAY_MAGENTA = '#e879f9'
export const SPRAY_HIGHLIGHT = '#eafcff'
export const SPRAY_PALETTE = [SPRAY_TEAL, SPRAY_BLUE, SPRAY_VIOLET, SPRAY_MAGENTA]

// Dominant-contrast palette — per direct feedback, treating these as a small
// accent (~10-20%) against a cool base read as washed out. The rule now:
// whichever color genuinely contrasts a wall's own base tone (its
// buildingLayout.ts config.color) is the color that should DOMINATE the
// paint content itself — main lettering fills, large splatter fields, major
// icon fills — at roughly a 50/60% share, not a highlight dab. The base tone
// doesn't vanish; it anchors the piece as the shadow/outline/secondary-fill
// layer underneath (see GraffitiOptions' [primary, secondary, ...] ordering
// and scatterSecondaryFill's palette weighting below). For a cool base
// (blue/purple/teal), the dominant contrast is warm — SPRAY_YELLOW/
// SPRAY_ORANGE/SPRAY_LIME. For a base that's already warm/bright (About's
// amber, Projects' rose, Contact's red), the dominant contrast flips to a
// cool or otherwise genuinely-opposite bright tone instead — SPRAY_CYAN,
// SPRAY_TEAL, SPRAY_GREEN — rather than defaulting to yellow-on-everything.
// Each building picks its own pairing at the call site (Building.tsx); this
// file just supplies the palette every pairing draws from.
export const SPRAY_YELLOW = '#ffe135'
export const SPRAY_ORANGE = '#ff5e1a'
export const SPRAY_LIME = '#a8e62d'
export const SPRAY_CYAN = '#22d3ee'
export const SPRAY_GREEN = '#22c55e'

// Extra hues purely for range/richness across the island — per direct
// feedback that reusing the same handful of colors on every wall reads
// flat. Each is still a genuine, distinct hue (not a tint/shade of an
// existing constant), so a building's 3-4 color slots can pull from a much
// wider wheel than "one warm + one cool" without any of them reading as a
// near-duplicate of another wall's palette.
export const SPRAY_GOLD = '#f5c518'
export const SPRAY_SKY = '#38bdf8'
export const SPRAY_PURPLE = '#a855f7'
export const SPRAY_CORAL = '#fb6f5c'
export const SPRAY_MINT = '#34e5b0'
export const SPRAY_ROSE = '#fb7185'

export type GraffitiKind = 'arrow' | 'portal' | 'tag' | 'mural' | 'icon'

// 'icon' kind's silhouette choices — bold single-subject stencil pieces
// (the "someone hit this wall with a paw-print/lightning-bolt stencil"
// motif real graffiti walls are full of) rather than another copy of the
// artist's own "ANSH" signature (that's the `mural` kind's job, and stays
// specific to the Garage — the artist's own home base — so it doesn't read
// as the same tag pasted identically across all 5 other buildings). A wide
// pool (12, not just a handful) so a building with several painted walls
// doesn't repeat the same silhouette twice.
export type GraffitiIconVariant =
  | 'star'
  | 'bolt'
  | 'bird'
  | 'paw'
  | 'crown'
  | 'heart'
  | 'moon'
  | 'diamond'
  | 'wave'
  | 'musicNote'
  | 'flower'
  | 'skull'
  | 'sun'
  | 'cloud'
  | 'rocket'
  | 'anchor'
  | 'ghost'
  | 'planet'
  | 'speechBubble'
  | 'shell'
  | 'camera'
  | 'peace'
  | 'cassette'
  | 'fish'
  | 'palmTree'
  | 'umbrella'
  | 'mushroom'

export interface GraffitiOptions {
  kind: GraffitiKind
  /** [primary, secondary, accent, highlight] — later entries fall back to
   * earlier ones when omitted, so a 1-2 color array still works. */
  colors: string[]
  seed?: number
  size?: number
  /** 'arrow'/'portal' only — the instructional phrase, one string per
   * line (e.g. ['WASD', 'TO DRIVE']). Device-aware text is the caller's
   * job (see Building.tsx's touch detection); this just renders whatever
   * lines it's given. Falls back to a keyboard-phrasing default so other
   * kinds/callers that don't pass it are unaffected. */
  text?: string[]
  /** 'icon' kind only — which silhouette to draw. Defaults to 'star'. */
  variant?: GraffitiIconVariant
}

/** A rectangle in canvas-space that secondary fill should stay clear of
 * (or mostly clear of) so it doesn't crowd the piece it surrounds. */
interface ExcludeZone {
  x: number
  y: number
  w: number
  h: number
}

type Rng = () => number

// Deterministic per-instance PRNG (mulberry32) rather than Math.random —
// two GraffitiDecal instances with the same seed render identically, and
// different seeds (see Building.tsx/Car.tsx call sites) give each tag its
// own scatter pattern without needing to store generated bitmaps anywhere.
function mulberry32(seed: number): Rng {
  let a = seed >>> 0
  return function rng() {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hexToRgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

// A darker echo of a color, used for the offset shadow pass below — a
// desaturated/darkened flat tone rather than an alpha reduction, since the
// spray primitives already set their own internal globalAlpha values (which
// would just clobber an alpha applied by the caller instead of multiplying
// with it).
function darken(hex: string, factor: number): string {
  const n = parseInt(hex.slice(1), 16)
  const r = Math.round(((n >> 16) & 255) * factor)
  const g = Math.round(((n >> 8) & 255) * factor)
  const b = Math.round((n & 255) * factor)
  return `rgb(${r}, ${g}, ${b})`
}

// --- Deterministic value noise --------------------------------------------
// A small hash-based lattice noise (smooth-interpolated between pseudo-
// random grid points) — stands in for Perlin/simplex without pulling in a
// dependency for the two things this file needs continuous noise for:
// hand-drawn wobble along a path, and the grain pass. Deliberately a
// separate deterministic hash keyed on (x, y, seed) rather than drawing
// from the sequential mulberry32 rng — that lets wobble/grain sample the
// same field at arbitrary, possibly-revisited coordinates (e.g. a path's
// point 3 and the grain pass both querying near the same spot) and get
// smoothly-related values, which a sequential draw-once RNG can't do.
function hash2D(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2246822519)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h = (h ^ (h >>> 16)) >>> 0
  return h / 4294967296
}

function smoothStep(t: number): number {
  return t * t * (3 - 2 * t)
}

function valueNoise2D(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const sx = smoothStep(x - x0)
  const sy = smoothStep(y - y0)
  const n00 = hash2D(x0, y0, seed)
  const n10 = hash2D(x0 + 1, y0, seed)
  const n01 = hash2D(x0, y0 + 1, seed)
  const n11 = hash2D(x0 + 1, y0 + 1, seed)
  const ix0 = n00 + (n10 - n00) * sx
  const ix1 = n01 + (n11 - n01) * sx
  return ix0 + (ix1 - ix0) * sy
}

// Perturbs an already-built point array with smooth, spatially-correlated
// jitter (not independent per-point noise, which would just look jagged) —
// the actual hand-drawn imperfection: the shapes underneath the spray dabs
// stop being mathematically exact lines/circles/triangles.
function wobblePath(pts: [number, number][], noiseSeed: number, strength: number): [number, number][] {
  return pts.map(([x, y], i) => {
    const n1 = valueNoise2D(i * 0.4, 0, noiseSeed) - 0.5
    const n2 = valueNoise2D(i * 0.4, 11.7, noiseSeed) - 0.5
    return [x + n1 * strength * 2, y + n2 * strength * 2] as [number, number]
  })
}

// Same idea as wobblePath, but for a straight segment that doesn't have
// intermediate points yet — resamples it into several points first so the
// wobble has something to bend, then tapers the wobble to zero at both
// ends so it still joins cleanly wherever the segment meets another shape
// (an arrow shaft meeting its head, say).
function wobbleLine(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  segments: number,
  noiseSeed: number,
  strength: number,
): [number, number][] {
  const pts: [number, number][] = []
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const bx = x0 + (x1 - x0) * t
    const by = y0 + (y1 - y0) * t
    const n1 = valueNoise2D(t * 4, 0, noiseSeed) - 0.5
    const n2 = valueNoise2D(t * 4, 5.3, noiseSeed) - 0.5
    const taper = Math.sin(Math.PI * t)
    pts.push([bx + n1 * strength * 2 * taper, by + n2 * strength * 2 * taper])
  }
  return pts
}

// A single soft radial "spray dab" — the base unit every shape below is
// built from, standing in for one pass of a spray can's own particle cone
// instead of a hard-edged vector fill.
function sprayDab(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number) {
  const grad = ctx.createRadialGradient(x, y, 0, x, y, r)
  grad.addColorStop(0, hexToRgba(color, alpha))
  grad.addColorStop(1, hexToRgba(color, 0))
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

// Strokes a path (a tag's outline, an arrow shaft) as three layered passes —
// a wide, sparse, low-alpha "overspray" halo; a tighter, denser body of
// dabs; and a thin solid core — the combination that actually reads as
// spray paint rather than a clean vector line.
function sprayStroke(ctx: CanvasRenderingContext2D, pts: [number, number][], width: number, color: string, rng: Rng) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i]
    const [x1, y1] = pts[i + 1]
    const segLen = Math.hypot(x1 - x0, y1 - y0)

    const haloCount = Math.max(1, Math.round((segLen * width) / 90))
    for (let j = 0; j < haloCount; j++) {
      const t = rng()
      const x = x0 + (x1 - x0) * t + (rng() - 0.5) * width * 1.8
      const y = y0 + (y1 - y0) * t + (rng() - 0.5) * width * 1.8
      sprayDab(ctx, x, y, width * (0.5 + rng() * 0.6), color, 0.03 + rng() * 0.05)
    }

    const bodyCount = Math.max(2, Math.round((segLen * width) / 28))
    for (let j = 0; j < bodyCount; j++) {
      const t = rng()
      const x = x0 + (x1 - x0) * t + (rng() - 0.5) * width * 0.8
      const y = y0 + (y1 - y0) * t + (rng() - 0.5) * width * 0.8
      sprayDab(ctx, x, y, width * (0.35 + rng() * 0.35), color, 0.18 + rng() * 0.22)
    }
  }

  ctx.strokeStyle = color
  ctx.lineWidth = width * 0.55
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.globalAlpha = 0.85
  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
  ctx.stroke()
  ctx.globalAlpha = 1
}

// Two-pass version of sprayStroke — a darker, offset copy laid down first,
// then the real stroke on top, so the piece reads as multiple overlapping
// passes with real depth instead of one flat glowing line. The explicit
// "2 colors minimum, base layer behind main" cue.
function sprayStrokeLayered(
  ctx: CanvasRenderingContext2D,
  pts: [number, number][],
  width: number,
  color: string,
  rng: Rng,
  offset = 6,
) {
  const shadowColor = darken(color, 0.42)
  const shadowPts = pts.map(([x, y]) => [x + offset, y + offset * 0.7] as [number, number])
  sprayStroke(ctx, shadowPts, width, shadowColor, rng)
  sprayStroke(ctx, pts, width, color, rng)
}

// Fills a closed shape (an arrowhead, a star) the same "sprayed through a
// stencil" way: a faint unclipped halo bleeding just past the shape's own
// edge, then a solid-ish clipped fill textured with extra dabs on top.
function sprayFillShape(
  ctx: CanvasRenderingContext2D,
  pathFn: (ctx: CanvasRenderingContext2D) => void,
  bbox: { x: number; y: number; w: number; h: number },
  color: string,
  rng: Rng,
) {
  const haloCount = Math.round((bbox.w + bbox.h) * 0.3)
  for (let i = 0; i < haloCount; i++) {
    const x = bbox.x + rng() * bbox.w + (rng() - 0.5) * 20
    const y = bbox.y + rng() * bbox.h + (rng() - 0.5) * 20
    sprayDab(ctx, x, y, 4 + rng() * 7, color, 0.05 * (0.4 + rng() * 0.6))
  }

  ctx.save()
  pathFn(ctx)
  ctx.clip()
  ctx.globalAlpha = 0.7
  ctx.fillStyle = color
  ctx.fillRect(bbox.x - 4, bbox.y - 4, bbox.w + 8, bbox.h + 8)
  ctx.globalAlpha = 1
  const dabCount = Math.round(bbox.w * bbox.h * 0.012)
  for (let i = 0; i < dabCount; i++) {
    const x = bbox.x + rng() * bbox.w
    const y = bbox.y + rng() * bbox.h
    sprayDab(ctx, x, y, 3 + rng() * 5, color, 0.15 + rng() * 0.25)
  }
  ctx.restore()
}

// Layered-shadow version of sprayFillShape, same idea as sprayStrokeLayered.
function sprayFillShapeLayered(
  ctx: CanvasRenderingContext2D,
  pathFn: (ctx: CanvasRenderingContext2D) => void,
  bbox: { x: number; y: number; w: number; h: number },
  color: string,
  rng: Rng,
  offset = 6,
) {
  const shadowColor = darken(color, 0.42)
  ctx.save()
  ctx.translate(offset, offset * 0.7)
  sprayFillShape(ctx, pathFn, bbox, shadowColor, rng)
  ctx.restore()
  sprayFillShape(ctx, pathFn, bbox, color, rng)
}

// A tapering paint drip running down from (x, y) — the one detail that most
// reads as "wet spray paint" rather than a printed sticker.
function drip(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, width: number, color: string, rng: Rng) {
  const wobble = (rng() - 0.5) * width * 0.6
  const grad = ctx.createLinearGradient(x, y, x + wobble * 0.3, y + len)
  grad.addColorStop(0, hexToRgba(color, 0.55))
  grad.addColorStop(0.7, hexToRgba(color, 0.32))
  grad.addColorStop(1, hexToRgba(color, 0))
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.moveTo(x - width / 2, y)
  ctx.quadraticCurveTo(x + wobble * 0.5, y + len * 0.5, x + wobble * 0.2, y + len * 0.85)
  ctx.quadraticCurveTo(x + wobble * 0.1, y + len, x, y + len)
  ctx.quadraticCurveTo(x - wobble * 0.1, y + len, x - wobble * 0.2, y + len * 0.85)
  ctx.quadraticCurveTo(x - wobble * 0.5, y + len * 0.5, x + width / 2, y)
  ctx.closePath()
  ctx.fill()
  if (rng() > 0.4) sprayDab(ctx, x + wobble * 0.2, y + len, width * 0.8, color, 0.3)
}

function starPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points: number,
  rotation: number,
  rng?: Rng,
) {
  ctx.beginPath()
  for (let i = 0; i < points * 2; i++) {
    const baseR = i % 2 === 0 ? outerR : innerR
    // A hand-cut stencil's points are never perfectly even — a little
    // per-vertex radius/angle jitter keeps the star from reading as a
    // precise vector polygon.
    const r = rng ? baseR * (0.88 + rng() * 0.24) : baseR
    const a = rotation + (Math.PI / points) * i + (rng ? (rng() - 0.5) * 0.06 : 0)
    const x = cx + Math.cos(a) * r
    const y = cy + Math.sin(a) * r
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
}

function trianglePath(ctx: CanvasRenderingContext2D, pts: [number, number][]) {
  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
  ctx.closePath()
}

// Light ambient overspray scattered across the whole tile — real spray
// paint always leaves a faint mist beyond the tag itself; without this the
// art reads as a sticker floating on the wall instead of paint applied to it.
function scatterOverspray(ctx: CanvasRenderingContext2D, size: number, rng: Rng, colors: string[], count: number) {
  for (let i = 0; i < count; i++) {
    const color = colors[Math.floor(rng() * colors.length)]
    sprayDab(ctx, rng() * size, rng() * size, 1.5 + rng() * 4, color, 0.04 + rng() * 0.08)
  }
}

// A fine mottled grain over the whole tile, simulating paint sitting on a
// rough wall rather than floating flat. Composited with 'source-atop' so it
// only tints pixels that already carry paint alpha — GraffitiDecal relies
// on everywhere else staying fully transparent so the wall shows through,
// and a naive full-opacity noise pass would break that.
function applyGrainOverlay(ctx: CanvasRenderingContext2D, size: number, noiseSeed: number) {
  ctx.save()
  ctx.globalCompositeOperation = 'source-atop'
  const cell = 4
  const freq = 0.14
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const n = valueNoise2D(x * freq, y * freq, noiseSeed)
      const shade = n > 0.5 ? 255 : 0
      const alpha = 0.04 + Math.abs(n - 0.5) * 0.16
      ctx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, ${alpha})`
      ctx.fillRect(x, y, cell, cell)
    }
  }
  ctx.restore()
}

// The thick dark "cap" outline every piece below gets first — the actual
// thing that makes it read as a real spray-can bubble-letter tag (per
// direct photo reference) instead of a soft glow-shape: a hard, near-black
// silhouette underneath the color, the same way a can of black first,
// color second is how these actually get painted.
const OUTLINE_DARK = '#0b0c14'

function outlinedStroke(ctx: CanvasRenderingContext2D, pts: [number, number][], width: number, fillColor: string, rng: Rng) {
  ctx.save()
  ctx.strokeStyle = OUTLINE_DARK
  ctx.lineWidth = width * 1.55
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
  ctx.stroke()
  ctx.restore()
  sprayStroke(ctx, pts, width, fillColor, rng)
}

function outlinedFillShape(
  ctx: CanvasRenderingContext2D,
  pathFn: (ctx: CanvasRenderingContext2D) => void,
  bbox: { x: number; y: number; w: number; h: number },
  fillColor: string,
  rng: Rng,
  outlineWidth: number,
) {
  ctx.save()
  pathFn(ctx)
  ctx.strokeStyle = OUTLINE_DARK
  ctx.lineWidth = outlineWidth
  ctx.lineJoin = 'round'
  ctx.stroke()
  ctx.restore()
  sprayFillShape(ctx, pathFn, bbox, fillColor, rng)
}

// Bold graffiti tag lettering — a genuine spray-can word rather than an
// abstract glow-shape, per direct reference to real graffiti/street-art
// photos (thick dark cap outline, bright sprayed fill, a wet gloss
// highlight, drips). Rendered as native canvas text (Impact/Arial Black —
// near-universal system fonts, no font file to ship) rather than hand-built
// letterform paths, then given the same halo/outline/clipped-spray-fill
// treatment as everything else here, using the same 'source-atop' trick
// applyGrainOverlay already relies on to constrain new paint to an
// existing shape's alpha (fillText itself doesn't expose a usable clip
// path, so stamping solid then texturing on top stands in for one).
function sprayTagText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  fontSize: number,
  maxWidth: number,
  fillColor: string,
  rng: Rng,
  rotation: number,
  // 0 = the original single crisp outline pass. >0 layers extra jittered
  // passes at randomized width/offset on top of it — a hand-cut stencil
  // never holds one exact line weight all the way round, and this is the
  // difference between that and a piece that reads as flat/vector-perfect.
  // Reserved for the centerpiece (drawMuralTag) so the secondary phrase
  // tags stay visually quieter/cleaner by comparison.
  outlineVariance = 0,
) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(rotation)
  ctx.font = `400 ${fontSize}px "Permanent Marker", cursive`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  let textWidth = ctx.measureText(text).width
  // Permanent Marker (and cursive/handwritten faces generally) run
  // noticeably wider per character than a block sans at the same
  // fontSize, easily enough to overflow — and overrun past the canvas'
  // own edge, not just the 3D plane, clipping letters off entirely rather
  // than just cropping them. Shrink to fit instead of hand-tuning a
  // fontSize per word that'd silently break again for a different word or
  // a font-metric change.
  if (textWidth > maxWidth) {
    fontSize = Math.floor(fontSize * (maxWidth / textWidth))
    ctx.font = `400 ${fontSize}px "Permanent Marker", cursive`
    textWidth = ctx.measureText(text).width
  }

  const haloCount = Math.round(textWidth * 0.18)
  for (let i = 0; i < haloCount; i++) {
    const x = (rng() - 0.5) * (textWidth + fontSize)
    const y = (rng() - 0.5) * (fontSize + fontSize * 0.6)
    sprayDab(ctx, x, y, fontSize * (0.05 + rng() * 0.09), fillColor, 0.03 + rng() * 0.06)
  }

  // Offset dark echo (the "2 colors, base layer behind main" depth cue),
  // then the cap outline, then the sprayed fill on top of both.
  ctx.fillStyle = darken(fillColor, 0.32)
  ctx.fillText(text, fontSize * 0.055, fontSize * 0.05)

  ctx.lineJoin = 'round'
  ctx.lineWidth = fontSize * 0.17
  ctx.strokeStyle = OUTLINE_DARK
  ctx.strokeText(text, 0, 0)

  if (outlineVariance > 0) {
    for (let i = 0; i < 3; i++) {
      ctx.save()
      ctx.translate((rng() - 0.5) * fontSize * 0.05, (rng() - 0.5) * fontSize * 0.05)
      ctx.lineWidth = fontSize * (0.08 + rng() * 0.16)
      ctx.globalAlpha = 0.5 + rng() * 0.3
      ctx.strokeStyle = OUTLINE_DARK
      ctx.strokeText(text, 0, 0)
      ctx.restore()
    }
  }

  ctx.fillStyle = fillColor
  ctx.fillText(text, 0, 0)
  ctx.save()
  ctx.globalCompositeOperation = 'source-atop'
  const dabCount = Math.round(textWidth * fontSize * 0.006)
  for (let i = 0; i < dabCount; i++) {
    const x = (rng() - 0.5) * textWidth
    const y = (rng() - 0.5) * fontSize
    sprayDab(ctx, x, y, fontSize * (0.03 + rng() * 0.05), fillColor, 0.2 + rng() * 0.3)
  }
  // A thin bright inset band near the top — the wet gloss sheen a fresh
  // coat catches — still constrained to the letter shapes by the same
  // composite mode.
  ctx.fillStyle = hexToRgba(SPRAY_HIGHLIGHT, 0.16)
  ctx.fillRect(-textWidth / 2 - fontSize, -fontSize, textWidth + fontSize * 2, fontSize * 0.4)
  ctx.restore()

  const dripCount = 1 + Math.floor(rng() * 2)
  for (let i = 0; i < dripCount; i++) {
    const x = (rng() - 0.5) * textWidth * 0.75
    drip(ctx, x, fontSize * 0.3, fontSize * (0.35 + rng() * 0.35), fontSize * 0.08, fillColor, rng)
  }

  ctx.restore()
}

// A short instructional phrase (2 stacked lines, e.g. ['WASD', 'TO DRIVE'])
// built from sprayTagText rather than a bespoke multi-line renderer — each
// line gets the exact same halo/shadow/outline/fill/gloss/drip treatment
// as a single-word tag, just called twice at a shared font size. The size
// is picked once from the widest line (a quick throwaway measurement) so
// both lines land at the same scale instead of each independently
// shrinking to its own width and reading as two different tag sizes
// stacked together.
function sprayPhraseText(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  cx: number,
  cy: number,
  fontSize: number,
  maxWidth: number,
  fillColor: string,
  rng: Rng,
  rotation: number,
) {
  ctx.save()
  ctx.font = `400 ${fontSize}px "Permanent Marker", cursive`
  let widest = 0
  for (const line of lines) widest = Math.max(widest, ctx.measureText(line).width)
  ctx.restore()
  if (widest > maxWidth) fontSize = Math.floor(fontSize * (maxWidth / widest))

  const lineHeight = fontSize * 1.05
  const startY = cy - (lineHeight * (lines.length - 1)) / 2
  lines.forEach((line, i) => {
    sprayTagText(ctx, line, cx, startY + i * lineHeight, fontSize, maxWidth, fillColor, rng, rotation)
  })
}

// A small spray-can silhouette with its own mist puff — the "somebody was
// here with a can" detail straight out of the reference photos' scattered
// can doodles, repeated across all three walls as one artist's recurring
// signature mark rather than a one-off shape.
function drawSprayCanIcon(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, color: string, rng: Rng) {
  ctx.save()
  ctx.translate(x, y)

  for (let i = 0; i < 12; i++) {
    const a = -Math.PI / 2 + (rng() - 0.5) * 1.1
    const r = scale * (0.6 + rng() * 1.1)
    sprayDab(ctx, Math.cos(a) * r, -scale * 0.9 - Math.sin(a) * r * 0.5 - r * 0.25, scale * (0.1 + rng() * 0.1), color, 0.12 + rng() * 0.18)
  }

  ctx.fillStyle = '#12141f'
  ctx.strokeStyle = OUTLINE_DARK
  ctx.lineWidth = scale * 0.07
  ctx.fillRect(-scale * 0.34, -scale * 0.5, scale * 0.68, scale * 0.92)
  ctx.strokeRect(-scale * 0.34, -scale * 0.5, scale * 0.68, scale * 0.92)

  ctx.fillStyle = color
  ctx.fillRect(-scale * 0.24, -scale * 0.68, scale * 0.48, scale * 0.2)
  ctx.fillRect(-scale * 0.07, -scale * 0.84, scale * 0.14, scale * 0.18)

  ctx.globalAlpha = 0.8
  ctx.fillRect(-scale * 0.34, -scale * 0.08, scale * 0.68, scale * 0.18)
  ctx.globalAlpha = 1

  ctx.restore()
}

// A small loop-and-spark flourish, scattered into otherwise-empty corners
// of a piece — the difference between one centered logo floating on a
// mostly-bare wall and an enthusiast's wall that's genuinely packed edge
// to edge, the way the reference photos' wallpaper is.
function drawFillerScribble(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number, color: string, accent: string, rng: Rng) {
  const noiseSeed = Math.floor(rng() * 1e9)
  const loopPts: [number, number][] = Array.from({ length: 20 }, (_, i) => {
    const t = i / 19
    const a = t * Math.PI * 2 * 1.6
    const r = scale * (0.3 + 0.7 * t)
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.6 - t * scale * 0.6] as [number, number]
  })
  sprayStroke(ctx, wobblePath(loopPts, noiseSeed, 2), scale * 0.16, color, rng)
  const starR = scale * 0.22
  const starCx = cx + scale * 0.8
  const starCy = cy - scale * 0.4
  sprayFillShape(
    ctx,
    (c) => starPath(c, starCx, starCy, starR, starR * 0.4, 4, rng() * Math.PI, rng),
    { x: starCx - starR, y: starCy - starR, w: starR * 2, h: starR * 2 },
    accent,
    rng,
  )
}

// A tiny outlined bubble blob with one bright accent dab inside — stands
// in for a fast, illegible "throw-up" (the quick two-tone bubble pieces
// that pad out a wall between the real, legible burners) without needing
// to render actual letterforms at a size where they'd just read as mush.
function drawThrowUpBlob(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number, color: string, accent: string, rng: Rng) {
  const noiseSeed = Math.floor(rng() * 1e9)
  const lobes = 8
  const basePts: [number, number][] = Array.from({ length: lobes }, (_, i) => {
    const a = (i / lobes) * Math.PI * 2
    const r = scale * (0.7 + rng() * 0.4)
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.62] as [number, number]
  })
  const pts = wobblePath(basePts, noiseSeed, scale * 0.1)
  outlinedFillShape(
    ctx,
    (c) => {
      c.beginPath()
      c.moveTo(pts[0][0], pts[0][1])
      for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1])
      c.closePath()
    },
    { x: cx - scale, y: cy - scale * 0.7, w: scale * 2, h: scale * 1.4 },
    color,
    rng,
    scale * 0.22,
  )
  sprayDab(ctx, cx + (rng() - 0.5) * scale * 0.6, cy + (rng() - 0.5) * scale * 0.4, scale * 0.22, accent, 0.4 + rng() * 0.2)
}

// A tiny stencil-style mark — either a small sprayed star or a loose
// cluster of cap-test dots (the kind of scatter a can leaves when someone
// tests the nozzle against the wall before the real piece) — cheap filler
// variety that doesn't compete for attention with anything around it.
function drawStencilMark(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number, color: string, rng: Rng) {
  if (rng() > 0.5) {
    sprayFillShape(
      ctx,
      (c) => starPath(c, cx, cy, scale, scale * 0.42, 5, rng() * Math.PI, rng),
      { x: cx - scale, y: cy - scale, w: scale * 2, h: scale * 2 },
      color,
      rng,
    )
  } else {
    const dots = 3 + Math.floor(rng() * 4)
    for (let i = 0; i < dots; i++) {
      sprayDab(ctx, cx + (rng() - 0.5) * scale * 2.4, cy + (rng() - 0.5) * scale * 2.4, scale * (0.16 + rng() * 0.22), color, 0.22 + rng() * 0.25)
    }
  }
}

// Scatters a mixed field of small filler pieces (throw-ups, stencil marks,
// spray-can icons, loop scribbles, stray drips) plus loose ambient
// splatter clusters across the whole tile — the actual "bombed wall"
// density pass, layered in behind/around whatever the caller already
// painted. `exclude` keeps this off the primary content (a word, an icon,
// the mural's clear zone) so the added density reads as background
// texture surrounding the piece rather than noise fighting it — opacity is
// deliberately kept lower than anything in the primary layer for the same
// reason. Reuses the exact same dab/stroke/fill/drip primitives as every
// other shape in this file, so the fill is held to the same paint-quality
// standard instead of being a flatter, cheaper-looking backdrop.
function pickFillColor(rng: Rng, palette: string[]): string {
  return palette[Math.floor(rng() * palette.length)]
}

function scatterSecondaryFill(
  ctx: CanvasRenderingContext2D,
  size: number,
  colors: string[],
  rng: Rng,
  exclude: ExcludeZone[],
  // A circular exclusion, e.g. the mural's badge + halo — kept separate
  // from the rectangular `exclude` zones (each other kind's exclude area
  // is naturally rectangular: a text block, an icon's bounding box) since
  // a square big enough to bound a circle would blank out the canvas'
  // own corners too, exactly where fill needs to still land.
  excludeCircle?: { cx: number; cy: number; r: number },
) {
  const [primary, secondary = primary, accent = secondary, highlight = SPRAY_HIGHLIGHT] = colors
  // Weighted toward `primary` — the dominant-contrast color the caller
  // chose specifically because it pops against this wall's own base tone
  // (see the SPRAY_YELLOW/SPRAY_CYAN/etc. block above and Building.tsx's
  // call sites). `secondary` is that base tone itself (often literally
  // buildingLayout.ts's config.color) and `accent` a supporting shade in
  // the same cool/warm family as secondary — together they're the anchor,
  // not the star. 3 of 5 slots on primary lands close to the target 55-60%
  // dominant / 40-45% base split without needing a separate random gate.
  const palette = [primary, primary, primary, secondary, accent]

  function inExclude(x: number, y: number, pad: number) {
    if (excludeCircle) {
      const dx = x - excludeCircle.cx
      const dy = y - excludeCircle.cy
      if (dx * dx + dy * dy < (excludeCircle.r + pad) ** 2) return true
    }
    return exclude.some((z) => x > z.x - pad && x < z.x + z.w + pad && y > z.y - pad && y < z.y + z.h + pad)
  }

  const count = Math.round(size * 0.15)
  for (let i = 0; i < count; i++) {
    let x = rng() * size
    let y = rng() * size
    let tries = 0
    // A few retries to dodge exclusion zones rather than a hard skip —
    // keeps density roughly on-target near a large exclude zone (the
    // mural's clear ring especially) instead of just thinning out there.
    while (inExclude(x, y, size * 0.015) && tries < 6) {
      x = rng() * size
      y = rng() * size
      tries++
    }
    if (inExclude(x, y, 0)) continue

    const scale = size * (0.035 + rng() * 0.06)
    const color = pickFillColor(rng, palette)

    ctx.save()
    ctx.globalAlpha = 0.4 + rng() * 0.35
    const roll = rng()
    if (roll < 0.24) drawFillerScribble(ctx, x, y, scale, color, palette[Math.floor(rng() * palette.length)], rng)
    else if (roll < 0.44) drawSprayCanIcon(ctx, x, y, scale * 0.85, color, rng)
    else if (roll < 0.68) drawThrowUpBlob(ctx, x, y, scale, color, highlight, rng)
    else if (roll < 0.86) drawStencilMark(ctx, x, y, scale * 0.7, color, rng)
    else drip(ctx, x, y, scale * 1.5, scale * 0.28, color, rng)
    ctx.restore()
  }

  const clusterCount = 12
  for (let c = 0; c < clusterCount; c++) {
    const cx = rng() * size
    const cy = rng() * size
    if (inExclude(cx, cy, size * 0.02)) continue
    const clusterColor = pickFillColor(rng, palette)
    const dabs = 5 + Math.floor(rng() * 8)
    for (let d = 0; d < dabs; d++) {
      const x = cx + (rng() - 0.5) * size * 0.09
      const y = cy + (rng() - 0.5) * size * 0.09
      if (inExclude(x, y, 0)) continue
      sprayDab(ctx, x, y, size * (0.008 + rng() * 0.016), clusterColor, 0.08 + rng() * 0.14)
    }
  }
}

// A short bright curved stroke near a star point's tip — a couple of these
// is what turns a flat sprayed fill into something that reads as catching
// light, the way sprayTagText's own gloss band does for lettering.
function drawShineStreak(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, width: number, rng: Rng) {
  ctx.save()
  ctx.strokeStyle = hexToRgba(SPRAY_HIGHLIGHT, 0.5)
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.quadraticCurveTo((x0 + x1) / 2 + (rng() - 0.5) * width * 4, (y0 + y1) / 2 + (rng() - 0.5) * width * 4, x1, y1)
  ctx.stroke()
  ctx.restore()
}

// A radiating field of splatter dabs and short outward-pointing drip
// streaks in a band around (cx, cy) — replaces a single clean ring stroke
// with something that reads as paint that actually hit the wall hard
// rather than a vector halo traced around the logo.
function drawSplatterHalo(ctx: CanvasRenderingContext2D, cx: number, cy: number, innerR: number, outerR: number, colors: string[], rng: Rng, count: number) {
  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2
    const r = innerR + rng() * (outerR - innerR)
    const x = cx + Math.cos(angle) * r
    const y = cy + Math.sin(angle) * r
    const color = colors[Math.floor(rng() * colors.length)]

    if (rng() > 0.4) {
      sprayDab(ctx, x, y, outerR * (0.02 + rng() * 0.045), color, 0.18 + rng() * 0.22)
      if (rng() > 0.5) sprayDab(ctx, x + (rng() - 0.5) * outerR * 0.08, y + (rng() - 0.5) * outerR * 0.08, outerR * (0.01 + rng() * 0.02), color, 0.2 + rng() * 0.2)
    } else {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(angle - Math.PI / 2)
      drip(ctx, 0, 0, outerR * (0.14 + rng() * 0.2), outerR * 0.03, color, rng)
      ctx.restore()
    }
  }
}

const DEFAULT_DRIVE_LINES = ['WASD', 'TO DRIVE']
const DEFAULT_ENTER_LINES = ['PRESS E', 'TO ENTER']

// A full instructional phrase (e.g. "WASD"/"TO DRIVE") with a chunky
// outlined arrow underneath, executed as a real spray-can piece (dark cap
// outline, drips, mist, a can icon) rather than the abstract chevron this
// used to be. The phrase itself is passed in rather than hardcoded — see
// GraffitiOptions.text — so the same piece can read "WASD TO DRIVE" on
// keyboard or "DRAG TO DRIVE" on touch without a second hardcoded tag set.
function drawArrowTag(ctx: CanvasRenderingContext2D, size: number, colors: string[], rng: Rng, lines: string[] = DEFAULT_DRIVE_LINES) {
  const [primary, secondary = primary, accent = secondary, highlight = SPRAY_HIGHLIGHT] = colors
  const cx = size / 2
  const noiseSeed = Math.floor(rng() * 1e9)

  scatterOverspray(ctx, size, rng, [accent, highlight], 110)

  const textZone: ExcludeZone = { x: size * 0.04, y: size * 0.05, w: size * 0.92, h: size * 0.4 }
  const ax = cx - size * 0.02
  const ay = size * 0.72
  const arrowZone: ExcludeZone = { x: ax - size * 0.4, y: ay - size * 0.18, w: size * 0.55, h: size * 0.36 }
  scatterSecondaryFill(ctx, size, colors, rng, [textZone, arrowZone])

  sprayPhraseText(ctx, lines, cx, size * 0.24, size * 0.19, size * 0.88, primary, rng, -0.03)

  const shaftPts = wobbleLine(ax - size * 0.32, ay, ax + size * 0.03, ay, 6, noiseSeed, 3)
  outlinedStroke(ctx, shaftPts, size * 0.09, primary, rng)

  const headPts = wobblePath(
    [
      [ax - size * 0.02, ay - size * 0.11],
      [ax + size * 0.25, ay],
      [ax - size * 0.02, ay + size * 0.11],
    ],
    noiseSeed + 2,
    3,
  )
  outlinedFillShape(
    ctx,
    (c) => trianglePath(c, headPts),
    { x: ax - size * 0.04, y: ay - size * 0.15, w: size * 0.32, h: size * 0.3 },
    primary,
    rng,
    size * 0.05,
  )

  drawSprayCanIcon(ctx, size * 0.88, size * 0.88, size * 0.13, primary, rng)
  drawSprayCanIcon(ctx, size * 0.1, size * 0.1, size * 0.09, secondary, rng)
  drawFillerScribble(ctx, size * 0.85, size * 0.15, size * 0.09, primary, highlight, rng)
  drawFillerScribble(ctx, size * 0.12, size * 0.6, size * 0.08, secondary, accent, rng)
  drip(ctx, cx + size * 0.14, size * 0.44, size * 0.13, size * 0.025, primary, rng)
  drip(ctx, cx - size * 0.28, size * 0.2, size * 0.09, size * 0.02, primary, rng)
}

// A full instructional phrase (e.g. "PRESS E"/"TO ENTER") with a chunky
// outlined ring-and-door icon underneath, reading as "go in here" the same
// way the drive tag reads as "go forward" — real spray-can piece, same
// treatment, device-aware phrase (see drawArrowTag's own comment).
function drawPortalTag(ctx: CanvasRenderingContext2D, size: number, colors: string[], rng: Rng, lines: string[] = DEFAULT_ENTER_LINES) {
  const [primary, secondary = primary, accent = secondary, highlight = SPRAY_HIGHLIGHT] = colors
  const cx = size / 2
  const noiseSeed = Math.floor(rng() * 1e9)

  scatterOverspray(ctx, size, rng, [accent, highlight], 110)

  const ringCx = cx
  const ringCy = size * 0.7
  const ringR = size * 0.15

  const textZone: ExcludeZone = { x: size * 0.04, y: size * 0.04, w: size * 0.92, h: size * 0.38 }
  const ringZone: ExcludeZone = { x: ringCx - ringR * 2.2, y: ringCy - ringR * 2.2, w: ringR * 4.4, h: ringR * 4.4 }
  scatterSecondaryFill(ctx, size, colors, rng, [textZone, ringZone])

  sprayPhraseText(ctx, lines, cx, size * 0.22, size * 0.17, size * 0.88, primary, rng, 0.03)

  const ringPts: [number, number][] = Array.from({ length: 33 }, (_, i) => {
    const a = (i / 32) * Math.PI * 2
    return [ringCx + Math.cos(a) * ringR, ringCy + Math.sin(a) * ringR]
  })
  outlinedStroke(ctx, wobblePath(ringPts, noiseSeed, 4), size * 0.065, primary, rng)

  const doorPts = wobblePath(
    [
      [ringCx - ringR * 0.5, ringCy + ringR * 0.65],
      [ringCx + ringR * 0.5, ringCy + ringR * 0.65],
      [ringCx, ringCy - ringR * 0.25],
    ],
    noiseSeed + 2,
    3,
  )
  outlinedFillShape(
    ctx,
    (c) => trianglePath(c, doorPts),
    { x: ringCx - ringR * 0.6, y: ringCy - ringR * 0.4, w: ringR * 1.2, h: ringR * 1.1 },
    accent,
    rng,
    size * 0.035,
  )

  drawSprayCanIcon(ctx, size * 0.13, size * 0.87, size * 0.13, primary, rng)
  drawSprayCanIcon(ctx, size * 0.9, size * 0.12, size * 0.09, secondary, rng)
  drawFillerScribble(ctx, size * 0.14, size * 0.16, size * 0.09, primary, highlight, rng)
  drawFillerScribble(ctx, size * 0.88, size * 0.6, size * 0.08, secondary, accent, rng)
  drip(ctx, ringCx - ringR * 1.1, ringCy - ringR * 0.2, size * 0.11, size * 0.025, primary, rng)
  drip(ctx, cx + size * 0.26, size * 0.18, size * 0.08, size * 0.02, primary, rng)
}

// A compact signature-style scribble + spark — the small single accent used
// for the car's hood decal (see Car.tsx), and reusable anywhere a wall's
// main tag wants a little flourish next to it.
function drawScribbleTag(ctx: CanvasRenderingContext2D, size: number, colors: string[], rng: Rng) {
  const [primary, secondary = primary, accent = secondary] = colors
  const cx = size / 2
  const cy = size / 2
  const noiseSeed = Math.floor(rng() * 1e9)

  scatterOverspray(ctx, size, rng, [primary, accent], 14)

  const scale = size * 0.24
  const loopPts: [number, number][] = Array.from({ length: 36 }, (_, i) => {
    const t = i / 35
    const a = t * Math.PI * 2 * 1.7
    const r = scale * (0.28 + 0.72 * t)
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.55 - t * scale * 0.75] as [number, number]
  })
  sprayStrokeLayered(ctx, wobblePath(loopPts, noiseSeed, 3), size * 0.045, primary, rng)

  const starCx = cx + scale * 0.95
  const starCy = cy - scale * 0.55
  const starR = size * 0.07
  sprayFillShapeLayered(
    ctx,
    (c) => starPath(c, starCx, starCy, starR, starR * 0.42, 4, -Math.PI / 8, rng),
    { x: starCx - starR, y: starCy - starR, w: starR * 2, h: starR * 2 },
    accent,
    rng,
  )

  drip(ctx, cx - scale * 0.5, cy + scale * 0.3, size * 0.14, size * 0.03, secondary, rng)
}

// The back-wall centerpiece — the artist's own signature piece ("ANSH"),
// the biggest, boldest word of the three, backed by a starburst so it
// reads as a real graffiti "burner" (a crew's showcase piece) rather than
// just a bigger copy of the other two words. Meant to be the piece the
// other two visually lead into, not a literal continuation across the
// corners (the three walls are separate planes/textures — true edge-to-
// edge continuity isn't practical), so cohesion comes from shared
// palette, shared motif language (the same outline-then-spray tag
// treatment, the same can icon), and shared scale instead.
function drawMuralTag(ctx: CanvasRenderingContext2D, size: number, colors: string[], rng: Rng) {
  const [primary, secondary = primary, accent = secondary, highlight = SPRAY_HIGHLIGHT] = colors
  const cx = size / 2
  const cy = size / 2

  scatterOverspray(ctx, size, rng, [accent, highlight], 110)

  // Unchanged from the original — the badge already spans most of the
  // tile at this radius (this is a near-square canvas covering nearly the
  // whole wall, see Building.tsx), so scaling it up further would leave
  // the "fill the space around the logo" requirement nothing to fill.
  // The richer read instead comes from the double color layer, varied
  // outline, splatter halo, and shine streaks below — anchored as the
  // focal point by the clear zone carved out for it further down, not by
  // maximizing its own footprint.
  const burstR = size * 0.4

  // Secondary wall fill first, scattered everywhere outside a circular
  // clear zone sized to the badge + its splatter halo — a circle (not a
  // bounding square) so the fill can still legitimately reach the tile's
  // four corners, the same way the pre-existing corner accents below
  // already do, instead of a squared-off exclusion blanking them out too.
  // Painted before the badge/halo/wordmark so all of that paints cleanly
  // on top of it.
  const haloOuterR = burstR * 1.25
  scatterSecondaryFill(ctx, size, colors, rng, [], { cx, cy, r: haloOuterR * 1.05 })

  outlinedFillShape(
    ctx,
    (c) => starPath(c, cx, cy, burstR, burstR * 0.46, 6, -Math.PI / 9, rng),
    { x: cx - burstR, y: cy - burstR, w: burstR * 2, h: burstR * 2 },
    darken(secondary, 0.75),
    rng,
    size * 0.02,
  )

  // A couple of bright curved catch-lights near two of the star's points
  // instead of a flat fill — the "painted, dimensional" read the flat
  // starburst didn't have.
  for (let i = 0; i < 3; i++) {
    const idx = Math.floor(rng() * 6) * 2
    const a = -Math.PI / 9 + (Math.PI / 6) * idx + (rng() - 0.5) * 0.15
    const midX = cx + Math.cos(a) * burstR * 0.3
    const midY = cy + Math.sin(a) * burstR * 0.3
    const tipX = cx + Math.cos(a) * burstR * 0.88
    const tipY = cy + Math.sin(a) * burstR * 0.88
    drawShineStreak(ctx, midX, midY, tipX, tipY, size * (0.008 + rng() * 0.006), rng)
  }

  // Radiating splatter/drip halo in place of the old clean ring stroke —
  // paint that actually hit the wall around the badge, not a vector
  // outline traced around it. Leads with `primary` (this building's
  // dominant-contrast color) so the halo around the badge reads as bold as
  // the wordmark itself, rather than falling back to the base/cool tones.
  drawSplatterHalo(ctx, cx, cy, burstR * 1.05, haloOuterR, [primary, primary, accent, secondary, highlight], rng, 40)

  // Second offset color layer behind the main lettering — the classic
  // graffiti double-block-letter drop shadow — painted in `secondary`
  // before the primary-color wordmark on top of it, rather than the single
  // few-px darken-offset sprayTagText already does internally for its own
  // "cap" pass (that one stays too, just reads as the block's own edge
  // shading now that there's a whole second block behind it).
  const shadowOffset = size * 0.05
  ctx.save()
  ctx.translate(shadowOffset, shadowOffset * 0.75)
  sprayTagText(ctx, 'ANSH', cx, cy, size * 0.34, size * 0.82, secondary, rng, -0.03)
  ctx.restore()

  // outlineVariance on: the centerpiece gets the rougher, hand-cut-stencil
  // outline treatment the secondary tags don't, so its edge reads as more
  // deliberately worked rather than just "bigger."
  sprayTagText(ctx, 'ANSH', cx, cy, size * 0.34, size * 0.8, primary, rng, -0.03, 1)

  drawSprayCanIcon(ctx, size * 0.14, size * 0.85, size * 0.14, primary, rng)
  drawSprayCanIcon(ctx, size * 0.87, size * 0.15, size * 0.12, secondary, rng)
  drawFillerScribble(ctx, size * 0.86, size * 0.85, size * 0.1, primary, highlight, rng)
  drawFillerScribble(ctx, size * 0.13, size * 0.15, size * 0.09, secondary, primary, rng)

  drip(ctx, cx - size * 0.16, cy + size * 0.18, size * 0.15, size * 0.03, primary, rng)
  drip(ctx, cx + size * 0.3, cy - size * 0.1, size * 0.12, size * 0.025, primary, rng)
  drip(ctx, cx + size * 0.2, cy + size * 0.15, size * 0.11, size * 0.025, secondary, rng)
}

// Builds the closed path for one 'icon' variant, centered at (cx, cy) with
// "radius" r. Polygon variants (bolt/crown) are drawn from static point
// lists rather than wobblePath-jittered ones — outlinedFillShape below
// invokes this same pathFn twice (once for the stroke, once for the
// clipped fill), and a jitter re-rolled on each call would stroke and fill
// two visibly different outlines. 'star' reuses starPath's own rng jitter
// (same double-call trade-off drawMuralTag's starburst already accepts —
// small enough per-vertex variance to read as extra hand-cut roughness
// rather than a misaligned edge); paw/bird/heart are plain bezier/arc
// shapes with no randomness to mismatch in the first place.
function iconPath(ctx: CanvasRenderingContext2D, variant: GraffitiIconVariant, cx: number, cy: number, r: number, rng: Rng) {
  switch (variant) {
    case 'bolt': {
      const pts: [number, number][] = [
        [cx + 0.12 * r, cy - 1 * r],
        [cx - 0.5 * r, cy + 0.08 * r],
        [cx - 0.05 * r, cy + 0.08 * r],
        [cx - 0.3 * r, cy + 1 * r],
        [cx + 0.55 * r, cy - 0.12 * r],
        [cx + 0.08 * r, cy - 0.12 * r],
      ]
      trianglePath(ctx, pts)
      return
    }
    case 'crown': {
      const pts: [number, number][] = [
        [cx - 1 * r, cy + 0.35 * r],
        [cx - 1 * r, cy - 0.05 * r],
        [cx - 0.55 * r, cy + 0.55 * r],
        [cx - 0.3 * r, cy - 0.55 * r],
        [cx, cy + 0.6 * r],
        [cx + 0.3 * r, cy - 0.55 * r],
        [cx + 0.55 * r, cy + 0.55 * r],
        [cx + 1 * r, cy - 0.05 * r],
        [cx + 1 * r, cy + 0.35 * r],
      ]
      trianglePath(ctx, pts)
      return
    }
    case 'heart': {
      ctx.beginPath()
      ctx.moveTo(cx, cy + 0.6 * r)
      ctx.bezierCurveTo(cx - 1.2 * r, cy - 0.4 * r, cx - 0.5 * r, cy - 1.1 * r, cx, cy - 0.35 * r)
      ctx.bezierCurveTo(cx + 0.5 * r, cy - 1.1 * r, cx + 1.2 * r, cy - 0.4 * r, cx, cy + 0.6 * r)
      ctx.closePath()
      return
    }
    case 'bird': {
      // A wide, shallow gull-in-flight silhouette — two wing lobes meeting
      // at a shallow body peak, closed along a gentle concave underside.
      ctx.beginPath()
      ctx.moveTo(cx - r, cy + 0.15 * r)
      ctx.quadraticCurveTo(cx - 0.35 * r, cy - 0.7 * r, cx, cy - 0.05 * r)
      ctx.quadraticCurveTo(cx + 0.35 * r, cy - 0.7 * r, cx + r, cy + 0.15 * r)
      ctx.quadraticCurveTo(cx, cy + 0.35 * r, cx - r, cy + 0.15 * r)
      ctx.closePath()
      return
    }
    case 'paw': {
      // One large pad ellipse plus 4 toe circles — a compound path (several
      // subpaths in one beginPath/closePath), which fill/clip both handle
      // natively without needing a single continuous outline.
      ctx.beginPath()
      ctx.ellipse(cx, cy + 0.35 * r, 0.55 * r, 0.4 * r, 0, 0, Math.PI * 2)
      const toeR = 0.22 * r
      const toeOffsets: [number, number][] = [
        [-0.55, -0.35],
        [-0.2, -0.55],
        [0.2, -0.55],
        [0.55, -0.35],
      ]
      for (const [dx, dy] of toeOffsets) {
        ctx.moveTo(cx + dx * r + toeR, cy + dy * r)
        ctx.arc(cx + dx * r, cy + dy * r, toeR * (0.85 + rng() * 0.3), 0, Math.PI * 2)
      }
      return
    }
    case 'moon': {
      // Classic crescent-via-arc-subtraction: a full disc, then a second
      // disc wound the *opposite* direction (the `true`/anticlockwise flag)
      // so nonzero fill rule treats the overlap as a hole instead of a union.
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2, false)
      ctx.arc(cx + r * 0.45, cy - r * 0.18, r * 0.85, 0, Math.PI * 2, true)
      return
    }
    case 'diamond': {
      const pts: [number, number][] = [
        [cx, cy - r],
        [cx + r * 0.55, cy - r * 0.5],
        [cx + r * 0.4, cy + r * 0.6],
        [cx - r * 0.4, cy + r * 0.6],
        [cx - r * 0.55, cy - r * 0.5],
      ]
      trianglePath(ctx, pts)
      return
    }
    case 'wave': {
      // A sine-ribbon rather than a single stroked line — gives the halo/
      // clip helpers a fillable region the same way every other icon has.
      const segments = 12
      const top: [number, number][] = []
      const bottom: [number, number][] = []
      for (let i = 0; i <= segments; i++) {
        const t = i / segments
        const x = cx + (t - 0.5) * 2 * r
        const wave = Math.sin(t * Math.PI * 2.2) * r * 0.35
        top.push([x, cy + wave - r * 0.15])
        bottom.unshift([x, cy + wave + r * 0.15])
      }
      trianglePath(ctx, [...top, ...bottom])
      return
    }
    case 'musicNote': {
      ctx.beginPath()
      ctx.ellipse(cx - r * 0.32, cy + r * 0.62, r * 0.36, r * 0.24, -0.3, 0, Math.PI * 2)
      ctx.moveTo(cx + r * 0.02, cy + r * 0.62)
      ctx.lineTo(cx + r * 0.12, cy + r * 0.55)
      ctx.lineTo(cx + r * 0.12, cy - r * 0.9)
      ctx.lineTo(cx + r * 0.02, cy - r * 0.85)
      ctx.closePath()
      ctx.moveTo(cx + r * 0.12, cy - r * 0.9)
      ctx.quadraticCurveTo(cx + r * 0.65, cy - r * 0.68, cx + r * 0.16, cy - r * 0.25)
      ctx.closePath()
      return
    }
    case 'flower': {
      // 5 overlapping petal ellipses + a center disc, all wound the same
      // direction so nonzero fill unions them instead of subtracting.
      ctx.beginPath()
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2
        const px = cx + Math.cos(a) * r * 0.48
        const py = cy + Math.sin(a) * r * 0.48
        ctx.ellipse(px, py, r * 0.38, r * 0.24, a, 0, Math.PI * 2)
      }
      ctx.arc(cx, cy, r * 0.26, 0, Math.PI * 2)
      return
    }
    case 'skull': {
      const teeth = 5
      ctx.beginPath()
      ctx.arc(cx, cy - r * 0.15, r * 0.75, Math.PI, 0, false)
      ctx.lineTo(cx + r * 0.65, cy + r * 0.5)
      for (let i = 0; i <= teeth; i++) {
        const t = i / teeth
        const x = cx + r * 0.65 - t * r * 1.3
        const y = cy + r * 0.5 + (i % 2 === 0 ? 0 : r * 0.16)
        ctx.lineTo(x, y)
      }
      ctx.closePath()
      // Eye sockets, wound opposite to subtract from the cranium above.
      ctx.moveTo(cx - r * 0.16, cy - r * 0.15)
      ctx.arc(cx - r * 0.32, cy - r * 0.15, r * 0.16, 0, Math.PI * 2, true)
      ctx.moveTo(cx + r * 0.48, cy - r * 0.15)
      ctx.arc(cx + r * 0.32, cy - r * 0.15, r * 0.16, 0, Math.PI * 2, true)
      return
    }
    case 'sun': {
      ctx.beginPath()
      ctx.arc(cx, cy, r * 0.5, 0, Math.PI * 2)
      const rays = 8
      for (let i = 0; i < rays; i++) {
        const a = (i / rays) * Math.PI * 2
        const bx = cx + Math.cos(a) * r * 0.5
        const by = cy + Math.sin(a) * r * 0.5
        const tx = cx + Math.cos(a) * r
        const ty = cy + Math.sin(a) * r
        const px = -Math.sin(a) * r * 0.12
        const py = Math.cos(a) * r * 0.12
        ctx.moveTo(bx + px, by + py)
        ctx.lineTo(tx, ty)
        ctx.lineTo(bx - px, by - py)
        ctx.closePath()
      }
      return
    }
    case 'cloud': {
      ctx.beginPath()
      ctx.ellipse(cx - r * 0.4, cy + r * 0.1, r * 0.38, r * 0.3, 0, 0, Math.PI * 2)
      ctx.ellipse(cx, cy - r * 0.15, r * 0.48, r * 0.38, 0, 0, Math.PI * 2)
      ctx.ellipse(cx + r * 0.42, cy + r * 0.08, r * 0.36, r * 0.28, 0, 0, Math.PI * 2)
      ctx.rect(cx - r * 0.7, cy + r * 0.05, r * 1.4, r * 0.35)
      return
    }
    case 'rocket': {
      ctx.beginPath()
      ctx.moveTo(cx, cy - r)
      ctx.lineTo(cx + r * 0.35, cy - r * 0.3)
      ctx.lineTo(cx - r * 0.35, cy - r * 0.3)
      ctx.closePath()
      ctx.rect(cx - r * 0.35, cy - r * 0.3, r * 0.7, r * 0.8)
      ctx.moveTo(cx - r * 0.35, cy + r * 0.2)
      ctx.lineTo(cx - r * 0.65, cy + r * 0.55)
      ctx.lineTo(cx - r * 0.35, cy + r * 0.5)
      ctx.closePath()
      ctx.moveTo(cx + r * 0.35, cy + r * 0.2)
      ctx.lineTo(cx + r * 0.65, cy + r * 0.55)
      ctx.lineTo(cx + r * 0.35, cy + r * 0.5)
      ctx.closePath()
      // Window hole — only the body rect sits under this point, so the
      // opposite-wound arc cleanly subtracts (nonzero rule: +1 body, -1
      // hole = 0) rather than being masked by a third overlapping shape.
      ctx.moveTo(cx + r * 0.16, cy - r * 0.05)
      ctx.arc(cx, cy - r * 0.05, r * 0.16, 0, Math.PI * 2, true)
      return
    }
    case 'anchor': {
      ctx.beginPath()
      ctx.arc(cx, cy - r * 0.72, r * 0.22, 0, Math.PI * 2, false)
      ctx.arc(cx, cy - r * 0.72, r * 0.11, 0, Math.PI * 2, true)
      ctx.rect(cx - r * 0.09, cy - r * 0.45, r * 0.18, r * 1.03)
      ctx.rect(cx - r * 0.38, cy - r * 0.12, r * 0.76, r * 0.16)
      ctx.moveTo(cx - r * 0.09, cy + r * 0.58)
      ctx.lineTo(cx - r * 0.55, cy + r * 0.4)
      ctx.lineTo(cx - r * 0.3, cy + r * 0.75)
      ctx.closePath()
      ctx.moveTo(cx + r * 0.09, cy + r * 0.58)
      ctx.lineTo(cx + r * 0.55, cy + r * 0.4)
      ctx.lineTo(cx + r * 0.3, cy + r * 0.75)
      ctx.closePath()
      return
    }
    case 'ghost': {
      const scallops = 4
      ctx.beginPath()
      ctx.arc(cx, cy - r * 0.1, r * 0.7, Math.PI, 0, false)
      ctx.lineTo(cx + r * 0.7, cy + r * 0.5)
      for (let i = 0; i <= scallops; i++) {
        const t = i / scallops
        const x = cx + r * 0.7 - t * r * 1.4
        const y = cy + r * 0.5 + (i % 2 === 0 ? 0 : -r * 0.22)
        ctx.lineTo(x, y)
      }
      ctx.closePath()
      ctx.moveTo(cx - r * 0.1, cy - r * 0.15)
      ctx.arc(cx - r * 0.26, cy - r * 0.15, r * 0.14, 0, Math.PI * 2, true)
      ctx.moveTo(cx + r * 0.4, cy - r * 0.15)
      ctx.arc(cx + r * 0.24, cy - r * 0.15, r * 0.14, 0, Math.PI * 2, true)
      return
    }
    case 'planet': {
      ctx.beginPath()
      ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2, false)
      ctx.ellipse(cx, cy, r * 0.95, r * 0.28, -0.35, 0, Math.PI * 2, false)
      ctx.ellipse(cx, cy, r * 0.78, r * 0.16, -0.35, 0, Math.PI * 2, true)
      return
    }
    case 'speechBubble': {
      const w = r * 1.5
      const h = r * 1.1
      ctx.beginPath()
      ctx.rect(cx - w / 2, cy - h / 2, w, h)
      ctx.moveTo(cx - w * 0.15, cy + h / 2)
      ctx.lineTo(cx - w * 0.35, cy + h / 2 + r * 0.35)
      ctx.lineTo(cx + w * 0.05, cy + h / 2)
      ctx.closePath()
      return
    }
    case 'shell': {
      const ridges = 6
      ctx.beginPath()
      ctx.moveTo(cx - r, cy + r * 0.3)
      for (let i = 0; i <= ridges; i++) {
        const t = i / ridges
        const a = Math.PI * (1 - t)
        const rr = r * (0.85 + (i % 2 === 0 ? 0.15 : 0))
        const x = cx + Math.cos(a) * rr
        const y = cy + r * 0.3 - Math.sin(a) * rr * 0.9
        ctx.lineTo(x, y)
      }
      ctx.lineTo(cx + r, cy + r * 0.3)
      ctx.closePath()
      return
    }
    case 'camera': {
      ctx.beginPath()
      ctx.rect(cx - r * 0.75, cy - r * 0.45, r * 1.5, r * 0.9)
      ctx.rect(cx - r * 0.25, cy - r * 0.65, r * 0.5, r * 0.22)
      // Lens hole — only the body rect sits under it, same safe 2-layer
      // subtraction the rocket window relies on.
      ctx.moveTo(cx + r * 0.32, cy + r * 0.02)
      ctx.arc(cx, cy + r * 0.02, r * 0.32, 0, Math.PI * 2, true)
      return
    }
    case 'peace': {
      ctx.beginPath()
      ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2, false)
      ctx.arc(cx, cy, r * 0.68, 0, Math.PI * 2, true)
      const barW = r * 0.16
      ctx.rect(cx - barW / 2, cy - r * 0.85, barW, r * 1.7)
      const diag = (angle: number) => {
        const len = r * 0.85
        const dx = Math.cos(angle)
        const dy = Math.sin(angle)
        const px = -dy * (barW / 2)
        const py = dx * (barW / 2)
        const x1 = cx + dx * len
        const y1 = cy + dy * len
        ctx.moveTo(cx + px, cy + py)
        ctx.lineTo(x1 + px, y1 + py)
        ctx.lineTo(x1 - px, y1 - py)
        ctx.lineTo(cx - px, cy - py)
        ctx.closePath()
      }
      diag(Math.PI * 0.75)
      diag(Math.PI * 0.25)
      return
    }
    case 'cassette': {
      ctx.beginPath()
      ctx.rect(cx - r * 0.9, cy - r * 0.55, r * 1.8, r * 1.1)
      ctx.moveTo(cx - r * 0.13, cy + r * 0.05)
      ctx.arc(cx - r * 0.35, cy + r * 0.05, r * 0.22, 0, Math.PI * 2, true)
      ctx.moveTo(cx + r * 0.57, cy + r * 0.05)
      ctx.arc(cx + r * 0.35, cy + r * 0.05, r * 0.22, 0, Math.PI * 2, true)
      return
    }
    case 'fish': {
      ctx.beginPath()
      ctx.ellipse(cx - r * 0.1, cy, r * 0.65, r * 0.4, 0, 0, Math.PI * 2)
      ctx.moveTo(cx + r * 0.5, cy)
      ctx.lineTo(cx + r * 0.95, cy - r * 0.35)
      ctx.lineTo(cx + r * 0.95, cy + r * 0.35)
      ctx.closePath()
      // Eye hole — only the body ellipse sits under it.
      ctx.moveTo(cx - r * 0.42, cy - r * 0.08)
      ctx.arc(cx - r * 0.52, cy - r * 0.08, r * 0.1, 0, Math.PI * 2, true)
      return
    }
    case 'palmTree': {
      const trunkPts: [number, number][] = [
        [cx + r * 0.08, cy + r],
        [cx + r * 0.22, cy + r * 0.3],
        [cx + r * 0.1, cy - r * 0.35],
        [cx, cy - r * 0.6],
        [cx - r * 0.08, cy - r * 0.35],
        [cx - r * 0.05, cy + r * 0.3],
        [cx - r * 0.14, cy + r],
      ]
      ctx.beginPath()
      trianglePath(ctx, trunkPts)
      const fronds = 5
      for (let i = 0; i < fronds; i++) {
        const a = -Math.PI / 2 + (i - (fronds - 1) / 2) * 0.55
        const fx = cx + Math.cos(a) * r * 0.55
        const fy = cy - r * 0.6 + Math.sin(a) * r * 0.55
        ctx.ellipse(fx, fy, r * 0.42, r * 0.16, a, 0, Math.PI * 2)
      }
      return
    }
    case 'umbrella': {
      const scallops = 5
      ctx.beginPath()
      ctx.arc(cx, cy - r * 0.05, r * 0.85, Math.PI, 0, false)
      ctx.lineTo(cx + r * 0.85, cy + r * 0.05)
      for (let i = 0; i <= scallops; i++) {
        const t = i / scallops
        const x = cx + r * 0.85 - t * r * 1.7
        const y = cy + r * 0.05 + (i % 2 === 0 ? 0 : -r * 0.14)
        ctx.lineTo(x, y)
      }
      ctx.closePath()
      ctx.rect(cx - r * 0.05, cy - r * 0.05, r * 0.1, r * 0.85)
      ctx.moveTo(cx - r * 0.05, cy + r * 0.8)
      ctx.arc(cx - r * 0.2, cy + r * 0.78, r * 0.15, 0, Math.PI * 1.3, false)
      ctx.lineTo(cx - r * 0.05, cy + r * 0.68)
      ctx.closePath()
      return
    }
    case 'mushroom': {
      ctx.beginPath()
      ctx.arc(cx, cy - r * 0.1, r * 0.75, Math.PI, 0, false)
      ctx.lineTo(cx + r * 0.75, cy - r * 0.05)
      ctx.lineTo(cx - r * 0.75, cy - r * 0.05)
      ctx.closePath()
      ctx.rect(cx - r * 0.22, cy - r * 0.05, r * 0.44, r * 0.75)
      // Cap spots — only the cap dome sits under them (the stem starts
      // below this y range), so the 2-layer subtraction is safe.
      ctx.moveTo(cx - r * 0.09, cy - r * 0.45)
      ctx.arc(cx - r * 0.2, cy - r * 0.45, r * 0.11, 0, Math.PI * 2, true)
      ctx.moveTo(cx + r * 0.37, cy - r * 0.3)
      ctx.arc(cx + r * 0.28, cy - r * 0.3, r * 0.09, 0, Math.PI * 2, true)
      return
    }
    default:
      starPath(ctx, cx, cy, r, r * 0.42, 5, -Math.PI / 10, rng)
  }
}

// A single bold stencil-style silhouette (see GraffitiIconVariant for the
// full pool) as the wall's centerpiece instead of another
// copy of the artist's own "ANSH" tag (that stays specific to the Garage —
// see drawMuralTag's own comment). Same dominant-contrast/double-layer/
// splatter-halo/filler-doodle treatment as drawMuralTag, just swapping the
// lettering for a single-subject shape.
function drawIconTag(ctx: CanvasRenderingContext2D, size: number, colors: string[], rng: Rng, variant: GraffitiIconVariant) {
  const [primary, secondary = primary, accent = secondary, highlight = SPRAY_HIGHLIGHT] = colors
  const cx = size / 2
  const cy = size / 2
  const iconR = size * 0.3

  scatterOverspray(ctx, size, rng, [accent, highlight], 110)
  scatterSecondaryFill(ctx, size, colors, rng, [], { cx, cy, r: iconR * 1.6 })

  const bbox = { x: cx - iconR * 1.15, y: cy - iconR * 1.15, w: iconR * 2.3, h: iconR * 2.3 }

  // Offset shadow copy behind, in `secondary` (the wall's own base tone) —
  // the same "yellow icon, violet shadow" double-layer trick drawMuralTag
  // uses for ANSH, just applied to a shape instead of letterforms.
  const offset = size * 0.045
  ctx.save()
  ctx.translate(offset, offset * 0.7)
  outlinedFillShape(ctx, (c) => iconPath(c, variant, cx, cy, iconR, rng), bbox, secondary, rng, size * 0.02)
  ctx.restore()
  outlinedFillShape(ctx, (c) => iconPath(c, variant, cx, cy, iconR, rng), bbox, primary, rng, size * 0.022)

  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (Math.PI / 3) * i + (rng() - 0.5) * 0.4
    const midX = cx + Math.cos(a) * iconR * 0.35
    const midY = cy + Math.sin(a) * iconR * 0.35
    const tipX = cx + Math.cos(a) * iconR * 0.85
    const tipY = cy + Math.sin(a) * iconR * 0.85
    drawShineStreak(ctx, midX, midY, tipX, tipY, size * (0.006 + rng() * 0.005), rng)
  }

  drawSplatterHalo(ctx, cx, cy, iconR * 1.1, iconR * 1.75, [primary, primary, accent, secondary, highlight], rng, 36)

  drawSprayCanIcon(ctx, size * 0.14, size * 0.86, size * 0.13, primary, rng)
  drawSprayCanIcon(ctx, size * 0.87, size * 0.14, size * 0.1, secondary, rng)
  drawFillerScribble(ctx, size * 0.86, size * 0.86, size * 0.09, primary, highlight, rng)
  drawFillerScribble(ctx, size * 0.13, size * 0.14, size * 0.08, secondary, accent, rng)

  drip(ctx, cx - iconR * 0.55, cy + iconR * 0.95, size * 0.13, size * 0.025, primary, rng)
  drip(ctx, cx + iconR * 0.7, cy - iconR * 0.25, size * 0.1, size * 0.02, primary, rng)
}

export function createGraffitiTexture(options: GraffitiOptions): CanvasTexture {
  const size = options.size ?? 384
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const rng = mulberry32(((options.seed ?? 1) * 9301 + 49297) >>> 0)
    const colors = options.colors.length ? options.colors : SPRAY_PALETTE
    if (options.kind === 'arrow') drawArrowTag(ctx, size, colors, rng, options.text ?? DEFAULT_DRIVE_LINES)
    else if (options.kind === 'portal') drawPortalTag(ctx, size, colors, rng, options.text ?? DEFAULT_ENTER_LINES)
    else if (options.kind === 'mural') drawMuralTag(ctx, size, colors, rng)
    else if (options.kind === 'icon') drawIconTag(ctx, size, colors, rng, options.variant ?? 'star')
    else drawScribbleTag(ctx, size, colors, rng)
    applyGrainOverlay(ctx, size, Math.floor(rng() * 1e9) >>> 0)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.needsUpdate = true
  return texture
}
