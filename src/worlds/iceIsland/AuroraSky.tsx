import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  PointsMaterial,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three'
import { ice } from './palette'
import { useGameStore } from '../../store/useGameStore'
import { useIceShowcaseStore } from './iceShowcaseState'

const TOP = new Color(ice.skyZenith)
const MID = new Color(ice.skyMid)
const HORIZON = new Color(ice.skyHorizon)
const AURORA_HORIZON = new Color('#1b2a4f')
const MOON_DIR = new Vector3(-120, 180, 160).normalize()
const MOON_GLOW = new Color('#bae6fd')

const ALPEN_TOP = new Color('#1d274f')
const ALPEN_MID = new Color('#7e5279')
const ALPEN_HORIZON = new Color('#f29e74')
const ALPEN_SUN_DIR = new Vector3(-140, 62, 160).normalize()
const ALPEN_SUN_GLOW = new Color('#ffe0bd')

const SKY_DOME_VERTEX = `
  varying vec3 vDir;

  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SKY_DOME_FRAGMENT = `
  uniform float uAlpenglow;
  uniform vec3 uNightTop;
  uniform vec3 uNightMid;
  uniform vec3 uNightHorizon;
  uniform vec3 uNightNorthGlow;
  uniform vec3 uMoonDir;
  uniform vec3 uMoonGlow;
  uniform vec3 uAlpenTop;
  uniform vec3 uAlpenMid;
  uniform vec3 uAlpenHorizon;
  uniform vec3 uAlpenSunDir;
  uniform vec3 uAlpenSunGlow;
  varying vec3 vDir;

  void main() {
    vec3 v = normalize(vDir);
    float t = clamp(v.y, 0.0, 1.0);

    vec3 nightCol = mix(uNightHorizon, uNightMid, clamp(t * 2.1, 0.0, 1.0));
    nightCol = mix(nightCol, uNightTop, clamp((t - 0.12) / 0.55, 0.0, 1.0));
    float northGlow = max(0.0, v.z) * max(0.0, 1.0 - t * 3.2);
    nightCol = mix(nightCol, uNightNorthGlow, min(0.32, northGlow * 0.3));
    float moonDot = max(0.0, dot(v, uMoonDir));
    nightCol = mix(nightCol, uMoonGlow, pow(moonDot, 48.0) * 0.45 + pow(moonDot, 8.0) * 0.1);

    vec3 alpenCol = mix(uAlpenHorizon, uAlpenMid, clamp(t * 2.0, 0.0, 1.0));
    alpenCol = mix(alpenCol, uAlpenTop, clamp((t - 0.18) / 0.62, 0.0, 1.0));
    float sunDot = max(0.0, dot(v, uAlpenSunDir));
    alpenCol = mix(alpenCol, uAlpenSunGlow, pow(sunDot, 22.0) * 0.52 + pow(sunDot, 4.0) * 0.16);

    vec3 col = mix(nightCol, alpenCol, uAlpenglow);
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  }
`

function buildCurtainGeometry(
  points: [number, number, number][],
  height: number,
  segsX = 140,
  segsY = 18,
  tiltOut = 0.1,
): BufferGeometry {
  const curve = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)))
  const spine = curve.getSpacedPoints(segsX)

  const vertexCount = (segsX + 1) * (segsY + 1)
  const positions = new Float32Array(vertexCount * 3)
  const uvs = new Float32Array(vertexCount * 2)
  const indices: number[] = []

  for (let ix = 0; ix <= segsX; ix++) {
    const u = ix / segsX
    const p = spine[ix]
    const radialLen = Math.hypot(p.x, p.z) || 1
    const nx = p.x / radialLen
    const nz = p.z / radialLen
    for (let iy = 0; iy <= segsY; iy++) {
      const v = iy / segsY
      const idx = ix * (segsY + 1) + iy
      const lean = v * v * height * tiltOut
      positions[idx * 3] = p.x - nx * lean
      positions[idx * 3 + 1] = p.y + v * height
      positions[idx * 3 + 2] = p.z - nz * lean
      uvs[idx * 2] = u
      uvs[idx * 2 + 1] = v
    }
  }

  for (let ix = 0; ix < segsX; ix++) {
    for (let iy = 0; iy < segsY; iy++) {
      const a = ix * (segsY + 1) + iy
      const b = (ix + 1) * (segsY + 1) + iy
      const c = (ix + 1) * (segsY + 1) + iy + 1
      const d = ix * (segsY + 1) + iy + 1
      indices.push(a, b, d, b, c, d)
    }
  }

  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(positions, 3))
  geo.setAttribute('uv', new BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

const AURORA_VERTEX = `
  uniform float uTime;
  uniform float uWaveSpeed;
  uniform float uSeed;
  varying vec2 vUv;
  varying float vFold;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float p1 = uv.x * 13.0 + uTime * uWaveSpeed + uSeed;
    float p2 = uv.x * 27.0 - uTime * uWaveSpeed * 0.72 + uSeed * 1.9;
    float p3 = uv.x * 5.0 + uTime * uWaveSpeed * 0.32 + uSeed * 0.7;

    float foldWave = sin(p1) * 32.0 + cos(p2) * 14.0;
    pos.z += foldWave * (0.28 + uv.y * 0.72);
    pos.x += (cos(p1 * 0.68) * 18.0 + sin(p3) * 24.0) * (0.25 + uv.y * 0.75);
    pos.y += sin(p3 + uv.x * 4.0) * 9.0 * (1.0 - uv.y * 0.5);

    vFold = clamp(0.5 + 0.5 * cos(p1 + sin(p2) * 0.5), 0.001, 1.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`

const AURORA_FRAGMENT = `
  uniform float uTime;
  uniform float uSeed;
  uniform float uIntensity;
  uniform vec3 uColorLow;
  uniform vec3 uColorMid;
  uniform vec3 uColorHigh;
  uniform vec3 uColorRose;
  varying vec2 vUv;
  varying float vFold;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
  }

  void main() {
    float coarse = noise(vec2(vUv.x * 18.0 - uTime * 0.14 + uSeed, vUv.y * 0.65));
    float midRays = noise(vec2(vUv.x * 52.0 + uTime * 0.22 + uSeed * 2.1, vUv.y * 0.95 - uTime * 0.05));
    float fineRays = noise(vec2(vUv.x * 116.0 - uTime * 0.30 + uSeed * 3.7, vUv.y * 0.35));

    float rayPattern = smoothstep(0.30, 0.90, coarse * 0.38 + midRays * 0.36 + fineRays * 0.34);
    float creaseBoost = mix(0.55, 1.38, pow(max(vFold, 0.001), 1.55));

    float bottomEdge = smoothstep(0.0, 0.08, vUv.y);
    float lowerRim = smoothstep(0.01, 0.09, vUv.y) * (1.0 - smoothstep(0.09, 0.22, vUv.y));
    float topFade = pow(max(1.0 - vUv.y, 0.001), 1.45);
    float edgeFadeX = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));

    float lateralWave = 0.5 + 0.5 * sin(vUv.x * 9.0 + uTime * 0.12 + uSeed * 2.0);
    vec3 upperCol = mix(uColorHigh, uColorRose, lateralWave * 0.65);

    vec3 col = mix(uColorLow, uColorMid, smoothstep(0.07, 0.32, vUv.y));
    col = mix(col, upperCol, smoothstep(0.32, 0.78, vUv.y));
    col += uColorRose * smoothstep(0.50, 0.94, vUv.y) * 0.14;

    float verticalProfile = bottomEdge * topFade + lowerRim * 0.22;
    float alpha = clamp(rayPattern * creaseBoost * edgeFadeX * verticalProfile * uIntensity, 0.0, 0.74);
    float hdr = 0.92 + rayPattern * 0.68 + lowerRim * 0.24;
    gl_FragColor = vec4(max(col * hdr, vec3(0.0)), alpha);
  }
