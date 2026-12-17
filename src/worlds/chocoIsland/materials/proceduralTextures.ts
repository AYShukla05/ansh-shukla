import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

// All surface texture in this world is generated on a <canvas> at runtime —
// no image assets. Bump textures carry HEIGHT variation only (no baked
// colour), so one shared texture per dessert-material category works
// underneath any hex from candyPalette.ts.

function hash(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 112.9 + y * 271.3 + seed * 61.7) * 37812.294
  return n - Math.floor(n)
}

type BumpKind = 'icing' | 'cookie' | 'candyShell' | 'frosty' | 'waffle' | 'sugar'

/** Soft elongated blotches — piped/swirled frosting catching light unevenly. */
function paintIcing(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.fillStyle = 'rgb(128,128,128)'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 38; i++) {
    const x = hash(i, 1, 19) * size
    const y = hash(i, 2, 19) * size
    const rx = size * (0.05 + hash(i, 3, 19) * 0.11)
    const ry = rx * (0.5 + hash(i, 4, 19) * 0.5)
    const angle = hash(i, 5, 19) * Math.PI
    const light = hash(i, 6, 19) > 0.48
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(rx, ry))
    grad.addColorStop(0, light ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.32)')
    grad.addColorStop(1, 'rgba(128,128,128,0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
}

/** Dense fine speckle plus a few dark "chip" blotches — a crumbly,
 * unevenly-baked read for cookie / gingerbread / graham. */
function paintCookie(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.fillStyle = 'rgb(128,128,128)'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 1600; i++) {
    const x = hash(i, 1, 53) * size
    const y = hash(i, 2, 53) * size
    const r = 0.5 + hash(i, 3, 53) * 1.6
    const light = hash(i, 4, 53) > 0.42
    ctx.fillStyle = light
      ? `rgba(255,255,255,${(0.2 + hash(i, 5, 53) * 0.22).toFixed(2)})`
      : `rgba(0,0,0,${(0.2 + hash(i, 6, 53) * 0.22).toFixed(2)})`
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  for (let i = 0; i < 26; i++) {
    const x = hash(i, 7, 53) * size
    const y = hash(i, 8, 53) * size
    const r = 1.4 + hash(i, 9, 53) * 2.4
    ctx.fillStyle = `rgba(0,0,0,${(0.32 + hash(i, 10, 53) * 0.2).toFixed(2)})`
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** Very subtle fine speckle — glossy candy shell should stay near-smooth,
 * a strong bump turns its sharp specular into a speckled mess. */
function paintCandyShell(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.fillStyle = 'rgb(128,128,128)'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 500; i++) {
    const x = hash(i, 1, 71) * size
    const y = hash(i, 2, 71) * size
    const r = 0.6 + hash(i, 3, 71) * 1.1
    const light = hash(i, 4, 71) > 0.5
    ctx.fillStyle = light ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.12)'
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** Big overlapping foam lobes plus a fine sparkle dusting — thick
 * whipped / soft-serve frosting. */
function paintFrosty(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.fillStyle = 'rgb(128,128,128)'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 20; i++) {
    const x = hash(i, 1, 91) * size
    const y = hash(i, 2, 91) * size
    const r = size * (0.1 + hash(i, 3, 91) * 0.16)
    const light = hash(i, 4, 91) > 0.5
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, light ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.4)')
    grad.addColorStop(1, 'rgba(128,128,128,0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  for (let i = 0; i < 900; i++) {
    const x = hash(i, 5, 91) * size
    const y = hash(i, 6, 91) * size
    ctx.fillStyle = hash(i, 7, 91) > 0.5 ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.22)'
    ctx.fillRect(x, y, 1.3, 1.3)
  }
}

/** Orthogonal ridged grid — waffle-cone / biscuit lattice. */
function paintWaffle(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.fillStyle = 'rgb(120,120,120)'
  ctx.fillRect(0, 0, size, size)
  const cells = 6
  const step = size / cells
  for (let i = 0; i <= cells; i++) {
    const p = i * step
    const g1 = ctx.createLinearGradient(p - step * 0.4, 0, p + step * 0.4, 0)
    g1.addColorStop(0, 'rgba(0,0,0,0)')
    g1.addColorStop(0.5, 'rgba(255,255,255,0.5)')
    g1.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g1
    ctx.fillRect(p - step * 0.4, 0, step * 0.8, size)
    const g2 = ctx.createLinearGradient(0, p - step * 0.4, 0, p + step * 0.4)
    g2.addColorStop(0, 'rgba(0,0,0,0)')
    g2.addColorStop(0.5, 'rgba(255,255,255,0.5)')
    g2.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g2
    ctx.fillRect(0, p - step * 0.4, size, step * 0.8)
  }
  for (let i = 0; i < 400; i++) {
    const x = hash(i, 1, 33) * size
    const y = hash(i, 2, 33) * size
    ctx.fillStyle = hash(i, 3, 33) > 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.18)'
    ctx.fillRect(x, y, 1.5, 1.5)
  }
}

