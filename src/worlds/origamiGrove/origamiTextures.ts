import {
  CanvasTexture,
  RepeatWrapping,
  SRGBColorSpace,
  LinearFilter,
  LinearMipmapLinearFilter,
} from 'three'

export interface WashiTextureSet {
  /** Subtle handmade fiber albedo variation (multiply against base color) */
  washiAlbedo: CanvasTexture
  /** Fine fibrous paper bump map */
  washiBump: CanvasTexture
  /** Diagonal origami fold crease pattern for architectural panels & roofs */
  creaseBump: CanvasTexture
  /** Warm shoji lattice texture for glowing pavilion walls */
  shojiMap: CanvasTexture
  dispose: () => void
}

function makeSeededRand(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

/** Synthesizes crisp, zero-404 handmade washi-paper, crease-grid, and shoji screen CanvasTextures. */
export function createWashiTextures(maxAnisotropy = 4): WashiTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy))

  // 1. Handmade washi paper fiber albedo (neutral off-white so material colors stay true)
  const albedoCanvas = document.createElement('canvas')
  albedoCanvas.width = 256
  albedoCanvas.height = 256
  const aCtx = albedoCanvas.getContext('2d')!
  aCtx.fillStyle = '#faf8f4'
  aCtx.fillRect(0, 0, 256, 256)
  const randA = makeSeededRand(42)

  // Soft cloudy pulp mottling
  for (let i = 0; i < 240; i++) {
    const x = randA() * 256
    const y = randA() * 256
    const r = 8 + randA() * 26
    const g = aCtx.createRadialGradient(x, y, 0, x, y, r)
    const bright = randA() > 0.45
    g.addColorStop(0, bright ? 'rgba(255,255,252,0.16)' : 'rgba(205,194,178,0.12)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    aCtx.fillStyle = g
    aCtx.beginPath()
    aCtx.arc(x, y, r, 0, Math.PI * 2)
    aCtx.fill()
  }

  // Delicate kozo mulberry fibers
  aCtx.lineCap = 'round'
  for (let i = 0; i < 380; i++) {
    const x = randA() * 256
    const y = randA() * 256
    const len = 5 + randA() * 18
    const ang = randA() * Math.PI * 2
    aCtx.strokeStyle =
      randA() > 0.35
        ? `rgba(210, 198, 180, ${0.14 + randA() * 0.16})`
        : `rgba(255, 253, 248, ${0.25 + randA() * 0.2})`
    aCtx.lineWidth = 0.6 + randA() * 0.9
    aCtx.beginPath()
    aCtx.moveTo(x, y)
    aCtx.quadraticCurveTo(
      x + Math.cos(ang + 0.3) * len * 0.5,
      y + Math.sin(ang + 0.3) * len * 0.5,
      x + Math.cos(ang) * len,
      y + Math.sin(ang) * len,
    )
    aCtx.stroke()
  }

  const washiAlbedo = new CanvasTexture(albedoCanvas)
  washiAlbedo.colorSpace = SRGBColorSpace
  washiAlbedo.wrapS = RepeatWrapping
  washiAlbedo.wrapT = RepeatWrapping
  washiAlbedo.repeat.set(3, 3)
  washiAlbedo.anisotropy = aniso

  // 2. Washi bump map (linear data!)
  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = 256
  bumpCanvas.height = 256
  const bCtx = bumpCanvas.getContext('2d')!
  bCtx.fillStyle = '#808080'
  bCtx.fillRect(0, 0, 256, 256)
  const randB = makeSeededRand(1337)
  for (let i = 0; i < 650; i++) {
    const x = randB() * 256
    const y = randB() * 256
    const len = 4 + randB() * 14
    const ang = randB() * Math.PI * 2
    const val = Math.floor(110 + randB() * 60)
    bCtx.strokeStyle = `rgb(${val},${val},${val})`
    bCtx.lineWidth = 0.8 + randB() * 1.1
    bCtx.beginPath()
    bCtx.moveTo(x, y)
    bCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len)
    bCtx.stroke()
  }
  const washiBump = new CanvasTexture(bumpCanvas)
  washiBump.wrapS = RepeatWrapping
  washiBump.wrapT = RepeatWrapping
  washiBump.repeat.set(4, 4)
  washiBump.anisotropy = aniso

  // 3. Geometric origami crease bump map (diagonal valley & mountain fold lines)
  const creaseCanvas = document.createElement('canvas')
  creaseCanvas.width = 256
  creaseCanvas.height = 256
  const cCtx = creaseCanvas.getContext('2d')!
  cCtx.fillStyle = '#848484'
  cCtx.fillRect(0, 0, 256, 256)
  // Soft bevel shading inside diagonal triangles
  cCtx.fillStyle = 'rgba(255,255,255,0.06)'
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x = col * 64
      const y = row * 64
      cCtx.beginPath()
      cCtx.moveTo(x, y)
      cCtx.lineTo(x + 64, y)
      cCtx.lineTo(x + 32, y + 32)
      cCtx.closePath()
      cCtx.fill()
    }
  }
  cCtx.strokeStyle = '#5a5a5a'
  cCtx.lineWidth = 2
  for (let i = -256; i <= 512; i += 64) {
    cCtx.beginPath()
    cCtx.moveTo(i, 0)
    cCtx.lineTo(i + 256, 256)
    cCtx.stroke()
    cCtx.beginPath()
    cCtx.moveTo(i + 256, 0)
    cCtx.lineTo(i, 256)
    cCtx.stroke()
  }
  cCtx.strokeStyle = '#a8a8a8'
  cCtx.lineWidth = 1.2
  for (let i = 0; i <= 256; i += 64) {
    cCtx.beginPath()
    cCtx.moveTo(i, 0)
    cCtx.lineTo(i, 256)
    cCtx.stroke()
    cCtx.beginPath()
    cCtx.moveTo(0, i)
    cCtx.lineTo(256, i)
    cCtx.stroke()
  }
  const creaseBump = new CanvasTexture(creaseCanvas)
  creaseBump.wrapS = RepeatWrapping
  creaseBump.wrapT = RepeatWrapping
  creaseBump.repeat.set(2, 2)
  creaseBump.anisotropy = aniso

  // 4. Shoji wood-lattice window texture
  const shojiCanvas = document.createElement('canvas')
  shojiCanvas.width = 256
  shojiCanvas.height = 256
  const sCtx = shojiCanvas.getContext('2d')!
  sCtx.fillStyle = '#fbf2df'
  sCtx.fillRect(0, 0, 256, 256)
  // Soft warm inner glow gradient
  const sg = sCtx.createRadialGradient(128, 138, 14, 128, 128, 150)
  sg.addColorStop(0, 'rgba(255, 248, 224, 0.9)')
  sg.addColorStop(1, 'rgba(226, 208, 178, 0.45)')
  sCtx.fillStyle = sg
  sCtx.fillRect(0, 0, 256, 256)
  // Crisp hinoki muntins
  sCtx.fillStyle = '#755136'
  const cols = 4
  const rows = 5
  for (let i = 0; i <= cols; i++) {
    const x = Math.round((i / cols) * 256) - (i === cols ? 6 : 0)
    sCtx.fillRect(x, 0, i === 0 || i === cols ? 8 : 5, 256)
  }
  for (let j = 0; j <= rows; j++) {
    const y = Math.round((j / rows) * 256) - (j === rows ? 6 : 0)
    sCtx.fillRect(0, y, 256, j === 0 || j === rows ? 8 : 4)
  }
  // Bottom solid kickboard
  sCtx.fillStyle = '#8b6243'
  sCtx.fillRect(0, 212, 256, 44)
  const shojiMap = new CanvasTexture(shojiCanvas)
  shojiMap.colorSpace = SRGBColorSpace
  shojiMap.minFilter = LinearMipmapLinearFilter
  shojiMap.magFilter = LinearFilter
  shojiMap.anisotropy = aniso

  return {
    washiAlbedo,
    washiBump,
    creaseBump,
    shojiMap,
    dispose: () => {
      washiAlbedo.dispose()
      washiBump.dispose()
      creaseBump.dispose()
      shojiMap.dispose()
    },
  }
}
