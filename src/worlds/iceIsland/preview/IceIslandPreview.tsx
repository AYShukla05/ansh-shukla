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
  NormalBlending,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three'
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion'
import { GROUND_Y } from './previewConfig'
import { MiniTerrain } from './MiniTerrain'
import { MiniLandmarks } from './MiniLandmarks'

function hash(n: number): number {
  return ((Math.sin(n * 127.1 + 311.7) * 43758.5453) % 1 + 1) % 1
}

// Deep arctic twilight sky wall inside the far hemisphere of the globe,
// fading smoothly to GlassSphere's #0a0b0f background at the silhouette edge
// so the upper dome reads as a starry polar night sky with zero harsh seam.
const TWILIGHT_VERTEX = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const TWILIGHT_FRAGMENT = `
  varying vec3 vDir;
  void main() {
    float y = clamp(vDir.y, -1.0, 1.0);
    vec3 deepNight = vec3(0.012, 0.025, 0.07);
    vec3 polarNight = vec3(0.022, 0.08, 0.2);
    vec3 arcticHorizon = vec3(0.05, 0.26, 0.44);

    float band = smoothstep(-0.24, 0.16, y) * (1.0 - smoothstep(0.28, 0.88, y));
    float northBias = smoothstep(-0.4, 0.72, -vDir.z);
    vec3 col = mix(deepNight, polarNight, smoothstep(-0.34, 0.25, y));
    col = mix(col, arcticHorizon, band * (0.55 + 0.45 * northBias));
    col += vec3(0.04, 0.34, 0.32) * band * northBias * 0.85;
    // Soft luminous moon corona in the NW polar sky
    vec3 moonDir = normalize(vec3(-0.56, 0.62, -0.55));
    float m = max(dot(normalize(vDir), moonDir), 0.0);
    col += vec3(0.75, 0.92, 1.0) * (pow(m, 18.0) * 0.28 + pow(m, 6.0) * 0.12);
    gl_FragColor = vec4(col, 1.0);
  }
`

// Soft gossamer Aurora Australis curtain shader (additive light, feathered edges,
// multi-octave FBM vertical rays — zero hard edges or paper cutouts).
const SILK_AURORA_VERTEX = `
  uniform float uTime;
  uniform float uSeed;
  varying vec2 vUv;
  varying float vFold;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float p1 = uv.x * 11.0 + uTime * 0.62 + uSeed;
    float p2 = uv.x * 23.0 - uTime * 0.44 + uSeed * 1.9;
    float p3 = uv.x * 5.0 + uTime * 0.25 + uSeed * 0.7;

    float fold = sin(p1) * 0.075 + cos(p2) * 0.034;
    pos.z += fold * (0.28 + uv.y * 0.72);
    pos.x += (cos(p1 * 0.68) * 0.05 + sin(p3) * 0.055) * (0.25 + uv.y * 0.75);
    pos.y += sin(p3 + uv.x * 4.0) * 0.022 * (1.0 - uv.y * 0.45);

    vFold = clamp(0.5 + 0.5 * cos(p1 + sin(p2) * 0.5), 0.001, 1.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`

const SILK_AURORA_FRAGMENT = `
  uniform float uTime;
  uniform float uSeed;
  uniform float uOpacity;
  uniform vec3 uColorLow;
  uniform vec3 uColorMid;
  uniform vec3 uColorHigh;
  uniform vec3 uColorRose;
  varying vec2 vUv;
  varying float vFold;

  float h2(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(h2(i), h2(i + vec2(1.0, 0.0)), u.x),
      mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    float coarse = noise(vec2(vUv.x * 16.0 - uTime * 0.16 + uSeed, vUv.y * 0.7));
    float midRays = noise(vec2(vUv.x * 44.0 + uTime * 0.24 + uSeed * 2.1, vUv.y * 1.1));
    float fineRays = noise(vec2(vUv.x * 92.0 - uTime * 0.34 + uSeed * 3.7, vUv.y * 0.4));
    float rays = smoothstep(0.24, 0.92, coarse * 0.40 + midRays * 0.34 + fineRays * 0.34);

    float crease = mix(0.45, 1.38, pow(max(vFold, 0.001), 1.55));
    float bottomGlow = smoothstep(0.0, 0.12, vUv.y);
    float lowerRim = smoothstep(0.02, 0.11, vUv.y) * (1.0 - smoothstep(0.11, 0.28, vUv.y));
    float topFade = pow(max(1.0 - vUv.y, 0.001), 1.75);
    float edgeX = smoothstep(0.0, 0.22, vUv.x) * (1.0 - smoothstep(0.78, 1.0, vUv.x));

    float lateral = 0.5 + 0.5 * sin(vUv.x * 8.0 + uTime * 0.15 + uSeed * 2.0);
    vec3 upperCol = mix(uColorHigh, uColorRose, lateral * 0.58);

    vec3 col = mix(uColorLow, uColorMid, smoothstep(0.08, 0.36, vUv.y));
    col = mix(col, upperCol, smoothstep(0.36, 0.84, vUv.y));
    col += uColorRose * smoothstep(0.55, 0.95, vUv.y) * 0.16;

    float vProf = bottomGlow * topFade + lowerRim * 0.36;
    float alpha = clamp(rays * crease * edgeX * vProf * uOpacity, 0.0, 0.82);
    gl_FragColor = vec4(max(col * (1.15 + rays * 0.65 + lowerRim * 0.32), vec3(0.0)), alpha);
  }
`