/** Fine granular sparkle — sanding sugar. */
function paintSugar(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.fillStyle = 'rgb(128,128,128)'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 4200; i++) {
    const x = hash(i, 1, 12) * size
    const y = hash(i, 2, 12) * size
    const r = 0.5 + hash(i, 3, 12) * 1.4
    ctx.fillStyle = hash(i, 4, 12) > 0.5 ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.3)'
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
}

const PAINTERS: Record<BumpKind, (ctx: CanvasRenderingContext2D, size: number) => void> = {
  icing: paintIcing,
  cookie: paintCookie,
  candyShell: paintCandyShell,
  frosty: paintFrosty,
  waffle: paintWaffle,
  sugar: paintSugar,
}

/** One grayscale bump CanvasTexture per material category, at `repeat`
 * tiling. bumpScale is chosen at the call site against real prop
 * dimensions — verify with a close screenshot, an early build once shipped
 * values an order of magnitude too small to see. */
export function createBumpTexture(kind: BumpKind, repeat = 3, size = 256): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  PAINTERS[kind](ctx, size)
  const tex = new CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.repeat.set(repeat, repeat)
  return tex
}

/** A candy-cane barber-pole stripe texture (diagonal bands). `bands` is how
 * many colour bands span the 0..1 V range before repeat is applied. */
export function createStripeTexture(colorA: string, colorB: string, bands = 10, size = 128): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = colorA
  ctx.fillRect(0, 0, size, size)
  ctx.strokeStyle = colorB
  ctx.lineWidth = size / bands / 2
  ctx.lineCap = 'butt'
  for (let i = -bands; i < bands * 2; i++) {
    const off = (i * size) / bands
    ctx.beginPath()
    ctx.moveTo(off, 0)
    ctx.lineTo(off + size, size)
    ctx.stroke()
  }
  const tex = new CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = RepeatWrapping
  return tex
}

/** A wavy bump texture for the chocolate river surface — overlapping
 * horizontal sine bands so a scrolling UV reads as a rippling liquid
 * surface catching light, giving the flat ribbon real shimmer/relief. */
export function createRippleTexture(size = 256): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size
      const v = y / size
      let h = 0
      h += Math.sin(v * Math.PI * 2 * 3 + u * 4) * 0.5
      h += Math.sin(v * Math.PI * 2 * 7 - u * 9 + 1.3) * 0.3
      h += Math.sin((u + v) * Math.PI * 2 * 5) * 0.2
      const g = Math.round(128 + h * 90)
      const idx = (y * size + x) * 4
      img.data[idx] = img.data[idx + 1] = img.data[idx + 2] = g
      img.data[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = RepeatWrapping
  return tex
}

/** A streaked flow texture for the chocolate river/cascade — long soft
 * lengthwise ribbons of light and dark so a scrolling UV reads as moving
 * liquid, not a flat brown band. */
export function createFlowTexture(size = 256): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  // Mid-grey base so the map reads as flowing streaks without either washing
  // the ribbon to white or dimming it to mud.
  ctx.fillStyle = 'rgb(214,214,214)'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 60; i++) {
    const x = hash(i, 1, 44) * size
    const w = 2 + hash(i, 2, 44) * 14
    const light = hash(i, 3, 44) > 0.5
    const grad = ctx.createLinearGradient(x - w, 0, x + w, 0)
    grad.addColorStop(0, 'rgba(214,214,214,0)')
    grad.addColorStop(0.5, light ? 'rgba(255,255,255,0.55)' : 'rgba(90,60,35,0.35)')
    grad.addColorStop(1, 'rgba(214,214,214,0)')
    ctx.fillStyle = grad
    ctx.fillRect(x - w, -20, w * 2, size + 40)
  }
  const tex = new CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = RepeatWrapping
  return tex
}

// -------------------------------------------------------------------------
// The ISLAND GROUND material. All large- AND mid-scale colour variation lives
// in terrainHeight.getGroundColor (non-periodic, domain-warped fbm — see the
// meadow branch there). These two maps only add the FINE, isotropic surface
// grain that per-vertex colour can't carry at mesh resolution: sanding-sugar
// sparkle + tight sponge crumb, and matching micro-relief. Deliberately NO
// mid-scale motif (no drizzle veins, no soft blobs) — those made the small
// tile read as a repeating pattern. Tiled at ~10 world units so the repeat
// registers as texture noise, never as a design.
// -------------------------------------------------------------------------

/** Run `fn` at nine wrapped offsets so a feature straddling an edge is
 * completed on the opposite side — keeps a tiled texture seamless. */
