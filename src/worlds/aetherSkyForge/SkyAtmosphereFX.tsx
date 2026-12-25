import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  InstancedMesh,
  LatheGeometry,
  LinearFilter,
  Object3D,
  OctahedronGeometry,
  PlaneGeometry,
  Points,
  PointsMaterial,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  type Group,
  type MeshBasicMaterial,
  type Sprite,
  type SpriteMaterial,
} from 'three'
import { AETHER_CRYSTALS, getSkyDistrict } from './islandLayout'
import { MOOD_CONFIG } from './palette'
import { getCrispStarGlowTexture, getGlowSpriteTexture, getSoftPuffTexture } from './proceduralTextures'
import { useSkyForgeStore } from './skyForgeStore'

const _obj = new Object3D()
const _smokeColor = new Color()

const LANTERN_COLORS = ['#ffd066', '#ff9b42', '#ff7b7e', '#ffc299', '#e59bff', '#ffe7a8']

function createLanternPaperTexture(): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 128
  const ctx = c.getContext('2d')!
  // Glowing hot candle belly fading toward warm shaded paper top & bottom rims
  const g = ctx.createLinearGradient(0, 0, 0, c.height)
  g.addColorStop(0.0, '#b07860')
  g.addColorStop(0.18, '#e8c49e')
  g.addColorStop(0.45, '#fffdf0')
  g.addColorStop(0.68, '#ffffff')
  g.addColorStop(0.86, '#e6b888')
  g.addColorStop(1.0, '#966248')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, c.width, c.height)
  // Subtle delicate horizontal bamboo rib lines
  ctx.strokeStyle = 'rgba(70, 38, 22, 0.28)'
  ctx.lineWidth = 2
  for (let y = 20; y < 112; y += 22) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(c.width, y)
    ctx.stroke()
  }
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  tex.minFilter = LinearFilter
  tex.magFilter = LinearFilter
  tex.needsUpdate = true
  return tex
}

const AURORA_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const AURORA_FRAG = `
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    // Graceful diagonal S-curve ribbon across the wide sky plane
    float curve = 0.52 + sin(vUv.x * 6.28318 * 1.15 - 0.8 + uTime * 0.14) * 0.17
                       + sin(vUv.x * 12.566 + uTime * 0.22) * 0.04;
    float d = abs(vUv.y - curve);
    float band = exp(-pow(d / 0.14, 2.0));
    float core = exp(-pow(d / 0.045, 2.0));

    // Silky fine shimmer striations
    float ray = 0.65 + 0.35 * sin(vUv.x * 46.0 + uTime * 0.55) * sin(vUv.x * 19.0 - uTime * 0.32);
    float edgeFade = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);

    vec3 cCyan = vec3(0.32, 0.88, 0.96);
    vec3 cViolet = vec3(0.68, 0.42, 0.98);
    vec3 cRose = vec3(0.98, 0.48, 0.68);
    vec3 cGold = vec3(1.0, 0.86, 0.54);

    float mixA = 0.5 + 0.5 * sin(vUv.x * 5.2 + uTime * 0.18);
    float mixB = 0.5 + 0.5 * cos(vUv.x * 7.8 - uTime * 0.24);
    vec3 col = mix(mix(cCyan, cViolet, mixA), mix(cRose, cGold, mixB), 0.38);
    col = mix(col, vec3(1.0, 0.96, 0.9), core * 0.38);

    float alpha = (band * 0.42 + core * 0.48) * ray * edgeFade * uOpacity;
    gl_FragColor = vec4(col, alpha);
  }
`

function createPaperLanternGeo(): LatheGeometry {
  const pts = [
    new Vector2(0.16, -0.52),
    new Vector2(0.32, -0.34),
    new Vector2(0.4, -0.06),
    new Vector2(0.4, 0.18),
    new Vector2(0.31, 0.42),
    new Vector2(0.15, 0.54),
  ]
  return new LatheGeometry(pts, 10)
}

