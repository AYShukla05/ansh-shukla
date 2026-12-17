import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  NormalBlending,
  ShaderMaterial,
} from 'three'
import { LAGOON_CENTER, LAGOON_RX, LAGOON_RZ, LAGOON_Y, SPAWN_POINT } from './islandConfig'
import { getTerrainHeight } from './terrainHeight'
import { ice } from './palette'

const DUST_COUNT = 210
const SPINDRIFT_COUNT = 240

function hash(n: number): number {
  return ((Math.sin(n * 127.1 + 311.7) * 43758.5453) % 1 + 1) % 1
}

const DUST_VERTEX = `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;
  uniform float uTime;
  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vColor = aColor;
    vec3 pos = position;
    pos.x += sin(uTime * 0.22 + aPhase * 6.2831) * 3.2;
    pos.z += cos(uTime * 0.18 + aPhase * 4.712) * 3.2;
    pos.y += sin(uTime * 0.35 + aPhase * 9.42) * 1.4;

    float osc = clamp(0.5 + 0.5 * sin(uTime * 1.45 + aPhase * 18.84), 0.001, 1.0);
    vTwinkle = 0.32 + 0.68 * pow(osc, 2.0);
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = clamp(aSize * (220.0 / max(12.0, -mvPos.z)), 1.5, 16.0);
    gl_Position = projectionMatrix * mvPos;
  }
`

const DUST_FRAGMENT = `
  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vec2 d = gl_PointCoord - vec2(0.5);
    float r = length(d) * 2.0;
    if (r >= 0.99) discard;
    float core = exp(-r * r * 5.2);
    float halo = pow(max(1.0 - r, 0.001), 2.4) * 0.45;
    float alpha = clamp((core + halo) * vTwinkle * 0.72, 0.0, 1.0);
    gl_FragColor = vec4(max(vColor * (1.05 + core * 0.55), vec3(0.0)), alpha);
  }
`

const SPINDRIFT_VERTEX = `
  attribute float aSize;
  attribute float aPhase;
  uniform float uTime;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    // Fast wind-swept polar drift across snow crests & frozen lagoon
    float drift = fract(aPhase + uTime * 0.085);
    pos.x += (drift - 0.5) * 90.0;
    pos.z += sin(uTime * 0.7 + aPhase * 12.0) * 5.0 + (drift - 0.5) * 28.0;
    pos.y += sin(drift * 6.28318 + uTime * 1.6) * 0.55;

    vAlpha = sin(drift * 3.14159265) * 0.55;
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = clamp(aSize * (240.0 / max(10.0, -mvPos.z)), 1.5, 14.0);
    gl_Position = projectionMatrix * mvPos;
  }
`

const SPINDRIFT_FRAGMENT = `
  varying float vAlpha;

  void main() {
    vec2 d = gl_PointCoord - vec2(0.5);
    // Horizontally elongated wind-streak silhouette
    float r = length(vec2(d.x * 1.35, d.y * 2.4));
    if (r >= 0.99) discard;
    float wisp = pow(max(1.0 - r, 0.001), 2.0);
    gl_FragColor = vec4(vec3(0.86, 0.95, 1.0), clamp(wisp * vAlpha, 0.0, 0.55));
  }
`