const SOFT_PARTICLE_VERTEX = `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uFallSpeed;
  uniform float uTwinkleSpeed;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    vec3 pos = position;
    float alpha = 0.85;
    if (uFallSpeed > 0.0) {
      float fall = fract(aPhase + uTime * uFallSpeed);
      pos.y = 1.28 - fall * 1.78;
      pos.x += sin(uTime * 0.95 + aPhase * 12.0) * 0.045;
      pos.z += cos(uTime * 0.82 + aPhase * 9.0) * 0.045;
      alpha = sin(fall * 3.14159265) * 0.68;
    } else {
      alpha = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(uTime * uTwinkleSpeed + aPhase * 18.84), 2.0);
    }
    vAlpha = alpha;
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = clamp(aSize * (3.6 / max(1.0, -mvPos.z)), 1.0, 4.0);
    gl_Position = projectionMatrix * mvPos;
  }
`

const SOFT_PARTICLE_FRAGMENT = `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 d = gl_PointCoord - vec2(0.5);
    float r = length(d) * 2.0;
    if (r >= 0.99) discard;
    float glow = exp(-r * r * 6.4);
    gl_FragColor = vec4(vColor, clamp(glow * vAlpha, 0.0, 1.0));
  }
`

function buildMiniRibbon(points: [number, number, number][], height: number, tiltOut = 0.14): BufferGeometry {
  const segsX = 72
  const segsY = 14
  const curve = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)))
  const spine = curve.getSpacedPoints(segsX)
  const vCount = (segsX + 1) * (segsY + 1)
  const positions = new Float32Array(vCount * 3)
  const uvs = new Float32Array(vCount * 2)
  const indices: number[] = []

  for (let ix = 0; ix <= segsX; ix++) {
    const u = ix / segsX
    const p = spine[ix]
    const radial = Math.hypot(p.x, p.z) || 1
    const nx = p.x / radial
    const nz = p.z / radial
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

function MiniTwilightBackdrop() {
  // Centered on CollectorPlinth's dome (y = 0.14) and clipped cleanly at the plinth bezel.
  const geo = useMemo(() => new SphereGeometry(1.59, 36, 24, 0, Math.PI * 2, 0, 2.04), [])
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: TWILIGHT_VERTEX,
        fragmentShader: TWILIGHT_FRAGMENT,
        side: BackSide,
        depthWrite: false,
      }),
    [],
  )

  useEffect(() => {
    return () => {
      geo.dispose()
      mat.dispose()
    }
  }, [geo, mat])

  return (
    <group>
      <mesh geometry={geo} material={mat} position={[0, 0.14, 0]} renderOrder={-5} />
      {/* Luminous silver polar moon (soft corona is rendered seamlessly inside TWILIGHT_FRAGMENT) */}
      <mesh position={[-0.72, 0.88, -0.78]}>
        <sphereGeometry args={[0.052, 16, 14]} />
        <meshBasicMaterial color="#f2fbff" toneMapped={false} />
      </mesh>
    </group>
  )
}

