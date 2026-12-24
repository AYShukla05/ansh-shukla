import { CanvasTexture, LinearFilter, RepeatWrapping, SRGBColorSpace } from 'three'

const cache = new Map<string, CanvasTexture>()

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  return [c, ctx]
}

function finalize(key: string, canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, srgb = true): CanvasTexture {
  const tex = new CanvasTexture(canvas)
  if (srgb) tex.colorSpace = SRGBColorSpace
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.anisotropy = 4
  tex.needsUpdate = true
  cache.set(key, tex)
  return tex
}

export function getCobbleTexture(): CanvasTexture {
  const key = 'cobble'
  const existing = cache.get(key)
  if (existing) return existing
  const [c, ctx] = makeCanvas(512, 512)
  ctx.fillStyle = '#403b35'
  ctx.fillRect(0, 0, 512, 512)

  const rows = 8
  const rowH = 512 / rows
  const shades = ['#a69882', '#978974', '#8b7d69', '#b0a28c', '#7d705e']
  for (let r = 0; r < rows; r++) {
    const cols = 6 + (r % 2)
    const offset = (r % 2) * 32
    const w = 512 / cols
    for (let i = -1; i <= cols; i++) {
      const x = i * w + offset + 3
      const y = r * rowH + 3
      const bw = w - 6
      const bh = rowH - 6
      ctx.fillStyle = shades[(r * 7 + i * 3 + 12) % shades.length]
      ctx.beginPath()
      ctx.roundRect(x, y, bw, bh, 8)
      ctx.fill()
      // Subtle top bevel highlight
      ctx.fillStyle = 'rgba(255,250,240,0.22)'
      ctx.fillRect(x + 4, y + 3, bw - 8, 5)
      // Tiny moss speck in mortar joints
      if ((r + i) % 5 === 0) {
        ctx.fillStyle = 'rgba(72, 118, 76, 0.35)'
        ctx.beginPath()
        ctx.arc(x + 2, y + bh, 6, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  return finalize(key, c, 4, 4, true)
}

export function getVerdigrisTexture(): CanvasTexture {
  const key = 'verdigris'
  const existing = cache.get(key)
  if (existing) return existing
  const [c, ctx] = makeCanvas(256, 256)
  const g = ctx.createLinearGradient(0, 0, 0, 256)
  g.addColorStop(0, '#44a99f')
  g.addColorStop(0.55, '#2b837b')
  g.addColorStop(1, '#1e5c56')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  // Standing seam copper ribs
  ctx.strokeStyle = 'rgba(19, 48, 45, 0.42)'
  ctx.lineWidth = 4
  for (let x = 0; x <= 256; x += 32) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, 256)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(145, 226, 214, 0.25)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x + 3, 0)
    ctx.lineTo(x + 3, 256)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(19, 48, 45, 0.42)'
    ctx.lineWidth = 4
  }
  return finalize(key, c, 2, 1, true)
}

export function getClockFaceTexture(): CanvasTexture {
  const key = 'clockface'
  const existing = cache.get(key)
  if (existing) return existing
  const [c, ctx] = makeCanvas(512, 512)
  ctx.clearRect(0, 0, 512, 512)
  const cx = 256
  const cy = 256
  const grad = ctx.createRadialGradient(cx, cy, 20, cx, cy, 240)
  grad.addColorStop(0, '#fff4cf')
  grad.addColorStop(0.75, '#f2d38a')
  grad.addColorStop(1, '#b88332')
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(cx, cy, 240, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = '#332414'
  ctx.lineWidth = 14
  ctx.beginPath()
  ctx.arc(cx, cy, 228, 0, Math.PI * 2)
  ctx.stroke()

  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.arc(cx, cy, 182, 0, Math.PI * 2)
  ctx.stroke()

  // Hour ticks & celestial dots
  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
  ctx.fillStyle = '#2b1e10'
  ctx.font = 'bold 34px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2
    const rx = cx + Math.cos(a) * 204
    const ry = cy + Math.sin(a) * 204
    ctx.fillText(numerals[i], rx, ry)
    const tx1 = cx + Math.cos(a) * 158
    const ty1 = cy + Math.sin(a) * 158
    const tx2 = cx + Math.cos(a) * 176
    const ty2 = cy + Math.sin(a) * 176
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.moveTo(tx1, ty1)
    ctx.lineTo(tx2, ty2)
    ctx.stroke()
  }

  // Subtle compass star center
  ctx.fillStyle = '#8b5e1d'
  ctx.beginPath()
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    const r = i % 2 === 0 ? 78 : 28
    const px = cx + Math.cos(a) * r
    const py = cy + Math.sin(a) * r
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fill()

  // Central gilded hub rosette (real 3D brass hands animate in SkyLandmarks)
  ctx.fillStyle = '#d99e3a'
  ctx.beginPath()
  ctx.arc(cx, cy, 18, 0, Math.PI * 2)
  ctx.fill()

  return finalize(key, c, 1, 1, true)
}

export function getStainedGlassTexture(): CanvasTexture {
  const key = 'stained_glass'
  const existing = cache.get(key)
  if (existing) return existing
  const [c, ctx] = makeCanvas(128, 256)
  const g = ctx.createLinearGradient(0, 0, 0, 256)
  g.addColorStop(0, '#ffe399')
  g.addColorStop(0.55, '#ffb84d')
  g.addColorStop(1, '#d97828')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 256)
  // Mullions
  ctx.strokeStyle = '#2d2219'
  ctx.lineWidth = 7
  ctx.strokeRect(4, 4, 120, 248)
  ctx.beginPath()
  ctx.moveTo(64, 0)
  ctx.lineTo(64, 256)
  ctx.moveTo(0, 86)
  ctx.lineTo(128, 86)
  ctx.moveTo(0, 170)
  ctx.lineTo(128, 170)
  ctx.stroke()
  // Diamond leadwork
  ctx.lineWidth = 3
  ctx.strokeStyle = 'rgba(45, 34, 25, 0.55)'
  for (let y = 0; y < 256; y += 32) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(128, y + 64)
    ctx.moveTo(128, y)
    ctx.lineTo(0, y + 64)
    ctx.stroke()
  }
  return finalize(key, c, 1, 1, true)
}

