import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

function hash(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 112.9 + y * 271.3 + seed * 61.7) * 37812.294
  return n - Math.floor(n)
}

/** Procedural crisp snow-grain albedo + bump + frost roughness maps. */
export function createSnowGroundTextures(): {
  map: CanvasTexture
  bumpMap: CanvasTexture
  roughnessMap: CanvasTexture
} {
  const size = 512

  const mc = document.createElement('canvas')
  mc.width = mc.height = size
  const m = mc.getContext('2d')!
  m.fillStyle = 'rgb(245, 250, 255)'
  m.fillRect(0, 0, size, size)

  for (let i = 0; i < 9000; i++) {
    const x = hash(i, 1, 13) * size
    const y = hash(i, 2, 13) * size
    const r = hash(i, 3, 13)
    m.fillStyle =
      r > 0.85
        ? 'rgba(255,255,255,0.45)'
        : r > 0.4
          ? 'rgba(220,238,255,0.22)'
          : 'rgba(130,175,220,0.16)'
    m.fillRect(x, y, r > 0.92 ? 2 : 1.2, r > 0.92 ? 2 : 1.2)
  }

  const map = new CanvasTexture(mc)
  map.wrapS = map.wrapT = RepeatWrapping
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8

  const bc = document.createElement('canvas')
  bc.width = bc.height = size
  const b = bc.getContext('2d')!
  b.fillStyle = 'rgb(128,128,128)'
  b.fillRect(0, 0, size, size)
  for (let i = 0; i < 36; i++) {
    const x = hash(i, 1, 77) * size
    const y = hash(i, 2, 77) * size
    const rx = 28 + hash(i, 3, 77) * 70
    const grad = b.createRadialGradient(x, y, 0, x, y, rx)
    grad.addColorStop(0, hash(i, 4, 77) > 0.5 ? 'rgba(180,180,180,0.45)' : 'rgba(80,80,80,0.45)')
    grad.addColorStop(1, 'rgba(128,128,128,0)')
    b.fillStyle = grad
    b.beginPath()
    b.arc(x, y, rx, 0, Math.PI * 2)
    b.fill()
  }
  for (let i = 0; i < 6500; i++) {
    const x = hash(i, 5, 79) * size
    const y = hash(i, 6, 79) * size
    b.fillStyle = hash(i, 7, 79) > 0.5 ? 'rgba(240,240,240,0.3)' : 'rgba(40,40,40,0.25)'
    b.fillRect(x, y, 1.3, 1.3)
  }
  const bumpMap = new CanvasTexture(bc)
  bumpMap.wrapS = bumpMap.wrapT = RepeatWrapping
  bumpMap.anisotropy = 4

  // Roughness: crisp snow is matte (0.82), wind-scoured patches glazed (0.35)
  const rc = document.createElement('canvas')
  rc.width = rc.height = size
  const rctx = rc.getContext('2d')!
  rctx.fillStyle = 'rgb(210,210,210)'
  rctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 24; i++) {
    const x = hash(i, 1, 93) * size
    const y = hash(i, 2, 93) * size
    const rr = 32 + hash(i, 3, 93) * 84
    const g = rctx.createRadialGradient(x, y, 0, x, y, rr)
    g.addColorStop(0, 'rgba(105,105,105,0.55)')
    g.addColorStop(1, 'rgba(210,210,210,0)')
    rctx.fillStyle = g
    rctx.beginPath()
    rctx.arc(x, y, rr, 0, Math.PI * 2)
    rctx.fill()
  }
  const roughnessMap = new CanvasTexture(rc)
  roughnessMap.wrapS = roughnessMap.wrapT = RepeatWrapping
  roughnessMap.anisotropy = 4

  return { map, bumpMap, roughnessMap }
}

