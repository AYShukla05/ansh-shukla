import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  Color,
  DoubleSide,
  Group,
  MathUtils,
  MeshStandardMaterial,
  PlaneGeometry,
  ShaderMaterial,
} from 'three'
import type { ThreeEvent } from '@react-three/fiber'
import { WATER_LEVEL, WATERFALL_BOTTOM_Z, WATERFALL_TOP } from './islandConfig'
import { MOOD_PALETTES, orig } from './palette'
import { useOrigamiStore } from './origamiStore'
import { setWalkTarget } from './travelerState'
import { useGameStore } from '../../store/useGameStore'
import { stopOrigamiTour } from './tour'

const LAKE_VERT = `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec3 pos = position;
    vec4 wp = modelMatrix * vec4(pos, 1.0);
    float w = sin(wp.x * 0.14 + uTime * 0.9) * 0.055 + cos(wp.z * 0.17 - uTime * 0.8) * 0.045;
    wp.y += w;
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const LAKE_FRAG = `
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uHighlight;
  uniform float uLanternBoost;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  float lanternReflect(vec2 p, vec2 src, float radius, float timeVal) {
    vec2 d = p - src;
    // Slightly stretched along Z for gentle shimmering water reflection streak
    float dist = length(vec2(d.x * 1.15, d.y * 0.62));
    float ripples = 0.62 + 0.38 * sin(d.y * 2.8 - timeVal * 2.4 + sin(d.x * 1.7) * 0.8);
    return (1.0 - smoothstep(0.5, radius, dist)) * ripples;
  }

  void main() {
    vec2 p = vWorldPos.xz;
    float dCenter = length(p * vec2(0.85, 1.0));
    float grad = clamp(dCenter / 98.0, 0.0, 1.0);
    vec3 col = mix(uShallow, uDeep, smoothstep(0.05, 0.86, grad));

    // Delicate sleek Ukiyo-e horizontal ripple lines (replaces chunky oval blobs!)
    float rippleA = sin(p.y * 1.45 + sin(p.x * 0.22 + uTime * 0.45) * 1.35 - uTime * 0.75);
    float rippleB = sin(p.y * 2.65 - cos(p.x * 0.31 - uTime * 0.38) * 1.1 + uTime * 0.55);
    float fineCrest = smoothstep(0.92, 0.995, rippleA * 0.65 + rippleB * 0.35);
    float sheen = smoothstep(0.82, 0.985, sin(p.x * 0.18 + p.y * 0.92 - uTime * 0.6)) * 0.06;

    // Gentle concentric ripples around waterfall plunge pool + foamy spray ring
    float dFall = length(p - vec2(12.0, -28.0));
    float ringFade = 1.0 - smoothstep(1.2, 18.0, dFall);
    float fallFoam = ringFade * (0.45 + 0.55 * sin(dFall * 2.8 - uTime * 4.8));
    float fallWhiteCore = 1.0 - smoothstep(1.0, 7.2, dFall);

    // Warm shimmering reflections underneath key glowing landmarks & lantern piers
    float refl = 0.0;
    refl += lanternReflect(p, vec2(-33.0, 38.0), 10.0, uTime) * 0.6;   // Arrival gate
    refl += lanternReflect(p, vec2(-12.0, 24.0), 9.0, uTime) * 0.5;    // Central lotus landing
    refl += lanternReflect(p, vec2(5.5, -6.5), 10.5, uTime) * 0.55;    // Mid-canyon torii
    refl += lanternReflect(p, vec2(20.0, 44.0), 14.0, uTime) * 0.75;   // Contact market lanterns
    refl += lanternReflect(p, vec2(42.0, -6.0), 12.0, uTime) * 0.5;    // East barges
    refl += lanternReflect(p, vec2(45.0, 12.0), 12.0, uTime) * 0.5;    // East barges
    refl += lanternReflect(p, vec2(42.0, 28.0), 12.0, uTime) * 0.5;    // East barges
    vec3 warmReflColor = vec3(1.0, 0.68, 0.28);

    // Subtle distance edge blend so the far horizon lagoon softly hugs the fog
    col += uShallow * sheen;
    col = mix(col, uHighlight, fineCrest * 0.22);
    col = mix(col, vec3(0.84, 0.93, 0.98), clamp(fallFoam * 0.36 + fallWhiteCore * 0.5, 0.0, 0.8));
    col += warmReflColor * clamp(refl, 0.0, 1.0) * (0.14 + uLanternBoost * 0.14);

    gl_FragColor = vec4(col, 0.96);
  }