export function getCanvasEnvelopeTexture(): CanvasTexture {
  const key = 'balloon_canvas'
  const existing = cache.get(key)
  if (existing) return existing
  const [c, ctx] = makeCanvas(512, 256)
  ctx.fillStyle = '#f2e6ca'
  ctx.fillRect(0, 0, 512, 256)
  // Alternating ribbed gores
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = (y / 32) % 2 === 0 ? '#ebe0c3' : '#dcc99e'
    ctx.fillRect(0, y, 512, 32)
    ctx.strokeStyle = 'rgba(130, 92, 38, 0.35)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(512, y)
    ctx.stroke()
  }
  // Ornate brass equatorial ribbon
  ctx.fillStyle = '#2e8b82'
  ctx.fillRect(0, 108, 512, 40)
  ctx.fillStyle = '#c99238'
  ctx.fillRect(0, 104, 512, 6)
  ctx.fillRect(0, 146, 512, 6)
  // Subtle diamond crest pattern
  ctx.fillStyle = '#f4cb6a'
  for (let x = 24; x < 512; x += 64) {
    ctx.beginPath()
    ctx.moveTo(x, 118)
    ctx.lineTo(x + 12, 128)
    ctx.lineTo(x, 138)
    ctx.lineTo(x - 12, 128)
    ctx.closePath()
    ctx.fill()
  }
  return finalize(key, c, 1, 1, true)
}

export function getSoftShadowTexture(): CanvasTexture {
  const key = 'soft_ao'
  const existing = cache.get(key)
  if (existing) return existing
  const [c, ctx] = makeCanvas(128, 128)
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62)
  g.addColorStop(0, 'rgba(15, 18, 28, 0.45)')
  g.addColorStop(0.55, 'rgba(15, 18, 28, 0.16)')
  g.addColorStop(1, 'rgba(15, 18, 28, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const tex = new CanvasTexture(c)
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  cache.set(key, tex)
  return tex
}