/** Frost-etched arctic plaque signboard texture (used at Project Monoliths & Camp). */
export function createArcticSignTexture(
  text: string,
  opts: { bg?: string; fg?: string; accent?: string; width?: number; height?: number } = {},
): CanvasTexture {
  const w = opts.width ?? 640
  const h = opts.height ?? 192
  const bg = opts.bg ?? '#0d223d'
  const fg = opts.fg ?? '#e2f1ff'
  const accent = opts.accent ?? '#34f5c5'

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!

  const grad = ctx.createLinearGradient(0, 0, w, h)
  grad.addColorStop(0, bg)
  grad.addColorStop(1, '#123254')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)

  ctx.strokeStyle = accent
  ctx.lineWidth = Math.max(5, h * 0.04)
  ctx.strokeRect(10, 10, w - 20, h - 20)

  ctx.fillStyle = fg
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  let fontSize = Math.round(h * 0.44)
  const maxTextW = w * 0.82
  do {
    ctx.font = `700 ${fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`
    if (ctx.measureText(text).width <= maxTextW) break
    fontSize -= 3
  } while (fontSize > 16)
  ctx.fillText(text, w / 2, h / 2)

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Soft radial particle sprite texture for snowfall & hot-spring steam. */
export function createSoftGlowTexture(size = 64): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const c = size / 2
  const g = ctx.createRadialGradient(c, c, 0, c, c, c)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.45, 'rgba(220,245,255,0.55)')
  g.addColorStop(1, 'rgba(220,245,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  return tex
}

/**
 * Carved glacial-ice & dark basalt monument crest texture (Ice Island's counterpart
 * to Night Island's spawn signature), rendering the creator's name in bold
 * chiselled ice lettering with crystalline highlights and frost cracks.
 */
export function createIceCrestTexture(primaryWord: string, subtitle: string): CanvasTexture {
  const w = 1024
  const h = 440
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!

  // Deep glacial blue-slate background with subtle aurora sheen
  const bgGrad = ctx.createLinearGradient(0, 0, w, h)
  bgGrad.addColorStop(0, '#07172b')
  bgGrad.addColorStop(0.5, '#0e2c4d')
  bgGrad.addColorStop(1, '#081a30')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, w, h)

  // Subtle diagonal glacial vein facets & hairline frost cracks
  for (let i = 0; i < 18; i++) {
    const x0 = hash(i, 1, 31) * w
    const y0 = hash(i, 2, 31) * h
    const len = 80 + hash(i, 3, 31) * 180
    const ang = -0.35 + hash(i, 4, 31) * 0.7
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(125, 211, 252, 0.14)' : 'rgba(224, 242, 254, 0.1)'
    ctx.lineWidth = 1.5 + hash(i, 5, 31) * 2
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.lineTo(x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len)
    ctx.stroke()
  }

  // Chiselled double-line frost border
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)'
  ctx.lineWidth = 5
  ctx.strokeRect(18, 18, w - 36, h - 36)
  ctx.strokeStyle = 'rgba(94, 234, 212, 0.25)'
  ctx.lineWidth = 2
  ctx.strokeRect(30, 30, w - 60, h - 60)

  // Big sculpted ice wordmark (keeps full name unified on one clean line)
  const word = primaryWord.toUpperCase()
  let fontSize = 152
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  do {
    ctx.font = `900 ${fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`
    if (ctx.measureText(word).width <= w * 0.86) break
    fontSize -= 6
  } while (fontSize > 48)

  const cy = h * 0.44
  // Deep carved basalt shadow
  ctx.fillStyle = '#030b16'
  ctx.fillText(word, w / 2 + 5, cy + 7)
  // Cool glacial rim glow
  ctx.save()
  ctx.shadowColor = 'rgba(56, 189, 248, 0.5)'
  ctx.shadowBlur = 24
  const txtGrad = ctx.createLinearGradient(0, cy - fontSize * 0.5, 0, cy + fontSize * 0.5)
  txtGrad.addColorStop(0, '#f8fcff')
  txtGrad.addColorStop(0.55, '#bae6fd')
  txtGrad.addColorStop(1, '#5eead4')
  ctx.fillStyle = txtGrad
  ctx.fillText(word, w / 2, cy)
  ctx.restore()

  // Clean chiselled hairline & optional world caption
  if (subtitle.trim()) {
    ctx.fillStyle = 'rgba(186, 230, 253, 0.36)'
    ctx.fillRect(w * 0.2, h * 0.72, w * 0.6, 2)

    ctx.fillStyle = '#93c5fd'
    ctx.font = '700 28px system-ui, -apple-system, "Segoe UI", sans-serif'
    ctx.fillText(subtitle.toUpperCase(), w / 2, h * 0.83)
  }

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 8
  return tex
}
