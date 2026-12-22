import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three'

function mulberry32(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface RoyalTextures {
  marble: CanvasTexture
  marbleBump: CanvasTexture
  sandstone: CanvasTexture
  sandstoneBump: CanvasTexture
  courtyard: CanvasTexture
  courtyardBump: CanvasTexture
  brocade: CanvasTexture
  tileInlay: CanvasTexture
  gopuramStripes: CanvasTexture
  rangoli: CanvasTexture
  konarkWheel: CanvasTexture
  bandhaniAwning: CanvasTexture
  jaliScreen: CanvasTexture
  toranaCarving: CanvasTexture
  toranaCarvingBump: CanvasTexture
  toranaBeamCarving: CanvasTexture
  toranaBeamCarvingBump: CanvasTexture
  waterRippleBump: CanvasTexture
  rannSalt: CanvasTexture
  rannSaltBump: CanvasTexture
  slateAshlar: CanvasTexture
  slateAshlarBump: CanvasTexture
  dispose: () => void
}

let cached: RoyalTextures | null = null

export function getRoyalTextures(): RoyalTextures {
  if (cached) return cached

  // 1. Makrana white veined marble + subtle stone-slab bump map
  const marbleCanvas = document.createElement('canvas')
  marbleCanvas.width = 512
  marbleCanvas.height = 512
  const mctx = marbleCanvas.getContext('2d')!
  mctx.fillStyle = '#faf5ea'
  mctx.fillRect(0, 0, 512, 512)
  const rng1 = mulberry32(101)
  for (let i = 0; i < 24; i++) {
    mctx.strokeStyle = `rgba(176, 158, 134, ${0.11 + rng1() * 0.14})`
    mctx.lineWidth = 1.0 + rng1() * 2.8
    mctx.beginPath()
    let x = rng1() * 512
    let y = 0
    mctx.moveTo(x, y)
    for (let s = 0; s < 12; s++) {
      x += (rng1() - 0.48) * 38
      y += 46
      mctx.lineTo(x, y)
    }
    mctx.stroke()
  }
  const mBumpCanvas = document.createElement('canvas')
  mBumpCanvas.width = 256
  mBumpCanvas.height = 256
  const mbctx = mBumpCanvas.getContext('2d')!
  mbctx.fillStyle = '#d4d4d4'
  mbctx.fillRect(0, 0, 256, 256)
  mbctx.strokeStyle = '#6e6e6e'
  mbctx.lineWidth = 2
  for (let g = 0; g <= 256; g += 64) {
    mbctx.beginPath()
    mbctx.moveTo(g, 0)
    mbctx.lineTo(g, 256)
    mbctx.stroke()
    mbctx.beginPath()
    mbctx.moveTo(0, g)
    mbctx.lineTo(256, g)
    mbctx.stroke()
  }
  const marble = new CanvasTexture(marbleCanvas)
  marble.colorSpace = SRGBColorSpace
  marble.wrapS = marble.wrapT = RepeatWrapping
  marble.repeat.set(2, 2)
  marble.anisotropy = 8
  const marbleBump = new CanvasTexture(mBumpCanvas)
  marbleBump.colorSpace = NoColorSpace
  marbleBump.wrapS = marbleBump.wrapT = RepeatWrapping
  marbleBump.repeat.set(2, 2)

  // 2. Carved Agra / Jaisalmer red-ochre sandstone blockwork + deep chiseled bump map
  const stoneCanvas = document.createElement('canvas')
  stoneCanvas.width = 512
  stoneCanvas.height = 512
  const sctx = stoneCanvas.getContext('2d')!
  sctx.fillStyle = '#9c432d'
  sctx.fillRect(0, 0, 512, 512)
  const sBumpCanvas = document.createElement('canvas')
  sBumpCanvas.width = 512
  sBumpCanvas.height = 512
  const sbctx = sBumpCanvas.getContext('2d')!
  sbctx.fillStyle = '#282828'
  sbctx.fillRect(0, 0, 512, 512)

  const rng2 = mulberry32(202)
  const rows = 8
  const rowH = 512 / rows
  for (let r = 0; r < rows; r++) {
    const cols = 4
    const colW = 512 / cols
    const offset = r % 2 === 0 ? 0 : colW / 2
    for (let c = -1; c <= cols; c++) {
      const tint = Math.floor((rng2() - 0.5) * 26)
      const bx = c * colW + offset
      const by = r * rowH
      sctx.fillStyle = `rgb(${182 + tint}, ${88 + Math.floor(tint * 0.55)}, ${62 + Math.floor(tint * 0.45)})`
      sctx.fillRect(bx + 2, by + 2, colW - 4, rowH - 4)
      sctx.strokeStyle = 'rgba(255, 224, 178, 0.22)'
      sctx.lineWidth = 1.6
      sctx.strokeRect(bx + 7, by + 7, colW - 14, rowH - 14)

      // Matching recessed chiseled bump relief
      sbctx.fillStyle = '#d8d8d8'
      sbctx.fillRect(bx + 3, by + 3, colW - 6, rowH - 6)
      sbctx.strokeStyle = '#909090'
      sbctx.lineWidth = 2.5
      sbctx.strokeRect(bx + 9, by + 9, colW - 18, rowH - 18)
    }
  }
  const sandstone = new CanvasTexture(stoneCanvas)
  sandstone.colorSpace = SRGBColorSpace
  sandstone.wrapS = sandstone.wrapT = RepeatWrapping
  sandstone.repeat.set(3, 2)
  sandstone.anisotropy = 8
  const sandstoneBump = new CanvasTexture(sBumpCanvas)
  sandstoneBump.colorSpace = NoColorSpace
  sandstoneBump.wrapS = sandstoneBump.wrapT = RepeatWrapping
  sandstoneBump.repeat.set(3, 2)

  // 3. Regal Jaipur Pietra Dura inlaid Makrana marble courtyard paving + bump map
  const courtCanvas = document.createElement('canvas')
  courtCanvas.width = 512
  courtCanvas.height = 512
  const cctx = courtCanvas.getContext('2d')!
  cctx.fillStyle = '#efe2c9'
  cctx.fillRect(0, 0, 512, 512)
  const cBumpCanvas = document.createElement('canvas')
  cBumpCanvas.width = 512
  cBumpCanvas.height = 512
  const cbctx = cBumpCanvas.getContext('2d')!
  cbctx.fillStyle = '#d6d6d6'
  cbctx.fillRect(0, 0, 512, 512)

  const tile = 128
  for (let y = 0; y < 512; y += tile) {
    for (let x = 0; x < 512; x += tile) {
      const even = (x / tile + y / tile) % 2 === 0
      cctx.fillStyle = even ? '#f1e5ce' : '#e8d9bd'
      cctx.fillRect(x + 2, y + 2, tile - 4, tile - 4)
      // Delicate recessed sandstone & antique brass inlay border
      cctx.strokeStyle = 'rgba(156, 86, 58, 0.36)'
      cctx.lineWidth = 2.0
      cctx.strokeRect(x + 7, y + 7, tile - 14, tile - 14)
      cctx.strokeStyle = 'rgba(196, 152, 68, 0.32)'
      cctx.lineWidth = 1.0
      cctx.strokeRect(x + 12, y + 12, tile - 24, tile - 24)
      // Subtle inlaid Lotus (Padma) medallion motif so ground reads calm behind hero architecture
      cctx.save()
      cctx.translate(x + tile / 2, y + tile / 2)
      const petalCol = even ? 'rgba(168, 92, 64, 0.13)' : 'rgba(26, 118, 118, 0.10)'
      cctx.fillStyle = petalCol
      for (let k = 0; k < 8; k++) {
        cctx.rotate(Math.PI / 4)
        cctx.beginPath()
        cctx.ellipse(0, -18, 6.0, 12.5, 0, 0, Math.PI * 2)
        cctx.fill()
      }
      cctx.fillStyle = 'rgba(196, 152, 68, 0.18)'
      cctx.beginPath()
      cctx.arc(0, 0, 5.5, 0, Math.PI * 2)
      cctx.fill()
      cctx.restore()
      // Subtle tile grout recess for crisp specular catches
      cbctx.strokeStyle = '#6e6e6e'
      cbctx.lineWidth = 2.5
      cbctx.strokeRect(x + 1, y + 1, tile - 2, tile - 2)
    }
  }
  const courtyard = new CanvasTexture(courtCanvas)
  courtyard.colorSpace = SRGBColorSpace
  courtyard.wrapS = courtyard.wrapT = RepeatWrapping
  courtyard.repeat.set(6, 6)
  courtyard.anisotropy = 8
  const courtyardBump = new CanvasTexture(cBumpCanvas)
  courtyardBump.colorSpace = NoColorSpace
  courtyardBump.wrapS = courtyardBump.wrapT = RepeatWrapping
  courtyardBump.repeat.set(6, 6)

  // 4. Crimson & gold embroidered elephant caparison (jhol) brocade
  const brocCanvas = document.createElement('canvas')
  brocCanvas.width = 256
  brocCanvas.height = 256
  const bctx = brocCanvas.getContext('2d')!
  bctx.fillStyle = '#a6143b'
  bctx.fillRect(0, 0, 256, 256)
  bctx.strokeStyle = '#fbd060'
  bctx.lineWidth = 10
  bctx.strokeRect(12, 12, 232, 232)
  bctx.strokeStyle = '#e5ab35'
  bctx.lineWidth = 3
  bctx.strokeRect(28, 28, 200, 200)
  bctx.fillStyle = '#fbd060'
  bctx.beginPath()
  bctx.arc(128, 128, 36, 0, Math.PI * 2)
  bctx.fill()
  bctx.fillStyle = '#e07a16'
  bctx.beginPath()
  bctx.arc(128, 128, 22, 0, Math.PI * 2)
  bctx.fill()
  bctx.fillStyle = '#a6143b'
  bctx.beginPath()
  bctx.arc(128, 128, 10, 0, Math.PI * 2)
  bctx.fill()
  for (const [cx, cy] of [
    [60, 60],
    [196, 60],
    [60, 196],
    [196, 196],
  ]) {
    bctx.fillStyle = '#fbd060'
    bctx.beginPath()
    bctx.moveTo(cx, cy - 14)
    bctx.lineTo(cx + 14, cy)
    bctx.lineTo(cx, cy + 14)
    bctx.lineTo(cx - 14, cy)
    bctx.closePath()
    bctx.fill()
  }
  const brocade = new CanvasTexture(brocCanvas)
  brocade.colorSpace = SRGBColorSpace

  // 5. Turquoise & ivory star-tile inlay (Solanki Sun Temple floor)
  const tileCanvas = document.createElement('canvas')
  tileCanvas.width = 256
  tileCanvas.height = 256
  const tctx = tileCanvas.getContext('2d')!
  tctx.fillStyle = '#114d57'
  tctx.fillRect(0, 0, 256, 256)
  tctx.strokeStyle = '#e5ab35'
  tctx.lineWidth = 4
  tctx.beginPath()
  tctx.arc(128, 128, 114, 0, Math.PI * 2)
  tctx.stroke()
  tctx.strokeStyle = '#5eead4'
  tctx.lineWidth = 2.5
  tctx.beginPath()
  tctx.arc(128, 128, 82, 0, Math.PI * 2)
  tctx.stroke()
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    tctx.beginPath()
    tctx.moveTo(128 + Math.cos(a) * 32, 128 + Math.sin(a) * 32)
    tctx.lineTo(128 + Math.cos(a) * 114, 128 + Math.sin(a) * 114)
    tctx.stroke()
  }
  const tileInlay = new CanvasTexture(tileCanvas)
  tileInlay.colorSpace = SRGBColorSpace

  // 6. Painted Dravidian Gopuram polychrome sculptural bands
  const gopCanvas = document.createElement('canvas')
  gopCanvas.width = 256
  gopCanvas.height = 256
  const gctx = gopCanvas.getContext('2d')!
  const bands = ['#cf4a38', '#f59e0b', '#0d9488', '#be185d', '#1d4ed8', '#15803d', '#eab308', '#a6143b']
  const bh = 256 / bands.length
  bands.forEach((col, i) => {
    gctx.fillStyle = col
    gctx.fillRect(0, i * bh, 256, bh)
    gctx.fillStyle = '#fde68a'
    for (let x = 16; x < 256; x += 32) {
      gctx.fillRect(x - 6, i * bh + 6, 12, bh - 12)
      gctx.fillStyle = i % 2 === 0 ? '#1e2c52' : '#7c2d12'
      gctx.fillRect(x - 3, i * bh + 10, 6, bh - 16)
      gctx.fillStyle = '#fde68a'
    }
    gctx.fillStyle = '#fbd060'
    gctx.fillRect(0, i * bh, 256, 3)
  })
  const gopuramStripes = new CanvasTexture(gopCanvas)
  gopuramStripes.colorSpace = SRGBColorSpace
  gopuramStripes.wrapS = gopuramStripes.wrapT = RepeatWrapping

  // 7. Refined Royal Marble Lotus Medallion (elegant Agra Pietra Dura inlay instead of neon clipart!)
  const ranCanvas = document.createElement('canvas')
  ranCanvas.width = 512
  ranCanvas.height = 512
  const rctx = ranCanvas.getContext('2d')!
  rctx.clearRect(0, 0, 512, 512)
  const cx = 256
  const cy = 256
  // Outer carved gold-and-sandstone scalloped ring
  rctx.fillStyle = '#b45a3d'
  rctx.beginPath()
  rctx.arc(cx, cy, 240, 0, Math.PI * 2)
  rctx.fill()
  rctx.fillStyle = '#f6ecd7'
  rctx.beginPath()
  rctx.arc(cx, cy, 224, 0, Math.PI * 2)
  rctx.fill()
  // 16 fine carved terracotta & lapis lotus petals
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    rctx.fillStyle = i % 2 === 0 ? '#165e6b' : '#b84f39'
    rctx.beginPath()
    rctx.ellipse(cx + Math.cos(a) * 168, cy + Math.sin(a) * 168, 44, 18, a, 0, Math.PI * 2)
    rctx.fill()
    rctx.strokeStyle = '#d9a43d'
    rctx.lineWidth = 3
    rctx.stroke()
  }
  rctx.strokeStyle = '#d9a43d'
  rctx.lineWidth = 8
  rctx.beginPath()
  rctx.arc(cx, cy, 128, 0, Math.PI * 2)
  rctx.stroke()
  // Inner ivory & saffron star rosette
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    rctx.fillStyle = i % 2 === 0 ? '#d98a2b' : '#1b4965'
    rctx.beginPath()
    rctx.ellipse(cx + Math.cos(a) * 78, cy + Math.sin(a) * 78, 36, 15, a, 0, Math.PI * 2)
    rctx.fill()
  }
  rctx.fillStyle = '#a6143b'
  rctx.beginPath()
  rctx.arc(cx, cy, 46, 0, Math.PI * 2)
  rctx.fill()
  rctx.fillStyle = '#f8e6bd'
  rctx.beginPath()
  rctx.arc(cx, cy, 24, 0, Math.PI * 2)
  rctx.fill()
  const rangoli = new CanvasTexture(ranCanvas)
  rangoli.colorSpace = SRGBColorSpace
  rangoli.anisotropy = 8

  // 8. Konark Sun Temple carved stone chariot wheel
  const wheelCanvas = document.createElement('canvas')
  wheelCanvas.width = 256
  wheelCanvas.height = 256
  const wctx = wheelCanvas.getContext('2d')!
  wctx.fillStyle = '#a8653e'
  wctx.beginPath()
  wctx.arc(128, 128, 122, 0, Math.PI * 2)
  wctx.fill()
  wctx.strokeStyle = '#fbd060'
  wctx.lineWidth = 8
  wctx.stroke()
  wctx.strokeStyle = '#6c361d'
  wctx.lineWidth = 10
  wctx.beginPath()
  wctx.arc(128, 128, 96, 0, Math.PI * 2)
  wctx.stroke()
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    wctx.strokeStyle = i % 2 === 0 ? '#7a4429' : '#e5ab35'
    wctx.lineWidth = 9
    wctx.beginPath()
    wctx.moveTo(128, 128)
    wctx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108)
    wctx.stroke()
    wctx.fillStyle = '#fbd060'
    wctx.beginPath()
    wctx.arc(128 + Math.cos(a) * 62, 128 + Math.sin(a) * 62, 7, 0, Math.PI * 2)
    wctx.fill()
  }
  wctx.fillStyle = '#5c2d17'
  wctx.beginPath()
  wctx.arc(128, 128, 28, 0, Math.PI * 2)
  wctx.fill()
  wctx.strokeStyle = '#fbd060'
  wctx.lineWidth = 5
  wctx.stroke()
  const konarkWheel = new CanvasTexture(wheelCanvas)
  konarkWheel.colorSpace = SRGBColorSpace

  // 9. Vibrant Bandhani/Striped Indian Silk Bazaar Awning
  const awnCanvas = document.createElement('canvas')
  awnCanvas.width = 256
  awnCanvas.height = 128
  const actx = awnCanvas.getContext('2d')!
  const stripes = ['#be185d', '#f59e0b', '#0d9488', '#e07a16']
  for (let x = 0; x < 256; x += 32) {
    actx.fillStyle = stripes[(x / 32) % stripes.length]
    actx.fillRect(x, 0, 32, 128)
  }
  actx.fillStyle = '#fbd060'
  actx.fillRect(0, 108, 256, 12)
  actx.fillStyle = 'rgba(255, 243, 220, 0.72)'
  for (let y = 20; y < 100; y += 24) {
    for (let x = 16; x < 256; x += 32) {
      actx.beginPath()
      actx.arc(x, y, 4, 0, Math.PI * 2)
      actx.fill()
    }
  }
  const bandhaniAwning = new CanvasTexture(awnCanvas)
  bandhaniAwning.colorSpace = SRGBColorSpace

  // 10. Intricate Carved Mughal Perforated Jali Latticework Screen (alpha cutout!)
  const jaliCanvas = document.createElement('canvas')
  jaliCanvas.width = 256
  jaliCanvas.height = 256
  const jctx = jaliCanvas.getContext('2d')!
  jctx.fillStyle = '#e8d5b7'
  jctx.fillRect(0, 0, 256, 256)
  jctx.globalCompositeOperation = 'destination-out'
  for (let y = 32; y < 256; y += 64) {
    for (let x = 32; x < 256; x += 64) {
      // Eight-petal pierced Mughal star cutout
      jctx.beginPath()
      jctx.moveTo(x, y - 20)
      jctx.lineTo(x + 14, y - 14)
      jctx.lineTo(x + 20, y)
      jctx.lineTo(x + 14, y + 14)
      jctx.lineTo(x, y + 20)
      jctx.lineTo(x - 14, y + 14)
      jctx.lineTo(x - 20, y)
      jctx.lineTo(x - 14, y - 14)
      jctx.closePath()
      jctx.fill()
    }
  }
  jctx.globalCompositeOperation = 'source-over'
  jctx.strokeStyle = '#c2a072'
  jctx.lineWidth = 4
  jctx.strokeRect(2, 2, 252, 252)
  const jaliScreen = new CanvasTexture(jaliCanvas)
  jaliScreen.colorSpace = SRGBColorSpace
  jaliScreen.wrapS = jaliScreen.wrapT = RepeatWrapping

  // 11. Hand-chiseled Sanchi Torana narrative frieze relief + deep bump map
  const torCanvas = document.createElement('canvas')
  torCanvas.width = 512
  torCanvas.height = 256
  const torCtx = torCanvas.getContext('2d')!
  torCtx.fillStyle = '#b9693f'
  torCtx.fillRect(0, 0, 512, 256)
  const torBumpCanvas = document.createElement('canvas')
  torBumpCanvas.width = 512
  torBumpCanvas.height = 256
  const torBCtx = torBumpCanvas.getContext('2d')!
  torBCtx.fillStyle = '#404040'
  torBCtx.fillRect(0, 0, 512, 256)

  // Upper & lower carved bead/dentil cornice bands
  torCtx.fillStyle = '#d9955e'
  torCtx.fillRect(0, 10, 512, 22)
  torCtx.fillRect(0, 224, 512, 22)
  torBCtx.fillStyle = '#cfcfcf'
  torBCtx.fillRect(0, 10, 512, 22)
  torBCtx.fillRect(0, 224, 512, 22)
  for (let bx = 8; bx < 512; bx += 24) {
    torCtx.fillStyle = '#8d4324'
    torCtx.fillRect(bx, 14, 10, 14)
    torCtx.fillRect(bx, 228, 10, 14)
    torBCtx.fillStyle = '#252525'
    torBCtx.fillRect(bx, 14, 10, 14)
    torBCtx.fillRect(bx, 228, 10, 14)
  }
  // Recessed middle Jataka-style sculpted lotus & diamond panel row
  torCtx.fillStyle = '#a25330'
  torCtx.fillRect(0, 44, 512, 168)
  torBCtx.fillStyle = '#555555'
  torBCtx.fillRect(0, 44, 512, 168)
  for (let px = 64; px < 512; px += 128) {
    // Panel divider pilasters
    torCtx.fillStyle = '#d89b65'
    torCtx.fillRect(px - 64, 44, 14, 168)
    torBCtx.fillStyle = '#e5e5e5'
    torBCtx.fillRect(px - 64, 44, 14, 168)
    // Carved raised lotus medallion inside every panel
    torCtx.save()
    torCtx.translate(px, 128)
    torBCtx.save()
    torBCtx.translate(px, 128)
    torCtx.fillStyle = '#e5ae73'
    torBCtx.fillStyle = '#efefef'
    for (let k = 0; k < 8; k++) {
      torCtx.rotate(Math.PI / 4)
      torCtx.beginPath()
      torCtx.ellipse(0, -30, 11, 20, 0, 0, Math.PI * 2)
      torCtx.fill()
      torBCtx.rotate(Math.PI / 4)
      torBCtx.beginPath()
      torBCtx.ellipse(0, -30, 11, 20, 0, 0, Math.PI * 2)
      torBCtx.fill()
    }
    torCtx.fillStyle = '#f3d19a'
    torCtx.beginPath()
    torCtx.arc(0, 0, 16, 0, Math.PI * 2)
    torCtx.fill()
    torBCtx.fillStyle = '#ffffff'
    torBCtx.beginPath()
    torBCtx.arc(0, 0, 16, 0, Math.PI * 2)
    torBCtx.fill()
    torCtx.restore()
    torBCtx.restore()
  }
  const toranaCarving = new CanvasTexture(torCanvas)
  toranaCarving.colorSpace = SRGBColorSpace
  toranaCarving.wrapS = toranaCarving.wrapT = RepeatWrapping
  toranaCarving.repeat.set(1, 2)
  toranaCarving.anisotropy = 8
  const toranaCarvingBump = new CanvasTexture(torBumpCanvas)
  toranaCarvingBump.colorSpace = NoColorSpace
  toranaCarvingBump.wrapS = toranaCarvingBump.wrapT = RepeatWrapping
  toranaCarvingBump.repeat.set(1, 2)

  // World-space UV scaling for ExtrudeGeometry curved Sanchi Torana beams (~28m x 1.6m)
  const toranaBeamCarving = toranaCarving.clone()
  toranaBeamCarving.repeat.set(0.11, 0.56)
  toranaBeamCarving.needsUpdate = true
  const toranaBeamCarvingBump = toranaCarvingBump.clone()
  toranaBeamCarvingBump.repeat.set(0.11, 0.56)
  toranaBeamCarvingBump.needsUpdate = true

  // 12. Tileable shimmering water ripple bump map for ocean & Pushkarani tank
  const ripCanvas = document.createElement('canvas')
  ripCanvas.width = 256
  ripCanvas.height = 256
  const ripCtx = ripCanvas.getContext('2d')!
  ripCtx.fillStyle = '#808080'
  ripCtx.fillRect(0, 0, 256, 256)
  const rngRip = mulberry32(404)
  for (let i = 0; i < 65; i++) {
    const rx = rngRip() * 256
    const ry = rngRip() * 256
    const rw = 18 + rngRip() * 44
    const rh = 4 + rngRip() * 8
    const bright = rngRip() > 0.45 ? 195 + Math.floor(rngRip() * 55) : 45 + Math.floor(rngRip() * 55)
    ripCtx.fillStyle = `rgba(${bright}, ${bright}, ${bright}, 0.28)`
    ripCtx.beginPath()
    ripCtx.ellipse(rx, ry, rw, rh, (rngRip() - 0.5) * 0.25, 0, Math.PI * 2)
    ripCtx.fill()
  }
  const waterRippleBump = new CanvasTexture(ripCanvas)
  waterRippleBump.colorSpace = NoColorSpace
  waterRippleBump.wrapS = waterRippleBump.wrapT = RepeatWrapping
  waterRippleBump.repeat.set(16, 16)

  // 13. Crystalline polygonal salt crust texture for the Great Rann of Kutch
  const saltCanvas = document.createElement('canvas')
  saltCanvas.width = 256
  saltCanvas.height = 256
  const sCtx = saltCanvas.getContext('2d')!
  const saltBumpCanvas = document.createElement('canvas')
  saltBumpCanvas.width = 256
  saltBumpCanvas.height = 256
  const sbCtx = saltBumpCanvas.getContext('2d')!
  sCtx.fillStyle = '#f2f5fa'
  sCtx.fillRect(0, 0, 256, 256)
  sbCtx.fillStyle = '#808080'
  sbCtx.fillRect(0, 0, 256, 256)
  const rngSalt = mulberry32(808)
  for (let i = 0; i < 42; i++) {
    const cx = rngSalt() * 256
    const cy = rngSalt() * 256
    const r = 16 + rngSalt() * 22
    sCtx.strokeStyle = 'rgba(203, 213, 225, 0.72)'
    sCtx.lineWidth = 2.1
    sbCtx.strokeStyle = '#efefef'
    sbCtx.lineWidth = 2.8
    sCtx.beginPath()
    sbCtx.beginPath()
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.2
      const px = cx + Math.cos(a) * r
      const py = cy + Math.sin(a) * r
      if (k === 0) {
        sCtx.moveTo(px, py)
        sbCtx.moveTo(px, py)
      } else {
        sCtx.lineTo(px, py)
        sbCtx.lineTo(px, py)
      }
    }
    sCtx.closePath()
    sCtx.stroke()
    sbCtx.closePath()
    sbCtx.stroke()
  }
  const rannSalt = new CanvasTexture(saltCanvas)
  rannSalt.colorSpace = SRGBColorSpace
  rannSalt.wrapS = rannSalt.wrapT = RepeatWrapping
  rannSalt.repeat.set(3, 3)
  const rannSaltBump = new CanvasTexture(saltBumpCanvas)
  rannSaltBump.colorSpace = NoColorSpace
  rannSaltBump.wrapS = rannSaltBump.wrapT = RepeatWrapping
  rannSaltBump.repeat.set(3, 3)

  // 14. Interlocking Himalayan granite ashlar masonry texture for Kedarnath
  const slCanvas = document.createElement('canvas')
  slCanvas.width = 256
  slCanvas.height = 256
  const slCtx = slCanvas.getContext('2d')!
  const slBumpCanvas = document.createElement('canvas')
  slBumpCanvas.width = 256
  slBumpCanvas.height = 256
  const slbCtx = slBumpCanvas.getContext('2d')!
  slCtx.fillStyle = '#475569'
  slCtx.fillRect(0, 0, 256, 256)
  slbCtx.fillStyle = '#333333'
  slbCtx.fillRect(0, 0, 256, 256)
  const rngSl = mulberry32(909)
  for (let row = 0; row < 8; row++) {
    const y = row * 32
    const off = (row % 2) * 24
    for (let x = -off; x < 256; x += 48) {
      const shade = 100 + Math.floor(rngSl() * 34)
      slCtx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 18})`
      slCtx.fillRect(x + 2, y + 2, 44, 28)
      slbCtx.fillStyle = '#cfcfcf'
      slbCtx.fillRect(x + 2, y + 2, 44, 28)
    }
  }
  const slateAshlar = new CanvasTexture(slCanvas)
  slateAshlar.colorSpace = SRGBColorSpace
  slateAshlar.wrapS = slateAshlar.wrapT = RepeatWrapping
  slateAshlar.repeat.set(2, 2)
  const slateAshlarBump = new CanvasTexture(slBumpCanvas)
  slateAshlarBump.colorSpace = NoColorSpace
  slateAshlarBump.wrapS = slateAshlarBump.wrapT = RepeatWrapping
  slateAshlarBump.repeat.set(2, 2)

  cached = {
    marble,
    marbleBump,
    sandstone,
    sandstoneBump,
    courtyard,
    courtyardBump,
    brocade,
    tileInlay,
    gopuramStripes,
    rangoli,
    konarkWheel,
    bandhaniAwning,
    jaliScreen,
    toranaCarving,
    toranaCarvingBump,
    toranaBeamCarving,
    toranaBeamCarvingBump,
    waterRippleBump,
    rannSalt,
    rannSaltBump,
    slateAshlar,
    slateAshlarBump,
    dispose: () => {
      marble.dispose()
      marbleBump.dispose()
      sandstone.dispose()
      sandstoneBump.dispose()
      courtyard.dispose()
      courtyardBump.dispose()
      brocade.dispose()
      tileInlay.dispose()
      gopuramStripes.dispose()
      rangoli.dispose()
      konarkWheel.dispose()
      bandhaniAwning.dispose()
      jaliScreen.dispose()
      toranaCarving.dispose()
      toranaCarvingBump.dispose()
      toranaBeamCarving.dispose()
      toranaBeamCarvingBump.dispose()
      waterRippleBump.dispose()
      rannSalt.dispose()
      rannSaltBump.dispose()
      slateAshlar.dispose()
      slateAshlarBump.dispose()
      cached = null
    },
  }
  return cached
}