export function getGlowSpriteTexture(): CanvasTexture {
  const key = 'glow_sprite'
  const existing = cache.get(key)
  if (existing) return existing
  const [c, ctx] = makeCanvas(128, 128)
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62)
  g.addColorStop(0, 'rgba(255, 246, 210, 1)')
  g.addColorStop(0.28, 'rgba(255, 210, 110, 0.65)')
  g.addColorStop(0.65, 'rgba(255, 175, 65, 0.14)')
  g.addColorStop(1, 'rgba(255, 160, 50, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  cache.set(key, tex)
  return tex
}

/** Tight, sharp four-point star core glow so distant lanterns sparkle crisply instead of blurring */
export function getCrispStarGlowTexture(): CanvasTexture {
  const key = 'crisp_star_glow'
  const existing = cache.get(key)
  if (existing) return existing
  const [c, ctx] = makeCanvas(128, 128)
  const g = ctx.createRadialGradient(64, 64, 1, 64, 64, 58)
  g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)')
  g.addColorStop(0.14, 'rgba(255, 255, 255, 0.92)')
  g.addColorStop(0.28, 'rgba(255, 240, 210, 0.34)')
  g.addColorStop(0.52, 'rgba(255, 220, 170, 0.06)')
  g.addColorStop(1.0, 'rgba(255, 210, 150, 0.0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  // Subtle crisp 4-point diamond flare rays
  ctx.save()
  ctx.translate(64, 64)
  for (let i = 0; i < 2; i++) {
    ctx.rotate(i * (Math.PI / 2))
    const rg = ctx.createLinearGradient(-46, 0, 46, 0)
    rg.addColorStop(0, 'rgba(255,255,255,0)')
    rg.addColorStop(0.45, 'rgba(255,255,255,0.28)')
    rg.addColorStop(0.5, 'rgba(255,255,255,0.85)')
    rg.addColorStop(0.55, 'rgba(255,255,255,0.28)')
    rg.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = rg
    ctx.fillRect(-46, -1.6, 92, 3.2)
  }
  ctx.restore()
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  cache.set(key, tex)
  return tex
}

export function getSoftPuffTexture(): CanvasTexture {
  const key = 'soft_puff'
  const existing = cache.get(key)
  if (existing) return existing
  const [c, ctx] = makeCanvas(128, 128)
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 60)
  g.addColorStop(0, 'rgba(255, 255, 255, 0.96)')
  g.addColorStop(0.38, 'rgba(255, 255, 255, 0.62)')
  g.addColorStop(0.72, 'rgba(255, 255, 255, 0.16)')
  g.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  cache.set(key, tex)
  return tex
}

export function getLimestoneTexture(): CanvasTexture {
  const key = 'limestone'
  const existing = cache.get(key)
  if (existing) return existing
  const [c, ctx] = makeCanvas(512, 512)
  ctx.fillStyle = '#6f6351'
  ctx.fillRect(0, 0, 512, 512)

  const rows = 10
  const rh = 512 / rows
  const shades = ['#c2b294', '#b5a383', '#a69374', '#cbbba0', '#988669']
  for (let r = 0; r < rows; r++) {
    const cols = 4 + (r % 2)
    const offset = (r % 2) * 44
    const cw = 512 / cols
    for (let i = -1; i <= cols; i++) {
      const x = i * cw + offset + 2
      const y = r * rh + 2
      ctx.fillStyle = shades[(r * 5 + i * 3 + 20) % shades.length]
      ctx.fillRect(x, y, cw - 4, rh - 4)
      ctx.fillStyle = 'rgba(255,248,232,0.18)'
      ctx.fillRect(x, y, cw - 4, 4)
      ctx.fillStyle = 'rgba(72,62,48,0.14)'
      ctx.fillRect(x, y + rh - 8, cw - 4, 4)
    }
  }
  return finalize(key, c, 2, 2, true)
}

