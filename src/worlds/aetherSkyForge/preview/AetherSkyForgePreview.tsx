import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  LatheGeometry,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  type Group,
  type Mesh,
} from 'three'
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion'
import { skyPalette } from '../palette'
import { skyForgePreviewState } from './skyForgePreviewState'

const SKY_VERT = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SKY_FRAG = `
  uniform float uDusk;
  varying vec3 vDir;
  void main() {
    float y = clamp(vDir.y, -0.35, 1.0);
    // Crisp high-altitude cerulean sky with warm amber-peach horizon -> velvety indigo-coral dusk on hover
    vec3 lowerDay = vec3(0.98, 0.85, 0.66);
    vec3 horizonDay = vec3(0.76, 0.91, 1.0);
    vec3 midDay = vec3(0.24, 0.62, 0.94);
    vec3 zenithDay = vec3(0.06, 0.30, 0.66);

    vec3 lowerDusk = vec3(0.96, 0.54, 0.32);
    vec3 horizonDusk = vec3(0.84, 0.38, 0.48);
    vec3 midDusk = vec3(0.22, 0.16, 0.42);
    vec3 zenithDusk = vec3(0.05, 0.07, 0.22);

    vec3 lower = mix(lowerDay, lowerDusk, uDusk);
    vec3 horizon = mix(horizonDay, horizonDusk, uDusk);
    vec3 mid = mix(midDay, midDusk, uDusk);
    vec3 zenith = mix(zenithDay, zenithDusk, uDusk);

    vec3 col = mix(lower, horizon, smoothstep(-0.26, 0.04, y));
    col = mix(col, mid, smoothstep(0.04, 0.34, y));
    col = mix(col, zenith, smoothstep(0.34, 0.9, y));

    // Sculpted luminous sun orb & warm golden halo tucked cleanly off the Astral Clocktower
    vec3 sunDir = normalize(vec3(0.46, mix(0.38, 0.20, uDusk), -0.84));
    float s = max(dot(normalize(vDir), sunDir), 0.0);
    vec3 sunWarm = mix(vec3(1.0, 0.84, 0.56), vec3(1.0, 0.56, 0.28), uDusk);
    col += sunWarm * pow(s, 5.5) * 0.18;
    col += mix(vec3(1.0, 0.91, 0.70), vec3(1.0, 0.72, 0.42), uDusk) * pow(s, 28.0) * 0.30;
    col += vec3(1.0, 0.97, 0.88) * pow(s, 180.0) * 0.56;

    // Subtle soft atmospheric band across the horizon
    float band = exp(-pow((y - 0.12) / 0.1, 2.0)) * (0.55 + 0.45 * sin(vDir.x * 5.0));
    col += mix(vec3(0.58, 0.82, 1.0), vec3(1.0, 0.55, 0.45), uDusk) * band * 0.12;

    gl_FragColor = vec4(col, 1.0);
  }
`

const AETHER_ARC_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const AETHER_ARC_FRAG = `
  uniform float uTime;
  uniform float uDusk;
  varying vec2 vUv;
  void main() {
    // Shimmering cyan-gold-violet astral arc echoing aurora / rainbow magic
    float across = sin(vUv.x * 3.14159265);
    float ribbon = exp(-pow((vUv.y - 0.5) / 0.28, 2.0));
    float pulse = 0.78 + 0.22 * sin(vUv.x * 16.0 - uTime * 1.4);
    float shimmer = 0.82 + 0.18 * sin(vUv.x * 34.0 + uTime * 2.1);

    vec3 c1 = vec3(0.32, 0.88, 1.0);
    vec3 c2 = vec3(1.0, 0.84, 0.45);
    vec3 c3 = vec3(0.76, 0.54, 1.0);
    vec3 col = mix(c1, c2, smoothstep(0.15, 0.55, vUv.x));
    col = mix(col, c3, smoothstep(0.55, 0.92, vUv.x));

    float alpha = across * across * ribbon * pulse * shimmer * mix(0.46, 0.68, uDusk);
    gl_FragColor = vec4(col * 1.15, clamp(alpha, 0.0, 0.72));
  }
`

const WATERFALL_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const WATERFALL_FRAG = `
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    float flow = sin(vUv.y * 28.0 + uTime * 4.5) * 0.5 + 0.5;
    float streak = sin(vUv.x * 24.0 + flow * 2.2) * 0.5 + 0.5;
    float edge = sin(vUv.x * 3.14159265);
    float fade = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
    vec3 col = mix(vec3(0.24, 0.76, 0.98), vec3(0.92, 0.99, 1.0), streak * 0.75 + flow * 0.25);
    float alpha = edge * fade * (0.52 + 0.34 * flow);
    gl_FragColor = vec4(col, alpha);
  }
`

const CLOUD_SEA_VERT = `
  varying vec2 vLocal;
  void main() {
    vLocal = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const CLOUD_SEA_FRAG = `
  uniform float uTime;
  uniform float uDusk;
  varying vec2 vLocal;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec2 uv = vLocal * 2.1;
    float n1 = noise(uv + vec2(uTime * 0.06, -uTime * 0.04));
    float n2 = noise(uv * 2.2 - vec2(uTime * 0.08, uTime * 0.05));
    float wisp = n1 * 0.62 + n2 * 0.38;
    float r = length(vLocal) / 1.44;

    vec3 deepDay = vec3(0.58, 0.74, 0.92);
    vec3 mistDay = vec3(0.95, 0.97, 1.0);
    vec3 goldDay = vec3(1.0, 0.85, 0.62);

    vec3 deepDusk = vec3(0.32, 0.25, 0.5);
    vec3 mistDusk = vec3(0.88, 0.64, 0.72);
    vec3 goldDusk = vec3(1.0, 0.64, 0.42);

    vec3 deep = mix(deepDay, deepDusk, uDusk);
    vec3 mist = mix(mistDay, mistDusk, uDusk);
    vec3 gold = mix(goldDay, goldDusk, uDusk);

    vec3 col = mix(deep, mist, smoothstep(0.28, 0.78, wisp));
    float sunGlow = smoothstep(0.25, 0.98, 1.0 - r) * smoothstep(0.42, 0.9, wisp);
    col = mix(col, gold, sunGlow * 0.34);
    col *= 1.0 - smoothstep(0.84, 1.04, r) * 0.28;

    gl_FragColor = vec4(col, 1.0);
  }
`

const MOTE_VERT = `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uRise;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vColor = aColor;
    vec3 p = position;
    if (uRise > 0.0) {
      float c = fract(aPhase + uTime * uRise);
      p.y = -0.35 + c * 1.55;
      p.x += sin(uTime * 0.75 + aPhase * 19.0) * 0.05;
      p.z += cos(uTime * 0.65 + aPhase * 13.0) * 0.05;
      vAlpha = sin(c * 3.14159265) * 0.9;
    } else {
      vAlpha = 0.4 + 0.6 * pow(0.5 + 0.5 * sin(uTime * 1.6 + aPhase * 21.0), 2.0);
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = clamp(aSize * (4.3 / max(1.0, -mv.z)), 1.2, 5.4);
    gl_Position = projectionMatrix * mv;
  }