const LAGOON_REFLECTION_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const LAGOON_REFLECTION_FRAGMENT = `
  uniform float uTime;
  varying vec2 vUv;

  vec2 hash2(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return fract(sin(p) * 43758.5453);
  }

  // Distance to closest Voronoi cell ridge (safe non-negative edge field for ice pressure cracks)
  float iceCrackEdge(vec2 uv) {
    vec2 i = floor(uv);
    vec2 f = fract(uv);
    float d1 = 8.0;
    float d2 = 8.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y));
        vec2 o = hash2(i + g);
        vec2 r = g + o - f;
        float d = dot(r, r);
        if (d < d1) {
          d2 = d1;
          d1 = d;
        } else if (d < d2) {
          d2 = d;
        }
      }
    }
    return sqrt(max(d2, 0.0001)) - sqrt(max(d1, 0.0001));
  }

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float mask = smoothstep(1.0, 0.36, r);

    float waveA = sin(p.x * 5.2 + uTime * 0.42 + sin(p.y * 3.8 - uTime * 0.28) * 1.5);
    float waveB = cos(p.y * 6.5 - uTime * 0.35 + sin(p.x * 4.1 + uTime * 0.24) * 1.3);
    float ripple = sin((p.x * 16.0 + p.y * 12.0) + uTime * 0.65) * 0.5 + 0.5;

    float band = smoothstep(0.2, 0.95, 0.5 + 0.5 * (waveA * 0.6 + waveB * 0.4));
    vec3 skyBlue = vec3(0.38, 0.65, 0.98);
    vec3 violet = vec3(0.66, 0.33, 0.97);
    vec3 rose = vec3(0.95, 0.28, 0.58);
    vec3 mint = vec3(0.36, 0.92, 0.80);

    vec3 auroraCol = mix(skyBlue, violet, smoothstep(-0.6, 0.4, p.x));
    auroraCol = mix(auroraCol, rose, smoothstep(0.2, 0.9, p.y * 0.5 + 0.5) * 0.6);
    auroraCol = mix(auroraCol, mint, smoothstep(0.65, 0.98, ripple) * 0.35);

    // Primary and secondary glacial fracture veins + subtle frost mottling
    float warp = sin(p.x * 4.2 + p.y * 3.4) * 0.14;
    float crackMajor = 1.0 - smoothstep(0.012, 0.055, iceCrackEdge(vUv * 6.8 + vec2(warp, -warp)));
    float crackMinor = 1.0 - smoothstep(0.01, 0.042, iceCrackEdge(vUv * 15.5 + vec2(-warp, warp * 1.3)));
    float frostGrain = smoothstep(0.35, 0.95, sin(p.x * 26.0 + warp * 8.0) * cos(p.y * 24.0 - warp * 6.0) * 0.5 + 0.5);

    float crackIntensity = clamp(crackMajor * 0.85 + crackMinor * 0.42, 0.0, 1.0) * smoothstep(0.96, 0.28, r);
    vec3 crackCol = mix(vec3(0.68, 0.92, 1.0), vec3(0.45, 0.96, 0.86), band * 0.35);

    vec3 finalCol = auroraCol * (0.95 + band * 0.3) * (band * (0.08 + ripple * 0.055))
      + crackCol * crackIntensity * 0.22
      + vec3(0.75, 0.9, 1.0) * (frostGrain * 0.025 * mask);

    float alpha = clamp(
      mask * band * (0.075 + ripple * 0.055) + crackIntensity * 0.24 + frostGrain * 0.025 * mask,
      0.0,
      0.34
    );
    gl_FragColor = vec4(max(finalCol, vec3(0.0)), alpha);
  }
`

const MIST_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const MIST_FRAGMENT = `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uTint;
  varying vec2 vUv;

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = fract(sin(dot(i, vec2(12.9898, 78.233))) * 43758.5453);
    float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(12.9898, 78.233))) * 43758.5453);
    float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(12.9898, 78.233))) * 43758.5453);
    float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(12.9898, 78.233))) * 43758.5453);
    return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
  }

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float radial = smoothstep(1.0, 0.24, length(p));
    float wisp1 = noise2(vUv * 4.5 + vec2(uTime * 0.04, -uTime * 0.02));
    float wisp2 = noise2(vUv * 8.2 - vec2(uTime * 0.06, uTime * 0.03));
    float mist = smoothstep(0.35, 0.88, wisp1 * 0.6 + wisp2 * 0.4);
    gl_FragColor = vec4(uTint, clamp(radial * mist * uOpacity, 0.0, 0.45));
  }
`