function wrap9(ctx: CanvasRenderingContext2D, size: number, fn: () => void): void {
  for (let ox = -1; ox <= 1; ox++) {
    for (let oy = -1; oy <= 1; oy++) {
      ctx.save()
      ctx.translate(ox * size, oy * size)
      fn()
      ctx.restore()
    }
  }
}

export function createGroundTextures(): {
  map: CanvasTexture
  bumpMap: CanvasTexture
  roughnessMap: CanvasTexture
} {
  const size = 512

  // --- MAP: a FROSTED-SUGAR surface — dense sanding-sugar sparkle (bright
  //     crystal specks + a few shadowed ones) over a soft spatula-spread
  //     shading, so the pastel ground reads as spread sugary frosting, not a
  //     polished plastic sheet.
  const mc = document.createElement('canvas')
  mc.width = mc.height = size
  const m = mc.getContext('2d')!
  // slightly warm, NOT white — a near-white base would wash the vibrant
  // per-vertex frosting colours it multiplies over
  m.fillStyle = 'rgb(250,244,234)'
  m.fillRect(0, 0, size, size)
  // broad soft spatula-swirl shading (very low contrast)
  wrap9(m, size, () => {
    for (let i = 0; i < 16; i++) {
      const x = hash(i, 1, 331) * size
      const y = hash(i, 2, 331) * size
      const r = size * (0.14 + hash(i, 3, 331) * 0.26)
      const light = hash(i, 4, 331) > 0.5
      const g = m.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, light ? 'rgba(255,252,244,0.26)' : 'rgba(214,196,168,0.26)')
      g.addColorStop(1, 'rgba(250,244,234,0)')
      m.fillStyle = g
      m.beginPath()
      m.arc(x, y, r, 0, Math.PI * 2)
      m.fill()
    }
  })
  // dense sanding-sugar crystals — bright, tiny, everywhere (the sugary read),
  // but restrained so they twinkle without bleaching the colour
  for (let i = 0; i < 13000; i++) {
    const x = hash(i, 11, 303) * size
    const y = hash(i, 12, 303) * size
    const r = hash(i, 14, 303)
    m.fillStyle =
      r > 0.8
        ? 'rgba(255,255,255,0.3)'
        : r > 0.38
          ? 'rgba(255,251,240,0.16)'
          : 'rgba(150,124,92,0.13)'
    const s = r > 0.93 ? 1.6 : 1.05
    m.fillRect(x, y, s, s)
  }
  // a few bigger sugar grains catching a highlight
  for (let i = 0; i < 550; i++) {
    const x = hash(i, 21, 305) * size
    const y = hash(i, 22, 305) * size
    m.fillStyle = 'rgba(255,255,255,0.34)'
    m.beginPath()
    m.arc(x, y, 0.8 + hash(i, 23, 305) * 1.3, 0, Math.PI * 2)
    m.fill()
  }
  const map = new CanvasTexture(mc)
  map.wrapS = map.wrapT = RepeatWrapping
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8

  // --- BUMP: soft spread-frosting lobes + sugar-grain clumps + fine grain,
  //     stronger than before so raking light reveals a spread, uneven, sugary
  //     surface rather than a flat plane.
  const bc = document.createElement('canvas')
  bc.width = bc.height = size
  const b = bc.getContext('2d')!
  b.fillStyle = 'rgb(128,128,128)'
  b.fillRect(0, 0, size, size)
  wrap9(b, size, () => {
    for (let i = 0; i < 30; i++) {
      const x = hash(i, 3, 314) * size
      const y = hash(i, 4, 314) * size
      const r = size * (0.06 + hash(i, 5, 314) * 0.16)
      const up = hash(i, 6, 314) > 0.5
      const g = b.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, up ? 'rgba(198,198,198,0.55)' : 'rgba(62,62,62,0.55)')
      g.addColorStop(1, 'rgba(128,128,128,0)')
      b.fillStyle = g
      b.beginPath()
      b.arc(x, y, r, 0, Math.PI * 2)
      b.fill()
    }
  })
  // sugar-grain clumps
  for (let i = 0; i < 2600; i++) {
    const x = hash(i, 5, 312) * size
    const y = hash(i, 6, 312) * size
    const r = 0.9 + hash(i, 7, 312) ** 1.5 * 3.2
    b.fillStyle = hash(i, 8, 312) > 0.5 ? 'rgba(255,255,255,0.34)' : 'rgba(0,0,0,0.3)'
    b.beginPath()
    b.arc(x, y, r, 0, Math.PI * 2)
    b.fill()
  }
  // dense fine grain
  for (let i = 0; i < 9000; i++) {
    const x = hash(i, 9, 313) * size
    const y = hash(i, 10, 313) * size
    b.fillStyle = hash(i, 11, 313) > 0.5 ? 'rgba(255,255,255,0.46)' : 'rgba(0,0,0,0.42)'
    b.fillRect(x, y, 1.2, 1.2)
  }
  const bumpMap = new CanvasTexture(bc)
  bumpMap.wrapS = bumpMap.wrapT = RepeatWrapping
  bumpMap.anisotropy = 4

  // --- ROUGHNESS: matte powdered-sugar base with softer glazed drifts + a few
  //     chalkier patches, so light plays across the surface (not one flat sheen)
  const rc = document.createElement('canvas')
  rc.width = rc.height = size
  const rctx = rc.getContext('2d')!
  rctx.fillStyle = 'rgb(200,200,200)' // ~0.78 matte base
  rctx.fillRect(0, 0, size, size)
  wrap9(rctx, size, () => {
    for (let i = 0; i < 24; i++) {
      const x = hash(i, 1, 341) * size
      const y = hash(i, 2, 341) * size
      const r = size * (0.07 + hash(i, 3, 341) * 0.2)
      const glaze = hash(i, 4, 341) > 0.5
      const g = rctx.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, glaze ? 'rgba(120,120,120,0.5)' : 'rgba(244,244,244,0.4)')
      g.addColorStop(1, 'rgba(200,200,200,0)')
      rctx.fillStyle = g
      rctx.beginPath()
      rctx.arc(x, y, r, 0, Math.PI * 2)
      rctx.fill()
    }
  })
  for (let i = 0; i < 3000; i++) {
    const x = hash(i, 5, 342) * size
    const y = hash(i, 6, 342) * size
    rctx.fillStyle = hash(i, 7, 342) > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(120,120,120,0.14)'
    rctx.fillRect(x, y, 1.6, 1.6)
  }
  const roughnessMap = new CanvasTexture(rc)
  roughnessMap.wrapS = roughnessMap.wrapT = RepeatWrapping
  roughnessMap.anisotropy = 4

  return { map, bumpMap, roughnessMap }
}

