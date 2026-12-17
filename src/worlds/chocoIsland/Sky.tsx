import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  MeshBasicMaterial,
  PointsMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  Vector3,
} from 'three'
import { candy } from './materials/candyPalette'
import { useChocoStore, type LightingMode } from './chocoStore'
import { ISLAND_HALF_X, ISLAND_HALF_Z, MOUNTAIN_CENTER } from './islandConfig'
import { getTerrainHeight } from './terrainHeight'

const MORNING_TOP = new Color(candy.skyTop)
const MORNING_MID = new Color(candy.skyMid)
const MORNING_HORIZON = new Color(candy.skyHorizon)
const MORNING_PINK = new Color(candy.skyPink)
const MORNING_DUSK = new Color(candy.skyDusk)
const MORNING_GLOW = new Color(candy.sunGold)

const GOLDEN_TOP = new Color(candy.goldenSkyTop)
const GOLDEN_MID = new Color(candy.goldenSkyMid)
const GOLDEN_HORIZON = new Color(candy.goldenSkyHorizon)
const GOLDEN_PINK = new Color(candy.goldenSkyPink)
const GOLDEN_DUSK = new Color(candy.goldenSkyDusk)
const GOLDEN_GLOW = new Color(candy.goldenSun)

const TWILIGHT_TOP = new Color(candy.twilightSkyTop)
const TWILIGHT_MID = new Color(candy.twilightSkyMid)
const TWILIGHT_HORIZON = new Color(candy.twilightSkyHorizon)
const TWILIGHT_PINK = new Color(candy.twilightSkyPink)
const TWILIGHT_DUSK = new Color(candy.twilightSkyDusk)
const TWILIGHT_GLOW = new Color(candy.twilightMoonGlow)

// Matches the key light directions in Lighting.tsx so the sky glow sits
// where the sun/moon is in every preset.
const MORNING_SUN_DIR = new Vector3(185, 205, -55).normalize()
const GOLDEN_SUN_DIR = new Vector3(-160, 92, -145).normalize()
const TWILIGHT_MOON_DIR = new Vector3(165, 195, 110).normalize()

function weightsFor(mode: LightingMode): [number, number, number] {
  if (mode === 'golden') return [0, 1, 0]
  if (mode === 'twilight') return [0, 0, 1]
  return [1, 0, 0]
}

function createSoftDotTexture(): CanvasTexture {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const half = size / 2
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.28, 'rgba(255,255,255,0.82)')
  grad.addColorStop(0.65, 'rgba(255,255,255,0.18)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)
  return new CanvasTexture(canvas)
}

function createCrescentGeometry(radius: number): ShapeGeometry {
  const shape = new Shape()
  const steps = 40
  for (let i = 0; i <= steps; i++) {
    const a = -Math.PI * 0.72 + (i / steps) * Math.PI * 1.44
    const x = Math.cos(a) * radius
    const y = Math.sin(a) * radius
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  for (let i = steps; i >= 0; i--) {
    const a = -Math.PI * 0.72 + (i / steps) * Math.PI * 1.44
    const x = Math.cos(a) * radius * 0.78 - radius * 0.44
    const y = Math.sin(a) * radius * 0.88
    shape.lineTo(x, y)
  }
  shape.closePath()
  return new ShapeGeometry(shape)
}

function seeded(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 0xffffffff
  }
}

/** Vertex-coloured gradient dome supporting smooth 3-way blending between
 *  morning daylight, golden hour, and cotton-candy starlight twilight (with a
 *  crescent moon, twinkling stars, and warm drifting meadow/summit fireflies). */