export function SkyAtmosphereFX() {
  const { camera } = useThree()
  const lanternsRef = useRef<InstancedMesh>(null)
  const lanternCoresRef = useRef<InstancedMesh>(null)
  const lanternCapsRef = useRef<InstancedMesh>(null)
  const lanternMatRef = useRef<MeshBasicMaterial>(null)
  const coreMatRef = useRef<MeshBasicMaterial>(null)
  const capMatRef = useRef<MeshBasicMaterial>(null)
  const lanternHalosRef = useRef<Points>(null)
  const lanternHaloMatRef = useRef<PointsMaterial>(null)

  const ribbonStarsRef = useRef<Points>(null)
  const ribbonStarMatRef = useRef<PointsMaterial>(null)

  const steamSpritesRef = useRef<(Sprite | null)[]>([])
  const steamMatsRef = useRef<(SpriteMaterial | null)[]>([])
  const troughMistRefs = useRef<(Sprite | null)[]>([])
  const troughMistMatsRef = useRef<(SpriteMaterial | null)[]>([])
  const birdRefs = useRef<(Group | null)[]>([])
  const birdGroupRef = useRef<Group>(null)
  const fireflySpritesRef = useRef<(Sprite | null)[]>([])
  const fireflyMatsRef = useRef<(SpriteMaterial | null)[]>([])
  const crystalRefs = useRef<(Object3D | null)[]>([])
  const burstGroupRef = useRef<Object3D>(null)
  const burstStateRef = useRef<{ active: boolean; age: number; origin: [number, number, number]; color: string }>({
    active: false,
    age: 0,
    origin: [0, 0, 0],
    color: '#38bdf8',
  })
  const prevCollectedRef = useRef<string[]>([])

  const collected = useSkyForgeStore((s) => s.collectedCrystals)
  const mood = useSkyForgeStore((s) => s.mood)
  const glowTex = useMemo(() => getGlowSpriteTexture(), [])
  const starTex = useMemo(() => getCrispStarGlowTexture(), [])
  const puffTex = useMemo(() => getSoftPuffTexture(), [])

  const lanternGeo = useMemo(() => createPaperLanternGeo(), [])
  const lanternPaperTex = useMemo(() => createLanternPaperTexture(), [])
  const coreGeo = useMemo(() => new OctahedronGeometry(0.18, 0), [])
  const capGeo = useMemo(() => new CylinderGeometry(0.2, 0.22, 0.09, 8), [])
  const auroraGeo = useMemo(() => new PlaneGeometry(340, 74, 36, 4), [])
  const auroraMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
        },
        vertexShader: AURORA_VERT,
        fragmentShader: AURORA_FRAG,
        transparent: true,
        blending: AdditiveBlending,
        side: DoubleSide,
        depthWrite: false,
      }),
    [],
  )

  const birdSpecs = useMemo(
    () => [
      { r: 28, y: 29, speed: 0.4, phase: 0.1, flap: 7.2, s: 1.0 },
      { r: 30, y: 30.2, speed: 0.38, phase: 0.42, flap: 6.8, s: 0.88 },
      { r: 27, y: 28.2, speed: 0.42, phase: 0.72, flap: 7.8, s: 0.92 },
      { r: 32, y: 31.0, speed: 0.36, phase: 1.05, flap: 6.4, s: 0.85 },
      { r: 46, y: 24.5, speed: -0.3, phase: 2.8, flap: 7.0, s: 0.95 },
      { r: 49, y: 25.6, speed: -0.28, phase: 3.1, flap: 6.6, s: 0.82 },
      { r: 44, y: 23.8, speed: -0.32, phase: 3.38, flap: 7.5, s: 0.9 },
    ],
    [],
  )

  const fireflySpecs = useMemo(() => {
    const conserv = getSkyDistrict('education')
    const arr: Array<{ x: number; y: number; z: number; phase: number; color: string }> = []
    for (let i = 0; i < 20; i++) {
      const nearConserv = i < 12
      const ang = (i / (nearConserv ? 12 : 8)) * Math.PI * 2 + i * 0.4
      const rad = nearConserv ? 4.5 + (i % 4) * 2.1 : 10.5 + (i % 3) * 2.6
      arr.push({
        x: (nearConserv ? conserv.position[0] : 0) + Math.cos(ang) * rad,
        y: (nearConserv ? conserv.deckY + 2.8 : 2.6) + (i % 5) * 0.95,
        z: (nearConserv ? conserv.position[1] : 2) + Math.sin(ang) * rad,
        phase: i * 1.35,
        color: i % 3 === 0 ? '#7effdb' : i % 3 === 1 ? '#ffd86b' : '#c9a6ff',
      })
    }
    return arr
  }, [])

  const burstDirs = useMemo(() => {
    const dirs: [number, number, number][] = []
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      const elev = ((i % 3) - 1) * 0.65
      dirs.push([Math.cos(a), elev, Math.sin(a)])
    }
    return dirs
  }, [])

  useEffect(() => {
    if (collected.length > prevCollectedRef.current.length) {
      const newestId = collected.find((id) => !prevCollectedRef.current.includes(id))
      const found = AETHER_CRYSTALS.find((c) => c.id === newestId)
      if (found) {
        burstStateRef.current = {
          active: true,
          age: 0,
          origin: [...found.position],
          color: found.color,
        }
      }
    }
    prevCollectedRef.current = collected
  }, [collected])

  // 165 jewel-toned colorful floating paper lanterns across the wider archipelago
  const lanternData = useMemo(() => {
    const arr: Array<{ x: number; y: number; z: number; s: number; speed: number; phase: number; color: Color }> = []
    let seed = 808
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296
      return seed / 4294967296
    }
    for (let i = 0; i < 165; i++) {
      const ang = rand() * Math.PI * 2
      const rad = 28 + rand() * 76
      const lx = Math.cos(ang) * rad
      const lz = Math.sin(ang) * rad
      // Keep direct arrival corridor south of gateway clear
      if (lz > 38 && Math.abs(lx) < 16) continue
      arr.push({
        x: lx,
        y: 6 + rand() * 44,
        z: lz,
        s: 0.92 + rand() * 0.72,
        speed: 0.34 + rand() * 0.68,
        phase: rand() * Math.PI * 2,
        color: new Color(LANTERN_COLORS[i % LANTERN_COLORS.length]),
      })
    }
    return arr
  }, [])

  const lanternHaloGeo = useMemo(() => {
    const pos = new Float32Array(lanternData.length * 3)
    const colors = new Float32Array(lanternData.length * 3)
    lanternData.forEach((l, i) => {
      colors[i * 3] = l.color.r
      colors[i * 3 + 1] = l.color.g
      colors[i * 3 + 2] = l.color.b
    })
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(pos, 3))
    geo.setAttribute('color', new BufferAttribute(colors, 3))
    return geo
  }, [lanternData])

  // Apply crisp jewel per-instance colors once when meshes mount
  useEffect(() => {
    if (!lanternsRef.current || !lanternCoresRef.current || !lanternCapsRef.current) return
    const coreColor = new Color('#fff9e0')
    const capColor = new Color('#2c221a')
    lanternData.forEach((l, i) => {
      lanternsRef.current!.setColorAt(i, l.color)
      lanternCoresRef.current!.setColorAt(i, coreColor)
      lanternCapsRef.current!.setColorAt(i, capColor)
    })
    if (lanternsRef.current.instanceColor) lanternsRef.current.instanceColor.needsUpdate = true
    if (lanternCoresRef.current.instanceColor) lanternCoresRef.current.instanceColor.needsUpdate = true
    if (lanternCapsRef.current.instanceColor) lanternCapsRef.current.instanceColor.needsUpdate = true
  }, [lanternData])

  // Crisp pinpoint diamond stars twinkling along the aurora ribbon arc
  const ribbonStarGeo = useMemo(() => {
    const count = 210
    const pos = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    let seed = 1337
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296
      return seed / 4294967296
    }
    const palette = [new Color('#ffffff'), new Color('#9ef2ff'), new Color('#e2b8ff'), new Color('#ffe0a3')]
    for (let i = 0; i < count; i++) {
      const t = i / count
      const u = t * 2 - 1
      const wave = Math.sin(t * Math.PI * 2.3 - 0.8) * 9.5
      pos[i * 3] = u * 160 + (rand() - 0.5) * 6
      pos[i * 3 + 1] = 48 + wave + (rand() - 0.5) * 16
      pos[i * 3 + 2] = -146 + (rand() - 0.5) * 12
      const col = palette[i % palette.length]
      colors[i * 3] = col.r
      colors[i * 3 + 1] = col.g
      colors[i * 3 + 2] = col.b
    }
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(pos, 3))
    geo.setAttribute('color', new BufferAttribute(colors, 3))
    return geo
  }, [])

  const steamData = useMemo(() => {
    const exp = getSkyDistrict('experience')
    const arr: Array<{ x: number; z: number; offset: number; stack: number }> = []
    const rot = Math.PI * 0.18
    for (let i = 0; i < 16; i++) {
      const stack = i % 2
      const sx = stack === 0 ? -2.2 : 2.2
      const sz = -1.4
      const wx = exp.position[0] + Math.cos(rot) * sx + Math.sin(rot) * sz
      const wz = exp.position[1] - Math.sin(rot) * sx + Math.cos(rot) * sz
      arr.push({ x: wx, z: wz, offset: (i / 16) * 8, stack })
    }
    return arr
  }, [])

  // Gentle steam wisps from Foundry molten trough + cool mist plumes rising off the flanking Sky-Waterfalls
  const troughMistData = useMemo(() => {
    const exp = getSkyDistrict('experience')
    const rot = Math.PI * 0.18
    const tx = exp.position[0] + Math.cos(rot) * 0.2 + Math.sin(rot) * 7.6
    const tz = exp.position[1] - Math.sin(rot) * 0.2 + Math.cos(rot) * 7.6
    const items: Array<{ x: number; y: number; z: number; offset: number; scale: number; kind: 'trough' | 'fall' }> = []
    for (let i = 0; i < 6; i++) {
      items.push({ x: tx + (i % 2 === 0 ? -0.6 : 0.6), y: exp.deckY + 1.5, z: tz, offset: i * 1.15, scale: 1.5, kind: 'trough' })
    }
    const falls: Array<[number, number, number]> = [
      [-19.5, -24.0, 18.2],
      [20.5, -23.0, 15.8],
    ]
    falls.forEach(([fx, fy, fz], fi) => {
      for (let i = 0; i < 5; i++) {
        items.push({ x: fx + (i - 2) * 0.9, y: fy, z: fz + (fi === 0 ? 0.5 : -0.4), offset: i * 1.4 + fi * 0.7, scale: 4.8, kind: 'fall' })
      }
    })
    return items
  }, [])

  useEffect(() => {
    return () => {
      lanternGeo.dispose()
      lanternPaperTex.dispose()
      coreGeo.dispose()
      capGeo.dispose()
      auroraGeo.dispose()
      auroraMat.dispose()
      lanternHaloGeo.dispose()
      ribbonStarGeo.dispose()
    }
  }, [lanternGeo, lanternPaperTex, coreGeo, capGeo, auroraGeo, auroraMat, lanternHaloGeo, ribbonStarGeo])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const cfg = MOOD_CONFIG[useSkyForgeStore.getState().mood]

    // Floating crisp colorful paper lanterns (hidden in Day, vivid & sharp in Sunset/Night)
    if (lanternMatRef.current && coreMatRef.current && capMatRef.current) {
      const nextOp =
        lanternMatRef.current.opacity +
        (cfg.lanternAlpha - lanternMatRef.current.opacity) * (1 - Math.exp(-3.6 * dt))
      lanternMatRef.current.opacity = nextOp
      coreMatRef.current.opacity = nextOp
      capMatRef.current.opacity = nextOp
      const vis = nextOp > 0.04
      if (lanternsRef.current) lanternsRef.current.visible = vis
      if (lanternCoresRef.current) lanternCoresRef.current.visible = vis
      if (lanternCapsRef.current) lanternCapsRef.current.visible = vis
      if (lanternHaloMatRef.current) lanternHaloMatRef.current.opacity = nextOp * 0.72
      if (lanternHalosRef.current) lanternHalosRef.current.visible = vis
    }

    if (lanternsRef.current && lanternsRef.current.visible) {
      const haloAttr = lanternHaloGeo.getAttribute('position') as BufferAttribute
      const camX = camera.position.x
      const camY = camera.position.y
      const camZ = camera.position.z
      for (let i = 0; i < lanternData.length; i++) {
        const l = lanternData[i]
        const lx = l.x + Math.sin(t * 0.55 + l.phase) * 0.9
        const ly = 6 + ((l.y + t * l.speed) % 44)
        const lz = l.z + Math.cos(t * 0.45 + l.phase) * 0.9
        const dCam = Math.hypot(lx - camX, ly - camY, lz - camZ)
        const prox = Math.max(0, Math.min(1, (dCam - 12) / 10))
        const sc = l.s * prox
        const rotY = t * 0.35 + l.phase
        const swayZ = Math.sin(t * 1.4 + l.phase) * 0.08

        _obj.position.set(lx, ly, lz)
        _obj.scale.set(sc, sc, sc)
        _obj.rotation.set(0, rotY, swayZ)
        _obj.updateMatrix()
        lanternsRef.current.setMatrixAt(i, _obj.matrix)

        if (lanternCoresRef.current) {
          _obj.position.set(lx, ly - sc * 0.08, lz)
          _obj.scale.set(sc * 0.9, sc * 1.1, sc * 0.9)
          _obj.updateMatrix()
          lanternCoresRef.current.setMatrixAt(i, _obj.matrix)
        }
        if (lanternCapsRef.current) {
          _obj.position.set(lx, ly + sc * 0.54, lz)
          _obj.scale.set(sc, sc, sc)
          _obj.updateMatrix()
          lanternCapsRef.current.setMatrixAt(i, _obj.matrix)
        }
        haloAttr.setXYZ(i, prox > 0.2 ? lx : 9999, ly, lz)
      }
      lanternsRef.current.instanceMatrix.needsUpdate = true
      if (lanternCoresRef.current) lanternCoresRef.current.instanceMatrix.needsUpdate = true
      if (lanternCapsRef.current) lanternCapsRef.current.instanceMatrix.needsUpdate = true
      haloAttr.needsUpdate = true
    }

    // Silky smooth aurora veil & crisp pinpoint star sparkles behind the viaduct
    auroraMat.uniforms.uTime.value = t
    const targetRib = cfg.lanternAlpha > 0.8 ? 0.92 : cfg.lanternAlpha > 0.3 ? 0.34 : 0
    auroraMat.uniforms.uOpacity.value += (targetRib - auroraMat.uniforms.uOpacity.value) * (1 - Math.exp(-2.8 * dt))
    if (ribbonStarMatRef.current) {
      ribbonStarMatRef.current.opacity += (targetRib * 0.95 - ribbonStarMatRef.current.opacity) * (1 - Math.exp(-2.8 * dt))
      if (ribbonStarsRef.current) ribbonStarsRef.current.visible = ribbonStarMatRef.current.opacity > 0.02
    }

    // Crystal collection burst animation
    if (burstGroupRef.current) {
      const b = burstStateRef.current
      if (b.active) {
        b.age += dt
        if (b.age > 1.1) {
          b.active = false
          burstGroupRef.current.visible = false
        } else {
          burstGroupRef.current.visible = true
          burstGroupRef.current.position.set(b.origin[0], b.origin[1], b.origin[2])
          const frac = b.age / 1.1
          const spread = 1 + frac * 7.5
          const sc = (1 - frac) * 0.62
          burstGroupRef.current.children.forEach((child, i) => {
            const d = burstDirs[i]
            child.position.set(d[0] * spread, d[1] * spread, d[2] * spread)
            child.scale.set(sc, sc, sc)
          })
        }
      } else {
        burstGroupRef.current.visible = false
      }
    }

    // Foundry chimney magical arcane cyan-teal steam wisps
    const mood = useSkyForgeStore.getState().mood
    const targetSmoke = mood === 'night' ? '#5cc4d6' : mood === 'sunset' ? '#8dd4db' : '#d2f0f5'
    _smokeColor.set(targetSmoke)
    const baseY = getSkyDistrict('experience').deckY + 12.2
    for (let i = 0; i < steamData.length; i++) {
      const sp = steamSpritesRef.current[i]
      const mat = steamMatsRef.current[i]
      if (!sp || !mat) continue
      const s = steamData[i]
      const age = (t * 1.05 + s.offset) % 8
      const f = age / 8
      const sc = 1.9 + f * 6.2
      sp.position.set(
        s.x + f * 4.4 + Math.sin(t * 0.7 + i) * 0.45,
        baseY + f * 12.5,
        s.z - f * 2.4 + Math.cos(t * 0.5 + i) * 0.35,
      )
      sp.scale.set(sc, sc * 0.92, 1)
      mat.color.lerp(_smokeColor, 1 - Math.exp(-3.5 * dt))
      const fade = Math.sin(f * Math.PI)
      const peakAlpha = mood === 'night' ? 0.28 : mood === 'sunset' ? 0.4 : 0.5
      mat.opacity = fade * peakAlpha
    }

    // Molten trough steam & waterfall base mist wisps
    for (let i = 0; i < troughMistData.length; i++) {
      const sp = troughMistRefs.current[i]
      const mat = troughMistMatsRef.current[i]
      if (!sp || !mat) continue
      const d = troughMistData[i]
      const dur = d.kind === 'trough' ? 5.2 : 6.4
      const age = (t * 0.9 + d.offset) % dur
      const f = age / dur
      const rise = d.kind === 'trough' ? 5.5 : 8.5
      const sc = d.scale * (0.65 + f * 1.25)
      sp.position.set(
        d.x + Math.sin(t * 0.65 + i) * (d.kind === 'trough' ? 0.35 : 0.9),
        d.y + f * rise,
        d.z + Math.cos(t * 0.5 + i) * 0.3,
      )
      sp.scale.set(sc, sc * 0.85, 1)
      const peak = d.kind === 'trough' ? (mood === 'night' ? 0.34 : 0.26) : (mood === 'night' ? 0.2 : 0.32)
      mat.opacity = Math.sin(f * Math.PI) * peak
    }

    // Gliding flock of white sky-birds circling high in Day & Sunset
    if (birdGroupRef.current) {
      birdGroupRef.current.visible = mood !== 'night'
      if (birdGroupRef.current.visible) {
        birdSpecs.forEach((b, i) => {
          const grp = birdRefs.current[i]
          if (!grp) return
          const ang = b.phase + t * b.speed
          const bx = Math.cos(ang) * b.r
          const by = b.y + Math.sin(t * 0.9 + b.phase * 2) * 1.2
          const bz = Math.sin(ang) * b.r - 6
          grp.position.set(bx, by, bz)
          grp.rotation.y = b.speed > 0 ? -ang : -ang + Math.PI
          const flap = Math.sin(t * b.flap + i * 1.4) * 0.58
          const leftWing = grp.children[0]
          const rightWing = grp.children[1]
          if (leftWing) leftWing.rotation.z = flap
          if (rightWing) rightWing.rotation.z = -flap
        })
      }
    }

    // Twinkling twilight fireflies around the Glass Conservatory & Citadel trees
    const flyAlpha = mood === 'night' ? 0.92 : mood === 'sunset' ? 0.58 : 0
    for (let i = 0; i < fireflySpecs.length; i++) {
      const sp = fireflySpritesRef.current[i]
      const mat = fireflyMatsRef.current[i]
      if (!sp || !mat) continue
      sp.visible = flyAlpha > 0.02
      if (!sp.visible) continue
      const f = fireflySpecs[i]
      sp.position.set(
        f.x + Math.sin(t * 0.9 + f.phase) * 0.75,
        f.y + Math.sin(t * 1.35 + f.phase * 1.2) * 0.55,
        f.z + Math.cos(t * 0.8 + f.phase) * 0.75,
      )
      const pulse = 0.45 + 0.55 * Math.sin(t * 3.1 + f.phase * 2.0)
      mat.opacity += (flyAlpha * pulse - mat.opacity) * Math.min(1, dt * 6)
    }

    // Spinning collectible Aether Crystals
    crystalRefs.current.forEach((grp, idx) => {
      if (!grp) return
      grp.rotation.y = t * 1.6 + idx
      grp.position.y = AETHER_CRYSTALS[idx].position[1] + Math.sin(t * 2.1 + idx) * 0.55
    })
  })

  return (
    <group>
      {/* Crisp multi-part luminous pleated paper lanterns */}
      <instancedMesh
        ref={lanternsRef}
        args={[lanternGeo, undefined, lanternData.length]}
        frustumCulled={false}
        visible={false}
      >
        <meshBasicMaterial
          ref={lanternMatRef}
          map={lanternPaperTex}
          color="#ffffff"
          transparent
          opacity={0}
          toneMapped={false}
        />
      </instancedMesh>
      <instancedMesh
        ref={lanternCoresRef}
        args={[coreGeo, undefined, lanternData.length]}
        frustumCulled={false}
        visible={false}
      >
        <meshBasicMaterial
          ref={coreMatRef}
          color="#ffffff"
          transparent
          opacity={0}
          toneMapped={false}
        />
      </instancedMesh>
      <instancedMesh
        ref={lanternCapsRef}
        args={[capGeo, undefined, lanternData.length]}
        frustumCulled={false}
        visible={false}
      >
        <meshBasicMaterial
          ref={capMatRef}
          color="#ffffff"
          transparent
          opacity={0}
        />
      </instancedMesh>
      {/* Crisp delicate star halo kissing each glowing lantern */}
      <points ref={lanternHalosRef} geometry={lanternHaloGeo} frustumCulled={false} visible={false}>
        <pointsMaterial
          ref={lanternHaloMatRef}
          map={starTex}
          size={4.0}
          sizeAttenuation
          vertexColors
          transparent
          opacity={0}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </points>

      {/* Silky GLSL aurora-stardust veil arcing behind the entire archipelago & distant islets */}
      <mesh
        geometry={auroraGeo}
        material={auroraMat}
        position={[0, 50, -152]}
        frustumCulled={false}
      />
      {/* Sharp pinpoint diamond stars glittering inside the aurora veil */}
      <points ref={ribbonStarsRef} geometry={ribbonStarGeo} frustumCulled={false} visible={false}>
        <pointsMaterial
          ref={ribbonStarMatRef}
          map={starTex}
          size={2.2}
          sizeAttenuation
          vertexColors
          transparent
          opacity={0}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </points>

      {/* Sparkling burst particles on Aether Crystal pickup */}
      <group ref={burstGroupRef} visible={false}>
        {burstDirs.map((_, i) => (
          <mesh key={`burst-${i}`}>
            <octahedronGeometry args={[0.45, 0]} />
            <meshBasicMaterial color={i % 2 === 0 ? '#ecc165' : '#38bdf8'} transparent opacity={0.92} />
          </mesh>
        ))}
      </group>

      {/* Foundry chimney soft billowing smoke wisps */}
      {steamData.map((_, i) => (
        <sprite
          key={`steam-${i}`}
          ref={(el) => {
            steamSpritesRef.current[i] = el
          }}
        >
          <spriteMaterial
            ref={(el) => {
              steamMatsRef.current[i] = el
            }}
            map={puffTex}
            color="#f2f5fa"
            transparent
            opacity={0.4}
            depthWrite={false}
          />
        </sprite>
      ))}

      {/* Subtle steam wisps off Foundry molten trough & waterfall base mist plumes */}
      {troughMistData.map((d, i) => (
        <sprite
          key={`tmist-${i}`}
          ref={(el) => {
            troughMistRefs.current[i] = el
          }}
        >
          <spriteMaterial
            ref={(el) => {
              troughMistMatsRef.current[i] = el
            }}
            map={puffTex}
            color={d.kind === 'trough' ? (mood === 'night' ? '#ffb673' : '#f7efe6') : '#e6f5fa'}
            transparent
            opacity={0.22}
            depthWrite={false}
          />
        </sprite>
      ))}

      {/* Gliding flock of white sky-birds in Day & Sunset */}
      <group ref={birdGroupRef}>
        {birdSpecs.map((b, i) => (
          <group
            key={`bird-${i}`}
            ref={(el) => {
              birdRefs.current[i] = el
            }}
            scale={b.s}
          >
            <mesh position={[-0.36, 0, 0]} rotation={[0, 0.25, 0]}>
              <boxGeometry args={[0.72, 0.05, 0.26]} />
              <meshBasicMaterial color="#fbfaf7" />
            </mesh>
            <mesh position={[0.36, 0, 0]} rotation={[0, -0.25, 0]}>
              <boxGeometry args={[0.72, 0.05, 0.26]} />
              <meshBasicMaterial color="#fbfaf7" />
            </mesh>
          </group>
        ))}
      </group>

      {/* Twinkling twilight fireflies around Conservatory & Citadel */}
      {fireflySpecs.map((f, i) => (
        <sprite
          key={`firefly-${i}`}
          ref={(el) => {
            fireflySpritesRef.current[i] = el
          }}
          scale={[0.85, 0.85, 1]}
          visible={false}
        >
          <spriteMaterial
            ref={(el) => {
              fireflyMatsRef.current[i] = el
            }}
            map={starTex}
            color={f.color}
            transparent
            opacity={0}
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
      ))}

      {/* 5 Collectible Aether Crystals */}
      {AETHER_CRYSTALS.map((c, idx) => {
        if (collected.includes(c.id)) return null
        return (
          <group
            key={c.id}
            ref={(el) => {
              crystalRefs.current[idx] = el
            }}
            position={c.position}
          >
            <mesh scale={[1, 1.75, 1]}>
              <octahedronGeometry args={[0.85, 0]} />
              <meshStandardMaterial
                color={c.color}
                emissive={c.color}
                emissiveIntensity={1.65}
                roughness={0.16}
                metalness={0.3}
              />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[1.35, 0.08, 6, 20]} />
              <meshBasicMaterial color={c.color} transparent opacity={0.62} />
            </mesh>
            <sprite scale={[3.8, 3.8, 1]}>
              <spriteMaterial
                map={glowTex}
                color={c.color}
                transparent
                opacity={0.45}
                blending={AdditiveBlending}
                depthWrite={false}
              />
            </sprite>
          </group>
        )
      })}
    </group>
  )
}