/** The TRAIL DECK surface — a genuine baked golden TOFFEE-COOKIE material, not
 * a flat fill: warm mottled bake zones, over-baked flecks + a few dark toffee-
 * chip spots, a sugar-glaze sparkle, and a matching crumb/relief bump so it
 * reads as an edible baked good with a soft caramel sheen. Tileable.
 *
 * `bakeTint` (optional) is multiplied over the finished colour map — a warmer,
 * darker hex turns the base toffee into a deeper graham-cracker bake, which is
 * how the main loop is told apart from the lighter spur trails. It never
 * touches the relief bump. */
export function createCookiePathTextures(bakeTint?: string): { map: CanvasTexture; bump: CanvasTexture } {
  const size = 384

  const mc = document.createElement('canvas')
  mc.width = mc.height = size
  const m = mc.getContext('2d')!
  m.fillStyle = '#d18f42'
  m.fillRect(0, 0, size, size)
  // broad mottled bake zones — lighter risen crumb + darker toffee patches
  wrap9(m, size, () => {
    for (let i = 0; i < 12; i++) {
      const x = hash(i, 1, 401) * size
      const y = hash(i, 2, 401) * size
      const r = size * (0.14 + hash(i, 3, 401) * 0.26)
      const light = hash(i, 4, 401) > 0.5
      const g = m.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, light ? 'rgba(233,190,120,0.5)' : 'rgba(150,92,36,0.42)')
      g.addColorStop(1, 'rgba(209,143,66,0)')
      m.fillStyle = g
      m.beginPath()
      m.arc(x, y, r, 0, Math.PI * 2)
      m.fill()
    }
  })
  // over-baked flecks
  for (let i = 0; i < 520; i++) {
    const x = hash(i, 5, 402) * size
    const y = hash(i, 6, 402) * size
    const r = 1.6 + hash(i, 7, 402) ** 2 * 4.5
    m.fillStyle = hash(i, 8, 402) > 0.5 ? `rgba(120,72,30,${(0.14 + hash(i, 9, 402) * 0.2).toFixed(3)})` : `rgba(244,214,160,${(0.1 + hash(i, 10, 402) * 0.14).toFixed(3)})`
    m.beginPath()
    m.arc(x, y, r, 0, Math.PI * 2)
    m.fill()
  }
  // a few dark toffee-chip / caramelised spots
  for (let i = 0; i < 34; i++) {
    const x = hash(i, 11, 403) * size
    const y = hash(i, 12, 403) * size
    const r = 2.6 + hash(i, 13, 403) * 4.5
    m.fillStyle = `rgba(74,42,16,${(0.4 + hash(i, 14, 403) * 0.25).toFixed(3)})`
    m.beginPath()
    m.arc(x, y, r, 0, Math.PI * 2)
    m.fill()
    m.fillStyle = 'rgba(255,224,178,0.18)'
    m.beginPath()
    m.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, Math.PI * 2)
    m.fill()
  }
  // sugar-glaze sparkle
  for (let i = 0; i < 4200; i++) {
    const x = hash(i, 15, 404) * size
    const y = hash(i, 16, 404) * size
    m.fillStyle = hash(i, 17, 404) > 0.5 ? 'rgba(255,240,208,0.24)' : 'rgba(96,58,24,0.2)'
    m.fillRect(x, y, 1.2, 1.2)
  }
  // Pull the toffee base toward a lighter, less-saturated GRAHAM tan — the raw
  // #d18f42 reads too orange against the pastel ground.
  m.fillStyle = 'rgba(250,240,222,0.37)'
  m.fillRect(0, 0, size, size)
  if (bakeTint) {
    m.globalCompositeOperation = 'multiply'
    m.fillStyle = bakeTint
    m.fillRect(0, 0, size, size)
    m.globalCompositeOperation = 'source-over'
  }
  const map = new CanvasTexture(mc)
  map.wrapS = map.wrapT = RepeatWrapping
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8

  // matching relief: broad rise/fall + fleck bumps + recessed chips + grain
  const bc = document.createElement('canvas')
  bc.width = bc.height = size
  const b = bc.getContext('2d')!
  b.fillStyle = 'rgb(132,132,132)'
  b.fillRect(0, 0, size, size)
  wrap9(b, size, () => {
    for (let i = 0; i < 12; i++) {
      const x = hash(i, 1, 401) * size
      const y = hash(i, 2, 401) * size
      const r = size * (0.14 + hash(i, 3, 401) * 0.26)
      const up = hash(i, 4, 401) > 0.5
      const g = b.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, up ? 'rgba(190,190,190,0.5)' : 'rgba(74,74,74,0.5)')
      g.addColorStop(1, 'rgba(132,132,132,0)')
      b.fillStyle = g
      b.beginPath()
      b.arc(x, y, r, 0, Math.PI * 2)
      b.fill()
    }
  })
  for (let i = 0; i < 520; i++) {
    const x = hash(i, 5, 402) * size
    const y = hash(i, 6, 402) * size
    const r = 1.6 + hash(i, 7, 402) ** 2 * 4.5
    b.fillStyle = hash(i, 8, 402) > 0.5 ? 'rgba(210,210,210,0.4)' : 'rgba(50,50,50,0.4)'
    b.beginPath()
    b.arc(x, y, r, 0, Math.PI * 2)
    b.fill()
  }
  for (let i = 0; i < 34; i++) {
    const x = hash(i, 11, 403) * size
    const y = hash(i, 12, 403) * size
    b.fillStyle = 'rgba(40,40,40,0.5)'
    b.beginPath()
    b.arc(x, y, 2.6 + hash(i, 13, 403) * 4.5, 0, Math.PI * 2)
    b.fill()
  }
  for (let i = 0; i < 7000; i++) {
    const x = hash(i, 15, 404) * size
    const y = hash(i, 16, 404) * size
    b.fillStyle = hash(i, 17, 404) > 0.5 ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.38)'
    b.fillRect(x, y, 1.2, 1.2)
  }
  const bump = new CanvasTexture(bc)
  bump.wrapS = bump.wrapT = RepeatWrapping
  bump.anisotropy = 4

  return { map, bump }
}