function MiniAuroraCurtains() {
  const matRefs = useRef<ShaderMaterial[]>([])
  const reducedMotion = usePrefersReducedMotion()

  const ribbons = useMemo(
    () => [
      {
        geometry: buildMiniRibbon(
          [
            [-1.02, 0.32, -0.22],
            [-0.6, 0.4, -0.74],
            [0.0, 0.48, -0.9],
            [0.6, 0.38, -0.72],
            [1.0, 0.3, -0.2],
          ],
          0.62,
          0.18,
        ),
        material: new ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uSeed: { value: 1.3 },
            uOpacity: { value: 1.18 },
            uColorLow: { value: new Color('#26f7be') },
            uColorMid: { value: new Color('#38bdf8') },
            uColorHigh: { value: new Color('#a855f7') },
            uColorRose: { value: new Color('#fb7185') },
          },
          vertexShader: SILK_AURORA_VERTEX,
          fragmentShader: SILK_AURORA_FRAGMENT,
          transparent: true,
          blending: AdditiveBlending,
          side: DoubleSide,
          depthWrite: false,
        }),
      },
      {
        geometry: buildMiniRibbon(
          [
            [-0.86, 0.44, 0.12],
            [-0.5, 0.52, -0.44],
            [-0.04, 0.58, -0.68],
            [0.48, 0.5, -0.46],
            [0.84, 0.42, 0.08],
          ],
          0.64,
          0.2,
        ),
        material: new ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uSeed: { value: 4.7 },
            uOpacity: { value: 0.96 },
            uColorLow: { value: new Color('#34f5c5') },
            uColorMid: { value: new Color('#60a5fa') },
            uColorHigh: { value: new Color('#c084fc') },
            uColorRose: { value: new Color('#fb7185') },
          },
          vertexShader: SILK_AURORA_VERTEX,
          fragmentShader: SILK_AURORA_FRAGMENT,
          transparent: true,
          blending: AdditiveBlending,
          side: DoubleSide,
          depthWrite: false,
        }),
      },
      {
        geometry: buildMiniRibbon(
          [
            [-0.74, 0.34, -0.58],
            [-0.18, 0.42, -0.98],
            [0.42, 0.38, -0.84],
            [0.84, 0.3, -0.42],
          ],
          0.74,
          0.12,
        ),
        material: new ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
            uSeed: { value: 8.1 },
            uOpacity: { value: 0.78 },
            uColorLow: { value: new Color('#38bdf8') },
            uColorMid: { value: new Color('#26f7be') },
            uColorHigh: { value: new Color('#e879f9') },
            uColorRose: { value: new Color('#fb7185') },
          },
          vertexShader: SILK_AURORA_VERTEX,
          fragmentShader: SILK_AURORA_FRAGMENT,
          transparent: true,
          blending: AdditiveBlending,
          side: DoubleSide,
          depthWrite: false,
        }),
      },
    ],
    [],
  )

  useEffect(() => {
    return () => {
      ribbons.forEach((r) => {
        r.geometry.dispose()
        r.material.dispose()
      })
    }
  }, [ribbons])

  useFrame(({ clock }) => {
    if (reducedMotion) return
    const t = clock.elapsedTime
    for (let i = 0; i < matRefs.current.length; i++) {
      if (matRefs.current[i]) {
        matRefs.current[i].uniforms.uTime.value = t
      }
    }
  })

  return (
    <group renderOrder={4}>
      {ribbons.map((r, idx) => (
        <mesh key={idx} geometry={r.geometry} renderOrder={4}>
          <primitive
            object={r.material}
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

function MiniSnowfallAndStars() {
  const starMatRef = useRef<ShaderMaterial>(null)
  const snowMatRef = useRef<ShaderMaterial>(null)
  const reducedMotion = usePrefersReducedMotion()

  const { starGeo, snowGeo } = useMemo(() => {
    const starCount = 110
    const sPos = new Float32Array(starCount * 3)
    const sSize = new Float32Array(starCount)
    const sPhase = new Float32Array(starCount)
    const sCol = new Float32Array(starCount * 3)

    for (let i = 0; i < starCount; i++) {
      const u = hash(i * 5 + 1) * Math.PI * 2
      const v = 0.2 + hash(i * 5 + 2) * 0.78
      const r = 1.32 + hash(i * 5 + 3) * 0.16
      const phi = Math.acos(v)
      sPos[i * 3] = r * Math.sin(phi) * Math.cos(u)
      sPos[i * 3 + 1] = r * Math.cos(phi)
      sPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(u)
      sSize[i] = 1.1 + hash(i * 5 + 4) * 1.3
      sPhase[i] = hash(i * 5 + 5)
      sCol[i * 3] = 0.85
      sCol[i * 3 + 1] = 0.94
      sCol[i * 3 + 2] = 1.0
    }

    const sg = new BufferGeometry()
    sg.setAttribute('position', new BufferAttribute(sPos, 3))
    sg.setAttribute('aSize', new BufferAttribute(sSize, 1))
    sg.setAttribute('aPhase', new BufferAttribute(sPhase, 1))
    sg.setAttribute('aColor', new BufferAttribute(sCol, 3))

    const snowCount = 72
    const nPos = new Float32Array(snowCount * 3)
    const nSize = new Float32Array(snowCount)
    const nPhase = new Float32Array(snowCount)
    const nCol = new Float32Array(snowCount * 3)

    for (let i = 0; i < snowCount; i++) {
      const a = hash(i * 7 + 11) * Math.PI * 2
      const rad = Math.sqrt(hash(i * 7 + 12)) * 1.16
      nPos[i * 3] = Math.cos(a) * rad
      nPos[i * 3 + 1] = -0.45 + hash(i * 7 + 13) * 1.68
      nPos[i * 3 + 2] = Math.sin(a) * rad
      nSize[i] = 1.0 + hash(i * 7 + 14) * 1.1
      nPhase[i] = hash(i * 7 + 15)
      const isAuroraDust = i % 4 === 0
      nCol[i * 3] = isAuroraDust ? 0.55 : 0.92
      nCol[i * 3 + 1] = isAuroraDust ? 0.96 : 0.97
      nCol[i * 3 + 2] = 1.0
    }

    const ng = new BufferGeometry()
    ng.setAttribute('position', new BufferAttribute(nPos, 3))
    ng.setAttribute('aSize', new BufferAttribute(nSize, 1))
    ng.setAttribute('aPhase', new BufferAttribute(nPhase, 1))
    ng.setAttribute('aColor', new BufferAttribute(nCol, 3))

    return { starGeo: sg, snowGeo: ng }
  }, [])

  const starMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uFallSpeed: { value: 0 }, uTwinkleSpeed: { value: 1.4 } },
        vertexShader: SOFT_PARTICLE_VERTEX,
        fragmentShader: SOFT_PARTICLE_FRAGMENT,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    [],
  )

  const snowMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uFallSpeed: { value: 0.065 }, uTwinkleSpeed: { value: 1.0 } },
        vertexShader: SOFT_PARTICLE_VERTEX,
        fragmentShader: SOFT_PARTICLE_FRAGMENT,
        transparent: true,
        blending: NormalBlending,
        depthWrite: false,
      }),
    [],
  )

  useEffect(() => {
    return () => {
      starGeo.dispose()
      snowGeo.dispose()
      starMat.dispose()
      snowMat.dispose()
    }
  }, [starGeo, snowGeo, starMat, snowMat])

  useFrame(({ clock }) => {
    if (reducedMotion) return
    const t = clock.elapsedTime
    if (starMatRef.current) starMatRef.current.uniforms.uTime.value = t
    if (snowMatRef.current) snowMatRef.current.uniforms.uTime.value = t
  })

  return (
    <group>
      <points geometry={starGeo} renderOrder={2}>
        <primitive object={starMat} ref={starMatRef} attach="material" />
      </points>
      <points geometry={snowGeo} renderOrder={5}>
        <primitive object={snowMat} ref={snowMatRef} attach="material" />
      </points>
    </group>
  )
}

