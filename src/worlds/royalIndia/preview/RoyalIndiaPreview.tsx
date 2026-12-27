import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  InstancedMesh,
  LatheGeometry,
  Object3D,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  Vector3,
  type Group,
} from 'three'
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion'
import { royal } from '../palette'
import { INDIA_COAST_POLY, OFFSHORE_ISLANDS } from '../peninsulaShape'
import { INDIA_RIVERS } from '../terrainHeight'

const GROUND_Y = -0.56
const OCEAN_R = 1.46
const OCEAN_TOP_Y = 0.015
const DOME_CENTER_Y = 0.14
const SKY_DOME_R = 1.59

// Fit the entire sovereign Map of India (Indira Col / Gilgit-Baltistan / Aksai Chin
// to Kanyakumari & Sri Lanka; Rann of Kutch to Arunachal / Kibithu & Andaman-Nicobar)
// boldly inside OCEAN_R with a clean turquoise Arabian Sea & Bay of Bengal border.
const { CENTER_X, CENTER_Z, WORLD_SCALE } = (() => {
  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  for (const [x, z] of INDIA_COAST_POLY) {
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (z < minZ) minZ = z
    if (z > maxZ) maxZ = z
  }
  for (const isl of OFFSHORE_ISLANDS) {
    minX = Math.min(minX, isl.cx - isl.rx)
    maxX = Math.max(maxX, isl.cx + isl.rx)
    minZ = Math.min(minZ, isl.cz - isl.rz)
    maxZ = Math.max(maxZ, isl.cz + isl.rz)
  }
  const cx = (minX + maxX) * 0.5
  const cz = (minZ + maxZ) * 0.5
  let maxR = 1
  for (const [x, z] of INDIA_COAST_POLY) {
    maxR = Math.max(maxR, Math.hypot(x - cx, z - cz))
  }
  for (const isl of OFFSHORE_ISLANDS) {
    maxR = Math.max(maxR, Math.hypot(isl.cx - cx, isl.cz - cz) + Math.max(isl.rx, isl.rz))
  }
  return { CENTER_X: cx, CENTER_Z: cz, WORLD_SCALE: 1.24 / maxR }
})()

function worldToMini(wx: number, wz: number): [number, number] {
  return [(wx - CENTER_X) * WORLD_SCALE, (wz - CENTER_Z) * WORLD_SCALE]
}

// ---------------------------------------------------------------------------
// Golden-Twilight Royal India Sky Dome + Stars + Rising Lantern Sparks
// ---------------------------------------------------------------------------
const SKY_VERT = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SKY_FRAG = `
  varying vec3 vDir;
  void main() {
    float y = clamp(vDir.y, -0.35, 1.0);
    // Cinematic royal golden-hour sky: deep sapphire zenith -> luminous rose -> rich saffron-amber horizon
    vec3 zenith = vec3(0.08, 0.24, 0.56);
    vec3 upper = vec3(0.24, 0.46, 0.78);
    vec3 rose = vec3(0.92, 0.52, 0.42);
    vec3 saffron = vec3(1.0, 0.66, 0.28);
    vec3 dawn = vec3(1.0, 0.84, 0.48);

    vec3 col = mix(dawn, saffron, smoothstep(-0.22, 0.06, y));
    col = mix(col, rose, smoothstep(0.04, 0.30, y));
    col = mix(col, upper, smoothstep(0.26, 0.60, y));
    col = mix(col, zenith, smoothstep(0.54, 0.96, y));

    // Soft warm golden haze tucked neatly behind the plinth rim
    float lowerShade = smoothstep(-0.18, -0.34, y);
    col = mix(col, vec3(0.86, 0.52, 0.24), lowerShade * 0.48);

    // Sculpted glowing Himalayan sunset halo + tight sun core (no blown-out white blob!)
    vec3 sunDir = normalize(vec3(0.24, 0.26, -0.93));
    float sun = max(dot(normalize(vDir), sunDir), 0.0);
    col += vec3(1.0, 0.72, 0.34) * pow(sun, 5.2) * 0.16;
    col += vec3(1.0, 0.82, 0.44) * pow(sun, 28.0) * 0.28;
    col += vec3(1.0, 0.94, 0.76) * pow(sun, 210.0) * 0.62;

    // Subtle soft coral-gold cloud-band glow across mid horizon
    float band = exp(-pow((y - 0.14) / 0.09, 2.0)) * (0.55 + 0.45 * sin(vDir.x * 4.5));
    col += vec3(1.0, 0.5, 0.28) * band * 0.14;

    gl_FragColor = vec4(col, 1.0);
  }
`

const SOFT_MOTE_VERT = `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uRiseSpeed;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    vec3 pos = position;
    if (uRiseSpeed > 0.0) {
      float cycle = fract(aPhase + uTime * uRiseSpeed);
      pos.y = -0.36 + cycle * 1.48;
      pos.x += sin(uTime * 0.8 + aPhase * 17.0) * 0.055;
      pos.z += cos(uTime * 0.7 + aPhase * 13.0) * 0.055;
      vAlpha = sin(cycle * 3.14159265) * 0.92;
    } else {
      vAlpha = 0.42 + 0.58 * pow(0.5 + 0.5 * sin(uTime * 1.5 + aPhase * 18.84), 2.0);
    }
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = clamp(aSize * (4.1 / max(1.0, -mvPos.z)), 1.2, 5.2);
    gl_Position = projectionMatrix * mvPos;
  }
`

const SOFT_MOTE_FRAG = `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float r = length(gl_PointCoord - vec2(0.5)) * 2.0;
    if (r >= 0.99) discard;
    float glow = exp(-r * r * 5.4);
    gl_FragColor = vec4(vColor, clamp(glow * vAlpha, 0.0, 1.0));
  }
`

const DAWN_CURTAIN_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const DAWN_CURTAIN_FRAG = `
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    float across = sin(vUv.x * 3.14159265);
    float vert = pow(1.0 - vUv.y, 1.45) * smoothstep(0.0, 0.14, vUv.y);
    float rays = 0.55 + 0.45 * sin(vUv.x * 26.0 + uTime * 0.45 + sin(vUv.x * 9.0) * 1.6);
    float shimmer = 0.8 + 0.2 * sin(vUv.x * 48.0 - uTime * 0.9);
    vec3 gold = vec3(1.0, 0.8, 0.4);
    vec3 rose = vec3(1.0, 0.48, 0.52);
    vec3 col = mix(gold, rose, smoothstep(0.18, 0.85, vUv.y));
    float alpha = across * across * vert * rays * shimmer * 0.48;
    gl_FragColor = vec4(col * 1.25, clamp(alpha, 0.0, 0.55));
  }
`

const OCEAN_VERT = `
  varying vec2 vLocal;
  void main() {
    vLocal = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const OCEAN_FRAG = `
  uniform float uTime;
  varying vec2 vLocal;
  void main() {
    float r = length(vLocal) / 1.46;
    // Deep jewel sapphire rim brightening into luminous sunlit turquoise around the coast
    vec3 shallow = vec3(0.05, 0.62, 0.72);
    vec3 mid = vec3(0.02, 0.34, 0.56);
    vec3 deep = vec3(0.012, 0.14, 0.32);
    vec3 col = mix(shallow, mid, smoothstep(0.32, 0.74, r));
    col = mix(col, deep, smoothstep(0.72, 1.0, r));

    // Shimmering molten golden sun-path reflection across the Indian Ocean with organic waves
    float pathAlign = smoothstep(0.55, 0.98, dot(normalize(vLocal + vec2(0.0001)), normalize(vec2(0.24, 0.97))));
    float w1 = sin(r * 26.0 + vLocal.x * 5.0 - uTime * 1.1) * 0.5 + 0.5;
    float w2 = sin(vLocal.y * 16.0 + sin(vLocal.x * 7.0) * 1.4 + uTime * 0.85) * 0.5 + 0.5;
    float ripple = w1 * 0.55 + w2 * 0.45;
    col += vec3(1.0, 0.72, 0.32) * pathAlign * (0.18 + 0.22 * ripple) * smoothstep(0.14, 0.95, r);
    // Crisp jewel caustic sparkle across turquoise shallows
    col += vec3(0.18, 0.9, 0.96) * pow(ripple, 2.2) * 0.08 * (1.0 - r * 0.55);

    gl_FragColor = vec4(col, 1.0);
  }