/** A carved candy SIGNBOARD texture with a word painted on it — drawn on a
 * <canvas>, no font asset (falls back through the stack to a system serif).
 * Used at the Project Harbour for the per-berth project name and the
 * "PROJECTS" entrance board — the only baked text in the world. */
export function createSignTexture(
  text: string,
  opts: { bg?: string; fg?: string; borderColor?: string; subtitle?: string; width?: number; height?: number } = {},
): CanvasTexture {
  const w = opts.width ?? 512
  const h = opts.height ?? 176
  const bg = opts.bg ?? '#f3e0be'
  const fg = opts.fg ?? '#5a3018'
  const borderColor = opts.borderColor ?? fg
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)
  // faint grain streaks so it reads as a carved board, not a flat card
  ctx.strokeStyle = 'rgba(90,48,24,0.12)'
  ctx.lineWidth = 3
  for (let i = 0; i < 6; i++) {
    const y = ((i + 0.5) / 6) * h
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.bezierCurveTo(w * 0.3, y - 8, w * 0.6, y + 8, w, y)
    ctx.stroke()
  }
  ctx.strokeStyle = borderColor
  ctx.lineWidth = Math.max(8, h * 0.05)
  ctx.strokeRect(ctx.lineWidth, ctx.lineWidth, w - ctx.lineWidth * 2, h - ctx.lineWidth * 2)
  ctx.fillStyle = fg
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const hasSubtitle = Boolean(opts.subtitle)
  let fontSize = Math.round(h * (hasSubtitle ? 0.39 : 0.5))
  const maxTextW = w * 0.82
  do {
    ctx.font = `700 ${fontSize}px Georgia, "Times New Roman", serif`
    if (ctx.measureText(text).width <= maxTextW) break
    fontSize -= 4
  } while (fontSize > 14)
  ctx.fillText(text, w / 2, hasSubtitle ? h * 0.41 : h / 2 + h * 0.03)
  if (opts.subtitle) {
    ctx.fillStyle = borderColor === fg ? fg : borderColor
    let subSize = Math.round(h * 0.16)
    do {
      ctx.font = `700 ${subSize}px Georgia, "Times New Roman", serif`
      if (ctx.measureText(opts.subtitle).width <= maxTextW) break
      subSize -= 2
    } while (subSize > 11)
    ctx.fillText(opts.subtitle, w / 2, h * 0.74)
  }
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