`

interface RibbonSpec {
  points: [number, number, number][]
  height: number
  seed: number
  speed: number
  intensity: number
  low: string
  mid: string
  high: string
  rose: string
  tiltOut?: number
}

const RIBBONS: RibbonSpec[] = [
  {
    points: [
      [-560, 44, 235],
      [-310, 50, 380],
      [-20, 56, 450],
      [270, 52, 385],
      [530, 44, 230],
    ],
    height: 225,
    seed: 1.3,
    speed: 0.28,
    intensity: 0.54,
    low: '#5eead4',
    mid: '#60a5fa',
    high: '#a855f7',
    rose: '#f43f8e',
    tiltOut: 0.12,
  },
  {
    points: [
      [-480, 58, -30],
      [-430, 64, 175],
      [-210, 70, 325],
      [110, 66, 340],
    ],
    height: 210,
    seed: 4.7,
    speed: 0.22,
    intensity: 0.44,
    low: '#6ee7b7',
    mid: '#818cf8',
    high: '#c084fc',
    rose: '#fb7185',
    tiltOut: 0.14,
  },
  {
    points: [
      [-340, 40, 435],
      [0, 46, 530],
      [350, 42, 465],
      [540, 38, 305],
    ],
    height: 240,
    seed: 8.2,
    speed: 0.19,
    intensity: 0.38,
    low: '#38bdf8',
    mid: '#a855f7',
    high: '#e879f9',
    rose: '#f43f8e',
    tiltOut: 0.08,
  },
]

const CRUX_STARS: [number, number, number, number][] = [
  [120, 560, 440, 5.2],
  [126, 630, 400, 4.6],
  [92, 596, 422, 4.4],
  [152, 602, 416, 4.2],
  [136, 578, 430, 3.0],
]

export function AuroraSky() {
  const matRefs = useRef<ShaderMaterial[]>([])
  const domeMatRef = useRef<ShaderMaterial>(null)
  const starMatRef = useRef<PointsMaterial>(null)
  const visitedCount = useGameStore((s) => s.visitedSectionIds.length)
  const surgeRef = useRef(0)
  const celebratedRef = useRef(false)
  const alpenglowRef = useRef(0)

  const domeGeo = useMemo(() => new SphereGeometry(1100, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.58), [])
  const domeMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uAlpenglow: { value: 0 },
          uNightTop: { value: TOP.clone() },
          uNightMid: { value: MID.clone() },
          uNightHorizon: { value: HORIZON.clone() },
          uNightNorthGlow: { value: AURORA_HORIZON.clone() },
          uMoonDir: { value: MOON_DIR.clone() },
          uMoonGlow: { value: MOON_GLOW.clone() },
          uAlpenTop: { value: ALPEN_TOP.clone() },
          uAlpenMid: { value: ALPEN_MID.clone() },
          uAlpenHorizon: { value: ALPEN_HORIZON.clone() },
          uAlpenSunDir: { value: ALPEN_SUN_DIR.clone() },
          uAlpenSunGlow: { value: ALPEN_SUN_GLOW.clone() },
        },
        vertexShader: SKY_DOME_VERTEX,
        fragmentShader: SKY_DOME_FRAGMENT,
        side: BackSide,
        fog: false,
        depthWrite: false,
      }),
    [],
  )

  const starGeo = useMemo(() => {
    const count = 720
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const u = ((Math.sin(i * 91.7) * 43758.5) % 1 + 1) % 1
      const v = ((Math.sin(i * 213.3 + 4.1) * 29183.1) % 1 + 1) % 1
      const theta = u * Math.PI * 2
      const phi = Math.acos(0.08 + v * 0.92)
      const r = 980
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      positions[i * 3 + 1] = r * Math.cos(phi)
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)
    }
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(positions, 3))
    return geo
  }, [])

  const starMat = useMemo(
    () =>
      new PointsMaterial({
        color: '#e0f2fe',
        size: 3.6,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.88,
        fog: false,
        depthWrite: false,
      }),
    [],
  )

  const curtains = useMemo(
    () =>
      RIBBONS.map((r) => ({
        geometry: buildCurtainGeometry(r.points, r.height, 140, 18, r.tiltOut ?? 0.1),
        material: new ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uWaveSpeed: { value: r.speed },
            uSeed: { value: r.seed },
            uIntensity: { value: r.intensity },
            uColorLow: { value: new Color(r.low) },
            uColorMid: { value: new Color(r.mid) },
            uColorHigh: { value: new Color(r.high) },
            uColorRose: { value: new Color(r.rose) },
          },
          vertexShader: AURORA_VERTEX,
          fragmentShader: AURORA_FRAGMENT,
          transparent: true,
          blending: AdditiveBlending,
          side: DoubleSide,
          depthWrite: false,
          fog: false,
        }),
      })),
    [],
  )

  useEffect(() => {
    return () => {
      domeGeo.dispose()
      domeMat.dispose()
      starGeo.dispose()
      starMat.dispose()
      curtains.forEach((c) => {
        c.geometry.dispose()
        c.material.dispose()
      })
    }
  }, [domeGeo, domeMat, starGeo, starMat, curtains])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    if (visitedCount >= 6) {
      if (!celebratedRef.current) {
        celebratedRef.current = true
        surgeRef.current = 1
      }
    } else {
      celebratedRef.current = false
      surgeRef.current = 0
    }
    if (surgeRef.current > 0) {
      surgeRef.current = Math.max(0, surgeRef.current - dt * 0.16)
    }

    const { liveKpIndex: liveKp, skyMood } = useIceShowcaseStore.getState()
    const targetAlpen = skyMood === 'alpenglow' ? 1 : 0
    alpenglowRef.current += (targetAlpen - alpenglowRef.current) * Math.min(1, dt * 1.8)
    const blend = alpenglowRef.current

    if (domeMatRef.current) {
      domeMatRef.current.uniforms.uAlpenglow.value = blend
    }
    if (starMatRef.current) {
      starMatRef.current.opacity = 0.88 - blend * 0.62
    }

    const t = clock.elapsedTime
    const permanentRichness = visitedCount >= 6 ? 0.08 : 0
    const kpBoost = liveKp !== null ? Math.min(0.24, Math.max(0, (liveKp - 1.5) * 0.048)) : 0
    const moodScale = 1 - blend * 0.54
    for (let i = 0; i < matRefs.current.length; i++) {
      const mat = matRefs.current[i]
      if (!mat) continue
      mat.uniforms.uTime.value = t
      mat.uniforms.uIntensity.value =
        (RIBBONS[i].intensity + surgeRef.current * 0.38 + permanentRichness + kpBoost) * moodScale
    }
  })

  return (
    <group>
      <mesh geometry={domeGeo} renderOrder={-20}>
        <primitive object={domeMat} ref={domeMatRef} attach="material" />
      </mesh>
      <points geometry={starGeo} renderOrder={-15}>
        <primitive object={starMat} ref={starMatRef} attach="material" />
      </points>
      {/* Southern Cross (Crux) constellation */}
      {CRUX_STARS.map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} renderOrder={-14}>
          <sphereGeometry args={[r, 8, 8]} />
          <meshBasicMaterial color="#f0f9ff" fog={false} />
        </mesh>
      ))}
      {/* Pale polar moon high in the NW sky */}
      <mesh position={[-320, 440, 420]} renderOrder={-14}>
        <sphereGeometry args={[19, 20, 16]} />
        <meshBasicMaterial color="#e0f2fe" fog={false} />
      </mesh>
      {/* Focused Aurora Australis curtains */}
      {curtains.map((c, idx) => (
        <mesh key={idx} geometry={c.geometry} renderOrder={-10}>
          <primitive
            object={c.material}
            ref={(m: ShaderMaterial | null) => {
              if (m) matRefs.current[idx] = m
            }}
            attach="material"
          />
        </mesh>
      ))}
    </group>
  )
}