`

function hash01(seed: number): number {
  const n = Math.sin(seed * 127.1 + 311.7) * 43758.5453123
  return n - Math.floor(n)
}

function createFeatheredBiomeTexture(innerHex: string, midHex: string): CanvasTexture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const c = size / 2
  const g = ctx.createRadialGradient(c, c, size * 0.08, c, c, size * 0.49)
  g.addColorStop(0, innerHex)
  g.addColorStop(0.55, midHex)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/** Painterly topographic relief map UV-aligned across the real sovereign India landmass */
function createIndiaTerrainTexture(
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
): CanvasTexture {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!

  // Map mini shape coords (sx = mx, sy = -mz) -> canvas pixel coords
  const px = (wx: number, wz: number) => {
    const [mx, mz] = worldToMini(wx, wz)
    return [((mx - minX) / Math.max(0.001, maxX - minX)) * size, (1 - (-mz - minY) / Math.max(0.001, maxY - minY)) * size] as const
  }

  // Rich verdant monsoon-emerald base
  const bg = ctx.createLinearGradient(0, 0, 0, size)
  bg.addColorStop(0, '#5a7852')
  bg.addColorStop(0.35, '#3b7e48')
  bg.addColorStop(0.7, '#2f6d40')
  bg.addColorStop(1, '#265c3a')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, size, size)

  const paintPatch = (wx: number, wz: number, r: number, inner: string, mid: string) => {
    const [x, y] = px(wx, wz)
    const g = ctx.createRadialGradient(x, y, r * 0.08, x, y, r)
    g.addColorStop(0, inner)
    g.addColorStop(0.55, mid)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }

  // Lush Gangetic plains glow
  paintPatch(22, -48, 120, 'rgba(92,162,76,0.72)', 'rgba(62,130,62,0.34)')
  paintPatch(78, -42, 100, 'rgba(84,154,74,0.68)', 'rgba(56,120,62,0.28)')
  // Warm terracotta-ochre Deccan Plateau
  paintPatch(4, 24, 125, 'rgba(198,154,84,0.72)', 'rgba(156,124,68,0.32)')
  paintPatch(24, 58, 95, 'rgba(182,138,76,0.6)', 'rgba(128,112,62,0.25)')
  // Golden-amber Thar Desert with subtle wind-swept dune striations
  paintPatch(-72, -52, 92, 'rgba(236,192,108,0.92)', 'rgba(208,162,84,0.52)')
  paintPatch(-54, -28, 70, 'rgba(222,174,94,0.72)', 'rgba(188,144,76,0.3)')
  const [tx, ty] = px(-74, -50)
  ctx.strokeStyle = 'rgba(255,228,168,0.28)'
  ctx.lineWidth = 3
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath()
    ctx.moveTo(tx - 54, ty + i * 10)
    ctx.quadraticCurveTo(tx, ty + i * 10 + 12, tx + 52, ty + i * 10 - 6)
    ctx.stroke()
  }
  // Luminous salt-white Rann of Kutch
  paintPatch(-94, -14, 52, 'rgba(248,250,255,0.95)', 'rgba(224,234,244,0.48)')
  // Lush dark-emerald Western Ghats & Northeast rainforests
  paintPatch(-34, 48, 86, 'rgba(24,98,54,0.72)', 'rgba(32,110,60,0.3)')
  paintPatch(-24, 108, 72, 'rgba(22,94,52,0.76)', 'rgba(30,108,62,0.28)')
  paintPatch(150, -52, 90, 'rgba(28,108,58,0.78)', 'rgba(38,118,64,0.32)')
  // Soft cool-slate & snow-dusted Himalayan foothills crown
  paintPatch(12, -138, 130, 'rgba(148,162,184,0.82)', 'rgba(112,126,144,0.4)')
  paintPatch(142, -96, 105, 'rgba(136,154,174,0.78)', 'rgba(98,118,136,0.32)')

  // Painterly organic brushwork grain so close-up views feel richly illustrated
  for (let i = 0; i < 620; i++) {
    const gx = hash01(i * 3.7 + 1) * size
    const gy = hash01(i * 6.1 + 7) * size
    const gr = 1.5 + hash01(i * 9.3 + 2) * 3.6
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,244,210,0.065)' : 'rgba(18,36,22,0.08)'
    ctx.beginPath()
    ctx.arc(gx, gy, gr, 0, Math.PI * 2)
    ctx.fill()
  }

  // Delicate golden heritage pilgrimage trail connecting major sanctuaries
  ctx.strokeStyle = 'rgba(250,214,132,0.48)'
  ctx.lineWidth = 3.2
  ctx.setLineDash([7, 7])
  const route = [
    px(-40, -34),
    px(12, -52),
    px(-4, -12),
    px(76, 12),
    px(12, 86),
    px(10, 122),
  ]
  ctx.beginPath()
  route.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
  ctx.stroke()
  ctx.setLineDash([])

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/** Carved slate ashlar masonry texture for Kedarnath Himalayan Mountain Shrine */
function createSlateAshlarTexture(): CanvasTexture {
  const w = 128
  const h = 128
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#8b9aab'
  ctx.fillRect(0, 0, w, h)
  const rows = 8
  const rh = h / rows
  for (let r = 0; r < rows; r++) {
    const y = r * rh
    const off = (r % 2) * 16
    for (let x = -16; x < w + 16; x += 32) {
      const shade = ((r * 13 + x * 7) % 18) - 9
      ctx.fillStyle = `rgb(${139 + shade}, ${154 + shade}, ${171 + shade})`
      ctx.fillRect(x + off + 1, y + 1, 30, rh - 2)
    }
    ctx.fillStyle = 'rgba(42,52,64,0.34)'
    ctx.fillRect(0, y, w, 1.5)
  }
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/** Jaipur Hawa Mahal pink sandstone honeycomb lattice facade */
function createHawaMahalTexture(): CanvasTexture {
  const w = 128
  const h = 128
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#d46252'
  ctx.fillRect(0, 0, w, h)

  const rows = 5
  const cols = 7
  const rh = h / rows
  const cw = w / cols
  for (let r = 0; r < rows; r++) {
    // Crisp white lime-mortar cornice stripe
    ctx.fillStyle = '#fdf1e2'
    ctx.fillRect(0, r * rh, w, 3.5)
    for (let c = 0; c < cols; c++) {
      const cx = c * cw + cw * 0.5
      const cy = r * rh + rh * 0.56
      ctx.fillStyle = (r + c) % 2 === 0 ? '#ffe59c' : '#a84234'
      ctx.beginPath()
      ctx.moveTo(cx - 5, cy + 7)
      ctx.lineTo(cx - 5, cy - 1)
      ctx.quadraticCurveTo(cx, cy - 9, cx + 5, cy - 1)
      ctx.lineTo(cx + 5, cy + 7)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = '#fdecd8'
      ctx.lineWidth = 1
      ctx.stroke()
    }
  }
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/** Carved golden-ochre Chola temple granite frieze with vertical pilaster grooves */
function createCholaFriezeTexture(): CanvasTexture {
  const w = 128
  const h = 64
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#c88b45'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#e5b268'
  ctx.fillRect(0, 0, w, 9)
  ctx.fillRect(0, h - 10, w, 10)
  for (let i = 0; i < 8; i++) {
    const x = i * 16 + 3
    ctx.fillStyle = '#8d5324'
    ctx.fillRect(x, 12, 10, 38)
    ctx.fillStyle = '#dfa258'
    ctx.fillRect(x + 2, 16, 6, 30)
  }
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/** Polychrome Dravidian Gopuram sculpted frieze bands */
function createGopuramTexture(): CanvasTexture {
  const w = 128
  const h = 64
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const palette = ['#e11d48', '#0d9488', '#f59e0b', '#7c3aed', '#fb7185', '#14b8a6']
  const sw = w / palette.length
  ctx.fillStyle = '#3b1628'
  ctx.fillRect(0, 0, w, h)
  palette.forEach((col, i) => {
    ctx.fillStyle = col
    ctx.fillRect(i * sw + 2, 6, sw - 4, h - 12)
    ctx.fillStyle = '#fde68a'
    ctx.fillRect(i * sw + sw * 0.35, 16, sw * 0.3, h - 26)
  })
  ctx.fillStyle = '#f5d07a'
  ctx.fillRect(0, 0, w, 5)
  ctx.fillRect(0, h - 5, w, 5)
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/** Graceful curved Nagara shikhara tower sculpted via LatheGeometry for Kedarnath */
function createShikharaGeo(): LatheGeometry {
  const pts: Vector2[] = [
    new Vector2(0.068, 0.0),
    new Vector2(0.064, 0.045),
    new Vector2(0.056, 0.095),
    new Vector2(0.043, 0.145),
    new Vector2(0.028, 0.185),
    new Vector2(0.015, 0.21),
    new Vector2(0.008, 0.22),
  ]
  return new LatheGeometry(pts, 8)
}

function MiniRoyalSky() {
  const starMatRef = useRef<ShaderMaterial>(null)
  const moteMatRef = useRef<ShaderMaterial>(null)
  const dawnMatRef = useRef<ShaderMaterial>(null)
  const reducedMotion = usePrefersReducedMotion()

  const { skyGeo, skyMat, dawnGeo, dawnMat, starGeo, starMat, moteGeo, moteMat } = useMemo(() => {
    const sg = new SphereGeometry(SKY_DOME_R, 40, 26, 0, Math.PI * 2, 0, 2.04)
    const sm = new ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: BackSide,
      depthWrite: false,
    })

    // Volumetric golden-rose Himalayan dawn-ray curtain sweeping behind the northern peaks
    const dg = new BufferGeometry()
    const segs = 36
    const pos = new Float32Array((segs + 1) * 2 * 3)
    const uvs = new Float32Array((segs + 1) * 2 * 2)
    const idx: number[] = []
    for (let i = 0; i <= segs; i++) {
      const u = i / segs
      const ang = -Math.PI * 0.42 + u * Math.PI * 0.84
      const rx = Math.sin(ang) * 1.18
      const rz = -Math.cos(ang) * 1.02 - 0.14
      const yBot = 0.02 + Math.cos(ang) * 0.08
      const yTop = 0.92 + Math.sin(u * Math.PI) * 0.24
      pos[i * 6] = rx
      pos[i * 6 + 1] = yBot
      pos[i * 6 + 2] = rz
      pos[i * 6 + 3] = rx
      pos[i * 6 + 4] = yTop
      pos[i * 6 + 5] = rz
      uvs[i * 4] = u
      uvs[i * 4 + 1] = 0
      uvs[i * 4 + 2] = u
      uvs[i * 4 + 3] = 1
      if (i < segs) {
        const a = i * 2
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
    }
    dg.setAttribute('position', new BufferAttribute(pos, 3))
    dg.setAttribute('uv', new BufferAttribute(uvs, 2))
    dg.setIndex(idx)
    const dm = new ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: DAWN_CURTAIN_VERT,
      fragmentShader: DAWN_CURTAIN_FRAG,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    })

    // Twinkling stars high in the sapphire-indigo upper sky
    const starCount = 104
    const stPos = new Float32Array(starCount * 3)
    const stSize = new Float32Array(starCount)
    const stPhase = new Float32Array(starCount)
    const stCol = new Float32Array(starCount * 3)
    for (let i = 0; i < starCount; i++) {
      const az = hash01(i * 4.7 + 1) * Math.PI * 2
      const el = 0.28 + hash01(i * 7.3 + 2) * 0.7
      const r = 1.38 + hash01(i * 3.1 + 3) * 0.1
      const phi = Math.acos(el)
      stPos[i * 3] = r * Math.sin(phi) * Math.cos(az)
      stPos[i * 3 + 1] = r * Math.cos(phi) + 0.1
      stPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(az)
      stSize[i] = 1.0 + hash01(i * 9.1 + 4) * 1.4
      stPhase[i] = hash01(i * 5.9 + 5)
      const warm = i % 3 === 0
      stCol[i * 3] = 1.0
      stCol[i * 3 + 1] = warm ? 0.92 : 0.95
      stCol[i * 3 + 2] = warm ? 0.72 : 1.0
    }
    const stG = new BufferGeometry()
    stG.setAttribute('position', new BufferAttribute(stPos, 3))
    stG.setAttribute('aSize', new BufferAttribute(stSize, 1))
    stG.setAttribute('aPhase', new BufferAttribute(stPhase, 1))
    stG.setAttribute('aColor', new BufferAttribute(stCol, 3))

    const stM = new ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uRiseSpeed: { value: 0 } },
      vertexShader: SOFT_MOTE_VERT,
      fragmentShader: SOFT_MOTE_FRAG,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    })

    // Rising warm golden marigold / Diwali lantern sparks inside the globe
    const moteCount = 54
    const mPos = new Float32Array(moteCount * 3)
    const mSize = new Float32Array(moteCount)
    const mPhase = new Float32Array(moteCount)
    const mCol = new Float32Array(moteCount * 3)
    for (let i = 0; i < moteCount; i++) {
      const a = hash01(i * 11.7 + 9) * Math.PI * 2
      const rad = Math.sqrt(hash01(i * 6.3 + 4)) * 1.12
      mPos[i * 3] = Math.cos(a) * rad
      mPos[i * 3 + 1] = 0
      mPos[i * 3 + 2] = Math.sin(a) * rad
      mSize[i] = 1.2 + hash01(i * 8.1 + 7) * 1.4
      mPhase[i] = hash01(i * 13.3 + 2)
      const isMarigold = i % 3 === 0
      mCol[i * 3] = 1.0
      mCol[i * 3 + 1] = isMarigold ? 0.72 : 0.88
      mCol[i * 3 + 2] = isMarigold ? 0.24 : 0.48
    }
    const mG = new BufferGeometry()
    mG.setAttribute('position', new BufferAttribute(mPos, 3))
    mG.setAttribute('aSize', new BufferAttribute(mSize, 1))
    mG.setAttribute('aPhase', new BufferAttribute(mPhase, 1))
    mG.setAttribute('aColor', new BufferAttribute(mCol, 3))

    const mM = new ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uRiseSpeed: { value: 0.055 } },
      vertexShader: SOFT_MOTE_VERT,
      fragmentShader: SOFT_MOTE_FRAG,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    })

    return { skyGeo: sg, skyMat: sm, dawnGeo: dg, dawnMat: dm, starGeo: stG, starMat: stM, moteGeo: mG, moteMat: mM }
  }, [])

  useEffect(() => {
    return () => {
      skyGeo.dispose()
      skyMat.dispose()
      dawnGeo.dispose()
      dawnMat.dispose()
      starGeo.dispose()
      starMat.dispose()
      moteGeo.dispose()
      moteMat.dispose()
    }
  }, [skyGeo, skyMat, dawnGeo, dawnMat, starGeo, starMat, moteGeo, moteMat])

  useFrame(({ clock }) => {
    if (reducedMotion) return
    const t = clock.elapsedTime
    if (starMatRef.current) starMatRef.current.uniforms.uTime.value = t
    if (moteMatRef.current) moteMatRef.current.uniforms.uTime.value = t
    if (dawnMatRef.current) dawnMatRef.current.uniforms.uTime.value = t
  })

  return (
    <group>
      <mesh geometry={skyGeo} material={skyMat} position={[0, DOME_CENTER_Y, 0]} renderOrder={-5} />
      {/* Volumetric additive golden-hour Himalayan sunbeam curtain */}
      <mesh geometry={dawnGeo} renderOrder={-1}>
        <primitive object={dawnMat} ref={dawnMatRef} attach="material" />
      </mesh>
      <points geometry={starGeo} visible={false} renderOrder={2}>
        <primitive object={starMat} ref={starMatRef} attach="material" />
      </points>
      <points geometry={moteGeo} renderOrder={5}>
        <primitive object={moteMat} ref={moteMatRef} attach="material" />
      </points>
    </group>
  )
}

// ---------------------------------------------------------------------------
// Geometry builders for real sovereign India landmass, coastal lagoon & rivers
// ---------------------------------------------------------------------------
function buildShapeFromPoly(poly: readonly (readonly [number, number])[], scaleOut = 1): Shape {
  const s = new Shape()
  for (let i = 0; i < poly.length; i++) {
    const [mx, mz] = worldToMini(poly[i][0], poly[i][1])
    // ExtrudeGeometry lays shape in XY; rotating -PI/2 around X maps shape +Y -> world -Z
    const sx = mx * scaleOut
    const sy = -mz * scaleOut
    if (i === 0) s.moveTo(sx, sy)
    else s.lineTo(sx, sy)
  }
  s.closePath()
  return s
}

function buildOffshoreShape(
  cx: number,
  cz: number,
  rx: number,
  rz: number,
  rot: number,
  scaleOut = 1,
): Shape {
  const s = new Shape()
  const segs = 22
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2
    const wob = 1 + Math.sin(a * 3 + cx * 0.1) * 0.08 + Math.cos(a * 5) * 0.04
    const lx = Math.cos(a) * rx * wob * scaleOut
    const lz = Math.sin(a) * rz * wob * scaleOut
    const wx = cx + lx * Math.cos(rot) - lz * Math.sin(rot)
    const wz = cz + lx * Math.sin(rot) + lz * Math.cos(rot)
    const [mx, mz] = worldToMini(wx, wz)
    if (i === 0) s.moveTo(mx, -mz)
    else s.lineTo(mx, -mz)
  }
  s.closePath()
  return s
}

function buildRiverRibbon(points: readonly (readonly [number, number])[], halfW: number, y: number): BufferGeometry {
  const curve = new CatmullRomCurve3(
    points.map(([wx, wz]) => {
      const [mx, mz] = worldToMini(wx, wz)
      return new Vector3(mx, y, mz)
    }),
  )
  const pts = curve.getSpacedPoints(26)
  const positions: number[] = []
  const indices: number[] = []
  const up = new Vector3(0, 1, 0)
  const tan = new Vector3()
  const side = new Vector3()

  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)]
    const next = pts[Math.min(pts.length - 1, i + 1)]
    tan.subVectors(next, prev)
    tan.y = 0
    if (tan.lengthSq() < 1e-8) tan.set(1, 0, 0)
    else tan.normalize()
    side.crossVectors(up, tan).normalize()
    const w = halfW * (0.55 + 0.65 * (i / Math.max(1, pts.length - 1)))
    positions.push(pts[i].x + side.x * w, y, pts[i].z + side.z * w)
    positions.push(pts[i].x - side.x * w, y, pts[i].z - side.z * w)
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const a = i * 2
    indices.push(a, a + 1, a + 3, a, a + 3, a + 2)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

// ---------------------------------------------------------------------------
// Reusable handcrafted miniature architectural & natural props
// ---------------------------------------------------------------------------
function DuskCloud({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.015, 0]} scale={[1.18, 0.72, 0.85]}>
        <sphereGeometry args={[0.095, 12, 10]} />
        <meshStandardMaterial color="#fff4e6" emissive="#ffd2a6" emissiveIntensity={0.42} roughness={0.92} />
      </mesh>
      <mesh position={[-0.085, -0.01, 0.01]} scale={[1.12, 0.68, 0.82]}>
        <sphereGeometry args={[0.072, 10, 8]} />
        <meshStandardMaterial color="#ffdfc9" emissive="#f5a98a" emissiveIntensity={0.34} roughness={0.94} />
      </mesh>
      <mesh position={[0.088, -0.008, -0.008]} scale={[1.15, 0.7, 0.82]}>
        <sphereGeometry args={[0.076, 10, 8]} />
        <meshStandardMaterial color="#fff5e8" emissive="#ffd8b0" emissiveIntensity={0.38} roughness={0.94} />
      </mesh>
      <mesh position={[0.01, -0.018, 0.045]} scale={[1.05, 0.62, 0.78]}>
        <sphereGeometry args={[0.058, 10, 8]} />
        <meshStandardMaterial color="#ffe4d6" emissive="#f2a294" emissiveIntensity={0.32} roughness={0.95} />
      </mesh>
    </group>
  )
}

function MiniSkyLantern({
  position,
  color = '#f59e0b',
  scale = 1,
}: {
  position: [number, number, number]
  color?: string
  scale?: number
}) {
  return (
    <group position={position} scale={scale}>
      <mesh>
        <cylinderGeometry args={[0.024, 0.018, 0.048, 8]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={1.6}
          roughness={0.5}
        />
      </mesh>
      <mesh position={[0, 0.026, 0]}>
        <sphereGeometry args={[0.018, 8, 6]} />
        <meshStandardMaterial color="#fff3c4" emissive="#fbbf24" emissiveIntensity={1.4} />
      </mesh>
      <mesh position={[0, -0.025, 0]}>
        <sphereGeometry args={[0.009, 6, 6]} />
        <meshBasicMaterial color="#fffbeb" />
      </mesh>
    </group>
  )
}

function MiniSailDhow({ position, rotY }: { position: [number, number, number]; rotY: number }) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0.012, 0]}>
        <boxGeometry args={[0.048, 0.022, 0.11]} />
        <meshStandardMaterial color="#5c3620" roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.055, 0.005]}>
        <cylinderGeometry args={[0.004, 0.005, 0.09, 6]} />
        <meshStandardMaterial color="#3e2516" roughness={0.82} />
      </mesh>
      {/* Lateen triangular billowing sail */}
      <mesh position={[0.01, 0.062, -0.01]} rotation={[0, Math.PI / 2, 0.25]}>
        <coneGeometry args={[0.048, 0.088, 3]} />
        <meshStandardMaterial color="#fdf4e3" roughness={0.72} />
      </mesh>
      {/* Tiny bow amber lantern */}
      <mesh position={[0, 0.028, 0.052]}>
        <sphereGeometry args={[0.009, 6, 6]} />
        <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={2.0} />
      </mesh>
    </group>
  )
}

function MiniCoconutPalm({ position, lean = 0.22, rotY = 0 }: { position: [number, number, number]; lean?: number; rotY?: number }) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh position={[lean * 0.04, 0.055, 0]} rotation={[0, 0, -lean]}>
        <cylinderGeometry args={[0.006, 0.011, 0.11, 6]} />
        <meshStandardMaterial color="#70492e" roughness={0.88} />
      </mesh>
      <group position={[lean * 0.08, 0.105, 0]}>
        {[0, 1.25, 2.5, 3.8, 5.05].map((a, i) => (
          <mesh key={i} rotation={[0.45, a, 0]} position={[Math.sin(a) * 0.028, 0, Math.cos(a) * 0.028]}>
            <boxGeometry args={[0.014, 0.006, 0.062]} />
            <meshStandardMaterial color="#3c7a38" roughness={0.78} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/**
 * Unmistakable, museum-grade "Living Bharat" collector snow-globe miniature:
 * - Official sovereign Map of India coastline + Sri Lanka, Lakshadweep & Andaman-Nicobar
 * - Turquoise shallow lagoon & luminous white shoreline foam collar
 * - Golden-twilight sky with twinkling stars, dawn sun, rising Diwali sparks, sky lanterns & clouds
 * - Sweeping snow-capped Himalayan range (J&K / Ladakh / Himachal / Uttarakhand / Sikkim / Arunachal)
 * - Darjeeling arched viaduct + animated miniature blue-and-cream Toy Train
 * - Sacred winding rivers (Ganga, Yamuna, Brahmaputra, Narmada, Godavari)
 * - Kedarnath Mountain Shrine, Triveni Sangam, Jantar Mantar, Brihadeeswarar Chola Vimana,
 *   Hawa Mahal, Jodhpur Blue City, Kailasa Temple, Sanchi Stupa, Tawang Gompa,
 *   Rainbow Dravidian Gopuram, Konark Sun Wheel & Rann of Kutch
 * - Animated Royal Elephant strolling around the heartland, bobbing sailing dhows & dancing kites
 */
export function RoyalIndiaPreview() {
  const elephantRef = useRef<Group>(null)
  const trainRef = useRef<Group>(null)
  const lanternsRef = useRef<Group>(null)
  const cloudsRef = useRef<Group>(null)
  const kitesRef = useRef<Group>(null)
  const dhowsRef = useRef<Group>(null)
  const pineTrunkRef = useRef<InstancedMesh>(null)
  const pineConeRef = useRef<InstancedMesh>(null)
  const diyaRef = useRef<InstancedMesh>(null)
  const oceanMatRef = useRef<ShaderMaterial>(null)
  const reducedMotion = usePrefersReducedMotion()

  const { oceanMat, tharTex, kutchTex, deccanTex, slateTex, hawaTex, cholaTex, gopuramTex, shikharaGeo } = useMemo(() => {
    const om = new ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: OCEAN_VERT,
      fragmentShader: OCEAN_FRAG,
    })
    return {
      oceanMat: om,
      tharTex: createFeatheredBiomeTexture('rgba(232,188,112,0.92)', 'rgba(218,166,92,0.52)'),
      kutchTex: createFeatheredBiomeTexture('rgba(248,250,255,0.95)', 'rgba(228,236,248,0.48)'),
      deccanTex: createFeatheredBiomeTexture('rgba(208,158,88,0.68)', 'rgba(182,134,74,0.28)'),
      slateTex: createSlateAshlarTexture(),
      hawaTex: createHawaMahalTexture(),
      cholaTex: createCholaFriezeTexture(),
      gopuramTex: createGopuramTexture(),
      shikharaGeo: createShikharaGeo(),
    }
  }, [])

  const { geometries, terrainTex } = useMemo(() => {
    const mainlandShape = buildShapeFromPoly(INDIA_COAST_POLY, 1.0)
    const shelfShape = buildShapeFromPoly(INDIA_COAST_POLY, 1.085)
    const foamShape = buildShapeFromPoly(INDIA_COAST_POLY, 1.032)

    const landGeo = new ExtrudeGeometry(mainlandShape, {
      depth: 0.048,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.008,
      bevelSegments: 2,
    })

    // Compute shape XY bounds and normalize landGeo UVs onto the painted topographic map
    landGeo.computeBoundingBox()
    const bb = landGeo.boundingBox!
    const minX = bb.min.x
    const maxX = bb.max.x
    const minY = bb.min.y
    const maxY = bb.max.y
    const uvAttr = landGeo.attributes.uv
    const posAttr = landGeo.attributes.position
    for (let i = 0; i < uvAttr.count; i++) {
      const px = posAttr.getX(i)
      const py = posAttr.getY(i)
      uvAttr.setXY(i, (px - minX) / Math.max(0.001, maxX - minX), (py - minY) / Math.max(0.001, maxY - minY))
    }
    uvAttr.needsUpdate = true
    landGeo.rotateX(-Math.PI / 2)

    const tTex = createIndiaTerrainTexture(minX, maxX, minY, maxY)

    const beachGeo = new ExtrudeGeometry(foamShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 1,
    })
    beachGeo.rotateX(-Math.PI / 2)

    const lagoonGeo = new ExtrudeGeometry(shelfShape, {
      depth: 0.005,
      bevelEnabled: false,
    })
    lagoonGeo.rotateX(-Math.PI / 2)

    const islandGeos = OFFSHORE_ISLANDS.map((isl) => {
      const geo = new ExtrudeGeometry(
        buildOffshoreShape(isl.cx, isl.cz, isl.rx, isl.rz, isl.rot, 1.0),
        { depth: 0.036, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.005, bevelSegments: 1 },
      )
      geo.rotateX(-Math.PI / 2)
      const lagoon = new ExtrudeGeometry(
        buildOffshoreShape(isl.cx, isl.cz, isl.rx, isl.rz, isl.rot, 1.24),
        { depth: 0.004, bevelEnabled: false },
      )
      lagoon.rotateX(-Math.PI / 2)
      return { id: isl.id, geo, lagoon, pos: worldToMini(isl.cx, isl.cz) }
    })

    const riverGeos = INDIA_RIVERS.filter((r) =>
      ['ganga', 'yamuna', 'brahmaputra', 'godavari', 'narmada', 'kaveri'].includes(r.id),
    ).map((r) => ({
      id: r.id,
      geo: buildRiverRibbon(r.points, r.id === 'ganga' || r.id === 'brahmaputra' ? 0.016 : 0.011, 0.072),
    }))

    return { geometries: { landGeo, beachGeo, lagoonGeo, islandGeos, riverGeos }, terrainTex: tTex }
  }, [])

  useEffect(
    () => () => {
      oceanMat.dispose()
      tharTex.dispose()
      kutchTex.dispose()
      deccanTex.dispose()
      slateTex.dispose()
      hawaTex.dispose()
      cholaTex.dispose()
      gopuramTex.dispose()
      shikharaGeo.dispose()
      terrainTex.dispose()
    },
    [oceanMat, tharTex, kutchTex, deccanTex, slateTex, hawaTex, cholaTex, gopuramTex, shikharaGeo, terrainTex],
  )

  useEffect(() => {
    return () => {
      geometries.landGeo.dispose()
      geometries.beachGeo.dispose()
      geometries.lagoonGeo.dispose()
      geometries.islandGeos.forEach((i) => {
        i.geo.dispose()
        i.lagoon.dispose()
      })
      geometries.riverGeos.forEach((r) => r.geo.dispose())
    }
  }, [geometries])

  // Populate instanced snow-flocked Himalayan deodar pines & warm riverfront diyas
  const pineSpecs = useMemo<[number, number, number][]>(
    () => [
      // Western Himalayas & foothills
      [-26, -124, 1.05],
      [-14, -116, 0.95],
      [-2, -108, 1.12],
      [14, -104, 1.0],
      [30, -98, 0.92],
      [48, -90, 1.05],
      // Sikkim / Darjeeling / Arunachal NE foothills
      [92, -80, 1.1],
      [108, -78, 0.96],
      [126, -74, 1.05],
      [144, -76, 1.12],
      [162, -74, 0.95],
      [182, -76, 1.0],
      [196, -68, 0.9],
      // Central & Eastern Sal forest cluster
      [62, -12, 0.95],
      [74, 4, 1.05],
      [54, 22, 0.88],
      [82, 26, 0.92],
      [94, -22, 1.0],
      [-24, 12, 0.92],
      [-14, 34, 0.95],
      [14, 46, 0.88],
      [38, 52, 0.95],
    ],
    [],
  )

  const diyaSpecs = useMemo<[number, number][]>(
    () => [
      [16, -54],
      [28, -50],
      [44, -52],
      [58, -52],
      [76, -50],
      [92, -40],
      [10, -28],
      [24, -18],
      [-18, -32],
      [-48, -24],
      [8, 62],
      [-2, 86],
      [22, 108],
      [6, 128],
    ],
    [],
  )

  useEffect(() => {
    const dummy = new Object3D()
    const c = new Color()
    if (pineTrunkRef.current && pineConeRef.current) {
      pineSpecs.forEach(([wx, wz, sc], i) => {
        const [mx, mz] = worldToMini(wx, wz)
        const s = sc * (0.88 + hash01(i * 4.1) * 0.26)
        dummy.position.set(mx, 0.085, mz)
        dummy.rotation.set(0, hash01(i * 7.3) * Math.PI * 2, 0)
        dummy.scale.set(s, s, s)
        dummy.updateMatrix()
        pineTrunkRef.current!.setMatrixAt(i, dummy.matrix)

        dummy.position.set(mx, 0.132 * s + 0.032, mz)
        dummy.scale.set(s, s * 1.15, s)
        dummy.updateMatrix()
        pineConeRef.current!.setMatrixAt(i, dummy.matrix)

        c.set(i % 3 === 0 ? '#1d5c40' : i % 3 === 1 ? '#296c45' : '#357b47')
        pineConeRef.current!.setColorAt(i, c)
      })
      pineTrunkRef.current.instanceMatrix.needsUpdate = true
      pineConeRef.current.instanceMatrix.needsUpdate = true
      if (pineConeRef.current.instanceColor) pineConeRef.current.instanceColor.needsUpdate = true
      pineTrunkRef.current.computeBoundingSphere()
      pineConeRef.current.computeBoundingSphere()
    }
    if (diyaRef.current) {
      diyaSpecs.forEach(([wx, wz], i) => {
        const [mx, mz] = worldToMini(wx, wz)
        dummy.position.set(mx, 0.082, mz)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(1, 1, 1)
        dummy.updateMatrix()
        diyaRef.current!.setMatrixAt(i, dummy.matrix)
        c.set(i % 2 === 0 ? '#fbbf24' : '#fb923c')
        diyaRef.current!.setColorAt(i, c)
      })
      diyaRef.current.instanceMatrix.needsUpdate = true
      if (diyaRef.current.instanceColor) diyaRef.current.instanceColor.needsUpdate = true
      diyaRef.current.computeBoundingSphere()
    }
  }, [pineSpecs, diyaSpecs])

  // Real geographic anchors converted to mini globe coordinates
  const anchors = useMemo(() => {
    const pt = (wx: number, wz: number) => worldToMini(wx, wz)
    return {
      kedarnath: pt(8, -76),
      triveni: pt(41, -53),
      jantarMantar: pt(-24, -64),
      hawaMahal: pt(-40, -34),
      jodhpur: pt(-66, -24),
      kutch: pt(-94, -14),
      thar: pt(-76, -54),
      sanchi: pt(-4, -12),
      kailasa: pt(-44, 40),
      konark: pt(76, 12),
      brihadeeswarar: pt(12, 86),
      gopuram: pt(10, 122),
      kanyakumari: pt(-4, 148),
      tawang: pt(178, -82),
      keralaPalm1: pt(-24, 118),
      keralaPalm2: pt(-28, 96),
      goaPalm: pt(-46, 54),
      sriLankaPalm: pt(38, 166),
      andamanPalm: pt(162, 108),
      lakshPalm: pt(-60, 122),
      viaductStart: pt(106, -84),
      viaductEnd: pt(158, -76),
    }
  }, [])

  // Animated living details (no per-frame allocations)
  useFrame(({ clock }) => {
    if (reducedMotion) return
    const t = clock.elapsedTime
    if (oceanMatRef.current) oceanMatRef.current.uniforms.uTime.value = t

    if (elephantRef.current) {
      const a = t * 0.42
      const [cx, cz] = anchors.sanchi
      const ex = cx + Math.sin(a) * 0.16
      const ez = cz + 0.11 + Math.cos(a) * 0.11
      elephantRef.current.position.set(ex, 0.068, ez)
      elephantRef.current.rotation.y = Math.atan2(Math.cos(a) * 0.16, -Math.sin(a) * 0.11)
    }
    if (trainRef.current) {
      const u = 0.5 + 0.46 * Math.sin(t * 0.55)
      const x = anchors.viaductStart[0] + (anchors.viaductEnd[0] - anchors.viaductStart[0]) * u
      const z = anchors.viaductStart[1] + (anchors.viaductEnd[1] - anchors.viaductStart[1]) * u
      trainRef.current.position.set(x, 0.245, z)
      const dir = Math.cos(t * 0.55) >= 0 ? 1 : -1
      trainRef.current.rotation.y = Math.atan2(
        (anchors.viaductEnd[0] - anchors.viaductStart[0]) * dir,
        (anchors.viaductEnd[1] - anchors.viaductStart[1]) * dir,
      )
    }
    if (lanternsRef.current) {
      lanternsRef.current.children.forEach((l, i) => {
        l.position.y = 0.62 + (i % 3) * 0.14 + Math.sin(t * 0.9 + i * 1.4) * 0.045
      })
    }
    if (cloudsRef.current) {
      cloudsRef.current.children.forEach((c, i) => {
        c.position.x += Math.sin(t * 0.35 + i * 2.1) * 0.0003
        c.position.y = 0.78 + (i % 2) * 0.14 + Math.sin(t * 0.5 + i * 1.7) * 0.018
      })
    }
    if (kitesRef.current) {
      kitesRef.current.children.forEach((k, i) => {
        k.position.y = 0.72 + (i % 2) * 0.18 + Math.sin(t * 1.9 + i * 1.5) * 0.04
        k.rotation.z = Math.PI / 4 + Math.sin(t * 2.4 + i) * 0.14
      })
    }
    if (dhowsRef.current) {
      dhowsRef.current.children.forEach((d, i) => {
        d.position.y = OCEAN_TOP_Y + Math.sin(t * 1.7 + i * 2.4) * 0.008
        d.rotation.z = Math.sin(t * 1.4 + i * 1.9) * 0.06
      })
    }
  })

  // Sweeping jagged snow-capped Himalayan range spanning FULL sovereign North Crown
  // (POJK / Gilgit-Baltistan / Ladakh / Aksai Chin -> Himachal -> Uttarakhand -> Sikkim -> Arunachal)
  const himalayanPeaks: readonly [number, number, number, number][] = [
    [-58, -172, 0.16, 0.44], // Gilgit-Baltistan / Nanga Parbat west
    [-34, -184, 0.2, 0.56], // Karakoram / K2 crown
    [-4, -170, 0.17, 0.5], // Ladakh / Aksai Chin north
    [16, -142, 0.16, 0.46], // Himachal peaks
    [34, -118, 0.15, 0.42], // Uttarakhand / Kedarnath ridge
    [60, -104, 0.13, 0.36], // Nepal/UP shoulder
    [98, -96, 0.16, 0.46], // Sikkim / Kanchenjunga
    [136, -98, 0.17, 0.44], // Western Arunachal
    [166, -106, 0.19, 0.52], // Upper Siang / Dibang Valley crown
    [194, -92, 0.15, 0.38], // Anjaw / Kibithu east peak
  ]

  return (
    <>
      <MiniRoyalSky />
      {/* Dramatic warm golden-hour rim & palace lantern pools illuminating temples, gopurams & snow peaks */}
      <pointLight position={[0.24, 0.56, -0.42]} color="#ffb866" intensity={2.9} distance={4.2} decay={2} />
      <pointLight position={[-0.18, 0.24, 0.42]} color="#ffd580" intensity={1.35} distance={2.8} decay={2} />
      <pointLight position={[0.08, 0.16, 0.72]} color="#ffae42" intensity={1.15} distance={2.4} decay={2} />

      <group position={[0, GROUND_Y, 0]}>
        {/* Luminous sapphire-to-turquoise radial Indian Ocean with sunlit golden dawn reflection */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]}>
          <circleGeometry args={[OCEAN_R, 64]} />
          <primitive object={oceanMat} ref={oceanMatRef} attach="material" />
        </mesh>

        {/* Turquoise shallow coastal lagoon shelf hugging the real India coastline */}
        <mesh geometry={geometries.lagoonGeo} position={[0, 0.011, 0]}>
          <meshStandardMaterial color="#20c0c8" roughness={0.18} metalness={0.1} transparent opacity={0.84} />
        </mesh>

        {/* White shoreline foam + golden sandy beach lip */}
        <mesh geometry={geometries.beachGeo} position={[0, 0.015, 0]} receiveShadow>
          <meshStandardMaterial color="#f2dfc0" roughness={0.84} />
        </mesh>

        {/* Main sovereign India landmass with painted topographic relief map texture */}
        <mesh geometry={geometries.landGeo} position={[0, 0.02, 0]} receiveShadow>
          <meshStandardMaterial map={terrainTex} roughness={0.8} metalness={0.02} />
        </mesh>

        {/* Sculpted rolling relief hill mounds: Western Ghats, Vindhyas & Nilgiris */}
        {[
          [-30, 32, 0.14, 0.075, '#2d6c42'],
          [-26, 62, 0.13, 0.08, '#28643c'],
          [-18, 92, 0.12, 0.072, '#2b6a40'],
          [-16, 4, 0.16, 0.062, '#6c7c48'],
          [22, 6, 0.15, 0.056, '#707e4c'],
          [52, 46, 0.14, 0.052, '#5c7846'],
        ].map(([wx, wz, r, h, col], i) => {
          const [hx, hz] = worldToMini(wx as number, wz as number)
          const rad = r as number
          const heightScale = (h as number) / Math.max(0.01, rad)
          return (
            <mesh key={`hill-${i}`} position={[hx, 0.068, hz]} scale={[1.35, heightScale, 0.92]}>
              <sphereGeometry args={[rad, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial color={col as string} roughness={0.88} />
            </mesh>
          )
        })}

        {/* Offshore islands: Sri Lanka, Lakshadweep, Andaman & Nicobar */}
        {geometries.islandGeos.map((isl) => (
          <group key={isl.id}>
            <mesh geometry={isl.lagoon} position={[0, 0.011, 0]}>
              <meshStandardMaterial color="#28c7ca" roughness={0.2} transparent opacity={0.84} />
            </mesh>
            <mesh geometry={isl.geo} position={[0, 0.018, 0]} receiveShadow>
              <meshStandardMaterial color="#3b8249" roughness={0.82} />
            </mesh>
          </group>
        ))}

        {/* Rama Setu stepping stones connecting Tamil Nadu to Sri Lanka */}
        {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
          const [rx, rz] = worldToMini(11 + 14 * t, 141 + 19 * t)
          return (
            <mesh key={i} position={[rx, 0.032, rz]}>
              <cylinderGeometry args={[0.022, 0.028, 0.02, 8]} />
              <meshStandardMaterial color="#f0d9ad" roughness={0.88} />
            </mesh>
          )
        })}

        {/* Feathered subtle biome glow accents enhancing Thar Desert & luminous Rann of Kutch */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[anchors.thar[0], 0.072, anchors.thar[1]]}>
          <planeGeometry args={[0.54, 0.54]} />
          <meshStandardMaterial map={tharTex} transparent opacity={0.45} depthWrite={false} roughness={0.94} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[anchors.kutch[0], 0.073, anchors.kutch[1]]}>
          <planeGeometry args={[0.34, 0.34]} />
          <meshStandardMaterial map={kutchTex} transparent opacity={0.62} depthWrite={false} roughness={0.68} />
        </mesh>

        {/* Winding sacred rivers (Ganga, Yamuna, Brahmaputra, Godavari, Narmada, Kaveri) */}
        {geometries.riverGeos.map((r) => (
          <mesh key={r.id} geometry={r.geo}>
            <meshPhysicalMaterial
              color="#36d6e2"
              emissive="#168ca2"
              emissiveIntensity={0.28}
              roughness={0.08}
              metalness={0.2}
              clearcoat={1}
            />
          </mesh>
        ))}

        {/* Sculpted asymmetric Himalayan peaks with flanking ridge shoulders & rose-gold alpenglow snow caps */}
        {himalayanPeaks.map(([wx, wz, r, h], i) => {
          const [px, pz] = worldToMini(wx, wz)
          const rot = i * 1.15
          return (
            <group key={i} position={[px, 0.068, pz]} rotation={[0, rot, 0]}>
              {/* Primary peak mass */}
              <mesh position={[0, h * 0.42, 0]} scale={[1.18, 1.0, 0.88]}>
                <coneGeometry args={[r, h, 6]} />
                <meshStandardMaterial
                  color={i % 2 === 0 ? '#4d5d7a' : '#5e6b89'}
                  roughness={0.9}
                  flatShading
                />
              </mesh>
              {/* Flanking asymmetric shoulder ridge so peaks interlock like a real range instead of cone teeth */}
              <mesh position={[-r * 0.48, h * 0.28, r * 0.14]} rotation={[0.08, 0.4, 0.2]} scale={[1.0, 0.9, 0.82]}>
                <coneGeometry args={[r * 0.72, h * 0.64, 5]} />
                <meshStandardMaterial color="#44526e" roughness={0.92} flatShading />
              </mesh>
              <mesh position={[r * 0.42, h * 0.24, -r * 0.12]} rotation={[-0.06, -0.35, -0.18]} scale={[0.95, 0.86, 0.78]}>
                <coneGeometry args={[r * 0.62, h * 0.56, 5]} />
                <meshStandardMaterial color="#586380" roughness={0.92} flatShading />
              </mesh>
              {/* Warm rose-gold alpenglow snow cap catching the Himalayan dawn */}
              <mesh position={[0, h * 0.73, 0]} scale={[1.14, 1.0, 0.86]}>
                <coneGeometry args={[r * 0.46, h * 0.44, 6]} />
                <meshStandardMaterial
                  color="#fff3ec"
                  emissive="#f5b89a"
                  emissiveIntensity={0.22}
                  roughness={0.72}
                  flatShading
                />
              </mesh>
            </group>
          )
        })}

        {/* Darjeeling Himalayan Arched Viaduct + Live Animated Miniature Toy Train */}
        <group>
          {[0, 0.25, 0.5, 0.75, 1].map((u, i) => {
            const x = anchors.viaductStart[0] + (anchors.viaductEnd[0] - anchors.viaductStart[0]) * u
            const z = anchors.viaductStart[1] + (anchors.viaductEnd[1] - anchors.viaductStart[1]) * u
            return (
              <mesh key={i} position={[x, 0.145, z]}>
                <boxGeometry args={[0.022, 0.16, 0.026]} />
                <meshStandardMaterial color="#cfc2ab" roughness={0.82} />
              </mesh>
            )
          })}
          <mesh
            position={[
              (anchors.viaductStart[0] + anchors.viaductEnd[0]) * 0.5,
              0.228,
              (anchors.viaductStart[1] + anchors.viaductEnd[1]) * 0.5,
            ]}
            rotation={[
              0,
              -Math.atan2(
                anchors.viaductEnd[1] - anchors.viaductStart[1],
                anchors.viaductEnd[0] - anchors.viaductStart[0],
              ),
              0,
            ]}
          >
            <boxGeometry
              args={[
                Math.hypot(
                  anchors.viaductEnd[0] - anchors.viaductStart[0],
                  anchors.viaductEnd[1] - anchors.viaductStart[1],
                ) + 0.06,
                0.022,
                0.038,
              ]}
            />
            <meshStandardMaterial color="#d8cbb5" roughness={0.78} />
          </mesh>
          <group ref={trainRef} position={[anchors.viaductStart[0], 0.245, anchors.viaductStart[1]]}>
            <mesh position={[0, 0.015, 0.025]}>
              <boxGeometry args={[0.026, 0.028, 0.048]} />
              <meshStandardMaterial color="#1d4ed8" roughness={0.42} />
            </mesh>
            <mesh position={[0, 0.015, -0.028]}>
              <boxGeometry args={[0.024, 0.024, 0.044]} />
              <meshStandardMaterial color="#f5e6cc" roughness={0.45} />
            </mesh>
            {/* Glowing warm train headlight */}
            <mesh position={[0, 0.018, 0.052]}>
              <sphereGeometry args={[0.008, 6, 6]} />
              <meshStandardMaterial color="#fffbeb" emissive="#fde047" emissiveIntensity={2.8} />
            </mesh>
          </group>
        </group>

        {/* Kedarnath Himalayan Granite Mountain Shrine crowning the North Axis */}
        <group position={[anchors.kedarnath[0], 0.072, anchors.kedarnath[1]]}>
          {/* Stepped stone plinth */}
          <mesh position={[0, 0.024, 0]}>
            <boxGeometry args={[0.16, 0.048, 0.195]} />
            <meshStandardMaterial map={slateTex} color="#7d8d9e" roughness={0.86} />
          </mesh>
          {/* Main sanctum body */}
          <mesh position={[0, 0.072, -0.02]}>
            <boxGeometry args={[0.112, 0.056, 0.118]} />
            <meshStandardMaterial map={slateTex} color="#96a5b5" roughness={0.82} />
          </mesh>
          {/* Front mandapa porch & pitched slate roof */}
          <mesh position={[0, 0.068, 0.052]}>
            <boxGeometry args={[0.095, 0.04, 0.066]} />
            <meshStandardMaterial map={slateTex} color="#8898a8" roughness={0.84} />
          </mesh>
          <mesh position={[0, 0.102, 0.052]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[0.072, 0.036, 4]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.72} />
          </mesh>
          {/* Glowing sanctum doorway & twin brass lamps */}
          <mesh position={[0, 0.068, 0.086]}>
            <boxGeometry args={[0.03, 0.036, 0.006]} />
            <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.6} />
          </mesh>
          {/* Curved Nagara stone shikhara + amalaka disc + golden kalasha & saffron flag */}
          <mesh geometry={shikharaGeo} position={[0, 0.098, -0.02]} rotation={[0, Math.PI / 8, 0]}>
            <meshStandardMaterial map={slateTex} color="#a6b5c4" roughness={0.78} flatShading />
          </mesh>
          <mesh position={[0, 0.315, -0.02]}>
            <cylinderGeometry args={[0.028, 0.032, 0.016, 10]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.34, -0.02]}>
            <coneGeometry args={[0.012, 0.04, 8]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.94} roughness={0.14} />
          </mesh>
          <mesh position={[0.018, 0.352, -0.02]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[0.009, 0.038, 3]} />
            <meshStandardMaterial color={royal.saffronSilk} roughness={0.62} />
          </mesh>
        </group>

        {/* Triveni Sangam sacred confluence altar (Ganga & Yamuna) */}
        <group position={[anchors.triveni[0], 0.072, anchors.triveni[1]]}>
          <mesh position={[0, 0.008, 0]}>
            <cylinderGeometry args={[0.056, 0.064, 0.016, 16]} />
            <meshStandardMaterial color="#f5e6cc" roughness={0.52} />
          </mesh>
          <mesh position={[0, 0.018, 0]}>
            <cylinderGeometry args={[0.034, 0.038, 0.008, 12]} />
            <meshPhysicalMaterial color="#38d8e6" emissive="#1e8fa6" emissiveIntensity={0.4} roughness={0.08} clearcoat={1} />
          </mesh>
          <mesh position={[0, 0.026, 0]}>
            <sphereGeometry args={[0.014, 8, 8]} />
            <meshStandardMaterial color="#fde047" emissive="#f59e0b" emissiveIntensity={1.6} />
          </mesh>
        </group>

        {/* Jaipur Jantar Mantar — iconic Samrat Yantra terracotta sundial & white marble quadrants */}
        <group position={[anchors.jantarMantar[0], 0.072, anchors.jantarMantar[1]]} rotation={[0, 0.42, 0]}>
          <mesh position={[0, 0.008, 0]}>
            <boxGeometry args={[0.16, 0.016, 0.14]} />
            <meshStandardMaterial color="#f2e6d0" roughness={0.58} />
          </mesh>
          {/* Back support tower & marble chhatri */}
          <mesh position={[0, 0.052, -0.04]}>
            <boxGeometry args={[0.026, 0.088, 0.026]} />
            <meshStandardMaterial color={royal.jaipurPink} roughness={0.68} />
          </mesh>
          <mesh position={[0, 0.104, -0.04]}>
            <sphereGeometry args={[0.016, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#faf3e6" roughness={0.35} />
          </mesh>
          {/* Inclined triangular terracotta gnomon ramp */}
          <mesh position={[0, 0.048, 0.005]} rotation={[-0.78, 0, 0]}>
            <boxGeometry args={[0.024, 0.125, 0.016]} />
            <meshStandardMaterial color={royal.jaipurTerracotta} roughness={0.64} />
          </mesh>
          {/* Twin curved white marble quadrant arcs */}
          {[-0.044, 0.044].map((ox, i) => (
            <mesh key={`jm-${i}`} position={[ox, 0.042, -0.014]} rotation={[0, Math.PI / 2, Math.PI * 0.78]}>
              <torusGeometry args={[0.052, 0.009, 8, 18, Math.PI * 0.72]} />
              <meshStandardMaterial color="#faf3e6" roughness={0.4} />
            </mesh>
          ))}
        </group>

        {/* Kailasa Temple (Ellora, Maharashtra) — monolithic dark carved basalt cliff & courtyard */}
        <group position={[anchors.kailasa[0], 0.07, anchors.kailasa[1]]} rotation={[0, 0.68, 0]}>
          <mesh position={[0, 0.012, 0]}>
            <boxGeometry args={[0.17, 0.024, 0.165]} />
            <meshStandardMaterial color="#3e3631" roughness={0.94} />
          </mesh>
          {/* U-shaped carved basalt cliffside */}
          <mesh position={[0, 0.056, -0.068]}>
            <boxGeometry args={[0.175, 0.088, 0.03]} />
            <meshStandardMaterial color="#4d433d" roughness={0.96} flatShading />
          </mesh>
          {[-0.072, 0.072].map((cx, i) => (
            <mesh key={`kc-${i}`} position={[cx, 0.046, -0.01]}>
              <boxGeometry args={[0.028, 0.068, 0.12]} />
              <meshStandardMaterial color="#5d524a" roughness={0.96} flatShading />
            </mesh>
          ))}
          {/* Freestanding carved basalt shikhara inside the canyon courtyard */}
          <mesh position={[0, 0.048, -0.006]}>
            <boxGeometry args={[0.068, 0.052, 0.084]} />
            <meshStandardMaterial color="#7b6b60" roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.092, -0.014]}>
            <boxGeometry args={[0.046, 0.038, 0.046]} />
            <meshStandardMaterial color="#8f7d70" roughness={0.86} />
          </mesh>
          <mesh position={[0, 0.124, -0.014]}>
            <sphereGeometry args={[0.022, 8, 6]} />
            <meshStandardMaterial color="#7b6b60" roughness={0.84} flatShading />
          </mesh>
        </group>

        {/* Central Sanchi Stupa + Golden Sun-Chariot Hub */}
        <group position={[anchors.sanchi[0], 0.07, anchors.sanchi[1]]}>
          <mesh position={[0, 0.03, 0]}>
            <cylinderGeometry args={[0.095, 0.105, 0.06, 16]} />
            <meshStandardMaterial color="#c98e57" roughness={0.78} />
          </mesh>
          <mesh position={[0, 0.055, 0]}>
            <sphereGeometry args={[0.082, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#dfa96e" roughness={0.68} />
          </mesh>
          <mesh position={[0, 0.145, 0]}>
            <boxGeometry args={[0.035, 0.025, 0.035]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.172, 0]}>
            <coneGeometry args={[0.014, 0.035, 8]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.92} roughness={0.15} />
          </mesh>
        </group>

        {/* West Jaipur Hawa Mahal (painted pink sandstone honeycomb jharokha facade) */}
        <group position={[anchors.hawaMahal[0], 0.07, anchors.hawaMahal[1]]} rotation={[0, 0.25, 0]}>
          <mesh position={[0, 0.07, 0]}>
            <boxGeometry args={[0.175, 0.14, 0.092]} />
            <meshStandardMaterial map={hawaTex} emissive="#ffbe68" emissiveMap={hawaTex} emissiveIntensity={0.34} roughness={0.58} />
          </mesh>
          <mesh position={[0, 0.165, 0]}>
            <boxGeometry args={[0.132, 0.088, 0.076]} />
            <meshStandardMaterial map={hawaTex} emissive="#ffbe68" emissiveMap={hawaTex} emissiveIntensity={0.32} roughness={0.58} />
          </mesh>
          <mesh position={[0, 0.228, 0]}>
            <boxGeometry args={[0.086, 0.044, 0.056]} />
            <meshStandardMaterial color="#fbf2e5" roughness={0.48} />
          </mesh>
          {[-0.03, 0, 0.03].map((kx, i) => (
            <mesh key={`hk-${i}`} position={[kx, 0.258, 0]}>
              <sphereGeometry args={[0.014, 8, 6]} />
              <meshStandardMaterial color={royal.goldBright} metalness={0.9} roughness={0.16} />
            </mesh>
          ))}
        </group>

        {/* Jodhpur Blue City cottages nestled beside Thar dunes */}
        <group position={[anchors.jodhpur[0], 0.07, anchors.jodhpur[1]]}>
          {[
            [0, 0, 0.055, 0.048, '#2b6cb0'],
            [0.055, 0.03, 0.046, 0.062, '#3b82f6'],
            [-0.05, 0.038, 0.048, 0.04, '#1d4ed8'],
            [-0.02, -0.05, 0.05, 0.055, '#60a5fa'],
          ].map(([cx, cz, w, h, col], i) => (
            <group key={i} position={[cx as number, 0, cz as number]}>
              <mesh position={[0, (h as number) * 0.5, 0]}>
                <boxGeometry args={[w as number, h as number, w as number]} />
                <meshStandardMaterial color={col as string} roughness={0.72} />
              </mesh>
              <mesh position={[0, (h as number) * 0.5, (w as number) * 0.52]}>
                <boxGeometry args={[0.015, 0.018, 0.004]} />
                <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={1.8} />
              </mesh>
            </group>
          ))}
        </group>

        {/* East Arunachal Tawang Monastery (crimson & ivory perched in NE mountains) */}
        <group position={[anchors.tawang[0], 0.095, anchors.tawang[1]]}>
          <mesh position={[0, 0.045, 0]}>
            <boxGeometry args={[0.14, 0.09, 0.1]} />
            <meshStandardMaterial color="#f5efe4" roughness={0.68} />
          </mesh>
          <mesh position={[0, 0.095, 0]}>
            <boxGeometry args={[0.155, 0.024, 0.115]} />
            <meshStandardMaterial color="#9f1239" roughness={0.58} />
          </mesh>
          <mesh position={[0, 0.132, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[0.105, 0.058, 4]} />
            <meshStandardMaterial color="#b4781f" metalness={0.52} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.052, 0.053]}>
            <boxGeometry args={[0.075, 0.026, 0.006]} />
            <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={2.0} />
          </mesh>
        </group>

        {/* East Odisha Konark Golden Sun Wheel with 8 sculpted radial spokes & central hub */}
        <group position={[anchors.konark[0], 0.118, anchors.konark[1]]} rotation={[0, 0.6, 0]}>
          <mesh>
            <torusGeometry args={[0.072, 0.012, 8, 22]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.88} roughness={0.2} />
          </mesh>
          {[0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4].map((a, idx) => (
            <mesh key={`kw-${idx}`} rotation={[0, 0, a]}>
              <boxGeometry args={[0.138, 0.008, 0.008]} />
              <meshStandardMaterial color={royal.goldBright} metalness={0.9} roughness={0.18} />
            </mesh>
          ))}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.018, 0.018, 0.022, 10]} />
            <meshStandardMaterial color="#f5b840" metalness={0.92} roughness={0.16} />
          </mesh>
          <mesh position={[0, -0.028, 0]}>
            <boxGeometry args={[0.15, 0.046, 0.055]} />
            <meshStandardMaterial map={cholaTex} roughness={0.72} />
          </mesh>
        </group>

        {/* South India Hero Brihadeeswarar Chola Vimana pyramid with carved stone frieze bands */}
        <group position={[anchors.brihadeeswarar[0], 0.07, anchors.brihadeeswarar[1]]}>
          {[
            [0.032, 0.195, 0.064],
            [0.088, 0.155, 0.054],
            [0.138, 0.122, 0.048],
            [0.182, 0.092, 0.042],
            [0.218, 0.066, 0.034],
          ].map(([y, w, h], i) => (
            <mesh key={i} position={[0, y, 0]}>
              <boxGeometry args={[w, h, w]} />
              <meshStandardMaterial map={cholaTex} roughness={0.58} />
            </mesh>
          ))}
          <mesh position={[0, 0.252, 0]}>
            <sphereGeometry args={[0.044, 12, 8]} />
            <meshStandardMaterial color="#e0aa5c" roughness={0.42} flatShading />
          </mesh>
          <mesh position={[0, 0.3, 0]}>
            <coneGeometry args={[0.012, 0.046, 8]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.94} roughness={0.14} />
          </mesh>
        </group>

        {/* Rainbow Polychrome Dravidian Gopuram Gate (barrel-vaulted sala roof + 5 golden kalasams) */}
        <group position={[anchors.gopuram[0], 0.07, anchors.gopuram[1]]}>
          {[
            [0.032, 0.145, 0.064],
            [0.084, 0.12, 0.052],
            [0.128, 0.096, 0.046],
            [0.168, 0.074, 0.04],
          ].map(([y, w, h], i) => (
            <mesh key={i} position={[0, y, 0]}>
              <boxGeometry args={[w, h, 0.07]} />
              <meshStandardMaterial map={gopuramTex} roughness={0.46} />
            </mesh>
          ))}
          {/* Curved barrel-vaulted sala roof */}
          <mesh position={[0, 0.194, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.022, 0.022, 0.082, 10, 1, false, 0, Math.PI]} />
            <meshStandardMaterial color="#e07834" roughness={0.42} />
          </mesh>
          {[-0.03, -0.015, 0, 0.015, 0.03].map((kx, i) => (
            <mesh key={`gk-${i}`} position={[kx, 0.222, 0]}>
              <coneGeometry args={[0.006, 0.022, 6]} />
              <meshStandardMaterial color={royal.goldBright} metalness={0.94} roughness={0.12} />
            </mesh>
          ))}
        </group>

        {/* Kanyakumari golden ocean spire at the southern tip */}
        <group position={[anchors.kanyakumari[0], 0.06, anchors.kanyakumari[1] + 0.05]}>
          <mesh position={[0, 0.025, 0]}>
            <cylinderGeometry args={[0.036, 0.048, 0.05, 8]} />
            <meshStandardMaterial color="#8f6b56" roughness={0.86} />
          </mesh>
          <mesh position={[0, 0.072, 0]}>
            <coneGeometry args={[0.024, 0.052, 8]} />
            <meshStandardMaterial color="#fbbf24" metalness={0.78} roughness={0.22} />
          </mesh>
        </group>

        {/* Instanced Deodar Pine Foothills & Sal Forest Trees */}
        <instancedMesh ref={pineTrunkRef} args={[undefined, undefined, pineSpecs.length]}>
          <cylinderGeometry args={[0.008, 0.012, 0.045, 6]} />
          <meshStandardMaterial color="#5c3a21" roughness={0.9} />
        </instancedMesh>
        <instancedMesh ref={pineConeRef} args={[undefined, undefined, pineSpecs.length]}>
          <coneGeometry args={[0.038, 0.115, 7]} />
          <meshStandardMaterial roughness={0.82} flatShading />
        </instancedMesh>

        {/* Warm glowing amber Diwali / Ghat Diyas shimmering across India */}
        <instancedMesh ref={diyaRef} args={[undefined, undefined, diyaSpecs.length]}>
          <sphereGeometry args={[0.011, 7, 7]} />
          <meshBasicMaterial />
        </instancedMesh>

        {/* Leaning Coconut Palms along Malabar Coast & Offshore Atolls */}
        <MiniCoconutPalm position={[anchors.keralaPalm1[0], 0.065, anchors.keralaPalm1[1]]} rotY={0.4} />
        <MiniCoconutPalm position={[anchors.keralaPalm2[0], 0.065, anchors.keralaPalm2[1]]} rotY={1.8} lean={0.18} />
        <MiniCoconutPalm position={[anchors.goaPalm[0], 0.065, anchors.goaPalm[1]]} rotY={-0.6} lean={0.24} />
        <MiniCoconutPalm position={[anchors.sriLankaPalm[0], 0.06, anchors.sriLankaPalm[1]]} rotY={2.4} />
        <MiniCoconutPalm position={[anchors.andamanPalm[0], 0.06, anchors.andamanPalm[1]]} rotY={0.9} />
        <MiniCoconutPalm position={[anchors.lakshPalm[0], 0.06, anchors.lakshPalm[1]]} rotY={-1.1} />

        {/* Gently bobbing wooden sailing dhows in the Arabian Sea & Bay of Bengal */}
        <group ref={dhowsRef}>
          <MiniSailDhow position={[-0.96, OCEAN_TOP_Y, 0.42]} rotY={0.65} />
          <MiniSailDhow position={[0.76, OCEAN_TOP_Y, 0.68]} rotY={-0.75} />
        </group>

        {/* Floating warm sky lanterns overhead */}
        <group ref={lanternsRef}>
          <MiniSkyLantern position={[-0.56, 0.66, -0.26]} color="#f59e0b" scale={1.15} />
          <MiniSkyLantern position={[0.58, 0.78, -0.34]} color="#fb923c" scale={1.0} />
          <MiniSkyLantern position={[-0.14, 0.92, -0.18]} color="#facc15" scale={1.2} />
          <MiniSkyLantern position={[0.28, 0.72, 0.24]} color="#f97316" scale={0.95} />
        </group>

        {/* Soft dusk-lit clouds framing the Himalayan crown */}
        <group ref={cloudsRef}>
          <DuskCloud position={[-0.64, 0.84, -0.44]} scale={0.95} />
          <DuskCloud position={[0.66, 0.94, -0.4]} scale={1.05} />
          <DuskCloud position={[-0.08, 1.06, -0.62]} scale={0.82} />
        </group>

        {/* Dancing Uttarayan diamond kites with fluttering ribbon tails */}
        <group ref={kitesRef}>
          {[
            [-0.44, 0.8, 0.14, '#e11d48', '#fde047'],
            [0.46, 0.9, 0.06, '#0d9488', '#fda4af'],
            [0.06, 1.0, 0.32, '#f59e0b', '#fef08a'],
          ].map(([kx, ky, kz, col, tail], i) => (
            <group
              key={i}
              position={[kx as number, ky as number, kz as number]}
              rotation={[0.28, 0.35, Math.PI / 4]}
            >
              <mesh scale={[1, 1.15, 1]}>
                <boxGeometry args={[0.054, 0.054, 0.008]} />
                <meshStandardMaterial color={col as string} emissive={col as string} emissiveIntensity={0.55} />
              </mesh>
              <mesh position={[-0.038, -0.044, -0.004]} rotation={[0, 0, -0.55]}>
                <boxGeometry args={[0.014, 0.075, 0.005]} />
                <meshStandardMaterial color={tail as string} emissive={tail as string} emissiveIntensity={0.4} />
              </mesh>
              <mesh position={[-0.055, -0.095, -0.008]} rotation={[0, 0, -0.22]}>
                <boxGeometry args={[0.01, 0.055, 0.004]} />
                <meshStandardMaterial color={tail as string} emissive={tail as string} emissiveIntensity={0.35} />
              </mesh>
            </group>
          ))}
        </group>

        {/* Richly articulated animated Royal Elephant strolling across the heartland */}
        <group ref={elephantRef} position={[anchors.sanchi[0], 0.068, anchors.sanchi[1] + 0.11]}>
          <mesh position={[0, 0.048, 0]} scale={[0.9, 0.86, 1.2]}>
            <sphereGeometry args={[0.046, 10, 8]} />
            <meshStandardMaterial color={royal.elephantSkin} roughness={0.85} />
          </mesh>
          {/* Head, floppy ears, curved trunk & ivory tusks */}
          <mesh position={[0, 0.062, 0.052]}>
            <sphereGeometry args={[0.032, 8, 8]} />
            <meshStandardMaterial color={royal.elephantLight} roughness={0.82} />
          </mesh>
          <mesh position={[-0.032, 0.062, 0.044]} rotation={[0, 0.4, 0]}>
            <boxGeometry args={[0.012, 0.038, 0.028]} />
            <meshStandardMaterial color={royal.elephantDark} roughness={0.85} />
          </mesh>
          <mesh position={[0.032, 0.062, 0.044]} rotation={[0, -0.4, 0]}>
            <boxGeometry args={[0.012, 0.038, 0.028]} />
            <meshStandardMaterial color={royal.elephantDark} roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.042, 0.082]} rotation={[0.45, 0, 0]}>
            <cylinderGeometry args={[0.008, 0.013, 0.052, 6]} />
            <meshStandardMaterial color={royal.elephantSkin} roughness={0.84} />
          </mesh>
          <mesh position={[-0.015, 0.046, 0.078]} rotation={[0.9, 0, 0.15]}>
            <coneGeometry args={[0.005, 0.028, 6]} />
            <meshStandardMaterial color="#fff8eb" roughness={0.35} />
          </mesh>
          <mesh position={[0.015, 0.046, 0.078]} rotation={[0.9, 0, -0.15]}>
            <coneGeometry args={[0.005, 0.028, 6]} />
            <meshStandardMaterial color="#fff8eb" roughness={0.35} />
          </mesh>
          {/* Crimson silk caparison & gleaming gold howdah */}
          <mesh position={[0, 0.082, 0]}>
            <boxGeometry args={[0.052, 0.038, 0.062]} />
            <meshStandardMaterial color={royal.crimsonSilk} roughness={0.48} />
          </mesh>
          <mesh position={[0, 0.112, 0]}>
            <sphereGeometry args={[0.02, 8, 8]} />
            <meshStandardMaterial color={royal.goldBright} metalness={0.9} roughness={0.16} />
          </mesh>
        </group>
      </group>
    </>
  )
}