const swirlCache = new Map<string, CanvasTexture>()
/** A candy SWIRL — a fat cream spiral on a tinted ground, for the project
 * ships' waffle sails (see the Project Port reference sheet). Cached per tint. */
export function createSwirlTexture(tint: string): CanvasTexture {
  const cached = swirlCache.get(tint)
  if (cached) return cached
  const s = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = s
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = tint
  ctx.fillRect(0, 0, s, s)
  ctx.translate(s / 2, s / 2)
  ctx.lineCap = 'round'
  for (const [col, wid, off] of [
    ['rgba(255,248,236,0.9)', s * 0.11, 0],
    [tint, s * 0.05, 0.5],
  ] as const) {
    ctx.strokeStyle = col
    ctx.lineWidth = wid
    ctx.beginPath()
    for (let a = 0; a < Math.PI * 5; a += 0.12) {
      const r = (a / (Math.PI * 5)) * s * 0.46
      const x = Math.cos(a + off) * r
      const y = Math.sin(a + off) * r
      if (a === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4
  swirlCache.set(tint, tex)
  return tex
}

const sailCache = new Map<string, CanvasTexture>()
/** A project ship's SAIL — soft VERTICAL stripes (the project's tint alternating
 * with vanilla cream) dusted with rainbow sprinkles, per the ship reference
 * sheet. Cached per tint. */
export function createSailTexture(tint: string): CanvasTexture {
  const cached = sailCache.get(tint)
  if (cached) return cached
  const s = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = s
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff6ec'
  ctx.fillRect(0, 0, s, s)
  ctx.fillStyle = tint
  const stripes = 5
  for (let i = 0; i < stripes; i++) {
    ctx.fillRect(((i + 0.28) / stripes) * s, 0, (0.44 / stripes) * s, s)
  }
  // a soft cream drip band across the top
  ctx.fillStyle = 'rgba(255,248,236,0.92)'
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(s, 0)
  ctx.lineTo(s, s * 0.14)
  for (let x = s; x >= 0; x -= s / 8) ctx.quadraticCurveTo(x - s / 16, s * 0.22, x - s / 8, s * 0.13)
  ctx.closePath()
  ctx.fill()
  // rainbow sprinkles
  const cols = ['#e14a41', '#4a86e0', '#f4c944', '#37b3a3', '#9a63d1', '#8bc86b', '#ef73a6']
  for (let i = 0; i < 90; i++) {
    const x = hash(i, 5, 2) * s
    const y = s * 0.2 + hash(i, 6, 2) * s * 0.78
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(hash(i, 7, 2) * Math.PI)
    ctx.fillStyle = cols[Math.floor(hash(i, 8, 2) * cols.length)]
    ctx.fillRect(-3, -1, 6, 2)
    ctx.restore()
  }
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4
  sailCache.set(tint, tex)
  return tex
}

/** A ship's NAME PLAQUE — a rounded vanilla-icing medallion with a scalloped
 * rim, a little crown, and the project name in brown serif. Drawn with alpha so
 * it sits as a decal on the sail. Cached per name. */
const plaqueCache = new Map<string, CanvasTexture>()
export function createPlaqueTexture(name: string): CanvasTexture {
  const cached = plaqueCache.get(name)
  if (cached) return cached
  const w = 460
  const h = 360
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, w, h)
  const cx = w / 2
  const cy = h / 2 + 14
  const rx = 176
  const ry = 122
  // scalloped rim
  ctx.fillStyle = '#fbe9d2'
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2
    ctx.beginPath()
    ctx.arc(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, 20, 0, Math.PI * 2)
    ctx.fill()
  }
  // medallion body
  ctx.fillStyle = '#fff6ec'
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#e7c9a3'
  ctx.lineWidth = 6
  ctx.stroke()
  // crown
  ctx.fillStyle = '#5a3018'
  ctx.beginPath()
  const cwd = 78
  const cbot = cy - ry + 44
  ctx.moveTo(cx - cwd, cbot)
  ctx.lineTo(cx - cwd, cbot - 30)
  ctx.lineTo(cx - cwd / 2, cbot - 8)
  ctx.lineTo(cx, cbot - 40)
  ctx.lineTo(cx + cwd / 2, cbot - 8)
  ctx.lineTo(cx + cwd, cbot - 30)
  ctx.lineTo(cx + cwd, cbot)
  ctx.closePath()
  ctx.fill()
  // name (auto-fit, may wrap to two lines on a space)
  ctx.fillStyle = '#5a3018'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const words = name.split(/\s+/)
  const lines = words.length > 1 && name.length > 9 ? [words[0], words.slice(1).join(' ')] : [name]
  let fs = 92
  const maxW = rx * 1.5
  do {
    ctx.font = `700 ${fs}px Georgia, "Times New Roman", serif`
    if (lines.every((l) => ctx.measureText(l).width <= maxW)) break
    fs -= 4
  } while (fs > 20)
  const lh = fs * 1.05
  lines.forEach((l, i) => ctx.fillText(l, cx, cy + 22 + (i - (lines.length - 1) / 2) * lh))
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4
  plaqueCache.set(name, tex)
  return tex
}

let contactShadowCache: CanvasTexture | null = null
/** Soft radial dark-cocoa blob texture used for lightweight contact shadows
 *  under the avatar and scattered props when real shadow maps are disabled. */
export function getContactShadowTexture(): CanvasTexture {
  if (contactShadowCache) return contactShadowCache
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const half = size / 2
  const grad = ctx.createRadialGradient(half, half, size * 0.04, half, half, half)
  grad.addColorStop(0, 'rgba(42, 22, 12, 0.56)')
  grad.addColorStop(0.55, 'rgba(42, 22, 12, 0.24)')
  grad.addColorStop(1, 'rgba(42, 22, 12, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  contactShadowCache = tex
  return tex
}

export interface CompassEntry {
  label: string
  /** World bearing atan2(dz, dx) from the summit overlook center. */
  angleRad: number
  color: string
  distLabel?: string
}

let compassCache: CanvasTexture | null = null
/** Etched brass-and-cookie circular compass rose inlaid into the Cherry Summit
 *  overlook deck, pointing toward the actual world bearings of island landmarks. */
export function createSummitCompassTexture(entries: readonly CompassEntry[]): CanvasTexture {
  if (compassCache) return compassCache
  const size = 1024
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const cx = size / 2
  const cy = size / 2
  const r = size * 0.48

  // Warm cream-cookie disc with subtle radial shading
  const bg = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r)
  bg.addColorStop(0, '#fff7e6')
  bg.addColorStop(0.68, '#f5deb3')
  bg.addColorStop(0.92, '#e2b878')
  bg.addColorStop(1, '#9c6e21')
  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fill()

  // Concentric brass rings
  ctx.strokeStyle = '#9c6e21'
  ctx.lineWidth = 18
  ctx.beginPath()
  ctx.arc(cx, cy, r - 14, 0, Math.PI * 2)
  ctx.stroke()

  ctx.strokeStyle = '#c8922e'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.arc(cx, cy, r - 44, 0, Math.PI * 2)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(110, 62, 24, 0.35)'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.48, 0, Math.PI * 2)
  ctx.stroke()

  // Degree tick marks
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2
    const major = i % 6 === 0
    const inner = r - (major ? 44 : 30)
    const outer = r - 20
    ctx.strokeStyle = major ? '#6e3d18' : 'rgba(110, 62, 24, 0.45)'
    ctx.lineWidth = major ? 5 : 2.5
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner)
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer)
    ctx.stroke()
  }

  // Classic 8-point brass star in center
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const len = i % 2 === 0 ? r * 0.34 : r * 0.2
    const w = i % 2 === 0 ? 0.22 : 0.16
    ctx.fillStyle = i % 2 === 0 ? '#d9a441' : '#b77f28'
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx + Math.cos(a - w) * (len * 0.32), cy + Math.sin(a - w) * (len * 0.32))
    ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = i % 2 === 0 ? '#7a4a18' : '#8e5920'
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx + Math.cos(a + w) * (len * 0.32), cy + Math.sin(a + w) * (len * 0.32))
    ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len)
    ctx.closePath()
    ctx.fill()
  }

  // Center cherry-gold medallion
  ctx.fillStyle = '#e04f7a'
  ctx.beginPath()
  ctx.arc(cx, cy, 42, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#ffd046'
  ctx.lineWidth = 8
  ctx.stroke()
  ctx.fillStyle = '#fff9ec'
  ctx.font = '700 22px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('YOU', cx, cy)

  // Landmark bearing arrows & readable etched labels
  for (const entry of entries) {
    const a = entry.angleRad
    const cos = Math.cos(a)
    const sin = Math.sin(a)
    const tipR = r - 66
    const baseR = r * 0.38

    // Colored pointer ray
    ctx.strokeStyle = entry.color
    ctx.lineWidth = 10
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(cx + cos * baseR, cy + sin * baseR)
    ctx.lineTo(cx + cos * (tipR - 20), cy + sin * (tipR - 20))
    ctx.stroke()

    // Arrowhead
    ctx.fillStyle = entry.color
    ctx.beginPath()
    ctx.moveTo(cx + cos * tipR, cy + sin * tipR)
    ctx.lineTo(cx + Math.cos(a - 0.085) * (tipR - 36), cy + Math.sin(a - 0.085) * (tipR - 36))
    ctx.lineTo(cx + Math.cos(a + 0.085) * (tipR - 36), cy + Math.sin(a + 0.085) * (tipR - 36))
    ctx.closePath()
    ctx.fill()

    // Pill label angled along the radius (flipped upright on left half)
    ctx.save()
    const labelR = r * 0.65
    ctx.translate(cx + cos * labelR, cy + sin * labelR)
    let rot = a
    if (cos < 0) rot += Math.PI
    ctx.rotate(rot)
    ctx.font = '700 26px Georgia, "Times New Roman", serif'
    const text = entry.distLabel ? `${entry.label} · ${entry.distLabel}` : entry.label
    const tw = ctx.measureText(text).width
    const padX = 14
    const bh = 38
    ctx.fillStyle = 'rgba(255, 248, 232, 0.94)'
    ctx.strokeStyle = entry.color
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.roundRect(-tw / 2 - padX, -bh / 2, tw + padX * 2, bh, 14)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#4e2812'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, 0, 1)
    ctx.restore()
  }

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4
  compassCache = tex
  return tex
}