`

const MOTE_FRAG = `
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float r = length(gl_PointCoord - vec2(0.5)) * 2.0;
    if (r >= 0.99) discard;
    float glow = exp(-r * r * 5.2);
    gl_FragColor = vec4(vColor, clamp(glow * vAlpha * uOpacity, 0.0, 1.0));
  }
`

function hash01(seed: number): number {
  const n = Math.sin(seed * 127.1 + 311.7) * 43758.5453123
  return n - Math.floor(n)
}

/** High-resolution ornate Roman-numeral astral clock face painted to CanvasTexture */
function createClockFaceTexture(): CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const cx = size / 2
  const cy = size / 2
  const rad = size * 0.47

  // Warm illuminated ivory-amber radial dial
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad)
  grad.addColorStop(0, '#fffbef')
  grad.addColorStop(0.62, '#ffe9b0')
  grad.addColorStop(0.92, '#e6b85c')
  grad.addColorStop(1, '#9e6b22')
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(cx, cy, rad, 0, Math.PI * 2)
  ctx.fill()

  // Ornate concentric filigree rings
  ctx.strokeStyle = '#5c3c14'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.arc(cx, cy, rad * 0.94, 0, Math.PI * 2)
  ctx.stroke()

  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.arc(cx, cy, rad * 0.68, 0, Math.PI * 2)
  ctx.stroke()

  // Inner compass starburst
  ctx.fillStyle = '#a66d20'
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * rad * 0.42, cy + Math.sin(a) * rad * 0.42)
    ctx.lineTo(cx + Math.cos(a + 0.16) * rad * 0.12, cy + Math.sin(a + 0.16) * rad * 0.12)
    ctx.lineTo(cx + Math.cos(a - 0.16) * rad * 0.12, cy + Math.sin(a - 0.16) * rad * 0.12)
    ctx.closePath()
    ctx.fill()
  }

  // Roman numerals
  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
  ctx.fillStyle = '#2d1c08'
  ctx.font = 'bold 20px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2
    const rx = cx + Math.cos(a) * rad * 0.8
    const ry = cy + Math.sin(a) * rad * 0.8
    ctx.fillText(numerals[i], rx, ry)
  }

  // Crisp minute ticks
  ctx.strokeStyle = '#3d280f'
  ctx.lineWidth = 1.6
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * rad * 0.9, cy + Math.sin(a) * rad * 0.9)
    ctx.lineTo(cx + Math.cos(a) * rad * 0.94, cy + Math.sin(a) * rad * 0.94)
    ctx.stroke()
  }

  // Center jewel boss
  ctx.fillStyle = '#2b1b0a'
  ctx.beginPath()
  ctx.arc(cx, cy, 10, 0, Math.PI * 2)
  ctx.fill()

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/** Carved warm limestone ashlar masonry with gothic mortar joints */
function createMasonryTexture(): CanvasTexture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ddd0b8'
  ctx.fillRect(0, 0, size, size)
  const rows = 8
  const rh = size / rows
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : 16
    for (let c = -1; c < 5; c++) {
      const x = c * 32 + offset
      const y = r * rh
      const shade = 205 + Math.floor(hash01(r * 13 + c * 7) * 32)
      ctx.fillStyle = `rgb(${shade}, ${shade - 13}, ${shade - 32})`
      ctx.fillRect(x + 1, y + 1, 30, rh - 2)
    }
  }
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/** Gothic leaded stained-glass lancet window glowing warm gold, teal & rose */
function createStainedGlassTexture(): CanvasTexture {
  const w = 64
  const h = 128
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#5eead4')
  g.addColorStop(0.32, '#fde68a')
  g.addColorStop(0.7, '#f59e0b')
  g.addColorStop(1, '#fb7185')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  // Dark wrought-iron gothic tracery & rose circle
  ctx.strokeStyle = '#1f2432'
  ctx.lineWidth = 4
  ctx.strokeRect(2, 2, w - 4, h - 4)
  ctx.beginPath()
  ctx.moveTo(w / 2, 0)
  ctx.lineTo(w / 2, h)
  ctx.moveTo(0, h * 0.36)
  ctx.lineTo(w, h * 0.36)
  ctx.moveTo(0, h * 0.68)
  ctx.lineTo(w, h * 0.68)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(w / 2, h * 0.2, 13, 0, Math.PI * 2)
  ctx.stroke()
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/** Weathered terracotta-rust industrial Foundry brick with riveted iron bands */
function createBrickFoundryTexture(): CanvasTexture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#5c2c22'
  ctx.fillRect(0, 0, size, size)
  const rows = 10
  const rh = size / rows
  for (let r = 0; r < rows; r++) {
    const off = r % 2 === 0 ? 0 : 10
    for (let c = -1; c < 8; c++) {
      const shade = hash01(r * 19 + c * 11)
      ctx.fillStyle = shade > 0.5 ? '#a8513b' : '#8f412e'
      ctx.fillRect(c * 20 + off + 1, r * rh + 1, 18, rh - 2)
    }
  }
  ctx.fillStyle = '#3d332e'
  ctx.fillRect(0, 38, size, 6)
  ctx.fillRect(0, 88, size, 6)
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/** Ribbed patinated teal-copper verdigris roof texture */
function createVerdigrisTexture(): CanvasTexture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 0, size)
  g.addColorStop(0, '#59b5a6')
  g.addColorStop(0.5, '#3b8c80')
  g.addColorStop(1, '#265c58')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 10; i++) {
    const x = i * 13
    ctx.fillStyle = 'rgba(180,245,235,0.22)'
    ctx.fillRect(x, 0, 2.5, size)
    ctx.fillStyle = 'rgba(18,48,46,0.28)'
    ctx.fillRect(x + 2.5, 0, 2, size)
  }
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function createMiniEnvelope(): LatheGeometry {
  const pts: Vector2[] = []
  const steps = 16
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const z = (t - 0.5) * 0.42
    const r = Math.max(0.008, Math.sin(Math.pow(t, 0.88) * Math.PI) * 0.105)
    pts.push(new Vector2(r, z))
  }
  const geo = new LatheGeometry(pts, 16)
  geo.rotateX(Math.PI / 2)
  return geo
}

function MiniSky() {
  const skyMatRef = useRef<ShaderMaterial>(null)
  const arcMatRef = useRef<ShaderMaterial>(null)
  const starMatRef = useRef<ShaderMaterial>(null)
  const moteMatRef = useRef<ShaderMaterial>(null)
  const reducedMotion = usePrefersReducedMotion()

  const { skyGeo, skyMat, arcGeo, arcMat, starGeo, starMat, moteGeo, moteMat } = useMemo(() => {
    const sg = new SphereGeometry(1.59, 36, 24, 0, Math.PI * 2, 0, 2.25)
    const sm = new ShaderMaterial({
      uniforms: { uDusk: { value: 0 } },
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: BackSide,
      depthWrite: false,
    })

    // Sweeping luminous astrolabe halo ribbon arcing behind the clocktower
    const ag = new BufferGeometry()
    const segs = 44
    const pos = new Float32Array((segs + 1) * 2 * 3)
    const uvs = new Float32Array((segs + 1) * 2 * 2)
    const idx: number[] = []
    for (let i = 0; i <= segs; i++) {
      const u = i / segs
      const ang = Math.PI * 0.08 + u * Math.PI * 0.84
      const rx = Math.cos(ang) * 1.18
      const ry = Math.sin(ang) * 0.92 + 0.04
      const rz = -0.52 - Math.sin(ang) * 0.16
      const w = 0.12 + 0.05 * Math.sin(ang)
      pos[i * 6] = rx
      pos[i * 6 + 1] = ry + w * 0.5
      pos[i * 6 + 2] = rz
      pos[i * 6 + 3] = rx
      pos[i * 6 + 4] = ry - w * 0.5
      pos[i * 6 + 5] = rz
      uvs[i * 4] = u
      uvs[i * 4 + 1] = 1
      uvs[i * 4 + 2] = u
      uvs[i * 4 + 3] = 0
      if (i < segs) {
        const a = i * 2
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
    }
    ag.setAttribute('position', new BufferAttribute(pos, 3))
    ag.setAttribute('uv', new BufferAttribute(uvs, 2))
    ag.setIndex(idx)
    const am = new ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uDusk: { value: 0 } },
      vertexShader: AETHER_ARC_VERT,
      fragmentShader: AETHER_ARC_FRAG,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    })

    // Twinkling high stars
    const starCount = 86
    const stPos = new Float32Array(starCount * 3)
    const stSize = new Float32Array(starCount)
    const stPhase = new Float32Array(starCount)
    const stCol = new Float32Array(starCount * 3)
    for (let i = 0; i < starCount; i++) {
      const az = hash01(i * 4.7 + 1) * Math.PI * 2
      const el = 0.25 + hash01(i * 7.3 + 2) * 0.72
      const r = 1.38 + hash01(i * 3.1 + 3) * 0.08
      const phi = Math.acos(el)
      stPos[i * 3] = r * Math.sin(phi) * Math.cos(az)
      stPos[i * 3 + 1] = r * Math.cos(phi) + 0.08
      stPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(az)
      stSize[i] = 1.1 + hash01(i * 9.1 + 4) * 1.4
      stPhase[i] = hash01(i * 5.9 + 5)
      const cyan = i % 4 === 0
      stCol[i * 3] = cyan ? 0.72 : 1.0
      stCol[i * 3 + 1] = cyan ? 0.94 : 0.94
      stCol[i * 3 + 2] = 1.0
    }
    const stG = new BufferGeometry()
    stG.setAttribute('position', new BufferAttribute(stPos, 3))
    stG.setAttribute('aSize', new BufferAttribute(stSize, 1))
    stG.setAttribute('aPhase', new BufferAttribute(stPhase, 1))
    stG.setAttribute('aColor', new BufferAttribute(stCol, 3))
    const stM = new ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uRise: { value: 0 }, uOpacity: { value: 0 } },
      vertexShader: MOTE_VERT,
      fragmentShader: MOTE_FRAG,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    })

    // Rising golden & cyan aether dust motes
    const moteCount = 48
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
      mSize[i] = 1.3 + hash01(i * 8.1 + 7) * 1.4
      mPhase[i] = hash01(i * 13.3 + 2)
      const isCyan = i % 3 === 0
      mCol[i * 3] = isCyan ? 0.42 : 1.0
      mCol[i * 3 + 1] = isCyan ? 0.9 : 0.84
      mCol[i * 3 + 2] = isCyan ? 1.0 : 0.42
    }
    const mG = new BufferGeometry()
    mG.setAttribute('position', new BufferAttribute(mPos, 3))
    mG.setAttribute('aSize', new BufferAttribute(mSize, 1))
    mG.setAttribute('aPhase', new BufferAttribute(mPhase, 1))
    mG.setAttribute('aColor', new BufferAttribute(mCol, 3))
    const mM = new ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uRise: { value: 0.06 }, uOpacity: { value: 0.55 } },
      vertexShader: MOTE_VERT,
      fragmentShader: MOTE_FRAG,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    })

    return {
      skyGeo: sg,
      skyMat: sm,
      arcGeo: ag,
      arcMat: am,
      starGeo: stG,
      starMat: stM,
      moteGeo: mG,
      moteMat: mM,
    }
  }, [])

  useEffect(
    () => () => {
      skyGeo.dispose()
      skyMat.dispose()
      arcGeo.dispose()
      arcMat.dispose()
      starGeo.dispose()
      starMat.dispose()
      moteGeo.dispose()
      moteMat.dispose()
    },
    [skyGeo, skyMat, arcGeo, arcMat, starGeo, starMat, moteGeo, moteMat],
  )

  useFrame(({ clock }, delta) => {
    const target = skyForgePreviewState.hovered ? 1 : 0
    if (skyMatRef.current) {
      skyMatRef.current.uniforms.uDusk.value += (target - skyMatRef.current.uniforms.uDusk.value) * Math.min(1, delta * 3.8)
    }
    if (arcMatRef.current) {
      arcMatRef.current.uniforms.uDusk.value += (target - arcMatRef.current.uniforms.uDusk.value) * Math.min(1, delta * 3.8)
      if (!reducedMotion) arcMatRef.current.uniforms.uTime.value = clock.elapsedTime
    }
    if (!reducedMotion) {
      if (starMatRef.current) {
        starMatRef.current.uniforms.uTime.value = clock.elapsedTime
        const duskVal = skyMatRef.current ? skyMatRef.current.uniforms.uDusk.value : 0
        starMatRef.current.uniforms.uOpacity.value = Math.max(0, Math.min(1, duskVal * 1.15))
      }
      if (moteMatRef.current) moteMatRef.current.uniforms.uTime.value = clock.elapsedTime
    }
  })

  return (
    <group>
      <mesh geometry={skyGeo} position={[0, 0.08, 0]} renderOrder={-5}>
        <primitive object={skyMat} ref={skyMatRef} attach="material" />
      </mesh>
      <mesh geometry={arcGeo} renderOrder={-1}>
        <primitive object={arcMat} ref={arcMatRef} attach="material" />
      </mesh>
      <points geometry={starGeo} renderOrder={2}>
        <primitive object={starMat} ref={starMatRef} attach="material" />
      </points>
      <points geometry={moteGeo} renderOrder={5}>
        <primitive object={moteMat} ref={moteMatRef} attach="material" />
      </points>
    </group>
  )
}

function MiniCypress({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.025, 0]}>
        <cylinderGeometry args={[0.008, 0.011, 0.05, 6]} />
        <meshStandardMaterial color="#593c28" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.072, 0]}>
        <coneGeometry args={[0.032, 0.085, 7]} />
        <meshStandardMaterial color="#2a6b4f" roughness={0.82} flatShading />
      </mesh>
      <mesh position={[0, 0.105, 0]}>
        <coneGeometry args={[0.022, 0.06, 7]} />
        <meshStandardMaterial color="#3c8a64" roughness={0.8} flatShading />
      </mesh>
    </group>
  )
}

function ToothedGear({
  radius,
  tube,
  teeth = 10,
  color,
  spokeColor,
}: {
  radius: number
  tube: number
  teeth?: number
  color: string
  spokeColor: string
}) {
  return (
    <group>
      <mesh>
        <torusGeometry args={[radius, tube, 6, 18]} />
        <meshStandardMaterial color={color} metalness={0.88} roughness={0.22} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[radius * 0.24, radius * 0.24, tube * 2.1, 8]} />
        <meshStandardMaterial color={spokeColor} metalness={0.9} roughness={0.2} />
      </mesh>
      {[0, Math.PI / 3, (2 * Math.PI) / 3].map((rz, k) => (
        <mesh key={k} rotation={[0, 0, rz]}>
          <boxGeometry args={[radius * 1.9, tube * 1.05, tube * 0.9]} />
          <meshStandardMaterial color={spokeColor} metalness={0.85} roughness={0.25} />
        </mesh>
      ))}
      {Array.from({ length: teeth }).map((_, i) => {
        const a = (i / teeth) * Math.PI * 2
        return (
          <mesh
            key={`t-${i}`}
            position={[Math.cos(a) * (radius + tube * 1.1), Math.sin(a) * (radius + tube * 1.1), 0]}
            rotation={[0, 0, a]}
          >
            <boxGeometry args={[tube * 1.5, tube * 1.05, tube * 1.3]} />
            <meshStandardMaterial color={color} metalness={0.9} roughness={0.2} />
          </mesh>
        )
      })}
    </group>
  )
}

function HangingChain({ from, to, links = 6 }: { from: [number, number, number]; to: [number, number, number]; links?: number }) {
  return (
    <group>
      {Array.from({ length: links }).map((_, i) => {
        const u = (i + 0.5) / links
        const sag = Math.sin(u * Math.PI) * 0.08
        return (
          <mesh
            key={i}
            position={[
              from[0] + (to[0] - from[0]) * u,
              from[1] + (to[1] - from[1]) * u - sag,
              from[2] + (to[2] - from[2]) * u,
            ]}
          >
            <torusGeometry args={[0.015, 0.0045, 5, 8]} />
            <meshStandardMaterial color={skyPalette.brassDark} metalness={0.88} roughness={0.26} />
          </mesh>
        )
      })}
    </group>
  )
}

const CLOUD_PUFFS: Array<[number, number, number, number, number, number]> = [
  [-0.86, -0.34, -0.18, 0.34, 0.14, 0.28],
  [-0.58, -0.29, -0.34, 0.28, 0.13, 0.24],
  [-0.22, -0.36, -0.48, 0.38, 0.15, 0.3],
  [0.18, -0.35, -0.46, 0.36, 0.14, 0.28],
  [0.58, -0.32, -0.32, 0.32, 0.13, 0.26],
  [0.86, -0.35, -0.08, 0.3, 0.12, 0.24],
  [-0.64, -0.38, 0.32, 0.3, 0.12, 0.24],
  [-0.2, -0.4, 0.48, 0.34, 0.11, 0.25],
  [0.24, -0.39, 0.44, 0.32, 0.11, 0.25],
  [0.68, -0.37, 0.26, 0.28, 0.11, 0.22],
]

const LANTERN_SEEDS: Array<[number, number, number, string, number]> = [
  [-0.58, 0.46, 0.4, '#ffd27a', 0.2],
  [0.32, 0.62, 0.38, '#ffad66', 1.4],
  [0.68, 0.36, 0.24, '#ffe099', 2.6],
  [-0.28, 0.72, -0.3, '#ff9980', 3.7],
  [0.22, 0.78, -0.26, '#ffd878', 4.9],
  [-0.76, 0.28, -0.14, '#7ce8ff', 5.4],
]

/** Collector museum snow-globe miniature for Aether Sky-Forge */
export function AetherSkyForgePreview() {
  const shipRef = useRef<Group>(null)
  const propRef = useRef<Group>(null)
  const hourHandRef = useRef<Mesh>(null)
  const minHandRef = useRef<Mesh>(null)
  const orreryOuterRef = useRef<Mesh>(null)
  const orreryInnerRef = useRef<Mesh>(null)
  const gearLeftRef = useRef<Group>(null)
  const gearRightRef = useRef<Group>(null)
  const steamRef = useRef<Group>(null)
  const lanternsRef = useRef<Group>(null)
  const waterfallMatRef = useRef<ShaderMaterial>(null)
  const cloudSeaMatRef = useRef<ShaderMaterial>(null)
  const reducedMotion = usePrefersReducedMotion()

  const duskRef = useRef(0)

  const envelopeGeo = useMemo(() => createMiniEnvelope(), [])
  const clockTex = useMemo(() => createClockFaceTexture(), [])
  const masonryTex = useMemo(() => createMasonryTexture(), [])
  const glassTex = useMemo(() => createStainedGlassTexture(), [])
  const brickTex = useMemo(() => createBrickFoundryTexture(), [])
  const verdigrisTex = useMemo(() => createVerdigrisTexture(), [])
  const cloudSeaMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uDusk: { value: 0 } },
        vertexShader: CLOUD_SEA_VERT,
        fragmentShader: CLOUD_SEA_FRAG,
      }),
    [],
  )
  const waterfallMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: WATERFALL_VERT,
        fragmentShader: WATERFALL_FRAG,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        blending: AdditiveBlending,
      }),
    [],
  )

  useEffect(
    () => () => {
      envelopeGeo.dispose()
      clockTex.dispose()
      masonryTex.dispose()
      glassTex.dispose()
      brickTex.dispose()
      verdigrisTex.dispose()
      cloudSeaMat.dispose()
      waterfallMat.dispose()
    },
    [envelopeGeo, clockTex, masonryTex, glassTex, brickTex, verdigrisTex, cloudSeaMat, waterfallMat],
  )

  useFrame(({ clock }, delta) => {
    const targetDusk = skyForgePreviewState.hovered ? 1 : 0
    duskRef.current += (targetDusk - duskRef.current) * Math.min(1, delta * 3.8)
    const t = reducedMotion ? 0 : clock.elapsedTime
    if (cloudSeaMatRef.current) {
      cloudSeaMatRef.current.uniforms.uDusk.value = duskRef.current
      cloudSeaMatRef.current.uniforms.uTime.value = t
    }
    if (waterfallMatRef.current) waterfallMatRef.current.uniforms.uTime.value = t
    if (hourHandRef.current) hourHandRef.current.rotation.z = -t * 0.25 - 0.8
    if (minHandRef.current) minHandRef.current.rotation.z = -t * 1.45 - 0.2
    if (shipRef.current) {
      const a = t * 0.4 + 0.62
      shipRef.current.position.set(
        Math.cos(a) * 0.78,
        0.52 + Math.sin(t * 1.35) * 0.04,
        Math.sin(a) * 0.56,
      )
      shipRef.current.rotation.y = -a + Math.PI
      shipRef.current.rotation.z = Math.sin(t * 1.1) * 0.045
    }
    if (propRef.current) propRef.current.rotation.z = t * 9.5
    if (orreryOuterRef.current) orreryOuterRef.current.rotation.y = t * 0.78
    if (orreryInnerRef.current) {
      orreryInnerRef.current.rotation.x = t * 0.98
      orreryInnerRef.current.rotation.z = t * 0.44
    }
    if (gearLeftRef.current) gearLeftRef.current.rotation.z = t * 0.68
    if (gearRightRef.current) gearRightRef.current.rotation.z = -t * 0.54
    if (steamRef.current) {
      steamRef.current.children.forEach((p, idx) => {
        const phase = (t * 0.45 + idx * 0.25) % 1
        p.position.y = 0.08 + phase * 0.28
        p.position.x = (idx % 2 === 0 ? -0.025 : 0.025) + Math.sin(t * 1.8 + idx) * 0.025
        p.scale.setScalar(0.65 + phase * 1.0)
      })
    }
    if (lanternsRef.current) {
      lanternsRef.current.children.forEach((l, idx) => {
        const seed = LANTERN_SEEDS[idx]
        l.position.y = seed[1] + Math.sin(t * 0.9 + seed[4]) * 0.05
        l.scale.setScalar(1 + duskRef.current * 0.3)
      })
    }
  })

  return (
    <>
      <MiniSky />
      {/* Warm golden interior glow lighting the citadel, castle wings & brass */}
      <pointLight position={[0, 0.48, 0.45]} color="#ffd89c" intensity={2.1} distance={3.8} decay={2} />
      <pointLight position={[-0.75, 0.18, 0.25]} color="#ffa664" intensity={1.0} distance={2.4} decay={2} />
      <pointLight position={[0.75, 0.36, 0.2]} color="#94e6ff" intensity={1.0} distance={2.4} decay={2} />

      <group position={[0, -0.2, 0]} scale={1.04}>
        {/* Animated swirling celestial cloud-sea shader floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.35, 0]}>
          <circleGeometry args={[1.44, 52]} />
          <primitive object={cloudSeaMat} ref={cloudSeaMatRef} attach="material" />
        </mesh>

        {/* Soft layered backlit cumulus cloud rim */}
        {CLOUD_PUFFS.map(([x, y, z, sx, sy, sz], i) => (
          <mesh key={`cl-${i}`} position={[x, y + 0.14, z]} scale={[sx, sy, sz]}>
            <sphereGeometry args={[1, 14, 10]} />
            <meshStandardMaterial
              color={i % 2 === 0 ? '#fffaf2' : '#e6f0fb'}
              emissive={i % 3 === 0 ? '#ffd8a8' : '#b8d4f0'}
              emissiveIntensity={0.22}
              roughness={0.94}
            />
          </mesh>
        ))}

        {/* Sweeping arched stone aqueduct viaduct uniting the floating archipelago */}
        <group position={[0, 0.02, -0.24]}>
          {Array.from({ length: 11 }).map((_, i) => {
            const ang = Math.PI + (i / 10) * Math.PI
            const r = 0.78
            const px = Math.cos(ang) * r
            const pz = Math.sin(ang) * r * 0.44
            return (
              <group key={`via-${i}`} position={[px, 0, pz]} rotation={[0, -ang + Math.PI / 2, 0]}>
                <mesh position={[0, 0.068, 0]}>
                  <boxGeometry args={[0.19, 0.042, 0.095]} />
                  <meshStandardMaterial map={masonryTex} roughness={0.8} />
                </mesh>
                <mesh position={[0, -0.06, 0]}>
                  <boxGeometry args={[0.052, 0.24, 0.072]} />
                  <meshStandardMaterial color="#877b6d" roughness={0.9} />
                </mesh>
              </group>
            )
          })}
        </group>

        {/* Hanging brass anchor chains linking outer islets to the central citadel */}
        <HangingChain from={[-0.36, -0.1, 0.06]} to={[-0.7, -0.14, 0.1]} links={6} />
        <HangingChain from={[0.36, -0.1, -0.02]} to={[0.68, -0.12, -0.04]} links={6} />

        {/* Back-Left Iconic Great Hall Gothic Castle Wing (echoing real Sky-Forge castle!) */}
        <group position={[-0.58, 0.12, -0.44]} rotation={[0, 0.36, 0]}>
          <mesh position={[0, -0.1, 0]}>
            <coneGeometry args={[0.2, 0.22, 7]} />
            <meshStandardMaterial color="#59534f" roughness={0.92} flatShading />
          </mesh>
          <mesh position={[0, 0.015, 0]}>
            <cylinderGeometry args={[0.21, 0.19, 0.04, 10]} />
            <meshStandardMaterial color="#3c7350" roughness={0.86} />
          </mesh>
          <mesh position={[0, 0.11, 0]}>
            <boxGeometry args={[0.24, 0.16, 0.15]} />
            <meshStandardMaterial map={masonryTex} roughness={0.78} />
          </mesh>
          {/* Glowing stained-glass clerestory windows */}
          {[-0.068, 0, 0.068].map((wx, idx) => (
            <mesh key={`ghw-${idx}`} position={[wx, 0.11, 0.077]}>
              <planeGeometry args={[0.04, 0.09]} />
              <meshStandardMaterial map={glassTex} emissive="#ffbe5c" emissiveMap={glassTex} emissiveIntensity={1.15} />
            </mesh>
          ))}
          {/* Steeply pitched verdigris roof + slender ridge turret */}
          <mesh position={[0, 0.23, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[0.175, 0.11, 4]} />
            <meshStandardMaterial map={verdigrisTex} roughness={0.38} metalness={0.48} />
          </mesh>
          <mesh position={[-0.08, 0.28, -0.02]}>
            <cylinderGeometry args={[0.022, 0.028, 0.14, 7]} />
            <meshStandardMaterial map={masonryTex} roughness={0.8} />
          </mesh>
          <mesh position={[-0.08, 0.39, -0.02]}>
            <coneGeometry args={[0.032, 0.09, 7]} />
            <meshStandardMaterial map={verdigrisTex} roughness={0.36} metalness={0.5} />
          </mesh>
        </group>

        {/* Back-Right Emerald Quidditch Pitch Ring with 3 Golden Goal Hoops */}
        <group position={[0.58, 0.1, -0.46]} rotation={[0, -0.28, 0]}>
          <mesh position={[0, -0.09, 0]}>
            <coneGeometry args={[0.19, 0.2, 8]} />
            <meshStandardMaterial color="#59534f" roughness={0.92} flatShading />
          </mesh>
          <mesh position={[0, 0.015, 0]} scale={[1.18, 1, 0.85]}>
            <cylinderGeometry args={[0.19, 0.175, 0.035, 16]} />
            <meshStandardMaterial color="#2f7a48" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.15, 0.82, 1]}>
            <torusGeometry args={[0.185, 0.018, 6, 18]} />
            <meshStandardMaterial color="#c9b48a" roughness={0.76} />
          </mesh>
          {/* Three gleaming golden goal hoops */}
          {[-0.042, 0, 0.042].map((hx, idx) => (
            <group key={`qh-${idx}`} position={[0.135, 0.035, hx]}>
              <mesh position={[0, 0.06, 0]}>
                <cylinderGeometry args={[0.004, 0.005, 0.12 + (idx === 1 ? 0.03 : 0), 5]} />
                <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} />
              </mesh>
              <mesh position={[0, 0.135 + (idx === 1 ? 0.03 : 0), 0]} rotation={[0, Math.PI / 2, 0]}>
                <torusGeometry args={[0.02, 0.005, 5, 12]} />
                <meshStandardMaterial color={skyPalette.brassBright} emissive="#ffd166" emissiveIntensity={0.6} metalness={0.94} />
              </mesh>
            </group>
          ))}
        </group>

        {/* Delicate floating Owlery Spire pinnacle */}
        <group position={[0.84, 0.32, -0.42]}>
          <mesh position={[0, -0.1, 0]}>
            <coneGeometry args={[0.068, 0.18, 6]} />
            <meshStandardMaterial color="#59534f" roughness={0.92} flatShading />
          </mesh>
          <mesh position={[0, 0.075, 0]}>
            <cylinderGeometry args={[0.046, 0.056, 0.18, 8]} />
            <meshStandardMaterial map={masonryTex} roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.21, 0]}>
            <coneGeometry args={[0.058, 0.11, 8]} />
            <meshStandardMaterial map={verdigrisTex} roughness={0.36} metalness={0.5} />
          </mesh>
        </group>

        {/* Central Floating Citadel Crag + Aether Waterfall + Hanging Chains */}
        <group position={[0, 0.02, 0]}>
          {/* Multi-faceted craggy rock underside */}
          <mesh position={[0, -0.19, 0]}>
            <coneGeometry args={[0.47, 0.44, 10]} />
            <meshStandardMaterial color="#5c5652" roughness={0.92} flatShading />
          </mesh>
          <mesh position={[-0.22, -0.14, 0.14]} rotation={[0.18, 0.4, 0.2]}>
            <coneGeometry args={[0.2, 0.3, 6]} />
            <meshStandardMaterial color="#4e4946" roughness={0.94} flatShading />
          </mesh>
          <mesh position={[0.2, -0.16, -0.12]} rotation={[-0.12, -0.5, -0.16]}>
            <coneGeometry args={[0.22, 0.32, 7]} />
            <meshStandardMaterial color="#67605a" roughness={0.92} flatShading />
          </mesh>
          {/* Floating levitation crystal core */}
          <mesh position={[0, -0.4, 0]}>
            <octahedronGeometry args={[0.088, 0]} />
            <meshStandardMaterial color="#b0f3ff" emissive="#38bdf8" emissiveIntensity={2.0} />
          </mesh>
          {/* Cascading luminous cyan aether waterfall pouring off front-left lip + splash halo */}
          <mesh position={[-0.14, -0.18, 0.44]} rotation={[0.1, -0.22, 0]}>
            <planeGeometry args={[0.13, 0.44]} />
            <primitive object={waterfallMat} ref={waterfallMatRef} attach="material" />
          </mesh>
          <mesh position={[-0.16, -0.35, 0.48]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.04, 0.14, 20]} />
            <meshBasicMaterial color="#90f0ff" transparent opacity={0.55} blending={AdditiveBlending} depthWrite={false} />
          </mesh>
          {/* Emerald mossy rim & terraced cobblestone plaza */}
          <mesh position={[0, 0.015, 0]}>
            <cylinderGeometry args={[0.48, 0.44, 0.085, 18]} />
            <meshStandardMaterial map={masonryTex} roughness={0.84} />
          </mesh>
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.47, 0.46, 0.028, 18]} />
            <meshStandardMaterial color="#3f7c56" roughness={0.86} />
          </mesh>
          <mesh position={[0, 0.072, 0]}>
            <cylinderGeometry args={[0.37, 0.38, 0.016, 18]} />
            <meshStandardMaterial color="#dfd4bf" roughness={0.78} />
          </mesh>
          {/* Tiny emerald cypresses framing the citadel terrace */}
          <MiniCypress position={[-0.38, 0.07, -0.18]} scale={0.9} />
          <MiniCypress position={[0.38, 0.07, -0.16]} scale={1.0} />
          <MiniCypress position={[-0.15, 0.07, 0.37]} scale={0.78} />

          {/* Underside counter-rotating toothed clockwork brass gears */}
          <group ref={gearLeftRef} position={[-0.26, -0.1, 0.24]} rotation={[0.15, 0.4, 0]}>
            <ToothedGear radius={0.14} tube={0.022} teeth={10} color={skyPalette.brass} spokeColor={skyPalette.brassDark} />
          </group>
          <group ref={gearRightRef} position={[0.24, -0.12, 0.26]} rotation={[0.1, -0.35, 0]}>
            <ToothedGear radius={0.115} tube={0.018} teeth={8} color={skyPalette.brassBright} spokeColor={skyPalette.brass} />
          </group>

          {/* Hero Multi-Tiered Grand Astral Clocktower with Twin Flanking Turrets */}
          <group position={[0, 0.078, -0.04]}>
            {/* Stepped masonry plinth */}
            <mesh position={[0, 0.085, 0]}>
              <boxGeometry args={[0.31, 0.17, 0.29]} />
              <meshStandardMaterial map={masonryTex} roughness={0.82} />
            </mesh>
            {/* Glowing arched main portal */}
            <mesh position={[0, 0.075, 0.148]}>
              <planeGeometry args={[0.08, 0.125]} />
              <meshStandardMaterial map={glassTex} emissive="#ffb03b" emissiveMap={glassTex} emissiveIntensity={1.5} />
            </mesh>
            {/* Main tower body with carved limestone ashlar masonry */}
            <mesh position={[0, 0.34, 0]}>
              <boxGeometry args={[0.24, 0.4, 0.24]} />
              <meshStandardMaterial map={masonryTex} roughness={0.76} />
            </mesh>
            {/* Twin corner flanking turret spires for cathedral silhouette */}
            {[-0.135, 0.135].map((tx, idx) => (
              <group key={idx} position={[tx, 0, 0.08]}>
                <mesh position={[0, 0.28, 0]}>
                  <cylinderGeometry args={[0.036, 0.044, 0.56, 8]} />
                  <meshStandardMaterial map={masonryTex} roughness={0.8} />
                </mesh>
                <mesh position={[0, 0.61, 0]}>
                  <coneGeometry args={[0.048, 0.14, 8]} />
                  <meshStandardMaterial map={verdigrisTex} roughness={0.36} metalness={0.5} />
                </mesh>
                <mesh position={[0, 0.695, 0]}>
                  <sphereGeometry args={[0.013, 6, 6]} />
                  <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.16} />
                </mesh>
              </group>
            ))}
            {/* Vertical verdigris rear pilasters */}
            {[
              [-0.118, -0.118],
              [0.118, -0.118],
            ].map(([px, pz], idx) => (
              <mesh key={idx} position={[px, 0.32, pz]}>
                <boxGeometry args={[0.034, 0.44, 0.034]} />
                <meshStandardMaterial map={verdigrisTex} roughness={0.44} metalness={0.46} />
              </mesh>
            ))}
            {/* Ornate brass gallery cornice */}
            <mesh position={[0, 0.55, 0]}>
              <boxGeometry args={[0.31, 0.044, 0.31]} />
              <meshStandardMaterial color={skyPalette.brass} metalness={0.88} roughness={0.22} />
            </mesh>
            {/* Painted Roman-numeral glowing astral clock face + spinning brass hands */}
            <mesh position={[0, 0.415, 0.123]}>
              <circleGeometry args={[0.088, 24]} />
              <meshStandardMaterial
                map={clockTex}
                emissive="#ffcf70"
                emissiveMap={clockTex}
                emissiveIntensity={0.72}
                roughness={0.3}
              />
            </mesh>
            <mesh ref={hourHandRef} position={[0, 0.415, 0.127]}>
              <boxGeometry args={[0.008, 0.052, 0.004]} />
              <meshStandardMaterial color="#2a1b08" metalness={0.8} roughness={0.25} />
            </mesh>
            <mesh ref={minHandRef} position={[0, 0.415, 0.129]}>
              <boxGeometry args={[0.006, 0.072, 0.004]} />
              <meshStandardMaterial color="#1f1406" metalness={0.85} roughness={0.22} />
            </mesh>
            <mesh position={[0, 0.415, 0.122]}>
              <torusGeometry args={[0.092, 0.012, 6, 24]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.16} />
            </mesh>
            {/* Tall leaded stained-glass gothic lancet window */}
            <mesh position={[0, 0.24, 0.122]}>
              <planeGeometry args={[0.068, 0.128]} />
              <meshStandardMaterial map={glassTex} emissive="#ffb040" emissiveMap={glassTex} emissiveIntensity={1.4} />
            </mesh>
            {/* Open belfry & hanging gleaming brass bell */}
            <mesh position={[0, 0.63, 0]}>
              <cylinderGeometry args={[0.046, 0.062, 0.09, 10]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.18} />
            </mesh>
            {/* Ribbed verdigris gothic cupola + celestial beacon finial */}
            <mesh position={[0, 0.75, 0]}>
              <coneGeometry args={[0.18, 0.31, 8]} />
              <meshStandardMaterial map={verdigrisTex} roughness={0.34} metalness={0.54} />
            </mesh>
            <mesh position={[0, 0.94, 0]}>
              <cylinderGeometry args={[0.008, 0.022, 0.13, 6]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.94} roughness={0.15} />
            </mesh>
            <mesh position={[0, 1.02, 0]}>
              <octahedronGeometry args={[0.032, 0]} />
              <meshStandardMaterial color="#fff8db" emissive="#ffd166" emissiveIntensity={2.2} />
            </mesh>
          </group>

          {/* Glowing Glass Botanical Conservatory (front-left) */}
          <group position={[-0.28, 0.075, 0.13]}>
            <mesh position={[0, 0.03, 0]}>
              <cylinderGeometry args={[0.145, 0.15, 0.06, 12]} />
              <meshStandardMaterial color="#b9ae9c" roughness={0.86} />
            </mesh>
            <mesh position={[0, 0.06, 0]}>
              <sphereGeometry args={[0.135, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial
                color="#b9ebe2"
                emissive="#ffe29a"
                emissiveIntensity={0.52}
                roughness={0.12}
                transparent
                opacity={0.76}
              />
            </mesh>
            {[0, Math.PI / 3, (2 * Math.PI) / 3].map((ry, k) => (
              <mesh key={k} position={[0, 0.06, 0]} rotation={[0, ry, 0]}>
                <torusGeometry args={[0.138, 0.009, 5, 18, Math.PI]} />
                <meshStandardMaterial color={skyPalette.brass} metalness={0.88} roughness={0.2} />
              </mesh>
            ))}
            <mesh position={[0, 0.21, 0]}>
              <octahedronGeometry args={[0.024, 0]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.18} />
            </mesh>
          </group>

          {/* Starlight Observatory turret (front-right) */}
          <group position={[0.28, 0.075, 0.09]}>
            <mesh position={[0, 0.115, 0]}>
              <cylinderGeometry args={[0.1, 0.118, 0.23, 12]} />
              <meshStandardMaterial color="#cabfa8" roughness={0.82} />
            </mesh>
            <mesh position={[0, 0.23, 0]}>
              <sphereGeometry args={[0.105, 14, 9, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial color={skyPalette.verdigris} roughness={0.38} metalness={0.5} />
            </mesh>
            <mesh position={[0.04, 0.295, 0.06]} rotation={[-0.65, 0.28, 0]}>
              <cylinderGeometry args={[0.019, 0.025, 0.15, 8]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.18} />
            </mesh>
          </group>
        </group>

        {/* West Arched Brass Suspension Bridge + Steam & Rune Foundry Island */}
        <group position={[-0.56, 0.09, 0.08]} rotation={[0, 0.08, 0.14]}>
          <mesh>
            <boxGeometry args={[0.34, 0.028, 0.088]} />
            <meshStandardMaterial color={skyPalette.brass} metalness={0.86} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0.02, 0.042]}>
            <torusGeometry args={[0.16, 0.008, 5, 16, Math.PI]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0.02, -0.042]}>
            <torusGeometry args={[0.16, 0.008, 5, 16, Math.PI]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.18} />
          </mesh>
        </group>
        <group position={[-0.84, 0.05, 0.1]}>
          <mesh position={[0, -0.14, 0]}>
            <coneGeometry args={[0.26, 0.3, 8]} />
            <meshStandardMaterial color="#5c5652" roughness={0.92} flatShading />
          </mesh>
          <mesh position={[0, -0.31, 0]}>
            <octahedronGeometry args={[0.052, 0]} />
            <meshStandardMaterial color="#7ce8ff" emissive="#38bdf8" emissiveIntensity={1.9} />
          </mesh>
          <mesh position={[0, 0.02, 0]}>
            <cylinderGeometry args={[0.27, 0.25, 0.052, 12]} />
            <meshStandardMaterial color="#3c7350" roughness={0.86} />
          </mesh>
          <mesh position={[0, 0.125, 0]}>
            <boxGeometry args={[0.26, 0.18, 0.22]} />
            <meshStandardMaterial map={brickTex} roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.245, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[0.22, 0.12, 4]} />
            <meshStandardMaterial color="#394964" roughness={0.68} />
          </mesh>
          <mesh position={[0, 0.095, 0.112]}>
            <planeGeometry args={[0.095, 0.105]} />
            <meshStandardMaterial color="#ffe4a8" emissive="#ff7a2b" emissiveIntensity={2.1} />
          </mesh>
          {[-0.07, 0.07].map((sx, k) => (
            <mesh key={k} position={[sx, 0.3, -0.02]}>
              <cylinderGeometry args={[0.026, 0.034, 0.19, 8]} />
              <meshStandardMaterial color="#cc7b42" metalness={0.8} roughness={0.28} />
            </mesh>
          ))}
          <group ref={steamRef} position={[0, 0.35, -0.02]}>
            {[0, 1, 2, 3].map((k) => (
              <mesh key={k}>
                <sphereGeometry args={[0.038, 7, 6]} />
                <meshStandardMaterial color="#fff8ee" transparent opacity={0.66} roughness={1} />
              </mesh>
            ))}
          </group>
        </group>

        {/* East Arched Brass Bridge + Celestial Brass Orrery Island */}
        <group position={[0.56, 0.09, -0.02]} rotation={[0, -0.08, -0.14]}>
          <mesh>
            <boxGeometry args={[0.34, 0.028, 0.088]} />
            <meshStandardMaterial color={skyPalette.brass} metalness={0.86} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0.02, 0.042]}>
            <torusGeometry args={[0.16, 0.008, 5, 16, Math.PI]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0.02, -0.042]}>
            <torusGeometry args={[0.16, 0.008, 5, 16, Math.PI]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.18} />
          </mesh>
        </group>
        <group position={[0.84, 0.07, -0.04]}>
          <mesh position={[0, -0.14, 0]}>
            <coneGeometry args={[0.26, 0.3, 8]} />
            <meshStandardMaterial color="#5c5652" roughness={0.92} flatShading />
          </mesh>
          <mesh position={[0, -0.31, 0]}>
            <octahedronGeometry args={[0.052, 0]} />
            <meshStandardMaterial color="#c4a6ff" emissive="#8b5cf6" emissiveIntensity={1.9} />
          </mesh>
          <mesh position={[0, 0.02, 0]}>
            <cylinderGeometry args={[0.27, 0.25, 0.052, 12]} />
            <meshStandardMaterial color="#cfc4ad" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.09, 0]}>
            <cylinderGeometry args={[0.062, 0.098, 0.14, 10]} />
            <meshStandardMaterial color={skyPalette.brassDark} metalness={0.84} roughness={0.26} />
          </mesh>
          <group position={[0, 0.31, 0]}>
            <mesh>
              <sphereGeometry args={[0.058, 14, 14]} />
              <meshStandardMaterial color="#fff8d4" emissive={skyPalette.lanternGold} emissiveIntensity={2.2} />
            </mesh>
            <mesh ref={orreryOuterRef}>
              <torusGeometry args={[0.185, 0.015, 6, 26]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.94} roughness={0.16} />
            </mesh>
            <mesh ref={orreryInnerRef} rotation={[0.7, 0.3, 0]}>
              <torusGeometry args={[0.138, 0.013, 6, 22]} />
              <meshStandardMaterial color={skyPalette.brass} metalness={0.9} roughness={0.2} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.21, 0.011, 6, 26]} />
              <meshStandardMaterial color={skyPalette.verdigris} metalness={0.62} roughness={0.32} />
            </mesh>
          </group>
        </group>

        {/* Detailed Orbiting Brass Dirigible Airship */}
        <group ref={shipRef} position={[0.64, 0.52, 0.36]}>
          <mesh geometry={envelopeGeo}>
            <meshStandardMaterial color={skyPalette.canvasCream} roughness={0.5} />
          </mesh>
          {[-0.085, 0.0, 0.085].map((rz, k) => (
            <mesh key={k} position={[0, 0, rz]}>
              <torusGeometry args={[k === 1 ? 0.106 : 0.085, 0.007, 5, 18]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.92} roughness={0.18} />
            </mesh>
          ))}
          <mesh position={[0, 0, 0.215]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.026, 0.055, 8]} />
            <meshStandardMaterial color={skyPalette.brassBright} metalness={0.94} roughness={0.16} />
          </mesh>
          {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((rz, k) => (
            <mesh
              key={k}
              position={[Math.sin(rz) * 0.062, Math.cos(rz) * 0.062, -0.155]}
              rotation={[0, 0, -rz]}
            >
              <boxGeometry args={[0.01, 0.078, 0.084]} />
              <meshStandardMaterial color={skyPalette.verdigris} roughness={0.4} metalness={0.45} />
            </mesh>
          ))}
          <mesh position={[0, -0.132, 0]}>
            <boxGeometry args={[0.072, 0.046, 0.165]} />
            <meshStandardMaterial color={skyPalette.woodDeck} roughness={0.68} />
          </mesh>
          <mesh position={[-0.026, -0.085, 0.04]}>
            <cylinderGeometry args={[0.004, 0.004, 0.075, 4]} />
            <meshStandardMaterial color={skyPalette.brassDark} metalness={0.82} />
          </mesh>
          <mesh position={[0.026, -0.085, 0.04]}>
            <cylinderGeometry args={[0.004, 0.004, 0.075, 4]} />
            <meshStandardMaterial color={skyPalette.brassDark} metalness={0.82} />
          </mesh>
          <mesh position={[0, -0.148, 0.094]}>
            <sphereGeometry args={[0.018, 8, 8]} />
            <meshStandardMaterial color="#fff8d4" emissive="#ffb84d" emissiveIntensity={2.3} />
          </mesh>
          <group ref={propRef} position={[0, -0.132, -0.094]}>
            <mesh>
              <boxGeometry args={[0.078, 0.011, 0.006]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.94} roughness={0.16} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <boxGeometry args={[0.078, 0.011, 0.006]} />
              <meshStandardMaterial color={skyPalette.brassBright} metalness={0.94} roughness={0.16} />
            </mesh>
          </group>
        </group>

        {/* Ornate floating brass-capped sky lanterns */}
                {/* Theatrical warm forge hearth & clocktower lantern light pools */}
        <pointLight position={[0.02, 0.34, 0.04]} color="#ffd28a" intensity={1.45} distance={2.2} decay={2} />
        <pointLight position={[-0.46, 0.16, 0.22]} color="#ff9d42" intensity={1.25} distance={1.8} decay={2} />
        <pointLight position={[0.42, 0.2, 0.18]} color="#7be9ff" intensity={0.9} distance={1.7} decay={2} />
        <group ref={lanternsRef}>
          {LANTERN_SEEDS.map(([lx, ly, lz, color], i) => (
            <group key={`ln-${i}`} position={[lx, ly, lz]}>
              <mesh>
                <cylinderGeometry args={[0.022, 0.016, 0.042, 8]} />
                <meshStandardMaterial color="#fff7e0" emissive={color} emissiveIntensity={2.0} />
              </mesh>
              <mesh position={[0, 0.024, 0]}>
                <coneGeometry args={[0.025, 0.014, 8]} />
                <meshStandardMaterial color={skyPalette.brass} metalness={0.88} roughness={0.22} />
              </mesh>
              <mesh position={[0, -0.024, 0]}>
                <cylinderGeometry args={[0.008, 0.012, 0.01, 6]} />
                <meshStandardMaterial color={skyPalette.brassDark} metalness={0.85} roughness={0.25} />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    </>
  )
}