/**
 * WorldHub collector snow-globe miniature for Ice Island — featuring a brushed-brass
 * basalt plinth, plush snowdrifts, Southern Alps Glacier Peak, cozy warm-lit Alpine Chalet,
 * Hearthfire Igloo Village, Hot Spring Camp, Aurora Observatory, snow-flocked pines,
 * belly-sliding Emperor Penguin & Explorer, and silky Aurora Australis curtains.
 */
export function IceIslandPreview() {
  return (
    <>
      <MiniTwilightBackdrop />
      <MiniSnowfallAndStars />
      <MiniAuroraCurtains />
      {/* Theatrical warm-hearth vs glacial-aurora practical light pools */}
      <pointLight position={[-0.38, -0.18, 0.14]} color="#ffab40" intensity={1.55} distance={1.5} decay={2} />
      <pointLight position={[0.62, -0.32, 0.45]} color="#ffbe55" intensity={0.8} distance={1.35} decay={2} />
      <pointLight position={[0.0, 0.42, -0.25]} color="#26f7be" intensity={2.1} distance={2.6} decay={2} />
      <group position={[0, GROUND_Y, 0]} rotation={[0, Math.PI, 0]}>
        <MiniTerrain />
        <MiniLandmarks />
      </group>
    </>
  )
}