let rainbowSlideCache: CanvasTexture | null = null
/** Glossy rainbow frosting stripes running parallel along the U axis (so U spans
 *  the slide width and V runs smoothly down the length of the chute). */
export function getRainbowSlideTexture(): CanvasTexture {
  if (rainbowSlideCache) return rainbowSlideCache
  const w = 512
  const h = 128
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const stripes = [
    '#fff5e6', // cream bolster left
    '#ff6b9d', // strawberry
    '#ff9f5a', // peach-tangerine
    '#ffe066', // lemon drop
    '#7be3a8', // mint
    '#6bc5ff', // blueberry sky
    '#c08cff', // lavender
    '#fff5e6', // cream bolster right
  ]
  const sw = w / stripes.length
  stripes.forEach((col, i) => {
    ctx.fillStyle = col
    ctx.fillRect(i * sw, 0, sw + 1, h)
  })
  // Subtle glossy sparkle dots along the frosting bands
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)'
  for (let i = 0; i < 42; i++) {
    const px = hash(i, 1, 7) * w
    const py = hash(i, 2, 7) * h
    ctx.beginPath()
    ctx.arc(px, py, 2 + hash(i, 3, 7) * 3, 0, Math.PI * 2)
    ctx.fill()
  }
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.repeat.set(1, 16)
  tex.anisotropy = 4
  rainbowSlideCache = tex
  return tex
}

