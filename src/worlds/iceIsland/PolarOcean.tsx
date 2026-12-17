import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, type Group, ShaderMaterial } from 'three'
import { SEA_LEVEL } from './islandConfig'
import { ice } from './palette'
import { useIceShowcaseStore } from './iceShowcaseState'

const OCEAN_VERTEX = `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const OCEAN_FRAGMENT = `
  uniform float uTime;
  uniform float uAlpenglow;
  uniform vec3 uDeepColor;
  uniform vec3 uCrestColor;
  uniform vec3 uFogColor;
  uniform vec3 uAlpenDeepColor;
  uniform vec3 uAlpenCrestColor;
  uniform vec3 uAlpenFogColor;
  varying vec3 vWorldPos;

  void main() {
    vec2 p = vWorldPos.xz;
    float distFromOrigin = length(p);

    // Multi-directional Southern Ocean swells
    float w1 = sin(p.x * 0.055 + p.y * 0.032 + uTime * 0.85);
    float w2 = cos(p.x * 0.038 - p.y * 0.064 + uTime * 0.62);
    float w3 = sin(p.x * 0.11 - p.y * 0.095 - uTime * 1.15);
    float swell = 0.5 + 0.5 * (w1 * 0.45 + w2 * 0.35 + w3 * 0.2);

    // Subtle twilight & aurora / alpenglow crest glint
    float glint = pow(clamp(swell, 0.001, 1.0), 4.0);
    float auroraDrift = 0.5 + 0.5 * sin(p.x * 0.009 + uTime * 0.22 + cos(p.y * 0.011 - uTime * 0.16));

    vec3 deep = mix(uDeepColor, uAlpenDeepColor, uAlpenglow);
    vec3 crest = mix(uCrestColor, uAlpenCrestColor, uAlpenglow);
    vec3 fogCol = mix(uFogColor, uAlpenFogColor, uAlpenglow);

    vec3 col = mix(deep, crest, swell * 0.55);
    vec3 nightTint = mix(vec3(0.14, 0.62, 0.68), vec3(0.32, 0.45, 0.85), auroraDrift);
    vec3 alpenTint = mix(vec3(0.96, 0.58, 0.45), vec3(0.98, 0.78, 0.56), auroraDrift);
    vec3 glintTint = mix(nightTint, alpenTint, uAlpenglow);
    col += glintTint * glint * mix(0.28, 0.36, uAlpenglow);

    // Gentle distant horizon blend so the sea meets the polar sky seamlessly
    float horizonFog = smoothstep(560.0, 1220.0, distFromOrigin);
    col = mix(col, fogCol, horizonFog);

    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  }