export function Sky() {
  const initWeights = weightsFor(useChocoStore.getState().lightingMode)
  const weightsRef = useRef<[number, number, number]>([...initWeights])
  const starMatARef = useRef<PointsMaterial>(null)
  const starMatBRef = useRef<PointsMaterial>(null)
  const moonMatRef = useRef<MeshBasicMaterial>(null)
  const moonHaloMatRef = useRef<MeshBasicMaterial>(null)
  const fireflyMatRef = useRef<PointsMaterial>(null)
  const clockRef = useRef(0)

  const {
    geometry,
    morningColors,
    goldenColors,
    twilightColors,
    starGeoA,
    starGeoB,
    crescentGeo,
    dotTexture,
    fireflyGeo,
    fireflyBase,
  } = useMemo(() => {
    const SKY_RADIUS = 2400
    const geo = new SphereGeometry(SKY_RADIUS, 40, 28, 0, Math.PI * 2, 0, Math.PI * 0.6)
    const position = geo.attributes.position
    const count = position.count
    const morning = new Float32Array(count * 3)
    const golden = new Float32Array(count * 3)
    const twilight = new Float32Array(count * 3)
    const active = new Float32Array(count * 3)
    const c = new Color()
    const v = new Vector3()

    for (let i = 0; i < count; i++) {
      const x = position.getX(i)
      const y = position.getY(i)
      const z = position.getZ(i)
      const t = Math.min(1, Math.max(0, y / SKY_RADIUS))
      v.set(x, y, z).normalize()

      // Bright late-morning storybook sky
      c.copy(MORNING_HORIZON).lerp(MORNING_MID, Math.min(1, t * 1.9))
      c.lerp(MORNING_TOP, Math.min(1, Math.max(0, (t - 0.04) / 0.5)))
      c.lerp(MORNING_DUSK, Math.max(0, 0.16 - t * 3.4))
      c.lerp(MORNING_PINK, Math.max(0, 0.2 - t) * 0.4)
      const dm = Math.max(0, v.dot(MORNING_SUN_DIR))
      c.lerp(MORNING_GLOW, Math.pow(dm, 40) * 0.32 + Math.pow(dm, 7) * 0.1)
      morning[i * 3] = c.r
      morning[i * 3 + 1] = c.g
      morning[i * 3 + 2] = c.b

      // Vivid pastel golden-hour sky
      c.copy(GOLDEN_HORIZON).lerp(GOLDEN_MID, Math.min(1, t * 2.1))
      c.lerp(GOLDEN_TOP, Math.min(1, Math.max(0, (t - 0.12) / 0.56)))
      c.lerp(GOLDEN_DUSK, Math.max(0, 0.32 - t * 2.4))
      c.lerp(GOLDEN_PINK, Math.max(0, 0.42 - t) * 0.32)
      const dg = Math.max(0, v.dot(GOLDEN_SUN_DIR))
      c.lerp(GOLDEN_GLOW, Math.pow(dg, 36) * 0.48 + Math.pow(dg, 5) * 0.22)
      golden[i * 3] = c.r
      golden[i * 3 + 1] = c.g
      golden[i * 3 + 2] = c.b

      // Cotton-candy twilight / starlight sky
      c.copy(TWILIGHT_HORIZON).lerp(TWILIGHT_MID, Math.min(1, t * 2.2))
      c.lerp(TWILIGHT_TOP, Math.min(1, Math.max(0, (t - 0.1) / 0.48)))
      c.lerp(TWILIGHT_DUSK, Math.max(0, 0.24 - t * 2.8))
      c.lerp(TWILIGHT_PINK, Math.max(0, 0.34 - t) * 0.28)
      const dtMoon = Math.max(0, v.dot(TWILIGHT_MOON_DIR))
      c.lerp(TWILIGHT_GLOW, Math.pow(dtMoon, 52) * 0.28 + Math.pow(dtMoon, 8) * 0.1)
      twilight[i * 3] = c.r
      twilight[i * 3 + 1] = c.g
      twilight[i * 3 + 2] = c.b
    }

    const [wm, wg, wt] = weightsFor(useChocoStore.getState().lightingMode)
    for (let i = 0; i < active.length; i++) {
      active[i] = morning[i] * wm + golden[i] * wg + twilight[i] * wt
    }
    geo.setAttribute('color', new BufferAttribute(active, 3))

    // Two star layers for gentle opposing twinkle
    const rand = seeded(90210)
    const makeStars = (n: number, r: number) => {
      const pts = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) {
        const theta = rand() * Math.PI * 2
        const elev = 0.14 + Math.pow(rand(), 0.72) * 0.84
        const phi = Math.acos(elev)
        pts[i * 3] = r * Math.sin(phi) * Math.cos(theta)
        pts[i * 3 + 1] = r * Math.cos(phi)
        pts[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)
      }
      const g = new BufferGeometry()
      g.setAttribute('position', new BufferAttribute(pts, 3))
      g.computeBoundingSphere()
      return g
    }

    const ffCount = 110
    const ffBase = new Float32Array(ffCount * 3)
    const ffPos = new Float32Array(ffCount * 3)
    const [mx, mz] = MOUNTAIN_CENTER
    for (let i = 0; i < ffCount; i++) {
      let fx: number
      let fy: number
      let fz: number
      if (i < 22) {
        // Cozy cluster drifting around Cherry Summit overlook
        const a = rand() * Math.PI * 2
        const rad = 6 + rand() * 34
        fx = mx - 18 + Math.cos(a) * rad
        fz = mz - 16 + Math.sin(a) * rad
        fy = 96 + rand() * 14
      } else {
        const a = rand() * Math.PI * 2
        const rad = Math.sqrt(rand()) * 0.78
        fx = Math.cos(a) * rad * ISLAND_HALF_X
        fz = Math.sin(a) * rad * ISLAND_HALF_Z
        const h = getTerrainHeight(fx, fz)
        fy = Math.max(3, h) + 2.5 + rand() * 9.5
      }
      ffBase[i * 3] = ffPos[i * 3] = fx
      ffBase[i * 3 + 1] = ffPos[i * 3 + 1] = fy
      ffBase[i * 3 + 2] = ffPos[i * 3 + 2] = fz
    }
    const ffGeo = new BufferGeometry()
    ffGeo.setAttribute('position', new BufferAttribute(ffPos, 3))
    ffGeo.computeBoundingSphere()

    return {
      geometry: geo,
      morningColors: morning,
      goldenColors: golden,
      twilightColors: twilight,
      starGeoA: makeStars(230, 2120),
      starGeoB: makeStars(190, 2060),
      crescentGeo: createCrescentGeometry(78),
      dotTexture: createSoftDotTexture(),
      fireflyGeo: ffGeo,
      fireflyBase: ffBase,
    }
  }, [])

  useEffect(() => {
    return () => {
      geometry.dispose()
      starGeoA.dispose()
      starGeoB.dispose()
      crescentGeo.dispose()
      dotTexture.dispose()
      fireflyGeo.dispose()
    }
  }, [geometry, starGeoA, starGeoB, crescentGeo, dotTexture, fireflyGeo])

  const moonPos = useMemo<[number, number, number]>(() => {
    const p = TWILIGHT_MOON_DIR.clone().multiplyScalar(1760)
    return [p.x, p.y, p.z]
  }, [])

  const moonRot = useMemo<[number, number, number]>(() => {
    const yaw = Math.atan2(-TWILIGHT_MOON_DIR.x, -TWILIGHT_MOON_DIR.z)
    const pitch = Math.asin(TWILIGHT_MOON_DIR.y)
    return [pitch, yaw, 0.28]
  }, [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    clockRef.current += dt
    const t = clockRef.current

    const target = weightsFor(useChocoStore.getState().lightingMode)
    const cur = weightsRef.current
    const alpha = 1 - Math.exp(-3.0 * dt)
    let changed = false
    for (let i = 0; i < 3; i++) {
      if (cur[i] !== target[i]) {
        let next = cur[i] + (target[i] - cur[i]) * alpha
        if (Math.abs(target[i] - next) < 0.001) next = target[i]
        cur[i] = next
        changed = true
      }
    }

    if (changed) {
      const attr = geometry.getAttribute('color') as BufferAttribute
      const arr = attr.array as Float32Array
      const [wm, wg, wt] = cur
      for (let i = 0; i < arr.length; i++) {
        arr[i] = morningColors[i] * wm + goldenColors[i] * wg + twilightColors[i] * wt
      }
      attr.needsUpdate = true
    }

    const wt = cur[2]
    const wg = cur[1]
    if (starMatARef.current) {
      const vis = wt > 0.02
      starMatARef.current.visible = vis
      if (vis) starMatARef.current.opacity = wt * (0.68 + 0.28 * Math.sin(t * 1.9))
    }
    if (starMatBRef.current) {
      const vis = wt > 0.02
      starMatBRef.current.visible = vis
      if (vis) starMatBRef.current.opacity = wt * (0.64 + 0.3 * Math.cos(t * 2.5 + 1.1))
    }
    if (moonMatRef.current) {
      moonMatRef.current.visible = wt > 0.02
      moonMatRef.current.opacity = wt * 0.96
    }
    if (moonHaloMatRef.current) {
      moonHaloMatRef.current.visible = wt > 0.02
      moonHaloMatRef.current.opacity = wt * 0.42
    }

    const ffStrength = Math.min(1, wt + wg * 0.28)
    if (fireflyMatRef.current) {
      const vis = ffStrength > 0.03
      fireflyMatRef.current.visible = vis
      if (vis) {
        fireflyMatRef.current.opacity = ffStrength * (0.72 + 0.22 * Math.sin(t * 2.4))
        const attr = fireflyGeo.getAttribute('position') as BufferAttribute
        const arr = attr.array as Float32Array
        const count = arr.length / 3
        for (let i = 0; i < count; i++) {
          const ph = i * 1.73
          arr[i * 3] = fireflyBase[i * 3] + Math.sin(t * 0.55 + ph) * 2.6
          arr[i * 3 + 1] = fireflyBase[i * 3 + 1] + Math.sin(t * 1.1 + ph * 1.4) * 1.5
          arr[i * 3 + 2] = fireflyBase[i * 3 + 2] + Math.cos(t * 0.48 + ph * 0.9) * 2.6
        }
        attr.needsUpdate = true
      }
    }
  })

  const startTwilight = initWeights[2]

  return (
    <>
      <mesh geometry={geometry} renderOrder={-10}>
        <meshBasicMaterial vertexColors side={BackSide} fog={false} depthWrite={false} />
      </mesh>

      <points geometry={starGeoA} renderOrder={-9} frustumCulled={false}>
        <pointsMaterial
          ref={starMatARef}
          color={candy.twilightStar}
          map={dotTexture}
          size={18}
          sizeAttenuation
          transparent
          opacity={startTwilight * 0.85}
          visible={startTwilight > 0.02}
          fog={false}
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </points>
      <points geometry={starGeoB} renderOrder={-9} frustumCulled={false}>
        <pointsMaterial
          ref={starMatBRef}
          color={candy.twilightMoonGlow}
          map={dotTexture}
          size={13}
          sizeAttenuation
          transparent
          opacity={startTwilight * 0.78}
          visible={startTwilight > 0.02}
          fog={false}
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </points>

      <group position={moonPos} rotation={moonRot} renderOrder={-8}>
        <mesh>
          <planeGeometry args={[420, 420]} />
          <meshBasicMaterial
            ref={moonHaloMatRef}
            color={candy.twilightMoonGlow}
            map={dotTexture}
            transparent
            opacity={startTwilight * 0.42}
            visible={startTwilight > 0.02}
            fog={false}
            depthWrite={false}
            blending={AdditiveBlending}
          />
        </mesh>
        <mesh geometry={crescentGeo} position={[0, 0, 1]}>
          <meshBasicMaterial
            ref={moonMatRef}
            color={candy.twilightMoon}
            transparent
            opacity={startTwilight * 0.96}
            visible={startTwilight > 0.02}
            fog={false}
            depthWrite={false}
          />
        </mesh>
      </group>

      <points geometry={fireflyGeo} frustumCulled={false}>
        <pointsMaterial
          ref={fireflyMatRef}
          color={candy.fireflyGlow}
          map={dotTexture}
          size={3.1}
          sizeAttenuation
          transparent
          opacity={startTwilight * 0.85}
          visible={startTwilight > 0.02}
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </points>
    </>
  )
}