let photoSpotCache: CanvasTexture | null = null
/** Cute strawberry-and-cream camera medallion marking the summit Postcard Photo Spot. */
export function getPhotoSpotTexture(): CanvasTexture {
  if (photoSpotCache) return photoSpotCache
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const cx = size / 2
  const cy = size / 2

  ctx.fillStyle = '#ff6d9c'
  ctx.beginPath()
  ctx.arc(cx, cy, 120, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#fff7e8'
  ctx.lineWidth = 14
  ctx.beginPath()
  ctx.arc(cx, cy, 108, 0, Math.PI * 2)
  ctx.stroke()

  // Minimal camera icon
  ctx.fillStyle = '#fff7e8'
  ctx.beginPath()
  ctx.roundRect(cx - 54, cy - 30, 108, 70, 14)
  ctx.fill()
  ctx.beginPath()
  ctx.roundRect(cx - 24, cy - 48, 48, 22, 8)
  ctx.fill()
  ctx.fillStyle = '#ff6d9c'
  ctx.beginPath()
  ctx.arc(cx, cy + 5, 22, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#ffd86b'
  ctx.beginPath()
  ctx.arc(cx, cy + 5, 11, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#fff7e8'
  ctx.font = '700 22px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('PHOTO SPOT', cx, cy + 72)

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4
  photoSpotCache = tex
  return tex
}