`

const FALL_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const FALL_FRAG = `
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    float stripe = sin(vUv.x * 28.0) * 0.5 + 0.5;
    float fall = sin((vUv.y * 15.0 + uTime * 5.6) + sin(vUv.x * 20.0) * 0.5);
    float foam = smoothstep(0.32, 0.92, fall * (0.55 + stripe * 0.45));
    float edgeFade = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
    vec3 deepCyan = vec3(0.22, 0.52, 0.72);
    vec3 whiteFoam = vec3(0.96, 0.94, 0.88);
    vec3 col = mix(deepCyan, whiteFoam, foam * 0.85 + smoothstep(0.86, 1.0, vUv.y) * 0.45 + (1.0 - smoothstep(0.0, 0.26, vUv.y)) * 0.65);
    gl_FragColor = vec4(col, 0.9 * edgeFade);
  }
`

const tmpDeep = new Color()
const tmpShallow = new Color()
const tmpHi = new Color()

/**
 * Refined Ukiyo-e Prussian mirror lake with delicate ripple lines, warm landmark reflections,
 * animated paper waterfall with misty plunge rings, floating tōrō nagashi paper water lanterns,
 * folded lotuses, and darting origami koi!
 */
export function OrigamiRiver() {
  const lotusGroupRef = useRef<Group>(null)
  const koiRefs = useRef<(Group | null)[]>([])
  const mistRef = useRef<Group>(null)
  const lanternRaftsRef = useRef<Group>(null)
  const toroMatRef = useRef<MeshStandardMaterial>(null)

  const lakeGeo = useMemo(() => {
    const g = new PlaneGeometry(560, 560, 72, 72)
    g.rotateX(-Math.PI / 2)
    return g
  }, [])

  const lakeMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uDeep: { value: new Color(MOOD_PALETTES.morning.waterDeep) },
          uShallow: { value: new Color(MOOD_PALETTES.morning.waterShallow) },
          uHighlight: { value: new Color(MOOD_PALETTES.morning.waterHighlight) },
          uLanternBoost: { value: 0.2 },
        },
        vertexShader: LAKE_VERT,
        fragmentShader: LAKE_FRAG,
        transparent: true,
      }),
    [],
  )

  const fallMat = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: FALL_VERT,
        fragmentShader: FALL_FRAG,
        transparent: true,
        side: DoubleSide,
      }),
    [],
  )

  // Floating folded lotus pads & blossoms
  const lotuses = useMemo(
    () => [
      { x: -24, z: 24, s: 1.15, b: orig.sakuraLight },
      { x: -20, z: 16, s: 0.92, b: orig.sakuraMid },
      { x: -28, z: 18, s: 1.05, b: orig.washiIvory },
      { x: -6, z: 32, s: 1.1, b: orig.sakuraMid },
      { x: -2, z: 36, s: 0.88, b: orig.washiIvory },
      { x: -12, z: 6, s: 1.08, b: orig.sakuraLight },
      { x: -2, z: 11, s: 0.95, b: orig.washiIvory },
      { x: 14, z: 24, s: 1.18, b: orig.sakuraMid },
      { x: 24, z: 18, s: 0.9, b: orig.washiIvory },
      { x: 16, z: -12, s: 1.1, b: orig.sakuraMid },
      { x: 24, z: -16, s: 0.95, b: orig.sakuraLight },
      { x: -22, z: -6, s: 1.05, b: orig.washiIvory },
      { x: -14, z: 39, s: 0.92, b: orig.sakuraLight },
      { x: 28, z: 4, s: 1.02, b: orig.sakuraLight },
    ],
    [],
  )

  // 16 drifting floating tōrō nagashi paper water lanterns across east, south & central lagoon!
  const waterLanterns = useMemo(
    () => [
      { x: -24, z: 46, phase: 0.2 },
      { x: -16, z: 50, phase: 1.1 },
      { x: -6, z: 48, phase: 2.0 },
      { x: 4, z: 52, phase: 0.7 },
      { x: 18, z: 56, phase: 1.8 },
      { x: 30, z: 48, phase: 2.9 },
      { x: 46, z: 42, phase: 0.5 },
      { x: 52, z: 24, phase: 1.4 },
      { x: 56, z: 4, phase: 2.3 },
      { x: 32, z: 22, phase: 3.1 },
      { x: 20, z: 28, phase: 0.9 },
      { x: -2, z: 16, phase: 1.7 },
      { x: 16, z: -2, phase: 2.6 },
      { x: 26, z: -20, phase: 3.4 },
      { x: -22, z: 28, phase: 0.4 },
      { x: -34, z: 22, phase: 1.2 },
    ],
    [],
  )

  // Orbiting origami koi with crisp creased dorsal fin ridges
  const koiSpecs = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        cx: i % 3 === 0 ? -10 : i % 3 === 1 ? 14 : 26,
        cz: i % 3 === 0 ? 18 : i % 3 === 1 ? 12 : 34,
        rx: 7.5 + (i % 4) * 2.8,
        rz: 6.2 + (i % 3) * 2.6,
        phase: (i / 12) * Math.PI * 2,
        speed: 0.26 + (i % 3) * 0.08,
        color: i % 3 === 0 ? orig.vermilionBright : i % 3 === 1 ? orig.goldBright : orig.washiIvory,
      })),
    [],
  )

  useEffect(() => {
    return () => {
      lakeGeo.dispose()
      lakeMat.dispose()
      fallMat.dispose()
    }
  }, [lakeGeo, lakeMat, fallMat])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const mood = useOrigamiStore.getState().mood
    const p = MOOD_PALETTES[mood]

    lakeMat.uniforms.uTime.value = t
    fallMat.uniforms.uTime.value = t
    const boostTarget = mood === 'dusk' ? 1.45 : mood === 'golden' ? 0.9 : 0.25
    lakeMat.uniforms.uLanternBoost.value = MathUtils.damp(lakeMat.uniforms.uLanternBoost.value, boostTarget, 4, dt)
    tmpDeep.set(p.waterDeep)
    tmpShallow.set(p.waterShallow)
    tmpHi.set(p.waterHighlight)
    lakeMat.uniforms.uDeep.value.lerp(tmpDeep, 1 - Math.exp(-5 * dt))
    lakeMat.uniforms.uShallow.value.lerp(tmpShallow, 1 - Math.exp(-5 * dt))
    lakeMat.uniforms.uHighlight.value.lerp(tmpHi, 1 - Math.exp(-5 * dt))

    if (toroMatRef.current) {
      toroMatRef.current.emissiveIntensity = MathUtils.damp(
        toroMatRef.current.emissiveIntensity,
        Math.max(0.85, p.lanternGlow * 0.88),
        3.5,
        dt,
      )
    }

    if (lotusGroupRef.current) {
      lotusGroupRef.current.children.forEach((child, idx) => {
        child.position.y = WATER_LEVEL + 0.08 + Math.sin(t * 1.4 + idx * 1.2) * 0.05
        child.rotation.y = idx * 0.9 + Math.sin(t * 0.35 + idx) * 0.14
      })
    }

    if (lanternRaftsRef.current) {
      lanternRaftsRef.current.children.forEach((raft, idx) => {
        const l = waterLanterns[idx]
        raft.position.x = l.x + Math.sin(t * 0.28 + l.phase) * 0.95
        raft.position.z = l.z + Math.cos(t * 0.22 + l.phase) * 0.85
        raft.position.y = WATER_LEVEL + 0.06 + Math.sin(t * 1.7 + l.phase) * 0.045
        raft.rotation.y = l.phase + Math.sin(t * 0.5 + idx) * 0.16
      })
    }

    koiRefs.current.forEach((koi, idx) => {
      if (!koi) return
      const s = koiSpecs[idx]
      const a = s.phase + t * s.speed
      const x = s.cx + Math.cos(a) * s.rx
      const z = s.cz + Math.sin(a) * s.rz
      const nx = s.cx + Math.cos(a + 0.06) * s.rx
      const nz = s.cz + Math.sin(a + 0.06) * s.rz
      koi.position.set(x, WATER_LEVEL + 0.04, z)
      koi.rotation.y = Math.atan2(nx - x, nz - z) + Math.sin(t * 6.5 + idx) * 0.09
    })

    if (mistRef.current) {
      mistRef.current.children.forEach((puff, idx) => {
        const cycle = (t * 0.52 + idx * 0.18) % 1
        puff.position.y = WATER_LEVEL + 0.5 + cycle * 4.8
        puff.scale.setScalar(1.3 + cycle * 2.5)
        puff.rotation.y = t * 0.35 + idx
      })
    }
  })

  const handleWaterClick = (e: ThreeEvent<MouseEvent>) => {
    if (!useGameStore.getState().controlsEnabled || e.delta > 6) return
    if (useOrigamiStore.getState().tourActive) stopOrigamiTour(true)
    setWalkTarget(e.point.x, e.point.z)
  }

  const fallLen = Math.hypot(
    WATERFALL_TOP[1] - WATER_LEVEL,
    WATERFALL_TOP[2] - WATERFALL_BOTTOM_Z,
  )
  const fallAngle = Math.atan2(WATERFALL_BOTTOM_Z - WATERFALL_TOP[2], WATERFALL_TOP[1] - WATER_LEVEL)

  return (
    <group>
      {/* Expansive deep Prussian mirror lake */}
      <mesh geometry={lakeGeo} material={lakeMat} position={[0, WATER_LEVEL, 0]} onClick={handleWaterClick} />

      {/* Dramatic Cascading Paper Waterfall pouring off the North Cliff into the lagoon */}
      <group position={[WATERFALL_TOP[0], WATERFALL_TOP[1] * 0.5, (WATERFALL_TOP[2] + WATERFALL_BOTTOM_Z) * 0.5]}>
        <mesh rotation={[-Math.PI / 2 + fallAngle + Math.PI / 2, 0, 0]} material={fallMat}>
          <planeGeometry args={[10.8, fallLen]} />
        </mesh>
      </group>
      {/* Layered soft mist cloud puffs rising from the waterfall plunge pool */}
      <group ref={mistRef} position={[WATERFALL_TOP[0], WATER_LEVEL, WATERFALL_BOTTOM_Z + 1.4]}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} position={[(i - 2.5) * 2.2, 1.0, (i % 2) * 1.6]}>
            <dodecahedronGeometry args={[1.55, 0]} />
            <meshStandardMaterial color="#e8f2f8" transparent opacity={0.44} roughness={0.95} flatShading />
          </mesh>
        ))}
      </group>

      {/* 16 Drifting floating Tōrō Nagashi paper lanterns casting golden glow across the lagoon */}
      <group ref={lanternRaftsRef}>
        {waterLanterns.map((l, idx) => (
          <group key={idx} position={[l.x, WATER_LEVEL + 0.06, l.z]}>
            <mesh position={[0, 0.06, 0]}>
              <boxGeometry args={[1.15, 0.14, 1.15]} />
              <meshStandardMaterial color={orig.yakisugi} roughness={0.8} flatShading />
            </mesh>
            <mesh position={[0, 0.44, 0]}>
              <boxGeometry args={[0.72, 0.68, 0.72]} />
              <meshStandardMaterial
                ref={idx === 0 ? toroMatRef : undefined}
                color="#ffeec2"
                emissive="#ffaa38"
                emissiveIntensity={1.6}
                roughness={0.35}
              />
            </mesh>
            {/* Soft warm glow halo disk on the water surface beneath each floating lantern */}
            <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[1.45, 12]} />
              <meshBasicMaterial color="#ffb84d" transparent opacity={0.18} depthWrite={false} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Floating folded lotus pads & blossoms */}
      <group ref={lotusGroupRef}>
        {lotuses.map((l, idx) => (
          <group key={idx} position={[l.x, WATER_LEVEL + 0.08, l.z]} scale={l.s}>
            <mesh>
              <cylinderGeometry args={[1.1, 1.02, 0.09, 7]} />
              <meshStandardMaterial color={orig.mossMid} roughness={0.78} flatShading />
            </mesh>
            {[0, 1, 2, 3, 4].map((p) => (
              <mesh
                key={p}
                position={[
                  Math.cos((p / 5) * Math.PI * 2) * 0.34,
                  0.24,
                  Math.sin((p / 5) * Math.PI * 2) * 0.34,
                ]}
                rotation={[0.52, (p / 5) * Math.PI * 2, 0]}
              >
                <coneGeometry args={[0.28, 0.65, 3]} />
                <meshStandardMaterial color={l.b} roughness={0.68} flatShading />
              </mesh>
            ))}
            <mesh position={[0, 0.28, 0]}>
              <octahedronGeometry args={[0.18, 0]} />
              <meshStandardMaterial color={orig.goldBright} metalness={0.45} roughness={0.35} flatShading />
            </mesh>
          </group>
        ))}
      </group>

      {/* Swimming origami koi with crisp folded dorsal ridge */}
      {koiSpecs.map((k, idx) => (
        <group
          key={idx}
          ref={(el) => {
            koiRefs.current[idx] = el
          }}
        >
          <mesh rotation={[Math.PI / 2, 0, 0]} scale={[0.48, 1.15, 0.3]}>
            <octahedronGeometry args={[0.74, 0]} />
            <meshStandardMaterial color={k.color} roughness={0.48} flatShading />
          </mesh>
          <mesh position={[0, 0.16, -0.05]} rotation={[-0.35, 0, 0]} scale={[0.1, 0.55, 0.6]}>
            <coneGeometry args={[0.48, 0.72, 3]} />
            <meshStandardMaterial color={orig.washiIvory} roughness={0.5} flatShading />
          </mesh>
          <mesh position={[0, 0, -0.84]} rotation={[0, Math.PI / 2, 0]} scale={[0.55, 0.4, 0.14]}>
            <coneGeometry args={[0.78, 0.9, 3]} />
            <meshStandardMaterial color={k.color} roughness={0.55} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  )
}