export function getBrickTexture(): CanvasTexture {
  const key = 'warm_brick'
  const existing = cache.get(key)
  if (existing) return existing
  const [c, ctx] = makeCanvas(256, 256)
  ctx.fillStyle = '#5c4b42'
  ctx.fillRect(0, 0, 256, 256)
  const rows = 12
  const rh = 256 / rows
  const shades = ['#9e4f38', '#ad593f', '#8a432f', '#a6553d', '#944a35']
  for (let r = 0; r < rows; r++) {
    const cols = 6
    const cw = 256 / cols
    const off = (r % 2) * (cw * 0.5)
    for (let i = -1; i <= cols; i++) {
      ctx.fillStyle = shades[(r * 7 + i * 5 + 18) % shades.length]
      ctx.fillRect(i * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3)
    }
  }
  return finalize(key, c, 2, 1.5, true)
}

export function getWaterfallTexture(): CanvasTexture {
  const key = 'waterfall'
  const existing = cache.get(key)
  if (existing) return existing
  const [c, ctx] = makeCanvas(128, 256)
  const g = ctx.createLinearGradient(0, 0, 128, 0)
  g.addColorStop(0, 'rgba(130, 210, 232, 0.2)')
  g.addColorStop(0.5, 'rgba(218, 246, 255, 0.85)')
  g.addColorStop(1, 'rgba(130, 210, 232, 0.2)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 256)
  for (let i = 0; i < 28; i++) {
    const sx = (i * 47) % 120
    const sy = (i * 83) % 256
    const sh = 28 + (i % 5) * 18
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.68)' : 'rgba(145,220,242,0.5)'
    ctx.fillRect(sx, sy, 4 + (i % 3) * 2, sh)
  }
  return finalize(key, c, 1, 2, true)
}