export function AuroraAtmosphere() {
  const dustMatRef = useRef<ShaderMaterial>(null)
  const spindriftMatRef = useRef<ShaderMaterial>(null)
  const lagoonMatRef = useRef<ShaderMaterial>(null)
  const lagoonMistRef = useRef<ShaderMaterial>(null)
  const springMistRef = useRef<ShaderMaterial>(null)

  const dustGeo = useMemo(() => {
    const positions = new Float32Array(DUST_COUNT * 3)
    const sizes = new Float32Array(DUST_COUNT)
    const phases = new Float32Array(DUST_COUNT)
    const colors = new Float32Array(DUST_COUNT * 3)

    const palette = [
      new Color(ice.auroraEmerald),
      new Color(ice.auroraCyan),
      new Color('#e0f2fe'),
      new Color(ice.auroraViolet),
    ]

    for (let i = 0; i < DUST_COUNT; i++) {
      const x = (hash(i * 3 + 1) - 0.5) * 350
      const z = (hash(i * 3 + 2) - 0.5) * 310
      const baseY = Math.max(0.5, getTerrainHeight(x, z))
      const y = baseY + 2.2 + Math.pow(hash(i * 3 + 3), 0.75) * 30

      positions[i * 3] = x
      positions[i * 3 + 1] = y
      positions[i * 3 + 2] = z
      sizes[i] = 1.0 + hash(i * 5 + 7) * 1.4
      phases[i] = hash(i * 7 + 11)

      const c = palette[i % palette.length]
      colors[i * 3] = c.r
      colors[i * 3 + 1] = c.g
      colors[i * 3 + 2] = c.b
    }

    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(positions, 3))
    geo.setAttribute('aSize', new BufferAttribute(sizes, 1))
    geo.setAttribute('aPhase', new BufferAttribute(phases, 1))
    geo.setAttribute('aColor', new BufferAttribute(colors, 3))
    return geo
  }, [])

  const dustMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: DUST_VERTEX,
        fragmentShader: DUST_FRAGMENT,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    [],
  )

  const lagoonReflMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: LAGOON_REFLECTION_VERTEX,
        fragmentShader: LAGOON_REFLECTION_FRAGMENT,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    [],
  )

  const lagoonMistMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0.1 },
          uTint: { value: new Color('#bae6fd') },
        },
        vertexShader: MIST_VERTEX,
        fragmentShader: MIST_FRAGMENT,
        transparent: true,
        blending: NormalBlending,
        depthWrite: false,
      }),
    [],
  )

  const springMistMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0.24 },
          uTint: { value: new Color('#e0f2fe') },
        },
        vertexShader: MIST_VERTEX,
        fragmentShader: MIST_FRAGMENT,
        transparent: true,
        blending: NormalBlending,
        depthWrite: false,
      }),
    [],
  )

  const spindriftGeo = useMemo(() => {
    const positions = new Float32Array(SPINDRIFT_COUNT * 3)
    const sizes = new Float32Array(SPINDRIFT_COUNT)
    const phases = new Float32Array(SPINDRIFT_COUNT)
    for (let i = 0; i < SPINDRIFT_COUNT; i++) {
      const x = (hash(i * 4 + 13) - 0.5) * 320
      const z = (hash(i * 4 + 17) - 0.5) * 280
      const baseY = Math.max(0.4, getTerrainHeight(x, z))
      positions[i * 3] = x
      positions[i * 3 + 1] = baseY + 0.35 + hash(i * 4 + 19) * 2.2
      positions[i * 3 + 2] = z
      sizes[i] = 1.4 + hash(i * 6 + 23) * 1.8
      phases[i] = hash(i * 8 + 29)
    }
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(positions, 3))
    geo.setAttribute('aSize', new BufferAttribute(sizes, 1))
    geo.setAttribute('aPhase', new BufferAttribute(phases, 1))
    return geo
  }, [])

  const spindriftMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: SPINDRIFT_VERTEX,
        fragmentShader: SPINDRIFT_FRAGMENT,
        transparent: true,
        blending: NormalBlending,
        depthWrite: false,
      }),
    [],
  )

  useEffect(() => {
    return () => {
      dustGeo.dispose()
      dustMat.dispose()
      spindriftGeo.dispose()
      spindriftMat.dispose()
      lagoonReflMat.dispose()
      lagoonMistMat.dispose()
      springMistMat.dispose()
    }
  }, [dustGeo, dustMat, spindriftGeo, spindriftMat, lagoonReflMat, lagoonMistMat, springMistMat])

  const spawnGroundY = useMemo(() => getTerrainHeight(SPAWN_POINT[0], SPAWN_POINT[1]), [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (dustMatRef.current) dustMatRef.current.uniforms.uTime.value = t
    if (spindriftMatRef.current) spindriftMatRef.current.uniforms.uTime.value = t
    if (lagoonMatRef.current) lagoonMatRef.current.uniforms.uTime.value = t
    if (lagoonMistRef.current) lagoonMistRef.current.uniforms.uTime.value = t
    if (springMistRef.current) springMistRef.current.uniforms.uTime.value = t
  })

  return (
    <group>
      {/* Subtle crystalline diamond-dust motes shimmering in the polar twilight */}
      <points geometry={dustGeo} renderOrder={4}>
        <primitive object={dustMat} ref={dustMatRef} attach="material" />
      </points>

      {/* Wind-blown spindrift snow wisps skimming across terrain crests & frozen lagoon */}
      <points geometry={spindriftGeo} renderOrder={4}>
        <primitive object={spindriftMat} ref={spindriftMatRef} attach="material" />
      </points>

      {/* Subtle aurora reflection mirrored across the Frozen Lagoon */}
      <mesh
        position={[LAGOON_CENTER[0], LAGOON_Y + 0.06, LAGOON_CENTER[1]]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[LAGOON_RX * 0.93, LAGOON_RZ * 0.93, 1]}
        renderOrder={2}
      >
        <circleGeometry args={[1, 48]} />
        <primitive object={lagoonReflMat} ref={lagoonMatRef} attach="material" />
      </mesh>

      {/* Light cool ice-mist wisp drifting above the Frozen Lagoon */}
      <mesh
        position={[LAGOON_CENTER[0], LAGOON_Y + 0.55, LAGOON_CENTER[1]]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[LAGOON_RX * 1.06, LAGOON_RZ * 1.06, 1]}
        renderOrder={3}
      >
        <planeGeometry args={[2, 2]} />
        <primitive object={lagoonMistMat} ref={lagoonMistRef} attach="material" />
      </mesh>

      {/* Soft geothermal mist drifting above the Hot Spring Basecamp tarn */}
      <mesh
        position={[SPAWN_POINT[0] + 10, spawnGroundY + 0.85, SPAWN_POINT[1] - 4]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[12, 12, 1]}
        renderOrder={3}
      >
        <planeGeometry args={[2, 2]} />
        <primitive object={springMistMat} ref={springMistRef} attach="material" />
      </mesh>
    </group>
  )
}