`

interface IceFloe {
  x: number
  z: number
  radius: number
  rotY: number
  phase: number
  sides: number
}

interface TabularBerg {
  x: number
  z: number
  w: number
  h: number
  d: number
  rotY: number
  phase: number
  type: 'tabular' | 'cathedral'
}

const ICEBERGS: TabularBerg[] = [
  // Mid-ring monumental icebergs visible from the shoreline
  { x: -340, z: 220, w: 48, h: 19, d: 34, rotY: 0.4, phase: 0.2, type: 'tabular' },
  { x: 350, z: 180, w: 42, h: 24, d: 32, rotY: -0.7, phase: 1.4, type: 'cathedral' },
  { x: 310, z: -260, w: 54, h: 16, d: 38, rotY: 1.1, phase: 2.3, type: 'tabular' },
  { x: -310, z: -240, w: 38, h: 26, d: 28, rotY: 2.0, phase: 3.1, type: 'cathedral' },
  { x: 18, z: -360, w: 60, h: 17, d: 34, rotY: 0.2, phase: 4.0, type: 'tabular' },
  { x: -165, z: 365, w: 44, h: 28, d: 30, rotY: -1.3, phase: 5.2, type: 'cathedral' },
  { x: 195, z: 350, w: 52, h: 18, d: 36, rotY: 0.85, phase: 2.9, type: 'tabular' },
  { x: -275, z: 85, w: 26, h: 21, d: 22, rotY: 0.6, phase: 1.7, type: 'cathedral' },
  { x: 268, z: -72, w: 32, h: 15, d: 24, rotY: -0.4, phase: 3.8, type: 'tabular' },
  { x: -95, z: -275, w: 24, h: 22, d: 20, rotY: 1.5, phase: 0.9, type: 'cathedral' },
  // Outer Antarctic horizon pack-ice shelves & towering distant tabular bergs
  { x: -580, z: -120, w: 96, h: 32, d: 62, rotY: 0.3, phase: 0.7, type: 'tabular' },
  { x: -520, z: 390, w: 72, h: 42, d: 52, rotY: 1.2, phase: 2.1, type: 'cathedral' },
  { x: 560, z: -40, w: 110, h: 30, d: 68, rotY: -0.8, phase: 3.5, type: 'tabular' },
  { x: 480, z: -430, w: 84, h: 36, d: 56, rotY: 0.9, phase: 4.8, type: 'tabular' },
  { x: 160, z: -560, w: 92, h: 28, d: 58, rotY: -0.2, phase: 1.9, type: 'tabular' },
  { x: -280, z: -540, w: 68, h: 40, d: 46, rotY: 2.4, phase: 5.5, type: 'cathedral' },
  { x: 520, z: 360, w: 78, h: 38, d: 54, rotY: -1.5, phase: 2.6, type: 'cathedral' },
  { x: -640, z: -380, w: 88, h: 29, d: 56, rotY: 0.65, phase: 3.3, type: 'tabular' },
  { x: 660, z: -280, w: 74, h: 44, d: 48, rotY: -2.1, phase: 0.4, type: 'cathedral' },
  { x: -40, z: -680, w: 115, h: 34, d: 64, rotY: 0.15, phase: 4.2, type: 'tabular' },
]

interface WhaleSpec {
  cx: number
  cz: number
  rx: number
  rz: number
  speed: number
  phase: number
  scale: number
}

const WHALES: WhaleSpec[] = [
  { cx: -290, cz: 35, rx: 46, rz: 36, speed: 0.11, phase: 0.4, scale: 1.35 },
  { cx: 265, cz: -135, rx: 42, rz: 48, speed: 0.095, phase: 3.2, scale: 1.2 },
]

function SouthernOceanWhale({ cx, cz, rx, rz, speed, phase, scale }: WhaleSpec) {
  const whaleRef = useRef<Group>(null)
  const wakeRef = useRef<Group>(null)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const orbit = t * speed + phase
    const x = cx + Math.cos(orbit) * rx
    const z = cz + Math.sin(orbit) * rz
    const vx = -Math.sin(orbit) * rx * speed
    const vz = Math.cos(orbit) * rz * speed
    const heading = Math.atan2(vx, vz)

    // Periodic graceful rise & tail-fluke dive every ~13s
    const cycle = Math.sin(t * 0.48 + phase * 1.7)
    const archPitch = Math.cos(t * 0.48 + phase * 1.7) * 0.36
    const y = SEA_LEVEL - 2.6 + Math.max(-1.6, cycle * 4.4)

    if (whaleRef.current) {
      whaleRef.current.position.set(x, y, z)
      whaleRef.current.rotation.set(-archPitch, heading, 0)
    }
    if (wakeRef.current) {
      const surfaceMix = Math.max(0, 1 - Math.abs(y - SEA_LEVEL) / 2.8)
      wakeRef.current.position.set(x, SEA_LEVEL + 0.14, z)
      wakeRef.current.rotation.y = heading
      const ringScale = 0.7 + surfaceMix * 1.25
      wakeRef.current.scale.set(ringScale, 1, ringScale)
      wakeRef.current.visible = surfaceMix > 0.05
    }
  })

  return (
    <group>
      <group ref={whaleRef} scale={scale}>
        {/* Streamlined dark slate humpback back & dorsal ridge */}
        <mesh scale={[0.95, 0.78, 2.8]} castShadow>
          <sphereGeometry args={[2.1, 14, 10]} />
          <meshStandardMaterial color="#1e293b" roughness={0.42} />
        </mesh>
        {/* Swept white-rimmed pectoral fins */}
        <mesh position={[2.2, -0.35, 0.8]} rotation={[0.1, -0.45, -0.22]} scale={[2.6, 0.18, 0.75]}>
          <sphereGeometry args={[1, 8, 6]} />
          <meshStandardMaterial color="#475569" roughness={0.5} />
        </mesh>
        <mesh position={[-2.2, -0.35, 0.8]} rotation={[0.1, 0.45, 0.22]} scale={[2.6, 0.18, 0.75]}>
          <sphereGeometry args={[1, 8, 6]} />
          <meshStandardMaterial color="#475569" roughness={0.5} />
        </mesh>
        {/* Tail fluke */}
        <mesh position={[0, 0.15, -5.8]} rotation={[0.15, 0, 0]} scale={[2.8, 0.16, 1.05]}>
          <boxGeometry args={[1.4, 1, 1]} />
          <meshStandardMaterial color="#0f172a" roughness={0.48} />
        </mesh>
      </group>
      <group ref={wakeRef}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[3.2, 5.1, 24]} />
          <meshBasicMaterial color="#e0f2fe" transparent opacity={0.42} depthWrite={false} />
        </mesh>
      </group>
    </group>
  )
}

export function PolarOcean() {
  const floeGroupRef = useRef<Group>(null)
  const bergGroupRef = useRef<Group>(null)
  const oceanMatRef = useRef<ShaderMaterial>(null)
  const alpenRef = useRef(0)

  const oceanMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uAlpenglow: { value: 0 },
          uDeepColor: { value: new Color('#051428') },
          uCrestColor: { value: new Color(ice.oceanSurface) },
          uFogColor: { value: new Color(ice.fogSky) },
          uAlpenDeepColor: { value: new Color('#1e1633') },
          uAlpenCrestColor: { value: new Color('#684369') },
          uAlpenFogColor: { value: new Color('#583d5e') },
        },
        vertexShader: OCEAN_VERTEX,
        fragmentShader: OCEAN_FRAGMENT,
      }),
    [],
  )

  useEffect(() => () => oceanMat.dispose(), [oceanMat])

  const floes = useMemo<IceFloe[]>(() => {
    const out: IceFloe[] = []
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2 + Math.sin(i * 3.1) * 0.14
      const dist = 280 + (i % 6) * 38 + Math.sin(i * 7.3) * 18
      out.push({
        x: Math.cos(a) * dist * 1.1,
        z: Math.sin(a) * dist * 0.94,
        radius: 5.5 + (i % 5) * 3.2,
        rotY: i * 1.1,
        phase: i * 0.85,
        sides: 5 + (i % 3),
      })
    }
    return out
  }, [])

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime
    const dt = Math.min(delta, 0.05)
    const targetAlpen = useIceShowcaseStore.getState().skyMood === 'alpenglow' ? 1 : 0
    alpenRef.current += (targetAlpen - alpenRef.current) * Math.min(1, dt * 1.8)

    if (oceanMatRef.current) {
      oceanMatRef.current.uniforms.uTime.value = t
      oceanMatRef.current.uniforms.uAlpenglow.value = alpenRef.current
    }
    if (floeGroupRef.current) {
      floeGroupRef.current.children.forEach((child, idx) => {
        const f = floes[idx]
        if (!f) return
        child.position.y = SEA_LEVEL + 0.14 + Math.sin(t * 0.72 + f.phase) * 0.14
        child.rotation.z = Math.sin(t * 0.45 + f.phase) * 0.03
      })
    }
    if (bergGroupRef.current) {
      bergGroupRef.current.children.forEach((child, idx) => {
        const b = ICEBERGS[idx]
        if (!b) return
        child.position.y = SEA_LEVEL + Math.sin(t * 0.35 + b.phase) * 0.24
        child.rotation.z = Math.sin(t * 0.25 + b.phase) * 0.012
      })
    }
  })

  return (
    <group>
      {/* Animated Southern Ocean swells & aurora / alpenglow glints */}
      <mesh position={[0, SEA_LEVEL, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[1250, 72]} />
        <primitive object={oceanMat} ref={oceanMatRef} attach="material" />
      </mesh>

      {/* Breaching Antarctic whales cruising beyond the coastal brash ice */}
      {WHALES.map((w, idx) => (
        <SouthernOceanWhale key={idx} {...w} />
      ))}

      {/* Drifting pack-ice floes */}
      <group ref={floeGroupRef}>
        {floes.map((f, i) => (
          <group key={i} position={[f.x, SEA_LEVEL + 0.14, f.z]} rotation={[0, f.rotY, 0]}>
            <mesh receiveShadow castShadow>
              <cylinderGeometry args={[f.radius * 0.9, f.radius, 0.95, f.sides]} />
              <meshStandardMaterial color={ice.snowBright} roughness={0.72} />
            </mesh>
            <mesh position={[0, -0.35, 0]}>
              <cylinderGeometry args={[f.radius * 1.06, f.radius * 0.85, 0.45, f.sides]} />
              <meshStandardMaterial color={ice.glacierIce} roughness={0.22} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Monumental Antarctic Tabular & Cathedral Spire Icebergs */}
      <group ref={bergGroupRef}>
        {ICEBERGS.map((b, i) => (
          <group key={i} position={[b.x, SEA_LEVEL, b.z]} rotation={[0, b.rotY, 0]}>
            {b.type === 'tabular' ? (
              <>
                <mesh position={[0, 1.2, 0]}>
                  <cylinderGeometry args={[b.w * 0.56, b.w * 0.62, 3.2, 7]} />
                  <meshStandardMaterial color={ice.glacierDeep} roughness={0.24} />
                </mesh>
                <mesh position={[0, b.h * 0.45, 0]} castShadow receiveShadow>
                  <cylinderGeometry args={[b.w * 0.46, b.w * 0.53, b.h * 0.85, 7]} />
                  <meshStandardMaterial color={ice.glacierIce} roughness={0.32} />
                </mesh>
                <mesh position={[0, b.h * 0.88, 0]} castShadow receiveShadow>
                  <cylinderGeometry args={[b.w * 0.44, b.w * 0.48, 2.2, 7]} />
                  <meshStandardMaterial color={ice.snowBright} roughness={0.86} />
                </mesh>
              </>
            ) : (
              <>
                <mesh position={[0, b.h * 0.44, 0]} rotation={[0.08, 0.4, -0.06]} castShadow receiveShadow>
                  <cylinderGeometry args={[2.2, b.w * 0.46, b.h, 6]} />
                  <meshPhysicalMaterial
                    color={ice.glacierIce}
                    emissive={ice.glacierDeep}
                    emissiveIntensity={0.18}
                    roughness={0.18}
                    clearcoat={0.8}
                  />
                </mesh>
                <mesh position={[b.w * 0.28, b.h * 0.28, b.d * 0.16]} rotation={[-0.14, 1.1, 0.16]} castShadow>
                  <cylinderGeometry args={[1.4, b.w * 0.28, b.h * 0.68, 5]} />
                  <meshStandardMaterial color={ice.lagoonIce} roughness={0.25} />
                </mesh>
                <mesh position={[-b.w * 0.22, 1.8, -b.d * 0.12]} receiveShadow>
                  <cylinderGeometry args={[b.w * 0.34, b.w * 0.4, 3.6, 6]} />
                  <meshStandardMaterial color={ice.snowBright} roughness={0.85} />
                </mesh>
              </>
            )}
          </group>
        ))}
      </group>
    </group>
  )
}