/** Painterly multi-lobed billowing cumulus cloud bank with warm lit top and delicate cool base */
export function getCloudBankTexture(): CanvasTexture {
  const key = 'cloud_bank'
  const existing = cache.get(key)
  if (existing) return existing
  const [c, ctx] = makeCanvas(512, 256)
  ctx.clearRect(0, 0, 512, 256)

  const puffs: Array<[number, number, number, number]> = [
    [130, 152, 92, 0.72],
    [195, 118, 86, 0.88],
    [264, 96, 98, 0.95],
    [336, 122, 82, 0.84],
    [392, 156, 74, 0.68],
    [220, 168, 108, 0.66],
    [306, 170, 102, 0.62],
  ]

  // Soft shaded underbelly pass
  for (const [px, py, pr, a] of puffs) {
    const g = ctx.createRadialGradient(px, py + pr * 0.22, pr * 0.08, px, py + pr * 0.14, pr * 1.08)
    g.addColorStop(0, `rgba(176, 190, 212, ${a * 0.58})`)
    g.addColorStop(0.55, `rgba(188, 202, 222, ${a * 0.26})`)
    g.addColorStop(1, 'rgba(188, 202, 222, 0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(px, py + pr * 0.14, pr * 1.08, 0, Math.PI * 2)
    ctx.fill()
  }

  // Luminous sunlit billowing crown pass
  for (const [px, py, pr, a] of puffs) {
    const g = ctx.createRadialGradient(px - pr * 0.14, py - pr * 0.26, pr * 0.08, px, py, pr)
    g.addColorStop(0, `rgba(255, 255, 255, ${a})`)
    g.addColorStop(0.5, `rgba(252, 250, 246, ${a * 0.72})`)
    g.addColorStop(0.82, `rgba(240, 244, 250, ${a * 0.22})`)
    g.addColorStop(1, 'rgba(240, 244, 250, 0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(px, py, pr, 0, Math.PI * 2)
    ctx.fill()
  }

  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  cache.set(key, tex)
  return tex
}

/** Soft feathered crepuscular sunbeam shaft for painterly Day & Sunset sky atmosphere */
export function getGodRayTexture(): CanvasTexture {
  const key = 'god_ray_beam'
  const existing = cache.get(key)
  if (existing) return existing
  const [c, ctx] = makeCanvas(128, 256)
  ctx.clearRect(0, 0, 128, 256)
  const gX = ctx.createLinearGradient(0, 0, 128, 0)
  gX.addColorStop(0, 'rgba(255,244,210,0)')
  gX.addColorStop(0.32, 'rgba(255,244,210,0.45)')
  gX.addColorStop(0.5, 'rgba(255,250,232,0.92)')
  gX.addColorStop(0.68, 'rgba(255,244,210,0.45)')
  gX.addColorStop(1, 'rgba(255,244,210,0)')
  ctx.fillStyle = gX
  ctx.fillRect(0, 0, 128, 256)

  ctx.globalCompositeOperation = 'destination-in'
  const gY = ctx.createLinearGradient(0, 0, 0, 256)
  gY.addColorStop(0, 'rgba(255,255,255,0)')
  gY.addColorStop(0.22, 'rgba(255,255,255,0.95)')
  gY.addColorStop(0.75, 'rgba(255,255,255,0.48)')
  gY.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = gY
  ctx.fillRect(0, 0, 128, 256)
  ctx.globalCompositeOperation = 'source-over'

  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  cache.set(key, tex)
  return tex
}

/** Non-sRGB carved limestone masonry bump map for realistic stone block mortar relief */
export function getLimestoneBumpTexture(): CanvasTexture {
  const key = 'limestone_bump'
  const existing = cache.get(key)
  if (existing) return existing
  const [c, ctx] = makeCanvas(512, 512)
  ctx.fillStyle = '#303030'
  ctx.fillRect(0, 0, 512, 512)
  const rows = 10
  const rh = 512 / rows
  for (let r = 0; r < rows; r++) {
    const cols = 4 + (r % 2)
    const offset = (r % 2) * 44
    const cw = 512 / cols
    for (let i = -1; i <= cols; i++) {
      const v = 165 + ((r * 37 + i * 29) % 58)
      ctx.fillStyle = `rgb(${v},${v},${v})`
      ctx.fillRect(i * cw + offset + 3, r * rh + 3, cw - 6, rh - 6)
    }
  }
  return finalize(key, c, 2, 2, false)
}

/** Non-sRGB standing-seam copper / slate shingle bump map for roofs & barrels */
export function getRoofShingleBumpTexture(): CanvasTexture {
  const key = 'roof_shingle_bump'
  const existing = cache.get(key)
  if (existing) return existing
  const [c, ctx] = makeCanvas(256, 256)
  ctx.fillStyle = '#606060'
  ctx.fillRect(0, 0, 256, 256)
  for (let y = 0; y < 256; y += 32) {
    const g = ctx.createLinearGradient(0, y, 0, y + 32)
    g.addColorStop(0, '#c8c8c8')
    g.addColorStop(0.85, '#969696')
    g.addColorStop(1, '#303030')
    ctx.fillStyle = g
    ctx.fillRect(0, y, 256, 32)
    const off = ((y / 32) % 2) * 16
    ctx.fillStyle = '#404040'
    for (let x = off; x < 256; x += 32) {
      ctx.fillRect(x, y, 2, 32)
    }
  }
  return finalize(key, c, 3, 2, false)
}

/** Non-sRGB brushed antique brass bump map for subtle patina texture */
export function getBrushedBrassBumpTexture(): CanvasTexture {
  const key = 'brushed_brass_bump'
  const existing = cache.get(key)
  if (existing) return existing
  const [c, ctx] = makeCanvas(256, 256)
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 180; i++) {
    const y = (i * 19) % 256
    const v = 96 + ((i * 53) % 68)
    ctx.fillStyle = `rgb(${v},${v},${v})`
    ctx.fillRect(0, y, 256, 1.5)
  }
  return finalize(key, c, 2, 2, false)
}
